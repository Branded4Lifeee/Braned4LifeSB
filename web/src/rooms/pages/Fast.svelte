<script lang="ts">
  import { onMount } from 'svelte';
  import { host, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import fast from '../content/fast.json';
  import Ref from '../parts/Ref.svelte';
  type Kind = [string, number, string, string];
  type Hour = [number, string, string, string];
  const kinds = fast.kinds as Kind[], hours = fast.hours as Hour[];
  const s = keep<{ kind: number | null; start: number; why: string; done: number }>('fast', { kind: null, start: 0, why: '', done: 0 });
  let ok = $state(false);
  let pick = $state(0);
  let now = $state(Date.now());
  onMount(() => { const x = setInterval(() => (now = Date.now()), 15_000); return () => clearInterval(x); });
  const k = $derived(s.kind === null ? null : kinds[s.kind]);
  const end = $derived(k ? s.start + k[1] * 36e5 : 0);
  const part = $derived(k ? Math.min(1, Math.max(0, (now - s.start) / (end - s.start))) : 0);
  const cur = $derived(Math.max(0, hours.filter((h) => h[0] <= part + 1e-6).length - 1));
  const at = (h: Hour) => new Date(s.start + h[0] * (end - s.start)).toLocaleString([], k && k[1] > 24 ? { weekday: 'short', hour: 'numeric' } : { hour: 'numeric', minute: '2-digit' });
  const left = $derived(Math.max(0, end - now));
  function begin() {
    s.kind = pick; s.start = Date.now(); now = s.start; scrollTo(0, 0);
    const long = kinds[pick][1] * 36e5;
    hours.slice(1).forEach((h, i) => void host.remind(`fast-${i}`, s.start + h[0] * long, h[1], h[3]));
  }
  function stop(finished: boolean) { if (finished) s.done++; s.kind = null; hours.slice(1).forEach((_, i) => void host.remind(`fast-${i}`, 0, '', '')); }
</script>

{#if !k}
  <div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('Hungry on purpose')}</h2><p>{t('A fast makes room. It does not earn anything.')}</p></div>
  <div class="warn" lang={tongue()}><h3>{t('Do not fast from food if')}</h3><ul>{#each fast.stop as x}<li>{x}</li>{/each}</ul><p>{t('Ask your doctor first if you are not sure. God asks for your heart, not your health.')}</p></div>
  <h2>{t('Fast from something else')}</h2>
  <div class="cards" lang={tongue()}>{#each fast.instead as x}<div class="card"><p>{x}</p></div>{/each}</div>
  <h2>{t('Fast from food')}</h2>
  <div class="cards" lang={tongue()}>{#each kinds as x, i}<button class="card" class:on={pick === i} aria-pressed={pick === i} onclick={() => (pick = i)}><strong>{x[0]}</strong><span>{x[2]}</span></button>{/each}</div>
  <label>{t('What are you asking God for?')}<textarea bind:value={s.why}></textarea></label>
  <label class="tick"><input type="checkbox" bind:checked={ok} />{t('None of the warnings above are about me, and I will stop if I feel unwell.')}</label>
  <button class="btn wide" disabled={!ok} onclick={begin}>{t('Begin the fast now')}</button>
  {#if s.done}<p class="note">{s.done === 1 ? t('1 fast finished') : t('{n} fasts finished', { n: s.done })}</p>{/if}
{:else}
  <div class="dial" style="--p:{part * 360}deg"><div><span class="eyebrow" lang={tongue()}>{k[0]}</span><strong>{Math.floor(left / 36e5)}:{String(Math.floor((left % 36e5) / 6e4)).padStart(2, '0')}</strong><span class="note">{left ? t('to go') : t('Finished')}</span></div></div>
  {#if s.why}<p class="lead">“{s.why}”</p>{/if}
  <div class="warn" lang={tongue()}>{fast.halt}</div>
  <div class="card nowcard" lang={tongue()}><span class="eyebrow">{t('Now')}</span><h3>{hours[cur][1]}</h3><p>{hours[cur][3]}</p><Ref at={hours[cur][2]} /></div>
  <h2>{t('Prayer times')}</h2>
  <div lang={tongue()}>{#each hours as h, i}<div class="row hour" class:past={i < cur}><strong>{h[1]}</strong><span>{at(h)}</span></div>{/each}</div>
  <button class="btn wide" onclick={() => stop(true)} disabled={left > 0}>{t('I finished')}</button>
  <button class="btn soft wide second" onclick={() => stop(false)}>{t('Stop now. That is all right.')}</button>
{/if}

<style>
  ul { margin: 0 0 10px; padding-left: 20px; } li { margin: 5px 0; }
  .dial { display: grid; place-items: center; width: min(76vw, 320px); aspect-ratio: 1; margin: 10px auto 20px; border-radius: 50%; background: conic-gradient(var(--accent) var(--p), color-mix(in srgb, var(--text) 10%, transparent) 0); box-shadow: 0 0 70px -20px var(--glow); }
  .dial > div { display: grid; place-content: center; justify-items: center; width: 88%; aspect-ratio: 1; border-radius: 50%; background: var(--base); text-align: center; }
  .dial strong { font: 600 clamp(3rem, 15vw, 4.6rem)/1 var(--reading-font); font-variant-numeric: tabular-nums; }
  .nowcard { margin-top: 14px; border-color: var(--accent); } .past { opacity: 0.5; } .second { margin-top: 10px; }
</style>
