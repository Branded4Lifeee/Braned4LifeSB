<script lang="ts">
  // Scenes to hear with headphones, everyone in their place around you (tool/sight/scenes.py).
  import { named, t } from '../host';
  import list from '../content/scenes3d.json';
  import Hear, { backdrop, type Heard } from '../parts/Hear.svelte';

  const all = list as Heard[];
  const ART: Record<string, number | string> = { sea: 'then-01737', jericho: 'then-07524', carmel: 'then-05941', furnace: 50, lions: 52, shepherds: 'painting-436571', storm: 64, garden: 'painting-436950', pentecost: 'painting-436835', prison: 96 };
  let open = $state.raw<Heard | null>(null);
  const minutes = (s: number) => t('{n} min', { n: Math.max(1, Math.round(s / 60)) });
</script>

<p class="lead">{t('Stand in the middle of it. With headphones on, the waves break beside you, the crowd is behind you and the angels are overhead.')}</p>
<div class="wall">
  {#each all as p (p.id)}
    <button onclick={() => (open = p)}>
      {#await backdrop(ART[p.id], true) then src}{#if src}<img {src} alt="" loading="lazy" />{/if}{/await}
      <span><strong lang="en">{p.t}</strong>{named(p.ref)} · {minutes(p.end)}</span>
    </button>
  {/each}
</div>
<p class="note">{t('Berean Standard Bible. Computer voices, and sounds made by the app.')}</p>

{#if open}
  {@const it = open}
  <Hear {it} art={ART[it.id]} files={[{ name: `scene-${it.id}-h.mp3`, label: t('Headphones') }, { name: `scene-${it.id}.mp3`, label: t('Speaker') }]} shut={() => (open = null)} next={() => (open = all[(all.indexOf(it) + 1) % all.length])} note={t('Put on headphones, and close your eyes.')} />
{/if}

<style>
  .wall { display: grid; gap: 12px; margin: var(--space-3) calc(-0.5 * var(--space-5)) var(--space-4); }
  .wall button { position: relative; min-height: 168px; padding: 0; border: 0; border-radius: 18px; overflow: hidden; background: #14100b; color: #f6ecd8; font: inherit; text-align: start; cursor: pointer; }
  .wall img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.72; }
  .wall span { position: absolute; inset: auto 0 0; padding: 72px 18px 16px; font-size: 0.92rem; color: #ddcfb6; background: linear-gradient(to top, rgb(6 5 4 / 0.95), transparent); }
  .wall strong { display: block; font-family: var(--reading-font); font-size: 1.55rem; font-weight: 600; line-height: 1.1; color: #f6ecd8; text-wrap: balance; }
  @media (min-width: 720px) { .wall { grid-template-columns: 1fr 1fr; margin-inline: 0; } }
</style>
