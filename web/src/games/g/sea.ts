// The Red Sea run (Exodus 14): three lanes on the floor of the sea, a wall of
// water on each side, the pillar of fire ahead and the chariots behind. Swipe
// to change lane, jump, slide and take the corners. The far shore is at GOAL;
// after it the run has no end.
import { host, msg, t } from '../host';
import { flyIn, goRead, h, pill, svg, type Arena } from '../kit';
import { camp, coin, GIFT_WORDS, missions, todays, type Camp } from '../run/camp';
import { count, purse, settle } from '../run/purse';
import { GIFTS, lasts, levelOfItem, setOf, timesOf, type Gift, type Run } from '../run/rules';
import { makeRunner, type Runner } from '../run/runners';
import { GOAL, plan, speedAt, TALL, type Kind, type Thing } from '../run/way';
import { reward } from '../state';
import { bed, play, sfx } from '../sound';
import { ease, hinge, limb, mat, melt, put, stage3, surface, THREE, turned } from '../three';

type O = THREE.Object3D;
const LANE = 2.3;
const SIDE = 5.4;
const HIGH = 11;
export function sea(a: Arena) {
  a.picture(null);
  const s = stage3(a, 0x0b2a3c, 0.017, true);
  if (!s) return void a.scene(h('div', { class: 'ask' }, h('h2', {}, t('This device cannot show the 3D scene.')), pill(t('All games'), () => a.leave(), true)));
  const { scene, camera, canvas } = s;

  // Everything far off sinks and sways with the road, so the way seems to wind.
  const bend = { value: new THREE.Vector2(0, -0.0013) };
  const wind = <M extends THREE.Material>(m: M): M => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.bend = bend;
      sh.vertexShader = `uniform vec2 bend;\n${sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xy += bend * mvPosition.z * mvPosition.z;\ngl_Position = projectionMatrix * mvPosition;')}`;
    };
    return m;
  };
  const clay = wind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  const one = (...kids: O[]) => {
    const g = new THREE.Group();
    g.add(...kids);
    const m = melt(g, clay);
    m.frustumCulled = false;
    return m;
  };

  // Night over the sea, and the morning watch coming on.
  const time = { value: 0 };
  const dawn = { value: 0 };
  const fall = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(105, 24, 14), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { dawn },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 p; uniform float dawn;
      float r(vec2 v){ return fract(sin(dot(v, vec2(12.9, 78.2))) * 43758.5); }
      void main(){
        float y = max(p.y, 0.0);
        vec3 night = mix(vec3(0.10, 0.24, 0.42), vec3(0.015, 0.03, 0.11), smoothstep(0.0, 0.6, y));
        vec3 day = mix(vec3(1.0, 0.62, 0.34), vec3(0.16, 0.30, 0.56), smoothstep(0.0, 0.55, y));
        vec3 c = mix(night, day, dawn);
        vec2 g = vec2(atan(p.x, p.z) * 60.0, p.y * 60.0);
        float star = step(0.985, r(floor(g))) * smoothstep(0.45, 0.0, length(fract(g) - 0.5));
        c += star * (1.0 - dawn) * smoothstep(0.08, 0.3, y);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  scene.add(sky);
  const fog = scene.fog as THREE.FogExp2;
  const NIGHT = new THREE.Color(0x0c3044);
  const MORNING = new THREE.Color(0xc98a5c);

  // The walls: lit from within, running upward, foam along the top.
  const water = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms: { bend, time, dawn, fall, far: { value: fog.color } },
    vertexShader: `uniform vec2 bend; uniform float time, fall; varying vec2 q; varying float deep;
      void main(){
        q = uv; vec3 p = position;
        float up = p.y / ${HIGH.toFixed(1)};
        p.x += up * up * 1.4 + sin(p.z * 0.35 + time * 1.3) * 0.22 * up + sin(p.z * 0.9 - time * 2.0) * 0.1;
        // When the sea comes back, the top leans in and the wall runs down.
        p.x -= fall * (up * 9.5 + 1.5 * sin(p.z * 0.7) * up);
        p.y *= 1.0 - fall * fall * 0.62;
        vec4 m = modelViewMatrix * vec4(p, 1.0);
        deep = -m.z;
        m.xy += bend * m.z * m.z;
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `uniform float time, dawn, fall; uniform vec3 far; varying vec2 q; varying float deep;
      float r(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3.0 - 2.0 * f); return mix(mix(r(i), r(i + vec2(1, 0)), f.x), mix(r(i + vec2(0, 1)), r(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float y = q.y;
        float w = n(vec2(q.x * 0.5 + n(q * vec2(0.2, 3.0)) * 1.5, y * 7.0 - time * 0.9));
        float fine = n(vec2(q.x * 1.9, y * 22.0 - time * 2.2));
        vec3 c = mix(vec3(0.005, 0.10, 0.17), vec3(0.03, 0.42, 0.50), y * 0.8 + w * 0.35);
        float net = abs(n(q * vec2(0.55, 5.0) + time * 0.25) - n(q * vec2(0.6, 5.6) - time * 0.2 + 7.0));
        c += vec3(0.25, 0.85, 0.8) * smoothstep(0.09, 0.0, net) * (0.16 + 0.35 * y);
        c += vec3(1.0, 0.55, 0.2) * smoothstep(0.72, 1.0, w * 0.7 + fine * 0.4) * 0.45;
        // Something very large goes by, deep in.
        vec2 b = vec2(mod(q.x - time * 5.0, 150.0) - 75.0, (y - 0.5 - 0.05 * sin(time)) * 11.0);
        float body = length(b * vec2(0.16, 0.62)) - 1.0;
        float tail = length((b + vec2(7.8, sin(time * 2.0) * 0.6)) * vec2(0.55, 0.5)) - 1.0;
        c = mix(c, vec3(0.0, 0.05, 0.09), 0.72 * smoothstep(0.12, -0.1, min(body, tail)));
        float foam = smoothstep(0.80, 0.97, y + fine * 0.13 - 0.03) + smoothstep(0.055, 0.0, y - fine * 0.05) * 0.8 + fall * fine * 1.4;
        c = mix(c, mix(vec3(0.72, 0.93, 0.95), vec3(1.0, 0.86, 0.7), dawn), clamp(foam, 0.0, 1.0));
        c = mix(c * (1.0 + dawn * 0.6), far, 1.0 - exp(-deep * deep * 0.00022));
        float edge = smoothstep(1.0, 0.985, y + fine * 0.07 - 0.02);
        gl_FragColor = vec4(c, edge);
      }`,
  });
  const wall = (side: number, from: number, to: number) => {
    const long = to - from;
    const g = new THREE.PlaneGeometry(long, HIGH, Math.ceil(long / 2.5), 9);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * long);
    // Along the way, standing up; leaning is always to its own +x.
    g.rotateY(Math.PI / 2).translate(0, HIGH / 2, 0);
    const m = new THREE.Mesh(g, water);
    m.position.set(side * SIDE, 0, -(from + to) / 2);
    if (side < 0) m.rotation.y = Math.PI;
    m.frustumCulled = false;
    return m;
  };
  const seabed = wind(surface('rock', '#7f7354', 1));
  const ground = (back: number, long: number) => {
    const all = back + long + SIDE;
    const g = new THREE.PlaneGeometry(SIDE * 2 + 1.6, all, 8, Math.ceil(all / 3));
    g.rotateX(-Math.PI / 2);
    const p = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      p.setY(i, Math.max(0, Math.abs(p.getX(i)) - 3.6) * 0.35 + Math.sin(p.getZ(i) * 1.1 + p.getX(i)) * 0.025);
      uv.setXY(i, p.getX(i) / 3.4, p.getZ(i) / 3.4);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, seabed);
    m.position.z = back - all / 2;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  };

  // What lies on the floor of the sea.
  const WOOD = 0x7a4c28;
  const PALE = 0xd9b98a;
  const coral = (color: number, tall: number, n: number) => Array.from({ length: n }, (_, i) => {
    const w = (i / n) * 6.3;
    return limb(0.1 + Math.random() * 0.08, mat(color), [Math.cos(w) * 0.25, 0, Math.sin(w) * 0.2], [Math.cos(w) * (0.5 + Math.random() * 0.35), tall * (0.6 + Math.random() * 0.4), Math.sin(w) * 0.4]);
  });
  const boulder = (r: number, color: number, x: number, y: number, z: number) => {
    const b = put(new THREE.DodecahedronGeometry(r, 1), mat(color), x, y, z);
    b.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    return b;
  };
  const wheel = (x: number, y: number, z: number, r = 0.62) => {
    const g = new THREE.Group();
    g.add(put(new THREE.TorusGeometry(r, 0.07, 8, 20), mat(0x4d2f18)), ...[0, 1, 2].map((i) => {
      const spoke = put(new THREE.CylinderGeometry(0.035, 0.035, r * 2, 6), mat(0x8d6238));
      spoke.rotation.z = (i * Math.PI) / 3;
      return spoke;
    }));
    g.rotation.y = Math.PI / 2;
    g.position.set(x, y, z);
    return g;
  };
  const LOOK: Record<Kind, THREE.Mesh[]> = {
    low: [
      one(boulder(0.48, 0x8c8272, -0.55, 0.25, 0), boulder(0.55, 0x9c8f78, 0.1, 0.28, 0), boulder(0.42, 0x857a69, 0.68, 0.22, 0.05), put(new THREE.SphereGeometry(0.14, 8, 6), mat(0xff6a4a), 0.2, 0.78, 0)),
      one(...[-0.6, -0.1, 0.42].flatMap((x) => coral(0xf0567a, 0.72, 5).map((c) => ((c.position.x += x), c)))),
      one(limb(0.24, mat(WOOD), [-1, 0.3, 0], [1, 0.42, 0]), limb(0.1, mat(WOOD), [0.2, 0.4, 0], [0.5, 0.85, 0.2]), put(new THREE.TorusGeometry(0.25, 0.06, 6, 14).rotateY(Math.PI / 2), mat(PALE), -0.4, 0.33, 0)),
    ],
    bar: [
      // The rib of a drowned ship, with weed hanging from it.
      one(limb(0.17, mat(WOOD), [-1.05, 0, 0], [-0.98, 2.3, 0]), limb(0.17, mat(WOOD), [1.05, 0, 0], [0.98, 2.3, 0]), limb(0.2, mat(0x91592c), [-1.2, 1.55, 0], [1.2, 1.55, 0]), limb(0.15, mat(WOOD), [-1.1, 2.2, 0], [1.1, 2.25, 0]), ...Array.from({ length: 9 }, (_, i) => limb(0.05, mat(i % 2 ? 0x3f9a5a : 0x2c7a4a), [-0.9 + i * 0.22, 1.5, 0.14], [-0.9 + i * 0.22, 1.08 + (i % 3) * 0.07, 0.16]))),
    ],
    rock: [
      one(boulder(0.98, 0x7d7768, 0, 0.7, 0), boulder(0.8, 0x8d8573, -0.15, 1.75, 0), boulder(0.52, 0x9a9180, 0.12, 2.65, 0), ...coral(0xffa23c, 0.8, 4).map((c) => ((c.position.z += 0.7), c))),
      one(...coral(0xff5f4e, 3, 7), ...coral(0xff8a5a, 2, 6), boulder(0.7, 0x6f695c, 0, 0.2, 0)),
      one(...coral(0x9a5af0, 2.8, 7), ...coral(0xd07af5, 1.7, 6), boulder(0.7, 0x6f695c, 0, 0.2, 0)),
    ],
    cart: [0xb5382c, 0x2f6fae, 0xd59a2e].map((cloth) => one(
      put(new THREE.BoxGeometry(1.75, 0.16, 6.6), mat(0x8f5f33), 0, 0.72, -3.5),
      ...[-0.88, 0.88].map((x) => put(new THREE.BoxGeometry(0.1, 0.6, 6.6), mat(0xa9743f), x, 1.05, -3.5)),
      put(new THREE.BoxGeometry(1.72, 0.12, 6.5), mat(cloth), 0, 1.44, -3.5),
      ...[-1.2, -3.5, -5.8].map((z) => put(new THREE.BoxGeometry(1.76, 0.14, 0.4), mat(0xf0d9a8), 0, 1.45, z)),
      ...[-1.5, -5.4].flatMap((z) => [wheel(-0.98, 0.62, z), wheel(0.98, 0.62, z)]),
      put(new THREE.SphereGeometry(0.3, 12, 9), mat(0xc98a4c), -0.4, 1, 0.02),
      put(new THREE.SphereGeometry(0.26, 12, 9), mat(0x9d5a34), 0.35, 1, 0.02),
    )),
    ramp: [(() => {
      const board = put(new THREE.BoxGeometry(1.7, 0.12, 3.75), mat(0xc48d52), 0, 0.72, -1.7);
      board.rotation.x = Math.atan2(1.5, 3.4);
      const rungs = [0.4, 1.1, 1.8, 2.5, 3.1].map((k) => put(new THREE.BoxGeometry(1.72, 0.08, 0.12), mat(0x74451f), 0, (k / 3.4) * 1.5 + 0.08, -k));
      return one(board, ...rungs);
    })()],
    horse: [],
  };

  const horseParts = (coat: number, plume: number) => {
    const c = mat(coat);
    const dark = mat(0x2a1810);
    const trunk = put(new THREE.CapsuleGeometry(0.36, 1.05, 6, 14).rotateX(Math.PI / 2), c, 0, 1.2, 0);
    const neck = limb(0.2, c, [0, 1.35, -0.6], [0, 1.95, -1.02]);
    const head = limb(0.14, c, [0, 2, -1.05], [0, 1.78, -1.5]);
    const mane = [0, 1, 2, 3, 4].map((i) => put(new THREE.BoxGeometry(0.07, 0.26, 0.2), dark, 0, 1.55 + i * 0.14, -0.5 - i * 0.09));
    const feathers = [-0.08, 0, 0.08].map((x) => limb(0.035, mat(plume), [0, 2.1, -1.05], [x, 2.6, -0.9]));
    const ears = [-0.08, 0.08].map((x) => put(new THREE.ConeGeometry(0.045, 0.17, 5), c, x, 2.17, -1.03));
    const cloth = put(new THREE.CylinderGeometry(0.4, 0.41, 0.6, 14, 1, true, -1.7, 3.4).rotateX(Math.PI / 2).rotateZ(Math.PI), mat(plume, { side: THREE.DoubleSide }), 0, 1.22, 0.05);
    return one(trunk, neck, head, ...mane, ...feathers, ...ears, cloth, limb(0.06, dark, [0, 1.4, 0.75], [0, 0.8, 1.1]));
  };
  const hoof = (coat: number) => one(limb(0.1, mat(coat), [0, 0, 0], [0, -0.5, 0.05]), limb(0.07, mat(coat), [0, -0.5, 0.05], [0, -0.95, -0.02]), put(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 8), mat(0x1c120c), 0, -1.02, -0.02));
  const gallop = (coat: number, plume: number) => {
    const g = new THREE.Group();
    const leg = hoof(coat);
    const legs = [[-0.2, -0.5], [0.2, -0.5], [-0.2, 0.55], [0.2, 0.55]].map(([x, z]) => hinge(x, 1.08, z, leg.clone()));
    g.add(horseParts(coat, plume), ...legs);
    return { g, run: (now: number, k: number) => {
      legs.forEach((l, i) => (l.rotation.x = Math.sin(now / 62 + k + (i > 1 ? 2.2 : 0) + (i % 2) * 0.5) * 0.85));
      g.position.y = Math.abs(Math.sin(now / 124 + k)) * 0.14;
      g.rotation.x = Math.sin(now / 62 + k) * 0.05;
    } };
  };

  // Pharaoh's chariots.
  const chariots = [-2.6, 2.6, 0].map((x, i) => {
    const g = new THREE.Group();
    const pair = [-0.48, 0.48].map((dx, j) => {
      const b = gallop([0x5a3620, 0x2f2019, 0xd8cdbd][(i + j) % 3], [0xd8321f, 0x2a6fd0, 0xf0b02a][i]);
      const hold = new THREE.Group();
      hold.position.set(dx, 0, 0);
      hold.add(b.g);
      g.add(hold);
      return b;
    });
    const gold = mat(0xe0a530);
    const man = mat(0x9a6238);
    g.add(one(
      put(new THREE.CylinderGeometry(0.66, 0.6, 0.95, 16, 1, true, Math.PI / 2, Math.PI), mat(0xe0a530, { side: THREE.DoubleSide }), 0, 1, 2.5),
      put(new THREE.BoxGeometry(1.3, 0.1, 0.9), mat(WOOD), 0, 0.56, 2.7),
      limb(0.05, mat(WOOD), [0, 0.7, 2.2], [0, 1.2, -0.3]), wheel(-0.86, 0.62, 2.75), wheel(0.86, 0.62, 2.75),
      put(new THREE.CapsuleGeometry(0.24, 0.55, 5, 12), man, 0, 1.55, 2.65), put(new THREE.SphereGeometry(0.19, 14, 10), man, 0, 2.2, 2.62),
      put(new THREE.SphereGeometry(0.24, 14, 9, 0, 6.3, 0, 1.6), mat(0x2458a8), 0, 2.24, 2.68), put(new THREE.BoxGeometry(0.46, 0.4, 0.1), gold, 0, 2.02, 2.8),
      limb(0.075, man, [0.24, 1.85, 2.6], [0.5, 2.35, 2.3]), limb(0.025, mat(0x4a2c16), [0.5, 1.5, 2.9], [0.5, 3.2, 1.6]), put(new THREE.ConeGeometry(0.07, 0.3, 6).rotateX(-0.65), mat(0xd6d6d6), 0.5, 3.3, 1.52),
    ));
    g.position.x = x;
    scene.add(g);
    return { g, pair };
  });

  // The runner, whichever was chosen.
  const boy = new THREE.Group();
  scene.add(boy);
  let who!: Runner;
  const dress = (name: string) => {
    if (who) boy.remove(who.body), who.body.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    who = makeRunner(name, one);
    boy.add(who.body);
  };
  dress(purse().runner);

  // The pillar of fire, always ahead, showing the way round each corner.
  const pillar = new THREE.Mesh(new THREE.PlaneGeometry(34, 74), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { time, dawn },
    vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time, dawn; varying vec2 q;
      float r(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3.0 - 2.0 * f); return mix(mix(r(i), r(i + vec2(1, 0)), f.x), mix(r(i + vec2(0, 1)), r(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float x = (q.x - 0.5) * 2.0;
        float f = n(vec2(q.x * 9.0, q.y * 6.0 - time * 1.6)) * 0.6 + n(vec2(q.x * 20.0, q.y * 14.0 - time * 3.2)) * 0.4;
        float w = 0.16 + 0.08 * sin(q.y * 7.0 - time) * q.y;
        float core = smoothstep(w + f * 0.16, 0.0, abs(x));
        float halo = exp(-abs(x) * 4.6) * 0.5;
        vec3 c = mix(vec3(1.0, 0.28, 0.04), vec3(1.0, 0.86, 0.45), core * f * 1.5) * (core * (0.45 + f) + halo);
        gl_FragColor = vec4(c * smoothstep(0.0, 0.12, q.y) * smoothstep(1.0, 0.7, q.y) * smoothstep(1.0, 0.75, abs(x)) * (1.0 - dawn * 0.45), 1.0);
      }`,
  }));
  pillar.position.set(0, 24, -92);
  scene.add(pillar);

  const moon = new THREE.DirectionalLight(0xbfe4ff, 1.7);
  moon.position.set(-5, 14, 7);
  moon.target.position.set(0, 0, -7);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -9, right: 9, top: 22, bottom: -10, near: 1, far: 40 });
  moon.shadow.bias = -0.003;
  const flame = new THREE.DirectionalLight(0xff9a4a, 2.4);
  flame.position.set(0, 7, -20);
  const all = new THREE.HemisphereLight(0x9adfe8, 0x6a5a3c, 1.7);
  scene.add(moon, moon.target, flame, all);

  // The way itself: the leg being run and the one round the corner.
  const world = new THREE.Group();
  scene.add(world);
  interface Ring {
    o: O;
    lane: number;
    at: number;
    y: number;
  }
  interface Real extends Thing {
    o: O;
    run?: (now: number, k: number) => void;
    passed?: boolean;
  }
  interface Leg {
    g: THREE.Group;
    long: number;
    /** -1 left, 1 right, 0 the far shore. */
    turn: number;
    things: Real[];
    rings: Ring[];
    gift: (Ring & { what: Gift }) | null;
  }
  const ringShape = new THREE.TorusGeometry(0.24, 0.075, 8, 18);
  const ringGold = wind(new THREE.MeshStandardMaterial({ color: 0xffc63a, emissive: 0xc06a00, emissiveIntensity: 0.55, metalness: 0.5, roughness: 0.3 }));
  const giftLook: Record<Gift, () => O> = {
    jubilee: () => one(turned([[0.05, -0.55], [0.07, 0], [0.13, 0.3], [0.32, 0.55]], mat(0xf0b02a, { side: THREE.DoubleSide })), put(new THREE.TorusGeometry(0.32, 0.04, 7, 22).rotateX(Math.PI / 2), mat(0xfff0b0), 0, 0.55, 0)),
    hind: () => one(...[-0.2, 0.2].flatMap((x) => [put(new THREE.BoxGeometry(0.2, 0.09, 0.5), mat(0x7a4a26), x, -0.2, 0), put(new THREE.TorusGeometry(0.13, 0.035, 6, 14).rotateY(Math.PI / 2), mat(0xe85d3a), x, -0.05, 0.05), limb(0.045, mat(0xfff6df), [x, 0, 0.25], [x * 2.2, 0.38, 0.5]), limb(0.04, mat(0xfff6df), [x, 0, 0.25], [x * 1.6, 0.2, 0.62])])),
    cloud: () => one(...Array.from({ length: 9 }, () => put(new THREE.SphereGeometry(0.2 + Math.random() * 0.13, 10, 8), mat(0xffffff), (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.4))),
    wind: () => one(...[0, 1, 2].map((i) => put(new THREE.TorusGeometry(0.42 - i * 0.12, 0.06, 7, 22, 4.6), mat([0x8af0ff, 0xd5fbff, 0x4fc6f0][i]), 0, i * 0.17 - 0.16, 0))),
    staff: () => one(limb(0.055, mat(0x9a6233), [0, -0.6, 0], [0, 0.45, 0]), put(new THREE.TorusGeometry(0.17, 0.055, 7, 16, 3.6), mat(0x9a6233), -0.17, 0.47, 0), put(new THREE.SphereGeometry(0.1, 10, 8), mat(0xffe27a), 0, 0.1, 0)),
  };
  const fishShape = (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0, 0.17, 0, 0, 0, 0.3, 0, 0, -0.5, 0, 0, 0.3, 0, -0.17, 0, 0, 0, 0.24, 0, 0.17, 0.52, 0, -0.17, 0.52], 3));
    return g;
  })();
  const fishSkin = [0x7fe6dc, 0xffb25a].map((color) => wind(new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })));
  const starfish = [0xff8a4a, 0xf0567a, 0xf4e0b8].map((color) => one(...[0, 1, 2, 3, 4].map((i) => limb(0.06, mat(color), [0, 0.05, 0], [Math.cos(i * 1.257) * 0.28, 0.03, Math.sin(i * 1.257) * 0.28]))));

  const build = (from: number, before: number): Leg => {
    const g = new THREE.Group();
    let long = 150 + Math.random() * 90;
    const story = lap === 0;
    const last = story && from + long > GOAL - 60;
    if (last) long = GOAL - from;
    const turn = last ? 0 : Math.random() < 0.5 ? -1 : 1;
    g.add(ground(before ? SIDE : 70, long));
    for (const side of [-1, 1]) g.add(wall(side, before ? (side === before ? SIDE : -SIDE) : -70, turn ? (side === turn ? long - SIDE : long + SIDE) : long + 3));
    for (const m of fishSkin) {
      const n = Math.round(long / 5);
      const school = new THREE.InstancedMesh(fishShape, m, n);
      const d = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        const up = 0.6 + Math.random() * 6;
        d.position.set((Math.random() < 0.5 ? -1 : 1) * (SIDE - 0.25 + (up / HIGH) ** 2 * 1.4), up, -8 - Math.random() * (long - 14));
        d.scale.setScalar(0.5 + Math.random() * 1.2);
        d.updateMatrix();
        school.setMatrixAt(i, d.matrix);
      }
      school.frustumCulled = false;
      g.add(school);
      g.userData.fish = [...(g.userData.fish ?? []), school];
    }
    for (let i = 0; i < long / 7; i++) {
      const o = starfish[i % 3].clone();
      o.position.set((Math.random() < 0.5 ? -1 : 1) * (3.6 + Math.random() * 1.1), 0.12, -Math.random() * long);
      o.scale.setScalar(0.7 + Math.random());
      g.add(o);
    }
    const p = plan(from, last ? long - 30 : long);
    const things = p.things.map((x): Real => {
      let o: O;
      let run: Real['run'];
      if (x.kind === 'horse') {
        const b = gallop(0xe9dfcf, 0xd8321f);
        o = new THREE.Group();
        o.add(b.g);
        o.rotation.y = Math.PI;
        run = b.run;
      } else {
        const list = LOOK[x.kind];
        o = list[Math.floor(Math.random() * list.length)].clone();
        if (x.kind === 'low' || x.kind === 'rock') o.rotation.y = Math.random() < 0.5 ? 0 : Math.PI;
      }
      g.add(o);
      return { ...x, o, run };
    });
    const rings = p.gold.map((r): Ring => {
      const o = new THREE.Mesh(ringShape, ringGold);
      o.frustumCulled = false;
      g.add(o);
      return { ...r, o };
    });
    let gift: Leg['gift'] = null;
    if (p.gift) {
      const what = GIFTS[Math.floor(Math.random() * GIFTS.length)];
      const o = giftLook[what]();
      g.add(o);
      gift = { ...p.gift, y: 1.1, o, what };
    }
    if (last) {
      // The far shore: sand going up, and those who are over already.
      const dune = new THREE.PlaneGeometry(130, 80, 40, 40).rotateX(-Math.PI / 2);
      const dp = dune.getAttribute('position');
      for (let i = 0; i < dp.count; i++) {
        const [px, in1] = [dp.getX(i), 40 - dp.getZ(i)];
        const up = Math.max(0, Math.min(1, in1 / 20));
        dp.setY(i, up * up * (3 - 2 * up) * 2.3 - Math.max(0, Math.abs(px) - 6) * 0.09 * (1 - up) + Math.sin(px * 0.35) * Math.cos(in1 * 0.3) * 0.3 * up - 0.05);
      }
      dune.computeVertexNormals();
      const beach = put(dune, wind(surface('rock', '#d9b06c', 22)), 0, 0, -long - 40);
      beach.castShadow = false;
      beach.receiveShadow = true;
      beach.frustumCulled = false;
      g.add(beach);
      for (let i = 0; i < 26; i++) {
        const color = [0xd23b2a, 0x2b6fc4, 0xf2e2c4, 0x3f9a5a, 0xe0a530][i % 5];
        const o = one(turned([[0.36, 0], [0.24, 0.9], [0.27, 1.25], [0.1, 1.42]], mat(color)), put(new THREE.SphereGeometry(0.19, 12, 9), mat(0xb9794a), 0, 1.58, 0), put(new THREE.SphereGeometry(0.22, 12, 8, 0, 6.3, 0, 1.6), mat([0xf2e2c4, 0x7a2f6a, 0xb5382c][i % 3]), 0, 1.62, -0.02), limb(0.06, mat(0xb9794a), [-0.24, 1.2, 0], [-0.42, 1.9, 0]), limb(0.06, mat(0xb9794a), [0.24, 1.2, 0], [0.42, 1.9, 0]));
        const x = (i % 2 ? 1 : -1) * (4.2 + Math.random() * 9);
        o.position.set(x, 1.9, -long - 15 - Math.random() * 9);
        o.scale.setScalar(0.85 + Math.random() * 0.25);
        g.add(o);
        (g.userData.folk ??= []).push(o);
      }
    }
    return { g, long, turn, things, rings, gift };
  };
  /** Sets a leg round the corner of the one before it. */
  const join = (was: Leg, next: Leg) => {
    next.g.position.set(0, 0, -was.long);
    next.g.rotation.y = -was.turn * (Math.PI / 2);
    world.add(next.g);
  };
  const drop = (l: Leg) => {
    world.remove(l.g);
    // Shared shapes stay; the leg's own walls, floor and fish go.
    l.g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.material === water || m.material === seabed)) m.geometry.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
  };

  // What the player sees over it.
  const far = h('b', { class: 'far' });
  const bag = h('span', { class: 'purse' });
  const lasting = h('div', { class: 'gifts' });
  const wings = h('button', { class: 'pill main wings', hidden: true });
  const say = h('p', { class: 'roomsay', 'aria-live': 'polite' });
  const turnSign = h('div', { class: 'turnsign', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
  const hurt = h('div', { class: 'hurt' });
  a.hud.replaceChildren(far, bag);
  a.body.append(hurt, say, turnSign, lasting, wings);
  say.style.visibility = 'hidden';
  let hush = 0;
  const tell = (text: string, seconds = 4) => {
    say.textContent = text;
    say.style.visibility = 'visible';
    hush = seconds;
    flyIn([say], 'translateY(-14px)');
  };

  // The run.
  let lap = 0;
  let leg!: Leg;
  let next!: Leg | null;
  let begun = 0;
  let d = 0;
  let gold = 0;
  let live = false;
  let running = true;
  let lane = 0;
  let was = 0;
  let [x, y, vy] = [0, 0, 0];
  let slide = 0;
  let early = 0;
  let floor = 0;
  let trip = 0;
  /** How near the chariots are: 1 is at his heels. */
  let heat = 1;
  let quake = 0;
  let safe = 0;
  let saved = false;
  /** What is at work now, and for how much longer. */
  type Power = Gift | 'eagle';
  const on = new Map<Power, { left: number; all: number; bar: HTMLElement }>();
  const give = (what: Power, long: number) => {
    on.get(what)?.bar.parentElement?.parentElement?.remove();
    const bar = h('i');
    lasting.append(h('div', {}, svg(GIFT_WORDS[what][2]), h('div', { class: 'fuse gift' }, bar)));
    on.set(what, { left: long, all: long, bar });
  };
  const take = (what: Power) => {
    on.get(what)?.bar.parentElement?.parentElement?.remove();
    on.delete(what);
  };
  /** Borne along, nothing can stand in the way. */
  const borne = () => on.has('wind') || on.has('eagle');
  /** What this run has been, for the challenges. */
  let did = { jumps: 0, slides: 0, corners: 0, gifts: 0, calm: 0, over: 0 };
  let since = 0;
  let clock = 0;
  let points = 0;
  let breaths = 0;
  let eagles = 0;
  const calmed = () => ((did.calm = Math.max(did.calm, Math.floor(total() - since))), (since = total()));
  let corner: { k: number; from: THREE.Vector3; to: THREE.Vector3; turn: number } | null = null;
  let swing = 0;
  let step = 0;
  let intro = 0;
  let film: ((dt: number, now: number) => void) | null = null;
  const told = new Set<number>();
  const LINES: [number, string][] = [
    [30, msg('Swipe left or right to change lane, up to jump, down to slide.')],
    [320, msg('“The waters were a wall to them on their right hand and on their left.”')],
    [900, msg('“The LORD caused the sea to go back by a strong east wind all night.”')],
    [1500, msg('Morning is coming. The far shore is near.')],
  ];
  const total = () => begun + d;

  const lay = (from: number) => {
    if (leg) drop(leg);
    if (next) drop(next);
    begun = from;
    d = 0;
    leg = build(from, 0);
    leg.g.position.set(0, 0, 0);
    leg.g.rotation.y = 0;
    world.add(leg.g);
    next = leg.turn ? build(from + leg.long, leg.turn) : null;
    if (next) join(leg, next);
    corner = null;
  };

  const dust: { o: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  const grain = new THREE.SphereGeometry(0.1, 6, 5);
  const puff = (n: number, color: number, at = boy.position, wide = 1) => {
    for (let i = 0; i < n; i++) {
      const o = new THREE.Mesh(grain, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 }));
      o.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * wide, 0.1, 0));
      scene.add(o);
      dust.push({ o, v: new THREE.Vector3((Math.random() - 0.5) * 3 * wide, Math.random() * 3, 2 + Math.random() * 5), life: 1 });
    }
  };

  // The finger: a swipe counts as soon as it is plain which way it goes.
  const go = (way: 'left' | 'right' | 'up' | 'down') => {
    if (!live) return;
    if (way === 'up') {
      if (y <= floor + 0.05) {
        vy = on.has('hind') ? 13.6 : 9;
        slide = 0;
        did.jumps++;
        sfx.whoosh();
      } else early = 0.16;
      return;
    }
    if (way === 'down') {
      slide = 0.68;
      did.slides++;
      if (y > floor + 0.05) vy = -15;
      sfx.whoosh();
      return;
    }
    const dir = way === 'left' ? -1 : 1;
    if (!corner && leg.turn === dir && d > leg.long - 7.5 && d < leg.long + 3.4) {
      const away = new THREE.Vector3(dir, 0, 0);
      corner = { k: 0, from: new THREE.Vector3(0, 0, -d), to: new THREE.Vector3(0, 0, -leg.long).addScaledVector(away, 3), turn: dir };
      sfx.whoosh();
      host.buzz(20);
      return;
    }
    if (Math.abs(lane + dir) > 1) return bump();
    was = lane;
    lane += dir;
    sfx.whoosh();
  };
  let finger: { x: number; y: number } | null = null;
  a.on(canvas, 'pointerdown', (e: PointerEvent) => {
    finger = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  a.on(canvas, 'pointermove', (e: PointerEvent) => {
    if (!finger) return;
    const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    finger = null;
    go(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
  });
  a.on(canvas, 'pointerup', () => (finger = null));
  a.on(canvas, 'pointercancel', () => (finger = null));
  a.on(a.root, 'keydown', (e: KeyboardEvent) => {
    const way = ({ ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ' ': 'up', ArrowDown: 'down', s: 'down' } as const)[e.key];
    if (!way || e.repeat || (e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    go(way);
  });

  /** A knock: the chariots gain, and a second one soon after is the end. */
  const bump = () => {
    if (safe > 0 || borne()) return;
    calmed();
    if (heat > 0.45) return down(t('The chariots caught you'));
    heat = 1;
    trip = 0.5;
    safe = 0.5;
    sfx.bad();
    play('rumble', 0.7);
    host.buzz(90);
    quake = host.calm ? 0 : 0.1;
    hurt.animate([{ opacity: 0.5 }, { opacity: 0 }], { duration: 500 });
  };
  const crash = (why: string) => {
    if (safe > 0) return;
    if (on.has('cloud')) {
      // "The pillar of cloud moved from before them, and stood behind them."
      take('cloud');
      safe = 1.6;
      heat = 0;
      sfx.open();
      puff(24, 0xffffff, boy.position, 2);
      return;
    }
    down(why);
  };
  const down = (why: string) => {
    live = running = false;
    calmed();
    for (const k of [...on.keys()]) take(k);
    sfx.stone();
    play('rumble', 0.9);
    host.buzz(260);
    quake = host.calm ? 0 : 0.25;
    hurt.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 900 });
    puff(20, 0xd8c08a, boy.position, 1.6);
    bed(null);
    let k = 0;
    film = (dt) => {
      k = Math.min(1, k + dt / 0.5);
      boy.rotation.x = 1.45 * ease(k);
      y = Math.max(0.12, y - dt * 4);
      heat = Math.min(1, heat + dt * 1.6);
    };
    a.after(1150, () => {
      // Once for nothing; after that it takes a second wind from the camp.
      const spare = levelOfItem(purse(), 'breath') - breaths;
      if (saved && spare <= 0) return end(why);
      const box = h('div', { class: 'overlay' }, h('div', { class: 'ask center' }, h('h2', {}, why), h('p', {}, saved ? t('Second winds left: {n}', { n: spare }) : t('You can get up once.')), h('div', { class: 'pills' }, pill(t('Get up and run'), () => {
        box.remove();
        if (saved) breaths++;
        saved = true;
        rise();
      }, true), pill(t('Finish'), () => (box.remove(), end(why))))));
      a.body.append(box);
      flyIn([box]);
    });
  };
  const rise = () => {
    film = null;
    boy.rotation.set(0, 0, 0);
    for (const o of leg.things) if (o.at < d + 26 && o.at + o.long > d - 2) (o.passed = true), (o.o.visible = false);
    if (leg.turn && d > leg.long - 4) d = leg.long - 4;
    [y, vy, slide, heat, safe] = [0, 0, 0, 0.3, 1.5];
    live = running = true;
    sfx.open();
    music();
    a.root.focus({ preventScroll: true });
  };
  const end = (line: string) => {
    calmed();
    const steps = Math.floor(total());
    const score = Math.round(points);
    const best = steps > purse().best;
    const run: Run = { id: Array.from(crypto.getRandomValues(new Uint8Array(14)), (b) => (b % 36).toString(36)).join(''), seconds: Math.ceil(clock), steps, gold, ...did, calm: Math.min(steps, did.calm), used: { eagle: eagles, breath: breaths } };
    const before = purse();
    const paid = count(run);
    const won = reward('sea', score, Math.min(1, steps / GOAL));
    void settle();
    // The missions as they stood, so that a finished set is still seen.
    const showing = { ...purse(), set: before.set, going: paid.set ? setOf(before.set).map((x) => x.goal) : purse().going };
    (best || paid.set ? sfx.win : sfx.open)();
    if (best || paid.set) a.fx.rain();
    const box = h('div', { class: 'overlay results' }, h('div', { class: 'ask center' },
      h('h2', {}, line),
      h('p', { class: 'big' }, String(score)),
      best && h('p', { class: 'gold' }, t('Your furthest yet')),
      h('div', { class: 'won' }, h('span', {}, t('{n} steps', { n: steps })), coin(`+${paid.total}`), h('span', {}, t('+{n} light', { n: won.light }))),
      paid.set && h('p', { class: 'gold' }, t('Set finished. Your points now count ×{n}.', { n: timesOf(purse()) })),
      missions(showing, paid.missions),
      paid.daily.length > 0 && todays(purse(), paid.daily),
      h('div', { class: 'pills' }, pill(t('Run again'), () => (box.remove(), start()), true), pill(t('Camp'), () => (box.remove(), home())), h('button', { class: 'pill', onclick: async (e: Event) => {
        const b = e.currentTarget as HTMLElement;
        if (await host.share(`${t('I ran {n} steps through the Red Sea. Can you get further?', { n: steps })}\nhttps://branded4life.net/StudyBible/games/sea`)) b.textContent = t('Copied');
      } }, t('Share'))),
      goRead('EXO 14', t('Read {place}', { place: 'Exodus 14' })),
    ));
    a.body.append(box);
    flyIn([box]);
  };
  /** Everything back to the edge of the sea. */
  const fresh = () => {
    film = null;
    lap = 0;
    a.root.classList.remove('film');
    fall.value = dawn.value = 0;
    flood.visible = saved = false;
    boy.rotation.set(0, 0, 0);
    for (const k of [...on.keys()]) take(k);
    did = { jumps: 0, slides: 0, corners: 0, gifts: 0, calm: 0, over: 0 };
    [since, clock, points, breaths, eagles, gold, lane, x, y, vy, slide, trip, safe] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    heat = 1;
    bag.textContent = '0';
    told.clear();
    wings.hidden = true;
    lay(0);
  };
  const start = () => {
    fresh();
    tent?.close();
    tent = null;
    dress(purse().runner);
    intro = 0;
    running = true;
    turnSign.style.visibility = '';
    a.hud.style.visibility = 'visible';
    music();
    play('shofar', 0.6);
    const have = levelOfItem(purse(), 'eagle');
    if (have) {
      wings.replaceChildren(svg(GIFT_WORDS.eagle[2]), `${t(GIFT_WORDS.eagle[0])} ×${have}`);
      wings.hidden = false;
      a.after(7500, () => (wings.hidden = true));
    }
    a.root.focus({ preventScroll: true });
  };
  a.on(wings, 'click', () => {
    if (!live || eagles) return;
    wings.hidden = true;
    eagles = 1;
    give('eagle', 99);
    sfx.win();
  });
  let tent: Camp | null = null;
  const home = () => {
    fresh();
    live = running = false;
    say.style.visibility = turnSign.style.visibility = 'hidden';
    a.hud.style.visibility = 'hidden';
    bed('waves', 0.25);
    tent = camp(a, dress, start);
  };
  const music = () => bed(total() > 900 ? 'beat-165' : 'beat-140', 0.4);

  const chase = (now: number, z: number) => chariots.forEach(({ g, pair }, i) => {
    g.position.z = z + (i === 2 ? 5 : 0) + Math.sin(now / 700 + i * 2) * 0.5;
    g.visible = g.position.z < 11 || !!film || !!tent;
    pair.forEach((b, j) => b.run(now, i + j * 1.7));
  });

  /** They are over, and the sea comes back. */
  const shore = () => {
    live = false;
    did.over = 1;
    for (const k of [...on.keys()]) take(k);
    bed(null);
    say.style.visibility = turnSign.style.visibility = 'hidden';
    a.root.classList.add('film');
    let k = 0;
    let boomed = false;
    const seat = camera.position.clone();
    lane = 0;
    play('march', 0.7);
    film = (dt, now) => {
      k += dt;
      d += dt * Math.max(0, 16 - k * 9);
      y = Math.max(0, Math.min(1, (d - leg.long) / 20)) ** 1.6 * 2.3;
      const p = ease(Math.min(1, k / 1.6));
      const from = seat.clone().lerp(new THREE.Vector3(3.4, 4.6, -9), p);
      from.x += Math.sin(p * Math.PI) * 5;
      camera.position.copy(from);
      camera.lookAt(0, 1.6 + p, 1 + p * 16);
      if (running && k > 1.7) running = false;
      chase(now, Math.max(13, 40 - k * 9));
      fall.value = Math.min(1, Math.max(0, (k - 2.6) / 1.7)) ** 2;
      if (k > 2.4 && !boomed) {
        boomed = true;
        play('storm', 0.9);
        play('thunder', 1);
        play('rush', 1);
        host.buzz(700);
      }
      if (fall.value > 0) quake = host.calm ? 0 : 0.05 + fall.value * 0.1;
      if (fall.value > 0.55) for (const c of chariots) c.g.visible = false;
      flood.visible = fall.value > 0.25;
      flood.position.y = -2.4 + fall.value * 4;
      if (fall.value > 0.2 && k < 5) puff(5, 0xe8fbff, new THREE.Vector3((Math.random() - 0.5) * 9, 1 + Math.random() * 3, 9 + Math.random() * 14), 5);
      (leg.g.userData.folk as O[] | undefined)?.forEach((o, i) => (o.rotation.y = Math.PI * 0 + Math.sin(now / 300 + i) * 0.4));
    };
    a.after(5600, () => {
      play('shout', 0.9);
      play('tambourine', 0.8);
      sfx.win();
      a.fx.rain();
      const box = h('div', { class: 'overlay low' }, h('div', { class: 'ask center' }, h('h2', {}, t('You are over the sea')), h('blockquote', {}, t('“The waters returned, and covered the chariots and the horsemen.”')), h('div', { class: 'pills' }, pill(t('Run on, with no end'), () => {
        box.remove();
        a.root.classList.remove('film');
        turnSign.style.visibility = '';
        film = null;
        lap++;
        fall.value = 0;
        flood.visible = false;
        saved = false;
        lay(begun + d);
        [lane, x, y, vy, heat, safe] = [0, 0, 0, 0, 0.3, 1.5];
        live = running = true;
        music();
        a.root.focus({ preventScroll: true });
      }, true), pill(t('Finish'), () => (box.remove(), a.root.classList.remove('film'), end(t('You are over the sea')))))));
      a.body.append(box);
      flyIn([box]);
    });
  };
  const flood = new THREE.Mesh(new THREE.PlaneGeometry(90, 70, 40, 30).rotateX(-Math.PI / 2).translate(0, 0, 38), new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: 'uniform float time; varying vec3 p; void main(){ p = position; p.y += sin(p.x * 0.6 + time * 3.0) * 0.5 + sin(p.z * 0.8 - time * 4.0) * 0.45; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: `uniform float time; varying vec3 p;
      float r(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3.0 - 2.0 * f); return mix(mix(r(i), r(i + vec2(1, 0)), f.x), mix(r(i + vec2(0, 1)), r(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float f = n(p.xz * 0.6 + time) * 0.6 + n(p.xz * 2.2 - time * 1.4) * 0.5 + p.y * 0.28;
        gl_FragColor = vec4(mix(vec3(0.02, 0.32, 0.40), vec3(0.95, 0.96, 0.92), smoothstep(0.42, 0.85, f)), 1.0); }`,
  }));
  flood.visible = false;
  flood.frustumCulled = false;
  scene.add(flood);

  const V = new THREE.Vector3();
  const spin = new THREE.Vector3(0, 1, 0);
  a.loop((dt, now) => {
    time.value = now / 1000;
    if (hush > 0 && (hush -= dt) <= 0) say.style.visibility = 'hidden';
    const v = speedAt(total()) * (on.has('eagle') ? 2.3 : on.has('wind') ? 1.55 : 1) * (trip > 0 ? 0.72 : 1);
    trip = Math.max(0, trip - dt);
    safe = Math.max(0, safe - dt);
    early = Math.max(0, early - dt);
    if (live) {
      const before = total();
      const twice = on.has('jubilee') ? 2 : 1;
      clock += dt;
      points += dt * v * timesOf(purse()) * twice;
      if (corner) {
        corner.k = Math.min(1, corner.k + dt / Math.max(0.2, 5 / v));
        const k = corner.k * corner.k * (3 - 2 * corner.k);
        const w = -corner.turn * (Math.PI / 2) * k;
        V.copy(corner.from).lerp(corner.to, k).negate().applyAxisAngle(spin, -w);
        world.rotation.y = -w;
        world.position.copy(V);
        swing = -w * 1.05;
        if (corner.k === 1) {
          drop(leg);
          begun += leg.long;
          leg = next!;
          d = 3;
          swing = corner.turn * 0.9;
          corner = null;
          leg.g.position.set(0, 0, 0);
          leg.g.rotation.y = 0;
          next = leg.turn ? build(begun + leg.long, leg.turn) : null;
          if (next) join(leg, next);
          did.corners++;
          music();
        }
      } else d += dt * v;
      for (const [at, line] of LINES) if (lap === 0 && before < at && total() >= at && !told.has(at)) told.add(at), tell(t(line));
      heat = Math.max(0, heat - (dt / 7) * (1 + 0.4 * levelOfItem(purse(), 'head')));
      for (const [k, g] of on) {
        g.left -= dt;
        g.bar.style.transform = `scaleX(${Math.max(0, g.left / g.all)})`;
        if (g.left > 0 && !(k === 'eagle' && total() > 400)) continue;
        take(k);
        if (k === 'wind' || k === 'eagle') safe = 1.2;
      }
    }
    if (!corner) {
      world.rotation.y = 0;
      world.position.set(0, 0, d);
    }
    // The body: lanes, jumps and slides.
    x += Math.sign(lane * LANE - x) * Math.min(Math.abs(lane * LANE - x), dt * (LANE / 0.17));
    if (live) {
      vy -= 27 * dt;
      y += vy * dt;
      slide = Math.max(0, slide - dt);
    }

    // What he runs on, into, and off.
    let stand = 0;
    if (live && !corner) {
      for (const o of leg.things) {
        if (o.kind === 'horse' && o.at - d < 62) o.at -= dt * 7;
        if (o.passed || o.at > d + 0.35 || o.at + o.long < d - 0.3) continue;
        const wide = o.kind === 'horse' ? 0.55 : 0.98;
        if (Math.abs(x - o.lane * LANE) > wide + 0.28) continue;
        let [low, top] = TALL[o.kind];
        if (o.kind === 'ramp') top = Math.max(0, Math.min(1, (d - o.at) / o.long)) * 1.5;
        if ((o.kind === 'cart' || o.kind === 'ramp') && y >= top - 0.6) {
          stand = Math.max(stand, top);
          continue;
        }
        const head = y + (slide > 0 ? 0.85 : 1.65);
        if (y >= top - 0.12 || head <= low) continue;
        if (on.has('eagle')) continue;
        if (on.has('wind')) {
          // The wind throws it out of the way.
          o.passed = true;
          o.o.visible = false;
          puff(12, 0xd8c08a, boy.position, 1.6);
          sfx.crack();
          continue;
        }
        if (Math.abs(lane * LANE - x) > 0.25 && Math.abs(was * LANE - o.lane * LANE) > 0.1) {
          // Ran into its side: thrown back to the lane he came from.
          lane = was;
          bump();
        } else if (o.kind === 'low' && y > top - 0.45) {
          o.passed = true;
          bump();
        } else {
          o.passed = true;
          crash(o.kind === 'horse' ? t('A runaway horse ran you down') : t('You ran into it'));
        }
        break;
      }
    }
    floor = stand;
    if (live && y <= floor) {
      if (vy < -7) puff(5, 0xd8c08a), sfx.tap();
      y = floor;
      vy = 0;
      if (early > 0) (early = 0), go('up');
    }
    if (live && !corner) {
      if (leg.turn && borne() && d > leg.long - 0.5) go(leg.turn < 0 ? 'left' : 'right');
      else if (leg.turn && d > leg.long + 3.6) {
        d = leg.long + 3.6;
        safe = 0;
        puff(26, 0xe8fbff, boy.position, 2), play('splash', 1), down(t('You ran into the wall of water'));
      }
      if (!leg.turn && d > leg.long - 1) shore();
    }

    // Gold and gifts.
    for (let i = leg.rings.length - 1; i >= 0; i--) {
      const r = leg.rings[i];
      const ahead = r.at - d;
      r.o.visible = ahead > -4 && ahead < 75;
      if (!r.o.visible) continue;
      r.o.rotation.y = now / 260 + r.at;
      r.o.position.set(r.lane * LANE, r.y, -r.at);
      if (!live) continue;
      const drawn = (on.has('staff') || on.has('eagle')) && ahead < 13;
      if (drawn) {
        const k = 1 - Math.max(0, ahead) / 13;
        r.o.position.x += (x - r.o.position.x) * k;
        r.o.position.y += (y + 0.9 - r.o.position.y) * k;
      }
      if (ahead < 0.6 && ahead > -1 && (drawn || (Math.abs(r.lane * LANE - x) < 1 && Math.abs(r.y - y - 0.8) < 1.15))) {
        leg.g.remove(r.o);
        leg.rings.splice(i, 1);
        gold += on.has('jubilee') ? 2 : 1;
        points += 5 * timesOf(purse()) * (on.has('jubilee') ? 2 : 1);
        sfx.coin(gold);
        host.buzz(6);
        bag.textContent = String(gold);
      }
    }
    if (leg.gift) {
      const { gift: g } = leg;
      g.o.position.set(g.lane * LANE, 1.15 + Math.sin(now / 300) * 0.12, -g.at);
      g.o.rotation.y = now / 600;
      if (live && Math.abs(g.at - d) < 0.9 && Math.abs(g.lane * LANE - x) < 1.1) {
        leg.g.remove(g.o);
        give(g.what, lasts(purse(), g.what));
        did.gifts++;
        leg.gift = null;
        sfx.open();
        tell(t(GIFT_WORDS[g.what][0]), 2);
      }
    }
    for (const l of [leg, next]) for (const o of l?.things ?? []) {
      const ahead = o.at - (l === leg ? d : d - leg.long);
      o.o.visible = !o.passed ? ahead < 85 && ahead > -14 : o.o.visible && ahead > -14;
      if (!o.o.visible) continue;
      o.o.position.set(o.lane * LANE, 0, -o.at);
      o.run?.(now, o.at);
    }
    for (const l of [leg, next]) (l?.g.userData.fish as O[] | undefined)?.forEach((f, i) => f.position.set(0, Math.sin(now / 900 + i) * 0.15, -((now / 900) % 6) * (i ? 1 : 0.6)));

    // His run, seen from behind.
    step += dt * (running ? 5.2 + v * 0.36 : 0);
    const sin = Math.sin(step);
    const air = live && y > floor + 0.08;
    who.legs.forEach((l, i) => {
      const m = i ? -sin : sin;
      l.g.rotation.x = !running ? 0 : slide > 0 && !air ? 0.62 - i * 0.2 : air ? (i ? 0.95 : -0.55) : m * 1.05 + 0.18;
      l.low.rotation.x = !running ? 0 : slide > 0 && !air ? -0.15 - i * 0.5 : air ? -1.15 : -Math.max(0, Math.cos(step + (i ? Math.PI : 0))) * 1.6 - 0.15;
    });
    who.arms.forEach((l, i) => {
      const m = i ? sin : -sin;
      l.g.rotation.x = !running ? (film ? 2.7 : 0) : air ? 1.9 : slide > 0 ? -0.9 : m * 0.95;
      l.g.rotation.z = (i ? 1 : -1) * (air ? 0.75 : 0.14);
      l.low.rotation.x = running ? 1.35 : 0.2;
    });
    if (!film) boy.rotation.x = slide > 0 && !air ? 0.95 * Math.min(1, slide * 8) : trip > 0 ? -0.35 : -0.13;
    boy.rotation.z = (x - lane * LANE) * 0.13;
    boy.rotation.y = (x - lane * LANE) * 0.2;
    boy.position.set(x, y + (slide > 0 && !air ? -0.3 * Math.min(1, slide * 8) : air || !running ? 0 : Math.abs(Math.cos(step)) * 0.075), slide > 0 && !air ? 0.4 : 0);
    if (borne()) boy.position.y += (on.has('eagle') ? 2.6 : 0.5) + Math.sin(now / 120) * 0.08;
    who.trunk.rotation.y = running ? sin * 0.14 : 0;
    who.cloth.forEach((c, i) => (c.rotation.x = -0.75 - v * 0.022 - Math.sin(now / 90 + i) * 0.22));
    who.tails.forEach((c, i) => (c.rotation.x = -0.8 - Math.sin(now / 80 + i * 2) * 0.3));
    if (live && !air && Math.random() < dt * 14) puff(1, 0xcdb783, boy.position, 0.4);
    if (on.has('cloud') && Math.random() < dt * 40) puff(1, 0xffffff, V.copy(boy.position).add(new THREE.Vector3(0, 0.6, 1.2)), 1.6);
    if (borne() && Math.random() < dt * 40) puff(1, 0x9af0ff, V.copy(boy.position).add(new THREE.Vector3(0, 0.6, 0.6)), 2);

    for (let i = dust.length - 1; i >= 0; i--) {
      const p = dust[i];
      p.life -= dt * 1.9;
      p.o.position.addScaledVector(p.v, dt);
      p.o.scale.setScalar(2.2 - p.life);
      (p.o.material as THREE.MeshBasicMaterial).opacity = Math.max(0, p.life * 0.6);
      if (p.life <= 0) scene.remove(p.o), (p.o.material as THREE.Material).dispose(), dust.splice(i, 1);
    }

    // The light, the road's sway, the pillar.
    const morning = lap ? 1 : Math.max(0, Math.min(1, (total() - 1000) / 950));
    dawn.value += (morning - dawn.value) * Math.min(1, dt);
    fog.color.copy(NIGHT).lerp(MORNING, dawn.value);
    moon.color.set(0xbfe4ff).lerp(new THREE.Color(0xffd9a0), dawn.value);
    moon.intensity = 1.7 + dawn.value;
    const near = leg.long - d;
    const sway = leg.turn && near < 75 ? 0 : Math.sin(total() / 95) * 0.0016;
    bend.value.x += (sway - bend.value.x) * Math.min(1, dt * 1.6);
    if (!corner) swing *= 1 - Math.min(1, dt * 2.2);
    const lead = leg.turn && near < 60 ? leg.turn * (1 - near / 60) * 16 : 0;
    pillar.position.x += (Math.sin(swing) * 90 + lead - pillar.position.x) * Math.min(1, dt * 6);
    flame.position.x = pillar.position.x * 0.4;
    turnSign.classList.toggle('on', live && !corner && !!leg.turn && near < v * 1.5 && near > -3.6);
    turnSign.classList.toggle('now', near < 7.5);
    turnSign.style.scale = `${leg.turn || 1} 1`;

    far.textContent = String(Math.round(points));
    quake *= 0.9;
    if (!film || !live && !a.root.classList.contains('film')) {
      chase(now, live || film ? 13 - heat * 9.2 : 7);
      if (tent) {
        // By the camp: face on, the chariots coming up far behind.
        const tall = camera.aspect < 1;
        camera.position.set(0, 1.35, tall ? -4.1 : -3.6);
        camera.lookAt(0, tall ? 0.62 : 0.8, 0);
        boy.rotation.y = Math.sin(now / 1900) * 0.35;
        boy.rotation.x = 0;
        chase(now, 26 + Math.sin(now / 2600) * 3);
      } else if (intro < 1) {
        // First the chariots, face on; then round behind him.
        intro = Math.min(1, intro + dt / (host.calm ? 0.1 : 2.6));
        const k = ease(Math.max(0, (intro - 0.55) / 0.45));
        const w = Math.PI * (1 - k);
        camera.position.set(Math.sin(w) * 5 + (1 - k) * 0.5, 1.35 + k * 2.3, Math.cos(w) * 5.5);
        camera.lookAt(0, 1.2, -k * 6 + (1 - k) * 3);
        chase(now, 9.5 - intro * 4);
        if (intro === 1) live = true;
      } else {
        const tall = camera.aspect < 1 ? 1 : 0.82;
        const up = 3.55 * tall + y * 0.55;
        camera.position.x += (x * 0.72 - camera.position.x) * Math.min(1, dt * 9);
        camera.position.y += (up - camera.position.y) * Math.min(1, dt * 9);
        camera.position.z = 5.5 * tall - heat * 0.2;
        camera.lookAt(camera.position.x * 0.94, 1.55 + y * 0.35, -5.5);
      }
    }
    film?.(dt, now);
    if (quake > 0.002) {
      camera.position.x += (Math.random() - 0.5) * quake * 2;
      camera.position.y += (Math.random() - 0.5) * quake * 2;
    }
    const wide = (camera.aspect < 1 ? 68 : 54) + (borne() ? 12 : 0) + Math.min(8, total() / 250);
    camera.fov += (wide - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
  });
  home();
  a.onEnd(() => {
    for (const m of [clay, ringGold, water, seabed, ...fishSkin]) m.dispose();
    for (const m of Object.values(LOOK).flat()) m.geometry.dispose();
  });
}
