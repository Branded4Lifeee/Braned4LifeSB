<script lang="ts">
  // "Who then is this?", the owner's animated film of the life of Jesus, in
  // Japanese or English (notes/FILMS.md). Both are the same length to the
  // moment, so changing the voices goes on at the same place. It plays from
  // the website and is never in the app itself.
  import { onDestroy, onMount } from 'svelte';
  import { host, t } from '../host';
  import { keep } from '../keep.svelte';
  import Ref from '../parts/Ref.svelte';

  const s = keep('whothen', { lang: 'en' as 'ja' | 'en', at: 0 });
  const VOICES = [['en', t('English')], ['ja', t('Japanese')]] as const;
  let shown = $state<Record<string, { at: number }> | null>(null);
  let lost = $state(false);
  let broke = $state(false);
  let sent = $state(false);
  let still = $state<string | null>(null);
  let film = $state<HTMLVideoElement | null>(null);
  // Where to go on, and whether to play at once: after the voices change it does.
  let from = s.at;
  let playOn = false;

  async function look() {
    lost = broke = false;
    const r = await host.api('GET', '/films/shown').catch(() => null);
    if (r?.status === 200) shown = r.data.films;
    else lost = true;
  }
  onMount(() => { void look(); void host.sight('film-whothen.webp').then((x) => (still = x)).catch(() => {}); });
  onDestroy(() => host.awake(false));

  const now = $derived(shown?.[`jesus-${s.lang}`]);
  const src = $derived(now ? `${host.site}api/films/jesus-${s.lang}?at=${now.at}` : '');
  function speak(lang: 'ja' | 'en') {
    if (lang === s.lang) return;
    if (film) { from = film.currentTime || from; playOn = !film.paused; }
    broke = false;
    s.lang = lang;
  }
  function ready() {
    if (!film) return;
    if (from > 5 && from < film.duration - 30) film.currentTime = from;
    if (playOn) film.play().catch(() => {});
    playOn = false;
  }
  function along() {
    if (film && film.readyState > 0 && !film.seeking && Math.abs(film.currentTime - s.at) > 5) from = s.at = Math.floor(film.currentTime);
  }
</script>

<p class="lead">{t('The life of Jesus as an anime film, from the four Gospels. Just over three hours, and it remembers where you stopped.')}</p>
{#if lost}<p class="warn" role="alert">{t('The film could not be fetched. Check the connection and try again.')}</p><button class="btn wide" onclick={look}>{t('Try again')}</button>{/if}
{#if shown && !now}<p class="warn" role="status">{t('The film is not here right now. Come back a little later.')}</p>{/if}
{#if src}
  <!-- svelte-ignore a11y_media_has_caption (the words are in the picture) -->
  <video bind:this={film} {src} poster={still ?? undefined} controls playsinline preload="metadata" onloadedmetadata={ready} ontimeupdate={along}
    onplay={() => { host.ride('stop').catch(() => {}); host.awake(true); }} onpause={() => host.awake(false)} onended={() => { from = s.at = 0; host.awake(false); }} onerror={() => (broke = true)}></video>
  {#if broke}<p class="warn" role="alert">{t('The film stopped. Check the connection and try again.')}</p><button class="btn wide" onclick={() => { broke = false; playOn = true; from = s.at; film?.load(); }}>{t('Try again')}</button>{/if}
{/if}
<div class="seg" role="group" aria-label={t('Voices')}>{#each VOICES as [k, name] (k)}<button aria-pressed={s.lang === k} onclick={() => speak(k)}>{name}</button>{/each}</div>
<p class="note">{t('The words at the foot of the picture are English in both. It uses about 180 MB, so Wi-Fi is best.')}</p>
<p class="note">{t('It shows the cross, with blood. Watch it yourself before you show it to small children.')}</p>
<button class="btn soft wide" onclick={async () => { if (await host.share(`${t('Who then is this?')}\n${host.site}sight/whothen`)) sent = true; }}>{sent ? t('Copied or sent.') : t('Send it to someone')}</button>
<h3>{t('Where the name comes from')}</h3>
<Ref at="MRK 4:41" />

<style>
  video { display: block; width: 100%; aspect-ratio: 16 / 9; background: #000; border-radius: 14px; margin: 12px 0; }
  h3 { margin: 28px 0 8px; }
</style>
