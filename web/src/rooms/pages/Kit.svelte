<script lang="ts">
  // Pick a template, change any words, add a name and a colour, and send the
  // pictures and the text.
  import { host, named, placeOf, t, tongue, wordsOf } from '../host';
  import { keep } from '../keep.svelte';
  import kits from '../content/kit.json';
  interface Part { t: string; ref: string; ask: string }
  interface Mine { id: string; k: string; title: string; parts: Part[] }
  const s = keep<{ by: string; colour: string; mine: Mine[] }>('kit', { by: '', colour: '#7a2e1f', mine: [] });
  let open = $state<string | null>(null);
  let busy = $state(false);
  let sure = $state(false);
  const m = $derived(s.mine.find((x) => x.id === open));
  const COLOURS = ['#7a2e1f', '#1f3f5f', '#23452f', '#4a2a5c', '#1c1814', '#8a5a1e'];
  function begin(k: (typeof kits)[number]) { const id = `${Date.now()}`; s.mine = [{ id, k: k.k, title: k.k === 'blank' ? '' : k.t, parts: (k.parts as unknown as [string, string, string][]).map(([a, b, c]) => ({ t: a, ref: b, ask: c })) }, ...s.mine]; open = id; scrollTo(0, 0); }
  // "John 3:16" or "JHN 3:16", as people type it.
  const code = (r: string) => { const q = r.trim(); if (placeOf(q)) return q; const x = /^(.+?) (\d+(?::\d+)?)/.exec(q); if (!x) return ''; const n = x[1].toLowerCase().replace(/^psalm$/, 'psalms'); const b = host.books.find((y) => y.name.toLowerCase() === n) ?? host.books.find((y) => y.name.toLowerCase().startsWith(n)); return b ? `${b.code} ${x[2]}` : ''; };
  function wrap(c: CanvasRenderingContext2D, text: string, width: number) { const out: string[] = []; let row = ''; for (const w of text.split(' ')) { if (row && c.measureText(`${row} ${w}`).width > width) { out.push(row); row = w; } else row = row ? `${row} ${w}` : w; } if (row) out.push(row); return out; }
  async function card(p: Part, i: number): Promise<Blob | null> {
    const ref = code(p.ref), words = ref ? await wordsOf(ref) : '';
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 500, 1350); g.addColorStop(0, s.colour); g.addColorStop(1, '#0c0a08'); x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
    const glow = x.createRadialGradient(850, 160, 0, 850, 160, 760); glow.addColorStop(0, 'rgb(255 205 130 / .38)'); glow.addColorStop(1, 'transparent'); x.fillStyle = glow; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = '#e8c37a'; x.font = '600 34px sans-serif'; x.fillText(`${m!.title}  ·  ${i + 1}`, 80, 130, 920);
    x.fillStyle = '#fff'; x.font = '600 92px Spectral, Georgia, serif'; let y = 260; for (const r of wrap(x, p.t, 920)) { x.fillText(r, 80, y); y += 100; }
    let size = 54, rows: string[] = []; do { x.font = `${size}px Spectral, Georgia, serif`; rows = wrap(x, words, 920); size -= 3; } while (rows.length * size * 1.4 > 1060 - y && size > 24);
    y += 30; x.fillStyle = '#f3e6cd'; for (const r of rows) { x.fillText(r, 80, y); y += size * 1.45; }
    x.fillStyle = '#e8c37a'; x.font = '600 38px sans-serif'; x.fillText(ref ? named(ref) : p.ref, 80, y + 34);
    x.fillStyle = '#fff'; x.font = '600 34px sans-serif'; x.fillText(s.by, 80, 1270, 920);
    return new Promise((r) => c.toBlob(r, 'image/png'));
  }
  async function send(p: Part, i: number) { busy = true; try { await document.fonts?.load('600 40px Spectral'); const b = await card(p, i); if (b) await host.shareFile(b, `${m!.title || 'study'}-${i + 1}.png`); } finally { busy = false; } }
  async function text() { const out = [m!.title, s.by, '']; for (const [i, p] of m!.parts.entries()) { const ref = code(p.ref); out.push(`${i + 1}. ${p.t}`, ref ? `${named(ref)}: ${await wordsOf(ref)}` : p.ref, p.ask, ''); } await host.share(out.join('\n').trim()); }
</script>

{#if m}
  <button class="btn soft" onclick={() => (open = null)}>{t('All your series')}</button>
  <label>{t('Title')}<input type="text" bind:value={m.title} maxlength="60" /></label>
  <label>{t('Your name or your church')}<input type="text" bind:value={s.by} maxlength="60" /></label>
  <div class="line">{#each COLOURS as c}<button class="ink" style="background:{c}" aria-label={t('Color')} aria-pressed={s.colour === c} onclick={() => (s.colour = c)}></button>{/each}</div>
  {#each m.parts as p, i}
    <article class="card part" style="--c:{s.colour}">
      <div class="face" lang={tongue()}><span>{m.title} · {i + 1}</span><strong>{p.t}</strong><p>{#await code(p.ref) ? wordsOf(code(p.ref)) : ''}{:then w}{w}{/await}</p><em>{code(p.ref) ? named(code(p.ref)) : ''}</em><small>{s.by}</small></div>
      <label>{t('Heading')}<input type="text" bind:value={p.t} maxlength="60" /></label>
      <label>{t('Verse')}<input type="text" value={code(p.ref) ? named(code(p.ref)) : p.ref} onchange={(e) => (p.ref = code(e.currentTarget.value) || e.currentTarget.value)} /></label>
      <label>{t('Question')}<input type="text" bind:value={p.ask} maxlength="200" /></label>
      <div class="line"><button class="btn soft" disabled={busy} onclick={() => send(p, i)}>{t('Send the picture')}</button><button class="link" onclick={() => (m.parts = m.parts.filter((_, n) => n !== i))}>{t('Remove')}</button></div>
    </article>
  {/each}
  <button class="btn soft wide" onclick={() => (m.parts = [...m.parts, { t: '', ref: '', ask: '' }])}>{t('Add a part')}</button>
  <button class="btn wide gap" onclick={text}>{t('Send the whole study as text')}</button>
  <button class="link" onclick={() => { if (!sure) return void (sure = true); s.mine = s.mine.filter((x) => x.id !== open); open = null; sure = false; }}>{sure ? t('Tap again to delete') : t('Delete this series')}</button>
{:else}
  <p class="lead">{t('Pick a shape. Change every word. Put your own name and color on it.')}</p>
  <div class="cards" lang={tongue()}>{#each kits as k}<button class="card" onclick={() => begin(k)}><strong>{k.t}</strong><span>{k.x}</span></button>{/each}</div>
  {#if s.mine.length}<h2>{t('Yours')}</h2><div class="cards">{#each s.mine as x (x.id)}<button class="card" onclick={() => { open = x.id; scrollTo(0, 0); }}><strong>{x.title || t('No title yet')}</strong><span>{t('{n} parts', { n: x.parts.length })}</span></button>{/each}</div>{/if}
{/if}

<style>
  .ink { width: 46px; height: 46px; border-radius: 50%; border: 3px solid var(--line); cursor: pointer; } .ink[aria-pressed='true'] { border-color: var(--accent); }
  .part { margin: 16px 0; padding: 12px !important; } .gap { margin: 10px 0; } .link { min-height: 44px; }
  .face { display: grid; align-content: start; gap: 8px; min-height: 260px; padding: 20px; border-radius: 12px; background: radial-gradient(70% 60% at 85% 8%, rgb(255 205 130 / 0.38), transparent), linear-gradient(160deg, var(--c), #0c0a08); color: #fff; }
  .face span, .face em { color: #e8c37a; font-style: normal; font-weight: 600; font-size: 0.86rem; } .face strong { font: 600 1.8rem/1.1 var(--reading-font); } .face p { font-family: var(--reading-font); } .face small { margin-top: auto; }
</style>
