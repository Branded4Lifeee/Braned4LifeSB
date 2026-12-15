<script lang="ts">
  // An original word Siege names ([[w:G26]]): a chip that shows the lexicon's
  // word, how it sounds and what it means.
  import { t } from '../i18n/index.svelte';
  import { lexicon, type LexiconEntry } from '../data';

  let { strong }: { strong: string } = $props();
  let shown = $state(false);
  let entry: Promise<LexiconEntry | null> | null = $state(null);

  async function find(): Promise<LexiconEntry | null> {
    const m = /^([HG])0*(\d+)([a-z]?)$/i.exec(strong.trim());
    if (!m) return null;
    const l = m[1].toUpperCase();
    for (const k of [`${l}${m[2].padStart(4, '0')}${m[3]}`, `${l}${m[2]}${m[3]}`, `${l}${m[2].padStart(4, '0')}`]) {
      const e = await lexicon(k);
      if (e) return e;
    }
    return null;
  }

  function toggle() {
    shown = !shown;
    if (shown && !entry) entry = find();
  }
</script>

<button class="chip" aria-expanded={shown} onclick={toggle}>{strong}</button>
{#if shown && entry}
  {#await entry then e}
    <span class="gloss" role="note">
      {#if e}<b lang={e.strong.startsWith('G') ? 'el' : 'he'}>{e.lemma}</b> {e.translit}: {e.gloss}{:else}{t('Not in this lexicon.')}{/if}
    </span>
  {/await}
{/if}

<style>
  .chip { display: inline; padding: 0 0.45em; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent); font-family: var(--ui-font); font-size: 0.85em; cursor: pointer; }
  .gloss { display: inline; margin: 0 0.3em; padding: 0 0.4em; border-radius: 6px; background: color-mix(in srgb, var(--surface) 80%, transparent); font-family: var(--ui-font); font-size: 0.88em; }
  b { font-family: var(--reading-font); font-weight: 500; }
</style>
