<script lang="ts">
  // Booklets in very large letters, for a nursing home, a hospital or a table.
  import { host, named, placeOf, t } from '../host';
  import Paper from '../parts/Paper.svelte';
  import { GREY, type Block } from '../print/plain';
  const SIZES = [22, 28, 36];
  let size = $state(28);
  let on = $state('comfort');
  let to = $state('');
  const psalms = (list: number[]) => list.map((n) => `PSA ${n}`);
  const SETS: { k: string; t: () => string; x: () => string; refs: string[]; title: string }[] = [
    { k: 'comfort', t: () => t('Psalms of comfort'), x: () => t('Twelve psalms people know by heart'), refs: psalms([23, 27, 34, 46, 62, 91, 100, 103, 121, 130, 139, 150]), title: 'Psalms of comfort' },
    { k: 'prayers', t: () => t('Favorite prayers'), x: () => t('The Lord’s Prayer and eleven more from the Bible'), refs: ['MAT 6:9-13', 'NUM 6:24-26', 'PSA 51:10-12', 'PSA 4:8', 'PSA 19:14', 'PHP 4:6-7', 'EPH 3:16-19', 'LAM 3:22-24', 'ISA 41:10', 'JHN 14:1-3', '2CO 13:14', 'JUD 1:24-25'], title: 'Favorite prayers' },
    { k: 'john', t: () => t('The Gospel of John'), x: () => t('The whole book. Print it a few chapters at a time.'), refs: [], title: 'John' },
    { k: 'christmas', t: () => t('Christmas'), x: () => t('Luke 2 and the promises before it'), refs: ['ISA 9:6-7', 'MIC 5:2', 'LUK 1:26-38', 'LUK 2:1-20', 'JHN 1:1-14'], title: 'Christmas' },
    { k: 'easter', t: () => t('Easter'), x: () => t('The cross and the empty tomb'), refs: ['ISA 53:3-6', 'LUK 23:33-46', 'JHN 20:1-18', '1CO 15:20-22'], title: 'Easter' },
  ];
  const S = $derived(SETS.find((x) => x.k === on)!);
  let part = $state(1);
  const parts = $derived(on === 'john' ? Array.from({ length: 3 }, (_, i) => `JHN ${(part - 1) * 3 + i + 1}`) : S.refs);
  async function sheet(): Promise<Block[]> {
    const out: Block[] = [{ k: 'space', h: 150 }, { k: 'h', t: S.title, size: 54, mid: true }];
    if (on === 'john') out.push({ k: 'p', t: `Chapters ${(part - 1) * 3 + 1} to ${part * 3}`, size: 26, mid: true });
    if (to.trim()) out.push({ k: 'space', h: 24 }, { k: 'p', t: t('For {name}', { name: to.trim() }), size: 28, mid: true });
    out.push({ k: 'page' });
    for (const r of parts) {
      const p = placeOf(r)!;
      const end = /-(\d+)$/.exec(r);
      const all = await host.verses(p.book, p.chapter);
      const v = p.verse ? all.filter((x) => x.n >= p.verse! && x.n <= (end ? Number(end[1]) : p.verse!)) : all;
      out.push({ k: 'h', t: named(r) + (end ? `-${end[1]}` : ''), size: size + 8 }, ...v.map((x): Block => ({ k: 'p', t: x.text, size, gap: size * 0.45 })), { k: 'page' });
    }
    out.push({ k: 'p', t: 'The Holy Bible, Berean Standard Bible, BSB. Public domain. Free to copy and give away. Hear it read at branded4life.net', size: 14, ink: GREY });
    return out;
  }
</script>

<p class="lead">{t('Print one, staple it, and leave it by a bed. The letters are far bigger than in a normal Bible.')}</p>
<div class="cards">{#each SETS as x (x.k)}<button class="card" class:on={on === x.k} aria-pressed={on === x.k} onclick={() => (on = x.k)}><strong>{x.t()}</strong><span>{x.x()}</span></button>{/each}</div>
{#if on === 'john'}<label>{t('Which chapters?')}<select bind:value={part}>{#each [1, 2, 3, 4, 5, 6, 7] as n (n)}<option value={n}>{t('{from} to {to}', { from: n * 3 - 2, to: n * 3 })}</option>{/each}</select></label>{/if}
<h2>{t('How big?')}</h2>
<div class="sizes">{#each SIZES as n (n)}<button aria-pressed={size === n} onclick={() => (size = n)} aria-label={t('{n} point letters', { n })}><span style="font-size:{n}pt">Aa</span></button>{/each}</div>
<label>{t('Who is it for?')}<input type="text" bind:value={to} maxlength="40" placeholder={t('You can leave this empty')} /></label>
<Paper name={S.title} label={t('Make the booklet')} blocks={sheet} />
<p class="note">{t('This text is free for anyone to copy and give away.')}</p>

<style>
  .sizes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; } .sizes button { min-height: 96px; border-radius: 18px; border: 2px solid var(--line); background: var(--surface); color: var(--text); font-family: var(--reading-font); cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); } .sizes button:active { transform: scale(0.98); }
  .sizes [aria-pressed='true'] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, var(--surface)); }
</style>
