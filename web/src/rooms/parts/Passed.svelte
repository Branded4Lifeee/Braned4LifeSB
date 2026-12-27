<script lang="ts">
  // One thing that goes from hand to hand: a card hidden on the road, or one
  // leather Bible. Each who has it adds where, and a few words or their voice.
  import { untrack } from 'svelte';
  import qrcode from 'qrcode-generator';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { far, long, spotOf, type Spot } from '../road';
  import { sheetPage } from '../sheets.svelte';
  import world from '../content/world.json';
  import Ending from './Ending.svelte';
  import Mine from './Mine.svelte';
  import { photoOf, type Block } from '../print/plain';
  import Paper from './Paper.svelte';
  import Recorder from './Recorder.svelte';
  import Ref from './Ref.svelte';
  let { kind, path, art, words: w }: { kind: 'card' | 'bible'; path: string; art: number; words: { head: string; under: string; name: string; hint: string; first: string; start: string; here: string; send: string; found: string; next: string; print: string; safe: string } } = $props();
  const x = sheetPage(...untrack(() => [kind === 'bible' ? 'bible' : 'passed', path] as const));
  const tap = keep('tap', { kind: 'verse', verse: 'John 3:16', title: '', prayer: '', link: '' });
  let form = $state({ title: '', words: '', ref: kind === 'bible' ? '' : 'PSA 121:8' });
  let where = $state(''), spot = $state(''), say = $state(''), voice = $state.raw<Blob | null>(null), adding = $state(false), busy = $state(false), lost = $state(false), sure = $state(0), url = $state('');
  let playing = $state('');
  const s = $derived(x.p.sheet);
  const lines = $derived(s?.lines ?? []);
  const spots = $derived(lines.map((l) => ({ n: l.n, p: spotOf(l.spot) })).filter((y): y is { n: number; p: Spot } => !!y.p));
  const gone = $derived(spots.slice(1).reduce((n, y, i) => n + far(spots[i].p, y.p), 0));
  // The map: everything there is, with some room around it.
  const X = (lon: number) => lon * 0.78, Y = (lat: number) => -lat;
  const line = (r: number[]) => { let d = ''; for (let i = 0; i < r.length; i += 2) d += `${i ? 'L' : 'M'}${X(r[i]).toFixed(1)} ${Y(r[i + 1])}`; return d + 'Z'; };
  const land = world.land.map(line).join(''), states = world.state.map(line).join('');
  const box = $derived.by(() => { const xs = spots.map((y) => X(y.p.lon)), ys = spots.map((y) => Y(y.p.lat)); const [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; const span = Math.max(8, (b - a) * 1.5, (d - c) * 1.9); return { x: (a + b) / 2, y: (c + d) / 2, span }; });
  async function here() { busy = true; const p = await host.here().catch(() => null); busy = false; lost = !p; if (p) spot = `${p.lat.toFixed(1)},${p.lon.toFixed(1)}`; }
  const ready = $derived(!!x.who.name.trim() && !!where.trim());
  const add = () => x.act(async () => {
    const data = { name: x.who.name, where, spot, words: say };
    if (voice) await x.box.sing(x.p.id, s!.title, data, voice); else await x.box.write(x.p.id, s!.title, data);
    adding = false; where = spot = say = ''; voice = null;
  });
  async function hear(n: string) { playing = n; const f = await x.box.hear(x.p.id, n).catch(() => null); if (!f) { playing = ''; return; } URL.revokeObjectURL(url); url = URL.createObjectURL(f); }
  const code = $derived.by(() => { if (!s) return null; const q = qrcode(0, 'M'); q.addData(x.url); q.make(); const n = q.getModuleCount(); let d = ''; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) d += `M${b} ${a}h1v1h-1z`; return { n, d }; });
  /** The label, with the square code as a picture. */
  async function print(): Promise<Block[]> {
    const c = Object.assign(document.createElement('canvas'), { width: 800, height: 800 }), g = c.getContext('2d')!, k = 800 / (code!.n + 4);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 800, 800); g.scale(k, k); g.translate(2, 2); g.fillStyle = '#0b0908'; g.fill(new Path2D(code!.d));
    const photo = await photoOf(await new Promise<Blob>((done) => c.toBlob((b) => done(b!), 'image/png')), 800);
    return [{ k: 'h', t: s!.title, mid: true }, { k: 'p', t: w.print, mid: true }, { k: 'photo', photo, most: 200 }, ...(s!.about.words ? [{ k: 'p', t: String(s!.about.words), mid: true } as Block] : [])];
  }
  const chip = () => { tap.kind = 'link'; tap.link = x.url; setTimeout(() => host.visit('make/tap'), 60); };
</script>

{#snippet put(label: string)}
  <div class="card">
    <label>{t('Your name, or what they call you')}<input type="text" bind:value={x.who.name} maxlength="40" /></label>
    <label>{t('Town, or the name of the road')}<input type="text" bind:value={where} maxlength="80" /></label>
    <button class="btn soft" type="button" disabled={busy} onclick={here}>{spot ? t('On the map, to about ten kilometers') : t('Put it on the map, roughly')}</button>
    {#if lost}<p class="note" role="alert">{t('Your place could not be read. It works without.')}</p>{/if}
    <label>{w.next}<textarea rows="3" bind:value={say} maxlength="400"></textarea></label>
    {#if voice}<p class="good">{t('Your voice is on it.')} <button class="btn soft" onclick={() => (voice = null)}>{t('Record again')}</button></p>{:else}<p>{t('Or say it, in a minute or less:')}</p><Recorder done={(f) => (voice = f)} />{/if}
    <button class="btn wide" disabled={x.p.busy || !ready || !(say.trim() || voice)} onclick={add}>{label}</button>
  </div>
{/snippet}

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s}
  <div class="hero"><img src={host.art(art, true)} alt="" />{#if spots.length > 1}<span class="eyebrow">{t('{far} so far', { far: long(gone) })}</span>{/if}<h2>{s.title}</h2>{#if s.about.words}<p>{s.about.words}</p>{/if}</div>
  {#if s.about.ref}<Ref at={String(s.about.ref)} />{/if}
  {#if spots.length}<svg class="world" viewBox="{box.x - box.span / 2} {box.y - box.span / 2.6} {box.span} {box.span / 1.3}" role="img" aria-label={lines.map((l) => l.where).join(', ')}><path class="land" d={land} stroke-width={box.span / 420} /><path class="states" d={states} stroke-width={box.span / 700} /><path class="road" d={spots.map((y, i) => `${i ? 'L' : 'M'}${X(y.p.lon)} ${Y(y.p.lat)}`).join('')} stroke-width={box.span / 160} />{#each spots as y, i (y.n)}<circle cx={X(y.p.lon)} cy={Y(y.p.lat)} r={box.span / (i === spots.length - 1 ? 45 : 80)} />{/each}</svg>{/if}
  {#if !lines.length}<h2>{w.first}</h2>{@render put(w.start)}
  {:else if !adding}<button class="btn wide go" onclick={() => (adding = true)}>{w.found}</button>
  {:else}<h2>{w.found}</h2>{@render put(w.here)}<button class="btn soft wide gap" onclick={() => (adding = false)}>{t('Not now')}</button>{/if}
  {#if lines.length}<h2>{t('Whose hands it has been in')}</h2>{/if}
  <ol>{#each [...lines].reverse() as l (l.n)}<li><span class="when">{l.where} · {t('hand {n}', { n: lines.indexOf(l) + 1 })}</span><strong>{l.name}</strong>{#if l.words}<p>{l.words}</p>{/if}
    {#if l.sound}{#if playing === l.sound && url}<!-- svelte-ignore a11y_media_has_caption --><audio controls autoplay src={url}></audio>{:else}<button class="btn soft" onclick={() => hear(String(l.sound))}>{t('Hear {name}', { name: l.name })}</button>{/if}{/if}
    {#if l.me || s.mine}<button class="link" onclick={() => { if (sure === l.n) void x.act(() => x.box.wipe(x.p.id, l.n)); else sure = l.n; }}>{sure === l.n ? t('Tap again to take it off') : t('Take it off')}</button>{/if}</li>{/each}</ol>
  {#if s.mine && lines.length && code}
    <h2>{t('Put it on')}</h2>
    <svg class="qr" viewBox="-2 -2 {code.n + 4} {code.n + 4}" role="img" aria-label={t('A square code that opens the same page')} shape-rendering="crispEdges"><rect x="-2" y="-2" width="100%" height="100%" fill="#fff" /><path d={code.d} fill="#0b0908" /></svg>
    <Paper blocks={print} name={s.title} label={t('Print the label')} />
    <button class="btn soft wide gap" onclick={chip}>{t('Write it to a tap card')}</button>
    <button class="btn soft wide gap" onclick={() => x.send(w.send)}>{x.p.sent ? t('Copied or sent.') : t('Send the link')}</button>
  {/if}
  <p class="note">{w.safe}</p>
  <Ending sheet={s} end={x.end} back={x.back} note={t('Anyone who has the code can read it and hear it. You can take any of it off.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(art, true)} alt="" /><h2>{w.head}</h2><p>{w.under}</p></div>
  <form onsubmit={(e) => { e.preventDefault(); void x.make(form.title, { who: x.who.name, words: form.words, ref: form.ref }); }}>
    <label>{w.name}<input type="text" bind:value={form.title} maxlength="60" placeholder={w.hint} required /></label>
    <label>{t('What should whoever opens it read first?')}<textarea rows="3" bind:value={form.words} maxlength="400"></textarea></label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim()}>{t('Make it')}</button>
  </form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

<style>
  .go { min-height: 64px; font-size: 1.2rem; } .gap { margin-top: 10px; } .good { color: var(--accent); font-weight: 600; } .card { gap: 10px; }
  .world { display: block; width: 100%; aspect-ratio: 1.3; margin: 4px 0 16px; border-radius: 22px; background: radial-gradient(90% 80% at 50% 40%, #1d1912, #0b0a08); border: 1px solid color-mix(in srgb, var(--accent) 25%, transparent); } .land { fill: #17130d; stroke: #8c7a5c; } .states { fill: none; stroke: #5b4f3c; } .road { fill: none; stroke: #f0bf62; stroke-linejoin: round; } circle { fill: #f0bf62; }
  ol { list-style: none; margin: 0 0 18px; padding: 0 0 0 20px; border-inline-start: 2px solid var(--accent); } li { position: relative; display: grid; justify-items: start; gap: 4px; padding: 0 0 26px; } li::before { content: ''; position: absolute; left: -27px; top: 8px; width: 12px; height: 12px; border-radius: 50%; background: var(--accent); } li strong { font: 600 1.35rem var(--reading-font); } li p { margin: 0; white-space: pre-wrap; } .when { color: var(--muted); } audio { width: 100%; } .link { min-height: 44px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; text-decoration: underline; cursor: pointer; } .qr { display: block; width: 180px; margin: 0 auto 16px; border-radius: 12px; }
</style>
