<script lang="ts">
  // A whole book as a PDF: the reader's highlights and notes in it, a
  // dedication, and pages the right size for a home printer or a print shop.
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { readFont } from '../print/font';
  import { paint, writePdf, type Fonts, type Sheet } from '../print/pdf';
  import { setBook, SIZES, type Marked } from '../print/book';

  const s = keep('print', { book: 0, size: /^(US|CA|MX|PH)$/.test(host.country ?? 'US') ? 'letter' : 'a4', to: '', from: '', words: '', family: false, glow: true, notes: true });
  // Only books whose English may be printed freely: the Bible and the Apocrypha.
  const BOOKS = host.books.filter((b) => b.id <= 81);
  if (!BOOKS.some((b) => b.id === s.book)) s.book = host.given?.place?.book ?? BOOKS.find((b) => b.code === 'PHP')?.id ?? 1;
  else if (host.given?.place && BOOKS.some((b) => b.id === host.given!.place!.book)) s.book = host.given.place.book;
  const book = $derived(BOOKS.find((b) => b.id === s.book)!);
  const size = $derived(SIZES.find((x) => x.key === s.size) ?? SIZES[0]);
  const NAMES: Record<string, () => string> = { letter: () => t('Letter'), a4: () => t('A4'), trade: () => t('Book, 6 × 9 in'), digest: () => t('Small book, 5.5 × 8.5 in') };

  let fonts = $state.raw<Fonts | null>(null);
  let sheets = $state.raw<Sheet[]>([]);
  let page = $state(0);
  let problem = $state('');
  let locked = $state(false);
  let count = $state({ glow: 0, notes: 0 });
  let busy = $state(false);
  let done = $state(0);
  onMount(async () => {
    const load = async (name: string, as: string) => { const b = await host.asset(`fonts/${name}`); return b ? readFont(new Uint8Array(await b.arrayBuffer()), as) : undefined; };
    try {
      const [text, bold, hebrew] = await Promise.all([load('Spectral-Regular.ttf', 'Spectral'), load('Spectral-SemiBold.ttf', 'SpectralSemiBold'), load('NotoSerifHebrew.ttf', 'NotoSerifHebrew')]);
      if (text && bold) fonts = { text, bold, ...(hebrew ? { hebrew } : {}) };
    } catch { /* Said below. */ }
    if (!fonts) problem = t('The pages could not be made. Check the connection and try again.');
  });

  let marks = $state.raw<Marked[]>([]);
  let chapters = $state.raw<{ n: number; verses: { n: number; text: string }[] }[]>([]);
  $effect(() => {
    const b = book;
    chapters = [];
    void Promise.all([Promise.all(Array.from({ length: b.chapters }, async (_, i) => ({ n: i + 1, verses: await host.verses(b.id, i + 1) }))), host.marks(b.id).catch(() => [])]).then(([text, mine]) => {
      if (b.id !== book.id) return;
      locked = mine === null;
      marks = mine ?? [];
      count = { glow: marks.filter((m) => m.highlight !== null).length, notes: marks.filter((m) => m.note.trim()).length };
      chapters = text;
    }, () => (problem = t('The pages could not be made. Check the connection and try again.')));
  });
  let timer: ReturnType<typeof setTimeout>;
  $effect(() => {
    if (!fonts || !chapters.length) return;
    const web = book.id > 39 && book.id < 55;
    const wanted = {
      size,
      title: book.name,
      to: s.to.trim(),
      from: s.from.trim(),
      words: s.words,
      family: s.family ? [t('Births'), t('Baptisms'), t('Weddings'), t('Gone before us')] : null,
      say: { to: t('For'), from: t('With love from'), credits: [web ? 'World English Bible. Public domain. “World English Bible” is a trademark of eBible.org.' : 'The Holy Bible, Berean Standard Bible, BSB. Public domain.', 'Set in Spectral by Production Type, under the SIL Open Font License.', 'Branded 4 Life · branded4life.net'] },
      chapters,
      marks: marks.map((m) => ({ ...m, highlight: s.glow ? m.highlight : null, note: s.notes ? m.note : '' })).filter((m) => m.highlight !== null || m.note),
    };
    const f = fonts;
    clearTimeout(timer);
    timer = setTimeout(() => { sheets = setBook(wanted, f); if (page >= sheets.length) page = 0; }, 120);
    return () => clearTimeout(timer);
  });

  function look(node: HTMLCanvasElement, what: { sheet: Sheet; size: { w: number; h: number } }) {
    const draw = ({ sheet, size }: typeof what) => {
      if (!fonts) return;
      const k = Math.min(3, (node.clientWidth || 300) * Math.min(3, devicePixelRatio || 1) / size.w);
      node.width = Math.round(size.w * k);
      node.height = Math.round(size.h * k);
      paint(node.getContext('2d')!, sheet, size, fonts, k);
    };
    void document.fonts.load('400 12px Spectral').then(() => document.fonts.load('600 12px Spectral')).then(() => draw(what));
    draw(what);
    return { update: draw };
  }
  async function make() {
    if (!fonts || !sheets.length) return;
    busy = true;
    done = 0;
    problem = '';
    try { await host.shareFile(await writePdf(sheets, size, fonts, book.name, (n) => (done = n)), `${book.name}.pdf`); } catch { problem = t('The pages could not be made. Check the connection and try again.'); }
    busy = false;
  }
  // A swipe turns the page.
  let from = 0;
  const turn = (by: number) => (page = Math.max(0, Math.min(sheets.length - 1, page + by)));
</script>

<p class="lead">{t('Choose a book. It comes out as pages ready for paper, with what you marked in it.')}</p>
<label>{t('Book')}<select bind:value={s.book}>{#each ['Old Testament', 'Apocrypha', 'New Testament'] as part}<optgroup label={t(part)}>{#each BOOKS.filter((b) => b.section === part) as b (b.id)}<option value={b.id}>{b.name}</option>{/each}</optgroup>{/each}</select></label>

<div class="desk">
  {#if sheets[page]}
    <button class="leaf" class:right={size.bound && page % 2 === 0} class:left={size.bound && page % 2 === 1} aria-label={t('Page {n} of {of}', { n: page + 1, of: sheets.length })} onpointerdown={(e) => (from = e.clientX)} onclick={(e) => { const by = e.clientX - from; const r = e.currentTarget.getBoundingClientRect(); turn(Math.abs(by) > 30 ? (by < 0 ? 1 : -1) : e.detail === 0 || e.clientX > r.left + r.width / 3 ? 1 : -1); }}>
      {#key page}<canvas use:look={{ sheet: sheets[page], size }} style="aspect-ratio: {size.w} / {size.h}"></canvas>{/key}
    </button>
    <div class="turn"><button onclick={() => turn(-1)} disabled={!page} aria-label={t('Back')}>‹</button><span>{t('Page {n} of {of}', { n: page + 1, of: sheets.length })}</span><button onclick={() => turn(1)} disabled={page >= sheets.length - 1} aria-label={t('Next')}>›</button></div>
  {:else if !problem}<p class="wait">{t('Setting the pages…')}</p>{/if}
</div>

<h2>{t('What is in it')}</h2>
{#if locked}<p class="note">{t('Your notes stayed locked, so they are not in it.')}</p>
{:else}
  <label class="tick"><input type="checkbox" bind:checked={s.glow} />{t('My highlights')} ({count.glow})</label>
  <label class="tick"><input type="checkbox" bind:checked={s.notes} />{t('My notes, beside the verse')} ({count.notes})</label>
{/if}
<label class="tick"><input type="checkbox" bind:checked={s.family} />{t('A family page, to fill in by hand')}</label>

<h2>{t('A gift for someone?')}</h2>
<label>{t('Who is it for?')}<input type="text" bind:value={s.to} maxlength="60" placeholder={t('You can leave this empty')} /></label>
<label>{t('A few words at the front')}<textarea bind:value={s.words} maxlength="600"></textarea></label>
<label>{t('Who is it from?')}<input type="text" bind:value={s.from} maxlength="60" /></label>

<h2>{t('Paper')}</h2>
<div class="seg">{#each SIZES as x (x.key)}<button aria-pressed={size.key === x.key} onclick={() => { s.size = x.key; page = 0; }}>{NAMES[x.key]()}</button>{/each}</div>
<p class="note">{size.bound ? t('For a print shop: the inner margin leaves room for the binding, and the pages come in fours. Ask for black or color inside, and bring your own cover.') : t('For a printer at home. Print it on both sides if you can, at actual size.')}</p>

{#if problem}<p class="warn" role="alert">{problem}</p>{/if}
<button class="btn wide" disabled={busy || !sheets.length} onclick={make}>{busy ? t('Making it… {n}%', { n: Math.round(done * 100) }) : t('Make the PDF')}</button>
<p class="note">{t('The English text is free for anyone to print. Nothing leaves this device: the pages are made here.')}</p>

<style>
  .desk { display: grid; justify-items: center; gap: 12px; margin: 6px calc(-1 * var(--space-5)) var(--space-5); padding: 28px var(--space-5) 14px; min-height: 300px; align-content: center; background: radial-gradient(90% 80% at 50% 20%, #4a3524, #17100a); }
  @media (min-width: 720px) { .desk { margin-inline: 0; border-radius: 22px; } }
  .leaf { width: min(100%, 350px); padding: 0; border: 0; background: #fff; box-shadow: 0 24px 44px -12px rgb(0 0 0 / 0.8); cursor: pointer; touch-action: pan-y; position: relative; } .leaf canvas { display: block; width: 100%; animation: turned 260ms var(--ease-out); }
  .leaf::after { content: ''; position: absolute; inset: 0; pointer-events: none; } .leaf.right::after { background: linear-gradient(90deg, rgb(0 0 0 / 0.28), transparent 9%); } .leaf.left::after { background: linear-gradient(270deg, rgb(0 0 0 / 0.28), transparent 9%); }
  @keyframes turned { from { opacity: 0.2; } }
  .turn { display: flex; align-items: center; gap: 14px; color: #ddcfb6; font-variant-numeric: tabular-nums; } .turn button { width: 48px; height: 48px; border: 0; background: none; color: inherit; font-size: 1.9rem; cursor: pointer; } .turn button:disabled { opacity: 0.3; } .wait { color: #ddcfb6; }
  @media (prefers-reduced-motion: reduce) { .leaf canvas { animation: none; } }
</style>
