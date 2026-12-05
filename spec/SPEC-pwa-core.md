# Spec: PWA Core (Installable + Offline) — V1

Module: pwa-core (lihat spec/capability-map.md)

## Objective
fee-toolkits bisa di-install ke home screen (Android/desktop) dan ke layar
utama iOS, dan bisa dibuka kembali secara offline setelah kunjungan pertama.
Juga menyediakan Service Worker yang menjadi rumah bagi notifikasi (modul notif).

## Tech Stack
Web App Manifest + Service Worker tulisan tangan (tanpa dependensi baru;
vite-pwa ditolak demi ponytail). Ikon PNG dirender dari public/favicon.svg
memakai ffmpeg (jalur yang sama dengan apple-touch-icon.png).

## Commands
Build: npm run build (dengan PATH toolchain seperti biasa)
Render ikon: ffmpeg -i public/favicon.svg untuk 192/512; varian maskable dari SVG khusus bergaya full-bleed.

## Project Structure
- public/manifest.webmanifest   -> name, short_name "fee-toolkits", lang "id",
  start_url "/", scope "/", display "standalone", background_color "#ffffff",
  theme_color "#ffffff", icons 192/512 + maskable 512
- public/icons/icon-192.png, icon-512.png, icon-maskable-512.png
- public/sw.js                  -> service worker (fetch handler + notificationclick)
- Shell halaman (index, ToolLayout, 404) -> <link rel="manifest">, meta
  theme-color, apple-mobile-web-app-capable, registrasi SW saat window load

## Code Style
sw.js: vanilla JS, tanpa build step, konstanta CACHE_VERSION di baris atas.
Strategi cache:
- Navigasi/halaman: network-first, fallback cache (update selalu segar, offline tetap bisa).
- /_astro/* (aset ber-hash): cache-first (immutable secara konstruksi).
- /wasm/* dan /icons, favicon: stale-while-revalidate (URL stabil antar deploy).
- Aktivasi SW baru menghapus cache versi lama.

## Testing Strategy
- Validasi manifest (field wajib lengkap, ikon ada di dist dengan ukuran benar).
- Chromium headless (CDP): SW terdaftar & aktif; matikan jaringan (offline
  emulation), reload beranda dan satu halaman tool yang pernah dikunjungi ->
  keduanya tampil; kriteria installability dasar terpenuhi (manifest + SW aktif + ikon).

## Boundaries
- Always: SW tidak pernah meng-cache respons lintas origin; situs tanpa SW
  (browser lama) tetap berfungsi normal.
- Ask first: precache massal di luar strategi di atas; dependensi baru.
- Never: meng-cache data hasil proses pengguna (file/hasil tool tidak pernah
  masuk cache storage); mengubah CSP tanpa verifikasi (CSP saat ini mengizinkan
  script-src 'self' — registrasi SW same-origin harus diverifikasi, bukan diasumsikan).

## Success Criteria
1. Manifest valid dan ter-link dari semua shell; ikon 192/512/maskable ada.
2. SW terdaftar, aktif, dan mengendalikan halaman setelah kunjungan pertama.
3. Offline: beranda + halaman yang pernah dikunjungi dapat dibuka tanpa jaringan.
4. Deploy baru tetap segar: halaman HTML terbaru tampil pada kunjungan online berikutnya.
5. Build lolos; tidak ada error konsol terkait SW/manifest.

## Out of Scope (Deferred)
- Precache seluruh 31 halaman + semua wasm saat install (berat; runtime cache cukup).
- Background Sync / Periodic Sync (tidak relevan untuk zero-backend).
- Prompt install kustom (beforeinstallprompt) — V2 bila diinginkan.

## Open Questions
- Tidak ada.
