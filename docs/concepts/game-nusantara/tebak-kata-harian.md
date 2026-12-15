# Tebak Kata Harian — Konsep Deep (Game Nusantara #8)

Tanggal konsep: 15 Desember 2026. Status: **konsep saja** — tidak ada kode,
tidak ada perubahan situs, tidak ada commit dari dokumen ini. Mengikat:
[fondasi.md](fondasi.md) yang disetujui Aris 15 Des 2026 (local-first
IndexedDB, login kode sinkronisasi opsional hanya untuk sync save, cap save
64 KB/game, shell bersama, gelombang-1 tanpa engine, seed harian = tanggal
WIB per D-5, kategori ke-19 Game Nusantara, game di `/tools/<slug>/`) dan
[README.md](README.md). Skill yang dirutekan: `puzzle`, `game-feel`,
`game-ui-ux`, `input-systems`, `save-systems`, `procedural-gen`,
`audio-design`, `game-performance-optimization`, `impeccable`, `ponytail`.
Flag `SOURCE.md` dihormati: self-host saja, tanpa CDN; aturan Aris menang.

**Merek dagang:** nama, copy, dan keyword SEO dokumen ini generik Bahasa
Indonesia. Tidak memakai nama/branding waralaba kata harian mana pun, tidak
meniru skema warna/papan khas merek tertentu, tidak menyalin daftar kata
kompetitor. Mekanik "tebak kata dengan petunjuk huruf" adalah genre umum;
presentasi, warna, simbol, dan daftar kata adalah milik kita.

**Cek slug:** `grep -RInE "tebak-kata-harian|ular-klasik|balok-susun" src/`
pada 15 Des 2026 menghasilkan 0 hasil; repo-wide (di luar
node_modules/dist/.git) hanya baris tabel di
`docs/concepts/game-nusantara/README.md`. Slug `tebak-kata-harian` bebas.

Angka volume pencarian, ukuran bundle hasil build, dan jumlah kata hasil
ekspansi kamus di dokumen ini **UNVERIFIED** sampai diukur pada sprint build;
tidak ada angka yang dikarang sebagai fakta.

---

## 1. Identitas

| Field | Nilai |
|---|---|
| Slug / URL | `tebak-kata-harian` → `/tools/tebak-kata-harian/` |
| Nama tampil (H1) | Tebak Kata Harian |
| Genre registry | `game.genre: 'kata'`, pemain 1, `simpan: 'cloud-opsional'`, `offline: true`, kontrol `['sentuh','keyboard','mouse']` |
| Durasi sesi | 2–5 menit untuk kata harian; latihan bebas 1–3 menit per kata |
| `durasiMenit` registry | `[2, 5]` |
| Compiler | `js` (DOM + vanilla TypeScript, tanpa engine, tanpa wasm) |
| Gradien usulan | Keluarga merah-bata/amber kategori, mis. `#9a3412 → #b45309` — wajib audit tabrakan dua arah saat sprint, status UNVERIFIED |
| Glyph usulan | Lima ubin huruf dalam satu baris, ubin tengah terangkat/berwarna terang (SVG buatan sendiri di `glyphs.ts`) |

Hook satu kalimat: *satu kata Bahasa Indonesia yang sama untuk semua pemain
setiap hari (tengah malam WIB), enam kesempatan, dan kartu hasil tanpa
spoiler untuk dibagikan ke grup.*

### 1.1 SEO

- **seoTitle:** `Tebak Kata Harian — Game Tebak Kata Bahasa Indonesia`
- **H1:** `Tebak Kata Harian`
- **Meta description (usulan):** "Main tebak kata harian Bahasa Indonesia:
  satu kata 5 huruf yang sama untuk semua pemain setiap hari, 6 kesempatan,
  petunjuk huruf tepat/geser/absen. Gratis, tanpa daftar, progres tersimpan
  di perangkatmu dan bisa disinkronkan bila kamu mau."
- **keywords = tags (identik, pola existing):** `tebak kata harian`,
  `game tebak kata`, `tebak kata bahasa indonesia`, `permainan kata harian`,
  `tebak kata 5 huruf`, `game kata online gratis`, `latihan kosakata`,
  `tebak kata tanpa daftar`. Volume pencarian tiap frasa UNVERIFIED.
- **Label jujur:** halaman menyatakan kata hari ini ditentukan di perangkat
  dari tanggal WIB (tanpa server), daftar kata kurasi free-toolkits, dan
  progres lokal; tidak mengklaim kata resmi dari lembaga bahasa mana pun,
  tidak mengklaim papan peringkat.
- Layout mengikuti aturan Aris: deskripsi singkat di atas workspace (papan +
  keyboard), detail penuh (cara main, aturan huruf ganda, FAQ, asal daftar
  kata) di bawah workspace. FAQ tampil = schema FAQPage = registry, 5 butir.

### 1.2 FAQ (5, tampil = schema = registry)

1. **Kata hari ini sama untuk semua orang?** Ya. Kata ditentukan dari
   tanggal WIB (UTC+7) di perangkatmu sendiri, tanpa server, jadi semua
   pemain yang membuka halaman pada tanggal WIB yang sama mendapat kata
   yang sama. Kata baru muncul pukul 00.00 WIB (01.00 WITA, 02.00 WIT).
2. **Apa arti warna petunjuknya?** Hijau daun + tanda ✓ berarti huruf tepat
   di posisinya. Oranye kunyit + tanda ◐ berarti huruf ada di kata jawaban
   tetapi posisinya bergeser. Abu + tanda ✕ berarti huruf tidak ada (atau
   jatah kemunculannya sudah habis oleh tebakanmu — lihat aturan huruf
   ganda di halaman ini).
3. **Kenapa tebakanku ditolak "kata tidak dikenal"?** Tebakan harus kata
   Bahasa Indonesia 5 huruf dari daftar kata permainan ini. Nama orang,
   singkatan, dan kata berimbuhan yang tidak lazim tidak diterima. Daftar
   tebakan jauh lebih luas daripada daftar jawaban, tetapi tidak seluas
   kamus lengkap — kata yang sangat langka bisa saja belum ada.
4. **Apakah progresku tersimpan?** Streak dan statistik tersimpan di
   perangkat ini (IndexedDB) dan tetap ada tanpa akun, termasuk offline
   sesudah kunjungan pertama. Bila kamu membuat kode sinkronisasi,
   progres yang sama bisa dibawa ke browser/perangkat lain; tanpa itu,
   menghapus data browser akan menghapus progres.
5. **Bisa main lebih dari sekali sehari?** Kata harian hanya satu per hari
   dan hanya hasil hari itu yang mengubah streak. Mode Latihan memberi kata
   acak tanpa batas untuk berlatih, dan Arsip membuka kata hari-hari
   sebelumnya — keduanya tidak mengubah streak harian.

### 1.3 Internal linking

Keluar (dua arah, pola `CROSS_LINKS`, nol tautan mati): `typing-test`
(kecepatan mengetik kata Indonesia), `keterbacaan-teks` (kosakata teks),
`spin-wheel`/`bingo-generator` (permainan kelas, Kategori 17), dan sesama
Game Nusantara gelombang-1 (`ular-klasik`, `balok-susun`, kelak `congklak`)
+ hub `/kategori/game-nusantara/`. Slug existing terverifikasi ada di
`src/content/tools/` pada 15 Des 2026 (`typing-test.json`,
`keterbacaan-teks.json`, `spin-wheel.json`, `bingo-generator.json`).
Pencarian palet + search.wasm wajib menempatkan halaman ini di posisi 0
untuk kueri representatif "tebak kata harian" pada gerbang sprint.

---

## 2. Core loop

### 2.1 Enam puluh detik pertama

1. Halaman terbuka langsung ke papan kosong 6×5 + keyboard virtual; tidak
   ada layar judul yang menghalangi. Di atas papan satu baris status:
   "Kata hari ini · Selasa, 15 Des 2026 (WIB) · Hari ke-N" + tombol
   Bantuan (?), Statistik, Pengaturan.
2. Pemain pertama kali melihat contoh mini 1 baris di panel bantuan yang
   terbuka otomatis **hanya pada kunjungan pertama** (flag lokal), dengan
   tiga ubin contoh ✓/◐/✕ dan satu kalimat aturan. Tutup = langsung main.
3. Ketik huruf (keyboard fisik atau virtual): ubin terisi dengan animasi
   pop kecil. Enter/Kirim: baris berbalik (flip) berurutan kiri→kanan,
   tiap ubin mendarat dengan warna + simbol + bunyi nada berbeda.
4. Keyboard virtual ikut berwarna, sehingga tebakan kedua sudah terinformasi
   tanpa pemain membaca aturan apa pun lagi. Target: tebakan pertama
   terkirim <60 detik dari halaman terbuka untuk pemain baru.

### 2.2 Loop sesi & progresi

- **Loop harian:** baca petunjuk → susun tebakan berikutnya yang memakai
  informasi maksimum → menang (kata ketebak ≤6) atau kalah (6 habis, kata
  jawaban ditampilkan) → kartu hasil + tombol bagikan → statistik/streak
  diperbarui → hitung mundur kata berikutnya.
- **Progresi jangka panjang** bukan level, melainkan: streak menang
  beruntun, distribusi jumlah tebakan, dan kebiasaan harian. Tidak ada
  mata uang, tidak ada unlock mekanik; mode Latihan dan Arsip terbuka sejak
  awal (login tidak membuka apa pun, sesuai fondasi).
- **Tujuan:** menang dengan tebakan sesedikit mungkin; tujuan sosialnya
  membandingkan grid tanpa spoiler.
- **Kurva kesulitan:** kesulitan berfluktuasi per kata (kata berhuruf ganda
  dan bervokal sedikit lebih sulit), bukan naik monoton. Dikendalikan di
  kurasi: daftar jawaban hanya kata yang dikenal luas (§3.5), dan urutan
  kata diacak per siklus sehingga tidak ada "minggu mudah/sulit" yang
  dirancang. Mode Ketat opsional (§3.4) adalah tuas kesulitan pemain.
- **Win state:** baris tebakan = kata jawaban. **Lose state:** 6 tebakan
  habis; jawaban ditampilkan dengan definisi singkat buatan sendiri bila
  tersedia di dataset (§7), tanpa mengutip definisi kamus pihak ketiga.

---

## 3. Mekanik mendalam

### 3.1 Format papan: 5 huruf, 6 tebakan

Keputusan: **kata 5 huruf, 6 kesempatan.** Alasan: (a) kosakata Indonesia
5 huruf yang dikenal luas cukup besar untuk daftar jawaban bertahun-tahun
(§3.5; jumlah persis UNVERIFIED sampai kurasi dihitung); (b) 6 tebakan
memberi ruang 1–2 tebakan "pemanasan" penjelajah vokal lalu deduksi, sesi
tetap 2–5 menit; (c) papan 5 kolom muat nyaman di ponsel 360px dengan ubin
≥52px. Alternatif 6 huruf ditolak untuk v1: kata 6 huruf Indonesia banyak
yang berimbuhan (ber-, ter-, me-…) sehingga jawaban terasa seperti bentuk
turunan, dan kolam kata dasar yang dikenal luas menyusut. Ini keputusan
desain yang bisa diarahkan ulang Aris (§9) — mengubah panjang kata sesudah
rilis berarti dataset + seed baru, jadi diputuskan sebelum build.

### 3.2 Seed harian deterministik (WIB, tanpa server)

- **Tanggal permainan** = tanggal kalender WIB saat ini, dihitung dari
  epoch ms perangkat: `wibMs = Date.now() + 7*3600_000`, lalu ambil
  komponen UTC dari `wibMs`. Zona waktu perangkat tidak berpengaruh; hanya
  jam perangkat yang dipercaya (lihat §3.8).
- **Nomor hari** `dayIndex` = selisih hari antara tanggal WIB dan epoch
  tetap `2027-01-01` (Hari ke-1 = 1 Jan 2027 WIB). Epoch tetap, bukan
  tanggal rilis aktual: bila rilis bergeser, nomor hari tetap konsisten
  untuk semua pemain dan arsip. Bila rilis sebelum epoch (tidak direncanakan),
  `dayIndex` negatif ditangani modulo positif dan ditampilkan sebagai
  "Hari ke-…" dari epoch yang sama — tidak ada cabang khusus.
- **Pemetaan hari → jawaban: dek teracak per siklus** (bukan hash modulo,
  yang bisa mengulang kata yang sama dua hari beruntun dan mengulang kata
  sebelum kolam habis):
  - `N` = panjang daftar jawaban; `cycle = floor(dayIndex / N)`,
    `pos = dayIndex mod N`.
  - Permutasi siklus dibangkitkan Fisher–Yates dengan RNG mulberry32 yang
    di-seed `splitmix32(cycle XOR 0x544B4831)` ("TKH1"). Menghitung permutasi
    N≈1.500 di klien adalah pekerjaan <1 ms (UNVERIFIED sampai diprobe;
    gerbang sprint mengukurnya).
  - Jaminan: tidak ada kata berulang dalam satu siklus (≥2 tahun pada target
    minimum §3.5). Batas siklus: bila kata pertama siklus baru = kata
    terakhir siklus sebelumnya, tukar posisi 0 dan 1 (deterministik, diuji).
  - **Versi dataset mengunci pemetaan.** Daftar jawaban beku per versi;
    mengubah urutan/isi daftar mengubah kata hari-hari mendatang. Aturan:
    daftar jawaban tidak pernah diurut ulang/dikurangi dalam satu versi;
    penambahan hanya lewat versi dataset baru yang berlaku mulai siklus
    berikutnya, dicatat di changelog halaman. Arsip hari lampau selalu
    dihitung dengan versi yang berlaku pada tanggal itu (tabel versi→tanggal
    mulai disimpan di kode, kecil).
- Semua pemain pada tanggal WIB sama → `dayIndex` sama → kata sama, murni
  dari aritmetika lokal. Tidak ada fetch, tidak ada server, bekerja offline.

### 3.3 Aturan petunjuk huruf (persis, termasuk huruf ganda)

Untuk tebakan `G` dan jawaban `A` (keduanya 5 huruf a–z huruf kecil),
status tiap posisi ∈ {`tepat`, `geser`, `absen`} dihitung **dua lintasan**:

1. **Lintasan tepat:** untuk i=0..4, bila `G[i] == A[i]` → `tepat`, dan
   huruf `A[i]` itu *terpakai* (tidak masuk jatah lintasan kedua).
2. **Jatah sisa:** hitung frekuensi huruf jawaban pada posisi yang tidak
   tepat. **Lintasan geser:** untuk i=0..4 yang belum tepat, dari kiri ke
   kanan: bila jatah `G[i]` > 0 → `geser` dan jatah berkurang 1; selain itu
   → `absen`.

Konsekuensi yang dinyatakan terbuka di bantuan (sumber kebingungan klasik):
huruf yang muncul dua kali di tebakan tetapi sekali di jawaban hanya
mendapat satu petunjuk non-absen; kemunculan ekstra berstatus `absen`
meskipun hurufnya "ada". Urutan kiri-ke-kanan pada lintasan geser adalah
bagian dari aturan, bukan detail implementasi.

**Vektor uji wajib** (string sintetis, bukan kata kamus — rules diuji tanpa
dataset):

| Jawaban | Tebakan | Hasil |
|---|---|---|
| `aabbc` | `aaabb` | tepat, tepat, absen, tepat, geser |
| `kapal` | `alala` | geser, geser, geser, absen, absen |
| `makan` | `mamma` | tepat, tepat, absen, absen, geser |
| `senin` | `ninis` | geser, geser, tepat, absen, geser |
| `rumah` | `rumah` | tepat ×5 (menang) |

Vektor `senin`/`ninis` adalah contoh jebakan intuisi: tepat hanya posisi 2
(n=n); jatah sisa {s,e,i,n}; lintasan geser kiri-ke-kanan memberi n→geser
(jatah n habis), i→geser (jatah i habis), lalu n dan s berikutnya absen.
Sprint wajib menggenerate tabel ini dari kode rules dan mencocokkannya,
bukan menyalin dokumen — vektor dihitung dari algoritma, bukan intuisi.

**Agregasi keyboard:** status huruf di keyboard = status terbaik yang
pernah diterima huruf itu, dengan presedensi `tepat > geser > absen`, dan
tidak pernah turun. Dalam satu tebakan, huruf yang mendapat `tepat` di satu
posisi dan `absen` di posisi lain tampil `tepat` di keyboard.

**Validasi tebakan:** panjang 5, a–z, dan ada di daftar tebakan (§3.5).
Tebakan tidak dikenal ditolak dengan goyang baris + pesan "Kata tidak ada
di daftar permainan ini" dan **tidak menghabiskan kesempatan**. Tebakan
yang sama persis diulang diperbolehkan (pemain boleh membuang giliran
sadar) tetapi diberi peringatan inline "Kata ini sudah kamu tebak".

### 3.4 Mode Ketat (opsional, default mati)

Toggle di pengaturan, hanya bisa diubah sebelum tebakan pertama hari itu
(dikunci sesudahnya agar statistik jujur; statusnya dicatat di kartu hasil
sebagai "Mode Ketat"). Aturan: tebakan berikutnya wajib (a) mempertahankan
huruf `tepat` di posisinya, (b) memakai setiap huruf yang berstatus `geser`
minimal sebanyak jatah yang terbukti. Pelanggaran ditolak dengan pesan
spesifik ("Huruf ke-3 harus tetap A"), tidak menghabiskan kesempatan.
Statistik tidak dipisah per mode di v1 (kartu hasil yang membedakan);
pemisahan statistik = pertanyaan terbuka §9.

### 3.5 Daftar kata: sumber, lisensi, kurasi (keputusan terbesar)

Dua daftar dengan syarat berbeda:

| Daftar | Isi | Target ukuran | Syarat |
|---|---|---|---|
| **Jawaban** | Kata yang bisa jadi kata harian | Minimum rilis 730 (2 tahun tanpa ulang); target 1.200–1.800 | Dikenal luas, netral, tanpa nama diri |
| **Tebakan** | Kata yang diterima sebagai tebakan (superset jawaban) | 6.000–10.000 (UNVERIFIED sampai ekspansi dihitung) | Luas agar tebakan sah tidak frustrasi ditolak |

#### 3.5.1 Temuan lisensi (riset 15 Des 2026, sumber dikutip)

1. **KBBI (Badan Pengembangan dan Pembinaan Bahasa) — TIDAK dipakai sebagai
   sumber bulk.** Isi KBBI adalah hak cipta Badan Bahasa; cermin tidak resmi
   (kbbi.web.id) menyatakan database-nya hak cipta Badan Pengembangan dan
   Pembinaan Bahasa, Kemdikbud, dan merujuk ke situs resmi
   kbbi.kemdikbud.go.id. Paket data turunan KBBI di ekosistem (mis.
   kbbi-api) memperingatkan data sepenuhnya milik Badan Bahasa dan
   penggunaan komersial dilarang di bawah UU No. 28/2014 tentang Hak Cipta.
   Tidak ditemukan lisensi terbuka resmi untuk mengunduh/mendistribusikan
   ulang daftar lema KBBI. Apakah daftar kata semata (tanpa definisi)
   dilindungi sebagai kompilasi di hukum Indonesia: **UNVERIFIED** secara
   hukum — dan fondasi kita tidak berjudi di wilayah abu-abu. KBBI boleh
   dipakai manusia sebagai *rujukan pengecekan* ejaan satu kata (fakta),
   bukan disalin massal, bukan definisinya dikutip.
2. **hunspell-id (`id_ID.dic` + `id_ID.aff`, proyek shuLhan/hunspell-id,
   juga di LibreOffice dictionaries) — copyleft terkelola, kandidat daftar
   tebakan.** Lisensi dinyatakan proyek: LGPL versi 3 atau sesudahnya
   dengan pengecualian OpenSSL (header SPDX di berkas affix menyebut
   LGPL-3.0-only — ketidaksesuaian kecil yang dicatat apa adanya; ambil
   pembacaan paling ketat: LGPL-3.0). Sejarahnya: daftar kata 2004
   disumbangkan beberapa kontributor, versi 2.0 pengerjaan ulang; berkas
   .dic pernah diperiksa terhadap lema KBBI edisi 3 (fakta sejarah proyek,
   bukan salinan definisi). Konsekuensi memakai: berkas dataset turunan
   disimpan **terpisah** dari kode game, disertai teks lisensi + atribusi,
   modifikasi dataset dibagikan dengan lisensi sama, dan notice tertaut di
   halaman (pola notice Fase 6). Ini "managed copyleft" yang sudah
   didelegasikan Aris untuk konsep yang memerlukannya. Apakah LGPL atas
   berkas data menular ke kode yang hanya membacanya: diperlakukan sebagai
   tidak, dengan pemisahan berkas yang tegas — penilaian hukum final
   UNVERIFIED, dicatat sebagai risiko §8.
3. **Wikikamus (id.wiktionary.org) — CC BY-SA 4.0** (atau GFDL): bisa
   dipakai dengan atribusi + share-alike atas dataset turunan. Kualitas
   cakupan kata 5 huruf dan kebersihan entri (nama diri, bentuk turunan,
   bahasa daerah) UNVERIFIED; share-alike-nya setara beban hunspell-id
   tanpa keuntungan affix-expansion. Cadangan, bukan pilihan utama.
4. **wordfreq (data CC BY-SA 4.0, kode Apache-2.0)** — daftar frekuensi
   termasuk Bahasa Indonesia. Berguna sebagai sinyal "kata ini umum?",
   tetapi memilih/mengurutkan jawaban berdasarkan datanya membuat daftar
   jawaban turunan CC BY-SA. **Keputusan: tidak dipakai untuk memilih atau
   mengurutkan daftar jawaban** agar daftar jawaban bersih milik kita;
   penilaian keumuman dilakukan editor manusia (§3.5.2). Boleh dipakai
   sebagai alat riset internal sesaat? Ditolak juga — garisnya sengaja
   tegas agar provenans dataset bisa dinyatakan satu kalimat jujur.
5. **Preseden internal:** `src/data/kata-typing.json` — 324 kata kurasi
   tangan free-toolkits, provenans + lisensi bersih tercatat di berkas,
   "kata umum bukan milik siapa pun; pilihan dan susunan daftar karya asli".
   Metode yang sama diperluas untuk daftar jawaban.

#### 3.5.2 Putusan & metode kurasi

- **Daftar jawaban: kurasi tangan sendiri** (bersih, tanpa lisensi pihak
  ketiga). Benih awal dari kata 5 huruf di `kata-typing.json` yang lolos
  saringan, diperluas editor dari pengetahuan bahasa Indonesia sehari-hari
  per ranah (rumah, makanan, alam, tubuh, kerja, sekolah, kota/desa,
  perasaan, sifat, kata kerja umum…). Setiap kata dinilai editor:
  keakraban 1–3 (3 = hampir semua penutur dewasa tahu), hanya nilai ≥2
  yang masuk; target mayoritas nilai 3.
- **Daftar tebakan: turunan hunspell-id** — ekspansi affix `id_ID.aff`
  atas `id_ID.dic`, disaring ke pola `^[a-z]{5}$`, didedupe, lalu saringan
  §3.5.3. Berkas hasil adalah dataset LGPL terpisah dengan notice.
  Alternatif bila Aris menolak copyleft data: daftar tebakan juga kurasi
  tangan diperluas (target turun ke ±3.000–4.000, risiko penolakan kata
  sah naik — dinyatakan jujur di FAQ). Ini pertanyaan terbuka §9 dengan
  rekomendasi hunspell-id.
- **Jawaban ⊆ tebakan** ditegakkan tes: setiap kata jawaban yang tidak ada
  di hasil ekspansi ditambahkan manual ke daftar tebakan (penambahan
  tercatat sebagai modifikasi dataset LGPL).
- **Ukuran berkas:** 10.000 kata × 6 byte ≈ 60 KB mentah; terkompresi
  gzip/brotli diperkirakan 25–40 KB — UNVERIFIED sampai diprobe. Dataset
  di-lazy-load saat halaman game dibuka (bukan beranda/katalog), di luar
  budget chunk JS fondasi (≤60 KB gzip) tetapi dengan budget dataset
  sendiri ≤48 KB terkompresi; pelanggaran = keputusan eksplisit.

#### 3.5.3 Saringan konten (kedua daftar, lebih ketat untuk jawaban)

Dikeluarkan: nama diri/orang/tempat/merek; singkatan/akronim; kata
berhuruf selain a–z (tanda hubung, apostrof, diakritik — ejaan lama
"oe/dj/tj" dikeluarkan); kata arkais/sastra langka (untuk jawaban;
tebakan boleh lebih longgar); kata kasar, umpatan, slur, istilah seksual
eksplisit, dan kata yang menyinggung kelompok mana pun; istilah keagamaan
yang sensitif sebagai *jawaban* (kata umum seperti "doa"-turunan 5 huruf
yang netral dinilai kasus per kasus editor); kata serapan yang belum lazim
ejaannya; bentuk reduplikasi; kata yang ejaannya punya varian sama kuat
(membingungkan pemain). Kata homograf umum (mis. "bisa") boleh.
Blocklist kata menyinggung disusun editor sendiri (bukan menyalin daftar
kompetitor) dan dijalankan sebagai tes atas kedua daftar.

**Alur kurasi:** (1) editor menyusun kandidat per ranah → (2) saringan
programatik (pola, dedupe, blocklist, subset) → (3) peninjau kedua membaca
seluruh daftar jawaban kata demi kata (gerbang manusia, dicatat tanggal +
peninjau di meta dataset seperti `kata-typing.json`) → (4) bekukan sebagai
`src/data/tebak-kata-jawaban.json` + `tebak-kata-tebakan.json` dengan meta
provenans/lisensi → (5) tes dataset hijau (§6.3). Kata yang terasa janggal
diganti Aris saat review, tanpa mengubah format.

### 3.6 Latihan & Arsip

- **Latihan:** kata acak tanpa batas dari daftar jawaban, dipilih CSPRNG
  (`crypto.getRandomValues`, pola acak existing) saat sesi latihan dimulai;
  hasil tidak menyentuh streak/statistik harian (penghitung latihan
  terpisah: dimainkan/menang). Label "Latihan" selalu tampil agar tidak
  tertukar dengan kata harian; kartu bagikan latihan dilabeli latihan.
- **Arsip:** tanggal WIB sebelum hari ini bisa dimainkan (pemilih tanggal,
  tanpa batas mundur selain epoch; tanggal masa depan tidak ditawarkan
  UI). Hasil arsip tidak mengubah streak dan tidak masuk distribusi
  harian; penghitung arsip terpisah. Alasan membuka arsip: seed memang
  deterministik dan bisa dihitung siapa pun (§3.8), jadi menutup arsip
  hanya menghukum pemain jujur; streak tetap hanya dari permainan pada
  harinya.
- Perpindahan mode tidak menghapus papan harian yang sedang berjalan;
  state tiap mode disimpan terpisah (§5).

### 3.7 Streak & statistik

- **Streak menang:** menang pada tanggal WIB D menaikkan streak bila
  kemarin (D−1) juga menang; menang sesudah jeda/kalah memulai streak = 1;
  kalah atau melewatkan satu hari penuh memutus streak (dihitung malas saat
  halaman dibuka: bila tanggal menang terakhir < kemarin, streak tampil 0).
  Tidak ada "pembeku streak" berbayar/gratis di v1 — tanpa monetisasi,
  pembeku hanya mengaburkan makna angka.
- **Statistik harian:** dimainkan, menang, % menang, streak saat ini,
  streak terpanjang, distribusi menang dalam 1–6 tebakan + kalah (X),
  tanggal terakhir dimainkan. Ditampilkan sebagai panel dengan batang
  distribusi beranimasi; angka tidak pernah dikirim ke server kecuali blob
  save tersinkron atas pilihan pemain.
- Hasil hari yang sama tidak bisa dimainkan ulang: sesudah selesai, papan
  terkunci menampilkan hasil + hitung mundur; mengubah jam perangkat tidak
  membuka ulang hari yang sudah tercatat selesai di save (tanggal selesai
  disimpan; §3.8).

### 3.8 Anti-spoiler, anti-curang, tepi zona waktu (jujur)

- **Jawaban dapat diturunkan di klien.** Daftar jawaban dan algoritma seed
  ada di perangkat; pemain yang membuka devtools bisa mengetahui kata hari
  ini dan hari mendatang. Ini dinyatakan apa adanya di dokumen dan tidak
  ditutupi obfuskasi yang diklaim sebagai keamanan. Diterima karena: tidak
  ada hadiah, tidak ada leaderboard global, tidak ada ekonomi — fondasi
  memang tanpa otoritas server (§10 fondasi). Spoiler sosial (teman
  membocorkan kata) di luar kendali teknis; kartu bagikan dirancang tanpa
  huruf agar berbagi tidak membocorkan.
- **Manipulasi jam perangkat:** memajukan jam = melihat kata "besok" lebih
  awal; memundurkan jam = memainkan arsip. Keduanya tidak merusak save
  orang lain dan tidak memberi keuntungan kompetitif; streak dilindungi
  seperlunya oleh catatan tanggal selesai (§3.7) tetapi pemain yang
  sengaja memanipulasi jam + menghapus save bisa mengarang streak lokal —
  diterima sebagai sifat game kasual lokal, sama seperti pola fondasi §4.4.
- **Tepi zona waktu:** pemain WITA/WIT mendapat kata baru pukul 01.00/02.00
  waktu lokal mereka (konsekuensi D-5 yang disengaja: satu kata untuk
  Indonesia). Pemain di luar Indonesia mengikuti WIB juga; UI menampilkan
  tanggal WIB permainan + hitung mundur ke 00.00 WIB agar tidak ada
  kebingungan "kenapa katanya belum ganti". Jam perangkat yang salah
  (bukan zona waktunya) menghasilkan tanggal permainan yang salah — UI
  menampilkan tanggal yang dipakai sehingga pemain bisa menyadari.
- **Pergantian hari saat bermain:** bila tengah malam WIB lewat di tengah
  permainan, papan yang sedang berjalan tetap kata tanggal mulai (tidak
  ditukar di tengah), banner "Kata baru sudah tersedia" muncul, dan hasil
  dicatat untuk tanggal mulai. Tombol "Main kata hari ini" memulai papan
  baru sesudahnya.

### 3.9 Kartu bagikan (tanpa spoiler, desain sendiri)

Teks siap salin/WhatsApp (pola ekspor existing) + kartu PNG 1200×630 shell:

```
Tebak Kata Harian #214 — 4/6
🟢🟠⚪⚪🟢
⚪🟢🟠⚪⚪
🟢🟢⚪🟠⚪
🟢🟢🟢🟢🟢
arc.ai.id/tools/tebak-kata-harian/
```

Simbol kita: 🟢 tepat, 🟠 geser, ⚪ absen — dipilih berbeda dari skema
kotak hijau/kuning waralaba mana pun, dan legenda satu baris disertakan
pada salinan pertama kali? Tidak: legenda membuat teks panjang; halaman
tujuan menjelaskan. Mode Ketat menambahkan "· Mode Ketat"; kalah menulis
`X/6`; arsip/latihan dilabeli dan tidak memakai nomor hari harian secara
menyesatkan (arsip memakai nomor harinya + label "Arsip"). Tidak ada huruf
tebakan/jawaban di teks maupun PNG.

---

## 4. UX konsep

### 4.1 Tata letak

- **Ponsel (utama):** kolom tunggal — baris status, papan 6×5 (ubin
  fleksibel ±56–64px di lebar 360–430px), pesan inline, keyboard virtual
  3 baris QWERTY di bawah dalam jangkauan ibu jari. Tombol Kirim dan Hapus
  adalah tombol lebar di baris bawah keyboard (≥52px tinggi), bukan tombol
  kecil menyempil. Mode (Harian/Latihan/Arsip) sebagai chip di atas papan.
- **Desktop:** papan di tengah (ubin ±64px), panel samping kanan berisi
  statistik ringkas + cara main singkat; keyboard fisik aktif, keyboard
  virtual tetap tampil (bisa diklik) agar status huruf terbaca.
- Workspace adalah panggungnya; deskripsi singkat di atas, detail di bawah
  (aturan layout Aris). Fullscreen tidak diperlukan game ini.

### 4.2 Gerak & juice (tier kecil/sedang/besar, fondasi §3.5)

- Ketik: ubin pop skala 1→1,08→1 (90 ms). Hapus: menyusut halus.
- Kirim: flip berurutan per ubin (stagger 70 ms, durasi 320 ms), warna +
  simbol mendarat di tengah flip; nada naik per ubin, nada `tepat` lebih
  tinggi dari `geser`, `absen` datar.
- Kata tidak dikenal: baris goyang horizontal kecil (trauma rendah) +
  pesan; input tidak terkunci selama animasi flip baris sebelumnya selesai
  (±0,7 detik) — ketikan berikutnya di-buffer, bukan dibuang.
- Menang: ubin baris menang melompat bergelombang + konfeti shell
  (probe reduced-motion existing) + arpeggio; kartu hasil naik dari bawah.
  Kalah: papan meredup, jawaban tampil ubin demi ubin, nada turun lembut —
  tanpa hukuman visual berlebihan.
- `prefers-reduced-motion` + setting kurangi gerak: flip menjadi fade
  instan, tanpa goyang/konfeti/lompat; hasil tetap terbaca penuh.

### 4.3 HUD, menu, aksesibilitas

- HUD: nomor hari + tanggal WIB, chip mode, ikon Bantuan/Statistik/
  Pengaturan (≥44px), hitung mundur hanya di layar hasil.
- Warna bukan satu-satunya sinyal: simbol ✓/◐/✕ di ubin (bisa dimatikan di
  pengaturan untuk tampilan bersih, default menyala), label aria per ubin
  ("huruf A, tepat"), `aria-live` mengumumkan hasil tiap baris
  ("2 tepat, 1 geser") dan menang/kalah. Kontras teks ≥4,5:1; palet
  hijau-daun/oranye-kunyit/abu dipilih agar tetap terbedakan pada
  buta warna merah-hijau umum sejauh mungkin, simbol menutup sisanya —
  verifikasi palet pada sprint dengan simulator buta warna, UNVERIFIED
  sampai diuji.
- Keyboard fisik: A–Z, Enter, Backspace; fokus papan jelas; modal
  (bantuan/statistik/pengaturan/hasil) memerangkap fokus dan
  mengembalikannya (shell §3.1). Alternatif non-gesture: semua aksi adalah
  ketuk/klik tombol — game ini tidak memakai gesture sama sekali.
- Pengaturan: Mode Ketat, simbol petunjuk, suara on/off + volume (shell),
  kurangi gerak, kontras tinggi (palet alternatif). Persisten di save.

### 4.4 Audio (sintesis prosedural, nol aset)

| Event | SFX sintesis |
|---|---|
| Ketik huruf | pop pendek (segitiga, pitch bervariasi ±3%) |
| Hapus | pop lebih rendah |
| Kata tidak dikenal | dengung rendah dua nada |
| Ubin mendarat tepat/geser/absen | pluck nada tangga naik / nada tengah / ketuk datar |
| Menang | arpeggio 4 nada naik |
| Kalah | dua nada turun lembut |
| Tombol UI | klik halus shell |

Bus + mute + slider mengikuti shell fondasi §3.4; AudioContext lahir dari
gesture pertama (ketikan/ketuk pertama), tidak ada suara saat halaman dibuka.

### 4.5 Identitas visual

Vektor/CSS murni: ubin sudut membulat dengan tekstur garis batik sangat
halus pada ubin kosong (CSS gradient, bukan gambar), hijau daun
(`#2f7d4f` kisaran) untuk tepat, oranye kunyit (`#d97706` kisaran) untuk
geser, abu hangat untuk absen, latar mengikuti tema situs terang/gelap.
Tipografi huruf ubin memakai font situs yang sudah self-hosted. Tidak ada
aset gambar; tidak meniru tata letak/warna papan merek mana pun.

---

## 5. Save (≤64 KB, fondasi §4–§6)

Envelope shell (`version`, `gameId: 'tebak-kata-harian'`, `savedAtMs`,
`deviceId`, `data`). Isi `data` v1:

```jsonc
{
  "v": 1,
  "harian": { "tanggal": "2026-12-15", "tebakan": ["pasar","bulan"],
              "selesai": false, "menang": null, "modeKetat": false },
  "statistik": { "dimainkan": 0, "menang": 0, "distribusi": [0,0,0,0,0,0,0],
                 "streak": 0, "streakTerpanjang": 0,
                 "terakhirMain": null, "terakhirMenang": null },
  "latihan": { "dimainkan": 0, "menang": 0 },
  "arsip": { "dimainkan": 0, "menang": 0, "selesai": ["2026-12-14"] },
  "pengaturan": { "modeKetat": false, "simbol": true, "kontrasTinggi": false }
}
```

- Ukuran terukur perkiraan <2 KB JSON (arsip `selesai` dibatasi 400 tanggal
  terakhir ≈ ±5 KB) — jauh di bawah cap 64 KB; angka persis diukur sprint.
- Papan harian yang belum selesai dipulihkan persis (tebakan + status
  diturunkan ulang dari rules, tidak disimpan per ubin). Tanggal papan ≠
  hari ini saat load → papan lama dianggap arsip tak selesai dan dibuang
  dari slot harian (statistik tidak berubah), papan hari ini baru.
- Versioning: migrasi berantai fungsi murni + fixture per versi (fondasi
  §4.2); save versi lebih baru ditolak dengan pesan jujur.
- Sync: blob yang sama naik hanya bila login kode sinkronisasi; konflik
  dua perangkat memakai pilihan pemain fondasi §6.3 dengan ringkasan
  (streak, dimainkan, terakhir main). Statistik tidak digabung otomatis
  (penggabungan streak antar-perangkat tidak terdefinisi jujur) — pemain
  memilih satu versi utuh. Ekspor/impor kode cadangan `GN1.` tersedia.
- Riwayat sesi lokal shell (maks 20) terpisah dari save, opsional untuk
  game ini; statistik di atas adalah sumber kebenaran.

**Integritas seed:** tidak ada RNG yang perlu disimpan untuk harian
(deterministik dari tanggal + versi dataset). Latihan memilih kata CSPRNG
per sesi dan tidak perlu direproduksi.

---

## 6. Teknis, budget, tes

### 6.1 Putusan teknis

DOM + vanilla TypeScript, tanpa engine, tanpa Canvas (fondasi §7.1).
Rules (`nilaiTebakan`, seed/permutasi, streak) modul polos tanpa DOM,
diuji Node. Render papan/keyboard dari state; animasi WAAPI/CSS.
Dataset dua berkas JSON lazy (jawaban + tebakan) dimuat saat workspace
dibuka; halaman SEO di bawah workspace tidak menunggu dataset.

### 6.2 Budget performa

- Chunk JS game ≤60 KB gzip (budget fondasi), dataset ≤48 KB terkompresi
  (§3.5.2), nol aset gambar/font baru. Semua angka UNVERIFIED sampai probe
  build sprint; pelanggaran = keputusan eksplisit.
- Interaksi ketik→ubin <16 ms; flip 60fps di Android kelas bawah (animasi
  transform/opacity saja). Tidak ada loop rAF permanen; hitung mundur
  memakai timer 1 detik hanya di layar hasil.
- Offline sesudah kunjungan pertama (HTML + chunk + dataset ter-cache SW),
  dinyatakan jujur di UI; kata harian offline tetap benar karena seed lokal.

### 6.3 Strategi tes

- **Rules:** vektor huruf ganda §3.3 (digenerate + dicocokkan), agregasi
  keyboard tidak pernah turun, validasi Mode Ketat, penolakan kata tak
  dikenal tidak menghabiskan giliran.
- **Seed:** tanggal WIB dari epoch ms tetap (termasuk 23.59/00.01 WIB,
  perangkat zona lain), permutasi siklus adalah permutasi sah (tanpa
  duplikat), batas siklus tidak mengulang kata, kata sama untuk
  `dayIndex` sama di dua proses.
- **Dataset:** pola `^[a-z]{5}$`, dedupe, jawaban ⊆ tebakan, blocklist
  bersih, jumlah ≥ gerbang minimum, meta provenans/lisensi ada; notice
  LGPL dataset tebakan tertaut dari halaman.
- **Save:** round-trip, migrasi fixture, slot korup → cadangan, papan
  kemarin tidak menimpa hari ini, streak putus/sambung dengan jam palsu.
- **UI:** sensus + nol tautan mati + pencarian posisi 0 (gerbang ekspansi),
  audit overflow 390px, screenshot desktop + mobile direview manusia
  sebelum commit (aturan Aris), target sentuh terukur ≥44/≥52px,
  reduced-motion + muted tetap terbaca, aria-live terverifikasi.

---

## 7. Konten & lisensi

| Kebutuhan | Sumber | Lisensi |
|---|---|---|
| Daftar jawaban (±1.200–1.800) | Kurasi tangan free-toolkits, benih `kata-typing.json` | Karya asli; kata umum bukan milik siapa pun |
| Daftar tebakan (±6.000–10.000) | Ekspansi affix hunspell-id, disaring | LGPL-3.0 (berkas data terpisah + notice + atribusi) |
| Definisi singkat kata jawaban (opsional, saat kalah/menang) | Ditulis editor sendiri, 1 kalimat | Karya asli; tidak mengutip KBBI/kompetitor |
| Blocklist kata menyinggung | Disusun editor | Karya asli |
| Ikon/glyph/tekstur | SVG/CSS buatan sendiri | Karya asli |
| SFX | Sintesis WebAudio | Nol aset, nol lisensi |
| Font | Font situs self-hosted existing | Sesuai lisensi existing |

Definisi singkat untuk 1.200+ kata adalah beban editorial besar: v1 boleh
rilis tanpa definisi (jawaban ditampilkan saja), definisi menyusul per
batch bila Aris mau — dicatat sebagai pertanyaan terbuka, bukan janji.

---

## 8. Risiko

1. **Kualitas daftar jawaban** adalah risiko produk utama: kata terlalu
   langka = frustrasi + streak putus tidak adil; kata terlalu mudah =
   bosan. Mitigasi: penilaian keakraban editor + peninjau kedua + gerbang
   minimum 730 sebelum rilis; sesudah rilis, keluhan kata tertentu hanya
   bisa diperbaiki di siklus berikutnya (daftar beku per siklus, §3.2).
2. **Penolakan tebakan sah** bila daftar tebakan kurang luas (terutama bila
   jalur kurasi tangan dipilih menggantikan hunspell-id). Mitigasi:
   ekspansi affix + FAQ jujur + jalur usulan kata? Tidak ada backend
   usulan di v1; pemain tidak bisa mengusulkan kata lewat situs.
3. **Lisensi data LGPL** — penilaian "tidak menular ke kode" adalah
   penilaian rekayasa, bukan nasihat hukum (UNVERIFIED). Mitigasi:
   pemisahan berkas tegas, notice lengkap, alternatif kurasi tangan siap
   bila Aris menolak.
4. **Spoiler & kata masa depan bocor** — sifat klien, diterima (§3.8);
   risiko reputasi bila pemain merasa "curang itu mudah": copy halaman
   jujur sejak awal, tanpa klaim anti-curang.
5. **Kebosanan retensi:** satu kata/hari berarti kunjungan pendek; latihan
   + arsip + kartu bagikan adalah penopang, tanpa notifikasi push di v1
   (tidak ada izin notifikasi yang diminta — keputusan sadar, bisa ditinjau).

## 9. Pertanyaan terbuka untuk Aris

1. **Daftar tebakan dari hunspell-id (LGPL data terpisah + notice)** —
   rekomendasi: ya. Alternatif kurasi tangan ±3–4 ribu kata dengan risiko
   penolakan lebih tinggi.
2. **Panjang kata 5 huruf / 6 tebakan** — rekomendasi: kunci sebelum build
   (mengubah sesudah rilis = dataset + seed baru).
3. **Arsip terbuka tanpa batas mundur** (tidak memengaruhi streak) —
   rekomendasi: ya; alternatif arsip 7 hari saja.
4. **Statistik Mode Ketat dipisah atau gabung** — rekomendasi v1 gabung,
   kartu hasil berlabel; pisah bila pemain memintanya.
5. **Definisi singkat kata jawaban** ditulis editor (beban ±1.200 kalimat)
   — rekomendasi: rilis tanpa definisi, tambah per batch kemudian.
6. **Epoch Hari ke-1 = 1 Jan 2027** — rekomendasi: kunci; sesuaikan bila
   target rilis gelombang-1 jauh berbeda.

## 10. Estimasi sprint build

Prasyarat: sprint fondasi-1 (shell + save lokal) selesai; game ini tidak
membutuhkan fondasi-2 (sync) untuk live lokal. Pembanding: sprint tool
ekspansi existing (satu tool interaktif + registry + tes + screenshot
±1 sprint). Estimasi: **1,5 sprint build** (rules+seed+dataset pipeline,
workspace DOM+keyboard+animasi, statistik/bagikan/SEO/tes) **+ 1 sprint
kurasi dataset** (jawaban 730 minimum terverifikasi dua peninjau; ekspansi
tebakan terprogram) yang bisa berjalan paralel sebelum build. Kurasi adalah
jalur kritis, bukan kode. Commit lokal per unit Bahasa Indonesia, push/
deploy per milestone atas kartu Aris.
