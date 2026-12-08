# free-toolkits — Spesifikasi Produksi Kategori 7: Desain, CSS, Warna & SVG (15 Tools)

Dokumen ini merupakan spesifikasi teknis **tanpa asumsi** berbasis riset teknis terbaru per **Desember 2026**. Seluruh klaim yang memikul beban di dokumen ini menelusur ke register fakta terverifikasi pada laporan riset `research_notes/kategori-7-desain-css-warna-svg-20261208/report.md` (verifikasi ke registry npm dan tarball nyata, dokumen W3C/MDN/BCD atau sumber primer proyek, dan **probe build Go→Wasm yang dieksekusi nyata** untuk satu-satunya tebakan Wasm di kategori ini), yang dilakukan **8 Desember 2026**. Dokumen ini disusun sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 15 alat Kategori 7 (#98–#112) secara presisi dan bebas halusinasi API lawas.

Berbeda dengan kategori sebelumnya, verifikasi di kategori ini **tidak mengoreksi angka riset** — ia mengonfirmasi putusan riset apa adanya, termasuk gugurnya tebakan TinyGo untuk #109 oleh bukti probe (§3.A). Semua butir yang oleh riset ditandai **UNVERIFIED** (register U1–U10) dibawa utuh ke §6.B dokumen ini dan **tidak boleh dikutip sebagai fakta** oleh siapa pun yang mengimplementasikan spek ini.

---

## 1. Overview, Prinsip & Stack Terverifikasi

### A. Posisi kategori

Kategori 7 adalah **Desain, CSS, Warna & SVG** (#98–#112, 15 tools): mengonversi dan menilai warna (konversi format, kontras WCAG, simulasi defisiensi warna, tangga warna Tailwind), membuat CSS secara visual (gradien, bayangan, glass/neumorphism, playground Grid/Flexbox, clip-path & border-radius, easing cubic-bezier), menghitung satuan & tipografi (konversi px/rem/em/vw/pt, `clamp()` fluid, rasio aspek & breakpoint), dan mengolah SVG (optimizer dan konverter format).

Slug kategori (mengikuti `categorySlug()` di `src/lib/categories.ts`: lowercase, `&` menjadi spasi, run non-alfanumerik menjadi satu `-`, strip `-` di tepi): `desain-css-warna-svg`. Judul tampilan: "Desain, CSS, Warna & SVG".

Perbedaan mendasar dengan kategori sebelumnya: input kategori ini bukan file besar yang berpotensi berumusuhan, melainkan **nilai desain** (warna, kurva, geometri, kode SVG) dan outputnya adalah **nilai, cuplikan kode, dan gambar hasil render**. Garis pemisah arsitekturnya karena itu bukan streaming/anggaran byte, melainkan **kebenaran ilmu warna** (ruang warna, white point, gamut, pembulatan putusan) dan **kualitas pengalaman visual-interaktif**: kategori ini adalah kategori paling visual di seluruh roadmap, dan dua aturan pemilik terbaru (§1.B.4–5) berlaku di sini pada kekuatan penuhnya.

### B. Prinsip non-negosiable

1. **100% client-side, zero-upload, zero backend.** Warna, gambar, dan SVG pengguna tidak pernah meninggalkan perangkat. Tidak ada telemetri.
2. **Data pengguna tidak disimpan diam-diam.** Riwayat warna (#98), riwayat hasil, dan state playground hidup **di memori sesi saja** — tidak ada `localStorage`/`IndexedDB` yang membawa input pengguna (pola yang sama dengan kategori sebelumnya).
3. **Kejujuran label adalah fitur.** Setiap hasil yang merupakan aproksimasi wajib dilabeli sebagai aproksimasi di UI: CMYK naif non-ICC (#98), tangga warna "bergaya Tailwind, bukan palet resmi" (#107), achromatopsia sebagai pendekatan luminansi (#100), APCA sebagai opini kedua beta non-normatif (#99). Tool dilarang memproduksi klaim palsu yang meyakinkan (§5, Jebakan 6/13/14).
4. **ATURAN PEMILIK 1 — Interaktif & animatif sesuai fungsi (mengikat, 2026-12-08).** Setiap tool adalah pengalaman interaktif yang dirancang dari fungsinya — preview langsung, handle yang bisa diseret, simulasi, animasi demonstratif — **bukan sekadar form** (input → teks output = GAGAL brief). Desain interaktif per tool di §2 adalah **persyaratan**, bukan saran. Tool lama ditahan apa adanya; aturan ini berlaku untuk kategori ini dan selanjutnya.
5. **ATURAN PEMILIK 2 — Mobile UX dirancang sengaja (mengikat, 2026-12-08).** Responsive tanpa-overflow (gerbang `tests/responsive-audit.mjs` pada 390px) hanyalah **lantai**. Setiap tool wajib merancang pengalaman mobile-nya: area sentuh efektif **≥44×44px** untuk semua handle dan aksi (handle visual boleh lebih kecil, area tangkapnya tidak), aksi utama terjangkau ibu jari (sticky bawah / bottom-sheet sesuai pola per tool di §2), drag memakai Pointer Events dengan `touch-action: none`, **tidak ada fungsi yang bergantung pada hover atau pointer presisi**, dan setiap interaksi drag presisi wajib punya alternatif non-drag yang jujur (stepper, nudge pad, input numerik, daftar numerik) sebagaimana dirinci per tool. Animasi demonstratif wajib menghormati `prefers-reduced-motion`.
6. **Putusan kepatuhan tidak pernah dibulatkan.** Perbandingan ambang (WCAG) memakai nilai mentah; pembulatan hanya untuk tampilan (§5, Jebakan 2).
7. **Feature-detect, jangan berasumsi dukungan browser.** Sintaks/ API yang dukungannya tidak merata (ruang interpolasi gradien, EyeDropper, `backdrop-filter`) dideteksi saat runtime; tombol untuk API yang tidak ada **tidak ditampilkan** (tidak ada tombol mati).
8. **Lazy per tool, beranda & katalog tetap bersih.** Tidak ada modul Wasm baru di kategori ini (§3.A); muatan berat satu-satunya (SVGO) hanya dimuat di halaman #109, di dalam Web Worker. Beranda & katalog tetap 0 referensi `.wasm`/`wasm_exec.js` dan tidak memuat chunk SVGO/culori.

### C. Stack & versi terverifikasi (Desember 2026)

Seluruh pustaka di bawah ini telah diverifikasi terhadap registry dan tarball nyata pada 8 Desember 2026. **Hanya versi yang tercantum di sini yang boleh dipakai** (pin eksak di `package.json`).

| Komponen | Paket / Runtime | Versi Terverifikasi | Metode verifikasi | Peran Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Mesin warna** | `culori` | **`4.0.2`** | `npm view` + baca `src/` tarball (daftar mode, `src/wcag.js`, `src/deficiency.js`) | #98, #99, #100, #107 — satu mesin bersama |
| **Optimizer SVG** | `svgo` | **`4.1.0`** | `npm view` + isi tarball (±65 plugin, dependensi `sax`/`css-tree`/`csso`/`css-select`) + bukti produksi SVGOMG (SVGO yang sama di Web Worker browser) | #109 (lazy, Web Worker) |
| **Manipulasi path SVG (OPSI, bukan kebutuhan v1)** | `svgpath` | **`2.7.0`** (44.085 B unpacked) | Registry | Cadangan #109 bila minifikasi path mandiri di luar SVGO terbukti perlu di tahap implementasi |
| **Data acuan Tailwind** | `tailwindcss` (sumber `theme.css` v4) | **`4.3.5`** (npm, 2026-12-07) | Registry + baca `theme.css` sumber tailwindlabs/tailwindcss | Nilai OKLCH palet & breakpoint acuan #107/#112 — **data acuan, bukan dependensi runtime baru** |

Ukuran terverifikasi (bundlephobia, diakses 2026-12-08 — angka layanan pihak ketiga, lihat kualifikasi U10 di §6.B): culori utuh **60,7 kB min / 21,7 kB gzip** (0 dependensi, tree-shakeable — impor per-fungsi per tool jauh lebih kecil); SVGO bundle penuh **610,9 kB min / 188,7 kB gzip** (termasuk dependensi parser CSS-nya; subset plugin v1 akan lebih kecil — angka persis subset adalah kewajiban ukur tahap implementasi, U5).

**Terverifikasi tapi TIDAK dipakai** (dicatat agar tidak diimpor tanpa alasan):

| Pustaka | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| `colord` | **2.14.1** (core 6,6 kB min / 2,2 kB gzip) | Cakupan klasik + plugin; satu-satunya nilai tambahnya bagi kategori ini adalah plugin `cmyk` — dan spek ini memutuskan CMYK #98 ditulis sebagai formula naif sendiri yang dilabeli (§2 #98), jadi dependensi kedua untuk mesin warna tidak dijustifikasi. Plugin `a11y`-nya berbasis WCAG 2.0 (usang untuk #99). |
| `chroma-js` | **3.3.0** (41,3 kB min / 16,3 kB gzip) | Tumpang tindih besar dengan culori; API berorientasi skala warna. Tidak ada pekerjaan kategori ini yang membutuhkannya di samping culori. |
| `colorjs.io` (Color.js) | **0.7.1** (79,8 kB min / 31,6 kB gzip) | Paling setia ke spek CSS Color tetapi 1,5× ukuran culori dan API paling akademis; cadangan bila kesetiaan spek ekstrem suatu hari dibutuhkan — bukan v1. |
| `tinycolor2` | 1.6.0 | **Mati**: `time.modified` registry terakhir 2023-07-08; hanya ruang klasik tanpa OKLCH/Lab modern. Dilarang. |
| `tdewolff/minify` (Go, modul `svg`) | **v2.25.0** | Hanya *minifier* spasi — bukan optimizer ber-plugin; probe Wasm-nya kalah ukuran DAN kemampuan dari SVGO JS (§3.A). Jalur Go untuk #109 **gugur oleh bukti**. |

### D. Konteks platform Desember 2026 (dasar rekomendasi)

1. **Mesin warna bersama adalah culori — dengan satu lubang nyata.** Daftar mode dari sumber tarball culori 4.0.2: rgb, lrgb, hsl, hsv, hwb, hsi, oklab, oklch, okhsl, okhsv, **lab & lch (D50)**, **lab65 & lch65 (D65)**, xyz50, xyz65, p3, a98, rec2020, prophoto, luv, lchuv, jab, jch, itp, xyb, yiq, cubehelix, dlab, dlch; plus `inGamut`/`toGamut` (gamut mapping CSS Color 4), modul `wcag` (luminansi + kontras), dan modul `deficiency` (simulasi defisiensi Machado). **culori TIDAK punya mode CMYK** (terverifikasi dari daftar mode sumbernya) — konsekuensinya diatur di #98.
2. **Lab/LCH di CSS adalah D50; XYZ dari sRGB berakar di D65.** `lab()`/`lch()` CSS memakai white point D50. Mencampur Lab D50 dan D65 tanpa adaptasi kromatik adalah bug klasik (§5, Jebakan 4); culori memisahkan `lab` (D50) dan `lab65` (D65) secara eksplisit — alasan tambahan memilihnya.
3. **OKLCH dapat menyatakan warna di luar gamut sRGB (dan di luar Display-P3).** Setiap konversi OKLCH→HEX wajib melewati gamut mapping CSS Color 4 (culori `toGamut`, reduksi chroma OKLCH) atau clipping yang dinyatakan — tidak boleh ada pergeseran warna diam-diam.
4. **WCAG 2.2 adalah satu-satunya standar kontras normatif.** WCAG 2.2 = Rekomendasi W3C (versi 12 Desember 2024): linearisasi kanal sRGB dengan ambang **0,04045** (C ≤ 0,04045 → C/12,92; selainnya ((C+0,055)/1,055)^2,4), L = 0,2126R + 0,7152G + 0,0722B pada kanal **linear**, rasio = (L1 + 0,05)/(L2 + 0,05). Ambang: AA teks normal **4,5:1**, AA teks besar **3:1**, AAA **7:1 / 4,5:1**, non-teks (SC 1.4.11) **3:1**; teks besar = 18pt (24px) atau 14pt bold (±18,5px). **Nilai tidak boleh dibulatkan untuk putusan: 4,499:1 TIDAK memenuhi 4,5:1** (dokumen Understanding W3C). WCAG 3 masih **Working Draft** (10 September 2026) yang secara eksplisit menyatakan algoritma kontrasnya *"yet to be determined"* dan **tidak menamai APCA**; APCA adalah metode kandidat proyek Myndex (output Lc bertanda, tidak simetris, memperhitungkan ukuran/ketebalan font dan polaritas) dan paket npm `apca-w3` basi di 0.1.9 (2022). Perlakuan APCA diatur sebagai keputusan pemilik §7.1.
5. **Simulasi defisiensi warna yang sah adalah model terpublikasi.** Machado, Oliveira & Fernandes (2009), IEEE TVCG 15(6):1291–1298, doi 10.1109/TVCG.2009.113 — matriks per tipe (protan/deutan/tritan) **dan per tingkat keparahan 0,0–1,0**, diterapkan pada nilai RGB sebagaimana dipublikasikan; inilah yang diimplementasikan culori `deficiency.js`. Keluarga sah kedua: Brettel, Viénot & Mollon (1997) untuk dichromacy penuh (tanpa gradasi). culori **tidak** menyediakan achromatopsia/achromatomaly (§2 #100).
6. **EyeDropper adalah peningkatan progresif Chromium-desktop-saja.** Terverifikasi BCD via MDN: Chrome/Edge 95+, Opera 81+, secure context, mengembalikan `sRGBHex` saja; Firefox berposisi negatif; Safari tanpa implementasi; **tidak ada di mobile mana pun**. Ia tidak boleh menjadi andalan tool mana pun (§5, Jebakan 15).
7. **Model keamanan SVG-sebagai-gambar menentukan #110.** SVG yang dimuat lewat `<img>` **tidak menjalankan skrip dan tidak memuat sumber eksternal** (harus self-contained), tetapi animasi deklaratif tetap berjalan di konteks gambar. SVG ber-referensi eksternal akan ter-render **berbeda** (bagian hilang) — tool wajib mendeteksi dan memperingatkan, bukan diam (§5, Jebakan 8). Canvas yang tercemar asal lintas-origin tanpa CORS melempar pada `getImageData`/`toBlob` — kategori ini bekerja pada berkas lokal/data sendiri secara desain (§5, Jebakan 9).
8. **Baseline warna CSS modern, dengan kualifikasi.** `oklch()`/`oklab()`/`color-mix()` = Baseline 2023; relative color syntax (CSS Color 5) = Baseline "newly available" sejak September 2024 — tool **boleh** menawarkannya sebagai output bonus (#107), tidak boleh menjadikannya satu-satunya output. Nomor versi persis per browser untuk beberapa fitur ini **konflik antar sumber sekunder** dan tercatat UNVERIFIED (U1, §6.B) — spek ini hanya mengklaim status Baseline-nya.

---

## 2. Matriks Spesifikasi Detail 15 Tools (#98–#112)

Slug mengikuti konvensi registry (`kebab-case` bahasa Inggris singkat, konsisten dengan tool yang sudah live). Slug final diputuskan pada tahap adaptasi/perencanaan. Untuk setiap tool: desain interaktif dan desain mobile UX adalah **persyaratan mengikat** (§1.B.4–5), bukan saran. Pola halaman mengikuti ToolLayout yang berlaku: deskripsi ringkas di atas, workspace langsung, detail lengkap di bawah workspace.

### #98 — Color Converter (HEX, RGB, HSL, OKLCH, LAB, CMYK)

- **Tujuan.** Mengonversi satu warna ke semua format yang relevan secara bersamaan dan hidup — pengguna memberi warna dalam format apa pun dan melihat seluruh representasinya bergerak serentak.
- **Engine & pustaka.** JS + **culori 4.0.2** (impor per-fungsi). Format target: HEX (+alpha), RGB(A), HSL(A), HSV, HWB, OKLCH, OKLab, Lab & LCH (**D50**, sesuai CSS), XYZ, Display-P3 (`color(display-p3 …)`), dan CMYK. **CMYK adalah formula naif buatan sendiri** (±15 baris: K = 1 − maks(R′,G′,B′); C = (1−R′−K)/(1−K) dst., R′=R/255) — culori tidak punya mode CMYK (§1.D.1) dan spek ini memilih formula transparan daripada menarik `colord` hanya untuk satu plugin.
- **Interaktif (desktop) — WAJIB.** Satu "panggung warna" besar: swatch raksasa yang berubah seketika dari input mana pun; **picker visual 2D** (bidang saturation/lightness OKLCH yang bisa diseret) + slider hue pelangi + slider alpha bercorak papan catur; setiap format adalah **kartu nilai yang bisa diedit di tempat** (ketik di kartu HEX → semua kartu lain mengikuti; geser satu kanal → kanal lain ikut). Indikator gamut langsung: lencana "di luar sRGB" menyala saat warna OKLCH tak terwakili + tombol "petakan ke sRGB" (gamut mapping culori) yang menganimasikan swatch ke warna hasil. Tombol salin per format dengan micro-animation sukses. Riwayat warna terakhir sebagai strip swatch yang bisa diklik (memori sesi saja, §1.B.2). Tombol EyeDropper "ambil dari layar" **hanya dirender bila API-nya ada** (§1.D.6).
- **Mobile UX — WAJIB.** Panggung warna di atas (sticky ringkas saat scroll); picker 2D selebar layar dengan handle visual ≥24px dan **area sentuh ≥44px**; slider kanal menjadi baris-baris besar yang bisa diseret ibu jari; kartu format menumpuk vertikal dengan tombol salin ≥44px di zona ibu jari; EyeDropper disembunyikan total di mobile (API tidak ada — tidak ada tombol mati); pemilih warna native `<input type="color">` tetap tersedia sebagai jalur pilih warna platform.
- **Input/Output.** Input: picker 2D, slider kanal, ketik di kartu format mana pun, tempel nilai warna, EyeDropper (bila ada). Output: semua kartu format tersalin per format; tidak ada unduhan.
- **Batas jujur.** CMYK wajib dilabeli persis sebagai **"aproksimasi layar (naif), bukan proof cetak"** — CMYK tidak punya konversi kanonis dari sRGB; hasil cetak akurat mensyaratkan profil ICC (mis. FOGRA/GRACoL) dan rendering intent (§5, Jebakan 6). Warna di luar gamut **ditandai**, bukan disembunyikan. EyeDropper hanya sRGB dan hanya Chromium desktop.

### #99 — WCAG Color Contrast & Accessibility Checker

- **Tujuan.** Menilai pasangan warna teks/latar terhadap WCAG 2.2 — dengan pengguna **melihat** keterbacaannya, bukan hanya membaca angka.
- **Engine & pustaka.** JS + **culori 4.0.2** (modul `wcag`: luminansi & kontras pada kanal linear `lrgb` — formulanya terverifikasi benar, jangan tulis ulang, §5 Jebakan 1). Panel APCA mengikuti keputusan §7.1: opini kedua berlabel beta, di-port dari algoritme repo apca-w3 **hanya setelah** butir lisensi U9 (§6.B) terselesaikan di tahap perencanaan; APCA tidak pernah menjadi putusan.
- **Interaktif (desktop) — WAJIB.** Dua swatch besar (teks & latar) terhubung ke **pratinjau teks contoh langsung dalam berbagai ukuran & ketebalan** (12px regular sampai 32px bold, plus contoh ikon/tombol untuk kelas non-teks) yang berubah real-time saat warna diseret pada picker OKLCH bawaan. Meter rasio animatif (jarum bergerak antar zona), lencana AA/AAA per kelas teks menyala/redup real-time. Fitur pembeda **"perbaiki untuk saya"**: slider satu arah yang menggeser lightness warna teks (atau latar) di OKLCH sampai **tepat lulus** ambang yang dipilih, dengan animasi transisi warna dan penanda jarak ("kurang 0,42 lagi"). Pertukaran fg/bg satu ketuk. Panel APCA terpisah, terlabeli jelas: **"beta — bukan standar; WCAG 3 belum menetapkan algoritme"**.
- **Mobile UX — WAJIB.** Swatch fg/bg berdampingan di atas; pratinjau teks di tengah (sticky); panel putusan sebagai kartu ringkas di bawah dengan lencana besar; slider "perbaiki" adalah slider ibu-jari penuh lebar dengan chip preset ambang (AA normal / AA besar / AAA) ≥44px; **tidak ada penjelasan yang hanya hidup di hover-tooltip** — semua penjelasan tampil sebagai teks biasa.
- **Input/Output.** Input: dua warna (picker/slid­er/ketik, pola input #98 dipakai ulang), pilihan kelas penilaian. Output: rasio (tampilan boleh dibulatkan, putusan dari nilai mentah), putusan AA/AAA per kelas teks + non-teks 3:1, warna hasil "perbaiki" yang dapat disalin.
- **Batas jujur.** Putusan **hanya** WCAG 2.2 (§1.D.4); **4,499:1 tidak lulus 4,5:1** — dilarang membulatkan putusan. Checker menilai pasangan warna solid; teks di atas gambar/gradien hanya bisa dinilai per warna sampel — UI menyatakan itu, dan bila latar gradien dipilih, tool menawarkan pengambilan sampel dari beberapa titik dengan **nilai terburuk yang menentukan** (praktik audit). Rasio WCAG simetris; Lc APCA tidak — jangan menyajikan keduanya sebagai satuan yang dapat dipertukarkan.

### #100 — Color Blindness Simulator

- **Tujuan.** Menunjukkan bagaimana warna/palet dan gambar pengguna terlihat bagi penyandang defisiensi penglihatan warna (CVD), agar desainer dapat memeriksa pilihan warnanya.
- **Engine & pustaka.** JS + **culori 4.0.2** (modul `deficiency`: filter Machado protan/deutan/tritan per tingkat keparahan) + Canvas API untuk mode gambar. Pemrosesan gambar besar berjalan per-piksel secara chunked/asinkron (Worker/OffscreenCanvas adalah jalur yang direncanakan untuk gambar besar agar UI tidak membeku; progres wajib tampil).
- **Interaktif (desktop) — WAJIB.** Dua mode dalam satu panggung: **(1) palet/swatch** — deretan warna pengguna disimulasikan dalam grid matriks hidup (normal + 3 tipe × tingkat keparahan + achromatopsia); menggeser **slider keparahan menganimasikan seluruh grid bertransisi** antar tingkat Machado 0→1 — ini pengalaman intinya. **(2) gambar** — unggah foto → hasil simulasi per tipe dengan **slider before/after** (geser pembatas) dan mode berdampingan. Peringatan otomatis "pasangan warna yang menjadi tak terbedakan" bila dua warna palet kolaps ke jarak dekat pasca-simulasi (deltaE pada hasil simulasi) — ambang jaraknya adalah **heuristik desain, bukan standar**, dan wajib dilabeli sebagai heuristik.
- **Mobile UX — WAJIB.** Slider keparahan besar di bawah pratinjau (zona ibu jari); pemilih tipe sebagai chip gulir horizontal; before/after bekerja dengan **drag sentuh penuh** (bukan hover); grid swatch 2 kolom; pemrosesan gambar di jalur asinkron dengan indikator progres agar halaman tetap responsif.
- **Input/Output.** Input: daftar warna (pola input #98) dan/atau berkas gambar lokal. Output: grid simulasi, gambar hasil simulasi yang dapat diunduh, peringatan pasangan kolaps.
- **Batas jujur.** Model dinyatakan di UI: **Machado 2009** (§1.D.5). **Achromatopsia tidak ada di culori** — implementasinya adalah konversi ke luminansi dan wajib dilabeli **pendekatan**, bukan model terpublikasi yang sama. Matriks diterapkan pada nilai RGB **sebagaimana dipublikasikan** — dilarang "memperbaikinya" dengan linearisasi tambahan tanpa dasar (§5, Jebakan 3). Simulasi adalah pendekatan ilmiah, bukan pengalaman orang sebenarnya. Gambar eksternal dari URL **tidak didukung** (canvas taint, §1.D.7). Statistik prevalensi per tipe **tidak ditampilkan** (UNVERIFIED U3).

### #101 — CSS Gradient Generator

- **Tujuan.** Membuat gradien CSS (linear/radial/conic) secara visual dan mengekspor kodenya — termasuk mendemonstrasikan perbedaan ruang interpolasi warna yang selama ini tidak terlihat pengguna.
- **Engine & pustaka.** JS murni (tanpa pustaka warna wajib; culori untuk pratinjau titik tengah & ekspor nilai antar-ruang bila diperlukan).
- **Interaktif (desktop) — WAJIB.** Panggung gradien besar dengan **stop yang bisa diseret langsung di atas strip gradien** (klik strip = tambah stop, seret = geser, seret keluar = hapus); roda arah (dial sudut yang bisa diputar) untuk linear; pemilih bentuk/posisi radial dengan handle titik pusat yang bisa diseret di pratinjau; deretan contoh penerapan langsung (teks gradien, tombol, kartu, hero) yang ikut berubah. Panel **ruang interpolasi** dengan pratinjau A/B berdampingan (sRGB vs OKLCH) — "zona mati" abu-abu di titik tengah pasangan hue jauh (mis. biru→kuning) harus terlihat seketika sebagai demonstrasi. Metode interpolasi hue CSS Color 4 (shorter/longer/increasing/decreasing) dapat dipilih. Kode CSS diperbarui langsung + tombol salin; galeri preset satu klik.
- **Mobile UX — WAJIB.** Strip stop diperbesar (tinggi ≥48px), handle stop ≥28px visual / **44px area sentuh**; drag memakai Pointer Events dengan `touch-action: none`; panel kontrol menjadi **bottom-sheet** di bawah panggung sticky; roda arah diganti slider sudut besar + chip preset 8 mata angin bila memutar dial sulit (dial tetap ada dengan target besar).
- **Input/Output.** Input: stop warna (pola input #98), tipe gradien, arah/bentuk/posisi, ruang interpolasi + metode hue. Output: deklarasi CSS `linear-gradient()/radial-gradient()/conic-gradient()` siap salin.
- **Batas jujur.** Pratinjau memakai renderer browser pengguna sendiri (selalu akurat untuk browser itu). Dukungan sintaks interpolasi per browser **di-feature-detect**, tidak diasumsikan (§1.B.7). Ekspor "Tailwind arbitrary value" adalah kemudahan, bukan standar.

### #102 — CSS Box Shadow & Layered Shadow Generator

- **Tujuan.** Merancang `box-shadow` berlapis secara gestur dan mengekspor kodenya, dengan bayangan yang terasa hidup di atas elemen contoh.
- **Engine & pustaka.** JS murni. ("Shadow realistis" berlapis banyak dengan opacity menurun adalah teknik desain, bukan standar — tidak ada pustaka yang dibutuhkan.)
- **Interaktif (desktop) — WAJIB.** Elemen contoh (kartu) melayang di atas panggung berlatar yang dapat diganti (terang/gelap/foto); **handle offset diseret langsung dari kartu** (seret mengatur offset X/Y secara gestur); slider blur/spread per lapis; daftar lapis visual (tambah/duplikat/**susun ulang seret**) dengan toggle per lapis; preset gaya (material elevation, retro hard shadow, glow, dsb.); tombol **"mainkan"** yang menganimasikan kartu naik-turun agar bayangan terasa hidup; kode diperbarui langsung.
- **Mobile UX — WAJIB.** Drag offset bekerja dengan sentuh pada **seluruh kartu** sebagai target (bukan handle kecil); slider per lapis besar; daftar lapis menjadi kartu tumpuk vertikal dengan **tombol naik/turun eksplisit** (drag-reorder sentuh sering gagal — tombol adalah jalur utama, bukan cadangan); aksi salin sticky di bawah.
- **Input/Output.** Input: lapis bayangan (offset/blur/spread/warna/inset), warna & bentuk elemen contoh, latar panggung. Output: deklarasi `box-shadow` siap salin.
- **Batas jujur.** `box-shadow` mengikuti kotak elemen, **tidak** mengikuti bentuk alfa gambar — itu wilayah `filter: drop-shadow()`; UI menyatakan perbedaan ini sebagai catatan dan tidak mencampuradukkan keduanya.

### #103 — CSS Glassmorphism & Neumorphism Generator

- **Tujuan.** Merancang dua gaya permukaan populer — kaca buram (glassmorphism) dan bayangan ganda sewarna (neumorphism) — di atas latar nyata, karena kedua gaya hanya bermakna relatif terhadap latarnya.
- **Engine & pustaka.** JS murni (turunan warna bayangan Neu dihitung di ruang OKLCH; modul warna bersama §3.B boleh dipakai untuk turunan itu).
- **Interaktif (desktop) — WAJIB.** Panggung berisi latar foto/gradien yang dapat diganti (termasuk latar animatif); kartu kaca melayang yang **bisa diseret mengelilingi panggung** untuk merasakan blur terhadap latar berbeda; slider blur/transparansi/saturasi backdrop, ketebalan & kecerahan border. Mode Neu: pemilih warna latar dengan pasangan bayangan terang/gelap **terhitung otomatis** (turunan OKLCH dari warna dasar) + slider jarak/intensitas/blur dan toggle convex/concave/flat/pressed dengan **transisi animatif antar keadaan**. Peringatan kontras bawaan: teks contoh di dalam kartu dinilai WCAG-nya terhadap latar efektif — **heuristik** (latar foto bervariasi) dan dilabeli sebagai heuristik.
- **Mobile UX — WAJIB.** Drag kartu memakai sentuh penuh; slider besar; panggung sticky di atas, kontrol bottom-sheet; preset satu ketuk untuk pengguna yang tidak mau menyetel.
- **Input/Output.** Input: pilihan latar, parameter kaca (blur/alpha/saturasi/border) atau parameter Neu (warna dasar/jarak/intensitas/blur/keadaan). Output: cuplikan CSS elemen (termasuk fallback `@supports` di bawah).
- **Batas jujur.** Hasil glass bergantung pada latar pemakai akhir; pratinjau tanpa latar kaya akan terlihat mati — karena itu panggung wajib berlatar nyata. `backdrop-filter` didukung semua browser modern, tetapi versi Safari persis untuk bentuk tanpa awalan `-webkit-` adalah **UNVERIFIED (U2)** — kode ekspor wajib menyertakan fallback `@supports` (latar solid) untuk browser tanpa `backdrop-filter`, dan menyatakannya. Neumorphism murni teknik CSS, tanpa spek.

### #104 — CSS Grid & Flexbox Visual Playground

- **Tujuan.** Mengajarkan dan mengeksplorasi CSS Grid & Flexbox secara visual: output utamanya adalah **pemahaman visual**, kode adalah produk sampingan. Ini tool paling "playground" di kategori.
- **Engine & pustaka.** JS murni (DOM langsung; tanpa canvas). Model state → generator CSS.
- **Interaktif (desktop) — WAJIB.** Panggung berisi kotak-kotak bernomor berwarna yang **hidup**: mode Grid — seret garis pemisah kolom/baris untuk mengubah `fr` secara gestur, klik sel untuk menempatkan item, slider gap, item di-span dengan menyeret sudutnya; mode Flex — item ditambah/diseret urutannya, perubahan arah & wrap dianimasikan dengan **transisi FLIP** sehingga mata mengikuti perubahan `justify-content`/`align-items`. Panel properti berupa **chip visual** (ikon arah), bukan dropdown teks. Kode `grid-template`/flex diperbarui langsung.
- **Mobile UX — WAJIB (dengan kejujuran rancangan).** Ini tool tersulit di mobile dan spek tidak memaksakan paritas: panggung tetap dapat dipakai dengan item besar (≥56px) dan kontrol properti sebagai chip gulir; **menyeret garis grid diganti stepper +/− per trek** (drag presisi pada garis 1px tidak realistis untuk ibu jari — alternatif ini adalah rancangan utama mobile, bukan degradasi diam-diam, dan UI menyatakannya); petunjuk visual menyarankan orientasi landscape bila lebar < 480px.
- **Input/Output.** Input: manipulasi panggung + chip properti. Output: CSS kontainer + item contoh, siap salin.
- **Batas jujur.** Playground mengajarkan **subset properti yang paling dipakai** — named lines, subgrid, dan masonry **tidak** di v1. **Mode tantangan/latihan ("susun jadi seperti ini") DITUNDA dari v1** (keputusan §7.2) — dilarang menjanjikannya di UI atau deskripsi tool.

### #105 — CSS Clip-Path & Fancy Border-Radius Generator

- **Tujuan.** Membuat `clip-path` (polygon/circle/ellipse/inset) dan blob `border-radius` 8-nilai secara visual dengan editor titik sejati.
- **Engine & pustaka.** JS murni (SVG sebagai panggung editor polygon).
- **Interaktif (desktop) — WAJIB.** Editor polygon visual: titik-titik sudut digambar di atas bentuk pratinjau (foto/kartu contoh), **titik bisa diseret**, klik tepi = tambah titik, klik kanan/tombol = hapus titik, bentuk berubah langsung. Mode blob-radius: **empat handle** yang diseret untuk menarik radius organik dengan animasi pegas. Galeri bentuk preset (segitiga, bintang, panah, gelombang) satu klik; latar pratinjau dapat diganti (gambar/gradien) agar potongan terlihat; kode `clip-path`/`border-radius` langsung + salin. Pratinjau memakai kotak contoh yang **dapat diubah aspeknya** agar makna % radius terlihat (§5, Jebakan 11).
- **Mobile UX — WAJIB.** Titik polygon ≥28px visual dengan **area sentuh 44px**; mode **"titik terpilih + nudge pad"** (panah halus) untuk penempatan presisi yang tidak mungkin dengan ibu jari; handle blob besar; **daftar titik sebagai daftar numerik yang bisa diedit** (akses presisi tanpa drag sama sekali).
- **Input/Output.** Input: titik polygon / handle radius / preset, pilihan satuan ekspor. Output: deklarasi `clip-path` atau `border-radius` siap salin, dengan satuan yang dipilih dinyatakan.
- **Batas jujur.** `clip-path` memotong **seluruh** elemen (termasuk bayangan dan tampilan fokus visual). Ekspor polygon dalam % (relatif) vs px mengubah perilaku responsif — tool menyatakan satuan yang dipilih dan akibatnya. % radius horizontal mengacu lebar, % vertikal mengacu tinggi — blob "50%" di semua sudut bukan lingkaran pada kotak tak-persegi, dan pratinjau harus membuat ini terlihat.

### #106 — PX to REM / EM / VW / PT Converter

- **Tujuan.** Mengonversi antar satuan CSS dua arah — tool terkecil di kategori; nilainya ada di **pengalaman**, bukan hitungannya.
- **Engine & pustaka.** JS murni (aritmetika murni). Fakta satuan: 1pt = 96/72 = **4/3 px** (CSS Values: 1in = 96px, 1pt = 1/72in); vw/vh = 1% viewport; rem = ukuran font root (default browser 16px, **dapat diubah pengguna**); em relatif ke konteks elemen induk.
- **Interaktif (desktop) — WAJIB.** **Penggaris visual**: elemen contoh (kotak + teks) yang ukurannya berubah langsung saat nilai diseret pada slider logaritmik px; tabel konversi semua satuan **hidup dua arah** (edit sel mana pun, semua sel lain mengikuti); slider konteks root-size (10–20px) yang menganimasikan contoh; mode skala viewport untuk vw: **seret lebar bingkai viewport virtual** (bingkai HP/tablet/desktop yang tepinya bisa diseret) dan lihat nilai vw/px berubah; preset perangkat sebagai kelas lebar (bukan daftar model persis). Salin per baris.
- **Mobile UX — WAJIB.** Slider besar; bingkai viewport virtual diseret dari tepi dengan handle lebar; input numerik dengan **stepper +/− ≥44px** (keyboard numerik di mobile); tabel menjadi kartu per satuan.
- **Input/Output.** Input: nilai pada satuan mana pun, root-size, lebar viewport virtual. Output: nilai semua satuan + salin per baris.
- **Batas jujur.** Root-size adalah **pengaturan tool yang dinyatakan**, bukan konstanta 16px yang disembunyikan (§5, Jebakan 12). Nilai em bergantung konteks elemen nyata — tool menyatakan asumsi konteks yang dipilih. Konversi pt↔px adalah konversi unit absolut CSS, bukan jaminan ukuran cetak fisik di semua layar.

### #107 — Tailwind CSS Color Shade Generator (50–950)

- **Tujuan.** Menghasilkan tangga warna 11 langkah (50–950) bergaya Tailwind dari satu warna dasar, dengan pratinjau penerapan nyata dan ekspor multi-format.
- **Engine & pustaka.** JS + **culori 4.0.2** (interpolasi OKLCH + gamut mapping). Metode yang dapat dipertahankan (dari karakter palet v4 yang teramati pada sumber `theme.css`-nya): warna dasar pengguna **dijangkarkan pada satu langkah** (default 500; pemilih jangkar 400/500/600 tersedia), lalu lightness OKLCH ditapaki dengan chroma yang menirus di ujung.
- **Interaktif (desktop) — WAJIB.** Satu warna dasar masuk → **tangga 11 swatch menganimasi masuk berurutan**; setiap swatch dapat diklik untuk mengunci/menyesuaikan individual (slider L/C/H mini per langkah); kurva L/C tergambar sebagai grafik kecil yang **titik kontrolnya bisa diseret** untuk membentuk ulang seluruh tangga; pratinjau penerapan langsung (tombol, badge, kartu, teks memakai tangga itu); pemeriksaan kontras mini per langkah terhadap putih/hitam (lencana rasio pada swatch). Ekspor multi-format: variabel CSS (HEX & OKLCH), konfigurasi Tailwind v4 (`@theme { --color-brand-500: … }`), JSON. Relative color syntax boleh ditawarkan sebagai output bonus, tidak pernah satu-satunya output (§1.D.8).
- **Mobile UX — WAJIB.** Tangga vertikal satu kolom dengan swatch besar (≥56px tinggi) yang bisa diketuk untuk menyalin; grafik kurva **disederhanakan secara jujur di mobile**: preset kurva (Linear/Lembut/Kontras) + satu slider "rentang gelap-terang" — kontrol titik bebas hanya desktop, dan perbedaan ini dinyatakan, bukan disembunyikan; ekspor sebagai bottom-sheet dengan tombol besar.
- **Input/Output.** Input: warna dasar (pola input #98), langkah jangkar, penyesuaian per langkah/kurva. Output: 11 nilai warna + ekspor CSS/Tailwind v4/JSON.
- **Batas jujur.** Skala Tailwind = 11 langkah 50,100,…,900,950 dan palet resmi v4 didefinisikan dalam OKLCH di `theme.css` — tetapi **tidak ditemukan algoritme generasi resmi yang dipublikasikan Tailwind**; palet resmi dikurasi manual. Hasil tool ini wajib dilabeli **"aproksimasi bergaya Tailwind"** — menyatakan hasil sebagai "warna resmi Tailwind" adalah klaim palsu (§5, Jebakan 13; kualifikasi klaim negatif: U4). Warna di luar gamut sRGB dipetakan dan **ditandai per langkah**.

### #108 — Fluid Typography clamp() Calculator

- **Tujuan.** Menghitung satu aturan `clamp()` tipografi fluid dari dua titik (viewport kecil→ukuran min, viewport besar→ukuran maks) secara grafis.
- **Engine & pustaka.** JS murni. Matematika: interpolasi linear — slope = (maxSize − minSize)/(maxVW − minVW); intercept = minSize − slope × minVW; PREFERRED = `Xvw + Yrem`. Memakai rem pada intercept menjaga penghormatan zoom/ukuran font pengguna (vw murni tidak diskalakan oleh pengaturan font root — dinyatakan sebagai panduan aksesibilitas).
- **Interaktif (desktop) — WAJIB.** **Dua titik pegangan pada grafik** (sumbu X = lebar viewport, sumbu Y = ukuran font): garis kemiringan fluid tergambar dan **ujung-ujungnya bisa diseret** (menyeret titik min/maks mengubah keempat angka); teks contoh raksasa "Aa" + paragraf contoh berubah ukuran mengikuti garis saat pengguna menyeret **slider viewport virtual** (mensimulasikan resize browser dengan animasi); kode `clamp()` terhitung langsung dengan pilihan unit (rem/px) dan toggle "vw murni / vw+rem"; tabel ukuran pada lebar umum (360/768/1280/1920) terisi otomatis.
- **Mobile UX — WAJIB.** Titik grafik ≥28px visual / **44px area sentuh** dan tetap bisa diseret, **dilengkapi input numerik presisi di bawahnya** (drag bukan satu-satunya jalur); slider viewport virtual adalah kontrol utama (ibu jari penuh lebar); teks contoh diskalakan **di dalam bingkai pratinjau tetap** agar halaman tidak ikut meluber.
- **Input/Output.** Input: min/max ukuran + min/max lebar viewport (via titik grafik, slider, atau numerik). Output: satu deklarasi `clamp()` siap salin + tabel ukuran.
- **Batas jujur.** Kalkulator menghasilkan **satu** aturan `clamp()` per gaya teks; skala tipografi utuh (banyak level) adalah pekerjaan berulang per level — tool boleh menyediakan daftar level, tetapi dilarang mengklaim sistem tipografi otomatis.

### #109 — SVG Optimizer & Path Minifier (`svg-optimizer`)

- **Tujuan.** Mengoptimalkan SVG (membuang metadata, memadatkan path, membersihkan ID, menggabungkan path, dsb.) dengan kendali per plugin dan bukti visual bahwa hasil tidak berubah — pola SVGOMG yang ditingkatkan.
- **Engine & pustaka.** **JS + SVGO 4.1.0 di Web Worker** (lazy, hanya di tool ini). SVGO adalah optimizer berarsitektur plugin: ±65 plugin di tarball, `preset-default` mengaktifkan ±35; inti `optimize()` adalah JS murni di atas AST dan **terbukti berjalan penuh di browser** — SVGOMG menjalankan SVGO yang sama di Web Worker dengan saklar per plugin dan pratinjau langsung. Bundle penuh terverifikasi 610,9 kB min / 188,7 kB gzip (§1.C). `svgpath` 2.7.0 dicatat sebagai opsi saja: SVGO sudah memiliki `convertPathData`, jadi svgpath **bukan** dependensi v1 kecuali tahap implementasi membuktikan kebutuhan terpisah. Tebakan TinyGo master plan **gugur oleh probe** (§3.A) — nama tool tetap "SVG Optimizer & Path Minifier" karena SVGO memang melakukan keduanya (convertPathData = optimasi data path).
- **Interaktif (desktop) — WAJIB.** Pratinjau SVG asli vs hasil **berdampingan dengan slider before/after** dan overlay perbedaan (kedua versi ditumpuk; toggle kedip untuk menemukan perubahan visual); setiap plugin adalah saklar dengan **penghitung hemat byte per plugin yang hidup** (matikan satu → total berubah + pratinjau berubah); panel statistik: ukuran awal/akhir/gzip dan persentase; **ikon peringatan pada saklar plugin berisiko** (`removeViewBox`, `cleanupIds`); seret-lepas berkas atau tempel kode; unduh hasil.
- **Mobile UX — WAJIB.** Pratinjau menumpuk vertikal dengan slider before/after sentuh; daftar plugin menjadi daftar kartu dengan **saklar besar (≥44px)** dikelompokkan "Aman / Lanjutan / Berisiko"; statistik ringkas sticky di bawah dengan tombol unduh utama di zona ibu jari; pemrosesan di Worker agar HP tidak membeku pada SVG besar.
- **Input/Output.** Input: berkas SVG atau kode tempel, pilihan plugin (default preset aman). Output: SVG teroptimasi (unduh/salin) + statistik per plugin.
- **Batas jujur.** Optimizer **dapat merusak** SVG yang dirujuk eksternal: `cleanupIds` mengganti ID yang mungkin dirujuk CSS/JS eksternal, `<use href="#…">` lintas berkas, atau animasi; `removeViewBox` mematahkan penskalaan responsif; menghapus `<title>`/`<desc>` mengurangi aksesibilitas; inlining gaya dapat mengubah kaskade. Karena itu: **default preset aman**, peringatan per plugin berisiko, dan pratinjau diff visual adalah mitigasi wajib — tool dilarang menjanjikan "tanpa risiko" (§5, Jebakan 7).

### #110 — SVG to PNG / JSX / Data URI Converter

- **Tujuan.** Mengonversi **sumber SVG** ke format turunan developer: PNG pada ukuran eksplisit, komponen JSX, dan Data URI — satu workspace konversi format. Batas terhadap Favicon Generator diatur di §4.C dan keputusan §7.3.
- **Engine & pustaka.** JS murni (platform DOMParser/XMLSerializer/Canvas) — tanpa pustaka. Jalur PNG: serialisasi `XMLSerializer` → Blob URL / data URI → `<img>` → canvas → `toBlob('image/png')`. JSX: transformasi atribut SVG→JSX (stroke-width → strokeWidth, class → className, komentar, `xlink:href` → `href`, dsb.) dilakukan **via parser DOM, bukan regex buta**. Data URI: pilihan encoding `utf8` (dengan %-encoding karakter wajib; umumnya lebih kecil untuk SVG teks) vs base64 (lebih aman-tempel); keduanya sah dan dinyatakan.
- **Interaktif (desktop) — WAJIB.** Pratinjau SVG hidup di panggung papan catur; mode PNG: slider skala (1×–8×) / lebar target dengan **pratinjau piksel nyata** (zoom 100% crop) + rincian ukuran berkas hasil **sebelum** unduh; mode JSX: pratinjau render + kode dengan penanda perubahan atribut; mode Data URI: penghitung panjang string langsung + pratinjau hasil tempel (gambar dirender ulang dari data URI-nya sendiri sebagai bukti). **Peringatan referensi eksternal muncul sebagai daftar temuan** (elemen `<image href="http…">`, font eksternal) **sebelum** konversi (§1.D.7).
- **Mobile UX — WAJIB.** Pratinjau di atas; pemilih mode sebagai segmented control besar; slider skala ibu-jari; tombol unduh sticky bawah; kode JSX/Data URI dalam panel gulir dengan tombol salin besar.
- **Input/Output.** Input: berkas SVG atau kode tempel; mode + parameter (skala/ukuran target, encoding Data URI). Output: PNG (unduh), JSX (salin/unduh), Data URI (salin).
- **Batas jujur.** SVG ber-skrip tidak akan berjalan dalam mode gambar (sesuai model keamanan platform — dan tool tidak menawarkannya); hasil PNG dari SVG ber-referensi-eksternal **bisa berbeda** dari tampilan sumber; font kustom di dalam SVG tidak tertanam otomatis; SVG tanpa width/height intrinsik memerlukan ukuran target eksplisit (rasio dari viewBox). **Kebijakan kanvas maksimum (keputusan §7.4): sisi terpanjang ekspor PNG dibatasi 8192px** — ini **kebijakan produk tool**, bukan klaim batas browser: batas luas/dimensi kanvas persis per browser tidak memiliki angka resmi seragam dan tercatat UNVERIFIED (U6).

### #111 — CSS Cubic-Bezier Easing Visualizer

- **Tujuan.** Mengajari dan merancang kurva easing `cubic-bezier()` dengan kurva yang bisa diseret dan demonstrasi animasi yang sinkron — bukan sekadar penampil angka.
- **Engine & pustaka.** JS murni (SVG untuk kurva + Web Animations API untuk demonstrasi). Fakta spek (CSS Easing Functions Level 1, W3C CR): kurva didefinisikan P0(0,0), P1(x1,y1), P2(x2,y2), P3(1,1); **x1 dan x2 wajib ∈ [0,1] — di luar itu seluruh deklarasi tidak valid dan diabaikan CSS**; y1/y2 bebas (boleh <0 atau >1 → overshoot/anticipation). Kata kunci: ease = (0.25, 0.1, 0.25, 1), ease-in = (0.42, 0, 1, 1), ease-out = (0, 0, 0.58, 1), ease-in-out = (0.42, 0, 0.58, 1), linear = (0, 0, 1, 1).
- **Interaktif (desktop) — WAJIB.** Kurva digambar sebagai **grafik SVG besar dengan dua handle yang bisa diseret** (P1/P2; sumbu waktu/progres); di sampingnya **panggung animasi**: bola/elemen meluncur, bar progres, dan grafik posisi-waktu yang menyorot titik berjalan — semua memakai kurva yang sama secara sinkron. Galeri preset kurva terkenal (easeOutExpo, easeInOutQuart, overshoot/back, Material emphasized) sebagai kartu mini; **perbandingan dua kurva berdampingan** (balapan dua bola); input numerik presisi 4 angka; kode `cubic-bezier()` + contoh `transition`/`animation` siap salin; zona y di luar [0,1] diberi arsir penanda "overshoot". **Drag handle x dikunci ke [0,1] dengan snap** (§5, Jebakan 10); y bebas.
- **Mobile UX — WAJIB.** Handle kurva ≥28px visual / **44px area sentuh** dengan drag Pointer Events; karena presisi ibu jari terbatas, tersedia **nudge pad (panah ±0,01/±0,05) untuk titik terpilih** + input numerik; balapan animasi **berjalan otomatis** (tidak bergantung hover); preset sebagai chip gulir.
- **Input/Output.** Input: drag handle, nudge, numerik, preset. Output: nilai `cubic-bezier(x1, y1, x2, y2)` + cuplikan `transition`/`animation` siap salin.
- **Batas jujur.** Visualizer mengajari `cubic-bezier()` dan kata kuncinya; `steps()` disebut sebagai konteks, bukan editor v1. `linear()` (CSS Easing Level 2, draf editor) **bukan fitur v1** — status dukungan lintas-browsernya UNVERIFIED (U7) dan hanya boleh disebut sebagai catatan masa depan.

### #112 — Aspect Ratio & Responsive Breakpoint Calculator

- **Tujuan.** Menghitung rasio aspek dari dimensi apa pun (dan sebaliknya) serta memetakan lebar viewport ke breakpoint acuan — dengan penggaris interaktif, bukan tabel statis.
- **Engine & pustaka.** JS murni (aritmetika; menyederhanakan rasio = bagi FPB). Acuan breakpoint **terverifikasi dari sumber `theme.css` Tailwind v4**: sm 40rem (640px), md 48rem (768px), lg 64rem (1024px), xl 80rem (1280px), 2xl 96rem (1536px) pada root 16px. `aspect-ratio` CSS = Baseline 2021. Rasio umum (16:9, 4:3, 1:1, 21:9, 3:2, 9:16) adalah konvensi industri.
- **Interaktif (desktop) — WAJIB.** Kotak pratinjau yang **tepinya bisa diseret** mengubah lebar/tinggi → rasio tersederhanakan + desimal diperbarui langsung dengan animasi; pemilih rasio preset sebagai **kartu visual berbentuk rasio itu sendiri**; kalkulator dimensi: kunci satu sisi, sisi lain mengikuti; panel breakpoint: **penggaris viewport interaktif** — seret lebar bingkai pratinjau melintasi breakpoint Tailwind (garis penanda menyala saat terlewati; nama breakpoint + media query tampil); daftar media query siap salin per breakpoint dengan pratinjau perilaku kotak contoh di tiap zona.
- **Mobile UX — WAJIB.** Menyeret tepi kotak memakai **handle sudut besar (≥44px)**; penggaris breakpoint menjadi slider penuh lebar; semua angka dapat diedit via stepper; hasil (rasio + media query) sticky di bawah dengan tombol salin.
- **Input/Output.** Input: dimensi (drag/numerik/preset), lebar viewport pada penggaris. Output: rasio tersederhanakan + desimal, dimensi pasangan, media query siap salin.
- **Batas jujur.** Breakpoint Tailwind adalah **satu** sistem acuan; angka breakpoint Bootstrap/MUI **tidak diverifikasi dalam riset ini** sehingga **tidak ditampilkan di v1** (menambahkannya mensyaratkan verifikasi tersendiri). Dimensi perangkat persis per model HP berubah tiap tahun — tool memakai **kelas lebar**, dan dilarang menampilkan "daftar perangkat populer" sebagai data pasti.

---

## 3. Arsitektur

### A. Keputusan engine: 15/15 JS — TANPA modul Wasm baru, dan tebakan TinyGo #109 gugur oleh probe

Master plan menebak JS untuk 14 tool dan **TinyGo untuk #109**. Verifikasi **membantah tepat satu tebakan itu** — satu-satunya tempat rencana induk berani menebak Wasm:

| Tool | Tebakan master plan | Keputusan spek | Bukti penentu |
| :--- | :--- | :--- | :--- |
| #98 | JS | **JS (culori)** ✓ | culori mencakup semua mode kecuali CMYK (§1.D.1) |
| #99 | JS | **JS (culori `wcag`)** ✓ | Formula luminansi/kontras culori terverifikasi bekerja pada kanal linear |
| #100 | JS | **JS (culori `deficiency` + Canvas)** ✓ | Matriks Machado sudah diimplementasikan culori dari paper-nya |
| #101 | JS | **JS murni** ✓ | Pekerjaan DOM/gradien; renderer browser adalah pratinjau yang akurat |
| #102 | JS | **JS murni** ✓ | State → deklarasi `box-shadow`; tidak ada komputasi berat |
| #103 | JS | **JS murni** ✓ | `backdrop-filter` & bayangan adalah fitur platform |
| #104 | JS | **JS murni (DOM)** ✓ | Playground adalah manipulasi DOM hidup |
| #105 | JS | **JS murni (SVG editor)** ✓ | Editor titik adalah SVG/DOM |
| #106 | JS | **JS murni** ✓ | Aritmetika satuan |
| #107 | JS | **JS (culori)** ✓ | Interpolasi OKLCH + gamut mapping culori |
| #108 | JS | **JS murni** ✓ | Interpolasi linear + grafik SVG |
| #109 | **TinyGo** | **JS (SVGO di Web Worker)** ✗ **DIBANTAH** | Probe di bawah: jalur Go hanya minifier, 2,4× lebih besar dari SVGO utuh, kemampuan sebagian kecil |
| #110 | JS | **JS murni (DOM/Canvas platform)** ✓ | Jalur `<img>`→canvas adalah API platform untuk persis pekerjaan ini |
| #111 | JS | **JS murni (SVG + WAAPI)** ✓ | Kurva & demonstrasi adalah SVG/WAAPI |
| #112 | JS | **JS murni** ✓ | Aritmetika FPB + penggaris DOM |

**Bukti penentu #109 (probe build nyata dalam riset, 8 Desember 2026 — program minimal minify SVG via `syscall/js`, resep repo `-trimpath -ldflags="-s -w"`; TinyGo 0.45.0 `-target wasm`):**

| Jalur | Mentah | gzip |
| :--- | :--- | :--- |
| Go 1.27.4 standar → Wasm (`tdewolff/minify` v2.25.0, modul SVG saja) | 5.760.278 B | 1.618.743 B |
| TinyGo 0.45.0 → Wasm (idem, berhasil kompilasi) | 1.235.701 B | **452.819 B** |
| SVGO 4.1.0 JS (bundle penuh termasuk dependensi) | 610,9 kB min | **188,7 kB gzip** |

Tiga fakta yang membunuh jalur Go: (1) `tdewolff/minify` adalah **minifier spasi, bukan optimizer ber-plugin** — tanpa `convertPathData`, tanpa `cleanupIds`, tanpa penggabungan path, tanpa sistem plugin; README proyeknya sendiri memuat TODO bahwa minifier SVG-nya lambat. (2) Bahkan pada kompilator terbaiknya, Wasm-nya **2,4× lebih berat dari seluruh bundle SVGO JS** sambil melakukan sebagian kecil pekerjaannya. (3) Menulis optimizer SVG dari nol di Go/TinyGo (parser XML + ±35 transformasi preset-default) adalah proyek multi-sprint tanpa pustaka pendukung — di luar akal untuk satu tool. Sebaliknya SVGO **terbukti berjalan penuh di browser**: SVGOMG menjalankan SVGO yang sama di dalam Web Worker, dengan saklar per plugin dan pratinjau langsung — bukti produksi bertahun-tahun, bukan klaim.

**Konsekuensi arsitektur:** Kategori 7 adalah kategori pertama **tanpa modul Wasm baru sama sekali** — tidak ada biaya build Wasm, tidak ada gerbang ukuran Wasm, tidak ada `wasm_exec.js` baru. Satu-satunya muatan lazy berarti adalah SVGO (hanya #109, di Worker) dan culori per-fungsi (kecil) di empat tool warna. CSP situs tidak berubah; tidak ada origin eksternal baru.

### B. Modul bersama, Worker & guardrail

- **Modul warna bersama** (`src/lib/color-pipeline/` — nama final di tahap perencanaan): satu pembungkus culori yang dipakai #98/#99/#100/#107 — parsing/format warna, gamut mapping, luminansi/kontras WCAG, filter defisiensi, dan formula CMYK naif #98 (dengan labelnya) hidup di satu tempat dan terkunci uji vektor (§3.C). Empat tool berbagi **kode mesin**, bukan halaman (§4.G). Pola input warna (picker, slider kanal, kartu format) adalah komponen bersama yang dipakai ulang #98/#99/#100/#107.
- **Komponen generator CSS bersama:** panel kode + tombol salin (dengan micro-animation sukses), slider ibu-jari, chip preset, dan pola bottom-sheet mobile dipakai ulang #101–#105, #107, #108, #111, #112 — konsistensi kontrol adalah fitur, dan setiap komponen wajib memenuhi kontrak sentuh §1.B.5 (area ≥44px, alternatif non-drag).
- **Worker:** `svg-optimizer-worker.ts` untuk #109 (SVGO `optimize()` dengan konfigurasi plugin dari UI; progres & hasil per konfigurasi; dapat dibatalkan dengan terminate+respawn, pola worker repo). #100 memproses gambar besar secara chunked/asinkron (jalur Worker/OffscreenCanvas direncanakan di tahap perencanaan; UI tidak boleh membeku dan progres wajib tampil). Tool lain berjalan di main thread karena pekerjaannya adalah manipulasi DOM/state ringan — tidak ada Worker seremonial.
- **Kontrak drag bersama:** semua permukaan drag (stop gradien, handle shadow/bezier/clip-path, titik grafik #108, tepi kotak #112) memakai Pointer Events + `touch-action: none` + penangkapan pointer, dan setiap permukaan drag wajib mendaftarkan **alternatif non-drag**-nya (stepper/nudge/numerik sesuai §2 masing-masing tool). Drag x pada #111 dikunci [0,1] di lapisan state, bukan hanya di UI.
- **Gate ukuran:** tidak ada gate Wasm. Gate JS kategori ini: chunk SVGO hanya ada di halaman #109 dan dimuat lazy saat tool dipakai; chunk culori per tool berasal dari impor per-fungsi (dilarang mengimpor culori utuh per tool). **Aturan ukur-dari-dist (mengikat, pola kategori sebelumnya):** ukuran graf produksi final per tool diukur dari `dist/` pada tahap implementasi — termasuk **ukuran subset plugin SVGO v1** (U5) — dan dilaporkan; angka bundlephobia di spek ini adalah bukti arah keputusan, bukan anggaran byte final (U10).
- **Struktur direktori (mengikuti pola kategori lain):**
  - `src/lib/color-pipeline/` (pembungkus culori, CMYK naif, kontras, defisiensi, tangga warna)
  - `src/lib/css-pipeline/` (state→CSS untuk generator, helper clamp/easing/rasio)
  - `src/workers/svg-optimizer-worker.ts` (SVGO)
  - `src/components/design/` (panggung warna, picker 2D, strip gradien, editor titik, panggung playground, panel kode bersama)
  - Registry: 15 entri `src/content/tools/*.json` + entri `CATEGORY_INTROS` untuk "Desain, CSS, Warna & SVG" (slug `desain-css-warna-svg`).
- **Kewajiban registry (tahap perencanaan/build, mengikat):** kategori ini memerlukan **15 pasangan `TOOL_GRADIENTS` yang berbeda satu sama lain** untuk #98–#112 plus pasangan gradien kategori. **Pemeriksaan tabrakan gradien adalah kewajiban eksplisit tahap perencanaan** — preseden kehati-hatiannya nyata: repo sudah memiliki duplikat gradien yang diketahui (pasangan `base64-to-image` vs `merge-pdf`; kategori `Matematika` vs `exif-viewer`; kategori Kriptografi/Hash & Crypto vs `sha256-hash`). Perencanaan wajib memeriksa 15 pasangan baru terhadap **seluruh** pasangan yang sudah terdaftar dan melaporkan hasil pemeriksaannya; duplikat baru tidak boleh lolos diam-diam seperti preseden-preseden itu.

### C. Strategi pengujian & quality gates (wajib lolos sebelum selesai)

- **Tes Node untuk modul warna:** vektor konversi yang diketahui benar untuk setiap format #98 (termasuk Lab D50 vs Lab65 yang **berbeda** hasilnya — tes harus membuktikan mode yang benar yang dipakai per konteks), gamut mapping untuk warna OKLCH di luar sRGB (hasil = warna hasil mapping yang diharapkan, bukan clipping mentah), dan CMYK naif pada warna primer (K=0 untuk putih; C=M=Y=0,K=1 untuk hitam).
- **Tes kontras #99:** fixture pasangan warna dengan rasio yang diketahui; **fixture batas 4,499… harus berputus GAGAL untuk AA normal** dan fixture tepat 4,5 harus LULUS (mengunci Jebakan 2); putusan non-teks 3:1; panel APCA (bila lisensi U9 terselesaikan) diuji hanya sebagai panel terlabel, tidak pernah sebagai putusan.
- **Tes defisiensi #100:** vektor warna yang disimulasikan matriks Machado pada severity 0 (= identitas), 0,5, dan 1 untuk ketiga tipe, dibandingkan terhadap keluaran culori `deficiency.js` langsung; achromatopsia = luminansi murni.
- **Tes generator CSS:** state→string untuk gradien (termasuk ruang interpolasi & metode hue tertulis di output), box-shadow berlapis, clamp() (slope/intercept pada titik-titik yang diketahui), cubic-bezier (**x di luar [0,1] tidak dapat dihasilkan dari state editor**), rasio tersederhanakan (FPB), tangga #107 (11 langkah, jangkar pada langkah yang dipilih, label aproksimasi ada di UI), breakpoint #112 persis nilai §2.
- **Tes SVG:** #109 — fixture SVG dengan ID yang dirujuk `<use>` internal, animasi SMIL, dan `<title>`: preset aman tidak boleh mematahkan referensi internal; saklar berisiko menampilkan peringatan; statistik byte per plugin konsisten dengan total. #110 — fixture SVG self-contained → PNG ter-render; fixture ber-referensi eksternal → **peringatan muncul sebelum konversi**; transformasi JSX via parser (atribut berhifen menjadi camelCase); Data URI utf8 ter-decode kembali ke SVG asal; ekspor PNG menolak target di atas kebijakan 8192px (§7.4) dengan penjelasan kebijakan.
- **Build hijau** (`npm run build`) dan **CDP smoke lewat jalur UI asli per tool**: 0 *console error*, 0 *external request*, beranda 0-Wasm dan 0 chunk SVGO.
- **Gerbang interaktif & mobile (khusus kategori ini, mengikat):** untuk setiap tool, screenshot review wajib menyertakan **keadaan terisi/berinteraksi** (bukan hanya halaman kosong) pada lebar mobile 390px **dan** desktop; audit `tests/responsive-audit.mjs` = 0 meluber pada 390px termasuk keadaan terisi; dan pemeriksaan manual bahwa setiap permukaan drag memiliki alternatif non-drag yang berfungsi serta semua handle/aksi berarea sentuh ≥44px. Tool yang hanya lulus sebagai form statis **tidak** memenuhi Definition of Done kategori ini (§1.B.4–5).

---

## 4. Resolusi Overlap dengan Tool yang Sudah Live

Prinsipnya sama dengan kategori sebelumnya: tool yang sudah live tidak diduplikasi; tool Kategori 7 melakukan hal yang **berbeda**, dan halaman-halamannya saling menautkan. Semua tool pembanding di bawah diperiksa dari registry repo (`src/content/tools/*.json`, 126 tool) pada tahap riset.

### A. Color Palette Extractor (Kategori 1) vs #98/#99/#100/#107

Palette Extractor **menghasilkan** warna dari gambar (K-Means → HEX + proporsi). Batasnya bersih dan tidak memerlukan keputusan pemilik:

| Aspek | Pemilik | Aturan |
| :--- | :--- | :--- |
| Ekstraksi palet dominan dari foto | **Palette Extractor** | Tool Kategori 7 tidak mengekstrak warna dari gambar |
| Konversi warna yang diberikan pengguna antar format | **#98** | Palette Extractor tidak menjadi konverter umum |
| Penilaian kontras pasangan warna | **#99** | Hasil palet menautkan "cek kontras" ke #99 |
| Simulasi defisiensi atas warna/gambar | **#100** | Mode gambar #100 adalah simulasi, **bukan** ekstraksi (pekerjaan berbeda dari Palette Extractor) |
| Generasi tangga warna dari satu warna dasar | **#107** | Hasil palet menautkan "buat tangga Tailwind" ke #107 |

Tautan silang dua arah diatur seperti tabel: hasil Palette Extractor menawarkan #99/#100/#107; tool Kategori 7 tidak menautkan balik fitur ekstraksi apa pun.

### B. Code Minifier & Beautifier (Kategori 3) vs generator CSS #101–#105/#107 dan #109

Code Minifier & Beautifier meminifikasi/memformat dokumen HTML/CSS/JS/TS (Prettier + tdewolff versi JS) dan **tidak menyentuh SVG sama sekali** (deskripsi registry-nya eksplisit empat bahasa itu) → **#109 bukan duplikat**. Output CSS dari #101–#105/#107 adalah *generator snippet* (satu-dua deklarasi siap tempel yang lahir dari manipulasi visual), bukan beautifier/minifier dokumen — batas standar generator vs formatter, sama seperti tool generator lain yang sudah hidup berdampingan. Aturan: generator Kategori 7 tidak menambah mode "format/minify dokumen CSS"; Code Minifier tidak menambah editor visual.

### C. Favicon & App Icon Pack Generator (Kategori 1) vs #110

Favicon Generator membuat **paket ikon** dari gambar sumber (multi-ukuran + ICO + manifest untuk ikon yang dapat diinstal). #110 mengonversi **sumber SVG** ke PNG skala pilihan / JSX / Data URI. Gambar ulang batasnya (keputusan §7.3):

| Aspek | Pemilik | Aturan |
| :--- | :--- | :--- |
| Paket favicon/app-icon: multi-ukuran, ICO, manifest, ikon installable | **Favicon Generator** | #110 tidak membuat ICO, manifest, atau paket ikon |
| Konversi format tunggal berorientasi developer dari sumber SVG: PNG dengan kontrol skala/ukuran piksel presisi | **#110** | Wilayah PNG #110 adalah konversi presisi, bukan paket ikon |
| SVG → JSX dan SVG → Data URI | **#110 secara eksklusif** | Favicon Generator tidak menawarkan keduanya |

Satu butir penentu ketajaman batas ini **belum terverifikasi**: apakah Favicon Generator yang sudah terbit menerima input SVG (registry tidak menyatakannya) — tercatat sebagai **UNVERIFIED U8 (§6.B)** dan wajib dicek dari implementasinya pada tahap perencanaan. Bila pengecekan itu membuktikan tumpang tindih PNG-dari-SVG yang identik, #110 tetap dibenarkan oleh JSX/Data URI; penajaman ulang batas hanya menjadi soal pemilik bila duplikasi PNG-nya terbukti identik, bukan sebagian.

### D. Screenshot Mockup Frame Generator (Kategori 1) vs #101

Screenshot Mockup memakai latar gradien sebagai **fitur kecil di dalam** tool bingkai — bukan generator gradien. Bukan tumpang tindih: #101 adalah editor gradien penuh (stop/interpolasi/arah) yang outputnya kode; Mockup tidak mengekspor deklarasi gradien dan tidak menambah editor stop.

### E. #68 QR Code Generator & #96 QR Code Generator (Kategori 6) vs #98

#68/#96 memiliki pewarnaan QR sederhana (pemilihan warna modul pada #96) — bukan tool warna umum. #98 tidak menduplikasi (tidak ada fitur QR di #98), dan tool QR tidak menjadi konverter warna umum. Batas bersih; tautan silang opsional dari pemilih warna QR ke #98 untuk konversi lanjutan.

### F. Image Filters & Adjustments (Kategori 1) vs #100

Image Filters menyesuaikan foto (brightness/contrast/dsb. via Go Wasm) — pekerjaan *penyesuaian*. Mode gambar #100 adalah *simulasi defisiensi* atas foto — pekerjaan berbeda dengan model ilmiah bernama (Machado). Batas bersih; tautan silang opsional ("simulasikan defisiensi" dari hasil filter, dan sebaliknya tidak ada penyesuaian foto di #100).

### G. Di dalam kategori sendiri: #98 vs #99 vs #100 vs #107

Keempatnya berbagi mesin culori yang sama tetapi empat pekerjaan berbeda — konversi (#98), penilaian pasangan (#99), simulasi persepsi (#100), generasi tangga (#107). **Jangan digabung**: pola kategori lain (satu tool = satu pekerjaan) dipertahankan. Yang dibagi adalah *kode mesinnya* (satu modul warna bersama, §3.B), bukan halamannya. Aturan yang sama berlaku bagi keluarga generator CSS: setiap generator adalah halamannya sendiri.

---

## 5. Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada korpus lama rentan melakukan kesalahan pada titik-titik berikut. Semua poin ini berstatus **wajib dipatuhi**; faktanya menelusur ke register terverifikasi §6.A.

### Jebakan 1: Kontras dihitung di ruang gamma

Menghitung luminansi dari nilai sRGB 0–255 tanpa linearisasi menghasilkan rasio yang salah (terutama warna gelap). Yang benar: linearisasi dulu (ambang 0,04045), bobot pada kanal **linear**. culori `wcag.js` melakukannya dengan benar — jangan tulis ulang sembarangan, dan jangan "mengoreksi" rumusnya dari ingatan blog.

### Jebakan 2: Pembulatan putusan WCAG

Menampilkan "4,5:1" untuk nilai 4,499 dan menandainya lulus = ketidakpatuhan yang diproduksi tool sendiri. Bandingkan **nilai mentah**; tampilan boleh dibulatkan, putusan tidak. 4,499:1 TIDAK memenuhi 4,5:1.

### Jebakan 3: Simulasi CVD dengan tukar-kanal naif

"Protanopia = nol-kan kanal merah" adalah karikatur yang salah secara ilmiah. Yang benar: matriks **Machado** (atau Brettel/Viénot) sebagaimana dipublikasikan, diterapkan pada nilai RGB sebagaimana modelnya menyatakan — dan jangan "memperbaiki" model dengan linearisasi tambahan tanpa dasar.

### Jebakan 4: Mencampur Lab D50 dan D65

CSS `lab()` = **D50**; banyak rumus blog memakai Lab D65. Selisihnya kecil tapi nyata dan mengacaukan perbandingan deltaE. Pakai mode yang benar per konteks — culori memisahkannya secara eksplisit (`lab` vs `lab65`); jangan menyamakan keduanya.

### Jebakan 5: Interpolasi gradien sRGB untuk hue jauh

Titik tengah mati/abu-abu pada gradien biru→kuning di ruang default **bukan bug renderer** — itu perilaku default spek. Tool harus menawarkan **dan mendemonstrasikan** ruang interpolasi (oklch/oklab) serta metode hue; jangan menjanjikan hasil oklch dari renderer yang tidak diminta menggunakannya.

### Jebakan 6: Menganggap angka CMYK sebagai kebenaran cetak

Tanpa profil ICC, CMYK dari rumus naif hanyalah tebakan layar. Label "aproksimasi layar (naif), bukan proof cetak" wajib menempel pada output #98 — menghapus label demi tampilan bersih adalah pelanggaran spek.

### Jebakan 7: Optimizer SVG merusak referensi

`cleanupIds` mengganti ID yang mungkin dirujuk CSS/JS eksternal, `<use href="#…">` lintas berkas, atau animasi; `removeViewBox` mematahkan penskalaan responsif; menghapus `<title>`/`<desc>` mengurangi aksesibilitas; meng-inlining gaya dapat mengubah kaskade. Default aman + peringatan per plugin berisiko + pratinjau diff visual adalah mitigasinya — bukan janji "tanpa risiko".

### Jebakan 8: SVG dalam `<img>` tidak memuat sumber eksternal & tidak menjalankan skrip

Hasil PNG dari SVG ber-font/gambar eksternal akan **berbeda** dari yang pengguna lihat di editornya. #110 wajib mendeteksi referensi eksternal dan memperingatkan **sebelum** konversi — diam adalah kegagalan tool, bukan kejutan yang wajar.

### Jebakan 9: Canvas tainted

`getImageData`/`toBlob` melempar pada kanvas yang tercemar asal lintas-origin tanpa CORS. #100/#110 bekerja pada berkas lokal/data URI sendiri — jangan menambahkan fitur "muat dari URL" tanpa memahami konsekuensinya.

### Jebakan 10: `cubic-bezier` x di luar [0,1] = seluruh deklarasi dibuang browser

Editor harus **mengunci drag handle x ke [0,1]** (dengan snap) di lapisan state — bukan membiarkan pengguna menggambar kurva yang diam-diam tidak valid. Sebaliknya y harus **bebas** (overshoot sah); mengunci y ke [0,1] sama salahnya.

### Jebakan 11: Radius blob dalam % tidak simetris maknanya

% horizontal mengacu lebar, % vertikal mengacu tinggi — blob "50%" di semua sudut **bukan** lingkaran pada kotak tak-persegi. Pratinjau #105 harus memakai kotak contoh yang bisa diubah aspeknya agar ini terlihat, bukan kotak persegi yang menyembunyikannya.

### Jebakan 12: `em` ≠ `rem`, dan root ≠ 16px selalu

Mengunci 16px tanpa menyatakan asumsi menyesatkan pengguna dengan root kustom. #106 wajib membiarkan root disetel dan menyatakan asumsinya; dan panduan aksesibilitas `clamp()` #108 harus menyebut rem pada intercept (vw murni pada font mengabaikan zoom teks).

### Jebakan 13: Mengklaim tangga warna sebagai "resmi Tailwind"

Tidak ditemukan rumus generasi resmi; yang ada adalah palet kurasi (v4: nilai OKLCH di `theme.css`). Tool menghasilkan **aproksimasi bergaya sama** — labeli. Menulis "generator warna resmi Tailwind" di UI/deskripsi adalah klaim palsu.

### Jebakan 14: APCA ditampilkan sebagai syarat

APCA bukan syarat WCAG apa pun: WCAG 3 masih Working Draft dan algoritma kontrasnya "yet to be determined". Menampilkan APCA sebagai "syarat WCAG 3" atau sebagai putusan lulus/gagal adalah pelanggaran kejujuran terbesar yang mungkin di kategori ini. Panel beta berlabel (§7.1) atau tidak sama sekali.

### Jebakan 15: EyeDropper dijanjikan ke semua pengguna

EyeDropper adalah Chromium-desktop-saja dan hanya mengembalikan `sRGBHex`. Di Firefox/Safari/mobile tombolnya **tidak boleh ada** — jalur pilih warnanya adalah pemilih warna native `<input type="color">`. Menampilkan tombol mati demi konsistensi tampilan adalah pelanggaran §1.B.7.

---

## 6. Lampiran Verifikasi

### A. Metode & register fakta terverifikasi

Seluruh klaim di dokumen ini menelusur ke laporan riset `research_notes/kategori-7-desain-css-warna-svg-20261208/report.md`, diverifikasi **8 Desember 2026** dengan metode: "Registry" = `npm view` nyata; "Tarball" = paket diunduh dan sumbernya dibaca langsung; "Bundlephobia" = angka layanan itu, diakses 2026-12-08 (kualifikasi U10); "Probe" = build Go→Wasm nyata yang dieksekusi dalam riset; "Primer" = dokumen W3C/MDN/BCD/sumber proyek.

| # | Fakta | Sumber primer |
| :--- | :--- | :--- |
| F1 | culori **4.0.2**; mode lengkap incl. oklch/oklab/lab/lch (D50)/lab65/p3/rec2020; deficiency = Machado; ada `wcag.js` & `toGamut`; **tanpa CMYK** | Tarball npm culori-4.0.2 dibaca langsung (`src/`, `src/deficiency.js`, `src/wcag.js`) |
| F2 | culori **60,7 kB min / 21,7 kB gzip**; colord core 6,6/2,2; chroma-js 41,3/16,3; colorjs.io 79,8/31,6; svgo **610,9/188,7** (kB min/gzip) | Bundlephobia, diakses 2026-12-08 |
| F3 | colord **2.14.1** punya plugin cmyk/lab/lch/xyz/oklab/oklch/a11y (a11y berbasis WCAG 2.0) | Tarball colord-2.14.1 (`plugins/*.d.ts`) |
| F4 | tinycolor2 1.6.0 tak diubah sejak 2023-07-08 | Registry (`time.modified`) |
| F5 | WCAG 2.2 Rekomendasi W3C (12 Des 2024): formula luminansi (ambang 0,04045), rasio (L+0,05)/(L+0,05), AA 4,5/3, AAA 7/4,5, non-teks 3:1, teks besar 18pt/14pt-bold, **tanpa pembulatan putusan** | W3C WCAG 2.2 + dokumen Understanding |
| F6 | WCAG 3 = Working Draft 10 Sep 2026; algoritma kontras "yet to be determined"; APCA tidak dinamai di dalamnya; `apca-w3` npm 0.1.9 (2022, basi) | Draf W3C WCAG 3 + Registry |
| F7 | Machado et al. 2009, doi 10.1109/TVCG.2009.113 — model CVD bergradasi keparahan | Komentar sumber culori `deficiency.js` mengutip paper & matriks penulis |
| F8 | EyeDropper: Chromium desktop (Chrome/Edge 95+, Opera 81+), secure context, hasil `sRGBHex`; Firefox negatif; Safari & semua mobile: tidak ada | MDN BCD |
| F9 | Tailwind v4: palet default dalam OKLCH; breakpoint sm 40rem/md 48rem/lg 64rem/xl 80rem/2xl 96rem; versi npm terbaru **4.3.5** | `theme.css` sumber tailwindlabs/tailwindcss + Registry |
| F10 | Skala shade Tailwind = 11 langkah 50–950; **tidak ditemukan** algoritme generasi resmi (klaim negatif — kualifikasi U4) | `theme.css` v4 (nama token) + ketiadaan dokumentasi algoritme |
| F11 | SVGO **4.1.0**: ±65 plugin, preset-default ±35, dependensi sax/css-tree/csso/css-select; SVGOMG menjalankannya di Web Worker browser | Tarball svgo-4.1.0 + dokumentasi proyek SVGOMG |
| F12 | `tdewolff/minify` **v2.25.0** ada & punya minifier SVG (bukan optimizer); README-nya sendiri menandai minifier SVG-nya lambat | proxy.golang.org `@latest` + README GitHub |
| F13 | **Probe Wasm #109**: Go std 5.760.278 B / 1.618.743 B gzip; TinyGo 1.235.701 B / **452.819 B gzip** (minify SVG saja) | **Probe build nyata dalam riset** (Go 1.27.4, TinyGo 0.45.0) |
| F14 | cubic-bezier: x1,x2 ∈ [0,1] atau tidak valid; y bebas; ease = (0.25, 0.1, 0.25, 1), ease-in = (0.42, 0, 1, 1), ease-out = (0, 0, 0.58, 1), ease-in-out = (0.42, 0, 0.58, 1), linear = (0, 0, 1, 1) | CSS Easing Functions Level 1 (W3C CR) §2.2 + MDN |
| F15 | `oklch()`/`color-mix()` Baseline 2023; relative color syntax Baseline baru sejak Sep 2024 | Data web-features/Baseline (kualifikasi versi persis: U1) |
| F16 | svgpath **2.7.0** (44.085 B), svg-path-bbox 2.1.0, svg-pathdata 9.0.0 — ada & nyata | Registry |
| F17 | 1pt = 4/3 px (1in = 96px, 1pt = 1/72in) | CSS Values & Units (jangkar unit absolut) |

### B. Daftar UNVERIFIED (tidak boleh dikutip sebagai fakta)

Sepuluh butir berikut dibawa **utuh** dari register UNVERIFIED laporan riset (U1–U10). Tidak satu pun boleh dipromosikan menjadi klaim desain, angka UI, atau teks pemasaran tanpa verifikasi tersendiri yang tercatat.

| # | Item | Mengapa belum terbukti |
| :--- | :--- | :--- |
| U1 | Nomor versi persis Safari untuk `oklch()` tanpa awalan (15.4 vs 16.2) & versi Chrome relative-color (119/122/125) | Sumber sekunder saling konflik; cek BCD langsung bila angka persisnya dibutuhkan |
| U2 | Versi Safari untuk `backdrop-filter` tanpa awalan `-webkit-` | Tidak dicek ke BCD dalam riset ini — relevan untuk fallback #103 |
| U3 | Statistik prevalensi tiap tipe defisiensi warna | Tidak ada sumber primer yang dibuka; **jangan tampilkan angka populasi** di #100 |
| U4 | "Tailwind tidak pernah memublikasikan algoritme shade" adalah klaim negatif | Konsisten dengan dokumentasi yang ada, tetapi ketiadaan tidak bisa dibuktikan tuntas; rumuskan sebagai "tidak ditemukan algoritme resmi" |
| U5 | Ukuran bundle subset plugin SVGO untuk v1 #109 | Bundlephobia hanya memberi bundle penuh; ukur saat implementasi memilih subset (kewajiban §3.B) |
| U6 | Batas luas/dimensi kanvas maksimum per browser untuk ekspor PNG #110 | Tidak ada angka resmi seragam antar browser — karena itu batas 8192px di §7.4 adalah **kebijakan tool**, bukan fakta |
| U7 | Status dukungan `linear()` easing (CSS Easing 2) lintas browser | Draf editor; hanya dukungan Chrome yang diketahui — verifikasi bila ingin disebut; bukan fitur v1 #111 |
| U8 | Apakah Favicon Generator yang sudah terbit menerima input SVG | Registry tidak menyatakannya; cek implementasinya di tahap perencanaan (menentukan ketajaman batas #110, §4.C) |
| U9 | Lisensi & versi acuan terkini algoritme APCA di repo apca-w3 (npm basi di 0.1.9/2022) | Repo GitHub tidak dibuka dalam riset ini; **wajib terselesaikan sebelum panel APCA #99 diimplementasikan** (§7.1) |
| U10 | Angka gzip bundlephobia untuk SVGO adalah estimasi layanan pihak ketiga atas paket npm | Bukan pengukuran build proyek sendiri; cukup untuk putusan arah (selisih 2,4×), bukan untuk anggaran byte final |

---

## 7. Keputusan Pemilik (diadopsi sebagai keputusan kerja)

Butir-butir berikut berasal dari §I laporan riset ("keputusan yang hanya bisa diambil pemilik"). Mengikuti pola proyek yang berlaku, keempatnya **diadopsi sebagai keputusan kerja** — berlaku untuk perencanaan dan implementasi sampai pemilik (Aris) mengarahkannya lain. Setiap keputusan mencatat rasionalnya agar dapat diarahkan ulang dengan informasi penuh.

### 7.1 APCA di #99: DITAMPILKAN sebagai panel opini kedua berlabel beta; putusan tetap WCAG 2.2

**Keputusan:** #99 menjadikan **WCAG 2.2 sebagai satu-satunya putusan** lulus/gagal. APCA ditampilkan di panel terpisah yang terlabeli menonjol **"beta — bukan standar; WCAG 3 belum menetapkan algoritme"**, menyajikan nilai Lc-nya sebagai opini kedua edukatif. **Rasional:** nilai edukasi APCA nyata (ia menangkap efek ukuran font & polaritas yang tidak dilihat rasio simetris WCAG), tetapi status normatifnya nol — WCAG 3 masih Working Draft yang algoritma kontrasnya "yet to be determined" dan tidak menamai APCA (F6). Menampilkannya tanpa label, atau sebagai syarat, adalah klaim palsu (Jebakan 14). **Syarat pelaksanaan:** implementasi panel ini berarti mem-port algoritme dari repo apca-w3 (paket npm-nya basi di 0.1.9/2022) dan karena itu **hanya berjalan setelah butir lisensi U9 terselesaikan** di tahap perencanaan; bila lisensi tidak dapat diverifikasi bersih, panel ditunda — putusan WCAG 2.2 tidak bergantung padanya sama sekali.

### 7.2 Mode tantangan #104: DITUNDA dari v1

**Keputusan:** Mode tantangan/latihan ("susun jadi seperti ini") pada playground Grid/Flexbox **tidak masuk v1**. **Rasional:** rekomendasi riset — playground inti (Grid + Flex yang hidup, drag/stepper, ekspor kode) sudah merupakan tool terbesar di kategori ini; mode tantangan adalah sistem kedua (bank soal, penilaian keadaan, progres) yang akan mengencerkan kualitas inti bila dipaksakan dalam sprint yang sama. Penundaan ini mengikat UI dan deskripsi tool: tidak boleh ada janji mode tantangan di v1 (§2 #104).

### 7.3 Batas #110 vs Favicon Generator: #110 = workspace konversi format; paket ikon tetap milik Favicon Generator

**Keputusan:** Batas digambar sebagaimana §4.C — **#110 adalah workspace konversi format tunggal berorientasi developer** (PNG pada ukuran/skala eksplisit, JSX, Data URI — dua yang terakhir eksklusif miliknya), sedangkan **pembuatan favicon/paket ikon** (multi-ukuran, ICO, manifest, ikon yang dapat diinstal) **tetap wilayah Favicon Generator**; #110 dilarang membuat ICO/manifest/paket ikon. **Rasional:** titik temu kedua tool hanyalah "PNG dari SVG"; pekerjaan, pengguna, dan output paketnya berbeda, dan JSX/Data URI memberi #110 justifikasi independen penuh. **Catatan terbuka:** apakah Favicon Generator yang sudah terbit menerima input SVG masih **UNVERIFIED (U8)** dan wajib dicek pada tahap perencanaan; hasil cek itu menajamkan batas tetapi tidak mengubah keputusan ini kecuali terbukti ada duplikasi PNG yang identik.

### 7.4 Kebijakan kanvas maksimum ekspor PNG #110: sisi terpanjang 8192px

**Keputusan:** Ekspor PNG #110 dibatasi pada **sisi terpanjang 8192px** (pilihan skala 1×–8× dan lebar target sama-sama tunduk pada batas ini; target di atasnya ditolak dengan penjelasan bahwa ini batas kebijakan tool). **Rasional:** batas luas/dimensi kanvas persis per browser **tidak memiliki angka resmi seragam (UNVERIFIED U6)**, sehingga spek tidak boleh berpura-pura mengutip batas browser; yang dapat ditetapkan secara sah adalah **kebijakan produk** yang waras — 8192px menampung kebutuhan ekspor realistis (retina berlipat, cetak kecil) sambil menjaga memori kanvas tetap dalam kendali di perangkat seluler. Angka ini dilabeli di UI sebagai batas tool, persis seperti batas produk di kategori sebelumnya — bukan sebagai klaim tentang browser pengguna.
