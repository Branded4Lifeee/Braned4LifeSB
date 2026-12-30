// Pages that search engines and link previews can read. The app is a single page,
// so for a chapter address the Worker puts the chapter's own text and a title,
// description and preview card into the page before it is sent; the app takes
// over from there. Also the site map. The text is the Berean Standard Bible (and
// the World English Bible for the Apocrypha), both public domain.

import { about, addressOf, kept, openPages } from './names';

interface Env {
  ASSETS: Fetcher;
}
interface Book {
  id: number;
  code: string;
  name: string;
  chapters: number;
}
type RawVerse = [string, string | null, string, ...unknown[]];

const APP = '/StudyBible/';
const SITE = 'Branded 4 Life Study Bible';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The one address search engines are told, whichever copy (www, http, a preview) they came to. */
const HOME = 'https://branded4life.net';
const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…`);

async function books(env: Env, origin: string): Promise<Book[] | null> {
  const r = await env.ASSETS.fetch(new Request(new URL(`${APP}data/books.json`, origin)));
  return r.ok ? ((await r.json()) as Book[]) : null;
}

/** The app's page with its own title, tags and words in place of the general ones. */
function fill(shell: Response, title: string, tags: string, body: string): Response {
  const gone = { element: (e: Element) => void e.remove() };
  return new HTMLRewriter()
    .on('title', { element: (e) => void e.setInnerContent(title) })
    .on('meta[name="description"]', gone)
    .on('link[rel="canonical"]', gone)
    .on('meta[property="og:title"]', gone)
    .on('meta[property="og:description"]', gone)
    .on('head', { element: (e) => void e.append(tags, { html: true }) })
    .on('div#app', { element: (e) => void e.setInnerContent(body, { html: true }) })
    .transform(shell);
}

/** Any other page of the app: its own title, description and address, so no two look the same. */
export async function appPage(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const shell = await env.ASSETS.fetch(new Request(new URL(APP, url), request));
  if (!shell.ok || !shell.body) return shell;
  const view = url.pathname.slice(APP.length).replace(/\/+$/, '');
  const { title, under } = about(view);
  const line = `${under ? `${under}${/[.?!]$/.test(under) ? '' : '.'} ` : ''}Free in the ${SITE}, in your browser and on Android, with no ads.`;
  // A chapter that does not exist opens the app too, but is not a page of its own.
  const hidden = kept(view) || view.startsWith('read/');
  const tags = [
    `<meta name="description" content="${esc(line)}">`,
    hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(`${HOME}${APP}${addressOf(view)}`)}">`,
    `<meta property="og:title" content="${esc(title || SITE)}">`,
    `<meta property="og:description" content="${esc(line)}">`,
  ].join('');
  let body = '';
  if (!hidden) {
    const list = view === 'library' ? ((await books(env, url.origin)) ?? []) : [];
    const links = list.map((b) => `<li><a href="${APP}read/${b.code.toLowerCase()}/1">${esc(b.name)}</a></li>`).join('');
    body = `<main class="seo"><h1>${esc(title || SITE)}</h1><p>${esc(line)}</p>${links && `<ul>${links}</ul>`}</main>`;
  }
  return fill(shell, title ? `${title} · ${SITE}` : SITE, tags, body);
}

/** The chapter's page with its text in it, or null where the address is not a chapter. */
export async function chapterPage(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const m = /^\/StudyBible\/read\/([a-z0-9]+)\/(\d+)(?:\/(\d+))?\/?$/i.exec(url.pathname);
  if (!m || request.method !== 'GET') return null;
  const list = await books(env, url.origin);
  const book = list?.find((b) => b.code.toLowerCase() === m[1].toLowerCase());
  const chapter = Number(m[2]);
  if (!book || chapter < 1 || chapter > book.chapters) return null;
  const textResponse = await env.ASSETS.fetch(new Request(new URL(`${APP}data/text/${book.id}.json`, url.origin)));
  if (!textResponse.ok) return null;
  const verses = ((await textResponse.json()) as RawVerse[][])[chapter - 1] ?? [];
  const numbered = verses.filter((v) => /^\d+/.test(v[0]) && v[2].trim());
  const verse = m[3] ? numbered.find((v) => parseInt(v[0], 10) === Number(m[3])) : undefined;
  const name = `${book.name} ${chapter}${verse ? `:${parseInt(verse[0], 10)}` : ''}`;
  const description = clip((verse ? verse[2] : numbered.slice(0, 4).map((v) => v[2]).join(' ')).replace(/\s+/g, ' ').trim(), 200);
  const canonical = `${HOME}${APP}read/${book.code.toLowerCase()}/${chapter}`;
  const shell = await env.ASSETS.fetch(new Request(new URL(APP, url.origin), request));
  const body = `<main class="seo"><h1>${esc(book.name)} ${chapter}</h1>${numbered.map((v) => `<p><sup>${esc(v[0])}</sup> ${esc(v[2])}</p>`).join('')}<p>${chapter > 1 ? `<a href="${APP}read/${book.code.toLowerCase()}/${chapter - 1}">Previous chapter</a> ` : ''}${chapter < book.chapters ? `<a href="${APP}read/${book.code.toLowerCase()}/${chapter + 1}">Next chapter</a>` : ''} <a href="${APP}library">All books</a></p><p>${Array.from({ length: book.chapters }, (_, i) => `<a href="${APP}read/${book.code.toLowerCase()}/${i + 1}">${i + 1}</a>`).join(' ')}</p></main>`;
  const tags = [
    `<meta name="description" content="${esc(description)}">`,
    `<link rel="canonical" href="${esc(canonical)}">`,
    `<meta property="og:type" content="article">`,
    `<meta property="og:site_name" content="${SITE}">`,
    `<meta property="og:title" content="${esc(name)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${esc(HOME + url.pathname)}">`,
    `<meta name="twitter:card" content="summary">`,
    `<meta name="twitter:title" content="${esc(name)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
  ].join('');
  const out = fill(shell, `${name} · ${SITE}`, tags, body);
  const headers = new Headers(out.headers);
  headers.set('cache-control', 'public, max-age=300');
  return new Response(out.body, { status: 200, headers });
}

/** /StudyBible/sitemap.xml: every open page and every chapter. */
export async function sitemap(request: Request, env: Env): Promise<Response> {
  const list = (await books(env, new URL(request.url).origin)) ?? [];
  const urls = [`${HOME}/`, `${HOME}/es`, `${HOME}/browser-addon`, `${HOME}/verse-widget`, `${HOME}${APP}`, ...openPages().map((v) => `${HOME}${APP}${v}`)];
  for (const b of list) for (let c = 1; c <= b.chapters; c++) urls.push(`${HOME}${APP}read/${b.code.toLowerCase()}/${c}`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${u}</loc></url>`).join('')}</urlset>`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
}

export function robots(): Response {
  return new Response(`User-agent: *\nAllow: /\nSitemap: ${HOME}${APP}sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
}
