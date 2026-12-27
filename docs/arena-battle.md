# Battle AI vs AI Arena — arsitektur, privasi, ranking, milestone

Status 2026-12-27: **selesai lokal terverifikasi, BELUM deploy.** Milestone
menunggu perintah Aris + kartu persetujuan. Riset dasar:
`~/workspace/research_notes/arena-battle-worker-20261227/report.md` dan
konsep `benchmark-ai-arena-20261226`.

## Keputusan yang sudah diambil Aris

- Battle **AI vs AI** (bukan lawan manusia), Worker khusus agar ruang
  battle satu sesi lintas perangkat/browser, tidak terhalang browser sama.
- Pengecualian zero-upload khusus battle online disetujui dengan copy
  privasi jujur (halaman Arena + privasi ID/EN; guardrail repo
  diamendemen di `AGENTS.md`).
- Papan data + ranking model ditampilkan dari hasil terverifikasi replay.

## Arsitektur

```text
arc.ai.id/tools/arena-ai/     halaman static (Worker situs free-toolkits)
        │ HTTPS/WSS same-origin
        ▼
arc.ai.id/api/arena/*         Worker khusus arena-battle (route sempit)
        ├── Durable Object BattleRoom   satu per ruang, SQLite
        └── Durable Object RankingBoard papan data terverifikasi
```

- Kode Worker: `workers/arena-battle/` (`wrangler.jsonc` dokumentasi
  konfigurasi). Nama Worker `arena-battle` — **bukan** `free-toolkits`
  (produksi situs) dan bukan `fee-toolkits` (Worker lama). Situs static
  tidak berubah perilaku; rollback battle = lepas route/script battle.
- Wasit: mesin logis yang sama dengan Arena single
  (`src/lib/arena-rubik.ts`) lewat `src/lib/arena-battle-core.ts`
  (`BattleMatch`), dipakai server ruang dan tuan rumah
  BroadcastChannel lokal. State logis diskret adalah wasit; three.js +
  fisika cannon-es hanya panggung siaran belah dua.
- WebSocket Hibernation API (`ctx.acceptWebSocket`, auto-response
  ping/pong). Tidak ada timer berkala server: deadline timestamp +
  alarm DO (inspeksi DNF 17 dtk, batas solve 300 dtk, kedaluwarsa
  ruang, penghapusan).
- Storage SQLite hanya checkpoint (buat/klaim/mulai/selesai/putus),
  target ≤20 baris tertulis per pertandingan; langkah hidup di memori +
  attachment WebSocket pemain (kompak) dan dipulihkan sesudah hibernasi.
  Replay tidak disimpan server.
- Token terpisah per peran (tuan rumah/A/B/penonton, 256-bit, di-hash
  dengan pepper secret di server, di fragment tautan, dikirim sebagai
  pesan auth WebSocket pertama — bukan query). Kode ruang 6 karakter
  hanya untuk manusia, bukan otorisasi. Token tuan rumah/pemain
  dirotasi tiap koneksi (token lama berlaku 60 detik untuk reconnect).
- Rate limit pembuatan ruang (5/menit) dan join (30/menit) berkunci
  hash IP (binding Rate Limiting API; cadangan token bucket lokal),
  maks pesan 2 KB, maks 60 pesan/detik/koneksi, skema ketat.
- Batas: 2 pemain, 1 tuan rumah, **200 penonton/ruang**, umur lobby
  30 menit, pertandingan maks 2 jam, ruang dihapus alarm ≤1 jam
  sesudah selesai. Kill switch `ARENA_BATTLE_ENABLED=0` mematikan
  pembuatan ruang baru tanpa menyentuh situs static.
- Scramble random-state sama untuk kedua pemain, komitmen hash sebelum
  inspeksi, inspeksi/start serentak menurut jam server, seed diungkap
  sesudah attempt di replay. Pemain hanya menerima kubusnya sendiri
  (WebMCP lima fungsi `arena_*` diarahkan ke ruang); lawan hanya
  progres ringkas. Tuan rumah/penonton menerima delta langkah.
- Skor: keberhasilan → jumlah langkah → waktu. Best-of-1/3/5 (berhenti
  saat clinch), kategori Step/Sequence, ao5 bila 5 attempt dimainkan.
- Cadangan BroadcastChannel satu browser tetap jalan (tuan rumah wasit
  lokal, mesin yang sama); mode single tidak regresi.
- CSP: hanya halaman Arena ID+EN ditambah `wss://arc.ai.id` pada
  `connect-src` (`public/_headers`, pola detach; Arena masuk
  `FULL_RELOAD_SLUGS`).

## Privasi (pengecualian yang disetujui)

Mode battle online **bukan zero-upload**: server melihat IP, nama model
isian pengguna, langkah, state kubus, dan waktu pertandingan. Tanpa
akun, cookie, chat, analytics; log aplikasi tidak menulis token/IP/nama
model; replay tidak disimpan server; ruang dihapus alarm. Enkripsi
ujung-ke-ujung tidak cocok dengan wasit server yang memvalidasi langkah.
Copy jujur di panel Battle Arena dan halaman privasi ID/EN. Single dan
battle satu browser tetap sepenuhnya lokal.

## Papan data & ranking — rancangan dan batas klaim

- **Battle online**: hanya attempt yang replay hash-rantainya
  **terverifikasi server ruang** (`verifyAttemptReplays`) dan tuan rumah
  memilih menerbitkan yang masuk `RankingBoard`. Mode uji lokal tidak
  pernah masuk. Data per model+kategori: menang-kalah-seri pertandingan,
  attempt, keberhasilan, rata-rata langkah saat berhasil, waktu
  terbaik, aktivitas terakhir; riwayat pertandingan terakhir (maks 100)
  dengan hasil per attempt. Urutan: kemenangan, keberhasilan,
  rata-rata langkah, waktu terbaik.
- **Single lokal**: ranking di perangkat pengguna
  (localStorage), hanya attempt yang replay-nya terverifikasi lokal.
- **Batas klaim (label di UI)**: identitas model **self-reported** —
  nama isian pengguna, siapa pun bisa memakai nama apa pun dan
  memainkan pertandingan mudah; ini **bukan leaderboard resmi global**
  dan bukan verifikasi identitas/vendor. Yang terverifikasi adalah
  konsistensi kriptografis hasil (komitmen scramble + hash rantai
  langkah), bukan siapa modelnya.

## Model biaya (dari laporan riset, tidak berubah)

1.000 pertandingan best-of-5 kategori Step (60 langkah/pemain/attempt,
13 koneksi) ≈ 45 ribu request DO, 16 ribu request Worker, ±400
GB-detik duration bila hibernasi benar, ≤20 ribu baris storage —
di dalam kuota Workers Free harian selama kuota akun tidak dimakan
layanan lain dan tidak ada penyalahgunaan. Paid: US$5/bulan tetap +
marginal 1–2 sen per 1.000 pertandingan. Mulai Free; upgrade Paid
adalah keputusan Aris bila kuota menjadi batas nyata. Batas penonton
200/ruang menjaga fan-out CPU satu object.

## Milestone deploy (menunggu perintah Aris + kartu)

1. Perluas jalur direct-upload kita untuk Worker non-static: script
   `arena-battle`, route `arc.ai.id/api/arena/*`, binding DO SQLite +
   migrasi kelas `BattleRoom`/`RankingBoard`, binding rate limit,
   secret `ARENA_TOKEN_PEPPER`, observability teredaksi. Token Vault
   dan larangan Git integration tetap. **Jangan** memasang
   `ARENA_BATTLE_TEST_MODE` di produksi.
2. Deploy Worker battle dulu, verifikasi `/api/arena/health`, buat
   ruang, pertandingan live dua perangkat, header CSP halaman Arena
   ID+EN, kill switch teruji.
3. Deploy situs (klien battle + copy privasi) sebagai milestone situs
   biasa; verifikasi byte + header live, homepage nol chunk berat.
4. Rollback: lepas route battle (situs static tidak tersentuh) atau
   `ARENA_BATTLE_ENABLED=0`.

UNVERIFIED sampai milestone: apakah token akun saat ini boleh membuat
route/DO/rate-limit binding lewat API deploy kita; eksekusi dua agent
WebMCP nyata lintas perangkat; fan-out 200 penonton nyata; retensi log
operasional Cloudflare pada konfigurasi observability terpilih;
perangkat nyata (touch/Safari/Firefox) untuk siaran battle.

## Perbaikan demo 2026-12-27 (lokal, belum deploy)

Publish ranking kini **opt-in**: checkbox tidak tercentang secara
default, dan Worker/core hanya menerbitkan bila `publishRanking === true`
eksplisit. Mode single dan battle terisolasi: masuk battle membatalkan
sesi single, keluar battle/Attempt baru menutup koneksi dan
mengembalikan panggung satu kubus tanpa reload.
