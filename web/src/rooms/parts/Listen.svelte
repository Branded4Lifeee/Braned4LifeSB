<script lang="ts">
  // One recording for a small child: a picture over the whole screen and one
  // button. It starts by itself.
  import { onDestroy, onMount, type Snippet } from 'svelte';
  import { host, t } from '../host';
  let { id, title, by, pic, close, ended, children }: { id: string; title: string; by: string; pic: string; close: () => void; ended?: () => void; children?: Snippet } = $props();
  let sound = $state<HTMLAudioElement>();
  let on = $state(false);
  let at = $state(0);
  let lost = $state(false);
  let url = '';
  onMount(async () => {
    const file = await host.kept(id).catch(() => null);
    if (!file) return void (lost = true);
    url = URL.createObjectURL(file);
    if (!sound) return;
    sound.src = url;
    host.awake(true);
    void sound.play().catch(() => {});
  });
  onDestroy(() => { sound?.pause(); URL.revokeObjectURL(url); host.awake(false); });
  // A recording just made does not know how long it is until it ends.
  const tick = () => { if (sound) at = Number.isFinite(sound.duration) && sound.duration ? sound.currentTime / sound.duration : 0; };
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && close()} />
<div class="full" role="dialog" aria-modal="true" aria-label={title}>
  <img src={pic} alt="" />
  <button class="shut" onclick={close} aria-label={t('Close')}>✕</button>
  <div class="foot">
    <h2>{title}</h2>
    {#if by}<p>{by}</p>{/if}
    {#if lost}<p role="alert">{t('This recording is not on this device.')}</p>{:else}
      <button class="go" onclick={() => (on ? sound?.pause() : sound?.play())} aria-label={on ? t('Pause') : t('Play')}><svg viewBox="0 0 24 24" width="54" height="54" fill="currentColor" aria-hidden="true"><path d={on ? 'M7 5h4v14H7z M13 5h4v14h-4z' : 'M8 4.500l12 7.500-12 7.500z'} /></svg></button>
      <div class="bar"><i style="width:{at * 100}%"></i></div>
    {/if}
    {@render children?.()}
  </div>
  <!-- svelte-ignore a11y_media_has_caption --><audio bind:this={sound} onplay={() => (on = true)} onpause={() => (on = false)} ontimeupdate={tick} onended={() => { at = 1; ended?.(); }}></audio>
</div>

<style>
  .full { isolation: isolate; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; }
  .full::before { content: ''; position: fixed; inset: 0; z-index: -1; background: linear-gradient(to top, #0b0908 18%, rgb(11 9 8 / 0.72) 48%, rgb(11 9 8 / 0.12) 76%); }
  .foot { align-self: end; display: grid; justify-items: center; gap: 14px; padding: 40px 24px max(36px, env(safe-area-inset-bottom)); text-align: center; }
  .full .foot h2 { margin: 0; border: 0; padding: 0; font: 600 clamp(2rem, 9vw, 3.2rem)/1.08 var(--reading-font); color: #fff7e6; text-wrap: balance; }
  p { margin: 0; font-size: 1.15rem; color: #e6d8bd; }
  .go { display: grid; place-items: center; width: 116px; height: 116px; border: 0; border-radius: 50%; background: #f0bf62; color: #1c1206; cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .go:active { transform: scale(0.96); }
  .go:focus-visible { outline: 4px solid #fff7e6; outline-offset: 4px; }
  .bar { width: min(100%, 420px); background: rgb(255 247 230 / 0.22); }
</style>
