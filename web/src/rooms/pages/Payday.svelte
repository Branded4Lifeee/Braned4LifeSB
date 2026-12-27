<script lang="ts">
  // The day the money comes: what happens to it first, and who is there. And
  // a weekly limit for cash, with a word when it is nearly reached.
  import { host, isoDay, daysTo, t } from '../host';
  import { keep } from '../keep.svelte';
  import { sober } from '../sober';
  import Reach from '../parts/Reach.svelte';
  import Ref from '../parts/Ref.svelte';
  const s = sober();
  const m = keep<{ every: number; next: string; who: string; steps: { t: string; on: boolean }[]; limit: number; tell: boolean; spent: { at: number; n: number; what: string }[] }>('payday', { every: 14, next: '', who: '', steps: [], limit: 0, tell: true, spent: [] });
  const FIRST = $derived([t('Meet them before the money lands'), t('Rent and food are paid first'), t('Give the first part away'), t('Hand the rest to someone safe, or put it where it takes a day to get'), t('Leave the card at home'), t('Go to a meeting that evening')]);
  if (!m.steps.length) m.steps = FIRST.map((x) => ({ t: x, on: false }));
  const add = (iso: string, days: number) => { const d = new Date(`${iso}T12:00`); if (days === 30) d.setMonth(d.getMonth() + 1); else d.setDate(d.getDate() + days); return isoDay(d); };
  // A payday that has gone by gives way to the next one, two days later.
  $effect(() => { if (m.next && daysTo(m.next, isoDay()) > 2) { let n = m.next; while (n < isoDay()) n = add(n, m.every); m.next = n; m.steps = m.steps.map((x) => ({ ...x, on: false })); void remind(); } });
  const left = $derived(m.next ? daysTo(isoDay(), m.next) : null);
  let more = $state(''), said = $state(''), cash = $state<number | null>(null), what = $state('');
  async function remind() {
    const at = new Date(`${m.next}T08:00`);
    const on = m.tell && !!m.next && +at > Date.now();
    const ok = await host.remind('payday', on ? +at : 0, on ? t('Today has a plan') : '', on ? t('Open it before anything else.') : '', m.every === 30 ? 0 : m.every);
    if (on && !ok) { m.tell = false; said = t('Reminders are not allowed on this device.'); }
  }
  // The week begins on Monday.
  const monday = $derived.by(() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return +d; });
  const week = $derived(m.spent.filter((x) => x.at >= monday));
  const used = $derived(week.reduce((n, x) => n + x.n, 0));
  const share = $derived(m.limit ? used / m.limit : 0);
  const money = (n: number) => n.toLocaleString([], { maximumFractionDigits: 2 });
  function spend(e: Event) { e.preventDefault(); if (!cash || cash <= 0) return; m.spent = [...m.spent.filter((x) => x.at > Date.now() - 90 * 864e5), { at: Date.now(), n: cash, what: what.trim() }]; cash = null; what = ''; }
</script>

<div class="hero"><img src={host.art(82, true)} alt="" /><h2>{left === 0 ? t('It is payday') : left === 1 ? t('Payday is tomorrow') : left && left > 0 ? t('Payday in {n} days', { n: left }) : t('Money in your pocket is a hard day')}</h2><p>{t('Decide what happens to it before it gets here.')}</p></div>
<div class="card two">
  <label>{t('Next payday')}<input type="date" bind:value={m.next} min={isoDay()} onchange={remind} /></label>
  <label>{t('It comes')}<select bind:value={m.every} onchange={remind}><option value={7}>{t('Every week')}</option><option value={14}>{t('Every two weeks')}</option><option value={30}>{t('Every month')}</option></select></label>
</div>
<label>{t('Who is with you that day')}<input type="text" bind:value={m.who} maxlength="60" placeholder={s.name} /></label>
<label class="tick"><input type="checkbox" bind:checked={m.tell} onchange={remind} />{t('Remind me at eight that morning')}</label>
{#if said}<p class="note" role="status">{said}</p>{/if}
<h2>{t('That day, in this order')}</h2>
<ol>{#each m.steps as x, i (i)}<li class:on={x.on}><label class="tick"><input type="checkbox" bind:checked={x.on} />{x.t}</label><button class="link" aria-label={t('Delete')} onclick={() => (m.steps = m.steps.filter((_, j) => j !== i))}>✕</button></li>{/each}</ol>
<form class="line" onsubmit={(e) => { e.preventDefault(); if (more.trim()) m.steps = [...m.steps, { t: more.trim(), on: false }]; more = ''; }}><input type="text" bind:value={more} maxlength="90" placeholder={t('Something else')} aria-label={t('Something else')} /><button class="btn soft">{t('Add')}</button></form>
{#if left === 0}<Reach {s} />{/if}
<Ref at="PRO 27:12" />

<h2>{t('Cash this week')}</h2>
<p>{t('Set how much cash you will carry in a week. Write down what you spend, and it tells you when you are close.')}</p>
<label>{t('My limit for a week')}<input type="number" inputmode="decimal" min="0" bind:value={m.limit} /></label>
{#if m.limit > 0}
  <div class="tank" class:near={share >= 0.8} style="--p:{Math.min(1, share)}"><i></i><strong>{money(used)} / {money(m.limit)}</strong></div>
  {#if share >= 1}<div class="card stop"><h3>{t('That is the limit you set')}</h3><p>{t('You set it on a clear day. Trust that person. Leave the card at home until Monday.')}</p></div><Reach {s} />
  {:else if share >= 0.8}<div class="card stop"><h3>{t('You are close to it')}</h3><p>{t('{n} left until Monday. Is the next thing something you need?', { n: money(m.limit - used) })}</p></div>{/if}
  <form class="card" onsubmit={spend}><div class="two"><label>{t('How much')}<input type="number" inputmode="decimal" min="0" step="any" bind:value={cash} required /></label><label>{t('What for')}<input type="text" bind:value={what} maxlength="40" /></label></div><button class="btn wide">{t('Write it down')}</button></form>
  {#if week.length}<ul>{#each [...week].reverse() as x (x.at)}<li><span>{new Date(x.at).toLocaleDateString([], { weekday: 'short' })} {x.what}</span><strong>{money(x.n)}</strong><button class="link" aria-label={t('Delete')} onclick={() => (m.spent = m.spent.filter((y) => y.at !== x.at))}>✕</button></li>{/each}</ul>{/if}
{/if}
<p class="note">{t('This page is not joined to any bank. What you write stays on this device.')}</p>

<style>
  .two { grid-template-columns: 1fr 1fr; gap: 12px; } form .two { display: grid; } .line input { flex: 1; width: auto; }
  ol, ul { list-style: none; margin: 0; padding: 0; } li { display: flex; align-items: center; justify-content: space-between; gap: 10px; border-bottom: 1px solid var(--line); } li label { flex: 1; } ul span { flex: 1; } .on label { color: var(--muted); text-decoration: line-through; }
  .link { min-width: 44px; min-height: 44px; border: 0; background: none; color: var(--muted); font: inherit; cursor: pointer; }
  .tank { position: relative; display: grid; place-items: center; height: 84px; margin: var(--space-3) 0; overflow: hidden; border-radius: 20px; border: 1px solid var(--line); background: var(--surface); } .tank i { position: absolute; inset: 0; background: color-mix(in srgb, var(--accent) 45%, transparent); transform-origin: 0 50%; transform: scaleX(var(--p)); transition: transform 500ms var(--ease-out); } .near i { background: #b8371d; } .tank strong { position: relative; font: 600 1.7rem var(--reading-font); font-variant-numeric: tabular-nums; }
  .stop { border-color: #b8371d; margin-bottom: 12px; }
</style>
