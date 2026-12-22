<script lang="ts">
  // How to put this website on an iPhone or iPad's Home Screen.
  import { t } from '../i18n/index.svelte';
  import { BASE } from '../base';
  let copied = $state(false);
  const address = location.origin + BASE;
  const installed = matchMedia('(display-mode: standalone)').matches;
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      copied = true;
      setTimeout(() => (copied = false), 1500);
    } catch {}
  }
</script>

{#if installed}<p class="intro">{t('It is already on this device’s Home Screen.')}</p>{/if}
<p class="intro">{t('No App Store needed. It opens like an app and works without a connection once the books are saved.')}</p>
<ol>
  <li>
    <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" /><path d="m31 17-4 10-10 4 4-10z" /></svg>
    <div><strong>{t('Open this page in Safari')}</strong><button class="link" onclick={copy}>{copied ? t('Copied') : t('Copy the address')}</button></div>
  </li>
  <li>
    <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M16 20h-4v20h24V20h-4M24 30V7m-7 7 7-7 7 7" /></svg>
    <div><strong>{t('Tap the Share button')}</strong><span>{t('The square with an arrow pointing up. It may be behind the three dots.')}</span></div>
  </li>
  <li>
    <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="9" width="30" height="30" rx="7" /><path d="M24 17v14m-7-7h14" /></svg>
    <div><strong>{t('Choose Add to Home Screen')}</strong><span>{t('Scroll down the list if you do not see it.')}</span></div>
  </li>
  <li>
    <svg viewBox="0 0 48 48" aria-hidden="true"><path d="m11 25 9 9 17-20" /></svg>
    <div><strong>{t('Tap Add')}</strong><span>{t('Open it from your Home Screen from now on.')}</span></div>
  </li>
</ol>
<p class="quiet">{t('Notes you made in Safari may not move across by themselves. Sign in to your account to bring them.')}</p>

<style>
  ol { list-style: none; margin: var(--space-5) 0; padding: 0; display: grid; gap: 12px; }
  li { display: flex; align-items: center; gap: var(--space-4); padding: var(--space-4); border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line)); background: var(--surface); box-shadow: var(--elev-1); }
  svg { flex: none; width: 56px; fill: none; stroke: var(--accent); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  div { display: grid; gap: 2px; justify-items: start; }
  strong { font: 500 1.2rem var(--reading-font); }
  span { color: var(--muted); }
  .link { min-height: 40px; }
</style>
