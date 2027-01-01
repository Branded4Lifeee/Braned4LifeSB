<script lang="ts">
  // Live together: rooms everyone is in at the same moment, and what groups,
  // friends and churches do together. Addresses are /live/<kind>-<id>.
  import './live.css';
  import { untrack } from 'svelte';
  import { at } from '../base';
  import { t, msg } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { accountState } from '../user/account.svelte';
  import { inbox, type Summary } from '../messages.svelte';
  import { appHears, appKnows, inApp, tellApp } from './api';
  import { startRoom } from './room.svelte';

  let { page, books, go: goWeb, open, back, openMessages: talkWeb, openAccount: accountWeb }: { page: string | null; books: Book[]; go: (p: Place) => void; open: (key: string | null) => void; back: () => void; openMessages: (id: string) => void; openAccount: () => void } = $props();
  const go = (p: Place) => (inApp ? tellApp('open', p) : goWeb(p));
  const openMessages = (id: string) => (inApp ? tellApp('messages', id) : talkWeb(id));
  const openAccount = () => {
    if (inApp) return tellApp('account');
    try {
      sessionStorage.setItem('b4l.messagesNext', location.pathname);
    } catch {
      /* no storage */
    }
    accountWeb();
  };

  const kind = $derived(page?.split('-')[0] ?? null);
  const id = $derived(page && page.includes('-') ? page.slice(page.indexOf('-') + 1) : null);
  const signedIn = $derived(accountState.status === 'in');
  /** Pages that are about an account's own things. */
  const needs = $derived(kind === 'group' || kind === 'bible' || kind === 'notify' || kind === 'pray' || kind === 'pairs' || kind === 'voices' || (kind === 'sermon' && !id) || (!id && ['gift', 'night', 'church', 'story', 'season'].includes(kind ?? '')) || (kind === 'season'));

  // Where a note to an admin leads, in the app and on the site. The page itself checks who it is.
  $effect(() => {
    if (kind === 'admin') location.replace(at('admin') + (id ? `#${id}` : ''));
  });

  let code = $state('');
  let problem = $state('');
  let groups: Summary[] = $state([]);
  $effect(() => {
    if (signedIn && (!page || kind === 'season')) untrack(() => inbox().then((r) => (groups = r.convos), () => {}));
  });
  async function start(mode: string) {
    problem = '';
    try {
      open(`room-${await startRoom(mode)}`);
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
  function join(e: SubmitEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase().replace(/^.*ROOM-/, '').replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (c.length === 5) open(`room-${c}`);
    else problem = t('A room code has 5 letters and numbers.');
  }
  let joined = $state('');
  async function joinSeason(convo: string) {
    const { ask } = await import('./api');
    try {
      await ask('POST', `live/season/${id}`, { convo });
      joined = convo;
      open(`group-${convo}`);
    } catch (e) {
      problem = t((e as Error).message);
    }
  }

  const ROOMS: [string, string, string, string][] = [
    ['watch', msg('Watch party'), msg('Everyone on the same verse, art and sound'), 'M3 5h18v12H3z M8 21h8 M10 8.5l5 2.5-5 2.5z'],
    ['sermon', msg('Follow the sermon'), msg('Phones follow the preacher, with polls and questions'), 'M12 3v8 M8.5 6h7 M5 11h14l-2 10H7z'],
    ['quiz', msg('Living room game show'), msg('Questions on the TV, phones as buzzers'), 'M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.2-1.5 2.4 M12 17.5v.1 M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0'],
    ['duel', msg('Memory duel'), msg('Type the verse from memory, first to finish'), 'M4 4l10 10 M20 4L10 14 M6 18l3-3 M18 18l-3-3 M4 20l2-2 M20 20l-2-2'],
  ];
  const BESIDE: [string, string, string, string][] = [
    ['pray', msg('Pray with me now'), msg('Ring the people you trust'), 'M12 21V9 M12 9c-2-3-5-3-5 0 0 4 5 5 5 5s5-1 5-5c0-3-3-3-5 0 M4 5a10 10 0 0 1 16 0'],
    ['pairs', msg('Prayer pairs'), msg('Someone to pray for, new each week'), 'M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M16 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20c0-4 2-6 5-6 2 0 3 1 4 2 1-1 2-2 4-2 3 0 5 2 5 6'],
  ];
  const MORE: [string, string, string, string][] = [
    ['tv', msg('The big screen'), msg('Paintings, films and readings on your TV'), 'M3 5h18v12H3z M8 21h8 M12 17v4'],
    ['hour', msg('The prayer hour'), msg('Noon, moving round the world'), 'M12 7v5l3 2 M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0'],
    ['night', msg('The whole Bible tonight'), msg('A chapter each, until all 66 books are read'), 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'],
    ['pass', msg('Pass the verse'), msg('See how far one verse travels'), 'M3 12h15 M13 6l6 6-6 6'],
    ['gift', msg('Hand it down'), msg('Your marked Bible, sealed until a day'), 'M4 10h16v10H4z M3 7h18v3H3z M12 7v13 M12 7c-5 0-5-4-2-4 2 0 2 4 2 4s0-4 2-4c3 0 3 4-2 4'],
    ['story', msg('Your story'), msg('Your life beside the verses that carried you'), 'M6 4v16 M6 7h11 M6 12h8 M6 17h11'],
    ['debate', msg('Debate night'), msg('Two teams, their verses and a timer'), 'M4 5h10v7H8l-4 3z M20 10v9l-4-3h-6'],
    ['sermon', msg('Sermon pages'), msg('Record it, and it becomes a page to share'), 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4 M8 21h8'],
    ['voices', msg('Voices on the verse'), msg('Your group’s own voices, beside the words'), 'M4 5h16v11h-8l-5 4v-4H4z M8 9v3 M11 8v5 M14 9v3 M17 10v1'],
    ['church', msg('Church page'), msg('One link for your whole church'), 'M12 2v5 M10 4h4 M5 21V12l7-5 7 5v9z M10 21v-5h4v5'],
    ['planner', msg('Small church mode'), msg('A ready service anyone can lead'), 'M5 4h14v17H5z M8 8h8 M8 12h8 M8 16h5'],
  ];
</script>

{#if kind === 'screen' && id}
  <div class="pg lv">{#await import('./Room.svelte') then { default: Room }}<Room code={id.toUpperCase()} {books} {go} screen close={() => open(null)} />{/await}</div>
{:else}
<div class="pg lv">
  {#if page}<button class="back" onclick={() => open(null)}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.8" /></svg>{t('Live together')}</button>
  {:else if !inApp}<button class="back" onclick={back}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.8" /></svg>{t('Together')}</button>{/if}

  {#if kind === 'admin'}<p class="quiet">{t('Loading…')}</p>
  {:else if needs && !signedIn}
    {#if accountState.status === 'unknown'}<p class="quiet">{t('Loading…')}</p>
    {:else}<header class="hero"><h1>{t('This one needs an account')}</h1><p>{t('So it belongs to you, and your group knows who is who. Live rooms, debates and the prayer hour need none.')}</p><button class="go" onclick={openAccount}>{t('Sign in or make an account')}</button></header>{/if}
  {:else if kind === 'tv'}{#key id}{#await import('./TvRemote.svelte') then { default: TvRemote }}<TvRemote code={id?.toUpperCase() ?? ''} {books} open={(c) => open(`tv-${c}`)} />{/await}{/key}
  {:else if kind === 'room' && id}{#key id}{#await import('./Room.svelte') then { default: Room }}<Room code={id.toUpperCase()} {books} {go} close={() => open(null)} />{/await}{/key}
  {:else if kind === 'group' && id}{#key id}{#await import('./Group.svelte') then { default: Page }}<Page convo={id} {books} {go} {open} {openMessages} />{/await}{/key}
  {:else if kind === 'bible' && id}{#key id}{#await import('./SharedBible.svelte') then { default: Page }}<Page convo={id} {books} />{/await}{/key}
  {:else if kind === 'gift'}{#await import('./Gift.svelte') then { default: Page }}<Page {id} {books} {go} {open} />{/await}
  {:else if kind === 'pass'}{#await import('./Pass.svelte') then { default: Page }}<Page {id} {books} {go} {open} />{/await}
  {:else if kind === 'night'}{#await import('./Night.svelte') then { default: Page }}<Page {id} {books} {go} {open} />{/await}
  {:else if kind === 'open'}{#await import('./Open.svelte') then { default: Page }}<Page {id} {books} {go} {open} {openAccount} />{/await}
  {:else if kind === 'hour'}{#await import('./Hour.svelte') then { default: Page }}<Page {books} {go} />{/await}
  {:else if kind === 'story'}{#await import('./Story.svelte') then { default: Page }}<Page {id} {books} {go} {open} />{/await}
  {:else if kind === 'church'}{#await import('./ChurchPage.svelte') then { default: Page }}<Page {id} {open} />{/await}
  {:else if kind === 'planner'}{#await import('./Planner.svelte') then { default: Page }}<Page {books} {go} />{/await}
  {:else if kind === 'debate'}{#await import('./Debate.svelte') then { default: Page }}<Page {books} {go} {open} />{/await}
  {:else if kind === 'pray'}{#key id}{#await import('./Pray.svelte') then { default: Page }}<Page {id} {books} {open} {openMessages} />{/await}{/key}
  {:else if kind === 'pairs'}{#await import('./Pairs.svelte') then { default: Page }}<Page {openMessages} />{/await}
  {:else if (kind === 'voices' || (kind === 'sermon' && !id)) && !appHears}<header class="hero"><h1>{t('Update the app first')}</h1><p>{t('Recording here needs the newest version of the app. You will find it in the app under You, then About.')}</p></header>
  {:else if kind === 'voices'}{#key id}{#await import('./Voices.svelte') then { default: Page }}<Page at={id} {books} {go} {open} />{/await}{/key}
  {:else if kind === 'sermon' && id}{#key id}{#await import('./Talk.svelte') then { default: Page }}<Page {id} {books} {go} {open} />{/await}{/key}
  {:else if kind === 'sermon'}{#await import('./Pulpit.svelte') then { default: Page }}<Page {books} {open} />{/await}
  {:else if kind === 'notify'}{#await import('./Notify.svelte') then { default: Page }}<Page />{/await}
  {:else if kind === 'season' && id}
    <header class="hero"><h1>{t('Join our season')}</h1><p>{t('Which of your groups is joining? Only its owner or an admin can.')}</p></header>
    {#each groups.filter((g) => g.kind === 'group' && g.role !== 'member') as g (g.id)}<button class="row" disabled={joined === g.id} onclick={() => joinSeason(g.id)}><strong>{g.title}</strong></button>{:else}<p class="quiet">{t('You do not lead a group yet. Make one in Messages first.')}</p>{/each}
  {:else}
    <header class="hero">
      <h1>{t('Live together')}</h1>
      <p>{t('One room, every phone in it. Type the code on the screen to come in.')}</p>
      <form class="line" onsubmit={join}><input class="code" bind:value={code} maxlength="60" placeholder="ABCDE" aria-label={t('Room code')} autocomplete="off" autocapitalize="characters" /><button class="go">{t('Come in')}</button></form>
    </header>
    <button class="row openrooms" onclick={() => open('open')}><strong>{t('Open rooms')}</strong><span>{t('Read a chapter a day with everyone, pray and ask. Any time.')}</span></button>
    <h2>{t('Someone beside you')}</h2>
    <ul class="tiles">{#each BESIDE.filter(([k]) => appKnows || k !== 'pray') as [k, name, under, icon] (k)}<li><button class="tile" onclick={() => open(k)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><strong>{t(name)}</strong><span>{t(under)}</span></button></li>{/each}</ul>
    <h2>{t('Start a room')}</h2>
    <ul class="tiles">{#each ROOMS as [k, name, under, icon] (k)}<li><button class="tile" onclick={() => start(k)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><strong>{t(name)}</strong><span>{t(under)}</span></button></li>{/each}</ul>
    {#if groups.length}
      <h2>{t('Your groups and friends')}</h2>
      {#each groups.slice(0, 12) as g (g.id)}<button class="row" onclick={() => open(`group-${g.id}`)}><strong>{g.title}</strong><span>{g.kind === 'group' ? t('Wall of lights, relay, serve board') : t('Our Bible, quiet check-in')}</span></button>{/each}
    {/if}
    <h2>{t('More to do together')}</h2>
    <ul class="tiles">{#each MORE as [k, name, under, icon] (k)}<li><button class="tile" onclick={() => open(k)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><strong>{t(name)}</strong><span>{t(under)}</span></button></li>{/each}</ul>
    <button class="ghost" onclick={() => open('notify')}>{t('Notifications')}</button>
  {/if}
  {#if problem}<p class="bad" role="alert">{problem}</p>{/if}
</div>
{/if}

<style>
  .code { font-weight: 800; letter-spacing: 0.24em; text-transform: uppercase; }
</style>
