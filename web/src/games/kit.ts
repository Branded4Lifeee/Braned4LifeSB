// The room every game is played in: the picture behind it, sparks, the score,
// the fuse, the end. A game gets an Arena and puts its own things in `body`.
import { host, t } from './host';
import { HEROES, named, placeOf, type Mc } from './bank';
import { reward, save, state } from './state';
import { bed, muted, sfx } from './sound';

type Kid = Node | string | number | null | undefined | false;
type Props = Record<string, unknown> & { class?: string };
/** Makes an element: h('button', { class: 'x', onclick }, 'Go'). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style') el.style.cssText = v as string;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...kids.filter((x): x is Node | string => x instanceof Node || typeof x === 'string'));
  return el;
}
export const svg = (d: string, box = '0 0 24 24') => {
  const s = h('span', { class: 'ico', 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="${box}"><path d="${d}"/></svg>`;
  return s;
};
export const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;
  fall: number;
}
/** Sparks over the whole room: a few always rising, and bursts. */
export class Fx {
  canvas = h('canvas', { class: 'fx', 'aria-hidden': 'true' });
  private c = this.canvas.getContext('2d')!;
  private bits: Bit[] = [];
  private seen = 0;
  embers = true;
  constructor(private box: HTMLElement) {}
  size() {
    this.canvas.width = this.box.clientWidth;
    this.canvas.height = this.box.clientHeight;
  }
  burst(x: number, y: number, n = 26, color = '#ffcf7a', speed = 7) {
    if (host.calm) n = Math.min(n, 6);
    const r = this.box.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7;
      const v = speed * (0.3 + Math.random());
      this.bits.push({ x: x - r.left, y: y - r.top, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 1, size: 1.4 + Math.random() * 3, color: Math.random() < 0.3 ? '#fff3d6' : color, fall: 0.2 });
    }
  }
  at(el: Element, n?: number, color?: string) {
    const r = el.getBoundingClientRect();
    this.burst(r.left + r.width / 2, r.top + r.height / 2, n, color);
  }
  rain() {
    if (host.calm) return;
    for (let i = 0; i < 110; i++) this.bits.push({ x: Math.random() * this.canvas.width, y: -Math.random() * 400, vx: Math.random() * 2 - 1, vy: 2 + Math.random() * 3, life: 2.4, size: 2 + Math.random() * 3, color: ['#ffcf7a', '#e88b3c', '#fff3d6'][i % 3], fall: 0.02 });
  }
  draw(now: number) {
    const { c, canvas } = this;
    c.clearRect(0, 0, canvas.width, canvas.height);
    if (this.embers && !host.calm && now - this.seen > 260 && this.bits.length < 160) {
      this.seen = now;
      this.bits.push({ x: Math.random() * canvas.width, y: canvas.height + 6, vx: Math.random() * 0.6 - 0.3, vy: -0.7 - Math.random() * 1.1, life: 5, size: 1 + Math.random() * 1.8, color: '#e8954a', fall: 0 });
    }
    this.bits = this.bits.filter((b) => b.life > 0);
    for (const b of this.bits) {
      b.x += b.vx;
      b.y += b.vy;
      b.vy += b.fall;
      b.life -= 0.02;
      c.globalAlpha = Math.min(1, b.life);
      c.fillStyle = b.color;
      c.beginPath();
      c.arc(b.x, b.y, b.size, 0, 6.3);
      c.fill();
    }
    c.globalAlpha = 1;
  }
}

export interface Game {
  key: string;
  title: string;
  under: string;
  /** How it is played, in one or two sentences. */
  how: string;
  icon: string;
  art: number;
  sound?: string;
  /** Two people on one phone. */
  duel?: (a: Arena) => void;
  /** Begins at once, with no title page. */
  straight?: boolean;
  play: (a: Arena) => void;
}
export interface End {
  score: number;
  /** How much of what could be won was won, 0 to 1. */
  share: number;
  line: string;
  /** Shared as text, with the address of the game. */
  tell?: string;
  extra?: Kid[];
  again?: boolean;
}

export class Arena {
  root: HTMLElement;
  body = h('div', { class: 'body' });
  back = h('div', { class: 'back', 'aria-hidden': 'true' });
  hud = h('div', { class: 'hud' });
  fx: Fx;
  score = 0;
  combo = 0;
  over = false;
  private undo: (() => void)[] = [];
  private loops = new Set<(dt: number, now: number) => void>();
  private scoreEl = h('b', { 'aria-live': 'polite' });
  private comboEl = h('span', { class: 'combo' });
  private fuseEl = h('i');
  private fuseLeft = 0;
  private fuseAll = 0;
  private fuseEnd: (() => void) | null = null;
  private frame = 0;

  constructor(mount: HTMLElement, public game: Game, public leave: () => void, private restart: () => void) {
    this.root = h('section', { class: 'arena', role: 'dialog', 'aria-label': t(game.title), tabindex: '-1' });
    this.fx = new Fx(this.root);
    const mute = h('button', { class: 'round', 'aria-label': t('Sound'), 'aria-pressed': String(!state.muted), onclick: () => {
      state.muted = !state.muted;
      save();
      mute.setAttribute('aria-pressed', String(!state.muted));
      muted(state.muted);
      if (!state.muted) bed(game.sound ?? null);
    } }, svg('M4 9v6h4l5 4V5L8 9z M16 9a4 4 0 0 1 0 6'));
    this.root.append(this.back, this.fx.canvas, h('header', { class: 'bar' }, h('button', { class: 'round', 'aria-label': t('Close'), onclick: () => leave() }, svg('M6 6l12 12M18 6L6 18')), this.hud, mute), this.body);
    mount.append(this.root);
    this.picture(game.art);
    this.fx.size();
    this.on(window, 'resize', () => this.fx.size());
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.fx.draw(now);
      this.burn(dt);
      for (const f of this.loops) f(dt, now);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
    this.root.focus({ preventScroll: true });
  }
  /** Everything that must end with the game goes through here. */
  onEnd(f: () => void) {
    this.undo.push(f);
  }
  on(target: EventTarget, name: string, f: (e: never) => void, options?: AddEventListenerOptions) {
    target.addEventListener(name, f as EventListener, options);
    this.undo.push(() => target.removeEventListener(name, f as EventListener));
  }
  after(ms: number, f: () => void) {
    const id = setTimeout(() => !this.gone && f(), ms);
    this.undo.push(() => clearTimeout(id));
  }
  loop(f: (dt: number, now: number) => void) {
    this.loops.add(f);
    return () => this.loops.delete(f);
  }
  gone = false;
  end() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.undo.forEach((f) => f());
    host.hush();
    this.root.remove();
  }
  picture(n: number | null) {
    this.back.replaceChildren();
    if (!n) return;
    const big = HEROES.includes(n);
    this.back.append(h('img', { src: host.art(n, big), alt: '', class: big ? '' : 'small' }));
  }
  /** A new scene inside the game. */
  scene(...kids: Kid[]) {
    this.body.replaceChildren(...kids.filter((x): x is Node | string => x instanceof Node || typeof x === 'string'));
    this.body.scrollTop = 0;
  }
  showScore() {
    this.hud.replaceChildren(h('div', { class: 'fuse' }, this.fuseEl), h('div', { class: 'score' }, this.scoreEl, this.comboEl));
    this.scoreEl.textContent = String(this.score);
  }
  /** Right: points that grow with the run. */
  good(at?: Element | { x: number; y: number }, points = 10) {
    this.combo++;
    const won = points + Math.min(10, this.combo - 1) * 2;
    this.score += won;
    this.scoreEl.textContent = String(this.score);
    this.comboEl.textContent = this.combo > 1 ? `×${this.combo}` : '';
    pop(this.scoreEl);
    sfx.good(this.combo);
    host.buzz(18);
    if (at) {
      const r = at instanceof Element ? at.getBoundingClientRect() : null;
      const [x, y] = r ? [r.left + r.width / 2, r.top + r.height / 2] : [(at as { x: number }).x, (at as { y: number }).y];
      this.fx.burst(x, y, 18 + this.combo * 4);
      this.float(`+${won}`, x, y);
    }
  }
  bad(at?: Element) {
    this.combo = 0;
    this.comboEl.textContent = '';
    sfx.bad();
    host.buzz(90);
    shake(at ?? this.body);
  }
  float(text: string, x: number, y: number) {
    const r = this.root.getBoundingClientRect();
    const el = h('span', { class: 'float', style: `left:${x - r.left}px;top:${y - r.top}px` }, text);
    this.root.append(el);
    setTimeout(() => el.remove(), 900);
  }
  /** Lights the fuse; [end] is called if it burns down. */
  fuse(seconds: number, end: () => void) {
    this.fuseAll = this.fuseLeft = seconds;
    this.fuseEnd = end;
  }
  /** Puts the fuse out and says what share was left. */
  snuff(): number {
    const left = this.fuseAll ? this.fuseLeft / this.fuseAll : 0;
    this.fuseEnd = null;
    return left;
  }
  addTime(s: number) {
    this.fuseLeft = Math.min(this.fuseAll, this.fuseLeft + s);
  }
  private burn(dt: number) {
    if (!this.fuseEnd) return;
    const before = this.fuseLeft;
    this.fuseLeft -= dt;
    this.fuseEl.style.transform = `scaleX(${Math.max(0, this.fuseLeft / this.fuseAll)})`;
    this.root.classList.toggle('hot', this.fuseLeft < 4);
    if (this.fuseLeft < 4 && Math.ceil(before) !== Math.ceil(this.fuseLeft)) sfx.tick();
    if (this.fuseLeft <= 0) {
      const f = this.fuseEnd;
      this.fuseEnd = null;
      f();
    }
  }
  /** The last page: what was won, and what next. */
  finish(e: End) {
    if (this.over) return;
    this.over = true;
    this.snuff();
    this.root.classList.remove('hot');
    const won = reward(this.game.key, e.score, e.share);
    const flames = e.share >= 0.9 ? 3 : e.share >= 0.55 ? 2 : e.share > 0.15 ? 1 : 0;
    (flames ? sfx.win : sfx.tap)();
    if (flames > 1) this.fx.rain();
    const STUFF: Record<string, string> = { stone: t('A stone for the temple'), cedar: t('Cedar for the temple'), gold: t('Gold for the temple') };
    this.hud.replaceChildren();
    this.scene(
      h('div', { class: 'end' },
        h('div', { class: 'flames', role: 'img', 'aria-label': `${flames} / 3` }, ...[0, 1, 2].map((i) => h('span', { class: i < flames ? 'lit' : '', style: `--i:${i}` }, svg('M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 2-9z')))),
        h('h2', {}, e.line),
        e.score > 0 && h('p', { class: 'big' }, String(e.score)),
        won.best && e.score > 0 && h('p', { class: 'gold' }, t('Your best yet')),
        h('div', { class: 'won' }, h('span', {}, t('+{n} light', { n: won.light })), won.level && h('span', { class: 'hot' }, t('Level {n}', { n: won.level })), won.stuff && h('span', {}, STUFF[won.stuff])),
        ...(e.extra ?? []),
        h('div', { class: 'pills' },
          e.again !== false && h('button', { class: 'pill main', onclick: () => this.restart() }, t('Play again')),
          e.tell && h('button', { class: 'pill', onclick: async (ev: Event) => {
            const b = ev.currentTarget as HTMLElement;
            if (await host.share(`${e.tell}\nhttps://branded4life.net/StudyBible/games/${this.game.key}`)) b.textContent = t('Copied');
          } }, t('Share')),
          h('button', { class: 'pill', onclick: () => this.leave() }, t('All games')))),
    );
  }
}

export function pop(el: Element) {
  el.animate([{ transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(0.22,1,0.36,1)' });
}
export function shake(el: Element) {
  if (host.calm) return;
  el.animate([-9, 8, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340 });
}
export function flyIn(els: Element[], from = 'translateY(40px)') {
  if (host.calm) return;
  els.forEach((el, i) => el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { duration: 480, delay: i * 70, easing: 'cubic-bezier(0.22,1,0.36,1)', fill: 'backwards' }));
}
/** The place a verse is at, to read on from there. */
export const goRead = (ref: string, text?: string) => h('button', { class: 'ref', onclick: () => host.open(placeOf(ref)) }, text ?? named(ref));
export const pill = (text: string, onclick: ((e: Event) => void) | (() => void), main = false) => h('button', { class: main ? 'pill main' : 'pill', onclick }, text);

/**
 * Moves a thing with the finger. [drop] is told where it was let go; when it
 * says no, the thing springs back. A tap without moving is [tap].
 */
export function draggable(a: Arena, el: HTMLElement, drop: (x: number, y: number) => boolean | void, tap?: () => void, move?: (dx: number, dy: number) => void) {
  el.style.touchAction = 'none';
  let from: { x: number; y: number; id: number } | null = null;
  let far = false;
  el.addEventListener('pointerdown', (e) => {
    if (from || el.dataset.stuck) return;
    from = { x: e.clientX, y: e.clientY, id: e.pointerId };
    far = false;
    el.setPointerCapture(e.pointerId);
    el.classList.add('held');
  });
  el.addEventListener('pointermove', (e) => {
    if (!from || e.pointerId !== from.id) return;
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    if (Math.hypot(dx, dy) > 7) far = true;
    if (!far) return;
    el.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 30}deg) scale(1.06)`;
    move?.(dx, dy);
  });
  const up = (e: PointerEvent) => {
    if (!from || e.pointerId !== from.id) return;
    from = null;
    el.classList.remove('held');
    const was = el.style.transform;
    if (!far || e.type === 'pointercancel') {
      el.style.transform = '';
      if (e.type !== 'pointercancel') tap?.();
      return;
    }
    if (!drop(e.clientX, e.clientY)) {
      el.style.transform = '';
      el.animate([{ transform: was }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.34,1.4,0.5,1)' });
    } else el.style.transform = '';
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  // The keyboard's way in. A finger's click was already dealt with above.
  el.addEventListener('click', (e) => e.detail === 0 && !el.dataset.stuck && tap?.());
  a.onEnd(() => (from = null));
}
export const inside = (el: Element, x: number, y: number, room = 14) => {
  const r = el.getBoundingClientRect();
  return x > r.left - room && x < r.right + room && y > r.top - room && y < r.bottom + room;
};

/** A canvas filling the room, sharp but never sharper than it need be. */
export function sheet(a: Arena, parent: HTMLElement = a.body, className = 'sheet') {
  const canvas = h('canvas', { class: className });
  parent.append(canvas);
  const c = canvas.getContext('2d')!;
  const size = { w: 0, h: 0 };
  const fit = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    size.w = canvas.clientWidth;
    size.h = canvas.clientHeight;
    canvas.width = size.w * d;
    canvas.height = size.h * d;
    c.setTransform(d, 0, 0, d, 0, 0);
  };
  fit();
  a.on(window, 'resize', fit);
  return { canvas, c, size, at: (e: PointerEvent) => ({ x: e.clientX - canvas.getBoundingClientRect().left, y: e.clientY - canvas.getBoundingClientRect().top }) };
}

/** One question. Resolves with whether it was right, and the button tapped. */
export function askMc(a: Arena, q: Mc, seconds: number, cls = ''): Promise<boolean> {
  return new Promise((done) => {
    let open = true;
    const buttons = q.options.map((o, i) => h('button', { class: 'answer', onclick: () => pick(i) }, o));
    const pick = (i: number | null) => {
      if (!open) return;
      open = false;
      a.snuff();
      const ok = i === q.right;
      buttons[q.right].classList.add('right');
      if (i !== null && !ok) buttons[i].classList.add('wrong');
      buttons.forEach((b) => (b.disabled = true));
      if (ok) a.good(buttons[q.right]);
      else a.bad(i === null ? undefined : buttons[i]);
      foot.append(goRead(q.ref));
      a.after(ok ? 900 : 2100, () => done(ok));
    };
    const foot = h('p', { class: 'where' });
    a.scene(h('div', { class: `ask ${cls}` }, h('blockquote', {}, q.prompt), q.sub && h('p', { class: 'soft' }, q.sub), h('div', { class: 'answers' }, ...buttons), foot));
    flyIn(buttons);
    if (seconds) a.fuse(seconds, () => pick(null));
  });
}

/** Two people, one phone between them: the first to touch the right answer has the point. */
export async function duel(a: Arena, next: (n: number) => Mc, rounds = 7) {
  const points = [0, 0];
  for (let n = 0; n < rounds && !a.gone; n++) {
    const q = next(n);
    await new Promise<void>((done) => {
      const out = [false, false];
      let open = true;
      const sides = [0, 1].map((me) => {
        const buttons = q.options.map((o, i) => h('button', { class: 'answer', onpointerdown: () => touch(i) }, o));
        const touch = (i: number) => {
          if (!open || out[me]) return;
          if (i === q.right) {
            open = false;
            points[me]++;
            buttons[i].classList.add('right');
            a.fx.at(buttons[i], 40);
            sfx.good(points[me]);
          } else {
            out[me] = true;
            side.classList.add('out');
            sfx.bad();
          }
          if (!open || (out[0] && out[1])) {
            open = false;
            sides.forEach((s) => s.querySelectorAll('.answer')[q.right].classList.add('right'));
            a.after(1300, done);
          }
        };
        const side = h('div', { class: `side s${me}` }, h('b', { class: 'pts' }, String(points[me])), h('blockquote', {}, q.prompt), h('div', { class: 'answers' }, ...buttons));
        return side;
      });
      a.scene(h('div', { class: 'duel' }, sides[1], sides[0]));
    });
  }
  if (a.gone) return;
  const line = points[0] === points[1] ? t('A draw') : points[0] > points[1] ? t('The near side wins') : t('The far side wins');
  a.finish({ score: 0, share: 0.6, line: `${line}, ${points[0]} : ${points[1]}` });
}
