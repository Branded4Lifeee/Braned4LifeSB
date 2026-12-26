<script lang="ts">
  // Copy a book of the Bible by hand, verse by verse, and end with a book in
  // your own writing.
  import { untrack } from 'svelte';
  import { host, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import Pen, { type Stroke } from '../parts/Pen.svelte';
  const BOOKS = host.books.filter((b) => b.id <= 66 || (b.id >= 1 && b.section === 'Apocrypha'));
  const s = keep<{ book: number; chapter: number; at: number; ink: string }>('hand', { book: host.books.find((b) => b.code === 'PSA')!.id, chapter: 23, at: 1, ink: '#1c1814' });
  // Written verses are many, so each chapter keeps its own.
  const pages = keep<Record<string, Stroke[]>>('hand.pages', {});
  let strokes = $state<Stroke[]>([]);
  let reading = $state(false);
  let high = $state(480);
  const verses = $derived(host.verses(s.book, s.chapter));
  const book = $derived(host.books.find((b) => b.id === s.book)!);
  const id = (n: number) => `${s.book}.${s.chapter}.${n}`;
  $effect(() => { const now = id(s.at); const was = untrack(() => $state.snapshot(pages[now]) ?? []) as Stroke[]; strokes = was; high = Math.max(480, Math.ceil(Math.max(0, ...was.flatMap((x) => x.p.filter((_, i) => i % 2))) / 120) * 120 + 120); });
  const save = () => (pages[id(s.at)] = $state.snapshot(strokes));
  const written = $derived(Object.keys(pages).filter((k) => pages[k]?.length));
  const books = $derived([...new Set(written.map((k) => k.split('.').slice(0, 2).join('.')))].map((k) => ({ k, book: Number(k.split('.')[0]), chapter: Number(k.split('.')[1]), n: written.filter((w) => w.startsWith(`${k}.`)).length })));
  const INKS = ['#1c1814', '#1f3f77', '#7a1f1f', '#2f5a35'];
  async function send() {
    // A long picture of the chapter, drawn from the strokes alone.
    const vs = (await verses).filter((v) => pages[id(v.n)]?.length);
    const tall = (k: string) => Math.max(...pages[k].flatMap((x) => x.p.filter((_, i) => i % 2))) + 60;
    const H = 170 + vs.reduce((a, v) => a + tall(id(v.n)), 0);
    const c = document.createElement('canvas');
    const { line } = await import('../parts/Pen.svelte');
    const k = Math.min(1, 16000 / H);
    c.width = 1000 * k; c.height = H * k;
    const x = c.getContext('2d')!;
    x.scale(k, k); x.fillStyle = '#fbf4e4'; x.fillRect(0, 0, 1000, H);
    x.fillStyle = '#8a5a1e'; x.font = '600 54px Spectral, Georgia, serif'; x.fillText(`${book.name} ${s.chapter}`, 40, 100);
    let y = 130;
    for (const v of vs) { x.save(); x.translate(0, y); for (const l of pages[id(v.n)]) line(x, l); x.restore(); y += tall(id(v.n)); }
    c.toBlob((b) => b && void host.shareFile(b, `${book.name} ${s.chapter}.png`), 'image/png');
  }
</script>

{#if reading}
  {#await verses then vs}
    <div class="own"><h2 lang={tongue()}>{book.name} {s.chapter}</h2><p class="note">{t('In your own hand')}</p>
      {#each vs.filter((v) => pages[id(v.n)]?.length) as v (v.n)}
        {@const st = pages[id(v.n)]}
        <button aria-label={t('Verse {n}', { n: v.n })} onclick={() => { s.at = v.n; reading = false; }}><Pen strokes={st} high={Math.max(...st.flatMap((x) => x.p.filter((_, i) => i % 2))) + 60} label={t('Verse {n}', { n: v.n })} locked /></button>
      {/each}
    </div>
  {/await}
  <button class="btn wide" onclick={send}>{t('Save it as a picture')}</button>
  <button class="btn soft wide gap" onclick={() => (reading = false)}>{t('Keep writing')}</button>
{:else}
  <div class="line even"><select value={s.book} onchange={(e) => { s.book = Number(e.currentTarget.value); s.chapter = 1; s.at = 1; }} aria-label={t('Book')}>{#each BOOKS as b}<option value={b.id}>{b.name}</option>{/each}</select><select value={s.chapter} onchange={(e) => { s.chapter = Number(e.currentTarget.value); s.at = 1; }} aria-label={t('Chapter')}>{#each Array(book.chapters) as _, i}<option value={i + 1}>{i + 1}</option>{/each}</select></div>
  {#await verses then vs}
    {@const v = vs.find((x) => x.n === s.at) ?? vs[0]}
    <p class="copy" lang={tongue()}><sup>{v?.n}</sup> {v?.text}</p>
    {#key id(s.at)}<Pen bind:strokes {high} ink={s.ink} ruled label={t('Write verse {n} here', { n: s.at })} onlift={save} />{/key}
    <div class="line tools">{#each INKS as c}<button class="ink" style="background:{c}" aria-pressed={s.ink === c} aria-label={t('Ink')} onclick={() => (s.ink = c)}></button>{/each}
      <button class="btn soft" disabled={!strokes.length} onclick={() => { strokes = strokes.slice(0, -1); save(); }}>{t('Undo')}</button><button class="btn soft" onclick={() => (high += 240)}>{t('More paper')}</button></div>
    <div class="line even"><button class="btn soft" disabled={s.at <= 1} onclick={() => s.at--}>{t('Back')}</button><button class="btn" disabled={s.at >= vs.length} onclick={() => { s.at++; }}>{t('Next verse')}</button></div>
    <div class="bar"><i style="width:{(vs.filter((x) => pages[id(x.n)]?.length).length / vs.length) * 100}%"></i></div>
    <button class="btn soft wide gap" disabled={!vs.some((x) => pages[id(x.n)]?.length)} onclick={() => { reading = true; scrollTo(0, 0); }}>{t('Read it in my own hand')}</button>
  {/await}
  {#if books.length}<h2>{t('Your handwritten book')}</h2><div class="cards two" lang={tongue()}>{#each books as b}<button class="card" onclick={() => { s.book = b.book; s.chapter = b.chapter; s.at = 1; reading = true; scrollTo(0, 0); }}><strong>{host.books.find((x) => x.id === b.book)?.name} {b.chapter}</strong><span>{t('{n} verses', { n: b.n })}</span></button>{/each}</div>{/if}
{/if}

<style>
  .copy { font-family: var(--reading-font); font-size: 1.35rem; line-height: 1.5; margin: 12px 0; }
  sup { color: var(--accent); }
  .ink { width: 44px; height: 44px; border-radius: 50%; border: 3px solid transparent; cursor: pointer; background-clip: padding-box; } .ink[aria-pressed='true'] { border-color: var(--accent); }
  .gap { margin-top: 12px; }
  .own { padding: 26px 18px; border-radius: 10px; background: #fbf4e4; color: #2b2216; margin-bottom: 14px; } .own h2 { margin: 0 !important; border: 0 !important; color: #8a5a1e !important; font-size: 2rem !important; } .own .note { color: #7a6a50; }
  .own button { display: block; width: 100%; padding: 0; border: 0; background: none; } .own :global(canvas) { box-shadow: none; border-radius: 0; pointer-events: none; }
</style>
