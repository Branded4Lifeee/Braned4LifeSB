<script lang="ts">
  // Today in Bible history, and the whole year of dates. Every date says how
  // sure it is.
  import { t, msg, lang } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { MOMENTS, historyFor } from './moments';
  import Words from './Words.svelte';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const next = historyFor();
  const KIND: Record<string, string> = { b: msg('A Bible date, worked out by scholars'), c: msg('Church history'), t: msg('The traditional date') };
  const date = (month: number, day: number) => new Date(2024, month - 1, day).toLocaleDateString(lang.code, { month: 'long', day: 'numeric' });
  const monthName = (m: number) => new Date(2024, m - 1, 1).toLocaleDateString(lang.code, { month: 'long' });
  const months = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, days: MOMENTS.history.filter((h) => h.month === i + 1) }));
</script>

<section>
  <p class="kick">{next.days ? t('Next, in {n} days', { n: next.days }) : t('On this day')}</p>
  <h2>{date(next.entry.month, next.entry.day)}, <span lang="en">{next.entry.year}</span></h2>
  <p class="what" lang="en">{next.entry.what}</p>
  <p class="quiet">{t(KIND[next.entry.kind])}</p>
  {#if next.entry.ref}<Words ref={next.entry.ref} {books} {go} />{/if}
</section>

<h2>{t('The whole year')}</h2>
{#each months as { m, days } (m)}
  <details open={m === new Date().getMonth() + 1}>
    <summary>{monthName(m)}</summary>
    {#each days as h (h.day)}
      <div class="day"><strong>{date(h.month, h.day)}, <span lang="en">{h.year}</span></strong><p lang="en">{h.what}</p>{#if h.kind !== 'c'}<small>{t(KIND[h.kind])}</small>{/if}{#if h.ref}<Words ref={h.ref} {books} {go} />{/if}</div>
    {/each}
  </details>
{/each}
<p class="credit">{t('Bible dates follow the usual match of the old Jewish calendar to ours, and can be a day or more off.')}</p>

<style>
  section { padding: var(--space-5) var(--space-4) var(--space-3); border-radius: var(--radius-lg); border: 1px solid color-mix(in srgb, var(--accent) 34%, var(--line)); background: radial-gradient(110% 90% at 100% 0, color-mix(in srgb, var(--glow) 24%, transparent), transparent 70%), var(--surface); box-shadow: var(--elev-2); }
  section h2 { margin: 0 !important; border: 0 !important; }
  .kick { margin: 0; color: var(--accent); font-weight: 600; }
  .what { font: 1.35rem / 1.45 var(--reading-font); }
  summary { min-height: 52px; display: flex; align-items: center; font: 1.15rem var(--reading-font); cursor: pointer; border-bottom: 1px solid color-mix(in srgb, var(--line) 55%, transparent); }
  .day { padding: var(--space-3) 0; }
  .day p { margin: 2px 0; }
  .day strong { color: var(--accent); }
  small { color: var(--muted); }
</style>
