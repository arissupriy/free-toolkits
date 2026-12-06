# Rencana Kategori 3 — Developer, Kode & Format Data (Tool #36–#55)

Sumber konsep: `docs/concepts/kategori-3/spec.md` (spesifikasi produksi
LokalKit Kategori 3 dari Aris, 2026-12-06). Dokumen itu adalah Single Source
of Truth untuk versi pustaka, 8 jebakan anti-halusinasi, arsitektur 3-tier,
kontrak worker, dan urutan 4 sprint. File ini hanya mencatat DELTA adaptasi
ke sistem free-toolkits — dan hasil verifikasi versi terhadap registry nyata.

## Versi terverifikasi di registry nyata (2026-12-06)

Semua dicek langsung, bukan dipercaya dari dokumen. Perintah:
`go list -m -versions <module>` (proxy.golang.org) dan `npm view <pkg>[@<ver>]
version`. Toolchain terpasang: **Go 1.27.4** (`go version go1.27.4
linux/amd64`), **TinyGo 0.45.0** (`tinygo version 0.45.0`, LLVM 22.1.4).

| Pustaka | Versi konsep | Hasil cek | Keputusan |
| :--- | :--- | :--- | :--- |
| Go (dev-schema) | 1.27.3 | Terpasang **1.27.4** | **Delta 3**: pakai 1.27.4 (patch lebih baru, basis 1.27 terpenuhi) |
| TinyGo (dev-lite) | v0.45.0 | Terpasang 0.45.0, persis | Pakai 0.45.0 |
| theory/jsonpath | v0.13.1 | Ada, dan **terbaru** di proxy | Pin v0.13.1 |
| go.yaml.in/yaml/v4 | v4.0.0 | Ada, dan **terbaru** di proxy | Pin v4.0.0 |
| pelletier/go-toml/v2 | v2.4.3 | Ada, dan **terbaru** di proxy | Pin v2.4.3 |
| santhosh-tekuri/jsonschema/v6 | v6.0.3 | Ada, dan **terbaru** di proxy | Pin v6.0.3 |
| pb33f/libopenapi | v0.45.0 | Ada; v0.45.1/v0.45.2 juga ada | Pin v0.45.0 sesuai konsep |
| pb33f/libopenapi-validator | v0.16.2+ | v0.16.2 ada (sampai v0.16.5) | Pin v0.16.2 sesuai konsep |
| tdewolff/minify/v2 | v2.25.0 | Ada, dan **terbaru** di proxy | Pin v2.25.0 |
| sergi/go-diff | Latest (tanpa pin) | Tag terbaru **v1.4.5** | Pin v1.4.5; verifikasi API dari source saat Sprint DEV-1 |
| adhocore/gronx | v1.20.14 | Ada; v1.20.15 juga ada | Pin v1.20.14 sesuai konsep |
| sql-formatter (npm) | 15.10.0 | 15.10.0 = latest npm | Pin 15.10.0 |
| prettier (npm) | 3.10.2 | 3.10.2 = latest npm | Pin 3.10.2; impor `prettier/standalone`, BUKAN paket `prettier-standalone` |
| jose (npm) | 6.2.19 | 6.2.19 ada; latest 6.3.0 | Pin 6.2.19 sesuai konsep |
| marked + dompurify | 18.4.0 + >= 3.5.0 | **Sudah terpasang: marked 18.4.0, dompurify 3.5.1** | Pakai yang terpasang; #53 reuse dari #35 |

**Dua CVE yang dikutip konsep, hasil spot-check (pencarian web 2026-12-06):
KEDUANYA NYATA, dan klaim konsep benar.**
- **CVE-2026-140391** (DOMPurify, `SAFE_FOR_TEMPLATES` bypass, CVSS 3.1 6.1):
  memengaruhi dompurify **< 3.4.18**, diperbaiki di **3.4.18**
  (GHSA-qm7q-q8h9-jg8q, NVD).
- **CVE-2026-144292** (DOMPurify, `SAFE_FOR_TEMPLATES` bypass varian yang
  sama, CVSS 4.0 7.6): memengaruhi dompurify **< 3.5.0**, diperbaiki di
  **3.5.0** (GHSA-hrxw-jjj6-2g2j, NVD).
  Jadi `dompurify >= 3.5.0` memang menutup keduanya; dompurify **3.5.1**
  yang terpasang sudah aman. Catatan: eksploitasi keduanya mensyaratkan
  `SAFE_FOR_TEMPLATES: true` + template engine (Vue 3 / AngularJS) yang
  mengompilasi ulang DOM hasil sanitasi — pola yang TIDAK dipakai #53/#35,
  jadi ini pertahanan berlapis, bukan paparan aktif.

**TIDAK TERVERIFIKASI (jangan dikutip sebagai fakta):**
- Fork `github.com/pb33f/jsonschema` (dipakai `libopenapi-validator`
  v0.16+ sebagai pengganti santhosh-tekuri): `go list -m -versions`
  tidak mengembalikan versi bertag sama sekali. Fork ini hanya boleh
  masuk secara transitif lewat `go.mod` validator; Sprint DEV-4 wajib
  mencatat pseudo-version yang ter-resolve, dan TIDAK BOLEH mem-pin-nya
  langsung. Jangan campur tipenya dengan santhosh-tekuri (Jebakan 3).
- Nomor CVE kin-openapi yang dikutip konsep (CVE-2026-100352,
  CVE-2026-142245): tidak di-spot-check. Larangan memakai kin-openapi
  tetap berlaku (model lossy + keputusan konsep), tetapi nomor CVE itu
  tidak boleh diulang sebagai fakta sebelum dicek.

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Dokumen konsep memakai nama "LokalKit" —
   diabaikan, sesuai keputusan final Aris 2026-12-05 (nama LokalKit sudah
   dipakai pihak lain). UI Bahasa Indonesia. File konsep disalin verbatim
   ke `docs/concepts/kategori-3/spec.md` tanpa suntingan.
2. **Tanpa React.** `CodePane.tsx` / `DiagnosticsPanel.tsx` /
   `DiffViewer.tsx` pada konsep (§6) diimplementasikan sebagai komponen
   `.astro` + TypeScript vanilla, mengikuti pola komponen yang sudah ada
   (ToolLayout, ResultBox, PdfPageGrid). Ini delta yang sama dengan
   Kategori 2 (delta 2).
3. **Go 1.27.4, bukan 1.27.3.** Toolchain terpasang adalah Go 1.27.4;
   spesifikasi memakai 1.27.3. Selisihnya hanya patch — basis 1.27
   (tempat `encoding/json/v2` stabil) terpenuhi. `wasm/go.mod` tetap
   memakai direktif `go 1.27`; dev-schema dibangun dengan Go 1.27.4 yang
   terpasang. Bila Sprint DEV-4 menemukan perilaku berbeda dari 1.27.3,
   catat di delta, jangan downgrade toolchain.
4. **Migrasi #36 JSON Formatter ke dev-lite (Sprint DEV-1, wajib).**
   Keadaan hari ini (terverifikasi 2026-12-06):
   - Registry `src/content/tools/json-format.json`: kategori
     `"Text & Data"`, `compiler: "go"`, `wasm: "json-format"`,
     `component: "json-format"`.
   - Implementasi `wasm/tools/json-format/main.go` (Go 1.27 standar,
     `encoding/json/v2` + `jsontext`, via `wasm/pkg/bridge`):
     decode ke `any` lalu encode ulang dengan opsi indent 2/4/compact +
     flag minify. UI `src/components/tools/JsonFormatTool.astro`:
     textarea + pilih indent + checkbox minify + tombol Contoh/Format,
     lewat `src/lib/wasm-client` + `src/workers/wasm-worker.ts`
     (glue `wasm_exec_go.js`).
   - `dist/wasm/json-format.wasm` = **4.324.804 byte (±4,12 MiB mentah)**,
     nama file tanpa hash, tidak masuk `src/generated/wasm-manifest.json`.
   - Belum ada: mode ketat/longgar duplicate keys, laporan baris/kolom
     error, dan `jsontext.Value.Indent/Compact` (konsep §4 #36).
   Migrasi: handler JSON pindah ke `wasm/pkg/devlite/json_ops.go`;
   registry #36 berubah menjadi kategori `"Developer, Kode & Format
   Data"`, `compiler: "tinygo"`, `wasm: "dev-lite"`; komponen UI
   dipertahankan dan diperluas (toggle duplicate keys + DiagnosticsPanel);
   `wasm/tools/json-format/` dan `dist/wasm/json-format.wasm` dihapus.
   Keuntungan: satu unduhan dev-lite dipakai 11 tool Tier-1 (target
   ≤450 KB Brotli) menggantikan wasm 4,12 MiB yang hanya melayani satu
   tool; respons memakai `DevJobResponse` + diagnostics yang sama dengan
   tool lain. Risiko: (a) perubahan perilaku — implementasi lama
   me-serialisasi ulang dari `any`, sedangkan `jsontext.Value` menjaga
   byte input apa adanya selain whitespace; wajib ada tes regresi
   (sampel lama + JSON invalid + input besar) sebelum hapus modul lama;
   (b) risiko TinyGo pada `jsontext` — persis kasus Jebakan 1
   (`reflect.SliceOf`, diperbaiki di 0.45.0); bila gagal, berlaku
   aturan eskalasi delta 6; (c) kategori `"Text & Data"` menjadi kosong
   (json-format satu-satunya tool di sana) sehingga rute
   `/kategori/text-data/` hilang dari `getStaticPaths` dan sitemap —
   diterima (situs berumur sehari, tidak ada redirect).
5. **Gerbang ukuran dev-lite adalah Brotli, sedangkan `scripts/build-wasm.mjs`
   mengukur byte mentah.** Delta build: Sprint DEV-1 wajib menambah
   asersi ukuran Brotli untuk dev-lite (kompres hasil build dengan
   `node:zlib` lalu asersi: target ≤450 KB, keras ≤600 KB) di samping
   `gateMiB` mentah di `wasm/tools/dev-lite/tool.json`. dev-schema memakai
   mekanisme yang sudah ada: `gateMiB: 18` di
   `wasm/tools/dev-schema/tool.json` (mentah < 18 MiB, batas keras
   Cloudflare 25 MiB). Kedua modul didaftarkan sebagai modul domain
   (`"domain": true`, seperti pdf-core) agar masuk `wasm-manifest.json`
   dengan nama ber-hash.
6. **Aturan eskalasi compiler (konsep §2, mengikat).** Bila `tinygo test`
   atau `tinygo build` gagal pada pustaka pihak ketiga di dev-lite
   (mis. `theory/jsonpath`, `sergi/go-diff`) — error kompilasi atau panic
   runtime — **dilarang** memodifikasi/fork TinyGo. Pindahkan handler
   itu secara bersih ke `dev-schema.wasm` (Go 1.27 standar) dan perbarui
   rute di `dev-client.ts` + delta di file ini. Keputusan eskalasi
   dicatat per handler, bukan diam-diam.
7. **Versi wajib diverifikasi ulang di awal tiap sprint** (`go list -m
   -versions` / `npm view`) sebelum masuk `wasm/go.mod` /
   `package.json`. Tabel di atas adalah titik awal; bila versi persis
   tidak ada saat sprint berjalan, pakai rilis nyata terdekat dan catat
   selisihnya di file ini. Item TIDAK TERVERIFIKASI di atas tidak boleh
   dikutip sebagai fakta di code, UI, maupun commit message.
8. **CSP digabung, bukan diganti.** Tidak ada origin eksternal baru:
   `sql-formatter`, `prettier`, `jose` di-bundle dari npm sebagai chunk
   ESM lazy (dynamic import Vite, same-origin) — bukan CDN. `jose`
   dilarang memanggil `createRemoteJWKSet(url)` (Jebakan 7); validator
   OpenAPI wajib `AllowRemoteReferences: false` +
   `AllowFileReferences: false` (Jebakan 3) agar `connect-src 'self'`
   tidak dilanggar; `$ref` eksternal dilaporkan sebagai warning
   `UNSUPPORTED_REMOTE_REF`. `public/_headers` tetap tanpa origin
   eksternal di `connect-src`.
9. **Kontrak & komponen bersama mengikuti konsep §5–§6 apa adanya:**
   `src/lib/dev-pipeline/types.ts` (`DevJobRequest` / `DevJobResponse` /
   `DevDiagnostic` + kode error `SYNTAX_ERROR`, `VALIDATION_FAILED`,
   `INPUT_TOO_LARGE`, `TIMEOUT_REDOS`, `UNSUPPORTED_REMOTE_REF`,
   `INTERNAL_ERROR`), 3 worker khusus (`dev-lite-worker.ts`,
   `dev-schema-worker.ts`, `regex-worker.ts` + `prettier-worker.ts`),
   `dev-client.ts` (lazy worker pool + stale-job discard via `requestSeq`
   + adaptive debounce 80/250 ms + tombol "Jalankan Proses" di atas
   2 MB), batas UI (>10 MB peringatan, keras 25 MB), transferable
   `Uint8Array` di atas 512 KB. Glue wasm TIDAK BOLEH dicampur:
   dev-lite memakai `wasm_exec_tinygo.js`, dev-schema memakai
   `wasm_exec_go.js` (keduanya sudah ada di `public/wasm/`).
10. **Kolom engine `docs/plans/MASTER-150-TOOLS.md` untuk #36–#55 sudah
    kedaluwarsa.** Master plan lama menandai #38 YAML, #45 SQL, #50 JWT
    sebagai TinyGo dan #52 Entities sebagai JS — pemetaan 3-tier konsep
    §2/§4 (yang menjadi acuan) berbeda: #38 Tier 2 Go, #45 Tier 3 JS,
    #50 Tier 3 JS, #52 Tier 1 TinyGo. Sprint DEV-1 memperbarui kolom
    engine master plan agar cocok dengan konsep; status #36 tetap
    "selesai" dengan catatan migrasi ke dev-lite (delta 4).
11. **Integrasi shell yang sudah ada:** entri registry
    `src/content/tools/*.json` (kategori baru "Developer, Kode &
    Format Data" + gradien kategori di `src/lib/categories.ts` +
    `CATEGORY_INTROS`), ikon flat per tool di `src/lib/glyphs.ts` +
    warna khas di `TOOL_GRADIENTS` (19 pasang baru, semuanya harus
    berbeda satu sama lain — audit seperti Kategori 1), indeks
    pencarian diperbarui otomatis (19 tool baru ikut terindeks),
    pekerjaan dev mendaftar ke sistem jobs/JobDock sebisa pola yang
    ada mengizinkan. Rute `/kategori/developer-kode-format-data/`
    terbentuk otomatis dari registry (`categorySlug()` di
    `src/lib/categories.ts` + `getStaticPaths` di
    `src/pages/kategori/[slug].astro`) — tidak ada rute hardcode.
12. **Deploy tetap per milestone (persetujuan Aris), bukan per sprint.**
13. **Target Brotli dev-lite 450 → 500 KB (keputusan pemilik 2026-12-06,
    Sprint DEV-2).** Setelah DEV-2, dev-lite terukur **473,2 KB Brotli**
    (raw 1.917.567 B; diukur dua kali independen, build-wasm + Python
    brotli q11) — lewat target ideal lama 450 KB sebesar 23,2 KB (+5%),
    karena dependensi yang memang dibutuhkan fitur: `sergi/go-diff`,
    `adhocore/gronx`, `encoding/xml`, `encoding/csv`. Hard gate **600 KB
    tidak berubah** (margin 126,8 KB). Rasional: biaya wire satu kali
    ~473 KB, lazy-load hanya saat tool dev dibuka, ter-cache sesudahnya,
    beranda tetap 0 wasm; target baru memberi ruang untuk handler RE2
    (#47) yang masuk dev-lite di Sprint DEV-3. Target dicatat di
    `wasm/tools/dev-lite/tool.json` (`brotliTargetKB: 500`,
    `brotliGateKB: 600`) dan diassert di `scripts/build-wasm.mjs`.
14. **Fork `pb33f/jsonschema` ter-resolve di Sprint DEV-4 (2026-12-06).**
    `go list -m -versions github.com/pb33f/jsonschema` tetap tidak
    mengembalikan tag apa pun, tetapi MVS me-resolve fork ini sebagai
    `github.com/pb33f/jsonschema/v6 v6.0.3` — transitif lewat
    `libopenapi-validator v0.16.2` (go.mod validator yang mensyaratkannya),
    tercatat di `wasm/go.mod`/`go.sum` sebagai `// indirect` dan TIDAK
    PERNAH di-pin langsung. Jangan campur tipenya dengan
    `santhosh-tekuri/jsonschema/v6` (Jebakan 3). Dua keterbatasan jujur
    yang ditemukan saat implementasi #55 dan dicatat di kode:
    (a) `libopenapi-validator.NewValidator` hanya mendukung model v3
    (memanggil `BuildV3Model`) — Swagger 2.0 divalidasi lewat
    `BuildV2Model` libopenapi + pemeriksaan field wajib
    (`info.title`, `info.version`); meta mencatat validator
    `"libopenapi-v2-model"` untuk v2 vs `"libopenapi-validator"` untuk
    v3. (b) Pre-konversi YAML→JSON hanya dilakukan bila dokumen memakai
    `allOf`/`oneOf`/`anyOf` (meta `preconverted: true`); dokumen lain
    divalidasi apa adanya agar nomor baris `SpecLine` tetap mengacu ke
    dokumen asli pengguna.
15. **`/tmp` VM hanya 512 MB tmpfs — `GOTMPDIR` wajib dialihkan untuk
    build Go besar.** `go vet`/`go test` atas paket yang mengimpor
    `libopenapi` gagal dengan `no space left on device` saat menulis
    `$WORK/*.a` karena `$WORK` default ke `/tmp`. Solusi:
    `export GOTMPDIR="$HOME/.cache/go-tmp"` sebelum perintah Go apa pun
    yang menyentuh dev-schema (juga berlaku untuk build wasm).
16. **Pecah #55 ke `dev-openapi.wasm` — gerbang 18 MiB GAGAL untuk modul
    baru (2026-12-06, keputusan pemilik tertunda).** dev-schema gabungan
    terukur 27,24 MiB pasca wasm-opt, sehingga #55 dipisah atas perintah
    pemilik menjadi modul sendiri (`wasm/pkg/devopenapi/` +
    `wasm/tools/dev-openapi/`, worker + client sendiri, registry
    `openapi-validator` → `wasm: "dev-openapi"`). Hasil ukur pasca
    wasm-opt `-Os` (resep repo, diverifikasi independen dari file probe):
    dev-schema **11,03 MiB** (Brotli 2,29 MiB — LOLOS, margin +6,97 MiB),
    dev-openapi **24,10 MiB** (Brotli 3,79 MiB — GAGAL, margin −6,10 MiB
    terhadap gerbang 18 MiB). Estimasi awal ~16,1 MiB SALAH: ukuran modul
    Go tidak berkurang linear karena runtime Go + stdlib bersama
    (~8,9 MB) terhitung di KEDUA modul (gabungan 30,50 MB pra-opt =
    12,43 + 26,93 − 8,86 bersama). dev-openapi 24,10 MiB masih di bawah
    batas aset Cloudflare 25 MiB, tetapi margin hanya 0,90 MiB —
    rapuh terhadap pembaruan libopenapi. Pekerjaan BERHENTI di gerbang
    sesuai aturan eskalasi (tanpa commit, build penuh + smoke + screenshot
    belum jalan). Diputuskan pemilik 2026-12-06: naikkan gerbang
    dev-openapi ke 25 MiB — lihat Delta 17.
17. **Gerbang `dev-openapi` 18 → 25 MiB (keputusan pemilik 2026-12-06,
    Sprint DEV-4).** dev-openapi terukur **24,10 MiB** pasca wasm-opt
    `-Os` (25.274.003 B; Brotli 3,79 MiB), di bawah batas keras aset
    Cloudflare **25 MiB** per file (Individual Static Asset file size,
    Free maupun Paid — diverifikasi terhadap dokumentasi resmi
    Cloudflare), sehingga file ini BISA di-deploy; margin 0,90 MiB.
    Gerbang baru dicatat di `wasm/tools/dev-openapi/tool.json`
    (`gateMiB: 25`) dan diassert di `scripts/build-wasm.mjs`.
    `libopenapi` ter-pin di **v0.45.0** di `wasm/go.mod`, jadi margin
    hanya berkurang bila ada yang sengaja meng-upgrade library-nya —
    dan bila itu terjadi, asersi gerbang gagal keras di build sebelum
    apa pun sampai ke deploy. Gerbang ini berlaku untuk dev-openapi
    SAJA: dev-schema tetap 18 MiB (terukur 11,03 MiB, margin +6,97 MiB),
    pdf-core tetap 21 MiB. Total Brotli Tier-2 menjadi 6,08 MiB
    (dev-schema 2,29 + dev-openapi 3,79) — lebih besar dari 4,25 MiB
    modul gabungan karena runtime Go terduplikasi di kedua modul;
    per-tool tetap lebih hemat: pengguna YAML/TOML/Schema/Minify hanya
    mengunduh 2,29 MiB, pengguna OpenAPI 3,79 MiB.

## Delapan jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §3) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | `json/v2` + `jsontext` stabil di Go 1.27; tolak UTF-8 invalid & duplicate keys by default; TinyGo ≥0.45.0 wajib (`reflect.SliceOf`, tinygo#5740) | Tes §7 #36: `{"a":1,"a":2}` gagal di mode ketat, lolos hanya di mode longgar; `tinygo test` devlite hijau |
| 2 | `gopkg.in/yaml.v3` unmaintained → `go.yaml.in/yaml/v4` (`Load`/`Dump` + `WithUniqueKeys`/`WithIndent`); normalisasi kunci map non-string; tolak `.nan`/`.inf` ke JSON | Tes §7 #38: multi-doc YAML, kunci `123` → `"123"`, `.nan`/`.inf` ditolak |
| 3 | `kin-openapi` dilarang (lossy; CVE dikutip tapi TIDAK TERVERIFIKASI) → `pb33f/libopenapi` + validator; fork `pb33f/jsonschema` ≠ santhosh-tekuri; `$ref` remote dimatikan | Tes §7 #55: OpenAPI 3.0/3.1/3.2 valid → 0 error; `$ref` `https://…` → `UNSUPPORTED_REMOTE_REF`, 0 koneksi jaringan |
| 4 | `robfig/cron` mati sejak 2020 → `adhocore/gronx`; larangan `_ "time/tzdata"` di dev-lite (+±450 KB); zona waktu via `Intl.DateTimeFormat` di JS | Tes cron 5/6/7 segmen (`L`,`W`,`#`); ukuran dev-lite tidak melonjak; smoke zona `Asia/Jakarta` |
| 5 | `prettier-standalone` (npm) paket mati 2017 → `prettier` + `prettier/standalone`; JS/TS WAJIB plugin `babel` + `estree`; minify via `tdewolff/minify/v2` | Smoke #46: beautify JS tanpa `estree` harus gagal di tes (bukti plugin lengkap); minify HTML/CSS/JS via dev-schema |
| 6 | ReDoS pada #47: JS `RegExp` hanya di `regex-worker.ts` + watchdog 1500 ms + `worker.terminate()`; mode Go RE2 linear | Smoke §7 #47: `^(a+)+$` vs 28×`a`+`!` → UI tidak macet, `TIMEOUT_REDOS` ≤1,5 dtk |
| 7 | #50 JWT: tolak `alg: "none"`, larang `createRemoteJWKSet`; #52 decode HANYA via Go `html.UnescapeString` (bukan `innerHTML`/`DOMParser`); #53 `marked` + `dompurify >= 3.5.0` | Smoke §7: token `alg:none` ditolak; XSS `onerror` di #52/#53 → 0 eksekusi; Network 0 request keluar |
| 8 | Tanpa regex rapuh: #42/#43 Type Inference AST (`jsontext.Decoder`, array-union, `*string`/`omitempty`, sanitasi identifier `ID`/`URL`/`HTTP`/`JSON`/`UUID`); #54 POSIX Shell Lexer + `strconv.Quote`/`JSON.stringify` | Tes §7 #42/#43: `[{"id":1,"name":"A"},{"id":2,"name":null}]` → nullable valid, output #42 lolos `go/parser.ParseFile`; tes §7 #54: cURL multi-baris + kutip bersarang |

## Urutan eksekusi (dari konsep §8)

- **Sprint DEV-1:** fondasi dev-lite (TinyGo 0.45.0) — `devlite` package +
  `dev-lite-worker.ts` + `dev-client.ts` + `CodePane` + `DiagnosticsPanel`
  + gerbang ukuran Brotli (delta 5) — plus migrasi #36, #37 JSONPath,
  #42 JSON→Go, #43 JSON→TS/Zod, #52 HTML Entities. Gerbang: `go test`
  + `tinygo test` handler sprint ini, build hijau, dev-lite ≤450 KB
  Brotli (keras 600 KB), smoke browser per alat.
- **Sprint DEV-2:** #39 JSON↔CSV, #40 JSON↔XML, #48 Diff, #49 Cron,
  #51 URL/Query Builder, #54 cURL Converter (dev-lite + JS native).
- **Sprint DEV-3:** #45 SQL Formatter, #46 Beautifier (prettier),
  #47 Regex dual-engine, #50 JWT, #53 Markdown Live Editor (JS Tier-3).
- **Sprint DEV-4:** fondasi dev-schema (Go 1.27.4) — #38 JSON↔YAML,
  #41 JSON↔TOML, #44 JSON Schema Validator, #46 Minifier (tdewolff),
  #55 OpenAPI Validator. Gerbang: dev-schema mentah < 18 MiB.

## Hal terbuka sebelum Sprint DEV-1

1. **Tidak ada keputusan pemilik yang tertunda.** Semua yang dibutuhkan
   DEV-1 sudah terverifikasi di atas; eskalasi TinyGo (delta 6) adalah
   aturan, bukan pertanyaan.
2. **Perlu dikonfirmasi saat DEV-1 berjalan (bukan blocker):** API persis
   `theory/jsonpath` (`Parse`/`Select`/`SelectLocated`) dan
   `sergi/go-diff` dari source modul yang terunduh — konsep mengeklaim
   keduanya, tetapi tanda tangan belum dibaca (berbeda dengan Kategori 2
   yang memverifikasi API pdfcpu dari source sebelum sprint).
3. **Perilaku `json/v2` di TinyGo 0.45.0** (duplicate-key default +
   `jsontext.Value` API) wajib dibuktikan dengan `tinygo test` di DEV-1
   sebelum migrasi #36 dihapus modul lamanya — modul lama dipertahankan
   sampai tes regresi migrasi hijau.
