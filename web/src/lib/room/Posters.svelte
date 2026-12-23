<script lang="ts">
  // A row of pages.
  import Row from './Row.svelte';
  import Poster from './Poster.svelte';
  import { PICTURE, pageOf } from './rows';
  import { t } from '../i18n/index.svelte';
  import { siege } from '../siege/siege.svelte';

  let { title, pages, wide = false, open }: { title: string; pages: string[]; wide?: boolean; open: (view: string) => void } = $props();
  const shown = $derived(pages.filter((v) => (v === 'siege' ? siege.on : pageOf(v))));
</script>

{#if shown.length}
  <Row {title} {wide}>
    {#each shown as v (v)}
      <Poster pic={PICTURE[v]} title={v === 'siege' ? t('Ask Siege') : t(pageOf(v)!.title)} large={wide} onclick={() => open(v)} />
    {/each}
  </Row>
{/if}
