// What frames the big picture in each look with scenery, and the small lights
// that drift over it. All of it is drawn here; nothing is a photograph or a picture file.

/** Plain markup, written here and never from anyone's words. */
export const SCENERY: Record<string, string> = {
  candle: '<div class="flick"></div>',
  water: '<div class="rip"></div>',
  'scene-candle': [
    `<div class="flick"></div>`,
    `<svg class="at" style="right:14px;bottom:0;width:66px;height:94px" viewBox="0 0 100 143" aria-hidden="true"><defs><linearGradient id="rm-wax"><stop stop-color="#b98a4e"/><stop offset=".35" stop-color="#ffe9bd"/><stop offset="1" stop-color="#8a5a2a"/></linearGradient><radialGradient id="rm-halo"><stop stop-color="#ffb84a" stop-opacity=".75"/><stop offset="1" stop-color="#ff8a1e" stop-opacity="0"/></radialGradient><linearGradient id="rm-fire" x2="0" y2="1"><stop stop-color="#ff9d2e"/><stop offset=".55" stop-color="#ffe08a"/><stop offset="1" stop-color="#fffbe6"/></linearGradient></defs><path d="M8 78q10 5 20 0V130H8z" fill="url(#rm-wax)"/><path d="M8 78q1 14 3 20t3-14q2 8 4 3l10 -9z" fill="#fff0cf"/><path d="M18 81v-9" stroke="#2a1608" stroke-width="1.600"/><circle cx="18" cy="62" r="26" fill="url(#rm-halo)"/><path class="flame " d="M18 46c8 11 9 17 6 22a7 7 0 0 1-12 0c-3-5-2-11 6-22z" fill="url(#rm-fire)"/><path d="M64 92q12 5 24 0V130H64z" fill="url(#rm-wax)"/><path d="M64 92q1 14 3 20t3-14q2 8 4 3l14 -9z" fill="#fff0cf"/><path d="M76 95v-9" stroke="#2a1608" stroke-width="1.600"/><circle cx="76" cy="76" r="26" fill="url(#rm-halo)"/><path class="flame f2" d="M76 60c8 11 9 17 6 22a7 7 0 0 1-12 0c-3-5-2-11 6-22z" fill="url(#rm-fire)"/><path d="M34 50q12 5 24 0V130H34z" fill="url(#rm-wax)"/><path d="M34 50q1 14 3 20t3-14q2 8 4 3l14 -9z" fill="#fff0cf"/><path d="M46 53v-9" stroke="#2a1608" stroke-width="1.600"/><circle cx="46" cy="34" r="26" fill="url(#rm-halo)"/><path class="flame " d="M46 18c8 11 9 17 6 22a7 7 0 0 1-12 0c-3-5-2-11 6-22z" fill="url(#rm-fire)"/><path d="M0 126q50 12 100 0v5q-50 13-100 0z" fill="#8a5b22"/><path d="M0 126q50 12 100 0" fill="none" stroke="#f0c273" stroke-width="1.500"/></svg>`,
  ].join(''),
  'scene-woods': [
    `<i class="beam" style="left:0;top:0;bottom:0;width:18px"></i><i class="beam" style="right:0;top:0;bottom:0;width:18px"></i><i class="beam" style="left:0;right:0;top:0;height:62px"></i>`,
    `<svg class="at" style="right:74px;top:58px;width:60px;height:124px" viewBox="0 0 60 124" aria-hidden="true"><defs><radialGradient id="rm-glow"><stop stop-color="#ffcf6a" stop-opacity=".7"/><stop offset="1" stop-color="#ffab3a" stop-opacity="0"/></radialGradient></defs><g class="lamp"><path d="M30 0V44" stroke="#c9a26a" stroke-width="2.500" stroke-dasharray="4 1.500"/><circle cx="30" cy="84" r="66" fill="url(#rm-glow)"/><path d="M20 58a10 12 0 0 1 20 0" fill="none" stroke="#1b120a" stroke-width="3"/><path d="M18 58h24l5 9H13z" fill="#1b120a"/><path d="M16 67h28v34H16z" fill="#ffc65a55" stroke="#1b120a" stroke-width="3"/><path d="M30 67v34" stroke="#1b120a" stroke-width="1.500"/><path class="flame" d="M30 76c5 7 6 11 4 15a5 5 0 0 1-8 0c-2-4-1-8 4-15z" fill="#fff0b4"/><path d="M12 101h36v6H12z" fill="#1b120a"/></g></svg>`,
  ].join(''),
  'scene-fantasy': [
    `<div class="tint"></div>`,
    `<svg class="l" style="width:50.2%;height:34%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" ><path d="M0 0H100C94 34 0 30 0 100z" fill="#111634"/><path d="M100 0C94 34 0 30 0 100" fill="none" stroke="#e5c878" stroke-width="3"/><path d="M100 7C93 38 4 34 4 100" fill="none" stroke="#e5c87899" stroke-width="1"/></svg>`,
    `<svg class="r" style="width:50.2%;height:34%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" ><path d="M0 0H100C94 34 0 30 0 100z" fill="#111634"/><path d="M100 0C94 34 0 30 0 100" fill="none" stroke="#e5c878" stroke-width="3"/><path d="M100 7C93 38 4 34 4 100" fill="none" stroke="#e5c87899" stroke-width="1"/></svg>`,
    `<svg class="at" style="left:calc(50% - 26px);top:4px;width:52px;height:62px" viewBox="0 0 52 62" aria-hidden="true"><path d="M26 0l9 12-9 12-9-12z" fill="#86e3c6" stroke="#f3dc98" stroke-width="2"/><path d="M26 3v18M18 12h16" stroke="#eafff8aa"/><path d="M26 25v24" stroke="#e5c878" stroke-width="1.500"/><path d="M26 47l3 7-3 8-3-8z" fill="#f3dc98"/></svg>`,
    `<svg class="at" style="left:58px;top:14px;width:70px;height:60px" viewBox="0 0 70 60" aria-hidden="true"><g fill="none" stroke="#e5c878" stroke-width="1.600" stroke-linecap="round"><path d="M4 30c18-20 34-20 48-10 9 7 4 18-4 15-6-3-2-10 3-7"/><path d="M22 19c0-9 7-14 14-14-1 7-6 11-14 14zM16 24c-2 8 2 14 8 16 2-6-1-12-8-16z" fill="#e5c87855"/></g></svg>`,
    `<svg class="at" style="right:58px;top:14px;transform:scaleX(-1);width:70px;height:60px" viewBox="0 0 70 60" aria-hidden="true"><g fill="none" stroke="#e5c878" stroke-width="1.600" stroke-linecap="round"><path d="M4 30c18-20 34-20 48-10 9 7 4 18-4 15-6-3-2-10 3-7"/><path d="M22 19c0-9 7-14 14-14-1 7-6 11-14 14zM16 24c-2 8 2 14 8 16 2-6-1-12-8-16z" fill="#e5c87855"/></g></svg>`,
  ].join(''),
  'scene-glass': [
    `<svg class="l" style="width:100%;height:100%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" ><defs><linearGradient id="rm-g1" x2="1" y2="1"><stop stop-color="#f0505f" stop-opacity=".85"/><stop offset="1" stop-color="#7c1220" stop-opacity=".75"/></linearGradient><linearGradient id="rm-g2" x2="0" y2="1"><stop stop-color="#4f86ff" stop-opacity=".8"/><stop offset="1" stop-color="#173a96" stop-opacity=".6"/></linearGradient><linearGradient id="rm-g3" x2="1" y2="1"><stop stop-color="#2fc48d" stop-opacity=".8"/><stop offset="1" stop-color="#0a5a3e" stop-opacity=".65"/></linearGradient><linearGradient id="rm-g4" x2="1" y2="1"><stop stop-color="#ffc64a" stop-opacity=".7"/><stop offset="1" stop-color="#a8640c" stop-opacity=".5"/></linearGradient><linearGradient id="rm-g5" x2="0" y2="1"><stop stop-color="#a85cf0" stop-opacity=".7"/><stop offset="1" stop-color="#4b1880" stop-opacity=".5"/></linearGradient></defs><g stroke="#07070b" stroke-width="6"><path d="M0 0H50V17H20L0 24z" fill="url(#rm-g2)"/><path d="M50 0H100V24L80 17H50z" fill="url(#rm-g2)"/><path d="M0 24L20 17 13 34 0 38z" fill="url(#rm-g1)"/><path d="M100 24L80 17 87 34 100 38z" fill="url(#rm-g3)"/><path d="M0 38L13 34 9 52 0 55z" fill="url(#rm-g4)"/><path d="M100 38L87 34 91 52 100 55z" fill="url(#rm-g5)"/><path d="M0 55L9 52 6 72 0 74z" fill="url(#rm-g3)"/><path d="M100 55L91 52 94 72 100 74z" fill="url(#rm-g1)"/></g></svg>`,
    `<svg class="at" style="left:calc(50% - 104px);top:-112px;width:208px;height:208px" viewBox="-104 -104 208 208" aria-hidden="true"><g stroke="#07070b" stroke-width="3.500"><circle r="100" fill="#1d3f9ccc"/><g transform="rotate(0)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#c62b3bcc"/><circle cx="24" cy="86" r="8" fill="#138f63cc"/></g><g transform="rotate(30)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#e8a21ccc"/><circle cx="24" cy="86" r="8" fill="#7d35bdcc"/></g><g transform="rotate(60)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#138f63cc"/><circle cx="24" cy="86" r="8" fill="#c62b3bcc"/></g><g transform="rotate(90)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#7d35bdcc"/><circle cx="24" cy="86" r="8" fill="#e8a21ccc"/></g><g transform="rotate(120)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#c62b3bcc"/><circle cx="24" cy="86" r="8" fill="#138f63cc"/></g><g transform="rotate(150)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#e8a21ccc"/><circle cx="24" cy="86" r="8" fill="#7d35bdcc"/></g><g transform="rotate(180)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#138f63cc"/><circle cx="24" cy="86" r="8" fill="#c62b3bcc"/></g><g transform="rotate(210)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#7d35bdcc"/><circle cx="24" cy="86" r="8" fill="#e8a21ccc"/></g><g transform="rotate(240)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#c62b3bcc"/><circle cx="24" cy="86" r="8" fill="#138f63cc"/></g><g transform="rotate(270)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#e8a21ccc"/><circle cx="24" cy="86" r="8" fill="#7d35bdcc"/></g><g transform="rotate(300)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#138f63cc"/><circle cx="24" cy="86" r="8" fill="#c62b3bcc"/></g><g transform="rotate(330)"><path d="M0 30C18 44 18 66 0 88C-18 66 -18 44 0 30z" fill="#7d35bdcc"/><circle cx="24" cy="86" r="8" fill="#e8a21ccc"/></g><circle r="28" fill="#ffdf7ae0"/><path d="M0-28V28M-28 0H28" /><circle r="100" fill="none" stroke-width="6"/></g></svg>`,
  ].join(''),
  'scene-scroll': [
    `<i class="roll"></i>`,
  ].join(''),
  'scene-desert': [
    `<svg class="l" style="width:50.2%;height:24%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" ><path d="M0 0H100C40 2 6 34 0 100z" fill="#25244a"/><path d="M100 0C40 2 6 34 0 100" fill="none" stroke="#ffa766" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/></svg>`,
    `<svg class="r" style="width:50.2%;height:24%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" ><path d="M0 0H100C40 2 6 34 0 100z" fill="#25244a"/><path d="M100 0C40 2 6 34 0 100" fill="none" stroke="#ffa766" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/></svg>`,
    `<svg class="at" style="right:78px;top:78px;width:44px;height:44px" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="22" fill="#ffe9c820"/><path d="M27 6a16 16 0 1 0 10 25A14 14 0 0 1 27 6z" fill="#ffeccb"/></svg>`,
    `<svg class="low" style="width:100%;height:46%" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" ><path d="M0 40C20 22 40 26 58 36S88 30 100 22V100H0z" fill="#8c4a45c0"/><path d="M0 58C26 40 44 60 66 54S92 44 100 48V100H0z" fill="#6d3839f2"/></svg>`,
    `<svg class="at" style="right:26px;bottom:calc(46% * .46);width:74px;height:48px" viewBox="0 0 74 48" aria-hidden="true"><path d="M4 46C18 34 26 20 34 6c10 14 22 28 38 40z" fill="#2b1721"/><path d="M34 6V0M34 20c-3 10-5 18-9 26h17c-4-8-7-16-8-26z" stroke="#2b1721" fill="#ffc06a"/></svg>`,
  ].join(''),
  'scene-water': [
    `<div class="sea"></div><div class="rays"></div><div class="rip"></div><div class="whale" style="position:absolute;top:15%;left:0">`,
    `<svg class="at" style="left:0;top:0;width:230px;height:92px" viewBox="0 0 230 92" aria-hidden="true"><path d="M6 46C20 18 70 8 118 20c34 9 56 20 74 20 8-10 20-18 34-18-3 9-10 16-20 22 8 6 14 14 15 23-13-2-24-9-31-19-24 6-44 26-84 28C58 78 18 74 6 46z" fill="#021a22" opacity=".8"/><path d="M78 66c4 12 14 20 28 24-1-12-6-20-14-27z" fill="#021a22" opacity=".8"/><path d="M10 52c20 10 46 12 70 6" stroke="#6fc7c4" stroke-opacity=".4" fill="none"/><circle cx="34" cy="42" r="2.200" fill="#c8fff2" opacity=".7"/></svg>`,
    `</div>`,
  ].join(''),
};

type Kind = 'up' | 'fall' | 'wander' | 'still' | 'rings';
export interface Air {
  color: string;
  count: number;
  kind: Kind;
  size: number;
}
const air = (color: string, count: number, kind: Kind, size: number): Air => ({ color, count, kind, size });
export const AIR: Record<string, Air | undefined> = {
  candle: air('#ffb45a', 22, 'up', 1.5),
  woods: air('#d9f27a', 16, 'wander', 1.7),
  fantasy: air('#9ff5dc', 26, 'up', 1.5),
  desert: air('#fff1d6', 34, 'still', 1.2),
  water: air('#d6fff6', 14, 'rings', 3),
  'scene-candle': air('#ffb45a', 26, 'up', 1.6),
  'scene-woods': air('#d9f27a', 18, 'wander', 1.8),
  'scene-fantasy': air('#9ff5dc', 30, 'up', 1.6),
  'scene-glass': air('#ffe9a8', 18, 'fall', 1.2),
  'scene-desert': air('#fff1d6', 40, 'still', 1.3),
  'scene-water': air('#d6fff6', 20, 'rings', 3.4),
};

/** Draws the lights on a canvas until the returned function is called. Rests while the picture is out of sight. */
export function drift(canvas: HTMLCanvasElement, a: Air): () => void {
  const x = canvas.getContext('2d');
  if (!x) return () => {};
  canvas.width = Math.min(canvas.clientWidth, 900) || 390;
  canvas.height = (canvas.clientHeight * canvas.width) / (canvas.clientWidth || 390);
  x.fillStyle = x.strokeStyle = a.color;
  const bits = Array.from({ length: a.count }, () => ({ x: Math.random(), y: Math.random(), v: 0.02 + Math.random() * 0.04, r: a.size * (0.5 + Math.random() * 0.8), k: Math.random() * 6 }));
  const rises = a.kind === 'up' || a.kind === 'rings';
  let raf = 0;
  let last = 0;
  const draw = (t: number) => {
    x.clearRect(0, 0, canvas.width, canvas.height);
    for (const b of bits) {
      const p = (b.y + t * b.v) % 1;
      const y = rises ? 1 - p : a.kind === 'fall' ? p : a.kind === 'still' ? b.y * 0.42 : b.y * 0.8 + Math.sin(t * b.v * 9 + b.k) * 0.06;
      const px = b.x + (a.kind === 'still' ? 0 : Math.sin(t * b.v * 12 + b.k) * 0.05);
      x.globalAlpha = (rises || a.kind === 'fall' ? Math.sin(p * Math.PI) : 1) * (0.45 + 0.45 * Math.sin(t * (1 + b.v * 20) + b.k));
      x.beginPath();
      x.arc(px * canvas.width, y * canvas.height, b.r, 0, 7);
      if (a.kind === 'rings') x.stroke();
      else x.fill();
      if (a.kind === 'wander' || a.kind === 'up') {
        x.globalAlpha *= 0.22;
        x.beginPath();
        x.arc(px * canvas.width, y * canvas.height, b.r * 3.5, 0, 7);
        x.fill();
      }
    }
  };
  const step = (now: number) => {
    raf = requestAnimationFrame(step);
    if (now - last < 33) return;
    last = now;
    draw(now / 1000);
  };
  const seen = new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (e.isIntersecting) raf = requestAnimationFrame(step);
  });
  seen.observe(canvas);
  return () => {
    seen.disconnect();
    cancelAnimationFrame(raf);
  };
}
