<script lang="ts">
  // Court, check-ins and appointments: a private list, and a word from the
  // phone the evening before and two hours before.
  import { host, isoDay, msg, recall, t } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from '../parts/Ref.svelte';
  interface One { id: string; what: string; at: string; where: string; bring: string; every: number }
  const old = recall<{ dates?: { what: string; when: string }[] }>('homeagain', {}).dates ?? [];
  const s = keep<{ all: One[]; came: boolean }>('court', { all: [], came: false });
  // What was written down under "Home again" comes along once.
  if (!s.came) { s.all = [...s.all, ...old.map((d, i) => ({ id: `h${i}`, what: d.what, at: d.when, where: '', bring: '', every: 0 }))]; s.came = true; }
  const KINDS = [msg('Court'), msg('Parole or probation'), msg('Drug test'), msg('Class or program'), msg('Doctor'), msg('Meeting about work'), msg('Paying what I owe')];
  let form = $state({ what: '', at: '', where: '', bring: '', every: 0 });
  let said = $state(''), adding = $state(!s.all.length);
  const step = (at: string, n: number) => { const d = new Date(at); if (n === 30) d.setMonth(d.getMonth() + 1); else d.setDate(d.getDate() + n); return `${isoDay(d)}T${at.slice(11, 16)}`; };
  // One that comes again moves to its next time a few hours after it is over.
  $effect(() => { const now = Date.now() - 3 * 36e5; for (const x of s.all) if (x.every && +new Date(x.at) < now) { while (+new Date(x.at) < now) x.at = step(x.at, x.every); void remind(x); } });
  const list = $derived([...s.all].sort((a, b) => a.at.localeCompare(b.at)));
  const next = $derived(list.find((x) => +new Date(x.at) > Date.now() - 36e5));
  const nice = (at: string) => new Date(at).toLocaleString([], { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const days = (at: string) => { const a = new Date(at), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); return Math.round((+a - +b) / 864e5); };
  const soon = (at: string) => { const n = days(at); return n === 0 ? t('Today') : n === 1 ? t('Tomorrow') : n < 0 ? t('Over') : t('in {n} days', { n }); };
  async function remind(x: One, off = false) {
    const at = new Date(x.at), eve = new Date(x.at);
    eve.setDate(eve.getDate() - 1); eve.setHours(18, 0, 0, 0);
    const words = [x.where, x.bring && t('Bring: {things}', { things: x.bring })].filter(Boolean).join('. ') || t('Set two alarms. Be early.');
    const go = async (key: string, when: number, title: string) => (when > Date.now() && !off ? host.remind(key, when, title, words) : host.remind(key, 0, '', ''));
    const hour = at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    // What it is stays off the lock screen: anyone may be looking at it.
    const a = await go(`court-${x.id}-a`, +eve, t('Tomorrow at {time}: something on your list', { time: hour }));
    const b = await go(`court-${x.id}-b`, +at - 2 * 36e5, t('Today at {time}: something on your list', { time: hour }));
    if (!off && !a && !b && +at > Date.now()) said = t('Reminders are not allowed on this device. Allow notifications, then add it again.');
  }
  function add(e: Event) { e.preventDefault(); if (!form.what.trim() || !form.at) return; const x = { ...form, what: form.what.trim(), id: Math.random().toString(36).slice(2, 9) }; s.all = [...s.all, x]; said = ''; void remind(x); form = { what: '', at: '', where: '', bring: '', every: 0 }; adding = false; }
  const drop = (x: One) => { void remind(x, true); s.all = s.all.filter((y) => y.id !== x.id); };
</script>

{#if next}<div class="hero"><img src={host.art(98, true)} alt="" /><span class="eyebrow">{soon(next.at)}</span><h2>{next.what}</h2><p>{nice(next.at)}{next.where ? `. ${next.where}` : ''}</p></div>
{:else}<div class="hero"><img src={host.art(98, true)} alt="" /><h2>{t('Never miss one')}</h2><p>{t('One missed date can undo a year. Put every one here, and the phone tells you the evening before and two hours before.')}</p></div>{/if}
{#if said}<p class="warn" role="alert">{said}</p>{/if}
{#if adding}
  <form onsubmit={add}>
    <div class="chips">{#each KINDS as k (k)}<button type="button" aria-pressed={form.what === t(k)} onclick={() => (form.what = t(k))}>{t(k)}</button>{/each}</div>
    <label>{t('What is it?')}<input type="text" bind:value={form.what} maxlength="60" required /></label>
    <label>{t('Day and time')}<input type="datetime-local" bind:value={form.at} required /></label>
    <label>{t('Where')}<input type="text" bind:value={form.where} maxlength="120" /></label>
    <label>{t('What to bring')}<input type="text" bind:value={form.bring} maxlength="120" placeholder={t('ID, papers, pay stub')} /></label>
    <label>{t('Does it come again?')}<select bind:value={form.every}><option value={0}>{t('No, once')}</option><option value={7}>{t('Every week')}</option><option value={14}>{t('Every two weeks')}</option><option value={30}>{t('Every month')}</option></select></label>
    <button class="btn wide" disabled={!form.what.trim() || !form.at}>{t('Put it on the list')}</button>
  </form>
{:else}<button class="btn wide" onclick={() => (adding = true)}>{t('Add a date')}</button>{/if}
{#if list.length}<h2>{t('What is coming')}</h2>
  <ul>{#each list as x (x.id)}<li class:past={days(x.at) < 0}><div><small>{soon(x.at)}</small><strong>{x.what}</strong><span>{nice(x.at)}</span>{#if x.where}<span>{x.where}</span>{/if}{#if x.bring}<span>{t('Bring: {things}', { things: x.bring })}</span>{/if}</div><button class="x" aria-label={t('Delete')} onclick={() => drop(x)}>✕</button></li>{/each}</ul>{/if}
<h2>{t('If you are going to be late')}</h2>
<p>{t('Call before the time, not after it. Say your name, say where you are, say when you will be there, and write down who you talked to and when. Most officers and clerks would rather get a call than a warrant.')}</p>
<Ref at="LUK 16:10" />
<p class="note">{t('This list stays on this device. The reminder does not say what it is about. It is not legal advice: the paper from the court is what counts, so check the date against it.')}</p>

<style>
  ul { list-style: none; margin: 0; padding: 0; } li { display: flex; justify-content: space-between; gap: 10px; padding: 14px 0; border-bottom: 1px solid var(--line); } li div { display: grid; gap: 2px; } li small { color: var(--accent); font-weight: 600; } li strong { font: 600 1.25rem var(--reading-font); } li span { color: var(--muted); } .past { opacity: 0.55; }
  .x { min-width: 48px; min-height: 48px; border: 0; background: none; color: var(--muted); font: inherit; cursor: pointer; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: var(--space-3) 0; } .chips button { min-height: 46px; padding: 0 16px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; } .chips [aria-pressed='true'] { border-color: var(--accent); color: var(--accent); }
</style>
