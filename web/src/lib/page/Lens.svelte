<script lang="ts">
  // "See it differently": every way to look at the chapter that is open. Some
  // stay on the page; the others open over it.
  import Sheet from '../Sheet.svelte';
  import { t, msg } from '../i18n/index.svelte';
  import { settings } from '../settings.svelte';
  import type { VoiceKind } from './page';

  export type Way = 'chat' | 'scroll' | 'bare' | 'gospels' | 'letter';
  let { open = $bindable(false), speakers, plain, moment, letter, choose }: { open: boolean; speakers: { name: string; color: string; kind: VoiceKind }[]; /** Not one of the 66 books: only the open-page ways work. */ plain: boolean; moment: boolean; letter: boolean; choose: (w: Way) => void } = $props();

  type Key = 'voices' | 'kinds' | 'who' | 'sky' | 'heart' | 'lights' | 'margins';
  const SWITCHES: [Key, string, string][] = [
    ['voices', msg('Speaker colors'), msg('Each voice in its own color, like a script')],
    ['kinds', msg('Promise or command'), msg('Promises, commands, questions and warnings, tinted')],
    ['who', msg('Who is “he”?'), msg('Tap he, she or they to see who it is')],
    ['sky', msg('Weather of the chapter'), msg('Rain in Genesis 7, night in John 3')],
    ['heart', msg('Heartbeat'), msg('Where the chapter runs high. Tap a peak to go there')],
    ['lights', msg('Siege in the margins'), msg('A small light where people often have a question')],
    ['margins', msg('Notes in the margin'), msg('Puns, echoes, Josephus and your own notes from years ago')],
  ];
  const WAYS: [Way, string, string, string][] = [
    ['chat', msg('Chat view'), msg('The same words as a message thread'), 'M4 5h12v8H9l-5 4z M9 16h7l4 3V9h-2'],
    ['scroll', msg('Scroll mode'), msg('One long parchment, unrolling sideways'), 'M6 4a2 2 0 0 1 2 2v12a2 2 0 1 1-4 0V6a2 2 0 0 1 2-2z M18 4a2 2 0 0 1 2 2v12a2 2 0 1 1-4 0V6a2 2 0 0 1 2-2z M8 7h8 M8 12h8 M8 17h8'],
    ['bare', msg('The original page'), msg('No numbers, headings or chapters'), 'M5 4h14v16H5z M8 8h8 M8 11h8 M8 14h8 M8 17h5'],
    ['gospels', msg('Four Gospels at once'), msg('The same moment, side by side'), 'M4 5v14 M9.3 5v14 M14.6 5v14 M20 5v14'],
    ['letter', msg('Open it as a letter'), msg('Who sent it, and what had gone wrong'), 'M3 6h18v12H3z M3 7l9 7 9-7'],
  ];
  const ways = $derived(WAYS.filter(([w]) => (w === 'gospels' ? moment : w === 'letter' ? letter : w === 'chat' ? speakers.length > 1 : true)));
</script>

<Sheet bind:open label={t('See it differently')}>
  <h2>{t('See it differently')}</h2>
  <nav class="ways">
    {#each ways as [w, title, under, icon] (w)}
      <button onclick={() => ((open = false), choose(w))}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d={icon} /></svg>
        <strong>{t(title)}</strong><span>{t(under)}</span>
      </button>
    {/each}
  </nav>
  {#if plain}
    <p class="quiet">{t('Colors, feelings and margin notes cover the 66 books that all the traditions share.')}</p>
  {:else}
    {#each SWITCHES as [key, title, under] (key)}
      <label class="row">
        <span>{t(title)}<small>{t(under)}</small></span>
        <input type="checkbox" bind:checked={settings[key]} />
      </label>
      {#if key === 'voices' && settings.voices && speakers.length}
        <ul class="cast" lang="en">{#each speakers as s (s.name)}<li style="--v: {s.color}">{s.name}</li>{/each}</ul>
      {/if}
    {/each}
    <p class="quiet">{t('Who speaks, who “he” is and what kind of sentence it is come from open scholarly data and from rules, so a few will be wrong.')}</p>
  {/if}
</Sheet>

<style>
  h2 { font-family: var(--reading-font); font-weight: 400; font-size: 1.7rem; margin: 0 0 var(--space-4); }
  .ways { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; margin-bottom: var(--space-3); }
  .ways button { display: grid; gap: 4px; align-content: start; min-height: 128px; padding: var(--space-4); border: 1px solid color-mix(in srgb, var(--accent) 22%, var(--line)); border-radius: 18px; background: var(--surface); color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .ways svg { fill: none; stroke: var(--accent); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; margin-bottom: 4px; }
  .ways strong { font: 500 1.08rem var(--reading-font); }
  .ways span { color: var(--muted); font-size: 0.86rem; line-height: 1.35; }
  .row { display: flex; justify-content: space-between; align-items: center; gap: var(--space-4); min-height: 60px; padding: 6px 0; border-top: 1px solid color-mix(in srgb, var(--line) 60%, transparent); cursor: pointer; }
  .row small { display: block; color: var(--muted); font-size: 0.86rem; }
  .row input { width: 24px; height: 24px; accent-color: var(--accent); flex: none; }
  .cast { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 0 0 var(--space-3); padding: 0; list-style: none; }
  .cast li { color: var(--v); font-weight: 600; font-size: 0.92rem; }
  .cast li::before { content: ''; display: inline-block; width: 9px; height: 9px; margin-right: 6px; border-radius: 50%; background: var(--v); }
  .quiet { color: var(--muted); font-size: 0.86rem; }
</style>
