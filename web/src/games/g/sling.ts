// David's sling (1 Samuel 17): you stand in the valley. Hold to whirl the
// sling, drag to aim, let go to throw. First the lion and the bear he told
// Saul about, then Goliath, who throws back.
import { host, msg, t } from '../host';
import { flyIn, goRead, h, pill, wait, type Arena } from '../kit';
import { bed, play, sfx } from '../sound';
import { over, stage3, surface, THREE } from '../three';

type O = THREE.Object3D;
type P3 = [number, number, number];
const mat = (color: number, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...more });
function put(g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
}
function limb(r: number, m: THREE.Material, from: P3, to: P3) {
  const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
  const o = put(new THREE.CapsuleGeometry(r, a.distanceTo(b), 4, 10), m);
  o.position.copy(a).add(b).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
  return o;
}
const turned = (points: [number, number][], m: THREE.Material) => put(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 22), m);
/** A part that swings from its top. */
function hinge(x: number, y: number, z: number, ...kids: O[]) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(...kids);
  return g;
}

interface Beast {
  o: THREE.Group;
  legs: O[];
  head: O;
}
function beast(kind: 'lion' | 'bear'): Beast {
  const bear = kind === 'bear';
  const fur = mat(bear ? 0x4a2f1e : 0xb98646);
  const dark = mat(bear ? 0x2c1a10 : 0x5e3315);
  const o = new THREE.Group();
  const thick = bear ? 0.56 : 0.38;
  const trunk = put(new THREE.CapsuleGeometry(thick, bear ? 1.05 : 1.2, 8, 18), fur, 0, bear ? 1.02 : 0.95, -0.55);
  trunk.rotation.x = Math.PI / 2;
  const shoulders = put(new THREE.SphereGeometry(thick * 1.12, 18, 14), bear ? fur : dark, 0, bear ? 1.12 : 1.03, 0.1);
  const head = new THREE.Group();
  head.position.set(0, bear ? 1.2 : 1.26, 0.62);
  if (!bear) {
    const mane = put(new THREE.IcosahedronGeometry(0.52, 2), dark, 0, 0.02, -0.14);
    const p = mane.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const k = 0.88 + Math.random() * 0.26;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k * 0.7);
    }
    mane.geometry.computeVertexNormals();
    head.add(mane);
  }
  head.add(put(new THREE.SphereGeometry(bear ? 0.36 : 0.3, 18, 14), fur, 0, 0, 0.08));
  const muzzle = put(new THREE.SphereGeometry(0.18, 14, 10), mat(bear ? 0x8a6444 : 0xd8b27c), 0, -0.1, 0.36);
  muzzle.scale.z = 1.25;
  const jaw = put(new THREE.SphereGeometry(0.13, 12, 8), mat(0x4a0f0a), 0, -0.21, 0.34);
  head.add(muzzle, jaw, put(new THREE.SphereGeometry(0.06, 8, 6), mat(0x100806), 0, -0.03, 0.58));
  for (const d of [-1, 1]) {
    head.add(put(new THREE.SphereGeometry(0.042, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd257 }), d * 0.13, 0.1, 0.33));
    head.add(put(new THREE.SphereGeometry(0.1, 10, 8), fur, d * 0.24, 0.28, 0.02));
    head.add(put(new THREE.ConeGeometry(0.022, 0.1, 5).rotateX(Math.PI), mat(0xfff6e0), d * 0.07, -0.19, 0.47));
  }
  const legs = [[-1, 0.12], [1, 0.12], [-1, -1.15], [1, -1.15]].map(([d, z]) => hinge(d * thick * 0.62, 0.85, z, put(new THREE.CapsuleGeometry(bear ? 0.17 : 0.115, 0.56, 4, 10), fur, 0, -0.38, 0), put(new THREE.SphereGeometry(bear ? 0.19 : 0.14, 10, 8), fur, 0, -0.75, 0.06)));
  o.add(trunk, shoulders, head, ...legs);
  if (!bear) o.add(limb(0.04, fur, [0, 1.05, -1.5], [0.12, 0.6, -2]), put(new THREE.SphereGeometry(0.09, 8, 6), dark, 0.12, 0.56, -2.02));
  return { o, legs, head };
}
function lamb() {
  const wool = mat(0xf1e6d2);
  const face = mat(0x3a2a20);
  const g = new THREE.Group();
  for (let i = 0; i < 16; i++) g.add(put(new THREE.SphereGeometry(0.13 + Math.random() * 0.05, 8, 6), wool, (Math.random() - 0.5) * 0.3, 0.46 + (Math.random() - 0.5) * 0.24, (Math.random() - 0.5) * 0.52));
  const head = put(new THREE.SphereGeometry(0.12, 10, 8), face, 0, 0.64, 0.38);
  head.scale.z = 1.4;
  g.add(head);
  for (const x of [-0.11, 0.11]) for (const z of [-0.17, 0.17]) g.add(put(new THREE.CylinderGeometry(0.028, 0.022, 0.34, 6), face, x, 0.17, z));
  return g;
}
/** Six cubits and a span: near three meters. */
function giant() {
  const bronze = mat(0xc08436, { metalness: 0.75, roughness: 0.34 });
  const skin = mat(0xa56b45);
  const cloth = mat(0x5a1a14);
  const leather = mat(0x3a2114);
  const o = new THREE.Group();
  const coat = turned([[0.6, 1.2], [0.56, 1.5], [0.5, 1.75], [0.62, 2.2], [0.64, 2.45], [0.42, 2.68], [0.17, 2.76]], bronze);
  coat.scale.z = 0.72;
  // Rows of scales on the coat.
  const scale = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 7, 5), mat(0xe0a24a, { metalness: 0.8, roughness: 0.28 }), 200);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 200; i++) {
    const row = Math.floor(i / 25);
    const w = ((i % 25) + (row % 2) / 2) * (6.283 / 25);
    const r = [0.6, 0.57, 0.54, 0.52, 0.55, 0.6, 0.63, 0.64][row];
    m4.makeScale(1, 1.25, 0.6).setPosition(Math.sin(w) * r, 1.26 + row * 0.16, Math.cos(w) * r * 0.73);
    scale.setMatrixAt(i, m4);
  }
  const skirt = turned([[0.68, 0.86], [0.6, 1.24]], cloth);
  skirt.scale.z = 0.75;
  (skirt.material as THREE.Material).side = THREE.DoubleSide;
  const head = new THREE.Group();
  head.position.set(0, 3, 0);
  const helmet = put(new THREE.SphereGeometry(0.285, 22, 14, 0, 6.3, 0, 1.25), bronze, 0, 0.09, -0.03);
  const crest = put(new THREE.TorusGeometry(0.33, 0.055, 8, 18, 2.6).rotateY(Math.PI / 2), mat(0x9c1f16), 0, 0.07, -0.06);
  crest.rotation.x = -0.35;
  const beard = put(new THREE.SphereGeometry(0.19, 14, 10), mat(0x1b100a), 0, -0.17, 0.09);
  beard.scale.set(1, 1.25, 0.8);
  // The one place without bronze.
  const brow = put(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshStandardMaterial({ color: 0xd08a5a, emissive: 0xff5a20, emissiveIntensity: 0.5 }), 0, 0.1, 0.2);
  brow.scale.set(1.35, 0.72, 0.5);
  head.add(put(new THREE.SphereGeometry(0.25, 20, 16), skin), helmet, crest, beard, brow, put(new THREE.ConeGeometry(0.05, 0.14, 6), skin, 0, -0.01, 0.26));
  for (const d of [-1, 1]) head.add(put(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0d0 }), d * 0.09, 0.03, 0.225), limb(0.045, bronze, [d * 0.23, 0.05, 0.06], [d * 0.2, -0.17, 0.12]));
  const legs = [-1, 1].map((d) => hinge(d * 0.26, 1.1, 0, limb(0.16, skin, [0, 0, 0], [0, -0.5, 0]), limb(0.14, bronze, [0, -0.58, 0.02], [0, -0.95, 0.02]), put(new THREE.BoxGeometry(0.22, 0.12, 0.42), leather, 0, -1.04, 0.09)));
  const right = hinge(-0.72, 2.45, 0, put(new THREE.SphereGeometry(0.2, 14, 10), bronze), limb(0.13, skin, [0, 0, 0], [-0.08, -0.55, 0.05]), limb(0.11, skin, [-0.08, -0.55, 0.05], [-0.02, -0.72, 0.5]));
  // "The shaft of his spear was like a weaver's beam."
  const spear = new THREE.Group();
  spear.add(put(new THREE.CylinderGeometry(0.045, 0.045, 3.3, 10), mat(0x6b4526)), put(new THREE.ConeGeometry(0.12, 0.5, 4), mat(0xb9b4aa, { metalness: 0.9, roughness: 0.25 }), 0, 1.88, 0));
  spear.position.set(-0.02, -0.72, 0.52);
  right.add(spear);
  const left = hinge(0.72, 2.45, 0, put(new THREE.SphereGeometry(0.2, 14, 10), bronze), limb(0.13, skin, [0, 0, 0], [0.1, -0.5, 0.05]), limb(0.11, skin, [0.1, -0.5, 0.05], [-0.05, -0.5, 0.5]));
  const shield = new THREE.Group();
  const face = put(new THREE.SphereGeometry(0.95, 30, 12, 0, 6.3, 0, 0.72).rotateX(Math.PI / 2), mat(0x7c1e14, { roughness: 0.6, side: THREE.DoubleSide }), 0, 0, -0.72);
  shield.add(face, put(new THREE.TorusGeometry(0.62, 0.045, 10, 36), bronze), put(new THREE.SphereGeometry(0.15, 16, 10), bronze, 0, 0, 0.23));
  shield.position.set(-0.12, -0.5, 0.62);
  left.add(shield);
  o.add(coat, scale, skirt, head, ...legs, right, left);
  return { o, head, brow, legs, right, left, shield, spear };
}

const HEARTS = 3;
export function sling(a: Arena) {
  a.picture(null);
  const s = stage3(a, 0xd98f56, 0.0125, true);
  if (!s) return void a.scene(h('div', { class: 'ask' }, h('h2', {}, t('This device cannot show the 3D scene.')), pill(t('All games'), () => a.leave(), true)));
  const { scene, camera, canvas } = s;

  // The valley of Elah late in the day, an army on each hill.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 p;
      float n(vec2 v){ return sin(v.x) * sin(v.y * 1.3 + v.x * 0.4); }
      void main(){
        vec3 c = mix(vec3(1.0, 0.68, 0.36), vec3(0.80, 0.36, 0.24), smoothstep(0.0, 0.2, p.y));
        c = mix(c, vec3(0.16, 0.13, 0.30), smoothstep(0.16, 0.75, p.y));
        float d = distance(p, normalize(vec3(-0.32, 0.17, -1.0)));
        c += vec3(1.0, 0.75, 0.4) * (smoothstep(0.075, 0.06, d) + 0.5 * exp(-d * 4.5));
        vec2 u = p.xz / max(p.y + 0.12, 0.05);
        float f = n(u * 2.1) + 0.5 * n(u * 5.3 + 2.0) + 0.25 * n(u * 11.0);
        c = mix(c, vec3(1.0, 0.74, 0.52), smoothstep(0.35, 1.2, f) * smoothstep(0.03, 0.2, p.y) * 0.55);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  scene.add(sky);
  const rise = (x: number, z: number) => Math.max(0, Math.abs(x) - 11) ** 1.35 * 0.2 + Math.sin(x * 0.7) * Math.cos(z * 0.5) * 0.1 * Math.min(1, Math.abs(x) / 5) + Math.max(0, -z - 42) * 0.13;
  const land = new THREE.PlaneGeometry(150, 130, 90, 80);
  land.rotateX(-Math.PI / 2);
  const lp = land.getAttribute('position');
  for (let i = 0; i < lp.count; i++) lp.setY(i, rise(lp.getX(i), lp.getZ(i) - 40));
  land.computeVertexNormals();
  const earth = surface('rock', '#9a7a48', 26);
  const field = new THREE.Mesh(land, earth);
  field.position.z = -40;
  field.receiveShadow = true;
  scene.add(field);
  const scatter = (n: number, g: THREE.BufferGeometry, m: THREE.Material, size: () => number, lift: number) => {
    const all = new THREE.InstancedMesh(g, m, n);
    const d = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const [x, z] = [(Math.random() - 0.5) * 60, 3 - Math.random() * 62];
      const k = size();
      d.position.set(x, rise(x, z) + lift * k, z);
      d.rotation.set(0, Math.random() * 6.3, (Math.random() - 0.5) * 0.4);
      d.scale.setScalar(k);
      d.updateMatrix();
      all.setMatrixAt(i, d.matrix);
    }
    scene.add(all);
  };
  const blade = new THREE.ConeGeometry(0.06, 0.5, 3);
  scatter(1500, blade, mat(0xb8974c), () => 0.5 + Math.random() * 0.8, 0.2);
  scatter(700, blade, mat(0x6f7a3a), () => 0.4 + Math.random() * 0.7, 0.2);
  scatter(90, new THREE.DodecahedronGeometry(0.3), mat(0x8d7a62), () => 0.3 + Math.random() ** 3 * 2.4, 0.1);
  const tent = new THREE.ConeGeometry(1.5, 2, 4);
  const man = new THREE.CapsuleGeometry(0.22, 1, 3, 6);
  for (const side of [-1, 1]) {
    const crowd = new THREE.InstancedMesh(man, mat(side < 0 ? 0x4a3a30 : 0x552a1e), 90);
    const d = new THREE.Object3D();
    for (let i = 0; i < 90; i++) {
      const [x, z] = [side * (16 + Math.random() * 12), -8 - Math.random() * 40];
      d.position.set(x, rise(x, z) + 0.7, z);
      d.updateMatrix();
      crowd.setMatrixAt(i, d.matrix);
    }
    scene.add(crowd);
    for (let i = 0; i < 9; i++) {
      const [x, z] = [side * (25 + Math.random() * 10), -10 - i * 5];
      const o = put(tent, mat([0xcdb48a, 0xa8794c, 0x8c4630][i % 3]), x, rise(x, z) + 0.8, z);
      o.rotation.y = Math.random();
      scene.add(o);
    }
    for (let i = 0; i < 7; i++) {
      const x = side * 17;
      const z = -10 - i * 6;
      const flag = put(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: side < 0 ? 0x2f5a9a : 0xa82a1c, side: THREE.DoubleSide }), x + 0.45, rise(x, z) + 3.1, z);
      scene.add(flag, put(new THREE.CylinderGeometry(0.03, 0.03, 3.4, 5), mat(0x3a2a1c), x, rise(x, z) + 1.7, z));
      a.loop((_, now) => (flag.rotation.y = Math.sin(now / 300 + i) * 0.3));
    }
  }
  const sun = new THREE.DirectionalLight(0xffc48a, 3.2);
  sun.position.set(-12, 15, -14);
  sun.target.position.set(0, 0, -14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 24, bottom: -20, near: 1, far: 60 });
  sun.shadow.bias = -0.002;
  // Light from behind David, so that what comes at him has a face.
  const front = new THREE.DirectionalLight(0xffd9b0, 1.5);
  front.position.set(5, 7, 14);
  scene.add(sun, sun.target, front, new THREE.HemisphereLight(0xffc9a0, 0x6a4a2c, 1.25));

  // David's hand and the sling, whirled overhead at the edge of sight.
  const arm = new THREE.Group();
  const skin = mat(0xb07a52);
  arm.add(limb(0.055, skin, [0.12, -0.5, 0], [0, 0, 0]), put(new THREE.BoxGeometry(0.1, 0.11, 0.09), skin), ...[0, 1, 2, 3].map((i) => limb(0.017, skin, [-0.045, 0.045 - i * 0.03, 0.05], [0.03, 0.045 - i * 0.03, 0.062])));
  const cords = new THREE.Group();
  cords.add(put(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 5).rotateZ(Math.PI / 2), mat(0xd8c39a), 0.31, 0, 0.02), put(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 5).rotateZ(Math.PI / 2), mat(0xd8c39a), 0.31, 0, -0.02));
  const pouch = put(new THREE.SphereGeometry(0.075, 10, 8), mat(0x5e3a20), 0.64, 0, 0);
  const loaded = put(new THREE.SphereGeometry(0.055, 10, 8), mat(0xbab2a4), 0.64, 0.04, 0);
  cords.add(pouch, loaded);
  arm.add(cords);
  arm.scale.setScalar(0.62);
  arm.position.set(0.3, -0.42, -0.95);
  camera.add(arm);
  scene.add(camera);

  // What the player sees over the scene.
  const hearts = h('span', { class: 'hearts', role: 'img' });
  const stones = h('span', { class: 'stones', role: 'img' });
  const life = h('i');
  const lifebar = h('div', { class: 'fuse foe' }, life);
  const say = h('p', { class: 'roomsay', 'aria-live': 'polite' });
  const aim = h('div', { class: 'aim' }, h('i'), h('b'));
  const red = h('div', { class: 'hurt' });
  a.hud.replaceChildren(hearts, lifebar, stones);
  a.body.append(red, say, aim);
  let health = HEARTS;
  let left = Infinity;
  const show = () => {
    hearts.replaceChildren(...Array.from({ length: HEARTS }, (_, i) => h('i', { class: i < health ? 'on' : '' })));
    hearts.setAttribute('aria-label', `${health} / ${HEARTS}`);
    stones.replaceChildren(...(left === Infinity ? [] : Array.from({ length: left }, () => h('i'))));
    stones.setAttribute('aria-label', left === Infinity ? '' : String(left));
  };
  const foe = (k: number) => (life.style.transform = `scaleX(${Math.max(0, k)})`);
  const tell = (text: string) => ((say.textContent = text), flyIn([say], 'translateY(-14px)'));
  show();
  lifebar.style.visibility = 'hidden';

  // The body: stepping aside, the aim, the whirl.
  let [x, goal] = [0, 0];
  let [yaw, pitch] = [0, 0.02];
  let whirl = 0;
  let angle = 0;
  let quake = 0;
  let live = false;
  let slow = 1;
  let held: { x: number; y: number; at: number; far: number } | null = null;
  let ready = 0;
  const step = (d: number) => {
    goal = Math.max(-3, Math.min(3, goal + d * 1.5));
    sfx.whoosh();
  };
  a.on(canvas, 'pointerdown', (e: PointerEvent) => {
    if (held) return;
    held = { x: e.clientX, y: e.clientY, at: performance.now(), far: 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  a.on(canvas, 'pointermove', (e: PointerEvent) => {
    if (!held) return;
    const [dx, dy] = [e.clientX - held.x, e.clientY - held.y];
    yaw = Math.max(-0.75, Math.min(0.75, yaw - dx * 0.0026));
    pitch = Math.max(-0.25, Math.min(0.5, pitch - dy * 0.0026));
    held = { ...held, x: e.clientX, y: e.clientY, far: held.far + Math.hypot(dx, dy) };
  });
  const letGo = () => {
    if (!held) return;
    const quick = performance.now() - held.at < 200 && held.far < 12;
    const r = canvas.getBoundingClientRect();
    const where = (held.x - r.left) / r.width;
    held = null;
    if (quick) {
      // A tap at the side is a step that way.
      whirl = 0;
      if (where < 0.36) step(-1);
      else if (where > 0.64) step(1);
    } else if (live && whirl > 0.25 && left > 0) hurl();
    else whirl = 0;
  };
  a.on(canvas, 'pointerup', letGo);
  a.on(canvas, 'pointercancel', () => ((held = null), (whirl = 0)));
  a.on(a.root, 'keydown', (e: KeyboardEvent) => {
    if (e.key === 'a') step(-1);
    if (e.key === 'd') step(1);
    if (e.key === 'ArrowLeft') yaw += 0.04;
    if (e.key === 'ArrowRight') yaw -= 0.04;
    if (e.key === 'ArrowUp') pitch += 0.03;
    if (e.key === 'ArrowDown') pitch -= 0.03;
    if (e.key === ' ' && !held) (held = { x: 0, y: 0, at: performance.now() - 300, far: 99 }), e.preventDefault();
  });
  a.on(a.root, 'keyup', (e: KeyboardEvent) => e.key === ' ' && letGo());

  interface Stone {
    o: O;
    v: THREE.Vector3;
    from: THREE.Vector3;
    age: number;
    done?: boolean;
  }
  let flying: Stone[] = [];
  const pebble = new THREE.SphereGeometry(0.075, 10, 8);
  const grey = mat(0xd6cdbd);
  const speed = () => 24 + 16 * whirl;
  const way = () => new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const hand = () => new THREE.Vector3(x + 0.12, 1.72, -0.4);
  /** How near the pouch is to the front of its circle: 1 is straight. */
  const true1 = () => (Math.cos(angle) + 1) / 2;
  const hurl = () => {
    const straight = true1();
    const o = put(pebble, grey);
    o.position.copy(hand());
    const v = way();
    if (straight < 0.5) v.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(angle) * (0.5 - straight) * 0.11);
    v.multiplyScalar(speed());
    scene.add(o);
    flying.push({ o, v, from: o.position.clone(), age: 0 });
    if (left !== Infinity) left--, show();
    sfx.whoosh();
    sfx.strike();
    host.buzz(35);
    if (straight > 0.82) a.float(t('Straight!'), canvas.getBoundingClientRect().left + canvas.clientWidth / 2, canvas.getBoundingClientRect().top + canvas.clientHeight * 0.62);
    whirl = 0;
    ready = 0.45;
  };
  // The curve the stone would take.
  const dots = Array.from({ length: 12 }, () => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, fog: false }));
    d.visible = false;
    scene.add(d);
    return d;
  });
  const dust: { o: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  const puff = (at: THREE.Vector3, n: number, color = 0xc9a26a, size = 0.16) => {
    for (let i = 0; i < n; i++) {
      const o = new THREE.Mesh(new THREE.SphereGeometry(size * (0.5 + Math.random()), 7, 5), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7 }));
      o.position.copy(at);
      scene.add(o);
      dust.push({ o, v: new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2.6, (Math.random() - 0.5) * 3), life: 1 });
    }
  };
  const near = (p: THREE.Vector3, o: O, r: number) => o.getWorldPosition(new THREE.Vector3()).distanceTo(p) < r;
  /** Told of every step of a stone; true when it struck. */
  let struck: (p: THREE.Vector3, stone: Stone) => boolean = () => false;
  let act: (dt: number, now: number) => void = () => {};

  a.loop((real, now) => {
    const dt = real * slow;
    x += (goal - x) * Math.min(1, real * 9);
    ready = Math.max(0, ready - dt);
    const on = !!held && performance.now() - held.at > 160 && live && left > 0 && !ready;
    if (on) {
      const was = angle;
      whirl = Math.min(1, whirl + dt * 1.1);
      angle += dt * (6 + whirl * 3.5);
      if (Math.floor(was / 6.283) !== Math.floor(angle / 6.283)) sfx.whoosh(), host.buzz(6);
    }
    // The sling hangs at rest and flies round overhead when whirled.
    arm.position.y += ((on ? 0.36 : -0.42) - arm.position.y) * Math.min(1, real * 10);
    cords.rotation.set(0, on ? angle + Math.PI / 2 : 0, on ? 0.12 : -1.45);
    loaded.visible = !ready && left > 0;
    aim.classList.toggle('on', on);
    if (on) {
      aim.style.setProperty('--w', String(whirl));
      aim.style.setProperty('--a', `${angle}rad`);
      aim.classList.toggle('good', true1() > 0.82);
    }
    const v0 = way().multiplyScalar(speed());
    dots.forEach((d, i) => {
      const k = 0.09 + i * 0.07;
      d.visible = on;
      d.position.copy(hand()).addScaledVector(v0, k);
      d.position.y -= 4.9 * k * k;
      (d.material as THREE.MeshBasicMaterial).opacity = whirl * (1 - i / 13) * 0.9;
    });
    flying = flying.filter((f) => {
      f.age += dt;
      const parts = 4;
      for (let i = 0; i < parts && !f.done; i++) {
        f.v.y -= (9.8 * dt) / parts;
        f.o.position.addScaledVector(f.v, dt / parts);
        if (struck(f.o.position, f)) f.done = true;
        else if (f.o.position.y < rise(f.o.position.x, f.o.position.z)) puff(f.o.position, 6), sfx.stone(), (f.done = true);
      }
      if (f.done || f.age > 4) return scene.remove(f.o), false;
      return true;
    });
    for (let i = dust.length - 1; i >= 0; i--) {
      const d = dust[i];
      d.life -= dt * 1.5;
      d.o.position.addScaledVector(d.v, dt);
      d.o.scale.setScalar(2 - d.life);
      (d.o.material as THREE.MeshBasicMaterial).opacity = Math.max(0, d.life * 0.6);
      if (d.life <= 0) scene.remove(d.o), dust.splice(i, 1);
    }
    act(dt, now);
    quake *= 0.9;
    if (slow === 1) {
      camera.position.set(x, 1.65 + (host.calm ? 0 : Math.sin(now / 900) * 0.015), 0);
      camera.rotation.set(pitch + (Math.random() - 0.5) * quake, yaw + (Math.random() - 0.5) * quake, (goal - x) * -0.035, 'YXZ');
    }
  });

  const hurt = () => {
    health--;
    show();
    sfx.bad();
    quake = host.calm ? 0 : 0.12;
    host.buzz(160);
    red.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 700 });
    return health <= 0;
  };
  const scoreAt = (o: O, points: number) => {
    const p = s.spot(o);
    a.good(p, points);
  };

  /** One beast, from far off to the lamb or to you. */
  const hunt = (kind: 'lion' | 'bear', side: number, fast: number, prey: O | null) => new Promise<boolean>((done) => {
    const b = beast(kind);
    b.o.position.set(side * 7, 0, -36);
    scene.add(b.o);
    const all = kind === 'bear' ? 3 : 1;
    let need = all;
    let stun = 0;
    let end = false;
    foe(1);
    lifebar.style.visibility = all > 1 ? '' : 'hidden';
    play('rumble', 0.45);
    const centre = new THREE.Object3D();
    centre.position.set(0, 1, -0.3);
    b.o.add(centre);
    act = (dt, now) => {
      if (end) return;
      const to = prey ? prey.position : new THREE.Vector3(x, 0, 0);
      const flat = new THREE.Vector3(to.x - b.o.position.x, 0, to.z - b.o.position.z);
      const far = flat.length();
      stun = Math.max(0, stun - dt);
      if (!stun) {
        // It weaves until it is close.
        const weave = far > 9 ? Math.sin(now / 520 + side) * 0.75 : 0;
        const dir = flat.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), weave);
        b.o.position.addScaledVector(dir, dt * fast * (far < 9 ? 1.35 : 1));
        b.o.rotation.y = Math.atan2(dir.x, dir.z);
        b.legs.forEach((l, i) => (l.rotation.x = Math.sin(now / (520 / fast) + (i % 3 ? Math.PI : 0) + i * 0.3) * 0.75));
        b.o.position.y = Math.abs(Math.sin(now / (520 / fast))) * 0.13;
        b.head.rotation.x = Math.sin(now / 200) * 0.08;
      } else b.o.rotation.z = Math.sin(stun * 26) * 0.07;
      if (far < 1.9) {
        end = true;
        struck = () => false;
        play('rumble', 0.8);
        const dead = hurt();
        void over(a, 0.7, (k) => (b.o.position.y = k * 0.6)).then(() => (scene.remove(b.o), done(!dead)));
      }
    };
    struck = (p) => {
      if (end || (!near(p, centre, kind === 'bear' ? 1.15 : 0.95) && !near(p, b.head, 0.6))) return false;
      const face = near(p, b.head, 0.62);
      need -= face && need > 1 ? 2 : 1;
      foe(need / all);
      puff(p, 14, 0xffd9a0, 0.09);
      sfx.stone();
      host.buzz(50);
      scoreAt(b.head, face ? 30 : 20);
      stun = 0.8;
      if (need <= 0) {
        end = true;
        struck = () => false;
        void over(a, 0.6, (k) => {
          b.o.rotation.z = 1.5 * k;
          b.o.position.y = 0.3 * k;
        }).then(async () => {
          puff(b.o.position, 18);
          await wait(500);
          scene.remove(b.o);
          done(true);
        });
      }
      return true;
    };
  });

  const goliath = () => new Promise<'won' | 'lost' | 'stones'>((done) => {
    const g = giant();
    g.o.position.set(0, 0, -34);
    scene.add(g.o);
    foe(1);
    left = 5;
    show();
    let end = false;
    let t0 = 5;
    let guard = 1;
    const spears: { o: O; ring: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; k: number }[] = [];
    const finish = (how: 'won' | 'lost' | 'stones') => {
      for (const p of spears) scene.remove(p.o, p.ring);
      struck = () => false;
      if (how !== 'won') scene.remove(g.o);
      done(how);
    };
    act = (dt, now) => {
      if (end) return;
      const z = g.o.position.z;
      if (z < -13) g.o.position.z += dt * 1.5;
      g.o.position.x = Math.sin(now / 2600) * 2.2;
      const stride = now / 420;
      g.legs.forEach((l, i) => (l.rotation.x = Math.sin(stride + i * Math.PI) * 0.36));
      g.o.position.y = Math.abs(Math.sin(stride)) * 0.05;
      g.o.rotation.y = Math.atan2(x - g.o.position.x, -g.o.position.z);
      if (Math.floor(stride / Math.PI) !== Math.floor((stride - (dt * 1000) / 420) / Math.PI)) sfx.stone(), (quake = Math.max(quake, host.calm ? 0 : 0.006));
      // He covers his face, and has to look past the shield to throw.
      t0 -= dt;
      const opening = t0 < 1.7;
      guard += ((opening ? 0 : 1) - guard) * Math.min(1, dt * 5);
      g.left.rotation.x = -1.05 * guard;
      g.left.rotation.z = -0.5 * guard;
      g.right.rotation.x = t0 < 1.7 ? -2.5 * Math.min(1, (1.7 - t0) / 1.1) : -0.25;
      (g.brow.material as THREE.MeshStandardMaterial).emissiveIntensity = opening ? 1.5 + Math.sin(now / 80) : 0.3;
      if (t0 <= 0) {
        t0 = Math.max(2.9, 3.8 + z / 60);
        g.right.rotation.x = 0.6;
        sfx.whoosh();
        const o = g.spear.clone();
        const from = g.spear.getWorldPosition(new THREE.Vector3());
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a1c, transparent: true, opacity: 0.85, side: THREE.DoubleSide, fog: false }));
        ring.position.set(goal, 0.06, -1.7);
        scene.add(o, ring);
        spears.push({ o, ring, from, to: new THREE.Vector3(goal, 0.9, -0.2), k: 0 });
        red.animate([{ opacity: 0.25 }, { opacity: 0 }], { duration: 500 });
      }
      for (let i = spears.length - 1; i >= 0; i--) {
        const p = spears[i];
        p.k += dt / 1.05;
        const at = p.from.clone().lerp(p.to, p.k);
        at.y += Math.sin(p.k * Math.PI) * 2.6;
        const next = p.from.clone().lerp(p.to, p.k + 0.02);
        next.y += Math.sin((p.k + 0.02) * Math.PI) * 2.6;
        p.o.position.copy(at);
        p.o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), next.sub(at).normalize());
        p.ring.scale.setScalar(1.7 - p.k * 0.7);
        if (p.k < 1) continue;
        scene.remove(p.o, p.ring);
        spears.splice(i, 1);
        play('stone', 0.6);
        if (Math.abs(x - p.to.x) < 0.75) {
          if (hurt()) return (end = true), finish('lost');
        } else {
          puff(new THREE.Vector3(p.to.x, 0.1, -1.7), 12);
          quake = host.calm ? 0 : 0.03;
          a.good(undefined, 5);
        }
      }
      if (left === 0 && !flying.length) (end = true), finish('stones');
    };
    let told = 0;
    struck = (p, stone) => {
      if (end) return false;
      if (guard > 0.45 && near(p, g.shield, 0.85)) {
        sfx.strike();
        puff(p, 8, 0xffe08a, 0.06);
        if (told++ < 2) tell(t('His shield covers his face. Wait until he lifts the spear.'));
        return true;
      }
      if (near(p, g.brow, 0.3) || (near(p, g.head, 0.42) && p.z > g.head.getWorldPosition(new THREE.Vector3()).z)) {
        end = true;
        live = false;
        void fall(stone);
        return true;
      }
      const q = p.clone().sub(g.o.position);
      if (q.y < 2.8 && q.y > 0 && Math.hypot(q.x, q.z * 1.4) < 0.75) {
        sfx.strike();
        puff(p, 10, 0xffd070, 0.07);
        if (told++ < 2) tell(t('Bronze turns the stone away. Only his forehead is bare.'));
        return true;
      }
      return false;
    };
    /** The stone sinks into his forehead, and he falls on his face. */
    const fall = async (stone: Stone) => {
      bed(null);
      foe(0);
      const head = g.head.getWorldPosition(new THREE.Vector3());
      const back = stone.from.clone().sub(head).normalize();
      say.style.visibility = aim.style.visibility = 'hidden';
      arm.visible = false;
      a.root.classList.add('film');
      slow = 0.22;
      sfx.crack();
      host.buzz(300);
      puff(head.clone().addScaledVector(back, 0.3), 26, 0xffe0a0, 0.08);
      scoreAt(g.head, 100 + left * 25);
      const eye = head.clone().addScaledVector(back, 3.6).add(new THREE.Vector3(2.2, -0.5, 0));
      camera.position.copy(eye);
      await over(a, 1.5, (k) => {
        camera.position.copy(eye).add(new THREE.Vector3(-k * 0.6, k * 0.15, 0));
        camera.lookAt(head);
        g.right.rotation.x = 0.4 * k;
        g.left.rotation.x = -0.3 * (1 - k);
        g.head.rotation.x = -0.35 * k;
      });
      slow = 0.6;
      const low = g.o.position.clone().add(new THREE.Vector3(4.6, 1.1, 4.4));
      const down = new THREE.Vector3(1, 0, 0);
      const turn = g.o.quaternion.clone();
      await over(a, 1.25, (k) => {
        const f = k ** 3 * (Math.PI / 2);
        g.o.quaternion.copy(turn).multiply(new THREE.Quaternion().setFromAxisAngle(down, f));
        g.o.position.y = 0.42 * k ** 3;
        camera.position.copy(low);
        camera.lookAt(g.o.position.x, 1.9 * (1 - k ** 2) + 0.3, g.o.position.z + 1.4 * k);
      });
      play('rumble', 1);
      play('stone', 1);
      host.buzz(500);
      for (let i = 0; i < 9; i++) puff(g.o.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.2, Math.random() * 3)), 6, 0xd8b078, 0.34);
      play('shout', 0.9);
      const rest = camera.position.clone();
      await over(a, 2.4, (k) => {
        camera.position.copy(rest).add(new THREE.Vector3((Math.random() - 0.5) * 0.12 * (1 - k), k * 1.5 + (Math.random() - 0.5) * 0.12 * (1 - k), k * 1.6));
        camera.lookAt(g.o.position.x, 0.4, g.o.position.z + 1.2);
      });
      if (!a.gone) finish('won');
    };
  });

  const again = (line: string, from: () => Promise<void>) => {
    live = false;
    act = () => {};
    struck = () => false;
    const box = h('div', { class: 'overlay' }, h('div', { class: 'ask center' }, h('h2', {}, line), h('div', { class: 'pills' }, pill(t('Try again'), () => {
      box.remove();
      health = HEARTS;
      show();
      void from();
    }, true), pill(t('All games'), () => a.leave()))));
    a.body.append(box);
    flyIn([box]);
  };
  const flock = [-1.9, -0.9, 1.6].map((lx, i) => {
    const l = lamb();
    l.position.set(lx, 0, -4.6 - (i % 2) * 0.9);
    l.rotation.y = i * 1.9;
    scene.add(l);
    a.loop((_, now) => l.position.setY(Math.abs(Math.sin(now / 240 + i * 2)) > 0.985 ? 0.05 : 0));
    return l;
  });
  const beasts = async () => {
    live = true;
    left = Infinity;
    show();
    bed('wind', 0.25);
    tell(t('A lion is after the lambs. Hold to whirl the sling, drag to aim, let go to throw.'));
    const waves: [('lion' | 'bear'), number, number, O | null, string?][] = [
      ['lion', -1, 5, flock[0]],
      ['lion', 1, 6.2, flock[2], msg('Another one. Aim a little ahead of it.')],
      ['bear', -1, 5.4, null, msg('A bear, and it is coming for you. A stone in the face counts double.')],
      ['lion', 1, 7.4, flock[1], msg('One more lion, and a fast one.')],
    ];
    for (const [kind, side, fast, prey, line] of waves) {
      if (line) tell(t(line));
      if (!(await hunt(kind, side, fast, prey))) return a.gone ? undefined : again(t('They were too quick for you'), beasts);
      if (a.gone) return;
      await wait(500);
    }
    live = false;
    act = () => {};
    lifebar.style.visibility = 'hidden';
    flock.forEach((l) => scene.remove(l));
    sfx.win();
    health = HEARTS;
    show();
    tell(t('“The LORD, who delivered me from the claws of the lion and the bear, will deliver me from the hand of this Philistine.”'));
    await wait(4200);
    if (!a.gone) await fight();
  };
  const fight = async () => {
    live = true;
    lifebar.style.visibility = '';
    bed('march', 0.4);
    play('shofar', 0.7);
    tell(t('Goliath. Five smooth stones. Tap the left or right side to step out of the way of his spear.'));
    const how = await goliath();
    if (a.gone) return;
    if (how === 'lost') return again(t('Goliath laughs. Get up again.'), fight);
    if (how === 'stones') return again(t('Your bag is empty. Go back to the brook for five more.'), fight);
    a.root.classList.remove('film');
    a.picture(31);
    scene.visible = false;
    a.finish({ score: a.score, share: Math.min(1, 0.45 + health * 0.12 + left * 0.08), line: t('The giant is down'), tell: t('I brought Goliath down with {n} stones left. Can you?', { n: left }), extra: [h('blockquote', {}, t('“The battle is the LORD’s.”')), goRead('1SA 17', t('Read {place}', { place: '1 Samuel 17' }))] });
  };
  void beasts();
}
