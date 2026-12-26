<script lang="ts">
  // Whole orders of service for a wedding, a funeral and a baptism.
  import { host, named, placeOf, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import give from '../content/parish.json';
  import Paper from '../parts/Paper.svelte';
  import { GREY, type Block } from '../print/plain';
  type Kind = 'wedding' | 'funeral' | 'baptism';
  interface Step { part: string; who: string; x?: string; refs?: string[] }
  const ART: Record<Kind, number> = { wedding: 78, funeral: 92, baptism: 68 };
  const NAMES: Record<Kind, () => string> = { wedding: () => t('Wedding'), funeral: () => t('Funeral'), baptism: () => t('Baptism') };
  const s = keep('services', { kind: 'wedding' as Kind, names: {} as Record<string, string>, read: {} as Record<string, string> });
  const two = $derived(s.kind === 'wedding');
  const order = $derived(give[s.kind] as Step[]);
  const parts = $derived([...new Set(order.map((o) => o.part))].map((p) => ({ p, list: order.filter((o) => o.part === p) })));
  const who = $derived((s.names[s.kind] ?? '').trim());
  const pair = $derived((s.names.second ?? '').trim());
  /** The names in place of [name]: in a wedding the first, then the second. */
  function fill(x: string) { let n = 0; return x.replace(/\[([Nn])ame\]/g, (m) => { const first = !(two && n++ % 2); return (first ? who : pair) || m; }); }
  const span = (r: string) => named(r) + (r.includes('-') ? r.slice(r.indexOf('-')) : '');
  const pick = (refs: string[]) => (refs.length > 1 ? s.read[s.kind] ?? refs[0] : refs[0]);
  async function words(r: string) { const p = placeOf(r)!; const to = Number(r.split('-')[1]) || p.verse!; return (await host.verses(p.book, p.chapter)).filter((v) => v.n >= p.verse! && v.n <= to).map((v) => v.text).join(' '); }
  async function sheets(): Promise<Block[]> {
    const out: Block[] = [{ k: 'h', t: s.kind[0].toUpperCase() + s.kind.slice(1), size: 34 }];
    if (who) out.push({ k: 'p', t: two && pair ? `${who} and ${pair}` : who, size: 18, ink: GREY });
    for (const { p, list } of parts) {
      out.push({ k: 'space', h: 8 }, { k: 'h', t: p, size: 18 });
      for (const o of list) {
        if (o.who === '*') out.push({ k: 'p', t: `(${o.x})`, size: 12.5, ink: GREY });
        else { const r = o.refs && pick(o.refs); out.push({ k: 'p', t: r ? `${o.who}: ${span(r)}` : `${o.who}:`, f: 'bold', size: 12, gap: 1 }, { k: 'p', t: r ? await words(r) : fill(o.x!), size: 15 }); }
      }
    }
    return out;
  }
</script>

<div class="three" role="group" aria-label={t('Which service?')}>{#each ['wedding', 'funeral', 'baptism'] as const as k (k)}<button class="btn" class:soft={s.kind !== k} aria-pressed={s.kind === k} onclick={() => (s.kind = k)}>{NAMES[k]()}</button>{/each}</div>
<div class="hero"><img src={host.art(ART[s.kind], true)} alt="" /><h2>{NAMES[s.kind]()}</h2></div>
<label>{two ? t('First name of one') : t('Name')}<input type="text" value={s.names[s.kind] ?? ''} oninput={(e) => (s.names = { ...s.names, [s.kind]: e.currentTarget.value })} maxlength="40" /></label>
{#if two}<label>{t('First name of the other')}<input type="text" value={s.names.second ?? ''} oninput={(e) => (s.names = { ...s.names, second: e.currentTarget.value })} maxlength="40" /></label>{/if}
<Paper name={s.kind} label={t('Print the service')} blocks={sheets} />
<div lang={tongue()}>{#each parts as x (x.p)}<section><h2>{x.p}</h2>{#each x.list as o, i (i)}
  {#if o.who === '*'}<p class="do">{o.x}</p>
  {:else}<div class="say"><b>{o.who}</b>
    {#if o.refs}{#if o.refs.length > 1}<div class="chips" role="group" aria-label={t('Choose a reading')}>{#each o.refs as r (r)}<button aria-pressed={pick(o.refs) === r} onclick={() => (s.read = { ...s.read, [s.kind]: r })}>{span(r)}</button>{/each}</div>{/if}<p>{#await words(pick(o.refs)) then w}{w}{/await}</p><small>{span(pick(o.refs))}</small>
    {:else}<p>{fill(o.x!)}</p>{/if}</div>{/if}{/each}</section>{/each}</div>

<style>
  .three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; } .three .btn { padding: 0 6px; }
  section { margin-top: 28px; } .say { margin: 14px 0; } .say b { color: var(--accent); font-size: 0.95rem; } .say p { margin: 4px 0; font-family: var(--reading-font); font-size: clamp(1.25rem, 4.8vw, 1.5rem); line-height: 1.52; text-wrap: pretty; } .say small { color: var(--muted); }
  .do { margin: 12px 0; padding: 14px 16px; border-radius: 14px; background: var(--surface); border: 1px dashed var(--line); line-height: 1.5; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; } .chips button { min-height: 44px; padding: 0 14px; border-radius: 12px; border: 1.5px solid var(--line); background: var(--surface); color: var(--text); font: 600 0.95rem var(--ui-font); cursor: pointer; } .chips [aria-pressed='true'] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 20%, var(--surface)); }
</style>
