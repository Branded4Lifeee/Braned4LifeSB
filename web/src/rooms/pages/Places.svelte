<script lang="ts">
  // Places to stay away from. In the app the phone itself watches for them,
  // and shows a verse and a call button when one is near.
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { dial, sober } from '../sober';
  import Reach from '../parts/Reach.svelte';
  import Ref from '../parts/Ref.svelte';
  const s = sober();
  const p = keep<{ list: { id: string; name: string; lat: number; lon: number; far: number }[]; on: boolean }>('stayaway', { list: [], on: false });
  let name = $state(''), spot = $state(''), far = $state(300), problem = $state(''), busy = $state(false), sure = $state('');
  /** "40.7128, -74.0060", or a map's link with the same in it. */
  const read = (x: string) => { const m = /(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/.exec(x); return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? { lat: +m[1], lon: +m[2] } : null; };
  async function watch(on = p.on) {
    problem = '';
    const ok = await host.nearby(on ? p.list : [], { title: t('You know this place'), words: t('No temptation is stronger than the way out God makes. Turn around. Call someone.'), call: t('Call {name}', { name: s.name.trim() || t('your person') }), phone: dial(s.phone) });
    p.on = on && ok;
    if (on && !ok) problem = t('The phone did not allow it. In the settings of this app, set Location to “Allow all the time”, and try again.');
  }
  async function add(at: { lat: number; lon: number } | null) {
    if (!at) return void (problem = t('Those numbers could not be read. They look like 40.7128, -74.0060.'));
    p.list = [...p.list, { id: `${Date.now()}`, name: name.trim(), ...at, far }];
    name = ''; spot = ''; problem = '';
    if (p.on) await watch();
  }
  async function here() { busy = true; const at = await host.here().catch(() => null); busy = false; if (!at) return void (problem = t('The phone could not say where it is.')); await add(at); }
  async function drop(id: string) { if (sure !== id) return void (sure = id); p.list = p.list.filter((x) => x.id !== id); if (p.on) await watch(p.list.length > 0); }
</script>

<div class="hero"><img src={host.art(6, true)} alt="" /><h2>{t('Do not go near its door')}</h2><p>{t('Name the corner, the house, the bar. If you come close, the phone speaks up before you get there.')}</p></div>
<Ref at="PRO 4:15" />
{#if !host.app}<p class="card">{t('Only the app can do this, because a website cannot know where you are when it is closed.')}</p>
{:else}
  {#if p.list.length}
    <label class="tick watch"><input type="checkbox" checked={p.on} onchange={(e) => watch(e.currentTarget.checked)} />{t('Watch for these places')}</label>
    <ul>{#each p.list as x (x.id)}<li><div><strong>{x.name}</strong><span>{t('Within {n} meters', { n: x.far })}</span></div><button class="link" onclick={() => drop(x.id)}>{sure === x.id ? t('Tap again to delete') : t('Delete')}</button></li>{/each}</ul>
  {/if}
  <h2>{t('Add a place')}</h2>
  <div class="card">
    <label>{t('What you call it')}<input type="text" bind:value={name} maxlength="40" /></label>
    <label>{t('How close is too close?')}<select bind:value={far}><option value={150}>{t('A block')}</option><option value={300}>{t('A few blocks')}</option><option value={800}>{t('The neighborhood')}</option></select></label>
    <label>{t('Where it is')}<input type="text" bind:value={spot} placeholder="40.7128, -74.0060" autocomplete="off" /></label>
    <p class="note">{t('In a maps app, hold your finger on the place and copy the two numbers. You do not have to go there.')}</p>
    <button class="btn wide" disabled={!name.trim() || !spot.trim()} onclick={() => add(read(spot))}>{t('Add it')}</button>
    <button class="btn soft wide" disabled={!name.trim() || busy} onclick={here}>{busy ? t('One moment…') : t('I am there right now')}</button>
  </div>
  {#if problem}<p class="warn" role="alert">{problem}</p>{/if}
{/if}
<h2>{t('The one it offers to call')}</h2>
<Reach {s} />
<p class="note">{t('It is off until you turn it on. The places and where you are never leave this phone, and nobody is told. It can be a few minutes late, so do not lean on it alone.')}</p>

<style>
  ul { list-style: none; margin: 0; padding: 0; } li { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 64px; border-bottom: 1px solid var(--line); } li div { display: grid; } li span { color: var(--muted); }
  .link { min-height: 44px; border: 0; background: none; color: var(--accent); font: inherit; cursor: pointer; } :global(.rm) label.watch { font-size: 1.15rem; font-weight: 600; } .card { gap: 10px; }
</style>
