<script lang="ts">
  // Only the words you miss, each in its own line, until they stop slipping.
  import { host, named, t, tongue, wordsOf } from '../host';
  import { bare, heart, note, split } from '../heart';
  const s = heart();
  interface Ask { ref: string; at: number; before: string; word: string; after: string; pick: string[] }
  let asks = $state.raw<Ask[] | null>(null);
  let i = $state(0);
  let wrong = $state('');
  let right = $state(false);
  let missedNow = false;
  let fixed = $state(0);
  const total = $derived(Object.values(s.slips).reduce((n, x) => n + Object.keys(x).length, 0));
  const refs = $derived(Object.keys(s.slips));
  const COMMON = 'and the with from your will shall who that but not for in of is are was his him you'.split(' ');
  async function start(only?: string) {
    const out: Ask[] = [];
    for (const ref of only ? [only] : refs) {
      const words = split(await wordsOf(ref));
      for (const n of Object.keys(s.slips[ref]).map(Number).sort((a, b) => a - b)) {
        const w = words[n];
        if (!w) continue;
        const others = [...new Set([...words.map((x) => x.word), ...COMMON])].filter((x) => bare(x) !== bare(w.word) && x.length <= w.word.length + 4 && x.length >= w.word.length - 4);
        const pick = [w.word];
        for (let k = 0; pick.length < 4 && k < others.length; k++) { const o = others[(n * 7 + k * 5) % others.length]; if (!pick.includes(o)) pick.push(o); }
        pick.sort((a, b) => ((bare(a).charCodeAt(1) || 0) * 31 + n * bare(a).length) % 7 - ((bare(b).charCodeAt(1) || 0) * 31 + n * bare(b).length) % 7);
        const from = Math.max(0, n - 7);
        out.push({ ref, at: n, before: (from ? '… ' : '') + words.slice(from, n).map((x) => x.word + x.after).join(''), word: w.word, after: w.after + words.slice(n + 1, n + 7).map((x) => x.word + x.after).join('') + (n + 7 < words.length ? ' …' : ''), pick });
      }
    }
    asks = out;
    i = fixed = 0;
    fresh();
  }
  function fresh() { wrong = ''; right = false; missedNow = false; scrollTo(0, 0); }
  function choose(w: string) {
    const a = asks![i];
    if (right) return;
    if (w !== a.word) { wrong = w; missedNow = true; return; }
    right = true;
    if (!missedNow) fixed++;
    note(s, a.ref, [!missedNow], a.at);
    setTimeout(() => { i++; fresh(); }, host.calm ? 500 : 750);
  }
</script>

{#if asks && i < asks.length}
  {@const a = asks[i]}
  <div class="bar"><i style="width:{(i / asks.length) * 100}%"></i></div>
  <p class="ref" lang={tongue()}>{named(a.ref)}</p>
  <p class="big" lang={tongue()}>{a.before}<span class="hole" class:right>{right ? a.word : ' '}</span>{a.after}</p>
  <div class="picks" lang={tongue()}>{#each a.pick as w (w)}<button class:wrong={wrong === w} class:right={right && w === a.word} onclick={() => choose(w)}>{w}</button>{/each}</div>
  <p class="note" role="status">{right ? t('That is it.') : wrong ? t('Not that one. Say the line aloud and try again.') : ''}</p>
  <button class="btn soft wide" onclick={() => (asks = null)}>{t('Stop here')}</button>
{:else if asks}
  <div class="hero"><img src={host.art(57, true)} alt="" /><h2>{t('{n} of {all} without a slip', { n: fixed, all: asks.length })}</h2><p>{total ? t('A word leaves this list when you have had it right as often as you missed it.') : t('Nothing left here. Say the whole verse to someone.')}</p></div>
  <button class="btn wide" onclick={() => (asks = null)}>{t('Done')}</button>
{:else if total}
  <p class="lead">{t('You do not need the whole verse again. You need these words.')}</p>
  <button class="btn wide" onclick={() => start()}>{total === 1 ? t('Work on 1 word') : t('Work on {n} words', { n: total })}</button>
  <div class="cards">
    {#each refs as ref (ref)}
      <button class="card" onclick={() => start(ref)}><strong lang={tongue()}>{named(ref)}</strong>
        {#await wordsOf(ref) then text}<p class="verse" lang={tongue()}>{#each split(text) as w, n (n)}<span class:miss={s.slips[ref][n]}>{w.word}</span>{w.after}{/each}</p>{/await}</button>
    {/each}
  </div>
{:else}
  <div class="hero"><img src={host.art(57, true)} alt="" /><h2>{t('Nothing is slipping')}</h2><p>{t('When you miss a word in a drill or a chapter, it waits for you here.')}</p></div>
  <button class="btn wide" onclick={() => host.visit('heart/drills')}>{t('Start a road drill')}</button>
{/if}

<style>
  .ref { color: var(--accent); font-weight: 600; margin: var(--space-4) 0 6px; }
  .big { font: clamp(1.6rem, 7vw, 2.3rem)/1.4 var(--reading-font); margin: 0 0 var(--space-5); min-height: 6em; text-wrap: pretty; }
  .hole { display: inline-block; min-width: 3.2em; border-bottom: 3px solid var(--accent); text-align: center; color: var(--accent); }
  .hole.right { min-width: 0; animation: land 240ms cubic-bezier(0.23, 1, 0.32, 1); }
  .picks { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .picks button { min-height: 68px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: 600 1.3rem var(--reading-font); cursor: pointer; transition: transform 160ms var(--ease-out); }
  .picks button:active { transform: scale(0.97); }
  .picks .wrong { opacity: 0.4; text-decoration: line-through; }
  .picks .right { background: var(--accent); color: var(--base); border-color: var(--accent); }
  .verse { font-family: var(--reading-font); color: var(--muted); }
  .verse .miss { color: #e88a63; font-weight: 700; }
  @keyframes land { from { opacity: 0; transform: translateY(-8px); } }
  @media (prefers-reduced-motion: reduce) { .hole.right { animation: none; } }
</style>
