<script lang="ts">
  // The page around each quick win: its way back, its name, and the page
  // itself. Some fill the screen instead. The list of them is in pages.ts.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { MOMENT_PAGES, type Room } from './pages';

  let { room, page, books, go, back, country = null }: { room: Room; page: string; books: Book[]; go: (p: Place) => void; back: () => void; country?: string | null } = $props();
  const info = $derived(MOMENT_PAGES.find((p) => p.room === room && p.key === page));
</script>

{#if info?.key === 'night'}{#await import('./Night.svelte') then { default: Page }}<Page {books} close={back} {country} />{/await}
{:else if info?.key === 'breathe'}{#await import('./Breathe.svelte') then { default: Page }}<Page {books} close={back} {go} />{/await}
{:else if info?.key === 'burn'}{#await import('./Burn.svelte') then { default: Page }}<Page {books} close={back} {go} {country} />{/await}
{:else if info?.key === 'talk'}{#await import('./Talk.svelte') then { default: Page }}<Page {books} close={back} {go} />{/await}
{:else if info?.key === 'rest'}{#await import('./Rest.svelte') then { default: Page }}<Page {books} close={back} {country} />{/await}
{:else if info?.key === 'sleep'}{#await import('../sound/pages/Sleep.svelte') then { default: Page }}<Page close={back} />{/await}
{:else}
  <div class="pg">
    <button class="back" onclick={back}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{room === 'now' ? t('For this moment') : room === 'listen' ? t('Listen') : room === 'page' ? t('A smarter page') : t('Discover')}</button>
    {#if info}
      <h1>{t(info.title)}</h1>
      {#if info.key === 'sos'}{#await import('./Sos.svelte') then { default: Page }}<Page {books} {go} {country} />{/await}
      {:else if info.key === 'thanks'}{#await import('./ThankYou.svelte') then { default: Page }}<Page />{/await}
      {:else if info.key === 'word'}{#await import('./WordOfDay.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'names'}{#await import('./Names.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'acrostics'}{#await import('./Acrostics.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'lost'}{#await import('./Lost.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'cost'}{#await import('./Cost.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'city'}{#await import('./City.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'history'}{#await import('./HistoryPage.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'coloring'}{#await import('./Coloring.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'stickers'}{#await import('./Stickers.svelte') then { default: Page }}<Page {books} />{/await}
      {:else if info.key === 'iphone'}{#await import('./Iphone.svelte') then { default: Page }}<Page />{/await}
      {:else if info.key === 'whisper'}{#await import('../sound/pages/Whisper.svelte') then { default: Page }}<Page {books} />{/await}
      {:else if info.key === 'beats'}{#await import('../sound/pages/Beats.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'commute'}{#await import('../sound/pages/Commute.svelte') then { default: Page }}<Page {books} />{/await}
      {:else if info.key === 'workout'}{#await import('../sound/pages/Workout.svelte') then { default: Page }}<Page />{/await}
      {:else if info.key === 'battle'}{#await import('../sound/pages/Battle.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'drop'}{#await import('../sound/pages/Drop.svelte') then { default: Page }}<Page {books} />{/await}
      {:else if info.key === 'minute'}{#await import('../sound/pages/Minute.svelte') then { default: Page }}<Page {books} {country} />{/await}
      {:else if info.key === 'echo'}{#await import('../sound/pages/Echo.svelte') then { default: Page }}<Page {books} />{/await}
      {:else if info.key === 'original'}{#await import('../sound/pages/Original.svelte') then { default: Page }}<Page {books} />{/await}
      {:else if info.key === 'hymns'}{#await import('../sound/pages/Hymns.svelte') then { default: Page }}<Page {books} />{/await}
      {:else if info.key === 'pray'}{#await import('../sound/pages/Pray.svelte') then { default: Page }}<Page {books} />{/await}
      {:else if info.key === 'theater'}{#await import('../sound/pages/Theater.svelte') then { default: Page }}<Page />{/await}
      {:else if info.key === 'clip'}{#await import('../sound/pages/Clip.svelte') then { default: Page }}<Page {books} />{/await}
      {:else if info.key === 'instruments'}{#await import('../sound/pages/Instruments.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'chats'}{#await import('../page/pages/Chats.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'gospels'}{#await import('../page/pages/Gospels.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'letters'}{#await import('../page/pages/Letters.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'look'}{#await import('../page/pages/Look.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'untranslatable'}{#await import('../page/pages/Untranslatable.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'puns'}{#await import('../page/pages/Puns.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'families'}{#await import('../page/pages/Families.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'travel'}{#await import('../page/pages/Travel.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'josephus'}{#await import('../page/pages/Josephus.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'claims'}{#await import('../page/pages/Claims.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'canon'}{#await import('../page/pages/Canon.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'witness'}{#await import('../page/pages/Witness.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'detective'}{#await import('../page/pages/Detective.svelte') then { default: Page }}<Page {books} {go} />{/await}
      {:else if info.key === 'thread'}{#await import('../page/pages/Thread.svelte') then { default: Page }}<Page {books} {go} />{/await}{/if}
    {:else}<h1>{t('That page is not here.')}</h1>{/if}
  </div>
{/if}

<style>
  .back svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
</style>
