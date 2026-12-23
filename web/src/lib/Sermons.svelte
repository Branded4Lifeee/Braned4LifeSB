<script lang="ts">
  import { t as tr } from './i18n/index.svelte';
  // Sermon notes: typed on this device, with every typed verse opened out under its paragraph.
  import { untrack } from 'svelte';
  import type { Book } from './data';
  import type { Place } from './settings.svelte';
  import { placeName } from './refs';
  import { saving } from './user/status.svelte';
  import { getValue, setValue } from './user/store';
  import { makeShare, updateShare, canEdit } from './shares';
  import { sermons as loadAll, saveSermon, deleteSermon, newId, findRefs, versesOf, paragraphs, sermonSlides, prayFor, outline, length, noteBlock, type Sermon, type Found, type Slide } from './sermons';

  let { books, go, opened = null, onopen }: { books: Book[]; go: (p: Place) => void; opened?: string | null; onopen: (k: string | null) => void } = $props();

  let all: Sermon[] = $state([]);
  let current: Sermon | null = $state(null);
  let mode: 'write' | 'read' = $state('write');
  let state_ = $state('');
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cur = () => current as Sermon | null;

  async function refresh() {
    all = await loadAll();
  }
  $effect(() => {
    const k = opened;
    untrack(() => {
      mode = 'write';
      state_ = '';
      if (!k) {
        current = null;
        void refresh();
      } else if (k === 'new') {
        current = { id: newId(), title: '', date: new Date().toISOString().slice(0, 10), text: '', at: 0 };
      } else {
        void loadAll().then((l) => (current = l.find((s) => s.id === k) ?? null));
      }
    });
  });

  function changed() {
    state_ = tr('Saving…');
    clearTimeout(timer);
    timer = setTimeout(save, 600);
  }
  async function save() {
    const s = cur();
    if (!s || (!s.title.trim() && !s.text.trim())) return;
    await saving(saveSermon({ ...s, title: s.title.trim() || 'Untitled' }));
    state_ = tr('Saved on this device');
  }
  async function leave() {
    clearTimeout(timer);
    await save();
    onopen(null);
  }
  async function remove() {
    const s = cur();
    if (!s || !confirm(s.title ? tr('Delete “{title}”?', { title: s.title }) : tr('Delete these notes?'))) return;
    clearTimeout(timer);
    await saving(deleteSermon(s.id));
    onopen(null);
  }

  // Reading: paragraphs, each followed by the verses typed in it.
  type Para = { text: string; refs: { f: Found; label: string; verses: { n: string; text: string }[] }[] };
  let paras: Para[] = $state([]);
  async function build() {
    const s = cur();
    if (!s) return;
    const out: Para[] = [];
    for (const text of paragraphs(s.text)) {
      const refs = [];
      const seen = new Set<string>();
      for (const f of findRefs(text, books)) {
        const k = `${f.book}.${f.chapter}.${f.first}.${f.last}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const label = placeName({ book: f.book, chapter: f.chapter, verse: f.first || undefined }, books) + (f.last > f.first ? `–${f.last}` : '');
        refs.push({ f, label, verses: await versesOf(f) });
      }
      out.push({ text, refs });
    }
    paras = out;
  }
  $effect(() => {
    if (mode === 'read') void build();
  });
  const place = (f: Found): Place => ({ book: f.book, chapter: f.chapter, verse: f.first || undefined });

  // Sermon mode: the notes on a TV or projector, a point and then its verses.
  let slides: Slide[] | null = $state(null);
  async function present() {
    const s = cur();
    if (!s) return;
    clearTimeout(timer);
    void save();
    slides = await sermonSlides(s, books, (book, chapter, verse) => placeName({ book, chapter, verse: verse || undefined }, books));
  }
  // A line of the notes into the prayer journal.
  let prayed: Set<string> = $state(new Set());
  async function pray(text: string) {
    const s = cur();
    if (!s || prayed.has(text)) return;
    await saving(prayFor(text, tr('From sermon notes: {title}, {date}', { title: s.title || tr('Untitled'), date: s.date })));
    prayed = new Set([...prayed, text]);
  }

  // The editor: a toolbar that writes the simple marks the notes use
  // (# heading, **bold**, - list, > quote), an outline, and a focus mode.
  let area: HTMLTextAreaElement | undefined = $state();
  let focus = $state(false);
  let verseAsk: string | null = $state(null);
  let verseInput: HTMLInputElement | undefined = $state();
  const heads = $derived(current ? outline((current as Sermon).text) : []);
  const size = $derived(current ? length((current as Sermon).text) : { words: 0, minutes: 0 });

  function edit(fn: (text: string, start: number, end: number) => { text: string; start: number; end: number }) {
    const s = cur();
    if (!s || !area) return;
    const r = fn(s.text, area.selectionStart, area.selectionEnd);
    s.text = r.text;
    changed();
    requestAnimationFrame(() => {
      area?.focus();
      area?.setSelectionRange(r.start, r.end);
    });
  }
  /** Puts [mark] at the start of each line in the selection, or takes it off if every line has it. */
  function lineMark(mark: string) {
    edit((text, start, end) => {
      const from = text.lastIndexOf('\n', start - 1) + 1;
      const toNl = text.indexOf('\n', end);
      const to = toNl < 0 ? text.length : toNl;
      const lines = text.slice(from, to).split('\n');
      const strip = (l: string) => l.replace(/^(#{1,3}|-|>)\s+/, '');
      const all = lines.every((l) => l.startsWith(mark));
      const next = lines.map((l) => (all ? strip(l) : mark + strip(l))).join('\n');
      return { text: text.slice(0, from) + next + text.slice(to), start: from, end: from + next.length };
    });
  }
  function bold() {
    edit((text, start, end) => {
      const sel = text.slice(start, end);
      if (sel.startsWith('**') && sel.endsWith('**') && sel.length >= 4) return { text: text.slice(0, start) + sel.slice(2, -2) + text.slice(end), start, end: end - 4 };
      const put = `**${sel || tr('bold')}**`;
      return { text: text.slice(0, start) + put + text.slice(end), start: start + 2, end: start + put.length - 2 };
    });
  }
  function askVerse() {
    verseAsk = '';
    requestAnimationFrame(() => verseInput?.focus());
  }
  const verseOk = $derived(!!verseAsk && findRefs(verseAsk, books).length > 0);
  function putVerse(e: Event) {
    e.preventDefault();
    const ref = (verseAsk ?? '').trim();
    if (!ref || !verseOk) return;
    verseAsk = null;
    edit((text, start, end) => {
      const before = start > 0 && !/\s$/.test(text.slice(0, start)) ? ' ' : '';
      const put = before + ref + ' ';
      return { text: text.slice(0, start) + put + text.slice(end), start: start + put.length, end: start + put.length };
    });
  }
  function jump(at: number) {
    if (!area) return;
    area.focus();
    area.setSelectionRange(at, at);
    const lineHeight = parseFloat(getComputedStyle(area).lineHeight) || 24;
    const lines = (cur()?.text ?? '').slice(0, at).split('\n').length - 1;
    area.scrollTop = Math.max(0, lines * lineHeight - 40);
  }
  function keys(e: KeyboardEvent) {
    if (!(e.metaKey || e.ctrlKey)) {
      if (e.key === 'Escape' && focus) focus = false;
      return;
    }
    if (e.key === 'b') { e.preventDefault(); bold(); }
    else if (e.key === 'k') { e.preventDefault(); askVerse(); }
  }

  // Sharing by link: the notes go up under a /s/ link anyone can open; sharing
  // again updates the same link.
  let link = $state('');
  let linking = $state(false);
  let linkProblem = $state('');
  let linkCopied = $state(false);
  async function shareLink() {
    const s = cur();
    if (!s || !s.text.trim()) return;
    clearTimeout(timer);
    await save();
    linking = true;
    linkProblem = '';
    try {
      const made = (await getValue<Record<string, string>>('sermonShares')) ?? {};
      const title = s.title.trim() || tr('Untitled');
      const body = { date: s.date, text: s.text };
      const have = made[s.id];
      if (have && (await canEdit(have))) {
        await updateShare(have, 'sermon', title, body);
        link = `${location.origin}/s/${have}`;
      } else {
        const m = await makeShare('sermon', title, body);
        await setValue('sermonShares', { ...made, [s.id]: m.id });
        link = m.url;
      }
    } catch (e) {
      linkProblem = e instanceof Error ? tr(e.message) : tr('Could not make the link. Check the connection and try again.');
    }
    linking = false;
  }
  async function sendLink() {
    const s = cur();
    if (navigator.share) await navigator.share({ title: s?.title, url: link }).catch(() => {});
    else {
      await navigator.clipboard?.writeText(link);
      linkCopied = true;
      setTimeout(() => (linkCopied = false), 1800);
    }
  }

  async function share() {
    const s = cur();
    if (!s) return;
    const text = `${s.title}\n${s.date}\n\n${s.text}`;
    if (navigator.share) await navigator.share({ title: s.title, text }).catch(() => {});
    else await navigator.clipboard?.writeText(text);
  }
</script>

<div class="pg">
  {#if current}
    <button class="back" onclick={leave}>‹ {tr('Sermon notes')}</button>
    <div class="chips" role="group" aria-label={tr('View')}>
      <button aria-pressed={mode === 'write'} onclick={() => (mode = 'write')}>{tr('Write')}</button>
      <button aria-pressed={mode === 'read'} onclick={() => { clearTimeout(timer); void save(); mode = 'read'; }}>{tr('Read with verses')}</button>
      <button onclick={present}>▶ {tr('Present on a screen')}</button>
    </div>
    {#if mode === 'write'}
      <label class="lab" for="st">{tr('Title')}</label>
      <input id="st" class="search" bind:value={current.title} oninput={changed} placeholder={tr('Sermon or study title')} />
      <label class="lab" for="sd">{tr('Date')}</label>
      <input id="sd" class="search" type="date" bind:value={current.date} oninput={changed} />
      <label class="lab" for="sn">{tr('Notes')}</label>
      {#if heads.length}
        <nav class="outline" aria-label={tr('Outline')}>
          {#each heads as h}<button class="l{h.level}" onclick={() => jump(h.at)}>{h.title}</button>{/each}
        </nav>
      {/if}
      <div class="editor" class:focus>
        <div class="tools" role="toolbar" aria-label={tr('Formatting')}>
          <button onclick={() => lineMark('## ')} title={tr('Heading')} aria-label={tr('Heading')}><b>H</b></button>
          <button onclick={bold} title={tr('Bold')} aria-label={tr('Bold')}><b>B</b></button>
          <button onclick={() => lineMark('- ')} title={tr('List')} aria-label={tr('List')}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1.3" /><circle cx="4.5" cy="12" r="1.3" /><circle cx="4.5" cy="18" r="1.3" /></svg></button>
          <button onclick={() => lineMark('> ')} title={tr('Quote')} aria-label={tr('Quote')}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 7v10M10 9h9M10 15h6" /></svg></button>
          <button class="verse" onclick={askVerse}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z" /><path d="M12 7v6M9 10h6" /></svg>{tr('Verse')}</button>
          <span class="grow"></span>
          <button onclick={() => (focus = !focus)} aria-pressed={focus} title={focus ? tr('Leave focus') : tr('Focus')} aria-label={focus ? tr('Leave focus') : tr('Focus')}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">{#if focus}<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />{:else}<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />{/if}</svg>
          </button>
        </div>
        {#if verseAsk !== null}
          <form class="ask" onsubmit={putVerse}>
            <input bind:this={verseInput} bind:value={verseAsk} placeholder={tr('Such as John 3:16 or Rom 8:28-30')} aria-label={tr('Verse to add')} onkeydown={(e) => e.key === 'Escape' && (verseAsk = null)} />
            <button disabled={!verseOk}>{tr('Add')}</button>
            <button type="button" onclick={() => (verseAsk = null)}>{tr('Cancel')}</button>
          </form>
        {/if}
        <textarea id="sn" bind:this={area} bind:value={current.text} oninput={changed} onkeydown={keys} rows="16" placeholder={tr('Type your notes. Type a verse such as John 3:16 or Rom 8:28-30 and it opens out in Read with verses.')}></textarea>
        <p class="meta" aria-live="polite"><span>{size.words === 1 ? tr('1 word') : tr('{n} words', { n: size.words })} · {tr('about {n} min to preach', { n: size.minutes })}</span><span>{state_}</span></p>
      </div>
      {#if link || linkProblem}
        <div class="linked" role="status">
          {#if link}
            <span class="url">{link.replace(/^https?:\/\//, '')}</span>
            <button class="go" onclick={sendLink}>{linkCopied ? tr('Copied') : tr('Send the link')}</button>
            <small>{tr('Anyone with the link can read these notes with the verses written out. Share again after changes to update it.')}</small>
          {:else}
            <small>{linkProblem}</small>
          {/if}
        </div>
      {/if}
      <div class="chips">
        <button class="on" onclick={shareLink} disabled={linking || !current.text.trim()}>{linking ? tr('Making the link…') : tr('Share as a link')}</button>
        <button onclick={share}>{tr('Copy the text')}</button>
        <button onclick={remove}>{tr('Delete')}</button>
      </div>
    {:else}
      <h1>{current.title}</h1>
      <p class="quiet">{current.date}</p>
      {#each paras as p}
        {@const nb = noteBlock(p.text)}
        <p class="note {nb.kind}">{#each nb.parts as part}{#if part.b}<strong>{part.s}</strong>{:else}{part.s}{/if}{/each}</p>
        <button class="link pray" disabled={prayed.has(p.text)} onclick={() => pray(p.text)}>{prayed.has(p.text) ? `✓ ${tr('In your prayer journal')}` : tr('Pray for this')}</button>
        {#each p.refs as r}
          <blockquote>
            <strong>{r.label}</strong>
            {#each r.verses as v}<p><sup>{v.n}</sup> {v.text}</p>{/each}
            {#if !r.verses.length}<p class="quiet">{tr('The text could not be loaded.')}</p>{/if}
            <button class="link" onclick={() => go(place(r.f))}>{tr('Open in the reader')}</button>
          </blockquote>
        {/each}
      {/each}
    {/if}
  {:else if opened && opened !== 'new'}
    <button class="back" onclick={() => onopen(null)}>‹ {tr('Sermon notes')}</button>
    <p class="quiet">{tr('These notes could not be found.')}</p>
  {:else}
    <h1>{tr('Sermon notes')}</h1>
    <p class="intro">{tr('Notes for a sermon, a Bible study or a class. Type a verse, such as John 3:16, and it opens out under its paragraph. They are saved on this device, in your account when you are signed in, and in your backup.')}</p>
    <button class="chips-new" onclick={() => onopen('new')}>＋ {tr('New notes')}</button>
    {#each all as s, i (s.id)}
      <button class="row" style="--i: {i}" onclick={() => onopen(s.id)}><strong>{s.title}</strong><span>{s.date}{s.text ? ` · ${s.text.slice(0, 70).replace(/\s+/g, ' ')}` : ''}</span></button>
    {/each}
    {#if !all.length}<p class="quiet">{tr('Nothing here yet.')}</p>{/if}
  {/if}
</div>

{#if slides}
  {#await import('./Presenter.svelte') then { default: Presenter }}<Presenter {books} {slides} close={() => (slides = null)} />{/await}
{/if}

<style>
  .lab { display: block; margin-top: var(--space-3); font-weight: 600; color: var(--accent); }
  textarea { width: 100%; padding: var(--space-3); border-radius: var(--radius); border: 1px solid var(--line); background: var(--surface); color: var(--text); font-family: var(--reading-font); font-size: 1.05rem; line-height: 1.55; resize: vertical; }
  .small { font-size: 0.85rem; min-height: 1.2em; }
  .linked { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: var(--space-2) var(--space-3); margin: var(--space-3) 0; padding: var(--space-3) var(--space-4); border-radius: 18px; border: 1px solid color-mix(in srgb, var(--accent) 50%, transparent); background: radial-gradient(120% 160% at 0% 0%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 60%), var(--surface); animation: askIn 260ms cubic-bezier(0.23, 1, 0.32, 1); }
  .linked .url { font-family: var(--ui-font); font-weight: 600; color: var(--accent); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .linked .go { min-height: 44px; padding: 0 var(--space-4); border-radius: 999px; border: none; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; }
  .linked small { grid-column: 1 / -1; color: var(--muted); }
  .editor { position: relative; border-radius: calc(var(--radius) + 4px); border: 1px solid var(--line); background: var(--surface); overflow: hidden; transition: border-color 160ms; }
  .editor:focus-within { border-color: color-mix(in srgb, var(--accent) 70%, transparent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 12%, transparent); }
  .editor textarea { display: block; border: none; border-radius: 0; background: none; padding: var(--space-4); min-height: 50vh; }
  .editor textarea:focus { outline: none; }
  .tools { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; gap: 2px; padding: 6px; border-bottom: 1px solid color-mix(in srgb, var(--line) 70%, transparent); background: color-mix(in srgb, var(--surface) 92%, var(--accent)); }
  .tools button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-width: 44px; min-height: 44px; padding: 0 10px; border-radius: 12px; border: none; background: none; color: var(--text); font: inherit; font-size: 1rem; cursor: pointer; transition: background-color 140ms, transform 140ms cubic-bezier(0.23, 1, 0.32, 1); }
  .tools button:hover { background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .tools button:active { transform: scale(0.94); }
  .tools button[aria-pressed='true'] { color: var(--accent); }
  .tools svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .tools svg circle { fill: currentColor; stroke: none; }
  .tools .verse { color: var(--accent); font-family: var(--ui-font); font-size: 0.9rem; font-weight: 600; border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); }
  .tools .grow { flex: 1; }
  .ask { display: flex; gap: var(--space-2); padding: var(--space-2); border-bottom: 1px solid color-mix(in srgb, var(--line) 70%, transparent); animation: askIn 220ms cubic-bezier(0.23, 1, 0.32, 1); }
  .ask input { flex: 1; min-height: 44px; padding: 0 var(--space-3); border-radius: 12px; border: 1px solid var(--line); background: var(--base, transparent); color: var(--text); font: inherit; font-size: 16px; }
  .ask button { min-height: 44px; padding: 0 var(--space-3); border-radius: 12px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; }
  .ask button:first-of-type { background: var(--accent); border-color: var(--accent); color: var(--base); font-weight: 600; }
  .ask button:disabled { opacity: 0.45; }
  @keyframes askIn { from { opacity: 0; transform: translateY(-6px); } }
  .meta { display: flex; justify-content: space-between; gap: var(--space-2); margin: 0; padding: var(--space-2) var(--space-4); border-top: 1px solid color-mix(in srgb, var(--line) 60%, transparent); color: var(--muted); font-family: var(--ui-font); font-size: 0.82rem; }
  .outline { display: flex; gap: 6px; overflow-x: auto; padding: 2px 0 var(--space-2); scrollbar-width: none; }
  .outline button { flex: none; min-height: 36px; padding: 0 12px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--line)); background: none; color: var(--text); font: inherit; font-size: 0.85rem; cursor: pointer; }
  .outline .l1 { color: var(--accent); font-weight: 600; }
  .outline .l3 { color: var(--muted); }
  .editor.focus { position: fixed; inset: 0; z-index: 75; border: none; border-radius: 0; background: #0b0806; display: flex; flex-direction: column; animation: focusIn 320ms cubic-bezier(0.23, 1, 0.32, 1); }
  .editor.focus .tools { padding-top: max(6px, env(safe-area-inset-top)); background: #120d09; }
  .editor.focus textarea { flex: 1; max-width: 720px; width: 100%; margin: 0 auto; padding: var(--space-6) var(--space-5); font-size: 1.2rem; line-height: 1.75; color: #f3e9d8; resize: none; }
  .editor.focus .meta { padding-bottom: max(var(--space-2), env(safe-area-inset-bottom)); }
  @keyframes focusIn { from { opacity: 0; transform: scale(0.985); } }
  .note.h { font-family: var(--heading-font, var(--reading-font)); font-size: 1.5rem; color: var(--accent); margin-top: var(--space-5); }
  .note.li { padding-left: 1.2em; position: relative; margin-top: var(--space-2); }
  .note.li::before { content: ''; position: absolute; left: 0.2em; top: 0.75em; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); }
  .note.quote { padding-left: var(--space-3); border-left: 3px solid color-mix(in srgb, var(--accent) 60%, transparent); font-style: italic; }
  @media (prefers-reduced-motion: reduce) { .ask, .editor.focus { animation: none; } }
  .chips-new { min-height: 48px; padding: 0 var(--space-5); border-radius: 999px; border: none; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; margin: var(--space-2) 0 var(--space-3); }
  .note { font-family: var(--reading-font); font-size: 1.1rem; line-height: 1.6; white-space: pre-wrap; margin: var(--space-4) 0 var(--space-2); }
  blockquote { margin: 0 0 var(--space-3); padding: var(--space-2) var(--space-3); border-left: 2px solid var(--accent); background: color-mix(in srgb, var(--surface) 70%, transparent); border-radius: 0 var(--radius) var(--radius) 0; }
  blockquote p { margin: var(--space-1) 0; font-family: var(--reading-font); }
  blockquote sup { color: var(--accent); font-size: 0.7rem; }
  .pray { font-size: 0.9rem; }
  .pray:disabled { color: var(--muted); cursor: default; }
  @media print { .chips, .back, .link { display: none; } }
</style>
