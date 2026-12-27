<script lang="ts">
  // A rally on one page: the day hour by hour, and a map made by standing at
  // each place, which needs no signal. Afterwards: the talks, and a study of
  // one day for each. The last copy stays on the phone.
  import { onDestroy } from 'svelte';
  import { daysTo, host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import { refFrom } from '../passage';
  import { far, follow, long, mapAt, spotOf, way, wind, written, type Spot } from '../road';
  import { parts, plain, sheetPage, type Sheet } from '../sheets.svelte';
  import { dial } from '../sober';
  import rally from '../content/rally.json';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Reading from '../parts/Reading.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('rally', 'parish/rally');
  const old = keep<{ all: Record<string, Sheet>; done: Record<string, string> }>('rally', { all: {}, done: {} });
  $effect(() => { const s = x.p.sheet, id = x.p.id; if (s && id) old.all[id] = JSON.parse(JSON.stringify(s)); });
  const s = $derived(x.p.sheet ?? (x.p.id ? old.all[x.p.id] : null) ?? null);
  const dead = $derived(!!s && !x.p.sheet && !!x.p.bad);
  const list = (f: string) => ((s?.about[f] as string[] | undefined) ?? []);
  const times = $derived(list('times').map((l, i) => { const [at, what, who, where] = parts(l); return { i, at, what, who, where }; }).sort((a, b) => a.at.localeCompare(b.at)));
  const days = $derived([...new Set(times.map((y) => y.at.slice(0, 10)))]);
  const marks = $derived(list('marks').map((l, i) => { const [at, name, kind] = parts(l); return { i, name, kind, p: spotOf(at)! }; }).filter((m) => m.p));
  const talks = $derived(list('talks').map((l, i) => { const [title, ref, who] = parts(l); return { i, title, ref, who }; }));
  let tab = $state<'day' | 'map' | 'after'>('day'), edit = $state(false), now = $state(isoDay() + 'T' + new Date().toTimeString().slice(0, 5));
  const tick = setInterval(() => (now = isoDay() + 'T' + new Date().toTimeString().slice(0, 5)), 20_000);
  const live = $derived(times.filter((y) => y.at <= now).at(-1)?.i ?? -1);
  // The map: true distances, north at the top, with me on it.
  let me = $state<Spot | null>(null), stop: (() => void) | null = null, lost = $state(false), pick = $state(-1);
  $effect(() => { if (tab !== 'map') return; stop = follow(5, (p) => { me = p; lost = !p; }); return () => stop?.(); });
  onDestroy(() => { clearInterval(tick); stop?.(); });
  const KINDS: [string, () => string, string][] = [['gate', () => t('Way in'), '⇥'], ['stage', () => t('Stage'), '★'], ['park', () => t('Bike parking'), 'P'], ['food', () => t('Food'), '◉'], ['water', () => t('Water'), '~'], ['toilet', () => t('Toilets'), 'WC'], ['aid', () => t('First aid'), '+'], ['pray', () => t('Prayer'), '†'], ['kids', () => t('Kids'), '☺'], ['camp', () => t('Camping'), '▲'], ['else', () => t('Something else'), '•']];
  const sign = (k: string) => KINDS.find((y) => y[0] === k)?.[2] ?? '•';
  const near = $derived(me && marks.length && far(me, marks[0].p) < 5 ? me : null);
  const view = $derived.by(() => {
    const all = [...marks.map((m) => m.p), ...(near ? [near] : [])];
    if (!all.length) return null;
    const c = { lat: (Math.min(...all.map((p) => p.lat)) + Math.max(...all.map((p) => p.lat))) / 2, lon: (Math.min(...all.map((p) => p.lon)) + Math.max(...all.map((p) => p.lon))) / 2 };
    const km = (p: Spot) => [(p.lon - c.lon) * 111.32 * Math.cos((c.lat * Math.PI) / 180), -(p.lat - c.lat) * 110.57];
    const half = Math.max(0.03, ...all.flatMap((p) => km(p).map(Math.abs))) * 1.25;
    const bar = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2].filter((b) => b < half).pop() ?? 0.02;
    return { at: (p: Spot) => km(p).map((v) => 100 + (v / half) * 100), bar: (bar / half) * 100, long: long(bar) };
  });
  // Making it.
  let form = $state({ title: '', day: '', until: '', place: '', tel: '', note: '' }), one = $state({ day: '', at: '10:00', what: '', who: '', where: '' }), mark = $state({ kind: 'gate', name: '' }), talk = $state({ title: '', ref: '', who: '' }), here = $state(false);
  const make = (e: Event) => { e.preventDefault(); const { title, ...about } = form; const last = +new Date(`${form.until || form.day}T23:59`); void x.make(title, { ...about, until: form.until || form.day }, Math.min(last, Date.now() + 360 * 864e5)); edit = true; };
  const change = (more: Record<string, unknown>) => x.act(() => x.box.change(x.p.id, s!.title, { ...s!.about, ...more }));
  const drop = (f: string, i: number) => change({ [f]: list(f).filter((_, k) => k !== i) });
  async function stand() { here = true; const p = await host.here().catch(() => null); here = false; lost = !p; if (!p) return; const k = KINDS.find((y) => y[0] === mark.kind)!; await change({ marks: [...list('marks'), `${written(p)}|${plain(mark.name) || k[1]()}|${mark.kind}`] }); mark.name = ''; }
  const nice = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const clock = (at: string) => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const over = $derived(!!s && daysTo(String(s.about.until), isoDay()) > 0);
  $effect(() => { if (over && talks.length && !s?.mine) tab = 'after'; });
  const key = (i: number) => `${x.p.id}.${i}`;
  const refOk = $derived(!talk.ref.trim() || !!refFrom(talk.ref));
</script>

{#if x.p.bad && !dead}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s}
  <span class="eyebrow">{over ? t('It is over. Ride home safe.') : daysTo(isoDay(), String(s.about.day)) > 0 ? t('In {n} days', { n: daysTo(isoDay(), String(s.about.day)) }) : t('Today')}</span><h2 class="name">{s.title}</h2>
  <p class="lead">{[nice(String(s.about.day)), s.about.place].filter(Boolean).join(' · ')}</p>
  {#if dead}<p class="note" role="status">{t('No signal. This is the copy your phone kept, and the map still works.')}</p>{/if}
  <div class="seg" role="group" aria-label={t('What do you want to see?')}><button aria-pressed={tab === 'day'} onclick={() => (tab = 'day')}>{t('The day')}</button><button aria-pressed={tab === 'map'} onclick={() => (tab = 'map')}>{t('Map')}</button><button aria-pressed={tab === 'after'} onclick={() => (tab = 'after')}>{t('Afterwards')}</button></div>
  {#if tab === 'day'}
    {#if s.about.note}<p>{s.about.note}</p>{/if}
    {#each days as d (d)}{#if days.length > 1}<h3>{nice(d)}</h3>{/if}<ol class="times">{#each times.filter((y) => y.at.startsWith(d)) as y (y.i)}<li class:now={y.i === live && !over} class:past={y.at < now && y.i !== live}><time>{clock(y.at)}</time><div><strong>{y.what}</strong>{#if y.who || y.where}<span>{[y.who, y.where].filter(Boolean).join(' · ')}</span>{/if}{#if edit && s.mine}<button class="link" onclick={() => drop('times', y.i)}>{t('Take it out')}</button>{/if}</div></li>{/each}</ol>{:else}<p class="note">{t('The hours are not in yet.')}</p>{/each}
    {#if edit && s.mine}<form class="card" onsubmit={(e) => { e.preventDefault(); void change({ times: [...list('times'), `${one.day || s!.about.day}T${one.at}|${plain(one.what)}|${plain(one.who)}|${plain(one.where)}`] }); one.what = one.who = one.where = ''; }}>
      <h3>{t('Add an hour')}</h3>{#if s.about.until !== s.about.day}<label>{t('Day')}<input type="date" bind:value={one.day} min={String(s.about.day)} max={String(s.about.until)} /></label>{/if}
      <label>{t('Time')}<input type="time" bind:value={one.at} required /></label><label>{t('What happens')}<input type="text" bind:value={one.what} maxlength="80" required /></label><label>{t('Who')}<input type="text" bind:value={one.who} maxlength="60" /></label><label>{t('Where on the ground')}<input type="text" bind:value={one.where} maxlength="60" /></label>
      <button class="btn" disabled={x.p.busy || !one.what.trim()}>{t('Add it')}</button>{#if !times.length}<button type="button" class="btn soft" onclick={() => change({ times: rally.day.map(([h, w]) => `${s!.about.day}T${h}|${w}||`) })}>{t('Start from a day that works')}</button>{/if}</form>{/if}
    {#if s.about.tel}<a class="btn soft wide gap" href="tel:{dial(String(s.about.tel))}">{t('Call the one in charge')}</a>{/if}
  {:else if tab === 'map'}
    {#if view}<svg class="ground" viewBox="0 0 200 200" role="group" aria-label={t('Map of the ground')}><path class="grid" d="M0 50H200M0 100H200M0 150H200M50 0V200M100 0V200M150 0V200" /><text class="n" x="192" y="12">{t('N')}</text><path class="arrow" d="M192 16v10M188 20l4-4 4 4" /><path class="bar" d="M8 190h{view.bar}" /><text class="long" x="8" y="185">{view.long}</text>
      {#if near && pick >= 0}{@const a = view.at(near)}{@const b = view.at(marks[pick].p)}<path class="to" d="M{a[0]} {a[1]}L{b[0]} {b[1]}" />{/if}
      {#each marks as m, i (m.i)}{@const p = view.at(m.p)}<g class:on={pick === i}><circle cx={p[0]} cy={p[1]} r="8" /><text x={p[0]} y={p[1] + 3}>{sign(m.kind)}</text></g>{/each}
      {#if near}{@const p = view.at(near)}<circle class="me" cx={p[0]} cy={p[1]} r="4.5" />{/if}</svg>
      <div class="cards">{#each marks as m, i (m.i)}<button class="card mark" class:on={pick === i} aria-pressed={pick === i} onclick={() => (pick = pick === i ? -1 : i)}><b>{sign(m.kind)}</b><strong>{m.name}</strong><span>{near ? `${long(far(near, m.p))}, ${wind(way(near, m.p))}` : ''}</span></button>{/each}</div>
      {#if lost}<p class="note">{t('Your place cannot be read here. The map is still right: north is at the top.')}</p>{/if}
      <a class="btn soft wide" href={mapAt(marks[0].p, s.title)}>{t('Ride there')}</a>
    {:else}<p class="note">{t('Nothing is on the map yet.')}</p>{/if}
    {#if edit && s.mine}<form class="card" onsubmit={(e) => { e.preventDefault(); void stand(); }}><h3>{t('Walk the ground')}</h3><p>{t('Go and stand at each place, then tap. The map draws itself, and it works on every phone with no signal.')}</p>
      <label>{t('What is here?')}<select bind:value={mark.kind}>{#each KINDS as [k, n] (k)}<option value={k}>{n()}</option>{/each}</select></label><label>{t('Name, if it needs one')}<input type="text" bind:value={mark.name} maxlength="40" /></label>
      <button class="btn" disabled={here || x.p.busy}>{here ? t('One moment…') : t('I am standing on it')}</button>{#if marks.length}<button type="button" class="btn soft" onclick={() => drop('marks', pick >= 0 ? pick : marks.length - 1)}>{pick >= 0 ? t('Take {name} off', { name: marks[pick].name }) : t('Take the last one off')}</button>{/if}</form>{/if}
  {:else}
    {#if talks.length}<p class="lead">{t('One talk a day. Read it again, and do one thing about it.')}</p>{/if}
    {#each talks as y, i (y.i)}<article class="card"><span class="eyebrow">{t('Day {n}', { n: i + 1 })}</span><h3>{y.title}</h3>{#if y.who}<p class="who">{y.who}</p>{/if}{#if y.ref}<Reading at={y.ref} />{/if}
      <ol><li>{t('What stayed with you from this one?')}</li><li>{t('Where does this passage touch your week?')}</li><li>{t('Who will you tell, and by when?')}</li></ol>
      <label>{t('One thing I will do')}<input type="text" bind:value={old.done[key(y.i)]} maxlength="200" /></label>{#if edit && s.mine}<button class="link" onclick={() => drop('talks', y.i)}>{t('Take it out')}</button>{/if}</article>{:else}<p class="note">{t('The talks open here when the rally is over.')}</p>{/each}
    {#if edit && s.mine}<form class="card" onsubmit={(e) => { e.preventDefault(); const p = refFrom(talk.ref); void change({ talks: [...list('talks'), `${plain(talk.title)}|${p}|${plain(talk.who)}`] }); talk = { title: '', ref: '', who: '' }; }}><h3>{t('Add a talk')}</h3><label>{t('What was it called?')}<input type="text" bind:value={talk.title} maxlength="80" required /></label><label>{t('Main passage')}<input type="text" bind:value={talk.ref} maxlength="40" placeholder="Luke 15:11-24" /></label><label>{t('Who')}<input type="text" bind:value={talk.who} maxlength="60" /></label><button class="btn" disabled={x.p.busy || !talk.title.trim() || !refOk}>{t('Add it')}</button></form>{/if}
    <button class="btn soft wide gap" onclick={() => host.visit('parish/mentor')}>{t('Walk with someone for twelve weeks')}</button>
  {/if}
  {#if s.mine && !dead}<button class="btn wide gap" onclick={() => (edit = !edit)}>{edit ? t('Done changing it') : t('Change it')}</button>
    <div class="cards two gap"><button class="card" onclick={() => host.visit('parish/bikeday')}><strong>{t('Bike blessing')}</strong><span>{t('Riders pick a time')}</span></button><button class="card" onclick={() => host.visit('parish/altarcard')}><strong>{t('Card at the altar')}</strong><span>{t('For those who come forward')}</span></button><button class="card" onclick={() => host.visit('parish/bigscreen')}><strong>{t('Big screen')}</strong><span>{t('Photos you say yes to')}</span></button><button class="card" onclick={() => host.visit('giveout/flyer')}><strong>{t('Flyer')}</strong><span>{t('With the code for this page')}</span></button></div>{/if}
  <Sent {x} words={t('{name}: the hours, the map and what comes after. Open it once while you have signal, and your phone keeps it.', { name: s.title })} />
  {#if !dead}<Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link can read this.')} />{:else}<button class="btn soft wide gap" onclick={x.back}>{t('Back')}</button>{/if}
{:else if !x.p.id}
  <div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('The whole rally on one page')}</h2><p>{t('Hours, a map that needs no signal, and the talks afterwards. Send one link, or put the code on the flyer.')}</p></div>
  <form onsubmit={make}>
    <label>{t('Name of the rally')}<input type="text" bind:value={form.title} maxlength="70" required /></label>
    <div class="two"><label>{t('First day')}<input type="date" bind:value={form.day} min={isoDay()} required /></label><label>{t('Last day')}<input type="date" bind:value={form.until} min={form.day || isoDay()} /></label></div>
    <label>{t('Where')}<input type="text" bind:value={form.place} maxlength="120" required /></label>
    <label>{t('Phone number of the one in charge')}<input type="tel" bind:value={form.tel} maxlength="24" /></label>
    <label>{t('What should they know or bring?')}<textarea rows="3" bind:value={form.note} maxlength="600"></textarea></label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim() || !form.day || !form.place.trim()}>{t('Make the page')}</button>
  </form>
  <button class="btn soft wide gap" onclick={() => host.visit('parish/ownrally')}>{t('Never held one? Start here')}</button>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{:else if x.p.bad}<button class="btn soft wide" onclick={x.back}>{t('Back')}</button>{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 8px; font-size: clamp(2.2rem, 10vw, 3.4rem); } .gap { margin-top: 10px; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .link { min-height: 40px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; text-decoration: underline; cursor: pointer; justify-self: start; }
  .times { list-style: none; margin: 14px 0; padding: 0; } .times li { display: grid; grid-template-columns: 5.6rem 1fr; gap: 12px; padding: 14px 12px; border-top: 1px solid var(--line); } time { color: var(--accent); font-weight: 600; } .times div { display: grid; } .times strong { font: 600 1.25rem/1.25 var(--reading-font); } .times span { color: var(--muted); } .past { opacity: 0.62; } .now { border-radius: 16px; background: color-mix(in srgb, var(--accent) 16%, var(--surface)); border-color: transparent; }
  .ground { display: block; width: 100%; margin: 4px 0 14px; border-radius: 22px; background: radial-gradient(90% 80% at 50% 40%, #1d1912, #0b0a08); border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent); } .grid { stroke: #2a2419; stroke-width: 0.5; fill: none; } .ground text { fill: #14100a; font: 700 7px var(--ui-font); text-anchor: middle; } .ground .n, .ground .long { fill: #c9b88f; font-size: 7px; } .ground .long { text-anchor: start; } .arrow, .bar { stroke: #c9b88f; stroke-width: 1.2; fill: none; } .ground circle { fill: #e2b35c; } .on circle { fill: #f6ecd8; } .ground .me { fill: #ff7a3c; stroke: #f6ecd8; stroke-width: 1.4; } .to { stroke: #ff7a3c; stroke-width: 1.2; stroke-dasharray: 3 3; }
  .mark { grid-template-columns: 40px 1fr; align-items: center; } .mark b { grid-row: 1 / 3; color: var(--accent); font-size: 1.2rem; } .mark strong { grid-column: 2; } .mark span { grid-column: 2; min-height: 1.3em; } .mark.on { border-color: var(--accent); } article.card { display: block; margin: 12px 0; } article ol { padding-inline-start: 1.2em; } article li { margin: 6px 0; } .who { color: var(--muted); }
</style>
