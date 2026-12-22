<script lang="ts">
  // Bible beats: music without words for studying, each piece named after a
  // place. It plays on while you read; the bar at the foot stops it.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { listen, pauseMusic, playMusic } from '../../listen.svelte';
  import Words from '../../moments/Words.svelte';
  import { LISTEN } from '../listen';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const on = (id: string) => listen.music?.id === id && listen.music.playing;
</script>

<p class="intro">{t('It plays on while you read.')}</p>
{#each LISTEN.beats as b (b.id)}
  <article>
    <div class="top">
      <div><h2 lang="en">{b.name}</h2><p lang="en">{b.about}</p></div>
      <button class="play" aria-label={on(`place-${b.id}`) ? t('Pause') : t('Play {name}', { name: b.name })} onclick={() => (listen.music?.id === `place-${b.id}` ? pauseMusic() : playMusic(`place-${b.id}`, b.name))}>{on(`place-${b.id}`) ? '❚❚' : '▶'}</button>
    </div>
    <Words ref={b.ref} {books} {go} />
  </article>
{/each}

<style>
  article { margin-top: var(--space-4); padding: var(--space-4) var(--space-4) var(--space-2); border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line)); background: var(--surface); box-shadow: var(--elev-1); }
  .top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
  h2 { margin: 0 !important; border: 0 !important; padding: 0; font: 500 1.5rem var(--reading-font); }
  p { margin: 2px 0 0; color: var(--muted); }
  .play { flex: none; width: 56px; height: 56px; border: 0; border-radius: 50%; background: var(--accent); color: var(--base); font-size: 1.1rem; cursor: pointer; }
</style>
