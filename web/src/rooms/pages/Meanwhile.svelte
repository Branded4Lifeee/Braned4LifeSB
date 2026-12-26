<script lang="ts">
  import { host, t, tongue } from '../host';
  import all from '../content/meanwhile.json';
  import { year } from '../map';
  import Ref from '../parts/Ref.svelte';
  /** The places' names in Spanish; the file keeps them in English. */
  const DONDE: Record<string, string> = { Sudan: 'Sudán', Britain: 'Britania', Mexico: 'México', Persia: 'Persia', Tunisia: 'Túnez', Greece: 'Grecia', 'The Americas': 'Las Américas', Egypt: 'Egipto', Lebanon: 'Líbano', Italy: 'Italia', Africa: 'África', Ethiopia: 'Etiopía', Turkey: 'Turquía', Iraq: 'Irak', Peru: 'Perú', Babylon: 'Babilonia' };
  const place = (x: string) => (tongue() === 'es' ? DONDE[x] : undefined) ?? x;
  let i = $state(4);
  const m = $derived(all[i]);
</script>

<div class="sticky card pick">
  <span class="eyebrow">{t('About {year}', { year: year(m.y) })}</span>
  <input type="range" min="0" max={all.length - 1} bind:value={i} aria-label={t('Year')} aria-valuetext={year(m.y)} />
</div>
{#key i}
  <div lang={tongue()} class="now" class:calm={host.calm}>
    <h2 class="big">{m.t}</h2>
    <Ref at={m.ref} />
    <p class="eyebrow and">{t('Meanwhile')}</p>
    <div class="cards">
      {#each Object.entries(m.else) as [where, what], n (where)}<article class="card" style="--n:{n}"><h3>{place(where)}</h3><p>{what}</p></article>{/each}
    </div>
  </div>
{/key}
<div class="line even"><button class="btn soft" disabled={!i} onclick={() => i--}>{t('Earlier')}</button><button class="btn" disabled={i === all.length - 1} onclick={() => i++}>{t('Later')}</button></div>

<style>
  .pick { padding-bottom: 6px; }
  .big { font-size: clamp(2rem, 9vw, 3.2rem) !important; border: 0 !important; line-height: 1.05; margin-bottom: 0 !important; }
  .and { margin: var(--space-5) 0 0; }
  article { animation: up 520ms var(--ease-out) both; animation-delay: calc(var(--n) * 80ms); }
  .calm article { animation: none; }
  @keyframes up { from { opacity: 0; transform: translateY(22px); } }
</style>
