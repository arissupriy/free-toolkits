# Capability Map: SPA + PWA + Background Jobs + Notifikasi — fee-toolkits

Status: approved oleh Aris, 2026-12-05

| Module id | Responsibility | Depends on |
|---|---|---|
| spa-shell | Navigasi ala SPA via Astro ClientRouter di semua shell halaman (beranda, tool, 404); tidak ada reload penuh antar halaman; state JS global bertahan antar navigasi | — |
| pwa-core | Web App Manifest + ikon install (192/512/maskable) + Service Worker: cache app shell, halaman, dan modul wasm agar situs bisa di-install ke home screen dan dibuka offline setelah kunjungan pertama | — |
| bg-jobs | Registry job global membungkus worker pool yang ada (image-pipeline client + wasm-client): job yang berjalan tidak mati saat pengguna pindah halaman; hasil disimpan per tool dan dipasang kembali saat pengguna kembali ke tool itu | spa-shell |
| notif | Opt-in izin notifikasi + Service Worker showNotification saat job selesai dan pengguna tidak sedang melihat tool tsb; klik notifikasi memfokuskan/membuka halaman tool | pwa-core, bg-jobs |

Build order: spa-shell + pwa-core -> bg-jobs -> notif

## Asumsi yang mengikat
1. "SPA" = ClientRouter Astro (transisi tanpa reload), BUKAN rewrite satu halaman.
   31 halaman statis + SEO per tool dipertahankan; output tetap 'static', zero backend.
2. "Background" = selama aplikasi/tab terbuka (termasuk pindah tool atau tab tidak aktif).
   Tab ditutup total = proses berhenti; batas fisik arsitektur zero-backend.
3. Notifikasi wajib izin eksplisit pengguna (aturan browser) -> ada kontrol opt-in;
   notif hanya tampil bila pengguna tidak sedang membuka tool yang selesai.
4. Worker saat ini dibuat per job dan di-terminate saat selesai/abort; yang dibuat
   persisten adalah registry job + hasilnya, bukan worker-nya.
