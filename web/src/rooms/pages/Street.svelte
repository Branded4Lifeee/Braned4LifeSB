<script lang="ts">
  // The gospel in a few swipes, held out to someone in their own language.
  import { host, t } from '../host';
  import langs from '../content/street.json';
  const ART = [1, 2, 88, 91, 84];
  const TAG: Record<string, string> = { en: 'en', spanish: 'es', german: 'de', french: 'fr', italian: 'it', vietnamese: 'vi' };
  let k = $state<number | null>(null);
  let i = $state(0);
  const l = $derived(k === null ? null : langs[k]);
  const last = $derived(l ? l.cards.length : 0);
  let x0 = 0;
  const step = (n: number) => { host.hush(); i = Math.max(0, Math.min(last, i + n)); };
  const john = () => host.open({ book: host.books.find((b) => b.code === 'JHN')!.id, chapter: 1 });
  const read = (ref: string) => { const m = /^(.*) (\d+:\d+)$/.exec(ref)!; return `${m[1].replace('Psalms', 'Psalm')} ${m[2]}`; };
</script>

<div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('Hold out your phone')}</h2><p>{t('Pick their language, and let them swipe. Six screens, and a prayer if they want one.')}</p></div>
<div class="cards two">{#each langs as x, n}<button class="card" onclick={() => { k = n; i = 0; }}><strong lang={TAG[x.code]}>{x.name}</strong><span lang={TAG[x.code]}>{x.cards[0]}</span></button>{/each}</div>
<h2>{t('Before you begin')}</h2>
<ul class="lead"><li>{t('Ask their name first, and use it.')}</li><li>{t('Listen more than you talk.')}</li><li>{t('If they say no, thank them and mean it.')}</li></ul>

{#if l}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="full street" lang={TAG[l.code]} role="group" onpointerdown={(e) => (x0 = e.clientX)} onpointerup={(e) => { const d = e.clientX - x0; if (Math.abs(d) > 45) step(d < 0 ? 1 : -1); }}>
    {#key i}<img src={host.art(ART[Math.min(i, 4)], true)} alt="" draggable="false" />{/key}<i></i>
    <button class="shut" onclick={() => { host.hush(); k = null; }} aria-label={t('Close')}>✕</button>
    {#key i}<div class="in">
      {#if i < last}<h2>{l.cards[i]}</h2><p>{l.verses[i][1]}</p><small>{read(l.verses[i][0])}</small>
        <div class="line"><button class="btn soft" onclick={() => host.say(`${l.cards[i]} ${l.verses[i][1]}`, TAG[l.code], 0.95)} aria-label={t('Listen')}>▶</button><button class="btn" onclick={() => step(1)}>{i === last - 1 ? l.pray : l.swipe} →</button></div>
      {:else}<h2>{l.pray}</h2><p>{l.prayer}</p><div class="line"><button class="btn soft" onclick={() => host.say(l.prayer, TAG[l.code], 0.85)} aria-label={t('Listen')}>▶</button><button class="btn" onclick={john}>{l.read}</button></div>{/if}
    </div>{/key}
    <div class="dots" aria-hidden="true">{#each Array(last + 1) as _, n}<b class:on={n === i}></b>{/each}</div>
  </div>
{/if}

<style>
  .street { align-content: end; overflow: hidden; touch-action: pan-y; user-select: none; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: in 900ms; } i { position: absolute; inset: 0; background: linear-gradient(transparent, rgb(8 6 4 / 0.95) 72%); }
  .in { position: relative; padding: 0 24px 24px; max-width: 720px; animation: up 600ms var(--ease-out); } @keyframes up { from { opacity: 0; transform: translateX(40px); } } @keyframes in { from { opacity: 0; } }
  .street h2 { margin: 0 0 12px !important; border: 0 !important; color: #fff !important; font-size: clamp(2.3rem, 10.5vw, 4.2rem) !important; font-weight: 600 !important; line-height: 1.06; }
  .street p { margin: 0; color: #f0e4cd; font-family: var(--reading-font); font-size: 1.25rem; line-height: 1.5; } small { color: #e8c37a; font-weight: 600; }
  .dots { position: relative; display: flex; gap: 8px; justify-content: center; padding: 0 0 max(24px, env(safe-area-inset-bottom)); } b { width: 9px; height: 9px; border-radius: 9px; background: rgb(255 255 255 / 0.35); transition: width 300ms; } .dots .on { width: 28px; background: #e8c37a; }
  li { margin: 8px 0; }
</style>
