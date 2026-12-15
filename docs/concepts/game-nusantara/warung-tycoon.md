# Warung Tycoon — Konsep Deep (Game Nusantara #1)

Tanggal konsep: 15 Desember 2026. Status: **konsep saja** — tidak ada kode,
tidak ada perubahan situs, tidak ada commit dari dokumen ini (koordinator
meng-commit sesudah review Aris). Mengikat: `fondasi.md` (disetujui Aris
15 Des 2026) — local-first IndexedDB, login kode sinkronisasi opsional,
cap save 64 KB/game, shell bersama, gelombang-1 **tanpa engine**
(DOM + vanilla TS untuk tycoon), kategori 19 "Game Nusantara", game di
`/tools/warung-tycoon/`, aritmetika gelombang-1 275 entri / 19 kategori /
sitemap 295 / build 296.

Skill yang dirutekan: `game-docs`, `game-feel`, `game-ui-ux`,
`save-systems`, `procedural-gen`, `audio-design`,
`game-performance-optimization`, `impeccable` (konsep UX), `ponytail`.
Flag `SOURCE.md` skill gamedev dihormati: contoh CDN dilarang (self-host
saja, CSP situs menang), aturan Aris menang atas default skill.

Verifikasi slug (15 Des 2026): `grep -rn 'warung-tycoon|toko-kelontong'`
atas `src/`, `public/`, `tests/` → **nol hasil**; kedua slug hanya muncul
di `docs/concepts/game-nusantara/README.md` sebagai usulan gelombang-1.
Tidak ada tabrakan registry/konten.

> **Kata kerja inti game ini: MELAYANI.** Pemain berdiri di balik etalase
> kaca, menunjuk lauk, menyendok nasi, mengejar antrean jam makan siang.
> Yang dikelola adalah *waktu dan kesegaran*: masakan hari ini basi
> malam ini. Ini bukan game stok rak (itu Toko Kelontong) dan bukan game
> klik angka abstrak — tekanannya datang dari pelanggan yang menunggu.

---

## 1. Identitas & SEO

| Field | Nilai |
|---|---|
| Slug | `warung-tycoon` → `/tools/warung-tycoon/` |
| Nama tampil | Warung Tycoon |
| Genre registry | `simulasi` (objek `game` fondasi §8.2) |
| Label jujur | **Simulator manajemen warung makan / tycoon** — bukan simulator mengemudi, bukan aplikasi kasir sungguhan |
| Pemain | 1 |
| Sesi | 5 menit (1 hari game) sampai 15–20 menit (3–4 hari + upgrade); bisa berhenti kapan saja, autosave |
| Audiens | Pemain kasual Indonesia 15–45 th yang kenal warteg/warung nasi; penggemar tycoon/idle ringan; UMKM penasaran. Tanpa kekerasan, tanpa judi, semua umur |
| Simpan | `cloud-opsional` (local-first; login hanya sinkronisasi) |
| Offline | Ya, sesudah kunjungan pertama (fondasi D-7) |
| Kontrol | sentuh, mouse, keyboard |

Nama aman merek dagang: "warung" + "tycoon" generik; tidak memakai nama
waralaba warteg mana pun, tidak meniru aset/tata letak game restoran
bermerek. Semua nama menu generik kuliner Indonesia.

### 1.1 Draf SEO (final di sprint build, pola existing)

- **seoTitle**: `Warung Tycoon — Game Simulator Manajemen Warung Makan Online Gratis`
- **H1**: `Warung Tycoon: Kelola Warung Makanmu Sendiri`
- **Meta description** (±155 karakter): `Game tycoon warung makan gratis di browser: masak lauk, layani antrean jam makan, atur harga, rekrut karyawan, dan buka cabang. Tanpa unduh, progres tersimpan di perangkat.`
- **keywords = tags (daftar identik persis, aturan existing)**:
  `["game warung tycoon", "simulator warung makan", "game tycoon indonesia", "game masak warteg", "simulasi bisnis kuliner", "game manajemen restoran", "warung makan online", "idle tycoon gratis"]`
- Volume pencarian semua keyword di atas: **UNVERIFIED** (tidak diukur;
  tidak ada angka volume yang dikarang di konsep ini).
- Deskripsi singkat di atas workspace (panggung game), detail penuh +
  FAQ di bawahnya (aturan layout Aris). Pencarian posisi-0 kedua jalur
  untuk kueri representatif "warung tycoon" wajib di tes sprint.

### 1.2 FAQ (5, tampil = schema = registry)

1. **Apakah Warung Tycoon gratis dan perlu unduh?** Gratis, dimainkan
   langsung di browser tanpa unduh dan tanpa akun. Progres tersimpan di
   perangkatmu; login kode sinkronisasi hanya opsional untuk pindah
   perangkat.
2. **Bagaimana cara bermainnya?** Setiap hari game: pilih menu pagi,
   masak lauk dalam batch, lalu layani pelanggan yang antre terutama di
   jam makan. Atur harga, jaga stok tidak keburu basi, dan pakai laba
   untuk upgrade dapur serta rekrut karyawan.
3. **Apakah ini simulator bisnis sungguhan?** Ini game simulator
   manajemen/tycoon untuk hiburan. Harga menu terinspirasi kisaran
   warung makan nyata, tetapi semua angka adalah angka balancing game,
   bukan data usaha atau nasihat bisnis.
4. **Apakah progres hilang kalau browser ditutup?** Tidak. Save lokal di
   IndexedDB, dan warung tetap menghasilkan pendapatan offline terbatas
   (maksimal 8 jam pada efisiensi 50%) yang dilaporkan saat kamu kembali.
5. **Bisakah dimainkan offline dan di HP?** Bisa offline sesudah
   kunjungan pertama, dan antarmuka dirancang untuk sentuh satu tangan
   di HP maupun mouse/keyboard di desktop.

### 1.3 Internal linking (dua arah, nol tautan mati)

- Ke kategori: hub `/kategori/game-nusantara/`; game saudara gelombang-1
  (terutama `toko-kelontong` — "suka dagang? coba kelola rak & buku
  utang", dan `juragan-kos`/`juragan-rental` bila sudah live).
- Ke tool ekonomi existing (terverifikasi ada di `src/content/tools/`):
  `/tools/harga-jual-umkm/` (harga jual sungguhan),
  `/tools/margin-markup-calculator/` (margin vs markup),
  `/tools/pajak-umkm/`, `/tools/gaji-bersih/` (konteks gaji karyawan),
  `/tools/kwitansi-umkm/`. Copy penghubung jujur: "di game begini, di
  dunia nyata hitung di sini".
- Dari tool-tool itu kembali ke game hanya bila sprint build menyentuh
  `CROSS_LINKS`-nya; minimal dari halaman kategori + katalog.

---

## 2. Core loop

### 2.1 Satuan waktu

**1 hari game = 240 detik nyata** (06.00–21.00), dapat dipercepat ×2
sesudah hari ke-3 dan dijeda kapan saja. Jam game terlihat selalu di HUD
(matahari bergerak di latar). Tiga gelombang pelanggan: sarapan
(06.00–09.00, sepi-sedang), **makan siang (11.00–13.30, puncak)**,
makan malam (17.30–20.30, sedang). Di luar gelombang, pemain bernapas:
masak batch berikutnya, atur harga, baca laporan.

### 2.2 Enam puluh detik pertama (tanpa tutorial modal)

1. Detik 0–5: panggung langsung hidup — etalase kaca berisi 3 lauk awal
   (telur balado, orek tempe, sayur lodeh), nasi mengepul, spanduk
   "WARUNG BARU BUKA". Satu tombol besar berdenyut: **"Buka Warung"**
   (gesture ini juga membuka AudioContext, fondasi §3.4).
2. Detik 5–20: pelanggan pertama datang, balon pikirannya menampilkan
   pesanan bergambar (nasi + telur + es teh). Pemain mengetuk lauk di
   etalase → lauk melompat ke piring; ketuk gelas es teh → terisi;
   ketuk pelanggan / tombol **"Sajikan"** (≥52px, jempol) → bunyi
   *ka-ching* sintesis, koin terbang ke HUD kas, pelanggan tersenyum.
   Tidak ada teks tutorial; urutan diajarkan oleh sorotan berdenyut pada
   target berikutnya.
3. Detik 20–45: dua pelanggan lagi, satu minta bungkus (bungkus kertas
   cokelat, animasi lipat). Antrean mulai terasa.
4. Detik 45–60: pelanggan keempat memesan lauk yang stoknya habis →
   etalase menunjukkan "HABIS" dan tombol **"Masak Lagi"** menyala di
   panel dapur. Pemain belajar loop masak-batch dari kebutuhan nyata,
   bukan dari paragraf.

Target terukur: pelanggan pertama tersaji ≤20 detik dari ketukan
"Buka Warung" untuk pemain baru (diuji di playtest sprint, §6.4).

### 2.3 Loop sesi (menit demi menit)

```
PAGI (06.00, ±20 dtk keputusan)
  Pilih 3–8 menu hari ini dari buku resep terbuka
  → sistem mengusulkan jumlah batch dari riwayat kemarin (bisa diubah)
  → biaya bahan terpotong, kompor menyala, timer masak berjalan
SIANG (gelombang puncak, ±90 dtk tekanan)
  Layani antrean: ketuk lauk sesuai pesanan / Sajikan / Bungkus
  Kesabaran pelanggan menyusut (cincin di atas kepala)
  Lauk habis di tengah puncak = pelanggan pergi + reputasi turun
SORE–MALAM (±60 dtk)
  Gelombang kedua lebih santai; sisa lauk ditandai "obral malam"
  (harga −30% otomatis bila pemain mengaktifkan) agar tidak terbuang
TUTUP (21.00, kartu laporan hari)
  Omzet, biaya bahan, gaji, sewa harian, laba, pelanggan terlayani/
  pergi, lauk terbuang, bintang reputasi hari ini
  → tombol: Upgrade / Rekrut / Harga / Hari Berikutnya
```

Keputusan yang membuat loop tidak jadi klik membabi buta:

- **Berapa batch dimasak** — terlalu sedikit = kehabisan di puncak;
  terlalu banyak = terbuang malam ini (bahan sudah terbayar). Ini
  ketegangan utama, dan ia *harian*, bukan permanen.
- **Harga per lauk** — naikkan harga ayam, margin naik tetapi pelanggan
  sensitif-harga beralih ke telur atau pergi. Elastisitas sederhana,
  terlihat di pratinjau "perkiraan permintaan".
- **Komposisi menu** — menu mahal menarik segmen kantoran; menu murah
  menjaga volume anak kos. Etalase terbatas (slot), jadi memilih menu
  berarti mengorbankan menu lain.
- **Kapan masak ulang** — kompor terbatas; masak di tengah puncak
  berarti satu tangan sibuk, antrean menunggu.

### 2.4 Progresi jangka panjang

Tangga lokasi (masing-masing mengubah segmen pelanggan + sewa):

| Tahap | Lokasi | Syarat buka (angka game) | Karakter |
|---|---|---|---|
| 1 | Gerobak pinggir gang | awal | Anak kos, volume kecil, sewa murah |
| 2 | Warung tenda dekat kampus | kas Rp2,5 jt + reputasi ≥3,0 | Puncak siang tajam, sensitif harga |
| 3 | Ruko dekat perkantoran | kas Rp15 jt + reputasi ≥3,8 | Basket besar, minta cepat, harga toleran |
| 4 | Warung modern 2 lantai | kas Rp75 jt + reputasi ≥4,3 | Semua segmen, antrean panjang |
| 5 | Cabang ke-2 & seterusnya | kas Rp200 jt per cabang | Cabang berjalan semi-otomatis (manajer), pemain fokus warung utama |

**Cabang adalah ekspansi, bukan reset**: cabang menyumbang laba harian
pasif (dihitung di laporan, bukan dimainkan mikro) dan membuka menu
daerah. **Prestige opsional "Naik Kelas"**: sesudah tahap 4, pemain boleh
menjual warung (reset kas, upgrade, lokasi ke tahap 1) untuk **Bintang
Resep** permanen: tiap bintang +8% harga yang ditoleransi pelanggan dan
+5% kecepatan masak, menumpuk. Prestige tidak pernah dipaksakan dan
tidak mengunci konten; pemain yang tidak pernah prestige tetap bisa
membuka semua menu/cabang. Rumus bintang: `floor(sqrt(totalOmzetSeumur / 500 jt))`
— dikalibrasi agar prestige pertama masuk akal di ±6–10 jam main
kumulatif (target balancing, diverifikasi simulasi §6.4, bukan janji).

Tujuan berjenjang yang selalu terlihat (papan "Target Berikutnya"):
layani 50 pelanggan → reputasi 3,5 → buka menu rendang → rekrut juru
masak → pindah lokasi. Selalu ada satu target ≤15 menit dan satu target
jangka panjang.

### 2.5 Kurva kesulitan

Kesulitan naik lewat **tekanan antrean dan variasi pesanan**, bukan
lewat hukuman angka: laju kedatangan puncak naik per tahap lokasi,
pesanan makin beragam (2 lauk + minuman + kerupuk), kesabaran segmen
kantoran lebih pendek. Karyawan dan upgrade dapur adalah pelepas
tekanan yang dibeli pemain — kesulitan selalu bisa dijawab dengan
progresi, tidak pernah dengan ketangkasan refleks semata. Mode santai
(toggle "Antrean Sabar": kesabaran ×1,5, laba −10%) tersedia sejak awal
untuk aksesibilitas.

---

## 3. Model ekonomi (dalam)

> **Label kejujuran angka.** Semua angka di §3 adalah **angka balancing
> game**, dipilih agar terasa Indonesia dan masuk akal, bukan data
> resmi dan bukan nasihat usaha. Jangkar dunia nyata yang dipakai hanya
> kisaran harga porsi: nasi telur ±Rp10–13 rb dan nasi ayam ±Rp15–17 rb
> pada contoh warteg terdokumentasi media/daftar menu 2026 (Jatinegara
> Jakarta Timur & Yogyakarta; sumber di §7.3). Di luar jangkar itu,
> biaya bahan/gaji/sewa adalah karangan balancing yang diskalakan
> terhadap harga porsi tersebut.

### 3.1 Modal awal & posisi mulai

| Item | Nilai game |
|---|---|
| Kas awal | Rp750.000 |
| Stok bahan awal | cukup ±40 porsi campuran (sudah terbayar, tidak memotong kas) |
| Menu terbuka | Nasi Putih, Telur Balado, Orek Tempe, Sayur Lodeh, Es Teh Manis, Kerupuk |
| Slot etalase | 4 lauk + nasi + minuman |
| Kompor | 1 tungku (1 batch berjalan) |
| Karyawan | 0 (pemain sendiri: masak + layani) |
| Sewa tahap 1 | Rp40.000/hari game (dibayar saat tutup) |
| Reputasi awal | 3,0 / 5,0 |

### 3.2 Menu, harga, COGS, margin

Harga = harga jual per porsi/lauk di etalase; COGS = biaya bahan per
porsi (gas/minyak/bumbu teralokasi). Margin kotor warung makan memang
jauh lebih tebal daripada kelontong — itulah pembeda ekonominya — tetapi
dibayar dengan risiko basi harian.

| Menu | Harga jual | COGS | Margin kotor | Batch (porsi) | Waktu masak |
|---|---:|---:|---:|---:|---:|
| Nasi Putih | Rp5.000 | Rp2.200 | 56% | 30 | 20 dtk |
| Telur Balado | Rp6.000 | Rp3.000 | 50% | 12 | 25 dtk |
| Orek Tempe | Rp4.000 | Rp1.600 | 60% | 15 | 20 dtk |
| Sayur Lodeh | Rp4.500 | Rp1.800 | 60% | 15 | 25 dtk |
| Ayam Goreng | Rp11.000 | Rp6.500 | 41% | 10 | 40 dtk |
| Ikan Kembung Goreng | Rp9.000 | Rp5.000 | 44% | 10 | 35 dtk |
| Rendang Sapi | Rp16.000 | Rp10.000 | 38% | 8 | 60 dtk |
| Sambal + Lalapan | Rp2.000 | Rp600 | 70% | 20 | 10 dtk |
| Es Teh Manis | Rp3.000 | Rp800 | 73% | 20 | 10 dtk |
| Kopi Tubruk | Rp5.000 | Rp1.500 | 70% | 15 | 10 dtk |
| Kerupuk | Rp1.500 | Rp600 | 60% | 30 | — (stok kering) |
| Pisang Goreng | Rp3.500 | Rp1.400 | 60% | 15 | 20 dtk |

Buku resep penuh v1: **24 menu** (6 awal + 18 terbuka bertahap:
lele, pindang, perkedel, tahu isi, mi goreng, bihun, capcay, terong
balado, jengkol balado, kikil, usus, ayam bakar, soto ayam, rawon,
nasi kuning, es jeruk, jus alpukat, gorengan campur). Harga/COGS
18 menu susulan mengikuti pola tabel di atas (lauk protein 38–50%,
sayur/tempe 55–65%, minuman 65–75%) dan dikunci di tabel data saat
build, bukan di konsep ini satu per satu.

Basket rata-rata awal: nasi + 1 lauk + es teh ≈ **Rp14.000**, COGS
≈ Rp6.000, laba kotor ≈ Rp8.000/pelanggan sebelum biaya tetap.

Harga bisa diubah pemain per menu dalam rentang 0,6×–1,8× harga acuan,
langkah Rp500. Di atas 1,3× acuan, permintaan menu itu turun curam
(elastisitas −1,8); di bawah 0,85×, permintaan naik tetapi dibatasi
kapasitas etalase/antrean — diskon tidak bisa membeli volume tak
terbatas.

### 3.3 Model arus pelanggan

Kedatangan Poisson per gelombang dengan laju λ (pelanggan/menit nyata)
yang diskalakan tahap lokasi × reputasi × faktor harga rata-rata ×
faktor event (§3.6):

| Tahap | Sarapan λ | Siang λ (puncak) | Malam λ | Pelanggan/hari (perkiraan) |
|---|---:|---:|---:|---:|
| 1 Gerobak gang | 1,2 | 2,6 | 1,6 | ±38 |
| 2 Tenda kampus | 1,8 | 4,2 | 2,4 | ±62 |
| 3 Ruko kantoran | 2,2 | 5,5 | 2,6 | ±80 |
| 4 Warung modern | 3,0 | 7,5 | 4,0 | ±112 |

- **Kesabaran**: 45–75 detik nyata tergantung segmen (kantoran 40–55,
  anak kos 60–90, ibu-ibu bungkus 50–70); cincin menyusut + warna
  bergeser hijau→kuning→merah, tetapi warna bukan satu-satunya sinyal
  (ikon wajah + angka detik kecil). Habis = pergi, reputasi −0,02,
  tanpa penalti kas.
- **Basket**: 1 nasi (92%) + 1 lauk (100%) + lauk kedua (28%, naik ke
  45% di tahap 3+) + minuman (55%) + kerupuk (35%). Pesanan bungkus 30%.
- **Pilihan lauk**: bobot preferensi segmen × ketersediaan × faktor
  harga; lauk habis → 60% beralih lauk lain, 40% pergi (bila itu lauk
  favorit segmennya).
- **Reputasi** 1,0–5,0: naik dari pelanggan terlayani cepat + menu
  beragam, turun dari antrean bubar + kehabisan lauk favorit. Reputasi
  menggerakkan λ (±25% di rentang penuh) dan syarat pindah lokasi.
  Reputasi bergerak lambat (maks ±0,15/hari) agar satu hari buruk tidak
  menghancurkan progres.

Perkiraan hari pertama yang dimainkan wajar: 35 pelanggan × Rp14 rb =
omzet ±Rp490 rb; COGS terpakai ±Rp210 rb (+ terbuang ±Rp30 rb); sewa
Rp40 rb; gas/listrik/air Rp15 rb → **laba bersih ±Rp195 rb/hari**.
Rentang jujur: pemain ceroboh (banyak terbuang, antrean bubar) bisa
±Rp60 rb; pemain rapi ±Rp240 rb. Angka ini target simulasi §6.4.

### 3.4 Biaya tetap & karyawan

| Biaya | Tahap 1 | Tahap 2 | Tahap 3 | Tahap 4 |
|---|---:|---:|---:|---:|
| Sewa/hari | Rp40 rb | Rp90 rb | Rp220 rb | Rp500 rb |
| Gas+listrik+air/hari | Rp15 rb | Rp25 rb | Rp45 rb | Rp80 rb |

| Peran karyawan | Gaji/hari | Efek | Syarat |
|---|---:|---|---|
| Pembantu dapur | Rp60 rb | Masak batch otomatis sesuai antrean resep; +1 tungku efektif | Tahap 1, maks 2 |
| Pelayan | Rp70 rb | Melayani 1 pelanggan/6 dtk otomatis (pesanan sederhana dulu) | Tahap 2, maks 3 |
| Juru masak | Rp150 rb | Waktu masak −35%, menu premium terbuka, terbuang −20% | Tahap 3, maks 1 |
| Kasir | Rp80 rb | Pembayaran instan; antrean kasir hilang; +5% basket (tawaran kerupuk) | Tahap 3, maks 1 |
| Manajer cabang | Rp300 rb/cabang | Cabang berjalan pasif penuh | Tahap 5 |

Gaji dibayar saat tutup hari; kas tidak cukup → karyawan tidak masuk
besok (bukan utang berbunga, bukan game over). Pemain selalu bisa
bermain sendiri tanpa karyawan — karyawan membeli *ketenangan*, bukan
izin bermain.

### 3.5 Pohon upgrade (biaya satu kali, efek permanen per lokasi)

Biaya tumbuh ±2,2× per tingkat dalam satu jalur — disengaja lebih curam
daripada kurva idle murni 1,15× per unit (referensi §7.3) karena
upgrade di sini sedikit dan bermakna, bukan generator yang dibeli
ratusan kali. Yang dibeli berulang hanyalah batch bahan (biaya variabel).

| Jalur | Tingkat | Biaya | Efek |
|---|---|---:|---|
| Dapur | Kompor 2 tungku | Rp350 rb | 2 batch paralel |
| | Kompor 3 tungku + wajan besar | Rp1,2 jt | 3 batch; batch +50% porsi |
| | Dapur profesional | Rp6 jt | 4 batch; waktu masak −25% |
| Etalase | Etalase kaca 6 slot | Rp250 rb | +2 slot lauk |
| | Etalase 8 slot + pemanas | Rp900 rb | +2 slot; lauk hangat = reputasi + |
| | Etalase 10 slot | Rp3,5 jt | +2 slot |
| Tempat duduk | 4 kursi plastik | Rp150 rb | Pelanggan makan di tempat tidak mengantre kasir |
| | 12 kursi + kipas | Rp700 rb | Kesabaran +20% |
| | AC + Wi-Fi | Rp4 jt | Segmen kantoran basket +15% |
| Promosi | Spanduk baru | Rp200 rb | λ +10% |
| | Brosur kampus/kantor | Rp800 rb | λ +15% (bertumpuk multiplikatif teredam) |
| | Akun media sosial warung | Rp2,5 jt | λ +20%; event viral mungkin |
| Logistik | Kulkas bahan | Rp1 jt | Bahan mentah tidak terbuang antarhari; COGS −5% |
| | Langganan pasar pagi | Rp3 jt | COGS −8% lagi; harga bahan stabil saat event |

**Upgrade pertama** (kursi plastik Rp150 rb atau etalase Rp250 rb)
terjangkau sesudah **hari pertama** — target time-to-first-upgrade
≤6 menit main. Pindah tahap 2 (Rp2,5 jt) target hari ke-10–14 main
santai (±1 jam kumulatif), bukan hari pertama: lokasi adalah hadiah
jangka menengah.

### 3.6 Event prosedural (seeded, §5.3)

Satu event harian maksimum, diumumkan di kartu pagi ("Kabar Pasar"),
dipilih RNG seeded dari tanggal game + seed save agar deterministik dan
bisa diuji. Event mengubah parameter, tidak pernah mengambil kas
langsung tanpa pilihan pemain.

| Event | Efek | Durasi |
|---|---|---|
| Harga cabai naik | COGS menu bersambal +25%; atau kurangi sambal (reputasi −) — pilihan pemain | 2 hari |
| Hujan deras sore | λ malam −40%, pesanan bungkus +30%, es teh turun, kopi naik | 1 hari |
| Rombongan kantor/kampus | Gelombang ekstra 12–20 pelanggan satu menu sama | 1 gelombang |
| Kompetitor buka di seberang | λ −20% sampai pemain promosi / turunkan 1 harga / 3 hari lewat | 3 hari |
| Bulan Ramadan | Siang sepi (−60%), buka puasa meledak (λ ×2,2 pukul 17.30–19.30), menu takjil laris | 7 hari game |
| Lebaran | Tutup 2 hari (tanpa sewa) atau buka dengan λ ×1,8 + harga toleran +20% — pilihan | 2 hari |
| Bahan langka di pasar | 1 menu tidak bisa dimasak hari ini; menu pengganti disarankan | 1 hari |
| Viral di media sosial | λ +60% hari ini, kesabaran −20% (semua penasaran) | 1 hari |
| Listrik padam 1 jam | Kompor gas tetap jalan; etalase pemanas mati; es mencair (minuman dingin habis) | 1 jam game |
| Pelanggan setia ulang tahun | Pesanan besar bungkus 20 porsi bila stok cukup = bonus reputasi | 1 pesanan |

Ramadan/Lebaran mengikuti kalender game sendiri (siklus 30 hari game =
±1 musim event), **bukan** kalender Hijriah nyata — dinyatakan di
bantuan agar tidak dikira penanggalan sungguhan. (Tool Islami existing
tetap otoritas kalender nyata; game tidak menyainginya.)

### 3.7 Pendapatan offline (fondasi §4.4)

- Rate offline = laba bersih per detik rata-rata 3 hari game terakhir
  yang dimainkan (bukan omzet), × efisiensi **50%**, cap **8 jam**.
- Selama offline warung dianggap dijaga karyawan/pemain bayangan:
  tidak ada lauk terbuang, tidak ada reputasi berubah, event tidak
  berjalan. Sewa/gaji selama offline **tidak** ditagih terpisah —
  sudah terpotong di dalam rate laba bersih. Ini dinyatakan terbuka di
  modal "Selamat datang kembali: warung tetap buka, laba ±RpX".
- Contoh: laba bersih Rp195 rb/hari game (240 dtk) → rate ±Rp812/dtk
  nyata; offline 8 jam penuh = 28.800 dtk × 812 × 50% ≈ **Rp11,7 jt**.
  Itu terlalu besar terhadap ekonomi tahap 1 (melompati tahap 2 dalam
  semalam) — maka rate offline dihitung per **jam nyata yang setara
  hari game yang wajar**: cap tambahan, pendapatan offline satu sesi
  tidak boleh melebihi **3× laba bersih harian rata-rata** (±Rp585 rb
  di tahap 1). Cap ganda ini (8 jam @50% *dan* ≤3 hari laba) adalah
  keputusan balancing game ini di dalam pagar fondasi; angka final
  dikunci simulasi §6.4 dan dinyatakan di modal sambutan.
- Manipulasi jam: elapsed negatif → 0, elapsed raksasa terpotong cap,
  tanpa hukuman (fondasi §4.4).

### 3.8 Target balancing & anti-grind

| Metrik | Target |
|---|---|
| Pelanggan pertama tersaji | ≤20 dtk |
| Upgrade pertama terjangkau | ≤6 menit (hari 1) |
| Sesi 15 menit hari-hari awal | laba kumulatif ±Rp600 rb–1 jt; 2–3 keputusan upgrade |
| Pindah tahap 2 | ±1 jam kumulatif santai |
| Tahap 3 | ±3–4 jam kumulatif |
| Tahap 4 | ±8–12 jam kumulatif |
| Prestige pertama masuk akal | 6–10 jam kumulatif |
| Menunggu tanpa keputusan | tidak pernah >60 dtk di jam buka; pagi selalu ada keputusan |
| Klik berulang tanpa makna | tidak ada: setiap ketukan adalah pesanan/batch/harga nyata |

Anti-grind: tidak ada mata uang premium, tidak ada iklan, tidak ada
timer tunggu berbayar. Kecepatan ×2/×3 dibuka oleh progresi (karyawan/
tahap), bukan pembelian. Angka diformat Indonesia: `Rp14 rb`, `Rp1,25 jt`,
`Rp3,4 M` (ribu=juta=Miliar; di atas Miliar tetap M dengan desimal —
ekonomi game ini tidak dirancang melewati ±Rp50 M agar angka tetap
terbaca manusia). Pemisah ribuan titik, desimal koma, di semua HUD.

### 3.9 Keadaan gagal: sepi, bukan bangkrut permanen

Tidak ada game over. Jalur turunnya bertahap dan selalu bisa pulih:

1. Kas menipis → peringatan kartu pagi ("kas cukup untuk ±2 hari").
2. Kas < biaya bahan minimum → mode **"Masak Seadanya"**: hanya menu
   termurah, batch kecil, sewa ditunda (tunggakan maks 3 hari, tanpa
   bunga/denda).
3. Tunggakan 3 hari → pindah turun satu tahap lokasi (atau tetap di
   tahap 1) dengan reputasi −0,3; upgrade dapur/etalase **tetap**
   (itu milik pemain), karyawan berhenti sampai direkrut ulang.
4. Pemulihan dijamin: pelanggan dasar tidak pernah nol (λ minimum
   tahap 1), menu termurah selalu margin positif, dan "pinjaman
   keluarga" satu kali per penurunan tahap (Rp300 rb, tanpa bunga,
   dibayar otomatis 10% laba harian) tersedia sebagai pilihan — bukan
   jebakan utang. Tidak ada reset paksa, tidak ada save terhapus.

---

## 4. Konsep UX

### 4.1 Panggung utama (satu layar, bukan menu bertumpuk)

Warung digambar vektor DOM/CSS/SVG buatan sendiri: etalase kaca di
tengah (lauk berwarna di nampan, uap tipis animasi CSS), kompor di
kiri/bawah, antrean pelanggan di kanan/depan, spanduk nama warung yang
bisa diganti pemain (teks lokal saja, tidak dikirim ke server).

- **Desktop (≥1024px)**: tiga kolom — kiri panel dapur (kompor, batch
  berjalan, tombol Masak), tengah etalase + piring yang sedang dirakit,
  kanan antrean pelanggan (kartu per pelanggan: wajah vektor sederhana,
  balon pesanan bergambar, cincin kesabaran). HUD atas: kas, jam game +
  matahari, reputasi bintang, hari ke-N, tombol jeda/pengaturan.
  Bawah: bilah aksi (Sajikan, Bungkus, Harga, Upgrade, Laporan).
- **Mobile (≤640px, portrait)**: etalase menguasai layar tengah;
  antrean menjadi strip horizontal di atas etalase (geser untuk lihat
  semua, tetapi 3 pelanggan terdepan selalu terlihat tanpa geser);
  panel dapur runtuh menjadi strip kompor di bawah etalase; bilah aksi
  menempel di zona jempol bawah. **Sajikan** adalah tombol terbesar
  (≥56px tinggi, lebar ≥40% layar). Semua target ≥44px, aksi utama
  ≥52px (fondasi §3.1). Tidak ada hover-dependence; tidak ada drag
  wajib — ketuk lauk = masuk piring, ketuk lagi = batalkan. Drag
  opsional boleh ada sebagai jalan pintas, tidak pernah satu-satunya.
- **Landscape HP / tablet**: tata letak desktop menyusut (dua kolom).

### 4.2 Yang hidup & juice (game-feel)

- Uap nasi/lauk panas (partikel CSS ringan, mati di reduced-motion),
  gelembung wajan saat batch masak, sendok nasi bergerak saat menyendok.
- Lauk terpilih melompat parabolik ke piring (WAAPI, 250 ms, squash
  ringan); piring penuh bergetar halus; Sajikan → piring meluncur ke
  pelanggan, koin + label `+Rp14 rb` terbang ke HUD kas, kas berdenyut.
- Pelanggan: masuk berjalan kecil (translate + bob), wajah berubah
  sabar→gelisah→pergi; pelanggan puas memberi bintang kecil melayang.
- Gelombang puncak: bel pintu lebih sering, latar jalanan lebih ramai,
  musik latar (bila ada, §4.5) naik tempo — tekanan terasa tanpa teks.
- Kartu laporan tutup hari: angka menghitung naik (count-up), bintang
  reputasi terisi satu-satu, stempel "Laba!" / "Sepi" miring khas nota.
- Tier cue fondasi §3.5: kecil (ketuk lauk), sedang (sajikan, batch
  matang), besar (pindah lokasi, cabang pertama, prestige) dengan
  konfeti existing (`acak-pipeline/konfeti.ts`) hanya untuk yang besar.
- Semua animasi kembali persis ke rest, tidak memblokir input, dan
  outcome terbaca penuh dalam mode muted + reduced-motion.

### 4.3 Layar & menu (shell bersama fondasi §3)

Stack layar: Panggung (main) / Jeda / Pengaturan (suara, gerak,
Antrean Sabar, kecepatan) / Bantuan (cara main bergambar 4 langkah) /
Harga (daftar menu + slider harga + pratinjau permintaan) / Upgrade &
Rekrut (kartu jalur §3.5) / Laporan hari / Sambutan offline / Konfirmasi
(prestige, pindah lokasi, reset save). Fokus terperangkap di modal,
kembali saat ditutup; Esc = jeda/tutup; keyboard: 1–8 pilih lauk,
Enter sajikan, B bungkus, Spasi jeda — ditampilkan di bantuan, prompt
mengikuti perangkat input terakhir.

Kartu progres: HUD kas + reputasi + "Target Berikutnya" satu baris;
kartu skor PNG 1200×630 shell (§3.6 fondasi) berisi nama warung, tahap
lokasi, hari ke-N, total pelanggan, reputasi — untuk dibagikan pemain
sendiri, bukan leaderboard.

### 4.4 Identitas visual

Palet keluarga kategori (merah bata `#991b1b` → cokelat-emas `#b45309`)
diperluas rasa warung: krem kertas bungkus, hijau daun pisang, kuning
kunyit, cokelat kayu. Tipografi: font display existing situs untuk
spanduk/angka besar, sans existing untuk UI; angka tabular agar HUD
tidak melompat. Ilustrasi vektor datar buatan sendiri (SVG inline per
lauk/pelanggan generik — wajah sederhana beragam tanpa stereotip
merendahkan; pelanggan adalah arketipe segmen: anak kos, kantoran,
ibu bungkus, sopir, mahasiswa). Kontras teks ≥4,5:1; kesabaran tidak
hanya warna (cincin + wajah + detik).

### 4.5 Suara (sintesis, nol berkas audio)

WebAudio prosedural lewat bus shell (fondasi §3.4), variasi pitch kecil
per pengulangan, mute sejati, slider persisten:

| SFX | Sintesis |
|---|---|
| Bel pintu pelanggan masuk | dua nada sine pendek (E6→C6) |
| Sendok nasi | noise burst terfilter rendah + thump |
| Lauk masuk piring | plop sine turun pitch |
| Wajan mendesis (batch masak) | noise putih bandpass, loop gain rendah |
| Batch matang | ding segitiga + desis berhenti |
| Ka-ching sajikan | dua nada persegi pendek + koin noise tinggi |
| Pelanggan pergi kesal | nada turun sawtooth lembut |
| Kartu laporan / stempel | thump + kertas noise |
| Upgrade dibeli | arpeggio naik 3 nada |
| Pindah lokasi / prestige | stinger besar + ducking |
| Klik UI / error lembut | klik sine / buzz rendah singkat |

Musik latar opsional v1: loop gamelan-pop sangat sederhana dari
oscillator (pentatonik, gain rendah) — **keputusan terbuka §8**; game
harus tetap enak dalam keadaan senyap total (default SFX hidup sesudah
gesture pertama, musik mati sampai pemain menyalakan).

### 4.6 Aksesibilitas gerak & input

`prefers-reduced-motion` + setting reduce-shake/flash: uap, lompatan
lauk, dan konfeti dimatikan/diganti fade; flash ≤3×/detik. Alternatif
non-gesture untuk semua aksi (ketuk/tombol/keyboard). Safe-area
`env(safe-area-inset-*)` untuk HUD + bilah aksi. Teks Indonesia dari
string table; angka selalu dengan satuan rb/jt agar pembaca layar
tidak membaca deretan nol.

---

## 5. Save, anti-cheat, RNG

### 5.1 Skema save (di dalam envelope fondasi §4.1, cap 64 KB)

```ts
data: {
  v: 1,
  seed: number,              // seed dunia pemain (uint32)
  kas: number,               // rupiah, integer
  hariKe: number,            // hari game berjalan
  tahapLokasi: 1|2|3|4,
  reputasi: number,          // 1.0–5.0, 2 desimal
  namaWarung: string,        // maks 24 char, lokal saja
  menuTerbuka: string[],     // id menu
  harga: Record<string, number>,   // hanya yang diubah dari acuan
  upgrade: Record<string, number>, // id jalur -> tingkat
  karyawan: Record<string, number>,// peran -> jumlah
  cabang: number,
  bintangResep: number,      // prestige
  totalOmzet: number, totalPelanggan: number,
  labaHarianTerakhir: number[],    // maks 7 entri (rate offline)
  eventAktif: { id: string, sisaHari: number } | null,
  targetSelesai: string[],
  pengaturan: { sfx: number, musik: boolean, gerak: string, sabar: boolean },
  tunggakanSewaHari: number,
}
```

Yang **tidak** disimpan: posisi pelanggan, batch setengah masak, piring
setengah rakit — hari yang terputus di tengah dilanjutkan dari pagi hari
yang sama dengan stok pagi utuh (keputusan jujur: menutup tab di tengah
puncak tidak menghukum dan tidak bisa dieksploitasi untuk mengulang
gelombang, karena seed hari sama menghasilkan pelanggan yang sama).
Autosave di batas aman: tutup hari, sesudah upgrade/rekrut, `pagehide`/
`visibilitychange` (fondasi §4.2, dua slot IndexedDB + pointer).

Estimasi ukuran: JSON ±1,5–3 KB tanpa kompresi (menu/harga/upgrade
adalah peta kecil) — jauh di bawah cap 64 KB; terkompresi gzip untuk
sinkronisasi ±<1 KB. **UNVERIFIED** sampai diukur di prototipe (fondasi
§11.6), tetapi ruangnya sangat longgar. Yang disinkronkan = envelope
persis ini; tidak ada data lain yang meninggalkan perangkat.

Versi: `version` envelope naik per perubahan skema; migrasi berantai
fungsi murni + fixture save asli per versi di tes; save versi lebih
baru ditolak dengan pesan jujur (fondasi §4.2).

### 5.2 Anti-cheat: jujur, bukan benteng

Game lokal tanpa hadiah/leaderboard: pemain yang mengedit save hanya
menipu dirinya. Tidak ada obfuscation, tidak ada checksum anti-cheat
(checksum ekspor fondasi §4.5 hanya deteksi korupsi salin-tempel).
Validasi range saat load (kas negatif/absurd → clamp + beri tahu)
melindungi dari korupsi, bukan dari pemain. Copy UI tidak pernah
mengklaim skor terverifikasi.

### 5.3 RNG deterministik

Satu PRNG seeded (mulberry32/sfc32, implementasi sendiri ±10 baris,
tanpa dependensi) dengan sub-seed per hari game: `hash(seed, hariKe)`.
Kedatangan pelanggan, pesanan, dan event hari itu deterministik dari
seed — memungkinkan tes simulasi §6.4 yang dapat diulang persis, dan
hari yang terputus dilanjutkan identik. Acak yang mengklaim adil untuk
hadiah tidak ada di game ini; CSPRNG shell tidak dipakai untuk ekonomi.

---

## 6. Teknis, budget, tes

### 6.1 Putusan teknis

**DOM + vanilla TypeScript + SVG/CSS**, tanpa engine (fondasi §7.1:
tycoon UI-heavy; DOM memberi aksesibilitas + wrap teks Indonesia
gratis). Rules ekonomi modul polos tanpa DOM (fondasi §7.2): simulasi
hari, kedatangan, harga/elastisitas, settle offline — semua teruji di
Node. Render membaca state, tidak memilikinya. Simulasi berjalan
timestep tetap 10 Hz untuk logika (kedatangan/kesabaran/masak), render
`requestAnimationFrame` hanya menganimasikan; HUD event-driven.

Ponytail: tidak ada state-management library, tidak ada animasi library
(WAAPI + CSS cukup), tidak ada BigNumber (ekonomi dibatasi ±Rp50 M,
`number` aman jauh di bawah 2^53), tidak ada Web Worker untuk simulasi
se-ringan ini.

### 6.2 Budget ukuran & performa (Android low-end)

| Budget | Target |
|---|---|
| Chunk JS game (gzip) | ≤60 KB (fondasi §7.3), diukur dari build, bukan diklaim |
| Aset tambahan | 0 berkas gambar/audio; SVG inline di chunk |
| Pelanggan bersamaan di DOM | maks 12 kartu antrean + 10 slot etalase |
| Frame | 60 FPS target, p95 frame time diukur; logika 10 Hz ±<1 ms |
| Alokasi per frame | nol di steady state; pool elemen koin/label |
| DPR | cap 2 (fondasi §3.2); dekorasi CSS, bukan canvas fill |
| Load | chunk lazy hanya di halaman game; katalog/beranda nol chunk game |

Diuji di profil CPU throttling 4× + lebar 390px (audit overflow existing)
dan screenshot desktop + mobile sebagai gerbang sebelum commit (aturan
Aris). Perangkat Android low-end sungguhan = uji manual Aris (fondasi
§11.9), dinyatakan sebagai batas jujur.

### 6.3 Offline

Sesudah kunjungan pertama: HTML + chunk dari cache SW existing; main,
save, settle offline penuh tanpa jaringan. Sinkronisasi (bila login)
antre dan dikirim saat online (fondasi §6.2). `/api/*` dikecualikan
dari SW sebelum API hidup (fondasi §8.5) — prasyarat sprint fondasi,
bukan sprint game ini.

### 6.4 Strategi tes

1. **Simulasi balancing seeded (Node, `node --test` pola existing)**:
   jalankan 30 hari game dengan seed tetap dan kebijakan pemain
   skrip (masak sesuai saran, harga acuan, beli upgrade termurah) —
   asersi: laba hari-1 dalam rentang Rp60–260 rb; upgrade pertama
   terjangkau ≤ hari 1; tahap 2 tercapai hari 8–18; kas tidak pernah
   negatif tanpa jalur pemulihan; tidak ada hari dengan λ efektif 0.
2. **Tes ekonomi satuan**: margin tabel §3.2 konsisten (harga−COGS),
   elastisitas monoton, settle offline cap ganda §3.7 (8 jam @50% dan
   ≤3× laba harian), elapsed negatif → 0.
3. **Tes save**: round-trip, migrasi v→v+1 dengan fixture, slot korup
   → cadangan, versi lebih baru ditolak, ukuran JSON < 64 KB pada save
   "maksimal" sintetis (semua menu/upgrade/cabang).
4. **Tes determinisme**: seed sama → urutan pelanggan/event hari sama.
5. **Gerbang UI sprint**: build lolos, audit overflow 390px 0 halaman,
   screenshot desktop + mobile direview (hierarki, antrean terbaca,
   tombol Sajikan dalam jangkauan jempol), pencarian posisi-0,
   nol tautan mati, sensus existing hijau.

---

## 7. Konten, lisensi, sumber

### 7.1 Konten yang dikurasi sendiri

24 menu + harga acuan/COGS, 5 arketipe pelanggan + nama generik
Indonesia (±60 nama panggilan umum untuk pelanggan setia/event),
10 event §3.6, 20 target berjenjang, string UI Bahasa Indonesia,
ilustrasi SVG lauk/pelanggan/etalase. Semua kurasi/tulisan sendiri;
tidak menyalin menu, nama, atau aset game/usaha mana pun.

### 7.2 Lisensi

Konten orisinal proyek; font OFL self-hosted existing; SFX sintesis
sendiri; tanpa aset pihak ketiga di v1 sehingga tanpa notice baru.
Bila kelak memakai ikon/aset luar: hanya lisensi bersih + notice
tertaut (pola existing).

### 7.3 Sumber & jangkar (diakses 15 Des 2026)

- Kisaran harga porsi warteg: nasi telur ±Rp10 rb, nasi ayam ±Rp15 rb
  (Jatinegara, Jakarta Timur, Juni 2026, via Katadata dirangkum
  kulinertiapsaat.com); daftar menu warteg Yogyakarta nasi telur
  Rp13 rb / nasi ayam Rp17 rb (menukuliner.net, diperbarui 4 Des 2026);
  paket rames Jakarta Rp17–27 rb (menukuliner.net, 5 Des 2026).
  URL: https://kulinertiapsaat.com/blog/beda-nasi-padang-warteg-warung-sunda ·
  https://menukuliner.net/menu/1100734/the-warteg-perumnas ·
  https://menukuliner.net/menu/580419/warteg-enno-radio-dalam
- Referensi balancing idle/tycoon: kurva biaya 1,15× per unit untuk
  generator berulang, offline 50% dengan cap jam, prestige reset untuk
  pengali permanen (gamebuilderagent.com/guides/idle-clicker-game-maker;
  memetycoon.com/articles/how-meme-tycoon-balance-works/ — keduanya
  panduan praktik, bukan otoritas; dipakai sebagai pembanding, lalu
  disesuaikan: upgrade sedikit-bermakna memakai ±2,2× per tingkat).
- Volume pencarian keyword: **UNVERIFIED**. Harga bahan/gaji/sewa
  game: karangan balancing berjangkar harga porsi di atas, bukan data
  pasar. Ukuran save/chunk nyata: **UNVERIFIED** sampai prototipe.

---

## 8. Risiko, pertanyaan terbuka, estimasi sprint

### 8.1 Risiko

1. **Antrean terasa seperti kerja, bukan main** — mitigasi: karyawan
   pelepas tekanan, mode Antrean Sabar, gelombang puncak hanya ±90 dtk
   per hari, kecepatan ×2. Playtest menentukan, bukan asumsi.
2. **Ekonomi meleset** (terlalu kaya/miskin) — mitigasi: simulasi
   seeded §6.4 sebelum UI dipoles; angka di tabel data, mudah dituning
   tanpa mengubah kode.
3. **DOM antrean jank di Android low-end** — mitigasi: maks 12 kartu,
   transform/opacity saja, pool elemen, logika 10 Hz.
4. **Event Ramadan/Lebaran menyinggung** — mitigasi: kalender game
   sendiri dinyatakan terbuka, nada hormat (takjil, buka puasa),
   tanpa mekanik yang menghukum pemain yang "buka siang".
5. **Scope creep menu/event** — ponytail: 24 menu/10 event v1 dikunci;
   tambahan adalah delta sesudah live terukur.

### 8.2 Pertanyaan untuk Aris

1. Musik latar sintesis pentatonik: bangun di v1 (default mati) atau
   tunda sampai ada bukti pemain menginginkannya? (Rekomendasi: tunda;
   SFX saja dulu.)
2. Nama warung bebas teks lokal: izinkan (maks 24 char, hanya di
   perangkat + kartu skor yang dibagikan pemain sendiri) atau nama
   pilihan dari daftar agar nol risiko teks kasar di kartu? (Rekomendasi:
   bebas lokal + filter kata kasar dasar untuk kartu.)
3. Cap offline ganda §3.7 (≤3× laba harian) disetujui sebagai
   pengetatan di dalam pagar fondasi 8 jam @50%?
4. Prestige "Naik Kelas" masuk v1 atau menyusul sesudah cabang terbukti
   dimainkan? (Rekomendasi: skema save menyiapkannya, UI menyusul.)
5. Warung Tycoon tetap tycoon pertama yang dibangun (fondasi §9.4
   mengusulkan begitu untuk membuktikan ekonomi + offline-settle)?

### 8.3 Estimasi sprint build

Satu sprint tool ekspansi tipikal = 1 unit commit. Warung Tycoon
diperkirakan **4 sprint** sesudah sprint fondasi-1 (shell + save lokal)
selesai, karena ia membuktikan pola tycoon pertama:

1. **Rules + simulasi** (ekonomi, pelanggan, event, settle offline,
   tes seeded) — tanpa UI panggung.
2. **Panggung + loop main** (etalase, antrean, masak, sajikan, HUD,
   laporan hari) + screenshot gate pertama.
3. **Meta** (harga, upgrade, rekrut, lokasi, target, sambutan offline,
   kartu skor) + SEO/registry/kategori.
4. **Polish + balancing playtest** (juice, SFX, aksesibilitas, tuning
   angka dari simulasi + main manual, gerbang penuh).

Sprint berikutnya (Toko Kelontong dst.) mewarisi pola ini dan lebih
murah. Estimasi adalah perkiraan relatif terhadap sprint tool existing,
bukan janji tanggal.
