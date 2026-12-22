<script lang="ts">
  // The crisis line, always the first thing on a page for a hard moment. One
  // tap opens the numbers; [open] shows them at once.
  import { t } from '../i18n/index.svelte';
  import UrgentHelp from '../UrgentHelp.svelte';
  let { country = null, open = false }: { country?: string | null; open?: boolean } = $props();
  let asked = $state(false);
</script>

{#if open || asked}
  <UrgentHelp {country} />
{:else}
  <button class="first" onclick={() => (asked = true)}>
    <strong>{t('In danger, or thinking of hurting yourself?')}</strong>
    <span>{t('Reach a person now')}</span>
  </button>
{/if}

<style>
  .first {
    display: grid;
    gap: 2px;
    width: 100%;
    min-height: 56px;
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius);
    border: 1px solid var(--accent);
    background: color-mix(in srgb, var(--accent) 14%, var(--raised));
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .first span { color: var(--accent); font-weight: 600; }
</style>
