<script lang="ts">
  // Pray it with me: Bible prayers read a phrase at a time with room to say
  // them, and quiet for your own words.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { placed } from '../../moments/say';
  import { LISTEN } from '../listen';
  import { partSteps, type Step } from '../told.svelte';
  import Told from '../Told.svelte';

  let { books }: { books: Book[] } = $props();
  let open: { title: string; steps: Step[] } | null = $state(null);
  async function start(p: (typeof LISTEN.prayers)[number]) {
    const steps: Step[] = [];
    for (const s of p.steps) {
      if ('part' in s) steps.push(...(await partSteps(s.part, books, t('Pray it'))));
      else steps.push({ say: s.say, wait: s.wait, yours: t('Your own words') });
    }
    steps.push({ say: 'Amen.' });
    open = { title: p.title, steps };
  }
</script>

<p class="intro">{t('Bible prayers a phrase at a time, with quiet for your own words.')}</p>
<div class="big">
  {#each LISTEN.prayers as p (p.id)}<button class="go" onclick={() => start(p)}><span lang="en">{p.title}</span><small>{placed(p.ref, books)}</small></button>{/each}
</div>
{#if open}<Told label={t('Pray it with me')} title={open.title} steps={open.steps} beds={{ heaven: 0.14 }} rate={0.86} night close={() => (open = null)} />{/if}

<style>
  .big { display: grid; gap: var(--space-3); max-width: 420px; }
  .go { min-height: 56px; padding: 10px var(--space-5); border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line)); border-radius: 28px; background: var(--surface); color: var(--text); font: 600 1.05rem var(--ui-font); cursor: pointer; }
  .go small { display: block; margin-top: 2px; color: var(--muted); font-weight: 400; }
</style>
