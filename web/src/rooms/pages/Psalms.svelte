<script lang="ts">
  // Psalms spoken over music that is made for each one (tool/sight/psalms.py).
  import { named, t } from '../host';
  import list from '../content/psalms.json';
  import Hear, { backdrop, type Heard } from '../parts/Hear.svelte';

  const all = list as Heard[];
  const ART: Record<string, number | string> = { 1: 'then-09593', 8: 58, 13: 84, 23: 'then-05406', 46: 'then-03691', 91: 'then-07246', 100: 'then-07485', 121: 'then-05571', 130: 35, 150: 57 };
  let open = $state.raw<Heard | null>(null);
  const minutes = (s: number) => t('{n} min', { n: Math.max(1, Math.round(s / 60)) });
</script>

<p class="lead">{t('Ten psalms spoken slowly over harp and strings, with the words in front of you. For the morning, the car, or the end of a hard day.')}</p>
<div class="wall">
  {#each all as p (p.id)}
    <button onclick={() => (open = p)}>
      {#await backdrop(ART[p.id], true) then src}{#if src}<img {src} alt="" loading="lazy" />{/if}{/await}
      <span><strong lang="en">{p.t}</strong>{named(p.ref).replace(/:1$/, "")} · {minutes(p.end)}</span>
    </button>
  {/each}
</div>
<p class="note">{t('King James Version. A computer voice, over music made by the app.')}</p>

{#if open}
  {@const it = open}
  <Hear {it} art={ART[it.id]} files={[{ name: `psalm-${it.id}.mp3`, label: '' }]} shut={() => (open = null)} next={() => (open = all[(all.indexOf(it) + 1) % all.length])} />
{/if}

<style>
  .wall { display: grid; gap: 12px; margin: var(--space-3) calc(-0.5 * var(--space-5)) var(--space-4); }
  .wall button { position: relative; min-height: 168px; padding: 0; border: 0; border-radius: 18px; overflow: hidden; background: #14100b; color: #f6ecd8; font: inherit; text-align: start; cursor: pointer; }
  .wall img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.72; }
  .wall span { position: absolute; inset: auto 0 0; padding: 72px 18px 16px; font-size: 0.92rem; color: #ddcfb6; background: linear-gradient(to top, rgb(6 5 4 / 0.95), transparent); }
  .wall strong { display: block; font-family: var(--reading-font); font-size: 1.55rem; font-weight: 600; line-height: 1.1; color: #f6ecd8; text-wrap: balance; }
  @media (min-width: 720px) { .wall { grid-template-columns: 1fr 1fr; margin-inline: 0; } }
</style>
