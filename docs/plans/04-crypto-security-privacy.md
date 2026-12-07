# Rencana Kategori 4 — Kriptografi, Keamanan & Privasi (Tool #56–#70)

Sumber konsep: `docs/concepts/kategori-4/spec.md` (spesifikasi produksi
Kategori 4, **ditulis oleh Muse** 2026-12-06/07 — bukan hasil filing
unggahan pemilik; commit `420c72b`). Dokumen itu adalah Single Source
of Truth untuk versi pustaka, 14 jebakan anti-halusinasi, arsitektur
2 modul TinyGo, kontrak worker, dan urutan 4 sprint. File ini hanya
mencatat DELTA adaptasi ke sistem free-toolkits — dan keputusan
adopsi atas §7 konsep (yang diminta pemilik dengan perintah
"kerjakan semua", 2026-12-07).

## Status verifikasi (2026-12-06/07 — dilakukan penulis konsep)

Berbeda dengan Kategori 3 dan 12 (konsep dari Aris, lalu diverifikasi
saat perencanaan), konsep Kategori 4 **sudah lahir terverifikasi**:
setiap klaim versi, API, dan kompatibilitas dibuktikan penulis konsep
terhadap sumber primer (`go list`, `npm view`, `go doc`, probe build
TinyGo p01–p14, unduhan langsung) — metodenya tercatat di konsep §6.
Perencanaan ini TIDAK mengulang verifikasi itu; tugasnya adalah
mencatat hasilnya sebagai pin dan meneruskan item yang masih
UNVERIFIED ke sprint yang tepat. Toolchain terpasang: **Go 1.27.4**
(`go version go1.27.4 linux/amd64`), **TinyGo 0.45.0**
(`tinygo version 0.45.0`, LLVM 22.1.4, memakai Go 1.27.4).

### Versi terpin (dari konsep §1.C — HANYA versi ini yang boleh dipakai)

| Pustaka | Versi terpin | Peran |
| :--- | :--- | :--- |
| Go (toolchain) | **1.27.4** | Stdlib `crypto/mlkem`, `crypto/mldsa`, `crypto/sha3`, `crypto/hkdf`, `crypto/pbkdf2`, `uuid` (baru di 1.27) |
| TinyGo | **v0.45.0** | Kompilasi `crypto-lite.wasm` & `crypto-heavy.wasm` |
| `lukechampine.com/blake3` | **v1.5.3** (23 Nov 2026) | BLAKE3 (#56, #57) |
| `golang.org/x/crypto` | **v0.60.0** (4 Des 2026; butuh `go >= 1.26.0`) | Argon2id, bcrypt, `ssh` (#63, #69) |
| `github.com/google/uuid` | **v1.6.0** | UUID v4 & v7 (#65) |
| `github.com/oklog/ulid/v2` | **v2.1.2** (23 Jul 2026) | ULID (#65) |
| `github.com/matoous/go-nanoid/v2` | **v2.1.0** | NanoID (#65) |
| `github.com/pquerna/otp` | **v1.5.0** (31 Des 2024; komit terakhir 7 Agu 2025 — stabil tapi tidak aktif) | TOTP/HOTP (#68) |
| `github.com/mr-tron/base58` | **v1.3.1** (26 Nov 2026) | Base58 (#64) |
| `@zxcvbn-ts/core` + `language-common` + `language-en` | **4.3.0** + **4.2.0** + **4.1.2** (14 Nov 2026) | Penilai kekuatan password (#58) |
| `qrcode-generator` | **2.0.4** (7 Agu 2025; nol dependensi) | QR `otpauth://` (#68) |
| `csp_evaluator` | **1.1.8** (26 Mei 2026; sudah dipakai #152) | Evaluasi CSP hasil builder (#70) |

**Terverifikasi tapi TIDAK dipakai di v1** (jangan diimpor tanpa alasan):
`@noble/hashes` 2.4.0 (hanya fallback bila satu handler TinyGo gagal,
aturan eskalasi §3); `@scure/bip39` 2.4.0 (BIP39 implementasi sendiri
dari stdlib + wordlist resmi, §2 #66); `nanoid` (JS) 6.0.2 (NanoID
sudah dicakup `go-nanoid/v2`); `qrcode` 1.5.4 (kalah dari
`qrcode-generator` 2.0.4 yang nol dependensi);
`github.com/zeebo/blake3` v0.2.4 (kalah dari `lukechampine/blake3`
v1.5.3); `github.com/cosmos/go-bip39` v1.0.0 (status perawatan tidak
diketahui; tidak dipakai).

### Ukuran probe TinyGo (konsep §3A — bukti keputusan dua modul)

Probe TinyGo 0.45.0 (`-target=wasm -no-debug -opt=z`, Brotli q11),
6–7 Des 2026: **p13-lite** (semua handler lite gabungan: #56, #57,
#59, #60, #62, #63, #64, #65, #66, #68) = **1.057.768 B mentah /
346,2 KB Brotli**; **p14-heavy** (semua handler heavy gabungan: #61,
#67, #69) = **1.471.591 B mentah / 332,5 KB Brotli**. Keduanya di
bawah target 450 KB (margin ~104 KB dan ~117 KB). Metodologi jujur:
probe hanya membuktikan kompilasi + ukuran link, bukan perilaku
runtime — waktu runtime (RSA-4096, Argon2id, PBKDF2 600k) belum
diukur dan wajib diuji di CRY-2 (delta 04-17).

### TIDAK TERVERIFIKASI (dari konsep §6B — jangan dikutip sebagai fakta)

- **Bug `OutputReader.Seek` blake3 v1.4.1** — apakah sudah diperbaiki
  di v1.5.3? Tidak memengaruhi spesifikasi (BLAKE3 dipakai untuk
  hashing biasa, bukan `Seek`). Selesaikan bila relevan di CRY-1.
- **Changelog `oklog/ulid` v2.1.2** (apa yang berubah dari v2.1.1) —
  SELESAI di CRY-1 (2026-12-07): CHANGELOG.md di repo berhenti di
  1.3.1 (2018), jadi diverifikasi dengan diff sumber modul v2.1.1 vs
  v2.1.2 dari Go module proxy. Satu-satunya perubahan kode:
  `ULID.Scan` (database/sql) kini juga menerima encoding teks
  26 karakter saat driver mengembalikan `[]byte` (sebelumnya hanya
  bentuk biner 16 byte) + satu kasus tes "text-as-bytes". Tidak ada
  perubahan pada `New`/`Monotonic` yang dipakai #65.
- **Status perawatan `cosmos/go-bip39` v1.0.0** — tidak relevan,
  pustaka ini tidak dipakai.
- **Waktu runtime RSA-4096 / Argon2id (19 MiB) / PBKDF2 600.000
  iterasi di Wasm** — belum diukur; wajib diuji di CRY-2 (delta
  04-17). Bila RSA-4096 >30 detik, beri label "lambat", default
  tetap 2048.
- **Dukungan tipe kunci `sk-*` di `x/crypto/ssh` v0.60.0** — uji
  parse kunci `sk-*` contoh di CRY-3; bila gagal, beri label
  "tidak didukung" dengan jujur.
- **Ukuran byte kunci publik / tanda tangan ML-DSA-44/65/87** —
  tampilkan dari pustaka saat runtime (`PublicKeySize()` /
  `SignatureSize()`); jangan hardcode angka dari ingatan model.
- **Perawatan jangka panjang `pquerna/otp`** (komit terakhir
  7 Agu 2025) — diketahui tidak aktif, diterima. Rencana cadangan
  bila ditinggalkan total: implementasi TOTP sendiri dari stdlib
  (`crypto/hmac` + `encoding/base32`, ~60 baris).

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Konsep sudah memakai nama
   free-toolkits (ditulis oleh Muse untuk repo ini) — tidak ada
   masalah nama "LokalKit" seperti Kategori 3/12. UI Bahasa
   Indonesia. File konsep dicatat di commit `420c72b` (bukan
   salinan verbatim unggahan — tidak ada sha256 filing seperti
   Kategori 12).
2. **Tanpa React.** Tidak ada komponen `.tsx` di konsep; semua UI
   diimplementasikan sebagai komponen `.astro` + TypeScript
   vanilla, mengikuti pola Kategori 3 (`CodePane`,
   `DiagnosticsPanel`) dan Kategori 12 (`AuditScoreCard`,
   `FindingsList`). Delta yang sama dengan Kategori 2 (delta 2),
   Kategori 3 (delta 2), Kategori 12 (delta 2).
3. **Kategori baru "Kriptografi, Keamanan & Privasi".** Slug
   dihitung `categorySlug()` di `src/lib/categories.ts` dari nama
   tampil tersebut → **`kriptografi-keamanan-privasi`** (sesuai
   konsep §1.A). Gradien kategori baru di `src/lib/categories.ts`
   + entri `CATEGORY_INTROS` (2 paragraf, Bahasa Indonesia).
   **15 pasang `TOOL_GRADIENTS` baru, semuanya harus berbeda satu
   sama lain** — audit programatik di tiap sprint seperti
   Kategori 1/3/12. Perhatian: gradien kategori baru **dilarang**
   memakai `#10b981 → #0d9488` — pasangan itu sudah dipakai dua
   kali (kategori `Kriptografi` dan `Hash & Crypto`, duplikat
   lama vs tool `sha256-hash` yang ditemukan audit SEC-4 dan
   belum diperbaiki; di luar scope kategori ini, jangan ditambah
   duplikat ketiga).
4. **Roadmap tetap 171 tools / 12 kategori.** Kategori 4 mengisi
   #56–#70 yang selama ini berstatus "plan" di master plan;
   tidak ada kategori baru dihitung (kategori ke-12 sudah ada
   sejak Kategori 12). Baris #56–#70 di
   `docs/plans/MASTER-171-TOOLS.md` diperbarui: kolom engine
   untuk 5 tool (delta 04-05) + catatan konsep di header seksi.
   Kategori lama "Hash & Crypto" (hanya berisi `sha256-hash`)
   **tetap ada** — lihat delta 04-07.
5. **Perubahan kolom engine master plan: 5 tool Go → TinyGo
   (keputusan §7.1 konsep, DIADOPSI).** Master plan menebak
   "Go" untuk #60, #61, #63, #67, #69. Probe TinyGo penulis
   konsep membuktikan kelimanya terkompilasi (p13/p14) dan dua
   modul gabungan muat di bawah target Brotli 450 KB. Modul Go
   standar (~9–11 MB mentah / ~2–3 MB Brotli, seperti
   `dev-schema`/`sec-core`) akan membebani pengguna tanpa
   manfaat. Yang diubah di master plan: #60 RSA/Ed25519 Keygen,
   #61 Post-Quantum, #63 Bcrypt/Argon2id, #67 X.509/CSR, #69 SSH
   — semuanya menjadi TinyGo (modul per konsep §3A: #60/#63 ke
   `crypto-lite`, #61/#67/#69 ke `crypto-heavy`).
6. **Gerbang ukuran: target Brotli ≤450 KB, keras ≤550 KB per
   modul TinyGo (keputusan §7.3 konsep, DIADOPSI — sama seperti
   `sec-lite`).** Berlaku untuk `crypto-lite` dan `crypto-heavy`
   (masing-masing `brotliTargetKB: 450`, `brotliGateKB: 550` di
   `tool.json`, diassert di `scripts/build-wasm.mjs` seperti
   Kategori 3 delta 5). **Aturan *size probe first* (mengikat,
   pelajaran DEV-4/SEC-3):** kerangka tiap modul (dispatcher +
   satu handler) dibangun dan diukur **dahulu** sebelum tool-tool
   modul itu dibangun; bila gate gagal, **STOP + eskalasi ke
   pemilik** — jangan pernah melonggarkan gate sendiri atau
   membuang fitur diam-diam. Preseden DEV-4: `libopenapi` yang
   "katanya muat 18 MiB" terukur 27,24 MiB. Estimasi ukuran modul
   TIDAK BOLEH dipercaya sebelum diukur — tetapi di kategori ini
   estimasi sudah didukung probe p13/p14 penulis konsep (346,2 KB
   dan 332,5 KB), sehingga probe sprint adalah verifikasi ulang
   atas kerangka produksi, bukan penjajakan buta.
7. **Nasib tool referensi `sha256-hash` (keputusan §7.6 konsep):
   DIPERTAHANKAN sebagai reference tool (DIADOPSI).** Alasan:
   (a) modulnya kecil (TinyGo, ~208 KB) — tidak ada biaya ukuran
   yang bisa dihemat dengan menghapusnya (berbeda dengan migrasi
   #36 yang menghapus wasm Go 4,12 MiB); (b) ia adalah tool
   referensi MVP pendiri yang membuktikan pipeline TinyGo
   end-to-end, dan tercatat di `src/lib/top-tools.ts` (Top tools
   yang dipakai pengguna); (c) #56 adalah generator
   multi-algoritma dengan UX perbandingan lintas algoritma —
   tujuan berbeda dari `sha256-hash` yang fokus satu algoritma;
   (d) menghapusnya akan mengosongkan kategori "Hash & Crypto"
   (satu-satunya tool di sana — terverifikasi 2026-12-07) sehingga
   rute `/kategori/hash-crypto/` hilang, seperti yang terjadi pada
   `/kategori/text-data/` — tanpa manfaat apa pun. `sha256-hash`
   **tidak disentuh** oleh sprint kategori ini (tidak ada migrasi,
   tidak ada perubahan registry). #56/#57 tidak perlu menautkan
   ke sana; keduanya hidup berdampingan.
8. **Resolusi overlap §4 konsep (keputusan §7.2, DIADOPSI).**
   Prinsip: **Kategori 12 meng-audit, Kategori 4 menyediakan
   primitif / membangun.** #67 adalah **decoder** (satu
   sertifikat/CSR, pohon field, tanpa verdict) vs #162
   **auditor** (rantai + verdict kekuatan/kedaluwarsa/PQC);
   #70 adalah **builder** (membangun CSP dari nol + preset)
   vs #152 **evaluator** (meng-audit CSP tempelan) vs #151
   **auditor header** (skor A+–F seluruh header). Aturan
   implementasi mengikat: #67 **dilarang** memberi verdict
   rantai/kekuatan/kedaluwarsa; #70 **dilarang** memberi skor
   A+–F atau mode audit header lain. **Tautan silang wajib:**
   halaman #67 menautkan "Audit rantai ini di #162" dan halaman
   #162 menautkan "Dekode struktur sertifikat ini di #67"
   (menambah tautan ke halaman #162 yang sudah live adalah bagian
   dari CRY-3); halaman #70 menautkan "Evaluasi CSP yang sudah
   ada di #152" dan "Audit seluruh header di #151", halaman #152
   menautkan "Bangun CSP baru di #70" (bagian dari CRY-4).
   Duplikasi kode `crypto/x509` di dua modul Wasm (`sec-core`
   dan `crypto-heavy`) diterima — modul TinyGo jauh lebih kecil
   daripada modul Go; berbagi modul lintas kategori akan mengikat
   rilis kedua kategori. Delta 12-14 kini **SELESAI** (diputuskan
   di sini, bukan lagi terbuka).
9. **Keputusan §7 lain DIADOPSI.** (a) **RSA-2048 sebagai default
   #60** (§7.4): RSA-3072/4096 tetap tersedia sebagai pilihan
   eksplisit, dengan label "jalur lawas" mengikuti NIST IR 8547
   final (depresiasi setelah 2030, larangan setelah 2035);
   Ed25519 adalah default untuk kunci baru. (b) **BIP39
   wordlist Inggris saja di v1** (§7.5): BIP39 sendiri sangat
   tidak menganjurkan wordlist non-Inggris; wordlist lain ditunda
   ke versi berikutnya bila ada permintaan. (c) **Format envelope
   AES-GCM v1** (§7.7): `ftk1.<base64url(salt[16] || nonce[12] ||
   ciphertext+tag[16])>` — dipin di sini; hanya berlaku
   antar-pengguna tool ini (bukan standar eksternal); mengubahnya
   setelah rilis akan merusak dekripsi envelope lama.
10. **Slug final 15 tool (DIADOPSI dari usulan konsep §2).**
    Slug yang diusulkan konsep sudah diverifikasi **semuanya
    bebas** di registry (2026-12-07, tidak ada tabrakan dengan
    `src/content/tools/*.json`): `hash-generator`,
    `file-checksum-verifier`, `password-generator`,
    `aes-gcm-encryptor`, `key-pair-generator`,
    `post-quantum-key-generator`, `hmac-generator`,
    `password-hash-generator`, `base-encoder-decoder`,
    `uuid-ulid-nanoid-generator`, `bip39-mnemonic-generator`,
    `x509-csr-decoder`, `totp-generator`,
    `ssh-fingerprint-inspector`, `csp-builder`. Dipakai apa adanya
    sebagai slug final.
11. **Kontrak & komponen bersama mengikuti konsep §3B apa adanya:**
    `src/lib/crypto-pipeline/types.ts` (`CryptoRequest` /
    `CryptoResult` + kode error yang dipin: `WRONG_PASSWORD_OR_CORRUPT`,
    `INVALID_ENVELOPE`, `PRIVATE_KEY_REJECTED`, `INVALID_PEM`,
    `PASSWORD_TOO_LONG`, `INVALID_MNEMONIC`); 2 worker khusus
    (`crypto-lite-worker.ts`, `crypto-heavy-worker.ts`, glue
    `wasm_exec_tinygo.js` yang sama — **jangan campur dengan
    `wasm_exec_go.js`, tidak ada modul Go di kategori ini**);
    `src/components/crypto/` (`SecretViewer.astro` dengan masking
    default, `VerdictCard.astro`, komponen editor/hasil setara
    `CodePane` — .astro + TS, delta 2). **Aturan rendering rahasia
    mengikat (lebih ketat dari Kategori 12):** kunci privat /
    mnemonic / password / seed **tersamar secara default** dengan
    tombol tampil per baris, **zero `innerHTML`** pada tampilan
    rahasia, **tidak pernah disimpan** (tanpa `localStorage`,
    `IndexedDB`, cookie — **tidak ada pengecualian di kategori
    ini**, berbeda dengan satu-satunya pengecualian situs yaitu
    status checklist ASVS #168), **tidak pernah di-log**
    (`console.log` isi input dilarang di kode produksi), dan
    dibersihkan dari DOM saat navigasi pergi (khusus #58 kolom
    pemeriksa, #66 mnemonic). Ekspor laporan lokal JSON/Markdown/
    CSV di tiap tool yang relevan.
12. **CSP digabung, bukan diganti.** Tidak ada origin eksternal
    baru: semua kriptografi lokal; `csp_evaluator`,
    `@zxcvbn-ts`, `qrcode-generator` di-bundle dari npm sebagai
    chunk ESM lazy (dynamic import Vite, same-origin) — bukan CDN.
    `public/_headers` tetap tanpa origin eksternal di
    `connect-src` (`'self' blob: data:` sesuai konsep §1.B.3).
    **Tidak ada pengecualian per-halaman seperti #171** — kategori
    ini tidak melakukan fetch ke target pengguna sama sekali.
    Seluruh 15 tool tunduk pada smoke 0 permintaan keluar.
13. **Toolchain & gotcha build carry-over dari Kategori 3/12.**
    Toolchain terpasang cocok dengan konsep (Go 1.27.4, TinyGo
    0.45.0 — tidak ada selisih versi seperti Kategori 3 delta 3).
    Modul TinyGo dibangun dengan `-target=wasm -no-debug
    -opt=z` (tanpa `wasm-opt` — resep `wasm-opt -Os` hanya untuk
    modul Go seperti `pdf-core`/`dev-schema`/`sec-core`, yang
    tidak ada di kategori ini). **JANGAN PERNAH `--all-features`**
    (merusak wasm Go — tidak relevan di sini, dicatat untuk
    kelengkapan). `GOTMPDIR="$HOME/.cache/go-tmp"` wajib sebelum
    perintah Go apa pun yang menyentuh modul besar (`/tmp` VM
    hanya 512 MB tmpfs — Kategori 3 delta 15). Gerbang diassert
    di `scripts/build-wasm.mjs`: `brotliTargetKB`/`brotliGateKB`
    di `wasm/tools/crypto-lite/tool.json` dan
    `wasm/tools/crypto-heavy/tool.json` (`"domain": true` agar
    masuk `wasm-manifest.json` ber-hash) + asersi Brotli seperti
    Kategori 3 delta 5.
14. **Disiplin verifikasi versi & API.** Versi diverifikasi ulang
    di awal tiap sprint (`go list -m -versions` / `npm view`)
    sebelum masuk `wasm/go.mod` / `package.json`. Tanda tangan
    API dibaca dari source modul yang terunduh sebelum dipakai
    (item terbuka: `pquerna/otp`, `mr-tron/base58`,
    `google/uuid` v7 — dua yang terakhir **sudah** diverifikasi
    penulis konsep dari source, dicatat di konsep §6A). Item TIDAK
    TERVERIFIKASI di atas tidak boleh dikutip sebagai fakta di
    code, UI, maupun commit message.
15. **Deploy tetap per milestone (persetujuan Aris), bukan per
    sprint.** Tidak ada push/deploy di tahap perencanaan ini.
16. **Wordlist BIP39: embed + asersi hash saat build.** Wordlist
    Inggris resmi `bitcoin/bips` `bip-0039/english.txt` (2.048
    kata, ~13 KB) di-embed via `//go:embed` di
    `wasm/pkg/cryptolite/wordlist/` dan **hash SHA-256-nya
    diasertasi saat build** (`2f5eed53…`, konsep §2 #66) — pola
    yang sama dengan asersi 345-item ASVS di #168. Bila hash
    tidak cocok, build gagal. Normalisasi **NFKD** dilakukan di
    lapisan JS klien (`String.prototype.normalize('NFKD')`)
    sebelum dikirim ke Wasm — bukan di Go — sehingga tidak butuh
    dependensi `x/text`.
17. **Pemeriksaan runtime yang belum terukur (wajib di CRY-2).**
    Probe penulis konsep hanya membuktikan kompilasi + ukuran
    link. Yang wajib diukur saat implementasi (§3.C konsep):
    waktu pembuatan RSA-4096 di Wasm; waktu Argon2id (m=19 MiB)
    di Wasm; waktu PBKDF2 600.000 iterasi di Wasm. Bila RSA-4096
    >30 detik di perangkat uji, beri label "lambat" dan
    pertahankan default 2048 (konsep §2 #60). Hasil ukur dicatat
    di file ini sebagai delta baru bila menyimpang dari asumsi.
18. **Aturan eskalasi compiler (konsep §3A, mengikat).** Bila
    satu handler TinyGo gagal saat implementasi (error kompilasi
    / panic runtime) — **dilarang** memodifikasi/fork TinyGo.
    Pindahkan handler itu secara bersih ke modul baru dan
    perbarui rute pada `crypto-client.ts`. Keputusan itu wajib
    dilaporkan ke pemilik, bukan diambil diam-diam. (Catatan:
    tidak seperti Kategori 3/12, kategori ini tidak punya modul
    Go standar sebagai tujuan eskalasi — modul eskalasi dibuat
    baru bila dibutuhkan, dan itu adalah keputusan pemilik.)

## Empat belas jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §5) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | `golibs.io/base58` adalah backdoor Des 2026 (org `base-encode`, pemicu ≤30 karakter, `alphabet.a`, AES-256-GCM + Argon2id stage-2) — HANYA `github.com/mr-tron/base58` v1.3.1 | CRY-1: `go.mod` hanya berisi `mr-tron/base58`; grep `golibs` di repo = 0 hasil; tes #64 round-trip Base58 |
| 2 | `tyler-smith/go-bip39` DIHAPUS dari GitHub (404 web + API) — BIP39 implementasi sendiri dari stdlib + wordlist resmi | CRY-2: `go.mod` tidak berisi `tyler-smith/go-bip39` maupun `cosmos/go-bip39`; tes #66 vektor `vectors.json` trezor/python-mnemonic |
| 3 | `zxcvbn` Dropbox mati sejak 2017 → `@zxcvbn-ts/core` 4.3.0 + API `ZxcvbnFactory`/`check`/`checkAsync` | CRY-4: `package.json` hanya berisi `@zxcvbn-ts/*`; tes #58 skor 0–4 + estimasi waktu retak tampil |
| 4 | ML-KEM TIDAK PUNYA 512 di stdlib Go (hanya 768/1024) | CRY-3: UI #61 tidak pernah menulis "ML-KEM-512"; tes #61 hanya 768/1024 |
| 5 | WebCrypto TIDAK PUNYA SHA-3 / Argon2 / bcrypt / ChaCha20-Poly1305 / PQC | CRY-1/2: tidak ada `subtle.digest('SHA-3', …)` di kode; semua itu dari Wasm |
| 6 | bcrypt MENOLAK password >72 byte (byte UTF-8, bukan karakter) — jangan potong diam-diam | CRY-2: tes #63 password 73 byte → error `PASSWORD_TOO_LONG` + pesan UI yang jelas |
| 7 | Argon2id OWASP (m=19 MiB, t=2, p=1) — BUKAN opsi 2 GiB RFC 9106 | CRY-2: tes #63 parameter default = 19456/2/1; format PHC `$argon2id$v=19$m=19456,t=2,p=1$…` |
| 8 | Varian Base85 TIDAK saling bertukar (Ascii85 vs Z85 vs RFC 1924) — jangan tebak otomatis | CRY-1: tes #64 string Ascii85 tidak bisa didekode sebagai Z85; UI tidak pernah menebak antar keduanya |
| 9 | PBKDF2/HKDF stdlib Go 1.27 generik, hash PERTAMA, kembalikan `([]byte, error)` — bukan tanda tangan `x/crypto` lama | CRY-1/2: kode #59 memakai `pbkdf2.Key(sha256.New, …)`; tidak ada `x/crypto/pbkdf2` di `go.mod` |
| 10 | MD5 / SHA-1 adalah LAWAS — jangan pernah menyebutnya "aman" | CRY-1: label "Lawas" di setiap baris hasil #56/#57; grep "aman" di sekitar MD5/SHA-1 = 0 hasil |
| 11 | ML-DSA TIDAK ADA di handshake TLS Go 1.27.4 — jangan klaim "TLS pasca-kuantum" | CRY-3: UI #61/#67 tidak pernah menulis "TLS pasca-kuantum"; hanya kunci/tanda tangan/inspeksi sertifikat |
| 12 | Stdlib `uuid` Go 1.27 MINIMAL (tanpa `Version()`/`Time()`) — pakai `google/uuid` v1.6.0 | CRY-1: kode #65 tidak memanggil `Version()`/`Time()` pada stdlib `uuid`; monotonisitas v7 dari `google/uuid` |
| 13 | RSA didepresiasi setelah 2030 (IR 8547 final) — label "jalur lawas", default Ed25519 | CRY-2: UI #60 label depresiasi tampil + default Ed25519; tes: RSA tanpa label = gagal |
| 14 | `encoding/json` dan `fmt` DILARANG di TinyGo (membengkakkan Wasm ~5x) — parsing JSON manual | CRY-1/3: grep `encoding/json`/`"fmt"` di `wasm/pkg/cryptolite/` dan `wasm/pkg/cryptoheavy/` = 0 hasil |

## Urutan eksekusi (dari konsep §3 + §7)

- **Sprint CRY-1:** probe ukuran crypto-lite DULU (delta 6) —
  fondasi crypto-lite (TinyGo 0.45.0) — `cryptolite` package +
  `crypto-lite-worker.ts` + `crypto-pipeline` (types/client) +
  `SecretViewer` + `VerdictCard` (.astro + TS) + gerbang ukuran
  Brotli — plus #56 Hash Generator, #57 File Checksum Verifier,
  #62 HMAC, #64 Base Encoder/Decoder, #65 UUID/ULID/NanoID.
  Gerbang: `go test` + `tinygo test` handler sprint ini, build
  hijau, crypto-lite Brotli ≤450 KB target (keras 550 KB), smoke
  browser per alat.
- **Sprint CRY-2:** #59 AES-GCM, #60 Key Pair Generator, #63
  Bcrypt/Argon2id, #66 BIP39, #68 TOTP/HOTP (crypto-lite +
  Tier-3 QR). Gerbang: pengukuran runtime (delta 17) + tes
  rahasia (tidak ada di localStorage/console/URL) + asersi hash
  wordlist BIP39.
- **Sprint CRY-3:** probe ukuran crypto-heavy DULU (delta 6) —
  fondasi crypto-heavy (TinyGo 0.45.0) + #61 Post-Quantum,
  #67 X.509/CSR Decoder, #69 SSH Fingerprint. Gerbang:
  crypto-heavy Brotli ≤450 KB target (keras 550 KB) + tautan
  silang #67↔#162 (delta 8).
- **Sprint CRY-4:** Tier-3 JS: #58 Password Generator
  (zxcvbn-ts), #70 CSP Builder (csp_evaluator) + tautan silang
  #70↔#151/#152 (delta 8) + integrasi akhir (indeks search,
  regresi penuh, smoke final). Gerbang: build hijau, kedua modul
  diukur ulang, smoke per alat, Network 0 request keluar.

## Hal terbuka sebelum Sprint CRY-1

1. **Tidak ada keputusan pemilik yang tertunda.** Semua keputusan
   §7 konsep sudah diadopsi sebagai delta di atas (04-05, 04-07,
   04-08, 04-09) atas perintah pemilik "kerjakan semua"
   (2026-12-07) — dicatat di sini agar pemilik bisa menolak bila
   tidak setuju, bukan sebagai blocker.
2. **Perlu dikonfirmasi saat sprint berjalan (bukan blocker):**
   tanda tangan API `pquerna/otp` dari source modul yang
   terunduh (belum dibaca — berbeda dengan `google/uuid` dan
   `mr-tron/base58` yang sudah diverifikasi penulis konsep dari
   source); kolom-kolom yang dipakai `csp_evaluator` 1.1.8 di #70
   (sudah dipakai #152, reuse polanya); hasil pengukuran runtime
   delta 17.
3. **Tidak ada blocker teknis untuk CRY-1.** Semua yang dibutuhkan
   CRY-1 sudah terverifikasi di atas; probe crypto-lite (delta 6)
   adalah verifikasi ulang kerangka produksi atas probe p13
   penulis konsep, bukan penjajakan buta.

## Addendum CRY-2 (2026-12-07 — hasil implementasi Sprint CRY-2)

1. **API `pquerna/otp` v1.5.0 SELESAI dibaca dari source** (item
   terbuka di atas tertutup): `totp.GenerateCodeCustom(secret,
   t, totp.ValidateOpts{Period, Skew, Digits, Algorithm})`,
   `totp.ValidateCustom(..., Skew 1 = jendela ±1)`,
   `totp.Generate(GenerateOpts{Issuer, AccountName, Period,
   Secret, Digits, Algorithm, Rand}) -> *otp.Key`,
   `hotp.GenerateCodeCustom(secret, counter, hotp.ValidateOpts)`,
   `otp.NewKeyFromURL(string)`; `Key` mengekspos `Type/Issuer/
   AccountName/Secret/Period/Digits/Algorithm/URL` — TIDAK ada
   `Counter()` (counter HOTP di-parse manual dari query URI).
   Dependensi ikutannya `boombuler/barcode` v1.0.1 (dipakai
   `Key.Image`) ikut ter-link ke crypto-lite.
2. **Pengukuran runtime delta 04-17 SELESAI** (Node/V8 di VM,
   crypto-lite.wasm produksi, sesudah pemanasan): RSA-2048
   ~0,9–1,6 dtk; RSA-3072 ~0,9–1,4 dtk; **RSA-4096: 7,1 dtk dan
   37,3 dtk pada dua sampel — sampel kedua MELEBIHI 30 detik**,
   jadi opsi RSA-4096 di UI #60 diberi label "lambat, bisa >30
   detik" sesuai aturan delta 17 (default tetap 2048). Argon2id
   OWASP (m=19456 KiB, t=2, p=1): 50–70 ms. PBKDF2-HMAC-SHA-256
   600.000 iterasi (via enkripsi #59): 1,0–1,2 dtk. bcrypt cost
   10: ~121 ms.
3. **Ukuran crypto-lite setelah CRY-2: 1.497.040 B mentah /
   454,0 KB Brotli** (`crypto-lite.84cbe179.wasm`) — MELEBIHI
   target 450 KB sebesar 4,0 KB, tetapi jauh di bawah gerbang
   keras 550 KB (margin 96 KB). Gerbang sprint CRY-2 di
   plan-crypto.md memang gerbang keras ≤550 KB, jadi sprint
   lolos; dicatat di sini secara transparan karena target 450 KB
   terlampaui (penyumbang terbesar tambahan CRY-2: rantai impor
   `pquerna/otp` + `boombuler/barcode` dan `crypto/rsa`).
   Estimasi probe p13 penulis konsep (346,2 KB) terbukti optimistis
   terhadap handler produksi penuh.
4. **KDF #59 = PBKDF2 saja** mengikuti plan-crypto.md + konsep §2
   (envelope `ftk1` tidak membawa penanda KDF, jadi KDF harus
   tetap); opsi kunci mentah 16/24/32 byte tersedia. Argon2id
   tetap hanya di #63.

## Addendum CRY-3 (2026-12-07 — delta 04-19: pemisahan crypto-heavy, #61 ke Tier-3 JS)

19. **Delta 04-19 (KEPUTUSAN PEMILIK, 2026-12-07) — crypto-heavy
    dipisah; #61 pindah mesin ke Tier-3 JS.** Saat implementasi
    CRY-3, build produksi modul gabungan crypto-heavy (PQ + X.509
    + SSH) GAGAL di langkah wasm-opt dan implementer berhenti
    sesuai delta 04-18. Rantai sebab terukur: kode FIPS 140
    ML-DSA Go 1.27 menghasilkan satu fungsi dengan 25.009 locals
    (128.255 locals pada -opt=0); tiga pass kunci Binaryen -Oz
    (`simplify-locals`, `coalesce-locals`, `inlining-optimizing`)
    mati/OOM pada fungsi itu di dalam batas memori VM build
    (sel 6 GB), di Binaryen 133 (bawaan TinyGo) maupun 132 (npm).
    Jalan pintas asyncify-only menghasilkan biner 785,8 KB Brotli
    — di atas gerbang keras 550 KB dan dengan kualitas optimasi
    lebih buruk — jadi ditolak. Keputusan pemilik:
    (a) **`crypto-heavy` hanya memuat #67 + #69** (handler PQ
    dihapus dari modul Go) dan dibangun lewat pipeline standar:
    hasil akhir **1.739.848 B mentah / 468,6 KB Brotli**
    (`crypto-heavy.5f6d83b5.wasm`) — di atas target 450 KB sebesar
    18,6 KB, di bawah gerbang keras 550 KB; pola penerimaan yang
    sama dengan crypto-lite 454,0 KB di CRY-2.
    (b) **#61 pindah ke Tier-3 JS `@noble/post-quantum` 0.7.1**
    (dependensi hanya @noble/curves + @noble/hashes + @noble/ciphers
    2.4.0; hanya entry point `./ml-kem.js` dan `./ml-dsa.js` yang
    diimpor, malas via dynamic import). Total closure chunk malas
    di dist: **29.637 B mentah / 10,3 KB Brotli** — jauh lebih
    kecil dari semua alternatif wasm. Alternatif yang DITOLAK:
    modul Go standar untuk #61 (kelas ±2 MB Brotli, perlu gerbang
    sendiri), melonggarkan gerbang crypto-heavy ke ±800 KB, dan
    membangun wasm di mesin ber-RAM besar (memutus reproduksibilitas
    `npm run build`).
    (c) **Koreksi probe konsep p14:** angka gabungan p14
    (crypto-heavy penuh 332,5 KB Brotli) TIDAK tereproduksi pada
    struktur modul produksi (bridge + callback JS + 7 handler
    hidup) — p14 tidak boleh dikutip lagi sebagai angka yang bisa
    dicapai. (Pola yang sama dengan p13 crypto-lite: 346,2 KB probe
    vs 454,0 KB produksi, sudah dicatat di Addendum CRY-2.)
    Konsekuensi API #61 (dibaca dari source paket, delta 04-14):
    `keygen(seed)` noble mengembalikan kunci privat PENUH
    (2.400 B ML-KEM-768) — UI menampilkan **seed** (64 B KEM /
    32 B DSA) sebagai "kunci privat (seed)", konsisten dengan
    konsep §2; ukuran tabel dibaca dari field `lengths` pustaka
    saat runtime. Tanda tangan default hedged; mode deterministik
    `extraEntropy: false` (rnd 0^32 FIPS 204). Kebenaran #61
    dibuktikan **18 vektor resmi NIST ACVP** FIPS 203/204
    (keyGen/encaps/decaps ML-KEM-768/1024; keyGen/sigGen
    deterministik/sigVer ML-DSA-44/65/87) di
    `tests/pq-client.test.mjs` (26/26 lolos; fixture
    `tests/fixtures/pq-acvp.json` dari repo usnistgov/ACVP-Server).
    Baris engine #61 di konsep §2 dan master plan digantikan delta
    ini; ML-KEM-512 tetap tidak ditawarkan.
