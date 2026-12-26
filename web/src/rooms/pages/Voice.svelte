<script lang="ts">
  import { host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import Play from '../parts/Play.svelte';
  import Recorder from '../parts/Recorder.svelte';
  interface Tape { id: string; book: number; chapter: number; by: string; secs: number; day: string }
  const s = keep<{ tapes: Tape[]; by: string; book: number; chapter: number }>('voice', { tapes: [], by: '', book: host.books.find((b) => b.code === 'PSA')!.id, chapter: 23 });
  let tab = $state<'read' | 'hear'>('read');
  let playing = $state<string | null>(null);
  let sure = $state<string | null>(null);
  let failed = $state(false);
  const book = $derived(host.books.find((b) => b.id === s.book)!);
  const verses = $derived(host.verses(s.book, s.chapter));
  const name = (x: Tape) => `${host.books.find((b) => b.id === x.book)?.name} ${x.chapter}`;
  const long = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  const list = $derived([...s.tapes].sort((a, b) => a.book - b.book || a.chapter - b.chapter));
  async function done(file: Blob, secs: number) {
    const id = `voice-${Date.now()}`;
    try { await host.keep(id, file); } catch { failed = true; return; }
    failed = false;
    s.tapes = [...s.tapes, { id, book: s.book, chapter: s.chapter, by: s.by.trim(), secs, day: isoDay() }];
    playing = id; tab = 'hear'; scrollTo(0, 0);
  }
  async function send(x: Tape) { const f = await host.kept(x.id); if (f) await host.shareFile(f, `${name(x)}${x.by ? `, ${x.by}` : ''}.${f.type.includes('mp4') ? 'm4a' : 'webm'}`); }
  async function remove(x: Tape) { if (sure !== x.id) return void (sure = x.id); await host.drop(x.id); s.tapes = s.tapes.filter((y) => y.id !== x.id); }
</script>

<div class="seg"><button aria-pressed={tab === 'read'} onclick={() => (tab = 'read')}>{t('Record a chapter')}</button><button aria-pressed={tab === 'hear'} onclick={() => (tab = 'hear')}>{t('The family Bible')} ({s.tapes.length})</button></div>
{#if tab === 'read'}
  <label>{t('Who is reading?')}<input type="text" bind:value={s.by} maxlength="40" /></label>
  <div class="line even"><select bind:value={s.book} onchange={() => (s.chapter = 1)} aria-label={t('Book')}>{#each host.books.filter((b) => b.id <= 83) as b}<option value={b.id}>{b.name}</option>{/each}</select><select bind:value={s.chapter} aria-label={t('Chapter')}>{#each Array(book.chapters) as _, i}<option value={i + 1}>{i + 1}</option>{/each}</select></div>
  <div class="sticky card mic"><Recorder {done} /></div>
  {#if failed}<p class="warn">{t('There was no room to keep that recording on this device.')}</p>{/if}
  {#await verses then vs}<div class="text" lang={tongue()}>{#each vs as v}<p><sup>{v.n}</sup> {v.text}</p>{/each}</div>{/await}
{:else if !list.length}
  <div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('One day they will want to hear your voice')}</h2><p>{t('Record a chapter. Then another. It becomes a Bible in the voices of your family.')}</p></div>
{:else}
  <div class="cards">{#each list as x (x.id)}<article class="card"><h3 lang={tongue()}>{name(x)}</h3><span class="note">{x.by ? `${x.by} · ` : ''}{long(x.secs)}</span>
    {#if playing === x.id}<Play name={x.id} label={name(x)} />{:else}<button class="btn soft" onclick={() => (playing = x.id)}>▶ {t('Listen')}</button>{/if}
    <div class="line"><button class="link" onclick={() => send(x)}>{t('Send or save it')}</button><button class="link" onclick={() => remove(x)}>{sure === x.id ? t('Tap again to delete') : t('Delete')}</button></div></article>{/each}</div>
  <p class="note">{t('Recordings are kept on this device only. Send yourself a copy of the ones you could not bear to lose.')}</p>
{/if}
<style>.mic { padding: 0 !important; margin: 12px 0; } .text { font-size: 1.4rem !important; line-height: 1.6; } sup { color: var(--accent); } .link { min-height: 44px; } .btn { justify-self: start; }</style>
