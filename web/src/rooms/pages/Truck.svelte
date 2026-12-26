<script lang="ts">
  // Five minutes of talk for the drive. The phone reads it aloud, so nobody
  // looks at a screen.
  import { onDestroy } from 'svelte';
  import { host, named, t, tongue } from '../host';
  import { dad, TRUCK, type Talk } from '../dads';
  const s = dad();
  const FOR = [{ k: 'small', t: () => t('Ages 3 to 6') }, { k: 'big', t: () => t('Ages 7 to 11') }, { k: 'teen', t: () => t('Teenagers') }] as const;
  let who = $state<Talk['who']>('big');
  let on = $state(-1);
  let step = $state(0);
  let calm = 0;
  const list = $derived(TRUCK.map((x, i) => ({ x, i })).filter(({ x }) => x.who === who));
  const T = $derived(TRUCK[on]);
  const words = $derived(T ? (step === 0 ? T.x : T.ask[step - 1]) : '');
  function start(i: number) { on = i; step = 0; host.awake(true); speak(); scrollTo(0, 0); }
  function speak() { const n = ++calm; void host.say(step === 0 ? `${T.t}. ${T.x}` : T.ask[step - 1]).catch(() => {}); return n; }
  function next() { if (step === 3) return end(); step++; speak(); }
  function end() { calm++; host.hush(); host.awake(false); s.talked[on] = 1; on = -1; }
  const any = () => { const left = list.filter(({ i }) => !s.talked[i]); const from = left.length ? left : list; start(from[Math.floor(Math.random() * from.length)].i); };
  onDestroy(() => { host.hush(); host.awake(false); });
</script>

{#if T}
  <div class="full" role="dialog" aria-modal="true" aria-label={T.t}>
    <button class="shut" onclick={end} aria-label={t('Close')}>✕</button>
    <div class="talk">
      <p class="where" lang={tongue()}>{T.t}</p>
      {#key step}<p class="words" lang={tongue()}>{words}</p>{/key}
      <div class="steps" aria-hidden="true">{#each [0, 1, 2, 3] as i}<i class:on={i <= step}></i>{/each}</div>
      <button class="next" onclick={next}>{step === 0 ? t('Ask the first question') : step === 3 ? t('That was a good talk') : t('Next question')}</button>
      <button class="again" onclick={speak}>{t('Say that again')}</button>
    </div>
  </div>
{:else}
  <div class="hero"><img src={host.art(38, true)} alt="" /><h2>{t('Best talks happen side by side')}</h2><p>{t('One short story and three questions. The phone reads them out. You drive, and they talk.')}</p></div>
  <div class="seg">{#each FOR as f (f.k)}<button aria-pressed={who === f.k} onclick={() => (who = f.k)}>{f.t()}</button>{/each}</div>
  <button class="btn wide" onclick={any}>{t('Pick one and go')}</button>
  <p class="note">{t('Start it while you are parked. After that, let your child press the button.')}</p>
  <ul>{#each list as { x, i } (i)}<li><button onclick={() => start(i)}><strong lang={tongue()}>{x.t}</strong><small lang={tongue()}>{named(x.ref)}</small>{#if s.talked[i]}<span>{t('Talked about')}</span>{/if}</button></li>{/each}</ul>
{/if}

<style>
  .talk { align-self: center; display: grid; gap: 22px; width: min(100%, 640px); margin: 0 auto; padding: 84px 24px 40px; }
  .where { margin: 0; color: #e8c37a; font: 600 1.15rem var(--ui-font); }
  .words { margin: 0; font: clamp(1.7rem, 7.6vw, 2.7rem)/1.28 var(--reading-font); text-wrap: pretty; animation: in 260ms cubic-bezier(0.23, 1, 0.32, 1); }
  @keyframes in { from { opacity: 0; transform: translateY(8px); } }
  .steps { display: flex; gap: 8px; } .steps i { flex: 1; height: 5px; border-radius: 9px; background: rgb(255 247 230 / 0.2); } .steps .on { background: #f0bf62; }
  .next { min-height: 112px; border: 0; border-radius: 26px; background: #f0bf62; color: #1c1206; font: 700 1.5rem var(--ui-font); cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); } .next:active { transform: scale(0.98); }
  .again { min-height: 64px; border: 1px solid rgb(255 247 230 / 0.35); border-radius: 22px; background: none; color: #f6ecd8; font: 600 1.1rem var(--ui-font); cursor: pointer; }
  ul { list-style: none; margin: var(--space-4) 0; padding: 0; } li + li { border-top: 1px solid var(--line); }
  li button { display: grid; grid-template-columns: 1fr auto; gap: 2px 12px; width: 100%; min-height: 64px; padding: 12px 0; border: 0; background: none; color: inherit; text-align: start; cursor: pointer; }
  li strong { font: 600 1.2rem var(--reading-font); } li small { grid-row: 2; color: var(--muted); font-size: 0.95rem; } li span { grid-row: 1 / 3; grid-column: 2; align-self: center; color: var(--accent); font-size: 0.92rem; }
  @media (prefers-reduced-motion: reduce) { .words { animation: none; } }
</style>
