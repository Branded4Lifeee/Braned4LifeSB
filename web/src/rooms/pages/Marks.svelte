<script lang="ts">
  // Small marks for meals, rides and visits given. Never for miles, and never
  // shown to anyone else.
  import { isoDay, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from '../parts/Ref.svelte';
  const s = keep('serving.marks', { log: [] as { k: string; d: string }[] });
  const KINDS: [string, string, string, string][] = [
    ['meal', msg('A meal'), msg('Cooked, bought or shared'), 'M4 12h16a8 8 0 0 1-16 0z M9 8c0-2 2-2 2-4 M14 8c0-2 2-2 2-4'],
    ['ride', msg('A ride'), msg('To work, court, church, the doctor'), 'M3 15l2-6h14l2 6v4H3z M7 19v2 M17 19v2 M6 15h2 M16 15h2'],
    ['visit', msg('A visit'), msg('Hospital, jail, a lonely kitchen'), 'M4 11l8-7 8 7v9H4z M10 20v-6h4v6'],
    ['fix', msg('A fix'), msg('A bike, a roof, a sink, a form'), 'M14 6a4 4 0 0 0 5 5L10 20l-4-4 9-9z'],
    ['sit', msg('Sat with someone'), msg('No answers, just there'), 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20c0-4 2-6 5-6s5 2 5 6 M13 15c4-2 8 0 8 5'],
    ['gave', msg('Gave something away'), msg('A coat, a tool, a Bible, an hour'), 'M4 9h16v11H4z M3 6h18v3H3z M12 6v14'],
  ];
  const of = (k: string) => s.log.filter((x) => x.k === k).length;
  const month = $derived(s.log.filter((x) => x.d.slice(0, 7) === isoDay().slice(0, 7)).length);
  let last = $state('');
  function add(k: string) { s.log = [...s.log, { k, d: isoDay() }]; last = k; }
  function undo() { s.log = s.log.slice(0, -1); last = ''; }
</script>

<Ref at="MAT 6:3" big />
<p class="lead top">{t('So this page is for you alone. It stays on this phone, and nobody can look it up. Tap when you have done one, and let it remind you to do the next.')}</p>
<div class="cards two">{#each KINDS as [k, name, under, icon] (k)}{@const n = of(k)}<button class="card" onclick={() => add(k)}>
  <svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><strong>{t(name)}</strong><span>{t(under)}</span>
  <span class="dots" aria-label={t('{n} times', { n })}>{#each { length: Math.min(n % 10 || (n ? 10 : 0), 10) } as _, i (i)}<i></i>{/each}{#if n > 10}<b>{n}</b>{/if}</span></button>{/each}</div>
{#if last}<p role="status">{t('Marked.')} <button class="btn soft" onclick={undo}>{t('Undo')}</button></p>{/if}
{#if s.log.length}<p class="lead">{month === 1 ? t('One this month.') : t('{n} this month.', { n: month })} {t('Who is next? Think of one name before you put the phone away.')}</p>{/if}

<style>
  .top { margin-top: 20px; } svg { width: 30px; height: 30px; color: var(--accent); } .dots { display: flex; gap: 5px; align-items: center; min-height: 22px; } .dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); } .dots b { color: var(--accent); } button.card:active { transform: scale(0.98); }
</style>
