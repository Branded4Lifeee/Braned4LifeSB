<script lang="ts">
  // Debate night kit: a question, two teams, their verses and a timer. Works
  // on one phone on the table; in a live room it shows on every screen.
  import { onMount } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { DEBATES, type Side } from './content';
  import { startRoom } from './room.svelte';
  import Verse from './Verse.svelte';

  let { books, go, open }: { books: Book[]; go: (p: Place) => void; open: (key: string) => void } = $props();
  let picked = $state(-1);
  let turn: 0 | 1 = $state(0);
  let until = $state(0);
  let now = $state(Date.now());
  let problem = $state('');
  const d = $derived(DEBATES[picked]);
  const side: Side | undefined = $derived(d && [d.a, d.b][turn]);
  const left = $derived(until ? Math.max(0, Math.ceil((until - now) / 1000)) : 180);
  onMount(() => {
    const timer = setInterval(() => {
      now = Date.now();
      if (until && now >= until && now - until < 260) navigator.vibrate?.([120, 60, 120]);
    }, 250);
    return () => clearInterval(timer);
  });
  function to(n: 0 | 1) {
    turn = n;
    until = 0;
  }
  const live = () => startRoom('debate', d?.q ?? '').then((c) => open(`room-${c}`), (e: Error) => (problem = t(e.message)));
</script>

{#if !d}
  <header class="hero"><h1>{t('Debate night')}</h1><p>{t('Questions Christians answer differently. Split into two teams, argue the side you are given, then swap. The aim is to understand, not to win.')}</p><button class="ghost" onclick={live}>{t('Run it on every screen')}</button></header>
  {#each DEBATES as x, i (x.id)}<button class="row" onclick={() => ((picked = i), to(0), scrollTo({ top: 0 }))}><strong>{x.q}</strong><span>{x.a.name} / {x.b.name}</span></button>{/each}
{:else if side}
  <button class="back" onclick={() => (picked = -1)}>← {t('All questions')}</button>
  <h1>{d.q}</h1>
  <div class="sides"><button aria-pressed={turn === 0} onclick={() => to(0)}>{d.a.name}</button><button aria-pressed={turn === 1} onclick={() => to(1)}>{d.b.name}</button></div>
  <button class="clock" class:low={until && left <= 20} onclick={() => ((now = Date.now()), (until = until ? 0 : now + 180_000))}><b>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b><span>{until ? t('Tap to stop') : t('Tap to start')}</span></button>
  <p class="words">{side.case}</p>
  {#each side.refs as ref (ref)}<Verse {ref} {books} {go} />{/each}
  <p class="card">{d.close}</p>
{/if}
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

<style>
  .sides { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 0 0 12px; }
  .sides button { min-height: 72px; padding: 10px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; font-weight: 700; cursor: pointer; }
  .sides button[aria-pressed='true'] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 24%, var(--surface)); }
  .clock { display: grid; width: 100%; margin: 0 0 18px; padding: 16px; border: 0; border-radius: 22px; background: var(--surface); color: var(--text); font: inherit; cursor: pointer; }
  .clock b { font-size: clamp(3.4rem, 20vw, 6rem); line-height: 1; font-variant-numeric: tabular-nums; color: var(--accent); }
  .clock.low b { color: #ff7f66; }
  .clock span { color: var(--muted); }
</style>
