<script lang="ts">
  // Together: everything done with other people, in one place. Reading with a
  // friend, the group plans this device follows, and studies others shared.
  // Nothing here needs an account.
  import { t } from './i18n/index.svelte';
  import { getValue, type OwnPlan } from './user/store';
  import { studies, type MyStudy } from './studies';
  import { counts, groupIdOf, type Counts } from './groups';
  import { together, startRoom, joinRoom, leaveRoom } from './together/together.svelte';
  import { RoomCodeError } from './together/code';
  import { unread } from './messages.svelte';

  let {
    read,
    openPlan,
    openStudy,
    openMessages,
    openLive,
    openChurches,
  }: {
    /** Opens the reader at the chapter last read. */
    read: () => void;
    /** Opens a plan by key, or the list of plans with null. */
    openPlan: (key: string | null) => void;
    /** Opens a study by id, or the list of studies with null. */
    openStudy: (id: string | null) => void;
    /** Opens Messages: groups and private conversations. */
    openMessages: () => void;
    /** Opens Live together, or one of its pages. */
    openLive: (key: string | null) => void;
    /** Opens the church directory and map. */
    openChurches: () => void;
  } = $props();

  let groups: { key: string; title: string; counts: Counts | null }[] = $state([]);
  let followed: MyStudy[] = $state([]);
  let typing = $state(false);
  let typed = $state('');
  let problem = $state('');
  let busy = $state(false);

  getValue<OwnPlan[]>('ownPlans').then((own) => {
    groups = (own ?? []).filter((p) => groupIdOf(p.key)).map((p) => ({ key: p.key, title: p.title, counts: null }));
    groups.forEach((g, i) => {
      const id = groupIdOf(g.key);
      if (id) void counts(id).then((c) => (groups[i].counts = c));
    });
  });
  studies().then((s) => (followed = s.filter((x) => x.from)));

  /** How many follow the plan, when the server says. */
  const readers = (c: Counts | null) => (c && c.readers ? t('{n} reading', { n: c.readers }) : '');

  async function start() {
    busy = true;
    problem = '';
    try {
      await startRoom();
      together.ask = true;
      read();
    } catch {
      problem = t('Could not start. Check the connection and try again.');
    } finally {
      busy = false;
    }
  }

  async function join(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    problem = '';
    try {
      await joinRoom(typed);
      together.ask = true;
      read();
    } catch (err) {
      problem = err instanceof RoomCodeError ? t(err.message) : t('Could not join. Check the connection and try again.');
    } finally {
      busy = false;
    }
  }
</script>

<div class="pg">
  <h1>{t('Together')}</h1>

  <button class="messages" onclick={openMessages}>
    <span class="glyph" aria-hidden="true">✉</span>
    <span class="words">
      <strong>{t('Messages')}</strong>
      <span>{unread.count ? t('{n} unread messages', { n: unread.count }) : t('Your groups and private conversations')}</span>
    </span>
    {#if unread.count}<span class="count">{unread.count > 99 ? '99+' : unread.count}</span>{/if}
  </button>

  <button class="messages" onclick={() => openLive('open')}>
    <span class="glyph" aria-hidden="true">✦</span>
    <span class="words">
      <strong>{t('Open rooms')}</strong>
      <span>{t('Read a chapter a day with everyone, pray and ask. Any time.')}</span>
    </span>
  </button>

  <button class="messages" onclick={() => openLive(null)}>
    <span class="glyph" aria-hidden="true">●</span>
    <span class="words">
      <strong>{t('Live together')}</strong>
      <span>{t('Watch parties, sermons on every phone, game shows, the prayer hour')}</span>
    </span>
  </button>

  <button class="messages" onclick={openChurches}>
    <span class="glyph" aria-hidden="true">✝</span>
    <span class="words">
      <strong>{t('Church directory and map')}</strong>
      <span>{t('Every church, by name, by place or A to Z, and the way there')}</span>
    </span>
  </button>

  <button class="messages" onclick={() => openLive('pray')}>
    <span class="glyph" aria-hidden="true">🕯</span>
    <span class="words">
      <strong>{t('Pray with me now')}</strong>
      <span>{t('One button rings the people you trust')}</span>
    </span>
  </button>

  <section class="friend">
    <h2 class="big">{t('Read with a friend')}</h2>
    {#if together.code}
      <p>{together.friends.length ? t('Reading together with {n}', { n: together.friends.map((f, i) => f.name.trim() || t('Friend {n}', { n: i + 1 })).join(', ') }) : t('Waiting for your friend. Send them the link, or read out the code.')}</p>
      <p class="code" aria-label={t('Reading code')}>{together.code}</p>
      <div class="two">
        <button class="go" onclick={() => { together.ask = true; read(); }}>{t('Open the chapter')}</button>
        <button class="ghost" onclick={leaveRoom}>{t('Stop reading together')}</button>
      </div>
    {:else}
      <p>{t('Open the same chapter and see each other’s highlights as you make them. Locked with your code, gone when you leave.')}</p>
      {#if typing}
        <form class="two" onsubmit={join}>
          <input bind:value={typed} placeholder={t('Reading code')} aria-label={t('Reading code')} autocomplete="off" autocapitalize="characters" />
          <button class="go" disabled={busy || !typed.trim()}>{t('Join')}</button>
        </form>
      {:else}
        <div class="two">
          <button class="go" disabled={busy} onclick={start}>{t('Start reading together')}</button>
          <button class="ghost" onclick={() => (typing = true)}>{t('Join with a code')}</button>
        </div>
      {/if}
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
    {/if}
  </section>

  <h2>{t('Your groups')}</h2>
  {#if groups.length}
    <nav aria-label={t('Your groups')}>
      {#each groups as g, i (g.key)}
        <button class="row" style="--i: {i}" onclick={() => openPlan(g.key)}>
          <strong>{g.title}</strong>
          <span>{readers(g.counts) || t('A plan read with others')}</span>
        </button>
      {/each}
    </nav>
  {:else}
    <p class="quiet">{t('Share a reading plan with a church or small group, and everyone reads the same passages each day.')}</p>
  {/if}
  <button class="link" onclick={() => openPlan(null)}>{t('Start a group plan')}</button>

  <h2>{t('Shared with you')}</h2>
  {#if followed.length}
    <nav aria-label={t('Shared with you')}>
      {#each followed as s, i (s.id)}
        <button class="row" style="--i: {i}" onclick={() => openStudy(s.id)}>
          <strong>{s.title}</strong>
          <span>{t('A study of {n} passages', { n: s.steps.length })}</span>
        </button>
      {/each}
    </nav>
  {:else}
    <p class="quiet">{t('Studies, lists and notes others send you by a branded4life.net link show here once you open them.')}</p>
  {/if}
  <button class="link" onclick={() => openStudy(null)}>{t('Your studies')}</button>
</div>

<style>
  .friend {
    margin-top: var(--space-4);
    padding: var(--space-5);
    border-radius: 24px;
    border: 1px solid color-mix(in srgb, var(--glow) 40%, transparent);
    background: linear-gradient(135deg, color-mix(in srgb, var(--glow) 20%, transparent), color-mix(in srgb, var(--accent) 6%, transparent));
  }
  .friend p {
    margin: var(--space-2) 0 var(--space-4);
    line-height: 1.5;
    color: color-mix(in srgb, var(--text) 85%, var(--muted));
  }
  .pg h2.big {
    margin: 0;
    font-family: var(--heading-font), serif;
    font-size: 1.6rem;
    font-weight: 400;
    letter-spacing: 0;
    text-transform: none;
    color: var(--text);
  }
  .code {
    font-family: var(--reading-font);
    font-size: 1.5rem !important;
    letter-spacing: 0.12em;
    color: var(--accent) !important;
  }
  .two {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-3);
  }
  .two > * {
    flex: 1 1 200px;
  }
  .pg h2:not(.big) {
    margin-top: var(--space-6);
  }
  .go,
  .ghost {
    min-height: 48px;
    padding: 0 var(--space-5);
    border-radius: 999px;
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  .go {
    border: none;
    background: var(--accent);
    color: var(--base);
  }
  .go:disabled {
    opacity: 0.5;
  }
  .ghost {
    border: 1px solid color-mix(in srgb, var(--text) 30%, transparent);
    background: none;
    color: var(--text);
  }
  input {
    min-height: 48px;
    padding: 0 var(--space-4);
    border-radius: 14px;
    border: 1px solid var(--line);
    background: var(--base);
    color: var(--text);
    font: inherit;
    letter-spacing: 0.08em;
  }
  .problem {
    color: var(--accent) !important;
  }
  .link {
    min-height: 44px;
    margin-top: var(--space-2);
    padding: 0;
    border: none;
    background: none;
    color: var(--accent);
    font: inherit;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
  }
  /* New look: the friend card is the page's centrepiece, with two rings of
     light pulsing out like presence. */
  :global(html[data-look='new']) .friend {
    position: relative;
    overflow: hidden;
    isolation: isolate;
    padding: var(--space-6) var(--space-5);
    border-radius: 28px;
    border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line));
    background: radial-gradient(80% 60% at 85% 0%, color-mix(in srgb, var(--glow) 24%, transparent), transparent 70%), var(--surface);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--accent) 35%, transparent), var(--elev-2);
  }
  :global(html[data-look='new']) .friend::before,
  :global(html[data-look='new']) .friend::after {
    content: '';
    position: absolute;
    right: -60px;
    top: -60px;
    width: 220px;
    height: 220px;
    z-index: -1;
    border-radius: 50%;
    border: 1px solid color-mix(in srgb, var(--accent) 50%, transparent);
    animation: presence 3.6s cubic-bezier(0.22, 1, 0.36, 1) infinite;
  }
  :global(html[data-look='new']) .friend::after {
    animation-delay: 1.8s;
  }
  @keyframes presence {
    from {
      transform: scale(0.3);
      opacity: 0.9;
    }
    to {
      transform: scale(1.6);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html[data-look='new']) .friend::before,
    :global(html[data-look='new']) .friend::after {
      animation: none;
      opacity: 0.3;
    }
  }
  .messages { inline-size: 100%; display: flex; align-items: center; gap: 14px; margin: 8px 0 20px; padding: 16px; border-radius: 22px; border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--line)); background: radial-gradient(120% 120% at 0% 0%, color-mix(in srgb, var(--accent) 26%, transparent), transparent 60%), var(--surface); color: var(--text); font: inherit; text-align: start; cursor: pointer; transition: transform 0.15s; }
  .messages:active { transform: scale(0.98); }
  .messages .glyph { flex: none; inline-size: 48px; block-size: 48px; border-radius: 16px; display: grid; place-items: center; font-size: 1.4rem; background: var(--accent); color: var(--base); box-shadow: 0 8px 30px -10px var(--accent); }
  .messages .words { flex: 1; display: grid; gap: 2px; }
  .messages .words strong { font-size: 1.15rem; }
  .messages .words span { color: var(--muted); font-size: 0.9rem; }
  .messages .count { min-inline-size: 26px; block-size: 26px; padding: 0 8px; border-radius: 999px; display: grid; place-items: center; background: var(--accent); color: var(--base); font-weight: 800; font-size: 0.8rem; }
</style>
