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

Status terukur 2026-12-22 (akhir Part 3): **134 tool EN /
8 kategori EN / 151 halaman EN** (134 tool + 8 kategori + beranda +
mega-indeks + 7 halaman info), build 567 halaman, sitemap 566 URL
ber-alternate hreflang. Tes kebocoran `tests/i18n-en.test.mjs`
memindai HTML mentah seluruh `dist/en/**`.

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
- **Part 3 — SELESAI lokal 2026-12-22, menunggu milestone Aris**:
  Developer/Kode (34/34), Kriptografi (19/19), Audit Keamanan/AppSec
  (22/22), Jaringan/DevOps (12/12) — +84 tool EN (50 → 134), +2
  kategori EN baru (AppSec, Jaringan), sitemap 480 → 566. Pesan engine
  Go (dev/crypto/sec) diterjemahkan sisi klien via modul engine-i18n
  per pipeline; data khas Indonesia (mock-data, diceware) tetap data
  Indonesia dengan UI/SEO Inggris yang menjelaskannya.
- **Part 4**: Teks & Penulisan, Desain/CSS/Warna/SVG, Arsip/File/CSV,
  Audio/Video/Media, **plus 31 tool gambar/PDF bespoke yang belum
  tertugaskan rencana awal** (workspace khas per tool, bukan konfigurasi
  generik): app-icon-letter-favicon, bandingkan-pdf,
  batch-image-processor, dokumen-ke-pdf-lanjutan, editor-excel-xlsx,
  efek-gambar-suite, foto-profil-frame-caption, gabung-gambar-pro,
  green-screen-signature, hapus-background, heic-ke-jpg, image-compare,
  image-cropper, image-viewer-dimensions, markdown-to-pdf, ocr-gambar,
  ocr-pdf, pdf-atur-halaman-pro, pdf-booklet, pdf-inspector-pro,
  pdf-ke-excel, pdf-ke-word, pixelate-tool,
  placeholder-image-generator, potong-halaman-pdf, pratinjau-docx,
  redaksi-pdf, screenshot-mockup, sensor-wajah, twibbon, word-ke-pdf.
  Alasan penugasan ke Part 4 (bukan Part 2b): pekerjaan UI bespoke-nya
  sekelas dengan beban media/desain Part 4, dan Part 3 yang permintaan
  globalnya tertinggi tidak tertunda; Aris bisa mengalihkan.
- **Part 5**: Matematika/Statistik/Konversi, Keuangan/Bisnis,
  Acak/Permainan/Kreator, Tes Perangkat & Ketik.
- **Part 6**: khas Indonesia — Karier & Administrasi Indonesia,
  Kalkulator Gaji/Pajak/UMKM, Islami & Budaya (dataset resmi tetap,
  penjelasan Inggris).
- **Part 7**: Lab Keamanan 68 misi (dunia virtual + hint + penilaian).

Setiap part: overlay + workspace Inggris + tes kebocoran bahasa +
hreflang/sitemap terverifikasi + screenshot desktop/mobile, milestone
per part dengan kartu Aris, resubmit sitemap sekali per part.

## Gerbang Part 1

Build penuh, suite hijau, sensus 390px 0 meluber, hreflang/canonical/
sitemap alternate benar, tidak ada string Indonesia pada halaman EN
(tes otomatis daftar kata), screenshot beranda EN + tool EN
desktop/mobile.
