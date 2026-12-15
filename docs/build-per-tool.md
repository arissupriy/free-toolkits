# Build per-tool: pengukuran + cache wasm inkremental

Keputusan Aris 2026-12-15: spike pengukuran build per-tool, lalu cache
wasm inkremental dengan verifikasi manifest byte-identik.

## Pengukuran (2026-12-15, mesin VM yang sama)

Build penuh sebelum cache: **23 menit 7 detik**, dan tahap wasm-nya
sendiri 1.387 detik — praktis seluruhnya. Per modul (run terukur,
bukan timestamp artefak):

| Modul | Compiler | Waktu |
|---|---|---|
| dev-schema | go + wasm-opt | 320,9 dtk |
| pdf-core | go + wasm-opt | 373,3 dtk |
| dev-openapi | go + wasm-opt | 249,9 dtk |
| sec-core | go + wasm-opt | 109,6 dtk |
| comp-core | go + wasm-opt | 86,4 dtk |
| crypto-heavy | tinygo | 63,2 dtk |
| dev-lite | tinygo | 46,1 dtk |
| crypto-lite | tinygo | 45,2 dtk |
| sisanya 6 modul | campuran | masing-masing < 16 dtk |

Astro 285 halaman + prepare vendor + sitemap + cek dataset: di bawah
±30 detik total. Jadi yang bernilai bukan build halaman per tool
(Astro sudah cepat), melainkan tidak mengompilasi ulang wasm yang
inputnya tidak berubah. Prepare vendor (pdfjs/ort/tesseract/dll.)
cukup murah apa adanya; copy-if-changed tidak diperlukan.

Temuan sampingan: output modul Go **tidak deterministik antar-build
penuh** (6 modul Go berganti hash file pada input yang sama; modul
TinyGo identik). Cache sekaligus menstabilkan ini: selama input tidak
berubah, byte yang sama dipakai terus.

## Desain cache

`scripts/build-wasm.mjs` menyimpan catatan di `.cache/wasm-build-cache.json`
(tidak di-commit; biner wasm tetap tidak di-commit, manifest tetap
di-commit seperti sebelumnya). Per modul:

- **Kunci input** = hash isi source modul + paket `wasm/pkg/` yang
  benar-benar diimpor (transitif antar-paket lokal, `*_test.go`
  dikecualikan) + `go.mod`/`go.sum` + `tool.json` + versi compiler
  (Go/TinyGo) + versi dan flag wasm-opt + isi skrip build + `GOFLAGS`.
- **search.wasm** ikut meng-hash `index.bin` hasil
  `build-search-index.mjs`, jadi perubahan registri pencarian hanya
  membangun ulang search.
- Output lama hanya dipakai bila sha256-nya cocok dengan catatan
  cache — file terhapus/tertimpa otomatis dibangun ulang.
- Gerbang ukuran tetap diperiksa pada cache hit; gerbang Brotli
  tidak diulang karena byte terbukti identik dengan yang sudah lolos.
- `node scripts/build-wasm.mjs --force` membangun semua (gerbang
  milestone); `--check` menampilkan status tanpa membangun.

## Verifikasi terukur

- Build wasm kedua tanpa perubahan: **1,4 detik, 14/14 dilewati**,
  `wasm-manifest.json` byte-identik dengan hasil build penuh.
- Sentuh satu modul (`sha256-hash`, komentar): hanya modul itu
  dibangun (8,5 detik total, 13 dilewati); sesudah revert, manifest
  kembali byte-identik.
- `npm run build` penuh dengan cache hangat: **26,7 detik**
  (sebelumnya ±23 menit), dist 265 tool/18 kategori, sitemap 284,
  285 halaman.
- `node --test tests/build-wasm-cache.test.mjs`: 4/4.

## Risiko invalidasi yang diterima

- Dependensi eksternal Go terikat lewat `go.mod`/`go.sum`; isi module
  cache Go di luar repo tidak di-hash (dipercaya sesuai checksum go.sum).
- Perubahan environment di luar `GOFLAGS` (mis. flag TinyGo lewat env)
  tidak masuk kunci — gunakan `--force` bila ragu.
- Cache satu entri per modul: bolak-balik dua versi source membangun
  ulang tiap pergantian (benar, hanya tidak gratis).
