<script lang="ts">
  // Words as a recording in Siege's own voice, for a friend who does not read much.
  import { onDestroy } from 'svelte';
  import { host, put, recall, t, tongue } from '../host';
  import { plain as said } from '../saidplain';
  let text = $state(said(host.given?.text ?? recall('handed', ''))), url = $state(''), busy = $state(false), bad = $state(''), sent = $state(false), file: Blob | null = null;
  put('handed', '');
  const MOST = 1200;
  const secs = $derived(Math.max(1, Math.round(Math.min(text.length, MOST) / 13)));
  async function make() {
    busy = true; bad = ''; sent = false; URL.revokeObjectURL(url); url = '';
    file = await host.recorded(text.slice(0, MOST)).catch(() => null);
    if (file) url = URL.createObjectURL(file); else bad = t('The voice could not be made on this device. Check that there is room, and a connection the first time.');
    busy = false;
  }
  onDestroy(() => URL.revokeObjectURL(url));
  const can = ['en', 'es'].includes(document.documentElement.lang.slice(0, 2) || 'en') && !(host.app && tongue() === 'es');
</script>

<div class="hero"><img src={host.art(77, true)} alt="" /><h2>{t('Some people would rather hear it')}</h2><p>{t('Siege reads your words out loud, and you send the recording like any voice message.')}</p></div>
<label>{t('What should he say?')}<textarea rows="8" bind:value={text} oninput={() => { url = ''; }}></textarea></label>
{#if text.length > MOST}<p class="warn">{t('Only the first {n} letters fit. Nobody listens to more than a minute and a half.', { n: MOST })}</p>{:else if text.trim()}<p class="note">{t('About {n} seconds.', { n: secs })}</p>{/if}
{#if can}<button class="btn wide" class:soft={!!url} disabled={busy || text.trim().length < 3} onclick={make}>{busy ? t('Speaking it into the phone…') : url ? t('Make it again') : t('Make the recording')}</button>
  {#if busy}<div class="bar slow"><i></i></div><p class="note">{t('It is made on this device. The first time the voice is fetched, and that takes a while.')}</p>{/if}
{:else}<p class="note">{t('Siege speaks English for now. In other languages, use your own voice: they would like that better anyway.')}</p>{/if}
{#if url}<!-- svelte-ignore a11y_media_has_caption --><audio controls src={url}></audio><button class="btn wide" onclick={async () => { await host.shareFile(file!, 'siege.wav'); sent = true; }}>{sent ? t('Send it to someone else') : t('Send it')}</button>{/if}
{#if bad}<p class="warn" role="alert">{bad}</p>{/if}
<button class="btn soft wide gap" disabled={text.trim().length < 3} onclick={() => { put('handed', text); host.visit('daily/handout'); }}>{t('Print it as one page instead')}</button>
<p class="note">{t('Tell them it is a computer voice. Nobody likes to find that out later.')}</p>

<style>
  .gap { margin-top: 10px; } audio { width: 100%; margin: 14px 0; } .slow { margin-top: 14px; } .slow i { width: 40%; animation: go 1.6s ease-in-out infinite alternate; } @keyframes go { from { transform: translateX(-20%); } to { transform: translateX(170%); } } @media (prefers-reduced-motion: reduce) { .slow i { animation: none; width: 100%; opacity: 0.6; } }
</style>
