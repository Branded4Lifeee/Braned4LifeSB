<script lang="ts">
  // A town by its first letters, picked from a list.
  import { host, t } from '../host';
  import type { Stop } from '../road';
  let { label, town, chosen, off }: { label: string; town: Stop | null; chosen: (s: Stop | null) => void; off?: () => void } = $props();
  let text = $state(''), found = $state<Stop[]>([]), none = $state(false), busy = $state(false);
  let wait: ReturnType<typeof setTimeout> | undefined;
  function look() {
    clearTimeout(wait);
    none = false;
    const q = text.trim();
    if (q.length < 2) { found = []; return; }
    wait = setTimeout(async () => {
      const r = await host.api('GET', `/way/towns?q=${encodeURIComponent(q)}&c=${host.country ?? 'US'}`).catch(() => null);
      if (q !== text.trim()) return;
      found = r?.data?.towns ?? [];
      none = !found.length;
    }, 250);
  }
  async function here() { busy = true; const p = await host.here().catch(() => null); busy = false; if (p) chosen({ name: t('Where I am'), area: '', lat: Math.round(p.lat * 100) / 100, lon: Math.round(p.lon * 100) / 100 }); else none = true; }
</script>

<div class="town">
  {#if town}<span class="lab">{label}</span><div class="picked"><strong>{town.name}</strong><span>{town.area}</span><button class="btn soft" onclick={() => { text = ''; found = []; chosen(null); }}>{t('Change')}</button></div>
  {:else}<label>{label}<input type="text" bind:value={text} oninput={look} autocomplete="off" placeholder={t('Type a town')} /></label>
    {#if found.length}<ul>{#each found as f, i (i)}<li><button onclick={() => { found = []; chosen(f); }}><strong>{f.name}</strong> {f.area}</button></li>{/each}</ul>{/if}
    {#if none}<p class="note" role="status">{t('Nothing found. Try another town.')}</p>{/if}
    <div class="line"><button class="btn soft" disabled={busy} onclick={here}>{busy ? t('One moment…') : t('Where I am')}</button>{#if off}<button class="btn soft" onclick={off}>{t('Take it out')}</button>{/if}</div>{/if}
</div>

<style>
  .town { margin: 0 0 14px; } .lab { display: block; margin-bottom: 4px; font-weight: 600; } .picked { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 0 10px; padding: 10px 14px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); } .picked span { color: var(--muted); grid-row: 2; } .picked button { grid-row: 1 / 3; grid-column: 2; } .picked strong { font: 600 1.25rem var(--reading-font); }
  ul { list-style: none; margin: 0 0 10px; padding: 4px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); } li button { width: 100%; min-height: 48px; padding: 6px 12px; border: 0; background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; }
</style>
