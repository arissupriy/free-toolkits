# Spec: Background Jobs Registry — V1

Module: bg-jobs (lihat spec/capability-map.md). Depends on: spa-shell.

## Objective
Proses yang sedang berjalan tidak hilang saat pengguna berpindah halaman di
dalam aplikasi: job terus berjalan di worker-nya, hasilnya disimpan terpusat,
dan saat pengguna kembali ke tool tsb hasilnya sudah terpasang dan bisa diunduh.

## Tech Stack
TypeScript module singleton di atas klien yang sudah ada
(src/lib/image-pipeline/client.ts runImageJob; pola pool-nya dipertahankan).
Worker tetap dibuat per job dan di-terminate saat selesai/abort — yang
persisten adalah registry job + hasil, bukan worker.

## Commands
Build: npm run build. Tes: node --test tests/ (tes wasm yang ada tidak berubah).

## Project Structure
- src/lib/jobs/store.ts (baru) -> registry: register(toolSlug,label)->id,
  setProgress, complete(id, outputs), fail(id,msg), getByTool(slug), subscribe(fn)
  Registry disimpan sebagai singleton modul DAN dicerminkan ke window.__feeJobs
  agar tahan terhadap evaluasi ulang modul.
- src/components/tools/GenericImageTool.astro -> run dibungkus registry:
  mulai = register; progress = setProgress; selesai/gagal = complete/fail.
  Saat komponen termuat (astro:page-load), periksa registry untuk tool ini:
  job berjalan -> tampilkan progress terakhir & langganan update;
  job selesai -> render hasil dari registry (termasuk tombol unduh/ZIP).
- Tool khusus berbasis pipeline yang sama (diinventarisasi saat implementasi)
  mengikuti pola yang sama bila memakai runImageJob.
- src/components/ui/JobDock.astro (baru) -> indikator proses global mengambang,
  terpasang di ketiga shell (index, ToolLayout, 404) dengan transition:persist
  agar DOM dan state-nya tidak ikut tertukar saat navigasi lunak. Berlangganan
  registry; merender daftar job aktif + job selesai yang belum ditutup.
  - Layar sempit (< sm): tombol mengambang pill di kanan bawah (ikon tool +
    persen/cincin progres + jumlah job); diketuk -> mengembang jadi kartu daftar job.
  - Layar lebar (>= sm): kartu mengambang di kanan bawah (lebar ~340px):
    per job ada nama tool, bar progres, persen, tombol lompat ke tool, tombol batal.
  - Job selesai: kartu/tombol berstatus centang "Selesai" sampai ditutup pengguna
    atau pengguna membuka tool tsb; gagal tampil merah redup dengan pesan singkat.
  - Menghormati safe-area inset; tidak menutupi tombol aksi utama workspace
    (offset bawah di halaman tool); animasi masuk mengikuti sistem fade-rise
    dan prefers-reduced-motion.

## Code Style
Hasil disimpan sebagai objek output pipeline yang ada (Blob/URL objek dibuat
saat complete). Render DOM adalah view di atas registry: callback job menulis
ke registry dulu, UI membaca dari registry — tidak menulis ke elemen DOM lama
yang sudah terlepas akibat navigasi.

## Testing Strategy
- Uji CDP: mulai job batch (beberapa gambar fixture) di satu tool, navigasi
  lunak ke beranda lalu ke tool lain, kembali -> progress/hasil utuh, unduhan jalan.
- Abort dari halaman tool tetap meng-terminate worker ybs.
- Job yang gagal saat pengguna di halaman lain tercatat sebagai fail di registry
  dan terlihat saat kembali (bukan hilang diam-diam).

## Boundaries
- Always: perilaku tool tanpa navigasi tidak berubah (alur lama = alur baru + registry).
- Ask first: memperluas cakupan ke tool non-pipeline; menyimpan hasil ke
  penyimpanan persisten (IndexedDB/localStorage).
- Never: hasil/file pengguna meninggalkan memori halaman (tidak ada upload,
  tidak ada persistensi disk di V1); full reload = job hilang (dinyatakan jujur di UI bila relevan).

## Success Criteria
1. Job batch yang dimulai lalu ditinggal navigasi lunak tetap selesai; hasil
   tampil lengkap saat kembali, unduh per file dan ZIP berfungsi.
2. Progress terlihat live bila pengguna kembali selagi job berjalan.
3. Dua job di dua tool berbeda dapat berjalan bergantian tanpa saling menghapus.
4. Abort tetap berfungsi; error tercatat dan tampil saat kembali.
5. Build lolos; tes wasm yang ada tetap hijau.
6. JobDock: muncul hanya saat ada job aktif/belum ditutup; di 390px berbentuk
   tombol mengambang, di 1440px berbentuk kartu kanan bawah; isinya live mengikuti
   progress; klik job menavigasi ke tool-nya; dock bertahan (transition:persist)
   selama navigasi lunak; job selesai dari halaman lain terlihat di dock.

## Out of Scope (Deferred)
- Tool non-image-pipeline (SHA-256, JSON) masuk registry — V2 (prosesnya singkat).
- Persistensi hasil melewati reload/restart browser (IndexedDB) — V2.
- Badge/ikon di nav — ditolak; indikator global resmi adalah JobDock mengambang.

## Open Questions
- Indikator global: TERPECAHKAN 2026-12-05 — Aris meminta floating button di
  mobile dan floating card kanan bawah di layar lebar (bukan badge nav).
