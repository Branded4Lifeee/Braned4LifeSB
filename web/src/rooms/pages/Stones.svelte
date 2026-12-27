<script lang="ts">
  // Standing stones: the spot where God did something, with your own voice.
  // In the app the phone can speak up when you come by there again.
  import { host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import { far, long, mapAt, way, wind, type Spot } from '../road';
  import Photo from '../parts/Photo.svelte';
  import Play from '../parts/Play.svelte';
  import Recorder from '../parts/Recorder.svelte';
  import Ref from '../parts/Ref.svelte';
  interface Stone extends Spot { id: string; name: string; day: string; words: string; voice: string; photo: string }
  const s = keep<{ all: Stone[]; on: boolean }>('stones', { all: [], on: false });
  let me = $state<Spot | null>(null), adding = $state(false), busy = $state(false), problem = $state(''), sure = $state(''), open = $state('');
  let form = $state({ name: '', words: '', day: isoDay(), voice: '', photo: '', type: '' }), at = $state<Spot | null>(null);
  const list = $derived([...s.all].sort((a, b) => (me ? far(me, a) - far(me, b) : b.day.localeCompare(a.day))));
  const here = $derived(me ? list.find((x) => far(me!, x) < 0.4) : undefined);
  async function where(): Promise<Spot | null> { busy = true; problem = ''; const p = await host.here().catch(() => null); busy = false; if (!p) problem = t('The phone could not say where it is.'); return p; }
  const read = (x: string) => { const m = /(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/.exec(x); return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? { lat: +m[1], lon: +m[2] } : null; };
  async function watch(on = s.on) {
    const ok = await host.nearby(on ? s.all.map((x) => ({ id: x.id, name: x.name, lat: x.lat, lon: x.lon, far: 400 })) : [], { title: '', words: t('You set a stone here. Tap to hear yourself tell it.'), call: '', phone: '' }, 'stones').catch(() => false);
    s.on = on && ok;
    problem = on && !ok ? t('The phone did not allow it. In the settings of this app, set Location to “Allow all the time”, and try again.') : '';
  }
  async function voice(f: Blob) { const name = `stone-${Date.now()}`; await host.keep(name, f); form.voice = name; }
  async function photo(from: 'camera' | 'album') { const f = await host.photo(from).catch(() => null); if (!f) return; const name = `stone-photo-${Date.now()}`; await host.keep(name, f); form.photo = name; }
  async function set() {
    const spot = at ?? read(form.type);
    if (!spot) return void (problem = t('Those numbers could not be read. They look like 40.7128, -74.0060.'));
    const { type: _, ...rest } = $state.snapshot(form);
    s.all = [{ ...rest, name: form.name.trim(), words: form.words.trim(), id: `${Date.now()}`, lat: spot.lat, lon: spot.lon }, ...s.all];
    adding = false; at = null; Object.assign(form, { name: '', words: '', day: isoDay(), voice: '', photo: '', type: '' });
    if (s.on) await watch();
  }
  async function drop(x: Stone) { if (sure !== x.id) return void (sure = x.id); s.all = s.all.filter((y) => y.id !== x.id); if (s.on) await watch(s.all.length > 0); }
</script>

{#snippet stone(x: Stone)}
  <article class="card" class:near={here === x}>
    <button class="head" aria-expanded={open === x.id || here === x} onclick={() => (open = open === x.id ? '' : x.id)}><svg viewBox="0 0 40 48" aria-hidden="true"><path d="M8 46C4 34 6 10 16 4c8-4 16 6 18 20 1 9 0 17-2 22z" /></svg><span><strong>{x.name}</strong><span>{new Date(`${x.day}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}{#if me}{' · '}{far(me, x) < 0.4 ? t('right here') : t('{far}, to the {way}', { far: long(far(me, x)), way: wind(way(me, x)) })}{/if}</span></span></button>
    {#if open === x.id || here === x}
      {#if x.photo}<div class="pic"><Photo id={x.photo} alt={x.name} /></div>{/if}
      {#if x.voice}<Play name={x.voice} label={t('You, telling it')} />{/if}
      {#if x.words}<p>{x.words}</p>{/if}
      <div class="line even"><a class="btn soft" href={mapAt(x, x.name)}>{t('Show the way')}</a><button class="btn soft" onclick={() => drop(x)}>{sure === x.id ? t('Tap again to delete') : t('Delete')}</button></div>{/if}
  </article>
{/snippet}

<div class="hero"><img src={host.art(30, true)} alt="" /><h2>{t('Set a stone where God did it')}</h2><p>{t('Joshua had twelve stones set up, so that when children asked, someone would tell it. Mark the spot. Tell it in your own voice.')}</p></div>
<Ref at="JOS 4:6" />
{#if here}<p class="good" role="status">{t('You are standing at one of your stones.')}</p>{/if}
{#if adding}
  <div class="card">
    <h2>{t('A new stone')}</h2>
    <label>{t('What do you call this place?')}<input type="text" bind:value={form.name} maxlength="50" placeholder={t('The motel where I quit')} /></label>
    {#if at}<p class="good">{t('The spot is marked.')}</p>{:else}<button class="btn wide" disabled={busy} onclick={async () => (at = await where())}>{busy ? t('One moment…') : t('It happened right here')}</button>
      <label>{t('Or two numbers from a maps app')}<input type="text" bind:value={form.type} placeholder="40.7128, -74.0060" autocomplete="off" /></label>{/if}
    <label>{t('When was it?')}<input type="date" bind:value={form.day} max={isoDay()} /></label>
    {#if form.voice}<Play name={form.voice} label={t('You, telling it')} /><button class="btn soft" onclick={() => { void host.drop(form.voice); form.voice = ''; }}>{t('Record again')}</button>{:else}<p>{t('Tell it. What was it like before, what happened here, and what is different now?')}</p><Recorder done={voice} />{/if}
    <label>{t('Or write it')}<textarea rows="3" bind:value={form.words} maxlength="2000"></textarea></label>
    {#if form.photo}<div class="pic"><Photo id={form.photo} alt="" /></div>{/if}
    <div class="line even"><button class="btn soft" onclick={() => photo('camera')}>{t('Take a photo')}</button><button class="btn soft" onclick={() => photo('album')}>{t('Choose a photo')}</button></div>
    <button class="btn wide" disabled={!form.name.trim() || !(at || form.type.trim())} onclick={set}>{t('Set the stone')}</button>
    <button class="btn soft wide" onclick={() => (adding = false)}>{t('Not now')}</button>
  </div>
{:else}
  <button class="btn wide go" onclick={() => { adding = true; problem = ''; }}>{t('Set a stone')}</button>
  {#if s.all.length}<button class="btn soft wide gap" disabled={busy} onclick={async () => (me = await where())}>{busy ? t('One moment…') : t('Is there one near me?')}</button>{/if}
{/if}
{#if problem}<p class="warn" role="alert">{problem}</p>{/if}
{#if s.all.length}
  {#if host.app}<label class="tick"><input type="checkbox" checked={s.on} onchange={(e) => watch(e.currentTarget.checked)} />{t('Tell me when I pass one')}</label>{/if}
  {#each list as x (x.id)}{@render stone(x)}{/each}
{/if}
<p class="note">{t('The stones, your voice and where you are stay on this phone.')} {host.app ? t('When you are told in passing, pull over before you listen.') : t('The app can tell you when you pass one. A website cannot, because it does not know where you are when it is closed.')}</p>

<style>
  .go { min-height: 64px; font-size: 1.2rem; } .gap { margin-top: 10px; } .good { color: var(--accent); font-weight: 600; } .card { gap: 10px; } article { margin: 10px 0; } .near { border-color: var(--accent); }
  .head { display: flex; align-items: center; gap: 16px; width: 100%; padding: 0; border: 0; background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; } .head svg { flex: none; width: 34px; height: 42px; } .head path { fill: color-mix(in srgb, var(--accent) 22%, var(--surface)); stroke: var(--accent); stroke-width: 1.5; } .head > span { display: grid; } .head strong { font: 600 1.3rem var(--reading-font); } .head span span { color: var(--muted); } .pic { height: 220px; border-radius: 16px; overflow: hidden; } .pic :global(img) { width: 100%; height: 100%; object-fit: cover; }
</style>
