<script lang="ts">
  // Bedtime theater: a Bible story told by voices, in the dark, with the
  // sounds of the place behind it.
  import { t } from '../../i18n/index.svelte';
  import { load } from '../../data';
  import { at } from '../../base';
  import { LISTEN } from '../listen';
  import { storySteps, type Step } from '../told.svelte';
  import Told from '../Told.svelte';

  type Story = { id: string; title: string; from: string; frames: string[] };
  let stories: Story[] = $state([]);
  let pictures = false;
  void load<{ stories: Story[]; pictures?: { stories: boolean } }>('stories.json').then((d) => ((pictures = !!d.pictures?.stories), (stories = d.stories)));
  let open: { story: Story; steps: Step[] } | null = $state(null);
  const start = (s: Story) => (open = { story: s, steps: s.frames.flatMap((f, i) => storySteps(f, i, pictures ? at(`data/pictures/stories/${s.id}/${i + 1}.webp`) : i ? undefined : at(`data/stories/story-${s.id}.webp`))) });
</script>

<p class="intro">{t('A story told in the dark, with voices and the sounds of the place.')}</p>
<div class="shelf">
  {#each stories as s (s.id)}<button onclick={() => start(s)}><img src={at(`data/stories/story-${s.id}.webp`)} alt="" loading="lazy" /><span lang="en">{s.title}</span></button>{/each}
</div>
<p class="note">{t('Stories and pictures: Open Bible Stories by unfoldingWord and Sweet Publishing, CC BY-SA.')}</p>
{#if open}<Told label={t('Bedtime theater')} title={open.story.title} steps={open.steps} beds={{ [LISTEN.theater[open.story.id]]: 0.2 }} rate={0.85} gap={0.35} night close={() => (open = null)} />{/if}

<style>
  .shelf { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: var(--space-3); }
  .shelf button { padding: 0 0 12px; overflow: hidden; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); color: var(--text); font: 600 0.98rem / 1.3 var(--ui-font); text-align: left; cursor: pointer; }
  .shelf img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: cover; margin-bottom: 10px; }
  .shelf span { display: block; padding: 0 12px; }
  .note { margin-top: var(--space-4); color: var(--muted); font-size: 0.85rem; }
</style>
