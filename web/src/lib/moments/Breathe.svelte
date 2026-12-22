<script lang="ts">
  // Breathe a verse: four seconds in, six out, with a gentle buzz at each turn
  // on phones that can. With less motion asked for, only the words change.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { resolveRef } from '../refs';
  import { placed } from './say';
  import { calm } from '../motion';
  import { MOMENTS } from './moments';
  import Stage from './Stage.svelte';

  let { books, close, go }: { books: Book[]; close: () => void; go: (p: Place) => void } = $props();
  let n = $state(0);
  let inward = $state(true);
  let breaths = $state(0);
  const verse = $derived(MOMENTS.breathe[n]);
  const place = $derived(resolveRef(verse.ref, books));
  const still = calm();

  $effect(() => {
    void n;
    inward = true;
    breaths = 0;
    let timer: ReturnType<typeof setTimeout>;
    const turn = () => {
      inward = !inward;
      if (inward) breaths++;
      navigator.vibrate?.(inward ? 24 : [14, 90, 14]);
      timer = setTimeout(turn, inward ? 4000 : 6000);
    };
    timer = setTimeout(turn, 4000);
    return () => clearTimeout(timer);
  });
</script>

<Stage label={t('Breathe a verse')} {close}>
  <div class="mid">
    <div class="flame" class:still style="--turn: {inward ? 4 : 6}s; scale: {still ? 0.85 : inward ? 1 : 0.55}" aria-hidden="true"></div>
    <div class="say" aria-live="off">
      <p class="kick">{inward ? t('Breathe in') : t('Breathe out')}</p>
      {#key `${n}${inward}`}<p class="words" lang="en">{inward ? verse.in : verse.out}</p>{/key}
    </div>
  </div>
  <div class="foot">
    <p>{breaths ? t('{n} breaths', { n: breaths }) : ' '}</p>
    <button class="ref" onclick={() => place && go(place)}>{placed(verse.ref, books)}</button>
    <button class="pill" onclick={() => (n = (n + 1) % MOMENTS.breathe.length)}>{t('Another verse')}</button>
  </div>
</Stage>

<style>
  .mid { position: relative; flex: 1; display: grid; place-items: center; }
  .mid > * { grid-area: 1 / 1; }
  .flame {
    width: min(92vw, 62vh);
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle, rgb(255 201 122 / 0.42), rgb(217 116 42 / 0.3) 38%, rgb(217 116 42 / 0.09) 62%, transparent 70%);
    transition: scale var(--turn) cubic-bezier(0.45, 0.05, 0.4, 1);
    will-change: scale;
  }
  .flame.still { transition: none; }
  .say { position: relative; padding: 0 28px; text-align: center; max-width: 620px; }
  .kick { margin: 0 0 10px; color: var(--gold); font: 600 0.82rem var(--ui-font); letter-spacing: 0.16em; text-transform: uppercase; }
  .words { margin: 0; min-height: 3.2em; font-family: var(--reading-font); font-size: clamp(1.7rem, 7vw, 2.8rem); line-height: 1.25; text-wrap: balance; animation: come 900ms var(--ease-out) both; }
  @keyframes come { from { opacity: 0; } }
  .foot { position: relative; display: grid; justify-items: center; gap: 6px; padding: 0 16px calc(28px + env(safe-area-inset-bottom, 0px)); color: var(--soft); }
  .foot p { margin: 0; }
  .ref { min-height: 44px; border: 0; background: none; color: var(--gold); font: inherit; cursor: pointer; }
</style>
