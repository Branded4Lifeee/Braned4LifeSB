<script lang="ts">
  // Slow bands of light, like gold leaf catching a lamp.
  // A port of shaders/aurora.frag from the Android app to WebGL2.
  import { onMount } from 'svelte';
  import { rgb } from './themes';
  import { newLook } from './preview';

  let { base, glow }: { base: string; glow: string } = $props();
  let canvas: HTMLCanvasElement;
  type RGB = [number, number, number];
  let colours: { base: RGB; glow: RGB } = { base: [0, 0, 0], glow: [0, 0, 0] };
  let redraw: (() => void) | null = null;

  $effect(() => {
    colours = { base: rgb(base), glow: rgb(glow) };
    redraw?.();
  });

  const VERT = `#version 300 es
  in vec2 p;
  void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

  const FRAG = `#version 300 es
  precision mediump float;
  uniform vec2 uSize;
  uniform float uTime;
  uniform vec3 uBase;
  uniform vec3 uGlow;
  uniform float uStrength;
  uniform float uReach;
  out vec4 fragColor;
  void main() {
    vec2 uv = gl_FragCoord.xy / uSize;
    uv.y = 1.0 - uv.y;
    float t = uTime * 6.2831853;
    float a = sin(uv.x * 3.1 + t + sin(uv.y * 4.0 - t) * 1.3);
    float b = sin((uv.x + uv.y) * 2.3 - t + a);
    float band = pow(max(0.0, 0.5 * a + 0.5 * b), 3.0);
    // A quiet glow near the top that fades out well before the text.
    float fade = 1.0 - smoothstep(0.0, uReach, uv.y);
    fragColor = vec4(mix(uBase, uGlow, band * fade * fade * uStrength), 1.0);
  }`;

  onMount(() => {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return; // The page background colour shows instead.

    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uSize = gl.getUniformLocation(prog, 'uSize');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uBase = gl.getUniformLocation(prog, 'uBase');
    const uGlow = gl.getUniformLocation(prog, 'uGlow');
    const uStrength = gl.getUniformLocation(prog, 'uStrength');
    const uReach = gl.getUniformLocation(prog, 'uReach');

    // The bands are soft, so half resolution looks the same and costs a quarter.
    const scale = newLook ? 0.3 : 0.5;
    const resize = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth * scale));
      const h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    let frame = 0;
    // One full cycle every 40 seconds, as in the app.
    const draw = (now: number) => {
      resize();
      const t = (reduce.matches || document.documentElement.dataset.calm === '1') ? 0.18 : ((now - start) / (newLook ? 22000 : 40000)) % 1;
      gl.uniform2f(uSize, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform3fv(uBase, colours.base);
      gl.uniform3fv(uGlow, colours.glow);
      // The new look burns brighter and its light reaches further down the page.
      gl.uniform1f(uStrength, newLook ? 0.5 : 0.2);
      gl.uniform1f(uReach, newLook ? 1.1 : 0.75);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    let drawn = 0;
    const loop = (now: number) => {
      // Slow light needs only thirty frames a second.
      if (!newLook || now - drawn >= 32) {
        drawn = now;
        draw(now);
      }
      frame = (reduce.matches || document.documentElement.dataset.calm === '1') || document.hidden ? 0 : requestAnimationFrame(loop);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };
    redraw = () => ((reduce.matches || document.documentElement.dataset.calm === '1') ? draw(performance.now()) : wake());
    document.addEventListener('visibilitychange', wake);
    reduce.addEventListener('change', wake);
    addEventListener('resize', redraw);
    wake();

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', wake);
      reduce.removeEventListener('change', wake);
      removeEventListener('resize', redraw!);
      redraw = null;
    };
  });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: -1;
    display: block;
  }
</style>
