<script lang="ts">
  // Stands in front of a locked room.
  import { host, put, recall, t } from '../host';
  import { DAY, hashOf, NO_LOCK, type Lock } from '../care';
  import { opened } from '../opened.svelte';
  const lock = recall<Lock>('lock', NO_LOCK);
  let off = $state(lock.off);
  let number = $state('');
  let said = $state('');
  let wrong = 0;
  let waits = $state(false);
  function open() {
    if (lock.off) put('lock', { ...lock, off: 0 });
    opened.at = Date.now();
  }
  if (host.app && lock.phone) void host.unlock(t('Open this room')).then((ok) => ok && open()).catch(() => {});
  async function check(e: Event) {
    e.preventDefault();
    const typed = number;
    number = '';
    if ((await hashOf(typed, lock.salt)) === lock.hash) return open();
    said = t('That is not the number.');
    if (++wrong % 5) return;
    waits = true;
    said = t('Wait half a minute, then try again.');
    setTimeout(() => ((waits = false), (said = '')), 30_000);
  }
  function forgot() {
    off = Date.now() + 3 * DAY;
    put('lock', { ...lock, off });
  }
</script>

<form onsubmit={check}>
  <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><path d="M6 11V8a6 6 0 0 1 12 0v3 M5 11h14v10H5z M12 15v2" /></svg>
  <label>{t('Your number')}<input type="password" inputmode="numeric" autocomplete="off" maxlength="8" bind:value={number} disabled={waits} /></label>
  <button class="btn wide" disabled={number.length < 4 || waits}>{t('Open')}</button>
  {#if said}<p role="alert">{said}</p>{/if}
  {#if off}<p class="note">{t('Someone asked for this lock to come off. It comes off on {day}. Opening it with the number stops that.', { day: new Date(off).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }) })}</p>
  {:else}<button type="button" class="btn soft wide" onclick={forgot}>{t('I forgot it. Take the lock off in three days')}</button>{/if}
</form>

<style>
  form { display: grid; gap: 12px; max-width: 340px; margin: var(--space-6) auto; justify-items: center; text-align: center; }
  label { width: 100%; justify-items: center; }
  svg { fill: none; stroke: var(--accent); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
  input { text-align: center; font-size: 1.6rem !important; letter-spacing: 0.4em; }
  p { margin: 0; }
</style>
