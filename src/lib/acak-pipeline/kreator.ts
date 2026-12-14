// Studio kreator Kategori 17 (ACAK-5, spec §2.7/§2.8): logika
// murni editor OG image + kode-ke-gambar — ukuran/template,
// wrap + auto-fit teks (pengukur disuntikkan, dites Node),
// panel meta tag, batas kode, deteksi bahasa sederhana, tema
// token, dimensi ekspor persis. Render canvas di komponen.
// Font: Inter + JetBrains Mono self-host existing + Anton
// (display OFL subset 26.208 B, delta D-3.6) lazy tool pemakai;
// teks lisensi OFL ketiganya di public/fonts/OFL-*.txt
// (diverifikasi dari repo resmi google/fonts 2026-12-14).
import { tokenize, type CodeToken, type HighlightLang } from '../dev-pipeline/highlight.ts';

export const MAKS_GAMBAR_MB = 20;

// ---------- OG image ----------
export interface UkuranOg { id: string; label: string; w: number; h: number; aman: number }
export const UKURAN_OG: UkuranOg[] = [
  { id: 'og', label: 'OG 1200×630', w: 1200, h: 630, aman: 60 },
  { id: 'persegi', label: 'Persegi 1080×1080', w: 1080, h: 1080, aman: 80 },
  { id: 'story', label: 'Story 1080×1920', w: 1080, h: 1920, aman: 120 },
  { id: 'lebar', label: 'X/YouTube 1600×900', w: 1600, h: 900, aman: 80 },
];

export interface TemplateOg {
  id: string; label: string; dari: string; ke: string;
  teks: string; aksen: string; pola: 'none' | 'lingkaran' | 'garis' | 'titik';
}
export const TEMPLATE_OG: TemplateOg[] = [
  { id: 'senja', label: 'Senja Kreator', dari: '#db2777', ke: '#f59e0b', teks: '#ffffff', aksen: '#fde68a', pola: 'lingkaran' },
  { id: 'laut', label: 'Laut Dalam', dari: '#0f172a', ke: '#2563eb', teks: '#ffffff', aksen: '#7dd3fc', pola: 'titik' },
  { id: 'hutan', label: 'Hutan Segar', dari: '#064e3b', ke: '#10b981', teks: '#ffffff', aksen: '#a7f3d0', pola: 'lingkaran' },
  { id: 'ungu', label: 'Ungu Panggung', dari: '#4c1d95', ke: '#db2777', teks: '#ffffff', aksen: '#fbcfe8', pola: 'garis' },
  { id: 'terang', label: 'Terang Bersih', dari: '#f8fafc', ke: '#e0e7ff', teks: '#0f172a', aksen: '#db2777', pola: 'titik' },
  { id: 'bara', label: 'Bara Oranye', dari: '#7c2d12', ke: '#f97316', teks: '#ffffff', aksen: '#ffedd5', pola: 'garis' },
];

/** Wrap kata ke lebar maks; kata superpanjang dipecah per
 * karakter agar tidak pernah meluber diam-diam. */
export function bungkusTeks(
  teks: string, lebarMaks: number, ukur: (s: string) => number,
): string[] {
  const baris: string[] = [];
  for (const paragraf of teks.split('\n')) {
    const kata = paragraf.split(/\s+/).filter(Boolean);
    if (!kata.length) { baris.push(''); continue; }
    let kini = '';
    for (let k of kata) {
      while (ukur(k) > lebarMaks && k.length > 1) {
        let potong = k.length - 1;
        while (potong > 1 && ukur(k.slice(0, potong)) > lebarMaks) potong--;
        if (kini) { baris.push(kini); kini = ''; }
        baris.push(k.slice(0, potong));
        k = k.slice(potong);
      }
      const calon = kini ? `${kini} ${k}` : k;
      if (ukur(calon) <= lebarMaks || !kini) kini = calon;
      else { baris.push(kini); kini = k; }
    }
    if (kini) baris.push(kini);
  }
  return baris.length ? baris : [''];
}

export interface HasilAutoFit { ukuran: number; baris: string[]; meluber: boolean }
/** Auto-fit: turunkan ukuran font sampai teks muat lebar+tinggi,
 * berhenti di minimum terbaca — meluber dinyatakan, tidak
 * mengecil diam-diam sampai tak terbaca (spec §2.7). */
export function autoFitTeks(opts: {
  teks: string; lebarMaks: number; tinggiMaks: number;
  ukurPada: (s: string, ukuran: number) => number;
  awal: number; minimum: number; tinggiBaris?: number;
}): HasilAutoFit {
  const rasio = opts.tinggiBaris ?? 1.15;
  for (let ukuran = opts.awal; ukuran >= opts.minimum; ukuran -= 2) {
    const baris = bungkusTeks(opts.teks, opts.lebarMaks,
      (s) => opts.ukurPada(s, ukuran));
    if (baris.length * ukuran * rasio <= opts.tinggiMaks) {
      return { ukuran, baris, meluber: false };
    }
  }
  const baris = bungkusTeks(opts.teks, opts.lebarMaks,
    (s) => opts.ukurPada(s, opts.minimum));
  return { ukuran: opts.minimum, baris, meluber: true };
}

const escAttr = (s: string) => s.replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Panel salin meta tag og:/twitter: siap tempel ke <head>. */
export function metaTagOg(opts: {
  judul: string; deskripsi: string; url: string; gambar: string;
  lebar: number; tinggi: number;
}): string {
  const j = escAttr(opts.judul.trim());
  const d = escAttr(opts.deskripsi.trim());
  const u = escAttr(opts.url.trim());
  const g = escAttr(opts.gambar.trim());
  return [
    `<meta property="og:type" content="website">`,
    `<meta property="og:title" content="${j}">`,
    `<meta property="og:description" content="${d}">`,
    `<meta property="og:url" content="${u}">`,
    `<meta property="og:image" content="${g}">`,
    `<meta property="og:image:width" content="${opts.lebar}">`,
    `<meta property="og:image:height" content="${opts.tinggi}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${j}">`,
    `<meta name="twitter:description" content="${d}">`,
    `<meta name="twitter:image" content="${g}">`,
  ].join('\n');
}

/** Zona aman panduan platform (bukan jaminan tampilan). */
export function zonaAman(u: UkuranOg): { x: number; y: number; w: number; h: number } {
  return { x: u.aman, y: u.aman, w: u.w - u.aman * 2, h: u.h - u.aman * 2 };
}

// ---------- Kode ke gambar ----------
export const MAKS_BARIS_KODE = 200;
export const MAKS_KOLOM_KODE = 120;
export interface PeriksaKode {
  baris: number; terpanjang: { nomor: number; kolom: number };
  peringatan: string[];
}
export function periksaKode(kode: string): PeriksaKode {
  const lines = kode.split('\n');
  let terpanjang = { nomor: 1, kolom: 0 };
  lines.forEach((l, i) => {
    const kolom = [...l.replace(/\t/g, '    ')].length;
    if (kolom > terpanjang.kolom) terpanjang = { nomor: i + 1, kolom };
  });
  const peringatan: string[] = [];
  if (lines.length > MAKS_BARIS_KODE) {
    peringatan.push(`Kode ${lines.length} baris melewati batas terbaca ${MAKS_BARIS_KODE} baris — gambar tetap dibuat utuh (tidak dipotong), tetapi teksnya akan kecil di sosmed. Pertimbangkan memecah snippet.`);
  }
  if (terpanjang.kolom > MAKS_KOLOM_KODE) {
    peringatan.push(`Baris terpanjang nomor ${terpanjang.nomor} selebar ${terpanjang.kolom} kolom melewati batas terbaca ${MAKS_KOLOM_KODE} kolom — gambar tetap dibuat utuh (tidak dipotong).`);
  }
  return { baris: lines.length, terpanjang, peringatan };
}

export type BahasaKode = HighlightLang | 'plain';
export const LABEL_BAHASA: Record<BahasaKode, string> = {
  ts: 'JavaScript/TypeScript', go: 'Go', python: 'Python', php: 'PHP',
  java: 'Java', bash: 'Bash/Shell', json: 'JSON', xml: 'HTML/XML',
  sql: 'SQL', yaml: 'YAML', toml: 'TOML', plain: 'Tanpa pewarnaan',
};

/** Deteksi bahasa sederhana dari ciri khas; tak dikenal = plain
 * berlabel "tanpa pewarnaan", tidak menebak (spec §2.8). */
export function deteksiBahasa(kode: string): BahasaKode {
  const s = kode.trim();
  if (!s) return 'plain';
  if (/^#!.*\b(bash|sh|zsh)\b/.test(s)) return 'bash';
  if (/^<\?php/.test(s) || /\$\w+\s*=/.test(s) && /\becho\b/.test(s)) return 'php';
  if (/^[{[]/.test(s)) {
    try { JSON.parse(s); return 'json'; } catch { /* bukan JSON */ }
  }
  if (/^</.test(s) && /<\/?[a-zA-Z][\w:-]*(\s[^>]*)?>/.test(s)) return 'xml';
  if (/\bSELECT\b[\s\S]*\bFROM\b/i.test(s)
    || /\b(INSERT INTO|CREATE TABLE|DELETE FROM)\b/i.test(s)) return 'sql';
  if (/^package\s+\w+/m.test(s) && /\bfunc\b/.test(s)) return 'go';
  if (/\bpublic\s+(static\s+)?(class|void)\b/.test(s)
    || /\bSystem\.out\.println\b/.test(s)) return 'java';
  if (/^\s*(def|class)\s+\w+.*:/m.test(s) || /\bprint\(/.test(s)
    || /^\s*(import|from)\s+[\w.]+/m.test(s) && /:\s*$/m.test(s)) return 'python';
  if (/^\s*\[[^\]]+\]\s*$/m.test(s) && /^\s*[\w.-]+\s*=/m.test(s)) return 'toml';
  if (/^\s*[\w-]+\s*:\s+\S/m.test(s) && !/[;{}()]/.test(s)) return 'yaml';
  if (/\b(const|let|var|function|=>|console\.log)\b/.test(s)) return 'ts';
  if (/^\s*(echo|cd|mkdir|npm|git|ls|cat)\s+/m.test(s)) return 'bash';
  return 'plain';
}

/** Token per baris untuk renderer canvas (tab = 4 spasi). */
export function tokenPerBaris(kode: string, bahasa: BahasaKode): CodeToken[][] {
  const bersih = kode.replace(/\t/g, '    ');
  if (bahasa === 'plain') {
    return bersih.split('\n').map((l) => [{ type: 'plain' as const, text: l }]);
  }
  const baris: CodeToken[][] = [[]];
  for (const tok of tokenize(bersih, bahasa)) {
    const bagian = tok.text.split('\n');
    bagian.forEach((b, i) => {
      if (i > 0) baris.push([]);
      if (b) baris[baris.length - 1].push({ type: tok.type, text: b });
    });
  }
  return baris;
}

export interface TemaKode {
  id: string; label: string; jendela: string; teks: string;
  nomor: string; token: Record<string, string>;
}
export const TEMA_KODE: TemaKode[] = [
  { id: 'malam', label: 'Malam', jendela: '#0f172a', teks: '#e2e8f0', nomor: '#64748b',
    token: { 'tok-kw': '#f472b6', 'tok-str': '#a5d6a7', 'tok-num': '#fbbf24', 'tok-com': '#7c8aa5', 'tok-key': '#7dd3fc', 'tok-bool': '#c4b5fd' } },
  { id: 'senja', label: 'Senja', jendela: '#2b1030', teks: '#fde7f3', nomor: '#b07aa1',
    token: { 'tok-kw': '#fb923c', 'tok-str': '#fde68a', 'tok-num': '#f9a8d4', 'tok-com': '#a78bfa', 'tok-key': '#fda4af', 'tok-bool': '#93c5fd' } },
  { id: 'hutan', label: 'Hutan', jendela: '#0b241c', teks: '#d1fae5', nomor: '#5f8a76',
    token: { 'tok-kw': '#34d399', 'tok-str': '#fde68a', 'tok-num': '#fca5a5', 'tok-com': '#6b9e87', 'tok-key': '#6ee7b7', 'tok-bool': '#c4b5fd' } },
  { id: 'terang', label: 'Terang', jendela: '#ffffff', teks: '#1e293b', nomor: '#94a3b8',
    token: { 'tok-kw': '#be185d', 'tok-str': '#15803d', 'tok-num': '#b45309', 'tok-com': '#94a3b8', 'tok-key': '#0369a1', 'tok-bool': '#7c3aed' } },
];
export const LATAR_KODE = [
  { id: 'senja', label: 'Senja', dari: '#db2777', ke: '#f59e0b' },
  { id: 'laut', label: 'Laut', dari: '#2563eb', ke: '#06b6d4' },
  { id: 'ungu', label: 'Ungu', dari: '#7c3aed', ke: '#db2777' },
  { id: 'hutan', label: 'Hutan', dari: '#059669', ke: '#84cc16' },
  { id: 'polos', label: 'Polos gelap', dari: '#1e293b', ke: '#0f172a' },
];

/** Dimensi gambar kode persis (sebelum skala ekspor 2×):
 * padding latar + jendela (kepala 44 + padding dalam) + teks
 * monospace selebar kolom terpanjang / lebar pilihan pengguna. */
export function dimensiKode(opts: {
  baris: number; kolomTerpanjang: number; ukuranFont: number;
  padding: number; lebarKarakter: number; nomorBaris: boolean;
  lebarJendela?: number;
}): { lebar: number; tinggi: number; lebarJendela: number; tinggiJendela: number } {
  const padDalam = 28;
  const kepala = 48;
  const tinggiBaris = Math.round(opts.ukuranFont * 1.55);
  const gutter = opts.nomorBaris
    ? Math.ceil(String(Math.max(opts.baris, 1)).length * opts.lebarKarakter) + 18 : 0;
  const lebarIsi = Math.ceil(opts.kolomTerpanjang * opts.lebarKarakter);
  const lebarJendela = opts.lebarJendela
    ?? (padDalam * 2 + gutter + Math.max(lebarIsi, 320));
  const tinggiJendela = kepala + padDalam + opts.baris * tinggiBaris + padDalam - 8;
  return {
    lebar: lebarJendela + opts.padding * 2,
    tinggi: tinggiJendela + opts.padding * 2,
    lebarJendela, tinggiJendela,
  };
}

const URL_FONT: Record<string, string> = {
  Anton: '/fonts/anton-latin.woff2',
  Inter: '/fonts/inter-latin-var.woff2',
  'JetBrains Mono': '/fonts/jetbrains-mono-latin-var.woff2',
};

/** Muat font eksplisit sebelum render ekspor agar hasil tidak
 * pernah font fallback diam-diam (spec §3.B): FontFace API
 * memuat berkas self-host, lalu document.fonts.ready, lalu
 * fonts.check membuktikan font terpilih benar-benar terpasang.
 * Mengembalikan false bila gagal — UI menyatakan, bukan diam. */
export async function pastikanFont(
  keluarga: string, bobot: number, contoh = 'Halo Kreator 123',
): Promise<boolean> {
  try {
    const url = URL_FONT[keluarga];
    if (url && !document.fonts.check(`${bobot} 64px "${keluarga}"`, contoh)) {
      const muka = new FontFace(keluarga, `url(${url}) format("woff2")`,
        { weight: keluarga === 'Anton' ? '400' : '100 900' });
      document.fonts.add(muka);
      await muka.load();
    }
    const dimuat = await document.fonts.load(
      `${bobot} 64px "${keluarga}"`, contoh);
    await document.fonts.ready;
    return dimuat.length > 0
      && document.fonts.check(`${bobot} 64px "${keluarga}"`, contoh);
  } catch {
    return false;
  }
}
