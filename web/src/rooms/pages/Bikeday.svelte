<script lang="ts">
  // Riders pick a time to have their bike blessed. The pastor sees the names.
  import { daysTo, host, isoDay, t } from '../host';
  import { parts, sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Paper from '../parts/Paper.svelte';
  import Sent from '../parts/Sent.svelte';
  import { GREY, type Block } from '../print/plain';
  const x = sheetPage('bless', 'parish/bikeday');
  let form = $state({ title: '', day: '', from: '10:00', to: '12:00', each: 10, with: 2, place: '', note: '' });
  let me = $state({ bike: '', pray: '', time: '' }), again = $state(false);
  const mins = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const slots = $derived.by(() => { const out: string[] = []; for (let m = mins(form.from); m < mins(form.to) && out.length < 60; m += form.each) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`); return out; });
  const make = (e: Event) => { e.preventDefault(); void x.make(form.title, { day: form.day, place: form.place, note: form.note, times: slots.map((h) => `${h}|${form.with}`) }, Math.min(+new Date(`${form.day}T23:59`), Date.now() + 360 * 864e5)); };
  const s = $derived(x.p.sheet);
  const times = $derived(((s?.about.times as string[] | undefined) ?? []).map((l) => { const [h, n] = parts(l); const on = (s?.lines ?? []).filter((y) => y.time === h); return { h, n: Number(n) || 1, on }; }));
  const clock = (h: string) => new Date(`2027-01-03T${h}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const nice = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const mine = $derived(x.mine);
  const sign = (e: Event) => { e.preventDefault(); void x.act(async () => { await x.box.sign(x.p.id, s!.title, { name: x.who.name, ...me }); again = false; const at = +new Date(`${s!.about.day}T${me.time}`) - 30 * 6e4; if (at > Date.now()) void host.remind('bikeday', at, t('Your bike is blessed in half an hour'), String(s!.about.place ?? '')).catch(() => {}); }); };
  const print = (): Block[] => [{ k: 'h', t: s!.title, size: 28 }, { k: 'p', t: `${nice(String(s!.about.day))} · ${s!.about.place}`, size: 13, ink: GREY }, ...times.flatMap((y): Block[] => [{ k: 'rule' }, { k: 'h', t: clock(y.h), size: 15 }, ...(y.on.length ? y.on.map((l): Block => ({ k: 'p', t: `□ ${[l.name, l.bike, l.pray].filter(Boolean).join(' · ')}`, size: 13 })) : [{ k: 'p', t: t('Open'), size: 12, ink: GREY } as Block])])];
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s}
  <span class="eyebrow">{nice(String(s.about.day))}</span><h2 class="name">{s.title}</h2><p class="lead">{s.about.place}</p>{#if s.about.note}<p>{s.about.note}</p>{/if}
  {#if s.mine}
    <p class="lead good">{t('{n} signed up', { n: s.lines.length })}</p>
    {#each times as y (y.h)}<section><h3>{clock(y.h)}</h3>{#each y.on as l (l.n)}<div class="card rider" class:done={l.done}><strong>{l.name}</strong>{#if l.bike}<span>{l.bike}</span>{/if}{#if l.pray}<p>{l.pray}</p>{/if}<div class="line"><button class="btn" class:soft={!!l.done} onclick={() => x.act(() => x.box.note(x.p.id, l.n, { done: l.done ? '' : '1' }))}>{l.done ? t('Blessed') : t('Mark as blessed')}</button><button class="btn soft" onclick={() => x.act(() => x.box.unsign(x.p.id, l.n))}>{t('Take it off')}</button></div></div>{:else}<p class="note">{t('Open')}</p>{/each}</section>{/each}
    <Paper soft name={s.title} label={t('Print the list')} blocks={print} />
    <button class="btn soft wide gap" onclick={() => host.visit('giveout/bikes')}>{t('Open the order of service')}</button>
  {:else if mine && !again}
    <div class="ticket"><span>{t('Your time')}</span><b>{clock(String(mine.time))}</b><strong>{mine.name}</strong>{#if mine.bike}<p>{mine.bike}</p>{/if}</div>
    <button class="btn soft wide" onclick={() => { me = { bike: String(mine.bike ?? ''), pray: String(mine.pray ?? ''), time: String(mine.time) }; again = true; }}>{t('Change it')}</button><button class="btn soft wide gap" onclick={() => x.act(() => x.box.unsign(x.p.id))}>{t('I cannot come')}</button>
  {:else}
    <form onsubmit={sign}><h3>{t('Pick a time')}</h3>
      <div class="slots" role="group" aria-label={t('Pick a time')}>{#each times as y (y.h)}{@const full = y.on.filter((l) => !l.me).length >= y.n}<button type="button" disabled={full} aria-pressed={me.time === y.h} onclick={() => (me.time = y.h)}>{clock(y.h)}<small>{full ? t('Full') : t('{n} open', { n: y.n - y.on.filter((l) => !l.me).length })}</small></button>{/each}</div>
      <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" required /></label><label>{t('What do you ride?')}<input type="text" bind:value={me.bike} maxlength="60" /></label><label>{t('Anything the pastor should pray about?')}<textarea rows="2" bind:value={me.pray} maxlength="300"></textarea></label>
      <button class="btn wide" disabled={x.p.busy || !me.time || !x.who.name.trim()}>{t('Take this time')}</button><p class="note">{t('Only the one who made this list sees your name, your bike and what you write.')}</p></form>
  {/if}
  <Sent {x} words={t('Bring your bike to be blessed. Pick your time here:')} />
  <Ending sheet={s} end={x.end} back={x.back} note="" />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(69, true)} alt="" /><h2>{t('Every bike, one at a time')}</h2><p>{t('Riders pick a time. You get the list with names, bikes and what to pray for.')}</p></div>
  <form onsubmit={make}>
    <label>{t('What is it called?')}<input type="text" bind:value={form.title} maxlength="70" required /></label><label>{t('Day')}<input type="date" bind:value={form.day} min={isoDay()} required /></label>
    <div class="two"><label>{t('From')}<input type="time" bind:value={form.from} required /></label><label>{t('Until')}<input type="time" bind:value={form.to} required /></label><label>{t('Minutes for each')}<input type="number" inputmode="numeric" min="5" max="60" bind:value={form.each} required /></label><label>{t('Bikes at once')}<input type="number" inputmode="numeric" min="1" max="50" bind:value={form.with} required /></label></div>
    <label>{t('Where')}<input type="text" bind:value={form.place} maxlength="120" required /></label><label>{t('What should they know or bring?')}<input type="text" bind:value={form.note} maxlength="300" /></label>
    {#if form.each >= 5 && slots.length}<p class="note">{t('That makes {n} times and room for {all} bikes.', { n: slots.length, all: slots.length * form.with })}</p>{/if}
    <button class="btn wide" disabled={x.p.busy || !form.title.trim() || !form.day || daysTo(isoDay(), form.day) < 0 || form.each < 5 || !slots.length}>{t('Make the list')}</button>
  </form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 8px; font-size: clamp(2.2rem, 10vw, 3.4rem); } .gap { margin-top: 10px; } .good { color: var(--accent); } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; } .rider { display: grid; gap: 4px; margin: 8px 0; } .rider strong { font: 600 1.3rem var(--reading-font); } .rider span { color: var(--muted); } .rider p { margin: 4px 0; } .done { opacity: 0.6; }
  .slots { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; margin: 10px 0 18px; } .slots button { display: grid; gap: 2px; min-height: 62px; border: 1.5px solid var(--line); border-radius: 14px; background: var(--surface); color: var(--text); font: 600 1.05rem var(--ui-font); cursor: pointer; place-content: center; } .slots small { color: var(--muted); font-weight: 400; } .slots button:disabled { opacity: 0.45; } .slots [aria-pressed='true'] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 18%, var(--surface)); }
  .ticket { display: grid; justify-items: center; gap: 4px; margin: 16px 0; padding: 30px 20px; border-radius: 26px; background: var(--accent); color: #17110a; text-align: center; } .ticket b { font: 600 clamp(3.2rem, 17vw, 5rem)/1 var(--reading-font); } .ticket strong { font-size: 1.25rem; } .ticket p { margin: 0; }
</style>
