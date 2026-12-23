<script lang="ts">
  // Small church mode: a whole service for a church with no staff. Pick a
  // theme, change what you like, and it opens in Church mode ready to lead.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { at } from '../base';
  import { newService, saveService, blankItem, type Item, type ItemKind } from '../church';
  import { LISTEN } from '../sound/listen';
  import { PLANS } from './content';
  import Verse from './Verse.svelte';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let picked = $state(-1);
  const plan = $derived(PLANS[picked]);
  const hymn = (id: string) => LISTEN.hymns.find((h) => h.id === id)!;

  async function use() {
    const part = (kind: ItemKind, title: string, text = ''): Item => ({ ...blankItem(kind), title, text });
    const song = (id: string) => part('song', hymn(id).title, hymn(id).words.map((v) => v.join('\n')).join('\n\n'));
    const s = {
      ...newService(),
      title: plan.title,
      items: [
        song(plan.songs[0]),
        part('prayer', '', plan.prayer),
        part('reading', plan.readings[0]),
        part('reading', plan.readings[1]),
        part('sermon', plan.sermon, plan.points.map((p) => `${p.head}\n${p.ref}\n${p.say}`).join('\n\n')),
        part('notice', t('Talk together'), plan.talk.join('\n\n')),
        song(plan.songs[1]),
        part('prayer', '', plan.send),
      ],
    };
    await saveService(s);
    location.assign(at(`church/${s.id}`));
  }
</script>

{#if !plan}
  <header class="hero"><h1>{t('Small church mode')}</h1><p>{t('Three people in a living room are a church. Pick a theme and get the songs, readings, prayers and a sermon outline anyone can lead.')}</p></header>
  {#each PLANS as p, i (p.id)}<button class="row" onclick={() => ((picked = i), scrollTo({ top: 0 }))}><strong>{p.title}</strong><span>{p.readings.join(' · ')}</span></button>{/each}
{:else}
  <button class="back" onclick={() => (picked = -1)}>← {t('All themes')}</button>
  <h1>{plan.title}</h1>
  <p class="line"><button class="go" onclick={use}>{t('Use this service')}</button></p>
  <ol class="plain">
    <li class="card"><p class="ref">{t('Song')}</p><h3>{hymn(plan.songs[0]).title}</h3><p class="quiet">{hymn(plan.songs[0]).by}</p></li>
    <li class="card"><p class="ref">{t('Prayer')}</p><p>{plan.prayer}</p></li>
    <li class="card"><p class="ref">{t('Reading')}</p><h3>{plan.readings.join(' · ')}</h3></li>
    <li class="card"><p class="ref">{t('Sermon')}</p><h3>{plan.sermon}</h3>{#each plan.points as p, i (p.head)}<p><b>{i + 1}. {p.head}</b><br />{p.say}</p><Verse ref={p.ref} {books} {go} />{/each}</li>
    <li class="card"><p class="ref">{t('Talk together')}</p>{#each plan.talk as q (q)}<p>{q}</p>{/each}</li>
    <li class="card"><p class="ref">{t('Song')}</p><h3>{hymn(plan.songs[1]).title}</h3></li>
    <li class="card"><p class="ref">{t('Prayer')}</p><p>{plan.send}</p></li>
  </ol>
{/if}
