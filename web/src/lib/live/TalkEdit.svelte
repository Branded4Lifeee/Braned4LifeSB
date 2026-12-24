<script lang="ts">
  // The page of a sermon, to put right before anyone sees it: its words, where
  // each point begins, and the three moments to share.
  import { t } from '../i18n/index.svelte';
  import type { Book } from '../data';
  import { spoken, resolveRef } from '../refs';
  import { clock, plainRef } from './api';
  import type { TalkForm } from './pulpit.svelte';

  let { form = $bindable(), sound, churches, books, changed = () => {} }: { form: TalkForm; sound: string; churches: { id: string; name: string }[]; books: Book[]; changed?: () => void } = $props();
  let audio: HTMLAudioElement;
  let now = $state(0);
  let playing = $state('');
  let until = 0;
  function hear(key: string, from: number, to = Infinity) {
    if (playing === key) return audio.pause();
    audio.currentTime = from;
    until = to;
    playing = key;
    void audio.play().catch(() => (playing = ''));
  }
  const say = (ref: string | null) => (ref ? spoken(plainRef(ref), books) : '');
  /** A typed passage as the server keeps it. */
  function code(text: string): string | null {
    const p = resolveRef(text, books);
    const b = p && books.find((x) => x.id === p.book);
    if (!p || !b) return null;
    const to = /[–—-]\s*(\d+)$/.exec(text.trim())?.[1];
    return `${b.code}.${p.chapter}${p.verse ? `.${p.verse}${to && Number(to) > p.verse ? `-${to}` : ''}` : ''}`;
  }
  let verse = $state('');
  let wrong = $state(false);
  function addVerse() {
    const ref = code(verse);
    wrong = !ref;
    if (!ref) return;
    form.verses.push({ ref, why: '' });
    verse = '';
    changed();
  }
  const move = (o: { from: number; to: number }, end: 'from' | 'to', by: number) => {
    o[end] = Math.max(0, Math.min(form.secs, o[end] + by));
    if (o.to - o.from < 5) o[end === 'from' ? 'from' : 'to'] -= by;
    if (o.to - o.from > 90) o[end === 'from' ? 'to' : 'from'] += by;
    changed();
  };
</script>

<audio bind:this={audio} src={sound} preload="metadata" ontimeupdate={() => { now = audio.currentTime; if (now >= until) audio.pause(); }} onpause={() => (playing = '')}></audio>

<div oninput={changed} role="group" aria-label={t('The page')}>
  <label class="field">{t('Title')}<input bind:value={form.title} maxlength="120" /></label>
  <div class="line"><label class="field grow">{t('Who preached')}<input bind:value={form.by} maxlength="60" /></label><label class="field grow">{t('Day')}<input type="date" bind:value={form.date} /></label></div>
  <label class="field">{t('In one sentence')}<textarea bind:value={form.idea} maxlength="600" rows="2"></textarea></label>
  <label class="field">{t('Main passage')}<input value={say(form.passage)} onchange={(e) => { form.passage = code(e.currentTarget.value); e.currentTarget.value = say(form.passage); changed(); }} maxlength="40" /></label>
  {#if churches.length}<label class="field">{t('On which church page?')}<select bind:value={form.church} onchange={changed}><option value={null}>{t('None, only its own link')}</option>{#each churches as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>{/if}

  <h2>{t('The outline')}</h2>
  {#each form.points as p, i (p)}
    <div class="card">
      <div class="line top"><button type="button" class="ghost small" onclick={() => hear(`p${i}`, p.at)}>{playing === `p${i}` ? '❚❚' : '▶'} {clock(p.at)}</button>{#if playing === `p${i}`}<button type="button" class="ghost small" onclick={() => { p.at = Math.floor(now); changed(); }}>{t('It begins here')} ({clock(now)})</button>{/if}<button type="button" class="link" onclick={() => { form.points.splice(i, 1); changed(); }}>{t('Remove')}</button></div>
      <label class="field">{t('Point')}<input bind:value={p.title} maxlength="140" /></label>
      <label class="field">{t('What was said')}<textarea bind:value={p.says} maxlength="700" rows="3"></textarea></label>
      <label class="field">{t('Passage')}<input value={say(p.ref)} onchange={(e) => { p.ref = code(e.currentTarget.value); e.currentTarget.value = say(p.ref); changed(); }} maxlength="40" /></label>
    </div>
  {/each}
  {#if form.points.length < 12}<p><button type="button" class="ghost small" onclick={() => { form.points.push({ title: '', says: '', ref: null, at: Math.floor(now) }); changed(); }}>{t('Add a point')}</button></p>{/if}

  <h2>{t('Verses')}</h2>
  {#each form.verses as v, i (v)}<div class="verse"><strong class="ref">{say(v.ref)}</strong><input bind:value={v.why} maxlength="240" aria-label={t('How it was used')} placeholder={t('How it was used')} /><button type="button" class="link" onclick={() => { form.verses.splice(i, 1); changed(); }}>{t('Remove')}</button></div>{/each}
  <div class="line"><input bind:value={verse} oninput={() => (wrong = false)} placeholder={t('John 3:16')} aria-label={t('Verse')} maxlength="40" /><button type="button" class="ghost small" disabled={!verse.trim()} onclick={addVerse}>{t('Add')}</button></div>
  {#if wrong}<p class="bad">{t('No verse like that was found. Write it as John 3:16.')}</p>{/if}

  {#if form.clips.length}
    <h2>{t('Moments to share')}</h2>
    {#each form.clips as c, i (c)}
      <div class="card">
        <div class="line top"><button type="button" class="ghost small" onclick={() => hear(`c${i}`, c.from, c.to)}>{playing === `c${i}` ? '❚❚' : '▶'} {clock(c.from)} – {clock(c.to)}</button><button type="button" class="link" onclick={() => { form.clips.splice(i, 1); changed(); }}>{t('Remove')}</button></div>
        <label class="field">{t('Title')}<input bind:value={c.title} maxlength="140" /></label>
        <label class="field">{t('Its words, as they show on the video')}<textarea bind:value={c.says} maxlength="1400" rows="3"></textarea></label>
        <div class="line"><span class="quiet">{t('Start')}</span><button type="button" class="ghost small" onclick={() => move(c, 'from', -2)} aria-label={t('Start two seconds earlier')}>−2</button><button type="button" class="ghost small" onclick={() => move(c, 'from', 2)} aria-label={t('Start two seconds later')}>+2</button><span class="quiet">{t('End')}</span><button type="button" class="ghost small" onclick={() => move(c, 'to', -2)} aria-label={t('End two seconds earlier')}>−2</button><button type="button" class="ghost small" onclick={() => move(c, 'to', 2)} aria-label={t('End two seconds later')}>+2</button></div>
      </div>
    {/each}
  {/if}
</div>

<style>
  .grow { flex: 1 1 180px; }
  .top { margin-bottom: 12px; } .top .link { margin-inline-start: auto; }
  .verse { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; margin-bottom: 10px; }
  @media (max-width: 560px) { .verse { grid-template-columns: 1fr auto; } .verse input { grid-column: 1 / -1; grid-row: 2; } }
</style>
