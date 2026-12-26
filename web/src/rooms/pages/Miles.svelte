<script lang="ts">
  // The marks along the road, each with its verse and a picture to share.
  import { host, isoDay, named, t, wordsOf } from '../host';
  import { behind, inAll, markName, marks, sober, type Mark } from '../sober';
  import { markPicture } from '../marks';
  import Ref from '../parts/Ref.svelte';
  const s = sober();
  const done = $derived(behind(s));
  const road = $derived(marks(done));
  const next = $derived(road.find((m) => m.days > done));
  const last = $derived(road.filter((m) => m.days <= done).at(-1));
  let open = $state<Mark | null>(null);
  let what = $state<'sober' | 'free' | 'none'>('sober');
  let picture = $state('');
  let file: Blob | null = null;
  let failed = $state(false);
  const name = (m: Mark) => t(...markName(m.days));
  $effect(() => {
    const m = open;
    const w = what;
    if (!m) return;
    let old = '';
    let gone = false;
    void (async () => {
      failed = false;
      const made = await markPicture(name(m), w === 'sober' ? t('sober') : w === 'free' ? t('set free|free') : '', await wordsOf(m.ref), named(m.ref), m.art).catch(() => null);
      if (gone) return;
      file = made;
      failed = !made;
      picture = old = made ? URL.createObjectURL(made) : '';
    })();
    return () => { gone = true; if (old) URL.revokeObjectURL(old); };
  });
  const send = async () => { if (file && open) await host.shareFile(file, `${name(open)}.jpg`); };
</script>

{#if !s.since}
  <div class="hero"><img src={host.art(92, true)} alt="" /><h2>{t('Every mark on this road was one day at a time')}</h2></div>
{:else}
  <div class="count"><strong>{done}</strong><span>{done === 1 ? t('day behind you') : t('days behind you')}</span></div>
  {#if next}
    <div class="bar"><i style="width:{((done - (last?.days ?? 0)) / (next.days - (last?.days ?? 0))) * 100}%"></i></div>
    <p class="note">{t('{n} days to go until {mark}.', { n: next.days - done, mark: name(next).toLowerCase() })}</p>
  {/if}
  {#if s.past.length}<p>{t('{n} days in all, with the stretches before this one. They all still count.', { n: inAll(s) })}</p>{/if}
{/if}
<label>{t('My first day')}<input type="date" bind:value={s.since} max={isoDay()} /></label>
{#if !s.since}<p class="note">{t('Not sure? Pick the best day you can. If it is today, that is a good day too.')}</p>{/if}

{#if s.since}
  <ol>
    {#each road as m (m.days)}
      {@const there = m.days <= done}
      <li class:there><i aria-hidden="true"></i>
        {#if there}<button class="card" aria-expanded={open?.days === m.days} onclick={() => (open = open?.days === m.days ? null : m)}><strong>{name(m)}</strong><span>{named(m.ref)}</span></button>
        {:else}<div class="ahead"><strong>{name(m)}</strong></div>{/if}
        {#if open?.days === m.days}
          <div class="out">
            <Ref at={m.ref} big />
            <div class="seg" role="group" aria-label={t('The words on the picture')}><button aria-pressed={what === 'sober'} onclick={() => (what = 'sober')}>{t('sober')}</button><button aria-pressed={what === 'free'} onclick={() => (what = 'free')}>{t('set free|free')}</button><button aria-pressed={what === 'none'} onclick={() => (what = 'none')}>{t('Only the number')}</button></div>
            {#if picture}<img class="pic" src={picture} alt={t('The picture you can share')} width="1080" height="1350" />{:else if failed}<p class="warn">{t('The picture could not be made.')}</p>{:else}<div class="pic wait"></div>{/if}
            <button class="btn wide" disabled={!picture} onclick={send}>{t('Share or save it')}</button>
          </div>
        {/if}
      </li>
    {/each}
  </ol>
  <button class="btn soft wide" onclick={() => host.visit('sober/slip')}>{t('I slipped')}</button>
{/if}
<p class="note">{t('Your date stays on this device. A picture goes only where you send it.')}</p>

<style>
  .count { display: flex; align-items: baseline; gap: 14px; margin: var(--space-3) 0; }
  .count strong { font: 600 clamp(5rem, 28vw, 9rem)/0.86 var(--reading-font); letter-spacing: -0.03em; font-variant-numeric: lining-nums; }
  .count span { font: 1.25rem/1.2 var(--reading-font); color: var(--muted); max-width: 6em; }
  ol { list-style: none; margin: var(--space-5) 0; padding: 0; }
  li { position: relative; padding: 0 0 18px 44px; }
  li::before { content: ''; position: absolute; left: 13px; top: 26px; bottom: -26px; width: 3px; background: repeating-linear-gradient(var(--line) 0 10px, transparent 10px 18px); }
  li.there::before { background: var(--accent); }
  li:last-child::before { display: none; }
  li > i { position: absolute; left: 3px; top: 15px; width: 23px; height: 23px; border-radius: 50%; border: 3px solid var(--line); background: var(--base); }
  li.there > i { background: var(--accent); border-color: var(--accent); }
  .ahead { min-height: 52px; display: grid; align-content: center; color: var(--muted); }
  .ahead strong { font: 1.16rem var(--reading-font); }
  .out { display: grid; gap: 12px; margin-top: 12px; }
  .pic { width: 100%; height: auto; border-radius: 16px; }
  .wait { aspect-ratio: 4 / 5; background: var(--surface); }
</style>
