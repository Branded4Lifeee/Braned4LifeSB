<script lang="ts">
  // Recording a voice note: tap to speak, tap to send, a minute and a half at most.
  import { t } from '../i18n/index.svelte';
  import { at } from '../base';
  import type { Message } from '../messages.svelte';
  let { convo, prayer, sent, failed }: { convo: string; prayer: boolean; sent: (m: Message) => void; failed: (why: string) => void } = $props();
  const MOST = 90;
  let recorder: MediaRecorder | null = null;
  let on = $state(false);
  let busy = $state(false);
  let seconds = $state(0);
  let timer: ReturnType<typeof setInterval> | undefined;
  let keep = false;
  const can = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  async function start() {
    let mic: MediaStream;
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return failed(t('The microphone is not allowed. Allow it for this site and try again.'));
    }
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find((x) => MediaRecorder.isTypeSupported(x));
    const parts: Blob[] = [];
    const began = Date.now();
    recorder = new MediaRecorder(mic, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32_000 });
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = () => {
      clearInterval(timer);
      mic.getTracks().forEach((x) => x.stop());
      on = false;
      if (keep) void send(new Blob(parts, { type: recorder!.mimeType }), Math.max(1, Math.round((Date.now() - began) / 1000)));
    };
    keep = false;
    seconds = 0;
    on = true;
    recorder.start();
    timer = setInterval(() => {
      seconds = Math.floor((Date.now() - began) / 1000);
      if (seconds >= MOST) stop(true);
    }, 250);
  }
  function stop(send: boolean) {
    keep = send;
    if (recorder?.state === 'recording') recorder.stop();
  }
  async function send(sound: Blob, long: number) {
    busy = true;
    try {
      const r = await fetch(at(`api/messages/c/${convo}/voice?seconds=${long}&prayer=${prayer ? 1 : 0}`), { method: 'POST', credentials: 'same-origin', headers: { 'x-b4l': '1', 'content-type': sound.type }, body: sound });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error);
      sent(data.message);
    } catch (e) {
      failed(t((e as Error).message || 'That did not work. Try again.'));
    }
    busy = false;
  }
  $effect(() => () => stop(false));
</script>

{#if can}
  {#if on}
    <button type="button" class="quit" onclick={() => stop(false)} aria-label={t('Cancel')}>✕</button>
    <span class="time" role="timer"><i></i>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
    <button type="button" class="mic live" onclick={() => stop(true)} aria-label={t('Send the voice note')}>↑</button>
  {:else}<button type="button" class="mic" disabled={busy} onclick={start} aria-label={t('Record a voice note')}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4" /></svg></button>{/if}
{/if}

<style>
  .mic, .quit { flex: none; display: grid; place-items: center; width: 46px; height: 46px; border: 0; border-radius: 50%; background: color-mix(in srgb, var(--accent) 22%, transparent); color: var(--text); font-size: 1.2rem; cursor: pointer; }
  .live { background: var(--accent); color: var(--base); }
  .quit { background: none; }
  svg { fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; }
  .time { display: flex; align-items: center; gap: 8px; font-variant-numeric: tabular-nums; }
  .time i { width: 10px; height: 10px; border-radius: 50%; background: #e2553d; animation: beat 1s infinite alternate; }
  @keyframes beat { to { opacity: 0.25; } }
</style>
