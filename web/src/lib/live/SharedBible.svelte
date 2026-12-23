<script lang="ts">
  // One Bible for everyone in a conversation: a chapter with all their marks
  // and notes on it, each in its writer's color.
  import { t, locale } from '../i18n/index.svelte';
  import { chapter, type Book, type Verse } from '../data';
  import { settings } from '../settings.svelte';
  import { placeName, resolveRef } from '../refs';
  import { step } from '../route.svelte';
  import { COLOURS } from '../user/account.svelte';
  import { ask, type SharedMark } from './api';
  import Sheet from '../Sheet.svelte';

  let { convo, books }: { convo: string; books: Book[] } = $props();
  let place = $state({ book: settings.place.book, chapter: settings.place.chapter });
  let verses: Verse[] = $state([]);
  let marks: SharedMark[] = $state([]);
  let recent: SharedMark[] = $state([]);
  let where = $state('');
  let problem = $state('');
  let picked = $state(0);
  let open = $state(false);
  let note = $state('');
  let color: number | null = $state(null);
  const TINTS = ['#e2b84a', '#7db36a', '#6aa3d6', '#d98aa6'];

  const path = `live/convo/${convo}/bible`;
  async function pull() {
    const p = `${place.book}.${place.chapter}`;
    try {
      const got = (await ask<{ marks: SharedMark[] }>('GET', `${path}/${p}`)).marks;
      if (p === `${place.book}.${place.chapter}`) marks = got;
      problem = '';
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
  $effect(() => {
    const p = place;
    marks = [];
    chapter(p.book, p.chapter).then((v) => p === place && (verses = v), () => {});
    void pull();
    const timer = setInterval(() => document.hidden || void pull(), 8000);
    return () => clearInterval(timer);
  });
  ask<{ marks: SharedMark[] }>('GET', path).then((r) => (recent = r.marks), () => {});

  const on = (v: number) => marks.filter((m) => m.at === `${place.book}.${place.chapter}.${v}`);
  function pick(v: number) {
    if (!v) return;
    picked = v;
    const mine = on(v).find((m) => m.mine);
    note = mine?.n ?? '';
    color = mine?.h ?? null;
    open = true;
  }
  async function save() {
    try {
      await ask('PUT', `${path}/${place.book}.${place.chapter}.${picked}`, { h: color, n: note });
      open = false;
    } catch (e) {
      problem = t((e as Error).message);
    }
    await pull();
  }
  function turn(by: 1 | -1) {
    const p = step(place, by, books);
    if (p) place = { book: p.book, chapter: p.chapter };
    scrollTo({ top: 0 });
  }
  const refOf = (m: SharedMark) => {
    const [book, c, verse] = m.at.split('.').map(Number);
    return { book, chapter: c, verse };
  };
</script>

<h1>{t('Our Bible')}</h1>
<p class="intro">{t('One Bible between you. Tap a verse to color it or write beside it, and everyone here sees it.')}</p>
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}
<form class="line" onsubmit={(e) => { e.preventDefault(); const p = resolveRef(where, books); if (p) { place = { book: p.book, chapter: p.chapter }; where = ''; } }}>
  <input bind:value={where} placeholder={placeName(place, books)} aria-label={t('Chapter')} /><button class="go small">{t('Open')}</button>
</form>

<h2>{placeName(place, books)}</h2>
<div class="text">
  {#each verses as v, i (i)}
    {@const n = parseInt(v.label, 10) || 0}
    {@const here = on(n)}
    <button class="v" style:--tint={here.find((m) => m.h !== null) ? TINTS[here.find((m) => m.h !== null)!.h!] : 'transparent'} onclick={() => pick(n)}><sup>{v.label}</sup>{v.english}</button>
    {#each here.filter((m) => m.n) as m (m.name + m.when)}<p class="note" style="--c: {COLOURS[m.colour] ?? COLOURS[0]}"><b>{m.name}</b> {m.n}</p>{/each}
  {/each}
</div>
<div class="line turn"><button class="ghost" onclick={() => turn(-1)}>← {t('Back')}</button><button class="ghost" onclick={() => turn(1)}>{t('Next')} →</button></div>

{#if recent.length}
  <h2>{t('Lately marked')}</h2>
  {#each recent.slice(0, 12) as m (m.at + m.name)}<button class="row" onclick={() => { const p = refOf(m); place = { book: p.book, chapter: p.chapter }; scrollTo({ top: 0 }); }}><strong>{placeName(refOf(m), books)}</strong><span>{m.name} · {new Date(m.when).toLocaleDateString(locale(), { day: 'numeric', month: 'short' })}{m.n ? ` · ${m.n.slice(0, 80)}` : ''}</span></button>{/each}
{/if}

<Sheet bind:open label={placeName({ ...place, verse: picked }, books)}>
  <div class="pick">
    <h3>{placeName({ ...place, verse: picked }, books)}</h3>
    <div class="line" role="group" aria-label={t('Color')}>{#each TINTS as c, i (c)}<button class="tint" style="background: {c}" aria-pressed={color === i} aria-label={t('Color {n}', { n: i + 1 })} onclick={() => (color = color === i ? null : i)}></button>{/each}</div>
    <textarea bind:value={note} maxlength="1000" placeholder={t('A note for each other')} aria-label={t('A note for each other')}></textarea>
    <button class="save" onclick={save}>{t('Save')}</button>
  </div>
</Sheet>

<style>
  .v { display: block; width: 100%; margin: 0; padding: 5px 10px; border: 0; border-inline-start: 4px solid var(--tint); border-radius: 6px; background: color-mix(in srgb, var(--tint) 22%, transparent); color: var(--text); font: inherit; line-height: 1.62; text-align: start; cursor: pointer; }
  sup { margin-inline-end: 6px; color: var(--accent); font-size: 0.68em; }
  .note { margin: 4px 0 10px 18px; padding: 8px 12px; border-radius: 4px 14px 14px 14px; background: color-mix(in srgb, var(--c) 18%, var(--surface)); font-family: var(--ui-font); font-size: 0.95rem; white-space: pre-line; }
  .note b { color: var(--c); }
  .turn { margin: 20px 0; } .turn > * { flex: 1; }
  .pick { display: grid; gap: 14px; padding: 4px 4px 12px; }
  .pick h3 { margin: 0; font-family: var(--reading-font); font-size: 1.4rem; }
  .pick .line { display: flex; gap: 12px; }
  .tint { width: 46px; height: 46px; border: 3px solid transparent; border-radius: 50%; cursor: pointer; }
  .tint[aria-pressed='true'] { border-color: var(--text); }
  .pick textarea { width: 100%; min-height: 110px; padding: 12px; border-radius: 14px; border: 1px solid var(--line); background: var(--base); color: var(--text); font: inherit; }
  .save { min-height: 48px; border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: inherit; font-weight: 700; cursor: pointer; }
</style>
