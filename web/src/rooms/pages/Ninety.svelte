<script lang="ts">
  // Ninety meetings in ninety days. It counts what the meeting log holds, and
  // the first meeting has Psalm 1, the second Psalm 2, up to Psalm 90.
  import { daysTo, host, isoDay, t } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from '../parts/Ref.svelte';
  const log = keep<{ name: string; went: { id: string; day: string; what: string; at: string }[] }>('soberlog', { name: '', went: [] });
  const n = keep<{ from: string; past: string[] }>('ninety', { from: '', past: [] });
  const went = $derived(n.from ? log.went.filter((w) => w.day >= n.from).sort((a, b) => a.day.localeCompare(b.day)) : []);
  const count = $derived(Math.min(90, went.length));
  const day = $derived(n.from ? daysTo(n.from, isoDay()) + 1 : 0);
  const ahead = $derived(count - Math.min(90, day - 1));
  const known = $derived([...new Set(log.went.map((w) => w.what))].slice(-4).reverse());
  let what = $state(''), open = $state(0), sure = $state(false);
  function add(name: string) { if (!name.trim()) return; log.went = [...log.went, { id: `${Date.now()}`, day: isoDay(), what: name.trim(), at: '' }]; what = ''; open = 0; }
</script>

{#if !n.from}
  <div class="hero"><img src={host.art(46, true)} alt="" /><h2>{t('Ninety meetings in ninety days')}</h2><p>{t('An old piece of advice for the first months, and it holds. Every meeting gives you the next psalm.')}</p></div>
  <button class="btn wide big" onclick={() => (n.from = isoDay())}>{t('Today is day one')}</button>
  <p class="note">{t('Any meeting counts, in a room or online: AA, NA, Celebrate Recovery, or church. It uses the same list as the meeting log.')}</p>
  <button class="btn soft wide" onclick={() => host.visit('sober/meet')}>{t('Find a meeting')}</button>
{:else}
  <div class="count"><strong>{count}</strong><span>{t('of ninety, on day {n}', { n: day })}</span></div>
  <div class="grid" aria-hidden="true">{#each { length: 90 } as _, i}<i class:on={i < count} class:due={i >= count && i < day}></i>{/each}</div>
  <p class="lead">{count >= 90 ? t('Ninety. You did what most people only talk about.') : ahead >= 0 ? t('You are where you need to be.') : ahead > -7 ? t('{n} behind. Two in one day catches you up.', { n: -ahead }) : t('You missed some. The number was never the point. Go to the next one.')}</p>
  {#if count < 90}
    <h2>{t('I went to one today')}</h2>
    <div class="chips">{#each known as k (k)}<button onclick={() => add(k)}>{k}</button>{/each}</div>
    <form class="line" onsubmit={(e) => { e.preventDefault(); add(what); }}><input type="text" bind:value={what} maxlength="60" placeholder={t('Which meeting')} aria-label={t('Which meeting')} /><button class="btn">{t('Count it')}</button></form>
  {/if}
  {#if count}<div class="card psalm"><span class="eyebrow">{t('For meeting {n}', { n: open || count })}</span><h3>{t('Psalm {n}', { n: open || count })}</h3>{#key open || count}<Ref at="PSA {open || count}:1" />{/key}<div class="line"><button class="btn" onclick={() => host.open({ book: host.books.find((b) => b.code === 'PSA')!.id, chapter: open || count })}>{t('Read the psalm')}</button>{#if (open || count) > 1}<button class="btn soft" onclick={() => (open = (open || count) - 1)}>{t('The one before')}</button>{/if}</div></div>{/if}
  <button class="btn soft wide" onclick={() => host.visit('sober/log')}>{t('The list, to print and sign')}</button>
  <button class="btn soft wide gap" onclick={() => { if (!sure) return void (sure = true); if (count >= 90) n.past = [...n.past, n.from]; n.from = ''; sure = false; }}>{sure ? t('Tap again to start over') : t('Start over')}</button>
{/if}
<p class="note">{t('This stays on this device.')}</p>

<style>
  .big { min-height: 64px; font-size: 1.15rem; } .gap { margin-top: 10px; }
  .count { display: grid; justify-items: center; margin: var(--space-4) 0; } .count strong { font: 600 clamp(6rem, 34vw, 11rem)/0.9 var(--reading-font); font-variant-numeric: lining-nums; color: var(--accent); } .count span { color: var(--muted); font-size: 1.1rem; }
  .grid { display: grid; grid-template-columns: repeat(15, 1fr); gap: 5px; margin: var(--space-4) 0; } .grid i { aspect-ratio: 1; border-radius: 50%; border: 1.5px solid var(--line); } .grid .due { border-color: var(--accent); } .grid .on { background: var(--accent); border-color: var(--accent); }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; } .chips button { min-height: 48px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--accent); background: var(--surface); color: var(--text); font: inherit; cursor: pointer; } .line input { flex: 1; width: auto; } .psalm { margin: var(--space-4) 0; }
</style>
