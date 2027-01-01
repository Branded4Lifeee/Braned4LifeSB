// Pages that search engines and link previews can read. The app is a single page,
// so for a chapter address the Worker puts the chapter's own text and a title,
// description and preview card into the page before it is sent; the app takes
// over from there. The same for each book's guide and each dictionary entry. Also the site map. The text is the Berean Standard Bible (and
// the World English Bible for the Apocrypha), both public domain.

import { slug } from '../src/lib/slug';
import { about, addressOf, kept, openPages } from './names';

interface Env {
  ASSETS: Fetcher;
}
interface Book {
  id: number;
  code: string;
  name: string;
  chapters: number;
  intro: string;
  date: string;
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

const asset = async <T>(env: Env, origin: string, path: string): Promise<T | null> => {
  const r = await env.ASSETS.fetch(new Request(new URL(`${APP}data/${path}`, origin)));
  return r.ok ? ((await r.json().catch(() => null)) as T | null) : null;
};

/** The engraving nearest a chapter, as the picture of a link's preview; without one, the site's own card. */
export async function picture(env: Env, origin: string, book: number, chapter: number): Promise<string> {
  const near = (await asset<Record<string, [number, string][]>>(env, origin, 'seo/art.json'))?.[book];
  if (!near?.length) return `${HOME}${APP}icons/social.jpg`;
  const [, n] = near.reduce((a, b) => (Math.abs(b[0] - chapter) < Math.abs(a[0] - chapter) ? b : a));
  return `${HOME}${APP}data/art/og/${n}.jpg`;
}

/** Facts for search engines (schema.org), safe inside a page. */
const facts = (graph: unknown) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
/** Where a page sits: [name, path under the study Bible], the page itself last. */
const trail = (...steps: [string, string][]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [[SITE, ''] as [string, string], ...steps].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${HOME}${APP}${path}` })),
});

interface Page {
  title: string;
  name: string;
  description: string;
  path: string;
  image: string;
  facts: unknown[];
  body: string;
  /** The address of the link itself, where that is narrower than the page. */
  link?: string;
  hidden?: boolean;
}
async function page(request: Request, env: Env, p: Page): Promise<Response> {
  const shell = await env.ASSETS.fetch(new Request(new URL(APP, new URL(request.url).origin), request));
  const tags = [
    `<meta name="description" content="${esc(p.description)}">`,
    p.hidden ? '<meta name="robots" content="noindex">' : '',
    `<link rel="canonical" href="${esc(HOME + APP + p.path)}">`,
    `<meta property="og:type" content="article">`,
    `<meta property="og:site_name" content="${SITE}">`,
    `<meta property="og:title" content="${esc(p.name)}">`,
    `<meta property="og:description" content="${esc(p.description)}">`,
    `<meta property="og:url" content="${esc(p.link ?? HOME + APP + p.path)}">`,
    `<meta property="og:image" content="${esc(p.image)}">`,
    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    facts(p.facts),
  ].join('');
  const out = fill(shell, `${p.title} · ${SITE}`, tags, p.body);
  const headers = new Headers(out.headers);
  headers.set('cache-control', 'public, max-age=300');
  return new Response(out.body, { status: shell.status, headers });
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
    .on('meta[property^="og:image"]', tags.includes('og:image') ? gone : {})
    .on('meta[name="twitter:card"]', tags.includes('twitter:card') ? gone : {})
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
  // A chapter, guide or entry that does not exist opens the app too, but is not a page of its own.
  const hidden = kept(view) || /^(read|guides|dictionary)\//.test(view);
  const tags = [
    `<meta name="description" content="${esc(line)}">`,
    hidden ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${esc(`${HOME}${APP}${addressOf(view)}`)}">`,
    `<meta property="og:title" content="${esc(title || SITE)}">`,
    `<meta property="og:description" content="${esc(line)}">`,
  ].join('');
  let body = '';
  if (!hidden) {
    const list = view === 'library' ? ((await books(env, url.origin)) ?? []) : [];
    let links = list.map((b) => `<li><a href="${APP}read/${b.code.toLowerCase()}/1">${esc(b.name)}</a></li>`).join('');
    if (view === 'guides') links = ((await books(env, url.origin)) ?? []).map((b) => `<li><a href="${APP}guides/${slug(b.name)}">${esc(b.name)}</a>: ${esc(b.intro)}</li>`).join('');
    if (view === 'dictionary') links = ((await asset<[string, string][]>(env, url.origin, 'seo/dictionary.json')) ?? []).map(([s, term]) => `<li><a href="${APP}dictionary/${s}">${esc(proper(term))}</a></li>`).join('');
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
  const body = `<main class="seo"><h1>${esc(book.name)} ${chapter}</h1>${numbered.map((v) => `<p><sup>${esc(v[0])}</sup> ${esc(v[2])}</p>`).join('')}<p>${chapter > 1 ? `<a href="${APP}read/${book.code.toLowerCase()}/${chapter - 1}">Previous chapter</a> ` : ''}${chapter < book.chapters ? `<a href="${APP}read/${book.code.toLowerCase()}/${chapter + 1}">Next chapter</a>` : ''} <a href="${APP}guides/${slug(book.name)}">About ${esc(book.name)}</a> <a href="${APP}library">All books</a></p><p>${Array.from({ length: book.chapters }, (_, i) => `<a href="${APP}read/${book.code.toLowerCase()}/${i + 1}">${i + 1}</a>`).join(' ')}</p></main>`;
  const code = book.code.toLowerCase();
  return page(request, env, {
    title: name,
    name,
    description,
    path: `read/${code}/${chapter}`,
    link: HOME + url.pathname,
    image: await picture(env, url.origin, book.id, chapter),
    facts: [trail([book.name, `guides/${slug(book.name)}`], [`${book.name} ${chapter}`, `read/${code}/${chapter}`])],
    body,
  });
}

/** /StudyBible/read/john/3 leads to /StudyBible/read/jhn/3: people type the book's name. */
export async function namedBook(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const m = /^\/StudyBible\/read\/([a-z0-9-]+)(\/\d+(?:\/\d+)?)?\/?$/i.exec(url.pathname);
  if (!m) return null;
  const typed = m[1].toLowerCase();
  const list = (await books(env, url.origin)) ?? [];
  if (m[2] && list.some((b) => b.code.toLowerCase() === typed)) return null;
  const book = list.find((b) => slug(b.name) === typed || b.code.toLowerCase() === typed) ?? (typed === 'psalm' ? list.find((b) => b.code === 'PSA') : undefined);
  return book ? Response.redirect(`${url.origin}${APP}read/${book.code.toLowerCase()}${m[2] ?? '/1'}${url.search}`, 301) : null;
}

type Guide = [who: string, what: string, look: string, outline: [string, number, number | null, string][], verses: [number, number | null, number | null][]];

/** /StudyBible/guides/<book>: who wrote it, when, what it says and where to start. */
export async function guidePage(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const key = /^\/StudyBible\/guides\/([a-z0-9-]+)\/?$/i.exec(url.pathname)?.[1].toLowerCase();
  if (!key) return null;
  const list = (await books(env, url.origin)) ?? [];
  const at = list.findIndex((b) => slug(b.name) === key || b.code.toLowerCase() === key);
  const book = list[at];
  const guide = book && (await asset<Record<string, Guide>>(env, url.origin, 'guides.json'))?.[book.code];
  if (!guide) return null;
  const code = book.code.toLowerCase();
  const [who, what, look, outline, known] = guide;
  const text = known.length ? await asset<RawVerse[][]>(env, url.origin, `text/${book.id}.json`) : null;
  const said = (c: number, from: number, to: number) =>
    (text?.[c - 1] ?? []).filter((v) => parseInt(v[0], 10) >= from && parseInt(v[0], 10) <= to).map((v) => v[2].trim()).join(' ');
  const verses = known.map(([c, v, end]) => {
    const from = v ?? 1;
    return `<li><a href="${APP}read/${code}/${c}/${from}">${esc(book.name)} ${c}:${from}${end ? `–${end}` : ''}</a> ${esc(said(c, from, end ?? from))}</li>`;
  });
  const near = [list[at - 1], list[at + 1]].filter(Boolean).map((b) => `<a href="${APP}guides/${slug(b.name)}">${esc(b.name)}</a>`);
  const body = `<main class="seo"><h1>${esc(book.name)}</h1><p>${esc(book.intro)}</p>${book.date ? `<p>Written: ${esc(book.date)}</p>` : ''}
<h2>Who wrote it, and when</h2><p>${esc(who)}</p><h2>What it is</h2><p>${esc(what)}</p>
${outline.length ? `<h2>Outline</h2><ul>${outline.map(([label, c, v, show]) => `<li><a href="${APP}read/${code}/${c}${v ? `/${v}` : ''}">${esc(label)}</a>, ${esc(show)}</li>`).join('')}</ul>` : ''}
${verses.length ? `<h2>Verses to know</h2><ul>${verses.join('')}</ul>` : ''}
<h2>What to look for</h2><p>${esc(look)}</p>
<h2>Read ${esc(book.name)}</h2><p>${Array.from({ length: book.chapters }, (_, i) => `<a href="${APP}read/${code}/${i + 1}">${i + 1}</a>`).join(' ')}</p>
<p>${near.join(' ')} <a href="${APP}guides">All book guides</a></p></main>`;
  const path = `guides/${slug(book.name)}`;
  const description = clip(`${book.intro} ${who}`, 200);
  return page(request, env, {
    title: `${book.name}: who wrote it, when, and what it is about`,
    name: `${book.name}: a guide to the book`,
    description,
    path,
    image: await picture(env, url.origin, book.id, 1),
    facts: [
      trail(['Book guides', 'guides'], [book.name, path]),
      { '@type': 'Article', headline: `${book.name}: who wrote it, when, and what it is about`, description, inLanguage: 'en', isAccessibleForFree: true, mainEntityOfPage: `${HOME}${APP}${path}`, publisher: { '@type': 'Organization', name: 'Branded 4 Life', url: `${HOME}/` } },
    ],
    body,
  });
}

/** AARON as Aaron: the dictionaries print their headings in capitals. */
const proper = (term: string) => (term === term.toUpperCase() ? term.toLowerCase().replace(/(^|[\s(-])\p{L}/gu, (c) => c.toUpperCase()) : term);

/** /StudyBible/dictionary/<term>: what Easton and Smith say of it. */
export async function entryPage(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const key = /^\/StudyBible\/dictionary\/([a-z0-9-]+)\/?$/i.exec(url.pathname)?.[1].toLowerCase();
  if (!key) return null;
  const rows = ((await asset<[string, string, string][]>(env, url.origin, 'dict/terms.json')) ?? []).filter((r) => r[2] === key[0] && slug(r[0]) === key);
  const all = rows.length ? await asset<Record<string, string>>(env, url.origin, `dict/${key[0]}.json`) : null;
  if (!all) return null;
  const term = proper(rows[0][0]);
  const parts = rows.map(([t, source]) => {
    const whole = all[`${source}|${t}`] ?? '';
    // Some entries repeat their heading as a first line.
    return { source, text: whole.toLowerCase().startsWith(t.toLowerCase()) ? whole.slice(t.length).trim() : whole };
  });
  const words = parts.map((p) => p.text).join(' ');
  const path = `dictionary/${key}`;
  const description = clip(words.replace(/\s+/g, ' ').trim(), 200);
  return page(request, env, {
    title: `${term} in the Bible: meaning and where it appears`,
    name: `${term}: Bible dictionary`,
    description,
    path,
    image: `${HOME}${APP}icons/social.jpg`,
    hidden: words.length < 200,
    facts: [trail(['Dictionary', 'dictionary'], [term, path]), { '@type': 'DefinedTerm', name: term, description, url: `${HOME}${APP}${path}`, inDefinedTermSet: `${HOME}${APP}dictionary` }],
    body: `<main class="seo"><h1>${esc(term)}</h1>${parts.map((p) => `<h2>${p.source}’s Bible Dictionary</h2>${p.text.split(/\n+/).map((l) => `<p>${esc(l)}</p>`).join('')}`).join('')}<p><a href="${APP}dictionary">The whole dictionary</a> <a href="${APP}guides">Book guides</a> <a href="${APP}library">Read the Bible</a></p></main>`,
  });
}

/** The site map is a list of four, so Search Console shows how each kind of page is doing. */
const MAPS = ['pages', 'guides', 'dictionary', 'chapters'] as const;
const xml = (body: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}`, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=86400' } });

/** /StudyBible/sitemap.xml, and the four it names: /StudyBible/sitemap-guides.xml and so on. */
export async function sitemap(request: Request, env: Env): Promise<Response> {
  const { origin, pathname } = new URL(request.url);
  const kind = /\/sitemap-([a-z]+)\.xml$/.exec(pathname)?.[1];
  const NS = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
  if (pathname === `${APP}sitemap.xml`) return xml(`<sitemapindex ${NS}>${MAPS.map((m) => `<sitemap><loc>${HOME}${APP}sitemap-${m}.xml</loc></sitemap>`).join('')}</sitemapindex>`);
  let urls: string[];
  if (kind === 'pages') urls = [`${HOME}/`, ...['es', 'de', 'fr', 'browser-addon', 'verse-widget'].map((p) => `${HOME}/${p}`), `${HOME}${APP}`, ...openPages().map((v) => `${HOME}${APP}${v}`)];
  else if (kind === 'dictionary') urls = ((await asset<[string, string][]>(env, origin, 'seo/dictionary.json')) ?? []).map(([s]) => `${HOME}${APP}dictionary/${s}`);
  else if (kind === 'guides' || kind === 'chapters') {
    const list = (await books(env, origin)) ?? [];
    urls =
      kind === 'guides'
        ? list.map((b) => `${HOME}${APP}guides/${slug(b.name)}`)
        : list.flatMap((b) => Array.from({ length: b.chapters }, (_, i) => `${HOME}${APP}read/${b.code.toLowerCase()}/${i + 1}`));
  } else return new Response('Not found', { status: 404 });
  return xml(`<urlset ${NS}>${urls.map((u) => `<url><loc>${u}</loc></url>`).join('')}</urlset>`);
}

export function robots(): Response {
  return new Response(`User-agent: *\nAllow: /\nSitemap: ${HOME}${APP}sitemap.xml\n`, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=86400' } });
}
