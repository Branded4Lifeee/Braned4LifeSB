<script lang="ts">
  // The "Something's wrong" sheet: everything that will be sent is on it.
  import { t } from './i18n/index.svelte';
  import Sheet from './Sheet.svelte';
  import { lastErrors, openReport, phone, report, sendReport, smallShot, version } from './report.svelte';

  let words = $state('');
  let shot = $state('');
  let withErrors = $state(true);
  let errors: string[] = $state([]);
  let busy = $state(false);
  let problem = $state('');
  let sent = $state(false);

  $effect(() => {
    if (!report.open) return;
    errors = lastErrors();
    withErrors = true;
    sent = false;
    problem = '';
  });

  async function pick(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    problem = '';
    shot = await smallShot(file).catch(() => ((problem = t('That picture could not be opened.')), ''));
  }

  async function send(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    problem = '';
    try {
      await sendReport(words, withErrors ? errors : [], shot);
      sent = true;
      words = shot = '';
    } catch (x) {
      problem = t((x as Error).message);
    }
    busy = false;
  }
</script>

{#if report.waits}
  <div class="stuck" role="status"><span>{t('No connection. This page opens by itself when it is back.')}</span></div>
{:else if report.stuck && !report.open}
  <div class="stuck" role="alert">
    <span>{t('Part of this page did not load.')}</span>
    <button onclick={() => location.reload()}>{t('Try again')}</button>
    <button onclick={openReport}>{t('Something’s wrong')}</button>
  </div>
{/if}

<Sheet bind:open={report.open} label={t('Something’s wrong')}>
  {#if sent}
    <div class="form">
      <h2>{t('Thank you')}</h2>
      <p>{t('Your report arrived. We read every one.')}</p>
      <button class="go" onclick={() => (report.open = false)}>{t('Close')}</button>
    </div>
  {:else}
    <form class="form" onsubmit={send}>
      <h2>{t('Something’s wrong')}</h2>
      <label><span>{t('What happened?')}</span><textarea bind:value={words} maxlength="1000" rows="3" placeholder={t('I tapped Listen and nothing played')}></textarea></label>
      {#if shot}
        <figure><img src="data:image/jpeg;base64,{shot}" alt={t('The picture you chose')} /><button type="button" class="link" onclick={() => (shot = '')}>{t('Remove the picture')}</button></figure>
      {:else}
        <label class="pick"><input type="file" accept="image/*" onchange={pick} />{t('Add a screenshot (if you like)')}</label>
      {/if}
      <h3>{t('This is all that is sent')}</h3>
      <dl>
        <dt>{t('Page')}</dt><dd>{report.page}</dd>
        <dt>{t('Version')}</dt><dd>{version()}</dd>
        <dt>{t('Your device')}</dt><dd>{phone()}</dd>
        {#if errors.length && withErrors}<dt>{t('Last errors')}</dt><dd>{#each errors as x (x)}<code>{x.split('\n')[0]}</code>{/each}</dd>{/if}
      </dl>
      {#if errors.length}<label class="with"><input type="checkbox" bind:checked={withErrors} /><span>{t('Send the last errors too')}</span></label>{/if}
      <p class="quiet">{t('No name, notes, prayers or messages go with it, unless they are in your words or your picture.')}</p>
      {#if problem}<p class="bad" role="alert">{problem}</p>{/if}
      <button class="go" disabled={busy || (!words.trim() && !shot && !(errors.length && withErrors))}>{busy ? t('Sending…') : t('Send')}</button>
    </form>
  {/if}
</Sheet>

<style>
  .form { display: grid; gap: 14px; }
  h2 { margin: 0; font-family: var(--heading-font, Spectral, serif); font-size: 2rem; line-height: 1; }
  h3 { margin: 6px 0 -4px; font-size: 1rem; }
  p { margin: 0; line-height: 1.5; }
  label { display: grid; gap: 6px; }
  textarea { width: 100%; padding: 12px 14px; border-radius: 14px; border: 1px solid var(--line); background: var(--base); color: var(--text); font: inherit; }
  .pick { place-items: center; min-height: 56px; align-content: center; border: 1px dashed color-mix(in srgb, var(--accent) 55%, var(--line)); border-radius: 14px; font-weight: 600; cursor: pointer; }
  .pick:focus-within { outline: 2px solid var(--accent); }
  .pick input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  figure { display: grid; justify-items: center; gap: 4px; margin: 0; }
  img { max-width: 100%; max-height: 220px; border-radius: 14px; border: 1px solid var(--line); }
  dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 14px; margin: 0; padding: 14px; border-radius: 14px; background: var(--base); font-size: 0.86rem; }
  dt { color: var(--muted); }
  dd { margin: 0; overflow-wrap: anywhere; }
  code { display: block; font-size: 0.8rem; }
  .with { display: flex; align-items: center; gap: 10px; min-height: 44px; }
  .with input { width: 22px; height: 22px; accent-color: var(--accent); }
  .quiet { color: var(--muted); font-size: 0.9rem; }
  .bad { color: #ff9b8a; }
  .go { min-height: 50px; border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: inherit; font-weight: 700; cursor: pointer; }
  .go:disabled { opacity: 0.45; }
  .link { min-height: 40px; border: 0; background: none; color: var(--accent); font: inherit; font-weight: 600; cursor: pointer; }
  .stuck { position: fixed; z-index: 65; inset-inline: 12px; bottom: calc(96px + env(safe-area-inset-bottom)); display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 14px; margin-inline: auto; max-width: 520px; padding: 12px 16px; border-radius: 18px; border: 1px solid var(--accent); background: var(--raised); color: var(--text); box-shadow: var(--elev-2); }
  .stuck button { min-height: 40px; border: 0; background: none; color: var(--accent); font: inherit; font-weight: 700; cursor: pointer; }
</style>
