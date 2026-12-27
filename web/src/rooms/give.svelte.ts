// What Give back asks the site's server for (worker/giveback.ts).
import { host, msg, t } from './host';
import { keep } from './keep.svelte';

export interface Entry { id: string; day: string; way: 'in' | 'out'; cents: number; what: string; bibles: number; receipt: number }
export interface Books { entries: Entry[]; sum: { came: number; went: number; bibles: number }; /** Null until it is settled who holds the money. */ gifts: { holder: string; url: string; price: number; perShirt: number } | null; votes: Record<string, number> }
export interface Sent { id: string; at: number; data: Record<string, string> }
msg('That picture could not be used. Try another.'); msg('That recording is too long. Try a shorter one.'); msg('That recording did not arrive whole. Try again.');

export const books = async (): Promise<Books | null> => { const r = await host.api('GET', '/give').catch(() => null); return r?.status === 200 ? r.data : null; };
export const dollars = (cents: number) => (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });

/** What this device sent of one kind, and what everyone may see. */
export function sentIn(kind: 'photo' | 'voice' | 'prayer' | 'story' | 'hello' | 'song') {
  const mine = keep<{ all: { id: string; key: string; kind: string }[] }>('sent.in', { all: [] });
  return {
    has: (id: string) => mine.all.some((x) => x.id === id),
    all: async (): Promise<Sent[] | null> => { const r = await host.api('GET', `/give/sent/${kind}`).catch(() => null); return r?.status === 200 ? (r.data?.all ?? null) : null; },
    async send(words: Record<string, unknown>, file: Blob) {
      const ask = async (path: string, body: unknown) => {
        const r = await host.api('POST', path, body).catch(() => null);
        if (r?.status !== 200) throw new Error(r?.data?.error ? t(r.data.error) : t('That did not work. Check the connection and try again.'));
        return r.data;
      };
      const { id, key } = await ask(`/give/sent/${kind}`, words);
      await ask(`/give/sent/${id}/file/${key}`, file);
      mine.all = [...mine.all, { id, key, kind }];
    },
    async drop(id: string) {
      const x = mine.all.find((y) => y.id === id);
      const r = x && (await host.api('POST', `/give/sent/${id}/drop`, { key: x.key }).catch(() => null));
      if (r?.status === 200) mine.all = mine.all.filter((y) => y.id !== id);
      return r?.status === 200;
    },
    get mine() { return mine.all.filter((x) => x.kind === kind); },
  };
}
/** A photograph made smaller, and drawn anew so that it no longer says where it was taken. */
export async function smaller(photo: Blob, most = 1500): Promise<Blob> {
  const pic = await createImageBitmap(photo);
  const k = Math.min(1, most / Math.max(pic.width, pic.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(pic.width * k), height: Math.round(pic.height * k) });
  c.getContext('2d')!.drawImage(pic, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error())), 'image/jpeg', 0.84));
}
