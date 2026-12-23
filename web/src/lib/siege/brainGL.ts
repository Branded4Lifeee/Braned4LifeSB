// Draws Siege's brain with WebGL: the folded surface as thousands of points,
// a branch of neurons that fires from the middle of each area, and bundles of
// fibres with sparks running along them. The shape and what lights it come
// from brain.ts. Everything is placed once; each frame sends only the turn,
// the time and how lit each area and path is, so the graphics chip does the work.
import { along, AREAS, areasAt, Mind, neurons, PAIRS, place, random, SURFACE, tracts, type Fired, type Stage, type Vec } from './brain';

export type Quality = 'high' | 'medium' | 'low';

const SIZES: Record<Quality, { points: number; neurons: number; links: number; fibres: number; sparks: number }> = {
  high: { points: 90000, neurons: 900, links: 95, fibres: 12, sparks: 56 },
  medium: { points: 38000, neurons: 560, links: 70, fibres: 8, sparks: 36 },
  low: { points: 15000, neurons: 320, links: 45, fibres: 5, sparks: 20 },
};

/** A first guess at what the device can draw; lowered later if frames run slow. */
export function guessQuality(): Quality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const small = Math.min(screen.width, screen.height) < 500;
  if (cores <= 4 || memory <= 2) return 'low';
  if (small || cores <= 6 || memory <= 4) return 'medium';
  return 'high';
}

const N = AREAS.length;
const TRACTS = tracts();

const PLACE = `
precision highp float;
uniform float uTime;
uniform mat3 uTurn;
uniform vec2 uScale;
uniform float uSize;
varying vec4 vColour;
vec4 project(vec3 p, out float near, out float depth) {
  vec3 q = uTurn * p;
  near = 3.6 / (3.6 - q.z);
  depth = q.z;
  return vec4(q.x * near * uScale.x, (q.y + 0.10) * near * uScale.y, 0.0, 1.0);
}
float dim(float depth) { return 0.5 + 0.5 * smoothstep(-0.7, 0.5, depth); }
`;
const AREA = `
uniform float uLevel[${N}];
uniform vec3 uColour[${N}];
`;

const SURFACE_VS = `${PLACE}${AREA}
attribute vec3 aPos;
attribute vec3 aOut;
attribute vec2 aFold;
attribute vec4 aAreas;
void main() {
  float near, depth;
  gl_Position = project(aPos, near, depth);
  vec3 m = uTurn * aOut;
  int a = int(aAreas.x + 0.5);
  int b = int(aAreas.z + 0.5);
  float la = aAreas.y * uLevel[a];
  float lb = aAreas.w * uLevel[b];
  float l = min(la + lb, 1.2);
  vec3 hue = (uColour[a] * la + uColour[b] * lb) / max(la + lb, 0.001);
  float face = smoothstep(-0.15, 0.45, m.z);
  float light = 0.30 + 0.70 * max(0.0, dot(normalize(m), vec3(-0.354, 0.758, 0.548)));
  float wave = 0.6 + 0.4 * sin(aPos.x * 8.0 + aPos.y * 6.0 - uTime * 4.0);
  float shine = (0.03 + 0.97 * pow(1.0 - aFold.x, 1.6)) * light * (0.05 + 0.95 * face * face) + pow(1.0 - abs(m.z), 2.5) * face * 0.03;
  shine *= 0.75 + l * (1.7 + 0.6 * wave);
  vColour = vec4(mix(vec3(0.62, 0.47, 0.40), hue, min(1.0, l * 1.7)), shine * (0.7 + 0.6 * aFold.y) * uAlpha);
  gl_PointSize = uSize * (2.6 + 1.5 * aFold.y) * near;
}`.replace('attribute vec3 aPos;', 'uniform float uAlpha;\nattribute vec3 aPos;');

// A wave runs outward along the branch, again and again while the area is lit.
const WAVE = `
float wave(float depth, float late, float strength) {
  float y = fract((uTime + late) * 0.62 - depth * 0.115) - 0.5;
  return strength * exp(-depth * 0.07) * (0.10 + 0.68 * exp(-(y * y) / 0.029));
}`;
const BRANCH_VS = `${PLACE}${AREA}${WAVE}
attribute vec3 aPos;
attribute vec4 aFire;
void main() {
  float near, depth;
  gl_Position = project(aPos, near, depth);
  int a = int(aFire.x + 0.5);
  float l = uLevel[a];
  float w = wave(aFire.y, aFire.z, aFire.w);
  vColour = vec4(mix(uColour[a], vec3(1.0), 0.3 * w), 1.35 * l * l * w * dim(depth));
  gl_PointSize = uSize * 11.0 * near;
}`;

// The glow in the middle of each area, and of each thinker.
const SEAT_VS = `${PLACE}${AREA}
attribute vec3 aPos;
attribute vec3 aSeat;
void main() {
  float near, depth;
  gl_Position = project(aPos, near, depth);
  int a = int(aSeat.x + 0.5);
  float l = uLevel[a];
  vColour = vec4(mix(uColour[a], vec3(1.0), aSeat.z), l * l * dim(depth) * (0.8 + 0.2 * sin(uTime * 2.4 + aSeat.x)) * 0.8);
  gl_PointSize = uSize * aSeat.y * near;
}`;

const TRACT = `
uniform float uFlow[${TRACTS.length}];
uniform float uWorn[${TRACTS.length}];
vec3 unpack(float c) { return vec3(floor(c / 65536.0), floor(mod(c, 65536.0) / 256.0), mod(c, 256.0)) / 255.0; }
`;
const FIBRE_VS = `${PLACE}${TRACT}
attribute vec3 aPos;
attribute vec4 aPath;
void main() {
  float near, depth;
  gl_Position = project(aPos, near, depth);
  int k = int(aPath.x + 0.5);
  float f = uFlow[k];
  vColour = vec4(mix(unpack(aPath.y), unpack(aPath.z), aPath.w), (0.010 + 0.15 * f * f + 0.13 * uWorn[k]) * dim(depth));
}`;
const SPARK_VS = `${PLACE}${TRACT}
attribute vec3 aP0;
attribute vec3 aP1;
attribute vec3 aP2;
attribute vec3 aP3;
attribute vec3 aStray;
attribute vec4 aRun;
attribute vec3 aPath;
void main() {
  int k = int(aPath.x + 0.5);
  float flow = uFlow[k];
  float f = fract(uTime * abs(aRun.y) + aRun.x);
  float ends = sin(3.14159 * f);
  if (aRun.y < 0.0) f = 1.0 - f;
  float x = min(2.99999, f * 3.0);
  float t = fract(x);
  vec3 a = x < 1.0 ? aP0 : x < 2.0 ? aP0 : aP1;
  vec3 b = x < 1.0 ? aP0 : x < 2.0 ? aP1 : aP2;
  vec3 c = x < 1.0 ? aP1 : x < 2.0 ? aP2 : aP3;
  vec3 d = x < 1.0 ? aP2 : aP3;
  vec3 p = 0.5 * (2.0 * b + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - d) * t * t + (3.0 * b - a - 3.0 * c + d) * t * t * t);
  p += aStray * (0.3 + 0.7 * ends);
  float near, depth;
  gl_Position = project(p, near, depth);
  float hot = step(0.82, aRun.z);
  vColour = vec4(mix(mix(unpack(aPath.y), unpack(aPath.z), f), vec3(1.0), hot * 0.6), flow * flow * pow(ends, 0.7) * (0.65 + 0.45 * hot) * dim(depth));
  gl_PointSize = uSize * (6.5 + 5.5 * hot) * near;
}`;

const DOT_FS = `
precision mediump float;
varying vec4 vColour;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float a = exp(-dot(d, d) * 13.0) * vColour.a;
  gl_FragColor = vec4(vColour.rgb * a, a);
}`;
const LINE_FS = `
precision mediump float;
varying vec4 vColour;
void main() { gl_FragColor = vec4(vColour.rgb * vColour.a, vColour.a); }`;

function program(gl: WebGLRenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
  return p;
}

interface Layer {
  program: WebGLProgram;
  buffer: WebGLBuffer;
  count: number;
  mode: number;
  stride: number;
  attributes: { at: number; size: number; offset: number }[];
  uniform: (name: string) => WebGLUniformLocation | null;
}

function layer(gl: WebGLRenderingContext, vs: string, fs: string, data: Float32Array, shape: [string, number][], mode: number): Layer {
  const p = program(gl, vs, fs);
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  let offset = 0;
  const attributes = shape.map(([name, size]) => ({ at: gl.getAttribLocation(p, name), size, offset: (offset += size) - size }));
  const known = new Map<string, WebGLUniformLocation | null>();
  const uniform = (name: string) => {
    if (!known.has(name)) known.set(name, gl.getUniformLocation(p, name));
    return known.get(name)!;
  };
  return { program: p, buffer, count: data.length / offset, mode, stride: offset, attributes, uniform };
}

const packed = ([r, g, b]: Vec) => r * 65536 + g * 256 + b;
const curve = (a: Vec, m: Vec, b: Vec, t: number) => a.map((v, k) => (1 - t) ** 2 * v + 2 * t * (1 - t) * m[k] + t * t * b[k]) as Vec;

/** Everything that is placed once, for a level of detail. */
export function shapes(quality: Quality) {
  const size = SIZES[quality];
  const r = random(7);
  const surface = new Float32Array(size.points * 12);
  for (let i = 0; i < size.points; i++) {
    const s = place(r);
    surface.set([...s.p, ...s.n, s.groove, r(), ...areasAt(s.p)], i * 12);
  }
  const { branches } = neurons(size.neurons, size.links);
  const lines: number[] = [], tips: number[] = [], seats: number[] = [];
  for (const b of branches) {
    const fire = (depth: number) => [b.area, depth, b.late, b.strength];
    seats.push(...b.seat, b.area, 58 * b.strength, 0.1, ...b.seat, b.area, 15, 0.8);
    for (const l of b.links) {
      for (let s = 0; s < 4; s++) for (const t of [s / 4, (s + 1) / 4]) lines.push(...curve(l.a, l.m, l.b, t), ...fire(l.depth + t));
      tips.push(...l.b, ...fire(l.depth + 1));
    }
  }
  AREAS.slice(SURFACE).forEach((a, i) => {
    const [x, y, z] = a.at[0];
    seats.push(x, y, z, SURFACE + i, 84, 0.05, x, y, z, SURFACE + i, 20, 0.85);
  });
  const fibres: number[] = [], sparks: number[] = [];
  TRACTS.forEach((q, k) => {
    const [a, b] = PAIRS[q.path];
    const ca = packed(AREAS[a].colour), cb = packed(AREAS[b].colour);
    const strays = Array.from({ length: size.fibres }, () => { const h = r() * 6.283, m = Math.sqrt(r()) * 0.036; return [Math.cos(h) * m, Math.sin(h) * m, (r() - 0.5) * 0.05] as Vec; });
    for (const s of strays) for (let i = 0; i < 14; i++) for (const f of [i / 14, (i + 1) / 14]) {
      const w = 0.3 + 0.7 * Math.sin(Math.PI * f);
      fibres.push(...along(q.points, f).map((v, n) => v + s[n] * w), k, ca, cb, f);
    }
    for (let i = 0; i < size.sparks; i++) sparks.push(...q.points.flat(), ...strays[i % strays.length], r(), (0.24 + r() * 0.22) * (r() < 0.35 ? -1 : 1), r(), 0, k, ca, cb);
  });
  const f = (a: number[]) => new Float32Array(a);
  return { surface, lines: f(lines), tips: f(tips), seats: f(seats), fibres: f(fibres), sparks: f(sparks) };
}

const kept = new Map<Quality, ReturnType<typeof shapes>>();

export class BrainRenderer {
  private gl: WebGLRenderingContext;
  private layers: Layer[] = [];
  private stage: Stage = 'idle';
  private frame = 0;
  private started = performance.now();
  private last = 0;
  private slow = 0;
  private running = false;
  quality: Quality;

  constructor(private canvas: HTMLCanvasElement, quality: Quality, private still: boolean, readonly mind: Mind) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    this.quality = quality;
    this.build();
  }

  private build() {
    const gl = this.gl;
    for (const l of this.layers) gl.deleteBuffer(l.buffer), gl.deleteProgram(l.program);
    // Kept, so opening Siege again does not work the shape out again.
    const s = kept.get(this.quality) ?? shapes(this.quality);
    kept.set(this.quality, s);
    const fire: [string, number][] = [['aPos', 3], ['aFire', 4]];
    this.layers = [
      layer(gl, SURFACE_VS, DOT_FS, s.surface, [['aPos', 3], ['aOut', 3], ['aFold', 2], ['aAreas', 4]], gl.POINTS),
      layer(gl, FIBRE_VS, LINE_FS, s.fibres, [['aPos', 3], ['aPath', 4]], gl.LINES),
      layer(gl, BRANCH_VS, LINE_FS, s.lines, fire, gl.LINES),
      layer(gl, BRANCH_VS, DOT_FS, s.tips, fire, gl.POINTS),
      layer(gl, SPARK_VS, DOT_FS, s.sparks, [['aP0', 3], ['aP1', 3], ['aP2', 3], ['aP3', 3], ['aStray', 3], ['aRun', 4], ['aPath', 3]], gl.POINTS),
      layer(gl, SEAT_VS, DOT_FS, s.seats, [['aPos', 3], ['aSeat', 3]], gl.POINTS),
    ];
  }

  setStage(stage: Stage) {
    this.stage = stage;
    this.mind.setStage(stage);
    this.settle();
  }

  fire(e: Fired) {
    this.mind.fire(e);
    this.settle();
  }

  /** Asked for less motion: each change is drawn once, finished. */
  private settle() {
    if (!this.still) return;
    this.mind.step(this.now(), true);
    this.draw();
  }

  private now = () => (performance.now() - this.started) / 1000;

  start() {
    if (this.running) return;
    this.running = true;
    if (this.still) return this.settle();
    this.last = performance.now();
    const tick = (at: number) => {
      if (!this.running) return;
      const spent = at - this.last;
      this.last = at;
      // Frames that keep running slow drop the drawing to a lighter level.
      if (spent > 34 && spent < 400) this.slow++; else this.slow = Math.max(0, this.slow - 1);
      if (this.slow > 45 && this.quality !== 'low') {
        this.quality = this.quality === 'high' ? 'medium' : 'low';
        this.slow = 0;
        this.build();
      }
      this.mind.step(this.now());
      this.draw();
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  dispose() {
    this.stop();
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private draw() {
    const gl = this.gl;
    const dpr = Math.min(devicePixelRatio || 1, this.quality === 'high' ? 2 : 1.75);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const time = this.still ? 2 : this.now();
    // Seen from its left, where the words are, swaying slowly to show its depth.
    const yaw = Math.PI + (this.still ? 0.3 : 0.12 + 0.55 * Math.sin(time * 0.16));
    const pitch = 0.17 + (this.still ? 0 : 0.05 * Math.sin(time * 0.33));
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const turn = new Float32Array([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
    // As large as fits: the brain is about 2.5 wide and 2.0 tall here.
    const unit = Math.min(w / 2.62, h / 2.02);
    const flow = new Float32Array(TRACTS.map((q) => this.mind.flow[q.path]));
    const worn = new Float32Array(TRACTS.map((q) => this.mind.worn(q.path)));
    const colours = new Float32Array(AREAS.flatMap((a) => a.colour.map((c) => c / 255)));

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = 0; i < 8; i++) gl.disableVertexAttribArray(i);
    // The render these sizes were chosen in drew the brain 412 pixels to the unit.
    const size = Math.max(0.42, unit / 412);
    const points = SIZES[this.quality].points;
    for (const l of this.layers) {
      gl.useProgram(l.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, l.buffer);
      for (const a of l.attributes) {
        if (a.at < 0) continue;
        gl.enableVertexAttribArray(a.at);
        gl.vertexAttribPointer(a.at, a.size, gl.FLOAT, false, l.stride * 4, a.offset * 4);
      }
      gl.uniform1f(l.uniform('uTime'), time);
      gl.uniformMatrix3fv(l.uniform('uTurn'), false, turn);
      gl.uniform2f(l.uniform('uScale'), (2 * unit) / w, (2 * unit) / h);
      gl.uniform1f(l.uniform('uSize'), l === this.layers[0] ? size * 1.1 * (90000 / points) ** 0.22 : size);
      // Fewer points shine brighter and larger, so every level is as bright.
      if (l.uniform('uAlpha')) gl.uniform1f(l.uniform('uAlpha'), 0.72 * (90000 / points) ** 0.35);
      if (l.uniform('uLevel')) gl.uniform1fv(l.uniform('uLevel'), this.mind.level);
      if (l.uniform('uColour')) gl.uniform3fv(l.uniform('uColour'), colours);
      if (l.uniform('uFlow')) gl.uniform1fv(l.uniform('uFlow'), flow);
      if (l.uniform('uWorn')) gl.uniform1fv(l.uniform('uWorn'), worn);
      gl.drawArrays(l.mode, 0, l.count);
      for (const a of l.attributes) if (a.at >= 0) gl.disableVertexAttribArray(a.at);
    }
  }
}
