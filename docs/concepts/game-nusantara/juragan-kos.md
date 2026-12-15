# Juragan Kos — Konsep Deep (Game Nusantara #3)

Tanggal konsep: 15 Desember 2026. Status: **konsep saja, menunggu review
Aris** — tidak ada kode, tidak ada perubahan situs, tidak ada commit dari
dokumen ini. Fondasi mengikat: [fondasi.md](fondasi.md) (disetujui Aris
15 Des 2026) + [README.md](README.md). Skill yang dirutekan: `game-docs`,
`game-feel`, `game-ui-ux`, `save-systems`, `procedural-gen`, `audio-design`,
`game-performance-optimization`, `impeccable` (konsep UX), `ponytail`.
Flag `SOURCE.md` skill gamedev dihormati: self-host saja (contoh CDN
dilarang, CSP kita menang), aturan commit per unit Aris menang atas
`game-docs`.

Audit slug (15 Des 2026): `grep -rn 'juragan-rental|juragan-kos'` atas
`src/` + `docs/` repo — di `src/` (265 entri registry
`src/content/tools/*.json`) **bersih, nol tabrakan**; satu-satunya kemunculan
adalah baris tabel gelombang pertama di README indeks konsep ini. Slug final
`juragan-kos`, hidup di `/tools/juragan-kos/`, Kategori 19 "Game Nusantara",
aritmetika gelombang pertama 275/19/295/296 (fondasi §8.1).

**Satu kalimat:** kamu mewarisi kos-kosan 4 kamar dekat kampus — penghunimu
punya nama, sifat, dan tanggal gajian masing-masing; tugasmu menjaga kamar
terisi, sewa tertagih dengan manusiawi, dan bangunan naik kelas kamar demi
kamar.

**Hook:** bukan armada yang berputar, melainkan **orang yang tinggal**.
Keputusan inti adalah hubungan jangka panjang: terima pelamar yang mana,
naikkan sewa seberapa berani, tagih tunggakan sekeras apa, renovasi kamar
kosong jadi tipe apa, dan aturan kos seketat apa — semuanya dibaca dari
denah lantai yang hidup: jendela menyala malam hari, penghuni yang puas
bertahan bertahun-tahun, yang kecewa pindah saat tahun ajaran berganti.
Bila Juragan Rental adalah permainan arus harian, Juragan Kos adalah
permainan **musim dan kesabaran**: panennya adalah bulan penerimaan
mahasiswa baru, dan tanggal 1 tiap bulan adalah hari gajianmu.

> **Peringatan angka (wajib tampil juga di halaman game):** semua angka di
> dokumen ini adalah **angka balancing game**, dikompresi dari dunia nyata
> agar sesi 5 menit terasa maju. Angka ini **bukan** dataset resmi situs
> (KPR di `src/data/id-kpr-ltv.json`, pajak/BPHTB-PBB, token listrik PLN)
> dan tidak boleh dicampur atau dikutip sebagai patokan harga kos, biaya
> bangun, atau hasil investasi properti sungguhan. Jangkar dunia nyata
> dicantumkan terpisah dengan sumber (§3.1); sisanya ditandai UNVERIFIED.

---

## 1. Identitas & SEO

| Field | Nilai |
|---|---|
| Slug | `juragan-kos` → `/tools/juragan-kos/` |
| Nama tampil (H1) | Juragan Kos — Simulator Manajemen Kos-Kosan |
| Genre registry | `simulasi` (fondasi §8.2), pemain 1, durasi sesi [3, 10] menit |
| `simpan` | `cloud-opsional` (local-first IndexedDB; login kode sinkronisasi opsional, fondasi §4–§5) |
| `offline` | `true` (sesudah kunjungan pertama, fondasi D-7) |
| Kontrol | `sentuh`, `keyboard`, `mouse` (tanpa gamepad gelombang-1) |
| Compiler | `js` (DOM + vanilla TS, fondasi §7.1) |
| Sesi target | 3–10 menit aktif (±6–20 bulan-game); cek 1 menit = 2 bulan, cukup untuk menagih & menerima pelamar |
| Audiens | Pemain kasual Indonesia 16–40 th yang pernah ngekos/kuliah merantau; penggemar tycoon/idle santai; pencari "game kos" di ponsel Android kelas bawah–menengah |

### 1.1 SEO (draf registry; pola existing fondasi §8.3)

- **seoTitle:** `Juragan Kos — Game Simulator Manajemen Kos-Kosan Online | free-toolkits`
- **H1:** `Juragan Kos — Simulator Manajemen Kos-Kosan`
- **Meta description (draf, ±155 karakter):** "Game tycoon kos-kosan: terima penghuni, atur harga sewa kamar, tagih tunggakan, renovasi fasilitas, dan bangun kos eksklusif. Gratis, tanpa daftar, progres tersimpan di perangkat."
- **Label jujur:** kata **"simulator manajemen/tycoon"** wajib ada di
  seoTitle/meta/paragraf pembuka. Dilarang menarget intent pencarian kos
  sungguhan ("kos dekat kampus", "info kos", nama kota + kos) di
  title/meta/keywords — orang yang sedang mencari tempat tinggal tidak boleh
  disesatkan ke game, dan game tidak boleh berpura-pura jadi listing properti.
- **keywords = tags (daftar identik persis, pola registry existing):**
  `game juragan kos`, `simulator manajemen kos`, `game kos-kosan`,
  `tycoon kos-kosan`, `game bisnis kos online`, `simulator kos mahasiswa`,
  `game mengelola kos`
- Volume pencarian semua keyword di atas: **UNVERIFIED** (belum diukur;
  fondasi §11.7). Tidak ada angka volume yang diklaim di konsep ini.
- **Aman merek dagang:** nama generik Indonesia; tidak memakai nama platform
  pencarian kos, nama kampus, atau nama game tycoon komersial mana pun.
  Lokasi kos generik ("dekat kampus", "kawasan industri"), bukan alamat nyata.

### 1.2 FAQ (5, tampil = schema = registry)

1. **Apakah Juragan Kos tempat mencari kos sungguhan?** Bukan. Ini game
   simulator manajemen/tycoon: kamu berperan sebagai pemilik kos-kosan
   virtual. Tidak ada kamar sungguhan yang disewakan di sini.
2. **Apakah harus daftar/login untuk bermain?** Tidak. Game utuh tanpa akun;
   progres tersimpan di perangkat ini (IndexedDB). Login kode sinkronisasi
   hanya opsional bila ingin melanjutkan di browser/perangkat lain.
3. **Apakah bisa dimainkan offline?** Bisa, sesudah kunjungan pertama halaman
   game termuat. Saat kamu pergi, sewa tetap terkumpul terbatas dan
   diringkas saat kembali.
4. **Apakah uang di game bisa dibeli atau diuangkan?** Tidak. Semua rupiah di
   game adalah mata uang permainan; tidak ada pembelian dalam game, tidak ada
   hadiah nyata, tidak ada judi.
5. **Apakah harga sewa dan biaya bangun di game sama dengan dunia nyata?**
   Terinspirasi kisaran nyata tetapi dikompresi untuk balancing permainan,
   jadi jangan dipakai sebagai patokan investasi kos sungguhan. Untuk
   hitungan KPR atau pajak properti sungguhan, pakai kalkulator di situs ini.

### 1.3 Tautan internal (dua arah, nol tautan mati)

- Ke hub `/kategori/game-nusantara/` dan game saudara gelombang pertama
  (terutama `juragan-rental`, `warung-tycoon`, `toko-kelontong` bila sudah
  live; tautan hanya dipasang ke halaman yang benar-benar ada pada sprint-nya).
- Ke Kategori 14 "Kalkulator Gaji, Pajak & UMKM": `/tools/simulasi-kpr/`
  (pasangan alami: kredit properti sungguhan vs versi game),
  `/tools/bphtb-pbb/`, `/tools/token-listrik/`, `/tools/kwitansi-umkm/`.
- Ke Kategori "Keuangan, Bisnis & Produktivitas":
  `/tools/loan-amortization-calculator/`, `/tools/compound-interest-calculator/`,
  `/tools/margin-markup-calculator/`.
- Dari halaman-halaman itu kembali ke game hanya lewat mekanisme
  `CROSS_LINKS` existing pada sprint build, dengan label jujur
  "game simulator manajemen".

---

## 2. Loop inti & model waktu

### 2.1 Model waktu (eksplisit, mengikat balancing)

| Kecepatan | 1 detik nyata | 1 bulan-game (30 hari) | 1 tahun-game (12 bulan) |
|---|---|---|---|
| Jeda (pause) | 0 | — | — |
| **1× (default)** | **1 hari-game** | **30 detik** | **6 menit** |
| 2× | 2 hari-game | 15 detik | 3 menit |
| 4× | 4 hari-game | 7,5 detik | 1,5 menit |

- Kalender game: tahun 360 hari (12 bulan × 30 hari), mulai **1 Juli
  Tahun 1** — tepat sebelum musim penerimaan mahasiswa baru, agar pemain
  baru langsung mengalami panen pelamar pertamanya. Bulan diberi nama
  Indonesia; tidak ada klaim mengikuti kalender akademik institusi mana pun.
- Simulasi berjalan per **hari-game** (tick diskret; akumulator timestep
  tetap ala fondasi §3.2). Sewa, gaji penjaga, listrik/air/WiFi, dan
  tunggakan diselesaikan pada **tanggal 1** tiap bulan-game sebagai satu
  momen akuntansi yang terlihat (§3.4) — bukan tetesan per detik. Di antara
  tanggal 1, yang bergerak adalah pelamar datang, keluhan, dan kepuasan.
- Pause otomatis saat tab tersembunyi (fondasi §3.2); jeda panjang ditangani
  offline-settle (§3.8).

Alasan pacing: penghuni tinggal berbulan-bulan, jadi bulan harus lewat dalam
30 detik agar pemain merasakan pergantian tahun ajaran, kenaikan sewa
tahunan, dan renovasi dalam satu sesi. Ini **berbeda secara sengaja** dari
Juragan Rental (1 hari = 12 detik): rental berputar harian, kos berputar
bulanan, dan kedua game tidak boleh terasa sama hanya karena berbagi shell.

### 2.2 Enam puluh detik pertama (pemain baru)

1. **0–10 dtk:** denah kos 1 lantai, 4 kamar: 2 terisi (jendela menyala,
   nama penghuni di pintu), 2 kosong. Kas **Rp40 jt**, kartu misi:
   "Isi 2 kamar kosong sebelum kuliah mulai." Kalender menunjukkan
   **Musim Penerimaan** sedang berjalan.
2. **10–30 dtk:** 3 kartu pelamar masuk bergantian (nama, profil: mahasiswa
   baru/karyawan, anggaran, sifat singkat, lama rencana tinggal). Pemain
   mengetuk pelamar → kamar kosong yang cocok menyorot → **Terima** (≥52px).
   Penghuni pindah masuk: koper kecil meluncur ke pintu, jendela menyala.
3. **30–50 dtk:** pelamar ketiga menawarkan anggaran di bawah harga kamar
   tersisa; pemain memilih menerima dengan diskon, menurunkan harga kamar,
   atau menunggu pelamar berikutnya — keputusan harga pertama, tanpa tutorial
   teks panjang.
4. **50–60 dtk:** hari berjalan, penghuni lama menyapa lewat gelembung kecil
   ("WiFi lemot, Bu/Pak Juragan"), misi berikutnya muncul: "Tingkatkan WiFi"
   / "Kumpulkan sewa pertamamu tanggal 1". Pemain sudah melakukan tiga verba
   inti — **terima penghuni, atur harga, rawat fasilitas** — dan tanggal 1
   pertama tiba ±20 detik kemudian sebagai hadiah ritme.

Tidak ada klik-untuk-uang. Uang hanya datang tanggal 1 dari sewa penghuni
yang betah — fantasi juragan kos yang sesungguhnya.

### 2.3 Loop sesi (menit-ke-menit)

1. **Saring pelamar.** Kartu pelamar datang sesuai musim (§3.5): profil,
   anggaran maks, sifat (rajin bayar / suka begadang / bawa motor / pendiam /
   sosial), rencana lama tinggal. Terima ke kamar yang cocok, tolak, atau
   biarkan menunggu (pelamar pergi sesudah 5–10 hari-game). Kamar kosong
   adalah uang yang tidur; penghuni salah pilih adalah tunggakan dan
   komplain tetangga.
2. **Jaga kepuasan & kondisi.** Tiap penghuni punya kepuasan 0–100%
   (fasilitas, harga vs anggaran, kebersihan, aturan, respons keluhan).
   Tiap kamar punya kondisi 0–100% yang turun perlahan dan saat penghuni
   keluar. Keluhan muncul sebagai kartu kecil dengan pilihan respons
   (perbaiki sekarang / janji minggu depan / abaikan) yang menggerakkan
   kepuasan dan kas.
3. **Tanggal 1: hari gajian.** Animasi ringkas: sewa masuk per kamar,
   tunggakan ditandai, biaya tetap keluar, saldo bulan ditampilkan di kartu
   bulanan. Pemain menagih tunggakan dengan pilihan nada (mengingatkan /
   tegas / beri tenggat) — tiap nada beda peluang bayar dan beda dampak
   kepuasan (§3.6).
4. **Naikkan kelas bangunan.** Renovasi kamar kosong (naik tipe), tambah
   kamar di lahan, bangun lantai 2, fasilitas bersama (WiFi kencang, dapur
   bersama, parkir motor, CCTV, laundry koin, musala kecil, penjaga).
5. **Atur aturan kos.** Jam malam, tamu menginap, hewan peliharaan, merokok
   di area bersama: aturan ketat menaikkan kepuasan penghuni pendiam &
   reputasi ke orang tua/warga, menurunkan minat segmen sosial — dan
   sebaliknya. Aturan adalah slider karakter bangunan, bukan benar/salah.
6. **Tutup sesi kapan saja.** Autosave di batas aman; kembali lagi disambut
   ringkasan offline (§3.8) tanpa penghuni kabur massal karena ditinggal.

Otomasi bertahap: **penjaga kos** (staf) menagih pengingat otomatis dan
menangani keluhan kecil; **pengelola** (staf mahal, cabang ke-2) menerima
pelamar sesuai aturan harga pemain. Awal game pemain mengenal tiap penghuni;
akhir game pemain mengelola portofolio.

### 2.4 Progres jangka panjang, tujuan, prestige

- **Reputasi kos** (bintang 1–5 dari kepuasan rata-rata, kebersihan, respons
  keluhan): menaikkan arus pelamar dan anggaran yang mereka bawa, membuka
  segmen karyawan/eksekutif muda untuk tipe eksklusif.
- **Cabang lokasi** (ekspansi, bukan reset): Kos 1 **dekat kampus**
  (mahasiswa, musim akademik tajam) → Kos 2 **kawasan industri/kantor**
  (karyawan, stabil sepanjang tahun, anggaran lebih tinggi, menuntut parkir
  & AC) → Kos 3 **pusat kota eksklusif** (tipe eksklusif saja, sewa tinggi,
  standar fasilitas ketat). Tiap cabang denah, penghuni, dan musimnya
  sendiri; kas bersama. Membuka cabang = beli lahan+bangunan awal
  (Rp350 jt / Rp900 jt, angka balancing) + syarat reputasi.
- **Prestige opsional "Warisan Juragan"** (sesudah cabang ke-2): reset
  bangunan/kas, simpan **Lencana Juragan** permanen: +5% anggaran pelamar
  per lencana (maks 10) + kas awal +Rp5 jt per lencana. Tidak pernah
  dipaksakan.
- **Tujuan berlapis:** misi pendek (okupansi 100% pertama, sewa terkumpul
  Rp10 jt pertama, renovasi pertama), target musim ("penuhi semua kamar
  sebelum September"), kartu progres akhir sesi (§4.4).

### 2.5 Kurva kesulitan

Kesulitan datang dari **kekosongan dan ketidaksesuaian**, bukan musuh:
awal game pelamar melimpah (musim penerimaan), lalu bulan-bulan sepi
menguji apakah pemain menaikkan sewa terlalu berani. Kamar tipe rendah
jenuh segmennya — menambah kamar sederhana ke-15 berebut pelamar yang sama,
sedangkan segmen karyawan hanya mau tipe nyaman/eksklusif. Biaya tetap
(penjaga, listrik bersama, air, WiFi, PBB game tahunan) tumbuh per cabang
agar bangunan besar yang kosong terasa berat. Penghuni yang sangat tidak
puas pindah di akhir bulan dan meninggalkan kamar rusak ringan — kehilangan
yang terasa personal, bukan sekadar angka.

---

## 3. Model ekonomi (dalam)

### 3.1 Jangkar dunia nyata vs angka game

Jangkar sewa (halaman publik, diakses 15 Des 2026; harga pasar bergerak
menurut kota/lokasi, bukan data resmi):

- Kos standar mahasiswa Yogyakarta (kasur, lemari, meja, kipas, KM dalam/
  luar) **Rp600–950 rb/bulan**; eksklusif AC+KM dalam **Rp1,1–1,8 jt/bulan**
  (https://plai.ac.id/info-plai/artikel/rincian-biaya-hidup-rekomendasi-kos-sekitar-plai-bmd-jogja).
- Jakarta: sederhana KM luar Rp500–900 rb; standar KM dalam Rp900 rb–1,8 jt;
  AC+KM dalam Rp1,8–3 jt; eksklusif ≥Rp3 jt (https://anakos.id/blog/39/panduan-lengkap-sewa-kos-untuk-mahasiswa-baru-di-jakarta;
  kisaran KM dalam Jakarta Utara https://mamikos.com/kost/kost-kamar-mandi-dalam-jakarta-utara-murah?tag=1&sort=price,asc).
- Biaya bangun: konstruksi kos ±**Rp3–6 jt/m²** (sederhana–menengah);
  kamar 3×4 m KM dalam termasuk koridor/tangga ±**Rp55–85 jt/kamar**
  (https://manpro.id/product/estimasi-biaya-konstruksi-kos-kosan-rincian-anggaran-dan-strategi-agar-tidak-overbudget/;
  https://carijasabekasi.web.id/bangun-rumah/bangun-kos-kontrakan/).

**Kompresi game yang dinyatakan terbuka:** sewa game memakai kisaran nyata
di atas apa adanya, tetapi **biaya bangun/renovasi dikompresi ±45–55%** dan
okupansi dibuat lebih ramah, supaya kamar berikutnya terjangkau dalam
menit. Payback nyata kos (±6–9 tahun) akan membuat satu kamar baru butuh
±1 jam bermain — benar secara investasi, mati secara permainan. Semua tabel
di bawah adalah angka balancing hasil kompresi itu, **bukan** proyeksi hasil
investasi properti.

### 3.2 Modal awal & tipe kamar

Modal awal **Rp40 jt** + bangunan warisan 4 kamar standar (2 terisi
penghuni lama yang betah, 2 kosong) di lahan yang muat maks 8 kamar
1 lantai; lantai 2 membuka +8 kamar. Pemain mulai sebagai juragan sungguhan,
bukan dari tanah kosong — keputusan pertamanya soal orang, bukan konstruksi.

| Tipe kamar | Bangun baru* | Renovasi naik dari tipe bawah | Sewa pasar/bulan | Okupansi target† | Biaya/bulan‡ | Net/bulan target | Payback target |
|---|---:|---:|---:|---:|---:|---:|---:|
| Sederhana (KM luar, kipas) | Rp26 jt | — | Rp650 rb | 85% | Rp110 rb | Rp443 rb | 59 bulan |
| Standar (KM dalam, kipas) | Rp38 jt | Rp14 jt | Rp950 rb | 87% | Rp150 rb | Rp677 rb | 56 bulan |
| Nyaman (AC, KM dalam, furnished) | Rp55 jt | Rp20 jt | Rp1,5 jt | 85% | Rp260 rb | Rp1,02 jt | 54 bulan |
| Eksklusif (AC, water heater, balkon) | Rp78 jt | Rp28 jt | Rp2,2 jt | 82% | Rp380 rb | Rp1,42 jt | 55 bulan |

\* Termasuk perabot dasar tipe itu; lahan warisan gratis, lahan cabang
dibeli terpisah (§2.4). Bangun memakan waktu 1 bulan-game/kamar (petak
"SEDANG DIBANGUN" di denah), renovasi 10 hari-game dan hanya saat kamar
kosong. † Pada sewa pasar, reputasi bintang 3, dirata-rata semusim.
‡ Air, listrik bersama, kebersihan, perawatan kecil, PBB game diamortisasi
(PBB game: Rp1,2 jt/tahun bangunan awal, naik per cabang — angka balancing
sederhana, **tidak** memakai dataset BPHTB/PBB situs). Listrik kamar AC
dihitung token penghuni di tipe nyaman/eksklusif (tidak membebani pemain),
di tipe bawah termasuk sewa dengan batas wajar.

Payback **sengaja nyaris rata antar-tipe** (beda dengan Juragan Rental yang
memanjang per tier): di kos, tipe mahal dibenarkan oleh **segmen pelamar
yang berbeda dan ketahanan musim sepi**, bukan efisiensi mentah. Kamar
sederhana cepat terisi saat penerimaan tetapi penghuninya paling sensitif
harga dan paling cepat pindah; eksklusif lambat terisi tetapi penghuninya
bertahan bertahun-tahun dan nyaris tak pernah menunggak. Renovasi adalah
keputusan timing: kamar kosong di musim sepi adalah kesempatan naik kelas
tanpa kehilangan sewa.

### 3.3 Harga sewa & kepuasan

- Harga pemain per kamar: slider 70–150% sewa pasar tipe itu, langkah
  Rp25 rb. Harga di atas anggaran pelamar = pelamar menolak; harga di atas
  anggaran penghuni berjalan saat kenaikan tahunan = kepuasan turun dan
  peluang pindah naik.
- **Kenaikan sewa** hanya boleh diumumkan 1× per tahun-game per kamar
  (maks +15%), berlaku bulan berikutnya — meniru etika kos sungguhan dan
  mencegah eksploitasi slider tiap bulan. Penghuni lama yang puas menerima
  +5–10% dengan senang hati; +15% ke penghuni tidak puas adalah undangan
  pindah.
- Kepuasan penghuni = fasilitas vs harapan segmen + harga vs anggaran +
  kebersihan + aturan vs sifat + respons keluhan − gangguan (tetangga
  berisik, banjir, WiFi mati). Di bawah 35% selama 2 bulan: penghuni
  memberi pemberitahuan pindah akhir bulan. Di atas 80%: penghuni
  merekomendasikan teman (pelamar bonus berkualitas) dan menerima kenaikan
  sewa lebih mudah.

### 3.4 Tanggal 1: penyelesaian bulanan

Urutan tetap tiap tanggal 1 (ditampilkan sebagai kartu bulanan yang bisa
dibuka rinciannya): (1) sewa masuk dari penghuni yang membayar (peluang
bayar tepat waktu menurut sifat & kepuasan, §3.6); (2) tunggakan lama
sebagian tertagih; (3) biaya tetap keluar (penjaga, listrik bersama, air,
WiFi, kebersihan); (4) penghuni yang masa tinggalnya habis/tidak puas
pindah, kamar jadi kosong dengan kondisi turun; (5) ringkasan: okupansi,
sewa terkumpul, tunggakan, saldo. Deposit penghuni = 1 bulan sewa, ditahan
terpisah (bukan kas bebas), dikembalikan saat keluar dikurangi kerusakan —
ditampilkan transparan agar pemain belajar deposit bukan pendapatan.

### 3.5 Model permintaan & musim akademik

Arus pelamar per hari per cabang = `basis lokasi × pengali musim × pengali
reputasi × pengali harga rata-rata`, diubah jadi kartu pelamar diskret oleh
RNG ter-seed (§5.3). Basis kos kampus bintang 3: ±0,35 pelamar/hari di
bulan biasa (cukup untuk mengisi kekosongan wajar, tidak membanjiri).

| Periode (kalender game) | Pengali pelamar kampus | Catatan |
|---|---:|---|
| Musim penerimaan (Jul–Sep) | **2,8×** | Panen: kamar kosong terisi cepat, anggaran pelamar +10% |
| Awal semester genap (Jan–Feb) | 1,5× | Gelombang kecil pindahan |
| Bulan kuliah biasa | 1,0× | Kekosongan terisi 1–3 minggu |
| Libur semester (Jun, Des) | 0,55× | Mahasiswa pulang; sebagian kamar kosong sementara (penghuni tetap bayar bila kontrak lanjut) |
| Lebaran/mudik (jendela tetap game) | 0,7× pelamar, keluhan turun | Penghuni pulang kampung; tunggakan sedikit naik bulan itu |
| Cabang industri/kantor | 1,0× sepanjang tahun | Tanpa musim akademik; gelombang rekrutmen acak ±1,4× sebulan |

Jendela Lebaran memakai tanggal tetap kalender game dan dilabeli "musim
mudik" tanpa klaim kalender Hijriah (keputusan sama dengan Juragan Rental,
§8). Harga rata-rata 70%/100%/130% pasar mengali arus pelamar
×1,5/×1,0/×0,55; reputasi 1★/3★/5★ mengali ×0,55/×1,0/×1,4.

### 3.6 Penghuni: arketipe, tunggakan, pindah

Arketipe pelamar (parameter: anggaran, lama tinggal, ketepatan bayar,
sensitivitas aturan/fasilitas):

| Arketipe | Anggaran khas | Lama tinggal | Bayar tepat waktu* | Catatan main |
|---|---|---|---|---|
| Mahasiswa baru | Rp600 rb–1 jt | 10–24 bulan | 88% | Sensitif harga, orang tua ikut menilai reputasi |
| Mahasiswa tingkat akhir | Rp800 rb–1,3 jt | 6–14 bulan | 92% | Butuh WiFi & tenang untuk skripsi |
| Karyawan muda | Rp1,2–2 jt | 12–30 bulan | 96% | Butuh parkir motor & AC, jarang di kos siang |
| Pekerja rantau/proyek | Rp900 rb–1,6 jt | 3–9 bulan | 90% | Bayar di muka sering, pindah mendadak mungkin |
| Pasutri muda (kamar eksklusif) | Rp1,8–2,6 jt | 18–36 bulan | 97% | Menuntut aturan tamu & kebersihan ketat |
| Freelancer/WFH | Rp1,1–1,9 jt | 8–20 bulan | 85% | WiFi adalah segalanya; penghasilan naik-turun |

\* Peluang target pada kepuasan netral; kepuasan tinggi +5 poin, rendah
−10 poin. Semua angka arketipe adalah **asumsi balancing UNVERIFIED**,
bukan statistik demografi.

- **Tunggakan:** penghuni yang gagal bayar masuk status menunggak 1 bulan.
  Pilihan pemain: *ingatkan ramah* (60% bayar minggu itu, kepuasan utuh),
  *beri tenggat + cicil* (80% lunas dalam 2 bulan, kepuasan −5),
  *tegas + denda 5%* (70% bayar, kepuasan −15, reputasi − bila sering).
  Menunggak 3 bulan berturut: penghuni keluar, deposit menutup sebagian,
  kamar rusak ringan. Tidak ada mekanik pengusiran paksa/gembok kamar —
  game ini tidak mengajarkan itu.
- **Pindah:** masa tinggal habis, kepuasan rendah, atau event hidup
  (lulus, pindah kerja, menikah) dengan pemberitahuan 1 bulan. Penghuni
  yang pindah baik-baik meninggalkan ulasan yang menggerakkan reputasi.

### 3.7 Staf, fasilitas bersama, event

| Item | Biaya | Efek |
|---|---|---|
| Penjaga kos | gaji Rp2 jt/bulan-game | Pengingat tagihan otomatis, keluhan kecil beres, keamanan + |
| Petugas kebersihan | gaji Rp1,2 jt/bulan-game (atau per kunjungan) | Kebersihan naik, kepuasan segmen ketat + |
| Pengelola (cabang ≥2) | gaji Rp4,5 jt/bulan-game | Auto-terima pelamar sesuai aturan harga |
| WiFi kencang | Rp450 rb/bulan-game | Kepuasan mahasiswa/WFH +, keluhan WiFi hilang |
| Dapur bersama + kulkas | Rp6 jt sekali | Kepuasan +, segmen hemat betah |
| Parkir motor beratap | Rp9 jt sekali | Membuka minat karyawan bermotor |
| CCTV + gerbang kartu | Rp7 jt sekali | Keamanan +, reputasi orang tua + |
| Laundry koin | Rp12 jt sekali | Pendapatan pasif ±Rp300 rb/bulan saat okupansi tinggi |
| Musala kecil | Rp5 jt sekali | Kepuasan & reputasi lingkungan + |
| Lantai 2 (struktur) | Rp60 jt sekali | +8 petak kamar |

Event prosedural ter-seed (kartu keputusan, maks 1 besar per bulan-game,
tidak muncul saat offline-settle):

| Event | Pemicu/peluang target | Pilihan pemain |
|---|---|---|
| Keran/pipa bocor, listrik jeglek | kondisi bangunan rendah | Tukang sekarang (mahal, puas) / tunggu (murah, kepuasan −) |
| Tetangga/RT komplain (berisik, parkir) | aturan longgar + penghuni sosial | Mediasi + perketat aturan / abaikan (reputasi lingkungan −) |
| Penghuni sakit/minta tenggat | acak kecil | Beri tenggat (loyalitas naik besar) / tagih normal |
| Banjir masuk lantai 1 | musim hujan, 12%/musim | Pompa & karung pasir siaga / kerusakan kamar bawah |
| Razia/pendataan warga (RT) | ±1×/tahun-game | Data penghuni rapi (penjaga) = lewat; berantakan = denda kecil + reputasi − |
| Penghuni kabur menunggak | sangat jarang, kepuasan <25% + tunggakan | Deposit menutup sebagian; kamar kosong — tidak ada drama penagihan |
| Tawaran sewa borongan perusahaan | cabang industri, reputasi ≥3 | 3 kamar eksklusif 6 bulan tarif stabil / tolak |
| Kampus membuka asrama baru | ±1× per 3 tahun-game, kos kampus | Permintaan mahasiswa −20% semusim; dorongan renovasi/segmen karyawan |

Peluang adalah **target balancing UNVERIFIED**; acak di sini adalah simulasi
kehidupan, bukan klaim "acak adil" (itu milik dadu/kocokan Kategori 17).

### 3.8 Offline earnings (menyimpang terukur dari titik awal fondasi)

Fondasi §4.4: cap 8 jam nyata @50% sebagai titik awal, angka final per game.
Dengan 1 bulan-game = 30 detik, 8 jam nyata setara 960 bulan-game —
membayarnya mentah akan memberi ±Rp1,3 M ke kos awal semalam. Cap dinyatakan
dalam **waktu-game**:

`settle = min(elapsed nyata → bulan-game, 9 bulan-game) × efisiensi 50% ×
net bulanan saat pergi`, diselesaikan bulan demi bulan (sewa masuk, biaya
tetap keluar, tunggakan tidak memburuk melebihi 1 bulan). Sembilan bulan
@50% ≈ 4,5 menit bermain aktif — setara satu sesi baik; pemain awal yang
kembali besok menerima ±Rp12 jt, cukup untuk renovasi satu kamar, tidak
cukup melompati cabang. Selama offline: tidak ada event buruk, tidak ada
penghuni pindah massal, kepuasan membeku. Modal "Selamat datang kembali"
menyatakan angka, cap, dan efisiensi terbuka. Manipulasi jam persis fondasi
§4.4 (elapsed negatif = 0, tanpa hukuman).

### 3.9 Target balancing & anti-grind

| Tonggak | Target (simulasi §6.3 wajib membuktikan) |
|---|---|
| Kamar kosong terisi pertama | <60 detik (musim penerimaan) |
| Sewa tanggal 1 pertama | ±30 detik |
| Keputusan bermakna berikutnya (fasilitas/renovasi/harga) | tiap 30–90 detik di 10 menit pertama |
| Kamar ke-5 (bangun sederhana) | ±6–10 menit aktif @1× |
| Renovasi nyaman pertama | ±15–25 menit kumulatif |
| Lantai 2 | ±45–75 menit kumulatif atau ±5–7 hari kembali harian |
| Cabang 2 (industri) | ±3–5 jam kumulatif |
| Prestige pertama masuk akal | sesudah cabang 2 + 1 tahun ajaran penuh |

Anti-grind: tidak ada klik-uang, iklan, energi, atau mata uang premium.
Pemain pasif yang menjaga harga wajar tetap maju; pemain aktif (saring
pelamar, timing renovasi musim sepi, kenaikan sewa terukur) maju ±30–50%
lebih cepat — bukan 10×. Format angka: `Rp850 rb`, `Rp6,5 jt`, `Rp1,25 M`
(M = miliar), 3 angka signifikan, desimal koma; internal pecahan utuh,
pembulatan hanya tampilan (fondasi §4.4).

### 3.10 Keadaan gagal (bangkrut) & pemulihan

Kas boleh negatif sampai **−Rp15 jt** (overdraft "talangan koperasi", bunga
2%/bulan-game). Di bawah itu mode **krisis**: tidak bisa bangun/renovasi,
sewa tetap masuk, kartu pemulihan menawarkan (1) jual 1 kamar ke investor
(sewa kamar itu hilang permanen, kas besar sekali), (2) pinjaman darurat
Rp25 jt bunga 5%/bulan maks 1×/tahun-game, (3) turunkan harga semua kamar
10% untuk mengisi kekosongan (saran otomatis). Bangkrut total (kas
< −Rp40 jt) = layar akhir jujur + statistik perjalanan + **Mulai Lagi**
(lencana prestige tetap). Peringatan HUD muncul saat kas < biaya tetap
2 bulan — krisis tidak pernah datang tanpa aba-aba.

---

## 4. Konsep UX (per-tool, bukan template tycoon generik)

Mode impeccable: **Operate** dengan denah bangunan sebagai elemen
Experience. Hierarki: bangunan hidup di tengah, orang-orangnya yang
diketuk, keputusan di tepi jangkauan jempol.

### 4.1 Layout

- **Desktop (≥1024px):** kiri daftar pelamar + keluhan (antrean kartu),
  tengah **denah tampak depan bangunan** (lantai × kamar, pintu + jendela +
  nama penghuni, langit berubah jam/hari), kanan panel terpilih
  (penghuni/kamar/aturan). HUD atas: kas, bulan/tahun + ikon musim,
  okupansi, reputasi, kecepatan/jeda. Bilah bawah: Bangun & Renovasi ·
  Fasilitas · Aturan · Staf · Cabang · Laporan Bulanan.
- **Mobile (390px acuan):** denah bangunan di atas (±45% tinggi, kamar
  tetap ≥44px target ketuk; bangunan besar bisa digeser vertikal per lantai),
  tab bawah jangkauan jempol: **Pelamar** (badge), **Kos**, **Bangun**,
  **Kelola**. Detail penghuni/kamar jadi bottom-sheet. Aksi utama (Terima
  Pelamar, Tagih, Renovasi) ≥52px; sekunder ≥44px (fondasi §3.1). Tanpa
  hover-dependence, tanpa gesture wajib — semua aksi punya tombol ketuk.
- Deskripsi singkat di atas workspace, detail SEO/FAQ di bawah (aturan
  layout Aris, fondasi §8.3); denah adalah workspace-nya.

### 4.2 Yang hidup & beranimasi

- Jendela kamar terisi menyala hangat di malam hari, redup saat penghuni
  pulang kampung; kamar kosong gelap dengan papan "KOSONG"; kamar renovasi
  tertutup terpal + bunyi tukang pelan sesekali (bisa dimatikan).
- Penghuni pindah masuk/keluar: figur kecil generik + koper meluncur di
  koridor (±700ms); gelembung sapa/keluhan muncul di pintu, tidak menumpuk
  lebih dari 2 sekaligus.
- Tanggal 1: riak cahaya menyapu kamar yang membayar, angka sewa melayang
  ke HUD; kamar menunggak menampilkan ikon amplop + label "Menunggak"
  (ikon + teks, warna bukan satu-satunya sinyal).
- Musim penerimaan: spanduk "Musim Penerimaan — pelamar ramai!" + antrean
  kartu terlihat; musim hujan: hujan tipis di panggung (mati di
  reduced-motion), banjir hanya lewat event, bukan dekorasi menakutkan.
- Semua animasi kembali ke rest; `prefers-reduced-motion` + setting shell:
  perpindahan tanpa meluncur, angka langsung tampil, hasil terbaca dalam
  mode senyap (fondasi §3.5).

### 4.3 Juice moments (tier `game-feel`)

| Tier | Momen | Cue |
|---|---|---|
| Kecil | Pelamar diterima, sewa masuk per kamar, keluhan beres | pop angka, bunyi kunci pintu/koin sintesis |
| Sedang | Okupansi 100%, renovasi selesai, penghuni betah 1 tahun | sorot bangunan, stinger hangat, kartu pencapaian |
| Besar | Lantai 2 jadi, cabang baru, rekor sewa tahunan, prestige | konfeti shell, spanduk, kartu progres untuk dibagikan |

Tidak ada screen-shake (tidak cocok dengan fantasi mengelola kos; ponytail).

### 4.4 HUD, menu, pause, kartu progres

HUD event-driven (`game-ui-ux`): kas + saldo bulan berjalan, bulan/tahun +
musim, okupansi %, tunggakan total, reputasi ★, jeda/kecepatan, badge
pelamar. Stack layar shell: main / pause / pengaturan / bantuan /
konfirmasi (jual kamar, prestige, hapus save) / laporan bulanan — hanya
layar teratas menerima input, fokus terperangkap, fokus kembali saat
ditutup. Kartu progres PNG 1200×630 (shell fondasi §3.6): nama kos pemain
(teks bebas lokal, tidak dikirim server), jumlah kamar & okupansi,
reputasi, penghuni terlama — dibagikan pemain sendiri.

### 4.5 Identitas visual & audio

- **Visual:** vektor DOM/SVG/CSS buatan sendiri — tampak depan kos 2 lantai
  berkanopi, pintu/jendela per kamar, tanaman pot, jemuran, parkir motor;
  palet keluarga kategori merah bata→amber (fondasi §8.1) dengan aksen
  dinding krem dan genteng cokelat; gradien per game diaudit dua arah pada
  sprint build. Figur penghuni siluet generik beragam warna pakaian —
  tanpa stereotip visual berlebihan, tanpa foto orang nyata.
- **SFX sintesis prosedural** (bus shell fondasi §3.4, nol byte aset):
  bel pintu (pelamar datang), kunci pintu (penghuni masuk), koin/kasir
  (sewa tanggal 1), ketuk pintu sopan (tagihan), palu tukang (renovasi),
  stinger okupansi penuh, hujan lembut (musim hujan, opsional). Variasi
  pitch ±6% bunyi berulang (`audio-design`); mute sejati; ambience default
  mati sampai pemain menyalakan (keputusan §8).

---

## 5. Save, sinkronisasi, anti-cheat

### 5.1 Skema save (dalam envelope fondasi §4.1, cap 64 KB/game)

Data polos saja (id, angka, flag, seed), dibangun ulang jadi state saat load
(`save-systems`). Bentuk `data` v1:

```ts
{
  v: 1, kas: number, hari: number, reputasi: number,
  aturan: { jamMalam: number, tamu: number, hewan: boolean, rokok: boolean },
  cabang: Array<{ id: CabangId, lantai: number, staf: {...}, fasilitas: string[] }>,
  kamar: Array<{ id: number, cabang: number, tipe: TipeId, harga: number,
                 kondisi: number, status: 'kosong'|'terisi'|'renovasi'|'bangun',
                 selesaiHari?: number }>,
  penghuni: Array<{ id: number, kamar: number, arketipe: ArketipeId,
                    namaIdx: number, sifat: number, anggaran: number,
                    kepuasan: number, masukHari: number, rencanaKeluarHari: number,
                    tunggakan: number, deposit: number }>,
  pelamar: Array<{ id: number, arketipe: ArketipeId, namaIdx: number,
                   anggaran: number, kedaluwarsaHari: number }>,  // maks 6/cabang
  misi: Record<string, number>, lencana: number, statistik: {...},
  rng: { seed: number, state: number }, pengaturan: {...}
}
```

Nama penghuni disimpan sebagai **indeks** ke daftar nama kurasi (§7), bukan
teks bebas — hemat ukuran dan tidak menyimpan data pribadi karangan yang
berubah-ubah. **Estimasi skala maks:** 3 cabang × 16 kamar = 48 kamar
× ±110 B ≈ 5,3 KB; 48 penghuni × ±160 B ≈ 7,7 KB; pelamar + sisanya
±3 KB. **Total ±16 KB JSON mentah, jauh di bawah cap 64 KB terkompresi** —
tanpa format biner (ponytail). Riwayat per pembayaran tidak disimpan;
hanya agregat bulanan maks 24 entri. Yang disinkronkan = envelope utuh
(fondasi §6.2, konflik dipilih pemain §6.3). Versi integer mulai 1, migrasi
berantai fungsi murni, save lebih baru ditolak jujur, fixture per versi di
tes (fondasi §4.2).

### 5.2 Anti-cheat (jujur)

Save lokal milik pemain dan bisa diedit; server hanya brankas blob tanpa
logika game (fondasi §1.2). **Tidak ada leaderboard global/hadiah/klaim
rekor kredibel** — kartu progres adalah artefak berbagi sukarela. Validasi
load hanya anti-korupsi, bukan anti-edit. Dinyatakan apa adanya.

### 5.3 RNG ter-seed

Satu PRNG milik sendiri (keluarga SplitMix/mulberry, aritmetika dipin di tes
sesuai `procedural-gen`) dengan **stream turunan per sistem** (pelamar,
sifat/nama penghuni, event, keluhan) agar menambah satu roll tidak mengacak
ulang sistem lain. Seed + state di save; seed awal dari CSPRNG perangkat.
Determinisme untuk reproduksi bug dan simulasi balancing (§6.3). Outcome
tidak diklaim "acak adil" — ini simulasi kehidupan kos.

---

## 6. Teknis, budget, tes

### 6.1 Putusan teknis

DOM + vanilla TypeScript, **tanpa engine** (fondasi §7.1: tycoon UI-heavy;
DOM memberi aksesibilitas + wrap teks Indonesia gratis). Rules ekonomi &
penghuni = modul polos tanpa DOM, diuji Node; render membaca state. Shell
bersama fondasi §3. Chunk lazy per halaman; beranda/katalog nol chunk game.

### 6.2 Budget ukuran & performa

| Budget | Nilai | Dasar |
|---|---|---|
| Chunk JS game (gzip) | ≤60 KB | fondasi §7.3, diukur saat build |
| Aset tambahan | 0 byte gambar/audio (SVG inline + SFX sintesis) | fondasi §3.4/§7.3 |
| Entitas DOM hidup | ≤16 kamar cabang aktif + ≤6 kartu pelamar; cabang lain ringkasan | skala maks §5.1 |
| Frame | 60 FPS, script ≤5 ms, render ≤4 ms, UI ≤2 ms; headroom mobile 20–30% | fondasi §3.2, `game-performance-optimization` |
| Tick simulasi | per hari-game; penyelesaian bulanan satu lintasan O(kamar) | §2.1 |
| Perangkat target | Android kelas bawah (RAM 2–3 GB, Chrome); DPR cap 2 | fondasi §3.2 |

Animasi hanya `transform`/`opacity`; nol alokasi per-frame steady state;
konfeti pool shell. Offline sesudah kunjungan pertama (fondasi D-7);
`/api/*` dikecualikan dari service worker sebelum sync hidup (fondasi §8.5).

### 6.3 Strategi tes

- **Simulasi balancing ter-seed (gerbang utama):** rules headless Node,
  200 seed × strategi skrip (harga wajar pasif, aktif saring+renovasi,
  rakus harga tinggi) × 5 tahun-game; assert tonggak §3.9 dalam toleransi,
  okupansi per tipe dalam pita §3.2, tunggakan tidak meledak, strategi
  rakus tidak mendominasi strategi wajar. Angka konsep yang gagal simulasi
  **diubah di konsep**, bukan dilonggarkan diam-diam.
- **Save:** round-trip, korupsi slot A/B, migrasi per versi, tolak versi
  lebih baru, settle offline jam palsu (negatif & raksasa), ukuran skala
  maks <64 KB terukur.
- **RNG:** pin output pertama; sweep distribusi arketipe/tunggakan.
- **UI:** overflow mobile 390px 0 meluber; screenshot desktop + mobile
  direview (denah, kartu pelamar, bottom-sheet) gerbang sebelum commit
  (aturan Aris); target sentuh rendered ≥44/≥52px; fokus modal;
  reduced-motion + muted terbaca; pencarian posisi 0 kueri representatif;
  nol tautan mati.

---

## 7. Konten & data yang dikurasi

| Konten | Jumlah v1 | Metode | Lisensi |
|---|---|---|---|
| Tipe kamar + tampak denah SVG | 4 tipe × varian pintu/jendela | Vektor sendiri | Karya sendiri |
| Arketipe penghuni | 6 (§3.6) + sifat | Kurasi manual + parameter | Sendiri |
| Nama penghuni/pelamar | ±160 nama depan Indonesia umum | Kurasi manual; bukan data pribadi nyata; hindari nama tokoh publik | Sendiri |
| Teks keluhan, sapa, event, misi | ±40 keluhan/sapa, ±20 event, ±30 misi | Tulis manual Bahasa Indonesia, nada hangat | Sendiri |
| Nama cabang/lokasi | generik ("Kos Dekat Kampus") | Manual; tanpa nama kampus/kota nyata sebagai klaim lokasi | Sendiri |

Tidak ada aset pihak ketiga, tidak ada aset AI berbayar (fondasi §7.3),
tidak menyalin konten/nama/aset kompetitor atau platform kos mana pun.
Bahasa teks penghuni dijaga sopan dan tidak menstereotipkan gender/agama/
daerah; aturan kos digambarkan sebagai pilihan pengelolaan, bukan penilaian
moral penghuni.

---

## 8. Risiko, pertanyaan terbuka, estimasi sprint

### 8.1 Risiko utama

1. **Ritme terlalu lambat** di bulan sepi (pelamar jarang, tanggal 1 masih
   20 detik lagi) — mitigasi: keluhan/keputusan kecil di antara tanggal 1,
   kecepatan 2×/4× jelas, misi pendek. Dibuktikan playtest.
2. **Penghuni terasa seperti angka**, bukan orang — mitigasi: nama, sifat,
   gelembung sapa, riwayat betah; jangan tambah sistem sebelum ini terasa.
3. **Ekonomi meleset**: sewa nyata + biaya kompresi adalah tebakan terukur;
   gerbang simulasi §6.3.
4. **Intent SEO tercemar** pencarian kos sungguhan: label jujur §1.1;
   pantau kueri masuk sesudah live.
5. **Sensitivitas aturan kos** (jam malam, tamu): copy netral dua arah,
   tidak ada aturan yang digambarkan sebagai kebenaran moral (§7).

### 8.2 Pertanyaan untuk Aris (dengan rekomendasi)

1. **Cap offline 9 bulan-game @50%** menyimpang dari titik awal fondasi
   8 jam nyata karena kompresi waktu (§3.8). Setuju, atau 6/12 bulan?
   Rekomendasi: 9.
2. **Mulai dengan bangunan warisan 4 kamar** (§3.2) vs tanah kosong bangun
   sendiri? Rekomendasi: warisan — keputusan pertama soal penghuni, dan
   membedakan dari Juragan Rental yang mulai dari garasi kosong.
3. **Prestige reset** gelombang-1 atau cabang saja dulu? Rekomendasi sama
   dengan Rental: cabang dulu, prestige dirancang tetapi dibangun belakangan.
4. **Nama kos pemain** teks bebas lokal untuk kartu progres — setuju
   (tidak dikirim server), atau nama bawaan saja?
5. **Aturan kos** (§2.3) masuk v1 penuh atau versi ringkas 2 slider?
   Rekomendasi: ringkas dulu (jam malam + tamu), hewan/rokok menyusul bila
   terbukti dipakai pemain.

### 8.3 Estimasi sprint build (relatif terhadap sprint tool existing)

Asumsi shell + save fondasi sudah ada (fondasi §9 fase 1–2). Juragan Kos
setara berat Juragan Rental: rules penghuni/ekonomi + simulasi ≈ 1 sprint
tool besar, UI denah/pelamar ≈ 1 sprint, integrasi registry/SEO/tes/
screenshot ≈ ½ sprint. **Total ±2,5 sprint tool** sesudah fondasi; bila
dibangun sesudah Warung Tycoon/Rental, pola offline-settle, kartu bulanan,
dan kartu progres dipakai ulang sehingga ±2 sprint. Estimasi **UNVERIFIED**
sampai sprint fondasi memberi laju nyata.

### Register UNVERIFIED dokumen ini

Volume keyword (§1.1); parameter arketipe & peluang tunggakan/event
(§3.6/§3.7); okupansi target per tipe (§3.2); tonggak waktu §3.9 sebelum
simulasi; estimasi sprint §8.3; harga sewa/biaya bangun jangkar §3.1 adalah
halaman publik yang bergerak menurut kota, bukan data resmi dan bukan
dataset situs.
