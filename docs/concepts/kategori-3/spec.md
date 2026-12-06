# LokalKit — Spesifikasi Produksi Kategori 3: Developer, Kode & Format Data (20 Tools)

Dokumen ini merupakan spesifikasi teknis **tanpa asumsi** berbasis riset rilis pustaka, *breaking changes*, dan catatan keamanan terbaru per **Desember 2026**. Dokumen ini disusun sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 20 alat Kategori 3 (#36–#55) secara presisi, ringan, dan bebas halusinasi API lawas.

---

## 1. Stack & Versi Terverifikasi (Status Desember 2026)

Seluruh runtime dan pustaka di bawah ini telah diverifikasi terhadap rilis stabil terbaru:

| Komponen | Paket / Runtime | Versi Terverifikasi | Status Rilis (2026) | Peran Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Go Wasm (Standar)** | Go (`GOOS=js GOARCH=wasm`) | **`Go 1.27.3`** *(basis 1.27)* | Agt–Nov 2026 | Kompilasi `dev-schema.wasm` & `encoding/json/v2` stabil |
| **TinyGo Wasm** | TinyGo (`-target wasm`) | **`v0.45.0`** *(wajib $\ge 0.45$)* | 1–2 Des 2026 | Kompilasi `dev-lite.wasm` (memperbaiki bug `reflect.SliceOf` pada `jsonv2`) |
| **JSON Syntax & Streaming** | `encoding/json/jsontext` & `encoding/json/v2` | **Stdlib Go 1.27** | Agt 2026 | Formatter, validator ketat (UTF-8 & duplicate key), minifier (#36) |
| **JSONPath (RFC 9535)** | `github.com/theory/jsonpath` | **`v0.13.1`** | Des 2026 | Query JSONPath RFC 9535 + *located normalized paths* (#37) |
| **YAML (Resmi YAML Org)** | `go.yaml.in/yaml/v4` | **`v4.0.0`** | Nov 2026 | Pengganti resmi `gopkg.in/yaml.v3` (*unmaintained*); JSON $\leftrightarrow$ YAML (#38) |
| **TOML (v1.1.0)** | `github.com/pelletier/go-toml/v2` | **`v2.4.3`** | Jun–Nov 2026 | Parser & encoder TOML v1.1.0 + `DecodeError` kontekstual (#41) |
| **JSON Schema Validator** | `github.com/santhosh-tekuri/jsonschema/v6` | **`v6.0.3`** | 2026 | Validasi Draft 2020-12, 2019-09, 7, 6, 4 + *depth limit* (#44) |
| **OpenAPI / Swagger** | `github.com/pb33f/libopenapi` + `libopenapi-validator` | **`v0.45.0`** + **`v0.16.2+`** | Okt–Nov 2026 | Validasi lossless OpenAPI 3.0, 3.1, 3.2 & Swagger 2.0 (#55) |
| **Code Minifier (Go)** | `github.com/tdewolff/minify/v2` | **`v2.25.0`** | 17 Nov 2026 | Minifier terpadu HTML, CSS, JS, SVG, XML, JSON (#46 Minify) |
| **Diff Engine (Go)** | `github.com/sergi/go-diff` | **Latest (`master` Nov 2026)** | Nov 2026 | Myers diff, *rune-safe UTF-8*, unified & inline patch (#48) |
| **Cron Parser (Go)** | `github.com/adhocore/gronx` | **`v1.20.14`** | 1 Des 2026 | Zero-dependency parser 5/6/7 segmen (`L`, `W`, `#`, `NextTick`) (#49) |
| **SQL Formatter (JS)** | `sql-formatter` | **`15.10.0`** | 20 Nov 2026 | Formatter 15+ dialek SQL (Postgres, MySQL, BigQuery, SQLite, dll.) (#45) |
| **Code Beautifier (JS)** | `prettier` (`prettier/standalone`) | **`3.10.2`** | 3 Des 2026 | Beautifier HTML, CSS, JS secara *lazy-load* per plugin (#46 Beautify) |
| **JWT & WebCrypto (JS)** | `jose` | **`6.2.19`** | 1 Des 2026 | Decode & verifikasi tanda tangan JWS/JWT berbasis WebCrypto (#50) |
| **Markdown & Sanitasi** | `marked` + `dompurify` | **`18.4.0`** + **`>= 3.5.0`** | 1–3 Des 2026 | Shared dengan Kategori 2 (#35); menutup CVE-2026-140391/144292 (#53) |

---

## 2. Arsitektur Bundling 3-Tier (Pelajaran Anti-Bloat dari `pdf-core.wasm`)

Kesalahan fatal pada kategori berisi 20 alat developer adalah menggabungkan parser berat seperti `libopenapi` ke dalam satu file `.wasm` bersama alat ringan seperti JSON Formatter atau Cron Parser.

Kategori 3 dipecah menjadi **3 tier eksekusi independen** agar halaman alat harian tetap termuat dalam hitungan milidetik:

1.  **Tier 1 — `dev-lite.<hash>.wasm` (TinyGo `v0.45.0`, target $\le 450\text{ KB}$ Brotli):**
    *   Hanya memuat pustaka standar Go dan paket *pure-Go* ringan tanpa refleksi masif.
    *   Menangani: **#36 JSON Format/Validate/Minify**, **#37 JSONPath**, **#39 JSON $\leftrightarrow$ CSV**, **#40 JSON $\leftrightarrow$ XML**, **#42 JSON $\rightarrow$ Go Struct**, **#43 JSON $\rightarrow$ TS/Zod**, **#47 Regex (Mode RE2)**, **#48 Diff**, **#49 Cron**, **#52 HTML Entities**, dan **#54 cURL Converter**.
    *   Dijalankan dengan **`wasm_exec_tinygo.js`** di dalam `dev-lite-worker.ts`.
2.  **Tier 2 — `dev-schema.<hash>.wasm` (Go `1.27.3` standar, target $\le 3.5\text{ MB}$ Brotli / $< 18\text{ MiB}$ mentah):**
    *   Hanya diunduh (*strict lazy-load*) saat pengguna membuka 5 alat yang memerlukan parser kompleks atau refleksi penuh: **#38 JSON $\leftrightarrow$ YAML**, **#41 JSON $\leftrightarrow$ TOML**, **#44 JSON Schema Validator**, **#46 Code Minifier (`tdewolff/minify/v2`)**, dan **#55 OpenAPI Validator**.
    *   Dijalankan dengan **`wasm_exec_go.js`** di dalam `dev-schema-worker.ts`.
3.  **Tier 3 — Dedicated Lazy ESM JS Modules (0 KB di halaman lain):**
    *   Menggunakan pustaka browser terbaik di kelasnya atau API bawaan browser: **#45 SQL Formatter** (`sql-formatter`), **#46 Beautifier** (`prettier/standalone` + plugin dinamis), **#47 Regex (Mode ECMAScript)** (timeout-guarded Worker), **#50 JWT** (`jose`), **#51 URL/Query Builder** (Native `URL`), dan **#53 Markdown Live Editor** (`marked` + `dompurify`).

> **Aturan Eskalasi Compiler (Build Guardrail):** Jika saat pengujian `tinygo test` atau `tinygo build` pada salah satu paket pihak ketiga di `dev-lite` (misalnya `theory/jsonpath` atau `sergi/go-diff`) muncul error kompilasi atau *panic* runtime TinyGo, AI agent **dilarang** memodifikasi *fork* TinyGo — pindahkan handler tersebut secara bersih ke `dev-schema.wasm` (Go 1.27 standar) dan perbarui rute pada `dev-client.ts`.

---

## 3. Delapan Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada korpus 2023–2025 rentan melakukan kesalahan pada 8 titik berikut. Semua poin ini berstatus **wajib dipatuhi**:

### Jebakan 1: `encoding/json/v2` & `encoding/json/jsontext` di Go 1.27 + Syarat TinyGo `v0.45.0`
1.  Sejak **Go 1.27** (19 Agt 2026), `encoding/json/v2` dan `encoding/json/jsontext` **sudah stabil dan keluar dari `GOEXPERIMENT`**. Tidak perlu flag `GOEXPERIMENT=jsonv2`.
2.  **Perubahan perilaku default yang penting untuk #36 JSON Validator:**
    *   `json/v2` dan `jsontext` **menolak UTF-8 tidak valid** dan **menolak duplicate object member names secara default** (sesuai praktik aman RFC 8259).
    *   Di UI #36, tampilkan opsi *"Izinkan duplicate keys (Mode Longgar)"* — secara *default* aktifkan mode ketat agar pengguna langsung mendapat peringatan jika ada kunci JSON ganda yang menimpa data.
3.  **API sintaksis terverifikasi (`encoding/json/jsontext`):**
    *   `type Value []byte` (identik dengan `json.RawMessage` di v1).
    *   Metode yang terverifikasi: `func (v *Value) Indent(opts ...Options) error`, `func (v *Value) Compact(opts ...Options) error`, dan `func (v Value) IsValid(opts ...Options) bool`.
    *   Gunakan `go doc encoding/json/jsontext` saat menulis opsi indentasi agar tidak menebak nama fungsi opsi.
4.  **Syarat keras TinyGo `>= v0.45.0`:** Pada TinyGo `v0.42.x`, `encoding/json/v2` memicu *panic* `unimplemented: reflect.SliceOf()` (issue `tinygo#5740`). TinyGo `v0.45.0` (Des 2026) telah mengimplementasikan `reflect.SliceOf`, `StructOf`, `MapOf`, `FuncOf`, dan `Value.Call`.

### Jebakan 2: `gopkg.in/yaml.v3` Sudah Unmaintained $\rightarrow$ Wajib `go.yaml.in/yaml/v4`
*   Repositori lawas `gopkg.in/yaml.v3` resmi berstatus *unmaintained* sejak April 2025. Organisasi resmi YAML mengambil alih pemeliharaan di **`go.yaml.in/yaml/v4`** (`v4.0.0`, Nov 2026), sementara `v3` dibekukan hanya untuk *security fix*.
*   **Cara pakai baru di `v4`:** Gunakan `yaml.Load(data, &out, yaml.WithUniqueKeys())` dan `yaml.Dump(&val, yaml.WithIndent(indent))` (atau `yaml.NewLoader` / `yaml.NewDumper` untuk *multi-document YAML* yang dipisahkan `---`).
*   **Perhatian konversi YAML $\rightarrow$ JSON:** YAML 1.1/1.2 mengizinkan kunci map non-string (misal angka/boolean) dan nilai float `.nan`/`.inf` yang **ilegal di JSON**. Modul Go wajib menormalisasi kunci map menjadi `string` dan menolak/menandai `NaN`/`Inf` secara eksplisit sebelum serialisasi ke JSON.

### Jebakan 3: `kin-openapi` Terkena CVE Des 2026 $\rightarrow$ Wajib `pb33f/libopenapi` + `libopenapi-validator`
*   **Dilarang memakai `github.com/getkin/kin-openapi`** — modelnya bersifat *lossy* dan memiliki rentetan kerentanan hingga akhir 2026 (`CVE-2026-100352` Okt 2026 terkait YAML NaN/Inf bypass dan `CVE-2026-142245` Des 2026 terkait auth bypass).
*   **Gunakan `github.com/pb33f/libopenapi` (`v0.45.0`) + `github.com/pb33f/libopenapi-validator` (`v0.16.2+`):**
    1.  Mendukung penuh validasi **OpenAPI 3.0, 3.1, 3.2**, serta parsing **Swagger 2.0**.
    2.  **Perbedaan identitas tipe JSON Schema:** `libopenapi-validator` `v0.16+` menggunakan fork **`github.com/pb33f/jsonschema/v6`**, BUKAN `github.com/santhosh-tekuri/jsonschema/v6`. Jangan mencampur tipe struct error dari dua module path tersebut.
    3.  **Zero Remote `$ref` Fetch (Kepatuhan CSP):** Di browser dengan `connect-src 'self'`, nonaktifkan resolusi *remote URL* `$ref` pada `datamodel.DocumentConfiguration` (`AllowRemoteReferences: false`, `AllowFileReferences: false`) agar validator tidak menggantung atau memicu pelanggaran CSP; laporkan `$ref` eksternal sebagai *warning* informatif di UI.
    4.  **Pre-konversi YAML $\rightarrow$ JSON untuk skema bersarang kompleks:** Sesuai dokumentasi resmi `libopenapi-validator`, pada dokumen YAML dengan `allOf`/`oneOf`/`anyOf` sangat dalam, sediakan jalur pre-konversi YAML ke JSON sebelum validasi skema agar tidak gagal pada struktur `map[interface{}]interface{}`.

### Jebakan 4: `robfig/cron` Mati Sejak 2020 & Larangan Import `time/tzdata` di TinyGo
*   **Dilarang memakai `github.com/robfig/cron/v3`** (tidak dirawat sejak 2020 dan memiliki bug *panic* pada rentang tertentu).
*   Gunakan **`github.com/adhocore/gronx` (`v1.20.14`, 1 Des 2026)** di `dev-lite.wasm`: nol dependensi eksternal, mendukung 5/6/7 segmen termasuk `L`, `W`, `#`, serta `IsValid` dan perhitungan jadwal berikutnya (*Next Runs*).
*   **Larangan keras di Wasm:** Jangan pernah mengimpor `_ "time/tzdata"` ke dalam `dev-lite.wasm` karena langsung menambah ukuran biner sekitar $450\text{ KB}$. Biarkan Go menghitung *epoch timestamp* UTC (atau offset lokal), lalu format tampilan zona waktu IANA (seperti `Asia/Jakarta`, `America/New_York`, `UTC`) di sisi browser menggunakan **`Intl.DateTimeFormat`** bawaan JS ($0\text{ KB}$).

### Jebakan 5: `prettier-standalone` di npm adalah Paket Mati 2017!
*   **Jebakan klasik AI agent:** Agent sering menjalankan `npm install prettier-standalone` (paket tidak resmi dari tahun 2017).
*   **Cara benar per Desember 2026:** Install **`prettier` (`3.10.2`)** lalu impor *subpath* resminya secara dinamis (*lazy-load* di Web Worker):
    ```ts
    const prettier = await import('prettier/standalone');
    // Muat plugin HANYA sesuai bahasa yang dipilih pengguna:
    // HTML : import('prettier/plugins/html')
    // CSS  : import('prettier/plugins/postcss')
    // JS   : [import('prettier/plugins/babel'), import('prettier/plugins/estree')]
    ```
    Catatan penting: Sejak Prettier v3, memformat JavaScript/TypeScript **WAJIB** menyertakan **kedua** plugin `babel` **dan** `estree` (jika `estree` lupa disertakan, Prettier akan langsung throw error!).
*   **Minifier #46:** Jangan pakai `html-minifier-terser` (kompleks di browser bundler). Gunakan **`github.com/tdewolff/minify/v2` (`v2.25.0`)** di `dev-schema.wasm` untuk meminifikasi HTML (`text/html`), CSS (`text/css`), dan JS (`application/javascript`) melalui satu API seragam.

### Jebakan 6: Proteksi ReDoS Wajib pada #47 Regex Tester
*   Ekspresi reguler jahat atau salah ketik seperti `^(a+)+$` terhadap input `"aaaaaaaaaaaaaaaaaaaaaaaaaaaa!"` akan membekukan *main thread* browser selamanya (*Catastrophic Backtracking / ReDoS*).
*   **Solusi produksi Dual-Engine:**
    1.  **Mode JS ECMAScript (Default):** Selalu eksekusi `new RegExp(pattern, flags)` di dalam **dedicated `regex-worker.ts`** dengan *watchdog timer* keras ($1500\text{ ms}$). Jika waktu habis, *client* memanggil **`worker.terminate()`**, membuat ulang worker baru, dan menampilkan peringatan *"Pola regex terdeteksi backtracking berlebihan (timeout 1.5s)"*.
    2.  **Mode Go RE2 (`regexp` di `dev-lite.wasm`):** Menjamin kompleksitas waktu linear $O(n)$ (anti-ReDoS secara matematis), sangat berguna bagi pengguna Go, Rust, dan konfigurasi Google Cloud / Envoy.

### Jebakan 7: Keamanan Kriptografi & XSS pada #50 JWT, #52 HTML Entities, & #53 Markdown
1.  **#50 JWT (`jose` `6.2.19`):**
    *   Gunakan `decodeProtectedHeader` dan `decodeJwt` untuk inspeksi instan tanpa kunci.
    *   Untuk verifikasi tanda tangan (`jwtVerify` dengan `importSPKI`, `importJWK`, atau `TextEncoder` untuk HMAC), **wajib tolak algoritma `"none"`** dan **dilarang memanggil `createRemoteJWKSet(url)`** (melanggar prinsip *Zero-Upload* dan CSP `connect-src 'self'`). Semua kunci/JWKS harus ditempel lokal oleh pengguna.
2.  **#52 HTML Entity Decoder:**
    *   **Dilarang keras** melakukan decode dengan cara `textarea.innerHTML = input; return textarea.value;` atau `DOMParser` tanpa sanitasi di main thread.
    *   Gunakan **`html.UnescapeString` & `html.EscapeString`** bawaan Go di `dev-lite.wasm` (mendukung penuh 2.125 *HTML5 named entities* + kode desimal `&#123;` & heksadesimal `&#x1F600;`, $100\%$ bebas XSS).
3.  **#53 Markdown Live Editor:**
    *   Wajib **`marked` `18.4.0`** + **`dompurify >= 3.5.0`** (menutup `CVE-2026-140391` & `CVE-2026-144292`).
    *   Nonaktifkan rendering HTML mentah tidak aman dan pastikan tautan hasil pratinjau menyertakan `rel="noopener noreferrer"`.

### Jebakan 8: Parser Tanpa Regex Rapuh untuk #42, #43, & #54
*   **#42 JSON $\rightarrow$ Go Struct & #43 JSON $\rightarrow$ TypeScript / Zod:**
    *   Jangan menggunakan manipulasi string regex. Bangun **Type Inference AST** berbasis `jsontext.Decoder`: gabungkan skema seluruh elemen dalam array objek (misalnya jika elemen ke-0 punya `phone: "081"` dan elemen ke-1 punya `phone: null` atau tidak ada, maka tipe Go menjadi `*string` dengan tag `omitempty` dan tipe TS/Zod menjadi `string | null` / `.optional().nullable()`).
    *   Tangani nama *field* tidak valid (seperti `"2fa-enabled"` atau `"type"`) dengan sanitasi *identifier* otomatis + *PascalCase* Go yang benar (`ID`, `URL`, `HTTP`, `JSON`, `UUID`).
*   **#54 cURL $\rightarrow$ Fetch / Go `net/http`:**
    *   Wajib menulis **POSIX Shell Lexer** murni di Go yang memahami *single quotes* `'...'`, *double quotes* `"..."`, ANSI-C `$'...'`, *backslash escaping*, dan penyambungan baris `\\\n`.
    *   Dukung flag nyata paling sering dipakai: `-X/--request`, `-H/--header`, `-d/--data/--data-raw/--data-binary/--data-urlencode`, `-u/--user` (Basic Auth), `-A/--user-agent`, `-b/--cookie`, `-F/--form`, `-I/--head`, `-G/--get`, dan `-L/--location`.
    *   **Wajib escape string literal** dengan `strconv.Quote` (untuk output Go) dan `JSON.stringify` (untuk output JS Fetch) agar input cURL berbahaya tidak merusak sintaks kode yang dihasilkan.

---

## 4. Matriks Spesifikasi Detail 20 Tools (#36–#55)

| \# | Slug & Nama Tool | Tier & Engine Final | Paket / API Terverifikasi | Pola UI Workspace | Fitur Kunci Produksi |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 36 | `json-formatter` **JSON Formatter, Validator & Minifier** | Tier 1 (`TinyGo` `dev-lite`) | `encoding/json/jsontext` (`Value.Indent`, `Compact`, `IsValid`) | Dual-Pane Live Pipe | Indent 2/4/Tab, Minify, Deteksi baris/kolom error, Cek *duplicate keys* ketat |
| 37 | `jsonpath-tester` **JSON Path & Query Tester** | Tier 1 (`TinyGo` `dev-lite`) | `github.com/theory/jsonpath` `v0.13.1` (`Parse`, `Select`, `SelectLocated`) | Dual-Pane + Query Bar | Standar RFC 9535, tampilkan nilai hasil & *normalized path* (`$['a'][0]`) |
| 38 | `json-yaml` **JSON $\leftrightarrow$ YAML Converter** | Tier 2 (`Go 1.27` `dev-schema`) | `go.yaml.in/yaml/v4` `v4.0.0` (`Load`/`Dump`, `NewLoader`) | Dual-Pane Live Pipe | Konversi 2 arah, *multi-doc YAML* $\rightarrow$ JSON array, opsi indent 2/4 |
| 39 | `json-csv` **JSON $\leftrightarrow$ CSV Converter** | Tier 1 (`TinyGo` `dev-lite`) | `encoding/csv` + `encoding/json/jsontext` | Dual-Pane + Table Preview | *Flatten* nested JSON (`user.name`), pilih delimiter (`,`, `;`, `\t`), RFC 4180 |
| 40 | `json-xml` **JSON $\leftrightarrow$ XML Converter** | Tier 1 (`TinyGo` `dev-lite`) | `encoding/xml` streaming decoder/encoder | Dual-Pane Live Pipe | Konvensi atribut (`@attr`), teks (`#text`), *pretty-print* XML, validasi tag |
| 41 | `json-toml` **JSON $\leftrightarrow$ TOML Converter** | Tier 2 (`Go 1.27` `dev-schema`) | `github.com/pelletier/go-toml/v2` `v2.4.3` | Dual-Pane Live Pipe | Dukungan TOML v1.1.0, laporan baris/kolom `DecodeError` manusiawi |
| 42 | `json-to-go` **JSON to Go Struct Generator** | Tier 1 (`TinyGo` `dev-lite`) | Custom Type Inference AST + `go/format` *(atau formatter internal)* | Dual-Pane Live Pipe | *Inline* vs *nested structs*, `omitempty`, *array union merging*, tag `json` |
| 43 | `json-to-ts-zod` **JSON to TypeScript / Zod Schema** | Tier 1 (`TinyGo` `dev-lite`) | Custom Type Inference AST di `dev-lite` | Dual-Pane Live Pipe | Output `interface`, `type`, atau `z.object({...})` (Zod v3/v4), deteksi `nullable` |
| 44 | `json-schema-validator` **JSON Schema Validator** | Tier 2 (`Go 1.27` `dev-schema`) | `github.com/santhosh-tekuri/jsonschema/v6` `v6.0.3` | Dual-Input (Schema + Data) $\rightarrow$ Error Tree | Draft 2020-12/2019-09/7/6/4, validasi *format* (`email`, `uuid`, `uri`, `date-time`) |
| 45 | `sql-formatter` **SQL Formatter & Beautifier** | Tier 3 (`JS` Worker) | `sql-formatter` `15.10.0` (`format`, `formatDialect`) | Dual-Pane Live Pipe | 15+ dialek (PostgreSQL, MySQL, MariaDB, SQLite, BigQuery, T-SQL), `keywordCase` |
| 46 | `code-minifier-beautifier` **HTML / CSS / JS Minifier & Beautifier** | Hybrid: Tier 2 (Minify) + Tier 3 (Beautify) | Minify: `tdewolff/minify/v2` `v2.25.0`; Beautify: `prettier` `3.10.2` | Dual-Pane + Size Delta | Switch bahasa (HTML/CSS/JS), indikator hemat byte (`-42%`), *lazy plugins* |
| 47 | `regex-tester` **Regex Tester, Debugger & Cheatsheet** | Hybrid: Tier 3 (JS Worker) + Tier 1 (`TinyGo` RE2) | JS `RegExp` (timeout $1.5\text{ s}$) + Go `regexp` (RE2 linear) | Visual Match Highlighter + Groups Table | Highlight match & *capture groups*, mode *Replace*, *flags* (`g/i/m/s/u`), cheatsheet |
| 48 | `diff-checker` **Text & Code Diff Checker** | Tier 1 (`TinyGo` `dev-lite`) | `github.com/sergi/go-diff` | Dual-Input $\rightarrow$ Split / Unified Diff | Mode *side-by-side* & *unified patch*, abaikan *whitespace*, statistik `+`/`-` baris |
| 49 | `cron-parser` **Cron Expression Parser & Next Runs** | Tier 1 (`TinyGo` `dev-lite`) + JS `Intl` | `github.com/adhocore/gronx` `v1.20.14` + `Intl.DateTimeFormat` | Structured Inspector + Builder | 5/6/7 segmen (`L`, `W`, `#`), penjelasan bahasa alami ID/EN, 10–50 jadwal berikutnya |
| 50 | `jwt-decoder` **JWT Decoder, Inspector & Verifier** | Tier 3 (`JS` WebCrypto) | `jose` `6.2.19` (`decodeJwt`, `decodeProtectedHeader`, `jwtVerify`) | Dual-Pane + Signature Panel | Warna 3 bagian token, cek `exp`/`nbf`/`iat` lokal, verifikasi HS/RS/ES/EdDSA |
| 51 | `url-encoder` **URL Encoder / Decoder & Query Builder** | Tier 3 (`JS` Native) | Native `URL`, `URLSearchParams`, `encodeURIComponent` | Dual-Pane + Key-Value Editor | Edit query params per baris tabel, decode komponen `protocol/host/path/hash` |
| 52 | `html-entities` **HTML Entity Encoder / Decoder** | Tier 1 (`TinyGo` `dev-lite`) | Go Stdlib `html` + encoder *numeric* (`&#x...;`) | Dual-Pane Live Pipe | Encode minimal (`&<>"'`) atau semua non-ASCII, decode $100\%$ aman tanpa DOM |
| 53 | `markdown-editor` **Markdown Live Editor & HTML Preview** | Tier 3 (`JS` Shared) | `marked` `18.4.0` + `dompurify >= 3.5.0` | Split Editor + Live Preview / Raw HTML | GFM (tabel, *task list*, blok kode), tab Pratinjau vs HTML Mentah, ekspor `.html` |
| 54 | `curl-converter` **cURL to Fetch / Go `net/http` Converter** | Tier 1 (`TinyGo` `dev-lite`) | Custom POSIX Shell Lexer + Codegen di `dev-lite` | Dual-Pane Live Pipe | Output `fetch()` (JS/TS), Go `net/http`, dan ringkasan struktur request |
| 55 | `openapi-validator` **OpenAPI / Swagger YAML Validator** | Tier 2 (`Go 1.27` `dev-schema`) | `pb33f/libopenapi` `v0.45.0` + `libopenapi-validator` `v0.16.2+` | Editor + Diagnostics & Endpoint Tree | Validasi OpenAPI 3.0/3.1/3.2 & Swagger 2.0, daftar endpoint/method & error lokasi |

---

## 5. Arsitektur Runtime, Performa & Kontrak Worker

### A. Tiga Dedicated Web Worker (Tanpa Main-Thread Freeze)

1.  **`src/workers/dev-lite-worker.ts`:** Memuat `wasm_exec_tinygo.js` + `dev-lite.<hash>.wasm`.
2.  **`src/workers/dev-schema-worker.ts`:** Memuat `wasm_exec_go.js` + `dev-schema.<hash>.wasm` (hanya diinisialisasi jika user membuka alat Tier 2).
3.  **`src/workers/regex-worker.ts`:** Worker khusus tanpa Wasm untuk menjalankan JS `RegExp` secara terisolasi agar bisa langsung dihentikan via `worker.terminate()` saat terjadi *catastrophic backtracking*.

### B. Kontrak Komunikasi Terstandar (`src/lib/dev-pipeline/types.ts`)

```ts
export type DevLiteAction =
  | 'json-format'
  | 'json-minify'
  | 'json-validate'
  | 'jsonpath-query'
  | 'json-to-csv'
  | 'csv-to-json'
  | 'json-to-xml'
  | 'xml-to-json'
  | 'json-to-go'
  | 'json-to-ts-zod'
  | 'regex-re2'
  | 'text-diff'
  | 'cron-parse'
  | 'html-entities'
  | 'curl-convert';

export type DevSchemaAction =
  | 'json-to-yaml'
  | 'yaml-to-json'
  | 'json-to-toml'
  | 'toml-to-json'
  | 'json-schema-validate'
  | 'code-minify'
  | 'openapi-validate';

export interface DevJobRequest {
  jobId: string;
  action: DevLiteAction | DevSchemaAction;
  input: string;
  secondaryInput?: string; // Untuk Diff (teks B), JSON Schema (schema), JSONPath (query)
  options: Record<string, unknown>;
}

export interface DevDiagnostic {
  severity: 'error' | 'warning' | 'info';
  line?: number;
  column?: number;
  path?: string; // JSON Pointer atau JSONPath
  message: string;
}

export type DevJobResponse =
  | {
      jobId: string;
      ok: true;
      output: string;
      elapsedMs: number;
      meta?: Record<string, unknown>;
      diagnostics?: DevDiagnostic[];
    }
  | {
      jobId: string;
      ok: false;
      code:
        | 'SYNTAX_ERROR'
        | 'VALIDATION_FAILED'
        | 'INPUT_TOO_LARGE'
        | 'TIMEOUT_REDOS'
        | 'UNSUPPORTED_REMOTE_REF'
        | 'INTERNAL_ERROR';
      message: string;
      diagnostics?: DevDiagnostic[];
    };
```

### C. Guardrail Input & UX Real-Time (Anti-Lag saat Mengetik)

*   **Adaptive Debounce:**
    *   Input $< 100\text{ KB}$: debounce $80\text{ ms}$ (terasa instan saat mengetik).
    *   Input $100\text{ KB} \text{--} 2\text{ MB}$: debounce $250\text{ ms}$.
    *   Input $> 2\text{ MB}$: matikan *auto-run on keystroke*, tampilkan tombol eksplisit **"Jalankan Proses"** agar pengetikan tetap mulus 60fps.
*   **Batas Ukuran Aman:** Peringatan UI pada $> 10\text{ MB}$ teks; batas keras $25\text{ MB}$ per input teks (melindungi memori heap Wasm dan DOM textarea browser).
*   **Penanganan Pekerjaan Usang (*Stale Job Discard*):** Setiap kali input berubah, naikkan `requestSeq`. Jika respons Worker datang untuk `jobId` lama, langsung abaikan agar output tidak berkedip mundur.
*   **Zero-Copy untuk Input Besar:** Untuk payload teks $> 512\text{ KB}$, encode dengan `TextEncoder.encode(input)` lalu kirim `Uint8Array.buffer` sebagai **Transferable Object** ke Worker.

---

## 6. Struktur Direktori Kategori 3

```text
project-root/
├── wasm/
│   ├── go.mod                              # go 1.27.3 + deps terverifikasi
│   ├── pkg/
│   │   ├── devlite/                        # Logika murni (100% unit-testable tanpa syscall/js)
│   │   │   ├── json_ops.go                 # jsontext Indent/Compact/Validate
│   │   │   ├── jsonpath_ops.go             # theory/jsonpath v0.13.1
│   │   │   ├── csv_ops.go                  # Flatten & unflatten CSV <-> JSON
│   │   │   ├── xml_ops.go                  # Streaming XML <-> JSON
│   │   │   ├── codegen_go.go               # JSON -> Go struct AST generator
│   │   │   ├── codegen_ts_zod.go           # JSON -> TS Interface / Zod schema
│   │   │   ├── re2_ops.go                  # regexp RE2 matcher & replacer
│   │   │   ├── diff_ops.go                 # sergi/go-diff split & unified
│   │   │   ├── cron_ops.go                 # adhocore/gronx v1.20.14
│   │   │   ├── html_entities.go            # stdlib html escape/unescape + numeric
│   │   │   ├── curl_parser.go              # POSIX shell lexer + Fetch/Go net/http codegen
│   │   │   └── devlite_test.go             # WAJIB: Unit test lengkap
│   │   └── devschema/                      # Logika parser berat (Go 1.27 standar)
│   │       ├── yaml_ops.go                 # go.yaml.in/yaml/v4 v4.0.0
│   │       ├── toml_ops.go                 # pelletier/go-toml/v2 v2.4.3
│   │       ├── schema_ops.go               # santhosh-tekuri/jsonschema/v6 v6.0.3
│   │       ├── minify_ops.go               # tdewolff/minify/v2 v2.25.0
│   │       ├── openapi_ops.go              # pb33f/libopenapi v0.45.0 + validator v0.16.2+
│   │       └── devschema_test.go           # WAJIB: Unit test lengkap
│   └── tools/
│       ├── dev-lite/
│       │   └── main.go                     # Entrypoint TinyGo v0.45.0
│       └── dev-schema/
│           └── main.go                     # Entrypoint Go 1.27.3
├── src/
│   ├── workers/
│   │   ├── dev-lite-worker.ts              # Loader wasm_exec_tinygo.js + dev-lite.wasm
│   │   ├── dev-schema-worker.ts            # Loader wasm_exec_go.js + dev-schema.wasm
│   │   ├── regex-worker.ts                 # Isolated JS RegExp worker (ReDoS watchdog)
│   │   └── prettier-worker.ts              # Lazy prettier/standalone + sql-formatter
│   ├── lib/
│   │   └── dev-pipeline/
│   │       ├── types.ts                    # DevJobRequest / DevJobResponse / DevDiagnostic
│   │       ├── client.ts                   # Lazy worker pool + stale-job discard + debounce
│   │       ├── jwt-client.ts               # Wrapper jose 6.2.19 (local-only, block alg:none)
│   │       ├── url-client.ts               # Wrapper native URL & URLSearchParams
│   │       └── markdown-client.ts          # Wrapper marked 18.4.0 + dompurify >= 3.5.0
│   └── components/
│       └── dev/
│           ├── CodePane.tsx                # Editor teks monospasi + line numbers + paste/copy
│           ├── DiagnosticsPanel.tsx        # Daftar error/warning dengan klik ke baris
│           └── DiffViewer.tsx              # Renderer side-by-side & unified patch
└── scripts/
    └── build-wasm.mjs                      # Kompilasi dev-lite (TinyGo) & dev-schema (Go) + size gate
```

---

## 7. Strategi Pengujian & Quality Gates (Wajib Lolos Sebelum Selesai)

AI coding agent **tidak boleh menyelesaikan tugas** sebelum seluruh gate di bawah ini berstatus hijau:

1.  **Go Native Unit Tests (`go test -race ./wasm/pkg/devlite/... ./wasm/pkg/devschema/...`):**
    *   **JSON v2 (#36):** Input `{"a":1,"a":2}` gagal pada mode ketat (*duplicate key*) dan lolos hanya jika opsi longgar aktif.
    *   **JSONPath (#37):** Kueri RFC 9535 `$.store.book[?@.price < 10].title` mengembalikan nilai dan *normalized path* yang tepat.
    *   **YAML (#38):** Uji konversi *multi-document YAML*, kunci numerik (`123: value` $\rightarrow$ `"123"`), dan penolakan `.nan`/`.inf` saat ke JSON.
    *   **Codegen (#42 & #43):** Array objek heterogen `[{"id":1,"name":"A"},{"id":2,"name":null}]` menghasilkan field nullable yang valid (kode Go hasil #42 wajib lolos `go/parser.ParseFile`).
    *   **OpenAPI (#55):** Validasi dokumen OpenAPI 3.0, 3.1, 3.2 valid $\rightarrow$ 0 error; dokumen dengan `$ref` eksternal `https://...` tidak melakukan koneksi jaringan dan mengembalikan `UNSUPPORTED_REMOTE_REF` / *warning* ramah.
    *   **cURL (#54):** Uji perintah cURL multi-baris dengan `-H`, `-d '{"a":"b"}'`, `-u user:pass`, dan karakter kutip bersarang.
2.  **TinyGo & Go Build Size Gates (`npm run build:wasm`):**
    *   `tinygo build -target wasm -no-debug` untuk `dev-lite.<hash>.wasm` sukses tanpa error dan ukuran terkompresi Brotli $\le 600\text{ KB}$ (target ideal $\le 450\text{ KB}$).
    *   `GOOS=js GOARCH=wasm go build -ldflags="-s -w" -trimpath` untuk `dev-schema.<hash>.wasm` sukses dan ukuran mentah $< 18\text{ MiB}$ (batas aman Cloudflare $25\text{ MiB}$).
3.  **Security & Resilience Smoke Tests di Browser:**
    *   **Uji ReDoS (#47):** Masukkan pola `^(a+)+$` dan teks `"aaaaaaaaaaaaaaaaaaaaaaaaaaaa!"` $\rightarrow$ UI tidak macet, berhenti otomatis pada $1500\text{ ms}$, dan menampilkan pesan `TIMEOUT_REDOS`.
    *   **Uji XSS (#52 & #53):** Masukkan `&lt;img src=x onerror=alert(1)&gt;` di #52 dan `<img src=x onerror=alert(1)>` di #53 $\rightarrow$ nol eksekusi skrip.
    *   **Uji JWT (#50):** Token dengan `"alg":"none"` wajib ditolak pada verifikasi tanda tangan; tab Network menunjukkan **0 request keluar**.

---

## 8. Rencana Eksekusi Bertahap (4 Sprint untuk AI Agent)

1.  **Sprint DEV-1 — Pondasi `dev-lite.wasm` (TinyGo `v0.45.0`) & Core JSON/Codegen:**
    Bangun `dev-lite-worker.ts`, `CodePane`, `DiagnosticsPanel`, dan implementasikan **#36 JSON Formatter/Validator**, **#37 JSONPath RFC 9535**, **#42 JSON $\rightarrow$ Go Struct**, **#43 JSON $\rightarrow$ TS/Zod**, **#52 HTML Entities**.
2.  **Sprint DEV-2 — Utilitas Developer Harian (`dev-lite` + Native JS):**
    Implementasikan **#39 JSON $\leftrightarrow$ CSV**, **#40 JSON $\leftrightarrow$ XML**, **#48 Diff Checker**, **#49 Cron Parser**, **#51 URL & Query Builder**, **#54 cURL Converter**.
3.  **Sprint DEV-3 — Dedicated JS Security, Editor & Formatting Tools:**
    Implementasikan **#45 SQL Formatter (`sql-formatter`)**, **#46 Beautifier (`prettier/standalone`)**, **#47 Dual-Engine Regex Tester (JS Timeout Worker + Go RE2)**, **#50 JWT Inspector/Verifier (`jose`)**, **#53 Markdown Live Editor (`marked` + `dompurify >= 3.5.0`)**.
4.  **Sprint DEV-4 — Modul `dev-schema.wasm` (Go `1.27.3` Standar):**
    Bangun `dev-schema-worker.ts` dan implementasikan **#38 JSON $\leftrightarrow$ YAML (`go.yaml.in/yaml/v4`)**, **#41 JSON $\leftrightarrow$ TOML (`go-toml/v2`)**, **#44 JSON Schema Validator (`jsonschema/v6`)**, **#46 Code Minifier (`tdewolff/minify/v2`)**, serta **#55 OpenAPI Validator (`pb33f/libopenapi` + `libopenapi-validator`)**.