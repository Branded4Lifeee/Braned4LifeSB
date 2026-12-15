<script lang="ts">
  // The Account page (Settings > Account and sync, or the card on Yours): the
  // optional account and sync in one place. Signed out it offers to make an
  // account or sign in, and sync with a code for those who want no account.
  // Signed in it shows the name, one Sync switch, how you sign in, the
  // devices signed in, and sign out, download and delete.
  import { onMount } from 'svelte';
  import { t, lang, locale } from './i18n/index.svelte';
  import SyncPanel from './SyncPanel.svelte';
  import { syncState, turnOffHere } from './user/sync.svelte';
  import {
    accountState, loadAccount, passkeysWork, signUp, signIn, addPasskey, rename, setColour,
    removePasskey, signOutDevice, signOut, downloadAccount, deleteAccount,
    accountSync, linkSync, joinAccountSync, unlockWithPasskey,
    emailState, loadEmailReady, sendEmailCode, signInWithCode, addEmail, removeEmail, COLOURS,
  } from './user/account.svelte';

  let { joinCode = '' }: { joinCode?: string } = $props();


  /** What the signed-out page shows: the start, the new-account form, or the email code steps. */
  let step = $state<'start' | 'create'>('start');
  let name = $state('');
  let adult = $state(false);
  let editing = $state(false);
  let newName = $state('');
  let confirmDelete = $state(false);
  let syncCode = $state('');
  let busy = $state(false);
  let error = $state('');
  let note = $state('');
  const works = passkeysWork();

  // Email codes: the address, then the code, then (for a new account) a name.
  let emailStep = $state<'' | 'address' | 'code' | 'name'>('');
  let email = $state('');
  let codeId = $state('');
  let code = $state('');

  onMount(() => {
    loadAccount();
    loadEmailReady();
  });

  const when = (ms: number) => new Date(ms).toLocaleDateString(lang.code === 'en' ? undefined : locale(), { dateStyle: 'medium' });

  async function run(fn: () => Promise<unknown>, done = '') {
    busy = true;
    error = '';
    note = '';
    try {
      await fn();
      note = done;
    } catch (e) {
      error = e instanceof Error && e.message ? t(e.message) : t('That did not work. Try again.');
    } finally {
      busy = false;
    }
  }

  const initial = (n: string) => [...n.trim()][0]?.toUpperCase() ?? '?';

  const closeEmail = () => {
    emailStep = '';
    code = '';
    codeId = '';
  };
  const sendCode = () =>
    run(async () => {
      codeId = await sendEmailCode(email, lang.code);
      code = '';
      emailStep = 'code';
    }, t('A code is on its way to {email}. Check your spam folder if it does not come.', { email: email.trim() }));
  const useCode = () =>
    run(async () => {
      if (accountState.status === 'in') {
        await addEmail(codeId, code);
        closeEmail();
        return;
      }
      if ((await signInWithCode(codeId, code)) === 'needName') {
        emailStep = 'name';
        return;
      }
      closeEmail();
    });
  const makeWithCode = () =>
    run(async () => {
      await signInWithCode(codeId, code, name, adult);
      closeEmail();
      name = '';
      adult = false;
    });
  const create = () =>
    run(async () => {
      await signUp(name, adult);
      step = 'start';
      name = '';
      adult = false;
    });

  /** The Sync switch: on links this device to the account's sync, off stops it here only. */
  const syncOn = $derived(!!syncState.code);
  function toggleSync() {
    if (syncOn) return run(turnOffHere, t('Sync is off on this device. Your other devices keep syncing.'));
    if (accountSync.state === 'needCode') return;
    return run(linkSync, t('Sync is on for this account.'));
  }
</script>

{#snippet nameFields()}
  <label class="field">
    <span>{t('Your name')}</span>
    <input bind:value={name} maxlength="40" autocomplete="nickname" />
  </label>
  <p class="quiet small">{t('Shown in groups and when reading with a friend. It can be a first name or a nickname.')}</p>
  <label class="tick">
    <input type="checkbox" bind:checked={adult} />
    <span>{t('I am 13 or older')}</span>
  </label>
{/snippet}

{#snippet emailForm(signingIn: boolean)}
  {#if emailStep === 'address'}
    <label class="field">
      <span>{t('Email')}</span>
      <input type="email" bind:value={email} autocomplete="email" inputmode="email" maxlength="254" />
    </label>
    <div class="buttons">
      <button class="primary" disabled={busy || !email.includes('@')} onclick={sendCode}>{t('Send me a code')}</button>
      <button onclick={closeEmail}>{t('Cancel')}</button>
    </div>
  {:else if emailStep === 'code'}
    <label class="field">
      <span>{t('The 6-digit code from the email')}</span>
      <input bind:value={code} autocomplete="one-time-code" inputmode="numeric" maxlength="7" />
    </label>
    <div class="buttons">
      <button class="primary" disabled={busy || code.replace(/\D/g, '').length !== 6} onclick={useCode}>{signingIn ? t('Sign in') : t('Add this email')}</button>
      <button disabled={busy} onclick={sendCode}>{t('Send a new code')}</button>
      <button onclick={closeEmail}>{t('Cancel')}</button>
    </div>
  {:else if emailStep === 'name'}
    <p class="quiet">{t('No account uses this email yet. Choose a name to make one.')}</p>
    {@render nameFields()}
    <div class="buttons">
      <button class="primary" disabled={busy || name.trim().length < 2 || !adult} onclick={makeWithCode}>{t('Create the account')}</button>
      <button onclick={closeEmail}>{t('Cancel')}</button>
    </div>
  {/if}
{/snippet}

<div class="account">
  {#if accountState.status === 'in' && accountState.info}
    {@const info = accountState.info}
    <div class="who">
      <span class="avatar" style="background: {COLOURS[info.account.colour] ?? COLOURS[0]}" aria-hidden="true">{initial(info.account.name)}</span>
      <div class="grow">
        <p class="name">{info.account.name}</p>
        <p class="quiet small">{t('Shown in groups and when reading with a friend.')}</p>
      </div>
      {#if !editing}<button class="text" onclick={() => { newName = info.account.name; editing = true; }}>{t('Edit')}</button>{/if}
    </div>

    {#if editing}
      <div class="card">
        <label class="field">
          <span>{t('Your name')}</span>
          <input bind:value={newName} maxlength="40" autocomplete="nickname" />
        </label>
        <div class="colours" role="group" aria-label={t('Colour')}>
          {#each COLOURS as c, i}
            <button class="swatch" class:on={info.account.colour === i} style="background: {c}" aria-label={t('Colour {n}', { n: i + 1 })} aria-pressed={info.account.colour === i} onclick={() => run(() => setColour(i))}></button>
          {/each}
        </div>
        <div class="buttons">
          <button class="primary" disabled={busy || newName.trim().length < 2} onclick={() => run(async () => { await rename(newName); editing = false; })}>{t('Save')}</button>
          <button onclick={() => (editing = false)}>{t('Cancel')}</button>
        </div>
      </div>
    {/if}

    <div class="card sync" aria-live="polite">
      {#if accountSync.state === 'off' && info.passkeys.length === 0 && !syncOn}
        <p class="title">{t('Sync')}</p>
        <p class="quiet">{t('Add a passkey to this account and your notes follow you to every device where you sign in, locked so only your devices can read them.')}</p>
        {#if works}
          <div class="buttons"><button class="primary" disabled={busy} onclick={() => run(addPasskey, t('Passkey added.'))}>{t('Add a passkey')}</button></div>
        {/if}
      {:else}
        <div class="switchrow">
          <div class="grow">
            <p class="title" id="sync-label">{t('Sync')}</p>
            <p class="quiet">
              {#if syncOn && (syncState.state === 'failed' || syncState.state === 'offline')}
                <span class="warn">{t(syncState.message)}</span>
              {:else if syncOn}
                {t('Notes, highlights, plans and prayers follow you to every device where you sign in. Locked so only your devices can read them.')}
              {:else}
                {t('Off on this device. Turn it on and your notes follow you to every device where you sign in.')}
              {/if}
            </p>
          </div>
          <button class="switch" role="switch" aria-checked={syncOn} aria-labelledby="sync-label" disabled={busy || accountSync.busy || (!syncOn && accountSync.state === 'needCode')} onclick={toggleSync}><span></span></button>
        </div>
        {#if !syncOn && accountSync.state === 'needCode'}
          <p class="quiet">{t('This account already syncs from another device. Open it here with your passkey, or type the sync code from that device once.')}</p>
          {#if info.passkeys.length > 0 && works}
            <div class="buttons"><button class="primary" disabled={busy} onclick={() => run(unlockWithPasskey)}>{t('Open with my passkey')}</button></div>
          {/if}
          <label class="field">
            <span>{t('Sync code')}</span>
            <input bind:value={syncCode} autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX" />
          </label>
          <div class="buttons">
            <button disabled={busy || !syncCode.trim()} onclick={() => run(async () => { await joinAccountSync(syncCode); syncCode = ''; }, t('Joined. Everything from both devices is now on each.'))}>{t('Join')}</button>
          </div>
        {/if}
      {/if}
      {#if syncOn}
        <details class="options">
          <summary>{t('Sync code and options')}</summary>
          <SyncPanel embedded />
        </details>
      {:else if accountSync.state === 'off' && info.passkeys.length === 0}
        <details class="options">
          <summary>{t('Sync with a code instead')}</summary>
          <SyncPanel embedded {joinCode} />
        </details>
      {/if}
    </div>

    <h2>{t('How you sign in')}</h2>
    <ul class="rows">
      {#each info.passkeys as k (k.id)}
        <li>
          <span class="icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20"><circle cx="8" cy="12" r="4" /><path d="M12 12h9M18 12v3M21 12v2" /></svg>
          </span>
          <span class="grow"><span class="rt">{t('Passkey')} · {k.label}</span><span class="rs">{t('Last used {when}', { when: when(k.used) })}</span></span>
          {#if info.passkeys.length > 1 || info.account.email}<button class="text" disabled={busy} onclick={() => run(() => removePasskey(k.id))}>{t('Remove')}</button>{/if}
        </li>
      {/each}
      {#if info.account.email}
        <li>
          <span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg></span>
          <span class="grow"><span class="rt">{info.account.email}</span><span class="rs">{t('Email code, for when your passkey is not with you')}</span></span>
          {#if info.passkeys.length > 0}<button class="text" disabled={busy} onclick={() => run(removeEmail)}>{t('Remove')}</button>{/if}
        </li>
      {/if}
    </ul>
    {#if emailStep}
      {@render emailForm(false)}
    {:else}
      <div class="buttons">
        {#if works}<button disabled={busy} onclick={() => run(addPasskey, t('Passkey added.'))}>{t('Add a passkey')}</button>{/if}
        {#if !info.account.email && emailState.ready}<button disabled={busy} onclick={() => (emailStep = 'address')}>{t('Add an email')}</button>{/if}
      </div>
      <p class="quiet small">{t('Add a passkey on each phone or computer you use, or an email, so losing one does not lock you out.')}</p>
    {/if}

    <h2>{t('Signed in on')}</h2>
    <ul class="rows">
      {#each info.sessions as s (s.id)}
        <li>
          <span class="grow"><span class="rt">{s.label}{s.current ? ` (${t('this device')})` : ''}</span><span class="rs">{t('Last used {when}', { when: when(s.seen) })}</span></span>
          {#if !s.current}<button class="text" disabled={busy} onclick={() => run(() => signOutDevice(s.id))}>{t('Sign out')}</button>{/if}
        </li>
      {/each}
    </ul>

    <div class="buttons end">
      <button disabled={busy} onclick={() => run(signOut)}>{t('Sign out')}</button>
      <button disabled={busy} onclick={() => run(downloadAccount)}>{t('Download my data')}</button>
      <button class="danger" disabled={busy} onclick={() => (confirmDelete = !confirmDelete)} aria-expanded={confirmDelete}>{t('Delete account')}</button>
    </div>
    {#if confirmDelete}
      <div class="card">
        <p>{t('Deleting your account removes your name, how you sign in and your signed-in devices from the server straight away. Your notes are not part of the account and stay on your devices.')}</p>
        <div class="buttons">
          <button class="danger" disabled={busy} onclick={() => run(async () => { await deleteAccount(); confirmDelete = false; }, t('Your account was deleted.'))}>{t('Delete my account')}</button>
          <button onclick={() => (confirmDelete = false)}>{t('Cancel')}</button>
        </div>
      </div>
    {/if}
  {:else if accountState.status === 'unavailable'}
    <p class="quiet">{t('Accounts are not ready yet.')}</p>
    <h2>{t('Without an account')}</h2>
    <SyncPanel {joinCode} />
  {:else}
    <p class="lead">{t('Keep your notes on every device, and use one name in groups. Everything works without an account.')}</p>
    {#if emailStep}
      {@render emailForm(true)}
    {:else if step === 'create'}
      {@render nameFields()}
      <div class="buttons">
        <button class="primary" disabled={busy || name.trim().length < 2 || !adult} onclick={create}>{t('Create the account')}</button>
        <button onclick={() => (step = 'start')}>{t('Cancel')}</button>
      </div>
      <p class="quiet small">{t('Your phone or computer will ask for its screen lock (fingerprint, face or PIN) to make a passkey. There is no password.')}</p>
    {:else}
      {#if works}
        <div class="stack">
          <button class="primary" disabled={busy} onclick={() => (step = 'create')}>{t('Create an account')}</button>
          <button disabled={busy} onclick={() => run(signIn)}>{t('Sign in')}</button>
        </div>
        <p class="quiet small">
          {t('Uses your phone or computer’s screen lock (a passkey). No password.')}
          {#if emailState.ready}<button class="text inline" onclick={() => (emailStep = 'address')}>{t('Use an email code instead')}</button>{/if}
        </p>
      {:else if emailState.ready}
        <div class="stack">
          <button class="primary" disabled={busy} onclick={() => (emailStep = 'address')}>{t('Continue with email')}</button>
        </div>
        <p class="quiet small">{t('We email you a 6-digit code to sign in or create an account. No password.')}</p>
      {:else}
        <p class="quiet">{t('This browser cannot use passkeys, so it cannot sign in.')}</p>
      {/if}
    {/if}

    <h2>{t('Without an account')}</h2>
    <SyncPanel {joinCode} />
  {/if}

  {#if error}<p class="message warn" role="alert">{error}</p>{/if}
  {#if note}<p class="message" role="status">{note}</p>{/if}
  <p class="quiet small">{t('Signing in and sync need a connection.')}</p>
</div>

<style>
  .account { display: grid; gap: var(--space-2); }
  h2 {
    font-family: var(--ui-font);
    font-size: 0.74rem;
    font-weight: 600;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--accent);
    margin: var(--space-5) 0 var(--space-1);
  }
  p { margin: 0; }
  .lead { font-size: 1.05rem; line-height: 1.5; margin-bottom: var(--space-2); }
  .quiet { color: var(--muted); }
  .small { font-size: 0.88rem; }
  .warn { color: #ff8a80; }
  .grow { flex: 1; min-width: 0; }
  .who { display: flex; align-items: center; gap: var(--space-3); }
  .name { font-family: var(--heading-font, 'Spectral'), serif; font-size: 1.4rem; }
  .avatar {
    width: 48px; height: 48px; border-radius: 50%; flex: none;
    display: grid; place-items: center; font-weight: 700; color: #1b1712; font-size: 1.25rem;
  }
  .card { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: var(--space-4); display: grid; gap: var(--space-2); margin-top: var(--space-3); }
  .title { font-weight: 600; }
  .switchrow { display: flex; gap: var(--space-3); align-items: center; }
  .switch {
    flex: none; width: 52px; height: 32px; min-height: 0; padding: 0; border-radius: 16px;
    border: 1px solid var(--line); background: var(--raised, var(--surface)); position: relative;
  }
  .switch span { position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%; background: var(--muted); transition: left 0.15s, background 0.15s; }
  .switch[aria-checked='true'] { background: var(--accent); border-color: var(--accent); }
  .switch[aria-checked='true'] span { left: 23px; background: var(--base); }
  .options summary { color: var(--accent); }
  .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-2); }
  .buttons.end { margin-top: var(--space-5); }
  .stack { display: grid; gap: var(--space-2); margin-top: var(--space-2); }
  button {
    min-height: 44px;
    padding: 0 var(--space-4);
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  button.primary { background: var(--accent); border-color: var(--accent); color: var(--base); font-weight: 600; }
  button.danger { border-color: color-mix(in srgb, #ff8a80 50%, transparent); color: #ff8a80; }
  button.text { border: none; background: none; color: var(--accent); padding: 0 var(--space-2); }
  button.text.inline { min-height: 0; padding: 0; font-size: inherit; }
  button:disabled { opacity: 0.5; }
  .field { display: grid; gap: var(--space-2); margin-top: var(--space-2); }
  .field input {
    min-height: 44px; padding: 0 var(--space-3); border-radius: 12px;
    border: 1px solid var(--line); background: transparent; color: var(--text); font: inherit;
  }
  .tick { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; }
  .tick input { width: 22px; height: 22px; accent-color: var(--accent); }
  .colours { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .swatch { width: 44px; height: 44px; padding: 0; border: 2px solid transparent; }
  .swatch.on { border-color: var(--text); }
  summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
  .rows { list-style: none; margin: 0; padding: 0; }
  .rows li { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3) 0; border-bottom: 1px solid var(--line); }
  .icon { width: 28px; display: grid; place-items: center; color: var(--accent); }
  .icon svg { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  .rt { display: block; font-family: var(--heading-font, 'Spectral'), serif; font-size: 1.08rem; overflow-wrap: anywhere; }
  .rs { display: block; color: var(--muted); font-size: 0.88rem; margin-top: 2px; }
  .message {
    margin-top: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-radius: 12px;
    background: color-mix(in srgb, var(--accent) 14%, transparent);
  }
  .message.warn { color: #ff8a80; }
</style>
