<script lang="ts">
  // In Settings: what brought you here, and the rooms you do not need.
  import { t } from '../i18n/index.svelte';
  import { DOORS } from '../doors';
  import { settings } from '../settings.svelte';
  import { ASK, g, LEADER, PATHS } from './guide.svelte';
  import { at } from '../base';
  const flip = (k: string) => (settings.hide = settings.hide.includes(k) ? settings.hide.filter((x) => x !== k) : [...settings.hide, k]);
  function tour(path: string) {
    try {
      localStorage.setItem('b4l.tour', 'again');
      if (path) sessionStorage.setItem('b4l.tourPath', path);
    } catch {}
    setTimeout(() => location.assign(at('')), 50);
  }
</script>

<section aria-labelledby="why-title">
  <h2 id="why-title">{g(ASK.title)}</h2>
  <p>{t('Today puts these pages first.')}</p>
  {#each PATHS as p (p.key)}
    <label><input type="radio" name="why" value={p.key} bind:group={settings.why} /><span>{g(p.title)}</span></label>
  {/each}
  <label><input type="radio" name="why" value="" bind:group={settings.why} /><span>{t('None of these')}</span></label>
</section>

<section aria-labelledby="hide-title">
  <h2 id="hide-title">{t('Rooms you see in Explore')}</h2>
  <p>{t('Turn off what you don’t need. Nothing is deleted, and Search still finds it.')}</p>
  {#each DOORS as d (d.key)}
    <details>
      <summary>{t(d.title)}</summary>
      {#each d.sections as s (s.key)}
        {@const k = `${d.key}.${s.key}`}
        <label><input type="checkbox" checked={!settings.hide.includes(k)} onchange={() => flip(k)} /><span>{t(s.title)}</span></label>
      {/each}
    </details>
  {/each}
</section>

<section aria-labelledby="tour-title">
  <h2 id="tour-title">{t('Tour')}</h2>
  <p>{t('Five short stops, picked for what you came for.')}</p>
  <button onclick={() => tour('')}>{t('Take the tour again')}</button>
  <button onclick={() => tour('leader')}>{g(LEADER.title)}</button>
  <p>{g(LEADER.under)}</p>
</section>

<style>
  label { display: flex; align-items: center; gap: var(--space-3); min-height: 48px; cursor: pointer; }
  input { width: 22px; height: 22px; accent-color: var(--accent); }
  p { color: var(--muted); }
  summary { min-height: 48px; line-height: 48px; font-family: var(--reading-font); font-size: 1.16rem; cursor: pointer; }
  button { min-height: 48px; margin: 0 var(--space-2) var(--space-2) 0; padding: 0 var(--space-5); border: 1px solid var(--line); border-radius: 999px; background: none; color: var(--text); font: inherit; cursor: pointer; }
</style>
