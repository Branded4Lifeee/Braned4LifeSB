<script lang="ts" module>
  export interface Slide {
    eyebrow: string;
    /** A number that counts up, or a word shown large. */
    big?: number | string;
    line: string;
    sub?: string;
    bars?: { labels: string[]; values: number[]; best: number };
    list?: string[];
    quote?: { text: string; sub: string };
    /** The closing slide, with the share button. */
    end?: boolean;
  }
</script>

<script lang="ts">
  import { t } from './i18n/index.svelte';
  // The year as a story: full-screen cards one after another, each with its
  // own light, numbers that count up, and a share picture at the end.
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';

  let { year, slides, close, share }: { year: number; slides: Slide[]; close: () => void; share: () => Promise<void> } = $props();

  const STAY = 5600;
  const HUES = [32, 18, 42, 8, 50, 26, 38, 14, 45];
  let at = $state(0);
  let held = $state(false);
  let started = performance.now();
  let progress = $state(0);
  let shown = $state(0);
  let raf = 0;
  let sharing = $state(false);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const slide = $derived(slides[at]);

  function go(i: number) {
    if (i < 0) i = 0;
    if (i >= slides.length) return close();
    at = i;
    started = performance.now();
    progress = 0;
    shown = still || typeof slides[i].big !== 'number' ? (slides[i].big as number) : 0;
  }

  function frame(now: number) {
    if (!held && !slide.end) {
      progress = Math.min(1, (now - started) / STAY);
      if (progress >= 1) go(at + 1);
    } else if (held) started = now - progress * STAY;
    if (typeof slide.big === 'number' && shown !== slide.big) {
      const p = Math.min(1, (now - started) / 1100);
      shown = Math.round(slide.big * (1 - Math.pow(1 - p, 4)));
    }
    raf = requestAnimationFrame(frame);
  }

  onMount(() => {
    go(0);
    raf = requestAnimationFrame(frame);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prev;
    };
  });

  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === ' ') go(at + 1);
    else if (e.key === 'ArrowLeft') go(at - 1);
  }

  let downAt = 0;
  function down() {
    downAt = performance.now();
    held = true;
  }
  function up(e: PointerEvent) {
    held = false;
    if (performance.now() - downAt > 280) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    go(e.clientX - box.left < box.width * 0.3 ? at - 1 : at + 1);
  }
</script>

<svelte:window onkeydown={key} />

<div class="story" role="dialog" aria-modal="true" aria-label={t('Your {year}', { year })} style="--h:{HUES[at % HUES.length]}" transition:fade={{ duration: still ? 0 : 260 }}>
  <div class="light" aria-hidden="true"></div>
  <div class="motes" aria-hidden="true">{#each Array(14) as _, i}<i style="--i:{i}"></i>{/each}</div>
  <div class="bars-top" aria-hidden="true">
    {#each slides as _, i}<span><b style="width:{i < at ? 100 : i === at ? progress * 100 : 0}%"></b></span>{/each}
  </div>
  <button class="x" onclick={close} aria-label={t('Close')}>✕</button>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="stage" onpointerdown={down} onpointerup={up} onpointercancel={() => (held = false)}>
    {#key at}
      <div class="card" aria-live="polite">
        <p class="eyebrow">{slide.eyebrow}</p>
        {#if slide.big !== undefined}<p class="big" class:word={typeof slide.big === 'string'}>{typeof slide.big === 'number' ? shown.toLocaleString() : slide.big}</p>{/if}
        <p class="line">{slide.line}</p>
        {#if slide.sub}<p class="sub">{slide.sub}</p>{/if}
        {#if slide.bars}
          <div class="chart" role="img" aria-label={slide.bars.labels.map((l, i) => `${l} ${slide.bars!.values[i]}`).join(', ')}>
            {#each slide.bars.values as v, i}
              <div class="col" class:best={i === slide.bars.best}><span style="--v:{Math.max(0.03, v / Math.max(1, ...slide.bars.values))}; --d:{i * 45}ms"></span><small>{slide.bars.labels[i]}</small></div>
            {/each}
          </div>
        {/if}
        {#if slide.list?.length}
          <ul class="list">{#each slide.list as item, i}<li style="--d:{300 + i * 70}ms">{item}</li>{/each}</ul>
        {/if}
        {#if slide.quote}
          <blockquote><p>“{slide.quote.text}”</p><small>{slide.quote.sub}</small></blockquote>
        {/if}
        {#if slide.end}
          <button
            class="share"
            onpointerdown={(e) => e.stopPropagation()}
            onpointerup={(e) => e.stopPropagation()}
            onclick={async () => { sharing = true; await share(); sharing = false; }}
            disabled={sharing}>{t('Share my year')}</button>
          <button class="again" onpointerdown={(e) => e.stopPropagation()} onpointerup={(e) => e.stopPropagation()} onclick={() => go(0)}>{t('Watch again')}</button>
        {/if}
      </div>
    {/key}
  </div>
</div>

<style>
  .story { position: fixed; inset: 0; z-index: 80; display: flex; flex-direction: column; background: #070504; color: #f6ecda; overflow: hidden; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  .light { position: absolute; inset: -20%; background: radial-gradient(55% 45% at 30% 75%, hsl(var(--h) 90% 55% / 0.42), transparent 70%), radial-gradient(45% 40% at 80% 20%, hsl(calc(var(--h) + 20) 80% 60% / 0.22), transparent 70%); transition: background 900ms ease; animation: drift 14s ease-in-out infinite alternate; }
  @keyframes drift { to { transform: translate3d(4%, -3%, 0) scale(1.08); } }
  .motes i { position: absolute; left: calc(var(--i) * 7.3% + 2%); bottom: -10px; width: 4px; height: 4px; border-radius: 50%; background: hsl(var(--h) 100% 70%); box-shadow: 0 0 10px hsl(var(--h) 100% 60%); opacity: 0; animation: rise calc(7s + var(--i) * 0.37s) linear infinite; animation-delay: calc(var(--i) * -0.9s); }
  @keyframes rise { 10% { opacity: 0.9; } 100% { transform: translate3d(calc(sin(var(--i)) * 30px), -105vh, 0); opacity: 0; } }
  .bars-top { position: relative; z-index: 2; display: flex; gap: 4px; padding: max(12px, env(safe-area-inset-top)) 16px 0; }
  .bars-top span { flex: 1; height: 3px; border-radius: 3px; background: rgba(246, 236, 218, 0.22); overflow: hidden; }
  .bars-top b { display: block; height: 100%; background: #f6ecda; }
  .x { position: absolute; z-index: 3; top: max(22px, calc(env(safe-area-inset-top) + 10px)); right: 10px; width: 44px; height: 44px; border: none; background: none; color: inherit; font-size: 1.1rem; cursor: pointer; }
  .stage { position: relative; z-index: 1; flex: 1; display: grid; place-items: center; padding: var(--space-6) var(--space-5) max(var(--space-6), env(safe-area-inset-bottom)); cursor: pointer; }
  .card { width: 100%; min-width: 0; max-width: 560px; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-2); }
  .big.word { font-size: clamp(3rem, 14vw, 6rem); line-height: 1; letter-spacing: -0.02em; overflow-wrap: anywhere; padding-bottom: 0.08em; }
  .card > * { animation: up 700ms cubic-bezier(0.23, 1, 0.32, 1) both; }
  .card > :nth-child(2) { animation-delay: 90ms; }
  .card > :nth-child(3) { animation-delay: 170ms; }
  .card > :nth-child(n + 4) { animation-delay: 240ms; }
  @keyframes up { from { opacity: 0; transform: translateY(26px); filter: blur(6px); } }
  .eyebrow { margin: 0; font-family: var(--ui-font); font-size: 0.78rem; letter-spacing: 0.22em; text-transform: uppercase; color: hsl(var(--h) 90% 72%); }
  .big { margin: 0; font-family: var(--heading-font, var(--reading-font)); font-size: clamp(5rem, 26vw, 10rem); font-weight: 600; line-height: 0.92; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; background: linear-gradient(180deg, #fff7e6, hsl(var(--h) 85% 62%)); -webkit-background-clip: text; background-clip: text; color: transparent; text-shadow: 0 0 60px hsl(var(--h) 90% 50% / 0.25); }
  .line { margin: 0; font-family: var(--reading-font); font-size: clamp(1.4rem, 5.4vw, 2rem); line-height: 1.3; }
  .sub { margin: 0; color: rgba(246, 236, 218, 0.72); font-size: 1rem; line-height: 1.5; }
  .chart { display: grid; grid-template-columns: repeat(12, 1fr); gap: 6px; height: 34vh; max-height: 260px; align-items: end; margin-top: var(--space-4); }
  .col { display: grid; grid-template-rows: 1fr auto; height: 100%; justify-items: center; gap: 6px; }
  .col span { align-self: end; width: 100%; height: calc(var(--v) * 100%); border-radius: 6px 6px 2px 2px; background: rgba(246, 236, 218, 0.3); transform-origin: bottom; animation: grow 900ms cubic-bezier(0.23, 1, 0.32, 1) both; animation-delay: calc(300ms + var(--d)); }
  .col.best span { background: linear-gradient(180deg, #fff1c9, hsl(var(--h) 90% 58%)); box-shadow: 0 0 24px hsl(var(--h) 90% 55% / 0.6); }
  .col small { font-family: var(--ui-font); font-size: 0.7rem; color: rgba(246, 236, 218, 0.6); }
  @keyframes grow { from { transform: scaleY(0); } }
  .list { list-style: none; margin: var(--space-3) 0 0; padding: 0; display: grid; gap: var(--space-2); }
  .list li { font-family: var(--reading-font); font-size: 1.25rem; padding: var(--space-2) var(--space-3); border-radius: 14px; background: rgba(246, 236, 218, 0.07); border: 1px solid rgba(246, 236, 218, 0.12); animation: up 600ms cubic-bezier(0.23, 1, 0.32, 1) both; animation-delay: var(--d); }
  blockquote { margin: var(--space-4) 0 0; padding: var(--space-4); border-radius: 18px; background: rgba(246, 236, 218, 0.07); border-left: 3px solid hsl(var(--h) 90% 62%); }
  blockquote p { margin: 0 0 var(--space-2); font-family: var(--reading-font); font-size: 1.2rem; line-height: 1.45; }
  blockquote small { color: hsl(var(--h) 90% 72%); }
  .share { margin-top: var(--space-5); min-height: 56px; border-radius: 999px; border: none; background: linear-gradient(100deg, #fff1c9, hsl(var(--h) 90% 60%)); color: #1a1008; font: inherit; font-weight: 700; font-size: 1.05rem; cursor: pointer; box-shadow: 0 18px 50px -18px hsl(var(--h) 90% 55% / 0.8); transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .share:active { transform: scale(0.97); }
  .again { min-height: 48px; border-radius: 999px; border: 1px solid rgba(246, 236, 218, 0.3); background: none; color: inherit; font: inherit; cursor: pointer; }
  @media (prefers-reduced-motion: reduce) {
    .light, .motes i, .card > *, .col span, .list li { animation: none; }
    .motes { display: none; }
  }
</style>
