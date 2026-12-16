<script lang="ts">
  // Today's devotional on Today: its title and first lines, opening the page.
  import { t, lang } from './i18n/index.svelte';
  import { devotional, teaser, type Devotional } from './devotional';

  let { open }: { open: () => void } = $props();
  let d = $state<Devotional | null>(null);

  $effect(() => {
    const code = lang.code;
    void devotional(code).then((got) => (d = got));
  });
</script>

{#if d}
  <button class="dev" onclick={open}>
    <span class="eyebrow">{t('Today’s devotional')}</span>
    <strong>{d.title}</strong>
    <span class="lede">{teaser(d.text)}</span>
    <span class="go" aria-hidden="true">→</span>
  </button>
{/if}

<style>
  .dev {
    position: relative;
    display: grid;
    gap: 6px;
    width: 100%;
    margin-top: var(--space-4);
    padding: var(--space-5) var(--space-5) var(--space-5) calc(var(--space-5) + 6px);
    border-radius: 24px;
    border: 1px solid color-mix(in srgb, var(--glow) 30%, transparent);
    background:
      radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, var(--glow) 22%, transparent), transparent 60%),
      color-mix(in srgb, var(--surface) 88%, transparent);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    overflow: hidden;
    animation: devIn 700ms cubic-bezier(0.22, 1, 0.36, 1) both;
    transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), border-color 200ms;
  }
  .dev::before {
    content: '';
    position: absolute;
    left: 0;
    top: 18%;
    bottom: 18%;
    width: 3px;
    border-radius: 3px;
    background: linear-gradient(var(--glow), color-mix(in srgb, var(--glow) 20%, transparent));
    box-shadow: 0 0 18px var(--glow);
  }
  .dev:hover {
    border-color: color-mix(in srgb, var(--glow) 60%, transparent);
  }
  .dev:active {
    transform: scale(0.98);
  }
  .eyebrow {
    font-size: 0.72rem;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--glow);
  }
  strong {
    font-family: var(--heading-font, var(--reading-font));
    font-size: clamp(1.35rem, 4.5vw, 1.8rem);
    line-height: 1.15;
    font-weight: 600;
  }
  .lede {
    color: var(--muted);
    line-height: 1.5;
    padding-right: var(--space-5);
  }
  .go {
    position: absolute;
    right: var(--space-5);
    bottom: var(--space-5);
    color: var(--glow);
    font-size: 1.2rem;
    transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .dev:hover .go {
    transform: translateX(4px);
  }
  @keyframes devIn {
    from {
      opacity: 0;
      transform: translateY(14px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dev {
      animation: none;
    }
  }
</style>
