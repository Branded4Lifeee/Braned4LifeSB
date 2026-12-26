<script lang="ts">
  // A whole chapter, a few lines at a time. The page is the chapter itself:
  // what is yours is lit, the rest waits in the dark.
  import { host, named, placeOf, refAt, t, tongue, typed } from '../host';
  import { HAD, heart, note, pieces, share, split } from '../heart';
  import { initials } from '../../lib/memory';
  import SayIt from '../parts/SayIt.svelte';
  const s = heart();
  const START: [string, string][] = [['PSA 23', t('Six verses. Start here.')], ['JHN 15', t('The vine and the branches')], ['ROM 8', t('The long one. It is worth it.')], ['PSA 121', t('I lift up my eyes')], ['PSA 91', t('For a hard season')], ['1CO 13', t('What love is')]];
  let at = $state('');
  let step = $state<'all' | 'read' | 'letters' | 'say' | 'join'>('all');
  let last = $state(0);
  let said = $state('');
  let problem = $state('');
  const place = $derived(at ? placeOf(at) : null);
  let parts = $state.raw<{ n: number; text: string }[][]>([]);
  const known = $derived(at ? (s.chapters[at] ?? 0) : 0);
  const doing = $derived(parts[Math.min(known, parts.length - 1)] ?? []);
  const text = $derived(doing.map((v) => v.text).join(' '));
  const before = $derived(known ? [...parts[known - 1], ...doing] : doing);
  async function open(ref: string) {
    const p = placeOf(ref);
    if (!p) return;
    parts = pieces(await host.verses(p.book, p.chapter));
    at = ref;
    step = 'all';
    s.chapters[ref] ??= 0;
    scrollTo(0, 0);
  }
  function choose() {
    const p = typed(said);
    if (!p) return void (problem = t('Write a chapter such as Psalm 23 or Romans 8.'));
    problem = '';
    void open(refAt({ book: p.book, chapter: p.chapter }));
  }
  /** Words missed go to their own verse. */
  function keepMisses(list: { n: number; text: string }[], got: boolean[]) {
    last = share(got);
    let from = 0;
    for (const v of list) { const n = split(v.text).length; note(s, `${at}:${v.n}`, got.slice(from, from + n)); from += n; }
  }
  function mine() {
    s.chapters[at] = known + 1;
    void host.learn(doing.map((v) => ({ ...place!, verse: v.n })));
    step = 'all';
    last = 0;
    scrollTo(0, 0);
  }
  const go = (x: typeof step) => { step = x; last = 0; scrollTo(0, 0); };
</script>

{#if at && step === 'all'}
  <h2 lang={tongue()}>{named(at)}</h2>
  <p class="lead">{known >= parts.length ? t('All of it is yours. Say it to someone this week.') : known ? t('{n} of {all} parts are yours.', { n: known, all: parts.length }) : t('One part a day is plenty. The first one is waiting.')}</p>
  {#if known < parts.length}<button class="btn wide" onclick={() => go('read')}>{t('Learn part {n}', { n: known + 1 })}</button>{/if}
  <div class="page" lang={tongue()}>
    {#each parts as p, i (i)}<p class:mine={i < known} class:now={i === known}>{#each p as v (v.n)}<sup>{v.n}</sup>{v.text}{' '}{/each}</p>{/each}
  </div>
  {#if known}<button class="btn soft wide" onclick={() => { s.chapters[at] = known - 1; }}>{t('Go back one part')}</button>{/if}
  <button class="btn soft wide top" onclick={() => (at = '')}>{t('Another chapter')}</button>
{:else if at}
  <p class="ref"><span lang={tongue()}>{named(at)}:{doing[0]?.n}{doing.length > 1 ? `–${doing.at(-1)!.n}` : ''}</span></p>
  {#if step === 'read'}
    <p class="big" lang={tongue()}>{text}</p>
    <p class="lead">{t('Read it aloud three times, slowly.')}</p>
    <button class="btn wide" onclick={() => go('letters')}>{t('I have read it three times')}</button>
  {:else if step === 'letters'}
    <p class="big" lang={tongue()}>{initials(text)}</p>
    <p class="lead">{t('Only the first letters now. Say it through them until it flows.')}</p>
    <button class="btn wide" onclick={() => go('say')}>{t('Take the letters away')}</button>
    <button class="btn soft wide top" onclick={() => go('read')}>{t('Show me the words')}</button>
  {:else if step === 'say'}
    <SayIt {text} done={(got) => keepMisses(doing, got)} />
    {#if last}<button class={last >= HAD ? 'btn wide top' : 'btn soft wide top'} onclick={() => (known ? go('join') : mine())}>{known ? t('Now join it to the part before') : t('This part is mine')}</button>{/if}
    <button class="btn soft wide top" onclick={() => go('letters')}>{t('Back to the letters')}</button>
  {:else}
    <p class="lead">{t('From the part before, straight on into this one. The seams are where it breaks.')}</p>
    <SayIt text={before.map((v) => v.text).join(' ')} done={(got) => keepMisses(before, got)} />
    {#if last}<button class="btn wide top" onclick={mine}>{t('This part is mine')}</button>{/if}
  {/if}
  <button class="btn soft wide top" onclick={() => go('all')}>{t('Back to the whole chapter')}</button>
{:else}
  <div class="hero"><img src={host.art(36, true)} alt="" /><h2>{t('A whole chapter, all yours')}</h2><p>{t('A few lines at a time, each joined to the last, until you can say it from end to end.')}</p></div>
  <div class="cards">
    {#each Object.keys(s.chapters).filter((c) => !START.some(([r]) => r === c)) as ref (ref)}<button class="card" onclick={() => open(ref)}><strong lang={tongue()}>{named(ref)}</strong></button>{/each}
    {#each START as [ref, about] (ref)}<button class="card" onclick={() => open(ref)}><strong lang={tongue()}>{named(ref)}</strong><span>{s.chapters[ref] ? t('{n} parts are yours', { n: s.chapters[ref] }) : about}</span></button>{/each}
  </div>
  <form class="line" onsubmit={(e) => { e.preventDefault(); choose(); }}><input type="text" bind:value={said} placeholder={t('Any chapter, such as Psalm 1')} aria-label={t('A chapter')} style="flex:1;width:auto" /><button class="btn">{t('This one')}</button></form>
  {#if problem}<p class="warn" role="alert">{problem}</p>{/if}
{/if}

<style>
  .ref { color: var(--accent); font: 600 1.1rem var(--ui-font); margin: 0 0 6px; }
  .big { font: clamp(1.4rem, 6vw, 2rem)/1.5 var(--reading-font); margin: 0 0 var(--space-4); }
  .page { margin: var(--space-5) 0; font: 1.16rem/1.62 var(--reading-font); }
  .page p { margin: 0 0 0.7em; color: var(--muted); opacity: 0.42; transition: opacity 600ms, color 600ms; }
  .page .now { opacity: 0.8; } .page .mine { opacity: 1; color: color-mix(in srgb, var(--accent) 62%, var(--text)); }
  sup { font-size: 0.62em; margin-inline-end: 3px; }
  .top { margin-top: 10px; }
</style>
