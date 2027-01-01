<script lang="ts">
  // Offered once, the first time something is read aloud by the device's voice.
  import { lang, t } from './i18n/index.svelte';
  import { getVoice, notNow, own } from './spokenby.svelte';
  const who = $derived(lang.code === 'es' ? 'Alex' : 'Gravel');
  const mb = $derived(lang.code === 'es' ? 93 : 126);
</script>

{#if own.offer}
  <aside aria-live="polite">
    <p><strong>{t('Hear this from {name}', { name: who })}</strong><span>{own.failed ? t('That did not arrive. Check the connection and try again.') : t('A real voice instead of this device’s. {n} MB, once.', { n: mb })}</span></p>
    {#if own.getting}<div class="bar" role="progressbar" aria-valuenow={Math.round(own.got * 100)}><i style="width:{own.got * 100}%"></i></div>
    {:else}<div class="two"><button class="get" onclick={getVoice}>{t('Get the voice')}</button><button onclick={notNow}>{t('Not now')}</button></div>{/if}
  </aside>
{/if}

<style>
  /* Over a page that fills the screen it keeps clear of the buttons at the bottom. */
  :global(body:has(.rm .full)) aside { top: calc(72px + env(safe-area-inset-top, 0px)); bottom: auto; }
  :global(body:has(.chart.full)) aside { display: none; }
  aside { position: fixed; inset-inline: 12px; bottom: calc(92px + env(safe-area-inset-bottom, 0px)); z-index: 70; max-width: 460px; margin-inline: auto; padding: 16px; display: grid; gap: 12px; border: 1px solid var(--line); border-radius: 20px; background: var(--raised); color: var(--text); box-shadow: 0 12px 40px rgb(0 0 0 / 0.35); }
  p { margin: 0; display: grid; gap: 4px; }
  strong { font: 600 1.15rem/1.25 var(--reading-font); }
  span { color: var(--muted); font-size: 0.95rem; }
  .two { display: flex; gap: 10px; }
  button { flex: 1; min-height: 48px; border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; }
  .get { border-color: var(--accent); background: var(--accent); color: var(--base); }
  .bar { height: 8px; border-radius: 9px; background: color-mix(in srgb, var(--text) 14%, transparent); overflow: hidden; }
  .bar i { display: block; height: 100%; background: var(--accent); transition: width 400ms linear; }
</style>
