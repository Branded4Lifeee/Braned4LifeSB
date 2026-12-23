// Photos, GIFs and videos in messages, and the preview of a link
// (notes/MESSAGING.md). Files are kept in R2 under media/<conversation>/ and
// given only to members of the conversation, by worker/messages.ts.

export const MEDIA_TYPES: Record<string, 'image' | 'gif' | 'video'> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'image/heic': 'image',
  'image/gif': 'gif',
  'video/mp4': 'video',
  'video/webm': 'video',
  'video/quicktime': 'video',
  'video/3gpp': 'video',
};
/** Most a file of each kind may weigh. A Worker takes 100 MB at most. */
export const MEDIA_BYTES = { image: 12_000_000, gif: 12_000_000, video: 60_000_000 } as const;

export interface MediaFiles {
  put(key: string, value: ReadableStream | ArrayBuffer, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(
    key: string,
    options?: { range?: { offset: number; length?: number } | { suffix: number } },
  ): Promise<{ body: ReadableStream | null; size: number; httpMetadata?: { contentType?: string }; range?: { offset?: number; length?: number } } | null>;
  head(key: string): Promise<{ size: number; httpMetadata?: { contentType?: string } } | null>;
  delete(key: string | string[]): Promise<void>;
  list(options: { prefix: string; cursor?: string; limit?: number }): Promise<{ objects: { key: string; uploaded: Date }[]; truncated: boolean; cursor?: string }>;
}

export interface Media {
  key: string;
  kind: 'image' | 'gif' | 'video';
  w: number | null;
  h: number | null;
}

const side = (v: string | null) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 && n <= 20_000 ? n : null;
};

/** Takes the file sent to /c/<id>/media and keeps it. An error text when it cannot be. */
export async function takeMedia(request: Request, convo: string, files: MediaFiles, key: string): Promise<Media | string> {
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const kind = MEDIA_TYPES[type];
  if (!kind) return 'That kind of file cannot be sent. Send a photo, a GIF or a video.';
  const most = MEDIA_BYTES[kind];
  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > most) return kind === 'video' ? 'That video is too big. Send one under 60 MB.' : 'That picture is too big. Send one under 12 MB.';
  const body = await request.arrayBuffer();
  if (!body.byteLength) return 'That file is empty.';
  if (body.byteLength > most) return kind === 'video' ? 'That video is too big. Send one under 60 MB.' : 'That picture is too big. Send one under 12 MB.';
  if (!looksLike(new Uint8Array(body, 0, Math.min(16, body.byteLength)), type)) return 'That kind of file cannot be sent. Send a photo, a GIF or a video.';
  await files.put(key, body, { httpMetadata: { contentType: type } });
  const asked = new URL(request.url).searchParams;
  return { key, kind, w: side(asked.get('w')), h: side(asked.get('h')) };
}

/** Whether the first bytes match the type claimed, so nothing else is kept as a picture. */
export function looksLike(b: Uint8Array, type: string): boolean {
  const at = (i: number, ...v: number[]) => v.every((x, j) => b[i + j] === x);
  const ascii = (i: number, s: string) => at(i, ...[...s].map((c) => c.charCodeAt(0)));
  switch (type) {
    case 'image/jpeg':
      return at(0, 0xff, 0xd8, 0xff);
    case 'image/png':
      return at(0, 0x89, 0x50, 0x4e, 0x47);
    case 'image/gif':
      return ascii(0, 'GIF8');
    case 'image/webp':
      return ascii(0, 'RIFF') && ascii(8, 'WEBP');
    case 'image/heic':
    case 'video/mp4':
    case 'video/quicktime':
    case 'video/3gpp':
      return ascii(4, 'ftyp');
    case 'video/webm':
      return at(0, 0x1a, 0x45, 0xdf, 0xa3);
    default:
      return false;
  }
}

/** Gives a kept file, with ranges so a video can be played from any point. */
export async function serveMedia(request: Request, files: MediaFiles, key: string): Promise<Response> {
  const head = await files.head(key);
  if (!head) return Response.json({ error: 'That message is gone.' }, { status: 404 });
  const type = head.httpMetadata?.contentType ?? 'application/octet-stream';
  const headers: Record<string, string> = {
    'content-type': type,
    'cache-control': 'private, max-age=604800, immutable',
    'accept-ranges': 'bytes',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; sandbox",
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (range && (range[1] || range[2])) {
    let start: number;
    let end: number;
    if (!range[1]) {
      start = Math.max(0, head.size - Number(range[2]));
      end = head.size - 1;
    } else {
      start = Number(range[1]);
      end = range[2] ? Math.min(Number(range[2]), head.size - 1) : head.size - 1;
    }
    if (start >= head.size || start > end) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${head.size}` } });
    const part = await files.get(key, { range: { offset: start, length: end - start + 1 } });
    if (!part) return Response.json({ error: 'That message is gone.' }, { status: 404 });
    return new Response(part.body, { status: 206, headers: { ...headers, 'content-range': `bytes ${start}-${end}/${head.size}`, 'content-length': String(end - start + 1) } });
  }
  const file = await files.get(key);
  if (!file) return Response.json({ error: 'That message is gone.' }, { status: 404 });
  return new Response(file.body, { headers: { ...headers, 'content-length': String(head.size) } });
}

/** Once a day: media whose message is gone, whichever way it went. */
export async function tidyMedia(db: { prepare(sql: string): { bind(...v: unknown[]): { all<T>(): Promise<{ results: T[] }> } } }, files: MediaFiles, now = Date.now()) {
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const got = await files.list({ prefix: 'media/', cursor, limit: 500 });
    const old = got.objects.filter((o) => o.uploaded.getTime() < now - 3_600_000).map((o) => o.key);
    const kept = new Set<string>();
    for (let i = 0; i < old.length; i += 80) {
      const some = old.slice(i, i + 80);
      for (const r of (await db.prepare(`SELECT media FROM convo_messages WHERE media IN (${some.map(() => '?').join(',')})`).bind(...some).all<{ media: string }>()).results) kept.add(r.media);
    }
    const gone = old.filter((k) => !kept.has(k));
    if (gone.length) await files.delete(gone);
    if (!got.truncated) return;
    cursor = got.cursor;
  }
}

// Link previews.

export interface Link {
  url: string;
  title: string;
  about: string;
  site: string;
  /** The page's picture; fetched for the reader through /m/<n>/link-image, so the site never sees them. */
  image: string | null;
}

/** The first web address in a message, if any. */
export function firstLink(text: string): string | null {
  const m = /\bhttps?:\/\/[^\s<>"'`]+[^\s<>"'`.,;:!?)\]}]/i.exec(text) ?? /\b(?:www\.)[a-z0-9-]+(?:\.[a-z0-9-]+)+[^\s<>"'`]*[^\s<>"'`.,;:!?)\]}]/i.exec(text);
  if (!m) return null;
  const raw = m[0].startsWith('http') ? m[0] : `https://${m[0]}`;
  return safeUrl(raw);
}

/** Only ordinary public web addresses, so a message cannot make the server call inside a network. */
export function safeUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password) return null;
  if (u.port && u.port !== '80' && u.port !== '443') return null;
  const h = u.hostname.toLowerCase();
  if (!h.includes('.') || h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.localhost') || h === 'localhost') return null;
  if (/^[\d.]+$/.test(h) || h.startsWith('[')) return null;
  return u.toString();
}

const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n))))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16))))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
const tidy = (s: string | undefined, most: number) => (s ? decode(s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most) : '');

/** The title, words and picture a page gives for sharing (Open Graph, else its title). */
export function readPage(html: string, url: string): Omit<Link, 'url'> | null {
  const head = html.slice(0, 300_000);
  const meta: Record<string, string> = {};
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const key = /\b(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const content = /\bcontent\s*=\s*"([^"]*)"/i.exec(tag)?.[1] ?? /\bcontent\s*=\s*'([^']*)'/i.exec(tag)?.[1];
    if (key && content !== undefined && !(key in meta)) meta[key] = content;
  }
  const title = tidy(meta['og:title'] ?? meta['twitter:title'] ?? /<title[^>]*>([^<]*)<\/title>/i.exec(head)?.[1], 140);
  if (!title) return null;
  const about = tidy(meta['og:description'] ?? meta['twitter:description'] ?? meta['description'], 220);
  const site = tidy(meta['og:site_name'], 60) || new URL(url).hostname.replace(/^www\./, '');
  let image: string | null = null;
  const pic = meta['og:image:secure_url'] ?? meta['og:image'] ?? meta['twitter:image'] ?? meta['twitter:image:src'];
  if (pic) {
    try {
      image = safeUrl(new URL(decode(pic), url).toString());
    } catch {
      image = null;
    }
  }
  return { title, about, site, image };
}

/** Looks the link up, in at most a few seconds; null when the page gives nothing. */
export async function linkPreview(url: string, fetcher: typeof fetch = fetch): Promise<Link | null> {
  try {
    const r = await fetcher(url, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; Branded4LifeBot/1.0; +https://branded4life.net)', accept: 'text/html,application/xhtml+xml' },
      redirect: 'follow',
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('html') || !r.body) return null;
    // Read the start of the page only.
    const reader = r.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < 300_000) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.byteLength;
      if (new TextDecoder().decode(value).includes('</head>')) break;
    }
    void reader.cancel().catch(() => {});
    const all = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) {
      all.set(c, at);
      at += c.byteLength;
    }
    const html = new TextDecoder().decode(all);
    const final = safeUrl(r.url || url) ?? url;
    const page = readPage(html, final);
    return page ? { url, ...page } : null;
  } catch {
    return null;
  }
}

/** The page's picture, passed through, so the reader's address is not given to the site. */
export async function linkImage(image: string, fetcher: typeof fetch = fetch): Promise<Response> {
  const url = safeUrl(image);
  const none = () => new Response(null, { status: 404 });
  if (!url) return none();
  try {
    const r = await fetcher(url, { headers: { accept: 'image/*' }, redirect: 'follow', signal: AbortSignal.timeout(5000), cf: { cacheTtl: 86400, cacheEverything: true } } as RequestInit);
    const type = (r.headers.get('content-type') ?? '').split(';')[0].trim();
    if (!r.ok || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(type)) return none();
    if (Number(r.headers.get('content-length') ?? 0) > 5_000_000) return none();
    return new Response(r.body, { headers: { 'content-type': type, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } });
  } catch {
    return none();
  }
}
