// The games that grow over weeks: cards, roads, armor, hidden links, the
// forty days and the scrolls. The temple is in temple.ts.
import { BANK, named, placeOf, readKey, shuffled, some, today } from '../bank';
import { host, msg, t } from '../host';
import { draggable, flyIn, goRead, h, inside, pill, pop, shake, sheet, svg, wait, type Arena, type Game } from '../kit';
import { ARMOR, save, sealed, state, wasRead, worn } from '../state';
import { bed, play, sfx } from '../sound';

// Cards: a chapter read leaves a sealed pack; tear it open.

const KIND = { person: msg('Person'), place: msg('Place'), object: msg('Object') };
type Card = (typeof BANK.cards)[number];
function face(c: Card, big = false): HTMLElement {
  const el = h('div', { class: `card ${c[0]}${big ? ' large' : ''}` }, h('img', { src: host.art(c[3], false), alt: '', loading: 'lazy' }), h('div', { class: 'foil' }), h('div', { class: 'words' }, h('small', {}, t(KIND[c[0]])), h('strong', {}, c[1]), big && h('p', {}, c[4])));
  if (big) {
    // It turns in the light under the finger.
    const lean = (x: number, y: number) => {
      el.style.setProperty('--rx', `${(0.5 - y) * 28}deg`);
      el.style.setProperty('--ry', `${(x - 0.5) * 34}deg`);
      el.style.setProperty('--fx', `${x * 100}%`);
      el.style.setProperty('--fy', `${y * 100}%`);
    };
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      lean((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });
    el.addEventListener('pointerleave', () => lean(0.5, 0.5));
  }
  return el;
}
function cards(a: Arena) {
  const book = () => {
    const packs = sealed();
    const got = BANK.cards.filter((c) => c[1] in state.cards);
    const near = BANK.cards.filter((c) => !(c[1] in state.cards) && !wasRead(c[2]));
    a.scene(
      h('div', { class: 'binder' }, h('h2', {}, t('{n} of {all} cards', { n: got.length, all: BANK.cards.length })),
        packs.length ? h('button', { class: 'packs', onclick: () => tear(packs[0]) }, h('span', { class: 'pack' }), h('span', {}, h('strong', {}, t('Packs to open: {n}', { n: packs.length })), h('br'), t('Tap to open one'))) : h('p', { class: 'soft' }, t('Every card is hidden in a chapter. Read it, and the pack is here.')),
        h('div', { class: 'grid' }, ...got.map((c) => {
          const el = h('button', { class: 'bare', 'aria-label': c[1], onclick: () => show(c) }, face(c));
          return el;
        }), ...near.map((c) => h('button', { class: 'bare', onclick: () => host.open(placeOf(c[2])) }, h('div', { class: 'card none' }, h('strong', {}, '?'), h('small', {}, t('Read {place}', { place: named(c[2]) }))))))),
    );
  };
  const show = (c: Card) => {
    a.scene(h('div', { class: 'one' }, face(c, true), goRead(c[2]), h('div', { class: 'pills' }, pill(t('All cards'), book, true))));
    sfx.whoosh();
  };
  const tear = (c: Card) => {
    let torn = 0;
    const strip = h('span', { class: 'strip' });
    const pack = h('div', { class: 'pack giant', role: 'button', tabindex: '0', 'aria-label': t('Tear it open') }, strip, svg('M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 2-9z'));
    const open = () => {
      if (torn >= 1) return;
      torn = 1;
      state.cards[c[1]] = Date.now();
      state.light += 15;
      save();
      sfx.open();
      host.buzz(60);
      a.fx.at(pack, 80);
      pack.animate([{ transform: 'none' }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 400, fill: 'forwards' });
      a.after(330, () => {
        const card = face(c, true);
        a.scene(h('div', { class: 'one' }, card, goRead(c[2]), h('div', { class: 'pills' }, sealed().length > 0 && pill(t('Open the next'), () => tear(sealed()[0]), true), pill(t('All cards'), book))));
        if (!host.calm) card.animate([{ transform: 'perspective(900px) rotateY(180deg) scale(0.5)' }, { transform: 'perspective(900px) rotateY(0) scale(1)' }], { duration: 900, easing: 'cubic-bezier(0.22,1,0.36,1)' });
      });
    };
    let x0: number | null = null;
    pack.addEventListener('pointerdown', (e) => ((x0 = e.clientX), pack.setPointerCapture(e.pointerId)));
    pack.addEventListener('pointermove', (e) => {
      if (x0 === null || torn >= 1) return;
      const p = Math.min(1, Math.abs(e.clientX - x0) / (pack.offsetWidth * 0.75));
      strip.style.clipPath = `inset(0 0 0 ${p * 100}%)`;
      if (Math.random() < 0.3) sfx.scratch(), a.fx.burst(e.clientX, pack.getBoundingClientRect().top + 24, 2);
      if (p === 1) open();
    });
    pack.addEventListener('pointerup', () => (x0 = null));
    pack.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && open());
    a.scene(h('div', { class: 'one' }, pack, h('p', { class: 'soft' }, t('Swipe across the top to tear it')), h('div', { class: 'pills' }, pill(t('Open it'), open))));
    flyIn([pack], 'translateY(-60vh) rotate(-12deg)');
  };
  book();
}

// Choose the road: stand where they stood, and choose before you know.

function roads(a: Arena) {
  const list = () => {
    a.picture(75);
    a.scene(h('div', { class: 'pick' }, h('h2', {}, t('Whose place will you take?')), h('div', { class: 'faces' }, ...BANK.roads.map((r) => h('button', { class: 'face', onclick: () => void walk(r) }, h('img', { src: host.art(r[2], false), alt: '' }), h('strong', {}, r[1]), r[0] in state.roads && h('small', {}, t('{n} the same', { n: `${state.roads[r[0]]}/${r[5].length}` })))))));
    flyIn([...a.body.querySelectorAll('.face')]);
  };
  const walk = async ([key, who, art, sound, , steps]: (typeof BANK.roads)[number]) => {
    a.picture(art);
    bed(sound, 0.5);
    let same = 0;
    for (const [n, [what, options, took, then, ref]] of steps.entries()) {
      const [saying, box] = [h('p', { class: 'tale' }), h('div', { class: 'answers' })];
      const page = h('div', { class: 'road' }, h('p', { class: 'gold' }, t('You are {name}', { name: who })), saying, box);
      a.scene(page);
      // The words come one by one; a tap brings them all.
      const words = what.split(' ').map((w) => h('span', { class: 'w' }, `${w} `));
      saying.append(...words);
      let i = host.calm ? words.length : 0;
      words.slice(0, i).forEach((w) => w.classList.add('in'));
      page.addEventListener('pointerdown', () => (i = 1e4), { once: true });
      while (i < words.length && !a.gone) {
        words[i++].classList.add('in');
        await wait(/[.?!”]$/.test(words[i - 1].textContent!.trim()) ? 330 : 85);
      }
      words.forEach((w) => w.classList.add('in'));
      if (a.gone) return;
      const mine = await new Promise<number>((r) => {
        const buttons = options.map((o, j) => h('button', { class: 'answer', onclick: () => ((buttons.forEach((b) => (b.disabled = true)), buttons[j].classList.add('chosen'), sfx.stone(), host.buzz(30)), r(j)) }, o));
        box.append(...buttons);
        flyIn(buttons);
      });
      await wait(700);
      if (mine === took) same++;
      a.fx.burst(innerWidth / 2, innerHeight / 2, 40);
      sfx.whoosh();
      await new Promise<void>((r) => {
        const truth = h('div', { class: 'road' }, h('p', { class: 'soft' }, mine === took ? t('You chose the same road.') : t('You chose: {road}', { road: options[mine] })), h('h2', {}, options[took]), h('p', { class: 'tale in' }, then), goRead(ref), h('div', { class: 'pills' }, pill(n + 1 < steps.length ? t('Go on') : t('To the end'), () => r(), true)));
        a.scene(truth);
        flyIn([...truth.children]);
      });
    }
    if (a.gone) return;
    state.roads[key] = Math.max(state.roads[key] ?? 0, same);
    a.finish({ score: 0, share: 0.7, line: t('You walked with {name}', { name: who }) });
  };
  list();
}

// Armor of God: forge a piece for each habit kept, then stand behind the shield.

const PIECES: Record<(typeof ARMOR)[number], [string, string, string, string]> = {
  belt: [msg('Belt of truth'), msg('Say one true thing you have been avoiding, even if only to God.'), 'EPH 6:14', 'M24 60h52v9H24z M44 57h12v15H44z'],
  plate: [msg('Breastplate of righteousness'), msg('Do one right thing today that nobody asked you to do.'), 'EPH 6:14', 'M28 30q22 10 44 0l4 24q-26 12-52 0z M50 35v22'],
  shoes: [msg('Shoes of peace'), msg('Make peace, or bring someone good news.'), 'EPH 6:15', 'M32 104h13v11H24z M55 104h13l8 11H55z'],
  shield: [msg('Shield of faith'), msg('Pray about the thing you worry about most.'), 'EPH 6:16', 'M4 46q14-1 18-6 4 5 18 6 0 28-18 38Q4 74 4 46z M22 48v26 M12 58h20'],
  helmet: [msg('Helmet of salvation'), msg('Read a chapter today.'), 'EPH 6:17', 'M37 22a13 13 0 0 1 26 0v7H37z M50 9V2 M44 22h12'],
  sword: [msg('Sword of the Spirit'), msg('Say a verse from memory.'), 'EPH 6:17', 'M84 78V30l4-8 4 8v48z M78 78h20 M88 78v12'],
};
function armor(a: Arena) {
  const kept = (p: string) => (p === 'helmet' ? Object.values(host.read).some((at) => Date.now() - at < 864e5) : p === 'shield' ? host.prayed : p === 'sword' ? host.learned : false);
  const room = () => {
    a.picture(97);
    const on = ARMOR.filter(worn).length;
    const man = h('div', { class: 'man' });
    man.innerHTML = `<svg viewBox="0 0 100 122" role="img"><g class="body"><circle cx="50" cy="20" r="11"/><path d="M50 32c-15 0-23 6-24 20l-2 22h9l2-12v55h12V80h6v37h12V62l2 12h9l-2-22c-1-14-9-20-24-20z"/></g>${ARMOR.map((p) => `<path class="piece ${worn(p) ? 'on' : ''}" data-p="${p}" d="${PIECES[p][3]}"/>`).join('')}</svg>`;
    man.firstElementChild!.setAttribute('aria-label', t('{n} of 6 pieces on', { n: on }));
    a.scene(h('div', { class: 'armory' }, h('h2', {}, on === 6 ? t('Fully armed') : t('{n} of 6 pieces on', { n: on })), h('div', { class: 'two' }, man, h('div', { class: 'pieces' }, ...ARMOR.map((p) => h('button', { class: worn(p) ? 'on' : '', onclick: () => ask(p) }, h('strong', {}, t(PIECES[p][0])), h('small', {}, worn(p) ? t('{n} days left', { n: 7 - (today() - state.armor[p]) }) : kept(p) ? t('Ready to forge') : t('Not on')))))), h('div', { class: 'pills' }, h('button', { class: 'pill main', disabled: on === 0, onclick: () => stand(a, on) }, t('Stand against the arrows')))));
  };
  const ask = (p: (typeof ARMOR)[number]) => {
    a.scene(h('div', { class: 'ask' }, h('h2', {}, t(PIECES[p][0])), h('blockquote', {}, t(PIECES[p][1])), goRead(PIECES[p][2]), kept(p) && h('p', { class: 'gold' }, t('You have already done this.')), h('div', { class: 'pills' }, pill(t('I did it, light the forge'), () => forge(p), true), pill(t('Not yet'), room))));
  };
  // Three blows, each when the closing ring meets the glowing one.
  const forge = (p: (typeof ARMOR)[number]) => {
    let blows = 0;
    let r = 1;
    let speed = 0.62;
    const ring = h('span', { class: 'closing' });
    const iron = h('div', { class: 'iron' });
    iron.innerHTML = `<svg viewBox="0 0 100 122"><path d="${PIECES[p][3]}"/></svg>`;
    const line = h('p', { class: 'soft', 'aria-live': 'polite' }, t('Strike when the ring meets the glow'));
    const strike = () => {
      if (blows > 2) return;
      const off = Math.abs(r - 0.34);
      if (off < 0.13 || host.calm) {
        blows++;
        speed += 0.16;
        r = 1;
        play('stone', 0.5);
        sfx.strike();
        a.fx.at(iron, 50, '#ffb04d');
        pop(iron);
        host.buzz(50);
        iron.style.setProperty('--heat', String(blows / 3));
        line.textContent = [t('Again'), t('Once more')][blows - 1] ?? t('It holds');
        if (blows === 3) {
          state.armor[p] = today();
          state.light += 12;
          save();
          sfx.open();
          a.after(1300, room);
        }
      } else sfx.tap(), shake(iron), (line.textContent = r > 0.34 ? t('Too soon') : t('Too late'));
    };
    const stop = a.loop((dt) => {
      if (!ring.isConnected) return void stop();
      r -= dt * speed;
      if (r < 0.12) r = 1;
      ring.style.transform = `scale(${r})`;
    });
    const anvil = h('button', { class: 'anvil', 'aria-label': t('Strike'), onpointerdown: strike, onclick: (e: MouseEvent) => e.detail === 0 && strike() }, h('span', { class: 'aim' }), ring, iron);
    a.scene(h('div', { class: 'ask forge' }, h('h2', {}, t(PIECES[p][0])), anvil, line));
    bed('fire', 0.6);
  };
  room();
}
/** Burning arrows come out of the dark; the shield goes where the finger goes. */
function stand(a: Arena, on: number) {
  a.showScore();
  a.picture(null);
  bed('storm', 0.4);
  const { canvas, c, size, at } = sheet(a);
  const shield = { x: size.w / 2, y: size.h * 0.62 };
  const aim = { ...shield };
  let lives = on;
  let time = 0;
  let next = 0.8;
  let blocked = 0;
  let flash = 0;
  let arrows: { x: number; y: number; z: number; tx: number; ty: number; v: number }[] = [];
  const move = (e: PointerEvent) => Object.assign(aim, at(e));
  a.on(canvas, 'pointermove', move);
  a.on(canvas, 'pointerdown', move);
  a.on(window, 'keydown', (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-70, 0], ArrowRight: [70, 0], ArrowUp: [0, -70], ArrowDown: [0, 70] }[e.key];
    if (d) (aim.x += d[0]), (aim.y += d[1]);
  });
  const R = Math.min(92, size.w * 0.2);
  const say = h('div', { class: 'mapask' }, h('h2', {}, t('Move the shield to the arrows')));
  a.body.append(say);
  a.after(2600, () => say.remove());
  const stop = a.loop((dt, now) => {
    time += dt;
    shield.x += (aim.x - shield.x) * 0.28;
    shield.y += (aim.y - shield.y) * 0.28;
    if ((next -= dt) < 0) {
      next = Math.max(0.34, 1.25 - time * 0.018) * (0.7 + Math.random() * 0.6);
      arrows.push({ x: size.w * (0.3 + Math.random() * 0.4), y: size.h * 0.24, z: 0, tx: size.w * (0.1 + Math.random() * 0.8), ty: size.h * (0.38 + Math.random() * 0.5), v: 0.5 + time * 0.007 });
      sfx.whoosh();
    }
    const g = c.createRadialGradient(size.w / 2, size.h * 0.24, 10, size.w / 2, size.h * 0.3, size.h * 0.9);
    g.addColorStop(0, '#5a2410');
    g.addColorStop(0.4, '#1c0d08');
    g.addColorStop(1, '#070403');
    c.fillStyle = g;
    c.fillRect(0, 0, size.w, size.h);
    // Where each will land shows a moment before it does.
    for (const s of arrows) {
      const k = s.z * s.z;
      const [x, y] = [s.x + (s.tx - s.x) * k, s.y + (s.ty - s.y) * k];
      c.strokeStyle = `rgb(255 120 50 / ${s.z * 0.55})`;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(s.tx, s.ty, 14 + (1 - s.z) * 50, 0, 7);
      c.stroke();
      const wide = 3 + k * 30;
      const f = c.createRadialGradient(x, y, 0, x, y, wide);
      f.addColorStop(0, '#fff1c4');
      f.addColorStop(0.35, '#ff9a3c');
      f.addColorStop(1, 'rgb(255 80 20 / 0)');
      c.fillStyle = f;
      c.beginPath();
      c.arc(x, y, wide, 0, 7);
      c.fill();
      c.strokeStyle = '#d9b98a';
      c.lineWidth = 1 + k * 4;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x - (s.tx - s.x) * 0.12 * (0.3 + k), y - (s.ty - s.y) * 0.16 * (0.3 + k));
      c.stroke();
      s.z += dt * s.v;
      if (s.z >= 1) {
        const p = canvas.getBoundingClientRect();
        if (Math.hypot(s.tx - shield.x, s.ty - shield.y) < R * 1.12) {
          blocked++;
          play('stone', 0.35);
          a.good({ x: s.tx + p.left, y: s.ty + p.top }, 5);
        } else {
          lives--;
          flash = 1;
          a.bad();
          a.fx.burst(s.tx + p.left, s.ty + p.top, 40, '#ff5a2a');
        }
      }
    }
    arrows = arrows.filter((s) => s.z < 1);
    // The shield, seen from behind it.
    c.save();
    c.translate(shield.x, shield.y);
    c.rotate((aim.x - shield.x) / 500);
    const m = c.createRadialGradient(-R * 0.3, -R * 0.4, 4, 0, 0, R * 1.1);
    m.addColorStop(0, 'rgb(255 222 150 / 0.95)');
    m.addColorStop(0.5, 'rgb(176 112 46 / 0.92)');
    m.addColorStop(1, 'rgb(70 36 14 / 0.94)');
    c.fillStyle = m;
    c.beginPath();
    c.arc(0, 0, R, 0, 7);
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = '#e8bd70';
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = 'rgb(255 240 205 / 0.8)';
    c.beginPath();
    c.moveTo(0, -R * 0.55);
    c.lineTo(0, R * 0.55);
    c.moveTo(-R * 0.36, -R * 0.16);
    c.lineTo(R * 0.36, -R * 0.16);
    c.stroke();
    c.restore();
    for (let i = 0; i < on; i++) {
      c.globalAlpha = i < lives ? 1 : 0.2;
      c.fillStyle = '#ffcf7a';
      c.beginPath();
      c.arc(size.w / 2 + (i - (on - 1) / 2) * 24, size.h - 34 + Math.sin(now / 300 + i) * 2, 7, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
    if (flash > 0) {
      c.fillStyle = `rgb(255 50 20 / ${flash * 0.4})`;
      c.fillRect(0, 0, size.w, size.h);
      flash -= dt * 2.4;
    }
    if (lives <= 0 || time > 75) {
      stop();
      a.finish({ score: a.score, share: blocked / 50, line: lives > 0 ? t('Still standing') : t('{n} arrows put out', { n: blocked }), extra: [goRead('EPH 6:16')], tell: t('I stood behind the shield of faith and put out {n} burning arrows.', { n: blocked }) });
    }
  });
}

// Arc hunter: draw a line of light from one verse to the one it belongs with.

async function arcs(a: Arena) {
  a.showScore();
  const rounds = some(BANK.pairs, 7);
  let right = 0;
  const lines = h('div', { class: 'spine', 'aria-hidden': 'true' });
  lines.innerHTML = `<svg viewBox="0 0 660 150" preserveAspectRatio="none">${BANK.books.map((_, i) => `<rect x="${i * 10}" y="138" width="8" height="12" rx="2"/>`).join('')}</svg>`;
  const arcSvg = lines.firstElementChild!;
  const order = new Map(BANK.books.map((b, i) => [b[1], i * 10 + 4]));
  for (const [n, [one, text, two, other]] of rounds.entries()) {
    if (a.gone) return;
    const wrong = shuffled(BANK.pairs.filter((p) => p !== rounds[n])).slice(0, 3);
    await new Promise<void>((done) => {
      let open = true;
      const stars = shuffled([{ ref: two, text: other, ok: true }, ...wrong.map((p) => ({ ref: p[2], text: p[3], ok: false }))]);
      const from = h('div', { class: 'star from' }, h('p', {}, text), h('small', {}, named(one)));
      const els = stars.map((s, i) => h('button', { class: 'star' }, h('p', {}, s.text)));
      const sky = h('div', { class: 'sky' }, from, h('p', { class: 'soft' }, t('Draw a line to the verse it belongs with')), ...els);
      a.scene(lines, sky);
      const over = sheet(a, sky, 'thread');
      let [p, q]: ({ x: number; y: number } | null)[] = [null, null];
      const spot = (el: Element) => {
        const [r, s] = [el.getBoundingClientRect(), over.canvas.getBoundingClientRect()];
        return { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top };
      };
      const stop = a.loop((_, now) => {
        if (!over.canvas.isConnected) return void stop();
        over.c.clearRect(0, 0, over.size.w, over.size.h);
        if (!p || !q) return;
        for (const [w, color] of [[16, 'rgb(255 190 90 / 0.15)'], [7, 'rgb(255 200 110 / 0.4)'], [2.5, '#fff3d6']] as const) {
          over.c.lineWidth = w + Math.sin(now / 90) * (w / 8);
          over.c.strokeStyle = color;
          over.c.lineCap = 'round';
          over.c.beginPath();
          over.c.moveTo(p.x, p.y);
          over.c.quadraticCurveTo((p.x + q.x) / 2 + 46, (p.y + q.y) / 2, q.x, q.y);
          over.c.stroke();
        }
      });
      const pick = (i: number) => {
        if (!open) return;
        open = false;
        a.snuff();
        const s = stars[i];
        const best = stars.findIndex((x) => x.ok);
        [p, q] = [spot(from), spot(els[best])];
        els[best].classList.add('right');
        els[best].append(h('small', {}, named(two)));
        if (s?.ok) {
          right++;
          a.good(els[i], 15);
          const [x1, x2] = [order.get(one.split(' ')[0])!, order.get(two.split(' ')[0])!];
          const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          path.setAttribute('d', `M${x1} 138 Q${(x1 + x2) / 2} ${138 - Math.abs(x2 - x1) * 0.42 - 20} ${x2} 138`);
          path.setAttribute('pathLength', '1');
          path.style.stroke = `hsl(${20 + right * 9} 85% ${60 + right * 2}%)`;
          arcSvg.append(path);
        } else {
          a.bad(els[i]);
          els[i]?.classList.add('wrong');
        }
        a.after(s?.ok ? 1700 : 3400, done);
      };
      // Dragged from the first verse, or simply tapped.
      sky.addEventListener('pointerdown', (e) => {
        if (!open || !from.contains(e.target as Node)) return;
        p = spot(from);
        q = over.at(e);
        sky.setPointerCapture(e.pointerId);
      });
      sky.addEventListener('pointermove', (e) => {
        if (!open || !p) return;
        q = over.at(e);
        els.forEach((el) => el.classList.toggle('near', inside(el, e.clientX, e.clientY, 0)));
      });
      sky.addEventListener('pointerup', (e) => {
        if (!open || !p) return;
        const i = els.findIndex((el) => inside(el, e.clientX, e.clientY, 0));
        if (i >= 0) pick(i);
        else p = q = null;
      });
      els.forEach((el, i) => el.addEventListener('click', () => pick(i)));
      flyIn([from, ...els], 'scale(0.7)');
      a.fuse(32, () => pick(-1));
    });
  }
  if (!a.gone) a.finish({ score: a.score, share: right / rounds.length, line: t('{n} of {all} links found', { n: right, all: rounds.length }), extra: [lines] });
}

// Forty days: one small task a day, and the road waits for you when you miss one.

function camp(a: Arena) {
  const { c, size } = sheet(a);
  const moved = { at: state.camp, to: state.camp };
  const dune = (x: number, k: number) => Math.sin(x * 0.006 + k * 3) * 26 + Math.sin(x * 0.015 + k) * 11;
  const stars = Array.from({ length: 130 }, () => [Math.random(), Math.random() * 0.55, Math.random()]);
  let fire = 0;
  a.loop((dt, now) => {
    moved.at += (moved.to - moved.at) * Math.min(1, dt * 1.4);
    const x = moved.at * 90;
    const dawn = state.camp / 40;
    const g = c.createLinearGradient(0, 0, 0, size.h);
    g.addColorStop(0, `hsl(${240 - dawn * 20} 30% ${6 + dawn * 12}%)`);
    g.addColorStop(0.55, `hsl(${20 + dawn * 10} ${40 + dawn * 30}% ${12 + dawn * 34}%)`);
    g.addColorStop(1, '#1a0e08');
    c.fillStyle = g;
    c.fillRect(0, 0, size.w, size.h);
    for (const [sx, sy, b] of stars) {
      c.globalAlpha = (0.35 + 0.5 * Math.abs(Math.sin(now / 900 + b * 9))) * (1 - dawn * 0.8);
      c.fillStyle = '#fff3d6';
      c.fillRect(sx * size.w, sy * size.h, 1 + b * 1.6, 1 + b * 1.6);
    }
    c.globalAlpha = 1;
    for (let k = 0; k < 3; k++) {
      const base = size.h * (0.42 + k * 0.07);
      c.fillStyle = ['#2c1a12', '#3a2316', '#4a2d1b'][k];
      c.beginPath();
      c.moveTo(0, size.h);
      for (let i = 0; i <= size.w + 20; i += 20) c.lineTo(i, base + dune(i + x * (0.3 + k * 0.35), k));
      c.lineTo(size.w, size.h);
      c.fill();
    }
    // The camps behind, with their embers, and today's.
    for (let d = Math.max(0, Math.floor(moved.at) - 4); d < Math.min(40, moved.at + 6); d++) {
      const px = size.w / 2 + (d - moved.at) * 90;
      const py = size.h * 0.56 + dune(px + x, 2) + 6;
      const lit = d < state.camp ? 0.35 : d === state.camp ? fire : 0;
      c.fillStyle = '#7a5233';
      c.beginPath();
      c.moveTo(px - 19, py + 2);
      c.lineTo(px, py - 27);
      c.lineTo(px + 19, py + 2);
      c.fill();
      if (lit) {
        const f = c.createRadialGradient(px + 27, py, 1, px + 27, py, 46 * lit + Math.sin(now / 80 + d) * 4 + 4);
        f.addColorStop(0, '#fff1c4');
        f.addColorStop(0.25, '#ff9a3c');
        f.addColorStop(1, 'rgb(255 90 20 / 0)');
        c.fillStyle = f;
        c.fillRect(px - 30, py - 60, 120, 120);
      }
    }
  });
  const page = () => {
    fire = 0;
    moved.to = state.camp;
    const day = state.camp;
    const did = state.campDay === today() && day > 0;
    if (day >= 40) return void a.body.append(h('div', { class: 'campcard' }, h('h2', {}, t('Forty days. You have crossed.')), h('p', {}, BANK.tasks[39][2]), goRead('JOS 3:17'), pill(t('Walk it again'), () => ((state.camp = 0), save(), again()))));
    const [task, ref, text] = BANK.tasks[day];
    const wood = h('button', { class: 'wood' }, h('i'), h('span', {}, t('Hold to light the fire')));
    const box = did
      ? h('div', { class: 'campcard' }, h('h2', {}, t('Rest here tonight')), h('p', {}, t('Day {n} is done. The next camp is ready tomorrow, or whenever you come back.', { n: day })), pill(t('All games'), () => a.leave(), true))
      : h('div', { class: 'campcard' }, h('p', { class: 'gold' }, t('Day {n} of 40', { n: day + 1 })), h('h2', {}, task), h('p', { class: 'soft' }, text, ' ', goRead(ref)), wood);
    a.body.append(box);
    flyIn([box]);
    let hold = false;
    const press = (e: Event) => (e.preventDefault(), (hold = true));
    const stop = a.loop((dt) => {
      if (!wood.isConnected) return void stop();
      const was = fire;
      fire = Math.max(0, Math.min(1, fire + (hold ? dt / 1.6 : -dt)));
      (wood.firstChild as HTMLElement).style.transform = `scaleX(${fire})`;
      if (hold && Math.floor(fire * 14) !== Math.floor(was * 14)) sfx.scratch(), host.buzz(6);
      if (fire === 1) {
        stop();
        state.camp++;
        state.campDay = today();
        state.light += 25;
        state.plays.camp = state.camp;
        save();
        sfx.open();
        bed('fire', 0.5);
        a.fx.burst(innerWidth / 2 + 27, innerHeight * 0.56, 70, '#ff9a3c', 9);
        box.replaceChildren(h('h2', {}, t('The fire is lit')), h('p', {}, day === 38 ? t('One camp left.') : t('{n} camps behind you.', { n: day + 1 })));
        a.after(1900, () => (box.remove(), page()));
      }
    });
    wood.addEventListener('pointerdown', press);
    for (const x of ['pointerup', 'pointerleave', 'pointercancel']) wood.addEventListener(x, () => (hold = false));
    wood.addEventListener('contextmenu', (e) => e.preventDefault());
    wood.addEventListener('keydown', (e) => (e.key === ' ' || e.key === 'Enter') && press(e));
    wood.addEventListener('keyup', () => (hold = false));
  };
  const again = () => (a.body.querySelectorAll('.campcard').forEach((x) => x.remove()), page());
  page();
}

// Hidden scrolls: a riddle, a chapter few people read, and something in a jar.

function scrolls(a: Arena) {
  const found = () => BANK.scrolls.filter((s) => s[0] in state.scrolls).length;
  const shelf = () => {
    a.scene(h('div', { class: 'cave' }, h('h2', {}, t('{n} of {all} scrolls', { n: found(), all: BANK.scrolls.length })), h('p', { class: 'soft' }, t('Each jar holds a riddle about a chapter few people read. Read that chapter, then come back and break the seal.')), h('div', { class: 'jars' }, ...BANK.scrolls.map((s, i) => {
      const [has, ready] = [s[0] in state.scrolls, wasRead(s[0])];
      return h('button', { class: `jar ${has ? 'open' : ready ? 'ready' : ''}`, 'aria-label': has ? named(s[0]) : t('Jar {n}', { n: i + 1 }), onclick: () => (has ? unroll(s) : riddle(s, ready)) });
    }))));
  };
  const riddle = (s: (typeof BANK.scrolls)[number], ready: boolean) => {
    let left = 3;
    const jar = h('button', { class: `jar huge ${ready ? 'ready' : ''}`, 'aria-label': t('Break the seal'), onclick: () => {
      if (!ready) return shake(jar);
      left--;
      sfx.crack();
      shake(jar);
      a.fx.at(jar, 26, '#b98a5a');
      host.buzz(40);
      if (left) return;
      state.scrolls[s[0]] = Date.now();
      state.light += 30;
      save();
      sfx.open();
      unroll(s);
    } });
    a.scene(h('div', { class: 'one' }, jar, h('blockquote', {}, s[1]), ready ? h('p', { class: 'gold' }, t('You have read it. Tap the jar to break the seal.')) : h('p', { class: 'soft' }, t('Can you tell where that is? Read the chapter and the seal will crack.')), h('div', { class: 'pills' }, !ready && pill(t('Take me there'), () => host.open(placeOf(s[0])), true), pill(t('Back to the cave'), shelf))));
    flyIn([jar], 'scale(0.4)');
  };
  const unroll = (s: (typeof BANK.scrolls)[number]) => {
    const roll = h('div', { class: 'roll' }, h('p', { class: 'gold' }, named(s[0])), h('h2', {}, s[1]), h('p', {}, s[2]), h('blockquote', {}, s[4]), goRead(s[3]));
    a.scene(h('div', { class: 'one' }, roll, h('div', { class: 'pills' }, pill(t('Back to the cave'), shelf, true))));
    sfx.whoosh();
    if (!host.calm) roll.animate([{ clipPath: 'inset(49% 0 49% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 1000, easing: 'cubic-bezier(0.22,1,0.36,1)' });
  };
  shelf();
}

export const REWARDS: Game[] = [
  { key: 'cards', title: msg('Collectible cards'), under: msg('Found by reading, never for sale'), how: '', straight: true, icon: 'M6 4h9v14H6z M15 7l4 1-3 12-8-2', art: 57, sound: 'heaven', play: cards },
  { key: 'roads', title: msg('Choose the road'), under: msg('Stand in their place, and choose'), how: '', straight: true, icon: 'M12 21v-8 M12 13L6 7 M12 13l6-6 M6 11V7h4 M18 11V7h-4', art: 75, sound: 'wind', play: roads },
  { key: 'armor', title: msg('Armor of God'), under: msg('Forge a piece for each habit, then stand'), how: '', straight: true, icon: 'M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z M12 7v9 M8.500 10.500h7', art: 97, sound: 'fire', play: armor },
  { key: 'arcs', title: msg('Arc hunter'), under: msg('Draw the hidden link between two verses'), how: msg('A verse is at the top. Draw a line of light from it to the one it belongs with. Each right one adds an arc over the whole Bible.'), icon: 'M3 19c2-14 16-14 18 0 M8 19c1-6 7-6 8 0 M3 19h18', art: 44, sound: 'heaven', play: (a) => void arcs(a) },
  { key: 'camp', title: msg('Forty-day wilderness'), under: msg('One small task a day, and grace for missed days'), how: '', straight: true, icon: 'M3 19h18 M12 6L5 19 M12 6l7 13 M12 12l-3 7 M12 12l3 7', art: 59, sound: 'night', play: camp },
  { key: 'scrolls', title: msg('Hidden scrolls'), under: msg('Rare finds in chapters few people read'), how: '', straight: true, icon: 'M6 5h11a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4z M7 9v8 M16 9v8 M6 17h11a2 2 0 0 1 0 4H6a2 2 0 0 1 0-4z', art: 46, sound: 'drone', play: scrolls },
];
