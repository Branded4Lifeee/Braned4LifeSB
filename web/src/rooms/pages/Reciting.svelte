<script lang="ts">
  // On a call: one says the verse, the other phone follows and marks what is
  // missed. The two pages never talk to each other; the two people do.
  import { host, named, placeOf, t, tongue, wordsOf } from '../host';
  import { heart, note, split } from '../heart';
  import PickVerse from '../parts/PickVerse.svelte';
  import SayIt from '../parts/SayIt.svelte';
  const s = heart();
  // #JHN.3.16 opens the listener's side.
  const from = /^([A-Z0-9]{3})\.(\d+)\.(\d+)$/.exec(host.link ?? '');
  const linked = from ? `${from[1]} ${from[2]}:${from[3]}` : '';
  let side = $state<'' | 'say' | 'listen'>(linked && placeOf(linked) ? 'listen' : '');
  let ref = $state(linked && placeOf(linked) ? linked : '');
  let missed = $state<boolean[]>([]);
  let copied = $state(false);
  let kept = $state(false);
  let ears = $state(false);
  const words = $derived(ref ? wordsOf(ref).then(split) : null);
  const link = $derived(`${host.site}heart/reciting#${ref.replace(/[ :]/g, '.')}`);
  function choose(r: string) { ref = s.at = r; missed = []; kept = ears = false; scrollTo(0, 0); }
  async function send() { copied = await host.share(`${t('Can you listen to me say {verse} from memory? Open this and follow along:', { verse: named(ref) })} ${link}`); }
  function keepThem(n: number) { note(s, ref, Array.from({ length: n }, (_, i) => !missed[i])); kept = true; const p = placeOf(ref); if (p) void host.practised(p, !missed.some(Boolean)); }
  const count = $derived(missed.filter(Boolean).length);
</script>

{#snippet verse(tap: boolean)}
  {#if words}{#await words then all}
    <p class="big" lang={tongue()}>{#each all as w, i (i)}<button disabled={!tap} class:miss={missed[i]} aria-pressed={!!missed[i]} onclick={() => (missed[i] = !missed[i])}>{w.word}</button>{w.after}{/each}</p>
    {#if side === 'say' && !kept}<button class="btn wide" onclick={() => keepThem(all.length)}>{count ? t('Keep these to work on') : t('I had every word')}</button>{/if}
  {/await}{/if}
{/snippet}

{#if !side}
  <div class="hero"><img src={host.art(38, true)} alt="" /><h2>{t('Say it to someone who loves you')}</h2><p>{t('Call them. You say the verse from memory, and their phone shows them the words.')}</p></div>
  <button class="btn wide" onclick={() => (side = 'say')}>{t('I will say it')}</button>
  <button class="btn soft wide top" onclick={() => (side = 'listen')}>{t('I will listen')}</button>
{:else if !ref}
  <PickVerse chosen={choose} />
{:else if side === 'listen'}
  <p class="ref" lang={tongue()}>{named(ref)}</p>
  <p class="lead">{t('Let them get to the end. Tap a word when they miss it or change it.')}</p>
  {@render verse(true)}
  <p class="lead" role="status">{count ? t('When they finish, tell them these words.') : t('Not a word missed so far. Tell them so.')}</p>
  {#if ears && words}{#await words then all}<div class="card"><SayIt text={all.map((w) => w.word + w.after).join('')} label={t('Listen on the loudspeaker')} done={(got) => (missed = got.map((x) => !x))} /></div>{/await}
  {:else}<button class="btn soft wide" onclick={() => (ears = true)}>{t('Let this phone listen too')}</button><p class="note">{t('Put the call on the loudspeaker of another phone near this one. It writes down what is said, marks the misses, and drops the recording.')}</p>{/if}
{:else}
  <p class="ref" lang={tongue()}>{named(ref)}</p>
  <p class="lead">{t('Send them this, call them, and say it with your eyes off the screen.')}</p>
  <button class="btn wide" onclick={send}>{t('Send them the words to follow')}</button>
  {#if copied}<p class="note" role="status">{t('Copied. Paste it into a message to them.')}</p>{/if}
  <details><summary>{t('We are done. What did I miss?')}</summary>
    <p class="note">{t('Tap the words they tell you.')}</p>
    {@render verse(true)}
    {#if kept}<p class="lead" role="status">{count ? t('They are waiting for you in Where you slip.') : t('Every word. Well done.')}</p>{#if count}<button class="btn soft wide" onclick={() => host.visit('heart/slips')}>{t('Work on them now')}</button>{/if}{/if}
  </details>
  <button class="btn soft wide top" onclick={() => (ref = '')}>{t('Another verse')}</button>
{/if}

<style>
  .ref { color: var(--accent); font: 600 1.2rem var(--ui-font); margin: 0 0 6px; }
  .big { font: clamp(1.7rem, 7.4vw, 2.5rem)/1.5 var(--reading-font); margin: 0 0 var(--space-4); }
  .big button { display: inline; padding: 5px 1px; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; opacity: 1; }
  .miss { color: #e88a63 !important; text-decoration: underline wavy 2px !important; text-underline-offset: 7px; }
  .top { margin-top: 10px; }
  details { margin-top: var(--space-4); } summary { min-height: 48px; display: flex; align-items: center; color: var(--accent); font-weight: 600; cursor: pointer; }
</style>
