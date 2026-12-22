<script lang="ts">
  // The name decoder: what a Bible name means, and how that shapes the story.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { plain } from '../menu';
  import { MOMENTS } from './moments';
  import Words from './Words.svelte';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let typed = $state('');
  let open: string | null = $state(null);
  const list = $derived.by(() => {
    const q = plain(typed).trim();
    const all = [...MOMENTS.names].sort((a, b) => a.name.localeCompare(b.name));
    return q ? all.filter((n) => plain(n.name).includes(q) || plain(n.means).includes(q)) : all;
  });
</script>

<input class="search" type="search" bind:value={typed} placeholder={t('A name, or a meaning')} aria-label={t('A name, or a meaning')} />
<nav>
  {#each list as n, i (n.name)}
    <button class="row" style="--i: {i}" aria-expanded={open === n.name} onclick={() => (open = open === n.name ? null : n.name)}><strong>{n.name}</strong><span lang="en">{n.means}</span></button>
    {#if open === n.name}
      <div class="more"><p class="text" lang="en">{n.story}</p><Words ref={n.ref} {books} {go} /></div>
    {/if}
  {:else}
    <p class="quiet">{t('That name is not in this list yet.')}</p>
  {/each}
</nav>

<style>
  .more { padding: 0 var(--space-4) var(--space-3); border-left: 2px solid var(--accent); margin-left: var(--space-2); }
</style>
