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

- **Part 1 (ini)**: infrastruktur i18n + beranda EN + kategori EN yang
  terisi + halaman trust EN (about/contact/faq/privacy/terms) +
  flagship global lewat komponen bersama GenericImageTool & PdfTool dan
  komponen sederhana: image-compressor, image-format-converter,
  bulk-image-resizer, exif-stripper, favicon-generator,
  color-palette-extractor, image-to-base64, merge-pdf, compress-pdf,
  split-pdf, pdf-to-images, images-to-pdf, protect-pdf, unlock-pdf,
  json-format, password-generator, qr-code-generator, sha256-hash.
  Pusat Privasi & benchmark EN menyusul Part 2 (dasbor fungsional).
- **Part 2**: studio/editor flagship (studio-3d, viewer-model-3d,
  pdf-reader-annotator, edit-pdf, photo-editor, csv-studio,
  social-image-maker, screenshot-studio) + Pusat Privasi/benchmark EN +
  sisa tool gambar & PDF konfigurasi generik.
- **Part 3**: Developer/Kode, Kriptografi, Audit Keamanan/AppSec,
  Jaringan/DevOps (string teknis, permintaan global tinggi).
- **Part 4**: Teks & Penulisan, Desain/CSS/Warna/SVG, Arsip/File/CSV,
  Audio/Video/Media.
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
