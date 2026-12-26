<script lang="ts">
  // "Fix a line": tap the words that are wrong, then write them better.
  import { t } from '../../lib/i18n/index.svelte';
  let { send, done }: { send: (was: string, better: string) => Promise<boolean>; done: () => void } = $props();
  let was = $state('');
  let better = $state('');
  let busy = $state(false);
  let said = $state('');
  let box: HTMLElement;
  $effect(() => {
    const tap = (e: MouseEvent) => {
      if (was || !(e.target instanceof Element) || box.contains(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      let at: Element | null = e.target;
      while (at && !(at as HTMLElement).innerText?.trim()) at = at.parentElement;
      const words = (at as HTMLElement | null)?.innerText?.trim().replace(/\s+/g, ' ') ?? '';
      if (!words) return;
      if (words.length > 400) return void (said = t('Tap one line, closer to the words.'));
      said = '';
      was = better = words;
    };
    addEventListener('click', tap, true);
    return () => removeEventListener('click', tap, true);
  });
  async function go(e: Event) {
    e.preventDefault();
    busy = true;
    const ok = await send(was, better.trim()).catch(() => false);
    busy = false;
    said = ok ? t('Thank you. We read every one.') : t('It did not go out. Check your connection and try again.');
    if (ok) setTimeout(done, 1600);
  }
</script>

<div class="fix" bind:this={box} role="dialog" aria-label={t('Fix a line')}>
  {#if was}
    <form onsubmit={go}>
      <p class="was">{was}</p>
      <label>{t('What it should say')}<textarea rows="3" maxlength="400" bind:value={better}></textarea></label>
      <div><button disabled={busy || !better.trim() || better.trim() === was}>{busy ? t('Sending…') : t('Send')}</button><button type="button" class="soft" onclick={done}>{t('Cancel')}</button></div>
    </form>
    <small>{t('Only these two lines, the page and your language are sent.')}</small>
  {:else}
    <p>{t('Tap the words that are wrong.')}</p><button class="soft" onclick={done}>{t('Cancel')}</button>
  {/if}
  {#if said}<p role="status">{said}</p>{/if}
</div>

<style>
  .fix { position: fixed; z-index: 90; inset-inline: 12px; bottom: calc(96px + env(safe-area-inset-bottom)); max-width: 560px; margin: 0 auto; padding: var(--space-4); border-radius: 18px; border: 1px solid var(--accent); background: var(--surface); color: var(--text); box-shadow: 0 12px 40px rgb(0 0 0 / 0.5); }
  :global(.rm.app) .fix { bottom: 12px; }
  .fix > p { margin: 0 0 8px; }
  .was { margin: 0 0 10px; color: var(--muted); max-height: 20vh; overflow: auto; }
  label { display: grid; gap: 6px; }
  textarea { width: 100%; box-sizing: border-box; padding: 10px; border-radius: 12px; border: 1px solid var(--line); background: var(--base); color: var(--text); font: inherit; font-size: max(16px, 1em); }
  form div { display: flex; gap: 10px; margin: 10px 0; }
  button { min-height: 48px; padding: 0 var(--space-5); border-radius: 999px; border: 1px solid var(--accent); background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; }
  button:disabled { opacity: 0.45; }
  .soft { background: none; color: var(--accent); }
  small { color: var(--muted); }
</style>
