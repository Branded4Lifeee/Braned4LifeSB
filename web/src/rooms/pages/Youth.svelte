<script lang="ts">
  import { host, t, tongue } from '../host';
  import kits from '../content/youth.json';
  import Film from '../parts/Film.svelte';
  import Ref from '../parts/Ref.svelte';
  let open = $state<number | null>(null);
  let film = $state(false);
  let left = $state(0);
  const k = $derived(open === null ? null : kits[open]);
  $effect(() => { if (left <= 0) return; const x = setInterval(() => left--, 1000); return () => clearInterval(x); });
  const share = () => k && host.share([k.t, '', `${t('Icebreaker')}: ${k.ice}`, '', ...k.ask.map((q, i) => `${i + 1}. ${q}`), '', `${t('The dare')}: ${k.dare}`].join('\n'));
</script>

{#if k}
  <div class="hero" lang={tongue()}><img src={host.art(k.art, true)} alt="" /><h2>{k.t}</h2></div>
  <div class="cards" lang={tongue()}>
    <article class="card"><span class="eyebrow">1. {t('Icebreaker')} · {t('{n} min', { n: 10 })}</span><h3>{k.ice}</h3><button class="btn soft" onclick={() => (left = left ? 0 : 600)}>{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : t('Start the clock')}</button></article>
    <article class="card"><span class="eyebrow">2. {t('The film')}</span><p>{t('Lights off. Put it on the big screen.')}</p><button class="btn" onclick={() => (film = true)}>▶ {t('Play')}</button></article>
    <article class="card"><span class="eyebrow">3. {t('Read it')}</span><Ref at={k.ref} big /></article>
    <article class="card"><span class="eyebrow">4. {t('Talk')}</span><ol>{#each k.ask as q}<li>{q}</li>{/each}</ol></article>
    <article class="card dare"><span class="eyebrow">5. {t('The dare')}</span><h3>{k.dare}</h3></article>
  </div>
  <button class="btn wide" onclick={share}>{t('Send it to the leaders')}</button>
  <button class="btn soft wide gap" onclick={() => { open = null; scrollTo(0, 0); }}>{t('All the nights')}</button>
  {#if film}<Film at={k.ref} art={k.art} title={k.t} close={() => (film = false)} />{/if}
{:else}
  <button class="btn wide" onclick={() => { open = Math.floor(Math.random() * kits.length); scrollTo(0, 0); }}>{t('Pick tonight for me')}</button>
  <div class="cards" lang={tongue()}>{#each kits as x, i}<button class="hero pick" onclick={() => { open = i; scrollTo(0, 0); }}><img src={host.art(x.art, true)} alt="" loading="lazy" /><h2>{x.t}</h2></button>{/each}</div>
{/if}
<style>
  ol { margin: 0; padding-left: 22px; font-family: var(--reading-font); font-size: 1.15rem; line-height: 1.5; } li { margin: 10px 0; }
  .dare { border-color: var(--accent) !important; } .gap { margin-top: 10px; } .btn { justify-self: start; } .btn.wide { justify-self: stretch; }
  .pick { min-height: 170px; margin: 0; width: 100%; border: 0; border-radius: 20px; font: inherit; text-align: start; cursor: pointer; }
</style>
