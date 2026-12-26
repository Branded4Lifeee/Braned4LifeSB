<script lang="ts">
  // Which verse: one you are learning, one of the twelve, or any other.
  import { host, named, refAt, t, tongue, typed, wordsOf } from '../host';
  import { FIGHTS } from '../heart';
  let { chosen, only }: { chosen: (ref: string) => void; only?: string[] } = $props();
  let said = $state('');
  let problem = $state('');
  let mine = $state<string[]>([]);
  void host.learning().then((all) => (mine = all.map(refAt).slice(0, 12)));
  async function go() {
    const p = typed(said);
    const ref = p?.verse ? refAt(p) : '';
    if (!ref || !(await wordsOf(ref))) return void (problem = t('Write one verse, such as Psalm 56:3.'));
    problem = '';
    chosen(ref);
  }
</script>

{#if mine.length && !only}
  <h2>{t('Verses you are learning')}</h2>
  <div class="chips">{#each mine as ref (ref)}<button onclick={() => chosen(ref)} lang={tongue()}>{named(ref)}</button>{/each}</div>
{/if}
<h2>{t('Twelve verses for the fight')}</h2>
<div class="chips">{#each FIGHTS.filter((f) => !only || only.includes(f.ref)) as f (f.ref)}<button onclick={() => chosen(f.ref)}>{t(f.name)}</button>{/each}</div>
{#if !only}
  <form class="line" onsubmit={(e) => { e.preventDefault(); void go(); }}><input type="text" bind:value={said} placeholder={t('Any verse, such as Psalm 56:3')} aria-label={t('A verse')} style="flex:1;width:auto" /><button class="btn">{t('This one')}</button></form>
  {#if problem}<p class="warn" role="alert">{problem}</p>{/if}
{/if}

<style>
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: var(--space-2) 0 var(--space-4); }
  .chips button { min-height: 48px; padding: 0 18px; border-radius: 14px; border: 1px solid color-mix(in srgb, var(--accent) 24%, var(--line)); background: var(--surface); color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; transition: transform 160ms var(--ease-out); }
  .chips button:active { transform: scale(0.97); }
</style>
