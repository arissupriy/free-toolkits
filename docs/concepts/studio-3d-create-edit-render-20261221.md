# Konsep rinci Studio 3D — Create → Edit → Render

Tanggal: 21 Desember 2026. Perintah Aris: “oke buat konsep rinci, lalu kerjakan”.
Status: konsep dikunci sesudah riset exemplar + probe nyata; build mengikuti dokumen ini.
Slug terpisah: `studio-3d`. Viewer `viewer-model-3d` tetap ringan untuk membuka/memeriksa model.

## 1. Janji produk dan pengguna pertama

“Buat model 3D dari bentuk dasar atau modelmu sendiri, atur bahan dan cahaya,
lalu render gambar atau unduh modelnya — langsung di browser, tanpa upload.”

Pengguna pertama bukan pengguna Blender. Ia membuka tool di ponsel, melihat
panggung berisi template yang sudah bisa diedit, mengetuk satu bentuk/objek,
menggesernya, mengganti warna, lalu mengunduh PNG/GLB. Tidak ada akun, cloud,
kolaborasi, pustaka aset eksternal, atau janji CAD/AR/path tracing.

Alur yang harus selesai tanpa instruksi panjang:

1. **Buat** — pilih template (Meja & Kursi, Rumah Sederhana, Produk) atau
   mulai kosong; ketuk primitif untuk menambah; impor GLB/glTF/STL/OBJ.
2. **Edit** — pilih objek di panggung/pohon scene; gizmo Geser/Putar/Ukuran
   plus angka presisi; bahan PBR sederhana; duplikat/hapus/grup; boolean
   Gabung/Potong/Iris dengan bahasa Padat/Lubang.
3. **Render** — preset cahaya/latar/kamera, rasio dan resolusi nyata, unduh
   PNG/WebP; ekspor GLB untuk dipakai lagi. Proyek bernama tersimpan eksplisit
   di IndexedDB perangkat dan terdaftar di Pusat Privasi.

## 2. Riset exemplar (diakses 21 Desember 2026)

Sumber kelas: three.js Editor, Tinkercad, Spline, Blockbench, Vectary, Womp,
SketchUp Free. Temuan terpenting: tidak ada exemplar yang benar-benar
phone-first; Tinkercad menyatakan editor web butuh viewport ≥864 px dan ukuran
ponsel belum didukung, Vectary menyatakan Studio tidak dioptimalkan untuk
mobile, Spline mendokumentasikan orbit terutama mouse/trackpad. Blockbench
paling dekat (PWA fullscreen/offline) tetapi panelnya tetap padat desktop.
Diferensiasi kita: alur buat→edit→render yang selesai dengan jempol, Bahasa
Indonesia, tanpa akun/upload.

Sumber: Tinkercad Technical Requirements + Tablets/Mobile
(https://www.tinkercad.com/help-center/technical-requirements,
https://www.tinkercad.com/help-center/tablets-and-mobile-devices); Spline UI,
PBR, optimasi, ekspor GLB, Render, changelog
(https://docs.spline.design/basics/understanding-splines-ui,
https://docs.spline.design/materials-shading/basics/pbr-materials,
https://docs.spline.design/exporting-your-scene/how-to-optimize-your-scene,
https://docs.spline.design/exporting-your-scene/files/exporting-as-gtlf-glb,
https://docs.spline.design/rendering/spline-rt, https://spline.design/changelog);
Blockbench Overview + FAQ (https://blockbench.net/wiki/guides/blockbench-overview-tips/,
https://blockbench.net/wiki/blockbench/faq/); Vectary Documentation
(https://help.vectary.com/~gitbook/pdf?limit=250); Womp
(https://www.cgchannel.com/2024/05/free-browser-based-3d-modeling-app-womp-is-now-in-beta/,
https://womp.com/solutions/designers/).

### Diadopsi, dengan alasan

| Pola | Sumber | Alasan untuk kita |
|---|---|---|
| Objek/template langsung terlihat, ketuk bentuk untuk menambah | Tinkercad/Womp/Spline | Aksi pertama jelas; drag dari palet tidak ramah jempol |
| Padat/Lubang lalu gabungkan | Tinkercad | Bahasa boolean paling mudah; sumber disimpan tersembunyi |
| Outliner + inspector kontekstual | Spline/Blockbench/three.js Editor | Standar editor-grade; mobile jadi bottom sheet |
| Gizmo + angka presisi + snap | semua | Drag untuk rasa, angka untuk ketepatan |
| Turunkan ke lantai, cerminkan, duplikat | Tinkercad/Blockbench | Mengurangi transform manual sulit di mobile |
| Preset bahan PBR sederhana | Spline/Vectary/Womp | Hasil bagus tanpa shader graph |
| Preset cahaya/environment lokal | Vectary/Spline | Cepat, tanpa HDRI eksternal/CSP/privasi |
| Mode Buat/Edit/Render eksplisit | Blockbench/Spline | Panel mobile tidak menampilkan semua sekaligus |
| Render WYSIWYG + batas format jujur | Vectary/Spline/Blockbench | Menutup alur; GLB/STL tidak membawa semua hal |
| Undo berlabel + proyek lokal | Blockbench/three.js Editor | Sesuai zero-upload; pola proyek eksplisit situs |

### Ditolak/ditunda, dengan alasan

Akun/cloud/kolaborasi/public URL/embed (melanggar zero-upload); shader graph,
path tracing, physics, animasi timeline, UV painting penuh, scripting
(beban GPU/UX mobile, produk tersendiri); pustaka aset/material eksternal
(ukuran/lisensi/CSP/privasi); drag-and-drop sebagai satu-satunya cara menambah
(konflik orbit/scroll); HDRI unduhan; janji 4K di semua ponsel.

## 3. Probe nyata dan gerbang

### three.js 0.187.0 (MIT, sudah terpin exact)

Bundle esbuild nyata dari engine viewer: 703.710 B raw / 178.615 B gzip-9.
Menambah TransformControls + GLTFExporter: 765.861 B raw / 195.009 B gzip-9.
Delta **+16.394 B gzip** (probe kedua dengan himpunan simbol sedikit berbeda:
+18.241 B). Tidak ada dependensi/lisensi baru. Chunk studio lazy hanya halaman
tool; beranda/katalog nol three.js. Angka UI harus dari dist akhir, bukan
mewarisi “±170 KB” viewer.

API terverifikasi dari sumber terpasang: TransformControls bukan Object3D
(`scene.add(tc.getHelper())`), mode translate/rotate/scale, snap, event
`dragging-changed` untuk mematikan orbit; `GLTFExporter.parseAsync(...,
{binary:true})` menghasilkan ArrayBuffer GLB. Ekspor hanya root model, bukan
scene (grid/lampu/helper tidak ikut); objek tersembunyi tidak diekspor dan itu
dinyatakan di UI.

### Sculta 0.4.7 (GPL-3.0-or-later)

Klaim “~0,8 MB Wasm” dibedah: paket npm resmi `sculta-3d@0.4.7`, tarball
827.314 B, sha256
`744818bc9810506e7c927c5ad13334487f1e2126feb632444087bd514ca38ce7`,
integrity registry cocok persis. `wasm/sculta.wasm` mentah **1.702.671 B**,
gzip-9 699.231 B, brotli-11 **540.720 B**; loader edge 22.298 B mentah /
5.633 B gzip. Di Cloudflare brotli, beban lazy boolean ±546 KB — hanya dimuat
saat boolean pertama dipakai, tidak saat studio dibuka, dan mekanisme offline
per tool menampilkan ukuran nyata + konfirmasi untuk yang berat.

Repo kanonik `wrong-nebula/sculta`, rilis v0.4.7 (14 Des 2026, commit tag
`72f85d57e766fcaab7cf7d23e638c77cd653566a`); `main` sudah bergerak, jadi pin
exact 0.4.7 dan jangan mengikuti main. Tidak ada crates.io dan tidak ada aset
Wasm di GitHub Releases; npm tarball terverifikasi adalah pin reproduksibel.

API bukan boolean mesh langsung, melainkan bahasa Sculta-Pipe:
`loadSculta` dari `sculta-3d/edge`, `insertAsset(nama, bytes)` untuk
GLB/OBJ/STL, `session.eval('hasil = load("a.glb") | cut(load("b.glb"))',
{strict:true})`, `exportBytes("glb")`. Boolean: `add` (gabung), `cut`
(potong), `intersect` (iris). Mode strict menggulung balik hasil non-manifold/
aproksimasi; invarian terstruktur (watertight, segitiga, volume, bbox)
ditampilkan sebagai bukti hasil.

Kecepatan terukur VM ini (Node 24, strict, median): instansiasi ±7 ms;
gabung kubus+silinder 5–11 ms; potong kubus−silinder 5–8 ms; iris
kubus∩bola 13–17 ms; 5.120 segitiga ∩ bola ±50–54 ms; pelat − 25 lubang
±124–126 ms. Semua watertight, `boolean_approximate:false`. Round-trip
GLB/OBJ/STL ekspor→impor→potong→GLB terverifikasi. Ponsel nyata akan lebih
lambat — UNVERIFIED.

CSP: loader edge tanpa JS `eval`/`new Function`/Worker/SharedArrayBuffer;
Wasm nol impor host. CSP situs yang ada (`script-src 'wasm-unsafe-eval'`,
`connect-src 'self'`, `worker-src 'self'`) cukup, **tanpa pelonggaran**.
Aturan repo “semua Wasm di Web Worker” berlaku: Sculta jalan di worker
same-origin khusus boolean agar UI tidak membeku. Build memakai SIMD128;
browser lama tanpa Wasm SIMD harus mendapat pesan jujur dan studio tetap jalan
tanpa boolean (feature-detect, bukan crash).

### Lisensi GPL — keputusan tercatat

Aris mengonfirmasi repo free-toolkits open source/publik (21 Des 2026), sehingga
membundel Sculta GPL-3.0-or-later diterima dengan penanganan eksplisit:
dependensi npm terpin exact (masuk `/licenses.txt` hasil generate), teks GPL
penuh + notice sumber/versi/checksum di `public/licenses/sculta-GPL-3.0.txt`,
dan panel Lisensi di studio menaut `/licenses.txt` + repo sumber Sculta.
Kewajiban GPL lebih dari atribusi (ketersediaan corresponding source);
sumber Sculta publik di repo kanoniknya dan versi persis yang dibundel
dinyatakan. Ini bukan nasihat hukum; status lisensi repo sendiri tetap
keputusan Aris.

### Gerbang gagal → fallback

Bila boolean Sculta gagal di browser/CSP nyata atau hasil tidak watertight,
fitur boolean dimatikan berpesan dan studio tetap rilis sebagai
create/edit/render three.js — gerbang tidak dilonggarkan diam-diam.

## 4. Arsitektur

Tiga lapis mengikuti viewer:

- `src/lib/studio-3d.ts` — logika murni tanpa three.js: dokumen scene
  serializable, template, validasi payload proyek, riwayat undo, nama/id,
  pembuatan kode Sculta-Pipe boolean, format angka. Teruji Node.
- `src/lib/studio-3d-engine.ts` — chunk lazy three.js: renderer, orbit,
  TransformControls, loader GLB/glTF/STL/OBJ, raycast seleksi, bahan, lampu,
  render PNG/WebP, ekspor GLB. Hanya halaman studio.
- `src/workers/sculta-worker.ts` — satu-satunya tempat Wasm Sculta jalan;
  menerima dua GLB + operasi, mengembalikan GLB hasil + invarian.
- `src/components/tools/Studio3dTool.astro` — EditorChrome, rail
  Buat/Edit/Render, stage dominan, inspector panel, dock/sheet mobile.

Dokumen scene adalah sumber kebenaran (bukan Object3D): objek
primitif/impor/boolean/grup dengan id stabil, nama, parent, transform
(posisi/rotasi derajat/skala), bahan (warna/kasar/logam/opasitas/emisi/
tekstur Blob), tampil/kunci, peran padat/lubang. Impor dan hasil boolean
disimpan sebagai GLB ArrayBuffer di dokumen sehingga proyek IndexedDB dan
undo/redo bekerja tanpa menebak ulang geometri. Undo snapshot dokumen
terbatas; commit saat gizmo dilepas, bukan tiap gerakan.

## 5. UX per mode

**Buat:** template tiga kartu + Mulai Kosong; palet Kubus/Bola/Silinder/
Kerucut/Torus/Kapsul/Piramida/Bidang; impor berkas; ketuk = tambah di atas
lantai dan langsung terpilih.

**Edit:** ketuk objek memilih; gizmo Geser/Putar/Ukuran + Dunia/Lokal + snap;
inspector angka posisi/rotasi/dimensi; pohon scene (nama, tampil, kunci,
pilih banyak); duplikat/hapus/grup/lepas grup/cerminkan/turunkan ke lantai;
bahan preset + slider + tekstur lokal; boolean memilih objek kedua dan
operasi Gabung/Potong/Iris, hasil baru dan sumber tersembunyi.

**Render:** preset cahaya Studio/Sore/Malam/Lembut, latar warna/transparan,
grid/bayangan, kamera Depan/Samping/Atas/Isometrik + FOV, rasio, resolusi
nyata (lebar 720/1280/1920), unduh PNG/WebP, ekspor GLB. Batas format ditulis
sebelum unduh.

Mobile: bottom bar Tambah/Objek/Geser/Putar/Ukuran/Render, inspector dan
pohon sebagai sheet, target ≥44 px, dua jari selalu zoom/pan, gizmo disentuh
mematikan orbit, angka presisi selalu tersedia sebagai alternatif gestur.
Desktop: rail kiri, stage tengah, inspector kanan, shortcut W/E/R + Ctrl+Z.
Fullscreen EditorChrome + fallback expanded; kanvas tidak masuk
`.ed-zoomable` (koordinat raycast), zoom shell diterjemahkan ke dolly kamera
bila memungkinkan atau diabaikan sadar seperti viewer.

## 6. Batas jujur v1

Bukan Blender: tanpa edit vertex/sculpt/rigging/animasi timeline/UV painting/
shader graph/path tracing/physics. Impor Draco/KTX2/Meshopt ditolak berpesan
(mewarisi viewer). Bahan impor diganti bahan studio per objek bila diubah;
tekstur peta normal/occlusion impor tidak dijanjikan awet. Boolean pada mesh
sangat besar/non-manifold bisa gagal strict — pesan jujur, scene tidak berubah.
Render maksimum tergantung GPU/memori perangkat. Proyek lokal bisa hilang bila
data browser dibersihkan; ekspor GLB adalah cadangan permanen.

## 7. Verifikasi

Tes Node logika murni + kode boolean; build penuh; suite penuh hijau; sensus
responsif 390 px 0 meluber; screenshot desktop + mobile + sheet + fullscreen
+ gelap ditinjau sebagai pengguna pertama; dist membuktikan chunk lazy,
beranda nol three/Sculta, manifest offline studio memuat closure termasuk
Wasm; angka tool/sitemap dinamis dari registry. UNVERIFIED sampai perangkat
nyata: pinch/gizmo sentuh, fullscreen iPhone Safari, performa boolean/WebGL
HP, kuota Cache Storage, hasil GLB di pembaca pihak ketiga.
