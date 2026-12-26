<script lang="ts">
  // The first four meetings of a Bible group, written out, and a leader's page.
  import { host, named, placeOf, t, tongue } from '../host';
  import give from '../content/giveout.json';
  import Paper from '../parts/Paper.svelte';
  import { GREY, type Block } from '../print/plain';
  let at = $state(0);
  const m = $derived(give.meetings[at]);
  const span = (r: string) => named(r) + r.slice(r.indexOf('-'));
  async function words(r: string) { const p = placeOf(r)!; const to = Number(r.split('-')[1]); return (await host.verses(p.book, p.chapter)).filter((v) => v.n >= p.verse! && v.n <= to); }
  async function sheets(): Promise<Block[]> {
    const out: Block[] = [{ k: 'h', t: 'Start a Bible group', size: 34 }, { k: 'p', t: 'Four meetings, and what the leader should know', size: 15, ink: GREY }, { k: 'space', h: 10 }];
    for (const l of give.leader) out.push({ k: 'h', t: l.t, size: 15 }, { k: 'p', t: l.x, size: 12 });
    for (const [i, x] of give.meetings.entries()) {
      out.push({ k: 'page' }, { k: 'p', t: `Meeting ${i + 1}`, size: 13, ink: GREY }, { k: 'h', t: x.t, size: 26 }, { k: 'h', t: 'To open', size: 14 }, { k: 'p', t: x.open, size: 13 }, { k: 'h', t: `Read ${span(x.ref)}`, size: 14 }, { k: 'p', t: x.x, size: 13, ink: GREY }, { k: 'p', t: (await words(x.ref)).map((v) => v.text).join(' '), size: 12.5 }, { k: 'h', t: 'Ask', size: 14 }, ...x.ask.map((q, n): Block => ({ k: 'p', t: `${n + 1}. ${q}`, size: 13 })), { k: 'h', t: 'This week', size: 14 }, { k: 'p', t: x.do, size: 13 }, { k: 'h', t: 'Pray', size: 14 }, { k: 'p', t: x.pray, size: 13 });
    }
    return out;
  }
</script>

<div class="hero"><img src={host.art(61, true)} alt="" /><h2>{t('Two people are enough to begin')}</h2><p>{t('Four meetings are written out for you. Read what is here, ask the questions, and keep to the hour.')}</p></div>
<div class="tabs" role="group" aria-label={t('Meetings')}>{#each give.meetings as _, i (i)}<button class="btn" class:soft={at !== i} aria-pressed={at === i} onclick={() => (at = i)} aria-label={t('Meeting {n}', { n: i + 1 })}>{i + 1}</button>{/each}</div>
<article lang={tongue()}>
  <h2>{m.t}</h2>
  <div class="card"><h3>{t('To open')}</h3><p>{m.open}</p></div>
  <div class="card"><h3>{t('Read it out loud')}</h3><p>{m.x}</p><details><summary>{span(m.ref)}</summary><p class="bible">{#await words(m.ref) then v}{#each v as x (x.n)}<sup>{x.n}</sup>{x.text} {/each}{/await}</p></details></div>
  <div class="card"><h3>{t('Ask')}</h3><ol>{#each m.ask as q (q)}<li>{q}</li>{/each}</ol></div>
  <div class="card"><h3>{t('This week')}</h3><p>{m.do}</p></div>
  <div class="card"><h3>{t('Pray')}</h3><p>{m.pray}</p></div>
</article>
<Paper name="Start a Bible group" label={t('Print all four meetings')} blocks={sheets} />
<h2>{t('For the leader')}</h2>
{#each give.leader as l (l.t)}<details class="card lead-page" lang={tongue()}><summary>{l.t}</summary><p>{l.x}</p></details>{/each}
<div class="line even"><button class="btn" onclick={() => host.visit('groups')}>{t('Make a group in the app')}</button><button class="btn soft" onclick={() => host.visit('giveout/flyer')}>{t('Make a flyer')}</button></div>

<style>
  .tabs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 16px 0; } .card { margin: 10px 0; } ol { margin: 6px 0; padding-left: 1.3em; } li { margin: 10px 0; font-size: 1.12rem; line-height: 1.45; } h3 { margin: 0 0 4px; }
  summary { min-height: 48px; display: flex; align-items: center; font-weight: 600; cursor: pointer; } .bible { font-family: var(--reading-font); font-size: 1.12rem; line-height: 1.6; } sup { font-size: 0.62em; margin-right: 0.25em; opacity: 0.75; } article p { font-size: 1.08rem; line-height: 1.5; }
</style>
