// The short games, a minute or two each: the sword drill, the engraving in
// the dark and the daily puzzle.
import { BANK, named, nameOf, placeOf, shuffled, some, today, type Mc } from '../bank';
import { host, msg, t } from '../host';
import { duel, goRead, h, pill, sheet, shake, type Arena, type Game } from '../kit';
import { earned } from '../run/purse';
import { save, state } from '../state';
import { sfx } from '../sound';

// Sword drill: three wheels to spin, book, chapter and verse, and a strike.

interface Wheel {
  el: HTMLElement;
  value(): number;
}
function wheel(a: Arena, items: string[], label: string, start = 0): Wheel {
  const ROW = 52;
  const list = h('ul', {}, ...items.map((x) => h('li', {}, x)));
  const el = h('div', { class: 'wheel', tabindex: '0', role: 'spinbutton', 'aria-label': label }, list);
  let y = start * ROW;
  let v = 0;
  let held: { y: number; at: number } | null = null;
  let shown = -1;
  const max = (items.length - 1) * ROW;
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    held = { y: e.clientY, at: e.timeStamp };
    v = 0;
  });
  el.addEventListener('pointermove', (e) => {
    if (!held) return;
    const d = held.y - e.clientY;
    v = (d / Math.max(8, e.timeStamp - held.at)) * 16;
    y = Math.max(-30, Math.min(max + 30, y + d));
    held = { y: e.clientY, at: e.timeStamp };
  });
  const up = () => (held = null);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => ((y = Math.max(0, Math.min(max, y + Math.sign(e.deltaY) * ROW))), e.preventDefault()), { passive: false });
  el.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }[e.key];
    if (step) (y = Math.max(0, Math.min(max, y + step * ROW))), e.preventDefault();
  });
  const stop = a.loop(() => {
    if (!el.isConnected && shown >= 0) return void stop();
    if (!held) {
      y += v;
      v *= 0.955;
      if (y < 0 || y > max) (y += ((y < 0 ? 0 : max) - y) * 0.3), (v *= 0.6);
      if (Math.abs(v) < 1.2) {
        v = 0;
        y += (Math.round(y / ROW) * ROW - y) * 0.25;
      }
    }
    list.style.transform = `translateY(${-y}px)`;
    const now = Math.max(0, Math.min(items.length - 1, Math.round(y / ROW)));
    if (now !== shown) {
      list.children[shown]?.classList.remove('on');
      list.children[now].classList.add('on');
      if (shown >= 0) sfx.tick();
      shown = now;
      el.setAttribute('aria-valuetext', items[now]);
    }
  });
  return { el, value: () => shown };
}

async function drill(a: Arena) {
  a.showScore();
  const refs = some(Object.entries(BANK.verses).flatMap(([c, vs]) => vs.map((v) => [`${c} ${v[0]}`, v[1]] as const)), 5);
  let struck = 0;
  for (const [ref, text] of refs) {
    if (a.gone) return;
    await new Promise<void>((done) => {
      const p = placeOf(ref);
      const book = BANK.books.findIndex((b) => b[0] === p.book);
      const books = wheel(a, BANK.books.map((b) => b[2]), t('Book'), 32);
      const nums = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));
      const chapters = wheel(a, nums(BANK.books[book][3]), t('Chapter'));
      const verses = wheel(a, nums(Math.max(p.verse! + 6, 24)), t('Verse'));
      const strike = pill(t('Strike'), () => {
        const ok = [books.value() === book, chapters.value() === p.chapter - 1, verses.value() === p.verse! - 1];
        if (ok.every(Boolean)) {
          const left = a.snuff();
          struck++;
          sfx.strike();
          box.classList.add('struck');
          a.good(box, 20 + Math.round(left * 30));
          box.append(h('p', { class: 'found' }, text));
          a.after(2600, done);
        } else {
          sfx.strike();
          shake(box);
          a.addTime(-3);
          [books, chapters, verses].forEach((w, i) => w.el.classList.toggle('ok', ok[i]));
        }
      }, true);
      const box = h('div', { class: 'drill' }, h('p', { class: 'soft' }, t('Find')), h('h1', {}, named(ref)), h('div', { class: 'wheels' }, books.el, chapters.el, verses.el), h('div', { class: 'pills' }, strike));
      a.scene(box);
      sfx.whoosh();
      a.fuse(40, () => {
        a.bad(box);
        strike.setAttribute('disabled', '');
        box.append(h('p', { class: 'found' }, text));
        a.after(2600, done);
      });
    });
  }
  a.finish({ score: a.score, share: struck / refs.length, line: t('{n} of {all} found', { n: struck, all: refs.length }), tell: t('Sword drill: I found {n} of {all} verses for {score} points. Beat me.', { n: struck, all: refs.length, score: a.score }) });
}
/** For two: whose eye is quicker, with the verse and four places. */
function drillDuel(): Mc {
  const [code, wrong] = [some(BANK.books, 1)[0][1], some(BANK.books, 4)];
  const v = some(BANK.verses[code], 1)[0];
  const options = shuffled([code, ...wrong.map((b) => b[1]).filter((c) => c !== code).slice(0, 3)]);
  return { prompt: v[1], options: options.map(nameOf), right: options.indexOf(code), ref: `${code} ${v[0]}` };
}

// Who said it: ten seconds, four names, until three mistakes.

// Place it: a pin on the map, and how far off it was.

// Put it in order: stones dragged into line.

// Guess the engraving: the picture is dark and your finger is the lamp.

async function lamp(a: Arena) {
  a.showScore();
  a.picture(null);
  const rounds = some(BANK.art, 6);
  let right = 0;
  for (const [n, title, ref] of rounds) {
    if (a.gone) return;
    const img = new Image();
    img.src = host.art(n, true);
    await img.decode().catch(() => {});
    await new Promise<void>((done) => {
      const box = h('div', { class: 'dark' });
      const oil = h('div', { class: 'oil', role: 'meter', 'aria-label': t('Oil') }, h('i'));
      const options = shuffled([title, ...some(BANK.art.filter((x) => x[0] !== n), 3).map((x) => x[1])]);
      const buttons = options.map((o) => h('button', { class: 'answer', onclick: () => pick(o) }, o));
      const names = h('div', { class: 'answers two' }, ...buttons);
      a.scene(h('div', { class: 'lamp' }, box, oil, names));
      const { canvas, c, size, at } = sheet(a, box, 'pic');
      let left = 1;
      let open = true;
      let lit = 0;
      const p = { x: size.w * (0.2 + Math.random() * 0.6), y: size.h * (0.2 + Math.random() * 0.6) };
      const aim = { ...p };
      a.on(canvas, 'pointermove', (e: PointerEvent) => {
        const q = at(e);
        if (open) left = Math.max(0, left - Math.hypot(q.x - aim.x, q.y - aim.y) / 5200);
        Object.assign(aim, q);
      });
      a.on(canvas, 'pointerdown', (e: PointerEvent) => Object.assign(aim, at(e)));
      const stop = a.loop((dt, now) => {
        if (!canvas.isConnected) return void stop();
        if (open) left = Math.max(0, left - dt / 34);
        else lit = Math.min(1, lit + dt * 1.4);
        p.x += (aim.x - p.x) * 0.2;
        p.y += (aim.y - p.y) * 0.2;
        (oil.firstChild as HTMLElement).style.transform = `scaleX(${left})`;
        const k = Math.max(size.w / img.width, size.h / img.height);
        const [w, hh] = [img.width * k, img.height * k];
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = '#060403';
        c.fillRect(0, 0, size.w, size.h);
        const r = (46 + left * 40) * (1 + Math.sin(now / 90) * 0.03 + Math.sin(now / 37) * 0.015) + lit * Math.max(size.w, size.h) * 1.3;
        c.save();
        c.beginPath();
        c.arc(p.x, p.y, r, 0, 7);
        c.clip();
        c.drawImage(img, (size.w - w) / 2, (size.h - hh) / 2, w, hh);
        const g = c.createRadialGradient(p.x, p.y, r * 0.1, p.x, p.y, r);
        g.addColorStop(0, 'rgb(255 190 100 / 0.24)');
        g.addColorStop(0.55, 'rgb(180 90 30 / 0.22)');
        g.addColorStop(1, `rgb(6 4 3 / ${1 - lit})`);
        c.fillStyle = g;
        c.fillRect(0, 0, size.w, size.h);
        c.restore();
      });
      function pick(o: string) {
        if (!open) return;
        open = false;
        buttons.forEach((b) => ((b.disabled = true), b.textContent === title && b.classList.add('right')));
        if (o === title) {
          right++;
          a.good(box, 10 + Math.round(left * 40));
        } else {
          a.bad(box);
          buttons.find((b) => b.textContent === o)!.classList.add('wrong');
        }
        oil.replaceWith(h('p', { class: 'where' }, goRead(ref)));
        a.after(2700, done);
      }
    });
  }
  if (!a.gone) a.finish({ score: a.score, share: right / rounds.length, line: t('{n} of {all} scenes named', { n: right, all: rounds.length }) });
}

// Two truths and a myth: three tablets, and a hammer for the false one.

// Prophet or king: throw the name left or right.

// The daily puzzle: one missing word, six tries, the same for everybody.

function daily(a: Arena) {
  a.fx.embers = true;
  const day = today();
  const [ref, text, word] = BANK.puzzles[day % BANK.puzzles.length];
  if (state.daily?.day !== day) {
    if (state.daily && (state.daily.day !== day - 1 || !state.daily.won)) state.streak = 0;
    state.daily = { day, tries: [], won: false };
  }
  const d = state.daily!;
  let typed = '';
  const marks = (w: string) => {
    const out = Array(word.length).fill('no') as ('yes' | 'near' | 'no')[];
    const rest = word.split('');
    [...w].forEach((x, i) => x === word[i] && ((out[i] = 'yes'), (rest[i] = '')));
    [...w].forEach((x, i) => out[i] === 'no' && rest.includes(x) && ((out[i] = 'near'), (rest[rest.indexOf(x)] = '')));
    return out;
  };
  const gap = h('span', { class: 'gap' });
  const cut = text.search(new RegExp(`\\b${word}\\b`));
  const rows = Array.from({ length: 6 }, () => h('div', { class: 'row' }, ...Array.from(word, () => h('span', { class: 'cell' }))));
  const keys = new Map<string, HTMLButtonElement>();
  const board = h('div', { class: 'keys' }, ...['qwertyuiop', 'asdfghjkl', '⏎zxcvbnm⌫'].map((r) => h('div', {}, ...[...r].map((k) => {
    const b = h('button', { onclick: () => press(k), class: /[a-z]/.test(k) ? '' : 'wide', 'aria-label': k === '⏎' ? t('Enter') : k === '⌫' ? t('Delete') : k }, k);
    keys.set(k, b);
    return b;
  }))));
  const color = (n: number, slow: boolean) => {
    const w = d.tries[n];
    marks(w).forEach((m, i) => {
      const cell = rows[n].children[i] as HTMLElement;
      cell.textContent = w[i];
      const show = () => {
        cell.classList.add(m);
        const key = keys.get(w[i])!;
        if (m === 'yes' || (m === 'near' && !key.classList.contains('yes')) || !key.className) key.className = m;
      };
      if (slow && !host.calm) {
        cell.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(90deg)', offset: 0.5 }, { transform: 'rotateX(0)' }], { duration: 420, delay: i * 130 });
        a.after(i * 130 + 210, () => (show(), m === 'yes' ? sfx.good(i + 1) : sfx.tap()));
      } else show();
    });
  };
  const paint = () => [...(rows[d.tries.length]?.children ?? [])].forEach((c, i) => ((c.textContent = typed[i] ?? ''), c.classList.toggle('full', !!typed[i])));
  const done = () => d.won || d.tries.length >= 6;
  const grid = () => d.tries.map((w) => marks(w).map((m) => ({ yes: '🟧', near: '🟨', no: '⬛' })[m]).join('')).join('\n');
  const close = () => {
    gap.textContent = word;
    gap.classList.add('full');
    board.replaceWith(h('div', { class: 'told' }, h('p', {}, d.won ? t('Found in {n}. Come back tomorrow for the next.', { n: d.tries.length }) : t('The word was “{word}”. There is another tomorrow.', { word })), d.won && state.streak > 1 && h('p', { class: 'gold' }, t('{n} days running', { n: state.streak })), goRead(ref), h('div', { class: 'pills' }, pill(t('Share'), async (e) => {
      const b = e.currentTarget as HTMLElement;
      if (await host.share(`Branded 4 Life · ${t('Daily verse puzzle')} ${day % 1000} · ${d.won ? d.tries.length : 'X'}/6\n${grid()}\nhttps://branded4life.net/StudyBible/games/daily`)) b.textContent = t('Copied');
    }, true), pill(t('All games'), () => a.leave()))));
  };
  const press = (k: string) => {
    if (done()) return;
    if (k === '⌫') typed = typed.slice(0, -1);
    else if (k === '⏎') {
      if (typed.length < word.length) return shake(rows[d.tries.length]);
      d.tries.push(typed);
      const n = d.tries.length - 1;
      d.won = typed === word;
      if (d.won) {
        earned('game', 'daily');
        state.streak++;
        state.light += 40 - n * 5;
        state.best.daily = Math.max(state.best.daily ?? 0, state.streak);
      }
      if (done()) state.plays.daily = (state.plays.daily ?? 0) + 1;
      save();
      typed = '';
      color(n, true);
      a.after(word.length * 130 + 500, () => {
        if (!done()) return;
        if (d.won) sfx.win(), a.fx.rain();
        else sfx.bad();
        close();
      });
      return;
    } else if (typed.length < word.length) (typed += k), sfx.scratch();
    paint();
  };
  a.on(window, 'keydown', (e: KeyboardEvent) => {
    const k = e.key === 'Enter' ? '⏎' : e.key === 'Backspace' ? '⌫' : e.key.toLowerCase();
    if (/^[a-z⏎⌫]$/.test(k) && !e.ctrlKey && !e.metaKey) e.preventDefault(), press(k);
  });
  a.scene(h('div', { class: 'daily' }, h('blockquote', {}, text.slice(0, cut), gap, text.slice(cut + word.length)), h('p', { class: 'soft' }, named(ref)), h('div', { class: 'rows' }, ...rows), board));
  gap.textContent = '\u2003'.repeat(3);
  d.tries.forEach((_, i) => color(i, false));
  if (done()) close();
}

export const SMALL: Game[] = [
  { key: 'daily', title: msg('Daily verse puzzle'), under: msg('One missing word, the same for everyone'), how: '', straight: true, icon: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M16.5 13v7 M13 16.500h7', art: 46, play: daily },
  { key: 'drill', title: msg('Sword drill'), under: msg('Race to the verse'), how: msg('A reference appears. Spin the wheels to the book, chapter and verse, then strike before the fuse burns down. In the two-player game, name the book first.'), icon: 'M20 4l-9.500 9.500 M20 4h-4l-8 8 4 4 8-8z M6.500 12.500l5 5 M8 16l-4 4', art: 31, play: (a) => void drill(a), duel: (a) => void duel(a, drillDuel) },
  { key: 'lamp', title: msg('Guess the engraving'), under: msg('Your finger is the lamp'), how: msg('The picture is in the dark. Move your lamp over it and name the scene before the oil runs out.'), icon: 'M9 21h6 M10 18h4 M12 3a6 6 0 0 0-3.500 11c.8.7 1.500 1.500 1.500 2.500h4c0-1 .7-1.800 1.500-2.500A6 6 0 0 0 12 3z', art: 84, play: (a) => void lamp(a) },
];
