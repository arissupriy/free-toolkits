# Spec: SPA Shell (ClientRouter) — V1

Module: spa-shell (lihat spec/capability-map.md)

## Objective
Navigasi fee-toolkits terasa seperti aplikasi: perpindahan antar halaman tanpa
reload penuh, dokumen dan state JS global bertahan, tanpa mengorbankan 31
halaman statis dan SEO per tool. Fondasi bagi bg-jobs (job tidak mati saat
pengguna pindah halaman).

## Tech Stack
Astro 7.4 (output 'static') + ClientRouter bawaan (`astro:transitions`).
Tanpa dependensi baru. Tanpa perubahan arsitektur build.

## Commands
Build: export PATH="$HOME/.local/toolchains/go/bin:$HOME/.local/toolchains/tinygo/bin:$PATH" && npm run build
Serve: python3 -m http.server 8931 --directory dist

## Project Structure
- src/layouts/ToolLayout.astro  -> tambah <ClientRouter /> di <head>
- src/pages/index.astro         -> tambah <ClientRouter /> di <head>
- src/pages/404.astro           -> tambah <ClientRouter /> di <head>
- src/components/ui/RevealObserver.astro -> inisialisasi ulang observer tiap swap

## Code Style
Ikuti pola komponen yang ada: script kecil per komponen, tanpa framework JS.
Inisialisasi yang harus jalan tiap halaman tampil didaftarkan ke event
`astro:page-load`, bukan hanya eksekusi pertama.

## Testing Strategy
- Build lolos, 31 halaman.
- Uji manual terstruktur di Chromium headless (CDP): set window.__marker,
  navigasi lunak beranda -> tool -> beranda, marker harus bertahan (bukti
  dokumen tidak reload); tool tetap berfungsi setelah navigasi lunak
  (dropzone menerima file, proses jalan); pencarian beranda berfungsi setelah
  kembali dari halaman tool; nol error konsol.

## Boundaries
- Always: progresif — tanpa JS, situs tetap MPA statis yang berfungsi penuh.
- Ask first: dependensi baru apa pun; elemen transition:persist di luar kebutuhan bg-jobs.
- Never: mengorbankan guardrail (beranda tanpa referensi .wasm/wasm_exec.js;
  output tetap 'static'; URL dan konten faktual tidak berubah).

## Success Criteria
1. Navigasi beranda <-> tool tanpa reload dokumen (marker window bertahan).
2. Semua tool berfungsi setelah navigasi lunak, termasuk kembali ke beranda
   (pencarian menyaring tile) dan membuka tool kedua.
3. Animasi reveal tetap bekerja di halaman hasil navigasi lunak.
4. Nol error konsol selama rangkaian navigasi uji.
5. Build lolos; beranda tetap 0 referensi wasm.

## Out of Scope (Deferred)
- Transisi visual antar halaman yang rumit (cukup fade bawaan ClientRouter).
- Prefetch agresif di luar default ClientRouter.

## Open Questions
- Tidak ada.
