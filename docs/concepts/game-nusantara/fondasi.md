# free-toolkits — Konsep Fondasi Game Nusantara (Shell, Save, Login/Sync)

Tanggal konsep: 15 Desember 2026. Perintah Aris: *"Deep fondasi dulu (shell,
save, login/sync), lalu deep per game gelombang pertama."* Syarat Aris:
storage + login pengguna tidak wajib; offline penuh tanpa login; login hanya
untuk gonta-ganti browser/perangkat; mekanisme harus menjaga free tier tidak
bengkak.

Status: **disetujui Aris 15 Desember 2026 — fase-1 build dimulai**
(spike GAM-0 → shell/save lokal + Ular Klasik percontohan; lihat
`docs/plans/19-game-nusantara.md`). Belum ada game dibangun, akun/layanan
eksternal dibuat, atau push/deploy dari persetujuan ini. Basis
live: 265 tool / 18 kategori di https://arc.ai.id (Astro 7.4 static +
Tailwind 4, Cloudflare Workers Static Assets, CSP ketat `connect-src 'self'`,
PWA/offline, zero-upload untuk tool).

Skill yang dirutekan: `spec-driven-development`, `save-systems`,
`game-ui-ux`, `input-systems`, `audio-design`, `game-feel`,
`game-performance-optimization`, `web-game-playtest`, `game-docs`,
`prototype-fast`, `impeccable`/`frontend-ui-engineering` (shell UX),
`ponytail`. Flag `SOURCE.md` skill gamedev dihormati: contoh CDN dilarang
(self-host saja, CSP kita menang), aturan commit per unit Aris menang atas
`game-docs`, budget pass `game-loop` tidak pernah mengalahkan approval Aris.

Riset pendukung (15 Des 2026): dokumentasi resmi Cloudflare/Google/OWASP/
Resend/passkeys.dev untuk batas free tier + opsi login; audit arsitektur repo
(registry, kategori, CSP, service worker, deploy); riset engine/save/shell
dari skill terinstal + registry npm. Angka yang belum terverifikasi masuk
register UNVERIFIED (§11), tidak ditulis sebagai fakta.

---

## 1. Keputusan headline

1. **Local-first mutlak.** Save utama selalu di perangkat (IndexedDB).
   Tanpa login, game utuh: main, progres, skor, offline. Login tidak
   membuka konten/mekanik apa pun — ia hanya menyinkronkan save.
2. **Cloud = brankas blob, bukan server game.** Satu Worker yang sama
   melayani aset statis + route `/api/*` same-origin; satu database D1
   menyimpan blob save terkompresi per akun per game. Server tidak
   menjalankan logika game, tidak memvalidasi ekonomi, tidak menentukan
   outcome. Konsekuensi jujur: tidak ada leaderboard global/hadiah yang
   kredibel di fondasi ini (§10).
3. **Login v1 = kode sinkronisasi anonim; Google menyusul di skema yang
   sama.** Nol PII, nol dependensi eksternal, CSP utuh. Skema identitas
   provider-agnostik sejak hari pertama agar Google (dan kelak passkey)
   masuk tanpa migrasi save. Magic link email ditolak untuk v1 dengan
   bukti (§5.4). Keputusan final di tangan Aris (§12, D-1).
4. **Gelombang-1 tanpa engine.** DOM + vanilla TypeScript + Canvas 2D
   menutup kesepuluh game. Phaser (±401 KB gzip) / PixiJS (±166 KB
   tree-shaken) / three.js (±181 KiB) dicadangkan untuk game yang profil
   frame-nya membuktikan kebutuhan, bukan fondasi default (§7).
5. **Kategori ke-19 "Game Nusantara"** (`game-nusantara`, gradien
   `#991b1b → #b45309` bebas tabrakan dua arah terverifikasi), game hidup
   di `/tools/<slug>/` seperti 265 entri lain — sitemap/llms/search/
   katalog otomatis benar tanpa perubahan generator (§8).
6. **Guardrail lama dibalik secara sadar dan terbatas.** `AGENTS.md`
   menyatakan "Zero backend… zero-upload" dan UI mengklaim "0 KB
   diunggah"/"Tanpa server, tanpa akun". Fondasi ini mengusulkan amendemen
   eksplisit: tool tetap zero-upload; game tetap local-first; **hanya**
   save game yang pemain pilih sinkronkan yang meninggalkan perangkat,
   dan klaim UI dibuat kondisional per game (§8.4, §10). Tanpa amendemen
   itu, halaman game cloud pertama akan membuat situs berbohong.

## 2. Arsitektur keseluruhan

```
Browser pemain
├─ Halaman game (aset statis Astro, chunk lazy per game)
│  ├─ Shell bersama (save, input, audio, HUD, kartu skor)
│  ├─ Rules game (modul polos, teruji Node, tanpa DOM)
│  └─ IndexedDB: save lokal (otoritas utama) + antrean sinkronisasi
└─ fetch same-origin /api/*  (hanya bila login; CSP tidak berubah)
        │
Cloudflare Worker (satu script, satu origin arc.ai.id)
├─ run_worker_first = ["/api/*"]  → handler API (auth + save blob)
└─ aset statis dist/              → gratis, tidak menggerus kuota request
        │
D1 (satu database): users · identities · sessions · saves
```

Prinsip aliran data:

- **Main tidak pernah menunggu jaringan.** Load save lokal dulu, render,
  baru (bila login) tarik versi cloud dan rekonsiliasi di latar.
- **Sinkronisasi adalah efek samping, bukan jalur kritis.** Gagal sync =
  antrean lokal + coba lagi nanti; tidak ada modal error yang menghalangi
  main.
- **Satu slot save per game per akun.** Bukan riwayat versi cloud; slot
  lokal A/B (§4) adalah jaring pengaman korupsinya.
- **Semua token/kode di-hash at-rest.** Server tidak menyimpan kredensial
  yang bisa dipakai ulang bila database bocor.

## 3. Shell game bersama

Satu modul shell di-lazy-load per halaman game, nol dependensi engine,
dibangun sekali di sprint fondasi, dipakai semua game. Isi minimum:

### 3.1 Layar & HUD
- Stack layar (main / pause / pengaturan / bantuan / konfirmasi /
  hasil): hanya layar teratas menerima input; fokus terperangkap di
  modal; fokus kembali saat overlay ditutup (`game-ui-ux`).
- Safe-area sungguhan: `viewport-fit=cover` + padding
  `env(safe-area-inset-*)` untuk HUD kritis; dekorasi boleh bleed.
- HUD event-driven (subscribe perubahan state), bukan polling per frame.
- Teks Bahasa Indonesia dari string table per game; kontras ≥4,5:1;
  warna bukan satu-satunya sinyal.
- Token sentuh fondasi: target sekunder ≥44px, aksi utama ≥52px
  (≥56px untuk tombol keluar fullscreen, mengikuti preseden
  `presentasi.ts`). Ditegakkan tes sprint, diukur rendered.
- **Layar masuk: splash + fullscreen + orientasi** (aturan Aris
  2026-12-15, retrofit Ular + Warung): membuka game menampilkan
  splash screen ber-art-direction khas game itu (bukan templat
  generik berganti judul) dengan indikator loading jujur terikat
  kesiapan nyata (save termuat), animasi masuk singkat yang bisa
  dilewati, menu utama ringkas (mode/lanjut/status sync/suara),
  dan tombol Masuk besar ≥52px. Ketukan Masuk adalah gestur sah
  untuk `requestFullscreen` panggung + `screen.orientation.lock`
  sesuai deklarasi registry `game.orientasi`
  (`portrait|landscape|bebas`, diputuskan di konsep tiap game dari
  desain panggungnya; game landscape di mobile dipaksa landscape).
  Browser mewajibkan gestur dan kunci orientasi hanya bekerja di
  fullscreen (Android Chrome); iOS Safari tidak mendukung
  keduanya — fallback jujur: panggung penuh-jendela + layar
  "putar perangkat" terdesain/animatif saat orientasi tidak cocok
  di perangkat sentuh, dengan jalan keluar "Tetap main".
  Desktop: fullscreen dengan tombol keluar ≥56px jelas, mode
  jendela tetap tersedia. Keluar fullscreen menjeda aman, progres
  tidak hilang. Panggung mengisi fullscreen dengan safe-area;
  sentuh ≥44/primer ≥52 di kedua orientasi; reduced-motion
  dihormati. Gerbang tiap game: screenshot splash+panggung
  desktop+mobile sesuai orientasi deklarasinya. Fullscreen/kunci
  sungguhan di perangkat nyata tidak terbukti headless —
  dinyatakan UNVERIFIED sampai uji perangkat Aris.

### 3.2 Loop & performa
- `requestAnimationFrame`, delta ter-clamp; timestep simulasi tetap
  (akumulator) untuk arcade; rules terpisah dari render.
- Budget frame 60 FPS = 16,67 ms dengan sub-budget (script ±5 ms,
  render ±4 ms, UI ±2 ms, slack; headroom mobile 20–30% untuk thermal).
  Ukur frame time p95/p99, bukan FPS sesaat.
- Pause otomatis saat `document.hidden`; resume tidak melompatkan
  simulasi (delta dibuang, offline-settle §4.4 yang menangani jeda).
- Cap DPR `min(devicePixelRatio, 2)` (1,5 untuk fill-heavy); pool
  partikel/objek hot-loop; nol alokasi per-frame di steady state.

### 3.3 Input aksi
- Gameplay membaca aksi bernama (`geser-kiri`, `konfirmasi`, `jeda`);
  binding sentuh/keyboard/mouse/gamepad adalah data (`input-systems`).
- Edge vs held dibedakan; buffer aksi diskret 0,1–0,2 detik game-time;
  deadzone radial + rescale untuk analog virtual (layangan/pinang).
- `touch-action: none` di area game; cegah scroll/zoom tak sengaja;
  alternatif non-gesture untuk setiap gesture; prompt mengikuti
  perangkat input terakhir. Rebinding penuh menyusul bila perlu —
  gelombang-1 binding tetap + alternatif sentuh setara.

### 3.4 Audio
- Bus WebAudio: `music/sfx/ui → master → compressor (limiter) →
  destination`; slider pemetaan kuadrat; mute sejati; setting persisten.
- AudioContext lahir/resume hanya dari gesture asli (tombol "Main"
  adalah gesture alami); periksa `ctx.state === 'running'`, resume lagi
  saat tab kembali terlihat. Tidak ada `await` jaringan sebelum resume
  di handler yang sama (Safari).
- Default SFX sintesis prosedural (oscillator + envelope): nol byte
  aset, nol isu lisensi, cocok CSP. Sampel self-hosted hanya bila
  karakter memang butuh, dengan budget ukuran per game (§7.3).
- Variasi pitch/volume kecil per SFX berulang; ducking musik di bawah
  stinger besar lewat gain terpisah, bukan menimpa slider pemain.

### 3.5 Juice & aksesibilitas gerak
- Tier cue kecil/sedang/besar dari event state nyata; trauma shake
  (`shake = trauma²`), hit-stop satu pemilik time-scale <0,15 detik,
  squash/stretch di visual saja, semua efek kembali persis ke rest.
- `prefers-reduced-motion` + setting reduce-shake/reduce-flash;
  flash besar ≤3×/detik; feedback tidak memblokir input; outcome tetap
  terbaca dalam mode muted + reduced-motion.
- Pakai ulang yang sudah terbukti: konfeti + probe reduced-motion
  (`acak-pipeline/konfeti.ts`), pola "hasil dulu, animasi kemudian"
  (`acak.ts`), acak CSPRNG adil untuk dadu/kocokan tradisional.

### 3.6 Kartu skor & berbagi
- Kartu PNG 1200×630 per game (parameterkan `perangkat/kartu.ts`:
  kepala + gradien kategori saat ini hardcode Kategori 16) + ekspor/
  salin/WhatsApp dari `acak-pipeline/ekspor.ts` (sudah menangani
  keanehan unduh iOS). Kartu adalah satu-satunya "leaderboard" fondasi
  ini: dibagikan pemain sendiri, tanpa server.
- Riwayat skor/sesi lokal mengikuti pola `perangkat/riwayat.ts`
  (kunci `free.<slug>.history.v1`, maks 20 entri), terpisah dari save.

### 3.7 Fullscreen & panggung
- Pakai ulang `acak-pipeline/presentasi.ts` (probe dukungan, fallback
  panggung fixed jujur di iPhone Safari, tombol keluar ≥56px);
  parameterkan warna latar yang saat ini keluarga pink Kategori 17.
- Pause tidak membekukan menu pause (animasi menu waktu unscaled).

## 4. Save lokal (otoritas utama)

### 4.1 Format envelope
```ts
interface SaveEnvelope {
  version: number;        // integer, mulai 1, naik per perubahan skema
  gameId: string;         // slug game
  savedAtMs: number;      // epoch ms tulis terakhir
  lastSeenMs: number;     // untuk offline-settle idle (§4.4)
  deviceId: string;       // id acak per browser (deteksi konflik §6.3)
  data: unknown;          // data polos per game (id, angka, flag, seed)
}
```
Data polos saja — bukan objek DOM/engine; state dibangun ulang dari data
saat load. JSON sampai terukur perlu biner (`save-systems`).

### 4.2 Penyimpanan: IndexedDB dua slot + pointer
- **IndexedDB utama** (async, transaksional, kuota besar). localStorage
  hanya 5 MiB per origin dan **berbagi dengan 265 tool** di origin yang
  sama — save game besar di sana bisa menggagalkan penyimpanan tool lain.
  localStorage dipakai hanya untuk setting kecil + penanda sinkron
  darurat (`lastSeenMs` saat `pagehide`, karena transaksi IndexedDB
  async bisa tidak sempat commit saat tab dibunuh).
- Atomisitas: dua record slot A/B + record meta penunjuk dalam **satu
  transaksi**; tulis slot non-aktif, flip pointer, commit. Crash di
  tengah = slot lama utuh (padanan temp+`.bak`+rename).
- Load defensif: parse → versi → **tolak save versi lebih baru** dengan
  pesan jujur (jangan half-load) → migrasi berantai v→v+1 (fungsi murni,
  disimpan selamanya, fixture save asli per versi di tes) → validasi
  range/kunci → terapkan. Gagal → slot cadangan + beri tahu pemain.
- Autosave di batas aman (checkpoint, `visibilitychange`/`pagehide`),
  ter-throttle; slot autosave terpisah dari slot manual bila game
  menyediakan simpan manual.

### 4.3 Eviction & kejujuran penyimpanan
- Default storage browser adalah *best-effort*: di bawah tekanan disk,
  seluruh data satu origin bisa dihapus tanpa bertanya. Safari ITP
  menghapus script-writable storage setelah 7 hari pemakaian Safari
  tanpa interaksi di situs itu (web app Home Screen dikecualikan).
- Mitigasi fondasi: minta `navigator.storage.persist()` **setelah**
  progres bermakna (bukan saat load); ekspor/impor kode cadangan (§4.5)
  sebagai fitur wajib, bukan bonus; saran halus "Tambahkan ke Layar
  Utama" untuk pemain iOS berprogres besar; copy UI jujur:
  *"Progres tersimpan di perangkat ini"* (+ "dan tersinkron ke akunmu"
  hanya bila login). Jangan menjanjikan keabadian.
- `QuotaExceededError`/IndexedDB gagal (private mode) → fallback
  localStorage terbatas + pesan Bahasa Indonesia, bukan crash senyap.

### 4.4 Offline earnings (simulator idle)
- `earnings = rate × elapsed × efisiensi`, dibayar dari selisih waktu,
  tidak pernah dari jumlah tick. `lastSeenMs` ditulis tiap autosave/
  hidden/pagehide/berkala. Rate yang berubah selama pergi dipecah per
  segmen event (generator selesai, sewa jatuh tempo) lalu dijumlah.
- Titik awal fondasi: **cap 8 jam, efisiensi 50%**, dinyatakan terbuka
  di modal "Selamat datang kembali". Angka final = balancing per game.
- Pecahan disimpan di angka internal, pembulatan hanya tampilan; bayar
  dulu sampai "sekarang", baru terapkan upgrade.
- **Manipulasi jam: batasi kerusakan, jangan hukum.** Tanpa server, jam
  perangkat adalah klaim pemain dan tidak bisa dibuat tamper-proof.
  Elapsed negatif/nol → bayar 0 dan penanda selalu maju ke sekarang;
  elapsed raksasa terpotong cap secara alami; tanpa penalti/flag curang.
  Diterima sebagai sifat game kasual tanpa ranking/hadiah nyata. Pola
  sama untuk seed harian Tebak Kata (tanggal WIB vs lokal = keputusan
  D-5, §12).

### 4.5 Ekspor/impor kode cadangan (nol biaya, selalu tersedia)
- Format `GN1.` + base64url(gzip(JSON envelope)) via
  `CompressionStream('gzip')` (Chrome 80+, Firefox 113+, Safari 16.4+;
  brotli belum merata — jangan dipakai untuk save). Magic+versi format
  agar bisa berevolusi; checksum CRC32/FNV untuk deteksi korupsi
  salin-tempel (bukan anti-cheat — kunci klien bisa diekstrak).
- Di IndexedDB simpan JSON/bytes langsung tanpa base64 (overhead +33%
  hanya untuk kode yang disalin manusia). Kompresi di IndexedDB hanya
  bila save terukur >±100 KB; ukuran save tycoon nyata diukur di
  prototipe pertama (perkiraan <50 KB = UNVERIFIED, §11).
- Ekspor juga jalur migrasi keluar yang jujur dari cloud (§10).

## 5. Login opsional

### 5.1 Skema identitas provider-agnostik (keputusan fondasi)
```sql
users      (id, created_at)
identities (provider, subject, user_id, created_at,
            PRIMARY KEY (provider, subject))
sessions   (token_hash, user_id, created_at, expires_at, last_seen_at)
saves      (user_id, game_id, blob, blob_bytes, save_version,
            client_saved_at_ms, server_updated_at, device_id,
            PRIMARY KEY (user_id, game_id))
```
Provider adalah string (`sync-code`, kelak `google`, `passkey`); subject
adalah pengenal stabil provider (hash kode, claim `sub` Google, credential
id passkey). Menambah provider = baris `identities` baru, nol migrasi save.
Satu akun bisa menautkan beberapa provider kelak (mis. kode + Google).

Sesi: cookie opaque `__Host-session=…; Path=/; Secure; HttpOnly;
SameSite=Lax` tanpa `Domain`; token acak ≥128 bit, server menyimpan
hash-nya (bisa di-revoke/dihapus). Bukan bearer di localStorage (bisa
dieksfiltrasi XSS). CSRF: SameSite adalah defense-in-depth, bukan
pengganti — mutasi wajib header kustom/`Content-Type: application/json`
+ verifikasi `Origin` persis dan/atau `Sec-Fetch-Site: same-origin`;
tidak ada mutasi lewat GET.

### 5.2 V1: kode sinkronisasi anonim (rekomendasi)
- Server membangkitkan kode acak ≥128 bit entropi (CSPRNG), ditampilkan
  sekali dalam grup terbaca; server hanya menyimpan hash-nya
  (SHA-256/HMAC + pepper Worker secret — entropi tinggi, tidak perlu KDF
  lambat yang mengancam CPU 10 ms, §6.1).
- Pairing browser baru: kode pendek terpisah, sekali pakai, TTL ±10
  menit, dibuat dari browser yang sudah login. Kode pendek tidak pernah
  jadi kredensial permanen; recovery code panjang adalah kredensialnya.
- Kelebihan: nol PII, nol dependensi eksternal, CSP utuh persis,
  offline-first tidak terganggu, tidak ada consent screen/verifikasi
  brand. Kekurangan dinyatakan jujur di UX: **kode hilang = save cloud
  tidak bisa dipulihkan** (save lokal di perangkat lama tetap ada;
  ekspor kode cadangan §4.5 adalah jalan keluar manual).
- Anti-abuse wajib karena akun anonim gratis: Turnstile di endpoint
  create/pair/redeem saja (bukan tiap sync), rate limit aplikasi, cap
  blob, respons generik anti-enumerasi. Rate limiting Cloudflare Free
  hanya 1 rule per IP/10 detik/Block — terlalu kasar untuk NAT
  Indonesia; pertahanan utama di aplikasi. Turnstile gratis unlimited
  (maks 20 widget), tetapi widget-nya script/iframe eksternal →
  pelonggaran CSP terbatas di halaman login saja; direktif persisnya
  UNVERIFIED sampai diverifikasi dari docs CSP Turnstile (§11).

### 5.3 Menyusul: Google, lalu passkey (di atas skema yang sama)
- **Google OAuth/OIDC**: project Google Cloud, client ID + secret
  (Worker secret), redirect URI persis, scope cukup `openid`, kunci
  user pada claim `sub` (bukan email; email hanya bila ada kebutuhan
  produk yang dinyatakan). Bentuknya **redirect top-level murni**
  (tautan GET `data-astro-reload` ke `/api/auth/google`): nol perubahan
  CSP. Yang dilarang: embed Google Identity Services/One Tap (menuntut
  `script-src`/`frame-src` accounts.google.com + Permissions-Policy
  FedCM) dan avatar eksternal (diblokir `img-src` — proxy same-origin
  atau inisial). Jangan tambah `form-action 'self'` (Chrome memeriksa
  tiap hop redirect; form POST login akan terblokir di hop Google).
  Tarif per-login Google: tidak ada tarif terpublikasi per Des 2026
  (UNVERIFIED sebagai "gratis selamanya", §11). Library OAuth dan biaya
  CPU verifikasi ID token dalam 10 ms wajib spike sebelum dijanjikan.
- **Passkey/WebAuthn**: synced passkey tercakup di Android 9+/iOS 16+/
  macOS 13+, tetapi bukan universal (Windows synced masih direncanakan)
  → tidak bisa jadi satu-satunya jalan masuk; pasangkan dengan recovery
  code. Kompatibilitas `@simplewebauthn/server` di Workers + CPU
  verifikasi signature UNVERIFIED — spike wajib.
- Urutan ini disengaja: fondasi tidak bergantung pada persetujuan/
  verifikasi pihak ketiga mana pun untuk bisa live.

### 5.4 Ditolak: magic link email (v1)
Cloudflare Email Sending di Workers Free hanya boleh ke alamat tujuan
terverifikasi milik akun sendiri; penerima publik mensyaratkan Workers
Paid. Alternatif Resend Free: 3.000 email/bulan, maks 100/hari, hard cap
— plus dependensi pihak ketiga, DNS SPF/DKIM, penyimpanan email (PII),
risiko enumerasi, dan token yang bisa dimakan pemindai link (perlu
halaman konfirmasi POST). Langkah berbayar pertamanya $20/bulan, jauh di
atas Workers Paid $5. Kompleksitas + PII + plafon 100/hari tidak
sebanding untuk sinkronisasi save opsional. Tinjau ulang hanya bila email
memang jadi identitas utama.

## 6. Sinkronisasi & model biaya free tier

### 6.1 Batas free tier terverifikasi (docs resmi, diakses 15 Des 2026)
| Produk | Free | Sumber |
|---|---|---|
| Workers | 100.000 request/hari/akun (reset 00.00 UTC), CPU 10 ms/invocation, memori 128 MB | developers.cloudflare.com/workers/platform/limits + /pricing |
| Static Assets | 20.000 file/version, 25 MiB/file; **request aset gratis unlimited** (kecuali Workers Caching diaktifkan — jangan) | idem |
| D1 | 5 juta rows read/hari, 100.000 rows written/hari, storage total 5 GB, 10 database, maks 500 MB/database, row maks 2 MB | developers.cloudflare.com/d1/platform/pricing + /limits |
| KV | 100.000 read/hari, **hanya 1.000 write/hari**, storage 1 GB, eventually consistent ≥60 dtk | developers.cloudflare.com/kv/platform/pricing + /limits |
| Durable Objects | Tersedia di Free (SQLite-backed): 100.000 request/hari, 13.000 GB-s/hari | developers.cloudflare.com/durable-objects/platform/pricing |
| Turnstile | Gratis, unlimited challenge, maks 20 widget | developers.cloudflare.com/turnstile/plans |

Putusan turunan: **KV gugur** untuk save/sesi (1.000 write/hari habis oleh
±1.000 sync; konsistensi longgar). **DO tidak perlu** untuk blob sederhana
(request browser→Worker→DO mengonsumsi dua kuota sekaligus); simpan
sebagai opsi serialisasi per-user kelak. Bottleneck sebenarnya adalah
**100.000 request Worker/hari** dan **CPU 10 ms/invocation** — bukan
storage. CPU hanya menghitung eksekusi kode (menunggu D1 tidak dihitung),
tetapi auth/parsing payload lazim 10–20 ms menurut Cloudflare sendiri →
verifikasi hash/JWT/passkey wajib spike terukur (§11).

Koeksistensi resmi: `run_worker_first = ["/api/*"]` + binding `ASSETS`.
Jangan `run_worker_first = true` (seluruh trafik halaman menggerus kuota;
kuota habis = 429, bukan fallback aset). Respons `/api/*` diberi
`Cache-Control: private, no-store` + `nosniff` oleh Worker — `_headers`
hanya menempel ke respons aset, bukan respons Worker.

### 6.2 Cap anti-bengkak (keputusan fondasi)
- Blob save terkompresi **≤64 KB per game**, **≤256 KB total per akun**
  (semua game), 1 slot per game per akun. Server menolak di atas cap
  (413) dan memvalidasi envelope (gameId dikenal, version integer,
  ukuran) sebelum menulis — klien tidak dipercaya.
- Sync ter-debounce: load 1× saat game dibuka (bila login), kirim saat
  checkpoint/pause/`pagehide`/interval ≥5 menit bila berubah, + tombol
  manual. Target ≤6 request API per sesi login. Tidak ada sync per aksi.
- Antrean offline: perubahan saat offline ditandai kotor lokal, dikirim
  sekali saat online kembali (bukan replay per perubahan).
- Sesi tidak di-touch per request (hindari rows written sia-sia);
  `last_seen_at` diperbarui paling sering harian.
- Akun anonim tanpa save >90 hari boleh dibersihkan (kebijakan
  retensi dinyatakan di UI/privasi; angka final keputusan D-4).

### 6.3 Konflik dua perangkat
Setiap save membawa `savedAtMs` + `deviceId` + versi server (ETag/
`server_updated_at`). Kirim memakai prasyarat versi (If-Match semantik):
- Versi cocok → tulis, versi naik.
- Versi tidak cocok (perangkat lain menulis duluan) → server menolak
  409 + mengembalikan metadata versi cloud. Klien **tidak** menimpa
  diam-diam: pemain memilih "Pakai progres perangkat ini" atau "Pakai
  progres tersinkron" dengan ringkasan (kapan, perangkat mana, angka
  kunci game). Pilihan pemain adalah keputusan final; yang kalah tetap
  bisa diekspor sebagai kode cadangan sebelum ditimpa.
- Jam perangkat tidak dipercaya untuk urutan konflik — versi server
  yang menentukan, `savedAtMs` hanya label tampilan.

### 6.4 Skenario kapasitas (aritmetika dari §6.1, bukan klaim vendor)
Asumsi: 1,2 sesi/pemain-login/hari, 6 request API/sesi, ±1 rows written
per sync (1 baris save; index minimal), save rata-rata terkompresi
8 KB/game × 3 game dimainkan = 24 KB/akun.

| DAU game | Adopsi login | Request API/hari | Rows written/hari | Putusan |
|---:|---:|---:|---:|---|
| 100 | 10% | ±72 | ±60 | Jauh di bawah plafon |
| 1.000 | 10% | ±720 | ±600 | Jauh di bawah plafon |
| 10.000 | 10% | ±7.200 | ±6.000 | 7% kuota request |
| 100.000 | 10% | ±72.000 | ±60.000 | 72% kuota request — masih free |
| 100.000 | 25% | ±180.000 | ±150.000 | **Melewati** request + rows written → Paid |

Storage: 24 KB/akun → plafon 500 MB/database tercapai di ±20.000 akun
aktif-save; cap total 256 KB/akun adalah kasus terburuk per akun
(±2.000 akun penuh). Jalan keluar tanpa biaya: shard akun ke beberapa
database D1 (10 database free, total 5 GB) berdasarkan hash user id —
keputusan ditunda sampai mendekati plafon, skema tidak berubah.

Langkah berbayar pertama bila terlampaui: **Workers Paid $5/bulan/akun**
(10 juta request/bulan, CPU maks 5 menit; D1 25 miliar read/50 juta
written/bulan termasuk; overage kecil per juta). Pasang Workers spending
limit sejak hari pertama Paid agar "tidak bengkak" terjaga mekanis.
Pemicu upgrade yang dinyatakan di muka: request harian >80.000 sustained
atau CPU 10 ms terbukti mengikat di spike — bukan tebakan.

Yang **tidak** diselesaikan $5: email publik (tarif per-email
UNVERIFIED) dan kewajiban privasi (§10) — keduanya memang di luar desain.

## 7. Engine & aset

### 7.1 Putusan engine gelombang-1: tanpa engine
| Game | Rekomendasi | Alasan |
|---|---|---|
| Warung Tycoon, Juragan Rental, Juragan Kos, Toko Kelontong | DOM + vanilla TS (SVG/CSS) | Tycoon UI-heavy: daftar, angka, tombol; DOM memberi aksesibilitas + wrap teks Indonesia gratis |
| Congklak | DOM/SVG + WAAPI | 16 lubang, tween tabur; tombol lubang aksesibel gratis |
| Panjat Pinang, Adu Layangan | Canvas 2D vanilla | Sprite sedikit, fisika custom ringan |
| Tebak Kata Harian | DOM murni | Tile + keyboard virtual + aria-live |
| Ular Klasik, Balok Susun | Canvas 2D vanilla | Grid diskret, objek ratusan |

Ukuran pembanding terverifikasi (Des 2026): Phaser 4.3.0 ±401 KB gzip
full, tidak tree-shakeable; PixiJS 8.23.0 ±166 KB gzip tree-shaken
(wajib `pixi.js/unsafe-eval` di bawah CSP tanpa `'unsafe-eval'` — nama
menyesatkan, import itu menghilangkan kebutuhan eval); three.js r187
±181 KiB min+gzip. Ketiganya MIT. Angka brotli + chunk hasil build
sendiri UNVERIFIED sampai diprobe lokal — tidak ada angka transfer yang
dikutip sebagai fakta proyek sebelum probe. Phaser di bawah CSP ketat
juga UNVERIFIED; adopsi engine apa pun mensyaratkan probe header produksi
+ probe ukuran chunk, persis pelajaran wasm kita.

Kapan naik kelas: partikel/sprite ribuan → PixiJS; platformer/tilemap/
fisika rigid-body sungguhan → Phaser; 3D sungguhan → three.js. Diputuskan
profil frame di perangkat target, bukan selera. Chunk engine selalu lazy
per halaman game; beranda/katalog nol chunk game.

### 7.2 Rules terpisah, teruji
Logika game (ekonomi tycoon, aturan congklak, settle offline) adalah
modul polos tanpa DOM/engine, diuji Node (`node --test` pola existing):
round-trip save, rantai migrasi, korupsi slot, settle dengan jam palsu,
enumerasi keadilan acak bila mengklaim adil. Render membaca state,
tidak memilikinya.

### 7.3 Aset
- Ilustrasi vektor/SVG/CSS buatan sendiri; font OFL self-hosted subset
  (pola Anton 26 KB); SFX sintesis prosedural default (§3.4).
- Budget awal per game: chunk JS ≤60 KB gzip (vanilla; diukur, bukan
  diklaim), aset tambahan hanya lazy saat "Main" ditekan, bukan saat
  halaman dibuka. Pelanggaran budget = keputusan eksplisit, bukan
  kebocoran diam-diam.
- Tidak ada aset dari layanan AI berbayar di fondasi ini (scenario-labs
  ditolak Aris); aset pihak ketiga hanya lisensi bersih + notice tertaut,
  pola 19 notice Fase 6.

## 8. Arsitektur kategori, registry, SEO

### 8.1 Kategori & routing
- Kategori ke-19 **Game Nusantara**, slug `game-nusantara` (turunan
  bersih, tanpa override), hub `/kategori/game-nusantara/`, gradien
  `#991b1b → #b45309` (merah bata → cokelat-emas kunyit; bebas tabrakan
  dua arah terhadap 293 entri gradien existing, terverifikasi audit).
  Gradien per game keluarga merah-bata/amber/cokelat, diaudit dua arah
  per sprint seperti pola existing.
- Game di **`/tools/<slug>/`**, bukan `/game/<slug>/`: seluruh
  infrastruktur (kartu, pencarian palet + search.wasm, sidebar, sitemap,
  llms.txt, JSON-LD) meng-hardcode awalan `/tools/`; preseden
  spin-wheel/bingo/truth-or-dare hidup nyaman di sana. Intent SEO hidup
  di slug/seoTitle/H1/intro kategori, bukan segmen URL. Halaman akun/
  sinkronisasi kelak adalah rute statis tersendiri (`/akun/`), bukan
  alasan memindahkan game.
- Aritmetika gelombang-1: 275 entri / 19 kategori / sitemap 295 /
  build 296 (README indeks).

### 8.2 Registry: satu objek opsional `game`
Ikuti preseden `image`/`pdf` di `src/content.config.ts`: 265 entri lama
tidak tersentuh; keberadaan objek adalah penanda "ini game".

```ts
game: z.object({
  genre: z.enum(['simulasi', 'tradisional', 'papan', 'kata',
                 'arcade', 'refleks', 'puzzle']),
  pemain: z.object({ min: z.number(), maks: z.number() }),
  durasiMenit: z.tuple([z.number(), z.number()]),
  simpan: z.enum(['tanpa', 'lokal', 'cloud-opsional']),
  offline: z.boolean().default(true),
  kontrol: z.array(z.enum(['sentuh', 'keyboard', 'mouse', 'gamepad']))
             .default(['sentuh']),
  orientasi: z.enum(['portrait', 'landscape', 'bebas']).default('bebas'),
}).optional(),
```

`simpan` adalah field terpenting: ia menggerakkan badge privasi
kondisional (§8.4) dan pernyataan batas privasi per game di kategori.
`compiler` tetap `'js'`. Tidak ada field path/route, gradien/glyph
(hidup di `categories.ts`/`glyphs.ts` per slug), atau skor runtime
(itu data API, bukan metadata build). Menambah game = langkah file yang
sama seperti tool (registry JSON, komponen, peta komponen + CROSS_LINKS,
gradien, glyph, tes sprint) + konstanta total di tes dinaikkan.

### 8.3 SEO per game
- Intent Bahasa Indonesia per game di deep-nya: mis. "congklak online",
  "game warung tycoon", "simulator rental motor" — dengan label jujur
  **simulator manajemen/tycoon** di title/deskripsi agar tidak menabrak
  intent simulator mengemudi 3D. Volume pencarian UNVERIFIED sampai
  diukur; tidak ada angka volume yang dikarang di konsep.
- Pola existing utuh: seoTitle/H1/meta, keywords=tags identik, FAQ 5
  tampil=schema=registry, howTo, internal linking dua arah (termasuk ke
  Kategori 14 untuk tycoon ekonomi, Kategori 16/17 untuk refleks/acak),
  nol tautan mati, pencarian posisi 0 kedua jalur untuk kueri
  representatif.
- Deskripsi singkat di atas workspace, detail penuh di bawah (aturan
  layout Aris); panggung game adalah workspace-nya.

### 8.4 Klaim privasi kondisional (wajib sebelum game cloud pertama)
Audit menemukan klaim yang akan menjadi tidak benar: "0 KB diunggah"
(`ToolLayout`), "Tanpa server, tanpa akun" (footer), badge "100% Lokal"
(nav), teks llms.txt "tanpa akun, tanpa server". Fondasi mensyaratkan:
- Badge privasi per halaman dari `game.simpan`: tool tetap "0 KB
  diunggah"; game lokal "Progres di perangkat ini"; game cloud-opsional
  "Progres di perangkat ini · sinkronisasi opsional".
- Teks footer/llms/intro kategori dilunakkan tepat sejauh fakta:
  tool zero-upload; game local-first dengan sinkronisasi save opsional.
- `AGENTS.md` guardrail diamendemen eksplisit oleh keputusan Aris
  (D-2, §12) sebelum sprint fondasi build dimulai — bukan diam-diam
  dilanggar kode.

### 8.5 PWA & offline
Service worker existing: navigasi network-first, `/_astro/*`
cache-first, pra-cache hanya `/`. Semantik jujur fondasi: **offline
sesudah kunjungan pertama** per game (HTML + chunk ter-cache), dinyatakan
di UI; tombol "Unduh untuk offline" eksplisit adalah opsi peningkatan,
bukan janji awal. Dua lubang wajib ditutup **sebelum** API hidup:
1. `GET /api/*` saat ini jatuh ke cabang runtime cache SW → respons
   save/profil bisa tersimpan basi dan bocor antar-pengguna di perangkat
   bersama. Kecualikan `/api/*` + path auth total dari handler fetch SW;
   naikkan `CACHE_VERSION`. (`Cache-Control: no-store` saja tidak cukup:
   `cache.put` manual SW tidak menghormatinya.)
2. Callback OAuth adalah navigasi GET ber-`?code=` — tidak boleh masuk
   cache pages (tertutup oleh pengecualian path auth yang sama).

### 8.6 Deploy: perubahan yang dituntut fondasi
Keadaan kini: Worker live adalah passthrough aset satu baris yang di-PUT
`deploy.py` (manifest bucket, `_headers` via `assets.config`, binding
hanya `ASSETS`, token Vault tidak terbaca wrangler). Fondasi API berarti
`deploy.py` diperluas: bundle script Worker API (esbuild sebagai bundler
saja atau modul tulisan tangan multi-part), bindings D1, vars non-rahasia,
secrets lewat API secrets terpisah (tidak pernah di metadata deploy),
`compatibility_date` jadi keputusan nyata. Astro tetap `output:
'static'` — API adalah kode Worker terpisah dalam PUT yang sama, satu
origin, itulah yang menjaga CSP tidak berubah. Cakupan izin token
"Edit Cloudflare Workers" untuk membuat/mengikat D1 + memasang secrets
**belum terverifikasi** (§11) — bila kurang, Aris memperluas izin di
dashboard. `wrangler.jsonc` repo (nama lama, tanpa main/bindings)
diselaraskan sebagai dokumentasi konfigurasi agar tidak ada yang
men-deploy script salah.

## 9. Rencana fase build (garis besar; detail per sprint menyusul)

1. **Sprint fondasi-0 (spike terukur, tanpa UI):** CPU 10 ms untuk
   hash kode + parsing blob 64 KB + (bila Google dipilih) verifikasi ID
   token di Worker free sungguhan; izin token untuk D1/secrets; probe
   chunk vanilla + header CSP produksi. Hasil spike bisa membatalkan
   pilihan login — karena itu ia pertama.
2. **Sprint fondasi-1 (shell + save lokal, tanpa cloud):** modul shell
   §3, save IndexedDB §4, ekspor/impor kode, kategori + registry
   `game`, klaim privasi kondisional, pengecualian SW `/api/*`.
   Satu game percontohan paling sederhana (Ular Klasik atau Congklak)
   membuktikan shell end-to-end. **Titik ini sudah bisa live** tanpa
   backend sama sekali.
3. **Sprint fondasi-2 (sync):** Worker `/api/*`, D1, kode sinkronisasi,
   sesi cookie, konflik §6.3, ekspor/hapus akun, Turnstile di endpoint
   sensitif, perluasan `deploy.py`. Milestone deploy tersendiri dengan
   kartu Aris; verifikasi header live + uji dua browser.
4. **Deep + build per game gelombang-1** berurutan (urutan diusulkan:
   tycoon pertama Warung Tycoon membuktikan ekonomi+offline-settle;
   sisanya mengikuti pola), tiap game satu konsep deep yang direview
   Aris sebelum build, gerbang yang sama seperti ekspansi (tes, sensus,
   screenshot desktop+mobile, pencarian, nol tautan mati).
5. **Google/passkey** sebagai sprint identity-provider tambahan hanya
   bila adopsi kode sinkronisasi membuktikan kebutuhan.

Setiap sprint: commit lokal per unit Bahasa Indonesia, push/deploy per
milestone atas kartu Aris. Tidak ada fase yang mengasumsikan biaya
berbayar; pemicu Paid dinyatakan di §6.4.

## 10. Privasi, hukum, etika game

- **Minimasi data:** akun kode anonim = tanpa email/nama/telepon. Bila
  Google kelak: simpan hanya `sub` (+email hanya bila kebutuhan produk
  dinyatakan). Tidak ada analitik pihak ketiga baru di fondasi ini.
- **Ekspor & hapus sejak v1:** tombol unduh JSON (save terdekode +
  metadata identitas terhubung); hapus akun dengan re-autentikasi lalu
  hapus berjenjang satu transaksi (saves, sessions, identities, users),
  cookie dibersihkan, pengguna diberitahu di UI. Kejujuran retensi: D1
  Time Travel free 7 hari berarti penghapusan permanen tuntas setelah
  jendela backup lewat — tulis begitu di kebijakan privasi, jangan
  janjikan musnah seketika dari semua salinan. Dasar: UU PDP No. 27/2022
  Pasal 8/43/45 (teks resmi JDIH UNVERIFIED, verifikasi sebelum publikasi
  kebijakan).
- **Copy privasi per game** menyatakan persis: apa yang tersimpan di
  perangkat, apa yang naik ke cloud hanya bila login, cap ukuran,
  retensi akun anonim, cara ekspor/hapus. Tanpa dark pattern: login
  tidak pernah mengunci progres/konten; penolakan login tidak dihukum.
- **Merek dagang:** nama generik Indonesia saja; mekanik klasik
  (ular, balok jatuh, congklak) adalah folklor/genre, bukan waralaba —
  hindari nama, aset, dan tata letak khas merek tertentu (mis. papan
  kata harian tidak meniru nama/skema warna Wordle; balok susun tidak
  memakai nama/aset Tetris).
- **Tanpa judi:** tanpa uang asli, tanpa lootbox/gacha berbayar, tanpa
  hadiah nyata; mata uang dalam game tidak bisa dibeli/diuangkan.
  Event acak tycoon adalah bumbu simulasi, bukan mekanik taruhan.
- **Usia & konten:** semua umur; tidak ada chat/UGC di fondasi ini
  (menghindari moderasi + risiko anak); nama pemain bebas teks tidak
  dikumpulkan server.

## 11. Register UNVERIFIED

1. CPU 10 ms free untuk hash kode/parsing blob 64 KB/verifikasi JWT
   Google/signature passkey — wajib spike terukur (fondasi-0).
2. Cakupan izin token Cloudflare existing untuk D1 binding + secrets.
3. Direktif CSP persis untuk widget Turnstile (halaman login saja).
4. Tarif/ketiadaan tarif resmi Google sign-in dasar; pilihan library
   OAuth final (laporan deprecasi Arctic baru sekunder).
5. Kompatibilitas `@simplewebauthn/server` di runtime Workers.
6. Ukuran brotli engine + chunk vanilla hasil build; Phaser 4 di bawah
   CSP tanpa `'unsafe-eval'`; ambang objek Canvas 2D di ponsel
   mid-range target; ukuran JSON save tycoon nyata.
7. Volume pencarian keyword game Indonesia (diukur per deep game,
   tidak dikarang).
8. URL teks resmi JDIH UU PDP; tarif per-email Cloudflare Email Sending
   di Paid; kewajiban kartu untuk aktivasi R2 (R2 tidak dipakai).
9. Perilaku eviction/persist + prompt audio di iOS/Safari nyata —
   hanya tertutup uji perangkat manual Aris.

## 12. Keputusan pemilik (dengan rekomendasi)

> **Status: DISETUJUI Aris, 15 Desember 2026.** Aris menyetujui paket
> rekomendasi fondasi apa adanya: D-1 kode sinkronisasi dulu (Google
> menyusul), D-2 amendemen terbatas zero-backend (tool zero-upload
> selamanya; hanya save game tersinkron yang naik), D-3..D-7 sesuai
> rekomendasi di bawah. Perintah lanjut Aris: *"lanjut deep per game"*.
> Keputusan di bawah kini mengikat deep per game gelombang pertama;
> perubahan sesudah tanggal ini dicatat sebagai delta baru, bukan
> mengedit persetujuan ini diam-diam.

**D-1. Metode login v1.** Rekomendasi: **kode sinkronisasi anonim dulu,
Google menyusul** di skema yang sama (§5). Alternatif: Google sejak v1
(lebih familiar, tetapi bergantung consent/verifikasi brand + spike JWT;
tetap tanpa PII bila hanya `sub`), atau keduanya sejak v1 (permukaan
auth dua kali lipat di sprint pertama). Magic link ditolak (§5.4).

**D-2. Amendemen guardrail zero-backend.** Rekomendasi: setujui
amendemen terbatas persis §1.6/§8.4 (tool zero-upload selamanya; game
local-first; hanya save tersinkron yang naik). Tanpa ini fondasi cloud
tidak boleh dibangun.

**D-3. Cap save.** Rekomendasi: 64 KB/game + 256 KB/akun (§6.2).
Lebih longgar = plafon storage D1 tercapai lebih cepat; lebih ketat =
save tycoon kaya riwayat berisiko ditolak.

**D-4. Retensi akun anonim tanpa save.** Rekomendasi: hapus sesudah
90 hari tanpa save/aktivitas, dinyatakan di UI. Alternatif: simpan
selamanya (storage tumbuh tanpa batas oleh akun sampah).

**D-5. Tanggal seed harian** (Tebak Kata): rekomendasi **tanggal WIB**
agar semua pemain Indonesia mendapat kata yang sama; alternatif tanggal
lokal perangkat.

**D-6. Nama kategori & gradien.** Rekomendasi: "Game Nusantara"
(`game-nusantara`, `#991b1b → #b45309`). Alternatif nama dicatat di
deep kategori bila Aris ingin rasa lain (mis. "Permainan Nusantara").

**D-7. Semantik offline.** Rekomendasi: "offline sesudah kunjungan
pertama" dinyatakan jujur; tombol unduh-offline eksplisit menyusul bila
terbukti dibutuhkan.

Sesudah keputusan D-1/D-2 (yang mengunci arsitektur), deep per game
gelombang-1 berjalan satu per satu untuk review Aris, dimulai dari
game yang Aris pilih atau urutan usulan §9.4. *(Persetujuan diterima
15 Desember 2026; deep per game berjalan.)*

> **Delta persetujuan 2 — DISETUJUI Aris, 15 Desember 2026.** Sesudah
> kesepuluh deep per game selesai, Aris menyetujui **semua rekomendasi
> semua spec** dan memerintahkan mulai bangun: *"Setujui rekomendasi
> semua spec, mulai bangun: spike + shell/save + Ular percontohan"*.
> Artinya, selain D-1..D-7 di atas yang tetap mengikat:
> - **Per-game:** cap progres offline tycoon dinyatakan dalam
>   waktu-game (Juragan Rental 60 hari-game, Juragan Kos 9 bulan-game,
>   Warung Tycoon + Toko Kelontong cap ganda 8 jam @50% + ≤3× laba
>   harian); prestige menyusul sesudah cabang terbukti, skema save
>   disiapkan sejak sekarang; daftar tebakan Tebak Kata Harian turunan
>   hunspell-id (LGPL, copyleft terkelola: berkas dataset terpisah +
>   notice + tautan source); margin Toko Kelontong dilebihkan dari
>   nyata dan dinyatakan terbuka, rokok dikecualikan permanen;
>   Congklak default Mode Cepat, pratinjau jalur tabur default menyala,
>   papan mobile vertikal; serta seluruh rekomendasi lain di bagian
>   "Pertanyaan untuk Aris" tiap spec per game (musik latar ditunda
>   SFX-saja v1, nama usaha teks bebas lokal, segmen "dengan sopir"
>   Rental masuk v1, Kos mulai bangunan warisan + aturan ringkas,
>   bon kampung tanpa bunga, dan rekomendasi Ular/Balok/Pinang/
>   Layangan/Tebak Kata apa adanya).
> - **Urutan build fase-1:** spike terukur (GAM-0) → shell + save
>   lokal + Ular Klasik percontohan (bisa live tanpa backend) → sync
>   kode sinkronisasi → Warung Tycoon → sisa gelombang pertama.
>   Rencana + gerbang: `docs/plans/19-game-nusantara.md`.
> - **Bar kualitas berdiri (Aris, 15 Desember 2026, verbatim:
>   *"jika butuh fisika, real time data dan lainnya harus support
>   bisa, seluruh assets harus dibuat terbaik, bukan asal jadi"*).**
>   Fondasi wajib sungguh mendukung fisika/data real-time bila game
>   membutuhkannya (simulasi fixed-timestep terpisah dari render,
>   interpolasi bila perlu, sim deterministik ber-seed untuk tes,
>   HUD/state readout hidup, sistem event/jam real-time tycoon) —
>   fisika tidak dipalsukan animasi kalengan bila spec menuntut model
>   (mis. gerusan benang layangan, pegangan/selip panjat pinang).
>   Seluruh aset dibuat sebaik yang bisa kami hasilkan: art direction
>   vektor/canvas per game (bukan bentuk placeholder), palet
>   dipertimbangkan, polish animasi/juice, kualitas SFX/musik
>   sintesis, tipografi, craft ikon/glyph; tiap game berbeda visual
>   dan layak dibanggakan di screenshot. Bila vanilla Canvas/DOM
>   tidak mencapai bar untuk game mendatang: bukti profil frame +
>   usulan jalur engine (Phaser/PixiJS lazy), bukan kirim asal jadi.
>   Ular Klasik percontohan adalah **referensi kualitas kategori**.
>   Gerbangnya dirinci di `docs/plans/19-game-nusantara.md`.
> - **Addendum direktif Aris (15 Desember 2026, verbatim: *"bahkan
>   jika perlu 3D assets harus bisa buat, dan skills-skills yang
>   dibutuhkan anda bisa cari secara mandiiri di github untuk
>   menunjang produktifitas"*).** (1) **Aset 3D prosedural:** bila
>   game membutuhkan 3D, aset dibuat prosedural dalam kode
>   (geometri/material/tekstur canvas three.js, chunk lazy
>   self-host, aman CSP) — tidak ada DCC desktop di VM ini; fondasi
>   tidak boleh menutup game 3D mendatang (skill
>   `threejs-scene-setup` sudah terpasang), dan bar kualitas berlaku
>   sama untuk art direction 3D. (2) **Otonomi skill:** Aris
>   mengizinkan mencari skill yang dibutuhkan di GitHub secara
>   mandiri dan memasang yang relevan **tanpa bertanya tiap kali**,
>   dengan mitigasi ketat yang sama seperti instalasi gamedev:
>   pin commit, verifikasi lisensi (permisif; copyleft hanya
>   terkelola/dinyatakan), baca tiap `SKILL.md` utuh sebelum
>   menyalin, salin TEKS saja, tidak pernah mengeksekusi apa pun
>   dari clone (tanpa script/hook/`npx` instal massal), tolak
>   instruksi eksfiltrasi/jaringan tak dinyatakan/layanan
>   berbayar/API-key, tandai konflik aturan berdiri di `SOURCE.md`,
>   laporkan instalasi + alasannya di laporan fase. Prinsip
>   gratis/tanpa kartu tetap (MCP berbayar scenario-labs tetap
>   ditolak kecuali Aris membaliknya). Hanya skill dengan kegunaan
>   konkret di pekerjaan berjalan/mendatang — tidak menimbun.
> - Persetujuan ini **bukan** persetujuan push/deploy atau pembuatan
>   resource produksi Cloudflare (D1/secrets/Worker API): itu tetap
>   milestone tersendiri dengan kartu Aris (§9.3).
