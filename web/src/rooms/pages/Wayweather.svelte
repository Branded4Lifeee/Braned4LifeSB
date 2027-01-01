<script lang="ts">
  // The weather on the road, hour by hour: not where you start, but where you
  // will be at that hour.
  import { host, isoDay, put, recall, t } from '../host';
  import { NO_PLAN } from '../nav';
  import { keep } from '../keep.svelte';
  import { along, hourAt, inMiles, minds, way, wind, type Hour, type Leg, type Stop } from '../road';
  import Town from '../parts/Town.svelte';
  const s = keep<{ stops: (Stop | null)[]; speed: number; /** The real road, from the church directory, until a town is changed. */ line: { name: string; lat: number; lon: number; secs: number }[] | null }>('wayweather', { stops: [null, null], speed: inMiles() ? 55 : 85, line: null });
  const soon = new Date(Date.now() + 36e5);
  let day = $state(isoDay(soon)), time = $state(`${String(soon.getHours()).padStart(2, '0')}:00`);
  let legs = $state<(Leg & { h: Hour | null; mind: string[] })[]>([]), busy = $state(false), bad = $state('');
  const miles = inMiles();
  const last = isoDay(new Date(Date.now() + 8 * 864e5));
  const stops = $derived(s.stops.filter((x): x is Stop => !!x));
  const set = (i: number, x: Stop | null) => { s.stops = s.stops.map((y, k) => (k === i ? x : y)); s.line = null; legs = []; };
  const heat = (c: number) => (miles ? `${Math.round((c * 9) / 5 + 32)}°F` : `${Math.round(c)}°C`);
  const blow = (ms: number) => (miles ? t('{n} mph', { n: Math.round(ms * 2.237) }) : t('{n} km/h', { n: Math.round(ms * 3.6) }));
  async function look() {
    busy = true; bad = ''; legs = [];
    const leave = +new Date(`${day}T${time}`), line = s.line;
    const all = line ? line.map((l, i) => ({ name: l.name, lat: l.lat, lon: l.lon, at: leave + l.secs * 1000, to: way(line[i && i === line.length - 1 ? i - 1 : i], line[i === line.length - 1 ? i : i + 1]) })) : along(stops, leave, s.speed * (miles ? 1.609344 : 1));
    const got = await Promise.all(all.map((l) => host.api('GET', `/way/weather?at=${l.lat.toFixed(2)},${l.lon.toFixed(2)}`).catch(() => null)));
    busy = false;
    if (!got.some((r) => r?.status === 200)) { bad = t('The forecast could not be read. Try again in a moment.'); return; }
    legs = all.map((l, i) => { const h = got[i]?.status === 200 ? hourAt(got[i]!.data.hours, l.at) : null; return { ...l, h, mind: h ? minds(h, l.to) : [] }; });
  }
  /** On to the directions in the church directory. */
  function drive() { put('road.plan', { ...NO_PLAN, ...recall<object>('road.plan', {}), from: null, stops: stops.slice(1).map((x) => ({ ...x })) }); put('road.open', true); setTimeout(() => host.visit('riders/findchurch'), 300); }
  const bads = $derived(legs.filter((l) => l.mind.length));
  const clock = (n: number) => new Date(n).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const RAIN = 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', SUN = 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2', CLOUD = 'M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11-1 4.5 4.5 0 0 0 1 9z', STORM = 'M13 3L6 13h5l-1 8 8-11h-6z', SNOW = 'M12 3v18 M4 8l16 8 M20 8L4 16';
  const icon = (h: Hour) => (/thunder/.test(h.sky) ? STORM : /snow|sleet/.test(h.sky) ? SNOW : h.rain >= 0.1 || /rain/.test(h.sky) ? RAIN : /clear|fair/.test(h.sky) ? SUN : CLOUD);
</script>

<div class="hero"><img src={host.art(64, true)} alt="" /><h2>{t('Know the sky before you roll')}</h2><p>{t('Put in the road. It shows the rain, the wind and the cold at each place, at the hour you get there.')}</p></div>
{#each s.stops as x, i (i)}<Town label={i === 0 ? t('From') : i === s.stops.length - 1 ? t('To') : t('By way of')} town={x} chosen={(y) => set(i, y)} off={i > 0 && i < s.stops.length - 1 ? () => { s.stops = s.stops.filter((_, k) => k !== i); s.line = null; legs = []; } : undefined} />{/each}
{#if s.stops.length < 7}<button class="btn soft wide" onclick={() => { s.stops = [...s.stops.slice(0, -1), null, s.stops.at(-1)!]; s.line = null; }}>{t('Add a town on the way')}</button>{/if}
<div class="three"><label>{t('Day')}<input type="date" bind:value={day} min={isoDay()} max={last} /></label><label>{t('Leaving at')}<input type="time" bind:value={time} /></label>{#if !s.line}<label>{miles ? t('Miles an hour') : t('Kilometers an hour')}<input type="number" bind:value={s.speed} min="15" max="130" inputmode="numeric" /></label>{/if}</div>{#if s.line}<p class="note">{t('Along the road you planned, at the speed of its roads.')}</p>{/if}
<button class="btn wide go" disabled={busy || stops.length < 2 || !day || !time || !s.speed} onclick={look}>{busy ? t('One moment…') : t('Show me the road')}</button>
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}

{#if legs.length}
  <div class="sum" class:ok={!bads.length} role="status"><h2>{bads.length ? t(bads[0].mind[0]) : t('A good day to ride')}</h2><p>{bads.length ? t('Around {time}. {n} of {all} places on the way need care.', { time: clock(bads[0].at), n: bads.length, all: legs.length }) : t('No rain, no hard wind and no ice on the way, as far as anyone can tell now.')}</p></div>
  <ol>{#each legs as l, i (i)}<li class:bad={l.mind.length} class:town={l.name}>
    <time>{clock(l.at)}</time>
    <div class="what"><strong>{l.name || t('on the road')}</strong>{#if l.h}<span>{heat(l.h.temp)} · {t('wind {speed} from the {way}', { speed: blow(l.h.wind), way: wind(l.h.from) })}{#if l.h.rain >= 0.1}{' · '}{miles ? t('{n} inches of rain an hour', { n: (l.h.rain / 25.4).toFixed(2) }) : t('{n} mm of rain an hour', { n: l.h.rain })}{/if}</span>{#each l.mind as m (m)}<b>{t(m)}</b>{/each}{:else}<span>{t('No forecast that far ahead yet')}</span>{/if}</div>
    {#if l.h}<svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d={icon(l.h)} /></svg>{/if}</li>{/each}</ol>
  <p class="note">{s.line ? t('A forecast can be wrong; look up before you look down.') : t('The places between towns are on a straight line, so mountain roads can differ. A forecast can be wrong; look up before you look down.')}</p>
  <button class="btn wide gap" onclick={drive}>{t('Take me there')}</button>
  <button class="btn soft wide" onclick={() => host.share([`${stops[0].name} – ${stops.at(-1)!.name}`, ...legs.filter((l) => l.name || l.mind.length).map((l) => `${clock(l.at)} ${l.name || t('on the road')}: ${l.h ? [heat(l.h.temp), ...l.mind.map((m) => t(m))].join('. ') : ''}`)].join('\n'))}>{t('Send it to the group')}</button>
{/if}
<p class="note">{t('Your towns stay on this device. The forecast is asked for without your name.')} {t('Weather from MET Norway, town names from GeoNames.')}</p>

<style>
  .three { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 0 12px; margin-top: 14px; } .go { min-height: 60px; } .gap { margin-bottom: 10px; }
  .sum { margin: 22px 0 8px; padding: 20px; border-radius: 22px; background: #7a2b16; color: #fff3e6; } .sum.ok { background: var(--accent); color: var(--base); } .sum h2 { margin: 0 0 6px; border: 0; padding: 0; color: inherit !important; } .sum p { margin: 0; }
  ol { list-style: none; margin: 0; padding: 0; } li { position: relative; display: grid; grid-template-columns: 78px 1fr 34px; gap: 14px; align-items: start; padding: 14px 0; } li::before { content: ''; position: absolute; left: 83px; top: 0; bottom: 0; width: 2px; background: var(--line); } li.bad::before { background: #e2562f; } time { color: var(--muted); font-variant-numeric: tabular-nums; } .what { display: grid; gap: 2px; padding-inline-start: 8px; } .what strong { color: var(--muted); font-weight: 500; } .town strong { color: var(--text); font: 600 1.25rem var(--reading-font); } .what span { color: var(--muted); } .what b { color: #ff8a66; } :global([data-theme='light']) .what b { color: #a8320f; } svg { width: 30px; height: 30px; color: var(--accent); }
</style>
