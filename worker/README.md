# Worker API Game Nusantara (GAM-3)

Sinkronisasi save kode anonim (fondasi §5.2/§6): `api.js` entry
(default export saja — workerd menolak named export non-handler),
`api-core.js` seluruh logika + kontrak `/api/*` di kepala berkas,
`migrations/0001_init.sql` skema D1.

## Langkah produksi (milestone, atas kartu Aris — belum dijalankan)

Urutan ini disiapkan agar tidak ada langkah yang mengasumsikan
resource sudah ada. Worker produksi = **`free-toolkits`**
(arc.ai.id), bukan `fee-toolkits`.

1. **Buat D1** bernama `free-toolkits-game` (API `POST
   /accounts/{id}/d1/database` via cf.py sesudah persetujuan, atau
   dashboard). Catat `database_id` (UUID, konfigurasi publik).
   Database existing `video-prompter-history` tidak disentuh.
2. **Terapkan migrasi** `worker/migrations/0001_init.sql` ke D1
   itu (endpoint query D1 via cf.py, per pernyataan).
3. **Buat widget Turnstile** (managed) untuk hostname `arc.ai.id`.
   Catat sitekey (publik) + secret (rahasia, hanya lewat jalur
   secret di langkah 5 — tidak pernah masuk repo/chat).
4. **Build** situs (`npm run build`) lalu deploy API+aset:
   `python3 ~/workspace/custom-connectors/custom.cloudflare-api/bin/deploy.py dist free-toolkits --worker-entry worker/api.js --worker-module api-core.js=worker/api-core.js --d1-binding DB=<database-id> --var TURNSTILE_SITE_KEY=<sitekey> --var TURNSTILE_HOSTNAME=arc.ai.id`
5. **Pasang secrets** terpisah dari metadata deploy, nilai dari
   environment proses deploy (tidak dicetak):
   `SYNC_PEPPER` (acak ≥32 byte, dibangkitkan saat itu juga —
   rotasinya kelak membatalkan semua hash kode/sesi lama) dan
   `TURNSTILE_SECRET` (dari widget langkah 3), lewat
   `--secret-from-env SYNC_PEPPER --secret-from-env TURNSTILE_SECRET`
   pada perintah langkah 4 atau panggilan secrets tersendiri.
   Urutan aman: pasang secret Turnstile/pepper **sebelum** UI
   diumumkan; API gagal tertutup (503/403) selama belum lengkap.
6. **(Opsional) Cron pembersihan** retensi 90 hari:
   `--cron "17 3 * * *"` pada deploy berikutnya. Format endpoint
   schedules UNVERIFIED sampai pertama dipakai; tanpa cron,
   pembersihan hanya tidak berjalan (copy UI memakai kata
   "dapat dihapus", bukan janji otomatis).
7. **Verifikasi live**: header halaman biasa utuh (CSP tanpa
   challenges.cloudflare.com), halaman `/akun/` + game
   cloud-opsional membawa CSP permukaan auth, `GET /api/health`,
   buat akun sungguhan + pairing dua browser + konflik, CPU
   endpoint di dashboard Workers (menutup UNVERIFIED spike),
   kuota request teramati.

Rollback: deploy statis lama + `--keep-secrets` (aset + `_headers`
kembali persis, secret/D1 tertinggal tanpa memengaruhi situs).

## Lokal

- Tes: `node --test tests/game-gam3-api.test.mjs` (D1 mock SQLite
  menjalankan migrasi asli) + `tests/game-gam3-deploy.test.mjs`
  (dry-run deploy.py).
- Benchmark CPU lokal: `node scripts/bench-worker-api.mjs`
  (in-process; CPU isolate nyata UNVERIFIED sampai langkah 7).
- Workerd sungguhan: `wrangler dev --local` dengan config
  sementara (binding DB lokal + `TURNSTILE_DEV_BYPASS=1` +
  pepper lokal). Var bypass itu **ditolak** deploy.py — tidak
  bisa terpasang ke produksi lewat jalur ini.
