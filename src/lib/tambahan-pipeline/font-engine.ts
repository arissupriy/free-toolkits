// Mesin font-subset (TAM-3): opentype.js 2.0.2 MIT +
// wawoff2 2.0.1 MIT, keduanya lazy — modul ini hanya diimpor
// dinamis dari halaman font-subset, dan binding wawoff2
// dimuat per arah (compress 948.640 B / decompress 322.684 B
// tidak pernah termuat bersamaan kecuali memang dibutuhkan).
// Binding wawoff2 di browser berjalan di worker klasik
// self-host (public/wawoff2/font-worker.js +
// scripts/prepare-wawoff2.mjs): versi terbundle Vite tidak
// pernah menginisialisasi runtime wasm-nya di browser
// (smoke TAM-3); di Node (tes) paketnya dipakai langsung.
// Probe TAM-3: subset Caveat OFL 51.220 B WOFF2 -> OTF subset
// 39.100 B -> WOFF2 subset 21.080 B, hasil terbaca ulang
// opentype (68 glyph). fontkit 3.0.0 tidak diperlukan.
import { deteksiFormatFont, type FormatFont } from './font-subset.ts';

export interface FontDimuat {
  format: FormatFont;
  nama: string;
  jumlahGlyph: number;
  tabel: string[];
  fsType: number | null;
  /** Byte sumber asli (untuk konversi tanpa subset). */
  asli: Uint8Array;
  /** Byte TTF hasil dekompresi WOFF2, bila masukan WOFF2. */
  ttfDariWoff2: Uint8Array | null;
  punyaGlyph: (karakter: string) => boolean;
  buatSubsetOtf: (karakter: string[]) => Uint8Array;
}

// Interop CJS/ESM: bundler dan Node memberi bentuk namespace
// berbeda untuk paket CJS; normalisasi ke ekspor sebenarnya.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalisasi(mod: any): any {
  return mod?.default ?? mod;
}

const workerPerArah = new Map<string, Worker>();
let idPesan = 0;

/** Kompresi/dekompresi WOFF2: worker self-host di browser. */
async function wawoff2(arah: 'compress' | 'decompress',
  bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof document === 'undefined' || typeof Worker === 'undefined') {
    // @vite-ignore: jalur Node saja (tes); browser memakai
    // worker self-host di bawah, binding tidak dibundle.
    const spec = arah === 'compress'
      ? 'wawoff2/compress.js' : 'wawoff2/decompress.js';
    const mod = await import(/* @vite-ignore */ spec);
    return normalisasi(mod)(bytes);
  }
  let worker = workerPerArah.get(arah);
  if (!worker) {
    worker = new Worker('/wawoff2/font-worker.js');
    workerPerArah.set(arah, worker);
  }
  const id = ++idPesan;
  return new Promise((resolve, reject) => {
    const dengar = (ev: MessageEvent) => {
      if (ev.data?.id !== id) return;
      worker!.removeEventListener('message', dengar);
      if (ev.data.ok) resolve(new Uint8Array(ev.data.bytes));
      else reject(new Error(ev.data.error || 'Konversi WOFF2 gagal.'));
    };
    worker.addEventListener('message', dengar);
    worker.addEventListener('error', () => {
      worker!.removeEventListener('message', dengar);
      reject(new Error('Worker WOFF2 gagal dimuat.'));
    }, { once: true });
    const salinan = bytes.slice();
    worker.postMessage({ id, arah, bytes: salinan.buffer }, [salinan.buffer]);
  });
}

function namaFont(names: Record<string, Record<string, Record<string, string>>>): string {
  for (const platform of ['windows', 'macintosh']) {
    const n = names?.[platform]?.fontFamily?.en
      ?? names?.[platform]?.fullName?.en;
    if (n) return n;
  }
  return 'Font tanpa nama';
}

export async function muatFont(bytes: Uint8Array): Promise<FontDimuat> {
  const format = deteksiFormatFont(bytes);
  if (format === 'ttc') {
    throw new Error('Berkas TTC (koleksi font) tidak didukung — ekstrak satu font TTF/OTF dari koleksinya dulu.');
  }
  if (format === 'tidak-dikenal') {
    throw new Error('Isi berkas ini bukan font TTF, OTF, WOFF, atau WOFF2 (magic bytes tidak cocok).');
  }
  let untukParse = bytes;
  let ttfDariWoff2: Uint8Array | null = null;
  if (format === 'woff2') {
    ttfDariWoff2 = await wawoff2('decompress', bytes);
    untukParse = ttfDariWoff2;
  }
  const opentype = normalisasi(await import('opentype.js'));
  let font;
  try {
    font = opentype.parse(
      untukParse.buffer.slice(untukParse.byteOffset,
        untukParse.byteOffset + untukParse.byteLength) as ArrayBuffer);
  } catch {
    throw new Error('Font ini tidak bisa dibaca — berkas mungkin rusak atau terproteksi. Coba berkas font lain.');
  }
  const nama = namaFont(font.names);
  return {
    format,
    nama,
    jumlahGlyph: font.glyphs.length,
    tabel: Object.keys(font.tables),
    fsType: font.tables.os2?.fsType ?? null,
    asli: bytes,
    ttfDariWoff2,
    punyaGlyph: (karakter) => font.charToGlyphIndex(karakter) !== 0,
    buatSubsetOtf: (karakter) => {
      const glyphs = [font.glyphs.get(0)];
      const terlihat = new Set<number>([0]);
      for (const c of karakter) {
        const g = font.charToGlyph(c);
        if (g && g.index !== 0 && !terlihat.has(g.index)) {
          terlihat.add(g.index);
          glyphs.push(g);
        }
      }
      const subset = new opentype.Font({
        familyName: nama,
        styleName: 'Regular',
        unitsPerEm: font.unitsPerEm,
        ascender: font.ascender,
        descender: font.descender,
        glyphs,
      });
      return new Uint8Array(subset.toArrayBuffer());
    },
  };
}

export type FormatHasil = 'woff2' | 'otf' | 'ttf';

/**
 * Hasil akhir: subset (karakter terisi) atau konversi saja
 * (karakter null, byte asli dipertahankan sejauh mungkin).
 */
export async function buatHasil(font: FontDimuat,
  karakter: string[] | null, format: FormatHasil): Promise<Uint8Array> {
  if (karakter) {
    const otf = font.buatSubsetOtf(karakter);
    if (format === 'otf') return otf;
    return wawoff2('compress', otf);
  }
  // Konversi saja
  if (format === 'woff2') {
    if (font.format === 'woff2') return font.asli;
    // WOFF tidak bisa langsung dikompres wawoff2: bangun ulang
    // semua glyph lewat opentype (fitur kompleks bisa hilang).
    if (font.format === 'woff') {
      return wawoff2('compress', font.buatSubsetOtf(semuaKarakter(font)));
    }
    return wawoff2('compress', font.asli);
  }
  if (format === 'ttf') {
    if (font.ttfDariWoff2) return font.ttfDariWoff2;
    if (font.format === 'ttf') return font.asli;
    throw new Error('Hasil TTF hanya dari masukan WOFF2/TTF; untuk masukan lain pilih WOFF2 atau OTF.');
  }
  // OTF konversi saja
  if (font.format === 'otf') return font.asli;
  return font.buatSubsetOtf(semuaKarakter(font));
}

function semuaKarakter(font: FontDimuat): string[] {
  // Bangun ulang dari rentang Latin + Latin Extended umum yang
  // benar-benar punya glyph (jalur cadangan konversi WOFF).
  const hasil: string[] = [];
  for (let cp = 0x20; cp <= 0x24f; cp++) {
    const c = String.fromCodePoint(cp);
    if (font.punyaGlyph(c)) hasil.push(c);
  }
  return hasil;
}
