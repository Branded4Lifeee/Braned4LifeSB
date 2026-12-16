<script lang="ts">
  // Support the app on Ko-fi. Shown only once the owner's Ko-fi page is set.
  // A gift made with the same email as the reader's account unlocks Siege's
  // fuller answers, "Go deeper" and sermon plans on its own (worker/siege/kofi.ts).
  import { t } from './i18n/index.svelte';
  import { siege } from './siege/siege.svelte';

  let { compact = false }: { compact?: boolean } = $props();
</script>

{#if siege.support}
  <section class="support" class:compact aria-labelledby="support-title">
    <span class="flame" aria-hidden="true"></span>
    <p class="kicker">{t('Keep the fire lit')}</p>
    <h2 id="support-title">{siege.unlocked ? t('Thank you for your support') : t('Support the Study Bible')}</h2>
    {#if !compact}
      <p>{t('The Bible, the studies and Siege stay free for everyone. Gifts keep the servers running and the work going.')}</p>
    {/if}
    {#if siege.unlocked}
      <p class="quiet">{t('Siege’s fuller answers, Go deeper and sermon plans are on for your account.')}</p>
    {:else}
      <ol>
        <li>{t('Give any amount on Ko-fi, once or monthly.')}</li>
        <li>{t('Use the same email as your account here.')}</li>
        <li>{t('Siege’s fuller answers, Go deeper and sermon plans turn on by themselves.')}</li>
      </ol>
    {/if}
    <a class="give" href={siege.support} target="_blank" rel="noopener">
      <span>{siege.unlocked ? t('Give again on Ko-fi') : t('Give on Ko-fi')}</span>
      <span class="shine" aria-hidden="true"></span>
    </a>
  </section>
{/if}

<style>
  .support {
    position: relative;
    overflow: hidden;
    margin: 18px 0;
    padding: 26px 22px 22px;
    border-radius: 22px;
    background:
      radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, #d9742a 38%, transparent), transparent 60%),
      linear-gradient(160deg, #1c120c, #0b0807 70%);
    color: #f2ebdf;
    border: 1px solid color-mix(in srgb, #dcb36a 40%, transparent);
    box-shadow: 0 24px 60px -24px #d9742a88;
  }
  .flame {
    position: absolute;
    right: -40px;
    top: -40px;
    width: 180px;
    height: 180px;
    border-radius: 50%;
    background: radial-gradient(circle, #ffb35c 0%, #d9742a55 35%, transparent 70%);
    filter: blur(2px);
    animation: breathe 4.8s ease-in-out infinite;
  }
  @keyframes breathe {
    0%, 100% { transform: scale(1); opacity: 0.75; }
    50% { transform: scale(1.12); opacity: 1; }
  }
  .kicker {
    margin: 0 0 4px;
    font-size: 0.72rem;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: #dcb36a;
  }
  h2 {
    position: relative;
    margin: 0 0 10px;
    font-family: Spectral, Georgia, serif;
    font-size: clamp(1.6rem, 6vw, 2.1rem);
    line-height: 1.1;
    color: #fff6e8;
  }
  p { position: relative; margin: 0 0 12px; color: #e3d8c8; line-height: 1.5; }
  .quiet { color: #bcae9c; }
  ol { position: relative; margin: 0 0 18px; padding-left: 1.3em; color: #e3d8c8; line-height: 1.55; }
  ol li::marker { color: #dcb36a; font-weight: 700; }
  .give {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    padding: 0 26px;
    overflow: hidden;
    border-radius: 999px;
    background: linear-gradient(135deg, #f0c77c, #d9742a);
    color: #1a0e06;
    font-weight: 700;
    text-decoration: none;
    box-shadow: 0 10px 30px -10px #d9742a;
    transition: transform 160ms ease-out;
  }
  .give:active { transform: scale(0.97); }
  .give:focus-visible { outline: 2px solid #fff3d6; outline-offset: 3px; }
  .shine {
    position: absolute;
    inset: 0;
    background: linear-gradient(105deg, transparent 35%, #ffffff8c 50%, transparent 65%);
    transform: translateX(-120%);
    animation: sweep 3.6s cubic-bezier(0.22, 1, 0.36, 1) 1.2s infinite;
  }
  @keyframes sweep {
    0% { transform: translateX(-120%); }
    40%, 100% { transform: translateX(120%); }
  }
  .compact { padding: 20px 18px 18px; }
  @media (prefers-reduced-motion: reduce) {
    .flame, .shine { animation: none; }
  }
  :global(html[data-calm]) .flame, :global(html[data-calm]) .shine { animation: none; }
</style>
