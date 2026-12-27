<script lang="ts">
  // Answer the lie: a cold voice says the lies that were picked, and each time
  // Scripture is said back, the voice gets smaller, until it is quiet. The stop
  // button and the call are on the screen the whole time (notes/SOBER.md).
  import { onDestroy } from 'svelte';
  import { host, t, tongue, wordsOf, named } from '../host';
  import { keep } from '../keep.svelte';
  import { sober } from '../sober';
  import { deaf, finish, listen } from '../ear';
  import { heard, share } from '../heart';
  import { shake, spoken, stopSpoken, wait } from '../aloud';
  import live from '../content/live.json';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Reach from '../parts/Reach.svelte';
  const LIES: { x: string; ref: string }[] = live.lies;
  const s = sober();
  const k = keep<{ picked: number[]; won: number }>('lies', { picked: [], won: 0 });
  const flip = (i: number) => (k.picked = k.picked.includes(i) ? k.picked.filter((x) => x !== i) : k.picked.length < 3 ? [...k.picked, i] : k.picked);
  const ROUNDS = 3;
  let on = $state(false), at = $state(0), round = $state(0), turn = $state<'lie' | 'you' | 'quiet' | 'help'>('lie');
  let verse = $state(''), hear = $state(false), loud = $state(0), why = $state('');
  let run = 0;
  const lie = $derived(LIES[k.picked[at]]);
  const force = $derived(1 - round / ROUNDS);
  async function start() { on = true; at = 0; round = 0; host.awake(true); await say(); }
  async function say() {
    const mine = ++run;
    turn = 'lie'; why = '';
    verse = await wordsOf(lie.ref);
    await wait(700);
    if (mine !== run) return;
    if (round === 0) shake(120);
    await spoken(`lie-${k.picked[at] + 1}`, lie.x, { loud: [0.9, 0.45, 0.16][round], rate: 1 - round * 0.06 });
    if (mine === run) turn = 'you';
  }
  async function answered() {
    deaf(); hear = false; run++;
    if (++round < ROUNDS) return void say();
    if (at + 1 < k.picked.length) { at++; round = 0; return void say(); }
    turn = 'quiet'; k.won++; shake([60, 60, 200]);
  }
  /** The microphone only has to hear that something like the verse was said. */
  async function speak() {
    hear = true; why = '';
    const got = await listen((n) => (loud = n));
    if (!hear) return;
    hear = false; loud = 0;
    if ('text' in got && share(heard(verse, got.text)) >= 0.4) return void answered();
    why = 'text' in got || got.why === 'silent' ? t('Louder. Say it like you mean it.') : t('It cannot hear you right now. Say it anyway, and tap the button.');
  }
  function shut() { run++; deaf(); hear = false; stopSpoken(); on = false; host.awake(false); }
  function help() { run++; deaf(); hear = false; stopSpoken(); turn = 'help'; }
  onDestroy(() => { if (on) shut(); });
</script>

<HelpFirst country={host.country} />
<div class="hero gap"><img src={host.art(68, true)} alt="" /><h2>{t('Answer the lie')}</h2><p>{t('Jesus was told lies in the desert, and He answered each one with Scripture, out loud. Do the same.')}</p></div>
<div class="card warned"><h3>{t('Not tonight, if tonight is bad')}</h3><p>{t('You will hear a cold voice say the thing you picked. Do this on a steady day, or with someone in the room. If it starts to feel true, hit the big button. That is not losing.')}</p></div>
<h2>{t('Pick up to three you know')}</h2>
<div class="cards">{#each LIES as l, i (i)}<button class="card" class:on={k.picked.includes(i)} aria-pressed={k.picked.includes(i)} disabled={k.picked.length > 2 && !k.picked.includes(i)} onclick={() => flip(i)}><strong>{l.x}</strong><span>{t('Your answer: {ref}', { ref: named(l.ref) })}</span></button>{/each}</div>
{#if k.picked.length}<div class="sticky low"><button class="btn wide big" onclick={start}>{t('I am steady. Start.')}</button></div>{/if}
<button class="btn soft wide" onclick={() => host.visit('sober/sit')}>{t('I am not steady. Just sit with me.')}</button>
{#if k.won}<p class="note">{t('You have shut it up {n} times.', { n: k.won })}</p>{/if}

{#if on}
  <div class="full lie {turn}" style="--f:{turn === 'quiet' || turn === 'help' ? 0 : force}" role="dialog" aria-modal="true" aria-label={t('Answer the lie')}>
    <div class="body">
      {#if turn === 'quiet'}
        <h2 class="won">{t('Quiet.')}</h2><p>{t('It ran out of things to say. The Word did not.')}</p>
      {:else if turn === 'help'}
        <h2>{t('Good. Stopping was right.')}</h2><p>{t('That voice is a liar and it is off now. Do not sit with it by yourself.')}</p><Reach {s} /><HelpFirst country={host.country} open />
      {:else}
        <p class="cold" aria-live="polite">{lie.x}</p>
        <blockquote lang={tongue()} class:lit={turn === 'you'} style="--l:{loud}">{verse}<cite>{named(lie.ref)}</cite></blockquote>
        <p class="tell" role="status">{why || (turn === 'lie' ? ' ' : t('Say it out loud.'))}</p>
      {/if}
    </div>
    <div class="foot">
      {#if turn === 'you'}
        {#if hear}<button class="btn wide" onclick={finish}>{t('That was all of it')}</button>{:else}<div class="line even"><button class="btn" onclick={speak}>{t('Hear me say it')}</button><button class="btn soft" onclick={answered}>{t('I said it')}</button></div>{/if}
      {/if}
      {#if turn === 'quiet'}<button class="btn wide" onclick={shut}>{t('Amen')}</button>
      {:else if turn === 'help'}<button class="btn soft wide" onclick={shut}>{t('Close')}</button>
      {:else}<button class="stop" onclick={help}>{t('Stop')}</button>{/if}
    </div>
  </div>
{/if}

<style>
  .gap { margin-top: var(--space-4); } .big { min-height: 64px; font-size: 1.15rem; } .warned { gap: 8px; border-color: #b8371d; } .low { top: auto; bottom: 84px; margin: var(--space-4) 0; }
  .lie { grid-template-rows: 1fr auto; padding: max(28px, env(safe-area-inset-top)) var(--space-5) max(var(--space-4), env(safe-area-inset-bottom)); background: linear-gradient(rgb(20 40 58 / calc(var(--f) * 0.9)), transparent 60%), radial-gradient(90% 60% at 50% 100%, #55300f, #0b0908 70%); transition: background 900ms linear; }
  .body { align-self: center; max-width: 640px; width: 100%; margin: 0 auto; }
  .cold { margin: 0 0 var(--space-5); font: 600 calc(1.1rem + var(--f) * 1.7rem)/1.15 var(--ui-font); color: rgb(158 190 210 / calc(0.25 + var(--f) * 0.75)); letter-spacing: -0.01em; transition: all 900ms var(--ease-out); text-wrap: balance; }
  blockquote { margin: 0; font: 500 clamp(1.5rem, 6.6vw, 2.3rem)/1.3 var(--reading-font); color: rgb(253 241 217 / 0.45); transition: color 400ms; text-wrap: pretty; } .lit { color: #fdf1d9; text-shadow: 0 0 calc(12px + var(--l) * 50px) rgb(240 191 98 / 0.55); } cite { display: block; margin-top: 10px; font: 600 1rem var(--ui-font); color: #f0bf62; }
  .tell { min-height: 1.6em; color: #ddcfb6; } :global(.pg.rm) .body h2 { border: 0; padding: 0; margin: 0 0 12px; font: 600 clamp(2rem, 9vw, 3.4rem)/1.1 var(--reading-font); color: #fdf1d9; } .won { animation: come 1.2s var(--ease-out); }
  .foot { display: grid; gap: 12px; max-width: 560px; width: 100%; margin: 0 auto; } .foot .line { margin: 0; }
  .stop { min-height: 92px; border: 0; border-radius: 24px; background: #c93a20; color: #fff; font: 700 1.7rem var(--ui-font); cursor: pointer; }
  @keyframes come { from { opacity: 0; filter: blur(8px); } } @media (prefers-reduced-motion: reduce) { .won { animation: none; } }
</style>
