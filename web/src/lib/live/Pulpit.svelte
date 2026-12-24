<script lang="ts">
  // Sermon pages, the pastor's side: record or open a sermon, let it be
  // written down and outlined, put it right, and put it up.
  import { onMount } from 'svelte';
  import { locale, t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import { EARS_MB } from '../siege/sermon/hearing';
  import { clock } from './api';
  import { canRecord, keepForm, loadPulpit, openFile, outline, pause, pulpit, putUp, record, recording, stayAwake, stopRecord, talks, throwAway, type TalkBrief } from './pulpit.svelte';
  import TalkEdit from './TalkEdit.svelte';
  import TalkRows from './TalkRows.svelte';

  let { books, open }: { books: Book[]; open: (key: string) => void } = $props();
  let mine = $state<TalkBrief[]>([]);
  let churches = $state<{ id: string; name: string }[]>([]);
  let problem = $state('');
  let oldest = $state<TalkBrief | null>(null);
  let sure = $state(false);
  let sound = $state('');
  let files: HTMLInputElement;
  const k = $derived(pulpit.kept);
  const words = $derived(k.said.map((s) => s.text).join(' '));
  const live = $derived(pulpit.state === 'recording' || pulpit.state === 'paused');

  const busy = $derived(pulpit.state !== 'off');
  $effect(() => { if (busy) return stayAwake(); });

  onMount(() => {
    void loadPulpit();
    talks().then((r) => { mine = r.talks; churches = r.churches; }, (e) => (problem = t(e.message)));
    // Someone who leaves by mistake is asked first.
    const stay = (e: BeforeUnloadEvent) => live && e.preventDefault();
    addEventListener('beforeunload', stay);
    return () => { removeEventListener('beforeunload', stay); void stopRecord(); };
  });
  $effect(() => {
    if (!k.form || sound) return;
    void recording().then((b) => b && (sound = URL.createObjectURL(b)));
  });
  $effect(() => () => { if (sound) URL.revokeObjectURL(sound); });
  $effect(() => { if (k.form && !k.form.church && churches.length === 1 && k.form.church === null && !touched) k.form.church = churches[0].id; });
  let touched = $state(false);

  async function up(instead?: string) {
    problem = '';
    try {
      const r = await putUp(instead);
      if (r.oldest) oldest = r.oldest;
      else open(`sermon-${r.id}`);
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
  const day = (d: string) => (d ? new Date(`${d}T12:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '');
</script>

{#if live}
  <section class="stage" class:rest={pulpit.state === 'paused'}>
    <p class="on"><i></i>{pulpit.state === 'paused' ? t('Paused') : t('Recording')}</p>
    <strong class="clock" role="timer">{clock(k.secs)}</strong>
    <div class="wave" aria-hidden="true">{#each Array(27) as _, i}<i style="--h: {0.12 + pulpit.level * (0.5 + 0.5 * Math.abs(Math.sin(i * 1.7)))}"></i>{/each}</div>
    <p class="heard">{#if words}{words.slice(-170)}{:else if pulpit.ears === 'fetching'}{t('Fetching what writes the words down: {n} of {of} MB. The recording runs already.', { n: Math.round(pulpit.got * EARS_MB), of: EARS_MB })}{:else if pulpit.ears === 'none'}{t('The words cannot be written down on this device. The recording goes on.')}{:else}{t('The words come half a minute behind.')}{/if}</p>
    <div class="line mid"><button class="ghost" onclick={pause}>{pulpit.state === 'paused' ? t('Go on') : t('Pause')}</button><button class="go stop" onclick={stopRecord}>{t('Finish')}</button></div>
    <p class="quiet">{t('Lay the phone near the pulpit, plugged in, with the screen on. It is saved every ten seconds.')}</p>
  </section>
{:else if pulpit.state === 'writing' || pulpit.state === 'reading'}
  <section class="stage"><p class="on">{pulpit.state === 'reading' ? t('Listening to your file') : t('Writing down the last of it')}</p><strong class="clock">{clock(k.said.at(-1)?.to ?? 0)}</strong>
    <p class="heard">{words.slice(-170) || (pulpit.ears === 'fetching' ? t('Fetching what writes the words down: {n} of {of} MB. The recording runs already.', { n: Math.round(pulpit.got * EARS_MB), of: EARS_MB }) : '')}</p><p class="quiet">{t('This runs on your device and takes a while. Keep this page open.')}</p></section>
{:else if k.form}
  <header class="hero"><h1>{t('Read it through')}</h1><p>{t('Siege heard this by machine, so some of it will be wrong. Put it right before anyone sees it.')}</p></header>
  <div onchange={() => (touched = true)} role="presentation"><TalkEdit bind:form={k.form} {sound} {churches} {books} changed={keepForm} /></div>
  {#if oldest}
    <div class="card"><h3>{t('There is room for 20 sermons')}</h3><p>{t('To put this one up, the oldest has to go: “{title}”, {day}. Its page and its recording are deleted.', { title: oldest.title, day: day(oldest.date) })}</p><div class="line"><button class="go" disabled={pulpit.busy} onclick={() => up(oldest!.id)}>{t('Delete it and put this up')}</button><button class="ghost" onclick={() => (oldest = null)}>{t('Keep it')}</button></div></div>
  {:else}
    <p class="quiet">{t('Anyone with the link can hear it. Leave out anything told in confidence, and ask those you name.')}</p>
    <div class="line"><button class="go" disabled={pulpit.busy || !k.form.title.trim()} onclick={() => up()}>{pulpit.busy ? t('Sending… {n}%', { n: Math.round(pulpit.sent * 100) }) : t('Put it up')}</button><button class="ghost" disabled={pulpit.busy} onclick={() => { if (sure) { void throwAway(); sure = false; URL.revokeObjectURL(sound); sound = ''; } else sure = true; }}>{sure ? t('Really delete it?') : t('Delete')}</button></div>
  {/if}
{:else if k.parts}
  <header class="hero"><h1>{t('Your sermon is here')}</h1><p>{t('{long} long, and only on this device.', { long: clock(k.secs) })}</p>
    {#if words.length >= 300}<button class="go" disabled={pulpit.busy} onclick={() => outline()}>{pulpit.busy ? t('Siege is reading it…') : t('Make its page')}</button><p class="quiet">{t('Siege reads the words, not the recording, and it counts as one question.')}</p>{/if}
    <button class="ghost" disabled={pulpit.busy} onclick={() => outline(true)}>{t('Fill it in myself')}</button></header>
  {#if words}<details class="card"><summary>{t('The words as they were heard')}</summary><p class="all">{words}</p></details>{/if}
  <button class="link" onclick={() => { if (sure) { void throwAway(); sure = false; } else sure = true; }}>{sure ? t('Really delete it?') : t('Delete this recording')}</button>
{:else}
  <header class="hero"><h1>{t('Preach it once, and it stays')}</h1><p>{t('Record the sermon here. It becomes a page with the outline, the verses and a player that follows along, and three moments ready to share.')}</p>
    <div class="line">{#if canRecord()}<button class="go" onclick={record}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M6 11a6 6 0 0 0 12 0 M12 17v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>{t('Record')}</button>{/if}<button class="ghost" onclick={() => files.click()}>{t('Open a recording')}</button></div></header>
  <input bind:this={files} type="file" accept="audio/mpeg,audio/mp4,audio/webm,.mp3,.m4a" hidden onchange={() => { const f = files.files?.[0]; files.value = ''; if (f) void openFile(f); }} />
  <p class="quiet">{t('The words are written down on this device. Nothing is sent until you make the page.')}</p>
{/if}
{#if pulpit.problem || problem}<p class="bad" role="alert">{problem || t(pulpit.problem)}</p>{/if}
{#if mine.length && !live}<h2>{t('Your sermons')}</h2><TalkRows talks={mine} {open} own />{/if}

<style>
  .stage { display: grid; justify-items: center; gap: 12px; margin: var(--space-3) 0 var(--space-5); padding: 40px 22px 26px; border-radius: 28px; text-align: center; color: #f6ecd8; background: radial-gradient(80% 70% at 50% 0, #6b2b17, #1a0d08 60%, #0b0706); } .stage .quiet { color: #cdb99a; max-width: 34ch; }
  .on { display: flex; align-items: center; gap: 10px; margin: 0; font-weight: 700; letter-spacing: 0.06em; } .on i { width: 12px; height: 12px; border-radius: 50%; background: #ff5a3c; animation: beat 1.1s infinite alternate; } .rest .on i { animation: none; opacity: 0.35; } @keyframes beat { to { opacity: 0.25; } }
  .clock { font: 600 clamp(3.6rem, 20vw, 6.4rem)/1 var(--reading-font); font-variant-numeric: tabular-nums; }
  .wave { display: flex; align-items: center; gap: 5px; height: 74px; } .wave i { width: 5px; height: 100%; border-radius: 9px; background: linear-gradient(#ffcf7a, #ff6a3c); transform: scaleY(var(--h)); transition: transform 180ms ease-out; }
  .heard { min-height: 4.6em; max-width: 34ch; margin: 0; font-family: var(--reading-font); font-size: 1.12rem; line-height: 1.5; } .mid { justify-content: center; } .stop { background: #ff5a3c; color: #1a0705; }
  .stage .ghost { color: #f6ecd8; border-color: rgb(255 236 200 / 0.35); } .hero .go + .quiet { margin: 10px 0 14px; }
  summary { min-height: 32px; cursor: pointer; font-weight: 700; } .all { margin-top: 12px !important; font-family: var(--reading-font); line-height: 1.6; }
  @media (prefers-reduced-motion: reduce) { .on i { animation: none; } .wave i { transition: none; } }
</style>
