<script lang="ts">
  // Then and now: old photographs of the places, and the map beneath them
  // (notes/SIGHT.md). The pictures are made by tool/sight/photos.py.
  import { host, named, t, tongue } from '../host';
  import photos from '../content/then.json';
  import { LANDMARKS } from '../../lib/visual/map';
  import { around, LAND, project } from '../map';
  import Map from '../parts/Map.svelte';
  import Pic from '../parts/Pic.svelte';
  import Ref from '../parts/Ref.svelte';

  type Photo = Omit<(typeof photos)[number], 'at'> & { at: number[] | null };
  const all = photos as Photo[];
  let place = $state('');
  let open = $state<number | null>(null);
  let line = $state(74);

  // One dot for a place, however many photographs there are of it.
  const dots = [...new Set(all.filter((p) => p.at).map((p) => p.place))].map((name) => {
    const [lat, lon] = all.find((p) => p.place === name && p.at)!.at!;
    const [x, y] = project(lat, lon);
    return { name, x, y };
  });
  const land = around(dots.filter((d) => !['Ur', 'Babylon', 'Nineveh', 'Antioch'].includes(d.name)).map((d) => [d.x, d.y] as [number, number]), 2.4, 1.1);
  const view = $derived.by(() => {
    const d = dots.find((x) => x.name === place);
    return d ? { x: d.x, y: d.y, span: 1.7 } : land;
  });
  const shown = $derived(place ? all.filter((p) => p.place === place) : all);
  const now = $derived(open === null ? null : all[open]);

  const years = (p: Photo) => (p.from === p.to ? `${p.from}` : t(p.about ? 'about {from} to {to}' : '{from} to {to}', { from: p.from, to: p.to }));
  /** The map under a photograph: the same shape, with the place in the middle of it. */
  const under = $derived.by(() => {
    if (!now?.at) return null;
    const [x, y] = project(now.at[0], now.at[1]);
    const w = 1.5;
    const h = (w * now.size[1]) / now.size[0];
    const box = { x: x - w * 0.62, y: y - h / 2, w, h };
    const others = [...dots, ...LANDMARKS.map(([name, lat, lon]) => ({ name, x: project(lat, lon)[0], y: project(lat, lon)[1] }))];
    const names: typeof others = [];
    for (const o of others) {
      if (o.name === now.place || o.x < box.x + 0.02 || o.x > box.x + w * 0.9 || o.y < box.y + 0.05 || o.y > box.y + h - 0.05) continue;
      if (Math.abs(o.y - y) < 0.075 && Math.abs(o.x - x) < 0.5) continue;
      if (names.some((n) => Math.abs(n.y - o.y) < 0.07 && Math.abs(n.x - o.x) < 0.42)) continue;
      names.push(o);
    }
    return { x, y, names, box: `${box.x} ${box.y} ${w} ${h}` };
  });
  function show(p: Photo) {
    line = p.at ? 74 : 100;
    open = all.indexOf(p);
    scrollTo({ top: 0 });
  }
  const step = (by: number) => show(all[(open! + by + all.length) % all.length]);
</script>

{#if now && under !== undefined}
  {#key now.id}
    <figure class="stage" style="--at:{line}%; aspect-ratio:{now.size[0]}/{now.size[1]}">
      <Pic name="then-{now.id}.webp" alt={now.t} size={now.size} />
      {#if under}
        <svg viewBox={under.box} preserveAspectRatio="none" role="img" aria-label={t('Map of {place}', { place: now.place })}>
          <defs><radialGradient id="paper"><stop offset="0" stop-color="#f1e3c2" /><stop offset="1" stop-color="#d9c293" /></radialGradient></defs>
          <rect x={under.x - 3} y={under.y - 3} width="6" height="6" fill="url(#paper)" />
          <path class="river" d={LAND.river} /><path class="lake" d={LAND.lake} /><path class="coast" d={LAND.coast} />
          {#each under.names as n}<circle cx={n.x} cy={n.y} r="0.011" /><text x={n.x + 0.026} y={n.y + 0.014}>{n.name}</text>{/each}
          <circle class="ring" cx={under.x} cy={under.y} r="0.04" /><circle class="here" cx={under.x} cy={under.y} r="0.02" />
          <text class="this" x={under.x} y={under.y - 0.062}>{now.place}</text>
        </svg>
        <i aria-hidden="true"></i>
        <input type="range" min="0" max="100" step="0.5" bind:value={line} aria-label={t('Slide between the photograph and the map')} />
      {/if}
    </figure>
    <article>
      <span class="eyebrow">{now.place} · {years(now)}</span>
      <h2>{now.t}</h2>
      <p class="lead" lang={tongue()}>{now.x}</p>
      <Ref at={now.ref} />
      <div class="line even"><button class="btn soft" onclick={() => step(-1)}>{t('Previous')}</button><button class="btn" onclick={() => step(1)}>{t('Next')}</button></div>
      <button class="btn soft wide" onclick={() => (open = null)}>{t('All the photographs')}</button>
      <p class="note">{t('Photograph: Library of Congress, Matson collection, number {id}. No known restrictions.', { id: now.id })}</p>
    </article>
  {/key}
{:else}
  <p class="lead">{t('Photographed about a hundred years ago, before roads and cities changed the land. Drag the line across a picture to find the place on the map.')}</p>
  <Map {view} label={t('Map of the places in the photographs')}>
    {#snippet children(span)}
      {#each dots as d}
        <g class="dot" class:on={d.name === place} role="button" tabindex="0" aria-label={d.name} onclick={() => (place = place === d.name ? '' : d.name)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), (place = place === d.name ? '' : d.name))}>
          <circle cx={d.x} cy={d.y} r={span / 26} fill="transparent" /><circle cx={d.x} cy={d.y} r={span / (d.name === place ? 62 : 105)} />
          {#if d.name === place || ['Jerusalem', 'Sea of Galilee', 'Joppa', 'Damascus', 'Mount Sinai', 'Giza'].includes(d.name)}<text x={d.x + span / 50} y={d.y + span / 90} font-size={span / (d.name === place ? 22 : 32)} stroke-width={span / 130}>{d.name}</text>{/if}
        </g>
      {/each}
    {/snippet}
  </Map>
  {#if place}<div class="line"><h3>{place}</h3><button class="btn soft" onclick={() => (place = '')}>{t('Every place')}</button></div>{/if}
  <div class="wall">
    {#each shown as p (p.id)}
      <button onclick={() => show(p)}><Pic name="then-{p.id}-s.webp" alt="" size={p.size} /><span><strong lang={tongue()}>{p.t}</strong>{named(p.ref)}</span></button>
    {/each}
  </div>
{/if}

<style>
  .stage { position: relative; margin: 0 calc(-1 * var(--space-5)) var(--space-4); overflow: hidden; background: #1b1610; }
  .stage svg { position: absolute; inset: 0; width: 100%; height: 100%; clip-path: inset(0 0 0 var(--at)); }
  .stage .lake { fill: #7fa9b3; stroke: #3d626c; stroke-width: 0.004; }
  .stage .river { fill: none; stroke: #6f9aa5; stroke-width: 0.008; }
  .stage .coast { fill: none; stroke: #3d626c; stroke-width: 0.012; }
  .stage text { font-family: var(--reading-font); font-size: 0.056px; fill: #4a3618; }
  .stage circle { fill: #5d4524; }
  .stage .this { font-size: 0.084px; font-weight: 600; fill: #7c2511; text-anchor: middle; }
  .stage .here { fill: #a3341a; }
  .stage .ring { fill: none; stroke: #a3341a; stroke-width: 0.006; }
  .stage i { position: absolute; top: 0; bottom: 0; left: var(--at); width: 3px; margin-left: -1.5px; background: #f0c26a; box-shadow: 0 0 18px rgb(0 0 0 / 0.6); }
  .stage i::after { content: '‹ ›'; position: absolute; top: 50%; left: 50%; width: 46px; height: 46px; margin: -23px; border-radius: 50%; background: #f0c26a; color: #241806; font: 700 1.1rem/44px var(--ui-font); text-align: center; letter-spacing: 1px; }
  .stage input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; touch-action: pan-y; }
  .stage:focus-within i::after { outline: 3px solid #fff; }
  :global(.pg.rm) article h2 { display: block; font-family: var(--reading-font); animation: none; font-size: clamp(1.8rem, 7.6vw, 2.6rem); line-height: 1.06; margin: 6px 0 var(--space-3); padding: 0; border: 0; text-transform: none; letter-spacing: -0.01em; color: var(--text); text-wrap: balance; }
  :global(.pg.rm) article h2::before { content: none; }
  .dot { cursor: pointer; outline: none; }
  .dot circle:last-of-type { fill: #f0c26a; }
  .dot:focus-visible circle:last-of-type { stroke: #fff; stroke-width: 0.03; }
  .wall { columns: 2; column-gap: 10px; margin: var(--space-4) calc(-0.5 * var(--space-5)) 0; }
  .wall button { position: relative; display: block; width: 100%; padding: 0; margin: 0 0 10px; border: 0; border-radius: 14px; overflow: hidden; background: #1b1610; color: #f6ecd8; font: inherit; text-align: start; cursor: pointer; break-inside: avoid; }
  .wall span { position: absolute; inset: auto 0 0; padding: 44px 12px 10px; font-size: 0.82rem; color: #ddcfb6; background: linear-gradient(to top, rgb(8 6 4 / 0.92), transparent); }
  .wall strong { display: block; font-family: var(--reading-font); font-size: 1.05rem; font-weight: 600; line-height: 1.15; color: #f6ecd8; }
  @media (min-width: 720px) { .wall { columns: 3; margin-inline: 0; } .stage { margin-inline: 0; border-radius: 22px; } }
</style>
