<script lang="ts">
  // Handing a child their first Bible: ten minutes, with words for everyone,
  // and a page to keep in the front of it.
  import { host, isoDay, named, placeOf, t, tongue, wordsOf } from '../host';
  import { dad } from '../dads';
  import { markPicture } from '../marks';
  import Child from '../parts/Child.svelte';
  import Paper from '../parts/Paper.svelte';
  import type { Block } from '../print/plain';
  const s = dad();
  let child = $state('');
  let day = $state(isoDay());
  let ref = $state('PSA 119:105');
  let line = $state('');
  let busy = $state(false);
  const PICKS = ['PSA 119:105', 'JOS 1:9', '2TI 3:15', 'DEU 6:6', 'PRO 3:5', 'ISA 40:8'];
  const date = $derived(new Date(`${day}T12:00:00`).toLocaleDateString(document.documentElement.lang || 'en', { year: 'numeric', month: 'long', day: 'numeric' }));
  const name = $derived(child || t('your child'));
  const by = $derived(s.by.trim());
  const STEPS = $derived([
    [t('Before'), t('Write their name inside the cover. Mark one verse you want them to find. Turn off the television and put the phones away.')],
    [t('Sit in a circle'), t('Whoever loves this child sits close. Put the Bible in the middle, closed.')],
    [t('Say why'), t('“{name}, people were hurt and locked up so that we could read this. It has been with our family in good years and bad ones. Now you get your own.”', { name })],
    [t('Read'), ''],
    [t('Hand it over'), t('Put it in both of their hands and do not let go yet. “{name}, this is yours. You can write in it. You can ask it hard questions. Nobody can take what you learn from it.” Then let go.', { name })],
    [t('Everyone says one thing'), t('Each person tells them one verse, or one time God helped them. One sentence is enough.')],
    [t('Pray'), t('“God, thank You for {name}. Meet them in these pages when we are there, and when we are not. Amen.”', { name })],
    [t('Open it'), t('Let them open it anywhere and read one line out loud. Then eat something good.')],
  ]);
  async function picture() {
    busy = true;
    const file = await markPicture(child, t('A first Bible, {date}', { date }), await wordsOf(ref), named(ref), 63).catch(() => null);
    if (file) await host.shareFile(file, `${child}.jpg`);
    busy = false;
  }
  const sheet = async (): Promise<Block[]> => [
    { k: 'space', h: 90 }, { k: 'p', t: t('This Bible belongs to'), size: 16, mid: true }, { k: 'h', t: child, size: 46, mid: true }, { k: 'space', h: 14 },
    { k: 'p', t: [by ? t('Given by {name}', { name: by }) : '', date].filter(Boolean).join(', '), size: 15, mid: true }, { k: 'space', h: 26 }, { k: 'rule' }, { k: 'space', h: 18 },
    { k: 'p', t: await wordsOf(ref), size: 19, mid: true }, { k: 'p', t: named(ref), f: 'bold', size: 13, mid: true }, { k: 'space', h: 22 },
    ...(line.trim() ? [{ k: 'p', t: line.trim(), size: 15, mid: true } as Block] : [{ k: 'lines', n: 3 } as Block]), { k: 'space', h: 30 },
    { k: 'p', t: t('Who was there'), size: 13, mid: true }, { k: 'lines', n: 4 },
    { k: 'page' }, { k: 'h', t: t('First Bible day'), size: 28 },
    ...(await Promise.all(STEPS.map(async ([a, b]): Promise<Block[]> => [{ k: 'h', t: a, size: 15 }, { k: 'p', t: b || `${await wordsOf(ref)} (${named(ref)})`, size: 13, gap: 12 }]))).flat(),
  ];
</script>

<div class="hero"><img src={host.art(63, true)} alt="" /><h2>{t('Make a moment of it')}</h2><p>{t('Ten minutes, with words to read, for the day a child gets their own Bible.')}</p></div>
<Child {s} bind:name={child} />
<label>{t('The day')}<input type="date" bind:value={day} /></label>
<label>{t('Who is it from?')}<input type="text" bind:value={s.by} maxlength="40" placeholder={t('Dad, Papa, Mom…')} /></label>
<label>{t('The verse for the front')}<select bind:value={ref} lang={tongue()}>{#each PICKS.filter((r) => placeOf(r)) as r}<option value={r}>{named(r)}</option>{/each}</select></label>
<label>{t('A line from you')}<textarea bind:value={line} maxlength="240" style="min-height:96px" placeholder={t('You can leave this empty')}></textarea></label>

<h2>{t('What happens')}</h2>
<ol>{#each STEPS as [a, b], i (i)}<li><strong>{a}</strong>{#if b}<p>{b}</p>{:else}<p class="verse" lang={tongue()}>{#await wordsOf(ref) then w}{w}{/await} <cite>{named(ref)}</cite></p>{/if}</li>{/each}</ol>
<Paper name={t('First Bible day')} label={t('Print the page and the words')} blocks={sheet} />
<button class="btn soft wide top" disabled={busy || !child} onclick={picture}>{t('A picture to send to family')}</button>

<style>
  ol { list-style: none; margin: 0 0 var(--space-4); padding: 0; } li { padding: 14px 0; border-top: 1px solid var(--line); }
  strong { font: 600 1.25rem var(--reading-font); } li p { margin: 4px 0 0; font: 1.12rem/1.55 var(--reading-font); } .verse { font-size: 1.35rem; } cite { font-style: normal; color: var(--accent); }
  .top { margin-top: 10px; }
</style>
