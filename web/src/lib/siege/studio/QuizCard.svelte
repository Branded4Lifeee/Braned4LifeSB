<script lang="ts">
  // One question with three choices: once a choice is made, the right one
  // lights and says why, with the verse that shows it.
  import { t } from '../../i18n/index.svelte';
  import type { Quiz } from './studio.svelte';

  let { quiz, picked, pick, nameOf, open, n = 0 }: { quiz: Quiz; picked: number | null | undefined; pick: (i: number) => void; nameOf: (ref: string) => string; open: (ref: string) => void; n?: number } = $props();
  const answered = $derived(picked !== null && picked !== undefined);
</script>

<fieldset class="quiz" class:answered>
  <legend>{#if n}<b>{n}</b> {/if}{quiz.q}</legend>
  {#each quiz.options as o, i (o)}
    <button type="button" class:right={answered && i === quiz.right} class:wrong={answered && i === picked && i !== quiz.right} disabled={answered} aria-pressed={picked === i} onclick={() => pick(i)}>
      <i aria-hidden="true">{answered && i === quiz.right ? '✓' : answered && i === picked ? '✕' : 'ABC'[i]}</i><span>{o}</span>
    </button>
  {/each}
  {#if answered}
    <p role="status"><strong>{picked === quiz.right ? t('Right.') : t('Not quite.')}</strong> {quiz.why} {#if quiz.ref}<button type="button" class="chip" onclick={() => open(quiz.ref!)}>{nameOf(quiz.ref)}</button>{/if}</p>
  {/if}
</fieldset>

<style>
  .quiz { display: grid; gap: 8px; margin: 0; padding: 0; border: 0; min-width: 0; }
  legend { padding: 0; margin-bottom: 10px; font-family: var(--reading-font); font-size: 1.15rem; line-height: 1.4; }
  legend b { color: var(--accent); margin-right: 0.3em; }
  .quiz > button { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 8px 14px; text-align: left; border-radius: 16px; border: 1px solid var(--line); background: color-mix(in srgb, var(--surface) 65%, transparent); color: var(--text); font: inherit; cursor: pointer; transition: transform 160ms var(--ease-out), border-color 160ms; }
  .quiz > button:active:not(:disabled) { transform: scale(0.98); }
  .quiz > button:disabled { cursor: default; }
  .answered > button:not(.right, .wrong) { opacity: 0.55; }
  i { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--line); font-style: normal; font-size: 0.85rem; font-weight: 700; }
  .right { border-color: #6fbf73 !important; background: color-mix(in srgb, #6fbf73 18%, transparent) !important; }
  .right i { background: #6fbf73; border-color: #6fbf73; color: #08130a; }
  .wrong { border-color: #e0705c !important; }
  .wrong i { background: #e0705c; border-color: #e0705c; color: #1a0805; }
  p { margin: 4px 0 0; line-height: 1.5; }
  .chip { padding: 0 0.5em; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent); font: inherit; font-size: 0.88em; cursor: pointer; }
</style>
