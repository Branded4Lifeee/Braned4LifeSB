<script lang="ts">
  // A verse that lies on the ground each morning and is gone by noon. On
  // Friday there are two, and on Saturday none, as in Exodus 16.
  import { onDestroy } from 'svelte';
  import { host, isoDay, named, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import live from '../content/livestory.json';
  import { passage } from '../passage';
  import Ref from '../parts/Ref.svelte';
  // `held` is Friday's second one; `jar` is the one that may be kept for good (Exodus 16:32).
  const s = keep<{ days: string[]; held: { day: string; ref: string } | null; jar: string; told: boolean; first: string }>('manna', { days: [], held: null, jar: '', told: false, first: '' });
  let now = $state(new Date()), taken = $state(0), wet = $state(false);
  const tick = setInterval(() => (now = new Date()), 1000);
  onDestroy(() => clearInterval(tick));
  const today = $derived(isoDay(now)), weekday = $derived(now.getDay()), hour = $derived(now.getHours());
  const nth = (iso: string) => Math.floor(Date.parse(iso) / 864e5) * 5;
  const all = live.manna;
  const one = $derived(all[nth(today) % all.length]), two = $derived(all[(nth(today) + 2) % all.length]);
  const sabbath = $derived(weekday === 6), friday = $derived(weekday === 5);
  const yesterday = $derived.by(() => { const d = new Date(now); d.setDate(d.getDate() - 1); return isoDay(d); });
  const kept = $derived(s.held && s.held.day === yesterday ? s.held.ref : '');
  const state0 = $derived(sabbath ? 'rest' : hour < 4 ? 'night' : hour < 12 ? 'morning' : 'gone');
  const got = $derived(s.days.includes(today));
  const left = $derived.by(() => { const n = new Date(now); n.setHours(12, 0, 0, 0); const m = Math.max(0, Math.round((+n - +now) / 6e4)); return m > 90 ? t('It melts in {n} hours', { n: Math.round(m / 60) }) : t('It melts in {n} minutes', { n: m }); });
  // Flakes to gather by hand: each touch takes one, and the verse comes with them.
  const FLAKES = 14;
  const spots = Array.from({ length: FLAKES }, (_, i) => ({ x: 6 + ((i * 37) % 88), y: 8 + ((i * 53) % 80), r: 7 + ((i * 7) % 9) }));
  let off = $state<number[]>([]);
  function gather(i: number) { if (off.includes(i)) return; off = [...off, i]; navigator.vibrate?.(12); if (off.length >= 8) { s.days = [...s.days.filter((d) => d !== today), today].slice(-400); s.first ||= today; if (friday) s.held = { day: today, ref: two }; } }
  async function remind() { const d = new Date(); d.setDate(d.getDate() + (d.getHours() < 7 ? 0 : 1)); d.setHours(7, 0, 0, 0); s.told = !!(await host.remind('manna', +d, t('Bread on the ground'), t('It is gone by noon.'), 1).catch(() => false)); wet = !s.told; }
</script>

{#snippet verse(ref: string)}<blockquote lang={tongue()}>{#await passage(ref, 3) then w}{w}{/await}<cite>{named(ref)}</cite></blockquote>{/snippet}

{#if state0 === 'morning'}
  {#if !got}
    <p class="lead">{t('There is bread on the ground. Pick it up with your fingers.')}</p>
    <div class="ground" class:still={host.calm}>{#each spots as p, i (i)}<button class:off={off.includes(i)} disabled={off.includes(i)} style="left:{p.x}%;top:{p.y}%;--r:{p.r}px;--d:{(i * 0.37) % 3}s" aria-label={t('Pick it up')} onclick={() => gather(i)}><i></i></button>{/each}</div>
    <p class="note">{left}</p>
  {:else}
    {@render verse(one)}
    {#if friday}<h2>{t('And one for tomorrow')}</h2><p>{t('It is Friday, so there are two. Tomorrow none falls. This one waits for you until then.')}</p>{/if}
    <p class="note">{left}. {t('You cannot save it. Take it in now, and carry it.')}</p>
    {#if s.jar !== one}<button class="btn soft wide" onclick={() => (s.jar = one)}>{s.jar ? t('Put this one in the jar instead') : t('Put this one in the jar')}</button>{/if}
  {/if}
{:else if state0 === 'rest'}
  <div class="hero"><img src={host.art(92, true)} alt="" /><h2>{t('Nothing falls today')}</h2><p>{kept ? t('You gathered two yesterday. Here is the other one.') : t('It is the day of rest. On a Friday there are two, one for this day.')}</p></div>
  {#if kept}{@render verse(kept)}{/if}
{:else if state0 === 'night'}
  <div class="hero"><img src={host.art(84, true)} alt="" /><h2>{t('Not yet')}</h2><p>{t('It comes with the dew. Go to sleep.')}</p></div>
{:else}
  <div class="hero"><img src={host.art(10, true)} alt="" /><h2>{t('The sun got hot, and it melted')}</h2><p>{got ? t('You had yours. There is more in the morning.') : t('Today’s is gone. Nobody can go back for it. There is more in the morning.')}</p></div>
  {#if friday && s.held?.day === today}<p class="lead">{t('The second one is safe with you until tomorrow.')}</p>{/if}
{/if}
{#if s.jar}<h2>{t('In the jar')}</h2><p class="note">{t('Moses told Aaron to keep one jar of it for good. You get one, too.')}</p>{@render verse(s.jar)}{/if}
{#if s.days.length}<p class="lead">{s.days.length === 1 ? t('One morning so far.') : t('{n} mornings so far.', { n: s.days.length })}</p>{/if}
<button class="btn soft wide" aria-pressed={s.told} onclick={() => (s.told ? (void host.remind('manna', 0, '', ''), (s.told = false)) : remind())}>{s.told ? t('Stop waking me for it') : t('Tell me at seven every morning')}</button>
{#if wet}<p class="note" role="alert">{t('Reminders are not allowed on this device.')}</p>{/if}
<Ref at="EXO 16:21" />

<style>
  .ground { position: relative; height: min(58vh, 460px); margin: 14px 0; border-radius: 26px; overflow: hidden; background: radial-gradient(120% 80% at 50% 0%, #f3c98a 0%, #b9783c 26%, #5e3a1f 60%, #2c1b10 100%); touch-action: manipulation; } .ground button { position: absolute; width: 56px; height: 56px; margin: -28px; padding: 0; border: 0; background: none; cursor: pointer; display: grid; place-items: center; transition: transform 380ms cubic-bezier(0.23, 1, 0.32, 1), opacity 380ms; } .ground i { width: calc(var(--r) * 2); height: calc(var(--r) * 1.7); border-radius: 58% 42% 55% 45% / 50% 60% 40% 50%; background: radial-gradient(circle at 35% 30%, #fff, #f7ecd2 55%, #cdb58a); box-shadow: 0 3px 8px rgb(30 12 0 / 0.5), 0 0 14px rgb(255 240 205 / 0.55); animation: dew 3s var(--d) ease-in-out infinite alternate; } .still i { animation: none; } .ground .off { opacity: 0; transform: translateY(-70px) scale(0.4); } @keyframes dew { to { box-shadow: 0 3px 8px rgb(30 12 0 / 0.5), 0 0 26px rgb(255 245 220 / 0.95); } } @media (prefers-reduced-motion: reduce) { .ground i { animation: none; } .ground button { transition: opacity 200ms; } .ground .off { transform: none; } }
  blockquote { margin: 18px 0; font: 600 clamp(1.6rem, 7vw, 2.6rem)/1.28 var(--reading-font); text-wrap: pretty; } cite { display: block; margin-top: 10px; color: var(--accent); font: 600 1rem var(--ui-font); }
</style>
