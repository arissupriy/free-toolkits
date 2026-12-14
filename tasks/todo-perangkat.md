# Todo — Fase 4 Ekspansi: Kategori 16 Tes Perangkat & Ketik

Sumber konsep: docs/concepts/kategori-16-tes-perangkat-ketik/spec.md ·
Delta + verifikasi: docs/plans/16-tes-perangkat-ketik.md ·
Rencana: tasks/plan-perangkat.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 4 =
Kategori 16 (10 tool) sesudah Fase 1 + Fase 2 + Fase 3 selesai
lokal `82ea8f0`. Arsitektur: 10/10 JavaScript murni + API
platform, nol Wasm baru, nol dependensi baru; fondasi bersama
tipis src/lib/perangkat/ (kartu hasil templat bersama aksen per
tool, riwayat lokal, keadaan izin/perangkat, label privasi,
probe); dataset kata typing kurasi tangan lisensi bersih.
Aturan mengikat: zero-upload, CSP utuh, 0 request eksternal;
getUserMedia hanya gestur eksplisit, 0 saat load smoke-proven,
pratinjau lokal tanpa rekam/upload, trek berhenti saat
Berhenti/SPA/halaman tersembunyi lama sesuai label UI (delta
D-4); kejujuran pengukuran estimasi + metode, tanpa persentil
karangan (delta D-7); probe jangan tebak, keadaan gagal kelas
satu; interaktif & animatif per tool (form statis = gagal DoD);
mobile sentuh ≥44px, primer ≥52px terukur rendered (nyalakan
kamera/mic ≥64px), label desktop-first jujur, gesture
beralternatif, :global root-anchored untuk elemen JS; screenshot
desktop + mobile terisi sebelum commit; FAQ 5 tampil = schema
persis; keywords = tags identik; beranda/katalog 0-Wasm baru dan
0 chunk kategori. Keputusan spec §7 sesuai rekomendasi (delta
D-3): kurasi tangan, templat kartu bersama, label desktop-first,
webcam tanpa foto v1, tanpa persentil, mode angka+tanda baca
typing v1. Target akhir Fase 4: 222 tool / 17 kategori /
sitemap 240 / build 241 (basis 212/16/229/230; kategori 17 sejak
PER-2; census akhir 241 × 3 = 723).

Total: **51 item** (Perencanaan PER-1: 6 · PER-2: 7 · PER-3: 6 ·
PER-4: 6 · PER-5: 6 · PER-6: 7 · PER-7: 6 · PER-8: 7 — dihitung
programatik, header = hitungan aktual). Item perencanaan
dicentang karena selesai dan terverifikasi di tugas perencanaan
2026-12-13; seluruh 51 item dicentang sesudah verifikasi PER-8 (14 Desember 2026); Fase 4 selesai lokal, milestone push + deploy menunggu persetujuan Aris.

## Perencanaan PER-1 + verifikasi (2026-12-13)
- [x] Artefak perencanaan Fase 4: docs/plans/16-tes-perangkat-ketik.md (delta D-1..D-9, peta tool→sprint→API, register risiko R-1..R-12, UNVERIFIED U1–U8, aritmetika 222/17/240/241) + tasks/plan-perangkat.md + tasks/todo-perangkat.md (jumlah checkbox header = hitungan programatik ter-assert) — tanpa kode produk/package, tanpa install, tanpa push/deploy
- [x] Audit slug + gradien programatik: registry 212/16, 10 slug + nama kategori nol tabrakan, 3 tool tetangga batas §1.C terkonfirmasi ada; categories.ts 239 kemunculan/229 pasangan unik, gradien kategori #0891b2 → #7c3aed dan 10 pasangan per-tool usulan (delta D-9) bebas tabrakan dua arah + saling unik
- [x] Verifikasi platform Fase 1 nyata di kode: faqJsonLd() src/lib/seo.ts (tampil = schema), skema faq/tags/seoTitle src/content.config.ts, CSP connect-src 'self' blob: data: tidak diubah fase ini, sitemap basis tepat 229 loc — tanpa sprint platform
- [x] Keputusan pemilik spec §7 dicatat sesuai rekomendasi sebagai delta D-3 dapat diarahkan ulang: dataset typing kurasi tangan ±200–400 kata lisensi bersih (salin incumbent ditolak), kartu hasil templat bersama aksen per tool tanpa wajah/suara, label desktop-first jujur, tes-webcam tanpa tombol foto v1, tanpa persentil karangan, mode angka + tanda baca typing v1
- [x] Kontrak mengikat dirumuskan: privasi perangkat delta D-4 (gestur eksplisit, 0 getUserMedia saat load smoke-proven, tanpa MediaRecorder, trek berhenti Berhenti/SPA/sembunyi-sesuai-label), dataset delta D-6, kejujuran pengukuran delta D-7, SEO delta D-8 (seoTitle/H1/meta/FAQ 5, keywords = tags identik, tautan dua arah + tautan balik 3 tool live di PER-8)
- [x] Register UNVERIFIED U1–U8 spec §6 dibawa utuh dengan cara verifikasi per butir + prinsip probe-jangan-tebak; gerbang tiap sprint + catatan lingkungan (build ±23 menit, satu build sekali jalan, toolchain PATH+GOTMPDIR, astro build gerbang) tercatat

## Sprint PER-2 — Fondasi bersama + shell kategori + tes-keyboard
- [x] Fondasi src/lib/perangkat/ setipis kebutuhan tool pertama: kartu hasil PNG 1200×630 templat bersama aksen per tool + unduh primer ≥52px + salin ringkasan ≥44px, riwayat free.<slug>.history.v1 maks. 20 + hapus UI, probe kapabilitas (keadaan izin/perangkat + label privasi hanya sejauh kebutuhan nyata — ponytail)
- [x] Shell kategori "Tes Perangkat & Ketik" slug tes-perangkat-ketik gradien #0891b2 → #7c3aed + CATEGORY_INTROS spec §3.C; kategori 17 sejak sprint ini
- [x] tes-keyboard panggung: keyboard visual layout Full-size/TKL/60%/Laptop chip ≥44px, tombol fisik menyala animasi tekan + glow lalu menetap teruji, ditahan berdenyut, panel hidup code/key/keyCode-legacy + cincin progres x/total + belum teruji menyusut + penghitung per tombol
- [x] Mode heatmap frekuensi + dugaan chatter berambang dinyatakan (bukan vonis) + Reset ≥52px + tombol OS dilabeli tak teruji dari browser + NKRO hanya indikasi "tekan bersamaan terbaca: N"; code tak terpetakan tampil mentah berlabel (U3)
- [x] Mobile desktop-first berlabel jujur + mode ketuk visual terlabel bukan pengujian fisik; keyboard Bluetooth penuh; kartu hasil keyboard mini + riwayat tanggal/x-y/layout
- [x] Registry spec §2.1 (seoTitle/H1/meta, keywords = tags identik, FAQ 5, howTo) + glyph + gradien #0891b2 → #2563eb; tautan sekategori menyusul tanpa tautan mati
- [x] Gerbang sprint: unit pemetaan code/chatter/riwayat/kartu hijau, smoke + screenshot desktop+mobile terisi diperiksa mata, sentuh ≥44/primer ≥52 terukur rendered, :global elemen JS, regresi hijau, census 696, aritmetika dist 213/17/231/232, pencarian dua jalur posisi 0, nol tautan mati, beranda/katalog 0 chunk kategori & 0 wasm baru, CSP diff nol; commit lokal Indonesia

## Sprint PER-3 — typing-test (dataset kurasi sendiri)
- [x] Dataset kurasi tangan ±200–400 kata Indonesia huruf kecil di src/data/ + catatan provenans (metode, tanggal, jumlah, lisensi bersih, tanpa salin incumbent) siap review Aris (U7); validasi programatik jumlah/duplikat/a–z
- [x] typing-test panggung aliran kata tiga baris mengalir + kursor berkedip + huruf benar/salah beranimasi + kata aktif tersorot; WPM + akurasi hidup + grafik WPM per detik + bilah waktu; durasi chip 15/30/60/120 ≥44px; mulai ketikan pertama, Ulang ≥52px + pintasan tak bentrok aksesibilitas
- [x] Mode kata umum + tanda baca & huruf besar + angka v1 dari dataset sama, skor terpisah per mode/durasi; definisi WPM dinyatakan di halaman (spasi eksplisit), antar-situs tak sebanding dinyatakan, tanpa sertifikat/angka konteks tak bersumber (U5)
- [x] Hasil beranimasi WPM + akurasi + konsistensi + kata benar/salah + heatmap keyboard mini huruf tersering salah + grafik sesi; kartu hasil shareable + riwayat kemajuan/terbaik pribadi
- [x] Mobile berlabel skor tak sebanding, autocorrect dimatikan atribut + diingatkan, dua baris, WPM hidup di atas keyboard layar (viewport visual U6), riwayat sentuh vs fisik terpisah; registry spec §2.8 + glyph + gradien #0e7490 → #7c3aed + tautan dua arah tes-keyboard
- [x] Gerbang sprint: unit WPM/dataset hijau, smoke + screenshot desktop+mobile terisi, sentuh/primer terukur, regresi hijau, census 699, aritmetika 214/17/232/233, pencarian posisi 0 dua jalur, nol tautan mati, 0 chunk kategori di beranda/katalog, 0 dependensi/Wasm baru; commit lokal Indonesia

## Sprint PER-4 — tes-reaksi + tes-mouse
- [x] tes-reaksi arena warna penuh: mulai → merah tunggu jeda acak 1–4 detik → hijau KLIK → ms besar animasi; terlalu awal keadaan terdesain; ms/terbaik/rata-rata + grafik batang sesi; skor rata-rata 5; mode mouse/sentuh/spasi riwayat terpisah; caveat latensi perangkat tampil; konteks manusia hanya bersumber (U5); kartu + riwayat per mode
- [x] tes-mouse arena klik raksasa ripple + penghitung berdenyut + durasi chip 1/5/10/30/60 ≥44px + hitung mundur melingkar + CPS hidup + grafik CPS per detik langsung; klik kanan arena tanpa menu konteks dinyatakan
- [x] Panel diagram mouse menyala per tombol + roda gulir penghitung notch + dugaan double-click berambang dinyatakan + daftar kejadian (U4)
- [x] Mode polling area gerak melingkar + meter Hz animasi + label estimasi metode event browser (getCoalescedEvents probe U2, tak pernah "terverifikasi"); mobile desktop-first CPS sentuh terlabel, polling disembunyikan sentuh murni berpenjelasan; hasil CPS + peringkat "perkiraan kasar" tanpa persentil + kartu + riwayat per durasi
- [x] Registry spec §2.7/§2.2 (seoTitle/H1/meta, keywords = tags, FAQ 5) + glyph + gradien #06b6d4 → #dc2626 / #0284c7 → #9333ea + tautan dua arah antar-saudara/keyboard/typing
- [x] Gerbang sprint: unit statistik reaksi/CPS/double-click/polling hijau, smoke + screenshot desktop+mobile terisi, sentuh/primer terukur, regresi hijau, census 705, aritmetika 216/17/234/235, pencarian posisi 0 dua jalur, nol tautan mati, 0 chunk kategori beranda/katalog; commit lokal Indonesia

## Sprint PER-5 — tes-layar + tes-refresh-rate
- [x] tes-layar panggung pola: pratinjau + chip 9 pola ≥44px + primer Mulai layar penuh ≥52px; layar penuh ketuk/klik/spasi berikutnya, geser sebelumnya, Esc keluar, penanda memudar 2 detik, x/9; baris "yang dicari" + overlay dapat dipanggil
- [x] Mode tandai temuan denah mini ketuk posisi perkiraan + kartu hasil catatan garansi berlabel perkiraan (bukan deteksi otomatis, perbaikan tak dijanjikan); Fullscreen gestur + Wake Lock probe + fallback viewport penuh berlabel jujur + pengingat kecerahan (U2)
- [x] tes-refresh-rate: Hz besar hidup + meter + grafik interval frame + bola jejak ghosting + teks berjalan + simulasi 30/60/120 berlabel simulasi; pengukuran otomatis dinyatakan, median + sebaran, outlier tab-tidak-aktif dibuang
- [x] Caveat refresh tampil (laju frame browser, bukan EDID, sub-Hz tak diklaim) + panduan terbaca 60 padahal 144 + catatan LTPO mobile "refresh yang sedang aktif" (U8); kartu hasil + riwayat sebelum/sesudah pengaturan
- [x] Registry spec §2.5/§2.6 + glyph + gradien #0891b2 → #db2777 / #0284c7 → #4f46e5 + tautan dua arah + reaksi/mouse; mobile-valid penuh kedua tool
- [x] Gerbang sprint: unit statistik interval frame hijau, smoke + screenshot desktop+mobile terisi (termasuk fallback fullscreen), sentuh/primer terukur, regresi hijau, census 711, aritmetika 218/17/236/237, pencarian posisi 0 dua jalur, nol tautan mati, 0 chunk kategori beranda/katalog; commit lokal Indonesia

## Sprint PER-6 — tes-mic + tes-webcam (pasangan izin perangkat)
- [x] Kontrak privasi delta D-4 terbukti smoke: getUserMedia hanya klik tombol mulai ≥64px, 0 saat load, label pratinjau lokal tetap terlihat, tanpa MediaRecorder/Blob rekaman/unduhan media di kedua tool, CSP utuh 0 request eksternal
- [x] Siklus hidup trek: berhenti saat Berhenti ≥52px + navigasi SPA + halaman tersembunyi lama sesuai label UI persis; AudioContext mengikuti; keadaan izin ditolak/perangkat tidak ada/dipakai aplikasi lain terdesain + langkah membuka izin
- [x] tes-mic: waveform canvas bernapas + meter zona + peak tertahan + dBFS hidup/peak sesi + clipping + noise floor; pemilih perangkat ≥44px sesudah izin (label absen dinyatakan U2) ganti tanpa muat ulang; diagnosis berambang + saran; constraint pemrosesan dinyatakan; tanpa tombol rekam, tautan recorder
- [x] tes-webcam: pratinjau besar mirror dapat dimatikan berlabel + overlay resolusi aktual/fps metode berlabel/nama perangkat (kosong = tidak dilaporkan browser, rVFC probe U2) + kisi thirds + luminansi perkiraan berlabel; pemilih kamera ≥44px; chip 480p/720p/1080p/maksimal diminta vs diberikan; tanpa foto/rekam v1; fullscreen hanya bila API ada
- [x] Kartu hasil webcam tanpa gambar wajah + ringkasan mic/webcam; riwayat angka saja tak pernah audio/gambar; mobile-valid penuh kontrol zona ibu jari, batas pemilih perangkat mobile dinyatakan
- [x] Registry spec §2.3/§2.4 + glyph + gradien #06b6d4 → #059669 / #155e75 → #6d28d9 + tautan mic↔webcam/recorder/scanner (tautan balik PER-8)
- [x] Gerbang sprint: unit RMS→dBFS/zona level hijau, smoke privasi + screenshot desktop+mobile terisi dan keadaan izin-ditolak, sentuh/primer terukur, regresi hijau, census 717, aritmetika 220/17/238/239, pencarian posisi 0 dua jalur, nol tautan mati, 0 chunk kategori beranda/katalog; commit lokal Indonesia

## Sprint PER-7 — tes-speaker + tes-gamepad
- [x] tes-speaker panel KIRI/KANAN menyala beranimasi + tombol kanal ≥52px + tandai terdengar/tidak + pertanyaan sisi bunyi → diagnosis tertukar/mati sebelah; batas tone-noise-generator ditegakkan + tautan jelas
- [x] Sweep terpandu 20 Hz→20 kHz log + penunjuk bergerak + tombol sudah tidak terdengar + rentang sesi berlabel bukan medis; volume mulai rendah + peringatan; AudioContext dari gestur; mono browser/OS dinyatakan; StereoPannerNode probe/fallback (U2); mobile speaker mono berlabel headphone dianjurkan
- [x] tes-gamepad diagram SVG hidup tombol menyala + lingkaran sumbu stik titik + jejak + batang trigger + readout −1…1; keadaan menunggu terdesain tekan tombol apa pun; pemilih multi-controller; nama/ID apa adanya
- [x] Drift terpandu lepas stik 3 detik + simpangan diam vonis berambang panduan (U4); getaran ≥52px hanya bila vibrationActuator ada; pemetaan standard berlabel, non-standar indeks mentah; deadzone tak diatur dinyatakan; mobile desktop-first berlabel, tanpa controller pratinjau berlabel + cara sambung (U2)
- [x] Kartu hasil speaker diagnostik + gamepad diagram/angka drift; riwayat ringkas per perangkat; registry spec §2.9/§2.10 + glyph + gradien #0891b2 → #d97706 / #164e63 → #a21caf + tautan mic/tone/keyboard/mouse/reaksi
- [x] Gerbang sprint: unit drift/sweep hijau, smoke + screenshot desktop+mobile terisi dan keadaan tanpa-controller, sentuh/primer terukur, regresi hijau, census 723, aritmetika 222/17/240/241, pencarian posisi 0 dua jalur, nol tautan mati, 0 chunk kategori beranda/katalog; commit lokal Indonesia

## Sprint PER-8 — Integrasi akhir Fase 4
- [x] Audit programatik FAQ 5 × 10 tampil = schema = registry; gradien 10 per-tool + kategori nol tabrakan dua arah categories.ts akhir; glyph 10/10 unik; keywords = tags identik 10/10
- [x] Internal linking menyeluruh antar-saudara spec §2 + tautan tertunda + tautan balik tone-noise-generator → tes-speaker, screen-webcam-recorder → tes-mic/tes-webcam, qr-barcode-scanner → tes-webcam; halaman kategori tepat 10 kartu
- [x] Sitemap/llms.txt dari registry terverifikasi (222 tool + seksi kategori); asersi nol tautan mati seluruh dist; pencarian dua jalur posisi 0 kueri representatif 10 tool
- [x] Census 723 + regresi hijau + aritmetika akhir 222/17/240/241 dari dist; 0 request eksternal, CSP diff nol, chunk lazy terukur, beranda/katalog 0 chunk kategori & 0 wasm baru, 0 dependensi baru terbukti package.json
- [x] Smoke privasi ulang mic/webcam (0 getUserMedia saat load, trek berhenti Berhenti/SPA/sembunyi-sesuai-label, tanpa MediaRecorder) + screenshot review 10 tool terisi + keadaan gagal desktop + mobile diperiksa mata
- [x] Adendum docs/plans/16-tes-perangkat-ketik.md: matriks dukungan spec §4.A bertanggal temuan nyata, status UNVERIFIED U1–U8 akhir, kalibrasi ambang U4 tercatat — yang belum teruji perangkat nyata dinyatakan apa adanya
- [x] Milestone siap push + deploy atas persetujuan Aris (approval card, verifikasi header live sesudah deploy) — bukan dieksekusi sprint ini; commit lokal Indonesia integrasi
