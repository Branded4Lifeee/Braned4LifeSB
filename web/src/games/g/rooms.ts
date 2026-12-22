// The escape rooms: you stand inside, look about by dragging, and tap what
// glows. Every lock opens with something from the chapter on the scroll.
import { BANK, named } from '../bank';
import { host, t } from '../host';
import { flyIn, goRead, h, pill, pop, shake, wait, type Arena } from '../kit';
import { save, state } from '../state';
import { bed, play, sfx } from '../sound';
import { ease, over, stage3, surface, THREE, type Stage3 } from '../three';

type Room = (typeof BANK.rooms)[number];
type O = THREE.Object3D;

export function rooms(a: Arena) {
  const list = () => {
    a.scene(h('div', { class: 'pick' }, h('h2', {}, t('Which room will you get out of?')), h('div', { class: 'faces' }, ...BANK.rooms.map((r, i) => h('button', { class: 'face tall', onclick: () => void enter(a, r) }, h('img', { src: host.art([52, 96, 54][i], false), alt: '' }), h('strong', {}, r[1]), h('small', {}, r[0] in state.rooms ? t('Out in {time}', { time: clock(state.rooms[r[0]]) }) : named(r[2])))))));
    flyIn([...a.body.querySelectorAll('.face')]);
  };
  list();
}
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** What a room can ask of you. */
class Play {
  say = h('p', { class: 'roomsay', 'aria-live': 'polite' });
  panel = h('div', { class: 'roompanel' });
  time = 0;
  hints = 0;
  yaw = 0;
  pitch = 0;
  private want: { yaw: number; pitch: number } | null = null;
  private live: O[] = [];
  private tap: ((o: O) => void) | null = null;
  lamp = new THREE.PointLight(0xffc085, 7, 16, 1.4);
  constructor(public a: Arena, public s: Stage3, room: Room) {
    const scroll = pill(t('Read the scroll'), () => {
      const box = h('div', { class: 'overlay', onclick: (e: Event) => e.target === box && box.remove() }, h('div', { class: 'roll' }, ...room[4].map(([r, x]) => h('p', {}, h('b', {}, `${r.split(':')[1]} `), x)), h('div', { class: 'pills' }, h('button', { class: 'pill main', onclick: () => box.remove() }, t('Roll it up')))));
      a.body.append(box);
      sfx.whoosh();
      (box.querySelector('.pill') as HTMLElement).focus();
    });
    const hint = pill(t('Hint'), () => {
      const o = this.live[0];
      if (!o) return;
      this.hints++;
      this.time += 20;
      const p = o.getWorldPosition(new THREE.Vector3()).sub(s.camera.position);
      const yaw = Math.atan2(-p.x, -p.z);
      this.want = { yaw: this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)), pitch: Math.atan2(p.y, Math.hypot(p.x, p.z)) };
    });
    a.body.append(this.say, this.panel, h('div', { class: 'roomfoot' }, scroll, hint));
    const watch = h('span', { class: 'watch' });
    a.hud.replaceChildren(watch);
    s.camera.position.set(0, 1.5, 0);
    s.camera.rotation.order = 'YXZ';
    this.lamp.position.set(0, 1.9, 0);
    s.scene.add(this.lamp);
    let held: { x: number; y: number; far: number } | null = null;
    a.on(s.canvas, 'pointerdown', (e: PointerEvent) => ((held = { x: e.clientX, y: e.clientY, far: 0 }), (this.want = null), s.canvas.setPointerCapture(e.pointerId)));
    a.on(s.canvas, 'pointermove', (e: PointerEvent) => {
      if (!held) return;
      const [dx, dy] = [e.clientX - held.x, e.clientY - held.y];
      this.yaw += dx * 0.0052;
      this.pitch = Math.max(-0.95, Math.min(0.95, this.pitch + dy * 0.0045));
      held = { x: e.clientX, y: e.clientY, far: held.far + Math.hypot(dx, dy) };
    });
    a.on(s.canvas, 'pointerup', (e: PointerEvent) => {
      if (held && held.far < 10 && this.tap) {
        const o = s.hit(e.clientX, e.clientY, this.live);
        if (o) this.tap(o);
        else sfx.tap();
      }
      held = null;
    });
    // By keyboard: the arrows look about, Enter touches what is nearest the middle.
    a.on(a.root, 'keydown', (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('button')) return;
      const d = { ArrowLeft: [0.2, 0], ArrowRight: [-0.2, 0], ArrowUp: [0, 0.15], ArrowDown: [0, -0.15] }[e.key];
      if (d) (this.yaw += d[0]), (this.pitch += d[1]);
      if (e.key === 'Enter' && this.tap && this.live.length) {
        const r = s.canvas.getBoundingClientRect();
        const near = (o: O) => Math.hypot(s.spot(o).x - r.left - r.width / 2, s.spot(o).y - r.top - r.height / 2);
        this.tap([...this.live].sort((x, y) => near(x) - near(y))[0]);
      }
    });
    a.loop((dt, now) => {
      if (!a.over) this.time += dt;
      watch.textContent = clock(this.time);
      if (this.want) {
        this.yaw += (this.want.yaw - this.yaw) * 0.08;
        this.pitch += (this.want.pitch - this.pitch) * 0.08;
        if (Math.abs(this.want.yaw - this.yaw) < 0.01) this.want = null;
      }
      const sway = host.calm ? 0 : 1;
      s.camera.rotation.set(this.pitch + Math.sin(now / 1700) * 0.006 * sway + this.shaking * (Math.random() - 0.5), this.yaw + Math.sin(now / 2300) * 0.008 * sway, this.shaking * (Math.random() - 0.5));
      this.lamp.intensity = this.bright * (1 + Math.sin(now / 110) * 0.06 + Math.sin(now / 47) * 0.04);
      for (const o of this.live) o.traverse((m) => {
        const x = (m as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (x?.emissive && !m.userData.plain) x.emissiveIntensity = 0.34 + Math.sin(now / 260) * 0.24;
      });
    });
  }
  bright = 7;
  shaking = 0;
  tell(text: string) {
    this.say.textContent = text;
    flyIn([this.say], 'translateY(-14px)');
  }
  /** Waits for one of these things to be tapped. */
  touch(...list: O[]): Promise<O> {
    this.live = list;
    return new Promise((r) => (this.tap = (o) => ((this.tap = null), (this.live = []), sfx.tap(), host.buzz(15), r(o))));
  }
  spark(o: O, n = 30) {
    const p = this.s.spot(o);
    this.a.fx.burst(p.x, p.y, n);
  }
  /** Number wheels on a stone. */
  dials(ask: string, answer: string): Promise<void> {
    return new Promise((done) => {
      const now = [...answer].map(() => 0);
      const wheels = now.map((_, i) => {
        const b = h('b', {}, '0');
        const turn = (d: number) => ((now[i] = (now[i] + d + 10) % 10), (b.textContent = String(now[i])), pop(b), sfx.tick(), host.buzz(8), now.join('') === answer && open());
        return h('div', { class: 'dial' }, h('button', { 'aria-label': t('Up'), onclick: () => turn(1) }, '▲'), b, h('button', { 'aria-label': t('Down'), onclick: () => turn(-1) }, '▼'));
      });
      const open = () => this.a.after(450, () => (this.panel.replaceChildren(), sfx.stone(), play('stone', 0.6), done()));
      this.panel.replaceChildren(h('p', {}, ask), h('div', { class: 'dials' }, ...wheels));
      flyIn([this.panel]);
    });
  }
  choose(ask: string, options: string[], right: number, wrong: string): Promise<void> {
    return new Promise((done) => {
      this.panel.replaceChildren(h('p', {}, ask), h('div', { class: 'answers' }, ...options.map((o, i) => h('button', { class: 'answer', onclick: (e: Event) => {
        if (i === right) return this.panel.replaceChildren(), sfx.good(3), done();
        this.time += 10;
        this.a.bad(e.currentTarget as Element);
        this.tell(wrong);
      } }, o))));
      flyIn([this.panel]);
    });
  }
  /** Things light up one after another; touch them in the same order. */
  async echo(list: O[], rounds: number[], tone: (i: number) => void, light: (o: O, on: boolean) => void) {
    for (let r = 0; r < rounds.length && !this.a.gone; ) {
      const order = Array.from({ length: rounds[r] }, () => Math.floor(Math.random() * list.length));
      await wait(700);
      for (const i of order) {
        light(list[i], true);
        tone(i);
        await wait(520);
        light(list[i], false);
        await wait(190);
      }
      let ok = true;
      for (const i of order) {
        const o = await this.touch(...list);
        light(o, true);
        tone(list.indexOf(o));
        this.a.after(260, () => light(o, false));
        if (o !== list[i]) {
          ok = false;
          this.a.bad(this.say);
          this.time += 5;
          break;
        }
        this.spark(o, 12);
      }
      if (ok) r++, sfx.good(r + 2);
    }
  }
  async quake(seconds: number, hard = 0.05) {
    play('rumble', 0.9);
    host.buzz(500);
    await over(this.a, seconds, (p) => (this.shaking = host.calm ? 0 : hard * Math.sin(p * Math.PI)));
    this.shaking = 0;
  }
}

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  return o;
};
/** Worn stone or clay that glows when it can be touched; [mark] is what is cut into it. */
const glow = (color: number, basis = 0x3a2614, mark?: 'wedges' | 'tally' | 'planks') => {
  const m = surface('rock', '#cfc4b4');
  const c = m.map!.image as HTMLCanvasElement;
  const g = c.getContext('2d')!;
  if (mark) {
    const edge = g.createRadialGradient(128, 128, 60, 128, 128, 180);
    edge.addColorStop(0, 'rgb(0 0 0 / 0)');
    edge.addColorStop(1, 'rgb(0 0 0 / 0.75)');
    g.fillStyle = edge;
    g.fillRect(0, 0, 256, 256);
  }
  g.fillStyle = g.strokeStyle = 'rgb(20 10 4 / 0.85)';
  if (mark === 'wedges') for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
    // Signs like the ones pressed in clay: a head and a tail.
    for (let k = 0; k < 2 + ((x + y) % 2); k++) {
      const [px, py] = [34 + x * 34 + Math.random() * 8, 34 + y * 42 + k * 9];
      const flat = Math.random() < 0.5;
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + (flat ? 0 : 9), py + (flat ? 9 : 0));
      g.lineTo(px + (flat ? 24 : 4.5), py + (flat ? 4.5 : 24));
      g.fill();
    }
  }
  if (mark === 'tally') for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
    g.lineWidth = 11;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(76 + i * 50 + Math.random() * 6, 46 + row * 96);
    g.lineTo(70 + i * 50 + Math.random() * 10, 108 + row * 96);
    g.stroke();
  }
  if (mark === 'planks') {
    for (let x = 0; x <= 4; x++) g.fillRect(x * 63 - 3, 0, 6, 256);
    g.fillRect(0, 46, 256, 20);
    g.fillRect(0, 190, 256, 20);
  }
  m.map!.needsUpdate = true;
  m.color.set(basis);
  m.emissive.set(color);
  m.emissiveMap = m.map;
  m.emissiveIntensity = 0.3;
  m.roughness = 0.75;
  return m;
};
/** An unseen box round a thin or gappy thing, so a finger need not be exact. */
const easy = (w: number, hh: number, d: number, y = 0) => mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, y, 0);
/** A place at an angle around you: 0 is ahead, turning left. */
const round = (deg: number, r: number, y: number): [number, number, number] => [-Math.sin((deg * Math.PI) / 180) * r, y, -Math.cos((deg * Math.PI) / 180) * r];
const facing = <T extends O>(o: T, deg: number, r: number, y: number) => {
  o.position.set(...round(deg, r, y));
  o.lookAt(0, y, 0);
  return o;
};
/** Rough walls all round, open above if [hole]. */
function cave(s: Stage3, m: THREE.Material, r: number, high: number) {
  const g = new THREE.SphereGeometry(r, 40, 26);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + (Math.sin(x * 2.3) * Math.cos(z * 2.1) + Math.sin(y * 3.1 + x)) * 0.045;
    p.setXYZ(i, x * k, Math.max(-0.02, (y * high) / r), z * k);
  }
  g.computeVertexNormals();
  m.side = THREE.BackSide;
  s.scene.add(mesh(g, m));
}
function floor(s: Stage3, m: THREE.Material, r: number) {
  const f = mesh(new THREE.CircleGeometry(r, 40), m);
  f.rotation.x = -Math.PI / 2;
  s.scene.add(f);
}

function lion(eyes: THREE.MeshStandardMaterial) {
  const fur = new THREE.MeshStandardMaterial({ color: 0x9a6a34, roughness: 1 });
  const mane = new THREE.MeshStandardMaterial({ color: 0x4c2a12, roughness: 1 });
  const g = new THREE.Group();
  const body = mesh(new THREE.CapsuleGeometry(0.34, 0.95, 6, 14), fur, 0, 0.72, -0.62);
  body.rotation.x = Math.PI / 2;
  const head = new THREE.Group();
  const ruff = mesh(new THREE.IcosahedronGeometry(0.5, 1), mane, 0, 0, -0.12);
  ruff.scale.z = 0.7;
  head.add(ruff, mesh(new THREE.SphereGeometry(0.31, 18, 14), fur, 0, 0, 0.12), mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshStandardMaterial({ color: 0xc09a62 }), 0, -0.1, 0.38), mesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: 0x1c0d08 }), 0, -0.02, 0.53));
  for (const d of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), eyes, d * 0.13, 0.08, 0.39), mesh(new THREE.SphereGeometry(0.1, 8, 6), fur, d * 0.27, 0.29, 0.02));
    for (const z of [-0.15, -1.05]) g.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.66, 8), fur, d * 0.21, 0.33, z));
  }
  head.position.set(0, 1.05, 0.06);
  g.add(body, head, easy(1, 1.7, 1, 0.8));
  g.userData.head = head;
  g.userData.eyes = eyes;
  g.traverse((o) => (o.userData.plain = true));
  return g;
}

async function den(p: Play) {
  const { a, s } = p;
  bed('night', 0.4);
  cave(s, surface('block', '#6a5038', 7), 6, 5.6);
  floor(s, surface('rock', '#4a3626', 5), 6.4);
  for (let i = 0; i < 22; i++) {
    const bone = mesh(new THREE.CapsuleGeometry(0.03, 0.2 + Math.random() * 0.2, 3, 6), new THREE.MeshStandardMaterial({ color: 0xcdbb98 }));
    bone.position.set(...round(Math.random() * 360, 2 + Math.random() * 2.6, 0.04));
    bone.rotation.set(1.5, Math.random() * 6, Math.random());
    s.scene.add(bone);
  }
  p.bright = 2.6;
  const lions = [38, 118, 205, 300].map((deg) => {
    const l = lion(new THREE.MeshStandardMaterial({ color: 0x201000, emissive: 0xffb020, emissiveIntensity: 1.2 }));
    l.position.set(...round(deg, 4, 0));
    l.lookAt(0, 0, 0);
    s.scene.add(l);
    return l;
  });
  a.loop((_, now) => lions.forEach((l, i) => !l.userData.down && ((l.userData.head as O).rotation.y = Math.sin(now / 1500 + i * 2) * 0.3, (l.userData.head as O).position.y = 1.05 + Math.sin(now / 700 + i) * 0.02)));
  // First, light.
  const bowl = facing(new THREE.Group(), 0, 2.3, 0.62);
  const clay = glow(0xff8a30, 0xa06a42);
  const spout = mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.3, 12), clay, 0, 0.06, 0.3);
  spout.rotation.x = 1.25;
  bowl.add(mesh(new THREE.LatheGeometry([[0, -0.1], [0.15, -0.1], [0.27, 0], [0.29, 0.07], [0.2, 0.13], [0.08, 0.12], [0.07, 0.07], [0, 0.07]].map(([x, y]) => new THREE.Vector2(x, y)), 26), clay), spout, mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.6, 12), surface('rock', '#5a4632'), 0, -0.38, 0));
  s.scene.add(bowl);
  p.tell(t('It is dark, and something is breathing. Find the oil lamp.'));
  await p.touch(bowl);
  const flame = mesh(new THREE.ConeGeometry(0.11, 0.36, 12), new THREE.MeshBasicMaterial({ color: 0xffc860 }), 0, 0.3, 0.42);
  bowl.add(flame);
  a.loop((_, now) => flame.scale.set(1, 1 + Math.sin(now / 70) * 0.16, 1));
  sfx.open();
  p.spark(bowl, 50);
  void over(a, 1.6, (k) => (p.bright = 2.6 + 17 * ease(k)));
  // The number on the slab.
  const slab = facing(mesh(new THREE.BoxGeometry(1.2, 1.5, 0.22), glow(0xe8a040, 0xb09070, 'wedges')), 78, 4.6, 1.3);
  s.scene.add(slab);
  p.tell(t('Four lions. Do not run. There is a carved slab in the wall.'));
  await p.touch(slab);
  await p.dials(t('How many satraps did Darius set over the kingdom?'), '120');
  await over(a, 1.2, (k) => (slab.position.y = 1.3 - 2.4 * ease(k)));
  // The window he prayed at.
  const windows = ([[0, t('North')], [90, t('West')], [180, t('South')], [270, t('East')]] as const).map(([deg, name]) => {
    const w = facing(mesh(new THREE.BoxGeometry(0.8, 0.95, 0.2), glow(0x5a86c8, 0x5a4a38, 'planks')), deg + 8, 4.5, 3.05);
    w.userData.name = name;
    s.scene.add(w);
    return w;
  });
  p.tell(t('Behind the slab four shutters come loose, one on each side: ahead is north. Daniel prayed at a window toward Jerusalem. You are in Babylon, far to the east of it. Which one?'));
  for (;;) {
    const w = await p.touch(...windows);
    if (a.gone) return;
    if (w === windows[1]) break;
    p.time += 10;
    a.bad(p.say);
    p.tell(t('That one looks {way}. Jerusalem lies the other way from there.', { way: w.userData.name }));
  }
  const moon = new THREE.SpotLight(0xa9c6ff, 60, 14, 0.42, 0.6);
  moon.position.copy(windows[1].position);
  s.scene.add(moon, moon.target);
  (windows[1].material as THREE.MeshStandardMaterial).emissive.set(0xcfe0ff);
  sfx.good(5);
  // Then the lions.
  p.tell(t('Moonlight falls in, and every lion stands up. Watch whose eyes flash, and look back at them in the same order.'));
  play('rumble', 0.5);
  await p.echo(lions, [2, 3, 4], (i) => {
    sfx.beat(true);
    if (i % 2) play('rumble', 0.25);
  }, (l, on) => {
    const e = l.userData.eyes as THREE.MeshStandardMaterial;
    e.emissive.set(on ? 0xffffff : 0xffb020);
    e.emissiveIntensity = on ? 9 : 1.2;
    (l.userData.head as O).scale.setScalar(on ? 1.22 : 1);
  });
  if (a.gone) return;
  bed('heaven', 0.5);
  p.tell(t('Their mouths are shut. One by one they lie down.'));
  for (const l of lions) l.userData.down = true;
  await over(a, 2, (k) => lions.forEach((l) => ((l.position.y = -0.36 * ease(k)), ((l.userData.head as O).position.y = 1.05 - 0.3 * ease(k)), ((l.userData.eyes as THREE.MeshStandardMaterial).emissiveIntensity = 1.2 * (1 - k)))));
  // The stone over the mouth of the den.
  const lid = mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.3, 26), glow(0xffa040, 0x7a6248), 0, 4.7, -2.2);
  s.scene.add(lid);
  p.tell(t('Above you is the stone, and wax is pressed into its edge. Look up.'));
  await p.touch(lid);
  await p.choose(t('Whose rings sealed it?'), [t('The king’s and his nobles’'), t('The high priest’s'), t('Daniel’s own'), t('The queen’s and the guard’s')], 0, t('Look at the scroll again: whose signet rings were they?'));
  p.tell(t('The seals crack. It is dawn, and a voice calls: “Has your God been able to deliver you?”'));
  play('stone', 0.9);
  await over(a, 2.6, (k) => {
    lid.position.x = 3 * ease(k);
    p.bright = 20 + 30 * k;
    p.lamp.color.lerp(new THREE.Color(0xffe0b0), 0.03);
    s.scene.fog = new THREE.FogExp2(0x6a4a2c, 0.05 * (1 - k) + 0.01);
  });
}

async function jail(p: Play) {
  const { a, s } = p;
  bed('drone', 0.4);
  const wall = surface('block', '#5c5148', 3);
  const box = mesh(new THREE.BoxGeometry(8, 4.4, 8), wall, 0, 2.2, 0);
  wall.side = THREE.BackSide;
  s.scene.add(box);
  p.bright = 12;
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3634, metalness: 0.7, roughness: 0.5 });
  const door = new THREE.Group();
  for (let i = 0; i < 8; i++) door.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.7, 8), iron, i * 0.24, 1.35, 0));
  door.add(mesh(new THREE.BoxGeometry(1.8, 0.1, 0.08), iron, 0.84, 0.6, 0), mesh(new THREE.BoxGeometry(1.8, 0.1, 0.08), iron, 0.84, 2.1, 0));
  door.position.set(-0.84, 0, -3.9);
  s.scene.add(mesh(new THREE.PlaneGeometry(1.9, 2.8), new THREE.MeshBasicMaterial({ color: 0x050302 }), 0, 1.4, -3.97), door);
  // The clock of water.
  const jar = mesh(new THREE.LatheGeometry([[0, -0.4], [0.18, -0.4], [0.32, -0.12], [0.36, 0.12], [0.26, 0.34], [0.22, 0.42], [0.28, 0.5], [0.24, 0.5], [0.18, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 28), glow(0x4a9ac8, 0xa88a68));
  jar.position.set(...round(290, 2.9, 0.4));
  s.scene.add(jar);
  p.tell(t('Your feet are in the stocks and your back burns. A water clock drips somewhere to your right.'));
  await p.touch(jar);
  await p.dials(t('At what hour of the night were they praying and singing? Midnight is 12.'), '12');
  // Four chains, four notes.
  const NOTES = [220, 277.2, 329.6, 440];
  const chains = [30, 65, 100, 135].map((deg) => {
    const c = new THREE.Group();
    const m = glow(0xff9a40, 0x6a5a4c);
    for (let i = 0; i < 9; i++) {
      const link = mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 14), m, 0, -i * 0.19, 0);
      link.rotation.y = (i % 2) * 1.57;
      c.add(link);
    }
    c.add(easy(0.6, 1.9, 0.5, -0.8));
    c.position.set(...round(deg, 3.1, 3.1));
    c.userData.m = m;
    s.scene.add(c);
    return c;
  });
  p.tell(t('Midnight. They are singing, and the others are listening. The chains ring with the tune: listen, then play it back.'));
  bed(null);
  const ring = (i: number) => sfx.good([1, 3, 4, 6][i % NOTES.length]);
  await p.echo(chains, [2, 3, 4], ring, (o, on) => {
    (o.userData.m as THREE.MeshStandardMaterial).emissive.set(on ? 0xffffff : 0xff9a40);
    o.rotation.z = on ? 0.16 : 0;
  });
  if (a.gone) return;
  p.tell(t('The ground answers.'));
  bed('rumble', 0.8);
  void p.quake(3.6, 0.09);
  await over(a, 2.6, (k) => {
    door.rotation.y = 2 * ease(k);
    chains.forEach((c, i) => (c.position.y = Math.max(0.2, 3.1 - 6 * Math.max(0, k - i * 0.08) ** 2)));
    p.bright = 12 * (1 - k * 0.8);
  });
  play('stone', 1);
  bed('murmur', 0.4);
  // The jailer in the doorway.
  const man = new THREE.Group();
  const cloth = glow(0xff5a30, 0x9a4a30);
  const tan = new THREE.MeshStandardMaterial({ color: 0xa87450, roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24170f, roughness: 1 });
  const robe = mesh(new THREE.LatheGeometry([[0.36, 0], [0.31, 0.3], [0.23, 0.85], [0.21, 0.98], [0.27, 1.25], [0.25, 1.4], [0.09, 1.5], [0, 1.52]].map(([x, y]) => new THREE.Vector2(x, y)), 22), cloth);
  robe.scale.z = 0.72;
  const limb = (g: number, m: THREE.Material, from: [number, number, number], to: [number, number, number]) => {
    const [v, w] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const o = mesh(new THREE.CapsuleGeometry(g, v.distanceTo(w), 4, 10), m);
    o.position.copy(v).add(w).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), w.sub(v).normalize());
    return o;
  };
  const hair = mesh(new THREE.SphereGeometry(0.155, 16, 12, 0, 7, 0, 1.75), dark, 0, 1.69, -0.02);
  const beard = mesh(new THREE.SphereGeometry(0.1, 12, 10), dark, 0, 1.57, 0.07);
  man.add(robe, mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 22).rotateX(Math.PI / 2), dark, 0, 0.98, 0), mesh(new THREE.SphereGeometry(0.14, 18, 14), tan, 0, 1.66, 0.01), hair, beard,
    limb(0.075, cloth, [0.25, 1.34, 0], [0.4, 1.08, 0.08]), limb(0.055, tan, [0.4, 1.08, 0.08], [0.27, 1.1, 0.3]),
    limb(0.075, cloth, [-0.25, 1.34, 0], [-0.42, 1.12, 0.06]), limb(0.055, tan, [-0.42, 1.12, 0.06], [-0.3, 1.38, 0.24]));
  const sword = mesh(new THREE.BoxGeometry(0.05, 0.75, 0.02), new THREE.MeshStandardMaterial({ color: 0xe8e2d4, metalness: 0.9, roughness: 0.2 }), 0.12, 1.32, 0.32);
  sword.rotation.z = 0.7;
  man.add(sword, easy(0.8, 1.9, 0.5, 0.95));
  man.position.set(0, 0, -3.5);
  s.scene.add(man);
  p.tell(t('Every door is open and every chain has fallen. In the doorway the jailer has drawn his sword.'));
  await p.touch(man);
  await p.choose(t('He thinks everyone has escaped. What do you shout?'), [t('Run, while he is not looking!'), t('Do not harm yourself! We are all here!'), t('This is what you deserve!')], 1, t('That is not what Paul called out in a loud voice.'));
  sword.position.y = 0.05;
  sword.rotation.z = 1.57;
  play('cymbals', 0.3);
  // Lights.
  const torches = [20, 160, 250].map((deg) => {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.7, 8), glow(0xff8030, 0x5a3a20)), mesh(new THREE.SphereGeometry(0.13, 10, 8), glow(0xff8030, 0x2a1a10), 0, 0.4, 0));
    g.add(easy(0.5, 1.2, 0.5, 0.1));
    g.position.set(...round(deg, 3.5, 1.9));
    s.scene.add(g);
    return g;
  });
  p.tell(t('He calls for lights. Find the three torches.'));
  let left: O[] = [...torches];
  while (left.length && !a.gone) {
    const o = await p.touch(...left);
    left = left.filter((x) => x !== o);
    o.add(mesh(new THREE.ConeGeometry(0.13, 0.42, 10), new THREE.MeshBasicMaterial({ color: 0xffc050 }), 0, 0.66, 0));
    p.bright += 7;
    p.spark(o, 40);
    sfx.good(4 - left.length);
  }
  if (a.gone) return;
  const morning = mesh(new THREE.PlaneGeometry(1.8, 2.7), glow(0xffd08a, 0xffe0b0), 0, 1.4, -3.95);
  s.scene.add(morning);
  man.position.x = 1.6;
  p.tell(t('He washed their wounds, and before dawn his whole house was baptized. Now it is morning, and the magistrates send word: go, quietly.'));
  await p.touch(morning, man);
  await p.choose(t('You are a Roman citizen, beaten without a trial. What does Paul say?'), [t('Thank you, we will go quietly'), t('Let them come themselves and escort us out'), t('We will stay in prison')], 1, t('Look at the last verse on the scroll.'));
  await over(a, 1.8, (k) => (s.camera.position.z = -3.2 * ease(k)));
}

async function fish(p: Play) {
  const { a, s } = p;
  bed('waves', 0.35);
  const skin = surface('skin', '#6a2c2a', 3);
  cave(s, skin, 5.4, 3.9);
  const wet = surface('skin', '#4a2422', 3);
  floor(s, wet, 5.8);
  s.scene.background = new THREE.Color(0x12080a);
  p.bright = 6;
  p.lamp.color.set(0xff8a70);
  const bone = new THREE.MeshStandardMaterial({ color: 0xb89a80, roughness: 0.7 });
  for (let i = 0; i < 9; i++) {
    const r = mesh(new THREE.TorusGeometry(3.5, 0.11, 8, 30, Math.PI), bone, 0, 0, -3.6 + i * 0.9);
    s.scene.add(r);
  }
  let pulse = 0;
  a.loop((_, now) => {
    const b = Math.max(0, Math.sin(now / 480)) ** 8;
    s.scene.scale.set(1 + b * 0.02 + pulse * 0.05, 1 + b * 0.025, 1);
    pulse *= 0.93;
  });
  const weeds = [-22, 4, 28].map((deg, i) => {
    const m = glow(0x4a7a2c, 0x33502a);
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, k) => new THREE.Vector3(Math.sin(k * 1.3 + i) * 0.16, 1.1 - k * 0.32, Math.cos(k + i) * 0.08)));
    const w = mesh(new THREE.TubeGeometry(path, 30, 0.07, 7), m);
    w.add(easy(0.44, 2, 0.2, 0.1));
    w.position.set(...round(deg, 1.15, 1.5));
    s.scene.add(w);
    return w;
  });
  p.tell(t('Warm, wet, and utterly dark. Seaweed is wrapped around your head. Tear it off.'));
  let left: O[] = [...weeds];
  while (left.length && !a.gone) {
    const o = await p.touch(...left);
    left = left.filter((x) => x !== o);
    sfx.whoosh();
    play('splash', 0.5);
    void over(a, 0.7, (k) => ((o.position.y = 1.5 - 3 * k * k), (o.rotation.z = k * 2)));
  }
  if (a.gone) return;
  void over(a, 1.4, (k) => (p.bright = 6 + 10 * k));
  const rib = facing(mesh(new THREE.BoxGeometry(0.9, 1.2, 0.2), glow(0xffa060, 0xc8ac90, 'tally')), 95, 3.2, 1.3);
  s.scene.add(rib);
  p.tell(t('Now you can see ribs. Somebody has scratched marks into a broad one on the left.'));
  await p.touch(rib);
  await p.dials(t('How many days, and how many nights?'), '33');
  void over(a, 1, (k) => (rib.position.y = 1.3 - 2.5 * k));
  // The prayer, in its order.
  const LINES = [['2', t('“In my distress I called to the LORD”')], ['3', t('“You cast me into the deep”')], ['6', t('“The earth beneath me barred me in forever”')], ['9', t('“Salvation is from the LORD!”')]];
  const spots = [205, 150, 330, 262];
  const stones = LINES.map((_, i) => {
    const o = facing(mesh(new THREE.OctahedronGeometry(0.34, 1), glow([0xff9a50, 0x50b0ff, 0xc070ff, 0xffe070][i], 0x2a1a18)), spots[i], 2.9, 1.2 + (i % 2) * 0.7);
    s.scene.add(o);
    return o;
  });
  a.loop((_, now) => stones.forEach((o, i) => (o.rotation.y = now / 1200 + i)));
  p.tell(t('Four lights, each with a line of Jonah’s prayer. Touch them to hear them, in the order he prayed: start with his distress.'));
  let step = 0;
  while (step < 4 && !a.gone) {
    const o = await p.touch(...stones.slice(0).filter((x) => !x.userData.done));
    const i = stones.indexOf(o as (typeof stones)[number]);
    p.panel.replaceChildren(h('p', { class: 'line1' }, LINES[i][1]));
    if (i === step) {
      step++;
      o.userData.done = true;
      p.spark(o, 40);
      sfx.good(step);
      void over(a, 0.8, (k) => o.scale.setScalar(1 - k * 0.65));
    } else {
      p.time += 5;
      a.bad(p.panel);
      p.tell(t('Not yet. Something comes before that one.'));
    }
  }
  if (a.gone) return;
  await wait(1200);
  // Up, with the beat of its heart.
  p.tell(t('The fish has heard something. Press with every heartbeat and it will rise.'));
  bed('drone', 0.5);
  let depth = 1;
  await new Promise<void>((done) => {
    let next = performance.now() + 900;
    const gauge = h('i');
    const drum = h('button', { class: 'drum heart', onpointerdown: () => press(), onclick: (e: MouseEvent) => e.detail === 0 && press() }, t('Now'));
    const press = () => {
      const off = Math.min(Math.abs(performance.now() - next), Math.abs(performance.now() - (next - 860)));
      if (off < 230 || host.calm) {
        depth -= 0.09;
        pulse = 1;
        a.fx.at(drum, 20);
        sfx.good(Math.round((1 - depth) * 9) + 1);
        host.buzz(30);
      } else {
        depth = Math.min(1, depth + 0.03);
        shake(drum);
      }
      gauge.style.transform = `scaleX(${1 - depth})`;
      if (depth <= 0) stop(), p.panel.replaceChildren(), done();
    };
    const stop = a.loop((_, now) => {
      if (now > next) {
        next += 860;
        sfx.beat(true);
        pop(drum);
      }
    });
    p.panel.replaceChildren(h('div', { class: 'oil' }, gauge), drum);
    gauge.style.transform = 'scaleX(0)';
  });
  if (a.gone) return;
  p.tell(t('Light. A rush of water. Dry land.'));
  play('rush', 1);
  void p.quake(1.8, 0.12);
  await over(a, 2.2, (k) => {
    p.bright = 16 + 70 * k * k;
    p.lamp.color.lerp(new THREE.Color(0xfff2d8), 0.05);
    s.camera.position.z = -3 * ease(k);
  });
}

async function enter(a: Arena, room: Room) {
  a.scene();
  a.picture(null);
  const s = stage3(a, 0x0b0705, 0.05);
  if (!s) return void a.scene(h('div', { class: 'ask' }, h('h2', {}, t('This device cannot show the 3D scene.')), pill(t('All games'), () => a.leave(), true)));
  s.scene.add(new THREE.HemisphereLight(0xa89480, 0x2a1a10, 1.5));
  const p = new Play(a, s, room);
  await { den, jail, fish }[room[0] as 'den'](p);
  if (a.gone) return;
  const time = Math.round(p.time);
  state.rooms[room[0]] = Math.min(state.rooms[room[0]] ?? 1e6, time);
  save();
  a.picture([52, 96, 54][BANK.rooms.indexOf(room)]);
  await wait(700);
  a.body.querySelectorAll('.roomfoot, .roomsay, .roompanel, .overlay').forEach((x) => x.remove());
  a.finish({ score: 0, share: Math.max(0.4, Math.min(1, 1.25 - time / 480)), line: t('Out in {time}', { time: clock(time) }), extra: [goRead(room[2], t('Read {place}', { place: named(room[2]) }))], tell: t('I got out of “{room}” in {time}.', { room: room[1], time: clock(time) }) });
}
