<script lang="ts">
  import { calm } from './motion';
  import { t as tr, locale } from './i18n/index.svelte';
  import { flip } from 'svelte/animate';
  import { fade, fly, scale } from 'svelte/transition';
  import { cubicOut, quintOut } from 'svelte/easing';
  import { byMonth, countsOf, daysFrom } from './prayers';
  // A prayer journal: what you asked, when, the verses you prayed with (typed
  // as references, opened out below), and the day it was answered.
  import { untrack } from 'svelte';
  import type { Book } from './data';
  import type { Place } from './settings.svelte';
  import { placeName } from './refs';
  import { getValue, setValue, type Prayer } from './user/store';
  import { saving } from './user/status.svelte';
  import { findRefs, versesOf, newId, type Found } from './sermons';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  const KEY = 'prayers';
  let all: Prayer[] = $state([]);
  let text = $state('');
  let tab: 'waiting' | 'answered' = $state('waiting');
  let verses: Record<string, { label: string; text: string; f: Found }[]> = $state({});

  async function load() {
    all = ((await getValue<Prayer[]>(KEY)) ?? []).slice().sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
    const v: typeof verses = {};
    for (const p of all) {
      v[p.id] = [];
      const seen = new Set<string>();
      for (const f of [...findRefs(p.text, books), ...findRefs(p.note, books)]) {
        const k = `${f.book}.${f.chapter}.${f.first}.${f.last}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const vs = await versesOf(f);
        v[p.id].push({ label: placeName({ book: f.book, chapter: f.chapter, verse: f.first || undefined }, books) + (f.last > f.first ? `–${f.last}` : ''), text: vs.map((x) => x.text).join(' '), f });
      }
    }
    verses = v;
  }
  untrack(() => void load());

  const today = () => new Date().toISOString().slice(0, 10);
  async function write(next: Prayer[]) {
    await saving(setValue(KEY, next));
    await load();
  }
  async function add(e: Event) {
    e.preventDefault();
    if (!text.trim()) return;
    const mine = (await getValue<Prayer[]>(KEY)) ?? [];
    await write([...mine, { id: newId(), text: text.trim(), date: today(), answered: '', note: '', at: Date.now() }]);
    text = '';
  }
  async function change(id: string, patch: Partial<Prayer>) {
    const mine = (await getValue<Prayer[]>(KEY)) ?? [];
    await write(mine.map((p) => (p.id === id ? { ...p, ...patch, at: Date.now() } : p)));
  }
  async function remove(id: string) {
    if (!confirm(tr('Delete this prayer?'))) return;
    await write(((await getValue<Prayer[]>(KEY)) ?? []).filter((p) => p.id !== id));
  }
  const shown = $derived(all.filter((p) => !p.answered));
  const counts = $derived(countsOf(all, today()));
  const months = $derived(byMonth(all));
  const monthName = (m: string) => new Date(`${m}-01T12:00:00`).toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
  const still = () => calm();

  // A moment of thanks when a prayer is marked answered.
  let thanks = $state(false);
  let thanksTimer = 0;
  async function answer(id: string) {
    await change(id, { answered: today(), note: noteText.trim() });
    noting = null;
    if (through) praying = Math.min(praying, Math.max(0, shown.length - 1));
    thanks = true;
    clearTimeout(thanksTimer);
    thanksTimer = window.setTimeout(() => (thanks = false), 2600);
  }

  // Praying through the list: one waiting prayer at a time.
  let through = $state(false);
  let praying = $state(0);
  let dir = $state(1);
  const current = $derived(shown[Math.min(praying, shown.length - 1)]);
  function step(by: number) {
    const next = praying + by;
    if (next < 0 || next >= shown.length) return;
    dir = by;
    praying = next;
  }
  function onKey(e: KeyboardEvent) {
    if (!through) return;
    if (e.key === 'Escape') through = false;
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  }
  const place = (f: Found): Place => ({ book: f.book, chapter: f.chapter, verse: f.first || undefined });
  let noting: string | null = $state(null);
  let noteText = $state('');
</script>

<svelte:window onkeydown={onKey} />

<div class="pg">
  <h1>{tr('Prayer journal')}</h1>
  <p class="intro">{tr('Write down what you are praying for. Type a verse, such as Philippians 4:6, and it opens out under the prayer. When a prayer is answered, mark the day. It is saved on this device, in your account when you are signed in, and in your backup.')}</p>
  <form onsubmit={add}>
    <label class="lab" for="pj">{tr('A prayer')}</label>
    <textarea id="pj" bind:value={text} rows="3" placeholder={tr('Lord, I ask…')}></textarea>
    <button class="go" disabled={!text.trim()}>{tr('Add to the journal')}</button>
  </form>
  <section class="tally" aria-label={tr('Your prayers')}>
    <div class="big"><strong>{counts.answered}</strong><span>{tr('answered')}</span></div>
    <div><strong>{counts.waiting}</strong><span>{tr('waiting')}</span></div>
    <div><strong>{counts.thisYear}</strong><span>{tr('answered this year')}</span></div>
    {#if counts.longest > 0}<p>{tr('Longest wait before an answer: {n} days', { n: counts.longest })}</p>{/if}
  </section>
  <div class="chips" role="group" aria-label={tr('Show')}>
    <button aria-pressed={tab === 'waiting'} onclick={() => (tab = 'waiting')}>{tr('Waiting ({n})', { n: counts.waiting })}</button>
    <button aria-pressed={tab === 'answered'} onclick={() => (tab = 'answered')}>{tr('Answered ({n})', { n: counts.answered })}</button>
  </div>

  {#snippet card(p: Prayer, archive: boolean)}
    <article class:archive>
      <p class="when">
        {#if archive}<span class="pill">{tr('Answered after {n} days', { n: daysFrom(p.date, p.answered) })}</span>{p.date} → {p.answered}
        {:else}{p.date} · <span class="days">{tr('Praying for {n} days', { n: daysFrom(p.date, today()) })}</span>{/if}
      </p>
      <p class="said">{p.text}</p>
      {#if p.note}<p class="note">{#if archive}<b>{tr('How it was answered')}</b> {/if}{p.note}</p>{/if}
      {#each verses[p.id] ?? [] as v}
        <blockquote><strong>{v.label}</strong> {v.text} <button class="link" onclick={() => go(place(v.f))}>{tr('Open')}</button></blockquote>
      {/each}
      {#if noting === p.id}
        <label class="lab" for="n{p.id}">{tr('How it was answered')}</label>
        <textarea id="n{p.id}" bind:value={noteText} rows="2"></textarea>
        <div class="chips">
          <button class="on" onclick={() => answer(p.id)}>{tr('Mark answered')}</button>
          <button onclick={() => (noting = null)}>{tr('Cancel')}</button>
        </div>
      {:else}
        <div class="chips">
          {#if p.answered}
            <button onclick={() => change(p.id, { answered: '' })}>{tr('Back to waiting')}</button>
          {:else}
            <button onclick={() => { noting = p.id; noteText = p.note; }}>{tr('Answered')}</button>
          {/if}
          <button onclick={() => remove(p.id)}>{tr('Delete')}</button>
        </div>
      {/if}
    </article>
  {/snippet}

  {#if tab === 'waiting'}
    {#if shown.length}
      <button class="through" onclick={() => { praying = 0; through = true; }}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3c1.5 3 4 4.5 4 8a4 4 0 0 1-8 0c0-2 1-3.2 2-4 0 1.6.6 2.6 1.6 3C11 7.5 11.5 5 12 3z" /><path d="M8 21h8" /></svg>
        {tr('Pray through the list')}
      </button>
    {/if}
    {#each shown as p (p.id)}
      <div animate:flip={{ duration: still() ? 0 : 320, easing: quintOut }} out:fly={{ y: -16, duration: still() ? 0 : 260, easing: cubicOut }}>{@render card(p, false)}</div>
    {/each}
    {#if !shown.length}<p class="quiet">{tr('Nothing waiting. Add a prayer above.')}</p>{/if}
  {:else}
    {#each months as g (g.month)}
      <h2 class="month">{monthName(g.month)} <span>{g.prayers.length}</span></h2>
      {#each g.prayers as p (p.id)}{@render card(p, true)}{/each}
    {/each}
    {#if !months.length}<p class="quiet">{tr('No answered prayers yet.')}</p>{/if}
  {/if}

  {#if thanks}
    <div class="thanks" role="status" in:scale={{ start: 0.85, duration: still() ? 0 : 420, easing: quintOut }} out:fade={{ duration: 220 }}>
      <span class="burst" aria-hidden="true"></span>
      <strong>{tr('Prayer answered')}</strong>
      <span>{tr('It is kept in your answered archive.')}</span>
    </div>
  {/if}

  {#if through && current}
    <div class="pray" role="dialog" aria-modal="true" aria-label={tr('Pray through the list')} transition:fade={{ duration: still() ? 0 : 260 }}>
      <div class="glow" aria-hidden="true"></div>
      <header>
        <span>{tr('{n} of {all}', { n: Math.min(praying, shown.length - 1) + 1, all: shown.length })}</span>
        <button class="x" onclick={() => (through = false)} aria-label={tr('Close')}>✕</button>
      </header>
      {#key current.id}
        <div class="one" in:fly={{ x: still() ? 0 : 40 * dir, duration: 420, easing: quintOut }}>
          <p class="days">{tr('Praying for {n} days', { n: daysFrom(current.date, today()) })}</p>
          <p class="words">{current.text}</p>
          {#each verses[current.id] ?? [] as v}
            <blockquote><strong>{v.label}</strong> {v.text}</blockquote>
          {/each}
          {#if noting === current.id}
            <label class="lab" for="pn">{tr('How it was answered')}</label>
            <textarea id="pn" bind:value={noteText} rows="2"></textarea>
            <div class="chips"><button class="on" onclick={() => answer(current.id)}>{tr('Mark answered')}</button><button onclick={() => (noting = null)}>{tr('Cancel')}</button></div>
          {/if}
        </div>
      {/key}
      <footer>
        <button onclick={() => step(-1)} disabled={praying === 0} aria-label={tr('Previous')}>←</button>
        {#if noting !== current.id}<button class="ans" onclick={() => { noting = current.id; noteText = current.note; }}>{tr('Answered')}</button>{/if}
        {#if praying < shown.length - 1}
          <button class="amen" onclick={() => step(1)}>{tr('Amen, next')}</button>
        {:else}
          <button class="amen" onclick={() => (through = false)}>{tr('Amen')}</button>
        {/if}
      </footer>
    </div>
  {/if}
</div>

<style>
  .lab { display: block; margin-top: var(--space-3); font-weight: 600; color: var(--accent); }
  textarea { width: 100%; padding: var(--space-3); border-radius: var(--radius); border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; resize: vertical; }
  .go { min-height: 48px; padding: 0 var(--space-5); margin-top: var(--space-2); border-radius: 999px; border: none; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; }
  .go:disabled { opacity: 0.5; }
  article { margin-top: var(--space-4); padding: var(--space-3) var(--space-4); border: 1px solid var(--line); border-radius: var(--radius); background: var(--surface); }
  .when { margin: 0; color: var(--muted); font-size: 0.85rem; }
  .said { font-family: var(--reading-font); font-size: 1.1rem; margin: var(--space-1) 0; white-space: pre-wrap; }
  .note { color: var(--accent); margin: 0 0 var(--space-1); }
  blockquote { margin: var(--space-1) 0; padding-left: var(--space-3); border-left: 2px solid var(--accent); font-family: var(--reading-font); }
  .tally { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: var(--space-3); margin: var(--space-5) 0 var(--space-3); padding: var(--space-4) var(--space-5); border-radius: var(--radius-lg, 22px); border: 1px solid color-mix(in srgb, var(--accent) 35%, var(--line)); background: radial-gradient(120% 160% at 0% 0%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 60%), var(--surface); }
  .tally div { display: grid; gap: 2px; }
  .tally strong { font-family: var(--heading-font, var(--reading-font)); font-size: 1.9rem; line-height: 1; font-variant-numeric: tabular-nums; }
  .tally .big strong { font-size: 3rem; color: var(--accent); }
  .tally span { color: var(--muted); font-family: var(--ui-font); font-size: 0.82rem; }
  .tally p { grid-column: 1 / -1; margin: 0; color: var(--muted); font-size: 0.88rem; }
  .pill { display: inline-block; margin-right: 0.6em; padding: 1px 10px; border-radius: 999px; background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--accent); font-weight: 600; }
  .days { color: var(--accent); }
  .archive { border-color: color-mix(in srgb, var(--accent) 30%, var(--line)); }
  .archive .note { padding: var(--space-2) var(--space-3); border-radius: 12px; background: color-mix(in srgb, var(--accent) 8%, transparent); color: var(--text); }
  .archive .note b { display: block; color: var(--accent); font-size: 0.8rem; letter-spacing: 0.08em; text-transform: uppercase; }
  .month { display: flex; align-items: baseline; gap: 0.5em; margin: var(--space-5) 0 0; font-family: var(--heading-font, var(--reading-font)); font-weight: 500; font-size: 1.4rem; }
  .month span { color: var(--muted); font-size: 0.9rem; font-family: var(--ui-font); }
  .through { display: inline-flex; align-items: center; gap: 0.6em; min-height: 48px; margin-top: var(--space-3); padding: 0 var(--space-5); border-radius: 999px; border: 1px solid var(--accent); background: linear-gradient(100deg, color-mix(in srgb, var(--accent) 22%, transparent), transparent); color: var(--text); font: inherit; font-weight: 600; cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .through:active { transform: scale(0.97); }
  .through svg { fill: none; stroke: var(--accent); stroke-width: 1.7; stroke-linecap: round; }
  .thanks { position: fixed; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom)); translate: -50% 0; z-index: 60; display: grid; justify-items: center; gap: 2px; min-width: 260px; padding: var(--space-4) var(--space-5); border-radius: 22px; border: 1px solid var(--accent); background: color-mix(in srgb, var(--surface) 92%, black); box-shadow: 0 24px 60px -20px color-mix(in srgb, var(--accent) 60%, transparent); text-align: center; overflow: hidden; }
  .thanks strong { font-family: var(--heading-font, var(--reading-font)); font-size: 1.3rem; color: var(--accent); }
  .thanks span { color: var(--muted); font-size: 0.88rem; }
  .burst { position: absolute; inset: 50% auto auto 50%; width: 30px; height: 30px; margin: -15px; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--accent) 70%, transparent), transparent 70%); animation: burst 900ms cubic-bezier(0.23, 1, 0.32, 1) both; pointer-events: none; }
  @keyframes burst { from { transform: scale(0); opacity: 1; } to { transform: scale(14); opacity: 0; } }
  .pray { position: fixed; inset: 0; z-index: 70; display: flex; flex-direction: column; padding: max(var(--space-4), env(safe-area-inset-top)) var(--space-5) max(var(--space-4), env(safe-area-inset-bottom)); background: #0b0806; color: #f3e9d8; overflow-y: auto; }
  .pray .glow { position: absolute; inset: auto 0 0 0; height: 70%; background: radial-gradient(60% 60% at 50% 100%, rgba(244, 184, 96, 0.28), transparent 70%); animation: breathe 6s ease-in-out infinite; pointer-events: none; }
  @keyframes breathe { 50% { opacity: 0.55; } }
  .pray header { position: relative; display: flex; justify-content: space-between; align-items: center; font-family: var(--ui-font); font-size: 0.85rem; color: rgba(243, 233, 216, 0.7); }
  .pray .x { width: 44px; height: 44px; border: none; background: none; color: inherit; font-size: 1.1rem; cursor: pointer; }
  .pray .one { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: center; max-width: 640px; width: 100%; margin: 0 auto; }
  .pray .words { margin: var(--space-3) 0; font-family: var(--reading-font); font-size: clamp(1.5rem, 5vw, 2.3rem); line-height: 1.35; white-space: pre-wrap; }
  .pray blockquote { border-left-color: #f4b860; color: rgba(243, 233, 216, 0.85); }
  .pray textarea { background: rgba(255, 255, 255, 0.06); color: inherit; border-color: rgba(244, 184, 96, 0.4); }
  .pray footer { position: relative; display: flex; justify-content: center; gap: var(--space-3); max-width: 640px; width: 100%; margin: 0 auto; }
  .pray footer button { min-width: 52px; min-height: 52px; padding: 0 var(--space-4); border-radius: 999px; border: 1px solid rgba(244, 184, 96, 0.45); background: none; color: inherit; font: inherit; cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .pray footer button:active { transform: scale(0.96); }
  .pray footer button:disabled { opacity: 0.3; }
  .pray .amen { flex: 1; max-width: 260px; border: none; background: #f4b860; color: #1a1008; font-weight: 700; }
  @media (prefers-reduced-motion: reduce) { .burst, .pray .glow { animation: none; } }
</style>
