<script lang="ts">
  // One big round button that records a voice.
  import { onDestroy } from 'svelte';
  import { t } from '../host';
  let { done, busy = false }: { done: (file: Blob, seconds: number) => void; busy?: boolean } = $props();
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let bits: Blob[] = [];
  let on = $state(false);
  let paused = $state(false);
  let secs = $state(0);
  let loud = $state(0);
  let failed = $state(false);
  let timer: ReturnType<typeof setInterval> | undefined;
  let audio: AudioContext | null = null;
  const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'];
  async function start() {
    failed = false;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      failed = true;
      return;
    }
    const mimeType = TYPES.find((x) => MediaRecorder.isTypeSupported(x));
    recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48_000 });
    bits = [];
    secs = 0;
    recorder.ondataavailable = (e) => e.data.size && bits.push(e.data);
    recorder.onstop = () => { const file = new Blob(bits, { type: (recorder?.mimeType || mimeType || 'audio/webm').split(';')[0] }); const long = secs; close(); if (long > 0) done(file, long); };
    audio = new AudioContext();
    const ear = audio.createAnalyser();
    ear.fftSize = 256;
    audio.createMediaStreamSource(stream).connect(ear);
    const wave = new Uint8Array(ear.fftSize);
    let ticks = 0;
    timer = setInterval(() => {
      ear.getByteTimeDomainData(wave);
      loud = paused ? 0 : Math.min(1, Math.max(...wave.map((v) => Math.abs(v - 128))) / 70);
      if (!paused && ++ticks % 10 === 0) secs++;
    }, 100);
    recorder.start(1000);
    on = true;
    paused = false;
  }
  function pause() { if (!recorder) return; if (paused) recorder.resume(); else recorder.pause(); paused = !paused; }
  function stop() { if (recorder && recorder.state !== 'inactive') recorder.stop(); else close(); }
  function close() { clearInterval(timer); stream?.getTracks().forEach((x) => x.stop()); void audio?.close().catch(() => {}); stream = null; audio = null; on = false; loud = 0; }
  onDestroy(() => { if (recorder) recorder.onstop = null; if (recorder?.state !== 'inactive') recorder?.stop(); close(); });
</script>

<div class="rec">
  <button class="round" class:on style="--l:{loud}" disabled={busy} onclick={() => (on ? stop() : start())} aria-label={on ? t('Finish recording') : t('Record')}><i></i></button>
  <span role="timer">{on ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : t('Tap to record')}</span>
  {#if on}<button class="btn soft" onclick={pause}>{paused ? t('Go on') : t('Pause')}</button>{/if}
  {#if failed}<p class="warn" role="alert">{t('The microphone is not allowed. Allow it in the settings of this device, and try again.')}</p>{/if}
</div>

<style>
  .rec { display: grid; justify-items: center; gap: 10px; margin: var(--space-4) 0; }
  .round { display: grid; place-items: center; width: 92px; height: 92px; border-radius: 50%; border: 4px solid var(--text); background: none; cursor: pointer; box-shadow: 0 0 0 calc(var(--l) * 26px) rgb(226 86 47 / 0.3); transition: box-shadow 90ms; }
  .round i { width: 68px; height: 68px; border-radius: 50%; background: #e2562f; transition: all 200ms; }
  .round.on i { width: 34px; height: 34px; border-radius: 9px; }
  span { font-size: 1.1rem; font-variant-numeric: tabular-nums; }
</style>
