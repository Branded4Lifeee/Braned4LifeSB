<script lang="ts">
  // Everything a small group needs to hold a rally of its own, week by week.
  import { host, isoDay, daysTo, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import r from '../content/rally.json';
  import Paper from '../parts/Paper.svelte';
  import { GREY, type Block } from '../print/plain';
  const s = keep<{ day: string; done: string[]; who: Record<string, string>; cost: Record<string, string>; have: string }>('ownrally', { day: '', done: [], who: {}, cost: {}, have: '' });
  const BEFORE = [182, 91, 30, 7, 0, -7];
  const left = $derived(s.day ? daysTo(isoDay(), s.day) : null);
  const due = $derived(left === null ? 0 : Math.max(0, BEFORE.filter((b) => left <= b).length - 1));
  let open = $state<number | null>(null);
  const at = $derived(open ?? due);
  const flip = (k: string) => (s.done = s.done.includes(k) ? s.done.filter((y) => y !== k) : [...s.done, k]);
  const all = $derived(r.weeks.reduce((n, w) => n + w.x.length, 0));
  const JOBS: [string, () => string][] = [['ground', () => t('The ground')], ['park', () => t('Parking')], ['sound', () => t('Sound')], ['food', () => t('Food and water')], ['aid', () => t('First aid')], ['kids', () => t('Kids')], ['pray', () => t('Prayer')], ['money', () => t('Money')]];
  const sum = $derived(r.buy.reduce((n, _, i) => n + (Number(s.cost[i]) || 0), 0));
  const short = $derived(sum - (Number(s.have) || 0));
  const money = (n: number) => new Intl.NumberFormat().format(Math.round(n));
  const when = (i: number) => { if (!s.day) return ''; const d = new Date(`${s.day}T12:00`); d.setDate(d.getDate() - BEFORE[i]); return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }); };
  const print = (): Block[] => [{ k: 'h', t: t('Our own rally'), size: 30 }, ...(s.day ? [{ k: 'p', t: new Date(`${s.day}T12:00`).toLocaleDateString(undefined, { dateStyle: 'full' }), size: 14, ink: GREY } as Block] : []), ...r.weeks.flatMap((w, i): Block[] => [{ k: 'h', t: `${w.t}${when(i) ? `, ${when(i)}` : ''}`, size: 17 }, ...w.x.map((y, k): Block => ({ k: 'p', t: `${s.done.includes(`${i}.${k}`) ? '■' : '□'} ${y}`, size: 12 }))]), { k: 'page' }, { k: 'h', t: t('Who does what'), size: 20 }, ...JOBS.map(([k, n]): Block => ({ k: 'p', t: `${n()}: ${s.who[k] || '______________________'}`, size: 14 })), { k: 'h', t: t('A day that works'), size: 20 }, ...r.day.map(([h, w]): Block => ({ k: 'p', t: `${h}  ${w}`, size: 14 }))];
</script>

<div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('Fifty people and a parking lot')}</h2><p>{t('That is a rally. Here is what to do, from six months before to the week after.')}</p></div>
<label>{t('Which day?')}<input type="date" bind:value={s.day} min={isoDay()} /></label>
{#if left !== null}<p class="lead">{left > 0 ? t('In {n} days', { n: left }) : left === 0 ? t('Today') : t('It is over. Now call everyone.')} · {t('{n} of {all} done', { n: s.done.length, all })}</p><div class="bar"><i style="width:{(100 * s.done.length) / all}%"></i></div>{/if}
<div lang={tongue()} class="weeks">{#each r.weeks as w, i (w.t)}<details open={at === i}><summary onclick={(e) => { e.preventDefault(); open = at === i ? -1 : i; }} class:due={due === i && s.day}><strong>{w.t}</strong><span>{when(i)} · {w.x.filter((_, k) => s.done.includes(`${i}.${k}`)).length}/{w.x.length}</span></summary>{#each w.x as y, k (y)}<label class="tick"><input type="checkbox" checked={s.done.includes(`${i}.${k}`)} onchange={() => flip(`${i}.${k}`)} />{y}</label>{/each}</details>{/each}</div>
<h2>{t('Who does what')}</h2>
<p>{t('One name for each. If your own name is on more than two, ask somebody today.')}</p>
{#each JOBS as [k, n] (k)}<label>{n()}<input type="text" bind:value={s.who[k]} maxlength="60" /></label>{/each}
<h2>{t('What it costs')}</h2>
<div class="cost">{#each r.buy as b, i (b)}<label lang={tongue()}>{b}<input type="number" inputmode="decimal" min="0" bind:value={s.cost[i]} /></label>{/each}<label>{t('What we already have')}<input type="number" inputmode="decimal" min="0" bind:value={s.have} /></label></div>
<p class="lead">{t('Together: {n}', { n: money(sum) })}{#if sum}. {short > 0 ? t('Still to find: {n}', { n: money(short) }) : t('It is paid for.')}{/if}</p>
<h2>{t('The tools')}</h2>
<div class="cards two">{#each [['parish/rally', t('The rally page'), t('Hours, map and the talks')], ['giveout/flyer', t('Flyer'), t('With the code for this page')], ['parish/bikeday', t('Bike blessing'), t('Riders pick a time')], ['parish/altarcard', t('Card at the altar'), t('For those who come forward')], ['parish/wristcards', t('Wrist cards for kids'), t('Print, cut, tape')], ['parish/bigscreen', t('Big screen'), t('Photos you say yes to')]] as [to, a, b] (to)}<button class="card" onclick={() => host.visit(to)}><strong>{a}</strong><span>{b}</span></button>{/each}</div>
<div class="gap"><Paper name={t('Our own rally')} label={t('Print the whole plan')} blocks={print} /></div>
<p class="note">{t('Rules for permits, food and insurance differ from place to place. Ask your city or county before you spend anything.')}</p>

<style>
  .weeks { margin: 18px 0 26px; } details { border-top: 1px solid var(--line); } summary { display: grid; min-height: 68px; align-content: center; cursor: pointer; } summary strong { font: 600 1.35rem var(--reading-font); } summary span { color: var(--muted); } summary.due strong { color: var(--accent); } .cost { display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; align-items: end; } .gap { margin-top: 14px; }
</style>
