<script lang="ts">
  // A few verses to read aloud, shown when asked for.
  import { host, named, openRef, t, tongue } from '../host';
  import { passage } from '../passage';
  let { at, open = false }: { at: string; open?: boolean } = $props();
  const name = $derived(named(at) + (/:\d+(-\d+)$/.exec(at)?.[1] ?? ''));
  let saying = $state(false);
  async function say(words: string) { if (saying) { host.hush(); saying = false; return; } saying = true; await host.say(words, tongue(), 0.95).catch(() => {}); saying = false; }
  $effect(() => () => host.hush());
</script>

<details {open}><summary>{t('Read {place} out loud', { place: name })}</summary>{#await passage(at, 30) then w}<p lang={tongue()}>{w}</p><div class="line"><button class="btn soft" onclick={() => say(w)}>{saying ? t('Stop') : t('Read it to us')}</button><button class="btn soft" onclick={() => openRef(at)}>{t('Open the chapter')}</button></div>{/await}</details>

<style>
  summary { min-height: 48px; display: flex; align-items: center; color: var(--accent); font-weight: 600; cursor: pointer; } p { font: 1.18rem/1.6 var(--reading-font); }
</style>
