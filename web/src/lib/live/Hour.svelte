<script lang="ts">
  // The prayer hour: noon travels round the world, and whoever it reaches
  // prays. The bright band is where it is noon now.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { accountState } from '../user/account.svelte';
  import { ask, inApp } from './api';
  import { push, loadPush, startPush, savePrefs, canPush } from './notify.svelte';
  import { HOUR } from './content';
  import WorldMap from './WorldMap.svelte';
  import Verse from './Verse.svelte';

  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  let zones: [number, number][] = $state([]);
  let mine = $state(false);
  let problem = $state('');
  let now = $state(new Date());
  const today = $derived(HOUR[now.getDay()]);
  /** The longitude where the sun is highest: noon at Greenwich is 0. */
  const noon = $derived(180 - (((now.getUTCHours() * 60 + now.getUTCMinutes()) / 4) % 360));
  const total = $derived(zones.reduce((n, [, c]) => n + c, 0));
  const dots = $derived(zones.map(([z, n]): [number, number, number] => [z % 2 ? 0 : 20, Math.max(-180, Math.min(178, Math.round(z / 8) * 2)), n]));
  const here = $derived(now.getHours() === 12);

  const take = (r: { zones: [number, number][]; mine: boolean }) => ((zones = r.zones), (mine = r.mine));
  $effect(() => {
    const pull = () => ask<{ zones: [number, number][]; mine: boolean }>('GET', 'live/hour').then(take, (e: Error) => (problem = t(e.message)));
    void pull();
    if (accountState.status === 'in') void loadPush().catch(() => {});
    const timer = setInterval(() => ((now = new Date()), document.hidden || void pull()), 30_000);
    return () => clearInterval(timer);
  });
  async function pray() {
    try {
      take(await ask('POST', 'live/hour', { zone: -new Date().getTimezoneOffset() }));
      navigator.vibrate?.(20);
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
  async function daily() {
    try {
      if (!inApp && !push.on) await startPush();
      if (inApp || push.on) await savePrefs({ hour: !push.prefs.hour });
    } catch (e) {
      problem = t((e as Error).message);
    }
  }
</script>

<header class="hero"><h1>{t('The prayer hour')}</h1><p>{t('At noon where you are, stop and pray. As the sun moves, someone is always taking it up from you.')}</p></header>
<WorldMap {dots} {noon} label={t('Where it is noon now')} />
<p class="sum"><b>{total}</b> {t('have prayed today')}</p>
<section class="card">
  <p class="ref">{here ? t('It is noon where you are') : t('Today')}</p>
  <h3>{today.title}</h3>
  <Verse ref={today.ref} {books} {go} />
  <p class="words prayer">{today.pray}</p>
  {#if mine}<p class="ok">{t('You have taken your place in it today.')}</p>{:else}<button class="go" onclick={pray}>{t('I prayed')}</button>{/if}
</section>
{#if accountState.status === 'in' && (inApp || canPush())}
  <button class="ghost" onclick={daily}>{push.prefs.hour && (push.on || inApp) ? t('Stop reminding me at noon') : t('Remind me each day at noon')}</button>
{/if}
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}

<style>
  .sum { margin: 10px 0 18px; text-align: center; color: var(--muted); }
  .sum b { font-family: var(--reading-font); font-size: 2rem; font-weight: 400; color: var(--accent); }
  .prayer { font-size: 1.35rem !important; }
</style>
