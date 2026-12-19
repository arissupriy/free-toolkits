# Gelombang G-poles chunk 3: mekanisme situs

Tanggal: 19 Desember 2026 malam WIB. Sumber ide: riset Jellykit §10.2.4–10.2.8
(mega-indeks /tools/, /licenses.txt agregat, anti-klon domain resmi, sort +
label tipe input kategori, benchmark bertanggal ber-perangkat). Ide saja;
implementasi sendiri, tidak ada kode/teks/aset disalin.

## 1. Mega-indeks /tools/

- Belum ada halaman indeks HTML (src/pages/tools/ hanya [slug].astro);
  katalog.json + kategori + pencarian sudah ada. Halaman baru
  src/pages/tools/index.astro dibangkitkan dari registry yang sama:
  semua tool tergrup per kategori, deskripsi per tool, tautan masuk
  (internal linking + SEO/crawler), angka dinamis dari registry.
- Pencarian/filter di halaman dengan JS kecil sebaris (sembunyikan baris
  tak cocok + seksi kosong), tanpa JS halaman tetap utuh terbaca.
  Chip lompat kategori (jangkar), target sentuh ≥44px, ramping —
  bukan FAQ boilerplate ribuan baris.
- Masuk sitemap (prioritas 0.9, lastmod dari commit terakhir registry/
  templat) + llms.txt Optional + tautan footer "Semua tool".
  Aritmetika sitemap menjadi 1 beranda + 1 indeks + kategori + tool +
  6 informasi; tes diturunkan dinamis, bukan angka tanam.

## 2. /licenses.txt agregat

- Dibangkitkan saat build (scripts/generate-licenses.mjs) dari metadata
  nyata: dependensi runtime package.json dibaca dari
  node_modules/<paket>/package.json (versi terpasang + field license),
  modul Go dari wasm/go.mod (lisensi dari berkas LICENSE di module cache
  bila ada; bila tidak terbaca ditulis jujur "tidak terbaca lokal"),
  aset vendor/model dari public/licenses/*.txt yang sudah ada.
- Ditautkan dari footer + Tentang. Berkas hasil ikut ter-commit di
  public/ seperti sitemap/llms (pola yang sama).

## 3. Anti-klon domain resmi

- Catatan "situs resmi hanya arc.ai.id" + cara verifikasi (periksa alamat
  di bilah browser, canonical, tautan dari GitHub/LinkedIn pembuat) di
  Tentang (seksi sendiri), Privasi (singkat), dan footer (satu baris).
  Domain diturunkan dari SITE di lib/site.ts, bukan tanam ulang.

## 4. Sort + label tipe input di kategori

- Metadata baru `input` di registry (enum: file/teks/formulir/kamera/
  perangkat/simulasi) — tipe masukan utama tool, diklasifikasikan per
  tool dari komponen/konfigurasinya dan diverifikasi daftar penuh.
  Skema content.config mewajibkannya agar tool baru tidak lupa.
- Chip label tipe input di kartu kategori (dan mega-indeks).
- Sortir di halaman kategori: A–Z (bawaan), Z–A, Terbaru, Terlama.
  Tanggal "ditambahkan" = commit git pertama berkas JSON registry,
  dibangkitkan ke src/generated/tool-dates.json saat build
  (scripts/generate-tool-dates.mjs) — jujur, bukan tanggal tanam.
  Penyortiran client-side kecil; tanpa JS urutan A–Z tetap tampil.

## 5. Benchmark bertanggal ber-perangkat

- Halaman /benchmark/ (masuk sitemap + footer): hasil ukur operasi nyata
  (hash SHA-256, kompres gambar canvas, gabung PDF, format JSON besar,
  enkripsi AES-GCM) yang dijalankan di VM ini dengan Chromium headless,
  dilabeli tanggal + perangkat/browser persis apa adanya, metodologi
  tertulis, tanpa klaim kompetitor.
- Skrip reproduksibel scripts/benchmark.mjs menulis
  src/data/benchmark.json; halaman merender data itu. Angka adalah
  potret satu perangkat pada satu tanggal — dinyatakan begitu.

## Hasil terukur (19 Desember 2026 malam WIB)

- Mega-indeks /tools/: 375 tool, 18 kategori, saring terbukti headless
  ("zakat" -> 1 dari 375). Sitemap 402 = 1 beranda + 1 mega-indeks +
  18 kategori + 375 tool + 7 informasi; build 403 halaman (+404).
  Helper aritmetika tes diperbarui dinamis (HALAMAN_INFORMASI 7 +
  MEGA_INDEKS 1) sesudah suite pertama menangkap 49 kegagalan rumus lama.
- licenses.txt: 58 paket npm + 44 modul Go + 21 vendor, nol tak terbaca.
- Metadata input: file 114, teks 94, formulir 94, simulasi 59,
  perangkat 11, kamera 3. Sortir Terbaru terbukti (Foto Profil Studio,
  2026-12-19, teratas di Gambar & Grafik).
- Benchmark VM ini (Chromium headless 159, AMD EPYC 4 vCPU): SHA-256
  10MB 17,9ms; AES-GCM 5MB 12,2ms; JPEG 4000x3000 92,2ms; JSON 3,7MB
  41,3ms; gabung PDF 100 halaman 50,4ms (median).
- Suite penuh 2828 tes: 2827 lolos + 1 flake waktu reachability
  (31ms vs batas 30ms di bawah beban; lolos saat diulang sendiri).
- Sensus overflow @390px halaman relevan (indeks, 18 kategori,
  benchmark, tentang, privasi): 0 overflow. Screenshot desktop +
  mobile + gelap ditinjau; dua poles dari review (line-clamp deskripsi
  indeks, tabel benchmark min-width agar scroll bukan remuk).
- UNVERIFIED: perangkat nyata/Safari/Firefox; angka benchmark perangkat
  konsumen (tidak diklaim); lisensi Go bila module cache absen di mesin
  build lain (ditulis jujur "tidak terbaca lokal").
