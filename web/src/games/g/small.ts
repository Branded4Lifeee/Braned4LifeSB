// The eight small games: a minute or two each, all hands.
import { BANK, bossOf, diceOf, fromQuestion, named, nameOf, placeOf, shuffled, some, today, whoSaid, type Mc } from '../bank';
import { host, msg, t } from '../host';
import { askMc, draggable, duel, flyIn, goRead, h, inside, pill, pop, sheet, shake, wait, type Arena, type Game } from '../kit';
import { save, state } from '../state';
import { play, sfx } from '../sound';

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

async function who(a: Arena) {
  a.showScore();
  const rows = shuffled(BANK.said);
  let [right, wrong] = [0, 0];
  for (let i = 0; i < 15 && wrong < 3 && !a.gone; i++) {
    (await askMc(a, whoSaid(undefined, rows[i]), Math.max(6, 10 - i * 0.25), 'who')) ? right++ : wrong++;
  }
  if (!a.gone) a.finish({ score: a.score, share: right / 12, line: right > 11 ? t('You know these voices') : t('{n} voices known', { n: right }), tell: t('Who said it? I knew {n} voices for {score} points.', { n: right, score: a.score }) });
}

// Place it: a pin on the map, and how far off it was.

async function placeIt(a: Arena) {
  a.showScore();
  a.fx.embers = false;
  const { canvas, c, size, at } = sheet(a);
  const [LON, LAT] = [34.5, 34.6];
  const K = Math.cos((LAT * Math.PI) / 180);
  const view = { x: LON, y: LAT, z: 24 };
  let goal: [number, number] | null = null;
  let pin: [number, number] | null = null;
  let drawn = 0;
  const label = h('div', { class: 'mapask' });
  const go = pill(t('Drop the pin'), () => settle?.(), true);
  const foot = h('div', { class: 'mapfoot' }, go);
  a.body.append(label, foot);
  let settle: (() => void) | null = null;
  const px = (lon: number, lat: number): [number, number] => [size.w / 2 + (lon - view.x) * K * view.z, size.h / 2 - (lat - view.y) * view.z];
  const geo = (x: number, y: number): [number, number] => [view.x + (x - size.w / 2) / (K * view.z), view.y - (y - size.h / 2) / view.z];
  const line = (pts: number[], close = false) => {
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c.lineTo(...px(pts[i], pts[i + 1]));
    if (close) c.closePath();
  };
  const paint = (now: number) => {
    const sea = c.createLinearGradient(0, 0, 0, size.h);
    sea.addColorStop(0, '#1b1a1c');
    sea.addColorStop(1, '#2a1c14');
    c.fillStyle = sea;
    c.fillRect(0, 0, size.w, size.h);
    c.lineJoin = 'round';
    for (const [wide, color] of [[9, 'rgb(226 181 102 / 0.07)'], [4, 'rgb(226 181 102 / 0.13)'], [1.3, '#d9ab62']] as const) {
      c.lineWidth = wide;
      c.strokeStyle = color;
      for (const l of BANK.map.coast) line(l), c.stroke();
    }
    c.lineWidth = 1;
    c.strokeStyle = 'rgb(150 185 200 / 0.4)';
    for (const l of BANK.map.river) line(l), c.stroke();
    c.fillStyle = 'rgb(130 170 190 / 0.35)';
    for (const l of BANK.map.lake) line(l, true), c.fill();
    if (pin && goal) {
      const [p, g] = [px(...pin), px(...goal)];
      const e = [p[0] + (g[0] - p[0]) * drawn, p[1] + (g[1] - p[1]) * drawn];
      c.setLineDash([7, 7]);
      c.lineWidth = 2.5;
      c.strokeStyle = '#ffe2a0';
      c.beginPath();
      c.moveTo(...p);
      c.lineTo(e[0], e[1]);
      c.stroke();
      c.setLineDash([]);
      const r = 10 + Math.sin(now / 200) * 3;
      c.fillStyle = 'rgb(232 134 58 / 0.5)';
      c.beginPath();
      c.arc(g[0], g[1], r * 1.7 * drawn, 0, 7);
      c.fill();
      c.fillStyle = '#ffe2a0';
      c.beginPath();
      c.arc(g[0], g[1], 6 * drawn, 0, 7);
      c.fill();
    }
    if (pin) {
      const [x, y] = px(...pin);
      const lift = goal ? 0 : 6 + Math.sin(now / 260) * 4;
      c.fillStyle = 'rgb(0 0 0 / 0.5)';
      c.beginPath();
      c.ellipse(x, y, 7, 3, 0, 0, 7);
      c.fill();
      c.fillStyle = '#e8863a';
      c.beginPath();
      c.moveTo(x, y - lift);
      c.bezierCurveTo(x - 20, y - 26 - lift, x - 13, y - 46 - lift, x, y - 46 - lift);
      c.bezierCurveTo(x + 13, y - 46 - lift, x + 20, y - 26 - lift, x, y - lift);
      c.fill();
      c.fillStyle = '#1c0f05';
      c.beginPath();
      c.arc(x, y - 31 - lift, 5, 0, 7);
      c.fill();
    }
  };
  a.loop((dt, now) => {
    if (goal && drawn < 1) drawn = Math.min(1, drawn + dt * 1.6);
    paint(now);
  });
  // One finger moves the land, two bring it nearer, a tap sets the pin.
  const fingers = new Map<number, { x: number; y: number }>();
  let far = 0;
  a.on(canvas, 'pointerdown', (e: PointerEvent) => (canvas.setPointerCapture(e.pointerId), fingers.set(e.pointerId, at(e)), fingers.size === 1 && (far = 0)));
  a.on(canvas, 'pointermove', (e: PointerEvent) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const now = at(e);
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const k = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y));
      zoom(k, (now.x + other.x) / 2, (now.y + other.y) / 2);
      far = 99;
    } else {
      view.x -= (now.x - was.x) / (K * view.z);
      view.y += (now.y - was.y) / view.z;
      far += Math.hypot(now.x - was.x, now.y - was.y);
    }
    fingers.set(e.pointerId, now);
  });
  a.on(canvas, 'pointerup', (e: PointerEvent) => {
    const p = at(e);
    if (fingers.delete(e.pointerId) && far < 9 && !goal) {
      pin = geo(p.x, p.y);
      go.disabled = false;
      sfx.tap();
    }
  });
  a.on(canvas, 'pointercancel', (e: PointerEvent) => fingers.delete(e.pointerId));
  a.on(canvas, 'wheel', (e: WheelEvent) => (e.preventDefault(), zoom(e.deltaY < 0 ? 1.15 : 0.87, e.offsetX, e.offsetY)), { passive: false });
  function zoom(k: number, x: number, y: number) {
    const before = geo(x, y);
    view.z = Math.max(10, Math.min(420, view.z * k));
    const after = geo(x, y);
    view.x += before[0] - after[0];
    view.y += before[1] - after[1];
  }
  const rounds = some(BANK.places, 6);
  let sum = 0;
  for (const [n, [what, where, lat, lon, ref]] of rounds.entries()) {
    if (a.gone) return;
    [pin, goal, drawn] = [null, null, 0];
    [view.x, view.y, view.z] = [lon > 38 ? 38 : lon < 26 ? 24 : 34.5, 35.2, Math.max(15, size.w / 24)];
    label.replaceChildren(h('p', { class: 'soft' }, `${n + 1} / ${rounds.length}`), h('h2', {}, what));
    flyIn([label], 'translateY(-30px)');
    go.disabled = true;
    go.textContent = t('Drop the pin');
    await new Promise<void>((r) => (settle = r));
    const [x1, y1] = [(pin![0] - lon) * K, pin![1] - lat];
    const km = Math.round(Math.hypot(x1, y1) * 111);
    goal = [lon, lat];
    play('stone', 0.4);
    const points = Math.max(0, Math.round(100 * Math.exp(-km / 260)));
    sum += points;
    label.replaceChildren(h('p', { class: 'soft' }, km < 40 ? t('Right on it') : t('{n} km away', { n: km })), h('h2', {}, where), goRead(ref));
    const mid = canvas.getBoundingClientRect();
    if (points > 45) a.good({ x: mid.left + size.w / 2, y: mid.top + size.h / 2 }, points);
    else a.bad(label), (a.score += points), a.showScore();
    go.textContent = n + 1 < rounds.length ? t('Next place') : t('See how you did');
    // The land slides so that both can be seen.
    const to = { x: (pin![0] + lon) / 2, y: (pin![1] + lat) / 2, z: Math.min(view.z, (Math.min(size.w, size.h) * 0.5) / Math.max(0.5, Math.hypot(x1, y1))) };
    const stop = a.loop(() => (['x', 'y', 'z'] as const).forEach((k) => (view[k] += (to[k] - view[k]) * 0.08)));
    a.after(1200, stop);
    await new Promise<void>((r) => (settle = r));
  }
  label.remove();
  a.finish({ score: a.score, share: sum / 480, line: sum > 420 ? t('You could walk it blind') : t('The map is getting clearer'), tell: t('Place it: {score} points on the map of the Bible.', { score: a.score }) });
}

// Put it in order: stones dragged into line.

async function order(a: Arena) {
  a.showScore();
  let right = 0;
  const rounds = 4;
  for (let n = 0; n < rounds && !a.gone; n++) {
    const count = 4 + Math.min(2, n);
    // Early rounds are far apart in time; later ones close together.
    const span = [66, 40, 24, 14][n];
    const from = Math.floor(Math.random() * (BANK.events.length - span + 1));
    const picked = some(BANK.events.slice(from, from + span).map((e, i) => ({ e, i })), count).sort((x, y) => x.i - y.i);
    let now = shuffled(picked);
    if (now.every((x, i) => x === picked[i])) now = [...picked].reverse();
    await new Promise<void>((done) => {
      const list = h('ol', { class: 'order' });
      const rows = new Map(now.map((x) => [x, h('li', { tabindex: '0' }, h('span', { class: 'grip', 'aria-hidden': 'true' }), h('span', {}, x.e[0]))]));
      const lay = () => {
        const before = new Map([...rows].map(([x, el]) => [x, el.getBoundingClientRect().top]));
        list.append(...now.map((x) => rows.get(x)!));
        rows.forEach((el, x) => {
          const d = before.get(x)! - el.getBoundingClientRect().top;
          if (d && !el.classList.contains('held') && !host.calm) el.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.22,1,0.36,1)' });
        });
      };
      const swap = (x: (typeof now)[0], to: number) => {
        const i = now.indexOf(x);
        if (to < 0 || to >= now.length || to === i) return false;
        now.splice(i, 1);
        now.splice(to, 0, x);
        sfx.tap();
        host.buzz(8);
        return true;
      };
      for (const [x, el] of rows) {
        let y0 = 0;
        el.addEventListener('pointerdown', (e) => {
          if (el.dataset.stuck) return;
          el.setPointerCapture(e.pointerId);
          y0 = e.clientY;
          el.classList.add('held');
        });
        el.addEventListener('pointermove', (e) => {
          if (!el.classList.contains('held')) return;
          const step = el.offsetHeight + 10;
          let d = e.clientY - y0;
          if (Math.abs(d) > step * 0.6 && swap(x, now.indexOf(x) + Math.sign(d))) {
            y0 += Math.sign(d) * step;
            d = e.clientY - y0;
            lay();
          }
          el.style.transform = `translateY(${d}px) scale(1.03)`;
        });
        const up = () => (el.classList.remove('held'), (el.style.transform = ''));
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('keydown', (e) => {
          const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
          if (d) e.preventDefault(), swap(x, now.indexOf(x) + d) && (lay(), el.focus());
        });
      }
      const check = async () => {
        ready.disabled = true;
        a.snuff();
        let ok = true;
        for (const [i, x] of now.entries()) {
          const el = rows.get(x)!;
          el.dataset.stuck = '1';
          const fits = x === picked[i];
          ok &&= fits;
          el.classList.add(fits ? 'right' : 'wrong');
          fits ? a.good(el, 6) : a.bad(el);
          await wait(330);
        }
        if (ok) right++;
        else {
          await wait(500);
          now = [...picked];
          lay();
        }
        picked.forEach((x) => rows.get(x)!.append(goRead(x.e[1])));
        ready.disabled = false;
        ready.textContent = n + 1 < rounds ? t('Next') : t('See how you did');
        ready.onclick = () => done();
      };
      const ready = h('button', { class: 'pill main' }, t('That is the order'));
      ready.onclick = () => void check();
      a.scene(h('div', { class: 'ask' }, h('h2', {}, t('Which came first?')), list, h('div', { class: 'pills' }, ready)));
      lay();
      flyIn([...list.children]);
      a.fuse(45 - n * 4, () => void check());
    });
  }
  if (!a.gone) a.finish({ score: a.score, share: right / rounds, line: t('{n} of {all} in order', { n: right, all: rounds }) });
}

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

async function tablets(a: Arena) {
  a.showScore();
  const myths = some(BANK.myths, 7);
  const truths = shuffled(BANK.truths);
  let right = 0;
  for (const [n, [myth, about, ref]] of myths.entries()) {
    if (a.gone) return;
    await new Promise<void>((done) => {
      let open = true;
      const stones = shuffled([{ text: myth, ref, myth: true }, ...truths.slice(n * 2, n * 2 + 2).map(([text, r]) => ({ text, ref: r, myth: false }))]);
      const els = stones.map((s, i) => h('button', { class: `tablet r${i}`, onclick: () => hit(i) }, h('span', {}, s.text)));
      const foot = h('div', { class: 'told', 'aria-live': 'polite' });
      const hit = (i: number) => {
        if (!open) return;
        open = false;
        a.snuff();
        const m = stones.findIndex((s) => s.myth);
        sfx.stone();
        if (i === m) {
          right++;
          a.good(els[m], 15);
        } else if (i >= 0) a.bad(els[i]);
        sfx.crack();
        shatter(a, els[m]);
        els.forEach((el, j) => j !== m && el.classList.add('true'));
        foot.append(h('p', {}, about), goRead(ref), pill(t('Next'), () => done(), true));
        flyIn([...foot.children]);
        foot.scrollIntoView({ block: 'end', behavior: host.calm ? 'auto' : 'smooth' });
      };
      a.scene(h('div', { class: 'ask' }, h('h2', {}, t('Break the one that is not in the Bible')), h('div', { class: 'tablets' }, ...els), foot));
      flyIn(els, 'translateY(-80vh)');
      els.forEach((_, i) => a.after(300 + i * 80, () => (sfx.stone(), host.buzz(10))));
      a.fuse(25, () => hit(-1));
    });
  }
  if (!a.gone) a.finish({ score: a.score, share: right / myths.length, line: t('{n} of {all} myths broken', { n: right, all: myths.length }), tell: t('I broke {n} of {all} Bible myths. Can you tell which are not in there?', { n: right, all: myths.length }) });
}
function shatter(a: Arena, el: HTMLElement) {
  const r = el.getBoundingClientRect();
  a.fx.burst(r.left + r.width / 2, r.top + r.height / 2, 50, '#a08d74', 11);
  shake(a.body);
  const inner = el.firstElementChild!;
  const cuts = ['0 0, 46% 0, 38% 52%, 0 44%', '46% 0, 100% 0, 100% 38%, 38% 52%', '0 44%, 38% 52%, 52% 100%, 0 100%', '38% 52%, 100% 38%, 100% 100%, 52% 100%'];
  const bits = cuts.map((p) => h('span', { class: 'shard', style: `clip-path:polygon(${p})`, 'aria-hidden': 'true' }, inner.textContent));
  el.classList.add('broken');
  el.append(...bits);
  bits.forEach((b, i) => b.animate([{ transform: 'none' }, { transform: `translate(${(i % 2 ? 1 : -1) * 26}px, ${i > 1 ? 34 : 10}px) rotate(${(i % 2 ? 1 : -1) * 9}deg)`, opacity: 0.4 }], { duration: 700, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'forwards' }));
}

// Prophet or king: throw the name left or right.

function sort(a: Arena) {
  a.showScore();
  const names = shuffled(BANK.names);
  let [n, right, miss] = [0, 0, 0];
  const deck = h('div', { class: 'deck' });
  const sides = (['p', 'k'] as const).map((k) => h('button', { class: `side-${k}`, onclick: () => throwIt(k) }, k === 'p' ? t('Prophet') : t('King')));
  a.scene(h('div', { class: 'sort' }, deck, h('div', { class: 'sides' }, ...sides)));
  let card: HTMLElement | null = null;
  const deal = () => {
    if (n >= names.length) return stop();
    card = h('div', { class: 'namecard' }, h('h1', {}, names[n][0]), h('p', { class: 'soft' }, named(names[n][2])));
    const el = card;
    let dx0 = 0;
    draggable(a, el, () => {
      if (Math.abs(dx0) < 70) return false;
      throwIt(dx0 < 0 ? 'p' : 'k', dx0);
      return true;
    }, undefined, (dx) => {
      dx0 = dx;
      sides[0].classList.toggle('near', dx < -50);
      sides[1].classList.toggle('near', dx > 50);
    });
    deck.append(el);
    el.animate([{ transform: 'translateY(60px) scale(0.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(0.34,1.5,0.5,1)' });
  };
  const throwIt = (k: 'p' | 'k', from = 0) => {
    const el = card;
    if (!el || a.over) return;
    card = null;
    el.dataset.stuck = '1';
    const ok = names[n][1] === k;
    const way = k === 'p' ? -1 : 1;
    sides.forEach((s) => s.classList.remove('near'));
    if (ok) right++, a.good(sides[k === 'p' ? 0 : 1], 5), a.addTime(0.6);
    else miss++, a.bad(deck), a.addTime(-3);
    el.classList.add(ok ? 'right' : 'wrong');
    el.animate([{ transform: `translateX(${from}px) rotate(${from / 30}deg)` }, { transform: `translate(${way * 130}vw, -40px) rotate(${way * 40}deg)` }], { duration: 420, easing: 'ease-in', fill: 'forwards' }).onfinish = () => el.remove();
    n++;
    a.after(120, deal);
  };
  const stop = () => a.finish({ score: a.score, share: right / 30, line: t('{n} right, {miss} wrong', { n: right, miss }), tell: t('Prophet or king? I sorted {n} names before the fuse burned down.', { n: right }) });
  a.on(window, 'keydown', (e: KeyboardEvent) => (e.key === 'ArrowLeft' ? throwIt('p') : e.key === 'ArrowRight' && throwIt('k')));
  deal();
  a.fuse(40, stop);
}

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
  { key: 'daily', title: msg('Daily verse puzzle'), under: msg('One missing word, the same for everyone'), how: '', straight: true, icon: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M16.5 13v7 M13 16.500h7', art: 46, sound: 'birds', play: daily },
  { key: 'drill', title: msg('Sword drill'), under: msg('Race to the verse'), how: msg('A reference appears. Spin the wheels to the book, chapter and verse, then strike before the fuse burns down. In the two-player game, name the book first.'), icon: 'M20 4l-9.500 9.500 M20 4h-4l-8 8 4 4 8-8z M6.500 12.500l5 5 M8 16l-4 4', art: 31, sound: 'march', play: (a) => void drill(a), duel: (a) => void duel(a, drillDuel) },
  { key: 'who', title: msg('Who said it?'), under: msg('A voice, four names, ten seconds'), how: msg('Read the words and tap who said them. Three mistakes end it, and the fuse gets shorter.'), icon: 'M4 5h16v11H10l-5 4v-4H4z M9.500 9a2.500 2 0 1 1 2.500 2.500v.5 M12 13.800v.1', art: 63, sound: 'murmur', play: (a) => void who(a), duel: (a) => void duel(a, () => whoSaid()) },
  { key: 'place', title: msg('Place it'), under: msg('Drop the pin where it happened'), how: msg('Move and pinch the map, tap to set your pin, then drop it. The closer you are, the more it is worth.'), icon: 'M12 21c5-5 7-8 7-11a7 7 0 1 0-14 0c0 3 2 6 7 11z M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', art: 59, sound: 'wind', play: (a) => void placeIt(a) },
  { key: 'order', title: msg('Put it in order'), under: msg('Drag what happened into line'), how: msg('Drag the events so that the earliest is on top. Each round they lie closer together in time.'), icon: 'M8 6h12 M8 12h12 M8 18h12 M4 5v14 M2.500 17l1.500 2 1.500-2', art: 6, sound: 'wind', play: (a) => void order(a) },
  { key: 'lamp', title: msg('Guess the engraving'), under: msg('Your finger is the lamp'), how: msg('The picture is in the dark. Move your lamp over it and name the scene before the oil runs out.'), icon: 'M9 21h6 M10 18h4 M12 3a6 6 0 0 0-3.500 11c.8.7 1.500 1.500 1.500 2.500h4c0-1 .7-1.800 1.500-2.500A6 6 0 0 0 12 3z', art: 84, sound: 'night', play: (a) => void lamp(a) },
  { key: 'myth', title: msg('Two truths and a myth'), under: msg('Break the one that is not in there'), how: msg('Two of these are really in the Bible. One only sounds like it. Tap the false tablet to break it.'), icon: 'M6 21V9a6 6 0 0 1 12 0v12z M12 7l-2 5 4 2-2 5', art: 44, sound: 'fire', play: (a) => void tablets(a) },
  { key: 'sort', title: msg('Prophet or king?'), under: msg('Throw each name left or right'), how: msg('Throw prophets to the left and kings to the right, as fast as you can. A mistake burns three seconds.'), icon: 'M4 8l4 4 4-7 4 7 4-4-2 11H6z', art: 36, sound: 'beat-140', play: sort, duel: (a) => void duel(a, () => {
    const dice = Math.random;
    return dice() < 0.5 ? fromQuestion(some(BANK.questions, 1)[0]) : some(bossOf(some(BANK.books, 1)[0][1]), 1)[0];
  }) },
];
