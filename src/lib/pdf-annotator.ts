// pdf-reader-annotator (Wave F flagship): model anotasi PDF sejati.
// Koordinat model: fraksi halaman 0..1, asal kiri-atas (koordinat layar).
// Penulisan: objek /Annot PDF asli (Highlight, Underline, Text, FreeText,
// Ink) + appearance stream buatan sendiri via pdf-lib level rendah, atau
// diratakan (flatten) ke isi halaman. pdf-lib diteruskan sebagai parameter
// agar chunk-nya tetap lazy (diimpor dinamis komponen).

export type JenisAnotasi = 'sorot' | 'garis-bawah' | 'catatan' | 'teks' | 'tinta';

export interface Titik { x: number; y: number }
export interface Anotasi {
  id: string;
  jenis: JenisAnotasi;
  halaman: number; // 1-based
  x: number; y: number; w: number; h: number; // fraksi, kiri-atas
  titik?: Titik[]; // khusus tinta, fraksi
  warna: string; // hex #rrggbb
  isi: string; // Contents / teks bebas
  ukuranFont?: number; // pt, khusus teks bebas
}

export const SUBTYPE_PDF: Record<JenisAnotasi, string> = {
  sorot: 'Highlight', 'garis-bawah': 'Underline', catatan: 'Text',
  teks: 'FreeText', tinta: 'Ink',
};
export const LABEL_JENIS: Record<JenisAnotasi, string> = {
  sorot: 'Sorotan', 'garis-bawah': 'Garis bawah', catatan: 'Catatan tempel',
  teks: 'Teks bebas', tinta: 'Coretan tinta',
};
export const LABEL_JENIS_EN: Record<JenisAnotasi, string> = {
  sorot: 'Highlight', 'garis-bawah': 'Underline', catatan: 'Sticky note',
  teks: 'Free text', tinta: 'Ink stroke',
};

export function hexKeRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [1, 0.85, 0.2];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
const f = (n: number) => Math.round(n * 1000) / 1000;

/** Fraksi kiri-atas -> Rect PDF [x1,y1,x2,y2] (asal kiri-bawah, pt). */
export function rectPdf(a: Pick<Anotasi, 'x' | 'y' | 'w' | 'h'>, lebarPt: number, tinggiPt: number): [number, number, number, number] {
  return [
    f(a.x * lebarPt), f((1 - a.y - a.h) * tinggiPt),
    f((a.x + a.w) * lebarPt), f((1 - a.y) * tinggiPt),
  ];
}
/** QuadPoints markup: urutan PDF 32000: kiri-atas, kanan-atas, kiri-bawah, kanan-bawah. */
export function quadPoints(r: [number, number, number, number]): number[] {
  return [r[0], r[3], r[2], r[3], r[0], r[1], r[2], r[1]];
}

/** Escape string literal PDF (kurung + backslash); non-ASCII -> '?' di appearance,
 *  Contents tetap utuh via PDFHexString UTF-16BE. */
export function escapePdfText(s: string): string {
  return s.replace(/[^\x20-\x7e]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

export interface Appearance { isi: string; sumberDaya?: Record<string, unknown> }

/** Appearance stream buatan sendiri, koordinat lokal 0..w, 0..h (kiri-bawah). */
export function appearanceAnotasi(a: Anotasi, lebarPt: number, tinggiPt: number, fontRef?: unknown): Appearance {
  const [r, g, b] = hexKeRgb(a.warna);
  const w = Math.max(1, a.w * lebarPt), h = Math.max(1, a.h * tinggiPt);
  const warnaIsi = `${f(r)} ${f(g)} ${f(b)} rg`;
  const warnaGaris = `${f(r)} ${f(g)} ${f(b)} RG`;
  switch (a.jenis) {
    case 'sorot':
      return {
        isi: `q /GS0 gs ${warnaIsi} 0 0 ${f(w)} ${f(h)} re f Q`,
        sumberDaya: { ExtGState: { GS0: { Type: 'ExtGState', CA: 0.45, ca: 0.45, BM: 'Multiply' } } },
      };
    case 'garis-bawah': {
      const tebal = Math.max(1.2, h * 0.09);
      return { isi: `q ${warnaGaris} ${f(tebal)} w 0 ${f(tebal / 2 + 1)} m ${f(w)} ${f(tebal / 2 + 1)} l S Q` };
    }
    case 'catatan': {
      const s = Math.min(w, h);
      return {
        isi: `q ${warnaIsi} 0 0 ${f(s)} ${f(s)} re f 0.25 0.2 0 rg ` +
          `${f(s * 0.18)} ${f(s * 0.68)} ${f(s * 0.64)} ${f(s * 0.09)} re f ` +
          `${f(s * 0.18)} ${f(s * 0.48)} ${f(s * 0.64)} ${f(s * 0.09)} re f ` +
          `${f(s * 0.18)} ${f(s * 0.28)} ${f(s * 0.42)} ${f(s * 0.09)} re f Q`,
      };
    }
    case 'teks': {
      const ukuran = a.ukuranFont ?? 14;
      const baris = (a.isi || 'Teks').split('\n').slice(0, 12);
      const teks = baris.map((t, i) =>
        `${i === 0 ? '' : `0 ${f(-ukuran * 1.25)} Td `}(${escapePdfText(t)}) Tj`).join(' ');
      return {
        isi: `q ${warnaIsi} BT /F1 ${f(ukuran)} Tf 2 ${f(h - ukuran - 2)} Td ${teks} ET Q`,
        sumberDaya: fontRef ? { Font: { F1: fontRef } } : undefined,
      };
    }
    case 'tinta': {
      const titik = a.titik ?? [];
      if (titik.length < 2) return { isi: '' };
      const jalur = titik.map((t, i) => {
        const px = (t.x - a.x) * lebarPt, py = (a.y + a.h - t.y) * tinggiPt;
        return `${f(px)} ${f(py)} ${i === 0 ? 'm' : 'l'}`;
      }).join(' ');
      return { isi: `q ${warnaGaris} 2.5 w 1 J 1 j ${jalur} S Q` };
    }
  }
}

function tanggalPdf(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const off = -d.getTimezoneOffset();
  const tanda = off >= 0 ? '+' : '-';
  return `D:${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${tanda}${p(Math.floor(Math.abs(off) / 60))}'${p(Math.abs(off) % 60)}'`;
}

/**
 * Tulis anotasi sebagai objek /Annot sejati ke dokumen pdf-lib yang sudah
 * dimuat. Anotasi lama dipertahankan (ditambah, bukan diganti).
 */
export async function tulisAnotasiSejati(lib: any, doc: any, daftar: Anotasi[], penulis: string, locale: 'id' | 'en' = 'id'): Promise<number> {
  const ctx = doc.context;
  const font = await doc.embedFont(lib.StandardFonts.Helvetica);
  let ditulis = 0;
  for (const a of daftar) {
    const page = doc.getPage(a.halaman - 1);
    if (!page) continue;
    const { width: W, height: H } = page.getSize();
    const rect = rectPdf(a, W, H);
    const ap = appearanceAnotasi(a, W, H, font.ref);
    const apStream = ctx.flateStream(ap.isi, ctx.obj({
      Type: 'XObject', Subtype: 'Form',
      BBox: [0, 0, Math.max(1, rect[2] - rect[0]), Math.max(1, rect[3] - rect[1])],
    }));
    if (ap.sumberDaya) apStream.dict.set(lib.PDFName.of('Resources'), ctx.obj(ap.sumberDaya));
    const apRef = ctx.register(apStream);
    const [r, g, b] = hexKeRgb(a.warna);
    const dict: Record<string, unknown> = {
      Type: 'Annot', Subtype: SUBTYPE_PDF[a.jenis], Rect: rect, F: 4,
      C: [f(r), f(g), f(b)],
      Contents: lib.PDFHexString.fromText(a.isi || (locale === 'en' ? LABEL_JENIS_EN : LABEL_JENIS)[a.jenis]),
      T: lib.PDFHexString.fromText(penulis || 'free-toolkits'),
      M: lib.PDFString.of(tanggalPdf()),
      Border: [0, 0, 0],
      AP: { N: apRef },
    };
    if (a.jenis === 'sorot' || a.jenis === 'garis-bawah') dict.QuadPoints = quadPoints(rect);
    if (a.jenis === 'sorot') dict.CA = 0.45;
    if (a.jenis === 'catatan') { dict.Icon = 'Comment'; dict.Open = false; }
    if (a.jenis === 'teks') {
      dict.DA = lib.PDFString.of(`${f(r)} ${f(g)} ${f(b)} rg /Helv ${a.ukuranFont ?? 14} Tf`);
    }
    if (a.jenis === 'tinta') {
      dict.InkList = [(a.titik ?? []).flatMap((t) => [f(t.x * W), f((1 - t.y) * H)])];
      dict.BS = { W: 2.5 };
    }
    const ref = ctx.register(ctx.obj(dict));
    let annots = page.node.lookup(lib.PDFName.of('Annots'));
    if (!annots || typeof annots.push !== 'function') {
      annots = ctx.obj([]);
      page.node.set(lib.PDFName.of('Annots'), annots);
    }
    annots.push(ref);
    ditulis++;
  }
  return ditulis;
}

/** Ratakan: bakar anotasi ke isi halaman (tidak bisa diedit lagi). */
export async function ratakanAnotasi(lib: any, doc: any, daftar: Anotasi[]): Promise<number> {
  const font = await doc.embedFont(lib.StandardFonts.Helvetica);
  let n = 0;
  for (const a of daftar) {
    const page = doc.getPage(a.halaman - 1);
    if (!page) continue;
    const { width: W, height: H } = page.getSize();
    const [x1, y1, x2, y2] = rectPdf(a, W, H);
    const [r, g, b] = hexKeRgb(a.warna);
    const warna = lib.rgb(r, g, b);
    if (a.jenis === 'sorot') {
      page.drawRectangle({ x: x1, y: y1, width: x2 - x1, height: y2 - y1, color: warna, opacity: 0.45, blendMode: lib.BlendMode.Multiply });
    } else if (a.jenis === 'garis-bawah') {
      page.drawLine({ start: { x: x1, y: y1 + 2 }, end: { x: x2, y: y1 + 2 }, thickness: 2, color: warna });
    } else if (a.jenis === 'catatan') {
      page.drawRectangle({ x: x1, y: y1, width: x2 - x1, height: y2 - y1, color: warna });
      page.drawText('!', { x: x1 + (x2 - x1) / 2 - 3, y: y1 + (y2 - y1) / 2 - 5, size: 13, font, color: lib.rgb(0.2, 0.15, 0) });
      if (a.isi) page.drawText(a.isi.slice(0, 90), { x: x2 + 6, y: y2 - 12, size: 10, font, color: lib.rgb(0.15, 0.15, 0.15), maxWidth: Math.max(60, W - x2 - 16), lineHeight: 13 });
    } else if (a.jenis === 'teks') {
      page.drawText(a.isi || 'Teks', { x: x1 + 2, y: y2 - (a.ukuranFont ?? 14) - 2, size: a.ukuranFont ?? 14, font, color: warna, maxWidth: Math.max(40, x2 - x1), lineHeight: (a.ukuranFont ?? 14) * 1.25 });
    } else if (a.jenis === 'tinta' && (a.titik?.length ?? 0) > 1) {
      const t = a.titik!;
      for (let i = 1; i < t.length; i++) {
        page.drawLine({
          start: { x: t[i - 1].x * W, y: (1 - t[i - 1].y) * H },
          end: { x: t[i].x * W, y: (1 - t[i].y) * H },
          thickness: 2.5, color: warna, lineCap: lib.LineCapStyle.Round,
        });
      }
    }
    n++;
  }
  return n;
}

/** Kotak pembungkus titik tinta (fraksi) dengan bantalan minimum. */
export function kotakTitik(titik: Titik[]): { x: number; y: number; w: number; h: number } {
  const xs = titik.map((t) => t.x), ys = titik.map((t) => t.y);
  const x = Math.max(0, Math.min(...xs) - 0.004), y = Math.max(0, Math.min(...ys) - 0.004);
  return {
    x, y,
    w: Math.min(1 - x, Math.max(...xs) - Math.min(...xs) + 0.008),
    h: Math.min(1 - y, Math.max(...ys) - Math.min(...ys) + 0.008),
  };
}
