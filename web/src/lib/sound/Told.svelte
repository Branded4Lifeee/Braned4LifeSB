<script lang="ts">
  // The room where things are said a line at a time (told.svelte.ts): the line
  // being said is lit, and a bar runs down while it is the listener's turn.
  import { onDestroy, type Snippet } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { canSpeak } from '../speech';
  import Stage from '../moments/Stage.svelte';
  import type { Levels } from './scenes';
  import { Teller, type Step } from './told.svelte';

  let { label, title = label, steps, close, beds, rate, lang, gap, night = false, before }: { label: string; title?: string; steps: Step[]; close: () => void; beds?: Levels; rate?: number; lang?: string; gap?: number; night?: boolean; before?: Snippet } = $props();
  // svelte-ignore state_referenced_locally
  const teller = new Teller(steps, { beds, rate, lang, gap });
  onDestroy(() => teller.pause());

  const lines = $derived.by(() => {
    const out: { step: Step; from: number; to: number }[] = [];
    steps.forEach((step, i) => {
      const last = out[out.length - 1];
      if (last && step.group !== undefined && last.step.group === step.group) last.to = i;
      else out.push({ step, from: i, to: i });
    });
    return out;
  });
  const lit = $derived(lines.findIndex((l) => teller.at >= l.from && teller.at <= l.to));
  let box: HTMLElement | undefined = $state();
  $effect(() => {
    if (lit >= 0) box?.querySelectorAll('.line')[lit]?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
</script>

<Stage {label} {close} {night}>
  <div class="room" bind:this={box}>
    {@render before?.()}
    <h1>{title}</h1>
    {#each lines as l, i (i)}
      <div class="line" class:lit={lit === i} class:past={teller.on && lit !== i}>
        {#if l.step.picture}<img src={l.step.picture} alt="" loading="lazy" />{/if}
        {#if l.step.over}<small>{l.step.over}</small>{/if}
        <button lang={l.step.lang ?? lang ?? 'en'} dir="auto" onclick={() => void teller.play(l.from)}>{l.step.show ?? l.step.say}</button>
      </div>
    {/each}
  </div>
  <div class="foot">
    <div class="turn" aria-live="polite">
      {#if teller.yours && steps[teller.at]?.yours}{steps[teller.at].yours}{/if}
      {#if teller.yours}{#key teller.at}<i style:animation-duration="{teller.yours}s"></i>{/key}{/if}
    </div>
    {#if canSpeak || steps.some((s) => s.verse)}
      <button class="pill" aria-label={t('Back a line')} onclick={() => teller.step(-1)}>‹</button>
      <button class="pill main" onclick={() => (teller.on ? teller.pause() : void teller.play())}>{teller.on ? t('Pause') : teller.ended ? t('Again') : teller.at > 0 ? t('Go on') : t('Begin')}</button>
      <button class="pill" aria-label={t('On a line')} onclick={() => teller.step(1)}>›</button>
    {/if}
  </div>
</Stage>

<style>
  .room { position: relative; flex: 1; overflow-y: auto; padding: calc(72px + env(safe-area-inset-top, 0px)) 24px 40vh; }
  .room > :global(*) { max-width: 600px; margin-inline: auto; }
  h1 { margin-block: 24px 28px; font: 400 2rem / 1.2 var(--reading-font); color: var(--gold); }
  .line { margin-bottom: 1.1em; transition: opacity 600ms; }
  .line button { display: block; width: 100%; padding: 0; border: 0; background: none; color: inherit; font: 1.35rem / 1.6 var(--reading-font); text-align: start; cursor: pointer; transition: color 600ms; }
  .line button:focus-visible { outline: 2px solid var(--gold); outline-offset: 6px; border-radius: 4px; }
  .past { opacity: 0.38; }
  .lit button { color: #f6e3bd; }
  small { display: block; margin-bottom: 4px; color: var(--soft); font: 600 0.8rem var(--ui-font); letter-spacing: 0.04em; }
  img { display: block; width: 100%; margin-bottom: 14px; border-radius: 16px; }
  .foot { position: relative; display: flex; justify-content: center; flex-wrap: wrap; gap: 12px; padding: 12px 16px calc(20px + env(safe-area-inset-bottom, 0px)); }
  .turn { position: relative; width: 100%; min-height: 34px; text-align: center; color: var(--gold); font: 500 1.15rem var(--ui-font); }
  .turn i { position: absolute; inset: auto 20% 0; height: 3px; border-radius: 3px; background: var(--gold); transform-origin: left; animation: down linear both; }
  @keyframes down { to { transform: scaleX(0); } }
</style>
