<script lang="ts">
  // Read the whole Bible tonight: 1,189 chapters, one for each person who
  // comes, and a map that lights up as they read.
  import { t, locale } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { chapter as loadChapter, type Verse } from '../data';
  import { markRead } from '../user/store';
  import { placeName } from '../refs';
  import { BIBLE } from '../../../worker/bible';
  import { make, put, unput, thing, send, linkTo, type NightView } from './api';
  import WorldMap from './WorldMap.svelte';

  let { id, books, open }: { id: string | null; books: Book[]; go: (p: Place) => void; open: (key: string) => void } = $props();
  type Night = NightView & { data: { title: string; start: number; hours: number } };
  let night = $state<Night | null>(null);
  let problem = $state('');
  let copied = $state(false);
  let reading: { book: number; chapter: number; verses: Verse[] } | null = $state(null);
  let now = $state(Date.now());
  let form = $state({ title: '', when: '', hours: 12 });
  const ALL = BIBLE.reduce((n, [, c]) => n + c, 0);

  async function pull() {
    if (!id) return;
    try {
      night = await thing<Night>(id);
      if (!reading && night.mine.length) {
        const [b, c] = night.mine[0].split('.').map(Number);
        await show(b, c);
      }
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
  $effect(() => {
    void pull();
    const slow = setInterval(() => document.hidden || void pull(), 15_000);
    const tick = setInterval(() => (now = Date.now()), 1000);
    return () => (clearInterval(slow), clearInterval(tick));
  });
  const done = $derived(new Set(night?.done));
  const taken = $derived(new Set(night?.claimed));
  const doneIn = (book: number, n: number) => Array.from({ length: n }, (_, i) => done.has(`${book}.${i + 1}`)).filter(Boolean).length;
  const phase = $derived(!night ? 'wait' : now < night.data.start ? 'before' : now > night.data.start + night.data.hours * 3_600_000 ? 'after' : 'on');

  async function show(book: number, c: number) {
    reading = { book, chapter: c, verses: await loadChapter(book, c).catch(() => []) };
  }
  async function take() {
    problem = '';
    const free = BIBLE.flatMap(([b, n]) => Array.from({ length: n }, (_, i) => `${b}.${i + 1}`)).filter((k) => !done.has(k) && !taken.has(k));
    // Any open chapter, so two people starting at once rarely meet.
    for (let tries = 0; tries < 3 && free.length; tries++) {
      const slot = free.splice(Math.floor(Math.random() * free.length), 1)[0];
      try {
        Object.assign(night!, await put<NightView>(id!, slot));
        const [b, c] = slot.split('.').map(Number);
        await show(b, c);
        scrollTo({ top: 0 });
        return;
      } catch (e) {
        problem = t((e as Error).message);
      }
    }
  }
  async function finish(read: boolean) {
    if (!reading) return;
    const slot = `${reading.book}.${reading.chapter}`;
    try {
      if (read) {
        Object.assign(night!, await put<NightView>(id!, slot, { done: true }));
        await markRead(reading.book, reading.chapter);
      } else await unput(id!, slot);
      reading = null;
      problem = '';
      scrollTo({ top: 0 });
      await pull();
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
  async function begin(e: SubmitEvent) {
    e.preventDefault();
    try {
      open(`night-${(await make('new/night', { title: form.title, start: new Date(form.when).getTime(), hours: form.hours })).id}`);
    } catch (x) {
      problem = t((x as Error).message);
    }
  }
  const when = (ms: number) => new Date(ms).toLocaleString(locale(), { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  const wait = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)); return m >= 1440 ? t('{n} days', { n: Math.ceil(m / 1440) }) : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
</script>

{#if !id}
  <header class="hero"><h1>{t('The whole Bible tonight')}</h1><p>{t('Everyone who comes reads one chapter, then another if they like. Together you read all 66 books before morning.')}</p></header>
  <form class="card" onsubmit={begin}>
    <label class="field">{t('Name of the night')}<input bind:value={form.title} maxlength="60" required /></label>
    <label class="field">{t('Starts')}<input type="datetime-local" bind:value={form.when} required /></label>
    <label class="field">{t('Hours')}<input type="number" min="1" max="48" bind:value={form.hours} /></label>
    <button class="go">{t('Set the night')}</button>
    <p class="quiet">{t('Readers need no account, only the link. The map shows regions, never names or streets.')}</p>
  </form>
{:else if reading}
  <h1>{placeName(reading, books)}</h1>
  <p class="quiet">{t('This one is yours. It opens to others again in 40 minutes.')}</p>
  <div class="text">{#each reading.verses as v, i (i)}<p><sup>{v.label}</sup> {v.english}</p>{/each}</div>
  <div class="line end"><button class="go" onclick={() => finish(true)}>{t('Amen. It is read')}</button><button class="ghost" onclick={() => finish(false)}>{t('Give it back')}</button></div>
{:else if night}
  <header class="hero">
    <h1>{night.data.title}</h1>
    {#if phase === 'before'}<p>{when(night.data.start)}</p><p class="count">{wait(night.data.start - now)}</p>
    {:else}<p class="count">{done.size.toLocaleString(locale())}<small> / {ALL.toLocaleString(locale())}</small></p><p>{t('{n} readers so far', { n: night.people })}{phase === 'after' ? ` · ${t('The night is over.')}` : ` · ${t('{time} left', { time: wait(night.data.start + night.data.hours * 3_600_000 - now) })}`}</p>{/if}
    <div class="line">
      {#if phase === 'on' && done.size < ALL}<button class="go" onclick={take}>{t('Give me a chapter')}</button>{/if}
      <button class="ghost" onclick={async () => (copied = await send(linkTo(`night-${id}`), night!.data.title).catch(() => false))}>{copied ? t('Copied') : t('Invite')}</button>
    </div>
  </header>
  <WorldMap dots={night.dots} label={t('Where people are reading')} />
  <div class="books">
    {#each BIBLE as [b, n] (b)}
      {@const have = doneIn(b, n)}
      <div class:full={have === n} title={placeName({ book: b, chapter: n }, books)} style="--f: {(100 * have) / n}%">{books.find((x) => x.id === b)?.name}<small>{have}/{n}</small></div>
    {/each}
  </div>
{/if}
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

<style>
  .count { font-family: var(--reading-font); font-size: clamp(3rem, 16vw, 5.4rem); line-height: 1 !important; color: var(--accent) !important; font-variant-numeric: tabular-nums; }
  .count small { font-size: 0.36em; color: var(--muted); }
  .books { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 6px; margin: 20px 0; }
  .books div { display: grid; padding: 9px 10px; border-radius: 10px; font-size: 0.84rem; line-height: 1.2; background: linear-gradient(90deg, color-mix(in srgb, var(--accent) 42%, var(--surface)) var(--f), var(--surface) var(--f)); }
  .books .full { background: var(--accent); color: var(--base); font-weight: 700; }
  .books small { opacity: 0.7; }
  .text p { margin: 0 0 10px; } sup { color: var(--accent); font-size: 0.7em; }
  .end { position: sticky; bottom: 92px; padding: 12px 0; }
</style>
