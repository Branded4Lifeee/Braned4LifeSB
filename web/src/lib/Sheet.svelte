<script lang="ts">
  // A sheet that rises from the bottom on phones and sits centred on wide
  // screens. Built on <dialog>, so focus, Escape and the screen reader work.
  import type { Snippet } from 'svelte';
  import { newLook } from './preview';

  let { open = $bindable(false), label, docked = false, children }: { open: boolean; label: string; docked?: boolean; children: Snippet } = $props();
  // On a wide screen a docked sheet sits beside the text instead of over it, so the
  // reader can keep reading and pick another verse while it is open.
  const wide = () => docked && typeof matchMedia !== 'undefined' && matchMedia('(min-width: 1200px)').matches;
  let desk = $state(false);
  let dialog: HTMLDialogElement;
  let body: HTMLDivElement;
  let leaving = $state(false);

  // New look: the sheet follows the finger down and goes when flicked or pulled
  // far enough; otherwise it springs back. It also slides away when closed.
  const phone = () => matchMedia('(max-width: 719px)').matches;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drag: { y0: number; dy: number; t: number; v: number; on: boolean } | null = null;

  function setDrag(dy: number) {
    body.style.transform = dy ? `translateY(${dy}px)` : '';
    dialog.style.setProperty('--pulled', String(Math.max(0, Math.min(1, dy / (body.offsetHeight || 1)))));
  }

  /** Slides the sheet away, then closes it. */
  function leave() {
    if (!dialog.open || leaving) return;
    if (!newLook || desk || still()) return dialog.close();
    leaving = true;
    body.style.transition = 'transform 220ms cubic-bezier(0.32, 0, 0.67, 0)';
    body.style.transform = 'translateY(105%)';
    dialog.style.setProperty('--pulled', '1');
    setTimeout(() => {
      dialog.close();
      leaving = false;
      body.style.transition = '';
      setDrag(0);
    }, 220);
  }

  function touchstart(e: TouchEvent) {
    if (!newLook || desk || !phone() || e.touches.length !== 1) return;
    // From the grip, or anywhere once the sheet's own list is at its top.
    const fromGrip = (e.target as HTMLElement).closest('.grip');
    if (!fromGrip && body.scrollTop > 0) return;
    drag = { y0: e.touches[0].clientY, dy: 0, t: performance.now(), v: 0, on: !!fromGrip };
    body.style.transition = '';
  }
  function touchmove(e: TouchEvent) {
    if (!drag) return;
    const dy = e.touches[0].clientY - drag.y0;
    // Pulling up scrolls the sheet's list as usual; pulling down drags the sheet.
    if (!drag.on) {
      if (dy < 4) return void (dy < -4 && (drag = null));
      drag.on = true;
    }
    e.preventDefault();
    const now = performance.now();
    const moved = dy < 0 ? -Math.sqrt(-dy) * 2 : dy;
    drag.v = (moved - drag.dy) / Math.max(1, now - drag.t);
    drag.t = now;
    drag.dy = moved;
    setDrag(moved);
  }
  function touchend() {
    if (!drag) return;
    const { dy, v, on } = drag;
    drag = null;
    if (!on) return;
    if (dy > body.offsetHeight * 0.3 || v > 0.6) return leave();
    body.style.transition = 'transform 420ms var(--ease-spring)';
    setDrag(0);
    dialog.style.setProperty('--pulled', '0');
  }

  // Added by hand: the move handler must be able to stop the page scrolling.
  $effect(() => {
    if (!newLook) return;
    body.addEventListener('touchstart', touchstart, { passive: true });
    body.addEventListener('touchmove', touchmove, { passive: false });
    body.addEventListener('touchend', touchend);
    body.addEventListener('touchcancel', touchend);
    return () => {
      body.removeEventListener('touchstart', touchstart);
      body.removeEventListener('touchmove', touchmove);
      body.removeEventListener('touchend', touchend);
      body.removeEventListener('touchcancel', touchend);
    };
  });

  $effect(() => {
    if (open && !dialog.open) {
      desk = wide();
      // Moved out of the page so that its fixed place is the window's, whatever the text around it does.
      if (desk) {
        document.body.appendChild(dialog);
        dialog.show();
      }
      else dialog.showModal();
    } else if (!open && dialog.open) leave();
    document.documentElement.toggleAttribute('data-desk', open && desk);
    return () => document.documentElement.removeAttribute('data-desk');
  });
</script>

<dialog
  class:desk
  class:fresh={newLook}
  bind:this={dialog}
  onkeydown={(e) => e.key === 'Escape' && desk && (open = false)}
  oncancel={(e) => {
    if (!newLook) return;
    e.preventDefault();
    open = false;
  }}
  aria-label={label}
  onclose={() => (open = false)}
  onclick={(e) => {
    if (e.target === dialog) open = false;
  }}
>
  <div class="body" bind:this={body}>
    <div class="grip" aria-hidden="true"></div>
    {@render children()}
  </div>
</dialog>

<style>
  dialog {
    padding: 0;
    border: none;
    background: transparent;
    color: var(--text);
    max-width: min(640px, 100vw);
    width: 100%;
    max-height: 88dvh;
    margin: auto auto 0;
    overflow: visible;
  }
  @media (min-width: 720px) {
    dialog {
      margin: auto;
    }
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.45);
    backdrop-filter: blur(3px);
    animation: fade var(--dur-calm) var(--ease-out);
  }
  .body {
    background: var(--raised);
    border: 1px solid var(--line);
    border-bottom: none;
    border-radius: 22px 22px 0 0;
    padding: var(--space-3) var(--space-5) max(var(--space-5), env(safe-area-inset-bottom));
    max-height: 88dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
    animation: rise-sheet var(--dur-calm) var(--ease-spring);
  }
  @media (min-width: 720px) {
    .body {
      border-radius: 22px;
      border-bottom: 1px solid var(--line);
    }
  }
  dialog.desk {
    position: fixed;
    inset: 64px 0 0 auto;
    margin: 0;
    width: 480px;
    max-width: 480px;
    max-height: none;
    z-index: 30;
  }
  dialog.desk .body {
    height: 100%;
    max-height: none;
    border-radius: 0;
    border-bottom: 1px solid var(--line);
    animation: none;
  }
  dialog.desk .grip {
    display: none;
  }
  .grip {
    width: 40px;
    height: 4px;
    border-radius: 2px;
    background: var(--line);
    margin: 0 auto var(--space-4);
  }
  /* New look: a grip big enough to hold, a backdrop that clears as the sheet is pulled. */
  dialog.fresh::backdrop {
    background: rgb(0 0 0 / 0.5);
    opacity: calc(1 - var(--pulled, 0));
    transition: opacity 220ms;
  }
  dialog.fresh .body {
    box-shadow: var(--elev-3);
    border-color: color-mix(in srgb, var(--line) 85%, var(--accent) 15%);
    animation-duration: 460ms;
    will-change: transform;
  }
  dialog.fresh .grip {
    position: relative;
    width: 44px;
    height: 5px;
    border-radius: 3px;
    background: color-mix(in srgb, var(--text) 22%, transparent);
    margin-bottom: var(--space-3);
    cursor: grab;
    touch-action: none;
  }
  /* A taller invisible handle around the visible grip. */
  dialog.fresh .grip::before {
    content: '';
    position: absolute;
    inset: -14px -60px;
  }
  @media (min-width: 720px) {
    dialog.fresh .grip {
      display: none;
    }
  }
  /* Bold pass: the sheet rises out of a warm haze with a little overshoot,
     lit along its top edge, and its contents settle in one after another. */
  dialog.fresh::backdrop {
    background:
      radial-gradient(90% 50% at 50% 100%, color-mix(in srgb, var(--glow) 22%, transparent), transparent 70%),
      rgb(0 0 0 / 0.58);
    backdrop-filter: blur(10px) saturate(1.2);
    -webkit-backdrop-filter: blur(10px) saturate(1.2);
  }
  dialog.fresh .body {
    background:
      radial-gradient(70% 120px at 50% 0, color-mix(in srgb, var(--glow) 16%, transparent), transparent 100%),
      linear-gradient(180deg, var(--raised), color-mix(in srgb, var(--raised) 70%, var(--base)));
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--accent) 45%, transparent),
      0 -20px 60px -20px color-mix(in srgb, var(--glow) 35%, transparent),
      var(--elev-3);
    border-color: color-mix(in srgb, var(--accent) 22%, var(--line));
    animation: rise-bold 620ms cubic-bezier(0.2, 1.25, 0.35, 1) backwards;
  }
  dialog.fresh .body > :global(*:not(.grip)) {
    animation: settle-in 700ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
  }
  dialog.fresh .body > :global(*:nth-child(2)) { animation-delay: 80ms; }
  dialog.fresh .body > :global(*:nth-child(3)) { animation-delay: 130ms; }
  dialog.fresh .body > :global(*:nth-child(4)) { animation-delay: 180ms; }
  dialog.fresh .body > :global(*:nth-child(5)) { animation-delay: 230ms; }
  dialog.fresh .body > :global(*:nth-child(6)) { animation-delay: 280ms; }
  dialog.fresh .body > :global(*:nth-child(n + 7)) { animation-delay: 330ms; }
  dialog.fresh .grip {
    background: linear-gradient(90deg, color-mix(in srgb, var(--accent) 40%, transparent), var(--accent), color-mix(in srgb, var(--accent) 40%, transparent));
    box-shadow: 0 0 14px color-mix(in srgb, var(--glow) 70%, transparent);
  }
  @keyframes rise-bold {
    from {
      transform: translateY(70%) scale(0.96);
      opacity: 0;
      filter: blur(8px);
    }
  }
  @keyframes settle-in {
    from {
      opacity: 0;
      transform: translateY(18px);
      filter: blur(6px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    dialog.fresh .body,
    dialog.fresh .body > :global(*) {
      animation: none;
    }
  }
  @keyframes rise-sheet {
    from {
      transform: translateY(40%);
      opacity: 0;
    }
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
</style>
