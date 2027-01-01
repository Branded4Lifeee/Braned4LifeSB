<script lang="ts">
  // One link for a ride: where, when, who is coming, and a verse at each stop.
  import { host, named, put, recall, t } from '../host';
  import { NO_PLAN, type Plan } from '../nav';
  import { spotOf, written, type Stop } from '../road';
  import { parts, plain, sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Ref from '../parts/Ref.svelte';
  import Sent from '../parts/Sent.svelte';
  import { keep } from '../keep.svelte';
  const x = sheetPage('ride', 'riders/rideday');
  const next = keep('gothome.next', { title: '', at: 0 });
  /** Verses for the road, one after another as stops are added. */
  const ROAD = ['PSA 121:8', 'PRO 3:5', 'EXO 33:14', 'ISA 40:31', 'JOS 1:9', 'PSA 23:3', 'PSA 91:11', 'ISA 43:2', 'NUM 6:24', 'PHP 4:7'];
  let title = $state(''), start = $state(''), place = $state(''), note = $state('');
  type At = { at: string; ref: string; note: string; spot: string };
  const asStops = (all: Stop[]): At[] => all.slice(0, 12).map((s, i) => ({ at: s.name.slice(0, 60), ref: ROAD[i % ROAD.length], note: s.area.slice(0, 60), spot: written(s) }));
  // A road planned in the church directory comes in with its stops.
  const brought = recall<Stop[]>('rideday.road', []);
  if (brought.length) put('rideday.road', []);
  const planned = recall<Plan>('road.plan', NO_PLAN).stops;
  let stops = $state<At[]>(brought.length ? asStops(brought) : [{ at: '', ref: ROAD[0], note: '', spot: '' }]);
  const places = $derived(((x.p.sheet?.about.stops ?? []) as string[]).flatMap((one): Stop[] => { const [at, , more, spot] = parts(one); const p = spotOf(spot); return p ? [{ name: at, area: more ?? '', ...p }] : []; }));
  function drive() { put('road.plan', { ...NO_PLAN, ...recall<object>('road.plan', {}), from: null, stops: places.slice(0, 10) }); put('road.open', true); setTimeout(() => host.visit('riders/findchurch'), 300); }
  let extra = $state(0);
  let rung = $state(false);
  const when = $derived(x.p.sheet ? new Date(Number(x.p.sheet.about.start)) : null);
  const going = $derived((x.p.sheet?.lines ?? []).filter((l) => l.coming === 'yes'));
  const maybe = $derived((x.p.sheet?.lines ?? []).filter((l) => l.coming === 'maybe'));
  const seats = $derived(going.reduce((n, l) => n + 1 + (Number(l.with) || 0), 0));
  const make = (e: Event) => { e.preventDefault(); const at = new Date(start).getTime(); void x.make(title, { start: String(at), place, note, stops: stops.filter((s) => s.at.trim()).map((s) => `${plain(s.at)}|${s.ref}|${plain(s.note)}${s.spot ? `|${s.spot}` : ''}`) }, at + 864e5); };
  const say = (coming: string) => x.act(async () => {
    await x.box.sign(x.p.id, x.p.sheet!.title, { name: x.who.name, coming, with: String(extra) });
    const eve = when!.getTime() - 12 * 36e5;
    if (coming === 'yes' && eve > Date.now()) rung = await host.remind(`ride.${x.p.id}`, eve, x.p.sheet!.title, t('Tomorrow. Check your fuel and your tires.')).catch(() => false);
  });
  function homeList() { next.title = x.p.sheet!.title; next.at = when!.getTime(); setTimeout(() => host.visit('riders/gothome'), 300); }
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <h2 class="name">{s.title}</h2>
  {#if when}<p class="when">{when.toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>{/if}
  {#if s.about.place}<p class="lead">{t('Meet at')}: {s.about.place}</p>{/if}
  {#if s.about.note}<p>{s.about.note}</p>{/if}
  <Sent {x} />
  <h3 class="top">{t('Are you coming?')}</h3>
  <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" autocomplete="nickname" /></label>
  <label>{t('How many are coming with you?')}<input type="number" min="0" max="20" bind:value={extra} /></label>
  <div class="line even">{#each [['yes', t('I am in')], ['maybe', t('Maybe')], ['no', t('Not this time')]] as [k, w] (k)}<button class="btn" class:soft={x.mine?.coming !== k} aria-pressed={x.mine?.coming === k} disabled={!x.who.name.trim() || x.p.busy} onclick={() => say(k)}>{w}</button>{/each}</div>
  {#if rung}<p class="note" role="status">{t('You will get a note the evening before.')}</p>{/if}
  <h3 class="top">{seats === 1 ? t('One is coming') : t('{n} are coming', { n: seats })}</h3>
  {#if going.length}<p>{going.map((l) => l.name + (Number(l.with) ? ` +${l.with}` : '')).join(', ')}</p>{/if}
  {#if maybe.length}<p class="note">{t('Maybe')}: {maybe.map((l) => l.name).join(', ')}</p>{/if}
  {#if s.about.stops?.length}
    <h3 class="top">{t('The stops')}</h3>
    <ol>{#each s.about.stops as string[] as one, i (i)}{@const [at, ref, more] = parts(one)}<li><strong>{at}</strong>{#if more}<p>{more}</p>{/if}{#if ref}<Ref at={ref} />{/if}</li>{/each}</ol>
    {#if places.length}<button class="btn wide" onclick={drive}>{t('Take me along this road')}</button>{/if}
  {/if}
  <button class="btn soft wide top" onclick={homeList}>{t('Make a “made it home” list for this ride')}</button>
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link sees the names.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(29, true)} alt="" /><h2>{t('Plan it once. Send one link.')}</h2><p>{t('The place, the time, who is coming, and a verse to read when the engines are off.')}</p></div>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <form onsubmit={make}>
    <label>{t('Name of the ride')}<input type="text" bind:value={title} maxlength="60" required /></label>
    <label>{t('Wheels rolling at')}<input type="datetime-local" bind:value={start} required /></label>
    <label>{t('Meet at')}<input type="text" bind:value={place} maxlength="120" /></label>
    <label>{t('Note')}<input type="text" bind:value={note} maxlength="300" placeholder={t('Full tank. Bring a rain jacket.')} /></label>
    <h3>{t('The stops')}</h3>
    {#if planned.length && !stops.some((s) => s.at)}<button type="button" class="btn soft wide" onclick={() => (stops = asStops(planned))}>{t('Bring in the road I planned')}</button>{:else if !stops.some((s) => s.spot)}<button type="button" class="btn soft wide" onclick={() => host.visit('riders/findchurch')}>{t('Plan the road on the map, with churches on it')}</button>{/if}
    {#each stops as s, i (i)}<fieldset class="card"><legend class="eyebrow">{i + 1}</legend>
      <label>{t('Where')}<input type="text" bind:value={s.at} maxlength="60" oninput={() => (s.spot = '')} /></label>
      <label>{t('The verse there')}<select bind:value={s.ref}>{#each ROAD as r (r)}<option value={r}>{named(r)}</option>{/each}</select></label><Ref at={s.ref} />
      <label>{t('Note')}<input type="text" bind:value={s.note} maxlength="60" placeholder={t('Fuel, coffee, twenty minutes')} /></label>
      {#if stops.length > 1}<button type="button" class="btn soft" onclick={() => (stops = stops.filter((_, n) => n !== i))}>{t('Take it out')}</button>{/if}</fieldset>{/each}
    {#if stops.length < 12}<button type="button" class="btn soft wide" onclick={() => (stops = [...stops, { at: '', ref: ROAD[stops.length % ROAD.length], note: '', spot: '' }])}>{t('Add a stop')}</button>{/if}
    <button class="btn wide top" disabled={x.p.busy || !title.trim() || !start}>{t('Make the ride')}</button>
  </form>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } .when { color: var(--accent); font: 600 1.15rem var(--ui-font); margin: 0 0 10px; } .top { margin-top: 26px; } fieldset { margin: 12px 0; min-width: 0; } legend { float: left; width: 100%; }
  ol { list-style: none; counter-reset: stop; margin: 0; padding: 0; } li { counter-increment: stop; position: relative; padding: 0 0 26px 46px; } li::before { content: counter(stop); position: absolute; left: 0; top: -2px; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--accent); color: var(--accent); font: 600 0.95rem var(--ui-font); } li:not(:last-child)::after { content: ''; position: absolute; left: 15px; top: 34px; bottom: 6px; width: 1px; background: color-mix(in srgb, var(--accent) 45%, transparent); } li strong { font: 600 1.25rem var(--reading-font); } li p { margin: 2px 0; color: var(--muted); }
</style>
