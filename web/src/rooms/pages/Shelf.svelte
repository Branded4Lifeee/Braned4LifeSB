<script lang="ts">
  // Stories in a parent's own voice, on this phone, for any night. A child sees
  // only the covers.
  import { host, isoDay, recall, t, tongue, type Story } from '../host';
  import { clock, dad, pack, type Tape } from '../dads';
  import Listen from '../parts/Listen.svelte';
  import PackIn from '../parts/PackIn.svelte';
  import Recorder from '../parts/Recorder.svelte';
  const s = dad();
  let stories = $state<Story[]>([]);
  host.stories().then((x) => (stories = x)).catch(() => {});
  // What a relative recorded in "Grandma reads tonight" stands on the same shelf.
  const sent = (recall<{ tapes?: { id: string; by: string; story: string }[] }>('tonight', {}).tapes ?? []).map((x): Tape => ({ id: x.id, by: x.by, title: '', story: x.story, secs: 0, day: '' }));
  const all = $derived([...s.shelf, ...sent]);
  const named = (x: Tape) => x.title || stories.find((y) => y.id === x.story)?.title || t('A story');
  const cover = (x: Tape) => (x.story ? host.storyArt(x.story) : host.art(61, true));
  let step = $state<'' | 'choose' | 'record'>('');
  let story = $state('');
  let title = $state('');
  let failed = $state('');
  let playing = $state<Tape | null>(null);
  let child = $state(host.kids);
  let sure = $state('');
  let busy = $state(false);
  const S = $derived(stories.find((x) => x.id === story));
  async function done(file: Blob, secs: number) {
    const id = `dad-${Date.now()}`;
    try { await host.keep(id, file); } catch { return void (failed = t('There was no room to keep that recording on this device.')); }
    s.shelf = [{ id, by: s.by.trim(), title: story ? '' : title.trim(), story, secs, day: isoDay() }, ...s.shelf];
    step = ''; story = title = failed = '';
    scrollTo(0, 0);
  }
  async function remove(x: Tape) {
    if (sure !== x.id) return void (sure = x.id);
    await host.drop(x.id).catch(() => {});
    s.shelf = s.shelf.filter((y) => y.id !== x.id);
  }
  async function send() {
    busy = true; failed = '';
    try { await host.shareFile(await pack({ kind: 'shelf', by: s.by.trim(), child: '' }, s.shelf.map((x) => ({ ...x, title: named(x) }))), 'Dads-shelf.b4l'); } catch { failed = t('The file could not be made. Try again.'); }
    busy = false;
  }
</script>

{#if playing}<Listen id={playing.id} title={named(playing)} by={playing.by ? t('{name} reads', { name: playing.by }) : ''} pic={cover(playing)} close={() => (playing = null)} />{/if}

{#if child}
  {#if all.length}
    <h2 class="ask">{t('Which one tonight?')}</h2>
    <div class="covers">{#each all as x (x.id)}<button onclick={() => (playing = x)}><img src={cover(x)} alt="" /><strong lang={x.story ? 'en' : undefined}>{named(x)}</strong></button>{/each}</div>
  {:else}<p class="gone">{t('No stories yet. Ask your dad to record one.')}</p>{/if}
  {#if !host.kids}<button class="btn soft wide" onclick={() => (child = false)}>{t('Back to the grown-up side')}</button>{/if}
{:else if step === 'choose'}
  <h2>{t('What will you read?')}</h2>
  <form class="card" onsubmit={(e) => { e.preventDefault(); if (title.trim()) { story = ''; step = 'record'; scrollTo(0, 0); } }}>
    <strong>{t('A story of your own')}</strong><span class="note">{t('The day they were born. The dog you had. How you met God.')}</span>
    <input type="text" bind:value={title} maxlength="80" aria-label={t('What is it called?')} placeholder={t('What is it called?')} />
    <button class="btn" disabled={!title.trim()}>{t('Record this one')}</button>
  </form>
  <h2>{t('Or one from the Bible, with the words to read')}</h2>
  <div class="cards two" lang={tongue()}>{#each stories as x (x.id)}<button class="card" onclick={() => { story = x.id; step = 'record'; scrollTo(0, 0); }}><img class="thumb" src={host.storyArt(x.id)} alt="" loading="lazy" /><strong>{x.title}</strong></button>{/each}</div>
  <button class="btn soft wide" onclick={() => (step = '')}>{t('Back')}</button>
{:else if step === 'record'}
  <h2 lang={S ? 'en' : undefined}>{S?.title ?? title}</h2>
  <label>{t('What do they call you?')}<input type="text" bind:value={s.by} maxlength="40" placeholder={t('Dad, Papa, Mom…')} /></label>
  <div class="sticky card mic"><Recorder {done} /></div>
  {#if failed}<p class="warn" role="alert">{failed}</p>{/if}
  {#if S}<div class="tale" lang={tongue()}><img class="thumb" src={host.storyArt(S.id)} alt="" />{#each S.frames as f}<p>{f}</p>{/each}</div>
  {:else}<p class="lead">{t('Tell it the way you would at the side of the bed. Mistakes are fine. They will listen for your voice, not for your reading.')}</p>{/if}
  <button class="btn soft wide" onclick={() => (step = 'choose')}>{t('Choose a different story')}</button>
{:else}
  {#if !s.shelf.length}<div class="hero"><img src={host.art(61, true)} alt="" /><h2>{t('Record it once. They can hear it any night.')}</h2><p>{t('Your stories in your voice, on this phone, with no internet needed.')}</p></div>{/if}
  <button class="btn wide" onclick={() => { step = 'choose'; scrollTo(0, 0); }}>{t('Record a story')}</button>
  {#if all.length}
    <button class="btn soft wide top" onclick={() => { child = true; scrollTo(0, 0); }}>{t('Hand it to your child')}</button>
    <h2>{t('On the shelf')}</h2>
    <ul>{#each all as x (x.id)}<li>
      <button class="play" onclick={() => (playing = x)}><img src={cover(x)} alt="" /><span><strong lang={x.story ? 'en' : undefined}>{named(x)}</strong><small>{[x.by, x.secs ? clock(x.secs) : ''].filter(Boolean).join(' · ')}</small></span></button>
      {#if s.shelf.includes(x)}<button class="less" onclick={() => remove(x)}>{sure === x.id ? t('Tap again to delete') : t('Delete')}</button>{/if}
    </li>{/each}</ul>
  {/if}
  <h2>{t('On another phone too')}</h2>
  <p class="lead">{t('Send the shelf to the phone your child uses. It goes as one file, by message, by email or from phone to phone. This site never sees it.')}</p>
  {#if s.shelf.length}<button class="btn wide" disabled={busy} onclick={send}>{busy ? t('Making the file…') : t('Send the shelf')}</button>{/if}
  <PackIn {s} done={() => scrollTo(0, 0)} />
  {#if failed}<p class="warn" role="alert">{failed}</p>{/if}
  <p class="note">{t('The recordings stay on your family’s phones. They are not in your backup, so keep the file you send.')}</p>
{/if}

<style>
  .top { margin-top: 10px; }
  .ask { text-align: center; font-size: 1.8rem; }
  form.card { gap: 10px; }
  form .note { margin: 0; }
  .mic :global(.rec) { margin: 0; }
  .tale p { font: 1.25rem/1.6 var(--reading-font); }
  .covers { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; margin-bottom: var(--space-5); }
  .covers button { position: relative; aspect-ratio: 3 / 4; padding: 0; border: 0; border-radius: 22px; overflow: hidden; background: #0b0908; cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .covers button:active, .play:active { transform: scale(0.98); }
  .covers img { width: 100%; height: 100%; object-fit: cover; }
  .covers strong { position: absolute; inset: auto 0 0; padding: 46px 14px 14px; background: linear-gradient(to top, rgb(11 9 8 / 0.95) 30%, transparent); color: #fff7e6; font: 600 1.25rem/1.15 var(--reading-font); text-align: start; text-wrap: balance; }
  ul { list-style: none; margin: var(--space-3) 0; padding: 0; display: grid; gap: 10px; }
  li { display: grid; grid-template-columns: 1fr auto; align-items: center; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); overflow: hidden; }
  .play { display: flex; gap: 14px; align-items: center; min-width: 0; padding: 10px; border: 0; background: none; color: inherit; text-align: start; cursor: pointer; transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1); }
  .play img { width: 76px; height: 76px; border-radius: 12px; object-fit: cover; flex: none; }
  .play span { display: grid; gap: 2px; min-width: 0; } .play strong { font: 600 1.18rem/1.2 var(--reading-font); } small { color: var(--muted); font-size: 0.92rem; }
  .less { min-height: 48px; padding: 0 16px; border: 0; background: none; color: var(--muted); font: 0.95rem var(--ui-font); text-decoration: underline; text-underline-offset: 4px; cursor: pointer; }
</style>
