# free-toolkits — Spesifikasi Produksi Kategori 8: Jaringan, Sistem & DevOps (12 Tools)

Dokumen ini merupakan spesifikasi teknis **tanpa asumsi** berbasis riset teknis terbaru per **Desember 2026**. Seluruh klaim yang memikul beban di dokumen ini menelusur ke register fakta terverifikasi pada laporan riset `research_notes/kategori-8-jaringan-sistem-devops-20261208/report.md` (verifikasi ke registry npm nyata, registry IANA, RFC dan dokumen primer, **empat probe build TinyGo→Wasm yang dieksekusi nyata**, dan bundle JS pembanding yang dibundel lokal dengan esbuild lalu diukur mentah + Brotli), yang dilakukan **8 Desember 2026**. Dokumen ini disusun sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 12 alat Kategori 8 (#113–#124) secara presisi dan bebas halusinasi.

Verifikasi penulis spec (8 Desember 2026) **mengonfirmasi** angka-angka beban riset, tidak mengoreksinya: lisensi Bowser 2.15.1 = MIT, `ua-parser-js` 2.0.11 = **AGPL-3.0-or-later** (lini 1.0.42 = MIT), `yaml` 2.9.1 = ISC, `js-yaml` 5.5.1 = MIT — semuanya dicek ulang via `npm view`; ukuran mentah + Brotli keempat artefak probe (`probes/out/*.wasm`) dan keempat bundle JS (`jsprobe/bundle-*.js`) dihitung ulang dari berkasnya dan **cocok byte-for-byte** dengan laporan. Semua butir yang oleh riset ditandai **UNVERIFIED** (register U1–U14) dibawa utuh ke §6.B dokumen ini dan **tidak boleh dikutip sebagai fakta** oleh siapa pun yang mengimplementasikan spek ini.

---

## 1. Overview, Prinsip & Stack Terverifikasi

### A. Posisi kategori

Kategori 8 adalah **Jaringan, Sistem & DevOps** (#113–#124, 12 tools): menghitung alamat IP dan CIDR (#113, #114), mengonversi waktu epoch dan memetakan zona waktu (#115, #116), menghitung izin berkas (#117), menyediakan referensi HTTP (#118), membedah string User-Agent (#119), menghasilkan dan mengonversi alamat MAC (#120), menghitung bandwidth dan waktu unduh (#121), mengonversi Docker Compose ke `docker run` (#122), menghasilkan `.gitignore` (#123), serta menghasilkan `robots.txt` dan `sitemap.xml` (#124).

Slug kategori (mengikuti `categorySlug()` di `src/lib/categories.ts`: lowercase, `&` menjadi spasi, run non-alfanumerik menjadi satu `-`, strip `-` di tepi — diverifikasi dengan menjalankan logikanya): `jaringan-sistem-devops`. Judul tampilan: "Jaringan, Sistem & DevOps".

Perbedaan mendasar dengan kategori sebelumnya: pekerjaan kategori ini didominasi **parsing teks, aritmetika eksak, manipulasi DOM, dan dataset** — bukan komputasi berat. Garis pemisah arsitekturnya karena itu adalah **kebenaran aritmetika** (BigInt, bukan Number, untuk alamat 128-bit), **kebenaran satuan** (SI vs IEC, bit vs byte), **kebenaran dataset** (registry IANA dan repo berlisensi CC0, dibekukan bertanggal), dan **kejujuran cakupan** (konversi Compose yang sebagian tidak punya padanan tidak boleh hilang diam-diam). Empat tebakan TinyGo master plan gugur oleh probe dan/atau lisensi (§3.A) — kategori ini **12/12 JavaScript tanpa modul Wasm baru**, kategori JS penuh kedua setelah Kategori 7, dengan alasan yang sama: buktinya, bukan dogma.

### B. Prinsip non-negosiable

1. **100% client-side, zero-upload, zero backend, TANPA proxy.** Ini keputusan pemilik yang sudah menetap (dari Kategori 12): browser tidak dapat membaca status/header/body target cross-origin secara umum (F27), jadi tidak ada tool kategori ini yang memeriksa jaringan secara live. #118 adalah **referensi statis**, bukan "cek URL live"; #113/#114 **menghitung** alamat — mereka tidak ping, tidak membuka socket, tidak memindai port, tidak menebak host hidup.
2. **Data pengguna tidak disimpan diam-diam.** Input pengguna (alamat IP, string UA, berkas Compose, daftar URL) hidup di memori sesi saja — tidak ada `localStorage`/`IndexedDB` yang membawa input pengguna (pola kategori sebelumnya).
3. **Kejujuran hasil parsial adalah fitur.** Output wajib membedakan "terdeteksi/terkonversi", "tidak dikenal", dan "tidak didukung" (#119, #122 terutama). Menghilangkan field Compose tanpa catatan adalah **kegagalan produk**, bukan penyederhanaan (§5, Jebakan 4).
4. **ATURAN PEMILIK 1 — Interaktif & animatif sesuai fungsi (mengikat, 2026-12-08).** Setiap tool adalah pengalaman interaktif yang dirancang dari fungsinya — bitmap bit yang bisa diseret, timeline zona waktu, meja bedah token, animasi balapan laju — **bukan sekadar form** (input → teks output = GAGAL brief). Desain interaktif per tool di §2 adalah **persyaratan**, bukan saran. Tool lama ditahan apa adanya; aturan ini berlaku untuk kategori ini dan selanjutnya.
5. **ATURAN PEMILIK 2 — Mobile UX dirancang sengaja (mengikat, 2026-12-08).** Responsive tanpa-overflow (gerbang `tests/responsive-audit.mjs` pada 390px) hanyalah **lantai**. Setiap tool wajib merancang pengalaman mobile-nya: area sentuh efektif **≥44×44px** untuk semua handle dan aksi, aksi utama terjangkau ibu jari (sticky bawah / bottom-sheet sesuai pola per tool di §2), drag memakai Pointer Events, **tidak ada fungsi yang bergantung pada hover atau pointer presisi**, dan setiap interaksi drag wajib punya alternatif non-drag yang jujur (stepper, input numerik, tombol nudge) sebagaimana dirinci per tool. Animasi demonstratif wajib menghormati `prefers-reduced-motion`.
6. **Aritmetika alamat tidak pernah melewati Number.** Semua hitungan alamat, endpoint, dan jumlah host #113/#114 adalah BigInt sampai saat dirender sebagai string (§5, Jebakan 6). Jumlah alamat IPv6 yang ditampilkan dari Number adalah aproksimasi yang menyamar sebagai fakta.
7. **Dataset adalah dependensi kebenaran.** Data HTTP/header (#118), template gitignore (#123), dan data UA (#119) wajib membawa **sumber + tanggal snapshot** yang terlihat di UI atau dokumentasi tool. Dataset basi yang tampil percaya diri lebih buruk daripada label "data per …".
8. **Feature-detect, jangan berasumsi dukungan browser.** API yang dukungannya tidak merata (Temporal, `Intl.supportedValuesOf`, Client Hints) dideteksi saat runtime; jalur fallback harus **setara hasil**, bukan degradasi diam-diam (§2 #116).
9. **Lazy per tool, beranda & katalog tetap bersih.** Tidak ada modul Wasm baru di kategori ini (§3.A); muatan lazy berarti hanyalah Bowser (#119) dan parser YAML (#122), masing-masing hanya di halamannya. Beranda & katalog tetap 0 referensi `.wasm`/`wasm_exec.js` dan tidak memuat chunk kategori ini.

### C. Stack & versi terverifikasi (Desember 2026)

Seluruh pustaka di bawah ini telah diverifikasi terhadap registry nyata pada 8 Desember 2026 (dan dicek ulang oleh penulis spec). **Hanya versi yang tercantum di sini yang boleh dipakai** (pin eksak di `package.json`).

| Komponen | Paket / Runtime | Versi Terverifikasi | Lisensi | Metode verifikasi | Peran Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Parser User-Agent** | `bowser` | **`2.15.1`** | **MIT** | `npm view` (dicek ulang penulis spec) + bundle esbuild lokal: **35.252 B min / 6.966 B Brotli** | #119 (lazy, hanya halaman #119) |
| **Parser YAML (kandidat utama #122)** | `yaml` | **`2.9.1`** | **ISC** | `npm view` + bundle esbuild lokal `parse`: **97.767 B min / 27.483 B Brotli** | #122 (lazy) — tunduk bake-off U5 (§7.2) |
| **Parser YAML (kandidat cadangan #122)** | `js-yaml` | **`5.5.1`** | **MIT** | `npm view` + bundle esbuild lokal `load`: **47.085 B min / 12.621 B Brotli** | #122 — hanya bila bake-off fixture membuktikannya lebih setia (§7.2) |
| **Mesin IP bersama** | JS platform (`BigInt`) | — | — | Probe Node lokal: `2^128` eksak sebagai string BigInt; Number hanya aproksimasi (F6) | #113, #114 (`net-calc` bersama, §3.B) |
| **Mesin waktu** | JS platform (`Date`, `Intl`) | — | — | ECMA-262 (rentang Date, leap second) + probe Intl lokal (F7–F9) | #115, #116 (`time-pipeline`, §3.B) |
| **Acak kriptografis** | WebCrypto (`crypto.getRandomValues`) | — | — | API platform | #120 — `Math.random` dilarang untuk alamat |
| **Dataset HTTP** | IANA HTTP Status Code Registry + HTTP Field Name Registry; RFC 9110 | snapshot bertanggal (kewajiban §3.B) | data registry | Halaman registry dibaca pada riset (field registry: last updated **2026-11-02**) | #118 — dibekukan saat build (§3.B) |
| **Dataset .gitignore** | `github/gitignore` | commit terkunci (kewajiban §3.B) | **CC0-1.0** | README/repo primer dibaca pada riset (F21) | #123 — subset terkurasi, dibekukan saat build |

**Terverifikasi tapi TIDAK dipakai** (dicatat agar tidak diimpor tanpa alasan):

| Pustaka / jalur | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| `ua-parser-js` lini 2 | **2.0.11** | Lisensi **AGPL-3.0-or-later** (terverifikasi `npm view`, dicek ulang penulis spec) + model PRO — beban lisensi nyata untuk situs ini. **Dilarang mengutipnya sebagai MIT** (§5, Jebakan 1). Keputusan §7.1. |
| `ua-parser-js` lini 1 | 1.0.42 (MIT) | Lisensi bersih dan bundle kecil (20.457 B / 8.451 B Brotli), tetapi lini datanya lebih tua; kalah dari Bowser pada kesegaran data + API. Cadangan terdokumentasi, bukan v1. |
| TinyGo untuk #113/#114/#119/#122 | probe 0.45.0 | Gugur oleh angka probe (§3.A): membayar runtime + protokol worker + gerbang ukuran tanpa membeli kebenaran tambahan di wilayah parsing teks/aritmetika BigInt/DOM. |
| Modul Wasm `dev-schema` yang sudah terbit (Kategori 3) untuk #122 | `go.yaml.in/yaml/v4 v4.0.0` | Bukan drop-in reuse: kontrak `DevSchemaAction` (`src/lib/dev-pipeline/types.ts`) hanya mengekspos aksi konversi string→string YAML↔JSON — tidak ada aksi Compose, tidak ada AST yang dikembalikan (F17). Menambah aksi berarti memodifikasi worker/modul Kategori 3 dan memuat modul besar itu untuk satu tool, kalah telak dari parser JS lazy 27,5 KB Brotli. **Dilarang meng-couple Kategori 8 ke dev-schema** (§5, Jebakan 5). |

### D. Konteks platform Desember 2026 (dasar rekomendasi)

1. **BigInt membuat Wasm tidak perlu untuk aritmetika IP.** Alamat sebagai integer 32/128 bit, mask = `(1n << BigInt(hostBits)) - 1n` yang digeser, network = `addr & mask`, total = `1n << BigInt(bits - prefix)` — semua eksak di JS (F6). Probe TinyGo #113 (299.299 B / 75.216 B Brotli) dan #114 (186.500 B / 47.757 B Brotli) membuktikan jalur Wasm berjalan, tetapi tidak membeli apa pun di atas BigInt + DOM bitmap yang memang pekerjaan utamanya.
2. **Date adalah milidetik dan mengabaikan leap second.** ECMA-262: setiap hari dimodelkan tepat 86.400 detik; rentang sah Date **±8.640.000.000.000.000 ms** (±100.000.000 hari) (F7). Year 2038 adalah batas `time_t` 32-bit sistem lain, **bukan** batas Date (§5, Jebakan 10).
3. **Offset zona waktu adalah fungsi dari instant, bukan konstanta zona.** Probe Intl lokal: `America/New_York` −300 → −240 pada transisi Maret 2026 dan −240 → −300 pada transisi November 2026 (F9). Daftar zona dari `Intl.supportedValuesOf('timeZone')` pada runtime riset berisi **418** nama — **observasi runtime lokal, bukan janji jumlah zona di browser pengguna** (F8; §5, Jebakan 20). tzdb IANA terbaru yang ditemukan riset: **2026f** (28 Oktober 2026) (F10) — browser membawa salinan tzdb/ICU-nya sendiri, jadi UI yang jujur berkata "menggunakan database zona waktu browser Anda", bukan mengutip versi yang tidak dapat dibuktikan dari halaman.
4. **Temporal belum menjadi fondasi.** Data kompatibilitas yang ditemukan riset: native di Chrome/Edge dan Firefox, **belum di Safari stabil** per Desember 2026 (F26) — dan iOS memakai WebKit. Temporal hanya boleh menjadi peningkatan progresif ter-feature-detect dengan fallback Intl yang **identik hasilnya** pada fixture (§2 #116; versi minor persisnya UNVERIFIED U8).
5. **418 bukan status biasa, dan 104 belum stabil.** IANA mencantumkan 418 dan 306 sebagai **(Unused)**; RFC 9110 **§15.5.19** mencadangkan 418 (asalnya RFC 2324 HTCPCP, lelucon April Fools, diperluas RFC 7168) (F11). Kode **104** muncul di registry sebagai registrasi **provisional dengan kedaluwarsa tertera 13 November 2026** pada snapshot yang ditemukan riset — status finalnya **wajib dicek ulang tepat sebelum dataset #118 dibekukan** (UNVERIFIED U1, §6.B; kewajiban §3.B).
6. **UA modern adalah klaim yang dibekukan, bukan identitas.** Chromium UA Reduction membekukan minor/build/patch ke `0.0.0`, Android ke `10; K`, dan nilai platform desktop; User-Agent Client Hints adalah mekanisme Chromium dan `navigator.userAgentData` tidak tersedia universal di Firefox/Safari. Parser yang "mengoreksi" nilai beku menjadi versi OS/model nyata sedang **mengarang** (§2 #119).
7. **Compose→`docker run` adalah konversi semantik, bukan tekstual.** Compose Specification sendiri mengakui tidak semua atribut wajib didukung semua implementasi dan dukungan sebagian bersifat platform-dependent (F24); `docker run -d` adalah mode CLI, bukan properti berkas (F25). Interpolasi variabel, anchors, merge keys, profiles, dan konteks project adalah perilaku Compose yang tidak dimiliki parser YAML mentah — v1 menyatakan subset inputnya secara eksplisit (§2 #122).
8. **Satuan adalah wilayah kesalahan produk #121.** Prefiks SI adalah pangkat 10 dan tidak boleh dipakai untuk pangkat 2; prefiks biner IEC adalah Ki/Mi/Gi pangkat 2 (F20). Laju jaringan memakai bit/s desimal; ukuran berkas dari OS sering KiB/MiB. Tool wajib membiarkan pengguna memilih basis dan **menampilkan basis yang dipakai** di hasil.

---

## 2. Matriks Spesifikasi Detail 12 Tools (#113–#124)

Slug mengikuti konvensi registry (`kebab-case` bahasa Inggris singkat, konsisten dengan tool yang sudah live). Slug final diputuskan pada tahap adaptasi/perencanaan. Untuk setiap tool: desain interaktif dan desain mobile UX adalah **persyaratan mengikat** (§1.B.4–5), bukan saran. Pola halaman mengikuti ToolLayout yang berlaku: deskripsi ringkas di atas, workspace langsung, detail lengkap di bawah workspace.

### #113 — IPv4/IPv6 Subnet & CIDR Calculator

- **Tujuan.** Menghitung properti satu prefix (network, first, last, total, mask/wildcard) dan memvisualkan pembagian bit network/host — pengguna **melihat** bloknya, bukan hanya membaca tabel.
- **Engine.** JS + **BigInt** (modul `net-calc` bersama §3.B). Tebakan TinyGo master plan **gugur oleh probe**: subnet (netip + `math/big`) = **299.299 B mentah / 75.216 B Brotli** sesudah wasm-opt — berjalan, tetapi JS BigInt merepresentasikan hitungan /128 secara eksak (F6) dan pekerjaan produk utamanya adalah DOM bitmap.
- **Semantik yang mengikat.** Parser ketat: IPv4 menolak oktet >255; kebijakan leading-zero, embedded IPv4 di IPv6, dan zone ID (`fe80::1%eth0`) **belum diputuskan** — tercatat UNVERIFIED U10 dan wajib diputuskan tertulis sebelum implementasi (§7.6); sampai diputuskan, bentuk yang tidak jelas **ditolak dengan pesan**, bukan ditebak. Prefix sah 0–32 / 0–128. **Total alamat selalu ditampilkan**; "usable hosts" adalah interpretasi berlabel: konvensi total−2 hanya untuk IPv4 umum, dengan pengecualian nyata /31 point-to-point (RFC 3021) dan /32 host route dinyatakan. IPv6 **tidak punya broadcast** — alamat numerik terakhir blok disebut "last address", tidak pernah "broadcast address". Input host address di dalam prefix dinormalisasi secara transparan: UI menyatakan "prefix yang dimasukkan bukan network address; network-nya adalah …". Acuan: CIDR IPv4 RFC 4632; notasi prefix IPv6 RFC 4291 §2.3 (panjang sah sampai /128; dilarang mengasumsikan hanya /64).
- **Interaktif (desktop) — WAJIB.** **Bit-map utama**: 32 atau 128 blok bit; bit network berwarna kuat, bit host pucat. Boundary prefix **diseret pada ruler** di atas bitmap; setiap perubahan menganimasikan network address, mask, first/last, dan hitungan host. Panel hasil: network, first, last, total (string BigInt), mask/wildcard (IPv4), representasi biner/hex; salin per baris.
- **Mobile UX — WAJIB.** IPv6 **tidak** dirender sebagai 128 kotak kecil yang tak dapat disentuh: gunakan **8 grup hextet yang dapat diperluas**; ruler prefix tetap ≥44px tinggi (handle visual boleh kecil, area tangkap 44px). Non-drag: stepper −/+ prefix, slider penuh lebar, input numerik. Ketuk grup bit membuka inspector grup itu. Hasil split (bila masuk v1, §7.5) berupa kartu, bukan tabel lebar yang memaksa pinch.
- **Batas jujur.** Tool menghitung, bukan memindai (§1.B.1). Bila subnet splitter/VLSM masuk v1, batas jumlah subnet yang dirender wajib dinyatakan agar /0 tidak membekukan DOM (cakupan: §7.5).

### #114 — IP Address Range → CIDR Converter

- **Tujuan.** Mengurai dua endpoint arbitrer menjadi **dekomposisi CIDR minimal** yang tepat menutup interval — dan membuktikannya.
- **Engine.** JS + **BigInt** (modul `net-calc` bersama dengan #113). Tebakan TinyGo **gugur oleh probe**: range = **186.500 B / 47.757 B Brotli**; algoritme produksinya adalah aritmetika BigInt murni.
- **Algoritme yang mengikat.** Parse start/end sebagai BigInt dalam famili yang sama; tolak mixed-family dan end < start. Selama start ≤ end: ukuran blok terbesar dibatasi oleh **(a) alignment start** (trailing zero bits alamat) **dan (b) sisa jumlah alamat** `end − start + 1` (pangkat dua terbesar yang tidak melampauinya); keluarkan `start/prefix`, majukan start sebesar ukuran blok. Invariant wajib dibuktikan tes: gabungan blok **tepat menutup interval, tidak tumpang tindih, terurut** — termasuk vektor range satu alamat, range yang sudah CIDR, range lintas oktet/hextet, IPv6 /128, dan range yang menghasilkan banyak blok. Kata "minimal" dilarang tampil tanpa invariant ini (§5, Jebakan 7 pada laporan — greedy yang lupa alignment menghasilkan prefix yang network-nya bukan start).
- **Interaktif (desktop) — WAJIB.** **Timeline/range bar**: start dan end sebagai dua handle pada lintasan alamat konseptual skala log2 (bukan skala linear yang menyesatkan untuk IPv6); blok hasil muncul sebagai **segmen berwarna berurutan** yang lebarnya menganimasikan cakupan relatif. Ketuk segmen → detail blok (first/last/count) + tombol "buka di kalkulator" ke #113. Ringkasan: jumlah blok, total alamat (string BigInt), cakupan terverifikasi.
- **Mobile UX — WAJIB.** Input endpoint adalah jalur utama dan presisi (stepper per endpoint); handle adalah eksplorasi. Segmen hasil menjadi **daftar kartu vertikal**; timeline cukup untuk orientasi, bukan satu-satunya kontrol. Ringkasan sticky.
- **Batas jujur.** #113 mulai dari **satu prefix** → properti blok itu; #114 mulai dari **dua endpoint** → dekomposisi. Keduanya berbagi parser/aritmetika internal, **bukan** halaman dan bukan mode tersembunyi (§4.E).

### #115 — Unix Timestamp Converter

- **Tujuan.** Mengonversi antara timestamp epoch (detik/ms/µs/ns) dan tanggal/waktu yang dapat dibaca manusia, dua arah, dengan satuan yang **selalu eksplisit**.
- **Engine.** JS murni (`Date`; BigInt hanya untuk input di luar milidetik). Batas platform (F7): Date mengabaikan leap second dan rentangnya ±8.640.000.000.000.000 ms.
- **Semantik yang mengikat.** **Deteksi satuan adalah sumber kesalahan terbesar** dan diatur ketat: unit dipilih **eksplisit** oleh pengguna (detik/ms/µs/ns); tool boleh memberi **saran berbasis magnitudo** yang terlihat dan dapat dibatalkan — bukan konversi tebakan yang diam (§5, Jebakan 9 versi laporan). Untuk tampilan Date, µs dibagi 1000 dan ns dibagi 1.000.000; **sisa sub-ms ditampilkan sebagai presisi sumber**, bukan dibuang diam-diam. Nilai di luar rentang Date → tampilkan perhitungan epoch + pesan "di luar rentang Date", **bukan** `Invalid Date` telanjang. Nilai negatif (pra-1970) didukung. Pecahan detik pada input desimal diparse sebagai string/BigInt agar presisi tidak hilang sebelum konversi. Year 2038 boleh ditandai sebagai konteks historis sistem 32-bit bila timestamp melewatinya; **dilarang** menyatakan JS tidak dapat merepresentasikannya.
- **Interaktif (desktop) — WAJIB.** **Jam epoch hidup** (detik berjalan, ms berputar) + tombol "pakai sekarang". **Timeline horizontal** epoch → tanggal terpilih: playhead diseret untuk menggeser waktu secara kasar, input numerik/stepper untuk presisi — drag tidak pernah satu-satunya jalur. Kartu hasil sinkron: UTC ISO, waktu lokal, relatif ("dalam 3 hari" hanya bila aturan pembulatannya dinyatakan), unit lain, hari/tahun. Contoh terkurasi (0, 1.000.000.000, 1234567890, batas 2038, nilai negatif) sebagai chip yang mengisi + menganimasikan transisi.
- **Mobile UX — WAJIB.** Jam hidup sticky di atas; unit sebagai segmented control ≥44px; hasil sebagai kartu tumpuk; semua tombol ≥44px.
- **Batas jujur.** #115 mengonversi **instant/epoch**; pemetaan wall-clock antar zona adalah #116 (§4.B). `Date.parse` pada format ambigu lokal (`01/02/03`) dilarang tanpa label.

### #116 — World Timezone Converter & Overlap Finder

- **Tujuan.** Menjawab "instant/window yang sama terlihat jam berapa di zona lain, dan kapan jendela kerja semua peserta beririsan" — untuk **tanggal yang dipilih**, bukan selisih offset hari ini.
- **Engine.** JS + **Intl sebagai baseline**; **Temporal hanya sebagai peningkatan progresif** ter-feature-detect (`globalThis.Temporal`) dengan hasil fallback Intl yang identik pada fixture (keputusan §7.4; F26, U8). Daftar zona diambil dari **runtime pengguna** (`Intl.supportedValuesOf('timeZone')` bila tersedia) dengan fallback daftar terkurasi berlabel — angka 418 dari runtime riset **tidak pernah** ditampilkan sebagai konstanta (F8).
- **Algoritme overlap yang mengikat.** Untuk tanggal yang dipilih: (1) setiap peserta punya zona IANA + jendela kerja lokal; (2) enumerasi interval (5/15 menit) pada hari lokal peserta, konversi tiap waktu lokal kandidat ke instant UTC dengan **offset pada tanggal/instant itu**; (3) waktu lokal yang tidak ada (gap DST) ditandai tidak ada; waktu ambigu (fold) menghasilkan **dua instant** dan ditampilkan sebagai dua kemungkinan atau kebijakan eksplisit; (4) irisan = instant yang termasuk jendela semua peserta, ditampilkan kembali dalam zona masing-masing — bila irisan melewati tengah malam lokal, **tanggal per zona boleh berbeda dan harus ditampilkan**. Konversi lokal→UTC lewat Intl memerlukan iterasi koreksi wall-clock dengan verifikasi (gap/fold dapat menghasilkan 0 atau 2 solusi). **Dilarang** menghitung dengan satu offset tetap per zona untuk seluruh minggu/bulan, dan dilarang menyimpan zona sebagai singkatan ambigu (`EST`, `WIB`). Zona ganjil wajib benar: Lord Howe (geser 30 menit), Chatham/Kathmandu (offset 45 menit).
- **Interaktif (desktop) — WAJIB.** **Timeline 24 jam** untuk tanggal terpilih; setiap peserta adalah baris dengan jendela kerja yang **tepinya dapat diseret**; irisan tampil sebagai pita hijau yang menganimasikan perubahan. "Geser jam rapat": satu penanda instant diseret dan semua jam peserta bergerak sinkron. Peringatan transisi DST sebagai ikon + teks pada tanggal yang terkena ("New York maju 1 jam minggu ini") — bukan tooltip hover.
- **Mobile UX — WAJIB.** Alternatif drag: pemilih jam mulai/selesai dengan stepper 15-menit ≥44px. Timeline dapat digeser horizontal dengan snap, tetapi **ringkasan irisan dan kontrol waktu tetap sticky**; baris peserta menumpuk; daftar waktu numerik selalu tersedia.
- **Batas jujur.** UI menyatakan data zona berasal dari database zona waktu **browser pengguna** (§1.D.3). "Waktu terbaik" dilarang dijanjikan tanpa mendefinisikan jendela kerja dan tanggal. Batas terhadap #49 Cron di §4.B.

### #117 — Linux chmod Calculator

- **Tujuan.** Menghitung dan **mengajarkan** mode izin berkas/direktori — pedagogi visual, bukan sekadar konversi oktal.
- **Engine.** JS murni. State 12 bit.
- **Semantik yang mengikat.** Sembilan bit rwx untuk owner/group/other (r=4, w=2, x=1 per kelas); bit khusus: setuid **04000**, setgid **02000**, sticky **01000** (F18). Representasi simbolik menampilkan `s/S` pada posisi execute owner/group dan `t/T` pada other — **huruf kapital berarti bit khusus aktif tetapi execute pasangannya tidak aktif**; menampilkan `s` tanpa membedakan `S` adalah jebakan (§5). Makna direktori berbeda dari berkas dan wajib diajarkan terpisah: r = daftar nama, w (+x) = buat/hapus/rename entri, x = traverse; setgid pada direktori → entri baru mewarisi grup direktori; sticky pada direktori → delete/rename dibatasi pemilik entri/direktori/root; setuid pada direktori Linux tidak memberi efek berguna yang boleh dijanjikan. **umask bukan chmod**: bila v1 menyertakan pratinjau umask, rumusnya mode dasar **AND NOT umask** (kanonis: berkas 0666 & ~022 = 0644; direktori 0777 & ~022 = 0755) — dilarang mengajarkan "666 − 022" sebagai pengurangan. Parser simbolik (`u+rwx`, `go-w`, `a=`, salin kelas `g=u`, dan `X`) adalah fitur terpisah dari toggle: bila v1 tidak mengimplementasikan seluruh grammar, **subsetnya didaftarkan di UI/spek** — dilarang menerima string lalu menebak.
- **Interaktif (desktop) — WAJIB.** **Grid 3×3 toggle besar** berlabel r/w/x × owner/group/other; karakter berkas/direktori di panggung **berubah** saat bit berubah (kunci terbuka, pintu direktori dapat dimasuki, lencana eksekusi muncul); mode berkas vs direktori sebagai segmented control. Tiga toggle khusus terpisah dengan penjelasan kontekstual file/directory. Output oktal (3 dan 4 digit), string `ls -l`, dan perintah `chmod` — semuanya hidup **dua arah** (ketik oktal/simbolik menggerakkan grid). Preset (600 kunci privat, 644 berkas, 755 direktori/skrip, 2775 direktori berbagi, 1777 /tmp) sebagai kartu.
- **Mobile UX — WAJIB.** Grid tetap 3 kolom dengan sel ≥56px; output sticky bawah; tidak ada drag yang diperlukan.
- **Batas jujur.** 777 tidak pernah diajarkan sebagai "paling mudah". Makna w pada file dan direktori tidak boleh tertukar di penjelasan.

### #118 — HTTP Status Code & Header Reference Lookup

- **Tujuan.** Menjawab "apa arti kode/header ini?" dari **dataset statis terkurasi** — lookup referensi, bukan pemeriksaan live (§1.B.1, F27).
- **Engine & data.** JS + dataset statis yang **dibekukan saat build** dari IANA HTTP Status Code Registry + RFC 9110 (status) dan IANA HTTP Field Name Registry (field; halaman registry menyatakan last updated **2026-11-02**, dengan status permanent/provisional/deprecated/obsoleted per field) (F11, F12). Prosedur pembekuan — termasuk **cek ulang status 104** dan pencatatan tanggal + hash snapshot — adalah kewajiban §3.B/§7.3. Deskripsi pedagogis **ditulis dari spec referensinya**, bukan disalin dari MDN/blog (§5, Jebakan 3 versi laporan).
- **Semantik yang mengikat.** Kelas ditentukan digit pertama; kode tak dikenal diperlakukan menurut kelasnya (pola x00) sesuai RFC 9110. **103 Early Hints** adalah kode informasional nyata (RFC 8297). **418**: entri khusus berlabel persis **"dicadangkan / (Unused) — bukan status HTTP yang ditetapkan; 'I'm a teapot' berasal dari RFC lelucon"** (IANA `(Unused)`; RFC 9110 §15.5.19 mencadangkannya; asal RFC 2324, diperluas RFC 7168) — jangan dihilangkan (pengguna akan mencarinya), jangan didaftarkan sebagai status normal. **306** juga `(Unused)`; dilarang menghidupkan kembali "Switch Proxy". Penjelasan per kode dilarang mengarang di luar spec-nya (5xx = server gagal memenuhi permintaan yang tampaknya valid, menurut definisi kelas). Kode vendor/CDN tak terdaftar (mis. 520-an) **bukan IANA dan di luar v1**; bila suatu hari dimasukkan, namespace-nya terpisah dengan sumber per entri. Header: dataset v1 adalah **kurasi field yang umum + status registry-nya** — setiap entri membawa nama, arah (request/response/keduanya bila spec mendukung), status IANA, ringkasan fungsi dari spec referensinya, contoh nilai, dan jebakan umum. Jumlah field yang mendapat penjelasan pedagogis penuh adalah keputusan kurasi (UNVERIFIED U2) — **dilarang mengklaim "semua header"**. Header tak terdaftar yang nyata (mis. `X-*` aplikasi) tidak boleh dinyatakan "tidak valid" hanya karena tidak ada di registry. 401 adalah autentikasi belum valid/diperlukan — wilayah "sudah login tetapi dilarang" adalah 403; redirect 302 ≠ 307 (semantik metode/body berbeda).
- **Interaktif (desktop) — WAJIB.** **"Mesin status" visual**: ketik/tempel `HTTP/1.1 404 Not Found` atau angka pada dial 100–599 → kelas menyala, kartu kode terbuka, contoh respons/permintaan tampil. Penjelajah kelas sebagai **lima rel berwarna**; geser antar kode terkait (401↔403, 301↔302↔307↔308, 404↔410) dengan perbandingan berdampingan. Header explorer: kartu request/response yang dapat dibalik; cari berdasarkan nama/fungsi; filter status registry.
- **Mobile UX — WAJIB.** Dial menjadi stepper + input numerik besar; perbandingan menumpuk; pencarian sticky di atas; semua chip ≥44px.
- **Batas jujur.** #118 **dilarang menerima URL** lalu berpura-pura dapat memeriksa respons live. Batas terhadap #151 (menilai blok header tempelan), #171 (reachability terbatas), dan Web Server Config Auditor di §4.C. UI menampilkan tanggal snapshot dataset (§1.B.7).

### #119 — User-Agent String Parser

- **Tujuan.** Membedah string User-Agent yang diberikan pengguna menjadi browser/engine/OS/platform/kelas perangkat — **dengan bukti tokennya**, bukan tebakan percaya diri.
- **Engine & lisensi.** JS + **Bowser 2.15.1 (MIT)**, lazy hanya di halaman ini (bundle harness terukur 35.252 B min / 6.966 B Brotli; angka final diukur dari `dist`, §3.B). Tebakan TinyGo **gugur oleh probe**: regex kurasi 8 pola = **404.513 B / 107.971 B Brotli**, dan kebenaran jangka panjang regex sendiri adalah yang terburuk (setiap browser/device baru menjadi utang regex). **UAParser.js 2.0.11 = AGPL-3.0-or-later — dilarang dipakai dan dilarang dikutip sebagai MIT** (keputusan §7.1; §5, Jebakan 1). Nama paket + versi + lisensi dipin sebagai satu kesatuan.
- **Kebenaran data yang mengikat.** UA adalah **klaim klien, bukan identitas terverifikasi**; bot dapat memalsukannya — deteksi bot tidak pernah dinyatakan sebagai kepastian. Nilai yang dibekukan UA Reduction (minor/build/patch `0.0.0`, Android `10; K`, platform desktop beku) ditampilkan **apa adanya dengan lencana beku**; dilarang "mengoreksinya" menjadi versi OS/model nyata (§1.D.6). **Dilarang mengidentifikasi model ponsel dari `K`**; `Windows NT 10.0` juga dipakai Windows 11. Prioritas token mengikuti parser (token browser sebenarnya — `Edg/`, `OPR/`, `CriOS/`, `FxiOS/` — di atas token `Safari/` generik). Setiap klaim hasil menampilkan **token mentah yang menjadi buktinya** dan status keyakinan: terdeteksi / tidak ada token / tidak dikenal — "tidak dikenal" adalah hasil sah. Tool mengurai **string yang diberikan**, bukan diam-diam mencampur UA browser pengunjung; tombol "gunakan UA browser ini" terpisah dan eksplisit. Versi parser + tanggalnya ditampilkan (§1.B.7). Daftar bot/crawler di luar Bowser adalah dataset terpisah yang belum diputuskan (UNVERIFIED U12) — v1 hanya mengklaim hasil Bowser + token.
- **Interaktif (desktop) — WAJIB.** String UA ditempel ke **"meja bedah"**: token-token **diwarnai di tempat** (Mozilla/5.0, platform, engine, browser, device); ketuk token → penjelasan mengapa token itu bisa menyesatkan. Kartu hasil browser/engine/OS/device dengan **lencana bukti**; token beku diberi ikon pin + penjelasan. Contoh terkurasi (Chrome desktop/Android reduced, Safari iOS, Firefox, Edge, bot yang mengumumkan diri) sebagai chip.
- **Mobile UX — WAJIB.** Token stream membungkus sebagai chip yang dapat diketuk; hasil menumpuk; area tempel + tombol parse sticky; semua chip ≥44px.
- **Batas jujur.** Berbeda dari #118: #118 menjelaskan **field** `User-Agent`; #119 membedah **nilai string**-nya (§4.D).

### #120 — MAC Address Generator & Format Converter

- **Tujuan.** Menghasilkan alamat MAC lokal yang **benar bit-nya** untuk keperluan privat/virtual, dan mengonversi antar format penulisan dengan diagram bit yang hidup.
- **Engine.** JS murni + **WebCrypto** (`crypto.getRandomValues`). `Math.random` dilarang untuk alamat yang disajikan sebagai unik.
- **Semantik yang mengikat (EUI-48).** Enam oktet / 48 bit. Pada oktet pertama: bit least-significant **I/G** (0 = individual/unicast, 1 = group/multicast) dan bit berikutnya **U/L** (0 = universally administered, 1 = locally administered) (F19). Generator alamat privat/virtual yang benar: byte acak kriptografis, lalu oktet pertama dipaksa `(b & 0b11111100) | 0b10` — membersihkan multicast, menyalakan local; digit hex kedua hasil adalah 2/6/A/E. Generator **tidak boleh** menghasilkan alamat dengan OUI vendor nyata secara default (itu menyamar sebagai perangkat/vendor); mode "acak murni" bila ada wajib memperingatkan kemungkinan multicast/reserved/tabrak blok terdaftar. Alamat khusus dikenali converter sebagai khusus, bukan "vendor": broadcast `FF:FF:FF:FF:FF:FF`, multicast IPv4 `01:00:5E:…`, dan nol. Klaim "3 oktet pertama selalu vendor" **dilarang tanpa kualifikasi** — registri IEEE juga mengenal blok MA-M/MA-S berprefix lebih panjang, dan alamat lokal tidak punya vendor. Tool ini **bukan OUI lookup** — master plan hanya meminta generator + format converter; dilarang menjanjikan nama vendor tanpa dataset IEEE bertanggal.
- **Interaktif (desktop) — WAJIB.** **Enam ubin oktet**; ketuk ubin untuk mengedit hex; dua bit bendera divisualkan sebagai **saklar fisik pada oktet pertama**. Generator **menganimasikan enam oktet bergulir lalu berhenti**; semua format (colon/hyphen/dot-Cisco/plain) terisi sinkron. Converter menerima format campuran dan menormalisasi; bit I/G dan U/L menyala pada diagram.
- **Mobile UX — WAJIB.** Ubin 3×2 besar; **keypad hex kustom ≥44px** (bukan hanya keyboard sistem); tombol generate ≥48px; salin per format sticky.

### #121 — Bandwidth, Throughput & Download-Time Calculator

- **Tujuan.** Menghitung waktu unduh / laju minimum / jumlah data dari ukuran dan laju — dengan satuan yang **tidak pernah ambigu**.
- **Engine.** JS murni. Rumus waktu ideal: `waktu_detik = ukuran_byte × 8 / laju_bit_per_detik`.
- **Aturan satuan yang mengikat (F20).** 1 byte = 8 bit. Prefiks SI pangkat 10: kbit = 1.000 bit, Mbit = 1.000.000 bit, MB = 1.000.000 byte. Prefiks IEC pangkat 2: KiB = 1.024 byte, MiB = 1.048.576 byte, Mibit = 1.048.576 bit. Mbps adalah Mbit/s desimal — **dilarang memakai 1024 untuk Mbps** dan dilarang membagi Mbps dengan 10 "kira-kira" alih-alih 8. Pengguna memilih MB vs MiB secara eksplisit; **basis yang dipakai ditampilkan di hasil**; perbedaan MB/MiB dilarang disembunyikan di balik label "MB". Hasil adalah **batas bawah teoretis**, bukan janji: overhead protokol, enkripsi, retransmisi, Wi-Fi, server, dan bandwidth berbagi tidak dimodelkan oleh satu persentase universal. Slider efisiensi boleh ada **hanya** sebagai asumsi pengguna yang terlihat ("pakai 90% laju") — tidak ada preset efisiensi yang diklaim empiris (UNVERIFIED U14).
- **Interaktif (desktop) — WAJIB.** Berkas divisualkan sebagai **tangki/blok data dan pipa laju**; animasi pengisian menunjukkan progres pada laju terpilih (dapat dijeda; hormati `prefers-reduced-motion`). Slider ukuran dan laju **logaritmik** + input numerik presisi; unit sebagai segmented control besar (MB/MiB, Mbps/Mibit/s). **Balapan bar** perbandingan laju (10/50/100/1000 Mbps) yang selesai pada waktu relatif. Kalkulator **tiga arah**: ukuran+laju→waktu; waktu target→laju minimum; laju+waktu→jumlah data.
- **Mobile UX — WAJIB.** Kontrol utama bertumpuk; hasil waktu sticky; balapan menjadi daftar bar vertikal; semua kontrol ≥44px.

### #122 — Docker Compose → `docker run` Converter

- **Tujuan.** Menerjemahkan service Compose menjadi perintah `docker run` yang setara **sejauh padanannya memang ada** — dan melaporkan sisanya dengan nama dan alasan, bukan menghilangkannya.
- **Engine.** JS + parser YAML JS, lazy hanya di halaman ini. Tebakan TinyGo **gugur telak oleh probe**: YAML v4 + subset mapping = **1.344.682 B mentah / 334.378 B Brotli** — sebelum mapping penuh, validasi, dan UI. Kandidat: **`yaml` 2.9.1 (ISC)** sebagai kandidat utama riset (bundle `parse` 97.767 B / 27.483 B Brotli; API dokumen + perilaku YAML modern) dan **`js-yaml` 5.5.1 (MIT)** sebagai kandidat sah (47.085 B / 12.621 B Brotli). **Pilihan final TIDAK dikunci spek ini**: ia diputuskan oleh **fixture bake-off** pada tahap implementasi (anchors/aliases, merge keys, scalar ambigu, kebijakan multi-doc) — memilih dari reputasi/ingatan dilarang (UNVERIFIED U5; keputusan §7.2). Reuse modul Wasm dev-schema Kategori 3 **ditolak** (§1.C, F17).
- **Cakupan input v1 yang dinyatakan.** Satu berkas Compose; tanpa janji menyelesaikan `.env`/interpolasi host, `include`, extends/merge multi-file, atau konteks project. Compose Specification adalah **dokumen hidup** — spek ini memin perilaku field, bukan nomor versi yang ditebak (U3).
- **Mapping (kelas untuk diuji per field, bukan lisensi klaim).** Field berikut memiliki padanan langsung satu service → satu `docker run`, dengan caveat bentuk pendek/panjang dan quoting shell, dan **wajib dibuktikan per field terhadap Compose Specification + `docker run` reference pada tahap implementasi** (kelengkapan long-syntax per field: UNVERIFIED U4): `image`, `command`, `entrypoint`, `container_name` (→ `--name`), `hostname`, `domainname`, `mac_address`, `user`, `working_dir`, `ports`, `expose`, `volumes` (short + sebagian long), `tmpfs`, `environment`, `env_file`, `restart`, `dns`, `dns_search`, `dns_opt`, `extra_hosts`, `cap_add`, `cap_drop`, `devices`, `device_cgroup_rules`, `cgroup_parent`, `cpu_count`, `cpu_percent`, `cpu_shares`, `cpu_period`, `cpu_quota`, `cpus`, `cpuset`, `mem_limit`/`memswap_limit`/`mem_swappiness`/`mem_reservation` (dengan perbedaan nama Compose vs flag), `pids_limit`, `blkio_config` (parsial/kompleks), `ulimits`, `sysctls`, `privileged`, `read_only`, `init`, `runtime`, `isolation` (platform-specific), `ipc`, `pid`, `uts`, `network_mode`, `stop_signal`, `stop_grace_period`, `tty`, `stdin_open`, `labels`, `log_driver`/`logging`, `healthcheck` (→ rangkaian `--health-*`, bentuk test diterjemahkan hati-hati), `gpus`/`device_requests` (kompleks), `security_opt`, `storage_opt`, `volumes_from`, `links` (legacy), `external_links` (legacy), `shm_size`, `oom_kill_disable`, `oom_score_adj`, `group_add`.
- **Yang TIDAK punya padanan — wajib dilaporkan, tidak boleh hilang diam-diam.** (1) Multi-service & orkestrasi: `depends_on` (kondisi `service_started`/`service_healthy`/`service_completed_successfully`) — `docker run` tidak menunggu dependensi; output yang benar adalah beberapa perintah + catatan urutan/manual, atau penolakan mode "satu perintah". (2) `build` — memerlukan `docker build` terpisah + tag; dilarang mengganti build dengan image yang ditebak dari nama service. (3) Top-level `volumes`, `networks`, `configs`, `secrets` — memerlukan `docker volume create`/`docker network create`/mekanisme file/Swarm. (4) `deploy` — semantik orchestrator/Swarm; tidak diterjemahkan sebagai konsep. (5) `profiles` — aktivasi selektif Compose; bukan flag run. (6) `secrets`/`configs` — **dilarang mengubah secret menjadi `-e` atau bind volume tanpa peringatan keamanan besar**. (7) `include`, extends/fragments/merge multi-file, interpolasi & `.env` project. (8) `develop`/watch. (9) `pull_policy`, `credential_spec`. (10) `container_name` pada service berskala/replicas. (11) `ports`/`volumes` long syntax tertentu (nama/project-scoped networks, volume subpath/nocopy, bind `create_host_path`) — klasifikasikan **per bentuk**, bukan per nama field. (12) `healthcheck` test shell vs exec array — hanya diterjemahkan bila bentuknya jelas. (13) `command`/`entrypoint` string vs array — **quoting shell adalah fitur produk**: output memakai quoting yang aman dan konsisten; nilai berspasi/bertanda kutip tidak boleh pecah menjadi argumen lain. Field top-level `version:` pada Compose modern **obsolete** — dilaporkan sebagai diabaikan oleh spec modern, bukan diterjemahkan.
- **Kontrak output v1.** Mode default: **satu service terpilih → satu perintah**; service lain dapat dipilih. Mode "semua service": beberapa perintah, dengan prasyarat (network/volume) dan field tak didukung dicantumkan **sebelum** perintah. Panel cakupan selalu menampilkan tiga kelompok: **Diterjemahkan / Diterjemahkan sebagian dengan caveat / Tidak diterjemahkan (nama field + alasan)**. Bila kelompok ketiga tidak kosong, banner hasil **dilarang** berkata "setara penuh".
- **Interaktif (desktop) — WAJIB.** Editor Compose dan output run berdampingan; **menyorot field sumber menganimasikan flag hasil yang berasal darinya** (mapping line); ketuk baris output → lompat ke field YAML. Service picker sebagai chip; field tak didukung muncul sebagai kartu peringatan yang dapat diperluas, bukan toast. Toggle "tampilkan prasyarat" untuk network/volume; salin per service.
- **Mobile UX — WAJIB.** Editor dan output menjadi tab/accordion dengan tombol salin sticky; penyorotan mapping tetap bekerja lewat **ketuk** (bukan hover).

### #123 — .gitignore Generator

- **Tujuan.** Merakit berkas `.gitignore` dari template resmi terkurasi + pola kustom pengguna, dengan aturan penggabungan yang tidak merusak semantik gitignore.
- **Engine & data.** JS + **subset dataset yang dibundel saat build** dari repo primer **github/gitignore** — lisensi terverifikasi **CC0-1.0** (F21; mengutipnya sebagai MIT/Apache adalah jebakan, §5). Struktur resmi repo: root (bahasa/teknologi umum), `Global/` (editor/OS/tools), `community/` (khusus/versi lama). Prosedur pembekuan (kunci commit, hitung tree, simpan path sumber per template) adalah kewajiban §3.B/§7.5 — jumlah template total repo **tidak diklaim spek ini** (riset tidak menghitung tree primer pada commit terkunci; angka sekunder 312 adalah snapshot pihak lain — UNVERIFIED U6).
- **Aturan subset & penggabungan yang mengikat.** Subset dipilih dari template populer lintas bahasa/framework/editor/OS dan **selalu dilabeli "subset terkurasi dari github/gitignore"** — dilarang mengklaim "semua template resmi". Path sumber per template disimpan (`Node.gitignore`, `Global/macOS.gitignore`, dst.) agar atribusi dan audit mungkin. Gitignore bersifat **last-match-wins**: dedupe hanya boleh membuang baris non-negasi yang **persis sama** di dalam urutan yang dipertahankan; **negasi (`!`) tidak pernah dibuang oleh dedupe** (§5, Jebakan 15 versi laporan). Rekomendasi aman v1: gabung per bagian dengan header sumber; pola komentar/baris kosong dipertahankan demi audit.
- **Interaktif (desktop) — WAJIB.** **Papan template** sebagai kartu nama yang diketuk untuk memilih; urutan pilihan tampil sebagai "rak" yang dapat disusun ulang (tombol naik/turun jalur utama; drag opsional desktop). Pratinjau langsung **menyorot bagian yang berasal dari template yang diketuk**; penghitung pola dan duplikat yang dihapus tampil. Kolom pola kustom terpisah dengan validator dasar (leading slash, negasi, trailing slash direktori dijelaskan lewat contoh).
- **Mobile UX — WAJIB.** Pencarian sticky; kartu dua kolom ≥44px; rak pilihan menjadi bottom sheet; **unduh `.gitignore` adalah aksi utama sticky**, salin sekunder.
- **Batas jujur.** UI wajib memperingatkan: pola `.env` yang ditambahkan **tidak** membuat berkas yang sudah ter-track menjadi untracked.

### #124 — Robots.txt & Sitemap.xml Generator

- **Tujuan.** Membangun dua berkas well-known secara visual — dengan **simulator** yang membuktikan aturan robots bekerja dan **meter kapasitas** yang menjaga sitemap tetap sah.
- **Engine.** JS murni + serializer XML yang lolos escape.
- **Standar yang mengikat — robots.txt (RFC 9309, F22).** Robots Exclusion Protocol adalah Standards Track RFC 9309 (2022) dan **bukan mekanisme otorisasi/keamanan** — UI dilarang menyajikannya sebagai pengaman direktori sensitif. Model data: grup berisi satu/lebih baris `User-agent` diikuti rule `Allow`/`Disallow`; grup berakhir pada user-agent berikutnya/EOF. Pencocokan path memakai **longest match** menurut RFC; `*` dan `$` bermakna pola khusus. Grup untuk agen berbeda **dipertahankan terpisah** — menggabungkan semua agen ke `*` mengubah semantik. `Sitemap:` adalah record **non-standar yang luas dipakai** — dilabeli ekstensi, bukan bagian normatif inti RFC 9309. `Crawl-delay` bukan bagian RFC 9309 — bila ditawarkan, dilabeli ekstensi crawler tertentu. `Disallow: /` wajib memicu **peringatan keras**.
- **Standar yang mengikat — sitemap.xml (protokol sitemaps.org, F23).** Root `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`; tiap `<url>` wajib `<loc>` absolut; `<lastmod>` W3C Datetime; `<changefreq>`/`<priority>` adalah elemen protokol yang **dapat diabaikan mesin pencari** — UI dilarang menjanjikan efek ranking. **Batas keras per berkas: 50.000 URL dan 50 MB (52.428.800 byte) tidak terkompresi** — di atas itu generator **membagi** menjadi beberapa sitemap + sitemap index (juga dibatasi 50.000 entri/50 MB), bukan menghasilkan satu berkas tidak sah. URL wajib di-escape XML (`&` → `&amp;` dst.), UTF-8, dan semua URL dalam satu sitemap harus **satu host**. Validasi bersifat lokal terhadap aturan yang diimplementasikan — dilarang mengklaim "dijamin diterima Google". Batas jumlah URL input massal di UI (sebelum pagination/pemisahan) ditetapkan lewat uji performa pada implementasi (UNVERIFIED U13); batas protokolnya sendiri sudah terverifikasi.
- **Interaktif (desktop) — WAJIB.** Robots: **pembangun grup visual** — kartu agen dengan rule path sebagai chip tambah/hapus; **simulator path**: ketik `/admin/` dan lihat agen mana yang diizinkan/diblokir menurut longest-match, dengan jalur kecocokan disorot. Sitemap: daftar URL sebagai kartu yang dapat ditempel massal; duplikat, URL relatif, host campuran, dan URL >2.048 karakter **ditandai**; **meter kapasitas menganimasikan** jumlah URL/byte menuju batas dan pemisahan berkas divisualkan pada ambang batas. Pratinjau kode sinkron untuk kedua berkas.
- **Mobile UX — WAJIB.** Grup agen menjadi accordion; simulator tetap terlihat; unduh sticky; target chip/rule ≥44px.
- **Batas jujur.** Generator sitemap/robots **milik situs ini sendiri** (`scripts/generate-sitemap.mjs`) adalah infrastruktur build free-toolkits yang melayani registry situs ini — **bukan** engine tool publik untuk input arbitrer, dan tidak boleh dipakai sebagai engine #124 tanpa audit (§4.F).

---

## 3. Arsitektur

### A. Keputusan engine: 12/12 JS — TANPA modul Wasm baru, dan empat tebakan TinyGo gugur oleh probe/lisensi

Master plan menebak TinyGo untuk #113, #114, #119, #122 dan JS untuk delapan tool lain (F1). Verifikasi **membantah keempat tebakan TinyGo** — masing-masing oleh angka probe yang dieksekusi nyata dalam riset (TinyGo 0.45.0, Go 1.27.4; `tinygo build -target wasm -no-debug -opt=2` lalu `wasm-opt -Os` dengan resep gerbang repo, **bukan** `--all-features`; artefak di `probes/out/` pada direktori riset, ukurannya dihitung ulang penulis spec dan cocok):

| Tool | Tebakan master plan | Keputusan spek | Bukti penentu |
| :--- | :--- | :--- | :--- |
| #113 Subnet Calculator | TinyGo | **JS (BigInt)** ✗ DIBANTAH | Probe TinyGo 299.299 B / 75.216 B Brotli (F2); BigInt JS eksak untuk 2^128 (F6); pekerjaan utama adalah DOM bitmap |
| #114 Range → CIDR | TinyGo | **JS (BigInt)** ✗ DIBANTAH | Probe TinyGo 186.500 B / 47.757 B Brotli (F3); algoritme = aritmetika BigInt murni |
| #115 Timestamp | JS | **JS (`Date`)** ✓ | Batas ECMA-262 terverifikasi (F7) |
| #116 Timezone | JS | **JS (`Intl`; Temporal progresif)** ✓ | Probe Intl lokal: 418 zona runtime, offset NY berubah per instant (F8, F9); Temporal belum di Safari stabil (F26) |
| #117 chmod | JS | **JS murni** ✓ | State 12 bit; konstanta mode terverifikasi (F18) |
| #118 HTTP Reference | JS | **JS + dataset statis IANA/RFC** ✓ | Registry IANA adalah sumber kebenaran (F11, F12); live fetch dilarang oleh batas platform (F27) |
| #119 UA Parser | TinyGo | **JS (Bowser 2.15.1, MIT)** ✗ DIBANTAH | Probe TinyGo regex kurasi 404.513 B / 107.971 B Brotli (F4) vs Bowser 35.252 B / 6.966 B Brotli (F13); UAParser.js 2.x = AGPL (F14) |
| #120 MAC | JS | **JS (WebCrypto)** ✓ | Bit I/G & U/L terverifikasi (F19) |
| #121 Bandwidth | JS | **JS murni** ✓ | Risiko produk adalah satuan SI/IEC (F20), bukan performa |
| #122 Compose → run | TinyGo | **JS (parser YAML JS, bake-off U5)** ✗ DIBANTAH TELAK | Probe TinyGo YAML+subset = 1.344.682 B / 334.378 B Brotli (F5) vs `yaml` JS 97.767 B / 27.483 B Brotli (F15); dev-schema Wasm bukan drop-in (F17) |
| #123 .gitignore | JS | **JS + dataset subset CC0** ✓ | Lisensi repo terverifikasi CC0-1.0 (F21) |
| #124 Robots/Sitemap | JS | **JS murni** ✓ | RFC 9309 (F22) + batas protokol sitemap (F23) |

Probe adalah **bukti biaya platform**, bukan implementasi produksi dan bukan benchmark kecepatan — tidak ada klaim latency yang dibuat atau boleh dikutip dari angka-angka ini.

**Konsekuensi arsitektur:** tidak ada biaya build Wasm, tidak ada gerbang ukuran Wasm, tidak ada `wasm_exec.js` baru. Muatan lazy berarti hanya Bowser (#119) dan parser YAML (#122), masing-masing hanya di halamannya. CSP situs tidak berubah; tidak ada origin eksternal baru.

### B. Modul bersama, dataset & guardrail

- **Modul IP bersama** (`src/lib/net-calc/` — nama final di tahap perencanaan): satu parser + aritmetika BigInt untuk #113/#114 — parse IPv4/IPv6 (kebijakan bentuk input per §7.6), mask/network/first/last/total, dan dekomposisi interval #114, terkunci uji invariant (§3.C). Kedua tool berbagi **kode mesin**, bukan halaman (§4.E).
- **Modul waktu bersama** (`src/lib/time-pipeline/`): helper epoch #115 dan helper Intl #116 (offset per instant, iterasi lokal→UTC, enumerasi jendela) — **tanpa mencampur model instant dan wall-clock**: #115 bekerja pada instant/epoch, #116 pada wall-clock antar zona (§4.B).
- **Dataset #118 (dibekukan saat build, mengikat):** snapshot kedua registry IANA diunduh pada tahap implementasi, disimpan sebagai data statis di repo dengan **tanggal snapshot + hash berkas** tercatat; sebelum pembekuan, **status registrasi 104 dicek ulang** (U1) — bila registrasi sementaranya sudah kedaluwarsa/berubah, 104 tidak disajikan sebagai kode stabil. Deskripsi pedagogis ditulis dari RFC/referensi registry per entri. UI menampilkan tanggal snapshot. Jumlah entri final dihitung **dari berkas snapshot itu**, bukan dikutip dari riset (U1, U2).
- **Dataset #123 (dibekukan saat build, mengikat):** commit `github/gitignore` dikunci; tree pada commit itu **dihitung** (angka hasil hitungan + tanggal yang boleh diklaim — U6); subset dipilih per §7.5 dengan path sumber per template disimpan; berkas subset adalah artefak statis di repo dengan atribusi **CC0-1.0** + tautan repo sumber. Ukuran subset final diukur dari artefak final (U7).
- **Parser YAML #122:** satu chunk lazy di halaman #122; pilihan paket mengikuti hasil bake-off fixture (§7.2) dan dicatat sebagai keputusan implementasi beserta fixture-nya.
- **Komponen bersama:** pola hasil-bertiga (berhasil/sebagian/gagal dengan alasan), panel kode + tombol salin, chip preset, stepper ≥44px, dan pola bottom-sheet mobile dipakai ulang lintas tool kategori ini — konsistensi kontrol adalah fitur, dan setiap komponen wajib memenuhi kontrak sentuh §1.B.5.
- **Gate ukuran:** tidak ada gate Wasm. Gate JS kategori ini: chunk Bowser hanya di halaman #119, chunk parser YAML hanya di halaman #122. **Aturan ukur-dari-dist (mengikat, pola kategori sebelumnya):** ukuran graf produksi final per tool diukur dari `dist/` pada tahap implementasi dan dilaporkan; angka bundle harness di spek ini adalah bukti arah keputusan, bukan anggaran byte final.
- **Struktur direktori (mengikuti pola kategori lain):**
  - `src/lib/net-calc/` (parser + aritmetika IP BigInt bersama #113/#114)
  - `src/lib/time-pipeline/` (helper epoch + Intl/overlap)
  - `src/lib/devops-pipeline/` (mapping Compose #122, dataset loader #118/#123, generator #124 — nama final di perencanaan)
  - `src/data/` (snapshot dataset #118 bertanggal; subset gitignore #123 + manifes atribusi)
  - `src/components/network/` (bitmap bit, timeline zona/range, meja bedah token, panel cakupan — nama final di perencanaan)
  - Registry: 12 entri `src/content/tools/*.json` + entri `CATEGORY_INTROS` untuk "Jaringan, Sistem & DevOps" (slug `jaringan-sistem-devops`).
- **Kewajiban registry (tahap perencanaan/build, mengikat):** kategori ini memerlukan **12 pasangan `TOOL_GRADIENTS` yang berbeda satu sama lain** untuk #113–#124 plus pasangan gradien kategori. **Pemeriksaan tabrakan gradien adalah kewajiban eksplisit tahap perencanaan** — preseden kehati-hatiannya nyata dari audit final Kategori 7: repo membawa duplikat gradien lama yang diketahui (antara lain `base64-to-image` vs `merge-pdf`; kategori Matematika vs `exif-viewer`; kategori Kriptografi/Hash & Crypto vs `sha256-hash`; `exif-stripper` vs kategori Audio & Media; `ico-to-png` vs kategori Arsip). Perencanaan wajib memeriksa 12 pasangan baru terhadap **seluruh** pasangan yang sudah terdaftar dan melaporkan hasil pemeriksaannya; duplikat baru tidak boleh lolos diam-diam seperti preseden-preseden itu. Pasangan gradien **tidak dipilih di spek ini**.

### C. Strategi pengujian & quality gates (wajib lolos sebelum selesai)

- **Tes Node `net-calc`:** vektor subnet yang diketahui benar untuk IPv4/IPv6 (network/first/last/total sebagai string BigInt — termasuk total /0 IPv6 = 2^128 persis); kasus /31 dan /32 IPv4 (usable berlabel, bukan total−2 membabi buta); penolakan oktet >255 dan prefix di luar rentang; dekomposisi #114: invariant gabungan blok tepat menutup interval tanpa tumpang tindih dan terurut, pada vektor satu alamat, range-sudah-CIDR, lintas oktet/hextet, dan /128; penolakan mixed-family dan end < start.
- **Tes waktu:** #115 — konversi detik/ms/µs/ns dua arah pada vektor yang diketahui (termasuk 0, 1234567890, negatif, dan nilai di luar rentang Date yang menghasilkan pesan, bukan `Invalid Date`); sisa sub-ms tampil, tidak dibuang. #116 — fixture DST: offset `America/New_York` pada instant sebelum/sesudah transisi Maret dan November 2026 (F9); irisan jendela dua zona pada tanggal transisi; kasus fold menghasilkan dua instant/kebijakan eksplisit; kasus tanggal lokal berbeda per zona; hasil jalur Temporal (bila terdeteksi) **identik** dengan jalur Intl pada fixture yang sama.
- **Tes #117:** oktal↔simbolik dua arah termasuk `s/S` dan `t/T` (bit khusus aktif × execute mati); pratinjau umask bila ada: 0666 & ~022 = 0644 dan 0777 & ~022 = 0755; subset grammar simbolik yang diklaim diuji per bentuk, bentuk di luar subset ditolak dengan pesan.
- **Tes dataset #118:** setiap entri status tertelusur ke snapshot registry (kode + referensi cocok dengan berkas snapshot); 418 dan 306 berlabel `(Unused)`/dicadangkan; 103 hadir sebagai informasional; status 104 sesuai hasil cek ulang pembekuan (U1); tidak ada kode vendor/CDN di namespace IANA.
- **Tes #119:** fixture UA terkurasi (Chrome desktop, Chrome Android reduced — nilai beku tampil apa adanya, Safari iOS, Firefox, Edge dengan token `Edg/`, bot yang mengumumkan diri, string tak dikenal → "tidak dikenal" yang sah); setiap klaim hasil membawa token buktinya; UAParser.js tidak ada di graf dependensi.
- **Tes #120:** generator selalu menghasilkan I/G=0 dan U/L=1 (digit hex kedua ∈ {2,6,A,E}) pada sampel besar; converter mengenali broadcast/multicast/nol sebagai khusus; konversi antar format round-trip eksak.
- **Tes #121:** fixture satuan — 100 MB pada 100 Mbps = 8 detik; 100 MiB pada 100 Mbps ≠ 8 detik (basis tampil); 1pc… tidak berlaku di sini: yang diuji adalah SI pangkat 10 vs IEC pangkat 2 per besaran dan ketiga arah kalkulator konsisten (ukuran+laju→waktu→laju minimum kembali konsisten).
- **Tes #122:** fixture Compose per kelas — field terjemahkan menghasilkan flag yang diharapkan (termasuk quoting nilai berspasi/bertanda kutip); field tak berpadanan (`depends_on`, `build`, `secrets`, top-level `networks`/`volumes`, `deploy`, `profiles`) **muncul di panel "Tidak diterjemahkan" dengan alasan**, tidak pernah absen diam-diam; `version:` dilaporkan obsolete; banner "setara penuh" tidak muncul bila kelompok ketiga tidak kosong; bake-off parser (U5) dijalankan sebagai fixture yang sama terhadap kedua kandidat dan hasilnya dicatat.
- **Tes #123:** penggabungan mempertahankan urutan + negasi (fixture `*.log` + `!penting.log` → negasi bertahan dan tetap sesudah pola umumnya); dedupe hanya membuang duplikat non-negasi persis; setiap template di subset memiliki path sumber + atribusi CC0-1.0 di manifes.
- **Tes #124:** robots — simulator longest-match pada fixture grup multi-agen (agen berbeda tidak tergabung ke `*`); `Disallow: /` memicu peringatan; sitemap — escaping XML pada query string (`&` → `&amp;`), penolakan URL relatif dan host campuran, dan fixture 50.001 URL menghasilkan pemisahan + sitemap index, bukan satu berkas tidak sah.
- **Build hijau** (`npm run build`) dan **CDP smoke lewat jalur UI asli per tool**: 0 *console error*, 0 *external request*, beranda 0-Wasm dan 0 chunk Bowser/YAML.
- **Gerbang interaktif & mobile (khusus kategori ini, mengikat):** untuk setiap tool, screenshot review wajib menyertakan **keadaan terisi/berinteraksi** (bukan hanya halaman kosong) pada lebar mobile 390px **dan** desktop; audit `tests/responsive-audit.mjs` = 0 meluber pada 390px termasuk keadaan terisi; dan pemeriksaan manual bahwa setiap permukaan drag memiliki alternatif non-drag yang berfungsi serta semua handle/aksi berarea sentuh ≥44px. Tool yang hanya lulus sebagai form statis **tidak** memenuhi Definition of Done kategori ini (§1.B.4–5).

---

## 4. Resolusi Overlap dengan Tool yang Sudah Live

Prinsipnya sama dengan kategori sebelumnya: tool yang sudah live tidak diduplikasi; tool Kategori 8 melakukan hal yang **berbeda**, dan halaman-halamannya saling menautkan. Semua tool pembanding di bawah diperiksa dari registry repo (`src/content/tools/*.json`) pada tahap riset.

### A. #38 JSON ↔ YAML Converter (Kategori 3) vs #122

#38 (`json-yaml`) mengonversi **sintaks** YAML↔JSON. #122 mengonversi **semantik** Compose→CLI: ia memahami field Compose, memetakannya ke flag `docker run`, dan melaporkan yang tak berpadanan. Batas bersih: #38 tidak memahami Compose; #122 tidak menawarkan konversi YAML↔JSON umum. Jalur Wasm dev-schema milik #38 juga **bukan** engine #122 (§1.C, F17). Tautan silang opsional dari #122 ("lihat berkas ini sebagai JSON") ke #38.

### B. #49 Cron Parser & Jadwal Berikutnya (Kategori 3) vs #115/#116

#49 (`cron-parser`) menjawab "kapan ekspresi cron ini berjalan" dan sudah memakai zona waktu untuk jadwalnya. #115 mengonversi **instant/epoch** ↔ tanggal; #116 memetakan **wall-clock antar zona** dan mencari irisan jendela kerja. Tiga pekerjaan berbeda: tidak ada konverter timestamp di #49, tidak ada penjadwalan ekspresi di #115/#116, dan tidak ada pencari overlap di #49. Tautan silang: hasil #116 boleh menautkan "jadwalkan berulang" ke #49.

### C. #151 HTTP Security Headers Auditor & #171 Site Reachability Checker (Kategori 12) vs #118

| Aspek | Pemilik | Aturan |
| :--- | :--- | :--- |
| Arti kode status / field header (referensi) | **#118** | Dataset statis; **tidak menerima URL, tidak fetch** |
| Penilaian keamanan blok header **yang ditempel pengguna** (skor/temuan) | **#151** (`headers-audit`) | #118 tidak menilai header pengguna |
| Apakah situs menjawab dari browser ini (sinyal reachability terbatas, tanpa membaca status/header target) | **#171** (`site-reachability-checker`) | #118 tidak melakukan pemeriksaan live apa pun |
| Penilaian berkas konfigurasi web server | **Web Server Config Auditor** (Kategori 12) | Di luar wilayah #118 |

Tautan silang boleh ada (#118 → "audit header tempelanmu" ke #151); garisnya adalah **sumber data**: dataset vs artefak tempelan vs sinyal live terbatas (F27).

### D. #118 vs #119 (di dalam dan lintas kategori)

#118 menjelaskan **field** `User-Agent` sebagai entri referensi header. #119 membedah **nilai string** UA menjadi browser/engine/OS/perangkat dengan bukti token. Pekerjaan berbeda; #119 bukan mode #118 dan sebaliknya.

### E. Di dalam kategori sendiri: #113 vs #114

Pembagian ini **benar dan dipertahankan**: #113 mulai dari **satu prefix** → properti + visualisasi blok itu; #114 mulai dari **dua endpoint arbitrer** → dekomposisi minimal menjadi daftar CIDR. Keduanya berbagi parser/aritmetika IP internal (`net-calc`), **bukan** halaman dan bukan mode yang disembunyikan. #114 menawarkan "buka di kalkulator" per blok hasil ke #113; #113 tidak menelan dekomposisi range. Aturan yang sama berlaku bagi pasangan waktu: #115 (instant) dan #116 (wall-clock) adalah dua halaman dengan dua model yang tidak dicampur.

### F. Generator internal situs vs #124, dan #166 security.txt Generator vs #124

`scripts/generate-sitemap.mjs` adalah infrastruktur build free-toolkits: ia membangkitkan sitemap/robots **situs ini** dari registry-nya. #124 adalah tool publik untuk situs **pengguna** dengan input arbitrer (grup agen, simulator, pemisahan berkas). Tidak ada konflik, tetapi generator internal **tidak boleh dipakai sebagai engine #124 tanpa audit** — ia melayani registry situs ini, bukan input arbitrer. #166 security.txt Generator & Validator (`security-txt`) sama-sama menghasilkan berkas well-known, tetapi format dan standarnya berbeda (RFC 9116 vs RFC 9309/protokol sitemap) — bukan tumpang tindih.

---

## 5. Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada korpus lama rentan melakukan kesalahan pada titik-titik berikut. Semua poin ini berstatus **wajib dipatuhi**; faktanya menelusur ke register terverifikasi §6.A. Ke-20 jebakan ini dibawa dari register jebakan laporan riset.

### Jebakan 1: UAParser.js 2.x dikutip sebagai MIT

Salah untuk lini terbaru yang diperiksa: **2.0.11 adalah AGPL-3.0-or-later** (terverifikasi `npm view`, dicek ulang penulis spec); MIT adalah lini 1.x/0.7 tertentu. Versi dan lisensi tidak dapat dipisah — memin paket tanpa memin lisensinya sebagai satu kesatuan adalah pelanggaran spek.

### Jebakan 2: 418 diperlakukan sebagai status resmi biasa

Salah: IANA mencantumkannya **(Unused)** dan RFC 9110 §15.5.19 mencadangkannya. Asal leluconnya (RFC 2324 HTCPCP, diperluas RFC 7168) harus diceritakan agar pengguna tidak salah pakai — tampilkan sebagai entri khusus berlabel dicadangkan, jangan dihilangkan, jangan didaftarkan sebagai status normal.

### Jebakan 3: Mengarang kode dari daftar blog

Kode 5xx/4xx dari blog SEO — termasuk kode vendor/CDN tak terdaftar (mis. 520-an) — **bukan IANA** dan tidak boleh masuk dataset sebagai kode IANA. Setiap baris dataset #118 harus dapat ditelusur ke registry/RFC pada snapshot yang dibekukan.

### Jebakan 4: Field Compose yang hilang dianggap tidak penting

`depends_on`, `build`, `secrets`, top-level networks/volumes mengubah semantik. Hilang diam-diam = konversi palsu. Setiap field yang bentuknya tidak dipahami wajib masuk daftar "Tidak diterjemahkan" dengan alasan (§2 #122).

### Jebakan 5: Mengira dev-schema Wasm adalah library yang bisa dipanggil bebas

Kontrak `DevSchemaAction` hanya mengekspos aksi konversi string→string; tidak ada aksi Compose dan tidak ada AST yang dikembalikan. Reuse memerlukan perubahan modul/worker Kategori 3 dan membayar ukuran modul besar untuk satu tool. Kategori 8 tidak meng-couple ke dev-schema.

### Jebakan 6: BigInt diturunkan ke Number "untuk tampilan"

Jumlah alamat IPv6 dan endpoint harus tetap string/BigInt sampai dirender. `2 ** (128 - prefix)` dengan Number menghasilkan aproksimasi (`3.402823669209385e+38`) yang tampak seperti fakta — dilarang di #113/#114.

### Jebakan 7: Offset zona tetap

`Jakarta = New York + 12` hanya benar pada instant tertentu. DST dan perubahan politik membuat offset fungsi dari instant — offset diambil **per instant** dari Intl (§2 #116).

### Jebakan 8: Overlap dihitung dari tanggal lokal yang sama untuk semua peserta

Satu instant dapat jatuh pada tanggal lokal berbeda di zona berbeda. Irisan dihitung pada instant UTC dan ditampilkan kembali per zona **dengan tanggalnya masing-masing**.

### Jebakan 9: Deteksi satuan timestamp dari jumlah digit dianggap kebenaran

Magnitudo adalah heuristik **saran**, bukan fakta — 10 digit tidak selalu detik dalam semua konteks data. Unit dipilih eksplisit pengguna; saran terlihat dan dapat dibatalkan.

### Jebakan 10: Year 2038 disebut batas JavaScript Date

Salah; itu batas `time_t` 32-bit bertanda sistem lain (19 Januari 2038 03:14:07 UTC). Date sah sampai ±8.640.000.000.000.000 ms. 2038 boleh ditandai sebagai konteks, tidak boleh dinyatakan sebagai batas representasi JS.

### Jebakan 11: SI disamakan dengan 1024

Salah: SI pangkat 10; IEC pangkat 2. Mbps bukan Mibit/s, MB bukan MiB. Memakai 1024 untuk Mbps — atau membagi Mbps dengan 10 "kira-kira" alih-alih 8 — adalah bug satuan #121.

### Jebakan 12: MAC lokal yang multicast

Generator alamat privat/virtual harus memaksa **I/G=0 dan U/L=1** pada oktet pertama (`(b & 0b11111100) | 0b10`). Menghasilkan multicast lalu menyebutnya alamat perangkat adalah kegagalan semantik #120 — dan bitnya tertukar bila urutan bit/digit hex tidak hati-hati.

### Jebakan 13: "Tiga oktet pertama selalu vendor"

MA-M/MA-S (prefix IEEE lebih panjang) dan alamat lokal membuat klaim itu terlalu luas. UI #120 mengkualifikasikannya, dan tool tidak menjanjikan OUI lookup tanpa dataset.

### Jebakan 14: Lisensi gitignore disalin sebagai "MIT"

Yang terverifikasi dari repo primer adalah **CC0-1.0**. Atribusi #123 menyebut CC0-1.0 + repo sumber; mengutip lisensi lain dari ingatan adalah pelanggaran.

### Jebakan 15: Dedupe gitignore membuang negasi

Gitignore bersifat last-match-wins: membuang `!penting.log` sesudah `*.log` mengubah makna berkas. Dedupe hanya membuang baris non-negasi yang persis sama, urutan dipertahankan.

### Jebakan 16: robots.txt disajikan sebagai keamanan

RFC 9309 sendiri membedakan exclusion protocol dari otorisasi. robots.txt bukan pengaman direktori sensitif, dan UI #124 dilarang menyajikannya demikian.

### Jebakan 17: Sitemap besar dalam satu berkas

50.000 URL / 50 MB (52.428.800 byte) tidak terkompresi adalah **batas keras protokol**. Melampauinya berarti membagi menjadi beberapa sitemap + sitemap index — bukan satu berkas tidak sah yang "semoga diterima".

### Jebakan 18: chmod simbolik dianggap selesai hanya dengan toggle

Grammar simbolik (`u+rwx`, `go-w`, `a=`, `g=u`, `X`) memiliki semantik sendiri. Klaim dukungan dibatasi pada subset yang benar-benar diimplementasikan dan didaftarkan; string di luar subset ditolak dengan pesan, bukan ditebak.

### Jebakan 19: Live network checking menyelinap masuk

Tidak ada ping, port scan, atau header fetch dalam kategori ini. Keputusan tanpa proxy dan batas SOP Kategori 12 tetap berlaku (F27); #118 adalah referensi statis dan #113/#114 hanya menghitung.

### Jebakan 20: Jumlah zona Intl lokal (418) dikutip sebagai jumlah zona semua browser

418 adalah observasi runtime riset (Node/ICU lokal), bukan konstanta web. Daftar zona diambil dari runtime pengguna; angka itu tidak tampil di UI sebagai fakta platform.

---

## 6. Lampiran Verifikasi

### A. Metode & register fakta terverifikasi

Seluruh klaim di dokumen ini menelusur ke laporan riset `research_notes/kategori-8-jaringan-sistem-devops-20261208/report.md`, diverifikasi **8 Desember 2026** dengan metode: "Registry" = `npm view` nyata; "Registry IANA" = halaman registry dibaca langsung; "Probe" = build TinyGo→Wasm nyata dan bundle esbuild lokal yang dieksekusi dalam riset (artefak di `probes/` dan `jsprobe/` pada direktori riset); "Primer" = RFC/ECMA-262/dokumen proyek. Penulis spec **mengecek ulang secara independen**: lisensi/versi Bowser, kedua lini UAParser.js, `yaml`, `js-yaml` via `npm view`; ukuran mentah + Brotli keempat artefak probe dan keempat bundle JS dari berkasnya — **semua cocok dengan laporan**.

| # | Fakta | Sumber primer |
| :--- | :--- | :--- |
| F1 | Master plan menebak TinyGo untuk #113, #114, #119, #122 dan JS untuk delapan tool lain | `docs/plans/MASTER-171-TOOLS.md` §8, dibaca langsung |
| F2 | Probe TinyGo subnet (netip+BigInt) = 299.299 B mentah / 75.216 B Brotli sesudah wasm-opt | Build lokal TinyGo 0.45.0, `probes/out/subnet.wasm` (dihitung ulang penulis spec) |
| F3 | Probe TinyGo range = 186.500 B / 47.757 B Brotli | Build lokal, `probes/out/range.wasm` (dihitung ulang) |
| F4 | Probe TinyGo UA regex kurasi (8 pola) = 404.513 B / 107.971 B Brotli | Build lokal, `probes/out/ua.wasm` (dihitung ulang) |
| F5 | Probe TinyGo Compose subset + YAML v4 = 1.344.682 B / 334.378 B Brotli | Build lokal, `probes/out/compose.wasm` (dihitung ulang) |
| F6 | BigInt JS menyatakan 2^128 secara eksak sebagai string; Number hanya aproksimasi | Evaluasi Node lokal pada riset |
| F7 | ECMA-262: Date mengabaikan leap second; rentang ±8.640.000.000.000.000 ms / ±100.000.000 hari | ECMA-262, Date/Time Values |
| F8 | `Intl.supportedValuesOf('timeZone')` pada Node/ICU lokal mengembalikan 418 nama — observasi runtime, bukan konstanta lintas browser | Evaluasi runtime lokal |
| F9 | Offset `America/New_York` berubah −300→−240 pada 2026-03-08 dan −240→−300 pada 2026-11-01 dalam probe Intl lokal | Evaluasi runtime lokal dengan formatToParts |
| F10 | tzdb IANA rilis 2026f diumumkan 28 Oktober 2026; browser pengguna membawa tzdb/ICU-nya sendiri | Feed/pengumuman tz-announce IANA |
| F11 | Registry status HTTP IANA memuat 103 dari RFC 8297, 306 dan 418 sebagai (Unused), RFC 9110 sebagai referensi inti | IANA HTTP Status Code Registry |
| F12 | Registry field HTTP IANA menyatakan last updated 2026-11-02 dan membawa status per field | IANA HTTP Field Name Registry |
| F13 | Bowser npm 2.15.1 berlisensi MIT; bundle harness lokal 35.252 B / 6.966 B Brotli | `npm view bowser` (dicek ulang) + bundle esbuild lokal (dihitung ulang) |
| F14 | UAParser.js 2.0.11 berlisensi AGPL-3.0-or-later; 1.0.42 berlisensi MIT | `npm view ua-parser-js` dan `ua-parser-js@1.0.42` (dicek ulang) |
| F15 | `yaml` npm 2.9.1 berlisensi ISC, unpacked 686.297 B; bundle `parse` lokal 97.767 B / 27.483 B Brotli | `npm view yaml` (dicek ulang) + bundle esbuild lokal (dihitung ulang) |
| F16 | `js-yaml` npm 5.5.1 berlisensi MIT; bundle `load` lokal 47.085 B / 12.621 B Brotli | `npm view js-yaml` (dicek ulang) + bundle esbuild lokal (dihitung ulang) |
| F17 | Repo sudah memakai `go.yaml.in/yaml/v4 v4.0.0` pada devschema, tetapi kontrak pipeline hanya mengekspos aksi konversi YAML↔JSON | `wasm/go.mod`, `wasm/pkg/devschema/yaml_ops.go`, `src/lib/dev-pipeline/types.ts` dibaca langsung |
| F18 | Bit khusus chmod: setuid 04000, setgid 02000, sticky 01000 | Linux man-pages (chmod.2) |
| F19 | EUI-48 memakai bit I/G dan U/L pada oktet pertama; I/G adalah bit least-significant dan U/L bit berikutnya | Struktur IEEE 802/EUI-48 dari materi IEEE RA dan referensi MAC |
| F20 | Prefiks SI merujuk pangkat 10 dan tidak boleh dipakai untuk pangkat 2; prefiks biner IEC adalah Ki/Mi/Gi | BIPM SI Brochure / IEC binary prefixes |
| F21 | Repo github/gitignore menyatakan lisensi CC0-1.0 dan struktur root/Global/community | README/repo github/gitignore |
| F22 | RFC 9309 adalah Robots Exclusion Protocol Standards Track; grup user-agent + rules adalah model datanya, dan rules bukan otorisasi akses | RFC 9309 |
| F23 | Protokol sitemap membatasi satu berkas pada 50.000 URL dan 50 MB (52.428.800 byte) tidak terkompresi; sitemap index dipakai untuk melampauinya | sitemaps.org FAQ/protocol + Google Search Central |
| F24 | Compose Specification mengakui tidak semua atribut wajib didukung semua implementasi dan dukungan sebagian bersifat platform-dependent | Compose Specification (spec.md) |
| F25 | `docker run -d` adalah mode detach pada CLI, bukan properti berkas Compose; field file dan perilaku CLI tidak berkorespondensi satu-satu secara umum | Docker `docker run` reference + Compose Specification |
| F26 | Temporal belum tersedia di Safari stabil menurut data kompatibilitas yang ditemukan pada Desember 2026, sementara Chrome/Firefox sudah men-ship-nya | MDN BCD sebagaimana dirangkum sumber kompatibilitas Des 2026 |
| F27 | Browser cross-origin tidak memberi akses umum ke status/header/body target; Kategori 12 menyelesaikannya sebagai batas SOP/CORS | Laporan riset Kategori 12 yang dirujuk tugas |

### B. Daftar UNVERIFIED (tidak boleh dikutip sebagai fakta)

Empat belas butir berikut dibawa **utuh** dari register UNVERIFIED laporan riset (U1–U14). Tidak satu pun boleh dipromosikan menjadi klaim desain, angka UI, atau teks pemasaran tanpa verifikasi tersendiri yang tercatat.

| # | Item | Mengapa belum terbukti | Tindakan aman |
| :--- | :--- | :--- | :--- |
| U1 | Jumlah entri persis dataset status HTTP pada hari pembekuan implementasi, termasuk status final registrasi sementara 104 (pada snapshot riset: registrasi provisional dengan kedaluwarsa tertera 13 November 2026) | Registry hidup dan berubah; riset membaca registry tetapi tidak membekukan CSV mesin pada commit dataset | Unduh/snapshot registry pada implementasi, hitung dari berkas itu, simpan tanggal + hash; **cek ulang status 104 tepat sebelum pembekuan** — kewajiban §3.B/§7.3 |
| U2 | Jumlah field IANA yang akan memiliki penjelasan pedagogis penuh di #118 | Registry field besar dan deskripsi bukan bagian registry; cakupan kurasi adalah keputusan produk | Spek menetapkan daftar kurasi eksplisit; jangan klaim "semua header" |
| U3 | Versi rilis Docker Compose CLI terbaru dan nomor versi formal Compose Specification pada hari implementasi | Spec adalah dokumen hidup; nomor tool dan spec tidak sama dan riset tidak menemukan satu nomor spec tunggal yang aman dikutip | Sebut "Compose Specification (dokumen hidup, diakses [tanggal])" dan pin perilaku field, bukan nomor yang ditebak |
| U4 | Kelengkapan mapping setiap long-syntax Compose per field | Memerlukan fixture field-per-field terhadap spec + Docker CLI; riset mengklasifikasikan kelas mapping, bukan membuktikan semua bentuk | Implementasi wajib tabel fixture dan daftar unsupported yang dihasilkan dari kegagalan eksplisit |
| U5 | Apakah `yaml` atau `js-yaml` menangani seluruh subset Compose v1 dengan lebih setia (anchors, merge keys, scalar ambigu, tag) | Keduanya belum diuji fixture Compose yang sama dalam riset ini | Fixture bake-off diperintahkan spek ini (§7.2); jangan mengunci dari reputasi |
| U6 | Jumlah template github/gitignore pada commit yang akan dibundel | Riset tidak menghitung tree primer pada commit terkunci; angka sekunder 312 adalah snapshot pihak lain | Kunci commit, hitung tree, tulis angka hasil hitungan + tanggal |
| U7 | Ukuran subset gitignore final dan daftar template populer final | Keputusan kurasi produk + ukuran isi per template belum dibundel/diukur | Ukur dari artefak final; labeli subset |
| U8 | Dukungan Temporal per versi browser minor dan tanggal Safari stabil berubah | Data kompatibilitas bergerak; riset menemukan status Des 2026 dari ringkasan BCD, bukan pengujian perangkat | Feature-detect; jangan hard-code janji versi di UI |
| U9 | Jumlah zona dan perilaku Intl pada browser pengguna akhir | Bergantung ICU/tzdb browser/OS; angka 418 hanya runtime riset | Ambil daftar dari runtime; uji fixture DST pada browser target saat implementasi |
| U10 | Kebijakan embedded IPv4 di IPv6, zone ID, dan bentuk input IP non-kanonis untuk v1 | Itu keputusan cakupan produk yang belum diambil pemilik/spec | Spek memilih dan menuliskan penolakan/penerimaan per bentuk — diatur sebagai keputusan kerja §7.6 |
| U11 | Apakah #113 v1 menyertakan subnet splitter, VLSM, atau supernet aggregation | Master plan hanya menamai calculator; fitur tambahan mengubah risiko DOM/kompleksitas | Penulis spec memutuskan cakupan — diatur sebagai keputusan kerja §7.5 |
| U12 | Daftar bot/crawler yang akan dikenali #119 di luar Bowser | Memerlukan dataset dan kebijakan pemeliharaan tersendiri | V1 hanya klaim hasil Bowser + token; overlay bot adalah keputusan spec terpisah |
| U13 | Batas jumlah URL input massal #124 sebelum pemisahan/pagination UI | Bergantung performa DOM dan keputusan UX implementasi | Tetapkan lewat uji performa; batas protokolnya sendiri sudah terverifikasi (F23) |
| U14 | Arti "throughput efektif" bila #121 menawarkan preset efisiensi | Tidak ada persentase overhead universal yang terverifikasi | Hanya slider asumsi pengguna yang terlihat; tidak ada preset yang diklaim empiris |

---

## 7. Keputusan Pemilik (diadopsi sebagai keputusan kerja)

Butir-butir berikut berasal dari rekomendasi laporan riset. Mengikuti pola proyek yang berlaku, semuanya **diadopsi sebagai keputusan kerja** — berlaku untuk perencanaan dan implementasi sampai pemilik (Aris) mengarahkannya lain. Setiap keputusan mencatat rasionalnya agar dapat diarahkan ulang dengan informasi penuh.

### 7.1 Parser UA #119: Bowser 2.15.1 (MIT) — UAParser.js ditolak atas dasar lisensi

**Keputusan:** #119 memakai **Bowser 2.15.1 (MIT)**. **UAParser.js lini 2 (2.0.11) ditolak**: lisensinya **AGPL-3.0-or-later** terverifikasi registry — copyleft kuat plus model PRO adalah beban lisensi nyata untuk situs client-side yang didistribusikan publik ini, dan mengutipnya sebagai MIT (kebiasaan banyak halaman sekunder yang tertinggal) adalah kesalahan faktual (Jebakan 1). Lini 1.0.42 (MIT) bersih secara lisensi tetapi datanya lebih tua dan kalah dari Bowser pada kesegaran + API; ia dicatat sebagai cadangan terdokumentasi, bukan pilihan v1. Regex kurasi sendiri ditolak sebagai parser utama: probe TinyGo-nya saja 404.513 B / 107.971 B Brotli untuk 8 pola, dan utang pemeliharaan tokennya tak berujung; overlay bot/token di luar Bowser adalah keputusan terpisah (U12), bukan v1.

### 7.2 Parser YAML #122: bake-off `yaml` vs `js-yaml` adalah kewajiban tahap implementasi — TIDAK dikunci di spek ini

**Keputusan:** Spek ini **sengaja tidak mengunci** parser YAML #122. Kandidat utama riset adalah `yaml` 2.9.1 (ISC; API dokumen + perilaku YAML modern; bundle `parse` 97.767 B / 27.483 B Brotli); `js-yaml` 5.5.1 (MIT; 47.085 B / 12.621 B Brotli) adalah kandidat sah yang lebih kecil. Karena kesetiaan terhadap subset Compose v1 (anchors/aliases, merge keys, scalar ambigu, tag, kebijakan multi-doc) **belum diuji pada fixture yang sama** (U5), pilihan final diputuskan oleh **fixture bake-off pada tahap implementasi**: fixture Compose yang sama dijalankan ke kedua kandidat, hasil + kegagalannya dicatat, dan keputusan beserta fixture-nya menjadi artefak uji — bukan prose. Memilih dari reputasi atau ukuran saja dilarang; bila keduanya setara pada fixture, kandidat yang lebih kecil (`js-yaml`) yang menang.

### 7.3 Pembekuan dataset #118: snapshot IANA bertanggal + hash, dengan cek ulang 104 sebagai langkah wajib

**Keputusan:** Dataset #118 dibekukan pada tahap implementasi dengan prosedur: (1) unduh snapshot kedua registry IANA (status + field) pada hari pembekuan; (2) **cek ulang status registrasi 104 pada snapshot itu** — registrasi provisionalnya pada snapshot riset berkedaluwarsa tertera 13 November 2026, jadi status finalnya pada hari pembekuan menentukan perlakuannya: bila sudah kedaluwarsa/berubah status, 104 **tidak disajikan sebagai kode stabil** (paling jauh sebagai entri historis berlabel, mengikuti perlakuan 418/306); (3) hitung jumlah entri **dari berkas snapshot**, simpan tanggal + hash berkas di repo; (4) UI menampilkan tanggal snapshot. **Rasional:** registry adalah sumber hidup; satu-satunya angka dataset yang boleh diklaim adalah angka hasil hitungan dari berkas yang benar-benar dibundel (U1, U2).

### 7.4 Temporal di #116: peningkatan progresif saja, tidak pernah fondasi

**Keputusan:** Baseline #116 adalah **Intl**. Temporal hanya boleh dipakai bila `globalThis.Temporal` terdeteksi, dan hanya bila hasil jalur Temporal **identik** dengan jalur Intl pada fixture DST/overlap yang sama (§3.C); bila tidak identik, jalur Temporal tidak dipakai. **Rasional:** Temporal belum tersedia di Safari stabil per data kompatibilitas Desember 2026 (F26) dan iOS memakai WebKit — menjadikannya fondasi akan mengecualikan seluruh pengguna iOS. Janji versi browser minor tidak ditulis di UI (U8).

### 7.5 Cakupan #113 dan #123: splitter #113 ditunda dari v1; subset #123 terkurasi dan terprosedur

**Keputusan (dua bagian):** (a) **#113 v1 adalah kalkulator prefix murni** — subnet splitter, VLSM, dan supernet aggregation **tidak masuk v1** (U11). Rasional: master plan hanya menamai calculator; splitter mengubah risiko DOM secara kualitatif (render ribuan subnet dari /0) dan merupakan sistem kedua yang layak jadi penambahan terpisah bila pemilik menginginkan. Penundaan ini mengikat UI/deskripsi: tidak boleh ada janji splitter di v1. (b) **Subset #123 dipilih pada tahap implementasi dengan prosedur §3.B**: kunci commit github/gitignore, hitung tree-nya, pilih template populer lintas bahasa/framework/editor/OS, simpan path sumber per template, dan labeli hasil sebagai "subset terkurasi" dengan atribusi CC0-1.0. Daftar final + ukuran final adalah artefak implementasi terukur (U6, U7), bukan angka yang dikutip dari sumber sekunder.

### 7.6 Kebijakan bentuk input IP #113/#114: ketat, tertulis, dan menolak yang ambigu

**Keputusan:** Menjawab U10 untuk v1: parser `net-calc` **menerima** IPv4 dotted-quad kanonis dan IPv6 kanonis termasuk kompresi `::`; **menolak dengan pesan eksplisit**: oktet >255, prefix di luar rentang, **zone ID** (`%eth0` — alamat link-local ber-zone adalah konsep antarmuka host, bukan alamat yang dapat dihitung tool ini), dan bentuk non-kanonis ambigu termasuk **leading zero pada oktet IPv4** (ambiguitas oktal historis). **Embedded IPv4 di IPv6** (`::ffff:192.0.2.1`) diterima hanya bila tahap implementasi membuktikan representasi + tampilannya tidak ambigu (keluarga ditampilkan sebagai IPv6, nilai embedded ditampilkan apa adanya); bila pembuktian itu tidak bersih, bentuk ini ikut ditolak dengan pesan — keputusan cabangnya dicatat pada tahap perencanaan. **Rasional:** parser yang menebak diam-diam adalah sumber bug subnet yang paling umum; penolakan berpesan adalah perilaku yang dapat diuji dan diajarkan, tebakan tidak.
