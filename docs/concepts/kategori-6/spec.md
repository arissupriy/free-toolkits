# free-toolkits — Spesifikasi Produksi Kategori 6: Arsip, File, Biner & CSV (12 Tools)

Dokumen ini merupakan spesifikasi teknis **tanpa asumsi** berbasis riset teknis terbaru per **Desember 2026**, ditambah **verifikasi empiris** atas setiap klaim yang memikul beban (versi pustaka dari registry, fakta stdlib Go dari `go doc` dan sumber terpasang, enum spesifikasi WHATWG dan data BCD yang dibaca langsung, serta **probe build Go→Wasm yang dieksekusi di Node**) yang dilakukan **7 Desember 2026**. Dokumen ini disusun sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 12 alat Kategori 6 (#86–#97) secara presisi, ringan, dan bebas halusinasi API lawas.

Dokumen ini **ditulis oleh Muse** (bukan hasil *filing* unggahan pemilik): laporan riset awal (`research_notes/kategori-6-arsip-file-biner-csv-20261207-1214/report.md`) dipakai sebagai **daftar petunjuk (*leads*)** yang harus dibuktikan, bukan sebagai fakta. Verifikasi ini **mengoreksi** beberapa kesimpulan riset (lihat §6.A): versi terbaru fflate kini **0.8.4** (rilis hari verifikasi, menambah penulisan ZIP64 streaming), `andybalholm/brotli` terbaru **v1.3.0** (bukan 1.2.7 — itu lantai keamanan), `klauspost/compress` terbaru **v1.20.5** (bukan 1.20.1, dan versi modul ≠ versi format zstd), `html5-qrcode` mendapat rilis pemeliharaan **2.3.9** (6 Des 2026) setelah riset menyimpulkan 2.3.8 sebagai terakhir, ukuran Wasm `zxing-wasm` *reader* terukur lebih kecil dari klaim riset, dan hitungan tipe `DetectContentType` kini persis (**31 tipe spesifik** dari sumber terpasang). Sebaliknya, UNVERIFIED #1 riset — ukuran modul Go gabungan — **terselesaikan oleh probe p-k6**: modul fallback #87 terukur **8.419.068 B mentah / 1.915.431 B Brotli q11**, dan handler zstd-nya **terbukti berjalan** di `GOOS=js GOARCH=wasm`.

---

## 1. Overview, Prinsip & Stack Terverifikasi

### A. Posisi kategori

Kategori 6 adalah **Arsip, File, Biner & CSV** (#86–#97, 12 tools): membuat & membongkar arsip (ZIP, TAR), mengompresi stream (gzip/Brotli/Zstd), memeriksa file biner (hex viewer, detektor magic bytes), memecah & menggabungkan file, bekerja dengan CSV besar, mengonversi file ke Base64/Data URI, dan membuat serta memindai QR/barcode.

Slug kategori (mengikuti `categorySlug()` seperti kategori lain): `arsip-file-biner-csv`. Judul tampilan: "Arsip, File, Biner & CSV".

Perbedaan mendasar dengan kategori sebelumnya: input kategori ini adalah **file** — berpotensi berukuran gigabyte, berpotensi **bermusuhan** (zip bomb, nama path traversal, formula CSV), dan hampir selalu lebih besar dari memori yang aman ditampung sebagai satu `ArrayBuffer`. Garis pemisah arsitekturnya bukan ukuran Wasm, melainkan **streaming dan anggaran byte**: setiap tool dirancang mengalirkan data per chunk, menghitung byte aktual yang diproduksi, dan dapat dibatalkan di tengah jalan. Bukti verifikasi juga membalik intuisi awal platform ini: untuk pekerjaan file, **API platform dan pustaka JS kecil mengalahkan Wasm hampir di semua tool** (§3).

### B. Prinsip non-negosiable

1. **100% client-side, zero-upload, zero backend.** File pengguna tidak pernah meninggalkan perangkat. Tidak ada nama file, isi file, atau hasil pindai yang dikirim ke mana pun.
2. **File pengguna TIDAK PERNAH disimpan dan TIDAK PERNAH di-log.** Tidak ada `localStorage`/`IndexedDB` yang membawa isi atau nama file (OPFS pada #90 adalah *staging* hasil yang dibuat pengguna secara eksplisit dan dapat dihapus dari UI — bukan penyimpanan diam-diam). Tidak ada telemetri.
3. **Streaming/chunked di mana pun stream tersedia.** Dilarang memuat seluruh file sebagai satu `ArrayBuffer` bila ada jalur `Blob.slice` / `Blob.stream()` / worker chunk. Batas memori desain: anggap ~1–2 GiB langit-langit absolut desktop dan ratusan MB zona aman seluler (riset §17; angka resmi per browser sebagian UNVERIFIED, §6.B) — tidak ada tool yang boleh *mensyaratkan* seluruh file di RAM.
4. **Anggaran byte aktual, bukan header.** Semua batas dekompresi/ekstraksi dihitung dari byte yang **benar-benar diproduksi saat streaming**. Field ukuran di header arsip adalah data yang dikendalikan penyerang dan tidak pernah dipercaya (§5.5).
5. **Setiap tool adalah *workspace* utuh, bukan sekadar form upload.** Sesuai standar pemilik: antrean file (file queue) dengan status per file, bilah progres, **tombol batal** untuk setiap operasi panjang, daftar isi arsip sebelum ekstraksi, dan panel hasil — bukan satu tombol "pilih file" dan selesai.
6. **Nama file adalah data tak tepercaya.** Semua nama file/entri/kolom dirender sebagai teks (`textContent`), tidak pernah `innerHTML`; nama unduhan selalu disanitasi (§5.6).
7. **Hasil pindai QR tidak pernah ditindaklanjuti otomatis.** Tidak ada auto-navigasi ke URL hasil pindai, tidak ada auto-sambung Wi-Fi — selalu tampilkan dulu, tindakan hanya lewat klik eksplisit (§5.9).

### C. Stack & versi terverifikasi (Desember 2026)

Seluruh runtime dan pustaka di bawah ini telah diverifikasi terhadap rilis stabil terbaru pada 7 Desember 2026. **Hanya versi yang tercantum di sini yang boleh dipakai** (pin eksak di `go.mod` / `package.json`).

| Komponen | Paket / Runtime | Versi Terverifikasi | Metode verifikasi | Peran Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Go** | Go toolchain | **`1.27.4`** | `go version` | Toolchain modul fallback #87 |
| **TinyGo** | TinyGo | **`0.45.0`** (LLVM 22.1.4, memakai Go 1.27.4) | `tinygo version` | **Tidak dipakai kategori ini** (§3) |
| **ZIP (JS)** | `fflate` | **`0.8.4`** (rilis **7 Des 2026**; 0.8.3 = 16 Mei 2026) | `npm view` (registry time) + baca `CHANGELOG.md` & `lib/index.d.ts` dari paket terpasang | #86 (ZIP buat/bongkar), lapisan .gz #88 |
| **CSV (JS)** | `papaparse` | **`5.7.1`** (11 Nov 2026) | `npm view` + baca sumber & `CHANGELOG.md` paket terpasang | #91, #92, #93 |
| **Kompresi platform** | Compression Streams API | Enum WHATWG tepat 4: **`brotli`, `deflate`, `deflate-raw`, `gzip`** | Teks spesifikasi WHATWG Compression dibaca langsung | Jalur utama #87 |
| **Brotli (Go)** | `github.com/andybalholm/brotli` | **`v1.3.0`** (terbaru; lantai keamanan v1.2.7 per GO-2026-6888) | `go list -m -versions` | Fallback #87 |
| **Zstd (Go)** | `github.com/klauspost/compress` | **`v1.20.5`** (terbaru) | `go list -m -versions` + README paket zstd + probe p-k6 | Fallback #87 (satu-satunya jalur zstd) |
| **Scanner fallback** | `zxing-wasm` | **`3.1.8`** (24 Nov 2026); subpath `reader` | `npm view` + ukur berkas paket terpasang | Fallback #97 (lazy) |
| **Scanner platform** | BarcodeDetector (Shape Detection) | Eksperimental; enum `BarcodeFormat` = 13 format + `unknown` | Teks spek WICG + data BCD mentah (mdn/browser-compat-data) | Jalur cepat #97 |
| **QR generator** | `qrcode-generator` | **`2.0.4`** (7 Agu 2025) — **sudah dependensi situs** | `npm view` + `package.json` repo + kapasitas dibuktikan empiris (§6.A) | #96 (dan #68 yang sudah live) |

**Terverifikasi tapi TIDAK dipakai di v1** (dicatat agar tidak diimpor tanpa alasan):

| Pustaka | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| `jszip` | **3.10.2** (8 Sep 2026 — rilis pertama setelah 3.10.1, 2 Agu 2022; jeda 4 tahun terkonfirmasi dari registry) | Model memori utuh, tanpa streaming tulis sejati; fflate mengalahkannya di semua metrik yang relevan. Pemeliharaan rapuh (satu rilis setelah 4 tahun diam). |
| `@zxing/library` + `@zxing/browser` | **0.23.0** (29 Apr 2026) / **0.2.1** (6 Jul 2026) | README resminya sendiri menyatakan *"Project in Maintenance Mode Only … no active development"* (dibaca langsung). Port TS murni lebih lambat dari `zxing-wasm`. |
| `html5-qrcode` | **2.3.9** (6 Des 2026 — **koreksi riset**: bukan 2.3.8/Apr 2023; ada rilis pemeliharaan baru) | Tetap mode pemeliharaan sejak 2023; UI kamera siap pakai tidak menjustifikasi fondasi baru. |
| `file-type` | **22.3.0** (29 Okt 2026; unpacked 137.028 B) | Berorientasi Node/ESM dan cakupannya (>100 tipe, angka persis tidak dinyatakan resmi — UNVERIFIED) berlebihan untuk #94; tabel kurasi sendiri lebih kecil dan transparan (§2 #94). |
| `@zip.js/zip.js` | **2.25.1** (registry diperbarui 29 Nov 2026) | Satu-satunya kandidat ZIP JS berenkripsi AES yang terverifikasi *ada*; ditunda bersama keputusan enkripsi (§7.3). |
| Fork ZIP AES Go (`alexmullins/zip`, `yeka/zip`, `creatorKoo/zipcrypt`) | — | Alpha/tidak terawat menurut riset; tidak ada yang lolos audit untuk dijadikan fondasi fitur keamanan. |
| `tar-stream` | **3.3.0** (23 Nov 2026) | Berorientasi stream Node; format TAR cukup kecil untuk diimplementasikan streaming sendiri (§2 #88) tanpa adaptasi stream lintas runtime. |

### D. Konteks platform Desember 2026 (dasar rekomendasi)

1. **Compression Streams: enum normatif WHATWG hanya empat format** — `brotli`, `deflate`, `deflate-raw`, `gzip` (teks spesifikasi dibaca langsung saat verifikasi). **`"zstd"` tidak ada di enum**; halaman konstruktor MDN *menyebutkan* `"zstd"` (dikonfirmasi langsung saat verifikasi — MDN dan spek yang dirujuknya sendiri konflik). Resolusi spek ini: **enum WHATWG adalah norma**; entri MDN diperlakukan sebagai dokumentasi yang mendahului/keliru; tidak ada browser stabil yang terkonfirmasi mengirimkannya. Nama formatnya `"brotli"`, **bukan `"br"`** — dan ketersediaan `"brotli"` sendiri tidak merata antar browser, jadi **semua format wajib feature-detect** dengan `try { new CompressionStream(fmt) } catch {}`.
2. **BarcodeDetector adalah jalur cepat terbatas, bukan fondasi** (data BCD mentah mdn/browser-compat-data, diambil 7 Des 2026): Chrome desktop 88+ **parsial — hanya ChromeOS & macOS** (bukan Windows/Linux), Chrome Android 83+, Edge 83+ parsial (macOS saja), **Firefox: tidak ada**, **Safari 17: di belakang flag** (tidak aktif default), status API **eksperimental**. Fallback `zxing-wasm` karena itu **wajib**, bukan opsi (§5.8).
3. **`archive/zip` Go tidak punya enkripsi — titik.** Grep `encrypt` pada sumber non-tes `archive/zip` Go 1.27.4 terpasang: **nol hasil**. Yang terpasang hanya Store (0) dan Deflate (8) bawaan, plus `RegisterCompressor/RegisterDecompressor` untuk metode kustom. Paket ini juga secara eksplisit **tidak mendukung disk spanning**; ZIP64 otomatis (field 32-bit menjadi `0xffffffff`, ambang ≥4 GiB−1 atau ≥65.535 entri); `FileHeader.NonUTF8` didokumentasikan verbatim: encoding non-UTF-8 lain yang diizinkan spek hanyalah **CP-437**, dan Go **tidak mentranskode** Shift-JIS/CP1251 — byte mentah diteruskan.
4. **fflate 0.8.4 mengubah peta ZIP64.** Changelog resmi 0.8.4 (dibaca dari paket terpasang): *"Add Zip64 write support to streaming/non-streaming APIs"* — sebelum versi ini, penulisan ZIP64 streaming tidak tersedia. Changelog yang sama memperingatkan secara eksplisit: satu stream DEFLATE masih bisa mengembang hingga **1032×**, dan menyarankan membatasi buffer `out` atau memasang filter pada `unzip` — konfirmasi sumber primer untuk aturan anggaran byte §1.B.4. fflate **tidak punya enkripsi** (grep `password|encrypt` pada `index.d.ts`: nol hasil).
5. **Papa Parse 5.7.1 membawa mitigasi formula bawaan.** Changelog paket terpasang: 5.7.1 memperbaiki *quadratic delimiter/newline search* pada input quoted (DoS) dan menerapkan `escapeFormulae` pada serialisasi array/objek. API terverifikasi dari sumber: mode `worker: true` (worker Blob dari factory yang di-stringify), `LocalChunkSize` default 10 MB, `dynamicTyping` (termasuk fungsi per-field), dan auto-deteksi delimiter (`guessDelimiter` internal; `delimiter: ""` mengaktifkannya).
6. **CSP situs menampung kategori ini tanpa perubahan.** `public/_headers` terverifikasi: `script-src` memuat `'wasm-unsafe-eval'` (instansiasi `zxing-wasm` dan modul Go sah), `worker-src 'self' blob:` (worker async fflate dan worker Blob Papa Parse sah), `connect-src 'self' blob: data:` — konsekuensinya **`zxing-wasm` wajib self-host** (tidak boleh CDN), dan `/wasm/*` sudah ber-`Cache-Control: immutable` + `Content-Type: application/wasm`. Tidak ada pengecualian per halaman seperti #171 yang dibutuhkan kategori ini.

---

## 2. Matriks Spesifikasi Detail 12 Tools (#86–#97)

Slug di bawah mengikuti konvensi registry (`kebab-case`, bahasa Inggris singkat, konsisten dengan `file-checksum-verifier`, `site-reachability-checker`). Slug final diputuskan pada tahap adaptasi. Pola penanganan file besar yang sama berlaku untuk semua tool kecuali disebut lain: pemrosesan **streaming/per chunk di Web Worker**, progres per file + tombol **Batal**, dan tidak ada file yang dimuat utuh ke memori bila jalur stream tersedia (§1.B.3).

### #86 — ZIP Creator & Extractor (`zip-creator-extractor`)

- **Tujuan.** Membuat arsip ZIP dari banyak file dan membongkar arsip ZIP yang ada — dengan daftar isi terlebih dahulu, bukan ekstraksi buta.
- **Standar & metode.** ZIP (APPNOTE PKWARE) via **fflate 0.8.4**: pembuatan streaming (`Zip` + `ZipDeflate`/`AsyncZipDeflate`, level DEFLATE dapat dipilih, atau Store untuk file yang sudah terkompresi), pembongkaran streaming (`Unzip` dengan filter per entri). ZIP64 baca & tulis didukung 0.8.4 (§1.D.4). Nama entri non-UTF-8: baca flag EFS; bila tidak ter-set, tawarkan pilihan encoding nama (`windows-1252`, `shift-jis`, `ibm437` via `TextDecoder`) — jangan menebak diam-diam.
- **Batas keamanan (mengikat, dihitung dari byte aktual streaming — §1.B.4):** maks **5.000 entri** per arsip; maks **1 GiB terdekompresi per entri**; maks **2 GiB total terdekompresi** per operasi bongkar; rasio agregat >100:1 memunculkan peringatan keras (bukan pemblokiran — arsip sah bisa sangat kompresibel) tetapi anggaran byte tetap menghentikan proses. Entri yang namanya absolut, mengandung `..`, backslash traversal, atau karakter kontrol **ditolak dari ekstraksi** dan ditandai di daftar isi; nama unduhan selalu basename tersanitasi. Arsip di dalam arsip **tidak** dibuka otomatis (kedalaman rekursi 0; pengguna membuka hasil unduhan sebagai arsip baru secara eksplisit bila mau).
- **Engine: plain JS (fflate) — BERUBAH dari tebakan master plan "Go".** Justifikasi: fflate streaming + ZIP64 dalam ±20 KB Brotli (ESM penuh terukur 96.369 B mentah / 20,7 KB Brotli; impor per-fitur lebih kecil), sedangkan modul Go `archive/zip` berukuran MB-an **dan** tidak membawa satu pun fitur tambahan — enkripsi pun tidak ada di keduanya (§1.D.3).
- **Pustaka (pin).** `fflate` **0.8.4** (impor per-fitur, lazy di halaman tool).
- **UI/UX (workspace).** Dua mode tab: **Buat** — antrean file (drag-drop + pemilih, ukuran per file, hapus per item), pemilih level kompresi, nama arsip, tombol Buat dengan progres agregat + batal, unduh hasil. **Bongkar** — jatuhkan arsip → **daftar isi dulu** (nama, ukuran terkompresi/terdekompresi, rasio, penanda entri mencurigakan), centang per entri / semua, tombol Ekstrak yang men-streaming unduhan per entri (atau satu ZIP hasil untuk banyak entri), ringkasan byte aktual vs anggaran. Contoh sekali klik: buat ZIP dari 3 file contoh yang dihasilkan browser.
- **Di luar cakupan v1 (eksplisit).** Enkripsi: **tidak ada pembuatan ZIP berpassword dan tidak ada pembukaan entri terenkripsi** — entri terenkripsi terdeteksi dari flag-nya dan dilaporkan sebagai "tidak didukung di v1", bukan gagal diam-diam (keputusan pemilik §7.3). Multi-disk/spanning: tidak didukung. Format selain ZIP (7z/RAR): bukan wilayah tool ini.

### #87 — Kompresor & Dekompresor GZIP / Brotli / Zstd (`gzip-brotli-zstd-compressor`)

- **Tujuan.** Mengompresi satu file ke `.gz` / `.br` / `.zst` (dan `.deflate`/`.zlib` sebagai format lanjutan), dan mendekompresi file `.gz`/`.br`/`.zst` kembali — untuk format stream tunggal, bukan arsip multi-file (itu #86/#88).
- **Standar & metode.** Perutean tiga tingkat per format (urutan mengikat): **(1) Compression Streams platform** bila feature-detect lolos (`gzip`, `deflate`, `deflate-raw`, dan `brotli` bila browser mendukungnya — §1.D.1); **(2) modul Go Wasm `comp-core`** untuk `brotli` (bila platform tidak punya) dan **selalu untuk `zstd`** (platform tidak punya zstd sama sekali); **(3) gzip/deflate via `comp-core`** bila platform sama sekali tidak punya Compression Streams. Semua jalur mengalir sebagai stream (`Blob.stream().pipeThrough(...)` atau chunked lewat Worker untuk Wasm) — tidak ada jalur yang memuat file utuh. Level kompresi dapat dipilih per format (gzip −1..9 ala flate, brotli 0..11, zstd memakai preset level klauspost) dengan default masuk akal dan label waktu relatif.
- **Batas keamanan.** Dekompresi memakai anggaran byte aktual yang sama dengan #86 (maks **2 GiB output** per operasi, dihitung saat streaming, dapat dibatalkan) — file `.gz` 42 KB yang mengembang ke PB harus berhenti di anggaran, bukan di OOM. Rasio >100:1 memunculkan peringatan selama proses berjalan.
- **Engine: HYBRID — API platform dulu + Go standar Wasm fallback (`comp-core`) — BERUBAH dari tebakan master plan "Go" penuh.** Justifikasi terukur: probe p-k6 membuktikan modul fallback-nya (gzip stdlib + brotli v1.3.0 + zstd klauspost v1.20.5) berukuran **8.419.068 B mentah / 1.915.431 B Brotli** dan **semua handler-nya berjalan** termasuk zstd murni-Go di Wasm, dengan interop dua arah terhadap implementasi referensi (§3.A, §6.A). gzip/deflate tidak perlu membayar 8,4 MB itu bila browser sudah menyediakannya gratis.
- **Pustaka (pin).** Go: `github.com/andybalholm/brotli` **v1.3.0**, `github.com/klauspost/compress` **v1.20.5** (paket `zstd` mengimplementasikan format Zstandard RFC 8878 — versi modul klauspost **bukan** nomor versi format zstd, §5.3). Platform: Compression Streams.
- **UI/UX (workspace).** Satu file masuk → kartu format tujuan (gzip/Brotli/Zstd + format lanjutan) yang masing-masing menampilkan **jalur yang akan dipakai** ("Browser kamu mendukung Brotli langsung" / "Memakai modul lokal untuk Zstd") — kejujuran engine di UI, bukan disembunyikan. Mode Kompresi/Dekompresi sebagai tab; statistik rasio dan byte; progres + batal; unduh hasil dengan ekstensi yang benar. Dekompresi menebak format dari ekstensi **dan** magic bytes (gzip `1F 8B`, zstd `28 B5 2F FD`, brotli tanpa magic — dari ekstensi/ pilihan manual), ketidakcocokan ditandai.
- **Di luar cakupan v1.** Kompresi multi-file/tar-*.gz adalah #88. Brotli/Zstd untuk *stream HTTP* bukan urusan tool ini. Tidak ada mode "kompresi folder".

### #88 — TAR / TAR.GZ Creator & Extractor (`tar-extractor-creator`)

- **Tujuan.** Membuat dan membongkar arsip TAR (`.tar`, `.tar.gz`, `.tgz`) — format arsip dunia Unix/POSIX yang tidak ditangani #86.
- **Standar & metode.** Parser & penulis TAR **streaming implementasi sendiri** mengikuti tabel format terverifikasi dari dokumentasi `archive/tar` Go 1.27.4 terpasang (§6.A): header 512 byte; **USTAR** (nama ≤256 B, ukuran uint33 → maks **8 GiB−1 per entri**), **PAX** (ekstensi tanpa batas praktis — **format tulis default**), **GNU** (longname `L`/`K`, angka base-256) — ketiganya **dibaca** transparan; penulisan memilih format paling sederhana yang cukup (USTAR bila muat, PAX bila perlu), meniru perilaku Writer Go. Lapisan `.gz` memakai jalur #87 (Compression Streams / fflate `gzip`/`gunzip` streaming). Entri khusus: symlink/hardlink (`TypeLink`/`TypeSymlink`) **ditampilkan sebagai fakta di daftar isi dan TIDAK pernah diikuti/diwujudkan** saat ekstraksi; sparse file dimaterialisasi penuh saat dibaca — byte materialisasinya tunduk pada anggaran #86 yang sama (batas entri/total identik: 5.000 entri, 1 GiB/entri, 2 GiB total, sanitasi nama identik).
- **Engine: plain JS — BERUBAH dari tebakan master plan "Go".** Justifikasi: formatnya adalah header 512 byte yang spesifikasinya kini terverifikasi baris-per-baris; `archive/tar` Go benar tetapi tidak membawa keunggulan yang menjustifikasi modul Wasm terpisah, dan tidak ada pustaka TAR JS browser yang terverifikasi layak (`tar-stream` 3.3.0 berorientasi Node; `js-untar` berhenti di 2022).
- **Pustaka (pin).** Tidak ada untuk TAR (implementasi sendiri + tes vektor terhadap arsip yang dibuat `archive/tar` Go dan GNU tar). Lapisan gzip: jalur #87/fflate.
- **UI/UX (workspace).** Pola daftar-isi-dulu yang sama dengan #86 (konsistensi antar tool arsip adalah fitur): jatuhkan `.tar`/`.tar.gz` → daftar isi (nama, ukuran, tipe entri termasuk penanda symlink/hardlink/sparse, mode izin ditampilkan sebagai informasi) → ekstrak terpilih/semua dengan progres + batal. Mode Buat: antrean file → `.tar` atau `.tar.gz` dengan pilihan format tulis (Otomatis/PAX/USTAR).
- **Di luar cakupan v1.** `.tar.br`/`.tar.zst` (dapat dibuat manual lewat #87 dua langkah; tidak diotomatiskan di v1), ekstraksi menjaga izin/ownership Unix (browser tidak bisa — unduhan adalah file biasa, dan UI menyatakannya), arsip TAR terenkripsi (tidak ada format standarnya).

### #89 — Hex Viewer & Binary File Inspector (`hex-viewer`)

- **Tujuan.** Memeriksa isi file apa pun sebagai hex + ASCII, menavigasi offset besar, dan menginterpretasikan byte terpilih sebagai angka/teks — tool forensik baca-saja.
- **Standar & metode.** Pembacaan **per jendela** via `File.slice(start, end).arrayBuffer()` (Blob.slice malas — file tidak disalin utuh); tampilan 16 byte/baris (offset hex | hex | ASCII) dengan **chunking jendela 1–16 MiB dan navigasi offset** — bukan satu scrollbar raksasa (tinggi DOM maksimum Chromium ±33,5 juta px membuat scrollbar utuh mustahil untuk file besar; riset §7). **Data inspector** memakai `DataView`: Int8/Uint8/Int16/Uint16/Int32/Uint32/BigInt64/BigUint64/Float32/Float64 dengan pilihan endianness; **Float16 tidak punya getter `DataView` native** — didekode manual dari bit (sign/exponent/mantissa) dan dilabeli sebagai dekode manual; string ASCII/UTF-8/UTF-16LE/BE untuk seleksi. Pencarian pola hex (`DE AD BE EF`, wildcard `??`) dan teks (ASCII/UTF-16LE) berjalan per jendela di Worker dengan daftar lompat-ke-offset. Panel info file: nama, ukuran, dan **tautan ke #94** untuk identitas format (bukan duplikasi deteksi di sini) — hash file **tidak** dihitung di tool ini (wilayah #57, §4.A).
- **Engine: plain JS — BERUBAH dari tebakan master plan "TinyGo".** Justifikasi: seluruh pekerjaannya adalah DOM tervirtualisasi + `Blob.slice` + `DataView`; tidak ada pustaka hex-editor JS terawat yang layak diadopsi (riset §7) dan Wasm tidak menambahkan apa pun.
- **Pustaka (pin).** Tidak ada.
- **UI/UX (workspace).** Layout tiga kolom: daftar jendela/offset (atau slider offset), grid hex utama (mono, seleksi byte dengan mouse/keyboard, status bar offset desimal+hex), panel inspector kanan (interpretasi seleksi yang hidup). Input file hingga ukuran berapa pun yang dapat dibuka OS — yang dibaca hanya jendela aktif. Contoh sekali klik: file biner contoh yang dihasilkan browser (header PNG + data campuran) agar tool dapat dicoba tanpa file sendiri.
- **Di luar cakupan v1.** Mengedit hex (viewer murni di v1 — menulis balik byte adalah fitur terpisah yang berisiko), disassembly, deteksi format selain menautkan #94.

### #90 — File Splitter & Joiner (`file-splitter-joiner`)

- **Tujuan.** Memecah file besar menjadi part-part berukuran terpilih dan menggabungkannya kembali dengan verifikasi integritas — untuk melewati batas ukuran unggah/lampiran di tempat lain.
- **Standar & metode.** Split: part berukuran pilihan pengguna (preset 1,44 MB warisan floppy tidak perlu; preset praktis: 10/25/100/500 MB + kustom), penamaan gaya **`.001`, `.002`, …** (konvensi HJSplit/Unix) sebagai default dan gaya `.part1`, `.part2` sebagai pilihan — keduanya adalah **konvensi, bukan standar** (riset §8), dan join menerima keduanya. Setiap split menghasilkan **manifest JSON**: nama asli, ukuran total, ukuran & urutan part, **SHA-256 per part + SHA-256 keseluruhan** (dihitung streaming per chunk via WebCrypto di Worker — pola yang sama dengan #57 tetapi cakupannya multi-part, §4.A). Join: urutan part diverifikasi dari manifest (atau dari nama bila manifest tidak ada, dengan peringatan), hash per part diverifikasi **selama** penulisan; satu part gagal = operasi dibatalkan dan file hasil parsial dibuang. **Jalur keluaran berjenjang (mengikat):** (1) File System Access `showSaveFilePicker()` → `createWritable()` — part di-streaming ke disk, RAM datar (Chromium saja); (2) **OPFS** sebagai staging bila picker tidak tersedia (didukung semua browser modern), lalu unduh dari OPFS; (3) fallback Blob bertumpuk **hanya untuk total ≤100 MB** dengan peringatan batas memori — di atas itu UI menyatakan browser ini tidak dapat menggabungkan sebesar itu tanpa File System Access/OPFS. Split selalu dapat men-streaming unduhan per part tanpa memuat file utuh.
- **Engine: plain JS + API platform — BERUBAH dari tebakan master plan "TinyGo".** Justifikasi: kunci keberhasilannya adalah I/O streaming ke disk (Streams, WebCrypto, File System Access, OPFS), bukan komputasi; tidak ada satu baris pun yang membutuhkan Wasm.
- **Pustaka (pin).** Tidak ada — API platform saja.
- **UI/UX (workspace).** Tab **Pecah**: file masuk, pemilih ukuran part (dengan pratinjau jumlah part), daftar part hasil dengan status unduh per part + unduh manifest yang menonjol ("simpan manifest ini — tanpanya gabungan tetap bisa, tetapi tanpa verifikasi"). Tab **Gabung**: jatuhkan semua part (+ manifest bila ada) → tabel verifikasi (part ditemukan/hilang, ukuran cocok, hash cocok) → tombol Gabung dengan progres + batal → unduh/simpan hasil. Peringatan eksplisit bila part hilang atau berlebih.
- **Di luar cakupan v1.** Enkripsi part, paritas/reed-solomon untuk part hilang, format kontainer split proprietary (HJSplit `.001` *adalah* konvensi yang didukung karena isinya byte mentah berurutan — format berpemilik lain tidak).

### #91 — Large CSV Viewer, Search & Filter (`csv-viewer`)

- **Tujuan.** Membuka, melihat, mencari, dan memfilter file CSV besar (puluhan hingga ratusan MB) tanpa membekukan browser — dan tanpa mengubah datanya.
- **Standar & metode.** Parsing **Papa Parse 5.7.1** dalam mode `worker: true` + `chunk` streaming (RFC 4180; delimiter **auto-deteksi** dengan pilihan override manual; header on/off). Encoding: deteksi BOM (UTF-8 `EF BB BF`, UTF-16LE `FF FE`, UTF-16BE `FE FF`); tanpa BOM, coba `TextDecoder('utf-8', {fatal:true})` pada sampel → fallback `windows-1252`; pemilih encoding manual selalu tersedia (§5.11). Model data tinggal di Worker sebagai array-of-arrays; UI hanya menerima **jendela baris** (virtual scrolling — render viewport + overscan, bukan seluruh tabel) + hasil filter sebagai indeks. Pencarian teks & filter per kolom (mengandung/sama dengan/regex sederhana) dieksekusi di Worker. **Batas produk (keputusan desain, dilabeli sebagai batas tool — bukan klaim batas browser):** file hingga **200 MB** diparse streaming; bila model parse penuh akan melampaui anggaran memori Worker, tool beralih ke **mode pratinjau** (statistik + N baris pertama + filter hanya atas pratinjau, dengan label jujur bahwa ini pratinjau). Ekspor hasil filter: streaming tulis ke unduhan, dengan **sanitasi formula saat ekspor** (§5.10) dan pemilih delimiter ekspor (termasuk opsi baris `sep=;` untuk Excel locale Eropa).
- **Engine: plain JS (Papa Parse di Worker) — BERUBAH dari tebakan master plan "Go".** Justifikasi: `encoding/csv` Go tidak punya auto-deteksi delimiter, header-object, dynamic typing, maupun mode worker bawaan, dan membawanya lewat Wasm merugikan semua metrik (riset §11); Papa Parse minified hanya **19.012 B / 6,2 KB Brotli** (terukur dari paket terpasang).
- **Pustaka (pin).** `papaparse` **5.7.1**.
- **UI/UX (workspace).** Jatuhkan file → bilah status parse (baris terbaca, delimiter terdeteksi + override, encoding + override) → grid tervirtualisasi dengan header tetap, nomor baris, sortir per kolom (di Worker), bilah cari + panel filter per kolom, penghitung hasil filter, tombol Ekspor hasil (CSV dengan sanitasi + pilihan delimiter). Statistik kolom sederhana (jumlah kosong, nilai unik teratas untuk kolom terpilih) bila murah dari model yang sudah terparse. **Tool ini tidak mengedit sel** — pengeditan/transformasi adalah #92; penggabungan banyak file adalah #93; teks tempel kecil adalah #79 (§4.D).
- **Di luar cakupan v1.** Edit sel in-place, pivot/agregasi SQL, membuka `.xlsx` (format biner berbeda — bukan CSV), menyimpan sesi.

### #92 — CSV Column Extractor, Reorder & Deduplicator (`csv-column-extractor`)

- **Tujuan.** Transformasi struktural satu file CSV: memilih kolom, mengurutkan ulang kolom, dan menghapus baris duplikat berdasarkan kunci kolom — lalu mengunduh hasilnya.
- **Standar & metode.** Pipeline streaming Papa Parse di Worker (parse per chunk → transformasi → tulis per chunk ke keluaran streaming FSA/OPFS/Blob-bertahap seperti #90, agar hasil tidak dibatasi RAM). Pemilihan kolom dengan drag-urut + centang; header dinormalisasi hanya bila pengguna memilih (trim / case-insensitive) dan normalisasinya **dilaporkan**. Dedupe: kunci = gabungan kolom terpilih dengan keputusan eksplisit di UI (trim? abaikan kapital? sel kosong dianggap apa?) — implementasi memakai `Set` atas kunci tergabung dengan pemisah tak-ambigu (`\u0000`) di Worker; memori dedupe = ukuran set kunci unik, bukan ukuran file (riset §14). Laporan hasil wajib: baris masuk, baris keluar, duplikat terbuang, kolom dibuang. Ekspor dengan sanitasi formula (§5.10) + pilihan delimiter/`sep=`.
- **Engine: plain JS (Papa Parse streaming) — BERUBAH dari tebakan master plan "Go".** Justifikasi sama dengan #91.
- **Pustaka (pin).** `papaparse` **5.7.1**.
- **UI/UX (workspace).** File masuk → panel skema (daftar kolom terdeteksi dengan tipe tampilan & contoh nilai) → panel operasi (Pilih & urutkan kolom | Dedupe dengan pemilih kolom kunci + opsi normalisasi) → pratinjau hasil 100 baris pertama → tombol Proses & Unduh dengan progres + batal + laporan hasil. Contoh sekali klik: CSV contoh 1.000 baris dengan duplikat yang disengaja.
- **Di luar cakupan v1.** Filter baris berbasis nilai (itu #91 untuk melihat; transformasi filter-baris dapat menyusul), join/lookup antar file (itu melampaui #93), mengubah nilai sel (regex replace dsb.).

### #93 — CSV Merger (`csv-merger`)

- **Tujuan.** Menggabungkan banyak file CSV menjadi satu, dengan penanganan skema yang berbeda secara eksplisit — bukan penggabungan byte membabi buta.
- **Standar & metode.** Penggabungan **berdasarkan nama header, tidak pernah berdasarkan posisi** (kesalahan merger paling umum; riset §14). Dua mode skema yang dipilih pengguna dan dilaporkan: **Union** (semua kolom dari semua file; sel kosong untuk kolom yang tidak dimiliki file sumber; urutan kolom = urutan kemunculan pertama) dan **Intersection** (hanya kolom yang ada di semua file; kolom yang dibuang **didaftar dalam laporan**). Normalisasi header (trim/case) opsional dan dilaporkan. Opsi kolom penanda "file sumber" (`_source_file`). Pipeline streaming per file di Worker; keluaran streaming seperti #90/#92. Encoding & delimiter **per file** dideteksi seperti #91 (file campuran `;` dan `,` dapat digabung). Ekspor dengan sanitasi formula (§5.10).
- **Engine: plain JS (Papa Parse streaming) — BERUBAH dari tebakan master plan "Go".** Justifikasi sama dengan #91.
- **Pustaka (pin).** `papaparse` **5.7.1**.
- **UI/UX (workspace).** Antrean file (per file: baris terhitung streaming, delimiter & encoding terdeteksi, daftar kolom) → panel skema gabungan (tabel kolom × file yang menunjukkan kolom hilang per file, pemilih mode Union/Intersection, normalisasi header) → pratinjau gabungan → Proses & Unduh dengan progres per file + batal + laporan (total baris, baris per file, kolom dibuang pada mode Intersection).
- **Di luar cakupan v1.** Join relasional (kunci asing), dedupe lintas file (gabungkan di sini lalu dedupe di #92 — tool saling menautkan), menggabungkan file non-CSV.

### #94 — MIME Type & Magic Bytes File Detector (`file-type-detector`)

- **Tujuan.** Mengidentifikasi format file dari **isi** (magic bytes), membandingkannya dengan ekstensi nama file, dan menjelaskan hasilnya — termasuk kasus kontainer dan polyglot.
- **Standar & metode.** Tabel tanda tangan **kurasi milik tool: 40 format umum di v1** (keputusan §7.5; rentang riset 30–60) mencakup gambar, audio, video, arsip, dokumen, font, executable — pola offset+mask+magic dalam data JS kecil (beberapa KB). Pembacaan hanya awalan file (maks 4 KiB pertama + pembacaan ekor untuk format yang membutuhkannya, mis. ZIP end-of-central-directory tidak diperlukan di v1). **Kontainer ZIP dibedakan dari entri internalnya**: bila magic adalah `PK\x03\x04`, baca daftar nama entri (lewat fflate, hanya central directory) untuk membedakan DOCX/XLSX/PPTX (`word/`, `xl/`, `ppt/`), EPUB (`mimetype` = `application/epub+zip`), APK (`AndroidManifest.xml`), JAR (`META-INF/MANIFEST.MF`), ODF (`mimetype` ODF) dari ZIP biasa. Peringatan yang wajib tampil bila relevan: ekstensi ≠ hasil deteksi; **polyglot** (satu file valid sebagai dua format — deteksi offset-0 hanya menemukan format pertama); format teks (CSV/JSON/SVG/kode) **tidak punya magic** dan hanya ditebak heuristik yang dilabeli sebagai tebakan.
- **Engine: plain JS — BERUBAH dari tebakan master plan "TinyGo".** Justifikasi terukur: alternatif Go-nya, `http.DetectContentType`, terverifikasi hanya membaca 512 byte dan hanya dapat mengembalikan **31 tipe spesifik** WHATWG (dihitung dari sumber terpasang, §6.A) — lebih sedikit dari tabel kurasi tool ini; dan `file-type` JS penuh berlebihan + berorientasi Node. Tabel sendiri adalah jawaban yang tepat ukuran.
- **Pustaka (pin).** Tidak ada untuk deteksi (tabel data di repo, terkunci uji vektor per format); fflate 0.8.4 dipakai ulang hanya untuk membaca central directory kontainer ZIP.
- **UI/UX (workspace).** Jatuhkan file (atau banyak file → tabel hasil batch): per file tampil kartu identitas — format terdeteksi + MIME, ekstensi nama file, status cocok/tidak cocok (penanda visual), byte magic yang cocok ditampilkan sebagai hex, penjelasan satu kalimat tentang formatnya, dan penanda kontainer/polyglot bila berlaku. **Disclaimer permanen yang tidak dapat ditutup** (mengikat, §4.F): *"Deteksi tipe bukan jaminan keamanan — tool ini mengidentifikasi format, bukan memindai malware."*
- **Di luar cakupan v1 (eksplisit).** Penilaian aman/berbahaya, skor risiko, pemindaian malware dalam bentuk apa pun (tidak dapat dijanjikan tool client-side mana pun, §4.F), deteksi format langka di luar tabel 40, membaca seluruh file (hanya awalan + central directory).

### #95 — Any File to Base64 / Data URI Converter (`file-to-base64`)

- **Tujuan.** Mengonversi file apa pun menjadi string Base64 atau Data URI (untuk disematkan di CSS/HTML/JSON), dan sebaliknya mengonversi Base64/Data URI menjadi file unduhan.
- **Standar & metode.** Arah file→teks: untuk Data URI langsung memakai **`FileReader.readAsDataURL`** (implementasi native); untuk Base64 murni dan file besar memakai **konversi per chunk** (kelipatan 3 byte, 48–192 KiB per potong dari `Blob.slice`, `btoa` per potong, konkatenasi) — dilarang `String.fromCharCode(...bytes)` atas seluruh file (ledakan stack & memori, §5.7). MIME pada Data URI berasal dari deteksi #94 bila tipe file kosong/tidak dikenal (tautan silang, bukan duplikasi tabel). Overhead **4/3×** ditampilkan sebelum konversi (perkiraan ukuran hasil dari ukuran file). **Batas produk:** hasil teks hingga **±25 MB string** ditampilkan penuh dengan tombol salin; di atas itu tool menawarkan **unduh `.b64`/`.txt`** sebagai gantinya dan menjelaskan alasannya (string raksasa = ratusan MB RAM UTF-16); peringatan keras mulai 10 MB. Arah teks→file: tempel Base64/Data URI → validasi karakter per posisi (laporkan posisi karakter ilegal pertama), dekode per chunk (`atob` per potong → `Uint8Array`), hasil sebagai file unduhan dengan nama & ekstensi dari MIME Data URI bila ada.
- **Engine: plain JS — BERUBAH dari tebakan master plan "TinyGo".** Justifikasi: `FileReader` dan `atob`/`btoa` adalah API platform yang memang untuk ini; tidak ada komputasi yang diuntungkan Wasm. Perbedaan dengan #64 yang sudah live diatur tegas di §4.B.
- **Pustaka (pin).** Tidak ada.
- **UI/UX (workspace).** Tab **File → Base64/Data URI** (jatuhkan file → kartu info file + perkiraan ukuran hasil → hasil dengan salin/unduh `.txt`, sakelar bungkus baris 76 kolom ala MIME) dan tab **Base64/Data URI → File** (area tempel dengan validasi langsung, pratinjau info hasil, unduh). Contoh sekali klik dua arah.
- **Di luar cakupan v1.** Base32/Base58/dsb. untuk file (itu #64), menyematkan hasil langsung ke editor CSS/HTML situs lain, konversi batch banyak file sekaligus.

### #96 — QR Code Generator (`qr-code-generator`)

- **Tujuan.** Membuat kode QR untuk konten umum: URL, teks bebas, Wi-Fi, dan kontak vCard — dengan unduhan SVG/PNG.
- **Standar & metode.** Pustaka **`qrcode-generator` 2.0.4 — pustaka yang sama dengan #68** (komponen render bersama, §4.C). Kapasitas byte-mode versi 40 **terbukti empiris dengan pustaka ini** (§6.A): **L 2.953 / M 2.331 / Q 1.663 / H 1.273 byte**; penghitung kapasitas UI memakai byte UTF-8 aktual dan level yang dipilih, dan menolak konten yang melampaui versi 40 dengan pesan persis. Default level: **M** untuk URL/teks, saran Q/H untuk cetak. **Payload Wi-Fi** (format de-facto ZXing): `WIFI:T:WPA;S:<ssid>;P:<password>;H:true;;` — `T` hanya `WPA`/`WEP`/`nopass` (**tidak ada `WPA2`/`WPA3`**, §5.12); untuk `nopass`, field `P:` dihilangkan; `H:` hanya muncul bila SSID tersembunyi; escaping **`\` `;` `,` `:` `"`** di `S:`/`P:` dengan **backslash di-escape pertama** (satu lintasan). **vCard 3.0** (RFC 2426) sebagai default kompatibilitas (4.0/RFC 6350 sebagai opsi): baris diakhiri **CRLF**, **folding pada 75 oktet UTF-8** (bukan karakter) dengan `CRLF` + satu spasi, tanpa membelah karakter multibyte; escaping nilai `\\ \, \; \n`. MECARD sebagai opsi ringkas dengan catatan dukungan lebih sempit. Rendering: matriks modul → **SVG** (teks; dibangun via DOM API/textContent-safe, tidak ada injeksi string SVG mentah dari input pengguna) dan **Canvas → PNG**, keduanya dapat diunduh; ukuran & margin (quiet zone 4 modul) dapat dipilih.
- **Engine: plain JS — BERUBAH dari tebakan master plan "TinyGo".** Justifikasi: pustaka JS-nya sudah menjadi dependensi situs dan terbukti; TinyGo tidak punya padanan yang menguntungkan.
- **Pustaka (pin).** `qrcode-generator` **2.0.4** (lazy, pola impor yang sama dengan #68: hanya atas aksi pengguna).
- **UI/UX (workspace).** Tab jenis konten (URL | Teks | Wi-Fi | Kontak) dengan form per jenis (form Wi-Fi: SSID, password dengan tampil/sembunyi, keamanan, hidden; form kontak: nama, telepon, email, organisasi, URL), pratinjau QR hidup di kanan dengan pemilih level & ukuran, penghitung kapasitas (byte terpakai / maks per level), unduh SVG/PNG, dan panel "payload mentah" yang dapat diperiksa pengguna sebelum memakai QR-nya.
- **Di luar cakupan v1.** Payload otentikasi `otpauth://` (wilayah #68 — #96 **tidak** membuatnya, §4.C), logo di tengah QR (menyusul bila diminta; UI sudah menyarankan level Q/H untuk itu), QR dinamis/ber-URL-pendek (butuh backend — dilarang oleh prinsip platform).

### #97 — QR Code & Barcode Scanner (`qr-barcode-scanner`)

- **Tujuan.** Memindai QR code dan barcode dari **file gambar** dan dari **kamera**, lalu menampilkan hasilnya untuk diperiksa — tidak pernah ditindaklanjuti otomatis.
- **Standar & metode.** Dua jalur dekode: **(1) BarcodeDetector platform** bila `'BarcodeDetector' in window` **dan** `getSupportedFormats()` mengembalikan daftar non-kosong (kondisinya terverifikasi sempit — §1.D.2); **(2) fallback `zxing-wasm` 3.1.8 subpath `reader`** (terukur **946.307 B mentah / 322.168 B Brotli**, §6.A), dimuat **lazy self-host** hanya saat pemindaian pertama membutuhkannya (CSP melarang CDN, §1.D.6). API reader terverifikasi dari paket: `readBarcodes(input: Blob | ArrayBuffer | Uint8Array | ImageData, readerOptions)`. Format yang didukung fallback mengikuti ZXing-C++ (QR, Code 128/39/93, EAN-13/8, UPC-A/E, ITF, Codabar, Data Matrix, PDF417, Aztec — daftar persis ditampilkan dari kemampuan engine aktif, bukan diklaim statis). Kamera: `getUserMedia({ video: { facingMode: 'environment' } })` hanya atas klik eksplisit, loop dekode ter-throttle, semua track dihentikan saat selesai/pindah halaman. **Presentasi hasil (mengikat):** setiap hasil ditampilkan sebagai kartu berisi teks mentah + tipe payload terdeteksi (URL/Wi-Fi/vCard/teks/barcode produk) + untuk URL: URL utuh ditampilkan apa adanya (termasuk bila punycode mencurigakan) dan tombol "Buka tautan" hanya bertindak atas klik; payload Wi-Fi ditampilkan sebagai rincian jaringan (browser tidak dapat menyambungkannya). Riwayat pindai sesi ini hanya di memori halaman.
- **Engine: HYBRID JS — API platform + Wasm fallback (dimuat malas) — DIPERHALUS dari tebakan master plan "JS".** Justifikasi: BarcodeDetector tidak ada di Firefox, berada di belakang flag di Safari, dan di Chrome desktop hanya macOS/ChromeOS (BCD terverifikasi) — tanpa fallback, tool ini tidak bekerja untuk mayoritas pengunjung desktop.
- **Pustaka (pin).** `zxing-wasm` **3.1.8** (hanya subpath `reader`; subpath `full`/`writer` tidak diimpor). BarcodeDetector: API platform.
- **UI/UX (workspace).** Dua mode besar: **Dari gambar** (jatuhkan/pilih file → hasil) dan **Kamera** (tombol mulai → viewfinder dengan bingkai panduan + indikator engine yang aktif: "BarcodeDetector bawaan browser" / "Decoder lokal (zxing-wasm)") → daftar hasil sebagai kartu sesuai aturan presentasi di atas, dengan salin per hasil. Penjelasan izin kamera yang jujur sebelum prompt browser muncul.
- **Di luar cakupan v1.** Pemindaian massal/batch, menyimpan riwayat antar sesi, menindaklanjuti payload (membuka URL, menyambung Wi-Fi, menyimpan kontak) secara otomatis atau satu-klik-tanpa-tinjau, dekode dari video file.

---

## 3. Arsitektur

### A. Keputusan modul: TANPA modul TinyGo, SATU modul Go fallback (`comp-core`), selebihnya JS + API platform

Keputusan ini **dibuktikan dengan pengukuran dan uji eksekusi**, bukan asumsi. Master plan menebak Go untuk #86, #87, #88, #91, #92, #93; TinyGo untuk #89, #90, #94, #95, #96; dan JS untuk #97. Verifikasi **membantah 10 tebakan penuh**, mengubah 1 menjadi hybrid (#87), dan memperhalus 1 (#97):

| Tool | Tebakan master plan | Keputusan spek | Bukti penentu |
| :--- | :--- | :--- | :--- |
| #86 | Go | **JS (fflate)** ✗ dibantah | fflate streaming + ZIP64 (0.8.4) ±20 KB Brotli; `archive/zip` MB-an dan sama-sama tanpa enkripsi (§1.D.3–4) |
| #87 | Go | **HYBRID** (platform → Go Wasm fallback) | Compression Streams gratis untuk gzip/deflate; zstd hanya ada di Wasm — probe p-k6 mengukur & menjalankan fallback-nya |
| #88 | Go | **JS** ✗ dibantah | Tabel format TAR terverifikasi dari `go doc` terpasang; format 512-byte cukup diimplementasikan streaming di JS |
| #89 | TinyGo | **JS** ✗ dibantah | Pekerjaan DOM/`Blob.slice`/`DataView`; tidak ada pustaka/Wasm yang dibutuhkan |
| #90 | TinyGo | **JS + API platform** ✗ dibantah | Kuncinya I/O streaming (FSA/OPFS/WebCrypto), bukan komputasi |
| #91 | Go | **JS (Papa Parse)** ✗ dibantah | `encoding/csv` tanpa auto-delimiter/header-object/worker; Papa 19.012 B min |
| #92 | Go | **JS (Papa Parse)** ✗ dibantah | Sama dengan #91; dedupe = hash-set di Worker |
| #93 | Go | **JS (Papa Parse)** ✗ dibantah | Sama; merger berbasis nama header adalah logika JS/Worker |
| #94 | TinyGo | **JS (tabel kurasi)** ✗ dibantah | `DetectContentType` Go hanya 31 tipe/512 byte (sumber terpasang); tabel sendiri 40 format |
| #95 | TinyGo | **JS** ✗ dibantah | `FileReader.readAsDataURL` adalah API platform untuk persis pekerjaan ini |
| #96 | TinyGo | **JS** ✗ dibantah | `qrcode-generator` 2.0.4 sudah dependensi situs (#68); kapasitas dibuktikan empiris |
| #97 | JS | **HYBRID JS** (BarcodeDetector + `zxing-wasm` lazy) — diperhalus | BCD: BarcodeDetector absen di Firefox, flag di Safari, parsial di Chrome desktop — fallback wajib |

**Bukti ukuran (probe p-k6, Go 1.27.4 standar, resep wasm-opt mengikat repo, 7 Des 2026; Brotli kualitas 11):**

| Probe | Isi | Mentah | Brotli q11 | Hasil |
| :--- | :--- | :--- | :--- | :--- |
| **p-k6** | **Modul `comp-core` representatif: dispatcher `syscall/js` + handler gzip (stdlib `compress/gzip`+`flate`) + Brotli (`andybalholm/brotli` v1.3.0) + Zstd (`klauspost/compress/zstd` v1.20.5), compress+decompress** | build `-trimpath -ldflags="-s -w"`: **8.967.516 B**; setelah `wasm-opt -Os` (Binaryen 132, flag resep repo): **8.419.068 B** | **1.915.431 B (1,83 MiB)** pasca-opt (1.913.999 B pra-opt — wasm-opt tidak mengecilkan Brotli modul ini) | **OK — dieksekusi di Node 24: keenam handler round-trip benar; magic bytes benar (gzip `1F 8B`, zstd `28 B5 2F FD`); interop dua arah vs Node `zlib` (gunzip, brotli, zstd) semua cocok** |

Fakta build yang mengikat dari probe: modul ini **terkompilasi tanpa build tag khusus apa pun** — berkas assembly klauspost ter-gate `amd64`/`arm64`, sehingga `GOOS=js GOARCH=wasm` otomatis mengambil jalur pure-Go (README paket zstd, dibaca dari cache modul: *"This package is pure Go. Use `noasm` and `nounsafe` to disable relevant features"* — kedua tag itu *opsi penonaktifan*, bukan syarat Wasm). Zstd di Wasm karena itu **terbukti**, bukan diasumsikan — ini menutup UNVERIFIED terpenting riset untuk jalur #87.

Catatan metodologi (kejujuran pengukuran): p-k6 adalah modul representatif dengan handler yang benar-benar dieksekusi, bukan modul produksi final (protokol Worker produksi + penanganan chunk streaming akan menambah sedikit). Margin ke gate yang diusulkan §7.2 (10 MiB mentah) adalah ±1,58 MB. Aturan *size probe first* §3.B tetap mengikat pada tahap implementasi.

**Pembagian engine (final):**

1. **Tier platform — API browser sebagai jalur utama:** #87 (Compression Streams), #90 (File System Access/OPFS/WebCrypto), #97 (BarcodeDetector), pendukung di #89 (`Blob.slice`), #95 (`FileReader`), #88 (lapisan gzip).
2. **Tier 3 — JS murni + pustaka lazy:** #86 (fflate 0.8.4), #88 (parser TAR sendiri), #89, #91/#92/#93 (papaparse 5.7.1 di Worker), #94 (tabel kurasi + fflate untuk central directory), #95, #96 (qrcode-generator 2.0.4).
3. **Satu modul Go standar — `comp-core.<hash>.wasm`:** hanya fallback #87 (Brotli bila platform absen; Zstd selalu; gzip/deflate bila platform absen total). Terukur 8.419.068 B mentah / 1,83 MiB Brotli. Dimuat **lazy hanya di halaman #87** saat jalur Wasm benar-benar dibutuhkan.
4. **Satu aset Wasm pihak ketiga — `zxing-wasm` reader:** hanya fallback #97, lazy self-host, 946.307 B mentah / 322.168 B Brotli.
5. **Tidak ada modul TinyGo baru** dan tidak ada modul Go kedua. Beranda & katalog tetap 0-Wasm; kedua aset Wasm kategori ini hanya ada di halaman tool-nya masing-masing.

### B. Worker, kontrak & guardrail

- **Worker per domain (pola repo):** `archive-worker.ts` untuk #86/#88 (fflate async + parser TAR + daftar isi), `comp-core-worker.ts` FIFO untuk modul Go #87 (pola `pdf-worker.ts`), `csv-worker.ts` untuk #91/#92/#93 (Papa Parse `worker: true` di dalamnya + model data & filter), worker dekode #97. Semua operasi panjang **dapat dibatalkan** (terminate+respawn adalah fallback keras, pola §pdf-core); progres dilaporkan per chunk.
- **Kontrak modul Go** mengikuti pola modul Go standar yang ada: `__compCoreExec(jobId, action, framedBytes, optionsJson)` → `{ ok, data?, mimeType?, metaJson?, code?, error? }`, dengan kode error ter-pin per aksi (mis. `OUTPUT_BUDGET_EXCEEDED`, `UNSUPPORTED_FORMAT`, `CORRUPT_STREAM`).
- **Anggaran byte adalah kontrak lintas tool:** konstanta bersama untuk ekstraksi/dekompresi (5.000 entri; 1 GiB/entri; 2 GiB total; peringatan rasio 100:1) dipakai #86, #87 (dekompresi), #88 — dihitung dari byte aktual yang mengalir, dan pelanggaran anggaran menghentikan stream dengan error yang dapat dijelaskan ke pengguna.
- **Gate ukuran di `tool.json`** untuk `comp-core`: usulan gate mentah **10 MiB** (keputusan pemilik §7.2), ditegakkan `scripts/build-wasm.mjs`. **Aturan *size probe first* (mengikat, pelajaran DEV-4/SEC-3/CRY-3):** kerangka modul produksi dibangun dan diukur dahulu; bila gate gagal, **STOP + eskalasi ke pemilik** — jangan melonggarkan gate atau membuang fitur diam-diam.
- **CSP: tidak ada perubahan dan tidak ada origin eksternal baru** (§1.D.6). `zxing-wasm` dan semua pustaka JS di-bundle/di-host sendiri; kamera `getUserMedia` tidak membutuhkan perubahan CSP.
- **Struktur direktori (mengikuti pola kategori lain):**
  - `wasm/tools/comp-core/` (entrypoint `main.go`, `tool.json`) + `wasm/pkg/compcore/` (handler gzip/brotli/zstd)
  - `src/workers/` (`archive-worker.ts`, `comp-core-worker.ts`, `csv-worker.ts`, `scanner-worker.ts`)
  - `src/lib/file-pipeline/` (`types.ts`, anggaran byte bersama, sanitasi nama unduhan, helper stream-ke-unduhan FSA/OPFS/Blob)
  - `src/lib/csv-pipeline/` (konfigurasi Papa bersama, deteksi encoding/delimiter, sanitasi formula ekspor)
  - `src/components/files/` (antrean file, bilah progres+batal, daftar isi arsip, grid CSV tervirtualisasi, hex grid, kartu hasil pindai)
  - `src/data/magic-signatures.ts` (tabel #94, terkunci uji vektor)
  - Registry: 12 entri `src/content/tools/*.json` + 12 pasangan `TOOL_GRADIENTS` berbeda + entri `CATEGORY_INTROS` (slug `arsip-file-biner-csv`).

### C. Strategi pengujian & quality gates (wajib lolos sebelum selesai)

- **Tes Node untuk `comp-core`** terhadap Wasm terbangun: round-trip gzip/brotli/zstd pada vektor biner (termasuk data kosong, 1 byte, dan data tidak-terkompresi-baik), interop silang melawan Node `zlib` dua arah (pola probe p-k6 dijadikan tes permanen), dan penolakan stream rusak dengan kode error ter-pin.
- **Tes Node untuk logika JS:** fflate buat/bongkar (termasuk arsip ZIP64 kecil yang dipaksakan, entri bernama traversal yang ditolak, anggaran byte yang menghentikan bom DEFLATE sintetis), parser TAR (vektor USTAR/PAX/GNU yang dihasilkan `archive/tar` Go + GNU tar; symlink tidak diikuti), tabel magic #94 (satu vektor per format + kasus kontainer ZIP dan polyglot GIF/ZIP), sanitasi formula CSV (semua awalan OWASP termasuk varian full-width), payload Wi-Fi/vCard #96 (escaping & folding pada nilai batas), kapasitas QR (batas 2.953/2.331/1.663/1.273 dibuktikan ulang sebagai tes).
- **Build hijau** (`npm run build`, termasuk `build:wasm` + gate ukuran), **CDP smoke** lewat jalur UI asli per tool: 0 *console error*, 0 *external request*, beranda 0-Wasm.
- **Uji file besar:** fixture arsip ±100 MB untuk #86/#88 (waktu + puncak memori dicatat), CSV fixture 100k+ baris untuk #91/#92/#93, dan uji batal di tengah operasi untuk setiap tool streaming.
- **Uji anti-self-XSS:** nama file/entri/kolom berisi payload `<img onerror>` pada #86/#88/#91/#94 → dirender sebagai teks, tidak ada eksekusi; hasil pindai QR berisi URL `javascript:` → ditampilkan sebagai teks, tidak pernah menjadi tautan yang dapat diklik tanpa tinjau.

---

## 4. Resolusi Overlap dengan Tool yang Sudah Live

Prinsipnya sama dengan kategori sebelumnya: tool yang sudah live tidak diduplikasi; tool Kategori 6 melakukan hal yang **berbeda**, dan halaman-halamannya saling menautkan. Semua tool pembanding di bawah diverifikasi dari registry repo (`src/content/tools/*.json`) saat spek ini ditulis.

### A. #57 File Checksum vs #90 Splitter & #89 Hex Viewer

#57 (live, Kategori 4, `file-checksum-verifier`, crypto-lite): hash **satu file utuh** dengan streaming per chunk di Worker dan verdict COCOK/TIDAK COCOK terhadap hash yang ditempel.

| Aspek | Pemilik | Aturan |
| :--- | :--- | :--- |
| Hash & verdict satu file utuh | **#57** | #89 dan #90 tidak membangun UI hash generik |
| Manifest hash multi-part (per part + keseluruhan) untuk verifikasi gabungan | **#90** (fitur internal join) | Bukan halaman checksum umum; #90 menautkan #57 untuk memeriksa file tunggal |
| Hash file yang sedang diperiksa di hex viewer | **Tidak di v1** | #89 menampilkan info file dasar saja dan menautkan #57; menghindari duplikasi panel hash |

### B. #64 Base Encoder vs #95 File → Base64 / Data URI

#64 (live, Kategori 4, `base-encoder-decoder`, crypto-lite): encode/decode **Base64/Base64URL/Base32/Base58/Ascii85/Z85** — registry-nya terverifikasi menerima "teks atau file kecil (≤25 MB)" sebagai *kenyamanan input*, dengan decode biner yang dapat diunduh. Ini **mengoreksi pembingkaian riset §18** yang menggambarkannya sebagai tool teks murni.

| Aspek | Pemilik | Aturan |
| :--- | :--- | :--- |
| Semua varian base encoding (32/58/85/Z85) untuk teks & file kecil | **#64** | #95 tidak menawarkan varian selain Base64 |
| File → **Data URI** (dengan MIME yang benar, termasuk dari deteksi #94) | **#95** | #64 tidak menghasilkan Data URI |
| File besar → Base64 dengan konversi chunked + unduh `.b64` | **#95** | #64 tetap wilayah teks/file kecil |
| Base64/Data URI → file unduhan | **#95** (jalur Data URI & file besar) / #64 (decode teks kecil) | Keduanya saling menautkan dengan label yang membedakan skala & format |

### C. #68 TOTP vs #96 QR Generator

#68 (live, Kategori 4, `totp-generator`) menampilkan QR **sebagai output internal** enrolmen `otpauth://`, memakai `qrcode-generator` 2.0.4 yang diimpor lazy atas klik eksplisit (terverifikasi dari `TotpTool.astro`). Aturan: **satu pustaka, satu komponen render bersama** — #96 mengekstrak/memakai pola render yang sama (SVG/PNG + unduhan); #68 tidak berubah perilakunya. #96 membuat QR konten umum (URL/teks/Wi-Fi/vCard) dan **dilarang membuat payload `otpauth://`**; #68 menautkan #96 untuk QR umum, #96 menautkan #68 untuk QR 2FA.

### D. #79 Delimiter Converter vs #91/#92/#93 CSV

#79 (live, Kategori 5, `prefix-suffix-adder`, JS): konversi delimiter **teks tempel kecil** dengan mode quote-aware RFC 4180, sebagai operasi baris sederhana.

| Aspek | Pemilik | Aturan |
| :--- | :--- | :--- |
| Teks tempel kecil, satu operasi delimiter/prefix | **#79** | #79 tidak menambah fitur file |
| File CSV: viewer/search/filter | **#91** | — |
| File CSV: transformasi kolom & dedupe | **#92** | — |
| Banyak file CSV: gabung | **#93** | — |

Aturan routing yang ditulis di UI: begitu input adalah *file* atau melebihi tempel kecil, itu wilayah #91–#93; halaman #79 menautkan ke sana dan sebaliknya.

### E. #84 Markdown Table vs #91/#92

#84 (live, Kategori 5, `markdown-table-generator`, JS): CSV/TSV/JSON **kecil** → tabel Markdown GFM + ekspor CSV/JSON/HTML. Aturan: #84 tidak menambah viewer/filter/dedupe file besar; #91/#92 tidak mengekspor Markdown. Keduanya saling menautkan ("Jadikan tabel Markdown di #84" / "Buka sebagai CSV besar di #91").

### F. #151–#171 Audit Keamanan vs #94 File Type Detector

Tool Kategori 12 adalah audit **artefak teks** (header, HAR, SBOM, lockfile, sertifikat) — tidak satu pun mengidentifikasi format file biner dari magic bytes, jadi tidak ada duplikasi fungsi. Batas yang mengikat justru arah sebaliknya: **#94 bukan pemindai malware dan tidak menilai keamanan file.** Klaim "file ini aman/berbahaya" tidak dapat dijanjikan tool client-side mana pun di platform ini. #94 wajib memasang disclaimer permanen (§2 #94) dan dilarang memakai skor/warna ala antivirus (merah "berbahaya"); penanda ketidakcocokan ekstensi adalah fakta format, dilabeli persis demikian. Bila suatu saat ada tool reputasi file, itu keputusan Kategori 12 — bukan perluasan diam-diam #94.

### G. #35 Markdown to PDF vs #86/#88 Arsip

Tidak ada tumpang tindih fungsional: PDF di dalam arsip yang dibongkar #86/#88 hanya **diunduh apa adanya** per entri. #86/#88 dilarang merender, mengekstrak teks, atau mengonversi PDF (wilayah tool Dokumen & PDF, termasuk #35 untuk Markdown→PDF). Daftar isi arsip menampilkan entri PDF sebagai file biasa.

---

## 5. Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada korpus lama rentan melakukan kesalahan pada titik-titik berikut. Semua poin ini berstatus **wajib dipatuhi**; yang bertanda *(terverifikasi)* dibuktikan pada 7 Des 2026 (§6.A).

### Jebakan 1: `"br"` dan `"zstd"` BUKAN format Compression Streams! *(terverifikasi)*

Enum `CompressionFormat` WHATWG — dibaca langsung dari teks spesifikasi — berisi tepat `"brotli"`, `"deflate"`, `"deflate-raw"`, `"gzip"`. `new CompressionStream("br")` melempar `TypeError`; `"zstd"` **tidak ada di enum** meskipun halaman MDN menyebutkannya (konflik MDN↔spek dikonfirmasi langsung; spek adalah norma). Zstd sebagai *HTTP content-encoding* yang transparan adalah fitur berbeda — jangan dicampur. Dan `"brotli"` pun tidak tersedia di semua browser: **feature-detect setiap format**.

### Jebakan 2: `archive/zip` Go TIDAK mendukung password/AES — untuk baca maupun tulis! *(terverifikasi)*

Grep `encrypt` pada sumber non-tes `archive/zip` Go 1.27.4 terpasang menghasilkan **nol**. Proposalnya (golang/go#12081, #52457) tidak pernah terwujud. fflate pun tidak punya enkripsi (grep `index.d.ts`: nol). Jangan pernah menjanjikan "ZIP berpassword" dari kedua fondasi ini; fork AES yang ada berstatus alpha/tidak terawat. Terkait: **ZipCrypto rusak secara kriptografis** (serangan known-plaintext/bkcrack), dan nama file ZIP **tidak pernah terenkripsi** — bahkan dengan AES, central directory tetap terbaca.

### Jebakan 3: Versi modul klauspost BUKAN versi format zstd! *(terverifikasi)*

`github.com/klauspost/compress` **v1.20.5** adalah versi *modul Go*; paket `zstd` di dalamnya mengimplementasikan **format Zstandard (RFC 8878)**. Menulis "zstd 1.20.5" sebagai versi format/algoritma adalah kategori error. Hal yang sama berlaku sebaliknya: jangan mengutip versi pustaka C zstd (mis. 1.5.x) sebagai versi modul Go. Pin yang benar di spek ini: modul v1.20.5, format RFC 8878.

### Jebakan 4: JSZip baru hidup lagi — jangan perlakukan sebagai fondasi yang kokoh! *(terverifikasi)*

Registry membuktikan jeda rilis 4 tahun: 3.10.1 (2 Agu 2022) → 3.10.2 (8 Sep 2026). Satu rilis setelah empat tahun diam bukan bukti pemeliharaan berkelanjutan, dan model API-nya tetap memuat arsip utuh di memori. #86 memakai fflate. Jebakan saudaranya: **fflate <0.8.3** rentan DoS ZIP64 (buffer over-read & infinite loop pada arsip cacat) — pin **0.8.4** juga menutup itu sekaligus menambah penulisan ZIP64 streaming.

### Jebakan 5: Ukuran di header arsip adalah KEBOHONGAN yang dikendalikan penyerang!

Field ukuran terdekompresi di header ZIP/TAR dapat berbohong dua arah. Satu-satunya batas yang sah adalah **byte aktual yang dihitung saat streaming** — persis yang disarankan changelog fflate 0.8.4 sendiri ("limit `out` buffer size … or apply a filter"), yang juga mencatat satu stream DEFLATE dapat mengembang hingga **1032:1**, dan bom non-rekursif Fifield mencapai rasio jutaan kali lewat entri tumpang-tindih, sehingga cek rasio per entri saja tidak cukup. 42.zip (42 KB → 4,5 PB) adalah pengingat bahwa rekursi otomatis dilarang.

### Jebakan 6: Nama entri arsip adalah vektor serangan, bukan string biasa!

Zip-slip/TAR-slip: nama absolut, `..`, backslash Windows, drive letter, dan karakter kontrol harus ditolak/disanksi sebelum nama itu menyentuh unduhan mana pun; entri symlink/hardlink TAR **tidak pernah diikuti**. Nama file juga vektor XSS dan penipuan visual (U+202E RIGHT-TO-LEFT OVERRIDE membalik tampilan ekstensi): render selalu sebagai teks dengan isolasi bidi, dan di #94 tampilkan ekstensi hasil deteksi di samping nama. SVG dari dalam arsip tidak pernah di-inline ke DOM (script SVG berjalan dalam konteks origin) — unduh, atau tampilkan via `<img>` saja.

### Jebakan 7: `btoa` atas file utuh adalah ledakan memori & stack!

`btoa` hanya menerima binary string Latin-1; membangunnya via `String.fromCharCode(...seluruhByte)` meledak stack dan menggandakan memori berlipat (string hasil file 100 MB ≈ 133 MB karakter ≈ 266 MB UTF-16). #95 wajib chunked (kelipatan 3 byte) atau `FileReader.readAsDataURL`. `Uint8Array.prototype.toBase64()` adalah API baru yang belum merata — feature-detect, jangan diasumsikan ada.

### Jebakan 8: BarcodeDetector "didukung Chrome" adalah klaim yang menyesatkan tanpa kualifikasi! *(terverifikasi)*

Data BCD primer: Chrome **desktop** hanya ChromeOS & macOS (Windows/Linux: tidak), Edge hanya macOS, Firefox **tidak sama sekali**, Safari 17 **di belakang flag**. Mengkodekan #97 dengan asumsi BarcodeDetector tersedia berarti tool rusak untuk mayoritas pengunjung desktop. Selalu uji `'BarcodeDetector' in window` **dan** `await getSupportedFormats()`, dan selalu sediakan `zxing-wasm`. Enum spek WICG berisi 14 nilai termasuk `unknown` — format yang dapat dideteksi ada **13**.

### Jebakan 9: Hasil pindai QR adalah data musuh — JANGAN PERNAH auto-navigasi!

Quishing (QR phishing) adalah vektor nyata. Hasil pindai selalu ditampilkan dulu sebagai teks mentah + tipe payload; URL ditampilkan utuh (punycode mencurigakan terlihat); membuka tautan hanya lewat klik eksplisit pada tombol yang menampilkan tujuannya. Aturan yang sama untuk payload Wi-Fi (tampilkan rincian, jangan "sambungkan") dan `javascript:`/`data:` (tidak pernah menjadi tautan aktif).

### Jebakan 10: CSV yang "aman" bukan yang tidak diawali `=`!

OWASP CSV Injection: sel teks yang diawali **`=` `+` `-` `@`**, Tab (0x09), atau CR (0x0D) — plus varian full-width `＝＋－＠` — dapat tereksekusi sebagai formula di spreadsheet. Prefix `'` yang populer **tidak tahan simpan-ulang Excel** (Excel membuangnya saat file disimpan ulang). Kebijakan spek ini: sanitasi **hanya saat ekspor** (Papa Parse 5.7.1 menyediakan opsi `escapeFormulae` yang terverifikasi ada — gunakan dan uji perilakunya, jangan menulis sanitasi tangan kedua), tampilkan peringatan di UI ekspor, dan **jangan pernah mengubah data saat impor/tampilan** (#91 menampilkan data apa adanya). Sel numerik sah tidak boleh dirusak sanitasi.

### Jebakan 11: CSV bukan `split(',')`, dan delimiter bukan selalu koma!

Mengurai CSV dengan split menghancurkan field terquote yang berisi koma/newline (RFC 4180). Excel di locale Eropa memakai `;` (list separator) dan desimal koma — file berkomma dari AS terbuka sebagai satu kolom; mitigasi ekspornya adalah pilihan delimiter + baris arahan `sep=;`. Encoding: BOM dulu, lalu uji UTF-8 fatal pada sampel, fallback `windows-1252`, dan selalu sediakan override manual — UTF-16 tanpa BOM tidak dapat dideteksi dengan pasti.

### Jebakan 12: Payload Wi-Fi QR tidak mengenal `T:WPA2`/`T:WPA3`!

Format de-facto ZXing hanya mengenal `T:WPA` (mencakup WPA/WPA2/WPA3-Personal), `WEP`, `nopass`. Lima karakter wajib di-escape di SSID/password — **`\` `;` `,` `:` `"`** — dan backslash **harus pertama** (atau satu lintasan), jika tidak hasilnya double-escape dan jaringan gagal tersambung tanpa pesan error yang jelas. Untuk `nopass`, field `P:` dihilangkan; `H:` hanya untuk SSID tersembunyi.

### Jebakan 13: vCard dilipat pada 75 OKTET, bukan 75 karakter — dan barisnya CRLF!

RFC 6350 §3.2 (dan RFC 2426 untuk 3.0): baris konten dilipat pada maks **75 oktet UTF-8** dengan `CRLF` + satu spasi, dan lipatan tidak boleh membelah karakter multibyte. Menghitung dengan `.length` JS (code unit UTF-16) menghasilkan lipatan yang salah untuk nama non-ASCII. Pemisah baris adalah CRLF, bukan LF.

### Jebakan 14: "Kapasitas QR versi 40 = 2.953 karakter" hanya benar untuk BYTE mode level L!

Angka terverifikasi empiris (§6.A): byte mode v40 = **L 2.953 / M 2.331 / Q 1.663 / H 1.273 byte**. Pada level H hanya 1.273 byte, dan satu karakter multibyte UTF-8 memakan 2–4 byte dari anggaran itu. Penghitung kapasitas #96 wajib menghitung byte UTF-8 pada level yang dipilih — bukan panjang string pada level default.

### Jebakan 15: `DetectContentType` BUKAN deteksi file lengkap! *(terverifikasi)*

Go `net/http.DetectContentType` mengimplementasikan WHATWG MIME Sniffing: membaca **maks 512 byte** dan — dihitung dari sumber Go 1.27.4 terpasang (`net/http/internal/sniff.go`) — hanya dapat menghasilkan **31 tipe spesifik** (HTML, XML, PDF, PostScript, teks polos per BOM, ICO, BMP, GIF, WebP, PNG, JPEG, AIFF, MP3, Ogg, MIDI, AVI, WAVE, MP4, WebM, EOT, TTF, OTF, TTC, WOFF, WOFF2, GZIP, ZIP, RAR, Wasm) plus fallback. Semua kontainer ZIP (DOCX/EPUB/APK) terbaca sama: "zip". #94 memakai tabel kurasinya sendiri + pembacaan central directory.

### Jebakan 16: Tidak semua file punya magic bytes — dan satu file bisa dua format!

Teks murni (CSV, JSON, SVG, kode sumber) tidak punya tanda tangan biner; menebaknya adalah heuristik yang wajib dilabeli tebakan. Dan file **polyglot** itu nyata (GIF+ZIP, PDF+ZIP): deteksi offset-0 menemukan format pertama saja. UI #94 dilarang menyatakan "file ini adalah X" sebagai kepastian tunggal bila buktinya heuristik atau bila format kedua mungkin menempel.

### Jebakan 17: USTAR tidak bisa file >8 GiB, dan nama file TAR bukan selalu UTF-8!

Tabel format terverifikasi (`go doc archive/tar` terpasang): USTAR nama maks 256 B & ukuran uint33 (maks 8.589.934.591 B); PAX tanpa batas praktis; GNU memakai encoding biner untuk angka besar. Penulis TAR #88 wajib memilih format per header (USTAR bila muat, PAX bila perlu) — menulis USTAR membabi buta akan gagal/terpotong untuk nama panjang dan file raksasa. String USTAR/GNU adalah ASCII/binary, bukan UTF-8 bebas.

### Jebakan 18: File System Access BUKAN API universal!

`showSaveFilePicker`/`createWritable` hanya Chromium (desktop & Android terbaru); Firefox dan Safari tidak mengimplementasikan picker-nya. Merancang #90 yang *mensyaratkan* picker berarti mengunci keluar mayoritas pengguna non-Chromium. Urutan jalur keluaran §2 #90 (FSA → OPFS → Blob terbatas) adalah kontrak, bukan saran. Semua picker juga menuntut secure context + gestur pengguna.

### Jebakan 19: `zxing-wasm` dari CDN melanggar CSP situs ini — dan `full` tidak diperlukan!

`connect-src`/`script-src` situs adalah `'self'` — memuat `.wasm` decoder dari CDN akan diblokir CSP dan merusak janji offline. Self-host subpath **`reader`** saja (946.307 B mentah / 322.168 B Brotli terukur); subpath `full` (1.431.010 B) menambahkan writer yang tidak dipakai #97. `@zxing/library` dan `html5-qrcode` sama-sama mode pemeliharaan (README @zxing mengatakannya verbatim) — jangan jadikan fondasi baru.

### Jebakan 20: Memori browser tidak punya angka resmi yang bisa dikutip sembarangan!

Yang terverifikasi primer hanyalah batas Blob in-memory Chromium (2 GiB pada x64 desktop; total memori fisik ÷ 5 di platform lain) dan langit-langit arsitektural Wasm 32-bit (4 GiB). Angka "batas ArrayBuffer Safari iOS = X" yang beredar adalah pengalaman lapangan, bukan dokumen resmi (UNVERIFIED, §6.B). Karena itu spek ini menetapkan **batas produk** (anggaran byte, cap 100 MB Blob, mode pratinjau CSV) sebagai keputusan desain yang dilabeli sebagai batas tool — jangan pernah menulisnya di UI sebagai "batas browser".

---

## 6. Lampiran Verifikasi

### A. Metode & tanggal

Seluruh klaim di dokumen ini diverifikasi **7 Desember 2026** dengan metode berikut. "Registry" = `npm view` / `go list -m -versions`. "Paket terpasang" = instalasi scratch di luar repo (`~/.cache/k6-npm`) lalu membaca sumber/CHANGELOG/`.d.ts`-nya. "Probe p-k6" = modul Go 1.27.4 standar di `~/workspace/.tmp-wasm/k6-probe/`, dibangun dengan resep wasm-opt mengikat repo dan **dieksekusi di Node 24** dengan glue `wasm_exec.js` Go standar. "BCD mentah" = JSON `mdn/browser-compat-data` dari repositori resminya.

| Klaim | Metode verifikasi | Tanggal |
| :--- | :--- | :--- |
| Go **1.27.4**, TinyGo **0.45.0** (LLVM 22.1.4) | `go version`, `tinygo version` | 7 Des 2026 |
| `fflate` terbaru **0.8.4** (7 Des 2026); 0.8.3 = 16 Mei 2026 | Registry (peta `time` per versi) | 7 Des 2026 |
| fflate 0.8.4: penulisan ZIP64 streaming ditambahkan; peringatan blowup DEFLATE 1032× & saran batas `out`/filter; tanpa enkripsi | `CHANGELOG.md` + grep `password\|encrypt` pada `lib/index.d.ts` paket terpasang (nol hasil) | 7 Des 2026 |
| fflate: kelas streaming `Zip`/`Unzip`/`ZipDeflate`/`AsyncZipDeflate` + API worker ada; ESM penuh 96.369 B mentah / 20,7 KB Brotli q11 | Baca `lib/index.d.ts` + ukur `esm/index.mjs` paket terpasang | 7 Des 2026 |
| `papaparse` **5.7.1** (11 Nov 2026), unpacked 273.567 B; min 19.012 B / 6,2 KB Brotli | Registry + ukur berkas paket terpasang | 7 Des 2026 |
| Papa Parse: `worker: true`, `LocalChunkSize` 10 MB, `dynamicTyping`, auto-deteksi delimiter (`guessDelimiter`), opsi `escapeFormulae`; 5.7.1 = perbaikan keamanan (DoS kuadratik + escapeFormulae pada array/objek) | Baca sumber `papaparse.js` + `CHANGELOG.md` paket terpasang | 7 Des 2026 |
| `zxing-wasm` **3.1.8** (24 Nov 2026); API `readBarcodes(Blob \| ArrayBuffer \| Uint8Array \| ImageData, options)` | Registry + baca `dist/es/reader/index.d.ts` paket terpasang | 7 Des 2026 |
| Ukuran `zxing-wasm`: reader **946.307 B / 322.168 B Brotli**; full 1.431.010 B / 549.073 B; writer 552.758 B / 253.255 B | Ukur berkas `.wasm` paket terpasang + Brotli q11 | 7 Des 2026 |
| `@zxing/library` **0.23.0** (29 Apr 2026) mode pemeliharaan; `@zxing/browser` 0.2.1 (6 Jul 2026) | Registry + README GitHub resmi dibaca langsung ("Project in Maintenance Mode Only") | 7 Des 2026 |
| `html5-qrcode` terbaru **2.3.9** (6 Des 2026) — **koreksi riset** (riset: 2.3.8, Apr 2023) | Registry (peta `time`) + isi tarball 2.3.9 diperiksa | 7 Des 2026 |
| `file-type` **22.3.0** (29 Okt 2026), unpacked 137.028 B | Registry | 7 Des 2026 |
| `qrcode-generator` **2.0.4** (7 Agu 2025); sudah dependensi situs `^2.0.4`, diimpor lazy oleh #68 atas klik | Registry + `package.json` repo + `TotpTool.astro` baris 357–358 | 7 Des 2026 |
| `qrcode` (node-qrcode) **1.5.4** = 5 Agu 2024, tanpa rilis sesudahnya | Registry (peta `time`) | 7 Des 2026 |
| `jszip` **3.10.2** = 8 Sep 2026, setelah 3.10.1 = 2 Agu 2022 (jeda 4 tahun) | Registry (peta `time`) | 7 Des 2026 |
| `@zip.js/zip.js` **2.25.1** ada (registry diperbarui 29 Nov 2026); `tar-stream` 3.3.0 (23 Nov 2026); `js-untar` 2.0.0 berhenti 2022 | Registry | 7 Des 2026 |
| `andybalholm/brotli` terbaru **v1.3.0** — **koreksi riset** (riset menyebut 1.2.7; itu lantai keamanan GO-2026-6888, bukan versi terbaru) | `go list -m -versions` | 7 Des 2026 |
| `klauspost/compress` terbaru **v1.20.5** — **koreksi riset** (riset: 1.20.1); README zstd: *"This package is pure Go. Use `noasm` and `nounsafe`…"* | `go list -m -versions` + README di cache modul | 7 Des 2026 |
| `archive/zip`: **tanpa enkripsi** (grep sumber non-tes = 0), Store/Deflate bawaan + `Register*`, tanpa disk spanning, ZIP64 otomatis, `NonUTF8` = CP-437 tanpa transkode | `go doc archive/zip` + grep sumber Go 1.27.4 terpasang | 7 Des 2026 |
| `archive/tar`: tabel USTAR/PAX/GNU (nama 256 B/unlimited/unlimited; ukuran uint33/unlimited/uint89; Writer memilih format termudah USTAR→PAX→GNU) | `go doc archive/tar` + `go doc archive/tar.Format` pada toolchain terpasang | 7 Des 2026 |
| `DetectContentType`: WHATWG mimesniff, maks 512 byte, **31 tipe spesifik** terhitung | `go doc net/http.DetectContentType` + baca `net/http/internal/sniff.go` terpasang & hitung hasil berbeda | 7 Des 2026 |
| **Probe p-k6**: modul gzip+brotli+zstd terkompilasi **tanpa build tag khusus**; 8.967.516 B mentah → wasm-opt → **8.419.068 B mentah / 1.915.431 B Brotli q11**; 6 handler dieksekusi: round-trip benar, magic gzip `1F 8B` & zstd `28 B5 2F FD` benar, interop dua arah vs Node `zlib` cocok semua | Build + eksekusi Node 24 (dua harness: round-trip & interop silang) | 7 Des 2026 |
| Enum `CompressionFormat` WHATWG = tepat {`brotli`, `deflate`, `deflate-raw`, `gzip`}; MDN menyebut `"zstd"` (konflik dikonfirmasi) | Teks Compression Standard WHATWG + halaman konstruktor MDN, keduanya dibaca langsung | 7 Des 2026 |
| BarcodeDetector: Chrome desktop 88 parsial (ChromeOS/macOS), Chrome Android 83, Edge 83 parsial (macOS), **Firefox tidak**, **Safari 17 di belakang flag**, status eksperimental | JSON BCD mentah `api/BarcodeDetector.json` (mdn/browser-compat-data) | 7 Des 2026 |
| Enum `BarcodeFormat` spek WICG = 14 nilai termasuk `unknown` (13 format terdeteksi) | Teks spek Shape Detection (wicg.github.io) dibaca langsung | 7 Des 2026 |
| Kapasitas QR byte-mode v40: **L 2.953 / M 2.331 / Q 1.663 / H 1.273** (batas persis: 2.953 muat, 2.954 gagal; 1.273 muat, 1.274 gagal) | **Dibuktikan empiris** dengan `qrcode-generator` 2.0.4 milik situs (pencarian biner + uji batas di Node) | 7 Des 2026 |
| Tool pembanding §4: #57 hash file tunggal (crypto-lite); #64 multi-varian base untuk teks/file kecil ≤25 MB; #79 delimiter teks tempel (JS); #84 tabel Markdown dari CSV kecil (JS); #35 Markdown→PDF; #68 QR lazy qrcode-generator | Registry `src/content/tools/*.json` + inspeksi komponen | 7 Des 2026 |
| CSP situs: `'wasm-unsafe-eval'` ada, `worker-src 'self' blob:`, `connect-src 'self'` (zxing wajib self-host), `/wasm/*` immutable + `application/wasm`; tanpa perubahan untuk kategori ini | Baca `public/_headers` | 7 Des 2026 |

**Koreksi atas riset (ringkasan):** (1) fflate 0.8.3 → **0.8.4** (rilis 7 Des 2026, sesudah riset selesai — riset benar pada tanggalnya); (2) brotli "≥1.2.7" → terbaru **v1.3.0**; (3) klauspost/compress 1.20.1 → **v1.20.5**, plus klarifikasi versi modul ≠ versi format zstd; (4) html5-qrcode 2.3.8 → **2.3.9** (6 Des 2026, rilis pemeliharaan); (5) zxing-wasm reader "~1,04 MiB" → terukur **946.307 B mentah / 322.168 B Brotli**; (6) DetectContentType "±25–30 tipe" → **31 tipe spesifik** terhitung dari sumber; (7) UNVERIFIED riset #1 (ukuran modul gabungan) **terselesaikan** oleh probe p-k6 untuk cakupan #87 (8.419.068 B / 1.915.431 B Brotli, zstd berjalan); (8) UNVERIFIED riset #9 (BarcodeDetector Safari) **terselesaikan** dari BCD primer: Safari 17 di belakang flag; (9) pembingkaian #64 di riset §18 sebagai tool teks murni **dikoreksi** oleh registry: ia menerima file kecil ≤25 MB (§4.B).

### B. Daftar UNVERIFIED (tidak boleh dikutip sebagai fakta)

| Butir | Status | Yang akan menyelesaikannya |
| :--- | :--- | :--- |
| Batas memori/ArrayBuffer **persis** per browser, khususnya Safari iOS | **Tidak ada angka resmi terkini.** Yang terverifikasi primer hanya batas Blob in-memory Chromium (2 GiB x64 desktop; RAM÷5 platform lain) dari riset. | Dokumen resmi vendor bila diterbitkan. Sampai itu, batas produk spek ini dilabeli sebagai batas tool (§5.20). |
| Benchmark head-to-head Papa Parse vs `encoding/csv`-Wasm pada file 100 MB+ | **Tidak ditemukan publikasi primer.** Keputusan #91–#93 bertumpu pada fitur & ukuran, bukan klaim kecepatan. | Benchmark sendiri pada tahap implementasi bila klaim performa dibutuhkan. |
| Jumlah tipe **persis** yang didukung `file-type` 22.3.0 | **Tidak dinyatakan resmi sebagai satu angka** (README mendaftar ekstensi, bukan hitungan tipe). | Membaca daftar detektor di sumber paket — tidak dibutuhkan karena #94 memakai tabel sendiri. |
| Versi Safari/Firefox **persis** tempat Brotli Compression Streams pertama dikirim | **Sumber sekunder konflik** (riset §4). Fakta yang konsisten: bukan Chrome/Edge; feature-detect menutup kebutuhan angka ini. | BCD per-format bila datanya diterbitkan terpisah. |
| Ukuran bundle **persis** JSZip (min/gzip) dan angka performa head-to-head vs fflate | **Tidak terverifikasi dari sumber primer.** Tidak dibutuhkan: keputusan #86 bertumpu pada streaming/ZIP64/pemeliharaan. | Pengukuran bundler sendiri bila JSZip dipertimbangkan lagi. |
| Kematangan `creatorKoo/zipcrypt` dan tanggal rilis terakhir `alexmullins/zip`/`yeka/zip` | **Tidak terverifikasi penuh**; diperlakukan sebagai tidak terawat berdasarkan ketiadaan bukti sebaliknya. | Audit repositori menyeluruh — hanya bila keputusan §7.3 berubah. |
| Ukuran graf chunk **produksi final** per tool (fflate per-fitur, Papa di Worker, comp-core produksi, zxing reader) pada build Astro nyata | **Sebagian terukur:** berkas pustaka & probe terukur (§6.A); total graf build bergantung bundler/tree-shaking. | Ukur dari `dist` pada tahap implementasi (pola kategori sebelumnya). |
| Perilaku `escapeFormulae` Papa Parse pada semua varian awalan OWASP (termasuk full-width) | **Opsi terverifikasi ada; cakupan variannya belum diuji satu per satu.** | Tes vektor §3.C pada tahap implementasi; lengkapi manual bila ada varian yang lolos. |

---

## 7. Keputusan Terbuka untuk Pemilik

1. **Pembagian engine: 10 tebakan master plan dibantah, #87 menjadi hybrid, #97 diperhalus.** Master plan menebak Go ×6, TinyGo ×5, JS ×1. Bukti: tidak ada tool yang memakai TinyGo, tidak ada tool yang memakai Go sebagai engine utama, dan satu-satunya modul Go adalah *fallback* #87. Keputusan yang diminta: **setujui perubahan kolom engine master plan** untuk #86–#97 (perubahan master plan sendiri dilakukan pada tahap adaptasi, bukan di dokumen ini).
2. **Gate ukuran modul `comp-core` (fallback #87).** Terukur pada probe representatif: **8.419.068 B mentah / 1.915.431 B Brotli** — melampaui pakem umum modul Go standar repo (<5 MB) tetapi jauh di bawah batas keras 25 MiB, dan hanya dimuat lazy di halaman #87 saat jalur platform tidak tersedia. Usulan spek: **gate per-modul 10 MiB mentah** (preseden gate per-modul: pdf-core 21 MiB, dev-openapi 25 MiB). Keputusan yang diminta: **setujui gate per-modul ini** — alternatifnya adalah membuang zstd dari v1, yang menghilangkan satu-satunya format yang tidak bisa dilayani cara lain.
3. **ZIP berenkripsi di #86 v1: TIDAK didukung (usulan spek).** Baik fflate maupun `archive/zip` tidak punya enkripsi; satu-satunya kandidat JS terverifikasi yang mendukung AES adalah `@zip.js/zip.js` 2.25.1 (paket unpacked 8.742.222 B; ukuran bundle subset belum terukur), dan fork Go-nya alpha/tidak terawat. Usulan: v1 **tanpa enkripsi** — entri terenkripsi terdeteksi dan dilaporkan jujur sebagai tidak didukung. Keputusan yang diminta: **setujui penundaan ini**, atau minta evaluasi `@zip.js/zip.js` sebagai pekerjaan terpisah dengan audit ukuran & keamanan.
4. **Batas produk CSV #91.** Spek menetapkan: parse streaming hingga **200 MB**, model penuh di Worker, dan **mode pratinjau** berlabel jujur bila model melampaui anggaran memori. Angka-angka ini adalah batas produk (bukan klaim batas browser, §5.20). Keputusan yang diminta: **setujui 200 MB + mode pratinjau** — atau tetapkan angka lain; yang tidak boleh adalah tanpa batas tertulis.
5. **Ukuran tabel magic #94: 40 format di v1 (usulan spek).** Rentang riset 30–60; 40 mencakup semua format yang realistis ditemui pengguna umum plus pembedaan kontainer ZIP, dengan biaya data hanya beberapa KB. Keputusan yang diminta: **setujui 40** — menambah ke 60 berarti format yang semakin langka dengan biaya kurasi & uji vektor per format.
6. **Kamera langsung di #97 v1: IKUT (usulan spek).** Dekode dari file gambar saja akan jauh lebih sederhana, tetapi pemindaian kamera adalah ekspektasi utama tool scanner; biayanya adalah UX izin + loop dekode, bukan ukuran (decoder yang sama dipakai kedua mode). Keputusan yang diminta: **setujui kamera + file di v1**, keduanya di belakang gestur eksplisit dan aturan presentasi hasil §2 #97.
7. **Ambang fallback Blob #90: 100 MB (usulan spek).** Di browser tanpa File System Access maupun OPFS yang dapat dipakai, penggabungan di atas ±100 MB berisiko OOM di perangkat seluler; spek memilih menolak dengan penjelasan daripada mencoba dan crash. Keputusan yang diminta: **setujui ambang 100 MB** sebagai batas produk yang ditampilkan apa adanya di UI.
