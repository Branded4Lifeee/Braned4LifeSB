<script lang="ts">
  // One morning or one evening round a table: a talk, questions and a prayer.
  import { untrack } from 'svelte';
  import { host, named, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import m from '../content/mentor.json';
  import { passage } from '../passage';
  import { GREY, type Block } from '../print/plain';
  import Paper from './Paper.svelte';
  import Reading from './Reading.svelte';
  let { who, art, head, under, list }: { who: 'men' | 'women'; art: number; head: string; under: string; list: string[] } = $props();
  const s = keep<{ got: string[] }>(untrack(() => `table.${who}`), { got: [] });
  const all = $derived(m[who]);
  let at = $state(0), on = $state(false), step = $state(0);
  const k = $derived(all[at]);
  // Run it from one phone: one thing at a time, large.
  const steps = $derived([[t('To open'), k.open], ...k.talk.map((x) => [t('The talk'), x]), ...k.ask.map((x) => [t('Ask'), x]), [t('Pray'), k.pray]]);
  const span = (r: string) => named(r) + (/(-\d+)$/.exec(r)?.[1] ?? '');
  async function sheet(): Promise<Block[]> { return [{ k: 'h', t: k.t, size: 30 }, { k: 'p', t: span(k.ref), size: 14, ink: GREY }, { k: 'h', t: t('To open'), size: 14 }, { k: 'p', t: k.open, size: 13 }, { k: 'p', t: await passage(k.ref, 30), size: 12 }, { k: 'h', t: t('The talk'), size: 14 }, ...k.talk.map((x): Block => ({ k: 'p', t: x, size: 13 })), { k: 'h', t: t('Ask'), size: 14 }, ...k.ask.map((x, i): Block => ({ k: 'p', t: `${i + 1}. ${x}`, size: 13 })), { k: 'h', t: t('Pray'), size: 14 }, { k: 'p', t: k.pray, size: 13 }, { k: 'space', h: 10 }, { k: 'h', t: t('Before they come'), size: 14 }, ...list.map((x): Block => ({ k: 'p', t: `□ ${x}`, size: 12 }))]; }
  const flip = (x: string) => (s.got = s.got.includes(x) ? s.got.filter((y) => y !== x) : [...s.got, x]);
</script>

<div class="hero"><img src={host.art(art, true)} alt="" /><h2>{head}</h2><p>{under}</p></div>
<div class="cards two">{#each all as x, i (x.t)}<button class="card" class:on={at === i} aria-pressed={at === i} onclick={() => (at = i)}><strong>{x.t}</strong><span>{span(x.ref)}</span></button>{/each}</div>
<article lang={tongue()}>
  <p class="lead">{k.open}</p><Reading at={k.ref} />
  <h3>{t('The talk')}</h3>{#each k.talk as x (x)}<p class="say">{x}</p>{/each}
  <h3>{t('Ask')}</h3><ol>{#each k.ask as q (q)}<li>{q}</li>{/each}</ol>
  <div class="card"><h3>{t('Pray')}</h3><p>{k.pray}</p></div>
</article>
<button class="btn wide" onclick={() => { on = true; step = 0; host.awake(true); }}>{t('Lead it from this phone')}</button>
<div class="gap"><Paper soft name={k.t} label={t('Print it on one page')} blocks={sheet} /></div>
<h2>{t('Before they come')}</h2>
{#each list as x (x)}<label class="tick"><input type="checkbox" checked={s.got.includes(x)} onchange={() => flip(x)} />{x}</label>{/each}
{#if s.got.length}<button class="btn soft" onclick={() => (s.got = [])}>{t('Clear the ticks')}</button>{/if}
<button class="btn soft wide gap" onclick={() => host.visit('giveout/flyer')}>{t('Make a flyer')}</button>

{#if on}
  <div class="full leading" role="dialog" aria-modal="true" aria-label={k.t} lang={tongue()}><button class="shut" aria-label={t('Close')} onclick={() => { on = false; host.awake(false); }}>✕</button>
    <span>{steps[step][0]} · {step + 1} / {steps.length}</span><p>{steps[step][1]}</p>
    <div class="two"><button class="btn soft" disabled={!step} onclick={() => step--}>{t('Back')}</button><button class="btn" onclick={() => { if (step + 1 < steps.length) step++; else { on = false; host.awake(false); } }}>{step + 1 < steps.length ? t('Next') : t('Amen')}</button></div></div>
{/if}

<style>
  .on { border-color: var(--accent); } .say { font: 1.2rem/1.5 var(--reading-font); } ol { padding-inline-start: 1.3em; } li { margin: 12px 0; font-size: 1.12rem; line-height: 1.45; } .gap { margin-top: 10px; }
  .full.leading { grid-template-rows: auto 1fr auto; gap: 18px; padding: max(26px, env(safe-area-inset-top)) 24px max(24px, env(safe-area-inset-bottom)); } .full span { color: #f0bf62; font-weight: 600; } .full p { align-self: center; margin: 0; font: 600 clamp(1.7rem, 7.5vw, 3.4rem)/1.3 var(--reading-font); } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
</style>
