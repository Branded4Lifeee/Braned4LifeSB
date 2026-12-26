<script lang="ts">
  // The hundred verses quoted by themselves most often, each with who it was
  // said to and what stands before and after it.
  import around from '../../lib/page/around.json';
  import { host, named, t, tongue } from '../host';
  import Ref from '../parts/Ref.svelte';
  const all = Object.entries(around as unknown as Record<string, Record<string, string[]>>);
  const lang = document.documentElement.lang.slice(0, 2);
  let open = $state('');
  let find = $state('');
  const shown = $derived(all.filter(([ref]) => named(ref).toLowerCase().includes(find.trim().toLowerCase())));
</script>

<div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('A verse never stands alone')}</h2><p>{t('A hundred verses people quote by themselves, and what was going on around them.')}</p></div>
<input type="search" bind:value={find} placeholder={t('Find a verse')} aria-label={t('Find a verse')} />
<div class="cards">
  {#each shown as [ref, said] (ref)}
    {@const lines = said[lang] ?? said.en}
    {#if open === ref}
      <article class="card">
        <Ref at={ref} big />
        <dl><dt>{t('Who is speaking, and to whom')}</dt><dd>{lines[0]}</dd><dt>{t('Just before')}</dt><dd>{lines[1]}</dd><dt>{t('Just after')}</dt><dd>{lines[2]}</dd></dl>
      </article>
    {:else}<button class="card" onclick={() => (open = ref)}><strong lang={tongue()}>{named(ref)}</strong><span>{lines[0]}</span></button>{/if}
  {:else}<p class="gone">{t('Not one of the hundred. Open it in the reader and read a few lines more.')}</p>{/each}
</div>

<style>
  dl { margin: 14px 0 0; } dt { font: 600 0.8rem var(--ui-font); color: var(--accent); } dd { margin: 2px 0 14px; line-height: 1.55; }
</style>
