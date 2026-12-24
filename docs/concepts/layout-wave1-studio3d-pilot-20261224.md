# Pilot Layout Wave 1 — Studio 3D (2026-12-24)

Contoh pertama konsep layout per tool
(`~/workspace/research_notes/layout-per-tool-20261224/report.md`),
dikerjakan lokal atas perintah Aris "Contohkan layout Studio 3D".
Belum push/deploy; milestone menunggu perintah Aris.

## Delta keputusan yang diambil dari rekomendasi laporan

1. **Wave 1 Editor/Studio dulu** (bukan keluarga generik gambar+PDF):
   fondasi arketipe dibuktikan di tool tersulit.
2. **Bottom nav situs disembunyikan di mobile selama editor aktif**:
   satu bar bawah (bar panel editor), jalan pulang lewat header situs
   di atas (logo/menu/cari tetap terlihat).
3. **Header editor satu baris**: ikon + H1 judul SEO penuh terpotong
   visual satu baris (tooltip judul penuh) + lencana privasi (desktop)
   + Bagikan + semat. Layar penuh tetap berlabel di topbar editor
   tepat di bawahnya. Breadcrumb dan baris chip keluar dari jalur
   kanvas; breadcrumb JSON-LD, kategori di bawah, splash, share ganda,
   dan seluruh SEO di bawah workspace tidak berubah.

## Fondasi yang digeneralisasi ke Wave 1

- `compactEditor` di `ToolLayout` menjadi arketipe editor opt-in:
  `data-layout="editor"` di `<main>`, gutter sempit, header satu
  baris, gaya halaman hanya terbit di halaman arketipe ini.
- Token `--ed-site-bottom` di `EditorChrome` (bawaan 68px di atas
  bottom nav situs; arketipe editor mengeset 0) dipakai dock dan
  sheet inspector mobile, jadi editor non-app ikut benar saat
  bottom nav situs mati.
- Editor varian app mengisi sisa viewport pertama lewat
  `--ed-chrome` yang kini sesuai chrome nyata (124px desktop,
  116px mobile), bukan perkiraan lama 200/196px.
- EN wajib ikut sejak pilot: Studio EN sebelumnya belum compact,
  itu sebabnya kanvas EN jauh lebih kecil dari ID.

## Yang belum digeneralisasi (pilot)

- Field registry `layout` belum dibuat; pilot masih opt-in per slug
  di dua halaman `[slug].astro`. Wave 1 penuh memindahkannya ke
  registry agar daftar arketipe dinamis.
- Editor non-app (dock EditorChrome) belum diuji visual dengan
  bottom nav mati; token offset sudah siap, screenshot per tool
  tetap gerbang wave-nya.
- Tinggi stage editor non-app belum mengisi viewport; hanya varian
  app (Studio 3D) yang terbukti di pilot ini.

## Fondasi Wave 1 (chunk sesudah pilot, 2026-12-24)

Ketiga butir di atas digeneralisasi sebagai fondasi, belum konsep
per tool:

- Field registry `layout` (enum 10 arketipe wave di
  `src/lib/tool-layout.ts`, skema konten memakainya) dan 39 tool
  Wave 1 ditandai `layout: "editor"` di JSON registry-nya. Halaman
  `[slug]` ID+EN meneruskan `entry.data.layout` ke ToolLayout;
  opt-in `compactEditor` per slug hilang. Daftar/angka arketipe
  dibaca dinamis dari registry (tes layout-wave1-fondasi).
- Editor non-app di arketipe editor: `.ed-root` pas 100% (aturan
  calc+margin negatif pembatal padding workspace lama ditimpa hanya
  di halaman arketipe), desktop tinggi definit sisa viewport
  pertama dengan scroll internal rail/stage/inspector, mobile stage
  dominan + dock sticky bottom 0 + sheet inspector bottom 0 di
  seluruh rentang ≤900px (termasuk tablet 768–900px), label Layar
  penuh tampil di mobile. Editor di luar arketipe tidak berubah.
- Tool arketipe editor tanpa EditorChrome (markdown-editor,
  css-grid-flexbox-playground) tetap kartu workspace berpadding,
  hanya lebih lebar + header ringkas; migrasi ke EditorChrome
  adalah sisa per keluarga, bukan fondasi ini.
- Sisa Wave 1 sesudah fondasi: konsep stage/inspector per tool
  (keluarga EditorChrome bersama, lalu 2 tool non-EditorChrome),
  screenshot per tool sebagai gerbang tiap chunk.

## Chunk keluarga VISUAL (12 tool, 2026-12-24)

photo-editor, viewer-model-3d, screenshot-studio,
foto-profil-frame-caption, social-image-maker,
green-screen-signature, efek-gambar-suite, gabung-gambar-pro,
image-compare, palette-background-generator,
app-icon-letter-favicon, image-viewer-dimensions. CSS presentasi
ter-scope per root tool, logika/ekspor tidak berubah. Screenshot
desktop 1440 + mobile 390 tiap tool ID, EN sampel 3 tool:
`~/workspace/design-screenshots/layout-wave1-visual-20261224/`.

Perbaikan utama dari review visual: intro viewer-model-3d jadi
strip ringkas menyatu di atas stage (stage desktop 13,0% -> 36,7%
viewport, tinggi 20,5% -> 58,1%; batas lengkap tetap di panel
inspector "Batas"); bar aksi satu baris geser mobile di
photo/screenshot/foto-profil/social/green/efek/gabung/compare/
palette (sebelumnya 2-4 baris sebelum kanvas); catatan stage
social tidak lagi flex-basis 190px di kolom mobile dan label grup
rail tidak menabrak chip preset; kanvas pas tinggi stage desktop
(photo/screenshot/foto-profil/social/green/efek/gabung); preset
gradien social target 44px; hex palette tidak membungkus mobile;
pratinjau app-icon berkelompok di tengah stage; strip thumbnail
tunggal image-viewer disembunyikan. Stage mobile (% tinggi
viewport): photo 117->94,6, screenshot 95,4->70,9, social
135,5->87,9, app-icon 109,6->82,2, sisanya 61-77. WebGL headless
viewer tetap error lingkungan (dicatat, bukan regresi).

## Chunk keluarga MEDIA/DOKUMEN (10 tool, 2026-12-24)

video-suite-lanjutan, audio-joiner-silence, pdf-reader-annotator,
audio-inspector-spectrogram, pdf-inspector-pro,
video-crop-mute-rotate, editor-excel-xlsx, pdf-atur-halaman-pro,
dokumen-ke-pdf-lanjutan, pratinjau-docx. CSS presentasi ter-scope
per root tool, logika/ekspor tidak berubah. Screenshot desktop
1440 + mobile 390 tiap tool ID, EN sampel 3 tool:
`~/workspace/design-screenshots/layout-wave1-media-dokumen-20261224/`.

Perbaikan utama dari review visual: rail thumbnail/halaman
pdf-reader + pdf-inspector mobile jadi strip horizontal (stage
pdf-reader mobile mulai y=655 -> y=262, halaman dominan terlihat
di viewport pertama, toolbar anotasi sticky di atas dock);
keadaan awal editor-excel + pratinjau-docx jadi stage dropzone
dominan dengan tombol contoh sebagai bar jempol sticky mobile,
strip awal menyusut satu baris sesudah berkas terbuka dan padding
kartu workspace internal (data-workspace di layout) tidak lagi
menyempitkan stage; video suite/crop mengisi/tengah stage;
waveform audio-joiner di tengah panel timeline dengan transport
sticky di atas dock mobile; waveform+spektrogram berbagi tinggi
stage dan transport sticky; grid halaman pdf-atur dan panel mode
dokumen-ke-pdf mengisi stage; bar aksi satu baris dengan info
berkas/judul disembunyikan mobile agar aksi primer tidak terdorong
keluar layar. Stage desktop 75,7% tinggi viewport (excel/docx
keadaan awal: dropzone dominan, stage grid/halaman sesudah
berkas dimuat); stage mobile 63,3% (pdf-reader 87,4%,
pdf-inspector 79,2%, audio-inspector 72,4% — halaman/panel
dominan, sisa status di bawah lipatan, dock tetap satu bar).

## Chunk keluarga DATA/TEKS/DEV (8 tool, 2026-12-24)

csv-studio, markdown-suite, text-studio, json-studio,
html-css-js-playground, css-grid-flexbox-playground,
markdown-editor, design-css-bundle. Screenshot desktop 1440 +
mobile 390 tiap tool ID, EN sampel 3 tool (markdown-editor,
css-grid-flexbox-playground, csv-studio):
`~/workspace/design-screenshots/layout-wave1-data-dev-20261224/`,
termasuk keadaan termuat contoh csv-studio dan sheet panel
Kontrol/Pratinjau mobile.

Dua tool non-EditorChrome dimigrasikan ke kontrak EditorChrome
tanpa mengubah logika: markdown-editor editor|pratinjau setara
berdampingan di desktop (toolbar format di atas editor, panel
Draft di inspector), mobile editor dominan + dock Pratinjau/Draft;
css-grid-flexbox-playground panggung grid/flex dominan mengisi
stage, kontrol + CSS jadi panel inspector (dock Kontrol/CSS/Item
terpilih), BottomSheet lama dinetralkan agar satu sheet/satu bar
bawah. Keduanya: topbar Layar penuh berlabel, status bar, shortcut
shell (Ctrl/⌘+S ekspor/salin CSS kontainer).

Per tool: csv-studio keadaan awal dropzone stage dominan + aksi
contoh penuh selebar jempol (dock tersembunyi sebelum data),
sesudah data termuat strip sumber menyusut dan grid tabel dominan;
markdown-suite/text-studio editor + hasil berbagi tinggi stage,
bar operasi/hasil satu baris di mobile dengan aksi unduh terlihat;
json-studio pohon mengisi stage, bar kontrol satu baris (hitungan
node tidak mendorong tombol di mobile); html-css-js-playground
editor kode + pratinjau setara mengisi stage (mobile bertumpuk,
keduanya terlihat); design-css-bundle panel mode + CSS hasil
mengisi stage/inspector, spesimen skala tidak terpotong mobile.
Layout mobile pas viewport pertama (stage 64,3% tinggi viewport
tool ber-rail, 73% grid/markdown-editor; desktop stage 75,7%,
csv-studio termuat 51,3% karena strip sumber + inspector profil).

## Chunk keluarga SISA (8 tool terakhir, 2026-12-24) + Wave 1 penuh

kalkulator-hidup-indonesia, batch-image-processor,
batch-rename-duplicate, dev-helper-bundle, folder-archive-analyzer,
passphrase-diceware-indonesia, dokumen-bisnis-umkm,
social-character-counter. Screenshot desktop 1440 + mobile 390 tiap
tool ID, EN sampel 3 tool (kalkulator, passphrase, dokumen):
`~/workspace/design-screenshots/layout-wave1-sisa-20261224/`.

Per tool: kalkulator hasil jadi hero di stage (terlihat mobile tanpa
sheet) + batang/grafik/jam/dunia mengisi sisa stage; batch-image
antrean mengisi stage scroll internal + bar aksi satu baris mobile;
batch-rename strip drop ringkas + tabel pratinjau dominan, mobile
kolom #/ukuran disembunyikan agar status tidak terpotong;
dev-helper hasil kerja di stage mengisi sisa tinggi; folder-analyzer
hasil analisis mengisi stage (bukan max-height 68vh) + bar sumber
satu baris; passphrase frasa pahlawan di tengah stage + aksi satu
baris jempol; dokumen-bisnis kertas pratinjau mengisi stage + bar
satu baris mobile; social-counter statistik+aksi strip di stage +
grid platform scroll internal (2 kolom mobile). Stage desktop 75,7%
tinggi viewport; mobile 63,3% tool ber-rail, 71,9% tanpa rail
(passphrase, social-counter).

## Status Wave 1: SELESAI LOKAL (belum push/deploy)

39/39 tool arketipe editor selesai per keluarga: pilot Studio 3D
334b0db, fondasi a94c050, visual 12 tool 450955c, media/dokumen 10
tool fd025b5, data/teks/dev 8 tool a26cdb0, sisa 8 tool chunk ini
(commit chunk ini). Census CDP akhir 39 tool ID desktop+mobile +
EN sampel lintas keluarga, build 831, suite penuh, sensus @390:
angka di pesan commit chunk sisa. Milestone push/deploy menunggu
perintah Aris.

UNVERIFIED: perangkat nyata (sentuh, fullscreen iPhone Safari,
Safari/Firefox), WebGL headless viewer-model-3d/studio-3d (error
lingkungan, bukan regresi), keadaan termuat berkas besar/ekspor
tiap tool sesudah perubahan presentasi ini.
