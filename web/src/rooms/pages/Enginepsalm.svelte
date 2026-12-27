<script lang="ts">
  // Your engine's own note, found by the microphone, held under Psalm 93.
  import { onDestroy } from 'svelte';
  import { host, named, t, wordsOf } from '../host';
  import { spoken, stopSpoken, wait } from '../aloud';
  import { note } from '../rumble';
  const REFS = ['PSA 93:1', 'PSA 93:2', 'PSA 93:3', 'PSA 93:4', 'PSA 93:5'];
  let stage = $state<'' | 'listen' | 'play'>(''), hz = $state(0), found = $state(false), at = $state(-1), problem = $state(''), wave = $state<number[]>([]), words = $state<string[]>([]);
  let ctx: AudioContext | null = null, out: GainNode | null = null, stream: MediaStream | null = null, turn = 0;
  void Promise.all(REFS.map(wordsOf)).then((w) => (words = w));
  const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const tone = $derived(hz ? NAMES[((Math.round(12 * Math.log2(hz / 440)) + 69) % 12 + 12) % 12] : '');

  async function listen() {
    const mine = ++turn;
    problem = ''; found = false;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { problem = t('The microphone is not allowed. You can still hear the psalm over an engine of ours.'); return; }
    stage = 'listen';
    ctx ??= new AudioContext();
    const ear = ctx.createAnalyser();
    ear.fftSize = 8192;
    ctx.createMediaStreamSource(stream).connect(ear);
    const buf = new Float32Array(ear.fftSize);
    const got: number[] = [];
    for (let i = 0; i < 48 && turn === mine; i++) {
      await wait(125);
      ear.getFloatTimeDomainData(buf);
      wave = Array.from({ length: 80 }, (_, k) => buf[k * 24]);
      const n = note(buf, ctx.sampleRate);
      if (n) got.push(n);
    }
    stream.getTracks().forEach((x) => x.stop()); stream = null;
    if (turn !== mine) return;
    if (got.length < 6) { stage = ''; problem = t('No steady rumble was heard. Let it idle, hold the phone a step away from the exhaust, and try again.'); return; }
    got.sort((a, b) => a - b);
    hz = got[got.length >> 1]; found = true;
    await play();
  }
  /** The low note: three rough waves and a slow beat, brought down to where an engine lives. */
  function rumble(f: number) {
    ctx ??= new AudioContext(); void ctx.resume();
    while (f > 80) f /= 2;
    while (f < 40) f *= 2;
    out = ctx.createGain(); out.gain.value = 0; out.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 3);
    const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 420;
    const beat = ctx.createGain(); beat.gain.value = 0.7;
    const lfo = ctx.createOscillator(), depth = ctx.createGain(); lfo.frequency.value = Math.max(4, f / 8); depth.gain.value = 0.22; lfo.connect(depth).connect(beat.gain); lfo.start();
    for (const [k, loud] of [[1, 0.5], [1.004, 0.35], [2, 0.22], [3, 0.1]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = k < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f * k; g.gain.value = loud; o.connect(g).connect(low); o.start(); }
    low.connect(beat).connect(out).connect(ctx.destination);
  }
  async function play() {
    const mine = ++turn;
    problem = ''; stage = 'play'; at = -1; host.awake(true);
    rumble(hz || 55);
    await wait(3500);
    for (let i = 0; i < REFS.length && turn === mine; i++) { at = i; await spoken(`engine-${i + 1}`, words[i], { rate: 0.92 }); if (turn === mine) await wait(1600); }
    if (turn !== mine) return;
    await wait(2500);
    if (turn === mine) stop();
  }
  function stop() {
    turn++; stopSpoken(); host.awake(false); stream?.getTracks().forEach((x) => x.stop()); stream = null;
    const [c, o] = [ctx, out]; ctx = null; out = null;
    if (c && o) { o.gain.cancelScheduledValues(c.currentTime); o.gain.setTargetAtTime(0, c.currentTime, 0.5); setTimeout(() => void c.close().catch(() => {}), 2500); } else void c?.close().catch(() => {});
    stage = ''; at = -1;
  }
  onDestroy(stop);
</script>

{#if stage}
  <div class="full play" role="dialog" aria-modal="true" aria-label={t('Engine psalm')}>
    <button class="shut" onclick={stop} aria-label={t('Close')}>✕</button>
    <div class="mid" aria-live="polite">
      {#if stage === 'listen'}<svg viewBox="0 0 320 120" aria-hidden="true"><path d={wave.map((v, i) => `${i ? 'L' : 'M'}${i * 4} ${60 - Math.max(-1, Math.min(1, v * 4)) * 54}`).join('')} /></svg><h2>{t('Listening to your engine')}</h2><p>{t('Let it idle. Keep the phone still for six seconds.')}</p>
      {:else}{#if found}<span class="eyebrow">{t('Your engine idles at a low {note}', { note: tone })}</span>{/if}<div class="pulse" aria-hidden="true"></div>{#if at >= 0}{#key at}<p class="verse">{words[at]}</p>{/key}<span class="ref">{named(REFS[at])}</span>{:else}<p class="verse">{t('The Lord reigns.')}</p>{/if}{/if}
    </div>
  </div>
{:else}
  <div class="hero"><img src={host.art(41, true)} alt="" /><h2>{t('Let the engine say amen')}</h2><p>{t('The phone finds the note your engine idles on, and holds it under Psalm 93, the one about the seas lifting up their pounding waves.')}</p></div>
  <button class="btn wide go" onclick={listen}>{t('Listen to my engine')}</button>
  <button class="btn soft wide gap" onclick={play}>{hz ? t('Play it again') : t('No engine near? Use ours')}</button>
  {#if problem}<p class="warn" role="alert">{problem}</p>{/if}
  <p class="note">{t('Do this outside, never in a closed garage: exhaust kills. Headphones or a good speaker carry the low note best. Nothing is recorded or sent.')}</p>
{/if}

<style>
  .go { min-height: 68px; font-size: 1.25rem; } .gap { margin-top: 10px; } .play { place-items: center; padding: 28px; } .mid { display: grid; justify-items: center; gap: 18px; max-width: 640px; text-align: center; } .mid h2 { color: #f6ecd8; } svg { width: min(86vw, 520px); } svg path { fill: none; stroke: #f0bf62; stroke-width: 2; }
  .verse { margin: 0; font: 600 clamp(1.6rem, 7vw, 2.6rem)/1.3 var(--reading-font); animation: up 900ms var(--ease-out) both; } .ref { color: #f0bf62; font-weight: 600; } .pulse { width: 120px; height: 120px; border-radius: 50%; background: radial-gradient(circle, #f0bf62, #7a2b16 60%, transparent 72%); animation: beat 240ms ease-in-out infinite alternate; } @keyframes beat { to { transform: scale(1.06); } } @keyframes up { from { opacity: 0; transform: translateY(12px); } } @media (prefers-reduced-motion: reduce) { .pulse, .verse { animation: none; } }
</style>
