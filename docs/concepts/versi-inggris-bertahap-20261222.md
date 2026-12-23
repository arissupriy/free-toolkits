# Versi Inggris bertahap (i18n) — konsep & rencana part

Perintah Aris 2026-12-22: "mulai bertahap, semua yang ada di website, bagi
menjadi beberapa part, dan tetap SEO". Seluruh situs akhirnya berbahasa
Inggris di samping Bahasa Indonesia; dikerjakan per part, SEO dijaga.

## Arsitektur

- **Rute**: Bahasa Indonesia tetap di root (`/`, `/tools/<slug>/`,
  `/kategori/<slug>/`) — URL lama tidak berubah, tidak ada redirect.
  Inggris di prefix `/en/` (`/en/`, `/en/tools/<slug>/`,
  `/en/categories/<en-slug>/`, `/en/about/` dst). Slug tool sama di kedua
  bahasa (slug sudah kebanyakan Inggris/Netral; mengganti slug per bahasa
  memecah pasangan hreflang dan cross-link).
- **Overlay registry**: terjemahan konten tool di
  `src/content/tools-en/<slug>.json` (title, seoTitle, description,
  keywords/tags, faq, howTo, dan label field workspace bila konfigurasi
  generik). Kehadiran berkas overlay = tool tersedia dalam Inggris.
  Sitemap, hreflang, beranda EN, dan kategori EN semuanya diturunkan dari
  himpunan overlay ini — satu sumber kebenaran, angka dinamis per locale.
- **Chrome**: kamus `src/lib/i18n.ts` (nav, footer, layout tool/info,
  beranda, kategori). Komponen workspace menerima prop `locale`;
  string workspace diterjemahkan per komponen saat tool-nya masuk part.
  Tool TIDAK diterbitkan dalam Inggris sebelum workspace-nya Inggris —
  tidak ada kebocoran Bahasa Indonesia di halaman EN.
- **SEO**: canonical per locale (self-referencing), hreflang
  `id`/`en`/`x-default` (x-default = versi Indonesia) hanya untuk
  pasangan yang benar-benar ada, `og:locale`, JSON-LD `inLanguage`,
  meta description Inggris dengan sufiks jujur Inggris. Sitemap satu
  berkas dengan `xhtml:link` alternate per URL berpasangan (pola Google),
  prioritas sama dengan versi ID. llms.txt tetap Indonesia; llms EN
  menyusul bila katalog EN cukup besar (dicatat, bukan diam-diam).
- **Switcher bahasa**: di header, menaut ke pasangan halaman bila ada,
  selain itu ke beranda locale tujuan. Hreflang tidak pernah menunjuk
  halaman yang belum ada.
- **Hitungan dinamis**: beranda EN menyebut jumlah tool Inggris yang
  benar-benar tersedia (dari overlay), bukan 388. Kategori EN hanya
  dibuat untuk kategori yang punya tool Inggris; kategori lain menyusul
  bersama tool-nya (menghindari halaman tipis).
- **Tool khas Indonesia** (SNPMB, zakat, PPN, gaji, diceware Indonesia):
  UI dan SEO diterjemahkan pada part-nya, dataset/label resmi tetap
  apa adanya dan dijelaskan dalam Inggris (mis. "Indonesian VAT (PPN)").
  Tidak ada angka regulasi yang diubah oleh terjemahan.
- **Lab Keamanan** (68 misi): misi adalah konten naratif + dunia virtual
  berbahasa Indonesia; diterjemahkan sebagai part tersendiri terakhir
  (string dunia virtual, hint, dan penilaian), bukan sekadar overlay.

## Pembagian part (388 tool / 18 kategori)

Status terukur 2026-12-23 (akhir Part 7, lokal, Part 5+6+7 menunggu
milestone gabungan atas perintah Aris; yang live tetap Part 4,
sitemap 674): **seluruh situs Inggris selesai lokal — 388/388 tool
EN / 18/18 kategori EN tuntas / 68/68 misi Lab EN / 415 halaman
EN** (388 tool + 18 kategori + beranda + mega-indeks + 7 halaman
info), build 831 halaman, sitemap lokal 830 URL (415 ID + 415 EN)
ber-alternate hreflang — resubmit sitemap berikutnya = 830 URL,
sekali setelah milestone gabungan Part 5+6+7. Gerbang akhir
seluruh situs hijau semua: build penuh (wasm `--force` 14 modul),
suite 2888/2888 (tes kebocoran `tests/i18n-en.test.mjs` memindai
HTML mentah seluruh `dist/en/**`), sensus @390px 831 halaman
0 meluber, smoke CDP lab-en 637/637 (68 misi EN + jalur main tiap
kelompok + jalan buntu + hint + penilaian flag + 0 console error
+ 0 request eksternal) plus target ditambal misi EN membuktikan
serangan yang sama gagal (401, Inggris), spot-check ID lab utuh,
JSON-LD `inLanguage` EN 415×"en" 0×"id" dan ID 415×"id" 0×"en",
hreflang id/en/x-default + canonical self + og:locale sampel dua
arah termasuk kategori Security Lab dan misi EN, cross-link EN
0 mati, beranda ID+EN nol wasm/chunk lab/berat. Audit
kelengkapan: setiap tool ID ber-overlay EN, setiap misi
ber-overlay misi EN + SEO, `COMPONENT_FILES` EN mencakup semua
slug lab. Gerbang menemukan satu cacat copy basi (halaman EN
masih menyebut terjemahan "in stages/so far" padahal tuntas);
diperbaiki dinamis-kondisional pada commit penutup. Sisa belum
Inggris: tidak ada. UNVERIFIED: perangkat nyata (sentuh,
Safari/Firefox, clipboard) untuk workspace EN termasuk lab,
pengindeksan Google atas halaman EN baru, llms.txt EN (belum
dibuat; llms tetap Indonesia).

- **Part 1 — SELESAI, LIVE 2026-12-22**: infrastruktur i18n + beranda EN
  + kategori EN yang terisi + halaman trust EN
  (about/contact/faq/privacy/terms) + 18 flagship global lewat komponen
  bersama GenericImageTool & PdfTool dan komponen sederhana:
  image-compressor, image-format-converter, bulk-image-resizer,
  exif-stripper, favicon-generator, color-palette-extractor,
  image-to-base64, merge-pdf, compress-pdf, split-pdf, pdf-to-images,
  images-to-pdf, protect-pdf, unlock-pdf, json-format,
  password-generator, qr-code-generator, sha256-hash.
- **Part 2 — SELESAI, LIVE 2026-12-22**:
  fondasi subkomponen bersama ber-prop locale (HTML mentah EN bebas
  string ID) + 24 tool gambar & PDF konfigurasi generik (chunk B) +
  8 studio/editor flagship (studio-3d, viewer-model-3d,
  pdf-reader-annotator, edit-pdf, photo-editor, csv-studio,
  social-image-maker, screenshot-studio; chunk C1–C3) + Pusat Privasi
  EN (`/en/privacy-center/`) & benchmark EN (`/en/benchmark/`, chunk D).
  Total Part 2: +32 tool EN (18 → 50) + 2 halaman info EN.
- **Part 3 — SELESAI, LIVE 2026-12-22**:
  Developer/Kode (34/34), Kriptografi (19/19), Audit Keamanan/AppSec
  (22/22), Jaringan/DevOps (12/12) — +84 tool EN (50 → 134), +2
  kategori EN baru (AppSec, Jaringan), sitemap 480 → 566. Pesan engine
  Go (dev/crypto/sec) diterjemahkan sisi klien via modul engine-i18n
  per pipeline; data khas Indonesia (mock-data, diceware) tetap data
  Indonesia dengan UI/SEO Inggris yang menjelaskannya.
- **Part 4 — SELESAI, LIVE 2026-12-22**
  (chunk A–L): Manipulasi Teks & Penulisan 20/20, Desain/CSS/Warna/SVG
  19/19, Arsip/File/Biner/CSV 18/18 (+16 baru; 2 sudah Inggris dari
  part sebelumnya), Audio/Video/Media Lokal 19/19, **plus 31 tool
  gambar/PDF bespoke** (workspace khas per tool, bukan konfigurasi
  generik): 17 gambar bespoke → Gambar & Grafik tuntas 45/45, dan 14
  PDF bespoke → Dokumen & PDF tuntas 30/30. Daftar bespoke:
  app-icon-letter-favicon, bandingkan-pdf, batch-image-processor,
  dokumen-ke-pdf-lanjutan, editor-excel-xlsx, efek-gambar-suite,
  foto-profil-frame-caption, gabung-gambar-pro, green-screen-signature,
  hapus-background, heic-ke-jpg, image-compare, image-cropper,
  image-viewer-dimensions, markdown-to-pdf, ocr-gambar, ocr-pdf,
  pdf-atur-halaman-pro, pdf-booklet, pdf-inspector-pro, pdf-ke-excel,
  pdf-ke-word, pixelate-tool, placeholder-image-generator,
  potong-halaman-pdf, pratinjau-docx, redaksi-pdf, screenshot-mockup,
  sensor-wajah, twibbon, word-ke-pdf. Total Part 4: +105 tool EN
  (134 → 239), +3 kategori EN baru (Teks, Desain, Audio/Video; Arsip
  sudah punya halaman EN) → 11 kategori EN, 10 kategori tuntas penuh
  (kategori EN ke-11, Acak/Permainan/Kreator, baru 1/13 lewat
  social-image-maker dari Part 2), sitemap 566 → 674, build 567 → 675.
  Alasan penugasan bespoke ke Part 4 (bukan Part 2b) tercatat di
  riwayat dokumen ini: pekerjaan UI bespoke-nya sekelas beban
  media/desain Part 4, dan Part 3 tidak tertunda.
- **Part 5 — SELESAI lokal 2026-12-23, menunggu milestone gabungan
  Part 5+6+7 atas perintah Aris**
  (chunk A `458b0fa`, B `5492746`, C `a9fd18c`, D `99070b6`):
  Matematika/Statistik/Konversi 13/13, Keuangan/Bisnis/
  Produktivitas 12/12, Acak/Permainan/Kreator Sosial 13/13
  (12 baru; 1 sudah Inggris dari part sebelumnya), Tes Perangkat
  & Ketik 10/10. Total Part 5: +47 tool EN (239 → 286), +3
  kategori EN baru (Matematika, Keuangan, Tes Perangkat; Acak
  sudah punya halaman EN) → 14 kategori EN, keempat belasnya
  tuntas penuh, sitemap 674 → 724, build 675 → 725. Gerbang akhir
  Part 5 menemukan cacat lama JSON-LD `inLanguage:"id"` pada
  14 kategori EN + mega-indeks `/en/tools/` (`collectionJsonLd()`
  meng-hardcode `'id'`); diperbaiki `ccbe9ff` dengan tes regresi
  dist — EN kini 0 kemunculan `id`, ID tetap 0 kemunculan `en`.
- **Part 6 — SELESAI lokal 2026-12-23, menunggu milestone gabungan
  Part 5+6+7 atas perintah Aris** (chunk A `f3724c6`, B `e8af3f2`,
  C `cf368c5`): khas Indonesia — Karier & Administrasi Indonesia
  10/10 (chunk A), Kalkulator Gaji, Pajak & UMKM 14/14 (chunk B),
  Islami & Budaya 10/10 (chunk C); dataset/label resmi tetap apa
  adanya, UI dan SEO Inggris yang menjelaskannya. Total Part 6:
  +34 tool EN (286 → 320), +3 kategori EN baru → 17 kategori EN,
  ketujuh belasnya tuntas penuh (satu-satunya kategori belum
  Inggris: Lab Keamanan), sitemap lokal 724 → 761, build
  725 → 762. Gerbang akhir hijau tanpa cacat (angka di status
  terukur di atas); tidak ada commit perbaikan.
- **Part 7 — SELESAI lokal 2026-12-23, menunggu milestone gabungan
  Part 5+6+7 atas perintah Aris** (chunk A `a9a81d7` fondasi +
  etika & G1 7 misi, B `78d2630` G2a 9, C `36a2e42` G2b 11,
  D `c2a2463` Kasus CVE + G3a 14, E `fa6dd7d` G3b 18,
  F `7ffe31c` G4 9; chunk penutup gerbang akhir + dokumen ini):
  Lab Keamanan 68/68 misi Inggris — dunia virtual, hint,
  penilaian, jalan buntu, dan target ditambal, bukan sekadar
  overlay; kategori EN ke-18 Security Lab. Total Part 7:
  +68 tool EN (320 → 388/388 tuntas), sitemap lokal 761 → 830,
  build 762 → 831. Dengan ini versi Inggris seluruh situs
  selesai lokal; yang tersisa hanya milestone gabungan
  Part 5+6+7 (push + deploy atas kartu Aris) dan satu resubmit
  sitemap 830 URL sesudahnya.

Setiap part: overlay + workspace Inggris + tes kebocoran bahasa +
hreflang/sitemap terverifikasi + screenshot desktop/mobile, milestone
per part dengan kartu Aris, resubmit sitemap sekali per part.

## Gerbang Part 1

Build penuh, suite hijau, sensus 390px 0 meluber, hreflang/canonical/
sitemap alternate benar, tidak ada string Indonesia pada halaman EN
(tes otomatis daftar kata), screenshot beranda EN + tool EN
desktop/mobile.
