<script lang="ts">
  // A leader writes the questions. It is played from one phone with teams, or
  // sent as a link that everyone plays on their own.
  import { host, named, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import { passage, refFrom } from '../passage';
  import { parts, plain, sheetPage } from '../sheets.svelte';
  import Ending from '../parts/Ending.svelte';
  import Mine from '../parts/Mine.svelte';
  import Paper from '../parts/Paper.svelte';
  import Sent from '../parts/Sent.svelte';
  import type { Block } from '../print/plain';
  const x = sheetPage('quiz', 'parish/quizmaker');
  interface Q { q: string; right: string; wrong: string[]; ref: string }
  const d = keep<{ title: string; list: Q[] }>('quizdraft', { title: '', list: [] });
  const none = (): Q => ({ q: '', right: '', wrong: ['', '', ''], ref: '' });
  let one = $state(none()), at = $state(-1), fix = $state(false);
  const packed = (y: Q) => [y.q.slice(0, 110), y.right, ...y.wrong, refFrom(y.ref)].map((z) => plain(z)).join('|');
  const s = $derived(x.p.sheet);
  const asks = $derived(((s?.about.asks as string[] | undefined) ?? []).map((l) => { const y = parts(l); return { q: y[0], right: y[1], wrong: y.slice(2, 5).filter(Boolean), ref: y[5] ?? '' }; }));
  const add = (e: Event) => { e.preventDefault(); if (at >= 0) d.list = d.list.map((y, i) => (i === at ? { ...one } : y)); else d.list = [...d.list, { ...one }]; one = none(); at = -1; };
  const save = () => { const about = { asks: d.list.map(packed) }; if (fix) void x.act(async () => { await x.box.change(x.p.id, d.title, about); fix = false; d.title = ''; d.list = []; }); else void x.make(d.title, about).then(() => { if (x.p.id) { d.title = ''; d.list = []; } }); };
  const edit = () => { d.title = s!.title; d.list = asks.map((y) => ({ ...y, wrong: [0, 1, 2].map((i) => y.wrong[i] ?? '') })); fix = true; };
  // Playing.
  let play = $state<'' | 'alone' | 'teams'>(''), n = $state(0), picked = $state(''), right = $state(0), over = $state(false), teams = $state([{ name: '', n: 0 }, { name: '', n: 0 }]), turn = $state(0);
  const now = $derived(asks[n]);
  let picks = $state<string[]>([]);
  const mix = () => { if (now) picks = [now.right, ...now.wrong].map((y) => ({ y, r: Math.random() })).sort((a, b) => a.r - b.r).map((z) => z.y); };
  function begin(how: 'alone' | 'teams') { play = how; n = right = turn = 0; picked = ''; over = false; teams.forEach((y, i) => { y.n = 0; y.name ||= t('Team {n}', { n: i + 1 }); }); mix(); host.awake(true); }
  function answer(y: string) { if (picked) return; picked = y; if (y === now.right) { right++; if (play === 'teams') teams[turn].n++; } }
  function next() { if (n + 1 < asks.length) { n++; picked = ''; turn = (turn + 1) % teams.length; mix(); } else over = true; }
  const shut = () => { play = ''; host.awake(false); };
  const write = () => x.act(async () => { await x.box.sign(x.p.id, s!.title, { name: x.who.name, score: `${right}/${asks.length}` }); shut(); });
  const board = $derived([...(s?.lines ?? [])].sort((a, b) => parseInt(String(b.score)) - parseInt(String(a.score))));
  const best = $derived(Math.max(...teams.map((y) => y.n)));
  const print = (): Block[] => [{ k: 'h', t: s!.title, size: 26 }, ...asks.flatMap((y, i): Block[] => [{ k: 'p', t: `${i + 1}. ${y.q}`, size: 13, f: 'bold', gap: 2 }, { k: 'p', t: [y.right, ...y.wrong].sort((a, b) => a.localeCompare(b)).map((z, k) => `${'ABCD'[k]}  ${z}`).join('     '), size: 12 }]), { k: 'page' }, { k: 'h', t: t('Answers'), size: 20 }, ...asks.map((y, i): Block => ({ k: 'p', t: `${i + 1}. ${y.right}${y.ref ? ` (${named(y.ref)})` : ''}`, size: 12 }))];
</script>

{#snippet writer()}
  <label>{t('Name of the quiz')}<input type="text" bind:value={d.title} maxlength="70" /></label>
  {#each d.list as y, i (i)}<div class="card asked"><strong>{i + 1}. {y.q}</strong><span>{y.right}</span><div class="line"><button class="btn soft" onclick={() => { at = i; one = { ...y, wrong: [...y.wrong] }; }}>{t('Change')}</button><button class="btn soft" onclick={() => { d.list = d.list.filter((_, z) => z !== i); at = -1; }}>{t('Take it out')}</button></div></div>{/each}
  <form class="card" onsubmit={add}><h3>{at >= 0 ? t('Question {n}', { n: at + 1 }) : t('Question {n}', { n: d.list.length + 1 })}</h3>
    <label>{t('Question')}<input type="text" bind:value={one.q} maxlength="110" required /></label><label>{t('Right answer')}<input type="text" bind:value={one.right} maxlength="40" required /></label>
    {#each [0, 1, 2] as i (i)}<label>{t('Wrong answer {n}', { n: i + 1 })}<input type="text" bind:value={one.wrong[i]} maxlength="40" required={!i} /></label>{/each}
    <label>{t('Where it stands')}<input type="text" bind:value={one.ref} maxlength="40" placeholder="Luke 15:4" /></label>{#if one.ref && !refFrom(one.ref)}<p class="note">{t('That place was not found. Write it like Luke 15:4.')}</p>{/if}
    <button class="btn" disabled={!one.q.trim() || !one.right.trim() || !one.wrong[0].trim() || (!!one.ref && !refFrom(one.ref)) || (at < 0 && d.list.length >= 40)}>{at >= 0 ? t('Keep the change') : t('Add this question')}</button></form>
  <button class="btn wide gap" disabled={x.p.busy || !d.title.trim() || !d.list.length} onclick={save}>{fix ? t('Save it') : t('Make the quiz')}</button>
{/snippet}

{#if x.p.bad}<p class="warn" role="alert">{x.p.bad}</p>{/if}
{#if x.p.id && s && fix}{@render writer()}<button class="btn soft wide gap" onclick={() => { fix = false; d.title = ''; d.list = []; }}>{t('Leave it as it was')}</button>
{:else if x.p.id && s}
  <h2 class="name">{s.title}</h2>
  <button class="btn wide" onclick={() => begin('alone')}>{t('Play it')}</button>
  <div class="card gap"><h3>{t('Teams, from this phone')}</h3>{#each teams as y, i (i)}<label>{t('Team {n}', { n: i + 1 })}<input type="text" bind:value={y.name} maxlength="24" /></label>{/each}<div class="line"><button class="btn" onclick={() => begin('teams')}>{t('Play with teams')}</button>{#if teams.length < 4}<button class="btn soft" onclick={() => (teams = [...teams, { name: '', n: 0 }])}>{t('One more team')}</button>{:else}<button class="btn soft" onclick={() => (teams = teams.slice(0, 2))}>{t('Only two teams')}</button>{/if}</div></div>
  {#if board.length}<h2>{t('Who played it')}</h2><ol class="board">{#each board.slice(0, 30) as l (l.n)}<li class:me={l.me}><span>{l.name}</span><b>{l.score}</b></li>{/each}</ol>{/if}
  <Sent {x} words={t('{name}: how many do you get?', { name: s.title })} />
  <div class="gap"><Paper soft name={s.title} label={t('Print it with the answers')} blocks={print} /></div>
  {#if s.mine}<button class="btn soft wide gap" onclick={edit}>{t('Change the questions')}</button>{/if}
  <Ending sheet={s} end={x.end} back={x.back} note="" />
{:else if !x.p.id}
  <div class="hero"><img src={host.art(37, true)} alt="" /><h2>{t('Your questions, your people')}</h2><p>{t('Write a quiz for Sunday school, youth night or a long table. Play it from one phone or send it.')}</p></div>
  {@render writer()}
  <Mine list={x.box.mine} pick={(k) => (x.p.id = k)} />
{/if}

{#if play && now}
  <div class="full game" role="dialog" aria-modal="true" aria-label={s?.title}><button class="shut" aria-label={t('Close')} onclick={shut}>✕</button>
    {#if over}<div class="mid">{#if play === 'teams'}<h2 class="big">{teams.filter((y) => y.n === best).length > 1 ? t('A tie') : t('{name} wins', { name: teams.find((y) => y.n === best)!.name })}</h2>{#each teams as y (y)}<p class="big">{y.name} <b>{y.n}</b></p>{/each}<button class="btn wide" onclick={shut}>{t('Done')}</button>
      {:else}<h2 class="big">{t('{n} of {all}', { n: right, all: asks.length })}</h2><p>{right === asks.length ? t('Every one. Write some for us.') : t('Now you know where to read.')}</p><label>{t('Your name')}<input type="text" bind:value={x.who.name} maxlength="40" /></label><button class="btn wide" disabled={!x.who.name.trim() || x.p.busy} onclick={write}>{t('Put me on the list')}</button><button class="btn soft wide gap" onclick={shut}>{t('Leave it off')}</button>{/if}</div>
    {:else}<span class="head">{play === 'teams' ? teams[turn].name : ''} {n + 1} / {asks.length}</span>
      <div class="mid"><h2 class="big">{now.q}</h2><div class="picks">{#each picks as y (y)}<button class:right={picked && y === now.right} class:wrong={picked === y && y !== now.right} disabled={!!picked} onclick={() => answer(y)}>{y}</button>{/each}</div>
        <div aria-live="polite">{#if picked}<p class="told"><b>{picked === now.right ? t('Yes') : t('No. It is {answer}.', { answer: now.right })}</b></p>{#if now.ref}{#await passage(now.ref, 4) then v}<p lang={tongue()}>{v} <small>{named(now.ref)}</small></p>{/await}{/if}<button class="btn wide" onclick={next}>{n + 1 < asks.length ? t('Next') : t('See how it went')}</button>{/if}</div></div>{/if}</div>
{/if}

<style>
  .name { border: 0; padding: 0; margin: 0 0 12px; font-size: clamp(2.2rem, 10vw, 3.4rem); } .gap { margin-top: 12px; } .asked { display: grid; gap: 4px; margin: 8px 0; } .asked span { color: var(--accent); } form.card { display: grid; margin-top: 14px; }
  .board { list-style: none; padding: 0; } .board li { display: flex; justify-content: space-between; padding: 12px 4px; border-top: 1px solid var(--line); font-size: 1.1rem; } .board .me { color: var(--accent); font-weight: 600; }
  .game { padding: max(26px, env(safe-area-inset-top)) 22px max(24px, env(safe-area-inset-bottom)); grid-template-rows: auto 1fr; } .head { color: #e2b35c; font-weight: 600; } .mid { align-self: center; width: min(100%, 760px); justify-self: center; } .mid h2 { margin: 0 0 22px; border: 0; padding: 0; color: #f6ecd8; font-size: clamp(1.7rem, 7vw, 3.2rem); line-height: 1.15; text-wrap: balance; } .picks { display: grid; gap: 10px; } .picks button { min-height: 60px; padding: 10px 18px; border: 1.5px solid #5b4f3c; border-radius: 16px; background: #17130d; color: #f6ecd8; font: 600 1.15rem var(--ui-font); text-align: start; cursor: pointer; } .picks .right { background: #e2b35c; color: #17110a; border-color: #e2b35c; } .picks .wrong { border-color: #c9603f; color: #ff9a76; } .told { font-size: 1.25rem; } .big { display: flex; justify-content: space-between; font: 600 1.6rem var(--reading-font); } small { color: #c9b88f; }
</style>
