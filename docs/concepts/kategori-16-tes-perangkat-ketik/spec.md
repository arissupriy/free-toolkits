# free-toolkits — Konsep Kategori 16: Tes Perangkat & Ketik (10 Tools)

**Status:** KONSEP SAJA — belum dibangun, belum ada slug/registry/komponen. Dokumen ini adalah
spesifikasi konsep yang siap di-review pemilik lalu dipecah menjadi plan/tugas
(`spec-driven-development` → `planning-and-task-breakdown`); implementasi UI nanti wajib lewat
`frontend-ui-engineering` + `impeccable`, tes lewat `test-driven-development` +
`browser-testing-with-devtools` (routing `AGENTS.md` repo).
**Tanggal konsep:** 12 Desember 2026.
**Sumber:** riset `~/workspace/research_notes/ide-tools-baru-20261212/report.md` — ruang lingkup
dokumen ini = usulan **K4. Tes Perangkat & Ketik** + butir **top-10 #10** (Tes Keyboard + Typing
Test Indonesia sebagai pembuka). Format mengikuti `docs/concepts/kategori-11/spec.md`.
**Perintah pemilik (Aris):** "buat semua konsep, dan pastikan semuanya SEO friendly, dan tidak
hanya form, tapi juga harus interaktif, UX yang cerdas" — dengan standar tetap verbatim:
*"anda harus benar-benar memikirkan setiap konsep pada setiap tools!!! interactive, rapi,
animatif, sesuai dengan tool..."*

Kategori ini adalah **etalase interaktif** free-toolkits: tidak ada satu pun tool di sini yang
berbentuk form. Setiap tool adalah arena/panggung hidup — keyboard visual yang menyala, arena
klik, waveform mikrofon yang bernapas, layar warna penuh, kata yang mengalir. Bila sebuah tool
kategori ini bisa digambarkan sebagai "input → tombol → teks hasil", konsepnya **gagal** dan
wajib didesain ulang sebelum dibangun.

**Kejujuran angka:** volume pencarian semua query di dokumen ini **UNVERIFIED** (riset sumber
tidak mengukur volume; peringkat memakai bukti kualitatif incumbent/gap). Dukungan API per
browser yang belum diuji di perangkat nyata ditandai **UNVERIFIED** di register §6 dan tidak
boleh dikutip sebagai fakta di UI/SEO.

---

## 1. Posisi Kategori, Prinsip & Fakta Terverifikasi

### A. Identitas kategori

| Butir | Nilai |
|---|---|
| Nama kategori | **Tes Perangkat & Ketik** |
| Slug kategori | `tes-perangkat-ketik` — hasil menjalankan logika `categorySlug()` (`src/lib/categories.ts`: lowercase, `&`→spasi, run non-alfanumerik→satu `-`, strip tepi) atas nama di atas |
| URL kategori | `/kategori/tes-perangkat-ketik/` |
| Jumlah tool | **10** (tepat; daftar §2) |
| Gradien kategori | **`#0891b2 → #7c3aed`** (cyan-600 → violet-600) — terverifikasi bebas tabrakan, §1.B |
| Engine | **JS murni + API perangkat platform. Nol Wasm baru** (§3.A) |
| Nomor kategori | "16" adalah nomor urut konsep ekspansi; jumlah kategori live sesudah kategori ini adalah **14** (13 live + 1) — aritmetika §3.D |

**Angle kategori (intro & posisi):** "Periksa perangkatmu tanpa memasang apa pun." Setiap tool
menjawab satu pertanyaan nyata yang muncul saat membeli/menerima/mencurigai perangkat: tombol
keyboard ini mati atau tidak, mouse ini double-click sendiri atau tidak, mic ini bunyi atau
tidak, webcam ini benar 1080p atau tidak, layar ini ada dead pixel atau tidak, monitor ini
benar 144 Hz atau tidak, seberapa cepat reaksiku, seberapa cepat aku mengetik Bahasa Indonesia,
speaker kiri/kanan tertukar atau tidak, gamepad ini drift atau tidak. Diferensiasi dari
incumbent tes-perangkat generik: (1) **100% lokal & tanpa akun** — kamera/mic hanya pratinjau
di perangkat, tidak direkam, tidak dikirim, dilabeli jelas; (2) **Bahasa Indonesia penuh**
termasuk dataset kata typing; (3) **kejujuran pengukuran** — polling rate, refresh rate, dan
reaction time dilabeli sebagai estimasi dengan metodenya, bukan angka sulap; (4) **kartu hasil
shareable** + riwayat sesi lokal, tanpa leaderboard server (tidak ada server); (5) PWA/offline
yang sudah ada di situs.

### B. Pemeriksaan gradien (programatik, 12 Desember 2026)

- **Metode:** skrip Python membaca `src/lib/categories.ts`, mengekstrak **semua** pasangan hex
  `['#xxxxxx', '#yyyyyy']` (mencakup `CATEGORY_GRADIENTS`, `TOOL_GRADIENTS`, dan
  `BRAND_GRADIENT`), menormalkan ke huruf kecil, lalu menghitung kemunculan pasangan target
  dan arah terbaliknya.
- **Hasil:** 203 kemunculan pasangan terdaftar, 193 pasangan unik. Pasangan usulan
  `#0891b2 → #7c3aed` muncul **0 kali**; arah terbalik `#7c3aed → #0891b2` juga **0 kali**.
  **Vonis: bebas tabrakan, dipakai.**
- Catatan kedekatan visual (bukan tabrakan): `#0891b2` adalah ujung akhir gradien kategori
  Manipulasi Teks & Penulisan (`#0ea5e9 → #0891b2`) dan `#7c3aed` ujung akhir Desain, CSS,
  Warna & SVG (`#c026d3 → #7c3aed`); pasangan cyan→violet sebagai satu kesatuan berbeda dari
  keduanya dan terbaca "perangkat/elektronik" — sesuai karakter kategori.
- **Kewajiban tahap build:** 10 pasangan `TOOL_GRADIENTS` per tool wajib diaudit dengan metode
  yang sama terhadap seluruh pasangan terdaftar + pasangan kategori ini, dan hasilnya
  dilaporkan; duplikat baru tidak boleh lolos diam-diam (pola delta kategori sebelumnya).

### C. Pemeriksaan slug & batas dengan tool yang sudah live

Diperiksa 12 Desember 2026: registry berisi tepat **179** berkas `src/content/tools/*.json`.
**Tidak satu pun** dari 10 slug kategori ini (`tes-keyboard`, `tes-mouse`, `tes-mic`,
`tes-webcam`, `tes-layar`, `tes-refresh-rate`, `tes-reaksi`, `typing-test`, `tes-speaker`,
`tes-gamepad`) sudah ada — wilayah ini benar-benar kosong. Tiga tool live yang berdekatan
kapabilitasnya; batasnya dikunci di sini agar tidak ada duplikasi fungsi:

| Tool live | Fungsinya | Batas dengan Kategori 16 |
|---|---|---|
| `tone-noise-generator` — Generator Nada, Frekuensi & White Noise (Kat. 11) | Membangkitkan nada murni 20 Hz–20 kHz, sweep, binaural, noise white/pink/brown; ekspor WAV | `tes-speaker` adalah **diagnostik kanal**: kiri/kanan/ tengah, keseimbangan, sweep dengar terpandu dengan penanda "terdengar/tidak". Ia **tidak** membangkitkan noise/binaural dan tidak mengekspor WAV. Untuk nada presisi/noise/timer tidur → tautan ke `tone-noise-generator`. Sebaliknya halaman tone generator dapat menaut balik "cek kanal kiri/kanan" ke `tes-speaker` (tautan silang dua arah saat build; mengubah halaman lama = satu baris tautan, bukan retrofit) |
| `screen-webcam-recorder` — Perekam Layar, Webcam & Audio Lokal (Kat. 11) | **Merekam** layar/webcam/audio menjadi berkas unduhan | `tes-webcam` dan `tes-mic` **tidak merekam sama sekali**: pratinjau + readout (resolusi/fps/level) saja, tidak ada Blob rekaman, tidak ada unduhan media. Pengguna yang ingin merekam diarahkan dengan tautan ke recorder. Batas ini juga janji privasi: label "tidak direkam" hanya jujur karena memang tidak ada jalur rekam di kode |
| `qr-barcode-scanner` — QR Code & Barcode Scanner (Kat. 6) | Memindai QR/barcode dari gambar/kamera | Tidak ada tumpang tindih fungsi; yang diwarisi adalah **disiplin izin**: kamera hanya menyala atas klik eksplisit pengguna, tidak pernah saat halaman dimuat. Preseden ini diperluas ke mic di kategori ini (§1.D.3) |

Slug memakai Bahasa Indonesia (`tes-*`) karena intent pencarian Indonesia memang berbunyi
"tes keyboard online", "tes mic", "cek dead pixel" — slug adalah bagian dari SEO, bukan
sekadar identifier. Satu pengecualian disengaja: `typing-test` dipertahankan Inggris karena
query-nya sendiri Inggris ("typing test bahasa indonesia", "tes mengetik" sebagai varian
sekunder di keywords/tags). Rasional per slug dirinci di §2 masing-masing tool.

### D. Prinsip non-negosiable kategori ini

1. **Interaktif-animatif sesuai fungsi (aturan pemilik, mengikat).** Desain per tool di §2
   adalah persyaratan: permukaan hidup (menyala, bergerak, bereaksi) adalah workspace-nya;
   panel angka adalah pendamping, bukan pengganti. Animasi menghormati
   `prefers-reduced-motion` (gerakan dekoratif mati; umpan balik fungsional — tombol menyala,
   meter bergerak — tetap ada karena itulah datanya).
2. **Mobile UX dirancang sengaja, dengan pelabelan jujur desktop-first vs mobile-valid.**
   Responsive tanpa-overflow adalah lantai. Semua kontrol ≥44×44px, aksi primer ≥52px,
   arena ketuk sebesar mungkin. Tool yang secara fisik butuh perangkat desktop (keyboard
   fisik, mouse, gamepad berkabel) **dilabeli "terbaik di desktop"** di atas workspace dan
   tetap memberi pengalaman mobile yang masuk akal (mode layar sentuh yang jujur), bukan
   halaman rusak. Matriks per tool di §4.B.
3. **Izin perangkat hanya dari gestur eksplisit — tidak pernah otomatis.** Kamera/mic tidak
   diminta saat halaman dimuat, tidak diminta saat tool dipilih dari katalog, hanya saat
   pengguna menekan tombol mulai yang berlabel jelas ("Nyalakan kamera", "Nyalakan mic").
   Pelajaran dari `qr-barcode-scanner` dan `screen-webcam-recorder`. Sebelum tombol itu,
   halaman menjelaskan dalam satu-dua baris apa yang akan terjadi dan janji privasinya.
4. **Privasi kamera/mic dinyatakan dan benar secara konstruksi.** Pratinjau lokal saja;
   tidak direkam, tidak di-screenshot diam-diam, tidak dikirim; tidak ada `MediaRecorder`
   di `tes-webcam`/`tes-mic`; trek dihentikan (`track.stop()`) saat pengguna menekan
   Berhenti dan saat meninggalkan halaman (SPA navigation). Label tetap terlihat selama
   pratinjau hidup: "Pratinjau lokal — tidak direkam, tidak dikirim."
5. **Kejujuran pengukuran.** Angka yang merupakan estimasi dilabeli estimasi beserta
   metodenya (polling rate §2.2, refresh rate §2.6, reaction time §2.7). Tidak ada skor
   "kesehatan perangkat" gabungan yang mengarang presisi. Bila browser tidak mengekspos
   data (mis. fps kamera), UI menyatakan "tidak dilaporkan browser" — bukan menebak.
6. **Keadaan gagal adalah warga kelas satu.** Izin ditolak, perangkat tidak ada, perangkat
   dipakai aplikasi lain, API tidak didukung browser, fullscreen ditolak: masing-masing
   punya tampilan terdesain dengan penjelasan Bahasa Indonesia + langkah pemulihan konkret
   (cara membuka izin di browser, cara menyambungkan perangkat), bukan pesan error mentah
   `DOMException`. Nama error teknis boleh tampil kecil untuk keperluan diagnosis.
7. **Kartu hasil shareable + riwayat sesi lokal.** Tool berskor (CPS, reaksi, typing, dan
   ringkasan diagnostik lain) menghasilkan kartu hasil yang dirender ke canvas dan diunduh
   sebagai PNG lewat tombol primer ≥52px; riwayat sesi tersimpan **lokal saja**
   (`localStorage`, konvensi `free.*.v1`, dapat dihapus dari UI). Tidak ada leaderboard,
   tidak ada unggahan skor — dinyatakan apa adanya ("skor hanya di perangkatmu").
8. **Lazy per tool, beranda & katalog bersih.** Chunk JS per halaman tool; tidak ada Wasm;
   beranda/katalog tidak memuat kode kategori ini. CSP tidak berubah: tidak ada origin
   eksternal, tidak ada fetch keluar; `blob:` hanya untuk unduhan kartu hasil dan pratinjau
   yang memang membutuhkannya.
9. **SEO sejak konsep.** Setiap tool punya intent, title/H1/meta, keywords **dan** tags,
   FAQ, dan tautan internal yang dirancang di §2 — bukan ditempel sesudah build. Pola
   halaman mengikuti ToolLayout yang berlaku: deskripsi ringkas di atas, workspace langsung,
   detail lengkap + FAQ di bawah workspace.

---

## 2. Matriks Spesifikasi Detail 10 Tools

Urutan di bawah adalah urutan katalog yang diusulkan (pembuka terkuat dulu). Untuk setiap
tool: **Identitas** (nama Indonesia, slug, fungsi, pengguna), **Pengalaman interaktif**
(desktop + mobile + keadaan), **Hasil & riwayat**, **SEO** (intent, title/H1/meta draf,
keywords, tags, FAQ, tautan internal, rasional slug), **Engine & batas jujur**.
Draf title/meta adalah draf konsep; penulisan final mengikuti pola registry saat build
(title registry + deskripsi panjang Bahasa Indonesia seperti tool live).

Konvensi bersama yang berlaku untuk semua tool di §2 (tidak diulang per tool):
- Structured data mengikuti `src/lib/seo.ts` yang sudah ada (`WebApplication` +
  `SoftwareApplication` + `BreadcrumbList`) **ditambah** `FAQPage` dari FAQ §2 per tool —
  FAQ yang sama persis dengan yang tampil di halaman (tidak ada FAQ khusus mesin).
- Registry: satu berkas `src/content/tools/<slug>.json` per tool dengan `category:
  "Tes Perangkat & Ketik"`, `compiler: "js"`, `keywords` **dan** `tags` keduanya diisi
  (keywords = istilah pencarian/pencocokan katalog; tags = frasa intent panjang) —
  keduanya dirancang di bawah, bukan salah satu.
- Kartu hasil: PNG 1200×630 dirender dari canvas lokal (gradien kategori, nama tool, skor
  besar, tanggal, `arc.ai.id`), tombol unduh primer ≥52px + tombol "Salin ringkasan teks"
  ≥44px. Desain final kartu = keputusan pemilik §7.2.
- Riwayat sesi: maks. 20 entri terakhir per tool di `localStorage` kunci
  `free.<slug>.history.v1`, tampil sebagai daftar kecil + grafik mini bila relevan, tombol
  "Hapus riwayat" ≥44px. Tidak ada data perangkat mentah (gambar/suara) yang disimpan —
  hanya angka ringkasan.
- Semua arena/tombol aksi dapat dioperasikan keyboard (fokus terlihat, `Enter`/`Space`)
  kecuali yang secara definisi mengukur perangkat lain (mouse CPS, gamepad) — di sana
  alternatif keyboard dinyatakan sebagai mode berbeda, bukan dicampur ke skor yang sama.

### 2.1 Tes Keyboard — `tes-keyboard`

- **Identitas.** Nama: **Tes Keyboard Online**. Fungsi: memeriksa setiap tombol keyboard
  fisik — tombol yang ditekan menyala di keyboard visual, tombol mati/nyangkut/double
  terdeteksi, riwayat tombol terakhir tampil. Pengguna: pembeli keyboard bekas/baru,
  pemilik keyboard yang curiga ada tombol mati, teknisi/gamer yang memeriksa NKRO secara
  kasar, pengguna laptop habis ketumpahan cairan.
- **Pengalaman interaktif.** Keyboard visual besar (layout dapat dipilih: **Full-size,
  TKL, 60%, Laptop** — chip ≥44px) adalah panggungnya. Menekan tombol fisik membuat tombol
  padanannya menyala seketika dengan animasi tekan (turun + glow gradien kategori), lalu
  menetap dalam keadaan "sudah teruji" (warna berbeda); tombol yang sedang ditahan berdenyut.
  Panel pendamping hidup: tombol terakhir (`code` + `key` + `keyCode` legacy dilabeli
  legacy), jumlah teruji x/total dengan cincin progres, daftar "belum teruji" yang menyusut,
  penghitung tekan per tombol. **Heatmap**: mode tampilan yang mewarnai tombol menurut
  frekuensi tekan sesi ini — tombol yang tak pernah menyala di tengah heatmap adalah
  diagnosis visualnya. Deteksi jujur: tekan beruntun sangat cepat dari satu tombol ditandai
  "mungkin double/chatter — periksa" (ambang dinyatakan, bukan vonis). Tombol **Reset**
  ≥52px mengosongkan sesi. Peringatan konteks: kombinasi OS (mis. tombol Windows/Meta,
  Alt+Tab) mungkin ditangkap sistem — dinyatakan di bawah workspace, dan tombol yang
  tidak pernah sampai ke browser dilabeli "tidak dapat diuji dari browser" pada layout,
  bukan dibiarkan tampak mati.
- **Mobile.** **Desktop-first, dilabeli jujur**: di layar sentuh tanpa keyboard fisik,
  workspace menampilkan penjelasan "tool ini menguji keyboard fisik — sambungkan keyboard
  Bluetooth/USB atau buka di komputer" plus mode ketuk visual (mengetuk tombol di layar
  menyalakannya) yang dilabeli jelas **"mode sentuh — bukan pengujian keyboard fisik"**
  agar tidak ada yang mengira keyboard layarnya teruji. Keyboard Bluetooth yang tersambung
  ke HP/tablet bekerja penuh lewat event yang sama.
- **Hasil & riwayat.** Ringkasan sesi: x/y tombol teruji, daftar belum teruji, dugaan
  chatter. Kartu hasil PNG (keyboard mini dengan tombol teruji berwarna + angka) untuk
  bukti ke penjual/teknisi. Riwayat: tanggal + x/y + layout.
- **SEO.** Intent: "tes keyboard online", "cek keyboard rusak", "keyboard test" (volume
  UNVERIFIED). Title draf: `Tes Keyboard Online — Cek Tombol Mati & Nyangkut | free-toolkits`.
  H1: `Tes Keyboard Online`. Meta draf: "Tekan tombol keyboard fisikmu dan lihat tombol
  padanannya menyala di layar. Cek tombol mati, nyangkut, dan double tanpa memasang
  aplikasi — 100% lokal di browser, tanpa unggah." Keywords: `tes keyboard`, `keyboard
  test`, `cek tombol keyboard`, `keyboard rusak`, `tes tombol`. Tags: `tes keyboard online
  gratis tanpa aplikasi`, `cek tombol keyboard mati atau nyangkut`, `uji keyboard laptop
  dan pc di browser`. FAQ: (1) Kenapa tombol Windows tidak menyala? (ditangkap OS)
  (2) Apa beda tombol mati dan nyangkut di hasil tes? (3) Bisakah menguji keyboard
  Bluetooth/HP? (4) Apakah ketikan saya dikirim ke server? (tidak; event hanya di halaman)
  (5) Apa itu NKRO dan bisakah diukur di sini? (indikasi kasar saja, §batas). Tautan
  internal: `typing-test` (sudah yakin keyboard sehat → ukur kecepatan), `tes-mouse`,
  `tes-gamepad`. Rasional slug: persis frasa intent Indonesia; pendek dan dapat ditebak.
- **Engine & batas jujur.** JS murni: `KeyboardEvent.code` (posisi fisik, bukan karakter —
  layout bahasa lain tetap memetakan tombol yang benar) + `keydown`/`keyup`/`repeat`.
  Batas: browser tidak menerima semua kombinasi OS/firmware; `repeat` dari tahan tombol
  dibedakan dari tekan ulang; NKRO/ghosting hanya indikasi (browser/OS dapat membatasi
  laporan simultan) — UI menyebutnya "tekan bersamaan terbaca: N" bukan klaim NKRO resmi.
  Dukungan: event keyboard universal; pemetaan `code` untuk tombol eksotik UNVERIFIED
  sampai diuji (§6).

### 2.2 Tes Mouse & CPS — `tes-mouse`

- **Identitas.** Nama: **Tes Mouse: CPS, Polling & Tombol**. Fungsi: mengukur klik per detik
  (CPS) dalam arena berwaktu, memeriksa semua tombol mouse + roda gulir, dan mengestimasi
  polling rate. Pengguna: gamer (Minecraft PvP, FPS), pembeli mouse gaming, pemilik mouse
  yang curiga double-click sendiri.
- **Pengalaman interaktif.** **Arena klik** raksasa (seluruh kartu workspace, min. tinggi
  320px desktop / 55vh mobile) adalah panggungnya: setiap klik memunculkan riak (ripple)
  di titik klik + penghitung besar yang berdenyut; pilihan durasi chip 1/5/10/30/60 detik
  ≥44px; hitung mundur melingkar mengelilingi angka CPS hidup; grafik CPS per detik
  digambar langsung selama tes berjalan. Di bawah arena, **panel tombol**: diagram mouse
  visual yang menyala per tombol (kiri/kanan/tengah/samping 4/5 bila terbaca), indikator
  roda gulir atas/bawah dengan penghitung notch, dan penanda **dugaan double-click**
  (dua klik kiri berjarak di bawah ambang yang dinyatakan, mis. <25 ms di luar pola klik
  manusiawi — dilabeli dugaan, dengan daftar kejadiannya). Mode **polling**: area gerak
  khusus "gerakkan mouse melingkar cepat di sini" — readout Hz hidup dengan jarum/meter
  animasi dan label metode (§batas). Klik kanan di arena tidak membuka menu konteks
  selama tes (dinyatakan; `contextmenu` dicegah hanya di dalam arena).
- **Mobile.** **Desktop-first untuk mouse fisik; mobile-valid sebagai tes ketuk** yang
  dilabeli terpisah: arena yang sama mengukur ketuk layar (CPS sentuh) dengan label
  "mode sentuh — skor tidak sebanding dengan mouse". Polling mode disembunyikan di sentuh
  murni dengan penjelasan satu baris. Arena ≥52px jelas terpenuhi (seluruh kartu); durasi
  chip di zona ibu jari bawah.
- **Hasil & riwayat.** Skor CPS akhir besar + total klik + grafik per detik + peringkat
  deskriptif jujur berlabel "perkiraan kasar" (bukan persentil karangan). Kartu hasil PNG
  shareable (ini tool yang paling mungkin dibagikan). Riwayat per durasi + terbaik pribadi.
- **SEO.** Intent: "tes cps", "cps test", "tes mouse online", "cek polling rate mouse"
  (UNVERIFIED). Title draf: `Tes Mouse & CPS Online — Klik per Detik + Polling Rate |
  free-toolkits`. H1: `Tes Mouse & CPS`. Meta draf: "Ukur CPS (klik per detik) di arena
  1–60 detik, periksa tombol & roda mouse, deteksi dugaan double-click, dan estimasi
  polling rate — langsung di browser, tanpa aplikasi." Keywords: `tes cps`, `cps test`,
  `tes mouse`, `polling rate`, `double click test`. Tags: `tes cps klik per detik online`,
  `cek mouse double click sendiri`, `estimasi polling rate mouse hz`. FAQ: (1) Berapa CPS
  yang bagus? (konteks jujur, bukan angka mutlak) (2) Kenapa polling terbaca lebih rendah
  dari spesifikasi? (metode §batas) (3) Apa tanda mouse double-click sendiri? (4) Apakah
  klik kanan ikut dihitung? (mode dinyatakan) (5) Bisakah di HP? (mode sentuh terlabel).
  Tautan internal: `tes-reaksi`, `tes-keyboard`, `tes-gamepad`. Rasional slug: `tes-mouse`
  menampung intent CPS + diagnostik dalam satu halaman (memecah `tes-cps` terpisah =
  halaman tipis duplikat; CPS ditangkap title/H1/FAQ).
- **Engine & batas jujur.** JS murni: Pointer Events (`pointerdown`, `button`/`buttons`),
  `wheel`, `performance.now()`. **Polling rate adalah estimasi**: browser tidak mengekspos
  polling USB; yang diukur adalah interval antar-event gerak yang benar-benar dikirim
  browser (dibatasi refresh layar, coalescing event, dan `getCoalescedEvents()` bila
  tersedia). UI wajib menulis: "Estimasi dari event browser — angka sebenarnya bisa lebih
  tinggi; gerakkan mouse cepat & melingkar." Tidak pernah menampilkan "1000 Hz terverifikasi"
  dari pengukuran ini. Ambang double-click adalah heuristik berlabel dugaan.

### 2.3 Tes Mikrofon — `tes-mic`

- **Identitas.** Nama: **Tes Mikrofon (Mic Test)**. Fungsi: memastikan mic hidup, memilih
  perangkat masukan, melihat level suara dan kualitas dasar (clipping, noise lantai)
  sebelum rapat/streaming. Pengguna: peserta rapat online, streamer/gamer, pembeli
  headset, siswa kelas daring.
- **Pengalaman interaktif.** Keadaan awal bukan form: kartu penjelasan + tombol raksasa
  **"Nyalakan mic"** ≥64px + janji privasi satu baris. Setelah izin: **waveform hidup**
  memenuhi lebar workspace (canvas, gelombang gradien kategori yang bernapas mengikuti
  suara), meter level vertikal/ horizontal dengan zona hijau–kuning–merah dan penanda peak
  yang tertahan, readout dBFS hidup + peak sesi, indikator **clipping** yang menyala saat
  level menyentuh langit, dan **noise floor** terukur saat diam ("ruanganmu: −52 dBFS").
  Pemilih perangkat (bila browser mengekspos label sesudah izin) sebagai chip/kartu ≥44px;
  ganti perangkat tanpa memuat ulang. Panel diagnosis jujur berbasis ambang yang
  dinyatakan: "suara terdeteksi / terlalu pelan / clipping / ruangan bising" dengan saran
  konkret (dekatkan mic, turunkan gain di OS). Tombol **Berhenti** ≥52px menghentikan trek
  seketika. **Tidak ada tombol rekam** — untuk merekam, tautan ke `screen-webcam-recorder`.
- **Mobile.** **Mobile-valid penuh** (mic HP adalah kasus utama kelas daring): waveform
  tetap panggung, tombol nyala/berhenti di zona ibu jari, pemilih perangkat menyusut jadi
  daftar vertikal ≥44px. Peringatan jujur: sebagian browser mobile membatasi pilihan
  perangkat — dinyatakan bila daftar hanya berisi satu entri.
- **Hasil & riwayat.** Ringkasan sesi: peak dBFS, noise floor, clipping ya/tidak, nama
  perangkat (bila diekspos). Kartu hasil PNG opsional (diagnostik, bukan skor lomba).
  Riwayat angka ringkasan saja — tidak pernah audio.
- **SEO.** Intent: "tes mic online", "mic test", "cek mikrofon" (UNVERIFIED). Title draf:
  `Tes Mic Online — Cek Mikrofon & Level Suara | free-toolkits`. H1: `Tes Mikrofon`.
  Meta draf: "Nyalakan mic dan lihat waveform serta level suaramu secara langsung. Cek
  clipping dan kebisingan ruangan sebelum rapat — pratinjau lokal, tidak direkam, tidak
  dikirim." Keywords: `tes mic`, `mic test`, `cek mikrofon`, `tes headset`. Tags: `tes mic
  online tanpa aplikasi`, `cek mikrofon laptop dan headset`, `mic tidak bunyi saat rapat`.
  FAQ: (1) Apakah suara saya direkam/dikirim? (tidak; konstruksi §1.D.4) (2) Kenapa mic
  tidak terdeteksi? (izin/perangkat dipakai aplikasi lain + langkah) (3) Berapa level
  yang baik untuk rapat? (rentang dBFS berlabel panduan) (4) Bagaimana cara merekam suara?
  (tautan recorder) (5) Kenapa nama perangkat tidak muncul? (label sesudah izin, beda
  browser). Tautan internal: `tes-webcam`, `screen-webcam-recorder`, `tes-speaker`.
  Rasional slug: `tes-mic` = frasa yang benar-benar diketik pengguna Indonesia ("mic"),
  bukan `tes-mikrofon` yang lebih baku tapi lebih jarang dicari (UNVERIFIED — dicatat §6).
- **Engine & batas jujur.** JS murni: `getUserMedia({audio})` hanya dari klik,
  `AudioContext` + `AnalyserNode` (time-domain untuk waveform, RMS→dBFS), `enumerateDevices`
  sesudah izin. Pemrosesan bawaan browser (echo cancellation/noise suppression/AGC) dapat
  mengubah level — UI menyatakan keadaan constraint yang diminta dan bahwa angka adalah
  "level sesudah pemrosesan browser". Izin ditolak/perangkat tak ada = keadaan terdesain
  §1.D.6 dengan langkah membuka izin per browser (teks umum, bukan deteksi UA rapuh).
  Dukungan Safari/Firefox untuk label perangkat & constraint: UNVERIFIED (§6).

### 2.4 Tes Webcam — `tes-webcam`

- **Identitas.** Nama: **Tes Webcam Online**. Fungsi: pratinjau kamera + readout fakta
  (resolusi aktual, fps terukur, nama perangkat) untuk memeriksa webcam sebelum rapat/
  streaming atau sesudah membeli. Pengguna: peserta rapat, streamer, pembeli webcam,
  siswa ujian daring yang wajib menyalakan kamera.
- **Pengalaman interaktif.** Keadaan awal: kartu penjelasan + tombol raksasa **"Nyalakan
  kamera"** ≥64px + janji privasi. Sesudah izin: **pratinjau video besar** adalah
  workspace-nya (rasio mengikuti trek, cermin/mirror dapat dimatikan — bawaan mirror
  seperti aplikasi rapat, dilabeli), dengan **overlay readout hidup** di sudut: resolusi
  aktual trek (`track.getSettings()`), fps terukur dari frame yang benar-benar tampil
  (metode §batas), dan nama perangkat. Kisi bantu (rule-of-thirds) dapat dinyalakan untuk
  membingkai wajah; indikator terang/gelap kasar dari luminansi rata-rata frame
  (dilabeli perkiraan) dengan saran "hadapkan wajah ke cahaya". Pemilih kamera
  (depan/belakang di HP, webcam eksternal di desktop) sebagai kartu ≥44px; permintaan
  resolusi sebagai chip (480p/720p/1080p/"maksimal") dengan readout jujur: yang diminta
  vs yang benar-benar diberikan browser/perangkat — selisihnya adalah diagnosisnya
  (webcam "1080p" yang memberi 720p terlihat di sini). Tombol **Berhenti** ≥52px;
  label tetap "Pratinjau lokal — tidak direkam, tidak dikirim." Tidak ada tombol foto/
  rekam di v1 (keputusan §7.4) — merekam diarahkan ke `screen-webcam-recorder`.
- **Mobile.** **Mobile-valid penuh**: pratinjau memenuhi lebar, kontrol di bawah dalam
  jangkauan ibu jari, ganti kamera depan/belakang satu ketuk ≥52px. Fullscreen pratinjau
  ditawarkan bila API tersedia; bila ditolak/tidak ada (Safari iOS — UNVERIFIED §6),
  tombol tidak ditampilkan, bukan ditampilkan lalu gagal.
- **Hasil & riwayat.** Ringkasan: perangkat, resolusi aktual, fps terukur rata-rata.
  Kartu hasil PNG **tanpa gambar wajah** (hanya angka + gradien) — kartu hasil tidak
  boleh menjadi jalur membocorkan foto pengguna secara tidak sengaja. Riwayat angka saja.
- **SEO.** Intent: "tes webcam online", "webcam test", "cek kamera laptop" (UNVERIFIED).
  Title draf: `Tes Webcam Online — Cek Kamera, Resolusi & FPS | free-toolkits`. H1:
  `Tes Webcam`. Meta draf: "Nyalakan webcam dan lihat pratinjau, resolusi aktual, dan fps
  terukurnya langsung di browser. Pratinjau 100% lokal — tidak direkam dan tidak dikirim
  ke server." Keywords: `tes webcam`, `webcam test`, `cek kamera`, `tes kamera laptop`.
  Tags: `tes webcam online tanpa aplikasi`, `cek resolusi webcam 720p 1080p`, `kamera
  laptop tidak terdeteksi`. FAQ: (1) Apakah video saya direkam/dikirim? (tidak) (2) Kenapa
  resolusi terbaca lebih rendah dari dusnya? (negosiasi browser/perangkat/cahaya) (3)
  Kenapa kamera hitam? (izin, penutup privasi fisik, dipakai aplikasi lain + langkah)
  (4) Bagaimana cara merekam video? (tautan recorder) (5) Bisakah memindai QR dengan
  kamera ini? (tautan `qr-barcode-scanner`). Tautan internal: `tes-mic`,
  `screen-webcam-recorder`, `qr-barcode-scanner`. Rasional slug: frasa intent persis.
- **Engine & batas jujur.** JS murni: `getUserMedia({video})` hanya dari klik,
  `MediaStreamTrack.getSettings()`/`getCapabilities()` (ketersediaan per browser
  UNVERIFIED), fps dari `requestVideoFrameCallback` bila ada, jatuh ke penghitung
  `requestAnimationFrame` atas frame tampil dengan label metode yang dipakai. Angka fps
  adalah fps **yang sampai ke halaman**, dipengaruhi cahaya (kamera menurunkan fps di
  gelap) dan beban perangkat — dinyatakan. Izin ditolak/perangkat tak ada = keadaan
  terdesain §1.D.6.

### 2.5 Tes Layar & Dead Pixel — `tes-layar`

- **Identitas.** Nama: **Tes Layar & Dead Pixel**. Fungsi: menampilkan warna/pola layar
  penuh untuk menemukan dead/stuck pixel, bleeding, banding, dan ketidakrataan cahaya.
  Pengguna: pembeli monitor/laptop/HP bekas maupun baru (masa garansi), pemilik layar
  yang curiga ada titik mati.
- **Pengalaman interaktif.** Workspace adalah **panggung pola**: pratinjau pola besar +
  deretan chip pola ≥44px (Putih, Hitam, Merah, Hijau, Biru, Abu 50%, Gradien halus,
  Papan catur halus, Garis teks kecil) + tombol primer **"Mulai layar penuh"** ≥52px.
  Di layar penuh: **ketuk/klik/tekan spasi untuk pola berikutnya**, geser untuk pola
  sebelumnya, `Esc` keluar; penanda pola kecil yang memudar sendiri sesudah 2 detik agar
  tidak mengganggu pemeriksaan; penghitung pola x/9. Setiap pola disertai satu baris
  "yang dicari di pola ini" (mis. hitam → stuck pixel terang & bleeding di tepi; putih →
  dead pixel gelap & noda; gradien → banding) yang tampil sebelum masuk layar penuh dan
  sebagai overlay yang dapat dipanggil. Mode **tandai temuan**: sesudah keluar, pengguna
  mengetuk posisi perkiraan titik bermasalah pada denah layar mini → penanda tersimpan di
  sesi dan masuk kartu hasil (berguna sebagai catatan garansi; dilabeli posisi perkiraan
  dari ketukan pengguna, bukan deteksi otomatis — browser tidak dapat melihat piksel
  fisik layar).
- **Mobile.** **Mobile-valid penuh** — memeriksa layar HP adalah kasus utamanya: pola
  layar penuh ketuk-ganti dirancang untuk ibu jari, chip pola besar, denah tandai temuan
  dapat diketuk. Bila Fullscreen API tidak tersedia/ditolak (UNVERIFIED per browser §6),
  pola tetap tampil memenuhi viewport halaman dengan UI disembunyikan semaksimal mungkin
  dan label jujur bahwa bilah browser masih terlihat.
- **Hasil & riwayat.** Ringkasan: pola yang sudah diperiksa (centang per pola), jumlah &
  posisi perkiraan temuan. Kartu hasil PNG berisi denah + penanda + tanggal — artefak
  catatan garansi. Riwayat sesi ringkas.
- **SEO.** Intent: "cek dead pixel", "tes layar", "dead pixel test", "tes monitor"
  (UNVERIFIED). Title draf: `Tes Layar & Dead Pixel Online — Warna Penuh | free-toolkits`.
  H1: `Tes Layar & Dead Pixel`. Meta draf: "Tampilkan warna penuh dan pola uji satu ketuk
  untuk menemukan dead pixel, stuck pixel, dan bleeding di monitor, laptop, atau HP —
  langsung di browser tanpa aplikasi." Keywords: `dead pixel`, `tes layar`, `cek layar`,
  `tes monitor`, `stuck pixel`. Tags: `cek dead pixel monitor dan hp online`, `tes layar
  warna penuh merah hijau biru`, `periksa layar laptop baru garansi`. FAQ: (1) Apa beda
  dead dan stuck pixel? (2) Pola warna apa untuk menemukan apa? (3) Bisakah dead pixel
  diperbaiki dari halaman ini? (tidak dijanjikan; jelaskan jujur) (4) Kenapa harus layar
  penuh? (5) Apakah hasilnya bisa untuk klaim garansi? (catatan, bukan bukti resmi —
  kebijakan toko berbeda). Tautan internal: `tes-refresh-rate`, `tes-webcam` (layar +
  kamera = cek laptop baru), kategori Gambar & Grafik untuk pola warna lanjutan.
  Rasional slug: `tes-layar` menampung dead pixel + pola lain; frasa "dead pixel" ditangkap
  title/H1/FAQ (halaman terpisah `tes-dead-pixel` = duplikat tipis, ditolak).
- **Engine & batas jujur.** JS murni: CSS/canvas pola + Fullscreen API
  (`requestFullscreen` dari gestur), Pointer Events, Wake Lock bila tersedia agar layar
  tidak redup di tengah pemeriksaan (ketersediaan UNVERIFIED; tanpa Wake Lock UI
  mengingatkan menaikkan kecerahan & mematikan redup otomatis). Batas: hasil bergantung
  kecerahan/ruangan; browser tidak dapat mendeteksi piksel mati secara otomatis — mata
  pengguna adalah sensornya, tool menyediakan kondisinya.

### 2.6 Tes Refresh Rate — `tes-refresh-rate`

- **Identitas.** Nama: **Tes Refresh Rate Monitor (Hz)**. Fungsi: mengukur laju refresh
  yang benar-benar sampai ke browser dan memvisualisasikannya. Pengguna: pembeli monitor
  gaming, pemilik laptop 144 Hz yang merasa "kok tidak mulus" (sering karena masih di
  60 Hz), gamer yang memverifikasi pengaturan.
- **Pengalaman interaktif.** Angka Hz besar hidup di tengah dengan **meter animasi** dan
  grafik riwayat interval frame (garis yang bernapas; lonjakan = frame drop terlihat).
  Di sekelilingnya visual pembuktian yang bergerak: bola/kotak meluncur dengan kecepatan
  tetap + jejak bayangan (ghosting terlihat mata), teks berjalan (scrolling text) untuk
  keterbacaan gerak, dan mode banding **simulasi** 30/60/120 fps berdampingan yang
  dilabeli jelas sebagai simulasi di dalam refresh layar pengguna (bukan mengubah Hz
  perangkat). Pengukuran berjalan otomatis saat halaman dibuka (tidak butuh izin apa
  pun) tetapi **dinyatakan**: "mengukur… gerakkan jendela ke monitor yang ingin diuji,
  tutup aplikasi berat"; hasil menetap sebagai median + sebaran (min–maks stabil), bukan
  satu angka berkedip. Panduan pemulihan bila terbaca 60 padahal monitor 144: langkah
  umum pengaturan OS/browser (teks panduan, bukan deteksi otomatis).
- **Mobile.** **Mobile-valid**: mengukur refresh layar HP (90/120 Hz) sama sahnya; grafik
  dan bola tetap panggung, angka besar terbaca satu tangan. Catatan jujur: sebagian HP
  menurunkan refresh adaptif (LTPO) saat diam — UI mengajak menyentuh/menggulir selama
  pengukuran dan melabeli hasilnya "refresh yang sedang aktif".
- **Hasil & riwayat.** Hz median sesi + sebaran + catatan frame drop. Kartu hasil PNG
  (angka Hz besar). Riwayat per sesi untuk membandingkan sebelum/sesudah mengubah
  pengaturan.
- **SEO.** Intent: "tes refresh rate", "cek hz monitor", "refresh rate test"
  (UNVERIFIED). Title draf: `Tes Refresh Rate Online — Cek Hz Monitor & HP |
  free-toolkits`. H1: `Tes Refresh Rate`. Meta draf: "Ukur refresh rate yang benar-benar
  tampil di browsermu — 60, 120, atau 144 Hz — lengkap dengan grafik frame dan visual
  gerak, tanpa memasang aplikasi." Keywords: `refresh rate`, `tes hz`, `cek monitor hz`,
  `144hz test`. Tags: `tes refresh rate monitor online`, `cek layar hp 120hz atau 60hz`,
  `monitor 144hz terbaca 60hz`. FAQ: (1) Kenapa monitor 144 Hz terbaca 60? (pengaturan
  OS/kabel/browser + langkah) (2) Apa beda refresh rate dan fps? (3) Kenapa angka
  berfluktuasi? (sebaran dinyatakan) (4) Bisakah halaman ini menaikkan Hz? (tidak)
  (5) Apakah hasil di HP akurat? (refresh adaptif). Tautan internal: `tes-layar`,
  `tes-reaksi`, `tes-mouse`. Rasional slug: istilah teknis yang dicari apa adanya;
  `tes-hz` ditangkap keywords.
- **Engine & batas jujur.** JS murni: `requestAnimationFrame` timestamp delta, statistik
  median/persentil atas jendela beberapa detik, buang outlier tab-tidak-aktif
  (`visibilitychange` menjeda pengukuran). **Caveat wajib tampil:** yang diukur adalah
  laju frame yang diserahkan browser ke halaman — dibatasi refresh aktif, kompositor OS,
  beban perangkat, dan jendela di monitor mana; ini bukan pembacaan EDID/spesifikasi
  panel. Presisi sub-Hz tidak diklaim; hasil dibulatkan ke Hz terdekat yang masuk akal
  dengan sebarannya.

### 2.7 Tes Reaksi — `tes-reaksi`

- **Identitas.** Nama: **Tes Waktu Reaksi**. Fungsi: mengukur waktu reaksi visual (ms)
  dalam arena warna: tunggu hijau, klik/ketuk secepatnya. Pengguna: gamer, atlet/esports,
  siapa pun yang penasaran; tool shareable kategori ini.
- **Pengalaman interaktif.** **Arena warna memenuhi workspace** adalah seluruh tool:
  keadaan "klik untuk mulai" → merah "tunggu hijau…" (jeda acak 1–4 detik, tidak dapat
  ditebak) → hijau "KLIK!" → hasil ms besar dengan animasi hitung. Klik terlalu awal =
  keadaan "terlalu cepat!" yang terdesain (bukan error) dan mulai ulang satu ketuk.
  Sesudah tiap percobaan: ms percobaan ini, terbaik, rata-rata, dan **grafik batang
  riwayat percobaan sesi** yang tumbuh; target 5 percobaan sebagai satu sesi skor
  (rata-rata 5) agar satu klik beruntung tidak menjadi "skor". Mode dinyatakan:
  klik mouse / ketuk sentuh / tombol spasi adalah **mode terpisah** dengan riwayat
  terpisah — mencampurnya tidak adil dan UI mengatakannya. Tidak ada hitung mundur yang
  membocorkan kapan hijau datang.
- **Mobile.** **Mobile-valid penuh, bahkan utama**: arena ketuk sebesar layar, satu ibu
  jari, hasil besar. Label jujur bahwa latensi sentuh layar berbeda dari mouse (§batas).
- **Hasil & riwayat.** Rata-rata 5 percobaan + terbaik + grafik; kartu hasil PNG
  shareable; riwayat sesi per mode + terbaik pribadi. Peringkat deskriptif hanya sebagai
  konteks kasar berlabel ("rata-rata manusia umumnya di kisaran …" — angka konteks wajib
  bersumber saat build atau tidak ditampilkan; UNVERIFIED §6).
- **SEO.** Intent: "tes reaksi", "reaction time test", "tes kecepatan reaksi"
  (UNVERIFIED). Title draf: `Tes Waktu Reaksi Online — Seberapa Cepat Kamu? (ms) |
  free-toolkits`. H1: `Tes Waktu Reaksi`. Meta draf: "Tunggu warna berubah hijau lalu klik
  secepatnya. Ukur waktu reaksimu dalam milidetik, rata-rata 5 percobaan, langsung di
  browser HP atau komputer." Keywords: `tes reaksi`, `reaction time`, `kecepatan reaksi`,
  `tes refleks`. Tags: `tes waktu reaksi online milidetik`, `cek kecepatan refleks gamer`,
  `reaction test hp dan pc`. FAQ: (1) Berapa ms yang bagus? (konteks jujur §batas)
  (2) Kenapa hasil beda antara HP dan PC? (latensi perangkat) (3) Kenapa rata-rata 5?
  (4) Apakah monitor 144 Hz membantu? (hubungan dengan `tes-refresh-rate`) (5) Bisakah
  dilatih? (klaim hati-hati, tanpa janji). Tautan internal: `tes-mouse`,
  `tes-refresh-rate`, `typing-test`. Rasional slug: frasa Indonesia persis; "reaction
  time" ditangkap keywords/tags.
- **Engine & batas jujur.** JS murni: `performance.now()` di sekitar perubahan warna +
  event klik/ketuk; warna diganti pada frame animasi agar cap waktu sedekat mungkin dengan
  tampilnya. **Caveat wajib tampil:** angka mencakup latensi perangkat (refresh layar,
  latensi input mouse/sentuh, kompositor) — ini waktu reaksi **kamu + perangkatmu**, bukan
  murni saraf; perbandingan adil hanya di perangkat & mode yang sama. Tidak ada klaim
  presisi di bawah satu frame layar.

### 2.8 Typing Test Bahasa Indonesia — `typing-test`

- **Identitas.** Nama: **Typing Test Bahasa Indonesia**. Fungsi: mengukur kecepatan mengetik
  (WPM) dan akurasi dengan kata-kata Bahasa Indonesia yang mengalir. Pengguna: pencari
  kerja/admin (syarat "mengetik cepat" di lowongan), siswa/mahasiswa, siapa pun melatih
  mengetik 10 jari. Ini butir top-10 #10 riset bersama `tes-keyboard`.
- **Pengalaman interaktif.** **Aliran kata adalah panggungnya**: tiga baris kata besar yang
  mengalir/menggulir halus mengikuti kursor; huruf yang benar berubah warna, yang salah
  merah bergoyang halus, kursor berkedip beranimasi; kata aktif tersorot. Di atasnya
  **WPM dan akurasi hidup** yang bergerak tiap ketikan + grafik WPM per detik yang
  digambar langsung; bilah waktu menyusut. Pilihan durasi chip 15/30/60/120 detik ≥44px;
  pilihan mode kata: **kata umum** (bawaan), **dengan tanda baca & huruf besar**, **angka**
  (mode terpisah, skor terpisah). Tes mulai pada ketikan pertama (bukan tombol mulai);
  tombol **Ulang** ≥52px + pintasan yang dinyatakan (mis. `Tab`+`Enter` pola umum,
  dipastikan tidak bentrok aksesibilitas saat build). Sesudah selesai: layar hasil
  beranimasi — WPM besar, akurasi, konsistensi (sebaran WPM per detik), jumlah kata
  benar/salah, huruf yang paling sering salah sebagai **heatmap keyboard mini** (nyambung
  visual `tes-keyboard`), dan grafik sesi. Definisi WPM dinyatakan di halaman:
  (karakter benar ÷ 5) ÷ menit — dan apakah spasi dihitung dinyatakan eksplisit, karena
  incumbent berbeda-beda di sini.
- **Mobile.** **Mobile-valid dengan label jujur**: mengetik di keyboard layar adalah mode
  sah tetapi **skornya tidak sebanding** dengan keyboard fisik (autocorrect/saran kata
  wajib dimatikan lewat atribut input, dan UI mengingatkan mematikannya bila masih aktif);
  aliran kata menyusut ke dua baris, WPM hidup tetap terlihat di atas keyboard layar
  (layout dirancang terhadap viewport visual yang menyusut — risiko teknis dicatat §6).
  Riwayat memisahkan mode sentuh vs fisik berdasarkan jenis input yang terdeteksi/dipilih.
- **Hasil & riwayat.** WPM + akurasi + konsistensi; kartu hasil PNG shareable (skor yang
  paling mungkin dipamerkan pencari kerja); riwayat per durasi/mode + grafik kemajuan
  antar-sesi + terbaik pribadi. Tidak ada sertifikat resmi yang diklaim — kartu dilabeli
  hasil tes mandiri.
- **SEO.** Intent: "typing test bahasa indonesia", "tes mengetik", "tes kecepatan mengetik",
  "wpm test" (UNVERIFIED). Title draf: `Typing Test Bahasa Indonesia — Tes Kecepatan
  Mengetik (WPM) | free-toolkits`. H1: `Typing Test Bahasa Indonesia`. Meta draf: "Ukur
  kecepatan mengetikmu dalam WPM dan akurasi dengan kata-kata Bahasa Indonesia yang
  mengalir — 15 sampai 120 detik, langsung di browser tanpa daftar." Keywords: `typing
  test`, `tes mengetik`, `kecepatan mengetik`, `wpm`, `tes ngetik`. Tags: `typing test
  bahasa indonesia online`, `tes kecepatan mengetik untuk lamaran kerja`, `latihan mengetik
  10 jari wpm`. FAQ: (1) Berapa WPM yang bagus untuk kerja admin? (konteks jujur, bukan
  standar karangan) (2) Bagaimana WPM dihitung di sini? (rumus §atas) (3) Kenapa kata
  Bahasa Indonesia, bukan Inggris? (4) Apakah hasil ini sertifikat resmi? (tidak)
  (5) Bagaimana cara meningkatkan WPM? (saran latihan + tautan ulangi). Tautan internal:
  `tes-keyboard` (tombol mati merusak skor), `tes-reaksi`. Rasional slug: query-nya
  sendiri berbahasa Inggris (`typing test …`); slug Indonesia `tes-mengetik` ditangkap
  keywords/tags/FAQ. Ini satu-satunya slug Inggris di kategori — disengaja dan dicatat.
- **Engine, dataset & batas jujur.** JS murni: event input/keydown, `performance.now()`,
  statistik sesi. **Dataset kata adalah keputusan pemilik §7.1** (sumber + lisensi):
  kebutuhan konsepnya dikunci di sini — ±200–400 kata Bahasa Indonesia paling umum,
  huruf kecil tanpa tanda baca untuk mode bawaan, dipilih acak dengan pengulangan
  terkendali; mode tanda baca membangkitkan huruf besar/tanda dari kata yang sama.
  Dataset **tidak boleh** disalin dari situs typing incumbent (hak cipta daftar kurasi
  mereka tidak jelas). Batas: WPM antar-situs tidak sebanding persis (rumus & dataset
  berbeda) — dinyatakan; autocorrect dapat menggelembungkan skor mobile — dilabeli.

### 2.9 Tes Speaker & Kanal Stereo — `tes-speaker`

- **Identitas.** Nama: **Tes Speaker: Kiri, Kanan & Sweep**. Fungsi: memastikan kanal
  stereo benar (tidak tertukar/mati sebelah), keseimbangan, dan rentang frekuensi yang
  terdengar dari speaker/headphone. Pengguna: pembeli headphone/speaker, pemilik yang
  curiga bunyi hanya sebelah, pengguna yang memasang speaker baru.
- **Pengalaman interaktif.** Panggungnya **dua panel kanal besar KIRI / KANAN** yang
  menyala beranimasi saat kanal itu berbunyi: tombol "Kiri saja", "Kanan saja", "Tengah
  (kedua)" ≥52px memainkan nada/ucapan penanda kanal; pengguna menandai "terdengar /
  tidak terdengar" per kanal → diagnosis visual (mis. panel kanan tetap gelap + tanda
  silang = kanal kanan bermasalah atau tertukar bila bunyi datang dari sisi berlawanan —
  pertanyaan terpandu "bunyi datang dari sisi mana?"). Mode **sweep terpandu**: frekuensi
  naik perlahan 20 Hz→20 kHz (log) dengan penunjuk frekuensi besar bergerak + tombol
  besar "sudah tidak terdengar" yang mencatat titik dengar pengguna; hasil ditampilkan
  sebagai rentang terdengar sesi ini dengan label jujur (bukan tes pendengaran medis).
  Slider volume selalu mulai rendah + peringatan volume (warisan keamanan dengar
  `tone-noise-generator`: gain awal rendah, nada murni keras berbahaya). Untuk nada
  presisi, noise, dan binaural → tautan jelas ke `tone-noise-generator` (batas §1.C).
- **Mobile.** **Mobile-valid**: panel kanal bertumpuk/berdampingan tetap ≥52px; catatan
  jujur bahwa speaker HP sering mono/satu sisi sehingga tes kanal di speaker HP terbatas —
  hasil terbaik dengan headphone, dinyatakan sebelum mulai, bukan sesudah bingung.
- **Hasil & riwayat.** Ringkasan: kiri/kanan/tengah terdengar, dugaan tertukar ya/tidak,
  titik sweep terakhir terdengar. Kartu hasil PNG diagnostik. Riwayat ringkas.
- **SEO.** Intent: "tes speaker online", "tes stereo kiri kanan", "speaker test",
  "cek headphone sebelah" (UNVERIFIED). Title draf: `Tes Speaker Online — Cek Kanal Kiri
  Kanan & Stereo | free-toolkits`. H1: `Tes Speaker & Kanal Stereo`. Meta draf: "Periksa
  speaker atau headphone-mu: bunyi kiri, kanan, dan tengah satu per satu, plus sweep
  frekuensi terpandu — langsung di browser, volume mulai aman." Keywords: `tes speaker`,
  `speaker test`, `tes stereo`, `cek headphone`, `kiri kanan`. Tags: `tes speaker kiri
  kanan online`, `headphone bunyi sebelah cek kanal`, `sweep frekuensi speaker headphone`.
  FAQ: (1) Kenapa bunyi hanya sebelah? (kanal, kabel, pengaturan keseimbangan OS)
  (2) Bagaimana tahu kanal tertukar? (3) Apakah sweep ini tes pendengaran? (bukan medis)
  (4) Di mana membuat nada/noise untuk tidur? (tautan tone generator) (5) Kenapa speaker
  HP gagal tes kanal? (mono). Tautan internal: `tone-noise-generator`, `tes-mic`
  (pasangan headset). Rasional slug: frasa intent persis.
- **Engine & batas jujur.** JS murni Web Audio: `OscillatorNode` + `StereoPannerNode`
  (dukungan luas; fallback `ChannelMerger` bila perlu — UNVERIFIED sampai diuji),
  `AudioContext` hanya dibuat/dilanjutkan dari gestur pengguna (kebijakan autoplay
  browser). Batas: browser/OS dapat mencampur mono (aksesibilitas mono audio, Bluetooth
  mode panggilan) — hasil "kedua kanal sama" dapat berarti pengaturan, bukan kerusakan;
  UI menyebut kemungkinan ini. Titik sweep bergantung volume/perangkat/pendengaran —
  bukan audiogram.

### 2.10 Tes Gamepad — `tes-gamepad`

- **Identitas.** Nama: **Tes Gamepad / Controller**. Fungsi: memeriksa tombol, stik analog
  (termasuk drift), trigger, dan getaran controller. Pengguna: gamer PC, pembeli
  controller bekas/baru, pemilik stik yang drift.
- **Pengalaman interaktif.** **Diagram controller hidup** adalah panggungnya: gambar
  controller (SVG) yang tombolnya menyala saat ditekan, dua lingkaran sumbu stik dengan
  titik posisi yang bergerak real-time + jejak lintasan, batang trigger analog yang
  terisi mengikuti tekanan, readout angka sumbu (−1…1) dan tombol. **Deteksi drift
  terpandu**: instruksi "lepas semua stik, jangan sentuh 3 detik" → tool mengukur
  simpangan diam dan memberi vonis berlabel ambang ("diam di 0,03 — dalam toleransi
  umum" / "diam di 0,18 — indikasi drift", ambang dinyatakan sebagai panduan, bukan
  standar pabrik). Keadaan menunggu terdesain: "sambungkan controller lalu tekan tombol
  apa pun" dengan animasi menunggu (Gamepad API memang baru mengekspos perangkat sesudah
  interaksi). Pemilih bila lebih dari satu controller. Tombol **uji getaran** ≥52px
  hanya tampil bila `vibrationActuator` benar-benar ada (probe, bukan tampil-lalu-gagal).
  Nama/ID perangkat ditampilkan apa adanya dari browser.
- **Mobile.** **Desktop-first, dilabeli**: controller Bluetooth ke HP/tablet bekerja bila
  browser mengekspos Gamepad API (dukungan mobile UNVERIFIED §6); tanpa controller,
  halaman menjelaskan cara menyambungkan dan tetap menampilkan diagram sebagai pratinjau
  berlabel "belum ada controller terdeteksi" — bukan halaman kosong.
- **Hasil & riwayat.** Ringkasan: perangkat, tombol teruji x/y, simpangan diam per stik,
  indikasi drift. Kartu hasil PNG (diagram + angka drift) untuk bukti ke penjual.
  Riwayat ringkas per nama perangkat.
- **SEO.** Intent: "tes gamepad online", "gamepad test", "cek stik drift", "tes
  controller" (UNVERIFIED). Title draf: `Tes Gamepad Online — Cek Tombol, Stik & Drift |
  free-toolkits`. H1: `Tes Gamepad`. Meta draf: "Sambungkan controller dan lihat setiap
  tombol serta stik menyala langsung di browser. Cek drift stik analog dan trigger tanpa
  memasang aplikasi." Keywords: `tes gamepad`, `gamepad test`, `cek drift`, `tes
  controller`, `stik analog`. Tags: `tes gamepad online tanpa aplikasi`, `cek stik
  controller drift`, `uji tombol xbox playstation di browser`. FAQ: (1) Kenapa controller
  tidak terdeteksi? (tekan tombol dulu, kabel/Bluetooth, browser) (2) Berapa simpangan
  yang disebut drift? (ambang panduan §atas) (3) Controller apa saja yang didukung?
  (yang diekspos browser; pemetaan standar vs tidak) (4) Bisakah deadzone diatur di sini?
  (tidak; itu pengaturan game/OS — tool hanya mengukur) (5) Apakah data controller
  dikirim? (tidak). Tautan internal: `tes-keyboard`, `tes-mouse`, `tes-reaksi`.
  Rasional slug: frasa intent persis.
- **Engine & batas jujur.** JS murni: Gamepad API (`navigator.getGamepads()` dipolling
  dalam `requestAnimationFrame`, event `gamepadconnected`), pemetaan `mapping: "standard"`
  dilabeli; pemetaan non-standar ditampilkan sebagai indeks tombol mentah berlabel jujur,
  bukan ditebak namanya. Batas: polling dibatasi frame browser; getaran tidak tersedia
  di semua browser/perangkat (probe); dukungan Safari/Firefox & mobile UNVERIFIED (§6).

---

## 3. Arsitektur

### A. Keputusan engine: 10/10 JS murni + API platform — nol Wasm baru, nol dependensi baru

| Tool | API platform penentu | Dependensi |
|---|---|---|
| `tes-keyboard` | `KeyboardEvent.code`, keydown/keyup | — |
| `tes-mouse` | Pointer Events, `wheel`, `performance.now()` | — |
| `tes-mic` | `getUserMedia` audio, Web Audio `AnalyserNode`, `enumerateDevices` | — |
| `tes-webcam` | `getUserMedia` video, `track.getSettings()`, `requestVideoFrameCallback` (probe) | — |
| `tes-layar` | CSS/canvas pola, Fullscreen API, Wake Lock (probe) | — |
| `tes-refresh-rate` | `requestAnimationFrame` timestamp | — |
| `tes-reaksi` | `performance.now()`, Pointer Events | — |
| `typing-test` | event input/keydown + dataset kata lokal (§7.1) | dataset saja |
| `tes-speaker` | Web Audio `OscillatorNode` + `StereoPannerNode` | — |
| `tes-gamepad` | Gamepad API, `vibrationActuator` (probe) | — |

**Dinyatakan eksplisit: tidak ada modul Wasm baru di kategori ini** (bukan Go, bukan
TinyGo, bukan wasm pihak ketiga), tidak ada library baru yang diusulkan konsep ini, tidak
ada perubahan CSP, tidak ada origin eksternal. Grafik (CPS per detik, WPM, interval frame,
waveform) digambar canvas tulisan tangan mengikuti pola visualisasi proyek yang sudah ada.
Konsekuensi: kategori ini adalah kategori termurah sejauh ini untuk dibangun dan dirawat —
risiko utamanya bukan engine, melainkan **perbedaan perilaku API antar-browser/perangkat**
(§4.A, §6) dan **kejujuran label pengukuran**.

### B. Modul bersama & guardrail

- **Pola bersama kategori** (nama final di tahap perencanaan, mengikuti pola per-domain
  proyek): kartu hasil PNG (canvas 1200×630 + unduh + salin ringkasan), riwayat sesi lokal
  (`free.<slug>.history.v1`, maks. 20, hapus dari UI), keadaan izin/perangkat terdesain
  (ditolak/tidak ada/tidak didukung + langkah pemulihan), dan label privasi pratinjau.
  Mekanisme bersama boleh; **presentasi generik tidak** — setiap tool tetap punya
  panggungnya sendiri (§2), sesuai standar pemilik.
- **Siklus hidup perangkat (mengikat):** trek kamera/mic dan `AudioContext` dihentikan
  saat tombol Berhenti, saat navigasi SPA meninggalkan tool, dan saat halaman
  disembunyikan untuk waktu lama bila itu perilaku yang dinyatakan di UI. Tidak ada
  indikator kamera/mic yang menyala sesudah pengguna meninggalkan tool — ini janji
  privasi yang dapat diverifikasi pengguna dari indikator OS-nya sendiri.
- **Tanpa bg-jobs:** tidak ada pekerjaan panjang di kategori ini; semua pengukuran
  real-time di main thread dengan anggaran frame yang dijaga (canvas seperlunya,
  `requestAnimationFrame` berhenti saat arena tidak aktif). Render kartu hasil sekejap.
- **Penyimpanan:** hanya riwayat angka ringkasan + preferensi kecil (durasi/mode terakhir)
  di `localStorage` konvensi `free.*.v1`. Tidak ada gambar, suara, ketikan mentah, atau
  nama perangkat yang disimpan melebihi yang dinyatakan per tool; tombol hapus riwayat
  menghapus semuanya.
- **Struktur direktori (mengikuti pola kategori lain):** komponen per tool di
  `src/components/tools/`, logika bersama kategori di `src/lib/` (nama final di
  perencanaan), 10 entri registry `src/content/tools/*.json`, satu entri
  `CATEGORY_INTROS` + `CATEGORY_GRADIENTS['Tes Perangkat & Ketik'] = ['#0891b2','#7c3aed']`
  + 10 pasangan `TOOL_GRADIENTS` teraudit (§1.B).
- **Ukuran:** chunk JS per tool diukur dari `dist/` saat build dan dilaporkan (aturan
  ukur-dari-dist proyek); beranda & katalog tetap 0 chunk kategori ini dan 0 `.wasm` baru.

### C. SEO kategori

- **Intro kategori** (`CATEGORY_INTROS`, draf konsep — ditulis dari isi tool sebenarnya):
  1. "Sepuluh tes perangkat gratis yang berjalan langsung di browser: keyboard, mouse &
     CPS, mikrofon, webcam, layar & dead pixel, refresh rate, waktu reaksi, typing test
     Bahasa Indonesia, speaker stereo, dan gamepad. Sambungkan perangkatmu, tekan mulai,
     dan lihat hasilnya menyala, bergerak, dan terukur di depan mata — tanpa memasang
     aplikasi dan tanpa membuat akun."
  2. "Semua tes berjalan 100% lokal di perangkatmu. Kamera dan mikrofon hanya pratinjau:
     tidak direkam dan tidak dikirim ke server mana pun. Angka yang merupakan estimasi —
     polling rate, refresh rate, waktu reaksi — dilabeli apa adanya beserta metodenya,
     dan skor hanya tersimpan di perangkatmu sendiri."
- **Intent kategori:** tidak ada satu query kategori yang dominan; kategori ini menang
  lewat 10 halaman intent spesifik (§2) yang saling menautkan sebagai satu perjalanan
  "cek perangkat" (mis. cek laptop baru: `tes-layar` → `tes-keyboard` → `tes-webcam` →
  `tes-mic` → `tes-speaker`). Halaman kategori menargetkan frasa payung "tes perangkat
  online" secara wajar di title/intro tanpa memaksakan keyword stuffing.
- **Structured data:** per tool `WebApplication` + `SoftwareApplication` +
  `BreadcrumbList` (sudah ada di `src/lib/seo.ts`) + `FAQPage` dari FAQ §2; halaman
  kategori mengikuti pola kategori lain. FAQ tampil di halaman persis seperti di schema.
- **Tautan internal:** selain tautan per tool §2, setiap tool menaut ke minimal dua tool
  sekategori + tool live yang relevan (`tone-noise-generator`, `screen-webcam-recorder`,
  `qr-barcode-scanner` sesuai batas §1.C). Tautan balik dari tiga tool live itu adalah
  pekerjaan build satu baris per halaman, dicatat di plan — bukan retrofit diam-diam.
- **llms.txt & sitemap:** `public/llms.txt` dan `public/sitemap.xml` saat ini memuat 179
  tool / 193 loc; keduanya wajib bertambah 10 tool + 1 kategori dari registry yang sama
  (jangan disunting tangan menyimpang dari registry — ikuti mekanisme generasi yang
  berlaku saat build dan verifikasi jumlahnya, §3.D).

### D. Aritmetika situs sesudah kategori ini

Dihitung dari keadaan live terverifikasi (179 tool, 13 kategori, sitemap 193 loc =
179 + 13 + 1 beranda), N = 10 tool baru:

| Besaran | Sekarang (live) | Sesudah Kategori 16 | Aritmetika |
|---|---|---|---|
| Tool | 179 | **189** | 179 + 10 |
| Kategori | 13 | **14** | 13 + 1 |
| Sitemap (loc) | 193 | **204** | 193 + 10 + 1 = 189 + 14 + 1 ✓ |
| Halaman build | 194 | **205** | loc sitemap + 404 = 204 + 1 (cek sekarang: 193 + 1 = 194 ✓) |

Catatan: bila kategori konsep lain (14/15) dibangun lebih dulu, basisnya bergeser tetapi
delta kategori ini tetap +10 tool, +1 kategori, +11 loc, +11 halaman. Kegagalan hitung
klasik proyek ini adalah melupakan halaman kategori baru — aritmetika di atas
memasukkannya eksplisit. Angka final wajib diassert saat build, bukan disalin dari sini.

---

## 4. Matriks Dukungan & Mobile

### A. Dukungan browser per API (jujur; belum diuji = UNVERIFIED)

Konsep ini **tidak** mengklaim matriks versi browser dari ingatan model. Yang dikunci di
sini adalah perilaku yang wajib benar di browser mana pun, dan daftar yang wajib diuji
saat build (§6). Prinsipnya: **probe, jangan tebak** — fitur tampil hanya bila API-nya
benar-benar ada; bila tidak ada, keadaan terdesain yang menjelaskan, bukan tombol rusak.

| Kapabilitas | Tool | Perilaku wajib | Status |
|---|---|---|---|
| Keyboard/Pointer/Wheel events | keyboard, mouse, reaksi, typing | Universal; pemetaan `code` tombol eksotik diuji | Inti aman; tepi UNVERIFIED |
| `getUserMedia` kamera/mic | mic, webcam | Hanya dari klik; izin ditolak/tidak ada = keadaan terdesain | Alur aman; label perangkat & constraint per browser UNVERIFIED |
| `track.getSettings()` / fps kamera | webcam | Readout dari nilai aktual; "tidak dilaporkan browser" bila kosong | UNVERIFIED per browser |
| `requestVideoFrameCallback` | webcam | Probe; fallback rAF berlabel metode | UNVERIFIED (Safari/Firefox) |
| Fullscreen API | layar, webcam | Dari gestur; fallback viewport penuh berlabel | UNVERIFIED (khususnya iOS Safari) |
| Wake Lock | layar | Probe; tanpa itu, pengingat kecerahan | UNVERIFIED |
| Web Audio + `StereoPannerNode` | mic, speaker | Context dari gestur; gain awal rendah | Inti aman; panner fallback UNVERIFIED |
| Gamepad API + getaran | gamepad | Polling rAF; getaran hanya bila actuator ada | UNVERIFIED (Safari/Firefox/mobile) |
| `getCoalescedEvents()` | mouse (polling) | Probe; tanpa itu estimasi lebih kasar, dilabeli | UNVERIFIED per browser |

### B. Desktop-first vs mobile-valid (pelabelan yang tampil di UI)

| Tool | Kelas | Label & pengalaman mobile |
|---|---|---|
| `tes-keyboard` | **Desktop-first** | "Terbaik dengan keyboard fisik"; mode sentuh terlabel bukan pengujian fisik; keyboard Bluetooth bekerja penuh |
| `tes-mouse` | **Desktop-first** | Arena CPS sentuh sah dengan label skor tak sebanding; mode polling disembunyikan di sentuh murni |
| `tes-mic` | Mobile-valid | Penuh; pemilih perangkat menyusut vertikal |
| `tes-webcam` | Mobile-valid | Penuh; ganti kamera depan/belakang satu ketuk |
| `tes-layar` | Mobile-valid | Penuh; ketuk-ganti pola dirancang untuk ibu jari |
| `tes-refresh-rate` | Mobile-valid | Penuh; catatan refresh adaptif HP |
| `tes-reaksi` | Mobile-valid | Penuh; mode sentuh terpisah dari mouse |
| `typing-test` | Mobile-valid berlabel | Keyboard layar sah, skor tak sebanding; autocorrect dimatikan/diingatkan |
| `tes-speaker` | Mobile-valid berlabel | Tes kanal terbatas di speaker HP mono; headphone dianjurkan di muka |
| `tes-gamepad` | **Desktop-first** | Controller Bluetooth bila API diekspos; tanpa controller = keadaan menunggu terdesain |

Semua tool: kontrol ≥44×44px, aksi primer ≥52px (nyalakan kamera/mic ≥64px), arena
sebesar yang masuk akal, tidak ada makna yang hanya tersedia lewat hover, alternatif
non-gesture untuk setiap geser, dan screenshot review desktop + mobile 390px dalam
keadaan terisi/berinteraksi sebagai gerbang sebelum commit (standar pemilik).

---

## 5. Urutan Bangun yang Diusulkan

Bukan keputusan — usulan sequencing untuk tahap perencanaan, membuka dengan pasangan
top-10 #10 riset:

1. **Fondasi bersama tipis** — kartu hasil PNG, riwayat lokal, keadaan izin/perangkat,
   label privasi (dipakai semua tool; dibangun sekali, presentasi per tool tetap beda).
2. **`tes-keyboard`** — tanpa izin, tanpa dataset; membuktikan pola panggung + heatmap +
   kartu hasil. Pembuka kategori.
3. **`typing-test`** — pasangan pembuka; bergantung keputusan dataset §7.1, jadi keputusan
   itu diambil sebelum slice ini.
4. **`tes-reaksi` + `tes-mouse`** — arena skor shareable; memakai fondasi kartu/riwayat.
5. **`tes-layar` + `tes-refresh-rate`** — pasangan layar; fullscreen + pengukuran rAF.
6. **`tes-mic` + `tes-webcam`** — pasangan izin perangkat; disiplin izin & siklus hidup
   trek diuji paling keras di sini.
7. **`tes-speaker`** — Web Audio kanal; batas dengan `tone-noise-generator` diverifikasi.
8. **`tes-gamepad`** — API paling tak merata dukungannya; terakhir agar pola probe matang.
9. **Integrasi** — registry 10 tool, intro + gradien kategori, 10 gradien tool teraudit,
   tautan silang (termasuk tautan balik dari 3 tool live), llms.txt/sitemap, aritmetika
   §3.D diassert, audit overflow 390px + screenshot review keadaan terisi.

Setiap slice = satu unit kerja terverifikasi + satu commit lokal rapi berbahasa Indonesia
(aturan pemilik); push/deploy per milestone atas persetujuan Aris.

---

## 6. Register UNVERIFIED

Tidak satu pun butir di bawah boleh dikutip sebagai fakta di UI, SEO, atau plan sebelum
diverifikasi dengan cara yang disebut.

| # | Butir | Cara verifikasi |
|---|---|---|
| U1 | Volume pencarian semua query §2 (termasuk dugaan `tes-mic` > `tes-mikrofon`, `typing-test` > `tes-mengetik`) | Data keyword planner/Search Console sesudah live; sampai itu, urutan prioritas bersifat kualitatif dari riset sumber |
| U2 | Dukungan & perilaku Safari/Firefox untuk: label `enumerateDevices`, `track.getSettings()`, `requestVideoFrameCallback`, Fullscreen di iOS, Wake Lock, Gamepad API + getaran, `getCoalescedEvents()`, `StereoPannerNode` | Uji perangkat/browser nyata saat build; hasil masuk matriks §4.A sebagai fakta bertanggal |
| U3 | Pemetaan `KeyboardEvent.code` untuk tombol eksotik/media & layout non-QWERTY | Uji keyboard fisik beragam; tombol tak terpetakan tampil sebagai kode mentah berlabel |
| U4 | Ambang heuristik: chatter keyboard, double-click mouse, drift gamepad, zona level mic | Kalibrasi dengan perangkat sehat vs bermasalah yang diketahui; ambang tampil di UI sebagai panduan |
| U5 | Angka konteks "rata-rata manusia" reaksi & "WPM bagus untuk admin" | Sumber tepercaya dikutip saat build, atau tidak ditampilkan sama sekali |
| U6 | Perilaku viewport visual mobile saat keyboard layar terbuka (typing-test) | Uji HP Android + iOS nyata; WPM hidup tidak boleh tertutup keyboard |
| U7 | Lisensi & kualitas dataset kata typing (§7.1) | Keputusan pemilik + pencatatan sumber/lisensi di repo sebelum slice typing |
| U8 | Refresh adaptif (LTPO) & fps kamera di cahaya rendah pada perangkat nyata | Uji perangkat; label UI disesuaikan dengan temuan |

---

## 7. Keputusan Pemilik (dengan rekomendasi)

1. **Dataset kata `typing-test` — sumber & lisensi.** Opsi: (a) kurasi tangan ±200–400
   kata Indonesia paling umum oleh Muse, direview Aris (tanpa lisensi pihak ketiga);
   (b) daftar frekuensi kata dari korpus terbuka berlisensi permisif (sumber + lisensi
   dicatat, wajib diverifikasi U7); (c) menyalin daftar situs typing incumbent —
   **ditolak** (hak cipta kurasi tak jelas). **Rekomendasi: (a)** — paling bersih secara
   lisensi, cukup untuk mode kata umum, dan kata yang terasa janggal mudah diganti saat
   review; mode tanda baca/angka dibangkitkan dari daftar yang sama.
2. **Desain kartu hasil shareable.** Opsi: (a) satu templat bersama (gradien kategori,
   skor besar, tanggal, arc.ai.id) dengan aksen per tool; (b) desain unik penuh per tool.
   **Rekomendasi: (a)** — konsisten sebagai identitas kategori, murah dirawat, tetap
   berbeda aksennya (heatmap mini typing, diagram gamepad, denah layar); yang unik adalah
   datanya, bukan rangkanya. Kartu tidak pernah memuat gambar wajah/suara pengguna.
3. **Pelabelan desktop-first.** Opsi: (a) label jujur di atas workspace untuk
   `tes-keyboard`/`tes-mouse`/`tes-gamepad` + mode mobile terlabel (§4.B); (b) tanpa
   label, biarkan pengguna menemukan sendiri. **Rekomendasi: (a)** — kejujuran label
   adalah diferensiasi kategori ini; pengguna HP yang diberi tahu di muka tidak merasa
   ditipu halaman rusak.
4. **Tombol foto di `tes-webcam` v1?** Opsi: (a) tidak ada — pratinjau murni, janji
   "tidak direkam" sekuat mungkin, foto/rekam ke recorder; (b) tombol ambil foto lokal.
   **Rekomendasi: (a)** — batas dengan `screen-webcam-recorder` tetap tajam dan label
   privasi tidak perlu catatan kaki.
5. **Skor peringkat/persentil?** Opsi: (a) tanpa persentil — hanya terbaik pribadi +
   konteks kasar berlabel; (b) persentil dari distribusi karangan. **Rekomendasi: (a)**
   mutlak — tidak ada data populasi, mengarang persentil melanggar kejujuran pengukuran
   §1.D.5. Leaderboard server di luar cakupan (zero-backend).
6. **Mode angka & tanda baca typing di v1?** **Rekomendasi: ya, keduanya** — murah dari
   dataset yang sama, skor terpisah per mode; yang ditunda adalah mode kalimat/paragraf
   (butuh kurasi teks + lisensi tersendiri).

---

## 8. Kriteria Selesai Konsep → Build (ringkas)

Konsep ini siap dipecah menjadi plan bila Aris menyetujui/mengarahkan §7. Build dianggap
selesai per tool hanya bila: panggung interaktif §2 berfungsi dalam keadaan terisi
(bukan halaman kosong), keadaan gagal §1.D.6 terdesain dan teruji, label kejujuran
pengukuran tampil, kontrol memenuhi kontrak sentuh §4.B, screenshot review desktop +
mobile lolos, 0 console error & 0 external request pada smoke CDP, dan aritmetika §3.D
terassert pada integrasi akhir. Tool yang hanya lulus sebagai form statis **gagal**
Definition of Done kategori ini.
