# Rencana Kategori 7 — Desain, CSS, Warna & SVG (Tool #98–#112)

Sumber konsep: `docs/concepts/kategori-7/spec.md` (spesifikasi
produksi Kategori 7, **ditulis oleh Muse** 2026-12-08 — bukan
hasil filing unggahan pemilik; commit `38d6128`). Dokumen itu
adalah Single Source of Truth untuk versi pustaka, 15 jebakan
anti-halusinasi, arsitektur 15/15 JS tanpa modul Wasm baru,
modul warna bersama, dan resolusi overlap. File ini hanya
mencatat DELTA adaptasi ke sistem free-toolkits — dan keputusan
adopsi atas §7 konsep (yang diminta pemilik dengan perintah
"kerjakan", 2026-12-08, mengikuti preseden Kategori 4, 5, dan 6).

## Status verifikasi (2026-12-08 — dilakukan penulis konsep)

Seperti Kategori 4, 5, dan 6, konsep Kategori 7 **sudah lahir
terverifikasi**: setiap klaim versi, API, dan kompatibilitas
dibuktikan penulis konsep terhadap sumber primer (`npm view`,
tarball npm yang dibaca sumbernya, dokumen W3C/MDN/BCD, sumber
proyek) — plus **probe build Go→Wasm yang dieksekusi nyata**
untuk satu-satunya tebakan Wasm di kategori ini (#109, konsep
§3.A). Perencanaan ini TIDAK mengulang verifikasi itu; tugasnya
adalah mencatat hasilnya sebagai pin dan meneruskan item yang
masih UNVERIFIED ke sprint yang tepat. Toolchain terpasang:
**Go 1.27.4**, **TinyGo 0.45.0** (keduanya tidak dipakai
kategori ini, delta 07-05).

### Versi terpin (dari konsep §1.C — HANYA versi ini yang boleh dipakai)

| Pustaka | Versi terpin | Peran |
| :--- | :--- | :--- |
| `culori` | **4.0.2** (60,7 kB min / 21,7 kB gzip utuh; impor per-fungsi) | Mesin warna bersama #98, #99, #100, #107 |
| `svgo` | **4.1.0** (bundle penuh 610,9 kB min / 188,7 kB gzip) | #109 (lazy, Web Worker, hanya halaman itu) |
| `tailwindcss` (sumber `theme.css` v4) | **4.3.5** | Data acuan #107/#112 — **bukan dependensi runtime baru** |

**Terverifikasi tapi TIDAK dipakai di v1** (jangan diimpor tanpa
alasan): `colord` 2.14.1 (nilai tambahnya hanya plugin cmyk —
CMYK #98 ditulis sebagai formula naif sendiri yang dilabeli,
delta 07-05/konsep §1.C; plugin a11y-nya berbasis WCAG 2.0
usang); `chroma-js` 3.3.0 (tumpang tindih besar dengan culori);
`colorjs.io` 0.7.1 (cadangan kesetiaan spek ekstrem, bukan v1);
`tinycolor2` 1.6.0 (**mati** sejak 2023-07-08 — dilarang);
`svgpath` 2.7.0 (opsi cadangan #109 saja — SVGO sudah memiliki
`convertPathData`; bukan dependensi v1 kecuali implementasi
membuktikan kebutuhan terpisah); `tdewolff/minify` v2.25.0
(jalur Go #109 — gugur oleh probe, delta 07-05).

### Bukti ukuran probe (konsep §3.A — bukti keputusan arsitektur)

Probe build nyata dalam riset (8 Des 2026, program minimal
minify SVG via `syscall/js`, resep repo):

| Jalur | Mentah | gzip |
| :--- | ---: | ---: |
| Go 1.27.4 standar → Wasm (`tdewolff/minify` v2.25.0, modul SVG saja) | 5.760.278 B | 1.618.743 B |
| TinyGo 0.45.0 → Wasm (idem) | 1.235.701 B | **452.819 B** |
| SVGO 4.1.0 JS (bundle penuh termasuk dependensi) | 610,9 kB min | **188,7 kB gzip** |

`tdewolff/minify` adalah **minifier spasi, bukan optimizer
ber-plugin** (tanpa `convertPathData`, tanpa `cleanupIds`,
tanpa sistem plugin) — Wasm-nya 2,4× lebih berat dari seluruh
bundle SVGO sambil melakukan sebagian kecil pekerjaannya.
SVGO terbukti berjalan penuh di browser: SVGOMG menjalankan
SVGO yang sama di Web Worker dengan saklar per plugin.

### TIDAK TERVERIFIKASI (dari konsep §6.B — jangan dikutip sebagai fakta)

- **U1** Versi persis Safari untuk `oklch()` tanpa awalan &
  versi Chrome relative-color — sumber sekunder konflik; hanya
  status Baseline yang diklaim spek.
- **U2** Versi Safari `backdrop-filter` tanpa awalan `-webkit-`
  — relevan untuk fallback `@supports` #103 (delta 07-14 tidak
  bergantung pada angkanya: fallback selalu disertakan).
- **U3** Statistik prevalensi CVD — **tidak ditampilkan** di
  #100 dalam bentuk apa pun.
- **U4** "Tailwind tidak pernah memublikasikan algoritme
  shade" adalah klaim negatif — rumusan sahnya: "tidak
  ditemukan algoritme resmi"; label UI #107 mengikuti rumusan
  itu (delta 07-05 tidak bergantung pada pembuktian negatif).
- **U5** Ukuran bundle **subset plugin SVGO v1** untuk #109 —
  bundlephobia hanya memberi bundle penuh. **Kewajiban ukur
  DSG-6** dari `dist` (delta 07-06).
- **U6** Batas kanvas maksimum persis per browser — tidak ada
  angka resmi seragam; karena itu batas #110 adalah
  **kebijakan tool 8192px** (delta 07-10), bukan fakta browser.
- **U7** Dukungan `linear()` easing lintas browser — bukan
  fitur v1 #111; hanya boleh disebut sebagai catatan masa
  depan.
- **U8 — TERPECAHKAN pada tahap perencanaan ini (2026-12-08).**
  Registry `src/content/tools/favicon-generator.json` dibaca
  langsung: field `accept` Favicon Generator adalah
  **`image/png,image/jpeg`** — tool yang sudah terbit **TIDAK
  menerima input SVG**. Konsekuensi: batas §4.C/§7.3 konsep
  tajam apa adanya — tidak ada duplikasi PNG-dari-SVG yang
  identik (Favicon bahkan tidak dapat menerima sumber SVG);
  #110 tidak memerlukan penajaman ulang batas (delta 07-09).
- **U9** Lisensi & versi acuan terkini algoritme APCA di repo
  apca-w3 (npm basi di 0.1.9/2022). **Kewajiban penyelesaian
  DSG-2 sebelum panel APCA diimplementasikan** (delta 07-07):
  buka repo GitHub apca-w3, catat lisensi + versi acuan
  algoritmenya; bila tidak dapat diverifikasi bersih, panel
  DITUNDA dan dieskalasi ke pemilik — jangan improvisasi.
- **U10** Angka gzip bundlephobia adalah estimasi layanan
  pihak ketiga — cukup untuk putusan arah (selisih 2,4×),
  bukan anggaran byte final; angka produksi diukur dari
  `dist` (delta 07-06).

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Konsep sudah memakai nama
   free-toolkits (ditulis oleh Muse untuk repo ini). UI Bahasa
   Indonesia. File konsep dicatat di commit `38d6128`.
2. **Tanpa React.** Semua UI `.astro` + TypeScript vanilla,
   mengikuti pola Kategori 3/4/5/6. Komponen bersama kategori
   ini tinggal di **`src/components/design/`** (konsep §3.B).
   Delta yang sama dengan Kategori 2 (delta 2), 3 (delta 2),
   12 (delta 2), 4 (delta 04-02), 5 (delta 05-02), 6
   (delta 06-02).
3. **Kategori baru "Desain, CSS, Warna & SVG".** Slug dihitung
   `categorySlug()` di `src/lib/categories.ts` dari nama tampil
   tersebut → **`desain-css-warna-svg`** (diverifikasi penulis
   konsep dengan menjalankan logika fungsi yang sama). Gradien
   kategori baru ditambahkan ke `CATEGORY_GRADIENTS` untuk nama
   registri tersebut: **`#c026d3 → #7c3aed`** (fuchsia-600 →
   violet-600) — terverifikasi programatik (8 Des 2026)
   **berbeda dari seluruh 145 entri pasangan** (135 unik) yang
   sudah tercatat di `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS`.
   Catatan: pasangan kunci konsep lama "Desain & CSS"
   (`#d946ef → #9333ea`) yang sudah ada di peta **tidak**
   dipakai untuk nama registri baru ini agar tidak menambah
   duplikat nilai di dalam peta. Entri `CATEGORY_INTROS` baru
   (2 paragraf, Bahasa Indonesia) — draf yang diadopsi:
   (1) "Lima belas tool gratis untuk desain web yang berjalan
   langsung di browser: konversi warna antar format HEX, RGB,
   HSL, OKLCH, Lab, dan CMYK; pemeriksa kontras WCAG 2.2 dan
   simulator buta warna berbasis model Machado; generator
   gradien, bayangan, glassmorphism, dan neumorphism; playground
   Grid & Flexbox; editor clip-path dan border-radius organik;
   konverter satuan px ke rem/em/vw/pt; generator tangga warna
   bergaya Tailwind; kalkulator tipografi fluid clamp();
   pengoptimal SVG ber-plugin; konverter SVG ke PNG, JSX, dan
   Data URI; visualizer easing cubic-bezier; serta kalkulator
   rasio aspek dan breakpoint." (2) "Semua tool di kategori ini
   interaktif dan diproses sepenuhnya lokal di perangkatmu —
   mesin warna culori dan pengoptimal SVGO berjalan di browser
   (SVGO di Web Worker), warna dan berkas SVG-mu tidak pernah
   diunggah ke server mana pun, tanpa akun." **15 pasang
   `TOOL_GRADIENTS` baru** (delta 07-20) — semuanya
   terverifikasi programatik berbeda satu sama lain dan dari
   semua pasangan lama. Duplikat lama yang sudah diketahui
   (base64-to-image ↔ merge-pdf; gradien kategori Matematika ↔
   exif-viewer; gradien kategori Kriptografi/Hash & Crypto ↔
   sha256-hash; plus duplikat nilai antar-kunci yang terpetakan
   pada audit perencanaan ini) **di luar scope kategori ini —
   jangan disentuh, jangan ditambah**.
4. **Roadmap tetap 171 tools / 12 kategori.** Kategori 7
   mengisi #98–#112 yang selama ini berstatus "plan" di master
   plan; tidak ada kategori baru dihitung. Baris #98–#112 di
   `docs/plans/MASTER-171-TOOLS.md` diperbarui: kolom engine
   #109 (delta 07-05) + catatan konsep di header seksi.
   Status semua tool tetap "plan" pada tahap perencanaan ini.
5. **Perubahan kolom engine master plan: tepat SATU tebakan
   dibantah — #109 TinyGo → JS (SVGO di Web Worker); 14 tebakan
   JS dikonfirmasi.** Bukti penentu adalah probe konsep §3.A
   (tabel di atas): jalur Go hanya minifier spasi dan 2,4×
   lebih berat dari SVGO utuh. **Tidak ada tool yang memakai
   Wasm di kategori ini** — Kategori 7 adalah kategori pertama
   tanpa modul Wasm baru sama sekali: tidak ada biaya build
   Wasm, tidak ada gerbang ukuran Wasm, tidak ada
   `wasm_exec.js` baru. Mesin warna bersama adalah **culori
   4.0.2** untuk #98/#99/#100/#107, dengan satu lubang nyata
   yang diatur spek: culori **tidak punya mode CMYK**, jadi
   CMYK #98 adalah **formula naif buatan sendiri yang dilabeli
   persis "aproksimasi layar (naif), bukan proof cetak"** —
   dilarang menarik `colord` hanya untuk plugin cmyk-nya.
   Yang diubah di master plan: baris #109 (TinyGo → JS) +
   catatan header seksi Kategori 7.
6. **Tidak ada gate Wasm; gate JS kategori ini bersifat lazy
   dan terukur dari `dist`.** SVGO hanya boleh ada di halaman
   #109, dimuat lazy di dalam Web Worker saat tool dipakai;
   culori diimpor **per-fungsi** per tool (dilarang mengimpor
   culori utuh per tool). Beranda & katalog tetap 0 referensi
   `.wasm`/`wasm_exec.js` **dan** 0 chunk SVGO/culori.
   **Aturan ukur-dari-dist (mengikat, pola kategori
   sebelumnya):** ukuran graf produksi final per tool diukur
   dari `dist/` di sprint yang bersangkutan dan dicatat —
   termasuk **ukuran subset plugin SVGO v1** (kewajiban DSG-6,
   menutup U5) dan chunk culori per tool warna (DSG-1/DSG-2/
   DSG-6). Angka bundlephobia konsep adalah bukti arah, bukan
   anggaran byte final (U10).
7. **APCA di #99: panel opini kedua berlabel beta; putusan
   tetap WCAG 2.2 (keputusan §7.1 konsep, DIADOPSI dengan
   syarat lisensinya).** Panel APCA terlabeli menonjol
   **"beta — bukan standar; WCAG 3 belum menetapkan
   algoritme"** dan tidak pernah menjadi putusan lulus/gagal
   (Jebakan 14). **Syarat pelaksanaan yang mengikat:** panel
   berarti mem-port algoritme dari repo apca-w3 (npm-nya basi
   di 0.1.9/2022), jadi **butir lisensi U9 wajib diselesaikan
   di awal DSG-2** — buka repo GitHub-nya, catat lisensi dan
   versi acuan algoritmenya di plan file ini sebagai adendum.
   Bila lisensi tidak dapat diverifikasi bersih: panel
   **DITUNDA**, dieskalasi ke pemilik, dan #99 tetap terbit
   dengan putusan WCAG 2.2 saja — dilarang mengarang lisensi,
   dilarang menulis ulang algoritme dari ingatan, dilarang
   menampilkan APCA tanpa label.
8. **Mode tantangan #104 DITUNDA dari v1 (keputusan §7.2
   konsep, DIADOPSI).** Playground inti (Grid + Flex hidup,
   drag/stepper, ekspor kode) adalah scope v1. Mode
   tantangan/latihan adalah sistem kedua (bank soal,
   penilaian, progres) dan **dilarang dijanjikan** di UI,
   deskripsi tool, maupun teks pemasaran v1 — pelanggaran
   janji ini adalah cacat sprint, bukan kekurangan fitur.
9. **Batas #110 vs Favicon Generator (keputusan §7.3 konsep,
   DIADOPSI; U8 terpecahkan di perencanaan — lihat register
   UNVERIFIED di atas).** #110 adalah workspace konversi
   format tunggal berorientasi developer: PNG pada
   ukuran/skala eksplisit, JSX, dan Data URI (dua terakhir
   eksklusif #110). Paket favicon/app-icon (multi-ukuran,
   ICO, manifest, ikon installable) tetap wilayah Favicon
   Generator; **#110 dilarang membuat ICO, manifest, atau
   paket ikon**. Karena Favicon yang terbit terbukti hanya
   menerima PNG/JPEG (bukan SVG), tidak ada duplikasi
   PNG-dari-SVG yang identik dan tidak ada penajaman ulang
   batas yang dibutuhkan; tautan silang dua arah tetap
   dipasang (sumber SVG → #110; paket ikon → Favicon).
10. **Kebijakan kanvas maksimum ekspor PNG #110: sisi
    terpanjang 8192px (keputusan §7.4 konsep, DIADOPSI).**
    Pilihan skala 1×–8× dan lebar target sama-sama tunduk
    pada batas ini; target di atasnya ditolak dengan
    penjelasan bahwa ini **batas kebijakan tool** — dilarang
    menuliskannya sebagai batas browser (U6). Sejajar dengan
    perlakuan batas produk di kategori sebelumnya.
11. **Dua aturan pemilik 2026-12-08 adalah gerbang Definition
    of Done per sprint (mengikat, konsep §1.B.4–5).**
    (a) **Interaktif & animatif sesuai fungsi:** desain
    interaktif §2 konsep per tool adalah persyaratan, bukan
    saran — tool yang hanya lulus sebagai form statis TIDAK
    memenuhi DoD kategori ini. Setiap sprint menamai
    interaksi spesifik per tool yang di-smoke-test lewat jalur
    UI asli (daftarnya di plan-dsg.md/todo-dsg.md).
    (b) **Mobile UX dirancang:** responsive tanpa-overflow
    (audit 390px = 0 meluber, termasuk keadaan terisi) adalah
    **lantai**; di atasnya setiap tool wajib lolos
    pemeriksaan manual: semua handle/aksi berarea sentuh
    efektif ≥44×44px, drag memakai Pointer Events +
    `touch-action: none`, setiap permukaan drag punya
    alternatif non-drag yang **berfungsi** (stepper/nudge/
    numerik sesuai §2), tidak ada fungsi bergantung hover,
    aksi utama terjangkau ibu jari (sticky bawah/bottom-sheet
    sesuai pola §2), dan animasi menghormati
    `prefers-reduced-motion`. Screenshot review per tool
    wajib menyertakan keadaan terisi/berinteraksi pada 390px
    DAN desktop.
12. **Modul & komponen bersama dibangun sekali, dipakai
    semua (konsep §3.B, DIADOPSI apa adanya).**
    `src/lib/color-pipeline/`: pembungkus culori (parse/format,
    gamut mapping `toGamut`, luminansi/kontras WCAG dari modul
    `wcag` culori — **jangan tulis ulang rumusnya**, Jebakan 1;
    filter defisiensi Machado; formula CMYK naif berlabel;
    tangga warna #107), terkunci uji vektor konsep §3.C.
    `src/lib/css-pipeline/`: helper state→CSS (gradien,
    bayangan, clamp, easing, rasio/FPB, breakpoint).
    `src/components/design/`: pola input warna bersama
    (picker 2D, slider kanal, kartu format yang bisa diedit —
    dipakai #98/#99/#100/#107), panel kode + tombol salin
    dengan micro-animation sukses, slider ibu-jari, chip
    preset, pola bottom-sheet mobile, panggung pratinjau.
    **Kontrak drag bersama:** semua permukaan drag memakai
    Pointer Events + `touch-action: none` + penangkapan
    pointer, dan setiap permukaan drag **wajib mendaftarkan
    alternatif non-drag-nya**; drag x #111 dikunci [0,1] di
    lapisan state, bukan hanya di UI (Jebakan 10).
13. **Worker: tepat satu, untuk pekerjaan yang memang berat
    (konsep §3.B).** `src/workers/svg-optimizer-worker.ts`
    untuk #109 (SVGO `optimize()` dengan konfigurasi plugin
    dari UI; dapat dibatalkan dengan terminate+respawn, pola
    worker repo). #100 memproses gambar besar secara
    chunked/asinkron — jalur persisnya (Worker khusus vs
    OffscreenCanvas vs chunked main-thread dengan progres)
    **diputuskan dan dicatat di DSG-2** sebelum UI mode gambar
    dibangun; syaratnya tidak berubah: UI tidak boleh membeku
    dan progres wajib tampil. Tool lain berjalan di main
    thread — **tidak ada Worker seremonial**.
14. **Resolusi overlap konsep §4 (DIADOPSI penuh).** Prinsip:
    tool yang sudah live tidak diduplikasi; tool Kategori 7
    melakukan hal yang berbeda dan saling menautkan.
    (a) **Palette Extractor vs #98/#99/#100/#107:** ekstraksi
    palet dari foto tetap milik Palette Extractor; tool
    Kategori 7 tidak mengekstrak warna dari gambar; hasil
    palet menautkan "cek kontras" ke #99 dan "buat tangga" ke
    #107. (b) **Code Minifier vs generator & #109:** minifier
    tidak menyentuh SVG (deskripsi registry-nya eksplisit) →
    #109 bukan duplikat; generator Kategori 7 tidak menambah
    mode format/minify dokumen CSS. (c) **Favicon vs #110:**
    delta 07-09. (d) **Screenshot Mockup vs #101:** gradien di
    Mockup adalah fitur kecil bingkai, bukan generator;
    Mockup tidak mengekspor deklarasi gradien. (e) **#68/#96
    QR vs #98:** pewarnaan QR bukan tool warna umum; #98 tidak
    punya fitur QR. (f) **Image Filters vs #100:** penyesuaian
    foto ≠ simulasi defisiensi; tautan silang opsional satu
    arah. (g) **Internal #98/#99/#100/#107:** empat pekerjaan
    berbeda berbagi **kode mesin**, bukan halaman — dilarang
    digabung; aturan yang sama untuk keluarga generator CSS.
15. **CSP tanpa perubahan; tidak ada origin eksternal baru.**
    Kategori ini tidak menambah modul Wasm dan tidak memuat
    apa pun dari CDN: culori dan SVGO adalah chunk JS
    same-origin (SVGO di Worker `self` — sah di bawah CSP yang
    berlaku, pola worker kategori sebelumnya). Beranda &
    katalog tetap 0-Wasm dan 0 chunk kategori ini (delta
    07-06). **Tidak ada pengecualian CSP per halaman** untuk
    kategori ini.
16. **Privasi & state (konsep §1.B.1–2, mengikat).** Warna,
    gambar, dan SVG pengguna tidak pernah meninggalkan
    perangkat; **tidak ada localStorage/IndexedDB yang membawa
    input pengguna** — riwayat warna #98, riwayat hasil, dan
    state playground hidup di **memori sesi saja**. Nama file
    SVG/gambar adalah data tak tepercaya: dirender sebagai
    teks, tidak pernah `innerHTML`. SVG pengguna tidak
    di-inline mentah ke DOM halaman tool lain; pratinjau
    mengikuti model keamanan platform (konsep §1.D.7).
17. **JobDock / bg-jobs: di luar scope kategori ini
    (konsisten delta 06-18).** Pekerjaan kategori ini ringan
    dan interaktif di halaman (satu-satunya pekerjaan panjang,
    optimasi #109 dan pemrosesan gambar #100, berjalan di
    worker/asinkron dengan progres + batal **di dalam
    halaman**). Memperluas bg-jobs adalah pekerjaan V2
    tersendiri.
18. **Toolchain & gotcha build carry-over.** Tidak ada build
    Wasm di kategori ini — resep Go/TinyGo dan `GOTMPDIR`
    tidak berlaku. PATH toolchain tetap dipasang sebelum
    `npm run build` mengikuti kebiasaan repo. `astro check`
    menggantung di VM ini — `astro build` adalah gerbangnya.
    Bila rebuild mengubah `src/generated/wasm-manifest.json`
    (hash modul lama), ikut di-commit sprint yang bersangkutan
    mengikuti pola repo.
19. **Slug final 15 tool (DIADOPSI dari konvensi registry;
    audit programatik 8 Des 2026 — seluruhnya bebas di
    registry saat ini, 126 entri):** `color-converter` (#98),
    `wcag-contrast-checker` (#99),
    `color-blindness-simulator` (#100),
    `css-gradient-generator` (#101),
    `css-box-shadow-generator` (#102),
    `glass-neumorphism-generator` (#103),
    `css-grid-flexbox-playground` (#104),
    `css-clip-path-generator` (#105),
    `px-to-rem-converter` (#106),
    `tailwind-shade-generator` (#107),
    `fluid-typography-calculator` (#108), `svg-optimizer`
    (#109 — persis slug yang dinamai konsep §2),
    `svg-format-converter` (#110),
    `cubic-bezier-visualizer` (#111),
    `aspect-ratio-calculator` (#112). Dipakai apa adanya
    sebagai slug final.
20. **Gradien kategori + 15 pasang `TOOL_GRADIENTS`
    (audit programatik 8 Des 2026).** Audit membaca seluruh
    `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` di
    `src/lib/categories.ts`: **145 entri pasangan, 135 unik**
    (10 nilai duplikat lama terpetakan, termasuk pasangan
    preseden konsep: base64-to-image ↔ merge-pdf
    `#6366f1→#2563eb`, kategori Matematika ↔ exif-viewer
    `#6366f1→#7c3aed`, kategori Kriptografi/Hash & Crypto ↔
    sha256-hash `#10b981→#0d9488`). Ke-16 pasangan baru di
    bawah **berbeda dari seluruh 135 pasangan unik lama dan
    satu sama lain** (keluarga fuchsia/ungu/violet — keluarga
    identitas konsep "Desain & CSS"):

    | Slug | Gradien |
    | :--- | :--- |
    | **Kategori "Desain, CSS, Warna & SVG"** | `#c026d3 → #7c3aed` (fuchsia-600 → violet-600) |
    | `color-converter` | `#e879f9 → #a855f7` (fuchsia-400 → purple-500) |
    | `wcag-contrast-checker` | `#9333ea → #4f46e5` (purple-600 → indigo-600) |
    | `color-blindness-simulator` | `#f0abfc → #c026d3` (fuchsia-300 → fuchsia-600) |
    | `css-gradient-generator` | `#e879f9 → #db2777` (fuchsia-400 → pink-600) |
    | `css-box-shadow-generator` | `#a78bfa → #7c3aed` (violet-400 → violet-600) |
    | `glass-neumorphism-generator` | `#c084fc → #9333ea` (purple-400 → purple-600) |
    | `css-grid-flexbox-playground` | `#8b5cf6 → #6d28d9` (violet-500 → violet-700) |
    | `css-clip-path-generator` | `#ec4899 → #9333ea` (pink-500 → purple-600) |
    | `px-to-rem-converter` | `#7c3aed → #2563eb` (violet-600 → blue-600) |
    | `tailwind-shade-generator` | `#06b6d4 → #8b5cf6` (cyan-500 → violet-500) |
    | `fluid-typography-calculator` | `#f472b6 → #7c3aed` (pink-400 → violet-600) |
    | `svg-optimizer` | `#c026d3 → #4f46e5` (fuchsia-600 → indigo-600) |
    | `svg-format-converter` | `#db2777 → #7c3aed` (pink-600 → violet-600) |
    | `cubic-bezier-visualizer` | `#a855f7 → #2563eb` (purple-500 → blue-600) |
    | `aspect-ratio-calculator` | `#6d28d9 → #1d4ed8` (violet-700 → blue-700) |

    Satu tabrakan ditemukan dan diperbaiki selama audit:
    kandidat awal `wcag-contrast-checker` (`#a855f7 →
    #7c3aed`) ternyata **sudah milik `code-minifier-beautifier`**
    — diganti ke pasangan di atas sebelum dicatat. Audit
    programatik diulang di tiap sprint seperti kategori
    sebelumnya; duplikat lama tidak disentuh.
21. **Disiplin verifikasi versi & API per sprint.** Versi
    diverifikasi ulang di awal tiap sprint (`npm view culori`,
    `npm view svgo`) sebelum masuk `package.json`. Tanda tangan
    API dibaca dari paket yang terunduh sebelum dipakai — yang
    **sudah** diverifikasi penulis konsep dari sumber: daftar
    mode culori 4.0.2 + modul `wcag`/`deficiency`/`toGamut`
    (dari tarball), arsitektur plugin SVGO 4.1.0 + bukti
    produksi SVGOMG, nilai OKLCH & breakpoint Tailwind v4 dari
    `theme.css` sumber. Item UNVERIFIED di atas tidak boleh
    dikutip sebagai fakta di kode, UI, maupun commit message.
22. **Deploy tetap per milestone (persetujuan Aris), bukan per
    sprint.** Tidak ada push/deploy di tahap perencanaan ini.

**Catatan verifikasi DSG-1 (8 Des 2026, dari paket terpasang —
bukan selisih dari konsep; semua klaim konsep §1.C/§3 terbukti):**
`npm view culori` = 4.0.2 persis, terpin exact di `package.json`.
Bentuk API nyata culori/fn yang wajib dipakai sprint berikutnya:
modul wcag diekspor sebagai `wcagLuminance`/`wcagContrast`;
filter CVD bernama `filterDeficiencyProt`/`filterDeficiencyDeuter`/
`filterDeficiencyTrit` (masing-masing fungsi severity 0..1);
`inGamut(mode)` dan `toGamut(dest, mode)` adalah pabrik fungsi
(curried) — `toGamut('rgb','oklch')` terbukti memetakan
`oklch(0.7 0.3 30)` → `#ff5843` (bukan kliping `#ff0000`).
Parser culori meng-clamp hsl/alpha sesuai CSS tetapi MELEWATKAN
kanal rgb/hwb numerik di luar rentang apa adanya — color-pipeline
memvalidasinya dan menolak. culori tidak membawa tipe TypeScript.
Chunk #98 terukur dari `dist` (delta 07-06): satu chunk tool
39.442 B mentah / 11.788 B Brotli, hanya dimuat di halaman #98.

## Lima belas jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §5) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | Kontras dihitung di ruang gamma — luminansi wajib dari kanal **linear** (ambang 0,04045); culori `wcag` sudah benar, jangan tulis ulang | DSG-2: tes Node rasio fixture terhadap modul `wcag` culori langsung; grep rumus luminansi tangan di color-pipeline = 0 di luar pembungkus |
| 2 | Pembulatan putusan WCAG — 4,499:1 TIDAK memenuhi 4,5:1; bandingkan nilai mentah | DSG-2: **fixture batas** — pasangan 4,499… berputus GAGAL AA normal, tepat 4,5 LULUS; audit UI: angka tampil boleh bulat, lencana putusan dari nilai mentah |
| 3 | Simulasi CVD tukar-kanal naif — yang sah hanya matriks **Machado** sebagaimana dipublikasikan, tanpa "perbaikan" linearisasi | DSG-2: tes vektor severity 0 (= identitas), 0,5, 1 untuk 3 tipe vs keluaran culori `deficiency.js` langsung; achromatopsia = luminansi murni berlabel pendekatan |
| 4 | Mencampur Lab D50 dan D65 — CSS `lab()` = D50; culori memisahkan `lab`/`lab65` | DSG-1: tes Node membuktikan Lab D50 ≠ Lab65 pada warna uji dan mode yang benar dipakai per konteks (kartu Lab #98 = D50) |
| 5 | Titik tengah gradien hue jauh mati di sRGB adalah perilaku spek, bukan bug — tool wajib menawarkan **dan mendemonstrasikan** ruang interpolasi + metode hue | DSG-3: smoke #101 — pratinjau A/B sRGB vs OKLCH pada pasangan biru→kuning menunjukkan perbedaan nyata; string output memuat ruang interpolasi & metode hue yang dipilih |
| 6 | CMYK bukan kebenaran cetak — label "aproksimasi layar (naif), bukan proof cetak" wajib menempel | DSG-1: audit UI #98 — label tampil persis; tes Node CMYK primer (putih K=0; hitam C=M=Y=0,K=1) |
| 7 | Optimizer SVG merusak referensi (cleanupIds, removeViewBox, title/desc, inlining gaya) | DSG-6: tes fixture `<use>` internal + SMIL + `<title>` — preset aman tidak mematahkan referensi; saklar berisiko menampilkan peringatan; statistik per plugin konsisten dengan total |
| 8 | SVG dalam `<img>` tidak memuat sumber eksternal & tidak menjalankan skrip — hasil bisa berbeda diam-diam | DSG-6: fixture #110 ber-referensi eksternal → **daftar peringatan muncul sebelum konversi**; fixture self-contained → PNG ter-render |
| 9 | Canvas tainted — `getImageData`/`toBlob` melempar pada asal lintas-origin tanpa CORS | DSG-2/DSG-6: grep fitur "muat dari URL" untuk gambar/SVG di #100/#110 = 0; input hanya berkas lokal/data sendiri |
| 10 | `cubic-bezier` x di luar [0,1] = deklarasi dibuang browser; y justru harus bebas (overshoot sah) | DSG-4: tes state editor #111 — x tidak dapat dihasilkan di luar [0,1] dari drag/nudge/numerik; y dapat melewati [0,1] dan zona overshoot terarsir di UI |
| 11 | % radius blob tidak simetris (horizontal←lebar, vertikal←tinggi); "50% di semua sudut" bukan lingkaran pada kotak tak-persegi | DSG-4: smoke #105 pada kotak contoh tak-persegi — pratinjau memperlihatkan perbedaan % sumbu; aspek kotak contoh dapat diubah |
| 12 | `em` ≠ `rem`; root ≠ 16px selalu — asumsi wajib dinyatakan dan dapat disetel | DSG-5: audit UI #106 — root-size adalah slider yang terlihat (10–20px) dan nilai em menyatakan konteksnya; #108 menyebut rem pada intercept |
| 13 | Mengklaim tangga warna sebagai "resmi Tailwind" — tidak ditemukan algoritme resmi; palet v4 dikurasi manual dalam OKLCH | DSG-6: audit teks UI/deskripsi #107 — frasa label "aproksimasi bergaya Tailwind" tampil; grep klaim "resmi Tailwind" = 0 |
| 14 | APCA ditampilkan sebagai syarat — WCAG 3 masih Working Draft, algoritmenya "yet to be determined" | DSG-2: syarat lisensi U9 (delta 07-07); audit UI — panel APCA (bila ada) terlabel beta persis dan tidak ada lencana lulus/gagal APCA |
| 15 | EyeDropper dijanjikan ke semua pengguna — Chromium-desktop-saja, hasil `sRGBHex` saja | DSG-1: tes feature-detect — tombol EyeDropper **tidak dirender** saat API absen (headless/Firefox path); `<input type="color">` selalu tersedia |

## Urutan eksekusi (dari konsep §3 + §7)

- **Sprint DSG-1 — Fondasi Desain Bersama + #98 Color
  Converter.** `color-pipeline` (pembungkus culori 4.0.2 +
  CMYK naif berlabel), `css-pipeline` (helper state→CSS),
  komponen `src/components/design/` (pola input warna, panel
  kode + salin, slider ibu-jari, chip preset, bottom-sheet,
  kontrak drag Pointer Events + alternatif non-drag), shell
  kategori (gradien + intro + glyph) — plus #98 sebagai tool
  pembukti fondasi warna end-to-end. Gerbang: tes Node
  (vektor konversi semua format, Lab D50≠D65, gamut mapping,
  CMYK primer), build hijau (registry 127 tool, sitemap 137
  loc, 138 halaman), smoke #98 (drag picker 2D + edit kartu +
  salin; mobile: area sentuh + EyeDropper absen), regresi
  penuh.
- **Sprint DSG-2 — Penilaian Warna: #99 Kontras WCAG + #100
  Simulator CVD.** **U9 diselesaikan dulu** (delta 07-07) —
  hasil tercatat sebagai adendum plan ini; panel APCA hanya
  dibangun bila lisensi bersih. Jalur pemrosesan gambar #100
  diputuskan & dicatat (delta 07-13). Gerbang: tes Node
  (rasio fixture + **fixture batas 4,499/4,5**, vektor Machado
  0/0,5/1, achromatopsia = luminansi), build hijau (129 tool,
  sitemap 139 loc, 140 halaman), smoke 2 alat (slider
  "perbaiki" mencapai tepat lulus; slider keparahan
  menganimasikan grid; before/after gambar), regresi penuh.
- **Sprint DSG-3 — Generator CSS Visual I: #101 Gradien, #102
  Box Shadow, #103 Glassmorphism & Neumorphism.** Gerbang:
  tes Node state→string (ruang interpolasi & metode hue
  tertulis di output gradien; bayangan berlapis; fallback
  `@supports` glass selalu ada di ekspor), build hijau (132
  tool, sitemap 142 loc, 143 halaman), smoke 3 alat (drag stop
  gradien + A/B interpolasi; drag offset kartu shadow;
  drag kartu kaca + transisi keadaan Neu), regresi penuh.
- **Sprint DSG-4 — Playground & Editor Geometri: #104 Grid &
  Flexbox Playground, #105 Clip-Path & Border-Radius, #111
  Cubic-Bezier Visualizer.** Mode tantangan #104 **tidak**
  dibangun (delta 07-08). Gerbang: tes Node (state→CSS
  playground; x bezier terkunci [0,1] di state; preset easing
  persis F14), build hijau (135 tool, sitemap 145 loc, 146
  halaman), smoke 3 alat (transisi FLIP flex; stepper trek
  grid mobile; nudge pad bezier; titik polygon + daftar
  numerik), regresi penuh.
- **Sprint DSG-5 — Kalkulator Presisi: #106 PX→REM/EM/VW/PT,
  #108 Fluid Typography clamp(), #112 Rasio Aspek &
  Breakpoint.** Gerbang: tes Node (1pt = 4/3 px; slope/
  intercept clamp pada titik yang diketahui; rasio FPB;
  breakpoint persis theme.css v4), build hijau (138 tool,
  sitemap 148 loc, 149 halaman), smoke 3 alat (seret bingkai
  viewport virtual #106; seret titik grafik #108; seret
  penggaris breakpoint #112), regresi penuh.
- **Sprint DSG-6 — Tailwind & SVG: #107 Tangga Warna, #109
  SVG Optimizer, #110 SVG Format Converter.** **U5 diukur
  dulu** (subset plugin SVGO dari `dist`, delta 07-06).
  Gerbang: tes Node (tangga 11 langkah berjangkar + label
  aproksimasi; fixture SVG `<use>`/SMIL/`<title>` aman di
  preset default; JSX via parser; Data URI round-trip;
  penolakan >8192px), build hijau (141 tool, sitemap 151 loc,
  152 halaman), smoke 3 alat (swatch tangga menganimasi masuk;
  saklar plugin #109 mengubah total & pratinjau; peringatan
  referensi eksternal #110 sebelum konversi), regresi penuh.
- **Sprint DSG-7 — Integrasi akhir.** Indeks search 15 tool,
  halaman kategori tepat 15 tool, master plan Kategori 7
  ditandai selesai, audit gradien final diulang, ukuran chunk
  lazy final dicatat sebagai adendum, regresi penuh + smoke
  final 15/15, sensus responsive penuh 0 meluber. Angka akhir
  terverifikasi di bawah.

## Hal terbuka sebelum Sprint DSG-1

1. **Tidak ada keputusan pemilik yang tertunda.** Semua
   keputusan §7 konsep sudah diadopsi sebagai delta di atas
   (07-07, 07-08, 07-09, 07-10) atas perintah pemilik
   "kerjakan" (2026-12-08) — dicatat di sini agar pemilik bisa
   menolak bila tidak setuju, bukan sebagai blocker.
2. **Sudah terpecahkan di perencanaan (bukan blocker):** U8
   (Favicon tidak menerima SVG — register di atas); koreksi
   angka akhir (butir 4 di bawah).
3. **Perlu dikonfirmasi saat sprint berjalan (bukan blocker):**
   lisensi APCA U9 (DSG-2, delta 07-07 — satu-satunya item
   yang dapat mengubah scope sprint: panel ditunda + eskalasi
   bila lisensi tidak bersih); jalur pemrosesan gambar besar
   #100 (DSG-2, delta 07-13); ukuran subset plugin SVGO (DSG-6,
   menutup U5); ukuran chunk culori per tool dari `dist`
   (DSG-1/DSG-2/DSG-6, delta 07-06).
4. **Hitungan integrasi akhir terverifikasi dari keadaan repo
   (8 Des 2026) — KOREKSI atas angka perkiraan awal:** registry
   saat ini **126 tool / 8 kategori** (gambar-grafik,
   dokumen-pdf, developer-kode-format-data, hash-crypto,
   kriptografi-keamanan-privasi, audit-keamanan-defensif-appsec,
   manipulasi-teks-penulisan, arsip-file-biner-csv — komposisi
   sitemap dibaca langsung: 126 loc tool + 8 loc kategori + 1
   loc beranda) dengan sitemap **135 loc** dan build **136
   halaman** (126 tool + 8 kategori + beranda + 404). Kategori
   ini menambah 15 tool + 1 halaman kategori
   (`desain-css-warna-svg` adalah kategori **kesembilan**):
   target akhir **141 tool, sitemap 151 loc (141 + 9 + 1),
   build 152 halaman (141 + 9 + 1 + 1)**. Angka per sprint di
   plan-dsg.md dihitung dari basis ini.
5. **Tidak ada blocker teknis untuk DSG-1.** Semua yang
   dibutuhkan DSG-1 sudah terverifikasi di atas; kewajiban
   yang menggantung (U9, jalur gambar #100, subset SVGO)
   berada di sprint-nya masing-masing dan tidak menghalangi
   fondasi.

---

## Adendum DSG-2-A — U9 lisensi APCA: panel DITUNDA + eskalasi ke pemilik (8 Des 2026)

Kewajiban delta 07-07 dijalankan di awal DSG-2. **Putusan: lisensi
APCA TIDAK dapat diverifikasi bersih → panel APCA di #99 DITUNDA,
#99 terbit dengan putusan WCAG 2.2 saja.** Tidak ada kode APCA yang
di-port, tidak ada nilai Lc yang ditampilkan, tidak ada klaim APCA
apa pun di UI/deskripsi. Ini eskalasi ke pemilik, bukan keputusan
sepihak pelaksana untuk membatalkan §7.1: §7.1 sendiri mensyaratkan
panel "hanya berjalan setelah butir lisensi U9 terselesaikan"; U9
terselesaikan dengan hasil negatif di bawah ini.

**Bukti (sumber primer, dibuka 8 Des 2026):**

1. Paket npm `apca-w3` — satu-satunya paket yang dirujuk lisensi
   sebagai jalur distribusi: versi terakhir **0.1.9**, diterbitkan
   **2022-07-04**, tidak berubah sejak itu; field `license` di
   registry berbunyi **"Limited W3 License"** — bukan lisensi
   OSI/permisif standar apa pun. Repo: github.com/Myndex/apca-w3.
2. `LICENSE.md` di dalam tarball 0.1.9 (dibaca utuh) menyatakan:
   - "Code and documentation in this repository is copyright
     © 2019-2022 by Andrew Somers and/or Myndex™. **All Rights
     Reserved. Patent(s) pending.**"
   - Berkas "licensed **to the W3/AGWG** under their cooperative
     agreement for use with WCAG accessibility guidelines for
     web-delivered and web-based content only, **and not for any
     other use**."
   - Penggunaan nama "APCA" hanya diizinkan untuk kode yang
     "correctly implemented, maintained, and up to date";
     implementasi yang tidak patuh "shall be deemed **in breech of
     license and a copyright violation**".
   - "**Commercial use is prohibited without a written and signed
     commercial license agreement**, except as provided by the W3
     cooperative agreement for web content only." Penggunaan
     non-komersial "is permitted **only** for predicting contrast
     for web content, no other use case is authorized."
   - Kewajiban **NO ALTERATION; KEEP CURRENT**: pengembang wajib
     memakai versi terbaru kode di setiap rilis; versi algoritme
     dasar yang dirujuk lisensi adalah "0.0.98G-4g or later".
     Porting bahasa diizinkan sebatas yang diperlukan ("except as
     required to port to a given language") — tetapi kesalahan
     porting apa pun menjadikan hasilnya pelanggaran lisensi.
   - Logo/merek dagang APCA dilarang tanpa persetujuan tertulis
     dan proses kualifikasi.
3. Dokumen pendamping resmi (APCA Integration Compliance,
   git.apcacontrast.com) menegaskan izin penggunaan nama APCA
   **dapat dicabut sewaktu-waktu** ("Permission to use revokable
   at any time for non-compliance per this document or future
   versions thereof") dan tingkat kepatuhan berjenjang
   (Contrast Value / Compatible / Compliant / Certified) dengan
   syarat fitur minimum per tingkat.

**Mengapa ini "tidak bersih / ambigu" menurut standar delta 07-07:**

- (i) Bukan lisensi permisif: lisensi bespoke yang dapat dicabut,
  terikat paten pending, dengan kewajiban kepatuhan berkelanjutan.
- (ii) Kewajiban "keep current" terikat pada implementasi acuan
  yang bergerak, sementara paket npm membeku di 0.1.9 (2022) —
  versi kanonis "terkini" tidak dapat dipin secara tegas dari
  satu sumber primer; mem-port 0.1.9 berisiko langsung melanggar
  syarat "maintaining sync with the current version".
- (iii) Larangan penggunaan komersial tanpa perjanjian tertulis
  tidak mendefinisikan batas "komersial" — status free-toolkits
  (gratis hari ini) bukan jaminan permanen yang bisa disertifikasi
  pelaksana.
- (iv) Risiko asimetris: implementasi yang keliru bukan sekadar
  bug, melainkan dinyatakan pelanggaran hak cipta oleh lisensi
  itu sendiri — tidak dapat diterima untuk port yang tidak bisa
  diverifikasi terhadap target yang bergerak.

**Jalur eskalasi untuk pemilik (bila panel ini diinginkan kelak):**
meminta izin/klarifikasi tertulis langsung ke Myndex
(dokumen kepatuhan menyebut kontak info@readtech.org), atau
meninjau ulang bila lisensi/versi acuan berubah dan dapat dipin
dari satu sumber. Selama belum ada izin tertulis itu, penundaan
berlaku. UI #99 menyatakan penundaan ini secara jujur satu baris
di panel "Tentang penilaian" — tanpa menjanjikan panelnya.

## Adendum DSG-2-B — Jalur pemrosesan gambar #100: Worker khusus (delta 07-13, 8 Des 2026)

**Keputusan: Worker khusus `src/workers/cvd-image-worker.ts`.**
Utas utama mengekstrak matriks 3×3 dari filter Machado culori
yang sebenarnya (filter diterapkan ke vektor basis RGB — filter
culori terbukti linear persis di RGB: residu uji linearitas
~1e-16 dan hitam→hitam, jadi ekstraksi matriks adalah filter itu
sendiri, bukan penulisan ulang; kesetaraan matriks vs
`simulateCvd` langsung dikunci di tes Node). Matriks + piksel
(ImageData, ditransfer) dikirim ke worker; worker menerapkan
matriks per potongan baris dan memposting progres per potongan;
hasil ditransfer kembali. Batal = akhiri job (terminate + respawn
mengikuti pola worker repo).

**Alasan:** (1) UI tidak membeku — pemetaan per piksel adalah
kerja CPU murni dan gambar besar diproses di luar utas utama;
(2) progres tampil alami per potongan baris (syarat delta 07-13);
(3) pola worker repo (csv-worker dkk.) dipakai ulang, termasuk
protokol pesan bertipe dan batal via terminate. **OffscreenCanvas
ditolak:** tidak dibutuhkan (ImageData polos didukung worker di
semua peramban modern; dukungan canvas-di-worker Safari historis
tertinggal) dan menambah permukaan kegagalan tanpa manfaat.
**Chunked main-thread ditolak:** tetap menjeda interaksi pada
gambar besar dan mencemari halaman tool dengan logika penjadwalan.
Mode palet tetap di utas utama (per-warna lewat vision.ts —
murah). Batas kejujuran mode gambar: sisi terpanjang diproses
maks 4096px (di-downscale proporsional bila lebih besar,
dinyatakan di UI) demi memori perangkat seluler.

## Adendum DSG-6 — U5 TERTUTUP: subset plugin SVGO terukur dari `dist` (delta 07-06, 8 Des 2026)

**Hasil ukur (build produksi DSG-6, EXIT:0):** chunk Worker #109
`svg-optimizer-worker-*.js` = **558.128 B mentah / 107.204 B Brotli**,
lazy dan HANYA dirujuk halaman #109; chunk halaman #109 sendiri
4.978 B / 1.711 B Brotli. Pembanding bundle penuh resmi
(`svgo/dist/svgo.browser.js`, diukur lokal dari paket terpasang yang
sama): 805.016 B mentah / 130.630 B Brotli / 195.820 B gzip. Jadi
subset v1 **±31% lebih kecil mentah dan ±18% lebih kecil Brotli dari
bundle penuh**, sambil tetap Worker-only — kewajiban delta 07-06
(subset lazy + Worker-only) TERCAPAI, tidak ada eskalasi.

**Konfigurasi subset yang diukur itu:** 40 plugin dipilih dari ±65
plugin SVGO 4.1.0, dirakit lewat submodul inti SVGO sendiri
(`lib/parser.js`, `lib/stringifier.js`, `lib/svgo/plugins.js`
`invokePlugins`) + modul plugin per berkas — karena `optimize()`
bawaan menarik SELURUH plugin lewat `builtin.js`, dan field
"exports" paket SVGO menutup impor subpath paket (terverifikasi:
`ERR_PACKAGE_PATH_NOT_EXPORTED`), sehingga perakitan subset memang
harus lewat path berkas internal. Kelompok: **Aman** (31, bawaan
nyala — isi preset-default SVGO), **Lanjutan** (4, bawaan mati),
**Berisiko** (5, bawaan mati + peringatan wajib: removeViewBox,
cleanupIds, removeTitle, removeDesc, removeDimensions). Yang
SENGAJA tidak masuk subset v1: plugin berbasis csso/css-tree
(`inlineStyles`, `minifyStyles`) — terverifikasi dari chunk final:
0 kemunculan `csso`/`css-tree` di chunk worker; konsekuensinya
(isi `<style>` tidak ditata-ulang selain digabung `mergeStyles`)
dinyatakan di UI #109. Mesin menjalankan plugin kumulatif satu per
satu agar hemat byte per plugin terukur persis dan berjumlah sama
dengan total (dikunci tes Node).

**Chunk warna #107 (delta 07-06):** chunk bersama culori
`color.*.js` 31.552 B / 9.288 B Brotli + chunk color-pipeline
1.906 B / 1.014 B Brotli + chunk halaman #107 5.543 B / 2.087 B
Brotli (+ ColorField bersama 2.160 B / 893 B Brotli). Chunk halaman
#110: 14.245 B / 4.956 B Brotli (parser pohon + konverter sendiri,
tanpa SVGO). Beranda & katalog: 0 referensi `.wasm`/`wasm_exec.js`
dan 0 chunk SVGO/culori (terverifikasi dari `dist`).

**Catatan deviasi #110 (dicatat, bukan disembunyikan):** rencana
menyebut transformasi JSX "via parser DOM". DOMParser tidak
tersedia di gerbang tes Node repo dan #110 dilarang menarik SVGO
(delta 07-06), jadi `src/lib/svg-pipeline/convert.ts` membawa
parser XML pohon kecil yang ketat (tokenizer + pohon: nilai atribut
berkuotasi, komentar, CDATA, entitas) dan transformasi berjalan di
atas pohon itu — maksud anti-"regex buta"-nya terpenuhi dan
dikunci fixture adversarial (nilai atribut berisi `>`/`=` utuh).
DTD internal & instruksi proses dibuang; keterbatasan ini tertulis
di kepala berkas lib.

## Adendum DSG-7 — Integrasi akhir Kategori 7 (8 Des 2026)

**Keadaan penutup (build produksi final, EXIT:0):** registry
**141 tool / 9 kategori**, sitemap **151 loc** (141 tool + 9
kategori + beranda; ke-15 URL tool + URL kategori hadir dengan
`lastmod` per berkas), build **152 halaman**. Beranda &
katalog: 0 referensi `.wasm`/`wasm_exec.js` dan 0 chunk
SVGO/culori. Halaman kategori tepat 15 kartu; sidebar & rak
beranda menampilkan kategori dengan gradiennya dan hitungan 15.

**Audit gradien final (programatik, diulang dari nol):**
seluruh peta kini 160 entri (19 kategori + 141 tool), 150
pasangan unik, 8 grup duplikat — **seluruhnya pasangan lama**
(Gambar & Grafik↔image-compressor; Developer & Data/Text &
Data↔json-format; Kriptografi/Hash & Crypto↔sha256-hash;
Teks & Penulisan↔Manipulasi Teks & Penulisan;
Arsip & CSV↔ico-to-png; Matematika↔exif-viewer;
Audio & Media↔exif-stripper; base64-to-image↔merge-pdf).
**Ke-16 pasangan baru Kategori 7 unik terhadap seluruh peta**
— tidak ada tabrakan baru; duplikat lama tidak disentuh
sesuai delta 07-03/07-20.

**Ukuran chunk lazy final (diukur dari `dist` build final):**
chunk bersama culori `color.*.js` **31.495 B mentah / 9.259 B
Brotli** (sedikit menyusut dari 31.552/9.288 DSG-6 oleh
pembersihan ekspor mati di bawah); chunk `vision.*.js`
3.617/1.528; Worker SVGO #109 **558.128 B / 107.204 B Brotli**
(persis pengukuran DSG-6 — subset tidak berubah); Worker CVD
#100 27.826/8.664. Total JS per halaman tool desain
(termasuk chunk shell bersama): ±37–49 KB mentah /
±11,8–15,5 KB Brotli, lazy per halaman.

**Dua cacat integrasi ditemukan & diperbaiki di sprint ini:**
(1) **Indeks pencarian kehilangan kata kunci 24 tool.**
`scripts/build-search-index.mjs` hanya membaca field
`keywords`, sedangkan 24 tool (15 tool Kategori 7 + CSV trio,
file tools, QR tools Kategori 6) menyimpan istilahnya di
field `tags` — baris indeks mereka kosong kata kunci
(ditemukan lewat kueri uji "optimasi svg"/"kompres svg" yang
mengembalikan nol hasil). Perbaikan: builder kini membaca
`keywords ?? tags` (tidak ada tool yang memiliki keduanya,
jadi tidak ada baris lama yang berubah). Sesudah perbaikan,
15/15 kueri representatif menemukan tool yang benar —
termasuk "kompres svg" → #109 di posisi 0.
(2) **Kosakata Indonesia #109.** Tag #109 ditambah
"optimasi svg" + "perkecil svg" (kueri alami berbahasa
Indonesia yang sebelumnya nol hasil karena mesin pencari
tanpa stemming); kini keduanya posisi 0.
(3) **Glyph khusus hilang untuk 5 slug.** Audit cakupan
menemukan `tailwind-shade-generator`, `svg-optimizer`,
`svg-format-converter` (baru) + `find-and-replace`,
`remove-duplicate-lines` (lama) memakai GLYPH_FALLBACK —
kelimanya kini punya glyph khusus bergaya flat yang sama di
`src/lib/glyphs.ts` (cakupan registry 141/141).

**Pembersihan kode (code-simplification, aman & teruji):**
empat ekspor mati dibuang dari color-pipeline —
`FORMAT_MAP` (color.ts), `mapToP3` (gamut.ts, beserta
konstanta `mapP3`-nya), `toLinearRgb` (vision.ts, beserta
konverter `lrgb`-nya), tipe `WcagClassId` (contrast.ts).
Suite design 174/174 tetap hijau sesudahnya. Idiom
`const $ =` per komponen ditemukan di 34/106 komponen tool
seluruh repo (pola lama, terikat root masing-masing) —
**tidak** diekstrak di sprint ini: menyentuhnya lintas-repo
di luar scope dan berisiko perilaku; dicatat sebagai utang
gaya, bukan cacat.

**Verifikasi akhir:** regresi penuh 553 tes node:test +
122 pemeriksaan harness khusus (img-modules 42, pdflib 17,
search-engine 14, textlite 49) = **675 pemeriksaan, 0 gagal**
(reachability lolos dalam run penuh kali ini). Smoke CDP
final **17/17** (15 tool × satu interaksi bernama lewat
Input CDP asli + beranda + halaman kategori), 0 console
error, 0 pelanggaran CSP, 0 request eksternal per halaman.
Sensus responsive penuh: **456 pemeriksaan (152 halaman ×
360/390/768) = 0 meluber**. Pemeriksaan ulang kontrak sentuh
delta 07-11b @390px pada sampel tiap keluarga (picker #98,
generator #101, playground #104, kalkulator #106, SVG #109):
seluruh kontrol workspace utama ≥44px — baris saklar #109
terukur 65–103px tinggi (input saklarnya sendiri 52×32 di
dalam baris itu); temuan di luar workspace tool: tombol pin
"Sematkan" 30×30 adalah chrome situs yang sama di semua
halaman (bukan kontrol Kategori 7), input `type=color` native
ter-render 34px (#98) / 42px (#101) oleh peramban sebagai
jalur cadangan (jalur utama picker/slider mematuhi kontrak),
dan tombol garis grid #104 26px adalah affordance desktop —
jalur utama mobile-nya adalah stepper per trek (≥44px),
sesuai rancangan konsep. Screenshot final per keluarga
diperiksa mata (`.impeccable/review/dsg7-*.png`).

**Status akhir register UNVERIFIED (konsep §6.B):**
U1 **tetap terbuka** — tidak ada nomor versi Safari/Chrome
yang diklaim di UI/deskripsi mana pun (hanya bahasa Baseline).
U2 **tetap terbuka** — #103 selalu mengirim fallback
`@supports`; tidak ada versi Safari yang diklaim.
U3 **tetap terbuka** — #100 tidak menampilkan statistik
prevalensi apa pun (audit teks bersih).
U4 **tetap terbuka sebagai klaim negatif** — rumusan UI
#107 adalah label "Aproksimasi bergaya Tailwind" + "bukan
palet resmi Tailwind"; tidak ada klaim algoritme resmi.
U5 **TERTUTUP** — subset SVGO terukur dari `dist`
(adendum DSG-6; terukur ulang identik di DSG-7).
U6 **tetap terbuka** — 8192px dirumuskan sebagai
"kebijakan tool ini" di UI, lib, dan deskripsi #110; tidak
pernah sebagai batas browser.
U7 **tetap terbuka** — `linear()` tidak diimplementasikan
dan tidak disebut di #111.
U8 **TERTUTUP** di perencanaan (Favicon hanya menerima
PNG/JPEG).
U9 **TERTUTUP dengan hasil negatif** — panel APCA ditunda
atas bukti lisensi (adendum DSG-2-A); UI #99 menyatakan
penundaannya satu baris secara jujur; eskalasi ke pemilik
berdiri (izin tertulis Myndex atau tinjau ulang bila
lisensi berubah).
U10 **TERTUTUP oleh metode** — seluruh angka produksi
kategori ini diukur dari `dist`, bukan bundlephobia.
Tidak ada butir UNVERIFIED yang terpromosi menjadi fakta
di UI, deskripsi, atau commit kategori ini.
