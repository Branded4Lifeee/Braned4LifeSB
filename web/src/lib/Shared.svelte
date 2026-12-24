<script lang="ts">
  // The page a /s/<id> link opens: it fetches what was shared and opens it in
  // its place. Anything after the # (a reading code) is passed along.
  import { t } from './i18n/index.svelte';
  import type { Book } from './data';
  import { href } from './route.svelte';
  import { at } from './base';
  import OpenInApp from './OpenInApp.svelte';
  import { fetchShare, markPublic, type Share } from './shares';
  import { follow, readBody, getStudy, stepName } from './studies';

  import Claims from '../rooms/parts/Claims.svelte';
  import { partsOf, type Checked } from '../rooms/parts/claims';
  import { chapter as loadChapter } from './data';
  import { give } from './daily';
  import type { Wall } from '../rooms/wall';
  import SharedSermon from './SharedSermon.svelte';
  import SharedService from './SharedService.svelte';
  import type { Place } from './settings.svelte';

  let { id, books, openStudy, go, openSermon, country, visit }: { country: string | null; visit: (view: string) => void; id: string; books: Book[]; openStudy: (id: string) => void; go: (p: Place) => void; openSermon: (id: string) => void } = $props();
  let following = $state(false);
  let busy = $state(false);
  const preview = $derived.by(() => {
    if (share?.kind !== 'study') return null;
    try {
      return readBody(books, share.body);
    } catch {
      return null;
    }
  });
  async function take() {
    if (!share) return;
    busy = true;
    if (!following) void markPublic(share.id, 'follow');
    const s = await follow(books, share);
    busy = false;
    openStudy(s.id);
  }
  const bookOf = (code: string) => books.find((b) => b.code === code);
  const nameOf = (ref: string) => {
    const p = partsOf(ref);
    return p ? `${bookOf(p.code)?.name.replace(/^Psalms$/, 'Psalm') ?? p.code} ${p.chapter}${p.from ? `:${p.from}${p.to! > p.from ? `–${p.to}` : ''}` : ''}` : ref;
  };
  async function wordsOf(ref: string) {
    const p = partsOf(ref);
    const b = p && bookOf(p.code);
    if (!p || !b) return '';
    const n = (label: string) => parseInt(label, 10);
    return (await loadChapter(b.id, p.chapter)).filter((v) => n(v.label) >= (p.from ?? 1) && n(v.label) <= (p.to ?? 3)).map((v) => v.english).join(' ');
  }
  function openRef(ref: string) {
    const p = partsOf(ref);
    const b = p && bookOf(p.code);
    if (p && b) go({ book: b.id, chapter: p.chapter, verse: p.from });
  }
  let share: Share | null = $state(null);
  // A wall and a prayer open in the rooms they were made in.
  const inRoom = $derived((share as Share | null)?.kind === 'wall' ? 'wall' : (share as Share | null)?.kind === 'prayer' ? 'tap' : null);
  function hand() {
    if (share?.kind === 'wall') give({ wall: { title: share.title, wall: share.body as Wall } });
    else if (share) give({ prayer: { title: share.title, text: (share.body as { text: string }).text } });
    return import('./Rooms.svelte');
  }
  let problem = $state('');

  $effect(() => {
    const want = id;
    share = null;
    problem = '';
    fetchShare(want).then(
      (s) => {
        if (want !== id) return;
        share = s;
        if (s.kind === 'study') void getStudy(`f-${s.id}`).then((had) => (following = !!had));
        // A reading list, notes or a plan: Yours offers to add it.
        if (s.kind === 'list' || s.kind === 'notes' || s.kind === 'plan') {
          location.replace(`${at('mine')}#s=${s.id}`);
          return;
        }
        if (s.kind === 'friend') {
          const b = s.body as { book: number; chapter: number };
          location.replace(href({ book: b.book, chapter: b.chapter }, books) + location.hash);
        }
      },
      (e) => (problem = e instanceof Error ? t(e.message) : t('Could not open the link. Check the connection and try again.')),
    );
  });
</script>

{#if inRoom}
  {#await hand() then { default: Rooms }}<Rooms page={inRoom} {books} {country} {go} back={() => visit(`make/${inRoom}`)} {visit} sabbath={() => {}} />{/await}
{:else}
<div class="pg">
  {#if problem}
    <h1>{t('Shared with you')}</h1>
    <p class="quiet" role="alert">{problem}</p>
  {:else if share && share.kind === 'study' && preview}
    <h1>{share.title}</h1>
    {#if preview.intro}<p class="intro">{preview.intro}</p>{/if}
    <p class="quiet">{t('A study of {n} passages, each with a note, to follow one at a time.', { n: preview.steps.length })}</p>
    <ol class="peek">
      {#each preview.steps.slice(0, 6) as s}<li>{stepName(books, s)}</li>{/each}
      {#if preview.steps.length > 6}<li class="quiet">…</li>{/if}
    </ol>
    <button class="go" disabled={busy || !preview.steps.length} onclick={take}>{following ? t('Open the study') : t('Follow this study')}</button>
    <p class="quiet small">{t('Following keeps a copy on this device, with your place in it. Nothing about you is sent to the person who shared it.')}</p>
    <OpenInApp path={`/s/${id}`} />
  {:else if share && share.kind === 'sermon' && typeof (share.body as { text?: unknown })?.text === 'string'}
    <SharedSermon {id} title={share.title} body={share.body as { date: string; text: string }} {books} {go} {openSermon} />
  {:else if share && share.kind === 'service'}
    <SharedService {id} title={share.title} body={share.body} {books} {go} />
  {:else if share && share.kind === 'check'}
    <h1>{share.title}</h1>
    <Claims claims={(share.body as { claims: Checked[] }).claims} words={wordsOf} name={nameOf} open={openRef} />
    <p class="quiet">{t('Siege, an AI trained on the Bible, weighed these claims. It can be mistaken: open the verses and read around them.')}</p>
  {:else if share && share.kind !== 'friend'}
    <h1>{share.title}</h1>
    <p class="quiet">{t('This version of the site cannot open this kind of link yet. Reload the page to get the newest version.')}</p>
  {:else}
    <p class="quiet">{t('Opening…')}</p>
  {/if}
</div>
{/if}

<style>
  .intro { font-style: italic; color: var(--muted); }
  .peek { color: var(--text); padding-left: 1.2em; }
  .small { font-size: 0.88rem; }
  .go { min-height: 48px; padding: 0 var(--space-5); border-radius: 999px; border: none; background: var(--accent); color: var(--base); font: inherit; font-weight: 600; cursor: pointer; margin-top: var(--space-3); }
</style>
