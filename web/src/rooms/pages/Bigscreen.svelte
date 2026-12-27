<script lang="ts">
  // Photos from everybody's phones on one big screen, each after a leader's yes.
  import { onDestroy } from 'svelte';
  import qrcode from 'qrcode-generator';
  import { host, named, t, tongue } from '../host';
  import { smaller } from '../give.svelte';
  import { passage, refFrom } from '../passage';
  import { sheetPage, type SheetLine } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('photos', 'parish/bigscreen');
  let form = $state({ title: '', words: '', ref: '' }), words = $state(''), file = $state.raw<Blob | null>(null), look = $state(''), sent = $state(false), ok = $state(false), on = $state(false), at = $state(0);
  let urls = $state<Record<string, string>>({});
  const asked = new Set<string>();
  const s = $derived(x.p.sheet);
  const all = $derived((s?.lines ?? []).filter((l) => l.sound));
  const wait = $derived(all.filter((l) => !l.ok)), shown = $derived(all.filter((l) => l.ok));
  $effect(() => { for (const l of all) { const n = String(l.sound); if (asked.has(n)) continue; asked.add(n); void x.box.hear(x.p.id, n).then((f) => { if (f) urls[n] = URL.createObjectURL(f); else asked.delete(n); }).catch(() => asked.delete(n)); } });
  onDestroy(() => { Object.values(urls).forEach((u) => URL.revokeObjectURL(u)); URL.revokeObjectURL(look); clearInterval(turn); clearInterval(fresh); host.awake(false); });
  async function pick(from: 'camera' | 'album') { const f = await host.photo(from).catch(() => null); if (!f) return; file = await smaller(f, 1600).catch(() => null); URL.revokeObjectURL(look); look = file ? URL.createObjectURL(file) : ''; sent = false; }
  const send = () => x.act(async () => { await x.box.sing(x.p.id, s!.title, { name: x.who.name, words }, file!); file = null; look = words = ''; sent = true; ok = false; });
  const yes = (l: SheetLine) => x.act(() => x.box.note(x.p.id, l.n, { ok: l.ok ? '' : '1' }));
  let turn: ReturnType<typeof setInterval> | undefined, fresh: ReturnType<typeof setInterval> | undefined;
  function show() { on = true; at = 0; host.awake(true); turn = setInterval(() => at++, 7000); fresh = setInterval(() => void x.look().catch(() => {}), 10_000); void document.documentElement.requestFullscreen?.().catch(() => {}); }
  function shut() { on = false; host.awake(false); clearInterval(turn); clearInterval(fresh); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); }
  // The newest first, then around again, with the verse now and then.
  const reel = $derived([...shown].reverse().filter((l) => urls[String(l.sound)]));
  const slide = $derived(reel.length ? at % (reel.length + (s?.about.ref ? 1 : 0)) : 0);
  const code = $derived.by(() => { if (!s) return null; const q = qrcode(0, 'M'); q.addData(x.url); q.make(); const n = q.getModuleCount(); let d = ''; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) d += `M${b} ${a}h1v1h-1z`; return { n, d }; });
</script>

{#snippet qr()}{#if code}<svg class="qr" viewBox="-2 -2 {code.n + 4} {code.n + 4}" role="img" aria-label={t('A square code that opens the same page')} shape-rendering="crispEdges"><rect x="-2" y="-2" width="100%" height="100%" fill="#fff" /><path d={code.d} fill="#0b0908" /></svg>{/if}{/snippet}

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s}
  <h2 class="name">{s.title}</h2>{#if s.about.words}<p class="lead">{s.about.words}</p>{/if}
  {#if s.mine}
    <button class="btn wide" onclick={show}>{t('Show it on the big screen')}</button><p class="note">{t('Open this page on the phone or laptop that is plugged into the screen, or cast this phone to it.')}</p>
    <h2>{t('Waiting for your yes')}</h2>
    <div class="grid">{#each wait as l (l.n)}<figure>{#if urls[String(l.sound)]}<img src={urls[String(l.sound)]} alt={t('A photo from {name}', { name: l.name })} />{/if}<figcaption>{l.name}{#if l.words}<span>{l.words}</span>{/if}</figcaption><div class="line even"><button class="btn" onclick={() => yes(l)}>{t('Yes')}</button><button class="btn soft" onclick={() => x.act(() => x.box.unsign(x.p.id, l.n))}>{t('No')}</button></div></figure>{:else}<p class="note">{t('Nothing is waiting.')}</p>{/each}</div>
    {#if shown.length}<h2>{t('On the screen')}</h2><div class="grid small">{#each shown as l (l.n)}<figure>{#if urls[String(l.sound)]}<img src={urls[String(l.sound)]} alt={t('A photo from {name}', { name: l.name })} />{/if}<button class="link" onclick={() => yes(l)}>{t('Take it off')}</button></figure>{/each}</div>{/if}
  {:else if sent}<p class="lead good" role="status">{t('It is with the leader. If they say yes, watch the screen.')}</p>{/if}
  <h2>{t('Send a photo')}</h2>
  {#if look}<img class="mine" src={look} alt={t('Your photo')} />{/if}
  <div class="line even"><button class="btn" class:soft={!!look} onclick={() => pick('camera')}>{t('Take a photo')}</button><button class="btn soft" onclick={() => pick('album')}>{t('Pick one')}</button></div>
  {#if look}<label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label><label>{t('A few words under it')}<input type="text" bind:value={words} maxlength="80" /></label><label class="tick"><input type="checkbox" bind:checked={ok} />{t('Everyone in it is fine with being on the screen. For a child, the parent said yes.')}</label><button class="btn wide" disabled={x.p.busy || !ok || !x.who.name.trim()} onclick={send}>{t('Send it to the leader')}</button>{/if}
  <div class="gap"><Sent {x} words={t('Send your photos to the big screen:')} /></div>
  <Ending sheet={s} end={x.end} back={x.back} note={t('Photos carry no place and no time. All of them are erased when it is over.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(61, true)} alt="" /><h2>{t('Their photos, your yes')}</h2><p>{t('Everyone sends photos from their own phone. Nothing reaches the screen before you say so.')}</p></div>
  <form onsubmit={(e) => { e.preventDefault(); void x.make(form.title, { words: form.words, ref: refFrom(form.ref) }, Date.now() + 3 * 864e5); }}>
    <label>{t('What is it called?')}<input type="text" bind:value={form.title} maxlength="60" required /></label><label>{t('What should they send?')}<input type="text" bind:value={form.words} maxlength="160" placeholder={t('Your bike, your people, your road here')} /></label><label>{t('A verse to show in between')}<input type="text" bind:value={form.ref} maxlength="40" placeholder="Psalm 133:1" /></label>
    <button class="btn wide" disabled={x.p.busy || !form.title.trim() || (!!form.ref.trim() && !refFrom(form.ref))}>{t('Make the page')}</button></form>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

{#if on && s}
  <div class="full wall" role="dialog" aria-modal="true" aria-label={s.title}><button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    {#if reel.length && slide < reel.length}{#key `${slide}.${reel[slide].n}`}<img class="pic" src={urls[String(reel[slide].sound)]} alt="" /><div class="cap"><strong>{reel[slide].words || reel[slide].name}</strong>{#if reel[slide].words}<span>{reel[slide].name}</span>{/if}</div>{/key}
    {:else if reel.length}{#await passage(String(s.about.ref), 6) then v}<div class="verse" lang={tongue()}><p>{v}</p><span>{named(String(s.about.ref))}</span></div>{/await}
    {:else}<div class="verse"><p>{s.title}</p><span>{s.about.words}</span></div>{/if}
    <div class="corner">{@render qr()}<span>{t('Send yours')}</span></div></div>
{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 8px; font-size: clamp(2.2rem, 10vw, 3.4rem); } .good { color: var(--accent); } .gap { margin-top: 14px; } .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; } .grid.small { grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); } figure { margin: 0; } figure img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 16px; background: var(--surface); } figcaption { display: grid; margin: 8px 0; font-weight: 600; } figcaption span { color: var(--muted); font-weight: 400; } .link { min-height: 44px; padding: 0; border: 0; background: none; color: var(--muted); font: inherit; text-decoration: underline; cursor: pointer; } .mine { display: block; width: 100%; max-height: 60vh; object-fit: contain; border-radius: 16px; margin-bottom: 12px; }
  .wall { overflow: hidden; place-items: center; background: #050403; } .pic { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; animation: in 900ms ease-out; } @keyframes in { from { opacity: 0; transform: scale(1.03); } } @media (prefers-reduced-motion: reduce) { .pic { animation: none; } } .cap { position: absolute; left: 0; right: 0; bottom: 0; display: grid; padding: 90px 4vw 3.4vh; background: linear-gradient(transparent, rgb(0 0 0 / 0.82)); } .cap strong { font: 600 clamp(1.6rem, 4.4vw, 4.4rem)/1.1 var(--reading-font); max-width: 74%; } .cap span { font-size: clamp(1rem, 2vw, 2rem); color: #e2b35c; }
  .verse { padding: 0 8vw; text-align: center; } .verse p { margin: 0 0 20px; font: 600 clamp(1.8rem, 5.4vw, 5.4rem)/1.2 var(--reading-font); text-wrap: balance; } .verse span { color: #e2b35c; font-size: clamp(1.1rem, 2.4vw, 2.4rem); } .corner { position: absolute; right: 3vw; bottom: 3vh; display: grid; justify-items: center; gap: 6px; font-weight: 600; } .qr { width: clamp(84px, 12vw, 190px); border-radius: 8px; display: block; }
</style>
