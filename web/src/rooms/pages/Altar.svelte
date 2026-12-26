<script lang="ts">
  // Ten minutes, five parts, one after another, with something for each age.
  import { daysTo, host, isoDay, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import altar from '../content/altar.json';
  import lessons from '../content/lessons.json';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ nights: string[]; small: string; middle: string; teen: string }>('altar', { nights: [], small: '', middle: '', teen: '' });
  const day = daysTo('2026-01-01', isoDay());
  let move = $state(0);
  let step = $state(-1);
  const k = $derived((((day + move) % lessons.length) + lessons.length) % lessons.length);
  const l = $derived(lessons[k]);
  const pick = (a: string[]) => a[(((day + move) % a.length) + a.length) % a.length];
  let title = $state<Record<string, string>>({});
  host.stories().then((x) => (title = Object.fromEntries(x.map((y) => [y.id, y.title])))).catch(() => {});
  const PARTS = [t('Come together'), t('Read'), t('Talk'), t('Remember'), t('Pray')];
  const MIN = [1, 2, 4, 1, 2];
  let setup = $state(false);
  function done() { if (!s.nights.includes(isoDay())) s.nights = [...s.nights, isoDay()]; step = -1; scrollTo(0, 0); }
</script>

{#if step < 0}
  <div class="hero" lang={tongue()}><img src={host.storyArt(l.id)} alt="" /><span class="eyebrow">{t('Tonight, ten minutes')}</span><h2>{title[l.id] ?? ''}</h2><p>{l.one}</p></div>
  <button class="btn wide" onclick={() => { step = 0; scrollTo(0, 0); }}>{s.nights.includes(isoDay()) ? t('Do it again') : t('Gather everyone')}</button>
  <div class="line even"><button class="btn soft" onclick={() => move--}>{t('Another story')}</button><button class="btn soft" onclick={() => (setup = !setup)}>{t('Who is here?')}</button></div>
  {#if setup}
    <label>{t('Under 6')}<input type="text" bind:value={s.small} placeholder={t('Names')} /></label><label>{t('6 to 11')}<input type="text" bind:value={s.middle} placeholder={t('Names')} /></label><label>{t('12 and over')}<input type="text" bind:value={s.teen} placeholder={t('Names')} /></label>
  {/if}
  {#if s.nights.length}<p class="note">{s.nights.length === 1 ? t('1 night together so far') : t('{n} nights together so far', { n: s.nights.length })}</p>{/if}
{:else}
  <div class="steps">{#each PARTS as p, i}<i class:on={i <= step} title={p}></i>{/each}</div>
  {#key step}
    <article class="part" lang={tongue()}>
      <span class="eyebrow">{PARTS[step]} · {t('{n} min', { n: MIN[step] })}</span>
      {#if step === 0}<h2>{pick(altar.open)}</h2>
      {:else if step === 1}<img class="thumb" src={host.storyArt(l.id)} alt="" /><h2>{title[l.id] ?? ''}</h2><Ref at={l.ref} big /><button class="btn soft wide" onclick={() => host.visit(`stories/s${Number(l.id)}`)}>{t('Read the whole story')}</button>
      {:else if step === 2}
        {#each [[s.small || t('Under 6'), l.small], [s.middle || t('6 to 11'), l.middle], [s.teen || t('12 and over'), l.teen]] as [who, q]}<div class="card q"><span class="eyebrow">{who}</span><h3>{q}</h3></div>{/each}
      {:else if step === 3}<h2>“{l.one}”</h2><p>{t('Say it together, three times: a whisper, a normal voice, a shout.')}</p>
      {:else}<h2>{pick(altar.close)}</h2>{/if}
    </article>
  {/key}
  <div class="line even"><button class="btn soft" onclick={() => step--}>{t('Back')}</button>{#if step < 4}<button class="btn" onclick={() => { step++; scrollTo(0, 0); }}>{t('Next')}</button>{:else}<button class="btn" onclick={done}>{t('Amen')}</button>{/if}</div>
{/if}

<style>
  .steps { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; } .steps i { height: 6px; border-radius: 9px; background: color-mix(in srgb, var(--text) 14%, transparent); } .steps .on { background: var(--accent); }
  .part { min-height: 48vh; display: grid; align-content: center; gap: 14px; animation: in 600ms var(--ease-out); } @keyframes in { from { opacity: 0; transform: translateY(20px); } }
  .part h2 { border: 0 !important; margin: 0 !important; font-size: clamp(1.9rem, 8.4vw, 3rem) !important; line-height: 1.14; } .q h3 { font-size: 1.35rem; }
</style>
