<script lang="ts">
  // A chapter said by a whole group, one verse each, joined into one recording.
  import { onDestroy } from 'svelte';
  import { host, named, t, tongue } from '../host';
  import { sheetPage, type SheetLine } from '../sheets.svelte';
  import { wav } from '../../lib/siege/voice/sound';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Recorder from '../parts/Recorder.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('chain', 'riders/chain');
  let book = $state(host.books.find((b) => b.code === 'PSA')?.id ?? 1), chapter = $state(23), title = $state('');
  let from = $state(1), to = $state(6), count = $state(6);
  $effect(() => { void host.verses(book, chapter).then((v) => { count = v.at(-1)?.n ?? 1; from = 1; to = Math.min(60, count); }); });
  let open = $state(0), url = $state(''), file: Blob | null = null, joining = $state(false), noJoin = $state(false);
  const ref = $derived(String(x.p.sheet?.about.ref ?? ''));
  const text = $derived.by(async () => { const m = /^(\w{3}) (\d+)$/.exec(ref); const b = m && host.books.find((y) => y.code === m[1]); return new Map((b ? await host.verses(b.id, Number(m![2])) : []).map((v) => [v.n, v.text])); });
  const all = $derived(((x.p.sheet?.about.parts ?? []) as string[]).map(Number));
  const by = $derived(new Map((x.p.sheet?.lines ?? []).map((l) => [Number(l.part), l])));
  const ready = $derived(all.filter((n) => by.get(n)?.sound));
  const make = (e: Event) => { e.preventDefault(); const code = host.books.find((b) => b.id === book)!.code; const list = Array.from({ length: Math.min(60, to - from + 1) }, (_, i) => String(from + i)); void x.make(title.trim() || named(`${code} ${chapter}`), { ref: `${code} ${chapter}`, parts: list }, Date.now() + 30 * 864e5); };
  let sound: HTMLAudioElement | null = null;
  async function hear(l: SheetLine) { const f = await x.box.hear(x.p.id, String(l.sound)); if (!f) return; sound?.pause(); const u = URL.createObjectURL(f); sound = new Audio(u); sound.onended = () => URL.revokeObjectURL(u); void sound.play().catch(() => {}); }
  onDestroy(() => { sound?.pause(); URL.revokeObjectURL(url); });
  /** Every verse at the same loudness, a breath between them. */
  async function join() {
    joining = true; noJoin = false;
    try {
      const rate = 32_000, bits: Float32Array[] = [], ear = new OfflineAudioContext(1, 1, rate);
      for (const n of ready) {
        const f = await x.box.hear(x.p.id, String(by.get(n)!.sound));
        if (!f) throw new Error();
        const got = (await ear.decodeAudioData(await f.arrayBuffer())).getChannelData(0);
        let a = 0, b = got.length - 1;
        while (a < b && Math.abs(got[a]) < 0.015) a++;
        while (b > a && Math.abs(got[b]) < 0.015) b--;
        const cut = got.slice(Math.max(0, a - rate * 0.12), Math.min(got.length, b + rate * 0.2));
        const top = cut.reduce((m, v) => Math.max(m, Math.abs(v)), 0.05);
        bits.push(cut.map((v) => (v * 0.85) / top), new Float32Array(rate * 0.35));
      }
      const out = new Float32Array(bits.reduce((n, b) => n + b.length, 0));
      let at = 0;
      for (const b of bits) { out.set(b, at); at += b.length; }
      URL.revokeObjectURL(url);
      file = wav(out, rate);
      url = URL.createObjectURL(file);
    } catch { noJoin = true; }
    joining = false;
  }
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && x.p.sheet}
  {@const s = x.p.sheet}
  <h2 class="name">{s.title}</h2>
  <p class="lead">{t('{n} of {all} verses are in.', { n: ready.length, all: all.length })}</p>
  <div class="bar"><i style="width:{(100 * ready.length) / Math.max(1, all.length)}%"></i></div>
  {#if ready.length}<button class="btn wide top" disabled={joining} onclick={join}>{joining ? t('Joining the voices…') : ready.length === all.length ? t('Join it into one') : t('Join what is here so far')}</button>{/if}
  {#if noJoin}<p class="warn" role="alert">{t('The voices could not be joined. Check the connection and try again.')}</p>{/if}
  {#if url}<audio controls src={url}></audio><button class="btn soft wide" onclick={() => file && host.shareFile(file, `${ref.replace(/ /g, '-')}.wav`)}>{t('Save or send it')}</button>{/if}
  <div class="top"><Sent {x} words={t('Say one verse of {chapter} with us. Pick one that is open:', { chapter: named(ref) })} /></div>
  <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label>
  {#await text then words}<ol>{#each all as n (n)}{@const l = by.get(n)}<li class:in={l?.sound}>
    <p lang={tongue()}><sup>{n}</sup> {words.get(n) ?? ''}</p>
    <div class="line">{#if l}<b>{l.name}</b>{#if l.sound}<button class="btn soft" onclick={() => hear(l)}>{t('Hear it')}</button>{/if}{/if}
      {#if !l || l.me || !l.sound && s.mine}<button class="btn" class:soft={!!l} disabled={!x.who.name.trim()} aria-expanded={open === n} onclick={() => (open = open === n ? 0 : n)}>{l?.sound ? t('Say it again') : t('I will say this one')}</button>{/if}
      {#if l && (l.me || s.mine)}<button class="btn soft" onclick={() => x.act(() => x.box.wipe(x.p.id, l.n))}>{t('Take it out')}</button>{/if}</div>
    {#if open === n}<Recorder busy={x.p.busy} done={(f, secs) => { if (secs > 60) { x.p.bad = t('That is over a minute. Say only this verse.'); return; } void x.act(async () => { await x.box.sing(x.p.id, s.title, { name: x.who.name, part: String(n) }, f, l?.me ? l.n : undefined); open = 0; }); }} />{/if}
  </li>{/each}</ol>{/await}
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link can hear the voices. Grown-ups only, please: children’s voices belong on your own family’s phone.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(66)} alt="" /><h2>{t('One chapter, every voice')}</h2><p>{t('Each one says a verse on their own phone. Then you hear the whole chapter, passed from hand to hand.')}</p></div>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
  <form onsubmit={make}>
    <div class="pair"><label>{t('Book')}<select bind:value={book} onchange={() => (chapter = 1)}>{#each host.books as b (b.id)}<option value={b.id}>{b.name}</option>{/each}</select></label><label>{t('Chapter')}<select bind:value={chapter}>{#each { length: host.books.find((b) => b.id === book)?.chapters ?? 1 } as _, i (i)}<option value={i + 1}>{i + 1}</option>{/each}</select></label></div>
    <div class="pair even"><label>{t('From verse')}<input type="number" min="1" max={count} bind:value={from} /></label><label>{t('To verse')}<input type="number" min={from} max={Math.min(count, from + 59)} bind:value={to} /></label></div>
    <label>{t('Name of the list')}<input type="text" bind:value={title} maxlength="60" placeholder={t('For Ray, in the hospital')} /></label>
    <button class="btn wide" disabled={x.p.busy || !(to >= from) || to - from > 59}>{t('Start the chain')}</button>
  </form>
{/if}

<style>
  .name { font-size: clamp(1.9rem, 8vw, 2.8rem); } .top { margin-top: 14px; } audio { width: 100%; margin: 14px 0; } .pair { display: grid; grid-template-columns: 2fr 1fr; gap: 10px; } .pair.even { grid-template-columns: 1fr 1fr; }
  ol { list-style: none; margin: 14px 0; padding: 0; } li { padding: 14px 0; border-bottom: 1px solid var(--line); } li p { margin: 0; font: 1.12rem/1.55 var(--reading-font); color: var(--muted); } li.in p { color: var(--text); } sup { color: var(--accent); font: 600 0.72rem var(--ui-font); }
</style>
