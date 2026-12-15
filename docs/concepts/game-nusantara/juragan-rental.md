# Juragan Rental — Konsep Deep (Game Nusantara #2)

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
`juragan-rental`, hidup di `/tools/juragan-rental/`, Kategori 19
"Game Nusantara", aritmetika gelombang pertama 275/19/295/296 (fondasi §8.1).

**Satu kalimat:** kamu juragan rental kendaraan di kota kecil — order masuk
terus, unit keluar-masuk garasi tiap hari, dan musim mudik adalah panen
rayamu kalau armada dan kondisi unitmu siap.

**Hook:** garasi yang hidup. Bukan tabel angka: motor dan mobil digambar
vektor di petak garasi, keluar saat disewa (petak kosong + papan "KELUAR —
kembali Kamis"), masuk lagi dengan odometer naik dan kondisi turun. Keputusan
inti pemain bukan "klik untuk uang" melainkan **alokasi armada di bawah
permintaan yang berfluktuasi**: terima order mana, pakai unit apa, kapan
servis, kapan tahan unit untuk musim ramai, dan berapa tarif dipasang.

> **Peringatan angka (wajib tampil juga di halaman game):** semua angka di
> dokumen ini adalah **angka balancing game**, dikompresi dari dunia nyata
> agar sesi 5 menit terasa maju. Angka ini **bukan** dataset resmi situs
> (pajak kendaraan/PKB di `src/data/id-pkb.json`, KPR di `id-kpr-ltv.json`)
> dan tidak boleh dicampur atau dikutip sebagai data tarif/pajak sungguhan.
> Jangkar dunia nyata dicantumkan terpisah dengan sumber (§3.1); sisanya
> ditandai UNVERIFIED.

---

## 1. Identitas & SEO

| Field | Nilai |
|---|---|
| Slug | `juragan-rental` → `/tools/juragan-rental/` |
| Nama tampil (H1) | Juragan Rental — Simulator Manajemen Rental Motor & Mobil |
| Genre registry | `simulasi` (fondasi §8.2), pemain 1, durasi sesi [3, 10] menit |
| `simpan` | `cloud-opsional` (local-first IndexedDB; login kode sinkronisasi opsional, fondasi §4–§5) |
| `offline` | `true` (sesudah kunjungan pertama, fondasi D-7) |
| Kontrol | `sentuh`, `keyboard`, `mouse` (tanpa gamepad gelombang-1) |
| Compiler | `js` (DOM + vanilla TS, fondasi §7.1) |
| Sesi target | 3–10 menit aktif; cek 1 menit juga bermakna (terima order, servis, tutup) |
| Audiens | Pemain kasual Indonesia 16–40 th yang kenal budaya rental/mudik; penggemar tycoon/idle ringan; pencari "game rental" di ponsel Android kelas bawah–menengah |

### 1.1 SEO (draf registry; pola existing fondasi §8.3)

- **seoTitle:** `Juragan Rental — Game Simulator Manajemen Rental Motor & Mobil Online | free-toolkits`
- **H1:** `Juragan Rental — Simulator Manajemen Rental Motor & Mobil`
- **Meta description (draf, ±155 karakter):** "Game tycoon rental kendaraan: beli motor & mobil, atur tarif, layani order harian, servis armada, dan panen musim mudik. Gratis, tanpa daftar, progres tersimpan di perangkat."
- **Label jujur anti-bait:** kata **"simulator manajemen/tycoon"** wajib ada di
  seoTitle, H1, meta, dan paragraf pembuka. Dilarang memakai frasa yang
  menarget intent simulator mengemudi ("simulator mengemudi", "game nyetir",
  "balap", "3D") di title/meta/keywords — pemain yang mencari game menyetir
  harus tahu dari hasil pencarian bahwa ini game mengelola bisnis rental,
  bukan mengemudikan kendaraan. Tidak ada mode mengemudi di game ini.
- **keywords = tags (daftar identik persis, pola registry existing):**
  `game juragan rental`, `simulator manajemen rental`, `game rental motor`,
  `game rental mobil`, `tycoon rental kendaraan`, `game bisnis rental online`,
  `simulator rental motor mobil`
- Volume pencarian semua keyword di atas: **UNVERIFIED** (belum diukur;
  fondasi §11.7). Tidak ada angka volume yang diklaim di konsep ini.
- **Aman merek dagang:** nama generik Indonesia; tipe kendaraan generik
  ("Matic 110", "MPV Keluarga 7 Kursi") — **tanpa nama merek/model**
  kendaraan apa pun di game, SEO, maupun aset (§7). Tidak meniru nama,
  tata letak, atau aset game tycoon komersial mana pun.

### 1.2 FAQ (5, tampil = schema = registry)

1. **Apakah Juragan Rental game mengemudi?** Bukan. Ini simulator
   manajemen/tycoon: kamu mengelola bisnis rental — membeli armada, mengatur
   tarif, menerima order, dan merawat kendaraan. Tidak ada mode menyetir.
2. **Apakah harus daftar/login untuk bermain?** Tidak. Game utuh tanpa akun;
   progres tersimpan di perangkat ini (IndexedDB). Login kode sinkronisasi
   hanya opsional bila ingin melanjutkan di browser/perangkat lain.
3. **Apakah bisa dimainkan offline?** Bisa, sesudah kunjungan pertama halaman
   game termuat. Saat kamu pergi, armada tetap menghasilkan pendapatan
   offline terbatas yang diringkas saat kembali.
4. **Apakah uang di game bisa dibeli atau diuangkan?** Tidak. Semua rupiah di
   game adalah mata uang permainan; tidak ada pembelian dalam game, tidak ada
   hadiah nyata, tidak ada judi.
5. **Apakah tarif dan harga kendaraan di game sama dengan dunia nyata?**
   Terinspirasi kisaran nyata tetapi dikompresi untuk balancing permainan,
   jadi jangan dipakai sebagai patokan tarif rental atau harga kendaraan
   sungguhan. Untuk hitungan pajak kendaraan sungguhan, pakai Kalkulator
   Pajak Kendaraan di situs ini.

### 1.3 Tautan internal (dua arah, nol tautan mati)

- Ke hub `/kategori/game-nusantara/` dan game saudara gelombang pertama
  (terutama `juragan-kos`, `warung-tycoon`, `toko-kelontong` bila sudah live;
  tautan hanya dipasang ke halaman yang benar-benar ada pada sprint-nya).
- Ke Kategori 14 "Kalkulator Gaji, Pajak & UMKM": `/tools/pajak-kendaraan/`
  (pasangan alami: pajak kendaraan sungguhan vs versi game),
  `/tools/pajak-umkm/`, `/tools/harga-jual-umkm/`, `/tools/kwitansi-umkm/`.
- Ke Kategori "Keuangan, Bisnis & Produktivitas":
  `/tools/margin-markup-calculator/`, `/tools/compound-interest-calculator/`.
- Dari halaman-halaman itu kembali ke game hanya lewat mekanisme
  `CROSS_LINKS` existing pada sprint build (bukan janji konsep ini), dengan
  label yang tetap jujur "game simulator manajemen".

---

## 2. Loop inti & model waktu

### 2.1 Model waktu (eksplisit, mengikat balancing)

| Kecepatan | 1 detik nyata | 1 hari-game | 1 bulan-game (30 hari) |
|---|---|---|---|
| Jeda (pause) | 0 | — | — |
| **1× (default)** | **2 jam-game** | **12 detik** | **6 menit** |
| 2× | 4 jam-game | 6 detik | 3 menit |
| 4× | 8 jam-game | 3 detik | 1,5 menit |

- Kalender game: tahun 360 hari (12 bulan × 30 hari), mulai **1 Januari
  Tahun 1**. Nama bulan Indonesia; hari dalam seminggu diturunkan dari
  hitungan hari (Senin–Minggu) untuk pola akhir pekan.
- Musim adalah fungsi kalender, bukan acak: **mudik Lebaran** dipatok pada
  jendela tetap kalender game (mis. 10 hari terakhir bulan ke-4 + 5 hari
  pertama bulan ke-5, label "Musim Mudik"), libur akhir tahun (20–30 Des
  game), libur sekolah (bulan ke-7). Tanggal Lebaran sungguhan bergeser tiap
  tahun — game **sengaja** memakai jendela tetap dan tidak mengklaim
  mengikuti kalender Hijriah (dicatat sebagai keputusan, §8).
- Simulasi berjalan per **jam-game** (tick diskret 2 jam per detik nyata di
  1×; akumulator timestep tetap ala fondasi §3.2). Order, pengembalian unit,
  dan event dievaluasi per tick; pendapatan diakui saat unit kembali atau
  per hari sewa berjalan (§3.4), bukan per frame.
- Pause otomatis saat tab tersembunyi (fondasi §3.2); jeda panjang ditangani
  offline-settle (§3.8), bukan lompatan simulasi.

Alasan pacing: sewa kendaraan berdurasi 1–7 hari-game, jadi 1 hari = 12 detik
membuat unit benar-benar keluar-masuk dalam satu sesi 5 menit (±25 hari-game)
tanpa order terasa kedaluwarsa sebelum sempat dibaca. Ini **berbeda secara
sengaja** dari Juragan Kos (1 detik = 1 hari, bulan = 30 detik) karena unit
rental berputar harian sedangkan penghuni kos berputar bulanan.

### 2.2 Enam puluh detik pertama (pemain baru)

1. **0–10 dtk:** panggung garasi kosong 6 petak, kas **Rp60 jt**, satu kartu
   misi: "Beli motor pertamamu." Tombol besar **Beli Kendaraan** (≥52px)
   berdenyut halus (mati di reduced-motion). Tanpa tutorial modal berlapis.
2. **10–25 dtk:** etalase dealer: 3 pilihan pertama saja yang terbuka
   (Matic 110 bekas Rp6,5 jt / Matic 125 bekas Rp9 jt / Matic 110 baru
   Rp15 jt), sisanya terkunci dengan harga terlihat (target selalu tampak).
   Beli = unit meluncur masuk petak garasi + bunyi kunci kontak sintesis.
3. **25–40 dtk:** order pertama masuk otomatis (dijamin seed tutorial):
   "Wisatawan — Matic, 2 hari, Rp160 rb." Kartu order menunjuk unit yang
   cocok; satu ketuk **Terima** (≥52px), unit keluar garasi, papan petak
   berubah "KELUAR · kembali Rab".
4. **40–60 dtk:** order kedua dan ketiga masuk; pemain membeli motor kedua
   atau menerima order dengan unit tersisa; HUD kas mulai bergerak; misi
   berikutnya muncul: "Punya 3 unit" / "Atur tarifmu". Pemain sudah
   melakukan tiga verba inti — **beli, terima order, lihat unit kembali** —
   sebelum menit pertama habis.

Tidak ada klik-untuk-uang. Uang hanya datang dari sewa yang selesai/berjalan,
agar fantasi "juragan" tidak runtuh jadi clicker.

### 2.3 Loop sesi (menit-ke-menit)

1. **Baca papan order** (antrean maks 5 kartu, tiap kartu: segmen penyewa,
   tipe diminta, durasi, tarif ditawarkan, sisa waktu terima). Order
   kedaluwarsa dalam 6–18 jam-game (3–9 detik nyata di 1×) — cukup untuk
   memutuskan, cukup singkat untuk terasa hidup. **Terima** menugaskan unit
   cocok terbaik secara otomatis (kondisi tertinggi yang memenuhi tipe);
   pemain bisa mengganti unit lewat pemilih bila mau menyimpan unit bagus.
   **Tolak** tanpa penalti selain order hilang.
2. **Jaga kondisi armada.** Tiap unit punya kondisi 0–100%. Di bawah 40%
   risiko mogok/komplain naik; di bawah 15% unit tidak bisa disewakan.
   Servis ringan/berat mengembalikan kondisi, memakan waktu unit di bengkel
   (petak "SERVIS") dan kas.
3. **Atur tarif per kelas** (slider −30%…+60% dari tarif pasar). Tarif
   menaikkan margin tetapi menurunkan peluang order & okupansi (§3.5);
   tarif musim mudik adalah keputusan strategis utama.
4. **Belanja pertumbuhan:** unit baru, petak garasi tambahan, staf
   (admin auto-terima, mekanik, sopir), fasilitas (cuci, asuransi, promosi).
5. **Tanggapi event** (kartu keputusan, §3.7): unit rusak di jalan, penyewa
   minta perpanjangan, tawaran kontrak perusahaan, razia kelengkapan surat.
6. **Tutup sesi kapan saja.** Autosave di batas aman; kembali lagi disambut
   ringkasan offline (§3.8). Tidak ada hukuman karena pergi.

Otomasi bertahap adalah hadiah progres: admin (staf) mengaktifkan
**auto-terima** dengan aturan pemain (terima bila tarif ≥ X% pasar dan unit
tersedia), mekanik auto-servis di bawah ambang. Awal game manual itu nikmat;
akhir game manual itu beban — desain memindahkan pemain dari operator ke
pemilik.

### 2.4 Progres jangka panjang, tujuan, prestige

- **Tangga reputasi** (bintang 1–5, dari kepuasan penyewa + ketepatan unit):
  membuka segmen penyewa premium (korporat, wisatawan asing label generik
  "tamu luar kota"), menaikkan tarif yang diterima pasar.
- **Cabang kota** (ekspansi, bukan reset): Cabang 1 kota asal (permintaan
  campuran) → Cabang 2 **kota wisata** (motor dominan, akhir pekan & liburan
  meledak, hari biasa sepi) → Cabang 3 **kota bandara/industri** (mobil &
  kontrak bulanan dominan, permintaan stabil). Tiap cabang: garasi, staf, dan
  pool permintaannya sendiri; kas bersama. Membuka cabang = pembelian besar
  (Rp150 jt / Rp600 jt, angka balancing) + syarat reputasi.
- **Prestige opsional "Jual & Mulai Lagi"** (tersedia sesudah cabang ke-2):
  reset armada/kas/cabang, simpan **Lencana Juragan** permanen: +5%
  tarif diterima pasar per lencana (maks 10) + garasi awal +1 petak per
  3 lencana. Prestige tidak pernah dipaksakan; kurva tanpa prestige tetap
  bisa dimainkan sampai armada maks.
- **Tujuan berlapis:** misi pendek (milestone kas/armada/reputasi, hadiah
  kas kecil + konfeti shell), target musim ("siapkan 8 unit sehat sebelum
  mudik"), dan kartu progres akhir sesi (§4.4).

### 2.5 Kurva kesulitan

Sulit bukan dari musuh, melainkan dari **modal yang menganggur dan unit yang
salah beli**: awal game longgar (permintaan melebihi armada), tengah game
permintaan per kelas jenuh (§3.5 pool per segmen) sehingga menambah motor
ke-15 di cabang yang sama nyaris tak menambah okupansi — pemain didorong ke
kelas/cabang lain. Biaya tetap (sewa lahan garasi, gaji staf, pajak tahunan
unit) naik bertahap per cabang agar armada raksasa yang menganggur terasa
berat. Event buruk diskalakan terhadap ukuran armada tetapi dibatasi
frekuensinya (§3.7) agar tidak jadi pajak acak yang menjengkelkan.

---

## 3. Model ekonomi (dalam)

### 3.1 Jangkar dunia nyata vs angka game

Jangkar tarif sewa (halaman tarif publik, diakses 15 Des 2026; harga pasar
bergerak, bukan data resmi):

- Motor matic 110cc: **Rp70–90 rb/hari**; 125cc Rp80–130 rb; premium
  150–160cc Rp130–180 rb; 250cc ±Rp310 rb (katalog SiapPergi:
  https://siappergi.com/id/guides/sewa-motor-matic). Penyedia lain di Bali
  mematok mulai Rp50–70 rb/hari untuk unit lebih tua
  (https://www.vrmtrans.com/sewa-motor-nusa-dua.html).
- Mobil MPV keluarga lepas kunci: **Rp300–475 rb/hari** di Jakarta/Bandung/
  Surabaya, bulanan ±Rp5,5–6,5 jt (https://mauren.id/blog/harga-rental-mobil-jakarta-bandung-surabaya;
  https://obetrentcar.co.id/layanan/rental-mobil-lepas-kunci/).
- Harga beli: matic 110 baru mulai ±Rp18–19,6 jt OTR Jakarta
  (https://moladin.com/news/motor-matic-baru-termurah-2026/2/); MPV keluarga
  bekas ±Rp100–195 jt tergantung tahun/kondisi, baru ±Rp188–236 jt (listing
  Carmudi: https://www.carmudi.co.id/mobil-dijual/toyota/avanza/body-MPV/indonesia?type=used).

**Kompresi game yang dinyatakan terbuka:** tarif sewa game memakai kisaran
nyata di atas apa adanya (agar terasa Indonesia), tetapi **harga beli
dikompresi ±40–60%** dan okupansi dibuat lebih ramah daripada rata-rata
usaha rental sungguhan, supaya unit berikutnya terjangkau dalam menit,
bukan bulan. Rasio harga-beli/tarif nyata (±200–250× tarif harian motor)
akan membuat payback ±1 tahun-game per unit — benar secara bisnis, mati
secara permainan. Semua tabel di bawah adalah angka balancing hasil
kompresi itu.

### 3.2 Modal awal & katalog kendaraan

Modal awal **Rp60 jt** + garasi sewa 6 petak (cabang 1). Cukup untuk 4–6
motor bekas + cadangan servis, atau 2 motor baru + 1 bekas — pilihan
pertama yang nyata. Nama tipe generik, tanpa merek (§7).

| Kelas (generik) | Bekas | Baru | Tarif pasar/hari | Okupansi target* | Biaya harian rata-rata† | Net/hari target | Payback target |
|---|---:|---:|---:|---:|---:|---:|---:|
| Matic 110 | Rp6,5 jt | Rp15 jt | Rp80 rb / Rp95 rb | 70% / 75% | Rp14 rb / Rp10 rb | Rp42 rb / Rp61 rb | 155 / 245 hari |
| Matic 125 | Rp9 jt | Rp19 jt | Rp100 rb / Rp115 rb | 70% / 75% | Rp16 rb / Rp12 rb | Rp54 rb / Rp74 rb | 167 / 257 hari |
| Matic Premium 155 | Rp17 jt | Rp30 jt | Rp150 rb / Rp175 rb | 65% / 70% | Rp24 rb / Rp20 rb | Rp74 rb / Rp103 rb | 231 / 293 hari |
| MPV Keluarga 7 Kursi | Rp70 jt | Rp150 jt | Rp400 rb / Rp475 rb | 65% / 68% | Rp50 rb / Rp45 rb | Rp210 rb / Rp278 rb | 333 / 540 hari |
| SUV 7 Kursi | Rp110 jt | Rp220 jt | Rp600 rb / Rp700 rb | 55% / 60% | Rp75 rb / Rp65 rb | Rp255 rb / Rp355 rb | 431 / 620 hari |
| Minibus 12 Kursi | Rp120 jt | Rp240 jt | Rp750 rb / Rp875 rb | 50% / 55% | Rp90 rb / Rp80 rb | Rp285 rb / Rp401 rb | 421 / 599 hari |

\* Okupansi target pada tarif pasar, reputasi bintang 3, di luar musim ramai.
† Rata-rata per hari kalender: servis berkala + ban/aki + pajak & asuransi
diamortisasi + cuci. Bukan angka resmi; komponen pajak game sengaja
disederhanakan jadi pos tahunan per unit (motor Rp350 rb/th, mobil
Rp3,5 jt/th, angka balancing) dan **tidak** memakai dataset PKB situs.

Payback **sengaja memanjang per tier** (konvensi idle/tycoon: generator tier
lebih tinggi membayar dirinya lebih lambat; referensi pola, bukan standar
terverifikasi: https://gamebuilderagent.com/guides/idle-clicker-game-maker).
Tier mahal dibenarkan bukan oleh efisiensi, melainkan **pool permintaan
terpisah** (§3.5): pasar motor cabang 1 jenuh di ±12 unit, sedangkan order
MPV/minibus (keluarga mudik, rombongan, kontrak) tidak bisa dilayani motor.
Unit **baru** vs **bekas**: baru = kondisi awal 100%, tarif pasar lebih
tinggi, biaya harian lebih rendah, tetapi payback lebih panjang; bekas =
murah, kondisi awal 55–80% (acak ter-seed saat etalase dimuat), lebih sering
servis. Jual unit: 55–75% harga beli diskalakan kondisi & umur (penyusutan
±1,2%/bulan-game untuk mobil, ±1,8% motor, lantai 25% harga beli).

### 3.3 Tarif, durasi, dan pendapatan

- Tarif pemain per kelas: slider 70–160% tarif pasar, langkah 5%. Tarif
  order yang ditawarkan = tarif pemain × pengali musim × pengali segmen,
  dibulatkan ke Rp5 rb terdekat.
- Durasi sewa terdistribusi: motor 1 hari 45%, 2 hari 30%, 3–4 hari 18%,
  5–7 hari 7%; mobil 1 hari 35%, 2–3 hari 40%, 4–7 hari 20%, kontrak
  bulanan 5% (hanya reputasi ≥3, dibayar di muka per bulan-game).
  Distribusi ini **asumsi balancing UNVERIFIED**, dituning dari simulasi (§6.3).
- Pendapatan diakui **per hari sewa berjalan** (kas bertambah tiap tengah
  malam game untuk unit yang sedang keluar) agar HUD hidup, bukan menunggu
  unit kembali. Perpanjangan sewa: peluang 15% saat jatuh tempo bila kondisi
  unit ≥50%, +1–2 hari tarif sama.
- Deposit & denda keterlambatan disederhanakan: keterlambatan 10% order
  (+2–8 jam-game, dibayar tarif per jam = tarif harian/12); tanpa mekanik
  deposit/tahan KTP (bukan fantasi yang ingin diajarkan game ini).

### 3.4 Kondisi, servis, penyusutan

- Kondisi turun per hari sewa: motor −1,2 poin, mobil −0,9 poin, dikali
  faktor umur unit (unit >3 tahun-game ×1,5) dan segmen penyewa (rombongan/
  luar kota ×1,3). Odometer kosmetik naik 40–120 km/hari sewa motor,
  80–250 km mobil.
- Servis ringan (oli + cek): motor Rp120 rb / mobil Rp450 rb, 4 jam-game,
  +25 poin. Servis berat: motor Rp450 rb / mobil Rp1,8 jt, 1 hari-game,
  kondisi ke 95%. Di bawah 40%: peluang komplain per order 8% (reputasi −,
  refund 25% hari itu); di bawah 15%: unit mogok saat kembali, wajib servis
  berat. Angka-angka ini target balancing, bukan tarif bengkel resmi.
- Asuransi (fasilitas, §3.6) memotong biaya event kecelakaan 80%.

### 3.5 Model permintaan & musim

Permintaan harian per cabang per kelas = `basis kelas × pengali hari ×
pengali musim × pengali tarif × pengali reputasi`, diubah jadi order diskret
oleh RNG ter-seed (§5.3). Basis cabang 1 (order/hari pada tarif pasar,
bintang 3): Matic 110/125 gabungan 6, Premium 155: 2, MPV: 1,6, SUV: 0,7,
Minibus: 0,5. Pool jenuh secara alami: order yang tidak terlayani hilang,
jadi armada di atas ±1,6× basis kelas hanya menaikkan okupansi marginal.

| Pengali | Nilai target |
|---|---|
| Hari biasa (Sen–Kam) | 1,0 |
| Jumat–Minggu | motor 1,25 · mobil 1,5 |
| Musim mudik (15 hari) | motor 1,4 · **mobil 2,6**, tarif diterima pasar +50% (mobil) / +20% (motor) |
| Libur akhir tahun (11 hari) | 1,6 semua kelas, tarif +25% |
| Libur sekolah (bulan ke-7) | 1,35, tarif +15% |
| Bulan sepi (bulan ke-2) | 0,75 |
| Tarif pemain 70% / 100% / 130% / 160% pasar | permintaan ×1,45 / ×1,0 / ×0,62 / ×0,35 |
| Reputasi 1★ / 3★ / 5★ | ×0,6 / ×1,0 / ×1,35 dan segmen premium terbuka di 3★/4★ |

Kurva tarif-permintaan dibuat agar pendapatan kotor optimal di sekitar
105–120% tarif pasar di hari biasa dan 140–160% saat mudik — pemain yang
rajin menggeser slider musiman menang, pemain yang diam tetap untung.

### 3.6 Staf & fasilitas (pengeluaran pertumbuhan)

| Item | Biaya | Efek |
|---|---|---|
| Petak garasi tambahan | Rp4 jt/petak (naik ×1,35 per petak, maks 24/cabang) | Kapasitas armada cabang |
| Admin | gaji Rp2,2 jt/bulan-game | Auto-terima order sesuai aturan pemain |
| Mekanik | gaji Rp2,8 jt/bulan-game | Auto-servis ringan di bawah ambang; servis 30% lebih murah |
| Sopir (per unit mobil) | gaji Rp3 jt/bulan-game | Membuka order "dengan sopir" tarif +60%, pool mobil +40% |
| Fasilitas cuci sendiri | Rp8 jt sekali | Biaya cuci 0, kepuasan + |
| Asuransi armada | Rp180 rb/unit/bulan-game | Biaya event kecelakaan −80% |
| Promosi media sosial | Rp1,5 jt/bulan-game (toggle) | Permintaan +15% |
| Papan nama & neon | Rp5 jt sekali | Reputasi dasar +0,3★, permintaan malam +10% |

Gaji & sewa lahan (cabang 1 Rp3 jt/bulan, cabang 2 Rp5 jt, cabang 3 Rp9 jt)
dipotong tiap tanggal 1 bulan-game dengan rincian di kartu bulanan — momen
"tanggal 1" adalah detak ritme kedua setelah churn harian. Semua angka
balancing; gaji dunia nyata tidak diklaim.

### 3.7 Event prosedural ter-seed

Event adalah kartu keputusan (bukan hukuman acak tanpa pilihan), maks
1 event besar per 3 hari-game, tidak muncul saat offline-settle (§3.8):

| Event | Pemicu/peluang target | Pilihan pemain |
|---|---|---|
| Unit rusak di jalan | kondisi <40%: 6%/order | Kirim mekanik (biaya + reputasi selamat) / tarik unit (murah, reputasi −) |
| Kecelakaan ringan | 0,8%/order mobil, 0,5% motor | Bayar perbaikan (asuransi memotong) / klaim ke penyewa (reputasi −, kas selamat sebagian) |
| Penyewa minta perpanjangan premium | 8% saat kembali, musim ramai | Terima tarif +30% / tolak demi order berikutnya |
| Tawaran kontrak perusahaan | reputasi ≥3, ±1×/bulan | Kunci 1–3 mobil 1 bulan tarif stabil / tolak |
| Razia kelengkapan surat | ±2×/tahun-game | Unit pajak telat didenda; bayar pajak tepat waktu = event lewat begitu saja |
| Banjir di garasi | musim hujan (bulan 11–2), 10%/musim/cabang | Pindahkan unit (sewa lahan tinggi semusim) / risiko kondisi −15 semua unit |
| Penyewa kabur / unit tak kembali | sangat jarang 0,15%/order, hanya tanpa asuransi+admin | Lapor (unit kembali 7 hari, kondisi −30) — tidak pernah hilang permanen di gelombang-1 |
| Order rombongan besar | musim ramai | Butuh minibus/2 MPV sekaligus, tarif +40% |

Peluang di atas adalah **target balancing UNVERIFIED**; keadilan acak tidak
diklaim sebagai "acak adil CSPRNG" (itu milik dadu/kocokan Kategori 17) —
ini RNG ter-seed untuk reproduksibilitas (§5.3).

### 3.8 Offline earnings (menyimpang terukur dari titik awal fondasi)

Fondasi §4.4: cap 8 jam nyata @50% sebagai titik awal, angka final per game.
Dengan kompresi 1 hari-game = 12 detik, 8 jam nyata setara 2.400 hari-game —
membayarnya mentah akan memberi ±Rp200 jt ke armada awal semalam dan
menghancurkan kurva. Karena itu cap dinyatakan dalam **waktu-game**:

`settle = min(elapsed nyata → hari-game, 60 hari-game) × efisiensi 50% ×
net harian armada saat pergi`, dihitung per segmen bila kontrak bulanan
jatuh tempo di tengah (fondasi §4.4). Enam puluh hari-game @50% ≈ 6 menit
bermain aktif — setara satu sesi baik, cukup untuk membeli 1 motor bekas
bagi pemain awal yang kembali besok, tidak cukup untuk melompati tier.
Selama offline: tidak ada event buruk, tidak ada unit hilang, kondisi turun
setengah laju normal, order tidak menumpuk. Modal "Selamat datang kembali"
menyatakan angka, cap, dan efisiensi secara terbuka. Manipulasi jam:
diperlakukan persis fondasi §4.4 (elapsed negatif = 0, tanpa hukuman).

### 3.9 Target balancing & anti-grind

| Tonggak | Target (simulasi §6.3 wajib membuktikan) |
|---|---|
| Unit pertama | <30 detik |
| Pembelian bermakna berikutnya (unit/servis/fasilitas) | tiap 30–90 detik di 10 menit pertama |
| Unit ke-5 (dari modal awal 4 motor bekas) | ±5–8 menit aktif @1× |
| Motor premium pertama | ±20–35 menit kumulatif |
| MPV pertama | ±45–75 menit kumulatif atau ±4–6 hari kembali harian |
| Cabang 2 | ±3–5 jam kumulatif |
| Prestige pertama masuk akal | sesudah cabang 2 + 1 musim mudik penuh |

Anti-grind: tidak ada klik-uang, tidak ada iklan, tidak ada energi/stamina,
tidak ada mata uang premium. Kemajuan datang dari keputusan alokasi dan
waktu; pemain yang hanya menunggu tetap maju (idle), pemain yang mengoptimalkan
tarif/servis maju ±30–50% lebih cepat — bukan 10×. Format angka: `Rp850 rb`,
`Rp6,5 jt`, `Rp1,25 M` (M = miliar), selalu 3 angka signifikan, pemisah
desimal koma ala Indonesia; angka internal pecahan disimpan utuh,
pembulatan hanya tampilan (fondasi §4.4).

### 3.10 Keadaan gagal (bangkrut) & pemulihan

Kas boleh negatif sampai **−Rp10 jt** (overdraft "talangan koperasi",
bunga 2%/bulan-game atas saldo negatif). Di bawah itu: mode **krisis** —
tidak bisa beli unit, order tetap jalan, kartu pemulihan menawarkan:
(1) jual unit (harga darurat 45% nilai), (2) pinjaman darurat Rp15 jt
bunga 5%/bulan maks 1× per tahun-game, (3) tutup cabang termahal.
Bangkrut total (kas < −Rp25 jt dan armada 0) = layar akhir yang jujur
dengan statistik perjalanan + tombol **Mulai Lagi** (save baru, lencana
prestige tetap). Tidak ada penghapusan progres diam-diam; krisis selalu
didahului peringatan HUD saat kas < biaya tetap 1 bulan.

---

## 4. Konsep UX (per-tool, bukan template tycoon generik)

Mode impeccable: **Operate** (pemain menyelesaikan tugas mengelola) dengan
panggung garasi sebagai elemen Experience. Hierarki: garasi hidup di tengah,
keputusan di tepi yang terjangkau jempol.

### 4.1 Layout

- **Desktop (≥1024px):** tiga kolom — kiri papan order (antrean kartu),
  tengah panggung garasi (grid petak unit, langit berubah mengikuti jam-game:
  pagi/siang/senja/malam), kanan panel terpilih (unit/order/kelas tarif).
  HUD atas: kas, tanggal+jam game, musim, reputasi, kontrol kecepatan/jeda.
  Bilah bawah: Beli · Armada · Tarif · Staf & Fasilitas · Cabang · Laporan.
- **Mobile (390px acuan):** panggung garasi di atas (±40% tinggi), tab bawah
  tetap dalam jangkauan jempol: **Order** (badge jumlah), **Garasi**,
  **Beli**, **Kelola**. Kartu order jadi daftar vertikal; panel detail jadi
  bottom-sheet. Aksi utama (Terima Order, Beli) ≥52px; target sekunder
  ≥44px (fondasi §3.1). Tidak ada hover-dependence; tidak ada gesture wajib —
  semua aksi punya tombol ketuk yang setara (geser kartu order untuk
  terima/tolak boleh ada sebagai jalan pintas, tombol selalu tampil).
- Deskripsi singkat di atas workspace, detail SEO/FAQ di bawah (aturan layout
  Aris, fondasi §8.3); panggung game adalah workspace-nya.

### 4.2 Yang hidup & beranimasi

- Unit keluar: meluncur keluar petak ke jalan kecil di depan garasi (WAAPI/
  CSS transform, ±600ms), petak menampilkan papan status + hitung mundur
  kembali. Unit masuk: berhenti, lampu sein berkedip 2×, angka pendapatan
  hari itu melayang ke HUD kas (number-pop tier kecil `game-feel`).
- Kondisi terbaca sekilas: bilah kondisi + ikon kunci pas berdenyut di bawah
  40%; warna **bukan** satu-satunya sinyal (ikon + label teks "Servis!").
- Jam-game menggerakkan langit panggung dan lampu garasi menyala malam hari;
  musim mudik: spanduk "Musim Mudik" + antrean order terlihat lebih ramai +
  confetti kecil saat rekor pendapatan harian pecah (tier sedang, sekali).
- Semua animasi kembali persis ke rest; `prefers-reduced-motion` + setting
  reduce-shake/flash shell: unit berpindah tanpa meluncur, angka langsung
  tampil, hasil tetap terbaca dalam mode senyap (fondasi §3.5).

### 4.3 Juice moments (tier `game-feel`)

| Tier | Momen | Cue |
|---|---|---|
| Kecil | Order diterima, unit kembali, kas bertambah | pop angka, bunyi kunci/koin sintesis, petak berdenyut sekali |
| Sedang | Beli unit baru, naik bintang reputasi, kontrak perusahaan | unit meluncur masuk + sorot cahaya, stinger pendek, kartu pencapaian |
| Besar | Buka cabang, rekor musim mudik, prestige | konfeti shell, spanduk cabang baru, kartu progres untuk dibagikan |

Tidak ada screen-shake untuk tycoon ini (trauma shake tidak cocok dengan
fantasi mengelola; ponytail: jangan pasang efek karena tersedia).

### 4.4 HUD, menu, pause, kartu progres

HUD event-driven (subscribe state, bukan polling; `game-ui-ux`): kas +
delta hari ini, tanggal/jam + ikon musim, okupansi armada %, reputasi ★,
tombol jeda/kecepatan, badge order menunggu. Stack layar shell: main /
pause / pengaturan (audio, reduced-motion, auto-terima) / bantuan /
konfirmasi (jual unit, prestige, hapus save) / hasil bulanan — hanya layar
teratas menerima input, fokus terperangkap di modal, fokus kembali saat
ditutup. Kartu progres PNG 1200×630 (shell fondasi §3.6): nama rental
pemain (teks bebas lokal, tidak dikirim server), jumlah armada, cabang,
reputasi, rekor pendapatan musim — dibagikan pemain sendiri.

### 4.5 Identitas visual & audio

- **Visual:** vektor DOM/SVG/CSS buatan sendiri — siluet motor/mobil generik
  digambar sebagai path SVG per kelas (6 siluet × varian warna), garasi
  berkanopi seng + papan nama, palet keluarga kategori merah bata→amber
  (fondasi §8.1) dengan aksen aspal arang dan langit berubah jam. Gradien
  per game diaudit dua arah pada sprint build. Font existing situs; angka
  tabular agar HUD tidak melompat.
- **SFX sintesis prosedural** (bus shell fondasi §3.4, nol byte aset):
  kunci kontak (klik+ dengung pendek), klakson sopan 2 nada (order premium),
  koin/kasir (pendapatan), kunci pas (servis selesai), bel order masuk,
  stinger naik reputasi, bunyi hujan lembut (event banjir, opsional).
  Variasi pitch ±6% untuk bunyi berulang (`audio-design`); mute sejati;
  tidak ada musik latar wajib — ambience garasi sangat pelan, default mati
  sampai pemain menyalakan (keputusan §8).

---

## 5. Save, sinkronisasi, anti-cheat

### 5.1 Skema save (dalam envelope fondasi §4.1, cap 64 KB/game)

Data polos saja (id, angka, flag, seed), dibangun ulang jadi state saat load
(`save-systems`). Bentuk `data` v1 (nama field pendek demi ukuran, didokumentasikan
di kode rules):

```ts
{
  v: 1, kas: number, hari: number, jam: number, reputasi: number,
  tarif: Record<KelasId, number>,            // % tarif pasar per kelas
  cabang: Array<{ id: CabangId, petak: number, staf: {...}, fasilitas: string[] }>,
  unit: Array<{ id: number, kelas: KelasId, cabang: number, kondisi: number,
                umurHari: number, odoKm: number, status: 'siap'|'keluar'|'servis',
                kembaliHari?: number, tarifSewa?: number, segmen?: SegmenId }>,
  order: Array<{ id: number, kelas: KelasId, durasi: number, tarif: number,
                 kedaluwarsaJam: number, segmen: SegmenId }>,   // maks 5/cabang
  misi: Record<string, number>, lencana: number, statistik: {...},
  rng: { seed: number, state: number }, pengaturan: {...}
}
```

- **Estimasi ukuran skala maks:** 3 cabang × 24 unit = 72 unit × ±130 byte
  JSON ≈ 9,4 KB; order ≤15 × 110 B ≈ 1,7 KB; sisanya (kas, misi, statistik
  teragregasi, riwayat bulanan maks 24 entri) ±3 KB. **Total ±15 KB JSON
  mentah, jauh di bawah cap 64 KB terkompresi** — tanpa perlu format biner
  (ponytail + `save-systems`: JSON sampai terukur perlu biner). Riwayat
  transaksi per order **tidak** disimpan; hanya agregat harian/bulanan.
- Yang disinkronkan = envelope utuh yang sama (fondasi §6.2, 1 slot/game/
  akun, konflik dipilih pemain §6.3). Pengaturan audio/reduced-motion ikut
  save agar konsisten antar perangkat.
- Versi: integer mulai 1; migrasi berantai fungsi murni disimpan selamanya;
  save versi lebih baru ditolak dengan pesan jujur; fixture save asli per
  versi di tes (fondasi §4.2).

### 5.2 Anti-cheat (jujur)

Save lokal adalah milik pemain dan bisa diedit; server hanya brankas blob
tanpa logika game (fondasi §1.2). Karena itu: **tidak ada leaderboard
global, hadiah, atau klaim rekor yang kredibel** — kartu progres adalah
artefak berbagi sukarela. Validasi load hanya menjaga dari korupsi
(range/kunci), bukan dari pemain yang mengedit kasnya sendiri. Ini
dinyatakan apa adanya, bukan ditambal obfuskasi.

### 5.3 RNG ter-seed

Satu PRNG milik sendiri (keluarga SplitMix/mulberry, aritmetika dipin di tes
sesuai `procedural-gen`) dengan **stream turunan per sistem** (permintaan,
event, kondisi unit bekas, nama penyewa) agar menambah satu roll tidak
mengacak ulang sistem lain. Seed + state disimpan di save; seed awal dari
CSPRNG perangkat. Determinisme dipakai untuk: reproduksi bug dari save
pemain, simulasi balancing ter-seed (§6.3), dan sweep distribusi event.
Outcome order **tidak** diklaim "acak adil" — ia simulasi ekonomi.

---

## 6. Teknis, budget, tes

### 6.1 Putusan teknis

DOM + vanilla TypeScript, **tanpa engine** (fondasi §7.1: tycoon UI-heavy;
DOM memberi aksesibilitas + wrap teks Indonesia gratis). Rules ekonomi =
modul polos tanpa DOM, diuji Node; render membaca state. Shell bersama
(save, HUD, audio, kartu) dari fondasi §3 — game ini tidak membangun shell
sendiri. Chunk lazy per halaman; beranda/katalog nol chunk game.

### 6.2 Budget ukuran & performa

| Budget | Nilai | Dasar |
|---|---|---|
| Chunk JS game (gzip) | ≤60 KB | fondasi §7.3, diukur saat build |
| Aset tambahan | 0 byte gambar/audio (SVG inline + SFX sintesis) | fondasi §3.4/§7.3 |
| Entitas DOM hidup | ≤72 petak unit + ≤15 kartu order; daftar di-virtualisasi sederhana bila perlu (render hanya cabang aktif) | skala maks §5.1 |
| Frame | 60 FPS, script ≤5 ms, render ≤4 ms, UI ≤2 ms; headroom mobile 20–30% | fondasi §3.2, `game-performance-optimization` |
| Tick simulasi | per jam-game, bukan per frame; HUD event-driven | §2.1 |
| Perangkat target | Android kelas bawah (RAM 2–3 GB, Chrome) tetap mulus; DPR cap 2 | fondasi §3.2 |

Animasi hanya `transform`/`opacity`; nol alokasi per-frame di steady state;
partikel konfeti memakai pool shell. Offline: sesudah kunjungan pertama
(fondasi D-7); `/api/*` dikecualikan dari service worker sebelum sync hidup
(fondasi §8.5).

### 6.3 Strategi tes

- **Simulasi balancing ter-seed (gerbang utama):** rules dijalankan headless
  Node, 200 seed × strategi pemain skrip (pasif auto-terima, aktif optimasi
  tarif, boros beli) × 3 tahun-game; assert tonggak §3.9 dalam toleransi,
  tidak ada strategi yang bangkrut >5% seed tanpa kesalahan pemain, okupansi
  per kelas dalam pita target §3.2. Angka konsep yang gagal simulasi
  **diubah di konsep**, bukan dilonggarkan diam-diam.
- **Save:** round-trip, korupsi slot A/B, migrasi per versi, tolak versi
  lebih baru, settle offline dengan jam palsu (termasuk elapsed negatif dan
  raksasa), ukuran save skala maks <64 KB terkompresi terukur.
- **RNG:** pin output pertama PRNG; sweep distribusi event/durasi sewa.
- **UI:** audit overflow mobile 390px 0 meluber; screenshot desktop + mobile
  direview (hierarki, spasi, petak garasi, kartu order) sebagai gerbang
  sebelum commit (aturan Aris); target sentuh terukur rendered ≥44/≥52px;
  fokus modal; reduced-motion + muted tetap terbaca; pencarian posisi 0
  untuk kueri representatif; nol tautan mati.

---

## 7. Konten & data yang dikurasi

| Konten | Jumlah v1 | Metode | Lisensi |
|---|---|---|---|
| Kelas kendaraan generik + siluet SVG | 6 kelas × 4 warna | Gambar vektor sendiri; nama deskriptif ("Matic 110", "MPV Keluarga 7 Kursi") | Karya sendiri; **tanpa merek/model** kendaraan |
| Segmen penyewa | 8 (wisatawan, keluarga mudik, karyawan dinas, mahasiswa, rombongan, tamu luar kota, korporat, sopir pribadi) | Kurasi manual + parameter tarif/durasi/risiko | Sendiri |
| Nama penyewa tampil di kartu order | ±120 nama depan Indonesia umum | Kurasi manual, digabung inisial; bukan data pribadi nyata | Sendiri |
| Teks event & misi | ±24 event, ±30 misi | Tulis manual Bahasa Indonesia | Sendiri |
| Nama cabang/kota | generik ("Cabang Kota Wisata") | Manual; hindari mengklaim kota nyata tertentu | Sendiri |

Tidak ada aset pihak ketiga, tidak ada aset AI berbayar (fondasi §7.3),
tidak menyalin konten/nama/aset kompetitor. Bila kelak memakai font/ikon
pihak ketiga: hanya lisensi bersih + notice tertaut pola existing.

---

## 8. Risiko, pertanyaan terbuka, estimasi sprint

### 8.1 Risiko utama

1. **Order manual terasa seperti kerja, bukan main** bila kedaluwarsa terlalu
   cepat di 4× — mitigasi: auto-terima lebih awal (admin murah di awal?),
   kedaluwarsa diskalakan kecepatan, order tidak kedaluwarsa saat modal
   terbuka. Dibuktikan playtest, bukan diasumsikan.
2. **Ekonomi meleset**: tarif nyata + harga kompresi adalah tebakan terukur;
   gerbang simulasi §6.3 sebelum UI dipoles.
3. **Garasi 72 unit** di ponsel kecil: render cabang aktif saja + ringkasan
   cabang lain; screenshot gate mobile.
4. **Intent SEO tercemar** simulator mengemudi: label jujur §1.1; pantau
   kueri masuk sesudah live, sesuaikan title bila perlu.
5. **Musim mudik tetap vs kalender Hijriah**: pemain mungkin mengharapkan
   Lebaran sungguhan; copy dalam game menyebut "Musim Mudik" tanpa tanggal
   Masehi/Hijriah spesifik agar tidak salah klaim.

### 8.2 Pertanyaan untuk Aris (dengan rekomendasi)

1. **Cap offline dalam waktu-game (60 hari @50%)** menyimpang dari titik
   awal fondasi 8 jam nyata karena kompresi waktu (§3.8). Setuju, atau
   ingin lebih royal (90 hari) / lebih pelit (30 hari)? Rekomendasi: 60.
2. **Prestige reset** di gelombang-1, atau cukup ekspansi cabang dan
   prestige menyusul? Rekomendasi: cabang dulu; prestige dirancang di sini
   tetapi dibangun bila kurva akhir terbukti butuh.
3. **Nama rental pemain** teks bebas lokal untuk kartu progres — setuju
   (tidak pernah dikirim server), atau nama bawaan saja?
4. **Musik/ambience**: default mati (§4.5) atau ambience garasi pelan
   default menyala sesudah tombol Main? Rekomendasi: mati, SFX menyala.
5. **Segmen "dengan sopir"** masuk v1 (§3.6) atau tunda? Rekomendasi: masuk,
   karena ia pembeda mobil vs motor yang paling Indonesia.

### 8.3 Estimasi sprint build (relatif terhadap sprint tool existing)

Asumsi shell + save fondasi sudah ada (fondasi §9 fase 1–2). Juragan Rental
adalah tycoon terberat gelombang pertama bersama Juragan Kos: rules ekonomi
+ simulasi balancing ≈ 1 sprint tool besar (setara kategori kecil 8–10 tool
sederhana), UI garasi/order ≈ 1 sprint, integrasi registry/SEO/tes/screenshot
≈ ½ sprint. **Total ±2,5 sprint tool** sesudah fondasi; urutan usulan
fondasi §9.4 menaruh Warung Tycoon lebih dulu sebagai pembukti ekonomi —
bila Rental dibangun sesudahnya, pola offline-settle & kartu bulanan dipakai
ulang dan estimasi turun ke ±2 sprint. Estimasi ini **UNVERIFIED** sampai
sprint fondasi memberi laju nyata.

### Register UNVERIFIED dokumen ini

Volume keyword (§1.1); distribusi durasi sewa & peluang event (§3.3/§3.7);
okupansi target per kelas (§3.2); tonggak waktu §3.9 sebelum simulasi;
estimasi sprint §8.3; harga/tarif jangkar §3.1 adalah halaman publik yang
bergerak, bukan data resmi dan bukan dataset situs.
