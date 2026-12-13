# free-toolkits — Konsep Kategori 17: Acak, Permainan & Kreator Sosial (10 Tools)

**Status: KONSEP SAJA — belum dibangun, belum dijadwalkan.** Dokumen ini adalah
spesifikasi konsep untuk direview Aris sebelum perencanaan/build. Tidak ada kode,
registry, atau commit yang lahir dari dokumen ini.

**Perintah pemilik (Aris, 2026-12-12):** "buat semua konsep, dan pastikan
semuanya SEO friendly, dan tidak hanya form, tapi juga harus interaktif, UX yang
cerdas" — dengan standar yang berlaku verbatim: *"anda harus benar-benar
memikirkan setiap konsep pada setiap tools!!! interactive, rapi, animatif,
sesuai dengan tool..."*

**Sumber:** laporan riset `~/workspace/research_notes/ide-tools-baru-20261212/report.md`
(12 Desember 2026), cakupan kategori ini = usulan **K5. Acak, Permainan &
Kreator Sosial** ditambah ide **#9 Meme Generator**, **#21 Code to Image**, dan
**#22 OG Image Generator** yang rumah primernya dipindah ke kategori ini.
Format mengikuti `docs/concepts/kategori-11/spec.md`. Aturan repo:
`AGENTS.md` (skills wajib, commit per unit, Definition of Done).

**Kejujuran angka:** seluruh volume pencarian dalam dokumen ini **UNVERIFIED**
(riset sumber tidak mengukur volume; penilaian demand kualitatif dari pola query
dan keberadaan incumbent). Ukuran/lisensi library yang belum di-probe dari
tarball ditandai UNVERIFIED dan wajib di-probe sebelum build, sesuai pelajaran
size-gate proyek ini.

---

## 1. Posisi Kategori, Prinsip & Keputusan Headline

### A. Posisi dan rasional

Kategori 17 adalah **Acak, Permainan & Kreator Sosial** — slug kategori
`acak-permainan-kreator` (mengikuti `categorySlug()` di `src/lib/categories.ts`:
"Acak, Permainan & Kreator Sosial" → `acak-permainan-kreator`). Sepuluh tool:

| # | Slug | Nama Indonesia | Persona utama |
|---|---|---|---|
| 1 | `spin-wheel` | Roda Putar (Spin Wheel) | Guru/kelas, MC acara, komunitas |
| 2 | `acak-nama` | Acak Nama & Bagi Kelompok | Guru, panitia, komunitas |
| 3 | `bracket-turnamen` | Bracket Turnamen | Komunitas game/olahraga, panitia lomba |
| 4 | `bingo-generator` | Generator & Permainan Bingo | Guru, keluarga, panitia acara |
| 5 | `dadu-koin-kartu` | Dadu, Koin & Kartu | Pemain board game, keluarga |
| 6 | `truth-or-dare` | Truth or Dare Bahasa Indonesia | Teman/keluarga, komunitas |
| 7 | `og-image-generator` | Generator OG Image & Banner Sosmed | Kreator, blogger, UMKM |
| 8 | `kode-ke-gambar` | Kode ke Gambar | Developer-kreator |
| 9 | `meme-generator` | Meme Generator | Kreator, komunitas |
| 10 | `mockup-postingan` | Mockup Postingan (Berlabel) | Kreator, desainer, UMKM |

Rasional (dari riset K5): Games & Randomizers dan Social Media adalah dua
kategori terbesar kompetitor traffic (10015.io); arc baru punya satu tool acak
(`random-picker`). Kategori ini murah dibangun (JS canvas/DOM murni, nol Wasm
baru), sangat shareable, mobile-first secara alami, dan **fit zero-upload
sempurna** — daftar nama siswa, foto meme, dan logo UMKM tidak pernah
meninggalkan perangkat. Kelemahan yang diakui di muka: ini kategori *traffic*,
bukan diferensiasi privasi inti arc; nilainya di pintu masuk pengguna baru
(guru/kelas, kreator) yang kemudian menemukan katalog tepercaya.

**Dua persona, dua bahasa desain dalam satu kategori** — dan ini disengaja,
bukan dicampur rata:

- **Panggung kelas/acara** (tool 1–6): animasi adalah produknya. Hasil harus
  terbaca dari bangku belakang kelas: pemenang hero raksasa, mode presentasi
  fullscreen, satu tombol primer besar yang bisa ditekan sambil berdiri.
- **Studio kreator** (tool 7–10): kanvas adalah produknya. Edit langsung di
  atas hasil (WYSIWYG), pratinjau hidup tanpa tombol "generate", unduh gambar
  adalah aksi primer.

### B. Gradien kategori — diaudit programatik

Usulan: **`#db2777 → #f59e0b`** (pink-600 → amber-500: pesta/konfeti, keluarga
pink yang sama dengan arah media, diarahkan ke amber hadiah).

**Metode:** skrip Python mengekstrak seluruh pasangan `['#hex', '#hex']` dari
`src/lib/categories.ts` (mencakup `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` +
`BRAND_GRADIENT`) pada 2026-12-12: **203 pasangan terdaftar, 193 unik**.
**Hasil:** pasangan `#db2777 → #f59e0b` **tidak muncul** persis, dan arah
baliknya `#f59e0b → #db2777` juga tidak muncul — **bebas tabrakan**. Catatan
audit: `#db2777` sebagai warna awal sudah dipakai 3 pasangan lain
(`→#9333ea`, `→#831843`, `→#7c3aed`), dan `#f59e0b` belum pernah menjadi warna
akhir pasangan mana pun; kombinasi persisnya baru. Pasangan gradien 10 tool
individual adalah kewajiban tahap perencanaan dengan metode audit yang sama.

### C. Aritmetika situs (inkremen kategori ini sendiri)

| Besaran | Sekarang (live) | Sesudah kategori ini | Aritmetika |
|---|---|---|---|
| Tool | 179 | **189** | 179 + 10 |
| Kategori | 13 | **14** | 13 + 1 |
| Sitemap (loc) | 193 | **204** | 193 + 10 tool + 1 kategori |
| Halaman build | 194 | **205** | 194 + 10 + 1 |

Catatan: nomor "Kategori 17" adalah nomor konsep ekspansi, bukan jumlah
kategori live; bila kategori konsep lain mendarat lebih dulu, tabel ini
dihitung ulang dari basis saat itu — rumusnya tetap +10 tool, +1 kategori,
+11 loc sitemap, +11 halaman build.

### D. Prinsip non-negosiable

1. **100% client-side, zero-upload, CSP tidak berubah.** `connect-src 'self'`
   tetap; tidak ada origin eksternal baru, tidak ada font/gambar dari CDN,
   tidak ada analitik pihak ketiga. Gambar yang diunggah pengguna (meme, OG,
   mockup) dibaca lokal via File API/object URL dan tidak pernah dikirim.
2. **Animasi adalah produk, bukan hiasan** (aturan pemilik 2026-12-08,
   dirancang sejak konsep): roda berputar dengan fisika perlambatan, nama
   terkocok, dadu berguling, kartu terbalik, bracket yang hidup. Tool yang
   hasil akhirnya hanya teks di bawah form = GAGAL brief. Setiap animasi
   menghormati `prefers-reduced-motion` (hasil langsung tampil, tanpa putaran
   panjang) dan dapat dilewati dengan ketuk — **tanpa mengubah hasil**.
3. **Mobile UX dirancang, bukan sekadar responsif:** semua target sentuh
   ≥44×44px, aksi primer (Putar/Kocok/Unduh) **≥52px** di zona ibu jari,
   setiap gestur (seret, cubit, jentik) punya alternatif tombol/input yang
   setara, tidak ada makna yang hanya muncul lewat hover.
4. **Keadilan dinyatakan dan dapat diperiksa.** Semua hasil yang menentukan
   pemenang ditarik dari **CSPRNG** (`crypto.getRandomValues`) dengan
   *rejection sampling* tanpa bias modulo — pola yang sudah live di
   `random-picker`. **Pemenang diputuskan RNG terlebih dulu; animasi hanya
   berhenti pada hasil itu.** `Math.random` hanya boleh untuk partikel
   konfeti/jitter visual yang tidak menentukan hasil. Rincian per tool di §2.
5. **Hasil selalu bisa dibawa pulang:** unduh gambar hasil (PNG) sebagai aksi
   primer ≥52px, salin teks hasil (format ramah WhatsApp), dan untuk tool
   panggung: mode presentasi/fullscreen. Berbagi adalah loop pertumbuhan
   kategori ini; hasil yang tidak bisa dibagikan adalah fitur yang hilang.
6. **Kejujuran batas di UI, bukan di catatan kaki:** daftar kosong, nama
   duplikat, segmen terlalu banyak, kartu habis — semua berpesan jelas di
   tempatnya. Disclaimer undian (§2 per tool): bukan untuk perjudian,
   keputusan resmi, atau undian berhadiah yang diatur hukum.
7. **Anti-penipuan adalah fitur, bukan disclaimer:** `mockup-postingan`
   membawa label mockup yang **terbakar ke gambar hasil** (§2.10). Fake-chat
   tanpa penanda **ditolak** (§5).
8. **Lazy per tool; beranda & katalog bersih.** Nol modul Wasm baru. Chunk JS
   hanya di halaman tool masing-masing. Font tambahan (bila ada) self-host,
   lazy, dan hanya dimuat di tool yang memakainya.
9. **SEO dirancang per tool sejak konsep** (§2 per tool + §3.C): intent
   Indonesia, title/H1/meta, `keywords` **dan** `tags`, FAQ terlihat +
   `FAQPage` JSON-LD, tautan internal eksplisit, slug beralasan.

### E. Keputusan headline (detail & alternatif di §2/§7)

1. **`acak-nama` satu tool, dua mode** (Pilih Nama / Bagi Kelompok) — bukan
   dua halaman. Alasan SEO di §2.2.
2. **`dadu-koin-kartu` satu tool, tiga mode meja permainan** — bukan tiga
   halaman; dadu/koin murni sudah dimiliki `random-picker` (§4.A). Pembeda
   barunya adalah **kartu remi** dan presentasi meja permainan.
3. **`spin-wheel` dibedakan tegas dari roda berbobot `random-picker`:**
   segmen sama besar dari daftar nama/pilihan untuk panggung kelas, mode
   eliminasi, presentasi fullscreen — bukan audit peluang berbobot (§4.A).
4. **Konfeti & suara dibuat sendiri** (canvas + WebAudio sintesis), nol
   library, nol berkas audio — §3.A.
5. **Dataset truth-or-dare ditulis orisinal** dalam Bahasa Indonesia dengan
   tingkat keamanan konten; tidak menyalin dataset pihak ketiga (§2.6).
6. **Watermark mockup tidak dapat dihapus** pada gambar hasil (rekomendasi;
   keputusan pemilik §7.3).

---

## 2. Spesifikasi Per Tool

Pola halaman mengikuti ToolLayout yang berlaku: deskripsi ringkas di atas,
workspace langsung, detail lengkap + FAQ + cara pakai di bawah workspace.
Untuk setiap tool: **Identitas · Pengalaman interaktif · Mobile · Keadaan &
kejujuran · Keadilan · SEO · Engine · Batas jujur**.

### 2.1 `spin-wheel` — Roda Putar (Spin Wheel)

- **Identitas.** Nama: *Roda Putar — Spin Wheel Online*. Fungsi: memutar roda
  berisi nama/pilihan dari daftar pengguna untuk memilih satu pemenang secara
  acak di depan audiens. Target: guru memilih siswa presentasi, MC/panitia
  doorprize kelas & komunitas, kreator live. Use case khas: "siapa yang maju
  ke depan hari ini" diproyeksikan di kelas.
- **Pengalaman interaktif.** Roda canvas besar di tengah workspace, segmen
  berwarna bergantian dari palet kategori, nama terbaca radial. Daftar entri
  di panel samping (desktop) / bawah (mobile): tempel banyak baris sekaligus,
  tambah/hapus per baris, acak urutan segmen, impor dari tempelan kolom
  spreadsheet. Tombol **PUTAR** raksasa; roda berputar 4–7 detik dengan
  kurva perlambatan fisika (ease-out kubik), jarum penunjuk bergetar melewati
  tiap segmen dengan bunyi *tick* opsional yang melambat mengikuti roda,
  lalu berhenti tepat di pemenang: **pemenang hero** (nama besar + konfeti +
  bunyi kemenangan singkat opsional). Aksi hasil: **Unduh gambar pemenang**
  (kartu PNG berisi nama + roda mini + tanggal) primer ≥52px, **Salin teks**
  ("Pemenang: …"), **Hapus pemenang & putar lagi** (mode eliminasi untuk
  memilih beberapa orang tanpa pengulangan), riwayat pemenang sesi ini.
  **Mode presentasi**: fullscreen, hanya roda + tombol putar + pemenang,
  kontrol editor tersembunyi — dirancang untuk proyektor kelas. Daftar dapat
  disimpan lokal (localStorage `free.spin-wheel.v1`, dapat dihapus) agar guru
  tidak mengetik ulang daftar kelas tiap minggu; dinyatakan terang-terangan.
- **Mobile.** Roda memenuhi lebar layar; PUTAR ≥56px di zona ibu jari bawah;
  **jentik (flick) pada roda** untuk memutar dengan kecepatan mengikuti
  jentikan, tombol PUTAR selalu ada sebagai alternatif setara; ketuk roda saat
  berputar = lewati animasi ke hasil (hasil tidak berubah). Satu tangan penuh.
- **Keadaan & kejujuran.** Daftar kosong / 1 entri: tombol putar nonaktif
  dengan pesan "Tambahkan minimal 2 pilihan". Nama duplikat: peringatan
  terlihat "3 nama muncul lebih dari sekali — peluangnya ikut berlipat"
  (bukan diam-diam digabung; tombol "Hapus duplikat" disediakan). Batas
  berlabel: maks **100 segmen** (di atas itu teks tak terbaca; pesan jujur +
  arahkan ke `acak-nama`). Nama sangat panjang dipotong visual dengan elipsis
  di segmen, utuh di hero hasil.
- **Keadilan.** Segmen **sama besar, peluang sama** — dinyatakan di UI.
  Pemenang ditarik CSPRNG *rejection sampling* sebelum roda bergerak; sudut
  berhenti dihitung dari pemenang itu (+ jitter visual di dalam segmen).
  Bila pengguna butuh peluang berbobot, UI menautkan `random-picker`.
- **SEO.** Intent: "spin wheel online", "roda putar online", "spin wheel
  nama", "roda undian" (volume UNVERIFIED). Slug `spin-wheel` dipilih karena
  query-nya sendiri berbahasa Inggris di Indonesia — slug mengikuti query,
  judul mengikuti bahasa pengguna. Title/H1: "Roda Putar (Spin Wheel) Online —
  Acak Nama & Undian Kelas". Meta: "Putar roda berisi nama siswa atau pilihan
  untuk memilih pemenang secara acak. Mode presentasi kelas, eliminasi,
  unduh gambar pemenang — gratis, tanpa akun, daftar nama tidak diunggah."
  `keywords`: spin wheel, roda putar, roda undian, spin wheel nama, wheel of
  names. `tags`: guru, kelas, undian, doorprize, presentasi. FAQ (terlihat +
  schema): Apakah hasilnya benar-benar acak? Bisakah pemenang dihapus lalu
  putar lagi? Apakah daftar nama saya tersimpan/diunggah? Berapa maksimal
  nama? Tautan internal: `acak-nama` (daftar panjang), `random-picker`
  (peluang berbobot), `bingo-generator`, `truth-or-dare`.
- **Engine.** JS + canvas 2D tulisan tangan (segmen, teks radial, jarum);
  konfeti & suara bersama §3.A. Nol library. Ekspor kartu pemenang: canvas
  offscreen → PNG.
- **Batas jujur.** Disclaimer terlihat di bawah workspace: untuk permainan,
  kelas, dan acara komunitas — bukan alat undian berhadiah resmi, perjudian,
  atau keputusan yang diatur hukum; hasil tidak diaudit pihak ketiga.

### 2.2 `acak-nama` — Acak Nama & Bagi Kelompok

- **Keputusan bentuk: SATU tool, DUA mode.** Mode *Pilih Nama* dan mode
  *Bagi Kelompok* berbagi masukan yang sama persis (daftar nama) dan persona
  yang sama (guru/panitia); memisahnya jadi dua halaman menghasilkan dua
  halaman tipis yang berebut intent yang sama dan memaksa pengguna menempel
  daftar dua kali. Satu halaman kuat menargetkan kedua intent: title memuat
  keduanya, tiap mode punya H2 + paragraf + FAQ sendiri di bawah workspace,
  dan mode dapat ditautkan langsung via anchor (`#bagi-kelompok`). Bila data
  Search Console kelak membuktikan intent "bagi kelompok" berdiri sendiri,
  pemisahan adalah keputusan berbasis data, bukan tebakan (dicatat §7).
- **Identitas.** Nama: *Acak Nama & Bagi Kelompok*. Fungsi: memilih satu/beberapa
  nama acak dari daftar, atau membagi daftar menjadi kelompok/tim acak yang
  seimbang. Target: guru membagi kelompok diskusi/praktikum, panitia membagi
  tim lomba, komunitas arisan/giliran.
- **Pengalaman interaktif.** Area tempel daftar besar (satu nama per baris;
  menerima tempelan kolom Excel/Sheets dan daftar berkoma — diurai dan
  dipratinjau sebagai chip nama yang dapat dihapus per chip). Mode Pilih:
  tombol **KOCOK** ≥56px memicu animasi kocok — chip nama berputar/bertukar
  cepat ala slot lalu melambat dan berhenti pada pemenang hero; pilihan
  jumlah pemenang (1–N) dan tanpa pengulangan; pemenang dapat dikeluarkan
  dari putaran berikutnya. Mode Bagi Kelompok: stepper jumlah kelompok *atau*
  ukuran kelompok, lalu animasi kartu nama "terbang" satu per satu ke kolom
  kelompok (stagger), hasil akhir grid kelompok berwarna dengan jumlah
  anggota per kelompok; **Kocok Ulang** satu ketuk. Hasil: **Salin format
  WhatsApp** (teks berformat siap tempel ke grup kelas) dan **Unduh gambar
  hasil** primer ≥52px; mode presentasi fullscreen untuk proyektor.
  Simpan daftar lokal seperti `spin-wheel` (konvensi `free.*.v1` sama).
- **Mobile.** Chip dan stepper ≥44px; KOCOK/BAGI di zona ibu jari; grid
  kelompok menumpuk vertikal dengan kepala kelompok lengket; salin WhatsApp
  satu ketuk dari hasil (alur guru yang sebenarnya).
- **Keadaan & kejujuran.** Daftar <2 nama: pesan jelas per mode. Duplikat:
  ditandai di chip + peringatan + tombol hapus duplikat (tidak digabung
  diam-diam). Bagi kelompok: ukuran kelompok **berbeda paling banyak 1 orang**
  — dinyatakan dan dibuktikan di hasil (mis. 32 siswa / 5 kelompok =
  7,7,6,6,6); sisa tidak pernah dibuang diam-diam. Nama kosong/baris kosong
  diabaikan dan jumlahnya dilaporkan ("2 baris kosong diabaikan").
- **Keadilan.** Pengocokan Fisher–Yates penuh dengan CSPRNG; pilih-nama =
  ambil dari hasil kocokan yang sama (tanpa pengulangan secara konstruksi);
  bagi kelompok = kocok lalu bagi berurutan (round-robin) agar seimbang.
  Tidak ada "bobot" tersembunyi; guru yang butuh undian berbobot diarahkan
  ke `random-picker`.
- **SEO.** Intent: "acak nama", "pilih nama acak", "bagi kelompok acak",
  "bagi tim acak", "random name picker" (UNVERIFIED). Slug `acak-nama`
  (query Indonesia terkuat; mode kelompok hidup di title/H2/anchor). Title/H1:
  "Acak Nama & Bagi Kelompok Online — Pilih Siswa dan Tim Secara Acak". Meta:
  "Tempel daftar nama, lalu pilih pemenang acak atau bagi jadi kelompok yang
  seimbang. Salin hasil ke WhatsApp atau unduh gambarnya — gratis, tanpa
  akun, nama tidak diunggah." `keywords`: acak nama, bagi kelompok acak, bagi
  tim, random name picker, pilih nama acak. `tags`: guru, kelas, kelompok,
  tim, undian. FAQ: Bagaimana kelompok dibagi agar adil? Bisakah memilih
  lebih dari satu nama? Apakah nama siswa diunggah? Bisakah menyimpan daftar
  kelas? Tautan internal: `spin-wheel` (panggung visual), `bracket-turnamen`
  (tim yang sudah dibagi), `random-picker`.
- **Engine.** JS DOM + animasi CSS/FLIP tulisan tangan; ekspor gambar hasil
  via canvas. Nol library.
- **Batas jujur.** Disclaimer undian sama seperti §2.1. Daftar tersimpan
  lokal hanya di perangkat itu — dinyatakan, dapat dihapus satu klik.

### 2.3 `bracket-turnamen` — Bracket Turnamen

- **Identitas.** Nama: *Bracket Turnamen*. Fungsi: membuat bagan eliminasi
  tunggal (single elimination) dari daftar peserta/tim, mencatat skor, dan
  memajukan pemenang sampai juara. Target: komunitas game (MLBB/Valorant
  antar-kelas), panitia lomba sekolah/kantor, turnamen futsal RT.
- **Pengalaman interaktif.** Tempel daftar peserta → bracket tergambar hidup
  sebagai kolom babak (Perempat Final → Semifinal → Final → Juara) dengan
  garis penghubung; jumlah peserta bukan pangkat dua ditangani **bye**
  berlabel jelas. Unggulan (seeding): urutan manual (seret untuk menukar
  posisi) atau acak CSPRNG satu ketuk. Mencatat hasil: ketuk kartu peserta
  untuk menyatakan menang (animasi kartu meluncur ke babak berikutnya),
  atau isi skor (stepper) dan pemenang maju otomatis; **Urungkan** selalu
  ada. Juara tampil hero + konfeti. Hasil: **Unduh gambar bracket** (PNG
  lebar, primer ≥52px), **Salin ringkasan teks** untuk grup WhatsApp,
  mode presentasi fullscreen. Keadaan bracket tersimpan lokal
  (`free.bracket-turnamen.v1`) — turnamen antar-hari tidak hilang saat tab
  tertutup; dinyatakan + dapat dihapus.
- **Mobile.** Bracket digeser horizontal per babak dengan snap + indikator
  babak; alternatif non-geser: daftar pertandingan per babak yang dapat
  diketuk. Kartu peserta ≥48px tinggi; stepper skor ≥44px; tidak ada drag
  wajib (seret seeding punya alternatif tombol naik/turun).
- **Keadaan & kejujuran.** Peserta <2 / duplikat: pesan + tandai. Batas
  berlabel: **2–64 peserta** v1. Skor seri pada eliminasi: ditolak berpesan
  ("eliminasi tunggal tidak mengenal seri — tentukan pemenang"), bukan
  memajukan dua-duanya diam-diam. Mengubah peserta setelah ada hasil:
  peringatan bahwa hasil babak terkait akan direset.
- **Keadilan.** Satu-satunya keacakan adalah seeding acak opsional (CSPRNG
  Fisher–Yates); bracket sendiri deterministik dari hasil yang dicatat
  pengguna — dinyatakan agar tidak dikira tool "mengundi" pemenang.
- **SEO.** Intent: "bracket turnamen", "bagan turnamen online", "tournament
  bracket generator", "bagan lomba" (UNVERIFIED). Slug `bracket-turnamen`
  (istilah yang dipakai komunitas game Indonesia). Title/H1: "Bracket
  Turnamen Online — Bagan Eliminasi & Catat Skor". Meta: "Buat bagan
  turnamen eliminasi tunggal untuk 2–64 peserta, catat skor, dan unduh
  gambar bracket-nya. Gratis, tanpa akun, tersimpan di perangkatmu."
  `keywords`: bracket turnamen, bagan turnamen, tournament bracket, bagan
  lomba, eliminasi. `tags`: turnamen, lomba, esports, komunitas. FAQ: Apa itu
  bye? Bisakah seeding diacak? Apakah bracket tersimpan? Bisakah untuk
  double elimination? (jawaban jujur: belum, v1 eliminasi tunggal — §7).
  Tautan internal: `acak-nama` (bagi tim dulu), `spin-wheel` (undi hadiah),
  `dadu-koin-kartu`.
- **Engine.** JS DOM/SVG tulisan tangan (layout kolom + garis penghubung);
  ekspor PNG via canvas (gambar ulang model bracket, bukan screenshot DOM —
  hasil tajam di segala lebar). Nol library.
- **Batas jujur.** v1 eliminasi tunggal saja; double elimination dan round
  robin adalah kandidat fase 2 (§7.5), tidak dijanjikan di UI.

### 2.4 `bingo-generator` — Generator & Permainan Bingo

- **Identitas.** Nama: *Generator & Permainan Bingo*. Fungsi: membuat kartu
  bingo unik siap cetak **dan** memainkannya (pemanggil nomor). Target: guru
  (bingo kosakata/angka di kelas), keluarga, panitia acara/17-an.
- **Pengalaman interaktif.** Dua wajah dalam satu workspace. **Buat kartu:**
  mode Angka 75 (kartu 5×5 klasik B-I-N-G-O, tengah bebas) atau mode Kata
  Kustom (tempel daftar kata/istilah pelajaran, kartu terisi acak) → pratinjau
  lembar kartu hidup, stepper jumlah kartu, tiap kartu **dijamin unik**,
  unduh lembar cetak (PNG per lembar / PDF multi-halaman) primer ≥52px.
  **Main:** papan pemanggil 1–75, tombol **PANGGIL** ≥56px mengundi bola
  dengan animasi bola keluar + nomor hero besar, riwayat panggilan, ketuk
  nomor di papan untuk koreksi manual; kartu digital pemain dapat diketuk
  untuk menandai, deteksi menang (garis/penuh) beranimasi + konfeti.
  Mode presentasi fullscreen untuk pemanggil di depan kelas.
- **Mobile.** Sel kartu ≥44px untuk ditandai dengan ibu jari; PANGGIL di zona
  ibu jari; papan 75 nomor sebagai grid ringkas yang dapat diketuk;
  pratinjau cetak dapat dicubit-zoom dengan alternatif tombol zoom.
- **Keadaan & kejujuran.** Kata kustom <24 kata unik untuk kartu 5×5: pesan
  menyebut kekurangan persisnya ("butuh minimal 24 kata unik, kamu punya
  18"). Duplikat kata ditandai. Nomor habis: keadaan akhir jelas + tombol
  permainan baru. Keunikan kartu dinyatakan sebagai jaminan yang diperiksa
  (hash kartu), bukan klaim.
- **Keadilan.** Kartu dibuat sampling tanpa pengulangan CSPRNG per kolom
  (rentang B/I/N/G/O klasik); urutan panggilan adalah permutasi CSPRNG penuh
  yang ditarik di awal permainan (tanpa pengulangan secara konstruksi).
- **SEO.** Intent: "bingo generator", "kartu bingo", "buat kartu bingo",
  "bingo online", "bingo kata" (UNVERIFIED). Slug `bingo-generator`. Title/H1:
  "Generator Kartu Bingo & Permainan Bingo Online". Meta: "Buat kartu bingo
  angka atau kata yang unik dan siap cetak, lalu mainkan dengan pemanggil
  nomor acak. Gratis untuk kelas dan acara, tanpa akun."
  `keywords`: bingo generator, kartu bingo, bingo online, bingo kata, cetak
  bingo. `tags`: guru, kelas, permainan, acara, cetak. FAQ: Apakah tiap kartu
  berbeda? Bisakah bingo memakai kata pelajaran? Berapa kartu bisa dicetak?
  Apakah nomor panggilan bisa berulang? Tautan internal: `spin-wheel`,
  `acak-nama`, `truth-or-dare`.
- **Engine.** JS DOM/canvas; lembar cetak dirender canvas resolusi cetak
  (300dpi kelas A4) → PNG; PDF multi-lembar memakai pdf-lib yang sudah ada
  di proyek (lazy). Nol library baru.
- **Batas jujur.** Bukan bingo berhadiah uang/perjudian — disclaimer sama
  §2.1. Cetak warna bergantung printer pengguna; mode hemat tinta
  (hitam-putih) disediakan dan dilabeli.

### 2.5 `dadu-koin-kartu` — Dadu, Koin & Kartu

- **Keputusan bentuk: SATU tool, TIGA mode meja permainan** (Dadu / Koin /
  Kartu). Memisahnya jadi tiga halaman akan menduplikasi `random-picker`
  yang sudah live memiliki dadu d4–d100 dan lempar koin dengan audit
  keadilan (§4.A) dan memecah intent tipis. Satu halaman "meja permainan"
  menargetkan intent bermain (bukan audit), dengan **kartu remi sebagai
  kapabilitas yang benar-benar baru** dan presentasi visual besar sebagai
  pembeda. Batas dengan `random-picker` dinyatakan eksplisit di UI kedua
  halaman dan saling ditautkan.
- **Identitas.** Nama: *Dadu, Koin & Kartu — Meja Permainan*. Fungsi: melempar
  dadu visual, melempar koin, dan mengocok/mengambil kartu remi untuk
  bermain. Target: pemain board game/ular tangga yang dadunya hilang,
  keluarga, guru permainan kelas.
- **Pengalaman interaktif.** Meja permainan satu layar, tab mode besar.
  **Dadu:** 1–6 dadu d6 visual besar berguling (animasi putar 3D CSS/canvas,
  bayangan, bunyi ketukan opsional) dan berhenti pada wajah hasil; total
  tampil hero; riwayat lemparan sesi. **Koin:** koin 3D berputar di udara,
  mendarat Kepala/Ekor hero; hitungan sesi berlabel frekuensi observasi.
  **Kartu:** setumpuk 52 kartu remi (gambar kartu digambar sendiri —
  vektor/CSS, bukan aset berhak cipta), tombol **KOCOK** dengan animasi
  riffle sederhana, ketuk tumpukan untuk mengambil kartu teratas yang
  terbalik (flip) dengan animasi; kartu terambil berjejer, sisa tumpukan
  terhitung, kembalikan & kocok ulang; opsi sertakan 2 Joker. Hasil tiap
  mode dapat disalin sebagai teks; unduh gambar hasil tersedia (kartu/dadu
  hero) primer ≥52px.
- **Mobile.** Seluruh permukaan meja dapat diketuk untuk melempar/mengambil
  (target raksasa), tombol aksi ≥56px tetap ada; goyang perangkat
  (devicemotion) **tidak** dipakai v1 — izin sensor + aksesibilitas, dicatat
  sebagai kandidat (§7). Satu tangan, tanpa hover.
- **Keadaan & kejujuran.** Tumpukan habis: keadaan jelas + tombol kocok
  ulang, tidak pernah "mengambil" dari tumpukan kosong. Riwayat dinyatakan
  sebagai catatan sesi, bukan bukti keadilan dan bukan prediksi (pola
  kejujuran `random-picker` dipertahankan verbatim semangatnya).
- **Keadilan.** Wajah dadu, sisi koin, dan urutan kocokan kartu ditarik
  CSPRNG *rejection sampling* **sebelum** animasi; animasi berhenti pada
  hasil itu. Kocokan kartu Fisher–Yates penuh. Pengguna yang butuh dadu
  d4–d100 / statistik audit diarahkan ke `random-picker`.
- **SEO.** Intent: "dadu online", "lempar dadu", "lempar koin online",
  "kocok kartu", "ambil kartu acak" (UNVERIFIED; risiko kanibalisasi dengan
  `random-picker` untuk "dadu online" dicatat di §6 — mitigasi: intent
  halaman ini bermain/visual + kartu, `random-picker` audit/angka, title dan
  H2 dibedakan, tautan silang dua arah). Slug `dadu-koin-kartu` (Indonesia,
  menyebut ketiganya). Title/H1: "Dadu, Koin & Kartu Online — Lempar dan
  Kocok untuk Bermain". Meta: "Lempar dadu visual, lempar koin, dan kocok
  kartu remi 52 langsung di browser. Gratis, tanpa akun, hasil acak yang
  adil untuk permainanmu." `keywords`: dadu online, lempar koin, kocok kartu,
  kartu remi acak, dice roller. `tags`: permainan, board game, keluarga.
  FAQ: Apakah dadunya adil? Bisakah mengambil kartu tanpa pengulangan?
  Di mana dadu d20? (→ `random-picker`). Apakah ada Joker? Tautan internal:
  `random-picker`, `bracket-turnamen`, `truth-or-dare`, `bingo-generator`.
- **Engine.** JS + CSS 3D transform / canvas tulisan tangan; wajah kartu
  digambar vektor sendiri. Nol library, nol aset eksternal.
- **Batas jujur.** Untuk bermain; bukan alat taruhan/perjudian (§2.1).
  Bukan pengganti audit keacakan — itu `random-picker`.

### 2.6 `truth-or-dare` — Truth or Dare Bahasa Indonesia

- **Identitas.** Nama: *Truth or Dare Bahasa Indonesia*. Fungsi: kartu
  pertanyaan (Truth) dan tantangan (Dare) acak berbahasa Indonesia untuk
  dimainkan bergiliran. Target: teman nongkrong, keluarga, komunitas,
  ice-breaking kelas/kantor.
- **Pengalaman interaktif.** Panggung kartu: dua tumpukan kartu besar
  **TRUTH** dan **DARE**; ketuk satu → kartu terbalik (flip 3D) membuka
  pertanyaan/tantangan dengan tipografi besar terbaca dari jauh. Saklar
  tingkat keamanan konten: **Keluarga** (aman anak & orang tua) / **Teman**
  (lebih berani, tetap sopan) — pilihan terlihat sebelum bermain, bukan
  terkubur di pengaturan. Tombol **Lewati** selalu ada tanpa hukuman visual;
  **Kartu Berikutnya** ≥56px. Mode giliran opsional: tempel nama pemain,
  giliran berputar dengan nama pemain hero. Pengguna dapat menambah
  pertanyaan sendiri (tersimpan lokal, dinyatakan). Salin pertanyaan sebagai
  teks; unduh kartu sebagai gambar untuk dibagikan primer ≥52px. Mode
  presentasi fullscreen untuk ice-breaking.
- **Mobile.** Kartu memenuhi layar, ketuk di mana saja pada kartu untuk
  membalik; TRUTH/DARE sebagai dua target ≥64px berdampingan di zona ibu
  jari; geser (swipe) kartu untuk berikutnya dengan tombol setara.
- **Keadaan & kejujuran.** Dataset per tingkat tidak pernah mengulang kartu
  yang sama dalam satu sesi sampai habis (tandai "sudah keluar"); bila habis,
  dinyatakan dan ditawari kocok ulang. Pertanyaan kustom pengguna adalah
  tanggung jawab pengguna — dilabeli "kartu buatanmu" agar tidak dikira
  kurasi kami.
- **Keadilan.** Urutan kartu permutasi CSPRNG per tumpukan/tingkat; tidak ada
  pembobotan tersembunyi.
- **Dataset & keamanan konten (mengikat).** Dataset **ditulis orisinal**
  dalam Bahasa Indonesia oleh proyek (bukan menyalin daftar situs lain —
  lisensi dan kualitasnya tidak dapat diverifikasi), target awal **≥300
  kartu** (Truth/Dare × Keluarga/Teman), tersimpan sebagai data lokal di
  repo dan dapat diaudit siapa pun. Aturan kurasi tertulis: tanpa konten
  seksual/romantis eksplisit, tanpa alkohol/rokok, tanpa tantangan berbahaya
  fisik, tanpa mempermalukan/merendahkan, tanpa menyentuh SARA, tanpa
  memaksa membuka rahasia pribadi sensitif (kata sandi, keuangan, kesehatan).
  Tingkat Teman boleh lebih jenaka/menantang secara sosial, tetap dalam
  pagar yang sama. Setiap kartu melewati checklist kurasi sebelum masuk;
  cakupan dataset adalah keputusan pemilik (§7.1). Tidak ada tingkat
  "dewasa/pasangan" — ditolak di muka (§5).
- **SEO.** Intent: "truth or dare", "truth or dare bahasa indonesia",
  "pertanyaan truth or dare", "tantangan truth or dare" (UNVERIFIED). Slug
  `truth-or-dare` (istilah permainannya sendiri). Title/H1: "Truth or Dare
  Bahasa Indonesia — Kartu Pertanyaan & Tantangan Acak". Meta: "Main truth or
  dare dengan kartu pertanyaan dan tantangan berbahasa Indonesia, tingkat
  keluarga dan teman. Gratis, tanpa akun, aman untuk ice-breaking."
  `keywords`: truth or dare, pertanyaan truth or dare, tantangan, permainan
  kartu. `tags`: permainan, ice breaking, keluarga, teman. FAQ: Apakah aman
  untuk anak/keluarga? Bisakah menambah pertanyaan sendiri? Apakah pertanyaan
  berulang? Bisakah main bergiliran dengan nama pemain? Tautan internal:
  `spin-wheel` (pilih siapa kena giliran), `dadu-koin-kartu`,
  `bingo-generator`.
- **Engine.** JS DOM + CSS 3D flip; dataset JSON lokal lazy per halaman.
  Nol library, nol panggilan jaringan untuk pertanyaan.
- **Batas jujur.** Konten kurasi ringan untuk permainan sosial; tool tidak
  menilai jawaban dan tidak menyimpan apa yang pemain katakan (tidak ada
  input jawaban sama sekali — dinyatakan).

### 2.7 `og-image-generator` — Generator OG Image & Banner Sosmed

- **Identitas.** Nama: *Generator OG Image & Banner Sosmed*. Fungsi: membuat
  gambar pratinjau tautan (Open Graph 1200×630) dan banner sosmed dari
  template, teks, gradien, dan logo pengguna. Target: kreator, blogger,
  UMKM, pengelola komunitas. Ide riset #22; rumah primer di kategori ini.
- **Pengalaman interaktif.** Editor kanvas langsung: pratinjau hasil **adalah**
  permukaan edit — ketuk teks di kanvas untuk menyunting di tempat, seret
  elemen (judul, subjudul, logo) dengan garis bantu snap, chip template
  (gradien kategori situs, pola geometris, foto latar pengguna), chip ukuran
  (1200×630 OG, 1080×1080 persegi, 1080×1920 story, 1600×900 X/YouTube)
  dengan panduan zona aman per platform yang dapat dinyalakan. Teks
  menyesuaikan ukuran otomatis (auto-fit) dengan slider manual sebagai
  penimpa; pilihan font dari set self-host (§3.B); warna teks/aksen dari
  pemilih warna + palet. Bonus kreator: panel **salin meta tag** `og:` /
  `twitter:` siap tempel ke HTML. **Unduh PNG/JPG** primer ≥52px; pratinjau
  "seperti di WhatsApp/X" sebagai kartu mockup kecil di samping editor agar
  kreator melihat hasil dalam konteks, bukan hanya kanvas telanjang.
- **Mobile.** Kanvas diskalakan ke lebar layar dengan kontrol di bawahnya;
  seret elemen dengan jari (handle ≥44px) + tombol nudge arah sebagai
  alternatif presisi; chip ukuran/template ≥44px dapat digeser horizontal;
  unduh tetap di zona ibu jari.
- **Keadaan & kejujuran.** Teks terlalu panjang untuk ukuran terpilih:
  peringatan terlihat + auto-fit berhenti di ukuran minimum terbaca, tidak
  mengecilkan sampai tak terbaca diam-diam. Logo/gambar latar besar:
  dibaca lokal, batas berlabel (mis. maks 20 MB) dengan pesan sebelum
  diproses. Hasil dinyatakan apa adanya: platform dapat memotong/mengompres
  ulang gambar — zona aman adalah panduan, bukan jaminan tampilan.
- **Keadilan.** Tidak ada keacakan penentu hasil; tombol "acak template"
  opsional memakai `Math.random` visual dan dilabeli sebagai inspirasi.
- **SEO.** Intent: "og image generator", "buat og image", "banner sosmed",
  "gambar pratinjau tautan" (UNVERIFIED). Slug `og-image-generator` (istilah
  teknis yang dicari kreator). Title/H1: "Generator OG Image 1200×630 &
  Banner Sosmed Online". Meta: "Buat gambar Open Graph dan banner sosmed
  dari template, teks, dan logomu langsung di browser. Unduh PNG, salin meta
  tag — gratis, tanpa akun, tanpa watermark." `keywords`: og image generator,
  open graph, banner sosmed, thumbnail. `tags`: kreator, blog, umkm, sosmed.
  FAQ: Ukuran OG image yang benar? Apakah ada watermark? Bisakah memakai
  logo sendiri? Bagaimana memasang meta tag-nya? Tautan internal:
  `screenshot-mockup` (bingkai screenshot), `mockup-postingan`,
  `meme-generator`, `qr-code-generator` (QR di banner).
- **Engine.** JS canvas 2D tulisan tangan (layout template sebagai data,
  render ulang penuh tiap perubahan — deterministik dan tajam); font
  self-host via FontFace + `document.fonts.ready` sebelum render ekspor
  (§3.B). Gambar pengguna lokal via object URL; canvas tidak pernah
  ternoda (tainted) karena tidak ada origin eksternal. Nol library.
- **Batas jujur.** Bukan Canva: template terbatas dan dinyatakan; menang di
  kecepatan, privasi, dan tanpa watermark/akun. Font/logo pengguna adalah
  tanggung jawab lisensi pengguna bila mereka mengunggah aset sendiri —
  tool tidak menyediakan aset stok berhak cipta.

### 2.8 `kode-ke-gambar` — Kode ke Gambar

- **Identitas.** Nama: *Kode ke Gambar*. Fungsi: mengubah potongan kode
  menjadi gambar cantik siap dibagikan ke sosmed/blog. Target:
  developer-kreator, pengajar pemrograman. Ide riset #21; rumah primer di
  kategori ini.
- **Pengalaman interaktif.** Editor kode di kiri/atas, gambar hasil hidup di
  kanan/bawah — setiap ketikan langsung ter-render di kanvas hasil berjendela
  (titik-titik jendela macOS, judul berkas yang dapat disunting). Kontrol
  langsung terasa: chip tema (gelap/terang + beberapa palet), slider padding,
  slider radius sudut, slider ukuran font, saklar nomor baris, pilihan bahasa
  (deteksi sederhana + penimpa manual), latar gradien dari palet situs.
  Seret tepi kanvas untuk mengubah lebar dengan snap. **Unduh PNG** primer
  ≥52px (skala 2× untuk ketajaman, dinyatakan), **Salin gambar** ke clipboard
  bila browser mendukung (diprobe, tombol disembunyikan bila tidak).
- **Mobile.** Editor dan pratinjau menumpuk; pratinjau lengket di atas saat
  menyunting; slider ≥44px; unduh di zona ibu jari. Mengetik kode di HP
  memang sempit — dinyatakan dengan jujur lewat layout, bukan disembunyikan:
  tempel dari clipboard adalah alur mobile utama dan tombol tempel disediakan.
- **Keadaan & kejujuran.** Kode sangat panjang/lebar: batas berlabel
  (mis. maks 200 baris / 120 kolom untuk gambar terbaca) dengan pesan yang
  menyebut baris terpanjang; tidak memotong diam-diam. Bahasa tak dikenal:
  render polos berlabel "tanpa pewarnaan", bukan menebak.
- **Keadilan.** Tidak ada keacakan.
- **SEO.** Intent: "code to image", "kode ke gambar", "screenshot kode",
  "carbon code" (UNVERIFIED). Slug `kode-ke-gambar` (Indonesia; intent lokal
  yang belum dilayani incumbent berbahasa Inggris). Title/H1: "Kode ke Gambar
  Online — Ubah Snippet Jadi Gambar Cantik". Meta: "Tempel kode, pilih tema,
  unduh gambar snippet yang rapi untuk sosmed dan blog. Gratis, tanpa akun,
  kode tidak diunggah." `keywords`: kode ke gambar, code to image, screenshot
  kode, snippet. `tags`: developer, kreator, sosmed. FAQ: Bahasa apa saja
  yang diwarnai? Apakah kode saya diunggah? Bisakah salin gambar langsung?
  Berapa resolusi hasilnya? Tautan internal: `og-image-generator`,
  `screenshot-mockup`, tool developer kategori kode (JSON formatter, regex
  tester) sebagai tautan silang eksplisit.
- **Engine.** Pakai ulang tokenizer pewarnaan yang sudah ada
  (`src/lib/dev-pipeline/highlight.ts`, tulisan tangan tanpa library, bahasa
  json/go/ts/xml/sql/yaml/toml) — tetapi outputnya saat ini HTML `<span>`;
  render canvas membutuhkan **aliran token** murni. Konsep ini mensyaratkan
  refactor tokenizer menjadi fungsi token murni yang dites Node (HTML dan
  canvas sama-sama mengonsumsi token yang sama), bukan library highlight
  baru. Penambahan bahasa (python, php, java, bash) adalah set kata kunci
  tambahan pada tokenizer yang sama — murah, tetapi tiap bahasa wajib fixture.
  Font kode: JetBrains Mono self-host yang sudah ada (§3.B). Jalur DOM +
  foreignObject SVG→canvas **ditolak**: rapuh terhadap CSP/font dan hasil
  tak deterministik antar-browser.
- **Batas jujur.** Pewarnaan adalah tokenizer ringan, bukan parser penuh —
  kode eksotis dapat terwarnai tidak sempurna; dinyatakan, dan hasil gambar
  selalu dapat diperiksa sebelum unduh.

### 2.9 `meme-generator` — Meme Generator

- **Identitas.** Nama: *Meme Generator*. Fungsi: menambah teks meme (atas/
  bawah/bebas) pada gambar pengguna sendiri. Target: kreator, komunitas,
  admin sosmed. Ide riset #9; rumah primer di kategori ini.
- **Pengalaman interaktif.** Unggah/tempel gambar → kanvas edit langsung:
  teks atas & bawah klasik terisi contoh yang dapat diketuk untuk disunting
  di tempat, seret teks ke mana saja, cubit/slider ukuran, slider ketebalan
  outline, pilihan font meme (display tebal self-host §3.B + Inter),
  tambah kotak teks bebas, stiker bentuk/teks sederhana yang digambar
  sendiri. Pratinjau adalah hasil; **Unduh PNG/JPG** primer ≥52px, salin
  gambar bila didukung. Chip rasio (asli, 1:1, 4:5, 9:16) dengan panduan
  potong.
- **Mobile.** Seret teks dengan jari (area sentuh teks diperluas ≥44px),
  cubit untuk ukuran dengan slider setara, unduh di zona ibu jari; tempel
  gambar dari clipboard didukung di mana browser mengizinkan (diprobe).
- **Keadaan & kejujuran.** Tanpa gambar: keadaan awal mengundang unggah/tempel,
  bukan kanvas kosong membingungkan. Gambar sangat besar: batas berlabel +
  penurunan skala dinyatakan. Teks keluar kanvas: dijepit terlihat.
- **Keadilan.** Tidak ada keacakan penentu hasil.
- **SEO.** Intent: "meme generator", "buat meme online", "generator meme"
  (UNVERIFIED). Slug `meme-generator`. Title/H1: "Meme Generator Online —
  Buat Meme dari Gambarmu Sendiri". Meta: "Tambahkan teks atas-bawah ke
  gambarmu, atur ukuran dan outline, lalu unduh meme-nya. Gratis, tanpa
  akun, tanpa watermark, gambar tidak diunggah." `keywords`: meme generator,
  buat meme, meme online. `tags`: kreator, sosmed, hiburan. FAQ: Apakah ada
  watermark? Bisakah memakai gambar sendiri? Apakah gambar saya diunggah?
  Ukuran apa untuk Instagram? Tautan internal: `og-image-generator`,
  `mockup-postingan`, `screenshot-mockup`, tool gambar (kompres/potong).
- **Engine.** JS canvas 2D tulisan tangan; teks dengan outline
  (`strokeText` + `fillText`), font self-host dimuat via FontFace sebelum
  ekspor. Nol library.
- **Batas jujur (lisensi, mengikat).** **Tidak ada pustaka template meme
  terkenal** — gambar meme populer adalah karya berhak cipta; v1 hanya gambar
  pengguna sendiri (+ latar polos/gradien buatan sendiri). Ini dinyatakan di
  UI sebagai pilihan, bukan kekurangan yang disembunyikan. Tanggung jawab
  hak atas gambar yang diunggah ada pada pengguna.

### 2.10 `mockup-postingan` — Mockup Postingan (Berlabel Jelas)

- **Identitas.** Nama: *Mockup Postingan — Berlabel Mockup*. Fungsi: membuat
  gambar contoh tampilan postingan sosmed generik untuk presentasi, portofolio,
  dan materi ajar. Target: kreator, desainer, UMKM, pengajar literasi digital.
- **Anti-penipuan adalah desainnya (mengikat).** Tool ini **bukan** fake-chat/
  fake-post generator: (1) bingkai bersifat **generik** (tidak meniru persis
  UI platform tertentu, tanpa logo platform); (2) pil **"MOCKUP"** terlihat
  pada bingkai; (3) **watermark "MOCKUP — contoh tampilan" terbakar ke gambar
  hasil** dan tidak dapat dimatikan (rekomendasi §7.3); (4) identitas bawaan
  fiktif jelas (`@namakamu`, avatar inisial); (5) **tidak ada lencana
  terverifikasi (centang biru)** dan tidak ada penanda akun resmi; (6) angka
  suka/komentar dapat diisi untuk keperluan mockup desain tetapi selalu
  berdampingan dengan label mockup pada gambar yang sama. Fake-chat tanpa
  penanda ditolak (§5) — tool ini adalah bentuk jujurnya.
- **Pengalaman interaktif.** Editor kanvas langsung seperti §2.7: ketuk nama,
  handle, teks postingan, dan angka untuk menyunting di tempat; unggah foto
  postingan/avatar lokal (atau avatar inisial berwarna); chip gaya bingkai
  (terang/gelap), chip rasio (1:1, 4:5, 9:16); pratinjau hidup selalu
  menunjukkan label mockup persis seperti hasil ekspor — tidak ada keadaan
  "bersih" yang hanya ada di editor. **Unduh PNG** primer ≥52px.
- **Mobile.** Sama seperti editor kreator lain: kanvas diskalakan, kontrol
  ≥44px di bawah, unduh di zona ibu jari, seret foto dengan alternatif
  tombol geser.
- **Keadaan & kejujuran.** Teks sangat panjang dijepit dengan peringatan.
  Pernyataan tujuan terlihat di workspace: "Untuk presentasi & portofolio.
  Hasil selalu berlabel mockup agar tidak disalahgunakan sebagai bukti
  postingan asli."
- **Keadilan.** Tidak ada keacakan.
- **SEO.** Intent: "mockup postingan", "mockup instagram", "contoh postingan"
  (UNVERIFIED) — intent ditargetkan adalah mockup desain yang sah, bukan
  "fake post"; kata "fake/palsu" **tidak** dipakai di title/keywords.
  Slug `mockup-postingan`. Title/H1: "Mockup Postingan Sosmed Berlabel —
  untuk Presentasi & Portofolio". Meta: "Buat gambar contoh postingan sosmed
  generik berlabel mockup untuk presentasi dan portofolio. Gratis, tanpa
  akun, foto tidak diunggah." `keywords`: mockup postingan, mockup sosmed,
  contoh postingan, mockup instagram. `tags`: kreator, desainer, umkm,
  presentasi. FAQ: Apakah watermark bisa dihapus? (Tidak — dan alasannya.)
  Bisakah meniru akun tertentu? (Tidak disediakan; bingkai generik.) Untuk
  apa tool ini? Apakah foto saya diunggah? Tautan internal:
  `screenshot-mockup` (bingkai screenshot asli), `og-image-generator`,
  `meme-generator`.
- **Engine.** JS canvas 2D tulisan tangan; semua elemen digambar sendiri
  (ikon hati/komentar/bagikan sebagai vektor generik sendiri, bukan aset
  platform). Nol library.
- **Batas jujur.** Label mockup mengurangi, bukan menghilangkan, risiko
  penyalahgunaan (gambar tetap dapat disunting pihak lain) — dinyatakan apa
  adanya; yang tool ini jamin adalah hasil keluarannya tidak pernah bersih
  dari penanda.

---

## 3. Arsitektur Bersama, SEO Kategori & Engine

### A. Modul bersama (dibangun sekali, dipakai 10 tool)

Mengikuti pola pipeline per-domain proyek (audio-pipeline, dev-pipeline),
kategori ini berbagi fondasi berikut — nama final di tahap perencanaan:

- **`acak-pipeline` (RNG adil):** satu-satunya sumber keacakan penentu hasil.
  `crypto.getRandomValues` + *rejection sampling* (tanpa bias modulo),
  Fisher–Yates, sampling tanpa pengulangan, permutasi. Murni dan dites Node
  (distribusi + tepi rentang), pola yang sama dengan yang sudah live di
  `random-picker` — diekstrak/dipakai ulang, bukan ditulis ulang per tool.
  `Math.random` dilarang untuk hasil; hanya partikel visual.
- **Konfeti DIY:** canvas overlay tulisan tangan (±100–150 baris: partikel
  persegi/lingkaran, gravitasi, putaran, warna palet kategori), menghormati
  `prefers-reduced-motion`, berhenti sendiri, tidak memblokir interaksi.
  Library konfeti pihak ketiga **tidak dipakai**: DIY menghindari pertanyaan
  lisensi/ukuran sepenuhnya untuk efek sekecil ini (bila perencanaan ingin
  library, lisensi + ukuran tarball wajib di-probe dulu — UNVERIFIED saat ini).
- **Suara DIY:** WebAudio sintesis (tick roda, ketukan dadu, fanfare pendek
  pemenang, flip kartu) — nol berkas audio, nol lisensi, volume rendah,
  saklar bisu yang diingat lokal. Suara hanya mulai setelah gestur pengguna
  (kebijakan autoplay browser sekaligus kesopanan kelas). Default nyala/mati:
  keputusan pemilik §7.2.
- **Mode presentasi:** fullscreen (`requestFullscreen` diprobe; fallback
  tampilan panggung tanpa chrome halaman bila tidak didukung, mis. iPhone
  Safari), tipografi hero, kontrol minimal ≥56px, keluar dengan Esc/ketuk.
  Dipakai tool 1, 2, 3, 4, 6.
- **Ekspor gambar hasil:** satu jalur canvas offscreen → PNG (dan JPG untuk
  editor kreator), nama berkas bermakna (`pemenang-spin-wheel.png`,
  `kelompok-acak.png`, …), salin gambar ke clipboard di belakang probe
  `ClipboardItem`. Unduhan iOS mendarat di Files — salinan UI jujur soal itu
  di perangkat sentuh Apple (pelajaran Kategori 11).
- **Daftar nama bersama:** pengurai tempelan (baris/koma/kolom spreadsheet),
  deteksi duplikat, chip editor, simpan lokal `free.<slug>.v1` — dipakai
  `spin-wheel`, `acak-nama`, `bracket-turnamen`, mode giliran
  `truth-or-dare`. Satu implementasi, empat permukaan.
- **Penyimpanan:** default tanpa simpan; yang disimpan hanya daftar nama /
  keadaan bracket / pertanyaan kustom / preferensi suara-konfeti, semuanya
  lokal, dinyatakan, dapat dihapus satu klik. Tidak ada riwayat hasil yang
  dikirim ke mana pun; riwayat sesi hidup di memori halaman.

### B. Font untuk editor kreator (OG / meme / kode / mockup)

- **Sudah ada dan dipakai ulang:** Inter (48.256 B woff2) dan JetBrains Mono
  (31.432 B woff2), self-host di `public/fonts/`, CSP `font-src 'self'`
  sudah mengizinkan. Keduanya keluarga OFL — teks lisensi wajib diverifikasi
  ada/tercatat di repo pada tahap build sebelum diklaim di halaman.
- **Tambahan yang diusulkan (maksimal dua):** satu font display tebal untuk
  meme/judul OG (kelas Anton/Archivo Black, OFL) dan, bila perlu, satu font
  aksen untuk template OG. Syarat mengikat: lisensi OFL terverifikasi dari
  sumber resmi, self-host subset woff2 (latin + tanda baca Indonesia),
  lazy hanya di tool pemakai, anggaran **≤60 KB per font** — ukuran subset
  aktual **UNVERIFIED** sampai di-probe; bila melebihi anggaran, font
  dipotong/diganti, bukan anggaran dilonggarkan diam-diam.
- **Render kanvas:** font dimuat eksplisit via `FontFace` +
  `document.fonts.ready` sebelum render ekspor, agar gambar hasil tidak
  pernah memakai font fallback diam-diam. Font dari CDN (Google Fonts)
  **ditolak** oleh CSP dan prinsip zero-external.

### C. SEO kategori

- **Intro kategori** (`CATEGORY_INTROS`, slug `acak-permainan-kreator`):
  sudutnya adalah *panggung + studio* — "sepuluh tool gratis untuk memilih,
  bermain, dan membuat konten langsung di browser: roda putar dan acak nama
  untuk kelas, bracket dan bingo untuk acara, dadu-koin-kartu dan truth or
  dare untuk bermain, serta generator OG image, kode ke gambar, meme, dan
  mockup postingan berlabel untuk kreator" + paragraf privasi zero-upload
  (daftar nama siswa dan foto tidak diunggah) + kejujuran keadilan CSPRNG.
  Title kategori: "Acak, Permainan & Kreator Sosial — Tool Gratis Online".
- **Structured data:** ToolLayout saat ini mengeluarkan `SoftwareApplication`
  + `BreadcrumbList` (terverifikasi dari `src/layouts/ToolLayout.astro`).
  Kategori ini mensyaratkan tambahan **`FAQPage`** per tool — dengan syarat
  keras FAQ yang sama **terlihat** di halaman di bawah workspace (schema
  tanpa konten terlihat adalah spam schema; tidak dilakukan). Ini perubahan
  platform kecil (field `faq` di registry + render + JSON-LD) yang bermanfaat
  untuk seluruh katalog, dicatat sebagai prasyarat build §8.
- **`keywords` DAN `tags`:** skema registry saat ini (`src/content.config.ts`)
  hanya mengenal `keywords`; sebagian JSON tool live membawa `tags` yang
  terbuang oleh zod. Konsep ini menuliskan keduanya per tool (§2); tahap
  build wajib menambahkan `tags` ke skema (dan memakainya untuk pencarian/
  terkait) atau melipat tags ke keywords secara eksplisit — tidak boleh ada
  field yang diam-diam terbuang.
- **Tautan internal:** "Alat Terkait" otomatis se-kategori (maks 8, alfabetis)
  sudah ada; di atasnya tiap tool punya tautan silang eksplisit §2 ke tool
  kategori lain yang relevan (terutama `random-picker`, `screenshot-mockup`,
  `qr-code-generator`) — dirender sebagai bagian tautan di bawah workspace,
  bukan disembunyikan di teks deskripsi.
- **Sitemap & llms.txt:** +11 loc (10 tool + 1 kategori) → 204; `llms.txt`
  wajib memuat kategori + 10 tool baru (generatornya diverifikasi di tahap
  build agar tidak ada daftar manual yang tertinggal). Canonical, OG situs,
  dan robots mengikuti pola yang berlaku; tidak ada halaman varian tipis
  (mode adalah anchor/H2, bukan URL terpisah).
- **Slug rationale ringkas:** mengikuti query pengguna Indonesia apa adanya —
  Inggris bila query-nya Inggris (`spin-wheel`, `truth-or-dare`,
  `og-image-generator`, `meme-generator`, `bingo-generator`), Indonesia bila
  query-nya Indonesia (`acak-nama`, `bracket-turnamen`, `dadu-koin-kartu`,
  `kode-ke-gambar`, `mockup-postingan`). Seluruh 10 slug diperiksa terhadap
  179 slug registry live pada 2026-12-12: **nol tabrakan**.

### D. Engine ringkas

10/10 JavaScript native (canvas 2D + DOM + WebAudio). Nol Wasm baru, nol
library baru yang direncanakan, nol perubahan CSP, nol origin eksternal.
Satu-satunya pemakaian ulang lintas kategori: tokenizer highlight
(`kode-ke-gambar`, dengan refactor aliran token §2.8), pdf-lib lazy
(lembar bingo), palet gradien kategori (template OG/meme), dan pola RNG
`random-picker`. Ukuran chunk produksi final diukur dari `dist/` di tahap
build dan dilaporkan — konsep ini tidak mengutip angka bundle yang belum
diukur.

---

## 4. Resolusi Overlap dengan Tool yang Sudah Live

Registry live diperiksa penulis konsep (179 tool): tidak ada tool bingo,
bracket, truth-or-dare, OG, meme, atau mockup postingan. Overlap yang dijaga
adalah tiga tool berikut — tidak satu pun diduplikasi.

### A. `random-picker` (live, Matematika) vs `spin-wheel` + `dadu-koin-kartu` + `acak-nama`

`random-picker` yang live sudah berisi: generator angka, **dadu d4–d100**,
**lempar koin** dengan hitungan observasi, dan **roda berbobot** dengan
persen peluang eksplisit — semuanya berbingkai *keadilan yang dapat diaudit*.
Karena itu batasnya digambar tegas:

| | `random-picker` (live) | Kategori 17 |
|---|---|---|
| Roda | Berbobot, persen peluang terlihat, untuk undian yang perlu diaudit | `spin-wheel`: segmen sama besar dari daftar nama, panggung kelas, eliminasi, presentasi |
| Dadu/koin | d4–d100 + statistik observasi | `dadu-koin-kartu`: d6 visual + koin + **kartu remi**, meja bermain |
| Nama | — (angka, bukan daftar nama) | `acak-nama`: daftar nama, pilih & bagi kelompok |

Kedua arah saling menautkan dengan kalimat pembeda yang sama. Risiko
kanibalisasi query "dadu online"/"spin wheel" dicatat §6; mitigasinya adalah
diferensiasi intent di title/H1/H2/FAQ, bukan halaman duplikat.

### B. `screenshot-mockup` (live, Gambar & Grafik) vs `og-image-generator` + `mockup-postingan`

`screenshot-mockup` memberi **bingkai browser/HP + latar gradien pada
screenshot yang sudah ada**. `og-image-generator` **menyusun** banner dari
teks/template/logo; `mockup-postingan` **menyusun contoh postingan generik
berlabel**. Tiga pekerjaan berbeda, saling ditautkan; tidak ada primitif
bingkai yang dibangun ulang.

### C. `qr-code-generator` (live, Arsip) vs editor kreator

Tidak ada tumpang tindih fungsi; hubungannya adalah alur kreator: QR yang
dibuat di `qr-code-generator` ditempel pengguna ke banner/mockup. Tautan
silang satu arah dari `og-image-generator`/`mockup-postingan`; kategori ini
tidak membangun generator QR sendiri.

---

## 5. Arah yang Ditolak (dari riset §5, yang relevan)

- **Fake-chat / fake-post generator tanpa penanda** — risiko penipuan;
  bentuk jujurnya adalah `mockup-postingan` berlabel terbakar (§2.10).
- **Credit-card generator** — penyalahgunaan; tidak ada hubungannya dengan
  kategori ini dan tidak akan ditambahkan sebagai "tool acak".
- **Tingkat truth-or-dare dewasa/pasangan** — di luar pagar keamanan konten
  §2.6; kategori ini untuk kelas, keluarga, dan komunitas.
- **Pustaka template meme terkenal / aset platform** — hak cipta; hanya
  gambar pengguna dan elemen buatan sendiri (§2.9, §2.10).
- **Halaman varian tipis per mode** (mis. URL terpisah tiap mode dadu/koin/
  kartu) — SEO tipis, ditolak pola proyek; mode adalah anchor/H2.

---

## 6. Register UNVERIFIED

Tidak satu pun butir berikut boleh dikutip sebagai fakta oleh implementer:

1. **Seluruh volume pencarian** intent §2 — kualitatif dari pola query dan
   incumbent; belum diukur dengan alat apa pun.
2. **Kanibalisasi** `dadu-koin-kartu` vs `random-picker` ("dadu online") dan
   `spin-wheel` vs roda berbobot — hanya dapat dibuktikan data Search Console
   setelah live.
3. **Ukuran subset font display** tambahan (anggaran ≤60 KB) dan teks lisensi
   OFL font yang sudah ada di repo — probe/verifikasi di tahap build.
4. **Lisensi/ukuran library konfeti** bila DIY ditolak perencanaan — belum
   di-probe; rekomendasi konsep adalah DIY.
5. **Perilaku fullscreen presentasi** di iOS Safari dan clipboard gambar
   (`ClipboardItem`) lintas browser — diprobe runtime, fallback dirancang,
   tetapi matriks pastinya belum diukur di perangkat nyata.
6. **Kualitas animasi fisika** (roda, dadu 3D, flip) di HP kelas bawah —
   belum diukur; gerbang screenshot + perangkat nyata berlaku (§8).
7. **Jumlah kartu dataset truth-or-dare** yang lolos kurasi pada target ≥300
   — target, bukan hasil; kualitas kurasi menentukan angka akhir.

---

## 7. Keputusan Pemilik (dengan rekomendasi)

1. **Cakupan dataset truth-or-dare.** Rekomendasi: ≥300 kartu orisinal
   (Truth/Dare × Keluarga/Teman), pagar kurasi §2.6, tanpa tingkat dewasa.
   Alternatif: mulai 200 kartu dan tumbuh — lebih cepat live, risiko pengulangan
   terasa. Dataset adalah pekerjaan konten terbesar kategori ini.
2. **Default suara & konfeti.** Rekomendasi: konfeti **nyala** (dapat dimatikan,
   mati otomatis pada `prefers-reduced-motion`), suara **nyala setelah gestur**
   dengan saklar bisu terlihat dan diingat. Alternatif: suara mati secara
   bawaan demi kelas yang sunyi — guru menyalakan sendiri.
3. **Watermark mockup tidak dapat dihapus.** Rekomendasi: **ya, permanen**
   terbakar ke hasil (§2.10); inilah pembeda etis kategori ini. Alternatif
   (dapat dimatikan untuk portofolio) melemahkan jaminan anti-penipuan dan
   tidak direkomendasikan.
4. **Bentuk `acak-nama` & `dadu-koin-kartu`.** Rekomendasi konsep: satu tool
   multi-mode masing-masing (§2.2, §2.5). Pemisahan halaman hanya bila data
   Search Console membuktikan intent berdiri sendiri.
5. **Bracket fase 2.** Rekomendasi: v1 eliminasi tunggal 2–64; double
   elimination + round robin dinilai setelah v1 live dan dipakai.
6. **Font display tambahan.** Rekomendasi: maksimal satu font OFL subset
   ≤60 KB lazy untuk meme/OG; bila probe ukuran gagal, pakai Inter tebal saja.

---

## 8. Urutan Bangun & Gerbang Kualitas (saran perencanaan)

**Prasyarat platform (kecil, sekali):** field `faq` + render FAQ terlihat +
`FAQPage` JSON-LD; field `tags` di skema registry; bagian tautan silang
eksplisit di bawah workspace. Ketiganya melayani seluruh katalog, bukan hanya
kategori ini.

**Urutan:** fondasi bersama (RNG adil, daftar nama, konfeti, suara,
presentasi, ekspor gambar) → **`spin-wheel` + `acak-nama` lebih dulu**
(pasangan guru/kelas, intent terkuat, membuktikan fondasi panggung) →
`dadu-koin-kartu` + `truth-or-dare` (dataset dikurasi paralel sejak awal) →
`bingo-generator` + `bracket-turnamen` → studio kreator
(`og-image-generator` → `kode-ke-gambar` dengan refactor token →
`meme-generator` → `mockup-postingan`) → integrasi kategori (intro, gradien
per tool teraudit, sitemap/llms, tautan silang dua arah termasuk pembaruan
kalimat pembeda di `random-picker`).

**Gerbang sebelum selesai (mengikat, pola proyek):**

- Tes Node: RNG (distribusi + tanpa bias modulo + tepi), Fisher–Yates,
  keseimbangan bagi kelompok (selisih ≤1), keunikan kartu bingo, bye
  bracket, tokenizer aliran token `kode-ke-gambar`, dataset truth-or-dare
  (skema + pagar kata terlarang + jumlah per tingkat).
- Build hijau; CDP smoke per tool: 0 console error, **0 external request**,
  beranda/katalog 0 chunk kategori ini.
- Audit overflow mobile 390px = 0 meluber, termasuk keadaan terisi
  (roda penuh, bracket 64, papan bingo, editor kreator).
- **Screenshot review desktop + mobile per tool** dalam keadaan
  berinteraksi (roda berhenti di pemenang hero, kelompok terbagi, bracket
  juara, kartu terbalik, kanvas kreator terisi) — bukan halaman kosong;
  hierarki, jarak, target sentuh ≥44px, aksi primer ≥52px diperiksa mata.
- Verifikasi hasil ekspor: gambar pemenang/bracket/OG/meme/mockup terbaca,
  watermark mockup hadir di berkas hasil, font hasil adalah font terpilih
  (bukan fallback).
- Aritmetika akhir dibuktikan dari build: tool, kategori, loc sitemap,
  halaman — sesuai §1.C dari basis saat build.

*Konsep selesai. Langkah berikutnya adalah review Aris atas §7, lalu
perencanaan (planning-and-task-breakdown) — bukan build langsung.*
