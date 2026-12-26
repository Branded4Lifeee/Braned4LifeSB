<script lang="ts">
  import { host, t, tongue, type Story } from '../host';
  import { keep } from '../keep.svelte';
  import Pen, { line, type Stroke } from '../parts/Pen.svelte';
  const kept = keep<Record<string, Stroke[][]>>('draw', {});
  const s = keep<{ by: string }>('draw.by', { by: '' });
  let stories = $state<Story[]>([]);
  host.stories().then((x) => (stories = x)).catch(() => {});
  let id = $state<string | null>(null);
  let page = $state(0);
  let ink = $state('#1c1814');
  let size = $state(10);
  let strokes = $state<Stroke[]>([]);
  let book = $state(false);
  const story = $derived(stories.find((x) => x.id === id));
  // Four or five scenes, spread through the story.
  const scenes = $derived.by(() => { const f = story?.frames ?? []; const n = Math.min(5, f.length); return Array.from({ length: n }, (_, i) => f[Math.floor((i * (f.length - 1)) / Math.max(1, n - 1))]); });
  const INKS = ['#1c1814', '#d8402f', '#ef8a24', '#f2c62e', '#3f9a4e', '#2f7fc4', '#7a4aa8', '#8a5a34', '#f3b99a', '#ffffff'];
  function open(x: string) { id = x; page = 0; book = false; strokes = kept[x]?.[0] ?? []; scrollTo(0, 0); }
  function save() { if (!id) return; const all = $state.snapshot(kept[id]) ?? []; while (all.length <= page) all.push([]); all[page] = $state.snapshot(strokes); kept[id] = all; }
  function turn(n: number) { save(); page = n; strokes = kept[id!]?.[n] ?? []; scrollTo(0, 0); }
  function wrap(x: CanvasRenderingContext2D, text: string, y: number) { let row = ''; for (const w of text.split(' ')) { if (x.measureText(`${row} ${w}`).width > 900) { x.fillText(row.trim(), 50, y); y += 46; row = ''; } row += ` ${w}`; } x.fillText(row.trim(), 50, y); return y + 46; }
  async function send() {
    if (!story || !id) return;
    const c = document.createElement('canvas'); c.width = 1000; c.height = 260 + scenes.length * 1120;
    const x = c.getContext('2d')!; x.fillStyle = '#fbf4e4'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#8a5a1e'; x.font = '600 70px Spectral, Georgia, serif'; x.fillText(story.title, 50, 120, 900);
    x.font = '36px Spectral, Georgia, serif'; x.fillText(s.by ? t('Pictures by {name}', { name: s.by }) : '', 50, 185);
    let y = 230;
    scenes.forEach((f, i) => { x.save(); x.translate(0, y); x.fillStyle = '#fff'; x.fillRect(30, 0, 940, 750); x.beginPath(); x.rect(30, 0, 940, 750); x.clip(); for (const l of kept[id!]?.[i] ?? []) line(x, l); x.restore(); x.fillStyle = '#2b2216'; x.font = '34px Spectral, Georgia, serif'; wrap(x, f, y + 805); y += 1120; });
    c.toBlob((b) => b && void host.shareFile(b, `${story.title}.png`), 'image/png');
  }
</script>

{#if story && book}
  <div class="bookish" lang={tongue()}><h2>{story.title}</h2>{#if s.by}<p>{t('Pictures by {name}', { name: s.by })}</p>{/if}
    {#each scenes as f, i}<figure><Pen strokes={kept[id!]?.[i] ?? []} high={750} label={t('Picture {n}', { n: i + 1 })} locked /><figcaption>{f}</figcaption></figure>{/each}
    <p class="end">{t('The end')}</p></div>
  <button class="btn wide" onclick={send}>{t('Send the book')}</button>
  <button class="btn soft wide gap" onclick={() => { book = false; id = null; }}>{t('Draw another story')}</button>
{:else if story}
  <span class="eyebrow">{t('Page {n} of {all}', { n: page + 1, all: scenes.length })}</span>
  <p class="tale" lang={tongue()}>{scenes[page]}</p>
  <button class="link hear" onclick={() => host.say(scenes[page], 'en', 0.9)}>{t('Read it to me')}</button>
  {#key page}<Pen bind:strokes high={750} {ink} {size} label={t('Draw here')} onlift={save} />{/key}
  <div class="inks">{#each INKS as c}<button style="background:{c}" aria-pressed={ink === c} aria-label={t('Color')} onclick={() => (ink = c)}></button>{/each}</div>
  <div class="line even">{#each [[8, '·'], [20, '•'], [56, '●']] as [w, d]}<button class="btn soft" aria-pressed={size === w} class:on={size === w} onclick={() => (size = w as number)} aria-label={t('Brush')}>{d}</button>{/each}<button class="btn soft" onclick={() => { strokes = strokes.slice(0, -1); save(); }}>{t('Undo')}</button></div>
  <div class="line even"><button class="btn soft" onclick={() => (page ? turn(page - 1) : (save(), (id = null)))}>{t('Back')}</button>{#if page < scenes.length - 1}<button class="btn" onclick={() => turn(page + 1)}>{t('Next page')}</button>{:else}<button class="btn" onclick={() => { save(); book = true; scrollTo(0, 0); }}>{t('Make my book')}</button>{/if}</div>
{:else}
  <p class="lead">{t('Pick a story, draw the pictures, and it becomes your own book.')}</p>
  <label>{t('Who is drawing?')}<input type="text" bind:value={s.by} maxlength="30" /></label>
  <div class="cards two" lang={tongue()}>{#each stories as x (x.id)}<button class="card" class:on={kept[x.id]} onclick={() => open(x.id)}><img class="thumb" src={host.storyArt(x.id)} alt="" loading="lazy" /><strong>{x.title}</strong></button>{/each}</div>
{/if}

<style>
  .tale { font-family: var(--reading-font); font-size: 1.3rem; line-height: 1.45; margin: 6px 0; } .hear { min-height: 44px; }
  .inks { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin: 14px 0; } .inks button { height: 52px; border-radius: 16px; border: 4px solid var(--line); cursor: pointer; } .inks [aria-pressed='true'] { border-color: var(--accent); transform: scale(1.06); }
  .on { background: color-mix(in srgb, var(--accent) 24%, transparent) !important; } .gap { margin-top: 10px; }
  .bookish { padding: 26px 16px; border-radius: 12px; background: #fbf4e4; color: #2b2216; margin-bottom: 14px; } .bookish h2 { border: 0 !important; margin: 0 !important; color: #8a5a1e !important; font-size: 2.2rem !important; } figure { margin: 22px 0; } figcaption { margin-top: 10px; font-family: var(--reading-font); font-size: 1.1rem; line-height: 1.5; } figure :global(canvas) { background: #fff; } .end { text-align: center; font: 600 1.6rem var(--reading-font); }
</style>
