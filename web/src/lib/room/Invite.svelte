<script lang="ts">
  // The offer to try the screening room: once on Today, and always in Settings.
  import { settings } from '../settings.svelte';
  import { at } from '../base';
  import { t } from '../i18n/index.svelte';

  let { inSettings = false }: { inSettings?: boolean } = $props();
</script>

<div class="invite" class:plain={inSettings}>
  <img src={at('pictures/painting-436176-s.webp')} alt="" loading="lazy" decoding="async" />
  <div>
    {#if !inSettings}<h2>{t('Try the screening room')}</h2>{/if}
    <p>{t('A new look with pictures instead of menus, in 15 themes. Everything you’ve saved stays put, and you can switch back any time.')}</p>
    <div class="acts">
      <button onclick={() => { settings.room = 'original'; settings.roomAsked = true; scrollTo({ top: 0, behavior: 'instant' }); }}>{t('Try it')}</button>
      {#if !inSettings}<button class="no" onclick={() => (settings.roomAsked = true)}>{t('Not now')}</button>{/if}
    </div>
  </div>
</div>

<style>
  .invite { max-width: 640px; margin: var(--space-4) auto 0; width: calc(100% - 2 * var(--space-4)); overflow: hidden; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); }
  .invite.plain { margin: 0; width: 100%; }
  img { display: block; width: 100%; height: 130px; object-fit: cover; object-position: 50% 35%; }
  .invite > div { padding: var(--space-4); }
  h2 { margin: 0; font-family: var(--heading-font), serif; font-weight: 400; font-size: 1.7rem; line-height: 1.1; }
  p { margin: var(--space-2) 0 0; color: var(--muted); }
  .acts { display: flex; gap: var(--space-2); margin-top: var(--space-4); }
  button { min-height: 48px; padding: 0 var(--space-5); border: 1px solid var(--accent); border-radius: 999px; background: var(--accent); color: var(--base); font: inherit; font-weight: 700; cursor: pointer; }
  button.no { background: none; border-color: var(--line); color: var(--text); }
</style>
