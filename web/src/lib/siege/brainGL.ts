// Draws Siege's brain with WebGL: thousands of glowing points on the folded
// surface, a network of neurons joined by faint links, and pulses running
// along the links. The parts of the brain light in the colour of what Siege
// is doing (brain.ts). Everything runs on the graphics chip; the page only
// sends the time, the turn and how lit each part is.

import { brainPoints, IDLE, LIT, REGIONS, REGION_COLOURS, REST, type Stage } from './brain';

export type Quality = 'high' | 'medium' | 'low';

const N = REGIONS.length;

const SIZES: Record<Quality, { points: number; neurons: number; links: number }> = {
  high: { points: 14000, neurons: 700, links: 3 },
  medium: { points: 7000, neurons: 420, links: 3 },
  low: { points: 3000, neurons: 220, links: 2 },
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

// Shared by every layer: where a point is after the swirl and the turn.
const PLACE = `
uniform float uTime;
uniform mat3 uTurn;
uniform float uAspect;
uniform float uScale;
uniform float uLit[${N}];
uniform vec3 uColour[${N}];
const vec3 REST = vec3(${REST.map((c) => (c / 255).toFixed(3)).join(', ')});
vec3 swirl(vec3 p, float seed) {
  // Each point drifts on its own small loop, and the whole cloud flows
  // slowly round its height, so the brain seems alive.
  float a = uTime * (0.6 + seed) + seed * 40.0;
  p += 0.014 * vec3(cos(a * 1.3), sin(a * 1.7), sin(a));
  float f = 0.06 * sin(uTime * 0.5 + p.y * 4.0 + seed * 2.0);
  float c = cos(f), s = sin(f);
  return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
}
vec4 project(vec3 p, out float depth) {
  vec3 q = uTurn * p;
  float w = 3.4 / (3.4 - q.z);
  depth = q.z;
  return vec4(q.x * w * uScale / uAspect, (q.y + 0.1) * w * uScale, 0.0, 1.0);
}
float lit(float region) {
  int r = int(region + 0.5);
  float l = 0.0;
  for (int i = 0; i < ${N}; i++) if (i == r) l = uLit[i];
  return l;
}
vec3 colour(float region) {
  int r = int(region + 0.5);
  vec3 c = REST;
  for (int i = 0; i < ${N}; i++) if (i == r) c = uColour[i];
  return c;
}
`;

const POINT_VS = `
precision mediump float;
attribute vec3 aPos;
attribute float aRegion;
attribute float aSeed;
uniform float uSize;
varying vec3 vColour;
varying float vAlpha;
${PLACE}
void main() {
  vec3 p = swirl(aPos, aSeed);
  float depth;
  gl_Position = project(p, depth);
  float l = lit(aRegion);
  // A wave runs across a lit part, as if it were working something out.
  float wave = 0.5 + 0.5 * sin(p.x * 9.0 + p.y * 5.0 - uTime * 5.0);
  float twinkle = 0.75 + 0.25 * sin(uTime * 3.0 + aSeed * 60.0);
  vColour = mix(colour(aRegion) * 0.5 + REST * 0.5, colour(aRegion), l);
  vAlpha = (0.32 + 0.68 * l * (0.55 + 0.45 * wave)) * twinkle * (0.55 + 0.45 * (depth + 1.2) / 2.4);
  gl_PointSize = uSize * (0.8 + 0.7 * l * wave) * (3.4 / (3.4 - depth));
}
`;

const POINT_FS = `
precision mediump float;
varying vec3 vColour;
varying float vAlpha;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  float a = exp(-r * 3.0) * vAlpha;
  gl_FragColor = vec4(vColour * a, a);
}
`;

const LINK_VS = `
precision mediump float;
attribute vec3 aPos;
attribute float aRegion;
attribute float aSeed;
varying vec3 vColour;
varying float vAlpha;
${PLACE}
void main() {
  vec3 p = swirl(aPos, aSeed);
  float depth;
  gl_Position = project(p, depth);
  float l = lit(aRegion);
  vColour = mix(colour(aRegion) * 0.4 + REST * 0.6, colour(aRegion), l);
  vAlpha = (0.09 + 0.45 * l) * (0.5 + 0.5 * (depth + 1.2) / 2.4);
}
`;

const LINK_FS = `
precision mediump float;
varying vec3 vColour;
varying float vAlpha;
void main() { gl_FragColor = vec4(vColour * vAlpha, vAlpha); }
`;

// A pulse runs from one neuron to the next; faster and brighter where lit.
const PULSE_VS = `
precision mediump float;
attribute vec3 aFrom;
attribute vec3 aTo;
attribute float aRegion;
attribute float aSeed;
uniform float uSize;
varying vec3 vColour;
varying float vAlpha;
${PLACE}
void main() {
  float l = lit(aRegion);
  float t = fract(uTime * (0.25 + 0.9 * l) * (0.6 + aSeed) + aSeed * 13.0);
  vec3 p = swirl(mix(aFrom, aTo, t), aSeed);
  float depth;
  gl_Position = project(p, depth);
  vColour = mix(vec3(1.0, 0.85, 0.6), colour(aRegion), 0.5 + 0.5 * l);
  vAlpha = (0.12 + 0.95 * l) * sin(t * 3.14159);
  gl_PointSize = uSize * (1.6 + 2.2 * l) * (3.4 / (3.4 - depth));
}
`;

function shader(gl: WebGLRenderingContext, type: number, source: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
  return s;
}

function program(gl: WebGLRenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, shader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, shader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program');
  return p;
}

type Layer = { boost?: number; program: WebGLProgram; buffer: WebGLBuffer; count: number; mode: number; stride: number; attributes: [string, number, number][] };

function layer(gl: WebGLRenderingContext, prog: WebGLProgram, data: Float32Array, stride: number, attributes: [string, number, number][], mode: number): Layer {
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return { program: prog, buffer, count: data.length / stride, mode, stride, attributes };
}

/** The neurons and their links: some surface points, each joined to its nearest. */
export function network(points: ReturnType<typeof brainPoints>, neurons: number, links: number) {
  const step = Math.max(1, Math.floor(points.length / neurons));
  const nodes = points.filter((p, i) => i % step === 0 && Math.hypot(p.x, p.y - 0.12, p.z * 1.6) > 0.55).slice(0, neurons);
  const pairs: [number, number][] = [];
  const seen = new Set<string>();
  nodes.forEach((a, i) => {
    const near = nodes
      .map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 }))
      .filter((n) => n.j !== i && n.d < 0.16)
      .sort((m, n) => m.d - n.d)
      .slice(0, links);
    for (const n of near) {
      const key = i < n.j ? `${i}-${n.j}` : `${n.j}-${i}`;
      if (!seen.has(key)) { seen.add(key); pairs.push([i, n.j]); }
    }
  });
  // A few long paths between parts, as thoughts travel across the brain.
  for (let k = 0; k < Math.round(nodes.length / 25); k++) {
    const i = (k * 7919) % nodes.length;
    const j = (k * 104729 + 31) % nodes.length;
    if (nodes[i].region !== nodes[j].region) pairs.push([i, j]);
  }
  return { nodes, pairs };
}

export class BrainRenderer {
  private gl: WebGLRenderingContext;
  private layers: { points: Layer; neurons: Layer; links: Layer; pulses: Layer } | null = null;
  private lit = new Float32Array(N);
  private colour = new Float32Array(N * 3);
  private targetColour = new Float32Array(N * 3);
  private stage: Stage = 'idle';
  private on: Set<string> = new Set();
  private sparkAt = 0;
  private frame = 0;
  private started = performance.now();
  private last = 0;
  private slow = 0;
  private running = false;
  quality: Quality;

  constructor(private canvas: HTMLCanvasElement, quality: Quality, private still = false) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no webgl');
    this.gl = gl;
    this.quality = quality;
    for (let i = 0; i < N; i++) this.colour.set(IDLE.map((c) => c / 255), i * 3);
    this.targetColour.set(this.colour);
    this.lit.fill(0.28);
    this.build();
    this.setStage('idle');
  }

  private build() {
    const gl = this.gl;
    const size = SIZES[this.quality];
    const points = brainPoints(size.points);
    const regionIndex = (r: (typeof REGIONS)[number]) => REGIONS.indexOf(r);

    const pd = new Float32Array(points.length * 5);
    points.forEach((p, i) => pd.set([p.x, p.y, p.z, regionIndex(p.region), p.seed], i * 5));

    const { nodes, pairs } = network(points, size.neurons, size.links);
    const ld = new Float32Array(pairs.length * 10);
    const ud = new Float32Array(pairs.length * 8);
    pairs.forEach(([i, j], k) => {
      const a = nodes[i];
      const b = nodes[j];
      ld.set([a.x, a.y, a.z, regionIndex(a.region), a.seed, b.x, b.y, b.z, regionIndex(b.region), b.seed], k * 10);
      ud.set([a.x, a.y, a.z, b.x, b.y, b.z, regionIndex(a.region), (k * 0.618) % 1], k * 8);
    });

    const nd = new Float32Array(nodes.length * 5);
    nodes.forEach((p, i) => nd.set([p.x, p.y, p.z, regionIndex(p.region), p.seed], i * 5));
    const pointProgram = program(gl, POINT_VS, POINT_FS);
    const linkProgram = program(gl, LINK_VS, LINK_FS);
    const pulseProgram = program(gl, PULSE_VS, POINT_FS);
    this.layers = {
      points: layer(gl, pointProgram, pd, 5, [['aPos', 3, 0], ['aRegion', 1, 3], ['aSeed', 1, 4]], gl.POINTS),
      neurons: { ...layer(gl, pointProgram, nd, 5, [['aPos', 3, 0], ['aRegion', 1, 3], ['aSeed', 1, 4]], gl.POINTS), boost: 2.6 },
      links: layer(gl, linkProgram, ld, 5, [['aPos', 3, 0], ['aRegion', 1, 3], ['aSeed', 1, 4]], gl.LINES),
      pulses: layer(gl, pulseProgram, ud, 8, [['aFrom', 3, 0], ['aTo', 3, 3], ['aRegion', 1, 6], ['aSeed', 1, 7]], gl.POINTS),
    };
  }

  /**
   * Siege works on several things at once: while it works, every part glows
   * in its own colour, the parts for the current step burn brightest, and
   * other parts flare up now and then as their own threads run.
   */
  setStage(stage: Stage, also: Stage[] = []) {
    this.stage = stage;
    this.on = new Set([stage, ...also].flatMap((s) => LIT[s]));
    REGIONS.forEach((r, i) => {
      this.targetColour.set((stage === 'idle' ? IDLE : REGION_COLOURS[r]).map((c) => c / 255), i * 3);
      if (this.on.has(r)) this.lit[i] = Math.max(this.lit[i], 0.9);
    });
    if (this.still) {
      this.step(1, performance.now());
      this.draw(performance.now(), true);
    }
  }

  /** Moves each part's glow on by one frame. */
  private step(ease: number, now: number) {
    const stage = this.stage;
    const working = stage !== 'idle' && stage !== 'done';
    const on = this.on;
    if (working && !this.still && now > this.sparkAt) {
      // Another thread starts somewhere else in the brain.
      const i = Math.floor(Math.random() * N);
      this.lit[i] = Math.max(this.lit[i], 0.55 + Math.random() * 0.35);
      this.sparkAt = now + 350 + Math.random() * 500;
    }
    REGIONS.forEach((r, i) => {
      const goal = stage === 'idle' ? 0.28 : on.has(r) ? 1 : working ? 0.38 : 0.3;
      // Up quickly, down slowly, so threads overlap.
      const rate = goal > this.lit[i] ? ease * 2.5 : ease * 0.45;
      this.lit[i] += (goal - this.lit[i]) * Math.min(1, rate);
    });
    for (let i = 0; i < N * 3; i++) this.colour[i] += (this.targetColour[i] - this.colour[i]) * Math.min(1, ease * 1.2);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const spent = now - this.last;
      this.last = now;
      // Frames that keep running slow drop the drawing to a lighter level.
      if (spent > 34) this.slow++; else this.slow = Math.max(0, this.slow - 1);
      if (this.slow > 45 && this.quality !== 'low') {
        this.quality = this.quality === 'high' ? 'medium' : 'low';
        this.slow = 0;
        this.build();
      }
      this.draw(now, false);
      this.frame = requestAnimationFrame(tick);
    };
    if (this.still) this.draw(performance.now(), true);
    else this.frame = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  dispose() {
    this.stop();
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private draw(now: number, settle: boolean) {
    const gl = this.gl;
    const layers = this.layers;
    if (!layers) return;
    const dpr = Math.min(devicePixelRatio || 1, this.quality === 'high' ? 2 : 1.5);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (!w || !h) return;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (!settle) this.step(0.06, now);

    const time = this.still ? 2 : (now - this.started) / 1000;
    // A slow turn, tilted a little so the top of the brain shows.
    const yaw = this.still ? -0.7 : time * 0.22 - 0.7;
    const pitch = 0.32;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const turn = new Float32Array([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
    const aspect = w / h;
    const scale = Math.min(0.98, aspect * 0.8);

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const pointSize = (this.quality === 'high' ? 2.6 : this.quality === 'medium' ? 3.2 : 4) * dpr * Math.max(0.7, Math.min(1.4, h / (220 * dpr)));
    for (const key of ['links', 'points', 'neurons', 'pulses'] as const) {
      const l = layers[key];
      gl.useProgram(l.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, l.buffer);
      for (const [name, size, offset] of l.attributes) {
        const at = gl.getAttribLocation(l.program, name);
        if (at < 0) continue;
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, l.stride * 4, offset * 4);
      }
      gl.uniform1f(gl.getUniformLocation(l.program, 'uTime'), time);
      gl.uniformMatrix3fv(gl.getUniformLocation(l.program, 'uTurn'), false, turn);
      gl.uniform1f(gl.getUniformLocation(l.program, 'uAspect'), aspect);
      gl.uniform1f(gl.getUniformLocation(l.program, 'uScale'), scale);
      gl.uniform1f(gl.getUniformLocation(l.program, 'uSize'), pointSize * (l.boost ?? 1));
      gl.uniform1fv(gl.getUniformLocation(l.program, 'uLit'), this.lit);
      gl.uniform3fv(gl.getUniformLocation(l.program, 'uColour'), this.colour);
      gl.drawArrays(l.mode, 0, l.count);
      for (const [name] of l.attributes) {
        const at = gl.getAttribLocation(l.program, name);
        if (at >= 0) gl.disableVertexAttribArray(at);
      }
    }
  }
}
