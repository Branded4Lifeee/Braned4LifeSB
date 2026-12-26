// Sign-up sheets on the site's server (worker/sheets.ts). The keys to the ones
// made here, and to the lines written here, stay on this device.
import { host, msg, t } from './host';
import { keep } from './keep.svelte';

export interface Known { title: string; kind: string; key?: string; /** The keys to my lines, by their numbers where a sheet takes many. */ me?: string; mes?: Record<number, string> }
export interface SheetLine { n: number; me: boolean; name: string; [field: string]: unknown }
export interface Sheet { kind: string; title: string; about: Record<string, string | string[]>; ends: number; mine: boolean; many: boolean; count: number; lines: SheetLine[] }

// What the server may say, so that it is in the lists of words.
msg('This list is gone. Ask for a new link.'); msg('This list is closed.'); msg('Someone just took that one. Pick another.'); msg('Something is missing. Fill in every line.'); msg('Too many changes. Wait an hour and try again.');

/** The id in what came after # in a link. */
export const sheetIn = (link: string | null) => (link && /^[A-Za-z0-9_-]{12}$/.test(link) ? link : '');

export function sheets(kind: string) {
  const s = keep<{ all: Record<string, Known> }>('sheets', { all: {} });
  const call = async (path: string, body: unknown) => {
    const r = await host.api('POST', `/sheets${path}`, body).catch(() => null);
    if (!r) throw new Error('');
    if (r.status !== 200) throw new Error(r.data?.error ? t(r.data.error) : '');
    return r.data;
  };
  const known = (id: string): Partial<Known> => s.all[id] ?? {};
  return {
    /** The sheets of this kind made or signed here, newest first. */
    get mine() { return Object.entries(s.all).filter(([, x]) => x.kind === kind).reverse(); },
    async make(title: string, about: Record<string, unknown>, ends?: number): Promise<string> {
      const r = await call('', { kind, title, about, ends });
      s.all = { ...s.all, [r.id]: { title, kind, key: r.key } };
      return r.id;
    },
    async look(id: string): Promise<Sheet> {
      const x = await call(`/${id}`, { key: known(id).key, me: [known(id).me, ...Object.values(known(id).mes ?? {})].filter(Boolean) });
      if (x.kind !== kind) throw new Error('');
      return x;
    },
    async sign(id: string, title: string, data: Record<string, unknown>) {
      const r = await call(`/${id}/line`, { me: known(id).me, data });
      s.all = { ...s.all, [id]: { ...known(id), title, kind, me: r.me } };
    },
    /** One more line, or line [n] changed, on a sheet that takes many. */
    async write(id: string, title: string, data: Record<string, unknown>, n?: number) {
      const r = await call(`/${id}/line`, n === undefined ? { data } : { me: known(id).mes?.[n], n, data });
      s.all = { ...s.all, [id]: { ...known(id), title, kind, mes: { ...known(id).mes, [r.n]: r.me } } };
      return r.n as number;
    },
    async take(id: string, title: string, n: number, name: string) {
      const r = await call(`/${id}/take`, { n, data: { name } });
      s.all = { ...s.all, [id]: { ...known(id), title, kind, mes: { ...known(id).mes, [n]: r.me } } };
    },
    async wipe(id: string, n: number) { await call(`/${id}/unline`, known(id).mes?.[n] ? { me: known(id).mes![n] } : { key: known(id).key, n }); },
    note: (id: string, n: number, data: Record<string, unknown>) => call(`/${id}/note`, { key: known(id).key, n, data }),
    async unsign(id: string, n?: number) {
      await call(`/${id}/unline`, n === undefined ? { me: known(id).me } : { key: known(id).key, n });
      if (n === undefined && s.all[id]) { const { me: _, ...rest } = s.all[id]; s.all = { ...s.all, [id]: rest }; }
    },
    change: (id: string, title: string, about: Record<string, unknown>, ends?: number) => call(`/${id}/change`, { key: known(id).key, title, about, ends }),
    async end(id: string) { await call(`/${id}/end`, { key: known(id).key }); const { [id]: _, ...rest } = s.all; s.all = rest; },
    forget(id: string) { const { [id]: _, ...rest } = s.all; s.all = rest; },
  };
}
