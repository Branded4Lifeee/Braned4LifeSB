<script lang="ts">
  // What the leader of a live room works from: verses, slides, polls,
  // questions, a quiz with phones as buzzers, and a memory duel.
  import { t } from '../i18n/index.svelte';
  import type { Book, Verse } from '../data';
  import { verseText } from '../data';
  import { at } from '../base';
  import { placeName, resolveRef, spoken } from '../refs';
  import { findRefs, sermons, type Sermon, type Slide } from '../sermons';
  import { services, serviceSlides, KINDS, type Service } from '../church';
  import { STARTER_VERSES } from '../memory';
  import { LISTEN } from '../sound/listen';
  import { tell, type RoomView } from './room.svelte';
  import { DEBATES } from './content';
  import { preaching, startPreaching, stopPreaching } from './preaching.svelte';
  import { canListen, QUICK_MB } from '../siege/sermon/hearing';
  import { onDestroy } from 'svelte';

  onDestroy(() => preaching.state === 'on' && stopPreaching());

  let { room, books, code, verses, index }: { room: RoomView; books: Book[]; code: string; verses: Verse[]; index: number } = $props();
  type Tab = 'verse' | 'slides' | 'poll' | 'quiz' | 'duel' | 'debate';
  // svelte-ignore state_referenced_locally
  let tab: Tab = $state(({ watch: 'verse', sermon: 'slides', service: 'slides', quiz: 'quiz', duel: 'duel', debate: 'debate' } as Record<string, Tab>)[room.mode] ?? 'verse');
  const TABS: [Tab, string][] = $derived([['verse', t('Verse')], ['slides', t('Sermon and slides')], ['poll', t('Poll and questions')], ['quiz', t('Quiz')], ['duel', t('Memory duel')], ['debate', t('Debate')]]);

  let where = $state('');
  let wrong = $state(false);
  function show(book: number, chapter: number, verse: number) {
    clear();
    tell({ t: 'place', book, chapter, verse });
  }
  /** Only one thing is on the screen at a time. */
  function clear() {
    if (room.quiz) tell({ t: 'quiz' });
    if (room.duel) tell({ t: 'duel' });
  }
  function goTo(e: SubmitEvent) {
    e.preventDefault();
    const p = resolveRef(where, books);
    wrong = !p;
    if (p) show(p.book, p.chapter, p.verse ?? 1);
  }
  function step(by: number) {
    const v = verses[index + by];
    if (room.place && v) show(room.place.book, room.place.chapter, parseInt(v.label, 10) || 1);
  }

  // Sermon notes and services from this device, a slide at a time.
  let mine: Sermon[] = $state([]);
  let plans: Service[] = $state([]);
  let slides: Slide[] = $state([]);
  let on = $state(-1);
  void sermons().then((s) => (mine = s));
  void services().then((s) => (plans = s));
  const kindName = (k: string) => t(KINDS.find((x) => x.kind === k)?.name ?? '');
  const label = (book: number, chapter: number, verse: number) => placeName({ book, chapter, verse: verse || undefined }, books);
  async function open(which: string) {
    on = -1;
    const [kind, id] = [which.slice(0, 1), which.slice(2)];
    const plan = kind === 'p' && plans.find((s) => s.id === id);
    const notes = kind === 's' && mine.find((s) => s.id === id);
    if (plan) slides = await serviceSlides(plan, books, label, kindName);
    else if (notes) {
      const { sermonSlides } = await import('../sermons');
      slides = await sermonSlides(notes, books, label);
    } else slides = [];
  }
  function slide(i: number) {
    const s = slides[i];
    if (!s) return;
    on = i;
    const ref = s.kind === 'verse' ? findRefs(s.label, books)[0] : null;
    if (ref) show(ref.book, ref.chapter, ref.first || 1);
    else {
      clear();
      tell({ t: 'card', label: s.kind === 'verse' ? s.label : '', text: s.text });
    }
  }
  let words = $state('');

  let q = $state('');
  let options = $state(['', '']);

  // The quiz uses the games' questions, every one checked against its verse.
  type Question = [string, string, string, ...string[]];
  let bank: Question[] = [];
  let given = new Set<number>();
  async function next() {
    bank.length || (bank = ((await import('../../games/bank.json')).default as unknown as { questions: Question[] }).questions);
    if (given.size >= bank.length) given = new Set();
    let i = 0;
    do i = Math.floor(Math.random() * bank.length);
    while (given.has(i));
    given.add(i);
    const [ref, question, right, ...others] = bank[i];
    const all = [right, ...others].map((o) => [Math.random(), o] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    if (room.duel) tell({ t: 'duel' });
    tell({ t: 'quiz', q: question, options: all, answer: all.indexOf(right), ref: spoken(ref, books), seconds: 20 });
  }
  // Shown when time is up.
  $effect(() => {
    const z = room.quiz;
    if (!z || z.shown) return;
    const timer = setTimeout(() => tell({ t: 'reveal' }), Math.max(0, z.until - room.now) + 600);
    return () => clearTimeout(timer);
  });

  let learn = $state(STARTER_VERSES[0]);
  async function duel(e: SubmitEvent) {
    e.preventDefault();
    const p = resolveRef(learn, books);
    wrong = !p?.verse;
    if (!p?.verse) return;
    if (room.quiz) tell({ t: 'quiz' });
    tell({ t: 'duel', ref: placeName(p, books), text: (await verseText(p.book, p.chapter, p.verse)).replace(/\s+/g, ' ').trim() });
  }

  let topic = $state(0);
  function side(s: { name: string; case: string; refs: string[] }) {
    clear();
    const lines = s.refs.join('   ·   ');
    tell({ t: 'card', label: s.name, text: `${s.case}\n\n${lines}`, seconds: 180 });
  }
</script>

<section class="desk card">
  <div class="line">
    <h3>{t('You are leading')}</h3>
    <a class="ghost small" href={at(`live/screen-${code}`)} target="_blank" rel="noopener">{t('Open the big screen')}</a>
  </div>
  <div class="tabs" role="group" aria-label={t('What to show')}>
    {#each TABS as [k, name] (k)}<button aria-pressed={tab === k} onclick={() => ((tab = k), (wrong = false))}>{name}</button>{/each}
  </div>

  {#if tab === 'verse'}
    <form class="line" onsubmit={goTo}><input bind:value={where} placeholder={t('John 3:16')} aria-label={t('Verse')} /><button class="go small">{t('Show')}</button></form>
    {#if wrong}<p class="bad" role="alert">{t('That verse was not found.')}</p>{/if}
    <div class="line steps"><button class="ghost" disabled={!room.place || index < 1} onclick={() => step(-1)}>← {t('Back')}</button><button class="go" disabled={!room.place || index >= verses.length - 1} onclick={() => step(1)}>{t('Next verse')} →</button></div>
    <label class="field">{t('Sound for everyone')}
      <select value={room.sound ?? ''} onchange={(e) => tell({ t: 'sound', name: e.currentTarget.value || null })}>
        <option value="">{t('None')}</option>
        <option value="scene">{t('The chapter’s own sounds')}</option>
        {#each LISTEN.hymns.filter((h, i, all) => all.findIndex((x) => x.tune === h.tune) === i) as h (h.id)}<option value="hymn-{h.tune}">{h.title}</option>{/each}
      </select>
    </label>
  {:else if tab === 'slides'}
    <div class="share">
      <h3>{t('The sermon in their language')}</h3>
      {#if preaching.state === 'on'}
        <p role="status">{t('Every phone in the room is getting the words.')} {preaching.slow ? t('This device is too slow to catch them all. Try a newer phone or a laptop.') : ''}</p>
        <div class="level" aria-hidden="true"><i style="transform: scaleX({preaching.level})"></i></div>
        <button class="ghost small" onclick={stopPreaching}>{t('Stop sharing the words')}</button>
      {:else if preaching.state !== 'off'}
        <p role="status">{preaching.state === 'fetching' ? t('Fetching… {n}%', { n: Math.round(preaching.got * 100) }) : t('Waking up…')}</p>
      {:else}
        <p>{t('Put this device near the preacher. It writes the English down and sends only the words, never the sound. Each listener reads them in Spanish, French, German, Italian, Vietnamese or English.')}</p>
        {#if preaching.problem}<p class="bad" role="alert">{preaching.problem === 'microphone' ? t('The microphone could not be used. Allow it for this site and try again.') : preaching.problem === 'offline' ? t('You are offline. Try again with a connection.') : preaching.problem === 'app' ? t('Update the app first.') : t('This device could not start listening. Try another phone or a laptop.')}</p>{/if}
        <button class="go small" disabled={!canListen()} onclick={() => void startPreaching()}>{t('Share the words as they are spoken')}</button>
        <small>{t('{n} MB to fetch the first time. Keep the screen on.', { n: QUICK_MB })}</small>
      {/if}
    </div>
    {#if mine.length || plans.length}
      <label class="field">{t('Your sermons and services')}
        <select onchange={(e) => void open(e.currentTarget.value)}>
          <option value="">{t('Choose one')}</option>
          {#each plans as s (s.id)}<option value="p.{s.id}">{s.title || t('Order of service')} · {s.date}</option>{/each}
          {#each mine as s (s.id)}<option value="s.{s.id}">{s.title || t('Sermon notes')}</option>{/each}
        </select>
      </label>
    {:else}<p class="quiet">{t('Sermon notes and services you write on this device show here.')}</p>{/if}
    {#if slides.length}
      <div class="line steps"><button class="ghost" disabled={on < 1} onclick={() => slide(on - 1)}>← {t('Back')}</button><button class="go" disabled={on >= slides.length - 1} onclick={() => slide(on + 1)}>{on < 0 ? t('Begin') : t('Next')} →</button></div>
      <ol class="plain list">{#each slides as s, i (i)}<li><button aria-current={on === i} onclick={() => slide(i)}>{#if s.kind === 'verse'}<b>{s.label}</b> {/if}{s.text.slice(0, 90)}</button></li>{/each}</ol>
    {/if}
    <label class="field">{t('Or show your own words')}<textarea bind:value={words} maxlength="2000"></textarea></label>
    <div class="line"><button class="go small" disabled={!words.trim()} onclick={() => { clear(); tell({ t: 'card', text: words }); }}>{t('Show')}</button><button class="ghost small" disabled={!room.card} onclick={() => tell({ t: 'card' })}>{t('Clear')}</button></div>
  {:else if tab === 'poll'}
    <div class="switch"><span>{t('Take questions')}<small>{t('People ask without their names showing')}</small></span><input type="checkbox" aria-label={t('Take questions')} checked={room.asking} onchange={(e) => tell({ t: 'asking', on: e.currentTarget.checked })} /></div>
    <label class="field">{t('Ask everyone')}<input bind:value={q} maxlength="200" /></label>
    {#each options as _, i (i)}<label class="field">{t('Answer {n}', { n: i + 1 })}<input bind:value={options[i]} maxlength="80" /></label>{/each}
    <div class="line">
      {#if options.length < 6}<button class="ghost small" onclick={() => options.push('')}>{t('Add an answer')}</button>{/if}
      <button class="go small" disabled={!q.trim() || options.filter((o) => o.trim()).length < 2} onclick={() => { tell({ t: 'poll', q, options: $state.snapshot(options) }); q = ''; options = ['', '']; }}>{t('Start the poll')}</button>
      {#if room.poll?.open}<button class="ghost small" onclick={() => tell({ t: 'closePoll' })}>{t('Close the poll')}</button>{:else if room.poll}<button class="ghost small" onclick={() => tell({ t: 'poll' })}>{t('Clear')}</button>{/if}
    </div>
  {:else if tab === 'quiz'}
    <p>{t('A question on the screen, and every phone is a buzzer. Right answers count most, quick ones a little more.')}</p>
    <div class="line">
      <button class="go" onclick={next}>{room.quiz ? t('Next question') : t('First question')}</button>
      {#if room.quiz && !room.quiz.shown}<button class="ghost" onclick={() => tell({ t: 'reveal' })}>{t('Show the answer')}</button>{/if}
      {#if room.scores.length}<button class="ghost" onclick={() => tell({ t: 'scores' })}>{t('New game')}</button>{/if}
    </div>
  {:else if tab === 'duel'}
    <p>{t('Everyone sees the verse for five seconds, then types it from memory. First to finish cleanly wins.')}</p>
    <form class="line" onsubmit={duel}><input bind:value={learn} aria-label={t('Verse')} /><button class="go small">{t('Start')}</button>{#if room.duel}<button type="button" class="ghost small" onclick={() => tell({ t: 'duel' })}>{t('Clear')}</button>{/if}</form>
    {#if wrong}<p class="bad" role="alert">{t('That verse was not found.')}</p>{/if}
  {:else}
    <label class="field">{t('Question')}<select bind:value={topic}>{#each DEBATES as d, i (d.id)}<option value={i}>{d.q}</option>{/each}</select></label>
    <div class="line">
      <button class="go small" onclick={() => { clear(); tell({ t: 'poll', q: DEBATES[topic].q, options: [DEBATES[topic].a.name, DEBATES[topic].b.name] }); tell({ t: 'card', text: DEBATES[topic].q }); }}>{t('Ask the question')}</button>
      <button class="ghost small" onclick={() => side(DEBATES[topic].a)}>{t('Side one, 3 minutes')}</button>
      <button class="ghost small" onclick={() => side(DEBATES[topic].b)}>{t('Side two, 3 minutes')}</button>
      <button class="ghost small" onclick={() => { clear(); tell({ t: 'card', text: DEBATES[topic].close }); }}>{t('Close together')}</button>
    </div>
  {/if}

  <button class="link end" onclick={() => confirm(t('Close the room for everyone?')) && tell({ t: 'end' })}>{t('Close the room for everyone')}</button>
</section>

<style>
  .desk h3 { flex: 1; margin: 0; }
  .desk > .line:first-child { margin-bottom: 14px; }
  .steps { margin: 12px 0; }
  .steps > * { flex: 1; }
  .list { max-height: 300px; margin: 0 0 14px !important; overflow-y: auto; }
  .list button { width: 100%; min-height: 44px; padding: 8px 10px; border: 0; border-radius: 10px; background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; }
  .list button[aria-current='true'] { background: color-mix(in srgb, var(--accent) 20%, transparent); }
  .list b { color: var(--accent); }
  .share { display: grid; justify-items: start; gap: 10px; margin: 0 0 18px; padding: 0 0 18px; border-bottom: 1px solid var(--line); }
  .share p { margin: 0; }
  .share small { color: var(--muted); }
  .level { width: 100%; height: 6px; overflow: hidden; border-radius: 6px; background: color-mix(in srgb, var(--text) 14%, transparent); }
  .level i { display: block; height: 100%; background: var(--accent); transform-origin: left; transition: transform 160ms linear; }
  .end { min-height: 44px; margin-top: 16px; }
</style>
