<script lang="ts">
  import { onDestroy } from 'svelte';
  import { host, t, tongue } from '../host';
  import battles from '../content/battles.json';
  import Ref from '../parts/Ref.svelte';
  type Unit = [string, string, string];
  type Step = [string, string, Record<string, [number, number]>];
  let b = $state(0);
  let i = $state(0);
  let timer = $state<ReturnType<typeof setInterval> | null>(null);
  const B = $derived(battles[b]);
  const steps = $derived(B.steps as unknown as Step[]);
  const units = $derived(B.units as Unit[]);
  // A side stays where it was last seen until it leaves the field.
  const spot = $derived(units.map((u) => steps[i][2][u[0]] ?? null));
  const SIDE: Record<string, string> = { us: '#6fa8dc', them: '#d9694f', holy: '#f0c25a' };
  const stop = () => { if (timer) clearInterval(timer); timer = null; };
  function play() { if (timer) return stop(); if (i >= steps.length - 1) i = 0; timer = setInterval(() => { if (i >= steps.length - 1) stop(); else i++; }, 4200); }
  onDestroy(stop);
</script>

<div class="seg" lang={tongue()}>{#each battles as x, k}<button aria-pressed={k === b} onclick={() => { stop(); b = k; i = 0; }}>{x.t}</button>{/each}</div>
<div class="field" class:calm={host.calm} role="img" aria-label={steps[i][0]} lang={tongue()}>
  <svg viewBox="0 0 100 100" aria-hidden="true">
    {#each B.ground as raw}
      {@const g = raw as [string, ...any[]]}
      {#if g[0] === 'river' || g[0] === 'valley' || g[0] === 'cliff'}
        <path d={g[1]} fill="none" stroke={g[0] === 'river' ? '#4f8fb0' : g[0] === 'valley' ? '#3d5a34' : '#8d8374'} stroke-width={g[0] === 'river' ? 3.4 : g[0] === 'valley' ? 11 : 2} stroke-linecap="round" stroke-dasharray={g[0] === 'cliff' ? '1.5 1.2' : 'none'} opacity="0.75" />
      {:else if g[0] === 'hill'}<ellipse cx={g[1]} cy={g[2]} rx={g[3]} ry={g[4] ?? g[3]} fill="#6b5a3c" opacity="0.6" /><ellipse cx={g[1]} cy={g[2]} rx={g[3] * 0.6} ry={(g[4] ?? g[3]) * 0.6} fill="#857049" opacity="0.6" />
      {:else if g[0] === 'wall'}<circle cx={g[1]} cy={g[2]} r={g[3]} fill="#2c2318" stroke="#c9b187" stroke-width="2.2" />
      {:else if g[0] === 'town'}<rect x={g[1] - 4} y={g[2] - 4} width="8" height="8" rx="1" fill="#3b2f20" stroke="#c9b187" stroke-width="1" />
      {:else if g[0] === 'spring'}<circle cx={g[1]} cy={g[2]} r="1.8" fill="#6fb3d9" />
      {:else if g[0] === 'trees'}{#each [[-3, 0], [0, -2], [3, 1], [-1, 3]] as [x, y]}<circle cx={g[1] + x} cy={g[2] + y} r="2.2" fill="#4a6b3a" />{/each}{/if}
      {#if typeof g.at(-1) === 'string' && g[0] !== 'river' && g[0] !== 'valley' && g[0] !== 'cliff' && !units.some((u) => u[2] === g.at(-1))}<text x={g[1]} y={g[2] + (typeof g[3] === 'number' ? Math.min(g[3], 12) : 4) + 5} text-anchor="middle">{g.at(-1)}</text>{/if}
    {/each}
  </svg>
  {#each units as u, k (B.k + u[0])}
    {#if spot[k]}<span class="unit" style="left:{spot[k]![0]}%;top:{spot[k]![1]}%;--c:{SIDE[u[1]]}"><i></i>{u[2]}</span>{/if}
  {/each}
</div>
<article class="card" lang={tongue()} aria-live="polite">
  <span class="eyebrow">{B.t} · {B.when} · {i + 1}/{steps.length}</span>
  <p class="say">{steps[i][0]}</p><Ref at={steps[i][1]} />
</article>
<div class="line even"><button class="btn soft" disabled={!i} onclick={() => { stop(); i--; }}>{t('Back')}</button><button class="btn" onclick={play}>{timer ? t('Pause') : t('Play')}</button><button class="btn soft" disabled={i === steps.length - 1} onclick={() => { stop(); i++; }}>{t('Next')}</button></div>
<p class="note">{t('Blue is Israel, red is the enemy, gold is what God is doing. The places are where scholars think they were, and the moves follow the text.')}</p>

<style>
  .field { position: relative; aspect-ratio: 1; border-radius: 22px; overflow: hidden; margin-bottom: 12px; background: radial-gradient(circle at 40% 30%, #57492f, #2b2417 75%); border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent); }
  svg { width: 100%; height: 100%; display: block; }
  text { font: 600 3.4px var(--ui-font); fill: #e9dcc0; opacity: 0.8; }
  .unit { position: absolute; transform: translate(-50%, -11px); display: grid; justify-items: center; gap: 2px; color: #fff; font-size: 0.78rem; font-weight: 700; white-space: nowrap; text-shadow: 0 1px 4px #000, 0 0 2px #000; transition: left 1.8s cubic-bezier(0.5, 0, 0.2, 1), top 1.8s cubic-bezier(0.5, 0, 0.2, 1); }
  .unit i { width: 22px; height: 22px; border-radius: 50% 50% 50% 4px; transform: rotate(-45deg); background: var(--c); border: 2px solid #fff; box-shadow: 0 4px 14px rgb(0 0 0 / 0.6); }
  .calm .unit { transition: none; }
  .say { font-family: var(--reading-font); font-size: 1.15rem; }
</style>
