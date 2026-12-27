<script lang="ts">
  // Before the ink: a verse for the skin in its own Hebrew or Greek, with what
  // it means, what stands around it, the right way up, and a stencil. A tattoo
  // is for good, so the page says plainly what still has to be checked.
  import { host, named, placeOf, refAt, t, tongue, typed } from '../host';
  import { keep } from '../keep.svelte';
  import { clean, inked, isHebrew, meant, stencil, type Inked } from '../ink';
  import live from '../content/live.json';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import Ref from '../parts/Ref.svelte';
  import { paper } from '../print/plain';
  import { letters, printFile, sheetOf, sheetsPdf } from '../print/poster';
  const s = keep('ink', { at: 'PHP 4:13', a: 0, b: 5, points: true, lines: 1 });
  let said = $state('');
  let wrong = $state('');
  let words = $state<Inked[]>([]);
  let verse = $state<{ n: number; text: string }[]>([]);
  let ready = $state(false);
  let half = $state(false);
  let sure = $state([false, false, false]);
  void host.asset('fonts/NotoSerifHebrew.ttf').then(async (b) => { if (b) document.fonts.add(await new FontFace('Ink Hebrew', await b.arrayBuffer(), { weight: '100 900' }).load()); }).catch(() => {}).then(() => (ready = true));
  const known = $derived(live.ink.find((x) => x.ref === s.at));
  const place = $derived(placeOf(s.at)!);
  $effect(() => {
    const p = place;
    void host.original(p).then((w) => { words = w; });
    void host.verses(p.book, p.chapter).then((all) => (verse = all.filter((v) => Math.abs(v.n - p.verse!) <= 1)));
  });
  const hebrew = $derived(isHebrew(words));
  const part = $derived(words.slice(s.a, s.b + 1));
  const text = $derived(part.length ? inked(part, s.points || !hebrew) : '');
  const holy = $derived(hebrew && part.some((w) => /י.?ה.?ו.?ה/.test(w.t.normalize('NFD').replace(/[\u0591-\u05c7]/g, ''))));
  function take(ref: string, a = 0, b = 999) { s.at = ref; s.a = a; s.b = b; half = false; sure = [false, false, false]; wrong = ''; }
  $effect(() => { if (words.length && s.b >= words.length) s.b = words.length - 1; });
  async function find(e: Event) {
    e.preventDefault();
    const p = typed(said);
    if (!p?.verse) return void (wrong = t('Write one verse, such as Psalm 56:3.'));
    if (!(await host.original(p)).length) return void (wrong = t('There is no Hebrew or Greek for that verse here. Try one from the 66 books.'));
    take(refAt(p));
  }
  function tap(i: number) { if (!half || i < s.a) { s.a = s.b = i; half = true; } else { s.b = i; half = false; } sure = [false, false, false]; }
  const draw = $derived.by(() => { void ready; const [x, h, l] = [text, hebrew, s.lines]; return async () => stencil(x || ' ', h, 1200, { lines: l, paper: true }); });
  /** What a program that cannot write Hebrew makes of it: the same letters, back to front. */
  const reversed = $derived([...clean(text).normalize('NFD').replace(/[\u05b0-\u05c7]/g, '')].reverse().join(''));
  async function sheet() {
    await letters();
    const size = paper();
    const k = 4;
    const out = sheetOf(size.w * k, size.h * k);
    const c = out.getContext('2d')!;
    c.fillStyle = '#fff'; c.fillRect(0, 0, out.width, out.height);
    c.scale(k, k);
    c.fillStyle = '#000'; c.textAlign = 'left';
    const line = (x: string, y: number, px = 10, f = 'PressText, serif', a: CanvasTextAlign = 'left') => { c.font = `${px}px ${f}`; c.textAlign = a; c.fillText(x, a === 'center' ? size.w / 2 : 42, y, size.w - 84); };
    line(`↑ ${t('This way up')}`, 40, 13, 'PressBold, serif');
    line(`${named(s.at)}   ${hebrew ? t('Hebrew. It is read from right to left.') : t('Greek. It is read from left to right.')}`, 56);
    let y = 76;
    for (const inches of [6, 4, 2.5]) {
      const art = stencil(text, hebrew, inches * 72 * k, { lines: s.lines });
      const [w, h] = [inches * 72, art.height / k];
      if (y + h > size.h - 170) continue;
      c.drawImage(art, (size.w - w) / 2, y, w, h);
      y += h + 26;
    }
    const back = stencil(text, hebrew, 3 * 72 * k, { lines: s.lines, mirror: true });
    if (y + back.height / k < size.h - 150) { line(t('Mirrored, only if your artist asks for it:'), y + 6, 9); c.drawImage(back, (size.w - 216) / 2, y + 12, 216, back.height / k); }
    y = size.h - 118;
    line(part.map((w) => meant(w.gloss)).join(' · '), y, 11, 'PressBold, serif');
    line(part.map((w) => w.say).join(' '), y + 16);
    line(t('Artist: do not redraw, flip or space out the letters. Small marks belong to the letter they touch.'), y + 38, 9);
    line(t('Before the needle: have someone who reads the language look at the stencil on the skin.'), y + 52, 9);
    line('branded4life.net', y + 74, 9);
    return sheetsPdf([out], size, named(s.at));
  }
  const CHECK = $derived([t('I read the whole chapter, not only this line'), t('Someone who reads the language has looked at it'), t('I have wanted this one for at least a month')]);
</script>

<div class="hero"><img src={host.art(44, true)} alt="" /><h2>{t('Get it right before it is for good')}</h2><p>{t('The verse in its own Hebrew or Greek, what it says, and which way is up.')}</p></div>
<form class="line" onsubmit={find}><input type="text" bind:value={said} placeholder={t('Any verse, such as Psalm 56:3')} aria-label={t('A verse')} style="flex:1;width:auto" /><button class="btn">{t('Show it')}</button></form>
{#if wrong}<p class="warn" role="alert">{wrong}</p>{/if}
<div class="seg">{#each live.ink as x (x.ref)}<button aria-pressed={s.at === x.ref} lang={tongue()} onclick={() => take(x.ref, x.a, x.b)}>{x.t}</button>{/each}</div>

{#if words.length}
  <div class="skin"><Look {draw} label={text} /></div>
  <p class="way"><b>↑ {t('This way up')}</b> {hebrew ? t('Hebrew. It is read from right to left.') : t('Greek. It is read from left to right.')}</p>
  <p class="say">{part.map((w) => w.say).join(' ')}</p>
  <h2>{t('Which words?')}</h2>
  <p class="note">{t('Tap the first word, then the last.')}</p>
  <div class="words" dir={hebrew ? 'rtl' : 'ltr'}>{#each words as w, i (i)}<button class:on={i >= s.a && i <= s.b} aria-pressed={i >= s.a && i <= s.b} onclick={() => tap(i)}><b lang={hebrew ? 'he' : 'el'}>{clean(w.t, true)}</b><span dir="ltr" lang="en">{meant(w.gloss) || '·'}</span></button>{/each}</div>
  {#if hebrew}<label class="tick"><input type="checkbox" bind:checked={s.points} />{t('With the vowel marks. A scroll has only the letters, and both are right.')}</label>{/if}
  <label>{t('On how many lines?')}<select bind:value={s.lines}>{#each [1, 2, 3, 4] as n}<option value={n}>{n}</option>{/each}</select></label>
  {#if holy}<p class="note">{t('This has the name of God in it. Many Jewish people would never put it where it can be harmed. Think about where on the body it would go.')}</p>{/if}

  <h2>{t('What stands around it')}</h2>
  {#if known}<p class="lead" lang={tongue()}>{known.x}</p>{/if}
  <div class="card around" lang={tongue()}>{#each verse as v (v.n)}<p class:it={v.n === place.verse}><sup>{v.n}</sup> {v.text}</p>{/each}<button class="btn soft" onclick={() => host.open({ book: place.book, chapter: place.chapter })}>{t('Read the whole chapter')}</button></div>

  <h2>{t('What goes wrong')}</h2>
  {#if hebrew}
    <div class="cards two"><div class="card"><span class="eyebrow">{t('Right')}</span><b class="big" lang="he" dir="rtl">{inked(part, false)}</b></div><div class="card bad"><span class="eyebrow">{t('Back to front')}</span><b class="big" dir="ltr">&#x202d;{reversed}&#x202c;</b></div></div>
    <p class="lead">{t('Some programs turn Hebrew around when it is copied. If your artist’s drawing looks like the second one, stop. Use the picture from here, not typed letters.')}</p>
  {:else}
    <p class="lead">{t('Greek accents are part of the word. If the drawing drops them, or uses English letters that only look alike, stop. Use the picture from here, not typed letters.')}</p>
  {/if}
  <p class="lead">{t('A few words out of a sentence can sound odd to someone who reads the language. This page shows each word’s meaning, but it can’t judge how your piece sounds alone. Ask a person who can.')}</p>

  <h2>{t('Does the Bible forbid it?')}</h2>
  <Ref at="LEV 19:28" />
  <p class="lead">{t('It is one line in the law given to Israel, next to cutting yourself for the dead. The word for the mark is found nowhere else in the Bible, so nobody can be fully sure what was meant.')}</p>
  <p class="lead">{t('Some believers hold to it today and leave their skin alone. Others say it belonged to Israel, like the rule about beards in the verse before it. Pray about it, and do not do it against your own conscience.')}</p>
  <Ref at="ROM 14:23" />
  <p class="lead">{t('If you already have ink you are sorry for, it does not stand between you and God.')}</p>

  <h2>{t('Print the stencil')}</h2>
  {#each CHECK as c, i (i)}<label class="tick"><input type="checkbox" bind:checked={sure[i]} />{c}</label>{/each}
  <Made name="{named(s.at).replace(/[^\w]+/g, '-')}-stencil.pdf" label={t('Print the stencil, in three sizes')} soft={!sure.every(Boolean)} make={sheet} />
  <Made soft name="{named(s.at).replace(/[^\w]+/g, '-')}.png" label={t('Save it as a picture for the artist')} make={async () => printFile(stencil(text, hebrew, 3000, { lines: s.lines }))} />
  {#if !sure.every(Boolean)}<p class="note">{t('You can print it now and tick the rest later. Just not on the way to the shop.')}</p>{/if}
{:else}<p class="note">{t('One moment…')}</p>{/if}

<style>
  .skin { margin: 6px 0 10px; padding: 14px; border-radius: 22px; background: linear-gradient(150deg, #e9c9a6, #c99a72); } .skin :global(.sheet) { aspect-ratio: auto; margin: 0 auto; background: none; box-shadow: none; } .skin :global(canvas) { mix-blend-mode: multiply; background: none !important; box-shadow: none !important; width: 100%; height: auto; }
  .way { margin: 0; } .way b { color: var(--accent); margin-inline-end: 6px; } .say { margin: 6px 0 0; font: italic 1.2rem var(--reading-font); color: var(--muted); }
  .words { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; } .words button { display: grid; gap: 2px; justify-items: center; min-height: 64px; padding: 8px 12px; border-radius: 14px; border: 1px solid var(--line); background: var(--surface); color: var(--text); font: inherit; cursor: pointer; } .words b { font: 600 1.5rem/1.5 'Ink Hebrew', 'Noto Serif', serif; } .words span { font-size: 0.8rem; color: var(--muted); max-width: 11em; } .words .on { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 16%, var(--surface)); }
  .around p { color: var(--muted); font-family: var(--reading-font); } .around .it { color: var(--text); font-size: 1.12rem; } .around .btn { margin-top: 8px; }
  .big { font: 600 1.7rem/1.6 'Ink Hebrew', serif; overflow-wrap: anywhere; } .bad { border-color: #c9603f; } .bad .big { text-decoration: line-through; text-decoration-color: #c9603f; }
</style>
