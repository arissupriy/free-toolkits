// Penerjemah string mesin kategori Dokumen & PDF bespoke
// (English Part 4 chunk K): lib pdf-tam2/pdf-tam9/office +
// engine-nya tetap menghasilkan label/pesan Bahasa Indonesia
// (dikunci tes unit); komponen locale en menerjemahkannya di
// sisi klien lewat peta eksak + templat regex di sini — pola
// yang sama dengan image-i18n.ts / media-i18n.ts. String tak
// dikenal diteruskan apa adanya (pesan parser pihak ketiga
// berbahasa Inggris, nama berkas pengguna). Ukuran berkas
// Inggris memakai titik desimal.
import {
  diffKata, type InfoBanding, type StatusHalaman,
  type bandingkanHalaman,
} from './tambahan-pipeline/pdf-tam2.ts';

/** formatUkuran (heic-ocr) versi Inggris: titik desimal. */
export function formatSizeEn(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1024) return `${Math.round(n)} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024; let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v.toLocaleString('en-US', { maximumFractionDigits: v >= 100 ? 0 : 1 })} ${units[i]}`;
}

/** Label status halaman bandingkan-pdf versi Inggris. */
export function statusLabelEn(s: StatusHalaman): string {
  return { sama: 'same', berubah: 'changed', baru: 'new', hilang: 'missing' }[s];
}

/** estimasiOcr (pdf-tam9) versi Inggris. */
export function estimasiOcrEn(halaman: number): string {
  const detik = halaman * 6;
  if (detik < 60) return `±${detik} seconds`;
  return `±${Math.max(1, Math.round(detik / 60))} minutes`;
}

const EXACT: Record<string, string> = {
  // --- petunjukDuplex (pdf-tam2.ts) ---
  'Cetak bolak-balik (duplex) dengan balik sisi pendek (short-edge), lalu lipat tumpukan di tengah dan jilid di lipatan. Urutan halaman sudah disusun untuk jilid tengah — jangan urutkan ulang.':
    'Print double-sided (duplex) flipping on the short edge, then fold the stack in the middle and bind at the fold. The page order is already imposed for saddle-stitch binding — do not reorder it.',
  'Cetak bolak-balik (duplex) dengan balik sisi panjang (long-edge), lalu lipat di tengah. Untuk booklet halaman potret, lembar lanskap biasanya lebih pas — coba orientasi Lanskap.':
    'Print double-sided (duplex) flipping on the long edge, then fold in the middle. For a booklet of portrait pages, landscape sheets usually fit better — try the Landscape orientation.',
  'Cetak bolak-balik dengan balik sisi pendek (short-edge) agar halaman belakang tidak terbalik atas-bawah. Tanpa duplex: cetak sisi ganjil, balik tumpukan, lalu cetak sisi genap.':
    'Print double-sided flipping on the short edge so back pages are not upside down. Without duplex: print the odd sides, flip the stack, then print the even sides.',
  'Cetak bolak-balik dengan balik sisi panjang (long-edge). Tanpa duplex: cetak sisi ganjil, balik tumpukan, lalu cetak sisi genap.':
    'Print double-sided flipping on the long edge. Without duplex: print the odd sides, flip the stack, then print the even sides.',
  'Cetak bolak-balik dengan balik sisi panjang (long-edge) seperti dokumen biasa. Tanpa duplex: cetak sisi ganjil, balik tumpukan, lalu cetak sisi genap.':
    'Print double-sided flipping on the long edge like a regular document. Without duplex: print the odd sides, flip the stack, then print the even sides.',
  'Cetak bolak-balik dengan balik sisi pendek (short-edge). Tanpa duplex: cetak sisi ganjil, balik tumpukan, lalu cetak sisi genap.':
    'Print double-sided flipping on the short edge. Without duplex: print the odd sides, flip the stack, then print the even sides.',
  // --- engine pdf-tam9 / pdfjs-renderer / page-canvas ---
  'Belum ada area redaksi. Seret kotak di atas halaman atau pakai cari-teks dulu.':
    'No redaction areas yet. Drag a box over the page or use text search first.',
  'Canvas 2D tidak tersedia.': 'Canvas 2D is not available.',
  'Render raster gagal.': 'Raster rendering failed.',
  // --- peringatan office.ts (elemen tak terbawa) ---
  'Catatan kaki/catatan akhir tidak terbawa sebagai catatan — periksa hasil untuk rujukan yang hilang.':
    'Footnotes/endnotes do not carry over as notes — check the result for missing references.',
  'Komentar peninjau tidak terbawa (memang tidak ikut tercetak di Word).':
    'Reviewer comments do not carry over (they do not print in Word either).',
  'Diagram SmartArt tidak terbawa — ganti dengan gambar bila harus tampil.':
    'SmartArt diagrams do not carry over — replace them with images if they must appear.',
  'Font tertanam dokumen tidak dipakai; PDF memakai font standar sehingga tampilan huruf bisa berbeda.':
    'Embedded document fonts are not used; the PDF uses standard fonts so letterforms can look different.',
  // --- error office-engine.ts ---
  'Berkas ini bukan DOCX yang valid (arsip zip-nya rusak).':
    'This file is not a valid DOCX (its zip archive is damaged).',
  'Arsip ini tidak berisi word/document.xml — bukan dokumen Word .docx (mungkin .xlsx/.pptx atau zip biasa).':
    'This archive contains no word/document.xml — not a Word .docx document (possibly .xlsx/.pptx or a plain zip).',
  'Dokumen ditolak: isi tak-terkompresinya terlalu besar untuk diparse aman di browser (anggaran anti zip-bomb).':
    'Document rejected: its uncompressed content is too large to parse safely in the browser (anti zip-bomb budget).',
  'data uri rusak': 'damaged data URI',
  // --- catatan deteksi tabel pdf-tam11.ts ---
  'Garis tabel terdeteksi — batas kolom mengikuti garis.':
    'Table ruling lines detected — column boundaries follow the lines.',
  'Tanpa garis: batas kolom ditebak dari jarak antar teks.':
    'No ruling lines: column boundaries are guessed from text spacing.',
  'Dua kolom teks panjang — bisa jadi tata letak dua kolom, bukan tabel.':
    'Two columns of long text — this may be a two-column layout, not a table.',
  // --- catatan pdf-pro.ts (pdf-atur-halaman-pro) ---
  'Crop adalah kotak tampil (crop/media box) — isi di luar kotak tidak dihapus permanen dari berkas.':
    'Crop is a display box (crop/media box) — content outside the box is not permanently deleted from the file.',
  'PDF ini tidak memiliki field form AcroForm — berkas dikembalikan apa adanya. Form XFA tidak didukung.':
    'This PDF has no AcroForm form fields — the file is returned as-is. XFA forms are not supported.',
  // --- validateSheetName xlsx-editor.ts ---
  'Nama sheet tidak boleh kosong.': 'Sheet name must not be empty.',
  'Nama sheet maks 31 karakter (aturan Excel).': 'Sheet name max 31 characters (Excel rule).',
  'Nama sheet tidak boleh memuat \\ / ? * [ ] :': 'Sheet name must not contain \\ / ? * [ ] :',
};

const TEMPLATES: Array<[RegExp, (...m: string[]) => string]> = [
  [/^(.+) dilindungi sandi\. Buka dulu dengan tool Unlock PDF, lalu coba lagi di sini\.$/,
    (label) => `${label} is password-protected. Open it first with the Unlock PDF tool, then try again here.`],
  [/^(.+) dilindungi sandi\. Buka dulu dengan tool Unlock PDF, lalu redaksi di sini\.$/,
    (label) => `${label} is password-protected. Open it first with the Unlock PDF tool, then redact it here.`],
  [/^(.+) dilindungi sandi\. Buka dulu dengan tool Unlock PDF, lalu OCR di sini\.$/,
    (label) => `${label} is password-protected. Open it first with the Unlock PDF tool, then OCR it here.`],
  [/^(.+) bukan PDF yang valid atau rusak\.$/,
    (label) => `${label} is not a valid PDF or is damaged.`],
  [/^Tidak ada halaman target yang valid untuk dokumen (\d+) halaman\.$/,
    (n) => `No valid target pages for a ${n}-page document.`],
  [/^Halaman redaksi (\d+) di luar dokumen (\d+) halaman\.$/,
    (n, total) => `Redaction page ${n} is outside the ${total}-page document.`],
  [/^Gagal merender halaman (\d+) ke JPEG\.$/,
    (n) => `Failed to render page ${n} to JPEG.`],
  [/^Gagal merender halaman (\d+)\.$/,
    (n) => `Failed to render page ${n}.`],
  [/^(\d+) header\/footer tidak terbawa ke PDF \(konversi semantik hanya isi utama\)\.$/,
    (n) => `${n} header(s)/footer(s) do not carry over to the PDF (semantic conversion covers the main content only).`],
  [/^(\d+) grafik\/chart tidak terbawa — ganti dengan gambar bila harus tampil\.$/,
    (n) => `${n} chart(s) do not carry over — replace them with images if they must appear.`],
  [/^(\d+) objek tertanam \(mis\. lembar Excel di dalam dokumen\) tidak terbawa\.$/,
    (n) => `${n} embedded object(s) (e.g. an Excel sheet inside the document) do not carry over.`],
  [/^(\d+) gambar eksternal \(tautan internet\) tidak dimuat — halaman ini tidak melakukan request jaringan; gambar itu tampil sebagai kotak kosong\.$/,
    (n) => `${n} external image(s) (internet links) are not loaded — this page makes no network requests; those images appear as empty boxes.`],
  [/^(\d+) tautan dipertahankan teksnya saja \(tidak bisa diklik di PDF hasil\)\.$/,
    (n) => `${n} link(s) keep only their text (not clickable in the result PDF).`],
  [/^Dokumen sangat panjang: hanya (\d+) blok pertama yang diproses\.$/,
    (n) => `Very long document: only the first ${Number(n).toLocaleString('en-US')} blocks are processed.`],
  [/^Sheet “(.+)” sudah ada\.$/, (n) => `Sheet “${n}” already exists.`],
  [/^Jumlah halaman depan \((\d+)\) dan belakang \((\d+)\) berbeda — sisa (\d+) halaman ditempel di akhir\.$/,
    (a, b, sisa) => `Front (${a}) and back (${b}) page counts differ — the remaining ${sisa} page(s) are appended at the end.`],
  [/^(\d+) field form di-flatten menjadi isi halaman permanen\.$/,
    (n) => `${n} form field(s) flattened into permanent page content.`],
  [/^(\d+) sel tampak gabungan \(teks melintasi batas kolom\) — isinya diletakkan di kolom pertama, periksa grid\.$/,
    (n) => `${n} cell(s) look merged (text crosses a column boundary) — their contents are placed in the first column, check the grid.`],
  [/^Rentang kosong\.$/, () => 'Empty range.'],
  [/^Bagian "(.+)" tidak dikenali — contoh: 1-3, 5\.$/,
    (p) => `Part "${p}" is not recognized — example: 1-3, 5.`],
  [/^Rentang (.+) di luar 1–(\d+) atau terbalik\.$/,
    (p, total) => `Range ${p} is outside 1–${total} or reversed.`],
  [/^±(\d+) detik$/, (n) => `±${n} seconds`],
  [/^±(\d+) menit$/, (n) => `±${n} minutes`],
];

/** Terjemahkan pesan lib/engine PDF bespoke ke Inggris. */
export function translatePdfMsg(msg: string): string {
  if (EXACT[msg]) return EXACT[msg];
  for (const [re, fn] of TEMPLATES) {
    const m = msg.match(re);
    if (m) return fn(...m.slice(1));
  }
  return msg;
}

const escapeHtml = (s: string) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** ringkasanBanding (pdf-tam2) versi Inggris untuk salin. */
export function ringkasanBandingEn(
  info: InfoBanding,
  hasil: ReturnType<typeof bandingkanHalaman>,
): string {
  const r = hasil.ringkasan;
  const baris = [
    `Compare PDFs: ${info.namaA} (${info.halamanA} pages) vs ${info.namaB} (${info.halamanB} pages)`,
    `Same ${r.sama} · Changed ${r.berubah} · New ${r.baru} · Missing ${r.hilang} pages`,
    `Words: +${r.kataTambah} added, -${r.kataHapus} removed`,
  ];
  for (const h of hasil.halaman) {
    if (h.status !== 'sama') {
      baris.push(`- Page ${h.nomor}: ${statusLabelEn(h.status)} (+${h.kataTambah}/-${h.kataHapus} words)`);
    }
  }
  baris.push('Alignment is by page number; the text diff is the main truth, the visual is supporting evidence. Made locally in the browser (free-toolkits), files are not uploaded.');
  return baris.join('\n');
}

/** laporanBandingHtml (pdf-tam2) versi Inggris untuk unduh. */
export function laporanBandingHtmlEn(
  info: InfoBanding,
  hasil: ReturnType<typeof bandingkanHalaman>,
  teksA: string[], teksB: string[],
): string {
  const r = hasil.ringkasan;
  const warna: Record<StatusHalaman, string> = {
    sama: '#15803d', berubah: '#b45309', baru: '#1d4ed8', hilang: '#b91c1c',
  };
  const bagian = hasil.halaman.map((h) => {
    let diff = '';
    if (h.status === 'berubah') {
      const d = diffKata(teksA[h.nomor - 1] ?? '', teksB[h.nomor - 1] ?? '');
      diff = '<p class="diff">' + d.potongan.map((p) =>
        p.jenis === 'sama'
          ? escapeHtml(p.teks)
          : `<${p.jenis === 'tambah' ? 'ins' : 'del'}>${escapeHtml(p.teks)}</${p.jenis === 'tambah' ? 'ins' : 'del'}>`,
      ).join(' ') + '</p>';
    } else if (h.status === 'baru') {
      diff = `<p class="diff"><ins>${escapeHtml(teksB[h.nomor - 1] ?? '')}</ins></p>`;
    } else if (h.status === 'hilang') {
      diff = `<p class="diff"><del>${escapeHtml(teksA[h.nomor - 1] ?? '')}</del></p>`;
    }
    return `<section><h2>Page ${h.nomor} — <span style="color:${warna[h.status]}">${statusLabelEn(h.status)}</span>`
      + ` <small>(+${h.kataTambah}/-${h.kataHapus} words)</small></h2>${diff}</section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PDF Comparison Report</title>
<style>body{font-family:system-ui,sans-serif;max-width:820px;margin:2rem auto;padding:0 1rem;line-height:1.6;color:#111827}
ins{background:#dcfce7;text-decoration:none;padding:0 .15em;border-radius:3px}
del{background:#fee2e2;padding:0 .15em;border-radius:3px}
.diff{white-space:pre-wrap;word-break:break-word}small{color:#6b7280}</style></head>
<body><h1>PDF Comparison Report</h1>
<p><strong>${escapeHtml(info.namaA)}</strong> (${info.halamanA} pages) vs
<strong>${escapeHtml(info.namaB)}</strong> (${info.halamanB} pages)</p>
<p>Same ${r.sama} · Changed ${r.berubah} · New ${r.baru} · Missing ${r.hilang} pages ·
Words +${r.kataTambah}/-${r.kataHapus}</p>
<p><small>Alignment is by page number (a page inserted in the middle shifts
the alignment). The text diff is the main truth; image/signature changes
are only visible visually. Report made locally in the browser — files are not uploaded.</small></p>
${bagian}
</body></html>`;
}
