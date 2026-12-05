# Plan: SPA + PWA + Background Jobs + Notifikasi

Specs: spec/capability-map.md + spec/SPEC-{spa-shell,pwa-core,bg-jobs,notif}.md (approved 2026-12-05).

## Urutan & dependensi
1. Slice A — spa-shell: ClientRouter di 3 shell; lifecycle script (astro:page-load);
   verifikasi marker dokumen + tool berfungsi pasca navigasi lunak.
2. Slice B — pwa-core: manifest + ikon + sw.js (cache) + registrasi + meta;
   verifikasi SW aktif + offline reload. (Bisa setelah A; sw.js nanti diperluas notif.)
3. Slice C — bg-jobs: src/lib/jobs/store.ts + integrasi GenericImageTool +
   JobDock (transition:persist di 3 shell); verifikasi job lintas navigasi.
4. Slice D — notif: lonceng opt-in di SiteNav + hook complete di store +
   notificationclick di sw.js; verifikasi notifikasi tampil & klik fokus.

## Risiko utama
- Semantik eksekusi ulang <script> Astro saat navigasi lunak -> uji empiris per slice A.
- CSP memblokir registrasi SW -> verifikasi, sesuaikan _headers hanya bila perlu.
- Object URL hasil di registry: buat saat complete, revoke saat job ditutup.

## Verifikasi akhir
Build hijau; rangkaian uji CDP gabungan (navigasi, offline, job lintas halaman,
notifikasi); screenshot JobDock mobile + desktop; guardrail beranda 0 wasm utuh.
