# Plan — Kategori 9: Matematika, Statistik & Konversi (#125–#134)

Spek: docs/concepts/kategori-9/spec.md · Delta: docs/plans/09-mathematics-statistics-conversion.md

Arsitektur (konsep §3, delta 09-05): **10/10 JS — TANPA modul
Wasm baru, TANPA dependensi eksternal baru** (lima tebakan
TinyGo master plan gugur oleh probe: #125 194.915 B/65.272 B
Brotli vs parser tangan 1.256 B/535 B; #126 242.736/60.332;
#127 250.183/64.373; #128 375.787/105.652; #129
200.400/66.358). Mesin bersama: `src/lib/math-pipeline/`
(parser ekspresi #125; inti BigInt basis + pecahan rasional
#126 — dipakai ulang nilai eksak #127 dan mode pecahan #128;
inti statistik #129; aritmetika kalender days-from-civil
#132; utilitas acak tak-bias #134; konvensi tampilan angka
satu situs); dataset statis di `src/data/` (faktor #131
bersumber per baris; libur #132 bertanggal bila lolos
verifikasi U4); komponen bersama di `src/components/math/`
di atas primitif repo yang ada (delta 09-14). Muatan lazy
pihak ketiga: **tidak ada** di v1 (decimal.js ditunda,
delta 09-08).

Aturan yang mengikat semua sprint: 100% client-side,
zero-upload, zero backend; input pengguna TIDAK PERNAH
disimpan (memori sesi saja — delta 09-17); **`eval()`/
`new Function()` terlarang mutlak** (Jebakan 2); `expr-eval`
BAN KERAS (CVE-2025-12735 + CVE-2025-13204, Jebakan 3);
`mathjs` tidak dipakai (delta 09-07); BigInt tidak pernah
diturunkan ke Number untuk tampilan (Jebakan 12); suhu tidak
pernah lewat tabel faktor (Jebakan 7); selisih tanggal tidak
pernah dari milidetik lokal (Jebakan 16); hasil roda/dadu
**RNG-first**, animasi menyusul (Jebakan 18); **kejujuran
adalah fitur** — label float ≈ #125, label metode kuartil
#129, label provenans SKB #132, label ekstensi vinculum
#133, label kebijakan #128, label batas cakupan #131;
**ATURAN PEMILIK 1** — setiap tool interaktif & animatif
sesuai fungsinya per konsep §2, bukan form (delta 09-13a);
**ATURAN PEMILIK 2** — mobile UX dirancang: area sentuh
≥44×44px **termasuk chip** (pelajaran NET-7), keypad #125
≥48px, tombol putar #134 ≥52px, drag Pointer Events +
`touch-action: none` + alternatif non-drag berfungsi, tanpa
ketergantungan hover, audit responsive 390px = 0 meluber
termasuk keadaan terisi adalah lantai (delta 09-13b);
UI .astro + TS (delta 09-02); CSP tanpa perubahan; beranda &
katalog tetap 0-Wasm dan 0 chunk kategori ini.

Basis hitungan (terverifikasi 9 Des 2026): registry 153 tool /
10 kategori, sitemap 164 loc (153 + 10 + 1, dibaca langsung
dari `public/sitemap.xml`), build 165 halaman (153 + 10 +
beranda + 404). Target akhir kategori: **163 tool, sitemap
175 loc (163 + 11 kategori + beranda), build 176 halaman**.
(Catatan koreksi: angka 174/175 pada brief induk lupa
menghitung halaman kategori baru; komposisi terverifikasi di
delta plan 09 butir "Hal terbuka" §4.)

## Sprint MAT-1 — Fondasi Matematika Bersama & Primitif Eksak: #126 Base Converter & #127 IEEE 754
Tujuan: mesin BigInt bersama + konvensi tampilan angka +
primitif interaktif math hidup end-to-end dengan dua tool
pembukti berisiko rendah (urutan saran riset di konsep §3.B) —
konverter basis simultan dan visualizer bit float.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool MAT-1):
- `src/lib/math-pipeline/`: kerangka modul + **inti BigInt**
  — konversi basis integer 2–36 (BigInt murni sampai render;
  `parseInt(x, radix)` DILARANG sebagai engine — berhenti
  diam-diam di digit tak valid + kehilangan presisi > 2^53)
  dan **pecahan rasional eksak** (`num/den`, iterasi
  kali-basis/ambil-digit, berhenti pada **batas kebijakan 64
  digit pecahan** dengan tanda terpotong); **konvensi tampilan
  angka satu situs** (digit signifikan, pemangkasan trailing
  zero, penanda "≈" untuk hasil float) yang dipakai
  #125/#128/#129/#130. Submodul lain (parser, statistik,
  kalender, acak) dibangun per sprint pemiliknya — tanpa kode
  spekulatif.
- `src/components/math/` di atas primitif repo (delta 09-14):
  pola **bit field ketuk** (dari pola `network/BitMap.astro`),
  pola **kartu nilai simultan + salin** (dari
  `design/CodePanel.astro` + `ui/CopyButton.astro`), stepper
  ≥44px (dari `network/NetStepper.astro`), pola hasil-bertiga
  (dari `network/ResultStatus.astro`), chip preset ≥44px
  (dari `design/PresetChips.astro`), pola bottom-sheet mobile
  (dari `design/BottomSheet.astro`), primitif drag bersama
  (dari `design/drag.ts`: Pointer Events, `touch-action:
  none`, penangkapan pointer, pendaftaran alternatif non-drag
  per permukaan). Semua primitif memenuhi kontrak sentuh
  delta 09-13b sejak lahir.
- Registry + shell: kategori baru "Matematika, Statistik &
  Konversi" (slug otomatis `matematika-statistik-konversi`),
  gradien kategori `#4f46e5 → #d946ef` di
  `src/lib/categories.ts` (delta 09-03) + `CATEGORY_INTROS`
  (teks delta 09-03), glyph flat + `TOOL_GRADIENTS` per tool
  baru (audit: pasangan MAT-1 berbeda dari semua pasangan
  lama — delta 09-22), indeks search diperbarui.
- `docs/plans/MASTER-171-TOOLS.md`: kolom engine #125–#129
  → JS (delta 09-05) + catatan konsep di header seksi
  Kategori 9.

Alat:
- #126 Number Base Converter (`number-base-converter`)
  (JS + BigInt via math-pipeline; **papan basis simultan**:
  kartu basis 2, 8, 10, 16 + basis kustom (stepper 2–36) —
  mengedit kartu mana pun memperbarui semua kartu lain secara
  hidup; **pengelompokan bit visual** untuk biner (grup 4/8
  bit yang dapat diketuk untuk toggle bit pada mode lebar
  tetap — mengubah bit memperbarui semua basis); basis 2–36
  (digit `0-9a-z`, input tak peka huruf besar/kecil); pecahan
  rasional eksak dengan lencana "eksak"/"dipotong pada 64
  digit" (Jebakan 13); negatif sign-magnitude; **mode
  komplemen dua TIDAK masuk v1**; validasi digit per basis
  menunjuk digitnya (bukan dibersihkan); awalan `0x`/`0b`/`0o`
  diterima sebagai petunjuk basis yang DINYATAKAN di UI;
  setiap kartu adalah tombol salin; mobile: kartu ≥44px
  menumpuk vertikal, sticky mini-bar desimal + heksadesimal,
  input ratusan digit dengan pemecahan baris terkendali)
- #127 IEEE 754 Floating-Point Visualizer
  (`ieee-754-visualizer`) (JS murni `DataView` +
  `Math.fround`; **bit field yang dapat disentuh**: tiga pita
  bit sign/exponent/fraction sebagai sel individual — mengetuk
  sel membalik bit dan seluruh panel (nilai desimal, nilai
  eksak BigInt, kelas, hex) menghitung ulang seketika; saklar
  binary64/binary32 segmented (bias **1023/127** — Jebakan
  17); **nilai desimal eksak dari pola bit via BigInt**
  (0.1 → `0.1000000000000000055511151231257827021181583404541015625`)
  — `Number.toString()` DILARANG disebut "nilai eksak";
  kelas zero (±0 dua pola bit berbeda)/subnormal/normal/
  ±Infinity/NaN ditampilkan; **stepper tetangga ULP**
  (nextafter manual dari pola bit — `Math.nextafter` TIDAK
  ADA di JS dan tidak diklaim ada) dengan penghitung ULP;
  garis bilangan dengan penanda nilai + dua tetangga; input
  desimal dan hex saling mengunci; mobile: stepper ≥44px,
  pita fraction 52 sel sebagai grid multi-baris dengan target
  ketuk diperluas ATAU gulir horizontal berbayangan tepi +
  stepper grup sebagai jalur non-ketuk-presisi)

Gerbang sprint: tes Node (#126: `(2n**128n)` round-trip
eksak; `baseConvert("ff",16,10) = "255"`;
`baseConvert("0.5",10,2) = "0.1"`; pecahan berulang terpotong
**berlabel** pada 64 digit; digit tak sah per basis ditolak
menunjuk posisinya; nilai > 2^53 tidak berubah digitnya;
#127: pola bit 0.1 = `0x3FB999999999999A`; nilai eksak BigInt
0.1 persis string konsep; tetangga atas 0.1 =
`0.10000000000000002`; bias 1023/127 per mode; ±0 dibedakan
pada level bit; kelas subnormal/Infinity/NaN pada vektor
tepi); build hijau (155 tool, sitemap 167 loc, 168 halaman);
smoke CDP 2 alat jalur UI asli — edit satu kartu basis
memperbarui semua kartu + ketuk grup bit biner mengubah nilai;
ketuk sel bit #127 membalik bit dan panel menghitung ulang,
stepper ULP menggerakkan satu ULP; mobile 390px terisi: 0
meluber + area sentuh diperiksa (termasuk chip ≥44px);
screenshot terisi desktop + 390px diperiksa mata; regresi
penuh.

## Sprint MAT-2 — Ekspresi: #125 Scientific & Expression Calculator
Tujuan: parser ekspresi tulisan tangan (grammar yang sudah
diputuskan spek) + kalkulator fisik — tool dengan permukaan
keamanan paling sensitif di kategori ini. Dependensi: MAT-1
(math-pipeline + konvensi tampilan + komponen math).

Alat:
- Parser ekspresi di `math-pipeline`: recursive-descent,
  grammar **persis** konsep §2 #125 / delta 09-07 — presedensi
  `+ −` < `* / %` < `^` < atom; `^` asosiatif-kanan; unary
  minus lebih longgar dari `^` pada basis (**`-2^2 = -4`
  mengikat**, mengalahkan hasil parser referensi riset pada
  titik ini); `%` modulo biner berlabel; `1e3` token angka
  lexer; `0x…` ditolak berpesan menunjuk #126; perkalian
  implisit ditolak dengan saran operator eksplisit; konstanta
  `pi`/`e`; 20 fungsi (`sin cos tan asin acos atan atan2 sqrt
  cbrt ln log log2 exp abs floor ceil round pow mod`);
  `log` basis 10, `ln` natural; grammar TANPA akses properti
  sama sekali; error sintaks menunjuk **posisi token**.
- #125 Scientific & Expression Calculator
  (`scientific-calculator`) (JS murni; **kalkulator fisik**:
  keypad grid ≥48px (angka, operator, fungsi ilmiah panel dua
  halaman — digeser antar halaman DAN setiap fungsi juga
  tombol biasa), layar ekspresi scroll horizontal, **pratinjau
  hasil hidup** (redup saat parsial, tegas saat lengkap),
  **tape/riwayat vertikal** (ketuk entri memuat ulang
  ekspresi; geser menghapus), tombol `Ans`, keyboard fisik
  penuh (Enter =, Esc bersihkan) tanpa fungsi yang hanya bisa
  keyboard; saklar **DEG/RAD** segmented ≥44px dengan **default
  DEG dinyatakan** — mengubah saklar menghitung ulang
  pratinjau; hasil float tampil apa adanya + penanda "≈ hasil
  floating-point IEEE 754" + tautan silang ke #127 (Jebakan
  1); pembagian oleh nol tampil `Infinity` **dengan konteks**,
  error domain (`sqrt(-1)`, `ln(-1)`) dijelaskan — bukan `NaN`
  telanjang; error sintaks: garis bawah posisi token + pesan
  satu baris, tanpa modal; tombol `=` primer kanan bawah
  dalam jangkauan ibu jari; **mode desimal TIDAK dibangun**
  (delta 09-08); **tanpa fitur domain** — tanpa mode diskon
  (#130), tanpa mode satuan (#131))

Gerbang sprint: tes Node (fixture grammar lengkap:
`2^3^2 = 512`, `-2^2 = -4`, `(-2)^2 = 4`, `2^-2 = 0,25`,
`1e3 = 1000`, `0x1F` ditolak berpesan, `2pi` ditolak dengan
saran operator eksplisit, `%` sebagai modulo;
`evaluate("2+3*sqrt(16)") = 14`; `0.1+0.2` tampil
`0.30000000000000004` berlabel ≈; error sintaks menunjuk
posisi token; **grep `eval(`/`new Function`/`expr-eval`/
`mathjs` di kode + `package.json` + graf dependensi = 0**);
build hijau (156 tool, sitemap 168 loc, 169 halaman); smoke
CDP #125 jalur UI asli — ketuk keypad menyusun ekspresi dan
pratinjau hidup berubah; saklar DEG/RAD menghitung ulang;
ketuk entri riwayat memuat ulang ekspresi; mobile 390px
terisi 0 meluber + keypad ≥48px diperiksa; screenshot terisi
desktop + 390px diperiksa mata; regresi penuh.

## Sprint MAT-3 — Definisi Terberat: #129 Descriptive Statistics & #128 Matrix Calculator
Tujuan: dua tool yang pekerjaannya adalah definisi — statistik
dengan metode berlabel dan matriks dengan mode eksak.
Dependensi: MAT-1 (math-pipeline BigInt/pecahan + konvensi
tampilan), MAT-2 (komponen math matang).

Kewajiban di dalam sprint (memblokir kunci angka #128):
- **Uji perangkat kelas bawah untuk #128 (delta 09-12,
  menjawab U8):** grid maksimum kandidat (8×8 float + 5×5
  eksak BigInt/Bareiss) dijalankan pada perangkat/emulasi
  kelas bawah; hasil menentukan angka kebijakan final — bila
  memaksa penurunan, angka diturunkan dan dicatat sebagai
  adendum di plan 09. Angka TIDAK dikunci sebelum uji ini.

Alat:
- Inti statistik di `math-pipeline`: pusat/sebaran/bentuk
  dengan definisi delta 09-09 — varians/sd populasi (÷n) dan
  sampel (÷n−1) berdampingan; kuartil **4 metode** (Type 7
  default, Type 6, Tukey, Moore–McCabe); median konvensional
  tersendiri; modus jamak; skewness g₁ + G₁; excess kurtosis
  (+ mentah); parsing dataset dengan pemisah + koma desimal
  **eksplisit pengguna** dan penghitungan nilai tak valid.
- #129 Descriptive Statistics Calculator
  (`statistics-calculator`) (JS murni via math-pipeline;
  **data masuk, gambaran keluar serentak**: area tempel/ketik
  di atas; setiap perubahan (debounce ringan) memperbarui
  panel statistik DAN **histogram** (slider jumlah bin ≥44px;
  ketuk bin → rentang + frekuensi) DAN **box plot horizontal**
  dari metode kuartil aktif — ganti metode → box plot
  **beranimasi** ke posisi baru; label metode tampil di
  sebelah Q1/Q3/IQR dan **sticky di atas box plot**; kartu
  Pusat/Sebaran/Bentuk dengan salin per kartu + "salin semua
  sebagai tabel"; tabel frekuensi selalu tersedia; statistik
  tak terdefinisi tampil "—" dengan alasan (n=1 sampel;
  n<3 skewness — Jebakan 20); preset dataset contoh termasuk
  **dataset pembeda metode kuartil** sebagai chip ≥44px;
  mobile: visual menumpuk (histogram → box plot → kartu))
- Inti matriks di `math-pipeline`: operasi float64 dengan
  eliminasi Gauss/Gauss-Jordan + **partial pivoting wajib**,
  toleransi singularitas relatif terhadap skala matriks yang
  dinyatakan; mode eksak rasional BigInt (gcd ternormalisasi)
  / Bareiss; residu `A·A⁻¹ ≈ I`.
- #128 Matrix Calculator (`matrix-calculator`) (JS murni via
  math-pipeline; **grid editor yang dapat diketuk**: sel
  adalah input, navigasi panah layar + Tab desktop, stepper
  baris/kolom menambah ukuran tanpa menghapus nilai;
  **pratinjau kompatibilitas dimensi sebelum menghitung**
  ("3×2 · 2×4 → 3×4" hijau; tak cocok merah + alasan); operasi
  tambah/kurang/kali/transpos/determinan/invers/skalar dari
  rak tombol ≥44px; **mode langkah** memutar ulang eliminasi
  sebagai urutan grid yang dapat di-step maju/mundur dengan
  tombol (bukan hanya autoplay); mode eksak pecahan hingga
  batas kebijakan (delta 09-12) menampilkan `p/q` — **tidak
  pernah jatuh diam-diam ke float**; matriks singular dijawab
  **"determinan 0 — matriks singular, tidak memiliki invers"**
  (Jebakan 10); hasil float dengan aturan pembulatan
  dinyatakan (10 digit signifikan, trailing zero dipangkas) +
  lencana "aproksimasi floating-point" + residu invers dapat
  ditunjukkan; preset chip (identitas, singular, matriks ajaib
  3×3) ≥44px; **input tempel teks** (koma/spasi/baris) kelas
  satu di semua platform; mobile: sel ≥44px sedapatnya, grid
  besar scroll dua arah terkunci header ATAU mode input teks
  sebagai jalur setara penuh — sel ±20px DILARANG)

Gerbang sprint: tes Node (#129: Type 7 data 1..9 → Q1=3,
Q3=7; **fixture pembeda metode** — keempat metode memberi
hasil harapannya masing-masing pada dataset pembeda; varians
populasi vs sampel berdampingan benar; n=1 → sampel "—";
n<3 → skewness sampel "—"; modus jamak tampil semua; parsing
pemisah + koma desimal eksplisit; nilai tak valid dihitung
dan dilaporkan; #128: `det([[1,2],[3,4]]) = -2`; singular →
jawaban singular eksplisit; pivoting pada `[[1e-20,1],[1,1]]`
benar secara numerik; mode eksak `p/q` eksak tanpa jatuh ke
float; residu `A·A⁻¹ ≈ I` dalam toleransi dinyatakan; hasil
uji perangkat U8 tercatat); build hijau (158 tool, sitemap
170 loc, 171 halaman); smoke CDP 2 alat — ganti metode
kuartil menganimasikan box plot + label metode berubah;
slider bin mengubah histogram; pratinjau dimensi menolak
perkalian tak cocok sebelum hitung; mode langkah maju/mundur
bekerja; mobile 390px terisi 0 meluber + sentuh diperiksa;
screenshot terisi desktop + 390px diperiksa mata; regresi
penuh.

## Sprint MAT-4 — Ringan & Pedagogis: #130 Percentage/Change/Ratio & #133 Roman Numeral
Tujuan: dua tool ringan yang risiko produknya murni definisi
dan validasi beralasan. Dependensi: MAT-1 (konvensi tampilan
angka), MAT-2 (pola input numerik #125 — BUKAN parsernya).

Alat:
- #130 Percentage, Change & Ratio Calculator
  (`percentage-calculator`) (JS murni; **kartu mode yang
  berbicara seperti kalimat**: setiap mode adalah kartu
  kalimat templat berisi input inline ("___ % dari ___ =",
  "dari ___ ke ___ berubah sebesar ___ %") — definisi terbaca
  dari kalimatnya; tujuh keluarga mode yang WAJIB dibedakan
  (konsep §2 #130): X% dari Y; X adalah berapa % dari Y;
  perubahan persen `(B−A)/|A|` (basis 0 → **tidak
  terdefinisi**, bukan ∞% — Jebakan 14); naik/turun X% +
  pemulihan nilai awal dengan **membagi faktor yang sama**
  (mengurangi X% dari nilai akhir DILARANG sebagai rumus);
  perbandingan dua persen menampilkan **+poin persentase DAN
  +% relatif** berlabel; rasio (sederhanakan via FPB, desimal
  diskalakan dengan faktor yang dinyatakan, rasio→persen,
  pembagian proporsional); persen bertingkat berkompon
  berurutan **dengan langkah ditunjukkan** (20%+10% = 28%,
  bukan 30%); edit hasil pada mode 1–2 menghitung mundur
  input (bidirectional); visual batang proporsi animatif +
  batang A/B berdampingan dengan panah perubahan berlabel;
  ekspresi yang diketik **ditolak dengan saran ke #125** —
  parser TIDAK ditanam (delta 09-15f); mobile: tab mode
  ≥48px, hasil sticky di bawah ibu jari + salin)
- #133 Roman Numeral Converter (`roman-numeral-converter`)
  (JS murni; algoritme greedy 13 pasangan; **rentang standar
  1–3999**; **papan huruf yang membangun angka**: arah
  angka→Romawi menampilkan huruf terbangun dengan animasi +
  rincian penjumlahan per kelompok yang menyorot saat
  disentuh; arah Romawi→angka: papan tombol tujuh huruf ≥48px
  yang **mencegah huruf ilegal secara visual** — tombol yang
  akan melanggar aturan berdenyut merah saat diketuk **dan
  menjelaskan aturannya** (bukan disable diam-diam); validasi
  ketat **beralasan per aturan** (pengulangan >3; pengurangan
  ilegal IC/XM/VX; urutan tak monoton VIV); IIII ditolak
  dengan penjelasan tradisi jam + saran IV; 0 dijawab fakta
  "nol tidak memiliki angka Romawi" (bukan string kosong);
  bentuk baku ditawarkan hanya bila tak ambigu; **mode
  vinculum saklar terpisah berlabel "ekstensi — bukan bentuk
  standar"** (Jebakan 8), rentang hingga 3.999.999, U+0305
  combining overline, input kurung `(IV)` diterima di mode
  itu, keluaran vinculum TIDAK PERNAH dicampur ke mode
  standar; chip contoh tahun populer ≥44px; mobile: kedua
  arah bertumpuk, hasil sticky, rincian per kelompok daftar
  ketuk ≥44px)

Gerbang sprint: tes Node (#130: 10% → 12% menampilkan **+2
poin persentase DAN +20% relatif**; perubahan dari basis 0 →
"tidak terdefinisi"; diskon 20%+10% → 28% dengan langkah
kompon; pemulihan nilai awal membagi faktor; rasio desimal
diskalakan dengan faktor dinyatakan; #133: 3999 =
MMMCMXCIX; IIII ditolak dengan saran IV; IC/VIV ditolak
dengan alasan aturannya; 0 → jawaban fakta; 4000 = I̅V̅ hanya
di mode ekstensi); build hijau (160 tool, sitemap 172 loc,
173 halaman); smoke CDP 2 alat — edit hasil #130 menghitung
mundur input; ketuk huruf ilegal #133 memicu penjelasan
aturan; saklar vinculum terpisah dari mode standar; mobile
390px terisi 0 meluber + tab/tombol huruf ≥48px diperiksa;
screenshot terisi desktop + 390px diperiksa mata; regresi
penuh.

## Sprint MAT-5 — Dataset Terberat: #131 Unit Converter & #132 Date/Working Days/Age
Tujuan: dua tool dataset — kebenarannya pada provenans data
(faktor NIST per baris; libur SKB terverifikasi). Dependensi:
MAT-1 (komponen math), MAT-4 (pola kartu simultan #126
matang).

Kewajiban pembuka (memblokir tool yang terkait):
- **Verifikasi dataset libur #132 dikerjakan DULU (delta
  09-10, menutup U4):** unduh **PDF SKB 3 Menteri resmi**
  2026 + 2027 dari sumber primer (Kemenko PMK/JDIH) — BUKAN
  agregator; cocokkan **nomor SKB** (rangkuman sekunder F18:
  2026 = No. 1497, 2, 5 Tahun 2025 — 17 nasional + 8 cuti
  bersama; 2027 = No. 1205, 3, 2 Tahun 2026 — 18 + 8) **dan
  daftar tanggal per tahun** tanggal-per-tanggal terhadap PDF;
  simpan dataset di `src/data/` membawa tahun cakupan + nomor
  SKB terverifikasi + tanggal snapshot (pola dataset beku
  repo: ter-commit + tes menegakkan, build tidak fetch);
  hasil dicatat sebagai **adendum di plan 09**. **Jalur gagal
  (sudah diputuskan):** PDF tak diperoleh / nomor / daftar tak
  cocok → v1 terbit **TANPA dataset bawaan** (akhir pekan +
  libur kustom saja, UI menyatakan dataset belum tersedia) —
  dataset setengah-terverifikasi DILARANG.
- **Pembekuan dataset faktor #131 dikerjakan DULU (delta
  09-11):** susun dataset 14 besaran × 6–12 satuan di
  `src/data/`; setiap satuan = faktor string desimal eksak ke
  satuan basis SI + **sumber per baris** (NIST SP 811 App. B /
  definisi resmi lain yang dapat ditunjuk); satuan tanpa
  sumber TIDAK masuk dataset; faktor jangkar konsep §2 #131
  diverifikasi terhadap sumbernya saat penyusunan (bukan
  disalin dari ingatan); mmHg/torr ditandai konvensional;
  nama ambigu berkualifikasi di label dataset itu sendiri;
  **suhu TIDAK masuk tabel faktor** (jalur afin terpisah).

Alat:
- #131 Unit Converter Lengkap (`unit-converter`) (JS +
  dataset faktor via math-pipeline; **roda besaran + papan
  satuan simultan** (pola #126): besaran dari rel chip ≥48px
  atau pencarian; ketik sekali → semua satuan sebanding
  tampil sebagai kartu nilai yang menghitung ulang hidup;
  ketuk kartu menjadikannya sumber atau menyalinnya; cakupan
  **14 besaran delta 09-11** — halaman **menyatakan** jenis di
  luar daftar (termasuk percepatan & torsi) belum tercakup
  (Jebakan 19); setiap kartu menampilkan faktor yang dipakai
  dalam teks kecil ("× 0,45359237 · eksak") — provenans per
  angka; **suhu perlakuan visual berbeda yang disengaja**:
  termometer vertikal tiga skala sejajar °C/°F/K yang terisi
  bersama (jalur afin — Jebakan 7); Δ suhu mode terpisah tanpa
  offset bila ditawarkan; chip pasangan populer (mi↔km,
  lb↔kg, °F↔°C) ≥44px; pencarian "px" menjawab **tautan silang
  ke #106** — px/rem/em/vw/vh TIDAK ditawarkan (delta 09-15c);
  kaki survei AS tidak ditawarkan; mobile: kartu menumpuk,
  besaran aktif sticky, input besar di zona ibu jari)
- Inti kalender di `math-pipeline`: aritmetika komponen Y/M/D
  via hitungan hari absolut (days-from-civil) atau `Date.UTC`
  tengah malam — **menghitung selisih dari milidetik lokal ÷
  86.400.000 DILARANG** (Jebakan 16); aturan kabisat Gregorian
  penuh (1900 bukan kabisat; 2000 kabisat).
- #132 Date Difference, Working Days & Age Calculator
  (`date-difference-calculator`) (JS murni via math-pipeline;
  tiga sub-tool berkontrak terpisah (konsep §2 #132): selisih
  tanggal (total hari kalender; rincian tahun/bulan/hari gaya
  umur dengan pinjam bulan berpanjang nyata; total minggu;
  saklar **inklusif/eksklusif ujung berlabel** — beda tepat
  satu hari; konvensi 30/360 BUKAN v1); hari kerja (akhir
  pekan **dapat dipilih**: Sabtu–Minggu / Jumat–Sabtu /
  kustom per hari; libur dataset bawaan **opsional-aktif
  berlabel provenans lengkap** bila lolos verifikasi U4 —
  tahun + nomor SKB + tanggal snapshot + "dapat berubah oleh
  SKB perubahan"; **libur kustom kelas satu** (tambah tanggal,
  tempel daftar); **cuti bersama saklar terpisah**; di luar
  tahun dataset tool menyatakan tidak mencakup tahun itu);
  usia (eksak tahun/bulan/hari pada tanggal acuan yang dapat
  diubah; ulang tahun berikutnya + hari ke-berapa; total hari
  hidup; **aturan 29 Feb = 1 Maret berlabel di UI** — delta
  09-10); **strip kalender yang diarsir**: rentang digambar
  sebagai strip bulan mini — hari kerja putih, akhir pekan
  terarsir, libur dataset berwarna, libur kustom bergaris;
  menggeser tanggal ujung **menganimasikan** arsiran +
  penghitung; ringkasan besar total hari/hari kerja/hari
  non-kerja + rincian terperluas (berapa akhir pekan, berapa
  libur, berapa kustom); garis waktu hidup untuk usia;
  mobile: **input tanggal natif + stepper ±1 hari/bulan
  ≥44px** — date-picker kustom drag-only DILARANG; chip saklar
  dataset membawa label provenans lengkap)

Gerbang sprint: tes Node (#131: jangkar eksak — 1 in = 25,4
mm; 1 lb = 0,45359237 kg; galon AS ≠ imperial pada nilai uji;
suhu 0 °C = 32 °F = 273,15 K lewat jalur afin + **regresi:
suhu tidak melewati tabel faktor**; Δ suhu tanpa offset;
**setiap satuan di dataset memiliki sumber per baris**;
satuan ambigu berkualifikasi di label; #132: selisih
melintasi transisi DST AS/Eropa tetap bulat; 1900 bukan
kabisat, 2000 kabisat; kelahiran 29 Feb 2000 pada 2027 →
ulang tahun diperlakukan 1 Mar 2027 sesuai aturan berlabel;
inklusif vs eksklusif beda tepat satu hari; akhir pekan
Jumat–Sabtu ≠ Sabtu–Minggu pada fixture sama; dataset libur —
bila dibekukan — cocok dengan berkas dataset bertanggalnya);
build hijau (162 tool, sitemap 174 loc, 175 halaman); smoke
CDP 2 alat — ketik sekali di #131 memperbarui semua kartu +
termometer tiga skala terisi bersama; geser tanggal ujung
#132 menganimasikan arsiran strip + penghitung; saklar
dataset menampilkan label provenans; mobile 390px terisi 0
meluber + input tanggal natif & stepper diperiksa; screenshot
terisi desktop + 390px diperiksa mata; regresi penuh.

## Sprint MAT-6 — Keacakan yang Dapat Diaudit: #134 Random Number, Dice, Coin & Weighted Wheel
Tujuan: satu tool, empat mode, satu kontrak keadilan yang
dapat dibuktikan pengguna. Dependensi: MAT-1 (math-pipeline),
MAT-3/MAT-5 (komponen math matang).

Kewajiban pembuka:
- **Pemeriksaan pola acak #70 (delta 09-21):** baca
  implementasi acak Password Generator yang hidup; putuskan
  berbagi modul vs bangun utilitas di `math-pipeline`
  berdasarkan kompatibilitas kontrak rejection sampling
  (integer tak-bias per rentang arbitrer); keputusan +
  alasannya dicatat sebagai adendum di plan 09. **#70 tidak
  direfactor** di sprint ini.

Alat:
- Utilitas acak tak-bias di `math-pipeline`: sumber
  satu-satunya `crypto.getRandomValues` (**`Math.random`
  DILARANG** di seluruh rantai hasil — Jebakan 6); integer
  acak via **rejection sampling** (`limit = 2^(8k) − (2^(8k)
  mod n)`; `x ≥ limit` ditolak dan diambil ulang — Jebakan
  5); kuota 65.536 byte per panggilan dihormati (batch besar
  di-chunk); desimal acak dari integer berskala berpresisi
  dinyatakan; sampling tanpa pengulangan via Fisher–Yates di
  atas integer tak-bias.
- #134 Random Number, Dice, Coin & Weighted Wheel Picker
  (`random-picker`) (JS + WebCrypto via math-pipeline;
  **angka**: rentang min–maks **inklusif — dinyatakan
  inklusif**, jumlah hasil, unik/tidak, urutkan/tidak;
  **dadu**: d4/d6/d8/d10/d12/d20/d100 + jumlah dadu, per dadu
  dan total tampil, **berguling 3D CSS** berhenti pada wajah
  hasil RNG; **koin**: satu/banyak lemparan, **berputar
  membalik** dengan bayangan, hitungan kepala/ekor berjalan
  dilabeli **hitungan observasi** — dilarang mengklaim
  "membuktikan keadilan" dari sampel kecil; **roda berbobot**:
  editor entri (baris ≥48px, stepper bobot ±, tambah/hapus,
  naik/turun — **tanpa drag wajib**) dengan **persen peluang
  hidup = bobot/total persis di kanan setiap baris, terlihat
  SEBELUM memutar**; segmen digambar proporsional bobot
  (sudut = peluang × 360°); **urutan kejadian wajib:
  RNG memilih pemenang DULU, lalu animasi (easing-out 4–6
  detik, dapat dilewati dengan ketuk) dihitung berhenti pada
  segmen pemenang** — melewati animasi TIDAK mengubah hasil
  (Jebakan 18); mode eliminasi pemenang eksplisit; penanda
  tetap di atas, segmen menyorot saat terlewati; getaran
  haptic `navigator.vibrate` pada hasil dengan saklar mati;
  riwayat hasil strip chip scrollable ≥44px; tombol
  Lempar/Putar **≥52px** selalu di zona ibu jari bawah;
  `prefers-reduced-motion` → transisi singkat **tanpa
  mengubah hasil**; **tanpa password/string rahasia** (itu
  #70 — delta 09-15e))

Gerbang sprint: tes Node (rejection sampling lolos uji
keseragaman pada ruang kecil yang sama yang **menggagalkan
modulo naif**; pemenang roda dipilih dari undian berbobot
**sebelum** animasi — diuji pada lapisan logika, animasi
tidak masuk rantai hasil; peluang tampil = bobot/total
persis; tidak ada panggilan `getRandomValues` > 65.536 byte;
**grep `Math.random` di graf modul tool = 0**); build hijau
(163 tool, sitemap 175 loc, 176 halaman); ukuran graf #134
diukur dari `dist` & dicatat; smoke CDP #134 jalur UI asli —
putar roda berhenti pada pemenang yang dipilih RNG; persen
peluang berubah hidup saat bobot di-stepper; lewati animasi
tidak mengubah hasil; lempar dadu/koin berhenti pada hasil
RNG; mobile 390px terisi 0 meluber + tombol putar ≥52px &
baris editor ≥48px diperiksa; screenshot terisi desktop +
390px diperiksa mata; regresi penuh.

## Sprint MAT-7 — Integrasi Akhir Kategori 9
Tujuan: kategori selesai sebagai satu kesatuan. Dependensi:
MAT-1..MAT-6.

- Indeks search memuat 10 tool; **cakupan keywords/tags
  diverifikasi eksplisit dengan kueri representatif per tool**
  (pelajaran DSG-7: indeks pernah kehilangan keyword 24 tool
  karena generator membaca field yang salah — periksa field
  yang benar-benar dipakai registry); halaman kategori
  `matematika-statistik-konversi` tepat 10 tool; llms.txt
  memuat heading kategori + 10 tool; sitemap 175 loc dengan
  lastmod per halaman dari commit file pendefinisi; glyph
  10/10 slug tersedia; audit gradien final diulang
  programatik (11 pasangan baru tetap unik).
- Master plan: seksi Kategori 9 ditandai selesai (10 tool,
  engine JS semua baris); status tool → selesai.
- Ukuran graf produksi final per tool (U1) dirangkum sebagai
  adendum di docs/plans/09-mathematics-statistics-conversion.md;
  audit klaim: tidak ada butir UNVERIFIED U1–U10 yang
  terpromosi menjadi fakta di UI/deskripsi/commit (U4 tertutup
  verifikasi MAT-5 atau jalur gagalnya yang tercatat; U5/U6/U9
  tertutup keputusan delta 09-10/09-11/09-09; U8 terjawab uji
  perangkat MAT-3; U2/U3/U7/U10 terbawa sebagai jalur yang
  tidak diambil / label jujur).
- Regresi penuh semua suite Node + build final hijau (163
  tool, sitemap 175 loc, 176 halaman); beranda & katalog
  0-Wasm dan 0 chunk kategori ini; grep final `eval(`/
  `new Function`/`expr-eval`/`mathjs`/`Math.random` pada kode
  tool kategori ini = 0.
- Smoke final CDP 10/10 lewat jalur UI asli (0 console error,
  0 request eksternal, 0 pelanggaran CSP) + sensus responsive
  penuh (360/390/768, termasuk keadaan terisi sampel per
  keluarga tool) = 0 meluber; pemeriksaan manual ulang kontrak
  sentuh delta 09-13b pada sampel tiap keluarga (papan basis &
  bit field MAT-1, keypad MAT-2, grid & box plot MAT-3, kartu
  kalimat & papan huruf MAT-4, papan satuan & strip kalender
  MAT-5, roda MAT-6) — **termasuk chip ≥44px di semua sampel**.

Gerbang kategori: semua gerbang sprint hijau; tidak ada
klaim UNVERIFIED (U1–U10) yang terpromosi menjadi fakta di
UI/deskripsi/commit — U4 tertutup oleh verifikasi MAT-5
(atau jalur gagal tercatat), U8 terjawab oleh uji MAT-3,
U5/U6/U9 tertutup oleh keputusan §7 yang diadopsi sebagai
delta, U1 tertutup oleh pengukuran dist per sprint, sisanya
(U2/U3/U7/U10) terbawa sebagai jalur yang tidak diambil
dengan alasan tercatat.
