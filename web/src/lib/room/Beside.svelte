<script lang="ts">
  // Under a page: what goes well with it, so nobody has to go back to a menu.
  import Posters from './Posters.svelte';
  import { beside, ROWS } from './rows';
  import { t } from '../i18n/index.svelte';

  let { view, open }: { view: string; open: (view: string) => void } = $props();
  const pages = $derived(view === 'mine' ? ROWS.you.pages.filter((v) => v !== 'mine') : beside(view));
</script>

{#if pages.length}<aside class="rm-beside"><Posters title={view === 'mine' ? t('Yours') : t('Goes well with this')} {pages} {open} /></aside>{/if}
