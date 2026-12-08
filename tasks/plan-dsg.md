# Plan — Kategori 7: Desain, CSS, Warna & SVG (#98–#112)

Spek: docs/concepts/kategori-7/spec.md · Delta: docs/plans/07-design-css-color-svg.md

Arsitektur (konsep §3, delta 07-05): **15/15 JS — TANPA modul
Wasm baru** (tebakan TinyGo #109 gugur oleh probe: jalur Go
hanya minifier spasi, 452.819 B gzip, vs SVGO JS utuh 188,7 kB
gzip). Mesin warna bersama **culori 4.0.2** (impor per-fungsi)
untuk #98/#99/#100/#107 lewat `src/lib/color-pipeline/`; SVGO
**4.1.0** lazy di Web Worker hanya di #109; sisanya JS murni
(DOM/SVG/Canvas/WAAPI). Komponen interaktif bersama di
`src/components/design/`; helper state→CSS di
`src/lib/css-pipeline/`.

Aturan yang mengikat semua sprint: 100% client-side,
zero-upload, zero backend; input pengguna TIDAK PERNAH disimpan
(riwayat/state hanya memori sesi — delta 07-16); kejujuran
label adalah fitur (CMYK naif #98, aproksimasi Tailwind #107,
achromatopsia pendekatan #100, APCA beta #99); putusan WCAG
dari nilai mentah — **4,499:1 TIDAK lulus 4,5:1**; feature-
detect, bukan asumsi (tombol API absen tidak dirender);
**ATURAN PEMILIK 1** — setiap tool interaktif & animatif sesuai
fungsinya per konsep §2, bukan form (delta 07-11a); **ATURAN
PEMILIK 2** — mobile UX dirancang: area sentuh ≥44×44px, drag
Pointer Events + `touch-action: none`, alternatif non-drag
wajib berfungsi, tanpa ketergantungan hover, audit responsive
390px = 0 meluber termasuk keadaan terisi adalah lantai (delta
07-11b); UI .astro + TS (delta 07-02); CSP tanpa perubahan;
beranda & katalog tetap 0-Wasm dan 0 chunk SVGO/culori.

Basis hitungan (terverifikasi 8 Des 2026): registry 126 tool /
8 kategori, sitemap 135 loc (126 + 8 + 1), build 136 halaman
(126 + 8 + beranda + 404). Target akhir kategori: **141 tool,
sitemap 151 loc (141 + 9 kategori + beranda), build 152
halaman**. (Koreksi atas perkiraan awal 150/151 — aritmetika
komposisi sitemap dibaca langsung dari `public/sitemap.xml`.)

## Sprint DSG-1 — Fondasi Desain Bersama & #98 Color Converter
Tujuan: primitif interaktif bersama (pola input warna, panel
kode, slider ibu-jari, kontrak drag + alternatif non-drag) dan
mesin warna hidup end-to-end dengan satu tool pembukti.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool DSG-1):
- Verifikasi ulang versi DSG-1: `npm view culori` = **4.0.2**
  persis (delta 07-21); baca daftar mode + modul
  `wcag`/`deficiency`/`toGamut` dari tarball terpasang sebelum
  dipakai. Pin masuk `package.json` pada sprint ini.
- `src/lib/color-pipeline/`: pembungkus culori (parse/format
  semua mode #98, gamut mapping `toGamut`, luminansi/kontras
  dari modul `wcag` culori — JANGAN tulis ulang rumusnya,
  Jebakan 1), formula CMYK naif + labelnya (Jebakan 6), helper
  tangga warna (dipakai DSG-6 #107). Terkunci uji vektor
  konsep §3.C.
- `src/lib/css-pipeline/`: helper state→CSS (serialisasi
  gradien, box-shadow, clamp, easing, rasio/FPB, breakpoint) —
  kerangka + bagian yang dibutuhkan #98 dulu, dilengkapi per
  sprint.
- `src/components/design/` di atas pola komponen repo yang ada:
  pola input warna bersama (picker 2D seret, slider kanal,
  kartu format yang bisa diedit di tempat, swatch, strip
  riwayat sesi), panel kode + tombol salin (micro-animation
  sukses), slider ibu-jari, chip preset, pola bottom-sheet
  mobile, **primitif drag bersama** (Pointer Events,
  `touch-action: none`, penangkapan pointer, pendaftaran
  alternatif non-drag per permukaan). Semua primitif memenuhi
  kontrak sentuh delta 07-11b sejak lahir.
- Registry + shell: kategori baru "Desain, CSS, Warna & SVG"
  (slug otomatis `desain-css-warna-svg`), gradien kategori
  `#c026d3 → #7c3aed` di `src/lib/categories.ts` (delta 07-03)
  + `CATEGORY_INTROS` (teks delta 07-03), glyph flat +
  `TOOL_GRADIENTS` per tool baru (audit: pasangan DSG-1
  berbeda dari semua pasangan lama — delta 07-20), indeks
  search diperbarui.
- `docs/plans/MASTER-171-TOOLS.md`: kolom engine #109 →
  JS (delta 07-05) + catatan konsep di header seksi
  Kategori 7.

Alat:
- #98 Color Converter (`color-converter`) (culori per-fungsi
  lazy di halaman tool; panggung swatch raksasa; picker 2D
  OKLCH seret + slider hue + alpha papan catur; **setiap kartu
  format bisa diedit di tempat** dan semua kartu mengikuti;
  lencana "di luar sRGB" + tombol petakan (gamut mapping
  menganimasikan swatch); salin per format; strip riwayat
  sesi; EyeDropper **hanya dirender bila API ada** (Jebakan
  15); `<input type="color">` selalu tersedia; CMYK berlabel
  persis "aproksimasi layar (naif), bukan proof cetak";
  mobile: panggung sticky, handle picker area sentuh ≥44px,
  kartu menumpuk, tombol salin ≥44px di zona ibu jari)

Gerbang sprint: tes Node (vektor konversi per format; Lab D50
≠ Lab65 terbukti; gamut mapping OKLCH luar-sRGB = hasil
mapping, bukan clipping; CMYK primer: putih K=0, hitam
C=M=Y=0,K=1); build hijau (127 tool, sitemap 137 loc, 138
halaman); chunk culori #98 diukur dari dist; smoke CDP #98
jalur UI asli — drag picker mengubah semua kartu, edit kartu
HEX mengubah swatch, salin bekerja, **tombol EyeDropper absen
di lingkungan tanpa API**; mobile 390px terisi: 0 meluber +
area sentuh diperiksa; screenshot terisi desktop + 390px
diperiksa mata; regresi penuh.

## Sprint DSG-2 — Penilaian Warna: #99 Kontras WCAG & #100 Simulator CVD
Tujuan: dua tool penilaian di atas mesin warna DSG-1 — putusan
aksesibilitas dan simulasi persepsi. Dependensi: DSG-1
(color-pipeline + pola input warna).

Kewajiban pembuka (memblokir tool yang terkait):
- **U9 diselesaikan DULU (delta 07-07):** buka repo GitHub
  apca-w3, catat lisensi + versi acuan algoritme sebagai
  adendum di docs/plans/07-design-css-color-svg.md. Lisensi
  bersih → panel APCA dibangun berlabel beta; tidak bersih →
  panel DITUNDA, eskalasi ke pemilik dicatat, #99 terbit
  WCAG-only. Dilarang mengarang lisensi/algoritme.
- **Jalur pemrosesan gambar #100 diputuskan & dicatat (delta
  07-13):** Worker khusus / OffscreenCanvas / chunked
  main-thread berprogres — syarat: UI tidak membeku, progres
  tampil. Keputusan + alasan masuk adendum plan 07.

Alat:
- #99 WCAG Contrast Checker (`wcag-contrast-checker`) (dua
  swatch besar pola #98; pratinjau teks contoh hidup berbagai
  ukuran/ketebalan + contoh non-teks; meter rasio animatif;
  lencana AA/AAA per kelas dari **nilai mentah** (Jebakan 2);
  slider **"perbaiki untuk saya"** menggeser lightness OKLCH
  sampai tepat lulus ambang terpilih + penanda jarak; tukar
  fg/bg satu ketuk; latar gradien → sampel multi-titik, nilai
  terburuk menentukan, dinyatakan di UI; panel APCA terpisah
  berlabel persis "beta — bukan standar; WCAG 3 belum
  menetapkan algoritme" (bila U9 bersih); mobile: swatch
  berdampingan, pratinjau sticky, slider perbaiki penuh lebar,
  chip ambang ≥44px, tanpa penjelasan hover-only)
- #100 Color Blindness Simulator (`color-blindness-simulator`)
  (mode palet: grid matriks hidup normal + protan/deutan/
  tritan × keparahan + achromatopsia; **slider keparahan
  menganimasikan seluruh grid** antar tingkat Machado;
  peringatan pasangan kolaps berlabel **heuristik**; mode
  gambar: unggah lokal → simulasi per tipe + slider
  before/after seret + berdampingan, unduh hasil; model
  dinyatakan di UI: Machado 2009; achromatopsia = luminansi
  berlabel pendekatan; TANPA statistik prevalensi (U3);
  TANPA muat gambar dari URL (Jebakan 9); mobile: slider
  keparahan di zona ibu jari, chip tipe gulir horizontal,
  before/after drag sentuh penuh, grid 2 kolom, progres
  pemrosesan tampil)

Gerbang sprint: tes Node (rasio fixture vs modul `wcag`
culori; **fixture batas: 4,499… GAGAL AA normal, tepat 4,5
LULUS**; putusan non-teks 3:1; vektor Machado severity 0 =
identitas, 0,5, 1 untuk 3 tipe vs culori `deficiency.js`
langsung; achromatopsia = luminansi murni; panel APCA (bila
ada) teruji hanya sebagai panel terlabel); build hijau (129
tool, sitemap 139 loc, 140 halaman); smoke CDP 2 alat — slider
perbaiki mencapai tepat lulus dan lencana berubah; slider
keparahan menganimasikan grid; before/after gambar bekerja;
mobile 390px terisi 0 meluber + sentuh diperiksa; screenshot
terisi diperiksa mata; regresi penuh.

## Sprint DSG-3 — Generator CSS Visual I: Gradien, Bayangan, Glass/Neu
Tujuan: tiga generator visual pertama di atas primitif drag +
panel kode DSG-1. Dependensi: DSG-1 (css-pipeline +
components/design).

Alat:
- #101 CSS Gradient Generator (`css-gradient-generator`)
  (strip gradien: stop diseret, klik = tambah, seret keluar =
  hapus; dial arah putar + slider sudut + chip 8 mata angin;
  handle pusat radial diseret; contoh penerapan hidup (teks,
  tombol, kartu, hero); **panel ruang interpolasi A/B sRGB vs
  OKLCH berdampingan** + metode hue CSS Color 4; kode langsung
  + salin; preset satu klik; feature-detect sintaks
  interpolasi; mobile: strip ≥48px, handle stop 44px area
  sentuh, kontrol bottom-sheet di bawah panggung sticky)
- #102 CSS Box Shadow Generator (`css-box-shadow-generator`)
  (kartu contoh di panggung berlatar ganti; **offset diseret
  langsung dari kartu**; slider blur/spread per lapis; daftar
  lapis tambah/duplikat/toggle/**susun ulang**; preset
  material/retro/glow; tombol "mainkan" menganimasikan kartu;
  catatan box-shadow vs drop-shadow tampil; mobile: seluruh
  kartu = target drag, susun ulang lapis via **tombol
  naik/turun eksplisit** sebagai jalur utama, salin sticky
  bawah)
- #103 Glassmorphism & Neumorphism Generator
  (`glass-neumorphism-generator`) (panggung berlatar
  foto/gradien/animatif yang dapat diganti; kartu kaca
  **diseret mengelilingi panggung**; slider blur/alpha/
  saturasi backdrop + border; mode Neu: bayangan terang/gelap
  **terhitung otomatis dari warna dasar di OKLCH** + keadaan
  convex/concave/flat/pressed bertransisi animatif;
  peringatan kontras teks berlabel **heuristik**; ekspor
  menyertakan fallback `@supports` latar solid (U2 tidak
  menghalangi: fallback selalu ada); mobile: drag sentuh
  penuh, slider besar, panggung sticky + bottom-sheet,
  preset satu ketuk)

Gerbang sprint: tes Node state→string (gradien memuat ruang
interpolasi & metode hue terpilih; shadow berlapis urutan
benar; ekspor glass selalu memuat fallback `@supports`);
build hijau (132 tool, sitemap 142 loc, 143 halaman); smoke
CDP 3 alat — tambah/geser/hapus stop mengubah kode; A/B
interpolasi biru→kuning berbeda nyata; drag offset kartu
mengubah X/Y; drag kartu kaca mengubah rasa blur; toggle
keadaan Neu beranimasi; mobile 390px terisi 0 meluber +
bottom-sheet & tombol naik/turun lapis berfungsi; screenshot
terisi diperiksa mata; regresi penuh.

## Sprint DSG-4 — Playground & Editor Geometri: Grid/Flex, Clip-Path, Bezier
Tujuan: tiga permukaan drag terberat di kategori — playground
hidup, editor titik, editor kurva. Dependensi: DSG-1
(kontrak drag), DSG-3 (pola generator). **Mode tantangan #104
TIDAK dibangun dan TIDAK dijanjikan (delta 07-08).**

Alat:
- #104 CSS Grid & Flexbox Playground
  (`css-grid-flexbox-playground`) (kotak bernomor hidup; Grid:
  seret garis trek mengubah fr, klik sel menempatkan item,
  span via seret sudut, slider gap; Flex: tambah/seret urutan
  item, arah & wrap dengan **transisi FLIP**; chip properti
  visual berikon; kode langsung; subset properti terlaris
  saja — tanpa named lines/subgrid/masonry; mobile:
  **menyeret garis grid diganti stepper +/− per trek sebagai
  rancangan utama** (dinyatakan di UI), item ≥56px, chip gulir,
  saran landscape <480px)
- #105 CSS Clip-Path & Border-Radius Generator
  (`css-clip-path-generator`) (editor polygon SVG: titik
  diseret, klik tepi = tambah, hapus titik; blob radius:
  **empat handle** beranimasi pegas; preset bentuk satu klik;
  latar pratinjau ganti; **kotak contoh dapat diubah
  aspeknya** (Jebakan 11); satuan ekspor %/px dinyatakan
  akibatnya; mobile: titik 44px area sentuh, mode **titik
  terpilih + nudge pad**, **daftar titik numerik yang bisa
  diedit** sebagai jalur presisi penuh)
- #111 CSS Cubic-Bezier Visualizer (`cubic-bezier-visualizer`)
  (kurva SVG besar, dua handle diseret; **x dikunci [0,1] di
  lapisan state dengan snap, y bebas** + zona overshoot
  terarsir (Jebakan 10); panggung animasi sinkron: bola
  meluncur + bar progres + sorotan grafik posisi-waktu;
  galeri preset (easeOutExpo, easeInOutQuart, overshoot,
  Material emphasized); **balapan dua kurva**; input numerik
  4 angka; kode cubic-bezier + transition/animation; TANPA
  editor steps()/linear() (U7); mobile: handle 44px area
  sentuh, **nudge pad ±0,01/±0,05**, animasi berjalan
  otomatis tanpa hover, chip preset gulir)

Gerbang sprint: tes Node (state playground → CSS benar;
state bezier: x di luar [0,1] **tidak dapat dihasilkan** dari
drag/nudge/numerik, y dapat melewati [0,1]; nilai preset
persis F14 konsep; polygon → string satuan terpilih); build
hijau (135 tool, sitemap 145 loc, 146 halaman); smoke CDP 3
alat — FLIP flex terlihat berpindah; stepper trek mobile
mengubah template; nudge pad bezier menggeser tepat 0,01;
drag titik polygon + edit daftar numerik menghasilkan bentuk
sama; grep janji mode tantangan di UI/deskripsi #104 = 0;
mobile 390px terisi 0 meluber; screenshot terisi diperiksa
mata; regresi penuh.

## Sprint DSG-5 — Kalkulator Presisi: Satuan, clamp(), Rasio & Breakpoint
Tujuan: tiga kalkulator — nilainya pada pengalaman grafis,
bukan aritmetikanya. Dependensi: DSG-1 (css-pipeline),
DSG-4 (pola titik grafik seret).

Alat:
- #106 PX to REM/EM/VW/PT Converter (`px-to-rem-converter`)
  (penggaris visual: elemen contoh berubah langsung; tabel
  semua satuan **hidup dua arah** — edit sel mana pun, semua
  mengikuti; slider root-size 10–20px yang terlihat (Jebakan
  12); mode vw: **bingkai viewport virtual yang tepinya
  diseret** + preset kelas lebar; salin per baris; 1pt = 4/3
  px persis; mobile: stepper +/− ≥44px + keyboard numerik,
  tabel menjadi kartu per satuan)
- #108 Fluid Typography Calculator
  (`fluid-typography-calculator`) (**dua titik pegangan pada
  grafik** viewport×ukuran yang ujungnya diseret; slider
  viewport virtual menganimasikan teks contoh "Aa" +
  paragraf; kode clamp() langsung, pilihan rem/px, toggle
  vw murni / vw+rem dengan panduan rem pada intercept;
  tabel ukuran 360/768/1280/1920; daftar level per gaya teks
  tanpa klaim sistem otomatis; mobile: titik 44px area
  sentuh + input numerik presisi di bawah, teks contoh di
  bingkai pratinjau tetap agar halaman tidak meluber)
- #112 Aspect Ratio & Breakpoint Calculator
  (`aspect-ratio-calculator`) (kotak pratinjau **tepinya
  diseret** → rasio FPB + desimal langsung; preset rasio
  sebagai kartu berbentuk rasionya; kunci satu sisi, sisi
  lain mengikuti; **penggaris breakpoint interaktif**:
  seret lebar melintasi breakpoint Tailwind v4 persis
  (40/48/64/80/96 rem) — penanda menyala, nama + media query
  tampil & siap salin; TANPA angka Bootstrap/MUI (tidak
  terverifikasi); TANPA daftar perangkat per model; mobile:
  handle sudut ≥44px, penggaris = slider penuh lebar,
  stepper semua angka, hasil sticky bawah)

Gerbang sprint: tes Node (konversi satuan dua arah konsisten;
1pt = 4/3 px; slope/intercept clamp pada titik yang
diketahui; rasio tersederhanakan FPB benar; breakpoint
persis nilai theme.css v4); build hijau (138 tool, sitemap
148 loc, 149 halaman); smoke CDP 3 alat — seret bingkai #106
mengubah vw/px; seret titik #108 mengubah clamp() dan teks
contoh; seret penggaris #112 melewati breakpoint menyalakan
penanda yang benar; mobile 390px terisi 0 meluber + stepper
berfungsi; screenshot terisi diperiksa mata; regresi penuh.

## Sprint DSG-6 — Tailwind & SVG: Tangga Warna, Optimizer, Konverter
Tujuan: tiga tool penutup — satu-satunya pemakai SVGO dan
pemakai culori terakhir. Dependensi: DSG-1 (helper tangga),
DSG-2 (pola penilaian), DSG-3 (panel kode).

Kewajiban pembuka:
- **U5 diukur DULU (delta 07-06):** pilih subset plugin SVGO
  v1 (preset aman + saklar per plugin per konsep §2 #109),
  bangun, dan **ukur ukuran chunk subset dari `dist`**;
  catat sebagai adendum plan 07. Bila subset tidak dapat
  dibuat lazy/Worker-only, STOP + eskalasi — jangan muat
  SVGO di main thread, jangan korbankan pratinjau.

Alat:
- #107 Tailwind Shade Generator (`tailwind-shade-generator`)
  (warna dasar dijangkarkan pada langkah terpilih (default
  500; 400/600 tersedia) → **11 swatch menganimasi masuk
  berurutan**; klik swatch = kunci/sesuaikan per langkah;
  grafik kurva L/C dengan titik seret membentuk ulang tangga
  (desktop); pratinjau penerapan (tombol/badge/kartu/teks);
  lencana kontras per langkah vs putih/hitam; warna luar
  gamut dipetakan & **ditandai per langkah**; ekspor variabel
  CSS (HEX & OKLCH), `@theme` Tailwind v4, JSON; relative
  color hanya bonus; label persis **"aproksimasi bergaya
  Tailwind"** di UI & deskripsi (Jebakan 13); mobile jujur:
  tangga vertikal swatch ≥56px ketuk-untuk-salin, kurva
  disederhanakan menjadi preset kurva + slider rentang —
  perbedaan dari desktop **dinyatakan**, bukan disembunyikan)
- #109 SVG Optimizer & Path Minifier (`svg-optimizer`)
  (SVGO 4.1.0 di `svg-optimizer-worker.ts`, lazy hanya di
  halaman ini; pratinjau asli vs hasil berdampingan +
  **slider before/after + toggle kedip diff**; saklar per
  plugin dengan **penghitung hemat byte per plugin yang
  hidup**; statistik awal/akhir/gzip; **ikon peringatan pada
  plugin berisiko** (removeViewBox, cleanupIds); default
  preset aman; seret-lepas/tempel SVG; unduh hasil; mobile:
  pratinjau menumpuk, saklar plugin ≥44px berkelompok
  Aman/Lanjutan/Berisiko, statistik + unduh sticky bawah)
- #110 SVG Format Converter (`svg-format-converter`)
  (panggung papan catur; PNG: slider skala 1×–8× / lebar
  target + pratinjau piksel nyata + rincian ukuran berkas
  sebelum unduh, **tunduk kebijakan 8192px** (delta 07-10);
  JSX: transformasi atribut **via parser DOM, bukan regex** +
  penanda perubahan; Data URI: pilihan utf8 vs base64
  dinyatakan + penghitung panjang + render-ulang dari data
  URI-nya sendiri sebagai bukti; **daftar peringatan
  referensi eksternal muncul sebelum konversi** (Jebakan 8);
  TANPA ICO/manifest/paket ikon (delta 07-09); mobile:
  segmented control besar, slider ibu-jari, unduh sticky,
  panel kode gulir + salin besar)

Gerbang sprint: tes Node (tangga: 11 langkah, jangkar pada
langkah terpilih, gamut ditandai; #109: fixture `<use>`
internal + SMIL + `<title>` tidak patah di preset aman,
peringatan saklar berisiko tampil, statistik per plugin
konsisten dengan total; #110: JSX camelCase via parser, Data
URI utf8 round-trip ke SVG asal, target >8192px ditolak
dengan penjelasan kebijakan); build hijau (141 tool,
sitemap 151 loc, 152 halaman); ukuran subset SVGO + chunk
culori #107 diukur dari dist dan dicatat; beranda 0 chunk
SVGO/culori; smoke CDP 3 alat — saklar plugin mengubah total
& pratinjau; peringatan eksternal #110 muncul sebelum
konversi; swatch #107 menganimasi masuk & label aproksimasi
tampil; grep klaim "resmi Tailwind" = 0; mobile 390px terisi
0 meluber; screenshot terisi diperiksa mata; regresi penuh.

## Sprint DSG-7 — Integrasi Akhir Kategori 7
Tujuan: kategori selesai sebagai satu kesatuan. Dependensi:
DSG-1..DSG-6.

- Indeks search memuat 15 tool; halaman kategori
  `desain-css-warna-svg` tepat 15 tool; audit gradien final
  diulang programatik (16 pasangan baru tetap unik).
- Master plan: seksi Kategori 7 ditandai selesai (15 tool,
  engine JS semua baris); status tool → selesai.
- Ukuran chunk lazy final (culori per tool, subset SVGO)
  dicatat sebagai adendum di docs/plans/07-design-css-color-svg.md.
- Regresi penuh semua suite Node + build final hijau (141
  tool, sitemap 151 loc, 152 halaman); beranda & katalog
  0-Wasm dan 0 chunk kategori ini.
- Smoke final CDP 15/15 lewat jalur UI asli (0 console error,
  0 request eksternal, 0 pelanggaran CSP) + sensus responsive
  penuh (360/390/768, termasuk keadaan terisi sampel per
  keluarga tool) = 0 meluber; pemeriksaan manual ulang
  kontrak sentuh delta 07-11b pada sampel tiap keluarga
  (picker warna, generator, playground, kalkulator, SVG).

Gerbang kategori: semua gerbang sprint hijau; tidak ada
klaim UNVERIFIED (U1–U10) yang terpromosi menjadi fakta di
UI/deskripsi/commit — U8 sudah terpecahkan di perencanaan,
U9 & U5 tertutup oleh adendum sprint-nya masing-masing atau
tercatat tertunda dengan eskalasi.
