# Toko Kelontong — Konsep Deep (Game Nusantara #4)

Tanggal konsep: 15 Desember 2026. Status: **konsep saja** — tidak ada kode,
tidak ada perubahan situs, tidak ada commit dari dokumen ini (koordinator
meng-commit sesudah review Aris). Mengikat: `fondasi.md` (disetujui Aris
15 Des 2026) — local-first IndexedDB, login kode sinkronisasi opsional,
cap save 64 KB/game, shell bersama, gelombang-1 **tanpa engine**
(DOM + vanilla TS untuk tycoon), kategori 19 "Game Nusantara", game di
`/tools/toko-kelontong/`, aritmetika gelombang-1 275 entri / 19 kategori /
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

> **Kata kerja inti game ini: MENGULAKAN & MENAGIH.** Pemain adalah
> juragan toko kampung: pagi kulakan ke grosir, siang menjaga rak tetap
> penuh dan harga tetap waras, sore membuka buku utang. Yang dikelola
> adalah *modal yang berputar*: uang yang tertidur di rak dan di buku
> bon adalah uang yang tidak bisa kulakan besok. Ini bukan game antrean
> jam makan (itu Warung Tycoon) — di sini tidak ada yang basi malam ini,
> tetapi stok mati dan utang macet membunuh pelan-pelan.

---

## 1. Identitas & SEO

| Field | Nilai |
|---|---|
| Slug | `toko-kelontong` → `/tools/toko-kelontong/` |
| Nama tampil | Toko Kelontong |
| Genre registry | `simulasi` (objek `game` fondasi §8.2) |
| Label jujur | **Simulator manajemen toko kelontong / tycoon** — bukan aplikasi kasir/POS sungguhan, bukan saran investasi usaha |
| Pemain | 1 |
| Sesi | 3–5 menit (1 hari game: kulakan + jualan + tutup buku); sesi santai 10–15 menit untuk seminggu game |
| Audiens | Pemain kasual Indonesia yang kenal warung Madura/kelontong kampung; pemilik/peminat UMKM; penggemar tycoon manajemen yang lebih tenang daripada game antrean. Semua umur, tanpa judi |
| Simpan | `cloud-opsional` (local-first; login hanya sinkronisasi) |
| Offline | Ya, sesudah kunjungan pertama (fondasi D-7) |
| Kontrol | sentuh, mouse, keyboard |

Nama aman merek dagang: "toko kelontong" generik; tidak memakai nama
minimarket/waralaba mana pun (kompetitor di game disebut generik
"minimarket modern"), tidak memakai merek barang dagangan nyata —
semua barang generik ("mie instan", "kopi sachet", "sabun mandi").

### 1.1 Draf SEO (final di sprint build, pola existing)

- **seoTitle**: `Toko Kelontong — Game Simulator Manajemen Warung Sembako Online Gratis`
- **H1**: `Toko Kelontong: Juragan Warung Sembako Kampung`
- **Meta description** (±155 karakter): `Game tycoon toko kelontong gratis di browser: kulakan ke grosir, atur rak dan harga sembako, kelola buku utang tetangga, dan besarkan tokomu. Tanpa unduh, progres tersimpan di perangkat.`
- **keywords = tags (daftar identik persis, aturan existing)**:
  `["game toko kelontong", "simulator warung sembako", "game tycoon indonesia", "game manajemen toko", "simulasi usaha kelontong", "game warung madura", "toko sembako online", "idle tycoon gratis"]`
- Volume pencarian semua keyword di atas: **UNVERIFIED** (tidak diukur;
  tidak ada angka volume yang dikarang di konsep ini).
- Deskripsi singkat di atas workspace (panggung toko), detail penuh +
  FAQ di bawahnya (aturan layout Aris). Pencarian posisi-0 kedua jalur
  untuk kueri representatif "toko kelontong" wajib di tes sprint —
  dengan catatan jujur: kueri itu juga intent usaha nyata, jadi
  seoTitle/meta wajib memuat kata "Game" agar tidak menipu pencari.

### 1.2 FAQ (5, tampil = schema = registry)

1. **Apakah game Toko Kelontong gratis dan perlu akun?** Gratis,
   dimainkan di browser tanpa unduh dan tanpa akun. Progres tersimpan
   di perangkatmu; login kode sinkronisasi hanya opsional untuk pindah
   perangkat.
2. **Bagaimana cara bermainnya?** Setiap hari game: kulakan barang dari
   grosir dengan harga yang berubah-ubah, isi rak, tentukan harga
   eceran, layani pembeli (termasuk yang bon di buku utang), lalu tutup
   buku malam hari untuk melihat laba dan piutang.
3. **Apakah angka marginnya seperti toko sungguhan?** Terinspirasi
   kisaran nyata — sembako pokok bermargin tipis, jajanan dan minuman
   dingin lebih tebal — tetapi semua angka adalah angka balancing game
   yang sedikit dilebihkan agar seru, bukan data usaha atau nasihat
   bisnis.
4. **Apakah toko tetap jualan saat saya offline?** Ya, terbatas:
   pendapatan offline maksimal 8 jam pada efisiensi 50%, dilaporkan
   saat kamu kembali. Buku utang tidak bertambah selama offline.
5. **Bisakah dimainkan di HP dan offline?** Bisa. Antarmuka dirancang
   untuk sentuh satu tangan, dan sesudah kunjungan pertama game bisa
   dimainkan offline.

### 1.3 Internal linking (dua arah, nol tautan mati)

- Ke kategori: hub `/kategori/game-nusantara/`; game saudara gelombang-1
  (terutama `warung-tycoon` — "lebih suka masak daripada kulakan?",
  dan `juragan-kos`/`juragan-rental` bila sudah live).
- Ke tool ekonomi existing (terverifikasi ada di `src/content/tools/`):
  `/tools/harga-jual-umkm/`, `/tools/margin-markup-calculator/`
  (margin tipis kelontong adalah contoh hidupnya),
  `/tools/kwitansi-umkm/`, `/tools/pajak-umkm/`,
  `/tools/kalkulator-zakat/` (zakat perdagangan, konteks pembaca yang
  sama). Copy penghubung jujur: "di game begini, di dunia nyata hitung
  di sini".
- Dari tool-tool itu kembali ke game hanya bila sprint build menyentuh
  `CROSS_LINKS`-nya; minimal dari halaman kategori + katalog.

---

## 2. Core loop

### 2.1 Satuan waktu

**1 hari game = 180 detik nyata** (05.30–22.00, jam buka toko kampung),
dapat dipercepat ×2 sesudah minggu pertama dan dijeda kapan saja.
Ritmenya sengaja lebih tenang daripada Warung Tycoon: tekanan bukan
antrean per detik, melainkan keputusan pagi yang akibatnya terasa
sepanjang hari dan keputusan utang yang akibatnya terasa berminggu-minggu.
Kalender game berjalan: tanggal 1–30 berputar, ada **tanggal muda**
(gajian, belanja besar), **akhir bulan** (banyak bon), dan musim event
(Ramadan/Lebaran, §3.6).

### 2.2 Enam puluh detik pertama (tanpa tutorial modal)

1. Detik 0–5: panggung toko langsung terlihat — rak kayu setengah
   terisi, karung beras, etalase kaca, buku utang tertutup di meja
   kasir, spanduk "TOKO BARU BUKA". Tombol besar berdenyut:
   **"Mulai Kulakan"** (gesture ini juga membuka AudioContext,
   fondasi §3.4).
2. Detik 5–25: layar kulakan pertama yang disederhanakan: 5 barang
   pokok dengan harga grosir dan panah naik/turun hari ini. Pemain
   mengetuk `+` pada beras, minyak, mie instan; total belanja dan sisa
   kas bergerak hidup; tombol **"Bayar & Antar"** (≥52px) → motor
   kulakan animasi melintas, barang mendarat di gudang.
3. Detik 25–45: kembali ke rak: slot kosong berdenyut lembut, pemain
   mengetuk barang di gudang → barang melompat mengisi rak dengan
   bunyi *tok-tok* kemasan. Rak penuh terlihat memuaskan — itu hadiah
   visual inti game ini.
4. Detik 45–60: pembeli pertama masuk ("Bu RT" — arketipe tetangga),
   keranjangnya terisi otomatis dari rak, struk tercetak, kas naik.
   Pembeli kedua berbisik: *"Bon dulu ya, gajian tanggal 25"* — kartu
   keputusan pertama muncul: **Catat di Buku Utang** / **Minta Tunai**.
   Pemain belajar mekanik khas game ini dalam menit pertama.

Target terukur: kulakan pertama selesai ≤30 detik, pembeli pertama
terlayani ≤60 detik (diuji di playtest sprint, §6.4).

### 2.3 Loop sesi (hari demi hari)

```
PAGI — KULAKAN (±30–45 dtk keputusan, bisa dilewati bila stok cukup)
  Harga grosir hari ini bergerak (seeded); bandingkan 2–3 pemasok
  Beli secukupnya: kas yang habis untuk stok tidak bisa untuk apa pun
  Barang tiba di gudang (instan pagi; pemasok murah = tiba siang)
SIANG — JAGA TOKO (±90 dtk, sebagian otomatis)
  Pembeli datang bergelombang kecil; keranjang terisi dari rak
  Intervensi pemain: isi ulang rak dari gudang, setujui/tolak bon,
  ubah harga barang yang dicari banyak orang, layani pesanan antar
  Rak kosong = pembeli pergi tanpa barang itu (dan mungkin tanpa semua)
SORE — BUKU UTANG (±20 dtk)
  Tetangga datang membayar bon (cap LUNAS) atau minta bon baru
  Pemain menagih yang lewat tempo (pilih nada: halus / tegas)
MALAM — TUTUP BUKU (kartu laporan)
  Omzet tunai, omzet bon, laba kotor, biaya, piutang beredar,
  stok mati (barang >14 hari tidak bergerak), kas akhir
  → tombol: Upgrade / Harga / Kulakan Besok / Hari Berikutnya
MINGGUAN — setiap 7 hari: sewa + listrik; pemasok menawarkan
  promo kartonan; evaluasi stok mati (obral / kembalikan ke grosir)
```

Keputusan yang membuat loop bukan sekadar menonton angka naik:

- **Berapa banyak kulakan** — stok adalah kas yang membeku. Terlalu
  sedikit = rak kosong, pembeli lari ke minimarket. Terlalu banyak =
  tidak ada kas untuk promo grosir besok, dan barang segar (telur,
  roti) kedaluwarsa.
- **Harga eceran per barang** — margin tipis berarti salah harga 5%
  menghapus laba seminggu. Harga terlalu tinggi mengusir tetangga
  (reputasi "toko mahal"); terlalu rendah ramai tetapi boncos.
- **Siapa boleh bon, berapa** — bon mengikat pelanggan setia dan
  menaikkan basket, tetapi piutang macet menggerogoti modal. Ini
  keputusan sosial-ekonomi khas kelontong yang tidak dimiliki game
  tycoon generik.
- **Isi rak yang terbatas** — slot rak memaksa memilih: jajanan anak
  margin tebal berputar cepat, atau sembako pokok margin tipis yang
  mendatangkan orang. Komposisi rak adalah strategi.

### 2.4 Progresi jangka panjang

Tangga skala toko (mengubah kapasitas rak/gudang, segmen, sewa):

| Tahap | Skala | Syarat buka (angka game) | Karakter |
|---|---|---|---|
| 1 | Warung teras rumah | awal | Tetangga RT, bon kecil, tanpa sewa |
| 2 | Toko kampung 1 rak besar | nilai toko Rp12 jt | Anak sekolah + ibu belanja harian |
| 3 | Toko pinggir jalan | nilai toko Rp40 jt | Pembeli lewat, minuman dingin laris, mulai sewa |
| 4 | Toko serba ada | nilai toko Rp120 jt | Semua segmen, antar pesanan, karyawan |
| 5 | Cabang / jadi grosir kecil | nilai toko Rp350 jt | Cabang pasif atau jual ke warung lain (margin grosir) |

Nilai toko = kas + nilai stok (harga kulakan) + piutang sehat (≤70%
nilai muka) — pemain diajari bahwa toko kaya bukan hanya kas.

**Prestige opsional "Naik Jadi Grosir"**: sesudah tahap 4, pemain boleh
menjual toko (reset kas/stok/rak ke tahap 1) untuk **Relasi Grosir**
permanen: tiap tingkat harga kulakan −3% dan satu pemasok eksklusif
terbuka, menumpuk maks 10 tingkat. Tidak pernah dipaksakan, tidak
mengunci barang; cabang tahap 5 adalah jalur ekspansi tanpa reset bagi
yang tidak mau prestige. Rumus tingkat: `floor(sqrt(nilaiTokoSeumur / 250 jt))`
— prestige pertama masuk akal di ±8–12 jam main kumulatif (target
balancing, diverifikasi simulasi §6.4, bukan janji).

Target berjenjang selalu terlihat: rak penuh 3 hari berturut-turut →
piutang sehat <10% modal → buka kulkas minuman → nilai toko Rp12 jt.
Selalu satu target ≤15 menit dan satu jangka panjang.

### 2.5 Kurva kesulitan

Kesulitan naik lewat **kompleksitas modal**, bukan kecepatan tangan:
ragam barang bertambah (slot rak), harga grosir makin bergejolak,
kompetitor minimarket menekan harga barang penarik, dan bon yang
diminta makin besar seiring kepercayaan. Semua tekanan bisa dijawab
dengan keputusan (harga, komposisi, batas bon, upgrade) — tidak ada
refleks yang dituntut. Mode santai (toggle "Tetangga Baik": bon selalu
dibayar tepat waktu, laba −5%) tersedia sejak awal.

---

## 3. Model ekonomi (dalam)

> **Label kejujuran angka.** Semua angka di §3 adalah **angka balancing
> game**. Jangkar dunia nyata yang dipakai: margin kotor kelontong
> ±8–15% (sembako pokok 5–8%, kebutuhan harian 8–12%, barang impulsif
> 15–25%; sumber §7.3), modal awal rumahan ±Rp5–10 jt, dan kaidah
> piutang bon tidak melebihi ±15% modal kerja. Di dalam game margin
> **sedikit dilebihkan** (rata-rata tertimbang ±18%) agar progresi
> terasa dalam sesi menit, bukan bulan — perbedaan ini dinyatakan
> terbuka di FAQ dan bantuan, tidak disamarkan sebagai data nyata.

### 3.1 Modal awal & posisi mulai

| Item | Nilai game |
|---|---|
| Kas awal | Rp2.000.000 |
| Stok awal di rak+gudang | ±Rp3.000.000 (harga kulakan), 10 jenis barang |
| Nilai toko awal | ±Rp5.000.000 (sejajar modal rumahan nyata Rp5–10 jt) |
| Slot rak | 10 jenis barang (kapasitas per jenis terbatas) |
| Gudang | kapasitas 2× rak |
| Karyawan | 0 (pemain menjaga sendiri) |
| Sewa tahap 1 | Rp0 (teras rumah); listrik+plastik Rp20.000/hari |
| Reputasi harga | "Wajar" (skala Mahal–Wajar–Murah, §3.3) |

### 3.2 Barang, harga kulakan, harga eceran, margin

Harga kulakan = harga grosir acuan (bergerak harian ±3–8% seeded,
§3.6); eceran = harga awal yang disarankan game, pemain bebas mengubah
dalam rentang 0,8×–1,6× acuan eceran langkah Rp100–500.

| Barang | Kulakan | Eceran acuan | Margin kotor | Putaran | Catatan |
|---|---:|---:|---:|---|---|
| Beras 1 kg (ecer) | Rp13.500 | Rp15.000 | 10% | sangat cepat | penarik; harga sensitif |
| Minyak goreng 1 L | Rp17.500 | Rp19.500 | 10% | cepat | penarik |
| Gula pasir 1 kg | Rp16.000 | Rp18.000 | 11% | cepat | |
| Telur 1 kg | Rp26.000 | Rp29.000 | 10% | cepat | kedaluwarsa 7 hari |
| Mie instan (pcs) | Rp2.700 | Rp3.500 | 23% | sangat cepat | andalan anak kos |
| Kopi sachet | Rp1.200 | Rp1.500 | 20% | cepat | |
| Teh celup (kotak kecil) | Rp4.500 | Rp6.000 | 25% | sedang | |
| Sabun mandi | Rp3.800 | Rp5.000 | 24% | sedang | |
| Sampo sachet | Rp800 | Rp1.000 | 20% | cepat | eceran kecil |
| Deterjen sachet | Rp1.600 | Rp2.000 | 20% | cepat | |
| Jajanan anak (pcs) | Rp700 | Rp1.000 | 30% | sangat cepat | margin tebal, receh |
| Minuman dingin (botol) | Rp3.500 | Rp5.000 | 30% | cepat | butuh kulkas showcase |
| Roti tawar | Rp11.000 | Rp14.000 | 21% | sedang | kedaluwarsa 4 hari |
| Gas LPG 3 kg (titipan) | Rp19.000 | Rp21.000 | 10% | sedang | stok terbatas agen |
| Air galon isi ulang | Rp16.000 | Rp19.000 | 16% | sedang | antar = nilai plus |
| Bumbu dapur sachet | Rp400 | Rp500 | 20% | cepat | pelengkap basket |

Katalog v1: **28 jenis barang** (16 di atas + 12 terbuka bertahap:
susu kental manis, biskuit kaleng, sirup, kurma musiman, parcel
Lebaran, alat tulis, baterai, obat bebas umum, tisu, pembalut,
popok bayi ecer, es krim). Pola margin mengikuti tabel: penarik
9–12%, harian 18–25%, impulsif 28–35%.

Basket rata-rata awal: ±Rp26.000 (2–4 barang), laba kotor ±Rp4.700
(±18%). Omzet hari wajar tahap 1: ±42 pembeli × Rp26 rb ≈ **Rp1,09 jt**,
laba kotor ±Rp196 rb, biaya harian Rp20 rb → **laba bersih ±Rp176 rb/
hari** sebelum bon macet/kedaluwarsa. Bandingkan Warung Tycoon: omzet
lebih kecil, margin jauh lebih tebal, risiko basi harian. Kelontong
menang di omzet, kalah di margin — dan modalnya terkunci di rak.
Rentang jujur hari pertama: Rp80–220 rb tergantung harga & bon.

### 3.3 Model arus pembeli & reputasi harga

Kedatangan per hari diskalakan tahap × reputasi harga × kelengkapan
rak × faktor kalender/event:

| Tahap | Pembeli/hari (perkiraan) | Basket rata-rata | Omzet/hari (perkiraan) |
|---|---:|---:|---:|
| 1 Warung teras | ±42 | Rp26 rb | ±Rp1,1 jt |
| 2 Toko kampung | ±70 | Rp30 rb | ±Rp2,1 jt |
| 3 Pinggir jalan | ±110 | Rp34 rb | ±Rp3,7 jt |
| 4 Serba ada | ±170 | Rp40 rb | ±Rp6,8 jt |

- **Segmen**: ibu belanja harian (basket sembako, minta bon), anak
  sekolah (jajanan, tunai receh, jam pulang sekolah), anak kos (mie/
  kopi/telur, malam), bapak-bapak (kopi/gas, pagi), pembeli lewat
  tahap 3+ (minuman dingin, tunai/QRIS fiktif dalam game).
- **Kelengkapan rak**: tiap barang pokok kosong menurunkan peluang
  pembeli menyelesaikan basket; 3+ barang pokok kosong = sebagian
  pembeli pergi ke minimarket dan reputasi kelengkapan turun.
  Rak penuh adalah iklan terbaik toko ini.
- **Reputasi harga** (Mahal/Wajar/Murah): dihitung dari harga eceran
  pemain vs acuan pasar untuk 6 barang penarik. "Murah" menaikkan
  pembeli +15% tetapi margin menipis; "Mahal" menurunkan pembeli
  −20% dan memicu event kompetitor. Pemain melihat labelnya selalu —
  tidak ada angka tersembunyi yang menghukum diam-diam.
- **Kesabaran** nyaris tidak ada sebagai timer: pembeli menunggu
  dilayani kasir dalam antrean pendek; yang membuat mereka pergi
  adalah rak kosong dan harga, bukan detik. (Kontras disengaja dengan
  Warung Tycoon.)

### 3.4 Buku utang (mekanik khas)

- Permintaan bon: ±20% pembeli tetangga (naik akhir bulan), nilai
  basket mereka masuk piutang, bukan kas. Pemain menyetujui per
  permintaan atau menetapkan **kebijakan bon**: maks per orang
  (awal Rp100 rb), maks total piutang (awal 15% modal kerja — kaidah
  nyata §7.3), hanya tetangga dikenal / semua orang.
- Pelunasan: tiap peminjam punya tanggal janji (gajian); peluang bayar
  tepat waktu 80% dasar, dipengaruhi nada tagihan dan reputasi harga.
  Terlambat → pengingat; >14 hari lewat → macet sebagian (50% nilai
  diakui rugi, sisanya masih bisa tertagih pelan). Tidak ada bunga,
  tidak ada denda — bon kampung, bukan pinjol; dinyatakan di bantuan.
- Manfaat bon yang membuat pemain mau mengambil risiko: peminjam
  setia belanja 1,4× lebih sering dan basket +20%, dan menolak bon
  tetangga dikenal menurunkan kunjungan mereka seminggu. Buku utang
  yang sehat adalah aset; yang liar adalah lubang modal.
- Tampilan: buku tulis bergaris dengan nama, tanggal, jumlah, cap
  **LUNAS** merah saat dibayar — momen juice khas game ini (§4.2).

### 3.5 Pemasok, biaya tetap, karyawan

| Pemasok | Karakter |
|---|---|
| Grosir pasar pagi | Harga acuan, tiba instan pagi, tanpa minimum |
| Agen keliling | −4% harga, tiba siang, pilihan barang bergilir |
| Distributor kartonan | −9% per karton, minimum belanja, tiba besok pagi (tahap 2+) |
| Toko grosir besar | −13%, minimum besar, butuh motor kulakan (tahap 3+) |

Promo kartonan mingguan seeded: 1–2 barang diskon ekstra 5–10% —
momen "kulakan berani" yang menguji kas.

| Biaya | Tahap 1 | Tahap 2 | Tahap 3 | Tahap 4 |
|---|---:|---:|---:|---:|
| Sewa/hari (ekuivalen harian) | Rp0 | Rp30 rb | Rp120 rb | Rp300 rb |
| Listrik+plastik+lain/hari | Rp20 rb | Rp35 rb | Rp60 rb | Rp110 rb |

| Peran karyawan | Gaji/hari | Efek | Syarat |
|---|---:|---|---|
| Penjaga toko | Rp75 rb | Rak terisi ulang otomatis dari gudang; kasir tidak antre | Tahap 2, maks 2 |
| Kurir antar | Rp65 rb | Pesanan antar (galon/gas/belanja) = omzet tambahan ±8% | Tahap 3, maks 1 |
| Admin buku | Rp90 rb | Penagihan halus otomatis; bon macet −40% | Tahap 3, maks 1 |
| Manajer cabang | Rp350 rb/cabang | Cabang berjalan pasif penuh | Tahap 5 |

Gaji dibayar saat tutup buku; kas tidak cukup → karyawan libur besok,
tanpa utang dan tanpa game over. Pemain selalu bisa menjaga toko
sendiri — karyawan membeli *waktu untuk berpikir*, bukan izin bermain.

### 3.6 Upgrade (biaya satu kali)

Biaya tumbuh ±2,4× per tingkat dalam satu jalur — seperti Warung
Tycoon, disengaja lebih curam daripada kurva idle 1,15× per unit
(referensi §7.3) karena upgrade sedikit dan bermakna; yang dibeli
berulang adalah stok (modal berputar), bukan generator.

| Jalur | Tingkat | Biaya | Efek |
|---|---|---:|---|
| Rak | Rak kayu tambahan | Rp600 rb | +4 slot jenis barang |
| | Rak besi 2 sisi | Rp2,2 jt | +6 slot; kapasitas rak ×1,5 |
| | Rak minimarket | Rp8 jt | +8 slot; pembeli +10% (toko terlihat lengkap) |
| Pendingin | Kulkas showcase kecil | Rp1,8 jt | Minuman dingin + es krim terbuka |
| | Showcase besar + freezer | Rp6 jt | Kapasitas dingin ×2; telur/roti awet ×2 |
| Kasir | Timbangan digital | Rp450 rb | Ecer beras/gula/telur presisi: susut −50% |
| | Mesin kasir + QRIS | Rp1,5 jt | Pembayaran cepat; basket +5%; laporan otomatis |
| Gudang | Gudang belakang | Rp1,2 jt | Kapasitas gudang ×2 |
| | Gudang + rak stok | Rp4,5 jt | Kapasitas ×2 lagi; stok mati terdeteksi dini |
| Kulakan | Motor kulakan | Rp3,5 jt | Pemasok grosir besar terbuka; antar pesanan |
| | Mobil boks kecil | Rp18 jt | Minimum distributor tanpa ongkir; cabang efisien |
| Tampilan | Spanduk + lampu | Rp350 rb | Pembeli malam +15% |
| | Etalase kaca depan | Rp1 jt | Jajanan impulsif +20% |

**Upgrade pertama** (spanduk Rp350 rb / timbangan Rp450 rb / rak
Rp600 rb) terjangkau sesudah **2–4 hari game** — target
time-to-first-upgrade ≤12 menit main, sedikit lebih lambat daripada
Warung Tycoon karena modalnya terkunci di stok; ketegangan itu memang
pelajaran ekonominya. Tahap 2 (nilai toko Rp12 jt) target ±1,5–2 jam
kumulatif santai.

### 3.7 Event prosedural (seeded, §5.3)

Maksimum satu event besar + gejolak harga harian kecil. Diumumkan di
kartu pagi ("Kabar Kampung"), deterministik dari seed, tidak pernah
mengambil kas tanpa pilihan pemain.

| Event | Efek | Durasi |
|---|---|---|
| Harga beras naik di pasar | Kulakan beras +12%; pemain pilih naikkan eceran / tahan margin / batasi ecer | 3 hari |
| Minimarket modern buka | Pembeli −18% kecuali harga penarik kompetitif / rak sangat lengkap | permanen sampai dijawab |
| Tanggal muda (gajian) | Basket +35%, bon dilunasi massal | 2 hari/bulan game |
| Akhir bulan | Permintaan bon ×2, basket tunai −15% | 3 hari/bulan game |
| Ramadan | Sirup/kurma/gula laris; belanja sore naik; parcel mulai dicari | 7 hari game |
| Lebaran | Parcel + biskuit kaleng meledak; lalu sepi mudik 2 hari (atau tutup tanpa sewa) | 4 hari game |
| Hujan deras | Pembeli lewat turun, antar pesanan naik, mie/kopi naik | 1 hari |
| Agen telat / stok kosong di grosir | 1–2 barang tidak bisa dikulakan hari ini | 1 hari |
| Anak sekolah libur | Jajanan turun, belanja keluarga naik | 3 hari |
| Tetangga hajatan | Pesanan besar (beras/minyak/gula) bila stok cukup = bonus reputasi | 1 pesanan |
| Gas LPG langka | Antrean gas, harga toleran naik, stok agen terbatas | 2 hari |
| Promo distributor | Kartonan 2 barang diskon ekstra | 1 hari/minggu |

Ramadan/Lebaran mengikuti kalender game sendiri (siklus 30 hari),
**bukan** kalender Hijriah nyata — dinyatakan di bantuan. (Tool Islami
existing tetap otoritas kalender nyata.)

### 3.8 Pendapatan offline (fondasi §4.4)

- Rate offline = laba bersih per detik rata-rata 7 hari game terakhir
  × efisiensi **50%**, cap **8 jam**, dan cap tambahan satu sesi
  offline ≤ **3× laba bersih harian rata-rata** (alasan sama seperti
  Warung Tycoon: tanpa cap kedua, semalam offline melompati satu
  tahap). Cap ganda dinyatakan terbuka di modal sambutan.
- Selama offline: stok berkurang proporsional dengan penjualan
  (rak tidak bisa menjual yang tidak ada — bila stok barang pokok
  habis di tengah offline, rate turun bertahap, dihitung per segmen
  sesuai fondasi §4.4), bon **tidak** bertambah, pelunasan bon yang
  jatuh tempo tetap masuk kas, tidak ada kedaluwarsa baru yang
  menghukum (telur/roti yang kedaluwarsa selama offline dicatat
  jujur di laporan sambutan, maks senilai 1 hari penjualan barang itu).
- Contoh tahap 1: laba bersih Rp176 rb/hari → offline penuh membayar
  maks ±Rp528 rb dan stok menyusut sepadan; pemain kembali ke rak yang
  perlu dikulakan — loop pagi tetap bermakna.
- Manipulasi jam: elapsed negatif → 0, raksasa terpotong cap, tanpa
  hukuman (fondasi §4.4).

### 3.9 Target balancing & anti-grind

| Metrik | Target |
|---|---|
| Kulakan pertama selesai | ≤30 dtk |
| Pembeli pertama terlayani | ≤60 dtk |
| Upgrade pertama terjangkau | ≤12 menit (hari 2–4) |
| Sesi 15 menit awal | nilai toko Rp5 jt → ±Rp6,5 jt; 1 upgrade; buku utang terasa |
| Tahap 2 | ±1,5–2 jam kumulatif santai |
| Tahap 3 | ±4–6 jam kumulatif |
| Tahap 4 | ±10–14 jam kumulatif |
| Prestige pertama masuk akal | 8–12 jam kumulatif |
| Menunggu tanpa keputusan | tidak pernah: siang selalu ada rak/bon/harga untuk diutak-atik, dan tombol percepat selalu tersedia |
| Klik berulang tanpa makna | tidak ada: setiap ketukan adalah kulakan/rak/harga/bon nyata |

Anti-grind: tanpa mata uang premium, iklan, atau timer berbayar.
Percepatan ×2 dibuka progresi. Format angka Indonesia: `Rp26 rb`,
`Rp1,09 jt`, `Rp3,4 M`; pemisah ribuan titik, desimal koma. Ekonomi
tidak dirancang melewati ±Rp100 M agar angka tetap terbaca.

### 3.10 Keadaan gagal: modal seret, bukan bangkrut permanen

Tidak ada game over. Jalur turun bertahap dan selalu bisa pulih:

1. Kas < kulakan minimum → peringatan kartu pagi ("kas seret: stok
   cukup ±3 hari, piutang RpX belum kembali").
2. Pilihan pemulihan selalu tersedia: **obral stok mati** (jual −20%
   dari eceran, kas cepat), **tagih bon** (nada tegas: peluang bayar
   naik, reputasi turun sedikit), **tempo pemasok** (kulakan utang
   7 hari maks Rp1 jt tanpa bunga, sekali per krisis).
3. Nilai toko jatuh di bawah ambang tahap → turun satu tahap skala
   (rak/upgrade tetap milik pemain; sewa turun mengikuti tahap).
4. Jaring pengaman: pembeli dasar tidak pernah nol, barang penarik
   selalu margin positif pada harga acuan, dan pinjaman keluarga
   sekali per penurunan tahap (Rp1 jt tanpa bunga, dibayar 10% laba
   harian) sebagai pilihan. Tidak ada reset paksa, tidak ada save
   terhapus, tidak ada bunga berbunga yang menjebak.

---

## 4. Konsep UX

### 4.1 Panggung utama (rak adalah panggungnya)

Toko digambar vektor DOM/CSS/SVG buatan sendiri: rak kayu/besi
bertingkat menguasai layar, tiap slot menampilkan kemasan generik
berwarna + label harga kecil + indikator stok (penuh/setengah/
menipis/habis). Di depan: meja kasir dengan buku utang, karung beras,
galon, tabung gas. Spanduk nama toko bisa diganti pemain (teks lokal
saja, tidak dikirim ke server).

- **Desktop (≥1024px)**: kiri rak utama (grid slot), kanan panel
  bertab — **Kulakan** (pemasok + daftar barang + panah harga),
  **Buku Utang** (daftar peminjam), **Harga** (eceran per barang +
  label reputasi), **Upgrade**. Bawah rak: strip gudang (barang siap
  naik rak) + antrean pembeli kecil di kasir. HUD atas: kas, nilai
  toko, piutang beredar, tanggal/jam game, reputasi harga, jeda.
- **Mobile (≤640px, portrait)**: rak memenuhi layar tengah (grid
  3–4 kolom, slot ≥64px agar label harga terbaca); panel menjadi
  lembar bawah (bottom sheet) yang ditarik dari bilah tab jempol:
  Kulakan / Utang / Harga / Upgrade, masing-masing ≥52px. Kartu
  keputusan bon muncul sebagai kartu melayang di atas kasir dengan dua
  tombol besar. Semua target ≥44px, aksi utama ≥52px (fondasi §3.1).
  Tidak ada drag wajib: ketuk barang gudang → naik rak; ketuk slot rak
  → detail stok/harga. Drag opsional boleh, tidak pernah satu-satunya.
- **Landscape HP / tablet**: tata letak desktop menyusut (rak + satu
  panel).

Layar kulakan adalah layar keputusan tersendiri yang terasa seperti
pergi ke pasar: daftar pemasok sebagai kartu (harga, waktu tiba,
minimum), barang dengan panah harga hari ini (▲ merah / ▼ hijau —
selalu disertai angka persen, warna bukan satu-satunya sinyal),
stepper jumlah besar untuk jempol, ringkasan kas sesudah belanja yang
berubah hidup, dan peringatan jujur "kas tersisa RpX — cukup untuk
±N hari biaya".

### 4.2 Yang hidup & juice (game-feel)

- Rak terisi: kemasan melompat dari gudang ke slot berurutan cepat
  (*tok-tok-tok*), slot penuh berkilau sesaat. Rak yang baru lengkap
  memicu label kecil "Rak Lengkap!" + bintang kelengkapan.
- Pembeli: masuk, keranjang terisi barang dari slot yang benar-benar
  berkurang stoknya (pemain melihat rak menyusut), struk tercetak
  memanjang di kasir, kas berdenyut dengan label `+Rp26 rb`.
- **Cap LUNAS**: pelunasan bon menganimasikan stempel merah miring
  menghantam baris buku utang + bunyi stempel — momen paling memuaskan
  game ini, setara ka-ching Warung Tycoon tetapi khas kelontong.
- Kartu tutup buku: angka menghitung naik, piutang dan stok mati
  disorot bila melewati ambang sehat, stempel "Buku Rapi" bila piutang
  <10% modal.
- Harga grosir bergerak: panah berdenyut di kartu pagi; promo kartonan
  diberi label kuning miring khas label promo toko.
- Tier cue fondasi §3.5: kecil (naik rak), sedang (struk, cap LUNAS),
  besar (naik tahap, cabang pertama, prestige) dengan konfeti existing
  hanya untuk yang besar. Animasi kembali persis ke rest, tidak
  memblokir input, terbaca dalam mode muted + reduced-motion.

### 4.3 Layar & menu (shell bersama fondasi §3)

Stack layar: Panggung toko / Kulakan / Buku Utang / Harga / Upgrade &
Rekrut / Tutup Buku / Jeda / Pengaturan (suara, gerak, Tetangga Baik,
kebijakan bon) / Bantuan (4 langkah bergambar) / Sambutan offline /
Konfirmasi (prestige, turun tahap, reset save). Fokus terperangkap di
modal, kembali saat ditutup; Esc = jeda/tutup; keyboard: Tab antar
panel, `+`/`−` stepper kulakan, Enter konfirmasi, U buku utang —
ditampilkan di bantuan, prompt mengikuti perangkat input terakhir.

Kartu progres: HUD kas + nilai toko + piutang + "Target Berikutnya"
satu baris; kartu skor PNG 1200×630 shell (fondasi §3.6) berisi nama
toko, tahap skala, nilai toko, hari ke-N, reputasi harga — dibagikan
pemain sendiri, bukan leaderboard.

### 4.4 Identitas visual

Palet keluarga kategori (merah bata `#991b1b` → cokelat-emas `#b45309`)
diperluas rasa toko kampung: krem kertas label harga, hijau botol,
kuning label promo, cokelat kayu rak, merah stempel LUNAS. Kemasan
barang vektor datar generik buatan sendiri (tanpa merek nyata, tanpa
logo). Tipografi display existing untuk spanduk/angka besar, sans
existing untuk UI, angka tabular. Buku utang memakai garis buku tulis
+ font mirip tulisan tangan yang sudah self-hosted bila ada, jika
tidak, sans miring — tidak menambah font baru hanya untuk ini
(ponytail). Kontras ≥4,5:1; indikator stok memakai ikon + teks, bukan
hanya warna.

### 4.5 Suara (sintesis, nol berkas audio)

WebAudio prosedural lewat bus shell (fondasi §3.4), variasi pitch kecil,
mute sejati, slider persisten:

| SFX | Sintesis |
|---|---|
| Bel pintu toko | dua nada sine pendek |
| Kemasan naik rak | tok noise terfilter, pitch naik berurutan |
| Struk tercetak | noise kertas bergerigi pendek |
| Kasir / pembayaran | ka-ching dua nada + koin |
| Cap LUNAS | thump rendah + kertas |
| Halaman buku utang | desis noise halus |
| Motor kulakan tiba | sawtooth rendah meluncur turun |
| Promo / harga turun | ding cerah |
| Harga naik / stok habis | nada turun lembut |
| Tutup buku / naik tahap | stempel besar / stinger + ducking |
| Klik UI / error lembut | klik sine / buzz rendah singkat |

Musik latar: keputusan terbuka bersama Warung Tycoon (§8); game harus
enak dalam senyap total (SFX hidup sesudah gesture pertama, musik —
bila dibangun — mati sampai dinyalakan pemain).

### 4.6 Aksesibilitas gerak & input

`prefers-reduced-motion` + setting reduce-shake/flash: lompatan
kemasan dan konfeti diganti fade, stempel LUNAS tetap terbaca sebagai
teks. Alternatif non-gesture untuk semua aksi (ketuk/tombol/keyboard).
Safe-area `env(safe-area-inset-*)` untuk HUD + bilah tab. Stepper
kulakan mendukung ketuk-tahan dan input angka langsung. Teks Indonesia
dari string table; angka selalu bersatuan rb/jt.

---

## 5. Save, anti-cheat, RNG

### 5.1 Skema save (di dalam envelope fondasi §4.1, cap 64 KB)

```ts
data: {
  v: 1,
  seed: number,
  kas: number,
  hariKe: number, tanggalGame: number,   // 1–30 berputar
  tahapSkala: 1|2|3|4,
  namaToko: string,                      // maks 24 char, lokal saja
  stokRak: Record<string, number>,       // id barang -> unit
  stokGudang: Record<string, number>,
  hargaEceran: Record<string, number>,   // hanya yang diubah dari acuan
  barangTerbuka: string[],
  upgrade: Record<string, number>,
  karyawan: Record<string, number>,
  cabang: number,
  relasiGrosir: number,                  // prestige
  piutang: Array<{ namaId: number, jumlah: number,
                   jatuhTempoHari: number, macet: boolean }>, // maks 60
  kebijakanBon: { maksPerOrang: number, maksTotalPersen: number,
                  hanyaDikenal: boolean },
  labaHarianTerakhir: number[],          // maks 7 (rate offline)
  umurStok: Record<string, number>,      // hari sejak kulakan terakhir
  eventAktif: { id: string, sisaHari: number } | null,
  utangPemasok: { jumlah: number, jatuhTempoHari: number } | null,
  targetSelesai: string[],
  pengaturan: { sfx: number, musik: boolean, gerak: string,
                tetanggaBaik: boolean },
}
```

Nama peminjam disimpan sebagai `namaId` ke daftar nama generik
terkurasi (§7.1), bukan teks bebas — hemat ukuran dan nol risiko teks
kasar. Yang tidak disimpan: posisi pembeli, keranjang setengah terisi.
Hari terputus di tengah dilanjutkan dari pagi hari yang sama dengan
stok/kas pagi utuh (seed hari sama = pembeli & harga sama, tidak bisa
dieksploitasi untuk mengulang promo). Autosave di batas aman: tutup
buku, sesudah kulakan/upgrade, `pagehide`/`visibilitychange` (fondasi
§4.2, dua slot IndexedDB + pointer).

Estimasi ukuran: JSON ±3–6 KB (stok 28 barang + piutang maks 60 baris
adalah bagian terbesar) — jauh di bawah cap 64 KB; gzip sinkronisasi
±1–2 KB. **UNVERIFIED** sampai diukur di prototipe (fondasi §11.6).
Yang disinkronkan = envelope persis ini; tidak ada data lain yang
meninggalkan perangkat.

Versi: `version` envelope naik per perubahan skema; migrasi berantai
fungsi murni + fixture per versi; save versi lebih baru ditolak jujur
(fondasi §4.2).

### 5.2 Anti-cheat: jujur, bukan benteng

Game lokal tanpa hadiah/leaderboard: mengedit save hanya menipu diri
sendiri. Tanpa obfuscation/checksum anti-cheat (checksum ekspor fondasi
§4.5 hanya deteksi korupsi). Validasi range saat load melindungi dari
korupsi. Copy UI tidak mengklaim skor terverifikasi. Utang dalam game
adalah mekanik fiktif tanpa bunga dan tanpa kaitan dengan layanan
keuangan nyata mana pun.

### 5.3 RNG deterministik

Satu PRNG seeded (mulberry32/sfc32, ±10 baris sendiri, tanpa
dependensi) dengan sub-seed per hari: `hash(seed, hariKe)`. Harga
grosir harian, pembeli, permintaan bon, pelunasan, dan event
deterministik dari seed — tes simulasi §6.4 dapat diulang persis, hari
terputus dilanjutkan identik. Tidak ada acak berhadiah; CSPRNG shell
tidak dipakai untuk ekonomi.

---

## 6. Teknis, budget, tes

### 6.1 Putusan teknis

**DOM + vanilla TypeScript + SVG/CSS**, tanpa engine (fondasi §7.1).
Rules ekonomi modul polos tanpa DOM (fondasi §7.2): harga grosir,
pembeli/basket, bon/pelunasan, kedaluwarsa, settle offline — teruji di
Node. Render membaca state. Logika timestep tetap 5 Hz (lebih tenang
daripada Warung Tycoon; pembeli bukan antrean refleks), render
`requestAnimationFrame` untuk animasi, HUD event-driven.

Ponytail: tanpa state-management/animation library (WAAPI + CSS),
tanpa BigNumber (ekonomi ≤±Rp100 M, `number` aman), tanpa Web Worker,
tanpa font baru untuk buku utang.

### 6.2 Budget ukuran & performa (Android low-end)

| Budget | Target |
|---|---|
| Chunk JS game (gzip) | ≤60 KB (fondasi §7.3), diukur dari build |
| Aset tambahan | 0 berkas gambar/audio; SVG kemasan inline di chunk |
| DOM bersamaan | maks 36 slot rak + 8 pembeli + panel aktif |
| Frame | 60 FPS target, p95 diukur; logika 5 Hz ±<1 ms |
| Alokasi per frame | nol steady state; pool label koin/struk |
| DPR | cap 2 (fondasi §3.2) |
| Load | chunk lazy hanya di halaman game |

Gerbang: CPU throttling 4×, audit overflow 390px, screenshot desktop +
mobile direview sebelum commit (aturan Aris). Perangkat sungguhan =
uji manual Aris, batas jujur fondasi §11.9.

### 6.3 Offline

Sesudah kunjungan pertama: HTML + chunk cache SW existing; main, save,
settle offline penuh tanpa jaringan. Sinkronisasi antre saat online
(fondasi §6.2). Pengecualian `/api/*` dari SW adalah prasyarat sprint
fondasi (fondasi §8.5), bukan sprint game ini.

### 6.4 Strategi tes

1. **Simulasi balancing seeded (Node)**: 60 hari game, seed tetap,
   kebijakan skrip (kulakan menutup 3 hari penjualan, harga acuan,
   bon sesuai kebijakan awal, beli upgrade termurah) — asersi: laba
   bersih rata-rata hari 1–7 dalam Rp80–240 rb; upgrade pertama
   terjangkau ≤ hari 4; tahap 2 tercapai hari 25–60; piutang tidak
   pernah melebihi 25% modal kerja pada kebijakan sehat; kas tidak
   pernah terkunci tanpa jalur pemulihan §3.10.
2. **Tes ekonomi satuan**: margin tabel §3.2 konsisten, reputasi harga
   monoton terhadap harga penarik, bon macet tidak melebihi nilai
   piutang, kedaluwarsa hanya barang segar, settle offline cap ganda
   dan stok tidak negatif, elapsed negatif → 0.
3. **Tes save**: round-trip, migrasi fixture, slot korup → cadangan,
   versi lebih baru ditolak, ukuran save "maksimal" sintetis (28
   barang, 60 piutang, semua upgrade) < 64 KB.
4. **Determinisme**: seed sama → harga/pembeli/event hari sama.
5. **Gerbang UI sprint**: build, overflow 390px nol, screenshot
   desktop + mobile (rak terbaca, label harga tidak terpotong, bilah
   tab dalam jangkauan jempol), pencarian posisi-0, nol tautan mati,
   sensus existing hijau.

---

## 7. Konten, lisensi, sumber

### 7.1 Konten yang dikurasi sendiri

28 barang generik + harga acuan, 4 pemasok, 5 arketipe pembeli,
±80 nama tetangga generik Indonesia untuk buku utang (nama panggilan
umum, tanpa meniru orang nyata), 12 event §3.7, 20 target berjenjang,
string UI Bahasa Indonesia, SVG kemasan/rak/pembeli. Semua kurasi
sendiri; tanpa merek barang, nama waralaba, atau aset game lain.

### 7.2 Lisensi

Konten orisinal proyek; font OFL self-hosted existing; SFX sintesis
sendiri; tanpa aset pihak ketiga v1 sehingga tanpa notice baru. Aset
luar kelak hanya lisensi bersih + notice tertaut (pola existing).

### 7.3 Sumber & jangkar (diakses 15 Des 2026)

- Margin & modal kelontong: margin kotor 8–15% (sembako 5–8%,
  harian 8–12%, impulsif 15–25%), modal rumahan Rp30–80 jt skala
  penuh / Rp5–10 jt skala teras, piutang ≤15% modal kerja
  (eranyadigital.com/id/blog/modal-usaha-toko-kelontong/;
  labamu.co.id/article/toko-kelontong-pengertian-jenis-asal-usul-dan-tips-berbisnis/;
  cermati.com/artikel/amp/modal-usaha-sembako;
  bundausaha.my.id/2026/11/modal-warung-kelontong-kecil-di-rumah.html).
  Angka-angka itu estimasi kisaran dari artikel usaha, **bukan data
  resmi** — dipakai hanya sebagai jangkar rasa, dan margin game
  dinyatakan dilebihkan di §3.
- Referensi balancing idle/tycoon: kurva 1,15× per unit generator,
  offline 50% ber-cap, prestige pengali permanen
  (gamebuilderagent.com/guides/idle-clicker-game-maker;
  memetycoon.com/articles/how-meme-tycoon-balance-works/) — panduan
  praktik sebagai pembanding, disesuaikan menjadi ±2,4× per tingkat
  upgrade bermakna.
- Volume pencarian keyword: **UNVERIFIED**. Harga kulakan/eceran game:
  karangan balancing berjangkar margin di atas. Ukuran save/chunk
  nyata: **UNVERIFIED** sampai prototipe.

---

## 8. Risiko, pertanyaan terbuka, estimasi sprint

### 8.1 Risiko

1. **Terasa seperti spreadsheet** — mitigasi: rak visual yang menyusut/
   terisi, pembeli berwajah, cap LUNAS, kartu pagi Kabar Kampung.
   Angka selalu menempel pada benda di layar.
2. **Margin tipis terasa menghukum** — mitigasi: margin game dilebihkan
   dan dinyatakan, label reputasi harga selalu terlihat, saran harga
   acuan tidak pernah disembunyikan.
3. **Buku utang terasa mengajari utang** — mitigasi: tanpa bunga/denda,
   nada kampung yang hangat, mode Tetangga Baik, bantuan menyatakan
   ini fiksi dan bon sehat adalah yang terbatas. Nada ini perlu
   persetujuan Aris (§8.2).
4. **Ekonomi stok macet** (pemain mengunci semua kas di stok) —
   mitigasi: peringatan kas tersisa di layar kulakan, obral stok mati,
   tempo pemasok, simulasi seeded §6.4.
5. **Scope creep katalog/event** — ponytail: 28 barang/12 event v1
   dikunci; tambahan delta sesudah live terukur.

### 8.2 Pertanyaan untuk Aris

1. Nada buku utang: bon kampung tanpa bunga seperti di konsep ini
   disetujui, atau perlu dilunakkan lagi (mis. diganti "catatan
   tetangga" tanpa kata utang di UI utama)?
2. Margin game dilebihkan dari nyata (±18% vs 8–15%) dan dinyatakan
   terbuka — disetujui, atau Aris ingin margin serealistis mungkin
   meski progresi lebih lambat?
3. Barang rokok: **sengaja tidak dimasukkan** katalog v1 (margin nyata
   tipis 2–5% dan isu usia/kesehatan) — konfirmasi pengecualian ini
   permanen untuk kategori game semua-umur.
4. Cap offline ganda §3.8 (≤3× laba harian) disetujui, sama seperti
   Warung Tycoon?
5. Urutan build: Toko Kelontong sesudah Warung Tycoon membuktikan pola
   tycoon (rekomendasi), atau Aris ingin kelontong lebih dulu karena
   ritmenya lebih tenang?

### 8.3 Estimasi sprint build

Satu sprint tool ekspansi tipikal = 1 unit commit. Toko Kelontong
diperkirakan **4 sprint** bila dibangun pertama, **3 sprint** bila
sesudah Warung Tycoon (shell ekonomi, settle offline, kartu laporan,
dan pola tes simulasi diwarisi):

1. **Rules + simulasi** (harga grosir, pembeli, bon, kedaluwarsa,
   settle offline, tes seeded).
2. **Panggung rak + kulakan** (rak/gudang, layar pemasok, pembeli,
   struk, HUD) + screenshot gate.
3. **Meta** (buku utang penuh, harga/reputasi, upgrade/rekrut, tahap,
   target, sambutan offline, kartu skor) + SEO/registry.
4. **Polish + balancing** (juice cap LUNAS, SFX, aksesibilitas, tuning
   dari simulasi + main manual, gerbang penuh) — sprint ini menyusut
   bila pola Warung Tycoon sudah terbukti.

Estimasi relatif terhadap sprint tool existing, bukan janji tanggal.
