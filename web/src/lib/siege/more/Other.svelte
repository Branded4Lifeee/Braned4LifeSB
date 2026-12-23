<script lang="ts">
  // An answer in a second language, to read beside the first or to send to
  // someone: the verses it quotes come from a real Bible in that language.
  import { onMount } from 'svelte';
  import { t, LANGUAGES } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import Answer from '../Answer.svelte';
  import { inAnother, siege, saveSettings, type Said } from '../siege.svelte';
  import { plainText } from '../answer';

  let { s, nameOf, byCode, open, close }: { s: Said; nameOf: (ref: string) => string; byCode: Map<string, Book>; open: (ref: string) => void; close: () => void } = $props();
  let busy = $state(false);
  let problem = $state('');
  let copied = $state(false);

  async function put(to: string) {
    siege.settings.second = to;
    saveSettings();
    if (s.other?.lang === to || busy) return;
    busy = true;
    problem = '';
    const e = await inAnother(s, to);
    problem = !e ? '' : e === 'limit' ? t('That is all the translating for today. Siege is back tomorrow.') : e === 'resting' ? t('Siege is resting until tomorrow; everyone has used today’s free questions. The rest of the app works as usual.') : e === 'offline' ? t('This needs a connection.') : t('Something went wrong. Try again in a moment.');
    busy = false;
  }
  // The language used last time comes by itself.
  onMount(() => {
    if (siege.settings.second && !s.other) void put(siege.settings.second);
  });

  const words = () => plainText(s.other!.text.replace(/\[\[q:([^\]\n]{1,40})\]\]/g, (all, ref) => (s.other!.verses[ref] ? `“${s.other!.verses[ref]}” (${nameOf(ref)})` : all)), nameOf);
  async function share() {
    const text = words();
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        copied = true;
        setTimeout(() => (copied = false), 1500);
      }
    } catch {}
  }
</script>

<section class="other" aria-label={t('In another language')}>
  <div class="langs">
    {#each LANGUAGES as l (l.code)}<button aria-pressed={(s.other?.lang ?? siege.settings.second) === l.code} disabled={busy} onclick={() => put(l.code)} lang={l.code}>{l.name}</button>{/each}
    <button class="x" onclick={close} aria-label={t('Close')}>×</button>
  </div>
  {#if busy}<p class="soft" role="status">{t('Putting it into words…')}</p>
  {:else if problem}<p role="alert">{problem}</p>
  {:else if s.other}
    <div lang={s.other.lang}><Answer text={s.other.text} {nameOf} {byCode} {open} verses={s.other.verses} /></div>
    <button class="share" onclick={share}>{copied ? t('Copied') : t('Send it to someone')}</button>
  {/if}
</section>

<style>
  .other { display: grid; gap: var(--space-3); margin: var(--space-3) 0 0; padding: var(--space-4); border-radius: 22px; background: color-mix(in srgb, #7fb8e6 13%, var(--surface)); }
  .langs { display: flex; flex-wrap: wrap; gap: 6px; font-family: var(--ui-font); }
  .langs button { min-height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; font-size: 0.88rem; cursor: pointer; }
  .langs button[aria-pressed='true'] { border-color: #7fb8e6; background: color-mix(in srgb, #7fb8e6 24%, transparent); }
  .langs .x { margin-left: auto; border-color: transparent; font-size: 1.2rem; }
  p { margin: 0; }
  .soft { color: var(--muted); }
  .share { justify-self: start; min-height: 46px; padding: 0 20px; border: 0; border-radius: 999px; background: #7fb8e6; color: #06121d; font: 700 0.95rem var(--ui-font); cursor: pointer; }
</style>
