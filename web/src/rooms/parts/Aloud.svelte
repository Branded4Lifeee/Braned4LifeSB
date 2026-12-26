<script lang="ts">
  // A chapter, or some of its verses, read aloud with the word being said lit.
  // Where there is no recording, the device's own voice reads verse by verse.
  import { onDestroy } from 'svelte';
  import { host, t, type Place } from '../host';
  import { heardAt, timesOf, wordsIn, type Said } from '../timing';
  let { at, to, lang, voice, speed = $bindable(1), under, done }: { at: Place; to?: number; lang: string; /** A recording's name, or '' for none. */ voice: string; speed?: number; /** What stands beneath each verse. */ under?: Map<number, string>; done?: () => void } = $props();
  let verses = $state<{ n: number; o: number; text: string }[]>([]);
  let said = $state<Said[]>([]);
  let on = $state(false);
  let wait = $state(false);
  let lit = $state<[number, number]>([-1, -1]);
  let audio: HTMLAudioElement | null = null;
  let turn = 0;
  let frame = 0;
  let url = '';
  const first = $derived(at.verse ?? 1);
  const last = $derived(to ?? (at.verse ? at.verse : 999));
  const shown = $derived(verses.filter((v) => v.n >= first && v.n <= last));
  const code = $derived(host.books.find((b) => b.id === at.book)?.code ?? 'JHN');
  $effect(() => {
    const [b, c, l] = [at.book, at.chapter, lang];
    stop();
    drop();
    said = [];
    void host.verses(b, c, l).then((v) => { if (b === at.book && c === at.chapter) verses = v; });
  });
  function drop() { audio?.pause(); audio = null; if (url.startsWith('blob:')) URL.revokeObjectURL(url); url = ''; }
  /** The recording is looked for the first time it is asked for. */
  async function open(): Promise<boolean> {
    if (audio) return true;
    if (!voice) return false;
    const path = `/voice/${voice}/${code}/${at.chapter}`;
    const times = await host.fetchFile(`${path}.times`).catch(() => null);
    if (!times) return false;
    said = await timesOf(times).catch(() => []);
    if (!said.length) return false;
    const end = ['hays', 'souer', 'gilbert'].includes(voice) ? 'mp3' : 'ogg';
    if (host.app) { const f = await host.fetchFile(`${path}.${end}`).catch(() => null); if (!f) return false; url = URL.createObjectURL(f); }
    else url = `${host.site}api${path}.${end}`;
    audio = new Audio(url);
    audio.preservesPitch = true;
    return true;
  }
  const timed = (v: { n: number; o: number }) => said.find((s) => s.o === (lang === 'en' ? v.o : v.n));
  export function stop() { turn++; on = false; wait = false; cancelAnimationFrame(frame); audio?.pause(); host.hush(); }
  /** Reads from a verse, and from a word of it. */
  export async function play(from = shown[0], word = 0) {
    if (!from) return;
    stop();
    const mine = ++turn;
    on = true;
    wait = !audio;
    const recorded = await open();
    if (mine !== turn) return;
    wait = false;
    const s = recorded ? timed(from) : undefined;
    if (audio && s) {
      const w = wordsIn(from.text)[word];
      audio.currentTime = Math.max(0, heardAt(s, w, [...from.text].length) - 0.05);
      audio.playbackRate = speed;
      audio.onended = () => mine === turn && over();
      const ends = timed(shown[shown.length - 1])?.end ?? Infinity;
      try { await audio.play(); } catch { return stop(); }
      const look = () => {
        if (mine !== turn || !audio) return;
        const now = audio.currentTime;
        audio.playbackRate = speed;
        if (now > ends + 0.15) return over();
        const v = shown.filter((x) => (timed(x)?.at[0] ?? Infinity) <= now + 0.02).pop();
        const k = v && timed(v);
        if (v && k) { const n = [...v.text].length; lit = [v.n, wordsIn(v.text).filter((x) => heardAt(k, x, n) <= now + 0.03).length - 1]; }
        frame = requestAnimationFrame(look);
      };
      look();
      return;
    }
    for (const v of shown.slice(shown.indexOf(from))) {
      if (mine !== turn) return;
      lit = [v.n, -1];
      await host.say(v.text, lang, speed).catch(() => {});
    }
    if (mine === turn) over();
  }
  function over() { stop(); lit = [-1, -1]; done?.(); }
  let box = $state<HTMLElement>();
  $effect(() => { const n = lit[0]; if (on && n > 0) box?.querySelector(`[data-n="${n}"]`)?.scrollIntoView({ block: 'center', behavior: host.calm ? 'auto' : 'smooth' }); });
  onDestroy(() => { stop(); drop(); });
  const PACES = [0.6, 0.8, 1, 1.2];
</script>

<div class="keys"><button class="btn" onclick={() => (on ? stop() : play(shown.find((v) => v.n === lit[0]) ?? shown[0]))}>{wait ? t('One moment…') : on ? t('Stop') : t('Read it to me')}</button>
  <div class="pace" role="group" aria-label={t('How fast')}>{#each PACES as p (p)}<button aria-pressed={speed === p} onclick={() => (speed = p)}>{p}×</button>{/each}</div></div>
<div class="text" {lang} bind:this={box}>{#each shown as v (v.n)}<p data-n={v.n} class:now={v.n === lit[0]}><sup>{v.n}</sup>{#each wordsIn(v.text) as w, i (i)}<button class="w" class:lit={v.n === lit[0] && i === lit[1]} tabindex="-1" onclick={() => play(v, i)}>{w.text}</button>{' '}{/each}{#if under?.get(v.n)}<small lang={document.documentElement.lang}>{under.get(v.n)}</small>{/if}</p>{/each}</div>

<style>
  .keys { position: sticky; top: calc(var(--top, 60px) + 6px); z-index: 3; display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; padding: 8px; margin: 12px -8px; border-radius: 999px; background: color-mix(in srgb, var(--bg) 88%, transparent); }
  .pace { display: flex; } .pace button { min-width: 44px; min-height: 48px; padding: 0 4px; border: 0; border-radius: 999px; background: none; color: var(--muted); font: 600 0.95rem var(--ui-font); cursor: pointer; } .pace [aria-pressed='true'] { background: var(--raised); color: var(--accent); }
  .text p { margin: 0 0 18px; font: 400 clamp(1.35rem, 5.4vw, 1.7rem)/1.6 var(--reading-font); text-wrap: pretty; } sup { margin-right: 6px; color: var(--accent); font: 600 0.62em var(--ui-font); }
  .w { display: inline; margin: 0; padding: 1px 2px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; cursor: pointer; } .lit { background: var(--accent); color: var(--bg); }
  .now { color: var(--text); } small { display: block; margin-top: 6px; color: var(--muted); font: 400 1.02rem/1.5 var(--ui-font); }
</style>
