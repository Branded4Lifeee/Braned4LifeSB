// Builds the games as one file for the app: assets/games/index.html.
// Run it after changing anything in src/games or its translations:
//   npm run games
// tests/games.test.ts fails while the file is older than its sources.
import { build } from 'vite';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LISTS, listPath } from './i18n-keys.mjs';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(web, 'src/games');
export const OUT = join(web, '../assets/games/index.html');
const files = (dir) => readdirSync(dir).sort().flatMap((n) => (statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]));

/** The games' own part of each language's list. */
export function words() {
  const used = new Set();
  for (const f of files(src)) if (f.endsWith('.ts')) for (const m of readFileSync(f, 'utf8').matchAll(/\b(?:t|msg)\(\s*'((?:[^'\\\n]|\\.)*)'/g)) used.add(m[1].replace(/\\(.)/g, '$1'));
  return Object.fromEntries(LISTS.map((code) => {
    const list = JSON.parse(readFileSync(listPath(code), 'utf8'));
    return [code, Object.fromEntries([...used].filter((k) => list[k]).map((k) => [k, list[k]]))];
  }));
}
export function stamp() {
  const hash = createHash('sha256');
  for (const f of [...files(src), join(web, 'games.html')]) hash.update(readFileSync(f, 'utf8').replace(/\r/g, ''));
  return hash.update(JSON.stringify(words())).digest('hex').slice(0, 16);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const got = await build({
    configFile: false,
    root: web,
    logLevel: 'warn',
    publicDir: false,
    plugins: [{ name: 'words', resolveId: (id) => (id === 'virtual:game-words' ? '\0words' : null), load: (id) => (id === '\0words' ? `export default ${JSON.stringify(words())}` : null) }],
    build: { write: false, target: 'es2020', lib: { entry: join(src, 'app.ts'), formats: ['iife'], name: 'B4LGames' } },
  });
  const code = (Array.isArray(got) ? got[0] : got).output.find((o) => o.type === 'chunk').code.replaceAll('</script', '<\\/script');
  const page = readFileSync(join(web, 'games.html'), 'utf8').replace('<!--script-->', () => `<!--${stamp()}--><script>${code}</script>`);
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, page);
  console.log(`games: ${(page.length / 1024).toFixed(0)} KB`);
}
