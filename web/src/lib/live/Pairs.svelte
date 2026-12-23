<script lang="ts">
  // Prayer pairs: this week's partner, their request, and on Friday what changed.
  import { onMount } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { COLOURS } from '../user/account.svelte';
  import { directTo } from '../messages.svelte';
  import { keepAnswered } from '../prayers';
  import { appKnows, inApp, tellApp } from './api';
  import { pairs, prayedToday, type Pair, type Pairs } from './circle';

  let { openMessages }: { openMessages: (id: string) => void } = $props();
  let page = $state<Pairs | null>(null);
  let problem = $state('');
  let busy = $state(false);
  let drafts: Record<string, string> = $state({});
  let changing: Record<string, string> = $state({});
  let kept: Record<string, boolean> = $state({});
  const initial = (n: string) => [...n.trim()][0]?.toUpperCase() ?? '?';

  async function act(run: () => Promise<Pairs>) {
    busy = true;
    problem = '';
    try {
      page = await run();
    } catch (e) {
      problem = t((e as Error).message);
    }
    busy = false;
  }
  onMount(() => {
    void act(() => pairs());
    const timer = setInterval(() => document.hidden || busy || void pairs().then((p) => (page = p), () => {}), 30_000);
    return () => clearInterval(timer);
  });
  async function write(user: string, call: boolean) {
    try {
      const { convo } = await directTo(user);
      openMessages(call && appKnows ? `${convo.id}?call=voice` : convo.id);
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
  async function answered(p: Pair) {
    if (inApp) tellApp('answered', { text: p.mine.request, note: p.mine.changed });
    else await keepAnswered(p.mine.request, p.mine.changed);
    kept[p.id] = true;
  }
</script>

<header class="hero"><h1>{t('Prayer pairs')}</h1><p>{t('Each Monday your group is shuffled into pairs. Pray for one person all week, and close it together on Friday.')}</p></header>
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

{#if page}
  {#each page.pairs as p (p.id)}
    {@const names = p.with.map((w) => w.name).join(' & ')}
    <section class="card pair">
      <p class="ref">{p.title}</p>
      {#each p.with as w (w.id)}
        <div class="who"><span class="face" style="--c: {COLOURS[w.colour] ?? 'var(--accent)'}" aria-hidden="true">{initial(w.name)}</span><h3>{w.name}</h3></div>
        {#if w.request}<p class="words">{w.request}</p>{:else}<p class="quiet">{t('{name} has not said what to pray for yet. Pray for them anyway, or ask.', { name: w.name })}</p>{/if}
        {#if w.changed}<p class="ref">{t('What changed')}</p><p>{w.changed}</p>{/if}
        <div class="line acts"><button class="ghost small" onclick={() => write(w.id, true)}>{t('Call')}</button><button class="ghost small" onclick={() => write(w.id, false)}>{t('Write to them')}</button></div>
      {/each}
      {#if prayedToday(p.mine.prayed)}<p class="ok">{t('You prayed today. They were told.')}</p>
      {:else}<button class="go big" disabled={busy} onclick={() => { navigator.vibrate?.(20); void act(() => pairs('POST', `/${p.id}/prayed`)); }}>{t('I prayed for {name}', { name: names })}</button>{/if}

      <hr />
      <form onsubmit={(e) => { e.preventDefault(); void act(() => pairs('PUT', `/${p.id}`, { request: drafts[p.id] ?? p.mine.request })); }}>
        <label class="field">{t('What should {name} pray for?', { name: names })}<textarea maxlength="500" value={drafts[p.id] ?? p.mine.request} oninput={(e) => (drafts[p.id] = e.currentTarget.value)}></textarea></label>
        {#if (drafts[p.id] ?? p.mine.request) !== p.mine.request}<button class="go small" disabled={busy}>{t('Tell them')}</button>{:else if p.mine.request}<p class="ok">{t('They can see this.')}</p>{/if}
      </form>
      {#if page.closing || p.mine.changed}
        <form onsubmit={(e) => { e.preventDefault(); void act(() => pairs('PUT', `/${p.id}`, { changed: changing[p.id] ?? p.mine.changed })); }}>
          <label class="field">{t('The week is closing. What changed?')}<textarea maxlength="500" value={changing[p.id] ?? p.mine.changed} oninput={(e) => (changing[p.id] = e.currentTarget.value)}></textarea></label>
          {#if (changing[p.id] ?? p.mine.changed) !== p.mine.changed}<button class="go small" disabled={busy}>{t('Tell them')}</button>{/if}
        </form>
        {#if p.mine.changed && p.mine.request}
          {#if kept[p.id]}<p class="ok">{t('Kept with your answered prayers.')}</p>{:else if appKnows}<button class="ghost small" onclick={() => answered(p)}>{t('Move it to answered prayers')}</button>{/if}
        {/if}
      {/if}
    </section>
  {:else}
    {#if page.groups.some((g) => g.in)}<p class="card">{t('You are in. Your first partner comes on Monday.')}</p>{/if}
  {/each}

  <h2>{t('Your groups')}</h2>
  {#each page.groups as g (g.convo)}
    <section class="card">
      <h3>{g.title}</h3>
      {#if g.on}
        <label class="switch"><span>{t('Pair me up each week')}<small>{g.count === 1 ? t('1 person is in') : t('{n} people are in', { n: g.count })}</small></span><input type="checkbox" checked={g.in} disabled={busy} onchange={(e) => act(() => pairs('PUT', `/g/${g.convo}/me`, { in: e.currentTarget.checked }))} /></label>
      {/if}
      {#if g.owner}
        <label class="switch"><span>{t('Prayer pairs in this group')}<small>{t('Each member chooses to join')}</small></span><input type="checkbox" checked={g.on} disabled={busy} onchange={(e) => { const el = e.currentTarget; const on = el.checked; if (!on && !confirm(t('Turn prayer pairs off? This week’s pairs and requests are deleted.'))) { el.checked = true; return; } void act(() => pairs('PUT', `/g/${g.convo}`, { on })); }} /></label>
        {#if g.on && g.count > 1 && !page.pairs.some((p) => p.convo === g.convo)}<p><button class="ghost small" disabled={busy} onclick={() => act(() => pairs('POST', `/g/${g.convo}/now`))}>{t('Pair us now, not on Monday')}</button></p>{/if}
      {/if}
    </section>
  {:else}<p class="quiet">{t('None of your groups has prayer pairs yet. The group’s owner can turn them on here, or in the group’s details.')}</p>{/each}
{:else if !problem}<p class="quiet">{t('Loading…')}</p>{/if}

<style>
  .pair { border-color: color-mix(in srgb, var(--accent) 45%, var(--line)); background: radial-gradient(90% 60% at 100% 0%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 70%), var(--surface); }
  .who { display: flex; align-items: center; gap: 12px; margin: 6px 0 12px; }
  .who h3 { margin: 0; font-size: 1.7rem; }
  .face { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; background: var(--c); color: #000; font-weight: 800; font-size: 1.3rem; }
  .acts { margin-bottom: 14px; }
  .big { width: 100%; min-height: 58px; }
  hr { margin: 20px 0; border: 0; border-top: 1px solid var(--line); }
</style>
