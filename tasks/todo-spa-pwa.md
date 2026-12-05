# Task List: SPA + PWA + Background Jobs + Notifikasi

Centang hanya setelah verifikasi lolos (Definition of Done repo).

## Slice A — spa-shell
- [x] ClientRouter di index, ToolLayout, 404
- [x] Inisialisasi komponen idempoten via astro:page-load (RevealObserver, pencarian, tool)
- [x] Verifikasi: marker window bertahan lintas navigasi; tool + pencarian berfungsi; 0 error konsol

## Slice B — pwa-core
- [x] public/manifest.webmanifest + ikon 192/512/maskable (render dari SVG via ffmpeg)
- [x] public/sw.js: strategi cache per spek + penghapusan cache versi lama
- [x] Link manifest, meta theme-color/apple, registrasi SW di 3 shell
- [x] Verifikasi: SW aktif; offline reload beranda + 1 tool; CSP tidak memblokir

## Slice C — bg-jobs
- [x] src/lib/jobs/store.ts (registry singleton + cermin window.__feeJobs + subscribe)
- [x] GenericImageTool: run via registry; mount membaca registry (progress/hasil/gagal)
- [x] JobDock.astro: tombol pill mobile / kartu kanan-bawah desktop; transition:persist di 3 shell
- [x] Verifikasi: job batch lintas navigasi selesai & hasil terpasang; abort jalan; dock live

## Slice D — notif
- [x] Tombol lonceng opt-in di SiteNav (state dari Notification.permission + preferensi)
- [x] Hook complete di store -> showNotification (syarat per spek, tag = jobId)
- [x] notificationclick di sw.js: fokus + navigate / openWindow
- [x] Verifikasi: notif tampil saat di halaman lain; klik fokus ke tool; kasus negatif aman

## Penutup
- [x] Build final + uji CDP gabungan + screenshot dock
- [x] tasks/todo-spa-pwa.md tercentang sesuai bukti; docs (DESIGN.md) ditambah catatan PWA/SPA bila perlu
