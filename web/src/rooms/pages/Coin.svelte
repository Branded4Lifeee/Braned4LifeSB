<script lang="ts">
  // A coin for a mark on the road: art for a coin maker, or one of paper today.
  import { host, named, t, wordsOf } from '../host';
  import { behind, markName, marks, sober } from '../sober';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import { paper } from '../print/plain';
  import { coin, printFile, sheetOf, sheetsPdf } from '../print/poster';
  const s = sober();
  const done = behind(s);
  const road = marks(Math.max(done, 366 * 3));
  let at = $state(Math.max(0, road.filter((m) => m.days <= done).length - 1));
  let words = $state('One day at a time');
  let foot = $state('');
  let side = $state<'front' | 'back'>('front');
  const m = $derived(road[at]);
  const size = paper();
  /** "90 days" as its number and its word. */
  const parts = $derived.by(() => { const n = t(...markName(m.days)); const x = /^(\S+)\s+(.+)$/.exec(n); return x ? { mark: x[1], under: x[2] } : { mark: n, under: '' }; });
  const make = async (px: number, which: 'front' | 'back') => coin(px, which, { ...parts, top: words.trim() || ' ', foot: foot.trim() || 'Branded 4 Life', verse: await wordsOf(m.ref), ref: named(m.ref) });
  const draw = $derived.by(() => { void [at, words, foot]; const w = side; return () => make(700, w); });
  // Both sides in one row, two inches across, to cut out and glue back to back.
  async function sheet() {
    const k = 4;
    const out = sheetOf(size.w * k, size.h * k);
    const c = out.getContext('2d')!;
    c.fillStyle = '#fff'; c.fillRect(0, 0, out.width, out.height);
    const px = 144 * k;
    const [a, b] = [await make(px, 'front'), await make(px, 'back')];
    for (let i = 0; i < 4; i++) { const y = 54 * k + i * (px + 18 * k); c.drawImage(a, out.width / 2 - px - 10 * k, y); c.drawImage(b, out.width / 2 + 10 * k, y); }
    return sheetsPdf([out], size, 'Coin');
  }
</script>

<div class="coin"><Look {draw} label={side === 'front' ? t('The front of the coin') : t('The back of the coin')} /></div>
<div class="two">{#each [['front', t('Front')], ['back', t('Back')]] as [k, x] (k)}<button class="btn" class:soft={side !== k} aria-pressed={side === k} onclick={() => (side = k as 'back')}>{x}</button>{/each}</div>
<label>{t('Which mark?')}<select bind:value={at}>{#each road as x, i (x.days)}<option value={i}>{t(...markName(x.days))}</option>{/each}</select></label>
<label>{t('Words around the top')}<input type="text" bind:value={words} maxlength="34" /></label>
<label>{t('Name or group along the foot')}<input type="text" bind:value={foot} maxlength="24" placeholder="Branded 4 Life" /></label>
<Made name="coin.pdf" label={t('Print paper coins')} make={sheet} />
<p class="note">{t('Cut out both sides and glue them to a washer or a poker chip. It weighs something in a pocket.')}</p>
<Made soft name="coin-{side}.png" label={side === 'front' ? t('Save the front for a coin maker') : t('Save the back for a coin maker')} make={async () => printFile(await make(2400, side))} />
<p class="note">{t('Light parts are raised, dark parts are low. Send both sides to a maker of metal coins and ask for a sample first. This coin is from us, not from any fellowship.')}</p>

<style>
  .coin :global(.sheet) { aspect-ratio: 1; max-width: 340px; } .coin :global(canvas) { border-radius: 50% !important; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 6px 0 14px; }
</style>
