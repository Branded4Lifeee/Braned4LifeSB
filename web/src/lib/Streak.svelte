<script lang="ts">
  import { t, locale } from './i18n/index.svelte';
  // Days in a row with reading, as lib/today/streak_card.dart: a flame that is
  // lit once today's reading is done, the count rising to its number, and the
  // last seven days as a row of embers.
  import { onMount } from 'svelte';
  import { onChange } from './user/store';
  import { readingDays, streakOf, type Streak } from './streak';

  let streak: Streak | null = $state(null);
  let shown = $state(0);
  let raf = 0;

  function countTo(n: number) {
    cancelAnimationFrame(raf);
    const from = shown;
    if (from === n || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shown = n;
      return;
    }
    const start = performance.now();
    const length = Math.min(900, 300 + Math.abs(n - from) * 40);
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / length);
      shown = Math.round(from + (n - from) * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  async function refresh() {
    streak = streakOf(await readingDays());
    countTo(streak.current);
  }

  onMount(() => {
    void refresh();
    const off = onChange(() => void refresh());
    return () => {
      off();
      cancelAnimationFrame(raf);
    };
  });

  const weekdays = $derived(
    Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i - 6);
      return d.toLocaleDateString(locale(), { weekday: 'narrow' });
    }),
  );
</script>

{#if streak && (streak.current > 0 || streak.best > 0)}
  <section class="streak" class:lit={streak.readToday} aria-label={t('Reading streak')}>
    <div class="flame" aria-hidden="true">
      <svg viewBox="0 0 40 48" width="40" height="48">
        <defs>
          <linearGradient id="streak-fire" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stop-color="#ff7a2f" />
            <stop offset="0.55" stop-color="#f4b860" />
            <stop offset="1" stop-color="#fff1c9" />
          </linearGradient>
        </defs>
        <path class="outer" d="M20 2c3 8 12 13 12 25a12 12 0 0 1-24 0c0-6 3-10 6-13 0 5 2 8 5 9-2-8 0-15 1-21z" />
        <path class="inner" d="M20 24c2 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 4 0-4 0-6 1-9z" />
      </svg>
    </div>
    <div class="words">
      <p class="count"><strong>{shown}</strong> <span>{streak.current === 1 ? t('day in a row') : t('days in a row')}</span></p>
      <p class="sub">
        {#if streak.readToday}{t('Today’s reading is done.')}{:else if streak.current > 0}{t('Read today to keep it going.')}{:else}{t('Read today to start a new streak.')}{/if}
        {#if streak.best > streak.current}<span class="best">{t('Best: {n}', { n: streak.best })}</span>{/if}
      </p>
    </div>
    <ol class="week" aria-label={t('The last seven days')}>
      {#each streak.week as on, i}
        <li class:on class:today={i === 6} style="--i:{i}"><span class="dot"></span><small>{weekdays[i]}</small><span class="sr">{on ? t('read') : t('not read')}</span></li>
      {/each}
    </ol>
  </section>
{/if}

<style>
  .streak {
    position: relative;
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: var(--space-2) var(--space-4);
    margin-top: var(--space-4);
    padding: var(--space-4) var(--space-5);
    border-radius: var(--radius-lg, 22px);
    border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line));
    background:
      radial-gradient(120% 140% at 0% 50%, color-mix(in srgb, #ff7a2f 14%, transparent), transparent 60%),
      var(--surface);
    overflow: hidden;
    animation: streakIn 600ms cubic-bezier(0.23, 1, 0.32, 1) both;
  }
  .streak.lit { border-color: color-mix(in srgb, var(--accent) 65%, transparent); box-shadow: 0 18px 50px -28px color-mix(in srgb, #ff7a2f 80%, transparent); }
  .flame { width: 56px; height: 56px; display: grid; place-items: center; border-radius: 50%; background: color-mix(in srgb, #ff7a2f 10%, transparent); }
  .flame path { transition: fill 400ms, opacity 400ms; }
  .flame .outer { fill: color-mix(in srgb, var(--muted) 55%, transparent); }
  .flame .inner { fill: color-mix(in srgb, var(--muted) 30%, transparent); }
  .lit .flame .outer { fill: url(#streak-fire); }
  .lit .flame .inner { fill: #fff6dc; opacity: 0.9; }
  .lit .flame svg { transform-origin: 50% 90%; animation: flicker 2.4s ease-in-out infinite; filter: drop-shadow(0 0 10px rgba(255, 140, 60, 0.55)); }
  .words p { margin: 0; }
  .count { font-family: var(--heading-font, var(--reading-font)); line-height: 1; }
  .count strong { font-size: 2.6rem; font-weight: 600; color: var(--accent); font-variant-numeric: tabular-nums; letter-spacing: -0.02em; }
  .count span { font-size: 1.05rem; color: var(--text); }
  .sub { margin-top: 6px !important; color: var(--muted); font-family: var(--ui-font); font-size: 0.88rem; display: flex; flex-wrap: wrap; gap: 0.4em 0.9em; }
  .best { color: var(--accent); }
  .week { grid-column: 1 / -1; display: flex; justify-content: space-between; list-style: none; margin: var(--space-2) 0 0; padding: 0; }
  .week li { display: grid; justify-items: center; gap: 6px; }
  .week small { font-family: var(--ui-font); font-size: 0.72rem; color: var(--muted); }
  .week .today small { color: var(--text); font-weight: 600; }
  .dot { width: 14px; height: 14px; border-radius: 50%; border: 1.5px solid color-mix(in srgb, var(--muted) 50%, transparent); }
  .on .dot { border-color: transparent; background: radial-gradient(circle at 50% 40%, #fff1c9, #f4b860 45%, #ff7a2f); box-shadow: 0 0 12px -2px rgba(255, 140, 60, 0.7); animation: ember 520ms cubic-bezier(0.23, 1, 0.32, 1) both; animation-delay: calc(120ms + var(--i) * 45ms); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @keyframes streakIn { from { opacity: 0; transform: translateY(14px) scale(0.98); } }
  @keyframes ember { from { transform: scale(0.3); opacity: 0; } }
  @keyframes flicker { 0%, 100% { transform: scale(1) rotate(0deg); } 30% { transform: scale(1.04, 0.97) rotate(-2deg); } 60% { transform: scale(0.98, 1.04) rotate(1.5deg); } }
  @media (prefers-reduced-motion: reduce) { .streak, .on .dot, .lit .flame svg { animation: none; } }
</style>
