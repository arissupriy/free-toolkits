# Adaptasi Konsep LokalKit ke Sistem fee-toolkits

## Keputusan brand (Aris, 2026-12-05, FINAL): brand TETAP fee-toolkits.
Hanya UI/UX konsep yang diadopsi. Nama "LokalKit" TIDAK dipakai karena sudah
digunakan pihak lain (keputusan Aris). Logomark tetap F geometris yang ada;
manifest, judul, wordmark tidak berubah nama. Kunci localStorage memakai
awalan fee. (fee.theme, fee.pinned, fee.recent; fee.notif yang ada konsisten).
Dokumen konsep di folder ini tetap bernama LokalKit sebagai arsip sumber.

Sumber: mockup.html + design-architecture.md di folder ini (konsep dari Aris, 2026-12-05).
Dokumen ini mencatat di mana sistem kita yang sudah berjalan MENYESUAIKAN konsep,
agar tidak ada konflik diam-diam antara konsep dan guardrail proyek.

## Diadopsi penuh
- Pola discovery ala Play Store: TopBar 64px (logo, search pill, pin, toggle tema),
  Category Chips Bar sticky, rak kategori horizontal scroll-snap murni CSS,
  Spotlight 3 kartu, grid "Paling Sering Dipakai" 3x3 berperingkat,
  rak "Disematkan & Baru Dipakai" dari localStorage, Mobile Bottom Nav 4 tab.
- Sistem ikon squircle: wadah border-radius 22%, gradien per kategori (11 warna
  sesuai tabel konsep), glyph SVG putih stroke 2 — memakai ulang 29 glyph ToolIcon yang ada.
- Token warna Light/Dark persis tabel konsep (kelas .dark di <html> + skrip anti-FOUT < 150 byte).
- Tipografi Inter + JetBrains Mono untuk metrik/teknis.
- Animasi GPU-only 150-200ms cubic-bezier(0.2,0.8,0.2,1), prefers-reduced-motion dihormati.
- Search engine TinyGo (search.wasm, //go:embed index, fuzzy Damerau-Levenshtein,
  kontrak worker + lazy load idle/focus/Cmd+K) — sebagai Fase 2.
- Badge engine (Go/TinyGo/JS) + status "0 KB diunggah" sebagai pengganti rating palsu.

## Disesuaikan dengan sistem kita
1. Font DI-HOST SENDIRI (woff2 di public/fonts, font-src 'self'): konsep memuat
   font eksternal akan melanggar CSP strict + cerita zero-upload + PWA offline kita.
2. Klik kartu = navigasi lunak (ClientRouter) ke halaman tool per-tool yang SUDAH ada
   (SEO + re-attach bg-jobs bergantung padanya), bukan workspace modal seperti mockup.
   Tetap "0 halaman perantara": kartu langsung membuka ruang kerja tool.
3. Angka jujur: katalog saat ini 29 tool (bukan 150). Semua label memakai hitungan
   nyata dari registry; rak kategori hanya dirender untuk kategori yang punya tool.
   Spotlight & "Paling Sering Dipakai" dipilih dari tool yang ada.
4. Guardrail beranda: HTML beranda tetap 0 referensi .wasm saat first paint;
   search.wasm hanya dimuat worker setelah idle/focus/Cmd+K (sesuai desain konsep sendiri).
5. Fitur milestone sebelumnya TETAP: SPA ClientRouter, PWA + service worker,
   registry bg-jobs, JobDock (posisinya naik di atas Mobile Bottom Nav pada layar kecil),
   lonceng notifikasi (masuk TopBar di kanan), PrivacyBadge.
6. Struktur workspace tool yang ada (drop & queue untuk gambar; dual-pane SHA/JSON)
   dipertahankan; pola Visual Lab / Calculator menjadi standar untuk tool MASA DEPAN
   per kategori roadmap, bukan rombakan paksa sekarang. Rak "Alat Terkait" ditambah
   di bawah workspace setiap tool.
7. Tema default tetap Light; dark mengikuti preferensi tersimpan / sistem.

## Fase
- Fase 1: design system (token light/dark, font self-host, squircle+gradien),
  shell baru (TopBar, chips, bottom nav), beranda discovery (personal shelf,
  spotlight, top 3x3, rak kategori), restyle halaman tool + rak Alat Terkait,
  pin/recent localStorage. Pencarian memakai filter JS sederhana dulu (dropdown live).
- Fase 2: search.wasm TinyGo + build-search-index + search-worker + Command Palette Cmd+K
  menggantikan filter JS, sesuai arsitektur konsep bagian 5.
