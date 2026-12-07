# Plan — Kategori 6: Arsip, File, Biner & CSV (#86–#97)

Spek: docs/concepts/kategori-6/spec.md · Delta: docs/plans/06-archives-files-binary-csv.md

Arsitektur (konsep §3, delta 06-05): TANPA modul TinyGo; SATU
modul Go standar `comp-core` (Go 1.27.4, gate per-modul 10 MiB
mentah — delta 06-06) HANYA sebagai fallback #87; Tier platform —
#87 (Compression Streams), #90 (File System Access/OPFS/
WebCrypto), #97 (BarcodeDetector); Tier-3 JS — #86 (fflate
0.8.4), #88 (parser TAR sendiri), #89, #91/#92/#93 (papaparse
5.7.1 di Worker), #94 (tabel kurasi 40 format), #95, #96
(qrcode-generator 2.0.4), #97 fallback (zxing-wasm 3.1.8 reader,
lazy self-host). Anggaran byte bersama (delta 06-12): 5.000
entri; 1 GiB/entri; 2 GiB total; peringatan rasio >100:1 —
dihitung dari byte AKTUAL streaming, tidak pernah dari header.

Aturan yang mengikat semua sprint: 100% client-side, zero-upload,
zero backend; file pengguna TIDAK PERNAH disimpan dan TIDAK
PERNAH di-log (satu-satunya pengecualian: staging OPFS #90 yang
eksplisit & dapat dihapus dari UI — delta 06-17); tidak ada
telemetri; setiap tool adalah workspace utuh (antrean file,
progres, tombol Batal, daftar isi sebelum ekstraksi, panel
hasil), bukan sekadar form upload; nama file/entri/kolom selalu
dirender sebagai teks, tidak pernah innerHTML; hasil pindai QR
tidak pernah ditindaklanjuti otomatis; semua batas ditulis
sebagai batas tool, tidak pernah sebagai "batas browser"
(Jebakan 20); UI .astro + TS (delta 06-02); CSP tanpa perubahan
(delta 06-16); beranda & katalog tetap 0-Wasm.

Basis hitungan (terverifikasi 7 Des 2026): registry 114 tool /
7 kategori, sitemap 122 loc, build 123 halaman. Target akhir
kategori: 126 tool, sitemap 135 loc (126 + 8 kategori + beranda),
build 136 halaman.

## Sprint ARC-1 — Fondasi File Bersama & ZIP + TAR
Tujuan: pola workspace file (drop → antrean → worker streaming
→ progres/batal → unduh) hidup end-to-end dengan dua tool arsip,
plus shell kategori yang dipakai semua 12 tool.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool ARC-1):
- Verifikasi ulang versi ARC-1: `npm view fflate` = **0.8.4**
  persis (delta 06-21); catat selisih dari konsep di delta 06
  bila ada. Pin masuk `package.json` pada sprint ini.
- `src/lib/file-pipeline/`: `types.ts` (kontrak job file + kode
  error ter-pin: `OUTPUT_BUDGET_EXCEEDED`, `UNSUPPORTED_FORMAT`,
  `CORRUPT_STREAM`, `ENTRY_REJECTED`, `ENCRYPTED_ENTRY`),
  konstanta anggaran byte bersama (delta 06-12), sanitasi nama
  unduhan (basename + buang karakter kontrol + isolasi bidi),
  helper stream-ke-unduhan berjenjang (FSA → OPFS → Blob,
  delta 06-11/06-13).
- `src/components/files/` di atas `UniversalDropzone.astro` /
  `Dropzone.astro` yang sudah ada + pola antrean
  `GenericImageTool.astro`/`PdfTool.astro`: antrean file bersama
  (status per file, hapus per item), bilah progres + tombol
  Batal, daftar isi arsip, kartu ringkasan hasil (.astro + TS,
  tanpa React).
- `src/workers/archive-worker.ts`: fflate async (buat/bongkar
  streaming) + parser TAR streaming + daftar isi; pembatalan via
  terminate + respawn (preseden pdf-core); progres per chunk.
- Registry + shell: kategori baru "Arsip, File, Biner & CSV"
  (slug otomatis `arsip-file-biner-csv`), gradien kategori
  `#f59e0b → #b45309` di `src/lib/categories.ts` (delta 06-03) +
  `CATEGORY_INTROS` (2 paragraf), glyph flat + `TOOL_GRADIENTS`
  per tool baru (audit: 2 pasang ARC-1 berbeda dari semua
  pasangan lama — delta 06-20), indeks search diperbarui.
- `docs/plans/MASTER-171-TOOLS.md`: kolom engine #86–#97 →
  JS/Hybrid/Hybrid JS (delta 06-05) + catatan konsep di header
  seksi Kategori 6.

Alat:
- #86 ZIP Creator & Extractor (`zip-creator-extractor`) (fflate 0.8.4 impor
  per-fitur, lazy di halaman tool; mode **Buat**: antrean file,
  level DEFLATE dapat dipilih / Store, nama arsip, progres
  agregat + batal, unduh; mode **Bongkar**: daftar isi DULU
  (nama, ukuran terkompresi/terdekompresi, rasio, penanda entri
  mencurigakan), centang per entri/semua, ekstrak streaming per
  entri atau satu ZIP hasil; batas delta 06-12 ditegakkan dari
  byte aktual; nama absolut/`..`/backslash/drive letter/karakter
  kontrol **ditolak dari ekstraksi** dan ditandai di daftar isi;
  entri terenkripsi terdeteksi dari flag → dilaporkan "tidak
  didukung di v1" (delta 06-07); nama entri non-UTF-8: baca flag
  EFS, bila tidak ter-set tawarkan pilihan encoding nama
  (windows-1252/shift-jis/ibm437 via TextDecoder) — jangan
  menebak diam-diam; arsip dalam arsip tidak dibuka otomatis;
  contoh sekali klik: buat ZIP dari 3 file contoh yang dihasilkan
  browser).
- #88 TAR / TAR.GZ Extractor & Creator (`tar-extractor-creator`) (parser & penulis TAR
  streaming implementasi sendiri mengikuti tabel format
  `archive/tar` Go terpasang: header 512 byte; USTAR/PAX/GNU
  ketiganya DIBACA transparan; penulisan memilih format paling
  sederhana yang cukup — USTAR bila muat, PAX bila perlu;
  lapisan .gz memakai jalur Compression Streams/fflate gzip
  streaming; pola daftar-isi-dulu yang sama dengan #86; entri
  symlink/hardlink ditampilkan sebagai fakta dan TIDAK pernah
  diikuti/diwujudkan; sparse dimaterialisasi penuh dan tunduk
  pada anggaran yang sama; mode izin ditampilkan sebagai
  informasi — UI menyatakan unduhan adalah file biasa; mode
  Buat: antrean → .tar/.tar.gz + pilihan format tulis
  Otomatis/PAX/USTAR; TANPA .tar.br/.tar.zst di v1).

Kriteria terima ARC-1:
- Tes Node logika JS hijau, termasuk: **zip-slip** — arsip
  fixture dengan nama `../evil.txt`, `/abs.txt`, `C:\evil.txt`,
  nama berkontrol → semua ditolak dari ekstraksi & ditandai di
  daftar isi; **anggaran byte** — bom DEFLATE sintetis (stream
  kecil yang mengembang melewati anggaran uji) dihentikan dengan
  `OUTPUT_BUDGET_EXCEEDED` dari hitungan byte aktual; entri
  terenkripsi (fixture berflag) → status "tidak didukung di v1",
  bukan error diam; buat→bongkar round-trip termasuk arsip ZIP64
  kecil yang dipaksakan; parser TAR — vektor USTAR/PAX/GNU yang
  dihasilkan `archive/tar` Go + GNU tar terparse benar, symlink
  tidak diikuti, penulisan USTAR-vs-PAX memilih dengan benar.
- Uji file besar: fixture arsip ±100 MB untuk #86/#88 — waktu +
  puncak memori **dicatat** (bukan diasumsikan); uji batal di
  tengah buat & bongkar berhasil menghentikan tanpa hasil
  parsial yang tertinggal.
- `npm run build` hijau; registry 116 tool; sitemap 125 loc
  (116 + 8 kategori + beranda); build 126 halaman; beranda &
  halaman kategori 0 wasm; ukuran chunk fflate per-fitur diukur
  dari `dist` dan dicatat.
- Smoke browser per alat (2/2) lewat jalur UI asli: 0 console
  error, 0 request eksternal, 0 CSP violation; **anti-self-XSS
  nama arsip** (nama entri `<img onerror>` → dirender teks,
  0 eksekusi).
- Regresi: img 42/42, pdflib 17/17, search 14/14, textlite-wasm
  49/49, text-platform 49/49, pq-client 26/26, text-engines
  19/19, text-dataset 41/41, asvs 7/7, bookmarklet 6, csp 18,
  format-engine 13, jwt 10, markdown 5, password 14,
  reachability 9, regex-engine 10, url 6; `go test` + `tinygo
  test` paket yang ada tetap hijau.
- Grep: `jszip` di repo = 0; janji "berpassword" di UI #86 = 0.

## Sprint ARC-2 — Modul Go comp-core & Kompresor Hybrid #87
Fondasi: modul Go standar `comp-core` mengikuti pola modul Go
repo (dispatcher `syscall/js` + handler murni di
`wasm/pkg/compcore/`: gzip stdlib `compress/gzip`+`flate`,
Brotli `andybalholm/brotli` v1.3.0, Zstd
`klauspost/compress/zstd` v1.20.5 — compress + decompress);
`wasm/tools/comp-core/` (`main.go` + `tool.json` pola delta
06-06: `compiler: "go"`, `domain: true`, `exec:
"__compCoreExec"`, `gateMiB: 10`, `wasmOpt: "Os"`);
`src/workers/comp-core-worker.ts` FIFO (pola `pdf-worker.ts`,
glue `wasm_exec.js` Go — JANGAN campur glue TinyGo); client
perutean format di `src/lib/file-pipeline/` (feature-detect
Compression Streams per format → platform; Brotli/Zstd →
comp-core; gzip/deflate → comp-core bila platform absen total).
Alat: #87 GZIP / Brotli / Zstd Compressor & Decompressor (`gzip-brotli-zstd-compressor`)
(satu file masuk → kartu format tujuan gzip/Brotli/Zstd +
format lanjutan deflate/zlib, masing-masing menampilkan **jalur
yang akan dipakai** — "Browser kamu mendukung Brotli langsung" /
"Memakai modul lokal untuk Zstd"; tab Kompresi/Dekompresi;
level per format: gzip −1..9, brotli 0..11, zstd preset
klauspost, berlabel waktu relatif; statistik rasio & byte;
progres + batal; unduh dengan ekstensi benar; dekompresi menebak
format dari ekstensi DAN magic bytes (gzip `1F 8B`, zstd
`28 B5 2F FD`, brotli tanpa magic → ekstensi/pilihan manual),
ketidakcocokan ditandai; anggaran dekompresi delta 06-12 —
maks 2 GiB output dari byte aktual).

Kriteria terima ARC-2:
- **PROBE UKURAN COMP-CORE PRODUKSI DULU (delta 06-06):**
  kerangka modul produksi (dispatcher + 6 handler + protokol
  Worker produksi) dibangun & diukur vs gate 10 MiB mentah;
  **bila gagal: STOP dan eskalasi ke pemilik — jangan naikkan
  gerbang sendiri, jangan buang zstd diam-diam.** (Probe p-k6
  penulis konsep — 8.419.068 B mentah / 1.915.431 B Brotli untuk
  modul representatif yang dieksekusi — adalah bukti awal.)
- Verifikasi ulang versi ARC-2: `go list -m -versions`
  andybalholm/brotli = v1.3.0, klauspost/compress = v1.20.5;
  catat selisih di delta 06 bila ada.
- Tes Node terhadap Wasm TERBANGUN hijau: round-trip
  gzip/brotli/zstd (data kosong, 1 byte, data tak-terkompresi-
  baik); **interop dua arah vs Node `zlib`** (gunzip, brotli,
  zstd — pola probe p-k6 menjadi tes permanen); stream rusak
  ditolak dengan kode ter-pin (`CORRUPT_STREAM`); magic bytes
  keluaran benar.
- **Tes anggaran dekompresi:** file `.gz` kecil yang mengembang
  melewati anggaran uji dihentikan `OUTPUT_BUDGET_EXCEEDED` dari
  byte aktual (pola 42.zip mini) — bukan OOM, bukan header.
- Tes perutean: feature-detect `"brotli"`/`"gzip"` lolos →
  platform; `"zstd"` tidak pernah dicoba ke Compression Streams
  (grep Jebakan 1 = 0); label jalur di UI cocok dengan jalur
  yang benar-benar dipakai.
- `npm run build` hijau (termasuk `build:wasm` + gate 10 MiB);
  registry 117 tool; sitemap 126 loc; build 127 halaman;
  comp-core mentah + Brotli dicatat; beranda 0 wasm; comp-core
  hanya dimuat di halaman #87 saat jalur Wasm dibutuhkan.
- Smoke browser 1 alat lewat jalur UI asli: kompres + dekompres
  ketiga format, 0 console error, 0 request eksternal, 0 CSP
  violation; regresi penuh (daftar ARC-1) tetap hijau.

## Sprint ARC-3 — Tool Biner: Hex, Split/Join, Magic, Base64
Fondasi: tidak ada dependensi npm baru (API platform + data di
repo); tabel magic di `src/data/magic-signatures.ts` (pola
offset+mask+magic, terkunci uji vektor); helper tangga keluaran
delta 06-11 dari ARC-1 dipakai #90; pola jendela `Blob.slice`
bersama untuk #89/#95.
Alat: #89 Hex Viewer & Binary File Inspector (`hex-viewer`) (pembacaan per jendela
`File.slice(start, end).arrayBuffer()`; 16 byte/baris — offset
hex | hex | ASCII; chunking jendela 1–16 MiB + navigasi offset
— BUKAN scrollbar raksasa; Data inspector `DataView`:
Int8/Uint8/Int16/Uint16/Int32/Uint32/BigInt64/BigUint64/
Float32/Float64 + endianness; **Float16 didekode manual dari
bit dan dilabeli dekode manual** (tidak ada getter DataView);
string ASCII/UTF-8/UTF-16LE/BE untuk seleksi; pencarian pola hex
(`DE AD BE EF`, wildcard `??`) & teks per jendela di Worker
dengan daftar lompat-ke-offset; panel info file dasar + tautan
ke #94 untuk identitas format dan #57 untuk hash — hash TIDAK
dihitung di tool ini (delta 06-15a); viewer murni, TANPA edit
hex; contoh sekali klik: file biner contoh yang dihasilkan
browser), #90 File Splitter & Joiner (`file-splitter-joiner`) (tab **Pecah**: ukuran part
preset 10/25/100/500 MB + kustom, penamaan `.001`, `.002`, …
default / `.part1` pilihan — join menerima keduanya; unduh per
part streaming + **manifest JSON** menonjol: nama asli, ukuran
total, ukuran & urutan part, SHA-256 per part + keseluruhan
streaming via WebCrypto di Worker; tab **Gabung**: tabel
verifikasi (part ditemukan/hilang, ukuran cocok, hash cocok
selama penulisan), satu part gagal = batal + hasil parsial
dibuang; keluaran mengikuti tangga delta 06-11; peringatan
eksplisit part hilang/berlebih; TANPA enkripsi/paritas di v1),
#94 MIME Type & Magic Bytes File Detector (`file-type-detector`) (tabel kurasi **40 format**
(delta 06-09): gambar, audio, video, arsip, dokumen, font,
executable; baca maks 4 KiB awalan + ekor hanya bila format
membutuhkannya; magic ZIP `PK\x03\x04` → baca central directory
via fflate untuk membedakan DOCX/XLSX/PPTX/EPUB/APK/JAR/ODF dari
ZIP biasa; peringatan ekstensi ≠ deteksi; penanda **polyglot**
(deteksi offset-0 hanya menemukan format pertama); format teks
tanpa magic dilabeli **tebakan heuristik**; mode batch banyak
file → tabel hasil; byte magic yang cocok ditampilkan sebagai
hex + penjelasan satu kalimat per format; **disclaimer
permanen tidak dapat ditutup** (delta 06-09) — TANPA skor/
klaim keamanan), #95 Any File to Base64 / Data URI Converter (`file-to-base64`) (tab **File → teks**:
Data URI via `FileReader.readAsDataURL` native; Base64 murni
via konversi per chunk (kelipatan 3 byte, 48–192 KiB/potong,
`btoa` per potong) — DILARANG `String.fromCharCode(...seluruh
file)`; overhead 4/3× ditampilkan SEBELUM konversi; MIME Data
URI dari deteksi #94 bila tipe kosong/tak dikenal (delta
06-15b); hasil ≤±25 MB string ditampilkan penuh + salin, di
atas itu tawarkan unduh `.b64`/`.txt` dengan penjelasan;
peringatan keras mulai 10 MB; sakelar bungkus 76 kolom ala
MIME; tab **Teks → File**: validasi karakter per posisi
(laporkan posisi ilegal pertama), dekode per chunk, unduh
dengan nama/ekstensi dari MIME Data URI; contoh dua arah).

Kriteria terima ARC-3:
- Tes Node hijau: tabel magic — satu vektor per format (40/40)
  + kasus kontainer ZIP (DOCX vs ZIP biasa) + **vektor polyglot
  GIF/ZIP** (format pertama dilaporkan + penanda polyglot) +
  format teks terlabel heuristik; #90 — split→join round-trip
  byte-identik pada kedua gaya penamaan, part hilang/terbalik
  terdeteksi dari manifest, hash part salah → join dibatalkan;
  **tangga keluaran** — tanpa FSA jatuh ke OPFS, tanpa keduanya
  jatuh ke Blob ≤100 MB dan menolak jujur di atasnya; #95 —
  konversi chunked file >192 KiB byte-identik dengan referensi,
  posisi karakter ilegal dilaporkan persis; #89 — dekode manual
  Float16 pada vektor bit yang diketahui (0x3C00 = 1.0, nilai
  subnormal, Inf/NaN), inspector endianness benar.
- `npm run build` hijau; registry 121 tool; sitemap 130 loc;
  build 131 halaman; beranda 0 wasm.
- Smoke browser per alat (4/4) lewat jalur UI asli: 0 console
  error, 0 request eksternal, 0 CSP violation; anti-self-XSS
  nama file di #94 (nama `<img onerror>` → teks).
- Regresi penuh (daftar ARC-1 + suite ARC-2) tetap hijau.
- Grep: `DetectContentType` di kode kategori ini = 0; pola
  `String.fromCharCode(...` menyebar file utuh di #95 = 0.

## Sprint ARC-4 — Trio CSV: Viewer, Kolom & Dedupe, Merger
Fondasi: pin npm diverifikasi ulang (`npm view papaparse` =
**5.7.1**); `src/lib/csv-pipeline/` (konfigurasi Papa bersama;
deteksi encoding: BOM dulu → uji `TextDecoder('utf-8',
{fatal: true})` pada sampel → fallback `windows-1252`, override
manual selalu tersedia; deteksi delimiter Papa + override;
**sanitasi formula ekspor** memakai opsi `escapeFormulae` Papa
Parse — diuji cakupannya, bukan ditulis ulang membabi buta);
`src/workers/csv-worker.ts` (Papa `worker: true` + model data
array-of-arrays + filter/sortir di Worker); grid CSV
tervirtualisasi bersama di `src/components/files/` (viewport +
overscan, header tetap, nomor baris — hanya jendela baris yang
dikirim ke UI).
Alat: #91 Large CSV Viewer, Search & Filter (`csv-viewer`) (parse streaming Papa di
Worker; header on/off; bilah status parse: baris terbaca,
delimiter terdeteksi + override, encoding + override; grid
tervirtualisasi + sortir per kolom di Worker; cari teks +
filter per kolom (mengandung/sama dengan/regex sederhana) di
Worker dengan penghitung hasil; **cap 200 MB + mode pratinjau
berlabel jujur** (delta 06-08); statistik kolom sederhana
(kosong, nilai unik teratas) bila murah dari model terparse;
ekspor hasil filter streaming dengan sanitasi formula + pilihan
delimiter + opsi baris `sep=;`; tool ini TIDAK mengedit sel dan
menampilkan data apa adanya — sanitasi HANYA saat ekspor
(Jebakan 10)), #92 CSV Column Extractor, Reorder & Deduplicator (`csv-column-extractor`) (panel skema:
kolom terdeteksi + contoh nilai; pilih kolom dengan centang +
drag-urut; dedupe: kunci = gabungan kolom terpilih, keputusan
eksplisit di UI (trim? abaikan kapital? sel kosong dianggap
apa?) — implementasi `Set` atas kunci tergabung dengan pemisah
`\u0000` di Worker; normalisasi header hanya atas pilihan
pengguna dan **dilaporkan**; pratinjau hasil 100 baris pertama;
pipeline streaming parse → transformasi → tulis (keluaran
streaming tangga ARC-1); laporan wajib: baris masuk/keluar,
duplikat terbuang, kolom dibuang; ekspor tersanitasi; contoh
sekali klik: CSV 1.000 baris dengan duplikat yang disengaja;
TANPA filter baris berbasis nilai & TANPA ubah nilai sel),
#93 CSV Merger (`csv-merger`) (antrean file — per file: baris terhitung
streaming, delimiter & encoding terdeteksi per file, daftar
kolom; penggabungan **berdasarkan nama header, TIDAK PERNAH
berdasarkan posisi**; mode **Union** (urutan kolom = kemunculan
pertama; sel kosong untuk kolom yang tak dimiliki sumber) /
**Intersection** (kolom yang dibuang **didaftar dalam
laporan**); normalisasi header opsional & dilaporkan; opsi
kolom penanda `_source_file`; panel skema gabungan: tabel
kolom × file; pratinjau gabungan; keluaran streaming; ekspor
tersanitasi; TANPA join relasional & TANPA dedupe lintas file
— tautan ke #92 untuk itu).

Kriteria terima ARC-4:
- Tes Node hijau: fixture **100k+ baris** terparse streaming
  (waktu dicatat); field terquote berisi koma + newline utuh
  (RFC 4180 — Jebakan 11); **tes sanitasi formula saat ekspor**
  — sel berawalan `=`, `+`, `-`, `@`, Tab, CR, dan varian
  full-width `＝＋－＠` semuanya tersanitasi, sel numerik sah
  tidak rusak, dan data tampilan/impor TIDAK berubah; cakupan
  `escapeFormulae` Papa dibuktikan per varian — varian yang
  lolos dilengkapi manual dan dicatat di delta 06; encoding —
  fixture BOM UTF-8/UTF-16LE/BE terdeteksi, fixture
  windows-1252 tanpa BOM terbaca benar, override manual bekerja;
  #92 — dedupe multi-kolom dengan opsi normalisasi menghasilkan
  hitungan persis pada fixture yang diketahui; #93 — dua file
  beda urutan kolom + satu kolom hilang tergabung benar pada
  Union dan Intersection (kolom terbuang terdaftar).
- Uji batal di tengah proses #92/#93; uji mode pratinjau #91
  dipicu dengan anggaran uji yang diturunkan (bukan file 200 MB
  sungguhan) dan label pratinjau tampil.
- `npm run build` hijau; registry 124 tool; sitemap 133 loc;
  build 134 halaman; ukuran chunk Papa Parse di Worker diukur
  dari `dist` dan dicatat; beranda 0 wasm.
- Smoke browser per alat (3/3) lewat jalur UI asli: 0 console
  error, 0 request eksternal, 0 CSP violation; **anti-self-XSS
  nama kolom** (header `<img onerror>` → teks di #91/#92/#93).
- Regresi penuh (daftar ARC-1 + suite ARC-2/ARC-3) tetap hijau.
- Grep: parser CSV berbasis `split(',')` di csv-pipeline = 0.

## Sprint ARC-5 — Pasangan QR & Scanner + Integrasi Akhir
Fondasi: komponen render QR bersama diekstrak dari pola #68
(`qrcode-generator` 2.0.4, impor lazy atas aksi pengguna —
perilaku #68 tidak berubah, delta 06-15c); `zxing-wasm` 3.1.8
pin diverifikasi ulang (`npm view`) dan hanya subpath `reader`
yang diimpor, self-host (delta 06-16); `scanner-worker.ts` untuk
dekode file; daftar format yang ditampilkan di UI berasal dari
kemampuan engine aktif (BarcodeDetector `getSupportedFormats()`
/ daftar ZXing), bukan klaim statis.
Alat: #96 QR Code Generator (`qr-code-generator`) (tab jenis konten URL | Teks |
Wi-Fi | Kontak; form Wi-Fi: SSID, password tampil/sembunyi,
keamanan, hidden — payload de-facto ZXing `WIFI:T:WPA;S:…;P:…;
H:true;;` dengan `T` hanya `WPA`/`WEP`/`nopass` (**TIDAK ADA
WPA2/WPA3** — Jebakan 12), `P:` dihilangkan untuk nopass, `H:`
hanya bila hidden, escaping `\ ; , : "` dengan backslash
pertama/satu lintasan; kontak: **vCard 3.0** default (RFC 2426;
4.0/RFC 6350 opsi) — baris CRLF, **folding 75 oktet UTF-8**
dengan CRLF + satu spasi tanpa membelah karakter multibyte
(Jebakan 13), escaping `\\ \, \; \n`; MECARD opsi ringkas
bercatatan dukungan lebih sempit; level default M untuk
URL/teks, saran Q/H untuk cetak; **penghitung kapasitas byte
UTF-8 per level** (v40: L 2.953 / M 2.331 / Q 1.663 / H 1.273 —
Jebakan 14) dan penolakan konten melampaui v40 dengan pesan
persis; pratinjau hidup; unduh SVG (dibangun via DOM API —
tidak ada injeksi string SVG mentah dari input) & PNG canvas;
quiet zone 4 modul; panel payload mentah yang dapat diperiksa;
**TIDAK membuat `otpauth://`** — tautan ke #68), #97 QR Code &
Barcode Scanner (`qr-barcode-scanner`) (mode **Dari gambar** (jatuhkan/pilih file →
hasil) dan **Kamera** (tombol mulai eksplisit → viewfinder +
bingkai panduan + indikator engine aktif; penjelasan izin
sebelum prompt browser; semua track dihentikan saat selesai/
pindah halaman); perutean dekode: BarcodeDetector bila
`'BarcodeDetector' in window` DAN `getSupportedFormats()`
non-kosong, selain itu `zxing-wasm` reader lazy; hasil sebagai
kartu: teks mentah + tipe payload terdeteksi (URL/Wi-Fi/vCard/
teks/barcode produk); URL ditampilkan utuh apa adanya; payload
Wi-Fi ditampilkan sebagai rincian jaringan; tombol tindakan
hanya atas klik eksplisit (delta 06-15h); riwayat sesi hanya di
memori halaman; TANPA batch, TANPA riwayat antar sesi, TANPA
dekode dari video file).
Integrasi akhir: indeks search diperbarui (12 tool baru ikut
terindeks); halaman kategori "Arsip, File, Biner & CSV"
(12 tool); sitemap diperbarui (**126 tool + 8 kategori +
beranda = 135 loc** — kategori ini adalah halaman kategori
kedelapan, lihat delta 06 butir terbuka 3); status master plan
#86–#97 → selesai + header seksi Kategori 6 ditandai SELESAI;
ukuran chunk lazy diukur dari `dist` dan dicatat (fflate
per-fitur, Papa di Worker, comp-core, zxing reader).

Kriteria terima ARC-5:
- Tes Node hijau: payload Wi-Fi — escaping satu lintasan pada
  SSID/password berisi `\ ; , : "`, `T:WPA` saja, nopass tanpa
  `P:`; vCard — folding 75 oktet pada nama non-ASCII multibyte
  (tidak membelah karakter), CRLF di semua akhir baris; batas
  kapasitas dibuktikan ulang dengan pustaka situs (2.953 muat /
  2.954 gagal di L; 1.273 muat / 1.274 gagal di H); scanner —
  fixture gambar QR/barcode terdekode via zxing-wasm di Node
  dengan BarcodeDetector absen (jalur fallback adalah jalur
  yang teruji); **tes hasil pindai tidak pernah auto-navigasi**
  — URL `javascript:` dan `data:` tampil sebagai teks non-tautan,
  URL http(s) hanya terbuka lewat klik tombol yang menampilkan
  tujuan.
- `npm run build` hijau; registry 126 tool; sitemap 135 loc;
  build 136 halaman; beranda 0 wasm; zxing reader hanya dimuat
  saat pemindaian pertama membutuhkannya.
- Smoke browser per alat (2/2) lewat jalur UI asli + **sapuan
  final 12/12 tool Kategori 6** (0 console error, 0 request
  eksternal, 0 CSP violation); kamera diuji sejauh lingkungan
  headless memungkinkan (jalur izin & fallback file teruji;
  keterbatasan uji kamera dicatat jujur bila ada); audit Network
  final 0 eksternal; regresi penuh (semua suite ARC-1..ARC-4)
  tetap hijau.

## Lintas sprint
- Registry + halaman untuk tiap tool (ToolLayout, `<main>`
  lebar max-w 1600px), kategori "Arsip, File, Biner & CSV"
  (slug `arsip-file-biner-csv`); status master plan per tool →
  selesai pada sprint tool itu selesai.
- Glyph flat + TOOL_GRADIENTS per tool baru (12 pasang delta
  06-20, semuanya berbeda — audit programatik tiap sprint);
  indeks search.wasm diperbarui tiap sprint.
- Kontrak anggaran byte + helper stream-ke-unduhan +
  `file-pipeline` dipakai bersama agar perilaku antar tool
  arsip/CSV konsisten; konstanta batas TIDAK diduplikasi per
  tool.
- JobDock TIDAK diperluas ke kategori ini (delta 06-18);
  progres + batal hidup di dalam halaman tool.
- Deploy hanya sebagai milestone atas persetujuan Aris.
