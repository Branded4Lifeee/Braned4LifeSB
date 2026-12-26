<script lang="ts">
  // The locked backup of what the rooms keep (safe.ts).
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { backUp, look, putBack, strong, wipe, type Copy } from '../safe';
  const s = keep<{ last: number }>('safe', { last: 0 });
  let there = $state<Copy | 'none' | null | false | undefined>(undefined);
  let code = $state('');
  let again = $state('');
  let way = $state<'' | 'up' | 'down'>('');
  let share = $state<number | null>(null);
  let said = $state('');
  let sure = $state(false);
  const refresh = async () => (there = await look());
  void refresh();
  const day = (at: number) => new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const mb = (n: number) => (n < 1e5 ? t('less than 1 MB') : `${(n / 1e6).toFixed(1)} MB`);
  async function go(e: Event) {
    e.preventDefault();
    said = '';
    if (way === 'up' && code !== again) return void (said = t('The two codes are not the same.'));
    share = 0;
    try {
      if (way === 'up') {
        const left = await backUp(code, (x) => (share = x));
        s.last = Date.now();
        said = left ? t('Saved. {n} recordings were too big to go with it.', { n: left }) : t('Saved, and locked with your code.');
        way = '';
      } else if (await putBack(code, (x) => (share = x))) {
        said = t('It is all back on this device.');
        way = '';
      } else said = t('That is not the code.');
      code = again = '';
      await refresh();
    } catch (x) {
      said = t((x as Error).message === 'offline' ? 'There is no connection. Try again later.' : 'That did not work. Try again.');
    }
    share = null;
  }
  async function erase() {
    if (!sure) return void (sure = true);
    sure = false;
    said = (await wipe()) ? t('The copy is erased.') : t('That did not work. Try again.');
    await refresh();
  }
</script>

<p class="lead">{t('Sober dates, letters, family recordings: they live on this device only. If it breaks, they are gone. Here you can keep one copy, locked with a code only you know.')}</p>
{#if said}<p role="status" class="card">{said}</p>{/if}
{#if share !== null}
  <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(share * 100)} aria-label={t('Working on it')}><i style="width: {share * 100}%"></i></div>
{:else if there === null}
  <p>{t('The copy waits in your account, so sign in first.')}</p>
  <button class="btn wide" onclick={() => host.visit('settings/account')}>{t('Sign in')}</button>
{:else if there === false}
  <p>{t('There is no connection. Try again later.')}</p>
  <button class="btn soft wide" onclick={refresh}>{t('Try again')}</button>
{:else if there !== undefined}
  {#if there !== 'none'}<p>{t('Your last copy: {day}, {size}.', { day: day(there.at), size: mb(there.size) })}</p>{/if}
  {#if way}
    <form onsubmit={go}>
      <label>{way === 'up' ? t('Your code, 8 letters or more') : t('The code you locked it with')}<input type="password" autocomplete={way === 'up' ? 'new-password' : 'current-password'} bind:value={code} /></label>
      {#if way === 'up'}<label>{t('The same code again')}<input type="password" autocomplete="new-password" bind:value={again} /></label>
        <p class="warn">{t('Write the code down on paper. Nobody can open the copy without it, and we cannot find it for you.')}</p>
      {:else}<p class="warn">{t('What is in the copy takes the place of what is in those rooms now.')}</p>{/if}
      <button class="btn wide" disabled={!strong(code)}>{way === 'up' ? t('Lock it and save it') : t('Open it and put it back')}</button>
      <button type="button" class="btn soft wide" onclick={() => ((way = ''), (code = again = ''))}>{t('Not now')}</button>
    </form>
  {:else}
    <button class="btn wide" onclick={() => ((way = 'up'), (said = ''))}>{there === 'none' ? t('Make a locked copy') : t('Make a new copy')}</button>
    {#if there !== 'none'}
      <button class="btn soft wide" onclick={() => ((way = 'down'), (said = ''))}>{t('Put it back on this device')}</button>
      <button class="btn soft wide" onclick={erase}>{sure ? t('Tap again to erase the copy') : t('Erase the copy')}</button>
    {/if}
  {/if}
{/if}
<p class="note">{t('It is off until you make a copy. Everything is locked on this device before it is sent, and the code never leaves it. Deleting your account erases the copy.')}</p>

<style>
  .btn + .btn { margin-top: 10px; }
</style>
