<script lang="ts">
  // One verse a week for a parent and a child. Each has to say it to the other.
  import { host, isoDay, named, t, tongue, wordsOf } from '../host';
  import { dad, nightOf, VERSES } from '../dads';
  import { split } from '../heart';
  import Child from '../parts/Child.svelte';
  const s = dad();
  let child = $state('');
  let hide = $state(0);
  const w = $derived(s.since ? Math.max(0, Math.floor(nightOf(s.since) / 7)) % VERSES.length : 0);
  let look = $state(-1);
  const at = $derived(look < 0 ? w : look);
  const got = $derived(s.weeks[at] ?? 0);
  const both = $derived(Object.values(s.weeks).filter((x) => x === 3).length);
  const tick = (who: 1 | 2) => (s.weeks[at] = got & who ? got - who : got + who);
  const gone = (i: number) => hide === 1 ? i % 3 === 1 : hide === 2 ? i % 3 !== 0 : hide === 3;
</script>

{#if !s.since}
  <div class="hero"><img src={host.art(64, true)} alt="" /><h2>{t('You learn it too')}</h2><p>{t('One short verse a week, for both of you. By Sunday each of you says it to the other.')}</p></div>
  <Child {s} bind:name={child} />
  <button class="btn wide" onclick={() => { s.since = isoDay(); scrollTo(0, 0); }}>{t('Start this week')}</button>
{:else}
  <p class="count">{at === w ? t('This week') : t('Week {n}', { n: at + 1 })} · {t('{n} learned together', { n: both })}</p>
  <h2 lang={tongue()}>{named(VERSES[at])}</h2>
  {#await wordsOf(VERSES[at]) then text}<p class="verse" lang={tongue()}>{#each split(text) as x, i (i)}<span class:gone={gone(i)}>{x.word}</span>{x.after}{/each}</p>{/await}
  <label class="hide">{t('Hide more words')}<input type="range" min="0" max="3" step="1" bind:value={hide} /></label>
  <div class="two">
    <button aria-pressed={!!(got & 1)} onclick={() => tick(1)}><strong>{s.kids[0] ?? t('My child')}</strong><span>{got & 1 ? t('Said it') : t('Has not said it yet')}</span></button>
    <button aria-pressed={!!(got & 2)} onclick={() => tick(2)}><strong>{s.by || t('Me')}</strong><span>{got & 2 ? t('Said it') : t('Has not said it yet')}</span></button>
  </div>
  {#if got === 3}<p class="lead yes" role="status">{t('Both of you. That one belongs to your family now.')}</p>{/if}
  <h2>{t('All the weeks')}</h2>
  <ol>{#each VERSES as r, i (r)}<li><button class:on={i === at} onclick={() => { look = i === w ? -1 : i; hide = 0; scrollTo(0, 0); }}><span lang={tongue()}>{named(r)}</span>{#if s.weeks[i] === 3}<b>{t('Both')}</b>{/if}</button></li>{/each}</ol>
{/if}

<style>
  .count { margin: 0; color: var(--muted); }
  .verse { font: clamp(1.7rem, 7.6vw, 2.5rem)/1.34 var(--reading-font); text-wrap: pretty; }
  .verse span { transition: color 200ms; } .verse .gone { color: transparent; text-decoration: underline 3px var(--accent); text-underline-offset: 5px; }
  .hide { color: var(--text); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .two button { display: grid; gap: 4px; min-height: 116px; padding: 16px; align-content: center; border-radius: 22px; border: 2px solid var(--line); background: var(--surface); color: var(--text); cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1), border-color 200ms; } .two button:active { transform: scale(0.98); }
  .two [aria-pressed='true'] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, var(--surface)); }
  .two strong { font: 600 1.35rem var(--reading-font); } .two span { color: var(--muted); }
  .yes { margin-top: var(--space-4); }
  ol { margin: 0; padding: 0; list-style: none; columns: 2; column-gap: 20px; } li { break-inside: avoid; }
  ol button { display: flex; justify-content: space-between; align-items: center; width: 100%; min-height: 48px; padding: 0; border: 0; background: none; color: inherit; font: 1rem var(--ui-font); text-align: start; cursor: pointer; } ol .on { color: var(--accent); font-weight: 600; } b { color: var(--accent); font-size: 0.88rem; }
</style>
