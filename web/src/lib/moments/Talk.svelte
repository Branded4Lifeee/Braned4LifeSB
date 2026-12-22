<script lang="ts">
  // Before the hard talk: two minutes of Scripture and prayer, a step at a time.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { MOMENTS } from './moments';
  import Stage from './Stage.svelte';
  import Words from './Words.svelte';

  let { books, close, go }: { books: Book[]; close: () => void; go: (p: Place) => void } = $props();
  const steps = MOMENTS.talk;
  let i = $state(0);
  let held = $state(false);
  let left = $state(steps[0].seconds);

  $effect(() => {
    if (held || i >= steps.length) return;
    const timer = setInterval(() => {
      if (--left <= 0) next();
    }, 1000);
    return () => clearInterval(timer);
  });
  function next() {
    i++;
    left = steps[i]?.seconds ?? 0;
    navigator.vibrate?.(20);
  }
</script>

<Stage label={t('Before the hard talk')} {close}>
  <div class="bars" aria-hidden="true">
    {#each steps as s, k}<i><b style="transform: scaleX({k < i ? 1 : k > i ? 0 : 1 - left / s.seconds})"></b></i>{/each}
  </div>
  <div class="mid">
    {#if i < steps.length}
      {#key i}
        <div class="come" lang="en">
          <h1>{steps[i].title}</h1>
          <Words ref={steps[i].ref} {books} {go} big />
          <p>{steps[i].ask}</p>
        </div>
      {/key}
    {:else}
      <div class="come"><h1>{t('You are ready. Go gently.')}</h1></div>
    {/if}
  </div>
  <div class="foot">
    {#if i < steps.length}
      <button class="pill" aria-pressed={held} onclick={() => (held = !held)}>{held ? t('Go on') : t('Pause')}</button>
      <button class="pill main" onclick={next}>{t('Next')}</button>
    {:else}
      <button class="pill main" onclick={close}>{t('Done')}</button>
    {/if}
  </div>
</Stage>

<style>
  .bars { position: relative; display: flex; gap: 6px; padding: calc(28px + env(safe-area-inset-top, 0px)) 74px 0 18px; }
  .bars i { flex: 1; height: 3px; border-radius: 3px; background: rgb(255 255 255 / 0.16); overflow: hidden; }
  .bars b { display: block; height: 100%; background: var(--gold); transform-origin: left; transition: transform 1s linear; }
  .mid { position: relative; flex: 1; display: grid; align-content: safe center; width: 100%; max-width: 640px; margin: 0 auto; padding: 32px 24px; overflow-y: auto; }
  h1 { margin: 0; color: var(--gold); font: 400 1.7rem var(--reading-font); }
  p { color: var(--soft); font-size: 1.15rem; line-height: 1.6; }
  .come { animation: come 700ms var(--ease-out) both; }
  @keyframes come { from { opacity: 0; transform: translateY(14px); } }
  .foot { position: relative; display: flex; justify-content: center; gap: 12px; padding: 12px 16px calc(28px + env(safe-area-inset-bottom, 0px)); }
  @media (prefers-reduced-motion: reduce) { .come { animation: none; } }
</style>
