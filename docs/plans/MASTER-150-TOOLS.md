# Rencana Induk: 150 Tools 100% Client-Side — fee-toolkits

Status: PLAN (disetujui Aris, 2026-12-05). Konsep production-grade per kategori dikirim Aris bertahap.
Konsep yang sudah diterima: Kategori 1 (docs/plans/01-image-and-graphics.md). Kategori 2-11: menunggu konsep dari Aris.

**Perluasan roadmap (2026-12-06): Kategori 12 "Audit Keamanan Defensif & AppSec" (#151–170) diterima dari Aris — roadmap menjadi 170 tools / 12 kategori. Pertanyaan terbuka: apakah file ini diganti nama (mis. `MASTER-170-TOOLS.md`)? Menunggu keputusan pemilik — jangan ganti nama sepihak.**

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

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 56 | Multi-Algorithm Hash Generator (MD5, SHA-1, SHA-256, SHA-512, BLAKE3) | TinyGo | plan |
| 57 | File Checksum Verifier | TinyGo | plan |
| 58 | Password Generator & Entropy Checker | JS | plan |
| 59 | AES-GCM Text & File Encryptor / Decryptor | TinyGo | plan |
| 60 | RSA / Ed25519 Key Pair Generator | Go | plan |
| 61 | Post-Quantum Key Generator (ML-KEM / ML-DSA) | Go | plan |
| 62 | HMAC Generator & Verifier | TinyGo | plan |
| 63 | Bcrypt / Argon2id Hash Generator & Verifier | Go | plan |
| 64 | Base32 / Base58 / Base64 / Base85 Encoder & Decoder | TinyGo | plan |
| 65 | UUID (v4, v7) / ULID / NanoID Bulk Generator | TinyGo | plan |
| 66 | BIP39 Mnemonic / Passphrase Generator | TinyGo | plan |
| 67 | X.509 SSL Certificate & CSR Decoder | Go | plan |
| 68 | TOTP / 2FA Code Generator & Tester | TinyGo | plan |
| 69 | SSH Public Key Fingerprint Inspector | Go | plan |
| 70 | CSP Header Builder | JS | plan |

## 5. Manipulasi Teks & Penulisan (71-85)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 71 | Word, Character, Sentence & Reading Time Counter | JS | plan |
| 72 | Case Converter | JS | plan |
| 73 | Remove Duplicate Lines & Sort Lines | TinyGo | plan |
| 74 | Bulk Find & Replace (Regex Support) | TinyGo | plan |
| 75 | Lorem Ipsum & Fake JSON/CSV Data Generator | TinyGo | plan |
| 76 | URL Slug Generator | JS | plan |
| 77 | Text to Binary / Hex / Octal / ASCII / Morse | TinyGo | plan |
| 78 | Whitespace, Empty Line & Line Break Cleaner | JS | plan |
| 79 | List Prefix/Suffix Adder & Delimiter Converter | JS | plan |
| 80 | Invisible / Zero-Width Character Detector & Cleaner | TinyGo | plan |
| 81 | Unicode Inspector & Escaper | TinyGo | plan |
| 82 | Text Reverser & Upside-Down Text | JS | plan |
| 83 | Extract Emails, URLs, or IPs from Text | TinyGo | plan |
| 84 | Markdown Table Generator & Formatter | JS | plan |
| 85 | String Escape / Unescape (JSON, SQL, HTML, Go, JS) | TinyGo | plan |

## 6. Arsip, File, Biner & CSV (86-97)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 86 | ZIP Creator & Extractor | Go | plan |
| 87 | GZIP / Brotli / Zstd Compressor & Decompressor | Go | plan |
| 88 | TAR / TAR.GZ Extractor & Creator | Go | plan |
| 89 | Hex Viewer & Binary File Inspector | TinyGo | plan |
| 90 | File Splitter & Joiner | TinyGo | plan |
| 91 | Large CSV Viewer, Search & Filter | Go | plan |
| 92 | CSV Column Extractor, Reorder & Deduplicator | Go | plan |
| 93 | CSV Merger | Go | plan |
| 94 | MIME Type & Magic Bytes File Detector | TinyGo | plan |
| 95 | Any File to Base64 / Data URI Converter | TinyGo | plan |
| 96 | QR Code Generator (URL, Wi-Fi, vCard) | TinyGo | plan |
| 97 | QR Code & Barcode Scanner | JS | plan |

## 7. Desain, CSS, Warna & SVG (98-112)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 98 | Color Converter (HEX, RGB, HSL, OKLCH, LAB, CMYK) | JS | plan |
| 99 | WCAG Color Contrast & Accessibility Checker | JS | plan |
| 100 | Color Blindness Simulator | JS | plan |
| 101 | CSS Gradient Generator | JS | plan |
| 102 | CSS Box Shadow & Layered Shadow Generator | JS | plan |
| 103 | CSS Glassmorphism & Neumorphism Generator | JS | plan |
| 104 | CSS Grid & Flexbox Visual Playground | JS | plan |
| 105 | CSS Clip-Path & Fancy Border-Radius Generator | JS | plan |
| 106 | PX to REM / EM / VW / PT Converter | JS | plan |
| 107 | Tailwind CSS Color Shade Generator (50-950) | JS | plan |
| 108 | Fluid Typography clamp() Calculator | JS | plan |
| 109 | SVG Optimizer & Path Minifier | TinyGo | plan |
| 110 | SVG to PNG / JSX / Data URI Converter | JS | plan |
| 111 | CSS Cubic-Bezier Easing Visualizer | JS | plan |
| 112 | Aspect Ratio & Responsive Breakpoint Calculator | JS | plan |

## 8. Jaringan, Sistem & DevOps (113-124)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 113 | IPv4 / IPv6 Subnet & CIDR Calculator | TinyGo | plan |
| 114 | IP Address Range to CIDR Converter | TinyGo | plan |
| 115 | Unix Timestamp Converter | JS | plan |
| 116 | World Timezone Converter & Overlap Finder | JS | plan |
| 117 | Linux chmod Permission Calculator | JS | plan |
| 118 | HTTP Status Code & Header Reference Lookup | JS | plan |
| 119 | User-Agent String Parser | TinyGo | plan |
| 120 | MAC Address Generator & Format Converter | JS | plan |
| 121 | Bandwidth, Throughput & Download Time Calculator | JS | plan |
| 122 | Docker Compose to docker run Converter | TinyGo | plan |
| 123 | .gitignore Generator | JS | plan |
| 124 | Robots.txt & Sitemap.xml Generator | JS | plan |

## 9. Matematika, Statistik & Konversi (125-134)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 125 | Scientific & Expression Calculator | TinyGo | plan |
| 126 | Number Base Converter | TinyGo | plan |
| 127 | IEEE 754 Floating-Point Visualizer | TinyGo | plan |
| 128 | Matrix Calculator | TinyGo | plan |
| 129 | Descriptive Statistics Calculator | TinyGo | plan |
| 130 | Percentage, Change & Ratio Calculator | JS | plan |
| 131 | Unit Converter Lengkap | JS | plan |
| 132 | Date Difference, Working Days & Age Calculator | JS | plan |
| 133 | Roman Numeral Converter | JS | plan |
| 134 | Random Number, Dice, Coin & Weighted Wheel Picker | JS | plan |

## 10. Keuangan, Bisnis & Produktivitas (135-142)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 135 | Invoice & Receipt PDF Generator | JS | plan |
| 136 | Compound Interest & Investment Calculator | JS | plan |
| 137 | Loan / KPR / Cicilan Amortization Calculator | JS | plan |
| 138 | Margin, Markup, Discount & Break-Even Calculator | JS | plan |
| 139 | Freelance Hourly Rate & Project Pricing Calculator | JS | plan |
| 140 | Barcode Generator (EAN-13, Code128, UPC, ITF) | TinyGo | plan |
| 141 | Pomodoro Timer & Local Session Log | JS | plan |
| 142 | Local Scratchpad / Markdown Notes | JS | plan |

## 11. Audio, Video & Media Lokal (143-150)

| # | Tool | Engine | Status |
|---|------|--------|--------|
| 143 | Audio Trimmer & Cutter | JS | plan |
| 144 | Audio Volume Booster & Normalizer | JS | plan |
| 145 | Audio Speed & Pitch Changer | JS | plan |
| 146 | Local Screen, Webcam & Audio Recorder | JS | plan |
| 147 | Video Frame / Thumbnail Extractor | JS | plan |
| 148 | Video Metadata & Codec Inspector | TinyGo | plan |
| 149 | Subtitle (SRT to VTT) Converter & Time Shifter | TinyGo | plan |
| 150 | Tone / Frequency & White Noise Generator | JS | plan |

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
