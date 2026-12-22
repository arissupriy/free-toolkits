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
  'postingan', 'sosmed', 'generik', 'berlabel', 'dokumen', 'ijazah',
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
];
const LEAK = new RegExp(`\\b(${LEAK_WORDS.join('|')})\\b`, 'gi');

function findLeaks(html) {
  const raw = html
    // Contoh keterbacaan-teks: teks Bahasa Indonesia adalah muatan
    // data yang diukur tool (UI EN menyatakannya), bukan UI. Slug
    // keterbacaan-teks sendiri adalah identifier URL.
    .replace(/(<textarea[^>]*data-kt-teks[^>]*>)[\s\S]*?(<\/textarea>)/g, '$1$2')
    .replace(/keterbacaan-teks/g, '')
    .replace(/teks-tulisan-tangan/g, '')
    .replace(/ekstrak-7z-rar/g, '')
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
    .replace(/\s(?:href|src|id|class|data-tab|data-target|data-template|data-panel|data-bottom-tab|data-camera|data-primitive|data-material-preset|data-light-preset|data-boolean|data-mode|data-gizmo|data-space-btn|data-ctx-action|data-goto-tab|data-menu|data-menu-btn|data-preset-label|data-vec|data-editor-help-row|data-sb-cat|data-alat|data-pra-alat|data-editor-export|data-editor-undo|data-editor-redo|data-si-rata|data-si-posisi|data-si-geser|data-pe-tambah|data-pe-alat|data-pe-alat-panel|data-pe-bingkai-jenis|data-pe-adjust|data-pe-adjust-nilai|data-jf-tab|data-js-mode|data-mm-tab|data-gv-tab|data-dh-mode|data-dh-panel|data-dref-tab|data-dref-panel|data-pg-panel|data-pg-tab|data-pg-lebar|data-jw-preset|data-uc-tab|data-uc-panel|data-md-preset|data-md-format|data-keykind|data-engine|data-flag|data-scope|data-kw|data-sv-contoh|data-bw-time-unit|data-gi-catgroup|data-pin-btn|data-ft-grup|data-ft-ornamen|data-tx-mode|data-tx-op|data-tx-bersih|data-tx-quote|data-ms-mode|data-choice-value|data-preset|data-bg|data-kind|data-studio|data-shape|data-unit|data-mode|data-text|data-hue|data-pb-tab|data-pb-latar|data-pb-harmoni|data-pb-format|data-gaya|data-kertas|data-pulpen|data-ds-mode|data-ds-panel|data-so-plugin|data-so-saved|data-sf-ctl|data-sf-pane|data-format|data-verdict|data-filter|data-ep-tema|data-br-kapital|data-br-token|data-fa-mode|data-tn-mode|data-tn-panel|data-pv-nudge|data-swr-mode|data-vfe-res|data-pv-mode|data-kv-res|data-kv-cara|data-gf-mode|data-vc-rasio|data-vm-mode|data-vg-nudge|data-vm-nudge|data-vs-mode|data-vs-panel|data-au-mode|data-tw-frame|data-tw-rasio|data-tw-nudge|data-hb-mode|data-hb-latar|data-hb-kuas-mode|data-sw-mode|data-sw-bentuk|data-sw-geser|data-oc-bahasa|data-bi-preset|data-bi-format|data-bi-putar|data-bi-flip|data-bi-rasio|data-hc-format|data-ic-mode|data-gg-mode|data-gg-format|data-eg-efek|data-eg-param|data-eg-preset|data-eg-format|data-ai-mode|data-ai-bentuk|data-gs-mode|data-gs-latar|data-fpf-bentuk|data-fpf-preset|data-fpf-bingkai|data-fpf-posisi|data-fpf-latar|data-fpf-format|data-ivd-latar|data-ph-pola|data-file-tool|data-bk-mode|data-bk-kertas|data-bk-orientasi|data-cp-preset|data-cp-scope|data-cp-handle|data-op-bahasa|data-op-hasil|data-rd-dpi|data-rd-handle|data-wk-mode|data-kertas|data-orientasi|data-margin|data-rentang|data-gabung|data-op|data-set|data-dk-mode|data-dk-panel|data-dk-margin|data-label|for|aria-labelledby)="[^"]*"/g, '')
    // Nama atribut data-* (data-bahan-empty, data-proyek-slot), nama class
    // (ep-autosave-baris, pra-nama), dan nilai identifier opsi
    // (value="padat"/"lubang"/"sejati"/"halaman"/"batang"/"garis") bukan teks render.
    // Nilai identifier preset/charset (value="kuat"/"cetak"/"terbaca") sama.
    // Nilai identifier studio C3 (data-si-rata="tengah", data-pe-alat="kuas"
    // dst) sama: kunci internal, label rendernya diterjemahkan terpisah.
    .replace(/\sdata-[a-z0-9-]+(?=[\s=>])/g, '')
    .replace(/\svalue="(?:sempit|lebar|transparan|putih|kustom|bebas|masuk|nama|ukuran|padat|lubang|sejati|rata|halaman|batang|garis|hanya-baca|kuat|cetak|terbaca|simbol|alfanumerik|huruf|ringkas|standar|artikel|panjang|klasik|acak|senja|samudra|permen|hutan|biru-kuning|monokrom|bening|buram|gelap|terang|biru|gradien|foto|animatif|segitiga|trapesium|heksagon|panah|bintang|gelombang|telur|daun|bulat|material-rendah|material-sedang|material-tinggi|lembut|asli|warung-senja|kontras|keterangan|isi|subjudul|judul|besar|aman|lanjutan|berisiko)"/g, '');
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
