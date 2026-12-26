<script lang="ts">
  // What a chapter says, in a few easy sentences. It is not Scripture, and the
  // page never lets the two be mixed up.
  import { onDestroy } from 'svelte';
  import { host, named, placeOf, refAt, t, tongue, typed } from '../host';
  import { siegeProblem } from '../siege';
  const START = ['PSA 23', 'LUK 15', 'JHN 3', 'GEN 1', 'ROM 8', 'EXO 20'];
  let ref = $state('');
  let lines = $state<string[]>([]);
  let verses = $state<{ n: number; text: string }[]>([]);
  let which = $state('');
  let bad = $state('');
  let busy = $state(false);
  let saying = $state(-1);
  let turn = 0;
  const lang = document.documentElement.lang.slice(0, 2) || 'en';
  async function open(r: string) {
    stop();
    ref = r; lines = []; bad = ''; busy = true;
    const p = placeOf(r)!;
    verses = await host.verses(p.book, p.chapter);
    const got = await host.api('POST', '/siege/plain', { ref: r.replace(' ', '.'), lang }).catch(() => ({ status: 0, data: null }));
    if (ref !== r) return;
    busy = false;
    if (got.status === 200 && Array.isArray(got.data?.lines)) lines = got.data.lines;
    else bad = siegeProblem(got);
  }
  function choose(e: Event) {
    e.preventDefault();
    const p = typed(which);
    if (!p) return void (bad = t('Write a chapter such as Psalm 23 or Romans 8.'));
    which = '';
    void open(refAt({ book: p.book, chapter: p.chapter }));
  }
  async function aloud() {
    const mine = ++turn;
    for (let i = 0; i < lines.length && mine === turn; i++) { saying = i; await host.say(lines[i], lang).catch(() => {}); }
    if (mine === turn) saying = -1;
  }
  function stop() { turn++; saying = -1; host.hush(); }
  function next() { const p = placeOf(ref)!; const b = host.books.find((x) => x.id === p.book)!; if (p.chapter < b.chapters) { void open(refAt({ book: b.id, chapter: p.chapter + 1 })); scrollTo(0, 0); } }
  if (host.given?.place) void open(refAt({ book: host.given.place.book, chapter: host.given.place.chapter }));
  onDestroy(stop);
</script>

<form onsubmit={choose}><input type="text" bind:value={which} aria-label={t('A chapter')} placeholder={t('Any chapter, such as Psalm 1')} /><button class="btn" disabled={!which.trim()}>{t('Open')}</button></form>
{#if ref}
  <h2 lang={tongue()}>{named(ref)}</h2>
  <section class="plain" aria-label={t('Plain words, not Scripture')}>
    <p class="tag">{t('Plain words. This is not the Bible.')}</p>
    {#if busy}<p class="say">{t('One moment…')}</p>
    {:else if lines.length}
      {#each lines as l, i (i)}<p class="say" class:now={saying === i}>{l}</p>{/each}
      <button class="btn wide" onclick={() => (saying >= 0 ? stop() : aloud())}>{saying >= 0 ? t('Stop') : t('Read it to me')}</button>
    {/if}
    {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
    {#if lines.length}<p class="note">{t('Siege, an AI trained on the Bible, wrote these lines to help you begin. It can be wrong. The Bible’s own words are below.')}</p>{/if}
  </section>
  <h2>{t('The Bible’s own words')}</h2>
  <div class="bible" lang={tongue()}>{#each verses as v (v.n)}<p><sup>{v.n}</sup>{v.text}</p>{/each}</div>
  <div class="line even"><button class="btn soft" onclick={() => host.ride('read', placeOf(ref)!)}>{t('Hear the chapter')}</button><button class="btn soft" onclick={next}>{t('Next chapter')}</button></div>
{:else}
  {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
  <p class="lead">{t('A hard chapter, said in a few easy sentences first. Then you read it, or hear it, in the Bible’s own words.')}</p>
  <div class="cards two" lang={tongue()}>{#each START as r (r)}<button class="card" onclick={() => open(r)}><strong>{named(r)}</strong></button>{/each}</div>
{/if}

<style>
  form { display: grid; grid-template-columns: 1fr auto; gap: 10px; }
  .plain { padding: var(--space-4); border: 2px dashed var(--accent); border-radius: 20px; background: color-mix(in srgb, var(--accent) 8%, var(--surface)); }
  .tag { margin: 0 0 var(--space-3); font: 700 1rem var(--ui-font); color: var(--accent); }
  .say { margin: 0; padding: 7px 0; font: 500 1.3rem/1.5 var(--ui-font); transition: opacity 200ms; } .now { color: var(--accent); }
  .bible p { margin: 0 0 10px; font: 1.35rem/1.6 var(--reading-font); } sup { margin-inline-end: 6px; color: var(--muted); font: 0.8rem var(--ui-font); }
</style>
