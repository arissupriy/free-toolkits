# Rencana Kategori 6 — Arsip, File, Biner & CSV (Tool #86–#97)

Sumber konsep: `docs/concepts/kategori-6/spec.md` (spesifikasi
produksi Kategori 6, **ditulis oleh Muse** 2026-12-07 — bukan
hasil filing unggahan pemilik; commit `743d554`). Dokumen itu
adalah Single Source of Truth untuk versi pustaka, 20 jebakan
anti-halusinasi, arsitektur tanpa TinyGo + satu modul Go fallback,
kontrak worker, anggaran byte, dan resolusi overlap. File ini
hanya mencatat DELTA adaptasi ke sistem free-toolkits — dan
keputusan adopsi atas §7 konsep (yang diminta pemilik dengan
perintah "mulai kerjakan", 2026-12-07, mengikuti preseden
Kategori 4 dan 5).

## Status verifikasi (2026-12-07 — dilakukan penulis konsep)

Seperti Kategori 4 dan 5, konsep Kategori 6 **sudah lahir
terverifikasi**: setiap klaim versi, API, dan kompatibilitas
dibuktikan penulis konsep terhadap sumber primer (`npm view`,
`go list -m -versions`, `go doc` dan sumber Go 1.27.4 terpasang,
teks spesifikasi WHATWG Compression, data BCD mentah
mdn/browser-compat-data, paket npm terpasang yang dibaca
sumbernya) — plus **probe build Go→Wasm p-k6 yang dieksekusi di
Node** — metodenya tercatat di konsep §6. Perencanaan ini TIDAK
mengulang verifikasi itu; tugasnya adalah mencatat hasilnya
sebagai pin dan meneruskan item yang masih UNVERIFIED ke sprint
yang tepat. Toolchain terpasang: **Go 1.27.4**, **TinyGo 0.45.0**
(tidak dipakai kategori ini, delta 06-05).

### Versi terpin (dari konsep §1.C — HANYA versi ini yang boleh dipakai)

| Pustaka | Versi terpin | Peran |
| :--- | :--- | :--- |
| Go (toolchain) | **1.27.4** | Toolchain modul fallback `comp-core` (#87) |
| `fflate` | **0.8.4** (7 Des 2026 — penulisan ZIP64 streaming; <0.8.3 rentan DoS ZIP64) | #86 ZIP buat/bongkar; lapisan .gz #88; central directory #94 |
| `papaparse` | **5.7.1** (11 Nov 2026; min 19.012 B / 6,2 KB Brotli) | #91, #92, #93 (mode `worker: true` + chunk streaming) |
| Compression Streams API | Enum WHATWG tepat 4: **`brotli`, `deflate`, `deflate-raw`, `gzip`** | Jalur utama #87 (feature-detect per format) |
| `github.com/andybalholm/brotli` | **v1.3.0** (terbaru; v1.2.7 adalah lantai keamanan GO-2026-6888, BUKAN versi terbaru) | Fallback Brotli #87 di `comp-core` |
| `github.com/klauspost/compress` | **v1.20.5** (versi MODUL; paket `zstd`-nya mengimplementasikan format Zstandard **RFC 8878** — Jebakan 3) | Zstd #87 di `comp-core` (satu-satunya jalur zstd) |
| `zxing-wasm` | **3.1.8** (24 Nov 2026); subpath `reader` saja: **946.307 B mentah / 322.168 B Brotli** | Fallback decoder #97 (lazy, self-host) |
| BarcodeDetector | API platform eksperimental; enum spek 13 format + `unknown` | Jalur cepat #97 bila benar-benar tersedia |
| `qrcode-generator` | **2.0.4** — **sudah dependensi situs** (dipakai #68) | #96 (komponen render bersama dengan #68) |

**Terverifikasi tapi TIDAK dipakai di v1** (jangan diimpor tanpa
alasan): `jszip` 3.10.2 (satu rilis setelah jeda 4 tahun; model
memori utuh — Jebakan 4); `@zxing/library` 0.23.0 +
`@zxing/browser` 0.2.1 (README resmi: mode pemeliharaan);
`html5-qrcode` 2.3.9 (rilis pemeliharaan 6 Des 2026; tetap mode
pemeliharaan sejak 2023); `file-type` 22.3.0 (berorientasi Node,
cakupan berlebihan untuk #94); `@zip.js/zip.js` 2.25.1
(satu-satunya kandidat ZIP AES terverifikasi — ditunda bersama
keputusan enkripsi, delta 06-07); fork ZIP AES Go
(`alexmullins/zip`, `yeka/zip`, `creatorKoo/zipcrypt` — alpha/
tidak terawat); `tar-stream` 3.3.0 (berorientasi stream Node).

### Bukti ukuran probe (konsep §3.A — bukti keputusan arsitektur)

Probe **p-k6** (Go 1.27.4 standar, resep wasm-opt mengikat repo,
Brotli q11, 7 Des 2026): modul representatif `comp-core`
(dispatcher `syscall/js` + gzip stdlib + Brotli v1.3.0 + Zstd
klauspost v1.20.5, compress+decompress) = **8.419.068 B mentah /
1.915.431 B Brotli** pasca-`wasm-opt -Os`, dan **keenam handler
dieksekusi di Node 24**: round-trip benar, magic gzip `1F 8B` &
zstd `28 B5 2F FD` benar, interop dua arah vs Node `zlib` cocok
semua. Fakta build yang mengikat: modul terkompilasi **tanpa
build tag khusus** — assembly klauspost ter-gate amd64/arm64
sehingga `GOOS=js GOARCH=wasm` otomatis mengambil jalur pure-Go;
tag `noasm`/`nounsafe` adalah opsi penonaktifan, bukan syarat.
Catatan metodologi jujur: p-k6 adalah modul **representatif**,
bukan modul produksi final (protokol Worker produksi + chunk
streaming menambah sedikit) — margin ke gate delta 06-06 adalah
±1,58 MB, dan aturan *size probe first* tetap mengikat di ARC-2.

### TIDAK TERVERIFIKASI (dari konsep §6.B — jangan dikutip sebagai fakta)

- **Batas memori/ArrayBuffer persis per browser, khususnya
  Safari iOS** — tidak ada angka resmi terkini. Yang terverifikasi
  primer hanya batas Blob in-memory Chromium (2 GiB x64 desktop;
  RAM÷5 platform lain) dan langit-langit Wasm 32-bit (4 GiB).
  Konsekuensi: semua batas kategori ini adalah **batas produk
  yang dilabeli sebagai batas tool** di UI — tidak pernah ditulis
  sebagai "batas browser" (Jebakan 20).
- **Benchmark head-to-head Papa Parse vs `encoding/csv`-Wasm
  pada file 100 MB+** — tidak ada publikasi primer. Keputusan
  #91–#93 bertumpu pada fitur & ukuran, bukan klaim kecepatan;
  tidak ada klaim performa CSV yang boleh ditulis di UI/commit.
- **Jumlah tipe persis `file-type` 22.3.0** — tidak dinyatakan
  resmi sebagai satu angka; tidak dibutuhkan (#94 memakai tabel
  sendiri).
- **Versi Safari/Firefox persis** tempat Brotli Compression
  Streams pertama dikirim — sumber sekunder konflik; feature-
  detect menutup kebutuhan angka ini.
- **Ukuran bundle persis JSZip** dan performa head-to-head vs
  fflate — tidak terverifikasi primer; tidak dibutuhkan.
- **Kematangan `creatorKoo/zipcrypt` dan tanggal rilis terakhir
  `alexmullins/zip`/`yeka/zip`** — diperlakukan sebagai tidak
  terawat berdasarkan ketiadaan bukti sebaliknya; hanya diaudit
  bila keputusan delta 06-07 berubah.
- **Ukuran graf chunk produksi final per tool** (fflate per-fitur,
  Papa di Worker, `comp-core` produksi, zxing reader) pada build
  Astro nyata — berkas pustaka & probe sudah terukur; total graf
  build wajib **diukur dari `dist`** di sprint yang bersangkutan.
- **Cakupan `escapeFormulae` Papa Parse pada semua varian awalan
  OWASP** (termasuk full-width `＝＋－＠`) — opsi terverifikasi
  ada; cakupannya wajib diuji satu per satu di ARC-4 (Jebakan 10)
  dan dilengkapi manual bila ada varian yang lolos.

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Konsep sudah memakai nama
   free-toolkits (ditulis oleh Muse untuk repo ini) — tidak ada
   masalah nama seperti Kategori 3/12. UI Bahasa Indonesia. File
   konsep dicatat di commit `743d554` (bukan salinan verbatim
   unggahan — tidak ada sha256 filing seperti Kategori 12).
2. **Tanpa React.** Semua UI diimplementasikan sebagai komponen
   `.astro` + TypeScript vanilla, mengikuti pola Kategori 3
   (`CodePane`, `DiagnosticsPanel`), Kategori 4
   (`src/components/crypto/`), dan Kategori 5
   (`src/components/text/`). Komponen bersama kategori ini
   tinggal di **`src/components/files/`** (konsep §3.B). Delta
   yang sama dengan Kategori 2 (delta 2), 3 (delta 2), 12
   (delta 2), 4 (delta 04-02), 5 (delta 05-02).
3. **Kategori baru "Arsip, File, Biner & CSV".** Slug dihitung
   `categorySlug()` di `src/lib/categories.ts` dari nama tampil
   tersebut → **`arsip-file-biner-csv`** (sesuai konsep §1.A;
   diverifikasi dengan menjalankan fungsi yang sama: koma dan
   `&` menjadi pemisah, tanpa sisa karakter). Gradien kategori
   baru ditambahkan ke `CATEGORY_GRADIENTS` untuk nama registri
   tersebut: pasangan yang diusulkan tabel konsep untuk kunci
   lama "Arsip & CSV" (**`#f59e0b → #ea580c`**) **tidak dapat
   dipakai** — pasangan itu sudah menjadi `TOOL_GRADIENTS` milik
   `ico-to-png`, dan kunci "Arsip & CSV" bukan nama registri
   kategori ini. Pasangan yang diadopsi: **amber-500 →
   amber-700 `#f59e0b → #b45309`** — terverifikasi programatik
   (7 Des 2026) **berbeda dari seluruh 122 pasangan unik** yang
   sudah tercatat di `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS`.
   Entri `CATEGORY_INTROS` baru (2 paragraf, Bahasa Indonesia).
   **12 pasang `TOOL_GRADIENTS` baru** (delta 06-20) — semuanya
   terverifikasi programatik berbeda satu sama lain dan dari
   semua pasangan lama. Duplikat lama yang sudah diketahui
   (base64-to-image ↔ merge-pdf; gradien kategori Matematika ↔
   exif-viewer; gradien kategori Kriptografi/Hash & Crypto ↔
   sha256-hash) **di luar scope kategori ini — jangan disentuh,
   jangan ditambah**.
4. **Roadmap tetap 171 tools / 12 kategori.** Kategori 6 mengisi
   #86–#97 yang selama ini berstatus "plan" di master plan;
   tidak ada kategori baru dihitung. Baris #86–#97 di
   `docs/plans/MASTER-171-TOOLS.md` diperbarui: kolom engine
   untuk 12 tool (delta 06-05) + catatan konsep di header seksi.
   Status semua tool tetap "plan" pada tahap perencanaan ini.
5. **Perubahan kolom engine master plan: 6 tebakan Go dan 5
   tebakan TinyGo DIBANTAH; #87 menjadi Hybrid; #97 diperhalus
   menjadi Hybrid JS (keputusan §7.1 konsep, DIADOPSI).**
   Master plan menebak Go untuk #86, #87, #88, #91, #92, #93;
   TinyGo untuk #89, #90, #94, #95, #96; JS untuk #97. Bukti
   penulis konsep (konsep §3.A) membantah 10 tebakan penuh:
   **#86** (fflate streaming + ZIP64 0.8.4 hanya ±20 KB Brotli;
   `archive/zip` MB-an dan sama-sama tanpa enkripsi),
   **#88** (format TAR = header 512 byte yang tabelnya
   terverifikasi dari `go doc` terpasang — cukup diimplementasikan
   streaming di JS), **#89** (pekerjaan DOM/`Blob.slice`/
   `DataView` murni), **#90** (kuncinya I/O streaming FSA/OPFS/
   WebCrypto, bukan komputasi), **#91/#92/#93** (`encoding/csv`
   tanpa auto-delimiter/header-object/mode worker; Papa Parse
   min hanya 19.012 B), **#94** (`DetectContentType` Go hanya
   31 tipe spesifik/512 byte dari sumber terpasang — lebih
   sedikit dari tabel kurasi tool sendiri), **#95**
   (`FileReader.readAsDataURL` adalah API platform untuk persis
   pekerjaan ini), **#96** (`qrcode-generator` 2.0.4 sudah
   dependensi situs dan kapasitasnya dibuktikan empiris).
   **#87 menjadi Hybrid**: Compression Streams platform melayani
   gzip/deflate (dan Brotli bila ada) secara gratis; satu-satunya
   modul Go kategori ini (`comp-core`) hanya *fallback* — Brotli
   bila platform absen, Zstd selalu, gzip/deflate bila platform
   absen total. **#97 diperhalus menjadi Hybrid JS**:
   BarcodeDetector absen di Firefox, di belakang flag di Safari,
   dan di Chrome desktop hanya ChromeOS/macOS (BCD terverifikasi)
   — fallback `zxing-wasm` wajib, bukan opsional. **Tidak ada
   tool yang memakai TinyGo dan tidak ada tool yang memakai Go
   sebagai engine utama di kategori ini.** Yang diubah di master
   plan: seluruh 12 baris #86–#97 (#86 JS, #87 Hybrid, #88–#96
   JS, #97 Hybrid JS).
6. **Gate ukuran `comp-core`: gate per-modul 10 MiB mentah
   (keputusan §7.2 konsep, DIADOPSI).** `wasm/tools/comp-core/
   tool.json` mengikuti pola modul Go repo yang ada:
   `{"compiler": "go", "domain": true, "exec": "__compCoreExec",
   "gateMiB": 10, "wasmOpt": "Os"}` — mekanisme `gateMiB` di
   `scripts/build-wasm.mjs` sudah generik (dipakai pdf-core
   21 MiB dan dev-schema 18 MiB) dan meng-assert gate per modul
   di atas batas generik 25 MiB Cloudflare; tidak ada perubahan
   mekanisme yang dibutuhkan, hanya entri tool baru. Probe
   representatif terukur 8.419.068 B mentah (margin ±1,58 MB).
   **Aturan *size probe first* (mengikat, pelajaran
   DEV-4/SEC-3/CRY-3):** kerangka modul produksi (dispatcher +
   handler gzip/brotli/zstd compress+decompress + protokol
   Worker produksi) dibangun dan diukur **dahulu** di ARC-2
   sebelum UI #87 dibangun; bila gate gagal, **STOP + eskalasi
   ke pemilik** — jangan pernah melonggarkan gate sendiri,
   membuang zstd, atau menurunkan kualitas diam-diam.
   Alternatif yang ditolak bersama keputusan ini: membuang zstd
   dari v1 (menghilangkan satu-satunya format yang tidak dapat
   dilayani cara lain). Untuk aset JS lazy (fflate per-fitur,
   Papa Parse, zxing reader): ukuran chunk **wajib diukur dari
   `dist`** dan dicatat di sprint yang bersangkutan.
7. **ZIP berenkripsi DITUNDA dari v1 (keputusan §7.3 konsep,
   DIADOPSI).** Baik fflate maupun `archive/zip` tidak punya
   enkripsi (grep sumber terpasang: nol — Jebakan 2); satu-satunya
   kandidat JS terverifikasi yang mendukung AES adalah
   `@zip.js/zip.js` 2.25.1 (unpacked 8.742.222 B; ukuran bundle
   subset belum terukur) dan fork Go-nya alpha/tidak terawat.
   Perilaku v1 yang mengikat: **tidak ada pembuatan ZIP
   berpassword; entri terenkripsi terdeteksi dari flag-nya dan
   dilaporkan jujur sebagai "tidak didukung di v1"** — bukan
   gagal diam-diam. Evaluasi `@zip.js/zip.js` hanya sebagai
   pekerjaan terpisah dengan audit ukuran & keamanan, atas
   keputusan pemilik baru.
8. **Batas produk CSV #91: cap 200 MB + mode pratinjau
   (keputusan §7.4 konsep, DIADOPSI).** File hingga **200 MB**
   diparse streaming (Papa Parse `worker: true` + chunk); bila
   model parse penuh akan melampaui anggaran memori Worker, tool
   beralih ke **mode pratinjau** (statistik + N baris pertama +
   filter hanya atas pratinjau) dengan **label jujur bahwa ini
   pratinjau**. Angka ini adalah batas produk yang ditampilkan
   apa adanya di UI — **dilarang** menuliskannya sebagai batas
   browser (Jebakan 20). Yang tidak boleh: tanpa batas tertulis.
9. **Tabel magic #94: 40 format di v1 (keputusan §7.5 konsep,
   DIADOPSI).** Rentang riset 30–60; 40 mencakup format yang
   realistis ditemui pengguna umum (gambar, audio, video, arsip,
   dokumen, font, executable) plus pembedaan kontainer ZIP
   (DOCX/XLSX/PPTX/EPUB/APK/JAR/ODF lewat central directory
   fflate), dengan biaya data hanya beberapa KB di
   `src/data/magic-signatures.ts`, terkunci uji vektor per
   format. **Disclaimer permanen yang tidak dapat ditutup**
   (konsep §4.F): *"Deteksi tipe bukan jaminan keamanan — tool
   ini mengidentifikasi format, bukan memindai malware."*
   Dilarang skor/warna ala antivirus dan klaim aman/berbahaya
   dalam bentuk apa pun.
10. **Kamera langsung #97 MASUK v1 (keputusan §7.6 konsep,
    DIADOPSI).** Dua mode — dari file gambar dan dari kamera —
    keduanya di belakang **gestur eksplisit**; kamera memakai
    `getUserMedia({ video: { facingMode: 'environment' } })`,
    loop dekode ter-throttle, dan semua track dihentikan saat
    selesai/pindah halaman. Biaya kamera adalah UX izin + loop
    dekode, bukan ukuran (decoder yang sama dipakai kedua mode).
    Aturan presentasi hasil konsep §2 #97 mengikat penuh
    (delta 06-15e).
11. **Ambang fallback Blob #90: 100 MB (keputusan §7.7 konsep,
    DIADOPSI).** Jalur keluaran join berjenjang dan **mengikat**
    (Jebakan 18): (1) File System Access `showSaveFilePicker()`
    → `createWritable()` streaming ke disk (Chromium saja);
    (2) **OPFS** sebagai staging bila picker tidak tersedia;
    (3) fallback Blob bertumpuk **hanya untuk total ≤100 MB**
    dengan peringatan batas memori — di atas itu UI menyatakan
    browser ini tidak dapat menggabungkan sebesar itu tanpa
    File System Access/OPFS. Ambang ini batas produk yang
    ditampilkan apa adanya. Merancang #90 yang *mensyaratkan*
    picker dilarang (mengunci keluar mayoritas non-Chromium).
12. **Anggaran byte adalah kontrak lintas tool (konsep §1.B.4 +
    §3.B, DIADOPSI apa adanya).** Konstanta bersama di
    `src/lib/file-pipeline/`: maks **5.000 entri** per arsip;
    maks **1 GiB terdekompresi per entri**; maks **2 GiB total
    terdekompresi** per operasi; rasio agregat **>100:1**
    memunculkan peringatan keras (bukan pemblokiran) tetapi
    anggaran byte tetap menghentikan proses. Berlaku untuk #86,
    #87 (dekompresi), #88 — dan **dihitung dari byte aktual yang
    mengalir saat streaming**; field ukuran di header arsip
    adalah data penyerang dan tidak pernah dipercaya
    (Jebakan 5). Pelanggaran anggaran menghentikan stream dengan
    kode error ter-pin `OUTPUT_BUDGET_EXCEEDED` dan penjelasan
    yang dapat ditampilkan ke pengguna. Arsip di dalam arsip
    **tidak** dibuka otomatis (kedalaman rekursi 0).
13. **Komponen workspace file bersama dibangun di atas pola yang
    sudah ada (adaptasi codebase).** Fondasi ARC-1:
    `src/components/ui/UniversalDropzone.astro` +
    `Dropzone.astro` yang sudah ada adalah titik awal dropzone
    (jangan membangun dropzone ketiga dari nol); pola antrean
    file + status per file meniru `GenericImageTool.astro`
    (Kategori 1) dan `PdfTool.astro` (Kategori 2); komponen baru
    kategori ini di `src/components/files/`: antrean file bersama,
    bilah progres + tombol **Batal**, daftar isi arsip, grid CSV
    tervirtualisasi, hex grid, kartu hasil pindai. Helper bersama
    di `src/lib/file-pipeline/` (`types.ts`, anggaran byte
    delta 06-12, sanitasi nama unduhan, **helper stream-ke-
    unduhan berjenjang FSA → OPFS → Blob** yang dipakai #86/#88/
    #90/#92/#93) dan `src/lib/csv-pipeline/` (konfigurasi Papa
    bersama, deteksi encoding/delimiter, sanitasi formula
    ekspor). Setiap tool adalah workspace utuh (konsep §1.B.5) —
    bukan form upload tunggal.
14. **Arsitektur worker mengikuti konsep §3.B apa adanya:**
    `archive-worker.ts` (#86/#88: fflate async + parser TAR +
    daftar isi), `comp-core-worker.ts` FIFO untuk modul Go #87
    (**pola `pdf-worker.ts`** — modul Go standar memakai glue
    `wasm_exec.js` Go; **jangan campur dengan glue TinyGo**),
    `csv-worker.ts` (#91/#92/#93: Papa Parse `worker: true` di
    dalamnya + model data & filter), `scanner-worker.ts` (#97
    dekode file; loop kamera boleh di worker yang sama atau
    terpisah mengikuti pola yang terbukti). Semua operasi panjang
    **dapat dibatalkan** (terminate + respawn adalah fallback
    keras, preseden pdf-core); progres dilaporkan per chunk.
    Kontrak modul Go mengikuti pola modul Go standar yang ada:
    `__compCoreExec(jobId, action, framedBytes, optionsJson)` →
    `{ ok, data?, mimeType?, metaJson?, code?, error? }` dengan
    kode error ter-pin per aksi (`OUTPUT_BUDGET_EXCEEDED`,
    `UNSUPPORTED_FORMAT`, `CORRUPT_STREAM`).
15. **Resolusi overlap konsep §4 (DIADOPSI penuh).** Prinsip:
    tool yang sudah live tidak diduplikasi; tool Kategori 6
    melakukan hal yang berbeda dan saling menautkan.
    (a) **#57 vs #90/#89:** hash & verdict satu file utuh tetap
    milik #57; #90 hanya punya manifest hash multi-part sebagai
    fitur internal join (bukan halaman checksum umum) dan
    menautkan #57; #89 **tidak** menghitung hash di v1 —
    menampilkan info file dasar + tautan ke #57 dan #94.
    (b) **#64 vs #95:** semua varian base (32/58/85/Z85) untuk
    teks & file kecil ≤25 MB tetap milik #64; #95 hanya Base64
    murni + **Data URI** (MIME dari deteksi #94 bila tipe tak
    dikenal — tautan silang, bukan duplikasi tabel) + file besar
    chunked + unduh `.b64`. Keduanya saling menautkan dengan
    label yang membedakan skala & format.
    (c) **#68 vs #96:** satu pustaka, **satu komponen render QR
    bersama** — #96 mengekstrak/memakai pola render #68
    (SVG/PNG + unduhan, impor lazy atas aksi pengguna); perilaku
    #68 tidak berubah. #96 **dilarang membuat payload
    `otpauth://`**; tautan silang dua arah (#68 → QR umum di #96,
    #96 → QR 2FA di #68).
    (d) **#79 vs #91/#92/#93:** teks tempel kecil tetap #79;
    begitu input adalah *file* atau melebihi tempel kecil, itu
    wilayah #91–#93 — aturan routing ini ditulis di UI kedua
    sisi (tautan dua arah).
    (e) **#84 vs #91/#92:** #84 tidak menambah viewer/filter/
    dedupe file besar; #91/#92 tidak mengekspor Markdown;
    tautan dua arah ("Jadikan tabel Markdown di #84" / "Buka
    sebagai CSV besar di #91").
    (f) **#151–#171 vs #94:** tidak ada duplikasi fungsi (audit
    Kategori 12 adalah artefak teks); batas mengikatnya adalah
    arah sebaliknya — #94 bukan pemindai malware (delta 06-09).
    (g) **#35 vs #86/#88:** PDF di dalam arsip hanya **diunduh
    apa adanya** per entri; #86/#88 dilarang merender,
    mengekstrak teks, atau mengonversi PDF.
    (h) **Hasil pindai #97 tidak pernah ditindaklanjuti
    otomatis** (konsep §1.B.7 + Jebakan 9): tidak ada
    auto-navigasi URL, tidak ada auto-sambung Wi-Fi; URL
    ditampilkan utuh apa adanya (punycode mencurigakan terlihat);
    `javascript:`/`data:` tidak pernah menjadi tautan aktif;
    tindakan hanya lewat klik eksplisit pada tombol yang
    menampilkan tujuannya.
16. **CSP digabung, bukan diganti (konsep §1.D.6 terverifikasi
    dari `public/_headers`).** `script-src` sudah memuat
    `'wasm-unsafe-eval'` (instansiasi `zxing-wasm` dan
    `comp-core` sah), `worker-src 'self' blob:` (worker async
    fflate dan worker Blob Papa Parse sah), `connect-src 'self'
    blob: data:` — konsekuensinya **`zxing-wasm` wajib self-host**
    (Jebakan 19; tidak boleh CDN) dan `/wasm/*` sudah immutable +
    `application/wasm`. **Tidak ada perubahan CSP dan tidak ada
    pengecualian per-halaman seperti #171** untuk kategori ini.
    `getUserMedia` tidak membutuhkan perubahan CSP. Beranda &
    katalog tetap 0-Wasm; kedua aset Wasm kategori ini
    (`comp-core`, zxing reader) hanya dimuat lazy di halaman
    tool-nya masing-masing.
17. **Privasi file (konsep §1.B.1–2, mengikat).** File pengguna
    **TIDAK PERNAH disimpan dan TIDAK PERNAH di-log**: tidak ada
    localStorage/IndexedDB yang membawa isi atau nama file, tidak
    ada telemetri. Satu-satunya pengecualian yang diakui: **OPFS
    pada #90 adalah *staging* hasil yang dibuat pengguna secara
    eksplisit** dan dapat dihapus dari UI — bukan penyimpanan
    diam-diam. Riwayat pindai #97 hanya di memori halaman (hilang
    saat pindah halaman). Nama file adalah data tak tepercaya:
    selalu dirender sebagai teks (`textContent`), tidak pernah
    `innerHTML`, dengan isolasi bidi (U+202E dapat membalik
    tampilan ekstensi — Jebakan 6); nama unduhan selalu basename
    tersanitasi. SVG dari dalam arsip tidak pernah di-inline ke
    DOM — unduh, atau tampilkan via `<img>` saja.
18. **JobDock / bg-jobs: di luar scope kategori ini (keputusan
    adaptasi).** Registry bg-jobs (`window.__freeJobs`) V1 hanya
    mencakup tool image-pipeline; pekerjaan arsip/CSV Kategori 6
    berjalan di worker domainnya sendiri dengan progres + batal
    **di dalam halaman** (delta 06-14) dan tidak didaftarkan ke
    JobDock. Memperluas bg-jobs ke domain file adalah pekerjaan
    V2 tersendiri — bukan diam-diam di tengah sprint kategori
    ini. Konsekuensi yang diakui jujur: menutup tab di tengah
    ekstraksi/kompresi menghentikan pekerjaan itu (sama seperti
    batas V1 yang sudah tercatat untuk domain non-gambar).
19. **Toolchain & gotcha build carry-over dari Kategori 2/3/4.**
    Modul Go standar (`comp-core`) dibangun dengan resep
    mengikat repo: Go build `-trimpath -ldflags="-s -w"` lalu
    `wasm-opt -Os` dengan flag fitur eksplisit
    (`--enable-sign-ext --enable-mutable-globals
    --enable-nontrapping-float-to-int --enable-bulk-memory`).
    **JANGAN PERNAH `--all-features`** (merusak wasm Go). Tidak
    ada modul TinyGo di kategori ini — resep TinyGo tidak
    berlaku. `GOTMPDIR="$HOME/.cache/go-tmp"` wajib sebelum
    perintah Go apa pun (`/tmp` VM hanya 512 MB tmpfs). PATH
    toolchain (`~/.local/toolchains/`) wajib sebelum
    `npm run build`. `astro check` menggantung di VM ini —
    `astro build` adalah gerbangnya. Hash Wasm berubah antar
    build (non-deterministik): `src/generated/wasm-manifest.json`
    hasil rebuild wajib ikut di-commit sprint yang bersangkutan.
20. **Slug final 12 tool + gradien (DIADOPSI dari usulan konsep
    §2; audit programatik 7 Des 2026).** Seluruh 12 slug konsep
    terverifikasi **bebas** di registry saat ini (114 entri
    `src/content/tools/*.json`, slug = nama berkas):
    `zip-creator-extractor`, `gzip-brotli-zstd-compressor`,
    `tar-extractor-creator`, `hex-viewer`, `file-splitter-joiner`,
    `csv-viewer`, `csv-column-extractor`, `csv-merger`,
    `file-type-detector`, `file-to-base64`, `qr-code-generator`,
    `qr-barcode-scanner`. Dipakai apa adanya sebagai slug final.
    **12 pasang `TOOL_GRADIENTS` baru** (semua terverifikasi
    programatik berbeda dari 122 pasangan unik lama dan satu
    sama lain; palet Tailwind, keluarga amber/oranye untuk arsip,
    hijau untuk CSV, abu gelap untuk QR):

    | Slug | Gradien |
    | :--- | :--- |
    | `zip-creator-extractor` | `#f59e0b → #c2410c` (amber-500 → orange-700) |
    | `gzip-brotli-zstd-compressor` | `#f97316 → #c2410c` (orange-500 → orange-700) |
    | `tar-extractor-creator` | `#b45309 → #7c2d12` (amber-700 → orange-900) |
    | `hex-viewer` | `#78716c → #44403c` (stone-500 → stone-700) |
    | `file-splitter-joiner` | `#eab308 → #a16207` (yellow-500 → yellow-700) |
    | `csv-viewer` | `#22c55e → #15803d` (green-500 → green-700) |
    | `csv-column-extractor` | `#4ade80 → #16a34a` (green-400 → green-600) |
    | `csv-merger` | `#10b981 → #047857` (emerald-500 → emerald-700) |
    | `file-type-detector` | `#a16207 → #854d0e` (yellow-700 → yellow-800) |
    | `file-to-base64` | `#facc15 → #ca8a04` (yellow-400 → yellow-600) |
    | `qr-code-generator` | `#1f2937 → #111827` (gray-800 → gray-900) |
    | `qr-barcode-scanner` | `#374151 → #030712` (gray-700 → gray-950) |

    Audit programatik diulang di tiap sprint seperti Kategori
    1/3/4/5/12; duplikat lama (delta 06-03) tidak disentuh.
21. **Disiplin verifikasi versi & API per sprint.** Versi
    diverifikasi ulang di awal tiap sprint (`npm view` /
    `go list -m -versions`) sebelum masuk `package.json` /
    `wasm/go.mod`. Tanda tangan API dibaca dari paket yang
    terunduh sebelum dipakai — yang **sudah** diverifikasi
    penulis konsep dari sumber: API streaming fflate 0.8.4
    (`lib/index.d.ts` + CHANGELOG paket terpasang), API Papa
    Parse 5.7.1 (`worker: true`, `LocalChunkSize`, `dynamicTyping`,
    auto-delimiter, `escapeFormulae` — dari sumber + CHANGELOG),
    `readBarcodes(...)` zxing-wasm 3.1.8 (dari
    `dist/es/reader/index.d.ts`), tabel format `archive/tar` Go
    1.27.4 (dari `go doc` terpasang — acuan vektor TAR #88).
    Item TIDAK TERVERIFIKASI di atas tidak boleh dikutip sebagai
    fakta di kode, UI, maupun commit message.
22. **Deploy tetap per milestone (persetujuan Aris), bukan per
    sprint.** Tidak ada push/deploy di tahap perencanaan ini.

## Dua puluh jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §5) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | `"br"`/`"zstd"` BUKAN format Compression Streams — enum WHATWG tepat `brotli, deflate, deflate-raw, gzip`; MDN konflik soal zstd, spek adalah norma (terverifikasi) | ARC-2: tes feature-detect per format; grep `"br"`/`"zstd"` sebagai argumen `CompressionStream`/`DecompressionStream` di kode #87 = 0; label UI tidak pernah menjanjikan zstd platform |
| 2 | `archive/zip` Go & fflate TIDAK mendukung password/AES baca maupun tulis (terverifikasi, grep = 0) | ARC-1: tes entri terenkripsi terdeteksi dari flag → dilaporkan "tidak didukung di v1"; grep janji "berpassword" di UI #86 = 0 |
| 3 | Versi modul klauspost (v1.20.5) BUKAN versi format zstd (RFC 8878) | ARC-2: audit teks UI/commit — "zstd 1.20.5" sebagai versi format = 0 hasil; pin ditulis "modul v1.20.5, format RFC 8878" |
| 4 | JSZip rapuh (jeda rilis 4 tahun) & fflate <0.8.3 rentan DoS ZIP64 | ARC-1: `package.json` memin fflate **0.8.4** persis; grep `jszip` di repo = 0 |
| 5 | Ukuran di header arsip adalah kebohongan penyerang — hanya byte aktual streaming yang sah; satu stream DEFLATE bisa 1032:1; bom Fifield berjuta kali lipat | ARC-1: **tes anggaran byte** — bom DEFLATE sintetis dihentikan `OUTPUT_BUDGET_EXCEEDED` dari hitungan aktual, bukan header; ARC-2: hal yang sama untuk dekompresi #87 |
| 6 | Nama entri arsip = vektor serangan (zip-slip, backslash, drive letter, kontrol, U+202E, SVG inline) | ARC-1: **tes zip-slip** (nama absolut/`..`/backslash/drive ditolak & ditandai di daftar isi) + **tes XSS nama arsip** (`<img onerror>` dirender teks); ARC-4: tes yang sama untuk nama kolom CSV |
| 7 | `btoa` atas file utuh = ledakan stack & memori; `Uint8Array.toBase64()` belum merata | ARC-3: tes konversi chunked #95 pada file >192 KiB (kelipatan 3 byte); grep `String.fromCharCode(...` menyebar seluruh file = 0; `toBase64()` hanya di belakang feature-detect |
| 8 | BarcodeDetector "didukung Chrome" menyesatkan tanpa kualifikasi (terverifikasi BCD) | ARC-5: tes jalur fallback — dengan BarcodeDetector absen/non-kosong-kosong, `zxing-wasm` yang bekerja; UI menampilkan engine aktif apa adanya |
| 9 | Hasil pindai QR adalah data musuh — JANGAN PERNAH auto-navigasi/quishing | ARC-5: **tes hasil pindai tidak pernah auto-membuka URL** — URL `javascript:` tampil sebagai teks non-tautan; tombol Buka hanya bertindak atas klik dan menampilkan tujuan |
| 10 | CSV "aman" bukan yang tidak diawali `=` — OWASP: `= + - @` Tab CR + varian full-width; prefix `'` tidak tahan simpan-ulang Excel | ARC-4: **tes sanitasi formula saat ekspor** untuk semua awalan OWASP termasuk full-width (uji `escapeFormulae` Papa satu per satu; lengkapi manual bila lolos); data impor/tampilan TIDAK diubah |
| 11 | CSV bukan `split(',')`; delimiter bukan selalu koma; Excel Eropa `;` + `sep=` | ARC-4: fixture field terquote berisi koma/newline terparse utuh; ekspor menawarkan delimiter + baris `sep=;`; grep parser CSV tangan berbasis split di csv-pipeline = 0 |
| 12 | Payload Wi-Fi QR tidak mengenal `T:WPA2`/`T:WPA3`; escaping `\ ; , : "` dengan backslash pertama | ARC-5: tes payload Wi-Fi — `T:WPA` saja; SSID/password berisi `;`/`:`/`\` ter-escape benar satu lintasan; `nopass` tanpa field `P:` |
| 13 | vCard dilipat pada 75 OKTET UTF-8 dengan CRLF + spasi — bukan 75 karakter, bukan LF | ARC-5: tes folding pada nama non-ASCII multibyte (lipatan tidak membelah karakter; byte dihitung, bukan `.length`) |
| 14 | Kapasitas QR v40 hanya 2.953 byte pada byte-mode level L (M 2.331 / Q 1.663 / H 1.273 — terbukti empiris) | ARC-5: tes batas kapasitas per level dengan pustaka situs (2.953 muat / 2.954 gagal di L; 1.273/1.274 di H); penghitung UI menghitung byte UTF-8 |
| 15 | `DetectContentType` Go BUKAN deteksi lengkap (512 byte, 31 tipe, kontainer ZIP semua "zip") (terverifikasi) | ARC-3: #94 memakai tabel kurasi sendiri + central directory; grep `DetectContentType` di kode kategori ini = 0 |
| 16 | Tidak semua file punya magic; satu file bisa dua format (polyglot) | ARC-3: tes vektor polyglot GIF/ZIP + format teks dilabeli tebakan heuristik di UI; UI dilarang menyatakan kepastian tunggal dari bukti heuristik |
| 17 | USTAR tidak bisa >8 GiB & nama TAR bukan selalu UTF-8; penulis wajib memilih format per header | ARC-1: vektor TAR USTAR/PAX/GNU dari `archive/tar` Go + GNU tar terparse benar; penulisan memilih USTAR bila muat, PAX bila perlu; symlink/hardlink tidak pernah diikuti |
| 18 | File System Access BUKAN API universal (Chromium saja) | ARC-3: tes tangga keluaran #90 — tanpa FSA jatuh ke OPFS; tanpa keduanya jatuh ke Blob ≤100 MB dengan penolakan jujur di atasnya (delta 06-11) |
| 19 | `zxing-wasm` dari CDN melanggar CSP; subpath `full` tidak diperlukan | ARC-5: hanya subpath `reader` diimpor & self-host; grep URL CDN zxing = 0; ukuran aset diukur dari `dist` (target ≈322 KB Brotli) |
| 20 | Memori browser tidak punya angka resmi yang bisa dikutip sembarangan | ARC-1..5: audit UI tiap sprint — semua batas ditulis sebagai batas tool/produk, tidak ada klaim "batas browser" (grep klaim semacam itu = 0) |

## Urutan eksekusi (dari konsep §3 + §7)

- **Sprint ARC-1:** fondasi file bersama (`file-pipeline`:
  anggaran byte, sanitasi nama, helper stream-ke-unduhan;
  komponen `src/components/files/` di atas
  UniversalDropzone/Dropzone + pola antrean Kategori 1/2;
  `archive-worker.ts`) + shell kategori (gradien + intro +
  glyph) — plus #86 ZIP Creator & Extractor (fflate 0.8.4) dan
  #88 TAR/TAR.GZ (parser streaming sendiri + vektor Go/GNU tar).
  Gerbang: tes Node (zip-slip ditolak, anggaran byte menghentikan
  bom, entri terenkripsi dilaporkan, vektor TAR tiga format,
  symlink tidak diikuti), build hijau (registry 116 tool,
  sitemap 125 loc, 126 halaman), smoke browser 2 alat +
  anti-self-XSS nama arsip, regresi penuh.
- **Sprint ARC-2:** **PROBE UKURAN `comp-core` PRODUKSI DULU
  (delta 06-06)** — modul Go fallback (gzip stdlib + Brotli
  v1.3.0 + Zstd klauspost v1.20.5) + `tool.json` gate 10 MiB +
  `comp-core-worker.ts` FIFO (pola pdf-worker) — plus #87
  Kompresor & Dekompresor hybrid (Compression Streams dulu,
  label jalur engine jujur di UI). Gerbang: tes Node Wasm
  terbangun (round-trip tiga format + interop dua arah vs Node
  `zlib` + stream rusak ditolak dengan kode ter-pin), anggaran
  dekompresi menghentikan bom `.gz`, build hijau (117 tool,
  sitemap 126 loc, 127 halaman), smoke 1 alat, regresi penuh.
- **Sprint ARC-3:** tool biner JS murni — #89 Hex Viewer
  (jendela `Blob.slice` + DataView + Float16 manual berlabel),
  #90 File Splitter & Joiner (manifest SHA-256 multi-part +
  tangga keluaran FSA/OPFS/Blob), #94 File Type Detector (tabel
  kurasi 40 format + kontainer ZIP + disclaimer permanen), #95
  File to Base64/Data URI (chunked + `FileReader`). Gerbang:
  tes Node (vektor magic per format + polyglot, tangga keluaran
  #90, konversi chunked #95, inspector Float16), build hijau
  (121 tool, sitemap 130 loc, 131 halaman), smoke 4 alat,
  regresi penuh.
- **Sprint ARC-4:** trio CSV (fondasi `csv-pipeline` + Papa
  Parse 5.7.1 di `csv-worker.ts` + grid tervirtualisasi bersama)
  — #91 Large CSV Viewer (cap 200 MB + mode pratinjau berlabel),
  #92 CSV Column Extractor & Deduplicator, #93 CSV Merger
  (gabung berdasarkan nama header — Union/Intersection).
  Gerbang: tes Node (fixture 100k+ baris, field terquote utuh,
  **sanitasi formula ekspor semua awalan OWASP**, merger beda
  skema, encoding BOM/fatal-UTF-8/1252), build hijau (124 tool,
  sitemap 133 loc, 134 halaman), smoke 3 alat + anti-self-XSS
  nama kolom, regresi penuh.
- **Sprint ARC-5:** pasangan QR + integrasi akhir — #96 QR Code
  Generator (komponen render bersama #68; payload Wi-Fi/vCard
  persis; kapasitas byte per level) dan #97 QR & Barcode Scanner
  (BarcodeDetector bila benar-benar ada + `zxing-wasm` reader
  lazy self-host; kamera masuk v1; hasil tidak pernah
  ditindaklanjuti otomatis) — plus integrasi akhir (indeks
  search 12 tool, halaman kategori 12 tool, **sitemap 135 loc =
  126 tool + 8 kategori + beranda**, build **136 halaman**,
  regresi penuh, smoke final 12/12, ukuran chunk lazy diukur
  dari `dist`). Gerbang: tes Node (payload Wi-Fi/vCard, batas
  kapasitas, fallback scanner tanpa BarcodeDetector, hasil
  pindai tidak auto-navigasi), smoke 2 alat + sapuan final
  12/12, Network 0 request keluar.

## Hal terbuka sebelum Sprint ARC-1

1. **Tidak ada keputusan pemilik yang tertunda.** Semua keputusan
   §7 konsep sudah diadopsi sebagai delta di atas (06-05, 06-06,
   06-07, 06-08, 06-09, 06-10, 06-11) atas perintah pemilik
   "mulai kerjakan" (2026-12-07) — dicatat di sini agar pemilik
   bisa menolak bila tidak setuju, bukan sebagai blocker.
2. **Perlu dikonfirmasi saat sprint berjalan (bukan blocker):**
   ukuran modul `comp-core` produksi penuh (probe ARC-2, delta
   06-06); cakupan varian `escapeFormulae` Papa Parse (diuji
   ARC-4, Jebakan 10); ukuran graf chunk produksi dari `dist`
   (fflate per-fitur ARC-1, Papa ARC-4, zxing reader ARC-5);
   waktu + puncak memori fixture arsip ±100 MB dan CSV 100k+
   baris (dicatat di sprint masing-masing untuk menyetel ambang
   peringatan lunak).
3. **Hitungan integrasi akhir terverifikasi dari keadaan repo
   (7 Des 2026):** registry saat ini **114 tool / 7 kategori**
   (gambar-grafik, dokumen-pdf, developer-kode-format-data,
   hash-crypto, kriptografi-keamanan-privasi,
   audit-keamanan-defensif-appsec, manipulasi-teks-penulisan)
   dengan sitemap **122 loc** dan build **123 halaman** (termasuk
   404). Kategori ini menambah 12 tool + 1 halaman kategori
   (`arsip-file-biner-csv` adalah kategori **kedelapan**):
   target akhir **126 tool, sitemap 135 loc (126 + 8 + beranda),
   build 136 halaman**. Angka per sprint di plan-arc.md dihitung
   dari basis ini.
4. **Tidak ada blocker teknis untuk ARC-1.** Semua yang
   dibutuhkan ARC-1 sudah terverifikasi di atas; probe
   `comp-core` (delta 06-06) adalah pengukuran kerangka produksi
   di ARC-2, didukung bukti awal probe p-k6 penulis konsep
   (8.419.068 B mentah untuk modul representatif yang handler-nya
   dieksekusi).

## Adendum ARC-4 (2026-12-07) — putusan cakupan `escapeFormulae` Papa Parse 5.7.1

Kewajiban uji delta 06-21/Jebakan 10 SELESAI di ARC-4. Cakupan
diuji terhadap paket terpasang (`tests/csv-tools.test.mjs`, grup
"bukti cakupan escapeFormulae") — bukan dari dokumentasi:

| Varian sel | Papa `escapeFormulae: true` | Sanitasi ekspor situs |
| :--- | :--- | :--- |
| `=…`, `+…`, `-…`, `@…` (ASCII, posisi 0) | TERTANGKAP (awalan `'`, quote dipaksa) | TERTANGKAP |
| Tab / CR di posisi 0 | TERTANGKAP | TERTANGKAP |
| Full-width `＝ ＋ － ＠` (U+FF1D/FF0B/FF0D/FF20) | **LOLOS** — regex Papa hanya ASCII | TERTANGKAP |
| Run whitespace sebelum pemicu (`"  =1+1"`) | **LOLOS** — regex berjangkar di karakter pertama | TERTANGKAP |
| String numerik sah `"-5"`, `"+3.14"` | Ikut diberi awalan (POSITIF PALSU — model situs string semua, `dynamicTyping` mati) | TIDAK diubah (pengenalan angka polos, termasuk format id-ID `1.234.567,89` & en-US `1,234,567.89`) |

Keputusan implementasi (mengikat untuk #91/#92/#93): jalur ekspor
memakai sanitizer situs sendiri (`src/lib/csv-pipeline/sanitize.ts`)
sebagai lapisan utama dan memanggil `Papa.unparse` TANPA
`escapeFormulae` (menghindari awalan ganda). Sanitasi berlaku HANYA
saat ekspor; data impor/tampilan tidak pernah diubah (Jebakan 10).
Arsitektur Worker juga dicatat: opsi `worker: true` bawaan Papa
tidak dipakai — worker-nya hanya mengalirkan hasil ke utas utama;
`csv-worker.ts` MENJADI tuan rumah Papa agar model data, filter, dan
sortir tinggal di Worker.

## Adendum ARC-5 (2026-12-08) — ukuran chunk lazy terukur dari dist + integrasi final

Kewajiban pencatatan delta 06-22 SELESAI di ARC-5. Semua angka
diukur dari `dist/` hasil build produksi (bukan estimasi):

| Aset lazy | Mentah | Brotli | Catatan |
| :--- | ---: | ---: | :--- |
| fflate (chunk worker arsip, ARC-1) | 40.385 B | 13.865 B | hanya halaman tool arsip |
| Papa Parse di csv-worker (ARC-4) | 27.694 B | 9.037 B | hanya 3 halaman CSV |
| comp-core.wasm (ARC-2) | 8.663.315 B | 1.969.776 B | gerbang 10 MiB mentah — lolos, margin 1.822.445 B |
| zxing_reader.wasm (ARC-5) | 946.307 B | 322.168 B | PERSIS angka riset spec §2.13; subpath reader SAJA |
| scanner-worker chunk JS (ARC-5) | 37.321 B | 11.459 B | dibuat hanya saat dekode pertama di #97 |

Fakta integrasi yang dibuktikan (bukan diklaim): `zxing-wasm@3.1.8`
di-pin eksak; loader default library menunjuk CDN jsDelivr sehingga
`scanner-worker.ts` menimpa `locateFile` ke `/wasm/zxing_reader.wasm`
self-host (log server smoke membuktikan request-nya same-origin dan
lazy — tidak ada sebelum pindai pertama; grep CDN di kode sumber = 0;
string `jsdelivr` yang tersisa di chunk adalah kode default library
yang tidak pernah dieksekusi). Subpath `full`/`writer` tidak pernah
diimpor kode situs (writer hanya dipakai di luar repo untuk membuat
fixture uji statis EAN-13/Code 128). Round-trip penuh terbukti di
Node (28 uji `tests/qr-tools.test.mjs`): payload #96 (URL, Wi-Fi
dengan escaping terburuk, vCard 3.0 byte-exact, MECARD, teks UTF-8)
di-encode encoder situs lalu di-decode balik reader zxing =
identik. Batas kapasitas v40 byte-mode terbukti per level
(2953/2331/1663/1273 pas; +1 byte ditolak `QrCapacityError`).

Keputusan implementasi yang dicatat: (1) `qrcode-generator`
default-nya memetakan code unit (bukan UTF-8) — `qr-core.ts`
menimpa `stringToBytes` dengan TextEncoder agar hitungan byte UI
sama dengan byte simbol; (2) mode kamera #97 hanya terverifikasi
dengan perangkat kamera palsu headless + stub penolakan izin —
perilaku izin di perangkat nyata belum teruji manual (keterbatasan
dinyatakan terbuka); (3) label header halaman untuk tool `hybrid`
tetap "Engine JS" mengikuti pola situs yang sudah ada (#73/#74) —
engine aktif yang sebenarnya selalu dinyatakan di dalam workspace.

Integrasi final Kategori 6: registry 126 tool, halaman kategori
tepat 12 tool, build 136 halaman, sitemap 135 loc, sensus
responsive penuh 408 pemeriksaan (136 × 360/390/768) = 0 meluber,
smoke CDP ARC-5 55/55 (termasuk sapuan 12/12 tool kategori, 0
console error, 0 pelanggaran CSP, 0 request eksternal), regresi
Node penuh 372/372.
