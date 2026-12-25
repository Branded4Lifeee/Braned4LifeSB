<script lang="ts">
  // What a listener sees of the sermon in my language: the newest words large,
  // the older ones above them, and real verses set apart.
  import { onDestroy, tick, untrack } from 'svelte';
  import { t, lang } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import type { Place } from '../settings.svelte';
  import { live } from './room.svelte';
  import { hasVoice, setAloud, setBooks, speakIn, stopTongue, tongue, tongueMB, TONGUES, work, type Tongue } from './tongue.svelte';

  let { saying, books, go }: { saying: boolean; books: Book[]; go: (p: Place) => void } = $props();
  const KEY = 'b4l.tongue';
  const known = (v: string | null): Tongue | null => TONGUES.find(([k]) => k === v)?.[0] ?? null;

  untrack(() => {
    setBooks(books);
    let was: string | null = null;
    try {
      was = localStorage.getItem(KEY);
    } catch {
      /* private mode */
    }
    void speakIn(known(was) ?? known(lang.code) ?? 'en');
  });
  onDestroy(stopTongue);

  function choose(to: Tongue) {
    try {
      localStorage.setItem(KEY, to);
    } catch {
      /* private mode */
    }
    void speakIn(to);
  }

  $effect(() => {
    void live.lines.length;
    untrack(() => void work());
  });

  let box: HTMLElement | undefined = $state();
  let stay = false;
  $effect(() => {
    void tongue.lines.length;
    // Someone reading back is left where they are.
    if (!stay) void tick().then(() => box?.scrollTo({ top: box.scrollHeight, behavior: 'smooth' }));
  });
</script>

<section class="card">
  <div class="line head">
    <h3>{t('The sermon in your language')}</h3>
    <select value={tongue.to} aria-label={t('Language')} onchange={(e) => choose(e.currentTarget.value as Tongue)}>
      {#each TONGUES as [k, name] (k)}<option value={k}>{name}</option>{/each}
    </select>
  </div>

  {#if tongue.state === 'ask'}
    <p>{t('This phone can translate by itself, once it has fetched the language.')}</p>
    <button class="go" onclick={() => void speakIn(tongue.to, true)}>{t('Fetch it ({n} MB)', { n: tongueMB(tongue.to) })}</button>
  {:else if tongue.state === 'fetching'}<p role="status">{t('Fetching… {n}%', { n: Math.round(tongue.got * 100) })}</p>
  {:else if tongue.state === 'waking'}<p role="status">{t('Waking up…')}</p>
  {:else if tongue.state === 'failed'}
    <p class="bad" role="alert">{t('The language could not be opened on this phone. You can still read the English.')}</p>
    <div class="line"><button class="ghost small" onclick={() => void speakIn(tongue.to, true)}>{t('Try again')}</button><button class="ghost small" onclick={() => choose('en')}>English</button></div>
  {:else}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="words" bind:this={box} lang={tongue.to} tabindex="0" role="log" aria-label={t('The sermon in your language')} onscroll={() => box && (stay = box.scrollHeight - box.scrollTop - box.clientHeight > 160)}>
      {#each tongue.lines as l (l.n)}
        <div class="one">
          {#each l.parts as p, i (i)}
            {#if p.k === 'verse'}<button class="verse" onclick={() => go(p.place)}><b>{p.label}</b>{p.text}</button>{:else}<p>{p.text}</p>{/if}
          {/each}
        </div>
      {:else}<p class="quiet" lang={lang.code}>{saying ? t('Listening. The words come a few seconds after they are spoken.') : t('Nothing has been said yet.')}</p>{/each}
    </div>
    <div class="line">
      {#if hasVoice(tongue.to)}<button class="ghost small" aria-pressed={tongue.aloud} onclick={() => setAloud(!tongue.aloud)}>{tongue.aloud ? t('Stop saying it') : t('Say it in my ear')}</button>{/if}
      {#if !saying && live.lines.length}<span class="quiet">{t('The words have stopped for now.')}</span>{/if}
    </div>
    <p class="note">{tongue.to === 'en' ? t('Written down by a computer as it was spoken, so some words will be wrong.') : t('A computer translated this on your phone, so some of it will be wrong. The verses set apart are from a real Bible in your language.')}</p>
  {/if}
</section>

<style>
  .head { margin-bottom: 12px; }
  .head h3 { flex: 1 1 200px; margin: 0; }
  .lv .head select, .head select { flex: 0 1 150px; }
  .words { display: grid; gap: 14px; max-height: min(58vh, 520px); margin: 0 0 12px; padding: 4px 2px 10px; overflow-y: auto; overscroll-behavior: contain; font-family: var(--reading-font); font-size: 1.12rem; line-height: 1.45; color: color-mix(in srgb, var(--text) 66%, transparent); }
  .words p { margin: 0; }
  .one { display: grid; gap: 10px; }
  .one:last-child { color: var(--text); font-size: 1.42rem; line-height: 1.38; }
  .verse { display: grid; gap: 4px; width: 100%; padding: 14px 16px; border: 0; border-radius: 16px; background: color-mix(in srgb, var(--accent) 15%, var(--base)); color: var(--text); font: inherit; text-align: start; cursor: pointer; }
  .verse b { color: var(--accent); font-family: var(--ui-font, inherit); font-size: 0.86rem; }
  .note { margin: 10px 0 0 !important; font-size: 0.86rem; color: var(--muted); }
</style>
