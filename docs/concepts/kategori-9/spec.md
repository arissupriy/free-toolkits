# free-toolkits — Spesifikasi Produksi Kategori 9: Matematika, Statistik & Konversi (10 Tools)

Dokumen ini merupakan spesifikasi teknis **tanpa asumsi** berbasis riset teknis terbaru per **Desember 2026**. Seluruh klaim yang memikul beban di dokumen ini menelusur ke register fakta terverifikasi pada laporan riset `research_notes/kategori-9-matematika-statistik-konversi-20261209/report.md` (verifikasi ke registry npm nyata, dokumentasi resmi penerbit/standar, **lima probe build TinyGo→Wasm yang dieksekusi nyata**, bundle JS pembanding yang dibundel lokal dengan esbuild lalu diukur mentah + Brotli, dan **dua implementasi referensi JS yang dijalankan dan diverifikasi di Node**), yang dilakukan **9 Desember 2026**. Dokumen ini disusun sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 10 alat Kategori 9 (#125–#134) secara presisi dan bebas halusinasi.

Verifikasi penulis spec (9 Desember 2026) **mengonfirmasi** angka-angka beban riset, tidak mengoreksinya: (1) **CVE-2025-12735** (eksekusi kode arbitrer via objek konteks ke `evaluate()`, CWE-94, CVSS 9.8, GHSA-jc85-fpwf-qm7x) dan **CVE-2025-13204** (prototype pollution → eksekusi kode, CWE-1321, CVSS 9.8) **benar ada dan benar mengenai paket `expr-eval`** — dikonfirmasi dari catatan NVD/advisory GitHub dan daftar CVE terbitan CERT/CC (VU#263614); (2) `mathjs` = **15.3.0, Apache-2.0**, `decimal.js` = **10.6.0, MIT**, `expr-eval` = 2.0.2, MIT, registry terakhir diubah **2022-06-17** — dicek ulang via `npm view`; (3) ukuran mentah + Brotli **kelima artefak probe** (`probes/out/*.wasm`) dan **keenam bundle JS** (`jsprobe/out-*.js`) dihitung ulang dari berkasnya dan **cocok byte-for-byte** dengan laporan (termasuk parser referensi tulisan tangan 1.256 B / 535 B Brotli dan bundle statistik+determinan+konversi basis 1.508 B / 776 B Brotli). Semua butir yang oleh riset ditandai **UNVERIFIED** (register U1–U10) dibawa utuh ke §6.B dokumen ini dan **tidak boleh dikutip sebagai fakta** oleh siapa pun yang mengimplementasikan spek ini.

---

## 1. Overview, Prinsip & Stack Terverifikasi

### A. Posisi kategori

Kategori 9 adalah **Matematika, Statistik & Konversi** (#125–#134, 10 tools): kalkulator ekspresi ilmiah (#125), konversi basis bilangan (#126), visualisasi floating-point IEEE 754 (#127), kalkulator matriks (#128), statistik deskriptif (#129), kalkulator persen/perubahan/rasio (#130), konverter satuan umum (#131), selisih tanggal/hari kerja/usia (#132), konversi angka Romawi (#133), serta angka acak/dadu/koin/roda berbobot (#134).

Slug kategori (mengikuti `categorySlug()` di `src/lib/categories.ts`: lowercase, `&` menjadi spasi, run non-alfanumerik menjadi satu `-`, strip `-` di tepi — diverifikasi dengan menjalankan logikanya): `matematika-statistik-konversi`. Judul tampilan: "Matematika, Statistik & Konversi".

Perbedaan mendasar dengan kategori sebelumnya: pekerjaan kategori ini didominasi **aritmetika dan definisi** — bukan parsing teks berat, bukan dataset registry besar, bukan komputasi yang membenarkan Wasm. Garis pemisah arsitekturnya karena itu adalah **kebenaran presisi** (float64 dinyatakan sebagai float64; BigInt untuk yang eksak), **kebenaran definisi** (metode kuartil, varians sampel vs populasi, poin persentase — dipilih, dilabeli, tidak pernah diam-diam), **kebenaran dataset** (faktor satuan bersumber per baris; libur berprovenance per tahun), dan **kebenaran keacakan** (CSPRNG + rejection sampling, hasil ditentukan RNG sebelum animasi). Kelima tebakan TinyGo master plan gugur oleh probe (§3.A) — kategori ini **10/10 JavaScript tanpa modul Wasm baru**, kategori JS penuh ketiga berturut-turut, dengan alasan yang sama: buktinya, bukan dogma. Lebih ekstrem dari Kategori 8: logika matematika murni adalah kasus *terburuk* untuk Wasm (lantai platform TinyGo ±195–376 KB mentah untuk logika yang di JS berukuran 0,5–1 KB Brotli) dan kasus *terbaik* untuk JS (BigInt, `DataView`, dan `Math` adalah primitif natif yang persis memetakan domain ini).

### B. Prinsip non-negosiable

1. **100% client-side, zero-upload, zero backend.** Tidak ada tool Kategori 9 yang membutuhkan jaringan sama sekali setelah halaman dimuat; tidak ada alasan teknis untuk pengecualian. Data pengguna (ekspresi, dataset angka, daftar tanggal, entri roda) hidup di memori sesi saja — tidak ada penyimpanan diam-diam.
2. **Presisi adalah fitur yang harus dinyatakan, bukan diasumsikan.** Setiap tool yang menghitung wajib menyatakan model aritmetikanya di UI: float64 IEEE 754 (#125 mode standar, #128 mode desimal, #129, #130), eksak BigInt (#126, #128 mode pecahan), atau desimal eksak (#131 faktor). Hasil float **tidak pernah** ditampilkan seolah eksak (§5, Jebakan 1).
3. **Definisi mengalahkan kebiasaan.** Kuartil, varians sampel, persen perubahan, "hari kerja", dan "usia" semuanya memiliki lebih dari satu definisi yang sah. Tool wajib memilih, **melabeli**, dan bila murah menawarkan alternatif berlabel — tidak pernah memilih diam-diam (§2 #129, #130, #132).
4. **Dataset adalah dependensi kebenaran.** Faktor satuan (#131) dan daftar libur (#132) membawa **sumber + tanggal** di UI. Dataset basi yang tampil percaya diri lebih buruk daripada label "data per …".
5. **ATURAN PEMILIK 1 — Interaktif & animatif sesuai fungsi (mengikat, 2026-12-08).** Setiap tool adalah pengalaman interaktif yang dirancang dari fungsinya — keypad kalkulator fisik, bit field yang dapat diketuk, grid matriks, histogram hidup, strip kalender terarsir, roda yang berputar — **bukan sekadar form** (input → teks output = GAGAL brief). Desain interaktif per tool di §2 adalah **persyaratan**, bukan saran. Tool lama ditahan apa adanya; aturan ini berlaku untuk kategori ini dan selanjutnya.
6. **ATURAN PEMILIK 2 — Mobile UX dirancang sengaja (mengikat, 2026-12-08).** Responsive tanpa-overflow (gerbang `tests/responsive-audit.mjs` pada 390px) hanyalah **lantai**. Setiap tool wajib merancang pengalaman mobile-nya: area sentuh efektif **≥44×44px** untuk semua handle dan aksi (keypad kalkulator **≥48px**), aksi utama terjangkau ibu jari, semua drag punya alternatif stepper/input, **tidak ada makna yang hanya tersedia lewat hover atau pointer presisi**. Animasi wajib menghormati `prefers-reduced-motion`.
7. **`eval()` dan `new Function()` terlarang mutlak** untuk input pengguna, di tool mana pun, selamanya — termasuk varian "dibersihkan dulu lalu eval": sanitasi string bukan sandbox. Ini aturan keamanan platform, bukan preferensi (§5, Jebakan 2).
8. **Kejujuran hasil parsial dan kesalahan adalah fitur.** Matriks singular adalah *jawaban* ("tidak punya invers"), bukan error yang ditelan; ekspresi tak valid ditolak pada posisi tokennya; masukan Romawi non-standar ditolak *dengan alasannya*; statistik yang tak terdefinisi pada n kecil tampil "—" dengan alasan. Mengarang angka pengganti adalah kegagalan produk.
9. **Lazy per tool, beranda & katalog tetap bersih.** Tidak ada modul Wasm baru di kategori ini (§3.A); satu-satunya muatan lazy yang mungkin ada hanyalah `decimal.js` — dan hanya bila keputusan §7.1 diarahkan lain oleh pemilik. Beranda & katalog tetap 0 referensi `.wasm`/`wasm_exec.js` dan tidak memuat chunk kategori ini.

### C. Stack & versi terverifikasi (Desember 2026)

Kategori ini hampir seluruhnya berjalan di atas **primitif platform JS** dan kode tulisan tangan yang kelayakannya sudah dibuktikan implementasi referensi riset. Tidak ada pustaka eksternal yang dipakai pada v1 selain yang tercantum.

| Komponen | Paket / Runtime | Versi Terverifikasi | Lisensi | Metode verifikasi | Peran Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Parser ekspresi #125** | Tulisan tangan (recursive descent) | kode sendiri | — | Implementasi referensi riset **dijalankan di Node**: `evaluate("2+3*sqrt(16)") = 14`; terukur **1.256 B min / 535 B Brotli** (F2, F21) | #125 (inti di `math-pipeline`, §3.B) |
| **Inti statistik + matriks + basis** | Tulisan tangan di atas float64/BigInt | kode sendiri | — | Referensi riset terverifikasi Node (kuartil Type 7 1..9 → Q1=3, Q3=7; `det([[1,2],[3,4]]) = -2`; `baseConvert("ff",16,10) = "255"`); terukur **1.508 B min / 776 B Brotli** (F2, F21) | #126, #128, #129 |
| **Mesin bilangan eksak** | JS platform (`BigInt`) | — | — | Probe Node: 2^128 eksak sebagai string; `toString(radix)` radix 2–36 (F12) | #126, #127 (nilai eksak), #128 mode pecahan |
| **Mesin floating-point** | JS platform (`DataView`, `Math.fround`) | — | — | Probe Node: pola bit 0.1 = `0x3FB999999999999A`; `Math.nextafter` **tidak ada** (F10, F11) | #127 |
| **Acak kriptografis** | WebCrypto (`crypto.getRandomValues`) | — | API platform | Kuota **65.536 byte per panggilan** terverifikasi (65.537 → `QuotaExceededError`) (F13) | #134 — `Math.random` dilarang untuk klaim keadilan apa pun |
| **Dataset faktor satuan** | NIST SP 811 (2008) Appendix B + definisi traktat 1959 | snapshot data di repo | data standar | Faktor jangkar eksak terverifikasi dari sumber (F16) | #131 — faktor per baris bersumber (§3.B) |
| **Dataset libur (opsional)** | SKB 3 Menteri per tahun | per tahun dataset | data resmi | Nomor SKB dari rangkuman sekunder — **wajib verifikasi ulang ke PDF resmi sebelum pembekuan** (F18, U4) | #132 — opsional-aktif berlabel (§7.4) |

**Terverifikasi tapi TIDAK dipakai** (dicatat agar tidak diimpor tanpa alasan):

| Pustaka / jalur | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| `expr-eval` | 2.0.2 (MIT; rilis terakhir, registry diubah 2022-06-17) | **BAN KERAS — keamanan.** CVE-2025-12735 (eksekusi kode arbitrer via objek konteks, CVSS 9.8) dan CVE-2025-13204 (prototype pollution → eksekusi kode, CVSS 9.8), CERT/CC VU#263614; Snyk: **tidak ada versi perbaikan pada paket asli**; proyek ditinggalkan pengembang aslinya (F4, F5). Dilarang dipasang, dilarang dihidupkan kembali tanpa bukti CVE telah diperbaiki di paket yang akan dipin. |
| `expr-eval-fork` | tidak diverifikasi | Disebut CERT sebagai jalur perbaikan, tetapi versi/lisensi/status perawatannya **tidak diverifikasi** riset ini (U3) — bukan kandidat. Ban yang sama berlaku sampai ada verifikasi tersendiri. |
| `mathjs` | 15.3.0 (Apache-2.0; 665.380 B / 158.829 B Brotli penuh; subset kalkulator 329.846 B / 80.522 B Brotli) | **Ditolak untuk #125** (keputusan §7.3): ±150× ukuran parser tulisan tangan yang terverifikasi, plus permukaan risiko yang harus dikelola — dokumentasi keamanan resminya sendiri menyatakan parser ekspresinya "involves a risk in general" dan menyarankan menonaktifkan `import`/`createUnit`/`reviver`/`evaluate`/`parse`/`simplify`/`derivative`/`resolve` (F6), dan 11.8.2 pernah lolos sandbox-escape yang diperbaiki di 11.9.1 (F7). Status advisory 15.3.0 hari ini UNVERIFIED (U2); ekuivalensi subset tidak diuji (U10). |
| `decimal.js` | 10.6.0 (MIT; 32.353 B / 11.353 B Brotli) | **Ditunda ke keputusan pemilik** (§7.1): bukan dependensi v1. Mode desimal #125 hanya masuk bila pemilik mengarahkan, dengan kewajiban fixture per fungsi (U7). |
| TinyGo untuk #125–#129 | probe 0.45.0 | Gugur oleh angka probe (§3.A): membayar lantai platform ±65–106 KB Brotli untuk logika yang di JS berukuran 0,5–1 KB Brotli, tanpa membeli kebenaran tambahan. |

### D. Konteks platform Desember 2026 (dasar rekomendasi)

1. **Angka JS *adalah* float64 IEEE 754.** `0.1 + 0.2 === 0.30000000000000004` di setiap mesin JS (F9). Konsekuensinya ganda: #125 wajib jujur soal artefak ini, dan #127 tidak memerlukan mesin apa pun selain `DataView` — nilai yang divisualkan adalah float64 itu sendiri (F10, F20).
2. **BigInt eksak tanpa batas praktis untuk tool.** 2^128 = `340282366920938463463374607431768211456` persis; `BigInt.prototype.toString(radix)` mendukung radix 2–36; `Number.MAX_SAFE_INTEGER` = 2^53−1 = `9007199254740991` adalah tembok tempat Number berhenti dapat dipercaya (F12).
3. **`Math.nextafter` tidak ada di JavaScript** (F11). Tetangga float dihitung dengan menaikkan/menurunkan pola bit sebagai integer — terverifikasi bekerja (bit 0.1 + 1 → `0.10000000000000002`).
4. **Kuartil adalah medan definisi, bukan satu rumus.** Klasifikasi Hyndman & Fan (1996) memiliki 9 tipe; Type 7 adalah default R/NumPy/pandas/Excel `PERCENTILE.INC`; Type 6 dipakai Excel `PERCENTILE.EXC`/Minitab/SPSS; Type 8 adalah rekomendasi Hyndman & Fan sendiri tetapi bukan default paket populer mana pun (F14, F15). Tool yang menampilkan "Q1" tanpa label metode sedang menyembunyikan keputusan.
5. **Faktor satuan terbagi dua kelas kejujuran.** Eksak menurut definisi (inci 25,4 mm; pon 0,45359237 kg; galon AS cair 3,785411784 L; atm 101.325 Pa) tidak akan berubah oleh pengukuran; konvensional (mmHg konvensional 133,322387415 Pa; torr = 101325/760 Pa sebagai pecahan) bergantung definisi densitas/gravitasi standar (F16). Kaki survei AS dinyatakan usang oleh NIST/NGS setelah 31 Desember 2022 (F17) — bukan satuan aktif.
6. **Libur Indonesia adalah keputusan tahunan yang dapat berubah.** Ditetapkan per tahun via SKB 3 Menteri, dapat diubah SKB perubahan, dan tanggal Hijriah menunggu sidang isbat (F18) — dataset libur tanpa tahun + nomor SKB + label dapat-berubah adalah klaim palsu yang menunggu waktu.
7. **Romawi standar modern berakhir di 3999.** Enam pasangan subtraktif, pengulangan maks 3×, IIII adalah tradisi jam, vinculum adalah ekstensi berlabel (F19) — validator yang menerima semuanya tanpa catatan sedang mengarang kelonggaran.
8. **WebCrypto adalah satu-satunya sumber acak yang boleh menopang klaim "adil".** Kuotanya 65.536 byte per panggilan mengharuskan batch besar di-chunk (F13); `Math.random` bukan CSPRNG dan tidak dapat mendukung klaim keadilan apa pun.

---

## 2. Matriks Spesifikasi Detail 10 Tools (#125–#134)

Slug mengikuti konvensi registry (`kebab-case` bahasa Inggris singkat, konsisten dengan tool yang sudah live). Slug final diputuskan pada tahap adaptasi/perencanaan. Untuk setiap tool: desain interaktif dan desain mobile UX adalah **persyaratan mengikat** (§1.B.5–6), bukan saran. Pola halaman mengikuti ToolLayout yang berlaku: deskripsi ringkas di atas, workspace langsung, detail lengkap di bawah workspace.

### #125 — Scientific & Expression Calculator

- **Tujuan.** Kalkulator ekspresi umum pertama situs ini: pengguna mengetik ekspresi matematika bebas (`2 + 3·sqrt(16)`) dan mendapat hasil + pratinjau hidup + riwayat — tanpa mengorbankan keamanan atau kejujuran presisi.
- **Engine.** JS, **parser recursive-descent tulisan tangan** di `math-pipeline` (§3.B). Tebakan TinyGo master plan **gugur oleh probe**: parser lengkap = **194.915 B / 65.272 B Brotli** sesudah wasm-opt, untuk fungsi yang seluruh interaksinya hidup di DOM. Parser tulisan tangan ekuivalen terverifikasi Node pada **1.256 B / 535 B Brotli** (F1, F2, F21). `expr-eval` **BAN KERAS** (§1.C; CVE-2025-12735 + CVE-2025-13204); `mathjs` ditolak (keputusan §7.3); `eval()`/`new Function()` terlarang mutlak (§1.B.7). Grammar parser tidak memiliki akses properti sama sekali — tidak ada permukaan `constructor`/`__proto__`.
- **Grammar — DIPUTUSKAN di spek ini** (setiap ambiguitas adalah keputusan tertulis, bukan tafsiran diam-diam; fixture mengikatnya):
  - Presedensi: `+ −` < `* / %` < `^` < atom; `^` **asosiatif-kanan**: `2^3^2 = 512`, bukan 64.
  - Unary minus mengikat **lebih longgar** dari `^` pada basis: `-2^2 = -4` (konvensi matematika), `(-2)^2 = 4`, dan `2^-2 = 0,25` tetap sah. (Catatan kejujuran: parser referensi riset adalah bukti kelayakan ukuran/perilaku dasar; pada titik ini struktur referensi memberi hasil berbeda — **grammar spek inilah yang mengikat implementasi**, dan fixture `-2^2 = -4` wajib ada di tes.)
  - `%` adalah **modulo biner** (sisa bagi, tanda mengikuti pembilang — semantik `%` JavaScript), satu tingkat presedensi dengan `*` dan `/`, dilabeli "modulo" di bantuan/keypad. Pertanyaan persen ("X% dari Y") adalah wilayah #130, bukan operator di sini.
  - `1e3` adalah **token angka** notasi ilmiah pada level lexer (`[0-9]*\.?[0-9]+([eE][+-]?[0-9]+)?`), bukan variabel `e` × 3.
  - Heksadesimal `0x…` di dalam ekspresi **ditolak dengan pesan** yang menunjuk #126 sebagai rumah bilangan berbasis.
  - **Perkalian implisit TIDAK didukung di v1** (`2π`, `3(4+5)`, `2x`): adjacency dua atom ditolak dengan pesan yang menyarankan operator eksplisit ("tulis `2*pi`"). Ini konsisten dengan grammar referensi terverifikasi; mendukungnya adalah perubahan grammar yang memerlukan keputusan tersendiri.
  - Konstanta: `pi`, `e`. Fungsi (20, mengikuti set probe/referensi): `sin cos tan asin acos atan atan2 sqrt cbrt ln log log2 exp abs floor ceil round pow mod`. Konvensi nama dinyatakan: **`ln` = logaritma natural, `log` = basis 10** (mengikuti referensi terverifikasi).
  - Trigonometri: saklar **DEG/RAD** terlihat sebagai segmented control; **default DEG**, dinyatakan di UI. Mengubah saklar menghitung ulang pratinjau.
  - Kesalahan domain dijelaskan, tidak ditelan: pembagian oleh nol menampilkan `Infinity` **dengan konteks** ("pembagian oleh nol"), `sqrt(-1)`/`ln(-1)` menghasilkan penjelasan domain, bukan `NaN` telanjang. Error sintaks menunjuk **posisi token** yang salah.
- **Presisi.** Mode standar float64, ditampilkan apa adanya dengan penanda "≈ hasil floating-point IEEE 754" dan tautan silang ke #127 yang menjelaskan *mengapa* `0.1 + 0.2 = 0.30000000000000004`. **Dilarang membulatkan diam-diam ke 0.3 dan menyebutnya eksak.** Mode desimal `decimal.js` **bukan v1** — keputusan pemilik §7.1.
- **Interaktif (desktop) — WAJIB.** **Kalkulator fisik**, bukan kolom input: keypad grid (angka, operator, fungsi ilmiah dalam panel dua halaman seperti kalkulator ilmiah sungguhan), layar ekspresi yang dapat di-scroll horizontal, **pratinjau hasil hidup** saat mengetik (redup saat parsial, tegas saat lengkap), tape/riwayat vertikal (ketuk entri memuat ulang ekspresinya; geser menghapus), tombol `Ans`, keyboard fisik didukung penuh (Enter =, Esc bersihkan) tetapi tidak ada fungsi yang *hanya* bisa diakses keyboard.
- **Mobile UX — WAJIB.** Keypad memenuhi lebar layar dengan tombol **≥48×48px**; tombol `=` primer di kanan bawah dalam jangkauan ibu jari; panel fungsi ilmiah digeser (swipe) antar dua halaman dengan indikator — dan setiap fungsi **juga** terdaftar sebagai tombol biasa, bukan hanya gestur; saklar DEG/RAD dan penanda mode sebagai segmented control ≥44px. Error sintaks: garis bawah pada posisi token + pesan satu baris; tidak ada modal.
- **Batas jujur.** #125 tidak menanam fitur domain: tidak ada mode diskon (itu #130), tidak ada mode satuan (itu #131) (§4.A).

### #126 — Number Base Converter

- **Tujuan.** Mengonversi **nilai numerik** antar basis 2–36 — termasuk bilangan raksasa BigInt dan pecahan — dengan semua basis tampil serentak. Domainnya bilangan, bukan byte berkas (§4.B).
- **Engine.** JS + **BigInt** (inti di `math-pipeline`). Tebakan TinyGo **gugur oleh probe**: konverter `math/big` = **242.736 B / 60.332 B Brotli** untuk kemampuan yang JS miliki secara natif dan eksak — `toString(radix)` radix 2–36 (F1, F12). **`parseInt(x, radix)` dilarang sebagai engine**: ia berhenti diam-diam pada digit tak valid pertama dan kehilangan presisi di atas 2^53.
- **Semantik yang mengikat.**
  - Basis didukung **2–36** (digit `0-9a-z`; input tidak peka huruf besar/kecil; huruf keluaran konsisten — dipilih satu dan dinyatakan). Di luar 36 tidak dijanjikan.
  - Integer dihitung BigInt murni sampai render; **menurunkan BigInt ke Number "untuk tampilan" dilarang** — di atas 2^53 digit ekor berubah diam-diam (§5, Jebakan 12).
  - Pecahan dihitung sebagai pecahan rasional eksak (`num/den`, den = basis^panjang pecahan) lalu iterasi kali-basis/ambil-digit. Pecahan basis-asing umumnya tidak berujung: tool berhenti pada **batas kebijakan 64 digit pecahan** dan **menandai hasil terpotong** ("…", label "dipotong pada 64 digit — nilai eksak adalah pecahan berulang"). Membulatkan digit terakhir diam-diam seolah eksak dilarang.
  - Negatif = tanda di depan (sign-magnitude). **Mode komplemen dua TIDAK masuk v1**: representasi lebar tetap adalah wilayah #127/#89; bila suatu hari ditawarkan, wajib berlabel "komplemen dua lebar N" dan bukan perilaku default.
  - Validasi digit per basis: `2` dalam mode biner adalah **error yang menunjuk digitnya**, bukan input yang "dibersihkan". Awalan `0x`/`0b`/`0o` **diterima sebagai petunjuk basis yang dinyatakan** (UI menunjukkan basis yang dikenali dari awalan) — tidak ditebak diam-diam.
- **Interaktif (desktop) — WAJIB.** **Papan basis simultan**: satu nilai tampil serentak sebagai kartu basis 2, 8, 10, 16, dan basis kustom (slider/stepper 2–36); mengedit kartu mana pun memperbarui semua kartu lain secara hidup. Di bawah kartu desimal: **pengelompokan bit visual** untuk biner (grup 4/8 bit yang dapat diketuk untuk toggle bit pada mode lebar tetap — mengubah bit memperbarui semua basis; jembatan alami ke #127). Pecahan pada kartu terpisah dengan lencana "eksak"/"dipotong". Setiap kartu adalah tombol salin.
- **Mobile UX — WAJIB.** Setiap kartu ≥44px dan dapat diketuk untuk salin; kartu menumpuk vertikal dengan basis aktif tetap terlihat (sticky mini-bar: nilai desimal + heksadesimal). Input ratusan digit tidak boleh membuat layout melompat: font monospace dengan pemecahan baris terkendali, tombol salin selalu terjangkau.
- **Batas jujur.** #126 tidak membuka berkas (#89/#95 wilayah byte); tidak melakukan aritmetika nilai di luar konversi (§4.B).

### #127 — IEEE 754 Floating-Point Visualizer

- **Tujuan.** Menjawab "mengapa 0.1 tidak eksak?" dengan membiarkan pengguna **menyentuh bit-nya**: membongkar float menjadi sign/exponent/fraction dan melihat nilai sebenarnya yang disimpan.
- **Engine.** JS murni, `DataView` (+ `Math.fround` untuk binary32). Tebakan TinyGo **gugur oleh probe**: dekomposisi float = **250.183 B / 64.373 B Brotli** — membayar lantai platform untuk pekerjaan yang di JS adalah `DataView.getBigUint64`. Bit pattern float64 JS *adalah* IEEE 754 binary64 (F1, F10).
- **Semantik yang mengikat** (IEEE 754; F20).
  - Dekomposisi: sign 1 bit; binary64: exponent 11 bit, **bias 1023**, fraction 52 bit; binary32: exponent 8 bit, **bias 127**, fraction 23 bit; bit implisit 1 hanya untuk kelas normal. Menyebut bias binary64 "127" adalah kesalahan faktual (§5, Jebakan 17).
  - Kelas: zero (**±0 adalah dua pola bit berbeda**, sama dalam perbandingan), subnormal (exponent 0, tanpa bit implisit — presisi menyusut mendekati nol), normal, ±Infinity (exponent semua-1, fraction 0), NaN (exponent semua-1, fraction ≠ 0 — ditampilkan sebagai **kelas** NaN; payload tidak divisualkan melampaui keberadaannya).
  - **Nilai desimal eksak** dihitung dengan BigInt dari pola bit (mantissa × 2^k): 0.1 disimpan sebagai `0.1000000000000000055511151231257827021181583404541015625`. **Dilarang menampilkan `Number.toString()` sebagai "nilai eksak"** — itu representasi terpendek yang round-trip, bukan nilai tersimpan.
  - Tetangga float dihitung dari pola bit sebagai integer (positif: urutan bit = urutan nilai; negatif terbalik) — **`Math.nextafter` tidak ada di JS** dan dilarang diklaim ada (F11). ULP ditampilkan (untuk 1.0: 2^-52 ≈ 2,22e-16) beserta selisih ke kedua tetangga.
- **Interaktif (desktop) — WAJIB.** **Bit field yang dapat disentuh**: tiga pita bit (sign/exponent/fraction) sebagai sel individual; mengetuk sel membalik bit itu dan seluruh panel (nilai desimal, nilai eksak, kelas, hex) menghitung ulang seketika. Garis bilangan (logaritmik/linear) yang dapat digeser dengan penanda nilai saat ini + dua tetangganya; tombol stepper "nilai berikutnya / sebelumnya" (nextafter manual) yang menggerakkan nilai satu ULP per ketuk dengan penghitung ULP. Saklar binary64/binary32 segmented. Input desimal dan input hex saling mengunci.
- **Mobile UX — WAJIB.** Stepper ULP ≥44px. Pita fraction 52 sel tidak muat sebaris pada 390px: tampilkan sebagai grid multi-baris dengan sel visual lebih kecil **tetapi target ketuk diperluas**, atau gulir horizontal dengan bayangan tepi; setiap grup bit juga dapat diedit lewat stepper grup (pilih grup, naik/turunkan nilainya) sebagai jalur non-ketuk-presisi. Bit yang hanya bisa diedit lewat keyboard adalah kegagalan.
- **Batas jujur.** #127 memvisualkan bit *float*; #126 mengonversi bit *integer* — keduanya bertemu hanya sebagai tautan silang pedagogis (§4.F).

### #128 — Matrix Calculator

- **Tujuan.** Operasi matriks (tambah/kurang/kali/transpos/determinan/invers/skalar) dengan grid editor yang dapat diketuk, mode eksak pecahan, dan jejak eliminasi sebagai fitur pedagogis.
- **Engine.** JS murni (float64 + mode eksak pecahan tulisan tangan di atas BigInt, di `math-pipeline`). Tebakan TinyGo **gugur oleh probe termahal kategori ini**: Gauss float64 + determinan eksak `big.Rat` = **375.787 B / 105.652 B Brotli**; inti determinan JS terukur dalam bundle referensi 1.508 B (F1, F2).
- **Semantik yang mengikat.**
  - Determinan & invers desimal: eliminasi Gauss/Gauss-Jordan dengan **partial pivoting — wajib** (tanpa pivoting, matriks seperti `[[1e-20, 1],[1, 1]]` menghasilkan sampah numerik). Singularitas dideteksi dari pivot ≈ 0 terhadap **toleransi relatif terhadap skala matriks** yang dinyatakan — bukan `=== 0` membabi buta, bukan epsilon absolut ajaib.
  - **Matriks singular adalah jawaban**: "determinan 0 — matriks singular, tidak memiliki invers", bukan error generik dan bukan matriks sampah hasil eliminasi gagal (§5, Jebakan 10).
  - Mode eksak (pecahan): aritmetika rasional BigInt (pecahan dinormalisasi gcd tiap langkah) atau algoritme Bareiss untuk determinan integer; hasil ditampilkan sebagai pecahan `p/q`, bukan desimal panjang. Mode eksak **tidak pernah jatuh diam-diam ke float** saat penyebut membesar (§5).
  - **Ukuran adalah kebijakan tool, bukan klaim matematika/platform** (keputusan §7.6): grid hingga **8×8** operasi umum, mode eksak hingga **5×5**, invers hanya matriks persegi tak singular — dinyatakan sebagai kebijakan di UI/dokumen tool, sama seperti cap 8192px #110 Kategori 7. Angka akhir tunduk uji perangkat kelas bawah pada implementasi (U8).
  - Kejujuran numerik: hasil float ditampilkan dengan aturan pembulatan yang dinyatakan (10 digit signifikan, trailing zero dipangkas) + lencana "aproksimasi floating-point"; residu invers dapat ditunjukkan (`A·A⁻¹ ≈ I` dengan deviasi maksimum) sebagai bukti kualitas.
  - Sistem linear `Ax = b` adalah mode invers yang sama; tidak dijanjikan terpisah bila tidak dirancang.
- **Interaktif (desktop) — WAJIB.** **Grid editor yang dapat diketuk**: sel adalah input; navigasi antar sel dengan tombol panah layar dan Tab desktop; ukuran diubah dengan stepper baris/kolom (menambah kolom tidak menghapus nilai yang ada). Operasi dari rak tombol; untuk operasi dua matriks, pratinjau kompatibilitas dimensi tampil **sebelum** menghitung ("3×2 · 2×4 → 3×4" hijau; "3×2 · 3×2 ✗" merah dengan alasan). Mode "langkah" memutar ulang eliminasi sebagai urutan grid yang dapat di-step maju/mundur dengan tombol (bukan hanya autoplay). Preset contoh (identitas, singular, matriks ajaib 3×3) sebagai chip. **Input tempel teks** (pemisah koma/spasi/baris) adalah fitur kelas satu di semua platform.
- **Mobile UX — WAJIB.** Sel ≥44px sedapatnya; grid 8×8 pada 390px memakai sel yang mengecil hingga ±40px dengan scroll dua arah terkunci header baris/kolom, **atau** mode input teks sebagai jalur setara penuh — yang dilarang: sel ±20px yang hanya bisa diketuk dengan stylus. Semua tombol operasi dan step ≥44px.
- **Batas jujur.** Statistik atas kolom matriks bukan fitur v1 (#129 wilayahnya) (§4.F).

### #129 — Descriptive Statistics Calculator

- **Tujuan.** Statistik deskriptif satu dataset (pusat, sebaran, bentuk) dengan definisi yang **dipilih dan dilabeli**, plus visual yang membuat perbedaan definisi *terlihat*.
- **Engine.** JS murni (inti di `math-pipeline`). Tebakan TinyGo **gugur oleh probe**: statistik lengkap = **200.400 B / 66.358 B Brotli**; referensi JS ekuivalen terverifikasi dalam bundle 1.508 B / 776 B Brotli (F1, F2, F21). Pekerjaan produk tool ini adalah definisi dan visualisasi, bukan komputasi.
- **Semantik yang mengikat — keputusan definisi.**
  - **Varians & simpangan baku — dua-duanya, berlabel.** Populasi: penyebut `n` (σ², σ). Sampel: penyebut `n−1` (s², s — koreksi Bessel). Keduanya berdampingan dengan label eksplisit "Populasi (÷n)" / "Sampel (÷n−1)"; tidak ada "varians" tanpa kualifikasi. Untuk **n=1, statistik sampel tidak terdefinisi** — tampilkan "— (butuh n ≥ 2)", bukan 0, bukan NaN mentah.
  - **Kuartil — default Type 7 + pemilih metode berlabel** (keputusan §7.2). Type 7 (h = (n−1)p + 1) adalah default R/NumPy/pandas/Google Sheets/Excel `PERCENTILE.INC`/`QUARTILE.INC`. Pemilih menawarkan **Type 7 / Type 6** (h = (n+1)p; Excel `PERCENTILE.EXC`, Minitab, SPSS) / **Tukey hinges** (median masuk kedua belahan) / **Moore–McCabe exclusive** (median dikeluarkan; konvensi buku ajar AS, TI-83/84), masing-masing dengan satu kalimat penjelasan ("sesuai Excel QUARTILE.INC", dst.). Q1/Q3/IQR dan box plot selalu dihitung dari metode aktif dan **label metode tampil di sebelah hasil**. Memilih diam-diam — metode apa pun — adalah Jebakan 4. Fixture pembeda metode wajib ada di tes (data 1..9 memberi Q1=3, Q3=7 pada Type 7 dan *tidak* membedakan metode; dataset pembeda, mis. n=10, wajib disediakan sebagai preset + fixture).
  - **Median** dihitung sebagai statistik tersendiri dengan definisi konvensional (rata-rata dua nilai tengah untuk n genap) — dinyatakan terpisah dari metode kuartil aktif agar tidak inkonsisten tanpa label.
  - **Modus** dapat jamak: tampilkan semua nilai berfrekuensi maksimum; bila semua nilai unik, jawabannya "tidak ada modus" — bukan nilai pertama. Tabel frekuensi selalu tersedia agar modus dapat diperiksa.
  - **Skewness — dua koefisien, dua nama.** Utama: koefisien momen Fisher–Pearson g₁ = m₃/m₂^1.5 **berlabel rumus**; koefisien terkoreksi sampel G₁ (faktor √(n(n−1))/(n−2); Excel `SKEW`, SPSS) ditampilkan berdampingan berlabel. **Kurtosis ditampilkan sebagai excess kurtosis (normal = 0) berlabel**, dengan nilai mentah (normal = 3) tersedia pada kartu yang sama — mencampur keduanya adalah kesalahan klasik. Skewness sampel butuh n ≥ 3; di bawah itu tampil "—" dengan alasan (Jebakan 20). (Pilihan utama ini mengikuti rekomendasi riset; preferensi pengguna sebenarnya UNVERIFIED U9.)
  - **Mean geometrik & harmonik** bersifat opsional; bila ditawarkan, syarat domainnya (data > 0) dinyatakan di UI dan pelanggaran domain dijawab berlabel — bukan NaN diam-diam.
  - **Parsing data:** pemisah dipilih **eksplisit oleh pengguna** (koma / titik koma / spasi / baris) beserta opsi koma desimal — lokal Indonesia memakai koma desimal, sehingga "3,5" dalam daftar berpemisah koma ambigu dan **tidak boleh ditebak**. Nilai tak valid ditandai per posisi, tidak dibuang diam-diam; hitungan selalu tampil sebagai "n = X (Y nilai tak valid dilewati)".
- **Interaktif (desktop) — WAJIB.** **Data masuk, gambaran keluar, serentak**: area tempel/ketik di atas; setiap perubahan memperbarui (debounce ringan) panel statistik *dan* dua visual dari data yang sama — **histogram** (jumlah bin digeser dengan slider; ketuk bin → rentang + frekuensi) dan **box plot horizontal** yang mencerminkan metode kuartil aktif (ganti metode → box plot beranimasi ke posisi baru; perbedaan metode menjadi terlihat). Kartu statistik berkelompok: Pusat / Sebaran / Bentuk, dengan salin per kartu dan "salin semua sebagai tabel". Preset dataset contoh — termasuk dataset kecil yang *sengaja* membedakan metode kuartil — sebagai chip.
- **Mobile UX — WAJIB.** Visual menumpuk di bawah input (histogram → box plot → kartu); **label metode kuartil sticky di atas box plot** agar tidak pernah ambigu metode mana yang digambar; slider bin dan semua chip ≥44px.
- **Batas jujur.** Statistik atas kolom matriks bukan fitur tool ini maupun #128 (§4.F).

### #130 — Percentage, Change & Ratio Calculator

- **Tujuan.** Menjawab keluarga pertanyaan persen/rasio yang *berbeda-beda* — dengan setiap pertanyaan dibedakan secara eksplisit, karena mencampurnya adalah sumber kesalahan persen paling umum.
- **Engine.** JS murni (sesuai tebakan master plan). Parser ekspresi #125 **tidak** ditanam di sini: input numerik biasa; bila pengguna mengetik ekspresi, tolak dengan saran ke #125 (§4.F). Hasil bagi berdesimal berulang mengikuti konvensi tampilan kategori (§1.B.2): digit tampilan dinyatakan, tidak diklaim eksak.
- **Semantik yang mengikat — mode-mode yang wajib dibedakan.**
  1. **X% dari Y** — perkalian langsung.
  2. **X adalah berapa % dari Y** — proporsi.
  3. **Perubahan persen** dari A ke B: `(B−A)/|A| × 100%` — basis adalah nilai awal; **penyebut nol (A=0) tidak terdefinisi** dan dijawab sebagai tak terdefinisi, bukan ∞% dan bukan angka.
  4. **Naik/turun sebesar X%** — menerapkan faktor (1±X/100); mode sebaliknya (diberi nilai akhir + persen perubahan → nilai awal) memulihkan dengan **membagi faktor yang sama** — mengurangi X% dari nilai akhir adalah kesalahan klasik dan dilarang menjadi rumus tool ini.
  5. **Selisih persentase vs poin persentase:** 10% → 12% adalah **+2 poin persentase** dan **+20% relatif** — mode perbandingan dua persen wajib menampilkan kedua angka dengan label masing-masing; menyebut keduanya "naik 2%" adalah salah (§5, Jebakan 14).
  6. **Rasio:** penyederhanaan a:b (dibagi FPB; desimal diskalakan ke integer dulu dengan faktor yang dinyatakan), rasio → persen, dan pembagian proporsional (total T menurut a:b:c).
  7. **Persen bertingkat:** diskon "20% + 10%" **bukan 30%** (0,8 × 0,9 = 0,72 → 28%); mode diskon/markup menghitung efek kompon **berurutan dan menunjukkan langkahnya**.
- **Interaktif (desktop) — WAJIB.** **Kartu mode yang berbicara seperti kalimat**: setiap mode adalah kartu dengan kalimat templat berisi input inline ("___ % dari ___ =", "dari ___ ke ___ berubah sebesar ___ %") — definisi mode terbaca dari kalimatnya sendiri dan tidak bisa tertukar. Mengedit *hasil* pada mode 1–2 menghitung mundur input yang hilang (bidirectional). Visual: batang proporsi animatif (bagian/total atau sebelum/sesudah); pada mode perubahan, batang A dan B berdampingan dengan panah perubahan berlabel % (dan poin, bila relevan).
- **Mobile UX — WAJIB.** Kartu mode digeser via tab ≥48px; hasil utama sticky di bawah ibu jari dengan tombol salin; semua input inline cukup besar untuk diketuk tanpa presisi.

### #131 — Unit Converter Lengkap

- **Tujuan.** Konverter satuan umum bersumber — satu nilai diketik sekali, semua satuan sebanding tampil serentak — dengan cakupan "lengkap" yang **dibatasi secara tertulis** (§7.5), bukan diklaim tanpa batas.
- **Engine.** JS + **dataset faktor** (sesuai tebakan master plan). Setiap satuan = faktor eksak ke satuan basis SI kategorinya, disimpan sebagai **string desimal eksak** (mis. `"0.45359237"`) dan dihitung float64 untuk tampilan. Faktor dibulatkan dari ingatan ("1 pon ≈ 0,45 kg") dilarang: **setiap faktor wajib punya sumber per baris** — NIST SP 811 Appendix B dan definisi traktat 1959 (F16).
- **Semantik yang mengikat.**
  - **Eksak menurut definisi** (jangkar dataset, F16): 1 in = 25,4 mm; 1 ft = 0,3048 m; 1 yd = 0,9144 m; 1 mi = 1.609,344 m; 1 mil laut = 1.852 m; 1 lb = 0,45359237 kg; 1 oz = 28,349523125 g; 1 troy oz = 31,1034768 g; 1 galon AS cair = 3,785411784 L (= 231 in³); 1 galon imperial = 4,54609 L; 1 ft³ = 28,316846592 L; 1 acre = 4.046,8564224 m²; 1 atm = 101.325 Pa; 1 bar = 100.000 Pa; kalori termokimia = 4,184 J; Btu (IT) = 1055,05585262 J.
  - **Konvensional, dilabeli sebagai konvensional:** mmHg konvensional = 133,322387415 Pa (bergantung densitas raksa + gravitasi standar); torr = 101325/760 Pa (eksak sebagai pecahan atm, berbeda secara konseptual dari mmHg walau hampir sama nilainya); psi diturunkan dari lb, g standar, dan inci (≈ 6.894,757293 Pa).
  - **Suhu bersifat afin, bukan multiplikatif** (§5, Jebakan 7): °F = °C × 9/5 + 32; K = °C + 273,15 (eksak menurut definisi SI 2019). Suhu **tidak pernah** melewati jalur faktor kali; *selisih* suhu (Δ°C = ΔK; Δ°F = Δ°C × 9/5 tanpa offset) adalah mode terpisah bila ditawarkan.
  - **Nama ambigu wajib berkualifikasi di label UI** (§5, Jebakan 15): "galon (AS, cair)" vs "galon (imperial)"; ton AS (short, 2.000 lb) vs ton metrik (1.000 kg) vs ton imperial (long, 2.240 lb); ons vs troy ons; mil laut vs mil darat; kalori termokimia vs kalori IT (4,1868 J) vs kilokalori ("kalori makanan"). Bukan catatan kaki — kualifikasi ada di nama satuannya.
  - **Kaki survei AS (US survey foot) tidak ditawarkan** sebagai satuan aktif: dinyatakan usang oleh NIST/NGS setelah 31 Desember 2022 (F17). Dataset memakai kaki internasional; paling jauh satu catatan historis.
  - **Batas cakupan (keputusan §7.5):** maksimum **±14 jenis besaran** dari daftar kandidat riset (panjang, luas, volume, massa, waktu, suhu, kecepatan, percepatan, gaya, tekanan, energi, daya, torsi, frekuensi, sudut, besaran digital) dengan 6–12 satuan per besaran; daftar final ditetapkan di perencanaan. Di luar cakupan (viskositas, iluminasi, radiasi, satuan astronomi jauh, satuan historis) halaman tool **menyatakan belum tercakup** — tidak disembunyikan (§5, Jebakan 19). Besaran digital konsisten dengan #121: bit adalah satuan, byte = 8 bit, MB = 1000², MiB = 1024² — satu konvensi situs (§4.F).
- **Interaktif (desktop) — WAJIB.** **Roda besaran + papan satuan simultan** (pola #126): besaran dipilih dari rel chip ≥48px atau pencarian; ketik sekali, semua satuan dalam besaran tampil sebagai kartu nilai yang menghitung ulang hidup; ketuk kartu untuk menjadikannya sumber atau menyalinnya. Suhu mendapat perlakuan visual berbeda yang disengaja: **termometer vertikal dengan tiga skala sejajar °C/°F/K yang terisi bersama** agar sifat afinnya terasa. Pasangan populer (mi↔km, lb↔kg, °F↔°C) sebagai chip akses cepat. Setiap kartu menampilkan faktor yang dipakai dalam teks kecil ("× 0,45359237 · eksak") — provenans per angka, bukan hanya per halaman.
- **Mobile UX — WAJIB.** Kartu satuan menumpuk; besaran aktif sticky; input besar di zona ibu jari; semua chip ≥44px (rel besaran ≥48px).
- **Batas jujur.** #131 **tidak menawarkan px/rem/em/vw/vh** (satuan relatif CSS tidak punya faktor absolut); pencarian "px" di #131 menjawab dengan tautan silang ke #106. Point/pica tipografi cetak tinggal di #106 sebagai satu-satunya rumah jawaban tipografi, dan #131 menautkan (§4.C).

### #132 — Date Difference, Working Days & Age Calculator

- **Tujuan.** Aritmetika **kalender** — berapa hari antara dua tanggal, berapa hari kerja di antaranya, dan usia eksak — yang sengaja bebas zona waktu dan bebas jam: tanggal adalah tanggal, bukan instant (§4.D).
- **Engine.** JS murni, aritmetika kalender tulisan tangan di atas komponen Y/M/D (sesuai tebakan master plan). **Keputusan teknis terpenting: dilarang menghitung selisih hari dari milidetik lokal dibagi 86.400.000** — hari 23/25 jam melintasi transisi DST membuat hasil meleset satu hari dan bergantung zona pengguna (§5, Jebakan 16). Selisih dihitung dari komponen kalender yang dinormalisasi ke hitungan hari absolut (mis. algoritme days-from-civil) atau `Date.UTC` tengah malam. Rentang melintasi transisi DST Amerika/Eropa yang tetap bulat adalah **tes wajib** implementasi.
- **Semantik yang mengikat — tiga sub-tool, tiga kontrak.**
  1. **Selisih tanggal:** tampilkan (a) total hari kalender; (b) rincian tahun/bulan/hari gaya "umur" (pinjam bulan dengan panjang bulan nyata bulan sebelumnya — algoritmenya dinyatakan); (c) total dalam satuan lain (minggu; jam hanya bila perencanaan memutuskan). Konvensi **inklusif/eksklusif ujung** ("apakah tanggal akhir dihitung?") adalah saklar berlabel — kedua konvensi sah dan berbeda satu hari. Konvensi finansial 30/360 **bukan** bagian tool ini di v1.
  2. **Hari kerja:** definisi = bukan akhir pekan dan bukan libur. **Akhir pekan dapat dipilih**: Sabtu–Minggu (mayoritas, termasuk Indonesia), Jumat–Sabtu, atau kustom per hari — tidak dikunci diam-diam ke Sabtu–Minggu sebagai "universal". **Libur nasional adalah dataset berprovenance, bukan konstanta** (keputusan §7.4): (i) dataset bawaan Indonesia **opsional-aktif** dengan label tahun + nomor SKB + tanggal snapshot di UI ("Libur Indonesia 2026–2027 · SKB … · dapat berubah oleh SKB perubahan"); (ii) **hari libur kustom** pengguna (tambah tanggal, tempel daftar) adalah fitur kelas satu; (iii) **cuti bersama adalah kategori terpisah** dari libur nasional (fakultatif bagi swasta, memotong cuti tahunan) — tidak digabung diam-diam; (iv) di luar tahun dataset, tool menyatakan "dataset libur tidak mencakup tahun ini" dan hanya mengecualikan akhir pekan. Nomor SKB persis (2026: No. 1497, 2, 5 Tahun 2025 — 17 libur nasional + 8 cuti bersama; 2027: No. 1205, 3, 2 Tahun 2026 — 18 + 8) berasal dari rangkuman sekunder (F18) dan **wajib diverifikasi ke PDF SKB resmi sebelum dataset dibekukan** (U4).
  3. **Usia:** usia eksak (tahun/bulan/hari) pada tanggal acuan (default hari ini, dapat diubah), ulang tahun berikutnya + hari ke berapa, total hari hidup. **Kasus tepi 29 Februari:** aturan tool **dipilih dan dilabeli** — kelahiran 29 Feb dianggap berulang tahun **1 Maret** pada tahun non-kabisat, dinyatakan di UI (keputusan §7.4; aturan ini adalah *keputusan produk berlabel*, bukan klaim hukum yurisdiksi mana pun — U5). Aturan kabisat Gregorian penuh wajib: habis dibagi 4, kecuali abad yang tidak habis dibagi 400 (1900 bukan kabisat; 2000 kabisat) — fixture tes klasik.
- **Interaktif (desktop) — WAJIB.** **Strip kalender yang diarsir**: rentang digambar sebagai strip bulan(-bulan) mini — hari kerja putih, akhir pekan terarsir, libur dataset berwarna, libur kustom bergaris — pengguna *melihat* apa yang dihitung; menggeser tanggal ujung menganimasikan arsiran dan penghitung. Ringkasan besar: total hari, hari kerja, hari non-kerja, dengan rincian yang dapat diperluas (berapa akhir pekan, berapa libur, berapa kustom). Untuk usia: garis waktu hidup sebagai batang tahun dengan penanda hari ini dan ulang tahun berikutnya.
- **Mobile UX — WAJIB.** Pemilih tanggal memakai **input tanggal natif** (aksesibel, familiar di mobile) **plus** stepper ±1 hari/bulan ≥44px — tidak ada date-picker kustom yang hanya bisa dipakai lewat drag. Dataset libur tampil sebagai chip saklar dengan label provenans lengkap, bukan checkbox misterius.
- **Batas jujur.** #132 tidak menampilkan epoch dan tidak memilih zona waktu; "tanggal X jatuh hari apa di zona Y" adalah #116; "berapa detik sejak epoch" adalah #115 (§4.D).

### #133 — Roman Numeral Converter

- **Tujuan.** Konversi dua arah angka ↔ Romawi dengan validasi ketat **beralasan** — penolakan yang mengajarkan aturan adalah fitur pedagogis utama arah Romawi→angka.
- **Engine.** JS murni (sesuai tebakan master plan). Algoritme greedy atas 13 pasangan (1000 M, 900 CM, 500 D, 400 CD, 100 C, 90 XC, 50 L, 40 XL, 10 X, 9 IX, 5 V, 4 IV, 1 I) (F19).
- **Semantik yang mengikat.**
  - **Rentang standar: 1–3999** (terbesar MMMCMXCIX). Di atas itu tidak ada bentuk standar dengan tujuh huruf polos.
  - **Aturan subtraktif:** hanya enam pasangan (IV, IX, XL, XC, CD, CM); I hanya mengurangi V/X, X hanya L/C, C hanya D/M; V, L, D tidak pernah mengurangi dan tidak pernah berulang; I, X, C, M berulang maks 3×.
  - **IIII bukan standar** (tradisi jam dinding; bentuk historis ada di prasasti): validator menolaknya **dengan penjelasan dan saran bentuk bakunya (IV)** — bukan sekadar "invalid", dan bukan pula menerimanya sebagai standar (§5).
  - **Nol tidak memiliki angka Romawi** (tidak ada negatif/pecahan): input 0 dijawab dengan fakta itu — bukan string kosong, bukan "nulla" sebagai hasil konversi (kata *nulla* adalah trivia sejarah abad pertengahan berlabel, bukan hasil).
  - **Vinculum (overline, ×1000) adalah EKSTENSI, bukan standar** (§5, Jebakan 8): mode terpisah berlabel "ekstensi vinculum — konvensi skolastik/modern, bukan bentuk standar klasik", rentang hingga 3.999.999 (I̅V̅ = 4000, M̅ = 1.000.000); representasi teks memakai Unicode combining overline U+0305 sesudah huruf (dapat disalin); input menerima notasi kurung `(IV)` sebagai cara mengetik yang dapat diakses. Keluaran vinculum **tidak pernah dicampur** ke mode standar.
  - Arah angka→Romawi selalu menghasilkan bentuk kanonik. Arah sebaliknya memvalidasi ketat dengan **alasan per aturan** (pengulangan >3; pengurangan ilegal seperti IC/XM/VX; urutan tak monoton seperti VIV) dan menawarkan bentuk baku dari nilai yang *mungkin* dimaksud **hanya bila tidak ambigu** — bila ambigu, tolak dengan alasan, jangan tebak.
- **Interaktif (desktop) — WAJIB.** **Papan huruf yang membangun angka**: arah angka→Romawi menampilkan angka Romawi yang terbangun huruf demi huruf dengan animasi, di bawahnya rincian penjumlahan per kelompok (M=1000, CM=900, …) yang menyorot saat disentuh. Arah Romawi→angka: papan tombol tujuh huruf yang *mencegah* huruf ilegal pada posisi saat ini secara visual — tombol yang akan melanggar aturan berdenyut merah saat diketuk **dan menjelaskan aturannya** (bukan disable diam-diam; pengguna belajar mengapa). Mode vinculum sebagai saklar terpisah dengan pratinjau overline yang benar-benar tergambar. Tahun populer (tahun berjalan, tahun film) sebagai chip contoh.
- **Mobile UX — WAJIB.** Tombol huruf ≥48px; kedua arah bertumpuk dengan hasil sticky; rincian per kelompok adalah daftar ketuk ≥44px.

### #134 — Random Number, Dice, Coin & Weighted Wheel Picker

- **Tujuan.** Keacakan bermain/statistik yang **dapat membuktikan keadilannya**: angka, dadu, koin, dan roda berbobot — dengan algoritme yang benar dan peluang yang dapat diaudit pengguna sebelum hasil keluar.
- **Engine.** JS + **WebCrypto + rejection sampling** (sesuai tebakan master plan, dengan syarat keadilan yang dapat dibuktikan).
  - Sumber acak satu-satunya: `crypto.getRandomValues`. **`Math.random` terlarang di mana pun dalam rantai hasil** — bukan CSPRNG, tidak mendukung klaim "adil" (§5, Jebakan 6). Kuota 65.536 byte per panggilan (F13): batch besar di-chunk per panggilan.
  - **Integer acak tanpa bias (algoritme wajib):** untuk rentang n, ambil k byte acak, bentuk integer x pada ruang 2^(8k), hitung `limit = 2^(8k) − (2^(8k) mod n)`; bila `x ≥ limit` **tolak dan ambil ulang**; hasil `x mod n`. Modulo langsung tanpa penolakan adalah bias yang terukur (§5, Jebakan 5) — kecil untuk dadu, tetapi klaim tool adalah keadilan, maka algoritmenya harus yang benar dan halaman tool dapat menjelaskannya dalam satu kalimat.
  - Angka desimal acak: dari integer acak berskala, presisinya dinyatakan. Sampling tanpa pengulangan (mode lotre/undian): Fisher–Yates yang digerakkan integer-acak-tak-bias di atas.
- **Semantik per mode yang mengikat.**
  - **Angka:** rentang min–maks **inklusif (dinyatakan inklusif!)**, jumlah hasil, unik/tidak unik, urutkan/tidak.
  - **Dadu:** d4/d6/d8/d10/d12/d20/d100 + jumlah dadu; per dadu dan total ditampilkan; "adil" = setiap sisi equiprobable dari generator di atas — bukan dari animasi.
  - **Koin:** satu/banyak lemparan dengan hitungan kepala/ekor berjalan; statistik sesi dilabeli **hitungan observasi** — dilarang mengklaim "membuktikan keadilan" dari sampel kecil.
  - **Roda berbobot:** setiap entri berbobot > 0; peluang entri = bobot / total bobot, **ditampilkan sebagai persen di samping entri sebelum memutar** (pengguna memeriksa roda jujur *sebelum* hasil). **Urutan kejadian wajib: RNG memilih pemenang dulu** (undian berbobot atas integer tak-bias), **lalu** animasi putaran dihitung untuk berhenti pada segmen pemenang — tidak pernah sebaliknya, karena fisika animasi bukan sumber acak dan easing dapat dimanipulasi (§5, Jebakan 18). Segmen digambar proporsional terhadap bobot (sudut = peluang × 360°). Eliminasi pemenang (undian multi-pemenang) adalah mode eksplisit.
- **Interaktif (desktop) — WAJIB.** Dadu **berguling 3D CSS** dan berhenti pada wajah hasil RNG; koin **berputar membalik** dengan bayangan; roda **berputar dengan easing-out panjang** (4–6 detik, dapat dilewati dengan ketuk — hasil sudah ditentukan, melewati animasi tidak mengubahnya), penanda tetap di atas, segmen menyorot saat terlewati; getaran haptic via `navigator.vibrate` pada hasil dengan saklar mati. Editor entri roda: daftar baris dengan stepper bobot ±, tambah/hapus baris, dan **persen peluang hidup** di kanan setiap baris. Riwayat hasil sebagai strip chip yang dapat di-scroll.
- **Mobile UX — WAJIB.** Tombol "Lempar"/"Putar" ≥52px selalu di zona ibu jari bawah; baris editor entri ≥48px; menyusun ulang entri memakai tombol naik/turun — **tidak ada drag wajib**. `prefers-reduced-motion` mengganti animasi dengan transisi singkat **tanpa mengubah hasil**.
- **Batas jujur.** #134 tidak menawarkan "password" atau string rahasia apa pun (itu #70, dan roda/dadu bukan generator rahasia); #70 tidak menawarkan dadu/koin (§4.E).

---

## 3. Arsitektur

### A. Keputusan engine: 10/10 JS — TANPA modul Wasm baru, dan lima tebakan TinyGo gugur oleh probe

Master plan menebak TinyGo untuk #125–#129 dan JS untuk lima tool lain. Verifikasi **membantah kelima tebakan TinyGo** — masing-masing oleh angka probe yang dieksekusi nyata dalam riset (TinyGo 0.45.0, Go 1.27.4; `tinygo build -target wasm -no-debug -opt=2` lalu `wasm-opt -Os` dengan resep gerbang repo, **bukan** `--all-features`; artefak di `probes/out/` pada direktori riset, ukurannya dihitung ulang penulis spec dan cocok byte-for-byte):

| Tool | Tebakan master plan | Keputusan spek | Bukti penentu |
| :--- | :--- | :--- | :--- |
| #125 Scientific Calculator | TinyGo | **JS (parser tulisan tangan)** ✗ DIBANTAH | Probe TinyGo parser lengkap 194.915 B / 65.272 B Brotli (F1) vs parser JS referensi terverifikasi **1.256 B / 535 B Brotli** (F2, F21) — ±122× lebih kecil; expr-eval ban keamanan (F5); mathjs subset 80.522 B Brotli (F2) |
| #126 Base Converter | TinyGo | **JS (BigInt)** ✗ DIBANTAH | Probe TinyGo `math/big` 242.736 B / 60.332 B Brotli (F1); BigInt natif eksak + `toString(radix)` 2–36 (F12) |
| #127 IEEE 754 Visualizer | TinyGo | **JS (`DataView`)** ✗ DIBANTAH | Probe TinyGo 250.183 B / 64.373 B Brotli (F1); nilai yang divisualkan *adalah* float64 JS itu sendiri (F10) |
| #128 Matrix Calculator | TinyGo | **JS (float64 + pecahan BigInt)** ✗ DIBANTAH | Probe TinyGo termahal kategori ini: 375.787 B / 105.652 B Brotli (F1); inti determinan JS dalam bundle referensi 1.508 B (F2) |
| #129 Statistics | TinyGo | **JS murni** ✗ DIBANTAH | Probe TinyGo 200.400 B / 66.358 B Brotli (F1); referensi JS ekuivalen 1.508 B / 776 B Brotli (F2); pekerjaan produknya definisi + visualisasi |
| #130 Percentage & Ratio | JS | **JS murni** ✓ | Risiko produk adalah definisi (poin persentase, basis nol), bukan engine |
| #131 Unit Converter | JS | **JS + dataset faktor NIST** ✓ | Faktor adalah data bersumber per baris (F16), bukan kode |
| #132 Date & Age | JS | **JS (kalender tulisan tangan)** ✓ | Aritmetika komponen Y/M/D bebas zona; milidetik lokal dilarang (§2 #132) |
| #133 Roman Numeral | JS | **JS murni** ✓ | Algoritme greedy 13 pasangan (F19); pekerjaan produknya validasi beralasan |
| #134 Random & Wheel | JS | **JS (WebCrypto + rejection sampling)** ✓ | Kuota WebCrypto terverifikasi (F13); keadilan adalah algoritme, bukan engine |

Probe adalah **bukti biaya platform**, bukan implementasi produksi dan bukan benchmark kecepatan — tidak ada klaim latency yang dibuat atau boleh dikutip dari angka-angka ini.

**Konsekuensi arsitektur:** tidak ada biaya build Wasm, tidak ada gerbang ukuran Wasm, tidak ada `wasm_exec.js` baru. Muatan lazy berarti paling jauh `decimal.js` di halaman #125 — dan hanya bila keputusan §7.1 diarahkan lain. CSP situs tidak berubah; tidak ada origin eksternal baru.

### B. Modul bersama, dataset & guardrail

- **Modul matematika bersama** (`src/lib/math-pipeline/` — nama final di tahap perencanaan):
  - **Parser ekspresi** (#125): grammar persis §2 #125; dipakai #125, dan konvensi input numerik + tampilan angkanya menjadi konvensi bersama (parsernya sendiri **tidak** ditanam ke #130, §4.F).
  - **Inti BigInt** (#126): konversi basis integer + pecahan rasional; dipakai ulang oleh nilai eksak #127 dan mode pecahan #128.
  - **Utilitas pecahan eksak** (#128): rasional BigInt ternormalisasi gcd + eliminasi fraction-free (Bareiss).
  - **Utilitas acak tak-bias** (#134): integer acak rejection sampling di atas WebCrypto; **calon berbagi dengan #70** (Password Generator) yang memakai pola CSPRNG yang sama — berbagi modul teruji, bukan menggabung tool (§4.E).
  - **Konvensi tampilan angka satu situs**: aturan digit signifikan, pemangkasan trailing zero, dan penanda "≈" untuk hasil float — konsisten lintas #125/#128/#129/#130.
- **Dataset #131 (data di repo, mengikat):** faktor per satuan disimpan sebagai string desimal eksak dengan **sumber per baris** (NIST SP 811 App. B / definisi resmi lain yang dapat ditunjuk); satuan tanpa sumber tidak boleh tampil. Suhu tidak masuk tabel faktor (jalur afin terpisah, §2 #131).
- **Dataset #132 (opsional, bersyarat, mengikat):** dataset libur Indonesia hanya dibekukan setelah **verifikasi U4** — nomor SKB + daftar tanggal per tahun dicek ke **PDF SKB resmi** (Kemenko PMK/JDIH), bukan disalin dari agregator; berkas dataset membawa tahun cakupan + nomor SKB + tanggal snapshot; UI menampilkan label itu persis (§7.4). Di luar tahun dataset, perilaku weekend-only + pernyataan eksplisit adalah kontraknya.
- **Komponen bersama:** pola hasil-bertiga (berhasil/sebagian/gagal dengan alasan), panel kode + tombol salin, chip preset, stepper ≥44px, keypad grid, dan pola bottom-sheet mobile dipakai ulang lintas tool kategori ini — konsistensi kontrol adalah fitur, dan setiap komponen wajib memenuhi kontrak sentuh §1.B.6.
- **Gate ukuran:** tidak ada gate Wasm. **Aturan ukur-dari-dist (mengikat, pola kategori sebelumnya):** ukuran graf produksi final per tool diukur dari `dist/` pada tahap implementasi dan dilaporkan; angka bundle harness/probe di spek ini adalah bukti arah keputusan, **bukan** anggaran byte final (U1).
- **Struktur direktori (mengikuti pola kategori lain):**
  - `src/lib/math-pipeline/` (parser ekspresi, inti BigInt/pecahan, statistik, matriks, acak tak-bias, konvensi tampilan)
  - `src/data/` (dataset faktor #131 bersumber per baris; dataset libur #132 bertanggal bila dibekukan)
  - `src/components/math/` (keypad, bit field, grid matriks, histogram/box plot, strip kalender, roda — nama final di perencanaan)
  - Registry: 10 entri `src/content/tools/*.json` + entri `CATEGORY_INTROS` untuk "Matematika, Statistik & Konversi" (slug `matematika-statistik-konversi`).
- **Kewajiban registry (tahap perencanaan/build, mengikat):** kategori ini memerlukan **10 pasangan `TOOL_GRADIENTS` yang berbeda satu sama lain** untuk #125–#134 plus pasangan gradien kategori. **Pemeriksaan tabrakan gradien adalah kewajiban eksplisit tahap perencanaan** — preseden kehati-hatiannya nyata dari audit Kategori 7/8: repo membawa duplikat gradien lama yang diketahui (antara lain `base64-to-image` vs `merge-pdf`; kunci kategori Matematika vs `exif-viewer`; kategori Kriptografi/Hash & Crypto vs `sha256-hash`). Perencanaan wajib memeriksa 10 pasangan baru terhadap **seluruh** pasangan yang sudah terdaftar dan melaporkan hasil pemeriksaannya; duplikat baru tidak boleh lolos diam-diam seperti preseden-preseden itu. Pasangan gradien **tidak dipilih di spek ini**.
- **Catatan urutan bangun (saran perencanaan, bukan keputusan):** riset menyarankan fondasi `math-pipeline` + #126 + #127 (primitif bersama, risiko rendah) → #125 → #129 + #128 (definisi-terberat) → #130 + #133 (ringan) → #131 + #132 (dataset-terberat) → #134 → integrasi.

### C. Strategi pengujian & quality gates (wajib lolos sebelum selesai)

- **Fixture lintas tool (wajib, dari riset):** `0.1+0.2` (#125/#127); pembeda metode kuartil (#129); matriks singular (#128); rentang melintasi DST (#132); bias modulo (#134); pecahan berulang (#126); suhu afin (#131); IIII/IC/VIV (#133); poin-persentase (#130).
- **Tes #125:** fixture grammar yang diputuskan §2 — `2^3^2 = 512`, `-2^2 = -4`, `(-2)^2 = 4`, `2^-2 = 0,25`, `1e3 = 1000`, `0x1F` ditolak berpesan, `2pi` ditolak dengan saran operator eksplisit, `%` sebagai modulo; `evaluate("2+3*sqrt(16)") = 14`; `0.1+0.2` tampil sebagai `0.30000000000000004` berlabel; error sintaks menunjuk posisi token; tidak ada `eval`/`new Function`/`expr-eval`/`mathjs` di graf dependensi.
- **Tes #126:** `(2n**128n)` round-trip eksak; `baseConvert("ff",16,10) = "255"`; `baseConvert("0.5",10,2) = "0.1"`; pecahan berulang terpotong **berlabel** pada 64 digit; digit tak sah per basis ditolak menunjuk posisinya; nilai > 2^53 tidak berubah digitnya (tidak ada jalur Number).
- **Tes #127:** pola bit 0.1 = `0x3FB999999999999A`; nilai eksak BigInt untuk 0.1 persis string §2; tetangga atas 0.1 = `0.10000000000000002`; bias 1023/127 per mode; ±0 dibedakan pada level bit; kelas subnormal/Infinity/NaN pada vektor tepi.
- **Tes #128:** determinan referensi `[[1,2],[3,4]] = -2`; matriks singular → jawaban singular eksplisit (bukan matriks angka); pivoting pada `[[1e-20,1],[1,1]]` menghasilkan hasil yang benar secara numerik; mode eksak menghasilkan `p/q` eksak dan tidak jatuh ke float; residu `A·A⁻¹ ≈ I` dalam toleransi yang dinyatakan.
- **Tes #129:** kuartil Type 7 data 1..9 → Q1=3, Q3=7; fixture pembeda metode (keempat metode memberi hasil yang diharapkan masing-masing pada dataset pembeda); varians populasi vs sampel berdampingan benar; n=1 → sampel "—"; n<3 → skewness sampel "—"; modus jamak tampil semua; parsing dengan pemisah + koma desimal eksplisit; nilai tak valid dihitung dan dilaporkan, bukan dibuang diam-diam.
- **Tes #130:** perubahan 10% → 12% menampilkan **+2 poin persentase DAN +20%**; perubahan dari basis 0 → "tidak terdefinisi"; diskon 20%+10% → 28% dengan langkah kompon; pemulihan nilai awal dengan membagi faktor (bukan mengurangi persen); rasio desimal diskalakan dengan faktor yang dinyatakan.
- **Tes #131:** faktor jangkar eksak (1 in = 25,4 mm; 1 lb = 0,45359237 kg; galon AS ≠ imperial pada nilai uji); suhu: 0 °C = 32 °F = 273,15 K lewat jalur afin (dan regresi: suhu tidak melewati tabel faktor); Δ suhu tanpa offset; setiap satuan di dataset memiliki sumber per baris; satuan ambigu berkualifikasi di label.
- **Tes #132:** selisih hari melintasi transisi DST AS/Eropa tetap bulat (regresi milidetik-lokal); 1900 bukan kabisat, 2000 kabisat; kelahiran 29 Feb 2000 pada 2027 → ulang tahun diperlakukan 1 Mar 2027 sesuai aturan berlabel; inklusif vs eksklusif berbeda tepat satu hari; hari kerja dengan akhir pekan Jumat–Sabtu berbeda dari Sabtu–Minggu pada fixture yang sama; dataset libur (bila dibekukan) cocok dengan berkas dataset bertanggalnya.
- **Tes #133:** 3999 = MMMCMXCIX; IIII ditolak dengan saran IV; IC/VIV ditolak dengan alasan aturannya; 0 → jawaban fakta (bukan string kosong); mode vinculum terpisah: 4000 = I̅V̅ hanya di mode ekstensi, tidak pernah di mode standar.
- **Tes #134:** algoritme rejection sampling diuji pada ruang kecil yang biasnya terukur (modulo naif gagal uji keseragaman yang sama); hasil roda: pemenang dipilih dari undian berbobot **sebelum** animasi (tes pada lapisan logika, animasi tidak masuk rantai hasil); peluang tampilan = bobot/total persis; kuota WebCrypto dihormati (tidak ada panggilan > 65.536 byte); `Math.random` tidak ada di graf modul tool.
- **Build hijau** (`npm run build`) dan **CDP smoke lewat jalur UI asli per tool**: 0 *console error*, 0 *external request*, beranda 0-Wasm dan 0 chunk kategori ini.
- **Gerbang interaktif & mobile (khusus kategori ini, mengikat):** untuk setiap tool, screenshot review wajib menyertakan **keadaan terisi/berinteraksi** (bukan hanya halaman kosong) pada lebar mobile 390px **dan** desktop; audit `tests/responsive-audit.mjs` = 0 meluber pada 390px termasuk keadaan terisi; dan pemeriksaan manual bahwa setiap permukaan drag memiliki alternatif non-drag yang berfungsi serta semua handle/aksi berarea sentuh ≥44px (keypad ≥48px). Tool yang hanya lulus sebagai form statis **tidak** memenuhi Definition of Done kategori ini (§1.B.5–6).

---

## 4. Resolusi Overlap dengan Tool yang Sudah Live

Prinsipnya sama dengan kategori sebelumnya: tool yang sudah live tidak diduplikasi; tool Kategori 9 melakukan hal yang **berbeda**, dan halaman-halamannya saling menautkan. Semua tool pembanding di bawah diperiksa dari registry repo (`src/content/tools/*.json`) pada tahap riset.

### A. #125 vs kalkulator vertikal yang sudah ada

Situs sudah memiliki banyak kalkulator satu-pertanyaan (#117 chmod, #99 kontras, #121 bandwidth, CVSS, #112 rasio). #125 adalah kalkulator **ekspresi umum** pertama — ia tidak menggantikan satu pun dari mereka (mereka menjawab pertanyaan domain dengan panduan), dan mereka tidak menggantikan #125 (tidak ada tempat lain untuk mengetik `2 + 3·sqrt(16)`). Batas: #125 tidak menanam fitur domain — tidak ada mode "diskon" (itu #130), tidak ada mode satuan (itu #131).

### B. #126 vs #89 Hex Viewer dan #95 File→Base64

#89 (`hex-viewer`) membaca **byte berkas** sebagai heksadesimal/ASCII dan interpretasi per jendela byte; #95 (`file-to-base64`) mengkodekan **byte berkas** ke Base64. #126 mengonversi **nilai numerik** antar basis — domainnya bilangan (termasuk raksasa BigInt dan pecahan), bukan byte. Titik temu yang sah: representasi biner/oktal/heks dari satu nilai. Titik yang dilarang: #126 tidak membuka berkas; #89/#95 tidak melakukan aritmetika nilai. Mode komplemen dua lebar tetap tidak masuk #126 v1 (§2 #126); konteks byte adalah rumah #89.

### C. #131 vs #106 PX→REM Converter

#106 (`px-to-rem-converter`) memiliki satuan CSS (px/rem/em/%/vw/vh/pt/pc) dengan konteks root-size/viewport — pt/pc di sana adalah satuan tipografi CSS. #131 adalah konverter satuan fisika/umum bersumber NIST. Aturan batas: **#131 tidak menawarkan px/rem/em/vw/vh** (satuan relatif CSS tidak punya faktor absolut dan akan meracuni tabel faktor); pencarian "px" di #131 menjawab dengan tautan silang ke #106. Point/pica tipografi cetak (1 pt = 1/72 in eksak) **tinggal di #106** sebagai satu-satunya rumah jawaban tipografi (rekomendasi riset yang diadopsi spek ini, demi satu sumber jawaban); #131 menautkan, tidak menduplikasi.

### D. #132 vs #115 Unix Timestamp dan #116 Timezone Converter

#115 (`unix-timestamp-converter`) mengonversi **instant/epoch** ↔ tanggal-waktu; #116 (`timezone-converter`) memetakan **wall-clock antar zona** dan irisan jam kerja. #132 adalah **aritmetika kalender** (berapa hari antara dua tanggal kalender, hari kerja, usia) yang sengaja bebas zona dan bebas jam: tanggal adalah tanggal, bukan instant. Batas: #132 tidak menampilkan epoch dan tidak memilih zona waktu; "tanggal X jatuh pada hari apa di zona Y" adalah #116; "berapa detik sejak epoch" adalah #115. Tautan silang dari hasil #132 ("lihat tanggal ini sebagai timestamp") ke #115 adalah tambahan yang sah.

### E. #134 vs #70 Password Generator

#70 (`password-generator`) memakai CSPRNG untuk **rahasia** — dengan zxcvbn, estimasi kekuatan, dan tanggung jawab keamanan. #134 memakai CSPRNG yang sama untuk **keacakan bermain/statistik** (dadu, koin, roda, angka undian) tanpa klaim keamanan apa pun. Batas yang wajib dijaga dua arah: #134 tidak menawarkan "password" atau string rahasia (roda/dadu bukan generator rahasia); #70 tidak menawarkan dadu/koin. Kesamaan engine (`getRandomValues` + rejection sampling) adalah alasan untuk berbagi modul utilitas acak yang teruji, bukan untuk menggabung tool.

### F. Di dalam kategori sendiri

- **#125 ↔ #130:** #130 boleh memakai kembali input numerik dan konvensi tampilan #125, tetapi tidak menanam parser ekspresi; ekspresi yang diketik di #130 ditolak dengan saran ke #125.
- **#126 ↔ #127:** #127 memvisualkan bit *float*; #126 mengonversi bit *integer*. Nilai desimal pecahan yang diketik di #127 tidak "dikonversi basis" oleh #126 — keduanya bertemu hanya sebagai tautan silang pedagogis ("mengapa 0.1 tidak eksak? → #127").
- **#128 ↔ #129:** tidak berbagi antarmuka; statistik atas kolom matriks bukan fitur v1 keduanya.
- **#131 ↔ #121:** #121 (bandwidth) sudah memiliki pelajaran SI vs IEC untuk bit/byte; besaran digital #131 harus konsisten dengan #121 (bit = satuan, byte = 8 bit, MB = 1000², MiB = 1024²) — satu konvensi situs, dinyatakan di kedua tempat.

---

## 5. Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada korpus lama rentan melakukan kesalahan pada titik-titik berikut. Semua poin ini berstatus **wajib dipatuhi**; faktanya menelusur ke register terverifikasi §6.A. Ke-20 jebakan ini dibawa dari register jebakan laporan riset (§4 laporan), masing-masing dengan putusan spek yang mengikatnya.

### Jebakan 1: Hasil float disajikan sebagai eksak

`0.1 + 0.2 = 0.30000000000000004` di setiap mesin JS (F9). Tool yang membulatkan diam-diam ke 0.3 tanpa label sedang mengarang presisi. Putusan spek: hasil float tampil apa adanya + penanda model aritmetika (§1.B.2, §2 #125).

### Jebakan 2: `eval()` / `new Function()` untuk ekspresi pengguna

Terlarang mutlak — termasuk "membersihkan dulu lalu eval": sanitasi string bukan sandbox. #125 memakai parser recursive-descent tulisan tangan yang grammar-nya tidak memiliki akses properti sama sekali (§2 #125).

### Jebakan 3: expr-eval dipilih tanpa memeriksa status keamanannya

Paket abandoned dengan **CVE-2025-12735** dan **CVE-2025-13204** (keduanya CVSS 9.8, eksekusi kode) dan tanpa versi perbaikan di paket asli (CERT VU#263614; Snyk) — terkonfirmasi penulis spec dari catatan NVD/GHSA. "Kecil dan MIT" bukan argumen. Ban keras juga berlaku untuk `expr-eval-fork` yang statusnya tidak terverifikasi (U3). mathjs pun menuntut konfigurasi penonaktifan fungsi berisiko menurut dokumentasi keamanannya sendiri (F6) — dan tetap ditolak atas dasar ukuran + permukaan risiko (§7.3).

### Jebakan 4: Metode kuartil dipilih diam-diam

Type 7, Type 6, Tukey, dan Moore–McCabe semuanya sah dan berbeda jawaban pada data yang sama. Default tanpa label = jawaban yang tidak dapat diperiksa pengguna. Putusan spek: default Type 7 **berlabel** + pemilih metode berlabel (§7.2).

### Jebakan 5: Modulo bias

`randomUint % n` tanpa rejection sampling bias untuk n yang tidak membagi 2^k. Kecil untuk dadu, tetapi klaim tool adalah keadilan — algoritmenya harus benar: `limit = 2^(8k) − (2^(8k) mod n)`, tolak dan ambil ulang bila `x ≥ limit` (§2 #134).

### Jebakan 6: `Math.random` untuk "dadu adil"

Bukan CSPRNG; tidak mendukung klaim keadilan apa pun, dan melanggar pola situs (#70 memakai CSPRNG). Sumber acak #134 satu-satunya adalah `crypto.getRandomValues` (F13).

### Jebakan 7: Suhu lewat jalur faktor kali

°C→°F itu afin (+32), bukan ×1,8 saja; dan selisih suhu ≠ suhu absolut. Suhu tidak pernah melewati tabel faktor #131 (§2 #131).

### Jebakan 8: Vinculum disebut Romawi standar

Rentang standar berakhir 3999; overline adalah ekstensi berlabel dalam mode terpisah, tidak pernah dicampur ke keluaran standar (§2 #133).

### Jebakan 9: Daftar libur "terkini" tanpa provenance

SKB 3 Menteri terbit per tahun, dapat diubah (SKB perubahan), dan tanggal Hijriah menunggu isbat. Dataset tanpa tahun + nomor SKB + label dapat-berubah adalah klaim palsu yang menunggu waktu — dan nomor SKB dari rangkuman sekunder wajib diverifikasi ke PDF resmi sebelum pembekuan (F18, U4).

### Jebakan 10: Invers matriks singular dikembalikan sebagai angka

Determinan 0 adalah jawaban; mengembalikan matriks hasil eliminasi yang gagal adalah mengarang. Panel jawaban singular eksplisit adalah kontraknya (§2 #128).

### Jebakan 11: Ambiguitas grammar ditafsirkan diam-diam di #125

`-2^2`, `2^3^2`, `%` (modulo vs persen), `1e3` (notasi ilmiah vs variabel), `0x1F`, perkalian implisit, DEG/RAD — **semuanya sudah diputuskan tertulis di §2 #125 dan diringkas di §7.7**. Implementasi yang menafsirkan ulang salah satunya tanpa mengubah spek adalah pelanggaran.

### Jebakan 12: BigInt diturunkan ke Number "untuk tampilan" di #126

Di atas 2^53 digit berubah diam-diam (pola Jebakan 6 Kategori 8). Nilai tetap BigInt/string sampai dirender (§2 #126).

### Jebakan 13: Pecahan basis dipotong tanpa label "dipotong"

Pecahan berulang yang dipotong pada batas kebijakan (64 digit) wajib membawa label pemotongan + penjelasan nilai eksaknya adalah pecahan berulang (§2 #126).

### Jebakan 14: Poin persentase disebut persen

Perubahan 10% → 12% adalah +2 **poin persentase** dan +20% **relatif** — keduanya tampil berlabel. Dan perubahan persen dari basis 0 tidak diberi angka: tidak terdefinisi (§2 #130).

### Jebakan 15: Nama satuan ambigu tanpa kualifikasi

Galon AS/imperial, short/long/metric ton, ons/troy ons, kalori termokimia/IT/kkal, mmHg konvensional vs torr — kualifikasi ada di label satuan itu sendiri, bukan catatan kaki (§2 #131).

### Jebakan 16: Selisih tanggal dari milidetik lokal

Selisih milidetik lokal ÷ 86.400.000 meleset melintasi DST. Hitung dari komponen kalender (days-from-civil / `Date.UTC`), dengan fixture rentang DST sebagai tes wajib (§2 #132).

### Jebakan 17: Bias float32 dikutip untuk float64 — dan `toString()` disebut "nilai eksak"

Bias binary64 adalah **1023**, binary32 **127** (F20). Dan `Number.toString()` adalah representasi terpendek yang round-trip, bukan nilai tersimpan; nilai eksak #127 dihitung BigInt dari pola bit (§2 #127).

### Jebakan 18: Animasi menentukan hasil

Roda/dadu harus **RNG-first**: pemenang dipilih undian tak-bias dulu, animasi dihitung untuk berhenti di hasil itu. Animasi adalah presentasi hasil, bukan sumbernya (§2 #134).

### Jebakan 19: "Lengkap" tanpa batas

Cakupan satuan #131 adalah daftar tertulis (maksimum ±14 jenis besaran, §7.5); di luar daftar, halaman menyatakan belum tercakup. Nama tool tidak boleh menjanjikan lebih dari daftarnya.

### Jebakan 20: Statistik sampel pada n=1 / n<3 diberi angka

Sd sampel tak terdefinisi pada n=1; skewness sampel tak terdefinisi pada n<3. Tampilkan "—" dengan alasan, bukan 0 dan bukan NaN mentah (§2 #129).

---

## 6. Lampiran Verifikasi

### A. Metode & register fakta terverifikasi

Seluruh klaim di dokumen ini menelusur ke laporan riset `research_notes/kategori-9-matematika-statistik-konversi-20261209/report.md`, diverifikasi **9 Desember 2026** dengan metode: (P) probe/pengukuran lokal sesi riset; (R) registry npm via `npm view`; (D) dokumentasi resmi penerbit/standar; (W) sumber web yang dibaca pada sesi riset; (N) verifikasi perilaku Node v24.22.1 lokal. Penulis spec **mengecek ulang secara independen**: catatan CVE expr-eval (NVD/GHSA/CERT), versi+lisensi mathjs/decimal.js/expr-eval via `npm view`, dan ukuran mentah + Brotli kelima artefak probe + keenam bundle JS dari berkasnya — **semua cocok dengan laporan**.

| # | Fakta | Sumber primer |
| :--- | :--- | :--- |
| F1 | Probe TinyGo (0.45.0, resep repo): #125 parser ekspresi 194.915 B opt / 65.272 B Brotli; #126 base-converter BigInt 242.736 B / 60.332 B; #127 dekomposisi IEEE 754 250.183 B / 64.373 B; #128 matriks (Gauss + invers + determinan eksak Rat) 375.787 B / 105.652 B; #129 statistik 200.400 B / 66.358 B. Mentah pra-opt berturut-turut: 200.335 / 251.120 / 259.537 / 389.067 / 205.776 B | Build lokal TinyGo 0.45.0, `probes/out/*.wasm` (dihitung ulang penulis spec) |
| F2 | Bundle JS (esbuild, minified): mathjs penuh 665.380 B / 158.829 B Brotli; mathjs subset kalkulator 329.846 B / 80.522 B; expr-eval 25.794 B / 6.961 B; decimal.js 32.353 B / 11.353 B; parser ekspresi tulisan tangan referensi 1.256 B / 535 B; statistik+determinan+base-converter tulisan tangan 1.508 B / 776 B | Bundle esbuild lokal, `jsprobe/out-*.js` (dihitung ulang penulis spec) |
| F3 | mathjs versi 15.3.0, lisensi Apache-2.0, registry diubah 2026-11-23 (terpelihara aktif) | `npm view mathjs` (dicek ulang penulis spec) |
| F4 | expr-eval versi terakhir 2.0.2, lisensi MIT, registry diubah 2022-06-17; proyek ditinggalkan pengembang asli (pengembangan berlanjut di expr-eval-fork) | `npm view expr-eval` (dicek ulang) + CERT/CC |
| F5 | CERT/CC VU#263614 (publ. 2025-11-07, diperbarui 2025-12-09): CVE-2025-12735 (eksekusi kode arbitrer via konteks evaluate) dan CVE-2025-13204 (prototype pollution → eksekusi kode) pada expr-eval; Snyk: tidak ada versi perbaikan pada paket asli; keduanya CVSS 9.8 | CERT/CC VU#263614; catatan NVD/GHSA (GHSA-jc85-fpwf-qm7x) — dikonfirmasi penulis spec |
| F6 | Dokumentasi keamanan resmi mathjs: parser "involves a risk in general"; fungsi `import`, `createUnit`, `reviver` (dan untuk pengerasan ekstra `evaluate`, `parse`, `simplify`, `derivative`, `resolve`) disarankan dinonaktifkan untuk evaluasi ekspresi pengguna; mathjs ≥4 tidak memakai `eval` internal | mathjs.org/docs/expressions/security |
| F7 | Sandbox-escape mathjs 11.8.2 → eksekusi kode, diperbaiki di 11.9.1 (writeup publik ribeir.in, 2026) — permukaan parser ekspresi generik adalah risiko nyata, bukan teoretis | Writeup publik yang dibaca sesi riset |
| F8 | decimal.js versi 10.6.0, lisensi MIT, registry diubah 2025-07-06 | `npm view decimal.js` (dicek ulang penulis spec) |
| F9 | `0.1 + 0.2 === 0.30000000000000004` di JavaScript | Evaluasi Node lokal |
| F10 | Pola bit 0.1 (binary64) = `0x3FB999999999999A` via DataView; bit+1 menghasilkan 0.10000000000000002 (tetangga terdekat di atasnya) | Evaluasi Node lokal (DataView) |
| F11 | `Math.nextafter` tidak ada di JavaScript (`typeof === "undefined"`); tetangga float harus dihitung dari pola bit | Evaluasi Node lokal |
| F12 | BigInt eksak tanpa batas praktis untuk tool: 2^128 = 340282366920938463463374607431768211456 persis; `toString(radix)` mendukung radix 2–36; `Number.MAX_SAFE_INTEGER` = 9007199254740991 (2^53−1) | Evaluasi Node lokal |
| F13 | `crypto.getRandomValues` tersedia di Node/browser; kuota 65.536 byte per panggilan terverifikasi (65.537 byte → `QuotaExceededError`) | Evaluasi Node lokal |
| F14 | Klasifikasi kuantil Hyndman & Fan (1996) memiliki 9 tipe; Type 7 (h = (n−1)p + 1) adalah default R `quantile()`, NumPy, dan Excel PERCENTILE.INC; Type 6 (h = (n+1)p) dipakai Excel PERCENTILE.EXC, Minitab, SPSS; Type 8 adalah rekomendasi Hyndman & Fan | Dokumentasi resmi R untuk `quantile()` |
| F15 | Metode hinge: Tukey (median masuk kedua belahan) berasal dari tradisi box plot Tukey 1977; Moore–McCabe/exclusive (median dikeluarkan) adalah konvensi buku ajar AS dan kalkulator TI-83/84 | Sumber perbandingan metode kuartil yang dibaca sesi riset, konsisten dengan F14 |
| F16 | Faktor eksak NIST SP 811 App. B & traktat 1959: 1 in = 25,4 mm; 1 ft = 0,3048 m; 1 mi = 1609,344 m; 1 mil laut = 1852 m; 1 lb = 0,45359237 kg; 1 oz = 28,349523125 g; 1 troy oz = 31,1034768 g; 1 gal AS cair = 3,785411784 L; 1 gal imperial = 4,54609 L; 1 atm = 101325 Pa; 1 bar = 100000 Pa; kalori termokimia = 4,184 J; Btu IT = 1055,05585262 J; mmHg konvensional = 133,322387415 Pa (konvensional, bukan eksak murni) | NIST SP 811 (2008) Appendix B; International Yard and Pound Agreement 1959 |
| F17 | US survey foot dinyatakan usang oleh NIST/NGS setelah 31 Desember 2022 | Sumber konversi yang dibaca sesi riset, mengutip kebijakan NIST |
| F18 | Libur Indonesia ditetapkan per tahun via SKB 3 Menteri: 2026 = SKB No. 1497/2/5 Tahun 2025 (17 libur nasional + 8 cuti bersama); 2027 = SKB No. 1205/3/2 Tahun 2026 (18 + 8); ada preseden SKB perubahan (2025, terbit 7 Agustus 2025); tanggal Idulfitri/Iduladha menunggu Keputusan Menteri Agama (sidang isbat). **Nomor SKB untuk dataset wajib dicek ulang ke PDF resmi pada implementasi (U4)** | Rangkuman SKB dari kanal resmi Kemenko PMK sebagaimana dikutip sumber yang dibaca sesi riset |
| F19 | Konvensi Romawi standar modern: rentang 1–3999; enam pasangan subtraktif (IV, IX, XL, XC, CD, CM); pengulangan maks 3× untuk I/X/C/M; V/L/D tak berulang dan tak mengurangi; IIII adalah tradisi jam, bukan bentuk standar; vinculum (overline, ×1000) memperluas hingga 3.999.999 dan direpresentasikan dalam teks dengan U+0305 combining overline | Referensi konverter yang konsisten, dibaca sesi riset |
| F20 | Struktur IEEE 754 binary64/binary32 (bias 1023/127; fraction 52/23 bit) konsisten dengan perilaku DataView terverifikasi (F10) dan merupakan isi standar IEEE 754; setiap binary64 memiliki ekspansi desimal eksak berujung yang dapat dihitung dari pola bit dengan BigInt | IEEE 754 + evaluasi Node lokal |
| F21 | Implementasi referensi JS riset terverifikasi di Node: `evaluate("2+3*sqrt(16)") = 14`; `baseConvert("ff",16,10) = "255"`; `baseConvert("0.5",10,2) = "0.1"`; `det([[1,2],[3,4]]) = -2`; kuartil Type 7 data 1..9 → Q1=3, Q3=7 | `jsprobe/ref-expr.js`, `jsprobe/ref-stats.js` dijalankan di Node |
| F22 | `Intl.supportedValuesOf('timeZone')` pada runtime riset mengembalikan 418 zona — dicatat hanya sebagai konteks konsistensi dengan Kategori 8 (bukan fakta yang boleh dikutip lintas browser) | Evaluasi runtime lokal |

### B. Daftar UNVERIFIED (tidak boleh dikutip sebagai fakta)

Sepuluh butir berikut dibawa **utuh** dari register UNVERIFIED laporan riset (U1–U10). Tidak satu pun boleh dipromosikan menjadi klaim desain, angka UI, atau teks pemasaran tanpa verifikasi tersendiri yang tercatat.

| # | Item | Mengapa belum terbukti | Tindakan aman |
| :--- | :--- | :--- | :--- |
| U1 | Ukuran chunk final Astro — semua angka §0 laporan adalah harness/probe; ukuran chunk produksi tiap tool (termasuk bila decimal.js diadopsi) belum ada | Chunk produksi bergantung graf final Astro yang belum dibangun | Wajib diukur dari `dist` pada implementasi, seperti kategori sebelumnya (§3.B) |
| U2 | Status keamanan mathjs 15.3.0 hari ini — riset memverifikasi dokumentasi keamanan resmi dan riwayat celah 11.8.2→11.9.1, tetapi *tidak* mengaudit apakah 15.3.0 memiliki advisory terbuka per Desember 2026 | Audit advisory tidak dilakukan riset | Hanya relevan bila mathjs dihidupkan kembali (ditolak, §7.3): audit advisory adalah kewajiban prasyaratnya |
| U3 | Perilaku `expr-eval-fork` terkini — fork disebut CERT sebagai jalur perbaikan, tetapi versi/lisensi/status perawatannya tidak diverifikasi riset | Tidak dievaluasi sebagai kandidat | Ban yang sama dengan expr-eval sampai ada verifikasi tersendiri (§1.C) |
| U4 | Nomor SKB persis untuk dataset #132 — nomor SKB 2026/2027 di F18 berasal dari rangkuman sekunder yang mengutip kanal resmi | Sumber primer (PDF SKB) belum dibaca riset | Sebelum dataset dibekukan, nomor + daftar tanggal **wajib diverifikasi ke PDF SKB resmi** (Kemenko PMK/JDIH); daftar tanggal per tahun tidak disalin dari situs agregator (§7.4) |
| U5 | Aturan yurisdiksi ulang tahun 29 Februari — bahwa yurisdiksi berbeda adalah pengetahuan umum yang konsisten; riset tidak memverifikasi statuta yurisdiksi tertentu (mis. aturan pasti Inggris/Selandia Baru/Indonesia) | Tidak ada statuta yang dibaca riset | Spec memilih aturan tool (1 Maret) sebagai *keputusan produk berlabel*, bukan klaim hukum (§7.4) |
| U6 | Cakupan akhir #131 — angka "±14 besaran / ±130 satuan" adalah rekomendasi kelayakan riset, bukan standar | Daftar final per besaran belum ditetapkan | Keputusan spec/pemilik (§7.5), dengan syarat setiap satuan berfaktor bersumber SP 811 atau definisi resmi lain yang dapat ditunjuk |
| U7 | Dukungan fungsi transendental decimal.js untuk mode desimal #125 — decimal.js memiliki fungsi trigonometri/logaritma, tetapi kelengkapan & kesetaraan hasilnya terhadap float64 untuk seluruh set fungsi #125 tidak diuji riset | Tidak ada fixture per fungsi yang dijalankan | Mode desimal (bila dipilih pemilik, §7.1) wajib fixture-tes per fungsi pada implementasi |
| U8 | Kebijakan ukuran akhir #128 (8×8 umum / 5×5 eksak) adalah rekomendasi produk riset, bukan hasil uji beban perangkat rendah | Belum ada uji perangkat kelas bawah | Implementasi wajib menguji grid maksimum di perangkat kelas bawah sebelum mengunci angka (§7.6) |
| U9 | Definisi skewness/kurtosis "yang diharapkan pengguna" — riset menetapkan kedua varian sah (momen g₁ vs terkoreksi G₁; excess vs mentah) dan kewajiban label; pilihan utama adalah keputusan spec, bukan fakta terverifikasi tentang preferensi pengguna | Preferensi pengguna tidak diukur | Spek memilih + melabeli (§7.2); keduanya ditampilkan agar dapat diperiksa |
| U10 | Klaim ekuivalensi hasil mathjs subset — bundle subset terukur, tetapi riset tidak menjalankan fixture kesetaraan mathjs-vs-parser-tangan | Bukan jalur yang direkomendasikan, jadi tidak diinvestasikan | Prasyarat bila mathjs dihidupkan kembali (§7.3); bukan utang v1 |

---

## 7. Keputusan Pemilik (diadopsi sebagai keputusan kerja)

Butir-butir berikut berasal dari rekomendasi laporan riset. Mengikuti pola proyek yang berlaku, semuanya **diadopsi sebagai keputusan kerja** — berlaku untuk perencanaan dan implementasi sampai pemilik (Aris) mengarahkannya lain. Setiap keputusan mencatat rasionalnya agar dapat diarahkan ulang dengan informasi penuh.

### 7.1 Mode desimal #125: float64 jujur untuk v1 — decimal.js ditunda ke arahan pemilik

**Keputusan:** #125 v1 berjalan **float64 saja**, dengan kejujuran penuh: hasil tampil apa adanya + penanda "≈ hasil floating-point IEEE 754" + tautan silang ke #127 yang menjelaskan mengapa `0.1 + 0.2 = 0.30000000000000004`. **Mode desimal `decimal.js` TIDAK masuk v1.** Rasional (rekomendasi riset): label yang jujur menutup kebutuhan pedagogis utama tanpa menambah permukaan perilaku baru; biaya decimal.js sendiri kecil (32.353 B / 11.353 B Brotli, lazy di halaman #125 — F2, F8) tetapi kelengkapan fungsi transendentalnya untuk seluruh set fungsi #125 **belum teruji** (U7). Bila pemilik menginginkan mode desimal, prasyaratnya mengikat: fixture-tes per fungsi terhadap float64 pada implementasi, presisi terkonfigurasi yang **dinyatakan** di UI (mis. 34 digit signifikan), dan saklar STD/DEC sebagai segmented control yang terlihat. Membulatkan diam-diam ke 0.3 dan menyebutnya eksak dilarang dalam mode apa pun.

### 7.2 Metode kuartil #129: default Type 7 berlabel + pemilih metode

**Keputusan:** Default kuartil #129 adalah **Type 7** (kesesuaian dengan R/NumPy/pandas/Excel `QUARTILE.INC` adalah ekspektasi mayoritas pengguna), dengan **pemilih metode berlabel** yang menawarkan Type 7 / Type 6 / Tukey hinges / Moore–McCabe exclusive dan satu kalimat penjelasan per metode. Label metode tampil di sebelah Q1/Q3/IQR dan di atas box plot setiap saat. Median dihitung dengan definisi konvensional sebagai statistik tersendiri. Skewness utama = momen g₁ berlabel rumus dengan G₁ terkoreksi tampil berdampingan; kurtosis tampil sebagai excess berlabel. **Rasional:** yang dilarang bukan memilih — yang dilarang adalah memilih *diam-diam* (Jebakan 4); perbedaan metode harus dapat *dilihat* pengguna pada box plot, bukan hanya dibaca.

### 7.3 Parser ekspresi #125: tulisan tangan diadopsi; mathjs ditolak; expr-eval ban keras

**Keputusan:** #125 memakai **parser recursive-descent tulisan tangan** (terverifikasi: 1.256 B / 535 B Brotli, F2/F21). **mathjs ditolak** sebagai dependensi kategori ini di mana pun: subset kalkulatornya 80.522 B Brotli (±150× parser tangan) dan parser ekspresi generiknya membawa permukaan risiko terdokumentasi (F6, F7) yang tidak perlu dibeli situs ini. Menghidupkan kembali mathjs memerlukan, sebagai prasyarat tercatat: audit advisory atas versi yang akan dipin (U2), fixture ekuivalensi hasil melawan parser tangan (U10), dan justifikasi ukuran — ketiganya bukan utang v1. **`expr-eval` dan `expr-eval-fork` ban keras** atas dasar keamanan (F5, U3): tidak ada prasyarat yang menghidupkannya kembali di kategori ini selain bukti CVE telah diperbaiki di paket yang akan dipin *dan* verifikasi status fork — tidak satu pun terpenuhi hari ini.

### 7.4 Dataset libur #132: opsional berlabel SKB + libur kustom kelas satu; aturan 29 Februari = 1 Maret berlabel

**Keputusan (tiga bagian):** (a) Dataset libur Indonesia **2026–2027 dibekukan sebagai dataset opsional-aktif** dengan label lengkap di UI — tahun cakupan + nomor SKB + tanggal snapshot + frasa "dapat berubah oleh SKB perubahan" — **hanya setelah** nomor SKB dan daftar tanggal diverifikasi ke **PDF SKB resmi** pada tahap implementasi (U4); bila verifikasi itu gagal atau belum dilakukan, v1 terbit **tanpa** dataset bawaan dan hanya dengan libur kustom — tidak ada dataset setengah-terverifikasi. (b) **Hari libur kustom adalah fitur kelas satu sejak v1** (tambah tanggal, tempel daftar), dan **cuti bersama adalah saklar kategori terpisah** dari libur nasional, tidak digabung diam-diam. (c) Aturan ulang tahun 29 Februari: **1 Maret pada tahun non-kabisat**, dinyatakan di UI sebagai aturan tool — keputusan produk berlabel, bukan klaim hukum (U5). **Rasional:** dataset libur adalah janji kebenaran bertanggal; label provenans dan jalur kustom membuat tool tetap benar bahkan saat datasetnya basi.

### 7.5 Cakupan #131: dibatasi ±14 jenis besaran, setiap satuan bersumber

**Keputusan:** Cakupan #131 v1 dibatasi maksimum **±14 jenis besaran**, dipilih di tahap perencanaan dari daftar kandidat riset (panjang, luas, volume, massa, waktu, suhu, kecepatan, percepatan, gaya, tekanan, energi, daya, torsi, frekuensi, sudut, besaran digital), dengan 6–12 satuan per besaran. Syarat mengikat per satuan: **faktor bersumber** (NIST SP 811 App. B atau definisi resmi lain yang dapat ditunjuk) dan tersimpan sebagai string desimal eksak; nama ambigu berkualifikasi (§2 #131); suhu selalu jalur afin. Jenis di luar daftar final **dinyatakan belum tercakup di halaman tool**. Angka "±14/±130 satuan" adalah batas kelayakan riset (U6), bukan standar — yang mengikat adalah batas + syarat sumbernya, bukan angka persisnya.

### 7.6 Mode eksak #128: cakupan dibatasi sebagai kebijakan tool berlabel

**Keputusan:** #128 v1: operasi umum hingga **8×8**, mode eksak pecahan hingga **5×5**, invers hanya untuk matriks persegi tak singular. Angka-angka ini adalah **kebijakan tool yang dinyatakan sebagai kebijakan** di UI/dokumen tool — bukan batas matematika dan bukan batas platform (preseden: cap 8192px #110 Kategori 7). Mode eksak memakai rasional BigInt/Bareiss dan **tidak pernah jatuh diam-diam ke float**; matriks singular selalu dijawab sebagai singular. Sebelum angka dikunci final, implementasi wajib menguji grid maksimum pada perangkat kelas bawah (U8); bila uji itu memaksa penurunan, angka kebijakan diturunkan dan dicatat — bukan dipertahankan demi spek.

### 7.7 Grammar #125: ambiguitas diputuskan di spek ini

**Keputusan (ringkasan; rumusan mengikatnya di §2 #125):** `^` asosiatif-kanan (`2^3^2 = 512`); unary minus lebih longgar dari `^` pada basis (`-2^2 = -4`); `%` = modulo biner berlabel (persen adalah #130); `1e3` = token angka notasi ilmiah; `0x…` ditolak berpesan menunjuk #126; perkalian implisit **tidak didukung v1** dan ditolak dengan saran operator eksplisit; `log` = basis 10, `ln` = natural; trigonometri bersaklar DEG/RAD terlihat dengan **default DEG** yang dinyatakan. **Rasional:** setiap ambiguitas grammar yang dibiarkan terbuka akan "diputuskan" oleh implementasi secara tidak konsisten dan tidak teruji; menuliskannya di spek membuatnya dapat difixture, diajarkan di UI, dan diarahkan ulang pemilik sebagai satu keputusan utuh (Jebakan 11).
