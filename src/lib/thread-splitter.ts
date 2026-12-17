// Thread Splitter + Caption Formatter (Wave B): potong teks panjang
// jadi utas bernomor (X 280 / Threads 500 / kustom) dengan potongan
// cerdas kalimat->kata, dan rapikan caption Instagram (line-break
// aman + hashtag CamelCase unik, pisah ke komentar pertama).
// Murni, tanpa DOM — diuji di tests/thread-splitter.test.mjs.

export type GayaNomor = 'slash' | 'titik' | 'kurung' | 'kurung-siku' | 'tanpa';

export interface OpsiUtas {
  batas: number;
  gayaNomor?: GayaNomor;
  /** URL dihitung 23 karakter (aturan X) bila true. */
  url23?: boolean;
}

export interface BagianUtas {
  nomor: number;
  total: number;
  /** Isi tanpa nomor. */
  isi: string;
  /** Isi + nomor, siap salin. */
  teks: string;
  /** Panjang terhitung (menghormati url23). */
  panjang: number;
  batas: number;
}

const URL_RE = /https?:\/\/[^\s]+/g;

/** Panjang grafem; URL opsional dihitung 23 (X). */
export function hitungPanjang(teks: string, url23 = false): number {
  let t = teks;
  let tambahan = 0;
  if (url23) {
    t = t.replace(URL_RE, () => { tambahan += 23; return ''; });
  }
  let n = [...t].length;
  try {
    const seg = new Intl.Segmenter('id', { granularity: 'grapheme' });
    n = [...seg.segment(t)].length;
  } catch { /* fallback code point */ }
  return n + tambahan;
}

function labelNomor(gaya: GayaNomor, i: number, total: number): string {
  switch (gaya) {
    case 'slash': return `${i}/${total}`;
    case 'titik': return `${i}.`;
    case 'kurung': return `(${i}/${total})`;
    case 'kurung-siku': return `[${i}/${total}]`;
    default: return '';
  }
}

/** Pecah jadi unit kalimat; paragraf dipertahankan sebagai penanda. */
function unitKalimat(teks: string): string[] {
  const unit: string[] = [];
  for (const para of teks.split(/\n{2,}/)) {
    const bersih = para.replace(/\s*\n\s*/g, ' ').replace(/[ \t]+/g, ' ').trim();
    if (!bersih) continue;
    // Kalimat: akhir . ! ? … diikuti spasi + huruf kapital/angka/kutip,
    // atau akhir paragraf. Singkatan umum tidak dipecah sembarangan
    // karena syarat kapital sesudahnya.
    const potong = bersih.split(/(?<=[.!?…])\s+(?=[A-Z0-9"“'(])/u);
    potong.forEach((k, idx) => {
      unit.push(idx === 0 && unit.length > 0 ? `\n\n${k}` : k);
    });
  }
  return unit;
}

/** Pecah unit yang masih kepanjangan per kata, lalu per karakter. */
function pecahPanjang(unit: string, muat: number, url23: boolean): string[] {
  if (hitungPanjang(unit, url23) <= muat) return [unit];
  const hasil: string[] = [];
  let kini = '';
  for (const kata of unit.split(' ')) {
    const calon = kini ? `${kini} ${kata}` : kata;
    if (hitungPanjang(calon, url23) <= muat) { kini = calon; continue; }
    if (kini) hasil.push(kini);
    if (hitungPanjang(kata, url23) <= muat) { kini = kata; continue; }
    // Kata/URL tunggal melebihi batas: potong keras per grafem.
    let sisa = kata;
    while (hitungPanjang(sisa, url23) > muat) {
      let ambil = '';
      for (const g of sisa) {
        if (hitungPanjang(ambil + g, url23) > muat) break;
        ambil += g;
      }
      if (!ambil) ambil = [...sisa][0] ?? '';
      hasil.push(ambil);
      sisa = sisa.slice(ambil.length);
    }
    kini = sisa;
  }
  if (kini) hasil.push(kini);
  return hasil;
}

export function potongUtas(teks: string, opsi: OpsiUtas): BagianUtas[] {
  const batas = Math.max(20, Math.floor(opsi.batas) || 280);
  const gaya = opsi.gayaNomor ?? 'slash';
  const url23 = opsi.url23 ?? false;
  const bersih = teks.trim();
  if (!bersih) return [];

  // Nomor memakan ruang; total belum diketahui -> iterasi sampai stabil
  // (label terpanjang memakai nomor = total).
  let totalTebak = 1;
  for (let iter = 0; iter < 6; iter++) {
    const label = labelNomor(gaya, totalTebak, totalTebak);
    const cadangan = label ? hitungPanjang(label) + 1 : 0; // + spasi/baris
    const muat = Math.max(10, batas - cadangan);

    const unit: string[] = [];
    for (const u of unitKalimat(bersih)) unit.push(...pecahPanjang(u, muat, url23));

    const bagian: string[] = [];
    let kini = '';
    for (const u of unit) {
      const calon = kini ? (u.startsWith('\n\n') ? kini + u : `${kini} ${u}`) : u.replace(/^\n\n/, '');
      if (hitungPanjang(calon, url23) <= muat) { kini = calon; continue; }
      if (kini) bagian.push(kini);
      kini = u.replace(/^\n\n/, '');
    }
    if (kini) bagian.push(kini);

    if (bagian.length === totalTebak || gaya === 'tanpa' || gaya === 'titik') {
      const total = bagian.length;
      return bagian.map((isi, i) => {
        const lab = labelNomor(gaya, i + 1, total);
        const teksFinal = lab ? (gaya === 'titik' ? `${lab} ${isi}` : `${isi}\n${lab}`) : isi;
        return {
          nomor: i + 1, total, isi, teks: teksFinal,
          panjang: hitungPanjang(teksFinal, url23), batas,
        };
      });
    }
    totalTebak = bagian.length;
  }
  return [];
}

// --- Caption formatter ----------------------------------------------

export type ModeBaris = 'titik' | 'braille' | 'rapat';
export interface OpsiCaption {
  modeBaris?: ModeBaris;
  /** CamelCase-kan hashtag ber-underscore & kapital awal. */
  camelHashtag?: boolean;
  /** Pindahkan hashtag ke komentar pertama. */
  pisahHashtag?: boolean;
}
export interface HasilCaption {
  caption: string;
  komentarPertama: string;
  hashtags: string[];
  panjangCaption: number;
}

const HASHTAG_RE = /#[\p{L}\p{N}_]+/gu;

export function camelHashtag(tag: string): string {
  const inti = tag.replace(/^#/, '');
  const kata = inti.split('_').filter(Boolean);
  if (kata.length <= 1) {
    // Satu kata: kapitalkan awal saja, sisa apa adanya (jangan rusak
    // CamelCase yang sudah ditulis pengguna).
    return '#' + (inti ? inti[0].toUpperCase() + inti.slice(1) : inti);
  }
  return '#' + kata.map((k) => k[0].toUpperCase() + k.slice(1).toLowerCase()).join('');
}

export function formatCaption(teks: string, opsi: OpsiCaption = {}): HasilCaption {
  const mode = opsi.modeBaris ?? 'titik';
  const camel = opsi.camelHashtag ?? true;
  const pisah = opsi.pisahHashtag ?? true;

  // Kumpulkan hashtag unik (case-insensitive), urutan kemunculan pertama.
  const terlihat = new Set<string>();
  const hashtags: string[] = [];
  for (const cocok of teks.matchAll(HASHTAG_RE)) {
    const tag = camel ? camelHashtag(cocok[0]) : cocok[0];
    const kunci = tag.toLowerCase();
    if (!terlihat.has(kunci)) { terlihat.add(kunci); hashtags.push(tag); }
  }

  let badan = teks;
  if (pisah) {
    badan = badan.replace(HASHTAG_RE, '').replace(/[ \t]+$/gm, '');
  } else if (camel) {
    // Tulis ulang hashtag di tempat, buang duplikat berikutnya.
    const sudah = new Set<string>();
    badan = badan.replace(HASHTAG_RE, (m) => {
      const tag = camelHashtag(m);
      const kunci = tag.toLowerCase();
      if (sudah.has(kunci)) return '';
      sudah.add(kunci);
      return tag;
    });
  }

  // Rapikan: spasi akhir baris dibuang, 3+ baris kosong jadi 1 pemisah.
  badan = badan.replace(/\r\n/g, '\n').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n').trim();

  // Baris kosong di Instagram sering runtuh; sisipkan penanda baris.
  if (mode !== 'rapat') {
    const penanda = mode === 'titik' ? '.' : '⠀'; // U+2800 braille blank
    badan = badan.replace(/\n\n/g, `\n${penanda}\n`);
  } else {
    badan = badan.replace(/\n\n/g, '\n');
  }

  return {
    caption: badan,
    komentarPertama: pisah ? hashtags.join(' ') : '',
    hashtags,
    panjangCaption: hitungPanjang(badan),
  };
}

export const PLATFORM: Array<{ id: string; label: string; batas: number; url23: boolean; catatan: string }> = [
  { id: 'x', label: 'X (Twitter)', batas: 280, url23: true, catatan: '280 karakter; URL dihitung 23 oleh X.' },
  { id: 'threads', label: 'Threads', batas: 500, url23: false, catatan: '500 karakter per postingan.' },
  { id: 'kustom', label: 'Kustom', batas: 280, url23: false, catatan: 'Atur batas sendiri (mis. Bluesky 300).' },
];
