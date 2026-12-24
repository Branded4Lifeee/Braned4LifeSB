<script lang="ts">
  import { t } from './i18n/index.svelte';
  // Highlight, bookmark, note and learn one verse. Every change is saved at
  // once; a note is saved a moment after typing stops, and on leaving.
  import { onDestroy } from 'svelte';
  import { getMark, saveMark, NO_MARK, learn, forget, isLearning, lists, createList, addItem, type Mark } from './user/store';
  import { aroundOf, aroundText } from './page/around.svelte';
  import { saving } from './user/status.svelte';

  let {
    book,
    chapter,
    verse,
    title,
    text,
    ref = '',
    onclose,
    onstudy,
    onask,
    onclip,
    onkeep,
    onxray,
  }: { book: number; chapter: number; verse: number; title: string; text: string; ref?: string; onclose: () => void; onstudy: () => void; onask?: () => void; onclip?: () => void; onxray?: () => void; onkeep?: (what: 'wall' | 'tap' | 'voices') => void } = $props();

  /** One of the hundred verses quoted by themselves: what stands around it can go along. */
  const around = $derived(ref ? aroundOf(ref) : null);
  let withContext = $state(false);
  const extra = $derived(around && withContext ? `\n\n${aroundText(around)}` : '');

  // Highlight colours as in the app (lib/study/mark_bar.dart).
  const HIGHLIGHT_NAMES = ['Yellow', 'Green', 'Blue', 'Pink'];

  let mark: Mark = $state({ ...NO_MARK });
  let learning = $state(false);
  let ready = $state(false);
  let noteOpen = $state(false);
  let copied = $state(false);
  let panel: 'list' | 'reflect' | null = $state(null);
  let myLists: { id: number; name: string; size: number }[] = $state([]);
  let newList = $state('');
  let added = $state('');
  const QUESTIONS = $derived([t('What does this say about God?'), t('What does it say about people?'), t('What will I do about it?')]);
  let answers = $state(['', '', '']);
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;
  let timer: ReturnType<typeof setTimeout> | null = null;

  $effect(() => {
    const at = [book, chapter, verse] as const;
    ready = false;
    flush();
    Promise.all([getMark(...at), isLearning(...at)]).then(([m, l]) => {
      mark = m;
      learning = l;
      noteOpen = !!m.note;
      ready = true;
    });
  });

  function store(next: Mark) {
    mark = next;
    void saving(saveMark(book, chapter, verse, $state.snapshot(next)));
  }

  function typed(note: string, folder = mark.folder) {
    mark = { ...mark, note, folder };
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, 300);
  }

  function flush() {
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
    void saving(saveMark(book, chapter, verse, $state.snapshot(mark)));
  }

  onDestroy(flush);

  async function toggleLearn() {
    learning = !learning;
    await saving(learning ? learn(book, chapter, verse) : forget(book, chapter, verse));
  }

  async function openLists() {
    panel = panel === 'list' ? null : 'list';
    added = '';
    if (panel) myLists = await lists();
  }

  async function addTo(id: number, name: string) {
    await saving(addItem(id, book, chapter, verse));
    added = name;
    myLists = await lists();
  }

  async function addToNew() {
    const name = newList.trim();
    if (!name) return;
    const id = await createList(name);
    newList = '';
    await addTo(id, name);
  }

  // Three questions, written into the verse's note under the date (the app's Reflect).
  function reflect() {
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const lines = QUESTIONS.map((q, i) => (answers[i].trim() ? `${q} ${answers[i].trim()}` : '')).filter(Boolean);
    if (lines.length) {
      const written = `Reflection, ${date}\n${lines.join('\n')}`;
      const kept = mark.note.trim();
      store({ ...mark, note: kept ? `${kept}\n\n${written}` : written });
      noteOpen = true;
    }
    answers = ['', '', ''];
    panel = null;
  }

  async function share() {
    try {
      await navigator.share({ text: `${text}\n— ${title}${extra}` });
    } catch {}
  }

  // The verse art studio, loaded only when it is first opened.
  let studio: typeof import('./art/ArtStudio.svelte').default | null = $state(null);
  let studioOpen = $state(false);
  let drawing = $state(false);
  async function picture() {
    drawing = true;
    try {
      studio ??= (await import('./art/ArtStudio.svelte')).default;
      studioOpen = true;
    } catch (e) {
      console.error('studio', e);
    }
    drawing = false;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${text}\n${title}${extra}`);
      copied = true;
      setTimeout(() => (copied = false), 1600);
    } catch {}
  }
</script>

<svelte:window onpagehide={flush} />
<svelte:document onvisibilitychange={() => document.hidden && flush()} />

<section class="bar" aria-label="Mark {title}">
  <header>
    <strong>{title}</strong>
    {#if ready}
      <div class="colours" role="group" aria-label={t('Highlight')}>
        {#each HIGHLIGHT_NAMES as name, i}
          <button
            class="dot h{i}"
            class:on={mark.highlight === i}
            aria-label="{name} highlight"
            aria-pressed={mark.highlight === i}
            onclick={() => store({ ...mark, highlight: mark.highlight === i ? null : i })}
          ></button>
        {/each}
      </div>
    {/if}
    <button class="close" onclick={() => { flush(); onclose(); }} aria-label={t('Close')}>×</button>
  </header>
  {#if ready}
    <div class="main">
      <button class="big" class:on={noteOpen} aria-expanded={noteOpen} onclick={() => (noteOpen = !noteOpen)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" /></svg>{t('Note')}
      </button>
      <button class="big" onclick={() => { flush(); onstudy(); }}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M2 5c3-1.5 7-1.5 10 1 3-2.5 7-2.5 10-1v14c-3-1.5-7-1.5-10 1-3-2.5-7-2.5-10-1z" /></svg>{t('Study')}
      </button>
      <button class="big" onclick={canShare ? share : copy}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3v13M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>{canShare ? t('Share') : copied ? t('Copied') : t('Copy')}
      </button>
      <button class="big" class:on={mark.bookmarked} aria-pressed={mark.bookmarked} onclick={() => store({ ...mark, bookmarked: !mark.bookmarked })}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>{t('Bookmark')}
      </button>
    </div>
    {#if around}<label class="with"><input type="checkbox" bind:checked={withContext} />{t('Include the context when I share it')}</label>{/if}
    <div class="row">
      {#if onask}<button class="tool" onclick={() => { flush(); onask(); }}>{t('Ask Siege')}</button>{/if}
      <button class="tool" class:on={learning} aria-pressed={learning} onclick={toggleLearn}>{t('Learn')}</button>
      <button class="tool" class:on={panel === 'list'} aria-expanded={panel === 'list'} onclick={openLists}>{t('List')}</button>
      <button class="tool" class:on={panel === 'reflect'} aria-expanded={panel === 'reflect'} onclick={() => (panel = panel === 'reflect' ? null : 'reflect')}>{t('Reflect')}</button>
      {#if canShare}<button class="tool" onclick={copy}>{copied ? t('Copied') : t('Copy')}</button>{/if}
      <button class="tool" disabled={drawing} onclick={picture}>{drawing ? t('Drawing…') : t('Verse art')}</button>
      {#if onxray}<button class="tool" onclick={() => { flush(); onxray(); }}>{t('Verse X-ray')}</button>{/if}
      {#if onclip}<button class="tool" onclick={() => { flush(); onclip(); }}>{t('Clip that')}</button>{/if}
      {#if onkeep}
        <button class="tool" onclick={() => { flush(); onkeep('wall'); }}>{t('Pin to wall')}</button>
        <button class="tool" onclick={() => { flush(); onkeep('voices'); }}>{t('Voices')}</button>
        <button class="tool" onclick={() => { flush(); onkeep('tap'); }}>{t('Tap card')}</button>
      {/if}
    </div>
    {#if panel === 'list'}
      <div class="panel">
        {#if added}<p class="done" role="status">Added to {added}.</p>{/if}
        {#each myLists as l (l.id)}
          <button class="pick" onclick={() => addTo(l.id, l.name)}>{l.name} <small>{l.size}</small></button>
        {/each}
        <form class="new" onsubmit={(e) => { e.preventDefault(); void addToNew(); }}>
          <input bind:value={newList} placeholder={t('New list')} aria-label={t('New list name')} />
          <button type="submit" disabled={!newList.trim()}>{t('Add')}</button>
        </form>
      </div>
    {:else if panel === 'reflect'}
      <div class="panel">
        {#each QUESTIONS as q, i}
          <label class="q">{q}<textarea rows="2" bind:value={answers[i]}></textarea></label>
        {/each}
        <div class="actions">
          <button onclick={() => (panel = null)}>{t('Cancel')}</button>
          <button class="primary" onclick={reflect}>{t('Add to my note')}</button>
        </div>
      </div>
    {/if}
    {#if noteOpen}
      <textarea
        placeholder={t('Write a note on this verse')}
        value={mark.note}
        oninput={(e) => typed(e.currentTarget.value)}
        onblur={flush}
        rows="3"
        aria-label="Note on {title}"
      ></textarea>
      <input
        class="folder"
        placeholder={t('Folder (optional)')}
        value={mark.folder}
        oninput={(e) => typed(mark.note, e.currentTarget.value)}
        onblur={flush}
        aria-label={t('Folder')}
      />
    {/if}
  {/if}
</section>

{#if studio && studioOpen}
  {@const Studio = studio}
  <Studio verse={text} reference={title} onclose={() => (studioOpen = false)} />
{/if}

<style>
  .with { display: flex; align-items: center; gap: 10px; min-height: 44px; margin-bottom: var(--space-2); font-size: 0.95rem; }
  .with input { width: 20px; height: 20px; accent-color: var(--accent); }
  .panel { display: grid; gap: var(--space-2); margin-top: var(--space-3); max-height: 40vh; overflow-y: auto; }
  .pick { display: flex; justify-content: space-between; align-items: center; min-height: 44px; padding: 0 var(--space-3); border-radius: 12px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; text-align: left; }
  .pick small { color: var(--muted); }
  .new { display: flex; gap: var(--space-2); }
  .new input { flex: 1; min-height: 44px; padding: 0 var(--space-3); border-radius: 12px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; }
  .new button, .actions button { min-height: 44px; padding: 0 var(--space-4); border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; }
  .actions { display: flex; justify-content: flex-end; gap: var(--space-2); }
  .actions .primary { background: var(--accent); border-color: var(--accent); color: var(--base); font-weight: 600; }
  .q { display: grid; gap: var(--space-1); font-size: 0.9rem; color: var(--muted); }
  .q textarea { font: inherit; color: var(--text); background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: var(--space-2) var(--space-3); resize: vertical; }
  .done { color: var(--accent); margin: 0; }
  .bar {
    position: fixed;
    left: 50%;
    bottom: max(var(--space-3), env(safe-area-inset-bottom));
    transform: translateX(-50%);
    width: min(680px, calc(100vw - 2 * var(--space-3)));
    z-index: 20;
    background: color-mix(in srgb, var(--raised) 92%, transparent);
    backdrop-filter: blur(18px) saturate(1.4);
    -webkit-backdrop-filter: blur(18px) saturate(1.4);
    border: 1px solid var(--line);
    border-radius: 20px;
    padding: var(--space-3) var(--space-4) var(--space-4);
    box-shadow: 0 24px 60px -20px rgb(0 0 0 / 0.6);
    animation: up var(--dur-calm) var(--ease-spring);
  }
  @keyframes up {
    from {
      transform: translate(-50%, 120%);
    }
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
  }
  header .colours {
    margin: 0 0 0 auto;
  }
  .main {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-2);
    margin: var(--space-2) 0 var(--space-3);
  }
  .big {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 64px;
    border: none;
    border-radius: 16px;
    background: color-mix(in srgb, var(--text) 7%, var(--surface));
    color: var(--text);
    font: inherit;
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
  }
  .big svg {
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .big.on {
    background: color-mix(in srgb, var(--accent) 18%, var(--surface));
    color: var(--accent);
  }
  .big.on svg {
    fill: color-mix(in srgb, var(--accent) 30%, transparent);
  }
  header strong {
    flex: 1;
    min-width: 0;
    font-family: var(--heading-font), serif;
  }
  .close {
    width: 44px;
    height: 44px;
    border: none;
    background: none;
    color: var(--muted);
    font-size: 1.6rem;
    cursor: pointer;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
  }
  .colours {
    display: flex;
    gap: var(--space-1);
    margin-right: var(--space-2);
  }
  .dot {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 2px solid transparent;
    cursor: pointer;
    background-clip: content-box;
    padding: 6px;
    transition: transform var(--dur-quick) var(--ease-spring);
  }
  .dot.on {
    border-color: var(--text);
    transform: scale(1.08);
  }
  .dot:active {
    transform: scale(0.88);
  }
  .h0 { background-color: rgb(255 214 0); }
  .h1 { background-color: rgb(102 187 106); }
  .h2 { background-color: rgb(66 165 245); }
  .h3 { background-color: rgb(236 64 122); }
  .tool {
    min-height: 40px;
    padding: 0 var(--space-3);
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    font-size: 0.9rem;
    cursor: pointer;
  }
  .tool.on {
    border-color: var(--accent);
    color: var(--accent);
  }
  textarea,
  .folder {
    width: 100%;
    margin-top: var(--space-3);
    border-radius: 12px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    font: 1rem/1.5 var(--reading-font);
    padding: var(--space-3);
    resize: vertical;
  }
  .folder {
    font-family: var(--ui-font);
    min-height: 44px;
    padding: 0 var(--space-3);
  }
  /* New look: a warm glass card with a gold rim, buttons that settle in one after another. */
  :global(html[data-look='new']) .bar {
    border-radius: var(--radius-lg);
    border-color: color-mix(in srgb, var(--accent) 22%, var(--line));
    background: color-mix(in srgb, var(--raised) 98%, transparent);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--accent) 18%, transparent),
      var(--elev-3);
    animation: rise var(--dur-2) var(--ease-out);
  }
  @keyframes rise {
    from {
      transform: translate(-50%, 24px);
      opacity: 0;
    }
  }
  :global(html[data-look='new']) header strong {
    font-family: var(--reading-font);
    font-weight: 400;
    font-size: 1.15rem;
  }
  :global(html[data-look='new']) .big {
    border-radius: 14px;
    background: color-mix(in srgb, var(--text) 5%, var(--surface));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--line) 70%, transparent);
    transition:
      transform var(--dur-1) var(--ease-out),
      background var(--dur-2) var(--ease-out),
      box-shadow var(--dur-2) var(--ease-out);
    animation: settle var(--dur-2) var(--ease-out) both;
  }
  :global(html[data-look='new']) .big:nth-child(2) { animation-delay: 30ms; }
  :global(html[data-look='new']) .big:nth-child(3) { animation-delay: 60ms; }
  :global(html[data-look='new']) .big:nth-child(4) { animation-delay: 90ms; }
  @keyframes settle {
    from {
      transform: translateY(6px);
      opacity: 0;
    }
  }
  @media (hover: hover) {
    :global(html[data-look='new']) .big:hover {
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 40%, transparent);
    }
  }
  :global(html[data-look='new']) .big:active {
    transform: scale(0.96);
  }
  :global(html[data-look='new']) .big.on {
    box-shadow:
      inset 0 0 0 1px color-mix(in srgb, var(--accent) 55%, transparent);
  }
  :global(html[data-look='new']) .dot.on {
    border-color: var(--accent);
  }
  :global(html[data-look='new']) .tool {
    background: transparent;
    border-color: color-mix(in srgb, var(--line) 90%, transparent);
    transition: border-color var(--dur-2), color var(--dur-2), background var(--dur-2);
  }
  @media (hover: hover) {
    :global(html[data-look='new']) .tool:hover {
      border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
    }
  }
  :global(html[data-look='new']) .tool.on {
    background: color-mix(in srgb, var(--accent) 12%, transparent);
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html[data-look='new']) .bar,
    :global(html[data-look='new']) .big {
      animation: none;
    }
  }
</style>
