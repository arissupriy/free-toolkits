# Plan — Kategori 5: Manipulasi Teks & Penulisan (#71–#85)

Spek: docs/concepts/kategori-5/spec.md · Delta: docs/plans/05-text-and-writing.md

Arsitektur (konsep §3, delta 05-05): SATU modul TinyGo
`text-lite` (TinyGo 0.45.0, Brotli ≤450 KB target / ≤550 KB
keras) — hanya #73 (mode code point), #74 (mode RE2), #83, #85;
HYBRID — #73 (JS collation/natural) dan #74 (JS RegExp Worker);
Tier-3 JS (API platform + chunk lazy same-origin) — #71, #72,
#75, #76, #77, #78, #79, #80, #81 (+ dataset UCD lazy), #82,
#84. TIDAK ADA modul Go standar dan tidak ada modul TinyGo
kedua. Kontrak: `src/lib/text-pipeline/types.ts` (`TextRequest`
/ `TextResult` + kode error yang dipin, mis.
`PATTERN_UNSUPPORTED_IN_RE2`, `INVALID_REGEX`).

Aturan yang mengikat semua sprint: 100% client-side, zero-upload,
zero backend; teks pengguna TIDAK PERNAH disimpan dan TIDAK
PERNAH di-log (tidak ada localStorage/IndexedDB/cookie/
console.log yang membawa isi teks); tidak ada telemetri; setiap
tool adalah workspace utuh (editor + hasil berdampingan,
statistik langsung, salin/unduh, contoh sekali klik), bukan
sekadar form; kejujuran metode di UI (definisi hitungan/mode
selalu dilabeli); tidak ada penghapusan membabi buta (preset
konservatif default, diff sebelum hapus); pemrosesan berat
selalu di Worker dengan debounce adaptif (80 ms / <100 KB,
250 ms / 100 KB–2 MB, tombol manual >2 MB) dan batas keras
input 25 MB; normalisasi CRLF→LF adalah langkah eksplisit yang
terlihat di UI + deteksi BOM (Jebakan 19). UI .astro + TS
(delta 05-02), editor `textarea` + `CodePane` (delta 05-10).

## Sprint TXT-1 — Fondasi text-lite & Ekstraktor + Escape
Tujuan: `text-lite.wasm` hidup end-to-end (TinyGo → worker →
UI) dengan 2 tool TinyGo murni, plus fondasi kontrak + komponen
teks bersama yang dipakai semua 15 tool.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool TXT-1):
- **PROBE UKURAN TEXT-LITE DULU (delta 05-06):** bangun modul
  kerangka produksi text-lite yang berisi dispatcher + satu
  handler per tool Wasm (dedupe/sort code point, RE2 replace,
  extract, escape), ukur mentah + Brotli vs gerbang (target
  ≤450 KB, keras ≤550 KB). **Bila gagal: STOP dan eskalasi ke
  pemilik — jangan naikkan gerbang sendiri, jangan pangkas
  fitur diam-diam.** (Probe p02 penulis konsep — 98,6 KB Brotli
  untuk kerangka representatif — adalah bukti awal; probe ini
  adalah pengukuran kerangka produksi yang pertama.)
- Verifikasi ulang versi TXT-1: tidak ada dependensi Go
  eksternal — semua stdlib Go 1.27.4 (`regexp`, `net/netip`,
  `strconv`, `strings`, `sort`); catat selisih dari konsep di
  delta 05 bila ada.
- `wasm/pkg/textlite/`: logika murni tanpa syscall/js —
  `extract_ops.go` (kandidat RE2 longgar → validator ketat:
  email struktur WHATWG, URL + `netip` untuk IPv4/IPv6),
  `escape_ops.go` (JSON ditulis tangan RFC 8259 §7, SQL per
  dialek, Go via `strconv`, JavaScript, XML) + `textlite_test.go`
  (vektor konsep §3.C untuk sprint ini).
- `wasm/tools/text-lite/`: `main.go` entrypoint TinyGo +
  `tool.json` (`compiler: "tinygo"`, `"domain": true`, gerbang
  Brotli — lihat delta 05-18).
- `scripts/build-wasm.mjs`: tambah asersi ukuran Brotli
  text-lite (target ≤450 KB, keras ≤550 KB; gagal build bila
  lewat).
- `src/workers/text-lite-worker.ts` (glue `wasm_exec_tinygo.js`,
  JANGAN campur dengan `wasm_exec_go.js` — tidak ada modul Go
  di kategori ini) + `src/lib/text-pipeline/` (types, client:
  lazy worker + antrean FIFO + stale-job discard + debounce
  adaptif, `workspace.ts`: normalisasi CRLF/BOM bersama) +
  `src/components/text/` (editor berbasis `CodePane`, panel
  statistik, penampil diff temuan — .astro + TS, tanpa React).
- Registry + shell: kategori baru "Manipulasi Teks &
  Penulisan" (slug otomatis `manipulasi-teks-penulisan`),
  gradien kategori di `src/lib/categories.ts` (pasangan
  `#0ea5e9 → #0891b2` untuk nama registri baru, delta 05-03) +
  `CATEGORY_INTROS` (2 paragraf), glyph flat + `TOOL_GRADIENTS`
  per tool baru (audit: 2 pasang TXT-1 berbeda dari semua
  pasangan lama), indeks search diperbarui.
- `docs/plans/MASTER-171-TOOLS.md`: kolom engine #73/#74 →
  Hybrid, #75/#77/#80/#81 → JS (delta 05-05) + catatan konsep
  di header seksi Kategori 5.

Alat:
- #83 Extract Emails, URLs, or IPs from Text (`extract-emails-urls-ips`) (pola dua tahap
  mengikat: kandidat RE2 longgar → validator ketat per tipe;
  email: struktur lokal ≤64/total ≤254 + pola WHATWG — bukan
  grammar RFC 5322 penuh; URL: protokol wajib vs opsional
  sebagai opsi eksplisit, IDN tampil Unicode + punycode,
  pangkas tanda baca penutup dengan aturan kurung seimbang,
  `new URL()`-ekuivalen sebagai validator di lapisan yang
  tepat; IPv4: oktet 0–255 + **tolak leading zero** via
  `netip`; IPv6: kandidat longgar → `netip.ParseAddr`,
  **dilarang regex tangan penuh**; panel "kandidat ditolak"
  dengan alasan — mis. `file@2x.png`, `010.0.0.1`; hasil per
  tipe: salin individual/semua, unduh `.txt`/`.csv`; tautan
  "Samarkan temuan ini di log dengan #158" — delta 05-11e;
  **tanpa mode redaksi**).
- #85 String Escape / Unescape (JSON, SQL, Go, JS) (`string-escape-unescape`) — judul
  registri mengikuti master plan; target: **JSON** (literal
  string, ditulis tangan RFC 8259 — **JANGAN** `strconv.Quote`
  untuk JSON, Jebakan 15), **SQL** (pemilih dialek WAJIB:
  Standard/MySQL/PostgreSQL/SQL Server/SQLite + peringatan
  parameterized query yang tidak bisa ditutup permanen),
  **Go** (`strconv.Quote`/`QuoteToASCII`/`Unquote` persis),
  **JavaScript** (gaya kutip `'…'`/`"…"`/template literal
  termasuk escape `` ` `` dan `${`), **XML** (5 entitas bawaan
  + numerik opsional); **TANPA target HTML** (tautan ke #52)
  dan **TANPA target URL** (tautan ke #51) — delta 05-11d;
  unescape tepat **satu lapis per klik** + peringatan bila
  hasil masih mengandung escape (Jebakan 18); contoh sekali
  klik per target yang menunjukkan jebakannya (`O'Brien` di
  Standard vs MySQL).

Kriteria terima TXT-1:
- `go test ./wasm/pkg/textlite/...` hijau, termasuk: extract —
  `file@2x.png` ditolak, `010.0.0.1` ditolak (leading zero),
  `::ffff:192.0.2.1` diterima, URL dengan tanda baca penutup
  terpangkas benar; escape — `O''Brien` (Standard) vs backslash
  (MySQL), vektor JSON berbeda dari output `strconv.Quote`
  pada kasus pembeda, unescape satu lapis (`%2520` → `%20`,
  bukan spasi).
- `tinygo test` textlite hijau + **tes perilaku dari Node**
  untuk setiap fungsi handler yang dipakai (Jebakan 13 —
  importable ≠ lulus tes); bila handler gagal di TinyGo,
  eskalasi (dicatat, bukan di-fork).
- Fixture teks besar: 100k baris untuk #83 — waktu proses
  **dicatat** (bukan diasumsikan) untuk menyetel ambang
  peringatan ukuran lunak (delta 05-16).
- `npm run build` hijau; text-lite Brotli ≤450 KB target
  (keras 550 KB); beranda & halaman kategori 0 wasm.
- Smoke browser per alat (2/2) lewat jalur UI asli: 0 console
  error, 0 request eksternal, 0 CSP violation; anti-self-XSS
  (payload `<img onerror>` di input → 0 eksekusi).
- Regresi: img 42/42, pdflib 17/17, search 14/14, devlite,
  seclite, cryptolite, cryptoheavy tetap hijau.
- Grep: `encoding/json`/`"fmt"` di `wasm/pkg/textlite/` = 0
  hasil; `gofakeit` di seluruh repo = 0 hasil.

## Sprint TXT-2 — Tool Hybrid: Baris & Find & Replace
Fondasi: `lines_ops.go` (dedupe keep-first/keep-last + sort
code point + pra-proses per baris: trim, abaikan kasus,
normalisasi NFC sebelum membandingkan) dan `replace_ops.go`
(RE2 replace + `Expand` `$1`/`${name}`) di `wasm/pkg/textlite/`
(+ tes); mode JS di `src/lib/text-pipeline/`: collation/natural
via `Intl.Collator` untuk #73; mode JavaScript #74 memakai
**pola** `regex-worker.ts` (Worker JS terpisah dengan timeout +
tombol batal — pola dipakai ulang, worker & handler #47 TIDAK
diubah, delta 05-12); perutean engine otomatis berdasarkan
mode dengan **label engine yang dipakai** selalu terlihat.
Alat: #73 Remove Duplicate Lines & Sort Lines (`remove-duplicate-lines`) (tiga rezim
terpisah berlabel jujur: **Code point** (Wasm, deterministik) /
**Bahasa** (JS `Intl.Collator` + sensitivity) / **Natural** (JS
`numeric: true`); dedupe first/last; statistik wajib: baris
masuk, unik, terbuang; contoh sekali klik yang menunjukkan
perbedaan ketiga rezim (`10, 2, 1, Zebra, apple, öland,
zebra`); catatan UI: hasil Bahasa/Natural dapat berbeda antar
browser, Code point tidak pernah), #74 Bulk Find & Replace (`find-and-replace`)
(Regex Support) (tiga mode berlabel engine: **RE2** (Wasm,
linear-time, tolak lookahead/lookbehind/backreference dengan
`PATTERN_UNSUPPORTED_IN_RE2` + pesan penjelasan — jangan
tampilkan error mentah), **JavaScript** (Worker, RegExp penuh
+ timeout/batal + peringatan ReDoS), **Literal**; cheatsheet
substitusi **berganti mengikuti engine** — JS `$1…$99`,
`$<name>`, `$&`, `` $` ``, `$'`, `$$` vs RE2 `$1`, `${name}`,
`${1}` dan `$&` TIDAK ada (Jebakan 9); laporan jumlah match +
penggantian + pratinjau match pertama; contoh lookahead yang
sengaja menunjukkan penolakan ramah di RE2 dan keberhasilan di
JS; tautan "Debug pola ini di #47" + **tambah tautan balik di
halaman #47** "Terapkan ke dokumen besar di #74" — delta
05-11a; **tanpa** penjelasan grup/cheatsheet regex umum).
Gerbang: `go test` + `tinygo test` + tes perilaku Node handler
sprint ini (dedupe dengan CRLF/NFC-vs-NFD/baris kosong
terakhir; sort code point menghasilkan `1,10,2,Zebra,apple`;
RE2 menolak `(?=…)` dan `\1`; `$&` keluar literal di RE2);
tes Node mode JS (Collator `numeric:true` → `1,2,10`;
substitusi JS `$&`/`` $` ``/`$'` diperluas; pola `(a+)+$`
di Worker ter-timeout/terbatalkan tanpa membekukan tab);
build hijau; text-lite Brotli diukur ulang ≤550 KB keras;
fixture 100k baris #73/#74 — waktu dicatat; smoke per alat
(2/2) + tautan silang #74↔#47 terverifikasi dua arah; regresi
penuh tetap hijau.

## Sprint TXT-3 — JS API Platform: Hitung, Case, Morse, Bersih, Daftar, Balik
Fondasi: TIDAK ada dependensi npm baru (semua API platform);
utilitas JS bersama di `src/lib/text-pipeline/` (segmentasi
`Intl.Segmenter`, pemisah kata #72 dengan golden-test, counting
per chunk di JS Worker untuk #71); komponen statistik langsung
di `src/components/text/`. Verifikasi di awal sprint: perilaku
`Intl.Segmenter`/`Collator` di Node (keluarga engine browser)
untuk vektor tes sprint ini.
Alat: #71 Word, Character, Sentence & Reading Time Counter (`word-counter`)
(segmentasi UAX #29 via `Intl.Segmenter` locale `id` default;
**empat hitungan karakter terpisah** — code unit UTF-16, code
point, grapheme, byte UTF-8; kata/kalimat/paragraf/baris, kata
unik, rata-rata panjang; waktu baca default **238 wpm berlabel
Brysbaert 2019** + preset fiksi 260 + bicara 183 + slider
100–400 — delta 05-07; catatan metode selalu terlihat:
kalimat tanpa daftar singkatan ("Mr. Smith" bisa terhitung
dua), kata Thai/CJK heuristik engine, bandingkan grapheme
untuk CJK; counting dokumen besar per chunk di Worker),
#72 Case Converter (`case-converter`) (pemetaan **full** Unicode murni JS +
`toLocale*` dengan pemilih locale (umum/`tr`/`az`/`de`/`el`/
`lt`); 12 mode termasuk camel/Pascal/snake/kebab/CONSTANT/
dot/path/iNVERT; pemisah kata aturan akronim terkunci
golden-test (`HTTPResponse` → `[HTTP, Response]`); Title mode
Sederhana + Editorial dengan **daftar kata-kecil milik tool**
— dilarang klaim AP/Chicago (Jebakan 5); panel "cara kata
dipecah" menampilkan token; peringatan nama diri internal
(`McDonald`, `iPhone`) di mode terkait), #77 Text to Binary /
Hex / Octal / ASCII / Morse (`text-to-binary-hex-morse`) (konversi pada **byte UTF-8**
berlabel + mode code point untuk hex; dua arah per tab dengan
penanda posisi salah; Morse mengikuti **ITU-R M.1677-1** —
karakter di luar tabel **dilaporkan**, tidak ditebak; tab
Morse: titik-garis dengan pemisah huruf/kata terlihat, tombol
Putar WebAudio dibuat/di-`resume()` **di dalam handler klik**
(Jebakan 20), WPM 5–40 default 20, timing PARIS
`1200/WPM` ms, frekuensi 600 Hz dilabeli konvensi; unduh
`.wav` TIDAK termasuk v1), #78 Whitespace, Empty Line & Line
Break Cleaner (`whitespace-cleaner`) (preset berlabel daftarnya: ASCII / **Unicode
White_Space** (tepat 25 code point PropList 18.0.0; U+180E
**bukan** spasi — Jebakan 7) / preset zero-width yang
**menautkan ke #80**, tidak menduplikasi; operasi: pangkas
ujung baris, batasi baris kosong beruntun 0/1/2, gabung baris,
tab↔spasi dengan **tab stop pilihan pengguna**; deteksi BOM +
opsi buang; diff ringkas sebelum→sesudah per operasi; **tidak
ada pembersihan diam-diam saat tempel**), #79 List
Prefix/Suffix Adder & Delimiter Converter (`prefix-suffix-adder`) (prefix/suffix
bebas + penomoran (awal, langkah, padding nol) + kondisional
baris non-kosong/cocok pola sederhana; preset bungkus umum
(`'item'`, `"item"`, `` `item` ``); konversi delimiter
newline↔koma↔titik koma↔tab↔kustom dengan mode **quote-aware
RFC 4180 berlabel terpisah** dari mode polos; trailing newline
**bukan** baris ekstra), #82 Text Reverser & Upside-Down Text (`text-reverser`)
(balik **hanya per grapheme cluster** — mode per code
unit/point DILARANG ditawarkan (Jebakan 1); balik per kata &
per baris; upside-down tabel pemetaan milik tool + kebijakan
eksplisit karakter tanpa padanan (pertahankan/hilangkan) +
label "tidak reversibel sempurna" dan "bukan standar
Unicode"; catatan teks dwiarah pada mode balik).
Gerbang: tes Node per tool (segmentasi UAX #29 dasar + kasus
Mr. Smith sebagai *known limitation* yang teruji; golden #72:
`straße`→`STRASSE`, `İ`→`i`+U+0307, `ΟΔΟΣ`→`οδος`,
`HTTPResponse`→`httpResponse`/`http_response`; #77 timing
PARIS 20 WPM = 60 ms + karakter luar tabel dilaporkan; #78
U+180E tidak dibersihkan sebagai spasi + tab stop benar; #79
trailing newline + quote-aware; #82 emoji keluarga/bendera/
é terkomposisi utuh); build hijau; smoke 6/6 lewat jalur UI
asli (0 console error, 0 eksternal, 0 CSP); fixture dokumen
±1 MB #71 — waktu dicatat; anti-self-XSS; regresi penuh
tetap hijau.

## Sprint TXT-4 — Dataset & Chunk Lazy: Faker, Slug, Invisible, Unicode, Tabel + Integrasi Akhir
Fondasi: pin npm diverifikasi ulang (`npm view` sebelum
install) `@faker-js/faker` 10.6.0, `slugify` 1.6.9,
`transliteration` 2.7.0 (**baca tanda tangan API dari paket
terunduh sebelum dipakai** — delta 05-19), `string-width`
9.0.0; dataset UCD 18.0.0 di-vendor ke `src/data/ucd/` +
skrip asersi **hash + jumlah entri saat build** (pola asersi
ASVS #168 / wordlist BIP39 #66) terpasang di rantai
`npm run build` + lapisan DerivedCoreProperties sebagai aset
lazy terpisah (delta 05-09); dataset kurasi #80 sebagai data
di repo + tes yang mengunci daftar code point-nya; parser CSV
RFC 4180 implementasi sendiri (teruji) untuk #84 — dilarang
`split(',')`.
Alat: #75 Lorem Ipsum & Fake JSON/CSV Data Generator (`lorem-ipsum-generator`) (tab
**Lorem**: generator kalimat sendiri dari daftar kata *De
finibus* + seed deterministik; tab **Data Palsu**: Faker
`id_ID` (fallback `en`), `faker.seed(n)`, field sebagai kartu
centang (IBAN tidak termasuk v1), 1–1.000 baris, JSON/CSV +
pratinjau tabel; **Preset Aman default ON** — email RFC 2606,
IP RFC 5737 (delta 05-08); peringatan permanen data Faker bisa
kebetulan nyata + telepon +62 tidak dijamin fiktif), #76 URL
Slug Generator (`slug-generator`) (tiga mode berdampingan live: **NFKD**
(ø/ß/đ hilang — ditampilkan sebagai trade-off), **Transliterasi**
(`slugify` + `locale`; `transliteration` lazy HANYA saat mode
penuh dipilih — paket 2,57 MB mentah tidak boleh masuk bundle
awal), **Unicode** (pertahankan huruf + tampilkan bentuk
percent-encoded, perilaku WordPress); opsi pemisah, batas
panjang di batas kata, stop-word dapat diedit; pratinjau URL
penuh; contoh non-Latin sekali klik), #80 Invisible /
Zero-Width Character Detector & Cleaner (`invisible-character-detector`) (dataset kurasi milik
tool — dilabeli "daftar kurasi tool ini", BUKAN klaim lengkap
Default_Ignorable; **tiga tingkat tindakan mengikat**:
peringatan keras untuk kontrol bidi U+202A–202E/U+2066–2069 +
tag characters (temuan keamanan, Trojan Source
CVE-2021-42574) / bersihkan dengan laporan (ZWSP, WJ, BOM
tengah-teks, format deprecated) / jangan sentuh tanpa
persetujuan eksplisit per kelompok (ZWNJ/ZWJ, variation
selector, U+17B4/U+17B5, soft hyphen — Jebakan 6);
penyorotan inline berkode warna; **diff per karakter sebelum
menghapus**; contoh sekali klik campuran berbahaya + sah;
tautan "Periksa karakter ini di #81"), #81 Unicode Inspector
& Escaper (`unicode-inspector`) (dataset UCD **18.0.0** lazy ≈208 KB Brotli inti +
lapisan DCP 77,6 KB terpisah; kartu per **grapheme cluster**
dengan rincian code point; nama **algoritmik** Hangul/CJK
dihitung runtime, tidak disimpan; representasi lengkap:
U+XXXX, byte UTF-8, UTF-16, `\u{…}`, `\uXXXX`, `\xXX`,
`&#…;`/`&#x…;`, percent-encoding, CSS, nama, blok, kategori,
skrip, status default-ignorable; pencarian karakter
berdasarkan nama; label "Data: Unicode 18.0.0" selalu
terlihat; bidi class & East Asian Width TIDAK ditampilkan di
v1; tautan "Periksa risiko invisible di #80"), #84 Markdown
Table Generator & Formatter (`markdown-table-generator`) (GFM §4.10: delimiter selalu ≥3
hyphen dengan alignment `:---`/`---:`/`:---:`; pipe di-escape
`\|` **termasuk di code span**; break dalam sel → `<br>`;
padding dengan **lebar tampilan** `string-width` 9.0.0, bukan
`.length`; editor grid visual tersinkron dua arah dengan
sumber Markdown; impor CSV/TSV/JSON/tabel Markdown; pratinjau
render **satu tabel saja** (bukan previewer dokumen);
ekspor Markdown/`.md`/CSV/JSON/HTML `<table>`; tautan ke #53
dan #35 — delta 05-11c).
Integrasi akhir: indeks search diperbarui (15 tool baru ikut
terindeks); halaman kategori "Manipulasi Teks & Penulisan"
(15 tool); sitemap diperbarui (**114 tool + 7 kategori +
beranda = 122 loc** — kategori ini adalah halaman kategori
ketujuh, lihat delta 05 butir terbuka 3); regresi penuh (img
42/42, pdflib 17/17, search 14/14, devlite, seclite,
cryptolite, cryptoheavy, textlite); smoke final per alat +
audit Network 0 eksternal; **ukuran chunk lazy diukur dari
`dist` dan dicatat** (graf Faker #75, `transliteration` #76,
dataset UCD + DCP #81, `string-width` #84); status master
plan #71–#85 → selesai + header seksi Kategori 5 ditandai
SELESAI.
Gerbang: tes Node client JS sprint ini (determinisme seed +
Preset Aman #75; slug tiga mode #76; dataset kurasi terkunci
#80; jumlah rentang + nama algoritmik #81; padding CJK/emoji/
combining #84); asersi dataset UCD lolos dalam rantai build;
build hijau (123 halaman); text-lite diukur ulang ≤550 KB
keras; smoke § per alat 15/15 Kategori 5; anti-self-XSS
final; Network 0 request keluar.

## Lintas sprint
- Registry + halaman untuk tiap tool (ToolLayout, `<main>`
  lebar max-w 1600px), kategori "Manipulasi Teks & Penulisan"
  (slug `manipulasi-teks-penulisan`); status master plan
  per tool → selesai pada sprint tool itu selesai.
- Glyph flat + TOOL_GRADIENTS per tool baru (15 pasang,
  semuanya berbeda — audit programatik tiap sprint); indeks
  search.wasm diperbarui tiap sprint.
- Kontrak `TextResult` seragam di semua tool Wasm; utilitas
  `workspace.ts` (normalisasi CRLF/BOM, debounce, unduh/salin)
  dipakai bersama agar perilaku antar tool konsisten.
- Integrasi JobDock untuk job teks besar sebisa pola yang ada.
- Deploy hanya sebagai milestone atas persetujuan Aris.
