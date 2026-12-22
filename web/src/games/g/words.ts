// The language games: build a verse, letter pictures, the first verse in seven
// days, the damaged scroll, the words Jesus said, and the scribe's desk.
import { BANK, named, shuffled, some } from '../bank';
import { host, msg, t } from '../host';
import { askMc, draggable, flyIn, goRead, h, inside, pill, pop, shake, sheet, wait, type Arena, type Game } from '../kit';
import { between, LETTERS } from '../letters';
import { save, state } from '../state';
import { sfx } from '../sound';

const HE = "'Noto Serif Hebrew', NotoSerifHebrew, serif";

// Build a verse: word stones in the old order, and the English comes alive below.

async function build(a: Arena) {
  a.showScore();
  const done = Math.min(state.best.buildStep ?? 0, BANK.build.length - 1);
  // Two that are known by now, then new ones.
  const verses = [...BANK.build.slice(done), ...shuffled(BANK.build.slice(0, done))].slice(0, 4);
  let right = 0;
  for (const [ref, lang, tiles, text] of verses) {
    if (a.gone) return;
    let slips = 0;
    await new Promise<void>((next) => {
      let at = 0;
      const slots = tiles.map(() => h('span', { class: 'slot' }));
      const line = h('div', { class: `line ${lang === 'he' ? 'he' : ''}`, dir: lang === 'he' ? 'rtl' : 'ltr' }, ...slots);
      const eng = h('p', { class: 'made', 'aria-live': 'polite' });
      const put = (i: number, el: HTMLElement) => {
        // The same word can stand in either of its places.
        if (tiles[i][0] !== tiles[at][0]) {
          slips++;
          a.bad(el);
          return false;
        }
        el.dataset.stuck = '1';
        el.classList.add('set');
        slots[at].replaceChildren(el);
        slots[at].classList.add('full');
        a.good(el, 3);
        void host.say(tiles[at][0], lang === 'he' ? 'he-IL' : 'el-GR', 0.8);
        if (tiles[at][2] !== '·') eng.append(h('span', { class: 'w in' }, `${tiles[at][2]} `));
        at++;
        slots[at]?.classList.add('now');
        if (at === tiles.length) {
          if (slips < 3) right++;
          state.best.buildStep = Math.max(state.best.buildStep ?? 0, BANK.build.findIndex((b) => b[0] === ref) + 1);
          a.fx.at(line, 60);
          void wait(700).then(() => host.say(tiles.map((x) => x[0]).join(' '), lang === 'he' ? 'he-IL' : 'el-GR', 0.7));
          page.append(h('blockquote', {}, text), h('div', { class: 'pills' }, goRead(ref), pill(t('Next'), () => next(), true)));
          hint.remove();
          page.lastElementChild!.scrollIntoView({ block: 'end', behavior: host.calm ? 'auto' : 'smooth' });
        }
        return true;
      };
      const stones = shuffled(tiles.map((_, i) => i)).map((i) => {
        const el = h('button', { class: 'stone' }, h('b', { class: lang === 'he' ? 'he' : '', lang }, tiles[i][0]), h('small', {}, tiles[i][1].replace(/['-]/g, '')), h('small', { class: 'gold' }, tiles[i][2]));
        draggable(a, el, (x, y) => inside(line, x, y, 40) && put(i, el), () => put(i, el));
        return el;
      });
      const hint = h('p', { class: 'soft' }, lang === 'he' ? t('Hebrew runs from right to left. Bring the words in order.') : t('Greek runs from left to right. Bring the words in order.'));
      const page = h('div', { class: 'ask' }, h('h2', {}, named(ref)), line, eng, hint, h('div', { class: 'pile' }, ...stones));
      slots[0].classList.add('now');
      a.scene(page);
      flyIn(stones, 'translateY(50vh) rotate(20deg)');
    });
  }
  if (!a.gone) a.finish({ score: a.score, share: right / verses.length, line: t('{n} verses built', { n: verses.length }) });
}

// Letter pictures: turn the years by hand, then match picture to letter.

function drawLines(c: CanvasRenderingContext2D, lines: number[][], x: number, y: number, k: number, wide: number, color: string) {
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = wide;
  c.strokeStyle = color;
  for (const l of lines) {
    c.beginPath();
    for (let i = 0; i < l.length; i += 2) c.lineTo(x + l[i] * k, y + l[i + 1] * k);
    c.stroke();
  }
}
function letters(a: Arena) {
  let now = 0;
  let years = 0;
  const year = h('input', { type: 'range', min: '0', max: '1000', value: '0', class: 'years', 'aria-label': t('Turn the years') });
  const label = h('p', { class: 'gold' });
  const [name, picture] = [h('h2', {}), h('p', {})];
  const box = h('div', { class: 'glyph' });
  const row = h('div', { class: 'abc he', dir: 'rtl' }, ...LETTERS.map((l, i) => h('button', { 'aria-label': l.name, onclick: () => pick(i) }, l.char)));
  a.scene(h('div', { class: 'ask' }, box, h('div', { class: 'center' }, label, name, picture), year, row, h('p', { class: 'soft small' }, t('Scholars agree on most of these pictures, not all. The oldest shapes differ from stone to stone.')), h('div', { class: 'pills' }, pill(t('Test me'), () => void test(), true))));
  const { c, size } = sheet(a, box, 'pic');
  const pick = (i: number) => {
    now = i;
    years = 0;
    year.value = '0';
    [...row.children].forEach((x, j) => x.classList.toggle('on', i === j));
    name.textContent = `${LETTERS[i].name} (${LETTERS[i].say})`;
    picture.textContent = LETTERS[i].picture;
    sfx.stone();
    void host.say(LETTERS[i].char, 'he-IL', 0.8);
  };
  year.addEventListener('input', () => {
    const was = years;
    years = Number(year.value) / 1000;
    if (Math.floor(was * 24) !== Math.floor(years * 24)) sfx.scratch(), host.buzz(4);
  });
  const stop = a.loop((_, time) => {
    if (!box.isConnected) return void stop();
    // It draws itself on a rock, then on clay, then on a page.
    const g = c.createLinearGradient(0, 0, size.w, size.h);
    const page = Math.max(0, years * 2 - 1);
    g.addColorStop(0, `rgb(${110 + page * 130} ${82 + page * 138} ${58 + page * 126})`);
    g.addColorStop(1, `rgb(${66 + page * 146} ${45 + page * 141} ${30 + page * 118})`);
    c.fillStyle = g;
    c.fillRect(0, 0, size.w, size.h);
    const k = Math.min(size.w, size.h) / 128;
    const [x, y] = [size.w / 2 - 50 * k, size.h / 2 - 50 * k];
    const p = Math.min(1, years * 2);
    const smooth = p * p * (3 - 2 * p);
    c.globalAlpha = 1 - page;
    const lines = between(LETTERS[now], smooth);
    drawLines(c, lines, x + 1.5, y + 2.5, k, 7 * k, 'rgb(0 0 0 / 0.4)');
    drawLines(c, lines, x, y, k, 6 * k, `hsl(${34 - smooth * 20} ${70 - smooth * 40}% ${82 - smooth * 66}%)`);
    c.globalAlpha = page;
    c.fillStyle = '#23130a';
    c.font = `${104 * k}px ${HE}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(LETTERS[now].char, size.w / 2, size.h / 2 + Math.sin(time / 900) * 2);
    c.globalAlpha = 1;
    label.textContent = years < 0.25 ? t('About 1800 BC, scratched on rock') : years < 0.75 ? t('About 900 BC, in the days of the kings') : t('Today, in every printed Hebrew Bible');
  });
  pick(0);
  async function test() {
    a.showScore();
    let right = 0;
    for (const l of some(LETTERS, 8)) {
      if (a.gone) return;
      const others = some(LETTERS.filter((x) => x !== l), 3);
      const options = shuffled([l, ...others]);
      const ask = askMc(a, { prompt: '', sub: t('Which letter did this become?'), options: options.map((o) => `${o.char}  ${o.name}`), right: options.indexOf(l), ref: 'PSA 119:1' }, 12, 'glyphask');
      a.body.querySelector('.where')!.classList.add('hide');
      const pic = h('div', { class: 'glyph small' });
      a.body.querySelector('blockquote')!.replaceWith(pic);
      const s = sheet(a, pic, 'pic');
      const began = performance.now();
      const end = a.loop((_, time) => {
        if (!pic.isConnected) return void end();
        s.c.clearRect(0, 0, s.size.w, s.size.h);
        const k = Math.min(s.size.w, s.size.h) / 116;
        const p = Math.min(1, (time - began) / 900);
        drawLines(s.c, l.first.map((x) => x.slice(0, Math.max(4, Math.ceil((x.length / 2) * p) * 2))), s.size.w / 2 - 50 * k, s.size.h / 2 - 50 * k, k, 6 * k, '#ffe2a0');
      });
      if (await ask) right++;
    }
    if (!a.gone) a.finish({ score: a.score, share: right / 8, line: t('{n} of {all} pictures read', { n: right, all: 8 }) });
  }
}

// Read your first verse: seven days to Genesis 1:1.

const FIRST = BANK.build.find((b) => b[0] === 'GEN 1:1')!;
const DAYS: { words: number[]; beats: string[]; about: string }[] = [
  { words: [0], beats: ['be', 'ray', 'SHEET'], about: msg('The first word of the Bible: “in beginning”. Inside it is rosh, “head”.') },
  { words: [1], beats: ['ba', 'RA'], about: msg('“Created”. In the Hebrew Bible only God is ever said to do this.') },
  { words: [2], beats: ['e', 'lo', 'HEEM'], about: msg('“God”. The word looks like a plural, but the verb beside it is singular.') },
  { words: [3], beats: ['et'], about: msg('A small word with no English. It points at what comes next: alef and tav, the first letter and the last.') },
  { words: [4], beats: ['ha', 'sha', 'MA', 'yim'], about: msg('“The heavens”. Ha at the start means “the”.') },
  { words: [5, 6], beats: ['ve', 'ET', 'ha', 'A', 'rets'], about: msg('“And the earth”. Ve means “and”. You met et on day four.') },
  { words: [0, 1, 2, 3, 4, 5, 6], beats: ['be', 'ray', 'SHEET', 'ba', 'RA', 'e', 'lo', 'HEEM', 'et', 'ha', 'sha', 'MA', 'yim', 've', 'ET', 'ha', 'A', 'rets'], about: msg('Today you read it all. These words have been read aloud for well over two thousand years.') },
];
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
function course(a: Arena) {
  const map = () => {
    a.scene(h('div', { class: 'ask' }, h('h2', {}, t('Seven days to Genesis 1:1')), h('p', { class: 'line he set', dir: 'rtl', lang: 'he' }, ...FIRST[2].map((w, i) => h('span', { class: DAYS.slice(0, Math.min(6, state.course)).some((d) => d.words.includes(i)) ? 'known' : 'dim' }, w[0]))), h('div', { class: 'days' }, ...DAYS.map((_, i) => h('button', { class: i < state.course ? 'done' : i === state.course ? 'next' : '', disabled: i > state.course, onclick: () => void day(i) }, t('Day {n}', { n: i + 1 })))), h('p', { class: 'soft' }, t('A day at a time is best, but the next one is open as soon as you are ready.'))));
  };
  const day = async (i: number) => {
    const d = DAYS[i];
    const words = d.words.map((w) => FIRST[2][w]);
    const all = words.map((w) => w[0]).join(' ');
    a.scene(h('div', { class: 'ask center' }, h('p', { class: 'gold' }, t('Day {n}', { n: i + 1 })), h('p', { class: `giant he ${words.length > 2 ? 'long' : ''}`, dir: 'rtl', lang: 'he' }, all), h('p', {}, t(d.about)), h('div', { class: 'said' })));
    flyIn([a.body.querySelector('.giant')!], 'scale(0.5)');
    const hear = () => void host.say(all, 'he-IL', 0.6);
    hear();
    await beats(a, d.beats, hear);
    if (a.gone) return;
    if (i < 6) {
      // Then find it among others.
      const right = words[words.length - 1];
      const others = some(BANK.build.filter((b) => b[1] === 'he').flatMap((b) => b[2]).filter((w) => w[0] !== right[0] && w[2] !== right[2] && w[2] !== '·'), 3);
      const options = shuffled([right, ...others].map((w) => w[0]));
      const ok = await askMc(a, { prompt: t('Where is “{word}”?', { word: right[1].replace(/['-]/g, '') }), options, right: options.indexOf(right[0]), ref: 'GEN 1:1' }, 0, 'heb');
      if (a.gone) return;
      if (!ok) return void day(i);
    }
    state.course = Math.max(state.course, i + 1);
    save();
    if (i === 6) {
      a.fx.rain();
      a.finish({ score: 0, share: 1, line: t('You have read Genesis 1:1 in Hebrew'), tell: t('I just read Genesis 1:1 in Hebrew.'), extra: [h('p', { class: 'line he set', dir: 'rtl', lang: 'he' }, all), goRead('GEN 1:1')] });
    } else {
      sfx.win();
      state.light += 15;
      save();
      map();
    }
  };
  map();
}

// Damaged scroll: brush the sand away, then lay the pieces in the holes.

async function torn(a: Arena) {
  a.showScore();
  const rounds = some(BANK.torn, 4);
  let right = 0;
  let holes = 0;
  for (const [ref, text, gone, other] of rounds) {
    if (a.gone) return;
    await new Promise<void>((next) => {
      let left = gone.length;
      const parts: (string | HTMLElement)[] = [];
      let rest = text;
      const cuts = gone.map((w) => ({ w, at: text.search(new RegExp(`\\b${w}\\b`)) })).sort((x, y) => x.at - y.at);
      let from = 0;
      const slots: HTMLElement[] = [];
      for (const { w, at } of cuts) {
        const slot = h('span', { class: 'hole', 'data-w': w, style: `min-width:${w.length * 0.62 + 1}em` });
        slots.push(slot);
        parts.push(rest.slice(from, at), slot);
        from = at + w.length;
      }
      parts.push(rest.slice(from));
      const roll = h('div', { class: 'parch' }, h('blockquote', {}, ...parts));
      const pile = h('div', { class: 'pile' });
      const hint = h('p', { class: 'soft center' }, t('Brush the sand off with your finger'));
      const page = h('div', { class: 'ask' }, roll, hint, pile);
      a.scene(page);
      flyIn([roll]);
      const sand = sheet(a, roll, 'sand');
      const { c, size } = sand;
      c.fillStyle = '#9a7548';
      c.fillRect(0, 0, size.w, size.h);
      for (let i = 0; i < 5000; i++) {
        c.fillStyle = `hsl(${30 + Math.random() * 12} 40% ${30 + Math.random() * 30}%)`;
        c.fillRect(Math.random() * size.w, Math.random() * size.h, 2, 2);
      }
      c.globalCompositeOperation = 'destination-out';
      const seen = new Set<number>();
      const brush = (e: PointerEvent) => {
        const p = sand.at(e);
        c.beginPath();
        c.arc(p.x, p.y, 34, 0, 7);
        c.fill();
        for (let x = -24; x <= 24; x += 24) for (let y = -24; y <= 24; y += 24) {
          const [cx, cy] = [Math.floor(((p.x + x) / size.w) * 12), Math.floor(((p.y + y) / size.h) * 8)];
          if (cx >= 0 && cx < 12 && cy >= 0 && cy < 8) seen.add(cx + cy * 12);
        }
        if (Math.random() < 0.25) sfx.scratch(), a.fx.burst(e.clientX, e.clientY, 2, '#c69a5e', 3);
        if (seen.size > 74 || (host.calm && seen.size > 8)) clear();
      };
      let clean = false;
      const clear = () => {
        if (clean) return;
        clean = true;
        sand.canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).onfinish = () => sand.canvas.remove();
        hint.textContent = t('Which pieces belong in the holes?');
        const scraps = shuffled([...gone, ...other]).map((w, i) => {
          const el = h('button', { class: `scrap r${i % 3}` }, w);
          const put = (slot: HTMLElement | undefined) => {
            if (!slot) return false;
            holes++;
            if (slot.dataset.w !== w) return a.bad(el), false;
            right++;
            el.remove();
            slot.textContent = w;
            slot.classList.add('full');
            a.good(slot, 8);
            if (--left === 0) {
              pile.replaceChildren();
              hint.replaceChildren(goRead(ref));
              a.fx.at(roll, 50);
              a.after(1900, next);
            }
            return true;
          };
          // A tap tries the first open hole.
          draggable(a, el, (x, y) => put(slots.find((s) => !s.classList.contains('full') && inside(s, x, y, 26))), () => put(slots.find((s) => !s.classList.contains('full'))));
          return el;
        });
        pile.append(...scraps);
        flyIn(scraps);
      };
      sand.canvas.addEventListener('pointermove', brush);
      sand.canvas.addEventListener('pointerdown', brush);
      const skip = pill(t('Blow it all away'), () => (skip.remove(), sfx.whoosh(), clear()));
      page.append(h('div', { class: 'pills' }, skip));
    });
  }
  if (!a.gone) a.finish({ score: a.score, share: right / Math.max(1, holes), line: t('{n} scrolls mended', { n: rounds.length }) });
}

// Say it like Jesus: His own Aramaic words, beat by beat.

function sayings(a: Arena) {
  const list = () => {
    a.picture(72);
    a.scene(h('div', { class: 'ask' }, h('h2', {}, t('His own words, in Aramaic')), h('p', { class: 'soft' }, t('The Gospels keep a few words just as He said them. How they sounded is our best guess: Galilee’s Aramaic has not been heard for centuries.')), h('div', { class: 'answers' }, ...BANK.sayings.map((s) => h('button', { class: 'answer', onclick: () => void learn(s) }, h('strong', {}, s[0]), h('br'), h('span', { class: 'soft' }, s[3])))), h('div', { class: 'pills' }, pill(t('Test me'), () => void test(), true))));
  };
  const learn = async (s: (typeof BANK.sayings)[number]) => {
    a.scene(h('div', { class: 'ask center' }, h('p', { class: `giant he ${s[1].length > 9 ? 'long' : ''}`, dir: 'rtl', lang: 'arc' }, s[1]), h('h2', {}, s[0]), h('p', {}, `“${s[3]}”`), h('div', { class: 'said' }), h('p', { class: 'soft' }, s[5]), goRead(s[4])));
    // A phone has a Hebrew voice at best, the nearest there is.
    const hear = () => void host.say(s[1], 'he-IL', 0.6);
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
  { key: 'build', title: msg('Build a verse'), under: msg('Hebrew and Greek, stone by stone'), how: msg('Drag the word stones into the line in the right order, or tap them. Under each one is how it sounds and what it means.'), icon: 'M3 19h18v-5H3z M5 14V9h7v5 M12 14V9h7v5 M8 9V4h8v5', art: 38, sound: 'birds', play: (a) => void build(a) },
  { key: 'letters', title: msg('Letter pictures'), under: msg('Watch an ox’s head become a letter'), how: '', straight: true, icon: 'M7 8l5 11 5-11z M7 8L4 4 M17 8l3-4', art: 46, sound: 'wind', play: letters },
  { key: 'course', title: msg('Read your first verse'), under: msg('Seven days to Genesis 1:1 in Hebrew'), how: '', straight: true, icon: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z M9 8h6 M9 12h6 M9 16h3', art: 61, sound: 'heaven', play: course },
  { key: 'torn', title: msg('Damaged scroll'), under: msg('Brush off the sand, fill the holes'), how: msg('Brush the sand away with your finger. Words have been torn out: drag in the pieces that belong, and leave the others.'), icon: 'M5 4h14v7l-3 2 3 2v5H5v-6l3-2-3-2z', art: 46, sound: 'wind', play: (a) => void torn(a) },
  { key: 'jesus', title: msg('Say it like Jesus'), under: msg('His own Aramaic words, beat by beat'), how: '', straight: true, icon: 'M4 9v6h3l5 4V5L7 9z M16 9a4 4 0 0 1 0 6 M18.500 6.500a8 8 0 0 1 0 11', art: 72, sound: 'lapping', play: sayings },
  { key: 'scribe', title: msg('Scribe’s desk'), under: msg('Dip the pen and copy a line by hand'), how: msg('Dip your reed pen and write over the faint letters without straying. Then count them, as the scribes did, and find your pupil’s mistake.'), icon: 'M20 4C12 5 7 10 6 18l-2 3 M6 18c6 0 11-4 14-14', art: 46, sound: 'fire', play: scribe },
];
