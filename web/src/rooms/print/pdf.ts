// Writes pages of set type as a PDF: words, boxes and lines, with the fonts
// inside, so a print shop needs nothing else. Measures are in points, from the
// top left of the page.
import type { Font } from './font';

export type Face = 'text' | 'bold' | 'hebrew';
export type Ink = [number, number, number];
export type Op =
  /** Words on one line from [x], its foot at [y]; [gap] is added to each space. */
  | { k: 'words'; x: number; y: number; f: Face; size: number; ink: Ink; text: string; gap?: number }
  | { k: 'box'; x: number; y: number; w: number; h: number; ink: Ink }
  | { k: 'line'; x: number; y: number; w: number; ink: Ink; thick: number }
  /** A photo as JPEG, [pw] by [ph] pixels; [look] is what the canvas draws. */
  | { k: 'pic'; x: number; y: number; w: number; h: number; jpeg: Uint8Array; pw: number; ph: number; look: CanvasImageSource };
export interface Sheet {
  ops: Op[];
}
export type Fonts = Partial<Record<Face, Font>> & { text: Font; bold: Font };

export const widthOf = (font: Font, text: string, size: number, gap = 0) => {
  let w = 0;
  for (const c of text) {
    w += (font.wide(font.glyph(c.codePointAt(0)!)) * size) / 1000;
    if (c === ' ') w += gap;
  }
  return w;
};

async function squeeze(bytes: Uint8Array): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(out).arrayBuffer());
}
const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);
const hex = (n: number) => n.toString(16).padStart(4, '0');
const n2 = (n: number) => String(Math.round(n * 100) / 100);
/** A title as PDF writes any language: UTF-16 in hex. */
const wide = (s: string) => `<feff${Array.from({ length: s.length }, (_, i) => hex(s.charCodeAt(i))).join('')}>`;

export async function writePdf(sheets: Sheet[], size: { w: number; h: number }, fonts: Fonts, title: string, busy: (done: number) => void = () => {}): Promise<Blob> {
  const parts: Uint8Array[] = [ascii('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n')];
  const at: number[] = [];
  let length = parts[0].length;
  const put = (b: Uint8Array) => {
    parts.push(b);
    length += b.length;
  };
  const object = (id: number, dict: string, stream?: Uint8Array) => {
    at[id] = length;
    put(ascii(`${id} 0 obj\n${stream ? dict.replace(/>>$/, `/Length ${stream.length}>>`) : dict}\n`));
    if (stream) {
      put(ascii('stream\n'));
      put(stream);
      put(ascii('\nendstream\n'));
    }
    put(ascii('endobj\n'));
  };
  const faces = (Object.keys(fonts) as Face[]).filter((f) => fonts[f]);
  const used = new Map(faces.map((f) => [f, new Map<number, number>()]));
  // 1 the catalog, 2 the pages, 3 about it; five objects for each font; then two for each page.
  const fontAt = (i: number) => 4 + i * 5;
  const pageAt = (i: number) => 4 + faces.length * 5 + i * 2;
  // The photos come after the pages, each once.
  const pics: Uint8Array[] = [];
  const picAt = (jpeg: Uint8Array) => { let n = pics.indexOf(jpeg); if (n < 0) n = pics.push(jpeg) - 1; return n; };
  const picSize = new Map<Uint8Array, [number, number]>();

  for (const [i, sheet] of sheets.entries()) {
    const out: string[] = [];
    for (const o of sheet.ops) {
      if (o.k === 'pic') {
        picSize.set(o.jpeg, [o.pw, o.ph]);
        out.push(`q ${n2(o.w)} 0 0 ${n2(o.h)} ${n2(o.x)} ${n2(size.h - o.y - o.h)} cm /P${picAt(o.jpeg)} Do Q`);
        continue;
      }
      const ink = o.ink.map((c) => n2(c)).join(' ');
      if (o.k === 'box') out.push(`${ink} rg ${n2(o.x)} ${n2(size.h - o.y - o.h)} ${n2(o.w)} ${n2(o.h)} re f`);
      else if (o.k === 'line') out.push(`${ink} RG ${n2(o.thick)} w ${n2(o.x)} ${n2(size.h - o.y)} m ${n2(o.x + o.w)} ${n2(size.h - o.y)} l S`);
      else {
        const font = fonts[o.f]!;
        const seen = used.get(o.f)!;
        let row = '';
        let run = '';
        for (const c of o.text) {
          const code = c.codePointAt(0)!;
          const g = font.glyph(code);
          seen.set(g, code);
          run += hex(g);
          if (c === ' ' && o.gap) {
            row += `<${run}>${n2((-o.gap * 1000) / o.size)}`;
            run = '';
          }
        }
        if (run) row += `<${run}>`;
        out.push(`BT ${ink} rg /${o.f} ${n2(o.size)} Tf ${n2(o.x)} ${n2(size.h - o.y)} Td [${row}] TJ ET`);
      }
    }
    const mine = [...new Set(sheet.ops.flatMap((o) => (o.k === 'pic' ? [picAt(o.jpeg)] : [])))];
    object(pageAt(i), `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n2(size.w)} ${n2(size.h)}]/TrimBox[0 0 ${n2(size.w)} ${n2(size.h)}]/Resources<</Font<<${faces.map((f, j) => `/${f} ${fontAt(j)} 0 R`).join('')}>>${mine.length ? `/XObject<<${mine.map((n) => `/P${n} ${pageAt(sheets.length) + n} 0 R`).join('')}>>` : ''}>>/Contents ${pageAt(i) + 1} 0 R>>`);
    object(pageAt(i) + 1, '<</Filter/FlateDecode>>', await squeeze(ascii(out.join('\n'))));
    if (i % 20 === 0) busy(i / sheets.length);
  }

  pics.forEach((jpeg, n) => object(pageAt(sheets.length) + n, `<</Type/XObject/Subtype/Image/Width ${picSize.get(jpeg)![0]}/Height ${picSize.get(jpeg)![1]}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode>>`, jpeg));

  for (const [j, f] of faces.entries()) {
    const font = fonts[f]!;
    const id = fontAt(j);
    const glyphs = [...used.get(f)!].sort((a, b) => a[0] - b[0]);
    object(id, `<</Type/Font/Subtype/Type0/BaseFont/${font.name}/Encoding/Identity-H/DescendantFonts[${id + 1} 0 R]/ToUnicode ${id + 4} 0 R>>`);
    object(id + 1, `<</Type/Font/Subtype/CIDFontType2/BaseFont/${font.name}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${id + 2} 0 R/CIDToGIDMap/Identity/W[${glyphs.map(([g]) => `${g}[${n2(font.wide(g))}]`).join('')}]>>`);
    object(id + 2, `<</Type/FontDescriptor/FontName/${font.name}/Flags 4/FontBBox[${font.box.join(' ')}]/ItalicAngle 0/Ascent ${font.up}/Descent ${font.down}/CapHeight ${Math.round(font.up * 0.7)}/StemV 80/FontFile2 ${id + 3} 0 R>>`);
    object(id + 3, `<</Filter/FlateDecode/Length1 ${font.bytes.length}>>`, await squeeze(font.bytes));
    // So that words can be searched for and copied. A hundred at a time, as the format asks.
    const rows: string[] = [];
    for (let i = 0; i < glyphs.length; i += 100) {
      const some = glyphs.slice(i, i + 100);
      rows.push(`${some.length} beginbfchar\n${some.map(([g, c]) => `<${hex(g)}> <${Array.from({ length: String.fromCodePoint(c).length }, (_, n) => hex(String.fromCodePoint(c).charCodeAt(n))).join('')}>`).join('\n')}\nendbfchar`);
    }
    object(id + 4, '<</Filter/FlateDecode>>', await squeeze(ascii(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /B4L def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n${rows.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`)));
  }
  object(1, '<</Type/Catalog/Pages 2 0 R>>');
  object(2, `<</Type/Pages/Count ${sheets.length}/Kids[${sheets.map((_, i) => `${pageAt(i)} 0 R`).join(' ')}]>>`);
  object(3, `<</Title ${wide(title)}/Producer(Branded 4 Life)>>`);
  const table = length;
  put(ascii(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${at.length}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${table}\n%%EOF\n`));
  busy(1);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

const css = (i: Ink) => `rgb(${i.map((c) => Math.round(c * 255)).join(' ')})`;
/** The same page on a canvas, [k] pixels to a point, to look at before it is made. */
export function paint(c: CanvasRenderingContext2D, sheet: Sheet, size: { w: number; h: number }, fonts: Fonts, k: number) {
  c.setTransform(k, 0, 0, k, 0, 0);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, size.w, size.h);
  for (const o of sheet.ops) {
    if (o.k === 'pic') {
      c.drawImage(o.look, o.x, o.y, o.w, o.h);
      continue;
    }
    c.fillStyle = css(o.ink);
    if (o.k === 'box') c.fillRect(o.x, o.y, o.w, o.h);
    else if (o.k === 'line') c.fillRect(o.x, o.y - o.thick / 2, o.w, Math.max(o.thick, 0.6));
    else {
      c.font = `${o.f === 'bold' ? 600 : 400} ${o.size}px ${o.f === 'hebrew' ? "'Noto Serif Hebrew'" : 'Spectral'}, serif`;
      let x = o.x;
      for (const w of o.text.split(/(?<= )/)) {
        c.fillText(w, x, o.y);
        x += widthOf(fonts[o.f]!, w, o.size, o.gap);
      }
    }
  }
}
