<script lang="ts">
  // The rides you have done, on this phone alone. A road is drawn from where
  // the phone was; a ride can also be written in by hand.
  import { onDestroy } from 'svelte';
  import { host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import { drawn, follow, inMiles, long, longer, type Ridden } from '../road';
  const s = keep<{ all: Ridden[] }>('ridelog', { all: [] });
  const k = inMiles() ? 1.609344 : 1;
  let on = $state(false), km = $state(0), mins = $state(0), lost = $state(false), add = $state(false), open = $state(''), sure = $state('');
  let form = $state({ title: '', day: isoDay(), dist: '', with: '', note: '' });
  let road = $state.raw<[number, number][]>([]), began = 0, last = 0, stop = () => {};
  const total = $derived(s.all.reduce((n, r) => n + r.km, 0));
  const year = $derived(s.all.filter((r) => r.day.startsWith(isoDay().slice(0, 4))).reduce((n, r) => n + r.km, 0));
  // Paul walked and sailed about 16,000 km on the roads of Acts.
  const PAUL = 16_000;
  function begin() { on = true; km = 0; mins = 0; road = []; began = last = Date.now(); host.awake(true); stop = follow(12, (p) => { const now = Date.now(); mins = Math.round((now - began) / 6e4); lost = !p; if (p) { const next = [...road]; km += longer(next, p, (now - last) / 1000 || 12); road = next; last = now; } }); }
  function end() { stop(); on = false; host.awake(false); if (km < 0.2) return; const step = Math.ceil(road.length / 400); const id = `r${began}`; s.all = [{ id, title: t('A ride'), day: isoDay(new Date(began)), km: Math.round(km * 10) / 10, mins, road: road.filter((_, i) => i % step === 0 || i === road.length - 1), with: '', note: '' }, ...s.all]; open = id; }
  const write = (e: Event) => { e.preventDefault(); s.all = [{ id: `r${Date.now()}`, title: form.title.trim(), day: form.day, km: Math.round((Number(form.dist) || 0) * k * 10) / 10, mins: 0, road: [], with: form.with.trim(), note: form.note.trim() }, ...s.all].sort((a, b) => b.day.localeCompare(a.day)); add = false; form.title = form.dist = form.with = form.note = ''; };
  const change = (id: string, f: 'title' | 'with' | 'note', v: string) => (s.all = s.all.map((r) => (r.id === id ? { ...r, [f]: v } : r)));
  onDestroy(() => { if (on) end(); });
</script>

{#if on}
  <div class="live"><span class="eyebrow">{t('Riding')}</span><strong>{long(km)}</strong><span>{t('{n} minutes', { n: mins })}</span><svg viewBox="0 0 320 200" aria-hidden="true"><path d={drawn(road, 320, 200, 14)} /></svg>{#if lost}<p>{t('The phone could not say where it is.')}</p>{/if}<button class="btn wide" onclick={end}>{t('End the ride')}</button></div>
{:else}
  {#if s.all.length}<div class="sum"><strong>{long(total)}</strong><span>{t('{n} rides. {far} this year.', { n: s.all.length, far: long(year) })}</span>
    <div class="bar" aria-hidden="true"><i style="width:{Math.min(100, (total / PAUL) * 100)}%"></i></div><p>{total >= PAUL ? t('That is farther than Paul went on all his roads in Acts.') : t('Paul went about {far} on the roads of Acts, on foot and by ship. You are at {n} percent.', { far: long(PAUL), n: ((total / PAUL) * 100).toFixed(1) })}</p></div>
  {:else}<div class="hero"><img src={host.art(95, true)} alt="" /><h2>{t('Remember the roads')}</h2><p>{t('Where you went, how far, and who was with you. It stays on this phone.')}</p></div>{/if}
  <button class="btn wide go" onclick={begin}>{t('Start a ride')}</button>
  <button class="btn soft wide gap" onclick={() => (add = !add)}>{t('Write one in')}</button>
  {#if add}<form class="card gap" onsubmit={write}><label>{t('Where did you go?')}<input type="text" bind:value={form.title} maxlength="60" required /></label><div class="pair"><label>{t('Day')}<input type="date" bind:value={form.day} max={isoDay()} required /></label><label>{inMiles() ? t('How many miles?') : t('How many kilometers?')}<input type="number" bind:value={form.dist} min="0" step="0.1" inputmode="decimal" required /></label></div><label>{t('Who was with you?')}<input type="text" bind:value={form.with} maxlength="120" /></label><label>{t('What do you want to remember?')}<textarea rows="2" bind:value={form.note} maxlength="600"></textarea></label><button class="btn wide">{t('Keep it')}</button></form>{/if}
  {#each s.all as r (r.id)}
    <article class="card">
      <button class="head" aria-expanded={open === r.id} onclick={() => (open = open === r.id ? '' : r.id)}>
        {#if r.road.length > 1}<svg viewBox="0 0 84 60" aria-hidden="true"><path d={drawn(r.road, 84, 60, 6)} /></svg>{/if}
        <span><strong>{r.title}</strong><span>{new Date(`${r.day}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })} · {long(r.km)}</span>{#if r.with}<span>{t('With {names}', { names: r.with })}</span>{/if}</span></button>
      {#if open === r.id}
        {#if r.road.length > 1}<svg class="wide" viewBox="0 0 320 200" role="img" aria-label={t('The road you took')}><path d={drawn(r.road, 320, 200, 14)} /></svg>{/if}
        <label>{t('Name')}<input type="text" value={r.title} maxlength="60" onchange={(e) => change(r.id, 'title', e.currentTarget.value)} /></label><label>{t('Who was with you?')}<input type="text" value={r.with} maxlength="120" onchange={(e) => change(r.id, 'with', e.currentTarget.value)} /></label><label>{t('What do you want to remember?')}<textarea rows="3" value={r.note} maxlength="600" onchange={(e) => change(r.id, 'note', e.currentTarget.value)}></textarea></label>
        <button class="btn soft wide" onclick={() => { if (sure === r.id) s.all = s.all.filter((x) => x.id !== r.id); else sure = r.id; }}>{sure === r.id ? t('Tap again to delete') : t('Delete')}</button>{/if}
    </article>
  {/each}
{/if}
<p class="note">{t('While it counts, the page has to stay open and the screen stays on. The road never leaves this phone. Rides from Ride together come in here by themselves.')}</p>

<style>
  .go { min-height: 68px; font-size: 1.25rem; } .gap { margin-top: 10px; } .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; } svg path { fill: none; stroke: var(--accent); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .live { display: grid; justify-items: center; gap: 6px; padding: 26px 18px; border-radius: 26px; background: #0f0c08; color: #f6ecd8; } .live strong { font: 700 clamp(3rem, 16vw, 5rem)/1 var(--ui-font); font-variant-numeric: tabular-nums; } .live svg { width: 100%; }
  .sum { margin-bottom: 16px; padding: 22px; border: 1px solid var(--line); border-radius: 24px; background: var(--surface); } .sum strong { display: block; font: 600 clamp(2.4rem, 12vw, 3.6rem)/1.05 var(--reading-font); } .sum > span { color: var(--muted); } .bar { height: 8px; margin: 16px 0 10px; border-radius: 4px; background: var(--line); overflow: hidden; } .bar i { display: block; height: 100%; background: var(--accent); } .sum p { margin: 0; }
  article { margin: 10px 0; } .head { display: flex; align-items: center; gap: 14px; width: 100%; padding: 0; border: 0; background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; } .head svg { flex: none; width: 84px; height: 60px; } .head > span { display: grid; } .head strong { font: 600 1.25rem var(--reading-font); } .head span span { color: var(--muted); } .wide { width: 100%; }
</style>
