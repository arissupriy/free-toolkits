# Todo — Kategori 3: Developer, Kode & Format Data

Arsitektur 3-tier (konsep §2, delta docs/plans/03-developer-code-data.md):
dev-lite TinyGo 0.45.0 (11 tool, Brotli ≤450 KB target / ≤600 KB keras) —
dev-schema Go 1.27.4 (5 tool, mentah < 18 MiB) — Tier-3 JS lazy ESM
(6 tool). #46 hybrid (minify dev-schema + beautify prettier).
Aturan eskalasi: handler gagal di TinyGo → pindah ke dev-schema,
JANGAN fork TinyGo. Versi terverifikasi 2026-12-06 di delta 03 —
verifikasi ulang di awal tiap sprint sebelum pin.

## Sprint DEV-1 — Fondasi dev-lite & Core JSON/Codegen
- [x] Verifikasi ulang versi DEV-1: theory/jsonpath v0.13.1 (go list -m -versions) + baca tanda tangan API dari source modul terunduh
- [x] wasm/go.mod + theory/jsonpath v0.13.1
- [x] wasm/pkg/devlite/: json_ops.go, jsonpath_ops.go, codegen_go.go, codegen_ts_zod.go, html_entities.go + devlite_test.go
- [x] wasm/tools/dev-lite/: main.go TinyGo + tool.json (tinygo, domain, gerbang Brotli)
- [x] scripts/build-wasm.mjs: asersi ukuran Brotli dev-lite (target ≤450 KB, keras ≤600 KB)
- [x] src/workers/dev-lite-worker.ts (wasm_exec_tinygo.js) + src/lib/dev-pipeline/ (types, client: lazy pool + stale-job discard + debounce)
- [x] src/components/dev/: CodePane + DiagnosticsPanel (.astro + TS, tanpa React)
- [x] Registry + shell: kategori "Developer, Kode & Format Data" (slug developer-kode-format-data), gradien + CATEGORY_INTROS, glyph + TOOL_GRADIENTS (audit 5 pasang berbeda), indeks search
- [x] docs/plans/MASTER-171-TOOLS.md: kolom engine #36–#55 disesuaikan pemetaan 3-tier konsep
- [x] #36 JSON Formatter/Validator/Minifier (MIGRASI dari wasm/tools/json-format/ Go 4,12 MiB → dev-lite; toggle duplicate keys default ketat; DiagnosticsPanel baris/kolom; hapus modul lama hanya setelah regresi hijau)
- [x] #37 JSONPath Tester (RFC 9535, SelectLocated → nilai + normalized path)
- [x] #42 JSON → Go Struct (Type Inference AST, array-union, *string/omitempty, sanitasi identifier)
- [x] #43 JSON → TypeScript/Zod (AST sama; interface/type/z.object; nullable)
- [x] #52 HTML Entities (Go html.EscapeString/UnescapeString; tanpa innerHTML/DOMParser)
- [x] Tes: go test + tinygo test devlite (kasus §7 DEV-1: duplicate key ketat/longgar, JSONPath, codegen ParseFile, entities)
- [x] Build hijau + dev-lite Brotli ≤450 KB + smoke browser 5 alat (0 request eksternal, 0 CSP)

## Sprint DEV-2 — Utilitas Developer Harian
- [x] Pin: adhocore/gronx v1.20.14, sergi/go-diff v1.4.5 (bila belum DEV-1); verifikasi API dari source
- [x] wasm/pkg/devlite/: csv_ops.go, xml_ops.go, diff_ops.go, cron_ops.go, curl_parser.go
- [x] src/lib/dev-pipeline/url-client.ts (native URL/URLSearchParams) + DiffViewer (.astro + TS)
- [x] #39 JSON↔CSV (flatten, delimiter ,/;/TAB, RFC 4180)
- [x] #40 JSON↔XML (@attr, #text, pretty-print)
- [x] #48 Diff Checker (side-by-side + unified, abaikan whitespace, statistik +/-)
- [x] #49 Cron Parser (5/6/7 segmen L/W/#, Next Runs, penjelasan ID/EN, zona Intl — tanpa time/tzdata)
- [x] #51 URL Encoder/Decoder & Query Builder (editor key-value)
- [x] #54 cURL Converter (POSIX Shell Lexer, Fetch + Go net/http, strconv.Quote/JSON.stringify)
- [x] Tes: go test + tinygo test handler sprint ini; build hijau; dev-lite Brotli ≤600 KB keras (ukur ulang); smoke per alat
  - Target Brotli dev-lite 450 → 500 KB (keputusan pemilik 2026-12-06); terukur 473,2 KB setelah DEV-2, hard gate 600 KB tetap. Go 54/54, url-client 6/6, regresi 42/42 + 17/17 + 14/14, build 60 halaman, smoke DEV-2 ALL OK (0 console errors, 0 external, 0 failed).

## Sprint DEV-3 — JS Tier-3: Security, Editor & Formatting
- [x] Pin npm (verifikasi ulang npm view): sql-formatter 15.10.0, prettier 3.10.2, jose 6.2.19
- [x] src/workers/prettier-worker.ts (lazy prettier/standalone + plugin per bahasa) + regex-worker.ts (watchdog 1500 ms + terminate)
- [x] src/lib/dev-pipeline/jwt-client.ts (jose, local-only) + markdown-client.ts (marked 18.4.0 + dompurify 3.5.1 — sudah terpasang)
- [x] #45 SQL Formatter (15+ dialek, keywordCase)
- [x] #46 Beautifier (prettier; JS/TS wajib plugin babel + estree)
- [x] #47 Regex Tester dual-engine (JS worker timeout + Go RE2 dev-lite; Replace, flags, cheatsheet)
- [x] #50 JWT Decoder/Inspector/Verifier (tolak alg:none, larang createRemoteJWKSet)
- [x] #53 Markdown Live Editor (GFM, Pratinjau vs HTML Mentah, ekspor .html, rel=noopener noreferrer)
- [x] Smoke §7: ReDoS → TIMEOUT_REDOS ≤1,5 dtk; XSS #53 → 0 eksekusi; JWT alg:none ditolak; Network 0 request keluar; build hijau

## Sprint DEV-4 — Modul dev-schema (Go 1.27.4)
- [x] Pin Go (verifikasi ulang go list -m -versions): go.yaml.in/yaml/v4 v4.0.0, pelletier/go-toml/v2 v2.4.3, santhosh-tekuri/jsonschema/v6 v6.0.3, tdewolff/minify/v2 v2.25.0, pb33f/libopenapi v0.45.0, pb33f/libopenapi-validator v0.16.2 (fork pb33f/jsonschema TIDAK di-pin langsung)
- [x] wasm/pkg/devschema/: yaml_ops.go, toml_ops.go, schema_ops.go, minify_ops.go, openapi_ops.go + devschema_test.go
- [x] wasm/tools/dev-schema/: main.go Go standar + tool.json (go, domain, gateMiB 18, wasmOpt Os)
- [x] src/workers/dev-schema-worker.ts (wasm_exec_go.js, lazy hanya saat tool Tier-2 dibuka)
- [x] #38 JSON↔YAML (multi-doc → JSON array, kunci numerik → string, tolak .nan/.inf)
- [x] #41 JSON↔TOML (TOML v1.1.0, DecodeError baris/kolom)
- [x] #44 JSON Schema Validator (Draft 2020-12/2019-09/7/6/4, format, depth limit)
- [x] #46 Code Minifier (tdewolff/minify/v2; HTML/CSS/JS; indikator hemat byte)
- [x] #55 OpenAPI Validator (3.0/3.1/3.2 + Swagger 2.0, endpoint tree, $ref remote → warning, pre-konversi YAML→JSON)
- [x] Tes: go test -race ./wasm/pkg/devschema/... (kasus §7 DEV-4); build hijau; dev-schema mentah < 18 MiB; smoke per alat + audit Network final 0 eksternal
