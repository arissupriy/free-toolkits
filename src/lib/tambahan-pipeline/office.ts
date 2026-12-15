// word-ke-pdf + pdf-ke-word (TAM-10, spec §5.2.5/§5.2.3):
// logika murni bersama kedua arah konversi Office<->PDF.
// Model blok semantik (judul/paragraf/daftar/tabel/gambar)
// adalah bahasa tengahnya: mammoth menghasilkan HTML
// semantik -> blok -> layout halaman -> PDF vektor
// (pdf-lib, office-engine.ts); pdf.js memberi item teks
// berposisi -> blok terklasifikasi -> DOCX (docx).
// Kejujuran fidelitas: ini rekonstruksi semantik, bukan
// layout persis — kolom koran, gambar melayang, header/
// footer kompleks, dan tabel rumit bisa bergeser, dan
// UI menyatakannya sebelum unduh, bukan sesudah kecewa.

// ---- Cap berlabel (ditegakkan sebelum kerja mahal) ----
export const CAP_OFFICE_BYTES = 25 * 1024 * 1024;
export const CAP_PDF_WORD_BYTES = 50 * 1024 * 1024;
export const CAP_PDF_WORD_HALAMAN = 200;
export const CAP_BLOK = 6000;
export const CAP_HALAMAN_HASIL = 200;
export const CAP_EXCEL_BARIS_PDF = 2000;

// ---- Model blok semantik ----
export interface Run {
  teks: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}
export type Blok =
  | { jenis: 'judul'; level: number; runs: Run[] }
  | { jenis: 'paragraf'; runs: Run[] }
  | { jenis: 'kutipan'; runs: Run[] }
  | { jenis: 'daftar'; terurut: boolean; items: Array<{ runs: Run[]; level: number }> }
  | { jenis: 'tabel'; baris: Run[][][]; header: boolean }
  | { jenis: 'gambar'; dataUri?: string; alt: string }
  | { jenis: 'garis' };

export const teksRun = (runs: Run[]): string =>
  runs.map((r) => r.teks).join('').replace(/\s+/g, ' ').trim();

export interface StatistikBlok {
  judul: number; paragraf: number; daftar: number; itemDaftar: number;
  tabel: number; barisTabel: number; gambar: number; kata: number;
}
export function statistikBlok(blocks: Blok[]): StatistikBlok {
  const s: StatistikBlok = {
    judul: 0, paragraf: 0, daftar: 0, itemDaftar: 0,
    tabel: 0, barisTabel: 0, gambar: 0, kata: 0,
  };
  const hitungKata = (runs: Run[]) => {
    const t = teksRun(runs);
    if (t) s.kata += t.split(' ').length;
  };
  for (const b of blocks) {
    if (b.jenis === 'judul') { s.judul++; hitungKata(b.runs); }
    else if (b.jenis === 'paragraf' || b.jenis === 'kutipan') {
      s.paragraf++; hitungKata(b.runs);
    } else if (b.jenis === 'daftar') {
      s.daftar++; s.itemDaftar += b.items.length;
      b.items.forEach((i) => hitungKata(i.runs));
    } else if (b.jenis === 'tabel') {
      s.tabel++; s.barisTabel += b.baris.length;
      b.baris.flat().forEach((sel) => hitungKata(sel));
    } else if (b.jenis === 'gambar') s.gambar++;
  }
  return s;
}

// ---- Deteksi format dari magic bytes ----
export type FormatOffice =
  | 'zip-office' | 'doc-lama' | 'pdf' | 'tidak-dikenal';
export function deteksiFormatOffice(head: Uint8Array): FormatOffice {
  if (head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b
    && head[2] === 0x03 && head[3] === 0x04) return 'zip-office';
  // OLE Compound File: .doc/.xls/.ppt biner lama.
  if (head.length >= 4 && head[0] === 0xd0 && head[1] === 0xcf
    && head[2] === 0x11 && head[3] === 0xe0) return 'doc-lama';
  if (head.length >= 4 && head[0] === 0x25 && head[1] === 0x50
    && head[2] === 0x44 && head[3] === 0x46) return 'pdf';
  return 'tidak-dikenal';
}

/**
 * Elemen DOCX yang tidak terbawa konversi semantik,
 * dideteksi dari daftar entri zip (tanpa membuka isinya):
 * header/footer, catatan kaki, komentar, grafik,
 * SmartArt, objek tertanam, font tertanam.
 */
export function peringatanDariEntriDocx(namaEntri: string[]): string[] {
  const ada = (re: RegExp) => namaEntri.filter((n) => re.test(n)).length;
  const out: string[] = [];
  const headerFooter = ada(/^word\/(header|footer)\d*\.xml$/);
  if (headerFooter) out.push(
    `${headerFooter} header/footer tidak terbawa ke PDF (konversi semantik hanya isi utama).`);
  if (ada(/^word\/(footnotes|endnotes)\.xml$/)) out.push(
    'Catatan kaki/catatan akhir tidak terbawa sebagai catatan — periksa hasil untuk rujukan yang hilang.');
  if (ada(/^word\/comments\.xml$/)) out.push(
    'Komentar peninjau tidak terbawa (memang tidak ikut tercetak di Word).');
  const grafik = ada(/^word\/charts\//);
  if (grafik) out.push(`${grafik} grafik/chart tidak terbawa — ganti dengan gambar bila harus tampil.`);
  if (ada(/^word\/diagrams\//)) out.push(
    'Diagram SmartArt tidak terbawa — ganti dengan gambar bila harus tampil.');
  const tertanam = ada(/^word\/embeddings\//);
  if (tertanam) out.push(`${tertanam} objek tertanam (mis. lembar Excel di dalam dokumen) tidak terbawa.`);
  if (ada(/^word\/fonts\//)) out.push(
    'Font tertanam dokumen tidak dipakai; PDF memakai font standar sehingga tampilan huruf bisa berbeda.');
  return out;
}

// ---- HTML semantik mammoth -> blok ----
// Parser kecil khusus keluaran mammoth (h1-h6, p, ul/ol,
// table, strong/em/u/a, img data-URI, blockquote, hr).
// Hanya teks + gambar data: yang diambil; src eksternal
// TIDAK pernah dimuat (tanpa request jaringan) dan
// dilaporkan sebagai elemen tak terbawa.
const ENTITAS: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
};
export function decodeEntitas(s: string): string {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (m, isi) => {
    if (isi.startsWith('#x')) {
      const n = parseInt(isi.slice(2), 16);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    if (isi.startsWith('#')) {
      const n = parseInt(isi.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITAS[isi] ?? m;
  });
}

interface TokenHtml {
  tag?: string; tutup?: boolean; attrs?: string; teks?: string;
}
function tokenisasiHtml(html: string): TokenHtml[] {
  const out: TokenHtml[] = [];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^<>]*?)?)\s*\/?>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    if (m[4] !== undefined) out.push({ teks: decodeEntitas(m[4]) });
    else out.push({ tag: m[2].toLowerCase(), tutup: m[1] === '/', attrs: m[3] ?? '' });
  }
  return out;
}
const attrHtml = (attrs: string, nama: string): string => {
  const m = attrs.match(new RegExp(`${nama}\\s*=\\s*"([^"]*)"`, 'i'))
    ?? attrs.match(new RegExp(`${nama}\\s*=\\s*'([^']*)'`, 'i'));
  return m ? decodeEntitas(m[1]) : '';
};

/** Gabung run sejenis yang berurutan + rapikan spasi tepi. */
export function rapikanRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    if (!r.teks) continue;
    const akhir = out[out.length - 1];
    if (akhir && !!akhir.bold === !!r.bold && !!akhir.italic === !!r.italic
      && !!akhir.underline === !!r.underline) akhir.teks += r.teks;
    else out.push({ ...r });
  }
  if (out.length) {
    out[0].teks = out[0].teks.replace(/^\s+/, '');
    out[out.length - 1].teks = out[out.length - 1].teks.replace(/\s+$/, '');
  }
  return out.filter((r) => r.teks);
}

export interface HasilParseHtml {
  blocks: Blok[];
  peringatan: string[];
}
export function htmlKeBlok(html: string): HasilParseHtml {
  const tokens = tokenisasiHtml(html);
  const blocks: Blok[] = [];
  const peringatan: string[] = [];
  let gambarEksternal = 0;
  let tautan = 0;
  let i = 0;

  // Kumpulkan run sampai tag penutup `akhir` (atau akhir
  // token); tag blok di dalam diratakan jadi spasi.
  function kumpulRuns(akhir: string): Run[] {
    const runs: Run[] = [];
    let bold = 0; let italic = 0; let underline = 0;
    while (i < tokens.length) {
      const t = tokens[i];
      if (t.tag === akhir && t.tutup) { i++; break; }
      i++;
      if (t.teks !== undefined) {
        runs.push({
          teks: t.teks.replace(/\s+/g, ' '),
          bold: bold > 0, italic: italic > 0, underline: underline > 0,
        });
        continue;
      }
      const d = t.tutup ? -1 : 1;
      if (t.tag === 'strong' || t.tag === 'b') bold = Math.max(0, bold + d);
      else if (t.tag === 'em' || t.tag === 'i') italic = Math.max(0, italic + d);
      else if (t.tag === 'u') underline = Math.max(0, underline + d);
      else if (t.tag === 'a' && !t.tutup) tautan++;
      else if (t.tag === 'br' && !t.tutup) runs.push({ teks: '\n' });
      else if (t.tag === 'img' && !t.tutup) {
        // Gambar di dalam paragraf: keluarkan sebagai blok
        // gambar tersendiri sesudah paragraf ini selesai
        // tidak mungkin di sini — tandai lewat antrean.
        antreGambar.push(t);
      } else if ((t.tag === 'p' || t.tag === 'li' || t.tag === 'div')
        && t.tutup) runs.push({ teks: ' ' });
    }
    return rapikanRuns(runs);
  }
  const antreGambar: TokenHtml[] = [];
  function keluarkanGambar(t: TokenHtml): void {
    const src = attrHtml(t.attrs ?? '', 'src');
    const alt = attrHtml(t.attrs ?? '', 'alt');
    if (src.startsWith('data:image/')) {
      blocks.push({ jenis: 'gambar', dataUri: src, alt });
    } else if (src) {
      gambarEksternal++;
      blocks.push({ jenis: 'gambar', alt: alt || 'Gambar eksternal' });
    }
  }
  function siramAntreGambar(): void {
    while (antreGambar.length) keluarkanGambar(antreGambar.shift()!);
  }

  function parseDaftar(terurut: boolean, level: number): Blok {
    const items: Array<{ runs: Run[]; level: number }> = [];
    while (i < tokens.length) {
      const t = tokens[i];
      if (t.tag === (terurut ? 'ol' : 'ul') && t.tutup) { i++; break; }
      if (t.tag === 'li' && !t.tutup) {
        i++;
        // Isi li: run sampai li tutup, daftar bersarang
        // menjadi item level+1 sesudahnya.
        const runs: Run[] = [];
        let bold = 0; let italic = 0;
        const bersarang: Array<{ runs: Run[]; level: number }> = [];
        while (i < tokens.length) {
          const u = tokens[i];
          if (u.tag === 'li' && u.tutup) { i++; break; }
          if ((u.tag === 'ul' || u.tag === 'ol') && !u.tutup) {
            i++;
            const sub = parseDaftar(u.tag === 'ol', level + 1);
            if (sub.jenis === 'daftar') bersarang.push(...sub.items);
            continue;
          }
          i++;
          if (u.teks !== undefined) {
            runs.push({
              teks: u.teks.replace(/\s+/g, ' '),
              bold: bold > 0, italic: italic > 0,
            });
          } else if (u.tag === 'strong' || u.tag === 'b') {
            bold = Math.max(0, bold + (u.tutup ? -1 : 1));
          } else if (u.tag === 'em' || u.tag === 'i') {
            italic = Math.max(0, italic + (u.tutup ? -1 : 1));
          } else if (u.tag === 'br' && !u.tutup) runs.push({ teks: '\n' });
          else if (u.tag === 'img' && !u.tutup) antreGambar.push(u);
        }
        const bersih = rapikanRuns(runs);
        if (bersih.length) items.push({ runs: bersih, level });
        items.push(...bersarang);
        continue;
      }
      i++;
    }
    return { jenis: 'daftar', terurut, items };
  }

  function parseTabel(): Blok {
    const baris: Run[][][] = [];
    let header = false;
    while (i < tokens.length) {
      const t = tokens[i];
      if (t.tag === 'table' && t.tutup) { i++; break; }
      if (t.tag === 'tr' && !t.tutup) {
        i++;
        const selBaris: Run[][] = [];
        let barisHeader = false;
        while (i < tokens.length) {
          const u = tokens[i];
          if (u.tag === 'tr' && u.tutup) { i++; break; }
          if ((u.tag === 'td' || u.tag === 'th') && !u.tutup) {
            if (u.tag === 'th') barisHeader = true;
            i++;
            selBaris.push(kumpulRuns(u.tag));
            continue;
          }
          i++;
        }
        if (selBaris.length) {
          if (baris.length === 0 && barisHeader) header = true;
          baris.push(selBaris);
        }
        continue;
      }
      i++;
    }
    return { jenis: 'tabel', baris, header };
  }

  while (i < tokens.length) {
    const t = tokens[i];
    if (t.teks !== undefined) {
      // Teks lepas di luar blok: jadikan paragraf.
      if (t.teks.trim()) {
        blocks.push({
          jenis: 'paragraf',
          runs: rapikanRuns([{ teks: t.teks.replace(/\s+/g, ' ') }]),
        });
      }
      i++;
      continue;
    }
    if (t.tutup) { i++; continue; }
    const judul = t.tag?.match(/^h([1-6])$/);
    if (judul) {
      i++;
      const runs = kumpulRuns(t.tag!);
      if (runs.length) blocks.push({
        jenis: 'judul', level: Number(judul[1]), runs,
      });
      siramAntreGambar();
    } else if (t.tag === 'p') {
      i++;
      const runs = kumpulRuns('p');
      if (runs.length) blocks.push({ jenis: 'paragraf', runs });
      siramAntreGambar();
    } else if (t.tag === 'blockquote') {
      i++;
      const runs = kumpulRuns('blockquote');
      if (runs.length) blocks.push({ jenis: 'kutipan', runs });
      siramAntreGambar();
    } else if (t.tag === 'ul' || t.tag === 'ol') {
      i++;
      const daftar = parseDaftar(t.tag === 'ol', 0);
      if (daftar.jenis === 'daftar' && daftar.items.length) blocks.push(daftar);
      siramAntreGambar();
    } else if (t.tag === 'table') {
      i++;
      const tabel = parseTabel();
      if (tabel.jenis === 'tabel' && tabel.baris.length) blocks.push(tabel);
      siramAntreGambar();
    } else if (t.tag === 'img') {
      i++;
      keluarkanGambar(t);
    } else if (t.tag === 'hr') {
      i++;
      blocks.push({ jenis: 'garis' });
    } else {
      i++;
    }
    if (blocks.length > CAP_BLOK) break;
  }
  if (gambarEksternal) peringatan.push(
    `${gambarEksternal} gambar eksternal (tautan internet) tidak dimuat — `
    + 'halaman ini tidak melakukan request jaringan; gambar itu tampil sebagai kotak kosong.');
  if (tautan) peringatan.push(
    `${tautan} tautan dipertahankan teksnya saja (tidak bisa diklik di PDF hasil).`);
  return { blocks, peringatan };
}

// ---- Dimensi gambar dari header bytes (PNG/JPEG/GIF) ----
export function dimensiGambar(
  bytes: Uint8Array,
): { lebar: number; tinggi: number } | null {
  if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { lebar: dv.getUint32(16), tinggi: dv.getUint32(20) };
  }
  if (bytes.length > 10 && bytes[0] === 0x47 && bytes[1] === 0x49) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return { lebar: dv.getUint16(6, true), tinggi: dv.getUint16(8, true) };
  }
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let p = 2;
    while (p + 9 < bytes.length) {
      if (bytes[p] !== 0xff) { p++; continue; }
      const marker = bytes[p + 1];
      const len = (bytes[p + 2] << 8) + bytes[p + 3];
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4
        && marker !== 0xc8 && marker !== 0xcc) {
        return {
          tinggi: (bytes[p + 5] << 8) + bytes[p + 6],
          lebar: (bytes[p + 7] << 8) + bytes[p + 8],
        };
      }
      p += 2 + len;
    }
  }
  return null;
}
export function dataUriKeBytes(dataUri: string): Uint8Array | null {
  const koma = dataUri.indexOf(',');
  if (koma < 0) return null;
  try {
    const bin = atob(dataUri.slice(koma + 1));
    const out = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) out[k] = bin.charCodeAt(k);
    return out;
  } catch { return null; }
}

// ---- Layout halaman (pratinjau = PDF, satu sumber) ----
export interface Kertas { nama: string; lebar: number; tinggi: number }
export const KERTAS: Record<string, Kertas> = {
  a4: { nama: 'A4', lebar: 595.28, tinggi: 841.89 },
  f4: { nama: 'F4', lebar: 595.28, tinggi: 935.43 },
  letter: { nama: 'Letter', lebar: 612, tinggi: 792 },
};
export const MARGIN_PT: Record<string, number> = {
  sempit: 36, normal: 56.7, lebar: 85,
};
export interface OpsiLayout {
  kertas: Kertas;
  landscape: boolean;
  margin: number;
}
export type Op =
  | { jenis: 'teks'; x: number; y: number; ukuran: number;
      runs: Array<{ teks: string; x: number; bold?: boolean; italic?: boolean; underline?: boolean }> }
  | { jenis: 'garis'; x: number; y: number; lebar: number }
  | { jenis: 'kotak'; x: number; y: number; lebar: number; tinggi: number; isi?: boolean }
  | { jenis: 'gambar'; x: number; y: number; lebar: number; tinggi: number;
      dataUri?: string; alt: string };
export interface HalamanLayout { lebar: number; tinggi: number; ops: Op[] }

/**
 * Perkiraan lebar teks Helvetica (faktor per kelas
 * karakter). Pratinjau dan PDF memakai ukuran yang sama;
 * pembungkusan memakai 97% lebar isi sebagai bantalan
 * agar lebar font standar pdf-lib tidak meluber.
 */
// Lebar glyph Helvetica per 1000 em (metrik AFM font
// standar pdf-lib) agar posisi kata pratinjau = PDF dan
// spasi antar kata tidak menempel.
const LEBAR_HELVETICA: Record<string, number> = {
  a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556,
  i: 222, j: 222, k: 500, l: 222, m: 833, n: 556, o: 556, p: 556,
  q: 556, r: 333, s: 500, t: 278, u: 556, v: 500, w: 722, x: 500,
  y: 500, z: 500,
  A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722,
  I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667,
  Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667,
  Y: 667, Z: 611,
  ' ': 278, '.': 278, ',': 278, ':': 278, ';': 278, "'": 191,
  '!': 278, '?': 556, '-': 333, '(': 333, ')': 333, '/': 278,
  '"': 355, '•': 556, '—': 1000, '–': 556, '“': 400, '”': 400,
  '‘': 191, '’': 191, '%': 889, '&': 667, '+': 584, '=': 584,
  '<': 584, '>': 584, '@': 1015, '#': 556, '*': 389, '_': 556,
};
export function ukurTeks(teks: string, ukuran: number, bold = false): number {
  let w = 0;
  for (const ch of teks) {
    if (ch >= '0' && ch <= '9') w += 556;
    else w += LEBAR_HELVETICA[ch] ?? 556;
  }
  return (w / 1000) * ukuran * (bold ? 1.03 : 1);
}

interface Kata { teks: string; bold?: boolean; italic?: boolean; underline?: boolean }
function kataDariRuns(runs: Run[]): Kata[] {
  const out: Kata[] = [];
  for (const r of runs) {
    const bagian = r.teks.split('\n');
    bagian.forEach((seg, idx) => {
      if (idx > 0) out.push({ teks: '\n' });
      for (const kata of seg.split(' ')) {
        if (kata) out.push({
          teks: kata, bold: r.bold, italic: r.italic, underline: r.underline,
        });
      }
    });
  }
  return out;
}
/** Bungkus kata menjadi baris <= lebarIsi (pt). */
export function bungkusRuns(
  runs: Run[], lebarIsi: number, ukuran: number,
): Kata[][] {
  const baris: Kata[][] = [];
  let kini: Kata[] = [];
  let lebarKini = 0;
  const spasi = ukurTeks(' ', ukuran);
  const dorong = () => { baris.push(kini); kini = []; lebarKini = 0; };
  for (const kata of kataDariRuns(runs)) {
    if (kata.teks === '\n') { dorong(); continue; }
    let sisa = kata.teks;
    // Kata lebih panjang dari baris: potong per karakter.
    while (ukurTeks(sisa, ukuran, kata.bold) > lebarIsi && sisa.length > 1) {
      let potong = sisa.length - 1;
      while (potong > 1
        && ukurTeks(sisa.slice(0, potong), ukuran, kata.bold) > lebarIsi) potong--;
      const bagian = { ...kata, teks: sisa.slice(0, potong) };
      if (kini.length) dorong();
      kini = [bagian];
      lebarKini = ukurTeks(bagian.teks, ukuran, kata.bold);
      dorong();
      sisa = sisa.slice(potong);
    }
    const w = ukurTeks(sisa, ukuran, kata.bold);
    const tambah = (kini.length ? spasi : 0) + w;
    if (kini.length && lebarKini + tambah > lebarIsi) dorong();
    if (kini.length) lebarKini += spasi;
    kini.push({ ...kata, teks: sisa });
    lebarKini += w;
  }
  if (kini.length || !baris.length) dorong();
  return baris.filter((b) => b.length);
}

const UKURAN_JUDUL = [0, 20, 16, 13.5, 12, 11.5, 11];
const UKURAN_ISI = 11;

/**
 * Layout blok menjadi halaman-halaman ber-op. Koordinat
 * y dari atas halaman (pratinjau HTML); engine PDF
 * membaliknya. Terpotong di CAP_HALAMAN_HASIL dengan
 * penanda `terpotong` — tidak diam-diam.
 */
export function layoutBlok(
  blocks: Blok[], opsi: OpsiLayout,
): { halaman: HalamanLayout[]; terpotong: boolean } {
  const lebar = opsi.landscape ? opsi.kertas.tinggi : opsi.kertas.lebar;
  const tinggi = opsi.landscape ? opsi.kertas.lebar : opsi.kertas.tinggi;
  const m = opsi.margin;
  const lebarIsi = (lebar - m * 2) * 0.97;
  const batasBawah = tinggi - m;
  const halaman: HalamanLayout[] = [];
  let ops: Op[] = [];
  let y = m;
  let terpotong = false;

  const halamanBaru = () => {
    halaman.push({ lebar, tinggi, ops });
    ops = [];
    y = m;
    if (halaman.length >= CAP_HALAMAN_HASIL) terpotong = true;
  };
  const butuh = (h: number) => {
    if (y + h > batasBawah && y > m) halamanBaru();
    return !terpotong;
  };
  const tulisBaris = (
    baris: Kata[][], ukuran: number, x0: number, jarakBaris: number,
  ) => {
    for (const b of baris) {
      if (!butuh(jarakBaris)) return;
      let x = x0;
      const runs: Array<{ teks: string; x: number; bold?: boolean; italic?: boolean; underline?: boolean }> = [];
      for (const kata of b) {
        runs.push({
          teks: kata.teks, x, bold: kata.bold,
          italic: kata.italic, underline: kata.underline,
        });
        x += ukurTeks(kata.teks, ukuran, kata.bold) + ukurTeks(' ', ukuran);
      }
      ops.push({ jenis: 'teks', x: x0, y: y + ukuran, ukuran, runs });
      y += jarakBaris;
    }
  };

  for (const blok of blocks) {
    if (terpotong) break;
    if (blok.jenis === 'judul') {
      const ukuran = UKURAN_JUDUL[Math.min(6, Math.max(1, blok.level))];
      y += ukuran * 0.7;
      const runs = blok.runs.map((r) => ({ ...r, bold: true }));
      tulisBaris(bungkusRuns(runs, lebarIsi, ukuran), ukuran, m, ukuran * 1.3);
      y += ukuran * 0.35;
    } else if (blok.jenis === 'paragraf' || blok.jenis === 'kutipan') {
      const x0 = blok.jenis === 'kutipan' ? m + 18 : m;
      const runs = blok.jenis === 'kutipan'
        ? blok.runs.map((r) => ({ ...r, italic: true })) : blok.runs;
      tulisBaris(
        bungkusRuns(runs, lebarIsi - (x0 - m), UKURAN_ISI),
        UKURAN_ISI, x0, UKURAN_ISI * 1.45);
      y += UKURAN_ISI * 0.55;
    } else if (blok.jenis === 'daftar') {
      blok.items.forEach((item, idx) => {
        if (terpotong) return;
        const indent = m + item.level * 18;
        const penanda = blok.terurut ? `${idx + 1}.` : '•';
        const baris = bungkusRuns(
          item.runs, lebarIsi - (indent - m) - 16, UKURAN_ISI);
        baris.forEach((b, bi) => {
          if (!butuh(UKURAN_ISI * 1.45)) return;
          if (bi === 0) {
            ops.push({
              jenis: 'teks', x: indent, y: y + UKURAN_ISI,
              ukuran: UKURAN_ISI,
              runs: [{ teks: penanda, x: indent }],
            });
          }
          tulisBaris([b], UKURAN_ISI, indent + 16, UKURAN_ISI * 1.45);
        });
      });
      y += UKURAN_ISI * 0.55;
    } else if (blok.jenis === 'garis') {
      if (butuh(14)) {
        ops.push({ jenis: 'garis', x: m, y: y + 7, lebar: lebarIsi });
        y += 14;
      }
    } else if (blok.jenis === 'gambar') {
      let w = lebarIsi * 0.85;
      let h = w * 0.6;
      if (blok.dataUri) {
        const bytes = dataUriKeBytes(blok.dataUri);
        const dim = bytes ? dimensiGambar(bytes) : null;
        if (dim && dim.lebar > 0) {
          // Lebar tampil mengikuti piksel pada 150 DPI,
          // dijepit lebar isi; tinggi mengikuti rasio.
          w = Math.min(lebarIsi, dim.lebar * 72 / 150);
          h = w * dim.tinggi / dim.lebar;
        }
      }
      const maksH = batasBawah - m;
      if (h > maksH) { w *= maksH / h; h = maksH; }
      if (!butuh(h + 8)) break;
      ops.push({
        jenis: 'gambar', x: m + (lebarIsi - w) / 2, y,
        lebar: w, tinggi: h, dataUri: blok.dataUri, alt: blok.alt,
      });
      y += h + 8;
    } else if (blok.jenis === 'tabel') {
      const kolom = Math.max(...blok.baris.map((r) => r.length), 1);
      // Lebar kolom sebanding isi terpanjang (dijepit).
      const bobot = Array.from({ length: kolom }, (_, c) => {
        let maks = 4;
        for (const r of blok.baris) {
          const t = teksRun(r[c] ?? []);
          maks = Math.max(maks, Math.min(42, t.length));
        }
        return maks;
      });
      const totalBobot = bobot.reduce((a, b) => a + b, 0);
      const lebarKolom = bobot.map((b) => lebarIsi * b / totalBobot);
      const ukuranSel = 10;
      const jarakSel = ukuranSel * 1.35;
      blok.baris.forEach((selBaris, ri) => {
        if (terpotong) return;
        const selBarisTeks = Array.from({ length: kolom }, (_, c) => {
          let runs = selBaris[c] ?? [];
          if (ri === 0 && blok.header) {
            runs = runs.map((r) => ({ ...r, bold: true }));
          }
          return bungkusRuns(runs, lebarKolom[c] - 10, ukuranSel);
        });
        let dari = 0;
        const maksBaris = Math.max(...selBarisTeks.map((s) => s.length), 1);
        while (dari < maksBaris) {
          const sisaRuang = Math.floor((batasBawah - y - 6) / jarakSel);
          if (sisaRuang < 1) {
            if (y > m) { halamanBaru(); continue; }
            break;
          }
          const ambil = Math.min(maksBaris - dari, sisaRuang);
          const tinggiBaris = ambil * jarakSel + 6;
          let x = m;
          for (let c = 0; c < kolom; c++) {
            ops.push({
              jenis: 'kotak', x, y, lebar: lebarKolom[c],
              tinggi: tinggiBaris,
              isi: ri === 0 && blok.header,
            });
            const potongan = selBarisTeks[c].slice(dari, dari + ambil);
            const ySimpan = y;
            y += 3;
            tulisBaris(potongan, ukuranSel, x + 5, jarakSel);
            y = ySimpan;
            x += lebarKolom[c];
          }
          y += tinggiBaris;
          dari += ambil;
        }
      });
      y += UKURAN_ISI * 0.55;
    }
  }
  halaman.push({ lebar, tinggi, ops });
  return { halaman: halaman.slice(0, CAP_HALAMAN_HASIL), terpotong };
}

// ---- Item teks PDF -> blok terklasifikasi (pdf-ke-word) ----
export interface ItemPdf {
  teks: string;
  /** Kotak dalam pt, asal kiri-atas halaman tampil. */
  x: number; y: number; lebar: number; tinggi: number;
  font?: string;
}
export interface BlokPdf {
  blok: Blok;
  kotak: { x: number; y: number; lebar: number; tinggi: number };
  jenisLabel: 'judul' | 'paragraf' | 'tabel';
}
interface BarisPdf {
  segmen: ItemPdf[];
  x: number; y: number; kanan: number; tinggi: number; ukuran: number;
  teks: string;
}
const boldFont = (f?: string) => /bold|black|heavy|semibold/i.test(f ?? '');
const italicFont = (f?: string) => /italic|oblique/i.test(f ?? '');

function barisDariItem(items: ItemPdf[]): BarisPdf[] {
  const bersih = items.filter((it) => it.teks.trim());
  const baris: BarisPdf[] = [];
  for (const it of [...bersih].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const cocok = baris.find((b) =>
      Math.abs(b.y - it.y) <= Math.max(2, it.tinggi * 0.55));
    if (cocok) cocok.segmen.push(it);
    else baris.push({
      segmen: [it], x: it.x, y: it.y, kanan: it.x + it.lebar,
      tinggi: it.tinggi, ukuran: it.tinggi, teks: '',
    });
  }
  for (const b of baris) {
    b.segmen.sort((a, c) => a.x - c.x);
    // Gabung item yang berdekatan menjadi segmen kolom:
    // celah besar = batas kolom/sel.
    const segmen: ItemPdf[] = [];
    for (const it of b.segmen) {
      const akhir = segmen[segmen.length - 1];
      const celah = akhir ? it.x - (akhir.x + akhir.lebar) : 0;
      if (akhir && celah < Math.max(14, it.tinggi * 1.6)) {
        const gabung = celah > it.tinggi * 0.18 ? ' ' : '';
        akhir.teks += gabung + it.teks;
        akhir.lebar = it.x + it.lebar - akhir.x;
        akhir.tinggi = Math.max(akhir.tinggi, it.tinggi);
        if (boldFont(it.font)) akhir.font = it.font;
      } else segmen.push({ ...it });
    }
    b.segmen = segmen;
    b.x = Math.min(...segmen.map((s) => s.x));
    b.kanan = Math.max(...segmen.map((s) => s.x + s.lebar));
    b.tinggi = Math.max(...segmen.map((s) => s.tinggi));
    b.ukuran = b.tinggi;
    b.teks = segmen.map((s) => s.teks.trim()).join('  ');
  }
  return baris.sort((a, b) => a.y - b.y);
}

const runsDariSegmen = (segmen: ItemPdf[]): Run[] =>
  rapikanRuns(segmen.map((s) => ({
    teks: s.teks, bold: boldFont(s.font), italic: italicFont(s.font),
  })));

/**
 * Klasifikasi satu halaman: judul (font besar/tebal
 * pendek), tabel kasar (baris multi-segmen berurutan
 * dengan kolom sejajar), paragraf (baris digabung atau
 * jeda dipertahankan). Dua kolom koran sederhana
 * dideteksi dari selokan vertikal dan diurutkan
 * kolom kiri lalu kanan — dinyatakan di statistik.
 */
export function blokDariItemPdf(
  items: ItemPdf[], lebarHalaman: number, gabungParagraf: boolean,
): { blocks: BlokPdf[]; kolom: number; ukuranIsi: number } {
  let baris = barisDariItem(items);
  if (!baris.length) return { blocks: [], kolom: 1, ukuranIsi: 0 };
  const ukuranUrut = baris.map((b) => b.ukuran).sort((a, b) => a - b);
  const ukuranIsi = ukuranUrut[Math.floor(ukuranUrut.length / 2)] || 11;

  // Deteksi dua kolom: banyak baris punya segmen kedua
  // mulai di sekitar selokan yang sama (>45% lebar).
  let kolom = 1;
  const calonSelokan = baris
    .filter((b) => b.segmen.length >= 2)
    .map((b) => b.segmen[1].x)
    .filter((x) => x > lebarHalaman * 0.42 && x < lebarHalaman * 0.68)
    .sort((a, b) => a - b);
  if (calonSelokan.length >= 4) {
    const selokan = calonSelokan[Math.floor(calonSelokan.length / 2)];
    const cocok = baris.filter((b) => b.segmen.length >= 2
      && Math.abs(b.segmen[1].x - selokan) < 24
      && b.segmen[0].x + b.segmen[0].lebar < selokan - 8);
    if (cocok.length >= 4 && cocok.length >= baris.length * 0.35) {
      kolom = 2;
      const kiri: BarisPdf[] = [];
      const kanan: BarisPdf[] = [];
      const lain: BarisPdf[] = [];
      for (const b of baris) {
        if (cocok.includes(b)) {
          const buat = (seg: ItemPdf[]): BarisPdf => ({
            segmen: seg, x: seg[0].x, y: b.y,
            kanan: Math.max(...seg.map((s) => s.x + s.lebar)),
            tinggi: b.tinggi, ukuran: b.ukuran,
            teks: seg.map((s) => s.teks.trim()).join('  '),
          });
          kiri.push(buat([b.segmen[0]]));
          kanan.push(buat(b.segmen.slice(1)));
        } else lain.push(b);
      }
      // Baris lain (judul lebar penuh dsb) tetap di depan
      // menurut y relatif terhadap awal kolom.
      const yAwal = Math.min(...cocok.map((b) => b.y));
      baris = [
        ...lain.filter((b) => b.y < yAwal),
        ...kiri, ...kanan,
        ...lain.filter((b) => b.y >= yAwal),
      ];
    }
  }

  const adalahJudul = (b: BarisPdf): number => {
    if (b.segmen.length > 2 || b.teks.length > 140) return 0;
    const rasio = b.ukuran / ukuranIsi;
    if (rasio >= 1.55) return 1;
    if (rasio >= 1.3) return 2;
    if (rasio >= 1.16) return 3;
    if (rasio >= 1.05 && b.segmen.some((s) => boldFont(s.font))
      && b.teks.length <= 80) return 3;
    return 0;
  };
  const kotakBaris = (daftar: BarisPdf[]) => ({
    x: Math.min(...daftar.map((b) => b.x)),
    y: Math.min(...daftar.map((b) => b.y)),
    lebar: Math.max(...daftar.map((b) => b.kanan))
      - Math.min(...daftar.map((b) => b.x)),
    tinggi: Math.max(...daftar.map((b) => b.y + b.tinggi))
      - Math.min(...daftar.map((b) => b.y)),
  });

  const blocks: BlokPdf[] = [];
  let idx = 0;
  while (idx < baris.length) {
    const b = baris[idx];
    const level = adalahJudul(b);
    if (level) {
      blocks.push({
        blok: { jenis: 'judul', level, runs: runsDariSegmen(b.segmen) },
        kotak: kotakBaris([b]), jenisLabel: 'judul',
      });
      idx++;
      continue;
    }
    // Tabel kasar: >=2 baris berurutan multi-segmen.
    if (b.segmen.length >= 2) {
      const grup: BarisPdf[] = [b];
      let j = idx + 1;
      while (j < baris.length && baris[j].segmen.length >= 2
        && !adalahJudul(baris[j])
        && baris[j].y - grup[grup.length - 1].y
          < Math.max(30, ukuranIsi * 3.2)) {
        grup.push(baris[j]);
        j++;
      }
      const kolomMaks = Math.max(...grup.map((g) => g.segmen.length));
      if (grup.length >= 2 && kolomMaks >= 2
        && (kolomMaks >= 3 || grup.length >= 3)) {
        blocks.push({
          blok: {
            jenis: 'tabel', header: true,
            baris: grup.map((g) => {
              const sel = g.segmen.map((s) => runsDariSegmen([s]));
              while (sel.length < kolomMaks) sel.push([]);
              return sel;
            }),
          },
          kotak: kotakBaris(grup), jenisLabel: 'tabel',
        });
        idx = j;
        continue;
      }
    }
    // Paragraf: gabung baris normal berurutan.
    const grup: BarisPdf[] = [b];
    if (gabungParagraf) {
      let j = idx + 1;
      while (j < baris.length) {
        const n = baris[j];
        const sebelum = grup[grup.length - 1];
        if (adalahJudul(n) || n.segmen.length >= 3) break;
        if (n.y - sebelum.y > Math.max(26, ukuranIsi * 2.4)) break;
        grup.push(n);
        j++;
      }
      idx = j;
    } else idx++;
    const runs: Run[] = [];
    grup.forEach((g, gi) => {
      const r = runsDariSegmen(g.segmen);
      if (gi > 0) {
        const akhirTeks = runs.length ? runs[runs.length - 1].teks : '';
        if (akhirTeks.endsWith('-') && r.length) {
          runs[runs.length - 1].teks = akhirTeks.slice(0, -1);
        } else runs.push({ teks: ' ' });
      }
      runs.push(...r);
    });
    blocks.push({
      blok: { jenis: 'paragraf', runs: rapikanRuns(runs) },
      kotak: kotakBaris(grup), jenisLabel: 'paragraf',
    });
  }
  return { blocks, kolom, ukuranIsi };
}

/** Parse rentang halaman "1-3, 5" -> [1,2,3,5] terurut. */
export function parseRentang(
  teks: string, total: number,
): { halaman: number[]; error?: string } {
  const bersih = teks.trim();
  if (!bersih) return { halaman: [], error: 'Rentang kosong.' };
  const hasil = new Set<number>();
  for (const bagian of bersih.split(',')) {
    const p = bagian.trim();
    const m = p.match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!m) return { halaman: [], error: `Bagian "${p}" tidak dikenali — contoh: 1-3, 5.` };
    const dari = Number(m[1]);
    const sampai = m[2] ? Number(m[2]) : dari;
    if (dari < 1 || sampai > total || dari > sampai) {
      return {
        halaman: [],
        error: `Rentang ${p} di luar 1–${total} atau terbalik.`,
      };
    }
    for (let n = dari; n <= sampai; n++) hasil.add(n);
  }
  return { halaman: [...hasil].sort((a, b) => a - b) };
}

// ---- Sheet Excel -> blok (mode Excel word-ke-pdf) ----
export type SelMentah = string | number | boolean | Date | null | undefined;
export function formatSel(sel: SelMentah): string {
  if (sel === null || sel === undefined) return '';
  if (sel instanceof Date) {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(sel.getDate())}/${p(sel.getMonth() + 1)}/${sel.getFullYear()}`;
  }
  return String(sel);
}
export function sheetKeBlok(
  namaSheet: string, data: SelMentah[][],
): { blocks: Blok[]; terpotong: boolean } {
  const barisTerisi = data.filter((r) =>
    r.some((c) => c !== null && c !== undefined && String(c) !== ''));
  const terpotong = barisTerisi.length > CAP_EXCEL_BARIS_PDF;
  const dipakai = barisTerisi.slice(0, CAP_EXCEL_BARIS_PDF);
  const kolom = Math.max(...dipakai.map((r) => r.length), 0);
  const blocks: Blok[] = [
    { jenis: 'judul', level: 2, runs: [{ teks: namaSheet || 'Sheet' }] },
  ];
  if (dipakai.length && kolom) {
    blocks.push({
      jenis: 'tabel', header: true,
      baris: dipakai.map((r) => Array.from({ length: kolom }, (_, c) => {
        const t = formatSel(r[c]);
        return t ? [{ teks: t }] : [];
      })),
    });
  }
  return { blocks, terpotong };
}

export const namaHasilOffice = (nama: string, ext: string): string => {
  const dasar = nama.replace(/\.[^.]+$/, '').trim() || 'dokumen';
  return `${dasar}.${ext}`;
};
