<script lang="ts">
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  const s = keep<{ look: string; by: string; ref: string; center: boolean }>('card', { look: 'fire', by: '', ref: '', center: false });
  const root = $derived(new URL(host.site).origin);
  const LOOKS = [['fire', t('Fire')], ['light', t('Light')], ['sepia', t('Sepia')], ['dark', t('Dark')], ['sea', t('Sea')], ['forest', t('Forest')]];
  const attr = (v: string) => v.trim().replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const code = $derived(`<script src="${root}/embed/verse.js" data-look="${s.look}"${s.ref.trim() ? ` data-ref="${attr(s.ref)}"` : ''}${s.by.trim() ? ` data-by="${attr(s.by)}"` : ''}${s.center ? ' data-align="center"' : ''} async></` + 'script>');
  const src = $derived(`${root}/embed/verse?look=${s.look}${s.ref.trim() ? `&ref=${encodeURIComponent(s.ref.trim())}` : ''}${s.by.trim() ? `&by=${encodeURIComponent(s.by.trim())}` : ''}${s.center ? '&align=center' : ''}`);
  let copied = $state(false);
  async function copy() { try { await navigator.clipboard.writeText(code); copied = true; } catch { await host.share(code); } }
</script>

<p class="lead">{t('A living verse card for a church site, a blog or a shop. Paste one line and it is there, new every day.')}</p>
{#if !host.app}<iframe {src} title={t('How it looks')}></iframe>{/if}
<h2>{t('The look')}</h2>
<div class="seg">{#each LOOKS as [k, n]}<button aria-pressed={s.look === k} onclick={() => (s.look = k)}>{n}</button>{/each}</div>
<label>{t('Your name on the card (you can leave this empty)')}<input type="text" bind:value={s.by} maxlength="60" placeholder={t('Grace Church')} /></label>
<label>{t('Always the same verse? Leave it empty for a new one each day.')}<input type="text" bind:value={s.ref} maxlength="60" placeholder="John 3:16" /></label>
<label class="tick"><input type="checkbox" bind:checked={s.center} />{t('Center the words')}</label>
<h2>{t('Paste this where the card should go')}</h2>
<pre dir="ltr">{code}</pre>
<button class="btn wide" onclick={copy}>{copied ? t('Copied') : t('Copy the code')}</button>
<p class="note">{t('Free, with no account. The card knows nothing about the people who see it.')}</p>
<style>iframe { width: 100%; height: 290px; border: 0; } pre { padding: 16px; border-radius: 14px; background: var(--raised); border: 1px solid var(--line); white-space: pre-wrap; overflow-wrap: anywhere; font-size: 0.9rem; user-select: all; }</style>
