<script lang="ts">
  // Live one day as someone else: the light changes with the hour, and small
  // choices show what that life was like.
  import { host, t, tongue } from '../host';
  import lives from '../content/lives.json';
  import Ref from '../parts/Ref.svelte';
  type Scene = [number, string, string, string, string?, [string, string][]?];
  let who = $state<number | null>(null);
  let i = $state(0);
  let chose = $state<number | null>(null);
  const life = $derived(who === null ? null : lives[who]);
  const s = $derived(life ? (life.scenes[i] as unknown as Scene) : null);
  const sky = (h: number) => (h < 5 || h >= 21 ? ['#05070f', '#10182c'] : h < 7 ? ['#2a2440', '#d9824a'] : h < 10 ? ['#4a6f94', '#e8c38a'] : h < 16 ? ['#3f7fae', '#c9d7cf'] : h < 19 ? ['#5a3b52', '#e2803f'] : ['#141126', '#7a3f3a']);
  const ARTS = [15, 61, 64, 52];
  const clock = (h: number) => new Date(2000, 0, 1, Math.floor(h), (h % 1) * 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  function step(n: number) { i = n; chose = null; }
</script>

{#if !life || !s}
  <p class="lead">{t('Pick a life. You wake up in it.')}</p>
  {#each lives as l, n}<button class="hero pick" lang={tongue()} onclick={() => { who = n; step(0); scrollTo(0, 0); }}><img src={host.art(ARTS[n], true)} alt="" /><span class="eyebrow">{l.when}</span><h2>{l.t}</h2></button>{/each}
{:else}
  <div class="full" style="--a:{sky(s[0])[0]};--b:{sky(s[0])[1]}" lang={tongue()}>
    <button class="shut" onclick={() => (who = null)} aria-label={t('Close')}>✕</button>
    <i class="sun" class:moon={s[0] < 6 || s[0] >= 19} style="left:{((s[0] % 24) / 24) * 100}%;top:{10 + Math.abs((s[0] % 24) - 13) * 1.3}%"></i>
    {#key i}
      <article>
        <span class="eyebrow">{clock(s[0])} · {i + 1}/{life.scenes.length}</span>
        <h2>{s[1]}</h2>
        <p>{s[2]}</p>
        {#if s[4]}<p class="q">{s[4]}</p>{/if}
        {#if s[5]}
          {#each s[5] as [c, then], n}
            {#if chose === null}<button class="btn soft wide choice" onclick={() => (chose = n)}>{c}</button>
            {:else if chose === n}<p class="then"><b>{c}.</b> {then}</p>{/if}
          {/each}
        {/if}
        <Ref at={s[3]} />
        {#if !s[5] || chose !== null}
          {#if i < life.scenes.length - 1}<button class="btn wide" onclick={() => step(i + 1)}>{t('Go on')}</button>
          {:else}<p class="q">{t('You sleep. Tomorrow is the same.')}</p><button class="btn wide" onclick={() => (who = null)}>{t('Live another day')}</button>{/if}
        {/if}
      </article>
    {/key}
  </div>
{/if}

<style>
  .pick { width: calc(100% + 2 * var(--space-5)); border: 0; font: inherit; text-align: start; cursor: pointer; min-height: 220px; }
  @media (min-width: 720px) { .pick { width: 100%; } }
  .full { align-content: end; background: linear-gradient(var(--a), var(--b) 78%, #17110b 79%); transition: background 900ms; }
  .full::after { content: ''; position: fixed; inset: 40% 0 0; background: linear-gradient(transparent, rgb(8 6 4 / 0.9) 55%); z-index: 0; pointer-events: none; }
  .sun { position: fixed; width: 74px; height: 74px; margin-left: -37px; border-radius: 50%; background: #ffe4a8; box-shadow: 0 0 80px 30px rgb(255 214 130 / 0.5); transition: left 1.2s var(--ease-out), top 1.2s var(--ease-out); }
  .moon { background: #e9edf5; width: 46px; height: 46px; box-shadow: 0 0 50px 8px rgb(220 230 255 / 0.3); }
  article { position: relative; z-index: 1; width: min(100%, 640px); margin: 0 auto; padding: 40vh var(--space-5) max(32px, env(safe-area-inset-bottom)); display: grid; gap: 10px; animation: in 700ms var(--ease-out); }
  @keyframes in { from { opacity: 0; transform: translateY(20px); } }
  h2 { margin: 0 !important; border: 0 !important; color: #fff !important; font-size: clamp(2rem, 9vw, 3.2rem) !important; line-height: 1.05; }
  p { margin: 0; font-family: var(--reading-font); font-size: 1.15rem; line-height: 1.5; color: #f0e4cd; }
  .q { color: #ffdf9e; font-weight: 600; }
  .choice { border-radius: 18px; color: #ffe9bf; border-color: rgb(255 233 191 / 0.5); padding: 12px 18px; }
  .then { padding: 14px 16px; border-radius: 16px; background: rgb(0 0 0 / 0.4); }
</style>
