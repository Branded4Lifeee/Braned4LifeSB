<script lang="ts">
  // On an Android phone, a link that opens this page in the Branded 4 Life app
  // instead (it opens the same branded4life.net address). Needed only where
  // Android did not send the link to the app by itself.
  import { t } from './i18n/index.svelte';

  let { path }: { path: string } = $props();
  const android = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);
  const href = $derived(
    `intent://branded4life.net${path}#Intent;scheme=https;package=io.github.ghostkrampus.gecko_bible;S.browser_fallback_url=${encodeURIComponent(location.href)};end`,
  );
</script>

{#if android}
  <p class="quiet small"><a {href}>{t('Open it in the Android app')}</a></p>
{/if}

<style>
  .small { font-size: 0.88rem; }
</style>
