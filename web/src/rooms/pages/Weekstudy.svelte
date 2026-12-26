<script lang="ts">
  // Sunday's sermon, turned into one evening for a small group.
  import { host, named, refAt, t, typed } from '../host';
  import { keep } from '../keep.svelte';
  import { siegeProblem } from '../siege';
  import Paper from '../parts/Paper.svelte';
  import { GREY, type Block } from '../print/plain';
  const s = keep('week', { title: '', at: '', notes: '', sum: [] as string[], ask: [] as string[], pray: '' });
  const lang = document.documentElement.lang.slice(0, 2) || 'en';
  let busy = $state(false);
  let bad = $state('');
  let changing = $state(false);
  let sent = $state(false);
  const place = $derived(typed(s.at));
  const ref = $derived(place ? `${named(refAt(place))}${place.to && place.to !== place.verse ? `-${place.to}` : ''}` : s.at);
  async function make(e?: Event) {
    e?.preventDefault();
    if (!place) { bad = t('Write the passage first, such as Luke 15:11-24.'); return; }
    if (s.notes.trim().length < 40) { bad = t('Write a little more about what was said. A few lines are enough.'); return; }
    busy = true;
    bad = '';
    const r = await host.api('POST', '/siege/week', { ref: refAt(place).replace(' ', '.').replace(':', '.'), title: s.title, notes: s.notes, lang }).catch(() => ({ status: 0, data: null }));
    if (r.status === 200 && r.data?.ask) { s.sum = r.data.sum; s.ask = r.data.ask; s.pray = r.data.pray; scrollTo(0, 0); } else bad = siegeProblem(r);
    busy = false;
  }
  const text = () => [s.title, ref, '', ...s.sum, '', ...s.ask.map((q, i) => `${i + 1}. ${q}`), '', s.pray].join('\n').trim();
  async function sheet(): Promise<Block[]> {
    const words = place ? (await host.verses(place.book, place.chapter)).filter((v) => !place.verse || (v.n >= place.verse && v.n <= (place.to ?? place.verse))).map((v) => v.text).join(' ') : '';
    return [{ k: 'h', t: s.title || t('The week’s study'), size: 28 }, { k: 'p', t: ref, f: 'bold', size: 14, ink: GREY }, { k: 'space', h: 8 }, ...s.sum.map((x): Block => ({ k: 'p', t: x, size: 14 })), ...(words && words.length < 3500 ? [{ k: 'rule' } as Block, { k: 'p', t: words, size: 12.5 } as Block, { k: 'rule' } as Block] : []), ...s.ask.flatMap((q, i): Block[] => [{ k: 'p', t: `${i + 1}. ${q}`, size: 15 }, { k: 'lines', n: 1 }, { k: 'space', h: 8 }]), { k: 'space', h: 8 }, { k: 'p', t: s.pray, size: 14 }];
  }
</script>

{#if s.ask.length && !changing}
  <p class="where">{ref}</p>
  <h2 class="name">{s.title || t('The week’s study')}</h2>
  {#each s.sum as x, i (i)}<p class="lead">{x}</p>{/each}
  <ol>{#each s.ask as _, i (i)}<li><textarea rows="1" aria-label={t('Question {n}', { n: i + 1 })} bind:value={s.ask[i]}></textarea></li>{/each}</ol>
  <label>{t('Prayer')}<textarea rows="4" bind:value={s.pray}></textarea></label>
  <button class="btn wide" onclick={async () => (sent = await host.share(text()))}>{t('Send it to the group')}</button>
  {#if sent}<p class="note" role="status">{t('Copied or sent.')}</p>{/if}
  <Paper soft name={s.title || 'study'} label={t('Print it')} blocks={sheet} />
  <div class="line even"><button class="btn soft" onclick={() => (changing = true)}>{t('A new sermon')}</button><button class="btn soft" onclick={() => host.visit('parish/monday')}>{t('Write the Monday letter')}</button></div>
  <p class="note">{t('Siege, an AI trained on the Bible, wrote this from your notes. Read it before you use it, and change what does not fit.')}</p>
{:else}
  <p class="lead">{t('Write down what was said on Sunday, even roughly. You get a short summary, five questions and a prayer for the groups that meet this week.')}</p>
  <form onsubmit={(e) => { void make(e).then(() => { if (!bad) changing = false; }); }}>
    <label>{t('Name of the sermon')}<input type="text" bind:value={s.title} maxlength="120" /></label>
    <label>{t('Main passage')}<input type="text" bind:value={s.at} maxlength="40" placeholder="Luke 15:11-24" /></label>
    <label>{t('What was said')}<textarea rows="9" bind:value={s.notes} maxlength="9000" placeholder={t('Your notes, the outline, or what you remember')}></textarea></label>
    <button class="btn wide" disabled={busy}>{busy ? t('Siege is writing it…') : t('Make the week’s study')}</button>
  </form>
  {#if s.ask.length}<button class="btn soft wide top" onclick={() => (changing = false)}>{t('Back to the last one')}</button>{/if}
  <p class="note">{t('The notes are read once to write this and are not kept. Leave out names and private things. A sermon page you recorded can make its own study, right on its page.')}</p>
{/if}
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}

<style>
  .where { margin: 0; color: var(--accent); font-weight: 600; } .name { margin-top: 4px !important; font-size: clamp(1.9rem, 8vw, 2.8rem); } ol { list-style: none; counter-reset: q; padding: 0; margin: 22px 0; display: grid; gap: 14px; } li { counter-increment: q; display: grid; grid-template-columns: 2.2rem 1fr; align-items: start; } li::before { content: counter(q); font: 600 2rem/1.3 var(--reading-font); color: var(--accent); } li textarea { font-size: 1.12rem; line-height: 1.45; min-height: 0; field-sizing: content; } .top { margin-top: 10px; } .wide + :global(*) { margin-top: 10px; }
</style>
