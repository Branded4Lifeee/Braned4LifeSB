<script lang="ts">
  // Today: the person this reader prays for this week (live/Pairs.svelte).
  import { t } from './i18n/index.svelte';
  import { at } from './base';
  import { accountState } from './user/account.svelte';
  import { directTo } from './messages.svelte';
  import { pairs, prayedToday, type Pairs } from './live/circle';

  let page = $state<Pairs | null>(null);
  let problem = $state('');
  $effect(() => {
    if (accountState.status === 'in') pairs().then((p) => (page = p), () => {});
  });
  function go(path: string) {
    history.pushState(null, '', at(path));
    dispatchEvent(new PopStateEvent('popstate'));
  }
  async function run(what: () => Promise<unknown>) {
    problem = '';
    try {
      await what();
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
</script>

{#each page?.pairs ?? [] as p (p.id)}
  {@const names = p.with.map((w) => w.name).join(' & ')}
  <section class="pair" aria-label={t('Prayer pairs')}>
    <button class="open" onclick={() => go('live/pairs')}>
      <small>{t('This week you pray for')}</small>
      <strong>{names}</strong>
      {#each p.with as w (w.id)}{#if w.request}<span>{p.with.length > 1 ? `${w.name}: ` : ''}{w.request}</span>{/if}{/each}
      {#if !p.mine.request}<em>{t('Tell them what to pray for')}</em>{:else if page?.closing && !p.mine.changed}<em>{t('The week is closing. What changed?')}</em>{/if}
    </button>
    <div class="acts">
      {#if prayedToday(p.mine.prayed)}<span class="done">{t('You prayed today. They were told.')}</span>
      {:else}<button class="yes" onclick={() => run(async () => (page = await pairs('POST', `/${p.id}/prayed`)))}>{t('Prayed')}</button>{/if}
      <button onclick={() => run(async () => go(`messages/${(await directTo(p.with[0].id)).convo.id}?call=voice`))}>{t('Call')}</button>
    </div>
    {#if problem}<p role="alert">{problem}</p>{/if}
  </section>
{/each}

<style>
  .pair { margin: var(--space-4) 0; padding: var(--space-4) var(--space-5); border-radius: 26px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); background: radial-gradient(80% 110% at 100% 0%, color-mix(in srgb, var(--accent) 24%, transparent), transparent 65%), var(--surface); }
  .open { display: grid; gap: 4px; width: 100%; padding: 0; border: 0; background: none; color: var(--text); font: inherit; text-align: start; cursor: pointer; }
  small { color: var(--accent); font-weight: 700; }
  strong { font-family: var(--reading-font); font-size: 1.8rem; font-weight: 500; line-height: 1.1; }
  span { line-height: 1.45; }
  em { font-style: normal; color: var(--accent); font-weight: 600; }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 14px; }
  .acts button { min-height: 46px; padding: 0 22px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--text) 28%, transparent); background: none; color: var(--text); font: inherit; font-weight: 700; cursor: pointer; }
  .acts .yes { border: 0; background: var(--accent); color: var(--base); }
  .acts button:active { transform: scale(0.97); }
  .done { color: var(--accent); }
</style>
