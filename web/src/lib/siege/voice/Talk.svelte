<script lang="ts">
  // Talking with Siege, hands free: it listens, thinks, answers in its own
  // voice, then listens again. Tap the brain to finish a question early or to
  // stop Siege speaking. The conversation is kept like any other.
  import { onMount } from 'svelte';
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import UrgentHelp from '../../UrgentHelp.svelte';
  import Brain from '../Brain.svelte';
  import { stageOf, type Stage } from '../brain';
  import { ask, siege, currentConversation } from '../siege.svelte';
  import { openEar, writeDown, type Ear } from './ear';
  import { lookups } from './lookups';
  import { pieces } from './spoken';
  import { hushSiege, sayPieces, SoundOff, unlockSound, voice, wakeVoice } from './voice.svelte';

  let { byCode, nameOf, country, errorText, close }: { byCode: Map<string, Book>; nameOf: (ref: string) => string; country: string | null; errorText: string; close: () => void } = $props();

  type Now = 'waking' | 'listening' | 'hearing' | 'thinking' | 'speaking' | 'paused';
  let now = $state<Now>('waking');
  let level = $state(0);
  let asked = $state('');
  let problem = $state('');
  let ear: Ear | null = null;
  let over = false;

  async function listenOnce() {
    problem = '';
    now = 'listening';
    try {
      ear = await openEar(unlockSound(), (n) => (level = n));
    } catch {
      problem = t('The microphone is not allowed. Allow it for this site and try again.');
      now = 'paused';
      return;
    }
    if (over) return ear.cancel();
    const sound = await ear.heard;
    ear = null;
    if (over) return;
    if (!sound) {
      problem = t('I did not hear anything. Tap and speak a little closer to the phone.');
      now = 'paused';
      return;
    }
    now = 'hearing';
    const w = await writeDown(sound);
    if (over) return;
    if ('error' in w || !w.text) {
      problem = !('error' in w)
        ? t('I did not catch that. Tap and say it again.')
        : w.error === 'limit'
          ? t('That is all the talking for today. You can still type to Siege if you have questions left.')
          : w.error === 'resting'
            ? t('Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.')
            : t('Something went wrong. Try again in a moment.');
      now = 'paused';
      return;
    }
    asked = w.text;
    now = 'thinking';
    await ask(w.text, 'ask', true);
    if (over) return;
    const last = currentConversation()?.said.at(-1);
    if (siege.error || last?.role !== 'assistant') {
      problem = errorText;
      now = 'paused';
      return;
    }
    await answer(last);
  }

  type Answer = { at: number; content: string; crisis?: boolean };
  /** An answer still to be said, when the browser wants a tap first. */
  let unsaid: Answer | null = null;

  async function answer(last: Answer) {
    problem = '';
    unsaid = null;
    now = 'speaking';
    try {
      await sayPieces(last.at, pieces(last.content, lookups(byCode, nameOf)));
    } catch (e) {
      if (over) return;
      if (e instanceof SoundOff) {
        unsaid = last;
        problem = t('Tap to hear the answer.');
        now = 'paused';
        return;
      }
      problem = t('Siege’s voice could not start on this device. The answer is in the conversation.');
      now = 'paused';
      return;
    }
    // Someone in danger is shown the helplines, and not hurried on.
    if (over) return;
    if (last.crisis) now = 'paused';
    else void listenOnce();
  }

  function tap() {
    if (now === 'listening') ear?.finish();
    else if (now === 'speaking') hushSiege();
    else if (now === 'paused') {
      unlockSound();
      if (unsaid) void answer(unsaid);
      else void listenOnce();
    }
  }

  onMount(() => {
    unlockSound();
    void wakeVoice().then(
      () => !over && void listenOnce(),
      () => {
        problem = t('Siege’s voice could not start on this device. The answer is in the conversation.');
        now = 'paused';
      },
    );
    return () => {
      over = true;
      ear?.cancel();
      hushSiege();
    };
  });

  const crisis = $derived(siege.crisis || !!currentConversation()?.said.at(-1)?.crisis);
  const stage: Stage = $derived(now === 'speaking' ? 'done' : now === 'thinking' ? stageOf(siege.status?.text, !!siege.partial) : now === 'hearing' ? 'deciding' : 'idle');
  const title = $derived(
    now === 'waking'
      ? voice.state === 'fetching'
        ? t('Getting the voice, {n}%', { n: Math.round(voice.got * 100) })
        : t('Waking Siege’s voice…')
      : now === 'listening'
        ? t('Listening')
        : now === 'hearing' || now === 'thinking' || (now === 'speaking' && !voice.heard)
          ? t('Thinking…')
          : now === 'speaking'
            ? t('Siege is speaking')
            : t('Tap to talk'),
  );
</script>

<div class="talk {now}">
  {#if crisis}<UrgentHelp {country} />{/if}
  <button class="face" style:--level={now === 'listening' ? level : 0} onclick={tap} aria-label={now === 'listening' ? t('Finish my question') : now === 'speaking' ? t('Stop Siege speaking') : title} disabled={now === 'waking' || now === 'hearing' || now === 'thinking'}>
    <span class="ring" aria-hidden="true"></span>
    <Brain {stage} fired={siege.fired} size="large" />
  </button>
  <h3 aria-live={now === 'waking' ? 'off' : 'polite'}>{title}</h3>
  <div class="words">
    {#if problem}<p class="problem" role="alert">{problem}</p>{#if voice.state === 'failed' && voice.why}<p class="why">{voice.why}</p>{/if}
    {:else if now === 'speaking' && voice.line}<p class="line">{voice.line}</p>
    {:else if (now === 'thinking' || now === 'speaking') && asked}<p class="asked">“{asked}”</p>
    {:else if now === 'listening'}<p class="hint">{t('Ask anything about the Bible. Siege answers when you stop.')}</p>{/if}
  </div>
  <button class="end" onclick={close}>{t('End')}</button>
</div>

<style>
  .talk { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--space-4); padding: var(--space-4); text-align: center; overflow-y: auto; }
  .face { position: relative; width: min(100%, 340px); padding: 34px 0; border: none; border-radius: 50%; background: none; cursor: pointer; }
  .face:disabled { cursor: default; }
  .face:focus-visible { outline: 2px solid var(--accent); outline-offset: 4px; }
  .ring { position: absolute; inset: 0; margin: auto; width: 250px; height: 250px; border-radius: 50%; border: 1.5px solid color-mix(in srgb, var(--accent) 55%, transparent); opacity: 0; transform: scale(0.9); transition: opacity 240ms, transform 110ms linear; }
  .listening .ring { opacity: 1; transform: scale(calc(0.95 + var(--level) * 0.35)); box-shadow: 0 0 60px -10px color-mix(in srgb, var(--accent) 70%, transparent), inset 0 0 50px -20px var(--accent); }
  .speaking .ring { opacity: 0.8; animation: speak 1.9s ease-in-out infinite; }
  @keyframes speak { 50% { transform: scale(1.12); opacity: 0.35; } }
  h3 { margin: 0; font-family: var(--heading-font, var(--reading-font)); font-weight: 500; font-size: 1.6rem; color: var(--accent); }
  .words { min-height: 7.5em; max-width: 34ch; }
  .words p { margin: 0; line-height: 1.5; }
  .line { font-family: var(--reading-font); font-size: 1.25rem; }
  .asked { font-family: var(--reading-font); font-style: italic; color: var(--muted); }
  .hint { color: var(--muted); }
  .problem { color: var(--text); }
  .words .why { margin-top: 8px; color: var(--muted); font-size: 0.8rem; overflow-wrap: anywhere; }
  .end { min-height: 48px; padding: 0 var(--space-6, 2rem); border-radius: 999px; border: 1px solid var(--line); background: color-mix(in srgb, var(--surface) 70%, transparent); color: var(--text); font: inherit; cursor: pointer; }
  @media (prefers-reduced-motion: reduce) { .speaking .ring { animation: none; } .ring { transition: opacity 240ms; } .listening .ring { transform: none; } }
</style>
