<script lang="ts">
  // Thirty nights in a parent's voice, recorded in one evening. The child opens
  // one a night. They travel to the child's phone as one file.
  import { host, isoDay, named, t, tongue, wordsOf } from '../host';
  import { dad, minutes, NIGHTS, nightOf, pack, type Nights } from '../dads';
  import Child from '../parts/Child.svelte';
  import Listen from '../parts/Listen.svelte';
  import PackIn from '../parts/PackIn.svelte';
  import Paper from '../parts/Paper.svelte';
  import Recorder from '../parts/Recorder.svelte';
  import type { Block } from '../print/plain';
  const s = dad();
  // A picture for each night, from the children's stories.
  const PICS = '01 23 21 30 24 35 28 20 26 29 17 05 08 19 33 31 27 43 16 13 03 04 34 26 37 15 35 44 06 41'.split(' ');
  const pic = (n: number) => host.storyArt(PICS[n]);
  let child = $state('');
  let on = $state(-1);
  let failed = $state('');
  let busy = $state(false);
  let playing = $state<{ set: number; n: number } | null>(null);
  let sure = $state(-1);
  const making = $derived(s.nights.findIndex((x) => !x.from && x.child === child));
  const M = $derived(s.nights[making] as Nights | undefined);
  const made = $derived(M ? Object.keys(M.tapes).length : 0);
  const secs = $derived(M ? Object.values(M.tapes).reduce((a, x) => a + x.secs, 0) : 0);
  const ready = $derived(s.nights.map((x, i) => ({ x, i })).filter(({ x }) => x.from));
  function begin() {
    if (!M) s.nights = [...s.nights, { child, by: s.by.trim(), tapes: {}, from: '', heard: {} }];
    next();
  }
  function next() { const m = s.nights.find((x) => !x.from && x.child === child)!; on = NIGHTS.findIndex((_, i) => !m.tapes[i]); scrollTo(0, 0); }
  async function done(file: Blob, long: number) {
    const id = `dad-${Date.now()}`;
    try { await host.keep(id, file); } catch { return void (failed = t('There was no room to keep that recording on this device.')); }
    const old = M!.tapes[on]?.id;
    s.nights[making].tapes[on] = { id, secs: long };
    s.nights[making].by = s.by.trim();
    if (old) await host.drop(old).catch(() => {});
    failed = '';
    next();
  }
  async function send() {
    busy = true; failed = '';
    try { await host.shareFile(await pack({ kind: 'nights', by: M!.by, child }, Object.entries(M!.tapes).map(([n, x]) => ({ ...x, n: Number(n), title: NIGHTS[Number(n)].t }))), 'Thirty-nights.b4l'); } catch { failed = t('The file could not be made. Try again.'); }
    busy = false;
  }
  /** The nights that may be opened by now. They come in their order, one a night. */
  const open = (x: Nights) => Object.keys(x.tapes).map(Number).sort((a, b) => a - b).slice(0, nightOf(x.from) + 1);
  async function remove(i: number) {
    if (sure !== i) return void (sure = i);
    for (const x of Object.values(s.nights[i].tapes)) await host.drop(x.id).catch(() => {});
    s.nights = s.nights.filter((_, j) => j !== i);
    sure = -1;
  }
  async function sheet(): Promise<Block[]> {
    const out: Block[] = [{ k: 'h', t: 'Thirty nights', size: 34, mid: true }, { k: 'p', t: 'Two nights to a page. Write your answer on the lines and mail it home. Somebody can read it at the bedside, or record it.', mid: true, gap: 16 }];
    for (const [i, x] of NIGHTS.entries()) out.push({ k: 'h', t: `Night ${i + 1}. ${x.t}`, size: 17 }, { k: 'p', t: `${await wordsOf(x.ref)} (${named(x.ref)})`, size: 11.5 }, { k: 'p', t: `${x.read} ${x.say}`, size: 11 }, { k: 'lines', n: 7 }, i % 2 ? { k: 'page' } : { k: 'space', h: 22 });
    return out;
  }
</script>

{#if playing}
  {@const x = s.nights[playing.set]}{@const n = playing.n}
  <Listen id={x.tapes[n].id} title={NIGHTS[n].t} by={x.by} pic={pic(n)} close={() => (playing = null)} ended={() => (s.nights[playing!.set].heard[n] = 1)} />
{/if}

{#if on >= 0 && M}
  <p class="count">{t('Night {n} of 30', { n: on + 1 })}</p>
  <h2 lang={tongue()}>{NIGHTS[on].t}</h2>
  <blockquote lang={tongue()}>{#await wordsOf(NIGHTS[on].ref) then w}{w}{/await} <cite>{named(NIGHTS[on].ref)}</cite></blockquote>
  <p class="lead" lang={tongue()}>{NIGHTS[on].read}</p>
  <p class="lead say" lang={tongue()}>“{NIGHTS[on].say}”</p>
  {#key on}<div class="sticky low card"><Recorder {done} /></div>{/key}
  {#if failed}<p class="warn" role="alert">{failed}</p>{/if}
  <div class="line even"><button class="btn soft" onclick={() => (on = -1)}>{t('Stop here')}</button><button class="btn soft" onclick={() => { on = (on + 1) % 30; scrollTo(0, 0); }}>{t('Skip this one')}</button></div>
{:else}
  {#each ready as { x, i } (i)}
    {@const now = open(x)}{@const last = now.at(-1)}
    {#if last !== undefined}
      <button class="tonight" onclick={() => (playing = { set: i, n: last })}><img src={pic(last)} alt="" /><span><small>{x.child ? t('For {name}', { name: x.child }) : ''}</small><strong lang={tongue()}>{NIGHTS[last].t}</strong><small>{x.heard[last] ? t('Heard. A new one opens tomorrow.') : t('Tonight’s is ready')}</small></span></button>
      <div class="dots">{#each Object.keys(x.tapes).map(Number).sort((a, b) => a - b) as n, k (n)}<button disabled={!now.includes(n)} class:heard={x.heard[n]} onclick={() => (playing = { set: i, n })} aria-label={t('Night {n} of 30', { n: k + 1 })}>{k + 1}</button>{/each}</div>
    {/if}
    {#if !host.kids}<button class="less" onclick={() => remove(i)}>{sure === i ? t('Tap again to delete') : t('Delete these nights')}</button>{/if}
  {/each}
  {#if host.kids}{#if !ready.length}<p class="gone">{t('Nothing here yet. Ask your dad.')}</p>{/if}
  {:else}
    {#if !ready.length}<div class="hero"><img src={host.storyArt('35')} alt="" /><h2>{t('Be there for thirty nights')}</h2><p>{t('Record them all in one evening. Your child opens one a night, for a month, with no internet needed.')}</p></div>{/if}
    <h2>{t('Who is it for?')}</h2>
    <Child {s} bind:name={child} />
    {#if child}
      <label>{t('What do they call you?')}<input type="text" bind:value={s.by} maxlength="40" placeholder={t('Dad, Papa, Mom…')} /></label>
      {#if made}<div class="bar"><i style="width:{(made / 30) * 100}%"></i></div><p class="note">{t('{n} of 30 recorded, {min} minutes so far.', { n: made, min: minutes(secs) })}</p>{/if}
      {#if made < 30}<button class="btn wide" onclick={begin}>{made ? t('Go on recording') : t('Start with night one')}</button>{/if}
      {#if made}
        <button class="btn wide top" class:soft={made < 30} disabled={busy} onclick={send}>{busy ? t('Making the file…') : t('Send them to their phone')}</button>
        <button class="btn soft wide top" onclick={() => { s.nights[making].from = isoDay(); child = ''; scrollTo(0, 0); }}>{t('Play them on this phone, from tonight')}</button>
        <details><summary>{t('Record one again')}</summary><div class="dots">{#each NIGHTS as _, n (n)}<button class:heard={M?.tapes[n]} onclick={() => { on = n; scrollTo(0, 0); }} aria-label={t('Night {n} of 30', { n: n + 1 })}>{n + 1}</button>{/each}</div></details>
      {/if}
    {/if}
    <h2>{t('When you are locked up or have no phone')}</h2>
    <p class="lead">{t('Print the thirty nights with lines to write on, and mail them in or out. Ask the facility first what it allows, also before anyone records a call.')}</p>
    <Paper soft name="Thirty nights" label={t('Print the thirty nights')} blocks={sheet} />
    <h2>{t('From another phone')}</h2>
    <PackIn {s} done={() => scrollTo(0, 0)} />
    <p class="note">{t('The recordings stay on your family’s phones. They are not in your backup, so keep the file you send.')}</p>
  {/if}
{/if}

<style>
  .count { margin: 0; color: var(--muted); font-variant-numeric: tabular-nums; }
  blockquote { margin: 0 0 var(--space-3); font: 1.3rem/1.45 var(--reading-font); } cite { font-style: normal; color: var(--accent); }
  .say { font-size: 1.25rem; }
  .low { top: auto; bottom: 10px; } .low :global(.rec) { margin: 0; }
  .top { margin-top: 10px; }
  .tonight { position: relative; display: grid; align-items: end; width: 100%; min-height: min(92vw, 440px); padding: 24px; border: 0; border-radius: 26px; overflow: hidden; background: #0b0908; color: #fff7e6; text-align: start; cursor: pointer; isolation: isolate; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .tonight:active { transform: scale(0.98); }
  .tonight img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; }
  .tonight::after { content: ''; position: absolute; inset: 0; z-index: -1; background: linear-gradient(to top, rgb(11 9 8 / 0.95) 12%, rgb(11 9 8 / 0.1) 70%); }
  .tonight span { display: grid; gap: 6px; } .tonight strong { font: 600 clamp(1.9rem, 8vw, 2.8rem)/1.08 var(--reading-font); text-wrap: balance; } .tonight small { color: #e8d9ba; font-size: 1.05rem; }
  .dots { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin: var(--space-4) 0; }
  .dots button { min-height: 48px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: 600 1rem var(--ui-font); cursor: pointer; }
  .dots button:disabled { opacity: 0.4; cursor: default; } .dots .heard { background: color-mix(in srgb, var(--accent) 20%, var(--surface)); border-color: var(--accent); }
  .less { min-height: 44px; border: 0; padding: 0; background: none; color: var(--muted); font: 0.95rem var(--ui-font); text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
  details { margin: var(--space-3) 0; } summary { min-height: 44px; display: flex; align-items: center; color: var(--accent); font-weight: 600; cursor: pointer; }
</style>
