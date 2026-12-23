<script lang="ts">
  // The sermon companion: listens in church with the person's leave, writes
  // the words down on their own phone, then makes notes of what was preached.
  import '../studio/studio.css';
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { newId, saveSermon } from '../../sermons';
  import Brain from '../Brain.svelte';
  import Verse from '../Verse.svelte';
  import { siege } from '../siege.svelte';
  import { canListen, EARS_MB, forgetSermon, loadSermon, makeNotes, noteSaved, removeEars, sermon, startListening, stopListening } from './sermon.svelte';

  let { byCode, nameOf, open, openSermon, back }: { byCode: Map<string, Book>; nameOf: (ref: string) => string; open: (ref: string) => void; openSermon: (id: string) => void; back: () => void } = $props();

  void loadSermon();
  let agreed = $state(false);
  let showWords = $state(false);
  let sure = $state(false);

  const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const live = $derived(sermon.state === 'listening');
  const waking = $derived(sermon.state === 'fetching' || sermon.state === 'waking');
  /** The last words heard, so it can be seen to work. */
  const tail = $derived(sermon.words.slice(-220).replace(/^\S*\s/, ''));

  const PROBLEMS = $derived({
    microphone: t('The microphone is not allowed. Allow it for this site and try again.'),
    ears: t('Siege could not listen on this device.'),
    limit: siege.signedIn ? t('That is all the questions for today. Siege is back tomorrow.') : t('That is all the questions for today without an account. Sign in for more, or come back tomorrow.'),
    resting: t('Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.'),
    offline: t('This needs a connection. What was heard is kept on this device, so the notes can be made later.'),
    empty: t('Siege could not put an answer together. Try asking another way.'),
    short: t('Too little was heard to make notes from. Listen a little longer.'),
    server: t('Something went wrong. Try again in a moment.'),
  });

  async function save() {
    const o = sermon.outline!;
    const id = newId();
    const text = [
      o.idea,
      o.passage && nameOf(o.passage),
      ...o.points.map((p) => `# ${p.title}\n${p.says}${p.ref ? ` (${nameOf(p.ref)})` : ''}`),
      o.verses.length && `# ${t('Other passages')}\n${o.verses.map((v) => `- ${nameOf(v.ref)}: ${v.why}`).join('\n')}`,
      o.live.length && `# ${t('To live out')}\n${o.live.map((x) => `- ${x}`).join('\n')}`,
      o.ask.length && `# ${t('To talk about')}\n${o.ask.map((x) => `- ${x}`).join('\n')}`,
    ].filter(Boolean).join('\n\n');
    await saveSermon({ id, title: o.title || t('A sermon I heard'), date: new Date(sermon.at || Date.now()).toISOString().slice(0, 10), text, at: Date.now() });
    noteSaved(id);
  }
</script>

<div class="studio">
  {#if live || sermon.state === 'ending' || waking}
    <div class="working room" style:--level={sermon.level}>
      <Brain stage={live && sermon.behind ? 'deciding' : 'idle'} size="large" />
      <p class="clock" aria-hidden="true">{clock(sermon.heard)}</p>
      <h3 aria-live="polite">{sermon.state === 'fetching' ? t('Getting ready, {n}%', { n: Math.round(sermon.got * 100) }) : waking ? t('Getting ready…') : live ? t('Listening to the sermon') : t('Writing down the last words')}</h3>
      {#if live}
        <p class="tail">{tail || t('The words appear here a little after they are spoken.')}</p>
        <button class="main" onclick={stopListening}>{t('The sermon is over')}</button>
        <p class="soft">{t('Keep this page open. The screen stays on by itself.')}</p>
      {/if}
    </div>
  {:else if sermon.busy}
    <div class="working"><Brain stage="writing" size="large" /><h3>{t('Siege is making your notes')}</h3><p class="soft">{t('This takes up to a minute.')}</p></div>
  {:else if sermon.outline}
    {@const o = sermon.outline}
    <button class="backlink" onclick={back}>‹ {t('Back')}</button>
    <h3>{o.title || t('A sermon I heard')}</h3>
    {#if o.idea}<p class="say">{o.idea}</p>{/if}
    {#if o.passage}<Verse ref={o.passage} name={nameOf(o.passage)} {byCode} quote most={8} open={() => open(o.passage!)} />{/if}
    <ol class="points">
      {#each o.points as p, i (i)}
        <li><h4>{p.title}</h4><p>{p.says}</p>{#if p.ref}<button class="chip" onclick={() => open(p.ref!)}>{nameOf(p.ref)}</button>{/if}</li>
      {/each}
    </ol>
    {#if o.verses.length}<h4>{t('Other passages')}</h4><ul class="plain">{#each o.verses as v (v.ref)}<li><button class="chip" onclick={() => open(v.ref)}>{nameOf(v.ref)}</button> {v.why}</li>{/each}</ul>{/if}
    {#if o.live.length}<section class="live"><h4>{t('To live out')}</h4>{#each o.live as x (x)}<p class="say">{x}</p>{/each}</section>{/if}
    {#if o.ask.length}<h4>{t('To talk about')}</h4><ul class="plain">{#each o.ask as x (x)}<li>{x}</li>{/each}</ul>{/if}
    <p class="soft">{t('Made from what this phone heard, so a word here or there may be wrong.')}</p>
    {#if sermon.saved}<button class="main" onclick={() => openSermon(sermon.saved!)}>{t('Open in Sermon notes')}</button>
    {:else}<button class="main" onclick={save}>{t('Save to Sermon notes')}</button>{/if}
    <div class="pills"><button onclick={() => (showWords = !showWords)} aria-pressed={showWords}>{t('Every word heard')}</button><button onclick={forgetSermon}>{t('Listen to another sermon')}</button></div>
    {#if showWords}<p class="words">{sermon.words}</p>{/if}
  {:else}
    <button class="backlink" onclick={back}>‹ {t('Back')}</button>
    <h3>{t('Listen to a sermon with me')}</h3>
    {#if sermon.problem}<p class="bad" role="alert">{PROBLEMS[sermon.problem]}{#if sermon.why}<br /><small>{sermon.why}</small>{/if}</p>{/if}
    {#if sermon.words}
      <p class="say">{t('{n} min heard so far.', { n: Math.max(1, Math.round(sermon.heard / 60)) })}</p>
      <p class="tail">{tail}</p>
      <button class="main" onclick={makeNotes}>{t('Make my notes')}</button>
      <div class="pills">
        {#if canListen()}<button onclick={startListening}>{t('Keep listening')}</button>{/if}
        {#if sure}<button onclick={() => { sure = false; void forgetSermon(); }}>{t('Yes, throw it away')}</button>{:else}<button onclick={() => (sure = true)}>{t('Throw it away')}</button>{/if}
      </div>
    {:else if canListen()}
      <p class="say">{t('Lay your phone down in church. Siege writes the sermon down as it is preached, then gives you the outline, the verses and what to do with it.')}</p>
      <ul class="plain">
        <li>{t('The listening happens on this phone. The sound is never kept or sent.')}</li>
        <li>{t('The words are sent once, when you ask for the notes, and are not kept.')}</li>
        {#if !sermon.kept}<li>{t('The first time it gets {mb} MB, so do it at home.', { mb: EARS_MB })}</li>{/if}
      </ul>
      <label class="agree"><input type="checkbox" bind:checked={agreed} /><span>{t('My church is fine with me doing this')}</span></label>
      <button class="main" disabled={!agreed} onclick={startListening}>{t('Start listening')}</button>
      {#if sermon.kept}<div class="pills"><button onclick={removeEars}>{t('Remove the {mb} MB from this device', { mb: EARS_MB })}</button></div>{/if}
    {:else}
      <p>{t('Siege could not listen on this device.')}</p>
    {/if}
  {/if}
</div>

<style>
  .clock { font: 500 3.4rem / 1 var(--reading-font); font-variant-numeric: tabular-nums; color: var(--accent); text-shadow: 0 0 calc(10px + var(--level) * 60px) color-mix(in srgb, var(--accent) 80%, transparent); }
  .room .main { margin-top: var(--space-3); }
  .tail { max-width: 38ch; min-height: 4.6em; font-family: var(--reading-font); font-size: 1.1rem; color: color-mix(in srgb, var(--text) 80%, transparent); }
  .plain { margin: 0; padding-left: 1.2em; display: grid; gap: 8px; line-height: 1.5; }
  .agree { display: flex; align-items: center; gap: var(--space-3); min-height: 48px; cursor: pointer; }
  .agree input { width: 24px; height: 24px; min-height: 0; flex: none; accent-color: var(--accent); }
  .points { list-style: none; margin: 0; padding: 0; counter-reset: p; display: grid; gap: var(--space-4); }
  .points li { counter-increment: p; position: relative; padding-left: 54px; display: grid; gap: 6px; justify-items: start; }
  .points li::before { content: counter(p); position: absolute; left: 0; top: -8px; font: 500 2.6rem / 1 var(--reading-font); color: var(--accent); }
  .points h4 { font-size: 1.1rem; }
  .live { display: grid; gap: var(--space-2); padding: var(--space-4); border-radius: 22px; background: linear-gradient(150deg, color-mix(in srgb, var(--accent) 24%, transparent), color-mix(in srgb, var(--accent) 5%, transparent)); }
  .chip { padding: 2px 12px; min-height: 32px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent); background: color-mix(in srgb, var(--accent) 12%, transparent); color: var(--accent); font: inherit; font-size: 0.88rem; cursor: pointer; }
  .words { font-size: 0.92rem; color: var(--muted); white-space: pre-wrap; }
</style>
