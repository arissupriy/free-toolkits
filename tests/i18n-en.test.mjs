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
  'Perbesar', 'Perkecil', 'Jeda', 'Memuat', 'Buka', 'Tutup', 'Simpan', 'dtk',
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
  // Istilah teks & penulisan 1/2 (Part 4 chunk A). Nama bahasa
  // (Bahasa Indonesia), demo paragraf Indonesia, dan label bahasa
  // segmentasi adalah muatan data/nama diri — 'bahasa' tidak dipindai.
  'temuan', 'ditolak', 'sertakan', 'ekstraksi', 'dialek',
  'kutip', 'ganda', 'tunggal', 'jebakannya', 'urutan', 'duplikat',
  'dibuang', 'pangkas', 'simpan', 'terakhir', 'pertama', 'naik', 'turun',
  'kepekaan', 'aksen', 'kasus', 'pola', 'pencarian', 'pengganti',
  'penggantian', 'kata', 'kalimat', 'paragraf', 'karakter', 'kecepatan',
  'baca', 'bicara', 'rata-rata', 'keragaman', 'huruf', 'kecil', 'besar',
  'biner', 'oktal', 'desimal', 'pemutar', 'bunyi', 'berhenti', 'putar',
  'pemisah', 'gabungan', 'kosong', 'beruntun', 'akhir', 'awal', 'ujung',
  'nomor', 'penomoran', 'bungkus', 'langkah', 'posisi', 'sebelum',
  'sesudah', 'terapkan', 'mengandung', 'cocok', 'kustom', 'pipa', 'spasi',
  'balik', 'dibalik', 'grafem', 'panggung', 'padanan', 'pertahankan',
  'hilangkan', 'sumber', 'masuk', 'keluar', 'unik', 'kemunculan',
  'menunggu', 'memproses', 'gagal', 'disalin', 'salin', 'unduh',
  'contoh', 'tempel', 'ketik', 'pilih', 'hasil', 'belum', 'tidak',
  'semua', 'baris', 'teks', 'daftar',
  // Istilah teks & penulisan 2/2 (Part 4 chunk B, kategori tuntas).
  // Contoh keterbacaan adalah data Bahasa Indonesia yang diukur
  // (dijelaskan UI EN) — isi textarea-nya dikecualikan di pemindai;
  // slug keterbacaan-teks dan kunci grup/mode adalah identifier.
  'fiksasi', 'bacaan', 'suku', 'gugus', 'palsu', 'pembuka',
  'transliterasi', 'kasat', 'berbahaya', 'fungsional', 'pembersihan',
  'perataan', 'impor', 'gaya', 'favorit', 'pengembali', 'polos',
  'struktur', 'panduan', 'ekstrak', 'berulang', 'terapkan', 'judul',
  'ringkas', 'artikel', 'klasik', 'pengaturan', 'kecepatan',
  'kekuatan', 'ukuran', 'jarak', 'gelap', 'fokus', 'sorotan',
  // Istilah desain/CSS/warna/SVG 1/2 (Part 4 chunk C). Nilai identifier
  // preset/latar (value="senja", data-bg="terang" dst) dikecualikan di
  // pemindai; label rendernya diterjemahkan terpisah.
  'lapis', 'kotak', 'trek', 'sudut', 'palet', 'buta', 'kolaps',
  'heuristik', 'jenuh', 'pipet', 'penggaris', 'kurva', 'balapan',
  'kaca', 'buram', 'cembung', 'cekung', 'permukaan', 'bintang',
  'panah', 'gelombang', 'telur', 'daun', 'bulat', 'heksagon',
  'trapesium', 'angin', 'lingkaran', 'intensitas', 'turunan',
  'pasangan', 'menyatu', 'bening', 'samudra', 'permen', 'hutan',
  'senja', 'monokrom', 'biru', 'hijau', 'kuning', 'merah', 'oranye',
  'ungu', 'relatif', 'absolut', 'pusat', 'bawah', 'lulus', 'putusan',
  'tombol', 'isian', 'perbaiki', 'penilaian', 'simulasi', 'asli',
  'pembatas', 'berdampingan', 'pendekatan', 'luminansi', 'defisiensi',
  'penglihatan', 'ambang', 'terburuk', 'sampel', 'gradien', 'foto',
  'pola', 'animatif', 'datar', 'ditekan', 'perataan', 'distribusi',
  'bungkus', 'sumbu', 'silang', 'penempatan', 'otomatis', 'urutan',
  // Istilah desain/CSS/warna/SVG 2/2 (Part 4 chunk D, kategori tuntas).
  // Nilai identifier chip/tab/mode (value="kontras", data-pb-tab="palet",
  // data-gaya/kertas/pulpen, data-ds-mode/panel dst) dikecualikan di
  // pemindai; label rendernya diterjemahkan terpisah. Slug
  // teks-tulisan-tangan adalah identifier URL.
  'pegangan', 'kemiringan', 'jangkar', 'tangga', 'dipetakan', 'saklar',
  'gemuk', 'kedip', 'catur', 'intrinsik', 'berhifen', 'kerenggangan',
  'pulpen', 'bergaris', 'kasual', 'elegan', 'kaligrafi', 'halaman',
  'sebelum', 'sesudah', 'kisi', 'glyph-nya', 'tambahan', 'persegi',
  'harmoni', 'rona', 'gembok', 'terkunci', 'bangkitkan', 'dibangkitkan',
  'susunan', 'diacak', 'terunduh', 'pasangan', 'suasana', 'berbayang',
  'celah', 'kontainer', 'emas', 'bentuk', 'bertekstur', 'tetangga',
  'keterangan', 'subjudul', 'judul', 'kontras', 'berisiko', 'lanjutan',
  'aman', 'wadah', 'usang', 'sia-sia', 'runtuhkan', 'padatkan',
  'rapikan', 'gabung', 'urutkan', 'kecil', 'besar', 'kiri', 'kanan',
  'bawah', 'tombol', 'latar', 'palet', 'titik', 'cincin', 'acak',
  'konversi', 'skala', 'lebar', 'tinggi', 'eksplisit', 'muat', 'contoh',
  // Istilah arsip/file/biner/CSV 1/2 (Part 4 chunk E). Nilai identifier
  // vonis/filter detektor (data-verdict="cocok", data-filter="semua")
  // dikecualikan di pemindai; label rendernya diterjemahkan terpisah.
  'arsip', 'entri', 'bongkar', 'kompresi', 'dekompresi', 'mengompresi',
  'mendekompresi', 'terkompresi', 'terpilih', 'dilewati', 'terekstrak',
  'mengekstrak', 'ekstrak', 'pecah', 'gabung', 'menggabungkan',
  'digabungkan', 'penggabungan', 'rangkaian', 'hadir', 'hilang',
  'cocok', 'vonis', 'deteksi', 'terdeteksi', 'ekstensi', 'jendela',
  'pencarian', 'mencari', 'dipilih', 'memilih', 'keluaran', 'masukan',
  'sampel', 'bandingkan', 'perbandingan', 'jalur', 'ilegal',
  'mengembang', 'pengembangan', 'tabungan', 'hemat', 'sortir',
  'tersanitasi', 'sanitasi', 'mengandung', 'teratas', 'mengurutkan',
  'terparse', 'memparse', 'dibatalkan', 'selesai', 'siap', 'terbaca',
  'ditolak', 'terenkripsi', 'berbahaya', 'utuh', 'terpasang',
  'terperiksa', 'dibatasi', 'persempit', 'ditemukan', 'menampilkan',
  'lompat', 'terdekompresi', 'anggaran', 'melebihi', 'ambang',
  'ditampung', 'penyimpanan', 'diharapkan', 'terhitung', 'pembanding',
  'keaslian', 'dikunci', 'tersimpan', 'terlampir', 'mengubah',
  'dijadikan', 'didekode', 'mengunduh', 'terunduh', 'dimuat',
  'dipakai', 'dikenali', 'ketidakcocokannya', 'ditandai', 'timpa',
  'sebelah', 'menyimpan', 'menyembunyikan', 'disembunyikan',
  // Istilah arsip/file/biner/CSV 2/2 (Part 4 chunk F, kategori tuntas).
  // Nilai identifier tema EPUB (data-ep-tema), kapital/token batch
  // rename (data-br-kapital/data-br-token), mode folder
  // (data-fa-mode), dan value opsi urutan dikecualikan di pemindai;
  // label rendernya diterjemahkan terpisah. Slug ekstrak-7z-rar
  // adalah identifier URL.
  'pemindai', 'memindai', 'dipindai', 'pindai', 'bingkai', 'senter',
  'riwayat', 'pengekstrak', 'pembuat', 'centang', 'tercentang',
  'pratinjau', 'pohon', 'lipat', 'terlipat', 'pembaca', 'bab',
  'daftar isi', 'huruf', 'sebelum', 'sesudah', 'tepi', 'geser',
  'pola', 'tabrakan', 'kapitalisasi', 'duplikat', 'grup',
  'salinan', 'terbuang', 'menghash', 'penghashan', 'mengemas',
  'pengemasan', 'kosongkan', 'terbesar', 'ekstensi', 'kosong',
  'calon', 'membandingkan', 'identik', 'berbeda',
  'entropi', 'statistik', 'ringkasan', 'tersalin', 'menyamar',
  'kunci', 'mengeluarkan', 'dikeluarkan', 'gabungan',
  'penggabungan', 'menggabungkan', 'matriks', 'skema', 'penanda',
  'sumber', 'asal', 'terenkripsi', 'password arsip', 'berkas',
  'diunggah', 'mengunggah', 'lokal', 'perangkat', 'sesi',
  // Istilah audio/video/media 1/2 (Part 4 chunk G). Nilai identifier
  // mode/sumber/resolusi/cara (data-tn-mode="nada", data-swr-mode=
  // "layar", data-vfe-res/data-kv-res="asli", data-pv-mode="salin"/
  // "presisi", data-kv-cara="kualitas", data-tn-panel="nada",
  // data-pv-nudge="awal:-0.1") dikecualikan di pemindai;
  // label rendernya diterjemahkan terpisah. Slug potong-video dan
  // kompres-video adalah identifier URL.
  'nada', 'frekuensi', 'gelombang', 'oktaf', 'tuts', 'denyut',
  'telinga', 'bunyi', 'pendengaran', 'tidur', 'segmen', 'kanal',
  'pemutar', 'rekaman', 'perekam', 'layar', 'mikrofon', 'kamera',
  'jeda', 'berhenti', 'putar', 'memutar', 'dimainkan', 'memainkan',
  'menggeser', 'jangkar', 'bingkai', 'tangkap', 'menangkap',
  'galeri', 'pratonton', 'kontainer', 'lapis', 'instan', 'fakta',
  'terbaca', 'dikenali', 'potong', 'memotong', 'pemotongan',
  'kompres', 'mengompres', 'kompresi', 'perkecil', 'memperkecil',
  'kualitas', 'salin', 'presisi', 'paket', 'rentang', 'perkiraan',
  'terukur', 'ekspor', 'asli', 'klip', 'jenuh', 'peringatan',
  'kecepatan', 'terkait', 'independen', 'durasi', 'detik', 'menit',
  'berkas', 'diunggah', 'mengunggah', 'lokal', 'perangkat',
  'sumber', 'hasil', 'unduh', 'pilih', 'seret', 'letakkan',
  'contoh', 'menyiapkan', 'kemampuan', 'batas', 'kebijakan',
  // Istilah audio/video/media 2/2 (Part 4 chunk H, kategori tuntas).
  // Nilai identifier mode/rasio/nudge/panel (data-gf-mode="isi"/
  // "potong", data-vc-rasio="penuh", data-vm-mode="salin",
  // data-vg-nudge/data-vm-nudge="awal:-0.1", data-vs-mode/panel=
  // "kecepatan"/"konversi", data-au-mode="keduanya"/"spektro")
  // dikecualikan di pemindai; label rendernya diterjemahkan
  // terpisah. Slug buat-gif/video-ke-gif/video-ke-mp3/
  // video-suite-lanjutan adalah identifier URL.
  'senyap', 'birama', 'ketukan', 'subdivisi', 'aksen', 'telepon',
  'menipu', 'napas', 'putih', 'hitam', 'kelebihan', 'spektrogram',
  'lantai', 'puncak', 'artis', 'tahun', 'akord', 'mayor',
  'dipertahankan', 'kaset', 'dipercepat', 'kontak', 'bisukan',
  'suara', 'rotasi', 'ekstraksi', 'dengarkan', 'dimensi', 'mulai',
  'sintesis', 'menanjak', 'sendiri', 'berkasmu', 'videomu',
  'bergerak', 'merah', 'muda', 'melompat', 'mengikuti', 'patah',
  'mulus', 'ringan', 'boros', 'terkuantisasi', 'raksasa',
  'panjang', 'tetap', 'lewat', 'mengambil', 'diam', 'menjadi',
  'pengakuan', 'permintaan', 'terpisah', 'memuatnya', 'memuat',
  'keduanya', 'spektro', 'penuh', 'isi',
  // Istilah gambar bespoke 1/2 (Part 4 chunk I). Nilai identifier
  // frame/nudge/mode/bentuk/preset (data-tw-frame="sudut",
  // data-tw-nudge="kiri", data-hb-mode="banding",
  // data-hb-latar="transparan", data-hb-kuas-mode="tambah",
  // data-sw-bentuk="kotak", data-bi-preset="arsip") dikecualikan di
  // pemindai; label rendernya diterjemahkan terpisah. Slug
  // heic-ke-jpg/ocr-gambar/hapus-background/sensor-wajah adalah
  // identifier URL. 'sensor'/'manual'/'zoom' sama dalam Inggris.
  'wajah', 'panitia', 'transparan', 'mendecode', 'tanggal', 'lokasi',
  'dibuang', 'keyakinan', 'koreksi', 'tersensor', 'nonaktif',
  'aktifkan', 'menonaktifkan', 'mengaktifkan', 'diaktifkan',
  'dinonaktifkan', 'terlewat', 'membagikan', 'kelembutan',
  'pita', 'potret', 'ilustrasi', 'terpasang', 'pecah', 'melar',
  'direntangkan', 'piksel', 'hemat', 'ditambah', 'dibersihkan',
  'direset', 'mengemas', 'tujuan', 'sisi', 'terpanjang', 'kompresor',
  'konverter', 'bebas', 'blok', 'sapukan', 'disensor', 'diangkat',
  'menggambar', 'langit', 'ungu', 'membingkai', 'gambarnya',
  'postingan', 'sosmed', 'generik', 'berlabel', 'dokumen',
  'nota', 'meninggalkan', 'binerisasi', 'ditandai', 'disunting',
  'jaminan', 'akurasi', 'wajib', 'kunjungan', 'memakai', 'subjek',
  'paling', 'layanan', 'terutama', 'rambut', 'halus', 'batalkan',
  'bandingkan', 'perbaiki', 'menggeser', 'mengecat', 'bidikan',
  'mengecap', 'persen', 'potongan', 'sentuh', 'pembesar', 'jarimu',
  'gestur', 'dihaluskan', 'kerudung', 'menyatu', 'ganda',
  'bertumpuk', 'benda', 'varian', 'identifikasi', 'pengenalan',
  'siapa', 'orangnya', 'biometrik', 'ditemukan', 'sekalian',
  'melewatkan', 'miring', 'tertutup', 'masker', 'sering', 'lolos',
  'seluruh', 'anonim', 'cakupan', 'diproses', 'dinyatakan',
  'diperkecil', 'dibakar', 'permanen', 'lapisan', 'dilepas',
  'penerima', 'bernomor', 'mengelilingi', 'persempit',
  'perlebar', 'pendekkan', 'tinggikan', 'terpilih', 'mengunduh',
  'unduhan', 'pertama', 'tertulis', 'tombolnya', 'tetap',
  'perangkatmu', 'memuat', 'contoh', 'kecilkan', 'misalnya',
  'dibaca', 'aman', 'ubah', 'siap', 'tekan', 'bawah',
  'ukuran', 'foto', 'gambar', 'berkas', 'hasil', 'sumber',
  'kualitas', 'antrean', 'gagal', 'memilih', 'dipilih',
  'perangkat', 'sekaligus', 'dimuat', 'halaman', 'konversi',
  'sesudah', 'tersimpan', 'kualitas', 'pertahankan', 'tetap',
  'dibuang', 'bawaan', 'termasuk', 'terpilih', 'progres', 'tampil',
  'beralasan', 'sisanya', 'terpisah', 'diganti',
  'dikemas', 'teks', 'pakai', 'menunggu', 'menyiapkan', 'selesai',
  'ditandai', 'kartunya', 'tersedia', 'berisi', 'diunduh',
  'melewati', 'dimasukkan', 'dibatasi', 'terakhir', 'koneksi',
  'dibatalkan', 'mendecode',
  'megapiksel', 'dimensi', 'melewati',
  // Istilah gambar bespoke 2/2 (Part 4 chunk J, kategori Gambar
  // tuntas 45/45). Nilai identifier mode/bentuk/preset/pola/latar
  // (data-ic-mode="samping", data-gg-mode="kontak", data-eg-efek/
  // param, data-ai-mode="huruf"/data-ai-bentuk="bulat",
  // data-gs-mode="tanda"/data-gs-latar, data-fpf-bentuk/bingkai/
  // posisi/latar, data-ivd-latar="putih", data-ph-pola="gradien",
  // value="transparan"/"putih"/"kustom") dikecualikan di pemindai;
  // label rendernya diterjemahkan terpisah. Slug gabung-gambar-pro/
  // efek-gambar-suite/foto-profil-frame-caption adalah identifier
  // URL. 'checker'/'onion'/'caption'/'polaroid' sama dalam Inggris.
  'samping', 'tukar', 'skor', 'ambang', 'piksel', 'berubah',
  'rerata', 'selisih', 'terbesar', 'identik', 'nyaris', 'sedikit',
  'berbeda', 'nyata', 'sangat', 'matahari', 'bergeser', 'langit',
  'bola', 'susunan', 'kolom', 'jarak', 'caption nama', 'deteksi',
  'sambungan', 'meyakinkan', 'apa adanya', 'naikkan', 'turunkan',
  'gunung', 'laut', 'hutan', 'kota', 'sawah', 'senja', 'konten',
  'potongan', 'daftar', 'gabungan', 'efek', 'intensitas', 'gelap',
  'terang', 'titik', 'level warna', 'acak', 'butiran', 'ber-seed',
  'diulang', 'persis', 'diubah', 'diskalakan', 'dihitung ulang',
  'resolusi asli', 'sumber', 'galeri', 'kamera', 'pesan', 'desain',
  'nama aplikasi', 'inisial', 'karakter', 'latar awal', 'latar akhir',
  'bentuk', 'bulat', 'kotak', 'paket lengkap', 'cuplikan', 'maskable memakai',
  'terpotong', 'merender', 'berkas', 'tanda tangan', 'toleransi',
  'kelembutan', 'tepi', 'goresan', 'tinta', 'kertas', 'margin kosong',
  'panduan', 'singkat', 'rata', 'memakai', 'cahaya', 'putih', 'pena',
  'hilang', 'utuh', 'subjek umum', 'menggambar', 'transparansi',
  'diambil', 'diklik', 'terdeteksi', 'lingkaran', 'membulat',
  'preset ekspor', 'transformasi', 'putar', 'balik', 'bingkai',
  'cincin', 'ganda', 'putus-putus', 'ketebalan', 'kampanye tempel',
  'formal ukuran dokumen', 'postingan', 'fokusnya', 'teks utama',
  'subteks', 'posisi caption', 'bawah', 'atas', 'bilah', 'ukuran teks',
  'di luar bentuk', 'jenis latar', 'bertahan', 'otomatis diisi',
  'memotong', 'sendiri', 'pratinjau persisnya', 'format berkas',
  'label jujur', 'panduan umum', 'dapat mengubah', 'kompresi',
  'direset', 'tengah', 'dibaca', 'ilustrasi', 'gagal', 'terunduh',
  'penampil', 'tampilan', 'pas layar', 'ukuran asli', 'panah',
  'sebelumnya', 'berikutnya', 'sampel', 'ketuk', 'membaca',
  'metadata dasar', 'mengubah berkas', 'hanya tampilan', 'rasio aspek',
  'orientasi', 'lanskap', 'potret', 'persegi', 'nama berkas',
  'ukuran berkas', 'cetak', 'pengaturan', 'preset ukuran', 'lebar',
  'tinggi', 'kosong', 'otomatis', 'pola', 'pratinjau dan unduhan',
  'digambar persis', 'dipilih', 'ringan', 'tajam', 'semua ukuran',
  'cocok untuk', 'kustom', 'tersalin', 'tidak tersedia',
  // Istilah PDF bespoke 1/2 (Part 4 chunk K). Nilai identifier
  // mode/kertas/orientasi/preset/scope/bahasa/hasil/dpi/margin
  // (data-bk-mode/kertas/orientasi="lanskap"/"potret",
  // data-cp-preset="otomatis"/"persegi", data-cp-scope="ini"/
  // "semua"/"rentang", data-op-bahasa/hasil, data-rd-dpi,
  // data-wk-mode, data-kertas/orientasi/margin="sempit"/"lebar",
  // data-file-tool slug) dikecualikan di pemindai; label
  // rendernya diterjemahkan terpisah. Slug potong-halaman-pdf/
  // bandingkan-pdf/redaksi-pdf/word-ke-pdf adalah identifier URL.
  // Kata generik/serapan Inggris (data, mode, per, scan, panel)
  // sengaja tidak dimasukkan.
  'lembar', 'lipat', 'jilid', 'susunan', 'disusun', 'menyusun',
  'bolak-balik', 'kertas', 'orientasi', 'lanskap', 'potret',
  'tepi', 'bingkai', 'cubit', 'dokumenmu', 'sebelumnya',
  'berikutnya', 'perkecil', 'perbesar', 'berlabel', 'fiktif',
  'pengaturan', 'sisi', 'depan', 'belakang', 'ditambahkan',
  'kelipatan', 'ganjil', 'genap', 'memotong', 'dipotong',
  'menghapus', 'meredaksi', 'diredaksi', 'permanen',
  'menyembunyikan', 'tersembunyi', 'dimunculkan', 'sensitif',
  'rekening', 'gaji', 'karyawan', 'jabatan', 'tunjangan',
  'potongan', 'diterima', 'ditransfer', 'kehadiran', 'lembur',
  'ketentuan', 'perbandingan', 'dibandingkan', 'membandingkan',
  'perbedaan', 'berubah', 'hilang', 'ditambah', 'dihapus',
  'melompat', 'pembanding', 'ringkasan', 'laporan', 'perjanjian',
  'pasal', 'biaya', 'layanan', 'jangka', 'penutup', 'lampiran',
  'pindaian', 'lapisan', 'dicari', 'disalin', 'mencari',
  'kemunculan', 'keduanya', 'progres', 'sorot', 'keyakinan',
  'rata-rata', 'batalkan', 'dibatalkan', 'membatalkan',
  'berjalan', 'selesai', 'dimuat', 'memuat', 'berkasmu',
  'keterangan', 'bertanda', 'menerangkan', 'keperluan',
  'administrasi', 'paragraf', 'sengaja', 'pembungkusan',
  'pergantian', 'terlihat', 'sebagaimana', 'mestinya', 'rincian',
  'dirinci', 'berikut', 'komponen', 'berlaku',
  'diterbitkan', 'salinan', 'disimpan', 'personalia',
  'sebenarnya', 'dipergunakan', 'semantik', 'tertanam',
  'dipertahankan', 'melayang', 'bergeser', 'periksa',
  'pengganti', 'sebaliknya', 'menulis', 'tegak', 'mendatar',
  'sempit', 'elemen', 'terbawa', 'diseleksi', 'gabungkan',
  'beberapa', 'menjadi', 'membaca', 'menulis', 'eksternal',
  'sesudah', 'sebelum', 'terbuka', 'tujuan', 'menyimpan',
  'diproses', 'dikirim', 'muat', 'tempel', 'berbahaya',
  'tersanitasi', 'dieksekusi', 'verifikasi', 'ekstraksi',
  'diekstrak', 'istilah', 'terpilih', 'alternatif',
  'kualitas', 'kehilangan', 'permanensi', 'anotasi', 'tautan',
  'dibersihkan', 'dinyatakan', 'lencana', 'menunjukkan',
  'metode', 'diraster', 'diganti', 'yatim', 'dibuang',
  'generik', 'menghapus', 'dibagikan', 'peringatan',
  'kemungkinan', 'bagikan', 'bersih', 'terverifikasi',
  'berkasnya', 'terhapus', 'otomatis', 'rasio', 'persegi',
  'terbuang', 'terapkan', 'cakupan', 'rentang', 'membuang',
  'utuh', 'menyusun', 'memperkecil', 'memutar', 'mengurutkan',
  'penggantinya', 'isinya',
  // Istilah PDF bespoke 2/2 (Part 4 chunk L). Slug pdf-ke-word/
  // pdf-ke-excel/pdf-atur-halaman-pro/dokumen-ke-pdf-lanjutan/
  // pratinjau-docx adalah identifier URL; nilai identifier
  // data-rentang/data-gabung/data-op/data-set/data-dk-mode/
  // data-dk-panel/data-dk-margin dikecualikan di pemindai.
  'blok', 'legenda', 'jeda', 'fidelitas', 'rekonstruksi',
  'merekonstruksi', 'kisi', 'sensitivitas', 'bergaris',
  'sunting', 'disunting', 'suntingan', 'gabungan', 'laporan',
  'penjualan', 'omzet', 'stok', 'gudang', 'kode', // 'produk' tidak: token pola batch-rename
  'harga', 'barang', 'operasi', 'terbalik', 'tumpukan',
  'struktur', 'ruang', 'komposisi', 'tipe', 'tangkap',
  'presentasi', 'keluaran', 'tetangga', 'opsi', 'asli',
  'pisah', 'kaki', 'kegiatan', 'undangan', 'rapat',
  'penawaran', 'surat', 'riwayat', 'sisip',
  'dimensi', 'aktif', 'rumus', 'dihitung', 'diekspor', // 'ganti' tidak: switcher bahasa sah memuatnya
  'Sel', 'batas',
  // Istilah matematika & konversi (Part 5 chunk A, kategori tuntas).
  // Nama libur resmi Indonesia, IPS/IPK/SKS, dan cuti bersama adalah
  // data khas Indonesia yang dijelaskan UI EN — bukan UI ID. Slug
  // hari-kerja/kalkulator-ipk/math-sekolah-suite adalah identifier URL.
  'hari', 'kerja', 'bulan', 'libur', 'tenggat', 'kalender', 'usia',
  'matriks', 'determinan', 'invers', 'eliminasi', 'persen',
  'dadu', 'koin', 'roda', 'kepala', 'ekor', 'pemenang', 'peluang',
  'lemparan', 'undian', 'bertanda', 'pecahan', 'faktorisasi',
  'persamaan', 'kuadrat', 'barisan', 'latihan', 'soal', 'pembahasan',
  'sekolah', 'kuliah', 'transkrip', 'bobot', 'besaran', 'massa',
  'suhu', 'tekanan', 'energi', 'daya', 'sudut', 'romawi', 'bilangan',
  'heksadesimal', 'kuartil', 'varians', 'simpangan', 'sebaran',
  'modus', 'faktor', 'penyebut', 'pembilang', 'diskriminan',
  'pangkat', 'akar', 'turunan', 'integral', 'grafiknya',
  // Istilah keuangan & bisnis (Part 5 chunk B, kategori tuntas).
  // QRIS/PPN/DPP/PMK/NPWP/PKP/KPR/UMKM/BBM/PLN/terbilang adalah
  // istilah data/regulasi Indonesia yang dipertahankan + dijelaskan
  // UI EN — tidak dipindai. Nama merchant contoh (Warung Makmur)
  // adalah muatan data payload fiktif.
  'keuangan', 'bisnis', 'cicilan', 'pinjaman', 'bunga', 'pokok',
  'lunas', 'kwitansi', 'penjual', 'pembeli', 'diskon',
  'ongkir', 'tarif', 'gaji', 'komisi', 'pendapatan',
  'biaya', 'harga', 'jual', 'dokumen', 'penawaran', 'surat',
  'kota', 'statis', 'dinamis', 'fokus', 'istirahat',
  'sesi', 'tugas', 'arsip', 'sematkan', 'belanja', 'kalkulator',
  'hidup', 'catatan baru', 'terinterupsi', 'pembayar', 'merchantnya',
  // Istilah acak, permainan & kreator sosial (Part 5 chunk C,
  // kategori tuntas). Kartu truth-or-dare adalah data Bahasa
  // Indonesia yang dinyatakan UI EN (client-side, tidak SSR);
  // slug acak-nama/bracket-turnamen/dadu-koin-kartu/kode-ke-gambar/
  // mockup-postingan dan kunci free.truth-or-dare-kustom.v1 adalah
  // identifier URL/kunci simpanan.
  'kocok', 'lempar', 'babak', 'unggulan', 'juara', 'panggilan',
  'terpanggil', 'sisa', 'giliran', 'tantangan', 'pertanyaan',
  'lewati', 'stiker', 'kelompok', 'permainan', 'pemain', 'tingkat',
  'keluarga', 'teman', 'bermain', 'remi', 'dibagikan', 'identitas',
  'menang', 'kalah', 'mengalahkan', 'bebas', 'gelapkan', 'utas',
  'terambil', 'habis', 'dilewati', 'kurasi', 'pagar', 'jenaka',
  'sopan', 'hukuman', 'berputar', 'memutar roda', 'roda putar',
  // Istilah tes perangkat & ketik (Part 5 chunk D, kategori
  // tuntas). Slug tes-*/typing-test dan kunci
  // free.tes-*.history.v1 adalah identifier URL/kunci simpanan;
  // dataset kata Indonesia typing-test adalah data versi ID
  // (EN memakai kata Inggris, tidak SSR).
  'tombol', 'stik', 'layar', 'kamera', 'mikrofon', 'perangkat', 'mengetik', 'teruji', 'dugaan', 'pola', 'temuan', 'denah', 'kecerahan', 'getaran', 'riwayat', 'ringkasan', 'berhenti', 'nyalakan', 'izin', 'pratinjau', 'direkam', 'dikirim', 'suara', 'bunyi', 'terdengar', 'kanan', 'kiri', 'tengah', 'ketuk', 'spasi', 'huruf', 'percobaan', 'simpangan', 'ambang', 'panduan', 'jujur', 'sebanding', 'fisik', 'sentuh', 'roda', 'gulir', 'hijau', 'merah', 'kuning', 'putih', 'hitam', 'biru', 'abu', 'gradien', 'catur', 'kanal', 'dengar', 'pendengaran', 'wajah', 'cermin', 'kisi', 'resolusi', 'aktual', 'diminta', 'diberikan', 'mengukur', 'terukur', 'sebaran', 'klik', 'panggung', 'sesi', 'sumber', 'durasi', 'detik', 'menit', 'akurasi', 'konsistensi', 'kecepatan', 'refleks', 'reaksi', 'waktu', 'hasil', 'kartu', 'simpan', 'hapus', 'salin', 'unduh', 'mulai', 'ulang', 'atur', 'pengaturan', 'halaman', 'situs', 'akun', 'lokal', 'tanpa', 'tidak', 'belum', 'sudah', 'akan', 'dapat', 'bisa', 'harus', 'jangan', 'tekan', 'lepas', 'sentuh', 'gerak', 'meluncur', 'bola', 'teks', 'berjalan', 'simulasi', 'bukti', 'catatan', 'garansi', 'penjual', 'teknisi', 'batas', 'klaim', 'resmi', 'sertifikat', 'mandiri',
  // Istilah karier & administrasi Indonesia (Part 6 chunk A, kategori
  // tuntas). Istilah Indonesia yang dipertahankan + dijelaskan UI EN
  // tidak dipindai: pas foto, ijazah (dikeluarkan dari daftar di
  // atas — istilah dipertahankan + dijelaskan), meterai, terbilang,
  // surat kuasa/keterangan/pernyataan/resmi, NIK/NPWP/KK/KTP, CPNS/
  // PPPK/SNPMB/LPDP/SKCK/SSCASN. Label sumber resmi checklist
  // dipertahankan verbatim (aturan dataset) — dikecualikan persis di
  // findLeaks. Slug chunk ini adalah identifier URL.
  'lamaran', 'sampul', 'kompres', 'potret', 'toleransi', 'lembar',
  'penanda', 'kepada', 'hormat', 'penutup', 'pembuka', 'lampiran',
  'perihal', 'stempel', 'domisili', 'siswa', 'kelas', 'cuti',
  'centang', 'kemajuan', 'selesai', 'urut', 'pulpen', 'goresan',
  'transparan', 'kepekaan', 'kuasa', 'keterangan', 'pernyataan',
  'penerima', 'pengirim', 'pengiriman', 'ekspedisi', 'resi',
  'jabatan', 'perusahaan', 'pengalaman', 'pendidikan', 'keterampilan',
  'seleksi', 'syarat', 'pengumuman', 'wali', 'pimpinan',
  // Istilah gaji/pajak/UMKM (Part 6 chunk B, kategori tuntas).
  // Istilah Indonesia yang dipertahankan + dijelaskan UI EN tidak
  // dipindai: PPh/BPJS/PTKP/TER/THR/PHK/UP/UPMK/UPH/PPN/DPP/UMKM/
  // BPHTB/PBB/PKB/PLN/KPR/terbilang/meterai/LUNAS/arisan/pesangon/
  // lembur/patungan/kwitansi/slip gaji/ojol/SKB/Perda/NPOP/NJOP/
  // NJKB/STNK/SKPD/Samsat/Bapenda. Judul Perda resmi dipertahankan
  // verbatim + glos Inggris — dikecualikan persis di findLeaks.
  // Slug chunk ini adalah identifier URL.
  'bersih', 'terutang', 'pengenaan', 'perolehan', 'daerah',
  'provinsi', 'kabupaten', 'wilayah', 'registrasi', 'kendaraan',
  'tagihan', 'iuran', 'putaran', 'terkumpul', 'orang',
  'beli', 'toko', 'upah', 'kerja', 'bulan', 'tahun', 'hari',
  'jatuh', 'terlambat', 'denda', 'bunga', 'pokok',
  'cicilan', 'plafon', 'rumah', 'harga', 'tanah',
  'bangunan', 'luas', 'tarif', 'kustom',
  'contoh', 'hidup', 'geser', 'ketuk', 'salin', 'unduh', 'cetak',
  'tambah', 'hapus', 'pilih', 'isi', 'dari', 'untuk', 'dengan',
  'tanpa', 'belum', 'sudah', 'akan', 'dapat', 'hanya', 'semua',
  'setiap', 'tiap', 'lain', 'lainnya', 'berikutnya', 'sebelumnya',
  'ringkasan', 'rincian', 'catatan', 'peringatan',
  'estimasi', 'perkiraan', 'hitungan', 'menghitung', 'dihitung',
  'pembayaran', 'dibayar', 'kembalian', 'kurang', 'lebih',
  'totalnya', 'jumlahnya', 'hasilnya', 'namanya', 'alamat',
  'telepon', 'pembeli', 'penjual', 'karyawan', 'perusahaan',
  'jabatan', 'tunjangan', 'potongan', 'diterima', 'periode',
  'minggu', 'mingguan', 'bulanan', 'tahunan', 'setahun',
  'sebulan', 'seminggu', 'sehari',
  // Istilah Islami & budaya (Part 6 chunk C, kategori tuntas).
  // Istilah Arab/Islam dan budaya Indonesia yang dipertahankan +
  // diglos Inggris tidak dipindai: sholat, kiblat/qibla, zakat,
  // nisab, fitrah, fidyah, maal, hijriah/hijri, ramadan, imsak,
  // imsakiyah, maghrib, subuh, isya, dzuhur, ashar, dhuha, terbit
  // (diglos sunrise), puasa, sunnah, faraid, waris, tasbih,
  // dzikir, weton, pasaran, neptu, kurup, tumbak, bata, rante,
  // bau, ubin, masjid, musala, ka'bah, jawa, kemenag, baznas,
  // muhammadiyah, haul, sha, mud, wasiat, hijab, ashabah,
  // fardhu, aul, radd, isbat, hisab, falak, ihtiyat, takmir,
  // jamaah, ulama, sedekah, shalawat, tarawih, kultum, ayyamul
  // bidh, asyura, tasua, arafah, tasyrik, maulid, isra, mikraj,
  // nuzul, idul fitri/adha, syawal, dzulhijjah, muharram, rajab,
  // nama bulan Hijriah/Jawa, bpn, akta, gono-gini, dzawil arham,
  // munasakhat, khuntsa, mafqud, baitul mal, kua, pengadilan
  // agama (diglos Religious Court), kompilasi hukum islam
  // (diglos), geonames. Slug chunk ini adalah identifier URL.
  'jadwal', 'kalender', 'kota', 'lokasi', 'jarak', 'arah',
  'utara', 'selatan', 'barat', 'timur', 'matahari', 'ufuk',
  'pewaris', 'harta', 'utang', 'jenazah', 'saudara', 'anak',
  'istri', 'suami', 'ayah', 'ibu', 'kakek', 'nenek', 'cucu',
  'perempuan', 'emas', 'tabungan', 'penghasilan', 'perdagangan',
  'beras', 'jiwa', 'keluarga', 'lahir', 'tanggal',
  'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu',
  'januari', 'februari', 'maret', 'mei', 'juni', 'juli',
  'agustus', 'oktober', 'desember',
  'cari', 'pakai', 'lokasiku', 'sedang', 'lewat', 'nanti',
  'dalam', 'besar', 'kecil', 'salin',
  'unduh', 'cetak', 'pilih', 'geser', 'ketuk', 'seret',
  'tambah', 'hapus', 'simpan', 'hasil', 'contoh', 'gaji',
  'luas', 'sawah', 'rumah', 'surat', 'dokumen', 'sertifikat',
  'izin', 'resmi', 'nomor', 'daerah', 'wilayah', 'pokok',
  // Istilah Lab Keamanan (Part 7 chunk A, fondasi + etika/G1). Nama
  // dunia fiktif yang dipertahankan tidak dipindai: TokoWirasekara,
  // wirasekara.local, produk/orang/kota/alamat Indonesia, kredensial
  // demo, path virtual — URL dunia virtual dikecualikan di findLeaks.
  'petunjuk', 'terpandu', 'kewaspadaan', 'kebisingan', 'ditambal',
  'pesanan', 'ulasan', 'permukaan', 'kenali', 'targetmu', 'tujuanmu',
  'pengguna', 'pelanggan', 'moderasi', 'katalog', 'stok',
  'pengiriman', 'terekspos', 'bocor', 'serangan', 'dampak',
  'hipotesis', 'eksploitasi', 'vektor', 'buntu', 'sandi',
  // Istilah permukaan G2a (Part 7 chunk B): cek stok/promo/salam/
  // cari-baru/laporan admin/profil/tim/login-baru. Field payload
  // peran/saldo hanya hidup di JSON misi tertanam (<script>, tidak
  // dipindai) dan respons dunia runtime — bukan HTML statis EN.
  'tersedia', 'pengunjung', 'laporan', 'penjualan', 'terdaftar',
  'bergabung', 'penggemar', 'peran', 'saldo', 'konteks', 'atribut',
  'enumerasi', 'vertikal', 'buta',
  // Istilah permukaan G2b (Part 7 chunk C): reset/CSRF/upload/
  // traversal/SSRF/metadata/JWT/logika/header/API/AI. Field payload
  // sandiBaru/emailBaru/nama/isi/jumlah/harga/total/kupon/pesan/
  // hargaModal/pemasok dan frasa payload asisten hanya hidup di JSON
  // misi tertanam (<script>, tidak dipindai) dan respons dunia
  // runtime — bukan HTML statis EN (glos narasi misi ikut JSON).
  'kotak surat', 'tautan reset', 'tertebak', 'penyerang', 'korban',
  'hadiah', 'tersembunyi', 'unggahan', 'daftar hitam', 'webrootnya',
  'kredensial peran', 'palsu', 'receh', 'kupon', 'galat',
  'tumpukan', 'berlebih', 'asisten', 'bujukan', 'parafrase',
  'instruksi',
  // Istilah permukaan Kasus CVE + G3a (Part 7 chunk D). Field payload
  // nama/sandi/hargaModal/pemasok/isi/peran/kunciPublik/kode/telepon/
  // pengaturan/pengguna/tema/diskonPersen/fiturAdmin dan path virtual
  // hanya hidup di JSON misi tertanam (<script>, tidak dipindai) dan
  // respons dunia runtime — bukan HTML statis EN.
  'ejaan', 'kurir', 'gudang', 'brankas', 'tidur',
  'tampilan', 'tersimpan', 'meledak', 'tersembunyi', 'oracle-nya',
  'mutasi', 'penafsir', 'dilewati', 'lanjutan', 'telepon',
  'kebingungan', 'sekali pakai', 'balapan', 'berkali-kali',
  'polusi', 'warisan', 'ekstensi', 'privat',
  // Istilah permukaan G3b (Part 7 chunk E). Field payload sesiFix/
  // nama/isi/tipe/pemasok/ke/peran/jumlah/hargaModal/sandiHash/
  // ubahHarga/__type/persen/tema/paket dan frasa instruksi ulasan
  // hanya hidup di JSON misi tertanam (<script>, tidak dipindai)
  // dan respons dunia runtime — bukan HTML statis EN.
  'tanpa sesi', 'dirotasi', 'normalisasi', 'pemasok', 'penarikan',
  'limit harian', 'log keamanan', 'deserialisasi', 'dipantulkan',
  'longgar', 'meracuni', 'rantai pasok', 'integritas',
  'margin rahasia', 'token layanan', 'tertanam', 'ringkasan',
  'poin', 'sesi',
  // Istilah permukaan G4 (Part 7 chunk F, tuntas 68 misi). Field
  // payload merek/nama/katalog/berkas/eval/kirim/email/sandi/
  // tokenReset/ruang/dari/isi/aksi/umumkan/antre dan path virtual
  // hanya hidup di JSON misi tertanam (<script>, tidak dipindai)
  // dan respons dunia runtime — bukan HTML statis EN.
  'eksternal', 'impor', 'ruang', 'pengirim', 'pengumuman',
  'disiarkan', 'antrean', 'selundupan', 'tersamar', 'riwayat',
  'terhubung', 'diteruskan', 'sepakat', 'tertangkap', 'asing',
  'polos', 'tautan', 'dokumen cocok', 'hasil impor', 'impor stok',
  'panel router', 'korban berikutnya', 'berkas server',
  'entity eksternal', 'oracle hitung', 'halaman umpan', ];
const LEAK = new RegExp(`\\b(${LEAK_WORDS.join('|')})\\b`, 'gi');

function findLeaks(html) {
  const raw = html
    // Contoh keterbacaan-teks: teks Bahasa Indonesia adalah muatan
    // data yang diukur tool (UI EN menyatakannya), bukan UI. Slug
    // keterbacaan-teks sendiri adalah identifier URL.
    .replace(/(<textarea[^>]*data-kt-teks[^>]*>)[\s\S]*?(<\/textarea>)/g, '$1$2')
    .replace(/keterbacaan-teks/g, '')
    .replace(/hari-kerja|kalkulator-ipk|math-sekolah-suite/g, '')
    .replace(/dokumen-bisnis-umkm|kalkulator-bisnis|kalkulator-hidup-indonesia/g, '')
    .replace(/acak-nama|bracket-turnamen|dadu-koin-kartu|kode-ke-gambar|mockup-postingan|truth-or-dare-kustom|bagi-kelompok/g, '')
    .replace(/tes-gamepad|tes-keyboard|tes-layar|tes-mic|tes-mouse|tes-reaksi|tes-refresh-rate|tes-speaker|tes-webcam/g, '')
    // Nama regulasi/istilah Indonesia yang dipertahankan + dijelaskan
    // UI EN (chunk B): DPP nilai lain, jasa pekerjaan bebas, NPPN.
    .replace(/DPP nilai lain|jasa pekerjaan bebas|Norma Penghitungan Penghasilan Neto/g, '')
    .replace(/teks-tulisan-tangan/g, '')
    .replace(/ekstrak-7z-rar/g, '')
    .replace(/checklist-dokumen-seleksi|gabung-berkas-lamaran|generator-surat-resmi|kompres-target-kb|label-pengiriman|pas-foto|pembaca-nik|tanda-tangan|format-npwp-kk|cv-ats/g, '')
    .replace(/bphtb-pbb|gaji-bersih|harga-jual-umkm|kalkulator-lembur|kalkulator-pesangon|kalkulator-ppn|kalkulator-thr|kwitansi-umkm|pajak-kendaraan|pajak-umkm|patungan|simulasi-kpr|slip-gaji|token-listrik/g, '')
    .replace(/arah-kiblat|imsakiyah-cetak|jadwal-sholat|kalender-puasa|kalkulator-zakat|konverter-hijriah|konverter-satuan-tanah|nama-bayi-islami|tasbih-digital|waris-faraid/g, '')
    // Slug misi lab + URL dunia virtual adalah identifier/path target
    // fiktif (mis. data-lab-slug, value alamat, data-url halaman toko).
    .replace(/https?:\/\/wirasekara\.local[^"'\s]*/g, '')
    .replace(/lab-[a-z0-9]+(?:-[a-z0-9]+)*/g, '')
    // Path endpoint tangkap virtual misi TE.CL adalah identifier
    // payload dunia fiktif (diglos di narasi misi), bukan UI EN.
    .replace(/\/tangkap\b/g, '')
    // Istilah Indonesia dipertahankan dalam kurung sesudah judul Inggris
    // (glos), contoh weton diglos, bulan Jawa Besar, nama diri Abu Bakar,
    // nama provinsi/kota berarah, token query ?kota= (Part 6 chunk C).
    .replace(/\(arah kiblat\)|\(jadwal sholat\)|\(kalender puasa\)|Jumat Legi \(Friday Legi\)|Selasa Pon \(Tuesday Pon\)|\d+ Besar|Besar(?=<\/option>)|Abu Bakar|\?kota=/gi, '')
    .replace(/\sdata-wf-contoh="[^"]*"/g, '')
    // Istilah gaji/pajak yang dipertahankan + dijelaskan UI EN dan
    // judul Perda resmi verbatim + glos (Part 6 chunk B).
    .replace(/biaya jabatan|slip gaji|gaji bersih|terbilang|meterai|pesangon|ojol|uang pisah|uang muka|hak pertama|bukan pertama|waris|hibah wasiat|hibah|jual beli|nilai pasar|dasar pengenaan|kepemilikan|pemutihan|kartu dana|nama toko|pembeli|penjual|hormat kami|terima kasih|belum lunas|tempel di sini|contoh|nama|jabatan|nik|status_ptkp|tunjangan_tetap|tunjangan_tidak_tetap|potongan_lain|gaji_pokok/gi, '')
    .replace(/Perda (?:Provinsi )?(?:DKI Jakarta|Kota Bogor|Jawa Barat) Nomor \d+ Tahun \d+ tentang Pajak Daerah dan Retribusi Daerah/g, '')
    .replace(/tentang Pajak Daerah dan Retribusi Daerah/g, '')
    .replace(/Perda (?:Provinsi )?(?:DKI Jakarta|Kota Bogor|Jawa Barat) Nomor \d+ Tahun \d+/g, '')
    .replace(/Kwitansi &(?:amp;)? Nota|nota\/kwitansi|tunjangan hari raya|PAID \(LUNAS\)|uang penggantian hak|uang penghargaan masa kerja|biaya jabatan|Nilai Jual Kendaraan Bermotor|Permen ESDM|Kota Bogor|omzet/gi, '')
    .replace(/(?:Jawa|Kalimantan|Sulawesi|Sumatera|Papua|Nusa Tenggara|Maluku|Tangerang|Jakarta) (?:Barat|Timur|Tengah|Selatan|Utara)/g, '')
    // Nilai value <option> adalah identifier mesin (kategori fee,
    // tingkat risiko JKK); label rendernya diterjemahkan terpisah.
    .replace(/(<option[^>]*)\svalue="[^"]*"/g, '$1')
    // Istilah surat/pas foto Indonesia yang dipertahankan + dijelaskan
    // UI EN (Part 6 chunk A), dan label sumber resmi checklist yang
    // dipertahankan verbatim sesuai aturan dataset validUntil.
    .replace(/surat kuasa|surat keterangan|surat pernyataan|surat resmi|surat cuti|surat izin kerja|surat lamaran|pas foto|cuti bersama|tracking number \(resi\)/gi, '')
    .replace(/Siaran resmi KemenPANRB[^<"]*|Belum terverifikasi dari satu pengumuman resmi nasional[^<"]*|Jadwal Penting \+ Informasi Umum resmi SNPMB[^<"]*|Belum terverifikasi sebagai satu daftar umum resmi[^<"]*|Daftar generik \(bukan ketentuan instansi mana pun\)|SKCK Online Polri \(skck\.polri\.go\.id\)/g, '')
    .replace(/potong-video|kompres-video|buat-gif|video-ke-gif|video-ke-mp3|video-suite-lanjutan/g, '')
    .replace(/heic-ke-jpg|ocr-gambar|hapus-background|sensor-wajah/g, '')
    .replace(/gabung-gambar-pro|efek-gambar-suite|foto-profil-frame-caption/g, '')
    .replace(/potong-halaman-pdf|bandingkan-pdf|redaksi-pdf|word-ke-pdf/g, '')
    .replace(/pdf-ke-word|pdf-ke-excel|pdf-atur-halaman-pro|dokumen-ke-pdf-lanjutan|pratinjau-docx/g, '')
    .replace(/\{(?:nama|nomor(?::\d+)?|tanggal|ext)\}/g, '') // token pola batch-rename = sintaks produk
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/\sdata-(?:i18n|config)="[^"]*"/g, '')
    .replace(/@contoh\.example/g, '') // domain data fiktif mock-data (muatan data, bukan UI)
    .replace(/\s(?:href|src|id|class|data-tab|data-target|data-template|data-template-card|data-goal|data-goals|data-panel|data-bottom-tab|data-motion-preset|data-motion-field|data-motion-quick|data-hotspot-kind|data-sculpt-tool|data-sculpt-color|data-sculpt-remesh-target|data-camera|data-primitive|data-parametric|data-obj-param-input|data-obj-param-row|data-material-preset|data-light-preset|data-style-preset|data-env-preset|data-tone-mapping|data-view-mode|data-boolean|data-mode|data-gizmo|data-space-btn|data-ctx-action|data-goto-tab|data-menu|data-menu-btn|data-preset-label|data-vec|data-editor-help-row|data-sb-cat|data-alat|data-pra-alat|data-editor-export|data-editor-undo|data-editor-redo|data-si-rata|data-si-posisi|data-si-geser|data-pe-tambah|data-pe-alat|data-pe-alat-panel|data-pe-bingkai-jenis|data-pe-adjust|data-pe-adjust-nilai|data-jf-tab|data-js-mode|data-mm-tab|data-gv-tab|data-dh-mode|data-dh-panel|data-dref-tab|data-dref-panel|data-pg-panel|data-pg-tab|data-pg-lebar|data-jw-preset|data-uc-tab|data-uc-panel|data-md-preset|data-md-format|data-keykind|data-engine|data-flag|data-scope|data-kw|data-sv-contoh|data-bw-time-unit|data-gi-catgroup|data-pin-btn|data-ft-grup|data-ft-ornamen|data-tx-mode|data-tx-op|data-tx-bersih|data-tx-quote|data-ms-mode|data-choice-value|data-preset|data-bg|data-kind|data-studio|data-shape|data-unit|data-mode|data-text|data-hue|data-pb-tab|data-pb-latar|data-pb-harmoni|data-pb-format|data-gaya|data-kertas|data-pulpen|data-ds-mode|data-ds-panel|data-so-plugin|data-so-saved|data-sf-ctl|data-sf-pane|data-format|data-verdict|data-filter|data-ep-tema|data-br-kapital|data-br-token|data-fa-mode|data-tn-mode|data-tn-panel|data-pv-nudge|data-swr-mode|data-vfe-res|data-pv-mode|data-kv-res|data-kv-cara|data-gf-mode|data-vc-rasio|data-vm-mode|data-vg-nudge|data-vm-nudge|data-vs-mode|data-vs-panel|data-au-mode|data-tw-frame|data-tw-rasio|data-tw-nudge|data-hb-mode|data-hb-latar|data-hb-kuas-mode|data-sw-mode|data-sw-bentuk|data-sw-geser|data-oc-bahasa|data-bi-preset|data-bi-format|data-bi-putar|data-bi-flip|data-bi-rasio|data-hc-format|data-ic-mode|data-gg-mode|data-gg-format|data-eg-efek|data-eg-param|data-eg-preset|data-eg-format|data-ai-mode|data-ai-bentuk|data-gs-mode|data-gs-latar|data-fpf-bentuk|data-fpf-preset|data-fpf-bingkai|data-fpf-posisi|data-fpf-latar|data-fpf-format|data-ivd-latar|data-ph-pola|data-file-tool|data-bk-mode|data-bk-kertas|data-bk-orientasi|data-cp-preset|data-jenis|data-f|data-kb-preset|data-kb-range|data-kb-hasil|data-kb-iklan|data-kb2|data-kh-mode|data-kh-panel|data-kb-input|data-kb-roi|data-pom-mode|data-sp-view|data-csb-preset|data-cp-scope|data-cp-handle|data-op-bahasa|data-op-hasil|data-rd-dpi|data-rd-handle|data-wk-mode|data-kertas|data-orientasi|data-margin|data-rentang|data-gabung|data-op|data-set|data-dk-mode|data-dk-panel|data-dk-margin|data-(?:gj|bp|pk|tl|pt|kw|hj|kpr|lembur|ppn|ps|pu|sg|thr|alat|jam)-[a-z0-9-]+|data-(?:ak|im|js|kp|zk|kh|st|nb|tb|wf)-[a-z0-9-]+|data-layout|data-lab|data-lab-slug|data-url|data-tema|data-an-dasar|data-an-tab|data-bingo-mode|data-dkk-panel|data-dkk-tab|data-mm-nudge|data-mp-foto-geser|data-mp-tema-pilih|data-og-nudge|data-ts-platform|data-ts-tab|data-tod-tingkat|data-hk-mode|data-hk-form|data-msk-topik|data-rp-panel|data-rp-msg|data-st-copy|data-st-card|data-label|data-download|data-mtab|data-mtab-btn|data-common|data-mode-btn|data-stage|data-ink|data-sel|data-ly-chip|data-ly-centang|data-sp-panel|data-sp-status|data-sp-stat|data-sp-main|data-sp-jawab|data-gp-trigger|data-gp-trigger-nilai|data-gp-jejak|data-gp-titik|data-gp-btn|data-gp-stat|data-tm-sumber|data-tm-durasi|data-tm-tombol|data-tm-hitungan|data-tt-sumber|data-tt-mode|data-tt-durasi|data-rk-mode|data-kb-layout|data-kb-mode|data-kb-key|data-kb-belum|data-wc-preset|for|aria-labelledby|aria-describedby)="[^"]*"/g, '')
    // Nama atribut data-* (data-bahan-empty, data-proyek-slot), nama class
    // (ep-autosave-baris, pra-nama), dan nilai identifier opsi
    // (value="padat"/"lubang"/"sejati"/"halaman"/"batang"/"garis") bukan teks render.
    // Nilai identifier preset/charset (value="kuat"/"cetak"/"terbaca") sama.
    // Nilai identifier studio C3 (data-si-rata="tengah", data-pe-alat="kuas"
    // dst) sama: kunci internal, label rendernya diterjemahkan terpisah.
    .replace(/\sdata-[a-z0-9-]+(?=[\s=>])/g, '')
    .replace(/\svalue="(?:sempit|lebar|transparan|putih|kustom|bebas|masuk|nama|ukuran|padat|lubang|sejati|rata|halaman|batang|garis|hanya-baca|kuat|cetak|terbaca|simbol|alfanumerik|huruf|ringkas|standar|artikel|panjang|klasik|acak|senja|samudra|permen|hutan|biru-kuning|monokrom|bening|buram|gelap|terang|biru|gradien|foto|animatif|segitiga|trapesium|heksagon|panah|bintang|gelombang|telur|daun|bulat|material-rendah|material-sedang|material-tinggi|lembut|asli|warung-senja|kontras|keterangan|isi|subjudul|judul|besar|aman|lanjutan|berisiko|titik|tanpa|rapat|kurung|kurung-siku)"/g, '');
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

// Regresi Part 5: collectionJsonLd() sempat meng-hardcode inLanguage 'id'
// sehingga 14 kategori EN + mega-indeks /en/tools/ mengaku berbahasa
// Indonesia di JSON-LD. Kategori/mega-indeks EN wajib 'en', ID tetap 'id'.
test('dist: JSON-LD kategori & mega-indeks inLanguage sesuai locale', () => {
  const dist = join(root, 'dist');
  if (!existsSync(join(dist, 'en/categories'))) return; // suite tanpa build: lewati
  const enPages = ['en/tools/index.html',
    ...readdirSync(join(dist, 'en/categories')).map((s) => `en/categories/${s}/index.html`)];
  const idPages = ['tools/index.html',
    ...readdirSync(join(dist, 'kategori')).map((s) => `kategori/${s}/index.html`)];
  assert.ok(enPages.length > 1 && idPages.length > 1, 'halaman koleksi ada');
  for (const rel of enPages) {
    const html = readFileSync(join(dist, rel), 'utf8');
    assert.ok(html.includes('"inLanguage":"en"'), `${rel}: inLanguage en`);
    assert.ok(!html.includes('"inLanguage":"id"'), `${rel}: tanpa inLanguage id`);
  }
  for (const rel of idPages) {
    const html = readFileSync(join(dist, rel), 'utf8');
    assert.ok(html.includes('"inLanguage":"id"'), `${rel}: inLanguage id`);
    assert.ok(!html.includes('"inLanguage":"en"'), `${rel}: tanpa inLanguage en`);
  }
});
