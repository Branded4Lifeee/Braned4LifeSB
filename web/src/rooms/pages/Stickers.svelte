<script lang="ts">
  // Round and long stickers to print at home, or art for one patch.
  import { host, named, t, tongue } from '../host';
  import give from '../content/wear.json';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import { paper } from '../print/plain';
  import { printFile, roundel, sheetOf, sheetsPdf, strip } from '../print/poster';
  let at = $state(0);
  let shape = $state<'round' | 'long'>('round');
  let tone = $state(0);
  const size = paper();
  const p = $derived(give[at]);
  // Field, ink, second ink.
  const TONES: [string, string, string, () => string][] = [['#14110e', '#f0e2c4', '#d99a3c', () => t('Black')], ['#f3e9d2', '#14110e', '#9c2417', () => t('Bone')], ['#7a1b16', '#f6ead0', '#f0bf62', () => t('Red')]];
  const one = (px: number) => { const [field, ink, spot] = TONES[tone]; return shape === 'round' ? roundel(px, { top: p.big, foot: named(p.ref), art: p.art, field, ink }) : strip(px, px / 3, { big: p.big, ref: named(p.ref), field, ink, spot }); };
  // Six rounds of 3 inches or six strips of 7 by 2.33, on one sheet.
  async function sheet(k: number) {
    const out = sheetOf(size.w * k, size.h * k);
    const c = out.getContext('2d')!;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, out.width, out.height);
    const w = (shape === 'round' ? 216 : 324) * k;
    const pic = await one(Math.round(w));
    const [cols, rows] = shape === 'round' ? [2, 3] : [1, 6];
    const [gx, gy] = [(out.width - cols * w) / (cols + 1), (out.height - rows * pic.height) / (rows + 1)];
    for (let i = 0; i < cols * rows; i++) c.drawImage(pic, gx + (i % cols) * (w + gx), gy + Math.floor(i / cols) * (pic.height + gy));
    return out;
  }
  const draw = $derived.by(() => { void [at, shape, tone]; return () => sheet(1.5); });
</script>

<p class="lead">{t('For a helmet, a toolbox or a lunch pail. Print them on sticker paper, or send the art to a sticker shop.')}</p>
<div class="two">{#each [['round', t('Round')], ['long', t('Long')]] as [k, x] (k)}<button class="btn" class:soft={shape !== k} aria-pressed={shape === k} onclick={() => (shape = k as 'long')}>{x}</button>{/each}</div>
<Look {draw} label={p.big} />
<div class="dots" role="group" aria-label={t('Color')}>{#each TONES as [c, , , x], i (c)}<button style="--i:{c}" aria-pressed={tone === i} aria-label={x()} onclick={() => (tone = i)}></button>{/each}</div>
<div class="list" role="group" aria-label={t('Words')} lang={tongue()}>{#each give as x, i (x.k)}<button class="pick" aria-pressed={at === i} onclick={() => (at = i)}><strong>{x.big}</strong><span>{named(x.ref)}</span></button>{/each}</div>
<Made name="stickers-{p.k}.pdf" label={t('Make a sheet of stickers')} make={async () => sheetsPdf([await sheet(4)], size, p.big)} />
<Made soft name="{shape === 'round' ? 'patch' : 'sticker'}-{p.k}.png" label={shape === 'round' ? t('Save the art for a patch') : t('Save the art for a sticker shop')} make={async () => printFile(await one(2400))} />
{#if shape === 'round'}<p class="note">{t('Wear it as one patch by itself. A patch with a bar above it and a bar below is how motorcycle clubs mark their members, and they take that seriously.')}</p>{/if}

<style>
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 14px 0; }
  .dots { display: flex; gap: 12px; margin: 14px 0; } .dots button { width: 48px; height: 48px; border-radius: 50%; border: 3px solid var(--surface); outline: 2px solid var(--line); background: var(--i); cursor: pointer; } .dots [aria-pressed='true'] { outline: 3px solid var(--accent); }
  .pick { display: flex; width: 100%; justify-content: space-between; align-items: center; gap: 12px; min-height: 56px; padding: 10px 14px; border: 1.5px solid transparent; border-bottom-color: var(--line); background: none; color: var(--text); text-align: left; cursor: pointer; border-radius: 12px; } .pick strong { font: 600 1.12rem/1.2 var(--reading-font); } .pick span { flex: none; color: var(--muted); font-size: 0.92rem; } .pick[aria-pressed='true'] { border-color: var(--accent); }
</style>
