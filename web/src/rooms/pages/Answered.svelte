<script lang="ts">
  // The year as a sky: each answered prayer is a star at its day.
  import { host, t } from '../host';
  import Ref from '../parts/Ref.svelte';
  let all = $state<{ text: string; day: string }[] | null>(null);
  host.answered().then((x) => (all = x)).catch(() => (all = []));
  let year = $state(new Date().getFullYear());
  let open = $state<string | null>(null);
  const years = $derived([...new Set([new Date().getFullYear(), ...(all ?? []).map((a) => Number(a.day.slice(0, 4)))])].sort((a, b) => b - a));
  const rand = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const stars = $derived((all ?? []).filter((a) => a.day.startsWith(String(year))).map((a, i) => {
    const m = Number(a.day.slice(5, 7)) - 1, d = Number(a.day.slice(8));
    return { ...a, id: `${a.day}-${i}`, x: 8 + (((m % 4) + d / 33) / 4) * 86, y: 12 + Math.floor(m / 4) * 30 + 5 + rand(m * 31 + d + i * 7) * 19, m };
  }).sort((a, b) => a.day.localeCompare(b.day)));
  const month = (m: number) => new Date(2000, m, 1).toLocaleDateString([], { month: 'short' });
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString([], { day: 'numeric', month: 'long' });
</script>

<div class="sky" class:calm={host.calm}>
  <svg viewBox="0 0 100 100" role="group" aria-label={t('{n} answered prayers in {year}', { n: stars.length, year })}>
    {#each Array(90) as _, i}<circle cx={rand(i) * 100} cy={rand(i + 500) * 100} r={0.08 + rand(i + 900) * 0.18} fill="#cdd8f5" opacity={0.2 + rand(i + 40) * 0.5} />{/each}
    {#each Array(12) as _, m}<text x={9 + (m % 4) * 21.5} y={11 + Math.floor(m / 4) * 30}>{month(m)}</text>{/each}
    <polyline points={stars.map((s) => `${s.x},${s.y}`).join(' ')} fill="none" stroke="#e8c37a" stroke-opacity="0.32" stroke-width="0.25" />
    {#each stars as s, i (s.id)}
      <g role="button" tabindex="0" aria-label={`${day(s.day)}: ${s.text}`} onclick={() => (open = s.id)} onkeydown={(e) => e.key === 'Enter' && (open = s.id)} style="--n:{i}">
        <circle cx={s.x} cy={s.y} r="3.4" fill="transparent" /><circle class="halo" cx={s.x} cy={s.y} r={open === s.id ? 3 : 1.9} fill="#e8b45c" opacity="0.25" /><circle cx={s.x} cy={s.y} r={open === s.id ? 1.1 : 0.75} fill="#fff3d0" />
      </g>
    {/each}
  </svg>
</div>
{#if years.length > 1}<div class="seg">{#each years as y}<button aria-pressed={y === year} onclick={() => { year = y; open = null; }}>{y}</button>{/each}</div>{/if}
{#if all && !all.length}
  <p class="lead">{t('Your sky is still dark. Write down what you pray for, and mark the day it is answered. Each one becomes a star.')}</p><Ref at="PSA 65:2" />
{:else}
  <p class="lead">{stars.length === 1 ? t('One prayer answered in {year}', { year }) : t('{n} prayers answered in {year}', { n: stars.length, year })}</p>
  <div class="cards">{#each stars as s (s.id)}<button class="card" class:on={open === s.id} onclick={() => (open = s.id)}><span class="eyebrow">{day(s.day)}</span><p>{s.text}</p></button>{/each}</div>
{/if}
<button class="btn wide" onclick={() => host.visit('journal')}>{t('Open the prayer journal')}</button>

<style>
  .sky { margin: 0 calc(-1 * var(--space-5)) 14px; background: radial-gradient(90% 70% at 50% 110%, #2c2140, transparent), linear-gradient(#04060f, #0f1730); }
  svg { display: block; width: 100%; max-height: 80vh; }
  text { font: 600 2.5px var(--ui-font); fill: #8797bd; }
  g { cursor: pointer; outline: none; animation: born 900ms var(--ease-out) both; animation-delay: calc(min(var(--n), 30) * 90ms); transform-box: fill-box; transform-origin: center; }
  g:focus-visible .halo { opacity: 0.8; }
  .halo { animation: glow 3.4s ease-in-out infinite; animation-delay: calc(var(--n) * 330ms); }
  .calm g, .calm .halo { animation: none; }
  @keyframes born { from { opacity: 0; transform: scale(4); } }
  @keyframes glow { 50% { opacity: 0.5; } }
</style>
