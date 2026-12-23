// The first languages: the words Jesus said, and the scribe's desk.
import { BANK, named, shuffled, some } from '../bank';
import { host, msg, t } from '../host';
import { askMc, goRead, h, pill, pop, shake, sheet, type Arena, type Game } from '../kit';
import { state } from '../state';
import { sfx, speak } from '../sound';

const HE = "'Noto Serif Hebrew', NotoSerifHebrew, serif";

// Build a verse: word stones in the old order, and the English comes alive below.

// Letter pictures: turn the years by hand, then match picture to letter.

// Read your first verse: seven days to Genesis 1:1.

/** Taps a word out, beat by beat: the strong ones are larger. Resolves when it has been said well. */
function beats(a: Arena, list: string[], hear: () => void): Promise<void> {
  return new Promise((done) => {
    let i = 0;
    const els = list.map((b) => h('span', { class: `beat ${b === b.toUpperCase() ? 'strong' : ''}` }, b.toLowerCase()));
    const drum = h('button', { class: 'drum', onpointerdown: () => hit(), onclick: (e: MouseEvent) => e.detail === 0 && hit() }, t('Tap and say it'));
    const row = h('div', { class: 'beats' }, ...els);
    const hit = () => {
      if (i >= els.length) return;
      const strong = els[i].classList.contains('strong');
      els[i].classList.add('hit');
      pop(els[i]);
      sfx.beat(strong);
      host.buzz(strong ? 45 : 15);
      a.fx.at(els[i], strong ? 22 : 8);
      if (++i === els.length) {
        drum.disabled = true;
        a.after(900, () => done());
      }
    };
    a.body.querySelector('.said')!.replaceChildren(row, h('div', { class: 'pills' }, pill(t('Hear it'), hear)), drum);
  });
}

// Damaged scroll: brush the sand away, then lay the pieces in the holes.

// Say it like Jesus: His own Aramaic words, beat by beat.

function sayings(a: Arena) {
  const list = () => {
    a.picture(72);
    a.scene(h('div', { class: 'ask' }, h('h2', {}, t('His own words, in Aramaic')), h('p', { class: 'soft' }, t('The Gospels keep a few words just as He said them. How they sounded is our best guess: Galilee’s Aramaic has not been heard for centuries.')), h('div', { class: 'answers' }, ...BANK.sayings.map((s) => h('button', { class: 'answer', onclick: () => void learn(s) }, h('strong', {}, s[0]), h('br'), h('span', { class: 'soft' }, s[3])))), h('div', { class: 'pills' }, pill(t('Test me'), () => void test(), true))));
  };
  const learn = async (s: (typeof BANK.sayings)[number]) => {
    a.scene(h('div', { class: 'ask center' }, h('p', { class: `giant he ${s[1].length > 9 ? 'long' : ''}`, dir: 'rtl', lang: 'arc' }, s[1]), h('h2', {}, s[0]), h('p', {}, `“${s[3]}”`), h('div', { class: 'said' }), h('p', { class: 'soft' }, s[5]), goRead(s[4])));
    // A phone has a Hebrew voice at best, the nearest there is.
    const hear = () => void speak(s[1], 'he-IL', 0.6);
    hear();
    await beats(a, s[2].split(' '), hear);
    if (a.gone) return;
    a.fx.rain();
    sfx.open();
    a.body.querySelector('.said')!.replaceChildren(h('p', { class: 'gold' }, t('You have said it')), h('div', { class: 'pills' }, pill(t('Again'), () => void learn(s)), pill(t('More words'), list, true)));
  };
  const test = async () => {
    a.showScore();
    const all = [...BANK.sayings.map((s) => [s[0], s[3], s[4]]), ...BANK.heard];
    let right = 0;
    for (const [word, means, ref] of some(all, 8)) {
      if (a.gone) return;
      const options = shuffled([means, ...some(all.filter((x) => x[1] !== means), 3).map((x) => x[1])]);
      if (await askMc(a, { prompt: word, options, right: options.indexOf(means), ref }, 12)) right++;
    }
    if (!a.gone) a.finish({ score: a.score, share: right / 8, line: t('{n} of {all} words known', { n: right, all: 8 }) });
  };
  list();
}

// Scribe's desk: dip, write, and then count every letter, as the scribes did.

const LINES: [string, string, 'he' | 'el'][] = [['GEN 1:1', 'בראשית', 'he'], ['DEU 6:4', 'שמע ישראל', 'he'], ['PSA 23:1', 'יהוה רעי', 'he'], ['JHN 1:1', 'εν αρχη', 'el'], ['GEN 1:3', 'ויהי אור', 'he'], ['1JN 4:8', 'αγαπη', 'el']];
function scribe(a: Arena) {
  a.showScore();
  const n = (state.best.scribeLine ?? 0) % LINES.length;
  const [ref, line, lang] = LINES[n];
  const bare = [...line.replace(/ /g, '')];
  const write = () => {
    const desk = h('div', { class: 'desk' });
    const well = h('button', { class: 'well', 'aria-label': t('Dip the pen') }, h('i'));
    const [note, ready] = [h('p', { class: 'soft center', 'aria-live': 'polite' }, t('Dip the pen, then write over the faint letters')), pill(t('It is written'), () => check(), true)];
    ready.disabled = true;
    a.scene(h('div', { class: 'ask scribe' }, h('h2', {}, named(ref)), desk, note, h('div', { class: 'foot' }, well, ready)));
    const { canvas, c, size, at } = sheet(a, desk, 'pic');
    let ink = 0;
    let px = 10;
    const font = lang === 'he' ? HE : 'Spectral, serif';
    do c.font = `${++px}px ${font}`;
    while (c.measureText(line).width < size.w * 0.86 && px < size.h * 0.62);
    const ghost = document.createElement('canvas');
    [ghost.width, ghost.height] = [Math.round(size.w), Math.round(size.h)];
    const g = ghost.getContext('2d', { willReadFrequently: true })!;
    for (const x of [c, g]) {
      x.font = `${px}px ${font}`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
    }
    c.fillStyle = 'rgb(90 50 20 / 0.24)';
    c.fillText(line, size.w / 2, size.h * 0.52);
    g.fillText(line, size.w / 2, size.h * 0.52);
    const shape = g.getImageData(0, 0, ghost.width, ghost.height).data;
    const on = (x: number, y: number) => shape[(Math.round(y) * ghost.width + Math.round(x)) * 4 + 3] > 90;
    // Which small squares hold ink in the pattern, and which have been written.
    const Q = Math.max(4, Math.round(px / 13));
    const want = new Set<number>();
    for (let y = 0; y < ghost.height; y += Q) for (let x = 0; x < ghost.width; x += Q) if (on(x, y)) want.add(y * 1e4 + x);
    const got = new Set<number>();
    let [inside_, all] = [0, 0];
    let last: { x: number; y: number; w: number } | null = null;
    const nib = Math.max(5, px / 9);
    well.onclick = () => {
      ink = 1;
      well.classList.add('wet');
      sfx.tap();
      host.buzz(12);
      note.textContent = t('Slowly. Stay on the letters.');
    };
    const stroke = (e: PointerEvent) => {
      if (!last) return;
      const p = at(e);
      if (ink <= 0) return;
      const d = Math.hypot(p.x - last.x, p.y - last.y);
      if (d < 1.5) return;
      // A reed pen: broad one way, thin the other, thinner when it hurries.
      const turn = Math.abs(Math.sin(Math.atan2(p.y - last.y, p.x - last.x) + 0.7));
      const w = last.w + (nib * (0.45 + turn * 0.8) * (0.6 + ink * 0.4) - last.w) * 0.4;
      c.strokeStyle = `rgb(24 12 6 / ${0.55 + ink * 0.42})`;
      c.lineCap = 'round';
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(last.x, last.y);
      c.lineTo(p.x, p.y);
      c.stroke();
      for (let k = 0; k <= d; k += 2) {
        const [x, y] = [last.x + ((p.x - last.x) * k) / d, last.y + ((p.y - last.y) * k) / d];
        all++;
        let near = false;
        for (let dx = -nib; dx <= nib; dx += Q) for (let dy = -nib; dy <= nib; dy += Q) {
          const key = Math.round((y + dy) / Q) * Q * 1e4 + Math.round((x + dx) / Q) * Q;
          if (want.has(key)) got.add(key), (near = true);
        }
        if (near) inside_++;
      }
      ink = Math.max(0, ink - d / (px * 15));
      (well.firstChild as HTMLElement).style.transform = `scaleY(${ink})`;
      if (Math.random() < 0.3) sfx.scratch();
      if (!ink) {
        well.classList.remove('wet');
        note.textContent = t('The pen is dry. Dip it again.');
        shake(well);
      }
      ready.disabled = got.size / want.size < 0.5;
      last = { ...p, w };
    };
    a.on(canvas, 'pointerdown', (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      last = { ...at(e), w: nib * 0.5 };
      if (!ink) shake(well), (note.textContent = t('Dip the pen first'));
    });
    a.on(canvas, 'pointermove', stroke);
    a.on(canvas, 'pointerup', () => (last = null));
    const check = () => {
      const cover = got.size / want.size;
      const neat = inside_ / Math.max(1, all);
      const fine = Math.round(Math.min(1, cover * 1.06) * neat * 100);
      a.score += fine;
      a.showScore();
      void count(fine, canvas.toDataURL());
    };
  };
  const count = async (fine: number, mine: string) => {
    const picture = () => h('div', { class: 'desk still' }, h('img', { src: mine, alt: t('What you wrote') }));
    const options = (right: number) => shuffled([right, right + 1, right - 1, right + 2]).map(String);
    const first = options(bare.length);
    // Scribes counted the letters of a page, and knew which was in the middle.
    const counted = askMc(a, { prompt: t('How many letters did you write?'), options: first, right: first.indexOf(String(bare.length)), ref }, 25);
    a.body.querySelector('blockquote')!.after(picture());
    const one = await counted;
    if (a.gone) return;
    // Then a copy by a tired pupil: which letter is not the same?
    const spot = Math.floor(Math.random() * bare.length);
    const LOOK: Record<string, string> = { ב: 'כ', כ: 'ב', ר: 'ד', ד: 'ר', ה: 'ח', ח: 'ה', ו: 'ז', ז: 'ו', י: 'ו', ש: 'ט', מ: 'ט', ל: 'ך', א: 'צ', ת: 'ח', ע: 'צ', α: 'ο', ε: 'σ', ν: 'υ', ρ: 'ϱ', χ: 'κ', η: 'ν', γ: 'τ', π: 'τ' };
    const copy = bare.map((x, i) => (i === spot ? (LOOK[x] ?? (lang === 'he' ? 'ס' : 'ω')) : x));
    const two = await new Promise<boolean>((done) => {
      const els = copy.map((x, i) => h('button', { onclick: () => pick(i) }, x));
      const pick = (i: number) => {
        els.forEach((e) => (e.disabled = true));
        els[spot].classList.add('right');
        a.snuff();
        i === spot ? a.good(els[spot], 20) : a.bad(els[i]);
        a.after(1700, () => done(i === spot));
      };
      const dir = lang === 'he' ? 'rtl' : 'ltr';
      a.scene(h('div', { class: 'ask' }, h('h2', {}, t('Your pupil copied it with one mistake. Find it.')), h('p', { class: `giant ${lang}`, dir, lang }, bare.join('')), h('div', { class: `copy ${lang}`, dir, lang }, ...els)));
      a.fuse(25, () => pick(-1));
    });
    if (a.gone) return;
    state.best.scribeLine = n + 1;
    a.finish({ score: a.score, share: (fine / 100) * 0.6 + (one ? 0.2 : 0) + (two ? 0.2 : 0), line: fine > 80 ? t('A hand fit for a scroll') : fine > 55 ? t('A steady hand') : t('The old ones began like this too'), extra: [picture(), h('p', { class: 'soft' }, t('Scribes counted words and letters to catch their slips. When the Dead Sea Scrolls were found, a thousand years older than the copies known till then, much of the text was the same.'))] });
  };
  void document.fonts?.load(`40px ${HE}`, line).catch(() => {}).then(() => !a.gone && write());
}

export const WORDS: Game[] = [
  { key: 'jesus', title: msg('Say it like Jesus'), under: msg('His own Aramaic words, beat by beat'), how: '', straight: true, icon: 'M4 9v6h3l5 4V5L7 9z M16 9a4 4 0 0 1 0 6 M18.500 6.500a8 8 0 0 1 0 11', art: 72, play: sayings },
  { key: 'scribe', title: msg('Scribe’s desk'), under: msg('Dip the pen and copy a line by hand'), how: msg('Dip your reed pen and write over the faint letters without straying. Then count them, as the scribes did, and find your pupil’s mistake.'), icon: 'M20 4C12 5 7 10 6 18l-2 3 M6 18c6 0 11-4 14-14', art: 46, play: scribe },
];
