<script lang="ts">
  // A Bible for someone: bought at a store and sent there, the app as a card,
  // or by your own hand. No money passes through here until it is settled who
  // holds it (notes/GIVEBACK.md).
  import { onMount } from 'svelte';
  import { host, isoDay, msg, named, t, wordsOf } from '../host';
  import { books, dollars, type Books } from '../give.svelte';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import Paper from '../parts/Paper.svelte';
  import Ref from '../parts/Ref.svelte';
  import type { Block } from '../print/plain';
  import { pictureFile, press } from '../print/poster';
  let b = $state<Books | null>(null);
  let total = $state<number | null>(null);
  onMount(async () => { b = await books(); });
  const g = $derived(b?.gifts ?? null);
  /** What takes an order up to the next whole five dollars. */
  const up = $derived(total && total > 0 ? Math.round((Math.ceil((total + 0.01) / 5) * 5 - total) * 100) : 0);
  const VERSES = ['ISA 55:11', 'PSA 119:105', 'JHN 8:12', 'JER 29:11', 'ROM 8:1', 'LAM 3:22', 'MAT 11:28', 'PHP 1:6'];
  let to = $state(''), from = $state(''), why = $state(''), note = $state(''), ref = $state(VERSES[0]);
  let verse = $state('');
  $effect(() => { const r = ref; verse = ''; void wordsOf(r).then((w) => { if (r === ref) verse = w; }).catch(() => {}); });
  const HOW: [string, string][] = [
    [msg('Pick one that is easy to read'), msg('Large print, plain English or their own language. A cheap one they carry beats a fine one on a shelf.')],
    [msg('Write in the front'), msg('Their name, yours, the day, and one line about why. That page is the one people keep.')],
    [msg('Mark where to start'), msg('Put a slip of paper in Mark, or John. Most people open at Genesis and stop in Leviticus.')],
    [msg('Give it by hand'), msg('Say you will read the first chapter with them. Then do it.')],
    [msg('For someone in jail or prison'), msg('Ask the chaplain first. Most places take only new paperback Bibles sent straight from a bookstore.')],
  ];
  /** Checked on 26 December 2026. Prices change, so only a rough one is said. */
  const PICKS: { who: string; name: string; about: string; cost: string; u: string }[] = [
    { who: msg('Someone new to it'), name: 'NLT Outreach Bible, Large Print', about: msg('Plain English in large print. Paperback.'), cost: msg('Under $10'), u: 'https://www.christianbook.com/nlt-outreach-bible-large-print-edition/9781496432292/pd/432292' },
    { who: msg('Someone who grew up with the King James'), name: 'KJV Outreach Bible, Large Print', about: msg('The old words in large print. Paperback.'), cost: msg('Under $10'), u: 'https://www.christianbook.com/kjv-outreach-bible-large-print-edition/9781087767864/pd/767866' },
    { who: msg('Someone fighting an addiction'), name: 'NLT Life Recovery Bible, Large Print', about: msg('Plain English, with readings for the twelve steps. Paperback.'), cost: msg('Under $30'), u: 'https://www.christianbook.com/nlt-life-recovery-bible-large-print/9781496427571/pd/427575' },
    { who: msg('Someone who reads Spanish'), name: 'RVR 1960 Biblia económica', about: msg('The whole Bible in Spanish, the Reina-Valera of 1960. Paperback.'), cost: msg('Under $10'), u: 'https://www.lifeway.com/en/product/rvr-1960-biblia-economica-de-evangelismo-azul-tapa-rustica-P005839207' },
  ];
  /** Groups that mail a free one in the United States, each by its own rules. */
  const FREE: { name: string; about: string; u: string }[] = [
    { name: 'Bible Senders', about: msg('One order for each person. Send them your name and address.'), u: 'https://www.biblesenders.org/' },
    { name: 'Free Bibles Now', about: msg('Send them your name and address.'), u: 'https://www.freebiblesnow.org/' },
    { name: 'God’s Way Foundation', about: msg('The King James in large print, one for each home. The form is open only at times.'), u: 'https://www.godswayfoundation.org/free-bible' },
  ];
  const abroad = $derived(!!host.country && host.country !== 'US');
  let need = $state<HTMLElement>();
  const card = () => press(1080, 1398, { top: to.trim() ? t('For {name}', { name: to.trim() }) : undefined, big: t('A Bible for you'), line: [note.trim(), from.trim()].filter(Boolean).join('\n– ') || undefined, verse, ref: named(ref), foot: `${t('Free to read or hear.')} branded4life.net`, code: host.site, scan: true, art: 63 });
  const words = () => [to.trim() ? t('For {name}', { name: to.trim() }) : '', note.trim(), t('Here is a Bible for you. It is free to read or hear, with no account.'), host.site, from.trim()].filter(Boolean).join('\n');
  let copied = $state(false);
  const page = async (): Promise<Block[]> => [{ k: 'space', h: 120 }, { k: 'p', t: t('This Bible belongs to'), size: 14, mid: true }, { k: 'h', t: to.trim() || ' ', size: 34, mid: true }, { k: 'space', h: 20 }, ...(why.trim() ? [{ k: 'p' as const, t: why.trim(), size: 16, mid: true, gap: 14 }] : []), { k: 'rule' }, { k: 'p', t: await wordsOf(ref), size: 17, mid: true, gap: 4 }, { k: 'p', t: named(ref), size: 12, mid: true }, { k: 'space', h: 30 }, { k: 'p', t: [from.trim(), new Date(`${isoDay()}T12:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })].filter(Boolean).join(', '), size: 14, mid: true }];
</script>

<div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('Put one in someone’s hands')}</h2><p>{t('Somebody you know has never owned a Bible. Start with that person.')}</p></div>
<button class="btn soft wide" onclick={() => need?.scrollIntoView({ behavior: host.calm ? 'auto' : 'smooth' })}>{t('I need a Bible myself')}</button>

<h2>{t('Buy one and have it sent')}</h2>
<p>{t('Pick one for them. The store opens on its own site. You pay the store, and you can give it their address instead of yours.')}</p>
<div class="picks">{#each PICKS as p (p.u)}<a href={p.u} target="_blank" rel="noopener"><small>{t(p.who)}</small><strong>{p.name}</strong><span>{t(p.about)}</span><em>{t(p.cost)}</em></a>{/each}</div>
<p class="note">{t('We earn nothing from these stores. Prices change and shipping is extra, so look before you pay.')}{#if abroad} {t('These stores are in the United States. Near you, ask a church or a local bookstore.')}{/if}</p>

<h2>{t('Send the app today')}</h2>
<p>{t('For someone far away, or someone who would never open a printed one. It costs nothing.')}</p>
<label>{t('Who is it for?')}<input type="text" bind:value={to} maxlength="40" /></label>
<label>{t('A line from you')}<input type="text" bind:value={note} maxlength="80" placeholder={t('Start with John. Call me when you do.')} /></label>
<label>{t('A verse')}<select bind:value={ref}>{#each VERSES as r (r)}<option value={r}>{named(r)}</option>{/each}</select></label>
<label>{t('From')}<input type="text" bind:value={from} maxlength="40" /></label>
<Look draw={card} label={t('The card')} />
<Made name="bible-for-you.jpg" label={t('Save or send the card')} make={async () => pictureFile(await card())} />
<button class="btn soft wide" onclick={async () => (copied = await host.share(words()))}>{copied ? t('Copied') : t('Send it as a message')}</button>

<h2>{t('Give one yourself this week')}</h2>
<ol>{#each HOW as [a, w], i (i)}<li><h3>{t(a)}</h3><p>{t(w)}</p></li>{/each}</ol>
<h2>{t('A page for the front')}</h2>
<label>{t('Who is it for?')}<input type="text" bind:value={to} maxlength="40" /></label>
<label>{t('Why you are giving it')}<textarea rows="2" bind:value={why} maxlength="240" placeholder={t('It got me through my worst year. I hope it does the same for you.')}></textarea></label>
<label>{t('A verse')}<select bind:value={ref}>{#each VERSES as r (r)}<option value={r}>{named(r)}</option>{/each}</select></label><Ref at={ref} />
<label>{t('From')}<input type="text" bind:value={from} maxlength="40" /></label>
<Paper name="In the front of a Bible" label={t('Print the page')} blocks={page} foot="" />

<h2 bind:this={need}>{t('I need a Bible myself')}</h2>
<p>{t('These groups mail one for free in the United States. We do not run them. They ask for your address, so if you are under 18, ask a parent first.')}</p>
<div class="picks">{#each FREE as p (p.u)}<a href={p.u} target="_blank" rel="noopener"><strong>{p.name}</strong><span>{t(p.about)}</span></a>{/each}</div>
<p class="note">{t('A church near you will very likely give you one the same day. Just ask.')}</p>
<button class="btn wide" onclick={() => host.visit('read')}>{t('Read it here now')}</button>

<h2>{t('Gifts of money')}</h2>
{#if g}
  <div class="card"><h3>{t('Pay for one')}</h3><p>{g.price ? t('{money} prints one Bible and gets it there. {name} holds the money, and every dollar is written in the open books.', { money: dollars(g.price * 100), name: g.holder }) : t('{name} holds the money, and every dollar is written in the open books.', { name: g.holder })}</p>
    <button class="btn wide" onclick={() => host.share(g!.url)}>{t('Send me where to give')}</button><p class="note">{g.url}</p></div>
  <h3>{t('Round up a shirt')}</h3><label>{t('What did your order come to?')}<input type="number" min="0" step="0.01" bind:value={total} /></label>{#if up}<p class="lead" role="status">{t('{money} more makes it even. Add it to the Bibles.', { money: dollars(up) })}</p>{/if}
{:else}<p class="note">{t('Gifts of money are not open. First it has to be settled who holds them, and that will be written in the open books.')}</p>{/if}
<button class="btn soft wide" onclick={() => host.visit('giveback/openbooks')}>{t('See the open books')}</button>

<style>
  ol { list-style: none; margin: 0; padding: 0; } li { padding: 16px 0; border-bottom: 1px solid var(--line); } li h3, li p { margin: 0; } li p { margin-top: 4px; line-height: 1.55; color: var(--muted); } .btn { margin-top: 10px; }
  .picks { display: grid; margin: 12px 0; border-top: 1px solid var(--line); } .picks a { display: grid; gap: 3px; padding: 16px 0; border-bottom: 1px solid var(--line); color: var(--text); text-decoration: none; } .picks a:active { opacity: 0.7; } .picks strong { font: 600 1.2rem/1.25 var(--reading-font); text-decoration: underline; text-decoration-color: var(--accent); text-underline-offset: 4px; } .picks span { color: var(--muted); line-height: 1.5; } .picks small, .picks em { color: var(--accent); font-style: normal; font-weight: 600; } h2 { scroll-margin-top: 80px; } .note { overflow-wrap: anywhere; }
</style>
