<script lang="ts">
  // Explore: six doors, and one page behind each. A door's sections are a row
  // of names at the top, so every page is two taps away and no list is long.
  import { t } from './i18n/index.svelte';
  import { at } from './base';
  import { cardsOf, DOORS, leaf, openDoor, type Leaf } from './doors';
  import { firstTips, g } from './guide/guide.svelte';
  import { settings } from './settings.svelte';
  import { onShelf, pin, shelf } from './shelf.svelte';

  let {
    open,
    opened = null,
    onopen,
    hidden = () => false,
  }: {
    open: (view: string, key?: string | null) => void;
    opened?: string | null;
    onopen: (door: string | null) => void;
    /** Pages this visitor is not offered. */
    hidden?: (view: string) => boolean;
  } = $props();

  const here = $derived(openDoor(opened));
  const pagesOf = (views: string[]) => views.filter((v) => !hidden(v)).map((v) => leaf(v)).filter((x): x is Leaf => !!x);
  const kept = $derived(pagesOf(onShelf()));
  const go = (v: string) => {
    const [view, key] = v.split('/');
    open(view, key ?? null);
  };
  const sections = $derived(here ? here.door.sections.filter((s) => s === here.section || !settings.hide.includes(`${here.door.key}.${s.key}`)) : []);
  const doors = $derived(DOORS.filter((d) => !d.sections.every((s) => settings.hide.includes(`${d.key}.${s.key}`))));
  let tips: string[] = $state([]);
  $effect(() => {
    const key = here?.door.key;
    if (key) tips = firstTips(key);
  });
  let names: HTMLElement | undefined = $state();
  // The open section's name is scrolled into its row, without moving the page.
  $effect(() => {
    const on = here && names?.querySelector<HTMLElement>('[aria-current]');
    if (on && names) names.scrollTo({ left: on.offsetLeft - names.clientWidth / 2 + on.offsetWidth / 2 });
  });
</script>

{#snippet card(p: Leaf)}
  <li class="line">
    <button class="page" onclick={() => go(p.view)}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={p.icon} /></svg>
      <span><strong>{t(p.title)}</strong><span class="under">{t(p.under)}</span></span>
    </button>
    <button class="pin" aria-pressed={shelf.pins.includes(p.view)} aria-label={t('Keep {page} on my shelf', { page: t(p.title) })} onclick={() => pin(p.view)}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 4h10v16l-5-4-5 4z" /></svg>
    </button>
  </li>
{/snippet}

{#if here}
  <div class="pg inside">
    <header style={settings.lowData ? '--art: none' : `--art: url(${at(`data/art/hero/${here.door.art}.webp`)})`}>
      <button class="back" onclick={() => onopen(null)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{t('Explore')}
      </button>
      <h1>{t(here.door.title)}</h1>
    </header>
    <nav class="names" aria-label={t(here.door.title)} bind:this={names}>
      {#each sections as s (s.key)}
        <button aria-current={s === here.section ? 'true' : undefined} onclick={() => onopen(`${here.door.key}.${s.key}`)}>{t(s.title)}</button>
      {/each}
    </nav>
    {#if tips.length}
      <aside class="tips">
        {#each tips as tip (tip)}<p>{g(tip)}</p>{/each}
        <button onclick={() => (tips = [])}>{t('Got it')}</button>
      </aside>
    {/if}
    {#key here.section.key}
      <ul class="pages">
        {#each cardsOf(here.section).filter((p) => !hidden(p.view)) as p (p.view)}{@render card(p)}{/each}
      </ul>
    {/key}
  </div>
{:else}
  <div class="pg front">
    <h1>{t('Explore')}</h1>
    <button class="find" onclick={() => window.dispatchEvent(new CustomEvent('b4l:menu'))}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>
      {t('What do you need? Try “can’t sleep”')}
    </button>
    <nav class="doors" aria-label={t('Explore')}>
      {#each doors as d, i (d.key)}
        <button class="door" style="--i: {i}; --lit: {d.lit ?? 1}" onclick={() => onopen(d.key)}>
          {#if !settings.lowData}<img src={at(`data/art/hero/${d.art}.webp`)} alt="" decoding="async" />{/if}
          <span class="words"><strong>{t(d.title)}</strong><span>{t(d.under)}</span></span>
        </button>
      {/each}
    </nav>
    {#if kept.length}
      <h2 class="shelf">{t('My shelf')}</h2>
      <nav class="kept" aria-label={t('My shelf')}>
        {#each kept as p (p.view)}
          <button onclick={() => go(p.view)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={p.icon} /></svg>{t(p.title)}</button>
        {/each}
      </nav>
    {/if}
  </div>
{/if}

<style>
  svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  button {
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  h1 {
    margin-top: var(--space-2);
  }
  .find {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    min-height: 56px;
    margin-bottom: var(--space-4);
    padding: 0 var(--space-4);
    border: 1px solid color-mix(in srgb, var(--accent) 24%, var(--line));
    border-radius: var(--radius);
    background: var(--raised, var(--surface));
    color: var(--muted);
  }
  .front .shelf {
    margin: var(--space-5) 0 var(--space-2);
    font-size: 1rem;
    letter-spacing: 0;
    text-transform: none;
    color: var(--text);
  }
  .kept,
  .names {
    display: flex;
    gap: var(--space-2);
    margin: 0 calc(-1 * var(--space-5)) var(--space-5);
    padding: 2px var(--space-5);
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  .kept button {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-2);
    min-height: 48px;
    padding: 0 var(--space-4) 0 var(--space-3);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--surface);
    white-space: nowrap;
  }
  .kept svg,
  .page svg {
    color: var(--accent);
  }

  .doors {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }
  .door {
    position: relative;
    display: grid;
    align-content: end;
    min-height: clamp(148px, 19.5dvh, 200px);
    padding: 0;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--accent) 16%, transparent);
    border-radius: var(--radius-lg);
    background: #0b0908;
    color: #f6ecdc;
    isolation: isolate;
    transition: transform var(--dur-1) var(--ease-out);
    animation: door 700ms cubic-bezier(0.22, 1, 0.36, 1) both;
    animation-delay: calc(var(--i) * 45ms);
  }
  .door:active {
    transform: scale(0.97);
  }
  .door img {
    position: absolute;
    inset: 0;
    z-index: -2;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 28%;
    filter: sepia(0.45) brightness(var(--lit, 1.05)) contrast(1.08);
  }
  .door::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    background: linear-gradient(to top, rgb(11 9 8 / 0.96) 26%, rgb(11 9 8 / 0.72) 50%, transparent 82%);
  }
  .words {
    display: grid;
    gap: 3px;
    padding: var(--space-3) 14px;
  }
  .words strong {
    font-family: var(--reading-font);
    font-size: 1.5rem;
    font-weight: 400;
    line-height: 1.05;
  }
  .words span {
    color: #d9ccb9;
    font-size: 0.86rem;
    line-height: 1.3;
  }
  /* The light under each door, once, as Explore opens. */
  @keyframes door {
    from {
      clip-path: inset(0 0 100% 0 round var(--radius-lg));
      filter: brightness(2.2);
    }
    to {
      clip-path: inset(0 0 0 0 round var(--radius-lg));
      filter: none;
    }
  }

  .inside header {
    position: relative;
    display: grid;
    align-content: end;
    min-height: 196px;
    margin: calc(-1 * var(--space-5)) calc(-1 * var(--space-5)) var(--space-3);
    padding: var(--space-4) var(--space-5) 0;
    background:
      linear-gradient(to top, var(--base) 4%, color-mix(in srgb, var(--base) 45%, transparent) 60%, color-mix(in srgb, var(--base) 20%, transparent)),
      var(--art) 50% 28% / cover;
  }
  .inside h1 {
    margin: 0;
  }
  .inside .back {
    position: absolute;
    top: var(--space-3);
    left: var(--space-4);
    padding: 0 var(--space-4) 0 var(--space-3);
    border-radius: 999px;
    background: color-mix(in srgb, var(--base) 78%, transparent);
    color: var(--text);
  }
  .names {
    position: sticky;
    top: var(--bar, 0px);
    z-index: 3;
    margin-bottom: var(--space-3);
    padding-block: var(--space-2);
    background: var(--base);
  }
  .names button {
    flex: none;
    min-height: 46px;
    padding: 0 var(--space-4);
    border: 1px solid var(--line);
    border-radius: 999px;
    background: transparent;
    white-space: nowrap;
  }
  .names button[aria-current] {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--base);
    font-weight: 600;
  }
  .tips {
    display: grid;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
    padding: var(--space-4);
    border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line));
    border-radius: var(--radius);
  }
  .tips p {
    margin: 0;
  }
  .tips button {
    justify-self: start;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent);
    font-weight: 600;
  }
  .pages {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
    animation: turn var(--dur-2) var(--ease-out);
  }
  @keyframes turn {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
  .line {
    display: flex;
    border: 1px solid color-mix(in srgb, var(--accent) 12%, var(--line));
    border-radius: var(--radius);
    background: var(--surface);
  }
  .page {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-4);
    min-width: 0;
    min-height: 72px;
    padding: var(--space-3) 0 var(--space-3) var(--space-4);
    border: 0;
    background: none;
  }
  .page > span {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .page strong {
    font-family: var(--reading-font);
    font-size: 1.16rem;
    font-weight: 500;
    line-height: 1.2;
  }
  .page .under {
    color: var(--muted);
    font-size: 0.92rem;
    line-height: 1.35;
  }
  .pin {
    flex: none;
    width: 52px;
    padding: 0;
    display: grid;
    place-items: center;
    border: 0;
    background: none;
    color: var(--muted);
  }
  .pin[aria-pressed='true'] {
    color: var(--accent);
  }
  .pin[aria-pressed='true'] path {
    fill: currentColor;
  }
  .page:active,
  .names button:active,
  .kept button:active {
    opacity: 0.7;
  }

  /* Large text: one door to a row, so that no name is cut. */
  @media (max-width: 19em) {
    .doors {
      grid-template-columns: 1fr;
    }
  }
  @media (min-width: 720px) {
    .doors {
      grid-template-columns: repeat(3, 1fr);
    }
    .door {
      min-height: 240px;
    }
    .pages {
      grid-template-columns: 1fr 1fr;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .door,
    .pages {
      animation: none;
    }
  }
</style>
