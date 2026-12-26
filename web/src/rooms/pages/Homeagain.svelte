<script lang="ts">
  // The first thirty days out: papers, work, family and church, one step a day.
  import { host, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import steps from '../content/homeagain.json';
  import Course from '../parts/Course.svelte';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  const s = keep<{ have: string[]; dates: { what: string; when: string }[] }>('homeagain', { have: [], dates: [] });
  const PAPERS: [string, () => string][] = [['id', () => t('State ID or license')], ['birth', () => t('Birth certificate')], ['ssn', () => t('Social Security card, or your country’s number')], ['release', () => t('Release papers')], ['phone', () => t('A phone with a number')], ['doctor', () => t('A way to see a doctor')], ['bank', () => t('A bank account or a card for wages')], ['address', () => t('An address for mail')]];
  let what = $state('');
  let when = $state('');
  function add(e: Event) { e.preventDefault(); if (!what.trim() || !when) return; s.dates = [...s.dates, { what: what.trim(), when }].sort((a, b) => a.when.localeCompare(b.when)); what = when = ''; }
  const said = (x: string) => new Date(x).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const flip = (k: string) => (s.have = s.have.includes(k) ? s.have.filter((x) => x !== k) : [...s.have, k]);
</script>

<Course id="homeagain" {steps} art={[92, 59, 36, 78, 63, 44, 82]} start={msg('You are out. Take it one day at a time.')} end={msg('Thirty days home. Read back what you wrote on day one. Then ask who gets out next, and who is meeting them.')}>
  {#snippet before()}
    <HelpFirst country={host.country} />
    <div class="warn"><h3>{t('If you used before, read this first')}</h3>{t('Your body cannot take what it used to. The same amount can stop your breathing, and the first two weeks are the most dangerous. Do not use alone. Keep naloxone near you, and call emergency services if someone will not wake up.')}</div>
    <div class="card"><h3>{t('Dates you cannot miss')}</h3>
      {#if s.dates.length}<ul>{#each s.dates as d, i (d.when + d.what)}<li><span><b>{d.what}</b>{said(d.when)}</span><button class="btn soft" aria-label={t('Remove {name}', { name: d.what })} onclick={() => (s.dates = s.dates.filter((_, n) => n !== i))}>✕</button></li>{/each}</ul>{/if}
      <form onsubmit={add}><label>{t('What')}<input type="text" bind:value={what} maxlength="60" placeholder={t('Meeting with my officer')} /></label><label>{t('When')}<input type="datetime-local" bind:value={when} /></label><button class="btn soft wide">{t('Add this date')}</button></form>
    </div>
    <div class="card"><h3>{t('Papers and basics')}</h3>{#each PAPERS as [k, x] (k)}<label class="tick"><input type="checkbox" checked={s.have.includes(k)} onchange={() => flip(k)} />{x()}</label>{/each}</div>
    <div class="line even"><button class="btn soft" onclick={() => host.visit('sober/meet')}>{t('Find a meeting')}</button><button class="btn soft" onclick={() => host.visit('sober/partner')}>{t('Partner check-in')}</button></div>
    <p class="note">{t('This is not legal advice. Your officer, your lawyer or a legal aid office has the last word on your rules. What you write here stays on this device.')}</p>
  {/snippet}
</Course>

<style>
  .card { margin: 14px 0; } ul { list-style: none; margin: 8px 0; padding: 0; } li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--line); } li b { display: block; font-size: 1.1rem; } li .btn { min-width: 48px; }
</style>
