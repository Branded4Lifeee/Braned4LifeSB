<script lang="ts">
  // Ride mode: four buttons big enough for a glove, and nothing else. The radio
  // and the reading are the app's own, so the buttons of a headset work too.
  import { onDestroy, onMount } from 'svelte';
  import { host, t } from '../host';
  import { TRACKS } from '../heart';
  import { spoken } from '../aloud';
  import { named, wordsOf } from '../host';
  import live from '../content/live.json';
  type What = 'radio' | 'read' | 'track' | '';
  let riding = $state(false);
  let on = $state<What>('');
  let problem = $state('');
  let sound: HTMLAudioElement | null = null;
  let n = 0;
  const uk = host.country === 'GB';
  async function play(what: What) {
    problem = '';
    if (on === what) return void quiet();
    await quiet();
    on = what;
    if (what === 'track') return void track();
    if (!(await host.ride(what as 'radio' | 'read'))) { on = ''; problem = t('That needs a connection. Try again in a moment.'); }
  }
  let turn = 0;
  async function track() {
    const mine = ++turn;
    const src = await host.sight(`track-${TRACKS[n % TRACKS.length].id}.mp3`);
    if (on !== 'track' || mine !== turn) return;
    if (!src) { on = ''; problem = t('That needs a connection. Try again in a moment.'); return; }
    sound = new Audio(src);
    let round = 0;
    // Each goes round twice, then the next one.
    sound.onended = () => { if (++round < 2) void sound?.play(); else { n++; void track(); } };
    void sound.play();
  }
  function next() { if (on === 'read') void host.ride('next'); else if (on === 'radio') void say(); else if (on === 'track') { n++; sound?.pause(); void track(); } }
  async function quiet() { sound?.pause(); sound = null; on = ''; await host.ride('stop'); }
  // On the station, the next button of the headset says a verse. Then the station comes back.
  let verse = $state(''), ask: ReturnType<typeof setInterval> | undefined, k = Math.floor(Math.random() * live.calls.length);
  async function say() {
    if (verse) return;
    k = (k + 1) % live.calls.length;
    const ref = live.calls[k];
    verse = named(ref);
    const soft = on === 'radio' && (await host.ride('soft'));
    await spoken(`call-${k + 1}`, `${await wordsOf(ref)} ${named(ref)}`);
    verse = '';
    if (soft && riding) await host.ride('loud');
  }
  const ear = async () => { if (await host.ride('taps')) void say(); };
  function begin() { riding = true; host.awake(true); void host.ride('taps'); clearInterval(ask); ask = setInterval(() => { if (on === 'radio' || verse) void ear(); }, 1500); }
  function end() { void quiet(); riding = false; host.awake(false); clearInterval(ask); }
  onMount(() => { if (host.given?.minutes === 1) begin(); });
  onDestroy(() => { sound?.pause(); clearInterval(ask); host.awake(false); });
</script>

<div class="hero"><img src={host.art(6, true)} alt="" /><h2>{t('Hands on the bars, ears on something good')}</h2><p>{t('Four buttons, big enough for gloves. It plays through your helmet or your truck.')}</p></div>
<button class="btn wide go" onclick={begin}>{t('Start ride mode')}</button>
<ul>
  <li>{t('Connect the headset before you set off, and choose what to play while you are parked.')}</li>
  <li>{t('The play and pause button on most headsets works for the radio and the reading.')}</li>
  <li>{t('The next button moves the reading on a chapter. While the station plays, it reads you a verse and the station comes back.')}</li>
  <li>{t('Keep one ear for the road. Some places do not allow both ears covered.')}</li>
</ul>

{#if riding}
  <div class="full ride" role="dialog" aria-modal="true" aria-label={t('Ride mode')}>
    {#if !uk}<button class:on={on === 'radio'} aria-pressed={on === 'radio'} onclick={() => play('radio')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16v10H4z M7 9l9-5 M8 14a2 2 0 1 0 .1 0 M14 12.5h3 M14 15.5h3" /></svg>{t('Radio')}</button>{/if}
    <button class:on={on === 'read'} aria-pressed={on === 'read'} onclick={() => play('read')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6c-2-1.6-5-2-8-1.6V18c3-.4 6 0 8 1.6 2-1.6 5-2 8-1.6V4.400C17 4 14 4.4 12 6z M12 6v13.6" /></svg>{t('Read to me')}</button>
    <button class:on={on === 'track'} aria-pressed={on === 'track'} onclick={() => play('track')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h2.500l2-6 3 13 3-10 2 3H20" /></svg>{t('Verse tracks')}</button>
    <div class="two">
      <button class="skip" disabled={!on || !!verse} onclick={next}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5l9 7-9 7z M18 5v14" /></svg>{on === 'radio' ? t('A verse') : t('Next')}</button>
      <button class="end" onclick={end}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6h12v12H6z" /></svg>{t('End ride')}</button>
    </div>
    {#if verse}<p role="status">{verse}</p>{/if}
    {#if problem}<p role="alert">{problem}</p>{/if}
  </div>
{/if}

<style>
  .go { min-height: 84px; font-size: 1.35rem; border-radius: 24px; }
  ul { margin: var(--space-5) 0 0; padding-inline-start: 1.2em; display: grid; gap: 10px; line-height: 1.5; }
  .ride { grid-auto-rows: 1fr; gap: 10px; padding: max(10px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom)); background: #0b0908; }
  .ride button { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 22px; min-height: 0; padding: 0 28px; border: 0; border-radius: 30px; background: #241a10; color: #f6ecd8; font: 700 clamp(1.9rem, 9vw, 3.2rem)/1.05 var(--ui-font); text-align: start; cursor: pointer; transition: background 160ms, transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .ride button:active { transform: scale(0.98); }
  .ride button.on { background: #f0bf62; color: #1a1206; }
  .ride svg { width: clamp(58px, 18vw, 92px); fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .two button { grid-template-columns: 1fr; justify-items: center; align-content: center; gap: 4px; padding: 0 8px; font-size: clamp(1.3rem, 6vw, 2rem); text-align: center; }
  .two svg { width: clamp(44px, 13vw, 66px); }
  .skip:disabled { opacity: 0.35; }
  .ride .end { background: #7a2b16; }
  .ride p { position: absolute; inset: auto 20px 24px; margin: 0; padding: 16px; border-radius: 18px; background: #f6ecd8; color: #1a1206; font: 600 1.2rem var(--ui-font); text-align: center; }
  @media (orientation: landscape) and (max-height: 560px) { .ride { grid-template-columns: 1fr 1fr; } }
</style>
