<script lang="ts">
  // The live hour: this phone is the microphone of Radio Branded, for as long as
  // the page is open. The sound is made here into what the station sends.
  import { onDestroy } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  const s = keep('golive', { code: '' });
  const code = $derived(s.code.toLowerCase().replace(/[^a-z2-9]/g, ''));
  let on = $state(false), mute = $state(false), loud = $state(0), heard = $state(0), secs = $state(0), bad = $state(''), weak = $state(false), starting = $state(false), sure = $state(false);
  let ctx: AudioContext | null = null, mic: MediaStream | null = null, tick: ReturnType<typeof setInterval> | undefined, bits: Uint8Array[] = [], sending = false, missed = 0;
  async function start() {
    bad = ''; starting = true;
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    } catch { bad = t('The microphone is off for this app. Allow it in the settings and try again.'); starting = false; return; }
    // The code is tried first, so that nobody talks to an empty room.
    const r = await host.api('POST', `/station/golive/part/${code}`, new Blob([], { type: 'audio/mpeg' })).catch(() => null);
    if (r?.status !== 200) { bad = r?.data?.error ? t(r.data.error) : t('That did not work. Check the connection and try again.'); quiet(); starting = false; return; }
    const { Mp3Encoder } = await import('@breezystack/lamejs');
    ctx = new AudioContext({ sampleRate: 48000 });
    const make = new Mp3Encoder(1, 48000, 96), from = ctx.createMediaStreamSource(mic), even = ctx.createDynamicsCompressor(), ear = ctx.createScriptProcessor(4096, 1, 1);
    even.threshold.value = -26; even.ratio.value = 4;
    ear.onaudioprocess = (e) => {
      const x = e.inputBuffer.getChannelData(0), y = new Int16Array(x.length);
      let top = 0;
      if (!mute) for (let i = 0; i < x.length; i++) { const v = Math.max(-1, Math.min(1, x[i] * 1.4)); if (Math.abs(v) > top) top = Math.abs(v); y[i] = v * 32767; }
      loud = top;
      const b = make.encodeBuffer(y);
      if (b.length) bits.push(new Uint8Array(b));
    };
    from.connect(even).connect(ear).connect(ctx.destination);
    await ctx.resume();
    on = true; starting = false; secs = 0; missed = 0; bits = []; host.awake(true);
    tick = setInterval(() => { secs++; if (secs % 2 === 0) void send(); }, 1000);
  }
  async function send() {
    if (sending) return;
    sending = true;
    // Whole frames only: the end of what was made waits for the next time.
    const all = new Uint8Array(bits.reduce((n, b) => n + b.length, 0));
    let at = 0; for (const b of bits) { all.set(b, at); at += b.length; }
    const whole = Math.min(all.length - (all.length % 288), 288 * 1200);
    bits = whole < all.length ? [all.slice(whole)] : [];
    if (whole) {
      const r = await host.api('POST', `/station/golive/part/${code}`, new Blob([all.slice(0, whole)], { type: 'audio/mpeg' })).catch(() => null);
      if (r?.status === 200) { heard = r.data.heard; missed = 0; weak = false; }
      else if (r?.status === 403) { stop(); bad = t('The station has taken the microphone back. Thank you for speaking.'); }
      else { missed++; weak = true; }
    }
    sending = false;
  }
  function quiet() { mic?.getTracks().forEach((x) => x.stop()); mic = null; }
  function stop() { clearInterval(tick); void ctx?.close(); ctx = null; quiet(); if (on) void host.api('POST', `/station/golive/end/${code}`).catch(() => {}); on = false; sure = false; host.awake(false); }
  onDestroy(stop);
  const clock = $derived(`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
</script>

{#if on}
  <div class="full air" role="dialog" aria-modal="true" aria-label={t('You are on the air')}>
    <div class="top"><span class="lamp" class:off={mute}>{mute ? t('Muted') : t('ON THE AIR')}</span><b>{clock}</b></div>
    <div class="mic" style="--loud: {mute ? 0 : loud}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4 M8 21h8" /></svg></div>
    <p class="ears" role="status">{#if weak}{t('The connection is weak. Keep talking, it tries again.')}{:else if heard === 1}{t('One listener hears you.')}{:else}{t('{n} listeners hear you.', { n: heard })}{/if}</p>
    <div class="keys"><button aria-pressed={mute} onclick={() => (mute = !mute)}>{mute ? t('Speak again') : t('Mute')}</button><button class="end" onclick={() => (sure ? stop() : (sure = true))}>{sure ? t('Tap again to end') : t('End the hour')}</button></div>
  </div>
{:else}
  <div class="hero"><img src={host.art(53, true)} alt="" /><h2>{t('Your phone is the microphone')}</h2><p>{t('For an hour, Radio Branded is you. Everyone who has the station on hears you a few seconds later.')}</p></div>
  {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
  {#if secs && !bad}<div class="card" role="status"><h3>{t('You are off the air.')}</h3><p>{t('The station went on with its program. You spoke for {time}.', { time: clock })}</p></div>{/if}
  <label>{t('Host code')}<input type="text" class="code" bind:value={s.code} maxlength="14" autocapitalize="none" autocomplete="off" spellcheck="false" /></label>
  <p class="note">{t('The station gives a host code to one person at a time. It works for a day.')}</p>
  <button class="btn wide" disabled={code.length !== 10 || starting} onclick={start}>{starting ? t('One moment…') : t('Go on the air')}</button>
  <h3>{t('Before you start')}</h3>
  <ol><li>{t('Plug the phone in and turn on Do not disturb. A call cuts you off.')}</li><li>{t('Keep this page open and the screen on.')}</li><li>{t('Turn the radio off in your room, or it will echo.')}</li><li>{t('No full names of others, no open court cases, and no music unless it is yours.')}</li><li>{t('If someone tells you they want to die, give out 988 and get them a person, not a verse alone.')}</li></ol>
  <p class="note">{t('Nothing of the hour is kept. When you stop, or your phone goes quiet for twelve seconds, the program goes on by itself.')}</p>
{/if}

<style>
  .code { font: 600 1.5rem var(--ui-font); letter-spacing: 0.12em; text-align: center; } ol { padding-left: 1.3em; } li { margin: 9px 0; line-height: 1.45; }
  .air { grid-template-rows: auto 1fr auto auto; justify-items: center; gap: 18px; padding: max(28px, env(safe-area-inset-top)) 24px max(34px, env(safe-area-inset-bottom)); background: radial-gradient(80% 60% at 50% 42%, #5c1a0c, #120805 72%); text-align: center; }
  .top { display: grid; justify-items: center; gap: 12px; } .top b { font: 700 clamp(3.4rem, 18vw, 6rem)/1 var(--ui-font); font-variant-numeric: tabular-nums; } .lamp { padding: 8px 20px; border-radius: 99px; background: #ff5a36; color: #170a04; font: 800 1.05rem var(--ui-font); letter-spacing: 0.08em; } .lamp.off { background: #6d5a45; color: #f6ecd8; }
  .mic { align-self: center; display: grid; place-items: center; width: min(52vw, 230px); aspect-ratio: 1; border-radius: 50%; background: #f0bf62; color: #170a04; box-shadow: 0 0 0 calc(var(--loud) * 46px) rgb(240 191 98 / 0.24); transition: box-shadow 90ms linear; } .mic svg { width: 46%; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; } .ears { margin: 0; font-size: 1.2rem; }
  .keys { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; width: 100%; } .keys button { min-height: 72px; border: 2px solid #f0bf62; border-radius: 22px; background: none; color: #f6ecd8; font: 700 1.2rem var(--ui-font); cursor: pointer; } .keys .end { border: 0; background: #ff8a66; color: #170a04; }
</style>
