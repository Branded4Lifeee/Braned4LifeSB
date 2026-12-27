<script lang="ts">
  // A question written by hand inside, answered on paper: photograph it, read
  // over what Siege wrote, print it, mail it.
  import { host, named, t } from '../host';
  import { help, type Part } from '../siege';
  import { passage } from '../passage';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Paper from '../parts/Paper.svelte';
  import type { Block } from '../print/plain';
  let pic = $state<Blob | null>(null), url = $state(''), text = $state(''), from = $state(''), busy = $state(false), bad = $state(''), danger = $state(false);
  let parts = $state<Part[]>([]);
  async function photo(where: 'camera' | 'album') { const f = await host.photo(where).catch(() => null); if (!f) return; URL.revokeObjectURL(url); pic = f; url = URL.createObjectURL(f); parts = []; }
  async function ask() { busy = true; bad = ''; danger = false; const r = await help('mail', pic ? { picture: pic } : { text }); busy = false; parts = r.parts; bad = r.bad; danger = r.danger; }
  const of = (k: string) => parts.filter((p) => p.k === k);
  const page = async (): Promise<Block[]> => {
    const out: Block[] = [];
    if (from.trim()) out.push({ k: 'p', t: `${from.trim()},`, size: 14, gap: 12 });
    out.push({ k: 'p', t: t('You asked:'), f: 'bold', gap: 2 }, { k: 'p', t: of('ASKED').map((p) => p.t).join(' '), size: 13, gap: 14 });
    for (const p of of('SAY')) out.push({ k: 'p', t: p.t, size: 13, gap: 10 });
    if (of('READ').length) out.push({ k: 'h', t: t('Read this'), size: 17 });
    for (const p of of('READ')) for (const r of p.refs) out.push({ k: 'p', t: named(r).replace(/:\d+$/, '') + (/:(.+)$/.exec(r)?.[0] ?? ''), f: 'bold', gap: 1 }, { k: 'p', t: await passage(r, 12), size: 12.5, gap: 4 }, { k: 'p', t: p.t, size: 11, ink: [0.42, 0.38, 0.33], gap: 12 });
    if (of('PRAY').length) out.push({ k: 'h', t: t('A prayer'), size: 17 }, { k: 'p', t: of('PRAY').map((p) => p.t).join(' '), size: 13, gap: 16 });
    out.push({ k: 'h', t: t('What do you want to ask next?'), size: 15 }, { k: 'lines', n: 6 }, { k: 'space', h: 8 }, { k: 'p', t: t('Written by Siege, an AI trained on the Bible, and read over by the person who sent it. It can be wrong. Ask the chaplain too.'), size: 9.5, ink: [0.42, 0.38, 0.33] });
    return out;
  };
</script>

<div class="hero"><img src={host.art(46, true)} alt="" /><h2>{t('Siege by mail')}</h2><p>{t('They write a question on paper. You send back an answer on paper.')}</p></div>
{#if danger}<HelpFirst country={host.country} open /><p class="warn">{t('This letter sounds like someone may be in danger. Call the prison or the hospital now and ask for the chaplain or the officer on duty. Do not wait for the mail.')}</p>{/if}
{#if !parts.length}
  {#if url}<img class="letter" src={url} alt={t('The letter you photographed')} />{/if}
  <div class="line even"><button class="btn" class:soft={!!pic} onclick={() => photo('camera')}>{pic ? t('Another photo') : t('Photograph the question')}</button><button class="btn soft" onclick={() => photo('album')}>{t('From my photos')}</button></div>
  {#if !pic}<label>{t('Or type it')}<textarea rows="4" bind:value={text} maxlength="3000"></textarea></label>{/if}
  <button class="btn wide" disabled={busy || (!pic && text.trim().length < 5)} onclick={ask}>{busy ? t('Reading the letter…') : t('Write the answer')}</button>
{:else}
  <p class="lead">{t('Read it over before you print it. Change anything. You know them; Siege does not.')}</p>
  <label>{t('Who is it for? Their first name')}<input type="text" bind:value={from} maxlength="40" /></label>
  {#each parts as p, i (i)}<div class="part"><span class="eyebrow">{p.k === 'ASKED' ? t('You asked:') : p.k === 'SAY' ? t('The answer') : p.k === 'READ' ? t('Read this') : t('A prayer')}{#if p.refs.length}: {p.refs.map(named).join(', ')}{/if}</span><textarea rows="3" aria-label={t('The answer')} bind:value={p.t}></textarea><button class="btn soft" onclick={() => (parts = parts.filter((_, j) => j !== i))}>{t('Take it out')}</button></div>{/each}
  <Paper name="answer" label={t('Print the answer')} blocks={page} />
  <button class="btn soft wide gap" onclick={() => { parts = []; pic = null; url = ''; text = ''; }}>{t('Another letter')}</button>
{/if}
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
<h2>{t('Before you mail it')}</h2>
<p>{t('Most prisons take only plain white paper and black ink, with no staples, stickers or perfume. Many want the prisoner’s full name and number on every page. Look at their mail rules first. Some scan all the mail, so write nothing you would not want read.')}</p>
<p class="note">{t('The photo is sent once to be read, and is not kept. Cover names and numbers with your finger if you like.')}</p>

<style>
  .letter { display: block; width: 100%; max-height: 60vh; object-fit: contain; border-radius: 10px; background: #efe5d0; } .part { display: grid; gap: 8px; margin: var(--space-4) 0; justify-items: start; } .gap { margin-top: 10px; }
</style>
