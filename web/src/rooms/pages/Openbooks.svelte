<script lang="ts">
  // What came in, what went out, and the receipts, for anyone to read.
  import { onMount } from 'svelte';
  import { host, t } from '../host';
  import { books, dollars, type Books } from '../give.svelte';
  import Fetched from '../parts/Fetched.svelte';
  let b = $state<Books | null | undefined>();
  let open = $state('');
  onMount(async () => { b = await books(); });
  const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
</script>

{#if b === null}<p class="warn" role="alert">{t('The books could not be opened. Check the connection and try again.')}</p>
{:else if b}
  <div class="sum"><strong>{b.sum.bibles.toLocaleString()}</strong><span>{b.sum.bibles === 1 ? t('Bible sent') : t('Bibles sent')}</span></div>
  <dl><div><dt>{t('Came in')}</dt><dd>{dollars(b.sum.came)}</dd></div><div><dt>{t('Went out')}</dt><dd>{dollars(b.sum.went)}</dd></div><div><dt>{t('Waiting to be used')}</dt><dd>{dollars(b.sum.came - b.sum.went)}</dd></div></dl>
  {#if b.gifts}<p>{t('The money is held by {name}.', { name: b.gifts.holder })}{b.gifts.perShirt ? ` ${t('{money} from every shirt goes to Bibles.', { money: dollars(b.gifts.perShirt * 100) })}` : ''}</p><button class="btn soft wide" onclick={() => host.visit('giveback/sendbible')}>{t('Send a Bible')}</button>{/if}
  {#if !b.entries.length}<div class="card"><h3>{t('Nothing has come in yet, and nobody is being asked')}</h3><p>{t('This page was built before the first gift on purpose. Every dollar for Bibles will be written here, with a picture of the receipt, before anyone is asked for the next one.')}</p></div>{/if}
  <ul>{#each b.entries as e (e.id)}<li><div class="row"><b class:in={e.way === 'in'}>{e.way === 'in' ? '+' : '−'}{dollars(e.cents)}</b><span>{e.what}{#if e.bibles}<em>{e.bibles === 1 ? t('One Bible') : t('{n} Bibles', { n: e.bibles })}</em>{/if}<small>{day(e.day)}</small></span></div>
    {#if e.receipt}<button class="btn soft" aria-expanded={open === e.id} onclick={() => (open = open === e.id ? '' : e.id)}>{open === e.id ? t('Close the receipt') : t('See the receipt')}</button>{#if open === e.id}<Fetched path={`/give/receipt/${e.id}`} alt={t('Receipt')} />{/if}{/if}</li>{/each}</ul>
  <p class="note">{t('No giver is named here, and no place a Bible went to: some of them go where owning one is dangerous.')}</p>
{:else}<p class="gone">…</p>{/if}

<style>
  .sum { display: grid; } .sum strong { font: 600 clamp(5rem, 28vw, 9rem)/0.95 var(--reading-font); color: var(--accent); } .sum span { font: 600 1.3rem var(--reading-font); } dl { margin: 22px 0; } dl div { display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); } dt { color: var(--muted); } dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
  ul { list-style: none; margin: 18px 0; padding: 0; } li { padding: 14px 0; border-bottom: 1px solid var(--line); } .row { display: grid; grid-template-columns: 7rem 1fr; gap: 12px; } b { font-variant-numeric: tabular-nums; } b.in { color: var(--accent); } em, small { display: block; font-style: normal; color: var(--muted); } li .btn { margin-top: 10px; }
</style>
