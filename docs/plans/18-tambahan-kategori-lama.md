# Rencana Fase 6 Ekspansi — Tambahan Kategori Lama (33 Tool, Fase Terakhir)

Sumber konsep: `docs/concepts/tambahan-kategori-lama/spec.md`
(421 baris; 33 tool + `transkripsi-audio` **ditunda bergerbang
G1–G4, tidak direncanakan dibangun di fase ini** + appendix §11
tidak dihitung) + indeks ekspansi
`docs/concepts/ekspansi-20261212/README.md`. Perintah pemilik
(Aris, 2026-12-12): "kerjakan semua" — **Fase 6 = 33 tambahan ke
kategori yang sudah ada**, sesudah Fase 1 (Kategori 13) + Fase 2
(Kategori 14) + Fase 3 (Kategori 15) + Fase 4 (Kategori 16) +
Fase 5 (Kategori 17) selesai lokal. Dokumen ini mencatat delta
keputusan implementasi, hasil verifikasi tahap perencanaan
(2026-12-14: registry, slug, gradien, engine/lisensi ke registry
npm + isi tarball), arsitektur bersama, urutan sprint, dan
gerbang; semantik per tool tetap milik spec konsep (Single Source
of Truth). Rencana sprint: `tasks/plan-tambahan.md` · Todo:
`tasks/todo-tambahan.md`.

**Putusan headline spec yang tidak dilunakkan:** 33/33 JavaScript
(native atau Tier-3 wasm pihak ketiga), **nol TinyGo/Go baru**;
kategori tetap **18**, tidak ada kategori baru dan **gradien
kategori existing tidak diubah**; CSP produksi tidak dilonggarkan
(semua wasm/model/data bahasa/font self-host lazy per tool, CDN
runtime dilarang); berkas kirim mana pun <25 MiB (26.214.400 B);
unduhan model belasan MB hanya atas aksi eksplisit berlabel ukuran
(§1.4 spec, Delta D-3); lisensi copyleft (LGPL heic-to, LGPL LAME,
EPL Graphviz) dicatat apa adanya dengan berkas terpisah yang dapat
diganti + notice + tautan source (Delta D-4/D-5/D-6);
`transkripsi-audio` tetap ditunda — decoder Whisper-tiny 30,7 MB
>25 MiB, split-assembly belum diputuskan (Delta D-7); PPTX-ke-PDF
tidak dijanjikan v1; generator QRIS ditolak (hanya pembaca
payload); crop PDF bukan redaksi dan wajib diperingatkan;
`shamir-secret` nol penyimpanan + vektor tes + review kripto
sebelum live.

## Basis & target aritmetika (dihitung dari komposisi)

Basis Fase 6 terverifikasi perencanaan ini (HEAD `f8bd8df`, tree
bersih, registry 232 berkas `src/content/tools/*.json`, 18
kategori registry, `public/sitemap.xml` tepat 251 `<loc>`):
**232 tool / 18 kategori / sitemap 251 loc / build 252 halaman**
(sitemap = tool + kategori + beranda; build = sitemap + 404).
Aritmetika spec §2 (179→212, kategori 13) superseded oleh urutan
fase — komposisi tambahannya sama, basisnya bergerak (Delta D-1).
Target akhir ekspansi utuh: **265 tool / 18 kategori / sitemap
284 loc (265 + 18 + 1) / build 285 halaman (284 + 1)** — persis
angka indeks ekspansi. Census responsive = halaman build × 3
lebar (360/390/768), dihitung ulang dari keluaran audit tiap
sprint (akhir 285 × 3 = 855 cek).

Komposisi kategori rumah (basis aktual → sesudah Fase 6):

| Kategori rumah | Basis | + | Akhir | Tool tambahan |
| :--- | ---: | ---: | ---: | :--- |
| Gambar & Grafik | 27 | +5 | 32 | heic-ke-jpg, ocr-gambar, hapus-background, sensor-wajah, twibbon |
| Dokumen & PDF | 15 | +9 | 24 | edit-pdf, redaksi-pdf, pdf-ke-word, pdf-ke-excel, word-ke-pdf, ocr-pdf, bandingkan-pdf, pdf-booklet, potong-halaman-pdf |
| Developer, Kode & Format Data | 20 | +4 | 24 | excel-ke-json, sqlite-viewer, diagram-mermaid, graphviz |
| Desain, CSS, Warna & SVG | 15 | +2 | 17 | font-subset, teks-tulisan-tangan |
| Manipulasi Teks & Penulisan | 15 | +2 | 17 | bionic-reading, keterbacaan-teks |
| Arsip, File, Biner & CSV | 12 | +2 | 14 | ekstrak-7z-rar, epub-reader |
| Audio, Video & Media Lokal | 8 | +5 | 13 | potong-video, kompres-video, video-ke-gif, buat-gif, video-ke-mp3 |
| Matematika, Statistik & Konversi | 10 | +1 | 11 | kalkulator-ipk |
| Audit Keamanan Defensif & AppSec | 21 | +1 | 22 | email-header-analyzer |
| Kriptografi, Keamanan & Privasi | 15 | +1 | 16 | shamir-secret |
| Keuangan, Bisnis & Produktivitas | 8 | +1 | 9 | qris-decoder |
| 7 kategori lain (Jaringan 12, Hash 1, Karier 10, Gaji 13, Islami 10, Tes Perangkat 10, Acak 10) | 66 | 0 | 66 | — |
| **Total** | **232** | **+33** | **265** | kategori tetap **18** |

Urutan sprint mengikuti gelombang spec §8 (quick wins JS murni →
engine ringan → PDF/Office → OCR → video → model AI) yang
dipecah 2–4 tool/sprint dan digeser hanya oleh dependensi engine
bersama spec §3: `ocr-gambar` sebelum `ocr-pdf`; encoder GIF lahir
di `buat-gif` sebelum `video-ke-gif`; `excel-ke-json` sebelum
`pdf-ke-excel` (write-excel-file bersama); model AI terakhir
menunggu kebijakan unduhan Delta D-3. Tidak ada sprint fondasi
terpisah — fondasi bersama tumbuh di sprint pemilik pertamanya
(ponytail), karena tidak ada kategori/shell baru.

| Sprint | Isi | Tool/kat. | Sitemap/build | Census |
| :--- | :--- | :--- | :--- | ---: |
| TAM-1 | `twibbon` + `bionic-reading` + `kalkulator-ipk` + `qris-decoder` (quick wins JS murni) | 236/18 | 255/256 | 768 |
| TAM-2 | `pdf-booklet` + `potong-halaman-pdf` + `bandingkan-pdf` | 239/18 | 258/259 | 777 |
| TAM-3 | `keterbacaan-teks` + `teks-tulisan-tangan` + `font-subset` | 242/18 | 261/262 | 786 |
| TAM-4 | `email-header-analyzer` + `shamir-secret` (review kripto) | 244/18 | 263/264 | 792 |
| TAM-5 | `excel-ke-json` + `sqlite-viewer` | 246/18 | 265/266 | 798 |
| TAM-6 | `diagram-mermaid` + `graphviz` (EPL, Delta D-6) | 248/18 | 267/268 | 804 |
| TAM-7 | `ekstrak-7z-rar` + `epub-reader` (pin foliate, Delta D-8) | 250/18 | 269/270 | 810 |
| TAM-8 | `heic-ke-jpg` (LGPL, Delta D-4) + `ocr-gambar` (pipeline tesseract) | 252/18 | 271/272 | 816 |
| TAM-9 | `ocr-pdf` + `redaksi-pdf` | 254/18 | 273/274 | 822 |
| TAM-10 | `word-ke-pdf` + `pdf-ke-word` (mammoth/docx) | 256/18 | 275/276 | 828 |
| TAM-11 | `pdf-ke-excel` + `edit-pdf` (terbesar PDF, terakhir di klaster) | 258/18 | 277/278 | 834 |
| TAM-12 | `potong-video` + `kompres-video` + `buat-gif` (encoder GIF lahir) | 261/18 | 280/281 | 843 |
| TAM-13 | `video-ke-gif` + `video-ke-mp3` (LGPL LAME, Delta D-5) | 263/18 | 282/283 | 849 |
| TAM-14 | `hapus-background` + `sensor-wajah` (model AI, Delta D-3) | 265/18 | 284/285 | 855 |
| TAM-15 | Integrasi akhir (tanpa tool baru) | 265/18 | 284/285 | 855 |

## Status verifikasi tahap perencanaan (2026-12-14, dijalankan)

Semua butir di bawah dihitung/dibaca langsung sesi perencanaan ini
(skrip Python atas registry + `src/lib/categories.ts`; `npm view`
+ `npm pack` + inspeksi tarball untuk engine; tanpa install ke
repo, tanpa mengubah `package.json`, tanpa kode produk, tanpa
build). HEAD `f8bd8df`, tree bersih terverifikasi.

- **Registry & slug:** 232 entri, 18 kategori registry, sitemap
  basis tepat 251 loc. Ke-33 slug spec **nol tabrakan** terhadap
  registry aktual; slug ditunda `transkripsi-audio` juga bebas
  (tetap tidak dibangun). Seluruh tool saudara/rujukan spec
  terkonfirmasi ada di registry (antara lain `png-transparency-bg`,
  `delete-pdf-pages`, `pdf-extract-text`, `json-csv`,
  `sql-formatter`, `pixelate-tool`, `image-format-converter`,
  `zip-creator-extractor`, `tar-extractor-creator`,
  `qr-barcode-scanner`, `video-frame-extractor`, `pas-foto`,
  `kompres-target-kb`, `tanda-tangan`, `og-image-generator`,
  `meme-generator`, `unlock-pdf`) — target tautan silang dua arah
  dan pembeda kanibalisasi (§ Kanibalisasi).
- **Gradien:** ekstraksi regex atas `src/lib/categories.ts` = 261
  kemunculan / 251 pasangan unik / 244 unik tak-berarah (basis 232
  tool + gradien kategori + alias lama). **33 pasangan per-tool
  usulan perencanaan (Delta D-11) diaudit programatik: bebas
  tabrakan dua arah** terhadap seluruh pasangan existing, saling
  unik, dan tidak ada yang merupakan arah balik pasangan usulan
  lain maupun gradien kategori mana pun. Gradien kategori
  existing tidak disentuh fase ini.
- **Platform Fase 1 sudah nyata di kode** (Delta D-2):
  `faqJsonLd()` di `src/lib/seo.ts`, blok FAQ terlihat di
  `ToolLayout.astro`, `faq` + `tags` + `seoTitle` di skema
  `src/content.config.ts` — keputusan spec D7 (tags di skema)
  **sudah terlaksana** di fase sebelumnya, bukan pekerjaan Fase 6.
  Pola `CROSS_LINKS` di `src/pages/tools/[slug].astro` juga sudah
  ada. CSP `public/_headers` saat ini `connect-src 'self' blob:
  data:`, `worker-src 'self' blob:`, `frame-src 'self' blob:` —
  fase ini tidak mengubahnya dan tidak menambah origin (satu-
  satunya pelonggaran existing adalah halaman
  `site-reachability-checker`, tidak disentuh).
- **Fondasi existing yang dipakai ulang:** `pdfjs-dist` 6.5.438 +
  `pdf-lib` ^1.17.1 sudah dependensi (self-host `public/pdfjs/`
  via `scripts/prepare-pdfjs.mjs` — pola `prepare-*.mjs` yang sama
  untuk aset engine baru); `mediabunny` 1.66.6 sudah di repo
  (Kategori 11); `dompurify` ^3.5.1 sudah di repo (sanitasi
  mermaid/graphviz/EPUB); pipeline existing `pdf-pipeline`,
  `media-pipeline`, `file-pipeline` (termasuk `archive-tree.ts` +
  `budget.ts` anti-zip-bomb), `text-pipeline`, `math-pipeline`,
  `sec-pipeline`, `crypto-pipeline`, `qr-pipeline` (pemindaian QR
  untuk `qris-decoder`), `csv-pipeline` (grid untuk
  `excel-ke-json`/`sqlite-viewer`).
- **Font tulisan tangan sudah ada** (Delta D-10): `public/fonts/`
  memuat Caveat 600 (51.220 B), Dancing Script 600 (25.940 B),
  Great Vibes (42.800 B) woff2 self-host + teks `OFL-*.txt`
  masing-masing (dari `tanda-tangan` Kategori 13) — `teks-tulisan-
  tangan` memakai ulang ketiganya, nol font baru; cakupan glyph
  Indonesia-nya tetap probe TAM-3 (U7).
- **`pas-foto` v1 tanpa AI** (Fase 1) berarti ORT **belum** pernah
  dikirim situs ini — `hapus-background` adalah pengiriman ORT
  pertama, tidak ada salinan bersama yang sudah live; sinergi
  spec §3(2) berlaku ke depan, bukan fakta hari ini.
- **Belum ada halaman/berkas notice lisensi terpusat** di repo
  (`src/pages/` hanya beranda/kategori/tool/404; teks OFL font ada
  di `public/fonts/`). Rencana pengiriman notice: Delta D-12.

## Verifikasi engine & lisensi (2026-12-14, registry npm + tarball)

Versi + lisensi diverifikasi ke registry npm (`npm view`) dan,
untuk copyleft/ukuran varian kirim, ke isi tarball (`npm pack` +
inspeksi berkas). **Ukuran unpacked npm bukan ukuran kirim** —
kolom ukuran menyebut berkas varian yang benar-benar akan dikirim
bila sudah terukur dari tarball; yang belum terukur dinyatakan
probe sprint pemiliknya, bukan ditebak. Semua engine dimuat
**lazy hanya di halaman tool pemakai** (chunk dinamis/worker/aset
`prepare-*.mjs` ke `public/<engine>/` berversi), beranda/katalog
tetap 0 referensi `.wasm` dan 0 chunk Fase 6.

| Komponen (tool) | Versi terverifikasi | Lisensi terverifikasi | Ukuran varian kirim terukur / status | Lazy + notice |
| :--- | :--- | :--- | :--- | :--- |
| heic-to (`heic-ke-jpg`) | **1.6.7** = spec | **LGPL-3.0-or-later** (field npm `LGPL-3.0`; LICENSE tarball "version 3 or any later"; libheif 1.23.6 + libde265 1.0.16 di dalamnya menurut README tarball) | `dist/csp/heic-to.min.js` 3.224.697 B mentah / gzip 784.340 B (wasm tertanam base64; Brotli probe TAM-8). Entry CSP-strict `heic-to/csp` terkonfirmasi ada | Chunk terpisah dapat diganti + worker; notice LGPL-3.0 + source libheif/libde265 (D-4, D-12) |
| tesseract.js + tesseract.js-core (`ocr-gambar`, `ocr-pdf`) | **7.0.0 / 7.0.0** = spec (core adalah dependensi `^7.0.0`; `latest` core 6.1.2 adalah jebakan — pin eksplisit 7.0.0) | Apache-2.0 / Apache-2.0 | Core SIMD-LSTM wasm 2.857.601 B (+ glue 89.271 B); varian non-SIMD LSTM 2.855.361 B; JS tesseract 62.961 B + worker 111.307 B. Data bahasa `ind`/`eng` lazy per bahasa (spec: gz 1.194.182 / 2.952.873 B — verifikasi ulang hash+ukuran saat vendoring TAM-8) | Worker + data bahasa self-host per pilihan; atribusi Apache-2.0 (D-12). Default CDN tesseract.js **wajib ditimpa** path same-origin |
| onnxruntime-web (`hapus-background`) | **1.31.1** = spec | MIT | Varian kirim tunggal `ort-wasm-simd-threaded.wasm` **14.848.852 B mentah / gzip 3.792.479 B** — di atas kelas 12–13 MB spec, tetap <25 MiB. Varian asyncify 28.747.738 B, jsep 29.520.971 B, jspi 17.920.659 B **tidak dikirim** (asyncify/jsep >25 MiB) | Aset berversi self-host, worker, hanya atas aksi eksplisit berlabel (D-3); atribusi MIT |
| u2netp model (`hapus-background`) | — (bobot) | Apache-2.0 (ekspor rembg MIT) per spec | 4.574.861 B (spec, terverifikasi web 12 Des; hash+ukuran verifikasi ulang saat vendoring TAM-14). Total unduhan pertama mentah ±19,4 MB (ORT+model), gzip kelas ±8 MB — label UI dari angka terukur probe, bukan spec | Vendoring berversi + hash tercatat di manifest aset (D-13); cache sesudah unduhan pertama |
| @mediapipe/tasks-vision + BlazeFace (`sensor-wajah`) | **1.4.0** = spec | Apache-2.0 | `wasm/vision_wasm_internal.wasm` **14.754.812 B mentah / gzip 4.168.539 B** — di atas kelas ±11 MB spec, tetap <25 MiB; bundle JS 156.393 B. Model BlazeFace short-range 229.746 B (spec; verifikasi ulang vendoring). Hanya satu varian wasm dikirim | Worker/module, aksi eksplisit berlabel (D-3); atribusi Apache-2.0. Alternatif detektor di atas ORT tetap dievaluasi probe TAM-14 |
| pdfjs-dist / pdf-lib (9 tool PDF) | 6.5.438 / 1.17.1, **sudah di repo** | Apache-2.0 / MIT | Sudah terkirim lazy pola existing; chunk editor/redaksi probe sprint pemilik | Pola existing; atribusi sudah berjalan |
| docx (`pdf-ke-word`) | **9.16.2** = spec | MIT | Unpacked 20.638.008 B (banyak varian); berkas dist terbesar 1.818.192 B — chunk tree-shake persis probe TAM-10 | Lazy chunk; atribusi MIT |
| write-excel-file / read-excel-file (`excel-ke-json`, `pdf-ke-excel`, `word-ke-pdf`) | **4.1.13** = spec / **9.3.27** (spec 9.3.26, naik patch — Delta D-9) | MIT / MIT | Bundle write 74.553 B; read chunk persis probe TAM-5 (unpacked 2.837.803 B bukan kiriman) | Lazy; atribusi MIT. SheetJS/ExcelJS tetap dihindari per spec |
| mammoth (`word-ke-pdf`) | **1.13.1** = spec | BSD-2-Clause | `mammoth.browser.min.js` 405.200 B (chunk bundler persis probe TAM-10) | Lazy; atribusi BSD-2 |
| sql.js (`sqlite-viewer`) | **1.17.0** = spec | MIT (SQLite public domain) | `sql-wasm-browser.wasm` 688.280 B / gzip 336.401 B + glue 62.144 B — cocok kelas spec | Worker; atribusi MIT |
| mermaid (`diagram-mermaid`) | **12.4.1** = spec | MIT, **tetapi dependensi elkjs 0.12.2 berlisensi EPL-2.0 OR GPL-3.0-or-later** (terverifikasi `npm view elkjs`) dan chunk ELK min 1.622.287 B ada di tarball | 290 chunk, total 21.266.640 B semua varian — kiriman adalah chunk per jenis diagram yang benar-benar terimpor; ukuran per diagram probe TAM-6 | Lazy per diagram + sanitasi DOMPurify existing. **ELK tidak ditawarkan dan chunk-nya wajib absen dari `dist/`** (stub/alias + asersi build) atau EPL diterima sadar — Delta D-6 |
| @hpcc-js/wasm-graphviz (`graphviz`) | **1.32.1** = spec | Wrapper Apache-2.0 (field npm), **Graphviz 16.1.2 di dalamnya EPL-2.0** — terkonfirmasi teks `THIRD-PARTY-NOTICES.txt` di tarball (juga expat 2.9.0 CC0-1.0 AND MIT). Ini menutup U4 spec untuk Graphviz | `dist/index.js` 831.007 B / gzip 643.982 B (wasm tertanam) | Worker; notice EPL-2.0 + source Graphviz, berkas terpisah (D-6, D-12) |
| opentype.js / wawoff2 / fontkit (`font-subset`) | **2.0.2** (spec 2.0.1, naik patch — D-9) / **2.0.1** = spec / **3.0.0** = spec (cadangan probe) | MIT / MIT / MIT | opentype dist 537.990 B; wawoff2 compress binding 948.640 B + decompress 322.684 B (kelas di bawah ±1,4 MB spec; keduanya lazy terpisah per arah); fontkit chunk probe bila dipakai | Worker + lazy per arah konversi; atribusi MIT |
| libarchive.js (`ekstrak-7z-rar`) | **2.0.2** = spec | Wrapper MIT (LICENSE tarball), libarchive BSD-2-Clause per spec (kode RAR sendiri, bukan unRAR) | `dist/libarchive.wasm` 1.002.547 B / gzip 485.049 B + worker-bundle 61.634 B — cocok kelas ±1,0 MB spec. Isi build (komponen kripto lama) probe TAM-7 | Sandbox worker + anggaran anti-zip-bomb existing; atribusi MIT+BSD-2 |
| foliate-js (`epub-reader`) | **Tanpa rilis upstream**; npm `foliate-js@1.0.1` maintainer pihak ketiga (`shmandadi`, terverifikasi `npm view`) — **jangan ambil dari npm** | MIT | Tarball npm 375.648 B unpacked hanya referensi; pin commit upstream + manifest (D-8) atau DIY zip+DOMParser dari probe | Vendor pin + sandbox isi buku; atribusi MIT |
| mediabunny (5 tool video) | **1.66.6 di repo** (latest 1.66.7) | MPL-2.0 | Sudah terkirim Kategori 11 di atas WebCodecs | Pola existing; notice MPL-2.0 (D-12) |
| @mediabunny/mp3-encoder (`video-ke-mp3`) | **1.66.6** dipilih menyamai mediabunny repo (1.66.7 juga ada; peer `mediabunny ^1.0.0`) — Delta D-9 | Paket MPL-2.0 (field npm), **LAME di dalamnya LGPL-2.0-or-later** — terkonfirmasi `licenses/lame/COPYING` (GPL Library v2) + README tarball "LGPL v2 or later". Ini menutup U4 spec untuk LAME | Bundle min 474.684 B / gzip 118.172 B; worker 387.324 B (probe persis TAM-13 pada 1.66.6) | Hanya dimuat saat MP3 dipilih; notice LGPL terpisah + tautan mp3dev.org, berkas dapat diganti (D-5, D-12) |
| modern-gif / gifenc (`buat-gif`, `video-ke-gif`) | **2.1.0 / 1.0.3** = spec | MIT / MIT | modern-gif index 39.746 B + worker 32.507 B; gifenc esm 9.098 B — pilihan final dari probe kualitas palet/kecepatan TAM-12 | Worker encoder bersama dua tool; atribusi MIT |
| @huggingface/transformers (`transkripsi-audio` ditunda) | 4.3.2 = spec | Apache-2.0 | Tidak dikirim fase ini (gerbang G1–G4 spec §5.7.6 belum lolos) | — |
| Font tulisan tangan OFL (`teks-tulisan-tangan`) | Caveat/Dancing Script/Great Vibes **sudah di repo** | OFL-1.1 (teks di `public/fonts/OFL-*.txt`) | 51.220 / 25.940 / 42.800 B woff2 | Lazy FontFace; nol font baru (D-10) |
| JS murni nol dependensi | — | — | `twibbon`, `bionic-reading`, `kalkulator-ipk`, `qris-decoder`, `keterbacaan-teks`, `email-header-analyzer`, `shamir-secret`, `pdf-booklet`, `potong-halaman-pdf`, `bandingkan-pdf`, `redaksi-pdf`, `edit-pdf` (pdf.js/pdf-lib existing) | — |

**Vonis yang gugur oleh realitas: tidak ada.** Semua versi spec
masih ada; dua naik patch (read-excel-file, opentype.js); dua
ukuran runtime AI lebih besar dari kelas spec (ORT 14,85 MB,
MediaPipe 14,75 MB mentah) tetapi tetap di bawah gerbang 25 MiB
dan gzip-nya kelas 3,8–4,2 MB — konsekuensinya label unduhan
Delta D-3 memakai angka terukur ini, bukan angka spec. Satu
jebakan baru ditemukan perencanaan: **elkjs di dalam mermaid
(EPL-2.0 OR GPL-3.0-or-later)** — ditangani Delta D-6, bukan
diselundupkan.

## Delta & keputusan (nomor, dapat diarahkan ulang Aris)

Keputusan pemilik spec §9 (D1–D7) diambil sesuai rekomendasi spec
di bawah delegasi "kerjakan semua", dicatat sebagai delta fase ini
yang dapat diarahkan ulang Aris kapan pun sebelum sprint
pemiliknya berjalan.

- **D-1 Basis bergerak:** aritmetika spec §2 (179→212/13 kategori)
  superseded urutan fase; basis aktual 232/18/251/252, target
  265/18/284/285. Komposisi 33 tambahan + kategori rumah persis
  spec; `transkripsi-audio` + appendix §11 di luar hitungan.
- **D-2 Platform sudah ada:** FAQ terlihat + FAQPage, skema
  `tags` (spec D7), pola CROSS_LINKS — semua nyata dari Fase 1–5.
  Fase 6 tidak punya sprint platform; tiap tool menulis
  `keywords` = `tags` identik, FAQ tampil = schema persis (spec
  §4 menulis 3 FAQ/tool; pola fase sebelumnya 5 — Fase 6 menulis
  **5 FAQ/tool**, 3 dari spec + 2 turunan batas jujur tool itu,
  agar konsisten dengan 53 tool ekspansi sebelumnya).
- **D-3 Kebijakan unduhan model (spec D1): diterima dengan syarat
  §1.4 spec** — ukuran terukur dinyatakan sebelum unduh, hanya
  atas aksi eksplisit, progres jujur, cache sesudahnya, tidak
  pernah di beranda/katalog. Angka label dari probe sprint
  pemilik (ORT+u2netp mentah ±19,4 MB/gzip kelas ±8 MB;
  MediaPipe+BlazeFace mentah ±15,0 MB/gzip kelas ±4,4 MB; OCR
  core+bahasa per pilihan), bukan angka konsep. Menolak delta ini
  = TAM-14 (dan sebagian TAM-8) tidak jalan.
- **D-4 LGPL heic-to (spec D2): diterima** pola lamejs — chunk
  `heic-to/csp` terpisah dapat diganti + notice LGPL-3.0-or-later
  + tautan source heic-to/libheif/libde265. Alternatif decoder
  HEIC permisif yang layak tidak ada; menolak = tidak ada tool
  HEIC.
- **D-5 LGPL LAME (spec D3): diterima** — notice LGPL-2.0-or-later
  sendiri (field npm hanya MPL-2.0), encoder hanya dimuat saat
  MP3 dipilih, tautan mp3dev.org sesuai permintaan lisensi LAME.
  Alternatif WAV/Opus saja kehilangan intent "mp3".
- **D-6 EPL Graphviz + ELK mermaid (spec D4, diperluas):**
  Graphviz EPL-2.0 (terkonfirmasi tarball, bukan lagi UNVERIFIED)
  diterima copyleft lemah tingkat modul + notice + source.
  Untuk mermaid: **layout ELK tidak ditawarkan v1 dan chunk
  elkjs wajib absen dari `dist/`** (alias/stub saat build +
  asersi grep dist di gerbang TAM-6); bila pengecualian itu
  terbukti mustahil tanpa memfork mermaid, sprint berhenti dan
  melapor — menerima EPL elkjs adalah keputusan Aris terpisah,
  bukan bawaan diam-diam.
- **D-7 Split-assembly transkripsi (spec D5): tetap ditunda.**
  `transkripsi-audio` tidak dibangun, halamannya tidak dibuat,
  query-nya tidak ditargetkan fase ini; gerbang G1–G4 spec
  §5.7.6 utuh untuk keputusan masa depan.
- **D-8 Pin foliate-js (spec D6): vendor pin commit upstream +
  manifest + lisensi**, bukan paket npm pihak ketiga; isi buku
  terskrip di-sandbox iframe tanpa `allow-scripts`. Bila probe
  TAM-7 menunjukkan pin terlalu rapuh (API berubah, MOBI bocor ke
  jalur EPUB, sanitasi gagal fixture), turun ke DIY
  zip+DOMParser untuk baca+ekstrak dasar dan catat sebagai delta
  sprint — bukan memaksa pin.
- **D-9 Versi pin eksplisit:** semua engine dipin versi persis
  tabel verifikasi (tanpa `^`) mengikuti pola `package.json`
  existing. Naik patch dari spec: read-excel-file **9.3.27**,
  opentype.js **2.0.2**. mediabunny **tetap 1.66.6** (tidak naik
  ke 1.66.7 demi fase ini) dan mp3-encoder dipin **1.66.6**
  menyamai; tesseract.js-core dipin **7.0.0** eksplisit (latest
  registry 6.1.2 akan salah ambil bila tidak dipin).
- **D-10 Font tulisan tangan memakai ulang** Caveat/Dancing
  Script/Great Vibes OFL yang sudah terkirim; nol font baru.
  Framing kreator/kartu ucapan spec §5.4.2 mengikat copy halaman.
- **D-11 Gradien per-tool usulan perencanaan** (diaudit bebas
  tabrakan dua arah, lihat verifikasi): heic-ke-jpg
  `#f43f5e→#be185d`, ocr-gambar `#0ea5e9→#0e7490`,
  hapus-background `#d946ef→#7e22ce`, sensor-wajah
  `#ef4444→#be123c`, twibbon `#ec4899→#b45309`, edit-pdf
  `#6366f1→#1d4ed8`, redaksi-pdf `#ef4444→#334155`, pdf-ke-word
  `#3b82f6→#0369a1`, pdf-ke-excel `#22c55e→#047857`, word-ke-pdf
  `#3b82f6→#4338ca`, ocr-pdf `#06b6d4→#0369a1`, bandingkan-pdf
  `#8b5cf6→#4338ca`, pdf-booklet `#fbbf24→#ea580c`,
  potong-halaman-pdf `#f97316→#b45309`, excel-ke-json
  `#10b981→#15803d`, sqlite-viewer `#0284c7→#1e40af`,
  diagram-mermaid `#14b8a6→#0e7490`, graphviz `#a855f7→#6d28d9`,
  font-subset `#c026d3→#6b21a8`, teks-tulisan-tangan
  `#ec4899→#be123c`, bionic-reading `#38bdf8→#3b82f6`,
  keterbacaan-teks `#14b8a6→#047857`, ekstrak-7z-rar
  `#f59e0b→#a16207`, epub-reader `#fb923c→#d97706`, potong-video
  `#8b5cf6→#7e22ce`, kompres-video `#c084fc→#7c3aed`,
  video-ke-gif `#ec4899→#a21caf`, buat-gif `#d946ef→#be185d`,
  video-ke-mp3 `#8b5cf6→#be185d`, kalkulator-ipk
  `#6366f1→#6d28d9`, email-header-analyzer `#ef4444→#c2410c`,
  shamir-secret `#2dd4bf→#059669`, qris-decoder
  `#10b981→#0f766e`. Glyph per tool dipilih sprint pemilik,
  unik terhadap registry glyph existing.
- **D-12 Pengiriman notice lisensi:** teks lisensi/notice pihak
  ketiga dikirim sebagai berkas statis `public/licenses/*.txt`
  (bukan halaman — aritmetika sitemap/build tidak berubah),
  ditautkan dari blok "Engine & lisensi" di bawah workspace tiap
  tool pemakai copyleft/MPL (heic-to, graphviz, mp3-encoder,
  mediabunny) + atribusi permisif ringkas untuk sisanya; berkas
  copyleft tetap chunk/aset terpisah yang dapat diganti. Notice
  existing font OFL tidak dipindah.
- **D-13 Aset model/data berversi + hash:** u2netp, BlazeFace,
  data bahasa tesseract (`ind`/`eng`) di-vendor ke repo dengan
  nama berversi + SHA-256 tercatat di manifest aset sprint
  pemilik, di-cache agresif (`_headers` pola `/pdfjs/*`), ukuran
  dinyatakan di UI sebelum unduhan pertama. Tidak ada fetch
  runtime ke Hugging Face/Google Storage/CDN mana pun; build
  tidak mengunduh aset (reproduksibel).
- **D-14 Cap berlabel dari probe, bukan tebakan:** cap berkas/
  halaman/durasi/baris/entri/DB per tool ditetapkan sprint
  pemilik dari probe memori/waktu dan ditegakkan sebelum kerja
  mahal dengan pesan beralasan (spec §1.6); angka final dicatat
  di adendum rencana ini pada TAM-15.

## Kanibalisasi vs tool saudara (pembeda wajib di judul/deskripsi)

Setiap tool baru menautkan 3–5 tool terkait spec §5 dan tool lama
menautkan balik di TAM-15; kalimat pembeda dua arah wajib ada di
deskripsi kedua tool bila ditandai †.

| Tool baru | Saudara terdekat | Pembeda |
| :--- | :--- | :--- |
| heic-ke-jpg † | image-format-converter | Decoder HEIC/HEIF khusus (konverter umum tidak mendecode HEIC di semua browser) |
| ocr-gambar † | pdf-extract-text, ocr-pdf | OCR foto/scan; extract-text hanya lapisan teks existing; ocr-pdf untuk dokumen |
| hapus-background † | png-transparency-bg, pas-foto | Segmentasi AI subjek vs transparansi warna polos; pas-foto untuk foto formal |
| sensor-wajah † | pixelate-tool | Deteksi wajah otomatis + tambah manual vs sensor manual penuh |
| twibbon | image-collage, meme-generator | Frame kampanye transparan + rasio story vs kolase/meme bebas |
| edit-pdf | tanda-tangan, merge-pdf | Anotasi/formulir di atas PDF existing; bukan ubah teks existing |
| redaksi-pdf † | pii-redact, potong-halaman-pdf | Penghapusan permanen terverifikasi ekstraksi vs redaksi teks; crop hanya menyembunyikan |
| pdf-ke-word † | pdf-extract-text, ocr-pdf | DOCX terstruktur layout kasar vs teks polos; scan diarahkan ocr-pdf |
| pdf-ke-excel | excel-ke-json, csv-viewer | Deteksi tabel PDF → XLSX vs konversi spreadsheet existing |
| word-ke-pdf | markdown-to-pdf, pdf-ke-word | DOCX/XLSX → PDF semantik; PPTX dinyatakan belum didukung |
| ocr-pdf † | pdf-extract-text, ocr-gambar | Lapisan teks searchable untuk PDF scan vs ekstraksi lapisan existing |
| bandingkan-pdf | diff-checker | Diff visual+teks per halaman PDF vs diff teks umum |
| pdf-booklet | merge-pdf, rotate-reorder-pdf | Imposisi N-up/booklet siap cetak vs gabung/urut halaman |
| potong-halaman-pdf † | delete-pdf-pages | Judul wajib "potong margin" (crop) vs menghapus halaman |
| excel-ke-json † | json-csv | XLSX multi-sheet + pemetaan kolom vs CSV↔JSON |
| sqlite-viewer † | sql-formatter | Buka/query berkas .db vs memformat teks SQL |
| diagram-mermaid | graphviz, markdown-editor | Sintaks Mermaid flowchart/sequence/gantt vs DOT graf |
| graphviz | diagram-mermaid | Bahasa DOT + engine layout vs sintaks Mermaid |
| font-subset | fluid-typography-calculator | Subset/konversi berkas font vs hitung skala tipografi |
| teks-tulisan-tangan | tanda-tangan, meme-generator | Teks → tulisan tangan di kertas vs tanda tangan nama |
| bionic-reading | word-counter, keterbacaan-teks | Mode baca fiksasi vs hitung kata/skor keterbacaan |
| keterbacaan-teks | word-counter, bionic-reading | Skor + sorotan kalimat sulit Bahasa Indonesia vs statistik kata |
| ekstrak-7z-rar † | zip-creator-extractor, tar-extractor-creator | Format 7z/RAR libarchive vs ZIP/TAR existing |
| epub-reader | zip-creator-extractor, bionic-reading | Baca/ekstrak EPUB terstruktur vs arsip mentah/mode baca teks tempel |
| potong-video † | video-frame-extractor, audio-trimmer | Trim rentang video vs ambil bingkai/potong audio |
| kompres-video | kompres-target-kb, potong-video | Target resolusi/bitrate video vs target KB gambar |
| video-ke-gif † | buat-gif, video-frame-extractor | GIF dari klip video vs dari rangkaian gambar |
| buat-gif † | video-ke-gif, image-collage | GIF dari gambar berurutan vs klip video/kolase statis |
| video-ke-mp3 | audio-trimmer, potong-video | Ekstrak trek audio video vs potong berkas audio |
| kalkulator-ipk | percentage-calculator, statistics-calculator | IPS/IPK + simulasi target SKS vs persen/statistik umum |
| email-header-analyzer | email-auth, headers-audit | Rantai Received + verdict dari header tempel vs audit DNS/header HTTP |
| shamir-secret | bip39-mnemonic-generator, aes-gcm-encryptor | Pecah rahasia ambang k-of-n vs buat mnemonic/enkripsi kata sandi |
| qris-decoder † | qr-barcode-scanner, qr-code-generator | Payload EMVCo/QRIS + CRC + merchant vs isi QR generik; pembaca bukan pembuat |

## Arsitektur bersama & guardrail implementasi

- **Lazy per tool, beranda/katalog bersih.** Setiap engine berat
  adalah chunk/aset lazy halaman tool-nya saja; asersi dist tiap
  sprint: beranda/katalog 0 `.wasm`, 0 chunk Fase 6, 0 request
  eksternal (bukti CSP/self-host).
- **Worker untuk kerja berat:** decode HEIC, OCR, inferensi
  ORT/MediaPipe, ekstraksi arsip, subset font, query SQLite,
  render Graphviz, encode GIF/MP3, transcode video (bg-jobs
  `window.__feeJobs` untuk proses >±3 detik, batal nyata, tanpa
  janji ETA). Wasm pihak ketiga tidak memakai `wasm_exec.js`
  Go/TinyGo.
- **Sinergi yang mengikat urutan:** pipeline tesseract
  (ocr-gambar → ocr-pdf); encoder GIF (buat-gif → video-ke-gif);
  read/write-excel-file (excel-ke-json → pdf-ke-excel/word-ke-pdf);
  mammoth+docx (word-ke-pdf/pdf-ke-word); pdf.js render + pdf-lib
  tulis + kanvas halaman bersama (9 tool PDF, tumbuh dari TAM-2);
  mediabunny + probe WebCodecs (5 tool video); pohon ArchiveListing
  + anggaran anti-zip-bomb existing (ekstrak-7z-rar, epub-reader);
  pola unduhan-berlabel + cache + worker bersama untuk
  hapus-background/sensor-wajah/OCR (runtime-nya berbeda — jangan
  menjanjikan "satu runtime AI").
- **Intro kategori diperbarui** (`CATEGORY_INTROS` hitungan + isi)
  di sprint pertama yang menyentuh kategori itu dan diaudit akhir
  TAM-15; `llms.txt` + indeks pencarian mengikuti registry.
- **Penyimpanan lokal:** bawaan tanpa penyimpanan; preferensi
  kecil hanya konvensi `free.*.v1` dapat dihapus; shamir-secret
  dan sensor-wajah nol penyimpanan adalah syarat.
- **Kejujuran kapabilitas:** format/codec yang ditampilkan = hasil
  probe browser pengguna; opsi tak terprobe tidak tampil lalu
  gagal; batas jujur spec §5 per tool tampil di halaman, bukan
  hanya di rencana ini.

## Gerbang tiap sprint (Definition of Done repo + aturan pemilik)

Build hijau (`npm run build` termasuk build:wasm; `astro build`
gerbangnya, `astro check` hang di VM ini), satu build sekali jalan
(toolchain PATH + `GOTMPDIR` pola fase sebelumnya, cek `ps` dulu),
regresi Node hijau, census responsive dari dist (0 meluber
360/390/768), smoke CDP per tool 0 console error + 0 request
eksternal, screenshot desktop + mobile 390px keadaan
terisi/berinteraksi diperiksa mata sebelum commit, audit target
sentuh ≥44px (primer ≥52px) terukur rendered, alternatif
non-gesture setara, `prefers-reduced-motion` dihormati, CSS elemen
JS root-anchored `:global`, FAQ 5 tampil = schema, keywords = tags
identik, pencarian dua jalur posisi 0 kueri representatif, nol
tautan mati, ukuran chunk/aset lazy dari dist dilaporkan terhadap
25 MiB/berkas + Delta D-3, aritmetika sprint dari dist, commit
lokal Bahasa Indonesia per sprint terverifikasi. Push + deploy
per milestone atas persetujuan Aris — bukan bagian sprint mana
pun di fase ini.

## Register UNVERIFIED (dibawa dari spec §10, diperbarui perencanaan)

- **U1** Volume pencarian semua tool — kualitatif saja; tidak ada
  angka volume yang boleh dikutip.
- **U2** Ukuran kirim persis yang tersisa: chunk mermaid per jenis
  diagram, chunk docx/mammoth/read-excel-file hasil bundler,
  Brotli heic-to/graphviz, ukuran kawat ORT/MediaPipe/model di
  Cloudflare. (Terukur perencanaan: ORT 14.848.852 B, MediaPipe
  14.754.812 B, tesseract core SIMD-LSTM 2.857.601 B, sql.js
  688.280 B, libarchive 1.002.547 B, wawoff2 948.640/322.684 B,
  heic-to csp 3.224.697 B, graphviz 831.007 B, mp3-encoder bundle
  474.684 B — semua <25 MiB.)
- **U3** Kualitas u2netp rambut/kerudung/produk Indonesia;
  akurasi tesseract `ind` scan KTP/ijazah; wajah terlewat
  BlazeFace kerumunan. Fixture sprint pemilik, dinyatakan angka
  fixture bukan klaim umum.
- **U4** ~~Versi EPL Graphviz / LGPL LAME~~ **tertutup
  perencanaan:** Graphviz 16.1.2 EPL-2.0 dan LAME LGPL-2.0-or-later
  terkonfirmasi dari tarball 2026-12-14.
- **U5** Matriks codec WebCodecs Safari/Firefox/Android +
  kecepatan encode HP kelas bawah/thermal — probe TAM-12/13,
  tanpa janji ETA.
- **U6** Rumus keterbacaan Bahasa Indonesia — komponen divalidasi
  korpus berlabel TAM-3, skor indikator relatif bukan standar
  resmi; Flesch Inggris mentah dilarang.
- **U7** Cakupan glyph Indonesia font tulisan tangan existing;
  perilaku foliate-js pada pin terpilih — probe TAM-3/TAM-7.
- **U8** Cap aman per tool — dari probe memori perangkat lemah
  sprint pemilik (Delta D-14).
- **U9** (baru) Pengecualian chunk elkjs dari build mermaid tanpa
  memfork — dibuktikan TAM-6 atau sprint berhenti melapor (D-6).
- **U10** (baru) Jalan ORT/MediaPipe tanpa COOP/COEP
  (single-thread) + SIMD saja di browser target — probe TAM-14;
  tidak ada COOP/COEP baru yang dijanjikan.

## Adendum TAM-12 (2026-12-15, implementer)

- **Probe GIF (keputusan tercatat):** 12 bingkai sintetis
  480×360 — gifenc 1.0.3 (MIT): 1.098.962 B, 1.549 ms, MSE
  palet 30,9; modern-gif 2.1.0 tanpa worker: 1.112.445 B,
  13.816 ms, MSE 31,2, plus dependensi modern-palette.
  Dipilih **gifenc 1.0.3 pin eksak** (esm 9.098 B) di worker
  sendiri (`src/workers/gif-worker.ts`), dipakai bersama
  TAM-13. Notice `public/licenses/gifenc-MIT.txt`.
- **Matriks WebCodecs (U5, sebagian):** Chromium headless 159
  di VM ini — encode+decode AVC/VP9/AV1/VP8 bisa, HEVC tidak;
  encode Opus bisa, **AAC tidak** (hasil MP4 di browser
  seperti ini tanpa audio, dinyatakan di UI + saran WebM).
  Safari/Firefox/Android + thermal HP tetap **UNVERIFIED**.
  Opsi format hanya tampil aktif sesudah probe
  `canEncodeVideo/canEncodeAudio` mediabunny.
- **Cap berlabel (D-14, pilihan implementer):** video
  ≤200 MB, durasi ≤30 menit, re-encode ≤3840×2160 (hasil
  BufferTarget utuh di RAM); GIF ≤60 bingkai, kanvas
  ≤800 px/sisi, gambar ≤25 MB, delay 20–5000 ms; potong
  minimum 0,1 dtk.
- mediabunny 1.66.6 MPL-2.0 existing dipakai ulang; notice
  `public/licenses/mediabunny-MPL-2.0.txt`. Chunk dist:
  mediabunny 763.882 B mentah/193.387 gzip (lazy halaman
  tool), gif-worker 9.490 B/4.143 gzip.

## Adendum TAM-13 (2026-12-15, implementer)

- **video-ke-gif:** rentang timeline warisan TAM-12,
  bingkai diambil mediabunny CanvasSink pada fps/lebar
  terpilih, encode gifenc worker bersama buat-gif.
  Pratinjau loop adalah bingkai nyata hasil dekode
  (lebar pratinjau maks 480 px, dilabeli), bukan video
  yang dipercepat. Cap berlabel (D-14): rentang
  ≤20 detik, ≤240 bingkai, lebar ≤640 px, fps 5–24,
  anggaran 45 jt piksel-bingkai; perkiraan >10 MB
  diperingatkan dengan saran turun fps/lebar.
- **video-ke-mp3:** waveform dari dekode streaming
  AudioBufferSink (peaks per bucket, PCM utuh tidak
  ditampung), rentang handle + input waktu, pratinjau
  dengar segmen, format MP3/WAV/Opus chip bitrate
  (MP3 96–320, Opus 64–192 kbps; WAV PCM 16-bit tanpa
  chip), mode encode ulang presisi vs salin trek apa
  adanya dilabeli (salin hanya bila codec sumber cocok
  tujuan). Tanpa trek audio ditolak jelas; codec tak
  terdecode disebut namanya, salin trek tetap ditawarkan
  bila cocok.
- **LAME (D-5/D-12):** @mediabunny/mp3-encoder pin
  eksak **1.66.6** menyamai mediabunny repo (paket
  MPL-2.0; LAME 3.100 di dalamnya LGPL-2.0-or-later,
  terkonfirmasi `licenses/lame/COPYING` tarball).
  Chunk dist terpisah 474.682 B mentah/121.380 gzip,
  hanya dirujuk rantai impor dinamis mp3-engine
  (579 B) dan hanya dimuat sesudah klik ekspor MP3
  tanpa encoder native — terbukti asersi dist + urutan
  request smoke. WAV/Opus/salin trek tidak memuatnya.
  Notice `public/licenses/lame-LGPL-2.0-or-later.txt`
  (pengakuan www.mp3dev.org + tautan sumber LAME dan
  pembungkus + teks LGPL penuh); tautan mp3dev.org juga
  di blok Engine & lisensi halaman. CSP tidak diubah:
  `worker-src 'self' blob:` + `'wasm-unsafe-eval'`
  existing sudah menampung worker blob LAME.
- Probe Chromium headless VM ini: MP3 native tidak ada
  (jalur LAME yang teruji smoke), encode Opus bisa,
  WAV PCM bisa; contoh WebM/Opus salin trek OggS,
  fixture AAC salin-ke-MP3 nonaktif jujur, HEVC disebut
  namanya di video-ke-gif. Safari/Firefox/Android +
  thermal HP tetap **UNVERIFIED** (U5/U8).
- Aritmetika 263/18/282/283, census 849.

## Adendum TAM-14 (2026-12-15, implementer)

- **Keputusan probe gerbang AI (U10, delta sprint):**
  sensor-wajah memakai detektor **YuNet 2023mar**
  (232.589 B, BSD-3-Clause, OpenCV Zoo Apache-2.0) di
  atas **onnxruntime-web 1.31.1** yang sama dengan
  hapus-background, menggantikan rencana awal
  @mediapipe/tasks-vision 1.4.0 + BlazeFace. Angka
  probe Chromium headless tanpa COOP/COEP di bawah
  CSP situs persis: ORT varian tunggal
  `ort-wasm-simd-threaded.wasm` 14.848.852 B jalan
  single-thread (SharedArrayBuffer tidak tersedia,
  `numThreads=1`), inferensi u2netp 320² 2,5–3,1
  detik, YuNet 640² 57–221 ms; fixture kerumunan
  komposit 7/7 wajah (skor 0,908–0,922), potret
  1 wajah skor 0,946, fixture produk 0 positif
  palsu; matte potret sudut latar 0, pita tepi
  2,52%, produk sintetis fg 17,4%. MediaPipe
  delegate CPU **gagal** di lingkungan tanpa WebGL
  ("activeTexture") dan menambah runtime kedua
  14.754.812 B; satu runtime membuat unduhan tool
  kedua tinggal modelnya dari cache. BlazeFace
  tidak di-vendor; @mediapipe/tasks-vision tidak
  masuk package.json. Spec §5.1.4 memang memerintahkan
  evaluasi alternatif ORT ini dengan keputusan dari
  angka probe.
- **Label unduhan (D-3):** hapus-background
  19.502.176 B mentah (ORT JS 53.725 + glue 24.738 +
  wasm 14.848.852 + u2netp 4.574.861; gzip ±8,1 MB),
  sensor-wajah 15.159.904 B mentah (gzip ±4,0 MB);
  sesudah engine ter-cache label menyusut ke model
  saja (4.574.861 / 232.589 B) dan menyatakannya.
  Aset diunduh main thread dengan progres byte +
  batal, ditransfer ke worker; wasmBinary disuntikkan
  agar tidak ada unduhan diam-diam. Varian
  asyncify/jsep/jspi tidak dikirim (asersi dist).
- **Model vendoring (D-13):** `public/models/
  u2netp-rembg-v0.0.0.onnx` SHA-256 309c8469…f4ddd8
  (Apache-2.0, ekspor rembg MIT) dan `public/models/
  yunet-2023mar.onnx` SHA-256 8f2383e4…552fa4;
  notice `public/licenses/onnxruntime-MIT.txt`,
  `u2netp-Apache-2.0.txt`, `yunet-BSD-3-Clause.txt`.
  Foto contoh kedua tool `public/contoh/
  foto-contoh.jpg` 720×899 potret resmi domain
  publik (atribusi di notice YuNet).
- **Kualitas jujur (U3):** matte rambut halus/
  kerudung menyatu latar/produk kaca pada foto
  Indonesia nyata **UNVERIFIED** (fixture probe:
  potret resmi + produk sintetis + kerumunan
  komposit); UI menyatakan di bawah remove.bg,
  matte 320², kuas perbaiki disediakan. Wajah
  kecil/miring/bermasker bisa terlewat; pita
  peringatan + tambah manual adalah bagian tool;
  bukan anonim terjamin, plat nomor bukan cakupan,
  tanpa identifikasi biometrik. Sensor dibakar ke
  piksel keluaran (bukti unit varians runtuh +
  nol piksel asli bocor; bukti smoke varians
  wilayah wajah) dan EXIF terhapus karena encode
  ulang kanvas.
- **Cap berlabel (D-14):** berkas ≤25 MB, sisi
  proses ≤4.000 px (diperkecil berlabel), mask
  koreksi ≤1.600 px; CSP tidak diubah (worker-src
  blob + wasm-unsafe-eval existing cukup, tanpa
  COOP/COEP). Safari/Firefox/Android + HP kelas
  bawah tetap **UNVERIFIED**.
- Aritmetika 265/18/284/285, census 855 — kategori
  Gambar & Grafik lengkap 32 tool, ekspansi 33/33.

## Adendum TAM-15 — Integrasi akhir Fase 6 (2026-12-15, implementer)

- **Aritmetika akhir dari dist:** 265 tool / 18 kategori /
  sitemap 284 `<loc>` (seluruhnya arc.ai.id, unik) / build
  285 halaman (284 index + 404); llms.txt 265/265 tool
  persis registry. Komposisi kategori akhir terverifikasi
  registry + kartu halaman kategori: Gambar 32, PDF 24,
  Developer 24, Desain 17, Teks 17, Arsip 14, Audio/Video
  13, Matematika 11, AppSec 22, Kriptografi 16, Keuangan 9;
  7 kategori lain tak berubah (Jaringan 12, Hash 1, Karier
  10, Gaji 13, Islami 10, Tes Perangkat 10, Acak 10). Intro
  11 kategori tersentuh menyebut hitungan akhir yang benar.
- **Audit programatik 33 tool:** FAQ 5 tampil = FAQPage
  schema = registry 33/33; keywords = tags identik 33/33;
  gradien delta D-11 nol tabrakan dua arah terhadap seluruh
  gradien tool (265) + kategori, gradien kategori existing
  tak berubah; glyph 33/33 ada dan unik; CROSS_LINKS dua
  arah lengkap untuk seluruh tautan keluar 33 tool (satu
  asimetri integrasi ditemukan dan diperbaiki sprint ini:
  edit-pdf kini menaut balik bandingkan-pdf); nol tautan
  mati dari 19.730 tautan internal seluruh dist.
- **Pencarian dua jalur:** kueri representatif 33 tool
  posisi 0 di search.wasm DAN fallback JS palet (indeks
  tertanam 265 entri); spot-check kanibalisasi 20 kueri
  saudara (konversi format gambar, hapus halaman pdf,
  ekstrak teks pdf, json csv, format sql, pixelate, scan
  qr, hitung kata, kompres gambar, potong audio, frame
  video, transparansi png, tanda tangan, bip39, spf dmarc,
  kolase gambar, markdown pdf, dll.) tetap menempatkan
  tool saudara di posisi teratas — tool baru tidak merebut
  kueri generik saudara.
- **Regresi + census:** regresi penuh 137 berkas / 2.281
  tes hijau; census responsive 285 × 3 = 855 cek
  (360/390/768) 0 meluber. Build penuh EXIT 0.
- **Lisensi/notice:** 19 berkas `public/licenses/*.txt`
  (opentype, wawoff2, read/write-excel-file, sql.js,
  mermaid, graphviz EPL-2.0, libarchive, fflate, heic-to
  LGPL-3.0, tesseract, mammoth, docx, gifenc, mediabunny
  MPL-2.0, lame LGPL-2.0-or-later, onnxruntime, u2netp,
  yunet) seluruhnya tertaut dari blok Engine & lisensi
  halaman pemakai; berkas copyleft terpisah dapat diganti.
  19 dependensi baru Fase 6 seluruhnya pin eksak delta D-9;
  @mediapipe/tasks-vision, modern-gif, foliate-js, fontkit,
  @huggingface/transformers tidak masuk package.json
  (gugur probe / ditunda). Chunk ELK tetap absen — yang
  terkirim hanya stub 166 B yang menolak layout ELK;
  varian ORT asyncify/jsep/jspi absen, varian tunggal
  ort-wasm-simd-threaded.wasm 14.848.852 B.
- **Ukuran + lazy:** berkas dist terbesar 25.274.003 B
  (dev-openapi.wasm existing) — seluruh berkas <25 MiB
  (26.214.400 B); beranda + 18 halaman kategori nol chunk
  engine/wasm/model Fase 6 (hanya tautan kartu tool).
- **CSP:** diff `public/_headers` terhadap basis fase
  f8bd8df hanya (a) blok cache immutable same-origin
  /heic/*, /tesseract/*, /ort/*, /models/* dan (b)
  pengetatan audit header 2026-12-14 (frame-ancestors
  'none' + Permissions-Policy) — tidak ada direktif CSP
  yang dilonggarkan dan tidak ada origin baru.
- **transkripsi-audio:** tetap tanpa slug registry, tanpa
  halaman dist, tanpa entri sitemap/llms.txt, tanpa
  referensi di src — gerbang G1–G4 utuh untuk keputusan
  masa depan (delta D-7).
- **Screenshot review:** 11 halaman kategori tersentuh +
  9 tool spot-check (twibbon, edit-pdf, diagram-mermaid,
  heic-ke-jpg, ocr-gambar, potong-video, hapus-background,
  shamir-secret, qris-decoder) desktop 1280 + mobile 390
  diperiksa mata di
  ~/workspace/design-screenshots/ekspansi-fase6-tam15/;
  sentuh spot-audit ≥44px (overlay field AcroForm edit-pdf mengikuti geometri field contoh ±13px dengan tombol Berikutnya ≥52px sebagai alternatif), 0 console exception, 0 request
  eksternal pada halaman yang dibuka.
- **Register UNVERIFIED akhir:** U1 volume pencarian tetap
  kualitatif. U2 tertutup terukur dari dist (chunk/aset per
  engine tercatat adendum sprint pemilik; ukuran kawat
  Brotli Cloudflare tetap belum terukur sampai deploy).
  U3 kualitas u2netp rambut/kerudung/produk + akurasi
  tesseract ind + wajah terlewat YuNet pada foto Indonesia
  nyata tetap UNVERIFIED (angka fixture saja). U4 tertutup
  perencanaan. U5 matriks WebCodecs Safari/Firefox/Android
  + thermal HP tetap UNVERIFIED. U6 skor keterbacaan
  indikator relatif, bukan standar resmi. U7 glyph font
  tulisan tangan terprobe TAM-3; foliate gugur ke DIY
  TAM-7. U8 cap berlabel delta D-14 tercatat per sprint
  (video ≤200 MB/30 mnt, GIF ≤60 bingkai/800 px, AI
  ≤25 MB/4.000 px, dll.); perangkat lemah nyata belum
  teruji. U9 tertutup: ELK dikecualikan terbukti dist.
  U10 tertutup probe TAM-14: ORT single-thread tanpa
  COOP/COEP jalan; Safari/Firefox/Android tetap
  UNVERIFIED. Uji perangkat nyata (sentuh, kamera/mic,
  Safari/Firefox, clipboard) tetap pekerjaan manual Aris.
- **Status:** Fase 6 dan ekspansi utuh SELESAI lokal
  265/18/284/285, todo 88/88. Milestone siap push +
  deploy atas persetujuan Aris — tidak dieksekusi sprint
  ini.
