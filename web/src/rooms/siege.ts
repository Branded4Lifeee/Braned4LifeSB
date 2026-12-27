import { host, t } from './host';
import { small } from './house';

/** Why Siege did not answer, in words for the page. */
export function siegeProblem(r: { status: number; data: any }): string {
  if (!r.status) return t('Siege needs a connection. Try again when you are online.');
  const why = r.data?.error;
  if (why === 'limit') return t('That is all of today’s questions. Siege is back tomorrow.');
  if (why === 'resting') return t('Siege is resting. Try again tomorrow.');
  if (why === 'soon') return t('This opens soon. It is still being tried out.');
  return t('Siege could not answer just now. Try again in a moment.');
}

/** One piece of an answer: what it is, the words, and passages as "JHN 3:16-18". */
export interface Part { k: string; t: string; refs: string[] }
export interface Helped { parts: Part[]; bad: string; danger: boolean }
const refName = (r: string) => r.replace(/^(\w{3})\.(\d+)(?:\.(.+))?$/, (_, b, c, v) => `${b} ${c}${v ? `:${v}` : ''}`);
/** Asks one of Siege's smaller helps (worker/siege/more.ts): words, or a picture. */
export async function help(which: string, ask: { text?: string; about?: string; picture?: Blob }): Promise<Helped> {
  const lang = document.documentElement.lang.slice(0, 2) || 'en';
  const about = (ask.about ?? '').slice(0, 300);
  const r = await (ask.picture
    ? small(ask.picture).then((p) => host.api('POST', `/siege/help/${which}?lang=${lang}&about=${encodeURIComponent(about)}`, p))
    : host.api('POST', `/siege/help/${which}`, { text: (ask.text ?? '').slice(0, 14_000), about, lang })
  ).catch(() => ({ status: 0, data: null }));
  if (r.status === 200 && Array.isArray(r.data?.parts)) return { parts: r.data.parts.map((p: Part) => ({ ...p, refs: p.refs.map(refName) })), bad: r.data.parts.length ? '' : t('Siege found nothing to answer there. Try it with other words, or a clearer picture.'), danger: false };
  if (r.status === 422) return { parts: [], bad: '', danger: true };
  return { parts: [], bad: siegeProblem(r), danger: false };
}
