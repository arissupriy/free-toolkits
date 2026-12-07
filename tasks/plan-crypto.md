# Plan — Kategori 4: Kriptografi, Keamanan & Privasi (#56–#70)

Spek: docs/concepts/kategori-4/spec.md · Delta: docs/plans/04-crypto-security-privacy.md

Arsitektur 2 modul TinyGo (konsep §3A): crypto-lite (TinyGo 0.45.0,
Brotli ≤450 KB target / ≤550 KB keras) — 10 tool; crypto-heavy
(TinyGo 0.45.0, Brotli ≤450 KB target / ≤550 KB keras) — 3 tool;
Tier-3 JS lazy ESM — 2 tool (#58, #70) + QR #68. TIDAK ADA modul Go
standar (keputusan §7.1, delta 04-05). Kontrak:
`src/lib/crypto-pipeline/types.ts` (`CryptoRequest` /
`CryptoResult` + kode error yang dipin: `WRONG_PASSWORD_OR_CORRUPT`,
`INVALID_ENVELOPE`, `PRIVATE_KEY_REJECTED`, `INVALID_PEM`,
`PASSWORD_TOO_LONG`, `INVALID_MNEMONIC`).

Aturan yang mengikat semua sprint: 100% client-side, zero-upload,
zero backend; kunci privat / seed / mnemonic / password TIDAK PERNAH
meninggalkan perangkat, TIDAK PERNAH disimpan (tanpa pengecualian —
berbeda dengan satu-satunya pengecualian situs yaitu status
checklist ASVS #168), TIDAK PERNAH di-log; zero `innerHTML` pada
tampilan rahasia (SecretViewer tersamar default); tidak ada telemetri;
jangan pernah membuat cracker/stealer/alat ofensif; jangan pernah
roll your own crypto (hanya primitif stdlib Go 1.27 + x/crypto
v0.60.0 + pustaka yang dipin di delta 04). UI/UX tiap tool adalah
workspace matang (viewer + hasil dipikirkan), bukan sekadar form —
mengikuti pola Kategori 3 (CodePane/DiagnosticsPanel) dengan
komponen `.astro` + TS.

## Sprint CRY-1 — Fondasi crypto-lite & Hash/Encoding/ID
Tujuan: `crypto-lite.wasm` hidup end-to-end (TinyGo → worker → UI)
dengan 5 tool, plus fondasi kontrak + komponen rahasia bersama yang
dipakai semua 15 tool.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool CRY-1):
- **PROBE UKURAN CRYPTO-LITE DULU (delta 04-06):** bangun modul
  kerangka crypto-lite yang HANYA berisi dispatcher + satu handler
  hash, ukur mentah + Brotli vs gerbang (target ≤450 KB, keras
  ≤550 KB). **Bila gagal: STOP dan eskalasi ke pemilik — jangan
  naikkan gerbang sendiri, jangan pangkas fitur diam-diam.**
  (Probe p13 penulis konsep — 346,2 KB Brotli gabungan — adalah
  bukti awal; probe ini memverifikasi ulang kerangka produksi.)
- Verifikasi ulang versi CRY-1 di registry nyata (`go list -m
  -versions` untuk `lukechampine.com/blake3 v1.5.3`,
  `github.com/mr-tron/base58 v1.3.1`,
  `github.com/google/uuid v1.6.0`, `github.com/oklog/ulid/v2
  v2.1.2`, `github.com/matoous/go-nanoid/v2 v2.1.0`) + catat
  selisih dari konsep di delta 04 bila ada.
- `wasm/go.mod`: pin pustaka CRY-1 di atas.
- `wasm/pkg/cryptolite/`: logika murni tanpa syscall/js —
  `hash_ops.go` (MD5/SHA-1/SHA-256/384/512, SHA-3, BLAKE3),
  `hmac_ops.go`, `base_ops.go` (Base64/URL, Base32, Base58,
  Ascii85/Z85 implementasi sendiri ~40 baris tiap varian),
  `uuid_ops.go` (v4/v7, ULID, NanoID) + `cryptolite_test.go`
  (kasus konsep §7 untuk sprint ini: vektor RFC 4231 HMAC,
  RFC 4648 Base32/64).
- `wasm/tools/crypto-lite/`: `main.go` entrypoint TinyGo +
  `tool.json` (`compiler: "tinygo"`, `"domain": true`, gerbang
  Brotli — lihat delta 04-13).
- `scripts/build-wasm.mjs`: tambah asersi ukuran Brotli
  crypto-lite (target ≤450 KB, keras ≤550 KB; gagal build bila
  lewat).
- `src/workers/crypto-lite-worker.ts` (glue `wasm_exec_tinygo.js`,
  JANGAN campur dengan `wasm_exec_go.js` — tidak ada modul Go di
  kategori ini) + `src/lib/crypto-pipeline/` (types, client: lazy
  worker + dispatcher + stale-job discard + debounce adaptif
  80/250 ms + tombol manual >2 MB, batas keras input 25 MB) +
  `src/components/crypto/` (`SecretViewer`, `VerdictCard` —
  .astro + TS, tanpa React).
- Registry + shell: kategori baru "Kriptografi, Keamanan &
  Privasi" (slug otomatis `kriptografi-keamanan-privasi`),
  gradien kategori di `src/lib/categories.ts` (dilarang memakai
  `#10b981 → #0d9488`, delta 04-03) + `CATEGORY_INTROS`
  (2 paragraf), glyph flat + `TOOL_GRADIENTS` per tool baru
  (audit: 5 pasang CRY-1 semuanya berbeda), indeks search
  diperbarui.
- `docs/plans/MASTER-171-TOOLS.md`: kolom engine #60/#61/#63/
  #67/#69 diubah Go → TinyGo (delta 04-05) + catatan konsep di
  header seksi Kategori 4.

Alat:
- #56 Multi-Algorithm Hash Generator (MD5/SHA-1/SHA-256/384/512,
  SHA-3 224/256/384/512, BLAKE3; output hex + Base64; label
  "Lawas" di setiap baris MD5/SHA-1; mode bandingkan hash yang
  diharapkan; debounce adaptif seperti dev-lite).
- #57 File Checksum Verifier (streaming per chunk di Worker,
  file tidak pernah dimuat utuh ke memori JS; deteksi otomatis
  algoritma dari panjang hex — BLAKE3/SHA-3 dipilih manual;
  kartu verdict COCOK/TIDAK COCOK + `subtle.ConstantTimeCompare`;
  label "COCOK ≠ file aman dari malware").
- #62 HMAC Generator & Verifier (HMAC-SHA-256/384/512, HMAC-SHA-3,
  HMAC-SHA-1 label lawas; kunci teks/hex/Base64/acak 32 byte;
  verifikasi `hmac.Equal`; vektor uji RFC 4231 sekali klik).
- #64 Base32 / Base58 / Base64 / Base85 Encoder & Decoder
  (Base64 + URL-safe, Base32, Base58 alfabet Bitcoin, Ascii85,
  Z85; **JANGAN** impor `golibs.io/base58` — Jebakan 1; deteksi
  otomatis hanya Base64/Base64URL/Base32, tidak pernah antar
  Ascii85/Z85; label "bukan enkripsi").
- #65 UUID (v4, v7) / ULID / NanoID Bulk Generator (UUID v4/v7
  via `google/uuid` v1.6.0 — JANGAN pakai stdlib `uuid` Go 1.27
  untuk `Version()`/`Time()`; ULID `oklog/ulid` v2.1.2; NanoID
  `go-nanoid/v2` v2.1.0; bulk 1–10.000 dengan virtualisasi +
  pemeriksaan duplikat; unduh `.txt`/`.json`/`.csv`).

Kriteria terima CRY-1:
- `go test ./wasm/pkg/cryptolite/...` hijau, termasuk: vektor
  RFC 4231 HMAC; Base58 round-trip; UUID v7 monotonik dalam satu
  batch (RFC 9562 §6.2 metode 2); Ascii85 tidak bisa didekode
  sebagai Z85 (Jebakan 8).
- `tinygo test` cryptolite hijau (bukti handler jalan di TinyGo
  0.45.0); bila handler gagal di TinyGo, eskalasi per delta 04-18
  (dicatat, bukan di-fork).
- `npm run build` hijau; crypto-lite Brotli ≤450 KB target (keras
  550 KB); beranda & halaman kategori 0 wasm.
- Smoke browser per alat (5/5): hash/verify/HMAC/base/ID +
  contoh; 0 request eksternal, 0 CSP violation.
- Regresi: img 42/42, pdflib 17/17, search 14/14, devlite tetap
  hijau, seclite tetap hijau.
- Grep: `golibs.io/base58` = 0 hasil; `encoding/json`/`"fmt"` di
  `wasm/pkg/cryptolite/` = 0 hasil (Jebakan 14).

## Sprint CRY-2 — Secrets & Keys (crypto-lite)
Fondasi: `aesgcm_ops.go` (envelope `ftk1.…`, PBKDF2-HMAC-SHA-256
600.000 iterasi, salt 16 byte, nonce 96-bit), `keygen_ops.go`
(RSA/Ed25519/ECDSA + ekspor PKCS#8/SPKI/JWK/OpenSSH),
`password_hash_ops.go` (bcrypt + Argon2id OWASP m=19456/t=2/p=1,
format PHC), `bip39_ops.go` (entropi → mnemonic → seed PBKDF2-
HMAC-SHA-512 2.048 iterasi; wordlist `//go:embed` + asersi hash
SHA-256 `2f5eed53…` saat build), `totp_ops.go` (TOTP/HOTP via
`pquerna/otp` v1.5.0) di `wasm/pkg/cryptolite/` (+ pin
`golang.org/x/crypto v0.60.0` — verifikasi ulang `go list -m
-versions` + baca tanda tangan API `pquerna/otp` dari source
sebelum pin); Tier-3 JS `qrcode-generator` 2.0.4 (verifikasi
ulang `npm view`).
Alat: #59 AES-GCM Text & File Encryptor/Decryptor (envelope
`ftk1.…` dipin — dekripsi menolak format lain
`INVALID_ENVELOPE`; gagal autentikasi hanya "Password salah atau
data rusak / telah diubah"; AES-128/192/256, default 256; batas
25 MB), #60 RSA / Ed25519 Key Pair Generator (default Ed25519;
RSA label "jalur lawas" + depresiasi IR 8547; ekspor PKCS#8 PEM /
SPKI PEM / JWK / OpenSSH; kunci privat tampil sekali + masking
default; sidik jari SHA-256 seperti #69), #63 Bcrypt / Argon2id
Hash Generator & Verifier (cost default 10; tolak password
>72 byte dengan `PASSWORD_TOO_LONG` — jangan potong diam-diam;
format PHC Argon2id; mode Verifikasi COCOK/TIDAK COCOK), #66
BIP39 Mnemonic / Passphrase Generator (12/15/18/21/24 kata,
default 12; kartu kata bernomor; passphrase opsional; mode
Validasi dengan lokasi kata yang salah; **tanpa QR untuk
mnemonic**; NFKD di lapisan JS klien), #68 TOTP / 2FA Code
Generator & Tester (TOTP RFC 6238 + HOTP RFC 4226; kode hidup +
cincin hitung mundur + kode berikutnya; QR `otpauth://` hanya
atas klik eksplisit; mode Verifikasi ±1 langkah; mode Parse URI).
Gerbang: `go test` + `tinygo test` handler sprint ini; build
hijau; crypto-lite Brotli tetap ≤550 KB keras (ukur ulang —
bila lewat, eskalasi atau pecah, jangan longgarkan diam-diam);
**pengukuran runtime (delta 04-17):** RSA-4096, Argon2id
(19 MiB), PBKDF2 600.000 iterasi di Wasm — bila RSA-4096
>30 detik, beri label "lambat", default tetap 2048; **tes
rahasia:** kunci privat / mnemonic / password yang dibuat tidak
muncul di `localStorage`, `console`, atau URL setelah operasi
selesai; smoke per alat + anti-self-XSS (payload di pesan #59 /
kunci #69 → 0 eksekusi).

## Sprint CRY-3 — Modul crypto-heavy: PQC, X.509/CSR, SSH
Fondasi (WAJIB DIDAHULUI PROBE — delta 04-06): bangun modul
kerangka crypto-heavy yang HANYA berisi dispatcher + satu
handler (`crypto/mlkem`), ukur mentah + Brotli vs gerbang
(target ≤450 KB, keras ≤550 KB). **Bila gagal: STOP dan eskalasi
ke pemilik — jangan naikkan gerbang sendiri, jangan pangkas
fitur diam-diam.** Bila lolos, lanjutkan fondasi:
`wasm/pkg/cryptoheavy/` (`pq_ops.go`, `x509_ops.go`,
`ssh_ops.go` + `cryptoheavy_test.go` — termasuk tes adversarial
konsep §7); `wasm/tools/crypto-heavy/` (`main.go` TinyGo +
`tool.json`: `compiler: "tinygo"`, `"domain": true`, gerbang
Brotli); `src/workers/crypto-heavy-worker.ts` (glue
`wasm_exec_tinygo.js` yang sama, lazy — hanya saat tool heavy
dibuka); pin Go tidak ada yang baru (semua stdlib + `x/crypto`
v0.60.0 sudah di CRY-2 — verifikasi ulang sebelum pakai).
Alat: #61 Post-Quantum Key Generator (ML-KEM-768 default +
ML-KEM-1024; ML-DSA-44 default + 65/87; **tidak ada ML-KEM-512**;
demo KEM enkapsulasi/dekapsulasi + demo tanda tangan dengan
verifikasi gagal bila pesan diubah; ukuran kunci/ciphertext/
tanda tangan dari pustaka saat runtime, bukan hardcode; opsi
konteks ML-DSA ≤255 byte; **JANGAN** klaim "TLS pasca-kuantum"),
#67 X.509 SSL Certificate & CSR Decoder (PEM/DER sertifikat
**atau** CSR; pohon field yang dapat dilipat; tab Sertifikat |
CSR; **tanpa verdict** — itu #162; tautan "Audit rantai ini di
#162" + tambah tautan balik di halaman #162 "Dekode struktur
sertifikat ini di #67"; **JANGAN** klaim dukungan TLS ML-DSA),
#69 SSH Public Key Fingerprint Inspector (authorized_keys +
PEM SPKI; sidik jari SHA-256 besar + MD5 kecil berlabel lawas;
mode Bandingkan; **tolak kunci privat** dengan error
`PRIVATE_KEY_REJECTED`; `sk-*` best effort — bila tidak
dikenali, beri label jujur).
Gerbang: `go test` + `tinygo test` handler sprint ini; build
hijau; crypto-heavy Brotli ≤450 KB target (keras 550 KB);
smoke per alat + tautan silang #67↔#162 terverifikasi;
Network 0 request keluar.

## Sprint CRY-4 — Tier-3 JS: Password & CSP Builder + Integrasi Akhir
Fondasi: pin npm (verifikasi ulang `npm view` sebelum install)
`@zxcvbn-ts/core` 4.3.0 + `language-common` 4.2.0 +
`language-en` 4.1.2; `csp_evaluator` 1.1.8 (sudah terpasang untuk
#152 — reuse polanya, jangan install ulang bila versi sama);
`src/lib/crypto-pipeline/password-client.ts` (zxcvbn-ts,
`ZxcvbnFactory` + `check`/`checkAsync`) dan `csp-client.ts`
(`csp_evaluator`).
Alat: #58 Password Generator & Entropy Checker (mode Generator:
CSPRNG `crypto.getRandomValues` — **JANGAN** `Math.random`;
slider 8–64 default 16; meter entropi bit; mode Pemeriksa:
skor zxcvbn 0–4 + estimasi waktu retak + pola + saran; kolom
pemeriksa dikosongkan saat navigasi pergi; **tanpa** opsi
passphrase kata di v1), #70 CSP Header Builder (preset Ketat /
SPA / Statis / API — semuanya strict-first; builder terpandu
per direktif + pratinjau header live + evaluasi `csp_evaluator`
atas hasil bangunan; ekspor header / `_headers` / `<meta>`;
**JANGAN** sarankan `unsafe-inline`/`unsafe-eval`/`*` sebagai
default; tautan "Evaluasi CSP yang sudah ada di #152" dan
"Audit seluruh header di #151" + tambah tautan balik di halaman
#152 "Bangun CSP baru di #70"; **JANGAN** beri skor A+–F).
Integrasi akhir: indeks search diperbarui (15 tool baru ikut
terindeks); halaman kategori "Kriptografi, Keamanan & Privasi"
(15 tool); sitemap diperbarui (99 tool + 6 kategori + home =
106 loc); regresi penuh (img 42/42, pdflib 17/17, search 14/14,
devlite, seclite, cryptolite, cryptoheavy); smoke final per
alat + audit Network 0 eksternal.
Gerbang: Node tests client JS (bila ada); build hijau; kedua
modul diukur ulang (crypto-lite + crypto-heavy ≤550 KB keras);
smoke §7 konsep per alat; anti-self-XSS final.

## Lintas sprint
- Registry + halaman untuk tiap tool (ToolLayout, `<main>` lebar
  max-w 1600px), kategori "Kriptografi, Keamanan & Privasi"
  (slug `kriptografi-keamanan-privasi`).
- Glyph flat + TOOL_GRADIENTS per tool baru (15 pasang, semuanya
  berbeda — audit programatik tiap sprint); indeks search.wasm
  diperbarui.
- Kontrak `CryptoResult` seragam di semua 15 tool; ekspor
  laporan JSON/Markdown/CSV di tiap tool yang relevan.
- Integrasi JobDock untuk job crypto sebisa pola yang ada.
- Deploy hanya sebagai milestone atas persetujuan Aris.
