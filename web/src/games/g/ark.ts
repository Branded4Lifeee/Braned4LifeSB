// Noah's ark (Genesis 6 to 9), in five chapters: build it, bring the animals
// in two by two, look after them, ride out the flood, and send the raven and
// the dove. The first time each is finished in a day it brings coins.
import { host, msg, t } from '../host';
import { flyIn, goRead, h, pill, svg, wait, type Arena } from '../kit';
import { coin, ware } from '../run/camp';
import { arkModel, creature, heavens, KINDS, ocean, seaAt, solid, type Creature, type Kind } from '../run/creatures';
import { earned, purse, settle } from '../run/purse';
import { levelOfItem } from '../run/rules';
import { reward, save, state } from '../state';
import { bed, play, sfx } from '../sound';
import { ease, limb, mat, over, put, stage3, surface, THREE, turned } from '../three';
import { some } from '../bank';

type O = THREE.Object3D;
interface Chapter {
  title: string;
  how: string;
  verse: string;
  ref: string;
  icon: string;
  play: (c: Ctx) => void;
}
interface Ctx {
  a: Arena;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  canvas: HTMLCanvasElement;
  world: THREE.Group;
  sky: ReturnType<typeof heavens>;
  sun: THREE.DirectionalLight;
  fill: THREE.HemisphereLight;
  loop(f: (dt: number, now: number) => void): void;
  on(what: string, f: (e: PointerEvent) => void): void;
  key(f: (key: string) => void): void;
  tell(text: string, seconds?: number): void;
  spot(o: O): { x: number; y: number };
  dress(low: number, high: number, light: number, sun: number): void;
  puff(at: THREE.Vector3, n: number, color: number, size?: number): void;
  /** Hearts and a bar that says how far it is. */
  hearts(n: number, of: number): void;
  bar(k: number, words?: string): void;
  shake(n: number): void;
  overlay: HTMLElement;
  end(stars: number, points: number): void;
}
/** A swipe, or the arrow key that means the same. */
type Way = 'left' | 'right' | 'up' | 'down';
function swipes(c: Ctx, f: (way: Way) => void) {
  let from: { x: number; y: number } | null = null;
  c.on('pointerdown', (e) => (from = { x: e.clientX, y: e.clientY }));
  c.on('pointermove', (e) => {
    if (!from) return;
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    from = null;
    f(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
  });
  c.on('pointerup', () => (from = null));
  c.key((k) => {
    const way = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' } as Record<string, Way>)[k];
    if (way) f(way);
  });
}

function noah() {
  const [skin, robe, beard] = [mat(0xb07a52), mat(0x8a5a86), mat(0xf0ece2)];
  const coat = turned([[0.42, 0], [0.3, 0.6], [0.27, 1.05], [0.3, 1.3], [0.12, 1.45]], robe);
  const chin = put(new THREE.SphereGeometry(0.17, 12, 10), beard, 0, 1.52, -0.12);
  chin.scale.set(1, 1.5, 0.8);
  return solid(coat, put(new THREE.CylinderGeometry(0.31, 0.32, 0.1, 18), mat(0xe0b040), 0, 0.85, 0), put(new THREE.SphereGeometry(0.21, 16, 12), skin, 0, 1.68, 0), chin, put(new THREE.SphereGeometry(0.23, 16, 10, 0, 6.3, 0, 1.5), mat(0xe9dcc0), 0, 1.72, 0.02), limb(0.08, robe, [-0.28, 1.25, 0], [-0.45, 0.85, -0.2]), limb(0.08, robe, [0.28, 1.25, 0], [0.5, 1, -0.25]), limb(0.03, mat(0x6b4526), [0.52, 0, -0.3], [0.52, 1.9, -0.3]), ...[-0.07, 0.07].map((x) => put(new THREE.SphereGeometry(0.025, 8, 6), mat(0x17100c), x, 1.72, -0.2)));
}
const ground = (color: string, repeat = 14) => {
  const g = new THREE.Mesh(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), surface('rock', color, repeat));
  g.receiveShadow = true;
  return g;
};
const tree = () => solid(limb(0.12, mat(0x6b4526), [0, 0, 0], [0.05, 1.2, 0]), ...[[0, 1.9, 0, 0.75], [0.45, 1.5, 0.1, 0.5], [-0.45, 1.55, -0.1, 0.52]].map(([x, y, z, r]) => put(new THREE.IcosahedronGeometry(r, 1), mat(0x5f8a3a), x, y, z)));

/** 1. Beam on beam: drop each so that it lies true; then stop the seams. */
function build(c: Ctx) {
  const { a, world, camera } = c;
  c.dress(0xf3c98b, 0x4a86b8, 0xfff0d8, 2.6);
  bed('birds', 0.25);
  world.add(ground('#a8925c'));
  for (let i = 0; i < 26; i++) {
    const o = tree();
    const w = i * 0.9;
    o.position.set(Math.cos(w) * (11 + (i % 5) * 3), 0, -9 - Math.abs(Math.sin(w)) * 16);
    o.scale.setScalar(1 + (i % 3) * 0.4);
    world.add(o);
  }
  const man = noah();
  man.position.set(-3.6, 0, 1.4);
  man.rotation.y = Math.PI * 0.8;
  world.add(man);
  const H = 0.36;
  const BIG = { x: 3.3, z: 5 };
  const woods = [0x9a6232, 0xa8713a, 0x8f5a2c, 0xb37c42].map((x) => surface('cedar', `#${x.toString(16)}`, 1));
  const block = (x: number, z: number, i: number) => {
    const o = put(new THREE.BoxGeometry(x, H * 0.96, z), woods[i % 4]);
    o.receiveShadow = true;
    return o;
  };
  // The keel it all rests on.
  let top = { x: 0, z: 0, w: BIG.x, d: BIG.z };
  const keel = block(top.w, top.d, 2);
  keel.position.y = H / 2;
  world.add(keel);
  const ALL = 24;
  let n = 0;
  let lost = 0;
  let streak = 0;
  let points = 0;
  let live = true;
  let moving: { o: THREE.Mesh; side: boolean; k: number } | null = null;
  const falling: { o: THREE.Mesh; v: number; spin: number }[] = [];
  const next = () => {
    const side = n % 2 === 0;
    const o = block(top.w, top.d, n);
    o.position.set(side ? -6 : top.x, H * (n + 1.5), side ? top.z : -7.5);
    world.add(o);
    moving = { o, side, k: 0 };
  };
  const hands = levelOfItem(purse(), 'hands');
  const seams = async () => {
    // Cracks open in the finished deck, and pitch must stop them in time.
    live = false;
    c.tell(t('“You shall seal it inside and outside with pitch.” Tap every leak before it runs.'), 5);
    const drops: { o: THREE.Mesh; shut: boolean }[] = [];
    const y0 = H * (n - 7);
    for (let i = 0; i < 7; i++) {
      const front = i % 2 === 0;
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshBasicMaterial({ color: 0x4fd8ff }));
      const [k, y] = [Math.random() - 0.5, y0 + Math.random() * H * 6.5];
      o.position.set(front ? top.x + k * top.w * 0.8 : top.x + top.w / 2 + 0.05, y, front ? top.z + top.d / 2 + 0.05 : top.z + k * top.d * 0.8);
      world.add(o);
      drops.push({ o, shut: false });
    }
    let left = 8 + hands;
    let stop = false;
    c.loop((dt, now) => {
      if (stop) return;
      left -= dt;
      for (const d of drops) if (!d.shut) d.o.scale.setScalar(1 + Math.sin(now / 130) * 0.25);
      c.bar(left / (8 + hands), t('Pitch'));
    });
    const shut = (e: PointerEvent) => {
      if (stop) return;
      const best = drops.filter((d) => !d.shut).map((d) => ({ d, p: c.spot(d.o) })).sort((p, q) => Math.hypot(p.p.x - e.clientX, p.p.y - e.clientY) - Math.hypot(q.p.x - e.clientX, q.p.y - e.clientY))[0];
      if (!best || Math.hypot(best.p.x - e.clientX, best.p.y - e.clientY) > 52) return;
      best.d.shut = true;
      (best.d.o.material as THREE.MeshBasicMaterial).color.set(0x1a120c);
      best.d.o.scale.set(1.5, 1.5, 1.5);
      points += 15;
      sfx.good(drops.filter((d) => d.shut).length);
      host.buzz(20);
      a.fx.burst(best.p.x, best.p.y, 14, '#4fd8ff');
    };
    c.on('pointerdown', shut);
    while (!a.gone && left > 0 && drops.some((d) => !d.shut)) await wait(120);
    stop = true;
    if (a.gone) return;
    const open = drops.filter((d) => !d.shut).length;
    if (open) sfx.bad(), (lost += open > 3 ? 1 : 0);
    else sfx.win();
    live = true;
    if (n >= ALL) finish();
    else next();
  };
  const finish = () => {
    live = false;
    const kept = (top.w * top.d) / (BIG.x * BIG.z);
    // The beams become the ark.
    play('rumble', 0.8);
    const ark = arkModel();
    ark.position.set(0, 1.1, 0);
    ark.scale.setScalar(0.01);
    ark.rotation.y = 0.5;
    world.add(ark);
    void over(a, 1.6, (k) => {
      for (const o of tower) o.scale.setScalar(Math.max(0.001, 1 - k * 1.2));
      ark.scale.setScalar(0.01 + ease(k) * 0.99);
      camera.position.lerp(new THREE.Vector3(8, 6, 15), 0.06);
      camera.lookAt(0, 2, 0);
      if (Math.random() < 0.5) c.puff(new THREE.Vector3((Math.random() - 0.5) * 6, 0.5, 3), 2, 0xd8c08a, 0.4);
    }).then(async () => {
      sfx.win();
      await wait(1600);
      if (!a.gone) c.end(lost > 3 ? 1 : kept > 0.55 && !lost ? 3 : kept > 0.28 ? 2 : 1, points + Math.round(kept * 200));
    });
  };
  const tower: THREE.Object3D[] = [keel, man];
  const drop = () => {
    if (!live || !moving) return;
    const { o, side } = moving;
    const off = side ? o.position.x - top.x : o.position.z - top.z;
    const size = side ? top.w : top.d;
    const true1 = Math.abs(off) < 0.14 + hands * 0.05;
    moving = null;
    if (Math.abs(off) >= size) {
      falling.push({ o, v: 0, spin: off > 0 ? 1 : -1 });
      lost++;
      streak = 0;
      c.hearts(4 - lost, 4);
      a.bad();
      if (lost >= 4) return (live = false), void setTimeout(() => !a.gone && c.end(0, points), 900);
      return next();
    }
    n++;
    if (true1) {
      streak++;
      o.position[side ? 'x' : 'z'] = side ? top.x : top.z;
      points += 10 + Math.min(streak, 8) * 3;
      sfx.good(streak);
      host.buzz(25);
      const p = c.spot(o);
      a.fx.burst(p.x, p.y, 20);
      a.float(streak > 1 ? `×${streak}` : t('True!'), p.x, p.y);
      if (streak >= 3) {
        // Laid true three times running, the work grows out again.
        const grown = side ? Math.min(BIG.x, top.w + 0.25) : Math.min(BIG.z, top.d + 0.35);
        o.geometry.dispose();
        if (side) top = { ...top, w: grown };
        else top = { ...top, d: grown };
        o.geometry = new THREE.BoxGeometry(top.w, H * 0.96, top.d);
      }
    } else {
      streak = 0;
      const keep = size - Math.abs(off);
      const mid = (side ? top.x : top.z) + off / 2;
      const bit = block(side ? Math.abs(off) : top.w, side ? top.d : Math.abs(off), n - 1);
      bit.position.copy(o.position);
      bit.position[side ? 'x' : 'z'] = mid + (off > 0 ? 1 : -1) * (keep / 2 + Math.abs(off) / 2);
      world.add(bit);
      falling.push({ o: bit, v: 0, spin: off > 0 ? 1 : -1 });
      top = side ? { ...top, x: mid, w: keep } : { ...top, z: mid, d: keep };
      o.geometry.dispose();
      o.geometry = new THREE.BoxGeometry(top.w, H * 0.96, top.d);
      o.position[side ? 'x' : 'z'] = mid;
      points += 5;
      sfx.stone();
      host.buzz(15);
    }
    tower.push(o);
    c.bar(n / ALL, t('Deck {n} of 3', { n: Math.min(3, Math.floor(n / 8) + 1) }));
    if (n % 8 === 0) return void seams();
    next();
  };
  c.on('pointerdown', drop);
  c.key((k) => (k === ' ' || k === 'Enter') && drop());
  c.hearts(4, 4);
  c.bar(0, t('Deck {n} of 3', { n: 1 }));
  let y = 0;
  c.loop((dt) => {
    if (moving) {
      moving.k += dt * (0.85 + n * 0.032);
      const w = Math.sin(moving.k * 1.75 - Math.PI / 2) * (moving.side ? 4.6 : 6);
      moving.o.position[moving.side ? 'x' : 'z'] = (moving.side ? top.x : top.z) + w;
    }
    for (const f of falling) {
      f.v += dt * 14;
      f.o.position.y -= f.v * dt;
      f.o.rotation.z -= f.spin * dt * 2;
      if (f.o.position.y < -8) f.o.visible = false;
    }
    if (n < ALL) {
      y += (n * H - y) * Math.min(1, dt * 3);
      camera.position.set(5.4, 6.6 + y, 8.6);
      camera.lookAt(0, y + 0.6, 0);
    }
    // The clouds come up as the work goes on.
    c.dress(new THREE.Color(0xf3c98b).lerp(new THREE.Color(0x7d8790), n / ALL).getHex(), new THREE.Color(0x4a86b8).lerp(new THREE.Color(0x2c3844), n / ALL).getHex(), 0xfff0d8, 2.6 - n / ALL);
  });
  next();
}

/** 2. Pairs: each animal to the door where its kind is wanted. */
function pairs(c: Ctx) {
  const { a, world, camera } = c;
  c.dress(0x9aa6ac, 0x3a4652, 0xffeed8, 2.2);
  bed('rain', 0.22);
  world.add(ground('#8c7f58'));
  const wall = new THREE.Mesh(new THREE.BoxGeometry(26, 9, 1), surface('cedar', '#8a5a30', 3));
  wall.position.set(0, 4.5, -8.5);
  wall.receiveShadow = true;
  world.add(wall);
  const DOORS: Way[] = ['left', 'up', 'right'];
  const X = [-3.1, 0, 3.1];
  const bag = some(KINDS, KINDS.length);
  const doors = X.map((x) => {
    const g = new THREE.Group();
    g.position.set(x, 0, -7.9);
    const lid = put(new THREE.BoxGeometry(2.3, 2.9, 0.14), surface('cedar', '#6b4322', 1), 0, 4.4, 0.12);
    g.add(put(new THREE.PlaneGeometry(2.3, 2.9), new THREE.MeshBasicMaterial({ color: 0x1c0f06 }), 0, 1.45, 0.05), solid(...[-1.25, 1.25].map((d) => put(new THREE.BoxGeometry(0.22, 3.1, 0.3), mat(0xd29a5a), d, 1.55, 0.1)), put(new THREE.BoxGeometry(2.8, 0.24, 0.34), mat(0xd29a5a), 0, 3.05, 0.1)));
    const lamps = [-0.3, 0.3].map((d) => {
      const o = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 9), new THREE.MeshBasicMaterial({ color: 0x3a2a1c }));
      o.position.set(d, 3.42, 0.3);
      g.add(o);
      return o;
    });
    const sign = new THREE.Group();
    sign.position.set(0, 3.75, 0.7);
    g.add(sign);
    world.add(g);
    return { g, sign, lamps, lid, kind: null as Kind | null, in: 0 };
  });
  const want = (i: number) => {
    const d = doors[i];
    d.kind = bag.shift() ?? null;
    d.in = 0;
    d.lamps.forEach((l) => l.material.color.set(0x3a2a1c));
    d.sign.clear();
    if (!d.kind) return void (d.lid.position.y = 1.45), d.g.add(d.lid);
    const m = creature(d.kind);
    const k = 1.5 / Math.max(1.1, m.tall);
    m.g.scale.setScalar(k);
    m.g.rotation.y = Math.PI * 0.72;
    d.sign.add(m.g);
  };
  X.forEach((_, i) => want(i));
  const queue: { m: Creature; stray: boolean; z: number }[] = [];
  const going: { m: Creature; to: THREE.Vector3; then: () => void }[] = [];
  let done = 0;
  let points = 0;
  let fed = 0;
  const GOAL = KINDS.length;
  const add = () => {
    // Now and then one comes whose pair is already in.
    const open = doors.filter((d) => d.kind);
    if (!open.length) return;
    const aboard = KINDS.filter((k) => !bag.includes(k) && !open.some((d) => d.kind === k));
    const stray = aboard.length > 0 && Math.random() < 0.16;
    const kind = stray ? some(aboard, 1)[0] : open[Math.floor(Math.random() * open.length)].kind!;
    const m = creature(kind);
    m.g.scale.setScalar(Math.min(1.25, 2 / m.tall));
    const z = queue.length ? queue[queue.length - 1].z + 2.2 : 0;
    m.g.position.set(0, 0, z + 4);
    world.add(m.g);
    queue.push({ m, stray, z });
  };
  for (let i = 0; i < 4; i++) add();
  const total = 62 + levelOfItem(purse(), 'hands') * 5;
  let left = total;
  let live = true;
  c.tell(t('Swipe the first animal to the door with its picture: left, up or right. If its kind is not wanted, swipe down.'), 6);
  const send = (way: Way) => {
    const first = queue[0];
    if (!live || !first) return;
    const at = DOORS.indexOf(way);
    const d = doors[at];
    const wanted = doors.some((x) => x.kind === first.m.kind);
    const right = way === 'down' ? !wanted : !!d && d.kind === first.m.kind;
    if (!right) {
      a.bad();
      left -= 3;
      a.float('−3', innerWidth / 2, innerHeight * 0.55);
      return;
    }
    queue.shift();
    queue.forEach((q) => (q.z -= 2.2));
    a.combo++;
    points += 10 + Math.min(a.combo, 10) * 2;
    sfx.good(a.combo);
    host.buzz(18);
    if (way === 'down') going.push({ m: first.m, to: new THREE.Vector3(7, 0, 6), then: () => {} });
    else {
      const n = ++d.in;
      fed++;
      const last = n === 2;
      if (last) d.kind = null;
      going.push({ m: first.m, to: new THREE.Vector3(X[at], 0, -8.6), then: () => {
        d.lamps[n - 1].material.color.set(0xffc63a);
        if (!last) return;
        done++;
        const p = c.spot(d.sign);
        a.fx.burst(p.x, p.y, 40);
        sfx.win();
        c.bar(left / total, t('{n} of {all} pairs', { n: done, all: GOAL }));
        if (done >= GOAL) {
          live = false;
          play('shout', 0.5);
          setTimeout(() => !a.gone && c.end(left > total * 0.3 ? 3 : left > total * 0.12 ? 2 : 1, points + Math.round(left) * 5), 1500);
        } else {
          want(at);
          // Whoever waits for a kind no longer wanted now stays out.
        }
      } });
    }
    while (queue.length < 4 && doors.some((x) => x.kind)) add();
  };
  swipes(c, send);
  c.loop((dt, now) => {
    if (live) {
      left -= dt;
      c.bar(left / total, t('{n} of {all} pairs', { n: done, all: GOAL }));
      if (left <= 0) {
        live = false;
        sfx.bad();
        setTimeout(() => !a.gone && c.end(done >= 9 ? 1 : 0, points), 700);
      }
      // A queue of only strays would stall the ark.
      if (!queue.length) add();
    }
    for (const q of queue) {
      const go = q.z - q.m.g.position.z;
      q.m.g.position.z += go * Math.min(1, dt * 7);
      q.m.walk(now, Math.min(1, Math.abs(go) * 1.5));
    }
    for (let i = going.length - 1; i >= 0; i--) {
      const g = going[i];
      const way = g.to.clone().sub(g.m.g.position).setY(0);
      const far = way.length();
      g.m.g.rotation.y = Math.atan2(-way.x, -way.z);
      g.m.g.position.addScaledVector(way.normalize(), Math.min(far, dt * 15));
      g.m.walk(now, 1);
      if (far < 0.3) going.splice(i, 1), world.remove(g.m.g), g.then();
    }
    for (const d of doors) d.sign.rotation.y = Math.sin(now / 700) * 0.35;
    camera.position.set(0, 6.3, 7.4);
    camera.lookAt(0, 1.6, -4.4);
  });
  void fed;
}

/** 3. Forty days inside: the right thing to the right stall, while it rocks. */
function keeper(c: Ctx) {
  const { a, world, camera, overlay } = c;
  c.dress(0x2a1a10, 0x140c07, 0xffd9a0, 1.8);
  bed('storm', 0.22);
  const ship = new THREE.Group();
  world.add(ship);
  const plank = surface('cedar', '#7a4e28', 2);
  const back = new THREE.Mesh(new THREE.BoxGeometry(7.4, 10.4, 0.3), plank);
  back.position.set(0, 4.6, -2);
  ship.add(back);
  for (let r = 0; r < 4; r++) ship.add(put(new THREE.BoxGeometry(7.4, 0.24, 3.6), plank, 0, r * 3.1 - 0.12, -0.4));
  for (const x of [-3.5, 0, 3.5]) ship.add(put(new THREE.BoxGeometry(0.22, 9.4, 3.4), plank, x, 4.6, -0.5));
  const picked = some(KINDS.filter((k) => k !== 'giraffe'), 6);
  const lamp = new THREE.PointLight(0xffb45a, 40, 18);
  lamp.position.set(0, 6, 3.4);
  ship.add(lamp);
  const TOOLS = [
    ['hay', t('Hay'), 'M12 21V9 M12 13c-4 0-6-3-6-6 4 0 6 2 6 6z M12 13c4 0 6-3 6-6-4 0-6 2-6 6z M12 9c-2-2-2-4 0-6 2 2 2 4 0 6z', '#ffd257'],
    ['water', t('Water'), 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z', '#6fd0ff'],
    ['calm', t('Comfort'), 'M12 20C5 15 3 12 3 8.500a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1C21 12 19 15 12 20z', '#ff8fa3'],
    ['broom', t('Clean'), 'M14 3l-4 9 M7 12h7l2 9H4z M8 16v5 M12 16v5', '#c9f08a'],
  ] as const;
  interface Stall {
    m: Creature;
    need: number;
    left: number;
    all: number;
    b: HTMLElement;
    joy: number;
  }
  const stalls: Stall[] = picked.map((kind, i) => {
    const m = creature(kind);
    const k = Math.min(1.35, 2.1 / m.tall, kind === 'elephant' || kind === 'hippo' ? 1 : 9);
    m.g.scale.setScalar(k);
    const holder = new THREE.Group();
    holder.position.set(i % 2 ? 1.75 : -1.75, Math.floor(i / 2) * 3.1, -0.2);
    holder.rotation.y = i % 2 ? Math.PI * 0.86 : Math.PI * 1.14;
    holder.add(m.g);
    ship.add(holder);
    const b = h('button', { class: 'need', hidden: true });
    overlay.append(b);
    const s: Stall = { m, need: -1, left: 0, all: 1, b, joy: 0 };
    b.addEventListener('pointerdown', (e) => (e.stopPropagation(), give(s)));
    return s;
  });
  let tool = 0;
  const tray = h('div', { class: 'tray', role: 'group' }, ...TOOLS.map(([, name, icon, color], i) => h('button', { class: i ? '' : 'on', style: `--c:${color}`, onclick: (e: Event) => {
    tool = i;
    sfx.tap();
    tray.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.currentTarget));
  } }, svg(icon), h('span', {}, name))));
  overlay.append(tray);
  let live = true;
  let hearts = 4;
  let points = 0;
  let day = 0;
  let next = 1.2;
  c.hearts(hearts, 4);
  c.tell(t('Pick what an animal asks for below, then tap the animal. Do not let its ring run out.'), 6);
  const give = (s: Stall) => {
    if (!live || s.need < 0) return;
    if (s.need !== tool) return a.bad(s.b), void (s.left -= 0.8);
    a.combo++;
    const p = c.spot(s.m.head);
    const won = 10 + Math.min(10, a.combo) * 2 + Math.round((s.left / s.all) * 10);
    points += won;
    a.fx.burst(p.x, p.y, 22, TOOLS[tool][3]);
    a.float(`+${won}`, p.x, p.y);
    sfx.good(a.combo);
    host.buzz(18);
    s.need = -1;
    s.b.hidden = true;
    s.joy = 1;
  };
  c.on('pointerdown', (e) => {
    const near = stalls.map((s) => ({ s, p: c.spot(s.m.g) })).sort((p, q) => Math.hypot(p.p.x - e.clientX, p.p.y - e.clientY) - Math.hypot(q.p.x - e.clientX, q.p.y - e.clientY))[0];
    if (Math.hypot(near.p.x - e.clientX, near.p.y - e.clientY) < 95) give(near.s);
  });
  c.key((k) => /^[1-4]$/.test(k) && (tray.children[Number(k) - 1] as HTMLElement).click());
  const LONG = 75;
  let at = 0;
  c.loop((dt, now) => {
    const roll = host.calm ? 0.01 : 0.045 + at * 0.0006;
    ship.rotation.z = Math.sin(now / 1300) * roll;
    ship.position.y = Math.sin(now / 1700) * 0.12;
    lamp.position.x = Math.sin(now / 1100) * 1.3;
    if (live) {
      at += dt;
      const was = day;
      day = Math.min(40, Math.floor((at / LONG) * 40) + 1);
      if (day !== was && day % 8 === 0) play('thunder', 0.5), (c.sky.u.flash.value = 0.5), c.shake(0.12);
      c.bar(at / LONG, t('Day {n} of 40', { n: day }));
      next -= dt;
      if (next <= 0) {
        const s = some(stalls.filter((x) => x.need < 0 && x.joy <= 0), 1)[0];
        next = Math.max(0.85, 2.3 - at * 0.021);
        if (s) {
          s.need = Math.floor(Math.random() * 4);
          s.all = s.left = Math.max(4.4, 8.5 - at * 0.05) * (1 + 0.12 * levelOfItem(purse(), 'hay'));
          s.b.replaceChildren(svg(TOOLS[s.need][2]));
          s.b.setAttribute('aria-label', TOOLS[s.need][1]);
          s.b.style.setProperty('--c', TOOLS[s.need][3]);
          s.b.hidden = false;
          flyIn([s.b], 'scale(0.2)');
        }
      }
      if (at >= LONG) {
        live = false;
        stalls.forEach((s) => (s.b.hidden = true));
        sfx.win();
        a.fx.rain();
        setTimeout(() => !a.gone && c.end(hearts > 3 ? 3 : hearts > 1 ? 2 : 1, points), 1500);
      }
    }
    const box = overlay.getBoundingClientRect();
    for (const s of stalls) {
      s.joy = Math.max(0, s.joy - dt);
      s.m.walk(now, s.joy > 0 ? 1 : s.need >= 0 && s.left < 2 ? 0.7 : 0);
      if (s.need < 0) continue;
      if (live) s.left -= dt;
      const p = c.spot(s.m.g);
      s.b.style.translate = `${p.x - box.left - 28}px ${p.y - box.top - 128}px`;
      s.b.style.setProperty('--k', String(Math.max(0, s.left / s.all)));
      s.b.classList.toggle('late', s.left < 2);
      if (s.left <= 0 && live) {
        s.need = -1;
        s.b.hidden = true;
        hearts--;
        a.combo = 0;
        c.hearts(hearts, 4);
        a.bad();
        c.shake(0.15);
        if (hearts <= 0) (live = false), setTimeout(() => !a.gone && c.end(0, points), 900);
      }
    }
    camera.position.set(0, 4.3, camera.aspect < 0.6 ? 11.4 : 9.6);
    camera.lookAt(0, 3.6, 0);
  });
}

/** 4. The flood: steer between the last peaks, bow into the great waves. */
function flood(c: Ctx) {
  const { a, world, camera } = c;
  c.dress(0x46545e, 0x141b24, 0xbcd2e4, 1.5);
  bed('storm', 0.45);
  play('thunder', 0.9);
  const water = ocean(0x0c2530, 0x5f8e9c);
  water.u.rough.value = 1.5;
  world.add(water.mesh);
  const ark = arkModel();
  ark.scale.setScalar(0.62);
  world.add(ark);
  // Rain, drawn as streaks about the camera.
  const N = 700;
  const drops = new Float32Array(N * 6);
  const at = Array.from({ length: N }, () => [(Math.random() - 0.5) * 34, Math.random() * 20, -Math.random() * 34]);
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(drops, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xcfe6f2, transparent: true, opacity: 0.42 }));
  rain.frustumCulled = false;
  world.add(rain);
  interface Hazard {
    o: O;
    x: number;
    z: number;
    r: number;
    kind: 'peak' | 'log' | 'pool' | 'hay';
    hit?: boolean;
  }
  const list: Hazard[] = [];
  const peak = () => solid(put(new THREE.ConeGeometry(2.1, 5.2, 7), mat(0x5c574f), 0, 0.6, 0), put(new THREE.ConeGeometry(1.3, 3.6, 6), mat(0x6e685d), 1.3, 0, 0.5), put(new THREE.ConeGeometry(0.7, 1.5, 7), mat(0x8f8b80), 0, 2.55, 0));
  const log = () => solid(limb(0.32, mat(0x6b4526), [-1.5, 0, 0], [1.5, 0.1, 0.2]), limb(0.12, mat(0x5a3a1e), [0.4, 0.2, 0], [0.8, 1, 0.1]), put(new THREE.CylinderGeometry(0.29, 0.29, 0.06, 14).rotateZ(Math.PI / 2), mat(0xc99a62), -1.8, -0.01, -0.02));
  const hay = () => solid(put(new THREE.CylinderGeometry(0.62, 0.62, 1.1, 18).rotateZ(Math.PI / 2), mat(0xe6bf52)), ...[-0.3, 0.3].map((x) => put(new THREE.TorusGeometry(0.63, 0.05, 6, 20).rotateY(Math.PI / 2), mat(0x8a5a2a), x, 0, 0)));
  const swirl = () => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(3, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: water.u.time }, vertexShader: 'varying vec2 q; void main(){ q = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float time; varying vec2 q; void main(){ float r = length(q) * 2.0; float s = sin(atan(q.y, q.x) * 3.0 + 9.0 * r + time * 6.0); gl_FragColor = vec4(mix(vec3(0.0, 0.05, 0.08), vec3(0.85, 0.95, 1.0), smoothstep(0.3, 1.0, s) * r), smoothstep(1.0, 0.75, r)); }' }));
    return m;
  };
  const LONG = 80;
  const full = 4 + levelOfItem(purse(), 'pitch');
  let hull = full;
  let [x, vx, goal] = [0, 0, 0];
  let clock = 0;
  let gone = 0;
  let next = 2;
  let safe = 0;
  let points = 0;
  let live = true;
  let wave: { side: number; left: number; met: boolean } | null = null;
  let waveIn = 11;
  let tilt = 0;
  c.hearts(hull, full);
  c.tell(t('Drag to steer between the peaks. When a great wave comes from the side, steer into it.'), 6);
  const sign = h('div', { class: 'turnsign wave', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
  c.overlay.append(sign);
  let from: { x: number; goal: number } | null = null;
  c.on('pointerdown', (e) => (from = { x: e.clientX, goal }));
  c.on('pointermove', (e) => from && (goal = Math.max(-7, Math.min(7, from.goal + (e.clientX - from.x) * 0.035))));
  c.on('pointerup', () => (from = null));
  c.key((k) => (goal = Math.max(-7, Math.min(7, goal + (k === 'ArrowLeft' ? -1.6 : k === 'ArrowRight' ? 1.6 : 0)))));
  const struck = (n: number) => {
    if (safe > 0 || !live) return;
    hull -= n;
    safe = 1.4;
    c.hearts(hull, full);
    sfx.crack();
    play('rumble', 0.8);
    host.buzz(200);
    c.shake(0.4);
    a.combo = 0;
    if (hull <= 0) (live = false), setTimeout(() => !a.gone && c.end(0, points), 1300);
  };
  c.loop((dt, now) => {
    const v = 11 + clock * 0.1;
    if (live) clock += dt;
    gone += dt * v;
    safe = Math.max(0, safe - dt);
    water.u.time.value = now / 1000;
    water.u.off.value.set(0, -gone);
    const s = now / 1000;
    vx += ((goal - x) * 3.2 - vx) * Math.min(1, dt * 3.4);
    x += vx * dt;
    const f = (dx: number, dz: number) => seaAt(x + dx, dz - gone, s) * 1.5;
    const y = f(0, 0);
    if (live) {
      c.bar(clock / LONG, t('Day {n} of 40', { n: Math.min(40, Math.floor((clock / LONG) * 40) + 1) }));
      next -= dt;
      if (next <= 0) {
        next = Math.max(0.62, 1.5 - clock * 0.009);
        const roll = Math.random();
        const kind: Hazard['kind'] = roll < 0.48 ? 'peak' : roll < 0.68 ? 'log' : roll < 0.8 && clock > 18 ? 'pool' : 'hay';
        const o = { peak, log, pool: swirl, hay }[kind]();
        // Half of what comes is meant for where the ark is going.
        const hx = Math.random() < 0.5 ? goal + (Math.random() - 0.5) * 3 : (Math.random() - 0.5) * 17;
        // Two peaks never close the whole way at once.
        if (kind === 'peak' && list.some((q) => q.kind === 'peak' && q.z < -58)) return;
        if (kind === 'peak') o.rotation.y = Math.random() * 6, o.scale.setScalar(0.85 + Math.random() * 0.6);
        world.add(o);
        list.push({ o, x: hx, z: -72, r: { peak: 2.1, log: 1.5, pool: 2.4, hay: 1.8 }[kind], kind });
      }
      waveIn -= dt;
      if (waveIn <= 0 && !wave) {
        wave = { side: Math.random() < 0.5 ? -1 : 1, left: 1.9, met: false };
        waveIn = 9 + Math.random() * 4;
        play('rush', 0.8);
        sign.style.scale = `${wave.side} 1`;
        sign.classList.add('on');
        goal = Math.max(-5, Math.min(5, goal));
      }
      if (wave) {
        wave.left -= dt;
        if (vx * wave.side > 1.4 || x * wave.side > 5) wave.met = true;
        tilt += ((wave.met ? 0.08 : 0.5) * wave.side * (1 - wave.left / 1.9) - tilt) * Math.min(1, dt * 5);
        if (wave.left <= 0) {
          sign.classList.remove('on');
          if (wave.met) (points += 40), a.good({ x: innerWidth / 2, y: innerHeight * 0.45 }, 30);
          else struck(1);
          c.puff(new THREE.Vector3(x + wave.side * 2, y + 1, 1), 24, 0xe8f6ff, 0.35);
          wave = null;
        }
      }
      if (Math.random() < dt * 0.13) c.sky.u.flash.value = 0.9, a.after(350 + Math.random() * 900, () => play('thunder', 0.6 + Math.random() * 0.4));
      if (clock >= LONG) {
        live = false;
        bed('waves', 0.4);
        sfx.win();
        setTimeout(() => !a.gone && c.end(hull >= full ? 3 : hull > 1 ? 2 : 1, points + hull * 50), 3400);
      }
    } else if (clock >= LONG) {
      // "The rain from the sky was restrained."
      rain.material.opacity *= 1 - dt;
      water.u.rough.value += (0.6 - water.u.rough.value) * dt;
      c.dress(new THREE.Color(c.sky.u.low.value).lerp(new THREE.Color(0xffc98a), dt * 0.9).getHex(), new THREE.Color(c.sky.u.high.value).lerp(new THREE.Color(0x3f7fae), dt * 0.9).getHex(), 0xffe6c0, 2.4);
    }
    if (!wave) tilt *= 1 - Math.min(1, dt * 2.5);
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i];
      q.z += dt * v;
      q.o.position.set(q.x, q.kind === 'peak' ? -0.6 : seaAt(q.x, q.z - gone, s) * 1.5 + (q.kind === 'pool' ? 0.45 : 0.1), q.z);
      if (q.kind === 'log') q.o.rotation.z = Math.sin(s * 2 + q.x) * 0.2;
      if (q.kind === 'hay') q.o.rotation.x = s * 1.5;
      const near = Math.hypot((q.x - x) * 1, Math.max(0, Math.abs(q.z) - 1.8));
      if (q.kind === 'pool' && near < 4.5 && live) goal += Math.sign(q.x - x) * dt * 2.6;
      if (!q.hit && near < q.r * (q.kind === 'peak' ? q.o.scale.x : 1) + (q.kind === 'hay' ? 0.6 : 0.5) && live) {
        q.hit = true;
        if (q.kind === 'hay') {
          world.remove(q.o);
          list.splice(i, 1);
          points += 20;
          a.good({ x: innerWidth / 2, y: innerHeight * 0.55 }, 20);
          continue;
        }
        struck(1);
        c.puff(new THREE.Vector3((q.x + x) / 2, 1.5, 0), 16, q.kind === 'log' ? 0x8a5a30 : 0xe8f6ff, 0.3);
      }
      if (q.z > 14) world.remove(q.o), list.splice(i, 1), !q.hit && q.kind !== 'hay' && (points += 5);
    }
    ark.position.set(x, y + 0.35, 0);
    ark.rotation.set(Math.atan2(f(0, -2.6) - f(0, 2.6), 5.2) * 0.75, -vx * 0.045, Math.atan2(f(1.4, 0) - f(-1.4, 0), 2.8) * 0.6 - vx * 0.03 - tilt, 'YXZ');
    if (hull <= 0) ark.rotation.z += Math.min(1.2, (now % 1e9) * 0 + 0.7), (ark.position.y -= 1);
    if (Math.random() < dt * 26) c.puff(new THREE.Vector3(x + (Math.random() - 0.5) * 2, y + 0.4, -3), 1, 0xe8f6ff, 0.3);
    for (let i = 0; i < N; i++) {
      const p = at[i];
      p[1] -= dt * 27;
      p[2] += dt * v * 0.8;
      if (p[1] < -1) p[1] = 20;
      if (p[2] > 8) p[2] -= 40;
      drops.set([p[0] + x, p[1], p[2], p[0] + x + 0.06, p[1] + 0.95, p[2] - 0.3], i * 6);
    }
    rg.getAttribute('position').needsUpdate = true;
    camera.position.set(x * 0.8, 5.6 + y * 0.35, 10.5);
    camera.lookAt(x * 0.88, 1.4 + y * 0.25, -7);
  });
}

/** 5. The raven, then the dove: out over the water, and home with a leaf. */
function birds(c: Ctx) {
  const { a, world, camera } = c;
  c.dress(0xffd6a0, 0x4f8fc0, 0xfff0d8, 2.6);
  bed('waves', 0.35);
  const water = ocean(0x14506a, 0x8fd0d8, 0.35);
  water.u.rough.value = 0.6;
  world.add(water.mesh);
  const ark = arkModel();
  ark.scale.setScalar(0.62);
  const bird = (dark: boolean) => {
    const color = dark ? 0x17151c : 0xffffff;
    const g = new THREE.Group();
    const wing = (d: number) => {
      const s = new THREE.Shape([[0, -0.2], [0.55, -0.32], [1.15, -0.05], [1.05, 0.1], [0.6, 0.18], [0, 0.26]].map(([x, y]) => new THREE.Vector2(x * d, y)));
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: false }).rotateX(Math.PI / 2);
      const w = new THREE.Group();
      w.add(solid(put(geo, mat(color))));
      g.add(w);
      return w;
    };
    const body = put(new THREE.SphereGeometry(0.2, 14, 12), mat(color));
    body.scale.set(0.9, 0.85, 1.9);
    const tail = put(new THREE.ConeGeometry(0.2, 0.5, 4).rotateX(-Math.PI / 2), mat(color), 0, 0, 0.5);
    tail.scale.y = 0.2;
    const leaf = new THREE.Group();
    leaf.add(solid(limb(0.014, mat(0x6b5a2a), [-0.16, 0, 0], [0.2, 0.03, 0]), ...[-0.12, -0.03, 0.06, 0.15].flatMap((x, i) => [-1, 1].map((d) => {
      const o = put(new THREE.SphereGeometry(0.055, 8, 6), mat(i % 2 ? 0x6f9a3a : 0x86b548), x, 0.01, d * 0.06);
      o.scale.set(1.1, 0.35, 0.6);
      return o;
    }))));
    leaf.position.set(0, 0.03, -0.62);
    leaf.scale.setScalar(1.5);
    leaf.visible = false;
    g.add(solid(body, tail, put(new THREE.SphereGeometry(0.14, 14, 10), mat(color), 0, 0.1, -0.37), put(new THREE.ConeGeometry(0.045, 0.17, 6).rotateX(-Math.PI / 2), mat(dark ? 0x0c0a0e : 0xf2a04a), 0, 0.08, -0.55), ...[-0.09, 0.09].map((x) => put(new THREE.SphereGeometry(0.024, 6, 5), mat(dark ? 0xffd257 : 0x17100c), x, 0.14, -0.46))), leaf);
    return { g, wings: [wing(-1), wing(1)], leaf };
  };
  const raven = bird(true);
  const dove = bird(false);
  dove.g.visible = false;
  world.add(raven.g, dove.g);
  const ringG = new THREE.TorusGeometry(1.35, 0.09, 10, 36);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.95 });
  const gloom = new THREE.MeshStandardMaterial({ color: 0x4a5260, roughness: 1 });
  const cloud = () => {
    const g = new THREE.Group();
    for (let i = 0; i < 8; i++) g.add(put(new THREE.IcosahedronGeometry(0.7 + Math.random() * 0.6, 1), gloom, (Math.random() - 0.5) * 2.6, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 1.4));
    return g;
  };
  const rock = () => solid(put(new THREE.ConeGeometry(2.6, 8, 7), mat(0x7a7265), 0, 1.5, 0), put(new THREE.ConeGeometry(1.6, 5, 6), mat(0x8d8474), 1.7, 0.4, 0.5));
  interface Bit {
    o: O;
    x: number;
    y: number;
    z: number;
    kind: 'ring' | 'cloud' | 'rock';
    hit?: boolean;
  }
  let list: Bit[] = [];
  const LEGS = [
    { long: 240, line: msg('First the raven. Drag to fly. Rings of light give you strength, dark clouds take it.') },
    { long: 330, line: msg('Now the dove. Somewhere there is a green tree. Find it before your strength is gone.') },
    { long: 300, line: msg('She has the leaf! Carry it home to the ark, against the wind.') },
  ];
  let leg = 0;
  let far = 0;
  let strength = 1;
  let [x, y, gx, gy] = [0, 5, 0, 5];
  let next = 14;
  let live = true;
  let points = 0;
  let rings = 0;
  let seen = 0;
  let scene = 0;
  const hill = new THREE.Group();
  const mound = put(new THREE.SphereGeometry(9, 30, 16, 0, 6.3, 0, 1.6), surface('rock', '#8a7a55', 5), 0, -5, 0);
  const olive = solid(limb(0.28, mat(0x6b5236), [0, 0, 0], [0.15, 1.7, 0]), limb(0.16, mat(0x6b5236), [0.15, 1.5, 0], [1, 2.5, 0.2]), limb(0.15, mat(0x6b5236), [0.1, 1.5, 0], [-0.9, 2.6, 0]), ...Array.from({ length: 13 }, (_, i) => put(new THREE.IcosahedronGeometry(0.62, 1), mat(i % 2 ? 0x7f9c52 : 0x91ad62), Math.cos(i * 1.9) * 1.25, 2.9 + Math.sin(i * 2.7) * 0.6, Math.sin(i * 1.9) * 0.9)));
  olive.position.y = 3.9;
  hill.add(mound, olive);
  hill.visible = false;
  world.add(hill, ark);
  const begin = (n: number) => {
    leg = n;
    far = 0;
    strength = 1;
    next = 16;
    for (const b of list) world.remove(b.o);
    list = [];
    raven.g.visible = n === 0;
    dove.g.visible = n > 0;
    dove.leaf.visible = n === 2;
    c.tell(t(LEGS[n].line), 5);
    live = true;
  };
  let from: { x: number; y: number; gx: number; gy: number } | null = null;
  const LX = () => (camera.aspect < 1 ? 4.2 : 7);
  const clampTo = () => ((gx = Math.max(-LX(), Math.min(LX(), gx))), (gy = Math.max(1.3, Math.min(9.5, gy))));
  c.on('pointerdown', (e) => (from = { x: e.clientX, y: e.clientY, gx, gy }));
  c.on('pointermove', (e) => {
    if (!from) return;
    gx = from.gx + (e.clientX - from.x) * 0.026;
    gy = from.gy - (e.clientY - from.y) * 0.024;
    clampTo();
  });
  c.on('pointerup', () => (from = null));
  c.key((k) => {
    gx += k === 'ArrowLeft' ? -1.2 : k === 'ArrowRight' ? 1.2 : 0;
    gy += k === 'ArrowUp' ? 1.1 : k === 'ArrowDown' ? -1.1 : 0;
    clampTo();
  });
  const arrive = async () => {
    live = false;
    scene = 1;
    if (leg === 0) {
      c.tell(t('Water, and only water. “It went back and forth.”'), 3);
      await over(a, 2.6, (k) => {
        gx = 9 * k;
        gy = 6 + 6 * k;
      });
      if (a.gone) return;
      [x, y, gx, gy, scene] = [0, 4, 0, 5, 0];
      return begin(1);
    }
    if (leg === 1) {
      // Down to the tree, a leaf, and round.
      await over(a, 1.8, (k) => {
        gx = 0;
        gy = 5 + (6.6 - 5) * k;
        far = LEGS[1].long - 9 + 9 * k;
      });
      dove.leaf.visible = true;
      sfx.win();
      const p = c.spot(dove.g);
      a.fx.burst(p.x, p.y, 50, '#a8d060');
      points += 100;
      c.tell(t('“In her mouth was a freshly plucked olive leaf.”'), 3);
      await wait(2300);
      if (a.gone) return;
      hill.visible = false;
      [scene, gx, gy] = [0, 0, 5];
      return begin(2);
    }
    // Home, and the bow in the cloud.
    c.tell('', 0.01);
    a.root.classList.add('film');
    play('heaven', 0.6);
    await over(a, 1.6, (k) => {
      gx = x + (0 - x) * k;
      gy = 5 + (3.1 - 5) * k;
    });
    dove.g.visible = false;
    for (const b of list.splice(0)) world.remove(b.o);
    scene = 2;
    const eye = camera.position.clone();
    await over(a, 5.2, (k) => {
      const e = ease(k);
      camera.position.lerpVectors(eye, new THREE.Vector3(0, 2.6, 17), e);
      camera.lookAt(0, 3 + e * 7, -20);
      c.sky.u.bow.value = Math.max(0, (k - 0.25) / 0.6);
    });
    if (a.gone) return;
    sfx.win();
    a.root.classList.remove('film');
    c.end(strength > 0.55 ? 3 : strength > 0.25 ? 2 : 1, points + rings * 5);
  };
  c.loop((dt, now) => {
    water.u.time.value = now / 1000;
    const v = (leg === 2 ? 12 : 13.5) + far * 0.008;
    if (live) {
      far += dt * v;
      strength -= dt * (leg === 2 ? 0.062 : 0.052);
      // Skimming the water is dangerous.
      if (y < 1.7) strength -= dt * 0.12;
      if (far > next && far < LEGS[leg].long - 45) {
        next += 11 - Math.min(3, leg * 1.4);
        const roll = Math.random();
        const kind: Bit['kind'] = roll < 0.55 ? 'ring' : roll < 0.84 ? 'cloud' : 'rock';
        const o = kind === 'ring' ? new THREE.Mesh(ringG, ringM) : kind === 'cloud' ? cloud() : rock();
        const spread = LX();
        world.add(o);
        list.push({ o, kind, x: (Math.random() - 0.5) * 2 * spread, y: kind === 'rock' ? 0 : 2.4 + Math.random() * 6, z: -75 });
        if (kind !== 'ring') {
          // Something to go for beside every danger.
          const q = new THREE.Mesh(ringG, ringM);
          world.add(q);
          const b = list[list.length - 1];
          list.push({ o: q, kind: 'ring', x: b.x > 0 ? b.x - spread * 0.95 : b.x + spread * 0.95, y: 3 + Math.random() * 5, z: -78 });
        }
      }
      if (strength <= 0) {
        live = false;
        sfx.bad();
        setTimeout(() => !a.gone && c.end(0, points), 1300);
      } else if (far >= LEGS[leg].long) void arrive();
      c.bar(strength, t('Strength'));
    }
    if (strength <= 0) gy = Math.max(0.2, gy - dt * 5);
    water.u.off.value.y -= (live ? v : scene === 2 ? 0 : 4) * dt;
    x += (gx - x) * Math.min(1, dt * 5.5);
    y += (gy - y) * Math.min(1, dt * 5.5);
    const b = leg === 0 ? raven : dove;
    b.g.position.set(x, y + Math.sin(now / 260) * 0.08, 0);
    b.g.rotation.set((gy - y) * 0.13, -(gx - x) * 0.1, -(gx - x) * 0.2);
    const flap = Math.sin(now / (gy > y + 0.3 ? 62 : 95));
    b.wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (flap * 0.75 + 0.12)));
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i];
      q.z += dt * (live ? v : 4);
      q.o.position.set(q.x + (q.kind === 'cloud' ? Math.sin(now / 900 + q.y) * 0.8 : 0), q.y, q.z);
      if (q.kind === 'ring') q.o.rotation.z = now / 700;
      if (!q.hit && live && Math.abs(q.z) < 0.9) {
        const near = q.kind === 'rock' ? Math.abs(q.x - x) - Math.max(0, (5.2 - y) * 0.33) : Math.hypot(q.o.position.x - x, q.y - y);
        if (q.kind === 'ring' && near < 1.6) {
          q.hit = true;
          rings++;
          seen++;
          strength = Math.min(1, strength + 0.13);
          points += 10 + seen * 2;
          sfx.good(seen);
          host.buzz(12);
          const p = c.spot(b.g);
          a.fx.burst(p.x, p.y, 16);
          world.remove(q.o);
          list.splice(i, 1);
          continue;
        }
        if (q.kind !== 'ring' && near < (q.kind === 'rock' ? 0.5 : 1.75)) {
          q.hit = true;
          seen = 0;
          strength -= 0.2;
          a.bad();
          c.shake(0.25);
          play('thunder', 0.4);
        }
      }
      if (q.z > 9) q.kind === 'ring' && !q.hit && (seen = 0), world.remove(q.o), list.splice(i, 1);
    }
    const near = LEGS[leg].long - far;
    if (leg === 1) (hill.visible = near < 95), hill.position.set(0, 0, -near - 4.5);
    ark.position.set(0, seaAt(0, 0, now / 1000) * 0.3 + 0.2, leg === 2 ? (near < 100 ? -near - 6 : -400) : leg === 0 || far < 60 ? 9 + far : -400);
    ark.rotation.z = Math.sin(now / 1100) * 0.05;
    if (leg === 2 && Math.random() < dt * 9 && live) c.puff(new THREE.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 6, -9), 1, 0xffffff, 0.08);
    if (scene < 2) {
      camera.position.set(x * 0.72, y * 0.62 + 3, 6.6);
      camera.lookAt(x * 0.8, y * 0.72 + 1, -7);
    }
  });
  begin(0);
}

const CHAPTERS: Chapter[] = [
  { title: msg('Build the ark'), how: msg('Tap to let each beam fall. Lay it true and nothing is lost.'), verse: msg('“Make a ship of gopher wood.”'), ref: 'GEN 6:14', icon: 'M3 14h18l-3 5H6z M6 14V9h12v5 M4 9l8-5 8 5', play: build },
  { title: msg('Two by two'), how: msg('Every kind has its door. Get them all in before the rain is too strong.'), verse: msg('“They went in to Noah into the ship, by pairs of all flesh.”'), ref: 'GEN 7:15', icon: 'M7 11a2 2 0 1 0 0-.1 M12 8a2 2 0 1 0 0-.1 M17 11a2 2 0 1 0 0-.1 M8 18c0-4 8-4 8 0 0 3-8 3-8 0z', play: pairs },
  { title: msg('Ark keeper'), how: msg('Feed, water, comfort and clean, for forty days.'), verse: msg('“God remembered Noah, and all the animals that were with him in the ship.”'), ref: 'GEN 8:1', icon: 'M4 20V9l8-5 8 5v11z M9 20v-6h6v6', play: keeper },
  { title: msg('Ride the flood'), how: msg('Keep her off the rocks, and meet the great waves head on.'), verse: msg('“The waters rose, and the ship floated on the surface of the waters.”'), ref: 'GEN 7:18', icon: 'M3 12h18l-3 5H6z M12 12V5l5 4 M3 20c3-2 5 2 9 0s6-2 9 0', play: flood },
  { title: msg('Raven and dove'), how: msg('Fly out over the water until something green is found.'), verse: msg('“I set my rainbow in the cloud, and it will be a sign of a covenant between me and the earth.”'), ref: 'GEN 9:13', icon: 'M3 8c4 0 6 2 8 5 1-5 4-8 10-9-1 8-4 13-10 14-3 0-5-1-6-3 M11 18v3', play: birds },
];

export function ark(a: Arena) {
  a.picture(null);
  const s = stage3(a, 0x9ab0bc, 0.012, true);
  if (!s) return void a.scene(h('div', { class: 'ask' }, h('h2', {}, t('This device cannot show the 3D scene.')), pill(t('All games'), () => a.leave(), true)));
  const { scene, camera, canvas } = s;
  const sky = heavens(0xffd6a0, 0x4f8fc0);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(7, 15, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 13, bottom: -11, near: 1, far: 46 });
  sun.shadow.bias = -0.002;
  const fill = new THREE.HemisphereLight(0xdcefff, 0x8a6f4c, 1.7);
  scene.add(sky.mesh, sun, sun.target, fill);
  const overlay = h('div', { class: 'over3d' });
  const hearts = h('span', { class: 'hearts', role: 'img' });
  const life = h('i');
  const words = h('span', { class: 'barwords' });
  const bar = h('div', { class: 'fuse foe' }, life);
  const say = h('p', { class: 'roomsay', 'aria-live': 'polite' });
  say.style.visibility = 'hidden';
  a.hud.replaceChildren(hearts, h('div', { class: 'barbox' }, words, bar));
  a.body.append(overlay, say);
  let undo: (() => void)[] = [];
  let quake = 0;
  let hush = 0;
  let world = new THREE.Group();
  const dust: { o: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  const grain = new THREE.SphereGeometry(1, 7, 5);
  let running = -1;
  const clear = () => {
    undo.forEach((f) => f());
    undo = [];
    scene.remove(world);
    world.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    world = new THREE.Group();
    scene.add(world);
    for (const d of dust.splice(0)) scene.remove(d.o);
    overlay.replaceChildren();
    say.style.visibility = 'hidden';
    sky.u.bow.value = quake = 0;
    camera.rotation.set(0, 0, 0);
    a.combo = 0;
    a.root.classList.remove('film');
  };
  const c: Ctx = {
    a,
    camera,
    scene,
    canvas,
    get world() {
      return world;
    },
    sky,
    sun,
    fill,
    overlay,
    loop: (f) => void undo.push(a.loop(f) as unknown as () => void),
    on(what, f) {
      canvas.addEventListener(what, f as EventListener);
      undo.push(() => canvas.removeEventListener(what, f as EventListener));
    },
    key(f) {
      const g = (e: KeyboardEvent) => {
        if ((e.target as HTMLElement).closest('button') || !/^(Arrow|[ 1-4]$|Enter)/.test(e.key)) return;
        e.preventDefault();
        f(e.key);
      };
      a.root.addEventListener('keydown', g);
      undo.push(() => a.root.removeEventListener('keydown', g));
    },
    tell(text, seconds = 4) {
      say.textContent = text;
      say.style.visibility = text ? 'visible' : 'hidden';
      hush = seconds;
      flyIn([say], 'translateY(-14px)');
    },
    spot: s.spot,
    dress(low, high, light, strong) {
      sky.u.low.value.set(low);
      sky.u.high.value.set(high);
      (scene.fog as THREE.FogExp2).color.set(low);
      sun.color.set(light);
      sun.intensity = strong;
    },
    puff(at, n, color, size = 0.2) {
      for (let i = 0; i < n; i++) {
        const o = new THREE.Mesh(grain, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7 }));
        o.position.copy(at);
        scene.add(o);
        dust.push({ o, v: new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 4, (Math.random() - 0.3) * 4), life: 1 });
        o.userData.size = size * (0.5 + Math.random());
      }
    },
    hearts(n, of) {
      hearts.replaceChildren(...Array.from({ length: of }, (_, i) => h('i', { class: i < n ? 'on' : '' })));
      hearts.setAttribute('aria-label', `${Math.max(0, n)} / ${of}`);
    },
    bar(k, text = '') {
      life.style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`;
      if (words.textContent !== text) words.textContent = text;
    },
    shake: (n) => void (quake = host.calm ? 0 : n),
    end: (stars, points) => finish(stars, points),
  };
  a.loop((dt, now) => {
    sky.u.time.value = now / 1000;
    sky.u.flash.value *= 1 - Math.min(1, dt * 7);
    sky.mesh.position.copy(camera.position);
    // Far water goes over into the sky, whatever its color is now.
    for (const o of world.children) ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms?.far?.value.copy(sky.u.low.value);
    if (hush > 0 && (hush -= dt) <= 0) say.style.visibility = 'hidden';
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.life -= dt * 1.6;
      d.v.y -= dt * 5;
      d.o.position.addScaledVector(d.v, dt);
      d.o.scale.setScalar(d.o.userData.size * (1.8 - d.life));
      (d.o.material as THREE.MeshBasicMaterial).opacity = Math.max(0, d.life * 0.65);
      if (d.life <= 0) scene.remove(d.o), (d.o.material as THREE.Material).dispose(), dust.splice(i, 1);
    }
  });
  // Runs after the chapter has set the camera for this frame.
  const tremble = () => {
    if (quake < 0.004) return;
    camera.position.x += (Math.random() - 0.5) * quake;
    camera.position.y += (Math.random() - 0.5) * quake;
    quake *= 0.92;
  };

  const start = (n: number) => {
    clear();
    running = n;
    a.root.classList.add('playing');
    hearts.replaceChildren();
    c.bar(0);
    a.hud.style.visibility = 'visible';
    CHAPTERS[n].play(c);
    undo.push(a.loop(tremble) as unknown as () => void);
    a.root.focus({ preventScroll: true });
  };
  const finish = (stars: number, points: number) => {
    const n = running;
    if (n < 0 || a.gone) return;
    running = -1;
    const ch = CHAPTERS[n];
    const had = state.ark[n] ?? 0;
    if (stars > had) state.ark[n] = stars;
    save();
    const won = reward('ark', points, stars / 3);
    const coins = stars ? earned('ark', String(n)) : 0;
    if (stars > 1) a.fx.rain();
    (stars ? sfx.win : sfx.bad)();
    bed('waves', 0.2);
    const box = h('div', { class: 'overlay results' }, h('div', { class: 'ask center' },
      h('div', { class: 'flames', role: 'img', 'aria-label': `${stars} / 3` }, ...[0, 1, 2].map((i) => h('span', { class: i < stars ? 'lit' : '', style: `--i:${i}` }, svg('M12 3c3 4 6 6 6 10a6 6 0 0 1-12 0c0-2 1-3 2-4 0 2 1 3 2 3-1-3 0-6 2-9z')))),
      h('h2', {}, stars ? t(ch.title) : t('Not this time')),
      h('p', { class: 'big' }, String(points)),
      h('div', { class: 'won' }, coins > 0 && coin(`+${coins}`), h('span', {}, t('+{n} light', { n: won.light }))),
      stars > 0 && h('blockquote', {}, t(ch.verse)),
      h('div', { class: 'pills' },
        stars > 0 && n < 4 && pill(t('Next: {title}', { title: t(CHAPTERS[n + 1].title) }), () => (box.remove(), start(n + 1)), true),
        pill(stars ? t('Play again') : t('Try again'), () => (box.remove(), start(n)), !stars || n === 4),
        pill(t('All chapters'), () => (box.remove(), home()))),
      goRead(ch.ref),
    ));
    a.body.append(box);
    flyIn([box]);
  };

  /** The ark on quiet water, and the five chapters under it. */
  const home = () => {
    clear();
    running = -1;
    a.root.classList.remove('playing');
    a.hud.style.visibility = 'hidden';
    c.dress(0xffd6a0, 0x4f8fc0, 0xfff0d8, 2.6);
    bed('waves', 0.3);
    const water = ocean(0x14506a, 0x8fd0d8, 0.4);
    water.u.rough.value = 0.7;
    const boat = arkModel();
    const crew = (['giraffe', 'elephant', 'lion'] as Kind[]).map((k, i) => {
      const m = creature(k);
      m.g.scale.setScalar(k === 'giraffe' ? 0.85 : 0.75);
      m.g.position.set([0.1, -0.2, 0.15][i], 1.2, [-3.7, 3.9, 4.9][i]);
      m.g.rotation.y = i ? Math.PI : 0;
      boat.add(m.g);
      return m;
    });
    world.add(water.mesh, boat);
    c.loop((dt, now) => {
      water.u.time.value = now / 1000;
      water.u.off.value.y -= dt * 2;
      const y = seaAt(0, water.u.off.value.y, now / 1000) * 0.7;
      boat.position.set(0, y * 0.6 + 0.3, 0);
      boat.rotation.set(Math.sin(now / 1500) * 0.05, 0, Math.sin(now / 1200) * 0.05);
      crew.forEach((m) => m.walk(now, 0));
      const w = now / 9000;
      const wide = camera.aspect < 1 ? 14 : 12;
      camera.position.set(Math.sin(w) * wide, 4.2, Math.cos(w) * wide);
      camera.lookAt(0, camera.aspect < 1 ? -4.6 : 0.4, 0);
    });
    const open = (n: number) => n === 0 || (state.ark[n - 1] ?? 0) > 0;
    const list = h('ol', { class: 'chapters' }, ...CHAPTERS.map((ch, i) => h('li', {}, h('button', { disabled: !open(i), onclick: () => {
      menu.remove();
      sfx.open();
      start(i);
      c.tell(t(ch.how), 5);
    } }, svg(ch.icon), h('div', {}, h('strong', {}, `${i + 1}. ${t(ch.title)}`), h('span', {}, open(i) ? t(ch.how) : t('Finish the one before first'))), h('span', { class: 'stars', role: 'img', 'aria-label': `${state.ark[i] ?? 0} / 3` }, ...[0, 1, 2].map((k) => h('i', { class: k < (state.ark[i] ?? 0) ? 'on' : '' })))))));
    const money = h('div', { class: 'money' }, coin(purse().coins));
    const shop = h('div', { class: 'sheetbox', hidden: true });
    const goods = () => {
      shop.hidden = false;
      money.replaceChildren(coin(purse().coins));
      shop.replaceChildren(h('button', { class: 'round', 'aria-label': t('Close'), onclick: () => (shop.hidden = true) }, svg('M6 6l12 12M18 6L6 18')), h('h2', {}, t('For the ark')), h('p', { class: 'soft' }, t('Kept for good. Coins are earned, never bought with money.')), h('p', {}, coin(purse().coins)), h('ul', { class: 'wares' }, ...(['hands', 'hay', 'pitch'] as const).map((x) => ware(a, x, goods))));
    };
    const menu = h('div', { class: 'camp ark' }, money, list, h('div', { class: 'pills' }, pill(t('Upgrades'), () => (sfx.tap(), goods()))), shop);
    a.body.append(menu);
    flyIn([...list.children]);
    void settle().then(() => menu.isConnected && money.replaceChildren(coin(purse().coins)));
  };
  home();
}
