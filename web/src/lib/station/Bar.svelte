<script lang="ts">
  import { t } from '../i18n/index.svelte';
  import { listen } from '../listen.svelte';
  import { current, radio, stop } from './station.svelte';

  let { onopen }: { onopen: () => void } = $props();
  const on = $derived((void radio.now, current()));
  // Reading aloud has begun: only one thing is heard.
  $effect(() => {
    if (listen.playing) stop();
  });
</script>

<section aria-label="Radio Branded">
  <button class="open" onclick={onopen}>
    <strong>Radio Branded</strong>
    <span>{radio.state === 'on' ? (on ? `${on.show} · ${on.title}` : t('On the air')) : radio.state === 'lost' ? t('The signal was lost') : t('Tuning in…')}</span>
  </button>
  <button class="stop" aria-label={t('Stop the radio')} onclick={stop}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1.5" /></svg></button>
</section>

<style>
  section { position: fixed; left: 50%; bottom: calc(max(var(--space-3), env(safe-area-inset-bottom)) + 72px); translate: -50% 0; z-index: 19; width: min(560px, calc(100vw - 2 * var(--space-3))); display: flex; align-items: stretch; border-radius: 10px; overflow: hidden; background: #1a120c; color: #f1e2c8; box-shadow: var(--elev-2); border-bottom: 3px solid #e2571f; }
  button { border: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
  .open { flex: 1; min-width: 0; padding: 10px var(--space-4); text-align: left; display: grid; }
  .open strong { font-family: 'Zilla Slab', serif; font-size: 1.05rem; }
  .open span { font-size: 0.86rem; color: #cbb695; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stop { width: 60px; display: grid; place-items: center; }
  .stop svg { width: 26px; fill: #f1e2c8; }
  button:active { opacity: 0.7; }
</style>
