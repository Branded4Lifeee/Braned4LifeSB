<script lang="ts">
  // Anything as one printed page, with lines to write on.
  import { host, put, recall, t } from '../host';
  import { help, type Part } from '../siege';
  import { passage, ranged } from '../passage';
  import { plain } from '../saidplain';
  import HelpFirst from '../../lib/moments/HelpFirst.svelte';
  import Paper from '../parts/Paper.svelte';
  import type { Block } from '../print/plain';
  let text = $state(plain(host.given?.text ?? recall('handed', ''))), who = $state(''), foot = $state(''), parts = $state<Part[]>([]), busy = $state(false), bad = $state(''), danger = $state(false);
  put('handed', '');
  const of = (k: string) => parts.filter((p) => p.k === k);
  async function go() { busy = true; bad = ''; danger = false; const r = await help('handout', { text, about: who }); busy = false; parts = r.parts; bad = r.bad; danger = r.danger; }
  const page = async (): Promise<Block[]> => {
    const out: Block[] = [{ k: 'h', t: of('TITLE')[0]?.t ?? '', size: 32 }, { k: 'space', h: 4 }];
    const v = of('VERSE').flatMap((p) => p.refs)[0];
    if (v) out.push({ k: 'p', t: `“${await passage(v, 3)}”`, size: 15, gap: 2 }, { k: 'p', t: ranged(v), f: 'bold', size: 11.5, gap: 14 });
    for (const p of of('POINT')) out.push({ k: 'p', t: `${p.t}${p.refs.length ? ` (${p.refs.map(ranged).join(', ')})` : ''}`, size: 13.5, gap: 9 });
    for (const p of of('ASK')) out.push({ k: 'p', t: p.t, f: 'bold', size: 13.5, gap: 2 }, { k: 'lines', n: 3 }, { k: 'space', h: 8 });
    if (of('STEP').length) out.push({ k: 'h', t: t('This week'), size: 17 }, { k: 'p', t: of('STEP').map((p) => p.t).join(' '), size: 13.5, gap: 9 });
    if (of('PRAY').length) out.push({ k: 'h', t: t('Pray'), size: 17 }, { k: 'p', t: of('PRAY').map((p) => p.t).join(' '), size: 13.5, gap: 10 });
    out.push({ k: 'p', t: t('Drafted by Siege, an AI trained on the Bible, and read over by whoever gave it to you.'), size: 8, ink: [0.42, 0.38, 0.33] });
    return out;
  };
  const NAME: Record<string, string> = $derived({ TITLE: t('Title'), VERSE: t('The verse at the top'), POINT: t('To know'), ASK: t('A question with lines under it'), STEP: t('This week'), PRAY: t('Pray') });
</script>

<div class="hero"><img src={host.art(60, true)} alt="" /><h2>{t('One page for every hand')}</h2><p>{t('A passage, a subject, or notes you paste in. It comes out as one page with room to write.')}</p></div>
{#if danger}<HelpFirst country={host.country} open />{/if}
{#if !parts.length}
  <label>{t('What is it about?')}<textarea rows="4" bind:value={text} maxlength="9000" placeholder={t('Psalm 23, or: starting over after prison')}></textarea></label>
  <label>{t('Who is it for? (optional)')}<input type="text" bind:value={who} maxlength="160" placeholder={t('Men at the shelter on Friday')} /></label>
  <button class="btn wide" disabled={busy || text.trim().length < 3} onclick={go}>{busy ? t('Making the page…') : t('Make the page')}</button>
{:else}
  <p class="lead">{t('Read it over before you print it. Change anything.')}</p>
  <div class="sheet">{#each parts as p, i (i)}<div class="part"><span>{NAME[p.k] ?? ''}{#if p.refs.length}: {p.refs.map(ranged).join(', ')}{/if}</span>{#if p.k !== 'VERSE'}<textarea class:title={p.k === 'TITLE'} rows={p.k === 'TITLE' ? 1 : 2} aria-label={NAME[p.k]} bind:value={p.t}></textarea><button aria-label={t('Take it out')} onclick={() => (parts = parts.filter((_, j) => j !== i))}>✕</button>{/if}</div>{/each}</div>
  <label>{t('Under the page: your church or group (optional)')}<input type="text" bind:value={foot} maxlength="60" /></label>
  <Paper blocks={page} name="handout" label={t('Print the handout')} foot={foot.trim() || 'branded4life.net'} />
  <button class="btn soft wide gap" onclick={() => (parts = [])}>{t('Begin again')}</button>
{/if}
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}

<style>
  .sheet { margin: 12px 0; padding: 20px 18px; border-radius: 6px; background: #f3ead6; color: #241a0e; } .part { position: relative; margin-bottom: 12px; padding-inline-end: 44px; } .part span { font: 600 0.88rem var(--ui-font); color: #7a5520; } .part textarea { width: 100%; min-height: 0; field-sizing: content; margin: 2px 0 0; padding: 6px 0; border: 0; border-bottom: 1px solid #cdbf9f; border-radius: 0; background: none; color: inherit; font: 500 1.08rem/1.45 var(--reading-font); } .part .title { font: 600 1.7rem/1.15 var(--reading-font); } .part button { position: absolute; inset-inline-end: -8px; top: 12px; width: 44px; height: 44px; border: 0; background: none; color: #7a5520; font-size: 1.1rem; cursor: pointer; } .gap { margin-top: 10px; }
</style>
