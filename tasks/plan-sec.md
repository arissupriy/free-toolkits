# Plan — Kategori 12: Audit Keamanan Defensif & AppSec (#151–#170)

Spek: docs/concepts/kategori-12/spec.md · Delta: docs/plans/12-defensive-security-audit.md

Arsitektur 3-tier (konsep §4): sec-lite (TinyGo 0.45.0, Brotli ≤450 KB
target / ≤550 KB keras) — 11 tool + panggilan dari #158; sec-core
(Go 1.27.4, mentah < 16 MiB — gerbang kerja yang ketat, lihat delta
12-05 soal diskrepansi §4 vs §8) — 5 tool; Tier-3 JS lazy ESM — 4 tool
(#152, #158, #165, #168). #158 hybrid (Tier-3 JS + sec-lite).
Kontrak: `src/lib/sec-pipeline/types.ts` (`SecSeverity` /
`SecurityFinding` / `SecAuditReport` / `SecJobRequest`).

Aturan yang mengikat semua sprint: 100% pasif, defensif,
non-attacking (konsep §1.B — nol fitur ofensif); zero-upload
terverifikasi (CSP `connect-src 'self' blob: data:`, 0 permintaan
keluar); Safe Evidence Rendering (zero `innerHTML` pada temuan,
nilai rahasia tersamar default); larangan logging input
(`console.log` isi input dilarang; `localStorage` hanya untuk status
checklist ASVS). UI/UX tiap tool adalah workspace matang (viewer +
hasil dipikirkan), bukan sekadar form — mengikuti pola Kategori 3
(CodePane/DiagnosticsPanel) dengan komponen `.astro` + TS.

## Sprint SEC-1 — Fondasi sec-lite & Web Posture
Tujuan: `sec-lite.wasm` hidup end-to-end (TinyGo → worker → UI)
dengan 5 tool, plus fondasi laporan bersama yang dipakai semua
20 tool.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool SEC-1):
- Verifikasi ulang versi SEC-1 di registry nyata (`go list -m
  -versions` untuk pustaka Go yang dipakai sprint ini — tidak ada
  pustaka Go pihak ketiga baru di SEC-1 selain yang sudah terpasang;
  `npm view csp_evaluator@1.1.8` sebelum install) + catat selisih
  dari konsep di delta 12 bila ada.
- `wasm/pkg/secmodel/`: struct `SecurityFinding` & `SecAuditReport`
  baku (cermin kontrak TS konsep §6) + `wasm/pkg/seclite/`:
  logika murni tanpa syscall/js + `seclite_test.go` (kasus konsep
  §8 untuk sprint ini).
- `wasm/tools/sec-lite/`: `main.go` entrypoint TinyGo + `tool.json`
  (`compiler: "tinygo"`, `"domain": true`, gerbang Brotli —
  lihat delta 12-10).
- `scripts/build-wasm.mjs`: tambah asersi ukuran Brotli sec-lite
  (target ≤450 KB, keras ≤550 KB; gagal build bila lewat).
- `src/workers/sec-lite-worker.ts` (glue `wasm_exec_tinygo.js`,
  JANGAN campur dengan `wasm_exec_go.js`) +
  `src/lib/sec-pipeline/` (types, client: lazy worker + dispatcher
  + ekspor laporan JSON/Markdown/CSV) + `src/components/security/`
  (`AuditScoreCard`, `FindingsList`, `ExportReportBar` — .astro +
  TS, tanpa React).
- Registry + shell: kategori baru "Audit Keamanan Defensif &
  AppSec" (slug otomatis `audit-keamanan-defensif-appsec`),
  gradien kategori di `src/lib/categories.ts` + `CATEGORY_INTROS`
  (2 paragraf), glyph flat + `TOOL_GRADIENTS` per tool baru
  (audit: 5 pasang SEC-1 semuanya berbeda), indeks search
  diperbarui.
- `docs/plans/MASTER-171-TOOLS.md`: baris #151–#170 sudah
  ditambahkan saat perencanaan (status "plan") — sprint ini
  mengubah status tool SEC-1 menjadi "selesai" setelah verifikasi.

Alat:
- #151 HTTP Security Headers Auditor & Grader (Jebakan 3:
  `X-XSS-Protection` absen/0 → PASS/INFO; `1`/`1; mode=block` →
  WARNING; nilai CORP/COOP/COEP, Permissions-Policy,
  Referrer-Policy `strict-origin-when-cross-origin`,
  `X-Content-Type-Options: nosniff`, HSTS, CSP; deteksi
  `Server: nginx/1.x.y` + `X-Powered-By`; Score Card A+–F +
  cuplikan fix `_headers`/Nginx).
- #152 CSP Evaluator & Bypass Checker (Tier-3 JS Worker,
  `csp_evaluator` 1.1.8 Google; Directive Tree; peringatan bypass
  JSONP/Angular/`unsafe-inline` + saran nonce).
- #154 Set-Cookie Security Flag Auditor (RFC 6265bis: `Secure`,
  `HttpOnly`, `SameSite`, prefix `__Host-`/`__Secure-`; Flag
  Matrix).
- #155 CORS Simulator & Misconfig Checker (Fetch Spec CORS +
  OWASP A02:2025; deteksi `ACAO: *`/refleksi + `ACAC: true`,
  origin `null`, absen `Vary: Origin`; Verdict Card).
- #156 SRI Hash Generator & Verifier (SHA-256/384/512; tag
  `<script>`/`<link>` dengan `integrity="sha384-…" crossorigin`
  siap salin).

Kriteria terima SEC-1:
- `go test ./wasm/pkg/seclite/...` hijau, termasuk kasus §8 #151:
  tanpa `X-XSS-Protection` → tidak ada penalti; `1; mode=block`
  → warning; `Server: nginx/1.24.0` → temuan fingerprinting.
- `tinygo test` seclite hijau (bukti handler jalan di TinyGo
  0.45.0); bila handler gagal di TinyGo, eskalasi ke sec-core
  per delta 12-06 (dicatat, bukan di-fork).
- `npm run build` hijau; sec-lite Brotli ≤450 KB target (keras
  550 KB); beranda & halaman kategori 0 wasm.
- Smoke browser per alat (5/5): skor/temuan tampil benar;
  payload `<img src=x onerror=alert(1)>` di nilai header → 0
  eksekusi skrip; 0 request eksternal, 0 CSP violation.
- Regresi: img 42/42, pdflib 17/17, search 14/14, devlite
  tetap hijau.

## Sprint SEC-2 — Secrets, Config Hardening & Email Auth
Fondasi: `secrets_scan.go` (RE2 + Shannon + `rules.json`
`//go:embed`, 60+ pola), `pii_redact.go`, `email_auth.go`
(SPF/DMARC RFC 9989/DKIM/MTA-STS), `security_txt.go` (RFC 9116),
`webserver_cfg.go`, `dockerfile_audit.go` (lexer murni <250 baris)
di `wasm/pkg/seclite/` (+ `seclite_test.go` kasus sprint ini).
Alat: #157 Local Secret & API Key Scanner (RE2 O(n) + entropi
Shannon + allowlist contoh; temuan tersamar default
`ghp_ab****89ef` + tombol tampil per baris; ekspor versi
redacted), #161 Log & Config PII/Secret Redactor (Dual-Pane Live
Pipe + Diff Preview; `[REDACTED_JWT]`/`[REDACTED_EMAIL]`/
`[REDACTED_IP]`), #163 SPF, DMARC (RFC 9989), DKIM & MTA-STS
Auditor (hitung lookup SPF ≤10; warning tag historic `pct`/`rf`/
`ri`; validasi `np`/`psd`/`t`; Policy Grader), #166 `security.txt`
Generator & Validator (RFC 9116; `Contact` + `Expires` RFC 3339
<1 tahun; deteksi PGP signed), #169 Web Server & Edge Config
Auditor (parser Nginx/`_headers`/`vercel.json`; deteksi
`server_tokens`, TLS 1.0/1.1, `autoindex`, `alias` path
traversal, header hilang), #170 Dockerfile & Compose Hardening
Auditor (lexer murni — JANGAN impor `moby/buildkit`; deteksi
`USER` root, tag `:latest`, `privileged: true`, `ADD` URL,
secret di `ENV`/`ARG`; checks Compose CIS Docker Bench).
Gerbang: `go test` + `tinygo test` handler sprint ini; build
hijau; sec-lite Brotli tetap ≤550 KB keras (ukur ulang — bila
lewat, eskalasi atau pecah, jangan longgarkan diam-diam); smoke
per alat + anti-self-XSS (payload di isi log #161 → 0 eksekusi).

## Sprint SEC-3 — Deep Artifact & Supply Chain
Fondasi (WAJIB DIDAHULUI PROBE — delta 12-05): bangun modul
kerangka sec-core yang HANYA berisi `cyclonedx-go` +
`spdx/tools-golang` + `crypto/x509` + `encoding/xml` +
`encoding/json/jsontext`, ukur mentah + Brotli vs gerbang kerja
(mentah < 16 MiB, target Brotli ≤3,0 MB). **Bila gagal: STOP dan
eskalasi ke pemilik — jangan naikkan gerbang sendiri, jangan
pangkas fitur diam-diam.** Bila lolos, lanjutkan fondasi:
`wasm/pkg/seccore/` (`har_audit.go`, `sbom_audit.go`,
`lockfile_audit.go`, `x509_audit.go`, `saml_inspect.go` +
`seccore_test.go` — termasuk tes adversarial §8);
`wasm/tools/sec-core/` (`main.go` Go standar + `tool.json`:
`compiler: "go"`, `"domain": true`, `gateMiB: 16`,
`wasmOpt: "Os"`); `src/workers/sec-core-worker.ts` (glue
`wasm_exec_go.js`, lazy — hanya saat tool Tier-2 dibuka);
pin Go `CycloneDX/cyclonedx-go v0.12.0`,
`spdx/tools-golang v0.5.7` (verifikasi ulang `go list -m
-versions` + baca tanda tangan API dari source sebelum pin;
JANGAN pin `v0.6.0-rc4`).
Alat: #153 HAR File Security & Secret Auditor (streaming
`jsontext.Decoder`, skip `response.content.text` / batas 512 KB
per entri; temuan token di URL/header, cookie flags, mixed
content, domain 3rd-party; masked default), #158 JS Bundle &
Source Map Inspector (Tier-3 JS `@jridgewell/trace-mapping`
0.3.31 + panggilan secret scanner sec-lite pada sumber yang
diekstrak; File Tree Explorer; sumber bocor, endpoint internal,
URL staging, hardcoded secret), #159 SBOM Auditor (CycloneDX
1.4–1.7 JSON/XML + SPDX 2.1–2.3 + parser JSON-LD kustom ~120
baris untuk SPDX 3.0; Dependency Tree; lisensi copyleft/hilang,
absen hash/PURL; ekspor CSV/JSON), #160 Lockfile Hygiene
Inspector (npm/pnpm/`go.sum`/`requirements.txt`; registri
non-resmi, URL Git tanpa commit SHA, duplikasi versi, absen
integrity), #162 X.509/PEM Certificate & Chain Auditor
(`crypto/x509` + `crypto/mldsa`; validasi rantai
`CheckSignatureFrom`, kekuatan kunci, SAN, masa berlaku UTC &
WIB, status PQC-readiness; JANGAN klaim ML-DSA di TLS handshake
— delta 12-13), #164 SAML 2.0 XML Decoder & Inspector
(`compress/flate` + `io.LimitReader` 2 MB + tolak `<!DOCTYPE`/
`<!ENTITY` via `xml.Directive`; Assertion Inspector: Issuer,
Audience, Conditions, status `<ds:Signature>` & digest).
Gerbang: `go test -race ./wasm/pkg/seccore/...` hijau (kasus §8:
flate bomb dihentikan aman; DOCTYPE ditolak; #162 self-signed
kedaluwarsa, RSA 1024 bit gagal/high, rantai terbalik,
Ed25519/ML-DSA-65 lulus); build hijau; sec-core mentah < 16 MiB
(ukur ulang setelah semua tool masuk — bila lewat di titik ini,
STOP + eskalasi); smoke per alat + audit Network final 0
eksternal; HAR 20–150 MB tidak OOM.

## Sprint SEC-4 — Governance, Identity & Risk Scoring
Fondasi: `src/lib/sec-pipeline/oauth-pkce.ts` (native `URL`,
`URLSearchParams`, WebCrypto `SHA-256` S256); `src/data/
asvs-5.0.0.json` (hasil impor build-time dari CSV resmi —
delta 12-07; verifikasi jumlah impor = 345 item, 17 bab);
`src/lib/sec-pipeline/` checklist client (localStorage status
saja + ekspor CSV/JSON/Markdown); pin `pandatix/go-cvss v0.6.4`
(verifikasi ulang + baca tanda tangan API dari source sebelum
pin — Jebakan 9).
Alat: #165 OAuth 2.0/OIDC & PKCE Inspector (Tier-3 JS; audit
`state`/`nonce`/PKCE, peringatan implicit grant, generator
`verifier` ↔ `challenge` S256), #167 CVSS v4.0 Official Score &
Vector Calculator (sec-lite, `go-cvss/40` v0.6.4 — JANGAN tulis
ulang rumus v4.0; Structured Metric Selector; skor 0.0–10.0,
rating, nomenklatur, vektor dua arah, ringkasan Markdown),
#168 OWASP ASVS 5.0.0 Interactive Checklist (17 bab V1–V17,
345 item; filter L1/L2/L3 & Bab; status Pass/Fail/N-A; catatan
bukti; ekspor CSV/JSON/MD; atribusi "Based on OWASP ASVS 5.0.0
(CC BY-SA 4.0)" tampil di UI).
Gerbang: `go test` + `tinygo test` handler sprint ini; build
hijau; sec-lite Brotli tetap ≤550 KB keras (ukur ulang —
CVSS tables adalah item pantauan delta 12-06); smoke §8 #167:
vektor uji resmi FIRST.org → skor + nomenklatur 100% identik;
smoke #168: impor 345 item, filter level/bab, status tersimpan
di localStorage, ekspor 3 format; Network 0 request keluar.

## Lintas sprint
- Registry + halaman untuk tiap tool (ToolLayout, `<main>` lebar
  max-w 1600px — commit ce7c767), kategori "Audit Keamanan
  Defensif & AppSec" (slug `audit-keamanan-defensif-appsec`).
- Glyph flat + TOOL_GRADIENTS per tool baru (20 pasang, semuanya
  berbeda — audit programatik tiap sprint); indeks search.wasm
  diperbarui.
- Kontrak `SecAuditReport` seragam di semua 20 tool (skor/grade,
  ringkasan severity, temuan + `standardRef` + `remediation` +
  `fixSnippet`); ekspor laporan JSON/Markdown/CSV di tiap tool.
- Integrasi JobDock untuk job sec sebisa pola yang ada.
- Deploy hanya sebagai milestone atas persetujuan Aris.
