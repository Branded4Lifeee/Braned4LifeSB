// Bible quest: a road through all 66 books. Reading a book opens it, and so
// does driving the shadow off the one before. In each there is a scene, and
// then the shadow: right answers put light in your hand, and you throw it.
import { artFor, BANK, bossOf, named } from '../bank';
import { host, t } from '../host';
import { askMc, flyIn, goRead, h, pill, sheet, svg, wait, type Arena } from '../kit';
import { bookRead, state } from '../state';
import { bed, play, sfx } from '../sound';

const LANDS: [number, string, number, string][] = [
  [0, 'The beginning', 6, 'wind'],
  [5, 'The land', 38, 'march'],
  [17, 'The songs', 36, 'heaven'],
  [22, 'The prophets', 44, 'fire'],
  [39, 'The Gospels', 63, 'lapping'],
  [43, 'To the ends of the earth', 91, 'waves'],
  [44, 'The letters', 46, 'birds'],
  [65, 'The last day', 93, 'storm'],
];
const landOf = (i: number) => LANDS.filter((l) => l[0] <= i).pop()!;
const LAND_NAMES = (): Record<string, string> => ({ 'The beginning': t('The beginning'), 'The land': t('The land'), 'The songs': t('The songs'), 'The prophets': t('The prophets'), 'The Gospels': t('The Gospels'), 'To the ends of the earth': t('To the ends of the earth'), 'The letters': t('The letters'), 'The last day': t('The last day') });

const open = (i: number) => i === 0 || bookRead(BANK.books[i][0]) || BANK.books[i - 1][1] in state.quest || BANK.books[i][1] in state.quest;

export function quest(a: Arena) {
  const names = LAND_NAMES();
  const map = () => {
    a.over = false;
    a.hud.replaceChildren();
    a.picture(landOf(BANK.books.findIndex((b) => !(b[1] in state.quest)))[2]);
    const won = Object.keys(state.quest).length;
    const STEP = 104;
    const at = (i: number) => ({ x: 50 + Math.sin(i * 0.95) * 31, y: 70 + i * STEP });
    const high = BANK.books.length * STEP + 80;
    const road = (to: number) => Array.from({ length: to * 6 + 1 }, (_, k) => at(k / 6)).map((p, k) => `${k ? 'L' : 'M'}${p.x} ${p.y}`).join('');
    // The way walked is lit as far as it goes without a gap.
    let lit = 0;
    while (lit < 65 && BANK.books[lit][1] in state.quest) lit++;
    const land = h('div', { class: 'questmap', style: `height:${high}px` });
    land.innerHTML = `<svg viewBox="0 0 100 ${high}" preserveAspectRatio="none" aria-hidden="true"><path class="way" d="${road(65)}"/><path class="lit" d="${road(lit)}"/></svg>`;
    BANK.books.forEach(([, code, name], i) => {
      const p = at(i);
      const start = LANDS.find((l) => l[0] === i);
      if (start) land.append(h('div', { class: 'land', style: `top:${p.y - 52}px` }, h('img', { src: host.art(start[2], true), alt: '', loading: 'lazy' })), h('h3', { class: 'landname', style: `top:${p.y - 16}px;${p.x > 50.5 ? 'left' : 'right'}:0` }, names[start[1]]));
      const stars = state.quest[code];
      land.append(h('button', { class: `node ${stars ? 'won' : open(i) ? 'open' : 'shut'}`, style: `left:${p.x}%;top:${p.y}px`, onclick: () => (open(i) ? void arrive(i) : closed(i)) }, h('span', {}, stars ? '✦'.repeat(stars) : open(i) ? '' : svg('M7 11V8a5 5 0 0 1 10 0v3 M5 11h14v9H5z')), h('b', {}, name)));
    });
    a.scene(h('div', { class: 'questhead' }, h('h2', {}, t('{n} of 66 books lit', { n: won }))), land);
    const next = land.querySelector('.node.open') as HTMLElement | null;
    if (next) a.body.scrollTop = Math.max(0, next.offsetTop - a.body.clientHeight / 2);
  };
  const closed = (i: number) => {
    const [, code, name] = BANK.books[i];
    a.scene(h('div', { class: 'ask' }, h('h2', {}, t('{book} is still dark', { book: name })), h('p', {}, t('Read any chapter of it and the way opens, or come by the road from {book}.', { book: BANK.books[i - 1][2] })), h('div', { class: 'pills' }, goReadPill(`${code} 1`), pill(t('Back to the map'), map))));
  };
  const goReadPill = (ref: string) => {
    const b = goRead(ref, t('Read {place}', { place: named(ref) }));
    b.className = 'pill main';
    return b;
  };
  const arrive = async (i: number) => {
    const [, code, name] = BANK.books[i];
    const [, , art, sound] = landOf(i);
    const mine = artFor(code);
    a.picture(BANK.art.some((x) => x[2].startsWith(`${code} `)) ? mine : art);
    bed(sound, 0.42);
    sfx.whoosh();
    const [at, text] = BANK.verses[code][Math.floor(Math.random() * Math.min(6, BANK.verses[code].length))];
    const words = text.split(' ').map((w) => h('span', { class: 'w' }, `${w} `));
    const go = h('div', { class: 'pills' }, pill(t('Face the shadow'), () => void fight(i), true), pill(t('Back to the map'), map));
    a.scene(h('div', { class: 'road' }, h('h1', {}, name), h('p', { class: 'tale' }, ...words), goRead(`${code} ${at}`), go));
    flyIn([a.body.querySelector('h1')!, go]);
    for (const w of words) {
      if (!w.isConnected) return;
      w.classList.add('in');
      if (!host.calm) await wait(90);
    }
  };
  const fight = async (i: number) => {
    const [, code, name] = BANK.books[i];
    const asks = bossOf(code);
    // Later books are held harder.
    const need = 4 + Math.floor(i / 22);
    let dark = need;
    let lives = 3;
    a.combo = 0;
    bed('storm', 0.42);
    play('rumble', 0.6);
    // The shadow: smoke and two eyes, over the picture; it shrinks as it is hit.
    const layer = h('div', { class: 'shadowbox' });
    const field = h('div', { class: 'field' });
    a.body.replaceChildren(layer, field);
    const { c, size, canvas } = sheet(a, layer, 'pic');
    let hurt = 0;
    let lunge = 0;
    let level = 1;
    const puffs = Array.from({ length: 34 }, () => ({ a: Math.random() * 7, r: Math.random(), s: 0.5 + Math.random(), v: 0.2 + Math.random() * 0.5 }));
    const stop = a.loop((dt, now) => {
      if (!canvas.isConnected) return void stop();
      level += (dark / need - level) * 0.06;
      hurt = Math.max(0, hurt - dt * 1.7);
      lunge = Math.max(0, lunge - dt * 1.5);
      c.clearRect(0, 0, size.w, size.h);
      const R = Math.min(size.w, size.h) * (0.25 + level * 0.27) * (1 + lunge * 0.6);
      const [x, y] = [size.w / 2 + Math.sin(now / 900) * 14 + (hurt ? (Math.random() - 0.5) * 26 * hurt : 0), size.h * 0.5 + Math.sin(now / 640) * 9 + lunge * 50];
      for (const p of puffs) {
        const w = p.a + (now / 1000) * p.v;
        const [px, py] = [x + Math.cos(w) * R * p.r * 1.15, y + Math.sin(w * 1.1) * R * p.r * 0.85];
        const r = R * 0.55 * p.s;
        const g = c.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, `rgb(${10 + hurt * 150} ${5 + hurt * 70} ${8 + hurt * 20} / 0.72)`);
        g.addColorStop(1, 'rgb(4 2 6 / 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(px, py, r, 0, 7);
        c.fill();
      }
      const blink = Math.sin(now / 1300) > 0.985 ? 0.1 : 1;
      for (const d of [-1, 1]) {
        c.save();
        c.translate(x + d * R * 0.27, y - R * 0.08);
        c.rotate(d * 0.32);
        c.scale(1, 0.42 * blink);
        c.shadowColor = '#ff4a1c';
        c.shadowBlur = 24;
        c.fillStyle = hurt ? '#fff0c0' : '#ff6a2c';
        c.beginPath();
        c.arc(0, 0, R * 0.105, 0, 7);
        c.fill();
        c.restore();
      }
    });
    const hp = h('i');
    const life = h('span', { class: 'lives' });
    a.hud.replaceChildren(h('div', { class: 'fuse shade' }, hp), life);
    const bars = () => {
      hp.style.transform = `scaleX(${dark / need})`;
      life.textContent = '●'.repeat(lives) + '○'.repeat(3 - lives);
    };
    bars();
    // Questions are asked in the lower half, with the fuse above them.
    const real = a.body;
    let n = 0;
    while (dark > 0 && lives > 0 && !a.gone) {
      const q = asks[n++ % asks.length];
      a.body = field;
      const fuse = h('div', { class: 'fuse thin' }, h('i'));
      const asked = askMc(a, q, 0, 'small');
      field.prepend(fuse);
      a.body = real;
      let left = 18;
      const bar = fuse.firstChild as HTMLElement;
      const burn = a.loop((dt) => {
        left -= dt;
        bar.style.transform = `scaleX(${Math.max(0, left / 18)})`;
        const late = [...field.querySelectorAll<HTMLButtonElement>('.answer')];
        if (left < 0 && late.length && !late[0].disabled) late.find((_, k) => k !== q.right)!.click(), burn();
        else if (late[0]?.disabled) burn();
      });
      const ok = await asked;
      burn();
      if (a.gone) return;
      if (ok) {
        await fling(a, field, canvas);
        if (a.gone) return;
        dark--;
        hurt = 1;
        const r = canvas.getBoundingClientRect();
        a.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 80, '#ffd98c', 12);
        play('thunder', 0.45);
        host.buzz(70);
      } else {
        lives--;
        lunge = 1;
        play('rumble', 0.7);
        a.root.classList.add('hit');
        a.after(500, () => a.root.classList.remove('hit'));
      }
      bars();
      await wait(500);
    }
    if (a.gone) return;
    if (dark === 0) {
      await wait(500);
      const before = state.quest[code] ?? 0;
      state.quest[code] = Math.max(before, lives);
      a.score = lives * 100 + need * 10;
      const next = BANK.books[i + 1];
      const card = BANK.cards.find((x) => x[2].startsWith(`${code} `));
      bed('heaven', 0.4);
      a.finish({ score: 0, share: lives / 3, line: t('{book} is in the light', { book: name }), again: false, tell: t('Bible quest: {n} of 66 books lit.', { n: Object.keys(state.quest).length }), extra: [card && h('p', { class: 'soft' }, t('A card is waiting in {place}.', { place: named(card[2]) })), h('div', { class: 'pills' }, next && pill(t('On to {book}', { book: next[2] }), () => ((a.over = false), void arrive(i + 1)), true), pill(t('Back to the map'), map))] });
    } else {
      a.scene(h('div', { class: 'ask center' }, h('h2', {}, t('The shadow holds {book}', { book: name })), h('p', {}, t('Read a chapter, and come back with more light.')), h('div', { class: 'pills' }, goReadPill(`${code} 1`), pill(t('Try again'), () => void fight(i)), pill(t('Back to the map'), map))));
    }
  };
  map();
}

/** Light in the hand: flick it up at the shadow. It goes by itself if you wait. */
function fling(a: Arena, field: HTMLElement, goal: HTMLElement): Promise<void> {
  return new Promise((done) => {
    const orb = h('button', { class: 'orb', 'aria-label': t('Throw the light') });
    field.replaceChildren(h('p', { class: 'soft center' }, t('Throw it!')), orb);
    flyIn([orb], 'scale(0)');
    let from: { x: number; y: number } | null = null;
    let gone = false;
    const go = (dx = 0) => {
      if (gone) return;
      gone = true;
      const [r, g] = [orb.getBoundingClientRect(), goal.getBoundingClientRect()];
      sfx.whoosh();
      orb.animate([{ transform: 'none' }, { transform: `translate(${dx * 1.4}px, ${(g.top + g.height / 2 - r.top) * 0.55}px) scale(0.9)`, offset: 0.55 }, { transform: `translate(${g.left + g.width / 2 - r.left - r.width / 2}px, ${g.top + g.height / 2 - r.top}px) scale(0.35)` }], { duration: 420, easing: 'ease-in', fill: 'forwards' }).onfinish = () => (orb.remove(), done());
    };
    orb.addEventListener('pointerdown', (e) => ((from = { x: e.clientX, y: e.clientY }), orb.setPointerCapture(e.pointerId)));
    orb.addEventListener('pointermove', (e) => from && from.y - e.clientY > 24 && go(e.clientX - from.x));
    orb.addEventListener('pointerup', () => go());
    orb.addEventListener('click', () => go());
    a.after(2600, () => go());
  });
}
