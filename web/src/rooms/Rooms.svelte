<script lang="ts">
  // The frame around each room: its way back, its name, its neighbours and
  // the page itself.
  import './rooms.css';
  import { host, recall, t } from './host';
  import { joinedWith, ROOM_PAGES } from './list';
  import { loadPage } from './load';
  import { locked, NO_LOCK, OPEN_FOR, type Lock } from './care';
  import { opened } from './opened.svelte';
  import Locked from './parts/Locked.svelte';
  import Fixline from './parts/Fixline.svelte';
  let { page, back }: { page: string; back: () => void } = $props();
  // svelte-ignore state_referenced_locally
  let here = $state(page);
  let helping = $state(false);
  let tries = $state(0);
  let fixing = $state(false);
  const info = $derived(ROOM_PAGES.find((p) => p.key === here));
  const joined = $derived(host.link || host.kids ? null : joinedWith(here));
  const got = $derived((void tries, loadPage(here)));
  // The help the app hands over; the website has its own ? in the bar.
  const help = $derived(host.help?.[here]);
  // A link someone sent opens as it is; what is kept here opens with the number.
  const shut = $derived(!!info && !host.link && locked(recall<Lock>('lock', NO_LOCK), info.wing, info.key) && Date.now() - opened.at > OPEN_FOR);
  $effect(() => () => {
    if (opened.at) opened.at = Date.now();
  });
  const fix = async (was: string, better: string) => (await host.api('POST', '/problems', { app: host.app ? 'app' : 'web', page: `fix ${info?.wing}/${here} ${document.documentElement.lang}`, words: `${was}\n→ ${better}` })).status === 201;
  function turn(key: string) {
    here = key;
    helping = false;
  }
  $effect(() => {
    // The connection is back: try again without being asked.
    const again = () => (tries += 1);
    addEventListener('online', again);
    return () => removeEventListener('online', again);
  });
</script>

<div class="pg rm" class:app={host.app}>
  {#if !host.link && (!host.kids || host.app)}
    <div class="frame noprint">
      <button class="back" onclick={back}><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>{t('Back')}</button>
      {#if help}<button class="ask" aria-expanded={helping} aria-label={t('What is this page for?')} onclick={() => (helping = !helping)}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.4 9.3a2.7 2.7 0 1 1 3.9 2.4c-.9.4-1.3 1-1.3 1.9M12 16.9v.1" /></svg></button>{/if}
    </div>
  {/if}
  {#if info}
    <h1>{t(info.title)}</h1>
    {#if helping && help}
      <dl class="helped"><dt>{t('What it’s for')}</dt><dd>{help[0]}</dd><dt>{t('How it works')}</dt><dd>{help[1]}</dd><dt>{t('For example')}</dt><dd>{help[2]}</dd></dl>
      <button class="btn soft fixit" onclick={() => ((fixing = true), (helping = false))}>{t('Fix a line on this page')}</button>
    {/if}
    {#if joined}
      <nav class="joined noprint" aria-label={t(joined.title)}>
        {#each joined.keys as k (k)}
          <button aria-current={k === here ? 'true' : undefined} onclick={() => turn(k)}>{t(ROOM_PAGES.find((p) => p.key === k)!.title)}</button>
        {/each}
      </nav>
    {/if}
    {#if shut}<Locked />
    {:else}{#await got then Page}
      {#if Page}{#key here}<Page />{/key}{/if}
    {:catch}
      <div class="unloaded" role="alert">
        <p>{t('This page did not load. It tries again by itself when the connection is back.')}</p>
        <button onclick={() => (tries += 1)}>{t('Try again')}</button>
      </div>
    {/await}{/if}
  {:else}<h1>{t('That page is not here.')}</h1>{/if}
  {#if fixing}<Fixline send={fix} done={() => (fixing = false)} />{/if}
</div>
