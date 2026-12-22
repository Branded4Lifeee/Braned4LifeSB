<script lang="ts">
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { resolveRef } from '../../refs';
  import { placed } from '../../moments/say';
  import { READING } from '../page';
  import Chat from '../Chat.svelte';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let open: Place | null = $state(null);
</script>

<p class="intro">{t('Every word of the chapter, as a message thread. Any chapter can be read this way: tap “See it differently” above it.')}</p>
<nav>
  {#each READING.chats as [title, ref, under] (title)}
    <button class="row" onclick={() => (open = resolveRef(ref, books))}><strong lang="en">{title}</strong><span lang="en">{under} · {placed(ref, books)}</span></button>
  {/each}
</nav>
{#if open}<Chat {books} place={open} close={() => (open = null)} {go} />{/if}
