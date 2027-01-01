<script lang="ts">
  // The open rooms: today's chapter with everyone, prayer and questions. There
  // is no hour to keep; each room holds what was written until you come.
  import { t, lang } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { when } from '../messages.svelte';
  import { chapterOf, FIRST_DAY, localDay, shift, STANDING } from './openrooms';
  import { NAMES, openRooms, seenIn, type RoomLine } from './openroom.svelte';
  import OpenRoom from './OpenRoom.svelte';

  let { id, books, go, open, openAccount }: { id: string | null; books: Book[]; go: (p: Place) => void; open: (key: string | null) => void; openAccount: () => void } = $props();

  let today = $state(localDay());
  let lines: RoomLine[] = $state([]);
  let read = $state(0);
  let problem = $state('');
  const reading = (day: string) => {
    const { code, chapter } = chapterOf(day);
    return `${books.find((b) => b.code === code)?.name ?? ''} ${chapter}`;
  };
  const line = (room: string) => lines.find((l) => l.room === room);
  const fresh = (room: string) => {
    const seen = seenIn(room);
    return !!seen && (line(room)?.top ?? 0) > seen;
  };
  const days = $derived(Array.from({ length: 7 }, (_, i) => shift(today, -1 - i)).filter((d) => d >= FIRST_DAY));
  const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(lang.code, { weekday: 'long', day: 'numeric', month: 'long' });

  $effect(() => {
    if (id) return;
    const pull = () => {
      today = localDay();
      openRooms(today).then((r) => ((lines = r.rooms), (read = r.read), (problem = '')), (e: Error) => lines.length || (problem = t(e.message)));
    };
    pull();
    const timer = setInterval(() => document.hidden || pull(), 30_000);
    return () => clearInterval(timer);
  });
</script>

{#snippet under(room: string, empty: string)}
  {@const l = line(room)}
  {#if l?.last}<span class="last"><b>{l.last.name}</b> {l.last.text} <time>{when(l.last.at)}</time></span>{:else}<span class="last">{empty}</span>{/if}
{/snippet}

{#if id}
  {#key id}<OpenRoom room={id} {books} {go} {open} {openAccount} />{/key}
{:else}
  <header class="hero">
    <h1>{t('Open rooms')}</h1>
    <p>{t('Read a chapter a day with everyone. Come when you can and answer when you like: what people write waits for you.')}</p>
  </header>

  <button class="day" onclick={() => open(`open-${today}`)}>
    <span class="label">{t('Today’s reading')}{#if fresh(today)}<i>{t('New')}</i>{/if}</span>
    <strong>{reading(today)}</strong>
    {@render under(today, t('Read it and be the first to write.'))}
    {#if read > 1}<span class="count">{t('{n} people have read it', { n: read })}</span>{/if}
  </button>

  {#each STANDING as room (room)}
    <button class="room" onclick={() => open(`open-${room}`)}>
      <strong>{t(NAMES[room][0])}{#if fresh(room)}<i>{t('New')}</i>{/if}</strong>
      {@render under(room, t(NAMES[room][1]))}
    </button>
  {/each}
  {#if problem}<p class="bad" role="alert">{problem}</p>{/if}

  {#if days.length}
    <h2>{t('Days you can still join')}</h2>
    {#each days as d (d)}<button class="past" onclick={() => open(`open-${d}`)}><strong>{reading(d)}</strong><span>{dayName(d)}</span></button>{/each}
  {/if}
{/if}

<style>
  button { display: grid; gap: 4px; width: 100%; color: var(--text); font: inherit; text-align: start; cursor: pointer; transition: transform 140ms var(--ease-out), border-color 200ms; }
  button:active { transform: scale(0.985); }
  .day { gap: 8px; margin: 0 0 12px; padding: 24px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); border-radius: 24px; background: color-mix(in srgb, var(--accent) 12%, var(--surface)); }
  .day > strong { font-family: var(--reading-font); font-size: clamp(2rem, 9vw, 3rem); font-weight: 500; line-height: 1.02; }
  .label { display: flex; align-items: center; gap: 8px; color: var(--accent); font-weight: 700; }
  .count { color: var(--muted); font-size: 0.9rem; }
  .room { margin: 0 0 12px; padding: 18px 20px; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); }
  .room strong { display: flex; align-items: center; gap: 8px; font-family: var(--reading-font); font-size: 1.3rem; font-weight: 600; }
  i { padding: 2px 9px; border-radius: 999px; background: var(--accent); color: var(--base); font-family: var(--ui-font, system-ui); font-size: 0.72rem; font-style: normal; font-weight: 800; }
  .last { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; color: color-mix(in srgb, var(--text) 78%, var(--muted)); line-height: 1.45; overflow-wrap: anywhere; }
  time { color: var(--muted); font-size: 0.85rem; white-space: nowrap; }
  h2 { margin-top: 32px; }
  .past { grid-template-columns: 1fr auto; align-items: center; min-height: 54px; padding: 8px 2px; border: 0; border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent); background: none; }
  .past strong { font-family: var(--reading-font); font-size: 1.1rem; font-weight: 600; }
  .past span { color: var(--muted); font-size: 0.9rem; }
  @media (hover: hover) { .day:hover, .room:hover { border-color: var(--accent); } }
  @media (prefers-reduced-motion: reduce) { button { transition: none; } }
</style>
