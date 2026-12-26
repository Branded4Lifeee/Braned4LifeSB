<script lang="ts">
  // You know a passage when you can say it to someone else. A minute aloud,
  // and Siege shows what you caught and what you missed.
  import { toWav, wav } from '../../lib/siege/voice/sound';
  import { host, named, refAt, t, tongue, typed, type Place } from '../host';
  import { siegeProblem } from '../siege';
  import Recorder from '../parts/Recorder.svelte';
  import Ref from '../parts/Ref.svelte';

  interface Taught { points: { says: string; ref: string | null; caught: boolean }[]; added: string; word: string }
  const START: [string, number][] = [['LUK 15:11', 32], ['PSA 23:1', 6], ['ROM 8:31', 39], ['JHN 3:1', 21], ['MAT 5:1', 16], ['EPH 2:1', 10]];
  let at = $state<(Place & { to?: number }) | null>(host.given?.place ?? null);
  let said = $state('');
  let read = $state(false);
  let words = $state('');
  let busy = $state<'' | 'hear' | 'weigh'>('');
  let problem = $state('');
  let got = $state<Taught | null>(null);
  let kept = $state(false);
  const lang = document.documentElement.lang.slice(0, 2) || 'en';
  const all = $derived(at ? host.verses(at.book, at.chapter).then((vs) => vs.filter((v) => !at!.verse || (v.n >= at!.verse && v.n <= (at!.to ?? at!.verse)))) : null);
  const name = $derived(at ? `${named(refAt(at))}${at.verse && at.to && at.to > at.verse ? `–${at.to}` : ''}` : '');
  const token = $derived(at ? `${refAt(at).replace(/[ :]/g, '.')}${at.verse && at.to && at.to > at.verse ? `-${at.to}` : ''}` : '');
  function choose(p: (Place & { to?: number }) | null) {
    problem = p ? '' : t('Write a passage such as Psalm 23 or Romans 8:31-39.');
    if (p) { at = p; read = false; got = null; words = ''; scrollTo(0, 0); }
  }
  /** At most 44 seconds go to be written down at once. */
  async function hear(file: Blob) {
    busy = 'hear';
    problem = '';
    try {
      const sound = new Int16Array((await (await toWav(file)).arrayBuffer()).slice(44));
      const piece = 44 * 16_000;
      const out: string[] = [];
      for (let i = 0; i < Math.min(sound.length, piece * 5); i += piece) {
        const r = await host.api('POST', `/siege/hear?lang=${lang}`, wav(Float32Array.from(sound.subarray(i, i + piece), (x) => x / 32768), 16_000));
        if (r.status !== 200) { problem = siegeProblem(r); break; }
        out.push(String(r.data?.text ?? ''));
      }
      words = [words, ...out].join(' ').trim();
      if (!problem && words.length < 30) problem = t('Little could be heard. Record again closer to the phone, or write it below.');
    } catch {
      problem = t('That recording could not be read. Record again, or write it below.');
    } finally {
      busy = '';
    }
    if (!problem) await weigh();
  }
  async function weigh() {
    busy = 'weigh';
    problem = '';
    const r = await host.api('POST', '/siege/teach', { ref: token, words, lang });
    busy = '';
    if (r.status !== 200) return void (problem = r.data?.error === 'danger' ? t('What you said sounds heavy. Please talk to someone now: a person near you, your pastor, or a helpline.') : r.data?.error === 'too short' ? t('Say a little more about it first.') : siegeProblem(r));
    got = r.data as Taught;
    scrollTo(0, 0);
    const missed = got.points.filter((p) => !p.caught);
    kept = missed.length > 0;
    if (kept) await host.remember(t('What I missed in {passage}', { passage: name }), missed.map((p) => ({ q: t('What does {ref} say?', { ref: named(place(p.ref ?? token)) }), a: p.says, ref: place(p.ref ?? token) })));
  }
  /** "JHN.3.16-17" as "JHN 3:16". */
  const place = (tok: string) => tok.replace(/-.*$/, '').replace('.', ' ').replace('.', ':');
  const caught = $derived(got?.points.filter((p) => p.caught) ?? []);
  const missed = $derived(got?.points.filter((p) => !p.caught) ?? []);
</script>

{#if got}
  <p class="eyebrow" lang={tongue()}>{name}</p>
  <div class="score"><strong>{caught.length}<small>/{got.points.length}</small></strong><p class="lead">{got.word}</p></div>
  {#if caught.length}<h2>{t('What you caught')}</h2><ul>{#each caught as p}<li class="yes">{p.says}</li>{/each}</ul>{/if}
  {#if missed.length}<h2>{t('What you missed')}</h2><div class="cards">{#each missed as p}<div class="card"><p>{p.says}</p>{#if p.ref}<Ref at={place(p.ref)} />{/if}</div>{/each}</div>{#if kept}<p class="note">{t('Siege asks you about these again tomorrow, under Things to remember.')}</p>{/if}{/if}
  {#if got.added}<h2>{t('Not in this passage')}</h2><p class="card">{got.added}</p>{/if}
  <button class="btn wide top" onclick={() => { got = null; read = false; words = ''; }}>{t('Try it again')}</button>
  <button class="btn soft wide top" onclick={() => { got = null; at = null; words = ''; }}>{t('Another passage')}</button>
{:else if at && !read}
  <h2 lang={tongue()}>{name}</h2>
  <p class="lead">{t('Read it once or twice. Then close it, and explain it aloud as if to a friend.')}</p>
  {#await all then vs}<div class="text" lang={tongue()}>{#each vs ?? [] as v}<p><sup>{v.n}</sup> {v.text}</p>{/each}</div>{/await}
  <button class="btn wide low" onclick={() => { read = true; scrollTo(0, 0); }}>{t('Close it, I am ready')}</button>
  <button class="btn soft wide top" onclick={() => (at = null)}>{t('Another passage')}</button>
{:else if at}
  <div class="hero"><img src={host.art(61, true)} alt="" /><span class="eyebrow">{t('About a minute')}</span><h2 lang={tongue()}>{name}</h2><p>{t('Tell it in your own words: what happens, what it says about God, why it matters.')}</p></div>
  {#if busy}<p class="lead" role="status">{busy === 'hear' ? t('Writing down what you said…') : t('Reading the passage beside it…')}</p>
  {:else}
    <Recorder done={(file) => void hear(file)} />
    <label>{t('Or write it')}<textarea bind:value={words} maxlength="5000"></textarea></label>
    {#if words.trim().length >= 30}<button class="btn wide" onclick={weigh}>{t('Show me what I caught')}</button>{/if}
  {/if}
  {#if problem}<p class="warn" role="alert">{problem}</p>{/if}
  <button class="btn soft wide top" onclick={() => (read = false)}>{t('Look at it once more')}</button>
  <p class="note">{t('Your recording is written down and dropped. It counts as one question to Siege.')}</p>
{:else}
  <div class="hero"><img src={host.art(61, true)} alt="" /><h2>{t('You know it when you can teach it')}</h2><p>{t('Explain a passage aloud for a minute. Siege shows what you caught, what you missed, and anything you added.')}</p></div>
  <div class="cards two">{#each START as [ref, to]}<button class="card" onclick={() => choose(typed(`${named(ref)}-${to}`))}><strong lang={tongue()}>{named(ref)}–{to}</strong></button>{/each}</div>
  <form class="line" onsubmit={(e) => { e.preventDefault(); choose(typed(said)); }}><input type="text" bind:value={said} placeholder={t('Psalm 23, or Romans 8:31-39')} aria-label={t('A passage')} style="flex:1;width:auto" /><button class="btn">{t('This one')}</button></form>
  {#if problem}<p class="warn" role="alert">{problem}</p>{/if}
{/if}

<style>
  .text { font-family: var(--reading-font); font-size: 1.14rem; line-height: 1.62; } .text p { margin: 0 0 0.5em; } sup { color: var(--accent); font-size: 0.66em; }
  .low { position: sticky; bottom: 84px; margin-top: 14px; }
  .top { margin-top: 10px; }
  .score { text-align: center; } .score strong { font: 600 clamp(6rem, 32vw, 10rem) / 0.95 var(--reading-font); color: var(--accent); } .score small { font-size: 0.4em; color: var(--muted); }
  ul { margin: 0; padding: 0; list-style: none; } .yes { position: relative; padding: 10px 0 10px 34px; font-family: var(--reading-font); font-size: 1.12rem; line-height: 1.45; border-bottom: 1px solid var(--line); } .yes::before { content: '✓'; position: absolute; left: 4px; color: #6fa36a; font-weight: 700; }
</style>
