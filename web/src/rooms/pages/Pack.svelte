<script lang="ts">
  // Ride together: everyone with the link sees where the others are, until the
  // ride is over and all of it is erased. Roll call, gas stops, the way back,
  // a voice to the whole group, and one button for a rider who is down.
  import { onDestroy } from 'svelte';
  import { host, isoDay, msg, t } from '../host';
  import { keep } from '../keep.svelte';
  import { dial } from '../sober';
  import { shake, sound, endSound, spoken, stopSpoken } from '../aloud';
  import { sheetPage, parts, plain, type SheetLine } from '../sheets.svelte';
  import { far, follow, long, longer, mapAt, spotOf, way, wind, written, type Ridden, type Spot } from '../road';
  import Mine from '../parts/Mine.svelte';
  import Radar from '../parts/Radar.svelte';
  import Sent from '../parts/Sent.svelte';

  const x = sheetPage('pack', 'riders/pack');
  const log = keep<{ all: Ridden[] }>('ridelog', { all: [] });
  const own = keep<{ tel: string; station: boolean }>('pack', { tel: '', station: false });
  let form = $state({ title: '', note: '' });
  let show = $state(true), going = $state(false), night = $state(false), me = $state<Spot | null>(null), lost = $state(false), over = $state('');
  let talk = $state<'' | 'on' | 'sending'>(''), says = $state(''), ask = $state(false), sure = $state(false), kick = $state(-1), signal = $state(true), hear = $state(true);
  const KICK = [
    msg('Lord, we are about to roll. Keep every one of us upright. Keep the drivers around us awake. Slow us down where we need slowing. Bring the whole group home, with nobody missing. In Jesus’ name, amen.'),
    msg('Father, You know this road and what is on it. Watch the corners we cannot see. Put a hand on the new riders and the tired ones. If somebody breaks down today, make us the ones who stop. In Jesus’ name, amen.'),
    msg('Lord, for the ones who used to ride with us and do not any more, thank You. For the ones waiting at home, keep Your word to them today. Let us ride like people who belong to You. In Jesus’ name, amen.'),
  ];
  const s = $derived(x.p.sheet);
  const lines = $derived(s?.lines ?? []);
  const mine = $derived(lines.find((l) => l.me));
  // A round is a count: at the start, at every stop, at the end.
  const round = $derived(Number(s?.about.round) || 0);
  const here = $derived(lines.filter((l) => Number(l.round) >= round && round));
  const out = $derived(lines.filter((l) => !(Number(l.round) >= round)));
  const stop = $derived.by(() => { const [spot, name, at] = parts(String(s?.about.stop ?? '')); const p = spotOf(spot); return p ? { spot: p, name, at } : null; });
  const down = $derived(lines.filter((l) => l.down));
  let clock = $state(Date.now());
  const fresh = (l: SheetLine) => clock - (Number(l.seen) || 0) < 4 * 60_000;
  const others = $derived(lines.filter((l) => !l.me && spotOf(l.at)).map((l) => ({ n: l.n, name: l.name, spot: spotOf(l.at)!, down: !!l.down, old: !fresh(l) })));
  const near = $derived(me ? [...others].filter((o) => !o.old).sort((a, b) => far(me!, a.spot) - far(me!, b.spot))[0] : undefined);
  const time = (n: number) => new Date(n).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const reads = $derived(says ? lines.find((l) => l.sound === says) : undefined);

  // What I send of myself. The server answers with everyone.
  let road: [number, number][] = [], km = $state(0), began = 0, unfollow = () => {}, tick: ReturnType<typeof setInterval> | undefined, busy = false, last = Date.now();
  const data = (more: Record<string, string> = {}) => {
    const { n: _n, me: _m, at_: _a, sound: _s, ...was } = (mine ?? { name: x.who.name }) as SheetLine & Record<string, unknown>;
    const at = show && me ? written(me) : '';
    const next = { ...was, name: x.who.name, tel: dial(own.tel), at, seen: at ? String(Date.now()) : '', ...more } as Record<string, string>;
    return Object.fromEntries(Object.entries(next).filter(([, v]) => v));
  };
  async function beat(more: Record<string, string> = {}): Promise<string> {
    if (!mine || busy) return '';
    busy = true;
    try {
      const r = await x.box.at(x.p.id, mine.n, data(more));
      signal = r !== null;
      if (r === false) { finish(); x.back(); over = t('The ride is over. It has been erased for everyone.'); return ''; }
      if (r && x.p.sheet) { x.p.sheet.lines = r.lines; x.p.sheet.about = r.about; return r.ticket; }
    } finally { busy = false; }
    return '';
  }
  function begin() {
    going = true; began = Date.now(); road = []; km = 0; host.awake(true);
    unfollow = follow(12, (p) => { clock = Date.now(); if (p) { me = p; lost = false; km += longer(road, p, (clock - last) / 1000 || 12); last = clock; } else if (!me) lost = true; });
    tick = setInterval(() => { if (!talk) void beat(); }, 15_000);
    setTimeout(() => void beat(), 3000);
  }
  function finish() {
    if (!going) return;
    going = false; night = false; host.awake(false); unfollow(); clearInterval(tick); stopSpoken();
    if (km > 0.5) log.all = [{ id: `r${began}`, title: s?.title ?? t('A ride'), day: isoDay(new Date(began)), km: Math.round(km * 10) / 10, mins: Math.round((Date.now() - began) / 60_000), road: thin(road), with: lines.filter((l) => !l.me).map((l) => l.name).join(', '), note: '' }, ...log.all];
  }
  const thin = (r: [number, number][]) => { const step = Math.ceil(r.length / 400); return r.filter((_, i) => i % step === 0 || i === r.length - 1); };
  onDestroy(() => { finish(); endSound(alarm); recorder?.stream.getTracks().forEach((z) => z.stop()); });

  const join = () => x.act(async () => { const p = show ? await host.here().catch(() => null) : null; me = p; await x.box.write(x.p.id, s!.title, { name: x.who.name, tel: dial(own.tel), ...(p ? { at: written(p), seen: String(Date.now()) } : {}) }); }).then(() => { if (!x.p.bad) begin(); });
  const change = (about: Record<string, string>) => x.act(() => x.box.change(x.p.id, s!.title, { ...s!.about, ...about }));
  const count = (step: string) => change({ step, round: String(round + 1) });
  async function gas() { const p = me ?? (await host.here().catch(() => null)); if (!p) { lost = true; return; } await change({ step: 'stop', round: String(round + 1), stop: `${written(p)}|${plain(t('Gas'))}|${Date.now()}` }); }
  const iam = () => void beat({ round: String(round) }).then(() => shake(60));
  async function pray() { kick = (kick + 1) % 3; await hush(true); await spoken(`kick-${kick + 1}`, t(KICK[kick])); await hush(false); }

  // The station waits while somebody speaks.
  let soft = false;
  async function hush(on: boolean) { if (on) soft = await host.ride('soft').catch(() => false); else if (soft) { soft = false; await host.ride('loud').catch(() => false); } }

  // Talking: hold nothing, tap to start and tap to send. At most twenty seconds.
  let recorder: MediaRecorder | null = null, end: ReturnType<typeof setTimeout> | undefined;
  async function speak() {
    if (talk === 'on') return void recorder?.stop();
    if (talk) return;
    x.p.bad = '';
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { x.p.bad = t('The microphone is not allowed. Allow it in the settings of this device, and try again.'); return; }
    await hush(true);
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m));
    const bits: Blob[] = [];
    recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 24_000 });
    recorder.ondataavailable = (e) => e.data.size && bits.push(e.data);
    recorder.onstop = async () => {
      clearTimeout(end); stream.getTracks().forEach((z) => z.stop()); talk = 'sending';
      const file = new Blob(bits, { type: (mimeType ?? 'audio/webm').split(';')[0] });
      const ticket = file.size > 900 ? await beat() : '';
      const r = ticket ? await host.api('POST', `/sheets/${x.p.id}/sound/${ticket}`, file).catch(() => null) : null;
      if (r?.status !== 200) x.p.bad = t('That did not go out. Try again where there is signal.');
      talk = ''; await hush(false);
    };
    recorder.start(); talk = 'on'; shake(40);
    end = setTimeout(() => recorder?.state === 'recording' && recorder.stop(), 20_000);
  }
  // What others said, once each, one after the other.
  const heard = new Set<string>();
  let queue: string[] = [], playing = false, first = true;
  $effect(() => {
    const now = lines.filter((l) => !l.me && typeof l.sound === 'string').map((l) => String(l.sound));
    if (!s) return;
    for (const name of now) if (!heard.has(name)) { heard.add(name); if (!first && hear && going) queue.push(name); }
    first = false;
    void play();
  });
  async function play() {
    if (playing || talk || !queue.length) return;
    playing = true; await hush(true);
    while (queue.length) {
      const name = queue.shift()!; says = name;
      const file = await x.box.hear(x.p.id, name).catch(() => null);
      if (file) await new Promise<void>((done) => { const a = new Audio(URL.createObjectURL(file)); a.onended = a.onerror = () => { URL.revokeObjectURL(a.src); done(); }; void a.play().catch(() => done()); });
    }
    says = ''; playing = false; await hush(false);
  }

  // Someone is down: everyone's phone sounds until they have seen it.
  let alarm: HTMLAudioElement | null = null, seen = $state<number[]>([]);
  const cry = $derived(down.filter((l) => !l.me && !seen.includes(l.n)));
  $effect(() => { const n = cry.length; if (n && !alarm) { shake([400, 200, 400, 200, 800]); void sound('trumpet', { loop: true }).then((a) => { if (cry.length) alarm = a; else endSound(a); }); } if (!n && alarm) { endSound(alarm); alarm = null; } });
  const fell = async () => { ask = false; await beat({ down: String(Date.now()) }); if (!signal) x.p.bad = t('There is no signal. Call emergency services, or wave someone down.'); };
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if over}<p class="good" role="status">{over}</p>{/if}
{#if x.p.id && s}
  {#if !mine}
    <div class="hero"><img src={host.art(92, true)} alt="" /><span class="eyebrow">{t('{n} riding', { n: lines.length })}</span><h2>{s.title}</h2>{#if s.about.note}<p>{s.about.note}</p>{/if}</div>
    <div class="pair"><label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="24" /></label><label>{t('Your phone number, if you want')}<input type="tel" bind:value={own.tel} maxlength="24" /></label></div>
    <label class="tick"><input type="checkbox" bind:checked={show} />{t('Show the group where I am while this page is open')}</label>
    <button class="btn wide go" disabled={x.p.busy || !x.who.name.trim()} onclick={join}>{t('I am riding')}</button>
    <p class="note">{t('Everyone with the link sees your name, your number and where you are. All of it is erased when the leader ends the ride, or after a day.')}</p>
  {:else}
    {#if cry.length}<div class="full cry" role="alertdialog" aria-modal="true" aria-label={t('{name} needs help', { name: cry[0].name })}><h2>{t('{name} needs help', { name: cry[0].name })}</h2>{#if spotOf(cry[0].at) && me}<p>{t('{far}, to the {way}', { far: long(far(me, spotOf(cry[0].at)!)), way: wind(way(me, spotOf(cry[0].at)!)) })}</p>{/if}
      <div class="line even">{#if spotOf(cry[0].at)}<a class="btn" href={mapAt(spotOf(cry[0].at)!, String(cry[0].name))}>{t('Show the way')}</a>{/if}{#if cry[0].tel}<a class="btn" href="tel:{cry[0].tel}">{t('Call')}</a>{/if}</div><button class="btn soft wide" onclick={() => (seen = [...seen, cry[0].n])}>{t('I have seen it')}</button></div>{/if}
    <h2 class="name">{s.title}</h2>
    {#if !signal}<p class="warn" role="status">{t('No signal. It goes on by itself when there is some.')}</p>{/if}
    {#if lost}<p class="warn" role="alert">{t('The phone could not say where it is.')}</p>{/if}
    {#if !going}<button class="btn wide go" onclick={begin}>{t('Go on with the ride')}</button>{/if}
    <Radar me={show ? me : null} all={others} stop={stop?.spot} />
    {#if round}
      <div class="roll" class:all={!out.length}><strong>{out.length ? t('{n} of {all} are here', { n: here.length, all: lines.length }) : t('Everyone is here')}</strong>{#if out.length}<span>{t('Still missing: {names}', { names: out.map((l) => l.name).join(', ') })}</span>{/if}
        {#if !(Number(mine.round) >= round)}<button class="btn wide go" onclick={iam}>{s.about.step === 'stop' ? t('I am at the stop') : t('I am here')}</button>{/if}</div>
    {/if}
    <div class="big">
      <button class:on={talk === 'on'} disabled={talk === 'sending'} onclick={speak}><svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M6 11a6 6 0 0 0 12 0 M12 17v4" /></svg>{talk === 'on' ? t('Tap to send') : talk ? t('One moment…') : t('Talk')}</button>
      <button onclick={() => (night = true)}><svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14a8 8 0 1 1-10-10 6.5 6.5 0 0 0 10 10z" /></svg>{t('Ride screen')}</button>
      <button onclick={pray}><svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18 M7 8h10" /></svg>{t('Pray before we roll')}</button>
      <button class="red" onclick={() => (ask = true)}><svg class="ln" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 16H3z M12 10v4 M12 17v.5" /></svg>{t('I need help')}</button>
    </div>
    {#if kick >= 0}<p class="said">{t(KICK[kick])}</p>{/if}
    {#if reads}<p class="good" role="status">{t('{name} is talking', { name: reads.name })}</p>{/if}
    {#if mine.down}<div class="warn"><p>{t('The group has been told where you are. If you are hurt, call emergency services too.')}</p><button class="btn wide" onclick={() => beat({ down: '' })}>{t('I am all right now')}</button></div>{/if}
    <h2>{t('Lost the group?')}</h2>
    {#if me && near}<p>{t('Nearest to you: {name}, {far} to the {way}.', { name: near.name, far: long(far(me, near.spot)), way: wind(way(me, near.spot)) })}</p><a class="btn soft wide" href={mapAt(near.spot, near.name)}>{t('The way to {name}', { name: near.name })}</a>{:else}<p>{t('As soon as someone else shares where they are, the nearest one shows here.')}</p>{/if}
    {#if stop}<a class="btn soft wide gap" href={mapAt(stop.spot, stop.name)}>{t('Back to the last stop, {time}', { time: time(Number(stop.at)) })}</a>{/if}
    <h2>{t('Who is on it')}</h2>
    <ul>{#each lines as l (l.n)}{@const p = spotOf(l.at)}<li><div><strong>{l.name}</strong><span>{l.me ? (km ? t('You. {far} so far', { far: long(km) }) : t('You')) : p && me ? `${long(far(me, p))}${fresh(l) ? '' : `, ${t('last seen {time}', { time: time(Number(l.seen)) })}`}` : t('Not sharing where they are')}</span></div>{#if l.tel && !l.me}<a class="btn soft" href="tel:{l.tel}">{t('Call')}</a>{/if}</li>{/each}</ul>
    {#if s.mine}
      <h2>{t('For the leader')}</h2>
      <div class="cards two"><button class="card" onclick={() => count('start')}><strong>{t('Count everyone')}</strong><span>{t('Each one gets a button that says “I am here”.')}</span></button><button class="card" onclick={gas}><strong>{t('Gas stop here')}</strong><span>{t('Marks the spot, and counts them in again.')}</span></button></div>
      <button class="btn soft wide gap" onclick={() => { if (sure) { finish(); void x.end(); over = t('The ride is over. It has been erased for everyone.'); } else sure = true; }}>{sure ? t('Tap again. It is erased for everyone') : t('End the ride')}</button>
    {:else}<button class="btn soft wide gap" onclick={() => { finish(); void x.act(() => x.box.wipe(x.p.id, mine!.n)).then(x.back); }}>{t('I am leaving the ride')}</button>{/if}
    <label class="tick"><input type="checkbox" bind:checked={show} onchange={() => beat()} />{t('Show the group where I am while this page is open')}</label>
    <label class="tick"><input type="checkbox" bind:checked={hear} />{t('Play what the others say')}</label>
    <Sent {x} words={t('{ride}. Open this before we roll, and we can see each other on the road.', { ride: s.title })} />
    <p class="note">{t('Set the phone up while you are parked. The page has to stay open, so it keeps the screen awake; bring a charger. Your miles go into your own ride log.')}</p>
  {/if}
{:else if !x.p.id}
  <div class="hero"><img src={host.art(92, true)} alt="" /><h2>{t('Nobody gets left behind')}</h2><p>{t('One link for the group. You see each other until the ride is over, and then it is gone.')}</p></div>
  <form onsubmit={(e) => { e.preventDefault(); over = ''; void x.make(form.title, { note: form.note, step: 'gather', round: '0' }); }}>
    <label>{t('What do you call this ride?')}<input type="text" bind:value={form.title} maxlength="60" placeholder={t('Saturday, up the canyon')} required /></label>
    <label>{t('Where do we meet, and when?')}<input type="text" bind:value={form.note} maxlength="160" /></label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim()}>{t('Start the ride')}</button>
  </form>
  <button class="btn soft wide gap" onclick={() => host.visit('riders/wayweather')}>{t('Look at the weather first')}</button>
  <Mine list={x.box.mine} pick={(k) => { over = ''; x.p.id = k; }} />
{/if}

{#if ask}
  <div class="full ask" role="dialog" aria-modal="true" aria-label={t('I need help')}><h2>{t('Tell the group you need help?')}</h2><p>{t('It shows them where you are. It does not call an ambulance.')}</p><button class="btn wide yes" onclick={fell}>{t('Yes, tell them')}</button><a class="btn wide" href="tel:{['US', 'CA'].includes(host.country ?? 'US') ? '911' : '112'}">{t('Call emergency services')}</a><button class="btn soft wide" onclick={() => (ask = false)}>{t('No, go back')}</button></div>
{/if}
{#if night && s && mine}
  <!-- Red on black, so the eyes stay used to the dark. -->
  <div class="full dark" role="dialog" aria-modal="true" aria-label={t('Ride screen')}>
    <div class="top"><b>{round ? `${here.length} / ${lines.length}` : lines.length}</b><span>{near && me ? `${near.name} · ${long(far(me, near.spot))}` : t('riding')}</span></div>
    {#if round && !(Number(mine.round) >= round)}<button onclick={iam}>{t('I am here')}</button>{:else}<button class:on={talk === 'on'} disabled={talk === 'sending'} onclick={speak}>{talk === 'on' ? t('Tap to send') : talk ? t('One moment…') : t('Talk')}</button>{/if}
    <button class:on={own.station} onclick={async () => { own.station = !own.station; await host.ride(own.station ? 'radio' : 'stop'); }}>{own.station ? t('Station off') : t('Station')}</button>
    <button class="help" onclick={() => { night = false; ask = true; }}>{t('I need help')}</button>
    <button class="shut2" onclick={() => (night = false)}>{t('Close')}</button>
  </div>
{/if}

<style>
  .pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0 12px; } .go { min-height: 68px; font-size: 1.25rem; } .gap { margin-top: 10px; } .name { font-size: clamp(1.8rem, 8vw, 2.6rem); }
  .roll { display: grid; gap: 8px; margin: 0 0 16px; padding: 18px; border-radius: 20px; border: 1px solid var(--accent); } .roll strong { font: 600 1.6rem var(--reading-font); } .roll.all { background: var(--accent); color: var(--base); }
  .big { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 0 0 14px; } .big button { display: grid; justify-items: center; align-content: center; gap: 8px; min-height: 116px; padding: 10px; border: 1px solid var(--line); border-radius: 20px; background: var(--surface); color: var(--text); font: 600 1.1rem/1.2 var(--ui-font); cursor: pointer; transition: transform 160ms var(--ease-out); } .big button:active { transform: scale(0.97); } .big svg { width: 34px; height: 34px; color: var(--accent); } .big .on { background: var(--accent); color: var(--base); } .big .on svg { color: inherit; } .big .red { border-color: #e2562f; } .big .red svg { color: #e2562f; }
  .said { font: 1.2rem/1.5 var(--reading-font); } .good { color: var(--accent); font-weight: 600; }
  ul { list-style: none; margin: 0; padding: 0; } li { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 62px; border-bottom: 1px solid var(--line); } li div { display: grid; } li span { color: var(--muted); }
  .cry { align-content: center; gap: 16px; padding: 28px; background: #7a2b16; color: #fff3e6; } .cry h2 { margin: 0; border: 0; color: inherit; font-size: 2.2rem; } .cry p { margin: 0; font-size: 1.2rem; }
  .ask { align-content: center; gap: 14px; padding: 28px; } .ask h2 { font-size: 2rem; color: #f6ecd8; } .ask .yes { background: #e2562f; color: #170a04; min-height: 84px; font-size: 1.4rem; }
  .dark { grid-template-rows: auto; grid-auto-rows: 1fr; gap: 10px; padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom)); background: #000; color: #ff5a3c; } .dark .top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 4px 8px; font-size: 1.3rem; } .dark .top b { font: 700 3rem var(--ui-font); font-variant-numeric: tabular-nums; } .dark button { border: 2px solid #6d1f10; border-radius: 28px; background: #160402; color: #ff5a3c; font: 700 clamp(1.8rem, 9vw, 3rem) var(--ui-font); cursor: pointer; } .dark .on { background: #6d1f10; color: #ffd9cf; } .dark .help { background: #6d1f10; color: #ffd9cf; } .dark .shut2 { font-size: 1.4rem; max-height: 72px; align-self: end; }
</style>
