// The animals of the ark, each made of a few shapes, and the ark itself.
import { hinge, limb, mat, melt, put, THREE } from '../three';

type O = THREE.Object3D;
export const KINDS = ['lion', 'elephant', 'giraffe', 'zebra', 'sheep', 'camel', 'bear', 'hippo', 'deer', 'rabbit', 'tortoise', 'ostrich'] as const;
export type Kind = (typeof KINDS)[number];
const clay = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
/** Parts as one mesh. The material is shared, so it is never thrown away with a scene. */
export function solid(...kids: O[]) {
  const g = new THREE.Group();
  g.add(...kids);
  return melt(g, clay);
}
const ball = (r: number, c: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const o = put(new THREE.SphereGeometry(r, 16, 12), mat(c), x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
};
interface Build {
  color: number;
  /** Belly, half its length and its girth. */
  long: number;
  fat: number;
  leg: number;
  legR: number;
  neck: number;
  /** How far the neck leans forward. */
  lean: number;
  head: number;
  snout: number;
  snoutColor: number;
  ears: number;
  hoof: number;
}
const B: Record<Exclude<Kind, 'tortoise' | 'ostrich'>, Build> = {
  lion: { color: 0xd9a04c, long: 0.5, fat: 0.33, leg: 0.6, legR: 0.1, neck: 0.12, lean: 0.25, head: 0.27, snout: 0.16, snoutColor: 0xf2d9a8, ears: 0.09, hoof: 0xd9a04c },
  elephant: { color: 0x8d97a3, long: 0.55, fat: 0.62, leg: 0.72, legR: 0.2, neck: 0.05, lean: 0.3, head: 0.42, snout: 0, snoutColor: 0x8d97a3, ears: 0, hoof: 0xe8e0d0 },
  giraffe: { color: 0xf0c265, long: 0.42, fat: 0.34, leg: 1.05, legR: 0.08, neck: 1.35, lean: 0.4, head: 0.18, snout: 0.13, snoutColor: 0xf6dfae, ears: 0.08, hoof: 0x5b3a22 },
  zebra: { color: 0xf4f1ea, long: 0.5, fat: 0.33, leg: 0.72, legR: 0.08, neck: 0.48, lean: 0.4, head: 0.19, snout: 0.14, snoutColor: 0x3a3532, ears: 0.09, hoof: 0x2a2522 },
  sheep: { color: 0xfaf5ea, long: 0.32, fat: 0.36, leg: 0.4, legR: 0.065, neck: 0.08, lean: 0.25, head: 0.19, snout: 0.12, snoutColor: 0x4a3a30, ears: 0.08, hoof: 0x4a3a30 },
  camel: { color: 0xcf9a5c, long: 0.5, fat: 0.36, leg: 0.92, legR: 0.09, neck: 0.72, lean: 0.62, head: 0.19, snout: 0.15, snoutColor: 0xdcb27c, ears: 0.06, hoof: 0x8a6238 },
  bear: { color: 0x6b4327, long: 0.42, fat: 0.5, leg: 0.46, legR: 0.16, neck: 0.05, lean: 0.3, head: 0.32, snout: 0.17, snoutColor: 0xc79a6c, ears: 0.1, hoof: 0x3a2414 },
  hippo: { color: 0x9a7f92, long: 0.55, fat: 0.55, leg: 0.32, legR: 0.17, neck: 0.02, lean: 0.4, head: 0.36, snout: 0.3, snoutColor: 0xb898ab, ears: 0.06, hoof: 0x6a5564 },
  deer: { color: 0xb9743c, long: 0.42, fat: 0.27, leg: 0.74, legR: 0.055, neck: 0.42, lean: 0.35, head: 0.17, snout: 0.11, snoutColor: 0xf0dcc0, ears: 0.1, hoof: 0x3a2414 },
  rabbit: { color: 0xd8c6b0, long: 0.12, fat: 0.26, leg: 0.16, legR: 0.07, neck: 0.03, lean: 0.2, head: 0.2, snout: 0.08, snoutColor: 0xffffff, ears: 0, hoof: 0xd8c6b0 },
};
export interface Creature {
  g: THREE.Group;
  kind: Kind;
  head: O;
  tall: number;
  /** Walking, at [k] of its full step; 0 stands. */
  walk(now: number, k: number): void;
}
const eyes = (x: number, y: number, z: number, r = 0.045) => [-1, 1].flatMap((d) => [ball(r, 0xffffff, d * x, y, z), ball(r * 0.6, 0x17100c, d * (x + r * 0.15), y, z - r * 0.62)]);

/** An animal looking toward -z, its feet on the ground. */
export function creature(kind: Kind): Creature {
  const g = new THREE.Group();
  let legs: O[] = [];
  let head: O;
  let tall: number;
  if (kind === 'tortoise') {
    const shell = put(new THREE.SphereGeometry(0.46, 20, 12, 0, 6.3, 0, 1.6), mat(0x7c8a3c), 0, 0.2, 0);
    shell.scale.set(1, 0.85, 1.2);
    const plates = [[0, 0.6, 0], [0, 0.49, 0.32], [0, 0.49, -0.32], [0.28, 0.46, 0.12], [-0.28, 0.46, 0.12], [0.26, 0.45, -0.18], [-0.26, 0.45, -0.18]].map(([x, y, z]) => ball(0.13, 0xb6a24a, x, y - 0.06, z, 1, 0.5, 1));
    g.add(solid(shell, ball(0.45, 0xd9c98a, 0, 0.19, 0, 1.06, 0.25, 1.26), ...plates));
    head = hinge(0, 0.26, -0.5, solid(limb(0.09, mat(0x9aa85a), [0, 0, 0.1], [0, 0.14, -0.16]), ball(0.15, 0x9aa85a, 0, 0.2, -0.24), ...eyes(0.08, 0.25, -0.34, 0.035)));
    legs = [[-0.34, -0.3], [0.34, -0.3], [-0.34, 0.32], [0.34, 0.32]].map(([x, z]) => hinge(x, 0.22, z, solid(limb(0.09, mat(0x9aa85a), [0, 0, 0], [0, -0.13, 0]))));
    tall = 0.7;
  } else if (kind === 'ostrich') {
    g.add(solid(ball(0.42, 0x2c2630, 0, 1.18, 0.05, 0.9, 0.85, 1.15), ...[-0.12, 0, 0.12].map((x) => ball(0.17, 0xf6f0ea, x, 1.32, 0.52, 1, 1, 1.2)), ball(0.2, 0xf6f0ea, 0.36, 1.18, 0.2, 0.5, 0.7, 1.2), ball(0.2, 0xf6f0ea, -0.36, 1.18, 0.2, 0.5, 0.7, 1.2)));
    head = hinge(0, 1.35, -0.32, solid(limb(0.06, mat(0xe8a89a), [0, 0, 0], [0, 0.8, -0.16]), ball(0.13, 0xe8a89a, 0, 0.9, -0.2), put(new THREE.ConeGeometry(0.06, 0.2, 8).rotateX(-Math.PI / 2), mat(0xe58a3c), 0, 0.88, -0.38), ...eyes(0.08, 0.95, -0.28, 0.04)));
    legs = [-0.16, 0.16].map((x) => hinge(x, 0.95, 0.05, solid(ball(0.13, 0xe8a89a, 0, -0.08, 0, 0.8, 1.3, 0.8), limb(0.04, mat(0xe8a89a), [0, -0.1, 0], [0, -0.88, 0.02]), put(new THREE.BoxGeometry(0.1, 0.05, 0.24), mat(0xd58a78), 0, -0.93, -0.05))));
    tall = 2.4;
  } else {
    const b = B[kind];
    const y = b.leg + b.fat * 0.72;
    const parts: O[] = [put(new THREE.CapsuleGeometry(b.fat, b.long, 8, 18).rotateX(Math.PI / 2), mat(b.color), 0, y, 0)];
    const far = b.long / 2 + b.fat * 0.55;
    if (kind === 'sheep') for (let i = 0; i < 26; i++) parts.push(ball(0.13 + (i % 3) * 0.02, i % 4 ? 0xfaf5ea : 0xece4d4, Math.sin(i * 2.4) * 0.27, y + Math.cos(i * 2.4) * 0.24, ((i / 26) - 0.5) * 0.95));
    if (kind === 'camel') parts.push(ball(0.27, 0xc08a4c, 0, y + 0.38, 0.05, 0.85, 1.15, 1), ball(0.12, 0x8a5a30, 0, y + 0.66, 0.05));
    if (kind === 'giraffe') for (let i = 0; i < 18; i++) parts.push(ball(0.085, 0xa8622c, Math.sin(i * 2.1) * b.fat * 0.9, y + Math.cos(i * 2.1) * b.fat * 0.86, ((i / 18) - 0.5) * 0.85, 1, 1, 1));
    if (kind === 'zebra') for (let i = 0; i < 6; i++) parts.push(put(new THREE.TorusGeometry(b.fat + 0.004, 0.028, 6, 22), mat(0x201c1a), 0, y, -0.36 + i * 0.145));
    if (kind === 'bear' || kind === 'elephant') parts.push(ball(b.fat * 0.96, b.color, 0, y + b.fat * 0.12, -b.long * 0.4));
    // Tails.
    if (kind === 'lion') parts.push(limb(0.035, mat(b.color), [0, y + 0.1, far + 0.05], [0, y - 0.1, far + 0.5]), ball(0.08, 0x6b3418, 0, y - 0.1, far + 0.54));
    else if (kind === 'rabbit') parts.push(ball(0.1, 0xffffff, 0, y - 0.02, 0.32));
    else if (kind === 'sheep' || kind === 'bear' || kind === 'deer') parts.push(ball(0.09, kind === 'deer' ? 0xfff4e2 : b.color, 0, y + 0.08, far + 0.12));
    else parts.push(limb(0.03, mat(b.color), [0, y + 0.14, far], [0, y - 0.32, far + 0.2]), ball(0.055, b.hoof, 0, y - 0.35, far + 0.21));
    g.add(solid(...parts));
    // Neck and head swing together from the shoulders.
    const nz = -b.neck * b.lean;
    const hy = b.neck + b.head * 0.55;
    const hz = nz - b.head * 0.55;
    const h: O[] = [limb(Math.max(b.legR * 1.25, b.head * 0.62), mat(b.color), [0, -0.12, 0.08], [0, b.neck, nz]), ball(b.head, b.color, 0, hy, hz, 0.92, 0.95, 1.05), ...eyes(b.head * 0.55, hy + b.head * 0.28, hz - b.head * 0.82, Math.max(0.035, b.head * 0.17))];
    if (b.snout) h.push(ball(b.snout, b.snoutColor, 0, hy - b.head * 0.32, hz - b.head * 0.95, 1, 0.85, 1.25), ball(b.snout * 0.3, 0x2a1a14, 0, hy - b.head * 0.18, hz - b.head * 0.95 - b.snout * 1.12, 1.3, 0.8, 0.8));
    if (b.ears) for (const d of [-1, 1]) h.push(ball(b.ears, b.color, d * b.head * 0.78, hy + b.head * 0.78, hz + b.head * 0.1, 0.8, 1.2, 0.5));
    if (kind === 'lion') for (let i = 0; i < 13; i++) h.push(ball(0.145, i % 2 ? 0x8a451c : 0xa3561f, Math.sin(i * 0.483) * 0.29, hy + Math.cos(i * 0.483) * 0.29, hz + 0.1, 1, 1, 0.8));
    if (kind === 'elephant') {
      let last: [number, number, number] = [0, hy - 0.12, hz - 0.36];
      for (let i = 1; i < 7; i++) {
        const p: [number, number, number] = [0, hy - 0.12 - i * 0.14, hz - 0.36 - Math.sin(i * 0.6) * 0.16];
        h.push(limb(0.135 - i * 0.012, mat(0x86909c), last, p));
        last = p;
      }
      for (const d of [-1, 1]) h.push(ball(0.36, 0x7d8793, d * 0.52, hy + 0.05, hz + 0.18, 0.95, 1.15, 0.2), ball(0.26, 0xc9a3a3, d * 0.54, hy + 0.03, hz + 0.13, 0.9, 1.1, 0.2), limb(0.045, mat(0xfff8e8), [d * 0.2, hy - 0.2, hz - 0.32], [d * 0.25, hy - 0.34, hz - 0.66]));
    }
    if (kind === 'rabbit') for (const d of [-1, 1]) h.push(ball(0.075, b.color, d * 0.08, hy + 0.34, hz + 0.04, 0.8, 2.9, 0.5), ball(0.045, 0xe8a8a0, d * 0.08, hy + 0.34, hz, 0.8, 3.2, 0.5));
    if (kind === 'giraffe') {
      for (const d of [-1, 1]) h.push(limb(0.025, mat(b.color), [d * 0.07, hy + 0.14, hz + 0.02], [d * 0.08, hy + 0.32, hz + 0.02]), ball(0.045, 0x5b3a22, d * 0.08, hy + 0.35, hz + 0.02));
      for (let i = 0; i < 8; i++) h.push(ball(0.075, 0xa8622c, (i % 2 ? 1 : -1) * 0.09, 0.1 + i * 0.15, nz * (i / 8) + (i % 3 ? 0.04 : -0.05)));
    }
    if (kind === 'zebra') {
      for (let i = 0; i < 4; i++) h.push(put(new THREE.TorusGeometry(0.135, 0.022, 6, 16).rotateX(Math.PI / 2 - 0.4), mat(0x201c1a), 0, 0.08 + i * 0.12, nz * (i / 4) + 0.02));
      for (let i = 0; i < 6; i++) h.push(put(new THREE.BoxGeometry(0.05, 0.15, 0.1), mat(i % 2 ? 0xf4f1ea : 0x201c1a), 0, 0.12 + i * 0.09, nz * (i / 6) + 0.17));
    }
    if (kind === 'deer') for (const d of [-1, 1]) h.push(limb(0.022, mat(0xead9b8), [d * 0.07, hy + 0.12, hz + 0.05], [d * 0.2, hy + 0.5, hz + 0.1]), limb(0.018, mat(0xead9b8), [d * 0.14, hy + 0.32, hz + 0.08], [d * 0.05, hy + 0.5, hz]), limb(0.018, mat(0xead9b8), [d * 0.18, hy + 0.42, hz + 0.09], [d * 0.34, hy + 0.55, hz + 0.05]));
    head = hinge(0, y + b.fat * 0.35, -far + b.fat * 0.2, solid(...h));
    legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => hinge(x * b.fat * 0.58, b.leg + 0.05, z * (b.long / 2 + b.fat * 0.12), solid(limb(b.legR, mat(b.color), [0, 0, 0], [0, -b.leg + b.legR + 0.02, 0]), ball(b.legR * 1.12, b.hoof, 0, -b.leg + b.legR * 0.6, -0.02, 1, 0.7, 1.15))));
    tall = y + b.fat + b.neck + b.head * 1.2;
  }
  g.add(head, ...legs);
  return {
    g,
    kind,
    head,
    tall,
    walk(now, k) {
      const hop = kind === 'rabbit';
      const w = now / (kind === 'elephant' || kind === 'hippo' ? 150 : kind === 'tortoise' ? 190 : 105);
      legs.forEach((l, i) => (l.rotation.x = Math.sin(w + (hop ? 0 : i % 3 ? Math.PI : 0)) * 0.55 * k));
      head.rotation.x = Math.sin(w) * 0.06 * k + Math.sin(now / 900 + tall) * 0.05;
      g.position.y = Math.abs(Math.sin(w)) * (hop ? 0.34 : 0.05) * k;
    },
  };
}

/** The ark, bow toward -z, its waterline at 0; about 11 long. */
export function arkModel(): THREE.Mesh {
  const hull = put(new THREE.SphereGeometry(1, 34, 14, 0, 6.3, Math.PI / 2, Math.PI / 2), mat(0x8a5a30), 0, 1.15, 0);
  hull.scale.set(2.35, 2.1, 5.6);
  const bands = [0, 0.3, 0.58, 0.8].map((k, i) => {
    const r = Math.sqrt(1 - k * k);
    const o = put(new THREE.TorusGeometry(1, 0.018, 5, 50).rotateX(Math.PI / 2), mat(i ? 0x5f3a1c : 0xd29a5a), 0, 1.15 - k * 2.1, 0);
    o.scale.set(2.36 * r, 5, 5.62 * r);
    return o;
  });
  const deck = put(new THREE.CylinderGeometry(1, 1, 0.1, 34), mat(0xb98247), 0, 1.15, 0);
  deck.scale.set(2.3, 1, 5.5);
  const roof = new THREE.Shape([new THREE.Vector2(-1.75, 0), new THREE.Vector2(1.75, 0), new THREE.Vector2(0, 1.05)]);
  const cap = put(new THREE.ExtrudeGeometry(roof, { depth: 6.7, bevelEnabled: false }), mat(0x7a3f22), 0, 2.62, -3.35);
  const windows = Array.from({ length: 6 }, (_, i) => -2.4 + i * 0.96).flatMap((z) => [-1, 1].map((d) => put(new THREE.BoxGeometry(0.08, 0.42, 0.42), mat(0xffd98a, { emissive: 0xffb040 }), d * 1.41, 2, z)));
  const posts = Array.from({ length: 15 }, (_, i) => -4.2 + i * 0.6).flatMap((z) => [-1, 1].map((d) => put(new THREE.BoxGeometry(0.09, 0.42, 0.09), mat(0x5f3a1c), d * 2.28 * Math.sqrt(1 - (z / 5.6) ** 2), 1.38, z)));
  return solid(hull, ...bands, deck, put(new THREE.BoxGeometry(2.75, 1.5, 6.1), mat(0xa8713a), 0, 1.92, 0), ...[-2.6, -1.3, 0, 1.3, 2.6].map((z) => put(new THREE.BoxGeometry(2.86, 1.5, 0.12), mat(0x6f4522), 0, 1.92, z)), cap, ...windows, ...posts, put(new THREE.BoxGeometry(0.12, 1.1, 1.1), mat(0x5a3418), 2.24, 0.75, 0.4));
}

/** The sea: one wave for the picture and the same for what floats on it. */
export const SEA = `float sea(vec2 p, float t){ return sin(p.x * 0.32 + t * 1.1) * 0.55 + sin(p.y * 0.24 + t * 1.5 + p.x * 0.08) * 0.75 + sin(p.x * 0.7 - p.y * 0.55 + t * 2.1) * 0.2; }`;
export const seaAt = (x: number, z: number, t: number) => Math.sin(x * 0.32 + t * 1.1) * 0.55 + Math.sin(z * 0.24 + t * 1.5 + x * 0.08) * 0.75 + Math.sin(x * 0.7 - z * 0.55 + t * 2.1) * 0.2;
export function ocean(deep: number, light: number, foam = 0.6) {
  const u = { time: { value: 0 }, rough: { value: 1 }, off: { value: new THREE.Vector2() }, deep: { value: new THREE.Color(deep) }, light: { value: new THREE.Color(light) }, far: { value: new THREE.Color() }, foam: { value: foam } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(190, 190, 120, 120).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `uniform float time, rough; uniform vec2 off; varying vec2 w; varying float up; varying float dist; ${SEA}
      void main(){ vec3 p = position; w = p.xz + off; up = sea(w, time) * rough; p.y += up; vec4 m = modelViewMatrix * vec4(p, 1.0); dist = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `uniform float time, rough, foam; uniform vec3 deep, light, far; varying vec2 w; varying float up; varying float dist; ${SEA}
      float r(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3.0 - 2.0 * f); return mix(mix(r(i), r(i + vec2(1, 0)), f.x), mix(r(i + vec2(0, 1)), r(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float e = 0.35; vec3 nor = normalize(vec3((sea(w, time) - sea(w + vec2(e, 0.0), time)) * rough, e, (sea(w, time) - sea(w + vec2(0.0, e), time)) * rough));
        nor.xz += (vec2(n(w * 1.7 + time), n(w * 1.9 - time * 0.8)) - 0.5) * 0.35;
        float lit = clamp(dot(normalize(nor), normalize(vec3(0.3, 0.75, -0.6))), 0.0, 1.0);
        vec3 c = mix(deep, light, lit * 0.62 + up * 0.13);
        float f = smoothstep(0.62, 1.0, n(w * 0.9 + time * 0.3) * 0.62 + n(w * 3.1 - time * 0.5) * 0.3 + up * 0.17 * rough);
        c = mix(c, vec3(0.92, 0.97, 1.0), f * foam) + pow(lit, 26.0) * light * 0.9;
        gl_FragColor = vec4(mix(c, far, 1.0 - exp(-dist * dist * 0.00045)), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return { mesh, u };
}
/** A sky from the horizon up; both ends can be changed while it is shown. */
export function heavens(low: number, high: number) {
  const u = { low: { value: new THREE.Color(low) }, high: { value: new THREE.Color(high) }, flash: { value: 0 }, bow: { value: 0 }, clouds: { value: 0.5 }, time: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(105, 28, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: u,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 low, high; uniform float flash, bow, clouds, time; varying vec3 p;
      float r(vec2 v){ return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3.0 - 2.0 * f); return mix(mix(r(i), r(i + vec2(1, 0)), f.x), mix(r(i + vec2(0, 1)), r(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        float y = max(p.y, 0.0);
        vec3 c = mix(low, high, smoothstep(0.0, 0.55, y));
        vec2 v = p.xz / (y + 0.16);
        float k = n(v * 1.3 + time * 0.05) * 0.6 + n(v * 3.1 - time * 0.04) * 0.4;
        c = mix(c, low * 1.18 + 0.05, smoothstep(0.42, 0.78, k) * clouds * smoothstep(0.0, 0.14, y));
        // The bow in the cloud.
        float a = length(vec2(p.x, p.y + 0.12)) - 0.62;
        float in1 = a / 0.13;
        if (in1 > 0.0 && in1 < 1.0 && p.z < 0.0) { vec3 h = clamp(abs(mod((1.0 - in1) * 4.6 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); c = mix(c, h, bow * 0.85 * sin(in1 * 3.14)); }
        gl_FragColor = vec4(c + flash, 1.0);
      }`,
  }));
  return { mesh, u };
}
