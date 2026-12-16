<script lang="ts">
  // A person's profile (lib/study/person_profile.dart): who they were in a
  // line, the books they appear in lit on a strip of all sixty-six, the
  // passages to read, the family trees that name them, and the whole article.
  import { t } from '../i18n/index.svelte';
  import { at } from '../base';
  import { TYNDALE_CREDIT, type Article } from '../tyndale';
  import { profileOf, treesNaming, CANON, isNew } from '../profile';
  import { siege, openSiege, newConversation, ask } from '../siege/siege.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import TyndaleText from '../TyndaleText.svelte';

  let {
    article,
    books,
    go,
    back,
    openChart,
  }: { article: Article; books: Book[]; go: (p: Place) => void; back: () => void; openChart: (id: string) => void } = $props();

  type Tree = { id: string; title: string; rows: { n?: string; t?: string }[] };
  let trees: Tree[] = $state([]);
  fetch(at('data/charts.json'))
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((c: { trees: Tree[] }) => (trees = c.trees), () => {});

  const p = $derived(profileOf(article.body));
  const named = $derived(treesNaming(article.title, trees));
  const byId = $derived(new Map(books.map((b) => [b.id, b])));
  const lit = $derived(new Set(p.books));
  const first = $derived(p.moments[0] ?? null);
  const kicker = $derived(p.testaments === 'both' ? t('Both Testaments') : p.testaments === 'new' ? t('New Testament') : t('Old Testament'));

  const label = (m: { book: number; chapter: number; verse: number }) => {
    const b = byId.get(m.book);
    if (!b) return `${m.chapter}:${m.verse}`;
    return b.chapters === 1 ? `${b.name} ${m.verse}` : `${b.name} ${m.chapter}`;
  };
  const firstIn = (book: number) => p.moments.find((m) => m.book === book);

  // The numbers count up once, as the strip lights.
  let shownBooks = $state(0);
  let shownMoments = $state(0);
  $effect(() => {
    const [nb, nm] = [p.books.length, p.moments.length];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shownBooks = nb;
      shownMoments = nm;
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const k = Math.min(1, (now - start) / 1100);
      const e = 1 - Math.pow(1 - k, 3);
      shownBooks = Math.round(nb * e);
      shownMoments = Math.round(nm * e);
      if (k < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  });

  function askAbout() {
    newConversation();
    openSiege();
    void ask(t('Who was {name}, and what can we learn from their life?', { name: article.title }));
  }
</script>

<div class="pg person">
  <button class="back" onclick={back}>‹ {t('Themes and people')}</button>
  <header>
    <span class="mono" aria-hidden="true">{article.title.charAt(0)}</span>
    <p class="kicker">{t('Person')} · {kicker}</p>
    <h1>{article.title}</h1>
    {#if p.who}<p class="who">{p.who}</p>{/if}
  </header>

  <div class="stats">
    <div><strong>{shownBooks}</strong><span>{p.books.length === 1 ? t('book') : t('books')}</span></div>
    <div><strong>{shownMoments}</strong><span>{p.moments.length === 1 ? t('passage to read') : t('passages to read')}</span></div>
  </div>

  <div class="strip" role="group" aria-label={t('Where they appear in the Bible')}>
    {#each CANON as b, i (b)}
      {@const on = lit.has(b)}
      {#if on}
        <button
          class="tick on"
          class:nt={isNew(b)}
          style="--i:{i}"
          aria-label={byId.get(b)?.name ?? ''}
          title={byId.get(b)?.name ?? ''}
          onclick={() => {
            const m = firstIn(b);
            if (m) go({ book: m.book, chapter: m.chapter, verse: m.verse });
          }}
        ></button>
      {:else}
        <span class="tick" class:nt={isNew(b)} aria-hidden="true"></span>
      {/if}
    {/each}
  </div>
  <p class="ends"><span>{byId.get(1)?.name ?? ''}</span><span>{byId.get(55)?.name ?? ''}</span><span>{byId.get(81)?.name ?? ''}</span></p>

  <div class="actions">
    {#if first}
      <button class="primary" onclick={() => go({ book: first.book, chapter: first.chapter, verse: first.verse })}>{t('Read where they first appear')}</button>
    {/if}
    {#if siege.on}<button class="soft" onclick={askAbout}>{t('Ask Siege about {name}', { name: article.title })}</button>{/if}
  </div>

  {#if p.moments.length}
    <h2>{t('Their story, passage by passage')}</h2>
    <div class="moments">
      {#each p.moments as m, i (`${m.book}.${m.chapter}`)}
        <button style="--d:{Math.min(i, 24)}" onclick={() => go({ book: m.book, chapter: m.chapter, verse: m.verse })}>{label(m)}</button>
      {/each}
    </div>
  {/if}

  {#if named.length}
    <h2>{t('In the family trees')}</h2>
    {#each named as { tree, note } (tree.id)}
      <button class="row" onclick={() => openChart(tree.id)}><strong>{tree.title}</strong><span>{note || t('Named in this family tree')}</span></button>
    {/each}
  {/if}

  <h2>{t('About {name}', { name: article.title })}</h2>
  <TyndaleText body={article.body} {go} level={3} />
  <p class="credit">{TYNDALE_CREDIT}</p>
</div>

<style>
  .person { max-width: 760px; margin: 0 auto; }
  header { position: relative; padding: var(--space-6) 0 var(--space-4); isolation: isolate; }
  .mono {
    position: absolute; right: -0.05em; top: -0.18em; z-index: -1;
    font-family: var(--heading-font, var(--reading-font)); font-weight: 700; line-height: 1;
    font-size: clamp(11rem, 42vw, 19rem);
    background: linear-gradient(160deg, var(--accent), transparent 75%);
    -webkit-background-clip: text; background-clip: text; color: transparent;
    opacity: 0.32; pointer-events: none;
    animation: monoIn 1200ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .kicker { margin: 0; font-family: var(--ui-font); font-size: 0.76rem; letter-spacing: 0.2em; text-transform: uppercase; color: var(--accent); }
  h1 { margin: var(--space-2) 0 var(--space-3); font-family: var(--heading-font, var(--reading-font)); font-size: clamp(2.8rem, 12vw, 4.6rem); line-height: 0.98; letter-spacing: -0.01em; animation: rise 800ms cubic-bezier(0.22, 1, 0.36, 1) 80ms both; }
  .who { margin: 0; max-width: 34ch; font-family: var(--reading-font); font-size: 1.2rem; line-height: 1.5; color: color-mix(in srgb, var(--text) 82%, transparent); animation: rise 800ms cubic-bezier(0.22, 1, 0.36, 1) 180ms both; }
  .stats { display: flex; gap: var(--space-6); margin: var(--space-4) 0 var(--space-3); }
  .stats div { display: grid; }
  .stats strong { font-family: var(--heading-font, var(--reading-font)); font-size: 2.6rem; line-height: 1; color: var(--accent); font-variant-numeric: tabular-nums; }
  .stats span { font-family: var(--ui-font); font-size: 0.82rem; color: var(--muted); }
  .strip { display: grid; grid-template-columns: repeat(39, 1fr) 10px repeat(27, 1fr); gap: 2px; align-items: end; height: 46px; }
  .tick { display: block; height: 30%; border-radius: 2px; background: color-mix(in srgb, var(--line) 70%, transparent); padding: 0; border: 0; min-width: 0; }
  .tick.on {
    height: 100%; cursor: pointer;
    background: linear-gradient(to top, var(--accent), color-mix(in srgb, var(--accent) 40%, #fff 0%));
    box-shadow: 0 0 10px color-mix(in srgb, var(--accent) 70%, transparent);
    transform-origin: bottom;
    animation: light 600ms cubic-bezier(0.22, 1, 0.36, 1) both;
    animation-delay: calc(var(--i) * 14ms + 200ms);
  }
  .tick.on:hover, .tick.on:focus-visible { filter: brightness(1.3); }
  .tick:nth-child(40) { grid-column-start: 41; }
  .tick.nt:not(.on) { background: color-mix(in srgb, var(--line) 95%, transparent); }
  .ends { display: grid; grid-template-columns: 39fr 10px 27fr 0; }
  .ends span { grid-row: 1; white-space: nowrap; }
  .ends span:nth-child(2) { grid-column-start: 3; }
  .ends span:nth-child(3) { grid-column-start: 3; justify-self: end; }
  .ends { margin: 6px 0 0; font-family: var(--ui-font); font-size: 0.72rem; color: var(--muted); }
  .actions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-5) 0 var(--space-2); }
  .actions button { min-height: 48px; padding: 0 20px; border-radius: 999px; font: inherit; font-weight: 600; cursor: pointer; transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), filter 160ms; }
  .actions button:active { transform: scale(0.97); }
  .actions .primary { border: 0; color: #1a0f05; background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 85%, #fff), var(--accent)); box-shadow: 0 8px 28px -8px color-mix(in srgb, var(--accent) 80%, transparent); }
  .actions .primary:hover { filter: brightness(1.08); }
  .actions .soft { border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); background: transparent; color: var(--text); }
  .moments { display: flex; flex-wrap: wrap; gap: 8px; }
  .moments button {
    min-height: 40px; padding: 8px 14px; border-radius: 999px; font: inherit; font-size: 0.92rem; cursor: pointer;
    border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
    background: color-mix(in srgb, var(--accent) 10%, transparent); color: var(--text);
    animation: rise 500ms cubic-bezier(0.22, 1, 0.36, 1) both; animation-delay: calc(var(--d) * 28ms + 300ms);
    transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), border-color 160ms;
  }
  .moments button:hover { border-color: var(--accent); }
  .moments button:active { transform: scale(0.96); }
  .credit { color: var(--muted); font-size: 0.82rem; margin: var(--space-5) 0 var(--space-6); }
  @keyframes monoIn { from { opacity: 0; transform: translateY(30px) scale(0.92); } }
  @keyframes rise { from { opacity: 0; transform: translateY(16px); } }
  @keyframes light { from { transform: scaleY(0.2); opacity: 0.3; } }
  @media (prefers-reduced-motion: reduce) { .mono, h1, .who, .tick.on, .moments button { animation: none; } }
</style>
