<script lang="ts">
  // Hand it down: a letter and a marked-up Bible for someone, shut until the
  // day you choose. The server keeps it shut (worker/things.ts).
  import { t, locale } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { placeName } from '../refs';
  import { allMarks, getMark, saveMark } from '../user/store';
  import { make, thing, send, linkTo } from './api';
  import Verse from './Verse.svelte';

  let { id, books, go, open }: { id: string | null; books: Book[]; go: (p: Place) => void; open: (key: string) => void } = $props();
  type Row = [number, number, number, number | null, string];
  let gift: { shut: boolean; mine: boolean; data: { to: string; from: string; open: string; letter?: string; marks?: Row[] } } | null = $state(null);
  let problem = $state('');
  let busy = $state(false);
  let copied = $state(false);
  let kept = $state(false);
  let opened = $state(false);
  let rows: Row[] = $state([]);
  let form = $state({ to: '', from: '', open: '', letter: '' });
  let shown = $state(30);

  $effect(() => {
    if (id) thing<NonNullable<typeof gift>>(id).then((g) => (gift = g), (e: Error) => (problem = t(e.message)));
    else allMarks().then((all) => (rows = all.filter((m) => m.highlight !== null || m.note.trim()).slice(0, 5000).map((m) => [m.book, m.chapter, m.verse, m.highlight, m.note.slice(0, 2000)])));
  });
  async function give(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    problem = '';
    try {
      open(`gift-${(await make('new/gift', { ...form, marks: $state.snapshot(rows) })).id}`);
    } catch (x) {
      problem = t((x as Error).message);
    }
    busy = false;
  }
  /** Adds the marks to this reader's own Bible, never over a mark already there. */
  async function keep() {
    busy = true;
    for (const [b, c, v, h, n] of gift?.data.marks ?? []) {
      const had = await getMark(b, c, v);
      await saveMark(b, c, v, { ...had, highlight: had.highlight ?? h, note: had.note.includes(n) ? had.note : [had.note, n].filter(Boolean).join('\n\n') });
    }
    busy = false;
    kept = true;
  }
  const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
</script>

{#if problem}<p class="bad" role="alert">{problem}</p>{/if}
{#if id}
  {#if gift}
    {@const g = gift.data}
    {#if gift.shut || !opened}
      <div class="box" class:shut={gift.shut}>
        <div class="seal" aria-hidden="true">✚</div>
        <h1>{t('For {name}', { name: g.to })}</h1>
        {#if g.from}<p>{t('From {name}', { name: g.from })}</p>{/if}
        {#if gift.shut}<p class="words">{t('Opens on {date}', { date: day(g.open) })}</p><p class="quiet">{t('Keep this link somewhere safe. It will be waiting.')}</p>
        {:else}<button class="go" onclick={() => (opened = true)}>{t('Break the seal')}</button>{/if}
      </div>
      {#if gift.mine && gift.shut}<p><button class="go" onclick={async () => (copied = await send(linkTo(`gift-${id}`), t('For {name}', { name: g.to })).catch(() => false))}>{copied ? t('Copied') : t('Send the link')}</button></p><p class="quiet">{t('You can see it only on the day, like they will. To change it, remove it and make a new one.')}</p>{/if}
    {:else}
      <article class="letter"><p>{g.letter}</p>{#if g.from}<p class="from">{g.from}</p>{/if}</article>
      {#if g.marks?.length}
        <h2>{t('{n} verses marked for you', { n: g.marks.length })}</h2>
        <p><button class="go" disabled={busy || kept} onclick={keep}>{kept ? t('They are in your Bible') : t('Put them in my Bible')}</button></p>
        {#each g.marks.slice(0, shown) as [book, chapter, verse, , note], i (i)}<div class="card"><Verse at={{ book, chapter, verse }} {books} {go} />{#if note}<p>{note}</p>{/if}</div>{/each}
        {#if g.marks.length > shown}<button class="ghost" onclick={() => (shown += 50)}>{t('Show more')}</button>{/if}
      {/if}
    {/if}
  {:else if !problem}<p class="quiet">{t('Loading…')}</p>{/if}
{:else}
  <header class="hero"><h1>{t('Hand it down')}</h1><p>{t('Give a child or a friend the Bible you have marked, with a letter, sealed until the day you choose.')}</p></header>
  <form class="card" onsubmit={give}>
    <label class="field">{t('Who is it for?')}<input bind:value={form.to} maxlength="40" required /></label>
    <label class="field">{t('From')}<input bind:value={form.from} maxlength="40" /></label>
    <label class="field">{t('Opens on')}<input type="date" bind:value={form.open} required /></label>
    <label class="field">{t('Your letter')}<textarea rows="7" bind:value={form.letter} maxlength="4000"></textarea></label>
    <p>{rows.length ? t('{n} of your highlights and notes go with it. Check there is nothing private among them.', { n: rows.length }) : t('You have no highlights or notes yet. Mark some verses first, or send only the letter.')}</p>
    {#if rows.length}<details><summary>{t('Choose what goes with it')}</summary><ul class="plain">{#each rows as r, i (`${r[0]}.${r[1]}.${r[2]}`)}<li><span><b>{placeName({ book: r[0], chapter: r[1], verse: r[2] }, books)}</b> {r[4].slice(0, 90)}</span><button type="button" onclick={() => rows.splice(i, 1)} aria-label={t('Remove')}>✕</button></li>{/each}</ul></details>{/if}
    <button class="go" disabled={busy}>{t('Seal it')}</button>
  </form>
{/if}

<style>
  .box { display: grid; justify-items: center; gap: 6px; margin: 24px 0; padding: 64px 24px 44px; border-radius: 28px; text-align: center; background: radial-gradient(70% 60% at 50% 24%, color-mix(in srgb, var(--accent) 30%, transparent), transparent), linear-gradient(180deg, #2b1a10, #140c07); color: #f9ecd4; box-shadow: var(--elev-3); }
  .seal { display: grid; place-items: center; width: 92px; height: 92px; margin-bottom: 14px; border-radius: 47% 53% 50% 50% / 52% 48% 52% 48%; background: radial-gradient(circle at 34% 28%, #d9553d, #8c2417 70%); color: #f7c9a8; font-size: 2.4rem; box-shadow: 0 10px 28px -8px #000, inset 0 -5px 12px rgb(0 0 0 / 0.4); }
  .letter { margin: 20px 0; padding: 34px 26px; border-radius: 6px; background: #f3e7cd; color: #2c2013; font-family: var(--reading-font); font-size: 1.2rem; line-height: 1.7; white-space: pre-line; box-shadow: var(--elev-3); animation: unfold 900ms var(--ease-out) both; }
  @keyframes unfold { from { opacity: 0; transform: perspective(900px) rotateX(-38deg); transform-origin: 50% 0; } }
  .from { text-align: end; font-style: italic; }
  details { margin: 0 0 16px; } summary { min-height: 44px; cursor: pointer; color: var(--accent); }
  li { display: flex; gap: 10px; align-items: center; border-bottom: 1px solid var(--line); } li span { flex: 1; padding: 8px 0; }
  li button { width: 44px; height: 44px; border: 0; background: none; color: var(--muted); cursor: pointer; }
  @media (prefers-reduced-motion: reduce) { .letter { animation: none; } }
</style>
