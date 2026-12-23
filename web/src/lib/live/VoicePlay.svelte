<script lang="ts">
  // A voice note: fetched when first played, since only members may have it.
  import { t } from '../i18n/index.svelte';
  import { at } from '../base';
  let { convo, n, seconds }: { convo: string; n: number; seconds: number } = $props();
  let audio: HTMLAudioElement | null = null;
  let playing = $state(false);
  let part = $state(0);
  let bad = $state(false);
  // The same bars each time for the same note.
  const bars = $derived(Array.from({ length: 22 }, (_, i) => 24 + ((n * 31 + i * i * 17) % 76)));
  async function play() {
    if (playing) return audio?.pause();
    try {
      if (!audio) {
        const r = await fetch(at(`api/messages/c/${convo}/m/${n}/voice`), { credentials: 'same-origin' });
        if (!r.ok) throw new Error();
        audio = new Audio(URL.createObjectURL(await r.blob()));
        audio.onplay = () => (playing = true);
        audio.onpause = () => (playing = false);
        audio.onended = () => ((playing = false), (part = 0));
        audio.ontimeupdate = () => (part = audio!.currentTime / Math.max(1, seconds));
      }
      await audio.play();
      bad = false;
    } catch {
      bad = true;
    }
  }
  $effect(() => () => {
    audio?.pause();
    if (audio) URL.revokeObjectURL(audio.src);
  });
</script>

<button class="voice" onclick={play} aria-label={playing ? t('Pause') : t('Play the voice note, {n} seconds', { n: seconds })}>
  <span class="ic" aria-hidden="true">{playing ? '❚❚' : '▶'}</span>
  <span class="bars" aria-hidden="true">{#each bars as h, i (i)}<i class:on={i / bars.length < part} style="height: {h}%"></i>{/each}</span>
  <span>{bad ? t('Could not play it') : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}</span>
</button>

<style>
  .voice { display: flex; align-items: center; gap: 12px; min-width: 220px; min-height: 52px; padding: 8px 16px; border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--line)); border-radius: 26px; background: var(--surface); color: var(--text); font: inherit; font-size: 0.9rem; cursor: pointer; }
  .ic { color: var(--accent); }
  .bars { display: flex; flex: 1; align-items: center; gap: 3px; height: 26px; }
  i { flex: 1; border-radius: 3px; background: color-mix(in srgb, var(--text) 30%, transparent); }
  .on { background: var(--accent); }
</style>
