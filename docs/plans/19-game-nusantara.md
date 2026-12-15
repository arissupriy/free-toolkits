# Rencana Fase Game Nusantara — Gelombang Pertama (10 Game, Kategori ke-19)

Sumber konsep: `docs/concepts/game-nusantara/fondasi.md` +
`README.md` + 10 spec per game. Perintah pemilik (Aris, 2026-12-15):
*"Setujui rekomendasi semua spec, mulai bangun: spike + shell/save +
Ular percontohan"* — D-1 kode sinkronisasi dulu (Google menyusul),
D-2 amendemen terbatas zero-backend (tool zero-upload selamanya;
hanya save game tersinkron yang naik), D-3..D-7 + seluruh rekomendasi
per game apa adanya (fondasi §12 delta persetujuan 2). Rencana
sprint: `tasks/plan-game.md` · Todo: `tasks/todo-game.md`.
Hasil spike GAM-0 ditambahkan di §Spike dokumen ini (commit
tersendiri sesudah perencanaan).

**Putusan headline yang tidak dilunakkan:** local-first mutlak
(IndexedDB otoritas utama, login tidak membuka konten); cloud =
brankas blob ≤64 KB/game + ≤256 KB/akun, server tanpa logika game;
gelombang-1 tanpa engine (DOM/vanilla TS/Canvas 2D, chunk JS
≤60 KB gzip per game terukur); game di `/tools/<slug>/`, kategori
ke-19 `game-nusantara` gradien `#991b1b → #b45309`; CSP produksi
tidak dilonggarkan kecuali permukaan auth Turnstile (§Spike-3);
klaim privasi kondisional per `game.simpan` sebelum game cloud
pertama; `/api/*` dikecualikan dari service worker sebelum API
hidup. Push/deploy + pembuatan resource produksi Cloudflare
(D1/secrets/Worker API/Turnstile widget) tetap per milestone atas
kartu Aris — persetujuan build bukan persetujuan deploy.

## Bar kualitas berdiri (Aris, 2026-12-15 — mengikat tiap sprint)

Verbatim: *"jika butuh fisika, real time data dan lainnya harus
support bisa, seluruh assets harus dibuat terbaik, bukan asal
jadi"* + addendum *"bahkan jika perlu 3D assets harus bisa buat,
dan skills-skills yang dibutuhkan anda bisa cari secara mandiiri
di github untuk menunjang produktifitas"*.

1. **Fisika/data real-time sungguhan.** Shell mendukung simulasi
   fixed-timestep terpisah dari render, interpolasi bila perlu,
   sim deterministik ber-seed untuk tes, HUD/state readout hidup
   (event-driven), sistem event/jam real-time untuk tycoon. Fisika
   tidak dipalsukan animasi kalengan bila spec menuntut model
   (gerusan benang Adu Layangan, pegangan/selip Panjat Pinang).
   Bila vanilla Canvas/DOM tidak mencapai bar untuk game
   mendatang: bukti profil frame (p95/p99 di perangkat target)
   + usulan jalur engine lazy (Phaser/PixiJS/three.js) ke Aris —
   bukan kirim asal jadi.
2. **Kualitas aset terbaik yang bisa kami hasilkan.** Art
   direction vektor/canvas per game (bukan bentuk placeholder),
   palet dipertimbangkan, polish animasi (easing, tier juice),
   kualitas SFX/musik sintesis, tipografi, craft ikon/glyph.
   Tiap game berbeda visual, bukan tampilan template generik,
   layak dibanggakan di screenshot. Gerbang screenshot
   desktop+mobile secara eksplisit mereview kualitas seni
   (hierarki, spasi, alignment, dead space, teks terpotong)
   sebelum commit — metrik fungsional saja tidak cukup.
3. **Ular Klasik percontohan = referensi kualitas kategori**
   (seni papan/ular/buah, kelancaran gerak, juice makan/mati,
   suara, HUD) usaha terbaik di dalam budget chunk; konflik
   budget-vs-kualitas dilaporkan dengan angka, tidak pernah
   diturunkan diam-diam.
4. **Aset 3D prosedural bila dibutuhkan:** geometri/material/
   tekstur canvas three.js dalam kode, chunk lazy self-host,
   aman CSP, tanpa DCC desktop; fondasi tidak menutup game 3D
   mendatang (skill `threejs-scene-setup` terpasang); bar
   kualitas sama untuk art direction 3D. Gelombang-1 tetap
   tanpa engine kecuali bukti profil frame berkata lain.
5. **Otonomi skill GitHub:** Aris mengizinkan mencari + memasang
   skill relevan tanpa bertanya tiap kali, mitigasi ketat sama
   seperti instalasi gamedev — pin commit, lisensi terverifikasi
   (permisif; copyleft hanya terkelola/dinyatakan), baca tiap
   `SKILL.md` utuh sebelum menyalin, salin teks saja, nol
   eksekusi dari clone (tanpa script/hook/`npx` massal), tolak
   eksfiltrasi/jaringan tak dinyatakan/layanan berbayar/API-key,
   konflik aturan berdiri ditandai di `SOURCE.md`, instalasi +
   alasan dilaporkan di laporan fase. Gratis/tanpa kartu tetap
   (MCP berbayar scenario-labs tetap ditolak). Hanya kegunaan
   konkret pekerjaan berjalan/mendatang — tidak menimbun.
   GAM-0: tidak ada skill baru dipasang (tidak ada celah konkret
   yang menghalangi spike/perencanaan).

## Basis & target aritmetika (dihitung programatik 2026-12-15)

Basis terverifikasi GAM-0 (HEAD konsep `eef3605`, tree bersih):
registry `src/content/tools/*.json` = **265 berkas**, kategori
registry = **18**, `public/sitemap.xml` = **284 `<loc>`**, halaman
HTML `dist/` = **285**. Komposisi: sitemap = entri + kategori +
beranda (265 + 18 + 1 = 284); build = sitemap + 404 (285).
Census responsive = halaman build × 3 lebar (360/390/768).

| Titik | Entri | Kategori | Sitemap | Build | Census ×3 |
|---|---:|---:|---:|---:|---:|
| Basis live | 265 | 18 | 284 | 285 | 855 |
| Akhir percontohan (kategori + Ular) | 266 | 19 | 286 | 287 | 861 |
| Akhir gelombang-1 (10 game) | 275 | 19 | 295 | 296 | 888 |

Halaman akun/sinkronisasi statis (bila dibangun di sprint sync)
menambah sitemap/build di luar angka itu dan dihitung ulang
programatik pada sprint-nya. Konstanta total di tes dinaikkan per
sprint yang menambah entri; angka di dokumen ini tidak pernah
diketik tangan tanpa hitung ulang komposisi.

## Urutan fase & sprint (gerbang di tasks/plan-game.md)

1. **GAM-0 — Spike + perencanaan** (dokumen ini): CPU 10 ms,
   izin token D1/secrets, CSP Turnstile, desain perluasan
   `deploy.py`, putusan spike. Tanpa resource produksi.
2. **GAM-1 — Shell + save lokal** (tanpa cloud): modul shell
   fondasi §3, save IndexedDB A/B + ekspor/impor kode §4,
   kategori ke-19 + registry `game` §8.2, klaim privasi
   kondisional §8.4, pengecualian SW `/api/*` §8.5, amendemen
   guardrail `AGENTS.md` repo sesuai D-2. Belum ada game:
   aritmetika tetap 265/18 sampai GAM-2 (kategori tanpa entri
   tidak diterbitkan — hub kategori lahir bersama Ular agar
   tidak ada halaman kosong terindeks; bila implementasi
   membuktikan sebaliknya, delta dicatat dengan hitung ulang).
3. **GAM-2 — Ular Klasik percontohan** (spec `ular-klasik.md`,
   rekomendasi apa adanya: tanpa wrap, satu ukuran papan, SFX
   saja, tanpa tantangan harian v1): membuktikan shell+save+
   pause+kartu skor end-to-end sebagai referensi kualitas.
   Akhir: **266/19/286/287**. Titik ini sudah bisa live tanpa
   backend sama sekali — milestone deploy pertama fase ini,
   atas kartu Aris.
4. **GAM-3 — Sync kode sinkronisasi** (fondasi §5.2/§6):
   prasyarat keras hasil spike (izin D1 token / resource dibuat
   Aris + persetujuan milestone). Worker `/api/*`
   `run_worker_first`, D1 users/identities/sessions/saves,
   cookie sesi `__Host-`, konflik 409 dipilih pemain, ekspor/
   hapus akun, Turnstile hanya endpoint create/pair/redeem,
   perluasan `deploy.py` (§Spike-4), verifikasi header live +
   uji dua browser. Google/passkey **bukan** sprint ini.
5. **GAM-4 — Warung Tycoon** (tycoon pertama, ±4 sub-sprint
   spec §8.3: rules+simulasi → panggung+loop → meta →
   polish/balancing): membuktikan ekonomi + offline-settle
   cap ganda + skema prestige disiapkan.
6. **Sisa gelombang-1** berurutan pola yang terbukti, tiap game
   sprint-nya sendiri (estimasi spec, relatif sprint tool):
   Toko Kelontong (±3 sesudah Warung) → Juragan Rental (±2) →
   Juragan Kos (±2) → Congklak (±2,5) → Tebak Kata Harian
   (jalur kritis kurasi + hunspell-id LGPL terkelola) →
   Balok Susun (±1,5) → Panjat Pinang (±2,5–3) → Adu Layangan
   (±3–3,5, prototipe rasa tarik-ulur gerbang pertama).
   Urutan sesudah Warung dapat diarahkan ulang Aris; akhir
   gelombang-1 **275/19/295/296** (+ halaman akun bila ada).
7. **Identity provider tambahan** (Google lalu passkey) hanya
   bila adopsi kode sinkronisasi membuktikan kebutuhan; spike
   CPU JWT/signature wajib sebelum dijanjikan (fondasi §5.3).

## Gerbang mengikat tiap sprint build

- Skills dirutekan dulu (repo `AGENTS.md`); spec per game adalah
  Single Source of Truth semantik; delta implementasi dicatat
  di dokumen ini, bukan mengedit spec diam-diam.
- Rules modul polos teruji Node (round-trip save, rantai
  migrasi + fixture per versi, korupsi slot, settle jam palsu,
  determinisme seed); tes hijau sebelum commit.
- Bar kualitas di atas: fisika/model sungguhan, aset terbaik,
  screenshot desktop+mobile direview mata (termasuk kualitas
  seni) sebelum commit; sentuh ≥44px/primer ≥52px terukur
  rendered; reduced-motion + muted tetap terbaca; overflow
  390px nol; census dihitung ulang; pencarian posisi 0 dua
  jalur kueri representatif; nol tautan mati; FAQ 5
  tampil=schema; keywords=tags identik.
- Budget: chunk JS game ≤60 KB gzip terukur dari dist, lazy
  hanya halaman game; beranda/katalog nol chunk game/wasm
  baru; berkas kirim <25 MiB; 0 request eksternal kecuali
  permukaan auth Turnstile yang dinyatakan.
- Save: cap 64 KB/game ditegakkan klien+server; ekspor/impor
  kode selalu tersedia; copy privasi jujur per `game.simpan`.
- Commit lokal Bahasa Indonesia per unit terverifikasi;
  push/deploy per milestone atas kartu Aris; sesudah deploy
  verifikasi header live, bukan hanya status/konten.

## Register UNVERIFIED dibawa (fondasi §11, diperbarui spike)

CPU 10 ms di Worker free sungguhan; izin token untuk membuat/
mengikat D1 + memasang secrets (sebagian terjawab §Spike-2);
perilaku Turnstile nyata di bawah CSP permukaan auth; tarif
Google sign-in + library OAuth; `@simplewebauthn/server` di
Workers; ukuran chunk vanilla hasil build + ambang Canvas 2D
ponsel mid-range + ukuran save tycoon nyata; volume keyword
game; teks resmi JDIH UU PDP; eviction/persist + audio iOS
nyata (uji manual Aris). Angka UNVERIFIED tidak ditulis
sebagai fakta di UI/dokumen turunan.

## Spike GAM-0 — hasil terukur (2026-12-15, tanpa resource produksi)

### Spike-1. CPU 10 ms Workers Free untuk operasi sync-code/sesi/blob

Docs resmi (diakses 15 Des 2026): CPU time = waktu CPU mengeksekusi
kode Worker; menunggu `fetch()`/KV/query database **tidak**
dihitung; Free = 10 ms/invocation HTTP, rata-rata Worker ±2,2 ms,
beban auth/SSR/parsing payload besar lazim 10–20 ms, lewat batas =
Error 1102 — https://developers.cloudflare.com/workers/platform/limits/
(halaman yang sama dikutip fondasi §6.1) dan
https://developers.cloudflare.com/workers/platform/pricing/.

Benchmark lokal Node v24.22.1 di VM ini (AMD EPYC, 4 vCPU;
warmup JIT, dua run konsisten; blob JSON 65.019 B riwayat tycoon
repetitif → gzip 3.439 B):

| Operasi | n | avg | p95 | p99 |
|---|---:|---:|---:|---:|
| SHA-256 kode 128-bit | 20.000 | 0,003 ms | 0,003–0,004 | 0,006–0,007 |
| HMAC-SHA256 pepper+kode | 20.000 | 0,005 ms | 0,006 | 0,013 |
| HMAC sign token sesi | 20.000 | 0,004 ms | 0,004 | 0,006–0,010 |
| HMAC verify + timingSafeEqual | 20.000 | 0,008 ms | 0,007 | 0,016–0,017 |
| `crypto.subtle.digest` SHA-256 (API Workers) | 5.000 | 0,035 ms | 0,047 | — |
| `crypto.subtle.sign` HMAC (API Workers) | 5.000 | 0,030 ms | 0,046 | — |
| JSON.parse 64 KB | 2.000 | 0,234–0,236 ms | 0,285–0,287 | 0,38–0,41 |
| JSON.stringify 64 KB | 2.000 | 0,138 ms | 0,157–0,171 | 0,26–0,28 |
| gzip 64 KB (zlib sync) | 2.000 | 0,362–0,381 ms | 0,43–0,46 | 0,53–0,56 |
| gzip 64 KB acak tak-terkompresi (worst) | 500 | 2,00 ms | 2,24 | — |
| gunzip hasil gzip | 2.000 | 0,427–0,430 ms | 0,49–0,62 | 0,81–0,85 |
| base64url encode 64 KB | 20.000 | 0,005–0,006 ms | 0,005–0,006 | 0,081 |
| Rantai PUT: parse+validasi ringan+gzip+hash | 2.000 | 0,59–0,63 ms | 0,66–0,98 | 1,06–1,54 |
| CompressionStream gzip 65 KB (jalur Workers) | 3 trial | 1,16–1,52 ms hangat; 9,54 ms trial pertama dingin | | |

Putusan turunan (desain, bukan klaim Worker nyata):
- Hash/HMAC kode+sesi **jauh** di bawah 10 ms (orde 0,01–0,05 ms
  per operasi bahkan lewat WebCrypto async) — pilihan fondasi
  SHA-256/HMAC+pepper tanpa KDF lambat terbukti benar arahnya;
  KDF lambat (Argon2/bcrypt) tetap dilarang di jalur ini.
- Parsing/serialisasi blob cap 64 KB orde 0,1–0,4 ms; rantai
  PUT terberat yang diukur p99 ≤1,54 ms lokal. Bahkan bila CPU
  isolate Cloudflare beberapa kali lebih lambat dari VM ini,
  ada headroom orde besaran — **tetapi itu inferensi, bukan
  pengukuran Worker**.
- Server **tidak** meng-gzip: klien mengirim blob terkompresi
  ≤64 KB, server menyimpan opak + memvalidasi metadata envelope
  (gameId/version/ukuran dari header/field terpisah, bukan
  dekompresi). Alasan: gzip worst-case 2,0 ms + overhead
  CompressionStream dingin 9,54 ms lokal adalah satu-satunya
  operasi yang bisa mendekati plafon; menghindarinya gratis.
  Dekompresi server hanya bila kelak ada kebutuhan nyata.
- **UNVERIFIED sampai uji Worker free sungguhan** (butuh
  persetujuan Aris + resource produksi, bukan fase ini): CPU
  isolate nyata per endpoint termasuk routing/cookie/D1
  binding overhead, cold-start isolate, perilaku Error 1102
  di ekor distribusi, dan CPU verifikasi Turnstile siteverify
  (fetch menunggu tidak dihitung, parsing respons dihitung).
  Gerbang GAM-3 mengukur ini sebelum sync dinyatakan live.

### Spike-2. Cakupan izin token Cloudflare existing (read-only)

Via `cf.py` konektor `custom.cloudflare-api` (token Vault,
tidak terbaca), 15 Des 2026, **GET saja, nol mutasi**:

| Cek | Hasil |
|---|---|
| `GET /user/tokens/verify` | `success: true`, status `active` |
| `GET /accounts/<akun>/workers/scripts` | sukses; `free-toolkits` `has_assets: true`, compatibility 2026-12-01 |
| `GET .../workers/scripts/free-toolkits/settings` | sukses; bindings hanya `ASSETS` (assets) |
| `GET .../workers/scripts/free-toolkits/secrets` | sukses; `result: []` (belum ada secret; nama saja yang terbaca endpoint ini) |
| `GET /accounts/<akun>/challenges/widgets` | sukses; 0 widget Turnstile |
| `GET /accounts/<akun>/d1/database` | **gagal**: `success: false`, error 10000 "Authentication error" |

Putusan: token template "Edit Cloudflare Workers" existing
**tidak memiliki izin D1** (bahkan list read-only ditolak),
sementara Workers scripts/settings/secrets-list dan Turnstile
widgets-list terbaca. Konsekuensi jujur: GAM-3 tidak bisa
membuat/mengikat D1 dengan token ini. Jalan setia terdekat
(keputusan Aris di milestone GAM-3, bukan sekarang): Aris
memperluas izin token di dashboard (tambah izin D1 Edit pada
akun) lalu token diperbarui di Vault, **atau** Aris membuat
database D1 di dashboard dan memberi izin binding saja bila
template memisahkannya. Apakah izin *menulis* secret dan
*membuat* widget Turnstile juga tercakup **UNVERIFIED** —
read-only tidak membuktikannya, dan spike ini dilarang mutasi;
dibuktikan di GAM-3 dengan persetujuan milestone. Fondasi
tidak gugur: ini gerbang izin pemilik, persis yang fondasi
§8.6/§11.2 ramalkan.

### Spike-3. Direktif CSP Turnstile (docs resmi)

Sumber resmi diakses 15 Des 2026:
https://developers.cloudflare.com/turnstile/reference/content-security-policy/
(dateModified halaman 2026-05-05). Isi mengikat: widget butuh
**script-src `https://challenges.cloudflare.com`** +
**frame-src `https://challenges.cloudflare.com`**; rekomendasi
Cloudflare adalah nonce + `strict-dynamic` (nonce di tag
`api.js` dipropagasi Turnstile); mode pre-clearance menambah
syarat **connect-src `'self'`** (fetch ke `/cdn-cgi/` origin
sendiri) — kita tidak memakai pre-clearance, dan connect-src
kita sudah `'self' blob: data:`.

Dampak ke CSP kita (terverifikasi `public/_headers` GAM-0:
`script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'`,
`frame-src 'self' blob:`, `connect-src 'self' blob: data:`):
asumsi fondasi **terbukti** — pelonggaran cukup dua nilai host
pada dua direktif, dan hanya perlu di permukaan auth
(halaman/panel login tempat widget dirender), bukan seluruh
situs. Implementasi GAM-3: blok `_headers` khusus path auth
(mengikuti preseden delta sadar satu halaman existing) dengan
script-src/frame-src + `https://challenges.cloudflare.com`,
direktif lain identik; halaman game/tool lain CSP utuh,
dibuktikan header live. Nonce tidak dipilih: halaman statis
tanpa server-render per request tidak bisa membangkitkan nonce
segar yang berarti, dan allowlist host persis adalah jalur
alternatif resmi. **UNVERIFIED:** perilaku widget nyata
(managed/invisible) di bawah CSP itu + apakah ada kebutuhan
connect-src ke challenges pada mode yang dipilih — dibuktikan
uji browser GAM-3; bila muncul, delta CSP dicatat, bukan
dilonggarkan diam-diam ke seluruh situs.

### Spike-4. Desain perluasan deploy.py (rencana saja)

Keadaan terverifikasi membaca
`~/workspace/custom-connectors/custom.cloudflare-api/bin/deploy.py`
(176 baris): manifest hash aset dist → assets-upload-session →
upload per bucket multipart base64 → PUT script multipart
(metadata + `main.js` passthrough satu baris `env.ASSETS.fetch`),
bindings hanya `ASSETS`, `compatibility_date 2026-12-01`,
`_headers`/`_redirects` dikecualikan manifest dan dikirim
`assets.config` (gotcha CSP 2026-12-06). Token surrogate
Vault; upload bucket memakai JWT session.

Perluasan GAM-3 yang dirancang (tanpa mengubah jalur statis):
1. **Bundle API sebagai `main.js` nyata:** sumber Worker API
   di repo (mis. `worker/api.ts` + modul auth/save) dibundle
   esbuild (bundler saja, devDependency terpin) menjadi satu
   modul; deploy.py menerima `--worker-bundle <file>` opsional:
   tanpa flag, perilaku persis sekarang (passthrough); dengan
   flag, isi bundle menggantikan string passthrough. Handler
   bundle: route `/api/*` sendiri, selain itu
   `env.ASSETS.fetch(req)`.
2. **`run_worker_first`:** metadata assets config menambah
   `run_worker_first: ["/api/*"]` hanya pada deploy ber-bundle,
   agar request aset tetap gratis dan tidak menggerus kuota.
   Nilai persis field di direct-upload API **UNVERIFIED** sampai
   GAM-3 memverifikasi docs/uji deploy milestone — bila API
   menolak, berhenti-melapor, bukan `run_worker_first: true`.
3. **Binding D1:** metadata `bindings` menambah
   `{name: "DB", type: "d1", id: <database-id>}` di samping
   `ASSETS`; database-id adalah konfigurasi non-rahasia yang
   dicatat di dokumen milestone (bukan di repo publik tanpa
   keputusan Aris). Prasyarat Spike-2 (izin D1) harus beres
   dulu — PUT dengan binding tanpa izin akan gagal dan deploy
   statis existing tidak boleh ikut tersandera: urutan GAM-3
   membuktikan binding di script uji/milestone terpisah dulu
   atas persetujuan Aris.
4. **Secrets terpisah dari metadata deploy:** pepper HMAC +
   secret Turnstile dipasang lewat endpoint secrets Worker
   (PUT per secret) sesudah script ter-deploy, tidak pernah
   di metadata/bundle/repo; nilai dibangkitkan dan dimasukkan
   lewat jalur Vault/dashboard Aris — Muse tidak membaca/
   mencetaknya. Rotasi pepper = semua hash kode/sesi lama
   tidak valid (dinyatakan di runbook GAM-3 sebelum dipasang).
5. **Vars non-rahasia** (sitekey Turnstile publik, cap blob)
   boleh di metadata `bindings` type `plain_text`.
6. **Rollback:** deploy tanpa flag mengembalikan passthrough
   statis persis keadaan sekarang (aset + `_headers` utuh);
   D1/secrets yang tertinggal tidak memengaruhi situs statis.
   Verifikasi header live wajib sesudah tiap varian deploy.
Risiko utama: field metadata direct-upload yang belum
terverifikasi (`run_worker_first`, binding d1), izin token
(Spike-2), dan bundle API yang membengkak CPU startup
(gerbang: ukuran bundle + startup diukur GAM-3; modul API
ditulis ramping tanpa framework).

### Spike-5. Putusan spike

**Tidak ada asumsi fondasi yang gugur.** CPU hash/sesi/blob
jauh di bawah plafon pada benchmark lokal dengan desain
server-opak (Spike-1); CSP Turnstile cukup dilonggarkan dua
nilai di permukaan auth saja, persis asumsi fondasi (Spike-3);
`deploy.py` dapat diperluas aditif tanpa merusak deploy
statis (Spike-4). Satu gerbang keras ditemukan dan dinyatakan
prominen: **token existing tidak berizin D1** (Spike-2) —
GAM-1/GAM-2 (shell/save/Ular, tanpa backend) tidak terpengaruh
sama sekali; GAM-3 mensyaratkan Aris memperluas izin token
atau membuat D1 di dashboard pada milestone-nya. Alternatif
setia terdekat bila Aris menolak perluasan izin: sync ditunda,
game tetap local-first penuh dengan ekspor/impor kode cadangan
sebagai jalur pindah perangkat manual — bukan mengganti D1
dengan KV (gugur di fondasi §6.1: 1.000 write/hari).
UNVERIFIED tersisa: CPU Worker nyata, izin tulis
secrets/Turnstile, field metadata `run_worker_first`/binding
d1, perilaku widget Turnstile nyata — semuanya gerbang GAM-3
berpersetujuan milestone, bukan penghalang fase-1.

## Delta GAM-3 — implementasi lokal selesai, milestone live menunggu kartu Aris (2026-12-15)

Prasyarat Spike-2 tertutup sebagian: Aris mengganti token Vault
dengan token full-control; D1 list terbaca (database existing
`video-prompter-history` tidak disentuh). Database produksi,
widget Turnstile, secrets, dan deploy **belum** dibuat/dijalankan
— runbook persisnya di `worker/README.md`.

Keputusan implementasi (delta dari desain spike, tercatat):
- Worker JS polos dua modul tanpa bundler: `worker/api.js` entry
  (default export saja — workerd menolak named export
  non-handler, terbukti `wrangler dev` lokal) + `worker/api-core.js`
  logika; deploy.py mengunggah multi-modul. Metadata terkonfirmasi
  docs resmi 2026-12-15: `assets.config.run_worker_first` array,
  binding `{type:"d1",database_id}`, secrets PUT
  `{name,text,type:"secret_text"}`. `keep_bindings`
  secret_text/secret_key agar versi baru/rollback tidak menghapus
  secret. Var `TURNSTILE_DEV_BYPASS`/pepper/secret sebagai
  plain_text ditolak mekanis deploy.py.
- Skema D1 fondasi + `pair_codes` + `rate_limits` (delta perlu
  §5.2/§6.2). Kode sinkronisasi 160-bit Crockford tergrup,
  hash HMAC+pepper domain-terpisah; pairing 50-bit sekali pakai
  TTL 10 menit klaim UPDATE atomik; sesi 256-bit cookie
  `__Host-session` 90 hari; CSRF Origin/Sec-Fetch-Site + header
  `X-GN-Client`; anti-enumerasi respons kode seragam; rate limit
  jendela tetap per IP/user; hapus berjenjang + re-autentikasi;
  pembersihan retensi 90 hari sebagai handler `scheduled`
  (cron opsional, format endpoint schedules UNVERIFIED).
- Klien: anggaran otomatis ≤6 request/sesi halaman, petunjuk
  login lokal (tanpa akun = nol request), antrean offline
  persisten, konflik 409 dua kartu pilihan; ganti akun dan
  progres pra-sync tidak tertimpa diam-diam; perangkat segar
  tanpa progres bermakna tidak memicu konflik. Panel shell
  "brankas progres" + halaman `/akun/`; Turnstile dimuat malas
  hanya saat form auth dibuka; CSP auth hanya `/akun/` +
  `/tools/ular-klasik/*`, Ular `simpan: cloud-opsional`.
- Aritmetika baru: **266 entri / 19 kategori / sitemap 287 /
  build 288 / census 864** (halaman akun +1 sitemap/build).
  Chunk Ular 22,2 KB gzip; beranda nol chunk game/akun.
- Benchmark lokal in-process (D1 mock SQLite, migrasi asli):
  PUT save 64 KB avg 0,71 ms p95 1,20 ms; redeem salah avg
  0,28 ms; sesi avg 0,17 ms. Headroom besar terhadap 10 ms,
  tetapi CPU isolate Worker free nyata + widget Turnstile nyata
  + header live tetap **UNVERIFIED** sampai milestone.
- Bukti lokal: tes API 13/13, deploy dry-run 5/5, klien dua
  perangkat 6/6, UI/CSP/aritmetika/pencarian 8/8, smoke CDP dua
  konteks browser 15/15 (pair/sync/konflik/offline/hapus),
  screenshot desktop+mobile direview (kartu konflik diperbaiki
  container-query), workerd+D1 lokal via wrangler dev.
