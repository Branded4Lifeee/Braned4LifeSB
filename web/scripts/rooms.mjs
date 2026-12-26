// Builds the rooms for the app: assets/rooms/index.html, which holds what every
// room needs, and one small file for each room, read when it is opened. Run it
// after changing anything in src/rooms or its translations:
//   npm run rooms
// tests/rooms.test.ts fails while the files are older than their sources.
//
// The app opens files, not addresses, and there a browser will not import a
// module. So each piece is a plain script that hands its code to `b4lGive`, and
// `b4lGet` reads a piece with all it needs.
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build } from 'vite';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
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
 * here, one file for each, and nothing is fetched. */
const alone = {
  name: 'alone',
  enforce: 'pre',
  resolveId(id, from) {
    if (id === 'virtual:room-words' || id.endsWith('i18n/index.svelte')) return '\0words';
    if (id === './load') return '\0load';
    if (from?.endsWith('visual/map.ts') && (id === '../base' || id === '../search')) return '\0nothing';
    return null;
  },
  load(id) {
    if (id === '\0nothing') return 'export const at = (x) => x; export const allNames = async () => [];';
    if (id === '\0load') return 'export const loadPage = async (key) => (await window.b4lGet(`page-${key}.js`)).default;';
    if (id !== '\0words') return null;
    return `export const lang = { code: 'en' };
let list = {};
export const setWords = async (code) => {
  if (!${JSON.stringify(LISTS)}.includes(code)) return;
  list = await window.b4lGet('words-' + code + '.js');
  lang.code = code;
};
export const msg = (x) => x;
export const locale = () => (lang.code === 'en' ? 'en-GB' : lang.code);
export function t(text, vars) {
  const out = list[text] || text.slice(text.indexOf('|') + 1);
  return vars ? out.replace(/\\{(\\w+)\\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : out;
}`;
  },
};

/** Runs in the page before any piece of it. [needs] says which pieces a piece
 * asks for. */
function loader(needs) {
  const given = {};
  const made = {};
  const coming = {};
  window.b4lGive = (name, body) => (given[name] = body);
  const use = (name) => {
    if (made[name]) return made[name].exports;
    const module = (made[name] = { exports: {} });
    given[name]((from) => use(from.replace('./', '')), module, module.exports);
    return module.exports;
  };
  const all = (name, seen = new Set()) => {
    if (seen.has(name)) return seen;
    seen.add(name);
    for (const n of needs[name] ?? []) all(n, seen);
    return seen;
  };
  const read = (name) =>
    given[name]
      ? null
      : (coming[name] ??= new Promise((done, fail) => {
          const tag = document.createElement('script');
          tag.src = name;
          tag.onload = done;
          tag.onerror = () => {
            delete coming[name];
            tag.remove();
            fail(new Error(name));
          };
          document.head.append(tag);
        }));
  window.b4lGet = async (name) => {
    await Promise.all([...all(name)].map(read));
    return use(name);
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pages = Object.fromEntries(readdirSync(join(src, 'pages')).filter((n) => n.endsWith('.svelte')).map((n) => [`page-${n.slice(0, -7).toLowerCase()}`, join(src, 'pages', n)]));
  const got = await build({
    configFile: false,
    root: web,
    logLevel: 'warn',
    publicDir: false,
    plugins: [alone, svelte({ configFile: false })],
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      target: 'es2020',
      cssCodeSplit: false,
      lib: { entry: { app: join(src, 'app.ts'), ...pages }, formats: ['cjs'] },
      rolldownOptions: { output: { exports: 'named', entryFileNames: '[name].js', chunkFileNames: 'part-[name]-[hash].js', minify: true } },
    },
  });
  const made = (Array.isArray(got) ? got[0] : got).output;
  const pieces = made.filter((o) => o.type === 'chunk');
  const needs = Object.fromEntries(pieces.filter((p) => p.imports.length).map((p) => [p.fileName, p.imports]));
  const wrapped = (p) => `b4lGive(${JSON.stringify(p.fileName)},function(require,module,exports){${p.code.replace(/Promise\.resolve\(\)\.then\(\(\)=>(?:\w+\()?require\([`'"]\.\/([\w.-]+)[`'"]\)\)?(?:,\d+)?\)/g, 'b4lGet("$1")')}\n});`;
  const first = new Set();
  const with_ = (name) => {
    if (first.has(name)) return;
    first.add(name);
    for (const n of needs[name] ?? []) with_(n);
  };
  with_('app.js');
  const code = `(${loader})(${JSON.stringify(needs)});\n${pieces.filter((p) => first.has(p.fileName)).map(wrapped).join('\n')}\nb4lGet("app.js");`.replaceAll('</script', '<\\/script');
  const style = readFileSync(join(web, 'src/app.css'), 'utf8').replace(/^@font-face.*$/gm, '') + made.filter((o) => o.fileName.endsWith('.css')).map((o) => o.source).join('\n');
  const page = readFileSync(join(web, 'rooms.html'), 'utf8')
    .replace('/*style*/', () => style)
    .replace('<!--script-->', () => `<!--${stamp()}--><script>${code}</script>`);
  const folder = dirname(OUT);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  writeFileSync(OUT, page);
  let bytes = page.length;
  const put = (name, text) => (writeFileSync(join(folder, name), text), (bytes += text.length));
  for (const p of pieces) if (!first.has(p.fileName)) put(p.fileName, wrapped(p));
  for (const [code, list] of Object.entries(words())) put(`words-${code}.js`, `b4lGive("words-${code}.js",function(require,module){module.exports=${JSON.stringify(list)}});`);
  console.log(`rooms: ${(page.length / 1024).toFixed(0)} KB to start with, ${(bytes / 1024).toFixed(0)} KB in ${readdirSync(folder).length} files`);
}
