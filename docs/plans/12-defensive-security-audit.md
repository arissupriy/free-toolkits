# Rencana Kategori 12 — Audit Keamanan Defensif & AppSec (Tool #151–#170)

Sumber konsep: `docs/concepts/kategori-12/spec.md` (spesifikasi produksi
LokalKit Kategori 12 dari Aris, 2026-12-06). Dokumen itu adalah Single
Source of Truth untuk 9 jebakan anti-halusinasi, arsitektur 3-tier,
kontrak `SecurityFinding`/`SecAuditReport`, dan urutan 4 sprint. File
ini hanya mencatat DELTA adaptasi ke sistem free-toolkits — dan hasil
verifikasi klaim-klaim konsep terhadap registry/sumber nyata.

## Status verifikasi (2026-12-06)

Semua klaim di bawah ini dicek langsung, bukan dipercaya dari dokumen.
Metode: `go list -m -versions <module>` (proxy.golang.org),
`npm view <pkg> version`, `go doc` pada toolchain terpasang, pencarian
web ke sumber resmi, dan GitMCP (`custom.gitmcp`) ke repo OWASP/ASVS.
Toolchain terpasang: **Go 1.27.4** (`go version go1.27.4 linux/amd64`),
**TinyGo 0.45.0** (`tinygo version 0.45.0`, LLVM 22.1.4, using go1.27.4).

### TERVERIFIKASI

| Klaim konsep | Hasil cek | Keputusan |
| :--- | :--- | :--- |
| DMARCbis RFC 9989/9990/9991 (Mei 2026, menggantikan RFC 7489 & RFC 9091; `pct`/`rf`/`ri` dihapus; `np`/`psd`/`t` baru; DNS Tree Walk ganti PSL) | **Benar**, dikonfirmasi beberapa sumber independen (dmarcwise.io, OpenDMARC #371, dmarcplus.com, Valimail) | Pakai aturan RFC 9989 untuk #163 (Jebakan 1) |
| OWASP ASVS 5.0.0 (30 Mei 2025, 345 persyaratan, 17 bab V1–V17, format ID `v5.0.0-1.2.5`) | **Benar**, dikonfirmasi beberapa sumber (softwaresecurity.com, OWASP ASVS GitHub release v5.0.0_release) | Pakai struktur 17 bab untuk #168 (Jebakan 2) |
| OWASP Top 10:2025 (A01–A10, A10 "Mishandling of Exceptional Conditions" baru, A02 naik #5→#2, A03 baru, SSRF terserap A01) | **Benar**, dikonfirmasi beberapa sumber (deepstrike.io, Imperva, OWASP project page) — seluruh 10 butir cocok dengan tabel konsep §2 | Pakai pemetaan A01–A10:2025 untuk `standardRef` di temuan |
| `crypto/mldsa` di Go 1.27.4 (ML-DSA-44/65/87, FIPS 204) | **Benar** — `go doc crypto/mldsa` pada toolchain terpasang: paket ada, `MLDSA44()`/`MLDSA65()`/`MLDSA87()`, FIPS 204 | Pakai untuk inspeksi sertifikat PQC di #162 (Jebakan 7) |
| Security fix `crypto/x509` Okt 2026 di Go 1.27.4 | **Benar dengan presisi**: fix-nya adalah denylist 8 intermediate eMudhra yang dikompromikan (CVE-2026-111943 / GO-2026-6809), mendarat di **Go 1.27.3 (2026-10-19)** dan **termasuk di 1.27.4 (2026-11-10)**. Bukan fix yang lahir di 1.27.4 | #162 berjalan di atas toolchain yang sudah berisi fix ini; jangan klaim fix-nya berasal dari 1.27.4 |
| Dataset ASVS 5.0.0 machine-readable untuk #168 | **Benar** — repo OWASP/ASVS tag `v5.0.0` menyediakan CSV resmi: `https://github.com/OWASP/ASVS/raw/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv` (tertaut dari README "Latest Stable Version - 5.0.0") dan JSON: `5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.json` (ditemukan via GitMCP). Terjemahan **Bahasa Indonesia ada**: `5.0/docs_id` + PDF `..._5.0.0_id.pdf` (tercantum di README). Lisensi **CC BY-SA 4.0** (README) | Impor CSV resmi saat build (Delta 12-07); opsi JSON bila kolom CSV bermasalah — putuskan di SEC-4 dengan bukti |
| Cloudflare Workers Free (100.000 req/hari, CPU 10 ms/req, Error 1027) | **Benar** — dokumentasi resmi Cloudflare (Workers Limits): Requests 100.000/day Free, CPU time 10 ms, Error 1027 saat kuota harian terlampaui | Tidak load-bearing (Model A 100% client-side, tanpa backend) — dicatat sebagai konteks §1 saja |
| `pandatix/go-cvss` v0.6.4 | Ada, dan **terbaru** di proxy | Pin v0.6.4 untuk #167 (Jebakan 9) |
| `CycloneDX/cyclonedx-go` v0.12.0 | Ada, dan **terbaru** di proxy | Pin v0.12.0 untuk #159 |
| `spdx/tools-golang` v0.5.7 | Ada (stabil terbaru); `v0.6.0-rc4` juga ada — **membuktikan** dukungan SPDX 3.0 masih pra-rilis | Pin v0.5.7 untuk SPDX 2.1–2.3 + parser JSON-LD kustom ~120 baris untuk SPDX 3.0 (Jebakan 8) |
| `csp_evaluator` (npm) 1.1.8 | 1.1.8 = latest npm | Pin 1.1.8 untuk #152 |
| `@jridgewell/trace-mapping` (npm) 0.3.31 | 0.3.31 = latest npm | Pin 0.3.31 untuk #158 |
| TinyGo v0.45.0 terpasang | `tinygo version 0.45.0 linux/amd64` | Pakai 0.45.0 untuk sec-lite |
| `encoding/json/jsontext.Decoder` (streaming) di Go 1.27.4 | **Benar** — `go doc encoding/json/jsontext.Decoder`: streaming decoder untuk JSON token | Pakai untuk #153 (HAR besar) dan #160 (Jebakan 6) |

### TIDAK TERVERIFIKASI (jangan dikutip sebagai fakta)

- **Klaim `gitleaks/gitleaks` v8.30.1 (Mar 2026)** di Jebakan 4: tidak
  di-spot-check. Tidak relevan untuk implementasi — konsep MELARANG
  mengimpornya; yang dibangun adalah engine RE2 sendiri. Jangan kutip
  nomor versinya di code, UI, maupun commit message.
- **Tanda tangan API `pandatix/go-cvss`** (`ParseVector`, `Score`,
  `Nomenclature`, `Rating`, `Set`, `Vector` — Jebakan 9): belum dibaca
  dari source modul yang terunduh. SEC-4 wajib membaca tanda tangan
  dari source sebelum memakai (pola yang sama dengan item terbuka
  Kategori 3 sebelum DEV-1).
- **Tanda tangan API `cyclonedx-go` v0.12.0 dan
  `spdx/tools-golang` v0.5.7**: belum dibaca dari source modul yang
  terunduh. SEC-3 wajib membaca tanda tangan dari source sebelum memakai.
- **Klaim §1 tentang `cloudflare:sockets`** (tidak mengekspos rantai
  sertifikat X.509 peer; memblokir rentang IP Cloudflare): tidak
  diverifikasi independen. Tidak load-bearing — Model A tidak memakai
  live fetcher sama sekali.
- **Angka "maks 50 subrequest"** di tabel §1: tercantum di ringkasan
  pihak ketiga, tidak terkonfirmasi langsung dari dokumentasi resmi
  dalam pengecekan ini. Tidak load-bearing (tanpa backend).

### Nuansa terverifikasi yang memengaruhi implementasi

- **Go 1.27.4 me-rollback ML-DSA di TLS handshake.** Rilis 1.27.4
  menghapus ML-DSA dari ekstensi `signature_algorithms_cert` (kompat
  middlebox — Issue #82536). Dampak untuk #162: **jangan klaim**
  ML-DSA dipakai di TLS handshake; inspeksi sertifikat ML-DSA via
  `crypto/mldsa` + `crypto/x509` tidak terpengaruh (Delta 12-13).
- **Diskrepansi gerbang sec-core di dalam spek sendiri.** Konsep §4
  menulis sec-core "< 16 MiB mentah", sedangkan konsep §8 menulis
  "< 18 MiB mentah". Keduanya mengutip target Brotli yang sama
  (≤3,0 MB). **Gerbang kerja yang mengikat adalah yang ketat: mentah
  < 16 MiB** (Delta 12-05). Diskrepansi ini dicatat sebagai item
  terbuka untuk konfirmasi pemilik — bukan ditebak diam-diam.
- **Hitungan alat Tier 1 di konsep §4.** Teks §4 menulis "12 alat"
  tetapi daftarnya berisi 11 (#151, #154, #155, #156, #157, #161,
  #163, #166, #167, #169, #170). Penjelasan yang konsisten: #158
  (hybrid) memakai pemindai RE2 sec-lite, sehingga sec-lite melayani
  11 tool penuh + panggilan dari #158. Total kategori tetap 20 tool
  (11 + 5 Tier-2 + 4 Tier-3). Dicatat di sini agar sprint tidak
  mencari "tool ke-12" yang tidak ada.

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Dokumen konsep memakai nama
   "LokalKit" — diabaikan, sesuai keputusan final Aris 2026-12-05
   (nama LokalKit sudah dipakai pihak lain). Semua string user-facing,
   judul, dan manifest memakai free-toolkits; UI Bahasa Indonesia.
   File konsep disalin verbatim ke
   `docs/concepts/kategori-12/spec.md` tanpa suntingan (sha256
   `0e8b114d919575c305f1de14fa8704918196514f66d5eee7c989147295f3c727`,
   33.586 byte).
2. **Tanpa React.** `AuditScoreCard.tsx` / `FindingsList.tsx` /
   `ExportReportBar.tsx` pada konsep (§7) diimplementasikan sebagai
   komponen `.astro` + TypeScript vanilla, mengikuti pola Kategori 3
   (`CodePane`, `DiagnosticsPanel`, `DiffViewer` — .astro + TS).
   Delta yang sama dengan Kategori 2 (delta 2) dan Kategori 3
   (delta 2).
3. **Kategori baru "Audit Keamanan Defensif & AppSec".** Slug dihitung
   `categorySlug()` di `src/lib/categories.ts` dari nama tampil
   tersebut → **`audit-keamanan-defensif-appsec`**. Gradien kategori
   baru di `src/lib/categories.ts` + entri `CATEGORY_INTROS` (2
   paragraf, Bahasa Indonesia). 20 pasang `TOOL_GRADIENTS` baru,
   semuanya harus berbeda satu sama lain — audit programatik di tiap
   sprint seperti Kategori 1/3. Duplikat lama `base64-to-image` vs
   `merge-pdf` tetap di luar scope (bukan bagian kategori ini).
4. **Perpanjangan roadmap: 150 tool / 11 kategori → 170 tool /
   12 kategori.** Kategori 12 berisi tool #151–#170, di luar rencana
   induk semula. Baris #151–#170 ditambahkan ke
   `docs/plans/MASTER-171-TOOLS.md` (status "plan") + catatan
   perpanjangan di header file itu. File diganti nama dari
   `MASTER-150-TOOLS.md` menjadi `MASTER-171-TOOLS.md` pada 2026-12-06
   atas perintah Aris ("perbaiki") — roadmap kini 171 tools.
5. **Probe ukuran sec-core DULU — mengikat (pelajaran DEV-4).**
   Sebelum SEC-3 membangun kelima tool Tier-2, bangun modul kerangka
   sec-core yang HANYA berisi `cyclonedx-go` + `spdx/tools-golang` +
   `crypto/x509` + `encoding/xml` + `encoding/json/jsontext`
   (streaming), lalu ukur mentah + Brotli terhadap gerbang kerja
   (mentah < 16 MiB, target Brotli ≤3,0 MB — lihat nuansa
   diskrepansi di atas). **Bila gagal: STOP dan eskalasi ke pemilik**
   — dilarang melonggarkan gerbang sendiri, dilarang memangkas fitur
   diam-diam. Preseden DEV-4: `libopenapi` yang "katanya muat 18 MiB"
   terukur 27,24 MiB, lalu setelah dipecah pun `dev-openapi` terukur
   24,10 MiB (estimasi awal ~16,1 MiB salah karena runtime Go +
   stdlib terduplikasi di tiap modul). Estimasi ukuran modul Go TIDAK
   BOLEH dipercaya sebelum diukur.
6. **Gerbang ukuran sec-lite: target Brotli ≤450 KB, keras ≤550 KB**
   (konsep §8). Item pantauan: tabel lookup CVSS v4.0 (`go-cvss`)
   + 60+ aturan RE2 secret yang di-embed (`rules.json`,
   `//go:embed`). Bila handler gagal di TinyGo (error kompilasi
   atau panic runtime), berlaku aturan eskalasi Kategori 3 delta 6:
   pindahkan handler itu secara bersih ke sec-core, JANGAN fork
   TinyGo, dan catat per handler di file ini.
7. **Dataset ASVS: impor saat build dari CSV resmi + atribusi
   eksplisit.** Sumber: `https://github.com/OWASP/ASVS/raw/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv`
   (tag `v5.0.0`; JSON alternatif di path yang sama dengan
   ekstensi `.json`). Atribusi wajib tampil: *"Based on OWASP ASVS
   5.0.0 (CC BY-SA 4.0)"*. Opsi Bahasa Indonesia tersedia
   (`5.0/docs_id`) — SEC-4 memutuskan memakai EN saja atau EN+ID
   berdasarkan ukuran bundle dan kebutuhan UI, dengan bukti.
   Status checklist di `localStorage` diizinkan eksplisit oleh
   guardrail konsep §1.B.2 (status Pass/Fail/N-A saja, TIDAK PERNAH
   isi input pengguna). Verifikasi di SEC-4: jumlah item hasil impor
   harus 345 (17 bab V1–V17) — bila tidak cocok, STOP dan laporkan.
8. **CSP digabung, bukan diganti.** Tidak ada origin eksternal baru:
   `csp_evaluator` dan `@jridgewell/trace-mapping` di-bundle dari npm
   sebagai chunk ESM lazy (dynamic import Vite, same-origin) — bukan
   CDN. `public/_headers` tetap tanpa origin eksternal di
   `connect-src` (`'self' blob: data:` sesuai konsep §1.B.3).
   Seluruh 20 tool tunduk pada smoke 0 permintaan keluar.
9. **Kontrak & komponen bersama mengikuti konsep §6–§7 apa adanya:**
   `src/lib/sec-pipeline/types.ts` (`SecSeverity`,
   `SecurityFinding`, `SecAuditReport`, `SecJobRequest`), 2 worker
   khusus (`sec-lite-worker.ts` glue `wasm_exec_tinygo.js`,
   `sec-core-worker.ts` glue `wasm_exec_go.js` — JANGAN campur),
   `src/components/security/` (`AuditScoreCard`, `FindingsList`,
   `ExportReportBar` — .astro + TS, delta 2). Aturan Safe Evidence
   Rendering mengikat: **zero `innerHTML` pada temuan** (render
   sebagai text node ter-escape), nilai rahasia **tersamar secara
   default** dengan tombol tampil per baris, ekspor laporan lokal
   JSON/Markdown/CSV di tiap tool. Larangan logging input mengikat:
   kode produksi dilarang `console.log` isi input, dan dilarang
   menyimpan isi input ke `localStorage` (pengecualian satu-satunya:
   status checklist ASVS, delta 7).
10. **Toolchain & gotcha build carry-over dari Kategori 3.**
    Toolchain terpasang cocok dengan konsep (Go 1.27.4, TinyGo
    0.45.0 — tidak ada selisih versi seperti Kategori 3 delta 3).
    Resep wasm-opt mengikat: Go build `-trimpath
    -ldflags="-s -w"`, lalu `wasm-opt -Os` dengan flags eksplisit
    repo; **JANGAN PERNAH `--all-features`** (merusak wasm Go).
    `GOTMPDIR="$HOME/.cache/go-tmp"` wajib sebelum perintah Go yang
    menyentuh modul besar (`/tmp` VM hanya 512 MB tmpfs — Kategori 3
    delta 15). Gerbang diassert di `scripts/build-wasm.mjs`:
    `gateMiB` mentah di `wasm/tools/sec-lite/tool.json` dan
    `wasm/tools/sec-core/tool.json` (`"domain": true` agar masuk
    `wasm-manifest.json` ber-hash) + asersi Brotli untuk sec-lite
    (target ≤450 KB, keras ≤550 KB) seperti Kategori 3 delta 5.
11. **Disiplin verifikasi versi & API.** Versi diverifikasi ulang di
    awal tiap sprint (`go list -m -versions` / `npm view`) sebelum
    masuk `wasm/go.mod` / `package.json`. Tanda tangan API dibaca
    dari source modul yang terunduh sebelum dipakai (item terbuka:
    `go-cvss`, `cyclonedx-go`, `spdx/tools-golang`). Item TIDAK
    TERVERIFIKASI di atas tidak boleh dikutip sebagai fakta di code,
    UI, maupun commit message.
12. **Deploy tetap per milestone (persetujuan Aris), bukan per
    sprint.** Tidak ada push/deploy di tahap perencanaan ini.
13. **Nuansa ML-DSA & fix x509 (terverifikasi).** Go 1.27.4 me-rollback
    ML-DSA dari TLS handshake (`signature_algorithms_cert`,
    middlebox compat) — #162 TIDAK BOLEH mengklaim ML-DSA dipakai di
    TLS handshake; inspeksi sertifikat ML-DSA via `crypto/mldsa` +
    `crypto/x509` tidak terpengaruh. Fix `crypto/x509` Okt 2026
    adalah denylist 8 intermediate eMudhra (CVE-2026-111943 /
    GO-2026-6809) yang mendarat di 1.27.3 dan termasuk di 1.27.4 —
    jangan tulis di UI bahwa fix itu berasal dari 1.27.4.
14. **Tumpang tindih dengan Kategori 4 (terbuka, keputusan pemilik).**
    Kategori 4 master plan ("Kriptografi, Keamanan & Privasi",
    #56–#70, masih plan) berisi #67 "X.509 SSL Certificate & CSR
    Decoder" dan #70 "CSP Header Builder" yang bertema sama dengan
    #162 dan #151/#152 di kategori ini. Kategori 12 TIDAK menggantikan
    Kategori 4. Saat konsep Kategori 4 tiba, pemilik memutuskan
    apakah #67/#70 duplikat, pelengkap, atau digabung — dicatat di
    sini sebagai keputusan terbuka, bukan diputuskan sepihak saat
    sprint.

## Sembilan jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §3) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | DMARCbis RFC 9989: `pct`/`rf`/`ri` historic, `np`/`psd`/`t` baru, `v=DMARC1` tetap; terminologi §3.2 (Monitoring Mode / Enforcement) | Tes §8 #163: `v=DMARC1; p=reject; pct=50;` → warning depresiasi; `p=quarantine; t=y; np=reject;` lolos penuh; SPF >10 lookup → error RFC 7208 |
| 2 | ASVS 5.0.0: 17 bab V1–V17 (bukan 14 bab 4.0.3); ID huruf kecil `v` (`v5.0.0-1.2.5`); atribusi CC BY-SA 4.0 | Tes SEC-4: impor dataset = 345 item, 17 bab; atribusi tampil di UI; ID format dicek di ekspor |
| 3 | `X-XSS-Protection` JANGAN dipenalti bila absen/0; nilai `1`/`1; mode=block` → WARNING (deprecated); nilai CORP/COOP/COEP, Permissions-Policy, Referrer-Policy, `nosniff`, HSTS, CSP; deteksi `Server`/`X-Powered-By` | Tes §8 #151: tanpa `X-XSS-Protection` → PASS/INFO; `1; mode=block` → warning; `Server: nginx/1.24.0` → temuan fingerprinting |
| 4 | JANGAN impor `gitleaks` utuh (>7 MB, gagal TinyGo) → engine RE2 sendiri + `rules.json` `//go:embed` + entropi Shannon + allowlist contoh + masked default | Tes §8 #157: token sintetis `AKIA…`/`ghp_…`/PEM terdeteksi; `YOUR_API_KEY_HERE` diabaikan; ambang entropi tervalidasi |
| 5 | JANGAN impor `moby/buildkit` → Dockerfile Lexer murni <250 baris Go (komentar, `\`-continuation, directives, multi-stage, USER/ENV/ARG/ADD/COPY/EXPOSE/RUN/HEALTHCHECK) | Tes #170: multi-stage + `USER root` + tag `:latest` + `privileged: true` + `ADD` URL terdeteksi dengan baris/kolom benar |
| 6 | Anti-decompression bomb: #164 `flate` + `io.LimitReader` 2 MB + tolak `<!DOCTYPE`/`<!ENTITY`; #153 HAR streaming `jsontext.Decoder`, skip `response.content.text` / batas 512 KB per entri | Tes §8 #164: flate bomb (>2 MB terdekompresi) dihentikan aman; `<!DOCTYPE … [<!ENTITY …>]>` ditolak; Tes #153: HAR 20–150 MB tidak OOM |
| 7 | Go 1.27.4 `crypto/x509` + `crypto/mldsa` (ML-DSA-44/65/87, FIPS 204); penalti RSA <2048 bit, MD5/SHA-1, tanpa SAN, rantai terbalik/intermediate tak cocok; tampilkan NotBefore/NotAfter UTC & WIB; kedaluwarsa <30 hari → Warning | Tes §8 #162: self-signed kedaluwarsa, RSA 1024 bit (gagal/high), rantai terbalik, Ed25519/ML-DSA-65 lulus |
| 8 | SPDX 3.0: `tools-golang` v0.5.7 hanya 2.1–2.3; SPDX 3.0 di `v0.6.0-rc4` (pra-rilis) → CycloneDX `cyclonedx-go` v0.12.0 + parser JSON-LD kustom ~120 baris (deteksi `@context` `spdx.org/rdf/3.`, ekstrak `@graph` `software_Package`) | Tes #159: dokumen CycloneDX 1.4–1.7 JSON/XML + SPDX 2.3 + SPDX 3.0 JSON-LD terurai; JANGAN pin `v0.6.0-rc4` |
| 9 | CVSS v4.0: JANGAN tulis ulang rumus (6 MacroVector Equivalence Classes + lookup FIRST) → `pandatix/go-cvss/40` v0.6.4 (`ParseVector`, `Score`, `Nomenclature`, `Rating`, `Set`, `Vector`) | Tes §8 #167: vektor uji resmi FIRST.org → skor + nomenklatur 100% identik |

## Urutan eksekusi (dari konsep §9)

- **Sprint SEC-1:** fondasi sec-lite (TinyGo 0.45.0) — `secmodel` +
  `sec-lite-worker.ts` + `sec-pipeline` (types/client) +
  `AuditScoreCard` + `FindingsList` + `ExportReportBar` (.astro +
  TS) + gerbang ukuran Brotli (delta 10) — plus #151 HTTP Headers,
  #152 CSP Evaluator (Tier-3 JS), #154 Set-Cookie, #155 CORS,
  #156 SRI Hash. Gerbang: `go test` + `tinygo test` handler sprint
  ini, build hijau, sec-lite Brotli ≤450 KB target (keras 550 KB),
  smoke browser per alat.
- **Sprint SEC-2:** #157 Secret Scanner (RE2 + Shannon), #161 Log
  PII Redactor, #163 SPF/DMARC/DKIM/MTA-STS, #166 `security.txt`,
  #169 Web Server Config Auditor, #170 Dockerfile/Compose Auditor
  (sec-lite).
- **Sprint SEC-3:** **probe ukuran sec-core DULU (delta 5)** — lalu
  fondasi sec-core (Go 1.27.4) + #153 HAR Auditor, #158 JS Bundle &
  Source Map Inspector (Tier-3 JS + sec-lite), #159 SBOM Auditor,
  #160 Lockfile Hygiene Inspector, #162 X.509/PEM Chain Auditor,
  #164 SAML 2.0 XML Inspector. Gerbang: sec-core mentah < 16 MiB
  (bila lewat, STOP + eskalasi — jangan naikkan gerbang sendiri).
- **Sprint SEC-4:** #165 OAuth 2.0/OIDC & PKCE Inspector (Tier-3
  JS WebCrypto), #167 CVSS v4.0 Calculator (`go-cvss` v0.6.4),
  #168 OWASP ASVS 5.0.0 Interactive Checklist (dataset impor
  build-time, 345 item — delta 7).

## Hal terbuka sebelum Sprint SEC-1

1. **Keputusan pemilik yang tertunda:** (a) ganti nama master plan —
   SELESAI 2026-12-06: diganti nama menjadi `MASTER-171-TOOLS.md`
   (delta 4); (b) konfirmasi
   gerbang sec-core <16 MiB vs <18 MiB (diskrepansi konsep §4 vs
   §8 — gerbang kerja memakai yang ketat, 16 MiB); (c) tumpang
   tindih Kategori 4 #67/#70 vs #162/#151/#152 (delta 14 —
   diputuskan saat konsep Kategori 4 tiba, bukan blocker SEC-1).
2. **Perlu dikonfirmasi saat sprint berjalan (bukan blocker):**
   tanda tangan API `pandatix/go-cvss`, `cyclonedx-go` v0.12.0,
   dan `spdx/tools-golang` v0.5.7 dari source modul yang terunduh
   (item TIDAK TERVERIFIKASI di atas); kolom-kolom CSV ASVS resmi
   saat SEC-4 mengimpor dataset.
3. **Tidak ada blocker teknis untuk SEC-1.** Semua yang dibutuhkan
   SEC-1 sudah terverifikasi di atas; probe sec-core (delta 5)
   baru relevan di SEC-3.
