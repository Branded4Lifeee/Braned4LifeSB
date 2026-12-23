// Who can run: each is built from a few shapes, with their own clothes and load.
import { hinge, limb, mat, put, THREE, turned } from '../three';

type O = THREE.Object3D;
type One = (...kids: O[]) => THREE.Mesh;
interface Look {
  skin: number;
  robe: number;
  trim: number;
  cloth: number;
  band: number;
  long?: boolean;
  tall?: number;
  hair?: number;
  beard?: number;
  load: 'dough' | 'jar' | 'staff' | 'bag' | 'drum' | 'grapes';
}
export const LOOKS: Record<string, Look> = {
  eli: { skin: 0xb9794a, robe: 0xf2e2c4, trim: 0xd23b2a, cloth: 0x2b6fc4, band: 0xf4c542, load: 'dough' },
  naomi: { skin: 0xc58a5c, robe: 0x2f9a86, trim: 0xf7c95a, cloth: 0xe85d75, band: 0xffe7b0, long: true, tall: 0.95, load: 'jar' },
  shua: { skin: 0x9c6440, robe: 0xa9865a, trim: 0x5b3a22, cloth: 0xefe6d2, band: 0x8a4b2a, beard: 0xe9e4da, tall: 1.06, load: 'staff' },
  khepri: { skin: 0x8a5433, robe: 0xfaf6ea, trim: 0x1f7fb8, cloth: 0x161215, band: 0xf0b32c, hair: 0x161215, load: 'bag' },
  miriam: { skin: 0xb9794a, robe: 0x7a2fa0, trim: 0xffc94a, cloth: 0xf6e9ff, band: 0xffc94a, long: true, tall: 1.03, load: 'drum' },
  caleb: { skin: 0xa86a40, robe: 0xc9402c, trim: 0x2f2a26, cloth: 0x3a7d44, band: 0xf0e2c0, beard: 0x2a1a10, tall: 1.05, load: 'grapes' },
};

export interface Runner {
  body: THREE.Group;
  trunk: THREE.Group;
  cloth: O[];
  tails: O[];
  arms: { g: O; low: O }[];
  legs: { g: O; low: O }[];
}
export function makeRunner(name: string, one: One): Runner {
  const l = LOOKS[name] ?? LOOKS.eli;
  const [skin, robe, trim, head] = [mat(l.skin), mat(l.robe), mat(l.trim), mat(l.cloth)];
  const body = new THREE.Group();
  const trunk = new THREE.Group();
  trunk.position.y = 0.82;
  const coat = turned(l.long ? [[0.37, -0.4], [0.3, -0.1], [0.25, 0.12], [0.235, 0.32], [0.26, 0.5], [0.12, 0.62]] : [[0.33, -0.16], [0.27, 0.1], [0.24, 0.32], [0.27, 0.5], [0.12, 0.62]], robe);
  coat.scale.z = 0.76;
  const hoop = (r: number, y: number, m: THREE.Material) => {
    const o = put(new THREE.TorusGeometry(r, 0.022, 6, 22).rotateX(Math.PI / 2), m, 0, y, 0);
    o.scale.z = 0.78;
    return o;
  };
  const sash = put(new THREE.CylinderGeometry(0.262, 0.275, 0.11, 18), trim, 0, 0.14, 0);
  sash.scale.z = 0.8;
  const strap = mat(0x8f5f33);
  const straps = [limb(0.03, strap, [-0.2, 0.55, 0.05], [0.18, 0.2, 0.2]), limb(0.03, strap, [0.2, 0.55, 0.05], [-0.12, 0.2, 0.2])];
  const load: O[] = [];
  if (l.load === 'dough' || l.load === 'bag') {
    const b = put(new THREE.SphereGeometry(0.21, 14, 12), mat(l.load === 'bag' ? 0xb98235 : 0xd9a45c), 0.03, 0.42, 0.25);
    b.scale.set(1.15, l.load === 'bag' ? 1.15 : 0.92, 0.8);
    load.push(b, ...straps);
  } else if (l.load === 'jar') {
    load.push(Object.assign(turned([[0.02, 0], [0.13, 0.05], [0.2, 0.2], [0.17, 0.36], [0.08, 0.44], [0.1, 0.5]], mat(0xc4663a)), { castShadow: true }), hoop(0.19, 0.42, mat(0xf0d9a8)), ...straps);
    load[0].position.set(0, 0.2, 0.3);
    load[1].position.z = 0.3;
  } else if (l.load === 'staff') {
    load.push(limb(0.028, strap, [-0.34, -0.3, 0.24], [0.3, 1.05, 0.24]), put(new THREE.TorusGeometry(0.1, 0.028, 6, 14, 3.7), strap, 0.24, 1.12, 0.24));
  } else if (l.load === 'drum') {
    const rim = put(new THREE.TorusGeometry(0.24, 0.04, 8, 26), mat(0xc98a3a), 0, 0.36, 0.26);
    const face = put(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 26).rotateX(Math.PI / 2), mat(0xfbeed2), 0, 0.36, 0.26);
    load.push(rim, face, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => put(new THREE.SphereGeometry(0.035, 8, 6), mat(0xffd257), Math.cos(i * 0.785) * 0.26, 0.36 + Math.sin(i * 0.785) * 0.26, 0.29)));
  } else {
    load.push(limb(0.03, strap, [-0.45, 0.62, 0.22], [0.45, 0.62, 0.22]), ...Array.from({ length: 16 }, (_, i) => put(new THREE.SphereGeometry(0.075, 8, 7), mat(i % 3 ? 0x5a2a8a : 0x7d46b4), ((i % 4) - 1.5) * 0.09 * (1 - Math.floor(i / 4) * 0.2), 0.52 - Math.floor(i / 4) * 0.1, 0.24 + (i % 2) * 0.05)));
  }
  const top: O[] = l.hair !== undefined
    ? [put(new THREE.SphereGeometry(0.215, 18, 12, 0, 6.3, 0, 1.9), mat(l.hair), 0, 0.84, 0.015), put(new THREE.CylinderGeometry(0.2, 0.235, 0.24, 16, 1, true, -1.9, 3.8), mat(l.hair, { side: THREE.DoubleSide }), 0, 0.72, 0.02)]
    : [put(new THREE.SphereGeometry(0.215, 18, 12, 0, 6.3, 0, 1.75), head, 0, 0.84, 0.01)];
  const band = put(new THREE.TorusGeometry(0.21, 0.028, 6, 20).rotateX(Math.PI / 2 + 0.12), mat(l.band), 0, 0.88, 0);
  const dark = mat(0x2a1a12);
  const face: O[] = [-0.07, 0.07].flatMap((x) => [put(new THREE.SphereGeometry(0.026, 8, 6), mat(0xffffff), x, 0.83, -0.2), put(new THREE.SphereGeometry(0.016, 6, 5), dark, x, 0.83, -0.221), limb(0.009, dark, [x - 0.03, 0.885, -0.2], [x + 0.03, 0.89, -0.2])]);
  face.push(put(new THREE.ConeGeometry(0.026, 0.07, 6), skin, 0, 0.79, -0.215), put(new THREE.TorusGeometry(0.045, 0.011, 5, 12, 2.4).rotateZ(Math.PI + 0.37), mat(0x7a2c1e), 0, 0.765, -0.205));
  if (l.beard !== undefined) {
    const b = put(new THREE.SphereGeometry(0.15, 12, 10), mat(l.beard), 0, 0.69, -0.09);
    b.scale.set(1, 1.15, 0.85);
    face.push(b);
  }
  trunk.add(one(coat, hoop(l.long ? 0.36 : 0.31, l.long ? -0.36 : -0.09, trim), hoop(0.262, 0.4, head), hoop(0.25, 0.5, head), sash, ...load, put(new THREE.SphereGeometry(0.19, 16, 12), skin, 0, 0.82, -0.03), ...face, ...top, band));
  const flap = (w: number, h: number, c: number) => one(put(new THREE.BoxGeometry(w, h, 0.03), mat(c), 0, -h / 2, 0));
  const cloth = [-0.1, 0, 0.1].map((x) => hinge(x, 0.8, 0.17, flap(0.115, l.hair === undefined ? (l.long ? 0.48 : 0.36) : 0.2, l.cloth)));
  const tails = [-0.05, 0.05].map((x) => hinge(x, 0.12, 0.22, flap(0.075, 0.34, l.trim)));
  trunk.add(...cloth, ...tails);
  const arms = [-1, 1].map((d) => {
    const low = hinge(0, -0.27, 0, one(limb(0.052, skin, [0, 0, 0], [0, -0.22, 0]), put(new THREE.SphereGeometry(0.066, 10, 8), skin, 0, -0.27, 0)));
    const g = hinge(d * 0.29, 0.5, 0, one(limb(0.085, robe, [0, 0, 0], [0, -0.17, 0]), limb(0.056, skin, [0, -0.15, 0], [0, -0.27, 0])), low);
    trunk.add(g);
    return { g, low };
  });
  const legs = [-1, 1].map((d) => {
    const low = hinge(0, -0.38, 0, one(limb(0.066, skin, [0, 0, 0], [0, -0.3, 0]), put(new THREE.BoxGeometry(0.13, 0.08, 0.28), mat(0x6b3f1e), 0, -0.38, -0.05)));
    const g = hinge(d * 0.13, 0.82, 0, one(limb(0.092, skin, [0, 0, 0], [0, -0.34, 0]), limb(0.12, robe, [0, 0, 0], [0, -0.14, 0])), low);
    return { g, low };
  });
  body.add(trunk, ...legs.map((x) => x.g));
  body.scale.setScalar(l.tall ?? 1);
  return { body, trunk, cloth, tails, arms, legs };
}
