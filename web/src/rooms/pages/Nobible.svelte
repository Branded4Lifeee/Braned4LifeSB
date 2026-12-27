<script lang="ts">
  // A week without. The Bible page is shut, and the group writes a chapter
  // down from what they know by heart. At the end it is laid beside the text.
  import { onDestroy } from 'svelte';
  import { host, named, placeOf, t, tongue } from '../host';
  import { refFrom } from '../passage';
  import { sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Sent from '../parts/Sent.svelte';
  const x = sheetPage('recall', 'world/nobible');
  let form = $state({ title: '', ref: 'Psalm 23' }), gone = $state(0), now = $state(Date.now()), at = $state<number | null>(null), words = $state(''), many = $state(0), real = $state<Record<number, string>>({}), off = $state(false);
  void host.taken().then((n) => (gone = n));
  const tick = setInterval(() => (now = Date.now()), 10_000);
  onDestroy(() => clearInterval(tick));
  const s = $derived(x.p.sheet);
  const n = $derived(Number(s?.about.many) || 0);
  const over = $derived(!!s && now >= Number(s.about.day));
  /** The newest writing of each verse. */
  const have = $derived.by(() => { const m: Record<number, { name: string; words: string; me: boolean; n: number }[]> = {}; for (const l of s?.lines ?? []) (m[+String(l.verse)] ??= []).unshift({ name: l.name, words: String(l.words), me: l.me, n: l.n }); return m; });
  const full = $derived(Object.keys(have).length);
  const ref = $derived(refFrom(form.ref));
  $effect(() => { const p = placeOf(ref); many = 0; if (p) void host.verses(p.book, p.chapter).then((v) => (many = v.length)); });
  $effect(() => { if (over && s) { const p = placeOf(String(s.about.ref)); if (p) void host.verses(p.book, p.chapter).then((v) => (real = Object.fromEntries(v.map((y) => [y.n, y.text])))); } });
  const bare = (w: string) => w.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
  /** The text, with the words that somebody remembered marked. */
  const beside = (text: string, mine: string) => { const pool = new Map<string, number>(); for (const w of mine.split(/\s+/).map(bare)) pool.set(w, (pool.get(w) ?? 0) + 1); return text.split(/\s+/).filter(Boolean).map((w) => { const k = bare(w), c = pool.get(k) ?? 0; if (c > 0) pool.set(k, c - 1); return { w, hit: c > 0 }; }); };
  const laid = $derived(over ? Object.entries(real).map(([v, text]) => ({ v: +v, by: have[+v]?.[0]?.name ?? '', words: (have[+v] ?? []).map((h) => beside(text, h.words)).sort((a, b) => b.filter((w) => w.hit).length - a.filter((w) => w.hit).length)[0] ?? beside(text, '') })) : []);
  const share = $derived.by(() => { const all = laid.flatMap((l) => l.words); return all.length ? Math.round((all.filter((w) => w.hit).length / all.length) * 100) : 0; });
  const left = $derived.by(() => { const h = Math.max(0, Math.ceil((Number(s?.about.day) - now) / 36e5)); return h > 48 ? t('{n} days left', { n: Math.round(h / 24) }) : t('{n} hours left', { n: h }); });
  async function take(until: number) { gone = await host.taken(until).catch(() => 0); off = until > 0 && !gone; }
  const write = (e: Event) => { e.preventDefault(); const v = at!; const mine = have[v]?.find((h) => h.me); void x.act(async () => { await x.box.write(x.p.id, s!.title, { name: x.who.name, verse: String(v), words }, mine?.n); at = null; words = ''; }); };
</script>

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if gone > now}<div class="card"><b>{t('Your Bible is taken away')}</b><p>{t('The Bible page is shut on this device. You have what you carry in you.')}</p><button class="btn wide" onclick={() => take(0)}>{t('Give it back now')}</button></div>{/if}
{#if x.p.id && s}
  <span class="eyebrow top">{over ? t('The week is over') : left}</span><h2 class="name">{named(String(s.about.ref))}</h2>
  {#if over}
    <div class="sum"><b>{share}%</b><span>{t('of the words were still there, in the people.')}</span></div>
    {#each laid as l (l.v)}<p class="v" lang={tongue()}><sup>{l.v}</sup>{#each l.words as w, i (i)}<span class:hit={w.hit}>{w.w}</span>{' '}{/each}{#if l.by}<small lang={undefined}>{l.by}</small>{/if}</p>{/each}
    <p class="lead">{t('In some countries this is no game. People there have written whole books of it down from memory. Pray for them tonight.')}</p>
  {:else}
    <p class="lead">{full === n ? t('Every verse has something in it. Read them, and make them better.') : t('{n} of {all} verses have something in them.', { n: full, all: n })}</p>
    <label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label>
    <ol>{#each { length: n } as _, i (i)}{@const v = i + 1}<li value={v}>{#each have[v] ?? [] as h (h.n)}<p>{h.words} <small>{h.name}</small></p>{/each}
      {#if at === v}<form onsubmit={write}><label>{t('Verse {n}, as well as you remember it', { n: v })}<textarea rows="3" maxlength="380" bind:value={words} required></textarea></label><button class="btn wide" disabled={x.p.busy || !words.trim() || !x.who.name.trim()}>{t('Write it down')}</button></form>
      {:else}<button class="btn soft" onclick={() => { at = v; words = have[v]?.find((h) => h.me)?.words ?? ''; }}>{have[v]?.some((h) => h.me) ? t('Change mine') : have[v] ? t('I remember it differently') : t('I know this one')}</button>{/if}</li>{/each}</ol>
    <p class="note">{t('No looking it up. Half a verse is worth writing.')}</p>
    {#if gone <= now}<button class="btn wide" onclick={() => take(Number(s!.about.day))}>{t('Take my Bible away until then')}</button><p class="note">{t('It shuts the Bible page on this device. One tap here or there brings it back at any time.')}</p>{/if}
    {#if off}<p class="warn" role="alert">{t('That did not work on this device.')}</p>{/if}
  {/if}
  <Sent {x} words={t('Our Bibles are gone for a week. Help us write {place} down from memory.', { place: named(String(s.about.ref)) })} />
  <Ending sheet={s} end={x.end} back={x.back} note={t('Everyone with the link can read what is written, with the names.')} />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(46, true)} alt="" /><h2>{t('What if they took it?')}</h2><p>{t('For one week the Bible page is shut. Your group writes one chapter down from memory, and on the last day you see how much was still there.')}</p></div>
  <form onsubmit={(e) => { e.preventDefault(); const p = placeOf(ref)!; const day = Date.now() + 7 * 864e5; const code = ref.replace(/:.*/, ''); void x.make(form.title, { ref: code, many: String(many), day: String(day) }, day).then(() => { if (p && x.p.id) void take(day); }); }}>
    <label>{t('Name of the group')}<input type="text" bind:value={form.title} maxlength="60" required /></label><label>{t('A chapter people half know')}<input type="text" bind:value={form.ref} maxlength="40" required /></label>
    {#if many > 60}<p class="warn">{t('Pick one with sixty verses at the most.')}</p>{/if}
    <button class="btn wide" disabled={x.p.busy || !form.title.trim() || !many || many > 60}>{t('Take them away')}</button></form>
  <p class="note">{t('One tap brings your Bible back at any time.')}</p>
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

<style>
  .top { display: block; margin-top: 18px; } .name { border: 0; padding: 0; margin: 0 0 8px; font-size: clamp(2.2rem, 10vw, 3.4rem); } ol { padding-inline-start: 1.6em; } li { margin: 0 0 18px; } li p { margin: 0 0 8px; font: 500 1.2rem/1.45 var(--reading-font); } small { color: var(--accent); font: 600 0.9rem var(--ui-font); }
  .sum { display: grid; justify-items: center; gap: 4px; margin: 14px 0 22px; padding: 30px 18px; border-radius: 26px; background: var(--accent); color: #17110a; text-align: center; } .sum b { font: 600 clamp(4rem, 24vw, 7rem)/1 var(--reading-font); } .v { font: 500 1.3rem/1.6 var(--reading-font); color: color-mix(in srgb, var(--muted) 80%, transparent); } .v .hit { color: var(--text); font-weight: 650; } sup { margin-inline-end: 6px; color: var(--accent); }
</style>
