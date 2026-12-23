// What the two 3D places share: the picture, the light, and what a tap hits.
import * as THREE from 'three';
import { h, type Arena } from './kit';

export { THREE };
export interface Stage3 {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  /** What is under a place on the screen, among [list]. */
  hit(x: number, y: number, list: THREE.Object3D[]): THREE.Object3D | null;
  /** Where a thing is on the screen. */
  spot(o: THREE.Object3D): { x: number; y: number };
}
export function stage3(a: Arena, fog: number, thick: number, shadows = false): Stage3 | null {
  const canvas = h('canvas', { class: 'sheet' });
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1));
  a.body.prepend(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(fog);
  scene.fog = new THREE.FogExp2(fog, thick);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 120);
  const fit = () => {
    const [w, hh] = [a.body.clientWidth, a.body.clientHeight];
    renderer.setSize(w, hh, false);
    camera.aspect = w / hh;
    camera.fov = w < hh ? 70 : 52;
    camera.updateProjectionMatrix();
  };
  fit();
  a.on(window, 'resize', fit);
  a.loop(() => renderer.render(scene, camera));
  a.onEnd(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
        (x as THREE.MeshStandardMaterial).map?.dispose();
        x.dispose();
      }
    });
    renderer.dispose();
    renderer.forceContextLoss();
  });
  const ray = new THREE.Raycaster();
  return {
    scene,
    camera,
    canvas,
    hit(x, y, list) {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
      let o: THREE.Object3D | null = ray.intersectObjects(list, true)[0]?.object ?? null;
      while (o && !list.includes(o)) o = o.parent;
      return o;
    },
    spot(o) {
      const p = o.getWorldPosition(new THREE.Vector3()).project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
    },
  };
}

/** Rock, block, cedar or skin, painted on the spot. */
export function surface(kind: 'rock' | 'block' | 'cedar' | 'skin', base: string, repeat = 1): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const s = Math.random();
    g.fillStyle = `rgb(${Math.random() < 0.5 ? '0 0 0' : '255 230 190'} / ${s * 0.09})`;
    const w = kind === 'cedar' ? 30 + Math.random() * 60 : 2 + Math.random() * 9;
    g.fillRect(Math.random() * 256, Math.random() * 256, w, kind === 'cedar' ? 1.5 : 2 + Math.random() * 7);
  }
  if (kind === 'block' || kind === 'cedar') {
    g.strokeStyle = 'rgb(0 0 0 / 0.38)';
    g.lineWidth = 3;
    const rows = 4;
    for (let y = 0; y < rows; y++) {
      g.strokeRect(-4, (y * 256) / rows, 264, 256 / rows);
      if (kind === 'block') for (let x = 0; x < 3; x++) g.strokeRect(((x + (y % 2) / 2) * 256) / 2 - 4, (y * 256) / rows, 128, 256 / rows);
    }
  }
  if (kind === 'skin') {
    g.strokeStyle = 'rgb(40 0 0 / 0.3)';
    for (let i = 0; i < 26; i++) {
      g.lineWidth = 1 + Math.random() * 3;
      g.beginPath();
      g.moveTo(Math.random() * 256, 0);
      g.bezierCurveTo(Math.random() * 256, 90, Math.random() * 256, 170, Math.random() * 256, 256);
      g.stroke();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.6, roughness: kind === 'skin' ? 0.45 : 0.92 });
}
export const ease = (p: number) => 1 - (1 - p) ** 3;
/** Runs [f] from 0 to 1 over some seconds. */
export function over(a: Arena, seconds: number, f: (p: number) => void): Promise<void> {
  return new Promise((done) => {
    let at = 0;
    const stop = a.loop((dt) => {
      at = Math.min(1, at + dt / seconds);
      f(at);
      if (at === 1) stop(), done();
    });
  });
}
