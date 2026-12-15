<script lang="ts">
  // The jump-to-anything menu: a verse, a book, any page, or a quick action,
  // from one field. Opens from the search button, Ctrl+K or ⌘K, / or g.
  // Nothing typed here is saved or sent; only the last few picks are kept, on this device.
  import { tick } from 'svelte';
  import { t } from './i18n/index.svelte';
  import type { Book } from './data';
  import type { Place } from './settings.svelte';
  import { reference } from './search';
  import { placeName } from './refs';
  import { PAGES, PARTS, fit, type Part } from './menu';

  let {
    open = $bindable(false),
    books,
    go,
    show,
    search,
    actions,
  }: {
    open?: boolean;
    books: Book[];
    go: (p: Place) => void;
    show: (view: string) => void;
    /** Search every verse for these words, on the Search page. */
    search: (words: string) => void;
    /** Quick actions: change the look, the reading display, Siege. */
    actions: { id: string; title: string; run: () => void; hint?: string }[];
  } = $props();

  type Row = { id: string; group: string; title: string; detail?: string; icon: 'verse' | 'book' | 'action' | 'search' | 'recent' | Part; run: () => void };

  const RECENT_KEY = 'b4l.menu.recent';
  let dialog: HTMLDialogElement | undefined = $state();
  let field: HTMLInputElement | undefined = $state();
  let list: HTMLUListElement | undefined = $state();
  let text = $state('');
  let active = $state(0);
  let closing = $state(false);
  let opener: Element | null = null;
  let recent: string[] = $state(readRecent());

  function readRecent(): string[] {
    try {
      const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 5) : [];
    } catch {
      return [];
    }
  }
  function remember(id: string) {
    recent = [id, ...recent.filter((x) => x !== id)].slice(0, 5);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
    } catch {}
  }

  const pageRow = (p: (typeof PAGES)[number]): Row => ({
    id: `page:${p.view}`,
    group: t(PARTS[p.part]),
    title: t(p.title),
    detail: t(PARTS[p.part]),
    icon: p.part,
    run: () => show(p.view),
  });
  const bookRow = (b: Book, chapter = 1): Row => ({
    id: `book:${b.id}`,
    group: t('Books'),
    title: b.name,
    detail: b.chapters > 1 ? t('{n} chapters', { n: b.chapters }) : undefined,
    icon: 'book',
    run: () => go({ book: b.id, chapter }),
  });
  const actionRow = (a: (typeof actions)[number]): Row => ({ id: `action:${a.id}`, group: t('Actions'), title: a.title, detail: a.hint, icon: 'action', run: a.run });

  /** Rows that can come back as "recent", by id. */
  function byId(id: string): Row | null {
    const [kind, key] = [id.slice(0, id.indexOf(':')), id.slice(id.indexOf(':') + 1)];
    if (kind === 'page') {
      const p = PAGES.find((x) => x.view === key);
      return p ? pageRow(p) : null;
    }
    if (kind === 'book') {
      const b = books.find((x) => String(x.id) === key);
      return b ? bookRow(b) : null;
    }
    if (kind === 'action') {
      const a = actions.find((x) => x.id === key);
      return a ? actionRow(a) : null;
    }
    return null;
  }

  const rows: Row[] = $derived.by(() => {
    const q = text.trim();
    if (!q) {
      const back = recent.map(byId).filter((r): r is Row => !!r).map((r) => ({ ...r, group: t('Recent'), icon: 'recent' as const }));
      const starts = ['read', 'today', 'explore', 'search', 'plans', 'mine'].map((v) => pageRow(PAGES.find((p) => p.view === v)!));
      const seen = new Set(back.map((r) => r.id));
      return [...back, ...starts.filter((r) => !seen.has(r.id)).map((r) => ({ ...r, group: t('Go to') })), ...actions.slice(0, 4).map(actionRow)];
    }
    const out: Row[] = [];
    const place = reference(q, books);
    if (place && /\d/.test(q)) {
      const name = `${placeName(place, books)}${place.verse ? `:${place.verse}` : ''}`;
      out.push({ id: 'verse', group: t('Go to'), title: name, detail: t('Bible'), icon: 'verse', run: () => go(place) });
    }
    const scored = <T,>(items: T[], name: (x: T) => string[], limit: number) =>
      items
        .map((x) => ({ x, s: Math.max(...name(x).map((n) => fit(n, q))) }))
        .filter((r) => r.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, limit)
        .map((r) => r.x);
    const bookWords = q.replace(/\s+\d+([:.]\d+)?$/, '');
    if (!(place && /\d/.test(q))) for (const b of scored(books, (b) => [b.name, b.code], 4)) out.push(bookRow(b));
    else for (const b of scored(books, (b) => [b.name], 3)) if (b.id !== place.book) out.push(bookRow(b));
    if (bookWords !== q && !place) for (const b of scored(books, (b) => [b.name], 2)) if (!out.some((r) => r.id === `book:${b.id}`)) out.push(bookRow(b));
    for (const p of scored(PAGES, (p) => [t(p.title), p.title, ...(p.also ?? '').split(' ')], 6)) out.push(pageRow(p));
    for (const a of scored(actions, (a) => [a.title], 3)) out.push(actionRow(a));
    out.push({ id: 'search', group: t('Search'), title: t('Search the Bible for “{words}”', { words: q }), icon: 'search', run: () => search(q) });
    return out;
  });

  // The groups, in the order their first row comes.
  const groups = $derived.by(() => {
    const g: { name: string; rows: { row: Row; i: number }[] }[] = [];
    rows.forEach((row, i) => {
      const last = g[g.length - 1];
      if (last && last.name === row.group) last.rows.push({ row, i });
      else g.push({ name: row.group, rows: [{ row, i }] });
    });
    return g;
  });

  $effect(() => {
    void text;
    active = 0;
  });

  // The glow behind the chosen row glides to it, rather than jumping.
  let glow = $state({ y: 0, h: 0, on: false });
  $effect(() => {
    void rows;
    const i = active;
    void tick().then(() => {
      const el = list?.querySelector<HTMLElement>(`[data-i="${i}"]`);
      if (!el) return (glow = { ...glow, on: false });
      glow = { y: el.offsetTop, h: el.offsetHeight, on: true };
      el.scrollIntoView({ block: 'nearest' });
    });
  });

  $effect(() => {
    if (!dialog) return;
    if (open && !dialog.open) {
      opener = document.activeElement;
      text = '';
      recent = readRecent();
      closing = false;
      dialog.showModal();
      void tick().then(() => field?.focus());
    } else if (!open && dialog.open) {
      shut();
    }
  });

  function shut() {
    if (!dialog?.open || closing) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    closing = true;
    setTimeout(
      () => {
        dialog?.close();
        closing = false;
        open = false;
        if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
      },
      reduce ? 0 : 140,
    );
  }

  function choose(i: number) {
    const row = rows[i];
    if (!row) return;
    if (row.id.includes(':')) remember(row.id);
    shut();
    row.run();
  }

  function keys(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      active = (active + 1) % rows.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      active = (active - 1 + rows.length) % rows.length;
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(active);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      shut();
    }
  }

  // Other screens (Explore's search field) ask for the menu with this event.
  $effect(() => {
    const want = () => (open = true);
    window.addEventListener('b4l:menu', want);
    return () => window.removeEventListener('b4l:menu', want);
  });

  function anywhere(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      open ? shut() : (open = true);
      return;
    }
    const el = e.target as HTMLElement | null;
    if (open || e.metaKey || e.ctrlKey || e.altKey) return;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (e.key === '/' || e.key === 'g') {
      e.preventDefault();
      open = true;
    }
  }

  const ICONS: Record<Row['icon'], string> = {
    verse: 'M5 4h10l4 4v12H5z M15 4v4h4 M8 12h8 M8 16h5',
    book: 'M2 5c3-1.5 7-1.5 10 1 3-2.5 7-2.5 10-1v14c-3-1.5-7-1.5-10 1-3-2.5-7-2.5-10-1z M12 6v14',
    bible: 'M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M4 18a2 2 0 0 1 2-2h12 M11 7v6 M9 9h4',
    study: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z m3.5 5.5-2 5-5 2 2-5z',
    library: 'M4 4h3v16H4z M9 4h3v16H9z M14.5 4.5l2.8-.7 3.7 15.5-2.8.7z',
    together: 'M9 4.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5 M17 6.5a2.5 2.5 0 1 0 0 5 M15 14.2c3 0 5.5 1.8 5.5 4.8',
    you: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 21c0-4 3.6-7 8-7s8 3 8 7',
    action: 'M13 3 5 14h6l-1 7 8-11h-6z',
    search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z m5 11.5 5 5',
    recent: 'M12 7v5l3 2 M3.5 12a8.5 8.5 0 1 0 2.5-6 M3 4v4h4',
  };
  const id = (i: number) => `menu-row-${i}`;
</script>

<svelte:window onkeydown={anywhere} />

<dialog
  bind:this={dialog}
  class="menu"
  class:closing
  aria-label={t('Search everything')}
  oncancel={(e) => {
    e.preventDefault();
    shut();
  }}
  onclick={(e) => e.target === dialog && shut()}
>
  <div class="panel">
    <label class="field">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
      <span class="sr">{t('Search everything')}</span>
      <input
        bind:this={field}
        bind:value={text}
        onkeydown={keys}
        placeholder={t('Type a verse, a page or a book')}
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        enterkeyhint="go"
        role="combobox"
        aria-expanded="true"
        aria-controls="menu-rows"
        aria-activedescendant={rows.length ? id(active) : undefined}
      />
      <button class="esc" type="button" onclick={shut}>{t('Close')}</button>
    </label>
    <div class="scroll">
      <ul id="menu-rows" role="listbox" bind:this={list} aria-label={t('Search everything')}>
        <li class="glow" class:on={glow.on} style:translate={`0 ${glow.y}px`} style:height={`${glow.h}px`} aria-hidden="true" role="presentation"></li>
        {#each groups as g (g.name + g.rows[0].i)}
          <li class="group" role="presentation">{g.name}</li>
          {#each g.rows as { row, i } (row.id + i)}
            <!-- svelte-ignore a11y_click_events_have_key_events (the field above moves and opens the rows from the keyboard) -->
            <li
              id={id(i)}
              data-i={i}
              role="option"
              aria-selected={i === active}
              class="row"
              class:active={i === active}
              onpointermove={() => (active = i)}
              onclick={() => choose(i)}
            >
              <svg class="ico" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={ICONS[row.icon]} /></svg>
              <span class="title">{row.title}</span>
              {#if row.detail && row.detail !== row.title}<span class="detail">{row.detail}</span>{/if}
              <svg class="enter" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M20 5v7a3 3 0 0 1-3 3H5 m4-4-4 4 4 4" /></svg>
            </li>
          {/each}
        {/each}
      </ul>
    </div>
    <p class="keys" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> {t('Move')} <kbd>↵</kbd> {t('Open')} <kbd>esc</kbd> {t('Close')}</p>
  </div>
</dialog>

<style>
  .menu {
    padding: 0;
    margin: 0;
    border: none;
    background: none;
    max-width: none;
    max-height: none;
    width: 100%;
    height: 100%;
    color: var(--text);
    overflow: hidden;
  }
  .menu::backdrop {
    background: color-mix(in srgb, var(--base) 55%, transparent);
    backdrop-filter: blur(6px) saturate(0.9);
    -webkit-backdrop-filter: blur(6px) saturate(0.9);
    animation: fade var(--dur-2) var(--ease-out);
  }
  .menu.closing::backdrop {
    opacity: 0;
    transition: opacity 140ms ease-in;
  }
  .panel {
    position: absolute;
    left: 50%;
    top: max(12vh, env(safe-area-inset-top));
    translate: -50% 0;
    width: min(640px, calc(100% - 24px));
    max-height: min(560px, 76dvh);
    display: flex;
    flex-direction: column;
    border-radius: var(--radius-lg);
    border: 1px solid color-mix(in srgb, var(--line) 90%, var(--accent) 10%);
    background: var(--raised);
    box-shadow: var(--elev-3), inset 0 1px 0 color-mix(in srgb, var(--text) 6%, transparent);
    overflow: hidden;
    transform-origin: 50% 0;
    animation: arrive var(--dur-2) var(--ease-out);
  }
  .closing .panel {
    opacity: 0;
    transform: scale(0.98) translateY(-4px);
    transition:
      opacity 140ms ease-in,
      transform 140ms ease-in;
  }
  /* Bold pass: the menu drops out of a warm haze, lit along its edges, and
     its rows cascade in. */
  .menu::backdrop {
    background:
      radial-gradient(70% 45% at 50% 10%, color-mix(in srgb, var(--glow) 24%, transparent), transparent 70%),
      color-mix(in srgb, var(--base) 70%, transparent);
    backdrop-filter: blur(14px) saturate(1.1);
    -webkit-backdrop-filter: blur(14px) saturate(1.1);
  }
  .panel {
    background:
      radial-gradient(80% 140px at 50% 0, color-mix(in srgb, var(--glow) 14%, transparent), transparent 100%),
      var(--raised);
    border-color: color-mix(in srgb, var(--accent) 30%, var(--line));
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--accent) 45%, transparent),
      0 30px 80px -20px color-mix(in srgb, var(--glow) 40%, transparent),
      var(--elev-3);
    animation: arrive 520ms cubic-bezier(0.2, 1.2, 0.35, 1);
  }
  .panel :global([role='option']) {
    animation: cascade 520ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
  }
  .panel :global([role='option']:nth-child(2)) { animation-delay: 30ms; }
  .panel :global([role='option']:nth-child(3)) { animation-delay: 60ms; }
  .panel :global([role='option']:nth-child(4)) { animation-delay: 90ms; }
  .panel :global([role='option']:nth-child(5)) { animation-delay: 120ms; }
  .panel :global([role='option']:nth-child(n + 6)) { animation-delay: 150ms; }
  @keyframes cascade {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .panel,
    .panel :global([role='option']) {
      animation: none;
    }
  }
  @keyframes arrive {
    from {
      opacity: 0;
      transform: scale(0.92) translateY(-24px);
      filter: blur(10px);
    }
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  .field {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: 0 var(--space-3) 0 var(--space-4);
    border-bottom: 1px solid var(--line);
  }
  .field > svg {
    flex: none;
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.7;
    stroke-linecap: round;
  }
  input {
    flex: 1;
    min-width: 0;
    min-height: 58px;
    border: none;
    background: none;
    color: var(--text);
    font: inherit;
    font-size: 1.12rem;
    caret-color: var(--accent);
  }
  input:focus {
    outline: none;
  }
  input::placeholder {
    color: var(--muted);
  }
  .esc {
    flex: none;
    min-height: 36px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: none;
    color: var(--muted);
    font: inherit;
    font-size: 0.82rem;
    cursor: pointer;
    transition:
      color var(--dur-1),
      border-color var(--dur-1);
  }
  .esc:hover {
    color: var(--text);
    border-color: color-mix(in srgb, var(--text) 30%, var(--line));
  }
  .scroll {
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: var(--space-2);
    scrollbar-width: thin;
    scrollbar-color: var(--line) transparent;
  }
  ul {
    position: relative;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .group {
    padding: var(--space-3) var(--space-3) var(--space-1);
    font-size: 0.74rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: color-mix(in srgb, var(--accent) 80%, var(--muted));
  }
  .group:first-of-type {
    padding-top: var(--space-1);
  }
  .row {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-height: 46px;
    padding: 0 var(--space-3);
    border-radius: 12px;
    cursor: pointer;
    color: color-mix(in srgb, var(--text) 88%, var(--muted));
    transition: color var(--dur-1);
  }
  .row.active {
    color: var(--text);
  }
  .ico {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0.7;
  }
  .row.active .ico {
    stroke: var(--accent);
    opacity: 1;
  }
  .title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    flex: none;
    font-size: 0.82rem;
    color: var(--muted);
  }
  .enter {
    flex: none;
    fill: none;
    stroke: var(--accent);
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: 0;
    transform: translateX(-4px);
    transition:
      opacity var(--dur-1),
      transform var(--dur-1) var(--ease-out);
  }
  .row.active .enter {
    opacity: 1;
    transform: none;
  }
  /* One warm light that slides to the chosen row. */
  .glow {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    border-radius: 12px;
    background: color-mix(in srgb, var(--accent) 12%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 22%, transparent);
    opacity: 0;
    transition:
      translate var(--dur-2) var(--ease-out),
      height var(--dur-2) var(--ease-out),
      opacity var(--dur-1);
    pointer-events: none;
  }
  .glow.on {
    opacity: 1;
  }
  .keys {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0;
    padding: var(--space-2) var(--space-4);
    border-top: 1px solid var(--line);
    font-size: 0.78rem;
    color: var(--muted);
  }
  kbd {
    display: inline-grid;
    place-items: center;
    min-width: 22px;
    height: 22px;
    padding: 0 5px;
    border-radius: 6px;
    border: 1px solid var(--line);
    background: var(--surface);
    font: inherit;
    font-size: 0.72rem;
  }
  kbd + kbd {
    margin-left: -2px;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  /* On a phone the menu is a sheet from the top, and the key hints go. */
  @media (max-width: 640px) {
    .panel {
      top: max(8px, env(safe-area-inset-top));
      width: calc(100% - 16px);
      max-height: calc(100dvh - 16px - env(safe-area-inset-top));
    }
    .keys {
      display: none;
    }
  }
  @media (hover: none) {
    .keys {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .panel,
    .menu::backdrop {
      animation: none;
    }
    .glow {
      transition: opacity var(--dur-1);
    }
  }
</style>
