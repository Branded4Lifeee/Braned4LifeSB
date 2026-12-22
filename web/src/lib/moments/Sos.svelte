<script lang="ts">
  // Emergency verses: one button each for fear, anger, temptation and grief.
  import { t, msg } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { MOMENTS } from './moments';
  import HelpFirst from './HelpFirst.svelte';
  import Stage from './Stage.svelte';
  import Words from './Words.svelte';

  let { books, go, country = null }: { books: Book[]; go: (p: Place) => void; country?: string | null } = $props();
  const NAMES: Record<string, string> = { fear: msg('Fear'), anger: msg('Anger'), temptation: msg('Temptation'), grief: msg('Grief') };
  let id: string | null = $state(null);
  let n = $state(0);
  const now = $derived(MOMENTS.sos.find((s) => s.id === id));
</script>

<HelpFirst {country} />
<div class="four">
  {#each MOMENTS.sos as s (s.id)}
    <button class={s.id} onclick={() => ((id = s.id), (n = Math.floor(Math.random() * s.refs.length)))}>{t(NAMES[s.id])}</button>
  {/each}
</div>

{#if now}
  <Stage label={t(NAMES[now.id])} close={() => (id = null)}>
    <div class="mid">
      <p class="line" lang="en">{now.line}</p>
      {#key n}<div class="come"><Words ref={now.refs[n % now.refs.length]} {books} {go} big /></div>{/key}
      <p class="prayer" lang="en">{now.prayer}</p>
    </div>
    <div class="foot"><button class="pill main" onclick={() => n++}>{t('Another verse')}</button></div>
  </Stage>
{/if}

<style>
  .four { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); margin-top: var(--space-4); }
  .four button {
    min-height: 150px;
    padding: var(--space-4);
    border-radius: var(--radius-lg);
    border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line));
    background: radial-gradient(120% 90% at 50% 120%, color-mix(in srgb, var(--hue) 55%, transparent), transparent 70%), var(--surface);
    box-shadow: var(--elev-2);
    color: var(--text);
    font: 400 1.5rem var(--reading-font);
    cursor: pointer;
  }
  .fear { --hue: #3d6ea8; } .anger { --hue: #c4431f; } .temptation { --hue: #b3872c; } .grief { --hue: #6a5a92; }
  .mid { position: relative; flex: 1; display: flex; flex-direction: column; justify-content: safe center; gap: 18px; width: 100%; max-width: 640px; margin: 0 auto; padding: calc(64px + env(safe-area-inset-top, 0px)) 24px 16px; overflow-y: auto; }
  .line { margin: 0; color: var(--gold); font-size: 1.05rem; }
  .prayer { margin: 0; padding-top: 18px; border-top: 1px solid rgb(220 179 106 / 0.3); color: var(--soft); font: italic 1.12rem / 1.6 var(--reading-font); }
  .come { animation: come 700ms var(--ease-out) both; }
  @keyframes come { from { opacity: 0; transform: translateY(14px); } }
  .foot { position: relative; display: grid; place-items: center; padding: 12px 16px calc(28px + env(safe-area-inset-bottom, 0px)); }
  @media (prefers-reduced-motion: reduce) { .come { animation: none; } }
</style>
