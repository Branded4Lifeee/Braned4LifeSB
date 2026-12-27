<script lang="ts">
  // Every Android watch, and most others, shows what the phone says. So the verse,
  // the hours of prayer and the rider's button go there without an app on the watch.
  import { host, named, t } from '../host';
  import { keep } from '../keep.svelte';
  import live from '../content/live.json';
  import { passage } from '../passage';
  const HOURS = ['06:00', '12:00', '18:00', '21:00'];
  const s = keep<{ on: boolean; verse: string; pray: string[]; words: string }>('onwatch', { on: false, verse: '07:00', pray: ['12:00'], words: '' });
  let off = $state(false), busy = $state(false), sent = $state(false), now = $state(new Date()), first = $state('');
  const place = live.calls[Math.floor(Date.now() / 86_400_000) % live.calls.length];
  void passage(place).then((w) => (first = `${w} ${named(place)}`));
  /** The next time the clock shows it. */
  function next(time: string) { const d = new Date(), [h, m] = time.split(':').map(Number); d.setHours(h, m, 0, 0); if (+d <= Date.now()) d.setDate(d.getDate() + 1); return +d; }
  const pick = (h: string) => { s.pray = s.pray.includes(h) ? s.pray.filter((x) => x !== h) : [...s.pray, h].sort(); if (s.on) void set(); };
  const asked = $derived(s.words.trim() || t('Stop for one minute. Tell God one true thing.'));
  async function set() {
    busy = true;
    try {
      const at = live.calls.indexOf(place) + 1, line = [...live.calls.slice(at), ...live.calls.slice(0, at)];
      const verses = await Promise.all(line.map(async (r) => `${await passage(r)} ${named(r)}`));
      let ok = await host.remind('watch.verse', s.verse ? next(s.verse) : 0, s.verse ? t('Today’s verse') : '', verses.join('\u001e'), 1);
      for (const [i, h] of HOURS.entries()) if (s.pray.includes(h)) ok = (await host.remind(`watch.${i}`, next(h), t('Time to pray'), asked, 1)) && ok; else await host.remind(`watch.${i}`, 0, '', '');
      off = !ok; s.on = ok;
    } catch { off = true; s.on = false; }
    busy = false;
  }
  function stop() { for (const k of ['verse', ...HOURS.map((_, i) => String(i))]) void host.remind(`watch.${k}`, 0, '', '').catch(() => {}); s.on = false; }
  async function test() { off = !(await host.remind('watch.now', Date.now() + 4000, t('Today’s verse'), first).catch(() => false)); sent = !off; }
  $effect(() => { const i = setInterval(() => (now = new Date()), 10_000); return () => clearInterval(i); });
  const said = (h: string) => new Date(`2027-01-01T${h}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
</script>

<div class="wrist" aria-hidden="true"><div class="face"><b>{now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b><p>{first}</p><i>{t('Rider down')}</i></div></div>
<h2 class="big">{t('Scripture on your wrist')}</h2>
<p class="lead">{t('A watch shows what your phone tells it. So the verse, a call to prayer and the Rider down button go to your watch without another app.')}</p>
{#if !host.app}<p class="warn">{t('This works from the Android app. A website cannot send anything to a watch.')}</p>{:else}
  <label>{t('The verse comes at')}<input type="time" bind:value={s.verse} onchange={() => s.on && set()} /></label>
  <h3>{t('Call me to pray at')}</h3>
  <div class="seg" role="group" aria-label={t('Call me to pray at')}>{#each HOURS as h (h)}<button aria-pressed={s.pray.includes(h)} onclick={() => pick(h)}>{said(h)}</button>{/each}</div>
  <label>{t('What should it say?')}<input type="text" bind:value={s.words} maxlength="120" placeholder={t('Stop for one minute. Tell God one true thing.')} onchange={() => s.on && set()} /></label>
  {#if s.on}<p class="lead good" role="status">{t('It is on. Look at your wrist tomorrow.')}</p><button class="btn soft wide" onclick={stop}>{t('Turn it off')}</button>{:else}<button class="btn wide" disabled={busy} onclick={set}>{t('Send it to my watch')}</button>{/if}
  <button class="btn soft wide gap" onclick={test}>{t('Send one now, so I can see it')}</button>
  {#if sent}<p role="status">{t('It comes within a minute. If only the phone shows it, open the app of your watch, find Notifications, and allow this one.')}</p>{/if}
  {#if off}<p class="warn" role="alert">{t('This device does not let the app remind you. Allow its notifications in the settings.')}</p>{/if}
{/if}
<div class="card"><h3>{t('The Rider down button')}</h3><p>{t('It is under every verse and every call to prayer. Tap it on the watch: your phone counts down from fifteen, makes noise, and gets the text to your people ready. The phone has to be near, and the text still needs your thumb.')}</p><button class="btn soft wide" onclick={() => host.visit('riders/riderdown')}>{t('Choose who should know')}</button></div>
<p class="note">{t('Swipe a message away on the watch and its button goes with it until the next one. In real danger, call for help first.')}</p>

<style>
  .wrist { display: grid; place-items: center; margin: 6px auto 20px; width: 250px; height: 330px; background: linear-gradient(90deg, transparent 22%, #2a1d12 22% 78%, transparent 78%); } .face { display: grid; align-content: center; justify-items: center; gap: 8px; width: 250px; aspect-ratio: 1; padding: 26px; border-radius: 50%; border: 9px solid #6d5a45; background: #0b0704; color: #f6ecd8; text-align: center; overflow: hidden; } .face b { font: 600 1.7rem var(--ui-font); color: #f0bf62; font-variant-numeric: tabular-nums; } .face p { margin: 0; font: 500 1rem/1.25 var(--reading-font); display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; } .face i { padding: 5px 14px; border-radius: 99px; background: #ff8a66; color: #170a04; font: 700 0.85rem var(--ui-font); }
  .gap { margin-top: 10px; } .good { color: var(--accent); } .card { margin-top: 26px; padding: 20px; border-radius: 22px; background: var(--card, rgb(128 100 60 / 0.14)); } .card h3 { margin-top: 0; }
</style>
