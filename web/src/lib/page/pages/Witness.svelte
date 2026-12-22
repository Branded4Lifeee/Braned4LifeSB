<script lang="ts">
  // Interview the witness: Siege answers as Peter or Ruth, with only what the
  // Bible records from or about them. Under it, everything they really say.
  import { t } from '../../i18n/index.svelte';
  import { verseText, type Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { placeName } from '../../refs';
  import { terms } from '../../search';
  import { newConversation, openSiege, siege, ask } from '../../siege/siege.svelte';
  import { READING, saidBy } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let who: (typeof READING.witnesses)[number] | null = $state(null);
  let question = $state('');
  let many = $state(12);
  const said = $derived.by(async () => {
    if (!who) return [];
    const places = await saidBy(who[1]);
    return places.map((p) => ({ ...p, book: p.book }));
  });
  // The question picks out the verses that share its words, best first.
  const found = $derived.by(async () => {
    const all = await said;
    const words = terms(question).filter((w) => w.length > 3);
    if (!words.length) return all.map((p) => ({ p, text: '' }));
    const scored = await Promise.all(all.map(async (p) => {
      const text = (await verseText(p.book, p.chapter, p.verse)).toLowerCase();
      return { p, text, n: words.filter((w) => text.includes(w.slice(0, Math.max(4, w.length - 2)))).length };
    }));
    const hits = scored.filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
    return hits.length ? hits : scored;
  });
  const QUESTIONS = [t('What did you see?'), t('What were you afraid of?'), t('What do you wish you had done?'), t('What was Jesus like?')];
  function interview(q: string) {
    if (!who || !q.trim()) return;
    newConversation();
    openSiege(null);
    void ask(READING.siege.witness.replaceAll('{who}', () => who![0]).replace('{words}', () => q.trim()));
  }
</script>

{#if !who}
  <p class="intro">{t('Choose someone who was there. Siege, an AI, answers for them with only what the Bible records, and gives the verse each time.')}</p>
  <nav>{#each READING.witnesses as w (w[1])}<button class="row" onclick={() => ((who = w), (many = 12), (question = ''), scrollTo({ top: 0, behavior: 'instant' }))}><strong lang="en">{w[0]}</strong><span>{t('Speaks in {n} verses', { n: w[2] })}</span></button>{/each}</nav>
{:else}
  <button class="link" onclick={() => (who = null)}>{t('Choose someone else')}</button>
  <h2 lang="en">{who[0]}</h2>
  <form onsubmit={(e) => (e.preventDefault(), interview(question))}>
    <input class="search" bind:value={question} maxlength="300" placeholder={t('Your question')} aria-label={t('Your question')} />
    {#if siege.on}<button disabled={!question.trim() || siege.busy}>{t('Ask')}</button>{/if}
  </form>
  {#if siege.on}
    <div class="chips">{#each QUESTIONS as q (q)}{#if q !== QUESTIONS[3] || (who && who[1] > 570)}<button disabled={siege.busy} onclick={() => interview(q)}>{q}</button>{/if}{/each}</div>
  {/if}
  <h2>{t('In their own words')}</h2>
  {#await found then all}
    {#each all.slice(0, many) as { p } (`${p.book}.${p.chapter}.${p.verse}`)}
      <figure><blockquote lang="en">{#await verseText(p.book, p.chapter, p.verse) then x}{x}{/await}</blockquote><button class="link" onclick={() => go(p)}>{placeName(p, books)}</button></figure>
    {/each}
    {#if all.length > many}<button class="more" onclick={() => (many += 24)}>{t('Show more')}</button>{/if}
  {/await}
{/if}

<style>
  form { display: flex; gap: 10px; align-items: center; }
  form button { min-height: 54px; padding: 0 22px; border: 0; border-radius: 27px; background: var(--accent); color: var(--base); font: 600 1rem var(--ui-font); cursor: pointer; }
  form button:disabled { opacity: 0.45; }
  figure { margin: 0 0 16px; }
  blockquote { margin: 0; font: 1.12rem / 1.6 var(--reading-font); }
  figure .link { min-height: 40px; }
  .more { width: 100%; min-height: 52px; border: 1px solid var(--line); border-radius: 26px; background: none; color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; }
</style>
