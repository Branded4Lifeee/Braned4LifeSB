<script lang="ts">
  import { t } from './i18n/index.svelte';
  // Sermon notes someone shared by link: read with every verse written out,
  // kept as your own notes, or put on a screen.
  import type { Book } from './data';
  import type { Place } from './settings.svelte';
  import { placeName } from './refs';
  import { findRefs, versesOf, paragraphs, noteBlock, length, newId, saveSermon, sermonSlides, type Found, type Slide } from './sermons';
  import { saving } from './user/status.svelte';
  import OpenInApp from './OpenInApp.svelte';

  let { id, title, body, books, go, openSermon }: { id: string; title: string; body: { date: string; text: string }; books: Book[]; go: (p: Place) => void; openSermon: (id: string) => void } = $props();

  type Para = { text: string; refs: { f: Found; label: string; verses: { n: string; text: string }[] }[] };
  let paras: Para[] = $state([]);
  const size = $derived(length(body.text));
  const when = $derived.by(() => {
    const d = new Date(`${body.date}T12:00:00`);
    return Number.isNaN(d.getTime()) ? body.date : d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  });

  $effect(() => {
    const text = body.text;
    void (async () => {
      const out: Para[] = [];
      for (const p of paragraphs(text)) {
        const refs: Para['refs'] = [];
        const seen = new Set<string>();
        for (const f of findRefs(p, books)) {
          const k = `${f.book}.${f.chapter}.${f.first}.${f.last}`;
          if (seen.has(k)) continue;
          seen.add(k);
          refs.push({ f, label: placeName({ book: f.book, chapter: f.chapter, verse: f.first || undefined }, books) + (f.last > f.first ? `–${f.last}` : ''), verses: await versesOf(f) });
        }
        out.push({ text: p, refs });
      }
      paras = out;
    })();
  });

  let kept = $state('');
  async function keep() {
    const mine = { id: newId(), title, date: body.date, text: body.text, at: Date.now() };
    await saving(saveSermon(mine));
    kept = mine.id;
  }
  let slides: Slide[] | null = $state(null);
  async function present() {
    slides = await sermonSlides({ title, text: body.text }, books, (book, chapter, verse) => placeName({ book, chapter, verse: verse || undefined }, books));
  }
  const place = (f: Found): Place => ({ book: f.book, chapter: f.chapter, verse: f.first || undefined });
</script>

<article class="sermon">
  <header>
    <p class="kicker">{t('Sermon notes')}</p>
    <h1>{title}</h1>
    <p class="meta">{when}{when ? ' · ' : ''}{t('about {n} min to preach', { n: size.minutes })}</p>
    <div class="actions">
      {#if kept}
        <button class="go" onclick={() => openSermon(kept)}>✓ {t('Open in your sermon notes')}</button>
      {:else}
        <button class="go" onclick={keep}>{t('Save to my sermon notes')}</button>
      {/if}
      <button class="soft" onclick={present}>▶ {t('Present on a screen')}</button>
    </div>
  </header>
  {#each paras as p, i}
    {@const nb = noteBlock(p.text)}
    <p class="note {nb.kind}" style="--i:{Math.min(i, 8)}">{#each nb.parts as part}{#if part.b}<strong>{part.s}</strong>{:else}{part.s}{/if}{/each}</p>
    {#each p.refs as r}
      <blockquote>
        <strong>{r.label}</strong>
        {#each r.verses as v}<p><sup>{v.n}</sup> {v.text}</p>{/each}
        <button class="link" onclick={() => go(place(r.f))}>{t('Open in the reader')}</button>
      </blockquote>
    {/each}
  {/each}
  <p class="quiet small">{t('Saving keeps your own copy on this device. Nothing about you is sent to the person who shared it.')}</p>
  <OpenInApp path={`/s/${id}`} />
</article>

{#if slides}
  {#await import('./Presenter.svelte') then { default: Presenter }}<Presenter {books} {slides} close={() => (slides = null)} />{/await}
{/if}

<style>
  .sermon { max-width: 720px; margin: 0 auto; }
  header { position: relative; margin: 0 calc(-1 * var(--space-5)) var(--space-5); padding: var(--space-6) var(--space-5) var(--space-5); border-bottom: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line)); background: radial-gradient(90% 120% at 10% 0%, rgba(255, 140, 50, 0.22), transparent 60%); }
  .kicker { margin: 0; font-family: var(--ui-font); font-size: 0.78rem; letter-spacing: 0.22em; text-transform: uppercase; color: var(--accent); }
  h1 { margin: var(--space-2) 0; font-family: var(--heading-font, var(--reading-font)); font-size: clamp(2.3rem, 9vw, 3.6rem); line-height: 1.05; letter-spacing: -0.01em; animation: up 700ms cubic-bezier(0.23, 1, 0.32, 1) both; }
  .meta { margin: 0; color: var(--muted); font-family: var(--ui-font); font-size: 0.9rem; }
  .actions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-4); }
  .go, .soft { min-height: 48px; padding: 0 var(--space-5); border-radius: 999px; font: inherit; font-weight: 600; cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .go { border: none; background: var(--accent); color: var(--base); box-shadow: 0 14px 40px -18px color-mix(in srgb, var(--accent) 80%, transparent); }
  .soft { border: 1px solid var(--line); background: none; color: var(--text); }
  .go:active, .soft:active { transform: scale(0.97); }
  .note { font-family: var(--reading-font); font-size: 1.15rem; line-height: 1.65; white-space: pre-wrap; margin: var(--space-4) 0 var(--space-2); animation: up 600ms cubic-bezier(0.23, 1, 0.32, 1) both; animation-delay: calc(120ms + var(--i) * 50ms); }
  .note.h { font-family: var(--heading-font, var(--reading-font)); font-size: 1.7rem; color: var(--accent); margin-top: var(--space-6); }
  .note.li { padding-left: 1.2em; position: relative; margin-top: var(--space-2); }
  .note.li::before { content: ''; position: absolute; left: 0.2em; top: 0.8em; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
  .note.quote { padding-left: var(--space-3); border-left: 3px solid color-mix(in srgb, var(--accent) 60%, transparent); font-style: italic; }
  blockquote { margin: 0 0 var(--space-3); padding: var(--space-3) var(--space-4); border-left: 3px solid var(--accent); background: color-mix(in srgb, var(--surface) 80%, transparent); border-radius: 0 16px 16px 0; }
  blockquote p { margin: var(--space-1) 0; font-family: var(--reading-font); }
  blockquote sup { color: var(--accent); font-size: 0.7rem; }
  .small { font-size: 0.88rem; margin-top: var(--space-6); }
  @keyframes up { from { opacity: 0; transform: translateY(16px); } }
  @media (prefers-reduced-motion: reduce) { h1, .note { animation: none; } }
</style>
