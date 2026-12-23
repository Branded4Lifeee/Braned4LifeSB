<script lang="ts">
  // Today's way into the Every day rooms: how long there is, and the evening's
  // question about the one thing chosen this morning (src/rooms/pages).
  import { onMount } from 'svelte';
  import { t } from './i18n/index.svelte';
  import { give } from './daily';
  import { dayOf } from './streak';
  import { getValue, setValue } from './user/store';

  let { open }: { open: (key: string) => void } = $props();
  let choosing = $state(false);
  let deed = $state<{ what: string; day: string } | null>(null);
  const today = dayOf(new Date());
  const evening = new Date().getHours() >= 17;
  const asking = $derived(!!deed && (deed.day < today || (deed.day === today && evening)));

  type Kept = { deed?: { now: { what: string; ref: string; day: string } | null; done: unknown[] } };
  const read = async (): Promise<Kept> => {
    try {
      return JSON.parse((await getValue<string>('rooms')) ?? '{}');
    } catch {
      return {};
    }
  };
  onMount(() => void read().then((s) => (deed = s.deed?.now ?? null)));

  async function done() {
    const s = await read();
    if (s.deed?.now) {
      s.deed.done = [{ ...s.deed.now, day: today }, ...s.deed.done];
      s.deed.now = null;
      await setValue('rooms', JSON.stringify(s));
    }
    deed = null;
  }
  function begin(minutes: number) {
    give({ minutes });
    open('begin');
  }
</script>

{#if deed && asking}
  <section class="deed">
    <small>{t('How did it go?')}</small>
    <strong>{deed.what}</strong>
    <div><button class="go" onclick={done}>{t('Done')} ✓</button><button onclick={() => open('deed')}>{t('Not today')}</button></div>
  </section>
{:else if deed && deed.day === today}
  <button class="deed one" onclick={() => open('deed')}><small>{t('One thing for today')}</small><strong>{deed.what}</strong></button>
{/if}

<section class="start" class:choosing>
  {#if choosing}
    <h2>{t('How long do you have?')}</h2>
    <div class="times">{#each [5, 10, 20] as n}<button onclick={() => begin(n)} aria-label={t('{n} minutes', { n })}><b>{n}</b><span>{t('minutes')}</span></button>{/each}</div>
  {:else}
    <button class="day" onclick={() => (choosing = true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z" /></svg><span><strong>{t('Start my day')}</strong><small>{t('It plays by itself. You only listen.')}</small></span></button>
  {/if}
</section>

<style>
  .start { margin-top: var(--space-4); border-radius: 26px; background: linear-gradient(120deg, var(--glow), var(--accent)); color: #17100a; box-shadow: 0 18px 44px -24px var(--accent); overflow: hidden; }
  .day { display: flex; align-items: center; gap: 18px; width: 100%; min-height: 104px; padding: 18px 22px; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
  .day svg { flex: none; width: 60px; height: 60px; padding: 15px 13px 15px 17px; box-sizing: border-box; border-radius: 50%; background: #17100a; fill: #f4d9a4; }
  .day span { display: grid; gap: 2px; }
  .day strong { font: 600 clamp(1.7rem, 7.6vw, 2.4rem) / 1.05 var(--reading-font); }
  .day small { font-size: 0.95rem; }
  h2 { margin: 0; padding: 18px 22px 0; font: 600 1.3rem var(--reading-font); }
  .times { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 14px; }
  .times button { display: grid; justify-items: center; padding: 12px 4px; border: 0; border-radius: 18px; background: #17100a; color: #f4d9a4; font: inherit; cursor: pointer; animation: pop 420ms var(--ease-out) backwards; }
  .times button:nth-child(2) { animation-delay: 60ms; } .times button:nth-child(3) { animation-delay: 120ms; }
  @keyframes pop { from { opacity: 0; transform: translateY(18px) scale(0.92); } }
  @media (prefers-reduced-motion: reduce) { .times button { animation: none; } }
  .times b { font: 600 3.2rem/1 var(--reading-font); } .times span { font-size: 0.86rem; }
  .deed { display: grid; gap: 4px; width: 100%; margin-top: var(--space-4); padding: var(--space-4) var(--space-5); border-radius: 22px; border: 1px solid var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--surface)); color: var(--text); font: inherit; text-align: start; }
  .one { cursor: pointer; }
  .deed small { color: var(--accent); font-weight: 600; } .deed strong { font: 500 1.4rem/1.25 var(--reading-font); text-wrap: balance; }
  .deed div { display: flex; gap: 10px; margin-top: 10px; }
  .deed div button { min-height: 48px; padding: 0 var(--space-5); border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; } .deed .go { border-color: var(--accent); background: var(--accent); color: var(--base); }
</style>
