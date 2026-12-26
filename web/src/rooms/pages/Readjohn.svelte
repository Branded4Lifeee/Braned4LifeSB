<script lang="ts">
  // Reading for grown people who were never taught. The book is John's Gospel.
  // Everything on the page can be heard, so nobody needs to read to begin.
  import { onDestroy } from 'svelte';
  import { host, named, placeOf, t, wordsOf } from '../host';
  import { keep } from '../keep.svelte';
  import { chime, finish, listen } from '../ear';
  import data from '../content/tongues.json';
  const s = keep('readjohn', { on: 0, done: {} as Record<number, boolean> });
  const all = data.read;
  let step = $state(0);
  let lit = $state('');
  let mark = $state('');
  let told = $state('');
  let verse = $state('');
  let list = $state(false);
  const L = $derived(all[s.on]);
  $effect(() => { const r = L.ref; const p = placeOf(r)!; void host.verses(p.book, p.chapter, 'en').then((v) => (verse = v.find((x) => x.n === p.verse)?.text ?? '')); });
  onDestroy(() => host.hush());
  const clean = (x: string) => x.toLowerCase().replace(/[^a-z']/g, '');
  /** Every word taught up to here. */
  const known = $derived(new Set(all.slice(0, s.on + 1).flatMap((x) => [...x.words, ...x.sight, ...x.line.split(' ')]).map(clean)));
  let turn = 0;
  async function say(x: string, rate = 0.7) { turn++; lit = x; await host.say(x, 'en', rate).catch(() => {}); if (lit === x) lit = ''; }
  /** Reads a line with each word lit in turn. */
  async function line(x: string) { const mine = ++turn; for (const [i, w] of x.split(' ').entries()) { if (mine !== turn) return; lit = `${i} ${w}`; await host.say(w, 'en', 0.75).catch(() => {}); } if (mine === turn) { lit = ''; await host.say(x, 'en', 0.85).catch(() => {}); } }
  const STEPS = $derived([
    { how: 'Look at the big letters. Tap them, and hear the word they begin. Say it after me.' },
    { how: 'Now read these words. Look at each letter first, then say the word. Tap it to hear if you were right.' },
    { how: 'Some words you just learn by sight. Tap each one and look at it for a while.' },
    { how: 'Read this line by yourself. Then tap the button and read it to me.' },
    { how: 'This is from the Bible, from John. The bright words are ones you can read. Read them, and I will read the rest.' },
  ]);
  const has = (n: number) => n !== 2 || L.sight.length > 0;
  function to(n: number) { host.hush(); turn++; told = ''; step = n; scrollTo(0, 0); void say(STEPS[n].how, 0.95); }
  function next() {
    let n = step + 1;
    while (n < 5 && !has(n)) n++;
    if (n < 5) return to(n);
    s.done[s.on] = true;
    if (s.on + 1 < all.length) { s.on++; to(0); } else { list = true; void say('You have done every lesson. You can read. Open John, chapter one.', 0.9); }
  }
  async function hear() {
    if (mark) return finish();
    host.hush(); told = ''; mark = 'on';
    await chime();
    const got = await listen(() => {}, 'en');
    mark = '';
    if ('why' in got) { told = got.why === 'silent' ? 'I did not hear you. Come closer, and try again.' : got.why === 'mic' ? 'I am not allowed to hear you. That is all right. Read it out loud anyway.' : 'I cannot listen right now. Read it out loud anyway.'; return void say(told, 0.95); }
    const heard = new Set(got.text.toLowerCase().split(/[^a-z']+/));
    const missed = L.line.split(' ').map(clean).filter((w) => w && !heard.has(w));
    told = missed.length ? `Good. Look at this one again: ${missed[0]}.` : 'Yes. You read it.';
    void say(told, 0.95);
  }
</script>

{#if list}
  <h2>{t('Every lesson')}</h2>
  <ol class="all">{#each all as x, i (i)}<li><button class:did={s.done[i]} onclick={() => { s.on = i; list = false; to(0); }}><b lang="en">{x.new.join(' ')}</b><span>{i + 1}{s.done[i] ? ' ✓' : ''}</span></button></li>{/each}</ol>
{:else}
  <div class="bar"><i style="width:{((s.on * 5 + step) / (all.length * 5)) * 100}%"></i></div>
  <button class="how" lang="en" onclick={() => say(STEPS[step].how, 0.95)}><i aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9z M16 8.500a5 5 0 0 1 0 7l1.400 1.400a7 7 0 0 0 0-9.800z" /></svg></i><span>{STEPS[step].how}</span></button>
  <div lang="en" class="stage">
    {#if step === 0}{#each L.new as n, i (n)}<button class="letter" class:lit={lit === L.key[i]} onclick={() => say(L.key[i])}><strong>{n}</strong><span>{#each L.key[i].split(new RegExp(`(${n})`, 'i')) as p, k (k)}{#if p.toLowerCase() === n}<b>{p}</b>{:else}{p}{/if}{/each}</span></button>{/each}
    {:else if step === 1}<div class="words">{#each L.words as w (w)}<button class:lit={lit === w} onclick={() => say(w)}>{w}</button>{/each}</div>
    {:else if step === 2}<div class="words sight">{#each L.sight as w (w)}<button class:lit={lit === w} onclick={() => say(w)}>{w}</button>{/each}</div>
    {:else if step === 3}<p class="line1">{#each L.line.split(' ') as w, i (i)}<span class:lit={lit === `${i} ${w}`}>{w}</span>{' '}{/each}</p>
      <button class="btn wide" onclick={hear}>{mark ? t('I am listening. Tap when you are done') : t('Hear me read')}</button>
      <button class="btn soft wide" onclick={() => line(L.line)}>{t('Read it to me')}</button>
      {#if told}<p class="lead" role="status">{told}</p>{/if}
    {:else}<p class="verse">{#each verse.split(' ') as w, i (i)}<button class:known={known.has(clean(w))} class:lit={lit === `${i} ${w}`} onclick={() => say(clean(w))}>{w}</button>{' '}{/each}</p><p class="note">{named(L.ref)}</p>
      <button class="btn soft wide" onclick={() => line(verse)}>{t('Read it to me')}</button>{/if}
  </div>
  <button class="btn wide next" onclick={next}>{step < 4 ? t('Go on') : s.on + 1 < all.length ? t('Next lesson') : t('Finish')} →</button>
  <div class="line even"><button class="btn soft" disabled={!step} onclick={() => { let n = step - 1; while (n > 0 && !has(n)) n--; to(n); }}>← {t('Back')}</button><button class="btn soft" onclick={() => (list = true)}>{t('Every lesson')}</button></div>
{/if}
<p class="note">{t('{n} short lessons. If you help someone with this, sit beside them and let them do the tapping.', { n: all.length })}</p>

<style>
  .how { display: grid; grid-template-columns: 56px 1fr; gap: 14px; align-items: center; width: 100%; margin: 16px 0; padding: 14px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); color: var(--text); font: 400 1.1rem/1.45 var(--ui-font); text-align: left; cursor: pointer; } .how i { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 50%; background: var(--accent); color: var(--bg); } .how svg { width: 30px; }
  .stage { min-height: 300px; display: grid; align-content: center; gap: 12px; }
  .letter { display: flex; align-items: baseline; justify-content: center; gap: 26px; min-height: 130px; border: 0; border-radius: 24px; background: var(--surface); color: var(--text); cursor: pointer; } .letter strong { font: 600 clamp(5rem, 26vw, 8rem)/1 var(--reading-font); color: var(--accent); } .letter span { font: 400 clamp(2rem, 9vw, 3rem) var(--reading-font); } .letter b { color: var(--accent); font-weight: 600; }
  .words { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; } .words button { min-height: 92px; border: 2px solid var(--line); border-radius: 18px; background: var(--surface); color: var(--text); font: 400 clamp(2rem, 9.500vw, 3rem) var(--reading-font); cursor: pointer; }
  .letter.lit, .words .lit, .line1 .lit, .verse .lit { background: var(--accent) !important; color: var(--bg) !important; } .letter.lit strong, .letter.lit b { color: var(--bg); } .line1 span { padding: 0 4px; border-radius: 8px; }
  .line1 { margin: 0 0 14px; text-align: center; font: 400 clamp(2.2rem, 10vw, 3.4rem)/1.35 var(--reading-font); }
  .verse { margin: 0; font: 400 clamp(1.7rem, 7.600vw, 2.4rem)/1.55 var(--reading-font); } .verse button { padding: 0 3px; border: 0; border-radius: 8px; background: none; color: var(--muted); font: inherit; cursor: pointer; } .verse .known { color: var(--text); text-decoration: underline; text-decoration-color: var(--accent); text-underline-offset: 6px; }
  .next { margin-top: 16px; font-size: 1.2rem; } .all { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 0; padding: 0; list-style: none; } .all button { display: grid; place-items: center; width: 100%; min-height: 84px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); color: var(--text); cursor: pointer; } .all b { font: 600 1.6rem var(--reading-font); } .all span { color: var(--muted); } .did { border-color: var(--accent) !important; }
</style>
