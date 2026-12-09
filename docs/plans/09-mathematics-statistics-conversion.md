# Rencana Kategori 9 — Matematika, Statistik & Konversi (Tool #125–#134)

Sumber konsep: `docs/concepts/kategori-9/spec.md` (spesifikasi
produksi Kategori 9, **ditulis oleh Muse** 2026-12-09 — bukan
hasil filing unggahan pemilik; commit `4a24540`). Dokumen itu
adalah Single Source of Truth untuk grammar #125, keputusan
definisi #129, dataset #131/#132, 20 jebakan anti-halusinasi,
arsitektur 10/10 JS tanpa modul Wasm baru, modul bersama, dan
resolusi overlap. File ini hanya mencatat DELTA adaptasi ke
sistem free-toolkits — dan keputusan adopsi atas §7 konsep
(yang diminta pemilik dengan perintah "kerjakan", 2026-12-09,
mengikuti preseden Kategori 4, 5, 6, 7, dan 8).

## Status verifikasi (2026-12-09 — dilakukan penulis konsep)

Seperti Kategori 4–8, konsep Kategori 9 **sudah lahir
terverifikasi**: setiap klaim versi, lisensi, dan keamanan
dibuktikan penulis konsep terhadap sumber primer (`npm view`,
catatan NVD/GHSA, CERT/CC VU#263614, dokumentasi resmi
R/NIST/IEEE) — plus **lima probe build TinyGo→Wasm yang
dieksekusi nyata** dan bundle JS pembanding yang dibundel
lokal dengan esbuild lalu diukur mentah + Brotli, dan **dua
implementasi referensi JS yang dijalankan dan diverifikasi di
Node**. Penulis spec kemudian **mengecek ulang secara
independen**: catatan CVE expr-eval (NVD/GHSA/CERT), versi +
lisensi mathjs/decimal.js/expr-eval via `npm view`, dan
ukuran mentah + Brotli kelima artefak probe + keenam bundle
JS dari berkasnya — **semua cocok byte-for-byte dengan
laporan riset**. Perencanaan ini TIDAK mengulang verifikasi
itu; tugasnya adalah mencatat hasilnya sebagai keputusan dan
meneruskan item yang masih UNVERIFIED ke sprint yang tepat.
Toolchain terpasang: **Go 1.27.4**, **TinyGo 0.45.0**
(keduanya tidak dipakai kategori ini, delta 09-05).

### Dependensi: TIDAK ADA paket eksternal baru di v1

Kategori ini berjalan **seluruhnya di atas primitif platform
JS** (BigInt, `DataView`, `Math`, WebCrypto) dan kode tulisan
tangan yang kelayakannya sudah dibuktikan implementasi
referensi riset. **Tidak ada baris baru di `package.json`**
untuk Kategori 9 v1 — tidak ada pin versi yang perlu
diverifikasi ulang per sprint (berbeda dari Kategori 8 yang
memin Bowser/YAML).

**Terverifikasi tapi TIDAK dipakai** (jangan diimpor tanpa
alasan):

| Pustaka / jalur | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| `expr-eval` | 2.0.2 (MIT; registry diubah 2022-06-17) | **BAN KERAS — keamanan.** CVE-2025-12735 + CVE-2025-13204 (keduanya CVSS 9.8, eksekusi kode; CERT/CC VU#263614; Snyk: tidak ada versi perbaikan di paket asli). Dilarang dipasang; grep di graf dependensi wajib 0 di semua sprint (delta 09-07) |
| `expr-eval-fork` | tidak diverifikasi (U3) | Ban yang sama sampai ada verifikasi tersendiri — bukan kandidat v1 |
| `mathjs` | 15.3.0 (Apache-2.0; 665.380 B / 158.829 B Brotli penuh; subset 329.846 B / 80.522 B) | **Ditolak** (keputusan §7.3 konsep, delta 09-07): ±150× parser tulisan tangan terverifikasi + permukaan risiko terdokumentasi (F6/F7 konsep). Menghidupkan kembali = prasyarat U2 + U10, bukan utang v1 |
| `decimal.js` | 10.6.0 (MIT; 32.353 B / 11.353 B Brotli) | **Ditunda ke arahan pemilik** (keputusan §7.1 konsep, delta 09-08): mode desimal #125 BUKAN v1; v1 float64 berlabel jujur. Perencanaan ini TIDAK merencanakan integrasi decimal.js |
| TinyGo untuk #125–#129 | probe 0.45.0 | Gugur oleh angka probe (delta 09-05) |

### Bukti ukuran probe (konsep §3.A — bukti keputusan arsitektur)

Probe build nyata dalam riset (9 Des 2026, TinyGo 0.45.0,
Go 1.27.4, resep gerbang repo — **bukan** `--all-features`;
artefak di `probes/out/` pada direktori riset, dihitung ulang
penulis spec dan cocok):

| Tool | Probe TinyGo (opt / Brotli) | Jalur JS yang dipilih (terukur) |
| :--- | ---: | :--- |
| #125 Parser ekspresi | 194.915 B / 65.272 B | Parser tulisan tangan referensi: **1.256 B / 535 B Brotli** (±122× lebih kecil) |
| #126 Konverter basis | 242.736 B / 60.332 B | BigInt natif + `toString(radix)` 2–36 eksak (F12 konsep) |
| #127 IEEE 754 | 250.183 B / 64.373 B | `DataView` murni — bit float64 JS *adalah* objeknya |
| #128 Matriks | 375.787 B / 105.652 B (probe termahal) | JS float64 + pecahan BigInt tulisan tangan (inti determinan dalam bundle referensi 1.508 B) |
| #129 Statistik | 200.400 B / 66.358 B | JS murni (referensi statistik+determinan+basis: 1.508 B / 776 B Brotli) |

Probe adalah **bukti biaya platform**, bukan implementasi
produksi dan bukan benchmark kecepatan — tidak ada klaim
latency yang boleh dikutip dari angka-angka ini.

### TIDAK TERVERIFIKASI (dari konsep §6.B — jangan dikutip sebagai fakta)

- **U1** Ukuran chunk final Astro per tool — angka konsep
  adalah harness/probe. **Kewajiban semua sprint:** ukur graf
  produksi dari `dist/` dan catat (delta 09-06); angka final
  dirangkum di MAT-7.
- **U2** Status advisory mathjs 15.3.0 hari ini — audit tidak
  dilakukan riset. Hanya relevan bila mathjs dihidupkan
  kembali (ditolak, delta 09-07): audit advisory adalah
  prasyaratnya, bukan utang v1.
- **U3** Perilaku `expr-eval-fork` terkini — ban yang sama
  dengan expr-eval berlaku (delta 09-07).
- **U4** Nomor SKB persis + daftar tanggal libur untuk
  dataset #132 — nomor di F18 konsep berasal dari rangkuman
  sekunder. **Kewajiban pembuka MAT-5** (delta 09-10):
  verifikasi ke **PDF SKB resmi** sebelum dataset dibekukan;
  jalur gagalnya sudah diputuskan (§7.4 konsep): v1 terbit
  **tanpa dataset bawaan**.
- **U5** Aturan yurisdiksi ulang tahun 29 Februari — tidak
  ada statuta yang dibaca riset. **Terpecahkan sebagai
  keputusan produk berlabel** (delta 09-10): aturan tool =
  1 Maret pada tahun non-kabisat, dinyatakan di UI; bukan
  klaim hukum.
- **U6** Cakupan akhir #131 ("±14 besaran / ±130 satuan"
  adalah rekomendasi kelayakan riset, bukan standar).
  **Diputuskan di perencanaan ini** (delta 09-11): 14 jenis
  besaran final didaftarkan; yang mengikat adalah batas +
  syarat sumber per barisnya.
- **U7** Dukungan fungsi transendental decimal.js untuk mode
  desimal #125 — **hanya relevan bila pemilik mengarahkan
  mode desimal** (delta 09-08). Bukan v1; tidak ada fixture
  desimal yang direncanakan di kategori ini.
- **U8** Kebijakan ukuran akhir #128 (8×8 umum / 5×5 eksak)
  adalah rekomendasi produk, bukan hasil uji beban.
  **Kewajiban MAT-3** (delta 09-12): uji grid maksimum di
  perangkat kelas bawah sebelum angka dikunci; penurunan
  angka dicatat, bukan dipertahankan demi spek.
- **U9** Preferensi pengguna soal varian skewness/kurtosis —
  tidak diukur. **Keputusan spek yang diadopsi** (delta
  09-09): keduanya ditampilkan berlabel agar dapat diperiksa.
- **U10** Klaim ekuivalensi hasil mathjs subset — bukan
  jalur v1; prasyarat bila mathjs dihidupkan kembali
  (delta 09-07), bukan utang v1.

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Konsep sudah memakai nama
   free-toolkits (ditulis oleh Muse untuk repo ini). UI Bahasa
   Indonesia. File konsep dicatat di commit `4a24540`.
2. **Tanpa React.** Semua UI `.astro` + TypeScript vanilla,
   mengikuti pola Kategori 3/4/5/6/7/8. Komponen bersama
   kategori ini tinggal di **`src/components/math/`** (konsep
   §3.B). Delta yang sama dengan Kategori 2 (delta 2), 3
   (delta 2), 12 (delta 2), 4 (delta 04-02), 5 (delta 05-02),
   6 (delta 06-02), 7 (delta 07-02), 8 (delta 08-02).
3. **Kategori baru "Matematika, Statistik & Konversi".** Slug
   dihitung `categorySlug()` di `src/lib/categories.ts` dari
   nama tampil tersebut → **`matematika-statistik-konversi`**
   (diverifikasi penulis konsep dengan menjalankan logika
   fungsi yang sama). Gradien kategori baru ditambahkan ke
   `CATEGORY_GRADIENTS` untuk nama registri tersebut:
   **`#4f46e5 → #d946ef`** (indigo-600 → fuchsia-500) —
   terverifikasi programatik (9 Des 2026) **berbeda dari
   seluruh 174 entri pasangan** (164 unik) yang sudah tercatat
   di `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` + brand
   (delta 09-22). Catatan: pasangan kunci konsep lama
   "Matematika" (`#6366f1 → #7c3aed`) yang sudah ada di peta
   **tidak** dipakai untuk nama registri baru ini — pasangan
   itu sudah berduplikat dengan tool `exif-viewer`, dan
   memakainya akan memperburuk grup duplikat yang sudah ada
   (preseden delta 07-03/08-03). Entri `CATEGORY_INTROS` baru
   (2 paragraf, Bahasa Indonesia) — draf yang diadopsi:
   (1) "Sepuluh tool gratis untuk matematika, statistik, dan
   konversi yang berjalan langsung di browser: kalkulator
   ekspresi ilmiah dengan parser tulisan tangan yang aman —
   tanpa eval; konverter basis bilangan 2–36 yang eksak
   dengan BigInt sampai ratusan digit; visualizer floating-
   point IEEE 754 yang membiarkanmu menyentuh bit sign,
   exponent, dan fraction; kalkulator matriks dengan mode
   pecahan eksak; statistik deskriptif dengan metode kuartil
   yang selalu dilabeli; kalkulator persen, perubahan, dan
   rasio yang membedakan poin persentase dari persen;
   konverter satuan bersumber NIST SP 811; kalkulator selisih
   tanggal, hari kerja, dan usia dengan dataset libur
   berprovenance; konverter angka Romawi dengan validasi
   beralasan; serta generator angka acak, dadu, koin, dan
   roda berbobot yang keadilannya dapat diaudit."
   (2) "Semua tool di kategori ini dihitung sepenuhnya lokal
   di perangkatmu dengan JavaScript — tanpa modul WebAssembly
   baru, tanpa unggahan, dan tanpa akun: ekspresi, dataset
   angka, dan daftar tanggalmu tidak pernah meninggalkan
   browser."
   **10 pasang `TOOL_GRADIENTS` baru** (delta 09-22) —
   semuanya terverifikasi programatik berbeda satu sama lain
   dan dari semua pasangan lama. Duplikat lama yang sudah
   diketahui (8 grup pada audit final Kategori 8 — lihat
   delta 09-22) **di luar scope kategori ini — jangan
   disentuh, jangan ditambah**.
4. **Roadmap tetap 171 tools / 12 kategori.** Kategori 9
   mengisi #125–#134 yang selama ini berstatus "plan" di
   master plan; tidak ada kategori baru dihitung. Baris
   #125–#134 di `docs/plans/MASTER-171-TOOLS.md` diperbarui
   pada **MAT-1**: kolom engine lima baris (delta 09-05) +
   catatan konsep di header seksi. Status semua tool tetap
   "plan" pada tahap perencanaan ini.
5. **Perubahan kolom engine master plan: tepat LIMA tebakan
   dibantah — #125, #126, #127, #128, #129 TinyGo → JS;
   5 tebakan JS dikonfirmasi.** Bukti penentu adalah probe
   konsep §3.A (tabel di atas): logika matematika murni
   adalah kasus terburuk Wasm (lantai platform ±195–376 KB
   mentah untuk logika 0,5–1 KB Brotli di JS) dan kasus
   terbaik JS (BigInt, `DataView`, `Math` adalah primitif
   natif domain ini). **Tidak ada tool yang memakai Wasm di
   kategori ini** — Kategori 9 adalah kategori JS penuh
   ketiga berturut-turut (sesudah 7 dan 8): tidak ada biaya
   build Wasm, tidak ada gerbang ukuran Wasm, tidak ada
   `wasm_exec.js` baru. Mesin bersama: **parser recursive-
   descent tulisan tangan** untuk #125, **BigInt platform**
   untuk #126 (+ nilai eksak #127, pecahan #128),
   **`DataView`/`Math.fround`** untuk #127, **aritmetika
   kalender komponen Y/M/D** untuk #132, **WebCrypto +
   rejection sampling** untuk #134 — semuanya di
   `src/lib/math-pipeline/` (delta 09-14). Yang diubah di
   master plan (pada MAT-1): baris #125–#129 (TinyGo → JS) +
   catatan header seksi Kategori 9.
6. **Tidak ada gate Wasm; tidak ada chunk lazy pihak ketiga.**
   Satu-satunya muatan lazy yang mungkin ada di kategori ini
   (decimal.js di #125) **tidak masuk v1** (delta 09-08) —
   jadi kategori ini tidak menambah chunk lazy eksternal sama
   sekali. Beranda & katalog tetap 0 referensi
   `.wasm`/`wasm_exec.js` **dan** 0 chunk kategori ini.
   **Aturan ukur-dari-dist (mengikat, pola kategori
   sebelumnya):** ukuran graf produksi final per tool diukur
   dari `dist/` di sprint yang bersangkutan dan dicatat
   (menutup U1 per tool); angka bundle harness konsep adalah
   bukti arah keputusan, bukan anggaran byte final.
7. **Parser ekspresi #125: tulisan tangan diadopsi; mathjs
   ditolak; expr-eval BAN KERAS (keputusan §7.3 + §7.7
   konsep, DIADOPSI).** Parser recursive-descent di
   `math-pipeline` dengan grammar **persis** konsep §2 #125 —
   setiap ambiguitas sudah diputuskan tertulis dan diringkas
   di §7.7 konsep: `^` asosiatif-kanan (`2^3^2 = 512`); unary
   minus lebih longgar dari `^` pada basis (**`-2^2 = -4`
   mengikat** — parser referensi riset memberi hasil berbeda
   pada titik ini dan spek secara eksplisit mengalahkannya;
   fixture `-2^2 = -4` WAJIB ada di tes MAT-2); `%` = modulo
   biner berlabel; `1e3` = token angka; `0x…` ditolak
   berpesan menunjuk #126; perkalian implisit TIDAK didukung
   v1 dan ditolak dengan saran operator eksplisit; `log` =
   basis 10, `ln` = natural; 20 fungsi sesuai daftar konsep;
   saklar DEG/RAD dengan **default DEG** yang dinyatakan.
   Grammar tidak memiliki akses properti sama sekali.
   **`eval()`/`new Function()` terlarang mutlak** di seluruh
   kategori (konsep §1.B.7) — grep keduanya di kode tool
   kategori ini wajib 0 di semua sprint. `expr-eval` dan
   `expr-eval-fork` dilarang dipasang (CVE-2025-12735 +
   CVE-2025-13204, U3); `mathjs` ditolak — menghidupkannya
   kembali memerlukan audit advisory (U2) + fixture
   ekuivalensi (U10) + justifikasi ukuran, ketiganya BUKAN
   utang v1.
8. **Mode desimal #125 DITUNDA — v1 float64 berlabel jujur
   (keputusan §7.1 konsep, DIADOPSI; menjawab U7).** #125 v1
   berjalan float64 saja: hasil tampil apa adanya + penanda
   "≈ hasil floating-point IEEE 754" + tautan silang ke #127.
   **Perencanaan ini TIDAK merencanakan integrasi
   `decimal.js`** — tidak ada sprint, task, atau fixture
   desimal di kategori ini. Mode desimal hanya masuk bila
   pemilik mengarahkan secara eksplisit di luar rencana ini,
   dengan prasyarat konsep §7.1 (fixture per fungsi U7,
   presisi terkonfigurasi yang dinyatakan, saklar STD/DEC
   terlihat). Membulatkan diam-diam ke 0.3 dan menyebutnya
   eksak dilarang.
9. **Definisi statistik #129 dikunci (keputusan §7.2 konsep,
   DIADOPSI; menjawab U9).** Kuartil: default **Type 7
   berlabel** + pemilih metode berlabel (Type 7 / Type 6 /
   Tukey hinges / Moore–McCabe exclusive) dengan satu kalimat
   penjelasan per metode; label metode tampil di sebelah
   Q1/Q3/IQR dan di atas box plot setiap saat. Varians &
   simpangan baku tampil **berdampingan berlabel** Populasi
   (÷n) / Sampel (÷n−1); n=1 → sampel "— (butuh n ≥ 2)".
   Median = statistik tersendiri berdefinisi konvensional.
   Skewness utama g₁ berlabel rumus + G₁ terkoreksi
   berdampingan; kurtosis = **excess berlabel** (mentah
   tersedia di kartu yang sama); n<3 → skewness sampel "—".
   Modus jamak tampil semua; semua-unik → "tidak ada modus".
   Parsing data: pemisah + koma desimal dipilih **eksplisit**
   pengguna (tidak ditebak); nilai tak valid dihitung dan
   dilaporkan ("n = X (Y tak valid dilewati)"). Fixture
   pembeda metode (dataset n=10 yang memberi Q1/Q3 berbeda
   antar metode) WAJIB ada sebagai preset + fixture tes
   MAT-3 — data 1..9 TIDAK membedakan metode.
10. **Dataset libur #132: verifikasi U4 adalah kewajiban
    pembuka MAT-5 dengan jalur gagal yang sudah diputuskan
    (keputusan §7.4 konsep, DIADOPSI).** Prosedur verifikasi
    (dikerjakan SEBELUM #132 dibangun):
    (1) unduh **PDF SKB 3 Menteri resmi** untuk tahun 2026
    dan 2027 dari sumber primer (Kemenko PMK / JDIH
    kementerian terkait) — **bukan** agregator, bukan
    rangkuman sekunder;
    (2) cocokkan **nomor SKB** (rangkuman sekunder F18 konsep:
    2026 = No. 1497, 2, 5 Tahun 2025 — 17 libur nasional +
    8 cuti bersama; 2027 = No. 1205, 3, 2 Tahun 2026 — 18 + 8)
    **dan daftar tanggal per tahun** terhadap PDF itu, tanggal
    per tanggal;
    (3) simpan berkas dataset di `src/data/` membawa **tahun
    cakupan + nomor SKB terverifikasi + tanggal snapshot**;
    generator/freeze mengikuti pola dataset beku repo
    (ASVS Kategori 12, IANA Kategori 8): dataset ter-commit +
    tes yang menegakkannya adalah gerbangnya, build tidak
    fetch;
    (4) hasil verifikasi (nomor final + jumlah tanggal per
    kategori per tahun + tanggal snapshot) dicatat sebagai
    **adendum di plan ini pada MAT-5** — menutup U4.
    **Jalur gagal (sudah diputuskan, bukan blocker):** bila
    PDF resmi tidak dapat diperoleh atau nomor/daftar tidak
    cocok dengan rangkuman sekunder, v1 terbit **TANPA dataset
    bawaan** — #132 hanya mengecualikan akhir pekan + libur
    kustom, UI menyatakan dataset bawaan belum tersedia, dan
    kegagalannya dicatat di adendum yang sama. Dataset
    setengah-terverifikasi dilarang. Terlepas dari hasil
    verifikasi: **libur kustom adalah fitur kelas satu sejak
    v1**; **cuti bersama adalah saklar kategori terpisah**
    dari libur nasional; label provenans lengkap (tahun +
    nomor SKB + tanggal snapshot + "dapat berubah oleh SKB
    perubahan") tampil di UI; di luar tahun dataset, tool
    menyatakan tidak mencakup tahun itu. **Aturan 29
    Februari (menjawab U5):** kelahiran 29 Feb dianggap
    berulang tahun **1 Maret** pada tahun non-kabisat —
    keputusan produk **berlabel di UI**, bukan klaim hukum
    yurisdiksi mana pun.
11. **Cakupan #131 dikunci: 14 jenis besaran (keputusan §7.5
    konsep, DIADOPSI; menutup U6).** Dari 16 kandidat riset,
    daftar final v1 adalah **14**: panjang, luas, volume,
    massa, waktu, suhu, kecepatan, gaya, tekanan, energi,
    daya, frekuensi, sudut, besaran digital — masing-masing
    6–12 satuan. **Percepatan dan torsi TIDAK masuk v1**
    (paling niche dari daftar kandidat; keduanya dapat
    diturunkan dari besaran yang ada) dan halaman tool
    **menyatakan keduanya belum tercakup**, bersama jenis di
    luar daftar (viskositas, iluminasi, radiasi, satuan
    astronomi jauh, satuan historis) — Jebakan 19 konsep.
    Syarat mengikat per satuan: faktor **bersumber** (NIST
    SP 811 App. B atau definisi resmi lain yang dapat
    ditunjuk), tersimpan sebagai **string desimal eksak** di
    `src/data/`, sumber tercatat **per baris**; satuan tanpa
    sumber tidak boleh tampil (tes MAT-5 menegakkan: setiap
    baris dataset punya sumber). Faktor jangkar eksak konsep
    §2 #131 (inci 25,4 mm; pon 0,45359237 kg; galon AS cair
    3,785411784 L ≠ imperial 4,54609 L; atm 101.325 Pa; dst.)
    adalah fixture tes. mmHg/torr dilabeli **konvensional**.
    Nama ambigu berkualifikasi **di label satuan itu sendiri**
    (galon AS cair vs imperial; short/long/metric ton; ons vs
    troy ons; kalori termokimia vs IT vs kkal). **Suhu tidak
    pernah masuk tabel faktor** — jalur afin terpisah
    (Jebakan 7), dan regresi tes menegakkannya. Kaki survei AS
    tidak ditawarkan (usang per NIST/NGS sejak 31 Des 2022).
    Besaran digital konsisten dengan #121 (delta 09-15f).
12. **Kebijakan ukuran #128 adalah kebijakan tool berlabel
    (keputusan §7.6 konsep, DIADOPSI; menjawab U8).** Grid
    hingga **8×8** operasi umum, mode eksak hingga **5×5**,
    invers hanya matriks persegi tak singular — dinyatakan
    sebagai **kebijakan** di UI/dokumen tool (preseden cap
    8192px #110), bukan klaim batas matematika/platform.
    **Kewajiban MAT-3:** sebelum angka dikunci, uji grid
    maksimum (8×8 float + 5×5 eksak) pada perangkat kelas
    bawah; bila uji memaksa penurunan, angka diturunkan dan
    dicatat sebagai adendum — bukan dipertahankan demi spek.
    Mode eksak (rasional BigInt ternormalisasi gcd / Bareiss)
    **tidak pernah jatuh diam-diam ke float**; matriks
    singular selalu dijawab sebagai singular (Jebakan 10).
    Determinan/invers float memakai eliminasi Gauss/
    Gauss-Jordan dengan **partial pivoting wajib** dan
    toleransi singularitas relatif terhadap skala matriks
    yang dinyatakan.
13. **Dua aturan pemilik 2026-12-08 adalah gerbang Definition
    of Done per sprint (mengikat, konsep §1.B.5–6).**
    (a) **Interaktif & animatif sesuai fungsi:** desain
    interaktif §2 konsep per tool adalah persyaratan, bukan
    saran — tool yang hanya lulus sebagai form statis TIDAK
    memenuhi DoD kategori ini. Setiap sprint menamai interaksi
    spesifik per tool yang di-smoke-test lewat jalur UI asli
    (daftarnya di plan-math.md/todo-math.md): keypad fisik
    #125, papan basis simultan + toggle bit #126, bit field
    ketuk + stepper ULP #127, grid editor + mode langkah
    #128, histogram + box plot hidup #129, kartu kalimat
    #130, papan satuan simultan + termometer #131, strip
    kalender terarsir #132, papan huruf beralasan #133, roda/
    dadu/koin RNG-first #134.
    (b) **Mobile UX dirancang:** responsive tanpa-overflow
    (audit 390px = 0 meluber, termasuk keadaan terisi) adalah
    **lantai**; di atasnya setiap tool wajib lolos pemeriksaan
    manual: semua handle/aksi berarea sentuh efektif
    **≥44×44px — termasuk chip** (pelajaran NET-7: dua chip
    sekunder 32px di #119/#122 menjadi item keputusan pemilik
    yang menggantung; kategori ini TIDAK mengulanginya —
    chip preset/contoh/pemilih di semua tool kategori ini
    ≥44px sejak lahir), keypad #125 **≥48px**, tombol
    Lempar/Putar #134 **≥52px**, drag memakai Pointer Events
    + `touch-action: none`, setiap permukaan drag punya
    alternatif non-drag yang **berfungsi** (stepper/input
    sesuai §2), tidak ada fungsi bergantung hover, aksi utama
    terjangkau ibu jari, dan animasi menghormati
    `prefers-reduced-motion` (di #134: animasi diganti
    transisi singkat **tanpa mengubah hasil**). Screenshot
    review per tool wajib menyertakan keadaan
    terisi/berinteraksi pada 390px DAN desktop.
14. **Modul & komponen bersama dibangun sekali, dipakai semua
    (konsep §3.B, DIADOPSI).** `src/lib/math-pipeline/`:
    parser ekspresi (#125), inti BigInt basis + pecahan
    rasional (#126, dipakai ulang nilai eksak #127 dan mode
    pecahan #128), utilitas pecahan eksak + Bareiss (#128),
    inti statistik (#129), aritmetika kalender days-from-civil
    (#132), utilitas acak tak-bias (#134), dan **konvensi
    tampilan angka satu situs** (digit signifikan, pemangkasan
    trailing zero, penanda "≈") yang konsisten lintas
    #125/#128/#129/#130. Dataset di `src/data/` (faktor #131
    bersumber per baris; libur #132 bertanggal bila
    dibekukan). `src/components/math/`: keypad, bit field,
    grid matriks, histogram/box plot, strip kalender, roda —
    dibangun di atas primitif repo yang SUDAH ADA (nama dari
    codebase, diverifikasi 9 Des 2026): pola hasil-bertiga
    `src/components/network/ResultStatus.astro`, stepper
    `src/components/network/NetStepper.astro`, pola bitmap
    bit `src/components/network/BitMap.astro`, panel kode
    `src/components/design/CodePanel.astro`, chip preset
    `src/components/design/PresetChips.astro`, bottom-sheet
    `src/components/design/BottomSheet.astro`, slider ibu
    jari `src/components/design/ThumbSlider.astro`, primitif
    drag bersama `src/components/design/drag.ts`, tombol salin
    `src/components/ui/CopyButton.astro`, kotak hasil
    `src/components/ui/ResultBox.astro`. Komponen math baru
    hanya dibuat bila primitif di atas tidak menampung
    kebutuhan §2 — bukan duplikasi pola.
15. **Resolusi overlap konsep §4 (DIADOPSI penuh).** Prinsip:
    tool yang sudah live tidak diduplikasi; tool Kategori 9
    melakukan hal yang berbeda dan saling menautkan.
    (a) **#125 vs kalkulator vertikal live** (#117/#99/#121/
    CVSS/#112): #125 = ekspresi umum pertama; tidak menanam
    fitur domain (tanpa mode diskon — itu #130; tanpa mode
    satuan — itu #131). (b) **#126 vs #89/#95:** #126 =
    **nilai numerik** antar basis; #89/#95 = **byte berkas**;
    #126 tidak membuka berkas; mode komplemen dua tidak masuk
    v1. (c) **#131 vs #106:** #131 TIDAK menawarkan
    px/rem/em/vw/vh; pencarian "px" di #131 menjawab tautan
    silang ke #106; point/pica tipografi tinggal di #106
    sebagai satu-satunya rumah jawaban tipografi.
    (d) **#132 vs #115/#116:** #132 = aritmetika kalender
    bebas zona/jam; tidak menampilkan epoch, tidak memilih
    zona waktu. (e) **#134 vs #70:** #134 = keacakan bermain/
    statistik **tanpa klaim keamanan**; tidak menawarkan
    password/string rahasia; #70 tidak menawarkan dadu/koin.
    (f) **Internal kategori:** #130 tidak menanam parser
    ekspresi (ekspresi ditolak dengan saran ke #125); #126 ↔
    #127 hanya tautan silang pedagogis; statistik atas kolom
    matriks bukan fitur v1 #128 maupun #129; besaran digital
    #131 konsisten dengan #121 (bit = satuan, byte = 8 bit,
    MB = 1000², MiB = 1024²) — satu konvensi situs.
16. **CSP tanpa perubahan; tidak ada origin eksternal baru.**
    Kategori ini tidak menambah modul Wasm, tidak memuat
    pustaka eksternal, dan tidak memuat apa pun dari CDN.
    **Tidak ada pengecualian CSP per halaman.** Tidak ada
    fetch jaringan apa pun dari tool kategori ini — dataset
    dibundel statis saat build (delta 09-10, 09-11).
17. **Privasi & state (konsep §1.B.1, mengikat).** Ekspresi,
    dataset angka, daftar tanggal, dan entri roda pengguna
    tidak pernah meninggalkan perangkat; **tidak ada
    localStorage/IndexedDB yang membawa input pengguna** —
    state tool hidup di **memori sesi saja**. Input pengguna
    dirender sebagai teks, tidak pernah `innerHTML` tanpa
    escape.
18. **Worker & JobDock: tidak ada di kategori ini.** Semua
    pekerjaan kategori ini ringan dan interaktif di halaman
    (parsing ekspresi, aritmetika BigInt, statistik, dataset
    statis) — **tidak ada Web Worker baru** dan bg-jobs/
    JobDock tidak diperluas (konsisten delta 06-18/07-17/
    08-19).
19. **Toolchain & gotcha build carry-over.** Tidak ada build
    Wasm di kategori ini — resep Go/TinyGo dan `GOTMPDIR`
    tidak berlaku. PATH toolchain tetap dipasang sebelum
    `npm run build` mengikuti kebiasaan repo. `astro check`
    menggantung di VM ini — `astro build` adalah gerbangnya.
    Bila rebuild mengubah `src/generated/wasm-manifest.json`
    (hash modul lama), ikut di-commit sprint yang bersangkutan
    mengikuti pola repo. Verifikasi build selalu dari baris
    EXIT di log + isi `dist` (pelajaran DSG-4/DSG-5:
    notifikasi runtime dapat mendahului finalisasi dist;
    jangan pernah menjalankan dua `npm run build` paralel).
20. **Slug final 10 tool (DIADOPSI dari konvensi registry;
    audit programatik 9 Des 2026 — seluruhnya bebas di
    registry saat ini, 153 entri):** `scientific-calculator`
    (#125), `number-base-converter` (#126),
    `ieee-754-visualizer` (#127), `matrix-calculator` (#128),
    `statistics-calculator` (#129), `percentage-calculator`
    (#130), `unit-converter` (#131),
    `date-difference-calculator` (#132),
    `roman-numeral-converter` (#133), `random-picker` (#134).
    Dipakai apa adanya sebagai slug final. Glyph per slug
    ditambahkan ke `src/lib/glyphs.ts` pada sprint pemiliknya
    (ketersediaan glyph diverifikasi di MAT-7 seperti NET-7).
21. **Utilitas acak #134: calon berbagi dengan #70, tanpa
    refactor paksa.** #70 (Password Generator) memakai pola
    CSPRNG yang sama. **Kewajiban MAT-6:** periksa implementasi
    acak #70 yang hidup; berbagi modul hanya bila pola
    rejection sampling-nya memang kompatibel dengan kontrak
    #134 (integer tak-bias per rentang arbitrer) — bila tidak,
    utilitas dibangun di `math-pipeline` dan alasannya dicatat
    sebagai adendum. **#70 TIDAK direfactor di kategori ini**
    (di luar scope); berbagi modul teruji ≠ menggabung tool
    (konsep §4.E).
22. **Gradien kategori + 10 pasang `TOOL_GRADIENTS`
    (audit programatik 9 Des 2026).** Audit membaca seluruh
    `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` + `BRAND_GRADIENT`
    di `src/lib/categories.ts`: **174 entri pasangan, 164
    unik**, **8 grup duplikat — seluruhnya pasangan lama**
    (Gambar & Grafik ↔ image-compressor `#f43f5e→#db2777`;
    Developer & Data/Text & Data/Hash & Crypto
    `#3b82f6→#4f46e5` ×3 dan `#10b981→#0d9488` ×3; Teks &
    Penulisan ↔ Manipulasi Teks & Penulisan
    `#0ea5e9→#0891b2`; Arsip & CSV ↔ ico-to-png
    `#f59e0b→#ea580c`; **Matematika (kunci konsep lama) ↔
    exif-viewer `#6366f1→#7c3aed`**; Audio & Media ↔
    exif-stripper `#8b5cf6→#9333ea`; base64-to-image ↔
    merge-pdf `#6366f1→#2563eb` — konsisten dengan audit final
    NET-7: 173 entri/163 unik tanpa brand). Ke-11 pasangan
    baru di bawah **berbeda dari seluruh 164 pasangan unik
    lama dan satu sama lain** (keluarga indigo/violet/fuchsia/
    biru — keluarga identitas "Matematika" pada kunci konsep
    lama, tetapi TIDAK memakai pasangan kunci lama
    `#6366f1→#7c3aed` yang sudah berduplikat dengan
    exif-viewer, delta 09-03). **Tidak ada tabrakan yang
    ditemukan pada audit ini** — tidak ada kandidat yang perlu
    diganti:

    | Slug | Gradien |
    | :--- | :--- |
    | **Kategori "Matematika, Statistik & Konversi"** | `#4f46e5 → #d946ef` (indigo-600 → fuchsia-500) |
    | `scientific-calculator` | `#818cf8 → #4f46e5` (indigo-400 → indigo-600) |
    | `number-base-converter` | `#60a5fa → #7c3aed` (blue-400 → violet-600) |
    | `ieee-754-visualizer` | `#38bdf8 → #6366f1` (sky-400 → indigo-500) |
    | `matrix-calculator` | `#a78bfa → #6d28d9` (violet-400 → violet-700) |
    | `statistics-calculator` | `#818cf8 → #7c3aed` (indigo-400 → violet-600) |
    | `percentage-calculator` | `#e879f9 → #9333ea` (fuchsia-400 → purple-600) |
    | `unit-converter` | `#6366f1 → #db2777` (indigo-500 → pink-600) |
    | `date-difference-calculator` | `#93c5fd → #4f46e5` (blue-300 → indigo-600) |
    | `roman-numeral-converter` | `#c084fc → #6d28d9` (purple-400 → violet-700) |
    | `random-picker` | `#f0abfc → #a21caf` (fuchsia-300 → fuchsia-700) |

    Audit programatik diulang di tiap sprint seperti kategori
    sebelumnya; duplikat lama tidak disentuh.
23. **Disiplin kejujuran per sprint.** Item UNVERIFIED di atas
    tidak boleh dikutip sebagai fakta di kode, UI, deskripsi
    tool, maupun commit message. Label kejujuran adalah
    **fitur**, bukan teks tempelan: penanda "≈ floating-point"
    #125, label metode kuartil #129, label provenans SKB #132,
    label "ekstensi vinculum" #133, label kebijakan ukuran
    #128 dan batas cakupan #131, label basis satuan #131,
    label inklusif rentang #134 — semuanya masuk daftar smoke
    test sprint pemiliknya.
24. **Deploy tetap per milestone (persetujuan Aris), bukan per
    sprint.** Tidak ada push/deploy di tahap perencanaan ini.

## Dua puluh jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §5) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | Hasil float disajikan sebagai eksak (0.1+0.2 dibulatkan diam-diam ke 0.3) | MAT-2: tes — `0.1+0.2` tampil `0.30000000000000004` berlabel ≈; audit UI penanda model aritmetika tampil |
| 2 | `eval()`/`new Function()` untuk ekspresi pengguna (termasuk "sanitasi lalu eval") | Semua sprint: grep `eval(`/`new Function` di kode tool kategori ini = 0; MAT-2: parser tanpa akses properti |
| 3 | expr-eval dipilih tanpa memeriksa status keamanan (CVE-2025-12735 + CVE-2025-13204, CVSS 9.8) | Semua sprint: grep `expr-eval`/`mathjs` di `package.json` + graf dependensi = 0 |
| 4 | Metode kuartil dipilih diam-diam | MAT-3: fixture pembeda metode — keempat metode memberi hasil harapannya masing-masing; label metode tampil di hasil + di atas box plot |
| 5 | Modulo bias (`randomUint % n` tanpa rejection sampling) | MAT-6: tes ruang kecil — modulo naif GAGAL uji keseragaman yang sama dengan yang dilalui rejection sampling |
| 6 | `Math.random` untuk "dadu adil" | MAT-6: grep `Math.random` di graf modul #134 = 0; sumber acak satu-satunya `crypto.getRandomValues`, kuota 65.536 byte/panggilan dihormati |
| 7 | Suhu lewat jalur faktor kali (afin diperlakukan multiplikatif) | MAT-5: tes — 0 °C = 32 °F = 273,15 K lewat jalur afin; regresi: suhu TIDAK ada di tabel faktor; Δ suhu tanpa offset |
| 8 | Vinculum disebut Romawi standar | MAT-4: tes — 4000 = I̅V̅ HANYA di mode ekstensi berlabel; mode standar berhenti di 3999 |
| 9 | Daftar libur "terkini" tanpa provenance (SKB per tahun, dapat berubah, Hijriah menunggu isbat) | MAT-5: kewajiban verifikasi U4 (delta 09-10) SEBELUM dataset dibekukan; label tahun + nomor SKB + tanggal snapshot + "dapat berubah" tampil di UI; jalur gagal = tanpa dataset bawaan |
| 10 | Invers matriks singular dikembalikan sebagai angka | MAT-3: tes — matriks singular menghasilkan jawaban singular eksplisit, bukan matriks angka |
| 11 | Ambiguitas grammar ditafsirkan diam-diam di #125 | MAT-2: fixture grammar §7.7 konsep lengkap — `2^3^2=512`, `-2^2=-4`, `(-2)^2=4`, `2^-2=0,25`, `1e3=1000`, `0x1F` ditolak berpesan, `2pi` ditolak dengan saran, `%` modulo |
| 12 | BigInt diturunkan ke Number "untuk tampilan" di #126 | MAT-1: tes — `(2n**128n)` round-trip eksak; nilai > 2^53 digitnya tidak berubah (tidak ada jalur Number) |
| 13 | Pecahan basis dipotong tanpa label "dipotong" | MAT-1: tes — pecahan berulang terpotong pada 64 digit DENGAN label + penjelasan pecahan berulang |
| 14 | Poin persentase disebut persen; perubahan dari basis 0 diberi angka | MAT-4: tes — 10% → 12% menampilkan +2 poin persentase DAN +20% relatif; basis 0 → "tidak terdefinisi" |
| 15 | Nama satuan ambigu tanpa kualifikasi (galon, ton, ons, kalori) | MAT-5: audit dataset + UI — kualifikasi ada di label satuan itu sendiri; tes galon AS ≠ imperial |
| 16 | Selisih tanggal dari milidetik lokal (÷ 86.400.000 meleset melintasi DST) | MAT-5: tes — selisih melintasi transisi DST AS/Eropa tetap bulat; hitungan dari komponen kalender (days-from-civil/`Date.UTC`) |
| 17 | Bias float32 dikutip untuk float64 (1023, bukan 127); `toString()` disebut "nilai eksak" | MAT-1: tes — bias 1023/127 per mode; nilai eksak 0.1 persis string BigInt konsep §2 #127 |
| 18 | Animasi menentukan hasil (roda/dadu) | MAT-6: tes lapisan logika — pemenang dipilih undian tak-bias SEBELUM animasi; animasi tidak masuk rantai hasil |
| 19 | "Lengkap" tanpa batas (cakupan #131 diklaim tanpa daftar) | MAT-5: daftar 14 besaran delta 09-11 adalah kontraknya; halaman menyatakan jenis di luar daftar belum tercakup (audit teks UI) |
| 20 | Statistik sampel pada n=1 / n<3 diberi angka | MAT-3: tes — n=1 → sampel "—"; n<3 → skewness sampel "—", keduanya dengan alasan, bukan 0/NaN |

## Urutan eksekusi (dari konsep §3.B catatan urutan bangun)

- **Sprint MAT-1 — Fondasi Matematika Bersama & Primitif
  Eksak: #126 Konverter Basis & #127 IEEE 754.** Fondasi
  `math-pipeline` (inti BigInt basis + pecahan rasional,
  konvensi tampilan angka), komponen `src/components/math/`
  di atas primitif repo (delta 09-14), shell kategori
  (gradien + intro + glyph delta 09-03/09-22) — plus #126 dan
  #127 sebagai tool pembukti fondasi end-to-end (urutan saran
  riset: primitif bersama, risiko rendah, lebih dulu).
  Gerbang: tes Node (round-trip 2^128 eksak; `ff`→`255`;
  `0.5` desimal→`0.1` biner; pecahan berulang terpotong
  berlabel; pola bit 0.1 = `0x3FB999999999999A`; nilai eksak
  BigInt 0.1 persis; tetangga atas 0.1 =
  `0.10000000000000002`; bias 1023/127; ±0 dibedakan di level
  bit), build hijau (155 tool, sitemap 167 loc, 168 halaman),
  smoke 2 alat (ketuk kartu basis menyalin + edit satu kartu
  memperbarui semua; ketuk sel bit membalik bit dan semua
  panel menghitung ulang; stepper ULP menggerakkan satu ULP),
  regresi penuh.
- **Sprint MAT-2 — Ekspresi: #125 Scientific & Expression
  Calculator.** Parser recursive-descent di `math-pipeline`
  (grammar delta 09-07); keypad fisik ≥48px + pratinjau hidup
  + tape riwayat. Gerbang: tes Node (fixture grammar lengkap
  delta 09-07 termasuk `-2^2 = -4` yang mengikat;
  `evaluate("2+3*sqrt(16)") = 14`; `0.1+0.2` berlabel; error
  menunjuk posisi token; grep `eval`/`new Function`/
  `expr-eval`/`mathjs` = 0), build hijau (156 tool, sitemap
  168 loc, 169 halaman), smoke #125 (ketuk keypad menyusun
  ekspresi + pratinjau hidup; saklar DEG/RAD menghitung
  ulang; ketuk entri riwayat memuat ulang), regresi penuh.
- **Sprint MAT-3 — Definisi Terberat: #129 Statistik
  Deskriptif & #128 Matriks.** Inti statistik (kuartil 4
  metode, varians ganda, skewness ganda) + inti matriks
  (Gauss pivoting + pecahan BigInt/Bareiss); **uji perangkat
  kelas bawah untuk kunci ukuran #128** (delta 09-12, U8).
  Gerbang: tes Node (Type 7 data 1..9 → Q1=3, Q3=7; fixture
  pembeda metode per metode; varians populasi vs sampel;
  n=1/n<3 "—"; modus jamak; `det([[1,2],[3,4]]) = -2`;
  singular = jawaban singular; pivoting `[[1e-20,1],[1,1]]`
  benar; mode eksak `p/q` tanpa jatuh ke float; residu
  `A·A⁻¹ ≈ I`), build hijau (158 tool, sitemap 170 loc, 171
  halaman), smoke 2 alat (ganti metode kuartil menganimasikan
  box plot; slider bin histogram; pratinjau kompatibilitas
  dimensi + mode langkah eliminasi), regresi penuh.
- **Sprint MAT-4 — Ringan & Pedagogis: #130 Persen/Perubahan/
  Rasio & #133 Romawi.** Gerbang: tes Node (poin persentase
  +2 DAN +20% relatif; basis 0 tak terdefinisi; diskon
  20%+10% = 28% berkompon berlangkah; pemulihan nilai awal
  dengan membagi faktor; 3999 = MMMCMXCIX; IIII ditolak
  dengan saran IV; IC/VIV ditolak beralasan; 0 = jawaban
  fakta; vinculum hanya di mode ekstensi), build hijau (160
  tool, sitemap 172 loc, 173 halaman), smoke 2 alat (edit
  hasil menghitung mundur input; papan huruf mencegah huruf
  ilegal dengan penjelasan), regresi penuh.
- **Sprint MAT-5 — Dataset Terberat: #131 Konverter Satuan &
  #132 Tanggal/Hari Kerja/Usia.** **Verifikasi SKB (U4)
  dikerjakan DULU** (delta 09-10 — termasuk jalur gagalnya)
  dan **dataset faktor #131 dibekukan dengan sumber per
  baris** (delta 09-11). Gerbang: tes Node (jangkar eksak:
  1 in = 25,4 mm; 1 lb = 0,45359237 kg; galon AS ≠ imperial;
  suhu afin 0 °C = 32 °F = 273,15 K + regresi suhu di luar
  tabel faktor; setiap baris dataset bersumber; selisih
  melintasi DST tetap bulat; 1900 bukan kabisat, 2000
  kabisat; 29 Feb 2000 → ulang tahun 1 Mar 2027 berlabel;
  inklusif vs eksklusif beda tepat satu hari; akhir pekan
  Jumat–Sabtu ≠ Sabtu–Minggu pada fixture sama; dataset
  libur — bila dibekukan — cocok dengan berkas bertanggalnya),
  build hijau (162 tool, sitemap 174 loc, 175 halaman), smoke
  2 alat (ketik sekali memperbarui semua kartu satuan;
  termometer tiga skala terisi bersama; geser tanggal ujung
  menganimasikan arsiran strip + penghitung), regresi penuh.
- **Sprint MAT-6 — Keacakan yang Dapat Diaudit: #134 Angka
  Acak, Dadu, Koin & Roda Berbobot.** Pemeriksaan pola acak
  #70 dulu (delta 09-21); utilitas rejection sampling di
  `math-pipeline`. Gerbang: tes Node (rejection sampling lolos
  uji keseragaman ruang kecil yang menggagalkan modulo naif;
  pemenang roda dipilih SEBELUM animasi pada lapisan logika;
  peluang tampil = bobot/total persis; tidak ada panggilan
  WebCrypto > 65.536 byte; grep `Math.random` di graf modul
  = 0), build hijau (163 tool, sitemap 175 loc, 176
  halaman), smoke #134 (putar roda berhenti pada pemenang
  RNG; persen peluang hidup per baris editor; lewati animasi
  tidak mengubah hasil), regresi penuh.
- **Sprint MAT-7 — Integrasi akhir.** Indeks search 10 tool
  (cakupan keyword/tags diverifikasi eksplisit — pelajaran
  DSG-7), halaman kategori tepat 10 tool, llms.txt memuat
  kategori + 10 tool, sitemap 175 loc dengan lastmod per
  halaman, master plan Kategori 9 ditandai selesai, audit
  gradien final diulang, ukuran graf final per tool dicatat
  sebagai adendum, regresi penuh + smoke final 10/10, sensus
  responsive penuh 0 meluber. Angka akhir terverifikasi di
  bawah.

## Hal terbuka sebelum Sprint MAT-1

1. **Tidak ada keputusan pemilik yang tertunda.** Semua
   keputusan §7 konsep sudah diadopsi sebagai delta di atas
   (09-07 grammar/parser, 09-08 desimal ditunda, 09-09
   kuartil, 09-10 libur + 29 Feb, 09-11 cakupan #131, 09-12
   ukuran #128) atas perintah pemilik "kerjakan"
   (2026-12-09) — dicatat di sini agar pemilik bisa menolak
   bila tidak setuju, bukan sebagai blocker.
2. **Sudah terpecahkan di perencanaan (bukan blocker):** U5
   (aturan 29 Feb = keputusan produk berlabel — delta 09-10);
   U6 (cakupan #131 dikunci 14 besaran — delta 09-11); U9
   (kedua varian skewness/kurtosis tampil berlabel — delta
   09-09); U2/U3/U10 (mathjs ditolak + expr-eval ban —
   delta 09-07; ketiganya prasyarat jalur yang tidak diambil,
   bukan utang v1); U7 (mode desimal bukan v1 — delta 09-08).
3. **Perlu dikerjakan saat sprint berjalan (bukan blocker):**
   verifikasi SKB ke PDF resmi (MAT-5, delta 09-10 — menutup
   U4, dengan jalur gagal yang sudah diputuskan); uji
   perangkat kelas bawah untuk kunci ukuran #128 (MAT-3,
   delta 09-12 — menjawab U8); pemeriksaan pola acak #70
   untuk berbagi modul (MAT-6, delta 09-21); ukuran graf
   produksi per tool dari `dist` (semua sprint, delta 09-06 —
   menutup U1 per tool, dirangkum MAT-7).
4. **Hitungan integrasi akhir terverifikasi dari keadaan repo
   (9 Des 2026) — angka brief induk TERKOREKSI satu angka:**
   komposisi `public/sitemap.xml` dibaca langsung: **153 loc
   tool + 10 loc kategori + 1 loc beranda = 164 loc**; build
   **165 halaman** (153 tool + 10 kategori + beranda + 404);
   registry 153 berkas tool. Kategori ini menambah 10 tool +
   1 halaman kategori (`matematika-statistik-konversi` adalah
   kategori **kesebelas**): target akhir **163 tool, sitemap
   175 loc (163 + 11 + 1), build 176 halaman (163 + 11 + 1 +
   1)**. Brief induk menyebut 174 loc / 175 halaman — angka
   itu lupa menghitung halaman kategori baru pada kedua
   sisi; angka terkoreksi di atas yang dipakai seluruh
   dokumen perencanaan ini. Angka per sprint di
   plan-math.md dihitung dari basis ini.
5. **Tidak ada blocker teknis untuk MAT-1.** Semua yang
   dibutuhkan MAT-1 sudah terverifikasi di atas; kewajiban
   yang menggantung berada di sprint-nya masing-masing dan
   tidak menghalangi fondasi.

## Adendum MAT-3 — Hasil uji perangkat untuk kunci ukuran #128 (delta 09-12, menjawab U8)

Uji beban dijalankan 9 Des 2026 pada grid maksimum kandidat
(8×8 float + 5×5 eksak BigInt/Fraction), kasus berat realistis
(entri acak ±99 untuk float; integer ±9 diag-dominant dan
matriks pecahan penuh penyebut campuran untuk eksak):

- Node (CPU VM): float 8×8 determinan+invers **0,235 ms/op**;
  eksak 5×5 integer determinan+invers **0,295 ms/op**; eksak
  5×5 pecahan-penuh satu run **0,538 ms** (det eksak
  −1078600979/64012032000 — pecahan tereduksi benar).
- Browser headless dengan **CPU throttling 4×** (CDP
  `Emulation.setCPUThrottlingRate`) pada halaman tool yang
  ter-build: invers eksak 5×5 pecahan-penuh (kasus terberat
  UI) selesai **115 ms** dari klik sampai grid hasil tampil —
  jauh di bawah ambang terasa; pelambatan 20× dari angka
  Node pun tetap ≈ 11 ms untuk operasi tunggal.

**Putusan: angka kebijakan TIDAK diturunkan.** Float ≤ 8×8
dan eksak ≤ 5×5 dikunci sebagai kebijakan tool (delta 09-12)
dan ditulis sebagai kebijakan di UI #128 — bukan klaim batas
matematika/platform. U8 terjawab.

## Adendum MAT-5 — Hasil verifikasi SKB (delta 09-10, menutup U4) + catatan implementasi

**Putusan: dataset DIBEKUKAN — verifikasi lolos penuh untuk dua tahun.**
U4 tertutup lewat jalur verifikasi, bukan jalur gagal §7.4.

- **2026**: PDF resmi SKB 3 Menteri dari JDIH Kemenko Infrastruktur
  (`jdih.kemenkoinfra.go.id`) — SKB Nomor **1497** (Menteri Agama),
  **2** (Menteri Ketenagakerjaan), **5** (MenPAN-RB) Tahun **2025**,
  tertanggal **19 September 2025**: **17 libur nasional + 8 cuti
  bersama**. Daftar tanggal dicocokkan tanggal-per-tanggal terhadap
  teks PDF; transkripsi identik juga ditemukan pada salinan resmi
  Kemensetneg (setneg.go.id) sebagai pembanding kedua.
- **2027**: PDF resmi dari JDIH Kemnaker
  (`jdih.kemnaker.go.id/asset/data_puu/2026skb003.pdf`) — SKB Nomor
  **1205**, **3**, **2** Tahun **2026**, tertanggal **15 September
  2026**: **18 libur nasional + 8 cuti bersama**. Cocok
  tanggal-per-tanggal.
- **SKB perubahan**: pencarian per 9 Des 2026 tidak menemukan SKB
  perubahan yang diterbitkan untuk daftar 2026; label UI tetap
  menyatakan dataset "dapat berubah oleh SKB perubahan".
- **Beku**: `scripts/data/skb-holidays-source.json` (transkripsi
  verbatim termasuk nama hari tercetak di lampiran SKB) →
  `scripts/freeze-id-holidays.mjs` → `src/data/id-holidays.json`
  (meta: frozenAt **2026-12-09**, URL sumber, tanggal SKB, sha256
  sumber). Gerbang beku: hitungan 17/8 + 18/8 persis, dan hari
  hitungan days-from-civil cocok dengan hari tercetak SKB untuk
  **seluruh 51 tanggal** — tes dataset menegakkan keduanya
  (`tests/id-holidays-dataset.test.mjs`). Satu sumber sekunder
  (espos) memiliki tanggal cuti yang salah; PDF resmi yang menang.

**Catatan implementasi MAT-5:**

- `diffYMD` memakai **metode pinjam (borrow)** sesuai bunyi spec §2
  #132 ("pinjam bulan berpanjang nyata"), BUKAN metode tanggal
  jangkar: implementasi jangkar pertama gagal fixture-nya sendiri
  (2000-02-29→2026-02-28 memberi 25 th 11 bl 30 hr dan usia 27 pada
  2027-02-28); metode pinjam konsisten dengan aturan berlabel
  29 Feb diamati 1 Maret.
- Dataset #131 (`src/data/unit-factors.json`): 14 besaran, 105
  satuan, faktor string desimal + sumber per baris. Faktor rasional
  tak-hingga (km/h, knot, rpm, rad/s, menit busur, detik busur, psi,
  torr) disimpan sebagai desimal terpotong dengan `exact: false` dan
  catatan "ditampilkan terpotong" — bukan diklaim eksak. Kecepatan
  dan daya masing-masing ditambah satu satuan (cm/s; ft·lbf/s) agar
  memenuhi rentang 6–12 delta 09-11.
- Ukuran graf produksi (dist, Brotli): chunk tool #131 **2.009 B**,
  #132 **3.996 B**; chunk bersama `math-pipeline` (9 tool kategori,
  memuat kedua dataset) **29.260 B mentah / 8.146 B Brotli**.
  Beranda + halaman kategori merujuk 0 chunk tool.
- Hasil akhir sprint: **162 tool, sitemap 174 loc, build 175
  halaman**; tes **934/934** (38 baru MAT-5); smoke CDP **18/18**
  (0 console error, 0 exception, 0 request eksternal, 0 pelanggaran
  CSP); sensus responsive **525 pemeriksaan (175 halaman ×
  360/390/768), 0 meluber**; audit gradien: 184 entri, 174 unik,
  8 grup duplikat lama tidak berubah, 2 pasangan baru unik.

## Adendum MAT-6 — Keputusan berbagi pola acak #70 (delta 09-21) + catatan implementasi

**Putusan: utilitas acak DIBANGUN LOKAL di `math-pipeline/random.ts` —
pola #70 TIDAK dibagikan, #70 TIDAK diubah.**

- Bukti dari kode hidup: satu-satunya helper acak #70 adalah
  `randomIndex(max)` di `src/lib/crypto-pipeline/password-client.ts`.
  Kontraknya: **satu byte per undian**, `max` dibatasi **1..256**
  (limit = 256 − (256 mod max)) — dirancang untuk memilih indeks
  karakter dari alfabet password (≤ 90 karakter dari `CHARSETS`).
- Kontrak #134 berbeda secara fundamental: integer tak-bias untuk
  **rentang arbitrer** (rentang angka min–maks pengguna, d100, total
  bobot roda) yang rutin melewati 256 dan bisa mencapai 2^53.
  Memakai `randomIndex` apa adanya mustahil; memperluasnya berarti
  menulis ulang modul keamanan #70 yang sudah teruji — di luar scope
  sprint ini dan berisiko regresi pada generator password.
- `math-pipeline/random.ts` karena itu mengimplementasikan rejection
  sampling umum: k byte per undian dengan ruang 2^(8k) ≥ n (multi-draw
  untuk n > 2^32), `limit = 2^(8k) − (2^(8k) mod n)` dihitung eksak
  dengan BigInt, kuota 65.536 byte/panggilan dihormati lewat chunking
  di `fillRandomBytes`. Fisher–Yates di atas integer tak-bias yang
  sama melayani mode unik. Tes #70 (`password-client`) tetap hijau
  tanpa satu baris pun berubah di modulnya.

**Catatan implementasi MAT-6:**

- Keputusan uji keseragaman (dicatat, sesuai mandat sprint): TIDAK ada
  uji statistik atas undian WebCrypto sungguhan. WebCrypto tidak dapat
  di-seed sehingga chi-square atas undian nyata selalu membawa peluang
  gagal acak di CI. Keseragaman dibuktikan **enumeratif-deterministik**
  dengan sumber byte stub: atas aliran byte 0..255 berputar, rejection
  sampling menghasilkan hitungan persis sama rata (n=3 → 850/850/850
  per 2.550 hasil; dadu n=6 → 420 per wajah per 2.520 hasil), sementara
  modulo naif pada aliran yang sama terbukti tidak rata (86/85/85).
  Fixture stub juga membuktikan byte di zona tolak (255 untuk n=3)
  benar-benar memicu ambil-ulang, bobot 0 tidak pernah terpilih pada
  enumerasi seluruh ruang undian, dan batas kumulatif berbobot persis.
- Batas kebijakan yang dinyatakan di UI/kode: ukuran rentang ≤ 2^53;
  jumlah angka per batch ≤ 100 di UI (engine ≤ 100.000); jumlah dadu
  ≤ 10; lemparan koin ≤ 50 per putaran; pilihan roda ≤ 12; bobot
  integer 0..999 (bobot 0 = peluang 0%, tidak pernah terpilih).
- Dadu: jenis d4/d6/d8/d10/d12/d20/d100 + jumlah dadu (todo/spec),
  wajah d6 digambar sebagai pip; wajah lain sebagai angka + label
  jenis. Koin mendukung 1–50 lemparan per putaran (spec: "satu/banyak").
- Ukuran graf produksi (dist): chunk tool #134 **13.178 B mentah /
  4.360 B Brotli** (engine acak ter-tree-shake masuk ke chunk tool);
  chunk bersama `math-pipeline` tidak berubah (29.260 B / 8.146 B
  Brotli). Beranda & halaman kategori merujuk 0 chunk tool.
- Hasil akhir sprint: **163 tool, sitemap 175 loc, build 176
  halaman**; tes **956/956** (22 baru MAT-6); smoke CDP **10/10**
  (termasuk verifikasi geometri: segmen di penanda pada rotasi akhir
  = pemenang yang diumumkan; 0 console error, 0 exception, 0 request
  eksternal, 0 pelanggaran CSP); sensus responsive **528 pemeriksaan
  (176 halaman × 360/390/768), 0 meluber**; audit gradien: 185 entri,
  175 unik, 8 grup duplikat lama tidak berubah, pasangan
  `random-picker` `#f0abfc→#a21caf` unik.

## Adendum MAT-7 — Integrasi akhir: ukuran graf final (menutup U1), status register U1–U10, cleanup, audit sentuh

**Build final bersih (satu build, EXIT:0 terverifikasi dari log +
isi `dist`): 163 tool, sitemap 175 loc (semua arc.ai.id, semua
ber-lastmod), 176 halaman.** Halaman kategori
`matematika-statistik-konversi` tepat 10 kartu tool; beranda &
katalog 0 referensi `.wasm`/`wasm_exec.js` dan 0 chunk tool
kategori ini.

**Ukuran graf produksi final per tool (diukur dari `dist/` build
final — menutup U1):**

| Tool | Chunk tool (mentah / Brotli) |
|---|---|
| #125 scientific-calculator | 5.474 B / 1.904 B |
| #126 number-base-converter | 6.602 B / 2.671 B |
| #127 ieee-754-visualizer | 5.453 B / 2.141 B |
| #128 matrix-calculator | 17.280 B / 5.410 B |
| #129 statistics-calculator | 10.921 B / 4.103 B |
| #130 percentage-calculator | 12.530 B / 4.047 B |
| #131 unit-converter | 5.719 B / 2.011 B |
| #132 date-difference-calculator | 11.468 B / 3.996 B |
| #133 roman-numeral-converter | 10.890 B / 3.934 B |
| #134 random-picker | 13.178 B / 4.363 B |

Chunk bersama `math-pipeline`: **29.253 B / 8.139 B Brotli**
(dimuat hanya oleh halaman tool kategori ini). Tidak ada muatan
pihak ketiga di kategori ini.

**Status akhir register UNVERIFIED U1–U10 — tidak ada yang
terpromosi diam-diam menjadi fakta:**

- **Tertutup dengan bukti:** U1 (tabel ukuran dist di atas);
  U4 (verifikasi SKB ke PDF resmi, adendum MAT-5 — dataset beku
  SKB 1497/2/5 Tahun 2025: 17 nasional + 8 cuti bersama, dan
  SKB 1205/3/2 Tahun 2026: 18 + 8; 51 tanggal cocok dengan hari
  tercetak lampiran); U8 (uji perangkat kelas bawah, adendum
  MAT-3 — kasus terberat 115 ms pada throttling CPU 4×; kebijakan
  ≤8×8 float / ≤5×5 eksak dikunci dan ditulis sebagai kebijakan
  di UI).
- **Tertutup oleh keputusan tercatat (bukan bukti):** U5 (aturan
  ulang tahun 29 Feb = 1 Maret adalah keputusan produk delta
  09-10, dinyatakan sebagai aturan tool di UI — bukan klaim
  hukum; statuta yurisdiksi tetap tidak diverifikasi dan tidak
  diklaim); U6 (cakupan #131 diputuskan delta 09-11: 14 besaran
  × 105 satuan, setiap satuan berfaktor bersumber NIST SP 811
  per baris; halaman menyatakan jenis di luar daftar belum
  tercakup); U9 (delta 09-09: skewness g₁ dan G₁ serta kurtosis
  excess dan mentah ditampilkan berdampingan berlabel — pilihan
  utama tetap keputusan spek, bukan fakta preferensi pengguna).
- **Tetap terbuka, terbawa sebagai jalur tidak diambil / label
  jujur:** U2 (advisory mathjs 15.3.0 tidak diaudit — mathjs
  ditolak delta 09-07; audit adalah prasyarat bila dihidupkan
  kembali, bukan utang v1); U3 (`expr-eval-fork` tidak
  diverifikasi — ban yang sama dengan expr-eval berlaku);
  U7 (fungsi transendental decimal.js tidak di-fixture — mode
  desimal bukan v1, delta 09-08; prasyarat bila pemilik
  mengarahkan); U10 (ekuivalensi subset mathjs tidak diuji —
  bukan jalur v1). Keempatnya tidak muncul sebagai klaim di UI,
  deskripsi, atau commit mana pun.

**Koreksi hitungan fungsi spek (MAT-2):** konsep §2 #125 dan
delta 09-07 menulis "20 fungsi", tetapi daftar yang dienumerasi
memuat **19 fungsi bernama** (`sin cos tan asin acos atan atan2
sqrt cbrt ln log log2 exp abs floor ceil round pow mod`) —
implementasi MAT-2 membangun ke-19-nya **plus faktorial postfix
`!`** sebagai operator, dan registry tool menyatakan persis itu.
Angka "20" adalah kekeliruan hitung spek, dikoreksi di sini dan
di master plan §9; tidak ada fungsi yang hilang.

**Audit discovery (pelajaran DSG-7 ditegakkan eksplisit):**
indeks search memuat 10/10 tool; **24 kueri representatif**
(kalkulator ilmiah, scientific calculator, kalkulator ekspresi,
konversi basis, konverter basis bilangan, ieee 754, floating
point, matriks, kalkulator matriks, statistik, statistik
deskriptif, persen, kalkulator persen, konverter satuan,
konversi satuan, selisih tanggal, hari kerja, kalkulator usia,
romawi, angka romawi, roda acak, dadu, angka acak, lempar koin)
lewat search.wasm sungguhan — **24/24 peringkat 0** untuk tool
yang diharapkan (termasuk "ieee 754" yang dimenangkan
#ieee-754-visualizer atas #125). Generator indeks membaca
`keywords ?? tags` — field yang benar-benar dipakai registry.
llms.txt memuat heading kategori + 10/10 tool; glyph 10/10 slug
tersedia; **audit gradien final: 185 entri / 175 unik, 8 grup
duplikat semuanya pasangan lama** (termasuk kunci konsep lama
'Matematika' vs `exif-viewer` yang sengaja dihindari kunci
kategori baru), 11 pasangan baru unik terhadap seluruh peta.

**Smoke final CDP 12/12** (beranda + halaman kategori + satu
interaksi bernama per tool lewat jalur UI asli): keypad #125
7+8 → pratinjau "= 15"; #126 edit desimal 255 → hex `ff` +
biner `11111111`; #127 ketuk sel bit fraction → hex
`3FB9…`→`3FB1…`, desimal 0,1→0,06875; #128 preset singular →
jawaban harfiah "Determinan 0 — matriks singular, tidak
memiliki invers"; #129 ganti metode ke Tukey → Q1/Q3 box plot
9/24,75 → 8/26 dan label "Q1 — metode Tukey (hinges)"; #130
10% dari 200 → 20; #131 1 mil → papan memuat km 1,609…; #132
1 Jan→11 Jan 2026 → rincian "0 th · 0 bl · 10 hr"; #133 papan
huruf menyusun MCMXCIV; #134 tombol hasilkan → angka + riwayat
muncul. **0 console error, 0 exception, 0 pelanggaran CSP,
0 request eksternal** di semua halaman. (Lima asersi harness
sempat gagal di lari pertama karena bentuk kait DOM berbeda
dari asumsi penulis harness — kelimanya dibuktikan kegagalan
harness, bukan produk, lewat penemuan DOM; tidak ada perubahan
produk yang dibuat untuk smoke.)

**Sensus responsive penuh: 528 pemeriksaan (176 halaman ×
360/390/768), 0 meluber.** Regresi Node penuh: **50 berkas tes,
1.074 pemeriksaan, 0 gagal** (952 pada berkas format node:test
+ 122 pada 4 berkas harness kustom; angka 956 pada laporan
antar-sprint memakai konvensi penjumlahan lari sprint — semua
hitungan per berkas tool Kategori 9 cocok persis dengan catatan
sprintnya, dan tidak ada berkas yang gagal).

**Audit kontrak sentuh @390px (terukur):** semua kontrol primer
≥44px di 10 halaman. Bernama: keypad #125 min 52px (≥48 ✓),
segmented DEG/RAD 48px; grup bit #126 44×55,1px, stepper
44×44px; stepper/input #127 ≥44px (input 52px); sel grid #128
48px, tombol operasi 48px; slider bin #129 44px, tombol metode
48px, chip preset 44px; tab mode #130 48px; chip #131 min 44px;
tombol #132 min 44px; tombol huruf #133 min 52×50px (≥48 ✓);
tombol putar #134 **52px** (≥52 ✓), baris editor roda 48px.
**Pengecualian yang dilaporkan apa adanya:**
(1) **Sel bit #127** — tinggi 44px, lebar 31,5px (grup
fraction/exponent) dan 41,7px: pengecualian visual dari MAT-1
sesuai spek (52 sel fraction tidak mungkin 44px lebar pada
390px); jalur presisi non-ketuk lengkap dan terukur hadir —
input desimal/hex/pecahan 52px, stepper ULP + stepper grup
≥44px, mode binary32. (2) Chip preset nilai #127 ("1", "π"):
tinggi 44px, lebar 38,4/41,7px. (3) Bin histogram #129 (SVG):
lebar 34,4px pada 8 bin bawaan, tinggi ≥49,6px — elemen
visualisasi data (lebar berbanding terbalik dengan jumlah bin;
kontrol primernya slider ≥44px). (4) Tautan silang teks inline
di prose "Tentang tool ini" (tinggi 15–34,4px) pada
#125/#126/#130/#132/#134 — hyperlink isi, bukan kontrol,
pola yang sama di seluruh situs. (5) Chip rel besaran #131
terukur 44px: memenuhi kontrak mengikat ≥44px termasuk chip
(delta 09-13b); redaksi rencana "≥48px" untuk rel itu tidak
tercapai dan dicatat di sini, bukan diklaim sebaliknya.

**Cleanup ponytail (MAT-7):** 3 simbol mati total dihapus
dengan bukti grep 0 rujukan di seluruh korpus kode —
`formatApprox` + konstanta `APPROX_MARK` (format.ts; tool
merender "≈" sendiri), `UNIT_DATA_META` dan
`digitalConventionNote` (units.ts; catatan konvensi digital
ditulis inline oleh tool). 12 helper internal-only didemosi
dari ekspor publik (dipakai hanya di berkasnya sendiri, 0
rujukan eksternal): `DIGITS`, `digitValue` (bigint-base);
`isValidCivil`, `observedBirthday` (calendar); `formatResult`
(expr); `HOLIDAY_META`, `HOLIDAY_YEARS` (holidays);
`exactDecimal` (ieee754); `SINGULAR_REL_TOL` (matrix);
`MAX_RANGE_SIZE` (random); `ROMAN_PAIRS` (roman);
`medianOfSorted` (stats); `toCelsius`, `fromCelsius` (units).
Ekspor tipe dibiarkan (permukaan API modul, terhapus saat
kompilasi — bukan kode mati runtime). Duplikasi yang
**dinilai dan TIDAK digabung**: `gcd` Number privat di
percent.ts dan random.ts (masing-masing 5 baris, domain
berbeda — rasio vs pecahan peluang; menggabung berarti
kopel antar-modul untuk 5 baris) dan `bgcd` BigInt di
matrix.ts (domain berbeda). Grep final pada kode tool
kategori ini: `eval(` 0, `new Function` 0, `Math.random` 0
panggilan (hanya komentar larangan), `expr-eval`/`mathjs`
0 di kode + package.json + lockfile.
