<script lang="ts">
  // A card or a sticker with a chip in it, or a square code, that opens a
  // verse, a prayer or a page of this site on any phone.
  import qrcode from 'qrcode-generator';
  import { onDestroy } from 'svelte';
  import { host, named, refAt, t, typed, wordsOf } from '../host';
  import { keep } from '../keep.svelte';
  import { readFont } from '../print/font';
  import { widthOf, writePdf, type Fonts, type Ink, type Op } from '../print/pdf';

  const s = keep('tap', { kind: 'verse', verse: 'John 3:16', title: '', prayer: '', link: '' });
  const got = host.given?.prayer;
  if (host.given?.place) { s.kind = 'verse'; s.verse = named(refAt(host.given.place)); }
  const root = new URL(host.site).origin;
  const place = $derived(s.kind === 'verse' ? typed(s.verse) : null);
  const ref = $derived(place?.verse ? refAt({ book: place.book, chapter: place.chapter, verse: place.verse }) : '');
  let words = $state('');
  $effect(() => { const r = ref; words = ''; if (r) void wordsOf(r).then((w) => { if (r === ref) words = w; }); });
  let made = $state.raw<{ text: string; title: string; url: string } | null>(null);
  const link = $derived.by(() => { try { const u = new URL(/^https?:/.test(s.link.trim()) ? s.link.trim() : `https://${s.link.trim()}`); return u.host === 'branded4life.net' || u.origin === root ? u.toString() : ''; } catch { return ''; } });
  const prayed = $derived(made && made.text === s.prayer.trim() && made.title === s.title.trim() ? made.url : '');
  const url = $derived(s.kind === 'verse' ? (words ? `${root}/t/${ref.replace(/[ :]/g, '.')}` : '') : s.kind === 'prayer' ? prayed : link);
  const top = $derived(s.kind === 'verse' ? named(ref) : s.kind === 'prayer' ? s.title.trim() || t('A prayer') : t('Tap or scan'));
  const under = $derived(s.kind === 'verse' ? words : s.kind === 'prayer' ? s.prayer.trim() : '');
  const code = $derived.by(() => {
    if (!url) return null;
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    const n = q.getModuleCount();
    return { n, dark: (x: number, y: number) => q.isDark(y, x) };
  });
  const path = $derived.by(() => { let d = ''; if (code) for (let y = 0; y < code.n; y++) for (let x = 0; x < code.n; x++) if (code.dark(x, y)) d += `M${x} ${y}h1v1h-1z`; return d; });

  let busy = $state(false);
  let problem = $state('');
  async function prayer() {
    busy = true;
    problem = '';
    const [text, title] = [s.prayer.trim(), s.title.trim()];
    const r = await host.api('POST', '/shares', { kind: 'prayer', title: title || t('A prayer'), body: { text } });
    busy = false;
    if (r.status === 201) made = { text, title, url: r.data.url };
    else problem = t('Could not make the link. Check the connection and try again.');
  }

  let tag = $state<'' | 'waiting' | Awaited<ReturnType<typeof host.tag>>>('');
  async function write() {
    tag = 'waiting';
    const r = await host.tag(url);
    tag = r === 'stopped' ? '' : r;
  }
  onDestroy(() => { if (tag === 'waiting') host.tagStop(); });
  const SAID = $derived({ done: t('Written. Hold any phone to it and it opens.'), none: t('This phone or browser cannot write to cards. The Android app can, and so can Chrome on an Android phone. The square code works everywhere.'), off: t('Turn on NFC in the phone’s settings, then try again.'), locked: t('That card is locked and cannot be written to.'), small: t('That card is too small for this address.'), failed: t('That did not work. Hold the card still against the back of the phone and try again.') } as Record<string, string>);

  const rows = (c: CanvasRenderingContext2D, text: string, wide: number) => { const out: string[] = []; let row = ''; for (const w of text.split(/\s+/)) { const next = row ? `${row} ${w}` : w; if (row && c.measureText(next).width > wide) { out.push(row); row = w; } else row = next; } if (row) out.push(row); return out; };
  /** The card as a picture, 3.5 by 2 inches at 600 dots an inch. */
  async function picture() {
    if (!code) return;
    await Promise.all(['600 40px Spectral', '400 40px Spectral'].map((f) => document.fonts.load(f)));
    const c = Object.assign(document.createElement('canvas'), { width: 2100, height: 1200 });
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 2100, 1200); g.addColorStop(0, '#2b1d12'); g.addColorStop(1, '#0c0806');
    x.fillStyle = g; x.fillRect(0, 0, 2100, 1200);
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(1300, 250, 680, 680, 40); x.fill();
    x.fillStyle = '#0b0908'; const m = 580 / code.n; for (let j = 0; j < code.n; j++) for (let i = 0; i < code.n; i++) if (code.dark(i, j)) x.fillRect(1350 + i * m, 300 + j * m, m + 0.6, m + 0.6);
    x.fillStyle = '#e8b659'; x.font = '600 104px Spectral, serif'; let y = 300; for (const r of rows(x, top, 1040).slice(0, 2)) { x.fillText(r, 130, y); y += 116; }
    let size = 74; let lines: string[] = []; do { x.font = `400 ${size}px Spectral, serif`; lines = rows(x, under, 1040); size -= 4; } while (lines.length * size * 1.4 > 980 - y && size > 30);
    x.fillStyle = '#f6ecd8'; y += 10; for (const r of lines.slice(0, Math.floor((1010 - y) / (size * 1.4)) + 1)) { x.fillText(r, 130, y); y += (size + 4) * 1.38; }
    x.fillStyle = 'rgb(246 236 216 / 0.7)'; x.font = '400 44px Spectral, serif'; x.fillText('branded4life.net', 130, 1100);
    const b = await new Promise<Blob | null>((d) => c.toBlob(d, 'image/png'));
    if (b) await host.shareFile(b, `${top}.png`);
  }
  /** Ten cards on a sheet, with marks to cut along. */
  async function sheet() {
    if (!code) return;
    busy = true;
    problem = '';
    try {
      const load = async (name: string, as: string) => readFont(new Uint8Array(await (await host.asset(`fonts/${name}`))!.arrayBuffer()), as);
      const fonts: Fonts = { text: await load('Spectral-Regular.ttf', 'Spectral'), bold: await load('Spectral-SemiBold.ttf', 'SpectralSemiBold') };
      const [ink, gold, faint]: Ink[] = [[0.08, 0.06, 0.05], [0.56, 0.24, 0.1], [0.75, 0.7, 0.62]];
      const us = /^(US|CA|MX|PH)$/.test(host.country ?? 'US');
      const [W, H] = us ? [612, 792] : [595.28, 841.89];
      const ops: Op[] = [];
      const [x0, y0] = [(W - 504) / 2, (H - 720) / 2];
      const wrap = (text: string, f: 'text' | 'bold', size: number, wide: number) => { const out: string[] = []; let row = ''; for (const w of text.split(/\s+/)) { const next = row ? `${row} ${w}` : w; if (row && widthOf(fonts[f], next, size) > wide) { out.push(row); row = w; } else row = next; } if (row) out.push(row); return out; };
      let size = 9.5; while (size > 5.5 && wrap(under, 'text', size, 128).length * size * 1.35 > 74) size -= 0.5;
      const lines = wrap(under, 'text', size, 128).slice(0, Math.floor(80 / (size * 1.35)));
      const m = 84 / code.n;
      for (let n = 0; n < 10; n++) {
        const [x, y] = [x0 + (n % 2) * 252, y0 + Math.floor(n / 2) * 144];
        for (const [cx, cy] of [[x, y], [x + 252, y], [x, y + 144], [x + 252, y + 144]]) { ops.push({ k: 'box', x: cx - 5, y: cy - 0.2, w: 10, h: 0.4, ink: faint }, { k: 'box', x: cx - 0.2, y: cy - 5, w: 0.4, h: 10, ink: faint }); }
        ops.push({ k: 'words', x: x + 14, y: y + 30, f: 'bold', size: 13, ink: gold, text: wrap(top, 'bold', 13, 128)[0] });
        lines.forEach((l, i) => ops.push({ k: 'words', x: x + 14, y: y + 48 + i * size * 1.35, f: 'text', size, ink, text: l }));
        ops.push({ k: 'words', x: x + 14, y: y + 134, f: 'text', size: 6.5, ink: faint, text: 'branded4life.net' });
        // Each row of the code in as few boxes as it takes.
        for (let j = 0; j < code.n; j++) for (let i = 0; i < code.n; i++) { if (!code.dark(i, j)) continue; let w = 1; while (i + w < code.n && code.dark(i + w, j)) w++; ops.push({ k: 'box', x: x + 154 + i * m, y: y + 30 + j * m, w: w * m, h: m + 0.05, ink }); i += w; }
      }
      await host.shareFile(await writePdf([{ ops }], { w: W, h: H }, fonts, top), `${top}.pdf`);
    } catch { problem = t('The pages could not be made. Check the connection and try again.'); }
    busy = false;
  }
</script>

{#if got}
  <article class="card got"><h3>{got.title}</h3><p>{got.text}</p></article>
  <button class="btn soft wide" onclick={() => host.visit('today')}>{t('Open today’s verse')}</button>
  <h2>{t('Make a card of your own')}</h2>
{:else}<p class="lead">{t('Hold a phone to the card and a verse opens. No app is needed to read it.')}</p>{/if}

<div class="seg">{#each [['verse', t('A verse')], ['prayer', t('A prayer')], ['link', t('Something else')]] as [k, n] (k)}<button aria-pressed={s.kind === k} onclick={() => { s.kind = k; tag = ''; }}>{n}</button>{/each}</div>
{#if s.kind === 'verse'}
  <label>{t('Which verse?')}<input type="text" bind:value={s.verse} maxlength="40" placeholder={t('John 3:16')} autocomplete="off" /></label>
  {#if s.verse.trim() && !place?.verse}<p class="note">{t('No verse like that was found. Write it as John 3:16.')}</p>{/if}
{:else if s.kind === 'prayer'}
  <label>{t('Title')}<input type="text" bind:value={s.title} maxlength="80" placeholder={t('For a hard morning')} /></label>
  <label>{t('The prayer')}<textarea bind:value={s.prayer} maxlength="1500"></textarea></label>
  {#if !prayed}<button class="btn wide" disabled={busy || !s.prayer.trim()} onclick={prayer}>{busy ? t('One moment…') : t('Make its page')}</button><p class="note">{t('The prayer gets a page of its own. Anyone with the card or the link can read it.')}</p>{/if}
{:else}
  <label>{t('A link from this site: a study, a wall, a sermon, a group’s voices')}<input type="text" bind:value={s.link} maxlength="300" placeholder="branded4life.net/…" autocomplete="off" /></label>
  {#if s.link.trim() && !link}<p class="note">{t('Only links to branded4life.net can go on a card.')}</p>{/if}
{/if}

{#if url}
  <div class="tapcard" class:near={tag === 'waiting'}>
    <div class="face"><strong>{top}</strong><p>{under}</p><small>branded4life.net</small></div>
    <svg class="qr" viewBox="-2 -2 {code!.n + 4} {code!.n + 4}" role="img" aria-label={t('A square code that opens the same page')} shape-rendering="crispEdges"><rect x="-2" y="-2" width="100%" height="100%" fill="#fff" /><path d={path} fill="#0b0908" /></svg>
  </div>
  {#if tag === 'waiting'}
    <p class="hold" role="status"><b>{t('Hold the blank card to the back of the phone.')}</b><button class="btn soft" onclick={() => { host.tagStop(); tag = ''; }}>{t('Stop')}</button></p>
  {:else}
    {#if tag}<p class={tag === 'done' ? 'good' : 'warn'} role="status">{SAID[tag]}</p>{/if}
    <button class="btn wide" onclick={write}>{tag === 'done' ? t('Write another') : t('Write to a card')}</button>
  {/if}
  <div class="line even"><button class="btn soft" onclick={picture}>{t('Card as a picture')}</button><button class="btn soft" disabled={busy} onclick={sheet}>{t('Sheet of ten to print')}</button></div>
  <p class="note">{t('Any blank NFC card or sticker will do, and they cost little. Writing puts this address on it in place of what was there. You can write it again later.')}</p>
{/if}
{#if problem}<p class="warn" role="alert">{problem}</p>{/if}

<style>
  .tapcard { position: relative; display: grid; grid-template-columns: 1fr 37%; gap: 16px; align-items: center; aspect-ratio: 1.75; max-width: 460px; margin: var(--space-4) auto; padding: 20px; border-radius: 18px; color: #f6ecd8; background: radial-gradient(80% 120% at 10% 0, #4b321e, #0c0806); box-shadow: 0 24px 44px -16px rgb(0 0 0 / 0.75), inset 0 0 0 1px rgb(232 182 89 / 0.3); }
  .face { display: flex; flex-direction: column; min-width: 0; height: 100%; min-height: 0; } .face strong { font: 600 clamp(1.05rem, 5vw, 1.5rem)/1.15 var(--reading-font); color: #e8b659; } .face p { flex: 1; min-height: 0; overflow: hidden; margin: 6px 0; font: 400 clamp(0.74rem, 3.2vw, 0.98rem)/1.42 var(--reading-font); mask-image: linear-gradient(#000 80%, transparent); } .face small { color: #bfae90; font-size: 0.72rem; }
  .qr { width: 100%; border-radius: 10px; }
  .near::before { content: ''; position: absolute; inset: 0; border-radius: inherit; border: 2px solid #e8b659; animation: near 1.5s ease-out infinite; } @keyframes near { from { transform: scale(1); opacity: 0.9; } to { transform: scale(1.16, 1.28); opacity: 0; } }
  .hold { display: grid; gap: 12px; justify-items: center; text-align: center; padding: 12px 0; font-size: 1.1rem; } .good { padding: 14px 16px; border-radius: 16px; border: 1px solid color-mix(in srgb, var(--accent) 50%, transparent); background: color-mix(in srgb, var(--accent) 12%, transparent); }
  .got { margin-bottom: 14px; padding: 24px; } .got p { white-space: pre-line; font-family: var(--reading-font); font-size: 1.25rem; line-height: 1.6; }
  @media (prefers-reduced-motion: reduce) { .near::before { animation: none; opacity: 0.8; } }
</style>
