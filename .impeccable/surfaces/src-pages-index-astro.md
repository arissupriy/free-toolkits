---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: ["src/layouts/ToolLayout.astro"]
---

# Surface brief — fee-toolkits redesign (beranda + halaman tool)

Scope: seluruh permukaan web (beranda/katalog = Persuade, halaman tool = Operate). Satu dunia visual untuk keduanya. Build path: code-led (dinyatakan ke pengguna; tidak disimpan sebagai default).

## Direction contract

THESIS: fee-toolkits tampil seperti halaman produk Apple untuk privasi: katalog tool itu sendiri, disajikan dengan ketenangan galeri dan tipografi display, membuktikan bahwa pemrosesan serius tidak butuh server. Menolak tampang direktori kartu padat yang dipakai semua situs tool.

OWN-WORLD: Bidang putih dan #f5f5f7 berselang-seling; tinta #1d1d1f; satu biru #0066cc khusus untuk aksi; tumpukan font sistem bergaya SF pada ukuran display dengan tracking rapat; tombol pill; radius 18–28px; garis rambut #d2d2d7; bayangan jarang, lembut, dan ber-offset. Dikenali tanpa konten: ruang putih luas, satu headline hitam raksasa, satu pill biru.

STORY: Pengunjung tiba, dalam hitungan detik paham "semua tool, tanpa upload", mencari atau menelusuri per kategori, membuka tool, menyelesaikan tugas di ruang kerja yang tenang, dan memercayai lencana privasi karena seluruh halaman berperilaku sesuai klaimnya.

FIRST VIEWPORT: Nav sticky ramping tembus pandang (logo kiri, tautan kategori, label "100% client-side" kanan). Di tengah: headline display ±76px "Semua tool. Tanpa upload." lalu satu baris sub #6e6e73, lalu kolom pencarian pill besar, lalu pita kategori pertama mulai terlihat di dalam lipatan layar.

FORM: Arah dipin utuh oleh pemilik produk; seed: none (pinned), diikuti kata-katanya: "Terang bersih ala Apple — lapang, tenang, tipografi besar".

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Constraints

- Fungsi, URL, teks fakta, dan konten tool tidak berubah. Beranda tetap tanpa referensi .wasm/wasm_exec.js. CSP ketat di _headers tidak berubah.
- Bahasa antarmuka tetap Bahasa Indonesia.
- Signature interaction: pencarian katalog pill besar yang memfilter langsung; motion tunggal berupa fade-rise halus saat scroll (elemen terlihat secara default).
