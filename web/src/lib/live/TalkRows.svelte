<script lang="ts">
  // Sermons in a list: on a church's page, and in the pastor's own.
  import { locale, t } from '../i18n/index.svelte';
  import { clock } from './api';
  import type { TalkBrief } from './pulpit.svelte';
  let { talks, open, own = false }: { talks: TalkBrief[]; open: (key: string) => void; own?: boolean } = $props();
  const day = (d: string) => (d ? new Date(`${d}T12:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '');
</script>

{#each talks as x (x.id)}
  <button class="row" onclick={() => open(`sermon-${x.id}`)}><strong>{x.title}</strong><span>{[day(x.date), x.by, clock(x.secs), own && !x.open ? t('Not up') : ''].filter(Boolean).join(' · ')}</span></button>
{/each}
