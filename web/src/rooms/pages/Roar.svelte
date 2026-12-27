<script lang="ts">
  // Everyone reads one verse in the same minute, wherever they are. The
  // recordings are stacked until they sound like a stadium.
  import { onDestroy } from 'svelte';
  import { host, named, t, tongue } from '../host';
  import { passage, refFrom } from '../passage';
  import { crowd } from '../roar';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('roar', 'parish/roar');
  const soon = () => { const d = new Date(Date.now() + 864e5); d.setHours(20, 0, 0, 0); return new Date(+d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  let form = $state({ title: '', ref: 'Psalm 118:24', at: soon() }), now = $state(Date.now()), words = $state<string[]>([]), step = $state<'' | 'wait' | 'read' | 'sent' | 'no'>(''), start = $state(0), url = $state(''), mixing = $state(false), bad = $state(false), file: Blob | null = null;
  const s = $derived(x.p.sheet);
  const at = $derived(Number(s?.about.at) || 0);
  const ref = $derived(String(s?.about.ref ?? ''));
  $effect(() => { if (ref) void passage(ref, 4).then((v) => (words = v.split(/\s+/).filter(Boolean))); });
  const name = $derived(named(ref) + (/-\d+$/.exec(ref)?.[0] ?? ''));
  const clock = setInterval(() => (now = Date.now()), 50);
  // How long each word takes: longer words take longer, and a stop takes a breath.
  const marks = $derived.by(() => { let m = 0; return words.map((w) => { const a = m; m += 190 + w.length * 42 + (/[.,;:!?]/.test(w) ? 320 : 0); return a; }); });
  const long = $derived((marks.at(-1) ?? 0) + 1400);
  const lit = $derived(step === 'read' ? marks.filter((m) => now - start >= m).length - 1 : -1);
  const mine = $derived(x.mine), all = $derived((s?.lines ?? []).filter((l) => l.sound));
  const left = $derived(at - now);
  let stream: MediaStream | null = null, rec: MediaRecorder | null = null, bits: Blob[] = [], timer: ReturnType<typeof setTimeout> | undefined;
  /** The microphone is opened well before, so that nobody is late at the minute itself. */
  async function ready(to: number) {
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } }); } catch { step = 'no'; return; }
    step = 'wait'; start = to; host.awake(true);
    timer = setTimeout(go, Math.max(0, to - Date.now()));
  }
  function go() {
    if (!stream) return;
    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((y) => MediaRecorder.isTypeSupported(y));
    rec = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48_000 }); bits = [];
    rec.ondataavailable = (e) => e.data.size && bits.push(e.data);
    rec.onstop = () => { const f = new Blob(bits, { type: (rec?.mimeType || 'audio/webm').split(';')[0] }); close(); step = ''; void x.act(async () => { await x.box.voice(x.p.id, s!.title, { name: x.who.name }, f); step = 'sent'; }); };
    rec.start(); step = 'read'; navigator.vibrate?.(120);
    timer = setTimeout(() => rec?.state === 'recording' && rec.stop(), long);
  }
  function close() { clearTimeout(timer); stream?.getTracks().forEach((y) => y.stop()); stream = null; host.awake(false); }
  function stop() { if (rec) rec.onstop = null; if (rec?.state === 'recording') rec.stop(); close(); step = ''; }
  onDestroy(() => { clearInterval(clock); stop(); URL.revokeObjectURL(url); });
  async function mix() { mixing = true; bad = false; try { const got = (await Promise.all(all.slice(-80).map((l) => x.box.hear(x.p.id, String(l.sound)).catch(() => null)))).filter((f): f is Blob => !!f); if (!got.length) throw new Error(); file = await crowd(got); URL.revokeObjectURL(url); url = URL.createObjectURL(file); } catch { bad = true; } mixing = false; }
  const say = (ms: number) => { const n = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(n / 86400), h = Math.floor(n / 3600) % 24, m = Math.floor(n / 60) % 60; const two = (v: number) => String(v).padStart(2, '0'); return d ? t('{d} days, {h} hours', { d, h }) : `${h ? `${h}:` : ''}${two(m)}:${two(n % 60)}`; };
  const when = $derived(new Date(at).toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
  const remind = () => host.remind('roar', at - 5 * 6e4, t('The roar is in five minutes'), t('Open it now, and have your voice ready.')).then((ok) => (told = ok ? 'yes' : 'no')).catch(() => (told = 'no'));
  let told = $state('');
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s}
  <span class="eyebrow">{when}</span><h2 class="name">{s.title}</h2>
  <blockquote lang={tongue()}>{words.join(' ')}<cite>{name}</cite></blockquote>
  {#if step === 'no'}<p class="warn" role="alert">{t('The microphone is off. Allow it in the settings of this device, and come back.')}</p>{/if}
  {#if step === 'sent' || mine?.sound}<p class="lead good" role="status">{t('Your voice is in it.')}</p>{/if}
  {#if left > 0}<div class="clock"><b>{say(left)}</b><span>{t('Then everyone reads it at once, out loud.')}</span></div>
    <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label>
    {#if left < 10 * 6e4}<button class="btn wide" disabled={!x.who.name.trim() || x.p.busy} onclick={() => ready(at)}>{t('I am ready')}</button>{:else}<button class="btn wide" onclick={remind}>{told === 'yes' ? t('You are told five minutes before') : told === 'no' ? t('Reminders are not allowed on this device.') : t('Tell me five minutes before')}</button>{/if}
  {:else}
    {#if all.length}<p class="lead">{all.length === 1 ? t('One voice so far.') : t('{n} voices.', { n: all.length })}</p><button class="btn wide" disabled={mixing} onclick={mix}>{mixing ? t('Stacking the voices…') : t('Hear the roar')}</button>{#if bad}<p class="warn" role="alert">{t('The voices could not be joined. Check the connection and try again.')}</p>{/if}
      {#if url}<!-- svelte-ignore a11y_media_has_caption --><audio controls autoplay src={url}></audio><button class="btn soft wide" onclick={() => file && host.shareFile(file, 'roar.wav')}>{t('Save or send it')}</button>{/if}{/if}
    <label class="gap">{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label><button class="btn wide" class:soft={!!all.length} disabled={!x.who.name.trim() || x.p.busy} onclick={() => ready(Date.now() + 4000)}>{mine?.sound ? t('Read it again') : t('Add my voice now')}</button>
  {/if}
  {#if s.lines.length}<p class="who">{s.lines.map((l) => l.name).join(', ')}</p>{/if}
  <Sent {x} words={t('{when}: we all read {place} out loud in the same minute. Be there.', { when, place: name })} />
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link can hear the voices.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(69, true)} alt="" /><h2>{t('One verse, one minute, every voice')}</h2><p>{t('Pick a verse and a minute. Everyone reads it out loud where they are, and the app stacks the voices like a stadium.')}</p></div>
  <form onsubmit={(e) => { e.preventDefault(); const to = +new Date(form.at); void x.make(form.title, { ref: refFrom(form.ref), at: String(to) }, to + 7 * 864e5); }}>
    <label>{t('Name of the group')}<input type="text" bind:value={form.title} maxlength="60" required /></label><label>{t('Verse, short enough for one breath or two')}<input type="text" bind:value={form.ref} maxlength="40" required /></label><label>{t('The minute')}<input type="datetime-local" bind:value={form.at} required /></label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim() || !/:/.test(refFrom(form.ref)) || !form.at}>{t('Set the minute')}</button></form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

{#if step === 'wait' || step === 'read'}
  <div class="full roar" role="dialog" aria-modal="true" aria-label={s?.title}><button class="shut" aria-label={t('Close')} onclick={stop}>✕</button>
    {#if step === 'wait'}<div class="mid"><b class="num">{Math.max(1, Math.ceil((start - now) / 1000)) > 90 ? say(start - now) : Math.max(1, Math.ceil((start - now) / 1000))}</b><p>{t('Out loud. Louder than you think.')}</p></div>{:else}<p class="mid said" lang={tongue()}>{#each words as w, i (i)}<span class:on={i <= lit}>{w}</span>{' '}{/each}</p>{/if}</div>
{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 8px; font-size: clamp(2.2rem, 10vw, 3.4rem); } .good { color: var(--accent); } .gap { margin-top: 18px; } .who { color: var(--muted); } audio { width: 100%; margin: 12px 0; }
  blockquote { margin: 14px 0; font: 600 clamp(1.5rem, 6.4vw, 2.3rem)/1.3 var(--reading-font); text-wrap: pretty; } cite { display: block; margin-top: 8px; color: var(--accent); font: 600 1rem var(--ui-font); }
  .clock { display: grid; justify-items: center; gap: 6px; margin: 18px 0; padding: 32px 16px; border-radius: 26px; background: var(--accent); color: #17110a; text-align: center; } .clock b { font: 600 clamp(2.8rem, 15vw, 5.4rem)/1 var(--reading-font); font-variant-numeric: tabular-nums; }
  .roar { place-items: center; text-align: center; padding: 24px; background: radial-gradient(80% 60% at 50% 110%, #7a2a08, #0b0504 70%); } .num { display: block; font: 600 clamp(9rem, 50vw, 20rem)/1 var(--reading-font); font-variant-numeric: tabular-nums; } .roar p { font-size: 1.3rem; } .said { margin: 0; font: 700 clamp(2.4rem, 11.5vw, 6rem)/1.15 var(--reading-font) !important; max-width: 16ch; text-wrap: balance; } .said span { color: #6b4a34; transition: color 90ms linear; } .said .on { color: #ffd98a; }
</style>
