# Todo — Kategori 5: Manipulasi Teks & Penulisan

Sumber konsep: docs/concepts/kategori-5/spec.md · Delta:
docs/plans/05-text-and-writing.md · Rencana: tasks/plan-text.md

Arsitektur (konsep §3, delta 05-05): SATU modul TinyGo
text-lite (TinyGo 0.45.0, Brotli ≤450 KB target / ≤550 KB
keras) — #73 mode code point, #74 mode RE2, #83, #85; HYBRID
#73 (JS collation/natural) + #74 (JS RegExp Worker); Tier-3
JS — #71, #72, #75, #76, #77, #78, #79, #80, #81 (+ dataset
UCD lazy), #82, #84. TIDAK ADA modul Go standar. Aturan
mengikat: 100% client-side, zero-upload; teks pengguna TIDAK
PERNAH disimpan dan TIDAK PERNAH di-log; pemrosesan berat
selalu di Worker; kejujuran metode di UI; tidak ada
penghapusan membabi buta. Versi terpin di delta 05
(terverifikasi 2026-12-07 oleh penulis konsep) — verifikasi
ulang di awal tiap sprint sebelum pin. Probe ukuran WAJIB
sebelum TXT-1 (text-lite) — bila gagal, STOP + eskalasi,
jangan longgarkan gerbang sendiri.

## Sprint TXT-1 — Fondasi text-lite & Ekstraktor + Escape
- [x] PROBE UKURAN TEXT-LITE DULU (delta 05-06): modul kerangka produksi berisi dispatcher + satu handler per tool Wasm (dedupe/sort code point, RE2 replace, extract, escape); ukur mentah + Brotli vs gerbang (target ≤450 KB, keras ≤550 KB); bila gagal STOP + eskalasi ke pemilik
- [x] Verifikasi ulang versi TXT-1: semua stdlib Go 1.27.4 (regexp, net/netip, strconv, strings, sort) — tanpa dependensi eksternal; catat selisih dari konsep di delta 05 bila ada
- [x] wasm/pkg/textlite/: extract_ops.go (kandidat RE2 longgar → validator ketat email/URL/IP), escape_ops.go (JSON tangan RFC 8259, SQL per dialek, Go strconv, JavaScript, XML) + textlite_test.go (vektor konsep §3.C sprint ini)
- [x] wasm/tools/text-lite/: main.go TinyGo + tool.json (tinygo, domain, gerbang Brotli)
- [x] scripts/build-wasm.mjs: asersi ukuran Brotli text-lite (target ≤450 KB, keras ≤550 KB)
- [x] src/workers/text-lite-worker.ts (wasm_exec_tinygo.js) + src/lib/text-pipeline/ (types: TextRequest/TextResult + kode error dipin; client: lazy + FIFO + stale-job discard + debounce adaptif 80/250 ms + manual >2 MB, batas keras 25 MB; workspace.ts: normalisasi CRLF/BOM bersama) + src/components/text/: editor berbasis CodePane, panel statistik, penampil diff temuan (.astro + TS, tanpa React)
- [x] Registry + shell: kategori "Manipulasi Teks & Penulisan" (slug manipulasi-teks-penulisan), gradien kategori #0ea5e9 → #0891b2 untuk nama registri baru (delta 05-03) + CATEGORY_INTROS, glyph + TOOL_GRADIENTS (audit 2 pasang TXT-1 berbeda dari semua pasangan lama), indeks search
- [x] docs/plans/MASTER-171-TOOLS.md: kolom engine #73/#74 → Hybrid, #75/#77/#80/#81 → JS (delta 05-05) + catatan konsep di header seksi Kategori 5
- [x] #83 Extract Emails, URLs, or IPs from Text (`extract-emails-urls-ips`) (kandidat RE2 → validator ketat; email struktur WHATWG bukan RFC 5322 penuh; IPv4 tolak leading zero via netip; IPv6 kandidat longgar → netip.ParseAddr, JANGAN regex tangan penuh; panel kandidat ditolak + alasan (file@2x.png, 010.0.0.1); unduh .txt/.csv; tautan ke #158; TANPA mode redaksi)
- [x] #85 String Escape / Unescape (JSON, SQL, Go, JS) (`string-escape-unescape`) (JSON ditulis tangan RFC 8259 — JANGAN strconv.Quote untuk JSON; SQL pemilih dialek WAJIB Standard/MySQL/PostgreSQL/SQL Server/SQLite + peringatan parameterized query permanen; Go strconv persis; JS tiga gaya kutip; XML 5 entitas; TANPA target HTML (tautan #52) dan TANPA target URL (tautan #51); unescape tepat satu lapis per klik)
- [x] Tes: go test + tinygo test textlite + tes perilaku Node per fungsi handler (Jebakan 13); build hijau; text-lite Brotli ≤450 KB target; fixture 100k baris #83 (waktu dicatat); smoke browser 2 alat (0 console error, 0 request eksternal, 0 CSP) + anti-self-XSS; regresi img 42/42, pdflib 17/17, search 14/14, devlite, seclite, cryptolite, cryptoheavy; grep encoding/json + fmt di textlite = 0, gofakeit di repo = 0

## Sprint TXT-2 — Tool Hybrid: Baris & Find & Replace
- [x] wasm/pkg/textlite/: lines_ops.go (dedupe first/last + sort code point + pra-proses trim/abaikan kasus/NFC), replace_ops.go (RE2 replace + Expand $1/${name}) + tes (CRLF, NFC vs NFD, baris kosong terakhir; sort code point 1,10,2,Zebra,apple; RE2 tolak (?=…) dan \1 → PATTERN_UNSUPPORTED_IN_RE2; $& literal di RE2)
- [x] Mode JS di src/lib/text-pipeline/: collation/natural #73 via Intl.Collator; mode JavaScript #74 memakai pola regex-worker.ts (Worker terpisah + timeout + tombol batal — pola dipakai ulang, worker & handler #47 TIDAK diubah, delta 05-12); perutean engine otomatis + label engine selalu terlihat
- [x] #73 Remove Duplicate Lines & Sort Lines (`remove-duplicate-lines`) (tiga rezim berlabel: Code point (Wasm) / Bahasa (JS Collator) / Natural (JS numeric:true); dedupe first/last; statistik baris masuk/unik/terbuang; contoh pembeda tiga rezim; catatan hasil Bahasa/Natural dapat berbeda antar browser)
- [x] #74 Bulk Find & Replace (Regex Support) (`find-and-replace`) (mode RE2 / JavaScript / Literal berlabel engine; penolakan fitur RE2 dengan pesan penjelasan, bukan error mentah; cheatsheet substitusi berganti per engine — $& hanya di JS; laporan match + penggantian; contoh lookahead ditolak ramah di RE2; tautan "Debug pola ini di #47" + tambah tautan balik di halaman #47; TANPA penjelasan grup/cheatsheet umum)
- [x] Tes: go test + tinygo test + tes perilaku Node handler sprint ini; tes Node mode JS (Collator numeric → 1,2,10; substitusi JS $&/$`/$' diperluas; pola (a+)+$ ter-timeout/terbatalkan tanpa membekukan tab); build hijau; text-lite Brotli ≤550 KB keras (ukur ulang); fixture 100k baris #73/#74 (waktu dicatat); smoke 2 alat + tautan silang #74↔#47 dua arah; regresi penuh

## Sprint TXT-3 — JS API Platform: Hitung, Case, Morse, Bersih, Daftar, Balik
- [x] Fondasi JS bersama di src/lib/text-pipeline/ (segmentasi Intl.Segmenter; pemisah kata #72 dengan golden-test; counting per chunk di JS Worker untuk #71) — tanpa dependensi npm baru; verifikasi perilaku Intl.Segmenter/Collator di Node untuk vektor tes sprint ini
- [x] #71 Word, Character, Sentence & Reading Time Counter (`word-counter`) (Intl.Segmenter locale id default; EMPAT hitungan karakter terpisah: code unit UTF-16, code point, grapheme, byte UTF-8; waktu baca 238 wpm berlabel Brysbaert 2019 + preset fiksi 260 + bicara 183 + slider 100–400 (delta 05-07); catatan metode Mr. Smith/CJK selalu terlihat; JANGAN label "rata-rata orang Indonesia")
- [x] #72 Case Converter (`case-converter`) (pemetaan full Unicode murni JS + toLocale* (tr/az/de/el/lt); 12 mode; pemisah kata golden-test HTTPResponse → [HTTP, Response]; Title Sederhana + Editorial berlabel daftar milik tool — JANGAN klaim AP/Chicago; panel token hasil pemisahan)
- [x] #77 Text to Binary / Hex / Octal / ASCII / Morse (`text-to-binary-hex-morse`) (basis byte UTF-8 berlabel + mode code point untuk hex; dua arah per tab + penanda posisi salah; Morse ITU-R M.1677-1, karakter luar tabel dilaporkan; audio WebAudio dibuat/di-resume di handler klik, timing PARIS 1200/WPM, 600 Hz dilabeli konvensi; tanpa unduh .wav di v1)
- [x] #78 Whitespace, Empty Line & Line Break Cleaner (`whitespace-cleaner`) (preset ASCII / White_Space tepat 25 code point (U+180E BUKAN spasi) / zero-width menautkan ke #80; tab↔spasi dengan tab stop pilihan pengguna; deteksi BOM; diff ringkas sebelum→sesudah; TIDAK ada pembersihan diam-diam saat tempel)
- [x] #79 List Prefix/Suffix Adder & Delimiter Converter (`prefix-suffix-adder`) (prefix/suffix + penomoran ber-padding + kondisional; preset bungkus 'item'/"item"/`item`; konversi delimiter + mode quote-aware RFC 4180 berlabel terpisah; trailing newline bukan baris ekstra)
- [x] #82 Text Reverser & Upside-Down Text (`text-reverser`) (balik HANYA per grapheme cluster — mode code unit/point DILARANG; balik kata & baris; upside-down tabel milik tool + kebijakan karakter tanpa padanan + label tidak reversibel sempurna; catatan teks dwiarah)
- [x] Tes: Node per tool (segmentasi UAX #29 + Mr. Smith known limitation; golden #72: straße→STRASSE, İ→i+U+0307, ΟΔΟΣ→οδος; timing Morse 20 WPM = 60 ms; #78 U+180E + tab stop; #79 trailing newline + quote-aware; #82 ZWJ/bendera/combining utuh); build hijau; fixture ±1 MB #71 (waktu dicatat); smoke 6 alat (0 console error, 0 eksternal, 0 CSP) + anti-self-XSS; regresi penuh

## Sprint TXT-4 — Dataset & Chunk Lazy: Faker, Slug, Invisible, Unicode, Tabel + Integrasi Akhir
- [x] Verifikasi ulang versi TXT-4: npm view @faker-js/faker@10.6.0, slugify@1.6.9, transliteration@2.7.0 (baca tanda tangan API dari paket terunduh sebelum dipakai), string-width@9.0.0
- [x] Dataset UCD 18.0.0 di-vendor ke src/data/ucd/ + skrip asersi hash + jumlah entri saat build terpasang di rantai npm run build (pola ASVS/BIP39) + lapisan DerivedCoreProperties sebagai aset lazy terpisah (delta 05-09); dataset kurasi #80 sebagai data di repo + tes pengunci daftar code point; parser CSV RFC 4180 implementasi sendiri teruji untuk #84 (JANGAN split(','))
- [x] #75 Lorem Ipsum & Fake JSON/CSV Data Generator (`lorem-ipsum-generator`) (Lorem: generator sendiri dari daftar kata De finibus + seed; Data Palsu: Faker id_ID lazy + faker.seed, field kartu centang (tanpa IBAN di v1), 1–1.000 baris JSON/CSV; Preset Aman default ON — email RFC 2606 + IP RFC 5737; peringatan data bisa kebetulan nyata + telepon +62 tidak dijamin fiktif; JANGAN gofakeit)
- [x] #76 URL Slug Generator (`slug-generator`) (tiga mode live berdampingan: NFKD / Transliterasi (slugify + locale; transliteration lazy hanya saat mode penuh dipilih) / Unicode (percent-encoded ditampilkan); pemisah, batas panjang di batas kata, stop-word dapat diedit; pratinjau URL penuh; contoh Jerman/Tionghoa/Arab sekali klik)
- [x] #80 Invisible / Zero-Width Character Detector & Cleaner (`invisible-character-detector`) (dataset kurasi dilabeli "daftar kurasi tool ini"; TIGA tingkat tindakan: bidi + tag = temuan keamanan / bersihkan dengan laporan / jangan sentuh tanpa persetujuan per kelompok (ZWJ/ZWNJ/VS/U+17B4/U+17B5/soft hyphen); penyorotan inline; diff per karakter sebelum menghapus; tautan "Periksa karakter ini di #81")
- [x] #81 Unicode Inspector & Escaper (`unicode-inspector`) (dataset UCD 18.0.0 lazy ≈208 KB Brotli inti + DCP 77,6 KB terpisah; kartu per grapheme cluster; nama algoritmik Hangul/CJK runtime; representasi lengkap + salin per representasi; pencarian nama; label "Data: Unicode 18.0.0" selalu terlihat; TANPA bidi class & East Asian Width di v1; tautan "Periksa risiko invisible di #80")
- [x] #84 Markdown Table Generator & Formatter (`markdown-table-generator`) (GFM §4.10, delimiter ≥3 hyphen + alignment; \| di-escape termasuk di code span; break sel → <br>; padding string-width 9.0.0 bukan .length; grid visual ↔ sumber Markdown dua arah; impor CSV/TSV/JSON/tabel; pratinjau SATU tabel saja; ekspor Markdown/.md/CSV/JSON/HTML; tautan ke #53 dan #35)
- [x] Integrasi akhir: indeks search diperbarui (15 tool baru); halaman kategori "Manipulasi Teks & Penulisan" (15 tool); sitemap diperbarui (114 tool + 7 kategori + beranda = 122 loc); status master plan #71–#85 → selesai + header seksi Kategori 5 ditandai SELESAI
- [x] Tes: Node client JS sprint ini (seed deterministik + Preset Aman #75; slug tiga mode #76; dataset kurasi terkunci #80; rentang + nama algoritmik #81; padding CJK/emoji/combining #84); asersi dataset UCD lolos dalam build; build hijau (123 halaman); text-lite diukur ulang ≤550 KB keras; ukuran chunk lazy diukur dari dist dan dicatat (graf Faker #75, transliteration #76, dataset UCD + DCP #81, string-width #84); smoke final 15/15 tool Kategori 5 + anti-self-XSS final; regresi penuh (img 42/42, pdflib 17/17, search 14/14, devlite, seclite, cryptolite, cryptoheavy, textlite); audit Network final 0 eksternal
