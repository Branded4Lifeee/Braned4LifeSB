<script lang="ts">
  // Slides for Sunday: the title, the reading, and dark pictures for songs.
  import { host, named, refAt, t, typed } from '../host';
  import { keep } from '../keep.svelte';
  import Look from '../parts/Look.svelte';
  import Made from '../parts/Made.svelte';
  import { backdrop, pictureFile, screen, sheetsPdf } from '../print/poster';
  const w = keep('week', { title: '', at: '' });
  const s = keep('screens', { church: '', art: 92 });
  const ARTS = [92, 63, 84, 64, 44, 58, 59, 78, 82, 88, 91, 93, 57, 46, 52, 69];
  let at = $state(0);
  let verses = $state<{ n: number; text: string }[]>([]);
  const place = $derived(typed(w.at));
  const name = $derived(place ? named(refAt({ book: place.book, chapter: place.chapter })) : '');
  $effect(() => { const p = place; if (!p) { verses = []; return; } void host.verses(p.book, p.chapter).then((all) => (verses = all.filter((v) => (p.verse ? v.n >= p.verse && v.n <= (p.to ?? p.verse) : v.n <= 12)).slice(0, 30))); });
  interface Slide { name: string; draw: () => Promise<HTMLCanvasElement> }
  const W = 1920;
  const H = 1080;
  const slides = $derived.by((): Slide[] => {
    const art = s.art;
    const top = s.church.trim() || undefined;
    const title = w.title.trim();
    const other = (n: number) => ARTS[(ARTS.indexOf(art) + n) % ARTS.length];
    return [
      { name: t('Welcome'), draw: () => screen(W, H, { top, big: 'Welcome home', line: 'Come as you are. Sit anywhere.', art }) },
      ...(title ? [{ name: t('Title'), draw: () => screen(W, H, { top, big: title, line: w.at.trim() || undefined, art }) }] : []),
      ...verses.map((v): Slide => ({ name: `${name}:${v.n}`, draw: () => screen(W, H, { big: `${name}:${v.n}`, verse: v.text, art, plain: true }) })),
      { name: t('Communion'), draw: () => screen(W, H, { big: 'Do this in remembrance of Me', ref: 'Luke 22:19', art: 82 }) },
      { name: t('Offering'), draw: () => screen(W, H, { big: 'God loves a cheerful giver', ref: '2 Corinthians 9:7', line: 'If you are our guest, let it pass by.', art: 57 }) },
      { name: t('Going out'), draw: () => screen(W, H, { big: 'Go in peace', line: 'See you next Sunday.', art: 93 }) },
      ...[0, 1, 2, 3].map((n): Slide => ({ name: t('Picture {n}', { n: n + 1 }), draw: () => backdrop(W, H, other(n)) })),
    ];
  });
  const on = $derived(slides[Math.min(at, slides.length - 1)]);
  const draw = $derived(on.draw);
</script>

<label>{t('Name of the sermon')}<input type="text" bind:value={w.title} maxlength="60" /></label>
<label>{t('Main passage')}<input type="text" bind:value={w.at} maxlength="40" placeholder="Luke 15:11-24" /></label>
<label>{t('Your church')}<input type="text" bind:value={s.church} maxlength="50" /></label>
<Look {draw} wide label={on.name} />
<div class="reel" role="group" aria-label={t('Slides')}>{#each slides as x, i (i)}<button aria-pressed={on === x} onclick={() => (at = i)}>{x.name}</button>{/each}</div>
<Made name="{on.name.replace(/[^\p{L}\p{N}]+/gu, '-')}.jpg" label={t('Save this slide')} make={async () => pictureFile(await on.draw())} />
<Made soft name="sunday.pdf" label={t('Save them all in one file')} make={async () => { const all: HTMLCanvasElement[] = []; for (const x of slides) all.push(await x.draw()); return sheetsPdf(all, { w: 960, h: 540 }, w.title || 'Sunday'); }} />
<h2>{t('Which picture?')}</h2>
<div class="arts" role="group" aria-label={t('Which picture?')}>{#each ARTS as n (n)}<button aria-pressed={s.art === n} aria-label={t('Picture {n}', { n })} onclick={() => (s.art = n)}><img src={host.art(n)} alt="" loading="lazy" /></button>{/each}</div>
<p class="note">{t('Full HD, free to use in any church. The last four have no words, so song lyrics from your own program can go on top.')}</p>

<style>
  .reel { display: flex; gap: 8px; overflow-x: auto; padding: 4px 2px 14px; } .reel button { flex: none; min-height: 48px; padding: 0 16px; border-radius: 12px; border: 1.5px solid var(--line); background: var(--surface); color: var(--text); font: 600 0.98rem var(--ui-font); cursor: pointer; } .reel [aria-pressed='true'] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 18%, var(--surface)); }
  .arts { display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); gap: 8px; } .arts button { padding: 0; height: 100px; border: 3px solid transparent; border-radius: 14px; overflow: hidden; background: none; cursor: pointer; } .arts img { width: 100%; height: 100%; object-fit: cover; display: block; } .arts [aria-pressed='true'] { border-color: var(--accent); }
</style>
