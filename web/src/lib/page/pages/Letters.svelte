<script lang="ts">
  // A letter from Paul's desk: the sealed sheet, who sent it, who broke the
  // seal, and what had gone wrong. Then the letter itself.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { resolveRef } from '../../refs';
  import Words from '../../moments/Words.svelte';
  import { READING, taken } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let code: string | null = $state(taken('letter') ?? null);
  let broken = $state(false);
  const letter = $derived(READING.letters.find((l) => l.code === code));
  const name = (c: string) => books.find((b) => b.code === c)?.name ?? '';
</script>

{#if letter}
  <button class="link" onclick={() => ((code = null), (broken = false))}>{t('All the letters')}</button>
  <div class="mail" class:broken>
    <div class="paper" lang="en">
      <small>{letter.from}, {letter.when}</small>
      <h2>{name(letter.code)}</h2>
      <h3>{t('Who opened it')}</h3><p>{letter.to}.</p>
      <h3>{t('What had gone wrong')}</h3><p>{letter.wrong}</p>
      <h3>{t('How to hear it')}</h3><p>{letter.hear}</p>
      <Words ref={letter.start} {books} {go} />
      <button class="read" onclick={() => { const p = resolveRef(`${letter!.code} 1`, books); if (p) go(p); }}>{t('Read it in one sitting')}</button>
    </div>
    {#if !broken}<button class="seal" onclick={() => (broken = true)}><span aria-hidden="true">Π</span>{t('Break the seal')}</button>{/if}
  </div>
{:else}
  <p class="intro">{t('These were real letters. Somebody walked them there, and somebody read them out loud.')}</p>
  <nav>{#each READING.letters as l (l.code)}<button class="row" onclick={() => ((code = l.code), scrollTo({ top: 0, behavior: 'instant' }))}><strong>{name(l.code)}</strong><span lang="en">{l.to}</span></button>{/each}</nav>
{/if}

<style>
  .mail { position: relative; display: grid; margin-top: var(--space-4); }
  .paper { grid-area: 1 / 1; padding: 34px 28px 30px; border-radius: 6px; background: linear-gradient(rgb(110 70 20 / 0.12), transparent 12%), #ead9b4; color: #2c1c0c; box-shadow: var(--elev-2, 0 18px 40px rgb(0 0 0 / 0.4)); font: 1.08rem / 1.6 var(--reading-font); --accent: #7a2c12; --muted: #6a5230; }
  .paper small { color: #6a4a22; font: 500 0.92rem var(--ui-font); }
  .paper h2 { margin: 6px 0 14px !important; border: 0 !important; color: #2c1c0c !important; font: 500 2.1rem / 1.1 var(--reading-font) !important; }
  .paper h3 { margin: 18px 0 2px; color: #7a2c12; font: 600 0.92rem var(--ui-font); }
  .paper p { margin: 0; }
  .mail:not(.broken) .paper { max-height: 300px; overflow: hidden; filter: none; }
  .mail:not(.broken) .paper > :not(small, h2) { visibility: hidden; }
  .seal { grid-area: 1 / 1; align-self: end; justify-self: center; display: grid; justify-items: center; gap: 8px; margin-bottom: 34px; border: 0; background: none; color: #5b2a14; font: 600 1rem var(--ui-font); cursor: pointer; }
  .seal span { display: grid; place-items: center; width: 92px; height: 92px; border-radius: 50% 47% 52% 48%; background: radial-gradient(circle at 36% 30%, #c4452b, #7d1d10 70%); color: #f0c9a6; font: 500 2.6rem var(--reading-font); box-shadow: 0 6px 16px rgb(60 10 0 / 0.5), inset 0 0 0 7px rgb(80 10 0 / 0.25); }
  .broken .paper { animation: unfold 620ms var(--ease-out) both; transform-origin: top; }
  @keyframes unfold { from { transform: perspective(900px) rotateX(-22deg) scaleY(0.86); opacity: 0.6; } }
  .read { min-height: 52px; width: 100%; margin-top: 10px; border: 0; border-radius: 26px; background: #7a2c12; color: #f8ecd4; font: 600 1rem var(--ui-font); cursor: pointer; }
  @media (prefers-reduced-motion: reduce) { .broken .paper { animation: none; } }
</style>
