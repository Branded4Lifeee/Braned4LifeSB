<script lang="ts">
  // A phone as the remote of the TV page (src/tv): the keys, and a list to
  // choose from, so that nothing is ever typed on a TV.
  import { onDestroy } from 'svelte';
  import { at } from '../base';
  import type { Book } from '../data';
  import { msg, t } from '../i18n/index.svelte';
  import films from '../../rooms/content/films.json';
  import paintings from '../../rooms/content/paintings.json';
  import psalms from '../../rooms/content/psalms.json';
  import scenes from '../../rooms/content/scenes3d.json';
  import { enter, leave, live, tell } from './room.svelte';

  let { code, books, open }: { code: string; books: Book[]; open: (code: string) => void } = $props();
  // svelte-ignore state_referenced_locally
  if (code) enter(code);
  onDestroy(leave);

  let typed = $state('');
  let problem = $state('');
  function join(e: SubmitEvent) {
    e.preventDefault();
    const c = typed.trim().toUpperCase().replace(/^.*TV-/, '').replace(/[^A-Z0-9]/g, '');
    if (c.length === 5) open(c);
    else problem = t('The code on the TV has 5 letters and numbers.');
  }
  const press = (go: string) => {
    navigator.vibrate?.(8);
    tell({ t: 'tv', go });
  };
  const show = (key: string) => tell({ t: 'tv', open: key });

  // svelte-ignore state_referenced_locally
  let book = $state(books.find((b) => b.code === 'MRK')?.id ?? 1);
  let chapter = $state(1);
  const bible = $derived(books.filter((b) => b.canons.includes('P')));
  const most = $derived(bible.find((b) => b.id === book)?.chapters ?? 1);
  $effect(() => {
    if (chapter > most) chapter = most;
  });
  type Some = { id: string; t: string }[];
  const LISTS: [string, string, Some][] = [
    ['film', msg('Word films'), films as unknown as Some],
    ['painting', msg('Walk the painting'), paintings as unknown as Some],
    ['psalm', msg('Psalms over music'), psalms as unknown as Some],
    ['scene', msg('Hear it all around you'), scenes as unknown as Some],
  ];
</script>

{#if !code || live.status === 'none' || live.status === 'over'}
  <header class="hero">
    <h1>{t('Your phone is the remote')}</h1>
    <p>{code ? t('No TV is showing that code any more.') : t('On your TV, open branded4life.net/tv and choose “Use your phone”. Then type the code it shows.')}</p>
    <form class="line" onsubmit={join}><input class="code" bind:value={typed} maxlength="60" placeholder="ABCDE" aria-label={t('The code on the TV')} autocomplete="off" autocapitalize="characters" /><button class="go">{t('Connect')}</button></form>
    {#if problem}<p class="bad" role="alert">{problem}</p>{/if}
  </header>
{:else}
  <p class="on" aria-live="polite">{live.status !== 'on' ? t('Connecting…') : live.room?.card?.label ? t('On the TV: {title}', { title: live.room.card.label }) : t('Connected to your TV')}</p>
  <div class="pad" role="group" aria-label={t('Remote')}>
    <button class="up" aria-label={t('Up')} onclick={() => press('up')}><svg viewBox="0 0 24 24"><path d="M5 15l7-7 7 7" /></svg></button>
    <button class="left" aria-label={t('Left')} onclick={() => press('left')}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg></button>
    <button class="ok" onclick={() => press('ok')}>OK</button>
    <button class="right" aria-label={t('Right')} onclick={() => press('right')}><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg></button>
    <button class="down" aria-label={t('Down')} onclick={() => press('down')}><svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7" /></svg></button>
  </div>
  <div class="two"><button class="ghost" onclick={() => press('back')}>{t('Back')}</button><button class="ghost" onclick={() => press('rest')}>{t('Picture frame')}</button></div>

  <h2>{t('Read a chapter aloud')}</h2>
  <div class="line">
    <select bind:value={book} aria-label={t('Book')}>{#each bible as b (b.id)}<option value={b.id}>{b.name}</option>{/each}</select>
    <select bind:value={chapter} aria-label={t('Chapter')}>{#each { length: most } as _, i}<option value={i + 1}>{i + 1}</option>{/each}</select>
    <button class="go" onclick={() => show(`read-${book}-${chapter}`)}>{t('Play on the TV')}</button>
  </div>
  <button class="row" onclick={() => show('radio')}><strong>Radio Branded</strong></button>
  {#each LISTS as [kind, name, list] (kind)}
    <details><summary>{t(name)}</summary>{#each list as each (each.id)}<button class="row" onclick={() => show(`${kind}-${each.id}`)}>{#if kind === 'painting'}<img src={at(`pictures/painting-${each.id}-s.webp`)} alt="" loading="lazy" />{/if}<strong lang="en">{each.t}</strong></button>{/each}</details>
  {/each}
{/if}

<style>
  .code { font-weight: 800; letter-spacing: 0.24em; text-transform: uppercase; }
  .on { margin: var(--space-4) 0; font-family: 'Zilla Slab', serif; font-size: 1.4rem; }
  .pad { width: min(78vw, 320px); aspect-ratio: 1; margin: 0 auto; display: grid; grid-template: repeat(3, 1fr) / repeat(3, 1fr); border-radius: 28px; background: var(--raised); border: 1px solid var(--line); touch-action: manipulation; user-select: none; }
  .pad button { border: 0; background: none; color: var(--text); font: 600 1.5rem 'Zilla Slab', serif; display: grid; place-items: center; cursor: pointer; transition: transform var(--dur-1) var(--ease-out); }
  .pad button:active { transform: scale(0.9); color: var(--accent); }
  .pad svg { width: 38px; fill: none; stroke: currentColor; stroke-width: 2; }
  .up { grid-area: 1 / 2; } .left { grid-area: 2 / 1; } .right { grid-area: 2 / 3; } .down { grid-area: 3 / 2; }
  .pad .ok { grid-area: 2 / 2; border-radius: 50%; background: var(--accent); color: var(--base); }
  .pad .ok:active { color: var(--base); }
  .two { display: flex; justify-content: center; gap: var(--space-3); margin: var(--space-4) 0; }
  select { min-height: 48px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--raised); color: var(--text); font: inherit; }
  details { border-bottom: 1px solid var(--line); }
  summary { min-height: 56px; display: flex; align-items: center; cursor: pointer; font-size: 1.1rem; }
  details .row { display: flex; align-items: center; gap: 12px; }
  details img { width: 72px; height: 52px; object-fit: cover; border-radius: 6px; }
</style>
