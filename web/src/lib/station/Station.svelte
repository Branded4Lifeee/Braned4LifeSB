<script lang="ts">
  // The station's own page: the day as the dial of an old radio, with the
  // needle where the clock is, in station time.
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { t } from '../i18n/index.svelte';
  import { at } from '../base';
  import { current, hourThere, play, radio, stop, watch } from './station.svelte';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  $effect(watch);

  const shows = $derived(radio.told?.shows ?? []);
  const on = $derived((void radio.now, current()));
  const hour = $derived(radio.now ? hourThere(radio.now) : 5);
  /** How far along the dial an hour is: it runs from five to five. */
  const along = (h: number) => (((h - 5 + 24) % 24) / 24) * 100;
  const showNow = $derived(shows.filter((s) => along(s.from) <= along(hour)).at(-1));
  const next = $derived((radio.told?.on ?? []).filter((p) => p.start > radio.now && p.what !== 'opening').slice(0, 4));
  const away = $derived(radio.state === 'off' || radio.state === 'lost');

  const clock = (h: number) => {
    const m = Math.floor((h % 1) * 60);
    const n = Math.floor(h);
    return `${n % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${n < 12 ? 'AM' : 'PM'}`;
  };
  const DAYS = $derived([t('Sundays'), t('Mondays'), t('Tuesdays'), t('Wednesdays'), t('Thursdays'), t('Fridays'), t('Saturdays')]);
  function read(ref: string) {
    const [code, place] = ref.split(' ');
    const book = books.find((b) => b.code === code);
    if (book) go({ book: book.id, chapter: Number(place.split(':')[0]) } as Place);
  }
</script>

<section class="station" class:live={radio.state === 'on'} aria-label="Radio Branded">
  <svg class="land" viewBox="0 0 800 260" preserveAspectRatio="xMinYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="rb-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#160d0b" /><stop offset="0.55" stop-color="#4a1a10" /><stop offset="0.86" stop-color="#c4481a" /><stop offset="1" stop-color="#f0a042" /></linearGradient>
    </defs>
    <rect width="800" height="260" fill="url(#rb-sky)" />
    <path d="M0 196 60 168 118 180 176 132 214 148 262 104 318 140 352 126 410 164 470 140 520 158 584 118 640 150 700 134 760 166 800 156V260H0Z" fill="#4b1c14" />
    <path d="M0 222 90 204 200 216 330 198 460 214 600 200 720 214 800 204V260H0Z" fill="#260f0b" />
    <g fill="#120807">
      <path d="M0 238Q200 226 400 236T800 232V260H0Z" />
      <path d="M121 240V150q0-9 8-9t8 9v36h11v-19q0-7 6-7t6 7v31h-23v42z M121 208H98v-32q0-7 6-7t6 7v20h11z" />
      <path d="M668 238V182q0-6 5-6t5 6v19h7v-10q0-4 4-4t4 4v18h-15v29z M668 218h-14v-17q0-4 4-4t4 4v9h6z" />
      <!-- The mast -->
      <g transform="translate(-292 0)"><path d="M560 236 572 92h2l12 144h-3l-3-32h-14l-3 32zM566 196h14l-2-26h-10zM568 162h10l-2-24h-6zM570 130h6l-2-22z" /></g>
    </g>
    <circle class="lamp" cx="281" cy="90" r="3.6" fill="#ff5a2a" />
  </svg>

  <div class="front">
    <h1>Radio Branded</h1>
    <p class="tag">{t('Rough road gospel radio. Scripture, day and night, for people with a past.')}</p>

    <div class="deck">
      <button class="go" onclick={() => (away ? play() : stop())}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{#if away}<path d="M7 4.5v15l13-7.5z" />{:else}<rect x="6" y="6" width="12" height="12" rx="1.5" />{/if}</svg>
        {away ? t('Listen live') : t('Stop')}
      </button>
      <div class="now" aria-live="polite">
        {#if radio.state === 'joining'}<span>{t('Tuning in…')}</span>
        {:else if radio.state === 'lost'}<span>{t('The signal was lost. Try again.')}</span>
        {:else if radio.problem}<span>{radio.problem}</span>
        {:else if on}<span>{on.show}</span><strong>{on.title}</strong>{#if on.ref}<button onclick={() => read(on.ref)}>{t('Read along')}</button>{/if}{/if}
      </div>
    </div>

    <div class="dial" aria-hidden="true">
      {#each Array.from({ length: 49 }, (_, i) => i) as i}<i class:tall={i % 6 === 0} style="left:{(i / 48) * 100}%"></i>{/each}
      {#each [5, 11, 17, 23] as h}<b style="left:{along(h)}%">{clock(h)}</b>{/each}
      <em style="left:{along(hour)}%"></em>
    </div>
    <p class="time">{t('Station time: {time}', { time: clock(hour) })}</p>
  </div>
</section>

<nav class="more" aria-label={t('More from the station')}>
  <a href={at('onair/whatwas')}>{t('What was that?')}</a><a href={at('onair/missed')}>{t('Missed it')}</a><a href={at('onair/prayerline')}>{t('The prayer line')}</a><a href={at('onair/dedicate')}>{t('Dedicate a psalm')}</a><a href={at('onair/roadstories')}>{t('Road stories')}</a>
</nav>

{#if radio.told}
  {#if next.length}
    <h2>{t('Coming up')}</h2>
    <ol class="next">{#each next as p (p.start)}<li><time>{clock(hourThere(p.start))}</time><span>{p.title}</span></li>{/each}</ol>
  {/if}
  <h2>{t('Every day')}</h2>
  <ul class="shows">
    {#each shows as s (s.id)}
      <li class:here={s.id === showNow?.id} aria-current={s.id === showNow?.id ? 'true' : undefined}><time>{clock(s.from)}</time><div><strong>{t(s.name)}</strong><span>{t(s.under)}</span></div></li>
    {/each}
  </ul>
  {#if radio.told.weekly.latest}
    <h2>{t('Every week')}</h2>
    <div class="weekly"><strong>{t(radio.told.weekly.name)}</strong><span>{t(radio.told.weekly.under)}</span>
      <p>{t('This week: {title}', { title: radio.told.weekly.latest })}</p>
      <p class="when">{radio.told.weekly.on.map((w) => `${DAYS[w.day]} ${clock(w.hour)}`).join(' · ')}</p>
    </div>
  {/if}
  <p class="quiet small">{t('All times are station time, seven hours behind UTC. Some of the voices are computer voices. The stream uses about 43 MB an hour.')}</p>
{/if}

<style>
  .station { position: relative; isolation: isolate; margin: var(--space-3) calc(-1 * var(--space-5)) 0; color: #f6e8cf; background: #160d0b; overflow: hidden; }
  @media (min-width: 680px) { .station { margin-inline: 0; border-radius: 14px; } }
  .land { position: absolute; inset: 0 0 auto; width: 100%; height: 300px; z-index: -1; }
  .lamp { opacity: 0.25; }
  .live .lamp { animation: lamp 2.2s steps(2, jump-none) infinite; }
  @keyframes lamp { from { opacity: 0.25; } to { opacity: 1; } }
  .front { padding: 26px var(--space-5) var(--space-5); }
  .front h1 { margin: 0 0 176px; color: #fff3dc; font-family: 'Zilla Slab', serif !important; font-weight: 600; font-size: clamp(2.9rem, 14vw, 5.2rem); line-height: 0.88; letter-spacing: -0.035em; max-width: 6ch; }
  .tag { margin: var(--space-5) 0 var(--space-5); font-family: 'Zilla Slab', serif; font-size: 1.2rem; line-height: 1.4; max-width: 34ch; }
  .deck { display: flex; align-items: center; gap: var(--space-4); flex-wrap: wrap; min-height: 84px; }
  .go { display: inline-flex; align-items: center; gap: 10px; min-height: 60px; padding: 0 26px 0 20px; border: 0; border-radius: 8px; background: #e2571f; color: #1a0a05; font: 600 1.18rem 'Zilla Slab', serif; cursor: pointer; transition: transform var(--dur-1) var(--ease-out); }
  .go:active { transform: scale(0.97); }
  .go svg { width: 26px; fill: currentColor; }
  .now { flex: 1 1 180px; display: grid; justify-items: start; line-height: 1.3; }
  .now span { color: #d8bf98; font-size: 0.95rem; }
  .now strong { font-family: 'Zilla Slab', serif; font-size: 1.35rem; }
  .now button { padding: 6px 0; min-height: 36px; border: 0; background: none; color: #f0a042; font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .dial { position: relative; height: 62px; margin: var(--space-4) 6px 0; border-bottom: 1px solid #6b4a33; }
  .dial i { position: absolute; bottom: 0; width: 1px; height: 10px; background: #96765a; }
  .dial i.tall { height: 20px; background: #d8bf98; }
  .dial b { position: absolute; top: 14px; padding-left: 6px; font: 500 0.82rem var(--ui-font); color: #d8bf98; white-space: nowrap; }
  .dial em { position: absolute; top: 0; bottom: -6px; width: 3px; margin-left: -1px; background: #e2571f; transition: left 1s linear; }
  .time { margin: 14px 0 0; color: #d8bf98; font-variant-numeric: tabular-nums; }
  .more { display: flex; flex-wrap: wrap; gap: 8px; margin: var(--space-4) 0 0; }
  .more a { display: inline-flex; align-items: center; min-height: 48px; padding: 0 16px; border: 1px solid var(--line); border-radius: 8px; background: var(--raised); color: var(--text); font-weight: 600; text-decoration: none; transition: transform var(--dur-1) var(--ease-out); }
  .more a:active { transform: scale(0.98); }
  ol, ul { list-style: none; margin: 0; padding: 0; }
  li { display: grid; grid-template-columns: 84px 1fr; gap: var(--space-3); padding: 12px 0; border-bottom: 1px solid color-mix(in srgb, var(--line) 55%, transparent); }
  time { color: var(--muted); font-variant-numeric: tabular-nums; }
  .shows div, .weekly { display: grid; gap: 2px; }
  .shows strong, .weekly strong { font-family: 'Zilla Slab', serif; font-size: 1.25rem; line-height: 1.2; }
  .shows span, .weekly span { color: var(--muted); }
  .here time, .here strong { color: var(--accent); }
  .weekly p { margin: 6px 0 0; }
  .weekly .when { color: var(--muted); margin: 0; }
  .small { font-size: 0.88rem; margin-top: var(--space-5); }
  @media (prefers-reduced-motion: reduce) { .live .lamp { animation: none; opacity: 1; } .dial em { transition: none; } }
</style>
