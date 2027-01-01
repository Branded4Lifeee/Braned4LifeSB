<script lang="ts">
  // Which notifications to get, and turning them on for this device.
  import { t } from '../i18n/index.svelte';
  import { inApp, tellApp } from './api';
  import { push, loadPush, startPush, stopPush, savePrefs, canPush, testPush, type Prefs } from './notify.svelte';

  let problem = $state('');
  let busy = $state(false);
  // The app says whether this phone gets them, and when that changes.
  $effect(() => {
    if (!inApp) return;
    push.on = !!(window as { b4lPush?: boolean }).b4lPush;
    const heard = (e: Event) => {
      push.on = (e as CustomEvent<{ on: boolean }>).detail.on;
    };
    window.addEventListener('b4lpush', heard);
    return () => window.removeEventListener('b4lpush', heard);
  });
  const say = (e: unknown) => (problem = t((e as Error).message));
  void loadPush().catch(say);
  const KINDS: [keyof Prefs, string, string][] = $derived([
    ['messages', t('Messages'), t('New messages and prayer requests')],
    ['groups', t('Groups'), t('Live rooms, the serve board and the relay')],
    ['nudges', t('A friend has gone quiet'), t('Only friends who asked you to look out for them')],
    ['hour', t('The prayer hour'), t('Each day at noon')],
    ...(push.admin ? [['admin', t('For the admin'), t('Reports, and what waits for your yes')] as [keyof Prefs, string, string]] : []),
  ]);
  let tested: { kind: string; answer: string }[] | null = $state(null);
  async function test() {
    busy = true;
    problem = '';
    try {
      tested = (await testPush()).results;
    } catch (e) {
      say(e);
    }
    busy = false;
  }
  async function flip() {
    busy = true;
    problem = '';
    try {
      await (push.on ? stopPush() : startPush());
    } catch (e) {
      say(e);
    }
    busy = false;
  }
</script>

<h1>{t('Notifications')}</h1>
{#if inApp}<p><button class="go" onclick={() => tellApp('notify')}>{push.on ? t('Turn off on this device') : t('Turn on for this device')}</button></p>
{:else if !canPush()}<p class="card">{t('This browser cannot show notifications. On an iPhone, add the site to your Home Screen first and open it from there.')}</p>
{:else if push.blocked}<p class="card">{t('Notifications are blocked for this site. Allow them in your browser’s settings for branded4life.net.')}</p>
{:else}<p><button class="go" disabled={busy} onclick={flip}>{push.on ? t('Turn off on this device') : t('Turn on for this device')}</button></p>{/if}
{#if problem}<p class="bad" role="alert">{problem}</p>{/if}
<div class="card">
  {#each KINDS as [k, name, under] (k)}<label class="switch"><span>{name}<small>{under}</small></span><input type="checkbox" checked={push.prefs[k]} onchange={(e) => void savePrefs({ [k]: e.currentTarget.checked }).catch(say)} /></label>{/each}
</div>
<p class="quiet">{t('Conversations you mute stay quiet.')}</p>
<p><button class="ghost" disabled={busy} onclick={test}>{t('Send a test notification')}</button></p>
{#if tested}
  <div class="card" role="status">
    {#if !tested.length}<p>{t('No device of yours is set to get notifications. Turn them on above.')}</p>
    {:else}
      <p>{t('Sent. It should show on your devices in a moment, even with the app closed.')}</p>
      <ul>{#each tested as d, i (i)}<li>{d.kind === 'fcm' ? t('Phone app') : t('Browser')}: {d.answer === 'sent' ? t('sent') : d.answer}</li>{/each}</ul>
    {/if}
  </div>
{/if}
