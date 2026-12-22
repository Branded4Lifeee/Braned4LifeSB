<script lang="ts">
  // Sleep psalms: slow psalms over rain or water in a room that goes dark.
  // Nothing sudden, and it all dies away when the timer runs out.
  import { onDestroy } from 'svelte';
  import { msg, t } from '../../i18n/index.svelte';
  import { close as hush, listen, startSession } from '../../listen.svelte';
  import Stage from '../../moments/Stage.svelte';
  import { LISTEN } from '../listen';

  let { close }: { close: () => void } = $props();
  const UNDER = [
    ['rain', msg('Rain')],
    ['lapping', msg('Quiet water')],
    ['river', msg('River')],
    ['night', msg('Crickets')],
    ['fire', msg('Fire')],
    ['', msg('Only the voice')],
  ] as const;
  let sound: string = $state('rain');
  let minutes = $state(30);
  let on = $state(false);
  let dark = $state(false);
  let dim: ReturnType<typeof setTimeout>;

  // Another psalm first each night.
  const first = Math.floor(Date.now() / 86_400_000) % LISTEN.sleep.length;
  function start() {
    on = true;
    startSession({
      name: msg('Sleep psalms'),
      parts: [...LISTEN.sleep.slice(first), ...LISTEN.sleep.slice(0, first)],
      round: true,
      beds: sound ? { [sound]: 0.16 } : {},
      speed: 0.8,
      volume: 0.75,
      until: Date.now() + minutes * 60_000,
    });
    rest();
  }
  /** The screen goes dark by itself; a touch brings it back for a while. */
  function rest() {
    dark = false;
    clearTimeout(dim);
    dim = setTimeout(() => (dark = on), 12_000);
  }
  function stop() {
    on = dark = false;
    clearTimeout(dim);
    hush();
  }
  // The timer ran out: the dark stays, so that no light wakes anyone.
  $effect(() => {
    if (on && !listen.open) dark = true;
  });
  onDestroy(() => {
    clearTimeout(dim);
    if (on) hush();
  });
</script>

<svelte:window onpointerdown={() => on && rest()} onkeydown={() => on && rest()} />

<Stage label={t('Sleep psalms')} {close} night>
  <div class="room">
    <h1>{t('Sleep psalms')}</h1>
    {#if on}
      <p>{listen.problem || (listen.open ? t('Put the screen down. It ends by itself.') : t('Good night.'))}</p>
    {:else}
      <h2 id="under">{t('Under the voice')}</h2>
      <div class="picks" role="radiogroup" aria-labelledby="under">
        {#each UNDER as [id, name] (id)}<button class="pill" role="radio" aria-checked={sound === id} aria-pressed={sound === id} onclick={() => (sound = id)}>{t(name)}</button>{/each}
      </div>
      <h2 id="long">{t('Fade to silence after')}</h2>
      <div class="picks" role="radiogroup" aria-labelledby="long">
        {#each [15, 30, 45, 60] as n (n)}<button class="pill" role="radio" aria-checked={minutes === n} aria-pressed={minutes === n} onclick={() => (minutes = n)}>{t('{n} min', { n })}</button>{/each}
      </div>
    {/if}
  </div>
  <div class="foot">
    <button class="pill main" onclick={() => (on ? stop() : start())}>{on ? t('Stop') : t('Begin')}</button>
  </div>
  <div class="dark" class:down={dark} aria-hidden="true"></div>
</Stage>

<style>
  .room { position: relative; flex: 1; width: 100%; max-width: 560px; margin: 0 auto; overflow-y: auto; padding: calc(72px + env(safe-area-inset-top, 0px)) 24px 24px; }
  h1 { margin: 24px 0; font: 400 1.9rem var(--reading-font); color: var(--gold); }
  h2 { margin: 28px 0 12px; font: 500 1.05rem var(--ui-font); }
  p { font: 1.2rem / 1.6 var(--reading-font); }
  .picks { display: flex; flex-wrap: wrap; gap: 10px; }
  .foot { position: relative; display: flex; justify-content: center; padding: 16px 16px calc(24px + env(safe-area-inset-bottom, 0px)); }
  .dark { position: fixed; inset: 0; background: #000; opacity: 0; pointer-events: none; transition: opacity 600ms; }
  .dark.down { opacity: 0.97; transition: opacity 8s; }
</style>
