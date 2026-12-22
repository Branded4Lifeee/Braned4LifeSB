<script lang="ts">
  // The emotional heartbeat: a line along the chapter that rises where it runs
  // high, warm where it is glad and cool where it grieves. Tap it to go there.
  import { t } from '../i18n/index.svelte';
  let { beats, verse, go }: { beats: [number, number, number][]; verse: number; go: (verse: number) => void } = $props();
  const W = 600;
  const H = 64;
  const last = $derived(Math.max(1, beats[beats.length - 1]?.[0] ?? 1));
  const x = (v: number) => (last === 1 ? W / 2 : ((v - 1) / (last - 1)) * (W - 16) + 8);
  const y = (n: number) => H - 8 - (n / 9) * (H - 18);
  const path = $derived.by(() => {
    let d = '';
    beats.forEach(([v, n], i) => {
      const [px, py] = [x(v), y(n)];
      if (!i) d = `M${px} ${py}`;
      else {
        const [bx, by] = [x(beats[i - 1][0]), y(beats[i - 1][1])];
        const mid = (bx + px) / 2;
        d += ` C${mid} ${by} ${mid} ${py} ${px} ${py}`;
      }
    });
    return d;
  });
  // The three highest places, not next to each other.
  const peaks = $derived.by(() => {
    const out: [number, number, number][] = [];
    for (const b of [...beats].sort((a, c) => c[1] - a[1])) if (b[1] >= 4 && out.length < 3 && out.every((o) => Math.abs(o[0] - b[0]) > last / 8)) out.push(b);
    return out;
  });
  function tap(e: MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const at = ((e.clientX - r.left) / r.width) * W;
    let near = beats[0];
    for (const b of peaks) if (Math.abs(x(b[0]) - at) < 34) return go(b[0]);
    for (const b of beats) if (Math.abs(x(b[0]) - at) < Math.abs(x(near[0]) - at)) near = b;
    go(near[0]);
  }
</script>

<div class="heart">
  <button onclick={tap} aria-label={t('Heartbeat of the chapter')} tabindex="-1">
    <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" aria-hidden="true">
      <path class="fill" d="{path} L{x(last)} {H} L{x(1)} {H} Z" />
      <path class="line" d={path} vector-effect="non-scaling-stroke" />
    </svg>
    <span class="now" style="left: {(x(Math.min(last, Math.max(1, verse))) / W) * 100}%"></span>
  </button>
  {#each peaks as [v, n, tone] (v)}
    <button class="peak" class:sad={tone < 0} class:glad={tone > 0} style="left: {(x(v) / W) * 100}%; top: {(y(n) / H) * 100}%" onclick={() => go(v)} aria-label={t('Go to verse {n}', { n: v })}></button>
  {/each}
</div>

<style>
  .heart { position: sticky; top: calc(56px + env(safe-area-inset-top, 0px)); z-index: 4; height: 64px; margin: 0 0 var(--space-5); border-radius: 16px; background: color-mix(in srgb, var(--base) 88%, transparent); }
  .heart > button:first-child { position: absolute; inset: 0; width: 100%; padding: 0; border: 0; background: none; cursor: pointer; }
  svg { width: 100%; height: 100%; display: block; }
  .line { fill: none; stroke: var(--accent); stroke-width: 2; stroke-linecap: round; }
  .fill { fill: color-mix(in srgb, var(--glow) 16%, transparent); }
  .now { position: absolute; top: 4px; bottom: 4px; width: 2px; margin-left: -1px; border-radius: 1px; background: color-mix(in srgb, var(--text) 45%, transparent); transition: left var(--dur-2) linear; }
  .peak { position: absolute; width: 44px; height: 44px; margin: -22px; padding: 0; border: 0; background: radial-gradient(circle, var(--accent) 0 5px, color-mix(in srgb, var(--accent) 30%, transparent) 6px 9px, transparent 10px); cursor: pointer; }
  .peak.sad { --accent: #7fa8d8; }
  .peak.glad { --accent: #e8b04f; }
</style>
