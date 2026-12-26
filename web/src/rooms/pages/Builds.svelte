<script lang="ts">
  // Twenty things to make on a Saturday, each with its story.
  import { host, isoDay, named, t, tongue, wordsOf } from '../host';
  import { BUILDS, dad } from '../dads';
  import Paper from '../parts/Paper.svelte';
  import type { Block } from '../print/plain';
  const s = dad();
  let on = $state(-1);
  let have = $state<Record<string, boolean>>({});
  const B = $derived(BUILDS[on]);
  const n = $derived(Object.keys(s.built).length);
  const sheet = async (): Promise<Block[]> => [
    { k: 'h', t: B.t, size: 32 }, { k: 'p', t: `${B.time}. Ages ${B.ages}.`, gap: 12 },
    { k: 'h', t: 'What you need', size: 17 }, ...B.need.map((x): Block => ({ k: 'p', t: `[   ]  ${x}`, size: 13 })), { k: 'space', h: 8 },
    { k: 'h', t: 'The grown-up part', size: 17 }, { k: 'p', t: B.adult, size: 13, gap: 12 },
    { k: 'h', t: 'How to make it', size: 17 }, ...B.steps.map((x, i): Block => ({ k: 'p', t: `${i + 1}.  ${x}`, size: 13 })), { k: 'space', h: 8 }, { k: 'rule' },
    { k: 'p', t: await wordsOf(B.ref), size: 15 }, { k: 'p', t: named(B.ref), f: 'bold' }, { k: 'p', t: B.talk, size: 13 },
  ];
</script>

{#if B}
  <div class="hero"><img src={host.storyArt(B.story)} alt="" /><h2 lang={tongue()}>{B.t}</h2><p lang={tongue()}>{B.time} · {t('Ages')} {B.ages}</p></div>
  <h2>{t('What you need')}</h2>
  {#each B.need as x (x)}<label class="tick" lang={tongue()}><input type="checkbox" bind:checked={have[`${on}${x}`]} />{x}</label>{/each}
  <div class="card adult"><strong>{t('The grown-up part')}</strong><p lang={tongue()}>{B.adult}</p></div>
  <h2>{t('How to make it')}</h2>
  <ol lang={tongue()}>{#each B.steps as x}<li>{x}</li>{/each}</ol>
  <h2>{t('While the glue dries')}</h2>
  <p class="big" lang={tongue()}>{#await wordsOf(B.ref) then w}{w}{/await} <cite>{named(B.ref)}</cite></p>
  <p class="lead" lang={tongue()}>{B.talk}</p>
  <button class="btn wide" class:soft={s.built[on]} onclick={() => { if (s.built[on]) delete s.built[on]; else s.built[on] = isoDay(); }}>{s.built[on] ? t('We built it. Tap to undo.') : t('We built it')}</button>
  <div class="gap"></div>
  <Paper soft name={B.t} label={t('Print the plan')} blocks={sheet} />
  <button class="btn soft wide top" onclick={() => { on = -1; scrollTo(0, 0); }}>{t('All twenty')}</button>
{:else}
  <p class="lead">{t('Wood, scraps and an hour or two. Each one goes with a story, so there is something to talk about while the glue dries.')}</p>
  {#if n}<p class="note">{t('{n} of 20 built', { n })}</p>{/if}
  <div class="grid">{#each BUILDS as b, i (b.t)}<button class:done={s.built[i]} onclick={() => { on = i; scrollTo(0, 0); }}><img src={host.storyArt(b.story)} alt="" loading="lazy" /><span><strong lang={tongue()}>{b.t}</strong><small lang={tongue()}>{b.time} · {b.ages}</small></span></button>{/each}</div>
{/if}

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(158px, 1fr)); gap: 12px; }
  .grid button { display: grid; align-content: start; padding: 0; border: 1px solid var(--line); border-radius: 18px; overflow: hidden; background: var(--surface); color: inherit; text-align: start; cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); } .grid button:active { transform: scale(0.98); }
  .grid .done { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, var(--surface)); }
  .grid img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; } .grid span { display: grid; gap: 3px; padding: 12px; } .grid strong { font: 600 1.13rem/1.2 var(--reading-font); } small { color: var(--muted); font-size: 0.9rem; }
  .adult { margin: var(--space-4) 0; border-color: #c9603f; }
  ol { padding: 0; margin: 0; list-style: none; counter-reset: n; } ol li { counter-increment: n; display: grid; grid-template-columns: 40px 1fr; padding: 10px 0; font: 1.14rem/1.5 var(--reading-font); } ol li::before { content: counter(n); font-weight: 600; font-size: 1.4rem; line-height: 1.2; color: var(--accent); }
  .big { font: 1.4rem/1.45 var(--reading-font); } cite { font-style: normal; color: var(--accent); }
  .gap { height: 10px; } .top { margin-top: 10px; }
</style>
