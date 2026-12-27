// The live hour of Radio Branded (notes/RADIO.md): one host at a time speaks
// from a phone, and everyone who has the station on hears it until the host
// stops or has been silent for twelve seconds. Nothing of it is kept.
import { DurableObject } from 'cloudflare:workers';

/** One frame of the station's sound: 96 kbit/s, 48 kHz, mono, no reservoir. */
const FRAME = 288;
const SILENT = 12_000;
/** What a listener gets at once: the last few seconds, so that it plays without a gap. */
const KEEP = 3;
const DAY = 86_400_000;
interface Host { name: string; until: number }

/** Whether these bytes are whole frames of the station's own kind. */
export function rightSound(b: Uint8Array): boolean {
  if (!b.length || b.length % FRAME || b.length > FRAME * 1500) return false;
  for (let at = 0; at < b.length; at += FRAME) if (b[at] !== 0xff || (b[at + 1] & 0xfe) !== 0xfa || (b[at + 2] & 0xfe) !== 0x74 || (b[at + 3] & 0xc0) !== 0xc0) return false;
  return true;
}

export class OnAir extends DurableObject {
  private host: { code: string; name: string; since: number } | null = null;
  private last: Uint8Array[] = [];
  private listeners = new Set<ReadableStreamDefaultController<Uint8Array>>();
  private quiet: ReturnType<typeof setTimeout> | null = null;

  private off() {
    if (this.quiet) clearTimeout(this.quiet);
    this.host = null;
    this.last = [];
    for (const l of this.listeners) try { l.close(); } catch { /* gone */ }
    this.listeners.clear();
  }

  /** null when nobody is live. */
  now() {
    return this.host ? { name: this.host.name, since: this.host.since } : null;
  }
  /** What a host types in to go live; it works for a day. The last one stops working. */
  async invite(code: string, name: string) {
    this.off();
    await this.ctx.storage.deleteAll();
    await this.ctx.storage.put(code, { name, until: Date.now() + DAY } satisfies Host);
  }
  async take() {
    this.off();
    await this.ctx.storage.deleteAll();
  }
  /** Two seconds or so from the host; how many hear it, or null when the code is no good. */
  async part(code: string, bytes: Uint8Array): Promise<number | null> {
    if (this.host?.code !== code) {
      const known = await this.ctx.storage.get<Host>(code);
      if (!known || known.until < Date.now()) return null;
      this.host = { code, name: known.name, since: Date.now() / 1000 };
    }
    if (this.quiet) clearTimeout(this.quiet);
    this.quiet = setTimeout(() => this.off(), SILENT);
    if (bytes.length) {
      this.last = [...this.last, bytes].slice(-KEEP);
      for (const l of this.listeners) {
        // One that does not take what it is given is let go: it joins again by itself.
        try { if ((l.desiredSize ?? 0) < -40) throw new Error(); l.enqueue(bytes); } catch { this.listeners.delete(l); try { l.close(); } catch { /* gone */ } }
      }
    }
    return this.listeners.size;
  }
  end(code: string) {
    if (this.host?.code === code) this.off();
  }
  async fetch(): Promise<Response> {
    if (!this.host) return new Response(null, { status: 404 });
    let mine: ReadableStreamDefaultController<Uint8Array>;
    return new Response(new ReadableStream<Uint8Array>({
      start: (c) => { mine = c; for (const b of this.last) c.enqueue(b); this.listeners.add(c); },
      cancel: () => { this.listeners.delete(mine); },
    }));
  }
}
