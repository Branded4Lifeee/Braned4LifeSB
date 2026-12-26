<script lang="ts">
  // The dark room some of these pages open into: the whole screen, one warm
  // light, and a way out in the corner. Escape leaves too.
  import type { Snippet } from 'svelte';
  import { t } from '../i18n/index.svelte';

  let { label, close, night = false, children }: { label: string; close: () => void; night?: boolean; children: Snippet } = $props();
  let box: HTMLElement | undefined = $state();

  // Kept at the end of the page, so nothing that moves can hold it.
  function toBody(node: HTMLElement) {
    const before = document.activeElement as HTMLElement | null;
    const scroll = document.documentElement.style.overflow;
    document.body.appendChild(node);
    document.documentElement.style.overflow = 'hidden';
    box?.focus({ preventScroll: true });
    return {
      destroy: () => {
        node.remove();
        document.documentElement.style.overflow = scroll;
        before?.focus?.({ preventScroll: true });
      },
    };
  }
  function key(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key === 'Escape') close();
    if (e.key !== 'Tab' || !box) return;
    // The page behind is out of reach while this is open.
    const all = [...box.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, textarea, select')].filter((x) => x.offsetParent);
    const [first, last] = [all[0], all[all.length - 1]];
    if (!first) return;
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="stage" class:night use:toBody bind:this={box} role="dialog" aria-modal="true" aria-label={label} tabindex="-1" onkeydown={key}>
  <div class="glow" aria-hidden="true"></div>
  <button class="leave" onclick={close} aria-label={t('Close')}>
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
  </button>
  <h1 class="named">{label}</h1>
  {@render children()}
</div>

<style>
  /* A page with a heading of its own keeps only that one. */
  .stage:has(:global(h1:not(.named))) > .named { display: none; }
  .named { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .stage {
    --ink: #f6eee2;
    --soft: #b9aa94;
    --gold: #dcb36a;
    position: fixed;
    inset: 0;
    z-index: 90;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: #0b0807;
    color: var(--ink);
    outline: none;
    touch-action: manipulation;
    animation: in 500ms var(--ease-out) both;
  }
  @keyframes in { from { opacity: 0; } }
  .glow {
    position: absolute;
    inset: auto -20% -35% -20%;
    height: 85%;
    pointer-events: none;
    background: radial-gradient(50% 60% at 50% 70%, rgb(217 116 42 / 0.34), rgb(217 116 42 / 0.1) 55%, transparent 75%);
    animation: flicker 7s ease-in-out infinite;
  }
  .night { --ink: #cdbfa9; --soft: #86796a; background: #050403; }
  .night .glow { opacity: 0.35; }
  @keyframes flicker { 40% { opacity: 0.75; } 60% { opacity: 0.92; } }
  .leave {
    position: absolute;
    top: calc(10px + env(safe-area-inset-top, 0px));
    right: 10px;
    z-index: 3;
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    border: 0;
    border-radius: 50%;
    background: rgb(255 255 255 / 0.07);
    color: var(--ink);
    cursor: pointer;
  }
  .leave svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  .stage :global(.pill) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 52px;
    padding: 0 24px;
    border-radius: 999px;
    border: 1px solid rgb(220 179 106 / 0.45);
    background: rgb(220 179 106 / 0.1);
    color: var(--ink);
    font: inherit;
    cursor: pointer;
    transition: background-color var(--dur-2) var(--ease-out);
  }
  .stage :global(.pill.main) { background: var(--gold); border-color: var(--gold); color: #1a0f0a; font-weight: 600; }
  .stage :global(.pill[aria-pressed='true']) { border-color: var(--gold); background: rgb(220 179 106 / 0.24); }
  @media (prefers-reduced-motion: reduce) { .stage, .glow { animation: none; } }
  :global(html[data-calm]) .glow { animation: none; }
</style>
