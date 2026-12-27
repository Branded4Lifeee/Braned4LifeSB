<script lang="ts">
  // Phones round a fire: each says its own voice's lines, all on one clock.
  import { onDestroy } from 'svelte';
  import { host, t, tongue } from '../host';
  import live from '../content/livestory.json';
  import { sheetPage } from '../sheets.svelte';
  import Embers from '../parts/Embers.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  import Ref from '../parts/Ref.svelte';
  const x = sheetPage('campfire', 'world/campfire');
  const T = live.camp, VOICES = [...new Set(T.map((l) => l.who))];
  // When each line begins, in seconds, with a breath between two.
  const starts = T.reduce<number[]>((a, l, i) => [...a, i ? a[i - 1] + T[i - 1].s + 0.7 : 0], []);
  const long = starts.at(-1)! + T.at(-1)!.s;
  let now = $state(Date.now()), skew = $state(0), ready = $state(false), said = '', audio: AudioContext | null = null, on: AudioBufferSourceNode[] = [], sent = $state(false);
  const files: (AudioBuffer | null)[] = [];
  const s = $derived(x.p.sheet);
  const lines = $derived(s?.lines ?? []);
  const seat = $derived(lines.findIndex((l) => l.me));
  const at = $derived(Number(s?.about.at) || 0);
  /** The voices are dealt round; with more phones than voices, some share one. */
  const mine = $derived(seat < 0 ? [] : lines.length >= VOICES.length ? [VOICES[seat % VOICES.length]] : VOICES.filter((_, i) => i % lines.length === seat));
  const clock = $derived((now + skew - at) / 1000);
  const playing = $derived(at > 0 && clock > -9 && clock < long + 1);
  const line = $derived(starts.filter((y) => y <= clock).length - 1);
  const timer = setInterval(() => { now = Date.now(); if (x.p.id && !playing && ++n % 20 === 0) void look(); if (x.p.id && ready && at > 0 && clock < 0 && clock > -9 && said !== String(at)) begin(); }, 100);
  let n = 0;
  /** The clocks of two phones can be a second apart, so each measures itself against the server's. */
  async function look() { const a = Date.now(); await x.look().catch(() => {}); const b = Date.now(); const server = Number(x.p.sheet?.now); if (server && b - a < 1500) skew = server - (a + b) / 2; }
  async function join() {
    audio = new AudioContext(); await audio.resume();
    await x.act(async () => { if (seat < 0) await x.box.sign(x.p.id, s!.title, { name: x.who.name.trim(), voice: '1' }); });
    if (tongue() !== 'es') await Promise.all(T.map(async (_, i) => { const src = await host.sight(`fire-${i + 1}.mp3`).catch(() => null); try { files[i] = src ? await audio!.decodeAudioData(await (await fetch(src)).arrayBuffer()) : null; } catch { files[i] = null; } }));
    host.awake(true); ready = true; void look();
  }
  function begin() {
    said = String(at);
    const zero = audio!.currentTime - clock;
    T.forEach((l, i) => { if (!mine.includes(l.who)) return; const b = files[i]; if (b) { const o = audio!.createBufferSource(); o.buffer = b; o.connect(audio!.destination); o.start(Math.max(audio!.currentTime, zero + starts[i])); on.push(o); } else later.push(setTimeout(() => void host.say(l.x, undefined, 0.92).catch(() => {}), Math.max(0, (starts[i] - clock) * 1000))); });
  }
  let later: ReturnType<typeof setTimeout>[] = [];
  const light = () => x.act(async () => { await look(); await x.box.change(x.p.id, s!.title, { at: String(Math.round(Date.now() + skew + 8500)) }, s!.ends); sent = true; });
  function out() { on.forEach((o) => { try { o.stop(); } catch { /* Over. */ } }); on = []; later.forEach(clearTimeout); later = []; host.hush(); }
  onDestroy(() => { clearInterval(timer); out(); void audio?.close().catch(() => {}); host.awake(false); });
  const alone = $derived(line >= 0 && line < T.length && mine.includes(T[line].who));
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s}
  <h2 class="name">{s.title}</h2>
  {#if !ready}<p class="lead">{t('Put your phone in the circle. It becomes one of the voices.')}</p><label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label><button class="btn wide" disabled={!x.who.name.trim() || x.p.busy} onclick={join}>{t('Sit down at the fire')}</button>
  {:else}<div class="you"><span>{t('This phone is')}</span><b lang={tongue()}>{mine.join(', ') || '…'}</b><p>{t('Turn it up, and lay it on the ground facing the middle.')}</p></div>
    {#if s.mine}<button class="btn wide" disabled={x.p.busy || playing} onclick={light}>{at && !playing ? t('Tell it again') : t('Everyone is here. Begin.')}</button>{:else}<p class="note">{t('Whoever lit the fire begins the story.')}</p>{/if}{/if}
  {#if lines.length}<ul>{#each lines as l (l.n)}<li>{l.name}</li>{/each}</ul>{/if}
  <Sent {x} words={t('Come sit at the fire. Open this on your phone.')} />
  {#if s.mine}<button class="btn soft wide gap" onclick={() => x.end()}>{t('Put the fire out')}</button>{/if}<button class="btn soft wide gap" onclick={() => { out(); ready = false; x.back(); }}>{t('All my fires')}</button>
  <p class="note">{t('Everyone with the link can see the names. It erases itself the day after it is over.')}</p>
{:else if !x.p.id}
  <div class="hero"><img src={host.art(52, true)} alt="" /><h2>{t('Every phone is a voice')}</h2><p>{t('Two to eight phones in a circle, in the dark. One is the king, one is Daniel, and the lions are out there somewhere.')}</p></div>
  <button class="btn wide" disabled={x.p.busy} onclick={() => x.make(t('Daniel and the lions'), { at: '0' }, Date.now() + 864e5)}>{t('Light the fire')}</button>
  <Ref at="DAN 6:16-23" />
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

{#if playing && ready}<div class="full camp" role="dialog" aria-modal="true" aria-label={s?.title}><Embers calm={host.calm} high={alone ? 0.62 : 0.34} base={0.88} /><button class="shut" aria-label={t('Close')} onclick={() => { out(); ready = false; }}>✕</button><p class:on={alone} lang={tongue()}>{#if clock < 0}{Math.ceil(-clock)}{:else if T[line]}<small>{T[line].who}</small>{T[line].x}{/if}</p></div>{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 8px; font-size: clamp(2.1rem, 9.4vw, 3.2rem); } .gap { margin-top: 10px; } .you { display: grid; justify-items: center; gap: 4px; margin: 14px 0; padding: 28px 18px; border-radius: 26px; background: var(--accent); color: #17110a; text-align: center; } .you b { font: 600 clamp(2.4rem, 12vw, 4rem)/1.05 var(--reading-font); } .you p { margin: 6px 0 0; }
  .camp { place-items: start center; padding: 84px 24px; text-align: center; } .camp :global(canvas) { position: absolute; inset: 0; width: 100%; height: 100%; } .camp p { position: relative; margin: 0; max-width: 22ch; font: 500 clamp(1.5rem, 6vw, 2.3rem)/1.35 var(--reading-font); color: #a98d62; } .camp .on { color: #fff0cf; } .camp small { display: block; margin-bottom: 8px; color: #e2b35c; font: 600 1rem var(--ui-font); }
</style>
