<script lang="ts">
  // Just sit with me: a low fire, a few words now and then, no advice, and a
  // button to call a real person.
  import { onDestroy } from 'svelte';
  import { host, t } from '../host';
  import { sober } from '../sober';
  import { endSound, sound, spoken, stopSpoken, wait } from '../aloud';
  import live from '../content/live.json';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Embers from '../parts/Embers.svelte';
  import Reach from '../parts/Reach.svelte';
  const LINES: string[] = live.sit;
  const s = sober();
  let on = $state(false), line = $state(''), quiet = $state(false), help = $state(false), mins = $state(0);
  let fire: HTMLAudioElement | null = null, run = 0, clock: ReturnType<typeof setInterval> | undefined;
  async function start() {
    const mine = ++run, from = Date.now();
    on = true; help = false; mins = 0;
    host.awake(true);
    fire = await sound('fire', { loop: true, loud: 0.5 });
    if (mine !== run) return endSound(fire);
    clock = setInterval(() => (mins = Math.floor((Date.now() - from) / 60_000)), 5000);
    // Close together at first, then further and further apart.
    for (let n = 0; mine === run; n = n + 1 < LINES.length ? n + 1 : 3) {
      await wait(n === 0 ? 2500 : Math.min(150_000, 14_000 + n * 16_000));
      if (mine !== run) return;
      line = LINES[n];
      if (!quiet && !help) await spoken(`sit-${n + 1}`, line);
      await wait(9000);
      if (mine === run) line = '';
    }
  }
  function shut() { run++; on = false; line = ''; clearInterval(clock); endSound(fire); fire = null; stopSpoken(); host.awake(false); }
  onDestroy(shut);
</script>

<HelpFirst country={host.country} />
<div class="hero gap"><img src={host.art(52, true)} alt="" /><h2>{t('Just sit with me')}</h2><p>{t('No verses to look up. Nothing to fix. A low fire, and somebody next to it.')}</p></div>
<button class="btn wide big" onclick={start}>{t('Sit down')}</button>
<label class="tick"><input type="checkbox" bind:checked={quiet} />{t('Only the fire, no voice')}</label>
<h2>{t('When you want a real person')}</h2>
<Reach {s} />

{#if on}
  <div class="full sit" role="dialog" aria-modal="true" aria-label={t('Just sit with me')}>
    <Embers calm={host.calm} />
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    <div class="mid" aria-live="polite">{#key line}<p>{line}</p>{/key}</div>
    <div class="foot">
      {#if help}<Reach {s} /><HelpFirst country={host.country} open /><button class="btn soft wide" onclick={() => (help = false)}>{t('Back to the fire')}</button>
      {:else}<button class="btn wide big" onclick={() => { help = true; stopSpoken(); }}>{t('Call a real person')}</button>{#if mins}<span>{mins === 1 ? t('One minute so far') : t('{n} minutes so far', { n: mins })}</span>{/if}{/if}
    </div>
  </div>
{/if}

<style>
  .gap { margin-top: var(--space-4); } .big { min-height: 64px; font-size: 1.15rem; }
  .sit { grid-template-rows: 1fr auto; background: #070504; } .mid { position: relative; align-self: start; padding: 22vh var(--space-5) 0; max-width: 600px; width: 100%; margin: 0 auto; text-align: center; }
  .mid p { margin: 0; min-height: 4em; font: 500 clamp(1.6rem, 7vw, 2.4rem)/1.3 var(--reading-font); color: #f8e3bd; text-wrap: balance; animation: come 2.2s ease-out; }
  .foot { position: relative; display: grid; gap: 10px; justify-items: center; max-width: 520px; width: 100%; margin: 0 auto; padding: 0 var(--space-5) max(var(--space-5), env(safe-area-inset-bottom)); color: #d9b98c; } .foot :global(.reach), .foot :global(.first) { width: 100%; } .foot > .btn { background: rgb(20 12 6 / 0.75); color: #f8dca6; border-color: #b9803c; }
  @keyframes come { from { opacity: 0; } } @media (prefers-reduced-motion: reduce) { .mid p { animation: none; } }
</style>
