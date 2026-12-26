// Puts the landing page (landing/) at the top of the site, beside /StudyBible/,
// and makes its Spanish copy, /es, from the words in landing.es.json.
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..');

/** The landing page in Spanish. Fails when a line of the English page has changed. */
export function spanish(page, { words, head, verses }) {
  const swap = (from, to) => {
    if (!page.includes(from)) throw new Error(`landing.es.json: the page no longer says “${from.slice(0, 80)}”`);
    page = page.replaceAll(from, to);
  };
  swap('<html lang="en">', '<html lang="es">');
  swap('<link rel="canonical" href="https://branded4life.net/" />', '<link rel="canonical" href="https://branded4life.net/es" />');
  const at = head.lastIndexOf(' ');
  const list = head.slice(0, at).split(' ');
  page = page.replace(/<h1 .*<\/h1>/, `<h1 aria-label="${head}">${list.map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(' ')} <span class="w" style="--i:${list.length}"><em>${head.slice(at + 1)}</em></span></h1>`);
  for (const [from, to] of words) swap(from, to);
  page = page.replace(/<a ([^>]*)href="\/es"[^>]*>Español(<small>[^<]*<\/small>)?<\/a>/g, (_, a, small) => `<a ${a}href="/?en" lang="en" hreflang="en">English${small ? '<small>This page in English</small>' : ''}</a>`);
  swap('class="brand" href="/"', 'class="brand" href="/es"');
  // Its own verses, and the study Bible opens in Spanish.
  const from = page.indexOf('// Verse of the day from the site.');
  const to = page.indexOf('// Pictures and words surface');
  if (from < 0 || to < 0) throw new Error('landing.mjs: where is the verse of the day?');
  return `${page.slice(0, from)}const VERSES = ${JSON.stringify(verses)};
        const [text, name, place] = VERSES[Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000) % VERSES.length];
        split(text);
        light();
        document.getElementById('verse-ref').textContent = name;
        document.getElementById('verse').href = '/StudyBible/read/' + place;
        document.addEventListener('click', (e) => { if (e.target.closest('a[href^="/StudyBible/"]')) try { localStorage.getItem('b4l.lang') || localStorage.setItem('b4l.lang', 'es'); } catch {} });

        ${page.slice(to)}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const name of readdirSync(join(web, 'landing'))) cpSync(join(web, 'landing', name), join(web, 'dist', name), { recursive: true });
  writeFileSync(join(web, 'dist', 'es.html'), spanish(readFileSync(join(web, 'landing', 'index.html'), 'utf8'), JSON.parse(readFileSync(join(here, 'landing.es.json'), 'utf8'))));
  console.log('landing page copied, and its Spanish copy made');
}
