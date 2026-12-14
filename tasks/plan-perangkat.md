# Plan — Fase 4 Ekspansi: Kategori 16 Tes Perangkat & Ketik

Spek: docs/concepts/kategori-16-tes-perangkat-ketik/spec.md ·
Delta + verifikasi perencanaan:
docs/plans/16-tes-perangkat-ketik.md · Todo:
tasks/todo-perangkat.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 4 =
Kategori 16 (10 tool), sesudah Fase 1 (Kategori 13) + Fase 2
(Kategori 14) + Fase 3 (Kategori 15) selesai lokal di `82ea8f0`.
Arsitektur (spec §3 + delta D-5): **10/10 JavaScript murni + API
platform, nol modul Wasm baru, nol dependensi baru**. Fondasi
bersama tipis `src/lib/perangkat/` (kartu hasil PNG templat
bersama aksen per tool, riwayat sesi lokal, keadaan
izin/perangkat terdesain, label privasi, probe kapabilitas)
dibangun di PER-2 setipis kebutuhan tool pertama lalu
ditumbuhkan hanya oleh kebutuhan nyata (ponytail). Dataset kata
typing kurasi tangan di `src/data/` (delta D-3.1/D-6).

Aturan mengikat semua sprint: 100% client-side, zero-upload,
zero backend, CSP tidak berubah, 0 request eksternal;
**getUserMedia hanya dari gestur eksplisit, 0 saat load
(smoke-proven)**, pratinjau lokal tanpa rekam/upload (tanpa
`MediaRecorder` di mic/webcam), trek dihentikan saat
Berhenti/navigasi SPA/halaman tersembunyi lama sesuai label UI
(delta D-4); **kejujuran pengukuran** — polling/refresh/reaksi
dilabeli estimasi + metode, tanpa persentil karangan, data tak
diekspos browser dinyatakan "tidak dilaporkan browser" (delta
D-7); **probe, jangan tebak** — fitur tampil hanya bila API ada,
selain itu keadaan terdesain; ATURAN PEMILIK 1 — interaktif &
animatif per konsep spec §2 (keyboard visual menyala + heatmap,
aliran kata, arena warna/klik, pola layar penuh, waveform
bernapas, pratinjau + overlay readout, panel kanal, diagram
controller; form statis = gagal DoD); ATURAN PEMILIK 2 — mobile
UX dirancang (sentuh ≥44px termasuk chip, primer ≥52px zona ibu
jari, nyalakan kamera/mic ≥64px, gesture beralternatif
non-gesture, label desktop-first jujur + mode sentuh terlabel
untuk keyboard/mouse/gamepad, keadaan gagal kelas satu);
screenshot desktop + mobile keadaan terisi diperiksa mata
sebelum commit; sentuh/primer terukur rendered; CSS elemen JS
root-anchored `:global`; FAQ 5 tampil = schema persis;
keywords = tags identik per tool baru; beranda/katalog 0-Wasm
baru dan 0 chunk kategori ini; commit lokal Bahasa Indonesia
per unit terverifikasi, push + deploy per milestone atas
persetujuan Aris.

Keputusan pemilik spec §7 diambil sesuai rekomendasi (delegasi
"kerjakan semua", delta D-3, dapat diarahkan ulang): dataset
typing kurasi tangan ±200–400 kata lisensi bersih tercatat;
kartu hasil templat bersama aksen per tool (tanpa wajah/suara);
label desktop-first jujur; `tes-webcam` TANPA tombol foto v1;
tanpa persentil karangan; mode angka + tanda baca typing di v1.

Basis hitungan (terverifikasi PER-1 2026-12-13): 212 tool /
16 kategori / sitemap 229 loc / build 230 halaman. Target akhir
Fase 4: **222 tool, 17 kategori, sitemap 240 loc (222 + 17 + 1),
build 241 halaman (240 + 404)**. Shell kategori mendarat bersama
tool pertama PER-2 (kategori 17 sejak PER-2). Census responsive
= halaman build × 3 lebar (360/390/768), dihitung ulang dari
keluaran audit tiap sprint (akhir 241 × 3 = 723 cek).

Catatan lingkungan: build ±23 menit, satu build sekali jalan,
tidak pernah dua build bersamaan; toolchain PATH + `GOTMPDIR`
pola fase sebelumnya; `astro build` gerbangnya (`astro check`
hang di VM ini); verifikasi EXIT + isi `dist/` tiap build.

## Perencanaan PER-1 (selesai 2026-12-13)

Delta doc + plan + todo ini; audit slug/gradien programatik
(212 registry/16 kategori, 10 slug nol tabrakan, categories.ts
239 kemunculan/229 pasangan unik, gradien kategori
`#0891b2 → #7c3aed` + 10 pasangan per-tool usulan delta D-9
bebas tabrakan dua arah); verifikasi platform Fase 1 nyata di
kode (faqJsonLd, skema faq/tags/seoTitle, CSP connect-src
'self'); keputusan spec §7 dicatat delta D-3; kontrak privasi
delta D-4, dataset delta D-6, kejujuran delta D-7, SEO delta
D-8; register UNVERIFIED U1–U8 spec §6 dibawa utuh dengan cara
verifikasi per butir. Tanpa kode produk, tanpa install, tanpa
push/deploy.

## Sprint PER-2 — Fondasi bersama + shell kategori + tes-keyboard

Fondasi `src/lib/perangkat/` setipis kebutuhan tool pertama
(delta D-5): kartu hasil PNG 1200×630 templat bersama (gradien
kategori, skor besar, tanggal, arc.ai.id, aksen per tool) +
unduh primer ≥52px + salin ringkasan ≥44px; riwayat sesi lokal
`free.<slug>.history.v1` maks. 20 + hapus dari UI; keadaan
izin/perangkat terdesain + label privasi (dipakai penuh PER-6,
rangkanya lahir di sini hanya bila keyboard membutuhkannya —
ponytail); probe kapabilitas. Shell kategori: "Tes Perangkat &
Ketik", slug `tes-perangkat-ketik`, gradien `#0891b2 → #7c3aed`,
CATEGORY_INTROS spec §3.C. `tes-keyboard` (spec §2.1): keyboard
visual panggung layout Full-size/TKL/60%/Laptop chip ≥44px,
tombol fisik menyala animasi tekan + glow lalu menetap "sudah
teruji", ditahan berdenyut; panel hidup tombol terakhir
(code + key + keyCode legacy berlabel), cincin progres x/total,
daftar belum teruji menyusut, penghitung per tombol; mode
heatmap frekuensi; dugaan chatter berambang dinyatakan (bukan
vonis, U4); Reset ≥52px; tombol OS/firmware dilabeli "tidak
dapat diuji dari browser", NKRO hanya indikasi "tekan bersamaan
terbaca: N". Mobile desktop-first berlabel jujur + mode ketuk
visual terlabel "bukan pengujian keyboard fisik"; keyboard
Bluetooth bekerja penuh. Kartu hasil keyboard mini + riwayat
tanggal/x-y/layout. Registry (seoTitle/H1/meta spec §2.1,
keywords = tags identik, FAQ 5), glyph + gradien
`#0891b2 → #2563eb` ter-audit, tautan ke tool sekategori
menyusul sprint pemiliknya tanpa tautan mati.
Aritmetika akhir sprint: 213/17/231/232, census 696.

## Sprint PER-3 — typing-test (dataset kurasi sendiri)

Dataset dulu, tool sesudahnya (delta D-3.1/D-6, U7): kurasi
tangan ±200–400 kata Bahasa Indonesia paling umum huruf kecil
tanpa tanda baca, **lisensi bersih** — tidak menyalin daftar
incumbent/korpus mana pun; metode + tanggal + jumlah kata +
pernyataan lisensi dicatat di berkas dataset `src/data/` +
catatan kurasi repo, siap direview Aris; validasi programatik
(jumlah dalam rentang, tanpa duplikat, a–z saja). `typing-test`
(spec §2.8): aliran kata panggung tiga baris mengalir mengikuti
kursor, huruf benar berubah warna, salah merah bergoyang halus,
kursor berkedip, kata aktif tersorot; WPM + akurasi hidup +
grafik WPM per detik langsung + bilah waktu menyusut; durasi
chip 15/30/60/120 detik ≥44px; mode kata umum (bawaan) + tanda
baca & huruf besar + angka (v1, delta D-3.6, skor terpisah per
mode/durasi); mulai pada ketikan pertama, Ulang ≥52px + pintasan
dinyatakan tak bentrok aksesibilitas; hasil beranimasi WPM
besar + akurasi + konsistensi + kata benar/salah + heatmap
keyboard mini huruf tersering salah + grafik sesi. Definisi WPM
dinyatakan di halaman ((karakter benar ÷ 5) ÷ menit, spasi
dihitung/tidak eksplisit); tanpa sertifikat resmi diklaim,
tanpa angka konteks WPM-admin kecuali bersumber (U5). Mobile
berlabel: keyboard layar sah, skor tak sebanding, autocorrect
dimatikan atribut input + diingatkan, dua baris kata, WPM hidup
di atas keyboard layar (viewport visual, U6), riwayat sentuh vs
fisik terpisah. Kartu hasil shareable + riwayat kemajuan +
terbaik pribadi. Registry spec §2.8 (slug Inggris disengaja,
`tes-mengetik` ditangkap keywords/tags/FAQ), glyph + gradien
`#0e7490 → #7c3aed`, tautan dua arah tes-keyboard.
Aritmetika: 214/17/232/233, census 699.

## Sprint PER-4 — tes-reaksi + tes-mouse

Arena skor shareable memakai fondasi kartu/riwayat PER-2.
`tes-reaksi` (spec §2.7): arena warna memenuhi workspace —
mulai → merah "tunggu hijau…" jeda acak 1–4 detik tak tertebak →
hijau "KLIK!" → hasil ms besar animasi hitung; terlalu awal =
keadaan terdesain mulai ulang satu ketuk; ms percobaan +
terbaik + rata-rata + grafik batang sesi tumbuh; sesi skor =
rata-rata 5 percobaan; mode klik mouse/ketuk sentuh/spasi
terpisah riwayat terpisah dinyatakan; caveat latensi perangkat
tampil (kamu + perangkatmu, delta D-7); konteks "rata-rata
manusia" hanya bila bersumber (U5). Mobile-valid penuh arena
sebesar layar. `tes-mouse` (spec §2.2): arena klik raksasa
(min. 320px desktop/55vh mobile) ripple titik klik + penghitung
berdenyut, durasi chip 1/5/10/30/60 detik ≥44px, hitung mundur
melingkar + CPS hidup + grafik CPS per detik langsung; panel
diagram mouse menyala per tombol (kiri/kanan/tengah/samping 4/5
bila terbaca), roda gulir atas/bawah penghitung notch, dugaan
double-click berambang dinyatakan + daftar kejadian (U4); mode
polling area gerak melingkar, readout Hz meter animasi +
**label estimasi metode** (event browser, coalescing,
`getCoalescedEvents()` probe U2 — tidak pernah "terverifikasi");
klik kanan arena tanpa menu konteks selama tes (dinyatakan,
dicegah hanya di arena). Mobile desktop-first: CPS sentuh
terlabel tak sebanding, polling disembunyikan di sentuh murni
berpenjelasan. Hasil CPS besar + grafik + peringkat deskriptif
"perkiraan kasar" (tanpa persentil), kartu PNG, riwayat per
durasi + terbaik. Registry spec §2.7/§2.2, glyph + gradien
`#06b6d4 → #dc2626` / `#0284c7 → #9333ea`, tautan dua arah
antar-saudara + tes-keyboard/typing-test.
Aritmetika: 216/17/234/235, census 705.

## Sprint PER-5 — tes-layar + tes-refresh-rate

Pasangan layar. `tes-layar` (spec §2.5): panggung pola —
pratinjau besar + chip pola ≥44px (Putih, Hitam, Merah, Hijau,
Biru, Abu 50%, Gradien halus, Papan catur halus, Garis teks
kecil) + primer "Mulai layar penuh" ≥52px; layar penuh
ketuk/klik/spasi pola berikutnya, geser sebelumnya, Esc keluar,
penanda pola memudar 2 detik, penghitung x/9; satu baris "yang
dicari di pola ini" sebelum masuk + overlay dapat dipanggil;
mode tandai temuan denah layar mini ketuk posisi perkiraan →
penanda sesi + kartu hasil catatan garansi (dilabeli perkiraan
ketukan, bukan deteksi otomatis — browser tak melihat piksel
fisik; perbaikan dead pixel tidak dijanjikan). Fullscreen dari
gestur; Wake Lock probe; fallback viewport penuh berlabel jujur
bila fullscreen absen/ditolak (U2 iOS) + pengingat kecerahan/
redup otomatis. Mobile-valid penuh ketuk ibu jari.
`tes-refresh-rate` (spec §2.6): Hz besar hidup + meter animasi +
grafik riwayat interval frame (lonjakan = frame drop terlihat);
bola/kotak meluncur jejak bayangan ghosting + teks berjalan;
simulasi banding 30/60/120 fps berdampingan **dilabeli
simulasi**; pengukuran otomatis tanpa izin dinyatakan ("gerakkan
jendela ke monitor yang ingin diuji"), hasil median + sebaran
min–maks stabil, outlier tab-tidak-aktif dibuang
(`visibilitychange` menjeda); caveat wajib: laju frame yang
diserahkan browser, bukan EDID/panel, sub-Hz tidak diklaim;
panduan pemulihan terbaca 60 padahal 144 (teks umum); mobile
catatan refresh adaptif LTPO "refresh yang sedang aktif" (U8).
Kartu hasil + riwayat sebelum/sesudah ubah pengaturan.
Registry spec §2.5/§2.6, glyph + gradien `#0891b2 → #db2777` /
`#0284c7 → #4f46e5`, tautan dua arah + tes-reaksi/tes-mouse.
Aritmetika: 218/17/236/237, census 711.

## Sprint PER-6 — tes-mic + tes-webcam (pasangan izin perangkat)

Disiplin privasi delta D-4 diuji paling keras di sini:
getUserMedia hanya dari gestur eksplisit, **0 saat load
smoke-proven**, pratinjau lokal tanpa rekam/upload (tanpa
MediaRecorder/Blob rekaman/unduhan media), label "Pratinjau
lokal — tidak direkam, tidak dikirim" tetap terlihat, trek
berhenti saat Berhenti/navigasi SPA/halaman tersembunyi lama
sesuai label UI, CSP utuh 0 request eksternal. `tes-mic`
(spec §2.3): kartu penjelasan + "Nyalakan mic" ≥64px + janji
privasi; waveform canvas selebar workspace bernapas gradien
kategori, meter level zona hijau–kuning–merah + peak tertahan,
dBFS hidup + peak sesi, indikator clipping, noise floor saat
diam; pemilih perangkat chip/kartu ≥44px sesudah izin (label
absen = dinyatakan, U2), ganti tanpa muat ulang; diagnosis
berambang dinyatakan (terdeteksi/terlalu pelan/clipping/bising)
+ saran konkret; constraint pemrosesan browser dinyatakan
(level sesudah pemrosesan); Berhenti ≥52px; **tanpa tombol
rekam** — tautan screen-webcam-recorder. Mobile-valid penuh,
pemilih vertikal, batas pilihan perangkat mobile dinyatakan.
`tes-webcam` (spec §2.4): kartu penjelasan + "Nyalakan kamera"
≥64px; pratinjau video besar rasio trek, mirror dapat dimatikan
(bawaan mirror berlabel), overlay readout hidup resolusi aktual
`track.getSettings()` + fps terukur metode berlabel
(`requestVideoFrameCallback` probe, fallback rAF, U2; kosong =
"tidak dilaporkan browser") + nama perangkat; kisi
rule-of-thirds; indikator terang/gelap luminansi perkiraan
berlabel + saran cahaya; pemilih kamera kartu ≥44px
(depan/belakang HP, eksternal desktop); chip permintaan
480p/720p/1080p/maksimal dengan readout diminta vs diberikan
(selisihnya diagnosisnya); Berhenti ≥52px; **tanpa tombol foto/
rekam v1** (delta D-3.4); fullscreen pratinjau hanya bila API
ada (probe, absen = tombol tidak tampil). Kartu hasil webcam
**tanpa gambar wajah** (angka + gradien saja); riwayat angka
saja, tidak pernah audio/gambar. Keadaan izin ditolak/perangkat
tidak ada/dipakai aplikasi lain terdesain + langkah membuka
izin per browser teks umum. Registry spec §2.3/§2.4, glyph +
gradien `#06b6d4 → #059669` / `#155e75 → #6d28d9`, tautan
tes-mic↔tes-webcam + recorder/scanner (tautan balik PER-8).
Aritmetika: 220/17/238/239, census 717.

## Sprint PER-7 — tes-speaker + tes-gamepad

`tes-speaker` (spec §2.9): dua panel kanal besar KIRI/KANAN
menyala beranimasi saat kanal berbunyi; "Kiri saja"/"Kanan
saja"/"Tengah" ≥52px nada/ucapan penanda; tandai terdengar/
tidak per kanal + pertanyaan terpandu "bunyi datang dari sisi
mana?" → diagnosis visual tertukar/mati sebelah; sweep terpandu
20 Hz→20 kHz log penunjuk frekuensi besar bergerak + tombol
"sudah tidak terdengar" mencatat titik dengar, hasil rentang
terdengar sesi berlabel bukan tes pendengaran medis; slider
volume mulai rendah + peringatan (gain awal rendah warisan tone
generator); AudioContext hanya dari gestur; kemungkinan mono
browser/OS (aksesibilitas mono, Bluetooth panggilan) dinyatakan;
`StereoPannerNode` probe + fallback ChannelMerger bila perlu
(U2); batas tone-noise-generator ditegakkan (tanpa noise/
binaural/ekspor WAV, tautan jelas). Mobile berlabel: speaker HP
mono terbatas, headphone dianjurkan di muka. `tes-gamepad`
(spec §2.10): diagram controller SVG hidup tombol menyala, dua
lingkaran sumbu stik titik real-time + jejak, batang trigger
analog, readout sumbu −1…1; deteksi drift terpandu lepas stik
3 detik → simpangan diam + vonis berambang panduan dinyatakan
(U4, bukan standar pabrik); keadaan menunggu terdesain
"sambungkan lalu tekan tombol apa pun" animasi menunggu;
pemilih multi-controller; uji getaran ≥52px hanya bila
`vibrationActuator` ada (probe); nama/ID apa adanya; pemetaan
standard berlabel, non-standar indeks mentah berlabel jujur;
deadzone tidak diatur di sini dinyatakan. Mobile desktop-first
berlabel; tanpa controller diagram pratinjau berlabel "belum
ada controller terdeteksi" + cara menyambungkan (dukungan
mobile/Safari/Firefox U2). Kartu hasil diagram + angka drift
bukti penjual; riwayat per nama perangkat. Registry spec
§2.9/§2.10, glyph + gradien `#0891b2 → #d97706` /
`#164e63 → #a21caf`, tautan tes-mic/tone-generator +
tes-keyboard/tes-mouse/tes-reaksi.
Aritmetika: 222/17/240/241, census 723.

## Sprint PER-8 — Integrasi akhir Fase 4

FAQ 5 × 10 tool lengkap tampil = schema = registry (audit
programatik), audit gradien 10 pasangan per-tool + kategori nol
tabrakan dua arah terhadap categories.ts akhir, glyph 10/10
unik, internal linking menyeluruh (antar-saudara spec §2 +
tautan tertunda sprint awal + **tautan balik** dari
tone-noise-generator → tes-speaker, screen-webcam-recorder →
tes-mic/tes-webcam, qr-barcode-scanner → tes-webcam — satu
baris per halaman lama), halaman kategori tepat 10 kartu +
beranda/katalog, sitemap/llms.txt terverifikasi dari registry
(222 tool + seksi Tes Perangkat & Ketik), asersi nol tautan mati
seluruh dist, pencarian dua jalur posisi 0 kueri representatif
10 tool, census 723 + regresi + aritmetika akhir
222/17/240/241 dari dist, 0 request eksternal + CSP diff nol +
chunk lazy terukur + beranda/katalog 0 chunk kategori & 0 wasm
baru, smoke privasi ulang (0 getUserMedia saat load mic/webcam,
trek berhenti Berhenti/SPA/sembunyi-sesuai-label, tanpa
MediaRecorder), screenshot review 10 tool keadaan terisi +
keadaan gagal desktop + mobile, adendum delta doc (matriks
dukungan §4.A bertanggal dari temuan nyata, register UNVERIFIED
U1–U8 status akhir, kalibrasi ambang U4 tercatat). Milestone
siap push + deploy — eksekusi hanya atas persetujuan Aris
(approval card), bukan bagian sprint ini; verifikasi header
respons live sesudah deploy milestone.

**PER-8 selesai lokal 14 Desember 2026:** integrasi akhir
terverifikasi (audit gabungan `tests/perangkat-per8.test.mjs` +
smoke privasi `tests/perangkat-per8-smoke.mjs`, adendum
UNVERIFIED di docs/plans/16-tes-perangkat-ketik.md). Fase 4
siap milestone push + deploy atas persetujuan Aris; belum
di-push/deploy.
