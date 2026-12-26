<script lang="ts">
  // One door a day up to Christmas, or through Holy Week. Behind each is a
  // scene and a verse.
  import { host, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import doors from '../content/doors.json';
  import { season } from '../easter';
  import Ref from '../parts/Ref.svelte';
  const now = season();
  const s = keep<{ open: Record<string, boolean> }>('doors', { open: {} });
  let kind = $state<'advent' | 'easter'>(now?.kind ?? (new Date().getMonth() < 5 ? 'easter' : 'advent'));
  const list = $derived((doors[kind] as unknown as [number, string, string, string?][]).map((d) => ({ art: d[0], ref: d[1], t: d[3] ? d[2] : '', x: d[3] ?? d[2] })));
  const upto = $derived(now?.kind === kind ? now.day : 0);
  let look = $state<number | null>(null);
  let opening = $state<number | null>(null);
  const year = new Date().getFullYear();
  const id = (i: number) => `${kind}.${year}.${i + 1}`;
  function push(i: number) {
    if (i >= upto) return;
    s.open[id(i)] = true;
    if (host.calm) return void (look = i);
    opening = i;
    setTimeout(() => { look = i; opening = null; }, 900);
  }
  const L = $derived(look === null ? null : list[look]);
</script>

<div class="seg"><button aria-pressed={kind === 'advent'} onclick={() => (kind = 'advent')}>{t('Christmas')}</button><button aria-pressed={kind === 'easter'} onclick={() => (kind = 'easter')}>{t('Easter')}</button></div>
<p class="lead">{!upto ? (kind === 'advent' ? t('The doors open one a day from December 1.') : t('The doors open one a day from Palm Sunday.')) : upto >= list.length ? t('Every door is open.') : t('Today is door {n}.', { n: upto })}</p>
<div class="wall" class:e={kind === 'easter'}>
  {#each list as d, i (kind + i)}
    <button class="door" class:shut={i >= upto} class:opened={s.open[id(i)] || opening === i} class:today={i === upto - 1} onclick={() => push(i)} aria-label={t('Door {n}', { n: i + 1 })} aria-disabled={i >= upto}>
      {#if i < upto}<img src={host.art(d.art)} alt="" loading="lazy" />{/if}<span><b>{i + 1}</b></span>
    </button>
  {/each}
</div>
{#if L && look !== null}
  <div class="full scene" lang={tongue()}><img src={host.art(L.art, true)} alt="" class:calm={host.calm} /><i></i><button class="shut" onclick={() => (look = null)} aria-label={t('Close')}>✕</button>
    <article><span class="eyebrow">{L.t || t('Door {n}', { n: look + 1 })}</span><h2>{L.x}</h2><Ref at={L.ref} big /><div class="line even"><button class="btn soft" disabled={!look} onclick={() => look!--}>{t('Back')}</button><button class="btn" disabled={look + 1 >= upto} onclick={() => { look!++; s.open[id(look!)] = true; }}>{t('Next door')}</button></div></article></div>
{/if}

<style>
  .wall { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 12px; padding: 18px; margin: 0 calc(-1 * var(--space-3)); border-radius: 24px; background: radial-gradient(120% 70% at 50% 0%, #6b2318, #2a0f0c 75%); }
  .wall.e { background: radial-gradient(120% 70% at 50% 0%, #6a5a2c, #241d10 75%); grid-template-columns: repeat(3, 1fr); }
  .door { position: relative; aspect-ratio: 0.74; padding: 0; border: 0; border-radius: 50% 50% 8px 8px / 34% 34% 8px 8px; overflow: hidden; background: #120b07; perspective: 500px; cursor: pointer; box-shadow: 0 6px 18px rgb(0 0 0 / 0.5); }
  .door img { width: 100%; height: 100%; object-fit: cover; }
  .door span { position: absolute; inset: 0; display: grid; place-items: center; border-radius: inherit; background: linear-gradient(90deg, #7a5228, #a87639 45%, #8a5e2d); border: 3px solid #4e3216; transform-origin: left; transition: transform 900ms cubic-bezier(0.5, 0, 0.2, 1); backface-visibility: hidden; }
  .door span::after { content: ''; position: absolute; right: 12%; top: 54%; width: 9px; height: 9px; border-radius: 50%; background: #f0cb77; }
  .door b { font: 600 1.7rem var(--reading-font); color: #ffe9bd; text-shadow: 0 2px 5px rgb(0 0 0 / 0.5); }
  .opened span { transform: rotateY(-104deg); } .shut { cursor: default; } .door.shut span { filter: saturate(0.45) brightness(0.62); }
  .today { box-shadow: 0 0 0 3px #ffd98a, 0 0 40px rgb(255 200 110 / 0.6); }
  .scene { align-content: end; overflow: hidden; } .scene > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: drift 26s linear both; } .scene > img.calm { animation: none; } @keyframes drift { from { transform: scale(1.35); } to { transform: scale(1.05); } }
  .scene i { position: absolute; inset: 0; background: linear-gradient(transparent 20%, rgb(8 6 4 / 0.95) 80%); }
  article { position: relative; padding: 24px 24px max(28px, env(safe-area-inset-bottom)); max-width: 720px; } article h2 { margin: 6px 0 8px !important; border: 0 !important; color: #fff !important; font-size: clamp(1.8rem, 8vw, 3rem) !important; line-height: 1.12; }
</style>
