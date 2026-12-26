<script lang="ts">
  // In Settings: what keeps private things safe, and what saves data and battery.
  import { t } from '../i18n/index.svelte';
  import { ROOM_PAGES } from '../../rooms/list';
  import { settings } from '../settings.svelte';
  let { open }: { open: (view: string) => void } = $props();
  const PAGES = ROOM_PAGES.filter((p) => ['gone', 'lock', 'safe', 'bells', 'offline'].includes(p.key));
</script>

<section aria-labelledby="care-title">
  <h2 id="care-title">{t('Keep it safe')}</h2>
  {#each PAGES as p (p.key)}
    <button onclick={() => open(`easy/${p.key}`)}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={p.icon} /></svg><span><strong>{t(p.title)}</strong><small>{t(p.under)}</small></span></button>
  {/each}
</section>

<section aria-labelledby="save-title">
  <h2 id="save-title">{t('Data and battery')}</h2>
  <label><input type="checkbox" bind:checked={settings.lowData} /><span>{t('Low data')}<small>{t('No large pictures. Nothing plays or downloads until you tap it.')}</small></span></label>
  <label><input type="checkbox" bind:checked={settings.saver} /><span>{t('Easy on the battery')}<small>{t('Under 20 percent, nothing moves and dark looks turn true black.')}</small></span></label>
</section>

<style>
  button { display: flex; align-items: center; gap: var(--space-3); width: 100%; min-height: 60px; padding: var(--space-2) 0; border: 0; border-bottom: 1px solid var(--line); background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; }
  svg { flex: none; fill: none; stroke: var(--accent); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
  strong, small { display: block; }
  strong { font-weight: 600; }
  small { color: var(--muted); }
  label { display: flex; align-items: center; gap: var(--space-3); min-height: 56px; cursor: pointer; }
  input { width: 22px; height: 22px; flex: none; accent-color: var(--accent); }
</style>
