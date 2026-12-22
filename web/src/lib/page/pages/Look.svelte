<script lang="ts">
  // Bible in your colors: a look for the whole site from a photo. The photo is
  // read here and never leaves the device; the look travels as a short code.
  import { t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { settings, type Place } from '../../settings.svelte';
  import Words from '../../moments/Words.svelte';
  import { lookCode, lookOf, recipeOf, type Recipe } from '../look';
  let { books }: { books: Book[]; go: (p: Place) => void } = $props();
  let code = $state('');
  let wrong = $state('');
  let copied = $state(false);
  function wear(r: Recipe) {
    settings.own = r;
    settings.theme = 'mine';
    wrong = '';
  }
  async function picked(e: Event) {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const image = await createImageBitmap(file, { resizeWidth: 64, resizeHeight: 64 });
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d')!;
      g.drawImage(image, 0, 0, 64, 64);
      wear(recipeOf(g.getImageData(0, 0, 64, 64).data));
    } catch {
      wrong = t('That picture could not be read. Try another one.');
    }
  }
  function enter() {
    const r = lookOf(code);
    if (r) wear(r);
    else wrong = t('That code is not right. Check each letter.');
  }
  const mine = $derived(settings.own ? lookCode(settings.own) : '');
  async function share() {
    const text = t('My Bible’s colors: {code}', { code: mine });
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(mine);
        copied = true;
        setTimeout(() => (copied = false), 1600);
      }
    } catch {}
  }
</script>

<p class="intro">{t('Pick a photo: a sunset, a quilt, your child’s drawing. Its colors become your reading look. The photo stays on this device.')}</p>
<label class="pick">{t('Choose a photo')}<input type="file" accept="image/*" onchange={picked} /></label>
{#if wrong}<p role="alert">{wrong}</p>{/if}
{#if settings.own}
  <section class="card">
    <Words ref="PSA 23:1" {books} />
    <p class="code">{mine}</p>
    <div class="chips">
      <button aria-pressed={settings.theme === 'mine'} onclick={() => (settings.theme = settings.theme === 'mine' ? 'dark' : 'mine')}>{settings.theme === 'mine' ? t('Wearing it') : t('Wear it')}</button>
      <button onclick={() => settings.own && wear({ ...settings.own, dark: !settings.own.dark })}>{settings.own.dark ? t('Make it light') : t('Make it dark')}</button>
      <button onclick={share}>{copied ? t('Copied') : t('Share the code')}</button>
    </div>
  </section>
{/if}
<form onsubmit={(e) => (e.preventDefault(), enter())}>
  <label for="look-code">{t('Got a code from a friend?')}</label>
  <div><input id="look-code" class="search" bind:value={code} placeholder="B4L-7K2M9X" autocapitalize="characters" autocomplete="off" maxlength="14" /><button disabled={!code.trim()}>{t('Try it')}</button></div>
</form>

<style>
  .pick { display: grid; place-items: center; min-height: 58px; border-radius: 29px; background: var(--accent); color: var(--base); font: 600 1.05rem var(--ui-font); cursor: pointer; }
  .pick:focus-within { outline: 3px solid var(--text); outline-offset: 3px; }
  .pick input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  .card { margin-top: var(--space-5); padding: var(--space-4); border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line)); border-radius: 20px; background: var(--surface); box-shadow: var(--elev-1); }
  .code { margin: 0; color: var(--accent); font: 600 1.7rem var(--ui-font); letter-spacing: 0.06em; }
  form { margin-top: var(--space-6); }
  form div { display: flex; gap: 10px; align-items: center; }
  form button { flex: none; min-height: 54px; padding: 0 var(--space-5); border: 1px solid var(--accent); border-radius: 27px; background: none; color: var(--accent); font: 600 1rem var(--ui-font); cursor: pointer; }
  form button:disabled { opacity: 0.45; }
</style>
