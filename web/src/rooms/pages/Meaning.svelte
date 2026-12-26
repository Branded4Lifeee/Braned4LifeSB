<script lang="ts">
  // What each line means, before its words are learned. Siege asks, you answer
  // in your own words, and then you see what it means.
  import { host, named, placeOf, t, tongue, wordsOf } from '../host';
  import { heart } from '../heart';
  import { siegeProblem } from '../siege';
  import PickVerse from '../parts/PickVerse.svelte';
  const s = heart();
  interface Line { line: string; ask: string; means: string }
  let ref = $state('');
  let lines = $state<Line[]>([]);
  let i = $state(0);
  let mine = $state('');
  let shown = $state(false);
  let busy = $state(false);
  let problem = $state('');
  let added = $state(false);
  const lang = document.documentElement.lang.slice(0, 2) || 'en';
  async function choose(r: string) {
    ref = s.at = r;
    lines = []; i = 0; mine = ''; shown = added = false; problem = '';
    busy = true;
    scrollTo(0, 0);
    const got = await host.api('POST', '/siege/meaning', { ref: r.replace(/[ :]/g, '.'), lang }).catch(() => ({ status: 0, data: null }));
    if (ref !== r) return;
    busy = false;
    if (got.status === 200 && got.data?.lines?.length) lines = got.data.lines as Line[];
    else problem = siegeProblem(got);
  }
  function next() { i++; mine = ''; shown = false; scrollTo(0, 0); }
  async function learn() { const p = placeOf(ref); if (p) await host.learn([p]); added = true; }
</script>

{#if ref && busy}
  <h2 lang={tongue()}>{named(ref)}</h2>
  <p class="big" lang={tongue()}>{#await wordsOf(ref) then w}{w}{/await}</p>
  <p class="lead" role="status">{t('Siege is reading it with you…')}</p>
{:else if ref && problem}
  <p class="warn" role="alert">{problem}</p>
  <button class="btn wide" onclick={() => choose(ref)}>{t('Try again')}</button>
  <button class="btn soft wide top" onclick={() => (ref = '')}>{t('Another verse')}</button>
{:else if ref && i < lines.length}
  <p class="ref"><span lang={tongue()}>{named(ref)}</span> · {t('{n} of {all}', { n: i + 1, all: lines.length })}</p>
  <p class="big" lang={tongue()}>{#each lines as l, k (k)}<span class:now={k === i}>{l.line}</span>{' '}{/each}</p>
  <h3>{lines[i].ask}</h3>
  {#if shown}
    <p class="lead means" role="status">{lines[i].means}</p>
    <button class="btn wide" onclick={next}>{i + 1 < lines.length ? t('The next line') : t('Finish')}</button>
  {:else}
    <label>{t('In your own words')}<textarea bind:value={mine} maxlength="600" style="min-height:96px"></textarea></label>
    <button class="btn wide" onclick={() => (shown = true)}>{mine.trim() ? t('Show me what it means') : t('I am not sure. Show me.')}</button>
  {/if}
{:else if ref && lines.length}
  <div class="hero"><img src={host.art(82, true)} alt="" /><h2 lang={tongue()}>{named(ref)}</h2><p>{t('You know what it says. Now the words will have something to hold on to.')}</p></div>
  <div class="cards">{#each lines as l}<div class="card"><strong lang={tongue()}>{l.line}</strong><p>{l.means}</p></div>{/each}</div>
  <button class="btn wide" onclick={learn} disabled={added}>{added ? t('It is in Learn by heart') : t('Learn this one by heart')}</button>
  <button class="btn soft wide top" onclick={() => (ref = '')}>{t('Another verse')}</button>
{:else}
  <div class="hero"><img src={host.art(82, true)} alt="" /><h2>{t('Know what it means first')}</h2><p>{t('Siege asks you about a verse one line at a time. Words you understand are words you keep.')}</p></div>
  <PickVerse chosen={choose} />
  <p class="note">{t('A verse nobody has asked about yet counts as one question to Siege. What you write stays on this page.')}</p>
{/if}

<style>
  .ref { color: var(--accent); font-weight: 600; margin: 0 0 6px; }
  .big { font: clamp(1.5rem, 6.4vw, 2.1rem)/1.36 var(--reading-font); margin: 0 0 var(--space-4); }
  .big span { color: var(--muted); opacity: 0.6; transition: opacity 240ms, color 240ms; }
  .big .now { color: var(--text); opacity: 1; }
  .means { padding: var(--space-4); border-radius: 18px; background: color-mix(in srgb, var(--accent) 12%, var(--surface)); }
  .card strong { font: 600 1.15rem/1.3 var(--reading-font); }
  .top { margin-top: 10px; }
</style>
