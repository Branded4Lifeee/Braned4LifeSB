<script lang="ts">
  // Which rooms open only with a number, or with the phone's own fingerprint.
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import { hashOf, newSalt, NO_LOCK, type Lock } from '../care';
  import { opened } from '../opened.svelte';
  const s = keep<Lock>('lock', NO_LOCK);
  const ROOMS: [string, string, string][] = [
    ['sober', t('The sober road'), t('Your dates, your plan, your meetings')],
    ['life/freedom', t('Freedom path'), t('Your days, and the falls')],
    ['life/letters', t('Letters to God'), t('Sealed and open')],
    ['life/grief', t('A year of grief'), t('Names and hard dates')],
    ['life/marriage', t('Marriage nights'), t('What you two wrote')],
    ['giveout/homeagain', t('First 30 days home'), t('Dates and papers')],
  ];
  let number = $state('');
  let again = $state('');
  let changing = $state(false);
  let said = $state('');
  const digits = $derived(/^\d{4,8}$/.test(number));
  async function set(e: Event) {
    e.preventDefault();
    if (!digits || number !== again) return void (said = digits ? t('The two numbers are not the same.') : t('Use 4 to 8 numbers.'));
    const salt = newSalt();
    s.hash = await hashOf(number, salt);
    s.salt = salt;
    s.off = 0;
    if (!s.rooms.length) s.rooms = ['sober', 'life/letters', 'life/grief', 'life/freedom'];
    number = again = said = '';
    changing = false;
    opened.at = Date.now();
  }
  const flip = (room: string) => (s.rooms = s.rooms.includes(room) ? s.rooms.filter((r) => r !== room) : [...s.rooms, room]);
</script>

{#if !s.hash || changing}
  <p class="lead">{t('Someone else may pick up this phone. Choose a number, and the rooms you pick open only with it.')}</p>
  <form onsubmit={set}>
    <label>{t('A number, 4 to 8 long')}<input type="password" inputmode="numeric" autocomplete="off" maxlength="8" bind:value={number} /></label>
    <label>{t('The same number again')}<input type="password" inputmode="numeric" autocomplete="off" maxlength="8" bind:value={again} /></label>
    {#if said}<p role="alert" class="note">{said}</p>{/if}
    <button class="btn wide" disabled={!number || !again}>{t('Use this number')}</button>
    {#if changing}<button type="button" class="btn soft wide" onclick={() => (changing = false)}>{t('Keep the old one')}</button>{/if}
  </form>
{:else}
  <p class="lead">{t('The lock is on. Pick the rooms it holds.')}</p>
  {#each ROOMS as [room, title, under]}
    <label class="tick"><input type="checkbox" checked={s.rooms.includes(room)} onchange={() => flip(room)} /><span>{title}<br /><small>{under}</small></span></label>
  {/each}
  {#if host.app}<label class="tick"><input type="checkbox" bind:checked={s.phone} /><span>{t('Open with my fingerprint or face too')}<br /><small>{t('Anyone whose fingerprint opens this phone can open the rooms.')}</small></span></label>{/if}
  <div class="line"><button class="btn soft" onclick={() => (changing = true)}>{t('Change the number')}</button><button class="btn soft" onclick={() => { s.hash = s.salt = ''; }}>{t('Take the lock off')}</button></div>
{/if}
<p class="note">{t('This keeps people who hold your phone out of these rooms. Forget the number and you can ask for the lock to come off, which takes three days.')}</p>

<style>
  small { color: var(--muted); }
</style>
