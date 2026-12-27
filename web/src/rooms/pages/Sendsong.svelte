<script lang="ts">
  // Artists send their own songs. A person listens first and picks what plays.
  import { onDestroy } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { sentIn, type Sent } from '../give.svelte';
  const box = sentIn('song');
  const s = keep('sendsong', { name: '' });
  let side = $state<'send' | 'hear'>('send'), file = $state<File | null>(null), url = $state(''), secs = $state(0), title = $state(''), words = $state(''), mine = $state(false), busy = $state(false), bad = $state(''), done = $state(false), sure = $state(false), all = $state<Sent[] | null>(null);
  const MOST = 7 * 60;
  void box.all().then((x) => (all = x));
  onDestroy(() => URL.revokeObjectURL(url));
  /** Phones name MP3 and M4A files in many ways; the station knows two. */
  const kind = (f: File) => (/\.mp3$/i.test(f.name) || /mpeg|mp3/.test(f.type) ? 'audio/mpeg' : /\.(m4a|mp4)$/i.test(f.name) || /mp4|m4a/.test(f.type) ? 'audio/mp4' : '');
  function pick(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    bad = ''; done = false; secs = 0; file = null;
    if (!kind(f)) { bad = t('Send it as MP3 or M4A.'); return; }
    if (f.size > 16_000_000) { bad = t('That file is too big. It can be 16 MB, which is about seven minutes of good MP3.'); return; }
    file = f; URL.revokeObjectURL(url); url = URL.createObjectURL(f);
    title ||= f.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').slice(0, 60);
  }
  async function send() {
    busy = true; bad = '';
    try { await box.send({ name: s.name, title, words, adult: mine }, new Blob([file!], { type: kind(file!) })); done = true; file = null; title = ''; words = ''; mine = false; } catch (e) { bad = (e as Error).message; }
    busy = false;
  }
  async function back() { if (!sure) { sure = true; return; } for (const x of box.mine) if (!(await box.drop(x.id))) bad = t('That did not work. Check the connection and try again.'); sure = false; }
</script>

<div class="hero"><img src={host.art(22, true)} alt="" /><h2>{t('You wrote it. Let the road hear it.')}</h2><p>{t('Country, blues, rock, rap, an old hymn on a new guitar. If it is about Him and it is yours, send it.')}</p></div>
<div class="seg" role="group" aria-label={t('What do you want to do?')}><button aria-pressed={side === 'send'} onclick={() => (side = 'send')}>{t('Send a song')}</button><button aria-pressed={side === 'hear'} onclick={() => (side = 'hear')}>{t('Hear them')}</button></div>
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
{#if side === 'send'}
  {#if done}<div class="card" role="status"><h3>{t('Thank you. We have it.')}</h3><p>{t('A person listens to every song. When yours is picked, it is in this list and plays in the song hour, Fridays and Saturdays at 9 PM, station time.')}</p></div>{/if}
  <label class="btn wide pick">{file ? t('Pick another file') : t('Pick the song from this phone')}<input type="file" accept="audio/mpeg,audio/mp4,.mp3,.m4a" onchange={pick} /></label>
  {#if file}
    <audio controls src={url} onloadedmetadata={(e) => (secs = Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}></audio>
    {#if secs > MOST}<p class="warn" role="alert">{t('That is longer than seven minutes. Send a shorter cut.')}</p>{/if}
    <label>{t('Your name or the band’s')}<input type="text" bind:value={s.name} maxlength="60" /></label>
    <label>{t('What is the song called?')}<input type="text" bind:value={title} maxlength="60" /></label>
    <label>{t('What is behind it? One or two lines.')}<textarea rows="3" bind:value={words} maxlength="200"></textarea></label>
    <label class="tick"><input type="checkbox" bind:checked={mine} />{t('I am an adult. The words, the music and this recording are mine, or everyone who made them agreed. Radio Branded may play it on the station and on this page for free, until I take it back.')}</label>
    <button class="btn wide" disabled={busy || !mine || !s.name.trim() || !title.trim() || secs > MOST} onclick={send}>{busy ? t('Sending…') : t('Send it in')}</button>
  {/if}
  <p class="note">{t('It stays your song. Nobody pays and nobody gets paid. No covers of songs still under copyright, please: we cannot play them.')}</p>
  {#if box.mine.length}<button class="btn soft wide" onclick={back}>{sure ? t('Tap again to erase') : t('Take back what I sent')}</button><p class="note">{t('It is off the radio by the next evening.')}</p>{/if}
{:else if all === null}<p class="warn">{t('The songs could not be loaded. Check the connection and try again.')}</p>
{:else if !all.length}<div class="card"><h3>{t('No songs yet')}</h3><p>{t('Yours could be the first.')}</p></div>
{:else}<ul class="songs">{#each all as x (x.id)}<li><h3>{x.data.title}</h3><small>{x.data.name}</small>{#if x.data.words}<p>{x.data.words}</p>{/if}<audio controls preload="none" src="{host.site}api/give/sent/{x.id}/file"></audio></li>{/each}</ul>{/if}

<style>
  .pick { position: relative; margin-top: 16px; } .pick input { position: absolute; inset: 0; opacity: 0; cursor: pointer; } audio { width: 100%; margin: 12px 0; } .songs { list-style: none; padding: 0; display: grid; gap: 14px; } .songs li { padding: 18px; border-radius: 20px; background: rgb(128 100 60 / 0.14); } .songs h3 { margin: 0; } .songs small { color: var(--accent); font-size: 1rem; } .songs p { margin: 8px 0 0; }
</style>
