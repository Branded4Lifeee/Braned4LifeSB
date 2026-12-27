<script lang="ts">
  // Bartimaeus hears before he sees. The voice stays in one place in the room,
  // and the listener turns with the phone until it is straight ahead.
  import { onDestroy } from 'svelte';
  import { host, t, tongue } from '../host';
  import live from '../content/livestory.json';
  import { shake, wait } from '../aloud';
  import Ref from '../parts/Ref.svelte';
  const T = live.voice;
  let at = $state(-1), yaw = $state(0), feels = $state(false), held = $state(0), light = $state(false), run = 0;
  let audio: AudioContext | null = null, pan: StereoPannerNode, low: BiquadFilterNode, loud: GainNode, one: AudioBufferSourceNode | null = null, first: number | null = null, drag: number | null = null;
  const files = new Map<number, AudioBuffer | null>();
  const line = $derived(at >= 0 && at < T.length ? T[at] : null);
  /** How far the voice is from straight ahead, from -180 to 180. */
  const off = $derived(line ? ((((line.way - yaw) % 360) + 540) % 360) - 180 : 0);
  $effect(() => { if (!audio) return; const a = (off * Math.PI) / 180, now = audio.currentTime; const back = (1 - Math.cos(a)) / 2; pan.pan.setTargetAtTime(Math.sin(a) * 0.95, now, 0.08); loud.gain.setTargetAtTime(1 - back * 0.72, now, 0.08); low.frequency.setTargetAtTime(18000 * Math.pow(0.05, back), now, 0.08); });
  function turned(e: DeviceOrientationEvent) { if (e.alpha === null) return; feels = true; first ??= e.alpha; yaw = first - e.alpha; }
  async function load(i: number) { if (files.has(i)) return files.get(i); let b: AudioBuffer | null = null; const src = tongue() === 'es' ? null : await host.sight(`bar-${i + 1}.mp3`).catch(() => null); if (src) try { b = await audio!.decodeAudioData(await (await fetch(src)).arrayBuffer()); } catch { b = null; } files.set(i, b); return b; }
  async function say(i: number, mine: number) {
    const b = await load(i);
    if (mine !== run || !audio) return;
    if (!b) { await host.say(T[i].x, undefined, 0.92).catch(() => {}); return; }
    await new Promise<void>((done) => { one = audio!.createBufferSource(); one.buffer = b; one.connect(low); one.onended = () => done(); one.start(); });
  }
  async function begin() {
    const mine = ++run; light = false; held = 0; first = null; yaw = 0; feels = false;
    audio = new AudioContext(); low = audio.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 18000; pan = audio.createStereoPanner(); loud = audio.createGain(); low.connect(loud).connect(pan).connect(audio.destination);
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    await D.requestPermission?.().catch(() => '');
    addEventListener('deviceorientation', turned); host.awake(true); at = 0;
    for (let i = 0; i < T.length && mine === run; i++) {
      at = i; void load(i + 1 < T.length ? i + 1 : i);
      // A voice to be found speaks again until it has been faced for a moment.
      if (T[i].turn) { held = 0; while (mine === run) { let on = true; const watch = setInterval(() => { held = Math.abs(off) < 22 ? held + 0.1 : Math.max(0, held - 0.2); }, 100); void say(i, mine).then(() => wait(900)).then(() => (on = false)); while (on && mine === run && held < 1.6) await wait(100); clearInterval(watch); if (held >= 1.6) { shake([40, 60, 40]); break; } } while (mine === run && one && !(await quiet())) await wait(100); }
      else await say(i, mine);
      await wait(700);
    }
    if (mine === run) { light = true; at = T.length; host.awake(false); }
  }
  // Lets the line that was found end before the next begins.
  let ended = true;
  const quiet = async () => { if (!one) return true; const o = one; ended = false; const was = o.onended; o.onended = (e) => { ended = true; (was as ((e: Event) => void) | null)?.call(o, e); }; for (let i = 0; i < 80 && !ended; i++) await wait(100); one = null; return true; };
  function shut() { run++; removeEventListener('deviceorientation', turned); try { one?.stop(); } catch { /* Not begun. */ } one = null; void audio?.close().catch(() => {}); audio = null; host.hush(); at = -1; light = false; host.awake(false); }
  onDestroy(shut);
  const by = (d: number) => (yaw += d);
</script>

<div class="hero"><img src={host.art(62, true)} alt="" /><h2>{t('You are blind, and He is calling')}</h2><p>{t('The screen goes black. Turn your whole body until the voice is straight in front of you.')}</p></div>
<ol><li>{t('Put on headphones, both ears.')}</li><li>{t('Stand up, with room to turn around.')}</li><li>{t('Hold the phone flat in front of you, like a plate. Close your eyes.')}</li></ol>
<button class="btn wide" onclick={begin}>{t('Close my eyes')}</button>
<Ref at="MRK 10:46-52" />
<p class="note">{t('It takes about two minutes. Stand still between voices, and do not walk.')}</p>

{#if at >= 0}
  <div class="full black" class:light role="dialog" aria-modal="true" aria-label={t('Follow the voice')} onpointerdown={(e) => (drag = e.clientX)} onpointermove={(e) => { if (drag !== null && !feels) { by((e.clientX - drag) * 0.5); drag = e.clientX; } }} onpointerup={() => (drag = null)} onpointercancel={() => (drag = null)}>
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    {#if light}<div class="end"><h2>{t('You can see')}</h2><p>{t('He got up and followed Him down the road. That is the last thing we hear about him.')}</p><button class="btn" onclick={shut}>{t('Follow Him')}</button></div>
    {:else if line}<p class="sr" aria-live="polite">{line.turn ? (off > 22 ? t('To your right') : off < -22 ? t('To your left') : t('Straight ahead')) : ''}</p>{#if !feels}<div class="turn"><button onclick={() => by(-15)}>{t('Turn left')}</button><button onclick={() => by(15)}>{t('Turn right')}</button></div><p class="hint">{t('This device does not feel you turn. Use the buttons, or drag.')}</p>{/if}{/if}</div>
{/if}

<style>
  ol { padding-inline-start: 1.3em; font: 500 1.2rem/1.5 var(--reading-font); } li { margin: 6px 0; } .black { place-items: center; align-content: end; padding: 30px 24px max(50px, env(safe-area-inset-bottom)); background: #000; touch-action: none; text-align: center; transition: background 2.4s; } .light { align-content: center; background: radial-gradient(circle at 50% 35%, #fff4d6, #e2b35c 60%, #a8712a); color: #17110a; } .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } .turn { display: flex; gap: 14px; } .turn button { min-height: 72px; min-width: 132px; border: 1px solid #4a3a26; border-radius: 22px; background: #0f0b07; color: #a58a5e; font: 600 1.1rem var(--ui-font); cursor: pointer; } .hint { color: #8f7a58; } .end { max-width: 30ch; } .end h2 { border: 0; margin: 0 0 8px; font: 600 3rem/1.05 var(--reading-font); } .end p { font: 500 1.3rem/1.45 var(--reading-font); } .end .btn { background: #17110a; color: #ffe2ae; }
</style>
