<script lang="ts">
  // Every fifty years the horn blew and the debts were gone (Leviticus 25).
  // Here: who owes you, line by line, each one torn up by hand.
  import { onDestroy } from 'svelte';
  import { host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import { shake } from '../aloud';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ all: { id: number; who: string; what: string }[]; torn: number; days: string[] }>('jubilee', { all: [], torn: 0, days: [] });
  let who = $state(''), what = $state(''), pull = $state(0), at = $state<number | null>(null), gone = $state<{ who: string; what: string } | null>(null);
  let from = 0, timer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(timer));
  const add = (e: Event) => { e.preventDefault(); if (!who.trim()) return; s.all = [...s.all, { id: Date.now(), who: who.trim(), what: what.trim() }]; who = what = ''; };
  function tear(id: number) {
    const l = s.all.find((x) => x.id === id);
    if (!l || gone) return;
    gone = { who: l.who, what: l.what }; pull = 0; at = null; shake([18, 40, 26]);
    s.all = s.all.filter((x) => x.id !== id); s.torn++; if (!s.days.includes(isoDay())) s.days = [...s.days, isoDay()].slice(-100);
    timer = setTimeout(() => (gone = null), host.calm ? 900 : 1700);
  }
  const down = (id: number, e: PointerEvent) => { if ((e.target as HTMLElement).closest('button')) return; from = e.clientX; at = id; pull = 0; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (at === null) return; pull = Math.min(1, Math.abs(e.clientX - from) / 170); };
  const up = () => { if (at !== null && pull > 0.72) tear(at); else { at = null; pull = 0; } };
</script>

<div class="hero"><img src={host.art(75, true)} alt="" /><h2>{t('Jubilee')}</h2><p>{t('Every fiftieth year the horn blew, the debts were gone, and people went home. Write down who owes you. Then tear it up.')}</p></div>
<form class="card" onsubmit={add}><label>{t('Who owes you?')}<input type="text" bind:value={who} maxlength="40" /></label><label>{t('What? Money, an apology, years')}<input type="text" bind:value={what} maxlength="120" placeholder={t('Two hundred dollars. A father.')} /></label><button class="btn wide" disabled={!who.trim()}>{t('Write it down')}</button></form>
{#if gone}<div class="torn" aria-hidden="true"><div class="half a"><strong>{gone.who}</strong><p>{gone.what}</p></div><div class="half b"><strong>{gone.who}</strong><p>{gone.what}</p></div></div><p class="free" role="status">{t('They owe you nothing.')}</p>{/if}
{#each s.all as l (l.id)}<!-- svelte-ignore a11y_no_static_element_interactions --><div class="note-of" style="--p:{at === l.id ? pull : 0}" onpointerdown={(e) => down(l.id, e)} onpointermove={move} onpointerup={up} onpointercancel={() => { at = null; pull = 0; }}><strong>{l.who}</strong><p>{l.what}</p><i></i><button onclick={() => tear(l.id)}>{t('Tear it up')}</button></div>{/each}
{#if s.all.length}<p class="mid note">{t('Pull a paper sideways until it gives, or press the words on it.')}</p>{/if}
{#if s.torn}<p class="mid count">{s.torn === 1 ? t('One debt torn up') : t('{n} debts torn up', { n: s.torn })}</p>{/if}
<Ref at="LEV 25:10" big /><Ref at="MAT 6:12" />
<h2>{t('What tearing it up means')}</h2>
<ul><li>{t('It does not say that it was all right. A debt you forgive was a real debt.')}</li><li>{t('It does not mean going back. You can forgive someone and never be alone in a room with them again.')}</li><li>{t('It does not cancel what the law says. If someone hurt you or a child, tell the police or a person you trust.')}</li><li>{t('It may come back tomorrow. Then write it down and tear it up again. Jesus said seventy times seven.')}</li></ul>
<HelpFirst country={host.country} />
<button class="btn soft wide" onclick={() => host.visit('sober/letters')}>{t('Write a letter you may never send')}</button>
<p class="note">{t('When a paper is torn, the name is erased from this device. Only the number of them is kept.')}</p>

<style>
  .note-of, .half { position: relative; margin: 14px 0; padding: 22px 20px 16px; border-radius: 3px; background: #efe3c9; color: #2a2018; box-shadow: var(--elev-1); touch-action: pan-y; user-select: none; cursor: grab; transform: rotate(calc(var(--p, 0) * 2deg)) translateX(calc(var(--p, 0) * 14px)); } .note-of strong, .half strong { font: 600 1.5rem var(--reading-font); } .note-of p, .half p { margin: 4px 0 10px; font: 1.12rem/1.4 var(--reading-font); min-height: 1.4em; }
  .note-of i { position: absolute; top: 0; left: 50%; width: 9px; height: calc(var(--p) * 100%); background: var(--base); clip-path: polygon(0 0, 100% 0, 60% 30%, 90% 55%, 45% 78%, 60% 100%, 20% 74%, 40% 48%, 5% 25%); }
  .note-of button { min-height: 44px; padding: 0 16px; border: 1px solid #a3201a; border-radius: 999px; background: none; color: #8f1a15; font: 600 1rem var(--ui-font); cursor: pointer; }
  .torn { position: relative; height: 140px; } .half { position: absolute; inset: 0; margin: 0; overflow: hidden; } .a { clip-path: polygon(0 0, 52% 0, 48% 20%, 53% 42%, 47% 63%, 52% 82%, 49% 100%, 0 100%); animation: a 1600ms var(--ease-out) both; } .b { clip-path: polygon(52% 0, 100% 0, 100% 100%, 49% 100%, 52% 82%, 47% 63%, 53% 42%, 48% 20%); animation: b 1600ms var(--ease-out) both; }
  @keyframes a { to { transform: translate(-34%, 180px) rotate(-26deg); opacity: 0; } } @keyframes b { to { transform: translate(34%, 200px) rotate(22deg); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .a, .b { animation: fade 700ms both; } } @keyframes fade { to { opacity: 0; } }
  .free { text-align: center; font: 600 1.5rem var(--reading-font); color: var(--accent); } .mid { text-align: center; } .count { font: 600 1.25rem var(--reading-font); } ul { padding-left: 20px; line-height: 1.6; } li { margin: 8px 0; }
</style>
