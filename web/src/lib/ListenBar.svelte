<script lang="ts">
  import { msg, t } from './i18n/index.svelte';
  // The player (lib/voice/mini_player.dart and voice_sheet.dart): play or
  // pause, who reads, how fast, and where it is.
  import type { Book } from './data';
  import { settings } from './settings.svelte';
  import { listen, VOICES, pause, resume, close, setSpeed, setVoice, pauseMusic, playMusic } from './listen.svelte';
  import { setCinema } from './sound/cinema';
  import { hasScene } from './sound/scenes';

  let { books }: { books: Book[] } = $props();
  let choosing = $state(false);
  const SOUNDS = [
    ['off', msg('Off')],
    ['subtle', msg('Subtle')],
    ['dramatic', msg('Dramatic')],
  ] as const;
  const scene = $derived.by(() => {
    const p = listen.place;
    const b = p && books.find((x) => x.id === p.book);
    return !!(b && p && hasScene(b.code, p.chapter));
  });
  const SPEEDS = [0.75, 1, 1.25, 1.5];
  const where = $derived.by(() => {
    const p = listen.place;
    const b = p && books.find((x) => x.id === p.book);
    return b && p ? `${b.name}${b.chapters > 1 ? ` ${p.chapter}` : ''}` : '';
  });
</script>

{#if listen.music && !listen.open}
  <section class="player" aria-label={t('Bible beats')}>
    <div class="row">
      <button class="play" aria-label={listen.music.playing ? t('Pause') : t('Play')} onclick={pauseMusic}>{listen.music.playing ? '❚❚' : '▶'}</button>
      <div class="what"><strong lang="en">{listen.music.name}</strong><span>{listen.music.id.startsWith('hymn-') ? t('Hymn finder') : t('Bible beats')}</span></div>
      <button class="small x" aria-label={t('Stop the music')} onclick={() => playMusic(null)}>×</button>
    </div>
  </section>
{/if}
{#if listen.open}
  <section class="player" aria-label={t('Reading aloud')}>
    {#if choosing}
      <div class="voices">
        <h2 id="cinema">{t('Cinema audio')}</h2>
        <p>{scene || settings.cinema === 'off' ? t('Waves, wind, fire and crowds that rise and fall with the verses.') : t('This chapter has only a quiet background.')}</p>
        <div class="speeds" role="radiogroup" aria-labelledby="cinema">
          {#each SOUNDS as [id, name] (id)}
            <button role="radio" aria-checked={settings.cinema === id} class:on={settings.cinema === id} onclick={() => setCinema(id)}>{t(name)}</button>
          {/each}
        </div>
        {#if listen.music}<button class="small" onclick={() => playMusic(null)}>{t('Stop the music')}</button>{/if}
        <h2 id="who">{t('Who reads')}</h2>
        <div class="list" role="radiogroup" aria-labelledby="who">
        {#each VOICES as v (v.id)}
          <button role="radio" aria-checked={settings.voice === v.id} class:on={settings.voice === v.id} onclick={() => ((choosing = false), setVoice(v.id))}>
            <strong>{t(v.name)}</strong><span>{t(v.about)}</span>
          </button>
        {/each}
        </div>
        <div class="speeds" role="radiogroup" aria-label={t('Speed')}>
          {#each SPEEDS as s}
            <button role="radio" aria-checked={settings.speed === s} class:on={settings.speed === s} onclick={() => setSpeed(s)}>{s}×</button>
          {/each}
        </div>
      </div>
    {/if}
    <div class="row">
      <button class="play" aria-label={listen.playing ? t('Pause') : t('Play')} onclick={() => (listen.playing ? pause() : resume())}>
        {#if listen.loading}<span class="spin" aria-hidden="true"></span>{:else}{listen.playing ? '❚❚' : '▶'}{/if}
      </button>
      <div class="what">
        <strong>{where}</strong>
        <span>{listen.problem || [listen.session && t(listen.session), listen.reader].filter(Boolean).join(' · ')}</span>
      </div>
      <button class="small" aria-expanded={choosing} onclick={() => (choosing = !choosing)}>{t('Voice and sound')}</button>
      <button class="small x" aria-label={t('Stop reading')} onclick={close}>×</button>
    </div>
  </section>
{/if}

<style>
  .player {
    position: fixed;
    left: 50%;
    bottom: calc(max(var(--space-3), env(safe-area-inset-bottom)) + 72px);
    transform: translateX(-50%);
    width: min(560px, calc(100vw - 2 * var(--space-3)));
    z-index: 19;
    padding: var(--space-2) var(--space-3);
    border-radius: 22px;
    border: 1px solid var(--line);
    background: color-mix(in srgb, var(--raised) 92%, transparent);
    backdrop-filter: blur(18px) saturate(1.4);
    -webkit-backdrop-filter: blur(18px) saturate(1.4);
    box-shadow: 0 12px 40px rgb(0 0 0 / 0.35);
    animation: up var(--dur-calm) var(--ease-out) both;
  }
  @keyframes up { from { opacity: 0; transform: translate(-50%, 20px); } }
  .row { display: flex; align-items: center; gap: var(--space-2); }
  .play { width: 48px; height: 48px; flex: none; border-radius: 50%; border: none; background: var(--accent); color: var(--base); font-size: 1rem; cursor: pointer; display: grid; place-items: center; }
  .spin { width: 18px; height: 18px; border-radius: 50%; border: 2px solid var(--base); border-right-color: transparent; animation: spin 800ms linear infinite; }
  @keyframes spin { to { transform: rotate(1turn); } }
  .what { flex: 1; display: grid; min-width: 0; }
  .what strong { font-family: var(--reading-font); }
  .what span { color: var(--muted); font-size: 0.85rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .small { min-height: 40px; padding: 0 var(--space-3); border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; font-size: 0.85rem; cursor: pointer; }
  .x { width: 40px; padding: 0; font-size: 1.2rem; }
  .voices { display: grid; gap: var(--space-1); max-height: 46vh; overflow-y: auto; padding-bottom: var(--space-2); margin-bottom: var(--space-2); border-bottom: 1px solid var(--line); }
  .voices h2 { margin: var(--space-2) 0 0; font: 600 1rem var(--reading-font); }
  .voices p { margin: 0; color: var(--muted); font-size: 0.85rem; }
  .list { display: grid; gap: var(--space-1); }
  .list > button { display: grid; text-align: left; padding: var(--space-2) var(--space-3); border-radius: 12px; border: 1px solid transparent; background: none; color: var(--text); font: inherit; cursor: pointer; }
  .list > button.on { border-color: var(--accent); }
  .list span { color: var(--muted); font-size: 0.85rem; }
  .speeds { display: flex; gap: var(--space-2); padding-top: var(--space-2); }
  .speeds button { flex: 1; min-height: 40px; border-radius: 999px; border: 1px solid var(--line); background: none; color: var(--text); font: inherit; cursor: pointer; }
  .speeds button.on { background: var(--accent); border-color: var(--accent); color: var(--base); font-weight: 600; }
</style>
