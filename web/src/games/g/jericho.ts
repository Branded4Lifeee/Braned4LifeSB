// The walls of Jericho (Joshua 6): march round the city on the beat, once a
// day for six days, faster each day; on the seventh the horns, the shout, and
// the wall falls down flat.
import { host, t } from '../host';
import { flyIn, goRead, h, pill, type Arena } from '../kit';
import { coin } from '../run/camp';
import { heavens, solid } from '../run/creatures';
import { earned } from '../run/purse';
import { bed, play, sfx } from '../sound';
import { ease, hinge, limb, mat, over, put, stage3, surface, THREE, turned } from '../three';

type O = THREE.Object3D;
/** 0 the left foot, 1 the horn, 2 the right foot; [at] in beats. */
interface Note {
  lane: number;
  at: number;
  o: O;
  hit?: 'yes' | 'no';
}
const GAP = 1.75;
/** One day's march: steps left and right, with horns between; harder each day. */
export function march(day: number, dice: () => number = Math.random): { lane: number; at: number }[] {
  const out: { lane: number; at: number }[] = [];
  const beats = day === 7 ? 40 : 14 + day * 2;
  let foot = 0;
  for (let b = 0; b < beats; b++) {
    if (day > 1 && b % 8 === 7) {
      out.push({ lane: 1, at: b });
      if (day > 4) out.push({ lane: 1, at: b + 0.5 });
      continue;
    }
    if (day < 3 && b % 4 === 3) continue;
    out.push({ lane: foot, at: b });
    // The same foot twice, now and then, so that one must look.
    if (dice() > 0.1 + day * 0.03) foot = 2 - foot;
    if (day > 2 && dice() < 0.08 + day * 0.035) {
      out.push({ lane: foot, at: b + 0.5 });
      foot = 2 - foot;
    }
  }
  return out;
}

export function jericho(a: Arena) {
  a.picture(null);
  const s = stage3(a, 0xf2c28a, 0.014, true);
  if (!s) return void a.scene(h('div', { class: 'ask' }, h('h2', {}, t('This device cannot show the 3D scene.')), pill(t('All games'), () => a.leave(), true)));
  const { scene, camera } = s;
  const sky = heavens(0xffcf96, 0x4f8cbc);
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.8);
  sun.position.set(9, 14, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -16, right: 14, top: 16, bottom: -14, near: 1, far: 46 });
  sun.shadow.bias = -0.002;
  scene.add(sky.mesh, sun, sun.target, new THREE.HemisphereLight(0xffe6c8, 0x8a6a44, 1.6));
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), surface('rock', '#c79a5e', 30));
  sand.receiveShadow = true;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 160).rotateX(-Math.PI / 2), surface('rock', '#b1834c', 1));
  (road.material.map as THREE.Texture).repeat.set(2, 50);
  road.position.y = 0.02;
  road.receiveShadow = true;
  scene.add(sand, road);

  // The wall runs by on the left while they march.
  const passing = new THREE.Group();
  const SEG = 18;
  const stone = surface('block', '#c9a26c', 1);
  (stone.map as THREE.Texture).repeat.set(3, 2);
  for (let i = -3; i < 6; i++) {
    const g = new THREE.Group();
    g.position.z = -i * SEG;
    const face = put(new THREE.BoxGeometry(3, 8.5, SEG), stone, -9.5, 4.25, 0);
    face.receiveShadow = true;
    const tower = put(new THREE.CylinderGeometry(2.4, 2.8, 11, 18), stone, -8.6, 5.5, SEG / 2);
    tower.receiveShadow = true;
    g.add(face, tower, solid(...Array.from({ length: 8 }, (_, k) => put(new THREE.BoxGeometry(0.8, 1, 1.2), mat(0xb98f5a), -8.4, 9, -SEG / 2 + 1.4 + k * 2.1)), ...[0, 1, 2, 3, 4, 5, 6].map((k) => put(new THREE.BoxGeometry(0.9, 1, 0.9), mat(0xb98f5a), -8.6 + Math.cos(k * 0.9) * 2.1, 11.4, SEG / 2 + Math.sin(k * 0.9) * 2.1))));
    // Those who watch from the top.
    for (let k = 0; k < 3; k++) g.add(solid(put(new THREE.CapsuleGeometry(0.3, 0.7, 4, 10), mat([0x7a2f2a, 0x35506a, 0x6b5a2a][k]), -8.9, 9.5, -5 + k * 5), put(new THREE.SphereGeometry(0.24, 12, 9), mat(0xa56b45), -8.9, 10.35, -5 + k * 5), limb(0.035, mat(0x4a2c16), [-8.6, 9, -4.7 + k * 5], [-8.6, 11.4, -4.7 + k * 5])));
    passing.add(g);
  }
  scene.add(passing);

  // Seven priests with horns, then the ark of the covenant on its poles.
  const people: { legs: O[]; g: THREE.Group; arm: O }[] = [];
  const person = (robe: number, trim: number, horn: boolean) => {
    const g = new THREE.Group();
    const legs = [-0.13, 0.13].map((x) => hinge(x, 0.75, 0, solid(limb(0.085, mat(0xa56b45), [0, 0, 0], [0, -0.6, 0]), put(new THREE.BoxGeometry(0.13, 0.09, 0.28), mat(0x5b3a22), 0, -0.7, -0.05))));
    const arm = hinge(0.27, 1.32, 0, solid(limb(0.07, mat(robe), [0, 0, 0], [0.02, -0.1, -0.3]), limb(0.055, mat(0xa56b45), [0.02, -0.1, -0.3], [-0.1, 0.1, -0.52]), ...(horn ? [0, 1, 2, 3, 4].map((i) => limb(0.03 + i * 0.013, mat(0xe8d6ae), [-0.16, 0.13 + i * i * 0.022, -0.3 - i * 0.13], [-0.16, 0.13 + (i + 1) ** 2 * 0.022, -0.43 - i * 0.13])) : [])));
    g.add(solid(turned([[0.36, 0.42], [0.27, 0.9], [0.27, 1.25], [0.12, 1.46]], mat(robe)), put(new THREE.CylinderGeometry(0.285, 0.285, 0.12, 16), mat(trim), 0, 0.95, 0), put(new THREE.SphereGeometry(0.2, 14, 11), mat(0xa56b45), 0, 1.62, 0), put(new THREE.SphereGeometry(0.215, 14, 9, 0, 6.3, 0, 1.6), mat(0xffffff), 0, 1.67, 0.01), limb(0.07, mat(robe), [-0.27, 1.3, 0], [-0.33, 0.85, -0.1])), arm, ...legs);
    people.push({ legs, g, arm });
    return g;
  };
  const line = new THREE.Group();
  line.position.z = 0.9;
  scene.add(line);
  for (let i = 0; i < 6; i++) {
    const p = person(0xf7f0e0, 0x2f63b0, true);
    p.position.set(i % 2 ? 0.8 : -0.8, 0, 1.2 + Math.floor(i / 2) * 1.35);
    line.add(p);
  }
  const chest = solid(put(new THREE.BoxGeometry(0.9, 0.6, 1.3), mat(0xe8ac34, { metalness: 0.6 })), put(new THREE.BoxGeometry(1, 0.1, 1.42), mat(0xffd36a), 0, 0.34, 0), ...[-1, 1].flatMap((d) => [limb(0.04, mat(0xd29a2a), [d * 0.52, -0.2, -1.6], [d * 0.52, -0.2, 1.6]), put(new THREE.SphereGeometry(0.13, 12, 9), mat(0xffd36a), 0, 0.53, d * 0.42), limb(0.09, mat(0xffd36a), [d * 0.1, 0.55, d * 0.42], [d * 0.34, 0.86, d * 0.05])]));
  chest.position.set(0, 1.6, 6.3);
  line.add(chest);
  for (const [x, z] of [[-0.52, 4.9], [0.52, 4.9], [-0.52, 7.7], [0.52, 7.7]]) {
    const p = person(0xe8dcc4, 0x9c2f26, false);
    p.position.set(x, 0, z);
    line.add(p);
  }

  // The city's front, brick by brick, for the seventh day.
  const [COLS, ROWS] = [26, 11];
  const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.94, 1.7), surface('rock', '#d0a66c', 1), COLS * ROWS);
  bricks.castShadow = bricks.receiveShadow = true;
  bricks.frustumCulled = false;
  const body = Array.from({ length: COLS * ROWS }, (_, i) => {
    const [c, r] = [i % COLS, Math.floor(i / COLS)];
    return { p: new THREE.Vector3((c - COLS / 2 + 0.5 + (r % 2) * 0.5) * 1.52, 0.47 + r * 0.95, -15), v: new THREE.Vector3(), q: new THREE.Euler(), w: new THREE.Vector3(), free: false, at: 0 };
  });
  const city = new THREE.Group();
  const behind = solid(...Array.from({ length: 22 }, (_, i) => put(new THREE.BoxGeometry(2 + (i % 3), 3 + ((i * 7) % 5), 2.5), mat([0xe0bd86, 0xcfa56c, 0xd9b27a][i % 3]), -17 + (i % 11) * 3.4, 2 + ((i * 7) % 5) / 2, -21 - Math.floor(i / 11) * 5)));
  city.add(bricks, behind);
  city.visible = false;
  scene.add(city);
  const dummy = new THREE.Object3D();
  const lay = (shiver: number) => {
    body.forEach((b, i) => {
      dummy.position.copy(b.p);
      if (!b.free) dummy.position.x += (Math.random() - 0.5) * shiver, (dummy.position.z += (Math.random() - 0.5) * shiver);
      dummy.rotation.copy(b.q);
      dummy.updateMatrix();
      bricks.setMatrixAt(i, dummy.matrix);
    });
    bricks.instanceMatrix.needsUpdate = true;
  };
  lay(0);

  // The three places to touch.
  const COLORS = [0x5fd0ff, 0xffc63a, 0xff8a5a];
  const HIT = -1.6;
  const pads = COLORS.map((color, i) => {
    const o = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.9, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    o.position.set((i - 1) * GAP, 0.06, HIT);
    scene.add(o);
    return o;
  });
  const sole = (color: number, left: boolean) => {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color });
    const heel = new THREE.Mesh(new THREE.CircleGeometry(0.2, 18).rotateX(-Math.PI / 2), m);
    heel.position.z = 0.3;
    const ball = new THREE.Mesh(new THREE.CircleGeometry(0.29, 20).rotateX(-Math.PI / 2), m);
    ball.position.z = -0.14;
    g.add(heel, ball, ...[0, 1, 2, 3].map((k) => {
      const toe = new THREE.Mesh(new THREE.CircleGeometry(0.085 - k * 0.008, 10).rotateX(-Math.PI / 2), m);
      toe.position.set((left ? 1 : -1) * (0.19 - k * 0.13), 0, -0.52 + k * 0.045);
      return toe;
    }));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.72, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x2a1408, transparent: true, opacity: 0.72 }));
    disc.position.y = -0.02;
    g.add(disc);
    g.scale.setScalar(1.18);
    return g;
  };
  const blast = () => new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.17, 10, 26).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: COLORS[1] }));

  const hud = h('div', { class: 'fuse' }, h('i'));
  const life = hud.firstElementChild as HTMLElement;
  const words = h('span', { class: 'barwords' });
  const say = h('p', { class: 'roomsay', 'aria-live': 'polite' });
  say.style.visibility = 'hidden';
  const judge = h('div', { class: 'judge', 'aria-hidden': 'true' });
  a.hud.replaceChildren(h('div', { class: 'barbox' }, words, hud));
  a.body.append(say, judge);
  let hush = 0;
  const tell = (text: string, seconds = 4) => {
    say.textContent = text;
    say.style.visibility = 'visible';
    hush = seconds;
    flyIn([say], 'translateY(-14px)');
  };

  let day = 1;
  let notes: Note[] = [];
  let beat = 0;
  let bpm = 100;
  let faith = 0.7;
  let live = false;
  let shouting = false;
  let shout = 0;
  let quake = 0;
  let points = 0;
  let [met, all] = [0, 0];
  let fallen = false;
  let blow = 0;
  const speed = () => 5.2 + day * 0.35;

  const dawn = (n: number) => {
    day = n;
    bpm = n === 7 ? 138 : 92 + n * 6;
    beat = -5;
    for (const x of notes) scene.remove(x.o);
    notes = march(n).map((x) => {
      const o = x.lane === 1 ? blast() : sole(COLORS[x.lane], x.lane === 0);
      scene.add(o);
      return { ...x, o };
    });
    live = true;
    passing.visible = n < 7;
    city.visible = n === 7;
    judge.replaceChildren(h('strong', {}, t('Day {n}', { n })));
    judge.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'none', offset: 0.25 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 1900, fill: 'both' });
    words.textContent = t('Day {n} of 7', { n });
    play(n === 7 ? 'shofar' : 'stone', 0.6);
    if (n === 1) tell(t('Touch left, middle or right as each step reaches its ring.'), 5);
    if (n === 2) tell(t('The horns: touch the middle.'), 3);
    if (n === 7) tell(t('“On the seventh day they rose early at the dawning of the day.”'), 4);
  };
  const mark = (text: string, color: string) => {
    judge.replaceChildren(h('strong', { style: `color:${color}` }, text));
    judge.animate([{ opacity: 1, transform: 'scale(1.25)' }, { opacity: 1, transform: 'none', offset: 0.4 }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 520, fill: 'both' });
  };
  const miss = () => {
    a.combo = 0;
    faith -= 0.075;
    mark(t('Out of step'), '#ff9a80');
    if (faith <= 0) lose();
  };
  const touch = (lane: number) => {
    if (shouting) {
      // Everybody, as loud as they can.
      shout += 0.052;
      quake = 0.05 + shout * 0.14;
      sfx.beat(true);
      host.buzz(20);
      a.fx.burst(innerWidth * Math.random(), innerHeight * 0.75, 8);
      return;
    }
    if (!live) return;
    pads[lane].scale.setScalar(1.35);
    if (lane === 1) blow = 1;
    const wide = Math.min(0.42, (0.17 * bpm) / 60);
    const n = notes.filter((x) => !x.hit && x.lane === lane && Math.abs(x.at - beat) < wide).sort((p, q) => Math.abs(p.at - beat) - Math.abs(q.at - beat))[0];
    if (!n) {
      if (notes.some((x) => !x.hit && Math.abs(x.at - beat) < 1.2)) miss(), sfx.bad();
      return;
    }
    n.hit = 'yes';
    scene.remove(n.o);
    met++;
    all++;
    a.combo++;
    const off = Math.abs(n.at - beat) / wide;
    const fine = off < 0.45;
    points += (fine ? 20 : 10) + Math.min(20, a.combo);
    faith = Math.min(1, faith + (fine ? 0.03 : 0.015));
    mark(fine ? t('As one!') : t('Good'), fine ? '#ffe08a' : '#cfe8d8');
    const p = s.spot(pads[lane]);
    a.fx.burst(p.x, p.y, fine ? 20 : 9, ['#5fd0ff', '#ffc63a', '#ff8a5a'][lane]);
    if (lane === 1) sfx.horn();
    else sfx.beat(true);
    host.buzz(12);
    if (day === 7) quake = Math.max(quake, 0.03);
  };
  const lose = () => {
    if (!live) return;
    live = false;
    sfx.bad();
    a.after(700, () => {
      const box = h('div', { class: 'overlay' }, h('div', { class: 'ask center' }, h('h2', {}, t('The line fell out of step')), h('div', { class: 'pills' }, pill(t('March again'), () => {
        box.remove();
        faith = 0.7;
        dawn(day);
      }, true), pill(t('All games'), () => a.leave()))));
      a.body.append(box);
      flyIn([box]);
    });
  };
  const seventh = () => {
    live = false;
    shouting = true;
    for (const p of pads) p.visible = false;
    play('shofar', 0.9);
    tell(t('“Shout, for the LORD has given you the city!” Tap as fast as you can!'), 9);
    judge.replaceChildren(h('strong', {}, t('SHOUT!')));
    judge.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }], { duration: 220, iterations: 60, direction: 'alternate', fill: 'both' }).id = 'shout';
  };
  const collapse = async () => {
    shouting = false;
    fallen = true;
    judge.getAnimations().forEach((x) => x.cancel());
    judge.replaceChildren();
    say.style.visibility = 'hidden';
    a.root.classList.add('film');
    play('shout', 1);
    play('rumble', 1);
    play('thunder', 0.8);
    host.buzz(900);
    quake = 0.4;
    body.forEach((b, i) => {
      const c = i % COLS;
      b.at = Math.abs(c - COLS / 2) * 0.075 + Math.random() * 0.2;
      b.v.set((Math.random() - 0.5) * 3, Math.random() * 2, 1.5 + Math.random() * 4);
      b.w.set(Math.random() * 5, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 5);
    });
    const from = camera.position.clone();
    const look = new THREE.Vector3(0, 3, -15);
    await over(a, 5, (k) => {
      camera.position.lerpVectors(from, new THREE.Vector3(9, 5.5, 5), ease(k));
      camera.lookAt(look);
    });
    if (a.gone) return;
    a.root.classList.remove('film');
    const share = met / Math.max(1, all);
    const coins = earned('game', 'jericho');
    a.picture(24);
    scene.visible = false;
    a.finish({ score: points, share: Math.min(1, share * 0.75 + faith * 0.25), line: t('The wall fell down flat'), tell: t('I brought down the walls of Jericho in step {n} times out of 100. Can you?', { n: Math.round(share * 100) }), extra: [coins > 0 && coin(`+${coins}`), h('blockquote', {}, t('“The people shouted with a great shout, and the wall fell down flat.”')), goRead('JOS 6:20')] });
  };
  const at = (e: PointerEvent) => {
    const r = s.canvas.getBoundingClientRect();
    touch(Math.max(0, Math.min(2, Math.floor(((e.clientX - r.left) / r.width) * 3))));
  };
  a.on(s.canvas, 'pointerdown', at);
  a.on(a.root, 'keydown', (e: KeyboardEvent) => {
    const lane = ({ ArrowLeft: 0, a: 0, ArrowDown: 1, ArrowUp: 1, s: 1, ' ': 1, ArrowRight: 2, d: 2 } as Record<string, number>)[e.key];
    if (lane === undefined || e.repeat || (e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    touch(lane);
  });

  a.loop((dt, now) => {
    sky.u.time.value = now / 1000;
    if (hush > 0 && (hush -= dt) <= 0) say.style.visibility = 'hidden';
    const step = (dt * bpm) / 60;
    if (live) {
      const was = Math.floor(beat);
      beat += step;
      if (Math.floor(beat) !== was) {
        sfx.beat(Math.floor(beat) % 4 === 0);
        if (!host.calm) camera.position.y -= 0.03;
      }
      for (const n of notes) {
        if (n.hit) continue;
        if (n.at < beat - 0.45) {
          n.hit = 'no';
          all++;
          scene.remove(n.o);
          miss();
        }
      }
      const end = Math.max(...notes.map((n) => n.at));
      if (live && beat > end + 1.6) {
        if (day < 7) {
          points += 50;
          sfx.win();
          dawn(day + 1);
        } else seventh();
      }
    }
    for (const n of notes) if (!n.hit) n.o.position.set((n.lane - 1) * GAP, 0.07 + (n.lane === 1 ? 0.35 : 0), HIT - (n.at - beat) * speed());
    life.style.transform = `scaleX(${shouting ? shout : Math.max(0, faith)})`;
    for (const p of pads) p.scale.setScalar(p.scale.x + (1 - p.scale.x) * Math.min(1, dt * 10));
    // They walk in time, and stand on the last day once the shout goes up.
    const going = live && beat > -4;
    const w = beat * Math.PI;
    people.forEach((p, i) => {
      p.legs.forEach((l, k) => (l.rotation.x = going ? Math.sin(w + k * Math.PI) * 0.55 : 0));
      p.g.position.y = going ? Math.abs(Math.cos(w)) * 0.05 : shouting || fallen ? Math.abs(Math.sin(now / 110 + i)) * 0.22 : 0;
      p.arm.rotation.x = blow * 0.5 + (shouting ? 0.6 : 0);
    });
    blow *= 1 - Math.min(1, dt * 4);
    chest.position.y = 1.6 + (going ? Math.abs(Math.cos(w)) * 0.04 : 0);
    if (live) {
      const go = (step * speed()) / 1;
      if (day < 7) passing.position.z = (passing.position.z + go) % SEG;
      (road.material.map as THREE.Texture).offset.y += go / 3.2;
      (sand.material.map as THREE.Texture).offset.y += (go / 160) * 30;
    }
    if (shouting) {
      shout = Math.max(0, shout - dt * 0.075);
      if (shout >= 1) void collapse();
    }
    if (day === 7 && !fallen && quake > 0.01) lay(quake * 0.5);
    if (fallen) {
      for (const b of body) {
        if (!b.free) {
          b.at -= dt;
          if (b.at > 0) continue;
          b.free = true;
        }
        if (b.p.y <= 0.45 && b.v.y <= 0) continue;
        b.v.y -= 11 * dt;
        b.p.addScaledVector(b.v, dt);
        b.q.set(b.q.x + b.w.x * dt, b.q.y + b.w.y * dt, b.q.z + b.w.z * dt);
        if (b.p.y < 0.45) (b.p.y = 0.45), (b.v.y *= -0.22), b.v.y < 0.7 && (b.v.y = 0);
      }
      lay(0);
      if (Math.random() < dt * 30) dusty(new THREE.Vector3((Math.random() - 0.5) * 34, 0.6 + Math.random() * 3, -13));
    }
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.life -= dt * 0.55;
      d.o.position.y += dt * 1.1;
      d.o.scale.setScalar(1.2 + (1 - d.life) * 3);
      d.o.material.opacity = Math.max(0, d.life * 0.5);
      if (d.life <= 0) scene.remove(d.o), d.o.material.dispose(), dust.splice(i, 1);
    }
    if (!fallen) {
      const tall = camera.aspect < 1;
      const wantY = tall ? 4.7 : 3.9;
      camera.position.set((Math.random() - 0.5) * quake, camera.position.y + (wantY - camera.position.y) * Math.min(1, dt * 6), tall ? 5.4 : 4.6);
      camera.lookAt((Math.random() - 0.5) * quake, shouting ? 3 : 0.7, -7);
    }
    quake *= 1 - Math.min(1, dt * 2.4);
  });
  const dust: { o: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; life: number }[] = [];
  const grain = new THREE.SphereGeometry(0.9, 9, 7);
  const dusty = (p: THREE.Vector3) => {
    const o = new THREE.Mesh(grain, new THREE.MeshBasicMaterial({ color: 0xe6c591, transparent: true, opacity: 0.5 }));
    o.position.copy(p);
    scene.add(o);
    dust.push({ o, life: 1 });
  };
  bed(null);
  dawn(1);
}
