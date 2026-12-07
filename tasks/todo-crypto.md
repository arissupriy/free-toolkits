# Todo — Kategori 4: Kriptografi, Keamanan & Privasi

Sumber konsep: docs/concepts/kategori-4/spec.md · Delta:
docs/plans/04-crypto-security-privacy.md · Rencana: tasks/plan-crypto.md

Arsitektur 2 modul TinyGo (konsep §3A, delta 04): crypto-lite
TinyGo 0.45.0 (10 tool, Brotli ≤450 KB target / ≤550 KB keras) —
crypto-heavy TinyGo 0.45.0 (3 tool, Brotli ≤450 KB target / ≤550 KB
keras) — Tier-3 JS lazy ESM (2 tool + QR #68). TIDAK ADA modul Go
standar. Aturan mengikat: 100% client-side, zero-upload; kunci
privat / seed / mnemonic / password TIDAK PERNAH disimpan (tanpa
pengecualian) dan TIDAK PERNAH di-log; rahasia tersamar default
(SecretViewer); zero innerHTML pada tampilan rahasia; jangan pernah
roll your own crypto. Versi terpin di delta 04 (terverifikasi
2026-12-06/07 oleh penulis konsep) — verifikasi ulang di awal tiap
sprint sebelum pin. Probe ukuran WAJIB sebelum CRY-1 (crypto-lite)
dan CRY-3 (crypto-heavy) — bila gagal, STOP + eskalasi, jangan
longgarkan gerbang sendiri.

## Sprint CRY-1 — Fondasi crypto-lite & Hash/Encoding/ID
- [x] PROBE UKURAN CRYPTO-LITE DULU (delta 04-06): modul kerangka berisi HANYA dispatcher + satu handler hash; ukur mentah + Brotli vs gerbang (target ≤450 KB, keras ≤550 KB); bila gagal STOP + eskalasi ke pemilik
- [x] Verifikasi ulang versi CRY-1: go list -m -versions lukechampine.com/blake3 v1.5.3, github.com/mr-tron/base58 v1.3.1, github.com/google/uuid v1.6.0, github.com/oklog/ulid/v2 v2.1.2, github.com/matoous/go-nanoid/v2 v2.1.0; catat selisih dari konsep di delta 04 bila ada
- [x] wasm/go.mod: pin pustaka CRY-1
- [x] wasm/pkg/cryptolite/: hash_ops.go (MD5/SHA-1/SHA-256/384/512, SHA-3, BLAKE3), hmac_ops.go, base_ops.go (Base64/URL, Base32, Base58, Ascii85/Z85 implementasi sendiri), uuid_ops.go (v4/v7, ULID, NanoID) + cryptolite_test.go (vektor RFC 4231 HMAC, RFC 4648)
- [x] wasm/tools/crypto-lite/: main.go TinyGo + tool.json (tinygo, domain, gerbang Brotli)
- [x] scripts/build-wasm.mjs: asersi ukuran Brotli crypto-lite (target ≤450 KB, keras ≤550 KB)
- [x] src/workers/crypto-lite-worker.ts (wasm_exec_tinygo.js) + src/lib/crypto-pipeline/ (types, client: lazy + stale-job discard + debounce adaptif) + src/components/crypto/: SecretViewer + VerdictCard (.astro + TS, tanpa React)
- [x] Registry + shell: kategori "Kriptografi, Keamanan & Privasi" (slug kriptografi-keamanan-privasi), gradien kategori (dilarang #10b981 → #0d9488) + CATEGORY_INTROS, glyph + TOOL_GRADIENTS (audit 5 pasang berbeda), indeks search
- [x] docs/plans/MASTER-171-TOOLS.md: kolom engine #60/#61/#63/#67/#69 diubah Go → TinyGo (delta 04-05) + catatan konsep di header seksi Kategori 4
- [x] #56 Multi-Algorithm Hash Generator (MD5/SHA-1/SHA-256/384/512, SHA-3, BLAKE3; hex + Base64; label "Lawas" MD5/SHA-1; mode bandingkan; debounce adaptif)
- [x] #57 File Checksum Verifier (streaming per chunk di Worker; deteksi algoritma dari panjang hex; verdict COCOK/TIDAK COCOK + ConstantTimeCompare; label "COCOK ≠ file aman dari malware")
- [x] #62 HMAC Generator & Verifier (HMAC-SHA-256/384/512, HMAC-SHA-3, HMAC-SHA-1 label lawas; kunci teks/hex/Base64/acak; verifikasi hmac.Equal; vektor RFC 4231 sekali klik)
- [x] #64 Base32 / Base58 / Base64 / Base85 Encoder & Decoder (Base64/URL, Base32, Base58 Bitcoin, Ascii85, Z85; JANGAN golibs.io/base58; deteksi otomatis hanya Base64/Base64URL/Base32; label "bukan enkripsi")
- [x] #65 UUID (v4, v7) / ULID / NanoID Bulk Generator (google/uuid v1.6.0 — JANGAN stdlib uuid untuk Version()/Time(); bulk 1–10.000 + virtualisasi + cek duplikat; unduh .txt/.json/.csv)
- [x] Tes: go test + tinygo test cryptolite (RFC 4231, Base58 round-trip, UUID v7 monotonik, Ascii85 ≠ Z85); build hijau; crypto-lite Brotli ≤450 KB target; smoke browser 5 alat (0 request eksternal, 0 CSP); regresi img 42/42, pdflib 17/17, search 14/14, devlite, seclite; grep golibs.io/base58 = 0, encoding/json + fmt di cryptolite = 0

## Sprint CRY-2 — Secrets & Keys (crypto-lite)
- [x] Verifikasi ulang versi CRY-2: go list -m -versions golang.org/x/crypto v0.60.0, github.com/pquerna/otp v1.5.0 (baca tanda tangan API dari source sebelum pin); npm view qrcode-generator@2.0.4
- [x] wasm/pkg/cryptolite/: aesgcm_ops.go (envelope ftk1.…, PBKDF2-HMAC-SHA-256 600.000 iterasi, salt 16 byte, nonce 96-bit), keygen_ops.go (RSA/Ed25519/ECDSA + ekspor PKCS#8/SPKI/JWK/OpenSSH), password_hash_ops.go (bcrypt + Argon2id OWASP m=19456/t=2/p=1, format PHC), bip39_ops.go (wordlist //go:embed + asersi hash SHA-256 2f5eed53… saat build), totp_ops.go + cryptolite_test.go
- [x] #59 AES-GCM Text & File Encryptor/Decryptor (envelope ftk1.… dipin, tolak format lain INVALID_ENVELOPE; gagal autentikasi hanya "Password salah atau data rusak / telah diubah"; AES-128/192/256 default 256; batas 25 MB)
- [x] #60 RSA / Ed25519 Key Pair Generator (default Ed25519; RSA label "jalur lawas" IR 8547; ekspor PKCS#8 PEM / SPKI PEM / JWK / OpenSSH; kunci privat tampil sekali + masking default; sidik jari SHA-256)
- [x] #63 Bcrypt / Argon2id Hash Generator & Verifier (cost default 10; tolak password >72 byte PASSWORD_TOO_LONG — jangan potong diam-diam; format PHC Argon2id; mode Verifikasi)
- [x] #66 BIP39 Mnemonic / Passphrase Generator (12/15/18/21/24 kata default 12; kartu kata bernomor; passphrase opsional; mode Validasi + lokasi kata salah; tanpa QR untuk mnemonic; NFKD di JS klien; JANGAN tyler-smith/go-bip39 maupun cosmos/go-bip39)
- [x] #68 TOTP / 2FA Code Generator & Tester (TOTP RFC 6238 + HOTP RFC 4226; kode hidup + cincin hitung mundur + kode berikutnya; QR otpauth:// hanya atas klik eksplisit; mode Verifikasi ±1 langkah; mode Parse URI)
- [x] Tes: go test + tinygo test handler sprint ini; build hijau; crypto-lite Brotli ≤550 KB keras (ukur ulang); pengukuran runtime (delta 04-17: RSA-4096, Argon2id 19 MiB, PBKDF2 600k — bila RSA-4096 >30 detik beri label "lambat"); tes rahasia (kunci/mnemonic/password tidak muncul di localStorage/console/URL); smoke per alat + anti-self-XSS (payload di pesan #59 / kunci #69 → 0 eksekusi)

## Sprint CRY-3 — Modul crypto-heavy: PQC, X.509/CSR, SSH
- [x] PROBE UKURAN CRYPTO-HEAVY DULU (delta 04-06): modul kerangka berisi HANYA dispatcher + satu handler (crypto/mlkem); ukur mentah + Brotli vs gerbang (target ≤450 KB, keras ≤550 KB); bila gagal STOP + eskalasi ke pemilik — HASIL: probe kerangka lolos (116,9 KB), tetapi modul PENUH gagal di wasm-opt (OOM kode FIPS ML-DSA) → STOP + eskalasi terjadi → keputusan pemilik delta 04-19 (pisah modul, #61 ke JS)
- [x] wasm/pkg/cryptoheavy/: x509_ops.go, ssh_ops.go + cryptoheavy_test.go (termasuk tes adversarial konsep §7) — pq_ops.go DIBUANG per delta 04-19 (#61 pindah JS)
- [x] wasm/tools/crypto-heavy/: main.go TinyGo + tool.json (tinygo, domain, gerbang Brotli)
- [x] src/workers/crypto-heavy-worker.ts (wasm_exec_tinygo.js yang sama, lazy hanya saat tool heavy dibuka) + rute di crypto-client.ts
- [x] scripts/build-wasm.mjs: asersi ukuran Brotli crypto-heavy (target ≤450 KB, keras ≤550 KB)
- [x] #61 Post-Quantum Key Generator — PINDAH Tier-3 JS @noble/post-quantum 0.7.1 (delta 04-19): ML-KEM-768 default + 1024; ML-DSA-44 default + 65/87; TIDAK ADA ML-KEM-512; demo KEM + demo tanda tangan dengan verifikasi gagal bila pesan diubah; ukuran dari field lengths pustaka saat runtime; opsi konteks ML-DSA ≤255 byte; JANGAN klaim "TLS pasca-kuantum"; kebenaran dibuktikan 18 vektor resmi ACVP (tests/pq-client.test.mjs)
- [x] #67 X.509 SSL Certificate & CSR Decoder (PEM/DER sertifikat atau CSR; pohon field yang dapat dilipat; tab Sertifikat | CSR; TANPA verdict; tautan "Audit rantai ini di #162" + tambah tautan balik di halaman #162; JANGAN klaim dukungan TLS ML-DSA)
- [x] #69 SSH Public Key Fingerprint Inspector (authorized_keys + PEM SPKI; sidik jari SHA-256 besar + MD5 kecil berlabel lawas; mode Bandingkan; tolak kunci privat PRIVATE_KEY_REJECTED; sk-* best effort dengan label jujur)
- [x] Tes: go test + tinygo test handler sprint ini; build hijau (105 halaman, sitemap 104 loc); crypto-heavy 468,6 KB Brotli (di atas target 450 KB, di bawah keras 550 KB — diterima delta 04-19); smoke per alat + tautan silang #67↔#162 terverifikasi dua arah; Network 0 request keluar

## Sprint CRY-4 — Tier-3 JS: Password & CSP Builder + Integrasi Akhir
- [x] Verifikasi ulang versi CRY-4: npm view @zxcvbn-ts/core@4.3.0, @zxcvbn-ts/language-common@4.2.0, @zxcvbn-ts/language-en@4.1.2, csp_evaluator@1.1.8 (sudah terpasang untuk #152 — reuse bila versi sama)
- [x] src/lib/crypto-pipeline/password-client.ts (zxcvbn-ts: ZxcvbnFactory + check/checkAsync) dan csp-client.ts (csp_evaluator)
- [x] #58 Password Generator & Entropy Checker (Generator: CSPRNG crypto.getRandomValues — JANGAN Math.random; slider 8–64 default 16; meter entropi bit; Pemeriksa: skor zxcvbn 0–4 + estimasi waktu retak + pola + saran; kolom pemeriksa dikosongkan saat navigasi pergi; tanpa opsi passphrase kata di v1)
- [x] #70 CSP Header Builder (preset Ketat / SPA / Statis / API, semuanya strict-first; builder terpandu per direktif + pratinjau header live + evaluasi csp_evaluator; ekspor header / _headers / <meta>; JANGAN sarankan unsafe-inline/unsafe-eval/* sebagai default; tautan "Evaluasi CSP yang sudah ada di #152" dan "Audit seluruh header di #151" + tambah tautan balik di halaman #152; JANGAN beri skor A+–F)
- [x] Integrasi akhir: indeks search diperbarui (15 tool baru); halaman kategori "Kriptografi, Keamanan & Privasi" (15 tool); sitemap diperbarui (99 tool + 6 kategori + home = 106 loc)
- [x] Tes: Node tests client JS (bila ada); build hijau; kedua modul diukur ulang (crypto-lite + crypto-heavy ≤550 KB keras); smoke §7 konsep per alat; anti-self-XSS final; regresi penuh (img 42/42, pdflib 17/17, search 14/14, devlite, seclite, cryptolite, cryptoheavy); audit Network final 0 eksternal
