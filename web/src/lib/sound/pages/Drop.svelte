<script lang="ts">
  // The daily drop: about five minutes each morning, made of the day's passage,
  // the devotional and its prayer.
  import { lang, t } from '../../i18n/index.svelte';
  import type { Book } from '../../data';
  import { devotional, type Devotional } from '../../devotional';
  import { placed } from '../../moments/say';
  import { resolveRef } from '../../refs';
  import { answerSteps, partSteps, refName, type Step } from '../told.svelte';
  import Told from '../Told.svelte';

  let { books }: { books: Book[] } = $props();
  let d = $state<Devotional | null>(null);
  let looked = $state(false);
  let open: Step[] | null = $state(null);
  $effect(() => {
    void devotional(lang.code).then((got) => ((d = got), (looked = true)));
  });
  const today = $derived(new Date().toLocaleDateString(lang.code, { weekday: 'long', month: 'long', day: 'numeric' }));

  async function start() {
    if (!d) return;
    const steps: Step[] = [{ say: `${t('Your daily drop.')} ${today}.`, wait: 1.2 }];
    const at = /^(.+?) (\d+)(?::(\d+)(?:-(\d+))?)?$/.exec(d.passage);
    const p = at && resolveRef(`${at[1]} ${at[2]}`, books);
    const book = p && books.find((b) => b.id === p.book);
    if (at && book) {
      const all = await partSteps([book.code, Number(at[2])], books);
      const [from, to] = [Number(at[3] ?? 0), Number(at[4] ?? at[3] ?? 999)];
      steps.push({ say: d.passage, wait: 0.6 }, ...all.filter((s) => { const n = parseInt(s.over?.split(':')[1] ?? ''); return !at[3] || (n >= from && n <= to); }), { say: d.title || d.passage, wait: 1.2 });
    }
    open = [...steps, ...(await answerSteps(d.text, books, (r) => refName(r, books)))];
  }
</script>

<p class="intro">{t('Five minutes for the morning: the passage, a thought and a prayer, over quiet music.')}</p>
{#if d}
  <article>
    <small>{today}</small>
    <h2>{d.title || d.passage}</h2>
    <p>{placed(d.passage, books)}</p>
    <button class="play" onclick={start}>{t('Listen')}</button>
  </article>
  <p class="note">{t('Written for today by Siege, an AI trained on the Bible, from the day’s passage. Check it against the verses, and talk it over with your church.')}</p>
{:else if looked}<p role="alert">{t('Today’s drop could not be fetched. Try again with a connection.')}</p>{/if}
{#if open}<Told label={t('Daily drop')} title={d?.title || d?.passage} steps={open} beds={{ 'place-bethany': 0.13 }} lang={lang.code} close={() => (open = null)} />{/if}

<style>
  article { padding: var(--space-5); border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--line)); border-radius: 22px; background: var(--surface); }
  h2 { margin: 6px 0 !important; padding: 0; border: 0 !important; font: 500 1.9rem / 1.2 var(--reading-font); }
  p { color: var(--muted); }
  .play { min-height: 56px; padding: 0 32px; border: 0; border-radius: 999px; background: var(--accent); color: var(--base); font: 600 1.05rem var(--ui-font); cursor: pointer; }
</style>
