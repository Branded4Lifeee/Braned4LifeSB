<script lang="ts">
  // Four Gospels in four columns that keep to the same moment. On a phone the
  // columns are narrow, so a tap on a name gives that Gospel the room.
  import { t } from '../../i18n/index.svelte';
  import { chapter as loadChapter, type Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { FOUR, READING, taken } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const NAMES = $derived(FOUR.map((c) => books.find((b) => b.code === c)!));
  let from = $state(taken('moment') ?? 0);
  let many = $state(4);
  let wide: number | null = $state(null);
  const text = async (g: number, r: [number, number, number]) =>
    (await loadChapter(NAMES[g].id, r[0])).filter((v) => {
      const n = parseInt(v.label, 10);
      return n >= r[1] && n <= r[2];
    });
  // More moments are sewn on as the foot of the page comes near.
  let foot: HTMLElement | undefined = $state();
  $effect(() => {
    if (!foot) return;
    void many;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && from + many < READING.gospels.length && (many += 4), { rootMargin: '900px' });
    io.observe(foot);
    return () => io.disconnect();
  });
  let list = $state(false);
  function jump(i: number) {
    from = i;
    many = 4;
    list = false;
    scrollTo({ top: 0, behavior: 'instant' });
  }
</script>

<p class="intro">{t('The four scroll together through the same moment. Where a Gospel is silent, its column is empty.')}</p>
<div class="chips"><button aria-expanded={list} onclick={() => (list = !list)}>{t('Choose a moment')}</button>{#if from}<button onclick={() => jump(Math.max(0, from - 1))}>{t('The moment before')}</button>{/if}</div>
{#if list}<nav>{#each READING.gospels as [title, four], i (title)}<button class="row" onclick={() => jump(i)}><strong lang="en">{title}</strong><span lang="en">{four.map((r, g) => (r ? `${NAMES[g].name} ${r[0]}` : '')).filter(Boolean).join(' · ')}</span></button>{/each}</nav>
{:else}
  <div class="four" style="--cols: {FOUR.map((_, g) => (wide === g ? '2.6fr' : '1fr')).join(' ')}">
    <div class="heads">{#each NAMES as b, g (b.id)}<button aria-pressed={wide === g} onclick={() => (wide = wide === g ? null : g)}>{b.name}</button>{/each}</div>
    {#each READING.gospels.slice(from, from + many) as [title, four], i (title)}
      <h2 lang="en">{title}</h2>
      <div class="cols" class:first={i === 0}>
        {#each four as r, g (g)}
          <div class="col" class:silent={!r}>
            {#if r}
              {#await text(g, r) then verses}
                <button class="ref" onclick={() => go({ book: NAMES[g].id, chapter: r[0], verse: r[1] })}>{r[0]}:{r[1]}</button>
                <p lang="en">{#each verses as v}<sup>{v.label}</sup>{v.english.replace(/\s+/g, ' ')} {/each}</p>
              {/await}
            {/if}
          </div>
        {/each}
      </div>
    {/each}
    <div bind:this={foot}></div>
  </div>
{/if}

<style>
  .four { width: min(1180px, calc(100vw - 20px)); margin-left: 50%; translate: -50% 0; }
  .heads, .cols { display: grid; grid-template-columns: var(--cols); gap: 0 clamp(6px, 1.6vw, 22px); transition: grid-template-columns 420ms var(--ease-out); }
  .heads { position: sticky; top: calc(56px + env(safe-area-inset-top, 0px)); z-index: 3; padding: 4px 0; background: color-mix(in srgb, var(--base) 94%, transparent); }
  .heads button { min-width: 0; min-height: 44px; padding: 0 2px; border: 0; border-bottom: 2px solid color-mix(in srgb, var(--accent) 26%, transparent); background: none; color: var(--text); font: 600 0.92rem var(--ui-font); cursor: pointer; overflow: hidden; }
  .heads button[aria-pressed='true'] { border-color: var(--accent); color: var(--accent); }
  .four h2 { margin: var(--space-6) 0 var(--space-3) !important; text-align: center; border: 0 !important; }
  .col { min-width: 0; }
  .silent { border-radius: 12px; background: repeating-linear-gradient(135deg, transparent 0 9px, color-mix(in srgb, var(--line) 35%, transparent) 9px 10px); opacity: 0.6; }
  .col p { margin: 0; font: clamp(0.84rem, 2.6vw, 1.06rem) / 1.55 var(--reading-font); overflow-wrap: anywhere; hyphens: auto; }
  sup { margin-right: 2px; color: var(--accent); font-size: 0.68em; }
  .ref { min-height: 40px; padding: 0; border: 0; background: none; color: var(--accent); font: 600 0.84rem var(--ui-font); cursor: pointer; }
</style>
