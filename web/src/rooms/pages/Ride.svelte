<script lang="ts">
  // Ten minutes with a craving: a road at night, and by the end it is morning.
  // The clock is a real one, so it is right even if the screen went off.
  import { onDestroy } from 'svelte';
  import { host, t } from '../host';
  import { sober } from '../sober';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Play from '../parts/Play.svelte';
  import Reach from '../parts/Reach.svelte';
  const s = sober();
  const LONG = 600;
  let from = $state(0);
  let left = $state(LONG);
  let voice = $state(true);
  let help = $state(false);
  let over = $state(false);
  let tick: ReturnType<typeof setInterval> | undefined;
  let spoken = -1;
  const LINES: [number, string][] = $derived([
    [0, t('You came here instead. That was the hard part. Stay with me.')],
    [25, t('Put both feet on the floor. Feel it hold you.')],
    [55, t('Breathe in slowly. And out, longer than you breathed in. Again.')],
    [100, t('This is a wave. It climbs, it breaks, it goes out. You do not have to fight it. You only have to outlast it.')],
    [150, t('God is faithful. He will not let this be more than you can stand. He makes a way out, and you are on it.')],
    [205, t('Stand up if you can. Get a glass of water. Drink all of it.')],
    [260, t('Where is it in your body? Your chest, your hands, your jaw? Let that one place go soft.')],
    [315, t('Halfway. Remember the morning after, all of it. You are not missing anything.')],
    [370, t('Say this with me: Lord, help. That is a whole prayer.')],
    [420, t('Look around. Name five things you can see. Say them out loud.')],
    [470, t('It is getting lighter. Feel for it. It is not as loud as it was.')],
    [525, t('Think of one person who is glad you are here today.')],
    [570, t('Nearly there. Breathe in. And out.')],
  ]);
  const gone = $derived(LONG - left);
  const line = $derived(LINES.filter(([at]) => at <= gone).at(-1)![1]);
  const p = $derived(gone / LONG);
  function start() {
    from = Date.now(); left = LONG; over = false; help = false; spoken = -1;
    host.awake(true);
    clearInterval(tick);
    tick = setInterval(step, 500);
    step();
  }
  function step() {
    left = Math.max(0, LONG - Math.floor((Date.now() - from) / 1000));
    const n = LINES.filter(([at]) => at <= LONG - left).length - 1;
    if (n !== spoken && left) { spoken = n; if (voice && !help) void host.say(LINES[n][1], undefined, 0.88); }
    if (!left && !over) { over = true; s.rides++; clearInterval(tick); host.awake(false); host.hush(); if (voice) void host.say(t('It passed. You are still here.'), undefined, 0.88); }
  }
  function stop() { clearInterval(tick); from = 0; host.hush(); host.awake(false); scrollTo(0, 0); }
  onDestroy(() => { clearInterval(tick); host.hush(); host.awake(false); });
</script>

<svelte:window onkeydown={(e) => { if (from && e.key === 'Escape') stop(); }} />

<HelpFirst country={host.country} />
<div class="hero gap"><img src={host.art(64, true)} alt="" /><h2>{t('Ten minutes. I will stay the whole way.')}</h2><p>{t('A craving climbs, peaks and passes. You only have to outlast this one.')}</p></div>
<button class="btn wide go" onclick={start}>{t('It is pulling at me. Start.')}</button>
<label class="tick"><input type="checkbox" bind:checked={voice} />{t('Read the words to me')}</label>
<Reach {s} />
{#if s.letter}<h2>{t('Your own voice')}</h2><Play name={s.letter.id} label={t('Your own voice')} />{:else}<button class="btn soft wide more" onclick={() => host.visit('sober/strong')}>{t('Record a letter for a day like this')}</button>{/if}
{#if s.rides}<p class="note">{t('You have ridden out {n} of these.', { n: s.rides })}</p>{/if}
<p class="note">{t('If you are shaking, sweating or seeing things after stopping alcohol, sleeping pills or benzodiazepines, this is not a craving to ride out. Get a doctor now.')}</p>

{#if from}
  <div class="full ride" class:calm={host.calm} style="--p:{p}" role="dialog" aria-modal="true" aria-label={t('Ride it out')}>
    <div class="sky" aria-hidden="true"><i class="dawn"></i><i class="sun"></i></div>
    <div class="ground" aria-hidden="true"><div class="road"><i></i></div></div>
    <button class="shut" aria-label={t('Close')} onclick={stop}><svg viewBox="0 0 24 24" width="22" height="22" class="ln" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    <div class="words">
      {#if over}
        <h2>{t('It passed. You are still here.')}</h2>
        <p>{t('Tell somebody you did that.')}</p>
      {:else}
        <time role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</time>
        {#key line}<p class="line-now" aria-live="polite">{line}</p>{/key}
      {/if}
    </div>
    <div class="foot">
      {#if over}
        <button class="btn wide" onclick={stop}>{t('Done')}</button>
        <button class="btn soft wide" onclick={start}>{t('Ride another ten')}</button>
      {:else if help}
        <Reach {s} />
        {#if s.letter}<Play name={s.letter.id} label={t('Your own voice')} />{/if}
        <button class="btn soft wide" onclick={() => (help = false)}>{t('Keep riding')}</button>
      {:else}
        <button class="btn wide" onclick={() => { help = true; host.hush(); }}>{t('I need more than this')}</button>
        <button class="btn soft wide" onclick={() => { voice = !voice; if (!voice) host.hush(); }}>{voice ? t('Quiet, please') : t('Read the words to me')}</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .gap { margin-top: var(--space-4); }
  .go { min-height: 76px; font-size: 1.2rem; }
  .more { margin-top: 12px; }
  .ride { grid-template-rows: minmax(0, 1fr) auto; overflow: hidden; background: #05070d; isolation: isolate; }
  .sky { position: absolute; inset: 0 0 46%; overflow: hidden; background: linear-gradient(#03050b, #0c1424); z-index: -3; }
  .dawn { position: absolute; inset: 0; background: linear-gradient(#22344f 0%, #7c5560 48%, #e08a4c 82%, #f7c878 100%); opacity: calc(var(--p) * var(--p)); transition: opacity 1s linear; }
  .sun { position: absolute; left: 50%; bottom: 0; width: 46vmin; height: 46vmin; border-radius: 50%; background: radial-gradient(circle, #ffe9b8 0 22%, rgb(255 200 110 / 0.5) 40%, transparent 70%); transform: translate(-50%, calc(100% - var(--p) * 62%)); transition: transform 1s linear; }
  .ground { position: absolute; inset: 54% 0 0; overflow: hidden; perspective: 260px; perspective-origin: 50% 0; background: linear-gradient(#0a0d14, #040508); z-index: -2; }
  .ground::before { content: ''; position: absolute; inset: 0 0 auto; height: 40%; background: linear-gradient(rgb(224 138 76 / 0.55), transparent); opacity: var(--p); }
  .road { position: absolute; left: 50%; bottom: 0; width: 460px; height: 3000px; margin-left: -230px; background: linear-gradient(90deg, #d9c9a4 0 6px, #14171e 6px 454px, #d9c9a4 454px); transform-origin: 50% 100%; transform: rotateX(89deg); overflow: hidden; }
  .road i { position: absolute; left: 50%; top: -260px; bottom: 0; width: 14px; margin-left: -7px; background: repeating-linear-gradient(#e9b64f 0 110px, transparent 110px 260px); animation: roll 1.6s linear infinite; }
  .ride.calm .road i { animation: none; }
  @keyframes roll { to { transform: translateY(260px); } }
  .words { align-self: center; padding: 0 var(--space-5); max-width: 640px; width: 100%; margin: 0 auto; text-align: center; text-shadow: 0 2px 18px rgb(0 0 0 / 0.75); }
  time { display: block; font: 600 clamp(4.6rem, 25vw, 8rem)/1 var(--reading-font); font-variant-numeric: tabular-nums; color: #fff4dc; }
  .line-now { min-height: 6.6em; margin: var(--space-4) 0 0; font: 500 clamp(1.3rem, 5.8vw, 1.8rem)/1.35 var(--reading-font); color: #fdf1d9; text-wrap: balance; animation: come 700ms cubic-bezier(0.16, 1, 0.3, 1); }
  @keyframes come { from { opacity: 0; filter: blur(6px); } }
  :global(.pg.rm) .words h2 { font: 600 clamp(2.2rem, 10vw, 3.6rem)/1.05 var(--reading-font); color: #fff4dc; border: 0; padding: 0; margin: 0; text-transform: none; letter-spacing: -0.01em; }
  .words p { font-size: 1.25rem; }
  .foot { display: grid; gap: 10px; width: 100%; max-width: 520px; margin: 0 auto; padding: 0 var(--space-5) max(var(--space-5), env(safe-area-inset-bottom)); }
  .foot :global(.btn) { background: #f0bf62; border-color: #f0bf62; color: #1a1206; min-height: 54px; }
  .foot :global(.btn.soft) { background: rgb(10 10 14 / 0.72); border-color: rgb(240 191 98 / 0.5); color: #f6dfae; }
  @media (max-height: 640px) { .line-now { min-height: 5.2em; font-size: 1.15rem; } time { font-size: 4rem; } }
  @media (prefers-reduced-motion: reduce) { .road i, .line-now { animation: none; } }
</style>
