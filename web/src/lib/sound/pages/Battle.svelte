<script lang="ts">
  // Battle cry: about a minute of the strongest words there are, over drums.
  import { msg, t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { resolveRef } from '../../refs';
  import { placed } from '../../moments/say';
  import { startSession } from '../../listen.svelte';
  import { playOnce } from '../engine';
  import { LISTEN } from '../listen';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  function cry(b: (typeof LISTEN.battle)[number]) {
    startSession({ name: msg('Battle cry'), parts: [b.part], beds: { march: 0.3, drone: 0.3 } });
    void playOnce('shofar', 0.4);
  }
</script>

{#each LISTEN.battle as b (b.ref)}
  <article>
    <div><h2 lang="en">{b.title}</h2><p lang="en">{b.when}</p>
      <button class="ref" onclick={() => { const p = resolveRef(b.ref, books); if (p) go(p); }}>{placed(b.ref, books)}</button></div>
    <button class="play" aria-label={t('Play {name}', { name: b.title })} onclick={() => cry(b)}>▶</button>
  </article>
{/each}

<style>
  article { display: flex; align-items: center; gap: var(--space-3); margin-top: var(--space-3); padding: var(--space-3) var(--space-4); border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 14%, var(--line)); background: var(--surface); }
  div { flex: 1; min-width: 0; }
  h2 { margin: 0 !important; border: 0 !important; padding: 0; font-size: 1.25rem; }
  p { margin: 2px 0 0; color: var(--muted); }
  .ref { min-height: 44px; padding: 0; border: 0; background: none; color: var(--accent); font: 600 0.92rem var(--ui-font); text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
  .play { flex: none; width: 56px; height: 56px; border: 0; border-radius: 50%; background: var(--accent); color: var(--base); font-size: 1.1rem; cursor: pointer; }
</style>
