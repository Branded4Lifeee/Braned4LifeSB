<script lang="ts">
  // Pray with me now: one button rings the few people you trust, and the first
  // to answer prays with you. The crisis line stays above it.
  import { onMount } from 'svelte';
  import { t } from '../i18n/index.svelte';
  import { at } from '../base';
  import type { Book } from '../data';
  import { settings } from '../settings.svelte';
  import { COLOURS } from '../user/account.svelte';
  import HelpFirst from '../moments/HelpFirst.svelte';
  import Call from '../Call.svelte';
  import { appKnows, ask, inApp, tellApp } from './api';
  import { push, startPush, canPush } from './notify.svelte';
  import { circle, CIRCLE_PSALMS, RING_SECONDS, type Circle, type Friend } from './circle';

  let { id, books, open, openMessages }: { id: string | null; books: Book[]; open: (key: string) => void; openMessages: (id: string) => void } = $props();

  let page = $state<Circle | null>(null);
  let problem = $state('');
  let busy = $state(false);
  let ringing = $state(false);
  let nobody = $state(false);
  let words = $state(t('Please pray for me tonight. I tried to reach you.'));
  let sentTo = $state(0);
  let choosing = $state(false);
  let testing = $state(false);
  let heard = $state(false);
  let country: string | null = $state(null);

  /** The psalm the reader is on, or the one named in the address. */
  const from = Number(id);
  const psalms = books.find((b) => b.code === 'PSA')?.id;
  let psalm = $state(from >= 1 && from <= 150 ? from : !inApp && settings.place.book === psalms ? settings.place.chapter : 23);

  const inIt = $derived(page?.people.filter((p) => p.state === 'in') ?? []);
  const initial = (n: string) => [...n.trim()][0]?.toUpperCase() ?? '?';

  async function act(run: () => Promise<Circle>) {
    busy = true;
    problem = '';
    try {
      page = await run();
      if (!page.choices.length || page.people.length >= 5) choosing = false;
    } catch (e) {
      problem = t((e as Error).message);
    }
    busy = false;
  }

  onMount(() => {
    try {
      heard = localStorage.getItem('b4l.ringHeard') === '1';
      country = JSON.parse(localStorage.getItem('b4l.region') ?? 'null')?.country ?? null;
      if (id === 'heard') {
        heard = true;
        localStorage.setItem('b4l.ringHeard', '1');
        void ask('DELETE', 'circle/test').catch(() => {});
      }
    } catch {
      /* No storage. */
    }
    void act(() => circle());
    // The app rings with its own call screen and says how it went; and whether this phone rings.
    push.on = push.on || !!(window as { b4lPush?: boolean }).b4lPush;
    const prayed = (e: Event) => over((e as CustomEvent<{ answered: boolean }>).detail.answered);
    const pushed = (e: Event) => {
      push.on = (e as CustomEvent<{ on: boolean }>).detail.on;
      void act(() => circle());
    };
    addEventListener('b4lprayed', prayed);
    addEventListener('b4lpush', pushed);
    const timer = setInterval(() => document.hidden || ringing || busy || void circle().then((p) => (page = p), () => {}), 20_000);
    return () => {
      removeEventListener('b4lprayed', prayed);
      removeEventListener('b4lpush', pushed);
      clearInterval(timer);
    };
  });

  function ring() {
    if (!page?.convo) return;
    nobody = false;
    sentTo = 0;
    if (inApp) tellApp('pray', { convo: page.convo, psalm, title: t('Your prayer circle') });
    else ringing = true;
  }
  function over(answered: boolean) {
    ringing = false;
    nobody = !answered;
  }
  async function request() {
    busy = true;
    problem = '';
    try {
      sentTo = (await ask<{ sent: number }>('POST', 'circle/request', { text: words })).sent;
    } catch (e) {
      problem = t((e as Error).message);
    }
    busy = false;
  }
  async function turnOn() {
    problem = '';
    if (inApp) return tellApp('notify');
    try {
      await startPush();
      page = await circle();
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
  async function test() {
    problem = '';
    try {
      await ask('POST', 'circle/test', {});
      testing = true;
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
</script>

{#snippet face(p: Friend)}<span class="face" style="--c: {COLOURS[p.colour] ?? 'var(--accent)'}" aria-hidden="true">{initial(p.name)}</span>{/snippet}

<div class="first"><HelpFirst {country} /></div>

<header class="hero pray">
  <h1>{t('Pray with me now')}</h1>
  <p>{t('One button rings the people you trust. The first to answer prays with you.')}</p>
  {#if page}
    <div class="lights" role="img" aria-label={t('{n} of 5 people in your circle', { n: inIt.length })}>
      {#each { length: 5 } as _, i (i)}{@const p = inIt[i]}<i class:lit={p} style="--c: {p ? (COLOURS[p.colour] ?? 'var(--accent)') : 'transparent'}; --i: {i}">{p ? initial(p.name) : ''}</i>{/each}
    </div>
    {#if inIt.length}
      {#if appKnows}
      <label class="field with">{t('Pray it with a psalm')}<select bind:value={psalm}>{#each CIRCLE_PSALMS.includes(psalm) ? CIRCLE_PSALMS : [psalm, ...CIRCLE_PSALMS] as n (n)}<option value={n}>{t('Psalm {n}', { n })}</option>{/each}</select></label>
      <button class="go ring" onclick={ring}>{t('Ring my circle')}</button>
      {:else}<p role="status">{t('Update the app to ring your circle from here.')}</p>{/if}
    {:else}
      <p>{page.people.length ? t('You can ring them as soon as one says yes.') : t('Choose up to five people first. Each one has to say yes.')}</p>
      {#if !page.people.length && page.choices.length}<button class="go" onclick={() => (choosing = true)}>{t('Choose my people')}</button>{/if}
    {/if}
  {/if}
</header>
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

{#if nobody}
  <section class="card" aria-live="polite">
    <h3>{t('No one could answer just now')}</h3>
    {#if sentTo}<p class="ok">{sentTo === 1 ? t('Your request reached 1 person. They will see it when they wake.') : t('Your request reached {n} people. They will see it when they wake.', { n: sentTo })}</p>
    {:else}
      <p>{t('You are not alone in this. Leave them a prayer request, and let a psalm keep you company.')}</p>
      <label class="field">{t('What should they pray for?')}<textarea bind:value={words} maxlength="1000"></textarea></label>
    {/if}
    <div class="line">
      {#if !sentTo}<button class="go small" disabled={busy || !words.trim()} onclick={request}>{t('Send it to my circle')}</button>{/if}
      <a class="ghost small" href={at('now/night')}>{t('Open the 3 a.m. page')}</a>
      <button class="ghost small" onclick={ring}>{t('Ring again')}</button>
    </div>
  </section>
{/if}

{#if page}
  {#each page.asking as p (p.id)}
    <section class="card ask">
      {@render face(p)}
      <div>
        <h3>{t('{name} asks you to be in their prayer circle', { name: p.name })}</h3>
        <p>{t('When they need prayer, your phone rings like a call, day or night. Answer only when you can. You can leave at any time.')}</p>
        <div class="line"><button class="go small" disabled={busy} onclick={() => act(() => circle('POST', `/${p.id}/yes`))}>{t('Yes, ring me')}</button><button class="ghost small" disabled={busy} onclick={() => act(() => circle('DELETE', `/${p.id}/yes`))}>{t('No thanks')}</button></div>
      </div>
    </section>
  {/each}

  {#if inApp || canPush()}
    {#if (page.people.length || page.of.length) && (!page.rings || !heard)}
      <section class="card">
        <h3>{t('Make sure this phone rings')}</h3>
        {#if !page.rings || (inApp && !push.on)}
          <p>{t('Calls reach you only with notifications on.')}</p>
          <button class="go small" onclick={turnOn}>{t('Turn on notifications')}</button>
        {:else}
          <p>{testing ? t('It should be ringing now. Tap Answer when it does. If nothing comes, check that notifications are allowed for this app in the phone’s settings.') : t('Try it once, so you know how it sounds.')}</p>
          <div class="line"><button class="go small" onclick={test}>{testing ? t('Ring again') : t('Test the ring')}</button></div>
        {/if}
      </section>
    {:else if id === 'heard'}<p class="ok" role="status">{t('It works. This phone will ring when someone needs you.')}</p>{/if}
  {/if}

  {#if page.people.length}
    <h2>{t('My circle')}</h2>
    <ul class="plain">
      {#each page.people as p (p.id)}
        <li class="person">{@render face(p)}<span><strong>{p.name}</strong><small>{p.state === 'asked' ? t('Asked, waiting for a yes') : p.rings ? t('Their phone can ring') : t('Has notifications off, so their phone will not ring')}</small></span><button class="link" disabled={busy} onclick={() => confirm(t('Take {name} out of your circle?', { name: p.name })) && act(() => circle('DELETE', `/${p.id}`))}>{t('Remove')}</button></li>
      {/each}
    </ul>
  {/if}
  {#if page.people.length < 5}
    {#if choosing}
      <h2>{t('Who do you trust to pray with you?')}</h2>
      <ul class="plain">{#each page.choices as p (p.id)}<li class="person">{@render face(p)}<span><strong>{p.name}</strong></span><button class="go small" disabled={busy} onclick={() => act(() => circle('PUT', `/${p.id}`))}>{t('Ask them')}</button></li>{/each}</ul>
      <p class="quiet">{t('Only people you already write with in private are here.')}</p>
    {:else if page.choices.length}{#if page.people.length}<p><button class="ghost small" onclick={() => (choosing = true)}>{t('Add someone')}</button></p>{/if}
    {:else if !page.people.length}
      <section class="card"><p>{t('Your circle comes from people you write with in Messages. Send a friend your message link, say hello, and then come back here.')}</p><button class="go small" onclick={() => openMessages('')} hidden={!appKnows}>{t('Open Messages')}</button></section>
    {/if}
  {/if}
  {#if page.of.length}
    <h2>{t('I am there for')}</h2>
    <ul class="plain">{#each page.of as p (p.id)}<li class="person">{@render face(p)}<span><strong>{p.name}</strong></span><button class="link" disabled={busy} onclick={() => confirm(t('Leave the prayer circle of {name}?', { name: p.name })) && act(() => circle('DELETE', `/${p.id}/yes`))}>{t('Leave')}</button></li>{/each}</ul>
  {/if}
  <p><button class="ghost small" onclick={() => open('pairs')}>{t('Prayer pairs')}</button></p>
{:else if !problem}<p class="quiet">{t('Loading…')}</p>{/if}

{#if ringing && page?.convo}<Call convo={page.convo} title={t('Your prayer circle')} video={false} {psalm} giveUp={RING_SECONDS} done={over} />{/if}

<style>
  .first { margin-top: 12px; }
  .pray { text-align: center; }
  .pray p { margin-inline: auto !important; }
  .lights { display: flex; justify-content: center; gap: 12px; margin: 10px 0 24px; }
  .lights i { display: grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; border: 1.5px dashed color-mix(in srgb, var(--text) 30%, transparent); font-style: normal; font-weight: 800; font-size: 1.2rem; }
  .lights .lit { border: 0; background: var(--c); color: #000; box-shadow: 0 0 34px -4px var(--c); animation: glow 3.4s ease-in-out calc(var(--i) * -0.7s) infinite; }
  @keyframes glow { 50% { box-shadow: 0 0 54px 2px var(--c); } }
  .with { justify-items: center; }
  .with select { max-width: 220px; text-align: center; }
  .ring { width: 100%; max-width: 420px; min-height: 76px; font-size: 1.35rem; }
  .ask { display: flex; gap: 14px; }
  .face { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--c); color: #000; font-weight: 800; }
  .person { display: flex; align-items: center; gap: 12px; min-height: 64px; border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent); }
  .person > span:nth-child(2) { flex: 1; display: grid; }
  .person small { color: var(--muted); }
  @media (prefers-reduced-motion: reduce) { .lit { animation: none; } }
</style>
