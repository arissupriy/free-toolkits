# Plan — Kategori 10: Keuangan, Bisnis & Produktivitas (#135–#142)

Spek: docs/concepts/kategori-10/spec.md · Delta: docs/plans/10-finance-business-productivity.md

Arsitektur (konsep §3, delta 10-05): **8/8 JS — TANPA modul
Wasm baru** (tebakan TinyGo #140 gugur oleh probe: boombuler
176.851 B/59.296 B Brotli vs JsBarcode all-format 66.420 B/
9.726 B, pola modul identik; pdf-lib ditolak untuk #135 —
chunk 426.283 B/162.713 B + layout per koordinat). Mesin
bersama: `src/lib/finance-pipeline/` (delta 10-07: `money.ts`
formatter Intl IDR satu-satunya jalur rupiah; `compound.ts`
#136; `margin.ts` #138; `amortization.ts` #137 jadwal integer
rupiah; `freelance.ts` #139; `terbilang.ts` + `invoice.ts`
#135; `barcode.ts` helper check digit murni #140) — berbagi
persen dengan #130 diputuskan sempit: hanya `compoundPercents`
+ `applyPercentChange` dari `math-pipeline/percent.ts` dipakai
#138, `percent.ts` tidak direfactor. Komponen bersama di
`src/components/finance/` di atas primitif repo (delta 10-17).
Muatan lazy: JsBarcode **3.12.3 PIN EKSAK** (#140, ditambah
FIN-5) dan marked+DOMPurify lewat `dev-pipeline/markdown-client.ts`
yang sudah ada (#142).

Aturan yang mengikat semua sprint: 100% client-side,
zero-upload, zero backend; **tarif pajak tidak pernah ditanam**
— PPN #135 = input + preset berlabel sumber (delta 10-09),
pajak #139 = nol konstanta + penafian (delta 10-11); **flat
tidak pernah disajikan seolah efektif** — perbandingan rezim
+ ekuivalen efektif wajib di #137 (delta 10-10); **jadwal
integer rupiah** menutup persis ke 0 (Jebakan 8); margin &
markup selalu berdampingan berlabel (Jebakan 9); terbilang
tulisan tangan — npm `terbilang` BAN (Jebakan 4); barcode
tanpa check digit + quiet zone bukan hasil (Jebakan 5);
timer dari timestamp, bukan decrement (Jebakan 6); #142
tunduk **gerbang lima kriteria quick-capture** (delta 10-14,
Jebakan 7); **kejujuran adalah fitur** — label sumber preset
PPN, label asumsi proyeksi #136, ekuivalen efektif #137,
penafian pajak #139, label kebijakan quiet zone #140, label
konvensi siklus #141, indikator simpan jujur #142; **ATURAN
PEMILIK 1** — setiap tool interaktif & animatif sesuai
fungsinya per konsep §2, bukan form (delta 10-16a); **ATURAN
PEMILIK 2** — mobile UX dirancang: area sentuh ≥44×44px
**termasuk chip** (pelajaran NET-7), aksi primer ≥48px,
Cetak/PDF #135 ≥52px, unduh #140 ≥52px, mulai/jeda #141
≥56px, catatan baru #142 ≥48px, drag Pointer Events +
`touch-action: none` + alternatif non-drag berfungsi, tanpa
ketergantungan hover, audit responsive 390px = 0 meluber
termasuk keadaan terisi adalah lantai (delta 10-16b);
penyimpanan hanya kunci `free.*.v1` yang dinyatakan
(delta 10-20); UI .astro + TS (delta 10-02); CSP tanpa
perubahan; beranda & katalog tetap 0-Wasm dan 0 chunk
kategori ini.

Basis hitungan (terverifikasi 9 Des 2026): registry 163 tool /
11 kategori, sitemap 175 loc (163 + 11 + 1, dibaca langsung
dari `public/sitemap.xml`), build 176 halaman (163 + 11 +
beranda + 404). Target akhir kategori: **171 tool, sitemap
184 loc (171 + 12 kategori + beranda), build 185 halaman** —
roadmap 171/12 TUNTAS. (Kategori menjadi 12 sejak FIN-1;
pengecualian tercatat: gerbang #142 gagal → 170 tool / 183
loc / 184 halaman, delta 10-14.)

## Sprint FIN-1 — Fondasi Keuangan Bersama: #138 Margin/Markup/Diskon/BEP & #136 Bunga Majemuk
Tujuan: formatter uang + inti rumus tertutup bersama hidup
end-to-end dengan dua tool pembukti berisiko rendah (urutan
saran konsep §3.B) — kartu harga hidup dan proyeksi majemuk.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool FIN-1):
- `src/lib/finance-pipeline/`: kerangka modul + **`money.ts`**
  — satu-satunya jalur tampilan rupiah (pembungkus
  `Intl.NumberFormat('id-ID', IDR)` F16 + varian tanpa simbol
  untuk sel tabel/input + `roundIDR`); **`compound.ts`**
  (#136: FV pokok, FV iuran due/ordinary terpisah berlabel,
  EAR, Fisher); **`margin.ts`** (#138: margin, markup, harga
  dari target, biaya maksimum, BEP unit/rupiah termasuk
  jawaban "tidak ada"). Submodul lain (amortization,
  freelance, terbilang, invoice, barcode) dibangun per sprint
  pemiliknya — tanpa kode spekulatif.
- `src/components/finance/` di atas primitif repo
  (delta 10-17): pola hasil-bertiga (`network/ResultStatus.astro`),
  stepper ≥44px (`network/NetStepper.astro`), chip preset
  ≥44px (`design/PresetChips.astro`), slider ibu jari
  berpasangan input angka (`design/ThumbSlider.astro`),
  bottom-sheet (`design/BottomSheet.astro`), primitif drag
  (`design/drag.ts`), tombol salin (`ui/CopyButton.astro`),
  kotak hasil (`ui/ResultBox.astro`). Semua primitif memenuhi
  kontrak sentuh delta 10-16b sejak lahir.
- Registry + shell: kategori baru "Keuangan, Bisnis &
  Produktivitas" (slug otomatis `keuangan-bisnis-produktivitas`),
  gradien kategori `#059669 → #0f766e` di
  `src/lib/categories.ts` (delta 10-03) + `CATEGORY_INTROS`
  (teks delta 10-03), glyph flat + `TOOL_GRADIENTS` per tool
  baru (audit: pasangan FIN-1 berbeda dari semua pasangan
  lama — delta 10-22), indeks search diperbarui.
- `docs/plans/MASTER-171-TOOLS.md`: kolom engine #140
  TinyGo → JS (delta 10-05) + catatan konsep di header seksi
  Kategori 10.

Alat:
- #138 Margin, Markup, Discount & Break-Even Calculator
  (`margin-markup-calculator`) (JS murni via finance-pipeline;
  **satu kartu harga hidup**: input biaya/harga dua arah —
  geser salah satu dan **kedua meter margin & markup bergerak
  bersamaan** dengan penanda zona rugi; mode balik (target
  margin → harga `biaya/(1−margin)`; target markup → harga;
  harga + margin → biaya maksimum); **diskon bertumpuk
  sebagai tumpukan chip** yang dapat ditambah/dihapus —
  memakai `compoundPercents` math-pipeline (delta 10-07) —
  total efektif selalu terlihat **dengan langkahnya**
  (20%+10% = 28%, bukan 30%); mode BEP dengan **grafik dua
  garis** pendapatan vs total biaya, titik potong = BEP yang
  bergerak saat input berubah; contribution margin ≤ 0 →
  jawaban eksplisit "**BEP tidak ada**"; tautan silang
  dua arah ke #130 untuk persen dasar — mode persen dasar
  TIDAK dibangun ulang (konsep §4.A); mobile: meter + grafik
  menumpuk di atas input, chip diskon ≥44px dengan tombol
  hapus ≥44px, hasil utama terbaca tanpa scroll dari zona
  input)
- #136 Compound Interest & Investment Calculator
  (`compound-interest-calculator`) (JS murni via
  finance-pipeline; **grafik pertumbuhan SVG** pokok kumulatif
  vs total yang **menggambar ulang** saat slider return/
  tahun/iuran digeser; slider + input angka tersinkron dua
  arah; chip frekuensi majemuk (tahunan/bulanan/harian)
  ≥44px; timing iuran **awal (annuity-due) / akhir (ordinary)
  sebagai pilihan berlabel**; **nominal dan EAR tampil
  berdampingan**; pokok vs bunga selalu terpisah terlihat;
  tabel per tahun yang dapat dibuka; **perbandingan skenario
  A/B dibangun** (delta 10-15): dua kolom asumsi berbagi satu
  grafik dua garis berlabel asumsi masing-masing, bertumpuk
  vertikal di mobile dengan penanda warna konsisten; judul
  hasil selalu "proyeksi pada asumsi X% per tahun"; return
  riil Fisher dengan inflasi = input asumsi berlabel; **tanpa
  dataset pasar, tanpa nama produk, pajak hasil di luar
  cakupan dan dinyatakan**)

Gerbang sprint: tes Node (money: `formatIDR(1234567.89)` =
pola "Rp 1.234.568" F16; #138: biaya 80 rb/harga 100 rb →
**margin 20% DAN markup 25%**; target margin 25% dari biaya
80 rb → harga **Rp106.667**; diskon 20%+10% → efektif **28%**
dengan langkah kompon; contribution margin ≤ 0 → "BEP tidak
ada"; #136: EAR nominal 12% bulanan = **12,6825%**; FV pokok
10 jt @8%/20 th = **Rp46.609.571**; FV iuran 1 jt/bln
annuity-due @8%/20 th = **Rp592.947.218** dengan pokok
Rp240.000.000 terpisah; ordinary ≠ due dan keduanya berlabel;
Fisher pada fixture); build hijau (165 tool, sitemap 178 loc,
179 halaman); smoke CDP 2 alat jalur UI asli — geser
biaya/harga menggerakkan kedua meter + zona rugi; chip diskon
bertambah mengubah total efektif berlangkah; grafik BEP
bergerak; slider #136 menggambar ulang grafik, saklar A/B
menampilkan dua garis berlabel; mobile 390px terisi: 0
meluber + area sentuh diperiksa (termasuk chip ≥44px);
screenshot terisi desktop + 390px diperiksa mata; regresi
penuh.

## Sprint FIN-2 — Jadwal & Rezim: #137 Loan/KPR/Cicilan Amortization Calculator
Tujuan: tool dengan jebakan konsumen utama kategori ini —
kedua rezim bunga dibedakan, dibandingkan, dan jadwalnya
menutup persis. Dependensi: FIN-1 (finance-pipeline money +
komponen finance).

Alat:
- Inti jadwal di `finance-pipeline/amortization.ts`:
  iterasi baris **integer rupiah** yang sama untuk anuitas
  dan flat (bunga baris = `roundIDR(saldo × i)`; pokok =
  cicilan − bunga; cicilan terakhir = saldo + bunga terakhir
  → saldo akhir **persis 0** secara konstruksi); solver
  ekuivalen efektif tarif flat via **bisection** atas cicilan
  (keluaran: laju anuitas nominal + EAR); pembayaran ekstra
  per bulan dan/atau satu kali pada bulan ke-k sebagai
  transformasi jadwal (bulan lunas baru + total bunga
  dihemat); tarif bertahap (fixed lalu floating) sebagai
  parameter skenario berlabel asumsi.
- #137 Loan / KPR / Cicilan Amortization Calculator
  (`loan-amortization-calculator`) (JS murni via
  finance-pipeline; **grafik saldo menurun + komposisi
  cicilan stacked** (pokok vs bunga) yang hidup; mode
  flat/anuitas sebagai **segmented control ≥48px** dengan
  **panel penjelas perbedaan yang selalu terlihat** (bukan
  tooltip); **mode perbandingan adalah fitur utama**: setiap
  tarif flat menampilkan ekuivalen efektifnya berdampingan
  dengan tarif anuitas yang setara; slider pembayaran ekstra
  menggeser kurva real-time dengan delta terbaca ("lunas X
  bulan lebih cepat, hemat RpY"); mode KPR: harga properti +
  DP → pokok; tenor bulan/tahun; biaya provisi/admin/
  asuransi hanya input opsional berlabel **input pengguna**
  yang ditambahkan ke total biaya kredit; tabel jadwal
  **diringkas per tahun** (buka untuk bulanan) agar 240 baris
  tidak membanjiri layar; **tanpa nama bank, tanpa dataset
  tarif**; mobile: grafik + delta di atas kontrol, tabel
  tahunan terperluas per tahun, semua stepper/slider punya
  input angka setara ≥44px)

Gerbang sprint: tes Node (contoh acuan F5 persis: anuitas 8%
→ cicilan **Rp4.182.200**, total bunga **Rp503.728.083**;
flat 8% → **Rp5.416.667** / **Rp800.000.000**; jadwal integer:
saldo akhir **persis 0** dan Σ pokok baris = pokok pinjaman
pada 240 bulan; ekuivalen flat 8% dari bisection dalam
toleransi dinyatakan dari **±11,74% nominal / EAR ±12,40%**;
pembayaran ekstra mempercepat lunas dan mengurangi total
bunga; tarif bertahap terhitung sebagai skenario berlabel);
build hijau (166 tool, sitemap 179 loc, 180 halaman); smoke
CDP #137 jalur UI asli — ganti segmented mengubah rezim +
ekuivalen tampil; slider ekstra menggeser kurva dan delta
terbaca; buka ringkasan tahun menampilkan jadwal bulanan;
mobile 390px terisi 0 meluber + segmented ≥48px diperiksa;
screenshot terisi desktop + 390px diperiksa mata; regresi
penuh.

## Sprint FIN-3 — Tarif Manusia: #139 Freelance Hourly Rate & Project Pricing Calculator
Tujuan: tarif dari target & waktu pengguna — dua arah —
dengan disiplin pajak paling ketat di kategori ini.
Dependensi: FIN-1 (money + komponen finance).

Alat:
- Kerangka di `finance-pipeline/freelance.ts`: tarif/jam =
  (target tahunan + biaya operasional + cadangan pajak % +
  cadangan non-billable) / jam billable, jam billable = hari
  kerja × jam/hari × utilisasi; tarif harian; tarif proyek =
  tarif × Σ jam fase × (1 + buffer %); mode balik tarif →
  pendapatan tahunan tersirat. **Nol konstanta pajak** di
  seluruh graf modul (delta 10-11).
- #139 Freelance Hourly Rate & Project Pricing Calculator
  (`freelance-rate-calculator`) (JS murni via finance-pipeline;
  **alur stepper satu kolom**: target pendapatan (slider +
  input) → hari/jam & utilisasi (slider utilisasi dengan
  **visual kalender tahun yang terisi proporsional**; nilai
  awal utilisasi 60% berlabel "asumsi awal — bukan standar",
  delta 10-11) → biaya + cadangan (cadangan pajak = input %
  pengguna) → tarif muncul besar; **mode balik dalam tab yang
  sama** (tarif pasar → pendapatan tersirat); rincian proyek:
  daftar fase (nama + jam) dijumlahkan × tarif dengan slider
  buffer; teks pendamping pajak hanya **nama rezim + rujukan**
  (PPh final UMKM PP 55/2022 jo. PP 20/2026 untuk usaha yang
  memenuhi syarat subjeknya; NPPN disebut ada — **tanpa tabel
  persentase**, U3) + penafian "**Bukan nasihat pajak —
  verifikasi ke DJP/konsultan pajak**" wajib tampil; **tidak
  ada penyimpanan apa pun** (delta 10-20); mobile: stepper
  vertikal ramah ibu jari, **kartu hasil tarif sticky**, semua
  slider berpasangan input angka ≥44px)

Gerbang sprint: tes Node (fixture kerangka: target + biaya +
cadangan dibagi jam billable menghasilkan tarif harapannya;
mode balik konsisten dua arah — tarif → pendapatan tersirat →
kembali ke tarif awal dalam toleransi pembulatan tampilan;
tarif proyek = tarif × jam × (1 + buffer); **grep konstanta
pajak (`0.5` sebagai tarif, "NPPN" disertai angka persen,
nama rezim disertai angka yang diklaim berlaku) di graf
modul #139 = 0**); build hijau (167 tool, sitemap 180 loc,
181 halaman); smoke CDP #139 jalur UI asli — stepper
end-to-end menghasilkan tarif; slider utilisasi mengisi
visual kalender proporsional; mode balik menampilkan
pendapatan tersirat; audit teks UI: penafian tampil, label
asumsi utilisasi tampil, angka pajak tertanam = 0; mobile
390px terisi 0 meluber + kartu sticky diperiksa; screenshot
terisi desktop + 390px diperiksa mata; regresi penuh.

## Sprint FIN-4 — Dokumen: #135 Invoice & Receipt PDF Generator
Tujuan: tool dokumen kategori ini — kanvas invoice hidup ke
PDF vektor lewat jalur cetak, dengan substansi Indonesia
(PPN dua lapis + terbilang) yang benar. Dependensi: FIN-1
(money + komponen finance).

Alat:
- `finance-pipeline/terbilang.ts`: fungsi rekursif skala
  **tulisan tangan** (ribu/juta/miliar/triliun) — paket npm
  `terbilang` BAN (delta 10-07). Irregulars terkunci fixture:
  11 "sebelas", 100 "seratus", 1.000 "**seribu**", 115
  "seratus lima belas", 1.000.000 "satu juta" (gaya formal
  yang dipilih spek — dinyatakan). Rentang dukungan
  dinyatakan (< 10¹⁵); di luar rentang **ditolak berpesan**.
- `finance-pipeline/invoice.ts`: model dokumen + 
  `computeInvoiceTotals(model)` (sumber kebenaran tunggal:
  baris `roundIDR`, subtotal, diskon global, DPP, PPN dari
  `taxRatePct` + `taxLabel` model, total, `terbilang(total)`)
  + `buildInvoiceDocument(model)` (dokumen HTML lengkap +
  `INVOICE_PRINT_CSS`, semua string pengguna **di-escape** —
  delta 10-08).
- #135 Invoice & Receipt PDF Generator
  (`invoice-receipt-generator`) (JS, jalur cetak delta 10-08
  — **BUKAN pdf-lib**; **kanvas invoice hidup**: pratinjau A4
  fit-to-width me-render ulang **per ketukan** dari fungsi
  totals yang sama dengan dokumen cetak; baris item dapat
  **diurut ulang seret** (pegangan ≥44px, Pointer Events)
  **dan** tombol ↑/↓ sebagai alternatif non-drag yang
  berfungsi; bidang dokumen lengkap konsep §2 #135
  (penjual + NPWP opsional, pembeli, nomor dengan pola
  template yang dapat diedit **tanpa klaim standar resmi**,
  tanggal & jatuh tempo, item, subtotal, diskon, DPP, PPN,
  total, terbilang, catatan, info pembayaran); **preset PPN
  chip ≥44px berlabel sumber** persis delta 10-09 + tarif
  bebas; pernyataan **bukan-faktur-pajak** tampil di halaman
  dan dokumen; **mode kwitansi** = saklar dokumen yang
  terlihat (stempel LUNAS/PAID / BELUM LUNAS, tanggal + metode
  pembayaran, frasa kwitansi); **tanpa penyimpanan default**
  — saklar opt-in template menyimpan hanya identitas penjual
  + tarif/label + pola nomor ke `free.invoice-template.v1`;
  logo object URL lokal; instruksi dialog cetak generik
  (U6); mobile: pratinjau fit-to-width, editor bidang
  bottom-sheet, item sebagai kartu bertumpuk dengan tombol
  urut, **total sticky di zona ibu jari**, tombol Cetak/PDF
  primer **≥52px**)

Gerbang sprint: tes Node (PPN: harga Rp1.000.000 preset
non-mewah → PPN **Rp110.000**; mewah → **Rp120.000**; 0% →
0; terbilang: 11/100/1.000/115/1.000.000 persis fixture +
nilai miliaran terucap penuh + di luar rentang ditolak
berpesan; totals fixture multi-item dengan diskon per item +
diskon global; `buildInvoiceDocument` memuat pernyataan
bukan-faktur-pajak + label preset terpilih + string pengguna
berbahaya ter-escape; **tanpa opt-in, lapisan penyimpanan
tidak menulis apa pun** — tes logika; grep paket `terbilang`
di `package.json` = 0); build hijau (168 tool, sitemap 181
loc, 182 halaman); smoke CDP #135 jalur UI asli — ketik pada
bidang mana pun me-render ulang kanvas + total; urut ulang
item via tombol ↑/↓ dan via drag keduanya mengubah urutan
dokumen; saklar kwitansi menampilkan stempel; klik Cetak
membuka jalur iframe (dialog cetak terpicu); mobile 390px
terisi 0 meluber + total sticky & tombol cetak ≥52px
diperiksa; screenshot terisi desktop + 390px diperiksa mata;
regresi penuh.

## Sprint FIN-5 — Barcode: #140 Barcode Generator (EAN-13, Code 128, UPC, ITF)
Tujuan: barcode 1D yang valid format dan dapat dipindai —
check digit benar, quiet zone ada — dari engine yang menang
probe. Dependensi: FIN-1 (komponen finance).

Kewajiban di dalam sprint:
- Tambah dependensi **`jsbarcode` 3.12.3 PIN EKSAK** ke
  `package.json` (tanpa `^`/`~` — delta 10-06) dan kunci di
  lockfile; impor **lazy per halaman tool** (dynamic import /
  jalur chunk tool), tidak masuk beranda/katalog.

Alat:
- `finance-pipeline/barcode.ts`: helper murni difixture —
  check digit GS1 (bobot 3/1 **diangkur dari kanan**, digit
  tepat di kiri check ×3, pelengkap kelipatan 10), validasi
  EAN-13/UPC-A (12→hitung, 13→validasi), paritas panjang ITF,
  check digit ITF-14. Rendering pola modul **selalu
  JsBarcode** — helper bukan encoder kedua (delta 10-07).
- #140 Barcode Generator (`barcode-generator`) (JS +
  JsBarcode lazy; **pratinjau hidup per ketukan digit** dengan
  status validitas real-time; **check digit yang dihitung
  tampil terpisah**: digit terakhir berwarna aksen + label
  "check digit (dihitung)"; pemilih simbologi **segmented
  ≥48px**: EAN-13, UPC-A, Code 128, ITF (polos: default tanpa
  check digit + opsi check digit berlabel), **ITF-14
  terpisah** (check digit GS1 wajib — delta 10-12); **mode
  validasi**: tempel nomor lengkap → tool memeriksa dan
  **menunjuk digit yang salah** bila check digit tidak cocok;
  slider lebar bar/tinggi (tidak boleh memakan quiet zone);
  **quiet zone mengikuti default JsBarcode + margin aman,
  bagian dari SVG, dilabeli kebijakan tool** (delta 10-12),
  tidak dapat dimatikan; output utama **SVG** (unduh .svg) +
  .png via canvas pada resolusi pilihan pengguna (dinyatakan
  kebijakan tool); human-readable mengikuti default JsBarcode,
  font monospace sistem dinyatakan pengganti OCR-B;
  **peringatan guna tampil**: barcode valid-format ≠ GTIN
  terdaftar GS1; **QR tidak ditambahkan** (rumahnya #97 —
  konsep §4.F); mobile: pratinjau fit-to-width tanpa memotong
  quiet zone, tombol unduh **≥52px** di zona ibu jari)

Gerbang sprint: tes Node (**seluruh vektor konsep §2 #140**:
EAN-13 `400638133393` → check **1**; input 13 digit
`...932` **ditolak tidak valid**; GS1 `931234567890` → check
**7**; UPC-A `03600029145` → check **2**; Code 128
`12345678` menghasilkan modul **lebih sedikit** dari
`Hello123` (set C aktif — 79 vs 123 pada vektor riset);
ITF `12345` ditolak (ganjil), `123456` valid; ITF-14
`1001234500001` → `...7`; SVG unduhan **memuat quiet zone**
(margin ada pada artefak); `package.json` memuat
`jsbarcode` tepat `3.12.3`); build hijau (169 tool, sitemap
182 loc, 183 halaman); smoke CDP #140 jalur UI asli — ketik
digit mengubah pratinjau + digit check beraksen hidup;
tempel 13 digit salah check → digit salah ditunjuk; ganti
simbologi segmented bekerja; unduh SVG terpicu; mobile 390px
terisi 0 meluber + segmented ≥48px & unduh ≥52px diperiksa;
screenshot terisi desktop + 390px diperiksa mata; regresi
penuh.

## Sprint FIN-6 — Timer: #141 Pomodoro Timer & Local Session Log
Tujuan: timer yang tetap benar di tab latar + log sesi lokal,
di atas sistem notifikasi situs yang digeneralisasi tanpa
mengubah perilaku bg-jobs. Dependensi: FIN-1 (komponen
finance).

Kewajiban pembuka (memblokir tool):
- **Ekstraksi notifikasi (delta 10-13):** buat
  `src/lib/notify.ts` dengan `notifyCompletion({ title, body,
  tag, path })` memuat gerbang `maybeNotifyDone` apa adanya
  (opt-in `free.notif` 'on' + `Notification` granted + SW
  ready, try/catch menelan kegagalan, ikon
  `/icons/icon-192.png`); refactor `maybeNotifyDone` di
  `src/lib/jobs/store.ts` menjadi adaptor tipis (supresi
  halaman-tool + body dari jumlah output + `tag: job.id`
  tetap di store) yang mendelegasikan pengiriman.
  **Perilaku bg-jobs tidak boleh berubah** — dibuktikan
  regresi penuh + smoke bg-jobs di sprint ini.

Alat:
- #141 Pomodoro Timer & Local Session Log (`pomodoro-timer`)
  (JS murni; **timer berbasis timestamp (mengikat)**:
  `endsAt = Date.now() + durasi`, sisa = `endsAt − Date.now()`
  per tick ±250ms/rAF — tick hanya menggambar, **tidak pernah
  menghitung**; selesai di tab latar terdeteksi via
  perbandingan timestamp saat tick/`visibilitychange`;
  **cincin progres raksasa yang dapat diketuk** (tap =
  jeda/lanjut), angka sisa besar, mode fokus/istirahat
  berganti warna kategori; tombol mulai/jeda primer **≥56px**
  zona ibu jari; preset siklus klasik 25/5 + istirahat
  panjang 15–30 setelah 4 fokus **semua angkanya dapat
  diubah**, dilabeli **konvensi** (teknik Cirillo), bukan
  standar; notifikasi selesai via `notifyCompletion`
  (delta 10-13) — syarat identik bg-jobs, izin hanya dari
  klik eksplisit pada kontrol notifikasi tool; bunyi
  WebAudio oscillator singkat yang dapat dimatikan; getar
  opsional `navigator.vibrate` berlabel izin perangkat;
  **log** `free.pomodoro-log.v1`: entri per sesi (tanggal,
  durasi terencana vs aktual, label tugas opsional,
  selesai/terinterupsi), garis waktu hari ini di bawah timer,
  ringkasan hari/minggu dari log lokal, ekspor .json/.md,
  hapus satu klik, indikator pemakaian; **cakupan dinyatakan**:
  timer hidup selama halaman terbuka (tab boleh latar), tidak
  ada akun/sinkronisasi/persistensi lintas halaman (delta
  10-13); mobile: preset chip ≥44px)

Gerbang sprint: tes Node (sisa waktu dari timestamp: jam
simulasi dimajukan tanpa tick → sisa tetap benar; log
menulis/membaca `free.pomodoro-log.v1` round-trip;
`notifyCompletion` hanya mencoba kirim bila opt-in +
granted — uji lapisan syarat dengan stub; preset siklus
semua angka dapat diubah; **grep pola decrement-dari-tick
di mesin timer = 0**); build hijau (170 tool, sitemap 183
loc, 184 halaman); smoke CDP #141 jalur UI asli — ketuk
cincin menjeda/melanjutkan; sesi pendek selesai → log
bertambah + garis waktu tampil; kontrol notifikasi meminta
izin hanya dari klik eksplisit; **smoke bg-jobs: tool
image/PDF menyelesaikan job, JobDock tampil normal dan
jalur notifikasi job utuh**; mobile 390px terisi 0 meluber +
tombol primer ≥56px diperiksa; screenshot terisi desktop +
390px diperiksa mata; regresi penuh.

## Sprint FIN-7 — Tangkap Cepat: #142 Local Scratchpad / Markdown Notes
Tujuan: notes-app tangkap-cepat yang membuktikan hak
eksistensinya terhadap markdown-editor — atau berhenti.
Dependensi: FIN-1 (komponen finance).

Alat:
- #142 Local Scratchpad / Markdown Notes (`scratchpad-notes`)
  (JS via `dev-pipeline/markdown-client.ts` — marked +
  DOMPurify jalur Kategori 3, **bukan** salinan sendiri;
  **instant-open**: buka → kursor sudah di area tulis catatan
  terakhir/baru, **0 klik ke mengetik**; **multi-note**:
  daftar catatan (judul otomatis dari baris pertama,
  pencarian judul/isi selalu terlihat, pin, arsip), satu
  objek `free.scratchpad.v1` {id, judul-turunan, isi, dibuat,
  diubah, pin}; **autosave** debounce ±300ms + indikator
  "tersimpan HH:MM:SS" yang hanya berubah setelah tulis
  berhasil; `QuotaExceededError` ditangkap sebagai pesan
  (bukan crash) + indikator pemakaian storage (kuota ±5 MB
  **berlabel asumsi**, U8); pratinjau Markdown **toggle
  sekunder** (tersembunyi default) dan **selalu** lewat
  DOMPurify; ekspor per catatan **.md** + impor .md; **TIDAK
  ada** toolbar format, ekspor HTML, tab Raw HTML, tombol
  Simpan (milik markdown-editor — konsep §4.C); hitungan kata
  kecil di footer editor; privasi dinyatakan (catatan tidak
  meninggalkan perangkat, hapus = hapus saat itu juga);
  mobile: daftar sebagai **sheet geser**, tombol catatan baru
  **≥48px**, area tulis memenuhi layar dengan footer status
  simpan selalu terlihat, kontrol daftar (pin/arsip/hapus)
  ≥44px)
- **GERBANG QUICK-CAPTURE (delta 10-14) — gerbang sprint ini
  sendiri:** lima kriteria terukur diuji lewat jalur UI asli:
  (1) 0 klik ke mengetik (halaman termuat → fokus aktif →
  keyboard tanpa klik masuk sebagai isi); (2) multi-note
  nyata (≥3 catatan, berpindah mempertahankan isi, lahir
  tanpa dialog nama); (3) autosave terbukti (ketik → tertulis
  ≤±1 detik → reload penuh → isi persis; indikator hanya
  berubah pasca-tulis); (4) tanpa upacara dokumen (audit DOM:
  tombol Simpan = 0, dialog nama = 0); (5) pratinjau sekunder
  (audit DOM: toolbar format = 0, ekspor HTML = 0, Raw HTML
  = 0; pratinjau tersembunyi default). **Gagal satu kriteria
  yang tak dapat diperbaiki tanpa menjadi editor → sprint
  BERHENTI dan melaporkan ke pemilik**; #142 tidak dikirim,
  kategori ditutup FIN-8 dengan 7 tool (delta 10-14).

Gerbang sprint: tes Node (autosave menulis
`free.scratchpad.v1` dan indikator hanya berubah setelah
tulis berhasil — uji lapisan penyimpanan; `QuotaExceededError`
tertangkap sebagai pesan; payload XSS pada catatan menjadi
inert setelah `renderMarkdown`; multi-note + judul dari
baris pertama + pencarian bekerja; ekspor/impor .md
round-trip); build hijau (171 tool, sitemap 184 loc, 185
halaman); smoke CDP #142 = **lima kriteria gerbang delta
10-14** lewat jalur UI asli + mobile 390px terisi 0 meluber
+ tombol catatan baru ≥48px diperiksa; screenshot terisi
desktop + 390px diperiksa mata; regresi penuh.

## Sprint FIN-8 — Integrasi Akhir Kategori 10
Tujuan: kategori selesai sebagai satu kesatuan — dan roadmap
171 tool / 12 kategori tuntas. Dependensi: FIN-1..FIN-7.

- Indeks search memuat 8 tool; **cakupan keywords/tags
  diverifikasi eksplisit dengan kueri representatif per tool**
  (pelajaran DSG-7: indeks pernah kehilangan keyword 24 tool
  karena generator membaca field yang salah — periksa field
  yang benar-benar dipakai registry); halaman kategori
  `keuangan-bisnis-produktivitas` tepat 8 tool; llms.txt
  memuat heading kategori + 8 tool; sitemap 184 loc dengan
  lastmod per halaman dari commit file pendefinisi; glyph
  8/8 slug tersedia; audit gradien final diulang programatik
  (9 pasangan baru tetap unik).
- Master plan: seksi Kategori 10 ditandai selesai (8 tool,
  engine JS semua baris termasuk #140); status tool →
  selesai; catatan penutup roadmap 171/12.
- Ukuran graf produksi final per tool dirangkum sebagai
  adendum di docs/plans/10-finance-business-productivity.md;
  audit klaim: tidak ada butir UNVERIFIED U1/U3–U8 yang
  terpromosi menjadi fakta di UI/deskripsi/commit (U2
  tertutup F18; U1 terjawab sebagai keputusan produk berlabel
  delta 10-11; U3 terjawab ketiadaan tabel NPPN; U4 terjawab
  label kebijakan quiet zone; U6 terjawab instruksi generik;
  U7 terjawab ketiadaan dataset; U8 terbawa sebagai label
  asumsi kuota + penanganan error); grep final: paket
  `terbilang` tidak terpasang, konstanta pajak #139 = 0,
  pola decrement timer = 0.
- Regresi penuh semua suite Node + build final hijau (171
  tool, sitemap 184 loc, 185 halaman); beranda & katalog
  0-Wasm dan 0 chunk kategori ini.
- Smoke final CDP 8/8 lewat jalur UI asli (0 console error,
  0 request eksternal, 0 pelanggaran CSP) + sensus responsive
  penuh (360/390/768, termasuk keadaan terisi sampel per
  keluarga tool) = 0 meluber; pemeriksaan manual ulang
  kontrak sentuh delta 10-16b pada sampel tiap keluarga
  (kartu harga & grafik FIN-1, jadwal FIN-2, stepper FIN-3,
  kanvas invoice FIN-4, barcode FIN-5, cincin timer FIN-6,
  scratchpad FIN-7) — **termasuk chip ≥44px di semua sampel**
  dan primer dokumen/timer pada ukuran rincinya.

Gerbang kategori: semua gerbang sprint hijau; tidak ada
klaim UNVERIFIED (U1, U3–U8) yang terpromosi menjadi fakta di
UI/deskripsi/commit — U2 tertutup oleh verifikasi penulis
spec (F18), sisanya terjawab oleh keputusan delta yang
tercatat atau terbawa sebagai label jujur; gerbang #142
(delta 10-14) lulus — atau kegagalannya tercatat dan
keputusannya berada di tangan pemilik dengan angka akhir
170 tool / 183 loc / 184 halaman.
