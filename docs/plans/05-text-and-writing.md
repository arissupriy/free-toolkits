# Rencana Kategori 5 — Manipulasi Teks & Penulisan (Tool #71–#85)

Sumber konsep: `docs/concepts/kategori-5/spec.md` (spesifikasi produksi
Kategori 5, **ditulis oleh Muse** 2026-12-07 — bukan hasil filing
unggahan pemilik; commit `1363919`). Dokumen itu adalah Single Source
of Truth untuk versi pustaka, 20 jebakan anti-halusinasi, arsitektur
satu modul TinyGo + mayoritas JS, kontrak worker, dan resolusi
overlap. File ini hanya mencatat DELTA adaptasi ke sistem
free-toolkits — dan keputusan adopsi atas §7 konsep (yang diminta
pemilik dengan perintah "kerjakan", 2026-12-07, mengikuti preseden
Kategori 4).

## Status verifikasi (2026-12-07 — dilakukan penulis konsep)

Seperti Kategori 4, konsep Kategori 5 **sudah lahir terverifikasi**:
setiap klaim versi, API, dan kompatibilitas dibuktikan penulis konsep
terhadap sumber primer (`go list`, `npm view`, `go doc`, halaman
resmi unicode.org / tinygo.org / web-platform-dx, unduhan UCD dan
tarball npm, serta probe build TinyGo p01–p03 dan probe JS j01 yang
**dieksekusi** di Node) — metodenya tercatat di konsep §6.
Perencanaan ini TIDAK mengulang verifikasi itu; tugasnya adalah
mencatat hasilnya sebagai pin dan meneruskan item yang masih
UNVERIFIED ke sprint yang tepat. Toolchain terpasang: **Go 1.27.4**
(`go version go1.27.4 linux/amd64`), **TinyGo 0.45.0**
(`tinygo version 0.45.0`, LLVM 22.1.4, memakai Go 1.27.4).

### Versi terpin (dari konsep §1.C — HANYA versi ini yang boleh dipakai)

| Pustaka | Versi terpin | Peran |
| :--- | :--- | :--- |
| Go (toolchain) | **1.27.4**; tabel `unicode` = **Unicode 17.0.0** | Stdlib `regexp`, `net/netip`, `strconv`, `strings`, `sort` |
| TinyGo | **0.45.0**; `unicode.Version` pada artefak Wasm = **17.0.0** (probe p01, dieksekusi) | Kompilasi `text-lite.wasm` |
| Unicode (standar) | **18.0.0** (rilis 16 Sep 2026) | Acuan dataset #81 + label versi yang jujur |
| `Intl.Segmenter` / `Intl.Collator` | API platform — Baseline Widely Available sejak **16 Okt 2026** (Chrome 87, Safari 14.1, Firefox 125) | Segmentasi #71/#82; collation & natural sort #73 mode JS |
| `@faker-js/faker` | **10.6.0**; locale `id_ID` tersedia; `faker.seed()` ada | Data palsu terstruktur (#75) — chunk data `id_ID` 65.224 B mentah / **23,0 KB Brotli q11** (diukur dari tarball) |
| `slugify` | **1.6.9** (1 Apr 2026; paket 16.225 B) | Mode transliterasi #76 (charmap + `locale`, mis. `de`: ß→ss, ä→ae) |
| `transliteration` | **2.7.0** (paket 2.569.484 B — berat, WAJIB lazy) | Mode transliterasi skrip luas #76 (Kirilik/Arab/CJK) |
| `string-width` | **9.0.0** (dependensi `get-east-asian-width` ^1.7.0, `strip-ansi` ^7.2.0) | Padding lebar tampilan tabel #84 |
| Dataset UCD | **18.0.0**, diunduh & diukur 7 Des 2026 | #81: UnicodeData 2.243.593 B → **207,0 KB Brotli q11**; TSV nama ringkas **167,6 KB Brotli**; Blocks **3,7 KB**; Scripts **37,1 KB**; DerivedCoreProperties **77,6 KB** |

**Terverifikasi tapi TIDAK dipakai di v1** (jangan diimpor tanpa
alasan): `github.com/brianvoe/gofakeit/v7` **v7.18.11** (terkompilasi
& berjalan di TinyGo — probe p03 — tetapi Wasm-nya **831,7 KB Brotli**,
menembus hard gate sendirian; ditolak oleh ukuran, delta 05-08);
`graphemer` 1.4.0 (repo GitHub **diarsipkan**; tidak dibutuhkan karena
`Intl.Segmenter` Widely Available); `github.com/mattn/go-runewidth`
v0.0.31 (#84 diputuskan JS); `codemirror` 6.0.2 / `@codemirror/view`
6.44.2 (tidak diadopsi di v1, delta 05-10);
`golang.org/x/text/collate` (kompatibilitas TinyGo **tidak diprobe**
dan tidak dibutuhkan — collation tetap di JS).

### Ukuran probe TinyGo (konsep §3.A — bukti keputusan satu modul)

Probe TinyGo 0.45.0 (`-target=wasm -no-debug -opt=z`, Brotli q11),
7 Des 2026: **p01** (perilaku: `unicode` + `regexp` + `net/netip` +
`sort` + `strings`, dieksekusi di Node) = 361.043 B mentah /
101,1 KB Brotli; **p02** (kerangka `text-lite`: dispatcher +
dedupe/sort + RE2 replace + extract + escape `strconv.Quote` +
pemindai zero-width, handler dieksekusi) = **351.262 B mentah /
98,6 KB Brotli** — jauh di bawah target 450 KB; **p03** (gofakeit
penuh) = 4.238.227 B mentah / 831,7 KB Brotli — **DITOLAK**.
Metodologi jujur: p02 adalah kerangka representatif yang berfungsi,
**bukan modul produksi penuh** — ukuran modul produksi BELUM
terukur (konsep §6.B) dan wajib diukur ulang sebagai probe pertama
TXT-1 (delta 05-06).

### TIDAK TERVERIFIKASI (dari konsep §6.B — jangan dikutip sebagai fakta)

- **Kecepatan baca dewasa Bahasa Indonesia (wpm)** — tidak
  ditemukan studi representatif/meta-analisis; yang ada hanya studi
  anak SD. #71 memakai default Brysbaert berlabel jujur
  (delta 05-07).
- **Daftar kata-pengecualian persis AP / Chicago** untuk title
  case — stylebook berbayar, tidak dibuka. Mode Editorial #72
  memakai daftar milik tool dan dilabeli demikian (Jebakan 5).
- **Jumlah persis tanda baca/prosign dalam tabel ITU-R
  M.1677-1** — tidak dihitung dari PDF ITU baris per baris. UI #77
  menampilkan tabel yang dipakai tool apa adanya, tanpa klaim
  hitungan.
- **Kompatibilitas TinyGo `golang.org/x/text/collate`** — tidak
  diprobe dan tidak dibutuhkan (collation diputuskan JS).
- **Ukuran total graf chunk `@faker-js/faker` pada build nyata**
  (inti + fallback `en` + data `id_ID`) — baru terukur chunk data
  `id_ID` saja (23,0 KB Brotli). Wajib diukur dari `dist` di TXT-4
  dan dicatat (delta 05-08).
- **Rentang nomor telepon fiktif resmi Indonesia (+62)** — tidak
  ditemukan sumber regulator/operator. Preset Aman #75 TIDAK
  mencakup telepon Indonesia; jangan mengarang awalan "aman".
- **Ukuran modul `text-lite` produksi penuh** — lihat di atas;
  diselesaikan probe TXT-1.
- **Perilaku runtime handler `text-lite` di luar fungsi yang
  diprobe** — paket `regexp`/`sort`/`strings`/`strconv`/`netip`
  importable di TinyGo tetapi TIDAK lulus tes penuh (Jebakan 13);
  setiap fungsi yang dipakai wajib tes perilaku dari Node per
  handler (delta 05-14).

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Konsep sudah memakai nama
   free-toolkits (ditulis oleh Muse untuk repo ini) — tidak ada
   masalah nama "LokalKit" seperti Kategori 3/12. UI Bahasa
   Indonesia. File konsep dicatat di commit `1363919` (bukan
   salinan verbatim unggahan — tidak ada sha256 filing seperti
   Kategori 12).
2. **Tanpa React.** Tidak ada komponen `.tsx` di konsep; semua UI
   diimplementasikan sebagai komponen `.astro` + TypeScript
   vanilla, mengikuti pola Kategori 3 (`CodePane`,
   `DiagnosticsPanel`) dan Kategori 4 (komponen di
   `src/components/crypto/`). Delta yang sama dengan Kategori 2
   (delta 2), Kategori 3 (delta 2), Kategori 12 (delta 2),
   Kategori 4 (delta 04-02).
3. **Kategori baru "Manipulasi Teks & Penulisan".** Slug dihitung
   `categorySlug()` di `src/lib/categories.ts` dari nama tampil
   tersebut → **`manipulasi-teks-penulisan`** (sesuai konsep
   §1.A). Gradien kategori baru ditambahkan ke
   `CATEGORY_GRADIENTS` untuk nama registri tersebut: adopsi
   pasangan konsep sky→cyan **`#0ea5e9 → #0891b2`** (sudah ada di
   tabel konsep untuk nama lama "Teks & Penulisan"; nama registri
   berbeda sehingga kunci baru wajib ditambah) — terverifikasi
   tidak sama dengan pasangan `TOOL_GRADIENTS` mana pun yang
   sudah ada. Entri `CATEGORY_INTROS` baru (2 paragraf, Bahasa
   Indonesia). **15 pasang `TOOL_GRADIENTS` baru, semuanya harus
   berbeda satu sama lain dan dari semua pasangan lama** — audit
   programatik di tiap sprint seperti Kategori 1/3/4/12.
   Duplikat lama yang sudah diketahui (base64-to-image ↔
   merge-pdf; gradien kategori Matematika ↔ exif-viewer; gradien
   kategori Kriptografi & Hash & Crypto ↔ sha256-hash) **di luar
   scope kategori ini — jangan disentuh, jangan ditambah**.
4. **Roadmap tetap 171 tools / 12 kategori.** Kategori 5 mengisi
   #71–#85 yang selama ini berstatus "plan" di master plan; tidak
   ada kategori baru dihitung. Baris #71–#85 di
   `docs/plans/MASTER-171-TOOLS.md` diperbarui: kolom engine
   untuk 6 tool (delta 05-05) + catatan konsep di header seksi.
   Status semua tool tetap "plan" pada tahap perencanaan ini.
5. **Perubahan kolom engine master plan: 4 tool TinyGo → JS dan
   2 tool TinyGo → Hybrid (keputusan §7.1 konsep, DIADOPSI).**
   Master plan menebak TinyGo untuk #73, #74, #75, #77, #80,
   #81, #83, #85. Bukti penulis konsep membantah empat tebakan
   penuh: **#75** (probe p03: gofakeit 831,7 KB Brotli menembus
   hard gate sendirian; chunk Faker `id_ID` hanya 23,0 KB
   Brotli), **#77** (audio WebAudio hanya ada di JS; konversi
   byte trivial), **#80** (dataset kurasi + laporan/DOM;
   pemindaian O(n) himpunan kecil), **#81** (Go stdlib tidak
   punya nama karakter dan tidak punya blok — dataset UCD wajib
   dikirim apa pun engine-nya). Dua tebakan menjadi **hybrid**:
   **#73** (mode code point di `text-lite`; mode collation &
   natural hanya ada di JS via `Intl.Collator` — Go stdlib tanpa
   collator), **#74** (mode RE2 di `text-lite`; mode JavaScript
   RegExp di Worker — dua semantik regex tidak dapat dilayani
   satu engine). Hanya **#83** dan **#85** yang TinyGo murni
   (`net/netip` terbukti di Wasm; semantik `strconv` asli untuk
   target Go). #71, #72, #76, #78, #79, #82, #84 tetap JS sesuai
   tebakan master plan — #72 kini **terkunci** oleh bukti
   pemetaan kasus (Go salah pada ß/İ/final-sigma, konsep
   §1.D.4). Yang diubah di master plan: #73, #74, #75, #77,
   #80, #81.
6. **Gerbang ukuran: target Brotli ≤450 KB, keras ≤550 KB untuk
   `text-lite` (sama seperti `sec-lite`/`crypto-lite`).**
   `brotliTargetKB: 450`, `brotliGateKB: 550` di
   `wasm/tools/text-lite/tool.json`, diassert di
   `scripts/build-wasm.mjs` seperti kategori sebelumnya.
   **Aturan *size probe first* (mengikat, pelajaran
   DEV-4/SEC-3/CRY-3):** kerangka modul produksi (dispatcher +
   satu handler per tool) dibangun dan diukur **dahulu** sebelum
   tool-tool modul itu dibangun; bila gate gagal, **STOP +
   eskalasi ke pemilik** — jangan pernah melonggarkan gate
   sendiri atau membuang fitur diam-diam. Berbeda dengan
   Kategori 4 (probe gabungan penulis konsep mendekati produksi),
   probe p02 konsep di kategori ini adalah **kerangka
   representatif** — ukuran produksi belum terukur, jadi probe
   TXT-1 adalah pengukuran nyata, bukan formalitas. Untuk aset
   JS lazy (graf Faker #75, `transliteration` #76, dataset UCD
   #81, `string-width` #84): ukuran chunk **wajib diukur dari
   `dist`** dan dicatat di sprint yang bersangkutan.
7. **Default kecepatan baca #71 (keputusan §7.2 konsep,
   DIADOPSI).** Default **238 wpm berlabel "dewasa, Bahasa
   Inggris, non-fiksi — Brysbaert 2019"**; preset fiksi 260 wpm;
   waktu bicara default **183 wpm berlabel sama** (oral,
   Brysbaert 2019); slider pengguna 100–400 wpm. **Dilarang**
   menulis "rata-rata orang Indonesia" di mana pun di UI —
   angka dewasa Indonesia tidak terverifikasi (lihat daftar
   UNVERIFIED di atas). Angka tanpa label sumber tidak boleh
   dipakai; alternatif default konvensi produk (mis. 200 wpm)
   ditolak karena label sains yang jujur lebih dapat
   dipertahankan daripada konvensi tanpa dasar.
8. **Faker #75: locale v1 = `id_ID` + `en` saja (keputusan §7.3
   konsep, DIADOPSI).** Impor per-locale
   (`@faker-js/faker/locale/id_ID`) secara lazy hanya di halaman
   #75; `faker.seed(n)` untuk reproduksibilitas. **Preset Aman
   default ON:** email dipaksa ke domain RFC 2606
   (`example.com`/`.net`/`.org`), IP ke rentang dokumentasi
   RFC 5737 (`192.0.2.0/24`, `198.51.100.0/24`,
   `203.0.113.0/24`) — karena data Faker bisa kebetulan nyata
   (Jebakan 14). Preset Aman **tidak** mengklaim telepon +62
   aman (rentang fiktif resmi tidak terverifikasi). Locale
   tambahan ditunda sampai ada permintaan. `gofakeit` **dilarang**
   diimpor (831,7 KB Brotli — Jebakan 14).
9. **Dataset UCD #81: dipin ke Unicode 18.0.0 (keputusan §7.4
   konsep, DIADOPSI) + lapisan DerivedCoreProperties MASUK v1.**
   Dataset di-vendor saat build ke `src/data/ucd/` (TSV nama
   ringkas 167,6 KB Brotli + Blocks 3,7 KB + Scripts 37,1 KB ≈
   **208 KB Brotli** inti) dengan **asersi hash + jumlah entri
   saat build** (pola asersi dataset ASVS #168 dan wordlist
   BIP39 #66); bila asersi gagal, build gagal. **Lapisan
   DerivedCoreProperties (Default_Ignorable, 77,6 KB Brotli)
   dimasukkan di v1 sebagai lapisan lazy kedua yang terpisah**
   (dimuat setelah dataset inti, tidak memblokir render pertama)
   — alasan: konsep §2 #81 mencantumkan status
   default-ignorable dalam daftar representasi per karakter,
   dan status itu juga menopang kejujuran label temuan #80;
   biayanya terikat dan lazy (total dataset ≈286 KB Brotli
   worst case, hanya di halaman #81, ter-cache Service Worker).
   Label "Data: Unicode 18.0.0" selalu terlihat di UI #81.
   **#81 mengambil data dari dataset terpin ini — BUKAN dari
   tabel Go (17.0.0) dan BUKAN dari ICU browser.** Pembaruan
   versi dataset adalah pekerjaan eksplisit mengikuti rilis
   Unicode tahunan, bukan otomatis.
10. **Editor: `textarea` + `CodePane.astro` yang sudah ada untuk
    semua tool kategori ini (keputusan §7.5 konsep, DIADOPSI);
    CodeMirror 6 TIDAK diadopsi di v1.** Alasan: (a) disiplin
    bundle — versi CM6 terverifikasi (`codemirror` 6.0.2,
    `@codemirror/view` 6.44.2) tetapi biaya ukurannya tidak
    terbayar untuk tool baris/teks yang pola interaksinya sudah
    terlayani preseden repo; (b) konsistensi — semua tool teks
    Kategori 3 memakai pola `CodePane` yang sama, dan komponen
    bersama kategori ini (`src/components/text/`) dibangun di
    atasnya. Evaluasi ulang CM6 hanya bila ada kebutuhan konkret
    yang tidak terlayani textarea (mis. penyorotan sintaks per
    baris), sebagai keputusan pemilik terpisah — bukan diam-diam
    di tengah sprint.
11. **Resolusi overlap §4 konsep (DIADOPSI), termasuk
    pemotongan wilayah #85 (keputusan §7.6 konsep).** Prinsip:
    tool yang sudah live tidak diduplikasi; tool Kategori 5
    melakukan hal yang berbeda dan saling menautkan.
    (a) **#74 produksi vs #47 eksplorasi:** #74 menerapkan pola
    + pengganti ke seluruh dokumen (hingga 25 MB) dan
    menghasilkan teks utuh; #47 menjelaskan pola (penyorotan,
    tabel grup, cheatsheet). #74 **dilarang** menambahkan
    penjelasan grup/cheatsheet; #47 tidak diubah selain tautan
    balik. **Tautan silang wajib dua arah:** #74 → "Debug pola
    ini di #47", #47 → "Terapkan ke dokumen besar di #74"
    (tautan di halaman #47 ditambahkan pada TXT-2).
    (b) **#80 beropini vs #81 netral: jangan digabung.** #80
    menilai & membersihkan (tiga tingkat tindakan); #81 hanya
    fakta properti. Tautan silang dua arah di TXT-4.
    (c) **#84 vs #53/#35:** pratinjau #84 dibatasi render satu
    tabel; #84 dilarang menambahkan editor/pratinjau dokumen
    penuh; tautan ke #53 (menulis dokumen) dan #35 (mencetak).
    (d) **#85 dipotong tegas:** target HTML diserahkan ke **#52**
    (`html-entities`) dan target URL ke **#51** (`url-encoder`)
    — #85 tidak menawarkan keduanya, hanya menautkan dua arah;
    target JSON #85 hanya meng-escape **string mentah menjadi
    literal string JSON** (bukan format/validasi dokumen — itu
    #36). Wilayah #85: SQL per dialek, Go, JavaScript, XML, dan
    literal-string JSON.
    (e) **#83 ekstrak vs #158 samarkan:** #83 dilarang
    menambahkan mode redaksi; tautan #83 → #158 ("Samarkan
    temuan ini di log dengan #158").
12. **Handler RE2 #74 tinggal di modul baru `text-lite`, BUKAN
    menambah `dev-lite` (keputusan §7.7 konsep, DIADOPSI).**
    Handler `regex-re2` milik #47 di `dev-lite` **tidak diubah**.
    Duplikasi logika RE2 di dua modul Wasm diterima — preseden
    delta 04-08 (duplikasi `crypto/x509` antara `sec-core` dan
    `crypto-heavy`): berbagi modul lintas kategori akan mengikat
    rilis kedua kategori.
13. **Slug final 15 tool (DIADOPSI dari usulan konsep §2).**
    Slug yang diusulkan konsep sudah diverifikasi **semuanya
    bebas** di registry (2026-12-07, tidak ada tabrakan dengan
    99 entri `src/content/tools/*.json` yang ada): `word-counter`,
    `case-converter`, `remove-duplicate-lines`,
    `find-and-replace`, `lorem-ipsum-generator`, `slug-generator`,
    `text-to-binary-hex-morse`, `whitespace-cleaner`,
    `prefix-suffix-adder`, `invisible-character-detector`,
    `unicode-inspector`, `text-reverser`,
    `extract-emails-urls-ips`, `markdown-table-generator`,
    `string-escape-unescape`. Dipakai apa adanya sebagai slug
    final.
14. **Kontrak & komponen bersama mengikuti konsep §3.B apa
    adanya:** `src/lib/text-pipeline/` (`types.ts`:
    `TextRequest` / `TextResult` + kode error yang dipin, mis.
    `PATTERN_UNSUPPORTED_IN_RE2`, `INVALID_REGEX`; `client.ts`;
    `workspace.ts` untuk utilitas bersama termasuk normalisasi
    line-ending/BOM); satu dedicated Web Worker FIFO
    `src/workers/text-lite-worker.ts` (glue `wasm_exec_tinygo.js`
    — **jangan campur dengan `wasm_exec_go.js`; tidak ada modul
    Go standar di kategori ini**) dengan antrean FIFO +
    *stale-job discard* + *debounce* adaptif + batas keras input
    25 MB; mode JS #74 memakai pola `regex-worker.ts` yang sudah
    ada (Worker terpisah dengan timeout + tombol batal — pola
    dipakai ulang, worker #47 tidak diubah); counting #71 untuk
    dokumen besar berjalan per chunk di JS Worker, tidak pernah
    di main thread per keystroke; komponen bersama di
    `src/components/text/` (editor berbasis `CodePane`, panel
    statistik, penampil diff temuan — .astro + TS, delta 2).
    **Dilarang `encoding/json` dan `fmt` di tool TinyGo**
    (aturan repo) — parsing JSON manual seperti modul lain.
    **Aturan TinyGo mengikat (Jebakan 13):** `regexp`, `sort`,
    `strings`, `slices`, `strconv`, `net/netip` importable
    tetapi TIDAK lulus tes penuh di TinyGo — setiap fungsi yang
    dipakai handler `text-lite` wajib dibuktikan dengan tes
    perilaku dari Node terhadap vektor nyata, bukan diasumsikan
    benar karena terkompilasi.
15. **CSP digabung, bukan diganti.** Tidak ada origin eksternal
    baru: semua pemrosesan lokal; `@faker-js/faker`, `slugify`,
    `transliteration`, `string-width` di-bundle dari npm sebagai
    chunk ESM lazy (dynamic import Vite, same-origin) — bukan
    CDN; dataset UCD #81 adalah aset same-origin. **Tidak ada
    pengecualian per-halaman seperti #171** — kategori ini tidak
    melakukan fetch ke target pengguna sama sekali. `text-lite`
    hanya dimuat saat pengguna membuka #73/#74/#83/#85; beranda
    & katalog tetap 0-Wasm dan 0 chunk kategori ini. Seluruh 15
    tool tunduk pada smoke 0 permintaan keluar.
16. **Postur teks besar & privasi teks (konsep §1.B + §2
    pembuka).** Semua pemrosesan berat berjalan di Worker (Wasm
    atau JS), tidak di main thread. Debounce adaptif mengikuti
    pola dev-lite (80 ms / <100 KB, 250 ms / 100 KB–2 MB, tombol
    manual >2 MB); batas keras input **25 MB**. Normalisasi
    line-ending (CRLF→LF) adalah langkah eksplisit pertama yang
    **ditampilkan** di UI (dengan opsi mempertahankan CRLF pada
    output), disertai deteksi BOM dan penanganan baris terakhir
    yang benar (Jebakan 19). Ambang peringatan ukuran lunak di
    UI disetel dari **pengukuran** fixture (100k baris untuk
    #73/#74/#83; dokumen ±1 MB untuk #71) — waktu proses dicatat
    di sprint, bukan diasumsikan. **Teks pengguna TIDAK PERNAH
    disimpan dan TIDAK PERNAH di-log** (tidak ada localStorage /
    IndexedDB / cookie / console.log yang membawa isi teks;
    preferensi UI non-teks mengikuti pola kategori lain). Tidak
    ada pembersihan diam-diam saat pengguna menempel teks (#78):
    semua perubahan hanya terjadi saat operasi dipilih, dengan
    ringkasan perubahan selalu ditampilkan.
17. **Kejujuran versi Unicode (konsep §1.D.1 + Jebakan 16).**
    Standar terbaru adalah 18.0.0, tetapi tabel Go 1.27.4 dan
    artefak TinyGo 0.45.0 sama-sama **17.0.0**, dan `Intl.*`
    mengikuti ICU **browser pengguna** (berbeda antar perangkat).
    Konsekuensi mengikat: **hanya #81 yang boleh mengklaim
    "Unicode 18.0.0"** (dataset terpinnya, delta 05-09); hasil
    #71 (segmentasi) dan #73 (collation/natural) dilabeli metode
    + locale-nya dan diakui dapat berbeda antar browser; mode
    code point #73 tidak pernah dilabeli "natural". Selisih
    versi tabel Wasm-vs-browser dicatat di UI tool Wasm bila
    relevan (karakter yang ditambahkan di Unicode 18 tidak
    dikenal tabel 17).
18. **Toolchain & gotcha build carry-over dari Kategori 3/4/12.**
    Toolchain terpasang cocok dengan konsep (Go 1.27.4, TinyGo
    0.45.0 — tidak ada selisih versi). Modul TinyGo dibangun
    dengan `-target=wasm -no-debug -opt=z` (tanpa `wasm-opt` —
    resep `wasm-opt -Os` hanya untuk modul Go standar, yang tidak
    ada di kategori ini). **JANGAN PERNAH `--all-features`**
    (merusak wasm Go — tidak relevan di sini, dicatat untuk
    kelengkapan). `GOTMPDIR="$HOME/.cache/go-tmp"` wajib sebelum
    perintah Go apa pun yang menyentuh modul besar (`/tmp` VM
    hanya 512 MB tmpfs). Gerbang diassert di
    `scripts/build-wasm.mjs`: `brotliTargetKB`/`brotliGateKB`
    di `wasm/tools/text-lite/tool.json` (`"domain": true` agar
    masuk `wasm-manifest.json` ber-hash).
19. **Disiplin verifikasi versi & API.** Versi diverifikasi ulang
    di awal tiap sprint (`go list -m -versions` / `npm view`)
    sebelum masuk `wasm/go.mod` / `package.json`. Tanda tangan
    API dibaca dari source/paket yang terunduh sebelum dipakai —
    yang **sudah** diverifikasi penulis konsep dari sumber:
    impor per-locale + `faker.seed()` (@faker-js/faker 10.6.0,
    dari `.d.ts` terbitan), charmap + opsi `slugify` 1.6.9 (dari
    sumber terbitan); item terbuka: **API `transliteration`
    2.7.0 dibaca dari paket terunduh di TXT-4 sebelum dipakai**.
    Item TIDAK TERVERIFIKASI di atas tidak boleh dikutip sebagai
    fakta di kode, UI, maupun commit message.
20. **Deploy tetap per milestone (persetujuan Aris), bukan per
    sprint.** Tidak ada push/deploy di tahap perencanaan ini.

## Dua puluh jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §5) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | Membalik per code unit/code point MERUSAK teks (surrogate pecah, ZWJ terbongkar, combining berpindah) — hanya grapheme cluster yang benar | TXT-3: tes #82 keluarga ZWJ + bendera RI + é terkomposisi utuh setelah dibalik; grep `split('').reverse()` di kode #82 = 0 |
| 2 | NFC ≠ NFD — dedupe & counting gagal diam-diam | TXT-1/2/3: tes é NFC vs NFD di #83/#73/#71; normalisasi NFC eksplisit berlabel; tool forensik #80/#81 TIDAK menormalisasi diam-diam (TXT-4) |
| 3 | `ß` di Go TIDAK menjadi `SS` — #72 dilarang memakai Go (terverifikasi empiris) | TXT-3: #72 murni JS; tidak ada handler case di `text-lite` (grep `ToUpper`/`ToLower` di `wasm/pkg/textlite/` hanya untuk kebutuhan internal non-case-conversion, ditinjau saat review) |
| 4 | `İ` kehilangan titik & final sigma salah di Go (terverifikasi empiris) | TXT-3: golden-test #72 di JS: `İ` → `i`+U+0307, `ΟΔΟΣ` → `οδος`, `toLocaleUpperCase('tr')` `i`→`İ` |
| 5 | Daftar kata-kecil AP/Chicago TIDAK terverifikasi — jangan mengklaimnya | TXT-3: UI #72 melabeli daftar mode Editorial sebagai "daftar tool ini"; grep klaim "AP Stylebook"/"Chicago" di UI = 0 |
| 6 | ZWJ/ZWNJ/variation selector FUNGSIONAL — jangan bersihkan membabi buta | TXT-4: tes dataset #80 tiga tingkat (emoji keluarga, می‌خواهم, ✈️ tidak tersentuh preset default); preset "hapus semua invisible" tidak ada / tidak pernah default |
| 7 | U+180E BUKAN whitespace sejak Unicode 6.3 (terverifikasi empiris) | TXT-3: tes #78 U+180E tidak diperlakukan sebagai spasi; daftar White_Space preset = tepat 25 code point PropList 18.0.0 |
| 8 | RE2 TIDAK mendukung lookahead/backreference/atomic grouping (terverifikasi empiris) | TXT-2: tes penolakan #74 mode RE2 → `PATTERN_UNSUPPORTED_IN_RE2` + pesan penjelasan engine; contoh lookahead di UI menunjukkan penolakan ramah |
| 9 | Sintaks substitusi `$` berbeda antar engine (`$&` literal di Go — terverifikasi empiris) | TXT-2: tes `$&` literal di RE2 vs diperluas di mode JS; cheatsheet substitusi UI berganti mengikuti engine aktif |
| 10 | Regex JS di main thread tanpa batas = ReDoS / tab membeku | TXT-2: mode JS #74 hanya di Worker + timeout + tombol batal; tes pola `(a+)+$` tidak membekukan tab |
| 11 | Slug non-Latin: WordPress TIDAK mentransliterasi; NFKD membuang ø/ß/đ | TXT-4: tes tiga mode #76 (judul Jerman ß, Tionghoa, Arab); mode NFKD tidak pernah disajikan sebagai "benar untuk semua bahasa" |
| 12 | Go stdlib TIDAK punya nama karakter dan TIDAK punya blok (terverifikasi) | TXT-4: #81 membaca dataset UCD terpin; tidak ada kode yang "mencari nama di stdlib Go" |
| 13 | Di TinyGo, "importable" ≠ "lulus tes" (terverifikasi dari tinygo.org) | TXT-1/2: setiap fungsi `regexp`/`sort`/`strings`/`strconv`/`netip` yang dipakai handler dibuktikan tes perilaku dari Node per handler |
| 14 | gofakeit menembus gate ukuran; data Faker bisa kebetulan nyata | TXT-4: `wasm/go.mod` tanpa gofakeit (grep = 0); tes Preset Aman #75 memaksa email RFC 2606 + IP RFC 5737 |
| 15 | `strconv.Quote` BUKAN escape JSON (sintaks Go ≠ RFC 8259) | TXT-1: tes vektor #85 target JSON ditulis tangan mengikuti RFC 8259 dan berbeda dari output `Quote` pada kasus pembeda |
| 16 | Jangan klaim "Unicode 18" untuk hasil Wasm/JS (tabel engine 17.0.0 / ICU browser) | TXT-1..4: hanya label dataset #81 yang menyebut 18.0.0; audit UI tiap sprint untuk klaim versi lain |
| 17 | Segmentasi kalimat TIDAK tahu singkatan ("Mr. Smith" = 3 segmen, terverifikasi empiris) | TXT-3: tes #71 kasus Mr. Smith tercatat sebagai *known limitation*; catatan metode selalu tampil di UI |
| 18 | Unescape berantai & SQL tanpa dialek adalah bug | TXT-1: tes #85 unescape tepat satu lapis per klik + peringatan sisa escape; pemilih dialek SQL wajib; peringatan parameterized query tidak bisa ditutup permanen |
| 19 | CRLF, BOM, dan baris kosong terakhir merusak tool baris | TXT-1: fixture CRLF + BOM + trailing newline di tes semua handler baris (`textlite` + utilitas `workspace.ts`); normalisasi terlihat di UI |
| 20 | Audio Morse wajib dari gestur pengguna (kebijakan autoplay) | TXT-3: `AudioContext` #77 dibuat/di-`resume()` di dalam handler klik; timing PARIS `1200/WPM` ms di tes Node |

## Urutan eksekusi (dari konsep §3 + §7)

- **Sprint TXT-1:** probe ukuran text-lite DULU (delta 05-06) —
  fondasi text-lite (TinyGo 0.45.0) — `textlite` package +
  `text-lite-worker.ts` + `text-pipeline` (types/client/workspace)
  + komponen bersama `src/components/text/` + gerbang ukuran
  Brotli — plus #83 Ekstraktor Email/URL/IP dan #85 String
  Escape/Unescape (dua tool TinyGo murni). Gerbang: `go test` +
  `tinygo test` + tes perilaku Node untuk handler sprint ini,
  build hijau, text-lite Brotli ≤450 KB target (keras 550 KB),
  smoke browser per alat, fixture 100k baris #83.
- **Sprint TXT-2:** tool hybrid — #73 Hapus Duplikat & Urutkan
  Baris (Wasm code point + JS collation/natural) dan #74 Find &
  Replace (Wasm RE2 + JS RegExp Worker + Literal) + tautan silang
  #74↔#47 (delta 05-11). Gerbang: tes dua semantik regex +
  collation, text-lite diukur ulang, smoke + tautan dua arah.
- **Sprint TXT-3:** JS API platform (tanpa dependensi npm baru) —
  #71 Penghitung Kata, #72 Konverter Case, #77 Biner/Hex/Oktal/
  ASCII/Morse, #78 Pembersih Whitespace, #79 Prefix/Suffix &
  Delimiter, #82 Pembalik Teks. Gerbang: tes Node per tool
  (segmentasi, golden case, whitespace, grapheme), build hijau,
  smoke 6/6.
- **Sprint TXT-4:** tool berbasis dataset/chunk lazy — #75 Lorem
  & Data Palsu (Faker), #76 Generator Slug (slugify +
  transliteration), #80 Detektor Invisible, #81 Unicode Inspector
  (dataset UCD terpin + lapisan DCP), #84 Tabel Markdown
  (string-width) — plus integrasi akhir (indeks search, halaman
  kategori 15 tool, sitemap **122 loc** = 114 tool + 7 kategori +
  beranda, build 123 halaman, regresi penuh, smoke final 15/15).
  Gerbang: ukuran chunk lazy diukur dari `dist`, dataset
  diasertasi saat build, kedua mode tautan silang #80↔#81
  terverifikasi, Network 0 request keluar.

## Hal terbuka sebelum Sprint TXT-1

1. **Tidak ada keputusan pemilik yang tertunda.** Semua keputusan
   §7 konsep sudah diadopsi sebagai delta di atas (05-05, 05-07,
   05-08, 05-09, 05-10, 05-11, 05-12) atas perintah pemilik
   "kerjakan" (2026-12-07) — dicatat di sini agar pemilik bisa
   menolak bila tidak setuju, bukan sebagai blocker.
2. **Perlu dikonfirmasi saat sprint berjalan (bukan blocker):**
   ukuran modul `text-lite` produksi penuh (probe TXT-1);
   tanda tangan API `transliteration` 2.7.0 dari paket terunduh
   (TXT-4); total graf chunk Faker pada build nyata (diukur dari
   `dist`, TXT-4); waktu proses fixture teks besar (100k baris /
   ±1 MB) untuk menyetel ambang peringatan ukuran lunak
   (TXT-1/TXT-2/TXT-3).
3. **Koreksi hitungan integrasi akhir:** sitemap akhir kategori
   ini adalah **122 loc**, bukan 121 — halaman kategori yang ada
   saat ini berjumlah 6 (gambar-grafik, dokumen-pdf,
   developer-kode-format-data, hash-crypto,
   kriptografi-keamanan-privasi, audit-keamanan-defensif-appsec)
   dan `manipulasi-teks-penulisan` adalah kategori **ketujuh**
   yang punya halaman: 114 tool + 7 kategori + beranda = 122 loc
   (build 123 halaman termasuk 404). Angka ini yang dipakai di
   plan-text.md dan todo-text.md.
4. **Tidak ada blocker teknis untuk TXT-1.** Semua yang
   dibutuhkan TXT-1 sudah terverifikasi di atas; probe text-lite
   (delta 05-06) adalah pengukuran kerangka produksi yang
   pertama, didukung bukti awal probe p02 penulis konsep
   (98,6 KB Brotli untuk kerangka representatif).
