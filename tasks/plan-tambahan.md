# Plan — Fase 6 Ekspansi: Tambahan Kategori Lama (33 Tool)

Spek: docs/concepts/tambahan-kategori-lama/spec.md · Delta +
verifikasi perencanaan: docs/plans/18-tambahan-kategori-lama.md ·
Todo: tasks/todo-tambahan.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 6 = fase
terakhir, 33 tambahan ke kategori existing sesudah Fase 1–5 selesai
lokal di `f8bd8df` (232 tool/18 kategori/251 sitemap/252 build).
`transkripsi-audio` ditunda bergerbang G1–G4 spec §5.7.6 — tidak
dibangun, tidak dibuat halamannya fase ini. Arsitektur (spec §3 +
delta): **33/33 JavaScript native/Tier-3, nol TinyGo/Go baru,
kategori tetap 18, gradien kategori existing tidak diubah**;
engine berat (heic-to LGPL, tesseract, ORT, MediaPipe, mermaid,
graphviz EPL, sql.js, libarchive, mammoth/docx, wawoff2,
mp3-encoder LGPL LAME) lazy hanya halaman pemakai, self-host,
worker untuk kerja berat; fondasi bersama tumbuh di sprint pemilik
pertama (pipeline tesseract TAM-8, encoder GIF TAM-12,
read/write-excel TAM-5, kanvas PDF TAM-2), tanpa sprint fondasi
terpisah.

Aturan mengikat semua sprint: 100% client-side, zero-upload, zero
backend, CSP tidak berubah, 0 request eksternal, berkas kirim
<25 MiB; unduhan model belasan MB hanya atas aksi eksplisit
berlabel ukuran terukur + progres jujur + cache (delta D-3);
copyleft dicatat apa adanya, berkas terpisah dapat diganti +
notice `public/licenses/` + tautan source (delta D-4/D-5/D-6/D-12);
kapabilitas yang ditampilkan = hasil probe browser; cap berlabel
ditegakkan sebelum kerja mahal; proses >±3 detik bg-jobs + batal
nyata, tanpa janji ETA; ATURAN PEMILIK 1 — interaktif & animatif
per konsep spec §5 (kotak kata OCR menyala, before/after slider,
linimasa hop email, meter ukuran hidup, strip bingkai GIF;
form statis = gagal DoD); ATURAN PEMILIK 2 — mobile UX dirancang
(sentuh ≥44px, primer ≥52px zona ibu jari, gestur
seret/cubit/ketuk beralternatif tombol/input/stepper setara, satu
tangan); screenshot desktop + mobile keadaan berinteraksi
diperiksa mata sebelum commit; CSS elemen JS root-anchored
`:global`; FAQ 5 tampil = schema persis; keywords = tags identik;
kalimat pembeda kanibalisasi dua arah (rencana §Kanibalisasi);
beranda/katalog 0-Wasm baru dan 0 chunk Fase 6; commit lokal
Bahasa Indonesia per sprint terverifikasi, push + deploy per
milestone atas persetujuan Aris.

Keputusan pemilik spec §9 sesuai rekomendasi (delegasi "kerjakan
semua", delta D-3..D-8, dapat diarahkan ulang): unduhan model
berlabel diterima; LGPL heic-to + LGPL LAME + EPL Graphviz
diterima terkelola; ELK mermaid dikecualikan dari dist atau
sprint berhenti; split-assembly transkripsi tetap ditunda; pin
foliate-js vendor + sandbox, gagal probe turun DIY; tags di skema
sudah terlaksana Fase 1.

Basis hitungan (terverifikasi perencanaan 2026-12-14): 232 tool /
18 kategori / sitemap 251 loc / build 252 halaman. Target akhir
Fase 6 = akhir ekspansi: **265 tool, 18 kategori, sitemap 284 loc
(265 + 18 + 1), build 285 halaman (284 + 1)**. Census responsive =
halaman build × 3 lebar (360/390/768), dihitung ulang tiap sprint
(akhir 855).

Catatan lingkungan: build ±23 menit, satu build sekali jalan,
tidak pernah dua build bersamaan (cek `ps` dulu); toolchain PATH +
`GOTMPDIR` pola fase sebelumnya; `astro build` gerbangnya (`astro
check` hang di VM ini); verifikasi EXIT + isi `dist/` tiap build.
Versi engine dipin eksplisit tabel verifikasi rencana (delta D-9).

## Perencanaan Fase 6 (selesai 2026-12-14)

Delta doc + plan + todo ini; audit slug/gradien programatik (232
registry/18 kategori, 33 slug + slug ditunda nol tabrakan, seluruh
saudara rujukan terkonfirmasi ada; categories.ts 261 kemunculan/
251 pasangan unik, 33 pasangan per-tool usulan delta D-11 bebas
tabrakan dua arah + saling unik, gradien kategori tak disentuh);
verifikasi engine/lisensi ke registry npm + tarball (semua versi
spec masih ada; read-excel-file 9.3.27 + opentype.js 2.0.2 naik
patch; Graphviz 16.1.2 EPL-2.0 + LAME LGPL-2.0-or-later
terkonfirmasi menutup U4; ORT 14.848.852 B + MediaPipe 14.754.812 B
mentah di atas kelas spec tetapi <25 MiB; jebakan baru elkjs
EPL-2.0 OR GPL-3.0-or-later di mermaid → delta D-6; tesseract-core
pin 7.0.0 bukan latest 6.1.2; foliate npm pihak ketiga
terkonfirmasi); verifikasi platform nyata (FAQ/tags/CROSS_LINKS
sudah ada, CSP tak diubah, font tulisan tangan OFL sudah terkirim,
pas-foto v1 tanpa AI berarti ORT belum pernah live, belum ada
notice terpusat → delta D-12); keputusan spec §9 dicatat delta
D-3..D-8; kanibalisasi 33 tool vs saudara; register UNVERIFIED
U1–U10. Tanpa kode produk, tanpa install, tanpa push/deploy.

## Sprint TAM-1 — twibbon + bionic-reading + kalkulator-ipk + qris-decoder

Quick wins JS murni nol dependensi baru (gelombang A spec §8),
membuktikan pola SEO/UX fase ini murah. `twibbon` (spec §5.1.5):
kanvas komposit hidup seret+cubit foto dalam frame PNG transparan,
chip rasio 1:1/4:5/9:16, frame bawaan netral + unggah frame
sendiri jalur utama, garis aman, unduh PNG/JPG ≥52px berlabel
dimensi+ukuran; frame tanpa transparansi ditolak berpesan; tanpa
tautan kampanye bersama dinyatakan. `bionic-reading` (§5.5.1):
tempel teks → fiksasi hidup, slider kekuatan/ukuran/jarak baris,
mode fokus paragraf ketuk, mode gelap, salin teks/HTML + unduh
≥52px; bukti manfaat campuran dinyatakan, bukan alat terapi.
`kalkulator-ipk` (§5.8.1): tabel mata kuliah hidup stepper SKS +
chip nilai, IP seketika + meter target beranimasi, tempel
transkrip dengan pratinjau parse, mode target sisa SKS + vonis
realistis, preset skala kampus + kustom, salin/unduh CSV ≥52px.
`qris-decoder` (§5.9.3): unggah/pindai QR (jalur qr-pipeline
existing) atau tempel payload → segmen EMVCo berwarna ketuk untuk
penjelasan, verdict CRC/merchant/kota/nominal/statis-dinamis,
sorotan tanda bahaya; pembaca bukan pembuat, CRC valid ≠ resmi
dinyatakan besar. Aritmetika akhir sprint: 236/18/255/256, census
768.

## Sprint TAM-2 — pdf-booklet + potong-halaman-pdf + bandingkan-pdf

Kanvas halaman pdf.js + pdf-lib existing tumbuh di sini untuk 9
tool PDF. `pdf-booklet` (§5.2.8): pratinjau lembar hidup garis
lipat/potong + nomor sel, chip 2-up/4-up/booklet + kertas
A4/F4/Letter, animasi balik lembar, petunjuk duplex benar per
mode, urutan booklet fixture 8/12/16 dikunci tes. `potong-halaman-
pdf` (§5.2.9): seret bingkai crop area terbuang digelapkan hidup,
preset margin otomatis/A4/Letter/persegi + stepper mm, terapkan
halaman ini/semua/rentang, peringatan crop memotong teks +
**crop bukan redaksi** arahkan redaksi-pdf; judul "potong margin"
pembeda delete-pdf-pages. `bandingkan-pdf` (§5.2.7): slider
before/after per halaman + peta halaman sama/berubah/baru/hilang
ketuk, diff teks berdampingan lompat perubahan, ringkasan di atas,
unduh laporan ≥52px; diff teks kebenaran utama, visual pendukung.
Aritmetika: 239/18/258/259, census 777.

## Sprint TAM-3 — keterbacaan-teks + teks-tulisan-tangan + font-subset

`keterbacaan-teks` (§5.5.2): editor hidup sorotan kalimat
hijau/kuning/merah, meter skor beranimasi + rincian, kata sulit
ketuk alasannya, saran kalimat terpanjang; penghitung suku kata
Indonesia + komponen skor divalidasi korpus berlabel, skor
indikator relatif bukan standar resmi (U6), teks terlalu pendek
dinyatakan. `teks-tulisan-tangan` (§5.4.2): kertas kanvas hidup
variasi baseline/rotasi per kata, chip kertas/pulpen, slider
ukuran/kemiringan/kerenggangan, font Caveat/Dancing Script/Great
Vibes OFL existing (delta D-10, probe glyph Indonesia U7), unduh
PNG A4 ≥52px, framing kartu ucapan/kreator. `font-subset`
(§5.4.1): opentype.js 2.0.2 + wawoff2 2.0.1 lazy per arah (fontkit
3.0.0 hanya bila probe membuktikan perlu), glyph render hidup +
kisi ketuk subset + chip preset Latin/Indonesia/angka, meter
ukuran sebelum/sesudah beranimasi, unduh font + snippet
@font-face; fitur OpenType/variable yang hilang diperingatkan.
Aritmetika: 242/18/261/262, census 786.

## Sprint TAM-4 — email-header-analyzer + shamir-secret

`email-header-analyzer` (§5.9.1): parser header tulisan tangan
dikunci fixture nyata teranonimkan (folded lines, Received
berlapis, Authentication-Results multi), linimasa hop beranimasi
+ jeda antar-hop, kartu verdict SPF/DKIM/DMARC/ARC, sorotan
anomali, contoh bawaan, petunjuk ambil header Gmail/Outlook;
header bisa dipalsukan + tanpa lookup DNS live dinyatakan.
`shamir-secret` (§5.9.2): GF(256) tulisan tangan + CSPRNG
dikunci vektor tes (k=1, k=n, rahasia panjang, checksum bagian
rusak/duplikat) + review security-and-hardening sebelum live;
slider n/k visualisasi ambang, kartu bagian bernomor + QR cetak,
simulator rekonstruksi k berhasil/k−1 gagal terbukti di UI; nol
penyimpanan/jaringan. Aritmetika: 244/18/263/264, census 792.

## Sprint TAM-5 — excel-ke-json + sqlite-viewer

`excel-ke-json` (§5.3.1): read-excel-file 9.3.27 + write-excel-
file 4.1.13 lazy (pasangan ini fondasi TAM-10/11), grid hidup
header disorot, ketuk header ganti nama kunci, saklar tipe kolom
pratinjau JSON seketika, chip sheet, arah balik JSON→XLSX, salin
+ unduh ≥52px berlabel baris+ukuran; .xls lama dilabeli tak
didukung, formula nilai tersimpan dinyatakan. `sqlite-viewer`
(§5.3.2): sql.js 1.17.0 wasm 688.280 B worker, pohon skema ketuk
pratinjau 100 baris, editor query chip contoh, grid header
lengket sortir ketuk, ekspor CSV/JSON ≥52px; bawaan hanya-baca,
cap ukuran berlabel + aritmetika memori dinyatakan, magic bytes
menolak bukan-SQLite, pesan error SQLite apa adanya. Aritmetika:
246/18/265/266, census 798.

## Sprint TAM-6 — diagram-mermaid + graphviz

`diagram-mermaid` (§5.3.3): mermaid 12.4.1 chunk lazy per jenis
diagram (ukuran per diagram probe dari dist), editor+pratinjau
hidup debounce, error menandai baris tanpa mengosongkan pratinjau
valid terakhir, chip contoh, zoom/pan + tombol ±, tema
terang/gelap, ekspor SVG/PNG ≥52px, sanitasi DOMPurify existing;
**chunk elkjs absen dari dist dibuktikan asersi** (delta D-6/U9)
atau sprint berhenti melapor. `graphviz` (§5.3.4):
@hpcc-js/wasm-graphviz 1.32.1 worker, editor DOT + pratinjau SVG
zoom/pan, chip contoh + engine dot/neato/fdp, error menandai
baris, ekspor SVG/PNG ≥52px, sanitasi SVG hasil; notice EPL-2.0
Graphviz 16.1.2 + source (delta D-6/D-12). Aritmetika:
248/18/267/268, census 804.

## Sprint TAM-7 — ekstrak-7z-rar + epub-reader

`ekstrak-7z-rar` (§5.6.1): libarchive.js 2.0.2 wasm 1.002.547 B
sandbox worker, pohon ArchiveListing existing + cari hidup +
centang banyak + pratinjau kecil, unduh per berkas ≥44px +
terpilih ZIP ≥52px, password lokal memori sesi, anggaran
anti-zip-bomb existing ditegakkan sebelum menulis; probe isi
build/komponen kripto + fixture 7z/RAR4/RAR5/zip-bomb; pengekstrak
bukan pembuat. `epub-reader` (§5.6.2): vendor pin commit
foliate-js + manifest (bukan npm pihak ketiga, delta D-8) atau DIY
zip+DOMParser bila probe rapuh, pembaca geser/ketuk tepi + tema +
slider huruf + daftar isi + progres bab, panel ekstrak bab →
TXT/HTML ≥52px; isi terskrip sandbox tanpa allow-scripts terbukti
fixture, DRM ditolak berpesan, MOBI/AZW3 tak dijanjikan.
Aritmetika: 250/18/269/270, census 810.

## Sprint TAM-8 — heic-ke-jpg + ocr-gambar

`heic-ke-jpg` (§5.1.1): heic-to 1.6.7 entry `heic-to/csp` chunk
terpisah worker (3.224.697 B mentah, Brotli probe), antrean batch
kartu thumbnail terisi per berkas, slider kualitas estimasi ukuran
hidup, chip JPG/PNG, EXIF ringkas + pilihan pertahankan/hapus
(bawaan hapus lokasi), unduh per berkas + semua ZIP ≥52px; fixture
HEIC asli rotasi/burst; notice LGPL-3.0-or-later (delta D-4).
`ocr-gambar` (§5.1.2): pipeline tesseract lahir — tesseract.js
7.0.0 + core 7.0.0 SIMD-LSTM wasm 2.857.601 B self-host worker,
data bahasa ind/eng lazy vendoring hash tercatat (delta D-13),
path CDN bawaan ditimpa same-origin; kotak kata menyala berurutan,
ketuk kata ↔ panel teks dua arah, kata keyakinan rendah garis
kuning koreksi di tempat, putar 90° + slider kontras pratinjau
hidup, tombol primer menyebut unduhan bahasa pertama; akurasi
fixture scan Indonesia diukur dinyatakan (U3). Aritmetika:
252/18/271/272, census 816.

## Sprint TAM-9 — ocr-pdf + redaksi-pdf

`ocr-pdf` (§5.2.6): pdf.js render per halaman → pipeline TAM-8 →
pdf-lib lapisan teks tak terlihat; strip thumbnail progres +
sorot kata halaman aktif, pilihan bahasa + hasil searchable/txt,
cap halaman berlabel dari probe waktu, bg-jobs + batal; PDF sudah
berlapisan teks ditawari extract-text. `redaksi-pdf` (§5.2.2):
seret kotak + daftar area ketuk lompat, mode cari-teks redaksi
sekali klik semua kemunculan, render-raster halaman teredaksi
(halaman lain vektor utuh), **panel verifikasi ekstraksi
membuktikan teks teredaksi tidak ditemukan**, metadata dibersihkan
dinyatakan; fixture teks tersembunyi wajib gagal diekstrak
sesudahnya. Aritmetika: 254/18/273/274, census 822.

## Sprint TAM-10 — word-ke-pdf + pdf-ke-word

`word-ke-pdf` (§5.2.5): mammoth 1.13.1 DOCX→HTML semantik + jalur
render PDF existing, tab mode Excel read-excel-file TAM-5,
pratinjau halaman A4 hidup sebelum ekspor, chip kertas/orientasi/
margin, daftar elemen tak terbawa; .doc biner ditolak berpesan,
PPTX dinyatakan belum didukung. `pdf-ke-word` (§5.2.3): pdf.js
teks+posisi blok berwarna per jenis sebelum konversi, chip rentang
halaman, saklar jeda baris/gabung paragraf, docx 9.16.2 lazy tulis
DOCX, ringkasan + peringatan fidelitas sebelum unduh ≥52px; PDF
scan diarahkan ocr-pdf. Fixture surat/skripsi/laporan/tabel
Indonesia kedua arah. Aritmetika: 256/18/275/276, census 828.

## Sprint TAM-11 — pdf-ke-excel + edit-pdf

`pdf-ke-excel` (§5.2.4): deteksi kisi tabel heuristik dikunci
fixture bergaris/tanpa garis, kisi digambar di atas halaman ketuk
pilih tabel, slider sensitivitas kolom kisi berubah hidup,
pratinjau grid, write-excel-file TAM-5 unduh XLSX/CSV ≥52px; angka
Indonesia tak berubah jadi teks/tanggal terbukti fixture, tanpa
tabel pesan jujur. `edit-pdf` (§5.2.1, terbesar klaster PDF):
kanvas pdf.js toolbar sentuh bawah (Teks/Coret/Gambar/Tanda
tangan/Formulir), seret elemen handle ≥44px + panel properti
stepper/chip, cubit zoom + tombol ±, strip thumbnail, mode
formulir sorot AcroForm + Berikutnya ≥52px, tanda tangan gambar/
unggah PNG, daftar perubahan + unduh ≥52px; teks existing tidak
dijanjikan, tanda tangan ≠ TTE PSrE dinyatakan, terenkripsi
diarahkan unlock-pdf. Aritmetika: 258/18/277/278, census 834.

## Sprint TAM-12 — potong-video + kompres-video + buat-gif

Gerbang masuk klaster: probe WebCodecs `isConfigSupported` per
browser menentukan codec tampil (U5). `potong-video` (§5.7.1):
mediabunny 1.66.6 existing, pemutar + timeline handle seret strip
thumbnail, loop segmen, input mm:ss.ms + nudge ±0,1 dtk, meter
ukuran hidup, mode salin-paket keyframe vs re-encode presisi
dilabeli, bg-jobs. `kompres-video` (§5.7.2): kartu fakta sumber,
chip 720p/480p/360p/target MB meter perkiraan hidup + pratinjau
bingkai resolusi target, perbandingan sebelum/sesudah, target
lebih besar dari sumber diperingatkan. `buat-gif` (§5.7.4):
encoder GIF lahir (modern-gif 2.1.0 vs gifenc 1.0.3 probe palet/
kecepatan), strip bingkai seret + tombol geser alternatif, slider
durasi pratinjau loop hidup, chip kanvas, saklar ping-pong, meter
ukuran. Cap durasi/resolusi/ukuran berlabel ketiganya.
Aritmetika: 261/18/280/281, census 843.

## Sprint TAM-13 — video-ke-gif + video-ke-mp3

`video-ke-gif` (§5.7.3): rentang timeline warisan TAM-12,
mediabunny CanvasSink + encoder GIF TAM-12, chip lebar
320/480/640 + slider fps pratinjau loop + perkiraan ukuran berubah
seketika, peringatan GIF raksasa + saran. `video-ke-mp3`
(§5.7.5): waveform dekode pilihan rentang, chip format/bitrate,
pratinjau dengar segmen, @mediabunny/mp3-encoder 1.66.6 hanya
dimuat saat MP3 dipilih (WAV/Opus tanpa encoder tambahan), notice
LGPL-2.0-or-later LAME + tautan mp3dev.org (delta D-5); video
tanpa trek audio/codec tak terdecode disebut namanya. Aritmetika:
263/18/282/283, census 849.

## Sprint TAM-14 — hapus-background + sensor-wajah

Gerbang masuk: delta D-3 (unduhan berlabel) + probe jalan tanpa
COOP/COEP single-thread/SIMD (U10). `hapus-background` (§5.1.3):
onnxruntime-web 1.31.1 varian tunggal 14.848.852 B + u2netp
4.574.861 B vendoring hash (delta D-13), worker, tombol menyebut
ukuran unduhan pertama terukur lalu progres unduh→inferensi,
before/after slider pusat, chip latar transparan/putih/merah/
biru/kustom, slider kelembutan tepi + kuas perbaiki sentuh kaca
pembesar offset, unduh PNG ≥52px dimensi+ukuran; kualitas matte
fixture rambut/kerudung/produk diukur dinyatakan (U3), di bawah
remove.bg dinyatakan. `sensor-wajah` (§5.1.4): @mediapipe/
tasks-vision 1.4.0 wasm tunggal 14.754.812 B + BlazeFace 229.746 B
— atau detektor di atas ORT bila probe membuktikan lebih layak
(keputusan angka, dicatat delta sprint); kotak wajah beranimasi
bernomor ketuk aktif/nonaktif, slider blur/pixelate + bentuk
kotak/oval pratinjau hidup, tambah manual seret (fitur
keselamatan), pita peringatan wajah terlewat tetap, EXIF dihapus
bawaan, tanpa identifikasi biometrik dinyatakan. Aritmetika:
265/18/284/285, census 855.

## Sprint TAM-15 — Integrasi akhir Fase 6 (akhir ekspansi)

Audit programatik menyeluruh 33 tool (FAQ 5 tampil = schema,
keywords = tags, gradien delta D-11 nol tabrakan dua arah akhir,
glyph unik, intro kategori hitungan benar); internal linking dua
arah seluruh saudara §Kanibalisasi termasuk kalimat pembeda † dan
tautan tertunda antar-sprint; sitemap 284/llms.txt dari registry;
nol tautan mati seluruh dist; pencarian dua jalur posisi 0 kueri
representatif 33 tool; census 855 + regresi hijau + aritmetika
akhir 265/18/284/285 dari dist; 0 request eksternal, CSP diff nol,
chunk/aset lazy terukur per engine (termasuk elkjs absen, varian
ORT/MediaPipe tunggal, encoder MP3 hanya pemakai), beranda/katalog
0 chunk Fase 6 & 0 wasm baru; notice lisensi `public/licenses/`
lengkap tertaut; screenshot review 33 tool berinteraksi + keadaan
jujur desktop + mobile; adendum rencana (UNVERIFIED U1–U10 akhir,
angka probe/cap final delta D-14); milestone ekspansi utuh siap
push + deploy atas persetujuan Aris — bukan dieksekusi sprint ini.
