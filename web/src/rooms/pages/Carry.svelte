<script lang="ts">
  // Four people take a corner each for one friend, for thirty days.
  import { daysTo, host, isoDay, msg, t } from '../host';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Ref from '../parts/Ref.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('carry', 'parish/carry');
  const CORNERS: [string, string, string, string][] = [
    ['pray', msg('Pray'), msg('Every day, by name.'), 'M8 21v-7l3-9a2 2 0 0 1 2 0l3 9v7 M12 6v9'],
    ['call', msg('Call'), msg('A call or a visit, every few days.'), 'M6 3h4l2 5-2.5 2a12 12 0 0 0 5 5l2-2.5 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 4 5a2 2 0 0 1 2-2z'],
    ['ride', msg('Rides'), msg('To work, court, the meeting, the doctor.'), 'M3 15l2-6h14l2 6v4H3z M7 19v2 M17 19v2'],
    ['meal', msg('Meals'), msg('Food on the table, twice a week.'), 'M4 12h16a8 8 0 0 1-16 0z M9 8c0-2 2-2 2-4 M14 8c0-2 2-2 2-4'],
  ];
  let form = $state({ title: '', note: '' }), yes = $state(false), did = $state('');
  const s = $derived(x.p.sheet);
  const lines = $derived(s?.lines ?? []);
  const holder = (c: string) => lines.find((l) => l.corner === c && !l.day);
  const mine = $derived(CORNERS.filter(([c]) => holder(c)?.me).map(([c]) => c));
  const today = isoDay();
  const day = $derived(s ? Math.min(30, Math.max(1, daysTo(String(s.about.day), today) + 1)) : 1);
  const held = (c: string, d: number) => { const at = new Date(`${s!.about.day}T12:00`); at.setDate(at.getDate() + d); const iso = isoDay(at); return lines.some((l) => l.corner === c && l.day === iso); };
  const over = $derived(!!s && daysTo(String(s.about.day), today) >= 30);
  const take = (c: string) => x.act(() => x.box.write(x.p.id, s!.title, { name: x.who.name, corner: c }));
  const mark = (c: string) => x.act(async () => { await x.box.write(x.p.id, s!.title, { name: x.who.name, corner: c, day: today, note: did }); did = ''; });
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s}
  <span class="eyebrow">{over ? t('Thirty days') : t('Day {n} of 30', { n: day })}</span><h2 class="name">{s.title}</h2>
  {#if s.about.note}<p class="lead">{s.about.note}</p>{/if}
  {#if over}<p class="lead good">{t('Thirty days on four corners. Sit down together, all five of you, and ask what comes next.')}</p>{/if}
  {#if !x.who.name.trim() || !mine.length}<label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label>{/if}
  <div class="mat">{#each CORNERS as [c, name, under, icon] (c)}{@const h = holder(c)}
    <div class="corner" class:open={!h}><svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><strong>{t(name)}</strong><span>{h ? h.name : t(under)}</span>
      {#if !h}<button class="btn" disabled={x.p.busy || !x.who.name.trim()} onclick={() => take(c)}>{t('I take it')}</button>
      {:else if h.me && !over}<button class="btn" class:soft={held(c, day - 1)} disabled={x.p.busy || held(c, day - 1)} onclick={() => mark(c)}>{held(c, day - 1) ? t('Done today') : t('I did it today')}</button>{/if}
      <div class="dots" aria-label={t('{n} days held', { n: lines.filter((l) => l.corner === c && l.day).length })}>{#each { length: 30 } as _, i (i)}<i class:on={held(c, i)} class:now={i === day - 1}></i>{/each}</div>
      {#if h && (h.me || s.mine)}<button class="link" onclick={() => x.act(() => x.box.wipe(x.p.id, h.n))}>{t('Let go of this corner')}</button>{/if}</div>{/each}</div>
  {#if mine.length && !over}<label>{t('Something the other three should know')}<input type="text" bind:value={did} maxlength="200" placeholder={t('It goes with your next “I did it today”')} /></label>{/if}
  {#each lines.filter((l) => l.day && l.note).slice(-6).reverse() as l (l.n)}<p class="note"><b>{l.name}</b> {l.note}</p>{/each}
  <Sent {x} words={t('Four of us are carrying {name} for thirty days. There is a corner open: praying, calling, rides or meals.', { name: s.title })} />
  <p class="note">{t('A corner nobody holds is an honest thing to see. Ask, do not scold.')}</p>
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link can read this. Write nothing here that your friend has not told people already.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(62, true)} alt="" /><h2>{t('It took four to carry him')}</h2><p>{t('One friend who cannot get there alone. Four people, one corner each, for thirty days.')}</p></div>
  <Ref at="MRK 2:3" />
  <form onsubmit={(e) => { e.preventDefault(); const end = new Date(); end.setDate(end.getDate() + 31); void x.make(form.title, { day: today, note: form.note }, +end); }}>
    <label>{t('Who are you carrying? A first name is enough')}<input type="text" bind:value={form.title} maxlength="40" required /></label>
    <label>{t('What helps, and what does not')}<textarea rows="3" bind:value={form.note} maxlength="400" placeholder={t('He works nights. Text before you call.')}></textarea></label>
    <label class="tick"><input type="checkbox" bind:checked={yes} />{t('They know about this, and they said yes.')}</label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim() || !yes}>{t('Lay out the mat')}</button>
  </form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 8px; font-size: clamp(2.2rem, 10vw, 3.4rem); } .good { color: var(--accent); }
  .mat { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; margin: 14px 0; border-radius: 26px; overflow: hidden; background: var(--accent); padding: 3px; } .corner { display: grid; justify-items: start; align-content: start; gap: 6px; min-height: 190px; padding: 18px 16px; background: var(--surface); } .corner:nth-child(1) { border-top-left-radius: 23px; } .corner:nth-child(2) { border-top-right-radius: 23px; } .corner:nth-child(3) { border-bottom-left-radius: 23px; } .corner:nth-child(4) { border-bottom-right-radius: 23px; } .open { background: var(--base); } .corner svg { width: 30px; height: 30px; color: var(--accent); } .corner strong { font: 600 1.3rem var(--reading-font); } .corner > span { color: var(--muted); min-height: 2.6em; } .corner .btn { width: 100%; padding: 0 8px; }
  .dots { display: grid; grid-template-columns: repeat(10, 1fr); gap: 4px; width: 100%; margin-top: 4px; } .dots i { aspect-ratio: 1; border-radius: 50%; background: var(--line); } .dots .on { background: var(--accent); } .dots .now { outline: 1.5px solid var(--accent); outline-offset: 1px; } .link { min-height: 40px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; font-size: 0.92rem; text-decoration: underline; cursor: pointer; text-align: start; }
</style>
