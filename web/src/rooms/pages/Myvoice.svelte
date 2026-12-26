<script lang="ts">
  // Your own voice saying a verse, round and round, for the car.
  import { onDestroy } from 'svelte';
  import { host, isoDay, named, t, tongue, wordsOf } from '../host';
  import { heart } from '../heart';
  import PickVerse from '../parts/PickVerse.svelte';
  import Recorder from '../parts/Recorder.svelte';
  const s = heart();
  let making = $state('');
  let failed = $state(false);
  let sure = $state('');
  let playing = $state<string[]>([]);
  let now = $state('');
  let sound: HTMLAudioElement | null = null;
  let url = '';
  let gap: ReturnType<typeof setTimeout> | undefined;
  const refs = $derived(Object.keys(s.voice));
  async function done(file: Blob, secs: number) {
    const id = `heart-${Date.now()}`;
    try { await host.keep(id, file); } catch { failed = true; return; }
    const old = s.voice[making]?.id;
    s.voice[making] = { id, secs, day: isoDay() };
    s.at = making;
    if (old) await host.drop(old).catch(() => {});
    making = '';
    failed = false;
    scrollTo(0, 0);
  }
  async function loop(list: string[]) {
    stop();
    playing = list;
    host.awake(true);
    await next(0);
  }
  async function next(i: number) {
    const list = playing;
    if (!list.length) return;
    const ref = list[i % list.length];
    const file = await host.kept(s.voice[ref].id);
    if (playing !== list) return;
    if (!file) { failed = true; return stop(); }
    now = ref;
    URL.revokeObjectURL(url);
    url = URL.createObjectURL(file);
    sound ??= new Audio();
    sound.src = url;
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: named(ref), artist: t('Your own voice') });
    // A breath, so that you can say it back.
    sound.onended = () => (gap = setTimeout(() => void next(i + 1), 900));
    void sound.play().catch(stop);
  }
  function stop() { clearTimeout(gap); sound?.pause(); playing = []; now = ''; host.awake(false); }
  async function remove(ref: string) {
    if (sure !== ref) return void (sure = ref);
    stop();
    await host.drop(s.voice[ref].id).catch(() => {});
    delete s.voice[ref];
    sure = '';
  }
  onDestroy(() => { stop(); URL.revokeObjectURL(url); });
</script>

{#if making}
  <h2 lang={tongue()}>{named(making)}</h2>
  <blockquote lang={tongue()}>{#await wordsOf(making) then w}{w}{/await}</blockquote>
  <div class="card"><Recorder {done} /></div>
  <p class="note">{t('Say the verse, then its name. Say it the way you would say it to a friend.')}</p>
  {#if failed}<p class="warn" role="alert">{t('There was no room to keep that recording on this device.')}</p>{/if}
  <button class="btn soft wide" onclick={() => (making = '')}>{t('Another verse')}</button>
{:else}
  <div class="hero"><img src={host.art(15, true)} alt="" /><h2>{t('Learn it from your own mouth')}</h2><p>{t('Record a verse once. Then let it go round in the car, the shop or the shower.')}</p></div>
  {#if refs.length}
    <button class="btn wide" onclick={() => (playing.length ? stop() : loop(refs))}>{playing.length ? t('Stop') : refs.length > 1 ? t('Play them all on loop') : t('Play it on loop')}</button>
    <ul>
      {#each refs as ref (ref)}
        <li class:on={now === ref}>
          <button class="play" onclick={() => (now === ref && playing.length === 1 ? stop() : loop([ref]))} aria-label={now === ref ? t('Stop') : t('Play {name}', { name: named(ref) })}><svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><path d={now === ref ? 'M6 6h12v12H6z' : 'M8 5l12 7-12 7z'} /></svg></button>
          <span><strong lang={tongue()}>{named(ref)}</strong><small>{t('{n} seconds', { n: s.voice[ref].secs })}</small></span>
          <button class="less" onclick={() => (making = ref)}>{t('Record again')}</button>
          <button class="less" onclick={() => remove(ref)}>{sure === ref ? t('Tap again to delete') : t('Delete')}</button>
        </li>
      {/each}
    </ul>
    {#if failed}<p class="warn" role="alert">{t('This recording is not on this device.')}</p>{/if}
  {/if}
  <PickVerse chosen={(ref) => { stop(); failed = false; making = ref; scrollTo(0, 0); }} />
  <p class="note">{t('The recording stays on this device. It is not in your backup, and it is sent to no one.')}</p>
{/if}

<style>
  blockquote { margin: 0 0 var(--space-4); font: clamp(1.4rem, 6vw, 1.9rem)/1.42 var(--reading-font); text-wrap: pretty; }
  ul { list-style: none; margin: var(--space-4) 0; padding: 0; display: grid; gap: 10px; }
  li { display: grid; grid-template-columns: auto 1fr; gap: 4px 14px; align-items: center; padding: 12px; border-radius: 18px; border: 1px solid var(--line); background: var(--surface); }
  li.on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, var(--surface)); }
  li span { display: grid; } strong { font: 600 1.25rem var(--reading-font); } small { color: var(--muted); }
  .play { display: grid; place-items: center; width: 60px; height: 60px; border: 0; border-radius: 50%; background: var(--accent); color: var(--base); cursor: pointer; }
  .less { min-height: 44px; border: 0; background: none; color: var(--muted); font: 0.95rem var(--ui-font); text-align: start; cursor: pointer; text-decoration: underline; text-underline-offset: 4px; }
</style>
