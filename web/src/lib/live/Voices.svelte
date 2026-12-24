<script lang="ts">
  // Voices on the verse: what a verse carried someone through, in their own
  // voice and in under a minute, for the people of their group alone.
  import { onMount } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { at as address } from '../base';
  import type { Book } from '../data';
  import { placeName, resolveRef } from '../refs';
  import type { Place } from '../settings.svelte';
  import { ask, linkTo, send } from './api';
  import { loadSaid, said, type Voice } from './said.svelte';
  import Verse from './Verse.svelte';

  let { at, books, go, open }: { at: string | null; books: Book[]; go: (p: Place) => void; open: (key: string) => void } = $props();
  const MOST = 60;
  const place = $derived.by(() => { const m = /^(\w+?)_(\d+)_(\d+)$/.exec(at ?? ''); return m ? resolveRef(`${m[1]} ${m[2]}:${m[3]}`, books) : null; });
  const key = (v: { book: number; chapter: number; verse: number }) => `voices-${books.find((b) => b.id === v.book)?.code}_${v.chapter}_${v.verse}`;
  const here = $derived(place ? said.voices.filter((v) => v.book === place.book && v.chapter === place.chapter && v.verse === place.verse) : said.voices);
  const waiting = $derived(here.filter((v) => !v.ok && v.lead));
  const mineWaiting = $derived(here.filter((v) => !v.ok && !v.lead));
  const heard = $derived(here.filter((v) => v.ok));
  let problem = $state('');
  let note = $state('');
  let ready = $state(false);
  let group = $state('');
  const pull = () => loadSaid(true).then(() => { ready = true; group ||= said.groups[0]?.id ?? ''; }, (e) => (problem = t(e.message)));
  onMount(() => { void pull(); return () => { audio?.pause(); stop(false); }; });

  // Choosing a verse.
  let typed = $state('');
  let wrong = $state(false);
  function choose(e: SubmitEvent) {
    e.preventDefault();
    const p = resolveRef(typed, books);
    if (p?.verse) open(key(p as never));
    else wrong = true;
  }

  // Recording.
  let recorder: MediaRecorder | null = null;
  let keep = false;
  let on = $state(false);
  let secs = $state(0);
  let timer: ReturnType<typeof setInterval>;
  let tape = $state.raw<{ sound: Blob; url: string; secs: number } | null>(null);
  let busy = $state(false);
  const can = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  async function start() {
    problem = note = '';
    audio?.pause();
    let mic: MediaStream;
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return void (problem = t('The microphone is not allowed. Allow it for this site and try again.')); }
    const type = ['audio/webm;codecs=opus', 'audio/mp4'].find((x) => MediaRecorder.isTypeSupported(x));
    const parts: Blob[] = [];
    const began = Date.now();
    recorder = new MediaRecorder(mic, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 40_000 });
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = () => {
      clearInterval(timer);
      mic.getTracks().forEach((x) => x.stop());
      on = false;
      const sound = new Blob(parts, { type: recorder!.mimeType.split(';')[0] });
      if (keep) tape = { sound, url: URL.createObjectURL(sound), secs: Math.max(1, Math.min(MOST, Math.round((Date.now() - began) / 1000))) };
    };
    keep = false;
    secs = 0;
    on = true;
    recorder.start();
    timer = setInterval(() => { secs = (Date.now() - began) / 1000; if (secs >= MOST) stop(true); }, 200);
  }
  function stop(k: boolean) { keep = k; if (recorder?.state === 'recording') recorder.stop(); }
  function forget() { if (tape) URL.revokeObjectURL(tape.url); tape = null; }
  async function give() {
    if (!tape || !place) return;
    busy = true;
    problem = '';
    try {
      const r = await fetch(address(`api/said/${group}?at=${place.book}.${place.chapter}.${place.verse}&seconds=${tape.secs}`), { method: 'POST', credentials: 'same-origin', headers: { 'x-b4l': '1', 'content-type': tape.sound.type }, body: tape.sound });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? 'That did not work. Try again.');
      note = d.ok ? t('Your group can hear it now.') : t('A leader of your group listens first, and then the others can hear it.');
      forget();
      await pull();
    } catch (e) { problem = t((e as Error).message); }
    busy = false;
  }

  // Hearing.
  let audio: HTMLAudioElement | null = null;
  let playing = $state('');
  let part = $state(0);
  function hear(v: Voice) {
    if (playing === v.id) return audio?.pause();
    audio?.pause();
    const a = new Audio(address(`api/said/${v.id}/sound`));
    audio = a;
    a.onpause = a.onended = () => { if (audio === a) playing = ''; };
    a.ontimeupdate = () => (part = a.currentTime / v.secs);
    a.onerror = () => { playing = ''; problem = t('Could not play it'); };
    playing = v.id;
    part = 0;
    void a.play().catch(() => (playing = ''));
  }
  async function act(run: () => Promise<unknown>) { problem = ''; try { await run(); await pull(); } catch (e) { problem = t((e as Error).message); } }
  let sure = $state('');
  let told = $state('');
  let copied = $state(false);
</script>

{#snippet voice(v: Voice)}
  <article class="voice" class:on={playing === v.id} style="--hue: {v.colour * 45}">
    <button class="flame" onclick={() => hear(v)} aria-label={playing === v.id ? t('Pause') : t('Hear {name}, {n} seconds', { name: v.by, n: v.secs })}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d={playing === v.id ? 'M6 5h4v14H6z M14 5h4v14h-4z' : 'M7 4l13 8-13 8z'} /></svg><span style="--p: {playing === v.id ? part * 360 : 0}deg"></span></button>
    <div><strong>{v.mine ? t('You') : v.by}</strong><span class="quiet">{v.secs} s · {v.group}</span>{#if !place}<button class="link" onclick={() => open(key(v))}>{placeName(v, books)}</button>{/if}</div>
    <div class="acts">
      {#if !v.ok && v.lead}<button class="go small" onclick={() => act(() => ask('PUT', `said/${v.id}`, {}))}>{t('Let it in')}</button>{/if}
      {#if v.mine || v.lead}<button class="link" onclick={() => (sure === v.id ? act(() => ask('DELETE', `said/${v.id}`)) : (sure = v.id))}>{sure === v.id ? t('Really take it down?') : t('Take it down')}</button>
      {:else if told === v.id}<span class="quiet">{t('Thank you. We will look at it.')}</span>{:else}<button class="link" onclick={() => act(async () => { await ask('POST', `said/${v.id}/report`, {}); told = v.id; })}>{t('Report')}</button>{/if}
    </div>
  </article>
{/snippet}

{#if place}
  <header class="hero"><Verse at={place as never} {books} {go} /></header>
{:else}
  <header class="hero"><h1>{t('Voices on the verse')}</h1><p>{t('Say in under a minute what a verse carried you through. Your group hears it beside the words, and nobody else does.')}</p>
    <form class="line" onsubmit={choose}><input bind:value={typed} oninput={() => (wrong = false)} placeholder={t('John 3:16')} aria-label={t('Verse')} autocomplete="off" maxlength="40" /><button class="go" disabled={!typed.trim()}>{t('Open it')}</button></form>
    {#if wrong}<p class="bad">{t('No verse like that was found. Write it as John 3:16.')}</p>{/if}</header>
{/if}

{#if ready && !said.groups.length}
  <div class="card"><h3>{t('You need a group first')}</h3><p>{t('Voices belong to a group or a church. Make one in Messages, or ask for the link to yours.')}</p></div>
{:else if place && ready}
  {#if on}
    <section class="stage"><strong role="timer">{Math.max(0, Math.ceil(MOST - secs))}</strong><div class="ring" style="--p: {(secs / MOST) * 360}deg"></div><div class="line"><button class="ghost" onclick={() => stop(false)}>{t('Cancel')}</button><button class="go" onclick={() => stop(true)}>{t('Finish')}</button></div></section>
  {:else if tape}
    <div class="card"><h3>{t('Listen to it once')}</h3><audio controls src={tape.url}></audio>
      {#if said.groups.length > 1}<label class="field">{t('For which group?')}<select bind:value={group}>{#each said.groups as g (g.id)}<option value={g.id}>{g.title}</option>{/each}</select></label>{:else}<p class="quiet">{t('For {group}', { group: said.groups[0].title })}</p>{/if}
      <div class="line"><button class="go" disabled={busy} onclick={give}>{busy ? t('Sending…') : t('Give it to my group')}</button><button class="ghost" onclick={() => { forget(); void start(); }}>{t('Again')}</button><button class="link" onclick={forget}>{t('Throw it away')}</button></div></div>
  {:else if can}<button class="go wide" onclick={start}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>{t('Say something on this verse')}</button>{/if}
{/if}
{#if note}<p class="ok" role="status">{note}</p>{/if}
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

{#if waiting.length}<h2>{t('Waiting for you')}</h2><p class="quiet">{t('Listen, and let it in if it is right for your group.')}</p>{#each waiting as v (v.id)}{@render voice(v)}{/each}{/if}
{#if mineWaiting.length}<h2>{t('Waiting for a leader')}</h2>{#each mineWaiting as v (v.id)}{@render voice(v)}{/each}{/if}
{#if heard.length}<h2>{place ? t('On this verse') : t('All voices')}</h2>{#each heard as v (v.id)}{@render voice(v)}{/each}
{:else if ready && place && said.groups.length && !waiting.length && !mineWaiting.length}<p class="quiet empty">{t('Nobody has spoken on this verse yet. The first voice is often the bravest.')}</p>{/if}
{#if place}<div class="line foot"><button class="ghost small" onclick={() => open('voices')}>{t('All voices')}</button><button class="ghost small" onclick={async () => (copied = await send(linkTo(`voices-${at}`), placeName(place, books)).catch(() => false))}>{copied ? t('Copied') : t('Send the link')}</button></div>
  <p class="quiet">{t('The link opens only for people in your group. You can put it on a tap card.')}</p>{/if}

<style>
  .voice { display: grid; grid-template-columns: auto 1fr auto; gap: 14px; align-items: center; margin: 0 0 12px; padding: 14px; border-radius: 22px; border: 1px solid var(--line); background: radial-gradient(60% 140% at 0 50%, hsl(var(--hue) 70% 50% / 0.2), transparent), var(--surface); }
  .voice > div:nth-child(2) { display: grid; justify-items: start; } .voice strong { font: 600 1.2rem var(--reading-font); } .acts { display: grid; justify-items: end; gap: 4px; }
  .flame { position: relative; display: grid; place-items: center; width: 60px; height: 60px; border: 0; border-radius: 50%; background: hsl(var(--hue) 62% 58%); color: #14100c; cursor: pointer; } .flame span { position: absolute; inset: -5px; border-radius: 50%; background: conic-gradient(var(--accent) var(--p), transparent 0); mask: radial-gradient(closest-side, transparent calc(100% - 3px), #000 0); }
  .on .flame { box-shadow: 0 0 34px hsl(var(--hue) 80% 60% / 0.7); }
  .stage { position: relative; display: grid; justify-items: center; align-content: center; gap: 70px; padding: 74px 20px 26px; margin-bottom: 16px; border-radius: 28px; color: #f6ecd8; background: radial-gradient(70% 70% at 50% 20%, #6b2b17, #120a07); } .stage strong { font: 600 4rem/1 var(--reading-font); font-variant-numeric: tabular-nums; } .stage .ghost { color: inherit; border-color: rgb(255 236 200 / 0.35); }
  .ring { position: absolute; top: 34px; width: 146px; height: 146px; border-radius: 50%; background: conic-gradient(#ff7a4a var(--p), rgb(255 236 200 / 0.18) 0); mask: radial-gradient(closest-side, transparent calc(100% - 6px), #000 0); }
  .wide { width: 100%; margin-bottom: 14px; } audio { width: 100%; margin-bottom: 12px; } .foot { margin: 22px 0 8px; } .empty { padding: 16px 0; } .hero :global(blockquote p) { font-size: clamp(1.35rem, 5.6vw, 1.9rem); line-height: 1.35; }
</style>
