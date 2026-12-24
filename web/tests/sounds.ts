// A bucket in memory that takes streams and gives back a part of a file, as
// the recordings need (worker/kept.ts).
export function bucketWithRanges() {
  const m = new Map<string, { bytes: Uint8Array; type?: string; uploaded: Date }>();
  const files = {
    async put(key: string, body: BodyInit, o?: { httpMetadata?: { contentType?: string } }) {
      m.set(key, { bytes: new Uint8Array(await new Response(body as BodyInit).arrayBuffer()), type: o?.httpMetadata?.contentType, uploaded: new Date() });
    },
    async get(key: string, o?: { range?: { offset: number; length: number } }) {
      const f = m.get(key);
      if (!f) return null;
      const part = o?.range ? f.bytes.slice(o.range.offset, o.range.offset + o.range.length) : f.bytes;
      return { body: new Response(part as BodyInit).body, size: f.bytes.length, httpMetadata: { contentType: f.type } };
    },
    async delete(keys: string | string[]) {
      for (const k of [keys].flat()) m.delete(k);
    },
    async list({ prefix }: { prefix: string }) {
      return { objects: [...m].filter(([k]) => k.startsWith(prefix)).map(([key, f]) => ({ key, uploaded: f.uploaded })), truncated: false };
    },
  };
  return { files, m };
}
