# Todo — Kategori 12: Audit Keamanan Defensif & AppSec

Sumber konsep: docs/concepts/kategori-12/spec.md · Delta:
docs/plans/12-defensive-security-audit.md · Rencana: tasks/plan-sec.md

Arsitektur 3-tier (konsep §4, delta 12): sec-lite TinyGo 0.45.0
(11 tool + panggilan #158, Brotli ≤450 KB target / ≤550 KB keras) —
sec-core Go 1.27.4 (5 tool, mentah < 16 MiB — gerbang kerja yang
ketat, lihat delta 12-05) — Tier-3 JS lazy ESM (4 tool).
Aturan mengikat: 100% pasif/defensif/non-attacking; zero-upload
(CSP connect-src 'self', 0 request keluar); Safe Evidence Rendering
(zero innerHTML pada temuan, secret tersamar default); larangan
logging input. Versi terverifikasi 2026-12-06 di delta 12 —
verifikasi ulang di awal tiap sprint sebelum pin.
Probe ukuran sec-core WAJIB sebelum SEC-3 (delta 12-05): bila gagal,
STOP + eskalasi, jangan longgarkan gerbang sendiri.

## Sprint SEC-1 — Fondasi sec-lite & Web Posture
- [x] Verifikasi ulang versi SEC-1: npm view csp_evaluator@1.1.8; catat selisih dari konsep di delta 12 bila ada
- [x] wasm/pkg/secmodel/: struct SecurityFinding & SecAuditReport baku + wasm/pkg/seclite/ + seclite_test.go
- [x] wasm/tools/sec-lite/: main.go TinyGo + tool.json (tinygo, domain, gerbang Brotli)
- [x] scripts/build-wasm.mjs: asersi ukuran Brotli sec-lite (target ≤450 KB, keras ≤550 KB)
- [x] src/workers/sec-lite-worker.ts (wasm_exec_tinygo.js) + src/lib/sec-pipeline/ (types, client: lazy + ekspor JSON/MD/CSV) + src/components/security/: AuditScoreCard + FindingsList + ExportReportBar (.astro + TS, tanpa React)
- [x] Registry + shell: kategori "Audit Keamanan Defensif & AppSec" (slug audit-keamanan-defensif-appsec), gradien + CATEGORY_INTROS, glyph + TOOL_GRADIENTS (audit 5 pasang berbeda), indeks search
- [x] docs/plans/MASTER-171-TOOLS.md: status tool SEC-1 menjadi "selesai" setelah verifikasi
- [x] #151 HTTP Security Headers Auditor & Grader (X-XSS-Protection absen/0 → PASS/INFO; 1/mode=block → WARNING; CORP/COOP/COEP, Permissions-Policy, Referrer-Policy, nosniff, HSTS, CSP; deteksi Server/X-Powered-By; Score Card A+–F + fix _headers/Nginx)
- [x] #152 CSP Evaluator & Bypass Checker (Tier-3 JS, csp_evaluator 1.1.8; Directive Tree; bypass JSONP/Angular/unsafe-inline + saran nonce)
- [x] #154 Set-Cookie Security Flag Auditor (RFC 6265bis; Secure, HttpOnly, SameSite, __Host-/__Secure-; Flag Matrix)
- [x] #155 CORS Simulator & Misconfig Checker (ACAO: */refleksi + ACAC: true, origin null, absen Vary: Origin; Verdict Card)
- [x] #156 SRI Hash Generator & Verifier (SHA-256/384/512; tag script/link integrity + crossorigin siap salin)
- [x] Tes: go test + tinygo test seclite (kasus §8 SEC-1: X-XSS-Protection, fingerprinting Server); build hijau; sec-lite Brotli ≤450 KB target; smoke browser 5 alat (anti-self-XSS payload header → 0 eksekusi; 0 request eksternal, 0 CSP)

## Sprint SEC-2 — Secrets, Config Hardening & Email Auth
- [x] wasm/pkg/seclite/: secrets_scan.go (RE2 + Shannon + rules.json //go:embed), pii_redact.go, email_auth.go, security_txt.go, webserver_cfg.go, dockerfile_audit.go (lexer murni <250 baris — JANGAN impor moby/buildkit) + seclite_test.go
- [x] #157 Local Secret & API Key Scanner (RE2 O(n) + entropi Shannon + allowlist contoh; temuan tersamar default + tombol tampil per baris; ekspor versi redacted)
- [x] #161 Log & Config PII/Secret Redactor (Dual-Pane Live Pipe + Diff Preview; [REDACTED_JWT]/[REDACTED_EMAIL]/[REDACTED_IP])
- [x] #163 SPF, DMARC (RFC 9989), DKIM & MTA-STS Auditor (hitung lookup SPF ≤10; warning tag historic pct/rf/ri; validasi np/psd/t; Policy Grader)
- [x] #166 security.txt Generator & Validator (RFC 9116; Contact + Expires RFC 3339 <1 tahun; deteksi PGP signed)
- [x] #169 Web Server & Edge Config Auditor (parser Nginx/_headers/vercel.json; server_tokens, TLS 1.0/1.1, autoindex, alias path traversal, header hilang)
- [x] #170 Dockerfile & Compose Hardening Auditor (USER root, tag :latest, privileged: true, ADD URL, secret di ENV/ARG; checks Compose CIS Docker Bench)
- [x] Tes: go test + tinygo test handler sprint ini; build hijau; sec-lite Brotli ≤550 KB keras (ukur ulang); smoke per alat + anti-self-XSS (payload di isi log #161 → 0 eksekusi)

## Sprint SEC-3 — Deep Artifact & Supply Chain
- [x] PROBE UKURAN SEC-CORE DULU (delta 12-05): modul kerangka berisi HANYA cyclonedx-go + spdx/tools-golang + crypto/x509 + encoding/xml + jsontext; ukur mentah + Brotli vs gerbang kerja (mentah < 16 MiB, target Brotli ≤3,0 MB); bila gagal STOP + eskalasi ke pemilik
- [x] Pin Go (verifikasi ulang go list -m -versions + baca tanda tangan API dari source): CycloneDX/cyclonedx-go v0.12.0, spdx/tools-golang v0.5.7 (JANGAN pin v0.6.0-rc4)
- [x] wasm/pkg/seccore/: har_audit.go, sbom_audit.go, lockfile_audit.go, x509_audit.go, saml_inspect.go + seccore_test.go (termasuk tes adversarial §8)
- [x] wasm/tools/sec-core/: main.go Go standar + tool.json (go, domain, gateMiB 16, wasmOpt Os)
- [x] src/workers/sec-core-worker.ts (wasm_exec_go.js, lazy hanya saat tool Tier-2 dibuka)
- [x] #153 HAR File Security & Secret Auditor (streaming jsontext, skip response.content.text / batas 512 KB per entri; token di URL/header, cookie flags, mixed content, domain 3rd-party; masked default)
- [x] #158 JS Bundle & Source Map Inspector (Tier-3 JS trace-mapping 0.3.31 + secret scanner sec-lite; File Tree Explorer; sumber bocor, endpoint internal, URL staging, hardcoded secret)
- [x] #159 SBOM Auditor (CycloneDX 1.4–1.7 JSON/XML + SPDX 2.1–2.3 + parser JSON-LD kustom ~120 baris untuk SPDX 3.0; Dependency Tree; lisensi copyleft/hilang, absen hash/PURL; ekspor CSV/JSON)
- [x] #160 Lockfile Hygiene Inspector (npm/pnpm/go.sum/requirements.txt; registri non-resmi, URL Git tanpa commit SHA, duplikasi versi, absen integrity)
- [x] #162 X.509/PEM Certificate & Chain Auditor (crypto/x509 + crypto/mldsa; CheckSignatureFrom, kekuatan kunci, SAN, masa berlaku UTC & WIB, PQC-readiness; JANGAN klaim ML-DSA di TLS handshake)
- [x] #164 SAML 2.0 XML Decoder & Inspector (flate + io.LimitReader 2 MB + tolak DOCTYPE/ENTITY; Assertion Inspector: Issuer, Audience, Conditions, ds:Signature & digest)
- [x] Tes: go test -race ./wasm/pkg/seccore/... (kasus §8 SEC-3: flate bomb, DOCTYPE, #162 self-signed/RSA 1024/rantai terbalik/Ed25519/ML-DSA-65); build hijau; sec-core mentah < 16 MiB (ukur ulang); smoke per alat + audit Network final 0 eksternal; HAR 20–150 MB tidak OOM

## Fitur tanpa backend — Bookmarklet + Pemeriksa Keterjangkauan (#171)
- [x] src/lib/bookmarklet/headers-bookmarklet.js + tests/bookmarklet.test.mjs (fetch same-origin, format `Name: value`, clipboard + fallback, alert jelas saat gagal; tanpa console.log, tanpa kirim apa pun)
- [x] #151: seksi Bookmarklet (tautan draggable `javascript:`, 3 langkah, tombol salin kode) + banner `?source=bookmarklet`
- [x] src/lib/sec-pipeline/reachability.ts + tests/reachability.test.mjs (normalisasi URL, probe no-cors 2× tercepat, boolean redirect, favicon, DoH CF/Google, InternetDB, curl)
- [x] #171 Pemeriksa Keterjangkauan Situs: ReachabilityTool.astro + registry + glyph + gradien + intro 20→21 + MASTER baris #171 + indeks search
- [x] CSP: public/_headers — blok `/tools/site-reachability-checker/*` dengan detach + set CSP (connect-src + img-src `http: https:` khusus halaman ini; halaman lain tetap ketat) — DELTA SADAR, dicatat di commit
- [x] Tes: npm run build hijau (91 halaman); ukuran sec-lite/sec-core TIDAK berubah; smoke CDP (probe ke server lokal origin berbeda, redirect boolean, favicon, banner bookmarklet, logika bookmarklet di konteks halaman) + regresi; screenshot

## Sprint SEC-4 — Governance, Identity & Risk Scoring
- [x] Pin Go (verifikasi ulang + baca tanda tangan API dari source): pandatix/go-cvss v0.6.4 (JANGAN tulis ulang rumus v4.0)
- [x] src/lib/sec-pipeline/oauth-pkce.ts (native URL/URLSearchParams + WebCrypto SHA-256 S256)
- [x] src/data/asvs-5.0.0.json: impor build-time dari CSV resmi ASVS 5.0.0 (delta 12-07); verifikasi jumlah impor = 345 item, 17 bab; atribusi "Based on OWASP ASVS 5.0.0 (CC BY-SA 4.0)" tampil di UI
- [x] #165 OAuth 2.0/OIDC & PKCE Inspector (audit state/nonce/PKCE, peringatan implicit grant, generator verifier ↔ challenge S256)
- [x] #167 CVSS v4.0 Official Score & Vector Calculator (sec-lite, go-cvss/40 v0.6.4; Structured Metric Selector; skor 0.0–10.0, rating, nomenklatur, vektor dua arah, ringkasan Markdown)
- [x] #168 OWASP ASVS 5.0.0 Interactive Checklist (17 bab V1–V17, 345 item; filter L1/L2/L3 & Bab; status Pass/Fail/N-A; catatan bukti; ekspor CSV/JSON/MD)
- [x] Tes: go test + tinygo test handler sprint ini; build hijau; sec-lite Brotli ≤550 KB keras (ukur ulang); smoke §8 #167 (vektor FIRST.org → skor + nomenklatur 100% identik); smoke #168 (filter, status tersimpan, ekspor 3 format); Network 0 request keluar
