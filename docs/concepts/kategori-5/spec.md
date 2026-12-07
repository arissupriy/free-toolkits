# free-toolkits — Spesifikasi Produksi Kategori 5: Manipulasi Teks & Penulisan (15 Tools)

Dokumen ini merupakan spesifikasi teknis **tanpa asumsi** berbasis riset teknis terbaru per **Desember 2026**, ditambah **verifikasi empiris** atas setiap klaim yang memikul beban (versi Unicode, versi tabel pada artefak TinyGo, status Baseline, versi pustaka, perilaku regex/case-mapping, dan ukuran modul) yang dilakukan **7 Desember 2026**. Dokumen ini disusun sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 15 alat Kategori 5 (#71–#85) secara presisi, ringan, dan bebas halusinasi API lawas.

Dokumen ini **ditulis oleh Muse** (bukan hasil *filing* unggahan pemilik): setiap klaim versi, API, dan kompatibilitas di bawah ini sudah diverifikasi terhadap sumber primer (`go list`, `npm view`, `go doc`, halaman resmi unicode.org / tinygo.org / web-platform-dx, unduhan UCD dan tarball npm, serta *probe build* TinyGo yang **dieksekusi** di Node) — metodenya tercatat di §6. Laporan riset awal (`research_notes/kategori-5-text-writing-20261207-0346/report.md`) dipakai sebagai **daftar petunjuk (*leads*)** yang harus dibuktikan, bukan sebagai fakta; beberapa kesimpulannya **dikoreksi** oleh verifikasi ini (lihat §6.A: `string-width`, `@codemirror/view`, ketakutan tabel Unicode TinyGo, dan status gofakeit).

---

## 1. Overview, Prinsip & Stack Terverifikasi

### A. Posisi kategori

Kategori 5 adalah **Manipulasi Teks & Penulisan** (#71–#85, 15 tools): menghitung, mengubah kasus, membersihkan, mengurutkan, mencari-mengganti, mengekstrak, meng-escape, dan memeriksa teks. Kategori ini adalah kategori yang paling "sehari-hari" di platform — inputnya adalah teks milik pengguna sendiri dalam segala ukuran, dari satu kata sandi contoh sampai dokumen ratusan ribu baris.

Slug kategori (mengikuti `categorySlug()` seperti kategori lain): `manipulasi-teks-penulisan`. Judul tampilan: "Manipulasi Teks & Penulisan".

Perbedaan mendasar dengan kategori sebelumnya: kategori ini **tidak punya materi rahasia kriptografis**, tetapi teks pengguna tetap data privat. Dan berbeda dengan Kategori 3/4/12, garis pemisah arsitektur kategori ini bukanlah ukuran Wasm — melainkan **kesegaran data Unicode dan ketersediaan API platform**: browser membawa ICU/CLDR yang selalu mengikuti versi browser pengguna (`Intl.Segmenter`, `Intl.Collator`, pemetaan kasus *full*), sedangkan Go/TinyGo membawa tabel Unicode 17 yang membeku dan RE2 yang deterministik. §3 memutuskan pembagian engine dari bukti itu, bukan dari kebiasaan.

### B. Prinsip non-negosiable

1. **100% client-side, zero-upload, zero backend.** Semua pemrosesan teks berjalan di perangkat pengguna (Wasm di Web Worker, atau JS). Tidak ada satu pun karakter teks pengguna yang keluar dari perangkat.
2. **Teks pengguna TIDAK PERNAH disimpan dan TIDAK PERNAH di-log.** Tidak ada `localStorage`, `IndexedDB`, cookie, atau `console.log` yang membawa isi teks. (Preferensi UI non-teks — misalnya mode terakhir yang dipilih — di luar larangan ini, mengikuti pola kategori lain.)
3. **Tidak ada telemetri.** Tidak ada *analytics*, *error reporting*, atau *beacon* yang membawa input pengguna.
4. **Setiap tool adalah *workspace* utuh, bukan sekadar form.** Sesuai standar pemilik: editor + hasil berdampingan, statistik langsung, salin/unduh, contoh sekali klik, dan penanganan teks besar yang dirancang — bukan textarea tunggal dengan satu tombol.
5. **Kejujuran metode di UI.** Setiap angka/transformasi yang bergantung pada definisi (apa itu "kata", "karakter", "spasi", "urutan") wajib menampilkan definisinya: empat hitungan karakter yang berbeda tidak boleh dicampur menjadi satu angka "karakter"; mode urutan byte tidak boleh dilabeli "natural"; kecepatan baca tidak boleh diklaim sebagai "rata-rata orang Indonesia" (tidak ada sumber primernya, §6.B).
6. **Tidak ada penghapusan membabi buta.** Tool yang menghapus karakter (#80) atau baris (#73) wajib menampilkan apa yang akan hilang sebelum/sesudah, dengan preset konservatif sebagai default. Karakter fungsional (ZWJ/ZWNJ, variation selector) tidak pernah dihapus oleh preset default.
7. **Determinisme diutamakan untuk operasi massal.** Untuk teks besar, operasi baris dan find & replace harus memberi hasil yang sama di semua browser — di sinilah RE2/Wasm dipakai (§3). Sebaliknya, operasi yang definisinya memang bergantung pada locale (collation, segmentasi, case) memakai engine browser dan **diberi label locale-nya**, bukan disamarkan sebagai universal.

### C. Stack & versi terverifikasi (Desember 2026)

Seluruh runtime dan pustaka di bawah ini telah diverifikasi terhadap rilis stabil terbaru. **Hanya versi yang tercantum di sini yang boleh dipakai** (pin eksak di `go.mod` / `package.json`).

| Komponen | Paket / Runtime | Versi Terverifikasi | Metode verifikasi | Peran Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Go** | Go toolchain | **`1.27.4`**; tabel `unicode` = **Unicode 17.0.0** | `go version`; `go doc unicode.Version` | Toolchain; stdlib `unicode`, `regexp`, `net/netip`, `strconv` |
| **TinyGo** | TinyGo (`-target wasm -opt=z -no-debug`) | **`0.45.0`** (LLVM 22.1.4, memakai Go 1.27.4) | `tinygo version` | Kompilasi `text-lite.wasm` |
| **Unicode (standar)** | The Unicode Standard | **`18.0.0`**, rilis **16 September 2026** (17.0.0: 9 September 2025) | Halaman resmi unicode.org *History of Release and Publication Dates* | Acuan dataset #81 dan klaim versi di UI |
| **Tabel Unicode TinyGo** | `unicode.Version` pada artefak Wasm | **`17.0.0`** — sama dengan Go 1.27.4, **bukan** 15 | **Probe p01 dieksekusi di Node** (Wasm memanggil `unicode.Version`) | Menentukan klaim versi yang jujur untuk handler Wasm |
| **Intl.Segmenter** | API platform (ECMA-402) | **Baseline Widely Available sejak 16 Oktober 2026** (Chrome 87, Safari 14.1, Firefox 125) | Halaman resmi web-platform-dx *Web Features Explorer* + probe Node j01 | Segmentasi grapheme/word/sentence (#71, #82) |
| **Intl.Collator** | API platform (ECMA-402) | Baseline Widely (jauh sebelum 2026) | Probe Node j01 (`numeric:true` → `1,2,10`) | Natural sort & collation locale (#73 mode JS) |
| **Faker (JS)** | `@faker-js/faker` | **`10.6.0`**; locale **`id_ID` tersedia**; `faker.seed()` ada | `npm view` + inspeksi tarball terbitan (chunk `id_ID` 65.224 B mentah / **23,0 KB Brotli q11**) + baca `.d.ts` | Data palsu terstruktur (#75 mode Faker) |
| **Slug (JS)** | `slugify` (simov) | **`1.6.9`** (1 Apr 2026; paket 16.225 B) | `npm view` + baca sumber terbitan (charmap, opsi `strict`/`lower`/`locale`, `extend()`) | Mode transliterasi #76 (termasuk `de`: ß→ss, ä→ae) |
| **Transliterasi penuh (JS)** | `transliteration` | **`2.7.0`** (paket 2.569.484 B — berat, wajib lazy) | `npm view` | Mode transliterasi skrip non-Latin #76 (Kirilik/Arab/CJK) |
| **Lebar string (JS)** | `string-width` | **`9.0.0`** (**koreksi**: riset menulis seri 8.x) | `npm view` (dependensi `get-east-asian-width` ^1.7.0, `strip-ansi` ^7.2.0) | Padding tabel #84 (UAX #11 / East Asian Width) |
| **Dataset UCD (JS, lazy)** | `UnicodeData.txt` + `Blocks.txt` + `Scripts.txt` (UCD **18.0.0**) | Diunduh & diukur 7 Des 2026: UnicodeData 2.243.593 B mentah / **207,0 KB Brotli q11**; Blocks 11.906 B / **3,7 KB**; Scripts 196.089 B / **37,1 KB**; TSV nama ringkas (cp;name) **167,6 KB Brotli q11** | Unduh langsung dari `unicode.org/Public/18.0.0/ucd/` + kompresi Brotli q11 | Nama/blok/skrip karakter untuk #81 |
| **Editor** | `textarea` + komponen `CodePane.astro` yang sudah ada | — (preseden repo: semua tool teks Kategori 3 memakai pola ini) | Inspeksi repo (`src/components/dev/CodePane.astro`) | Editor semua tool kategori ini (CodeMirror 6 **tidak** diadopsi di v1, §7.5) |

**Terverifikasi tapi TIDAK dipakai di v1** (dicatat agar tidak diimpor tanpa alasan):

| Pustaka | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| `github.com/brianvoe/gofakeit/v7` | **v7.18.11** (terbaru, `go list`) | **Ditolak oleh ukuran, bukan kompatibilitas:** probe p03 membuktikan gofakeit **terkompilasi dan berjalan** di TinyGo 0.45.0, tetapi Wasm-nya **4.238.227 B mentah / 831,7 KB Brotli** — menembus hard gate 550 KB sendirian. #75 memakai Faker JS (§2 #75). |
| `graphemer` | **1.4.0** (rilis terakhir 19 Sep 2022) | Repo GitHub **diarsipkan** (GitHub API: `archived: true`, push terakhir 2022-09-19). Tidak dibutuhkan: `Intl.Segmenter` sudah Widely Available. Jangan jadikan dependensi baru. |
| `github.com/mattn/go-runewidth` | **v0.0.31** (terbaru, `go list`) | #84 diputuskan JS (`string-width`); tidak ada kebutuhan lebar string di Wasm pada kategori ini. |
| `codemirror` / `@codemirror/view` | **6.0.2** / **6.44.2** (**koreksi**: riset menulis 6.43.9) | Tidak diadopsi di v1: preseden repo adalah `textarea` + `CodePane`; biaya bundle CM6 tidak terbayar untuk tool baris/teks kategori ini. Keputusan terbuka §7.5. |
| `golang.org/x/text/collate` | — | Kompatibilitas TinyGo-nya **tidak diprobe** (UNVERIFIED, §6.B) dan tidak dibutuhkan: collation tetap di JS via `Intl.Collator`. Jangan impor untuk #73. |

### D. Konteks platform Desember 2026 (dasar rekomendasi)

1. **Unicode 18.0.0 adalah standar terbaru** (16 Sep 2026), tetapi **tidak ada engine di platform ini yang bertabel 18**: Go 1.27.4 dan TinyGo 0.45.0 sama-sama Unicode **17.0.0** (terverifikasi, §6.A); browser mengikuti ICU/CLDR versi browser masing-masing pengguna. Konsekuensi kejujuran: UI tool Wasm/JS **tidak boleh** mengklaim "Unicode 18" kecuali untuk dataset #81 yang memang dibangun dari UCD 18.0.0. Selisih satu versi hanya berdampak pada karakter yang sangat baru (ditambahkan di 18.0) — untuk teks umum Indonesia/Latin tidak terasa.
2. **Intl.Segmenter Widely Available** mengubah arsitektur counting: segmentasi grapheme/word/sentence yang benar (UAX #29 + data ICU browser) tersedia gratis di semua browser utama. Batasnya juga terverifikasi: segmentasi kalimat **tidak punya daftar singkatan** — probe j01: `"Mr. Smith went home. He slept."` terpecah menjadi **3 segmen** di Node/ICU — dan segmentasi kata untuk Thai/CJK bersifat heuristik engine, bukan kamus. Keduanya wajib ditampilkan sebagai catatan metode di #71.
3. **Kecepatan baca: satu-satunya angka yang dapat dipertahankan adalah Brysbaert (2019)** — meta-analisis 190 studi / 18.573 partisipan (*Journal of Memory and Language* 109:104047): baca senyap dewasa **Inggris 238 wpm non-fiksi, 260 wpm fiksi**; baca nyaring **183 wpm** (77 studi / 5.965 partisipan). Abstrak paper dibaca langsung saat verifikasi. **Angka dewasa Bahasa Indonesia: UNVERIFIED** — riset hanya menemukan studi anak sekolah dasar; tidak ada meta-analisis dewasa Indonesia. #71 memakai 238 sebagai default **berlabel jujur** (§2 #71, keputusan terbuka §7.2).
4. **Pemetaan kasus Go ≠ JS — terbukti empiris, bukan teori** (probe p01 + j01, 7 Des 2026): `strings.ToUpper("straße")` di Go/TinyGo menghasilkan **`STRAßE`** (ß tidak berubah), sedangkan JS menghasilkan **`STRASSE`**; `strings.ToLower("İ")` di Go menghasilkan `i` (1 code point, titik hilang), JS menghasilkan `i` + U+0307 (2 code point); `strings.ToLower("ΟΔΟΣ")` di Go menghasilkan `οδοσ` (sigma medial di akhir kata), JS menghasilkan `οδος` (final sigma). Go memakai pemetaan *simple* per-rune; JS memakai pemetaan *full* Unicode + tailoring locale (`toLocaleUpperCase('tr')`: `i`→`İ`, terverifikasi). Ini mengunci #72 di JS (§5.3, §5.4).
5. **RE2 vs JS RegExp adalah perbedaan semantik, bukan sekadar performa** (probe p01): pola lookahead di TinyGo/RE2 gagal dengan `invalid or unsupported Perl syntax: (?=`; backreference gagal dengan `invalid escape sequence: \1`; substitusi Go `Expand` mendukung `$1` dan `${1}x` tetapi **`$&` tidak diperluas** (keluar literal `[$&]`). JS RegExp mendukung semuanya tetapi berisiko ReDoS. #74 wajib menawarkan dua mode berlabel engine (§2 #74, §5.7–5.8).

---

## 2. Matriks Spesifikasi Detail 15 Tools (#71–#85)

Slug di bawah mengikuti konvensi registry (`kebab-case`, bahasa Inggris singkat, konsisten dengan `json-yaml-converter`, `site-reachability-checker`). Slug final diputuskan pada tahap adaptasi. Semua tool mengikuti pola penanganan teks besar yang sama kecuali disebut lain: pemrosesan di **Web Worker** (Wasm atau JS worker), *debounce* adaptif (80 ms / <100 KB, 250 ms / 100 KB–2 MB, tombol manual >2 MB — pola dev-lite), batas keras input **25 MB**, dan normalisasi line-ending (CRLF→LF) sebagai langkah eksplisit pertama yang **ditampilkan** di UI, dengan opsi mempertahankan CRLF pada output.

### #71 — Penghitung Kata, Karakter, Kalimat & Waktu Baca (`word-counter`)

- **Tujuan.** Menghitung kata, karakter (dalam empat definisi yang jujur), kalimat, paragraf, dan baris dari teks, plus estimasi waktu baca & waktu bicara.
- **Standar & metode.** Segmentasi **UAX #29** via `Intl.Segmenter` (granularity `grapheme` / `word` / `sentence`, locale mengikuti pilihan pengguna, default `id`); kata = segmen `isWordLike`. Waktu baca: **Brysbaert (2019)** — default **238 wpm** (non-fiksi), preset fiksi 260, waktu bicara default **183 wpm** (oral) — semuanya berlabel "dewasa, Bahasa Inggris — Brysbaert 2019" (§1.D.3).
- **Engine: plain JS (Tier 3, tanpa Wasm) — SESUAI tebakan master plan, kini berdasar bukti.** Justifikasi: `Intl.Segmenter` Widely Available (terverifikasi §1.C) dan selalu mengikuti ICU browser pengguna; tidak ada segmenter di Go stdlib. Counting dokumen besar dilakukan **per chunk di JS Worker** (bukan main thread per keystroke), karena `Intl.Segmenter` mengalokasi objek per segmen.
- **Pustaka (pin).** Tidak ada — API platform saja.
- **UI/UX (workspace).** Editor kiri (contoh sekali klik: paragraf Indonesia, paragraf Inggris, teks campuran emoji/CJK), panel statistik kanan yang hidup: **empat hitungan karakter terpisah** — code unit UTF-16, code point, grapheme, byte UTF-8 — lalu kata, kalimat, paragraf, baris, kata unik, rata-rata panjang kata/kalimat; kartu waktu baca & waktu bicara dengan slider wpm (100–400) dan pemilih preset (Non-fiksi 238 / Fiksi 260 / Bicara 183); catatan metode yang selalu terlihat: "Kalimat dipecah menurut aturan UAX #29 tanpa daftar singkatan — 'Mr. Smith' dapat terhitung dua kalimat. Kata Thai/CJK dihitung heuristik per engine browser; untuk CJK, bandingkan juga hitungan grapheme."
- **Catatan kejujuran.** Dilarang menulis "rata-rata orang Indonesia" di mana pun di UI (§6.B). Angka wpm adalah estimasi dengan sumber tercantum, bukan fakta tentang pengguna.

### #72 — Konverter Case (`case-converter`)

- **Tujuan.** Mengubah kasus teks: UPPER, lower, Title, Sentence, camelCase, PascalCase, snake_case, kebab-case, CONSTANT_CASE, dot.case, path/case, dan balik kasus (iNVERT).
- **Standar & metode.** Pemetaan kasus **full** Unicode (string→string) via `String.prototype.toUpperCase()/toLowerCase()` + `toLocaleUpperCase/LowerCase(locale)` dengan pemilih locale (default umum, `tr`, `az`, `de`, `el`, `lt`). Pemisahan kata memakai aturan transisi akronim yang dikunci golden-test: urutan kapital diperlakukan satu akronim, transisi akronim→Kapital+kecil memecah **sebelum** kapital terakhir (`HTTPResponse` → `[HTTP, Response]` → `httpResponse` / `http_response`; `parseXMLDocument` → `[parse, XML, Document]`). Title case: mode "Sederhana" (kapitalkan tiap kata) dan mode "Editorial" dengan **daftar kata-kecil milik tool** (artikel/preposisi pendek/konjungsi bahasa Inggris + Indonesia) — **dilarang** mengklaim "persis AP/Chicago" (daftar resminya UNVERIFIED, §6.B).
- **Engine: plain JS (Tier 3) — SESUAI master plan, dan kini TERKUNCI oleh bukti.** Justifikasi: probe p01 membuktikan Go/TinyGo **salah** untuk kasus ini (ß tidak menjadi SS, İ kehilangan titik, final sigma tidak diterapkan, §1.D.4). Memindahkan #72 ke Wasm akan menurunkan kebenaran hasil. Hanya JS yang punya pemetaan full + tailoring locale.
- **Pustaka (pin).** Tidak ada — API platform + pemisah kata implementasi sendiri (dengan golden-test).
- **UI/UX (workspace).** Editor atas, strip tombol mode di tengah (semua mode terlihat sekaligus sebagai kartu hasil yang dapat diklik untuk menyalin — bukan dropdown tunggal), pemilih locale dengan contoh langsung (`i` → `I` vs `İ`), panel "cara kata dipecah" yang menampilkan token hasil pemisahan untuk mode identifier (camel/snake/dll.) agar pengguna bisa memeriksa pemecahan akronim sebelum memakai hasilnya.
- **Catatan kejujuran.** Hasil Title/Sentence untuk nama diri internal (`McDonald`, `iPhone`) dapat rusak oleh mode Sederhana — tampilkan peringatan itu di mode terkait. Round-trip tidak dijamin (SS→ss) — jangan klaim reversibel.

### #73 — Hapus Baris Duplikat & Urutkan Baris (`remove-duplicate-lines`)

- **Tujuan.** Menghapus baris duplikat dan/atau mengurutkan baris dalam jumlah besar, dengan opsi normalisasi yang eksplisit.
- **Standar & metode.** Tiga rezim urutan yang **terpisah dan berlabel jujur**: (1) **Code point** (deterministik, sama di semua perangkat — mode Wasm); (2) **Bahasa (collation)** via `Intl.Collator(locale, { sensitivity })` (mode JS); (3) **Natural** via `Intl.Collator(locale, { numeric: true })` (mode JS; terverifikasi `1,2,10`). Dedupe: keep-first (mengandalkan stabilitas urutan) / keep-last; opsi pra-proses per baris: trim, abaikan kasus, normalisasi **NFC** sebelum membandingkan (menutup jebakan é NFC vs NFD, §5.2). Statistik wajib: baris masuk, baris unik, baris terbuang.
- **Engine: HYBRID — mode code point di `text-lite.wasm` (TinyGo), mode collation & natural di JS. BERUBAH dari tebakan master plan "TinyGo" penuh.** Justifikasi: Go stdlib **tidak punya collator** setara Intl (terverifikasi dari indeks API `unicode`, §6.A); `golang.org/x/text/collate` tidak diprobe dan tidak dibutuhkan. Sebaliknya dedupe/sort code point pada 100k+ baris adalah kandidat Wasm yang terbukti murah (probe p02). UI memilih engine otomatis berdasarkan mode dan memberi label engine yang dipakai.
- **Pustaka (pin).** Stdlib Go 1.27 (`strings`, `sort`) untuk handler Wasm; `Intl.Collator` untuk JS. Tanpa dependensi eksternal.
- **UI/UX (workspace).** Editor dua panel (masuk | hasil) dengan statistik di antaranya, panel opsi sebagai kartu (Mode urutan: Code point / Bahasa / Natural + pemilih locale; Arah: naik/turun; Dedupe: mati/first/last; Pra-proses: trim / abaikan kasus / NFC), contoh sekali klik yang mendemonstrasikan perbedaan ketiga rezim (daftar `10, 2, 1, Zebra, apple, öland, zebra`), peringatan ukuran lunak untuk input raksasa.
- **Catatan kejujuran.** Hasil mode Bahasa/Natural **dapat berbeda antar browser** (versi ICU berbeda) — tulis itu di UI. Hasil mode Code point tidak pernah berbeda. Jangan pernah mencampur label: urutan code point bukan "natural".

### #74 — Find & Replace Massal dengan Regex (`find-and-replace`)

- **Tujuan.** Produksi: menerapkan satu pola pencarian + template pengganti ke **seluruh dokumen** dan menghasilkan teks hasil — bukan untuk belajar regex.
- **Standar & metode.** Dua mode engine berlabel eksplisit: **Mode RE2 (Wasm)** — linear-time, bebas ReDoS, tanpa lookahead/lookbehind/backreference (pola yang memakai fitur itu **ditolak dengan pesan yang menjelaskan perbedaan engine**, memakai string error RE2 yang terverifikasi, §1.D.5); **Mode JavaScript (Worker)** — RegExp penuh (lookahead, backreference, named group) dengan *timeout* + tombol batal dan peringatan pola berisiko ReDoS. Substitusi mengikuti engine masing-masing: JS `$1…$99`, `$<name>`, `$&`, `` $` ``, `$'`, `$$`; RE2 `$1`, `${name}`, `${1}` — **`$&` tidak ada di RE2** (terverifikasi: keluar literal). Mode Literal (tanpa regex) selalu tersedia. Laporan hasil: jumlah match, jumlah penggantian, pratinjau match pertama yang disorot.
- **Engine: HYBRID — RE2 di `text-lite.wasm` (TinyGo) + JS RegExp di Worker yang sudah ada polanya. BERUBAH dari tebakan master plan "TinyGo" tunggal.** Justifikasi: satu engine tidak dapat melayani dua semantik; #47 sudah membuktikan pola ganda ini di platform (RE2 di dev-lite + `regex-worker.ts`). Untuk #74, handler RE2 tinggal di `text-lite` (kategori ini tidak mengubah dev-lite), dan mode JS memakai ulang pola `regex-worker.ts`.
- **Pustaka (pin).** Stdlib Go 1.27 (`regexp`) untuk RE2; RegExp platform untuk JS. Tanpa dependensi eksternal.
- **UI/UX (workspace).** Bilah pola (pola + flag + pemilih engine dengan kartu penjelasan perbedaan), bilah pengganti dengan **cheatsheet substitusi yang berubah mengikuti engine** (jebakan §5.8 ditutup di UI, bukan di dokumentasi), editor masuk | hasil berdampingan, penghitung match langsung, contoh sekali klik termasuk contoh pola lookahead yang *sengaja* menunjukkan penolakan ramah di mode RE2 dan keberhasilannya di mode JS.
- **Catatan kejujuran.** Jangan pernah menampilkan error mentah `invalid or unsupported Perl syntax` tanpa penjelasan. Jangan pernah menyiratkan kedua mode menghasilkan output yang sama untuk template yang sama.

### #75 — Generator Lorem Ipsum & Data Palsu (`lorem-ipsum-generator`)

- **Tujuan.** Menghasilkan teks placeholder (lorem ipsum klasik / kalimat pseudo-Latin) dan data palsu terstruktur (nama, alamat, email, telepon, perusahaan) sebagai JSON/CSV untuk kebutuhan desain dan pengujian.
- **Standar & metode.** Lorem klasik: daftar kata Latin *De finibus* (domain publik) + generator kalimat implementasi sendiri dengan `seed` yang dapat diatur (deterministik bila seed sama). Data terstruktur: **`@faker-js/faker` 10.6.0** locale **`id_ID`** (fallback `en`), `faker.seed(n)` untuk reproduksibilitas (API terverifikasi dari `.d.ts` terbitan). **Preset Aman (default ON):** email dipaksa ke domain RFC 2606 (`example.com`/`example.net`/`example.org`), IP memakai rentang dokumentasi RFC 5737 (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`) — karena Faker sendiri memperingatkan datanya *bisa kebetulan nyata*.
- **Engine: plain JS (Tier 3, lazy) — BERUBAH dari tebakan master plan "TinyGo".** Justifikasi (bukti, bukan selera): probe p03 membuktikan alternatif Go-nya, gofakeit v7.18.11, memang terkompilasi & berjalan di TinyGo tetapi menghasilkan Wasm **831,7 KB Brotli** — menembus hard gate sendirian; sedangkan chunk data `id_ID` Faker hanya **23,0 KB Brotli** (diukur dari tarball npm) dan dimuat lazy hanya di tool ini. Lorem klasik tidak butuh pustaka sama sekali.
- **Pustaka (pin).** `@faker-js/faker` **10.6.0** (impor per-locale `@faker-js/faker/locale/id_ID`, lazy). Lorem: tanpa pustaka.
- **UI/UX (workspace).** Dua tab: **Lorem** (jumlah paragraf/kalimat/kata, kalimat pembuka klasik on/off, seed, hasil + salin/unduh) dan **Data Palsu** (pemilih field sebagai kartu centang — nama, email, telepon, alamat, kota, perusahaan, pekerjaan, tanggal, IBAN tidak termasuk v1; jumlah baris 1–1.000; format JSON/CSV dengan pratinjau tabel; seed; **sakelar Preset Aman yang menonjol** dengan penjelasan RFC 2606/5737; peringatan permanen "data Faker realistis dan bisa kebetulan milik orang nyata — jangan publikasikan sebagai data asli").
- **Catatan kejujuran.** Nomor telepon `+62` dari Faker **tidak** dijamin fiktif — rentang fiktif resmi Indonesia UNVERIFIED (§6.B); Preset Aman tidak mengklaim membuatnya aman, hanya email/IP yang dipaksa ke rentang dokumentasi. Jangan pernah mengarang awalan telepon "aman".

### #76 — Generator URL Slug (`slug-generator`)

- **Tujuan.** Mengubah judul/teks menjadi slug URL, dengan tiga mode yang hasilnya diakui berbeda — bukan satu "slug benar".
- **Standar & metode.** Mode **NFKD** (`normalize('NFKD')` + hapus `\p{M}` + filter) — cepat, tetapi `ø/ß/đ` tidak terurai NFKD dan akan hilang; Mode **Transliterasi** — `slugify` 1.6.9 (charmap bawaan + opsi `locale`, mis. `de`: ß→ss, ä→ae — terverifikasi dari sumber) untuk Latin/Kirilik umum, dan `transliteration` 2.7.0 (lazy) untuk cakupan skrip luas termasuk CJK/Arab; Mode **Unicode** — pertahankan huruf (lowercase + ganti spasi), tampilkan bentuk percent-encoded saat disalin sebagai URL (perilaku yang sama dengan WordPress `sanitize_title()` untuk non-Latin: dipertahankan & di-percent-encode, **bukan** ditransliterasi — terverifikasi dari dokumentasi WordPress di riset). Opsi: pemisah (`-`/`_`), batas panjang (potong di batas kata), daftar stop-word yang dapat diedit (default kata sambung id/en), pertahankan angka on/off.
- **Engine: plain JS (Tier 3) — SESUAI master plan.** Justifikasi: normalisasi Unicode + tabel transliterasi adalah data JS; `slugify` paketnya hanya 16.225 B; tidak ada kebutuhan Wasm.
- **Pustaka (pin).** `slugify` **1.6.9**; `transliteration` **2.7.0** (lazy, hanya dimuat saat mode Transliterasi penuh dipilih — paket 2,57 MB mentah tidak boleh masuk bundle awal).
- **UI/UX (workspace).** Kolom judul dengan hasil **ketiga mode berdampingan secara live** (perbedaan terlihat, bukan disembunyikan), pratinjau URL penuh (`https://situs.id/artikel/<slug>`), contoh sekali klik non-Latin (Jerman dengan ß, judul Tionghoa, judul Arab) yang menunjukkan perbedaan mode, riwayat slug sesi ini (hanya di memori halaman, bukan penyimpanan).
- **Catatan kejujuran.** Mode Unicode menghasilkan slug yang akan tampil ter-encode di banyak konteks — tampilkan kedua bentuk (mentah + encoded). Jangan pernah menyebut satu mode "paling benar"; sebut trade-off-nya.

### #77 — Konverter Teks ke Biner / Hex / Oktal / ASCII / Morse (`text-to-binary-hex-morse`)

- **Tujuan.** Mengonversi teks ↔ representasi biner, heksadesimal, oktal, kode ASCII, dan kode Morse (termasuk pemutaran audio Morse).
- **Standar & metode.** Konversi basis bekerja pada **byte UTF-8** (default, dilabeli) dengan mode alternatif **code point** untuk hex — perbedaan ini diputuskan dan dilabeli per mode, tidak dicampur. Morse mengikuti **ITU-R M.1677-1**: 26 huruf + É, 10 angka, tanda baca sesuai tabel standar; timing PARIS = 50 unit, `unit_ms = 1200 / WPM`; audio via WebAudio (`AudioContext` dibuat/di-`resume()` **di dalam handler klik** — kebijakan autoplay), oscillator + gain envelope anti-klik, frekuensi default 600 Hz (konvensi, dilabeli sebagai konvensi bukan standar). Karakter di luar tabel Morse **dilaporkan**, tidak ditebak.
- **Engine: plain JS (Tier 3) — BERUBAH dari tebakan master plan "TinyGo".** Justifikasi: konversi adalah aritmetika byte O(n) yang trivial di JS; tabel Morse adalah data; dan **audio WebAudio hanya ada di JS** — memindahkan konversi ke Wasm tidak memberi keuntungan apa pun dan memecah tool menjadi dua engine. Input tool ini adalah teks ketikan (kecil), bukan dokumen massal.
- **Pustaka (pin).** Tidak ada — API platform (WebAudio) + tabel Morse implementasi sendiri dari M.1677-1.
- **UI/UX (workspace).** Editor dua arah per tab representasi (Biner | Hex | Oktal | ASCII | Morse): ketik teks → semua representasi tampil; ketik representasi → teks kembali (validasi per digit/grup dengan penanda posisi salah). Tab Morse adalah workspace sendiri: teks ↔ titik-garis dengan pemisah huruf/kata yang terlihat (`/` dan `//` dapat dikonfigurasi), tombol Putar dengan kontrol WPM (5–40, default 20) + frekuensi, indikator huruf yang sedang berbunyi, tombol unduh `.wav` tidak termasuk v1.
- **Catatan kejujuran.** Jumlah persis tanda baca/prosign dalam tabel M.1677-1 tidak diverifikasi baris-per-baris dari PDF ITU (§6.B) — UI menampilkan tabel yang dipakai tool apa adanya ("tabel Morse tool ini mengikuti M.1677-1") tanpa klaim hitungan. ASCII mode: karakter non-ASCII dilaporkan sebagai di luar ASCII, bukan diganti diam-diam.

### #78 — Pembersih Spasi, Baris Kosong & Line Break (`whitespace-cleaner`)

- **Tujuan.** Membersihkan whitespace berlebih: baris kosong beruntun, spasi ganda, spasi di ujung baris, tab, dan normalisasi line break.
- **Standar & metode.** "Spasi" didefinisikan **per preset yang ditampilkan daftarnya**: (a) ASCII saja (spasi, tab, CR, LF); (b) **Unicode White_Space** (properti resmi, 25 karakter per PropList — himpunan yang diikuti `trim()`/JS `\s` modern, ditambah penanganan U+FEFF yang eksplisit); (c) Unicode + zero-width (menyerahkan ke wilayah #80 — preset ini menautkan ke #80, tidak menduplikasinya). Fakta terverifikasi yang mengikat: **U+180E bukan whitespace sejak Unicode 6.3** (kini Cf; probe p01: `unicode.IsSpace(U+180E) = false`; JS modern juga tidak menganggapnya `\s`) — jangan pernah memasukkannya ke daftar spasi. Operasi: pangkas ujung baris, batasi baris kosong beruntun (0/1/2), gabung baris (hapus semua line break dengan pemisah pilihan), konversi tab↔spasi dengan **ukuran tab yang dipilih pengguna** (mengembangkan tab memakai tab stop, bukan mengganti 1 karakter = 1 spasi), BOM di awal: deteksi + opsi buang.
- **Engine: plain JS (Tier 3) — SESUAI master plan.** Justifikasi: operasi string per baris yang sederhana; definisi whitespace JS mengikuti properti Unicode modern; tidak ada kebutuhan RE2/determinisme lintas engine di sini (hasil didefinisikan oleh preset yang ditampilkan).
- **Pustaka (pin).** Tidak ada.
- **UI/UX (workspace).** Editor masuk | hasil dengan **diff ringkas** (jumlah baris/karakter sebelum→sesudah per operasi), panel preset sebagai kartu dengan daftar karakter yang tercakup dapat dilipat untuk diperiksa, contoh sekali klik (teks dengan baris kosong beruntun + tab + CRLF campuran), opsi mempertahankan CRLF pada output.
- **Catatan kejujuran.** Jangan pernah membersihkan secara diam-diam saat pengguna menempel teks — semua perubahan hanya terjadi saat operasi dipilih, dan ringkasan perubahan selalu ditampilkan.

### #79 — Penambah Prefix/Suffix & Konverter Delimiter (`prefix-suffix-adder`)

- **Tujuan.** Menambah awalan/akhiran ke setiap baris daftar (termasuk penomoran), dan mengonversi delimiter antar format (newline ↔ koma ↔ titik koma ↔ tab ↔ kustom).
- **Standar & metode.** Operasi baris murni. Penomoran: awal, langkah, padding nol (`001`), posisi sebelum/sesudah prefix. Prefix/suffix kondisional: hanya baris non-kosong / hanya baris yang cocok pola sederhana. Konversi delimiter dengan **mode quote-aware** opsional untuk target CSV (mengikuti RFC 4180: field berisi delimiter/kutip/newline dibungkus `"` dengan penggandaan kutip) — mode polos dan mode quote-aware dilabeli terpisah. Jebakan yang wajib ditangani eksplisit: baris kosong terakhir karena trailing newline **bukan** baris ekstra; CRLF dinormalisasi dulu (§2 pembuka).
- **Engine: plain JS (Tier 3) — SESUAI master plan.** Justifikasi: operasi string sederhana tanpa kebutuhan RE2/collation/dataset; hasil langsung dan kecil.
- **Pustaka (pin).** Tidak ada.
- **UI/UX (workspace).** Editor masuk | hasil, panel kontrol terstruktur: bagian Prefix/Suffix (teks bebas + penomoran), bagian Delimiter (dari → ke, dengan preset pasangan umum dan mode quote-aware), statistik baris, contoh sekali klik (daftar nama → daftar kutipan SQL / array JS — preset "bungkus" umum: `'item'`, `"item"`, `` `item` `` sebagai pasangan prefix/suffix siap pakai).
- **Catatan kejujuran.** Mode quote-aware hanya mengklaim kesesuaian RFC 4180 untuk kasus yang ditangani; jangan klaim "CSV converter lengkap" — konversi CSV struktural adalah wilayah tool CSV Kategori 3/6.

### #80 — Detektor & Pembersih Karakter Invisible / Zero-Width (`invisible-character-detector`)

- **Tujuan.** Menemukan, menjelaskan, dan (dengan persetujuan eksplisit) membersihkan karakter tak terlihat dalam teks — untuk debugging teks tempelan, keamanan (Trojan Source), dan kebersihan dokumen.
- **Standar & metode.** Dataset kurasi milik tool (bukan klaim "semua Default_Ignorable"): kelompok inti terverifikasi di riset — ZWSP U+200B, ZWNJ U+200C, ZWJ U+200D, BOM/ZWNBSP U+FEFF, WJ U+2060, soft hyphen U+00AD, U+180E (Cf sejak 6.3), ALM U+061C, LRM/RLM U+200E/200F, **kontrol bidi U+202A–202E + U+2066–2069 (vektor Trojan Source, CVE-2021-42574)**, tag characters U+E0000–E007F, variation selector U+FE00–FE0F + U+E0100–E01EF, CGJ U+034F, Khmer inherent U+17B4/U+17B5, braille blank U+2800, filler Hangul U+115F/U+1160/U+3164/U+FFA0, format deprecated U+206A–206F. **Tiga tingkat tindakan (mengikat):** (1) *Peringatan keras* — bidi override/isolate dan tag characters di luar urutan flag yang sah diperlakukan sebagai **temuan keamanan**; (2) *Bersihkan dengan laporan* — ZWSP, WJ, BOM tengah-teks, format deprecated; (3) *Jangan sentuh tanpa persetujuan eksplisit per kelompok* — ZWNJ/ZWJ (fungsional: emoji keluarga 👨‍👩‍👧‍👦, Persia/Arab/Indic), variation selector (memilih presentasi emoji ✈️), U+17B4/17B5, soft hyphen. Selalu tampilkan **diff per karakter sebelum menghapus**.
- **Engine: plain JS (Tier 3) — BERUBAH dari tebakan master plan "TinyGo".** Justifikasi: deteksi adalah pemindaian O(n) dengan keanggotaan himpunan kecil (~40 code point/rentang) — tidak butuh RE2; dataset kebijakan adalah data yang harus dapat dibaca/diedit sebagai data; dan hasil tool adalah laporan + diff yang hidup di DOM. Wasm tidak memberi keuntungan terukur di sini (handler pemindai memang ikut terukur murah di probe p02 — tetapi murah bukan alasan; tidak ada kebutuhan fungsionalnya).
- **Pustaka (pin).** Tidak ada — dataset kurasi di repo (dengan uji yang mengunci daftar code point-nya).
- **UI/UX (workspace).** Editor dengan **penyorotan inline** karakter invisible (chip berkode warna per tingkat bahaya menempel pada posisi karakter), panel temuan terkelompok (per code point: nama, jumlah, contoh konteks, tingkat tindakan), sakelar per kelompok untuk pembersihan dengan pratinjau diff, tombol "salin teks bersih", contoh sekali klik berbahaya (teks dengan RLO Trojan Source + teks Persia sah ber-ZWNJ + emoji keluarga) yang menunjukkan ketiga tingkat perlakuan berbeda pada satu layar.
- **Catatan kejujuran.** Tool ini **beropini** (itu pembedanya dari #81, §4.B). Jangan pernah mengklaim daftarnya lengkap terhadap seluruh Default_Ignorable_Code_Point Unicode 18 (kelengkapan absolut UNVERIFIED, §6.B) — labeli "daftar kurasi tool ini".

### #81 — Unicode Inspector & Escaper (`unicode-inspector`)

- **Tujuan.** Memeriksa teks per karakter secara netral dan lengkap: nama, blok, kategori, skrip, dan semua representasi escape-nya — alat eksplorasi/referensi, tanpa penilaian.
- **Standar & metode.** Dataset **UCD 18.0.0** yang di-vendor dan dimuat **lazy**: nama dari `UnicodeData.txt` (TSV nama ringkas terukur **167,6 KB Brotli q11**), blok dari `Blocks.txt` (**3,7 KB Brotli**), skrip dari `Scripts.txt` (**37,1 KB Brotli**) — total dataset inti ≈ **208 KB Brotli**, dimuat sekali saat tool dibuka, di-cache Service Worker. Nama **algoritmik tidak disimpan**: CJK Unified Ideograph = `"CJK UNIFIED IDEOGRAPH-" + hex`; suku kata Hangul = algoritma nama Jamo (Unicode Standard §3.12) — keduanya dihitung saat runtime. Kategori umum juga tersedia dari dataset yang sama (field UnicodeData). Properti tambahan dari dataset turunan (Default_Ignorable dari `DerivedCoreProperties.txt`, **77,6 KB Brotli** terukur) dimuat sebagai lapisan kedua opsional. Representasi per karakter: code point `U+XXXX`, UTF-8 byte, UTF-16 surrogate, `\u{…}`, `\uXXXX` (+pasangan surrogate), `\xXX` per byte, HTML `&#…;` / `&#x…;`, percent-encoding URL, CSS `\XXXXXX `, nama, blok, kategori, skrip, status default-ignorable.
- **Engine: plain JS (Tier 3) + dataset lazy — BERUBAH dari tebakan master plan "TinyGo".** Justifikasi (fakta terverifikasi): **Go stdlib tidak menyediakan nama karakter dan tidak menyediakan blok** (diperiksa dari indeks API `unicode` lengkap, §6.A) — dataset tetap harus dikirim apa pun engine-nya; begitu dataset ada di JS, pencarian rentang adalah operasi JS yang trivial, dan properti lain yang tidak ada di Go (bidi class, East Asian Width) juga hanya bisa datang dari dataset. Wasm tidak menambahkan kemampuan apa pun untuk tool ini.
- **Pustaka (pin).** Tidak ada pustaka — dataset UCD 18.0.0 di-vendor saat build (dengan asersi jumlah rentang + hash dataset saat build, pola asersi dataset ASVS #168 / wordlist BIP39 #66).
- **UI/UX (workspace).** Kolom teks → daftar kartu per **grapheme cluster** (karakter gabungan ditampilkan sebagai satu kartu dengan rincian code point di dalamnya — bukan per code unit), klik kartu → panel detail penuh (semua representasi + tombol salin per representasi), mode "tempel satu emoji kompleks" sebagai contoh default (👨‍👩‍👧‍👦 memperlihatkan 7 code point), pencarian karakter berdasarkan nama (memakai dataset yang sama), label versi dataset yang selalu terlihat: "Data: Unicode 18.0.0".
- **Catatan kejujuran.** Tool ini **netral** — karakter yang di #80 adalah "temuan" di sini hanya "properti" (§4.B). Bidi class dan East Asian Width **tidak** ditampilkan di v1 kecuali datasetnya ditambah secara eksplisit (keduanya tidak ada di Go maupun di tiga berkas UCD inti di atas) — jangan tampilkan tebakan.

### #82 — Pembalik Teks & Teks Terbalik (`text-reverser`)

- **Tujuan.** Membalik urutan teks dengan benar, dan membuat teks upside-down (ɐ-style) untuk keperluan playful/media sosial.
- **Standar & metode.** Pembalikan **hanya per grapheme cluster** (`Intl.Segmenter` granularity `grapheme` — terverifikasi: 👨‍👩‍👧‍👦 = 1 cluster, probe j01). Mode tambahan: balik per kata, balik per baris. Membalik per code unit/code point **dilarang** ditawarkan (memecah surrogate pair, memindahkan combining mark, membongkar emoji ZWJ — §5.1). Upside-down: tabel pemetaan karakter terbalik milik tool (a→ɐ dst., bukan transformasi resmi Unicode); karakter tanpa padanan: kebijakan eksplisit yang dipilih pengguna (pertahankan / hilangkan), dan UI menyatakan hasilnya **tidak reversibel sempurna**.
- **Engine: plain JS (Tier 3) — SESUAI master plan.** Justifikasi: bergantung penuh pada segmentasi grapheme browser (§1.D.2).
- **Pustaka (pin).** Tidak ada.
- **UI/UX (workspace).** Editor dua arah dengan tab mode (Balik grapheme | Balik kata | Balik baris | Upside-down), hasil live, contoh sekali klik yang membuktikan kebenaran grapheme (kalimat berisi emoji keluarga + bendera + é terkomposisi), tombol salin/unduh.
- **Catatan kejujuran.** Teks dwiarah (Arab/Ibrani campuran) yang dibalik secara logis dapat tampil berbeda dari ekspektasi visual — tampilkan catatan itu pada mode balik. Jangan pernah menyebut upside-down sebagai "standar Unicode".

### #83 — Ekstraktor Email, URL & IP dari Teks (`extract-emails-urls-ips`)

- **Tujuan.** Menemukan dan mengekstrak semua alamat email, URL, dan alamat IP dari teks bebas, dengan validasi per kandidat dan laporan penolakan.
- **Standar & metode.** Pola dua tahap (mengikat): **regex kandidat** (longgar, untuk menemukan) → **validator ketat per tipe**. Email: kandidat regex praktis, lalu validasi struktur (lokal ≤64, total ≤254, label domain sah) — pola acuan validasi adalah pola **WHATWG `type=email`** (terverifikasi dari HTML Standard: dinyatakan di sana sebagai *willful violation* terhadap RFC 5322; **bukan** grammar RFC 5322 penuh, dan tidak membuktikan kotak surat ada). URL: protokol wajib vs opsional (`www.`/domain telanjang) sebagai opsi eksplisit; IDN ditampilkan dalam bentuk Unicode **dan** punycode (`xn--`); tanda baca penutup kalimat yang tertangkap dipangkas dengan aturan kurung seimbang; `new URL()` dipakai sebagai validator, bukan ekstraktor. IPv4: kandidat `\d{1,3}(\.\d{1,3}){3}` lalu validasi oktet 0–255 + **tolak leading zero** (terverifikasi: `netip.ParseAddr("010.0.0.1")` menolaknya sebagai ambigu). IPv6: **dilarang regex tangan penuh** — kandidat longgar lalu `netip.ParseAddr` (terverifikasi di Wasm: bentuk `::ffff:192.0.2.1` ter-parse; kompresi `::` dan zone id `fe80::1%eth0` ditangani parser). Hasil dikelompokkan per tipe dengan hitungan kandidat ditolak-validator sebagai sinyal kualitas.
- **Engine: `text-lite.wasm` (TinyGo) — SESUAI master plan.** Justifikasi: ekstraksi kandidat RE2 deterministik & linear pada teks besar; validasi IP memakai `net/netip` yang **terbukti bekerja di TinyGo** (probe p01) dan tidak punya padanan bawaan di JS. Inilah tool dengan alasan Wasm terkuat di kategori ini bersama #74.
- **Pustaka (pin).** Stdlib Go 1.27 (`regexp`, `net/netip`, `strings`). Tanpa dependensi eksternal.
- **UI/UX (workspace).** Editor + panel hasil terkelompok (tab Email | URL | IP dengan hitungan), setiap baris hasil dapat disalin individual / semua per tipe / unduh `.txt`/`.csv`, sakelar opsi ekstraksi (protokol opsional, sertakan mailto:, IPv6 on/off), panel "kandidat ditolak" yang dapat dilipat (menunjukkan mis. `file@2x.png`, `010.0.0.1` beserta alasan penolakannya), contoh sekali klik berisi campuran kandidat sah dan jebakan.
- **Catatan kejujuran & batas.** Tool ini **mengekstrak**, bukan membersihkan/menyamarkan — penyamaran PII dari log adalah #158 (§4.E). Email yang lolos validasi struktur belum tentu ada — tulis itu di UI.

### #84 — Generator & Formatter Tabel Markdown (`markdown-table-generator`)

- **Tujuan.** Membuat tabel Markdown (GFM) dari editor grid / CSV / TSV / JSON, memformat ulang tabel yang ada agar rapi, dan mengonversi tabel ke CSV/JSON/HTML.
- **Standar & metode.** Tabel adalah ekstensi **GFM §4.10** (bukan CommonMark inti): baris header, **delimiter row**, baris data. Delimiter selalu dihasilkan **≥3 hyphen** (`---`, `:---`, `---:`, `:---:`) mengikuti anjuran dokumentasi GitHub meski spek menerima satu. Jumlah sel delimiter wajib sama dengan header. Pipe dalam sel di-escape `\|` — **termasuk di dalam code span** (GFM memecah sel sebelum parse inline). Line break dalam sel → `<br>` (dengan catatan portabilitas). Padding rapi dihitung dengan **lebar tampilan** (`string-width` 9.0.0: CJK wide = 2, combining/zero-width = 0, klaster emoji = 2, ANSI = 0), **bukan** `.length`. Impor CSV memakai **parser CSV sungguhan** (RFC 4180: kuotasi, koma/newline dalam sel) — dilarang `split(',')`.
- **Engine: plain JS (Tier 3) — SESUAI master plan.** Justifikasi: `string-width` terverifikasi di JS; parsing & pratinjau hidup di DOM; tidak ada kebutuhan Wasm.
- **Pustaka (pin).** `string-width` **9.0.0** (dependensi transitif terverifikasi: `get-east-asian-width` ^1.7.0, `strip-ansi` ^7.2.0). Parser CSV: implementasi sendiri RFC 4180 (kecil, teruji) atau pola parser yang sudah ada di repo — diputuskan saat adaptasi, bukan di spek ini.
- **UI/UX (workspace).** Editor grid visual (tambah/hapus baris & kolom, pemilih alignment per kolom) berdampingan dengan sumber Markdown yang tersinkron dua arah (edit grid → sumber berubah; edit sumber → grid ter-parse ulang), tab impor (Tempel CSV/TSV | Tempel JSON | Tempel tabel Markdown untuk diformat ulang), pratinjau render tabel kecil (bukan renderer dokumen — itu #53, §4.C), ekspor: salin Markdown / unduh `.md` / konversi CSV / JSON / HTML `<table>`.
- **Catatan kejujuran.** Pratinjau adalah render tabel tunggal untuk memeriksa hasil — jangan menyebutnya "Markdown previewer". Sel berisi markup inline dipertahankan apa adanya saat konversi kecuali opsi "strip markup" dipilih eksplisit.

### #85 — String Escape / Unescape (`string-escape-unescape`)

- **Tujuan.** Meng-escape teks agar aman ditempel sebagai literal di dalam kode/k query (dan sebaliknya) — per target yang semantiknya benar-benar berbeda.
- **Standar & metode per target (mengikat).**
  - **JSON** — RFC 8259 §7: yang wajib di-escape hanya `"` , `\`, dan kontrol U+0000–U+001F; `\/` opsional. Implementasi **ditulis tangan mengikuti RFC** — dilarang memakai `strconv.Quote` untuk target JSON (itu sintaks Go, bukan JSON; §5.15).
  - **SQL** — **pemilih dialek wajib**: Standard (gandakan apostrof `O''Brien`; backslash literal), MySQL (backslash escape aktif; peringatan mode `NO_BACKSLASH_ESCAPES` mengubah hasil), PostgreSQL (string biasa: backslash literal sejak `standard_conforming_strings=on`; mode `E'…'` mengaktifkan backslash escape), SQL Server (penggandaan apostrof + konteks `N'…'`), SQLite (penggandaan apostrof). Peringatan permanen di UI: **escaping manual bukan pengganti parameterized query**.
  - **Go** — `strconv.Quote` / `QuoteToASCII` / `Unquote` persis (target inilah alasan engine Wasm: semantik Go tidak boleh ditiru ulang di JS dengan risiko divergensi; `strconv` terverifikasi bekerja pada probe p02). Ingat: Go memakai `\uXXXX`/`\UXXXXXXXX`, **bukan** `\u{…}`.
  - **JavaScript** — escape string literal (`\n \t \r \b \f \v \0 \xXX \uXXXX \u{…}`) dengan pilihan gaya kutip (`'…'`, `"…"`, template literal — termasuk escape `` ` `` dan `${`).
  - **XML** — hanya 5 entitas bernama bawaan (`&lt; &gt; &amp; &apos; &quot;`) + referensi numerik opsional.
  - **HTML & URL tidak menjadi target #85** — keduanya sudah punya tool khusus (#52 dan #51); #85 menautkan ke keduanya (§4.D).
  - **Unescape selalu satu lapis per klik**, dengan peringatan bila hasil masih mengandung escape (jebakan rantai `%2520` → `%20` → spasi, §5.18).
- **Engine: `text-lite.wasm` (TinyGo) — SESUAI master plan.** Justifikasi: transformasi mekanis deterministik; target Go menuntut semantik `strconv` yang asli; sisanya (JSON/SQL/JS/XML) adalah aturan tertulis kecil yang deterministik dan teruji vektor. Seluruh tool satu engine — tidak ada perutean per target.
- **Pustaka (pin).** Stdlib Go 1.27 (`strconv`, `strings`). Tanpa dependensi eksternal.
- **UI/UX (workspace).** Pemilih target sebagai tab (JSON | SQL+dialek | Go | JavaScript | XML), arah Escape/Unescape sebagai sakelar yang jelas, editor masuk | hasil, contoh sekali klik per target yang menunjukkan jebakannya (mis. `O'Brien` di Standard vs MySQL; string berisi `${}` di template literal), panel "mengapa hasil antar target berbeda" ringkas.
- **Catatan kejujuran.** Jangan pernah menyajikan satu tombol "escape" generik tanpa target. Untuk target SQL, peringatan parameterized query tidak boleh bisa ditutup permanen.

---

## 3. Arsitektur

### A. Keputusan modul: SATU modul TinyGo kecil (`text-lite`) + mayoritas JS

Keputusan ini **dibuktikan dengan pengukuran dan uji perilaku**, bukan asumsi. Master plan menebak TinyGo untuk 8 tool (#73, #74, #75, #77, #80, #81, #83, #85) — verifikasi **membantah 4 tebakan penuh dan 2 tebakan sebagian**:

| Tool | Tebakan master plan | Keputusan spek | Bukti penentu |
| :--- | :--- | :--- | :--- |
| #71 | JS | **JS** ✓ | Intl.Segmenter Widely Available (web-platform-dx); tidak ada segmenter Go |
| #72 | JS | **JS** ✓ (terkunci) | Probe p01: Go salah pada ß/İ/final-sigma; JS benar + locale |
| #73 | TinyGo | **HYBRID** (JS collation/natural + Wasm code point) | Go stdlib tanpa collator (indeks API); Collator hanya di JS |
| #74 | TinyGo | **HYBRID** (Wasm RE2 + JS RegExp) | Dua semantik regex tidak dapat dilayani satu engine (probe p01) |
| #75 | TinyGo | **JS** ✗ dibantah | Probe p03: gofakeit 831,7 KB Brotli menembus hard gate; chunk Faker id_ID 23,0 KB Brotli |
| #76 | JS | **JS** ✓ | slugify 1.6.9 terverifikasi dari sumber |
| #77 | TinyGo | **JS** ✗ dibantah | WebAudio hanya di JS; konversi byte trivial; tabel = data |
| #78 | JS | **JS** ✓ | Definisi whitespace mengikuti properti modern JS |
| #79 | JS | **JS** ✓ | Operasi baris sederhana |
| #80 | TinyGo | **JS** ✗ dibantah | Dataset kurasi + laporan/DOM; pemindaian O(n) himpunan kecil |
| #81 | TinyGo | **JS + dataset UCD** ✗ dibantah | Go tanpa nama & tanpa blok (go doc); dataset wajib dikirim apa pun engine-nya |
| #82 | JS | **JS** ✓ | Intl.Segmenter grapheme (probe j01) |
| #83 | TinyGo | **TinyGo** ✓ | `net/netip` terbukti di Wasm (probe p01); RE2 deterministik |
| #84 | JS | **JS** ✓ | string-width 9.0.0 terverifikasi |
| #85 | TinyGo | **TinyGo** ✓ | Semantik `strconv` asli untuk target Go (probe p02) |

**Bukti ukuran (probe TinyGo 0.45.0, `-target=wasm -no-debug -opt=z`, 7 Des 2026; Brotli kualitas 11, sama seperti `build-wasm.mjs`):**

| Probe | Isi | Mentah | Brotli q11 | Hasil |
| :--- | :--- | :--- | :--- | :--- |
| p01 | Perilaku: `unicode` + `regexp` + `net/netip` + `sort` + `strings` (dieksekusi di Node) | 361.043 B | 103.508 B (101,1 KB) | OK — semua perilaku terverifikasi §1.D |
| **p02** | **Kerangka `text-lite`: dispatcher + dedupe/sort + RE2 replace + extract (email/URL/IPv4) + escape (`strconv.Quote`) + pemindai zero-width** | **351.262 B** | **100.925 B (98,6 KB)** | **OK — jauh di bawah target 450 KB; semua handler berfungsi saat dieksekusi** |
| p03 | `gofakeit/v7` v7.18.11 (impor penuh) | 4.238.227 B | 851.645 B (831,7 KB) | **DITOLAK — menembus hard gate 550 KB sendirian** (kompilasi & jalan, tetapi terlalu besar) |

Catatan metodologi (kejujuran pengukuran): probe p02 adalah **kerangka dengan handler representatif yang benar-benar dieksekusi** (dedupe-sort, extract, zw-scan diuji dari Node), bukan modul produksi penuh — modul produksi akan lebih besar (protokol JSON manual + handler lengkap #73/#74/#83/#85). Margin ke target 450 KB adalah ~351 KB pada kerangka; aturan *size probe first* di §3.B tetap mengikat. Berbeda dengan kekhawatiran riset, tabel Unicode TinyGo **tidak** tertinggal di 15: artefak probe melaporkan `unicode.Version = 17.0.0`, sama dengan Go 1.27.4 (TinyGo lokal dibangun di atas Go 1.27.4).

**Pembagian engine (final):**

1. **Tier 1 — `text-lite.<hash>.wasm` (TinyGo 0.45.0):** #73 (mode code point), #74 (mode RE2), #83, #85. **Target Brotli ≤450 KB, hard gate 550 KB** (sama seperti `sec-lite`/`crypto-lite`). Kerangka terukur 98,6 KB Brotli.
2. **Tier 3 — JS (API platform + lazy ESM):** #71, #72, #73 (mode collation/natural), #74 (mode JS, Worker), #75, #76, #77, #78, #79, #80, #81 (+ dataset UCD lazy ≈208 KB Brotli), #82, #84. Chunk lazy hanya dimuat di halaman tool-nya; beranda & katalog tetap 0-Wasm dan 0 chunk kategori ini.
3. **Tidak ada modul Go standar** dan tidak ada modul TinyGo kedua. Satu modul kecil yang terukur adalah seluruh kebutuhan Wasm kategori ini.

### B. Worker, kontrak & guardrail

- **Satu dedicated Web Worker FIFO** `text-lite-worker.ts` (pola `dev-lite-worker.ts`/`sec-lite-worker.ts`): antrean FIFO + *stale-job discard* + *adaptive debounce* + batas keras input **25 MB**. Mode JS #74 memakai pola `regex-worker.ts` yang sudah ada (Worker terpisah dengan timeout + pembatalan). Counting #71 untuk dokumen besar berjalan di JS Worker per chunk — tidak pernah di main thread per keystroke.
- **Kontrak terstandar** (cerminan kategori lain): `TextRequest { action: string, inputBytes?: Uint8Array, optionsJson: string }` → `TextResult { ok: boolean, data?: Uint8Array, mimeType?: string, error?: { code: string, message: string } }`. Kode error dipin per tool, mis. `PATTERN_UNSUPPORTED_IN_RE2` (#74, dengan penjelasan fitur yang ditolak), `INVALID_REGEX` (#74), `INVALID_IP_CANDIDATE` tidak dipakai — kandidat yang ditolak #83 adalah *laporan*, bukan error.
- **Dilarang `encoding/json` dan `fmt` di tool TinyGo** (aturan repo) — parsing JSON manual seperti modul lain. Perhatian khusus kategori ini: halaman dukungan TinyGo (dibaca langsung, §6.A) mencatat `regexp`, `sort`, `strings`, `slices`, `strconv`, `net/netip` sebagai **importable tetapi TIDAK lulus tes penuh** di TinyGo — maka setiap handler `text-lite` wajib diuji perilakunya dari Node terhadap vektor yang sama dengan yang akan dipakai pengguna (pola kategori lain), bukan diasumsikan benar karena terkompilasi. Probe p01/p02 sudah membuktikan fungsi-fungsi yang dipakai kategori ini bekerja; fungsi lain di paket yang sama tidak otomatis terbukti.
- **CSP: tidak ada origin eksternal baru.** Semua pemrosesan lokal; pustaka JS (`@faker-js/faker`, `slugify`, `transliteration`, `string-width`) di-*bundle* sebagai chunk ESM lazy same-origin; dataset UCD #81 adalah aset same-origin. Tidak ada perubahan `public/_headers` untuk kategori ini.
- **Beranda & katalog tetap 0-Wasm.** `text-lite.wasm` hanya dimuat saat pengguna membuka #73/#74/#83/#85.
- **Gate ukuran di `tool.json`** (`brotliTargetKB: 450`, `brotliGateKB: 550`), ditegakkan `scripts/build-wasm.mjs`. **Aturan *size probe first* (mengikat, pelajaran DEV-4/SEC-3/CRY-3):** kerangka modul produksi (dispatcher + satu handler per tool) dibangun dan diukur **dahulu**; bila gate gagal, **STOP + eskalasi ke pemilik** — jangan melonggarkan gate atau membuang fitur diam-diam.
- **Dataset UCD #81 di-vendor saat build** dari `unicode.org/Public/18.0.0/ucd/` dengan **asersi hash + jumlah entri saat build** (pola asersi dataset yang sudah dipakai repo). Pembaruan versi dataset adalah keputusan eksplisit (§7.4), bukan otomatis.
- **Struktur direktori (mengikuti pola kategori lain):**
  - `wasm/tools/text-lite/` (entrypoint `main.go`, `tool.json`)
  - `wasm/pkg/textlite/` (handler #73, #74-RE2, #83, #85)
  - `src/workers/text-lite-worker.ts`
  - `src/lib/text-pipeline/` (`types.ts`, `client.ts`, `workspace.ts`)
  - `src/components/text/` (editor bersama berbasis `CodePane`, panel statistik, penampil diff temuan)
  - `src/data/ucd/` (dataset #81 hasil vendor + manifes versi)
  - Registry: 15 entri `src/content/tools/*.json` + 15 pasangan `TOOL_GRADIENTS` berbeda + entri `CATEGORY_INTROS` (slug `manipulasi-teks-penulisan`).

### C. Strategi pengujian & quality gates (wajib lolos sebelum selesai)

- **Tes Go + TinyGo (Node)** untuk semua handler `text-lite` dengan vektor: dedupe/sort (termasuk CRLF, NFC/NFD, baris kosong terakhir), RE2 replace (termasuk penolakan lookahead/backreference dan template `$1`/`${1}x`/`$&`), extract (kandidat sah + jebakan `file@2x.png`, `010.0.0.1`, `::ffff:192.0.2.1`, URL dengan tanda baca penutup), escape (vektor per target/dialek, termasuk `O''Brien` dan perbedaan `strconv.Quote` vs JSON).
- **Tes Node** untuk logika JS: segmentasi #71 (vektor UAX #29 dasar + kasus Mr. Smith sebagai *known limitation* yang teruji), pemisah kata #72 (golden-test akronim/digit/non-Latin), slug tiga mode, dataset kurasi #80 (daftar code point terkunci + contoh tiga tingkat), dataset #81 (jumlah rentang + nama algoritmik Hangul/CJK), padding #84 (kasus CJK/emoji/combining), generator #75 (determinisme seed + Preset Aman memaksa domain/IP dokumentasi).
- **Build hijau** (`npm run build`, termasuk `build:wasm` + gate Brotli), **CDP smoke** lewat jalur UI asli per tool: 0 *console error*, 0 *external request*, beranda 0-Wasm.
- **Uji teks besar:** fixture 100k baris untuk #73/#74/#83 dan dokumen ±1 MB untuk #71 — waktu proses dicatat (bukan diasumsikan) dan ambang peringatan ukuran lunak di UI disetel dari pengukuran itu.
- **Uji anti-self-XSS:** payload `<img onerror>` pada input semua tool → tidak ada eksekusi; temuan #80/#81 dirender sebagai teks (pola render aman kategori lain).

---

## 4. Resolusi Overlap dengan Tool yang Sudah Live

Prinsipnya sama dengan Kategori 4: tool yang sudah live tidak diduplikasi; tool Kategori 5 melakukan hal yang **berbeda**, dan halaman-halamannya saling menautkan. Semua tool pembanding di bawah diverifikasi dari registry repo (`src/content/tools/*.json`) saat spek ini ditulis.

### A. #74 Find & Replace Massal vs #47 Regex Tester & Debugger

#47 (live, Kategori 3, `regex-tester`): mesin ganda dev-lite RE2 + JS regex worker, dengan penyorot match, tabel capture group, cheatsheet — **dan mode replace sebagai pratinjau** di dalam tester (terverifikasi dari komponennya: "Mode Replace — ganti match dengan pola pengganti", panel "Pratinjau replace").

| Aspek | #74 (Kategori 5) — PRODUKSI | #47 (Kategori 3) — EKSPLORASI |
| :--- | :--- | :--- |
| **Pertanyaan yang dijawab** | "Terapkan pola + pengganti ini ke seluruh dokumen saya" | "Apa yang pola ini cocokkan, dan mengapa?" |
| **Input** | Dokumen besar (hingga 25 MB) + pola + template | Teks uji kecil + pola |
| **Output utama** | Teks hasil utuh (salin/unduh) + jumlah penggantian | Penyorotan match, tabel grup, penjelasan, pratinjau replace |
| **Mode literal** | Ya (tanpa regex) | Tidak (selalu regex) |
| **Mesin RE2** | Handler baru di `text-lite` | Handler `regex-re2` di `dev-lite` (tidak diubah) |
| **Mesin JS** | Worker pola `regex-worker.ts` + timeout/batal | `regex-worker.ts` yang sama |

Aturan implementasi: #74 **dilarang** menambahkan penjelasan grup/cheatsheet (itu #47) dan #47 tidak diubah. Halaman #74 menautkan "Debug pola ini di #47"; halaman #47 menautkan "Terapkan ke dokumen besar di #74" (tautan ditambahkan saat adaptasi, mengikuti pola tautan silang Kategori 4).

### B. #80 Detektor Invisible vs #81 Unicode Inspector

| Aspek | #80 — BEROPINI & BERTINDAK | #81 — NETRAL & EKSPLORATIF |
| :--- | :--- | :--- |
| **Pertanyaan yang dijawab** | "Karakter tak terlihat apa yang berbahaya/harus dibersihkan di teks ini?" | "Properti apa yang dimiliki setiap karakter ini?" |
| **Penilaian** | Ya — tiga tingkat tindakan, temuan keamanan | Tidak ada — hanya fakta properti |
| **Tindakan** | Membersihkan (dengan diff + persetujuan per kelompok) | Tidak mengubah teks; menyalin representasi |
| **Dataset** | Kurasi kebijakan (~40 code point/rentang) | UCD 18.0.0 lengkap (nama/blok/skrip) |
| **Contoh U+200D (ZWJ)** | "Jangan hapus — fungsional (emoji)" | "ZERO WIDTH JOINER, Cf, blok General Punctuation" |

Aturan implementasi: **jangan digabung.** Menggabung menghasilkan tool yang terlalu padat untuk tugas pembersihan cepat, dan mencampur penilaian dengan fakta. Keduanya saling menautkan ("Periksa karakter ini di #81" / "Periksa risiko invisible di #80").

### C. #84 Tabel Markdown vs #53 Markdown Live Editor & #35 Markdown to PDF

#53 (live, `markdown-editor`): editor dokumen Markdown dengan pratinjau HTML GFM tersanitasi + ekspor `.html`. #35 (live, `markdown-to-pdf`): dokumen Markdown → PDF vektor via dialog cetak. #84 **menghasilkan sumber tabel** (dan konversi CSV/JSON/HTML dari tabel itu) — ia tidak me-render dokumen dan tidak mencetak PDF. Pratinjau #84 dibatasi pada render satu tabel untuk memeriksa hasil. Aturan: #84 dilarang menambahkan editor dokumen/pratinjau dokumen penuh; halaman #84 menautkan #53 untuk menulis dokumen dan #35 untuk mencetaknya.

### D. #85 String Escape vs #52 HTML Entities, #51 URL Encoder & #36 JSON Formatter

Tiga tool live menyentuh wilayah escape, dan #85 harus memotong wilayahnya dengan tegas:

| Fungsi | Pemilik | Catatan |
| :--- | :--- | :--- |
| Encode/decode **HTML entities** (named/numeric, codec dua arah) | **#52** (`html-entities`, dev-lite) | #85 **tidak** menawarkan target HTML; menautkan ke #52 |
| Encode/decode **URL** + query builder | **#51** (`url-encoder`, JS) | #85 **tidak** menawarkan target URL; menautkan ke #51 |
| Format/validasi/minify **dokumen JSON** | **#36** (`json-format`, dev-lite) | #85 target JSON hanya meng-escape **string mentah menjadi literal string JSON** (dan sebaliknya) — operasi berbeda; #85 dilarang menawarkan format/validasi dokumen |
| Escape literal untuk **SQL (per dialek), Go, JavaScript, XML**, dan literal-string JSON | **#85** | Wilayah yang tidak dimiliki tool lain |

### E. #83 Ekstraktor vs #158 PII / Secret Redactor

#158 (live, Kategori 12, `pii-redact`, sec-lite) **menyamarkan** email/IP/telepon/dll. **di tempat** pada log/config dan menghasilkan teks teredaksi + laporan. #83 **mengekstrak** (menemukan, memvalidasi, mendaftar, menyalin hasil) untuk dipakai ulang — ia tidak menyamarkan apa pun dan tidak menghasilkan teks teredaksi. Aturan: #83 dilarang menambahkan mode redaksi; #83 menautkan #158 ("Samarkan temuan ini di log dengan #158") dan sebaliknya.

---

## 5. Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada korpus lama rentan melakukan kesalahan pada titik-titik berikut. Semua poin ini berstatus **wajib dipatuhi**; yang bertanda *(terverifikasi empiris)* dibuktikan dengan probe yang dieksekusi pada 7 Des 2026 (§6.A).

### Jebakan 1: Membalik string per code unit / code point MERUSAK teks!

Membalik per code unit UTF-16 memecah surrogate pair (😀 `D83D DE00` menjadi urutan tak valid); membalik per code point tetap memecah klaster: emoji ZWJ 👨‍👩‍👧‍👦 menjadi komponen terbalik, pasangan Regional Indicator tertukar menjadi bendera lain, dan combining mark berpindah menempel ke karakter yang salah. Satu-satunya unit pembalikan yang benar untuk #82 adalah **grapheme cluster** (`Intl.Segmenter`). Jangan pernah menulis `s.split('').reverse()` atau `[...s].reverse()` untuk mode utama.

### Jebakan 2: NFC ≠ NFD — dedupe & counting gagal diam-diam!

`é` sebagai U+00E9 (NFC, 1 code point) vs `e` + U+0301 (NFD, 2 code point) adalah teks yang *tampak sama* tetapi berbeda byte, berbeda hitungan, dan tidak sama bagi dedupe/hash. Aturan: tawarkan normalisasi NFC **eksplisit** sebelum counting/dedupe (#71/#73) dan labeli; **jangan** menormalisasi diam-diam pada tool forensik (#80/#81).

### Jebakan 3: `ß` di Go TIDAK menjadi `SS` — #72 dilarang memakai Go! *(terverifikasi empiris)*

Probe p01: `strings.ToUpper("straße")` di TinyGo menghasilkan `STRAßE` (ß tidak berubah sama sekali); JS menghasilkan `STRASSE`. Go memakai pemetaan *simple* per-rune; pemetaan *full* Unicode (ß→SS) hanya ada di JS. Jangan pernah memindahkan #72 ke Wasm "untuk performa".

### Jebakan 4: `İ` dan final sigma juga berbeda di Go! *(terverifikasi empiris)*

Probe p01 vs j01: `strings.ToLower("İ")` di Go = `i` (titik di atas hilang — hasil **salah**); JS = `i` + U+0307 (2 code point, benar). `strings.ToLower("ΟΔΟΣ")` di Go = `οδοσ` (sigma medial di akhir kata); JS = `οδος` (final sigma U+03C2, benar). Tailoring Turki (`i`→`İ`) hanya tersedia via `toLocaleUpperCase('tr')` di JS.

### Jebakan 5: Daftar kata-kecil title case AP/Chicago TIDAK terverifikasi — jangan mengklaimnya!

Stylebook primernya berbayar dan tidak dibuka. Daftar kata pengecualian pada mode Editorial #72 adalah **daftar milik tool** dan harus dilabeli demikian. Jangan pernah menulis "sesuai AP Stylebook" / "persis Chicago Manual of Style" di UI atau dokumentasi.

### Jebakan 6: ZWJ / ZWNJ / variation selector itu FUNGSIONAL — jangan pernah dibersihkan membabi buta!

Menghapus ZWJ membongkar emoji keluarga menjadi rangkaian orang terpisah; menghapus ZWNJ mengubah bentuk/arti teks Persia/Arab/Indic (mis. می‌خواهم); menghapus VS16 mengubah ✈️ menjadi presentasi teks. #80 wajib mengikuti tiga tingkat tindakan di §2 #80. Preset "hapus semua invisible" **dilarang** menjadi default — dan sebaiknya tidak ada sama sekali.

### Jebakan 7: U+180E BUKAN whitespace! *(terverifikasi empiris)*

U+180E (Mongolian Vowel Separator) berubah status di **Unicode 6.3**: dari Zs (White_Space) menjadi Cf (Format). Probe p01: `unicode.IsSpace(U+180E) = false` di Go 1.27/TinyGo; JS modern juga tidak menganggapnya `\s`. Jangan pernah memasukkannya ke daftar spasi #78 berdasarkan tabel lama. Sebaliknya U+200B (ZWSP) juga bukan White_Space — ia wilayah #80, bukan #78.

### Jebakan 8: RE2 TIDAK mendukung lookahead / backreference / atomic grouping! *(terverifikasi empiris)*

Probe p01 (TinyGo/RE2): `(?=abc)` → error `invalid or unsupported Perl syntax: (?=`; `(a)\1` → error `invalid escape sequence: \1`. Ini disengaja (jaminan linear-time). #74 mode RE2 wajib menolak pola-pola ini dengan pesan yang menjelaskan *engine berbeda* dan menyarankan mode JS — jangan tampilkan error mentah, dan jangan pernah "memperbaiki" pola pengguna secara diam-diam.

### Jebakan 9: Sintaks substitusi `$` berbeda antar engine! *(terverifikasi empiris)*

JS `replace`: `$1…$99`, `$<name>`, `$&` (seluruh match), `` $` `` (sebelum match), `$'` (sesudah match), `$$`. Go `Expand`: `$1`, `${name}`, `${1}` — probe p01 membuktikan **`$&` keluar literal `[$&]`, tidak diperluas**, dan tidak ada `` $` ``/`$'`. Nama/angka yang diikuti huruf wajib dikurung (`${1}x`). Cheatsheet substitusi di UI #74 **wajib berganti mengikuti engine yang aktif**.

### Jebakan 10: Regex JS di main thread tanpa batas = tab membeku (ReDoS)!

Pola bersarang seperti `(a+)+$` pada input yang tepat menyebabkan backtracking katastrofik. Pada platform client-side ini dampaknya DoS-diri (tab înghețat), tetap tidak dapat diterima. Aturan: regex JS pengguna **hanya** berjalan di Worker dengan timeout + tombol batal (#74 mode JS, pola `regex-worker.ts`); jangan pernah menjalankan pola pengguna di main thread tanpa batas waktu.

### Jebakan 11: Slug non-Latin: WordPress TIDAK mentransliterasi — dan NFKD membuang huruf!

Perilaku terverifikasi (dokumentasi WordPress `sanitize_title()`): non-Latin **dipertahankan dan di-percent-encode** (judul Tionghoa → slug `%e5%8c%97…`), bukan ditransliterasi. Dan dekomposisi NFKD tidak mengurai `ø`, `ß`, `đ` — mode NFKD murni akan **menghapus** huruf-huruf itu. #76 wajib menawarkan tiga mode terpisah (§2 #76); jangan pernah menyajikan satu fungsi slugify generik sebagai "benar untuk semua bahasa".

### Jebakan 12: Go stdlib TIDAK punya nama karakter dan TIDAK punya blok! *(terverifikasi)*

Indeks API paket `unicode` Go 1.27.4 diperiksa lengkap (`go doc unicode`): yang ada `Categories`, `Scripts`, `Properties`, `CaseRanges`, `IsXxx`, `In`, `SimpleFold`. **Tidak ada** fungsi nama, **tidak ada** tabel blok, tidak ada bidi class, tidak ada East Asian Width. Jangan pernah menulis kode Go yang "mencari nama karakter di stdlib" — nama/blok untuk #81 datang dari dataset UCD yang di-vendor (§2 #81).

### Jebakan 13: Di TinyGo, "importable" ≠ "lulus tes"! *(terverifikasi dari tinygo.org)*

Tabel resmi TinyGo (dibaca langsung): `unicode` ✔/✔ dan `unicode/utf8` ✔/✔, tetapi `regexp` ✔/✗, `regexp/syntax` ✔/✔, `sort` ✔/✗, `strings` ✔/✗, `slices` ✔/✗, `strconv` ✔/✗, `net/netip` ✔/✗ — importable tetapi **tidak lulus tes penuh**. Aturan: setiap fungsi yang dipakai handler `text-lite` wajib dibuktikan dengan tes perilaku dari Node (probe p01/p02 sudah membuktikan fungsi-fungsi kategori ini); jangan mengasumsikan fungsi lain dari paket yang sama benar.

### Jebakan 14: gofakeit menembus gate ukuran; data Faker bisa kebetulan nyata!

Probe p03: `gofakeit/v7` v7.18.11 terkompilasi & berjalan di TinyGo, tetapi Wasm-nya **831,7 KB Brotli** — jangan pernah mengimpornya untuk #75. Sebaliknya Faker JS juga bukan tanpa risiko: Faker sendiri memperingatkan data realistisnya **bisa kebetulan milik orang nyata**. #75 wajib Preset Aman (email RFC 2606, IP RFC 5737) sebagai default. Dan **jangan pernah mengarang rentang nomor telepon fiktif Indonesia** — rentang resmi +62 UNVERIFIED (§6.B).

### Jebakan 15: `strconv.Quote` BUKAN escape JSON!

`strconv.Quote` menghasilkan literal **sintaks Go** (meng-escape non-printable sebagai `\x`/`\u`/`\U` ala Go dan meng-escape karakter yang tidak perlu di-escape JSON); JSON (RFC 8259 §7) hanya mewajibkan `"` , `\`, dan kontrol U+0000–U+001F. Target JSON #85 ditulis tangan mengikuti RFC. Terkait: Go **tidak** mengenal `\u{…}` (itu JS/Rust) — Go memakai `\uXXXX`/`\UXXXXXXXX`.

### Jebakan 16: Jangan mengklaim "Unicode 18" untuk hasil Wasm/JS!

Standar terbaru memang 18.0.0, tetapi tabel Go 1.27.4 **dan** artefak TinyGo 0.45.0 adalah **17.0.0** (probe p01), dan `Intl.*` mengikuti ICU **browser pengguna** (berbeda-beda per perangkat). Satu-satunya tempat klaim "Unicode 18.0.0" sah di kategori ini adalah label dataset #81. Hasil collation #73 dan segmentasi #71 dapat berbeda antar browser — labeli metodenya, jangan samarkan.

### Jebakan 17: Segmentasi kalimat TIDAK tahu singkatan! *(terverifikasi empiris)*

Probe j01 (Node/ICU): `"Mr. Smith went home. He slept."` terpecah menjadi **3 segmen** — UAX #29 tidak punya daftar singkatan. #71 wajib menampilkan batas ini sebagai catatan metode. Hal yang sama berlaku untuk kata Thai/Lao/Khmer dan CJK: segmentasi kata bersifat heuristik engine (tanpa kamus), bukan kebenaran leksikal — untuk CJK tampilkan juga hitungan grapheme.

### Jebakan 18: Unescape berantai & SQL tanpa dialek adalah bug!

`%2520` yang di-unescape dua kali menjadi spasi — unescape #85 selalu **satu lapis per klik** dengan peringatan bila masih ada sisa escape. Dan tidak ada "SQL escape" tunggal: backslash adalah escape di MySQL default tetapi literal di PostgreSQL string biasa dan SQL standar. #85 tanpa pemilih dialek yang dipilih pengguna adalah tool yang salah secara desain. Escaping manual juga **bukan** pengganti parameterized query — peringatan itu bagian dari UI, bukan catatan kaki spek ini saja.

### Jebakan 19: CRLF, BOM, dan baris kosong terakhir merusak semua tool baris!

`split('\n')` pada teks CRLF menyisakan `\r`: `abc\r` ≠ `abc` bagi dedupe dan sort. BOM U+FEFF di awal membuat hitungan karakter +1 dan mengotori kata pertama. Trailing newline di akhir berkas **bukan** baris kosong ekstra. Semua tool baris (#73/#74/#78/#79) wajib menormalisasi line-ending sebagai langkah eksplisit yang terlihat di UI, mendeteksi BOM, dan menangani baris terakhir dengan benar.

### Jebakan 20: Audio Morse wajib dari gestur pengguna!

`AudioContext` yang dibuat sebelum gestur pengguna berstatus `suspended` (kebijakan autoplay browser) — buat/`resume()` konteks **di dalam handler klik** tombol Putar #77. Timing mengikuti PARIS: 1 unit = `1200/WPM` ms (20 WPM → 60 ms); Farnsworth adalah praktik ARRL, bukan bagian M.1677-1 — jangan campur keduanya tanpa label.

---

## 6. Lampiran Verifikasi

### A. Metode & tanggal

Seluruh klaim di dokumen ini diverifikasi **7 Desember 2026** dengan metode berikut. "Go list" = `go list -m -versions` di modul scratch (`GOTMPDIR="$HOME/.cache/go-tmp"`). "Probe TinyGo" = `tinygo build -target=wasm -no-debug -opt=z` (TinyGo 0.45.0, Go 1.27.4) yang **dieksekusi di Node 24** dengan glue `wasm_exec.js` TinyGo — pola runner yang sama dengan tes Node repo. "Probe JS (j01)" = Node 24 (ICU bawaan, keluarga engine yang sama dengan browser modern).

| Klaim | Metode verifikasi | Tanggal |
| :--- | :--- | :--- |
| Go 1.27.4, TinyGo 0.45.0 (LLVM 22.1.4, memakai Go 1.27.4) | `go version`, `tinygo version` | 7 Des 2026 |
| Unicode **18.0.0** rilis **16 September 2026**; 17.0.0 rilis 9 September 2025 | Halaman resmi unicode.org *History of Release and Publication Dates* (dibaca langsung) | 7 Des 2026 |
| Go 1.27.4: `unicode.Version = "17.0.0"` | `go doc unicode.Version` | 7 Des 2026 |
| **TinyGo 0.45.0: `unicode.Version = "17.0.0"` pada artefak Wasm** (bukan 15 seperti dikhawatirkan riset) | Probe p01 dieksekusi di Node | 7 Des 2026 |
| Go stdlib `unicode`: `Categories`, `Scripts`, `Properties`, `CaseRanges` ada; **nama karakter TIDAK ada, blok TIDAK ada** | `go doc unicode` (indeks lengkap diperiksa + grep `block\|name` kosong) | 7 Des 2026 |
| Dukungan TinyGo: `unicode` ✔/✔, `utf8` ✔/✔, `regexp` ✔ importable/✗ tes, `regexp/syntax` ✔/✔, `sort` ✔/✗, `strings` ✔/✗, `slices` ✔/✗, `strconv` ✔/✗, `net/netip` ✔/✗ | Halaman resmi tinygo.org *Packages supported by TinyGo* (dibaca langsung) | 7 Des 2026 |
| Perilaku Go/TinyGo (probe p01, dieksekusi): `ToUpper("straße")="STRAßE"`, `ToLower("İ")="i"`, `ToLower("ΟΔΟΣ")="οδοσ"`, `IsSpace(U+180E)=false`, `IsSpace(U+200B)=false`, error lookahead `invalid or unsupported Perl syntax: (?=`, error backreference `invalid escape sequence: \1`, `$1` & `${1}x` diperluas, **`$&` literal**, `netip` menolak `010.0.0.1` (leading zero) & menerima `::ffff:192.0.2.1`, `sort.Strings` = urutan code unit (`1,10,2,Zebra,apple`) | Probe p01 (361.043 B mentah / 101,1 KB Brotli) dieksekusi di Node | 7 Des 2026 |
| Perilaku JS (probe j01, Node/ICU): `toUpperCase("straße")="STRASSE"`, `toLowerCase("İ")` = `i`+U+0307 (2 cp), `toLowerCase("ΟΔΟΣ")="οδος"` (final sigma), `toLocaleUpperCase('tr')`: `i`→`İ`; Segmenter `word` (id) menghitung 4 kata-like pada contoh; grapheme keluarga ZWJ = 1; kalimat "Mr. Smith…" = 3 segmen; Collator `numeric:true` → `1,2,10` | Node 24 dieksekusi langsung | 7 Des 2026 |
| Intl.Segmenter **Baseline Widely Available sejak 16 Oktober 2026** (Chrome 87 / 17 Nov 2020, Safari 14.1 / 26 Apr 2021, Firefox 125 / 16 Apr 2024) | Halaman resmi web-platform-dx *Web Features Explorer* (dibaca langsung) | 7 Des 2026 |
| Kerangka `text-lite` (dispatcher + 5 keluarga handler) berfungsi & terukur | Probe p02 dieksekusi di Node: **351.262 B mentah / 100.925 B Brotli q11 (98,6 KB)**; dedupe-sort, extract, zw-scan diuji | 7 Des 2026 |
| `gofakeit/v7` terbaru **v7.18.11**; terkompilasi & berjalan di TinyGo; ukuran menolaknya | `go list -m -versions` + probe p03 dieksekusi: **4.238.227 B mentah / 851.645 B Brotli (831,7 KB)** | 7 Des 2026 |
| `mattn/go-runewidth` terbaru **v0.0.31** (tidak dipakai) | `go list -m -versions` | 7 Des 2026 |
| `@faker-js/faker` **10.6.0**; locale `id_ID` ada di paket terbitan; `faker.seed()` ada (contoh `randomizer.seed(42)` di `.d.ts`); chunk data `id_ID` **65.224 B mentah / 23.022 B Brotli q11** | `npm view` + `npm pack` + inspeksi tarball + Brotli q11 | 7 Des 2026 |
| `slugify` **1.6.9** (1 Apr 2026); charmap + locale (`de`: ß→ss, ä→ae, ö→oe); opsi `strict`/`lower`/`locale`; `extend()` | `npm view` + baca sumber terbitan dari tarball | 7 Des 2026 |
| `string-width` **9.0.0** (koreksi atas riset "8.x"); dependensi `get-east-asian-width` ^1.7.0 + `strip-ansi` ^7.2.0; `get-east-asian-width` 1.7.0 | `npm view` | 7 Des 2026 |
| `transliteration` **2.7.0**; paket 2.569.484 B | `npm view` | 7 Des 2026 |
| `graphemer` 1.4.0; repo GitHub **diarsipkan** (`archived: true`, push terakhir 2022-09-19) | `npm view` + GitHub API | 7 Des 2026 |
| `codemirror` **6.0.2**; `@codemirror/view` **6.44.2** (koreksi atas riset 6.43.9) | `npm view` | 7 Des 2026 |
| UCD **18.0.0** diunduh & diukur: UnicodeData.txt 2.243.593 B → **206.960 B Brotli q11**; Blocks.txt 11.906 B → 3.731 B; Scripts.txt 196.089 B → 37.094 B; DerivedCoreProperties.txt 1.159.889 B → 77.586 B; TSV nama ringkas (41.341 baris) 1.339.436 B → **167.574 B Brotli q11** | Unduh dari `unicode.org/Public/18.0.0/ucd/` + kompresi Brotli q11 | 7 Des 2026 |
| Brysbaert (2019): 190 studi / 18.573 partisipan; **238 wpm non-fiksi, 260 wpm fiksi**; oral **183 wpm** (77 studi / 5.965 partisipan) | Abstrak paper dibaca langsung (teks penuh jurnal, *J. Memory and Language* 109:104047) | 7 Des 2026 |
| WHATWG `entities.json`: **2.231 entri**; **106 tanpa `;`** (legacy); 2.125 dengan `;`; berkas 145.897 B → 14.070 B Brotli q11 | Unduh `html.spec.whatwg.org/entities.json` + hitung programatik | 7 Des 2026 |
| Properti `White_Space` = tepat **25 code point** (UCD 18.0.0) | Unduh `PropList.txt` 18.0.0 + hitung rentang programatik | 7 Des 2026 |
| Pola email WHATWG `type=email` adalah *willful violation* terhadap RFC 5322 (teks standar) | Halaman HTML Standard (`input.html`) diunduh; konteks + pola diekstrak | 7 Des 2026 |
| Tool pembanding §4: #47 punya mode replace pratinjau; #52 HTML entities (dev-lite); #51 URL encoder (JS); #53 Markdown editor (marked+DOMPurify); #35 Markdown→PDF; #36 JSON formatter (dev-lite); #158 PII redactor (sec-lite) | Registry `src/content/tools/*.json` + inspeksi komponen (`RegexTesterTool.astro`, `HtmlEntitiesTool.astro`) | 7 Des 2026 |

### B. Daftar UNVERIFIED (tidak boleh dikutip sebagai fakta)

| Butir | Status | Yang akan menyelesaikannya |
| :--- | :--- | :--- |
| Kecepatan baca **dewasa Bahasa Indonesia** (wpm) dari studi representatif / meta-analisis | **Tidak ditemukan.** Riset hanya menemukan studi anak sekolah dasar (90–139 kpm pada anak kelas III–V, kriteria sekolah) — tidak dapat digeneralisasi ke dewasa. | Studi primer dewasa Indonesia bila suatu saat ada. Sampai itu, #71 memakai default Brysbaert berlabel jujur (§7.2). |
| Daftar kata-pengecualian **persis** AP / Chicago untuk title case | **Tidak dibuka** (stylebook berbayar). | Membaca stylebook primer; sampai itu daftar mode Editorial adalah daftar milik tool (§5.5). |
| Jumlah persis tanda baca/prosign dalam tabel **ITU-R M.1677-1** | **Tidak dihitung dari PDF ITU baris per baris.** Tabel huruf/angka/É konsisten antar implementasi yang mengutip M.1677-1. | Membaca PDF resmi ITU sebelum ada klaim hitungan di UI #77. |
| Kompatibilitas TinyGo `golang.org/x/text/collate` | **Tidak diprobe** (dan tidak dibutuhkan — collation diputuskan JS). | Probe TinyGo bila suatu saat ada alasan memindahkan collation ke Wasm. |
| Ukuran total graf chunk impor per-locale `@faker-js/faker` pada build Astro nyata (inti + fallback `en` + data `id_ID`) | **Sebagian terukur:** chunk data `id_ID` saja 23,0 KB Brotli; total graf belum diukur karena bergantung bundler. | Ukur dari `dist` pada tahap implementasi; catat sebagai angka chunk #75. |
| Rentang nomor telepon fiktif resmi Indonesia (+62) | **Tidak ditemukan** sumber regulator/operator yang menyatakannya. | Jangan mengarang; Preset Aman #75 tidak mencakup telepon Indonesia. |
| Status Intl.Segmenter di Opera / Samsung Internet dari sumber primer | **Tidak dibuka.** Inti Chrome/Firefox/Safari terkonfirmasi Widely Available. | BCD MDN per-browser minor bila dibutuhkan. |
| Ukuran modul `text-lite` **produksi penuh** | **Belum terukur** — yang terukur adalah kerangka representatif (98,6 KB Brotli, probe p02). | Aturan *size probe first* §3.B pada tahap implementasi; gate tidak dilonggarkan bila ternyata lebih besar. |
| Output persis per pustaka (lodash `words`, change-case) untuk pemecahan akronim | **Konvensi transisi terkonfirmasi; output per pustaka tidak dijalankan satu per satu.** | Golden-test implementasi sendiri di repo (#72) — perilaku dikunci oleh tes kita, bukan oleh klaim pustaka lain. |
| Perilaku runtime handler `text-lite` di luar fungsi yang diprobe (fungsi lain di `regexp`/`sort`/`strings`/`strconv`/`netip`) | **Tidak diasumsikan.** Paket-paket itu tidak lulus tes penuh di TinyGo (§5.13). | Tes perilaku per handler pada tahap implementasi (§3.C). |

---

## 7. Keputusan Terbuka untuk Pemilik

1. **Pembagian engine: satu modul TinyGo kecil + mayoritas JS.** Master plan menebak TinyGo untuk #73, #74, #75, #77, #80, #81, #83, #85. Bukti membantah empat tebakan penuh (#75: gofakeit 831,7 KB Brotli; #77: WebAudio hanya di JS; #80: dataset+DOM; #81: Go tanpa nama/blok) dan mengubah dua menjadi hybrid (#73: collation hanya di JS; #74: dua semantik regex). Hanya #83 dan #85 yang TinyGo murni. Keputusan yang diminta: **setujui perubahan kolom engine master plan** untuk tool-tool tersebut (perubahan master plan sendiri dilakukan pada tahap adaptasi, bukan di dokumen ini).
2. **Default kecepatan baca #71 untuk UI Bahasa Indonesia.** Tidak ada angka dewasa Indonesia dari sumber primer (§6.B). Usulan spek: default **238 wpm berlabel "dewasa, Bahasa Inggris, non-fiksi — Brysbaert 2019"** + slider 100–400 + preset fiksi/bicara. Alternatifnya: default konvensi produk (mis. 200 wpm) yang dilabeli sebagai konvensi, bukan sains. Keputusan yang diminta: **pilih salah satu** — yang tidak boleh adalah angka tanpa label sumber.
3. **Cakupan locale Faker #75.** v1 memakai `id_ID` (+ fallback `en` bawaan Faker). Chunk data `id_ID` terukur kecil (23,0 KB Brotli), tetapi total graf chunk build nyata belum terukur (§6.B) dan menambah locale lain akan menambah chunk per locale. Keputusan yang diminta: **setujui v1 = id_ID + en saja**; locale tambahan ditunda sampai ada permintaan.
4. **Kebijakan versi dataset UCD #81.** Dataset dipin ke **18.0.0** (terukur ≈208 KB Brotli untuk nama+blok+skrip; lapisan Default_Ignorable +77,6 KB Brotli opsional). Keputusan yang diminta: **setujui pin 18.0.0 untuk v1** (pembaruan mengikuti rilis Unicode tahunan sebagai pekerjaan eksplisit, bukan otomatis) dan **putuskan apakah lapisan DerivedCoreProperties masuk v1** atau ditunda.
5. **Editor: `textarea` + `CodePane` (preseden repo), bukan CodeMirror 6.** Versi CM6 terverifikasi (`codemirror` 6.0.2, `@codemirror/view` 6.44.2) tetapi biaya bundle-nya tidak terbayar untuk tool kategori ini di v1. Keputusan yang diminta: **setujui preseden textarea** — atau minta CM6 bila pemilik menginginkan pengalaman editor yang lebih kaya (dengan biaya ukuran yang dicatat saat adaptasi).
6. **Pemotongan wilayah #85.** Target HTML diserahkan ke #52 dan target URL ke #51 (tautan silang dua arah), agar tidak ada dua codec untuk fungsi yang sama. Keputusan yang diminta: **setujui pemotongan ini** (§4.D).
7. **Handler RE2 #74 tinggal di modul baru `text-lite`, bukan menambah `dev-lite`.** Alasannya pemisahan rilis per kategori (preseden yang sama dengan duplikasi `crypto/x509` antara #67 dan #162 di Kategori 4). Keputusan yang diminta: **setujui penempatan ini**.
