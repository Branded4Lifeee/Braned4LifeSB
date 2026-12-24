// A whole wall as one picture to share.
import { artPath, host } from './host';
import { bounds, hang, lean, TALL, WIDE, type Pin, type PinKind, type Wall } from './wall';

const PAPER: Record<PinKind, string> = { verse: '#efe4cb', note: '#f1cf6b', name: '#dcd6c6', siege: '#1c222b', art: '#f7f3ea', photo: '#f7f3ea' };

function rows(c: CanvasRenderingContext2D, text: string, wide: number, most: number) {
  const out: string[] = [];
  let row = '';
  for (const w of text.split(/\s+/)) {
    const next = row ? `${row} ${w}` : w;
    if (row && c.measureText(next).width > wide) { out.push(row); row = w; } else row = next;
  }
  if (row) out.push(row);
  if (out.length > most) { out.length = most; out[most - 1] = `${out[most - 1].replace(/[\s.,;:]+$/, '')}…`; }
  return out;
}

export async function wallPicture(wall: Wall, title: string): Promise<Blob | null> {
  const b = bounds(wall.pins, 70);
  b.y -= 70;
  b.h += 130;
  const k = Math.min(2, 3200 / Math.max(b.w, b.h));
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(b.w * k), height: Math.round(b.h * k) });
  const c = canvas.getContext('2d')!;
  await Promise.all(['600 20px Spectral', '400 20px Spectral'].map((f) => document.fonts.load(f)));
  const pictures = new Map<string, ImageBitmap>();
  await Promise.all(wall.pins.map(async (p) => {
    if (!p.pic) return;
    const file = p.k === 'photo' ? await host.kept(p.pic) : await host.asset(artPath(Number(p.pic), true));
    if (file) pictures.set(p.id, await createImageBitmap(file));
  }));
  c.scale(k, k);
  const glow = c.createRadialGradient(b.w / 2, b.h * 0.35, 0, b.w / 2, b.h * 0.35, Math.max(b.w, b.h) * 0.75);
  glow.addColorStop(0, '#4a3421');
  glow.addColorStop(0.55, '#231910');
  glow.addColorStop(1, '#0d0906');
  c.fillStyle = glow;
  c.fillRect(0, 0, b.w, b.h);
  c.translate(-b.x, -b.y);
  c.textAlign = 'center';
  c.fillStyle = '#f6ecd8';
  c.font = '600 34px Spectral, serif';
  c.fillText(title, b.x + b.w / 2, b.y + 62, b.w - 60);
  c.textAlign = 'left';
  const one = (p: Pin) => {
    const h = TALL[p.k];
    c.save();
    c.translate(p.x + WIDE / 2, p.y + h / 2);
    c.rotate((lean(p.id) * Math.PI) / 180);
    c.translate(-WIDE / 2, -h / 2);
    c.shadowColor = 'rgb(0 0 0 / 0.7)';
    c.shadowBlur = 18 * k;
    c.shadowOffsetY = 9 * k;
    c.fillStyle = PAPER[p.k];
    c.fillRect(0, 0, WIDE, h);
    c.shadowColor = 'transparent';
    const pic = pictures.get(p.id);
    let y = 32;
    if (p.k === 'art' || p.k === 'photo') {
      const [w, tall] = [WIDE - 18, h - (p.t ? 42 : 19)];
      if (pic) {
        const s = Math.max(w / pic.width, tall / pic.height);
        c.drawImage(pic, (pic.width - w / s) / 2, (pic.height - tall / s) / 2, w / s, tall / s, 9, 9, w, tall);
      }
      if (p.t) { c.fillStyle = '#2a1f14'; c.font = '600 13px Spectral, serif'; c.textAlign = 'center'; c.fillText(rows(c, p.t, WIDE - 18, 1)[0], WIDE / 2, h - 13); }
    } else {
      const head = p.k === 'name' ? 19 : 15;
      c.fillStyle = p.k === 'siege' ? '#f0b95a' : p.k === 'name' ? '#2a1f14' : '#7c2d12';
      c.font = `600 ${head}px Spectral, serif`;
      const heads = p.t ? rows(c, p.t, WIDE - 26, 3) : [];
      for (const r of heads) { c.fillText(r, 13, y); y += head * 1.2; }
      c.fillStyle = p.k === 'siege' ? '#dde4ec' : '#2a1f14';
      const size = p.k === 'note' ? 15 : 13.5;
      c.font = `400 ${size}px Spectral, serif`;
      if (heads.length) y += 2;
      if (p.s) for (const r of rows(c, p.s, WIDE - 26, Math.max(1, Math.floor((h - y) / (size * 1.38)) + 1))) { c.fillText(r, 13, y); y += size * 1.38; }
    }
    c.restore();
  };
  wall.pins.forEach(one);
  const by = new Map(wall.pins.map((p) => [p.id, p]));
  for (const x of wall.threads) {
    const h = hang(by.get(x.a)!, by.get(x.b)!);
    const line = (dx: number, dy: number, ink: string, thick: number) => { c.beginPath(); c.moveTo(h.from.x + dx, h.from.y + dy); c.quadraticCurveTo(h.mid.x + dx, h.mid.y + dy, h.to.x + dx, h.to.y + dy); c.strokeStyle = ink; c.lineWidth = thick; c.lineCap = 'round'; c.stroke(); };
    line(2, 7, 'rgb(0 0 0 / 0.5)', 4);
    line(0, 0, '#d32f22', 3.2);
    if (!x.s) continue;
    const [mx, my] = [(h.from.x + 2 * h.mid.x + h.to.x) / 4, (h.from.y + 2 * h.mid.y + h.to.y) / 4];
    c.font = '600 13px Spectral, serif';
    const text = x.s.length > 60 ? `${x.s.slice(0, 59)}…` : x.s;
    const w = c.measureText(text).width + 18;
    c.fillStyle = '#f7efdc';
    c.fillRect(mx - w / 2, my - 13, w, 25);
    c.strokeStyle = '#8a2a1c';
    c.lineWidth = 1;
    c.strokeRect(mx - w / 2, my - 13, w, 25);
    c.fillStyle = '#2a1f14';
    c.textAlign = 'center';
    c.fillText(text, mx, my + 4.5);
    c.textAlign = 'left';
  }
  for (const p of wall.pins) { c.beginPath(); c.arc(p.x + WIDE / 2, p.y + 6, 6.5, 0, 7); c.fillStyle = '#c4281b'; c.fill(); c.beginPath(); c.arc(p.x + WIDE / 2 - 2, p.y + 4, 1.8, 0, 7); c.fillStyle = 'rgb(255 255 255 / 0.7)'; c.fill(); }
  c.textAlign = 'center';
  c.fillStyle = 'rgb(246 236 216 / 0.6)';
  c.font = '400 16px Spectral, serif';
  c.fillText('branded4life.net', b.x + b.w / 2, b.y + b.h - 26);
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
}
