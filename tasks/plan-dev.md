# Plan — Kategori 3: Developer, Kode & Format Data (#36–#55)

Spek: docs/concepts/kategori-3/spec.md · Delta: docs/plans/03-developer-code-data.md

Arsitektur 3-tier (konsep §2): dev-lite (TinyGo 0.45.0, ≤450 KB Brotli
target / ≤600 KB keras) — 11 tool; dev-schema (Go 1.27.4, mentah < 18 MiB)
— 5 tool; Tier-3 JS lazy ESM — 6 tool. #46 hybrid (minify dev-schema +
beautify prettier). Kontrak: `src/lib/dev-pipeline/types.ts`
(`DevJobRequest`/`DevJobResponse`/`DevDiagnostic`).

## Sprint DEV-1 — Fondasi dev-lite & Core JSON/Codegen
Tujuan: `dev-lite.wasm` hidup end-to-end (TinyGo → worker → UI) dengan 5
tool, dan #36 lama bermigrasi tanpa regresi.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool DEV-1):
- Verifikasi ulang versi DEV-1 di registry nyata (`go list -m -versions`
  theory/jsonpath) + baca tanda tangan API `theory/jsonpath`
  (`Parse`/`Select`/`SelectLocated`) dari source modul yang terunduh;
  catat selisih dari konsep di delta 03 bila ada.
- `wasm/go.mod`: tambah `theory/jsonpath v0.13.1`.
- `wasm/pkg/devlite/`: logika murni tanpa syscall/js — `json_ops.go`
  (`jsontext` Indent/Compact/IsValid), `jsonpath_ops.go`,
  `codegen_go.go`, `codegen_ts_zod.go`, `html_entities.go` +
  `devlite_test.go` (kasus konsep §7 untuk sprint ini).
- `wasm/tools/dev-lite/`: `main.go` entrypoint TinyGo + `tool.json`
  (`compiler: "tinygo"`, `"domain": true`, gerbang Brotli — lihat delta 5).
- `scripts/build-wasm.mjs`: tambah asersi ukuran Brotli dev-lite
  (target ≤450 KB, keras ≤600 KB; gagal build bila lewat).
- `src/workers/dev-lite-worker.ts` (glue `wasm_exec_tinygo.js`, JANGAN
  campur dengan `wasm_exec_go.js`) + `src/lib/dev-pipeline/` (types,
  client: lazy pool + stale-job discard + debounce adaptif) +
  `src/components/dev/` (`CodePane`, `DiagnosticsPanel` — .astro + TS,
  tanpa React).
- Registry + shell: kategori baru "Developer, Kode & Format Data"
  (slug otomatis `developer-kode-format-data`), gradien kategori di
  `src/lib/categories.ts` + `CATEGORY_INTROS` (2 paragraf), glyph flat +
  `TOOL_GRADIENTS` per tool baru (audit: 5 pasang DEV-1 semuanya berbeda),
  indeks search diperbarui.
- `docs/plans/MASTER-171-TOOLS.md`: perbarui kolom engine #36–#55 agar
  cocok dengan pemetaan 3-tier konsep (delta 10).

Alat:
- #36 JSON Formatter/Validator/Minifier (MIGRASI dari
  `wasm/tools/json-format/`, Go standar 4,12 MiB): handler pindah ke
  `devlite/json_ops.go` (`jsontext.Value`); registry jadi kategori baru,
  `compiler: "tinygo"`, `wasm: "dev-lite"`; UI diperluas — toggle
  "Izinkan duplicate keys (Mode Longgar)" (default ketat),
  DiagnosticsPanel baris/kolom error; modul lama + `dist/wasm/
  json-format.wasm` dihapus HANYA setelah tes regresi hijau.
- #37 JSONPath Tester (RFC 9535, `SelectLocated` → nilai + normalized
  path `$['a'][0]`).
- #42 JSON → Go Struct (Type Inference AST: array-union, `*string` +
  `omitempty`, sanitasi identifier `ID`/`URL`/`HTTP`/`JSON`/`UUID`).
- #43 JSON → TypeScript/Zod (AST yang sama; output `interface`/`type`/
  `z.object`, deteksi `nullable`).
- #52 HTML Entities (Go `html.EscapeString`/`UnescapeString` saja;
  larangan decode via `innerHTML`/`DOMParser`).

Kriteria terima DEV-1:
- `go test ./wasm/pkg/devlite/...` hijau, termasuk: `{"a":1,"a":2}`
  gagal di mode ketat & lolos hanya di mode longgar; JSONPath
  `$.store.book[?@.price < 10].title` mengembalikan nilai + normalized
  path yang tepat; codegen `[{"id":1,"name":"A"},{"id":2,"name":null}]`
  menghasilkan field nullable dan output #42 lolos
  `go/parser.ParseFile`; entitas `&#x1F600;` + 2.125 named entities
  ter-decode tanpa DOM.
- `tinygo test` devlite hijau (bukti `jsontext` + `reflect.SliceOf`
  jalan di TinyGo 0.45.0); bila handler gagal di TinyGo, eskalasi ke
  dev-schema per delta 6 (dicatat, bukan di-fork).
- `npm run build` hijau; dev-lite Brotli ≤450 KB (keras 600 KB);
  beranda & halaman kategori 0 wasm.
- Smoke browser per alat (5/5): format/minify/validasi + contoh,
  JSONPath, codegen Go/TS, entities; 0 request eksternal, 0 CSP violation.
- Regresi migrasi #36: output untuk sampel lama + JSON invalid sama
  dengan perilaku lama (kecuali yang sengaja berubah: duplicate-key
  ketat + posisi error); kategori "Text & Data" hilang dari rute
  (diterima, delta 4c).

## Sprint DEV-2 — Utilitas Developer Harian (dev-lite + JS native)
Fondasi: `cron_ops.go` + `csv_ops.go` + `xml_ops.go` + `diff_ops.go` +
`curl_parser.go` di `wasm/pkg/devlite/` (+ pin `adhocore/gronx v1.20.14`,
`sergi/go-diff v1.4.5` bila belum di DEV-1); `url-client.ts` (native
`URL`/`URLSearchParams`); `DiffViewer` (.astro + TS).
Alat: #39 JSON↔CSV (flatten `user.name`, delimiter `,`/`;`/TAB,
RFC 4180), #40 JSON↔XML (atribut `@attr`, teks `#text`, pretty-print),
#48 Diff Checker (side-by-side + unified, abaikan whitespace,
statistik +/-), #49 Cron Parser (5/6/7 segmen, `L`/`W`/`#`, Next Runs,
penjelasan ID/EN, zona via `Intl.DateTimeFormat` — larangan
`time/tzdata`), #51 URL Encoder/Decoder & Query Builder (editor
key-value per baris), #54 cURL Converter (POSIX Shell Lexer +
codegen Fetch/Go `net/http`, `strconv.Quote`/`JSON.stringify`).
Gerbang: `go test` + `tinygo test` handler sprint ini; build hijau;
dev-lite Brotli tetap ≤600 KB keras (ukur ulang — bila lewat, eskalasi
atau pecah, jangan longgarkan diam-diam); smoke per alat.
Keputusan pemilik 2026-12-06: target Brotli dev-lite 450 → 500 KB
(hard gate 600 KB tetap); terukur 473,2 KB setelah DEV-2 — memberi
ruang untuk handler RE2 (#47) di Sprint DEV-3.

## Sprint DEV-3 — JS Tier-3: Security, Editor & Formatting
Fondasi: `src/workers/prettier-worker.ts` (lazy `prettier/standalone` +
plugin per bahasa) + `src/workers/regex-worker.ts` (watchdog 1500 ms +
`terminate()`); `src/lib/dev-pipeline/jwt-client.ts` (`jose` 6.2.19,
local-only), `markdown-client.ts` (marked 18.4.0 + dompurify 3.5.1 —
sudah terpasang); pin npm `sql-formatter 15.10.0`, `prettier 3.10.2`,
`jose 6.2.19` (verifikasi ulang `npm view` sebelum install).
Alat: #45 SQL Formatter (15+ dialek, `keywordCase`), #46 Beautifier
(prettier; JS/TS WAJIB plugin `babel` + `estree`), #47 Regex Tester
dual-engine (JS worker timeout + Go RE2 di dev-lite; mode Replace,
flags, cheatsheet), #50 JWT Decoder/Inspector/Verifier (tolak
`alg:"none"`, larang `createRemoteJWKSet`), #53 Markdown Live Editor
(GFM, tab Pratinjau vs HTML Mentah, ekspor `.html`,
`rel="noopener noreferrer"`).
Gerbang: Node tests client JS (bila ada); build hijau; smoke §7:
ReDoS `^(a+)+$` → `TIMEOUT_REDOS` ≤1,5 dtk tanpa macet; XSS `onerror`
di #53 → 0 eksekusi; JWT `alg:none` ditolak; Network 0 request keluar.

## Sprint DEV-4 — Modul dev-schema (Go 1.27.4)
Fondasi: `wasm/pkg/devschema/` (`yaml_ops.go`, `toml_ops.go`,
`schema_ops.go`, `minify_ops.go`, `openapi_ops.go` +
`devschema_test.go`); `wasm/tools/dev-schema/` (`main.go` Go standar
+ `tool.json`: `compiler: "go"`, `"domain": true`, `gateMiB: 18`,
`wasmOpt: "Os"`); `src/workers/dev-schema-worker.ts` (glue
`wasm_exec_go.js`, lazy — hanya saat tool Tier-2 dibuka); pin Go
`go.yaml.in/yaml/v4 v4.0.0`, `pelletier/go-toml/v2 v2.4.3`,
`santhosh-tekuri/jsonschema/v6 v6.0.3`, `tdewolff/minify/v2 v2.25.0`,
`pb33f/libopenapi v0.45.0`, `pb33f/libopenapi-validator v0.16.2`
(verifikasi ulang sebelum pin; fork `pb33f/jsonschema` TIDAK di-pin
langsung — transitif saja, delta 7).
Alat: #38 JSON↔YAML (multi-doc → JSON array, kunci numerik →
string, tolak `.nan`/`.inf`), #41 JSON↔TOML (TOML v1.1.0,
`DecodeError` baris/kolom), #44 JSON Schema Validator (Draft
2020-12/2019-09/7/6/4, format `email`/`uuid`/`uri`/`date-time`,
depth limit), #46 Code Minifier (`tdewolff/minify/v2`: HTML/CSS/JS,
indikator hemat byte), #55 OpenAPI Validator (3.0/3.1/3.2 + Swagger
2.0, endpoint tree, `$ref` remote → warning, pre-konversi YAML→JSON
untuk `allOf`/`oneOf`/`anyOf` dalam).
Gerbang: `go test -race ./wasm/pkg/devschema/...` hijau (kasus §7:
YAML multi-doc + kunci numerik + `.nan`/`.inf`; OpenAPI valid 3.0/
3.1/3.2 → 0 error; `$ref` eksternal → `UNSUPPORTED_REMOTE_REF`, 0
koneksi); build hijau; dev-schema mentah < 18 MiB (bila lewat,
ukur + laporkan ke Aris — jangan naikkan gerbang sendiri);
smoke per alat + audit Network final 0 eksternal.

## Lintas sprint
- Registry + halaman untuk tiap tool (ToolLayout), kategori "Developer,
  Kode & Format Data" (slug `developer-kode-format-data`).
- Glyph flat + TOOL_GRADIENTS per tool baru (19 pasang, semuanya
  berbeda — audit programatik seperti Kategori 1); indeks search.wasm
  diperbarui.
- Integrasi JobDock untuk job dev sebisa pola yang ada.
- Deploy hanya sebagai milestone atas persetujuan Aris.
