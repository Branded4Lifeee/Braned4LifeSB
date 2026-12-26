// The picture of a milestone, to keep or to send: an engraving, how long it
// has been and a verse. It never says what from, unless the words chosen do.
import { artPath, host } from './host';

export async function markPicture(big: string, small: string, verse: string, ref: string, art: number): Promise<Blob | null> {
  const w = 1080;
  const h = 1350;
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const c = canvas.getContext('2d')!;
  await Promise.all(['600 20px Spectral', '400 20px Spectral'].map((f) => document.fonts.load(f)));
  c.fillStyle = '#0b0908';
  c.fillRect(0, 0, w, h);
  const file = await host.asset(artPath(art, true));
  if (file) {
    const p = await createImageBitmap(file);
    const k = Math.max(w / p.width, 940 / p.height);
    c.drawImage(p, (w - p.width * k) / 2, (940 - p.height * k) / 2, p.width * k, p.height * k);
  }
  const shade = c.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(11,9,8,0.25)');
  shade.addColorStop(0.36, 'rgba(11,9,8,0.45)');
  shade.addColorStop(0.62, 'rgba(11,9,8,0.96)');
  shade.addColorStop(1, '#0b0908');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
  c.textAlign = 'left';
  c.fillStyle = '#f0bf62';
  let size = 230;
  do c.font = `600 ${size}px Spectral, serif`;
  while (c.measureText(big).width > w - 160 && (size -= 8) > 60);
  c.fillText(big, 76, 860);
  c.fillStyle = '#f6ecd8';
  if (small) {
    c.font = '600 52px Spectral, serif';
    c.fillText(small, 82, 935, w - 160);
  }
  // The verse, smaller until it fits.
  let words: string[] = [];
  let line = 54;
  for (; line >= 30; line -= 4) {
    c.font = `400 ${line}px Spectral, serif`;
    words = [''];
    for (const x of verse.split(' ')) {
      const next = `${words.at(-1)} ${x}`.trim();
      if (c.measureText(next).width > w - 164 && words.at(-1)) words.push(x);
      else words[words.length - 1] = next;
    }
    if (words.length * line * 1.32 < 225) break;
  }
  const top = 1010;
  words.slice(0, Math.floor(250 / (line * 1.32))).forEach((x, i) => c.fillText(x, 82, top + i * line * 1.32));
  c.fillStyle = '#c9b48a';
  c.font = '400 34px Spectral, serif';
  c.fillText(ref, 82, h - 62);
  c.textAlign = 'right';
  c.fillText('branded4life.net', w - 80, h - 62);
  return new Promise((give) => canvas.toBlob(give, 'image/jpeg', 0.92));
}
