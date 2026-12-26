<script lang="ts">
  // Down through 1 Enoch, a stage at a time, in the book's own words.
  import { onDestroy } from 'svelte';
  import { host, named, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import stages from '../content/enoch.json';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ at: number }>('descent', { at: 0 });
  let down = $state(false);
  let reading = $state(false);
  const e = $derived(stages[s.at]);
  const outside = $derived(e.kind === 'Outside the Bible');
  const words = $derived(host.verses(82, e.c).then((v) => v.find((x) => x.n === e.v)?.text ?? ''));
  async function listen() {
    if (reading) { host.hush(); reading = false; return; }
    reading = true;
    await host.say(`${e.t}. ${e.x} ${await words}`);
    reading = false;
  }
  function go(n: number) { host.hush(); reading = false; s.at = n; document.querySelector('.deep')?.scrollTo(0, 0); }
  onDestroy(() => host.hush());
</script>

<div class="hero"><img src={host.art(6, true)} alt="" /><h2>{t('Down through the book of Enoch')}</h2><p>{t('Fourteen stages. Each one says plainly whether the Bible quotes it, echoes it, or leaves it out.')}</p></div>
<button class="btn wide" onclick={() => (down = true)}>{s.at ? t('Go on from stage {n}', { n: s.at + 1 }) : t('Begin the descent')}</button>
<div class="cards" lang={tongue()}>{#each stages as x, i}<button class="card" class:on={i === s.at} onclick={() => { go(i); down = true; }}><strong>{i + 1}. {x.t}</strong><span>{x.kind}</span></button>{/each}</div>
<p class="note">{t('Only the Ethiopian church counts 1 Enoch as Scripture. Reading it is not the same as believing it.')}</p>

{#if down}
  <div class="full deep" style="--l:{e.light};--d:{s.at / (stages.length - 1)}" lang={tongue()}>
    <button class="shut" onclick={() => { down = false; go(s.at); }} aria-label={t('Close')}>✕</button>
    <div class="shaft" class:calm={host.calm} aria-hidden="true">{#each Array(7) as _, i}<i style="--i:{i}"></i>{/each}</div>
    {#key s.at}
      <article>
        <span class="eyebrow">{t('Stage {n} of {all}', { n: s.at + 1, all: stages.length })}</span>
        <h2>{e.t}</h2><p>{e.x}</p>
        <blockquote>{#await words}&nbsp;{:then w}{w}{/await}<button onclick={() => host.open({ book: 82, chapter: e.c, verse: e.v })}>1 Enoch {e.c}:{e.v}</button></blockquote>
        <div class="kind" class:outside><b>{e.kind}</b>{#if e.ref && !outside}<Ref at={e.ref} />{:else if e.ref}<span class="note">{named(e.ref)}</span>{/if}</div>
        <div class="line even"><button class="btn soft" onclick={listen}>{reading ? t('Stop') : t('Listen')}</button>
          {#if s.at < stages.length - 1}<button class="btn" onclick={() => go(s.at + 1)}>{t('Go deeper')}</button>{:else}<button class="btn" onclick={() => { down = false; s.at = 0; }}>{t('Come back up')}</button>{/if}</div>
        {#if s.at}<button class="btn soft wide" onclick={() => go(s.at - 1)}>{t('Up one stage')}</button>{/if}
      </article>
    {/key}
  </div>
{/if}

<style>
  .deep { align-content: end; background: radial-gradient(80% 50% at 50% 0%, color-mix(in srgb, var(--l) calc(75% - var(--d) * 55%), transparent), transparent), #07060a; transition: background 1s; }
  .shaft { position: fixed; inset: 0; perspective: 400px; overflow: hidden; }
  .shaft i { position: absolute; left: 50%; top: 24%; width: 60vmin; height: 60vmin; margin: -30vmin; border-radius: 50%; border: 2px solid var(--l); opacity: 0; animation: sink 9s linear infinite; animation-delay: calc(var(--i) * -1.3s); }
  @keyframes sink { from { transform: scale(0.08); opacity: 0; } 30% { opacity: 0.45; } to { transform: scale(3.6); opacity: 0; } }
  .calm i { animation: none; opacity: 0.2; transform: scale(calc(0.3 + var(--i) * 0.4)); }
  article { position: relative; width: min(100%, 640px); margin: 0 auto; padding: 34vh var(--space-5) 36px; display: grid; gap: 12px; animation: in 900ms var(--ease-out); }
  @keyframes in { from { opacity: 0; transform: translateY(-34px); } }
  .eyebrow { color: var(--l) !important; }
  h2 { margin: 0 !important; border: 0 !important; color: #fff !important; font-size: clamp(2.1rem, 10vw, 3.6rem) !important; line-height: 1.03; }
  article > p { margin: 0; font-family: var(--reading-font); font-size: 1.12rem; line-height: 1.55; color: #e9ddc7; }
  blockquote { margin: 4px 0; padding: 4px 0 4px 18px; border-left: 3px solid var(--l); font-family: var(--reading-font); font-size: 1.3rem; line-height: 1.5; color: #fff; }
  blockquote button { display: block; min-height: 44px; padding: 0; border: 0; background: none; color: var(--l); font: 600 0.92rem var(--ui-font); cursor: pointer; }
  .kind { padding: 14px 16px; border-radius: 16px; background: rgb(255 255 255 / 0.07); border: 1px solid color-mix(in srgb, var(--l) 40%, transparent); }
  .kind.outside { border-style: dashed; }
</style>
