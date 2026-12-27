<script lang="ts">
  // The group seen from where I am: rings for how far, north at the top. It
  // needs no map from anywhere, so it works where there is no signal for one.
  import { far, long, way, type Spot } from '../road';
  import { t } from '../host';
  let { me, all, stop = null }: { me: Spot | null; all: { n: number; name: string; spot: Spot; down?: boolean; old?: boolean }[]; stop?: Spot | null } = $props();
  const RINGS = [0.3, 1, 3, 10, 30, 100, 300, 1000];
  const most = $derived(me ? Math.max(0.1, ...all.map((a) => far(me, a.spot)), stop ? far(me, stop) : 0) : 1);
  const ring = $derived(Math.max(0, RINGS.findIndex((r) => r >= most)));
  const out = $derived(RINGS[ring] ?? 1000);
  // The near ones get more room than the far ones.
  const put = (p: Spot) => { const km = far(me!, p); const r = Math.min(1, Math.sqrt(km / out)) * 88; const a = (way(me!, p) * Math.PI) / 180; return [100 + r * Math.sin(a), 100 - r * Math.cos(a)]; };
  const names = $derived(me ? all.map((a) => `${a.name}, ${long(far(me, a.spot))}`).join('. ') : '');
</script>

<svg viewBox="0 0 200 200" role="img" aria-label={names || t('Nobody else is on the map yet')}>
  {#each [1, 0.55, 0.2] as k (k)}<circle class="ring" cx="100" cy="100" r={Math.sqrt(k) * 88} />{/each}
  <path class="ring" d="M100 12V188M12 100H188" />
  <text class="n" x="100" y="9">{t('N')}</text><text class="k" x="104" y="196">{long(out)}</text>
  {#if me}
    {#if stop}{@const p = put(stop)}<path class="stop" d="M{p[0]} {p[1]}l-5 -11h10z" />{/if}
    {#each all as a (a.n)}{@const p = put(a.spot)}<g class:down={a.down} class:old={a.old}><circle class="dot" cx={p[0]} cy={p[1]} r="5" /><text x={Math.min(176, Math.max(24, p[0]))} y={p[1] - 9}>{a.name.slice(0, 12)}</text></g>{/each}
    <circle class="me" cx="100" cy="100" r="5.5" />
  {/if}
</svg>

<style>
  svg { display: block; width: min(100%, 480px); margin: 0 auto var(--space-3); } .ring { fill: none; stroke: color-mix(in srgb, var(--accent) 30%, transparent); stroke-width: 0.6; } text { fill: var(--text); font: 600 8.5px var(--ui-font); text-anchor: middle; } .n, .k { fill: var(--muted); font-size: 7px; } .k { text-anchor: start; }
  .dot { fill: var(--accent); } .old .dot { fill: none; stroke: var(--accent); } .me { fill: var(--text); stroke: var(--accent); stroke-width: 1.5; } .stop { fill: var(--muted); } .down .dot { fill: #e2562f; animation: beat 900ms ease-in-out infinite alternate; } .down text { fill: #ff8a66; } @keyframes beat { to { r: 9; } } @media (prefers-reduced-motion: reduce) { .down .dot { animation: none; } }
</style>
