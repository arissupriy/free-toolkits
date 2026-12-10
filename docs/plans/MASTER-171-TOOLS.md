# Rencana Induk: 171 Tools 100% Client-Side — free-toolkits

Status: PLAN (disetujui Aris, 2026-12-05). Konsep production-grade per kategori dikirim Aris bertahap.
Konsep yang sudah diterima: Kategori 1, 2, 3, dan 12 — semuanya sudah dibangun dan live (Kategori 1: docs/plans/01-image-and-graphics.md; Kategori 2: docs/plans/02-documents-and-pdf.md; Kategori 3: docs/plans/03-developer-code-data.md; Kategori 12: docs/plans/12-defensive-security-audit.md; plus tool #171 Pemeriksa Keterjangkauan Situs, follow-up riset probing tanpa header). Kategori 4–11: konsepnya ditulis Muse atas perintah Aris (riset tanpa asumsi, diverifikasi penulis spec) dan semuanya sudah dibangun — **per 2026-12-10 seluruh roadmap 171 tool / 12 kategori TUNTAS** (Kategori 10 selesai terakhir, sprint FIN-1..FIN-8).

**Perluasan roadmap (2026-12-06): Kategori 12 "Audit Keamanan Defensif & AppSec" (#151–170) diterima dari Aris — roadmap menjadi 170 tools / 12 kategori. File ini diganti nama dari `MASTER-150-TOOLS.md` menjadi `MASTER-171-TOOLS.md` pada 2026-12-06 atas perintah Aris ("perbaiki").**

**Perluasan #171 (2026-12-06): Pemeriksa Keterjangkauan Situs — tool live tanpa backend (bukan bagian konsep Kategori 12; follow-up riset probing tanpa header, atas perintah Aris "kerjakan"). Roadmap menjadi 171 tools / 12 kategori.**

Engine: [JS] Browser API/DOM, [TinyGo] Wasm ringan <500 KB, [Go] Go 1.27 standar untuk pustaka berat.

## Status yang sudah terbangun

- Fondasi platform (Astro 7 static, dual-compiler build pipeline, Worker bridge, registry) — selesai.
- #36 JSON Formatter, Validator & Minifier [dev-lite TinyGo] — selesai (migrasi dari json-format.wasm Go standalone ke dev-lite.wasm, Sprint DEV-1).
- SHA-256 Hasher (sha256-hash.wasm, TinyGo) — selesai sebagai reference tool; menjadi fondasi #56/#57.

## 1. Pengolahan Gambar & Grafik (1-20)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 1 | Image Compressor | Go | selesai |
| 2 | Bulk Image Resizer | Go | selesai |
| 3 | Image Cropper & Aspect Ratio Presets | JS | selesai |
| 4 | Image Format Converter | Go | selesai |
| 5 | EXIF Metadata Viewer & Stripper | TinyGo | selesai |
| 6 | Favicon & App Icon Pack Generator | Go | selesai |
| 7 | Batch Watermark Adder | Go | selesai |
| 8 | Image to Base64 / Base64 to Image | TinyGo | selesai |
| 9 | Color Palette Extractor | TinyGo | selesai |
| 10 | Image Filters & Adjustments | Go | selesai |
| 11 | Image Rotator & Flipper | JS | selesai |
| 12 | Image Splitter / Grid Maker | JS | selesai |
| 13 | Image Collage & Side-by-Side Merger | JS | selesai |
| 14 | Pixelate / Blur Sensitive Area Tool | JS | selesai |
| 15 | ASCII Art Generator from Image | TinyGo | selesai |
| 16 | Sprite Sheet Generator & Slicer | JS | selesai |
| 17 | PNG Transparency Checker & Background Replacer | JS | selesai |
| 18 | ICO to PNG / PNG to ICO Converter | Go | selesai |
| 19 | Image DPI / Resolution Inspector | TinyGo | selesai |
| 20 | Screenshot Mockup Frame Generator | JS | selesai |

## 2. Dokumen & PDF (21-35)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 21 | Merge PDF | Go | plan |
| 22 | Split PDF | Go | plan |
| 23 | Compress / Optimize PDF | Go | plan |
| 24 | Rotate & Reorder PDF Pages | Go | plan |
| 25 | Delete Specific PDF Pages | Go | plan |
| 26 | Images to PDF Converter | Go | plan |
| 27 | PDF to PNG / JPG Converter | JS | plan |
| 28 | PDF Watermark Adder | Go | plan |
| 29 | PDF Page Numbering Tool | Go | plan |
| 30 | Protect PDF (Encrypt with Password) | Go | plan |
| 31 | Unlock PDF (Remove Password) | Go | plan |
| 32 | PDF Metadata Viewer & Editor | Go | plan |
| 33 | Extract Text from PDF | Go | plan |
| 34 | Extract Embedded Images from PDF | Go | plan |
| 35 | Markdown to PDF Converter | JS | plan |

## 3. Developer, Kode & Format Data (36-55)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 36 | JSON Formatter, Validator & Minifier | dev-lite (TinyGo) | selesai |
| 37 | JSON Path & Query Tester | dev-lite (TinyGo) | selesai |
| 38 | JSON to YAML Converter | dev-schema (Go) | selesai |
| 39 | JSON to CSV Converter | dev-lite (TinyGo) | selesai |
| 40 | JSON to XML Converter | dev-lite (TinyGo) | selesai |
| 41 | JSON to TOML Converter | dev-schema (Go) | selesai |
| 42 | JSON to Go Struct Generator | dev-lite (TinyGo) | selesai |
| 43 | JSON to TypeScript Interface / Zod Schema | dev-lite (TinyGo) | selesai |
| 44 | JSON Schema Validator | dev-schema (Go) | selesai |
| 45 | SQL Formatter & Beautifier | JS (sql-formatter) | selesai |
| 46 | HTML / CSS / JS Minifier & Beautifier | dev-schema minify (Go) + prettier beautify (JS) | selesai |
| 47 | Regex Tester, Debugger & Cheatsheet | dev-lite RE2 (TinyGo) + JS regex worker | selesai |
| 48 | Text & Code Diff Checker | dev-lite (TinyGo) | selesai |
| 49 | Cron Expression Parser & Next Runs Generator | dev-lite (TinyGo) | selesai |
| 50 | JWT Decoder, Inspector & Signature Verifier | JS (jose) | selesai |
| 51 | URL Encoder / Decoder & Query String Builder | JS (native URL) | selesai |
| 52 | HTML Entity Encoder / Decoder | dev-lite (TinyGo) | selesai |
| 53 | Markdown Live Editor & HTML Preview | JS (marked + DOMPurify) | selesai |
| 54 | cURL to Fetch / Go net/http Converter | dev-lite (TinyGo) | selesai |
| 55 | OpenAPI / Swagger YAML Validator | dev-openapi (Go) | selesai |

## 4. Kriptografi, Keamanan & Privasi (56-70)

Konsep: `docs/concepts/kategori-4/spec.md` (2026-12-07, ditulis Muse,
terverifikasi tanpa asumsi — versi pustaka, tanda tangan API, dan
kompatibilitas TinyGo dibuktikan terhadap sumber primer; commit
`420c72b`). Delta adaptasi: `docs/plans/04-crypto-security-privacy.md`
· Rencana: `tasks/plan-crypto.md` + `tasks/todo-crypto.md` (4 sprint
CRY-1..4). Engine: 5 tool diubah Go → TinyGo per probe TinyGo
(§3A spec) — #60, #61, #63, #67, #69. Arsitektur: dua modul TinyGo
(`crypto-lite` 10 tool + `crypto-heavy` 3 tool; Brotli target 450 KB
/ keras 550 KB per modul), Tier-3 JS 2 tool (#58, #70) + QR #68 —
**tanpa modul Go standar**. Overlap diputuskan: #67 decoder (dengan
CSR) vs #162 auditor; #70 builder vs #152 evaluator vs #151 auditor
(delta 04-08). Tool referensi `sha256-hash` dipertahankan (delta 04-07).
Koreksi CRY-3 (delta 04-19, 2026-12-07): #61 TIDAK jadi TinyGo —
kode FIPS ML-DSA/ML-KEM Go tidak bisa diproses wasm-opt di VM build
(OOM), jadi #61 pindah ke Tier-3 JS `@noble/post-quantum` 0.7.1;
`crypto-heavy` hanya memuat #67 + #69. Tier-3 JS kategori ini kini
3 tool (#58, #61, #70) + QR #68.
**Status: SELESAI 2026-12-07** — 15/15 tool terbangun dan
terverifikasi (Sprint CRY-1..CRY-4); situs mencapai 99 tool dan
sitemap 106 loc (99 tool + 6 kategori + beranda).

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 56 | Multi-Algorithm Hash Generator (MD5, SHA-1, SHA-256, SHA-512, BLAKE3) | TinyGo | selesai |
| 57 | File Checksum Verifier | TinyGo | selesai |
| 58 | Password Generator & Entropy Checker | JS | selesai |
| 59 | AES-GCM Text & File Encryptor / Decryptor | TinyGo | selesai |
| 60 | RSA / Ed25519 Key Pair Generator | TinyGo | selesai |
| 61 | Post-Quantum Key Generator (ML-KEM / ML-DSA) | JS (@noble/post-quantum) | selesai |
| 62 | HMAC Generator & Verifier | TinyGo | selesai |
| 63 | Bcrypt / Argon2id Hash Generator & Verifier | TinyGo | selesai |
| 64 | Base32 / Base58 / Base64 / Base85 Encoder & Decoder | TinyGo | selesai |
| 65 | UUID (v4, v7) / ULID / NanoID Bulk Generator | TinyGo | selesai |
| 66 | BIP39 Mnemonic / Passphrase Generator | TinyGo | selesai |
| 67 | X.509 SSL Certificate & CSR Decoder | TinyGo | selesai |
| 68 | TOTP / 2FA Code Generator & Tester | TinyGo | selesai |
| 69 | SSH Public Key Fingerprint Inspector | TinyGo | selesai |
| 70 | CSP Header Builder | JS | selesai |

## 5. Manipulasi Teks & Penulisan (71-85)

Konsep: `docs/concepts/kategori-5/spec.md` (2026-12-07, ditulis Muse,
terverifikasi tanpa asumsi — versi Unicode & pustaka, perilaku
case-mapping/regex, dan kompatibilitas TinyGo dibuktikan terhadap
sumber primer + probe TinyGo yang dieksekusi; commit `1363919`).
Delta adaptasi: `docs/plans/05-text-and-writing.md` · Rencana:
`tasks/plan-text.md` + `tasks/todo-text.md` (4 sprint TXT-1..4).
Engine: 4 tool diubah TinyGo → JS per bukti (§3 spec) — #75, #77,
#80, #81; 2 tool menjadi hybrid — #73, #74. Arsitektur: SATU modul
TinyGo (`text-lite`: #73 mode code point, #74 mode RE2, #83, #85;
Brotli target 450 KB / keras 550 KB), sisanya Tier-3 JS (API
platform + chunk lazy) — **tanpa modul Go standar**. Overlap
diputuskan: #74 produksi vs #47 eksplorasi; #80 beropini vs #81
netral; #85 tanpa target HTML (→ #52) dan URL (→ #51) (delta
05-11). Dataset #81 dipin ke UCD 18.0.0 + lapisan
DerivedCoreProperties masuk v1 (delta 05-09); default waktu baca
#71 = 238 wpm berlabel Brysbaert 2019 (delta 05-07).
**Status: SELESAI 2026-12-07** — 15/15 tool terbangun dan
terverifikasi (Sprint TXT-1..TXT-4); situs mencapai 114 tool dan
sitemap 122 loc (114 tool + 7 kategori + beranda). TXT-4 menutup
kategori: dataset UCD 18.0.0 di-vendor dengan asersi hash saat
build, graf Faker lazy per locale, slug tiga mode, detektor
invisible tiga tingkat, dan tabel Markdown string-width.

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 71 | Word, Character, Sentence & Reading Time Counter | JS | selesai |
| 72 | Case Converter | JS | selesai |
| 73 | Remove Duplicate Lines & Sort Lines | Hybrid (TinyGo + JS) | selesai |
| 74 | Bulk Find & Replace (Regex Support) | Hybrid (TinyGo + JS) | selesai |
| 75 | Lorem Ipsum & Fake JSON/CSV Data Generator | JS | selesai |
| 76 | URL Slug Generator | JS | selesai |
| 77 | Text to Binary / Hex / Octal / ASCII / Morse | JS | selesai |
| 78 | Whitespace, Empty Line & Line Break Cleaner | JS | selesai |
| 79 | List Prefix/Suffix Adder & Delimiter Converter | JS | selesai |
| 80 | Invisible / Zero-Width Character Detector & Cleaner | JS | selesai |
| 81 | Unicode Inspector & Escaper | JS | selesai |
| 82 | Text Reverser & Upside-Down Text | JS | selesai |
| 83 | Extract Emails, URLs, or IPs from Text | TinyGo | selesai |
| 84 | Markdown Table Generator & Formatter | JS | selesai |
| 85 | String Escape / Unescape (JSON, SQL, Go, JS, XML) | TinyGo | selesai |

## 6. Arsip, File, Biner & CSV (86-97) — SELESAI

Seluruh 12 tool selesai dibangun & terverifikasi (sprint ARC-1..ARC-5,
2026-12-07): registry 126 tool, sitemap 135 loc, build 136 halaman.

Konsep: `docs/concepts/kategori-6/spec.md` (2026-12-07, ditulis Muse,
terverifikasi tanpa asumsi — versi pustaka dari registry, fakta stdlib
Go dari sumber terpasang, enum WHATWG & data BCD dibaca langsung, dan
probe build Go→Wasm p-k6 yang dieksekusi di Node; commit `743d554`).
Delta adaptasi: `docs/plans/06-archives-files-binary-csv.md` · Rencana:
`tasks/plan-arc.md` + `tasks/todo-arc.md` (5 sprint ARC-1..5).
Engine: tebakan awal sebagian besar DIBANTAH bukti (§3 spec) — 6 tool
Go dan 5 tool TinyGo berubah: #86 JS (fflate), #88–#96 JS, #87 menjadi
**Hybrid** (Compression Streams platform + SATU modul Go `comp-core`
sebagai fallback Brotli/Zstd; gate per-modul 10 MiB mentah, delta
06-06), #97 diperhalus menjadi **Hybrid JS** (BarcodeDetector +
zxing-wasm lazy). **Tidak ada tool TinyGo dan tidak ada tool Go
sebagai engine utama di kategori ini.** Keputusan §7 konsep diadopsi
sebagai delta: enkripsi ZIP ditunda dari v1 (06-07), cap CSV #91
200 MB + mode pratinjau (06-08), tabel magic #94 = 40 format (06-09),
kamera #97 masuk v1 (06-10), ambang fallback Blob #90 100 MB (06-11).

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 86 | ZIP Creator & Extractor | JS | selesai |
| 87 | GZIP / Brotli / Zstd Compressor & Decompressor | Hybrid | selesai |
| 88 | TAR / TAR.GZ Extractor & Creator | JS | selesai |
| 89 | Hex Viewer & Binary File Inspector | JS | selesai |
| 90 | File Splitter & Joiner | JS | selesai |
| 91 | Large CSV Viewer, Search & Filter | JS | selesai |
| 92 | CSV Column Extractor, Reorder & Deduplicator | JS | selesai |
| 93 | CSV Merger | JS | selesai |
| 94 | MIME Type & Magic Bytes File Detector | JS | selesai |
| 95 | Any File to Base64 / Data URI Converter | JS | selesai |
| 96 | QR Code Generator (URL, Wi-Fi, vCard) | JS | selesai |
| 97 | QR Code & Barcode Scanner | Hybrid JS | selesai |

## 7. Desain, CSS, Warna & SVG (98-112) — SELESAI

Seluruh 15 tool selesai dibangun & terverifikasi (sprint DSG-1..DSG-7,
2026-12-08): registry 141 tool, sitemap 151 loc, build 152 halaman.

> Konsep production-grade: `docs/concepts/kategori-7/spec.md` (riset 8 Des 2026, tanpa asumsi). Keputusan engine hasil probe nyata: **15/15 JS, tanpa modul Wasm baru** — satu-satunya tebakan Wasm di kategori ini (#109 TinyGo) gugur oleh probe: jalur Go hanya minifier spasi dan ±2,4× lebih berat dari SVGO utuh di JS (delta 07-05). Mesin warna bersama: culori 4.0.2 (impor per-fungsi); CMYK #98 adalah formula naif terlabel, bukan mode culori.
> Delta adaptasi: `docs/plans/07-design-css-color-svg.md` · Rencana: `tasks/plan-dsg.md` + `tasks/todo-dsg.md` (7 sprint DSG-1..7). Panel APCA #99 DITUNDA atas dasar lisensi (adendum DSG-2-A di plan 07 — eskalasi ke pemilik); #99 terbit dengan putusan WCAG 2.2 saja. Mode tantangan #104 ditunda dari v1 (delta 07-08).

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 98 | Color Converter (HEX, RGB, HSL, OKLCH, LAB, CMYK) | JS | selesai |
| 99 | WCAG Color Contrast & Accessibility Checker | JS | selesai |
| 100 | Color Blindness Simulator | JS | selesai |
| 101 | CSS Gradient Generator | JS | selesai |
| 102 | CSS Box Shadow & Layered Shadow Generator | JS | selesai |
| 103 | CSS Glassmorphism & Neumorphism Generator | JS | selesai |
| 104 | CSS Grid & Flexbox Visual Playground | JS | selesai |
| 105 | CSS Clip-Path & Fancy Border-Radius Generator | JS | selesai |
| 106 | PX to REM / EM / VW / PT Converter | JS | selesai |
| 107 | Tailwind CSS Color Shade Generator (50-950) | JS | selesai |
| 108 | Fluid Typography clamp() Calculator | JS | selesai |
| 109 | SVG Optimizer & Path Minifier | JS | selesai |
| 110 | SVG to PNG / JSX / Data URI Converter | JS | selesai |
| 111 | CSS Cubic-Bezier Easing Visualizer | JS | selesai |
| 112 | Aspect Ratio & Responsive Breakpoint Calculator | JS | selesai |

## 8. Jaringan, Sistem & DevOps (113-124) — SELESAI

Seluruh 12 tool selesai dibangun & terverifikasi (sprint NET-1..NET-7,
2026-12-08 s.d. 2026-12-09): registry 153 tool, sitemap 164 loc, build 165 halaman.

> Konsep production-grade: `docs/concepts/kategori-8/spec.md` (riset 8 Des 2026, tanpa asumsi). Keputusan engine hasil probe nyata: **12/12 JS, tanpa modul Wasm baru** — keempat tebakan TinyGo gugur oleh probe (#113 299.299 B/75.216 B Brotli, #114 186.500/47.757, #119 404.513/107.971, #122 1.344.682/334.378; delta 08-05). Mesin bersama: BigInt platform (`net-calc`) untuk #113/#114, `Date`/`Intl` (`time-pipeline`) untuk #115/#116, Bowser 2.15.1 untuk #119 (UAParser.js 2.x ditolak — AGPL), parser YAML JS (bake-off NET-6) untuk #122.
> Delta adaptasi: `docs/plans/08-network-systems-devops.md` · Rencana: `tasks/plan-net.md` + `tasks/todo-net.md` (7 sprint NET-1..7). Splitter/VLSM #113 ditunda dari v1 (delta 08-11); kebijakan input IP ketat + keputusan embedded IPv4 di delta 08-13 (adendum NET-1).
> Penundaan kategori ini: **splitter/VLSM/supernet #113 DITUNDA dari v1** (delta 08-11) — tidak dibangun dan tidak dijanjikan di UI/deskripsi. Bake-off parser YAML dimenangkan `yaml` 2.9.1 (adendum NET-6); dataset #118 dibekukan dari snapshot IANA 2026-12-08 dengan kode 104 tetap berstatus sementara (adendum NET-4). Status akhir register UNVERIFIED U1–U14: adendum NET-7 di plan 08.

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 113 | IPv4 / IPv6 Subnet & CIDR Calculator | JS | selesai |
| 114 | IP Address Range to CIDR Converter | JS | selesai |
| 115 | Unix Timestamp Converter | JS | selesai |
| 116 | World Timezone Converter & Overlap Finder | JS | selesai |
| 117 | Linux chmod Permission Calculator | JS | selesai |
| 118 | HTTP Status Code & Header Reference Lookup | JS | selesai |
| 119 | User-Agent String Parser | JS | selesai |
| 120 | MAC Address Generator & Format Converter | JS | selesai |
| 121 | Bandwidth, Throughput & Download Time Calculator | JS | selesai |
| 122 | Docker Compose to docker run Converter | JS | selesai |
| 123 | .gitignore Generator | JS | selesai |
| 124 | Robots.txt & Sitemap.xml Generator | JS | selesai |

## 9. Matematika, Statistik & Konversi (125-134) — SELESAI

Seluruh 10 tool selesai dibangun & terverifikasi (sprint MAT-1..MAT-7, 2026-12-09): registry 163 tool, sitemap 175 loc, build 176 halaman.

> Konsep production-grade: `docs/concepts/kategori-9/spec.md` (riset 9 Des 2026, tanpa asumsi). Keputusan engine hasil probe nyata: **10/10 JS, tanpa modul Wasm baru, tanpa dependensi eksternal baru** — kelima tebakan TinyGo gugur oleh probe (#125 194.915 B/65.272 B Brotli vs parser tangan 1.256 B/535 B; #126 242.736/60.332; #127 250.183/64.373; #128 375.787/105.652; #129 200.400/66.358; delta 09-05). Mesin bersama: `math-pipeline` (parser ekspresi recursive-descent #125; inti BigInt/pecahan eksak #126/#127/#128; statistik #129; kalender days-from-civil #132; acak tak-bias WebCrypto #134) + chunk bersama 29.253 B/8.139 B Brotli, chunk tool terbesar #128 17.280 B/5.410 B (adendum MAT-7 menutup U1). `expr-eval` BAN KERAS (CVE-2025-12735 + CVE-2025-13204, keduanya CVSS 9.8) dan `mathjs` ditolak (delta 09-07); `eval()`/`new Function`/`Math.random` 0 di seluruh kode kategori.
> Delta adaptasi: `docs/plans/09-mathematics-statistics-conversion.md` · Rencana: `tasks/plan-math.md` + `tasks/todo-math.md` (7 sprint MAT-1..7, 39 item). Dataset libur #132 DIBEKUKAN dari verifikasi PDF SKB resmi (adendum MAT-5, menutup U4): SKB 1497/2/5 Tahun 2025 (17 nasional + 8 cuti bersama) dan SKB 1205/3/2 Tahun 2026 (18 + 8), 51 tanggal cocok hari tercetak lampiran, berlabel provenans lengkap di UI. Metode kuartil #129 selalu BERLABEL (Type 7 default + Type 6/Tukey/Moore–McCabe dapat dipilih; box plot bergerak mengikuti metode). Koreksi MAT-2: daftar fungsi spek dienumerasi 19 fungsi bernama + faktorial postfix — bukan "20 fungsi" seperti tertulis awal di spek/delta (kekeliruan hitung spek, dikoreksi di adendum MAT-7); tidak ada fungsi yang hilang. Keputusan delta 09-21: pola acak #70 TIDAK dibagikan ke #134 (kontrak `randomIndex` #70 satu-byte max ≤256 tak melayani rentang arbitrer; #70 tidak diubah). Status akhir register UNVERIFIED U1–U10: adendum MAT-7 di plan 09 (U1/U4/U8 tertutup bukti; U5/U6/U9 tertutup keputusan tercatat; U2/U3/U7/U10 terbawa sebagai jalur tidak diambil).
> Penundaan kategori ini: **mode desimal decimal.js #125 DITUNDA** (keputusan pemilik §7.1 konsep/delta 09-08 — v1 float64 dengan label jujur "≈ floating-point IEEE 754"); mode komplemen dua #126, konvensi 30/360 #132, dan besaran percepatan & torsi #131 TIDAK masuk v1 dan dinyatakan sebagai belum tercakup di halaman toolnya.

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 125 | Scientific & Expression Calculator | JS | selesai |
| 126 | Number Base Converter | JS | selesai |
| 127 | IEEE 754 Floating-Point Visualizer | JS | selesai |
| 128 | Matrix Calculator | JS | selesai |
| 129 | Descriptive Statistics Calculator | JS | selesai |
| 130 | Percentage, Change & Ratio Calculator | JS | selesai |
| 131 | Unit Converter Lengkap | JS | selesai |
| 132 | Date Difference, Working Days & Age Calculator | JS | selesai |
| 133 | Roman Numeral Converter | JS | selesai |
| 134 | Random Number, Dice, Coin & Weighted Wheel Picker | JS | selesai |

## 10. Keuangan, Bisnis & Produktivitas (135-142) — SELESAI

Seluruh 8 tool selesai dibangun & terverifikasi (sprint FIN-1..FIN-8, 2026-12-09/10): registry 171 tool, sitemap 184 loc, build 185 halaman. **Dengan kategori ini roadmap 171 tool / 12 kategori TUNTAS.**

> Konsep production-grade: `docs/concepts/kategori-10/spec.md` (riset 9 Des 2026, tanpa asumsi). Keputusan engine: **8/8 JS, tanpa modul Wasm baru** — tebakan TinyGo #140 gugur oleh probe (boombuler 176.851 B/59.296 B Brotli vs JsBarcode, pola modul byte-identik) dan pdf-lib ditolak untuk #135 (jalur cetak HTML→print-iframe yang dipakai). Mesin bersama: `finance-pipeline` (money.ts formatter Intl IDR satu-satunya jalur rupiah; compound; margin; amortization; freelance; terbilang tulisan tangan + invoice; barcode helper check digit; pomodoro; scratchpad) + chunk bersama 12.533 B/4.439 B Brotli, chunk tool 5.455–10.414 B mentah; satu-satunya muatan pihak ketiga: **JsBarcode 3.12.3 PIN EKSAK** lazy hanya di #140 (64.110 B/9.795 B Brotli; subsetting per simbologi yang diukur tahap riset tidak dipakai — chunk all-format lazy sudah cukup kecil).
> Delta adaptasi: `docs/plans/10-finance-business-productivity.md` · Rencana: `tasks/plan-fin.md` + `tasks/todo-fin.md` (8 sprint FIN-1..8, 41 item). Substansi Indonesia terverifikasi: **PPN #135 = input pengguna + preset berlabel sumber** (efektif 11% DPP nilai lain **PMK 131/2024** non-mewah / 12% mewah / 0% non-PKP) + pernyataan "invoice komersial ≠ faktur pajak" di halaman dan dokumen; **PP 20/2026 terverifikasi penulis spec → F18**, dan #139 menanam **nol tarif pajak** (cadangan = input % pengguna + penafian bukan nasihat pajak; tabel NPPN tidak ditanam, U3). #137: jadwal **integer rupiah** menutup persis ke 0 + perbandingan flat↔anuitas dengan ekuivalen efektif sebagai fitur wajib (flat 8% pada fixture acuan = EAR ±12,40%). Ekstraksi `src/lib/notify.ts` (FIN-6, delta 10-13): `maybeNotifyDone` menjadi adaptor tipis — perilaku bg-jobs dibuktikan identik lewat regresi + smoke bg-jobs di FIN-6 dan diulang pada dist final di FIN-8. **Gerbang quick-capture #142 (delta 10-14) LULUS 5/5** dengan bukti terukur: 0 klik ke mengetik (fokus TEXTAREA saat termuat), multi-note nyata tanpa dialog, autosave tertulis dalam 185 ms dan reload penuh mengembalikan isi persis byte-per-byte, audit DOM tanpa tombol Simpan/toolbar format/ekspor HTML. Status akhir register UNVERIFIED: adendum FIN-8 di plan 10 (U2 tertutup F18 di tahap spec; U1/U3/U4/U6/U7 terjawab keputusan tercatat/ketiadaan yang dinyatakan; U5/U8 terbawa sebagai label jujur).
> Penundaan kategori ini: timer #141 berlingkup halaman-terbuka di v1 (dinyatakan di UI — tanpa akun/sinkronisasi/persistensi lintas halaman); tabel NPPN tidak ditanam (U3); quiet zone #140 adalah kebijakan tool berlabel, bukan klaim angka standar (U4).

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 135 | Invoice & Receipt PDF Generator | JS | selesai |
| 136 | Compound Interest & Investment Calculator | JS | selesai |
| 137 | Loan / KPR / Cicilan Amortization Calculator | JS | selesai |
| 138 | Margin, Markup, Discount & Break-Even Calculator | JS | selesai |
| 139 | Freelance Hourly Rate & Project Pricing Calculator | JS | selesai |
| 140 | Barcode Generator (EAN-13, Code128, UPC, ITF) | JS | selesai |
| 141 | Pomodoro Timer & Local Session Log | JS | selesai |
| 142 | Local Scratchpad / Markdown Notes | JS | selesai |

## 11. Audio, Video & Media Lokal (143-150) — SELESAI

Seluruh 8 tool selesai dibangun & terverifikasi (sprint MED-1..MED-9, 2026-12-10): registry **179 tool, 13 kategori**, sitemap 193 loc, build 194 halaman. **Status penutup roadmap:** angka akhir 179 tool / 13 kategori melampaui nama berkas rencana ini (171) karena Kategori 11 yang lama berstatus "plan" kini benar-benar terbangun — audit retrofit 2026-12-10 membuktikan 171 lama tercapai TANPA kategori ini, lewat komposisi registry yang jujur dicatat apa adanya: **Kategori 1 memuat 27 tool registry** (bukan 20 baris rencana §1 — beberapa nomor rencana terbelah menjadi dua tool, mis. EXIF viewer/stripper dan ICO dua arah, ditambah dpi-setter dan png-compressor), kategori lain sesuai hitungan registry-nya, dan tool referensi sha256-hash di kategori Hash & Crypto; 171 + 8 tool Kategori 11 = 179. Push/deploy Kategori 11 adalah milestone terpisah atas persetujuan Aris; sampai saat itu statusnya selesai lokal, belum live.

> Konsep production-grade: `docs/concepts/kategori-11/spec.md` (riset 10 Des 2026, tanpa asumsi). Keputusan engine: **8/8 JS native, tanpa modul Wasm Go/TinyGo baru** — ffmpeg.wasm mustahil di situs ini (core @ffmpeg/core 0.12.10 terukur 32.232.419 B > batas 25 MiB per berkas Cloudflare, core GPL-2.0-or-later, CDN terblokir CSP produksi); kedua tebakan TinyGo gugur oleh bukti (#148: MediaInfoModule.wasm pihak ketiga hanya 2.637.071 B di Web Worker; #149: aritmetika teks murni). Mesin bersama: `audio-pipeline` (caps satu-satunya sumber angka cap; wav encoder RIFF tulisan tangan; levels peak/RMS + LUFS BS.1770 di belakang gerbang fixture delta 11-14; noise white/pink Kellet/brown difixture statistik; tone; format; segment) + `media-pipeline`.
> Delta adaptasi: `docs/plans/11-audio-video-media.md` · Rencana: `tasks/plan-med.md` + `tasks/todo-med.md` (9 sprint MED-1..9, 40 item; 41 baris checkbox aktual — adendum MED-9). Integrasi akhir MED-9: search 16/16 kueri peringkat 0, gradien 203 entri/193 unik (9 baru unik, 8 grup duplikat lama), audit 12 jebakan + U1–U8 bersih (grep @ffmpeg = 0, `_headers` identik sebelum kategori, pin eksak keenam paket utuh, tanpa GIF/trim video, tanpa ETA/daftar codec Safari tertanam), MediaInfoModule.wasm 2.637.071 B hanya di graf #148, regresi 1.244 tes 0 gagal, sensus 582 pemeriksaan 0 meluber, smoke CDP 8/8 tool + beranda/kategori bersih. LUFS #144 dikirim sesudah gerbang fixture delta 11-14 lulus; perekaman layar/izin nyata + Safari/Firefox tidak terverifikasi headless (tercatat MED-7).

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 143 | Audio Trimmer & Cutter | JS | selesai |
| 144 | Audio Volume Booster & Normalizer | JS | selesai |
| 145 | Audio Speed & Pitch Changer | JS | selesai |
| 146 | Local Screen, Webcam & Audio Recorder | JS | selesai |
| 147 | Video Frame / Thumbnail Extractor | JS | selesai |
| 148 | Video Metadata & Codec Inspector | JS | selesai |
| 149 | Subtitle (SRT to VTT) Converter & Time Shifter | JS | selesai |
| 150 | Tone / Frequency & White Noise Generator | JS | selesai |

## 12. Audit Keamanan Defensif & AppSec (151-171)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 151 | HTTP Security Headers Auditor & Grader | sec-lite (TinyGo) | done |
| 152 | CSP Evaluator & Bypass Checker | JS (csp_evaluator) | done |
| 153 | HAR File Security & Secret Auditor | sec-core (Go) | done |
| 154 | Set-Cookie Security Flag Auditor | sec-lite (TinyGo) | done |
| 155 | CORS Simulator & Misconfig Checker | sec-lite (TinyGo) | done |
| 156 | SRI Hash Generator & Verifier | sec-lite (TinyGo) | done |
| 157 | Local Secret & API Key Scanner | sec-lite (TinyGo) | done |
| 158 | JS Bundle & Source Map Inspector | JS (trace-mapping) + sec-lite (TinyGo) | done |
| 159 | SBOM (CycloneDX & SPDX) Auditor | sec-core (Go) | done |
| 160 | Dependency Lockfile Hygiene Inspector | sec-core (Go) | done |
| 161 | Log & Config PII / Secret Redactor | sec-lite (TinyGo) | done |
| 162 | X.509 / PEM Certificate & Chain Auditor | sec-core (Go) | done |
| 163 | SPF, DMARC (RFC 9989), DKIM & MTA-STS Auditor | sec-lite (TinyGo) | done |
| 164 | SAML 2.0 XML Decoder & Inspector | sec-core (Go) | done |
| 165 | OAuth 2.0 / OIDC & PKCE Inspector | JS (WebCrypto) | done |
| 166 | security.txt (RFC 9116) Generator & Validator | sec-lite (TinyGo) | done |
| 167 | CVSS v4.0 Official Score & Vector Calculator | sec-lite (TinyGo) | done |
| 168 | OWASP ASVS 5.0.0 Interactive Checklist | JS (ASVS dataset) | done |
| 169 | Web Server & Edge Config Auditor | sec-lite (TinyGo) | done |
| 170 | Dockerfile & Compose Hardening Auditor | sec-lite (TinyGo) | done |
| 171 | Pemeriksa Keterjangkauan Situs (Site Reachability Checker) | JS (live, tanpa backend) | done |
