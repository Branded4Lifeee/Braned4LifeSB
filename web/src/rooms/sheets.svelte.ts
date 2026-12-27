// Sign-up sheets on the site's server (worker/sheets.ts). The keys to the ones
// made here, and to the lines written here, stay on this device.
import { host, msg, t } from './host';
import { keep } from './keep.svelte';

export interface Known { title: string; kind: string; key?: string; /** The keys to my lines, by their numbers where a sheet takes many. */ me?: string; mes?: Record<number, string> }
export interface SheetLine { n: number; me: boolean; name: string; [field: string]: unknown }
export interface Sheet { kind: string; title: string; about: Record<string, string | string[]>; ends: number; /** 1 waits to be looked at, 2 can be found. */ listed: number; /** What time it is on the server. */ now?: number; /** It has no last day. */ stays: boolean; /** Days from its last day until it is erased. */ gone: number; mine: boolean; many: boolean; count: number; lines: SheetLine[] }

// What the server may say, so that it is in the lists of words.
msg('This list is gone. Ask for a new link.'); msg('This list is closed.'); msg('It takes at least three.'); msg('Someone just took that one. Pick another.'); msg('Something is missing. Fill in every line.'); msg('Too many changes. Wait an hour and try again.');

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
    async make(title: string, about: Record<string, unknown>, ends?: number, tell = false): Promise<string> {
      const r = await call('', { kind, title, about, ends, tell });
      s.all = { ...s.all, [r.id]: { title, kind, key: r.key } };
      return r.id;
    },
    async look(id: string): Promise<Sheet> {
      const x = await call(`/${id}`, { key: known(id).key, me: [known(id).me, ...Object.values(known(id).mes ?? {})].filter(Boolean) });
      if (x.kind !== kind) throw new Error('');
      return x;
    },
    async sign(id: string, title: string, data: Record<string, unknown>, tell = false) {
      const r = await call(`/${id}/line`, { me: known(id).me, data, tell });
      s.all = { ...s.all, [id]: { ...known(id), title, kind, me: r.me } };
    },
    /** One more line, or line [n] changed, on a sheet that takes many. */
    async write(id: string, title: string, data: Record<string, unknown>, n?: number) {
      const r = await call(`/${id}/line`, n === undefined ? { data } : { me: known(id).mes?.[n], n, data });
      s.all = { ...s.all, [id]: { ...known(id), title, kind, mes: { ...known(id).mes, [r.n]: r.me } } };
      return r.n as number;
    },
    /** A line that carries a recording: the verse is taken first, then sent. */
    async sing(id: string, title: string, data: Record<string, unknown>, file: Blob, n?: number) {
      const r = await call(`/${id}/line`, n === undefined ? { data } : { me: known(id).mes?.[n], n, data });
      s.all = { ...s.all, [id]: { ...known(id), title, kind, mes: { ...known(id).mes, [r.n]: r.me } } };
      const sent = await host.api('POST', `/sheets/${id}/sound/${r.ticket}`, file).catch(() => null);
      if (sent?.status !== 200) throw new Error(sent?.data?.error ? t(sent.data.error) : '');
    },
    /** My one line with a recording, or the one before replaced. */
    async voice(id: string, title: string, data: Record<string, unknown>, file: Blob) {
      const r = await call(`/${id}/line`, { me: known(id).me, data });
      s.all = { ...s.all, [id]: { ...known(id), title, kind, me: r.me } };
      const sent = await host.api('POST', `/sheets/${id}/sound/${r.ticket}`, file).catch(() => null);
      if (sent?.status !== 200) throw new Error(sent?.data?.error ? t(sent.data.error) : '');
    },
    /** While riding together: my line, and everyone's back at once. Null without signal; false when the ride is gone. */
    async at(id: string, n: number, data: Record<string, unknown>): Promise<{ lines: SheetLine[]; about: Sheet['about']; ticket: string } | null | false> {
      const r = await host.api('POST', `/sheets/${id}/at`, { me: known(id).mes?.[n], key: known(id).key, n, data }).catch(() => null);
      return r?.status === 200 ? r.data : r?.status === 404 ? false : null;
    },
    hear: (id: string, name: string) => host.fetchFile(`/sheets/${id}/sound/${name}`),
    async take(id: string, title: string, n: number, name: string) {
      const r = await call(`/${id}/take`, { n, data: { name } });
      s.all = { ...s.all, [id]: { ...known(id), title, kind, mes: { ...known(id).mes, [n]: r.me } } };
    },
    async wipe(id: string, n: number) { await call(`/${id}/unline`, known(id).mes?.[n] ? { me: known(id).mes![n] } : { key: known(id).key, n }); },
    draw: (id: string) => call(`/${id}/draw`, { key: known(id).key }),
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

/** What every page with one kind of sheet does the same way. [path] is the page's own address. */
export function sheetPage(kind: string, path: string) {
  const box = sheets(kind);
  const who = keep('myname', { name: '' });
  const p = $state({ id: sheetIn(host.link), sheet: null as Sheet | null, bad: '', busy: false, sent: false });
  const run = async (f: () => Promise<unknown>) => {
    p.busy = true;
    p.bad = '';
    try { await f(); } catch (e) { p.bad = (e as Error).message || t('That did not work. Check the connection and try again.'); }
    p.busy = false;
  };
  const look = async () => { if (p.id) p.sheet = await box.look(p.id); };
  $effect(() => {
    if (!p.id) return;
    void run(look);
    // While it is open it keeps itself up to date.
    const every = setInterval(() => { if (!document.hidden && !p.busy) void look().catch(() => {}); }, 30_000);
    return () => clearInterval(every);
  });
  return {
    box, who, p, run, look,
    get url() { return `${host.site}${path}#${p.id}`; },
    /** My own line, where each has one. */
    get mine() { return p.sheet?.lines.find((l) => l.me); },
    act: (f: () => Promise<unknown>) => run(async () => { await f(); await look(); }),
    make: (title: string, about: Record<string, unknown>, ends?: number, tell = false) => run(async () => { p.id = await box.make(title, about, ends, tell); scrollTo(0, 0); }),
    send: async (words = '') => { p.sent = await host.share(`${words || p.sheet?.title}\n${host.site}${path}#${p.id}`); },
    end: () => run(async () => { await box.end(p.id); p.id = ''; p.sheet = null; }),
    back: () => { p.id = ''; p.sheet = null; p.sent = false; p.bad = ''; scrollTo(0, 0); },
  };
}
/** "Socks|20" as its parts. */
export const parts = (x: string) => x.split('|').map((y) => y.trim());
/** Text without the bar that keeps the parts apart. */
export const plain = (x: string) => x.replace(/\|/g, '/').trim();
