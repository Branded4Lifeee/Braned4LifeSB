<script lang="ts">
  // The verse detective: say what you half remember. Verses that share your
  // words come up at once, two questions narrow them, and Siege can take over.
  import { t, msg } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import type { Place } from '../../settings.svelte';
  import { placeName } from '../../refs';
  import { findVerses, fromId, terms, verseTexts } from '../../search';
  import { ask, newConversation, openSiege, siege } from '../../siege/siege.svelte';
  import { factsOf, READING, voicesOf } from '../page';
  let { books, go }: { books: Book[]; go: (p: Place) => void } = $props();
  type Suspect = Place & { verse: number; text: string; score: number; voice: string };
  let words = $state('');
  let suspects = $state<Suspect[] | null>(null);
  let looking = $state(false);
  let part: 'old' | 'gospels' | 'new' | null = $state(null);
  let who: 'g' | 'j' | 'x' | null = $state(null);
  const PARTS = [['old', msg('Old Testament')], ['gospels', msg('The Gospels')], ['new', msg('After the Gospels')]] as const;
  const WHO = [['g', msg('God')], ['j', msg('Jesus')], ['x', msg('Someone else')]] as const;
  // Words that say nothing about the verse, and words this Bible says another
  // way (lib/page/siege_pages.dart in the app has the same).
  const EMPTY = new Set(['something', 'someone', 'about', 'getting', 'verse', 'bible', 'thing', 'where', 'that', 'the', 'like', 'says', 'said', 'say']);
  const OTHER: Record<string, string> = { tired: 'weary', scared: 'afraid', worry: 'anxious', worried: 'anxious', happy: 'joy', sad: 'sorrow', kid: 'children', kids: 'children', forever: 'eternal' };
  async function look() {
    looking = true;
    [part, who] = [null, null];
    // Any verse with some of the words counts, and more of them counts for more.
    const mine = [...new Set(terms(words).filter((w) => w.length > 2 && !EMPTY.has(w)).flatMap((w) => (OTHER[w] ? [w, OTHER[w]] : [w])))].slice(0, 10);
    const score = new Map<number, number>();
    await Promise.all(mine.map(async (w) => {
      const { ids } = await findVerses(w).catch(() => ({ ids: [] as number[] }));
      const weight = Math.log(60000 / (1 + ids.length));
      for (const id of ids) score.set(id, (score.get(id) ?? 0) + weight);
    }));
    const best = [...score].filter(([id]) => id < 82e7).sort((a, b) => b[1] - a[1]).slice(0, 60);
    const [texts, voices] = await Promise.all([verseTexts(best.map(([id]) => id)), voicesOf()]);
    suspects = await Promise.all(best.map(async ([id, n]) => {
      const p = fromId(id);
      const said = (await factsOf(p.book, p.chapter).catch(() => ({ s: undefined }))).s?.find((x) => x[0] === p.verse);
      return { ...p, text: texts.get(id) ?? '', score: n, voice: said ? (voices[said[3]]?.[1] ?? '') : '' };
    }));
    looking = false;
  }
  const left = $derived((suspects ?? []).filter((s) => (!part || (part === 'old' ? s.book < 55 : part === 'gospels' ? s.book < 59 && s.book > 54 : s.book > 58)) && (!who || (who === 'x' ? s.voice !== 'g' && s.voice !== 'j' : s.voice === who))));
  function hand() {
    newConversation();
    openSiege(null);
    void ask(READING.siege.detective.replace('{words}', () => words.trim()));
  }
</script>

<p class="intro">{t('Type whatever you remember, even if it is wrong. “Something about eagles and not getting tired.”')}</p>
<form onsubmit={(e) => (e.preventDefault(), void look())}>
  <textarea bind:value={words} rows="3" maxlength="400" aria-label={t('What you remember')} placeholder={t('What you remember')}></textarea>
  <button class="main" disabled={!words.trim() || looking}>{looking ? t('Looking…') : t('Start looking')}</button>
</form>
{#if suspects}
  <h2>{t('{n} suspects', { n: left.length })}</h2>
  <p class="ask">{t('Where do you think it was?')}</p>
  <div class="chips">{#each PARTS as [k, name] (k)}<button aria-pressed={part === k} onclick={() => (part = part === k ? null : k)}>{t(name)}</button>{/each}</div>
  <p class="ask">{t('Who was speaking?')}</p>
  <div class="chips">{#each WHO as [k, name] (k)}<button aria-pressed={who === k} onclick={() => (who = who === k ? null : k)}>{t(name)}</button>{/each}</div>
  {#if siege.on}<button class="hand" disabled={siege.busy} onclick={hand}><strong>{t('Hand the case to Siege')}</strong><span>{t('It asks you one question at a time until it is found')}</span></button>{/if}
  {#each left.slice(0, 12) as s (`${s.book}.${s.chapter}.${s.verse}`)}
    <figure><blockquote lang="en">{s.text}</blockquote><button class="link" onclick={() => go(s)}>{placeName(s, books)}</button></figure>
  {:else}<p>{t('Nothing fits. Take one of your answers away, or try other words.')}</p>{/each}
{/if}

<style>
  form { display: grid; gap: 10px; }
  textarea { box-sizing: border-box; width: 100%; padding: 16px 18px; border: 1px solid color-mix(in srgb, var(--accent) 26%, var(--line)); border-radius: 20px; background: var(--raised); color: var(--text); font: 1.15rem / 1.5 var(--reading-font); resize: vertical; }
  .main { min-height: 56px; border: 0; border-radius: 28px; background: var(--accent); color: var(--base); font: 600 1.05rem var(--ui-font); cursor: pointer; }
  .main:disabled { opacity: 0.45; }
  .ask { margin: 14px 0 0; font: 1.12rem var(--reading-font); }
  .hand { display: grid; gap: 2px; width: 100%; margin: 14px 0 20px; padding: 16px 20px; border: 1px solid var(--accent); border-radius: 20px; background: color-mix(in srgb, var(--accent) 12%, var(--surface)); color: var(--text); font: inherit; text-align: left; cursor: pointer; }
  .hand strong { font: 500 1.16rem var(--reading-font); }
  .hand span { color: var(--muted); font-size: 0.94rem; }
  figure { margin: 0 0 16px; }
  blockquote { margin: 0; font: 1.12rem / 1.6 var(--reading-font); }
  figure .link { min-height: 40px; }
</style>
