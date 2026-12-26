<script lang="ts">
  // Meetings gone to, and a sheet to print with room for a signature.
  import { host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import { readFont } from '../print/font';
  import { writePdf, widthOf, type Fonts, type Ink, type Sheet } from '../print/pdf';
  interface Went { id: string; day: string; what: string; at: string }
  const s = keep<{ name: string; went: Went[] }>('soberlog', { name: '', went: [] });
  let day = $state(isoDay());
  let what = $state('');
  let at = $state('');
  let sure = $state('');
  let from = $state('');
  let busy = $state(false);
  let problem = $state('');
  const list = $derived([...s.went].sort((a, b) => b.day.localeCompare(a.day)));
  const known = $derived([...new Set(s.went.map((w) => w.what))]);
  const places = $derived([...new Set(s.went.map((w) => w.at).filter(Boolean))]);
  const show = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  function add(e: Event) {
    e.preventDefault();
    if (!what.trim() || !day) return;
    s.went = [...s.went, { id: `${Date.now()}`, day, what: what.trim(), at: at.trim() }];
    what = ''; at = ''; day = isoDay();
  }
  function remove(w: Went) { if (sure !== w.id) return void (sure = w.id); s.went = s.went.filter((x) => x.id !== w.id); sure = ''; }

  const SIZE = { w: 612, h: 792 };
  const INK: Ink = [0.1, 0.09, 0.08];
  const SOFT: Ink = [0.42, 0.4, 0.37];
  async function print() {
    busy = true; problem = '';
    try {
      const load = async (name: string, as: string) => { const b = await host.asset(`fonts/${name}`); if (!b) throw new Error(name); return readFont(new Uint8Array(await b.arrayBuffer()), as); };
      const [text, bold] = await Promise.all([load('Spectral-Regular.ttf', 'Spectral'), load('Spectral-SemiBold.ttf', 'SpectralSemiBold')]);
      const fonts: Fonts = { text, bold };
      const fit = (x: string, wide: number) => { let y = x; while (y && widthOf(text, y, 11) > wide) y = y.slice(0, -1); return y === x ? x : `${y.trimEnd()}…`; };
      const rows: (Went | null)[] = list.filter((w) => !from || w.day >= from).reverse();
      const each = 16;
      // Always a few empty lines, to fill in by hand.
      while (rows.length % each || !rows.length) rows.push(null);
      const X = [54, 168, 318, 432];
      const sheets: Sheet[] = [];
      for (let p = 0; p * each < rows.length; p++) {
        const ops: Sheet['ops'] = [{ k: 'words', x: 54, y: 72, f: 'bold', size: 22, ink: INK, text: t('Meetings attended') }];
        ops.push({ k: 'words', x: 54, y: 104, f: 'text', size: 11, ink: SOFT, text: t('Name') }, { k: 'line', x: 90, y: 107, w: 220, ink: SOFT, thick: 0.6 });
        if (s.name.trim()) ops.push({ k: 'words', x: 94, y: 103, f: 'text', size: 12, ink: INK, text: fit(s.name.trim(), 210) });
        [t('Date'), t('Meeting'), t('Place'), t('Signature')].forEach((h, i) => ops.push({ k: 'words', x: X[i], y: 140, f: 'bold', size: 11, ink: INK, text: h }));
        ops.push({ k: 'line', x: 54, y: 147, w: 504, ink: INK, thick: 1.2 });
        rows.slice(p * each, (p + 1) * each).forEach((w, i) => {
          const y = 172 + i * 35;
          if (w) [show(w.day), w.what, w.at].forEach((x, c) => ops.push({ k: 'words', x: X[c], y, f: 'text', size: 11, ink: INK, text: fit(x, [108, 144, 108][c]) }));
          ops.push({ k: 'line', x: 54, y: y + 9, w: 504, ink: SOFT, thick: 0.5 });
        });
        ops.push({ k: 'words', x: 54, y: 756, f: 'text', size: 9, ink: SOFT, text: `${p + 1} / ${rows.length / each}` });
        sheets.push({ ops });
      }
      await host.shareFile(await writePdf(sheets, SIZE, fonts, t('Meetings attended')), `${t('Meetings attended')}.pdf`);
    } catch { problem = t('The pages could not be made. Check the connection and try again.'); }
    busy = false;
  }
</script>

<p class="lead">{t('For you, for a sponsor, or for a court. Write down each meeting, then print the sheet and have it signed.')}</p>
<form class="card" onsubmit={add}>
  <label>{t('Date')}<input type="date" bind:value={day} max={isoDay()} required /></label>
  <label>{t('Which meeting')}<input type="text" bind:value={what} maxlength="60" list="sober-what" required /></label>
  <label>{t('Where')}<input type="text" bind:value={at} maxlength="60" list="sober-at" /></label>
  <datalist id="sober-what">{#each known as x}<option value={x}></option>{/each}</datalist>
  <datalist id="sober-at">{#each places as x}<option value={x}></option>{/each}</datalist>
  <button class="btn wide">{t('Write it down')}</button>
</form>
{#if list.length}
  <h2>{list.length === 1 ? t('One meeting') : t('{n} meetings', { n: list.length })}</h2>
  <ul>{#each list as w (w.id)}<li><div><strong>{w.what}</strong><span>{show(w.day)}{w.at ? `, ${w.at}` : ''}</span></div><button class="link" onclick={() => remove(w)}>{sure === w.id ? t('Tap again to delete') : t('Delete')}</button></li>{/each}</ul>
{/if}
<h2>{t('Print the sheet')}</h2>
<label>{t('Your name on it, if you want it there')}<input type="text" bind:value={s.name} maxlength="60" autocomplete="off" /></label>
{#if list.length}<label>{t('From this date on')}<input type="date" bind:value={from} max={isoDay()} /></label>{/if}
<button class="btn wide" disabled={busy} onclick={print}>{busy ? t('Making the pages…') : list.length ? t('Make the sheet') : t('Make an empty sheet')}</button>
{#if problem}<p class="warn" role="alert">{problem}</p>{/if}
<p class="note">{t('A court may want its own form. Ask first. This list stays on this device; it is not in your backup.')}</p>

<style>
  form label { margin: 0 0 8px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }
  li div { display: grid; gap: 2px; min-width: 0; }
  li strong { font: 600 1.12rem/1.3 var(--reading-font); overflow-wrap: anywhere; }
  li span { color: var(--muted); font-size: 0.93rem; }
  .link { min-height: 44px; flex: none; }
</style>
