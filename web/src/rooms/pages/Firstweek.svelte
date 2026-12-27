<script lang="ts">
  // What a church can hand someone in their first week home: a list people
  // sign for, and a sheet to print for the box itself.
  import { host, isoDay, msg, t } from '../host';
  import { parts, plain, sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Paper from '../parts/Paper.svelte';
  import Sent from '../parts/Sent.svelte';
  import type { Block } from '../print/plain';
  const x = sheetPage('first', 'giveout/firstweek');
  const THINGS: [string, number][] = [[msg('A bag, a real one'), 1], [msg('Soap, toothbrush, razor, deodorant'), 1], [msg('Socks and underwear, new'), 6], [msg('Work boots, in their size'), 1], [msg('A coat, in their size'), 1], [msg('Towels'), 2], [msg('Bus pass for a month'), 1], [msg('Prepaid phone with minutes'), 1], [msg('Gift card for groceries'), 2], [msg('Alarm clock'), 1], [msg('Folder for papers'), 1], [msg('A Bible with large print'), 1], [msg('A ride, for each day of the first week'), 5], [msg('A meal at someone’s table'), 3], [msg('Someone to call at night'), 1]];
  let who = $state(''), day = $state(''), note = $state(''), more = $state('');
  let pick = $state(THINGS.map(([k, n]) => ({ t: t(k), n, on: true })));
  const make = (e: Event) => { e.preventDefault(); void x.make(t('Welcome home, {name}', { name: who.trim() || t('friend') }), { who: who.trim(), day, note, needs: pick.filter((p) => p.on).map((p) => `${plain(p.t)}|${p.n}`) }, day ? +new Date(`${day}T12:00`) + 14 * 864e5 : undefined, true); };
  const got = (thing: string) => (x.p.sheet?.lines ?? []).filter((l) => l.thing === thing);
  const count = (thing: string) => got(thing).reduce((n, l) => n + (Number(l.count) || 1), 0);
  const needs = $derived(((x.p.sheet?.about.needs as string[]) ?? []).map((n) => ({ t: parts(n)[0], n: Number(parts(n)[1]) || 1 })));
  const have = $derived(needs.reduce((n, p) => n + Math.min(p.n, count(p.t)), 0));
  const all = $derived(needs.reduce((n, p) => n + p.n, 0));
  const WEEK: [string, string][] = [
    [msg('The day itself'), msg('Two people at the gate, not ten. Water, food, a jacket. Drive where they want to go first. Say little.')],
    [msg('Day two'), msg('The officer and the ID office. Drive, wait outside, bring a sandwich.')],
    [msg('Day three'), msg('Food help and a doctor. Someone who knows the forms sits beside them.')],
    [msg('Day four'), msg('Nothing planned. Call once. Loneliness comes when the visitors stop.')],
    [msg('Day five'), msg('A meeting or a small group. Go with them, sit next to them, leave with them.')],
    [msg('Saturday'), msg('A meal with a family. Children, noise, seconds. Nobody asks what they did.')],
    [msg('Sunday'), msg('Church, if they want it. Save a seat near the door. Do not introduce them from the front.')],
  ];
  const sheet = (): Block[] => [{ k: 'h', t: t('Welcome home'), size: 34, mid: true }, { k: 'p', t: t('This box is from people who do not need anything back.'), mid: true, size: 13, gap: 16 }, { k: 'rule' }, { k: 'h', t: t('What is in it'), size: 16 }, ...pick.filter((p) => p.on).map((p): Block => ({ k: 'p', t: `☐  ${p.t}${p.n > 1 ? ` (${p.n})` : ''}`, gap: 3 })), { k: 'space', h: 10 }, { k: 'h', t: t('Call any of us'), size: 16 }, { k: 'lines', n: 4 }, { k: 'page' }, { k: 'h', t: t('The first week, for those who walk along'), size: 22 }, ...WEEK.flatMap(([a, b]): Block[] => [{ k: 'p', t: t(a), f: 'bold', gap: 1 }, { k: 'p', t: t(b), gap: 10 }])];
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <div class="hero"><img src={host.art(75, true)} alt="" /><h2>{s.title}</h2><p>{s.about.day ? new Date(`${s.about.day}T12:00`).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) : ''}</p></div>
  <div class="bar"><i style="width:{all ? (have / all) * 100 : 0}%"></i></div><p class="note">{t('{n} of {all} are spoken for.', { n: have, all })}</p>
  {#if s.about.note}<p>{s.about.note}</p>{/if}
  <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label>
  <ul>{#each needs as p (p.t)}{@const c = count(p.t)}<li class:ok={c >= p.n}><div><strong>{p.t}</strong><span>{c} / {p.n}{#if got(p.t).length}. {got(p.t).map((l) => l.name).join(', ')}{/if}</span></div>
    {#if got(p.t).some((l) => l.me)}<button class="btn soft" onclick={() => x.act(() => x.box.wipe(x.p.id, got(p.t).find((l) => l.me)!.n))}>{t('Take it out')}</button>{:else if c < p.n}<button class="btn" disabled={x.p.busy || !x.who.name.trim()} onclick={() => x.act(() => x.box.write(x.p.id, s.title, { name: x.who.name, thing: p.t, count: '1' }))}>{t('I’ll bring one')}</button>{/if}</li>{/each}</ul>
  <Sent {x} words={t('Someone is coming home. Here is what they need the first week:')} />
  <Ending sheet={s} end={x.end} back={x.back} note={t('Use a first name only. They did not sign up to be talked about.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(75, true)} alt="" /><h2>{t('The first week home')}</h2><p>{t('A box on the table and a name to call. Get your church ready before the day.')}</p></div>
  <h2>{t('What goes in')}</h2>
  {#each pick as p, i (i)}<div class="it"><label class="tick"><input type="checkbox" bind:checked={p.on} />{p.t}</label>{#if p.on}<input type="number" min="1" max="99" bind:value={p.n} aria-label={t('How many')} />{/if}</div>{/each}
  <form class="line" onsubmit={(e) => { e.preventDefault(); if (more.trim()) pick.push({ t: more.trim(), n: 1, on: true }); more = ''; }}><input type="text" bind:value={more} maxlength="60" placeholder={t('Something else')} aria-label={t('Something else')} style="flex:1;width:auto" /><button class="btn soft">{t('Add')}</button></form>
  <Paper soft name="welcome-home" label={t('Print the sheet for the box')} blocks={sheet} />
  <h2>{t('Let people sign for it')}</h2>
  <form onsubmit={make}><div class="pair"><label>{t('First name of who is coming home')}<input type="text" bind:value={who} maxlength="30" /></label><label>{t('The day')}<input type="date" bind:value={day} min={isoDay()} /></label></div><label>{t('Sizes, and anything they asked for')}<textarea rows="2" bind:value={note} maxlength="300"></textarea></label><button class="btn wide" disabled={x.p.busy || !pick.some((p) => p.on)}>{t('Make the list')}</button></form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <h2>{t('The first week, for those who walk along')}</h2>
  <dl>{#each WEEK as [a, b] (a)}<dt>{t(a)}</dt><dd>{t(b)}</dd>{/each}</dl>
  <p class="note">{t('Ask them first whether they want any of this. Give help the way you would want to be given it.')}</p>
{/if}

<style>
  ul { list-style: none; margin: 0 0 var(--space-4); padding: 0; } li, .it { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--line); } li div { display: grid; } li strong { font: 600 1.1rem var(--reading-font); } li span { color: var(--muted); font-size: 0.92rem; } .ok { opacity: 0.6; }
  .it input[type='number'] { width: 72px; flex: none; text-align: center; } .it .tick { flex: 1; } .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0 12px; }
  dt { margin-top: 14px; font: 600 1.15rem var(--reading-font); color: var(--accent); } dd { margin: 2px 0 0; line-height: 1.55; }
</style>
