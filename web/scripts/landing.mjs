// Puts the landing page (landing/) at the top of the site, beside /StudyBible/,
// and makes its copies in other languages, /es, /de and /fr, from the words in landing.<language>.json.
import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..');

/** The landing page in another language. Fails when a line of the English page has changed. */
export function translated(page, lang, { words, head, verses, english }) {
  const swap = (from, to) => {
    if (!page.includes(from)) throw new Error(`landing.${lang}.json: the page no longer says “${from.slice(0, 80)}”`);
    page = page.replaceAll(from, to);
  };
  swap('<html lang="en">', `<html lang="${lang}">`);
  swap('<link rel="canonical" href="https://branded4life.net/" />', `<link rel="canonical" href="https://branded4life.net/${lang}" />`);
  const at = head.lastIndexOf(' ');
  const list = head.slice(0, at).split(' ');
  page = page.replace(/<h1 .*<\/h1>/, `<h1 aria-label="${head}">${list.map((w, i) => `<span class="w" style="--i:${i}">${w}</span>`).join(' ')} <span class="w" style="--i:${list.length}"><em>${head.slice(at + 1)}</em></span></h1>`);
  for (const [from, to] of words) swap(from, to);
  // The top bar and the menu lead back to English; the foot lists the other languages.
  const own = { es: 'Español', de: 'Deutsch', fr: 'Français' }[lang];
  const back = (a, small) => `<a ${a}href="/?en" lang="en" hreflang="en">English${small ? `<small>${english}</small>` : ''}</a>`;
  const foot = page.indexOf('<footer>');
  page =
    page.slice(0, foot).replace(/<a ([^>]*)href="\/es"[^>]*>Español(<small>[^<]*<\/small>)?<\/a>/g, (_, a, small) => back(a, small)) +
    page.slice(foot).replace(new RegExp(`<a href="/${lang}"[^>]*>${own}</a>`), back('', ''));
  swap('class="brand" href="/"', `class="brand" href="/${lang}"`);
  // Its own verses, and the study Bible opens in its language.
  const from = page.indexOf('// Verse of the day from the site.');
  const to = page.indexOf('// Pictures and words surface');
  if (from < 0 || to < 0) throw new Error('landing.mjs: where is the verse of the day?');
  return `${page.slice(0, from)}const VERSES = ${JSON.stringify(verses)};
        const [text, name, place] = VERSES[Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000) % VERSES.length];
        split(text);
        light();
        document.getElementById('verse-ref').textContent = name;
        document.getElementById('verse').href = '/StudyBible/read/' + place;
        document.addEventListener('click', (e) => { if (e.target.closest('a[href^="/StudyBible/"]')) try { localStorage.getItem('b4l.lang') || localStorage.setItem('b4l.lang', '${lang}'); } catch {} });

        ${page.slice(to)}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const name of readdirSync(join(web, 'landing'))) cpSync(join(web, 'landing', name), join(web, 'dist', name), { recursive: true });
  const page = readFileSync(join(web, 'landing', 'index.html'), 'utf8');
  for (const lang of ['es', 'de', 'fr']) writeFileSync(join(web, 'dist', `${lang}.html`), translated(page, lang, JSON.parse(readFileSync(join(here, `landing.${lang}.json`), 'utf8'))));
  console.log('landing page copied, and its Spanish, German and French copies made');
}
