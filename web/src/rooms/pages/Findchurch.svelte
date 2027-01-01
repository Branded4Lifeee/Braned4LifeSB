<script lang="ts">
  // The church directory: every church on a map and in lists, a road planned
  // through any of them, and the way there spoken turn by turn. What is
  // planned here goes on to Ride days, Weather on your way, Made it home and
  // the Ride log.
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import { host, isoDay, msg, put, recall, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import { ANY, KINDS, named, square, townOf, type Church, type Wish } from '../churches';
  import { far, follow, inMiles, long, longer, mapAt, type Ridden, type Spot, type Stop } from '../road';
  import { arrow, beside, boxed, findRoad, Guide, lasting, MOST, NO_PLAN, sampled, tilesOn, type Now, type Part, type Plan } from '../nav';
  import Atlas from '../parts/Atlas.svelte';
  import Churches from '../parts/Churches.svelte';
  import Missing from '../parts/Missing.svelte';
  import Town from '../parts/Town.svelte';
  const plan = keep<Plan>('road.plan', { ...NO_PLAN });
  const log = keep<{ all: Ridden[] }>('ridelog', { all: [] });
  const look = keep<{ place: Stop | null }>('church.place', { place: null });
  let tab = $state<'map' | 'list' | 'road'>('map'), adding = $state(false), wish = $state<Wish>({ ...ANY });
  let picked = $state.raw<Church | null>(null), me = $state.raw<{ spot: Spot; to: number | null } | null>(null), lost = $state(false), finding = $state(false);
  let joined = $state<any[]>([]);
  let atlas = $state<ReturnType<typeof Atlas>>();
  let parts = $state.raw<Part[] | null>(null), busy = $state(false), bad = $state('');
  const miles = inMiles();

  // From another page: one to go to, a road to open, or a church to send in.
  onMount(async () => {
    const c = recall<Church | Stop | null>('road.go', null);
    if (c) { put('road.go', null); takeMe(c); }
    if (recall('road.open', false)) { put('road.open', false); tab = 'road'; if (plan.stops.length) void showRoad(); }
    if (recall('church.add', false)) { put('church.add', false); adding = true; }
    joined = (await host.api('POST', '/sheets/near', {}).catch(() => null))?.data?.all ?? [];
  });
  const over = (view: string) => setTimeout(() => host.visit(view), 300);

  async function here(): Promise<Spot | null> {
    finding = true;
    const p = await host.here().catch(() => null);
    finding = false; lost = !p;
    if (p) me = { spot: p, to: null };
    return p;
  }
  async function toMe() { const p = await here(); if (p) atlas?.go(p, 15); }
  // The map as a whole map: a search for anything, all of one thing, and a card for what was tapped.
  interface Thing extends Stop { what: string }
  let thing = $state.raw<Thing | null>(null), tall = $state(false), want = $state('');
  let words = $state(''), got = $state.raw<{ church?: Church; stop: Thing }[]>([]), none = $state(false), seeking = $state(false), wait: ReturnType<typeof setTimeout> | undefined, turn = 0;
  const WANTED: [string, string][] = [['gas', msg('Gas')], ['food', msg('Food')], ['coffee', msg('Coffee')], ['groceries', msg('Shops')], ['bed', msg('Places to sleep')], ['repair', msg('Repair')], ['care', msg('Hospitals')], ['parking', msg('Parking')], ['toilets', msg('Toilets')]];
  const WHAT: Record<string, string> = { fuel: msg('Gas station'), charging_station: msg('Charging station'), restaurant: msg('Restaurant'), fast_food: msg('Fast food'), cafe: msg('Coffee'), bar: msg('Bar'), bakery: msg('Bakery'), grocery: msg('Groceries'), supermarket: msg('Groceries'), shop: msg('Shop'), lodging: msg('Hotel'), hotel: msg('Hotel'), motel: msg('Motel'), campsite: msg('Campground'), camp_site: msg('Campground'), car: msg('Repair'), car_repair: msg('Repair'), hospital: msg('Hospital'), pharmacy: msg('Pharmacy'), doctors: msg('Doctor'), park: msg('Park'), school: msg('School'), college: msg('College'), library: msg('Library'), museum: msg('Museum'), police: msg('Police'), fire_station: msg('Fire station'), post: msg('Post office'), bank: msg('Bank'), parking: msg('Parking'), toilets: msg('Toilets'), airport: msg('Airport'), cemetery: msg('Cemetery'), city: msg('Town'), town: msg('Town'), village: msg('Town') };
  const whatOf = (k: string) => (WHAT[k] ? t(WHAT[k]) : '');
  const two = () => document.documentElement.lang.slice(0, 2);
  let wide = $state(false), chosen = $state('');
  /** While typing: our towns and churches, what the map has at hand, and addresses. With [all], every place there is. */
  function seek(all = false) {
    clearTimeout(wait); none = false; if (!all) wide = false;
    const q = words.trim();
    if (q.length < 2) { got = []; seeking = false; return; }
    seeking = true;
    wait = setTimeout(async () => {
      const mine = ++turn, mid = atlas?.middle() ?? null, close = (atlas?.zoom() ?? 0) >= 6;
      const [churches, towns, places] = await Promise.all([
        q.length < 3 ? [] : named(q, '', close ? mid : null).then((x) => x.list, () => [] as Church[]),
        host.api('GET', `/way/towns?q=${encodeURIComponent(q)}&c=${host.country ?? 'US'}`).then((r) => (r?.data?.towns ?? []) as Stop[], () => []),
        !all && !/^\d+\S*\s+\S/.test(q) ? [] : host.api('GET', `/way/places?q=${encodeURIComponent(q)}&l=${two()}${all ? '&go=1' : ''}${close && mid ? `&n=${mid.lat.toFixed(1)},${mid.lon.toFixed(1)}` : ''}`).then((r) => (r?.data?.places ?? []) as Thing[], () => []),
      ]);
      if (mine !== turn || q !== words.trim()) return;
      if (close && mid) places.sort((a, b) => far(mid, a) - far(mid, b));
      const hand = (atlas?.known(q) ?? []).map((x) => ({ ...x, area: '' }));
      const cities = towns.slice(0, 2).map((x) => ({ stop: { ...x, what: 'city' } }));
      const rest = [...places, ...hand.filter((h) => !places.some((p) => far(p, h) < 0.1))].filter((p) => !cities.some((c) => c.stop.name === p.name && far(c.stop, p) < 15)).map((p) => ({ stop: p }));
      const ours = churches.slice(0, rest.length ? 3 : 6).map((c) => ({ church: c, stop: { ...stopOf(c), what: '' } }));
      got = (all || places.length ? [...rest, ...cities, ...ours] : [...cities, ...rest.slice(0, 4), ...ours]).slice(0, 10);
      wide = all; none = all && !got.length; seeking = false;
    }, all ? 0 : 350);
  }
  function choose(x: { church?: Church; stop: Thing }) {
    words = chosen = x.stop.name; got = []; want = '';
    (document.activeElement as HTMLElement | null)?.blur();
    if (x.church) { picked = x.church; thing = null; } else { thing = x.stop; picked = null; }
    atlas?.go(x.stop, x.stop.what === 'city' ? 12 : 16);
  }
  function clear() { words = chosen = ''; got = []; none = false; seeking = false; turn++; }
  /** Tapped on the map, or a pin set down: what stands there. */
  async function seen(p: Spot & { name: string; what: string }) {
    picked = null; got = []; chosen = words;
    const it: Thing = { lat: p.lat, lon: p.lon, name: p.name || t('This place'), area: '', what: p.what };
    thing = it;
    const r = await host.api('GET', `/way/places?at=${p.lat.toFixed(5)},${p.lon.toFixed(5)}&l=${two()}`).catch(() => null);
    const a = r?.data?.places?.[0] as Thing | undefined;
    if (thing !== it || !a || far(a, p) > 1) return;
    const line = a.area && a.name !== p.name && /\d/.test(a.name) ? `${a.name}, ${a.area}` : a.area;
    thing = { ...it, name: p.name || a.name, area: p.name ? line : a.area };
  }
  const stopOf = (c: Church | Stop): Stop => ({ name: c.name, area: 'town' in c ? [c.street, townOf(c)].filter(Boolean).join(', ') : c.area, lat: c.lat, lon: c.lon });
  function add(c: Church | Stop) { if (plan.stops.length < MOST && !plan.stops.some((s) => s.lat === c.lat && s.lon === c.lon)) plan.stops = [...plan.stops, stopOf(c)]; parts = null; }
  async function show(c: Church) { tab = 'map'; picked = c; thing = null; await tick(); atlas?.go(c, 15); scrollTo({ top: 0 }); }
  /** One church, from where I am. */
  function takeMe(c: Church | Stop) { plan.from = null; plan.stops = [stopOf(c)]; tab = 'road'; tall = false; scrollTo({ top: 0 }); void showRoad(); }

  let asked = 0;
  async function showRoad() {
    const now = ++asked;
    busy = true; bad = ''; parts = null; near = null;
    try {
      const from = plan.from ?? (await here());
      if (!from) throw new Error(t('The phone could not say where it is. Turn on location, or put in where you start.'));
      const got = await findRoad(from, plan.stops, plan.by, plan.back);
      if (now !== asked) return;
      parts = got;
      await tick();
      atlas?.fit(got.flatMap((p) => p.road.filter((_, i) => i % 20 === 0).map(([lat, lon]) => ({ lat, lon }))).concat(plan.stops));
    } catch (e) { if (now === asked) bad = (e as Error).message; }
    if (now === asked) busy = false;
  }
  const change = () => { parts = null; bad = ''; near = null; };
  function shift(i: number, by: number) { const s = [...plan.stops]; [s[i], s[i + by]] = [s[i + by], s[i]]; plan.stops = s; change(); }
  const total = $derived(parts ? { km: parts.reduce((n, p) => n + p.km, 0), secs: parts.reduce((n, p) => n + p.secs, 0) } : null);
  const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

  // Churches beside the planned road.
  let near = $state.raw<(Church & { along: number; off: number })[] | null>(null), nearing = $state(false);
  const SIDE = miles ? 1.609344 : 1.5;
  async function beforeMe() {
    if (!parts) return;
    nearing = true;
    const road = parts, boxes = boxed(road);
    const all = (await Promise.all(tilesOn(road, SIDE).slice(0, 40).map((x) => square(x).catch(() => [] as Church[])))).flat();
    near = all.filter((c) => wish.kind === '*' || c.kind === wish.kind).flatMap((c) => { const on = beside(road, boxes, c, SIDE); return on ? [{ ...c, ...on }] : []; }).sort((a, b) => a.along - b.along);
    nearing = false;
  }
  let many = $state(20);
  /** Puts one in where the road passes it. */
  function between(c: Church, along: number) {
    let gone = 0;
    const i = (parts ?? []).findIndex((p) => (gone += p.km) > along);
    const at = i < 0 ? plan.stops.length : i;
    plan.stops = [...plan.stops.slice(0, at), stopOf(c), ...plan.stops.slice(at)];
    void showRoad();
  }

  // On to the other pages of the road.
  const names = $derived([plan.from?.name ?? t('Where I am'), ...plan.stops.map((s) => s.name)]);
  function weather() { if (!parts) return; const p = parts; put('wayweather', { ...recall<object>('wayweather', {}), stops: [{ name: names[0], area: '', lat: p[0].road[0][0], lon: p[0].road[0][1] }, ...plan.stops].slice(0, 7), line: sampled(p, names[0]) }); over('riders/wayweather'); }
  function rideDay() { put('rideday.road', plan.stops.map((s) => ({ ...s }))); over('riders/rideday'); }
  function home() { put('gothome.next', { title: t('Ride to {place}', { place: plan.stops.at(-1)!.name }), at: Date.now() }); over('riders/gothome'); }

  // The way there.
  let guide: Guide | null = null, now = $state.raw<Now | null>(null), driving = $state(false), quiet = $state(false), arrived = $state(''), again = $state(false), dark = 0;
  let stopIt = () => {}, began = 0, last = 0, left: Stop[] = [], lastAsk = 0, road: [number, number][] = [], ridden = $state(0), kept = $state(false);
  const say = (words: string) => { if (words && plan.loud) { host.hush(); void host.say(words, tongue()).catch(() => {}); } };
  async function start() {
    const p = await here();
    if (!p) { bad = t('The phone could not say where it is. Turn on location, or put in where you start.'); return; }
    let way = parts;
    // The plan may start somewhere else, or be made an hour ago.
    if (!way || far(p, { lat: way[0].road[0][0], lon: way[0].road[0][1] }) > 0.15) {
      busy = true; bad = '';
      try { way = await findRoad(p, plan.stops, plan.by, plan.back); } catch (e) { bad = (e as Error).message; busy = false; return; }
      busy = false;
    }
    parts = way; guide = new Guide(way); left = [...plan.stops]; arrived = ''; kept = false; quiet = false; road = []; ridden = 0; dark = 0;
    began = last = Date.now(); driving = true; tall = false; picked = null; thing = null; near = null;
    host.awake(true);
    stopIt = follow(1, moved);
  }
  function moved(p: Spot | null) {
    if (!guide || !driving) return;
    if (!p) { quiet = ++dark > 6; return; }
    dark = 0; quiet = false;
    const at = Date.now(), n = guide.step(p, at);
    ridden += longer(road, p, (at - last) / 1000 || 1);
    last = at;
    now = n; me = { spot: n.spot, to: n.to };
    say(n.say);
    if (n.reached !== null) { left = left.slice(1); if (n.over) { end(true); return; } }
    if (n.off && !again && at - lastAsk > 15_000) void turnBack(p);
  }
  /** Off the road: a new one from here. */
  async function turnBack(p: Spot) {
    again = true; lastAsk = Date.now();
    try { const way = await findRoad(p, left, plan.by, plan.back); if (driving) { parts = way; guide = new Guide(way); } } catch { /* Kept as it is, and asked again in a while. */ }
    again = false;
  }
  function end(there = false) {
    stopIt(); host.awake(false);
    if (!there) host.hush();
    arrived = there ? (plan.stops.at(-1)?.name ?? '') : ''; driving = false; now = null; guide = null;
    if (me) me = { spot: me.spot, to: null };
    tab = 'road';
  }
  function keepRide() {
    const step = Math.ceil(road.length / 400), id = `r${began}`;
    log.all = [{ id, title: plan.stops.at(-1)?.name.slice(0, 60) ?? t('A ride'), day: isoDay(new Date(began)), km: Math.round(ridden * 10) / 10, mins: Math.round((last - began) / 6e4), road: road.filter((_, i) => i % step === 0 || i === road.length - 1), with: '', note: '' }, ...log.all.filter((r) => r.id !== id)];
    kept = true;
  }
  onDestroy(() => { if (driving) { stopIt(); host.awake(false); host.hush(); } });
  // svelte-ignore state_referenced_locally
  const open = look.place ? { lat: look.place.lat, lon: look.place.lon, zoom: 10 } : { lat: 38.6, lon: -96.5, zoom: 2.9 };
  // A place picked in the list is where the map goes, too.
  $effect(() => { const p = look.place; untrack(() => { if (p) atlas?.go(p, 10); }); });
  let fromOpen = $state(false);
  const phone = host.app || /Android|iPhone|iPad/.test(navigator.userAgent);
</script>

{#if adding}<Missing start={look.place} done={() => (adding = false)} />
{:else}
  {#if !driving}<div class="seg" role="group" aria-label={t('What do you want to see?')}><button aria-pressed={tab === 'map'} onclick={() => (tab = 'map')}>{t('Map')}</button><button aria-pressed={tab === 'list'} onclick={() => (tab = 'list')}>{t('Search and lists')}</button><button aria-pressed={tab === 'road'} onclick={() => (tab = 'road')}>{t('My road')}{plan.stops.length ? ` (${plan.stops.length})` : ''}</button></div>{/if}

  <div class="chart" class:full={driving || tall} class:away={tab === 'list' && !driving}>
    <Atlas bind:this={atlas} at={open} kind={wish.kind} picked={picked ?? thing} {want} {tall} {seen} whereAmI={toMe} grow={() => (tall = !tall)} {parts} stops={tab === 'road' || driving ? plan.stops : []} {me} {driving} pick={(c) => { picked = c; thing = null; got = []; chosen = words; }} />
    {#if !driving && tab === 'map'}
      <div class="find">
        <div class="box"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M15.5 15.5 21 21" /></svg><input type="search" bind:value={words} oninput={() => seek()} onkeydown={(e) => { if (e.key === 'Enter') { seek(true); e.currentTarget.blur(); } }} aria-label={t('Search the map')} placeholder={t('A place, an address or a church')} autocomplete="off" enterkeyhint="search" />{#if words}<button aria-label={t('Clear')} onclick={clear}>×</button>{/if}</div>
        {#if got.length || none || seeking || (words.trim().length > 1 && words !== chosen)}<ul class="hits">{#each got as x, i (i)}<li><button onclick={() => choose(x)}><strong>{x.stop.name}</strong><span>{[x.church ? t('Church') : whatOf(x.stop.what), x.stop.area].filter(Boolean).join(' · ')}</span></button></li>{/each}{#if !wide && !seeking}<li><button class="all" onclick={() => seek(true)}>{t('Search every place for “{words}”', { words: words.trim() })}</button></li>{/if}{#if none}<li class="no" role="status">{t('Nothing found.')}</li>{:else if seeking && !got.length}<li class="no" role="status">{t('One moment…')}</li>{/if}</ul>
        {:else}<div class="quick" role="group" aria-label={t('Show all of')}>{#each WANTED as [k, n] (k)}<button aria-pressed={want === k} onclick={() => (want = want === k ? '' : k)}>{t(n)}</button>{/each}</div>{/if}
      </div>
      {#if picked || thing}
        <article class="sheet" aria-live="polite">
          <button class="shut2" aria-label={t('Close')} onclick={() => { picked = null; thing = null; }}>×</button>
          {#if picked}<strong class="big">{picked.name}</strong><p>{[picked.kind ? t(KINDS[picked.kind]) : t('Church'), picked.street, townOf(picked)].filter(Boolean).join(' · ')}</p>{#if picked.times}<p>{t('Times, as the map has them: {times}', { times: picked.times })}</p>{/if}
          {:else if thing}<strong class="big">{thing.name}</strong><p>{[whatOf(thing.what), thing.area].filter(Boolean).join(' · ')}</p>{/if}
          <div class="acts"><button class="go" onclick={() => takeMe((picked ?? thing)!)}>{t('Take me there')}</button><button onclick={() => { add((picked ?? thing)!); tab = 'road'; tall = false; }}>{t('Put it on my road')}</button>{#if picked?.phone}<a href="tel:{picked.phone.replace(/[^+\d]/g, '')}">{t('Call')}</a>{/if}{#if picked?.site}<a href={picked.site} target="_blank" rel="noopener nofollow">{t('Website')}</a>{/if}</div>
        </article>
      {/if}
    {/if}
    {#if driving}
      <div class="turn" role="status">
        {#if now?.step}<svg viewBox="0 0 24 24" aria-hidden="true"><path d={arrow(now.step.k)} /></svg><div><strong>{long(now.left)}</strong><p>{again ? t('Finding a new road…') : now.step.say}</p>{#if now.after && now.step.km < 0.5}<span>{t('Then: {what}', { what: now.after.say })}</span>{/if}</div>
        {:else}<p>{t('One moment…')}</p>{/if}
      </div>
      <div class="foot">
        {#if quiet}<p class="blind" role="alert">{t('The phone could not say where it is.')}</p>{/if}
        {#if now}<div class="sums"><span><b>{clock(Date.now() + now.secs * 1000)}</b>{t('there at')}</span><span><b>{lasting(now.secs)}</b>{t('to go')}</span><span><b>{long(now.all)}</b>{t('to go')}</span><span><b>{Math.round(now.kmh / (miles ? 1.609344 : 1))}</b>{miles ? t('mph') : t('km/h')}</span></div>{/if}
        <div class="line even"><button class="btn soft" aria-pressed={plan.loud} onclick={() => { plan.loud = !plan.loud; if (!plan.loud) host.hush(); }}>{plan.loud ? t('Voice is on') : t('Voice is off')}</button><button class="btn" onclick={() => end()}>{t('End')}</button></div>
      </div>
    {/if}
  </div>

  {#if !driving}
    {#if tab === 'map'}
      <p class="lead tip">{t('Gold is for churches. Tap anything for the way there, or hold your finger down to set a pin.')}</p>
      {#if lost}<p class="note" role="alert">{t('The phone could not say where it is.')}</p>{/if}
      <label>{t('Denomination')}<select bind:value={wish.kind}><option value="*">{t('Any')}</option>{#each Object.entries(KINDS) as [k, n] (k)}<option value={k}>{t(n)}</option>{/each}</select></label>
    {:else if tab === 'list'}
      <Churches bind:place={look.place} {joined} mine={(c) => { put('near.claim', c); over('riders/near'); }} see={(id) => { put('near.see', id); over('riders/near'); }} go={takeMe} {add} {show} missing={() => { adding = true; scrollTo(0, 0); }} />
    {:else}
      {#if arrived}<div class="card there" role="status"><strong class="big">{t('You have arrived. {name}', { name: arrived })}</strong><p>{t('{far} in {time}. Thank God for the road.', { far: long(ridden), time: lasting((last - began) / 1000) })}</p>{#if kept}<button class="btn soft wide" onclick={() => host.visit('riders/ridelog')}>{t('It is in your ride log')}</button>{:else}<button class="btn wide" onclick={keepRide}>{t('Keep it in my ride log')}</button>{/if}</div>{/if}
      <Town label={t('From')} town={plan.from ?? (fromOpen ? null : { name: t('Where I am when I start'), area: '', lat: 0, lon: 0 })} chosen={(s) => { plan.from = s; change(); fromOpen = !s; }} />
      {#if fromOpen && !plan.from}<button class="btn soft" onclick={() => (fromOpen = false)}>{t('Start where I am')}</button>{/if}
      <ol>{#each plan.stops as s, i (`${s.lat},${s.lon},${i}`)}<li><span class="n">{i + 1}</span><div><strong>{s.name}</strong><span>{s.area}</span></div><div class="act">{#if i}<button aria-label={t('Earlier')} onclick={() => shift(i, -1)}>↑</button>{/if}{#if i < plan.stops.length - 1}<button aria-label={t('Later')} onclick={() => shift(i, 1)}>↓</button>{/if}<button aria-label={t('Take it out')} onclick={() => { plan.stops = plan.stops.filter((_, k) => k !== i); change(); }}>×</button></div></li>{/each}</ol>
      {#if !plan.stops.length}<p class="lead">{t('Nothing on your road yet. Tap a church on the map, find one in the lists, or add a town.')}</p>{/if}
      {#if plan.stops.length < MOST}{#key plan.stops.length}<Town label={t('Add a town')} town={null} chosen={(s) => { if (s) { plan.stops = [...plan.stops, s]; change(); } }} />{/key}{/if}
      <div class="seg" role="group" aria-label={t('How do you go?')}><button aria-pressed={plan.by === 'motorcycle'} onclick={() => { plan.by = 'motorcycle'; change(); }}>{t('Motorcycle')}</button><button aria-pressed={plan.by === 'car'} onclick={() => { plan.by = 'car'; change(); }}>{t('Car')}</button></div>
      <label class="tick"><input type="checkbox" bind:checked={plan.back} onchange={change} />{t('Back roads. Stay off the highway where you can')}</label>
      {#if bad}<p class="warn" role="alert">{bad}</p>{/if}
      {#if total && parts}
        <div class="sum" role="status"><strong>{lasting(total.secs)}</strong><span>{t('{far}. There at {time} if you leave now.', { far: long(total.km), time: clock(Date.now() + total.secs * 1000) })}</span></div>
        <button class="btn wide roll" disabled={busy} onclick={start}>{t('Start')}</button>
        <div class="line even"><button class="btn soft" onclick={weather}>{t('Weather on this road')}</button><button class="btn soft" onclick={rideDay}>{t('Make it a ride day')}</button></div>
        <div class="line even"><button class="btn soft" onclick={home}>{t('Tell them when I am home')}</button><button class="btn soft" disabled={nearing} onclick={beforeMe}>{nearing ? t('One moment…') : t('Churches along it')}</button></div>
        {#if near}<h3>{near.length === 1 ? t('1 church') : t('{n} churches', { n: near.length.toLocaleString() })}</h3><p class="note">{miles ? t('Within a mile of the road, in the order you pass them.') : t('Within a kilometer and a half of the road, in the order you pass them.')}</p>
          <ul>{#each near.slice(0, many) as c (c.id)}<li class="pass"><div><strong>{c.name}</strong><span>{[c.kind ? t(KINDS[c.kind]) : '', townOf(c), t('after {far}', { far: long(c.along) })].filter(Boolean).join(' · ')}</span></div><button class="btn soft" onclick={() => between(c, c.along)} disabled={plan.stops.length >= MOST}>{t('Stop there')}</button></li>{/each}</ul>{#if near.length > many}<button class="btn soft wide" onclick={() => (many += 40)}>{t('Show more')}</button>{/if}{/if}
        <details><summary>{t('Every turn')}</summary>{#each parts as p, n (n)}<h3>{n + 1}. {p.to}</h3><ul class="steps">{#each p.steps as s, i (i)}<li><svg viewBox="0 0 24 24" aria-hidden="true"><path d={arrow(s.k)} /></svg><span>{s.say}{#if s.km}<small>{long(s.km)}</small>{/if}</span></li>{/each}</ul>{/each}</details>
      {:else if plan.stops.length}<button class="btn wide roll" disabled={busy} onclick={showRoad}>{busy ? t('One moment…') : t('Show me the road')}</button>{/if}
      {#if bad && plan.stops.length && phone}<a class="btn soft wide gap" href={mapAt(plan.stops[0], plan.stops[0].name)}>{t('Open it in the phone’s own maps')}</a>{/if}
      <p class="note">{t('The road can be closed or wrong on the map. Signs and your own eyes come first. Set it up before you roll, and let the voice do the rest.')}</p>
      <p class="note">{t('To find the road, the places on it go to an open directions service, without your name. Where you drive stays on this phone.')} {t('Roads from OpenStreetMap, worked out with Valhalla.')}</p>
    {/if}
  {/if}
{/if}

<style>
  .chart { position: relative; height: clamp(430px, calc(100svh - 385px), 720px); margin: 0 calc(-1 * var(--space-5)) var(--space-4); overflow: hidden; } .chart.full { position: fixed; height: auto; margin: 0; } .chart.away { display: none; } @media (min-width: 720px) { .chart:not(.full) { margin-inline: 0; border-radius: 22px; } }
  .chart.full > :global(.atlas) { position: absolute; inset: 0; }
  .turn { position: absolute; z-index: 2; top: 0; inset-inline: 0; display: flex; gap: 16px; align-items: center; min-height: 112px; padding: max(16px, env(safe-area-inset-top)) 18px 16px; background: #0f2f1d; color: #fff; } .turn svg { flex: none; width: 76px; height: 76px; } .turn svg path, .steps svg path { fill: none; stroke: currentColor; stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; } .turn strong { font: 700 2.4rem/1 var(--ui-font); } .turn p { margin: 4px 0 0; font: 600 1.2rem/1.25 var(--ui-font); } .turn span { color: #bfe0cb; font-size: 0.95rem; }
  .foot { position: absolute; z-index: 2; bottom: 0; inset-inline: 0; padding: 12px 16px max(12px, env(safe-area-inset-bottom)); background: rgb(13 11 8 / 0.94); color: #f6ecd8; } .foot .line { margin: 10px 0 0; } .foot .btn { min-height: 58px; font-size: 1.1rem; } .foot .btn.soft { color: #f2cf86; border-color: #6d5a38; } .sums { display: grid; grid-template-columns: repeat(4, auto); justify-content: space-between; gap: 8px; } .sums span { display: grid; font-size: 0.8rem; color: #b3a68c; } .sums b { font: 700 1.25rem var(--ui-font); color: #f6ecd8; font-variant-numeric: tabular-nums; } .blind { margin: 0 0 8px; color: #ff9d7a; }
  .find { position: absolute; z-index: 3; top: max(10px, env(safe-area-inset-top)); inset-inline: 10px; max-width: 460px; } .find .box { display: flex; align-items: center; height: 50px; padding: 0 6px 0 14px; border-radius: 25px; background: #fff; color: #202124; box-shadow: 0 2px 8px rgb(0 0 0 / 0.35); } .find .box svg { flex: none; width: 22px; height: 22px; fill: none; stroke: #5f6368; stroke-width: 2; stroke-linecap: round; } .find input { flex: 1; min-width: 0; height: 100%; margin: 0; padding: 0 10px; border: 0; outline: 0; background: none; color: inherit; font: 400 1.05rem var(--ui-font); box-shadow: none; } .find input::-webkit-search-cancel-button { display: none; } .find input::placeholder { color: #6b7075; } .find .box:focus-within { outline: 3px solid #1a73e8; } .find .box button { flex: none; width: 44px; height: 44px; border: 0; background: none; color: #5f6368; font-size: 1.5rem; cursor: pointer; }
  .find .quick { display: flex; flex-wrap: nowrap; gap: 8px; margin: 8px -10px 0; padding: 2px 10px 8px; overflow-x: auto; scrollbar-width: none; } .find .quick button { flex: none; min-height: 40px; padding: 0 15px; border: 0; border-radius: 20px; background: #fff; color: #202124; box-shadow: 0 1px 4px rgb(0 0 0 / 0.35); font: 500 0.95rem var(--ui-font); cursor: pointer; } .find .quick button[aria-pressed='true'] { background: #1a73e8; color: #fff; }
  .hits { max-height: 46vh; margin: 8px 0 0; overflow-y: auto; border-radius: 18px; background: #fff; color: #202124; box-shadow: 0 4px 16px rgb(0 0 0 / 0.35); } .hits button { display: block; width: 100%; min-height: 56px; padding: 8px 18px; border: 0; border-bottom: 1px solid #e8eaed; background: none; color: inherit; text-align: start; font: 400 1rem var(--ui-font); cursor: pointer; } .hits strong { display: block; font-weight: 600; overflow-wrap: anywhere; } .hits span { color: #5f6368; font-size: 0.88rem; } .hits .all { color: #1558b0; font-weight: 600; } .no { padding: 16px 18px; }
  .sheet { position: absolute; z-index: 3; bottom: max(10px, env(safe-area-inset-bottom)); inset-inline: 10px; max-width: 460px; padding: 16px 18px; border-radius: 22px; background: #fff; color: #202124; box-shadow: 0 4px 20px rgb(0 0 0 / 0.45); } .sheet .big { display: block; padding-inline-end: 40px; } .sheet p { margin: 4px 0 0; color: #5f6368; line-height: 1.4; } .shut2 { position: absolute; top: 8px; inset-inline-end: 8px; width: 44px; height: 44px; border: 0; border-radius: 50%; background: none; color: #5f6368; font-size: 1.6rem; cursor: pointer; } .acts { display: flex; gap: 8px; margin: 14px -18px 0; padding: 0 18px; overflow-x: auto; scrollbar-width: none; } .acts > * { flex: none; display: inline-flex; align-items: center; min-height: 46px; padding: 0 18px; border: 1px solid #c4d7f5; border-radius: 23px; background: none; color: #1558b0; font: 600 0.98rem var(--ui-font); text-decoration: none; cursor: pointer; } .acts .go { border-color: #1a73e8; background: #1a73e8; color: #fff; }
  .big { font: 600 1.45rem/1.2 var(--reading-font); overflow-wrap: anywhere; } .tip { margin-bottom: 0; } .there { border-color: var(--accent); margin-bottom: 16px; }
  ol, ul { list-style: none; margin: 0 0 14px; padding: 0; } ol li { display: grid; grid-template-columns: 34px 1fr auto; gap: 10px; align-items: center; min-height: 60px; border-bottom: 1px solid var(--line); } ol div { min-width: 0; } ol strong, .pass strong { display: block; font: 600 1.12rem/1.25 var(--reading-font); overflow-wrap: anywhere; } ol div span, .pass span { color: var(--muted); font-size: 0.9rem; } .n { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; border: 2px solid #ff6a33; font-weight: 700; } .act { display: flex; gap: 2px; } .act button { width: 44px; height: 44px; border: 0; background: none; color: var(--text); font-size: 1.3rem; cursor: pointer; }
  .sum { margin: 16px 0 12px; } .sum strong { display: block; font: 600 clamp(2.4rem, 12vw, 3.4rem)/1.05 var(--reading-font); } .sum span { color: var(--muted); } .roll { min-height: 66px; font-size: 1.25rem; } .gap { margin-top: 10px; }
  .pass { display: grid; grid-template-columns: 1fr auto; gap: 12px; align-items: center; padding: 10px 0; border-bottom: 1px solid var(--line); } summary { min-height: 48px; display: flex; align-items: center; color: var(--accent); font-weight: 600; cursor: pointer; } .steps li { display: grid; grid-template-columns: 34px 1fr; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--line); } .steps svg { width: 30px; height: 30px; color: var(--accent); } .steps small { display: block; color: var(--muted); }
</style>
