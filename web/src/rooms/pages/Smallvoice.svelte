<script lang="ts">
  // Wind, an earthquake, a fire, and then the verse, which shows itself only
  // while the room is quiet. The microphone hears how loud it is and keeps nothing.
  import { onDestroy } from 'svelte';
  import { host, named, t, tongue } from '../host';
  import { passage } from '../passage';
  import { NOISE, quietMeter } from '../quiet';
  import Ref from '../parts/Ref.svelte';
  const ALL = ['PSA 46:10', '1KI 19:12', 'ISA 30:15', 'PSA 62:1', 'EXO 14:14', 'LAM 3:26', 'ZEP 3:17', 'PSA 131:2', 'MRK 6:31', 'PSA 4:8', 'ISA 26:3', 'JHN 14:27'];
  let on = $state(false), loud = $state(0), calm = $state(0), words = $state(''), at = $state(Math.floor(Date.now() / 864e5) % ALL.length), deaf = $state(false), noisy = $state(0), done = $state(false);
  let stream: MediaStream | null = null, audio: AudioContext | null = null, timer: ReturnType<typeof setInterval> | undefined;
  const NEED = 24;
  const shown = $derived(Math.floor(words.length * Math.min(1, Math.max(0, calm - 6) / (NEED - 6))));
  const stage = $derived(calm < 2 ? t('A great wind') : calm < 4 ? t('An earthquake') : calm < 6 ? t('A fire') : '');
  async function begin() {
    words = await passage(ALL[at]); calm = 0; done = false; deaf = false; loud = 0; noisy = 0; on = true; host.awake(true);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      audio = new AudioContext(); const ear = audio.createAnalyser(); ear.fftSize = 8192;
      // Rumble below a voice (a hand on the phone, traffic, a bike idling) is left out.
      const low = audio.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 150;
      audio.createMediaStreamSource(stream).connect(low).connect(ear); void audio.resume();
      const wave = new Float32Array(ear.fftSize); const meter = quietMeter();
      timer = setInterval(() => {
        ear.getFloatTimeDomainData(wave);
        const level = Math.sqrt(wave.reduce((n, v) => n + v * v, 0) / wave.length);
        loud = meter(level);
        step(loud < NOISE);
      }, 200);
    } catch { deaf = true; timer = setInterval(() => step(true), 200); }
  }
  // One click or cough is forgiven; noise that goes on takes the verse back.
  function step(quiet: boolean) { if (done) return; noisy = quiet ? 0 : noisy + 1; if (quiet) calm = Math.min(NEED, calm + 0.2); else if (noisy > 1) calm = Math.max(0, calm - 0.5 - loud); if (calm >= NEED) { done = true; navigator.vibrate?.(40); } }
  function shut() { clearInterval(timer); stream?.getTracks().forEach((x) => x.stop()); void audio?.close().catch(() => {}); stream = null; audio = null; on = false; host.awake(false); }
  onDestroy(shut);
</script>

<div class="hero"><img src={host.art(41, true)} alt="" /><h2>{t('He was not in the wind')}</h2><p>{t('The verse comes out only while the room is quiet. Talk, and it goes back in.')}</p></div>
<button class="btn wide" onclick={begin}>{t('Be quiet with me')}</button>
<Ref at="1KI 19:12" />
<p class="note">{t('The microphone only measures how loud it is. Nothing is recorded, and nothing leaves this device.')}</p>

{#if on}
  <div class="full hush" role="dialog" aria-modal="true" aria-label={t('The still small voice')} style="--w:{done ? 0 : Math.max(0, 1 - calm / 6)};--l:{loud}">
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    {#if !host.calm}<div class="storm" aria-hidden="true">{#each { length: 9 } as _, i (i)}<i style="--i:{i}"></i>{/each}</div>{/if}
    <div class="mid" lang={tongue()}>{#if stage && !done}<p class="stage" lang={undefined}>{stage}</p>{:else}<p class="words" aria-live={done ? 'polite' : 'off'}><span>{words.slice(0, done ? words.length : shown)}</span><span class="rest" aria-hidden="true">{done ? '' : words.slice(shown)}</span></p>{#if done}<cite>{named(ALL[at])}</cite>{/if}{/if}</div>
    <div class="foot">{#if done}<button class="btn" onclick={() => { shut(); at = (at + 1) % ALL.length; }}>{t('Amen')}</button>{:else if loud > 0.5 && noisy > 1}<span>{t('Too loud.')}</span>{:else}<span>{deaf ? t('The microphone is off, so I trust you. Be still.') : calm > 6 ? t('Stay like this.') : t('Quieter.')}</span>{/if}</div>
  </div>
{/if}

<style>
  .hush { grid-template-rows: 1fr auto; padding: 60px 26px max(34px, env(safe-area-inset-bottom)); background: color-mix(in srgb, #3b2412 calc(var(--w) * 100%), #070605); overflow: hidden; transition: background 900ms; } .mid { align-self: center; text-align: center; z-index: 1; } .stage { margin: 0; font: 600 clamp(2.4rem, 12vw, 5rem)/1.1 var(--reading-font); color: #d99a55; } .words { margin: 0; font: 500 clamp(1.7rem, 7.6vw, 3.4rem)/1.35 var(--reading-font); text-wrap: balance; } .rest { opacity: 0; } cite { display: block; margin-top: 20px; color: #e2b35c; font: 600 1.05rem var(--ui-font); } .foot { display: grid; justify-items: center; min-height: 56px; align-items: center; color: #b7a27c; z-index: 1; }
  .storm { position: absolute; inset: 0; opacity: calc(var(--w) * 0.8 + var(--l) * 0.4); transition: opacity 500ms; } .storm i { position: absolute; left: -40%; top: calc(var(--i) * 12% + 2%); width: 60%; height: 2px; background: linear-gradient(90deg, transparent, #f0c98a, transparent); animation: wind calc(1.3s + var(--i) * 0.17s) calc(var(--i) * -0.31s) linear infinite; } @keyframes wind { to { transform: translateX(260%) translateY(24px); } } @media (prefers-reduced-motion: reduce) { .storm { display: none; } }
</style>
