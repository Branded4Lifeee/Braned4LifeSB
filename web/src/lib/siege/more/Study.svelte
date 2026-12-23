<script lang="ts">
  // Remember with Siege: questions from earlier answers, asked again on the
  // day they are about to be forgotten.
  import '../studio/studio.css';
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import Verse from '../Verse.svelte';
  import { markCard, siege } from '../siege.svelte';
  import { cardsOf, dueNow, type Waiting } from './study';

  let { byCode, nameOf, open, back, show }: { byCode: Map<string, Book>; nameOf: (ref: string) => string; open: (ref: string) => void; back: () => void; show: (conversation: string) => void } = $props();

  // The round is set when it begins, so a card marked does not jump about.
  let round = $state.raw<Waiting[]>(dueNow(siege.conversations, Date.now()).slice(0, 12));
  let at = $state(0);
  let shown = $state(false);
  let knew = $state(0);
  const now = $derived(round[at]);
  const all = $derived(cardsOf(siege.conversations));

  function mark(yes: boolean) {
    markCard(now.of, now.said, yes);
    if (yes) knew++;
    shown = false;
    at++;
  }
  const next = $derived(all[0] ? Math.max(1, Math.ceil((all[0].card.due - Date.now()) / 86_400_000)) : 0);
</script>

<div class="studio">
  <button class="backlink" onclick={back}>‹ {t('Back')}</button>
  {#if now}
    <p class="soft count">{at + 1} / {round.length}</p>
    {#key at}
      <section class="card">
        <h3>{now.card.q}</h3>
        {#if shown}
          <p class="say">{now.card.a}</p>
          {#if now.card.ref}<Verse ref={now.card.ref} name={nameOf(now.card.ref)} {byCode} quote most={5} open={() => open(now.card.ref!)} />{/if}
        {/if}
      </section>
    {/key}
    {#if shown}
      <div class="two"><button class="side" onclick={() => mark(false)}>{t('Not yet')}</button><button class="main" onclick={() => mark(true)}>{t('I knew it')}</button></div>
      <button class="backlink" onclick={() => show(now.of.id)}>{t('Open what we talked about')}</button>
    {:else}
      <button class="main" onclick={() => (shown = true)}>{t('Show the answer')}</button>
    {/if}
  {:else}
    <h3>{round.length ? t('{n} of {all} remembered', { n: knew, all: round.length }) : t('Nothing to go over today')}</h3>
    <p class="say">{all.length ? (next === 1 ? t('Siege keeps {n} things you studied. The next one comes back tomorrow.', { n: all.length }) : t('Siege keeps {n} things you studied. The next one comes back in {days} days.', { n: all.length, days: next })) : t('When you study something with Siege, it asks you about it again the next day, then less and less often, so it stays with you.')}</p>
    {#if all.length}
      <ul>{#each all.slice(0, 40) as x (x.of.id + x.said.at)}<li><button onclick={() => show(x.of.id)}>{x.card.q}</button></li>{/each}</ul>
    {/if}
  {/if}
</div>

<style>
  .count { font-variant-numeric: tabular-nums; }
  .card { display: grid; gap: var(--space-4); padding: var(--space-5, 1.5rem) var(--space-4); border-radius: 26px; background: radial-gradient(130% 120% at 0% 0%, color-mix(in srgb, var(--accent) 34%, transparent), color-mix(in srgb, var(--accent) 6%, var(--surface)) 65%); animation: come 360ms var(--ease-out) both; }
  @keyframes come { from { opacity: 0; transform: translateX(28px); } }
  @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
  .two .side { min-height: 54px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li button { width: 100%; min-height: 48px; padding: 10px 0; border: 0; border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent); background: none; color: var(--text); font: inherit; text-align: left; cursor: pointer; }
</style>
