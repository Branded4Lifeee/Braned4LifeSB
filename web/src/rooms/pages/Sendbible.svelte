<script lang="ts">
  // A printed Bible for someone: by a gift, once it is settled who holds the
  // money, and by your own hand today.
  import { onMount } from 'svelte';
  import { host, isoDay, msg, named, t, wordsOf } from '../host';
  import { books, dollars, type Books } from '../give.svelte';
  import Paper from '../parts/Paper.svelte';
  import Ref from '../parts/Ref.svelte';
  import type { Block } from '../print/plain';
  let b = $state<Books | null>(null);
  let total = $state<number | null>(null);
  onMount(async () => { b = await books(); });
  const g = $derived(b?.gifts ?? null);
  /** What takes an order up to the next whole five dollars. */
  const up = $derived(total && total > 0 ? Math.round((Math.ceil((total + 0.01) / 5) * 5 - total) * 100) : 0);
  const VERSES = ['ISA 55:11', 'PSA 119:105', 'JHN 8:12', 'JER 29:11', 'ROM 8:1', 'LAM 3:22', 'MAT 11:28', 'PHP 1:6'];
  let to = $state(''), from = $state(''), why = $state(''), ref = $state(VERSES[0]);
  const HOW: [string, string][] = [
    [msg('Pick one that is easy to read'), msg('Large print, plain English or their own language. A cheap one they carry beats a fine one on a shelf.')],
    [msg('Write in the front'), msg('Their name, yours, the day, and one line about why. That page is the one people keep.')],
    [msg('Mark where to start'), msg('Put a slip of paper in Mark, or John. Most people open at Genesis and stop in Leviticus.')],
    [msg('Give it by hand'), msg('Say you will read the first chapter with them. Then do it.')],
    [msg('For someone in jail or prison'), msg('Ask the chaplain first. Most places take only new paperback Bibles sent straight from a bookstore.')],
  ];
  const page = async (): Promise<Block[]> => [{ k: 'space', h: 120 }, { k: 'p', t: t('This Bible belongs to'), size: 14, mid: true }, { k: 'h', t: to.trim() || ' ', size: 34, mid: true }, { k: 'space', h: 20 }, ...(why.trim() ? [{ k: 'p' as const, t: why.trim(), size: 16, mid: true, gap: 14 }] : []), { k: 'rule' }, { k: 'p', t: await wordsOf(ref), size: 17, mid: true, gap: 4 }, { k: 'p', t: named(ref), size: 12, mid: true }, { k: 'space', h: 30 }, { k: 'p', t: [from.trim(), new Date(`${isoDay()}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })].filter(Boolean).join(', '), size: 14, mid: true }];
</script>

<div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('Put one in someone’s hands')}</h2><p>{t('Somebody you know has never owned a Bible. Start with that person.')}</p></div>
{#if g}
  <div class="card"><h3>{t('Pay for one')}</h3><p>{g.price ? t('{money} prints one Bible and gets it there. {name} holds the money, and every dollar is written in the open books.', { money: dollars(g.price * 100), name: g.holder }) : t('{name} holds the money, and every dollar is written in the open books.', { name: g.holder })}</p>
    <button class="btn wide" onclick={() => host.share(g!.url)}>{t('Send me where to give')}</button><p class="note">{g.url}</p></div>
  <h3>{t('Round up a shirt')}</h3><label>{t('What did your order come to?')}<input type="number" min="0" step="0.01" bind:value={total} /></label>{#if up}<p class="lead" role="status">{t('{money} more makes it even. Add it to the Bibles.', { money: dollars(up) })}</p>{/if}
{:else}<p class="note">{t('Gifts of money are not open. First it has to be settled who holds them, and that will be written in the open books.')}</p>{/if}
<button class="btn soft wide" onclick={() => host.visit('giveback/openbooks')}>{t('See the open books')}</button>
<h2>{t('Give one yourself this week')}</h2>
<ol>{#each HOW as [a, w], i (i)}<li><h3>{t(a)}</h3><p>{t(w)}</p></li>{/each}</ol>
<h2>{t('A page for the front')}</h2>
<label>{t('Who is it for?')}<input type="text" bind:value={to} maxlength="40" /></label>
<label>{t('Why you are giving it')}<textarea rows="2" bind:value={why} maxlength="240" placeholder={t('It got me through my worst year. I hope it does the same for you.')}></textarea></label>
<label>{t('A verse')}<select bind:value={ref}>{#each VERSES as r (r)}<option value={r}>{named(r)}</option>{/each}</select></label><Ref at={ref} />
<label>{t('From')}<input type="text" bind:value={from} maxlength="40" /></label>
<Paper name="In the front of a Bible" label={t('Print the page')} blocks={page} foot="" />

<style>
  ol { list-style: none; margin: 0; padding: 0; } li { padding: 16px 0; border-bottom: 1px solid var(--line); } li h3, li p { margin: 0; } li p { margin-top: 4px; line-height: 1.55; color: var(--muted); } .btn { margin-top: 10px; } .note { overflow-wrap: anywhere; }
</style>
