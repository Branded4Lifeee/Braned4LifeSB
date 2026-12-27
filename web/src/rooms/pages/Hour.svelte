<script lang="ts">
  // The hour a craving comes: written down each time, until a pattern shows,
  // and a plan for that hour which the page walks through one thing at a time.
  import { onDestroy } from 'svelte';
  import { host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import { sober } from '../sober';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Reach from '../parts/Reach.svelte';
  import Ref from '../parts/Ref.svelte';
  interface Pull { at: number; why: string[]; where: string }
  const h = keep<{ hour: number; steps: string[]; tell: boolean; pulls: Pull[]; walked: string[] }>('hardhour', { hour: -1, steps: ['', '', ''], tell: false, pulls: [], walked: [] });
  const s = sober();
  const WHY = ['alone', 'tired', 'angry', 'bored', 'hungry', 'sad', 'money', 'fight', 'seen', 'party', 'pain', 'nothing'] as const;
  const why = $derived<Record<string, string>>({ alone: t('Alone'), tired: t('Tired'), angry: t('Angry'), bored: t('Bored'), hungry: t('Hungry'), sad: t('Sad'), money: t('Money in my pocket'), fight: t('A fight at home'), seen: t('Ran into someone'), party: t('Everyone was drinking'), pain: t('In pain'), nothing: t('Out of nowhere') });
  const clock = (n: number) => new Date(2026, 0, 1, n).toLocaleTimeString([], { hour: 'numeric' });
  const dayName = (n: number) => new Date(2026, 0, 4 + n).toLocaleDateString([], { weekday: 'long' });
  const IDEAS = $derived([t('Drink a big glass of water'), t('Eat something'), t('Walk out the front door'), t('Take a hot shower'), t('Go where people are'), t('Put the keys and the cash away'), t('Go to bed early')]);

  // The pattern.
  const most = <K,>(list: K[]): [K, number] | null => { const n = new Map<K, number>(); for (const x of list) n.set(x, (n.get(x) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0] ?? null; };
  const byHour = $derived(Array.from({ length: 24 }, (_, i) => h.pulls.filter((p) => new Date(p.at).getHours() === i).length));
  const seen = $derived.by(() => {
    if (h.pulls.length < 5) return null;
    const near = byHour.map((n, i) => n + (byHour[(i + 23) % 24] + byHour[(i + 1) % 24]) / 2);
    const hour = near.indexOf(Math.max(...near));
    const day = most(h.pulls.map((p) => new Date(p.at).getDay()));
    const cause = most(h.pulls.flatMap((p) => p.why));
    return { hour, day: day && day[1] >= Math.max(2, h.pulls.length * 0.3) ? dayName(day[0]) : '', why: cause && cause[1] >= 2 ? why[cause[0]] : '' };
  });
  let picked = $state<string[]>([]), where = $state(''), said = $state(''), sure = $state(0);
  const flip = (k: string) => (picked = picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]);
  function write() { h.pulls = [...h.pulls, { at: Date.now(), why: picked, where: where.trim() }]; picked = []; where = ''; said = t('Written down. You noticed it, and that is how it loses.'); }

  // The plan.
  let changing = $state(h.hour < 0);
  const steps = $derived(h.steps.map((x) => x.trim()).filter(Boolean));
  async function remind() {
    const at = new Date();
    at.setHours(h.hour, -15, 0, 0);
    if (+at <= Date.now()) at.setDate(at.getDate() + 1);
    const on = h.tell && h.hour >= 0;
    const ok = await host.remind('hardhour', on ? +at : 0, on ? t('Your plan for tonight') : '', on ? t('Open it before you need it.') : '', 1);
    if (on && !ok) { h.tell = false; said = t('Reminders are not allowed on this device.'); }
  }
  function done() { if (h.hour < 0 || !steps.length) return; changing = false; void remind(); scrollTo(0, 0); }

  // Walking through it.
  let step = $state(-1);
  const LAST = $derived(steps.length + 2);
  function go() { step = 0; host.awake(true); }
  function shut() { if (step >= LAST && !h.walked.includes(isoDay())) h.walked = [...h.walked, isoDay()]; step = -1; host.awake(false); }
  onDestroy(() => { if (step >= 0) host.awake(false); });
</script>

<HelpFirst country={host.country} />
{#if !changing}
  <div class="hero gap"><img src={host.art(31, true)} alt="" /><span class="eyebrow">{t('My hard hour')}</span><h2>{clock(h.hour)}</h2><p>{t('It comes around that time. You have a plan, and it is short.')}</p></div>
  <button class="btn wide big" onclick={go}>{t('Walk me through it')}</button>
  <label class="tick"><input type="checkbox" bind:checked={h.tell} onchange={remind} />{t('Tell me fifteen minutes before, every day')}</label>
  {#if h.walked.length}<p class="note">{t('You have walked through it {n} times.', { n: h.walked.length })}</p>{/if}
  <button class="btn soft wide" onclick={() => (changing = true)}>{t('Change the plan')}</button>
{:else}
  <p class="lead">{t('Most cravings keep a schedule. Name the hour, and decide now what you will do in it. Then you only have to follow it.')}</p>
  <div class="card">
    <label>{t('When does it usually come?')}<select bind:value={h.hour}><option value={-1}>{t('Pick the hour')}</option>{#each { length: 24 } as _, i}<option value={(i + 6) % 24}>{clock((i + 6) % 24)}</option>{/each}</select></label>
    {#each h.steps as _, i (i)}<label>{t('Thing {n} I will do', { n: i + 1 })}<input type="text" bind:value={h.steps[i]} maxlength="90" list="hour-ideas" /></label>{/each}
    <datalist id="hour-ideas">{#each IDEAS as x}<option value={x}></option>{/each}</datalist>
    <div class="chips">{#each IDEAS as x}<button disabled={h.steps.includes(x)} onclick={() => { const i = h.steps.findIndex((y) => !y.trim()); if (i >= 0) h.steps[i] = x; }}>{x}</button>{/each}</div>
  </div>
  <button class="btn wide" disabled={h.hour < 0 || !steps.length} onclick={done}>{t('That is my plan')}</button>
{/if}

<h2>{t('It pulled at me just now')}</h2>
<div class="chips">{#each WHY as k}<button aria-pressed={picked.includes(k)} onclick={() => flip(k)}>{why[k]}</button>{/each}</div>
<label>{t('Where were you?')}<input type="text" bind:value={where} maxlength="60" /></label>
<button class="btn wide" onclick={write}>{t('Write it down')}</button>
{#if said}<p role="status" class="said">{said}</p>{/if}

{#if h.pulls.length}
  <h2>{t('What it looks like')}</h2>
  <div class="day" role="img" aria-label={t('How often, by the hour')}>{#each byHour as n, i (i)}<i style="--n:{n / Math.max(1, ...byHour)}" class:on={n > 0}></i>{/each}</div>
  <div class="ends"><span>{clock(0)}</span><span>{clock(12)}</span><span>{clock(23)}</span></div>
  {#if seen}
    <div class="card"><h3>{t('Mostly around {hour}', { hour: clock(seen.hour) })}</h3>{#if seen.day}<p>{t('Often on a {day}.', { day: seen.day })}</p>{/if}{#if seen.why}<p>{t('What comes before it: {what}.', { what: seen.why.toLowerCase() })}</p>{/if}
      {#if seen.hour !== h.hour}<button class="btn soft" onclick={() => { h.hour = seen.hour; changing = !steps.length; void remind(); }}>{t('Make that my hour')}</button>{/if}</div>
  {:else}<p class="note">{t('After five of these the pattern begins to show. After a month it is hard to miss.')}</p>{/if}
  <details><summary>{t('All of them')}</summary><ul>{#each [...h.pulls].reverse() as p (p.at)}<li><div><strong>{new Date(p.at).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</strong><span>{[...p.why.map((k) => why[k]), p.where].filter(Boolean).join(', ')}</span></div><button class="link" onclick={() => { if (sure !== p.at) return void (sure = p.at); h.pulls = h.pulls.filter((x) => x.at !== p.at); }}>{sure === p.at ? t('Tap again to delete') : t('Delete')}</button></li>{/each}</ul></details>
{/if}
<p class="note">{t('This stays on this device.')}</p>

{#if step >= 0}
  <div class="full walk" role="dialog" aria-modal="true" aria-label={t('The hard hour')}>
    <button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    <div class="dots" aria-hidden="true">{#each { length: LAST + 1 } as _, i}<i class:on={i <= step}></i>{/each}</div>
    {#key step}<div class="one">
      {#if step === 0}<h2>{t('Say it out loud: this is the hour, and I knew it was coming.')}</h2>
      {:else if step <= steps.length}<span class="eyebrow">{t('Thing {n}', { n: step })}</span><h2>{steps[step - 1]}</h2><p>{t('Do it now. I will wait here.')}</p>
      {:else if step === steps.length + 1}<h2>{t('Now tell someone')}</h2><Reach {s} />
      {:else}<h2>{t('You did what you said you would do.')}</h2><Ref at="1CO 10:13" big />{/if}
    </div>{/key}
    <div class="foot">
      {#if step < LAST}<button class="btn wide big" onclick={() => step++}>{step === 0 ? t('I said it') : t('Done. Next.')}</button><button class="btn soft wide" onclick={() => { shut(); host.visit('sober/ride'); }}>{t('It is too strong. Ride it out with me.')}</button>
      {:else}<button class="btn wide big" onclick={shut}>{t('Amen')}</button>{/if}
    </div>
  </div>
{/if}

<style>
  .gap { margin-top: var(--space-4); } .big { min-height: 64px; font-size: 1.15rem; } .said { text-align: center; }
  :global(.pg.rm) .hero h2 { font-size: clamp(3.4rem, 17vw, 6rem); line-height: 1; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: var(--space-3) 0; }
  .chips button { min-height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; cursor: pointer; }
  .chips [aria-pressed='true'] { background: var(--accent); border-color: var(--accent); color: var(--base); font-weight: 600; } .chips :disabled { opacity: 0.4; }
  .day { display: grid; grid-template-columns: repeat(24, 1fr); gap: 3px; align-items: end; height: 110px; } .day i { height: calc(6px + var(--n) * 104px); border-radius: 4px; background: var(--line); } .day .on { background: var(--accent); }
  .ends { display: flex; justify-content: space-between; color: var(--muted); font-size: 0.85rem; }
  ul { list-style: none; margin: 0; padding: 0; } li { display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); } li div { display: grid; } li span { color: var(--muted); } summary { min-height: 44px; line-height: 44px; cursor: pointer; }
  .link { min-height: 44px; border: 0; background: none; color: var(--accent); font: inherit; cursor: pointer; }
  .walk { grid-template-rows: auto 1fr auto; padding: max(28px, env(safe-area-inset-top)) var(--space-5) max(var(--space-5), env(safe-area-inset-bottom)); background: radial-gradient(90% 60% at 50% 100%, #4a2412, #0b0908 70%); }
  .dots { display: flex; gap: 6px; padding-right: 64px; } .dots i { flex: 1; height: 5px; border-radius: 9px; background: rgb(246 236 216 / 0.2); } .dots .on { background: #f0bf62; }
  .one { align-self: center; max-width: 620px; width: 100%; margin: 0 auto; animation: come 500ms var(--ease-out); } :global(.pg.rm) .one h2 { border: 0; padding: 0; text-transform: none; margin: 0 0 var(--space-4); font: 600 clamp(2rem, 9vw, 3.2rem)/1.12 var(--reading-font); color: #fdf1d9; text-wrap: balance; } .one p { font-size: 1.15rem; }
  .foot { display: grid; gap: 10px; max-width: 520px; width: 100%; margin: 0 auto; }
  @keyframes come { from { opacity: 0; transform: translateY(16px); } } @media (prefers-reduced-motion: reduce) { .one { animation: none; } }
</style>
