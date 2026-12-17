# Riset UI editor — pola aplikasi editor asli untuk studio free-toolkits

Diakses 2026-12-17. Pemicu: perintah Aris 2026-12-17 — "jika editor maka
harus seperti aplikasi editor asli, susunan layout dan sebagainya, jika
ditaruh di main content, maka jika perlu ada opsi full screen agar mudah
digunakan". Aturan tetapnya dicatat di `AGENTS.md`; dokumen ini bukti
riset kelas produknya sebelum layout diubah.

## Exemplar yang dibaca

- **Photopea — Workspace** (photopea.com/learn/workspace): toolbar alat di
  kiri (satu alat aktif), sidebar panel di kanan (Layers, History, …),
  area kerja di tengah, menu atas + baris parameter alat aktif di bawahnya.
- **Figma — Navigate Design files** (help.figma.com): empat area — toolbar,
  sidebar kiri (pages/layers/assets), kanvas tengah, sidebar kanan
  properties yang berubah mengikuti seleksi; zoom di top bar; panel bisa
  dilipat untuk memaksimalkan kanvas; shortcut satu huruf per alat (V, F, R,
  O, T, H).
- **Xnapper** (xnapper.com/blog/annotate-screenshot + ulasan ScreenOtter/
  Dave Swift, Des 2026): screenshot langsung tampil sudah terbingkai di
  latar (bukan editor kosong), alat anotasi di atas, panel Appearance di
  kanan, zoom + fit di bottom bar, salin/unduh sebagai aksi akhir yang
  selalu terlihat, preset rasio sosial.
- **OpenRefine** (dokumentasi antarmuka proyek): top bar nama proyek +
  Open/Export, pane kiri Facet/Filter dan Undo/Redo (riwayat transformasi),
  grid data dominan di tengah dengan menu per kolom, hitungan baris sebagai
  pemeriksaan kewarasan yang selalu terlihat, paginasi pratinjau.

## Pola diadopsi (dengan alasan)

1. **Kanvas/stage dominan di tengah, bukan form bertumpuk.** Semua exemplar
   menaruh karya di tengah dan kontrol di sekelilingnya. Diadopsi untuk
   keempat studio; CSV stage-nya grid data (ala OpenRefine), bukan kanvas.
2. **Rail alat vertikal di kiri** (Photopea/Figma): satu alat aktif,
   ikon + label kecil, shortcut satu huruf. Photo Editor: tambah layer;
   Screenshot: alat anotasi; Social: ukuran platform; CSV: aksi bersih.
3. **Inspector properties di kanan, kontekstual** (Figma): panel mengikuti
   seleksi/mode — penyesuaian, layer terpilih, anotasi, profil kolom.
4. **Panel layer/objek terpisah** (Photopea/Figma) di Photo Editor;
   daftar ukuran/ZIP berperan sama di Social Image Maker.
5. **Top bar aplikasi**: nama dokumen/studio, aksi berkas, undo/redo,
   zoom −/%/+/fit, fullscreen, ekspor sebagai aksi primer yang selalu
   terlihat (Xnapper: salin/unduh tidak pernah terkubur).
6. **Status bar bawah**: status proses, dimensi/hitungan, zoom, petunjuk
   shortcut — hitungan baris OpenRefine dan zoom Xnapper digabung.
7. **Fullscreen workspace** karena editor hidup di main content halaman
   tool (lebar bacaan): Fullscreen API, fallback mode expanded
   sepenuh viewport bila API tidak ada/ditolak (mis. iPhone Safari),
   Esc keluar. Ini adaptasi kita — exemplar desktop tidak membutuhkannya.
8. **Mobile: bottom tool bar + sheet** (pola aplikasi editor mobile):
   stage tetap terlihat, panel naik sebagai sheet dari bawah dengan target
   sentuh ≥52px dan jempol menjangkau aksi primer; bukan panel desktop
   yang ditumpuk vertikal sampai stage tenggelam.
9. **Mulai dari karya contoh yang hidup** (Xnapper): keadaan awal sudah
   terbingkai/terisi contoh sehingga aksi pertama jelas tanpa unggah.

## Pola ditolak (dengan alasan)

- **Menu bar bertingkat File/Edit/… ala desktop** (Photopea): hover dan
  kedalaman menu buruk di sentuh; aksi penting harus terlihat langsung.
- **Panel melayang yang bisa diseret bebas**: presisi pointer, sulit di
  mobile, dan mengaburkan hierarki untuk pengguna pertama.
- **Kanvas tak berhingga + pan bebas** (Figma): karya kita berukuran
  dokumen tetap (foto, ukuran platform, screenshot, tabel); zoom + fit
  cukup, pan bebas menambah kebingungan.
- **Akun, cloud save, kolaborasi, template marketplace** (Canva/Figma):
  melanggar zero-upload/tanpa akun; tidak ada backend.
- **Shortcut tanpa label terlihat**: shortcut hanya pelengkap; setiap aksi
  tetap punya tombol berlabel Bahasa Indonesia.
- **Bahasa Inggris untuk istilah panel**: label panel Bahasa Indonesia
  (Layer, Sesuaikan, Ekspor); istilah yang sudah baku (undo/redo, zoom)
  boleh tetap.

## Penerapan per studio (2026-12-17)

- **Photo Editor**: rail tambah-layer | stage kanvas checkerboard +
  options bar (undo/redo/putar/balik/tahan-banding) | inspector
  Sesuaikan + Layer + Layer terpilih; ekspor di top bar stage.
- **Social Image Maker**: rail ukuran platform | stage pratinjau +
  safe-area | inspector Desain (foto/teks/logo) + ZIP; ekspor selalu
  terlihat di bawah stage/top bar.
- **Screenshot Studio**: rail alat anotasi | stage screenshot terbingkai |
  inspector Latar + Bingkai + Anotasi; salin/unduh di top bar stage.
- **CSV Studio**: rail aksi bersih | stage grid data dominan + grafik |
  inspector Profil kolom + Ekspor; hitungan baris di status bar.

Bukti sesudah: screenshot desktop + mobile + fullscreen di
`~/workspace/design-screenshots/editor-grade-20261217/`, census overflow
390px, suite penuh hijau. Belum terverifikasi: perangkat asli (sentuh
seret layer/anotasi, cubit), Safari/Firefox, fullscreen iPhone (fallback
expanded yang dipakai di sana).
