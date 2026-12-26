<script lang="ts">
  // One ride on one page: stops, fuel, who is coming and what a medic must
  // know. It is kept on this phone and needs no signal.
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import Paper from '../parts/Paper.svelte';
  import { GREY, type Block } from '../print/plain';
  interface Stop { place: string; miles: string; fuel: boolean; note: string }
  interface Rider { name: string; tel: string; who: string; whoTel: string; med: string }
  const EMPTY = { name: '', when: '', meet: '', lead: '', sweep: '', range: '', stops: [] as Stop[], riders: [] as Rider[] };
  const s = keep('captain', structuredClone(EMPTY));
  let tab = $state<'route' | 'people'>('route');
  let sure = $state(false);
  let withMed = $state(false);
  let sent = $state(false);
  const dial = (n: string) => n.replace(/[^\d+]/g, '');
  const miles = (x: string) => Number(x.replace(',', '.')) || 0;
  const total = $derived(s.stops.reduce((n, x) => n + miles(x.miles), 0));
  /** The longest way between two places with fuel. */
  const gap = $derived.by(() => { let most = 0; let run = 0; for (const x of s.stops) { run += miles(x.miles); most = Math.max(most, run); if (x.fuel) run = 0; } return most; });
  const dry = $derived(!!miles(s.range) && gap > miles(s.range) * 0.8);
  const day = $derived(s.when ? new Date(s.when).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
  const text = () => [s.name || t('Our ride'), day, s.meet && `${t('Meet at')}: ${s.meet}`, s.lead && `${t('Lead')}: ${s.lead}`, s.sweep && `${t('Last bike')}: ${s.sweep}`].filter(Boolean).join('\n') + '\n\n' + s.stops.map((x, i) => `${i + 1}. ${x.place}${x.miles ? `, ${x.miles}` : ''}${x.fuel ? `, ${t('fuel')}` : ''}${x.note ? `. ${x.note}` : ''}`).join('\n');
  function sheet(): Block[] {
    const out: Block[] = [{ k: 'h', t: s.name || t('Our ride'), size: 30 }];
    for (const x of [day, s.meet && `${t('Meet at')}: ${s.meet}`, s.lead && `${t('Lead')}: ${s.lead}`, s.sweep && `${t('Last bike')}: ${s.sweep}`]) if (x) out.push({ k: 'p', t: x, size: 14, gap: 2 });
    out.push({ k: 'rule' }, { k: 'h', t: t('Stops'), size: 18 });
    s.stops.forEach((x, i) => out.push({ k: 'p', t: `${i + 1}. ${x.place}${x.miles ? `, ${x.miles}` : ''}${x.fuel ? `, ${t('fuel')}` : ''}`, f: 'bold', size: 14, gap: 1 }, ...(x.note ? [{ k: 'p' as const, t: x.note, size: 12 }] : [])));
    if (withMed && s.riders.length) {
      out.push({ k: 'page' }, { k: 'h', t: t('Riders'), size: 22 }, { k: 'p', t: t('Private. For the lead, the last bike and a medic. Burn or shred it after the ride.'), size: 12, ink: GREY });
      for (const r of s.riders) out.push({ k: 'rule' }, { k: 'p', t: `${r.name}  ${r.tel}`, f: 'bold', size: 14, gap: 1 }, { k: 'p', t: [r.who && `${t('In an emergency call')}: ${r.who} ${r.whoTel}`, r.med].filter(Boolean).join('\n'), size: 13 });
    }
    return out;
  }
  function wipe() { if (!sure) { sure = true; return; } Object.assign(s, structuredClone(EMPTY)); sure = false; tab = 'route'; }
</script>

<label>{t('Name of the ride')}<input type="text" bind:value={s.name} maxlength="60" /></label>
<label>{t('Wheels rolling at')}<input type="datetime-local" bind:value={s.when} /></label>
<label>{t('Meet at')}<input type="text" bind:value={s.meet} maxlength="80" /></label>
<div class="pair"><label>{t('Lead')}<input type="text" bind:value={s.lead} maxlength="40" /></label><label>{t('Last bike')}<input type="text" bind:value={s.sweep} maxlength="40" /></label></div>
<div class="pair tabs" role="group" aria-label={t('Parts of the sheet')}><button class="btn" class:soft={tab !== 'route'} aria-pressed={tab === 'route'} onclick={() => (tab = 'route')}>{t('Stops')} {s.stops.length || ''}</button><button class="btn" class:soft={tab !== 'people'} aria-pressed={tab === 'people'} onclick={() => (tab = 'people')}>{t('Riders')} {s.riders.length || ''}</button></div>
{#if tab === 'route'}
  {#if total}<p class="big">{Math.round(total)}<span>{t('to ride in all')}</span></p>{/if}
  <label>{t('How far can the smallest tank go?')}<input type="text" inputmode="decimal" bind:value={s.range} maxlength="6" placeholder="120" /></label>
  {#if dry}<p class="warn" role="status">{t('There are {n} between fuel stops. That is too close for the smallest tank. Add a fuel stop.', { n: Math.round(gap) })}</p>{/if}
  {#each s.stops as x, i (i)}
    <div class="card"><label>{t('Stop {n}', { n: i + 1 })}<input type="text" bind:value={x.place} maxlength="80" /></label>
      <div class="pair"><label>{t('Distance from the last one')}<input type="text" inputmode="decimal" bind:value={x.miles} maxlength="6" /></label><label class="tick"><input type="checkbox" bind:checked={x.fuel} />{t('Fuel here')}</label></div>
      <label>{t('Note')}<input type="text" bind:value={x.note} maxlength="120" placeholder={t('Gravel in the lot. Ten minutes.')} /></label>
      <button class="btn soft" onclick={() => (s.stops = s.stops.filter((_, n) => n !== i))}>{t('Remove this stop')}</button></div>
  {/each}
  <button class="btn soft wide" onclick={() => (s.stops = [...s.stops, { place: '', miles: '', fuel: false, note: '' }])}>{t('Add a stop')}</button>
{:else}
  <p class="note">{t('Ask each rider before you write anything down. Medical notes are theirs to give, and they stay on this phone.')}</p>
  {#each s.riders as r, i (i)}
    <details class="card" open={!r.name}><summary>{r.name || t('New rider')}</summary>
      {#if r.tel || r.whoTel}<div class="pair">{#if r.tel}<a class="btn" href="tel:{dial(r.tel)}">{t('Call {name}', { name: r.name })}</a>{/if}{#if r.whoTel}<a class="btn soft" href="tel:{dial(r.whoTel)}">{t('Call {name}', { name: r.who || t('their person') })}</a>{/if}</div>{/if}
      <label>{t('Name')}<input type="text" bind:value={r.name} maxlength="40" /></label><label>{t('Phone')}<input type="tel" bind:value={r.tel} maxlength="24" /></label>
      <div class="pair"><label>{t('In an emergency call')}<input type="text" bind:value={r.who} maxlength="40" /></label><label>{t('Their number')}<input type="tel" bind:value={r.whoTel} maxlength="24" /></label></div>
      <label>{t('What a medic must know')}<textarea bind:value={r.med} maxlength="300" placeholder={t('Allergies, medicine, blood type')}></textarea></label>
      <button class="btn soft" onclick={() => (s.riders = s.riders.filter((_, n) => n !== i))}>{t('Remove this rider')}</button></details>
  {/each}
  <button class="btn soft wide" onclick={() => (s.riders = [...s.riders, { name: '', tel: '', who: '', whoTel: '', med: '' }])}>{t('Add a rider')}</button>
{/if}
<h2>{t('Hand it out')}</h2>
<button class="btn wide" onclick={async () => (sent = await host.share(text()))}>{t('Send the stops to the riders')}</button>
{#if sent}<p class="note" role="status">{t('Copied or sent. No phone numbers or medical notes were in it.')}</p>{/if}
<label class="tick"><input type="checkbox" bind:checked={withMed} />{t('Print riders and medical notes too')}</label>
<Paper soft name={s.name || 'ride'} label={t('Print the sheet')} blocks={sheet} />
<button class="btn soft wide erase" onclick={wipe}>{sure ? t('Tap again to erase everything here') : t('The ride is over. Erase it')}</button>

<style>
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: end; } .tabs { margin: 18px 0 12px; } .card { margin: 10px 0; } .big { margin: 6px 0 12px; font: 600 clamp(3.4rem, 18vw, 5rem)/1 var(--reading-font); } .big span { font: 500 1rem var(--ui-font); color: var(--muted); margin-left: 12px; }
  summary { min-height: 48px; display: flex; align-items: center; font: 600 1.15rem var(--ui-font); cursor: pointer; } .erase { margin-top: 24px; }
</style>
