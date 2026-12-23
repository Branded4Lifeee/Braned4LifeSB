<script lang="ts">
  // A Siege answer in a conversation, for a person's word on it: the question,
  // the answer and its verses, and three quick replies.
  import { t } from '../i18n/index.svelte';
  import { at } from '../base';
  import { books as loadBooks, type Book } from '../data';
  import { RE_NAMES, type Ask, type ReKind } from '../messages.svelte';
  import { parseToken, tokenName } from './answer';
  import Answer from './Answer.svelte';

  let { ask, mine, reply, more }: { ask: Ask; mine: boolean; reply: (kind: ReKind) => void; more: () => void } = $props();
  let books: Book[] = $state([]);
  let whole = $state(false);
  loadBooks().then((b) => (books = b), () => {});
  const byCode = $derived(new Map(books.map((b) => [b.code, b])));
  const nameOf = (tok: string) => tokenName(tok, byCode, t('Psalm'));
  function open(tok: string) {
    const p = parseToken(tok);
    if (p) location.assign(at(`read/${p.code.toLowerCase()}/${p.c1}${p.v1 ? `/${p.v1}` : ''}`));
  }
  const long = $derived(ask.a.length > 420);
</script>

<article class="ask">
  <p class="kick">{t('Siege said this. Is it right?')}</p>
  <h3>{ask.q}</h3>
  {#if books.length}<div class="a" class:cut={long && !whole}><Answer text={ask.a} {nameOf} {byCode} {open} /></div>{/if}
  {#if long}<button class="link" onclick={() => (whole = !whole)}>{whole ? t('Show less') : t('Read all of it')}</button>{/if}
  <div class="row">
    {#if !mine}{#each ['agree', 'add', 'talk'] as const as k (k)}<button class="quick" onclick={() => reply(k)}>{t(RE_NAMES[k])}</button>{/each}{/if}
    <button class="link" onclick={more} aria-label={t('More about this message')}>⋯</button>
  </div>
</article>

<style>
  .ask { max-width: 460px; padding: 16px 18px 10px; border-radius: 24px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); background: radial-gradient(90% 60% at 100% 0%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 70%), var(--surface); text-align: start; }
  .kick { margin: 0 0 6px; color: var(--accent); font-size: 0.85rem; font-weight: 700; }
  h3 { margin: 0 0 10px; font-family: var(--reading-font); font-size: 1.25rem; line-height: 1.25; }
  .cut { max-height: 210px; overflow: hidden; mask-image: linear-gradient(#000 70%, transparent); }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; }
  .quick { min-height: 44px; padding: 0 16px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent); background: none; color: var(--text); font: inherit; font-weight: 700; cursor: pointer; }
  .quick:active { transform: scale(0.97); }
  .link { min-height: 44px; padding: 0 6px; border: 0; background: none; color: var(--accent); font: inherit; font-weight: 600; cursor: pointer; }
</style>
