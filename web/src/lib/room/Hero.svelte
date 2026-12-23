<script lang="ts">
  // The big picture at the top, with the look's scenery and drifting lights.
  import type { Snippet } from 'svelte';
  import { picture } from './rows';
  import { SCENERY, AIR, drift } from './scenery';
  import { calm } from '../motion';

  let { pic, title, under, look, children, corner }: { pic: string; title: string; under: string; look: string; children?: Snippet; corner?: Snippet } = $props();
  let canvas: HTMLCanvasElement | undefined = $state();
  const deco = $derived(SCENERY[look] ?? '');
  const air = $derived(AIR[look]);
  $effect(() => {
    if (canvas && air && !calm()) return drift(canvas, air);
  });
</script>

<header class="rm-hero">
  <img class:bw={pic[0] !== 'p'} src={picture(pic, true)} alt="" fetchpriority="high" decoding="async" />
  <div class="rm-deco" aria-hidden="true">{@html deco}</div>
  {#if air}{#key look}<canvas class="rm-air" bind:this={canvas} aria-hidden="true"></canvas>{/key}{/if}
  {#if corner}<div class="rm-corner">{@render corner()}</div>{/if}
  <div class="rm-words">
    <h1>{title}</h1>
    <p>{under}</p>
    {#if children}<div class="rm-acts">{@render children()}</div>{/if}
  </div>
</header>
