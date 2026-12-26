<script lang="ts">
  // Tonight's sky from where you are, with the stars the Bible names.
  import { onMount } from 'svelte';
  import { host, t, tongue } from '../host';
  import { keep } from '../keep.svelte';
  import sky from '../content/sky.json';
  import Ref from '../parts/Ref.svelte';
  const STARS = sky.stars as unknown as Record<string, [number, number, number]>;
  const CITIES: [string, number, number][] = [['Jerusalem', 31.78, 35.23], ['London', 51.5, -0.13], ['New York', 40.71, -74], ['Chicago', 41.88, -87.63], ['Dallas', 32.78, -96.8], ['Los Angeles', 34.05, -118.24], ['Mexico City', 19.43, -99.13], ['São Paulo', -23.55, -46.63], ['Madrid', 40.42, -3.7], ['Berlin', 52.52, 13.4], ['Rome', 41.9, 12.5], ['Lagos', 6.52, 3.38], ['Nairobi', -1.29, 36.82], ['Johannesburg', -26.2, 28.05], ['Delhi', 28.61, 77.21], ['Ho Chi Minh City', 10.82, 106.63], ['Manila', 14.6, 120.98], ['Seoul', 37.57, 126.98], ['Sydney', -33.87, 151.21]];
  const s = keep<{ lat: number; lon: number; name: string }>('sky', { lat: 31.78, lon: 35.23, name: 'Jerusalem' });
  const night = () => { const d = new Date(); if (d.getHours() > 5 && d.getHours() < 20) d.setHours(21, 0, 0, 0); return d; };
  let hour = $state(0);
  const base = night();
  const when = $derived(new Date(+base + hour * 36e5));
  let face = $state(180);
  let picked = $state(0);
  let canvas = $state<HTMLCanvasElement>();
  const g = $derived(sky.groups[picked]);
  const D = Math.PI / 180;
  /** Height above the horizon and compass direction, in degrees. */
  function place(ra: number, dec: number) {
    const d = +when / 864e5 - 10957.5;
    const h = ((280.46061837 + 360.98564736629 * d + s.lon - ra * 15) % 360) * D;
    const [p, q] = [s.lat * D, dec * D];
    const alt = Math.asin(Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.cos(h));
    const az = Math.atan2(-Math.sin(h) * Math.cos(q), Math.sin(q) * Math.cos(p) - Math.cos(q) * Math.sin(p) * Math.cos(h));
    return { alt: alt / D, az: (az / D + 360) % 360 };
  }
  /** The middle of a group: where to look for it. */
  const aim = $derived(sky.groups.map((x) => {
    const at = [...new Set(x.lines.flat())].map((n) => STARS[n]).filter(Boolean).map((v) => place(v[0], v[1]));
    if (!at.length) return null;
    const sx = at.reduce((a, b) => a + Math.sin(b.az * D), 0), cx = at.reduce((a, b) => a + Math.cos(b.az * D), 0);
    return { alt: at.reduce((a, b) => a + b.alt, 0) / at.length, az: (Math.atan2(sx, cx) / D + 360) % 360 };
  }));
  const WINDS = [t('north'), t('north-east'), t('east'), t('south-east'), t('south'), t('south-west'), t('west'), t('north-west')];
  const wind = (az: number) => WINDS[Math.round(az / 45) % 8];
  const look = $derived(aim[picked]);
  function choose(i: number) { picked = i; const a = aim[i]; if (a) face = Math.round(a.az); }
  function draw() {
    const c = canvas?.getContext('2d');
    if (!c || !canvas) return;
    const W = canvas.clientWidth, H = canvas.clientHeight, k = Math.min(3, devicePixelRatio);
    if (canvas.width !== W * k) { canvas.width = W * k; canvas.height = H * k; }
    c.setTransform(k, 0, 0, k, 0, 0);
    const back = c.createLinearGradient(0, 0, 0, H);
    back.addColorStop(0, '#04060f'); back.addColorStop(0.75, '#0d1630'); back.addColorStop(1, '#2b2338');
    c.fillStyle = back; c.fillRect(0, 0, W, H);
    const scale = Math.max(W, H * 0.8) / 118;
    const at = (n: string) => {
      const v = STARS[n]; if (!v) return null;
      const p = place(v[0], v[1]);
      const da = ((p.az - face + 540) % 360) - 180;
      // Stereographic, looking a third of the way up.
      const [a0, a, l] = [32 * D, p.alt * D, da * D];
      const w = 1 + Math.sin(a0) * Math.sin(a) + Math.cos(a0) * Math.cos(a) * Math.cos(l);
      if (w < 0.25 || p.alt < -4) return null;
      return [W / 2 + ((2 * Math.cos(a) * Math.sin(l)) / w / D) * scale, H * 0.6 - ((2 * (Math.cos(a0) * Math.sin(a) - Math.sin(a0) * Math.cos(a) * Math.cos(l))) / w / D) * scale, p.alt] as const;
    };
    sky.groups.forEach((x, i) => {
      c.strokeStyle = i === picked ? '#ffd98a' : 'rgb(160 180 220 / .22)'; c.lineWidth = i === picked ? 1.6 : 1;
      for (const [a, b] of x.lines) { const p = at(a), q = at(b); if (p && q && Math.hypot(p[0] - q[0], p[1] - q[1]) < W) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); } }
    });
    const mine = new Set(g.lines.flat());
    for (const [n, v] of Object.entries(STARS)) {
      const p = at(n); if (!p) continue;
      const r = Math.max(0.8, 3.6 - v[2] * 0.75) * (mine.has(n) ? 1.25 : 1);
      c.fillStyle = mine.has(n) ? '#fff1c9' : '#dfe7ff'; c.shadowColor = c.fillStyle; c.shadowBlur = r * 3.5;
      c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fill();
      if (v[2] < 1 || (mine.has(n) && mine.size < 5)) { c.shadowBlur = 0; c.font = '12px sans-serif'; c.fillStyle = 'rgb(223 231 255 / .75)'; c.fillText(n, p[0] + 7, p[1] - 5); }
    }
    c.shadowBlur = 0;
    const ground = H * 0.6 + 32 * scale * 0.98;
    c.fillStyle = '#07060a'; c.beginPath(); c.moveTo(0, H); c.lineTo(0, ground + 6);
    for (let x = 0; x <= W; x += 14) c.lineTo(x, ground + Math.sin(x / 41 + face / 9) * 5 + Math.sin(x / 17) * 2);
    c.lineTo(W, H); c.fill();
    c.fillStyle = '#e8c37a'; c.font = '600 13px sans-serif'; c.textAlign = 'center';
    for (let a = 0; a < 360; a += 45) { const da = ((a - face + 540) % 360) - 180; if (Math.abs(da) < 62) c.fillText(WINDS[a / 45], W / 2 + da * scale * 1.06, Math.min(H - 10, ground + 26)); }
    c.textAlign = 'start';
  }
  $effect(() => { void when; void face; void picked; void s.lat; draw(); });
  onMount(() => { choose(Math.max(0, aim.findIndex((a) => a && a.alt > 12))); addEventListener('resize', draw); return () => removeEventListener('resize', draw); });
  let from = 0;
  let nope = $state(false);
  async function mine() { const p = await host.here(); if (p) { s.lat = p.lat; s.lon = p.lon; s.name = ''; nope = false; } else nope = true; }
</script>

<canvas bind:this={canvas} aria-label={t('The sky, facing {way}', { way: wind(face) })} onpointerdown={(e) => { from = e.clientX; canvas?.setPointerCapture(e.pointerId); }} onpointermove={(e) => { if (e.buttons) { face = (face - (e.clientX - from) * 0.28 + 360) % 360; from = e.clientX; } }}></canvas>
<label>{t('{time}, facing {way}', { time: when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), way: wind(face) })}<input type="range" min="-3" max="9" step="0.25" bind:value={hour} aria-label={t('Hour of the night')} /></label>
<div class="seg">{#each sky.groups as x, i}<button aria-pressed={picked === i} onclick={() => choose(i)} lang={tongue()}>{x.t}</button>{/each}</div>
<article class="card" lang={tongue()}>
  <h3 aria-level="2">{g.t}</h3>
  <span class="eyebrow">{look && look.alt > 8 ? t('Look {way}, {n} degrees up', { way: wind(look.az), n: Math.round(look.alt) }) : t('Below the horizon at this hour')}</span>
  {#if g.word}<p class="note">{g.word}</p>{/if}<p>{g.x}</p><Ref at={g.ref} />
</article>
<h2>{t('Where you are')}</h2>
<div class="line even">
  <select value={s.name} onchange={(e) => { const c = CITIES.find((x) => x[0] === e.currentTarget.value); if (c) [s.name, s.lat, s.lon] = c; }} aria-label={t('City')}>{#if !s.name}<option value="">{t('Your own place')}</option>{/if}{#each CITIES as c}<option>{c[0]}</option>{/each}</select>
  <button class="btn soft" onclick={mine}>{t('Use my place')}</button>
</div>
{#if nope}<p class="note">{t('Your place could not be read. Pick the nearest city instead.')}</p>{/if}
<p class="note">{t('Your place stays on this device. Drag the sky to turn around.')}</p>

<style>canvas { display: block; width: calc(100% + 2 * var(--space-5)); height: min(66vh, 560px); margin: 0 calc(-1 * var(--space-5)); touch-action: pan-y; cursor: grab; }</style>
