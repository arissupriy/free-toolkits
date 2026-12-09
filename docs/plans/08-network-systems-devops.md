# Rencana Kategori 8 — Jaringan, Sistem & DevOps (Tool #113–#124)

Sumber konsep: `docs/concepts/kategori-8/spec.md` (spesifikasi
produksi Kategori 8, **ditulis oleh Muse** 2026-12-08 — bukan
hasil filing unggahan pemilik; commit `6cf826b`). Dokumen itu
adalah Single Source of Truth untuk versi pustaka, 20 jebakan
anti-halusinasi, arsitektur 12/12 JS tanpa modul Wasm baru,
modul bersama, dataset, dan resolusi overlap. File ini hanya
mencatat DELTA adaptasi ke sistem free-toolkits — dan keputusan
adopsi atas §7 konsep (yang diminta pemilik dengan perintah
"kerjakan", 2026-12-08, mengikuti preseden Kategori 4, 5, 6,
dan 7).

## Status verifikasi (2026-12-08 — dilakukan penulis konsep)

Seperti Kategori 4–7, konsep Kategori 8 **sudah lahir
terverifikasi**: setiap klaim versi, lisensi, dan kompatibilitas
dibuktikan penulis konsep terhadap sumber primer (`npm view`,
registry IANA yang dibaca langsung, RFC/ECMA-262/dokumen
primer) — plus **empat probe build TinyGo→Wasm yang dieksekusi
nyata** dan bundle JS pembanding yang dibundel lokal dengan
esbuild lalu diukur mentah + Brotli. Penulis spec kemudian
**mengecek ulang secara independen**: lisensi/versi Bowser,
kedua lini UAParser.js, `yaml`, `js-yaml` via `npm view`;
ukuran mentah + Brotli keempat artefak probe dan keempat
bundle JS dihitung ulang dari berkasnya — **semua cocok
byte-for-byte dengan laporan riset**. Perencanaan ini TIDAK
mengulang verifikasi itu; tugasnya adalah mencatat hasilnya
sebagai pin dan meneruskan item yang masih UNVERIFIED ke
sprint yang tepat. Toolchain terpasang: **Go 1.27.4**,
**TinyGo 0.45.0** (keduanya tidak dipakai kategori ini,
delta 08-05).

### Versi terpin (dari konsep §1.C — HANYA versi ini yang boleh dipakai)

| Pustaka | Versi terpin | Peran |
| :--- | :--- | :--- |
| `bowser` | **2.15.1** (MIT; bundle harness 35.252 B min / 6.966 B Brotli) | Parser UA #119 (lazy, hanya halaman #119) |
| `yaml` | **2.9.1** (ISC; bundle `parse` 97.767 B min / 27.483 B Brotli) | Kandidat utama parser YAML #122 — tunduk bake-off U5 (delta 08-08) |
| `js-yaml` | **5.5.1** (MIT; bundle `load` 47.085 B min / 12.621 B Brotli) | Kandidat cadangan parser YAML #122 — hanya bila bake-off membuktikannya (delta 08-08) |

**Terverifikasi tapi TIDAK dipakai** (jangan diimpor tanpa
alasan): `ua-parser-js` lini 2 **2.0.11** (lisensi
**AGPL-3.0-or-later** — dilarang dipakai dan dilarang dikutip
sebagai MIT, delta 08-07); `ua-parser-js` lini 1 1.0.42 (MIT,
bundle 20.457 B / 8.451 B Brotli — cadangan terdokumentasi,
bukan v1); TinyGo untuk #113/#114/#119/#122 (gugur oleh probe,
delta 08-05); modul Wasm `dev-schema` Kategori 3 untuk #122
(**bukan drop-in** — kontrak `DevSchemaAction` hanya aksi
konversi string→string, tidak ada AST; dilarang meng-couple
Kategori 8 ke dev-schema, Jebakan 5).

### Bukti ukuran probe (konsep §3.A — bukti keputusan arsitektur)

Probe build nyata dalam riset (8 Des 2026, TinyGo 0.45.0,
Go 1.27.4, resep gerbang repo — **bukan** `--all-features`;
artefak di `probes/out/` pada direktori riset, dihitung ulang
penulis spec dan cocok):

| Tool | Probe TinyGo (mentah / Brotli) | Jalur JS yang dipilih (mentah / Brotli) |
| :--- | ---: | ---: |
| #113 Subnet | 299.299 B / 75.216 B | JS BigInt platform — 2^128 eksak sebagai string (F6) |
| #114 Range→CIDR | 186.500 B / 47.757 B | JS BigInt platform — algoritme interval murni |
| #119 UA Parser | 404.513 B / 107.971 B (regex kurasi 8 pola) | Bowser 2.15.1: 35.252 B / **6.966 B** |
| #122 Compose | 1.344.682 B / **334.378 B** (YAML v4 + subset mapping) | `yaml` 2.9.1 `parse`: 97.767 B / **27.483 B** (±12× lebih kecil); `js-yaml` 5.5.1: 47.085 B / 12.621 B |

Probe adalah **bukti biaya platform**, bukan implementasi
produksi dan bukan benchmark kecepatan — tidak ada klaim
latency yang boleh dikutip dari angka-angka ini.

### TIDAK TERVERIFIKASI (dari konsep §6.B — jangan dikutip sebagai fakta)

- **U1** Jumlah entri persis dataset status HTTP pada hari
  pembekuan, termasuk **status final registrasi provisional
  104** (snapshot riset: kedaluwarsa tertera 13 November
  2026). **Kewajiban pembekuan NET-4** (delta 08-09): snapshot
  bertanggal + hash, **cek ulang 104 wajib sebelum freeze**.
- **U2** Jumlah field IANA yang mendapat penjelasan pedagogis
  penuh di #118 — keputusan kurasi; dilarang klaim "semua
  header". Daftar kurasi eksplisit ditetapkan di NET-4.
- **U3** Versi rilis Docker Compose CLI / nomor versi formal
  Compose Specification pada hari implementasi — dokumen
  hidup; pin perilaku field, bukan nomor yang ditebak.
- **U4** Kelengkapan mapping setiap long-syntax Compose per
  field — dibuktikan per field lewat tabel fixture di NET-6;
  daftar unsupported dihasilkan dari kegagalan eksplisit.
- **U5** `yaml` vs `js-yaml` untuk subset Compose v1
  (anchors/aliases, merge keys, scalar ambigu, tag, multi-doc).
  **Kewajiban bake-off NET-6** (delta 08-08).
- **U6** Jumlah template github/gitignore pada commit yang
  dibundel (angka sekunder 312 adalah snapshot pihak lain —
  **dilarang dikutip**). **Kewajiban NET-6**: kunci commit,
  hitung tree, klaim hanya angka hasil hitungan + tanggal
  (delta 08-12).
- **U7** Ukuran subset gitignore final + daftar template
  populer final — diukur dari artefak final di NET-6.
- **U8** Dukungan Temporal per versi browser minor — tidak
  ada janji versi di UI #116; feature-detect saja
  (delta 08-10).
- **U9** Jumlah zona & perilaku Intl pada browser pengguna
  akhir — daftar zona diambil dari runtime pengguna; angka
  418 runtime riset tidak pernah tampil sebagai konstanta
  (Jebakan 20).
- **U10** Kebijakan bentuk input IP non-kanonis — **sebagian
  besar TERPECAHKAN oleh keputusan §7.6 konsep** (delta
  08-13): zone ID + leading-zero oktet ditolak berpesan;
  cabang embedded IPv4-di-IPv6 diputuskan lewat pembuktian
  di **NET-1** dan dicatat sebagai adendum plan ini.
- **U11** Splitter/VLSM/supernet di #113 — **TERPECAHKAN
  oleh keputusan §7.5 konsep** (delta 08-11): DITUNDA dari
  v1, dilarang dijanjikan.
- **U12** Daftar bot/crawler #119 di luar Bowser — v1 hanya
  mengklaim hasil Bowser + token bukti; overlay bot bukan v1.
- **U13** Batas jumlah URL input massal #124 sebelum
  pemisahan/pagination UI — ditetapkan lewat uji performa di
  NET-6; batas protokolnya sendiri terverifikasi (F23).
- **U14** Preset efisiensi "throughput efektif" #121 — tidak
  ada persentase universal terverifikasi; hanya slider asumsi
  pengguna yang terlihat (NET-5).

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Konsep sudah memakai nama
   free-toolkits (ditulis oleh Muse untuk repo ini). UI Bahasa
   Indonesia. File konsep dicatat di commit `6cf826b`.
2. **Tanpa React.** Semua UI `.astro` + TypeScript vanilla,
   mengikuti pola Kategori 3/4/5/6/7. Komponen bersama kategori
   ini tinggal di **`src/components/network/`** (konsep §3.B).
   Delta yang sama dengan Kategori 2 (delta 2), 3 (delta 2),
   12 (delta 2), 4 (delta 04-02), 5 (delta 05-02), 6
   (delta 06-02), 7 (delta 07-02).
3. **Kategori baru "Jaringan, Sistem & DevOps".** Slug dihitung
   `categorySlug()` di `src/lib/categories.ts` dari nama tampil
   tersebut → **`jaringan-sistem-devops`** (diverifikasi penulis
   konsep dengan menjalankan logika fungsi yang sama). Gradien
   kategori baru ditambahkan ke `CATEGORY_GRADIENTS` untuk nama
   registri tersebut: **`#06b6d4 → #1d4ed8`** (cyan-500 →
   blue-700) — terverifikasi programatik (8 Des 2026) **berbeda
   dari seluruh 160 entri pasangan** (150 unik) yang sudah
   tercatat di `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS`
   (delta 08-22). Catatan: pasangan kunci konsep lama
   "Jaringan & DevOps" (`#06b6d4 → #2563eb`) yang sudah ada di
   peta **tidak** dipakai untuk nama registri baru ini agar
   tidak menambah duplikat nilai di dalam peta (preseden
   delta 07-03). Entri `CATEGORY_INTROS` baru (2 paragraf,
   Bahasa Indonesia) — draf yang diadopsi:
   (1) "Dua belas tool gratis untuk jaringan, sistem, dan
   DevOps yang berjalan langsung di browser: kalkulator subnet
   IPv4/IPv6 dan konverter rentang IP ke CIDR dengan
   aritmetika BigInt yang eksak; konverter timestamp Unix dan
   pemeta zona waktu dengan pencari irisan jam kerja yang
   sadar DST; kalkulator izin chmod; referensi kode status
   dan header HTTP dari snapshot registry IANA; pembedah
   string User-Agent; generator alamat MAC dan kalkulator
   bandwidth; konverter Docker Compose ke docker run yang
   melaporkan field yang tidak diterjemahkan; generator
   .gitignore dari subset terkurasi github/gitignore
   (CC0-1.0); serta generator robots.txt dan sitemap.xml
   dengan simulator aturan." (2) "Semua tool di kategori ini
   dihitung dan diproses sepenuhnya lokal di perangkatmu —
   tanpa pemeriksaan jaringan live, tanpa proxy, dan tanpa
   unggahan: alamat IP, string UA, dan berkas Compose yang
   kamu tempel tidak pernah meninggalkan browser, tanpa akun."
   **12 pasang `TOOL_GRADIENTS` baru** (delta 08-22) —
   semuanya terverifikasi programatik berbeda satu sama lain
   dan dari semua pasangan lama. Duplikat lama yang sudah
   diketahui (8 grup pada audit final Kategori 7 — lihat
   delta 08-22) **di luar scope kategori ini — jangan
   disentuh, jangan ditambah**.
4. **Roadmap tetap 171 tools / 12 kategori.** Kategori 8
   mengisi #113–#124 yang selama ini berstatus "plan" di
   master plan; tidak ada kategori baru dihitung. Baris
   #113–#124 di `docs/plans/MASTER-171-TOOLS.md` diperbarui
   pada **NET-1**: kolom engine empat baris (delta 08-05) +
   catatan konsep di header seksi. Status semua tool tetap
   "plan" pada tahap perencanaan ini.
5. **Perubahan kolom engine master plan: tepat EMPAT tebakan
   dibantah — #113, #114, #119, #122 TinyGo → JS; 8 tebakan
   JS dikonfirmasi.** Bukti penentu adalah probe konsep §3.A
   (tabel di atas): jalur Wasm membayar runtime + protokol
   worker + gerbang ukuran tanpa membeli kebenaran tambahan
   di wilayah parsing teks, aritmetika BigInt, dan DOM.
   **Tidak ada tool yang memakai Wasm di kategori ini** —
   Kategori 8 adalah kategori JS penuh kedua setelah
   Kategori 7: tidak ada biaya build Wasm, tidak ada gerbang
   ukuran Wasm, tidak ada `wasm_exec.js` baru. Mesin bersama:
   **BigInt platform** untuk #113/#114 (`net-calc`), **`Date`/
   `Intl`** untuk #115/#116 (`time-pipeline`), **Bowser
   2.15.1** untuk #119, **parser YAML JS** (bake-off,
   delta 08-08) untuk #122, **WebCrypto** untuk #120.
   Yang diubah di master plan (pada NET-1): baris #113, #114,
   #119, #122 (TinyGo → JS) + catatan header seksi Kategori 8.
6. **Tidak ada gate Wasm; gate JS kategori ini bersifat lazy
   dan terukur dari `dist`.** Bowser hanya boleh ada di
   halaman #119; parser YAML hanya boleh ada di halaman #122;
   keduanya dimuat lazy saat tool dipakai. Beranda & katalog
   tetap 0 referensi `.wasm`/`wasm_exec.js` **dan** 0 chunk
   Bowser/YAML. **Aturan ukur-dari-dist (mengikat, pola
   kategori sebelumnya):** ukuran graf produksi final per tool
   diukur dari `dist/` di sprint yang bersangkutan dan
   dicatat — termasuk chunk Bowser (NET-4) dan chunk parser
   YAML pemenang bake-off (NET-6). Angka bundle harness konsep
   adalah bukti arah keputusan, bukan anggaran byte final.
7. **Parser UA #119: Bowser 2.15.1 (MIT) — UAParser.js
   ditolak atas dasar lisensi (keputusan §7.1 konsep,
   DIADOPSI).** `ua-parser-js` lini 2 (2.0.11) berlisensi
   **AGPL-3.0-or-later** terverifikasi registry — **dilarang
   dipakai, dilarang dikutip sebagai MIT** (Jebakan 1). Nama
   paket + versi + lisensi dipin sebagai satu kesatuan:
   `bowser` **2.15.1** exact di `package.json` pada NET-4.
   Lini 1.0.42 (MIT) adalah cadangan terdokumentasi, bukan
   v1. Regex kurasi sendiri ditolak sebagai parser utama
   (probe 404.513 B / 107.971 B Brotli untuk 8 pola + utang
   pemeliharaan token tak berujung). V1 hanya mengklaim hasil
   Bowser + token bukti; overlay bot di luar Bowser bukan v1
   (U12). Versi parser + tanggalnya ditampilkan di UI
   (konsep §1.B.7).
8. **Parser YAML #122 diputuskan oleh fixture bake-off di
   NET-6 — TIDAK dikunci di perencanaan ini (keputusan §7.2
   konsep, DIADOPSI).** Kandidat: `yaml` **2.9.1** (ISC;
   kandidat utama riset) vs `js-yaml` **5.5.1** (MIT; lebih
   kecil). **Kewajiban pembuka NET-6:** fixture Compose yang
   sama — anchors/aliases, merge keys, scalar ambigu, tag,
   kebijakan multi-doc — dijalankan ke kedua kandidat; hasil
   + kegagalannya dicatat sebagai artefak uji (bukan prose)
   dan keputusan + fixture-nya menjadi adendum plan ini.
   Memilih dari reputasi atau ukuran saja dilarang. **Aturan
   tie-break (mengikat):** bila keduanya setara pada fixture,
   kandidat yang lebih kecil (`js-yaml`) yang menang. Reuse
   modul Wasm dev-schema Kategori 3 **ditolak** (konsep §1.C,
   F17, Jebakan 5) — grep impor dev-pipeline di #122 = 0.
9. **Pembekuan dataset #118: snapshot IANA bertanggal + hash,
   dengan cek ulang 104 sebagai langkah wajib (keputusan
   §7.3 konsep, DIADOPSI).** **Kewajiban pembuka NET-4:**
   (1) unduh snapshot kedua registry IANA (status code +
   field name) pada hari pembekuan; (2) **cek ulang status
   registrasi 104 pada snapshot itu** — registrasi
   provisionalnya pada snapshot riset berkedaluwarsa tertera
   13 November 2026; bila sudah kedaluwarsa/berubah, 104
   **tidak disajikan sebagai kode stabil** (paling jauh entri
   historis berlabel, mengikuti perlakuan 418/306); (3) hitung
   jumlah entri **dari berkas snapshot itu**, simpan tanggal +
   hash berkas di repo (`src/data/`); (4) UI menampilkan
   tanggal snapshot. Deskripsi pedagogis ditulis dari
   RFC/referensi registry per entri — **bukan** disalin dari
   MDN/blog (Jebakan 3). Daftar kurasi field berpenjelasan
   penuh ditetapkan eksplisit di NET-4 (U2) — dilarang klaim
   "semua header". Kode vendor/CDN tak terdaftar (mis. 520-an)
   **bukan IANA dan di luar v1**.
10. **Temporal di #116: peningkatan progresif saja, tidak
    pernah fondasi (keputusan §7.4 konsep, DIADOPSI).**
    Baseline adalah **Intl**. Jalur Temporal hanya boleh
    dipakai bila `globalThis.Temporal` terdeteksi **dan**
    hasilnya **identik** dengan jalur Intl pada fixture
    DST/overlap yang sama (gerbang NET-3); bila tidak identik,
    jalur Temporal tidak dipakai. Tidak ada janji versi
    browser minor di UI (U8). Daftar zona diambil dari
    **runtime pengguna** (`Intl.supportedValuesOf('timeZone')`
    bila tersedia) dengan fallback daftar terkurasi berlabel;
    angka 418 runtime riset tidak pernah ditampilkan
    (Jebakan 20). UI menyatakan data zona berasal dari
    database zona waktu **browser pengguna**.
11. **Subnet splitter/VLSM/supernet DITUNDA dari #113 v1
    (keputusan §7.5(a) konsep, DIADOPSI; menutup U11).**
    #113 v1 adalah **kalkulator prefix murni**. Splitter
    adalah sistem kedua (risiko DOM kualitatif: render ribuan
    subnet dari /0) dan **dilarang dijanjikan** di UI,
    deskripsi tool, maupun teks pemasaran v1 — pelanggaran
    janji ini adalah cacat sprint, bukan kekurangan fitur
    (pola delta 07-08).
12. **Subset .gitignore #123 terkurasi dan terprosedur
    (keputusan §7.5(b) konsep, DIADOPSI).** **Kewajiban
    pembuka NET-6:** (1) kunci commit `github/gitignore`;
    (2) **hitung tree pada commit itu** — angka hasil hitungan
    + tanggal adalah satu-satunya angka yang boleh diklaim
    (menutup U6; angka sekunder 312 dilarang dikutip);
    (3) pilih subset template populer lintas bahasa/framework/
    editor/OS; (4) simpan **path sumber per template**
    (`Node.gitignore`, `Global/macOS.gitignore`, dst.) di
    manifes atribusi; (5) berkas subset adalah artefak statis
    di repo (`src/data/`) dengan atribusi **CC0-1.0** + tautan
    repo sumber (Jebakan 14); (6) ukur ukuran subset final
    dari artefak final (menutup U7). UI selalu melabeli
    "subset terkurasi dari github/gitignore" — dilarang klaim
    "semua template resmi".
13. **Kebijakan bentuk input IP #113/#114: ketat, tertulis,
    menolak yang ambigu (keputusan §7.6 konsep, DIADOPSI;
    menjawab U10).** Parser `net-calc` **menerima** IPv4
    dotted-quad kanonis dan IPv6 kanonis termasuk kompresi
    `::`; **menolak dengan pesan eksplisit**: oktet >255,
    prefix di luar rentang (0–32 / 0–128), **zone ID**
    (`%eth0`), dan **leading zero pada oktet IPv4** (ambiguitas
    oktal historis). **Cabang embedded IPv4 di IPv6**
    (`::ffff:192.0.2.1`): diterima **hanya bila NET-1
    membuktikan** representasi + tampilannya tidak ambigu
    (keluarga ditampilkan sebagai IPv6, nilai embedded tampil
    apa adanya); bila pembuktian tidak bersih, bentuk ini ikut
    ditolak dengan pesan — **keputusan cabangnya dicatat
    sebagai adendum plan ini di NET-1**. Parser yang menebak
    diam-diam dilarang.
14. **Dua aturan pemilik 2026-12-08 adalah gerbang Definition
    of Done per sprint (mengikat, konsep §1.B.4–5).**
    (a) **Interaktif & animatif sesuai fungsi:** desain
    interaktif §2 konsep per tool adalah persyaratan, bukan
    saran — tool yang hanya lulus sebagai form statis TIDAK
    memenuhi DoD kategori ini. Setiap sprint menamai interaksi
    spesifik per tool yang di-smoke-test lewat jalur UI asli
    (daftarnya di plan-net.md/todo-net.md).
    (b) **Mobile UX dirancang:** responsive tanpa-overflow
    (audit 390px = 0 meluber, termasuk keadaan terisi) adalah
    **lantai**; di atasnya setiap tool wajib lolos pemeriksaan
    manual: semua handle/aksi berarea sentuh efektif
    ≥44×44px, drag memakai Pointer Events +
    `touch-action: none`, setiap permukaan drag punya
    alternatif non-drag yang **berfungsi** (stepper/nudge/
    numerik sesuai §2), tidak ada fungsi bergantung hover,
    aksi utama terjangkau ibu jari (sticky bawah/bottom-sheet
    sesuai pola §2), dan animasi menghormati
    `prefers-reduced-motion`. Screenshot review per tool wajib
    menyertakan keadaan terisi/berinteraksi pada 390px DAN
    desktop.
15. **Modul & komponen bersama dibangun sekali, dipakai semua
    (konsep §3.B, DIADOPSI apa adanya).**
    `src/lib/net-calc/`: satu parser + aritmetika BigInt untuk
    #113/#114 (kebijakan input delta 08-13; mask/network/
    first/last/total; dekomposisi interval #114), terkunci uji
    invariant konsep §3.C. `src/lib/time-pipeline/`: helper
    epoch #115 + helper Intl #116 (offset per instant, iterasi
    lokal→UTC, enumerasi jendela) — **tanpa mencampur model
    instant dan wall-clock**. `src/lib/devops-pipeline/`:
    mapping Compose #122, loader dataset #118/#123, generator
    #124. Dataset statis di `src/data/` (pola dataset ASVS
    yang sudah ada di repo). `src/components/network/`: bitmap
    bit, timeline zona/range, meja bedah token, panel cakupan
    — plus pola bersama lintas tool: hasil-bertiga
    (berhasil/sebagian/gagal dengan alasan), panel kode +
    tombol salin, chip preset, stepper ≥44px, pola
    bottom-sheet mobile. **Kontrak drag bersama:** semua
    permukaan drag memakai Pointer Events +
    `touch-action: none` + penangkapan pointer, dan setiap
    permukaan drag **wajib mendaftarkan alternatif
    non-drag-nya**.
16. **Resolusi overlap konsep §4 (DIADOPSI penuh).** Prinsip:
    tool yang sudah live tidak diduplikasi; tool Kategori 8
    melakukan hal yang berbeda dan saling menautkan.
    (a) **#38 JSON↔YAML vs #122:** #38 konversi **sintaks**;
    #122 konversi **semantik** Compose→CLI; jalur Wasm
    dev-schema bukan engine #122 (delta 08-08). (b) **#49
    Cron vs #115/#116:** cron = jadwal ekspresi; #115 =
    instant/epoch; #116 = wall-clock antar zona + irisan —
    tiga pekerjaan berbeda. (c) **#151/#171/Web Server Config
    Auditor vs #118:** #118 = referensi statis dari dataset —
    **tidak menerima URL, tidak fetch**; #151 menilai artefak
    tempelan; #171 sinyal reachability terbatas; config
    auditor menilai berkas konfigurasi. Garisnya adalah sumber
    data. (d) **#118 vs #119:** #118 menjelaskan **field**
    `User-Agent`; #119 membedah **nilai string**-nya.
    (e) **#113 vs #114:** satu prefix vs dua endpoint —
    berbagi **kode mesin**, bukan halaman, bukan mode
    tersembunyi; #114 menawarkan "buka di kalkulator" per blok
    ke #113. (f) **Generator internal situs vs #124:**
    `scripts/generate-sitemap.mjs` adalah infrastruktur build
    situs ini — **bukan** engine #124 (melayani registry situs
    ini, bukan input arbitrer). (g) **#166 security.txt vs
    #124:** format/standar berbeda (RFC 9116 vs RFC 9309/
    protokol sitemap) — bukan tumpang tindih.
17. **CSP tanpa perubahan; tidak ada origin eksternal baru.**
    Kategori ini tidak menambah modul Wasm dan tidak memuat
    apa pun dari CDN: Bowser dan parser YAML adalah chunk JS
    same-origin lazy. Beranda & katalog tetap 0-Wasm dan
    0 chunk kategori ini (delta 08-06). **Tidak ada
    pengecualian CSP per halaman** untuk kategori ini. Tidak
    ada fetch jaringan apa pun dari tool kategori ini —
    dataset dibundel statis saat build (delta 08-09, 08-12).
18. **Privasi & state (konsep §1.B.1–2, mengikat).** Alamat
    IP, string UA, berkas Compose, dan daftar URL pengguna
    tidak pernah meninggalkan perangkat; **tidak ada
    localStorage/IndexedDB yang membawa input pengguna** —
    state tool hidup di **memori sesi saja**. Nama berkas
    adalah data tak tepercaya: dirender sebagai teks, tidak
    pernah `innerHTML`. Tidak ada pemeriksaan jaringan live
    dalam bentuk apa pun (Jebakan 19): tidak ada ping, port
    scan, atau header fetch — keputusan tanpa proxy pemilik
    dan batas SOP Kategori 12 tetap berlaku (F27).
19. **Worker & JobDock: tidak ada di kategori ini.** Semua
    pekerjaan kategori ini ringan dan interaktif di halaman
    (parsing teks, aritmetika BigInt, dataset statis) —
    **tidak ada Web Worker baru** dan bg-jobs/JobDock tidak
    diperluas (konsisten delta 06-18/07-17). Progres untuk
    pekerjaan yang terasa panjang (pemisahan sitemap #124,
    perakitan #123) ditangani di dalam halaman.
20. **Toolchain & gotcha build carry-over.** Tidak ada build
    Wasm di kategori ini — resep Go/TinyGo dan `GOTMPDIR`
    tidak berlaku. PATH toolchain tetap dipasang sebelum
    `npm run build` mengikuti kebiasaan repo. `astro check`
    menggantung di VM ini — `astro build` adalah gerbangnya.
    Bila rebuild mengubah `src/generated/wasm-manifest.json`
    (hash modul lama), ikut di-commit sprint yang bersangkutan
    mengikuti pola repo. Verifikasi build selalu dari baris
    EXIT di log + isi `dist` (pelajaran DSG-4/DSG-5: notifikasi
    runtime dapat mendahului finalisasi dist; jangan pernah
    menjalankan dua `npm run build` paralel — OOM wasm-opt).
21. **Slug final 12 tool (DIADOPSI dari konvensi registry;
    audit programatik 8 Des 2026 — seluruhnya bebas di
    registry saat ini, 141 entri):** `subnet-calculator`
    (#113), `ip-range-to-cidr-converter` (#114),
    `unix-timestamp-converter` (#115), `timezone-converter`
    (#116), `chmod-calculator` (#117),
    `http-status-reference` (#118), `user-agent-parser` (#119),
    `mac-address-generator` (#120), `bandwidth-calculator`
    (#121), `docker-compose-to-run` (#122),
    `gitignore-generator` (#123), `robots-sitemap-generator`
    (#124). Dipakai apa adanya sebagai slug final.
22. **Gradien kategori + 12 pasang `TOOL_GRADIENTS`
    (audit programatik 8 Des 2026).** Audit membaca seluruh
    `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` di
    `src/lib/categories.ts`: **160 entri pasangan, 150 unik**,
    **8 grup duplikat — seluruhnya pasangan lama** (Gambar &
    Grafik ↔ image-compressor `#f43f5e→#db2777`; Developer &
    Data/Text & Data ↔ json-format `#3b82f6→#4f46e5`;
    Kriptografi/Hash & Crypto ↔ sha256-hash
    `#10b981→#0d9488`; Teks & Penulisan ↔ Manipulasi Teks &
    Penulisan `#0ea5e9→#0891b2`; Arsip & CSV ↔ ico-to-png
    `#f59e0b→#ea580c`; Matematika ↔ exif-viewer
    `#6366f1→#7c3aed`; Audio & Media ↔ exif-stripper
    `#8b5cf6→#9333ea`; base64-to-image ↔ merge-pdf
    `#6366f1→#2563eb` — identik dengan audit final DSG-7).
    Ke-13 pasangan baru di bawah **berbeda dari seluruh 150
    pasangan unik lama dan satu sama lain** (keluarga
    cyan/sky/blue/teal — keluarga identitas "Jaringan &
    DevOps"; pasangan kunci konsep lama `#06b6d4→#2563eb`
    sengaja tidak dipakai ulang, delta 08-03). **Tidak ada
    tabrakan yang ditemukan pada audit ini** — tidak ada
    kandidat yang perlu diganti:

    | Slug | Gradien |
    | :--- | :--- |
    | **Kategori "Jaringan, Sistem & DevOps"** | `#06b6d4 → #1d4ed8` (cyan-500 → blue-700) |
    | `subnet-calculator` | `#22d3ee → #0284c7` (cyan-400 → sky-600) |
    | `ip-range-to-cidr-converter` | `#38bdf8 → #2563eb` (sky-400 → blue-600) |
    | `unix-timestamp-converter` | `#0ea5e9 → #1d4ed8` (sky-500 → blue-700) |
    | `timezone-converter` | `#2dd4bf → #0284c7` (teal-400 → sky-600) |
    | `chmod-calculator` | `#0891b2 → #0f766e` (cyan-600 → teal-700) |
    | `http-status-reference` | `#3b82f6 → #0e7490` (blue-500 → cyan-700) |
    | `user-agent-parser` | `#67e8f9 → #0891b2` (cyan-300 → cyan-600) |
    | `mac-address-generator` | `#14b8a6 → #1d4ed8` (teal-500 → blue-700) |
    | `bandwidth-calculator` | `#38bdf8 → #0891b2` (sky-400 → cyan-600) |
    | `docker-compose-to-run` | `#2563eb → #0ea5e9` (blue-600 → sky-500) |
    | `gitignore-generator` | `#0e7490 → #2563eb` (cyan-700 → blue-600) |
    | `robots-sitemap-generator` | `#7dd3fc → #0284c7` (sky-300 → sky-600) |

    Audit programatik diulang di tiap sprint seperti kategori
    sebelumnya; duplikat lama tidak disentuh.
23. **Disiplin verifikasi versi & API per sprint.** Versi
    diverifikasi ulang di awal sprint yang meminnya
    (`npm view bowser` di NET-4; `npm view yaml` +
    `npm view js-yaml` di NET-6 sebelum bake-off) sebelum masuk
    `package.json`. Tanda tangan API dibaca dari paket yang
    terunduh sebelum dipakai. Item UNVERIFIED di atas tidak
    boleh dikutip sebagai fakta di kode, UI, maupun commit
    message.
24. **Deploy tetap per milestone (persetujuan Aris), bukan per
    sprint.** Tidak ada push/deploy di tahap perencanaan ini.

## Dua puluh jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §5) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | UAParser.js 2.x dikutip sebagai MIT — sebenarnya **AGPL-3.0-or-later** | NET-4: `npm view` ulang; grep `ua-parser-js` di graf dependensi + `package.json` = 0 |
| 2 | 418 diperlakukan sebagai status resmi biasa — IANA `(Unused)`, dicadangkan RFC 9110 §15.5.19 | NET-4: tes dataset — 418 & 306 berlabel `(Unused)`/dicadangkan persis; audit UI label 418 tampil |
| 3 | Mengarang kode dari daftar blog (termasuk kode vendor/CDN 520-an) | NET-4: setiap baris dataset tertelusur ke berkas snapshot IANA; tidak ada kode vendor di namespace IANA |
| 4 | Field Compose hilang dianggap tidak penting | NET-6: fixture `depends_on`/`build`/`secrets`/top-level `networks`/`volumes`/`deploy`/`profiles` **muncul di panel "Tidak diterjemahkan" dengan alasan**; banner "setara penuh" absen bila kelompok ketiga tak kosong |
| 5 | Mengira dev-schema Wasm library bebas panggil | NET-6: grep impor dev-pipeline/dev-schema di #122 = 0 |
| 6 | BigInt diturunkan ke Number "untuk tampilan" | NET-1/NET-2: tes Node — total /0 IPv6 = string 2^128 persis; endpoint tetap BigInt sampai render |
| 7 | Offset zona tetap | NET-3: fixture DST — offset `America/New_York` sebelum/sesudah transisi Maret & November 2026 (F9) |
| 8 | Overlap dihitung dari tanggal lokal yang sama untuk semua | NET-3: fixture irisan yang tanggal lokalnya berbeda per zona tampil dengan tanggal masing-masing |
| 9 | Deteksi satuan timestamp dari jumlah digit dianggap kebenaran | NET-2: unit dipilih eksplisit; saran magnitudo terlihat + dapat dibatalkan; tes UI audit |
| 10 | Year 2038 disebut batas JavaScript Date | NET-2: tes nilai di luar rentang Date → pesan, bukan `Invalid Date`; audit teks UI — 2038 hanya konteks historis |
| 11 | SI disamakan dengan 1024 (Mbps ≠ Mibit/s; MB ≠ MiB) | NET-5: fixture 100 MB @ 100 Mbps = 8 detik; 100 MiB @ 100 Mbps ≠ 8 detik dan basis tampil di hasil |
| 12 | MAC lokal yang multicast — generator wajib I/G=0 + U/L=1 | NET-5: tes sampel besar — digit hex kedua selalu ∈ {2,6,A,E} |
| 13 | "Tiga oktet pertama selalu vendor" | NET-5: audit teks UI #120 — kualifikasi MA-M/MA-S + alamat lokal tampil; tidak ada janji OUI lookup |
| 14 | Lisensi gitignore disalin sebagai "MIT" — sebenarnya **CC0-1.0** | NET-6: audit manifes atribusi — CC0-1.0 + repo sumber per template |
| 15 | Dedupe gitignore membuang negasi (last-match-wins) | NET-6: fixture `*.log` + `!penting.log` — negasi bertahan dan tetap sesudah pola umumnya |
| 16 | robots.txt disajikan sebagai keamanan | NET-6: audit teks UI — robots dinyatakan bukan mekanisme otorisasi; `Disallow: /` memicu peringatan keras (tes) |
| 17 | Sitemap besar dalam satu berkas | NET-6: fixture 50.001 URL → pemisahan + sitemap index, bukan satu berkas tidak sah |
| 18 | chmod simbolik dianggap selesai hanya dengan toggle | NET-3: subset grammar yang diklaim didaftarkan di UI; bentuk di luar subset ditolak dengan pesan (tes per bentuk) |
| 19 | Live network checking menyelinap masuk | Semua sprint: #118 tanpa input URL; smoke per tool = 0 external request; grep fitur fetch-ke-target di tool kategori ini = 0 |
| 20 | Jumlah zona Intl lokal (418) dikutip sebagai jumlah semua browser | NET-3: audit UI — angka 418 tidak tampil; daftar zona dari runtime pengguna |

## Urutan eksekusi (dari konsep §3 + §7)

- **Sprint NET-1 — Fondasi Jaringan/Sistem Bersama + #113
  Subnet Calculator.** `net-calc` (parser ketat delta 08-13 +
  aritmetika BigInt), komponen `src/components/network/`
  (bitmap bit, pola hasil-bertiga, panel kode + salin, chip
  preset, stepper, bottom-sheet, kontrak drag + alternatif
  non-drag), shell kategori (gradien + intro + glyph) —
  plus #113 sebagai tool pembukti fondasi end-to-end dan
  **keputusan cabang embedded IPv4** (delta 08-13) dicatat
  sebagai adendum. Gerbang: tes Node (vektor subnet v4/v6,
  total /0 = 2^128 string, /31 & /32 berlabel, penolakan
  bentuk terlarang), build hijau (142 tool, sitemap 153 loc,
  154 halaman), smoke #113 (seret ruler mengubah semua hasil;
  stepper mobile; grup hextet), regresi penuh.
- **Sprint NET-2 — Interval & Instant: #114 Range→CIDR +
  #115 Unix Timestamp.** Dekomposisi interval di `net-calc`;
  helper epoch di `time-pipeline`. Gerbang: tes Node
  (invariant dekomposisi: tepat menutup, tak tumpang tindih,
  terurut — vektor satu alamat/sudah-CIDR/lintas oktet//128;
  konversi satuan waktu dua arah, sisa sub-ms tampil, di luar
  rentang Date = pesan), build hijau (144 tool, sitemap 155
  loc, 156 halaman), smoke 2 alat (seret handle range +
  ketuk segmen; jam hidup + seret playhead + chip contoh),
  regresi penuh.
- **Sprint NET-3 — Wall-Clock & Izin: #116 Timezone Overlap +
  #117 chmod.** Helper Intl/overlap di `time-pipeline`
  (offset per instant, iterasi lokal→UTC, gap/fold); jalur
  Temporal hanya bila fixture-identik (delta 08-10).
  Gerbang: tes Node (fixture DST F9; fold = dua instant/
  kebijakan eksplisit; tanggal lokal berbeda per zona;
  oktal↔simbolik termasuk `s/S`/`t/T`; umask 0666 & ~022 =
  0644; subset simbolik per bentuk), build hijau (146 tool,
  sitemap 157 loc, 158 halaman), smoke 2 alat (seret tepi
  jendela + pita irisan; grid 3×3 dua arah dengan oktal),
  regresi penuh.
- **Sprint NET-4 — Referensi & Identitas I: #118 HTTP
  Reference + #119 UA Parser.** **Pembekuan dataset #118
  dikerjakan DULU** (delta 08-09, termasuk cek ulang 104);
  Bowser dipin (delta 08-07). Gerbang: tes Node (dataset
  tertelusur ke snapshot; 418/306 berlabel; 103 informasional;
  104 sesuai hasil cek ulang; fixture UA terkurasi — nilai
  beku apa adanya, `Edg/` menang atas `Safari/`, tak dikenal
  = hasil sah; `ua-parser-js` absen dari graf), build hijau
  (148 tool, sitemap 159 loc, 160 halaman), chunk Bowser
  diukur dari dist, smoke 2 alat (tempel status line menyalakan
  kelas; meja bedah token berwarna + ketuk token), regresi
  penuh.
- **Sprint NET-5 — Identitas & Satuan: #120 MAC + #121
  Bandwidth.** Gerbang: tes Node (generator sampel besar:
  I/G=0 & U/L=1 selalu; format round-trip eksak; broadcast/
  multicast/nol dikenali khusus; fixture satuan SI vs IEC
  tiga arah konsisten), build hijau (150 tool, sitemap 161
  loc, 162 halaman), smoke 2 alat (animasi generate + saklar
  bit oktet pertama; animasi tangki/pipa + balapan bar),
  regresi penuh.
- **Sprint NET-6 — Berkas DevOps: #122 Compose→run + #123
  .gitignore + #124 Robots/Sitemap.** **Bake-off parser YAML
  dikerjakan DULU** (delta 08-08) dan **prosedur subset
  gitignore dikerjakan DULU** (delta 08-12). Gerbang: tes Node
  (fixture Compose per kelas — flag terjemahkan + quoting;
  field tak berpadanan muncul di panel dengan alasan;
  `version:` obsolete; gitignore: urutan + negasi bertahan,
  dedupe aman, manifes lengkap; robots: longest-match
  multi-agen, peringatan `Disallow: /`; sitemap: escaping,
  host campuran ditolak, 50.001 URL → pisah + index), build
  hijau (153 tool, sitemap 164 loc, 165 halaman), chunk parser
  YAML diukur dari dist, smoke 3 alat (sorot field→flag;
  ketuk template menyorot bagian; simulator path menyorot
  jalur kecocokan + meter kapasitas), regresi penuh.
- **Sprint NET-7 — Integrasi akhir.** Indeks search 12 tool,
  halaman kategori tepat 12 tool, master plan Kategori 8
  ditandai selesai, audit gradien final diulang, ukuran chunk
  lazy final dicatat sebagai adendum, regresi penuh + smoke
  final 12/12, sensus responsive penuh 0 meluber. Angka akhir
  terverifikasi di bawah.

## Hal terbuka sebelum Sprint NET-1

1. **Tidak ada keputusan pemilik yang tertunda.** Semua
   keputusan §7 konsep sudah diadopsi sebagai delta di atas
   (08-07, 08-08, 08-09, 08-10, 08-11, 08-12, 08-13) atas
   perintah pemilik "kerjakan" (2026-12-08) — dicatat di sini
   agar pemilik bisa menolak bila tidak setuju, bukan sebagai
   blocker.
2. **Sudah terpecahkan di perencanaan (bukan blocker):** U11
   (splitter ditunda — delta 08-11); sebagian besar U10
   (kebijakan ketat tertulis — delta 08-13); koreksi/konfirmasi
   angka akhir (butir 4 di bawah).
3. **Perlu dikerjakan saat sprint berjalan (bukan blocker):**
   cabang embedded IPv4 (NET-1, delta 08-13 — satu-satunya
   cabang keputusan yang tersisa dari U10); pembekuan dataset
   #118 + cek ulang 104 (NET-4, delta 08-09 — menutup U1,
   menetapkan daftar kurasi U2); kesetaraan fixture Temporal
   (NET-3, delta 08-10); bake-off parser YAML (NET-6,
   delta 08-08 — menutup U5, membuktikan kelas mapping U4
   lewat fixture); kunci commit + hitung tree gitignore
   (NET-6, delta 08-12 — menutup U6/U7); batas input massal
   #124 lewat uji performa (NET-6, U13); ukuran chunk Bowser
   & parser YAML dari `dist` (NET-4/NET-6, delta 08-06).
4. **Hitungan integrasi akhir terverifikasi dari keadaan repo
   (8 Des 2026) — angka brief TERKONFIRMASI, bukan koreksi:**
   komposisi `public/sitemap.xml` dibaca langsung: **141 loc
   tool + 9 loc kategori + 1 loc beranda = 151 loc**; build
   **152 halaman** (141 tool + 9 kategori + beranda + 404);
   registry 141 berkas tool. Kategori ini menambah 12 tool +
   1 halaman kategori (`jaringan-sistem-devops` adalah
   kategori **kesepuluh**): target akhir **153 tool, sitemap
   164 loc (153 + 10 + 1), build 165 halaman (153 + 10 + 1 +
   1)**. Angka per sprint di plan-net.md dihitung dari basis
   ini.
5. **Tidak ada blocker teknis untuk NET-1.** Semua yang
   dibutuhkan NET-1 sudah terverifikasi di atas; kewajiban
   yang menggantung berada di sprint-nya masing-masing dan
   tidak menghalangi fondasi.

## Adendum NET-1 — Keputusan cabang embedded IPv4 (delta 08-13, menutup sisa U10)

**Keputusan: DITERIMA TERBATAS.** Parser `net-calc` menerima
IPv4 tertanam di IPv6 **hanya** pada dua rentang yang formatter
kanonisnya menampilkan nilai embedded apa adanya:

- **IPv4-mapped** `::ffff:a.b.c.d` (96 bit teratas tepat
  `::ffff`), dan
- **IPv4-compatible** `::a.b.c.d` (96 bit teratas tepat nol) —
  dengan dua alamat khusus di rentang ini dikanonkan ke bentuk
  universalnya: `::0.0.0.0` → `::` (unspecified) dan
  `::0.0.0.1` → `::1` (loopback); nilainya eksak.

Bentuk embedded di posisi/rentang lain (`64:ff9b::192.0.2.1`,
`1:2:3:4:5:6:192.0.2.1`, `::ffff:0:192.0.2.1`, embedded bukan di
32 bit terakhir) **DITOLAK dengan pesan** yang menamai bentuk
yang didukung — bukan diubah diam-diam ke hextet.

**Bukti (dikunci `tests/net-calc.test.mjs`, 46 tes hijau):**
representasi adalah satu BigInt 128-bit yang sama untuk semua
bentuk (`::ffff:192.0.2.1` = `(0xffff << 32) | 3221225985`);
keluarga selalu tampil IPv6; round-trip dua arah eksak
`format(parse(s)) == s` dan `parse(format(v)) == v` untuk
`::ffff:192.0.2.1`, `::ffff:0.0.0.0`, `::192.0.2.1`; bentuk
penuh tanpa `::` pada rentang yang sama (`0:0:0:0:0:ffff:…`)
diterima dan dikanonkan ke bentuk embedded; kuadran embedded
tunduk aturan ketat IPv4 yang sama (oktet >255 dan leading
zero di dalam kuadran ditolak dengan pesan yang sama);
aritmetika subnet atas alamat mapped berjalan sebagai IPv6
128 bit (`::ffff:192.0.2.0/120` → total 256, last
`::ffff:192.0.2.255`). Penolakan di luar rentang terbukti
tidak ambigu karena pesan menolaknya menamai persis dua
bentuk yang diterima — pengguna tidak pernah menebak.

## Adendum NET-4 — Pembekuan dataset #118 + hasil cek ulang 104 (delta 08-09, menutup U1)

**Pembekuan dilakukan 2026-12-09** oleh `scripts/freeze-http-reference.mjs`
dari snapshot XML registry yang divendorkan ke `scripts/data/iana-snapshot/`
(sumber kebenaran; dataset dihasilkan, tidak pernah diedit tangan):

| Snapshot | Registry diperbarui | SHA-256 |
|---|---|---|
| `http-status-codes.xml` (IANA HTTP Status Code Registry) | 2026-12-08 | `f7a65ccffd2e1ba7019971ff674eb0f8418640d076c422fc909be78e4e2c42df` |
| `http-fields.xml` (IANA HTTP Field Name Registry) | 2026-11-02 | `a279742590892cdb58177f7928d57f2577d3a3b898cd86eb0b26aa9c4f5ec096` |

Hasil beku: `src/data/http-reference.json` — **64 entri kode status**
(dari 64 `<record>` assigned; rentang dicadangkan tanpa `<record>` tidak
dihitung), **260 field**, **54 field terkurasi** dengan pedagogi penuh.
Himpunan cacheable-by-default persis RFC 9111 (200, 203, 204, 206, 300,
301, 308, 404, 405, 410, 414, 501) — 302/307 sengaja BUKAN anggota.

**Hasil cek ulang kode 104 (U1 — TERTUTUP):** registrasi 104 **masih
sementara dan baru DIPERPANJANG** — deskripsi registry per snapshot
2026-12-08 berbunyi persis "Upload Resumption Supported (TEMPORARY -
registered 2024-11-13, extension registered 2026-12-08, expires
2027-11-13)", referensi `draft-ietf-httpbis-resumable-upload-05`.
Dataset menyajikannya sebagai kind `temporary` dengan catatan registry
verbatim — tidak pernah sebagai kode stabil.

**Keputusan kurasi U2 (bagian dari adendum ini):** himpunan 54 field
terkurasi adalah daftar eksplisit di
`scripts/data/http-reference-curation.mjs`; field di luar himpunan
tampil dengan status + referensi registry saja dan panel "belum
dijelaskan penuh" yang jujur. Fakta registry yang dikunci tes:
`X-Forwarded-For`, `DNT`, `Save-Data`, `Report-To` TIDAK tercatat di
registry (ketiadaannya bukan ketidakvalidan — dicatat di UI);
`Forwarded` (RFC 7239) adalah penerus terstandarnya.

**Gerbang:** skrip freeze gagal (exit 1) bila kurasi/snapshot tidak
sinkron, label 418/306 berubah, 104 tidak lagi `temporary`, atau
himpunan cacheable menyimpang; `tests/http-reference-dataset.test.mjs`
memeriksa silang dataset terhadap snapshot secara independen (nama,
status, referensi, hash provenans, ketiadaan kode vendor 520 dst.).

**Keputusan prosedural:** skrip freeze dijalankan manual saat
pembekuan — TIDAK dirangkai ke `npm run build` (pola ASVS Kategori 12:
dataset ter-commit + tes adalah gerbangnya; build tidak boleh fetch).

## Adendum NET-6 — Bake-off YAML (U5), pembekuan subset gitignore (U6/U7), keputusan cap U13

**Bake-off YAML (delta 08-08) — VERDICT: `yaml` 2.9.1 (ISC) MENANG; `js-yaml` dicabut dari dependency tree.**
Corpus 9 fixture di `tests/fixtures/yaml-bakeoff/` (anchors/aliases,
merge keys, skalar ambigu, tags, multi-dokumen, kunci duplikat, nesting
dalam, YAML tidak sah, compose realistis) dijalankan terhadap kedua
parser oleh `scripts/bakeoff-yaml.mjs`; hasil tercatat di
`tests/fixtures/yaml-bakeoff/results.json` dan ditegakkan oleh
`tests/yaml-bakeoff.test.mjs`. Skor kriteria fidelitas Compose:
**yaml 33/33, js-yaml 27/33** — bukan seri, jadi aturan pengikat
"yang lolos menang tanpa memandang ukuran" berlaku; perbandingan
ukuran tidak menentukan hasil.

| Aspek | yaml 2.9.1 | js-yaml 5.5.1 |
|---|---|---|
| Merge keys `<<` | ✅ ter-resolve — HANYA dengan opsi `{ merge: true }` (konfigurasi yang dikirim #122) | ❌ `load` tidak pernah me-resolve merge key (`<<` tetap kunci literal) — 4 kriteria gagal |
| Tags (`!!str`, `!!int`, tag kustom) | ✅ core tags jalan; tag kustom error jujur berposisi | ❌ fixture tag error total, termasuk core tags di berkas yang sama |
| Skalar ambigu (yes/no/on/off, `8080:80`, tanggal, `1:30`) | string semua (identik) | string semua (identik) |
| Kunci duplikat / multi-dokumen / nesting dalam | ✅ ditolak dengan posisi / API per-dokumen | ✅ setara |
| Error tidak sah | ✅ baris+kolom | ✅ setara |

Chunk parser terukur dari dist (halaman #122 saja, lazy):
121.608 B mentah / 33.916 B Brotli untuk seluruh chunk tool
(termasuk parser `yaml`). `js-yaml` terverifikasi 0 kemunculan di
package.json + package-lock.json.

**Pembekuan subset gitignore (§7.5, U6/U7).** Repo github/gitignore
di-pin pada commit `34e7fdd2349595fbbdfa2fb4958a1bd2fb0d9303`
(2026-12-04). Pohon template DIHITUNG dari sumber ter-pin: **316
template** (164 root + 76 Global + 76 community) — angka "312" dari
riset tidak pernah dipakai. Subset terkurasi: **50 template, 40.868 B
konten** (Bahasa & Runtime 21, Framework & Platform 17, Editor & IDE
9, Sistem Operasi 3). Upstream tidak punya `PHP.gitignore` /
`Django.gitignore` (diverifikasi dari pohon) — keduanya tidak masuk
subset; Django tercakup template Python. Sumber vendored di
`scripts/data/gitignore-source/` (template + `tree.txt` 316 path +
LICENSE), kurasi di `scripts/data/gitignore-subset.mjs`, generator
`scripts/freeze-gitignore.mjs` (gerbang: header LICENSE CC0, konsistensi
pohon, sha256 per template), keluaran `src/data/gitignore-templates.json`
(atribusi **CC0-1.0**, commit, frozenAt 2026-12-09, sha256 per
template). `tests/gitignore.test.mjs` menegakkan manifest↔vendored.

**Keputusan U13 (cap input sitemap di UI):** studio sitemap #124
membatasi tempel pada **100.000 baris** per proses; baris selebihnya
dilaporkan sebagai issue, tidak dibuang diam-diam. Dasar: parse/
serialisasi adalah kerja string yang murah, yang dihindari adalah
rendering DOM per-URL; 100.000 baris tetap aman di memori peramban
umum sementara batas protokolnya sendiri 50.000 URL per berkas.

## Adendum NET-7 — Integrasi akhir: ukuran chunk final, status U1–U14, hasil gerbang kategori

**Ukuran chunk lazy final (diukur dari `dist` build NET-7,
EXIT:0):**

| Chunk | Mentah | Brotli | Rujukan |
|---|---:|---:|---|
| Tool #119 `user-agent-parser` (termasuk Bowser 2.15.1) | 48.413 B | 11.183 B | hanya `dist/tools/user-agent-parser/` |
| Tool #122 `docker-compose-to-run` (termasuk parser `yaml` 2.9.1) | 121.909 B | 33.973 B | hanya `dist/tools/docker-compose-to-run/` |

Beranda & halaman kategori: **0 referensi `.wasm`/`wasm_exec.js`
dan 0 rujukan ke kedua chunk di atas** (keduanya lazy per halaman
tool-nya). Angka #122 bergeser kecil dari catatan NET-6
(121.608/33.916) karena penataan ulang chunk bersama pada build
penuh — angka tabel ini yang final.

**Status akhir register UNVERIFIED U1–U14 (tidak ada yang
terpromosi menjadi fakta di UI/deskripsi/commit):**

- **Tertutup dengan bukti:** U1 (pembekuan NET-4 — 104 tetap
  sementara, diperpanjang s.d. 2027-11-13, disajikan sebagai
  `temporary`); U2 (kurasi eksplisit 54 field di NET-4 — klaim
  "semua header" tidak pernah dibuat); U5 (bake-off NET-6 —
  `yaml` 33/33 vs `js-yaml` 27/33); U6 (tree github/gitignore
  dihitung pada commit ter-pin: 316 template); U7 (subset final
  terukur: 50 template, 40.868 B); U10 (kebijakan ketat delta
  08-13 + keputusan embedded IPv4 adendum NET-1); U11 (splitter/
  VLSM ditunda — delta 08-11; tidak dibangun, tidak dijanjikan);
  U13 (cap tercatat adendum NET-6: 100.000 baris per proses).
- **Terbawa sebagai label jujur / batas tercatat (tetap
  terbuka):** U3 (perilaku field Compose dipin, bukan nomor
  versi Compose Specification/CLI); U4 (kelas mapping dibuktikan
  per field lewat fixture NET-6; bentuk long-syntax di luar
  fixture tidak diklaim); U8 (Temporal hanya feature-detect —
  tidak ada janji versi browser di UI #116); U9 (daftar zona dari
  runtime pengguna; angka 418 runtime riset tidak pernah
  tampil); U12 (v1 hanya mengklaim hasil Bowser + token bukti;
  overlay bot bukan v1); U14 (efisiensi #121 hanya slider asumsi
  pengguna yang terlihat — tanpa preset empiris).

**Hasil gerbang kategori (build final NET-7):** 153 tool /
sitemap 164 loc / 165 halaman; regresi Node penuh **776/776
hijau**; pencarian — 14 kueri representatif (subnet, cidr,
chmod, user agent, docker compose, gitignore, robots, timestamp,
zona waktu, bandwidth, mac address, http status, rentang ip,
sitemap) menempatkan tool yang diharapkan di **posisi 0** lewat
search.wasm sungguhan; audit gradien programatik diulang —
**173 entri pasangan, 163 unik, 8 grup duplikat seluruhnya
pasangan lama** (identik daftar delta 08-22), **13 pasangan baru
kategori ini unik terhadap seluruh peta**; smoke CDP final
**14/14** (12 tool × satu interaksi bernama jalur UI asli +
beranda + halaman kategori) dengan **0 console error, 0
exception, 0 pelanggaran CSP, 0 request eksternal**; sensus
responsive penuh **495 pemeriksaan (165 halaman × 360/390/768)
= 0 meluber**; halaman kategori tepat 12 kartu; glyph 12/12
slug tersedia.

**Pemeriksaan ulang kontrak sentuh @390px (sampel per
keluarga):** kontrol utama semua keluarga ≥44px — stepper/ruler
#113 44px, handle #114 44px, stepper + segmented unit #115
44/48px, stepper jendela #116 44px, sel grid #117 58×61px,
stepper #118 44px, tombol parse #119 48px, tombol generate #120
52px + ubin 68px + bit 44px, chip laju #121 44px, segmented mode
#122 48px, kartu template #123 ≥65px + unduh 58px, tombol
simulator #124 48px. **Dua catatan jujur (di luar jalur
utama):** chip contoh UA #119 dan chip pemilih service #122
bertinggi 32px — keduanya pemilih sekunder (jalur utama
masing-masing adalah area tempel + tombol parse 48px, dan
editor + segmented mode 48px); tidak diubah di sprint integrasi
karena pola chip adalah komponen bersama lintas kategori —
keputusan pemilik bila ingin dinaikkan global.

**Pembersihan aman NET-7 (tertutup tes 776/776 + build
hijau):** dua konstanta mati dibuang dari devops-pipeline
(`COMPOSE_PARSER_NAME`, `UA_PARSER_NAME` — nama parser
ditampilkan halaman sebagai teks statis, konstanta tidak pernah
diimpor); sembilan helper internal-only diturunkan dari ekspor
publik modulnya (`EPOCH_UNITS`, `FALLBACK_ZONES`, `dayNumber`,
`CLASS_KEYS`, `SYMBOLIC_SUBSET_DESCRIPTION`,
`SITEMAP_MAX_URL_CHARS`, `formatIpv6Groups`, `isPatternLine`,
`isNegationLine` — tanpa pemakai di luar berkas definisinya,
terverifikasi grep menyeluruh). Duplikasi lintas pipeline yang
ditemukan bersifat semu (formatter grup IPv6 di mac-address.ts
melayani tampilan EUI-64 #120, bukan formatter kanonis net-calc)
— tidak digabung, dicatat di sini.

**Catatan proses:** build final pertama NET-7 terputus restart
runtime di tengah fase Wasm (dist tidak utuh, log hilang bersama
/tmp); keadaan diverifikasi (tidak ada baris EXIT, dist absen),
lalu **satu build bersih diulang** dari tree final hingga
EXIT:0 — semua angka di adendum ini berasal dari build ulang
tersebut, bukan dari lari parsial.
