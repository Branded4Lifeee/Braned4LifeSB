<script lang="ts">
  import { host, t, tongue } from '../host';
  import found from '../content/found.json';
  import Ref from '../parts/Ref.svelte';
  const NAMES: Record<string, string> = { sure: t('Certain'), likely: t('Likely'), debated: t('Debated') };
  const COLOR: Record<string, string> = { sure: '#5fae7a', likely: '#d9a441', debated: '#c9603f' };
  let kind = $state('all');
  let open = $state<string | null>(null);
  const list = $derived(found.filter((f) => kind === 'all' || f.sure === kind));
</script>

<div class="hero"><img src={host.art(45)} alt="" /><h2>{t('Stones that remember')}</h2><p>{t('Marked by how sure scholars are, including the ones that may be wrong.')}</p></div>
<div class="seg"><button aria-pressed={kind === 'all'} onclick={() => (kind = 'all')}>{t('Everything')}</button>{#each Object.keys(NAMES) as k}<button aria-pressed={kind === k} onclick={() => (kind = k)}>{NAMES[k]} ({found.filter((f) => f.sure === k).length})</button>{/each}</div>
<div class="cards" lang={tongue()}>
  {#each list as f (f.t)}
    <article class="card" style="--c:{COLOR[f.sure]}">
      <span class="mark">{NAMES[f.sure]}</span>
      <h3>{f.t}</h3>
      <span class="note">{t('Found')}: {f.when}</span>
      <p>{f.x}</p>
      {#if open === f.t}<p><b>{t('Why it matters')}.</b> {f.why}</p><p class="note">{t('Now in')}: {f.now}</p><Ref at={f.ref} />
      {:else}<button class="btn soft" onclick={() => (open = f.t)}>{t('Why it matters')}</button>{/if}
    </article>
  {/each}
</div>

<style>
  article { border-left: 4px solid var(--c) !important; }
  .mark { justify-self: start; padding: 3px 12px; border-radius: 99px; font-size: 0.8rem; font-weight: 700; color: #fff; background: color-mix(in srgb, var(--c) 66%, #000); }
  .btn { justify-self: start; margin-top: 8px; }
</style>
