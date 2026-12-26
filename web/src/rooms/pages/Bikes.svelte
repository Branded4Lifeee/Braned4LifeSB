<script lang="ts">
  // A blessing day for bikes, from the welcome to the ride out.
  import { host, named, placeOf, t, tongue } from '../host';
  import { put } from '../host';
  import { keep } from '../keep.svelte';
  import give from '../content/giveout.json';
  import Paper from '../parts/Paper.svelte';
  import { GREY, type Block } from '../print/plain';
  type Step = { part: string; who: string; x?: string; ref?: string };
  const order = give.blessing as Step[];
  const parts = [...new Set(order.map((o) => o.part))].map((p) => ({ p, list: order.filter((o) => o.part === p) }));
  const flyer = keep<{ k?: string }>('flyer', {});
  async function words(r: string) { const p = placeOf(r)!; const to = Number(r.split('-')[1]); return (await host.verses(p.book, p.chapter)).filter((v) => v.n >= p.verse! && v.n <= to).map((v) => v.text).join(' '); }
  const span = (r: string) => named(r) + r.slice(r.indexOf('-'));
  async function sheets(): Promise<Block[]> {
    const out: Block[] = [{ k: 'h', t: 'Bless the bikes', size: 34 }, { k: 'p', t: 'An order of service. About twenty-five minutes, and longer with many bikes.', size: 14, ink: GREY }];
    for (const { p, list } of parts) {
      out.push({ k: 'space', h: 8 }, { k: 'h', t: p, size: 19 });
      for (const o of list) {
        if (o.who === '*') out.push({ k: 'p', t: `(${o.x})`, size: 12.5, ink: GREY });
        else out.push({ k: 'p', t: o.ref ? `${o.who}: ${span(o.ref)}` : `${o.who}:`, f: 'bold', size: 12, gap: 1 }, { k: 'p', t: o.x ?? (await words(o.ref!)), size: 15 });
      }
    }
    return out;
  }
  function make() { flyer.k = 'bikes'; put('flyer', { ...JSON.parse(JSON.stringify(flyer)), k: 'bikes' }); host.visit('giveout/flyer'); }
</script>

<div class="hero"><img src={host.art(58, true)} alt="" /><h2>{t('Bless the bikes')}</h2><p>{t('A full order of service. Any believer can lead it. Read the large words out loud, and do what the small ones say.')}</p></div>
<Paper name="Bless the bikes" label={t('Print the service')} blocks={sheets} />
<button class="btn soft wide top" onclick={make}>{t('Make the flyer')}</button>
<div lang={tongue()}>{#each parts as x (x.p)}<section><h2>{x.p}</h2>{#each x.list as o, i (i)}{#if o.who === '*'}<p class="do">{o.x}</p>{:else}<div class="say"><b>{o.who}</b>{#if o.ref}<p>{#await words(o.ref) then w}{w}{/await}</p><small>{span(o.ref)}</small>{:else}<p>{o.x}</p>{/if}</div>{/if}{/each}</section>{/each}</div>

<style>
  .top { margin-top: 10px; } section { margin-top: 28px; } .say { margin: 14px 0; } .say b { color: var(--accent); font-size: 0.95rem; } .say p { margin: 4px 0; font-family: var(--reading-font); font-size: clamp(1.3rem, 5vw, 1.6rem); line-height: 1.5; text-wrap: pretty; } .say small { color: var(--muted); }
  .do { margin: 12px 0; padding: 14px 16px; border-radius: 14px; background: var(--surface); border: 1px dashed var(--line); line-height: 1.5; }
</style>
