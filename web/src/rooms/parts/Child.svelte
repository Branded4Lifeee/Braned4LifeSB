<script lang="ts">
  // Which child this is for: the names used before, or a new one.
  import { t } from '../host';
  import type { Dad } from '../dads';
  let { s, name = $bindable('') }: { s: Dad; name?: string } = $props();
  let more = $state('');
  if (!name && s.kids.length === 1) name = s.kids[0];
  function add(e: Event) {
    e.preventDefault();
    const n = more.trim();
    if (!n) return;
    if (!s.kids.includes(n)) s.kids = [...s.kids, n];
    name = n;
    more = '';
  }
</script>

{#if s.kids.length}<div class="seg">{#each s.kids as k (k)}<button aria-pressed={name === k} onclick={() => (name = k)}>{k}</button>{/each}</div>{/if}
<form onsubmit={add}><input type="text" bind:value={more} maxlength="40" aria-label={t('Your child’s name')} placeholder={s.kids.length ? t('Another child’s name') : t('Your child’s name')} /><button class="btn soft" disabled={!more.trim()}>{t('Add')}</button></form>

<style>
  form { display: grid; grid-template-columns: 1fr auto; gap: 10px; margin: 0 0 var(--space-4); }
</style>
