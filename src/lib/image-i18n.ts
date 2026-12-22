// Penerjemah string mesin kategori Gambar & Grafik bespoke
// (English Part 4 chunk I+J): lib batch-image-processor /
// tambahan-pipeline twibbon + heic-ocr + ai-engine dan worker AI
// tetap menghasilkan label/pesan Bahasa Indonesia (dikunci tes
// unit); komponen locale en menerjemahkannya di sisi klien lewat
// peta eksak + templat regex di sini — pola yang sama dengan
// media-i18n.ts / file-i18n.ts. String tak dikenal diteruskan apa
// adanya (pesan parser pihak ketiga berbahasa Inggris, nama file
// pengguna). Ukuran berkas Inggris memakai titik desimal.

/** formatUkuran (heic-ocr/ai-gambar) versi Inggris: titik desimal. */
export function formatSizeEn(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${Math.round(n)} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024; let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString('en-US', { maximumFractionDigits: v >= 100 ? 0 : 1 })} ${units[i]}`;
}

/** formatBytes (batch-image-processor) versi Inggris. */
export function formatBytesEn(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

const EXACT: Record<string, string> = {
  // --- vonisHeic (heic-ocr.ts) ---
  'Berkas terlalu kecil untuk foto HEIC.': 'The file is too small to be a HEIC photo.',
  'Bukan berkas HEIC/HEIF (kotak ftyp tidak ditemukan) — mungkin JPG/PNG yang salah nama.':
    'Not a HEIC/HEIF file (no ftyp box found) — possibly a misnamed JPG/PNG.',
  'Ini AVIF, bukan HEIC — browser modern bisa membukanya; pakai Image Format Converter.':
    'This is AVIF, not HEIC — modern browsers can open it; use the Image Format Converter.',
  'Bukan HEIC.': 'Not HEIC.',
  'Encode gagal.': 'Encoding failed.',
  'Decode gagal.': 'Decoding failed.',
  'Dimensi melewati cap 100 megapiksel.': 'Dimensions exceed the 100-megapixel cap.',
  // --- ai-engine.ts + ai-worker.ts ---
  'Worker AI gagal.': 'The AI worker failed.',
  'Model belum dimuat.': 'The model is not loaded yet.',
  'engine tidak termuat': 'the engine did not load',
  // --- preset batch (label + catatan, batch-image-processor.ts) ---
  'Arsip Ringan': 'Light Archive',
  'WebP maks 1600px — ringan untuk halaman & SEO gambar.':
    'WebP max 1600px — light for pages & image SEO.',
  'JPEG maks 1600px agar tidak dikompres ulang terlalu keras saat dikirim.':
    'JPEG max 1600px so it is not recompressed too hard when sent.',
  'Persegi-ish maks 1200px JPEG tajam, nama berurutan untuk katalog.':
    'Square-ish max 1200px sharp JPEG, sequential names for catalogs.',
  'WebP maks 480px untuk daftar/pratinjau.': 'WebP max 480px for lists/previews.',
  'Hampir asli: maks 2560px WebP kualitas tinggi untuk disimpan.':
    'Near-original: max 2560px high-quality WebP for keeping.',
  // --- rasio twibbon (guna, twibbon.ts) ---
  'Feed persegi': 'Square feed',
  'Feed potret': 'Portrait feed',
  'Story / reels': 'Story / reels',
  // --- label bahasa OCR (TESSERACT.bahasa) ---
  'Indonesia': 'Indonesian',
  'Inggris': 'English',
  // --- label kemiripan image-compare (labelKemiripan) ---
  'Identik per piksel': 'Pixel-identical',
  'Nyaris identik': 'Nearly identical',
  'Sedikit berbeda': 'Slightly different',
  'Berbeda nyata': 'Clearly different',
  'Sangat berbeda': 'Very different',
  // --- daftar efek (DAFTAR_EFEK label + catatan, efek-gambar.ts) ---
  'Sketsa': 'Sketch',
  'Grain Film': 'Film Grain',
  'Petakan terang-gelap ke dua warna pilihanmu.': 'Map light and dark to two colors of your choice.',
  'Titik-titik cetak koran; atur ukuran titik.': 'Newspaper print dots; adjust the dot size.',
  'Pensil di kertas dari tepi + inversi blur.': 'Pencil on paper from edges + blurred inversion.',
  'Garis tepi menyala di latar gelap.': 'Glowing edge lines on a dark background.',
  'Kuantisasi warna jadi bidang datar.': 'Quantize colors into flat areas.',
  'Hitam-putih tegas di ambang pilihan.': 'Bold black-and-white at your chosen threshold.',
  'Relief timbul dari konvolusi arah cahaya.': 'Raised relief from a light-direction convolution.',
  'Balik nada di atas ambang (efek kamar gelap).': 'Invert tones above the threshold (darkroom effect).',
  'Butiran acak ber-seed, bisa diulang persis.': 'Seeded random grain, exactly reproducible.',
  'Gelapkan sudut, fokus ke tengah.': 'Darken the corners, focus on the center.',
  // --- preset foto profil (PRESET_PROFIL label + catatan) ---
  'Umum 512': 'General 512',
  'Umum 1024': 'General 1024',
  'Foto profil tampil lingkaran': 'Profile photo shown as a circle',
  'Tampil lingkaran, unggah besar agar tajam': 'Shown as a circle; upload large to stay sharp',
  'Tampil lingkaran': 'Shown as a circle',
  'Avatar forum/aplikasi': 'Forum/app avatar',
  'Cadangan resolusi besar': 'Large-resolution spare',
  // --- preset placeholder (PRESET_UKURAN nama) ---
  'OG / Sosial 1200×630': 'OG / Social 1200×630',
  'Persegi 1080×1080': 'Square 1080×1080',
  'Potret 1080×1350': 'Portrait 1080×1350',
  'Kecil 320×240': 'Small 320×240',
  // --- format gambar viewer (deteksiFormatGambar) ---
  'Tidak dikenal': 'Unknown',
};

const TEMPLATES: Array<[RegExp, (...m: string[]) => string]> = [
  [/^Brand HEIF "(.+)" tidak dikenal sebagai foto HEIC\/HEIF\.$/,
    (a) => `HEIF brand "${a}" is not recognized as a HEIC/HEIF photo.`],
  [/^Melewati cap (.+) per foto\.$/, (a) => `Exceeds the ${a} per-photo cap.`],
  [/^Aset (.+) gagal dimuat \((\d+)\)\.$/,
    (a, b) => `Asset ${a} failed to load (${b}).`],
  // --- komentar cuplikan HTML app-icon (cuplikanHtml) ---
  [/^<!-- (.+): salin folder pwa\/ \+ favicon\.ico \+ site\.webmanifest ke root situs -->$/,
    (a) => `<!-- ${a}: copy the pwa/ folder + favicon.ico + site.webmanifest to your site root -->`],
];

export function translateImageMsg(message: string): string {
  if (!message) return message;
  const exact = EXACT[message];
  if (exact) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = message.match(re);
    if (m) return fn(...m.slice(1));
  }
  return message;
}

/** Baris gambar contoh OCR versi Inggris (contoh ID tetap untuk locale id). */
export const SAMPLE_OCR_LINES = [
  'CERTIFICATE OF ATTENDANCE', 'Name: Jane Smith',
  'Address: 10 Merdeka Street', 'Jakarta, 14 December 2026',
  'Thank you for your attention',
];

/** formatPersen (image-compare) versi Inggris: titik desimal. */
export function formatPercentEn(n: number): string {
  return `${n.toFixed(n < 1 ? 3 : 2)}%`;
}
