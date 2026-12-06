# LokalKit — Spesifikasi Produksi Kategori 12: Defensive Security Audit & AppSec (20 Tools)

**Status Riset & Verifikasi:** Desember 2026 (*Zero-Assumption Specification*)  
**Model Eksekusi:** 100% Pasif, Defensif, *Non-Attacking*, & *Client-Side Offline Artifact Auditor*  
**Fungsi Dokumen:** *Single Source of Truth* dan panduan anti-halusinasi bagi AI coding agent untuk membangun 20 alat audit keamanan (#151–#170) di atas **Astro 7.4+**, **Go 1.27.4**, **TinyGo v0.45.0**, dan **Cloudflare Workers Static Assets**.

---

## 1. Posisi Produk, Batasan Realitas Teknis & Prinsip Non-Attacking

Kategori ini bukan alat *pentesting* ofensif (*active exploitation*), melainkan **Defensive Security Posture & Artifact Auditor**. Nilai jual utamanya adalah **privasi absolut**: tim *developer* dan *security engineer* dapat mengaudit artefak produksi yang sangat sensitif (`.har`, `.env`, *log*, sertifikat `.pem`, *token* SAML, konfigurasi Nginx/Docker, *lockfile*, SBOM) secara instan tanpa mengunggah satu byte pun ke server pihak ketiga.

### A. Empat Fakta Teknis Keras yang Mengunci Arsitektur (Per Des 2026)

| Batasan Teknis | Fakta Terverifikasi (Des 2026) | Keputusan Arsitektur Wajib |
| :--- | :--- | :--- |
| **Browser SOP & CORS** | Browser memblokir JS/Wasm membaca *HTTP response headers* (`CSP`, `HSTS`, `Set-Cookie`) atau isi respons dari domain pihak ketiga tanpa izin CORS eksplisit. | Tidak ada kotak *"masukkan URL lalu pindai langsung dari browser"*. Input berupa artefak lokal (`curl -I`, `.har`, *header text*, berkas konfigurasi). |
| **Nol Raw TCP / TLS / DNS di Browser** | Web Platform tidak menyediakan *raw socket* untuk *TLS handshake* atau kueri DNS langsung (DoH ke pihak ketiga melanggar CSP `connect-src 'self'`). | Audit sertifikat TLS/CSR dan kebijakan DNS (SPF/DMARC/DKIM) bekerja terhadap berkas `.pem`/`.csr` dan teks *TXT record* lokal. |
| **Batasan Cloudflare Workers Free** | Jika menambah *backend live fetcher*: kuota gratis hanya $100.000\text{ request/hari}$ (melebihi batas memicu **Error 1027**), CPU $10\text{ ms/request}$, dan maks $50$ *subrequest*. | **Model A (100% Client-Side)** menjadi satu-satunya arsitektur inti agar bebas biaya, bebas *rate-limit*, dan *unlimited static bandwidth*. |
| **Keterbatasan `cloudflare:sockets` & Risiko SSRF** | `fetch()` dan `cloudflare:sockets` di Cloudflare Workers tidak mengekspos rantai sertifikat X.509 *peer*, serta memblokir koneksi ke rentang IP Cloudflare sendiri. Selain itu, *live URL fetcher* berisiko menjadi vektor **SSRF** dan proksi terbuka. | Dilarang mencampur *live scanner* ke dalam *origin* utama LokalKit. Jika suatu saat dibangun *passive live header checker* di fase lanjut, wajib dipisah ke subdomain terpisah dengan proteksi anti-SSRF + Turnstile. |

### B. Garis Merah Etika & Hukum (*Non-Attacking Guardrails*)
1.  **Nol Fitur Ofensif:** Dilarang keras membuat *SQLi/XSS/SSRF payload generator*, *fuzzer*, *directory/subdomain bruteforcer*, *credential stuffer*, atau *port scanner*.
2.  **Nol Telemetri & Nol Logging Input:** Karena pengguna akan memasukkan kredensial asli (`.env`, `.har`, SAML, kunci publik/sertifikat), kode produksi dilarang keras mencetak isi input ke `console.log`, `localStorage` (kecuali status checklist ASVS yang diaktifkan pengguna), atau analitik mana pun.
3.  **Zero-Upload Terverifikasi:** Seluruh 20 alat tunduk pada header CSP `connect-src 'self' blob: data:;` — nol permintaan keluar di tab *Network*.

---

## 2. Standar Keamanan & Pustaka Terverifikasi (Per Desember 2026)

Seluruh standar, RFC, dan versi pustaka di bawah ini telah diverifikasi terhadap rilis terbaru per **Desember 2026**:

### A. Standar & Spesifikasi Acuan Resmi

| Standar / RFC | Versi / Nomor Resmi | Tanggal & Status (Des 2026) | Perubahan Kritis yang Wajib Diikuti |
| :--- | :--- | :--- | :--- |
| **OWASP Top 10** | **OWASP Top 10:2025** | Rilis aktif terbaru | `A01` Broken Access Control *(menyerap SSRF)*, `A02` Security Misconfiguration *(naik #5 $\rightarrow$ #2)*, `A03` Software Supply Chain Failures *(naik #6 $\rightarrow$ #3)*, `A04` Cryptographic Failures *(kesiapan PQC 2030)*, `A05` Injection, `A06` Insecure Design, `A07` Authentication Failures, `A08` Software/Data Integrity Failures, `A09` Security Logging & Alerting Failures, `A10` Mishandling of Exceptional Conditions *(baru)*. |
| **OWASP ASVS** | **ASVS `5.0.0`** | Rilis 30 Mei 2025 (stabil, aktif 2026) | **17 bab (`V1`–`V17`), $345$ persyaratan** across Level `L1`/`L2`/`L3`. Format ID wajib huruf kecil `v` (mis. `v5.0.0-1.2.5`). Lisensi **CC BY-SA 4.0** (tersedia terjemahan resmi Bahasa Indonesia). |
| **DMARC (DMARCbis)** | **RFC 9989, RFC 9990, RFC 9991** | **Rilis Mei 2026** (*Proposed Standard / Standards Track*) | **Menggantikan RFC 7489 & RFC 9091.** Versi tetap `v=DMARC1`. Tag **`pct`, `rf`, `ri` resmi dihapus/historic**. Tag baru opsional: **`np`**, **`psd`**, **`t`**. *DNS Tree Walk* menggantikan *Public Suffix List*. |
| **SPF / DKIM / MTA-STS** | **RFC 7208 / RFC 6376 / RFC 8461** | Standar aktif | Batas keras $10\text{ DNS lookup}$ pada SPF; rekomendasi kunci RSA DKIM $\ge 2048\text{ bit}$ atau Ed25519. |
| **`security.txt`** | **RFC 9116** | Standar aktif | Wajib memiliki `Contact` dan `Expires` (format RFC 3339, maks $< 1\text{ tahun}$ ke depan); dukungan deteksi tanda tangan PGP (`-----BEGIN PGP SIGNED MESSAGE-----`). |
| **CVSS** | **FIRST CVSS v4.0** | Standar aktif (NVD & CNA 2026) | Mendukung 4 kelompok metrik (*Base, Threat, Environmental, Supplemental*) dan nomenklatur resmi (`CVSS-B`, `CVSS-BT`, `CVSS-BE`, `CVSS-BTE`). |
| **SBOM** | **CycloneDX `1.7`** & **SPDX `2.3` / `3.0`** | Standar aktif 2026 | Mendukung JSON/XML CycloneDX hingga 1.7 serta SPDX 2.3 (JSON/Tag-Value) & 3.0 (JSON-LD). |

### B. Stack Pustaka Go & JavaScript Terverifikasi (Des 2026)

| Komponen | Paket / Runtime | Versi Terverifikasi | Lisensi | Peran Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Go Wasm (Standar)** | Go (`GOOS=js GOARCH=wasm`) | **`Go 1.27.4`** *(rilis 10 Nov 2026)* | BSD-3 | Kompilasi `sec-core.wasm` (mencakup *security fix* `crypto/x509` Okt 2026 & `crypto/mldsa` FIPS 204) |
| **TinyGo Wasm (Ringan)** | TinyGo (`-target wasm`) | **`v0.45.0`** *(rilis 2 Des 2026)* | BSD-3 | Kompilasi `sec-lite.wasm` (RE2 linear $O(n)$, refleksi lengkap, ukuran kecil) |
| **CVSS v4.0 / 3.1 / 2.0 (Go)** | `github.com/pandatix/go-cvss` | **`v0.6.4`** *(20 Agt 2026)* | MIT | Terdaftar resmi di `FIRSTdotorg/cvss-resources`; hanya 5 import stdlib, $1\text{ alloc/op}$, *differential-fuzzed* (#167) |
| **CycloneDX SBOM (Go)** | `github.com/CycloneDX/cyclonedx-go` | **`v0.12.0`** *(22 Agt 2026)* | Apache-2.0 | Parser penuh CycloneDX 1.4–1.7 JSON & XML (#159) |
| **SPDX SBOM (Go)** | `github.com/spdx/tools-golang` | **`v0.5.7`** *(stabil Jan 2026)* | Apache-2.0 | Parser stabil SPDX 2.1–2.3 + pembaca JSON-LD ringan khusus SPDX 3.0 (#159) |
| **CSP Evaluator (JS)** | `csp_evaluator` *(Google)* | **`1.1.8`** *(26 Mei 2026)* | Apache-2.0 | Evaluator resmi CSP + database *allowlist bypass* JSONP/Angular bawaan (#152) |
| **Source Map Tracer (JS)** | `@jridgewell/trace-mapping` | **`0.3.31`** *(0 CVE)* | MIT | Pembaca `.js.map` super hemat RAM tanpa Wasm tambahan (#158) |

---

## 3. Sembilan Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang berbekal data pelatihan 2023–2025 **sangat rawan berhalusinasi** pada 9 titik berikut di domain keamanan. Semua aturan ini berstatus **wajib dipatuhi**:

### Jebakan 1: DMARCbis Sudah Terbit sebagai RFC 9989 (Mei 2026) — Jangan Pakai Aturan RFC 7489 Lama!
*   **Kesalahan klasik AI agent:** Menyarankan tag `pct=10` untuk *rollout* bertahap, atau menandai tag `np=`, `psd=`, `t=` sebagai "tag tidak dikenal".
*   **Aturan wajib (#163):**
    1.  Versi record tetap `v=DMARC1` (jangan pernah menerima atau menghasilkan `v=DMARC2`).
    2.  Jika record mengandung **`pct=`**, **`rf=`**, atau **`ri=`**, tampilkan **peringatan *Deprecation (RFC 9989)*** bahwa tag tersebut berstatus *historic/removed* sejak Mei 2026, dan sarankan penggantian `pct` ke **`t=y`** (*explicit test mode*).
    3.  Dukung validasi penuh tag baru RFC 9989: `np=` (`none|quarantine|reject` untuk *non-existent subdomains*), `psd=` (`y|n|u` untuk *Public Suffix Domain*), dan `t=` (`y|n`).
    4.  Gunakan terminologi formal RFC 9989 §3.2 di laporan UI (*Monitoring Mode* untuk `p=none`, *Enforcement* untuk `p=quarantine`/`p=reject`).

### Jebakan 2: Penomoran OWASP ASVS 5.0.0 Berbeda Total dari 4.0.3!
*   **Kesalahan klasik AI agent:** Menulis 14 bab ala ASVS 4.0.3 (`V1 Architecture`, `V2 Authentication`, `V3 Session Management`).
*   **Aturan wajib (#168):** ASVS 5.0.0 memiliki tepat **17 bab (`V1`–`V17`)**:
    *   `V1` Encoding & Sanitization · `V2` Validation & Business Logic · `V3` Web Frontend Security · `V4` API & Web Service · `V5` File Handling · `V6` Authentication · `V7` Session Management · `V8` Authorization · **`V9` Self-Contained Tokens** · **`V10` OAuth & OIDC** · `V11` Cryptography · `V12` Secure Communication · `V13` Configuration · `V14` Data Protection · `V15` Secure Coding & Architecture · `V16` Security Logging & Error Handling · **`V17` WebRTC**.
*   **Kepatuhan Lisensi CC BY-SA 4.0:** Jangan menempelkan teks persyaratan OWASP mentah secara sembarangan tanpa atribusi. Impor berkas CSV resmi ASVS 5.0.0 (termasuk opsi bahasa Indonesia) saat *build* dengan atribusi eksplisit *"Based on OWASP ASVS 5.0.0 (CC BY-SA 4.0)"*.

### Jebakan 3: Jangan Pernah Memberi Penalti karena Tidak Ada `X-XSS-Protection`!
*   **Kesalahan klasik AI agent:** Mengurangi nilai situs yang tidak mengirim `X-XSS-Protection: 1; mode=block`.
*   **Aturan wajib (#151):** Baik **MDN HTTP Observatory** maupun **OWASP HTTP Headers Cheat Sheet** telah menghapus/mendeprekasi `X-XSS-Protection` karena *XSS auditor* browser lawas justru bisa memicu XSS baru.
    *   Jika `X-XSS-Protection` tidak ada atau bernilai `0` $\rightarrow$ status **PASS / INFO**.
    *   Jika bernilai `1` atau `1; mode=block` $\rightarrow$ tampilkan **WARNING** (*deprecated header*).
    *   Sertakan penilaian **`Cross-Origin-Resource-Policy` (CORP)**, **`Cross-Origin-Opener-Policy` (COOP)**, **`Cross-Origin-Embedder-Policy` (COEP)**, **`Permissions-Policy`**, **`Referrer-Policy`** (rekomendasi eksplisit `strict-origin-when-cross-origin`), **`X-Content-Type-Options: nosniff`**, **`HSTS`**, dan **`CSP`**.
    *   Deteksi kebocoran versi pada `Server` (pola `nginx/1.x.y`, `Apache/2.x`) dan keberadaan `X-Powered-By` (pola `PHP/x.y`, `Express`).

### Jebakan 4: Jangan Impor Full Modul `gitleaks/gitleaks` ke WebAssembly!
*   `gitleaks/gitleaks` (`v8.30.1`, Mar 2026) adalah aplikasi CLI penuh yang menarik *git wrapper*, *archive extractor*, *cobra*, *viper*, dan puluhan dependensi sistem berkas — membengkak $> 7\text{ MB}$ dan gagal dikompilasi di TinyGo.
*   **Aturan wajib (#157):** Bangun *engine* pemindai kredensial ringan khusus di `wasm/pkg/seclite/secrets.go` dengan:
    1.  Kumpulan aturan terkurasi ($60+$ pola layanan umum: AWS, GCP, Azure, GitHub/GitLab PAT, Stripe, Slack, OpenAI/Anthropic, Private Key PEM, JWT, URI Postgres/Mongo/Redis) disimpan dalam `rules.json` dan ditanam via `//go:embed`.
    2.  Kompilasi aturan memakai **Go `regexp` (RE2)** sehingga kompleksitas terjamin linear $O(n)$ (100% kebal ReDoS).
    3.  Filter *false-positive* berbasis **Entropi Shannon** ($H(X) = -\sum p(x_i)\log_2 p(x_i)$) + *allowlist* kata contoh (`EXAMPLE`, `YOUR_API_KEY`, `changeme`, `xxxx`).
    4.  Selalu tampilkan hasil temuan dalam kondisi **tersamar secara default** (mis. `ghp_ab****89ef`) dengan tombol *"Tampilkan"* agar aman saat *screen sharing*.

### Jebakan 5: Jangan Impor `moby/buildkit` untuk Parser Dockerfile (#170)!
*   Paket `github.com/moby/buildkit/frontend/dockerfile/parser` menarik pohon dependensi besar (containerd, protobuf, gRPC) yang membuat biner `.wasm` membengkak drastis.
*   **Aturan wajib (#170):** Tulis **Dockerfile Lexical Parser** murni berkapasitas $< 250$ baris Go di `wasm/pkg/seclite/dockerfile.go` yang menangani komentar `#`, penyambungan baris `\\\n`, *parser directives* (`# escape=...`), *multi-stage builds* (`FROM ... AS stage`), dan instruksi `USER`, `ENV`, `ARG`, `ADD`, `COPY`, `EXPOSE`, `RUN`, `HEALTHCHECK`.

### Jebakan 6: Proteksi Memori & Anti-Decompression Bomb pada #164 SAML 2.0 & #153 HAR
1.  **#164 SAML 2.0 (`SAMLRequest` menggunakan HTTP-Redirect binding: URL-decode $\rightarrow$ Base64 $\rightarrow$ Raw `compress/flate`):**
    *   File *deflate* $10\text{ KB}$ bisa mengembang menjadi $1\text{ GB}$ (*Zip/Flate Bomb*) dan men-*crash* tab browser.
    *   **Wajib** bungkus `flate.NewReader` dengan `io.LimitReader(r, 2*1024*1024)` (batas keras $2\text{ MB}$ XML hasil dekompresi).
    *   Go stdlib `encoding/xml` secara *default* **tidak memperluas entitas eksternal (aman dari XXE)**, tetapi tetap wajib menolak deklarasi `<!DOCTYPE` / `<!ENTITY` (*Entity Expansion / Billion Laughs*) dengan memeriksa token `xml.Directive`.
2.  **#153 HAR File Auditor:**
    *   File `.har` hasil rekaman web modern sering berukuran $20\text{--}150\text{ MB}$ karena berisi `response.content.text` (gambar Base64 & bundel JS).
    *   **Wajib** gunakan *streaming JSON decoder* (`encoding/json/jsontext.Decoder` Go 1.27) untuk melewati (*skip*) field `response.content.text` yang tidak diperlukan audit *header/cookie/URL*, atau batasi inspeksi body teks maksimal $512\text{ KB}$ per entri agar tidak OOM di browser.

### Jebakan 7: `crypto/x509` Go 1.27.4 & Kesiapan Pasca-Kuantum (#162)
*   **Go 1.27.4** membawa perbaikan keamanan `crypto/x509` (dari 1.27.3) serta dukungan native **`crypto/mldsa`** (`ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87` — FIPS 204) di dalam `crypto/x509`.
*   Pada tool **#162 X.509 / PEM & Chain Auditor**, periksa dan tandai secara eksplisit:
    *   Status *Post-Quantum Readiness* (mendukung inspeksi sertifikat `ML-DSA`, `Ed25519`, `ECDSA P-256/P-384`, `RSA`).
    *   Penalti keras untuk kunci RSA $< 2048\text{ bit}$, algoritma tanda tangan `MD5`/`SHA-1`, sertifikat tanpa SAN (*Common Name only*, sudah ditolak browser modern), dan rantai sertifikat (*fullchain*) yang urutannya terbalik atau *intermediate* tidak cocok (`cert.CheckSignatureFrom(issuer)`).
    *   **Catatan validasi waktu:** Karena jam sistem pengguna bisa berbeda, tampilkan `NotBefore`/`NotAfter` dalam UTC & WIB sekaligus, serta tandai kedaluwarsa $< 30\text{ hari}$ sebagai *Warning*.

### Jebakan 8: SBOM SPDX 3.0 vs 2.3 (`tools-golang` Status Des 2026) (#159)
*   Per Desember 2026, `github.com/spdx/tools-golang` **`v0.5.7`** adalah rilis stabil terbaru untuk **SPDX 2.1–2.3**, sedangkan dukungan **SPDX 3.0** masih berada pada pra-rilis **`v0.6.0-rc4`**.
*   **Aturan wajib (#159):**
    *   Gunakan `github.com/CycloneDX/cyclonedx-go` **`v0.12.0`** untuk seluruh dokumen CycloneDX (`1.4`–`1.7`, JSON & XML).
    *   Gunakan `github.com/spdx/tools-golang` **`v0.5.7`** untuk SPDX `2.1`–`2.3` (JSON & Tag-Value).
    *   Tambahkan *lightweight JSON-LD parser* kustom ($\approx 120$ baris Go) untuk membaca format **SPDX 3.0** (deteksi `"@context"` mengandung `spdx.org/rdf/3.` dan ekstrak elemen `"@graph"` bertipe `software_Package`) agar tidak bergantung pada versi `rc` pra-rilis.

### Jebakan 9: Batasan Teknis CVSS v4.0 (`go-cvss` `v0.6.4`) (#167)
*   Rumus CVSS v4.0 jauh lebih kompleks dari v3.1 (menggunakan 6 *MacroVector Equivalence Classes* dan tabel interpolasi *lookup* resmi FIRST). **Dilarang keras menulis ulang rumus CVSS v4.0 dari nol** (AI agent hampir selalu salah pada tabel *lookup* & *rounding*).
*   Gunakan **`github.com/pandatix/go-cvss/40` (`v0.6.4`)** di `sec-lite.wasm` (juga otomatis memberi dukungan CVSS 3.1/3.0/2.0 di modul yang sama untuk fitur *Vector Converter/Inspector*). API terverifikasi: `gocvss40.ParseVector(vec)`, `c.Score()`, `c.Nomenclature()`, `gocvss40.Rating(score)`, `c.Set(abv, val)`, `c.Vector()`.

---

## 4. Arsitektur Bundling 3-Tier Kategori 12

Menjaga halaman tetap ringan dengan memisahkan parser ringan (TinyGo) dari parser biner/XML/SBOM kompleks (Go 1.27.4) dan pustaka JS khusus:

1.  **Tier 1 — `sec-lite.<hash>.wasm` (TinyGo `v0.45.0`, target $\le 450\text{ KB}$ Brotli):**
    *   Menggunakan `wasm_exec_tinygo.js` di `sec-lite-worker.ts`.
    *   Menangani 12 alat berbasis teks, konfigurasi, RE2, dan CVSS: **#151 HTTP Headers**, **#154 Set-Cookie**, **#155 CORS Simulator**, **#156 SRI Hash**, **#157 Secret Scanner (RE2 + Shannon)**, **#161 Log PII Redactor**, **#163 SPF/DMARC/DKIM/MTA-STS**, **#166 `security.txt`**, **#167 CVSS v4.0 (`go-cvss v0.6.4`)**, **#169 Web Server Config (`nginx.conf`/`_headers`/`vercel.json`)**, dan **#170 Dockerfile/Compose Auditor**.
2.  **Tier 2 — `sec-core.<hash>.wasm` (Go `1.27.4` standar, target $\le 3.0\text{ MB}$ Brotli / $< 16\text{ MiB}$ mentah):**
    *   Menggunakan `wasm_exec_go.js` di `sec-core-worker.ts` (*strict lazy-load*).
    *   Menangani 5 alat berat yang butuh `crypto/x509`, `encoding/xml`, `cyclonedx-go`, `spdx`, atau *streaming* berkas besar: **#153 HAR Security Auditor**, **#159 SBOM Auditor**, **#160 Lockfile Hygiene Inspector**, **#162 X.509/PEM Chain Auditor**, dan **#164 SAML 2.0 XML Inspector**.
3.  **Tier 3 — Dedicated Lazy ESM JS Modules (0 KB di halaman lain):**
    *   **#152 CSP Evaluator:** `csp_evaluator` (`1.1.8`, Google official) dijalankan di Worker ringan + UI rekomendasi perbaikan.
    *   **#158 JS Bundle & Source Map Inspector:** `@jridgewell/trace-mapping` (`0.3.31`) + pemanggilan *secret scanner* `sec-lite.wasm` pada berkas sumber yang diekstrak.
    *   **#165 OAuth 2.0 / OIDC & PKCE Inspector:** Native `URL`, `URLSearchParams`, dan `crypto.subtle.digest('SHA-256', ...)` (Web Crypto API).
    *   **#168 OWASP ASVS 5.0.0 Interactive Checklist:** Dataset JSON hasil *build* dari CSV resmi ASVS 5.0.0 (CC BY-SA 4.0) + penyimpanan lokal `localStorage`/IndexedDB + ekspor CSV/JSON/Markdown.

---

## 5. Matriks Spesifikasi Detail 20 Tools (#151–#170)

| \# | Slug & Nama Tool | Tier & Engine | Paket / Standar Inti | Pola UI Workspace | Output Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 151 | `http-headers-auditor` **HTTP Security Headers Auditor & Grader** | Tier 1 (`TinyGo` `sec-lite`) | MDN HTTP Observatory + OWASP Secure Headers | Dual-Pane + Score Card (`A+`–`F`) | Nilai, daftar temuan, cuplikan fix (`_headers`/Nginx) |
| 152 | `csp-evaluator` **CSP Evaluator & Bypass Checker** | Tier 3 (`JS` Worker) | `csp_evaluator` `1.1.8` (Google) | Dual-Pane + Directive Tree | Peringatan *bypass* (JSONP/Angular/`unsafe-inline`) + saran *nonce* |
| 153 | `har-security-auditor` **HAR File Security & Secret Auditor** | Tier 2 (`Go 1.27` `sec-core`) | `encoding/json/jsontext` streaming + RE2 rules | Drop & Queue + Findings Table | Kebocoran token di URL/header, *cookie flags*, *mixed content*, domain 3rd-party |
| 154 | `cookie-flag-auditor` **Set-Cookie Security Flag Auditor** | Tier 1 (`TinyGo` `sec-lite`) | RFC 6265bis (`Secure`, `HttpOnly`, `SameSite`, `__Host-`, `__Secure-`) | Dual-Pane + Flag Matrix | Status tiap cookie + pelanggaran prefix `__Host-`/`__Secure-` |
| 155 | `cors-misconfig-checker` **CORS Simulator & Misconfig Checker** | Tier 1 (`TinyGo` `sec-lite`) | Fetch Spec CORS + OWASP A02:2025 | Structured Form + Verdict Card | Deteksi `ACAO: *`/refleksi + `ACAC: true`, `null` origin, absen `Vary: Origin` |
| 156 | `sri-hash-generator` **SRI Hash Generator & Verifier** | Tier 1 (`TinyGo` `sec-lite`) | `crypto/sha256`, `sha512` (SHA-256/384/512) + OWASP A08:2025 | Drop / Pipe + HTML Tag Copy | Tag `<script>`/`<link>` dengan `integrity="sha384-..." crossorigin="anonymous"` |
| 157 | `local-secret-scanner` **Local Secret & API Key Scanner** | Tier 1 (`TinyGo` `sec-lite`) | RE2 $O(n)$ + Entropi Shannon + `//go:embed rules.json` | Drop / CodePane + Masked Findings | Lokasi baris/kolom, skor entropi, jenis *secret*, tombol ekspor versi *redacted* |
| 158 | `sourcemap-exposure-inspector` **JS Bundle & Source Map Inspector** | Hybrid: Tier 3 (`JS`) + Tier 1 (`sec-lite`) | `@jridgewell/trace-mapping` `0.3.31` + `sec-lite` RE2 | Drop & File Tree Explorer | Daftar berkas sumber bocor, *endpoint* API internal, URL *staging*, *hardcoded secret* |
| 159 | `sbom-hygiene-auditor` **SBOM (CycloneDX & SPDX) Auditor** | Tier 2 (`Go 1.27` `sec-core`) | `cyclonedx-go v0.12.0` + `spdx/tools-golang v0.5.7` + SPDX 3.0 JSON-LD | Drop & Dependency Tree | Statistik komponen, lisensi *copyleft*/hilang, absen hash/PURL, ekspor CSV/JSON |
| 160 | `lockfile-hygiene-inspector` **Dependency Lockfile Hygiene Inspector** | Tier 2 (`Go 1.27` `sec-core`) | `jsontext` + `go.yaml.in/yaml/v4` + parser `go.sum`/`requirements.txt` | Drop & Findings Table | Registri non-resmi, URL Git tanpa *commit SHA*, duplikasi versi, absen *integrity* |
| 161 | `log-pii-redactor` **Log & Config PII / Secret Redactor** | Tier 1 (`TinyGo` `sec-lite`) | RE2 linear $O(n)$ + daftar pola kustom | Dual-Pane Live Pipe (Diff Preview) | Teks *log* tersanitasi (`[REDACTED_JWT]`, `[REDACTED_EMAIL]`, `[REDACTED_IP]`) |
| 162 | `x509-cert-auditor` **X.509 / PEM Certificate & Chain Auditor** | Tier 2 (`Go 1.27` `sec-core`) | Go 1.27.4 `crypto/x509` (termasuk `ML-DSA` FIPS 204) | Drop / Paste + Chain Visualizer | Validasi rantai, kekuatan kunci, SAN, masa berlaku, status kesiapan pasca-kuantum |
| 163 | `email-auth-auditor` **SPF, DMARC (RFC 9989), DKIM & MTA-STS Auditor** | Tier 1 (`TinyGo` `sec-lite`) | RFC 7208, **RFC 9989 (DMARCbis)**, RFC 6376, RFC 8461 | Structured Tabs + Policy Grader | Hitung *DNS lookup* SPF, peringatan tag *historic* `pct`/`rf`/`ri`, validasi `np`/`psd`/`t` |
| 164 | `saml-xml-inspector` **SAML 2.0 XML Decoder & Inspector** | Tier 2 (`Go 1.27` `sec-core`) | `compress/flate` (limit $2\text{ MB}$) + `encoding/xml` (blokir `DOCTYPE`) | Dual-Pane + Assertion Inspector | XML terformat, *Issuer*, *Audience*, *Conditions* waktu, status `<ds:Signature>` & *digest* |
| 165 | `oauth-pkce-inspector` **OAuth 2.0 / OIDC & PKCE Inspector** | Tier 3 (`JS` WebCrypto) | RFC 7636 (PKCE `S256`), OAuth 2.1 draft, OWASP ASVS V10 | Structured Inspector + Generator | Audit `state`/`nonce`/PKCE, peringatan *implicit grant*, generator `verifier` $\leftrightarrow$ `challenge` |
| 166 | `security-txt-tool` **`security.txt` (RFC 9116) Generator & Validator** | Tier 1 (`TinyGo` `sec-lite`) | RFC 9116 parser + validator tanggal RFC 3339 | Structured Form $\leftrightarrow$ Live Validator | File `/.well-known/security.txt` valid + status kedaluwarsa & tanda tangan PGP |
| 167 | `cvss-v4-calculator` **CVSS v4.0 Official Score & Vector Calculator** | Tier 1 (`TinyGo` `sec-lite`) | `github.com/pandatix/go-cvss` `v0.6.4` (`/40`, `/31`) | Structured Metric Selector | Skor $0.0\text{--}10.0$, *rating*, nomenklatur, string vektor dua arah, ringkasan Markdown |
| 168 | `owasp-asvs-checklist` **OWASP ASVS 5.0.0 Interactive Checklist** | Tier 3 (`JS` + LocalStorage) | OWASP ASVS `5.0.0` (17 bab `V1`–`V17`, 345 item, CC BY-SA 4.0) | Structured Checklist + Progress | Filter L1/L2/L3 & Bab, status `Pass/Fail/N-A`, catatan bukti, ekspor CSV/JSON/MD |
| 169 | `webserver-config-auditor` **Web Server & Edge Config Auditor** | Tier 1 (`TinyGo` `sec-lite`) | Custom Nginx / Cloudflare `_headers` / `vercel.json` parser | CodePane + Line Diagnostics | Deteksi `server_tokens`, TLS 1.0/1.1, `autoindex`, *path traversal* `alias`, *header* hilang |
| 170 | `dockerfile-hardening-auditor` **Dockerfile & Compose Hardening Auditor** | Tier 1 (`TinyGo` `sec-lite`) | Custom Dockerfile Lexer + YAML Compose checks (CIS Docker Bench) | CodePane + Line Diagnostics | Deteksi root `USER`, tag `:latest`, `privileged: true`, `ADD` URL, *secret* di `ENV`/`ARG` |

---

## 6. Kontrak Protokol Terstandar (TS $\leftrightarrow$ Go Wasm)

Agar seluruh 20 alat menghasilkan struktur laporan audit yang seragam (skor, tingkat keparahan, referensi standar OWASP/RFC, dan rekomendasi perbaikan), gunakan satu skema `SecurityFinding` baku di `src/lib/sec-pipeline/types.ts`:

```ts
export type SecSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info' | 'pass';

export interface SecurityFinding {
  id: string;                  // Contoh: "HDR-001", "DMARC-RFC9989-PCT", "SEC-AWS-KEY"
  title: string;
  severity: SecSeverity;
  standardRef?: string;        // Contoh: "OWASP A02:2025", "RFC 9989 §6.3", "ASVS v5.0.0-3.4.1"
  location?: {
    file?: string;
    line?: number;
    column?: number;
    field?: string;            // Contoh: header name, cookie name, JSON path
  };
  evidenceMasked?: string;     // WAJIB tersamar default untuk secret/token
  description: string;
  remediation: string;
  fixSnippet?: string;         // Contoh: baris konfigurasi siap salin
}

export interface SecAuditReport {
  tool: string;
  grade?: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  score?: number;              // 0 - 100 (atau 0.0 - 10.0 untuk CVSS)
  summary: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
    pass: number;
  };
  findings: SecurityFinding[];
  metadata?: Record<string, unknown>;
  elapsedMs: number;
}

export interface SecJobRequest {
  jobId: string;
  action: string;
  inputText?: string;
  files?: Array<{ name: string; buffer: ArrayBuffer }>; // Dikirim sebagai Transferable
  options: Record<string, unknown>;
}
```

### Aturan Keamanan UI Laporan (*Safe Evidence Rendering*)
1.  **Zero `innerHTML` pada Temuan:** Semua nilai `evidenceMasked`, `location`, `header value`, atau `URL` yang berasal dari file `.har`, SAML XML, atau kode pengguna **WAJIB** dirender sebagai teks murni (*escaped text node*), tidak pernah disisipkan sebagai HTML mentah (mencegah *Self-XSS* saat pengguna mengaudit artefak dari situs mencurigakan).
2.  **Default Redaction Toggle:** Pada alat #153 (HAR), #157 (Secret Scanner), dan #158 (Source Map), semua nilai rahasia ditampilkan tersamar (*masked*) secara *default*; pengguna harus mengeklik tombol eksplisit per baris jika ingin melihat nilai penuh.
3.  **Ekspor Laporan Siap Pakai:** Setiap alat audit menyediakan tombol standar **Ekspor Laporan** dalam 3 format lokal: **JSON** (untuk integrasi CI/CD), **Markdown** (siap tempel ke GitHub/GitLab Issue atau Jira), dan **CSV**.

---

## 7. Struktur Direktori Kategori 12

```text
project-root/
├── wasm/
│   ├── go.mod                              # go 1.27.4 + go-cvss v0.6.4 + cyclonedx-go v0.12.0 + spdx v0.5.7
│   ├── pkg/
│   │   ├── secmodel/
│   │   │   └── report.go                   # Struct SecurityFinding & SecAuditReport baku
│   │   ├── seclite/                        # 100% pure Go (TinyGo v0.45.0 compatible + go test -race)
│   │   │   ├── rules.json                  # Curated RE2 secret rules (//go:embed)
│   │   │   ├── headers_audit.go            # #151 HTTP Security Headers Grader
│   │   │   ├── cookie_audit.go             # #154 Set-Cookie Flag Auditor
│   │   │   ├── cors_audit.go               # #155 CORS Simulator
│   │   │   ├── sri_hash.go                 # #156 SRI Generator/Verifier
│   │   │   ├── secrets_scan.go             # #157 RE2 + Shannon Entropy Scanner
│   │   │   ├── pii_redact.go               # #161 Log PII/Secret Redactor
│   │   │   ├── email_auth.go               # #163 SPF + DMARC (RFC 9989) + DKIM + MTA-STS
│   │   │   ├── security_txt.go             # #166 RFC 9116 Generator & Validator
│   │   │   ├── cvss_ops.go                 # #167 pandatix/go-cvss v0.6.4 wrapper
│   │   │   ├── webserver_cfg.go            # #169 Nginx / _headers / vercel.json parser
│   │   │   ├── dockerfile_audit.go         # #170 Custom Dockerfile + Compose auditor
│   │   │   └── seclite_test.go             # WAJIB: Table-driven unit tests
│   │   └── seccore/                        # Go 1.27.4 standar (crypto/x509, SBOM, HAR, SAML)
│   │       ├── har_audit.go                # #153 Streaming jsontext HAR auditor
│   │       ├── sbom_audit.go               # #159 CycloneDX 1.7 + SPDX 2.3 + SPDX 3.0 JSON-LD
│   │       ├── lockfile_audit.go           # #160 npm/pnpm/go.sum/pip lockfile hygiene
│   │       ├── x509_audit.go               # #162 Go 1.27.4 x509 + ML-DSA + chain check
│   │       ├── saml_inspect.go             # #164 Flate (2MB cap) + XML (anti-DOCTYPE)
│   │       └── seccore_test.go             # WAJIB: Unit tests + bomb/malformed tests
│   └── tools/
│       ├── sec-lite/main.go                # Entrypoint TinyGo v0.45.0
│       └── sec-core/main.go                # Entrypoint Go 1.27.4
├── src/
│   ├── data/
│   │   └── asvs-5.0.0.json                 # Dihasilkan dari CSV resmi OWASP ASVS 5.0.0 (CC BY-SA 4.0)
│   ├── workers/
│   │   ├── sec-lite-worker.ts              # wasm_exec_tinygo.js + sec-lite.wasm
│   │   ├── sec-core-worker.ts              # wasm_exec_go.js + sec-core.wasm
│   │   └── csp-worker.ts                   # csp_evaluator 1.1.8
│   ├── lib/
│   │   └── sec-pipeline/
│   │       ├── types.ts                    # SecAuditReport & SecurityFinding
│   │       ├── client.ts                   # Lazy worker dispatcher + export JSON/MD/CSV
│   │       ├── sourcemap-client.ts         # @jridgewell/trace-mapping 0.3.31
│   │       └── oauth-pkce.ts               # Native WebCrypto S256 & OAuth2 URL auditor
│   └── components/
│       └── security/
│           ├── AuditScoreCard.tsx          # Badge A+..F + bar ringkasan severity
│           ├── FindingsList.tsx            # Tabel temuan aman (default masked + copy fix)
│           └── ExportReportBar.tsx         # Tombol ekspor lokal JSON / Markdown / CSV
```

---

## 8. Strategi Pengujian & Quality Gates (Wajib Lolos Sebelum Selesai)

AI coding agent **tidak boleh menandai implementasi selesai** sebelum seluruh pengujian otomatis berikut lulus:

1.  **Go Native Unit & Adversarial Tests (`go test -race ./wasm/pkg/seclite/... ./wasm/pkg/seccore/...`):**
    *   **#151 Headers:** Header tanpa `X-XSS-Protection` **tidak** mendapat penalti; `X-XSS-Protection: 1; mode=block` memicu *warning*; `Server: nginx/1.24.0` memicu temuan *fingerprinting*.
    *   **#157 Secret Scanner:** Mendeteksi pola token sintetis (contoh `AKIA...`, `ghp_...`, header PEM) sambil mengabaikan placeholder `YOUR_API_KEY_HERE` dan memvalidasi ambang entropi Shannon.
    *   **#162 X.509:** Uji sertifikat *self-signed* kedaluwarsa, kunci RSA $1024\text{ bit}$ (gagal/high), rantai sertifikat urut terbalik, serta sertifikat modern `Ed25519` / `ML-DSA-65` (lulus).
    *   **#163 DMARC (RFC 9989):** `v=DMARC1; p=reject; pct=50;` memicu *warning* deprecasi RFC 9989 untuk `pct`; `v=DMARC1; p=quarantine; t=y; np=reject;` lolos validasi penuh; SPF dengan $> 10$ mekanisme *lookup* (`include`/`a`/`mx`) memicu error RFC 7208.
    *   **#164 SAML Adversarial:** Input *flate bomb* (rasio kompresi tinggi $> 2\text{ MB}$ terdekompresi) dihentikan aman oleh `io.LimitReader`; input berisi `<!DOCTYPE foo [<!ENTITY ...>]>` langsung ditolak.
    *   **#167 CVSS v4.0:** Vektor uji resmi FIRST.org menghasilkan skor numerik dan nomenklatur yang 100% identik dengan spesifikasi FIRST.
2.  **Build & Size Gate (`npm run build:wasm`):**
    *   `sec-lite.<hash>.wasm` (TinyGo `v0.45.0`) $\le 550\text{ KB}$ Brotli (target $\le 450\text{ KB}$).
    *   `sec-core.<hash>.wasm` (Go `1.27.4`) $< 18\text{ MiB}$ mentah (target $\le 3.0\text{ MB}$ Brotli, aman di bawah batas keras $25\text{ MiB}$ Cloudflare).
3.  **Browser Zero-Upload & Anti-Self-XSS Smoke Test:**
    *   Masukkan payload `<img src=x onerror=alert(1)>` ke dalam nilai *header* (#151), URL `.har` (#153), dan isi *log* (#161) $\rightarrow$ nol eksekusi skrip di DOM.
    *   Buka semua 20 alat, proses sampel lokal, dan verifikasi **0 permintaan keluar** pada tab *Network* DevTools.

---

## 9. Rencana Eksekusi 4 Sprint untuk AI Coding Agent

1.  **Sprint SEC-1 — Pondasi Laporan & Web Posture (`sec-lite.wasm` + `csp_evaluator`):**
    Bangun `secmodel`, `AuditScoreCard`, `FindingsList`, `ExportReportBar`, `sec-lite-worker.ts`, dan implementasikan **#151 HTTP Security Headers**, **#152 CSP Evaluator (`csp_evaluator 1.1.8`)**, **#154 Set-Cookie Auditor**, **#155 CORS Simulator**, **#156 SRI Hash**.
2.  **Sprint SEC-2 — Secrets, Config Hardening & Email Auth (`sec-lite.wasm`):**
    Implementasikan **#157 Local Secret Scanner (RE2 + Shannon)**, **#161 Log PII Redactor**, **#163 SPF/DMARC (RFC 9989)/DKIM/MTA-STS**, **#166 `security.txt` (RFC 9116)**, **#169 Web Server Config Auditor**, **#170 Dockerfile/Compose Auditor**.
3.  **Sprint SEC-3 — Deep Artifact & Supply Chain (`sec-core.wasm` + `trace-mapping`):**
    Bangun `sec-core-worker.ts` (Go `1.27.4`) dan implementasikan **#153 HAR Security Auditor**, **#158 JS Bundle & Source Map Inspector**, **#159 SBOM Auditor (CycloneDX 1.7 + SPDX 2.3/3.0)**, **#160 Lockfile Hygiene Inspector**, **#162 X.509/PEM Chain Auditor**, **#164 SAML 2.0 XML Inspector**.
4.  **Sprint SEC-4 — Governance, Identity & Risk Scoring:**
    Implementasikan **#165 OAuth 2.0/OIDC & PKCE Inspector**, **#167 CVSS v4.0 Official Calculator (`go-cvss v0.6.4`)**, dan **#168 OWASP ASVS 5.0.0 Interactive Checklist** (17 bab `V1`–`V17`, CC BY-SA 4.0).