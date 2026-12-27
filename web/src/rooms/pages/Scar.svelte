<script lang="ts">
  // Every scar has a story: touch where it is, and record what God did with it.
  import { host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import Play from '../parts/Play.svelte';
  import Recorder from '../parts/Recorder.svelte';
  import Ref from '../parts/Ref.svelte';
  interface Scar { id: string; x: number; y: number; name: string; story: string; tape: boolean; day: string }
  const k = keep<{ all: Scar[] }>('scars', { all: [] });
  let spot = $state<{ x: number; y: number } | null>(null), name = $state(''), story = $state(''), tape = $state<Blob | null>(null), open = $state(''), sure = $state(''), problem = $state('');
  const S = $derived(k.all.find((x) => x.id === open));
  function touch(e: MouseEvent) { const b = (e.currentTarget as SVGElement).getBoundingClientRect(); spot = { x: ((e.clientX - b.left) / b.width) * 200, y: ((e.clientY - b.top) / b.height) * 420 }; open = ''; }
  const inside = () => { spot = { x: 100, y: 118 }; open = ''; };
  async function save() {
    if (!spot) return;
    const id = `scar-${Date.now()}`;
    if (tape) try { await host.keep(id, tape); } catch { problem = t('The recording could not be kept. This device may be full.'); return; }
    k.all = [...k.all, { id, ...spot, name: name.trim(), story: story.trim(), tape: !!tape, day: isoDay() }];
    spot = null; name = ''; story = ''; tape = null; problem = ''; open = id;
  }
  async function drop(x: Scar) { if (sure !== x.id) return void (sure = x.id); if (x.tape) await host.drop(x.id); k.all = k.all.filter((y) => y.id !== x.id); open = ''; }
</script>

<p class="lead">{t('Thomas was allowed to touch the scars, and they were still there after the grave. Yours can be a story too. Touch the place.')}</p>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<svg viewBox="0 0 200 420" role="img" aria-label={t('The shape of a person. Touch where the scar is.')} onclick={touch}>
  <path class="man" d="M100 10c-15 0-24 12-24 28 0 13 6 24 14 29v11c-6 5-20 7-31 12-13 6-17 18-19 34l-8 62-9 45c-1 7 3 13 9 14 5 0 9-3 10-9l9-42 11-52 5 57-4 57 1 78 3 66c0 6-9 10-9 14 0 3 3 5 8 5h14c4 0 6-3 6-7l6-78 6-68h4l6 68 6 78c0 4 2 7 6 7h14c5 0 8-2 8-5 0-4-9-8-9-14l3-66 1-78-4-57 5-57 11 52 9 42c1 6 5 9 10 9 6-1 10-7 9-14l-9-45-8-62c-2-16-6-28-19-34-11-5-25-7-31-12V67c8-5 14-16 14-29 0-16-9-28-24-28z" />
  {#each k.all as x (x.id)}<circle cx={x.x} cy={x.y} r={open === x.id ? 9 : 6} class="scar" class:lit={open === x.id} />{/each}
  {#if spot}<circle cx={spot.x} cy={spot.y} r="10" class="new" />{/if}
</svg>
<button class="btn soft wide" onclick={inside}>{t('Mine is on the inside')}</button>
{#if spot}
  <div class="card">
    <label>{t('What do you call it?')}<input type="text" bind:value={name} maxlength="60" /></label>
    <label>{t('What God did with it')}<textarea bind:value={story} rows="4" maxlength="2000"></textarea></label>
    {#if tape}<p class="note">{t('Your voice is on it.')}</p><button class="btn soft" onclick={() => (tape = null)}>{t('Record again')}</button>{:else}<p class="note">{t('Or say it:')}</p><Recorder done={(f) => (tape = f)} />{/if}
    {#if problem}<p class="warn" role="alert">{problem}</p>{/if}
    <button class="btn wide" disabled={!name.trim() || (!story.trim() && !tape)} onclick={save}>{t('Keep it')}</button>
    <p class="note">{t('If you cannot say yet what God did with it, write that. It counts.')}</p>
  </div>
{:else if S}
  <div class="card on"><span class="eyebrow">{new Date(`${S.day}T12:00`).toLocaleDateString([], { dateStyle: 'medium' })}</span><h3>{S.name}</h3>{#if S.story}<p class="story">{S.story}</p>{/if}{#if S.tape}<Play name={S.id} label={S.name} />{/if}
    <div class="line">{#if S.story}<button class="btn soft" onclick={() => host.share(`${S.name}\n\n${S.story}`)}>{t('Share it')}</button>{/if}<button class="btn soft" onclick={() => drop(S)}>{sure === S.id ? t('Tap again to delete') : t('Delete')}</button></div></div>
{/if}
{#if k.all.length}<h2>{t('Your stories')}</h2><div class="cards">{#each k.all as x (x.id)}<button class="card" class:on={open === x.id} onclick={() => { open = x.id; spot = null; }}><strong>{x.name}</strong><span>{x.tape ? t('In your own voice') : x.story.slice(0, 70)}</span></button>{/each}</div>{/if}
<Ref at="GEN 50:20" />
<p class="note">{t('The stories and the recordings stay on this device until you share them. If the scar is new, or you want to make another, talk to someone today.')} <button class="link" onclick={() => host.visit('now/sos')}>{t('Get help now')}</button></p>

<style>
  svg { display: block; width: min(78vw, 330px); margin: var(--space-3) auto; cursor: crosshair; touch-action: manipulation; } .man { fill: color-mix(in srgb, var(--accent) 14%, var(--surface)); stroke: color-mix(in srgb, var(--accent) 55%, transparent); stroke-width: 1.5; }
  .scar { fill: #e2562f; stroke: #ffe1b0; stroke-width: 1.6; } .lit { fill: #f0bf62; } .new { fill: none; stroke: #f0bf62; stroke-width: 3; animation: ping 1.4s ease-in-out infinite; } @keyframes ping { 50% { opacity: 0.4; } }
  .card { gap: 10px; margin-top: 12px; } .story { white-space: pre-wrap; font-family: var(--reading-font); font-size: 1.1rem; } .link { min-height: 44px; border: 0; background: none; color: var(--accent); font: inherit; text-decoration: underline; cursor: pointer; } @media (prefers-reduced-motion: reduce) { .new { animation: none; } }
</style>
