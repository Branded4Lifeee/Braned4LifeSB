<script lang="ts">
  // Leave a prayer by voice, and pray along at ten at night, station time.
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import Take from '../parts/Take.svelte';
  const s = keep('praying', { day: '' });
  let on = $state(false), n = $state(0), lost = $state(false);
  /** The station's day begins at five by a clock seven hours behind the world's. */
  const today = () => new Date(Date.now() - 12 * 36e5).toISOString().slice(0, 10);
  onMount(() => { const look = () => void host.api('GET', '/give/praying').then((r) => { if (r.status === 200) n = r.data.n; }).catch(() => {}); look(); const every = setInterval(() => { if (!document.hidden) look(); }, 30_000); return () => clearInterval(every); });
  const ten = $derived.by(() => { const d = new Date(Date.now()); d.setUTCHours(5, 0, 0, 0); if (d.getTime() < Date.now() - 36e5) d.setUTCDate(d.getUTCDate() + 1); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); });
  async function pray() { lost = false; const r = await host.api('POST', '/give/praying', {}).catch(() => null); if (r?.status === 200) { n = r.data.n; s.day = today(); } else lost = true; }
</script>

<div class="hero"><img src={host.art(75, true)} alt="" /><h2>{t('Say it out loud. We will pray it with you.')}</h2><p>{t('Up to a minute. It is played in the prayer hour, every night at {time} by your clock.', { time: ten })}</p></div>
<div class="warn"><h3>{t('In danger, or thinking about ending your life?')}</h3>{t('Do not wait for the radio. Call emergency services or a crisis line now.')} <button class="btn soft" onclick={() => host.visit('sober/road')}>{t('Find help now')}</button></div>
<Take kind="prayer" most={75} agree={t('I am an adult. This may be played on the radio with my first name. I named nobody else who did not say yes.')} thanks={t('A person listens to it first, so it can take a few days to be on the air.')} />
<h2>{t('Pray along')}</h2>
<p class="count" role="status"><strong>{n}</strong> {n === 1 ? t('person is praying along tonight') : t('people are praying along tonight')}</p>
{#if lost}<p class="warn" role="alert">{t('That did not work. Check the connection and try again.')}</p>{/if}
<button class="btn wide" disabled={s.day === today()} onclick={pray}>{s.day === today() ? t('You are one of them') : t('I am praying')}</button>
<button class="btn soft wide" onclick={async () => { on = on ? (await host.ride('stop'), false) : await host.ride('radio').catch(() => false); }}>{on ? t('Stop the radio') : t('Hear the radio now')}</button>

<style>
  .count strong { font: 600 3rem/1 var(--reading-font); color: var(--accent); } .btn.wide { margin-top: 10px; } .warn .btn { margin-top: 8px; }
</style>
