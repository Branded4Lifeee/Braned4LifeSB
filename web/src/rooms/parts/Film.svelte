<script lang="ts">
  // A short film made on the spot: an engraving, a slow camera, and the verse
  // arriving a few words at a time.
  import { onMount } from 'svelte';
  import { host, named, t, tongue, wordsOf } from '../host';
  let { at, art, title, close }: { at: string; art: number; title: string; close: () => void } = $props();
  let words = $state<string[]>([]);
  let i = $state(-1);
  onMount(() => {
    let timer: ReturnType<typeof setInterval>;
    void wordsOf(at).then((w) => {
      const all = w.split(' '), out: string[] = [];
      for (let k = 0; k < all.length; k += 5) out.push(all.slice(k, k + 5).join(' '));
      words = out;
      timer = setInterval(() => { if (i <= words.length) i++; else clearInterval(timer); }, 2100);
    });
    return () => clearInterval(timer);
  });
</script>

<div class="full film" class:calm={host.calm} lang={tongue()}>
  <img src={host.art(art, true)} alt="" /><i></i>
  <button class="shut" onclick={close} aria-label={t('Close')}>✕</button>
  <div class="say">
    {#if i < 0}<h2>{title}</h2>{:else if i < words.length}{#key i}<p>{words[i]}</p>{/key}{:else}<h2>{named(at)}</h2>{#if i > words.length}<button class="btn" onclick={() => (i = -1)}>{t('Again')}</button> <button class="btn soft" onclick={close}>{t('Now talk about it')}</button>{/if}{/if}
  </div>
</div>

<style>
  .film { place-items: center; overflow: hidden; }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: move 40s linear both; }
  i { position: absolute; inset: 0; background: radial-gradient(circle, rgb(0 0 0 / 0.35), rgb(0 0 0 / 0.88)); }
  .calm img { animation: none; }
  @keyframes move { from { transform: scale(1.1) translateX(3%); } to { transform: scale(1.7) translateX(-6%); } }
  .say { position: relative; width: min(92%, 900px); text-align: center; }
  p, h2 { margin: 0 0 18px !important; border: 0 !important; color: #fff !important; font-family: var(--reading-font); font-weight: 600 !important; font-size: clamp(2.3rem, 11vw, 5.4rem) !important; line-height: 1.08; text-wrap: balance; text-shadow: 0 4px 40px #000; animation: hit 700ms var(--ease-out); }
  @keyframes hit { from { opacity: 0; transform: scale(1.25); filter: blur(8px); } }
</style>
