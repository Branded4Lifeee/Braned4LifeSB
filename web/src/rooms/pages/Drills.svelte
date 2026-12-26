<script lang="ts">
  // The voice says half, you say the rest, and it tells you if you had it.
  // After the first tap nothing has to be looked at or touched.
  import { onDestroy } from 'svelte';
  import { host, named, refAt, t, tongue, wordsOf } from '../host';
  import { FIGHTS, HAD, halfAt, heard, heart, hush, note, share, speak, split } from '../heart';
  import { chime, deaf, listen } from '../ear';
  const s = heart();
  type Doing = '' | 'say' | 'hear' | 'weigh' | 'over';
  let doing = $state<Doing>('');
  let line = $state('');
  let ref = $state('');
  let loud = $state(0);
  let from = $state<'mine' | 'twelve'>('twelve');
  let mine = $state<string[]>([]);
  let had = $state(0);
  let asked = $state(0);
  let checks = true;
  let run = 0;
  void Promise.all([host.due(), host.learning()]).then(([due, all]) => {
    mine = [...new Set([...due, ...all].map(refAt))].slice(0, 20);
    if (mine.length) from = 'mine';
  });
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  async function tell(words: string) { line = words; await host.say(words, undefined, 0.95); }

  async function start() {
    const mineRun = ++run;
    const on = () => mineRun === run;
    checks = true;
    had = asked = 0;
    host.awake(true);
    const list = from === 'mine' ? mine : FIGHTS.map((f) => f.ref);
    // Your turn is told once, then only by the two notes.
    await chime();
    if (!on()) return;
    doing = 'say';
    await tell(t('I say the first half. After the two notes, you say the rest.'));
    for (let i = 0; on() && i < list.length; i++) {
      ref = list[i];
      const text = await wordsOf(ref);
      if (!text) continue;
      const words = split(text);
      const half = halfAt(ref, text);
      const rest = words.slice(half).map((w) => w.word).join(' ');
      asked++;
      for (let go = 0; on() && go < 2; go++) {
        doing = 'say';
        line = go ? t('Once more.') : named(ref);
        if (!go && !s.at) s.at = ref;
        await host.say(go ? t('Once more.') : named(ref), go ? undefined : 'en', 0.95);
        if (!on()) return;
        await speak(ref, 0);
        if (!on()) return;
        await chime();
        let got: boolean[] | null = null;
        if (checks) {
          doing = 'hear';
          line = t('Your turn');
          const said = await listen((n) => (loud = n));
          loud = 0;
          if (!on()) return;
          doing = 'say';
          if ('text' in said) got = heard(rest, said.text);
          else if (said.why === 'silent') got = heard(rest, '');
          else {
            checks = false;
            await tell(said.why === 'mic' ? t('I cannot hear you, so check yourself.') : t('I cannot check any more right now, so check yourself.'));
            if (!on()) return;
          }
        } else {
          doing = 'hear';
          line = t('Your turn');
          await wait(1200 + rest.length * 85);
          if (!on()) return;
          doing = 'say';
        }
        if (got) {
          // Silence is not a mistake to keep.
          if (got.some(Boolean)) note(s, ref, got, half);
          if (share(got) >= HAD) {
            had++;
            await chime(true);
            await tell(share(got) === 1 ? t('Yes. Every word.') : t('Yes. You had it.'));
            if (on()) void host.practised(place(ref), go === 0);
            break;
          }
          await tell(got.some(Boolean) ? t('Nearly. Listen.') : t('Listen.'));
        }
        if (!on()) return;
        line = joinedRest(words, half);
        await speak(ref, 1);
        if (!on()) return;
        if (got && go === 1) void host.practised(place(ref), false);
        if (!got) break;
      }
      await wait(700);
    }
    if (!on()) return;
    doing = 'over';
    await tell(t('That is all of them. Ride safe.'));
    host.awake(false);
  }
  const joinedRest = (words: { word: string; after: string }[], half: number) => words.slice(half).map((w) => w.word + w.after).join('');
  const place = (r: string) => { const [code, at] = r.split(' '); const [chapter, verse] = at.split(':').map(Number); return { book: host.books.find((b) => b.code === code)!.id, chapter, verse }; };
  function stop() { run++; hush(); deaf(); host.awake(false); doing = ''; loud = 0; }
  onDestroy(stop);
</script>

<svelte:window onkeydown={(e) => { if (doing && e.key === 'Escape') stop(); }} />

<div class="hero"><img src={host.art(31, true)} alt="" /><h2>{t('I say half. You say the rest.')}</h2><p>{t('Out loud, on the road, without looking. It tells you if you had it.')}</p></div>
{#if mine.length}
  <div class="seg" role="group" aria-label={t('Which verses')}><button aria-pressed={from === 'mine'} onclick={() => (from = 'mine')}>{t('Verses you are learning')}</button><button aria-pressed={from === 'twelve'} onclick={() => (from = 'twelve')}>{t('Twelve verses for the fight')}</button></div>
{/if}
<button class="btn wide go" onclick={start}>{t('Start the drill')}</button>
<p class="note">{t('Press start before you set off, and leave the phone alone on the road.')}</p>
<p class="note">{t('What you say is written down to check it, and dropped. The recording is not kept.')}</p>
{#if Object.keys(s.slips).length}<button class="btn soft wide" onclick={() => host.visit('heart/slips')}>{t('Work on the words you miss')}</button>{/if}

{#if doing}
  <div class="full road" role="dialog" aria-modal="true" aria-label={t('Road drills')}>
    <p class="ref" lang={tongue()}>{ref ? named(ref) : ''}</p>
    <div class="lamp" class:hear={doing === 'hear'} style="--l:{loud}"><i></i></div>
    <p class="now" role="status">{line}</p>
    {#if doing === 'over'}
      <p class="tally">{t('{n} of {all} on your own.', { n: had, all: asked })}</p>
      <button class="stop" onclick={stop}>{t('Done')}</button>
    {:else}<button class="stop" onclick={stop}>{t('Stop')}</button>{/if}
  </div>
{/if}

<style>
  .go { min-height: 76px; font-size: 1.25rem; border-radius: 22px; }
  .road { grid-template-rows: auto 1fr auto auto; justify-items: center; padding: max(28px, env(safe-area-inset-top)) var(--space-5) max(24px, env(safe-area-inset-bottom)); text-align: center; background: radial-gradient(90% 50% at 50% 42%, #2a1a0c, #0b0908); }
  .ref { margin: 0; font: 600 1.3rem var(--ui-font); color: #f0bf62; min-height: 1.4em; }
  .lamp { display: grid; place-items: center; align-self: center; width: 220px; height: 220px; }
  .lamp i { width: 100px; height: 100px; border-radius: 50%; background: #5a4326; transition: transform 90ms linear, background 200ms; }
  .lamp.hear i { background: #f0bf62; box-shadow: 0 0 90px rgb(240 191 98 / 0.55); transform: scale(calc(1.1 + var(--l) * 0.9)); }
  .now { margin: 0 0 var(--space-4); min-height: 4.4em; font: 600 clamp(1.6rem, 7.4vw, 2.6rem)/1.14 var(--reading-font); text-wrap: balance; }
  .tally { color: #ddcfb6; margin: 0 0 var(--space-4); }
  .stop { width: 100%; max-width: 560px; min-height: 104px; border: 0; border-radius: 26px; background: #f6ecd8; color: #1a1206; font: 700 1.6rem var(--ui-font); cursor: pointer; }
  .stop:active { transform: scale(0.98); }
</style>
