<script lang="ts">
  // Old hymns with guitar chords, in any key, large enough for a music stand.
  import { onDestroy } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import book from '../content/chords.json';
  import { bits, chordIn, easy, KEYS, move, shape } from '../chords';
  import Paper from '../parts/Paper.svelte';
  import { GREY, type Block } from '../print/plain';
  const k = keep<{ by: Record<string, number>; capo: number; size: number }>('chords', { by: {}, capo: 0, size: 1 });
  let at = $state(-1), run = $state(0), find = $state(''), show = $state('');
  const h = $derived(at >= 0 ? book.hymns[at] : null);
  const up = $derived(h ? (k.by[h.t] ?? 0) : 0);
  const key = $derived(h ? move(h.key, up) : '');
  // What the fingers play: the sounding key, less the capo.
  const say = (c: string) => move(c, up - k.capo, move(h!.key, up - k.capo));
  const list = $derived(book.hymns.map((y, i) => ({ ...y, i })).filter((y) => y.t.toLowerCase().includes(find.trim().toLowerCase())));
  const verses = $derived(h ? h.v.map((v) => ({ chorus: v[0] === 'Chorus', lines: v[0] === 'Chorus' ? v.slice(1) : v })) : []);
  const first = $derived(verses.find((v) => !v.chorus));
  const chords = $derived(h ? [...new Set(h.v.flat().flatMap((l) => chordIn(l)).map(say))] : []);
  // A later verse sings the first one's chords.
  const above = (v: { chorus: boolean; lines: string[] }, i: number) => (v.chorus || v === first || !first || chordIn(v.lines.join('')).length ? [] : chordIn(first.lines[i] ?? '').map(say));
  let frame = 0, last = 0, left = 0;
  function roll(now: number) { if (!run) return; left += ((now - last) / 1000) * run * 9; last = now; if (left >= 1) { scrollBy(0, Math.floor(left)); left %= 1; } frame = requestAnimationFrame(roll); }
  function go(n: number) { run = n; host.awake(n > 0); cancelAnimationFrame(frame); if (n) { last = performance.now(); frame = requestAnimationFrame(roll); } }
  onDestroy(() => { cancelAnimationFrame(frame); host.awake(false); });
  const open = (i: number) => { at = i; go(0); scrollTo(0, 0); };
  const sheet = (): Block[] => [{ k: 'h', t: h!.t, size: 26 }, { k: 'p', t: `${h!.by} · ${t('Key of {key}', { key })}${k.capo ? ` · ${t('Capo {n}', { n: k.capo })}` : ''} · ${h!.beat}`, size: 11, ink: GREY }, ...verses.flatMap((v, i): Block[] => [{ k: 'space', h: 8 }, { k: 'p', t: v.chorus ? t('Chorus') : String(verses.slice(0, i + 1).filter((y) => !y.chorus).length), size: 11, f: 'bold', gap: 2 }, ...v.lines.map((l, n): Block => { const a = above(v, n); return { k: 'p', t: l.replace(/\[([^\]]+)\]/g, (_, c) => `[${say(c)}]`) + (a.length ? `   (${a.join(' ')})` : ''), size: 13, gap: 2 }; })])];
</script>

{#if h}
  <button class="btn soft" onclick={() => open(-1)}>{t('All the hymns')}</button>
  <h2 class="name">{h.t}</h2><p class="by">{h.by} · {h.beat}</p>
  <div class="tools">
    <div><span>{t('Key')}</span><button aria-label={t('Lower')} onclick={() => (k.by[h.t] = (up + 11) % 12)}>−</button><b aria-live="polite">{key}</b><button aria-label={t('Higher')} onclick={() => (k.by[h.t] = (up + 1) % 12)}>+</button></div>
    <div><span>{t('Capo')}</span><button aria-label={t('Lower')} disabled={!k.capo} onclick={() => k.capo--}>−</button><b aria-live="polite">{k.capo || '0'}</b><button aria-label={t('Higher')} disabled={k.capo > 8} onclick={() => k.capo++}>+</button></div>
    <div><span>{t('Letters')}</span><button aria-label={t('Smaller')} disabled={k.size < 0.9} onclick={() => (k.size -= 0.15)}>−</button><b>Aa</b><button aria-label={t('Larger')} disabled={k.size > 1.7} onclick={() => (k.size += 0.15)}>+</button></div>
  </div>
  {#if k.capo}<p class="note">{t('Put the capo on fret {n} and play what is written here. It sounds in {key}.', { n: k.capo, key })}</p>{/if}
  <div class="line keys">{#each KEYS as y (y)}<button class="key" aria-pressed={key === y} onclick={() => (k.by[h.t] = easy(h.key, y))}>{y}</button>{/each}</div>
  <div class="shapes">{#each chords as c (c)}{@const f = shape(c)}<button aria-expanded={show === c} onclick={() => (show = show === c ? '' : c)}>{c}</button>{#if show === c}<div class="neck">{#if f}<svg viewBox="0 0 70 84" role="img" aria-label="{c}: {f.join(' ')}">{#each { length: 6 } as _, i (i)}<path d="M{10 + i * 10} 16V76" />{/each}{#each { length: 5 } as _, i (i)}<path d="M10 {16 + i * 15}H60" class:nut={i === 0} />{/each}{#each f as n, i (i)}{#if n === 'x'}<text x={10 + i * 10} y="11">×</text>{:else if n === '0'}<text x={10 + i * 10} y="11">○</text>{:else}<circle cx={10 + i * 10} cy={8.5 + Number(n) * 15} r="4.4" />{/if}{/each}</svg>{:else}<p class="note">{t('A barre chord. Try the capo for an easier one.')}</p>{/if}</div>{/if}{/each}</div>
  <article style="font-size:{k.size}em" lang="en">{#each verses as v, i (i)}<section class:chorus={v.chorus}><h3>{v.chorus ? t('Chorus') : verses.slice(0, i + 1).filter((y) => !y.chorus).length}</h3>{#each v.lines as l, n (n)}{@const a = above(v, n)}{#if a.length}<p class="hint" aria-hidden="true">{a.join('  ')}</p>{/if}<p class="sung">{#each bits(l) as b, z (z)}<span class="bit" class:has={!!b.c}>{#if b.c}<i>{say(b.c)}</i>{/if}{b.w}</span>{/each}</p>{/each}</section>{/each}</article>
  <div class="roll"><button class="btn" onclick={() => go(run ? 0 : 2)}>{run ? t('Stop') : t('Scroll by itself')}</button>{#if run}<button class="btn soft" aria-label={t('Slower')} disabled={run < 2} onclick={() => go(run - 1)}>−</button><button class="btn soft" aria-label={t('Faster')} disabled={run > 7} onclick={() => go(run + 1)}>+</button>{/if}</div>
  <Paper soft name={h.t} label={t('Print it in this key')} blocks={sheet} />
{:else}
  <div class="hero"><img src={host.art(22, true)} alt="" /><h2>{t('Three chords and the truth')}</h2><p>{t('Old hymns that belong to everybody. Pick a key your people can sing.')}</p></div>
  <label>{t('Find a hymn')}<input type="search" bind:value={find} /></label>
  <div class="cards" lang="en">{#each list as y (y.t)}<button class="card" onclick={() => open(y.i)}><strong>{y.t}</strong><span>{y.by} · {move(y.key, k.by[y.t] ?? 0)}</span></button>{/each}</div>
  <p class="note">{t('The words are so old that anyone may sing, print and record them. The chords are the plain ones.')}</p>
  <button class="btn soft wide" onclick={() => host.visit('listen/hymns')}>{t('Hear the tunes')}</button>
{/if}

<style>
  .name { border: 0; padding: 0; margin: 12px 0 0; font-size: clamp(2rem, 9vw, 3rem); line-height: 1.05; } .by { color: var(--muted); }
  .tools { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; } .tools div { display: grid; grid-template-columns: 48px 1fr 48px; align-items: center; padding: 8px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); text-align: center; } .tools span { grid-column: 1 / 4; color: var(--muted); font-size: 0.92rem; } .tools b { font: 600 1.5rem var(--reading-font); } .tools button, .key, .shapes > button { min-height: 48px; border: 1px solid var(--line); border-radius: 14px; background: transparent; color: var(--text); font: 600 1.2rem var(--ui-font); cursor: pointer; } .tools button:disabled { opacity: 0.35; }
  .keys { margin: 12px 0; flex-wrap: nowrap; overflow-x: auto; } .key { flex: none; min-width: 48px; font-size: 1rem; } .key[aria-pressed='true'] { background: var(--accent); color: var(--base); border-color: var(--accent); }
  .shapes { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; } .shapes > button { min-width: 56px; color: var(--accent); font-size: 1.05rem; } .neck svg { width: 116px; } .neck path { stroke: var(--muted); stroke-width: 0.9; fill: none; } .neck .nut { stroke: var(--text); stroke-width: 2.6; } .neck circle { fill: var(--accent); } .neck text { fill: var(--muted); font-size: 9px; text-anchor: middle; }
  article { margin: 10px 0 24px; } section { margin: 22px 0; } section h3 { margin: 0 0 4px; color: var(--muted); font: 600 0.95rem var(--ui-font); } .chorus { padding-inline-start: 14px; border-inline-start: 3px solid var(--accent); } .sung { margin: 0; font: 1.17em/1.35 var(--reading-font); padding-top: 0.9em; line-height: 2.1; } .bit { position: relative; white-space: pre-wrap; } .bit i { position: absolute; left: 0; top: -1.45em; color: var(--accent); font: 700 0.78em var(--ui-font); white-space: nowrap; } .hint { margin: 8px 0 -14px; color: color-mix(in srgb, var(--accent) 70%, var(--muted)); font: 600 0.92em var(--ui-font); white-space: pre-wrap; }
  .roll { position: sticky; bottom: calc(96px + env(safe-area-inset-bottom)); display: flex; gap: 8px; margin-bottom: 14px; z-index: 4; } .roll .btn { box-shadow: 0 6px 24px rgb(0 0 0 / 0.5); } .roll .soft { background: var(--surface); }
</style>
