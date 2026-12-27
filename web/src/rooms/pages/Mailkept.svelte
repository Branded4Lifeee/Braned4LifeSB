<script lang="ts">
  // Letters from inside, photographed so they are not lost: in the order they
  // came, with who wrote them. Only on this device.
  import { host, isoDay, t } from '../host';
  import { small } from '../house';
  import { keep } from '../keep.svelte';
  import Kept from '../parts/Kept.svelte';
  import Paper from '../parts/Paper.svelte';
  import { photoOf, type Block } from '../print/plain';
  interface One { id: string; from: string; day: string; pages: string[]; note: string }
  const s = keep<{ all: One[] }>('mailkept', { all: [] });
  let form = $state<One | null>(null), who = $state(''), find = $state(''), look = $state<{ l: One; i: number } | null>(null), sure = $state(''), full = $state(false);
  const names = $derived([...new Set(s.all.map((l) => l.from).filter(Boolean))]);
  const list = $derived([...s.all].filter((l) => (!who || l.from === who) && (!find.trim() || `${l.from} ${l.note}`.toLowerCase().includes(find.trim().toLowerCase()))).sort((a, b) => b.day.localeCompare(a.day)));
  const nice = (d: string) => new Date(`${d}T12:00`).toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' });
  const start = () => (form = { id: Math.random().toString(36).slice(2, 10), from: who || (names[0] ?? ''), day: isoDay(), pages: [], note: '' });
  async function page(from: 'camera' | 'album') {
    const f = await host.photo(from).catch(() => null);
    if (!f || !form) return;
    const name = `mail-${form.id}-${form.pages.length}`;
    try { await host.keep(name, await small(f, 1600)); form.pages.push(name); full = false; } catch { full = true; }
  }
  function save(e: Event) { e.preventDefault(); if (!form?.pages.length) return; s.all = [...s.all, $state.snapshot(form)]; form = null; }
  async function drop(l: One) { if (sure !== l.id) return void (sure = l.id); look = null; s.all = s.all.filter((x) => x.id !== l.id); await Promise.all(l.pages.map((p) => host.drop(p))).catch(() => {}); }
  const book = async (): Promise<Block[]> => {
    const out: Block[] = [{ k: 'space', h: 160 }, { k: 'h', t: who ? t('Letters from {name}', { name: who }) : t('Our letters'), size: 34, mid: true }, { k: 'p', t: list.length ? `${nice(list.at(-1)!.day)} – ${nice(list[0].day)}` : '', mid: true }];
    for (const l of [...list].reverse()) for (const [i, p] of l.pages.entries()) { const f = await host.kept(p); if (!f) continue; out.push({ k: 'page' }); if (!i) out.push({ k: 'p', t: [l.from, nice(l.day)].filter(Boolean).join(', '), f: 'bold' }); out.push({ k: 'photo', photo: await photoOf(f, 1500), most: 660 }); if (i === l.pages.length - 1 && l.note) out.push({ k: 'p', t: l.note }); }
    return out;
  };
</script>

<div class="hero"><img src={host.art(97, true)} alt="" /><h2>{t('Letters, kept')}</h2><p>{s.all.length ? t('{n} letters, safe from water, moves and time.', { n: s.all.length }) : t('Paper gets lost in a move. Photograph every letter, and it is here for the children.')}</p></div>
{#if form}
  <form onsubmit={save}>
    {#if form.pages.length}<div class="pages">{#each form.pages as p (p)}<div><Kept name={p} alt={t('A page of the letter')} /></div>{/each}</div>{/if}
    <div class="line even"><button type="button" class="btn" onclick={() => page('camera')}>{form.pages.length ? t('Next page') : t('Photograph it')}</button><button type="button" class="btn soft" onclick={() => page('album')}>{t('From my photos')}</button></div>
    {#if full}<p class="warn" role="alert">{t('There is no room left on this device. Free some space and try again.')}</p>{/if}
    <label>{t('Who wrote it?')}<input type="text" list="mail-names" bind:value={form.from} maxlength="40" /></label><datalist id="mail-names">{#each names as n (n)}<option value={n}></option>{/each}</datalist>
    <label>{t('The day on it, or the day it came')}<input type="date" bind:value={form.day} required /></label>
    <label>{t('Something to remember about it')}<textarea rows="2" bind:value={form.note} maxlength="400"></textarea></label>
    <button class="btn wide" disabled={!form.pages.length}>{t('Keep it')}</button><button type="button" class="btn soft wide gap" onclick={() => { form?.pages.forEach((p) => void host.drop(p)); form = null; }}>{t('Never mind')}</button>
  </form>
{:else}
  <button class="btn wide" onclick={start}>{t('Add a letter')}</button>
  {#if names.length > 1}<div class="seg"><button aria-pressed={!who} onclick={() => (who = '')}>{t('All')}</button>{#each names as n (n)}<button aria-pressed={who === n} onclick={() => (who = n)}>{n}</button>{/each}</div>{/if}
  {#if s.all.length > 6}<label>{t('Search')}<input type="search" bind:value={find} /></label>{/if}
  <div class="wall">{#each list as l (l.id)}<button onclick={() => (look = { l, i: 0 })}><div><Kept name={l.pages[0]} alt="" /></div><strong>{l.from || t('A letter')}</strong><span>{nice(l.day)}</span></button>{/each}</div>
  {#if list.length}<Paper soft name="letters" label={t('Make a book of them to print')} blocks={book} />{/if}
{/if}
<p class="note">{t('The photos stay on this device and are not in your account or your backup. Print the book now and then, and keep the paper ones too, in a dry box.')}</p>

{#if look}{@const l = look.l}
  <div class="full" role="dialog" aria-modal="true" aria-label={l.from}><button class="shut" aria-label={t('Close')} onclick={() => (look = null)}>✕</button>
    <div class="see"><div class="big">{#key look.i}<Kept name={l.pages[look.i]} alt={t('Page {n}', { n: look.i + 1 })} />{/key}</div>
      <p><strong>{l.from}</strong> {nice(l.day)}{#if l.note}<br />{l.note}{/if}</p>
      <div class="line even">{#if look.i > 0}<button class="btn soft" onclick={() => look!.i--}>{t('Page before')}</button>{/if}{#if look.i < l.pages.length - 1}<button class="btn" onclick={() => look!.i++}>{t('Next page')}</button>{/if}<button class="btn soft" onclick={() => drop(l)}>{sure === l.id ? t('Tap again to delete it') : t('Delete')}</button></div></div></div>{/if}

<style>
  .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 16px 12px; margin: var(--space-4) 0; } .wall button { display: grid; gap: 2px; padding: 0; border: 0; background: none; color: inherit; text-align: start; font: inherit; cursor: pointer; } .wall div, .pages div { aspect-ratio: 3 / 4; overflow: hidden; border-radius: 6px; background: #efe5d0; box-shadow: var(--elev-1); } .wall strong { margin-top: 6px; font: 600 1.05rem var(--reading-font); } .wall span { color: var(--muted); font-size: 0.88rem; }
  .pages { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 10px; margin: var(--space-3) 0; } .gap { margin-top: 10px; }
  .see { display: grid; align-content: center; gap: 12px; width: min(760px, 100%); margin: auto; padding: 72px 16px 24px; } .big :global(img) { height: auto !important; max-height: 72vh; object-fit: contain !important; } .see p { margin: 0; font: 1.05rem/1.5 var(--reading-font); }
</style>
