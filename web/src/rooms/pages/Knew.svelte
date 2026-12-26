<script lang="ts">
  // One person in the middle, everyone they dealt with around them. Tap to move.
  import { host, t, tongue } from '../host';
  import data from '../content/web.json';
  const web = data.web as unknown as [string, string, string][];
  const near = new Map<string, { who: string; say: string }[]>();
  const tie = (a: string, who: string, say: string) => { const l = near.get(a) ?? []; if (!l.some((x) => x.who === who)) l.push({ who, say }); near.set(a, l); };
  for (const [a, how, b] of web) { tie(a, b, `${a} ${how} ${b}`); tie(b, a, `${a} ${how} ${b}`); }
  const names = [...near.keys()].sort();
  let me = $state('David');
  let from = $state('Ruth');
  let to = $state('Paul');
  let asked = $state(false);
  let typed = $state('');
  const all = $derived(near.get(me) ?? []);
  const ring = $derived(all.slice(0, 12).map((x, i, l) => { const a = (i / l.length) * Math.PI * 2 - Math.PI / 2; const r = l.length > 7 && i % 2 ? 25 : 40; return { ...x, x: Math.max(16, Math.min(84, 50 + r * Math.cos(a))), y: 50 + r * 1.08 * Math.sin(a) }; }));
  const path = $derived.by(() => {
    const was = new Map<string, string | null>([[from, null]]);
    const line = [from];
    for (const n of line) { if (n === to) break; for (const x of near.get(n) ?? []) if (!was.has(x.who)) { was.set(x.who, n); line.push(x.who); } }
    if (!was.has(to)) return null;
    const out: string[] = [];
    for (let n: string | null = to; n; n = was.get(n) ?? null) out.unshift(n);
    return out;
  });
  const found = $derived(typed.trim() ? names.filter((n) => n.toLowerCase().includes(typed.trim().toLowerCase())).slice(0, 12) : []);
  const go = (n: string) => { me = n; typed = ''; };
</script>

<input type="search" bind:value={typed} placeholder={t('Find a person')} aria-label={t('Find a person')} />
{#if found.length}<div class="chips">{#each found as n}<button onclick={() => go(n)}>{n}</button>{/each}</div>{/if}
<div class="web" class:calm={host.calm} lang={tongue()}>
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{#each ring as x (me + x.who)}<line x1="50" y1="50" x2={x.x} y2={x.y} />{/each}</svg>
  {#each ring as x, i (me + x.who)}<button style="left:{x.x}%;top:{x.y}%;--n:{i}" onclick={() => go(x.who)}>{x.who}</button>{/each}
  {#key me}<strong>{me}</strong>{/key}
</div>
<h2>{t('What ties them')}</h2>
<div class="cards" lang={tongue()}>{#each all as x}<button class="card" onclick={() => { go(x.who); scrollTo(0, 0); }}><p>{x.say}</p></button>{/each}</div>
<h2>{t('How far apart are they?')}</h2>
<div class="line even"><select bind:value={from} onchange={() => (asked = true)} aria-label={t('First person')}>{#each names as n}<option>{n}</option>{/each}</select><select bind:value={to} onchange={() => (asked = true)} aria-label={t('Second person')}>{#each names as n}<option>{n}</option>{/each}</select></div>
{#if !asked}<button class="btn wide" onclick={() => (asked = true)}>{t('Find the way')}</button>
{:else if path}
  <p class="lead">{path.length === 2 ? t('They knew each other.') : path.length < 2 ? '' : t('{n} steps apart', { n: path.length - 1 })}</p>
  <ol lang={tongue()}>{#each path.slice(1) as n, i}<li>{near.get(path[i])!.find((x) => x.who === n)!.say}</li>{/each}</ol>
{:else}<p class="lead">{t('No road between them in this web.')}</p>{/if}

<style>
  .web { position: relative; overflow: clip; aspect-ratio: 0.92; margin: 14px calc(-1 * var(--space-5)) 0; background: radial-gradient(circle, color-mix(in srgb, var(--glow) 22%, transparent), transparent 62%); }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  line { stroke: var(--accent); stroke-opacity: 0.5; stroke-width: 1.4; vector-effect: non-scaling-stroke; }
  .web button, .web strong { position: absolute; transform: translate(-50%, -50%); }
  .web button { min-height: 44px; padding: 0 13px; border-radius: 99px; border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line)); background: var(--raised); color: var(--text); font: 600 0.9rem var(--ui-font); white-space: nowrap; cursor: pointer; animation: out 560ms var(--ease-out) both; animation-delay: calc(var(--n) * 25ms); }
  .calm button { animation: none; }
  @keyframes out { from { left: 50%; top: 50%; opacity: 0; } }
  .web strong { left: 50%; top: 50%; display: grid; place-items: center; min-width: 104px; height: 104px; padding: 0 12px; border-radius: 50%; background: var(--accent); color: var(--base); font-family: var(--reading-font); font-size: 1.3rem; text-align: center; box-shadow: 0 0 60px color-mix(in srgb, var(--glow) 60%, transparent); }
  ol { font-family: var(--reading-font); font-size: 1.12rem; line-height: 1.7; }
</style>
