// The big files Siege's voice and ears are made from: fetched once from this
// site, then kept on the device.
import { at } from '../../base';

const url = (f: string) => at(`api/siege/voice/${f}`);

export async function hasFiles(cache: string, files: readonly string[]): Promise<boolean> {
  const c = await caches.open(cache);
  return (await Promise.all(files.map((f) => c.match(url(f))))).every(Boolean);
}

/** Fetches the files not here yet, telling how far it is from 0 to 1. */
export async function keepFiles(cache: string, files: readonly string[], bytes: number, told: (n: number) => void) {
  const c = await caches.open(cache);
  let got = 0;
  for (const f of files) {
    if (await c.match(url(f))) continue;
    const r = await fetch(url(f));
    if (!r.ok || !r.body) throw new Error(`voice file ${r.status}`);
    const count = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, out) {
        got += chunk.length;
        told(Math.min(1, got / bytes));
        out.enqueue(chunk);
      },
    });
    const whole = await new Response(r.body.pipeThrough(count)).blob();
    if (whole.size !== Number(r.headers.get('content-length') ?? whole.size)) throw new Error('voice file cut short');
    await c.put(url(f), new Response(whole));
  }
  void navigator.storage?.persist?.().catch(() => {});
}

export async function openFiles(cache: string, files: readonly string[]): Promise<Blob[]> {
  const c = await caches.open(cache);
  return Promise.all(files.map(async (f) => (await c.match(url(f)))!.blob()));
}

export async function dropFiles(cache: string, files: readonly string[]) {
  const c = await caches.open(cache);
  await Promise.all(files.map((f) => c.delete(url(f))));
}
