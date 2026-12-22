// i18n bertahap Part 1: overlay EN valid & lengkap, sitemap alternate,
// dan tidak ada kebocoran Bahasa Indonesia pada halaman EN hasil build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const enDir = join(root, 'src/content/tools-en');
const enSlugs = readdirSync(enDir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));

test('overlay EN: slug ada di registry, field wajib lengkap', () => {
  assert.ok(enSlugs.length >= 18, `overlay EN ${enSlugs.length}`);
  for (const slug of enSlugs) {
    const src = JSON.parse(readFileSync(join(root, `src/content/tools/${slug}.json`), 'utf8'));
    const en = JSON.parse(readFileSync(join(enDir, `${slug}.json`), 'utf8'));
    for (const k of ['title', 'description', 'keywords', 'faq', 'howTo']) {
      assert.ok(en[k], `${slug}: ${k} kosong`);
    }
    assert.equal(en.faq.length, src.faq?.length ?? 0, `${slug}: jumlah FAQ beda dari sumber`);
    assert.equal(en.howTo.length, src.howTo?.length ?? 0, `${slug}: jumlah howTo beda dari sumber`);
    if (src.image?.fields?.length) {
      for (const f of src.image.fields) assert.ok(en.fieldLabels?.[f.name], `${slug}: fieldLabels.${f.name} hilang`);
    }
    if (src.pdf) assert.ok(en.dropLabel, `${slug}: dropLabel hilang`);
  }
});

test('sitemap: URL EN + alternate hreflang pasangan', () => {
  const xml = readFileSync(join(root, 'public/sitemap.xml'), 'utf8');
  for (const slug of enSlugs) {
    assert.ok(xml.includes(`<loc>https://arc.ai.id/en/tools/${slug}/</loc>`), `sitemap EN ${slug}`);
    assert.ok(xml.includes(`hreflang="en" href="https://arc.ai.id/en/tools/${slug}/"`), `alternate EN ${slug}`);
    assert.ok(xml.includes(`hreflang="id" href="https://arc.ai.id/tools/${slug}/"`), `alternate ID ${slug}`);
  }
  assert.ok(xml.includes('<loc>https://arc.ai.id/en/</loc>'));
  assert.ok(xml.includes('hreflang="x-default"'));
});

// Tes kebocoran bahasa (Part 2 fondasi): pindai HTML mentah SEMUA halaman
// dist/en/** (diturunkan dari filesystem, bukan daftar tetap) untuk kata/
// frasa UI Indonesia terkurasi. Yang dipindai: teks terlihat + atribut
// (aria-label, placeholder, title, alt, data-* label) persis seperti
// terkirim SSR — string yang baru "diperbaiki" client-side saat init tetap
// tertangkap. Yang dikecualikan hanya muatan non-render: <script>/<style>
// (bundel JS memuat string sumber ID untuk locale id) dan atribut payload
// data-i18n (kunci kamus terjemahan) + data-config (konfigurasi registry
// yang dikonsumsi logika klien, labelnya diterjemahkan saat render), dan
// atribut identifier/URL (href/src/id/data-tab/data-target: tautan pasangan
// ID + kunci internal seperti data-tab="beranda", bukan teks render), dan
// komentar HTML (tidak dirender; mis. komentar data-nosnippet ToolLayout).
// Kunci identifier studio (data-template="meja-kursi", data-panel="bahan",
// data-preset-label="Lembut" dst) juga dikecualikan dengan alasan sama;
// atribut berlabel render (data-editor-panel) tetap dipindai.
// Daftar sengaja sempit: kata UI khas Indonesia, bukan nama diri/serapan
// (file, total, mode, panel, editor) agar tanpa false positive.
const LEAK_WORDS = [
  'Unduh', 'Salin', 'Tersalin', 'Disalin', 'Berkas', 'Hasil', 'Pilih',
  'Tarik', 'lepas di sini', 'Cara pakai', 'Beranda', 'Kategori',
  'Tentang tool', 'Pertanyaan yang sering', 'Tool Terkait', 'Alat Terkait',
  'Halaman informasi', 'Terakhir diperbarui', 'Semua Tool', 'Kembali',
  'Jatuhkan', 'klik untuk memilih', 'di sini', 'diunggah', 'unggah',
  'Belum ada', 'antrean', 'Menyiapkan', 'Batal', 'Hapus', 'Pindahkan',
  'Sebelum', 'Sesudah', 'Geser', 'Tutup panel', 'angka', 'baris',
  'Contoh', 'Tempel', 'Buka file', 'Bersihkan', 'Aksi editor',
  'Editor kode', 'Pohon', 'Mentah', 'Buka semua', 'Lipat semua',
  'Mode tampilan hasil', 'Tampilkan', 'Sembunyikan', 'Nilai ini hanya',
  'perangkatmu', 'disimpan', 'Progres', 'Gagal', 'Disematkan',
  'Baru Dipakai', 'Pustaka Kamu', 'Jelajahi', 'Proses selesai',
  // Istilah studio/editor 3D (chunk C1): permukaan EditorChrome + studio.
  'Layar penuh', 'Bahan', 'Objek', 'Tambah', 'Putar', 'Ukuran', 'Duplikat',
  'Cerminkan', 'Lantai', 'Kamera', 'Cahaya', 'Latar', 'Bayangan', 'Eksposur',
  'Segitiga', 'Tekstur', 'Animasi', 'Inspektor', 'Panggung', 'Ketuk',
  'Seret', 'Cubit', 'Impor', 'Ekspor', 'Proyek', 'Urungkan', 'Ulangi',
  'Bingkai', 'Dunia', 'Lokal', 'Kubus', 'Bola', 'Silinder', 'Kerucut',
  'Kapsul', 'Piramida', 'Bidang', 'Meja', 'Kursi', 'Rumah', 'Kosong',
  'Padat', 'Lubang', 'Gabung', 'Potong', 'Kekasaran', 'Kelegapan', 'Warna',
  'Posisi', 'Putaran', 'Tampil', 'Kunci', 'Depan', 'Samping', 'Tangkapan',
  'Perbesar', 'Perkecil', 'Jeda', 'Memuat', 'Buka', 'Tutup', 'Simpan',
  'Nama', 'Grup', 'Lepas', 'Turunkan', 'Sembunyikan', 'Atas', 'Kiri',
  'Kanan', 'Bentuk', 'Pohon scene', 'Plastik', 'Kayu', 'Logam', 'Kaca',
  'Karet', 'Bercahaya', 'Malam', 'Lembut', 'Rasio', 'Lebar render',
  // Istilah studio PDF (chunk C2): anotator + edit overlay/formulir.
  'Halaman', 'Anotasi', 'Sorot', 'Catatan', 'Tinta', 'Formulir', 'Coret',
  'Gambar', 'Ganti teks', 'Berikutnya', 'Pulihkan', 'Draft tersimpan',
  'Ketebalan', 'Tanda tangan', 'Ratakan', 'Sejati', 'Penulis', 'Cari',
  'Alat', 'Tinggi',
  // Istilah studio foto/CSV/sosial/screenshot (chunk C3).
  'Penyesuaian', 'Kuas', 'Penghapus', 'Opasitas', 'Luruskan', 'Pelurusan',
  'Coretan', 'Sapuan', 'Profil', 'Grafik', 'Kolom', 'Pembersihan', 'Zona',
  'Judul', 'Subteks', 'Gradien', 'Lencana', 'Gulir', 'Pratinjau', 'Unggah',
  'tersimpan', 'Tahan', 'Balik', 'Teks', 'Foto', 'Kanvas', 'Ponsel',
  'Perangkat', 'Semua', 'Hanya', 'Tanpa', 'Batang', 'Garis', 'Persegi',
  'Elips', 'Rata', 'Posisi', 'Bersihkan', 'Rapikan', 'Duplikat', 'Kosong',
  'Normalisasi', 'Agregasi',
  // Istilah Pusat Privasi & benchmark (chunk D).
  'Pusat Privasi', 'Dasbor', 'penyimpanan', 'kemampuan', 'tersimpan',
  'penghapusan', 'koneksi', 'pemanasan', 'diukur', 'Operasi', 'Rincian',
  'Perangkat dan', 'Metodologi', 'pengukur', 'jalan mentah',
  // Istilah format data developer (Part 3 chunk A).
  'Menunggu', 'Memproses', 'Berhasil', 'Terkonversi', 'Pemisah', 'Koma',
  'Titik', 'Sertakan', 'Tebak', 'Ratakan', 'Skema', 'bersarang',
  'garis', 'digabung', 'Tetangga', 'Kueri', 'penulis',
  'Masukan', 'berkas', 'lisensi', 'Pemetaan', 'Pratinjau', 'hidup',
  'aktif', 'Ukuran', 'utuh', 'ditegakkan', 'kedalaman',
  'Kunci', 'Bandingkan', 'pembanding', 'Sumber', 'Statistik', 'rapi',
  'Konversi', 'catatan', 'diunduh', 'kesalahan', 'validasi',
  // Istilah developer code tools (Part 3 chunk B). 'Bahasa' sengaja
  // tidak dimasukkan: switcher bahasa sah menulis "Bahasa Indonesia".
  'Jadwal', 'Ekspresi', 'Segmen', 'Perintah', 'Inspektor', 'Peringatan',
  'Tetangga', 'Konsol', 'Jalankan', 'Otomatis', 'Bersisian',
  'Perbandingan', 'Abaikan', 'Rincian', 'Terang', 'Gelap',
  'Netral', 'Tema', 'Skala', 'Deskripsi', 'Tiket', 'Jaringan',
  'Membatalkan', 'Kutipan', 'Tebal', 'Miring', 'Sisipkan', 'Izinkan',
  'Zona', 'Karakter', 'tersimpan', 'diunggah', 'Kopi',
  // Istilah developer rest (Part 3 chunk C). 'data'/'status'/'valid'
  // sengaja tidak: sama dalam Inggris. Nama data contoh Indonesia
  // (mock/sqlite) adalah muatan data, bukan UI — tidak dipindai di sini.
  'Klaim', 'Kedaluwarsa', 'Algoritma', 'Menandatangani', 'Fiktif',
  'fiktif', 'Skema', 'Jumlah', 'acak', 'tautan', 'Spesifikasi',
  'Diagnostik', 'Dialek', 'Kueri', 'kueri', 'Mesin', 'Pola', 'pola',
  'penggantian', 'Versi', 'Bandingkan', 'Rentang', 'Urutkan',
  'Pelacak', 'pelacak', 'Massal', 'Kampanye', 'kampanye', 'Bersihkan',
  'Komponen', 'Pohon', 'Riwayat', 'Lisensi', 'lisensi', 'Berkas',
  'Jalankan', 'Ketuk', 'ketuk', 'Tersalin', 'Menunggu', 'Hasil',
  // Istilah kriptografi 1/2 (Part 3 chunk D). Kata diceware Indonesia
  // adalah muatan data (frasa yang dihasilkan), bukan UI — tidak
  // dipindai; 'kata'/'frasa' sebagai label UI tetap dipindai.
  'Enkripsi', 'Dekripsi', 'enkripsi', 'dekripsi', 'Kunci', 'kunci',
  'rahasia', 'dompet', 'pemulihan', 'Peringatan', 'peringatan',
  'Lawas', 'lawas', 'COCOK', 'TIDAK', 'verifikasi', 'Verifikasi',
  'Algoritma', 'Pesan', 'pesan', 'Entropi', 'entropi', 'kata',
  'frasa', 'Frasa', 'Pemisah', 'pemisah', 'Kapital', 'angka',
  'simbol', 'Kandidat', 'kandidat', 'Acak', 'acak', 'Direktif',
  'direktif', 'Susun', 'Pratinjau', 'Evaluasi', 'temuan', 'sumber',
  'Varian', 'Deteksi', 'Terdeteksi', 'Pasangan', 'publik', 'privat',
  'Sidik', 'jari', 'mentah', 'Konfirmasi', 'konfirmasi', 'Ukuran',
  'disarankan', 'Jalur', 'Jatuhkan', 'Tempel', 'tempel', 'diharapkan',
  'dihitung', 'dibuat', 'tersamar', 'Sembunyikan', 'Tampilkan',
  'Pengaturan', 'Panduan', 'Kekuatan', 'kekuatan', 'Jumlah',
  // Istilah kriptografi 2/2 (Part 3 chunk E, kategori tuntas).
  'Bagian', 'bagian', 'Ambang', 'ambang', 'pulih', 'Cetak', 'kartu',
  'rekonstruksi', 'Sertifikat', 'sertifikat', 'Dekode', 'dekode',
  'Penerbit', 'penerbit', 'Enrolmen', 'enrolmen', 'kuantum',
  'enkapsulasi', 'dekapsulasi', 'Enkapsulasi', 'Dekapsulasi',
  'Samarkan', 'Terbaca', 'Panjang', 'Periode', 'berlaku', 'duplikat',
  'anatomi', 'alfabet', 'Memori', 'Iterasi', 'paralelisme', 'Komentar',
  'diperiksa', 'dikenali', 'Skema', 'pustaka', 'konteks', 'tangan',
  'tersimpan', 'dibuat', 'dihitung', 'Kuat', 'Lemah', 'Sedang',
  // Istilah AppSec 1/2 (Part 3 chunk F). 'contoh' sengaja tidak:
  // domain/data contoh Indonesia adalah muatan data di halaman EN lama.
  'keparahan', 'perbaikan', 'bukti', 'paket', 'entri', 'registri',
  'kritis', 'rendah', 'lolos', 'kredensial', 'kebijakan', 'pengirim',
  'penerima', 'anomali', 'linimasa', 'Nilai', 'pihak ketiga',
  'ringkasan', 'Ringkasan', 'verdict tercatat', 'tercatat', 'jeda',
  'bookmarklet disalin', 'bilah bookmark', 'seret tombol',
  // Istilah AppSec 2/2 (Part 3 chunk G, kategori tuntas). Nama bab/seksi/
  // persyaratan ASVS adalah dataset Inggris resmi OWASP — bukan UI ID.
  'persyaratan', 'dinilai', 'catatan', 'bukti', 'redaksi', 'teredaksi',
  'pemindaian', 'terdeteksi', 'tersamar', 'kedaluwarsa', 'tanda tangan',
  'rantai', 'sertifikat', 'komponen', 'lisensi', 'pemetaan', 'terpetakan',
  'cuplikan', 'menjawab', 'diperiksa', 'pipa kepercayaan', 'vonis',
  'ringkasan', 'berkas', 'jatuhkan', 'tempel', 'periksa', 'petakan',
  'sumber', 'semua bab', 'halaman', 'berikutnya', 'sebelumnya',
  // Istilah Network/DevOps (Part 3 chunk H, kategori tuntas). Nama
  // template gitignore/isi CC0 upstream, nama header/status HTTP,
  // token UA, dan nama zona IANA adalah data/nama teknis Inggris.
  'alamat', 'rentang', 'waktu', 'detik', 'menit', 'ukuran', 'laju',
  'unduh', 'pola', 'rak', 'pilihan', 'aturan', 'dizinkan', 'diblokir',
  'diterjemahkan', 'cakupan', 'prasyarat', 'izin', 'pemilik', 'lainnya',
  'oktet', 'terpilih', 'peserta', 'irisan', 'penanda', 'jendela',
  'satuan', 'rentang geser', 'bedah', 'klaim', 'bukti', 'beku',
  'perangkat', 'sistem operasi', 'mesin render', 'direktori',
  'berkas', 'jaringan', 'pratinjau', 'tempel', 'ketuk', 'seret',
];
const LEAK = new RegExp(`\\b(${LEAK_WORDS.join('|')})\\b`, 'gi');

function findLeaks(html) {
  const raw = html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\sdata-(?:i18n|config)="[^"]*"/g, '')
    .replace(/@contoh\.example/g, '') // domain data fiktif mock-data (muatan data, bukan UI)
    .replace(/\s(?:href|src|id|class|data-tab|data-target|data-template|data-panel|data-bottom-tab|data-camera|data-primitive|data-material-preset|data-light-preset|data-boolean|data-mode|data-gizmo|data-space-btn|data-ctx-action|data-goto-tab|data-menu|data-menu-btn|data-preset-label|data-vec|data-editor-help-row|data-sb-cat|data-alat|data-pra-alat|data-editor-export|data-editor-undo|data-editor-redo|data-si-rata|data-si-posisi|data-si-geser|data-pe-tambah|data-pe-alat|data-pe-alat-panel|data-pe-bingkai-jenis|data-pe-adjust|data-pe-adjust-nilai|data-jf-tab|data-js-mode|data-mm-tab|data-gv-tab|data-dh-mode|data-dh-panel|data-dref-tab|data-dref-panel|data-pg-panel|data-pg-tab|data-pg-lebar|data-jw-preset|data-uc-tab|data-uc-panel|data-md-preset|data-md-format|data-keykind|data-engine|data-flag|data-scope|data-kw|data-sv-contoh|data-bw-time-unit|data-gi-catgroup|for|aria-labelledby)="[^"]*"/g, '')
    // Nama atribut data-* (data-bahan-empty, data-proyek-slot), nama class
    // (ep-autosave-baris, pra-nama), dan nilai identifier opsi
    // (value="padat"/"lubang"/"sejati"/"halaman"/"batang"/"garis") bukan teks render.
    // Nilai identifier preset/charset (value="kuat"/"cetak"/"terbaca") sama.
    // Nilai identifier studio C3 (data-si-rata="tengah", data-pe-alat="kuas"
    // dst) sama: kunci internal, label rendernya diterjemahkan terpisah.
    .replace(/\sdata-[a-z0-9-]+(?=[\s=>])/g, '')
    .replace(/\svalue="(?:padat|lubang|sejati|rata|halaman|batang|garis|hanya-baca|kuat|cetak|terbaca|simbol|alfanumerik|huruf)"/g, '');
  return [...new Set([...raw.matchAll(LEAK)].map((m) => m[0]))];
}

test('pemindai kebocoran: menangkap string ID tertanam, mengabaikan payload', () => {
  // Bukti pemindai bekerja: string ID di teks/atribut harus tertangkap…
  assert.deepEqual(findLeaks('<button>Unduh berkas</button>'), ['Unduh', 'berkas']);
  assert.deepEqual(findLeaks('<input aria-label="Hasil" placeholder="Pilih file">'), ['Hasil', 'Pilih']);
  // …sedangkan teks Inggris dan payload non-render tidak.
  assert.deepEqual(findLeaks('<button>Download file</button>'), []);
  assert.deepEqual(findLeaks('<div data-i18n="{&quot;Salin&quot;:&quot;Copy&quot;}"></div>'), []);
});

test('dist EN: lang=en, canonical self, hreflang', () => {
  const distEn = join(root, 'dist/en');
  if (!existsSync(distEn)) return; // suite tanpa build: lewati
  const pages = ['index.html', 'tools/index.html', 'about/index.html',
    ...enSlugs.map((s) => `tools/${s}/index.html`)];
  for (const rel of pages) {
    const html = readFileSync(join(distEn, rel), 'utf8');
    assert.ok(html.includes('<html lang="en"'), `${rel}: lang`);
    assert.ok(html.includes(`rel="canonical" href="https://arc.ai.id/en/${rel.replace('index.html', '')}"`), `${rel}: canonical`);
    assert.ok(html.includes('hreflang="id"') && html.includes('hreflang="en"') && html.includes('hreflang="x-default"'), `${rel}: hreflang`);
  }
});

test('dist EN: HTML mentah semua halaman /en/ tanpa kebocoran ID', () => {
  const distEn = join(root, 'dist/en');
  if (!existsSync(distEn)) return; // suite tanpa build: lewati
  const pages = readdirSync(distEn, { recursive: true })
    .filter((f) => String(f).endsWith('.html'));
  assert.ok(pages.length > enSlugs.length, `halaman EN ${pages.length}`);
  const leaks = [];
  for (const rel of pages) {
    const found = findLeaks(readFileSync(join(distEn, rel), 'utf8'));
    if (found.length) leaks.push(`${rel}: ${found.join(', ')}`);
  }
  assert.deepEqual(leaks, [], `kebocoran ID di HTML mentah EN:\n${leaks.join('\n')}`);
});
