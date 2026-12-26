<script lang="ts">
  // What can be bought, from content/store.json. Nothing shows while it is
  // empty. A thing with a last day is taken down after it (notes/WEAR.md).
  import { host, isoDay, t } from '../host';
  import store from '../content/store.json';
  interface Thing { name: string; about: string; price: string; picture: string; url: string; from?: string; to?: string }
  const now = isoDay();
  const list = (store as Thing[]).filter((x) => (!x.from || x.from <= now) && (!x.to || x.to >= now));
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
</script>

{#if list.length}
  <h2>{t('Ready to wear')}</h2>
  <div class="shelf">{#each list as x (x.url)}<a href={x.url} target="_blank" rel="noopener"><img src="{host.site}{x.picture}" alt={x.name} loading="lazy" /><strong>{x.name}</strong><span>{x.price}</span>{#if x.to}<small>{t('Until {day}, then it is gone', { day: day(x.to) })}</small>{/if}</a>{/each}</div>
  <p class="note">{t('A print company takes the payment, prints it and ships it.')}</p>
{/if}

<style>
  .shelf { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 16px 12px; } a { color: var(--text); text-decoration: none; display: grid; gap: 2px; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); } a:active { transform: scale(0.98); } img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: 16px; margin-bottom: 6px; } strong { font: 600 1.15rem var(--reading-font); } small { color: var(--accent); }
</style>
