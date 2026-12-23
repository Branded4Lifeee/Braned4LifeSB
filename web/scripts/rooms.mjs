// Builds the rooms of phases 7 and 8 as one file for the app:
// assets/rooms/index.html. Run it after changing anything in src/rooms or its
// translations:
//   npm run rooms
// tests/rooms.test.ts fails while the file is older than its sources.
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build } from 'vite';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LISTS, listPath } from './i18n-keys.mjs';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(web, 'src/rooms');
export const OUT = join(web, '../assets/rooms/index.html');
const files = (dir) => readdirSync(dir).sort().flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]));
/** What the rooms borrow from the rest of the website. */
const shared = ['moments/HelpFirst.svelte', 'UrgentHelp.svelte', 'feelings.ts', 'themes.ts', 'page/look.ts', 'visual/journeys.ts', 'visual/journeys.json', 'visual/map.ts'].map((f) => join(web, 'src/lib', f));

/** The rooms' own part of each language's list. */
export function words() {
  const used = new Set();
  const call = /\b(?:t|msg)\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)")/g;
  for (const f of [...files(src), ...shared.slice(0, 2)]) if (/\.(ts|svelte)$/.test(f)) for (const m of readFileSync(f, 'utf8').matchAll(call)) used.add((m[1] ?? m[2]).replace(/\\(.)/g, '$1'));
  return Object.fromEntries(LISTS.map((code) => {
    const list = JSON.parse(readFileSync(listPath(code), 'utf8'));
    return [code, Object.fromEntries([...used].filter((k) => list[k]).map((k) => [k, list[k]]))];
  }));
}
export function stamp() {
  const hash = createHash('sha256');
  for (const f of [...files(src), ...shared, join(web, 'src/app.css'), join(web, 'rooms.html')]) hash.update(readFileSync(f, 'utf8').replace(/\r/g, ''));
  return hash.update(JSON.stringify(words())).digest('hex').slice(0, 16);
}

/** In the app there is no website around the rooms: its languages come from
 * here, and nothing is fetched. */
const alone = {
  name: 'alone',
  enforce: 'pre',
  resolveId(id, from) {
    if (id === 'virtual:room-words' || id.endsWith('i18n/index.svelte')) return '\0words';
    if (from?.endsWith('visual/map.ts') && (id === '../base' || id === '../search')) return '\0nothing';
    return null;
  },
  load(id) {
    if (id === '\0nothing') return 'export const at = (x) => x; export const allNames = async () => [];';
    if (id !== '\0words') return null;
    return `const lists = ${JSON.stringify(words())};
export const lang = { code: 'en' };
export const setWords = (code) => { lang.code = code in lists ? code : 'en'; };
export const msg = (x) => x;
export const locale = () => (lang.code === 'en' ? 'en-GB' : lang.code);
export function t(text, vars) {
  const out = lists[lang.code]?.[text] || text.slice(text.indexOf('|') + 1);
  return vars ? out.replace(/\\{(\\w+)\\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : out;
}`;
  },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const got = await build({
    configFile: false,
    root: web,
    logLevel: 'warn',
    publicDir: false,
    plugins: [alone, svelte({ configFile: false })],
    build: { write: false, target: 'es2020', cssCodeSplit: false, lib: { entry: join(src, 'app.ts'), formats: ['iife'], name: 'B4LRooms' } },
  });
  const made = (Array.isArray(got) ? got[0] : got).output;
  const code = made.find((o) => o.type === 'chunk').code.replaceAll('</script', '<\\/script');
  const style = readFileSync(join(web, 'src/app.css'), 'utf8').replace(/^@font-face.*$/gm, '') + made.filter((o) => o.fileName.endsWith('.css')).map((o) => o.source).join('\n');
  const page = readFileSync(join(web, 'rooms.html'), 'utf8')
    .replace('/*style*/', () => style)
    .replace('<!--script-->', () => `<!--${stamp()}--><script>${code}</script>`);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, page);
  console.log(`rooms: ${(page.length / 1024).toFixed(0)} KB`);
}
