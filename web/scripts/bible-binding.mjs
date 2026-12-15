// Adds Siege's Bible database to wrangler.jsonc for publishing, given its name
// and id (the Website workflow builds and loads it). Run after d1-binding.mjs.
import { readFileSync, writeFileSync } from 'node:fs';

const [name, id] = process.argv.slice(2);
if (!name || !id || !/^[0-9a-f-]{36}$/.test(id)) {
  console.log('No Bible database for Siege; publishing without it.');
  process.exit(0);
}
const file = new URL('../wrangler.jsonc', import.meta.url);
const text = readFileSync(file, 'utf8');
if (text.includes('"binding": "BIBLE"')) process.exit(0);
const entry = `{ "binding": "BIBLE", "database_name": "${name}", "database_id": "${id}" }`;
let next;
if (text.includes('"d1_databases": [')) next = text.replace('"d1_databases": [', `"d1_databases": [${entry}, `);
else if (text.includes('"observability"')) next = text.replace('"observability"', `"d1_databases": [${entry}],\n  "observability"`);
else throw new Error('wrangler.jsonc has changed; update scripts/bible-binding.mjs');
writeFileSync(file, next);
console.log('Bible database bound.');
