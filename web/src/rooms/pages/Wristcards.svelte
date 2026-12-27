<script lang="ts">
  // Bands for children's wrists with a parent's number. Nothing leaves this device.
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import { letters, sheetOf, sheetsPdf } from '../print/poster';
  const s = keep<{ event: string; tel: string; also: string; need: string; name: string; kids: { name: string; need: string }[] }>('wrist', { event: '', tel: '', also: '', need: '', name: '', kids: [] });
  let kid = $state({ name: '', need: '' }), blank = $state(10);
  const list = $derived(s.kids.length ? s.kids : [{ name: '', need: '' }]);
  // One band is 10 by 1 inches, eight to a letter sheet; the short end is glued under.
  const W = 1530, H = 1980, BH = 210;
  async function sheet(all: { name: string; need: string; blank?: boolean }[]): Promise<HTMLCanvasElement> {
    await letters();
    const c = sheetOf(H, W), g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, H, W); g.textBaseline = 'alphabetic';
    const fit = (text: string, font: string, size: number, most: number) => { g.font = `${size}px ${font}`; const w = g.measureText(text).width; g.font = `${w > most ? (size * most) / w : size}px ${font}`; };
    all.forEach((k, i) => {
      const y = 60 + i * (BH + 24), x = 90, w = 1800;
      g.strokeStyle = '#777'; g.lineWidth = 2; g.setLineDash([10, 8]); g.strokeRect(x, y, w, BH); g.setLineDash([]);
      g.fillStyle = '#ddd'; g.fillRect(x, y, 170, BH); g.fillStyle = '#555'; g.font = '26px PressText'; g.textAlign = 'center'; g.save(); g.translate(x + 85, y + BH / 2 + 8); g.rotate(-Math.PI / 2); g.fillText(t('glue here'), 0, 0); g.restore();
      g.textAlign = 'left'; g.fillStyle = '#111';
      const tel = k.blank ? '' : s.tel;
      fit(t('If I am lost, call'), 'PressBold', 44, 560); g.fillText(t('If I am lost, call'), x + 210, y + 66);
      if (tel) { fit(tel, 'PressSlab', 108, 980); g.fillText(tel, x + 210, y + 172); } else { g.fillRect(x + 210, y + 168, 900, 3); }
      const right = x + 1240, most = 530;
      if (s.event) { fit(s.event, 'PressBold', 40, most); g.fillText(s.event, right, y + 58); }
      if (s.also && !k.blank) { fit(t('or {tel}', { tel: s.also }), 'PressText', 40, most); g.fillText(t('or {tel}', { tel: s.also }), right, y + 110); }
      if (k.need) { g.fillStyle = '#a3201a'; fit(k.need, 'PressBold', 40, most); g.fillText(k.need, right, y + 166); }
      // The name stands on the end that is glued under, so that no stranger can read it.
      if (k.name) { g.save(); g.fillStyle = '#555'; g.translate(x + 140, y + BH - 14); g.rotate(-Math.PI / 2); fit(k.name, 'PressText', 28, BH - 30); g.fillText(k.name, 0, 0); g.restore(); }
    });
    return c;
  }
  const pages = async (all: { name: string; need: string; blank?: boolean }[]) => { const out: HTMLCanvasElement[] = []; for (let i = 0; i < all.length; i += 6) out.push(await sheet(all.slice(i, i + 6))); return sheetsPdf(out, { w: 792, h: 612 }, 'Wrist cards'); };
  const draw = $derived.by(() => { const all = JSON.parse(JSON.stringify(list.slice(0, 6))); void [s.event, s.tel, s.also]; return () => sheet(all); });
</script>

<div class="hero"><img src={host.art(72, true)} alt="" /><h2>{t('A number on every wrist')}</h2><p>{t('Print, cut, wrap and tape. Whoever finds your child knows whom to call.')}</p></div>
<label>{t('Your phone number, the one you hear at a rally')}<input type="tel" bind:value={s.tel} maxlength="22" /></label>
<label>{t('A second number')}<input type="tel" bind:value={s.also} maxlength="22" /></label>
<label>{t('Name of the event, or your club')}<input type="text" bind:value={s.event} maxlength="40" /></label>
<h2>{t('Children')}</h2>
{#each s.kids as k, i (i)}<div class="card child"><strong>{k.name}</strong>{#if k.need}<span>{k.need}</span>{/if}<button class="btn soft" onclick={() => (s.kids = s.kids.filter((_, z) => z !== i))}>{t('Take it out')}</button></div>{/each}
<form onsubmit={(e) => { e.preventDefault(); s.kids = [...s.kids, { ...kid }]; kid = { name: '', need: '' }; }}><label>{t('Name')}<input type="text" bind:value={kid.name} maxlength="30" required /></label><label>{t('What must a helper know? An allergy, a medicine')}<input type="text" bind:value={kid.need} maxlength="40" /></label><button class="btn soft" disabled={!kid.name.trim()}>{t('Add this child')}</button></form>
<Look {draw} label={t('The bands')} wide />
<Made name="wrist-cards.pdf" label={t('Print the bands')} make={() => pages(JSON.parse(JSON.stringify(list)))} />
<h2>{t('For everyone who comes')}</h2>
<label>{t('How many empty ones? Parents write the number in')}<input type="number" inputmode="numeric" min="1" max="300" bind:value={blank} /></label>
<Made soft name="wrist-cards-empty.pdf" label={t('Print the empty ones')} make={() => pages(Array.from({ length: Math.min(300, Math.max(1, blank || 1)) }, () => ({ name: '', need: '', blank: true })))} />
<p class="note">{t('The name is printed on the end that is glued under, so no stranger can call your child by name. Clear tape over the whole band keeps it dry. All of this stays on this device.')}</p>

<style>
  .child { display: grid; grid-template-columns: 1fr auto; align-items: center; margin: 8px 0; } .child strong { font: 600 1.25rem var(--reading-font); } .child span { grid-row: 2; color: var(--muted); } .child button { grid-row: 1 / 3; grid-column: 2; }
</style>
