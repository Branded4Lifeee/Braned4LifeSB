<script lang="ts">
  import { host, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import silent from '../content/silent.json';
  import { year } from '../map';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ at: number }>('silent', { at: 0 });
  const ART = [46, 52, 54, 61, 36, 45, 56, 51, 56, 44, 38, 63, 36, 60, 58, 57];
  const e = $derived(silent[s.at]);
  const book = $derived(host.books.find((b) => b.id === e.book));
  const step = (n: number) => { s.at = n; scrollTo(0, 0); };
</script>

<div class="bar"><i style="width:{((s.at + 1) / silent.length) * 100}%"></i></div>
{#key s.at}
  <div lang={tongue()} class="in">
    <div class="hero tall"><img src={host.art(ART[s.at % ART.length], true)} alt="" /><span class="yr">{year(e.y)}</span><h2>{e.t}</h2></div>
    <p class="lead">{e.x}</p>
    <div class="card"><Ref at={e.ref} big /></div>
    {#if book}<button class="btn soft wide more" onclick={() => host.open({ book: book.id, chapter: 1 })}>{t('Read {book} itself', { book: book.name })}</button>{/if}
  </div>
{/key}
<div class="line even"><button class="btn soft" disabled={!s.at} onclick={() => step(s.at - 1)}>{t('Back')}</button><button class="btn" disabled={s.at === silent.length - 1} onclick={() => step(s.at + 1)}>{t('Go on')}</button></div>
<div class="seg">{#each silent as x, i}<button aria-pressed={i === s.at} onclick={() => step(i)}>{year(x.y)}</button>{/each}</div>

<style>
  .in { animation: in 700ms; } @keyframes in { from { opacity: 0; } }
  .tall { min-height: 58vh; margin-top: 12px; }
  .yr { font-family: var(--reading-font); font-size: clamp(2.6rem, 14vw, 4.6rem); line-height: 1; color: #e8c37a; }
  .more { margin-top: 14px; }
</style>
