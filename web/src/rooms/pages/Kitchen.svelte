<script lang="ts">
  import { host, t, tongue } from '../host';
  import kitchen from '../content/kitchen.json';
  import Ref from '../parts/Ref.svelte';
  let open = $state<number | null>(null);
  let ticked = $state<Record<string, boolean>>({});
  const r = $derived(open === null ? null : kitchen[open]);
  const share = () => r && host.share(`${r.t} (${r.time})\n\n${r.need.map((n) => `• ${n}`).join('\n')}\n\n${r.do.map((d, i) => `${i + 1}. ${d}`).join('\n')}`);
</script>

{#if r}
  <button class="btn soft" onclick={() => { open = null; ticked = {}; }}>{t('All the recipes')}</button>
  <div lang={tongue()}>
    <h2 class="nm">{r.t}</h2><p class="lead">{r.x}</p><p class="eyebrow">{r.time}</p>
    <div class="card"><Ref at={r.ref} /></div>
    <h2>{t('You need')}</h2>
    {#each r.need as n}<label class="tick"><input type="checkbox" bind:checked={ticked[n]} /><span class:off={ticked[n]}>{n}</span></label>{/each}
    <h2>{t('How to make it')}</h2>
    <ol>{#each r.do as d}<li><label class="tick"><input type="checkbox" bind:checked={ticked[d]} /><span class:off={ticked[d]}>{d}</span></label></li>{/each}</ol>
  </div>
  <button class="btn wide" onclick={share}>{t('Send the recipe')}</button>
{:else}
  <div class="hero"><img src={host.art(82, true)} alt="" /><h2>{t('Taste and see')}</h2><p>{t('Food the Bible names, made in an ordinary kitchen.')}</p></div>
  <div class="cards" lang={tongue()}>{#each kitchen as k, i}<button class="card" onclick={() => { open = i; scrollTo(0, 0); }}><strong>{k.t}</strong><span>{k.x}</span><span class="eyebrow">{k.time}</span></button>{/each}</div>
{/if}

<style>
  .nm { font-size: clamp(2rem, 9vw, 3rem) !important; border: 0 !important; margin-bottom: 0 !important; }
  .off { opacity: 0.45; text-decoration: line-through; }
  ol { list-style: none; margin: 0; padding: 0; }
  ol span { line-height: 1.55; }
</style>
