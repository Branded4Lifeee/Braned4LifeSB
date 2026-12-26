<script lang="ts">
  import { host, t, tongue } from '../host';
  import kings from '../content/kings.json';
  import Ref from '../parts/Ref.svelte';
  let who = $state('all');
  let sort = $state('time');
  let open = $state<string | null>(null);
  const reign = (k: (typeof kings)[number]) => k.b - k.a;
  const list = $derived([...kings].filter((k) => who === 'all' || k.k === who || (who === 'good' && k.good > 0)).sort((a, b) => (sort === 'time' ? a.a - b.a : reign(b) - reign(a))));
  const most = Math.max(...kings.map(reign));
  const HOUSE: Record<string, string> = { one: t('All Israel'), judah: t('Judah'), israel: t('Israel') };
  const color = (g: number) => (g > 0 ? '#5fae7a' : g < 0 ? '#c9603f' : '#d9a441');
</script>

<div class="hero"><img src={host.art(36, true)} alt="" /><h2>{t('{all} rulers. {n} did right.', { all: kings.length, n: kings.filter((k) => k.good > 0).length })}</h2></div>
<div class="seg">{#each [['all', t('Everyone')], ['one', t('All Israel')], ['judah', t('Judah')], ['israel', t('Israel')], ['good', t('The good ones')]] as [k, n]}<button aria-pressed={who === k} onclick={() => (who = k)}>{n}</button>{/each}</div>
<div class="seg"><button aria-pressed={sort === 'time'} onclick={() => (sort = 'time')}>{t('In order of time')}</button><button aria-pressed={sort === 'long'} onclick={() => (sort = 'long')}>{t('Longest reign first')}</button></div>
<ol lang={tongue()}>
  {#each list as k, i (k.n + k.a)}
    <li class:open={open === k.n + k.a}>
      <button onclick={() => (open = open === k.n + k.a ? null : k.n + k.a)} aria-expanded={open === k.n + k.a}>
        <span class="no">{i + 1}</span>
        <span class="who"><strong>{k.n}</strong><small>{HOUSE[k.k]} · {k.part ?? t('{n} years', { n: Math.max(1, reign(k)) })}</small></span>
        <span class="verdict" style="color:{color(k.good)}">{k.good > 0 ? '▲' : k.good < 0 ? '▼' : '◆'} {k.v}</span>
        <i style="width:{Math.max(1.5, (reign(k) / most) * 100)}%;background:{color(k.good)}"></i>
      </button>
      {#if open === k.n + k.a}<div class="in"><p class="note">{-k.a} – {-k.b} BC</p>{#if k.p}<p>{t('The prophet in his day')}: <b>{k.p}</b></p>{/if}<Ref at={k.ref} /></div>{/if}
    </li>
  {/each}
</ol>
<p class="note">{t('The verdict is the one the Bible gives. Dates are the usual scholarly ones, and some reigns overlap.')}</p>

<style>
  ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  li { border-radius: 16px; background: var(--surface); border: 1px solid color-mix(in srgb, var(--accent) 12%, var(--line)); overflow: hidden; }
  li > button { position: relative; display: grid; grid-template-columns: 34px 1fr auto; gap: 8px; align-items: center; width: 100%; min-height: 66px; padding: 10px 14px 14px; border: 0; background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; }
  .no { font-family: var(--reading-font); font-size: 1.1rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  strong { display: block; font-family: var(--reading-font); font-size: 1.18rem; line-height: 1.2; }
  small { color: var(--muted); }
  .verdict { font-size: 0.86rem; font-weight: 600; text-align: end; max-width: 9.5em; }
  i { position: absolute; left: 0; bottom: 0; height: 4px; border-radius: 0 4px 4px 0; animation: grow 700ms var(--ease-out) both; }
  @keyframes grow { from { transform: scaleX(0); transform-origin: left; } }
  .in { padding: 0 16px 8px 56px; }
  .in p { margin: 0 0 6px; }
</style>
