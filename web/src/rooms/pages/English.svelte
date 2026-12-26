<script lang="ts">
  // English for people who speak something else, out of the Gospel of John and
  // the psalms: hear it slowly, learn the words, fill the gaps, say it.
  import { host, named, placeOf, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import { chime, finish, listen } from '../ear';
  import data from '../content/tongues.json';
  import Aloud from '../parts/Aloud.svelte';
  const LANGS: [string, string][] = [['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['vi', 'Tiếng Việt']];
  const mine = document.documentElement.lang.slice(0, 2);
  const s = keep('english', { from: LANGS.some((l) => l[0] === mine) ? mine : 'es', on: 0, done: {} as Record<number, boolean>, speed: 0.6 });
  const all = data.english;
  let open = $state(false);
  const u = $derived(all[s.on]);
  const at = $derived(placeOf(u.ref)!);
  const to = $derived(Number(u.ref.split('-')[1]) || at.verse!);
  let mineToo = $state(new Map<number, string>());
  let lines = $state<{ n: number; text: string }[]>([]);
  $effect(() => { const [p, l] = [at, s.from]; void host.verses(p.book, p.chapter, l).then((v) => (mineToo = new Map(v.map((x) => [x.n, x.text])))); void host.verses(p.book, p.chapter, 'en').then((v) => (lines = v.filter((x) => x.n >= p.verse! && x.n <= to))); });
  const clean = (x: string) => x.toLowerCase().replace(/[^a-z' ]/g, '');
  /** The first line with a gap for each word being learned. */
  const gaps = $derived.by(() => {
    const want = u.words.map((w) => clean(w[0]));
    for (const l of lines) { const parts = l.text.split(' '); if (parts.some((p) => want.includes(clean(p)))) return parts.map((p) => ({ p, gap: want.includes(clean(p)) })); }
    return [];
  });
  let filled = $state<Record<number, string>>({});
  let mark = $state<'' | 'hear' | 'think'>('');
  let heard = $state('');
  let bad = $state('');
  function go(i: number) { s.on = i; open = true; filled = {}; heard = bad = ''; scrollTo(0, 0); }
  const say = (x: string) => host.say(x, 'en', 0.75).catch(() => {});
  const right = $derived(gaps.every((g, i) => !g.gap || filled[i] === clean(g.p)));
  async function speak() {
    if (mark === 'hear') return finish();
    bad = heard = '';
    mark = 'hear';
    await chime();
    const got = await listen(() => {}, 'en');
    mark = '';
    if ('why' in got) bad = got.why === 'mic' ? t('The microphone is not allowed. Allow it in the settings of this device, and try again.') : got.why === 'silent' ? t('I heard nothing. Come closer and try again.') : got.why === 'limit' ? t('That is all the checking for today. Read it aloud to yourself.') : t('This part needs a connection.');
    else heard = got.text;
  }
  const said = $derived(new Set(clean(heard).split(/\s+/)));
</script>

{#if !open}
  <div class="hero"><img src={host.art(38, true)} alt="" /><h2>{t('English, one verse at a time')}</h2><p>{t('Hear it slowly, with your own language underneath. Then learn five words and say it yourself.')}</p></div>
  <label>{t('I speak')}<select bind:value={s.from}>{#each LANGS as [k, n] (k)}<option value={k} lang={k}>{n}</option>{/each}</select></label>
  <button class="btn wide" onclick={() => go(Math.min(all.findIndex((_, i) => !s.done[i]) < 0 ? 0 : all.findIndex((_, i) => !s.done[i]), all.length - 1))}>{Object.keys(s.done).length ? t('Go on') : t('Begin')}</button>
  <h2>{t('Every lesson')}</h2>
  <ol class="all">{#each all as x, i (x.ref)}<li><button onclick={() => go(i)}><b>{i + 1}</b><span lang="en">{x.t}</span><small>{s.done[i] ? '✓' : named(x.ref)}</small></button></li>{/each}</ol>
{:else}
  <button class="btn soft" onclick={() => (open = false)}>{t('Every lesson')}</button>
  <h2 class="name" lang="en">{u.t}</h2>
  <Aloud {at} {to} lang="en" voice="af_heart" bind:speed={s.speed} under={mineToo} />
  <h2>{t('The words')}</h2>
  <ul class="words">{#each u.words as [en, es] (en)}<li><button onclick={() => say(en)}><strong lang="en">{en}</strong>{#if s.from === 'es'}<span lang="es">{es}</span>{/if}<i aria-hidden="true">▶</i></button></li>{/each}</ul>
  {#if gaps.length}<h2>{t('Fill the gaps')}</h2>
    <p class="fill" lang="en">{#each gaps as g, i (i)}{#if g.gap}<select aria-label={t('Which word?')} class:ok={filled[i] === clean(g.p)} class:no={filled[i] && filled[i] !== clean(g.p)} bind:value={filled[i]}><option value={undefined}>…</option>{#each u.words as [w] (w)}<option value={clean(w)}>{w}</option>{/each}</select>{:else}{g.p}{/if}{' '}{/each}</p>
    {#if right}<p class="good" role="status">{t('All right.')} ✓</p>{/if}{/if}
  <h2>{t('Say it')}</h2>
  <p class="fill" lang="en">{#each (lines[0]?.text ?? '').split(' ') as w, i (i)}<span class:ok={heard && said.has(clean(w))} class:no={heard && !said.has(clean(w))}>{w}</span>{' '}{/each}</p>
  <button class="btn wide" onclick={speak}>{mark === 'hear' ? t('I am listening. Tap when you are done') : heard ? t('Say it again') : t('Say it')}</button>
  {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
  {#if heard}<p class="note" role="status">{t('I heard: {words}', { words: heard })}</p>{/if}
  <button class="btn soft wide next" onclick={() => { s.done[s.on] = true; if (s.on + 1 < all.length) go(s.on + 1); else open = false; }}>{s.on + 1 < all.length ? t('Next lesson') : t('Finish')}</button>
  <p class="note">{t('What you say is sent to this site, written down and dropped at once.')}</p>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); margin-bottom: 0; } .all, .words { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .all button { display: grid; grid-template-columns: 2.4rem 1fr auto; align-items: center; width: 100%; min-height: 56px; padding: 0 16px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--text); font: 400 1.1rem var(--reading-font); text-align: left; cursor: pointer; } .all b { color: var(--accent); } .all small { color: var(--muted); font-family: var(--ui-font); }
  .words button { display: grid; grid-template-columns: 1fr 1fr auto; align-items: center; width: 100%; min-height: 56px; padding: 0 16px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--text); text-align: left; cursor: pointer; } .words strong { font: 600 1.35rem var(--reading-font); } .words i { color: var(--accent); font-style: normal; }
  .fill { font: 400 1.4rem/2 var(--reading-font); } .fill select { display: inline-block; width: auto; min-height: 44px; padding: 2px 8px; font-size: 1.1rem; } .fill .ok { color: #7fd0a8; border-color: #7fd0a8; } .fill .no { color: var(--accent); border-color: var(--accent); text-decoration: underline wavy; text-underline-offset: 6px; } .good { color: #7fd0a8; font-weight: 600; } .next { margin-top: 18px; }
</style>
