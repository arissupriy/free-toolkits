# Gelombang G-poles chunk 2: proyek tersimpan eksplisit + offline per tool

Tanggal: 19 Desember 2026 malam WIB. Sumber ide: riset Jellykit §10.2.2
(proyek tersimpan) + §10.2.3 (offline per tool + prompt install), gerbang
ukuran dari `docs/probe-gelombang-g-20261219.md` bagian A1. Ide saja;
implementasi sendiri.

## 1. Proyek tersimpan eksplisit

- Hanya atas tindakan eksplisit pengguna: tombol "Simpan proyek" dengan
  nama dari pengguna. **Bukan** keep-copies berkas terakhir (keputusan
  bisnis §10.3, tidak disentuh) dan bukan autosave baru.
- Satu basis data IndexedDB `free-toolkits-proyek`, satu store, kunci
  per proyek {id, slug, nama, dibuat, diubah, ukuran, data}. Payload
  per studio adalah keadaan editornya sendiri (termasuk salinan gambar/
  PDF sumber yang memang sedang diedit), structured-cloneable.
- Panel bersama (`src/lib/proyek-panel.ts`) dipasang tiap studio dengan
  adapter {ambil, terapkan}: simpan bernama, daftar (nama, tanggal,
  ukuran), buka, duplikat, hapus (konfirmasi sebaris), total ukuran.
  Target sentuh ≥44px, status aria-live, kontras gelap dari variabel
  tema yang sama dengan studio lain.
- Cakupan studio (semua yang disebut tugas layak, tidak ada yang
  dilewati): photo-editor (foto dasar + layer gambar sebagai Blob PNG +
  KeadaanEditor), csv-studio (tabel + nama sumber + sortir + tipe
  grafik), pdf-reader-annotator (bytes PDF + anotasi + halaman),
  edit-pdf (bentuk draft autosave yang sama, bernama), social-image-maker
  (desain + foto/logo Blob), screenshot-studio (screenshot Blob +
  anotasi + pengaturan), markdown-suite (teks A/B + mode + level TOC).
  Text Studio tidak disebut terpisah karena markdown-suite adalah
  studio teksnya; menambah panel ke tool teks satu-kali-pakai lain
  adalah inflasi varian.
- Terdaftar di Pusat Privasi: daftar proyek per tool + ukuran + hapus
  per proyek; "Hapus semua data lokal" ikut menghapusnya dan teks
  konfirmasi menyatakannya. Halaman Privasi diperbarui jujur.
- "Hapus riwayat" beranda: konfirmasi sebaris menyatakan cakupannya
  (riwayat + sematan + draft autosave) dan bahwa proyek tersimpan
  eksplisit serta salinan offline **tidak** ikut terhapus — menghapus
  karya yang sengaja disimpan lewat tombol riwayat adalah jebakan;
  penghapusannya lewat panel proyek / Pusat Privasi.

## 2. Offline per tool + prompt install

- Manifest offline dibangkitkan saat build sesudah `astro build` +
  prune CSS (`scripts/generate-offline-manifest.mjs`): untuk tiap
  halaman tool, closure nyata HTML + chunk `/_astro/*` transitif
  (referensi nama berkas di dalam chunk), font yang dirujuk CSS,
  modul wasm yang namanya muncul di chunk (dari
  `src/generated/wasm-manifest.json` + literal `/wasm/*.wasm` +
  `wasm_exec_*.js`), dan direktori vendor (`/tesseract/`, `/ort/`,
  `/models/`, `/pdfjs/`, `/heic/`, `/wawoff2/`, `/libarchive/`,
  `/sqlite/`) bila dirujuk chunk. Berkas per tool
  `dist/offline/<slug>.json` berisi daftar berkas + ukuran mentah +
  penanda berat + versi (hash daftar). Ini daftar dari manifest build,
  bukan pemindaian probe; pemindaian string tetap batas atas aman
  (referensi mati ikut terhitung, dinyatakan di UI sebagai "±").
- UI per tool (ToolLayout, di bawah lencana privasi): indikator
  online/offline hidup, tombol "Simpan untuk offline" menampilkan
  ukuran total dan ukuran yang belum tersimpan, konfirmasi sebaris
  wajib bila ada berkas berat (wasm/vendor > 512 KB mentah) dengan
  rinciannya, progres per berkas, "Hapus salinan offline", dan
  "Perbarui salinan offline" bila versi manifest berubah sesudah
  deploy (tidak pernah memperbarui diam-diam). Tidak ada precache
  berat diam-diam: SW install tetap hanya `/`.
- Cache khusus `free-toolkits-offline-v1` terpisah dari cache runtime
  berversi, agar bump versi runtime tidak menghapus salinan eksplisit
  pengguna. Fetch: navigasi network-first dengan fallback cache
  offline lalu cache halaman; aset ber-hash/wasm/vendor cache-first
  dari cache offline bila ada. Registri salinan di localStorage
  `free.offline` {slug: {versi, berkas, ukuran, disimpanPada}};
  penghapusan hanya menghapus berkas yang tidak dipakai tool offline
  lain. Kegagalan di tengah penyimpanan mengembalikan berkas yang baru
  ditambah (rollback) dan melaporkan jujur.
- Prompt install: `beforeinstallprompt` ditangkap di PwaHead,
  tombol "Pasang aplikasi" muncul hanya bila browser menawarkannya;
  iOS Safari (tanpa event itu) mendapat instruksi jujur
  Bagikan → "Tambahkan ke Layar Utama"; sudah terpasang (standalone)
  dinyatakan. Status yang sama tampil di Pusat Privasi beserta daftar
  tool tersimpan offline + hapus per tool.
- Beranda/katalog tetap nol wasm; manifest per tool hanya diambil
  halaman tool-nya sendiri (±beberapa KB JSON), bukan beranda.

## 3. Verifikasi

Tes Node logika murni proyek + manifest offline, smoke Chromium
(CDP, pola wave-g-photo-smoke): simpan/buka/duplikat/hapus proyek di
studio contoh, simpan offline tool ringan + tool wasm (konfirmasi
berat), mode offline CDP membuka tool tersimpan, hapus salinan,
Pusat Privasi menampilkan keduanya. Screenshot desktop + mobile,
census overflow halaman terkait 0, build hijau, suite penuh hijau.
UNVERIFIED dicatat di laporan akhir (perangkat nyata, kuota/eviction
Safari, prompt install nyata).

## 4. Hasil terukur (19 Des 2026 malam)

- Manifest offline: 375 tool, median 2.761 KB mentah (termasuk shell
  bersama ±1,1 MB: CSS global, katalog.json, ikon, font, search wasm —
  biaya inkremental tool berikutnya jauh lebih kecil dan ditampilkan
  apa adanya), 207 tool berberkas berat >512 KB, konfirmasi wajib di
  atas total berat 1 MB. Modul wasm dipetakan dari chunk worker-nya:
  pemindaian nama berkas terbukti menyeret peta manifest semua modul
  (84 MB wasm asing ke tool gambar) dan ditolak.
- Smoke CDP `tests/wave-g-chunk2-smoke.mjs`: simpan/buka proyek 7
  studio, duplikat+hapus, offline ringan tersimpan, konfirmasi berat
  merge-pdf (±23,41 MB) dibatalkan tanpa menyimpan, mode offline CDP
  membuka tool tersimpan, Pusat Privasi mendaftar+menghapus, Hapus
  riwayat tidak menghapus proyek. Console error 0, overflow mobile 0.
- Suite penuh 2.823/2.823, build penuh hijau, census sampel 24
  halaman @390px 0 meluber, screenshot desktop+mobile ditinjau di
  `~/workspace/design-screenshots/wave-g-chunk2/`.
