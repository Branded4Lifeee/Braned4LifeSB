<script lang="ts">
  // What a child said, prayed and drew, year by year, and a book of it.
  import { host, isoDay, t } from '../host';
  import { dad, type Page } from '../dads';
  import { small } from '../house';
  import Child from '../parts/Child.svelte';
  import Kept from '../parts/Kept.svelte';
  import Paper from '../parts/Paper.svelte';
  import { GREY, photoOf, type Block } from '../print/plain';
  const s = dad();
  const KINDS: { k: Page['kind']; t: () => string; hint: () => string }[] = [
    { k: 'said', t: () => t('Something they said'), hint: () => t('“God must be tired from making all the ants.”') },
    { k: 'prayer', t: () => t('A prayer'), hint: () => t('Write it the way they prayed it.') },
    { k: 'story', t: () => t('Something that happened'), hint: () => t('The first time they rode to church on the back.') },
    { k: 'drawing', t: () => t('A drawing or photo'), hint: () => t('What is it? Who made it?') },
    { k: 'tall', t: () => t('How tall they are'), hint: () => t('Three feet and four inches, in socks.') },
  ];
  let child = $state('');
  let kind = $state<Page['kind']>('said');
  let words = $state('');
  let day = $state(isoDay());
  let photo = $state('');
  let failed = $state('');
  let sure = $state('');
  let year = $state('');
  const pages = $derived((s.book[child] ?? []).slice().sort((a, b) => (a.day < b.day ? 1 : -1)));
  const years = $derived([...new Set(pages.map((p) => p.day.slice(0, 4)))]);
  async function pick(from: 'camera' | 'album') {
    failed = '';
    try {
      const got = await host.photo(from);
      if (!got) return;
      if (photo) await host.drop(photo).catch(() => {});
      const id = `grow-${Date.now()}`;
      await host.keep(id, await small(got));
      photo = id;
      kind = kind === 'said' ? 'drawing' : kind;
    } catch { failed = t('That picture could not be kept. Try another one.'); }
  }
  function save(e: Event) {
    e.preventDefault();
    s.book[child] = [...(s.book[child] ?? []), { day, kind, words: words.trim(), ...(photo ? { photo } : {}) }];
    words = photo = '';
  }
  async function remove(p: Page) {
    const key = `${p.day}${p.words}${p.photo ?? ''}`;
    if (sure !== key) return void (sure = key);
    if (p.photo) await host.drop(p.photo).catch(() => {});
    const list = s.book[child];
    list.splice(list.findIndex((x) => x.day === p.day && x.words === p.words && x.photo === p.photo), 1);
  }
  const say = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(document.documentElement.lang || 'en', { year: 'numeric', month: 'long', day: 'numeric' });
  async function sheet(): Promise<Block[]> {
    const list = pages.filter((p) => !year || p.day.startsWith(year)).reverse();
    const out: Block[] = [{ k: 'space', h: 190 }, { k: 'h', t: child, size: 54, mid: true }, { k: 'p', t: year || [years.at(-1), years[0]].filter((x, i, a) => a.indexOf(x) === i).join(' to '), size: 20, mid: true }, { k: 'space', h: 20 }, { k: 'p', t: t('The growing-up book'), size: 14, mid: true, ink: GREY }, { k: 'page' }];
    let was = '';
    for (const p of list) {
      if (!year && p.day.slice(0, 4) !== was) { was = p.day.slice(0, 4); out.push({ k: 'page' }, { k: 'h', t: was, size: 34 }); }
      const file = p.photo ? await host.kept(p.photo) : null;
      if (file) out.push({ k: 'photo', photo: await photoOf(file), most: 380 });
      if (p.words) out.push({ k: 'p', t: p.words, size: p.kind === 'said' ? 19 : 14, gap: 3 });
      out.push({ k: 'p', t: `${KINDS.find((x) => x.k === p.kind)!.t()}. ${say(p.day)}`, size: 10.5, ink: GREY, gap: 22 });
    }
    out.push({ k: 'page' }, { k: 'h', t: t('A letter to you'), size: 24 }, { k: 'lines', n: 20 });
    return out;
  }
</script>

{#if !child && !s.kids.length}<div class="hero"><img src={host.art(84, true)} alt="" /><h2>{t('They will not believe they said that')}</h2><p>{t('Keep a line, a prayer or a drawing whenever one comes. Print the book on a birthday.')}</p></div>{/if}
<Child {s} bind:name={child} />
{#if child}
  <form class="card" onsubmit={save}>
    <div class="seg">{#each KINDS as x (x.k)}<button type="button" aria-pressed={kind === x.k} onclick={() => (kind = x.k)}>{x.t()}</button>{/each}</div>
    <textarea bind:value={words} maxlength="1200" style="min-height:110px" aria-label={KINDS.find((x) => x.k === kind)!.t()} placeholder={KINDS.find((x) => x.k === kind)!.hint()}></textarea>
    {#if photo}<div class="pic"><Kept name={photo} /></div>{/if}
    <div class="line even"><button type="button" class="btn soft" onclick={() => pick('camera')}>{t('Take a photo')}</button><button type="button" class="btn soft" onclick={() => pick('album')}>{t('Choose a photo')}</button></div>
    <label>{t('The day')}<input type="date" bind:value={day} max={isoDay()} /></label>
    {#if failed}<p class="warn" role="alert">{failed}</p>{/if}
    <button class="btn wide" disabled={!words.trim() && !photo}>{t('Put it in the book')}</button>
  </form>
  {#if pages.length}
    <h2>{t('In the book')}</h2>
    {#each pages as p, i (i)}<article>{#if p.photo}<div class="pic"><Kept name={p.photo} /></div>{/if}{#if p.words}<p class="words">{p.words}</p>{/if}<small>{say(p.day)}</small><button class="less" onclick={() => remove(p)}>{sure === `${p.day}${p.words}${p.photo ?? ''}` ? t('Tap again to delete') : t('Delete')}</button></article>{/each}
    {#if years.length > 1}<label>{t('Which years')}<select bind:value={year}><option value="">{t('All of them')}</option>{#each years as y}<option>{y}</option>{/each}</select></label>{/if}
    <Paper name={child} label={t('Print the book')} blocks={sheet} foot="" />
  {/if}
  <p class="note">{t('This book stays on this device. It is not in your backup, so print it once in a while.')}</p>
{/if}

<style>
  form.card { gap: 12px; } form .seg { margin: 0 calc(-1 * var(--space-4)); padding: 2px var(--space-4); } form .line, form label { margin: 0; }
  .pic :global(img) { display: block; width: 100%; border-radius: 14px; }
  article { padding: var(--space-4) 0; border-top: 1px solid var(--line); } .words { margin: 0 0 6px; font: 1.35rem/1.45 var(--reading-font); white-space: pre-wrap; } small { color: var(--muted); font-size: 0.95rem; }
  .less { min-height: 44px; margin-inline-start: 16px; border: 0; background: none; color: var(--muted); font: 0.95rem var(--ui-font); text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
</style>
