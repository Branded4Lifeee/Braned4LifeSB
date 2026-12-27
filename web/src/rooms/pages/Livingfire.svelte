<script lang="ts">
  // One fire for everyone. A chapter read is a log, and the server only counts.
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import Embers from '../parts/Embers.svelte';
  import Ref from '../parts/Ref.svelte';
  const s = keep<{ had: number; mine: number }>('livingfire', { had: -1, mine: 0 });
  let f = $state<{ hours: number[]; all: number; since: number } | null>(null), read = $state(0), bad = $state(false), busy = $state(false), laid = $state(0);
  const ask = async (add = 0) => { const r = await host.api('POST', '/sheets/fire', { add }).catch(() => null); if (r?.status === 200) { f = r.data; bad = false; return true; } bad = true; return false; };
  void ask();
  void host.chapters().then((n) => { read = n; });
  // The first time, what was read before counts as one log. Clearing the plan lowers the count, and then it starts there.
  const logs = $derived(s.had < 0 ? Math.min(1, read) : Math.min(20, Math.max(0, read - s.had)));
  async function lay() { busy = true; const n = logs; if (await ask(n)) { s.had = read; s.mine += n; laid = n; navigator.vibrate?.([30, 60, 90]); } busy = false; }
  const day = $derived((f?.hours ?? []).reduce((a, b) => a + b, 0));
  // The last six hours make the flames; it never falls below embers.
  const heat = $derived(Math.min(1, Math.log2(1 + (f?.hours ?? []).slice(-6).reduce((a, b, i) => a + b * (i + 1) / 6, 0)) / 7));
  const days = $derived(f ? Math.max(1, Math.ceil((Date.now() - f.since) / 864e5)) : 0);
  const top = $derived(Math.max(1, ...(f?.hours ?? [])));
</script>

<div class="pit"><Embers calm={host.calm} high={0.2 + heat * 0.5} base={0.86} /><div class="say">{#if f}<b>{day}</b><span>{day === 1 ? t('log in the last day') : t('logs in the last day')}</span>{:else}<span>{bad ? t('The fire cannot be seen without a connection.') : t('Walking up to it…')}</span>{/if}</div></div>
{#if laid}<p class="lead good" role="status">{laid === 1 ? t('Your log is on. Someone you will never meet is warm by it.') : t('Your {n} logs are on. Someone you will never meet is warm by them.', { n: laid })}</p>
{:else if logs}<button class="btn wide" disabled={busy || !f} onclick={lay}>{logs === 1 ? t('Lay on the chapter you read') : t('Lay on the {n} chapters you read', { n: logs })}</button>
{:else}<p class="lead">{t('You have nothing to lay on yet. Read one chapter, mark it as read, and come back with it.')}</p><button class="btn wide" onclick={() => host.visit('read')}>{t('Read a chapter')}</button>{/if}
{#if f}
  <h2>{t('The last 24 hours')}</h2>
  <div class="hours" role="img" aria-label={t('{n} logs in the last day', { n: day })}>{#each f.hours as h, i (i)}<i style="height:{h ? 12 + (h / top) * 88 : 4}%" class:none={!h}></i>{/each}</div>
  <p class="note">{days === 1 ? t('{n} logs in all. It was lit today.', { n: f.all }) : t('{n} logs in all. It has burned for {d} days.', { n: f.all, d: days })}{#if s.mine}{' '}{t('{n} of them are yours.', { n: s.mine })}{/if}</p>
{/if}
<Ref at="LEV 6:13" />
<p class="note">{t('Only the number of chapters is sent. Not which ones, and not who you are.')}</p>

<style>
  .pit { position: relative; height: min(70vh, 540px); margin: 0 calc(-1 * var(--space-5)) 18px; overflow: hidden; background: #070504; } .pit :global(canvas) { position: absolute; inset: 0; width: 100%; height: 100%; } .say { position: absolute; inset: 22px 20px auto; display: grid; justify-items: center; color: #ffe2ae; text-align: center; font-size: 1.15rem; } .say b { font: 600 clamp(3.4rem, 18vw, 6rem)/1 var(--reading-font); font-variant-numeric: tabular-nums; } .good { color: var(--accent); }
  .hours { display: flex; align-items: flex-end; gap: 3px; height: 110px; } .hours i { flex: 1; min-height: 3px; border-radius: 4px 4px 2px 2px; background: linear-gradient(#ffc45c, #c2481a); } .hours .none { background: var(--line); } @media (min-width: 720px) { .pit { margin-inline: 0; border-radius: 26px; } }
</style>
