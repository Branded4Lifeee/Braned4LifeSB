// Tells Bing, and the search engines that share its list, which pages are new
// or changed (indexnow.org). Google does not take part; it reads the site map.
//   node scripts/tell-search.mjs pages guides dictionary chapters
// The kinds are the site maps of worker/seo.ts. The key is the name of the
// text file in landing/, which proves the site is ours; it is not secret.
const KEY = 'b4l7c1e0d92f54a6b83e5d1f';
const HOME = 'https://branded4life.net';
const kinds = process.argv.slice(2);
if (!kinds.length) throw new Error('Name the kinds of page that changed: pages, guides, dictionary, chapters.');
const proof = await (await fetch(`${HOME}/${KEY}.txt`)).text();
if (proof.trim() !== KEY) throw new Error('The key file is not on the site yet.');
for (const kind of kinds) {
  const r = await fetch(`${HOME}/StudyBible/sitemap-${kind}.xml`);
  if (!r.ok) throw new Error(`No site map called ${kind}.`);
  const urlList = [...(await r.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const sent = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: 'branded4life.net', key: KEY, keyLocation: `${HOME}/${KEY}.txt`, urlList }),
  });
  console.log(`${kind}: ${urlList.length} pages, answer ${sent.status}`);
  if (!sent.ok) throw new Error(await sent.text());
}
