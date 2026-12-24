# Studio 3D Advanced — dokumen penutup 10 fase

Tanggal konsep: 24 Desember 2026 (riset pesaing
`research_notes/editor-threejs-pesaing-20261224/report.md`).
Status: **10/10 fase selesai secara lokal** (Fase 10 ditutup 24 Desember 2026;
belum push/deploy — milestone menunggu persetujuan Aris).
Dokumen ini mencatat hasil, keputusan D1–D4, pengukuran akhir, dan batas
jujur. Konsep awal studio: `docs/concepts/studio-3d-create-edit-render-20261221.md`.

Janji yang dipertahankan di semua fase: **studio 3D lokal dwibahasa untuk
membuat, memeriksa, menganimasikan, dan mempresentasikan model dari template
prosedural Indonesia — langsung dari ponsel, tanpa unggah, tanpa akun.**
Zero-upload, CSP ketat, editor-grade + fullscreen, tab inspector tetap 10
(Template, Tambah, Objek, Edit, Bahan, Cahaya, Gerak, Periksa, Lab, Render),
homepage/katalog nol chunk berat, hitungan template/misi/tool dinamis dari
registry, ID+EN sejak konsep.

## Sepuluh fase — hasil

1. **Fondasi tujuan + template parametrik** (`e9a4590`). Tujuan dulu
   (Produk UMKM, Ruang & Rumah, Karakter, Cetak 3D, Presentasi, Lab, Impor),
   4 template parametrik pertama (warung kopi, gerobak bakso, produk podium,
   rumah + pekarangan) ber-slider, preset varian, acak ber-seed, override
   terhitung. Template adalah generator kode kecil, bukan GLB mati.
2. **Paket rasa** (`0d519a3`). Enam environment prosedural di-PMREM lokal
   (tanpa unduhan HDR; berkas `.hdr` pengguna tetap lokal), style preset satu
   klik, tone mapping bernama, material berkategori, mode clay/Solo untuk HP
   kentang, perbandingan IBL untuk belajar cahaya.
3. **Onboarding berpass + pin + misi lab** (`4b3e369`, `5048f98`). Panduan
   5 pass bisa dilewati/diulas, pin parameter ke tepi panggung, misi
   berjenjang berpenilaian lokal dengan hint 3 tingkat.
4. **Template gelombang 2 + primitif parametrik** (`6a6579d`, `d729264`,
   `a777595`, `edb2e8f`). Booth, panggung hajatan, karakter low-poly
   berpose, gantungan kunci/plakat teks, masjid/musala, meja belajar + rak;
   primitif teks 3D huruf balok ekstrusi, lathe, tube, kubus bevel, tangga,
   atap, plakat berlubang asli; ekspor STL cetak (1 satuan = 1 cm).
5. **Gerak state A→B + ekspor animasi** (`e1e0ee6`, `9c6a147`, `720e0e9`).
   Bahasa pemula pola Spline, mekanisme sendiri: keadaan A→B per objek/kamera,
   pemicu ketuk/hover/scroll/otomatis/loop, kurva linear/ease/spring, preset
   satu ketuk (putar produk, kamera orbit/dolly, pintu membuka, ledakan
   komponen, warung buka-tutup, pose melambai), bilah putar/scrub, clip impor
   dipertahankan, ekspor GLB beranimasi track glTF (gerak kamera tidak ikut
   GLB) + video WebM lokal maks 15 detik.
6. **Analyzer + perbaikan satu ketuk** (`69f3344`, `b0432cb`, `e61d93e`,
   `69ce7bf`). Skor kesehatan bahasa manusia dari mesh nyata (segitiga,
   tekstur, perkiraan GLB/draw call berlabel, watertight terukur, normal,
   pivot/skala, animasi, kompatibilitas tujuan), vonis ringan HP/berat/siap
   cetak/siap katalog, perbaikan berpratinjau sebelum/sesudah dan bisa
   diurungkan, laporan sesudah ekspor.
7. **Presentasi & katalog** (`c511005`, `3950712`). Poster katalog
   1080×1350 otomatis, hotspot ketuk permukaan berlabel dimensi otomatis/
   bahan/harga/perakitan ID+EN, varian warna/bahan satu ketuk, paket
   presentasi HTML mandiri tanpa CDN (poster + hotspot + GLB tertanam),
   checklist AR-ready jujur per platform.
8. **Splat Gaussian dalam studio** (`0524575`, `abf3c45`). Spark 2.4.0 (MIT)
   lazy hanya saat splat masuk, pengecualian CSP per-path; PLY/SPZ/SPLAT/
   KSPLAT/SOG sebagai latar/konteks: tampil + transform + opasitas, ikut
   render/poster/WebM, tidak ikut GLB/STL/paket, bukan rekonstruksi foto.
9. **Sculpt ringan + cat verteks** (`35d7b5e`, `91375b5`, `30683e5`). Kuas
   kembungkan/haluskan/ratakan/cubit/tarik, simetri X, masker, remesh target
   segitiga per tujuan, cat warna/kasar/logam per-verteks; sheet jempol di
   panggung, undo per coretan, hasil ikut proyek/GLB/render/STL (warna
   verteks ikut GLB; kasar/logam per-verteks tinggal di proyek+render).
10. **Timeline thumb-first + versioning lokal** (penutup). Timeline di atas
    tab Gerak adalah tampilan lain dari state Fase 5 — bukan sistem animasi
    kedua: track per objek/kamera (kamera di atas, maks 14 track tampil +
    catatan jujur sisanya), keyframe besar 44px digeser jempol (badan =
    delay, ujung kanan = durasi, snap 0,1 detik, pratinjau tengah keyframe
    saat geser, satu langkah urungkan per geseran, panah keyboard +
    Alt+panah), penggaris ketuk/geser untuk scrub dengan playhead, ketuk
    keyframe melompat ke awalnya, preset Fase 5 otomatis jadi keyframe,
    keyframe kamera dari framing kini (A) lalu framing berikutnya jadi B,
    keyframe pemicu manual bergaris putus dengan penjelasan delay.
    Versioning di panel Proyek yang ada (tab Objek, opt-in hanya Studio 3D):
    snapshot eksplisit bernama di store `versi` pada DB proyek yang sama
    (upgrade IndexedDB v1→v2, proyek lama utuh), pohon cabang dengan induk
    tercatat (nama induk dipertahankan sesudah induk dihapus), pulihkan,
    "Cabang dari sini" tanpa mengubah scene, hapus berkonfirmasi, batas
    jujur 30 versi dan total ±256 MB per studio dengan penolakan berpesan —
    versi lama tidak pernah dibuang otomatis. Pusat Privasi menyebut
    riwayat versi dan hapus-semua ikut membersihkannya.

## Keputusan D1–D4 — hasil

- **D1 urutan fase:** dijalankan sesuai urutan usulan riset (template+rasa
  dulu, timeline+versioning penutup). Tidak ada fase yang dilompati; gerbang
  probe tiap fase (GLB animasi/WebM, performa sculpt, chunk Spark) lolos
  dengan pengukuran, bukan estimasi.
- **D2 CSP Spark:** diterima sebagai pengecualian per-path halaman studio/
  viewer; chunk Spark lazy ±972 KB gzip hanya dimuat saat splat pertama
  masuk, homepage tetap nol chunk berat. CSP halaman lain tidak dilonggarkan.
- **D3 sculpt/paint:** masuk scope sebagai sculpt *ringan* berlabel batas
  (tanpa dyntopo/multires/voxel remesh), bukan mengejar Nomad; objek di atas
  120 ribu segitiga diminta direduksi dulu di tab Periksa.
- **D4 video:** WebM lokal diterima (maks 15 detik, ukuran panggung kini);
  MP4 tidak dijanjikan. GLB beranimasi tetap keluaran animasi standar.

## Pengukuran akhir (build lokal Fase 10, 831 halaman)

Chunk halaman studio (mentah / gzip-9), semuanya lazy di halaman ini saja:

| Chunk | Mentah | Gzip |
| --- | ---: | ---: |
| Studio3dTool (UI + logika) | 242.327 B | 77.506 B |
| studio-3d-engine | 112.519 B | 33.430 B |
| three.module | 640.061 B | 157.711 B |
| spark.module (hanya saat splat masuk) | 2.797.637 B | 971.991 B |
| sculta-worker + wasm (hanya boolean pertama) | 13.166 B + 1.702.671 B | 4.095 B + 699.231 B |
| proyek-panel (proyek + versi) | 11.928 B | 3.897 B |
| CSS Studio3dTool | 49.456 B | 7.152 B |

Homepage tidak merujuk chunk studio/engine/three/Spark/Sculta (diperiksa di
smoke Fase 10). Suite Node penuh: 2.978/2.978 pass (2970 + 8 tes Fase 10). Sensus overflow 390px penuh:
831 pemeriksaan, 0 meluber. Smoke CDP Fase 10 (geser keyframe mengubah delay, ujung mengubah
durasi, scrub, keyframe kamera, simpan/cabang/pulihkan/hapus versi, proyek
lama utuh, mobile sheet, EN, console error 0) hijau; screenshot di
`~/workspace/design-screenshots/studio-advanced/fase10/`.

## Batas jujur (tetap berlaku)

Bukan Blender/Nomad: tanpa rigging/skeletal authoring, shader graph, path
tracing, physics penuh, UV painting profesional, CAD presisi STEP/IGES,
dyntopo/multires. Karakter low-poly prosedural berpose, bukan rig. Teks 3D
huruf balok ekstrusi kode sendiri, bukan font tipografi. Gerak adalah
animasi transform objek utuh; timeline mengedit waktu state yang sama,
bukan kurva Bézier per properti. Splat hanya tampil/transform/opasitas,
bukan rekonstruksi foto. Paket presentasi tanpa viewer 3D langsung. iOS
Quick Look butuh USDZ yang tidak diekspor. Render/animasi/sculpt maksimum
tergantung GPU/memori perangkat. Proyek dan versi lokal bisa hilang bila
data browser dibersihkan — ekspor GLB cadangan permanen. Lisensi repo dan
bundle Sculta GPL-3.0-or-later tetap keputusan Aris yang ditunda
("lisensi menyusul"), dicatat di panel Batas studio.

## UNVERIFIED

Sentuhan nyata di perangkat fisik (geser keyframe jempol, pinch/gizmo,
sculpt stylus), Safari/Firefox (fullscreen iPhone, MediaRecorder WebM,
IndexedDB versi), performa sculpt/splat/boolean di HP kelas bawah, model
impor sangat besar, dan hasil Google indexing sesudah milestone berikutnya.
Smoke CDP memakai pointer mouse sebagai proksi sentuh di emulasi mobile.
