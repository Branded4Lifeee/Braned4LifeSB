<script lang="ts">
  import { t as tr, lang, locale } from './i18n/index.svelte';
  // A look back over a year: what was read, written and learned, from what is kept on this device.
  import type { Book } from './data';
  import { chaptersRead, allMarks, getValue, memories, type Sermon, type Prayer } from './user/store';
  import { readingDays, bestRunIn } from './streak';
  import RecapStory, { type Slide } from './RecapStory.svelte';

  let { books }: { books: Book[] } = $props();
  const MONTHS = lang.code === 'en' ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString(locale(), { month: 'short' }));

  let year = $state(new Date().getFullYear());
  let read: Map<string, number> = $state(new Map());
  let marks: Awaited<ReturnType<typeof allMarks>> = $state([]);
  let sermons: Sermon[] = $state([]);
  let prayers: Prayer[] = $state([]);
  let learning = $state(0);
  let deeds: { day: string }[] = $state([]);
  let ready = $state(false);
  let dayset: Set<string> = $state(new Set());
  let playing = $state(false);

  Promise.all([chaptersRead(), allMarks(), getValue<Sermon[]>('sermons'), getValue<Prayer[]>('prayers'), memories(), readingDays(), getValue<string>('rooms')]).then(([r, m, s, p, l, d, rooms]) => {
    // Do one thing (src/rooms/pages/Deed.svelte) keeps its list with the rooms.
    try {
      deeds = JSON.parse(rooms ?? '{}').deed?.done ?? [];
    } catch {}
    dayset = d;
    read = r;
    marks = m;
    sermons = s ?? [];
    prayers = p ?? [];
    learning = l.length;
    ready = true;
  });

  const inYear = (t: number) => new Date(t).getFullYear() === year;
  const years = $derived.by(() => {
    const ys = new Set<number>([new Date().getFullYear()]);
    for (const t of read.values()) ys.add(new Date(t).getFullYear());
    for (const p of prayers) if (/^\d{4}/.test(p.answered)) ys.add(Number(p.answered.slice(0, 4)));
    return [...ys].sort((a, b) => b - a);
  });
  const chapters = $derived([...read.entries()].filter(([, t]) => inYear(t)));
  const perMonth = $derived.by(() => {
    const m = Array<number>(12).fill(0);
    for (const [, t] of chapters) m[new Date(t).getMonth()]++;
    return m;
  });
  const top = $derived(Math.max(1, ...perMonth));
  const days = $derived(new Set(chapters.map(([, t]) => new Date(t).toDateString())).size);
  const finished = $derived(
    books.filter((b) => Array.from({ length: b.chapters }, (_, i) => read.get(`${b.id}.${i + 1}`)).every((t) => t !== undefined && inYear(t))),
  );
  const bestMonth = $derived(perMonth.indexOf(Math.max(...perMonth)));
  const notes = $derived(marks.filter((m) => inYear(m.at) && m.note).length);
  const lights = $derived(marks.filter((m) => inYear(m.at) && m.highlight !== null).length);
  const answeredList = $derived(prayers.filter((p) => p.answered.startsWith(String(year))).sort((a, b) => a.answered.localeCompare(b.answered)));
  const did = $derived(deeds.filter((d) => d.day.startsWith(String(year))).length);
  const answered = $derived(answeredList.length);
  const day = (iso: string) => {
    const d = new Date(`${iso}T12:00:00`);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
  };
  const preached = $derived(sermons.filter((s) => s.date.startsWith(String(year))).length);
  const topBooks = $derived.by(() => {
    const n = new Map<number, number>();
    for (const [k] of chapters) n.set(Number(k.split('.')[0]), (n.get(Number(k.split('.')[0])) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, c]) => `${books.find((b) => b.id === id)?.name ?? ''} (${c})`);
  });
  const FULL_MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleDateString(locale(), { month: 'long' }));
  const run = $derived(bestRunIn(dayset, year));
  const slides: Slide[] = $derived.by(() => {
    const out: Slide[] = [{ eyebrow: tr('Your {year}', { year }), line: tr('A year in the Bible'), sub: tr('Tap to go on. Hold to pause.') }];
    out.push({ eyebrow: tr('Chapters read'), big: chapters.length, line: days === 1 ? tr('chapters read, on 1 day') : tr('chapters read, on {n} days', { n: days }) });
    if (run > 1) out.push({ eyebrow: tr('Your longest streak'), big: run, line: tr('days in a row with the Bible open') });
    if (chapters.length) out.push({ eyebrow: tr('Your busiest month'), big: FULL_MONTHS[bestMonth], line: tr('{n} chapters that month', { n: perMonth[bestMonth] }), bars: { labels: MONTHS.map((m) => m[0]), values: perMonth, best: bestMonth } });
    if (topBooks.length) out.push({ eyebrow: tr('Where you spent the most time'), big: topBookName, line: tr('{n} chapters', { n: topBookCount }), list: topBooks.slice(1) });
    if (finished.length) out.push({ eyebrow: tr('Books finished'), big: finished.length, line: finished.length === 1 ? tr('book read from start to end') : tr('books read from start to end'), list: finished.slice(0, 6).map((b) => b.name) });
    if (notes || lights) out.push({ eyebrow: tr('What you marked'), big: notes + lights, line: tr('notes and highlights'), sub: [notes ? (notes === 1 ? tr('1 verse note written') : tr('{n} verse notes written', { n: notes })) : '', lights ? (lights === 1 ? tr('1 verse highlighted') : tr('{n} verses highlighted', { n: lights })) : ''].filter(Boolean).join(' · ') });
    if (answered) {
      const p = answeredList[answeredList.length - 1];
      out.push({ eyebrow: tr('Answered prayers'), big: answered, line: answered === 1 ? tr('prayer answered') : tr('prayers answered'), quote: { text: p.text, sub: tr('Answered {answered}', { answered: day(p.answered) }) } });
    }
    if (preached) out.push({ eyebrow: tr('Sermon notes'), big: preached, line: tr('sets of sermon notes kept') });
    out.push({ eyebrow: tr('Your {year}', { year }), line: tr('Your word is a lamp to my feet and a light to my path.'), sub: tr('Psalm 119:105'), end: true });
    return out;
  });
  const topBookName = $derived(topBooks[0]?.replace(/ \(\d+\)$/, '') ?? '');
  const topBookCount = $derived(Number(/\((\d+)\)$/.exec(topBooks[0] ?? '')?.[1] ?? 0));

  /** A 1080 by 1350 picture of the year, to share. */
  async function picture(): Promise<Blob | null> {
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1350;
    const g = c.getContext('2d');
    if (!g) return null;
    await document.fonts?.ready;
    const css = getComputedStyle(document.documentElement);
    const serif = css.getPropertyValue('--heading-font').trim() || 'Georgia, serif';
    const sans = css.getPropertyValue('--ui-font').trim() || 'system-ui, sans-serif';
    g.fillStyle = '#070504';
    g.fillRect(0, 0, 1080, 1350);
    const glow = g.createRadialGradient(320, 1050, 40, 320, 1050, 900);
    glow.addColorStop(0, 'rgba(255,140,50,0.45)');
    glow.addColorStop(1, 'rgba(255,140,50,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, 1080, 1350);
    g.fillStyle = '#f4b860';
    g.font = `600 34px ${sans}`;
    g.fillText(tr('MY {year} IN THE BIBLE', { year }), 90, 160);
    const gold = g.createLinearGradient(0, 220, 0, 470);
    gold.addColorStop(0, '#fff7e6');
    gold.addColorStop(1, '#f4a04a');
    g.fillStyle = gold;
    g.font = `600 260px ${serif}`;
    g.fillText(String(chapters.length), 80, 450);
    g.fillStyle = '#f6ecda';
    g.font = `48px ${serif}`;
    g.fillText(days === 1 ? tr('chapters read, on 1 day') : tr('chapters read, on {n} days', { n: days }), 90, 540);
    const rows: [string, string][] = [];
    if (run > 1) rows.push([String(run), tr('days in a row, my longest streak')]);
    if (finished.length) rows.push([String(finished.length), finished.length === 1 ? tr('book read from start to end') : tr('books read from start to end')]);
    if (topBookName) rows.push(['★', tr('Most time in {book}', { book: topBookName })]);
    if (answered) rows.push([String(answered), answered === 1 ? tr('prayer answered') : tr('prayers answered')]);
    if (notes + lights) rows.push([String(notes + lights), tr('notes and highlights')]);
    let y = 700;
    for (const [n, label] of rows.slice(0, 5)) {
      g.fillStyle = '#f4b860';
      g.font = `600 64px ${serif}`;
      g.fillText(n, 90, y);
      g.fillStyle = '#f6ecda';
      g.font = `40px ${sans}`;
      g.fillText(label, 250, y - 8);
      y += 110;
    }
    g.fillStyle = 'rgba(246,236,218,0.6)';
    g.font = `32px ${sans}`;
    g.fillText('Branded 4 Life Study Bible', 90, 1270);
    return new Promise((done) => c.toBlob(done, 'image/png'));
  }

  async function share() {
    const blob = await picture().catch(() => null);
    const text = `${tr('My {year} in the Bible: {n} chapters read on {days} days', { year, n: chapters.length, days })}${finished.length ? `, ${tr('{n} books finished', { n: finished.length })}` : ''}. Branded 4 Life Study Bible.`;
    if (blob) {
      const file = new File([blob], `my-${year}-in-the-bible.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: tr('My {year}', { year }), text }).catch(() => {});
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      return;
    }
    await shareText();
  }

  async function shareText() {
    const text = `${tr('My {year} in the Bible: {n} chapters read on {days} days', { year, n: chapters.length, days })}${finished.length ? `, ${tr('{n} books finished', { n: finished.length })}` : ''}. Branded 4 Life Study Bible.`;
    if (navigator.share) await navigator.share({ title: tr('My {year}', { year }), text }).catch(() => {});
    else await navigator.clipboard?.writeText(text);
  }
</script>

<div class="pg">
  <h1>{tr('Your {year}', { year })}</h1>
  {#if years.length > 1}
    <div class="chips" role="group" aria-label={tr('Year')}>
      {#each years as y}<button aria-pressed={y === year} onclick={() => (year = y)}>{y}</button>{/each}
    </div>
  {/if}
  {#if !ready}
    <p class="quiet">{tr('Looking back…')}</p>
  {:else if !chapters.length}
    <p class="intro">{tr('Nothing marked as read in {year} yet. Mark a chapter as read at the end of it and this page fills in.', { year })}</p>
  {:else}
    <button class="play" onclick={() => (playing = true)}>
      <span class="ring" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5v14l11-7z" /></svg></span>
      <span><strong>{tr('Play your {year}', { year })}</strong><small>{tr('Your year as a story, with a picture to share at the end.')}</small></span>
    </button>
    <div class="big"><strong>{chapters.length}</strong><span>{days === 1 ? tr('chapters read, on 1 day') : tr('chapters read, on {n} days', { n: days })}</span></div>
    <div class="bars" role="img" aria-label={`${tr('Chapters read each month')}: ${MONTHS.map((m, i) => `${m} ${perMonth[i]}`).join(', ')}`}>
      {#each perMonth as n, i}
        <div class="col"><span class="bar" style="height: {Math.max(2, (n / top) * 100)}%"></span><small>{MONTHS[i][0]}</small></div>
      {/each}
    </div>
    <p class="quiet">{tr('Your busiest month was {month}, with {n} chapters.', { month: MONTHS[bestMonth], n: perMonth[bestMonth] })}</p>
    {#if topBooks.length}<p class="text">{tr('You spent the most time in {books}.', { books: topBooks.join(', ') })}</p>{/if}
    {#if finished.length}<p class="text"><strong>{tr('Books finished this year:')}</strong> {finished.map((b) => b.name).join(', ')}.</p>{/if}
    <ul class="facts">
      {#if notes}<li>{notes === 1 ? tr('1 verse note written') : tr('{n} verse notes written', { n: notes })}</li>{/if}
      {#if lights}<li>{lights === 1 ? tr('1 verse highlighted') : tr('{n} verses highlighted', { n: lights })}</li>{/if}
      {#if preached}<li>{tr('{n} sets of sermon notes', { n: preached })}</li>{/if}
      {#if answered}<li>{answered === 1 ? tr('1 answered prayer') : tr('{n} answered prayers', { n: answered })}</li>{/if}
      {#if did}<li>{did === 1 ? tr('1 thing done because of a chapter') : tr('{n} things done because of a chapter', { n: did })}</li>{/if}
      {#if learning}<li>{learning === 1 ? tr('1 verse being learned by heart') : tr('{n} verses being learned by heart', { n: learning })}</li>{/if}
    </ul>
    <button class="go" onclick={share}>{tr('Share my year')}</button>
  {/if}
  {#if ready && answeredList.length}
    <h2 class="sec">{tr('Answered prayers')}</h2>
    {#each answeredList as p (p.id)}
      <div class="answer">
        <p>{p.text}</p>
        <small>{p.date && p.date !== p.answered ? tr('Asked {asked}, answered {answered}', { asked: day(p.date), answered: day(p.answered) }) : tr('Answered {answered}', { answered: day(p.answered) })}</small>
        {#if p.note}<small class="from">{p.note}</small>{/if}
      </div>
    {/each}
  {/if}
  {#if playing}<RecapStory {year} {slides} close={() => (playing = false)} {share} />{/if}
  <p class="credit">{tr('Counted from the chapters you marked as read on this device. A chapter read twice counts once, on the day it was last marked.')}</p>
</div>

<style>
  .play { display: flex; align-items: center; gap: var(--space-4); width: 100%; margin: var(--space-4) 0 var(--space-2); padding: var(--space-4) var(--space-5); border-radius: var(--radius-lg, 22px); border: 1px solid color-mix(in srgb, var(--accent) 60%, transparent); background: radial-gradient(120% 200% at 0% 100%, rgba(255, 122, 47, 0.32), transparent 60%), linear-gradient(120deg, color-mix(in srgb, var(--accent) 18%, var(--surface)), var(--surface)); color: var(--text); font: inherit; text-align: left; cursor: pointer; box-shadow: 0 20px 60px -30px rgba(255, 122, 47, 0.8); transition: transform 180ms cubic-bezier(0.23, 1, 0.32, 1); }
  .play:active { transform: scale(0.98); }
  .play > span:last-child { display: grid; gap: 2px; }
  .play strong { font-family: var(--heading-font, var(--reading-font)); font-size: 1.4rem; font-weight: 600; }
  .play small { color: var(--muted); }
  .ring { flex: none; display: grid; place-items: center; width: 56px; height: 56px; border-radius: 50%; background: var(--accent); color: var(--base, #000); box-shadow: 0 0 0 0 color-mix(in srgb, var(--accent) 60%, transparent); animation: ring 2.4s cubic-bezier(0.23, 1, 0.32, 1) infinite; }
  .ring svg { fill: currentColor; margin-left: 3px; }
  @keyframes ring { 70%, 100% { box-shadow: 0 0 0 18px transparent; } }
  @media (prefers-reduced-motion: reduce) { .ring { animation: none; } }
  .big { display: grid; margin: var(--space-4) 0; }
  .big strong { font-family: var(--heading-font), serif; font-size: 4.5rem; line-height: 1; color: var(--accent); }
  .big span { color: var(--muted); }
  .bars { display: grid; grid-template-columns: repeat(12, 1fr); gap: 6px; height: 140px; align-items: end; margin: var(--space-3) 0; }
  .col { display: grid; grid-template-rows: 1fr auto; height: 100%; justify-items: center; align-items: end; }
  .bar { width: 100%; background: var(--accent); border-radius: 4px 4px 0 0; }
  small { color: var(--muted); }
  .facts { padding-left: 1.2em; font-family: var(--reading-font); font-size: 1.05rem; line-height: 1.7; }
  .sec { font-size: 0.85rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted); margin: var(--space-6) 0 var(--space-2); }
  .answer { padding: var(--space-3) 0; border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent); display: grid; gap: 2px; }
  .answer p { margin: 0; font-family: var(--reading-font); font-size: 1.05rem; line-height: 1.5; }
  .answer small { color: var(--accent); }
  .answer .from { color: var(--muted); }
  .go { min-height: 48px; padding: 0 var(--space-5); border-radius: 999px; border: none; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; margin-top: var(--space-3); }
</style>
