<script lang="ts">
  // People read chapters aloud for those who cannot read. Each is listened to
  // before anyone else hears it.
  import { onDestroy, onMount } from 'svelte';
  import { host, named, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import { sentIn, type Sent } from '../give.svelte';
  import Recorder from '../parts/Recorder.svelte';
  const box = sentIn('voice');
  const who = keep('myname', { name: '' });
  let side = $state<'hear' | 'read'>('hear');
  let all = $state<Sent[] | null>(null);
  let book = $state(host.books.find((b) => b.code === 'MRK')?.id ?? 1), chapter = $state(1);
  let take = $state<Blob | null>(null), secs = $state(0), url = $state(''), ok = $state(false), busy = $state(false), bad = $state(''), done = $state(false), now = $state('');
  let sound: HTMLAudioElement | null = null, at = '';
  onMount(() => { void box.all().then((x) => (all = x ?? [])); });
  onDestroy(() => { sound?.pause(); URL.revokeObjectURL(at); URL.revokeObjectURL(url); host.awake(false); });
  const B = $derived(host.books.find((b) => b.id === book)!);
  const words = $derived(host.verses(book, chapter));
  const have = $derived((all ?? []).filter((x) => x.data.ref === `${B.code} ${chapter}`).length);
  function kept(f: Blob, n: number) { take = f; secs = n; URL.revokeObjectURL(url); url = URL.createObjectURL(f); bad = n < 15 ? t('That was very short. Read the whole chapter.') : n > 1500 ? t('That recording is too long. Try a shorter one.') : ''; }
  async function send() { busy = true; bad = ''; try { await box.send({ name: who.name, ref: `${B.code} ${chapter}`, secs: String(secs), adult: ok }, take!); take = null; ok = false; done = true; scrollTo(0, 0); } catch (e) { bad = (e as Error).message; } busy = false; }
  async function play(x: Sent) { sound?.pause(); if (now === x.id) { now = ''; return; } now = x.id; const f = await host.fetchFile(`/give/sent/${x.id}/file`).catch(() => null); if (now !== x.id) return; if (!f) { now = ''; bad = t('That did not work. Check the connection and try again.'); return; } URL.revokeObjectURL(at); at = URL.createObjectURL(f); sound = new Audio(at); sound.onended = () => (now = ''); void sound.play().catch(() => (now = '')); }
</script>

<div class="seg" role="group" aria-label={t('What do you want to do?')}><button aria-pressed={side === 'hear'} onclick={() => (side = 'hear')}>{t('Hear them read')}</button><button aria-pressed={side === 'read'} onclick={() => { side = 'read'; host.awake(true); }}>{t('Read a chapter')}</button></div>
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
{#if side === 'hear'}
  {#if done}<div class="card" role="status"><h3>{t('Thank you for your voice')}</h3><p>{t('Someone listens to every chapter before it goes up, so it can take a few days.')}</p></div>{/if}
  <p class="lead">{t('Ordinary people, reading out loud for those who cannot.')}</p>
  {#if all && !all.length}<p class="gone">{t('Nobody has read yet. Yours could be the first voice here.')}</p>{/if}
  <div class="cards">{#each all ?? [] as x (x.id)}<button class="card" class:on={now === x.id} aria-pressed={now === x.id} onclick={() => play(x)}><strong>{now === x.id ? '❚❚' : '▶'} {named(x.data.ref)}</strong><span>{x.data.name}, {Math.max(1, Math.round(Number(x.data.secs) / 60))} min</span></button>{#if box.has(x.id)}<button class="btn soft" onclick={async () => { if (await box.drop(x.id)) all = all!.filter((y) => y.id !== x.id); }}>{t('Take mine down')}</button>{/if}{/each}</div>
{:else}
  <p class="lead">{t('A quiet room, the phone a hand away, and your own way of talking. If you trip on a word, go back to the start of the verse and go on.')}</p>
  <div class="pair"><label>{t('Book')}<select bind:value={book} onchange={() => (chapter = 1)}>{#each host.books as b (b.id)}<option value={b.id}>{b.name}</option>{/each}</select></label><label>{t('Chapter')}<select bind:value={chapter}>{#each { length: B.chapters } as _, i (i)}<option value={i + 1}>{i + 1}</option>{/each}</select></label></div>
  {#if have}<p class="note">{have === 1 ? t('One person has read this chapter already.') : t('{n} people have read this chapter already.', { n: have })}</p>{/if}
  {#await words then v}<div class="text" lang={tongue()}>{#each v as x (x.n)}<p>{x.text}</p>{/each}</div>{/await}
  <div class="foot">{#if !take}<Recorder done={kept} />{:else}
    <audio controls src={url}></audio>
    <label>{t('First name or road name')}<input type="text" bind:value={who.name} maxlength="40" /></label>
    <label class="tick"><input type="checkbox" bind:checked={ok} />{t('This is my own voice, I am an adult, and anyone may hear it here until I take it down.')}</label>
    <button class="btn wide" disabled={busy || !ok || !who.name.trim() || secs < 15 || secs > 1500} onclick={send}>{busy ? t('Sending…') : t('Send it in')}</button>
    <button class="btn soft wide" onclick={() => { take = null; bad = ''; }}>{t('Read it again')}</button>{/if}</div>
{/if}

<style>
  .pair { display: grid; grid-template-columns: 2fr 1fr; gap: 10px; } .text p { margin: 0 0 14px; font: 1.35rem/1.6 var(--reading-font); } .foot { position: sticky; bottom: 92px; display: grid; gap: 10px; padding: 12px 16px; border-radius: 22px; background: color-mix(in srgb, var(--surface) 94%, transparent); border: 1px solid var(--line); } audio { width: 100%; }
</style>
