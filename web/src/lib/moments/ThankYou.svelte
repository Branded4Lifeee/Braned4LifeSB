<script lang="ts">
  // The thank you jar: add one good thing, and shake the phone (or tap the jar)
  // to see an old one. A light in the jar for each.
  import { t, lang } from '../i18n/index.svelte';
  import { onMount } from 'svelte';
  import { saving } from '../user/status.svelte';
  import { thanks, addThanks, dropThanks, shake, type Thanks } from './thanks';

  let all: Thanks[] = $state([]);
  let text = $state('');
  let out: Thanks | null = $state(null);
  let shaking = $state(false);
  const when = (at: number) => new Date(at).toLocaleDateString(lang.code, { day: 'numeric', month: 'long', year: 'numeric' });
  // Lights gather from the bottom of the jar, up to sixty of them.
  const lights = $derived(all.slice(-60).map((x, i) => ({ id: x.at, x: 58 + ((i * 47) % 84) + (i % 3) * 3, y: 236 - Math.floor(i / 6) * 17 - ((i * 13) % 9), d: (i * 0.37) % 4 })));

  async function add(e: SubmitEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const words = text;
    text = '';
    all = await saving(addThanks(words));
    navigator.vibrate?.(12);
  }
  function pull() {
    if (!all.length || shaking) return;
    shaking = true;
    navigator.vibrate?.([20, 50, 20]);
    setTimeout(() => {
      out = shake(all, out?.at ?? null);
      shaking = false;
    }, 500);
  }

  onMount(() => {
    void thanks().then((x) => (all = x), () => {});
    let quiet = 0;
    const moved = (e: DeviceMotionEvent) => {
      const a = e.acceleration;
      if (!a || Date.now() < quiet) return;
      if (Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) > 14) {
        quiet = Date.now() + 1500;
        pull();
      }
    };
    addEventListener('devicemotion', moved);
    return () => removeEventListener('devicemotion', moved);
  });
</script>

<button class="jar" class:shaking onclick={pull} aria-label={t('Shake the jar')}>
  <svg viewBox="0 0 200 270" aria-hidden="true">
    <defs>
      <linearGradient id="glass" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2" /><stop offset=".25" stop-color="#fff" stop-opacity=".03" /><stop offset="1" stop-color="#fff" stop-opacity=".12" /></linearGradient>
      <radialGradient id="mote"><stop offset="0" stop-color="#fff3cf" /><stop offset=".35" stop-color="#ffc76b" stop-opacity=".9" /><stop offset="1" stop-color="#d9742a" stop-opacity="0" /></radialGradient>
    </defs>
    <path d="M62 34h76v18c22 8 32 24 32 46v132c0 18-12 28-30 28H60c-18 0-30-10-30-28V98c0-22 10-38 32-46z" fill="url(#glass)" stroke="currentColor" stroke-opacity=".5" stroke-width="2" />
    <rect x="56" y="14" width="88" height="22" rx="7" fill="var(--accent)" />
    {#each lights as l (l.id)}<circle cx={l.x} cy={l.y} r="12" fill="url(#mote)" style="animation-delay: -{l.d}s" />{/each}
  </svg>
  <span>{all.length ? t('{n} good things. Shake or tap to see one.', { n: all.length }) : t('The jar is empty. Add the first good thing.')}</span>
</button>

{#if out}
  {#key out.at}
    <figure class="note" aria-live="polite">
      <blockquote>{out.text}</blockquote>
      <figcaption>{when(out.at)} <button class="link" onclick={async () => { if (out) all = await saving(dropThanks(out.at)); out = null; }}>{t('Remove')}</button></figcaption>
    </figure>
  {/key}
{/if}

<form onsubmit={add}>
  <input class="search" bind:value={text} maxlength="300" placeholder={t('One good thing from today')} aria-label={t('One good thing from today')} />
  <button class="go" disabled={!text.trim()}>{t('Add')}</button>
</form>
<p class="quiet">{t('Kept on this device only.')}</p>

<style>
  .jar { display: grid; justify-items: center; gap: var(--space-3); width: 100%; padding: 0; border: 0; background: none; color: var(--text); font: inherit; cursor: pointer; }
  .jar svg { height: min(46vh, 340px); }
  .jar span { color: var(--muted); }
  circle { animation: glow 4s ease-in-out infinite; }
  @keyframes glow { 50% { opacity: 0.55; } }
  .shaking svg { animation: shake 500ms ease-in-out; }
  @keyframes shake { 20% { rotate: -9deg; } 40% { rotate: 8deg; } 60% { rotate: -6deg; } 80% { rotate: 4deg; } }
  .note { margin: var(--space-4) 0; padding: var(--space-5); border-radius: var(--radius-lg); background: #f4ead4; color: #2a1d10; box-shadow: var(--elev-2); animation: out 600ms var(--ease-out) both; }
  .note blockquote { margin: 0; font: 1.3rem / 1.5 var(--reading-font); overflow-wrap: anywhere; }
  .note figcaption { display: flex; justify-content: space-between; align-items: center; margin-top: var(--space-2); font-size: 0.88rem; }
  .note .link { min-height: 44px; color: #8a4a17; }
  @keyframes out { from { opacity: 0; transform: translateY(-40px) scale(0.8); } }
  form { display: flex; gap: var(--space-2); align-items: center; margin-top: var(--space-4); }
  form .search { flex: 1; min-width: 0; }
  .go { min-height: 50px; padding: 0 var(--space-5); border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; }
  .go:disabled { opacity: 0.5; }
  @media (prefers-reduced-motion: reduce) { circle, .shaking svg, .note { animation: none; } }
</style>
