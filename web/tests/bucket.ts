import type { Env } from '../worker/sync';

// A bucket in memory that keeps etags and conditions as R2 does.
export function bucket() {
  const m = new Map<string, { bytes: Uint8Array; etag: string; uploaded: Date; meta?: Record<string, string> }>();
  let n = 0;
  const obj = (k: string) => {
    const o = m.get(k)!;
    return { etag: o.etag, httpEtag: `"${o.etag}"`, uploaded: o.uploaded, size: o.bytes.length, customMetadata: o.meta, arrayBuffer: async () => o.bytes.slice().buffer };
  };
  const files: Env['FILES'] = {
    head: async (k) => (m.has(k) ? obj(k) : null),
    get: async (k) => (m.has(k) ? obj(k) : null),
    put: async (k, v, o) => {
      const have = m.get(k);
      if (o?.onlyIf?.etagMatches && have?.etag !== o.onlyIf.etagMatches) return null;
      if (o?.onlyIf?.etagDoesNotMatch === '*' && have) return null;
      m.set(k, { bytes: new Uint8Array(v instanceof Uint8Array ? v : new Uint8Array(v)), etag: `e${++n}`, uploaded: new Date(), meta: o?.customMetadata });
      return obj(k);
    },
    delete: async (keys) => void [keys].flat().forEach((k) => m.delete(k)),
    list: async ({ prefix }) => ({ objects: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, uploaded: m.get(key)!.uploaded, size: m.get(key)!.bytes.length })), truncated: false }),
  };
  return { files, m };
}

