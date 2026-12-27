<script lang="ts">
  // The first paycheck, split in a few taps before it is spent.
  import { host, isoDay, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from '../parts/Ref.svelte';
  interface Pot { k: string; name: string; why: string }
  const POTS: Pot[] = [
    { k: 'give', name: msg('Give'), why: msg('The first part, not what is left. Any size. It says who the money belongs to.') },
    { k: 'home', name: msg('Rent and lights'), why: msg('A roof comes before everything you want.') },
    { k: 'food', name: msg('Food'), why: msg('Cook once, eat three times.') },
    { k: 'way', name: msg('Getting to work'), why: msg('Bus, gas, boots, the phone they call you on.') },
    { k: 'owe', name: msg('What I owe'), why: msg('Fines, fees, child support, the friend who lent you fifty.') },
    { k: 'save', name: msg('Put away'), why: msg('For the tire, the tooth, the week without hours.') },
    { k: 'mine', name: msg('For me'), why: msg('A haircut, a burger, a ride with a friend. Spend it without guilt.') },
  ];
  const s = keep('firstpay', { pay: 0, part: { give: 10, home: 35, food: 20, way: 10, owe: 10, save: 5, mine: 10 } as Record<string, number>, done: {} as Record<string, boolean>, past: [] as { day: string; pay: number; save: number; give: number }[] });
  const sum = $derived(POTS.reduce((n, p) => n + (s.part[p.k] ?? 0), 0));
  const of = (k: string) => Math.round(s.pay * (s.part[k] ?? 0)) / 100;
  const money = (n: number) => n.toLocaleString([], { maximumFractionDigits: n % 1 ? 2 : 0 });
  const step = (k: string, by: number) => { const n = Math.max(0, Math.min(100, (s.part[k] ?? 0) + by)); if (sum - (s.part[k] ?? 0) + n <= 100) s.part = { ...s.part, [k]: n }; };
  function finish() { s.past = [...s.past, { day: isoDay(), pay: s.pay, save: of('save'), give: of('give') }].slice(-60); s.pay = 0; s.done = {}; scrollTo(0, 0); }
  const all = $derived(POTS.every((p) => !s.part[p.k] || s.done[p.k]));
</script>

<div class="hero"><img src={host.art(71, true)} alt="" /><h2>{s.past.length ? t('Payday again') : t('Your first paycheck')}</h2><p>{t('You earned it. Tell it where to go before it tells you.')}</p></div>
<label class="pay">{t('What came in, after taxes')}<input type="number" inputmode="decimal" min="0" step="any" value={s.pay || ''} oninput={(e) => (s.pay = Math.max(0, Number(e.currentTarget.value) || 0))} /></label>
<div class="split" role="img" aria-label={t('How it is split')}>{#each POTS as p, i (p.k)}<i style="flex:{s.part[p.k] ?? 0} 0 0;--i:{i}"></i>{/each}{#if sum < 100}<i class="left" style="flex:{100 - sum} 0 0"></i>{/if}</div>
<ul>{#each POTS as p, i (p.k)}<li class:on={s.done[p.k]} style="--i:{i}"><label class="tick"><input type="checkbox" checked={!!s.done[p.k]} onchange={(e) => (s.done = { ...s.done, [p.k]: e.currentTarget.checked })} /><span><strong>{t(p.name)}</strong><small>{t(p.why)}</small></span></label>
  <div class="how"><button aria-label={t('Less for {name}', { name: t(p.name) })} onclick={() => step(p.k, -5)}>−</button><output>{s.pay ? money(of(p.k)) : `${s.part[p.k] ?? 0}%`}</output><button aria-label={t('More for {name}', { name: t(p.name) })} disabled={sum >= 100} onclick={() => step(p.k, 5)}>+</button></div></li>{/each}</ul>
{#if sum < 100}<p class="over" role="status">{s.pay ? t('{n} has no place to go yet. Give it one.', { n: money((s.pay * (100 - sum)) / 100) }) : t('{n} percent has no place to go yet.', { n: 100 - sum })}</p>{/if}
<p class="note">{t('Tick each one when the money has really moved: paid, handed over, or in the envelope.')}</p>
<button class="btn wide" disabled={!s.pay || !all} onclick={finish}>{t('All of it has a place. Done.')}</button>
{#if s.past.length}<div class="card sum"><h3>{t('Since the first one')}</h3><p>{t('{n} paychecks. {save} put away and {give} given.', { n: s.past.length, save: money(s.past.reduce((n, p) => n + p.save, 0)), give: money(s.past.reduce((n, p) => n + p.give, 0)) })}</p></div>{/if}
<Ref at="PRO 3:9" />
<div class="line even"><button class="btn soft" onclick={() => host.visit('life/money')}>{t('Money and the Bible')}</button><button class="btn soft" onclick={() => host.visit('sober/payday')}>{t('Payday is hard for me')}</button></div>
<p class="note">{t('This page is not joined to any bank. What you write stays on this device.')}</p>

<style>
  .pay input { font: 600 2.4rem var(--reading-font) !important; text-align: center; min-height: 84px !important; }
  .split { display: flex; gap: 3px; height: 26px; margin: var(--space-3) 0; border-radius: 13px; overflow: hidden; } .split i { background: color-mix(in srgb, var(--accent), #14110e calc(var(--i) * 11%)); transition: flex 260ms var(--ease-out); min-width: 0; } .split .left { background: repeating-linear-gradient(45deg, var(--line) 0 6px, transparent 6px 12px); }
  ul { list-style: none; margin: 0; padding: 0; } li { display: flex; align-items: center; justify-content: space-between; gap: 10px; border-bottom: 1px solid var(--line); padding: 6px 0; } li label { flex: 1; } li span { display: grid; } li strong { font: 600 1.15rem var(--reading-font); } small { color: var(--muted); font-size: 0.88rem; line-height: 1.4; } .on strong { color: var(--muted); }
  .how { display: grid; grid-template-columns: 44px minmax(58px, auto) 44px; align-items: center; text-align: center; } .how button { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--line); background: var(--surface); color: var(--text); font-size: 1.3rem; cursor: pointer; } .how button:disabled { opacity: 0.35; } output { font: 600 1.05rem var(--ui-font); font-variant-numeric: tabular-nums; }
  .over { color: var(--accent); font-weight: 600; } .sum { margin: var(--space-4) 0; }
</style>
