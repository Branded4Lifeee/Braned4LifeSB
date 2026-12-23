<script lang="ts">
  // Search in the screening room: pages come up as posters, and the words can
  // be looked for in the Bible itself.
  import Poster from './Poster.svelte';
  import { PICTURE, picture } from './rows';
  import { PAGES, fit, plain } from '../menu';
  import { t, msg } from '../i18n/index.svelte';

  let { open, search }: { open: (view: string) => void; search: (words: string) => void } = $props();
  let words = $state('');

  const DOORS: { title: string; pic: string; pages: string[] }[] = [
    { title: msg('I can’t sleep'), pic: 'd46', pages: ['now/night', 'listen/sleep', 'listen/whisper', 'listen/theater', 'life/sabbath', 'now/thanks'] },
    { title: msg('I’m afraid'), pic: 'd64', pages: ['now/sos', 'now/breathe', 'guide', 'listen/battle', 'prayer', 'live'] },
    { title: msg('For my kids'), pic: 'p437820', pages: ['stories', 'home/altar', 'home/tonight', 'home/draw', 'home/school', 'games', 'discover/coloring', 'home/doors'] },
    { title: msg('Take me there'), pic: 't06882', pages: ['maps', 'sight/then', 'world/stand', 'world/walk', 'world/road', 'world/temples', 'discover/city'] },
    { title: msg('Teach me'), pic: 'd61', pages: ['siege', 'guides', 'learn', 'paths', 'life/first', 'dictionary', 'world/kings', 'daily/check'] },
    { title: msg('Something to hear'), pic: 't05252', pages: ['sight/psalms', 'sight/scenes', 'radio', 'listen/hymns', 'listen/commute', 'listen/original'] },
  ];
  let door: (typeof DOORS)[number] | null = $state(null);
  const typed = $derived(words.trim());
  const found = $derived.by(() => {
    if (!typed) return door?.pages.filter((v) => PICTURE[v]) ?? [];
    const q = plain(typed);
    return PAGES.filter((p) => PICTURE[p.view])
      .map((p) => ({ view: p.view, n: Math.max(fit(t(p.title), typed) * 2, q.length > 1 && ` ${plain(p.also ?? '')}`.includes(` ${q}`) ? 7 : 0) }))
      .filter((x) => x.n > 2)
      .sort((a, b) => b.n - a.n)
      .slice(0, 12)
      .map((x) => x.view);
  });
  const nameOf = (v: string) => (v === 'siege' ? t('Ask Siege') : t(PAGES.find((p) => p.view === v)?.title ?? ''));
</script>

<div class="rm-find">
  <h1 class="rm-title big">{t('What do you need?')}</h1>
  <form class="rm-line" onsubmit={(e) => { e.preventDefault(); if (typed) search(typed); }}>
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.500 15.500 5 5" /></svg>
    <input type="search" bind:value={words} placeholder={t('Sleep, kings, bread, fear')} aria-label={t('Search everything')} autocomplete="off" enterkeyhint="search" />
  </form>
  {#if typed}<button class="rm-btn rm-wide" onclick={() => search(typed)}>{t('Search the Bible for “{words}”', { words: typed })}</button>{/if}
  {#if found.length}
    {#if !typed && door}<h2 class="rm-title">{t(door.title)}</h2>{/if}
    <div class="rm-grid">{#each found as v (v)}<Poster pic={PICTURE[v]} title={nameOf(v)} onclick={() => open(v)} />{/each}</div>
  {/if}
  {#if !typed}
    <h2 class="rm-title">{t('Start from here')}</h2>
    <div class="rm-doors">
      {#each DOORS.filter((d) => d !== door) as d (d.title)}
        <button class="rm-door" onclick={() => { door = d; scrollTo({ top: 0, behavior: 'instant' }); }}><img class:bw={d.pic[0] !== 'p'} src={picture(d.pic, true)} alt="" loading="lazy" decoding="async" /><b>{t(d.title)}</b></button>
      {/each}
    </div>
  {/if}
</div>
