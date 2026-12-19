# Evaluasi library: uPlot (Wave F, grafik CSV Studio)

Tanggal: 19 Desember 2026. Keputusan: **diadopsi terpin** untuk
grafik garis/area/scatter CSV Studio; batang/pie/histogram tetap
SVG buatan sendiri yang teruji.

| Aspek | Hasil ukur |
|---|---|
| Paket | `uplot@1.6.32` (exact, tanpa `^`, terkunci package-lock) |
| Lisensi | MIT (Leon Sorokin). Teks lisensi di `public/licenses/uplot-MIT.txt` |
| Ukuran | `dist/uPlot.iife.min.js` 51.081 byte, gzip 22.021 byte (diukur `gzip -c`); CSS min 1.857 byte. Chunk dinamis hasil build penuh Wave F: `uPlot.esm.*.js` 50.906 byte, gzip 21.880 byte; CSS 1.619 byte; hanya dirujuk chunk CsvStudioTool, beranda nol uPlot |
| CSP | JS murni canvas, tanpa eval/WASM/jaringan — cocok CSP strict, tidak dilonggarkan |
| Mobile | Canvas responsif mengikuti lebar panel (min 300 px); scatter dicap 5.000 titik berlabel agar tab tidak berat |
| Lazy | Diimpor dinamis hanya saat pengguna memilih tipe garis/area/scatter di CSV Studio; beranda/katalog nol chunk uPlot |
| Alternatif ditolak | ECharts penuh (±368 KB gzip kelasnya — terlalu berat untuk 3 tipe grafik), canvas garis tulisan sendiri (sumbu/skala/legenda rawan salah; aturan library matang) |

Catatan jujur: sumbu X garis/area adalah indeks kategori urutan
abjad (label kategori disebut di judul sumbu), bukan skala waktu;
scatter memakai nilai mentah X–Y. Ekspor SVG hanya untuk tipe SVG
(batang/pie/histogram); tipe uPlot diekspor PNG dari kanvasnya.
