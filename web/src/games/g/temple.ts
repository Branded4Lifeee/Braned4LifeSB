// Build the temple: earned stone, cedar and gold, hoisted and let down by hand.
// Sizes are from 1 Kings 6 and 7, a tenth of a unit to the cubit; how it looked
// beyond that is a guess.
import { BANK, placeOf } from '../bank';
import { host, t } from '../host';
import { goRead, h, pill, svg, type Arena } from '../kit';
import { save, state, stores } from '../state';
import { play, sfx } from '../sound';
import { ease, over, stage3, surface, THREE } from '../three';

type V = [number, number, number];
export function temple(a: Arena) {
  a.picture(null);
  const s = stage3(a, 0x2a1810, 0.022);
  if (!s) return void a.scene(h('div', { class: 'ask' }, h('h2', {}, t('This device cannot show the 3D scene.')), pill(t('All games'), () => a.leave(), true)));
  const { scene, camera, canvas } = s;
  const stone = surface('block', '#c9b08a', 2);
  const cedar = surface('cedar', '#8a4c28', 2);
  const gold = new THREE.MeshStandardMaterial({ color: 0xe0a63e, metalness: 0.85, roughness: 0.28, emissive: 0x5a3208, emissiveIntensity: 0.5 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0xa9693a, metalness: 0.8, roughness: 0.35, emissive: 0x2c1204, emissiveIntensity: 0.6 });
  const box = (m: THREE.Material, size: V, at: V) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(...size), m);
    b.position.set(...at);
    return b;
  };
  const tube = (m: THREE.Material, r: number, hh: number, at: V, r2 = r) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, hh, 24), m);
    b.position.set(...at);
    return b;
  };
  const group = (...o: THREE.Object3D[]) => {
    const g = new THREE.Group();
    g.add(...o);
    return g;
  };
  const cherub = (x: number) => {
    const wing = (d: number) => {
      const w = box(gold, [0.5, 0.36, 0.05], [x + d * 0.26, 1.0, -2.45]);
      w.rotation.z = d * 0.4;
      return w;
    };
    return group(tube(gold, 0.11, 0.8, [x, 0.65, -2.45], 0.17), new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), gold).translateX(x).translateY(1.15).translateZ(-2.45), wing(-1), wing(1));
  };
  const pillar = (x: number) => {
    const bowl = tube(bronze, 0.34, 0.42, [x, 2.25, 3.95], 0.2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.05, 8, 24), bronze);
    ring.position.set(x, 2.05, 3.95);
    ring.rotation.x = Math.PI / 2;
    return group(tube(bronze, 0.19, 1.8, [x, 1.15, 3.95]), bowl, ring);
  };
  // The house stands from z = -3 to 3; the porch is in front, at z = 3 to 4.
  const PARTS: (() => THREE.Object3D)[] = [
    () => group(box(stone, [4.6, 0.25, 8.6], [0, 0, 0.3]), box(stone, [2.6, 0.12, 0.8], [0, 0.02, 4.9])),
    () => box(cedar, [2, 0.06, 6], [0, 0.17, 0]),
    () => group(box(stone, [0.24, 3, 6], [-1.12, 1.65, 0]), box(stone, [0.24, 3, 6], [1.12, 1.65, 0]), box(stone, [2.48, 3, 0.24], [0, 1.65, -3.1])),
    () => group(box(cedar, [0.62, 2, 0.1], [-0.69, 1.2, -1]), box(cedar, [0.62, 2, 0.1], [0.69, 1.2, -1]), box(cedar, [2, 0.1, 2], [0, 2.2, -2])),
    () => group(box(stone, [0.24, 3.3, 1], [-1.12, 1.8, 3.5]), box(stone, [0.24, 3.3, 1], [1.12, 1.8, 3.5]), box(stone, [2.48, 0.6, 1], [0, 3.2, 3.5]), box(stone, [0.7, 3, 0.2], [-0.8, 1.65, 3.05]), box(stone, [0.7, 3, 0.2], [0.8, 1.65, 3.05])),
    () => group(...[-1, 1].flatMap((d) => [0, 1, 2].map((k) => box(k % 2 ? stone : cedar, [0.5 + k * 0.1, 0.48, 5.9], [d * (1.5 + k * 0.05), 0.38 + k * 0.5, 0])))),
    () => group(...Array.from({ length: 12 }, (_, i) => box(cedar, [2.6, 0.16, 0.42], [0, 3.24, -2.8 + i * 0.51])), box(stone, [2.7, 0.1, 6.2], [0, 3.37, 0])),
    () => group(...[-1, 1].flatMap((d) => [-2, -0.8, 0.4, 1.6].map((z) => box(new THREE.MeshStandardMaterial({ color: 0xffc56e, emissive: 0xff9a32, emissiveIntensity: 1.6 }), [0.27, 0.42, 0.26], [d * 1.12, 2.5, z])))),
    () => pillar(-0.75),
    () => pillar(0.75),
    () => group(box(cedar, [0.44, 2.1, 0.09], [-0.23, 1.2, 3.12]), box(cedar, [0.44, 2.1, 0.09], [0.23, 1.2, 3.12])),
    () => group(box(bronze, [1.7, 0.4, 1.7], [-1.9, 0.3, 7.4]), box(bronze, [1.4, 0.5, 1.4], [-1.9, 0.72, 7.4]), new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 12), new THREE.MeshBasicMaterial({ color: 0xffa030 })).translateX(-1.9).translateY(1.4).translateZ(7.4)),
    () => group(...Array.from({ length: 12 }, (_, i) => {
      const w = (Math.floor(i / 3) * Math.PI) / 2;
      const o = box(bronze, [0.16, 0.3, 0.42], [0, 0, 0]);
      o.position.set(2.1 + Math.sin(w) * 0.55 + Math.cos(w) * ((i % 3) - 1) * 0.24, 0.3, 7.2 + Math.cos(w) * 0.55 - Math.sin(w) * ((i % 3) - 1) * 0.24);
      o.rotation.y = w;
      return o;
    }), tube(bronze, 0.95, 0.55, [2.1, 0.75, 7.2], 0.7), tube(new THREE.MeshStandardMaterial({ color: 0x3c6f86, roughness: 0.1, metalness: 0.3 }), 0.88, 0.03, [2.1, 1.02, 7.2])),
    () => group(...[-1, 1].flatMap((d) => [0, 1, 2, 3, 4].map((i) => group(tube(gold, 0.025, 0.9, [d * 0.72, 0.65, 2.3 - i * 0.65]), box(gold, [0.34, 0.03, 0.04], [d * 0.72, 1.08, 2.3 - i * 0.65]), new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd890 })).translateX(d * 0.72).translateY(1.16).translateZ(2.3 - i * 0.65))))),
    () => group(cherub(-0.5), cherub(0.5)),
    () => group(box(gold, [0.03, 2.9, 5.9], [-0.98, 1.65, 0]), box(gold, [0.03, 2.9, 5.9], [0.98, 1.65, 0]), box(gold, [1.96, 2.9, 0.03], [0, 1.65, -2.96]), box(gold, [2.72, 0.05, 6.24], [0, 3.45, 0]), box(gold, [2.5, 0.09, 1.04], [0, 3.55, 3.5])),
    () => group(box(gold, [0.5, 0.3, 0.3], [0, 0.4, -2.2]), box(gold, [0.54, 0.04, 0.34], [0, 0.57, -2.2]), box(gold, [0.03, 0.03, 1], [-0.27, 0.36, -2.2]), box(gold, [0.03, 0.03, 1], [0.27, 0.36, -2.2])),
    () => {
      const g = new THREE.Group();
      for (let i = 0; i < 26; i++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.5 + Math.random() * 0.7, 12, 9), new THREE.MeshBasicMaterial({ color: 0xffe6b8, transparent: true, opacity: 0.1, depthWrite: false }));
        m.position.set(Math.random() * 3 - 1.5, 1 + Math.random() * 3.6, Math.random() * 7 - 3);
        m.userData.drift = Math.random() * 7;
        g.add(m);
      }
      return g;
    },
  ];
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), surface('rock', '#7a5a3a', 14));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.13;
  scene.add(ground);
  for (let i = 0; i < 26; i++) {
    const w = (i / 26) * 6.28;
    const r = 24 + Math.random() * 8;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(5 + Math.random() * 6, 2 + Math.random() * 4, 7), new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 1 }));
    hill.position.set(Math.cos(w) * r, 0.4, Math.sin(w) * r);
    scene.add(hill);
  }
  const sun = new THREE.DirectionalLight(0xffc27a, 3.4);
  sun.position.set(7, 7, 9);
  scene.add(sun, new THREE.HemisphereLight(0xffd9a8, 0x4a2f20, 1.3));
  const lamp = new THREE.PointLight(0xffa040, 6, 9);
  lamp.position.set(0, 1.6, 0.6);
  scene.add(lamp);
  const built: THREE.Object3D[] = [];
  for (let i = 0; i < Math.min(state.built, PARTS.length); i++) scene.add((built[i] = PARTS[i]()));

  // One finger turns the hill, two bring it nearer.
  const view = { yaw: 0.6, pitch: 0.42, far: 15, tx: 0 };
  const to = { ...view };
  const fingers = new Map<number, { x: number; y: number }>();
  a.on(canvas, 'pointerdown', (e: PointerEvent) => (canvas.setPointerCapture(e.pointerId), fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })));
  a.on(canvas, 'pointermove', (e: PointerEvent) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    if (other) to.far *= Math.hypot(was.x - other.x, was.y - other.y) / Math.max(1, Math.hypot(e.clientX - other.x, e.clientY - other.y));
    else {
      to.yaw -= (e.clientX - was.x) * 0.007;
      to.pitch += (e.clientY - was.y) * 0.005;
    }
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  for (const n of ['pointerup', 'pointercancel']) a.on(canvas, n, (e: PointerEvent) => fingers.delete(e.pointerId));
  a.on(canvas, 'wheel', (e: WheelEvent) => (e.preventDefault(), (to.far *= e.deltaY > 0 ? 1.1 : 0.9)), { passive: false });
  let inside = false;
  a.loop((dt, now) => {
    to.pitch = Math.max(0.06, Math.min(1.3, to.pitch));
    to.far = Math.max(inside ? 0.5 : 6, Math.min(26, to.far));
    if (!fingers.size && !host.calm && !inside) to.yaw += dt * 0.05;
    for (const k of ['yaw', 'pitch', 'far'] as const) view[k] += (to[k] - view[k]) * 0.1;
    if (inside) {
      camera.position.set(0, 1.15, 2.6);
      camera.lookAt(Math.sin(view.yaw) * -4, 1.15 + (0.4 - view.pitch) * 3, 2.6 - Math.cos(view.yaw) * 4);
    } else {
      camera.position.set(Math.sin(view.yaw) * Math.cos(view.pitch) * view.far, 1.4 + Math.sin(view.pitch) * view.far, 1.6 + Math.cos(view.yaw) * Math.cos(view.pitch) * view.far);
      camera.lookAt(0, 1.2, 1.6);
    }
    lamp.intensity = 5 + Math.sin(now / 130) * 0.7;
    built[17]?.children.forEach((m) => (m.position.y += Math.sin(now / 1400 + m.userData.drift) * 0.002));
  });

  const panel = h('div', { class: 'buildcard' });
  a.body.append(panel);
  const ICON = { stone: 'M4 8h16v10H4z M4 13h16 M12 8v5 M8 13v5 M16 13v5', cedar: 'M12 3l6 8h-3l4 6H5l4-6H6z M12 17v4', gold: 'M7 9h10l3 8H4z M9 9l1-3h4l1 3' };
  const store = () => {
    const have = stores();
    return h('div', { class: 'stores' }, ...(['stone', 'cedar', 'gold'] as const).map((k) => h('span', { 'aria-label': { stone: t('Stone'), cedar: t('Cedar'), gold: t('Gold') }[k] }, svg(ICON[k]), h('b', {}, String(Math.max(0, have[k]))))));
  };
  const show = () => {
    const next = BANK.temple[state.built];
    const seeIn = state.built > 2 && pill(inside ? t('Step outside') : t('Step inside'), () => {
      inside = !inside;
      Object.assign(to, inside ? { yaw: 0, pitch: 0.4 } : { yaw: 0.6, pitch: 0.42, far: 15 });
      sfx.whoosh();
      show();
    });
    if (!next) return void panel.replaceChildren(h('h2', {}, t('The temple is finished')), h('p', {}, BANK.temple[17][4]), h('div', { class: 'pills' }, seeIn, goRead('1KI 8:10')));
    const [what, of, n, ref] = next;
    const can = stores()[of] >= n;
    // The next chapter of Kings or Chronicles not yet read.
    const chapter = ['1KI', '1CH', '2CH', '2KI'].flatMap((c) => Array.from({ length: BANK.books.find((b) => b[1] === c)![3] }, (_, i) => `${c} ${i + 1}`)).find((c) => !(`${placeOf(c).book}.${placeOf(c).chapter}` in host.read));
    panel.replaceChildren(store(), h('p', { class: 'gold' }, t('{n} of {all}', { n: state.built + 1, all: BANK.temple.length })), h('h2', {}, what), can ? h('p', { class: 'soft' }, goRead(ref)) : h('p', { class: 'soft' }, t('It needs {n} more. Each chapter of Kings and Chronicles brings some, and so does a game played well.', { n: n - stores()[of] })), h('div', { class: 'pills' }, can ? pill(t('Raise it'), () => void raise(), true) : chapter && pill(t('Read for it'), () => host.open(placeOf(chapter)), true), seeIn));
  };
  // It hangs and sways; let go when it is over its place.
  const raise = async () => {
    const i = state.built;
    inside = false;
    const o = PARTS[i]();
    const rope = tube(new THREE.MeshStandardMaterial({ color: 0x8a6a42 }), 0.025, 14, [0, 11, 0]);
    scene.add(o, rope);
    let sway = 0;
    let hang = true;
    const stop = a.loop((dt, now) => {
      if (!hang) return;
      sway = Math.sin(now / 620) * 2.6;
      o.position.set(sway, 3.4, 0);
      o.rotation.z = Math.cos(now / 620) * 0.06;
      rope.position.x = sway;
    });
    const drop = pill(t('Let go'), async () => {
      if (!hang) return;
      hang = false;
      stop();
      scene.remove(rope);
      const [from, tilt] = [o.position.clone(), o.rotation.z];
      const true_ = Math.abs(from.x) < 0.65;
      drop.setAttribute('disabled', '');
      await over(a, 0.55, (p) => {
        o.position.set(from.x * (1 - ease(p)), from.y * (1 - p * p), 0);
        o.rotation.z = tilt * (1 - p);
      });
      play('stone', 0.8);
      sfx.stone();
      host.buzz(80);
      const r = canvas.getBoundingClientRect();
      a.fx.burst(r.left + r.width / 2, r.top + r.height * 0.55, 60, '#d8b98a', 9);
      if (!host.calm) void over(a, 0.4, (p) => (scene.position.y = Math.sin(p * 30) * 0.05 * (1 - p)));
      built[i] = o;
      state.built = i + 1;
      state.light += true_ ? 25 : 12;
      state.plays.temple = state.built;
      save();
      if (true_) a.float(t('Set true'), innerWidth / 2, innerHeight * 0.4), sfx.good(4);
      if (state.built === PARTS.length) a.fx.rain(), sfx.win(), play('trumpet', 0.6);
      show();
    }, true);
    panel.replaceChildren(h('p', { class: 'soft center' }, t('Let go when it hangs over its place')), h('div', { class: 'pills' }, drop));
    sfx.whoosh();
  };
  show();
}
