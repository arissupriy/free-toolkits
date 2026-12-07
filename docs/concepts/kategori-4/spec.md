# free-toolkits — Spesifikasi Produksi Kategori 4: Kriptografi, Keamanan & Privasi (15 Tools)

Dokumen ini merupakan spesifikasi teknis **tanpa asumsi** berbasis riset pustaka, *breaking change*, dan catatan keamanan terbaru per **Desember 2026**, ditambah **verifikasi empiris** atas setiap klaim (versi pustaka, tanda tangan API, dan kompatibilitas TinyGo) yang dilakukan 6–7 Desember 2026. Dokumen ini disusun sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 15 alat Kategori 4 (#56–#70) secara presisi, ringan, dan bebas halusinasi API lawas.

Dokumen ini **ditulis oleh Muse** (bukan hasil *filing* unggahan pemilik): setiap klaim versi, API, dan kompatibilitas di bawah ini sudah diverifikasi terhadap sumber primer (`go list`, `npm view`, `go doc`, *probe build* TinyGo, dan dokumen standar resmi) — metodenya tercatat di §6. Laporan riset awal (`research_notes/kategori-4-crypto-security-privacy-20261206-1654/report.md`) dipakai sebagai **daftar petunjuk (*leads*)** yang harus dibuktikan, bukan sebagai fakta.

---

## 1. Overview, Prinsip & Stack Terverifikasi

### A. Posisi kategori

Kategori 4 adalah **Kriptografi, Keamanan & Privasi** (#56–#70, 15 tools). Kategori ini adalah saudara kandung Kategori 12 (Audit Keamanan Defensif & AppSec, #151–#170): Kategori 12 **meng-audit artefak** (header, HAR, SBOM, sertifikat, SAML), Kategori 4 **menyediakan primitif kriptografi itu sendiri** (hash, enkripsi, KDF, kunci, mnemonic, TOTP, encoding). Perbedaan keduanya ditegaskan di §4 agar tidak ada tool yang menduplikasi fungsi.

Slug kategori (mengikuti `categorySlug()` seperti kategori lain): `kriptografi-keamanan-privasi`. Judul tampilan: "Kriptografi, Keamanan & Privasi".

### B. Prinsip non-negosiable

1. **100% client-side, zero-upload, zero backend.** Semua kriptografi berjalan di perangkat pengguna (Wasm di Web Worker, atau WebCrypto/JS). Tidak ada satu pun byte kunci privat, seed, password, atau plaintext yang keluar dari perangkat.
2. **Kunci privat / seed / password TIDAK PERNAH meninggalkan perangkat, TIDAK PERNAH disimpan, TIDAK PERNAH di-log.** Tidak ada `localStorage`, `IndexedDB`, cookie, atau `console.log` yang menyimpan materi rahasia. Satu-satunya pengecualian penyimpanan di seluruh situs adalah checklist ASVS #168 (bukan materi rahasia) — kategori ini **tidak punya pengecualian**.
3. **Tidak ada telemetri.** Tidak ada *analytics*, *error reporting*, atau *beacon* yang membawa input pengguna.
4. **Jangan pernah membuat *cracker* / *stealer* / alat ofensif.** Tidak ada *brute-force*, *dictionary attack*, *hash cracker*, atau pemindai kerentanan terhadap target pihak ketiga. Tool #58 mengukur kekuatan password milik pengguna sendiri; tool #63 memverifikasi hash milik pengguna sendiri.
5. **Jangan pernah *roll your own crypto*.** Hanya memakai primitif dari stdlib Go 1.27, `golang.org/x/crypto` v0.60.0, dan pustaka yang tercantum di §1.C — semuanya sudah diaudit publik dan diverifikasi versinya. Algoritma buatan sendiri hanya diizinkan untuk **encoding** (Ascii85/Z85, §2 #64) dan **format envelope** (#59), bukan untuk primitif kriptografi.
6. **Label kejujuran pada algoritma lawas.** MD5 dan SHA-1 **tidak pernah** disebut "aman" — hanya "lawas / untuk checksum & kompatibilitas". RSA diberi label "jalur lawas" (depresiasi pasca-2030, §1.D). Setiap hasil yang memakai algoritma lawas menampilkan peringatan di UI.
7. **Setiap tool adalah *workspace* utuh, bukan sekadar form.** Sesuai standar pemilik: viewer dan hasil dirancang matang (editor + hasil berdampingan, statistik, salin/unduh, contoh, diagnostik). Lihat persyaratan UI di tiap tool §2.

### C. Stack & versi terverifikasi (Desember 2026)

Seluruh runtime dan pustaka di bawah ini telah diverifikasi terhadap rilis stabil terbaru. **Hanya versi yang tercantum di sini yang boleh dipakai** (pin eksak di `go.mod` / `package.json`).

| Komponen | Paket / Runtime | Versi Terverifikasi | Metode verifikasi | Peran Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Go** | Go (`GOOS=js GOARCH=wasm`) | **`1.27.4`** | `go version` | Toolchain; stdlib `crypto/mlkem`, `crypto/mldsa`, `crypto/sha3`, `crypto/hkdf`, `crypto/pbkdf2`, `uuid` (baru di 1.27) |
| **TinyGo** | TinyGo (`-target wasm -opt=z -no-debug`) | **`v0.45.0`** (LLVM 22.1.4, memakai Go 1.27.4) | `tinygo version` | Kompilasi `crypto-lite.wasm` & `crypto-heavy.wasm` |
| **BLAKE3** | `lukechampine.com/blake3` | **`v1.5.3`** (23 Nov 2026) | `go list -m -versions` + probe TinyGo | Hash BLAKE3 (#56, #57) |
| **KDF & SSH** | `golang.org/x/crypto` | **`v0.60.0`** (4 Des 2026; butuh `go >= 1.26.0`) | `go list -m -versions` + `go doc` + probe TinyGo | Argon2id, bcrypt, `ssh` (#63, #69) |
| **UUID** | `github.com/google/uuid` | **`v1.6.0`** | `go list -m -versions` + baca sumber (`version7.go`) + probe TinyGo | UUID v4 & v7 (#65) |
| **ULID** | `github.com/oklog/ulid/v2` | **`v2.1.2`** (23 Jul 2026) | `go list -m -versions` + baca sumber + probe TinyGo | ULID (#65) |
| **NanoID** | `github.com/matoous/go-nanoid/v2` | **`v2.1.0`** | `go list -m -versions` + probe TinyGo | NanoID (#65) |
| **TOTP/HOTP** | `github.com/pquerna/otp` | **`v1.5.0`** (31 Des 2024; komit terakhir 7 Agu 2025 — stabil tapi tidak aktif) | `go list -m -versions` + GitHub API + probe TinyGo | TOTP/HOTP (#68) |
| **Base58** | `github.com/mr-tron/base58` | **`v1.3.1`** (26 Nov 2026) | `go list -m -versions` + inspeksi *module cache* (bersih, tanpa `alphabet.a`) + probe TinyGo | Base58 (#64) |
| **Kekuatan password (JS)** | `@zxcvbn-ts/core` + `@zxcvbn-ts/language-common` + `@zxcvbn-ts/language-en` | **`4.3.0`** + **`4.2.0`** + **`4.1.2`** (14 Nov 2026) | `npm view` + baca `.d.ts` paket terbitan (`ZxcvbnFactory`, `check`/`checkAsync`, `Options`) | Penilai kekuatan password (#58) |
| **QR Code (JS)** | `qrcode-generator` | **`2.0.4`** (7 Agu 2025; **nol dependensi**) | `npm view` | QR `otpauth://` (#68) |
| **CSP Evaluator (JS)** | `csp_evaluator` | **`1.1.8`** (26 Mei 2026; sudah dipakai #152) | `npm view` | Evaluasi CSP hasil *builder* (#70) |
| **Stdlib Go 1.27** | `crypto/md5`, `crypto/sha1`, `crypto/sha256`, `crypto/sha512`, `crypto/sha3`, `crypto/hmac`, `crypto/hkdf`, `crypto/pbkdf2`, `crypto/aes`, `crypto/cipher`, `crypto/rsa`, `crypto/ecdsa`, `crypto/ed25519`, `crypto/x509`, `crypto/mlkem`, `crypto/mldsa`, `crypto/rand` | **Go 1.27.4** | `go doc` + probe TinyGo | Semua primitif inti (#56–#69) |

**Terverifikasi tapi TIDAK dipakai di v1** (dicatat agar tidak diimpor tanpa alasan):

| Pustaka | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| `@noble/hashes` | **2.4.0** (27 Agu 2026; ekspor terverifikasi: `sha3.js`, `blake3.js`, `argon2.js`, `pbkdf2.js`, `hkdf.js`, `hmac.js`, `legacy.js` berisi `md5`/`sha1`) | Semua hash sudah dicakup Wasm; ini hanya *fallback* bila satu handler TinyGo gagal (aturan eskalasi §3). |
| `@scure/bip39` | **2.4.0** (28 Agu 2026; API terverifikasi: `generateMnemonic`, `mnemonicToEntropy`, `entropyToMnemonic`, `wordlist` Inggris) | BIP39 diimplementasi sendiri dari stdlib + wordlist resmi (§2 #66) agar jalur mnemonic sepenuhnya teraudit di repo dan tidak ada salinan wordlist kedua. |
| `nanoid` (JS) | **6.0.2** (5 Okt 2026) | NanoID sudah dicakup `go-nanoid/v2` di Wasm. |
| `qrcode` | **1.5.4** (13 Nov 2025; dependensi `pngjs`, `yargs`, `dijkstrajs`) | `qrcode-generator` 2.0.4 dipilih karena nol dependensi dan lebih kecil. |
| `github.com/zeebo/blake3` | **v0.2.4** (14 Agu 2024) | `lukechampine.com/blake3` v1.5.3 dipilih (lebih baru, terawat). |
| `github.com/cosmos/go-bip39` | **v1.0.0** (satu-satunya versi; status perawatan tidak diketahui) | Tidak dipakai; BIP39 implementasi sendiri (§2 #66). |

### D. Konteks standar Desember 2026 (dasar rekomendasi parameter)

1. **NIST IR 8547 final (27 Okt 2026), *Transition to Post-Quantum Cryptography Standards*.** Semua algoritma kunci-publik yang rentan kuantum (RSA, ECDSA, EdDSA, DH, MQV) **didepresiasi setelah 2030 pada semua kekuatan yang disetujui** (termasuk RSA-3072, P-256, Ed25519 — berbeda dari draf 2024 yang hanya mendepresiasi level 112-bit) dan **dilarang setelah 2035**. **ML-KEM-768 adalah parameter set default yang direkomendasikan NIST.** Tenggat federal (EO 14412, OMB M-26-15): KEM pasca-kuantum untuk aset bernilai tinggi paling lambat **31 Des 2030**, tanda tangan digital pasca-kuantum paling lambat **31 Des 2031**. Implikasi untuk kategori ini: #60 memberi label "jalur lawas" pada RSA/ECDSA/Ed25519 dan merekomendasikan Ed25519 untuk kebutuhan kini + ML-DSA untuk kesiapan pasca-kuantum; #61 adalah alat migrasi.
2. **OWASP Password Storage Cheat Sheet (diakses langsung, Des 2026).** PBKDF2-HMAC-SHA-256: **600.000 iterasi** (direkomendasikan); PBKDF2-HMAC-SHA-512: **220.000 iterasi**; PBKDF2-HMAC-SHA-1: 1.400.000 iterasi — **hanya lawas, jangan pilih untuk sistem baru**. Argon2id: **m=19456 (19 MiB), t=2, p=1**. (Catatan: dataset resmi ASVS 5.0.0 di repo ini tidak memuat angka iterasi PBKDF2 sama sekali — klaim "ASVS 5.0.0 menulis 210.000" dari laporan riset **tidak dapat diverifikasi** dan tidak dipakai di sini; yang dipakai adalah angka OWASP dari halaman resminya.)
3. **BIP39 di bawah lisensi MIT** (teks spesifikasi: "*This BIP falls under the MIT License*"). Wordlist Inggris resmi `bip-0039/english.txt`: **2.048 kata**, SHA-256 `2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda` (diverifikasi dengan unduh langsung), kata pertama `abandon`, terakhir `zoo`, tidak berubah sejak 7 Feb 2014. BIP39 **sangat tidak menganjurkan** wordlist non-Inggris untuk pembuatan mnemonic — maka v1 hanya memakai wordlist Inggris.
4. **WebCrypto Ed25519 adalah Baseline 2025** (Chrome 137 terakhir mengirimkannya). Relevan sebagai konteks saja: #60 memakai Ed25519 stdlib Go di Wasm (bukan WebCrypto), sehingga dukungan browser tidak menjadi batasan; WebCrypto dipakai untuk `crypto.getRandomValues` (#58, tersedia luas sejak 2017) dan sudah dipakai #165.

---

## 2. Matriks Spesifikasi Detail 15 Tools (#56–#70)

Slug yang diusulkan di bawah ini mengikuti konvensi registry (`kebab-case`, bahasa Inggris singkat, konsisten dengan `json-yaml-converter`, `site-reachability-checker`). Slug final diputuskan pada tahap adaptasi.

### #56 — Multi-Algorithm Hash Generator (`hash-generator`)

- **Tujuan.** Menghitung *digest* dari teks atau file kecil dengan banyak algoritma sekaligus, untuk checksum, verifikasi integritas, dan perbandingan lintas implementasi.
- **Algoritma & standar.** MD5 (RFC 1321), SHA-1 (FIPS 180-4), SHA-256 / SHA-384 / SHA-512 (FIPS 180-4), SHA-3 224/256/384/512 (FIPS 202), BLAKE3 (draft resmi BLAKE3, bukan varian lain). Output hex (huruf kecil) + Base64.
- **Engine: `crypto-lite.wasm` (TinyGo).** Justifikasi: `crypto/sha3` terverifikasi lewat `go doc` + probe p10; `lukechampine/blake3` v1.5.3 terverifikasi lewat probe p03 (191.811 B mentah); seluruh hash stdlib tercakup dalam probe gabungan p13.
- **Pustaka (pin).** Stdlib Go 1.27 (`crypto/md5`, `crypto/sha1`, `crypto/sha256`, `crypto/sha512`, `crypto/sha3`) + `lukechampine.com/blake3` **v1.5.3**.
- **UI/UX (workspace).** Editor teks di kiri (dengan *sample* + *paste* + *clear* + hitung byte), panel hasil di kanan: tabel semua algoritma sekaligus dengan tombol salin per baris, indikator "hash berubah saat mengetik" (*debounce* adaptif seperti dev-lite: 80 ms / <100 KB, 250 ms / 100 KB–2 MB, tombol manual >2 MB), mode bandingkan (tempel hash yang diharapkan → cocok/tidak). Input file kecil (≤25 MB) dihitung di Worker.
- **Catatan keamanan.** MD5 dan SHA-1 ditandai **"Lawas — jangan pakai untuk keamanan, hanya checksum/kompatibilitas"** di setiap baris hasilnya; tidak ada klaim "aman" untuk keduanya. SHA-256 adalah default yang disorot. Teks input tidak pernah di-log.

### #57 — File Checksum Verifier (`file-checksum-verifier`)

- **Tujuan.** Memverifikasi integritas satu file terhadap hash yang diharapkan (tempel hash dari sumber unduhan), untuk mendeteksi unduhan rusak atau tertukar.
- **Algoritma & standar.** Sama dengan #56 (MD5, SHA-1, SHA-256/384/512, SHA-3, BLAKE3). Perbandingan memakai `subtle.ConstantTimeCompare` bila panjang sama (dan perbandingan panjang dulu bila berbeda).
- **Engine: `crypto-lite.wasm` (TinyGo).** Justifikasi: sama dengan #56; hashing file dilakukan **streaming per chunk** di Worker (file tidak pernah dimuat utuh ke memori JS — batas 25 MB tetap berlaku sebagai guardrail).
- **Pustaka (pin).** Sama dengan #56.
- **UI/UX (workspace).** *Drop zone* besar + daftar file antrean (satu file aktif per verifikasi, seperti pola antrean image-pipeline), kolom hash yang diharapkan (tempel, dengan deteksi otomatis algoritma dari panjang hex: 32 MD5 / 40 SHA-1 / 64 SHA-256 / 96 SHA-384 / 128 SHA-512 — BLAKE3 dan SHA-3 harus dipilih manual karena panjangnya sama dengan SHA-2), kartu verdict besar **COCOK / TIDAK COCOK** (hijau/merah) + tabel semua digest file, *progress bar* hashing.
- **Catatan keamanan.** Verdict "COCOK" hanya berarti file sama dengan hash yang ditempel — bukan berarti file aman dari malware. Tuliskan itu di UI. Hash yang ditempel pengguna tidak pernah di-log.

### #58 — Password Generator & Entropy Checker (`password-generator`)

- **Tujuan.** Membuat password acak yang kuat (CSPRNG) dan menilai kekuatan password yang diketik pengguna — tanpa password itu pernah keluar dari perangkat.
- **Algoritma & standar.** Generator: `crypto.getRandomValues` (WebCrypto CSPRNG) atas alfabet yang dipilih pengguna; entropi ditampilkan sebagai bit (`log2(|alfabet|^panjang)`); penilai kekuatan: **zxcvbn-ts** (skor 0–4, estimasi waktu retak, urutan serangan, saran perbaikan).
- **Engine: plain JS (Tier 3, tanpa Wasm).** Justifikasi: generator memakai WebCrypto bawaan browser; zxcvbn-ts adalah pustaka JS murni — tidak ada alasan memakai Wasm.
- **Pustaka (pin).** `@zxcvbn-ts/core` **4.3.0** + `@zxcvbn-ts/language-common` **4.2.0** + `@zxcvbn-ts/language-en` **4.1.2**. API terverifikasi dari `.d.ts` paket terbitan: `new ZxcvbnFactory(options?)`, `check(password, userInputs?)` / `checkAsync(password, userInputs?)`, `Options` dengan `dictionary` / `translations` / `graphs` (set yang direkomendasikan ada di `language-common` + `language-en`).
- **UI/UX (workspace).** Dua mode dalam satu halaman: (a) **Generator** — slider panjang (default 16, rentang 8–64), *toggle* set karakter (huruf kecil/besar, angka, simbol; minimal satu set aktif), tombol "Buat" + tombol salin (tanpa auto-copy), meter entropi (bit) + label kekuatan; (b) **Pemeriksa** — kolom password (dengan *show/hide*), skor zxcvbn 0–4 dengan warna, estimasi waktu retak, daftar pola yang ditemukan (mis. "nama + tahun", "keyboard walk"), saran perbaikan. Password tidak pernah disimpan, tidak pernah ada di URL, tidak pernah di-log; kolom pemeriksa dikosongkan saat navigasi pergi.
- **Catatan keamanan.** **Jangan pernah** memakai `Math.random` untuk generator (CSPRNG wajib). **Jangan pernah** memakai `zxcvbn` Dropbox (ditinggalkan sejak 2017, jebakan §5.3). Skor zxcvbn adalah estimasi, bukan jaminan — tulis di UI. Opsi "mudah diingat / *passphrase* kata" **tidak** disediakan di v1 (frasa kata menurunkan entropi per karakter dan butuh wordlist yang diaudit — di luar cakupan).

### #59 — AES-GCM Text & File Encryptor / Decryptor (`aes-gcm-encryptor`)

- **Tujuan.** Enkripsi simetris teks dan file dengan AES-GCM (AEAD) memakai password, untuk berbagi rahasia lewat kanal tidak aman.
- **Algoritma & standar.** AES-128/192/256-GCM (NIST SP 800-38D), nonce acak 96-bit **baru di setiap enkripsi** (tidak pernah dipakai ulang), kunci dari password via **PBKDF2-HMAC-SHA-256, 600.000 iterasi** (OWASP, §1.D) dengan salt acak 16 byte; atau kunci mentah 256-bit yang ditempel (hex/Base64). **Format envelope v1 (dipin di sini):** `ftk1.<base64url(salt[16] || nonce[12] || ciphertext+tag[16])>` — dekripsi menolak format lain dengan error `INVALID_ENVELOPE`. File: batas 25 MB, diproses utuh di Worker.
- **Engine: `crypto-lite.wasm` (TinyGo).** Justifikasi: `crypto/aes` + `cipher.NewGCM` + `crypto/pbkdf2` tercakup dalam probe gabungan p13; PBKDF2 memakai **tanda tangan generik baru Go 1.27** (hash dulu, §5.9).
- **Pustaka (pin).** Stdlib Go 1.27 (`crypto/aes`, `crypto/cipher`, `crypto/pbkdf2`, `crypto/rand`, `crypto/sha256`). Tanpa dependensi eksternal.
- **UI/UX (workspace).** Dua panel: (a) **Enkripsi** — editor teks / *drop file*, kolom password (+ konfirmasi), pilih AES-128/192/256 (default 256), tombol enkripsi, hasil envelope + tombol salin/unduh (`.ftk1.txt` untuk teks, `<nama>.enc` untuk file); (b) **Dekripsi** — tempel envelope / *drop file* `.enc`, kolom password, hasil plaintext atau file unduhan. Indikator kekuatan password (ringan, dari #58 — tanpa zxcvbn penuh, cukup entropi) di samping kolom password.
- **Catatan keamanan.** Gagal autentikasi GCM **hanya** menghasilkan pesan "Password salah atau data rusak / telah diubah" — jangan pernah membedakan keduanya (orakel). **Tidak ada pemulihan password**: tulis besar di UI bahwa password yang hilang = data hilang permanen. Jangan pernah menawarkan ECB/CBC. Nonce tidak pernah ditampilkan sebagai "kunci". Envelope yang ditempel pengguna tidak pernah di-log.

### #60 — RSA / Ed25519 Key Pair Generator (`key-pair-generator`)

- **Tujuan.** Membuat pasangan kunci asimetris untuk SSH, TLS, tanda tangan, dan enkripsi — dengan ekspor format standar.
- **Algoritma & standar.** **Ed25519** (RFC 8032; kunci publik 32 byte, tanda tangan 64 byte) — **direkomendasikan untuk kunci baru**; **ECDSA P-256/P-384/P-521** (FIPS 186-5); **RSA-2048/3072/4096** (FIPS 186-5) — **diberi label "jalur lawas"** karena NIST IR 8547 final mendepresiasi RSA setelah 2030 dan melarangnya setelah 2035 (§1.D). Default: Ed25519. Ekspor: kunci privat **PKCS#8 PEM** (`x509.MarshalPKCS8PrivateKey`), kunci publik **SPKI PEM** (`x509.MarshalPKIXPublicKey`), JWK (dibangun manual, tanpa `encoding/json`), dan baris OpenSSH `authorized_keys` (format wire SSH dibangun manual per RFC 4253 §6.6 / RFC 8709: string nama-algoritma + string kunci).
- **Engine: `crypto-lite.wasm` (TinyGo) — BERUBAH dari tebakan "Go" di master plan.** Justifikasi: `rsa.GenerateKey(2048)`, `ecdsa.GenerateKey(P-256)`, `ed25519.GenerateKey` semuanya tercakup dalam probe gabungan p13 (Brotli total 346,2 KB).
- **Pustaka (pin).** Stdlib Go 1.27 (`crypto/rsa`, `crypto/ecdsa`, `crypto/ed25519`, `crypto/x509`, `crypto/rand`). Tanpa dependensi eksternal.
- **UI/UX (workspace).** Pemilih algoritma + ukuran kunci dengan kartu penjelasan per algoritma (termasuk label depresiasi RSA + rekomendasi Ed25519), tombol "Buat kunci" (berjalan di Worker dengan indikator progres — pembuatan kunci RSA lambat), viewer dua kolom: kunci publik (selalu terlihat, tombol salin) dan kunci privat (ter-masking secara default, tombol "tampilkan sekali" + unduh `.pem`), sidik jari kunci (SHA-256, format seperti #69) di bawah setiap kunci.
- **Catatan keamanan.** Kunci privat **ditampilkan sekali, tidak pernah disimpan, tidak pernah di-log**; halaman memperingatkan agar kunci privat segera diunduh dan disimpan di tempat aman, lalu halaman dibersihkan. **Waktu pembuatan RSA-4096 di Wasm belum diukur** (probe hanya menautkan `GenerateKey(2048)`) — implementasi wajib memakai Worker + progres + batas waktu; bila RSA-4096 melebihi 30 detik di perangkat uji, default tetap 2048 dan 4096 diberi label "lambat". Kunci yang dibuat di browser **bukan** pengganti HSM/KMS untuk produksi kritikal — tulis di UI.

### #61 — Post-Quantum Key Generator (ML-KEM / ML-DSA) (`post-quantum-key-generator`)

- **Tujuan.** Membuat pasangan kunci pasca-kuantum dan mendemonstrasikan cara kerjanya (enkapsulasi KEM + tanda tangan DSA), sebagai alat migrasi menuju standar NIST pasca-kuantum.
- **Algoritma & standar.** **ML-KEM-768 (default — direkomendasikan NIST)** dan ML-KEM-1024 (FIPS 203); **ML-DSA-44 (default — direkomendasikan Go)** , ML-DSA-65, ML-DSA-87 (FIPS 204). **Tidak ada ML-KEM-512** — tidak ada di stdlib Go (§5.4). Ukuran yang terverifikasi: ML-KEM `SharedKeySize=32`, `SeedSize=64`, `CiphertextSize768=1088`, `EncapsulationKeySize768=1184`, `CiphertextSize1024=1568`, `EncapsulationKeySize1024=1568`; ML-DSA `PrivateKeySize=32` (bentuk seed). Ukuran kunci publik / tanda tangan ML-DSA **ditampilkan dari pustaka saat runtime** (`Parameters.PublicKeySize()` / `SignatureSize()`), bukan di-hardcode di spesifikasi ini.
- **Engine: `crypto-heavy.wasm` (TinyGo) — BERUBAH dari tebakan "Go" di master plan.** Justifikasi: `crypto/mldsa` terverifikasi lewat probe p01 (663.604 B mentah, sendirian) dan `crypto/mlkem` lewat probe gabungan p14 (bersama x509 + ssh: Brotli total 332,5 KB).
- **Pustaka (pin).** Stdlib Go 1.27 (`crypto/mlkem`, `crypto/mldsa`) saja. Tanpa dependensi eksternal.
- **UI/UX (workspace).** Pemilih parameter set dengan kartu perbandingan ukuran (kunci publik / kunci privat / ciphertext / tanda tangan, dalam byte, diambil dari pustaka), tiga mode demo: (a) **Buat kunci** — ekspor seed 64-byte (`PrivateKey.Bytes()`), kunci publik, kunci privat (Base64/hex + unduh); (b) **Demo KEM** — enkapsulasi → tampilkan *shared secret* + ciphertext → dekapsulasi → verifikasi *shared secret* sama (dengan indikator "sama ✓"); (c) **Demo tanda tangan** — tanda tangani pesan contoh → verifikasi (termasuk demo verifikasi gagal bila pesan diubah satu byte). Opsi konteks ML-DSA (≤255 byte, `Options{Context}`).
- **Catatan keamanan.** Tuliskan konteks dengan jujur: PQC adalah standar baru (FIPS 203/204, Agu 2024); kunci ML-KEM/ML-DSA **besar** (orde kilobyte) dan belum didukung luas oleh TLS/SSH di 2026 — alat ini untuk kesiapan migrasi dan edukasi, bukan klaim "TLS pasca-kuantum" (lihat jebakan §5.11: ML-DSA **tidak** ada di *handshake* TLS Go 1.27.4). Kunci privat (seed) diperlakukan seperti kunci lain: tampil sekali, tidak disimpan, tidak di-log.

### #62 — HMAC Generator & Verifier (`hmac-generator`)

- **Tujuan.** Membuat dan memverifikasi *message authentication code* berbasis hash, untuk integritas + autentikasi pesan dan *webhook signature*.
- **Algoritma & standar.** HMAC-SHA-256/384/512 (RFC 2104, FIPS 198-1), HMAC-SHA-3 (256/512), HMAC-SHA-1 (**label lawas**). Kunci: teks / hex / Base64 / dibuat acak (32 byte). Verifikasi memakai `hmac.Equal` (*constant-time*).
- **Engine: `crypto-lite.wasm` (TinyGo).** Justifikasi: `crypto/hmac` + seluruh hash tercakup dalam probe p13.
- **Pustaka (pin).** Stdlib Go 1.27 (`crypto/hmac`, `crypto/sha256`, `crypto/sha512`, `crypto/sha3`, `crypto/sha1`).
- **UI/UX (workspace).** Editor pesan + kolom kunci (dengan generator kunci acak), tabel hasil semua varian HMAC sekaligus, mode **Verifikasi** (tempel HMAC yang diharapkan → verdict COCOK/TIDAK COCOK), vektor uji RFC 4231 sebagai contoh sekali klik.
- **Catatan keamanan.** HMAC-SHA-1 hanya untuk verifikasi sistem lawas, diberi label lawas. Kunci HMAC yang ditempel tidak pernah di-log. Jelaskan di UI bahwa HMAC membuktikan "pemegang kunci yang sama membuat pesan ini", bukan identitas pengirim.

### #63 — Bcrypt / Argon2id Hash Generator & Verifier (`password-hash-generator`)

- **Tujuan.** Membuat dan memverifikasi hash password yang aman untuk disimpan (bukan enkripsi password), untuk developer yang membangun login.
- **Algoritma & standar.** **bcrypt** (`$2a$`/`$2b$`, cost default **10** = `DefaultCost`, rentang 4–31) dan **Argon2id** parameter **OWASP: m=19456 (19 MiB), t=2, p=1** (§1.D). Format keluaran Argon2id: string PHC `$argon2id$v=19$m=19456,t=2,p=1$<salt-b64>$<hash-b64>` (dipin di sini agar hash yang dibuat tool ini dapat diverifikasi tool lain dan sebaliknya). Opsi pertama RFC 9106 (t=1, m=2 GiB, threads=4) **tidak** dipakai — 2 GiB tidak muat di Wasm browser.
- **Engine: `crypto-lite.wasm` (TinyGo) — BERUBAH dari tebakan "Go" di master plan.** Justifikasi: `x/crypto/argon2` terverifikasi lewat probe p04 (189.747 B) dan `x/crypto/bcrypt` lewat probe p05 (207.936 B); keduanya tercakup dalam probe gabungan p13.
- **Pustaka (pin).** `golang.org/x/crypto` **v0.60.0** (`argon2.IDKey`, `bcrypt.GenerateFromPassword` / `CompareHashAndPassword` / `Cost`).
- **UI/UX (workspace).** Kolom password (+ konfirmasi) dengan *show/hide*, pemilih algoritma (bcrypt / Argon2id) dengan kartu parameter yang dapat diubah (cost bcrypt; m/t/p Argon2id — dengan peringatan bila parameter diubah dari rekomendasi OWASP), tombol "Hash" (berjalan di Worker dengan indikator progres karena hashing memang lambat), hasil hash + tombol salin, mode **Verifikasi** (tempel hash + password → COCOK/TIDAK COCOK).
- **Catatan keamanan.** **Batas 72 byte password bcrypt** (`ErrPasswordTooLong`) — UI wajib menolak/memperingatkan password lebih panjang sebelum hashing (§5.6). Hashing lambat adalah fitur (bukan bug): jangan pernah menawarkan "mode cepat". Password tidak pernah disimpan/di-log. Tuliskan di UI bahwa hash bcrypt/Argon2id **bukan enkripsi** dan tidak dapat "didekripsi".

### #64 — Base32 / Base58 / Base64 / Base85 Encoder & Decoder (`base-encoder-decoder`)

- **Tujuan.** Encode/decode antar representasi teks biner yang dipakai di token, kunci, dan URL — dengan penanda jelas bahwa ini **bukan enkripsi**.
- **Algoritma & standar.** Base64 standar + URL-safe (RFC 4648, dengan/tanpa *padding*), Base32 (RFC 4648, dengan/tanpa *padding*), Base58 alfabet Bitcoin, **Ascii85 (Adobe)** dan **Z85 (ZeroMQ, RFC 32)**. Base85 varian RFC 1924 **tidak** diimplementasi di v1. Ascii85 dan Z85 **tidak saling bertukar** (§5.8) — UI tidak pernah menebak otomatis di antara keduanya.
- **Engine: `crypto-lite.wasm` (TinyGo).** Justifikasi: `encoding/base32` + `encoding/base64` stdlib dan `mr-tron/base58` tercakup dalam probe p13 (p09: 173.180 B mentah untuk base58 saja).
- **Pustaka (pin).** Stdlib Go 1.27 (`encoding/base32`, `encoding/base64`) + `github.com/mr-tron/base58` **v1.3.1** + **implementasi sendiri** untuk Ascii85 dan Z85 (masing-masing ~40 baris, diuji terhadap vektor uji Adobe/Z85) — tidak ada dependensi Base85 eksternal.
- **UI/UX (workspace).** Editor dua arah (ketik di satu sisi → hasil langsung di sisi lain, *debounce* seperti dev-lite), pemilih varian (Base64 / Base64URL / Base32 / Base58 / Ascii85 / Z85) dengan kartu penjelasan per varian, mode teks + mode file kecil (≤25 MB, hasil unduh), deteksi otomatis **hanya** antara Base64 vs Base64URL vs Base32 (dari alfabet + panjang) — tidak pernah antara Ascii85/Z85.
- **Catatan keamanan.** **DILARANG KERAS memakai `golibs.io/base58`** — paket itu mengandung *backdoor* Des 2026 yang menyamar sebagai `mr-tron/base58` (§5.1). Label besar di UI: "Base encoding **bukan enkripsi** — siapa pun dapat mendekode ini". Input yang didekode tidak pernah di-log.

### #65 — UUID (v4, v7) / ULID / NanoID Bulk Generator (`uuid-ulid-nanoid-generator`)

- **Tujuan.** Membuat identifier unik dalam jumlah besar (v4 acak, v7 terurut-waktu, ULID, NanoID) untuk *database key*, *request id*, dan *seed data*.
- **Algoritma & standar.** UUID v4 (RFC 9562, 122 bit acak) dan **UUID v7** (RFC 9562, *timestamp* milidetik + monotonik dalam satu proses), ULID (spesifikasi ULID: 48-bit *timestamp* + 80-bit acak, Crockford Base32), NanoID (alfabet default `A-Za-z0-9_-`, panjang default 21).
- **Engine: `crypto-lite.wasm` (TinyGo).** Justifikasi: `google/uuid` probe p06 (280.995 B), `oklog/ulid` probe p07 (191.063 B), `go-nanoid` probe p12 (172.054 B); ketiganya tercakup dalam probe p13.
- **Pustaka (pin).** `github.com/google/uuid` **v1.6.0** (untuk v4 **dan** v7) + `github.com/oklog/ulid/v2` **v2.1.2** + `github.com/matoous/go-nanoid/v2` **v2.1.0**. **Stdlib `uuid` Go 1.27 TIDAK dipakai** — alasannya tercatat di §6: API-nya minimal (tanpa `Version()`/`Time()`) dan monotonisitas `NewV7`-nya **belum diverifikasi dari sumber**, sementara `google/uuid` v1.6.0 monotonisitasnya **terbukti dari sumber** (`version7.go`: `lastV7time` + mutex → `(milli<<12 + seq)` selalu lebih besar dari panggilan sebelumnya, RFC 9562 §6.2 metode 2).
- **UI/UX (workspace).** Pemilih jenis ID (UUID v4 / UUID v7 / ULID / NanoID + panjang & alfabet kustom untuk NanoID), jumlah bulk (1–10.000), tombol "Buat", daftar hasil dengan *virtualisasi* bila ribuan baris (jangan render 10.000 baris DOM sekaligus), pemeriksaan duplikat otomatis di dalam satu batch (laporan "0 duplikat dari 10.000"), unduh `.txt` / `.json` / `.csv`, tombol salin semua.
- **Catatan keamanan.** UUID v7 monotonik **hanya dijamin dalam satu proses/batch** (state `lastV7time` milik proses) — jangan janjikan urutan lintas proses; tulis itu di UI. UUID/ULID/NanoID **bukan rahasia** dan **bukan token autentikasi** — jangan dipakai sebagai password atau *secret*. NanoID alfabet kustom yang terlalu kecil diberi peringatan entropi.

### #66 — BIP39 Mnemonic / Passphrase Generator (`bip39-mnemonic-generator`)

- **Tujuan.** Membuat *recovery phrase* BIP39 (12/15/18/21/24 kata) dan menurunkan *seed* 64-byte darinya, untuk dompet kripto — dengan peringatan keamanan paling keras di seluruh kategori.
- **Algoritma & standar.** BIP39: entropi 128/160/192/224/256 bit (dari `crypto/rand`) → checksum = bit pertama ENT/32 dari SHA-256(entropi) → 12/15/18/21/24 kata dari wordlist Inggris resmi → *seed* = **PBKDF2-HMAC-SHA-512, 2.048 iterasi, salt `"mnemonic"+passphrase`, output 64 byte**. Normalisasi **NFKD** dilakukan di **lapisan JS klien** (`String.prototype.normalize('NFKD')`) sebelum dikirim ke Wasm — bukan di Go — sehingga tidak butuh dependensi `x/text`. Wordlist Inggris resmi (2.048 kata, ~13 KB teks, SHA-256 `2f5eed53…`, lisensi MIT) di-*embed* via `//go:embed` dan **diasertasi hash-nya saat build** (pola yang sama dengan asersi 345-item ASVS di #168).
- **Engine: `crypto-lite.wasm` (TinyGo).** Justifikasi: `crypto/sha256` + `crypto/pbkdf2` tercakup dalam probe p13; wordlist adalah data statis (~13 KB teks, terukur 13.116 byte).
- **Pustaka (pin).** Stdlib Go 1.27 (`crypto/sha256`, `crypto/pbkdf2`, `crypto/rand`) + **wordlist resmi `bitcoin/bips` `bip-0039/english.txt`** (bukan pustaka). **DILARANG** memakai `github.com/tyler-smith/go-bip39` (repositori **dihapus dari GitHub**, §5.2) dan `github.com/cosmos/go-bip39` v1.0.0 (status perawatan tidak diketahui; tidak dipakai).
- **UI/UX (workspace).** Pemilih jumlah kata (12/15/18/21/24, default 12), tombol "Buat mnemonic baru" (dengan layar peringatan dulu: "Ini adalah kunci dompet Anda. Siapa pun yang melihat 12 kata ini menguasai dompet Anda."), tampilan mnemonic sebagai **kartu kata bernomor** (grid, bukan satu baris teks — memudahkan penulisan di kertas), kolom *passphrase* opsional (BIP39 "25th word", dengan penjelasan), tombol "Turunkan seed" (menampilkan seed hex + tombol salin), mode **Validasi** (tempel mnemonic → periksa keanggotaan wordlist + checksum → VALID/TIDAK VALID + lokasi kata yang salah), tombol unduh `.txt` dengan peringatan.
- **Catatan keamanan (paling keras di kategori ini).** Mnemonic = akses penuh ke dompet. UI wajib menulis: **jangan pernah menempel mnemonic dompet asli yang berisi dana ke situs web mana pun — termasuk tool ini** (tool ini lokal, tetapi kebiasaan itu berbahaya); buat mnemonic hanya di perangkat yang dipercaya; tulis di kertas, jangan difoto/di-screenshot; **tidak ada QR code untuk mnemonic** (pengintai bahu); mnemonic tidak pernah di-*copy* otomatis (tombol salin butuh klik eksplisit + peringatan); mnemonic dibersihkan dari DOM saat navigasi pergi; tidak ada penyimpanan, tidak ada log. Hanya wordlist Inggris di v1 (BIP39 sangat tidak menganjurkan wordlist non-Inggris).

### #67 — X.509 SSL Certificate & CSR Decoder (`x509-csr-decoder`)

- **Tujuan.** Mendekode **satu** sertifikat X.509 atau **CSR** (Certificate Signing Request) field demi field — untuk developer yang memeriksa apa yang sebenarnya ada di dalam PEM/DER sebelum diajukan atau dipasang.
- **Algoritma & standar.** X.509v3 (RFC 5280), CSR PKCS#10 (RFC 2986), PEM (RFC 7468) + DER mentah. Dekode via `crypto/x509`: `ParseCertificate` dan `ParseCertificateRequest`. Menampilkan: subjek, penerbit, SAN (DNS/IP/email/URI), masa berlaku (UTC + WIB), algoritma + ukuran kunci publik, algoritma tanda tangan, ekstensi (KeyUsage, ExtKeyUsage, BasicConstraints), *fingerprint* SHA-256/SHA-1, dan untuk CSR: atribut + ekstensi yang diminta + validitas tanda tangan CSR (`CheckSignature`).
- **Engine: `crypto-heavy.wasm` (TinyGo) — BERUBAH dari tebakan "Go" di master plan.** Justifikasi: `crypto/x509` terverifikasi lewat probe p10 (789.631 B mentah, bersama sha3/hkdf/pbkdf2) dan tercakup dalam probe gabungan p14.
- **Pustaka (pin).** Stdlib Go 1.27 (`crypto/x509`) saja. Tanpa dependensi eksternal.
- **UI/UX (workspace).** Editor tempel PEM/DER (atau *drop file* `.pem`/`.crt`/`.csr`/`.der`), *viewer* struktur berupa pohon field yang dapat dilipat (seperti penampil JSON #36 — tiap field dengan tombol salin), kartu ringkasan di atas (subjek, penerbit, masa berlaku, algoritma kunci), tab **Sertifikat | CSR** (CSR adalah pembeda utama dari #162), tombol unduh hasil sebagai JSON.
- **Catatan keamanan.** Tool ini **mendekode, bukan mengaudit** — tidak ada verdict rantai, kepercayaan, atau kekuatan kunci (itu #162, lihat §4). Jangan pernah menulis "sertifikat ini aman / tidak aman". Sertifikat kedaluwarsa tetap didekode (dengan label tanggal yang jelas, tanpa verdict). Nuansa ML-DSA (Delta 12-13): Go 1.27.4 **menarik ML-DSA dari *handshake* TLS** — inspeksi sertifikat tidak terpengaruh, tetapi #67 **dilarang mengklaim dukungan TLS ML-DSA**. Input PEM pengguna tidak pernah di-log.

### #68 — TOTP / 2FA Code Generator & Tester (`totp-generator`)

- **Tujuan.** Membuat dan menguji kode sekali pakai berbasis waktu (TOTP) dan berbasis counter (HOTP), termasuk pembuatan URI `otpauth://` + QR untuk enrolmen ke aplikasi autentikator.
- **Algoritma & standar.** TOTP (RFC 6238: SHA-1/256/512, 6/8 digit, periode 30 detik default, periode kustom), HOTP (RFC 4226), URI `otpauth://totp/<penerbit>:<akun>?secret=<base32>&issuer=…&algorithm=…&digits=…&period=…` (dokumen Google Authenticator / *de facto* standar). QR memakai `qrcode-generator`.
- **Engine: `crypto-lite.wasm` (TinyGo) untuk komputasi TOTP/HOTP + Tier 3 JS (`qrcode-generator`) untuk render QR.** Justifikasi: `pquerna/otp` v1.5.0 terverifikasi lewat probe p08 (337.260 B) dan tercakup dalam probe p13.
- **Pustaka (pin).** `github.com/pquerna/otp` **v1.5.0** + `qrcode-generator` **2.0.4** (JS, nol dependensi).
- **UI/UX (workspace).** Form enrolmen (penerbit, nama akun, secret Base32 — dengan tombol "buat secret acak" — algoritma, digit, periode) → kartu **kode hidup** dengan cincin hitung mundur 30 detik + kode berikutnya (pratinjau), panel **QR `otpauth://`** (hanya tampil setelah klik eksplisit "Tampilkan QR" + peringatan), mode **Verifikasi kode** (tempel kode 6 digit → COCOK/TIDAK COCOK dengan jendela ±1 langkah), mode **Parse URI** (tempel `otpauth://` → uraikan field-nya).
- **Catatan keamanan.** Secret TOTP adalah materi rahasia: QR hanya tampil atas aksi eksplisit pengguna ("siapa pun yang memindai QR ini mendapat secret Anda"); secret tidak pernah disimpan/di-log. TOTP bergantung pada **jam perangkat** — UI menampilkan selisih jam perangkat vs waktu saat ini dan memperingatkan bila jam miring (kode bisa gagal). `pquerna/otp` stabil tapi tidak aktif (komit terakhir 7 Agu 2025) — dicatat di §6 sebagai risiko perawatan yang diterima.

### #69 — SSH Public Key Fingerprint Inspector (`ssh-fingerprint-inspector`)

- **Tujuan.** Memeriksa kunci publik SSH: menampilkan algoritma, ukuran/kurva kunci, dan sidik jari SHA-256 + MD5 (lawas) — untuk membandingkan sidik jari saat pertama kali terhubung ke server (TOFU).
- **Algoritma & standar.** Format kunci `authorized_keys` OpenSSH (RFC 4253 §6.6) via `ssh.ParseAuthorizedKey`; sidik jari **SHA-256** (Base64 tanpa *padding*, prefiks `SHA256:`) dan **MD5 lawas** (hex berkolon, prefiks `MD5:`) via `ssh.FingerprintSHA256` / `ssh.FingerprintLegacyMD5`. Input PEM SPKI juga diterima (dikonversi dari `x509.ParsePKIXPublicKey`). Tipe kunci `ssh-mldsa44-ed25519` dikenali (ada di `x/crypto` v0.60.0, terverifikasi); tipe `sk-*` (kunci keamanan) bersifat *best effort* dan diberi label bila tidak dikenali.
- **Engine: `crypto-heavy.wasm` (TinyGo) — BERUBAH dari tebakan "Go" di master plan.** Justifikasi: `x/crypto/ssh` terverifikasi lewat probe p11 (711.265 B mentah) dan tercakup dalam probe gabungan p14.
- **Pustaka (pin).** `golang.org/x/crypto` **v0.60.0** (`ssh`) + stdlib Go 1.27 (`crypto/x509` untuk input PEM).
- **UI/UX (workspace).** Editor tempel kunci (satu kunci atau `authorized_keys` multi-baris → daftar kunci), kartu per kunci: algoritma + ukuran/kurva, sidik jari SHA-256 besar (tombol salin) + MD5 kecil berlabel lawas, komentar kunci bila ada; mode **Bandingkan** (tempel sidik jari dari server → COCOK/TIDAK COCOK).
- **Catatan keamanan.** **Tolak kunci privat**: input yang mengandung `OPENSSH PRIVATE KEY` / `BEGIN .* PRIVATE KEY` ditolak dengan error `PRIVATE_KEY_REJECTED` — jangan pernah mem-parse-nya. Sidik jari MD5 hanya untuk membandingkan dengan sistem lawas, selalu berlabel lawas. Kunci publik yang ditempel tidak pernah di-log (kunci publik memang tidak rahasia, tetapi konsistensi tanpa-log tetap dijaga).

### #70 — CSP Header Builder (`csp-builder`)

- **Tujuan.** **Membangun** Content-Security-Policy dari nol lewat panduan (bukan mengevaluasi CSP yang sudah ada) — dengan evaluasi langsung atas hasil bangunannya.
- **Algoritma & standar.** CSP Level 3 (W3C): direktif `default-src`, `script-src`, `style-src`, `img-src`, `connect-src`, `font-src`, `frame-src`, `object-src`, `base-uri`, `form-action`, `frame-ancestors`, `report-uri` / `report-to`, `upgrade-insecure-requests`. Evaluasi hasil memakai `csp_evaluator` 1.1.8 (mesin yang sama dengan #152).
- **Engine: plain JS (Tier 3, tanpa Wasm).** Justifikasi: *builder* adalah logika UI + evaluasi JS; sama dengan #152 yang sudah memakai `csp_evaluator` di JS.
- **Pustaka (pin).** `csp_evaluator` **1.1.8** (sudah ada di repo untuk #152).
- **UI/UX (workspace).** *Builder* terpandu: pilih *preset* (Ketat / SPA / Situs statis / API — semuanya *strict-first*), lalu per direktif: daftar sumber yang diizinkan (tambah/hapus `self`, domain, `nonce-…`, `sha256-…`, dengan validasi format), toggle `report-only`, pratinjau header CSP *live* (teks header + tombol salin), panel **evaluasi** dari `csp_evaluator` atas hasil bangunan (peringatan `unsafe-inline` bila pengguna memaksanya, saran pengetatan), ekspor sebagai string header / snippet `_headers` Cloudflare / tag `<meta>`.
- **Catatan keamanan.** *Builder* **tidak pernah** menyarankan `unsafe-inline`, `unsafe-eval`, atau `*` sebagai default — ketiganya hanya bisa ditambahkan manual oleh pengguna dengan peringatan merah. Tuliskan di UI bahwa CSP yang dibangun di sini adalah titik awal yang harus diuji di *staging* sebelum produksi. CSP yang ditempel/dibangun tidak pernah di-log.

---

## 3. Arsitektur

### A. Keputusan modul: DUA modul TinyGo, TANPA modul Go standar

Keputusan ini **dibuktikan dengan pengukuran, bukan asumsi**. Master plan menebak engine "Go" untuk #60, #61, #63, #67, #69 — kelima tebakan itu **terbantah oleh probe**: semuanya terkompilasi di TinyGo 0.45.0, dan dua modul TinyGo gabungan muat di bawah target Brotli 450 KB.

**Bukti ukuran (probe TinyGo 0.45.0, `-target=wasm -no-debug -opt=z`, 6–7 Des 2026; Brotli diukur dengan kualitas 11, sama seperti `build-wasm.mjs`):**

| Probe | Isi | Mentah | Brotli q11 | Hasil |
| :--- | :--- | :--- | :--- | :--- |
| p01 | `crypto/mldsa` saja | 663.604 B | — | OK |
| p02 | stdlib `uuid` saja | 175.028 B | — | OK |
| p03 | `lukechampine/blake3` v1.5.3 saja | 191.811 B | — | OK |
| p04 | `x/crypto/argon2` saja | 189.747 B | — | OK |
| p05 | `x/crypto/bcrypt` saja | 207.936 B | — | OK |
| p06 | `google/uuid` v1.6.0 saja | 280.995 B | — | OK |
| p07 | `oklog/ulid` v2.1.2 saja | 191.063 B | — | OK |
| p08 | `pquerna/otp` v1.5.0 saja | 337.260 B | — | OK |
| p09 | `mr-tron/base58` v1.3.1 saja | 173.180 B | — | OK |
| p10 | stdlib `sha3`+`hkdf`+`pbkdf2`+`x509` | 789.631 B | — | OK |
| p11 | `x/crypto/ssh` saja | 711.265 B | — | OK |
| p12 | `go-nanoid/v2` v2.1.0 saja | 172.054 B | — | OK |
| **p13-lite** | **Semua handler lite gabungan** (#56, #57, #59, #60, #62, #63, #64, #65, #66, #68) | **1.057.768 B** | **354.517 B (346,2 KB)** | **OK — di bawah target 450 KB** |
| **p14-heavy** | **Semua handler heavy gabungan** (#61 ML-KEM/ML-DSA, #67 x509/CSR, #69 SSH) | **1.471.591 B** | **340.452 B (332,5 KB)** | **OK — di bawah target 450 KB** |

Catatan metodologi (kejujuran pengukuran): tiap probe `main` memanggil satu fungsi dari setiap paket yang diimpor (agar *linker* mempertahankan kodenya); biner probe **tidak pernah dieksekusi** — yang diukur adalah kompilasi + ukuran *link*, bukan perilaku runtime. Modul produksi akan sedikit lebih besar (dispatcher + parsing JSON manual + *handler* lengkap), tetapi margin ke target adalah ~104 KB (lite) dan ~117 KB (heavy) — cukup longgar. Perilaku runtime yang belum diukur (waktu pembuatan RSA-4096, Argon2id di Wasm) dicatat di §6 sebagai pemeriksaan tahap implementasi, bukan asumsi.

**Pembagian modul (final):**

1. **Tier 1 — `crypto-lite.<hash>.wasm` (TinyGo v0.45.0):** #56 Hash, #57 Checksum, #59 AES-GCM, #60 Keygen (RSA/Ed25519/ECDSA), #62 HMAC, #63 Bcrypt/Argon2id, #64 Base, #65 UUID/ULID/NanoID, #66 BIP39, #68 TOTP/HOTP. **Target Brotli ≤450 KB, hard gate 550 KB** (sama seperti `sec-lite`). Terukur 346,2 KB pada probe.
2. **Tier 2 — `crypto-heavy.<hash>.wasm` (TinyGo v0.45.0):** #61 PQC (ML-KEM/ML-DSA), #67 X.509/CSR, #69 SSH. **Target Brotli ≤450 KB, hard gate 550 KB.** Terukur 332,5 KB pada probe. Alasan pemisahan: tiga handler ini adalah tiga probe individual terbesar (663 KB, 790 KB, 711 KB mentah); ketiganya adalah tool frekuensi rendah (keygen/inspeksi, bukan per-ketikan), sehingga *lazy-load* terpisah adalah harga yang tepat.
3. **Tier 3 — Lazy ESM JS (0 KB di halaman lain):** #58 Password Generator (WebCrypto + `@zxcvbn-ts`), #70 CSP Builder (`csp_evaluator`), QR #68 (`qrcode-generator`).

**Tidak ada modul Go standar.** Modul Go (seperti `dev-schema`/`sec-core`, ~9–11 MB mentah / ~2–3 MB Brotli) akan membebani pengguna dengan megabyte ekstra tanpa manfaat apa pun, karena TinyGo sudah membuktikan mampu menangani semua handler. Bila satu handler TinyGo gagal saat implementasi (error kompilasi / *panic* runtime), berlaku **aturan eskalasi compiler** (pola Kategori 3): dilarang memodifikasi *fork* TinyGo — pindahkan handler itu ke modul baru dan perbarui rute pada `crypto-client.ts`. Keputusan itu wajib dilaporkan ke pemilik, bukan diambil diam-diam.

### B. Worker, kontrak & guardrail

- **Dua dedicated Web Worker FIFO** (pola `dev-lite-worker.ts` / `sec-lite-worker.ts`): `crypto-lite-worker.ts` dan `crypto-heavy-worker.ts`. Masing-masing satu antrean FIFO + *stale-job discard* + *adaptive debounce* (80 ms / <100 KB, 250 ms / 100 KB–2 MB, tombol manual >2 MB) + batas keras input **25 MB** (sama seperti dev-lite). Semua eksekusi Wasm di Worker, tidak pernah di *main thread*. Kedua modul memakai **`wasm_exec_tinygo.js` yang sama** (jangan campur dengan `wasm_exec_go.js` — tidak ada modul Go di kategori ini).
- **Kontrak terstandar** (cerminan `WasmResult` kategori lain): `CryptoRequest { action: string, inputBytes?: Uint8Array, optionsJson: string }` → `CryptoResult { ok: boolean, data?: Uint8Array, mimeType?: string, error?: { code: string, message: string } }`. Kode error dipin per tool, mis. `WRONG_PASSWORD_OR_CORRUPT` (#59), `INVALID_ENVELOPE` (#59), `PRIVATE_KEY_REJECTED` (#69), `INVALID_PEM` (#67), `PASSWORD_TOO_LONG` (#63), `INVALID_MNEMONIC` (#66). Pesan error tidak pernah membocorkan input pengguna.
- **Dilarang `encoding/json` dan `fmt` di tool TinyGo** (aturan repo: membengkakkan Wasm ~5x) — parsing JSON manual seperti `sec-lite`/`dev-lite`. Modul Go standar tidak ada, jadi pengecualian `encoding/json/v2` tidak berlaku di kategori ini.
- **CSP: tidak ada origin eksternal baru.** Semua kriptografi lokal; `connect-src` tetap `'self' blob: data:`; tidak ada perubahan `public/_headers` untuk kategori ini (tidak seperti pengecualian per-halaman #171). Pustaka JS (`@zxcvbn-ts`, `csp_evaluator`, `qrcode-generator`) di-*bundle* sebagai *chunk* ESM *lazy* same-origin.
- **Beranda & katalog tetap 0-Wasm.** Kedua modul Wasm hanya dimuat saat pengguna membuka tool yang memakainya (pola *lazy-load* yang sama dengan kategori lain).
- **Gate ukuran di `tool.json` per modul** (`brotliTargetKB: 450`, `brotliGateKB: 550`), ditegakkan `scripts/build-wasm.mjs` seperti modul lain. **Aturan *size probe first* (mengikat, pelajaran DEV-4/SEC-3):** kerangka modul (dispatcher + satu handler per tool) dibangun dan diukur **dahulu** sebelum tool-tool dibangun; bila gate gagal, **STOP + eskalasi ke pemilik** — jangan pernah melonggarkan gate sendiri atau membuang fitur diam-diam.
- **Wordlist BIP39 di-embed** via `//go:embed` dengan **asersi hash SHA-256 saat build** (`2f5eed53…`, §2 #66) — pola yang sama dengan asersi 345-item ASVS di #168. Bila hash tidak cocok, build gagal.
- **Struktur direktori (mengikuti pola kategori lain):**
  - `wasm/tools/crypto-lite/` + `wasm/tools/crypto-heavy/` (entrypoint `main.go`, `tool.json`)
  - `wasm/pkg/cryptolite/` + `wasm/pkg/cryptoheavy/` (handler per tool)
  - `wasm/pkg/cryptolite/wordlist/` (`english.txt` + asersi hash)
  - `src/workers/crypto-lite-worker.ts`, `crypto-heavy-worker.ts`
  - `src/lib/crypto-pipeline/` (`types.ts`, `client.ts`, `workspace.ts`)
  - `src/components/crypto/` (`CodePane`-setara untuk kripto, `SecretViewer.astro` dengan masking default, `VerdictCard.astro`)
  - Registry: 15 entri `src/content/tools/*.json` + 15 pasangan `TOOL_GRADIENTS` berbeda + entri `CATEGORY_INTROS` untuk kategori baru (slug `kriptografi-keamanan-privasi`).

### C. Strategi pengujian & quality gates (wajib lolos sebelum selesai)

- **Tes Go + TinyGo** untuk semua handler (vektor uji dari RFC terkait: RFC 4231 HMAC, RFC 6238 TOTP, RFC 4226 HOTP, RFC 4648 Base32/64, `vectors.json` BIP39 dari trezor/python-mnemonic, KAT dari *testdata* stdlib Go untuk ML-KEM/ML-DSA).
- **Tes Node** untuk klien Worker, envelope #59 (enkripsi→dekripsi *round-trip* + gagal autentikasi bila satu byte diubah), dan UI *state*.
- **Build hijau** (`npm run build`, termasuk `build:wasm` + gate Brotli), **CDP smoke** lewat jalur asli per tool (bukan jalan pintas harness): tiap tool dibuka, contoh dijalankan, hasil diverifikasi, 0 *console error*, 0 *external request*, beranda 0-Wasm.
- **Uji anti-self-XSS**: payload `<img onerror>` di setiap kolom teks (pesan #59/#62, kunci #69, PEM #67) → tidak ada eksekusi, tidak ada elemen `img` di DOM.
- **Uji rahasia**: kunci privat / mnemonic / password yang dibuat tidak muncul di `localStorage`, `console`, atau URL setelah operasi selesai.
- **Pemeriksaan runtime yang belum terukur di probe** (wajib di tahap implementasi): waktu pembuatan RSA-4096 di Wasm; waktu Argon2id (m=19 MiB) di Wasm; waktu PBKDF2 600.000 iterasi di Wasm.

---

## 4. Resolusi Overlap dengan Kategori 12

Dua overlap yang dibiarkan terbuka oleh Delta 12-14 diputuskan di sini. Prinsipnya: **Kategori 12 meng-audit, Kategori 4 menyediakan primitif / membangun**. Bila satu fungsi sudah ada di Kategori 12, tool Kategori 4 tidak boleh mengulanginya — ia harus melakukan hal yang berbeda, dan keduanya saling menautkan.

### A. #67 X.509 & CSR Decoder vs #162 X.509 / PEM Certificate & Chain Auditor

#162 (sudah live, Kategori 12): "Periksa sertifikat dan rantai PEM: validasi tanda tangan antar-sertifikat, kekuatan kunci, SAN, masa berlaku UTC dan WIB, plus kesiapan pasca-kuantum." #162 adalah **auditor**: ia memberi **verdict** (rantai valid/tidak, kunci lemah/kuat, kedaluwarsa, kesiapan PQC).

| Aspek | #67 (Kategori 4) — DECODER | #162 (Kategori 12) — AUDITOR |
| :--- | :--- | :--- |
| **Pertanyaan yang dijawab** | "Apa isi sertifikat/CSR ini, field demi field?" | "Apakah sertifikat/rantai ini dapat dipercaya dan aman?" |
| **CSR (PKCS#10)** | **Ya — pembeda utama.** Dekode CSR lengkap + validitas tanda tangan CSR | Tidak (hanya sertifikat) |
| **Rantai sertifikat** | Tidak — satu sertifikat per tampilan | Ya — validasi tanda tangan antar-sertifikat |
| **Verdict keamanan** | **Tidak ada.** Tidak ada label "aman/tidak aman", "kuat/lemah" | Ya — verdict kekuatan kunci, masa berlaku, PQC |
| **Tampilan** | Pohon struktur field yang dapat dilipat (developer view) | Kartu skor + daftar temuan (auditor view) |
| **Input** | PEM/DER sertifikat **atau** CSR | PEM sertifikat/rantai |
| **Engine** | `crypto-heavy.wasm` (TinyGo) | `sec-core.wasm` (Go) |

Aturan implementasi: #67 **dilarang** menambahkan verdict rantai/kekuatan/kedaluwarsa (bila pengguna butuh itu, tautan "Audit rantai ini di #162" ditampilkan di halaman #67, dan sebaliknya #162 menautkan "Dekode struktur sertifikat ini di #67"). Duplikasi kode `crypto/x509` di dua modul Wasm diterima (modul TinyGo jauh lebih kecil daripada modul Go; berbagi modul lintas kategori akan mengikat rilis kedua kategori).

### B. #70 CSP Builder vs #151 HTTP Security Headers Auditor vs #152 CSP Evaluator & Bypass Checker

#151 (live): menilai **seluruh set header keamanan respons HTTP yang ditempel** (CSP, HSTS, X-Content-Type-Options, dll.) dengan skor A+–F + snippet perbaikan. #152 (live): **mengevaluasi CSP yang sudah ada dan ditempel** dengan mesin Google `csp_evaluator` (menemukan `unsafe-inline`, bypass allowlist, saran CSP ketat).

| Aspek | #70 (Kategori 4) — BUILDER | #152 (Kategori 12) — EVALUATOR | #151 (Kategori 12) — AUDITOR |
| :--- | :--- | :--- | :--- |
| **Pertanyaan yang dijawab** | "Bagaimana cara **membangun** CSP dari nol?" | "Apakah CSP **yang sudah ada** ini aman?" | "Apakah **set header respons** situs ini aman?" |
| **Input** | Pilihan direktif + sumber (dibangun di UI) | CSP yang ditempel pengguna | Blok header respons yang ditempel pengguna |
| **Output utama** | String header CSP + snippet `_headers` / `<meta>` | Daftar bypass + saran pengetatan | Skor A+–F + snippet perbaikan semua header |
| **Cakupan** | Hanya CSP | Hanya CSP | Semua header keamanan (CSP hanya satu di antaranya) |
| **Mesin evaluasi** | `csp_evaluator` 1.1.8 (sama dengan #152) | `csp_evaluator` 1.1.8 | `sec-lite` (TinyGo) |
| **Preset** | Ya — Ketat / SPA / Statis / API | Tidak | Tidak |

Aturan implementasi: #70 memakai `csp_evaluator` untuk **mengevaluasi hasil bangunannya sendiri** (bukan untuk mengaudit CSP tempelan — itu #152). Halaman #70 menautkan "Evaluasi CSP yang sudah ada di #152" dan "Audit seluruh header di #151"; halaman #152 menautkan "Bangun CSP baru di #70". #70 **dilarang** menambahkan skor A+–F (itu #151) atau mode audit header lain.

---

## 5. Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada korpus 2023–2025 rentan melakukan kesalahan pada titik-titik berikut. Semua poin ini berstatus **wajib dipatuhi**:

### Jebakan 1: `golibs.io/base58` adalah backdoor (Des 2026) — jangan pernah impor!

Pada 2–4 Des 2026, organisasi `base-encode` menerbitkan enam paket yang menyamar sebagai `mr-tron/base58`, termasuk `golibs.io/base58` **v1.5.0–v1.5.1** dan `base-encode/base58` **v1.3.1–v1.4.1**. Backdoor bersembunyi di `FastBase58DecodingAlphabet`, terpicu bila string yang didekode ≤30 karakter, lalu mengunduh *stage-2* terenkripsi (AES-256-GCM + kunci Argon2id) dari file `alphabet.a` (ZIP yang dibundel) dan menjalankannya dua kali via `go run` secara *detached*. **Hanya `github.com/mr-tron/base58` v1.3.1 yang boleh dipakai** (sudah diverifikasi bersih: tidak ada `alphabet.a`, ada `hardening_test.go`, `go.mod` menyatakan `module github.com/mr-tron/base58`). Jangan pernah menulis `golibs.io/base58` di `go.mod`, contoh kode, atau dokumentasi.

### Jebakan 2: `github.com/tyler-smith/go-bip39` SUDAH DIHAPUS dari GitHub — jangan pernah impor!

Repositori `tyler-smith/go-bip39` mengembalikan **HTTP 404** di halaman web **dan** GitHub API (diverifikasi 6 Des 2026). Daftar versi yang masih muncul di *Go module proxy* (v1.1.0) **bukan** bukti repo masih ada — proxy menyimpan cache modul yang sudah dihapus. BIP39 **wajib** diimplementasi sendiri dari stdlib + wordlist resmi (§2 #66). Jangan pernah menulis `tyler-smith/go-bip39` di `go.mod` atau contoh kode.

### Jebakan 3: `zxcvbn` Dropbox sudah mati sejak 2017 — wajib `@zxcvbn-ts/core` 4.3.0!

`zxcvbn` (Dropbox) versi terakhir 4.4.2 (npm, Jun 2022) dan **komit GitHub terakhir 13 Okt 2017**. Penggantinya adalah `@zxcvbn-ts/core` **4.3.0** + `language-common` 4.2.0 + `language-en` 4.1.2, dengan API `new ZxcvbnFactory(options?)` → `check(password, userInputs?)` / `checkAsync(...)` (terverifikasi dari `.d.ts` paket terbitan). Jangan pernah mengimpor `zxcvbn` lama atau meniru API-nya (`zxcvbn(password)` sebagai fungsi langsung).

### Jebakan 4: ML-KEM TIDAK PUNYA 512 di stdlib Go!

`crypto/mlkem` Go 1.27.4 hanya menyediakan **ML-KEM-768 dan ML-KEM-1024** (`GenerateKey768` / `GenerateKey1024`). Tidak ada `GenerateKey512`, tidak ada parameter set 512. Jangan pernah menulis "ML-KEM-512" di UI, contoh, atau tes — pengguna yang mencari 512 harus diberi tahu bahwa Go tidak menyediakannya dan NIST merekomendasikan 768 sebagai default.

### Jebakan 5: WebCrypto TIDAK PUNYA SHA-3 / Argon2 / bcrypt / ChaCha20-Poly1305 / PQC!

WebCrypto (`crypto.subtle`) hanya menyediakan SHA-1/256/384/512, AES-GCM/CBC/CTR/KW, HMAC, PBKDF2, HKDF, RSA, ECDSA/ECDH, Ed25519/X25519 (Baseline 2025). **Tidak ada** SHA-3, Argon2, bcrypt, scrypt, ChaCha20-Poly1305, ML-KEM, atau ML-DSA. Jangan pernah menulis kode `subtle.digest('SHA-3', …)` atau mengklaim "WebCrypto mendukung Argon2" — semua itu disediakan Wasm kategori ini. (Ed25519 WebCrypto memang ada sejak Baseline 2025, tetapi #60 memakai Ed25519 stdlib Go di Wasm agar perilaku sama di semua browser.)

### Jebakan 6: bcrypt MENOLAK password lebih dari 72 byte!

`x/crypto/bcrypt` mengembalikan `ErrPasswordTooLong` ("bcrypt: password length exceeds 72 bytes") bila password >72 byte — dan batas ini dihitung dalam **byte UTF-8**, bukan karakter. UI #63 wajib memeriksa panjang byte sebelum hashing dan memberi pesan yang jelas; jangan pernah memotong password diam-diam menjadi 72 byte (pemotongan diam-diam adalah perilaku yang salah dan tidak jujur).

### Jebakan 7: Parameter Argon2id OWASP (m=19 MiB, t=2, p=1) — BUKAN opsi 2 GiB RFC 9106!

OWASP Password Storage Cheat Sheet menetapkan Argon2id **m=19456 (19 MiB), t=2, p=1**. RFC 9106 memang mencantumkan opsi pertama (t=1, m=2 GiB, threads=4), tetapi 2 GiB **tidak muat** di Wasm browser — jangan pernah memakai opsi itu di sini. Jangan pernah menukar parameter antar sumber (mis. memakai m=64 MiB dari sumber lain tanpa mencatat alasannya).

### Jebakan 8: Varian Base85 TIDAK saling bertukar — jangan pernah menebak otomatis!

Ascii85 (Adobe), Z85 (ZeroMQ), dan Base85 RFC 1924 adalah tiga alfabet/aturan *padding* yang berbeda. String yang di-encode satu varian **tidak** dapat didekode varian lain. UI #64 wajib memberi label varian yang jelas pada setiap hasil dan **dilarang** menebak otomatis antara Ascii85 dan Z85 (tebakan hanya diizinkan antar Base64/Base64URL/Base32, yang alfabetnya dapat dibedakan).

### Jebakan 9: Tanda tangan PBKDF2/HKDF stdlib Go 1.27 BERBEDA dari `x/crypto` lama!

Di Go 1.27, `crypto/pbkdf2.Key` dan `crypto/hkdf.Key` adalah fungsi **generik dengan hash sebagai argumen PERTAMA** dan mengembalikan `([]byte, error)`:

```go
pbkdf2.Key(sha256.New, "password", salt, 600000, 32)   // hash dulu, password string
hkdf.Key(sha256.New, secret, salt, "", 32)             // hash dulu
```

Tanda tangan lama `x/crypto/pbkdf2.Key(password, salt, iter, keyLen, h)` (password dulu, hash terakhir, tanpa error) **tidak dapat dikompilasi** dengan stdlib baru. Jangan pernah menyalin contoh `x/crypto` lama ke kode stdlib. (Kata sandi PBKDF2 stdlib bertipe `string`, bukan `[]byte`.)

### Jebakan 10: MD5 / SHA-1 adalah LAWAS — jangan pernah menyebutnya "aman"!

MD5 (tabrakan praktis sejak 2004) dan SHA-1 (tabrakan SHAttered, 2017) **rusak untuk keamanan**. Di #56/#57 keduanya hanya disediakan untuk checksum dan kompatibilitas dengan sistem lama, selalu dengan label "Lawas". Jangan pernah menulis "MD5 aman untuk …" dalam bentuk apa pun, dan jangan pernah memakai MD5/SHA-1 di jalur keamanan lain (mis. sebagai KDF atau tanda tangan).

### Jebakan 11: ML-DSA TIDAK ADA di handshake TLS Go 1.27.4!

Go 1.27.4 **menarik ML-DSA dari *handshake* TLS** (hanya inspeksi sertifikat yang tidak terpengaruh). Jangan pernah mengklaim #61 atau #67 menyediakan "TLS pasca-kuantum", "sertifikat TLS ML-DSA", atau dukungan ML-DSA di TLS. Yang disediakan: pembuatan kunci ML-DSA, tanda tangan/verifikasi pesan, dan inspeksi sertifikat yang memuat kunci ML-DSA.

### Jebakan 12: Stdlib `uuid` Go 1.27 MINIMAL — jangan mengasumsikan API `google/uuid`!

Stdlib `uuid` (Go 1.27) hanya memiliki `New()` (= `NewV4()`), `NewV4()`, `NewV7()`, `Parse`, `MustParse`, `Nil()`, `Max()`. **Tidak ada** `Version()`, `Time()`, `MarshalBinary`, atau `NullUUID`. Karena itu #65 memakai `google/uuid` v1.6.0 (yang monotonisitas v7-nya terverifikasi dari sumber), bukan stdlib. Jangan pernah menulis `id.Version()` atau `id.Time()` untuk stdlib `uuid`.

### Jebakan 13: RSA didepresiasi setelah 2030 (IR 8547 final) — beri label "jalur lawas"!

NIST IR 8547 **final** (27 Okt 2026) mendepresiasi RSA **pada semua kekuatan** setelah 2030 (berbeda dari draf 2024 yang hanya mendepresiasi level 112-bit) dan melarangnya setelah 2035. Jangan pernah merekomendasikan RSA untuk kunci baru tanpa label depresiasi, dan jangan pernah menulis "RSA-4096 aman untuk 30 tahun ke depan". Default #60 adalah Ed25519; RSA adalah pilihan eksplisit pengguna yang memahami statusnya.

### Jebakan 14: `encoding/json` dan `fmt` DILARANG di TinyGo!

Aturan repo: hindari `encoding/json` dan `fmt` di tool TinyGo (membengkakkan Wasm ~5x). Semua parsing/serialisasi JSON di `crypto-lite`/`crypto-heavy` ditulis manual seperti `sec-lite`/`dev-lite`. Jangan pernah mengimpor keduanya untuk "kemudahan" — ukuran modul adalah gate yang mengikat (§3).

---

## 6. Lampiran Verifikasi

### A. Metode & tanggal

Seluruh klaim di dokumen ini diverifikasi **6–7 Desember 2026** dengan metode berikut. "Go list" = `go list -m -versions` di modul scratch (`GOTMPDIR="$HOME/.cache/go-tmp"`). "Probe TinyGo" = `tinygo build -target=wasm -no-debug -opt=z` (TinyGo 0.45.0, Go 1.27.4) atas `main` yang memanggil satu fungsi dari setiap paket yang diimpor.

| Klaim | Metode verifikasi | Tanggal |
| :--- | :--- | :--- |
| Go 1.27.4, TinyGo 0.45.0 (LLVM 22.1.4, memakai Go 1.27.4) | `go version`, `tinygo version` | 6 Des 2026 |
| `lukechampine.com/blake3` v1.5.3 (23 Nov 2026) | Go list + probe p03 | 6 Des 2026 |
| `golang.org/x/crypto` v0.60.0 (4 Des 2026), butuh `go >= 1.26.0` | Go list + `go.mod` modul + `go doc` + probe p04/p05/p11 | 6 Des 2026 |
| `github.com/google/uuid` v1.6.0; `NewV7()` monotonik (`lastV7time` + mutex, RFC 9562 §6.2 metode 2) | Go list + baca sumber `version7.go` di *module cache* + probe p06 | 6 Des 2026 |
| `github.com/oklog/ulid/v2` v2.1.2 (23 Jul 2026); API `New`/`MustNew`/`MustNewDefault`/`Parse`/`ParseStrict` | Go list + baca sumber `ulid.go` + probe p07 | 6 Des 2026 |
| `github.com/matoous/go-nanoid/v2` v2.1.0 (juga v1.5.1 untuk v1) | Go list + probe p12 | 6 Des 2026 |
| `github.com/pquerna/otp` v1.5.0 (31 Des 2024); komit terakhir 7 Agu 2025 | Go list + GitHub API (`last commit 617f8d5f`) + probe p08 | 6 Des 2026 |
| `github.com/mr-tron/base58` v1.3.1 (26 Nov 2026); API `Encode`/`Decode`/`FastBase58*` | Go list + `go list -m -json` + inspeksi *module cache* + probe p09 | 6 Des 2026 |
| `github.com/tyler-smith/go-bip39` DIHAPUS (404 web + 404 GitHub API); proxy masih me-*list* v1.1.0 dari cache | `curl` halaman GitHub + GitHub API + Go list | 6 Des 2026 |
| `github.com/cosmos/go-bip39` hanya v1.0.0 | Go list | 6 Des 2026 |
| Backdoor `golibs.io/base58` (v1.5.0–v1.5.1; `base-encode/base58` v1.3.1–v1.4.1; pemicu ≤30 karakter; `alphabet.a`; AES-256-GCM + Argon2id *stage-2*; org `base-encode` dibuat 2 Des 2026) | Baca sumber primer: blog yeethsecurity 4 Des 2026 | 6 Des 2026 |
| Koreksi: klaim blog "upstream berhenti di v1.2.0" sudah basi — `mr-tron/base58` v1.3.0/v1.3.1 terbit 26 Nov 2026 | `go list -m -json` (timestamp v1.3.1: 26 Nov 2026 21:56:52Z) + inspeksi *module cache* (tanpa `alphabet.a`, ada `hardening_test.go`) | 6 Des 2026 |
| `@zxcvbn-ts/core` 4.3.0, `language-common` 4.2.0, `language-en` 4.1.2 (14 Nov 2026); `ZxcvbnFactory` + `check`/`checkAsync` + `Options{dictionary, translations, graphs}` | `npm view` + baca `.d.ts` paket terbitan (`npm pack` + `tar`) | 6 Des 2026 |
| `@noble/hashes` 2.4.0 (27 Agu 2026); ekspor `sha3.js`, `blake3.js`, `argon2.js`, `pbkdf2.js`, `hkdf.js`, `hmac.js`, `legacy.js` (`md5`, `sha1`) | `npm view` + `package.json` paket di unpkg | 6 Des 2026 |
| `@scure/bip39` 2.4.0 (28 Agu 2026); API `generateMnemonic`/`mnemonicToEntropy`/`entropyToMnemonic`, wordlist Inggris terpisah, 14 KB gzip (satu wordlist) | `npm view` + baca README GitHub | 6 Des 2026 |
| `nanoid` (JS) 6.0.2 (5 Okt 2026) | `npm view` | 6 Des 2026 |
| `qrcode-generator` 2.0.4 (7 Agu 2025), **nol dependensi**; `qrcode` 1.5.4 (13 Nov 2025, dependensi `pngjs`/`yargs`/`dijkstrajs`) | `npm view dependencies` (keduanya) | 6 Des 2026 |
| `csp_evaluator` 1.1.8 (26 Mei 2026) | `npm view` | 6 Des 2026 |
| `zxcvbn` Dropbox ditinggalkan: npm 4.4.2 terakhir diubah 29 Jun 2022; GitHub komit terakhir 13 Okt 2017 (67c4ece9) | `npm view` + GitHub API | 6 Des 2026 |
| `crypto/mlkem`: hanya 768/1024 (tanpa 512); `GenerateKey768/1024`, `SeedSize=64`, `SharedKeySize=32`, `CiphertextSize768=1088`, `EncapsulationKeySize768=1184`, `CiphertextSize1024=1568`, `EncapsulationKeySize1024=1568`; "Most applications should use ML-KEM-768" | `go doc crypto/mlkem` (Go 1.27.4) + probe p14 | 6 Des 2026 |
| `crypto/mldsa`: `MLDSA44/65/87()`, `GenerateKey`, `NewPrivateKey(params, seed)`, `NewPublicKey`, `Verify` mengembalikan error, `PrivateKeySize=32`, `Options{Context}` ≤255 byte, "Most applications should use MLDSA44" | `go doc crypto/mldsa` (Go 1.27.4) + probe p01/p14 | 6 Des 2026 |
| `crypto/sha3`: `Sum224/256/384/512`, `New224/256/384/512`, `NewSHAKE128/256`, `NewCSHAKE128/256` | `go doc crypto/sha3` + probe p10 | 6 Des 2026 |
| `crypto/hkdf` & `crypto/pbkdf2`: generik, hash PERTAMA, mengembalikan `([]byte, error)`; `pbkdf2.Key(h, password string, salt, iter, keyLength)` | `go doc crypto/hkdf`, `go doc crypto/pbkdf2` + probe p10/p13 | 6 Des 2026 |
| `crypto/ed25519`: `GenerateKey`, `Sign`, `Verify`, `VerifyWithOptions`, `NewKeyFromSeed`, `PublicKeySize=32` | `go doc crypto/ed25519` + probe p13 | 6 Des 2026 |
| Stdlib `uuid` (Go 1.27): `New()` (= `NewV4()`), `NewV4()`, `NewV7()`, `Parse`, `MustParse`, `Nil()`, `Max()`; tanpa `Version()`/`Time()`/`MarshalBinary`/`NullUUID` | `go doc` + baca sumber `GOROOT/src/uuid/uuid.go` + probe p02 | 6 Des 2026 |
| `crypto/x509`: `ParseCertificateRequest`, `ParseCertificate`, `CheckSignature` | `go doc crypto/x509` + probe p10/p14 | 6 Des 2026 |
| `x/crypto/argon2` v0.60.0: `IDKey(password, salt, time, memory, threads, keyLen)`; doc mengutip opsi RFC 9106 | `go doc` + probe p04 | 6 Des 2026 |
| `x/crypto/bcrypt` v0.60.0: `MinCost=4`, `MaxCost=31`, `DefaultCost=10`, `ErrPasswordTooLong` (72 byte), `GenerateFromPassword`, `CompareHashAndPassword`, `Cost` | `go doc` + probe p05 | 6 Des 2026 |
| `x/crypto/ssh` v0.60.0: `ParseAuthorizedKey`, `MarshalAuthorizedKey`, `FingerprintSHA256`, `FingerprintLegacyMD5`; `ssh-mldsa44-ed25519` ada (`KeyAlgoMLDSA44Ed25519`, `CertAlgoMLDSA44v01Go`) | `grep` sumber modul + probe p11 | 6 Des 2026 |
| NIST IR 8547 final 27 Okt 2026: depresiasi semua algoritma kunci-publik rentan kuantum setelah 2030 (semua kekuatan), dilarang setelah 2035; ML-KEM-768 default; tenggat federal KEM 31 Des 2030, tanda tangan 31 Des 2031 (EO 14412, OMB M-26-15) | Pencarian web + baca 3 sumber sekunder yang mengutip dokumen NIST (postquantum.com, CSA Labs, appliedpqc.io) | 6 Des 2026 |
| BIP39 lisensi MIT; `english.txt` 2.048 kata, SHA-256 `2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda`, `abandon`…`zoo`, tidak berubah sejak 7 Feb 2014; wordlist non-Inggris "strongly discouraged" | Unduh langsung `raw.githubusercontent.com/bitcoin/bips/master/bip-0039/english.txt` + `sha256sum` + `wc -l` + baca teks BIP39 | 6 Des 2026 |
| OWASP Password Storage: PBKDF2-HMAC-SHA-256 600.000, PBKDF2-HMAC-SHA-512 220.000, PBKDF2-HMAC-SHA-1 1.400.000 (lawas); Argon2id m=19456 (19 MiB), t=2, p=1 | Unduh langsung halaman OWASP Cheat Sheet + ekstraksi teks | 6 Des 2026 |
| WebCrypto Ed25519 Baseline 2025 (Chrome 137 terakhir); `crypto.getRandomValues` tersedia luas sejak 2017 | Pencarian web (MDN/BCD via sumber sekunder + dokumen Node.js: Ed25519 stabil di Node 22.13/20.19.3) | 6 Des 2026 |
| Probe TinyGo p01–p12 + gabungan p13/p14 (ukuran mentah + Brotli q11) | `tinygo build` + `brotli.compress(quality=11)` di VM | 6–7 Des 2026 |

### B. Daftar UNVERIFIED (tidak boleh dikutip sebagai fakta)

| Butir | Status | Yang akan menyelesaikannya |
| :--- | :--- | :--- |
| Klaim bug `OutputReader.Seek` pada blake3 v1.4.1 (sumber pihak ketiga, turboblake) — apakah sudah diperbaiki di v1.5.3? | **Tidak terverifikasi.** Subjek 24 komit v1.4.1→v1.5.3 semuanya perf/assembly (NEON, AVX2, SSE4.1, Eigentrees); tidak ada penyebutan `Seek`. Repo tidak punya CHANGELOG.md. | Baca *issue tracker* lukechampine/blake3 atau uji `Seek` langsung pada tahap implementasi. Tidak memengaruhi spesifikasi (BLAKE3 dipakai untuk hashing biasa, bukan `Seek`). |
| Changelog `oklog/ulid` v2.1.2 (apa yang berubah dari v2.1.1) | **Tidak dibaca.** Versi + API terverifikasi; isi perubahan tidak. | Baca *release notes* GitHub oklog/ulid pada tahap implementasi. |
| Status perawatan `cosmos/go-bip39` v1.0.0 | **Tidak diketahui.** Hanya versi yang terverifikasi. | Tidak relevan — pustaka ini tidak dipakai. |
| Waktu pembuatan RSA-4096 di Wasm; waktu Argon2id (19 MiB) di Wasm; waktu PBKDF2 600.000 iterasi di Wasm | **Belum diukur.** Probe hanya membuktikan kompilasi + ukuran *link*, bukan waktu runtime. | Uji runtime di Worker pada tahap implementasi (wajib, §3.C); bila RSA-4096 >30 detik, beri label "lambat" dan pertahankan default 2048. |
| Dukungan tipe kunci `sk-ssh-ed25519@openssh.com` / `sk-ecdsa-sha2-nistp256@openssh.com` di `x/crypto/ssh` v0.60.0 | **Tidak diverifikasi satu per satu.** Hanya `ParseAuthorizedKey` dan keberadaan `ssh-mldsa44-ed25519` yang diverifikasi. | Uji parse kunci `sk-*` contoh pada tahap implementasi; bila gagal, beri label "tidak didukung" dengan jujur. |
| Ukuran byte kunci publik / tanda tangan ML-DSA-44/65/87 | **Tidak dicatat sebagai angka** (hanya keberadaan metode `PublicKeySize()`/`SignatureSize()` yang terverifikasi). | Tampilkan dari pustaka saat runtime; jangan hardcode angka dari ingatan model. |
| Perawatan jangka panjang `pquerna/otp` (komit terakhir 7 Agu 2025) | **Diketahui tidak aktif, diterima.** Pustaka stabil, API TOTP/HOTP tidak berubah sejak RFC. | Bila pustaka ini ditinggalkan total, gantinya adalah implementasi TOTP sendiri dari stdlib (`crypto/hmac` + `encoding/base32`, ~60 baris) — dicatat sebagai rencana cadangan, bukan keputusan saat ini. |

---

## 7. Keputusan Terbuka untuk Pemilik

1. **Pembagian engine: dua modul TinyGo, tanpa modul Go.** Master plan menebak "Go" untuk #60, #61, #63, #67, #69. Probe membuktikan kelimanya terkompilasi di TinyGo dan dua modul gabungan muat di bawah target Brotli 450 KB (346,2 KB + 332,5 KB). Keputusan yang diminta: **setujui perubahan kolom engine master plan** untuk kelima tool tersebut (perubahan master plan sendiri dilakukan pada tahap adaptasi, bukan di dokumen ini).
2. **Resolusi overlap §4.** #67 sebagai *decoder* (dengan CSR) vs #162 sebagai *auditor* (dengan rantai + verdict); #70 sebagai *builder* vs #152 sebagai *evaluator* vs #151 sebagai *auditor header*. Keputusan yang diminta: **setujui pembagian ini** (termasuk larangan #67 memberi verdict dan larangan #70 memberi skor A+–F).
3. **Gate ukuran: target Brotli 450 KB / hard gate 550 KB per modul TinyGo** (sama seperti `sec-lite`). Probe menunjukkan kedua modul berada ~104–117 KB di bawah target — margin yang sehat. Keputusan yang diminta: **setujui gate ini** (bila satu modul melewatinya saat implementasi, berlaku aturan STOP + eskalasi, bukan pelonggaran diam-diam).
4. **RSA-2048 sebagai default #60** (bukan 3072/4096), dengan label "jalur lawas" mengikuti IR 8547 final. Keputusan yang diminta: **setujui default ini**.
5. **BIP39: wordlist Inggris saja di v1.** BIP39 sendiri sangat tidak menganjurkan wordlist non-Inggris; wordlist lain ditunda ke versi berikutnya bila ada permintaan. Keputusan yang diminta: **setujui cakupan v1 ini**.
6. **Nasib tool referensi `sha256-hash` (SHA-256 Hasher).** Master plan mencatatnya sebagai fondasi #56/#57. Setelah #56/#57 live, apakah tool referensi itu dipertahankan (sebagai alat tunggal yang ringan) atau dihapus/dialihkan ke #56? Keputusan yang diminta: **putuskan pada tahap adaptasi** (bukan penghambat implementasi).
7. **Format envelope AES-GCM v1** (`ftk1.<base64url(salt||nonce||ciphertext+tag)>`, §2 #59). Format ini hanya berlaku antar-pengguna tool ini (bukan standar eksternal). Keputusan yang diminta: **setujui format ini** (atau minta format lain sebelum implementasi dimulai — mengubahnya setelah rilis akan merusak dekripsi envelope lama).
