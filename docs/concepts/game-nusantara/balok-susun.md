# Balok Susun — Konsep Deep (Game Nusantara #10)

Tanggal konsep: 15 Desember 2026. Status: **konsep saja** — tidak ada kode,
tidak ada perubahan situs, tidak ada commit dari dokumen ini. Mengikat:
[fondasi.md](fondasi.md) yang disetujui Aris 15 Des 2026 (local-first
IndexedDB, login kode sinkronisasi opsional hanya untuk sync save, cap save
64 KB/game, shell bersama, gelombang-1 tanpa engine — Canvas 2D untuk game
ini, kategori ke-19 Game Nusantara, game di `/tools/<slug>/`) dan
[README.md](README.md). Skill yang dirutekan: `puzzle`, `game-feel`,
`game-ui-ux`, `input-systems`, `save-systems`, `procedural-gen`,
`audio-design`, `game-performance-optimization`, `impeccable`, `ponytail`.
Flag `SOURCE.md` dihormati: self-host saja, tanpa CDN; aturan Aris menang.

**Merek dagang:** nama, copy, dan keyword SEO generik Bahasa Indonesia.
Tidak memakai nama/branding waralaba balok jatuh mana pun, tidak meniru
skema warna/aset khas merek tertentu. Tujuh bentuk balok empat sel adalah
geometri generik genre; nama bentuk di dokumen ini deskriptif (lurus,
kotak, T, S, Z, J, L), palet dan presentasi milik kita, sistem rotasi
adalah rancangan sendiri yang dispesifikasikan di §3.3.

**Cek slug:** `grep -RInE "tebak-kata-harian|ular-klasik|balok-susun" src/`
pada 15 Des 2026 menghasilkan 0 hasil; repo-wide (di luar
node_modules/dist/.git) hanya baris tabel di
`docs/concepts/game-nusantara/README.md`. Slug `balok-susun` bebas.

Volume pencarian dan angka performa perangkat nyata **UNVERIFIED** sampai
diukur pada sprint build/uji perangkat Aris.

---

## 1. Identitas

| Field | Nilai |
|---|---|
| Slug / URL | `balok-susun` → `/tools/balok-susun/` |
| Nama tampil (H1) | Balok Susun |
| Genre registry | `game.genre: 'puzzle'`, pemain 1, `simpan: 'cloud-opsional'`, `offline: true`, kontrol `['sentuh','keyboard','mouse']` |
| Durasi sesi | Maraton 3–15 menit; Sprint 1–3 menit; Ultra tepat 2 menit |
| `durasiMenit` registry | `[1, 15]` |
| Compiler | `js` (Canvas 2D + vanilla TypeScript, tanpa engine) |
| Gradien usulan | Keluarga merah-bata/amber kategori, mis. `#991b1b → #92400e` — audit tabrakan dua arah saat sprint, UNVERIFIED |
| Glyph usulan | Tiga balok bertumpuk membentuk tangga dengan satu balok jatuh di atasnya (SVG buatan sendiri) |

Hook: *balok empat sel jatuh satu per satu — geser, putar, dan susun jadi
baris penuh untuk membersihkannya sebelum tumpukan menyentuh langit-langit.*

### 1.1 SEO

- **seoTitle:** `Balok Susun — Game Susun Balok Online Gratis`
- **H1:** `Balok Susun`
- **Meta description (usulan):** "Main game susun balok langsung di browser:
  geser dan putar balok jatuh, bersihkan baris, kejar skor di mode Maraton,
  Sprint 40 baris, atau Ultra 2 menit. Gratis, tanpa daftar, skor tersimpan
  di perangkatmu dan bisa disinkronkan bila kamu mau."
- **keywords = tags:** `game balok susun`, `susun balok`, `game balok
  jatuh`, `permainan susun balok`, `game balok online gratis`,
  `balok susun tanpa daftar`, `game puzzle balok`, `sprint 40 baris`.
  Volume UNVERIFIED.
- **Label jujur:** permainan puzzle lokal; skor terbaik per mode di
  perangkat/akun sinkronisasi sendiri, tanpa papan peringkat global dan
  tanpa hadiah. Deskripsi singkat di atas workspace, detail di bawah.

### 1.2 FAQ (5, tampil = schema = registry)

1. **Bagaimana cara bermainnya?** Balok jatuh dari atas. Geser kiri/kanan,
   putar, lalu jatuhkan untuk mengisi baris mendatar sampai penuh — baris
   penuh hilang dan memberi skor. Permainan berakhir bila tumpukan mencapai
   atas papan dan balok baru tidak bisa masuk.
2. **Apa beda Maraton, Sprint, dan Ultra?** Maraton: bermain selama mungkin,
   kecepatan naik tiap 10 baris. Sprint: bersihkan 40 baris secepat
   mungkin, yang diukur waktu. Ultra: skor tertinggi dalam 2 menit.
3. **Apa itu balok bayangan dan simpan balok?** Bayangan di dasar papan
   menunjukkan tempat balok akan mendarat bila dijatuhkan sekarang. Tombol
   Simpan menukar balok aktif dengan balok cadangan (sekali per balok),
   dan antrean Berikutnya menunjukkan tiga balok sesudah ini.
4. **Kenapa balok kadang masih bisa digeser sesaat setelah menyentuh
   tumpukan?** Ada jeda kunci 0,5 detik untuk penyesuaian terakhir;
   menggeser/memutar memperpanjangnya terbatas (maks 15 kali) agar tidak
   bisa ditahan selamanya.
5. **Apakah skor saya tersimpan?** Skor/waktu terbaik tiap mode dan
   permainan yang sedang berjalan tersimpan di perangkat ini (IndexedDB),
   termasuk offline sesudah kunjungan pertama. Kode sinkronisasi opsional
   membawanya ke perangkat lain; tanpa itu, menghapus data browser
   menghapus skor.

### 1.3 Internal linking

Keluar dua arah: `ular-klasik` + `tebak-kata-harian` (sesama Game
Nusantara), hub `/kategori/game-nusantara/`, `spin-wheel`/`bingo-generator`
(permainan Kategori 17), `typing-test` (refleks Kategori 16 — slug existing
terverifikasi 15 Des 2026). Pencarian posisi 0 untuk "balok susun" pada
gerbang sprint.

---

## 2. Core loop

### 2.1 Enam puluh detik pertama

1. Halaman terbuka ke panggung: sumur kosong 10×20, panel Simpan (kiri),
   Berikutnya 3 balok (kanan), chip mode (Maraton default), tombol besar
   **Main**. Terbaik mode terpilih tampil sebagai target.
2. Ketuk Main: balok pertama muncul di atas dan jatuh perlahan (level 1 =
   800 ms/baris, §3.5) — cukup lambat untuk pemain baru mencoba geser,
   putar, dan melihat bayangan berpindah mengikuti. Petunjuk kontekstual
   satu baris berganti mengikuti aksi yang belum pernah dilakukan
   ("Geser untuk memindah" → "Ketuk untuk memutar" → "Jentik ke bawah untuk
   menjatuhkan"), hilang permanen sesudah ketiganya pernah dilakukan.
3. Baris penuh pertama: kilau baris + runtuh + skor melayang — hadiah
   visual utama genre ini harus terasa dalam menit pertama; kecepatan
   awal yang ramah memang dirancang untuk itu.
4. Kalah pertama → kartu hasil + **Main Lagi** utama (≥52px). Menang Sprint
   → kartu waktu + selisih dari terbaik.

### 2.2 Loop sesi, progresi, win/lose

- **Loop balok:** baca antrean Berikutnya + Simpan → rencanakan penempatan
  → geser/putar/jatuhkan → baris bersih atau tumpukan naik → balok
  berikutnya. Keputusan tiap ±1–3 detik; ketegangan dari kecepatan +
  ketinggian tumpukan.
- **Progresi:** terbaik per mode (skor Maraton/Ultra, waktu Sprint),
  total baris/balok seumur main; tidak ada unlock, tiga mode terbuka sejak
  awal, login tidak membuka apa pun.
- **Win/lose per mode:** Maraton — tidak ada menang, kalah saat balok baru
  tidak bisa spawn / terkunci di atas area terlihat; skor adalah hasilnya.
  Sprint — menang saat baris ke-40 bersih (waktu berhenti), kalah bila
  tumpukan mencapai atas sebelum 40. Ultra — waktu habis = selesai (bukan
  kalah), tumpukan mencapai atas sebelum 2 menit = berakhir lebih awal
  dengan skor saat itu.

---

## 3. Mekanik mendalam (persis)

### 3.1 Papan & balok

- Sumur **10 kolom × 20 baris terlihat**, ditambah **4 baris penyangga**
  di atasnya yang tidak terlihat (balok spawn dan boleh terkunci sebagian
  di penyangga; kalah hanya menurut §3.7). Koordinat rules: x 0..9,
  y 0..23 (y=0 dasar; baris terlihat y 0..19).
- Tujuh bentuk empat sel: **lurus** (4 segaris), **kotak** (2×2), **T**,
  **S**, **Z**, **J**, **L**. Tiap bentuk satu warna palet kita (§4.3) dan
  satu pola garis halus berbeda (aksesibilitas warna).
- Spawn: balok muncul dengan sel terendahnya di y=20 (baris pertama
  penyangga), terpusat horizontal (kotak di x=4..5, lainnya x=3..5/3..6
  menurut lebar bentuk), orientasi awal datar. Jeda spawn sesudah kunci:
  100 ms (papan terlihat bernapas; input selama jeda di-buffer untuk balok
  berikutnya: geser/putar/simpan yang ditekan dalam jeda diterapkan saat
  spawn — perilaku yang diharapkan pemain berpengalaman).

### 3.2 Pembangkit balok: kantong tujuh (7-bag) seeded

- Urutan balok dibangkitkan per **kantong berisi ketujuh bentuk tepat
  sekali**, diacak Fisher–Yates; kantong berikutnya diacak saat kantong
  berjalan habis. Jaminan: tidak ada kekeringan bentuk >12 balok dan tidak
  ada banjir bentuk sama — keadilan yang bisa dinyatakan di halaman.
- RNG mulberry32 dari seed run (CSPRNG 32-bit saat Main), state RNG +
  isi kantong + antrean adalah bagian state rules: resume dan tes
  mereproduksi urutan persis. Antrean Berikutnya menampilkan **3** balok
  (desktop dan ponsel sama; 5 di desktop ditolak — konsistensi informasi
  antar-perangkat lebih penting daripada panel lebih panjang).
- **Simpan (hold):** menukar balok aktif dengan cadangan; cadangan kosong →
  balok aktif masuk cadangan dan balok antrean berikutnya keluar. Sekali
  per balok yang jatuh; hak simpan pulih sesudah balok terkunci. Balok
  hasil tukar spawn ulang dari atas dengan orientasi awal.

### 3.3 Rotasi & tendangan dinding (sistem sendiri, dispesifikasikan)

- Rotasi 90° searah/berlawanan jarum jam mengelilingi sel poros bentuk
  (kotak tidak berputar). Keadaan orientasi 0..3 per bentuk; sel relatif
  tiap orientasi adalah tabel data di rules, diuji vektor (§6.3).
- **Tendangan (wall kick) sederhana milik kita:** bila posisi hasil rotasi
  bertabrakan, coba offset berurutan `(0,0) → (-1,0) → (1,0) → (-2,0) →
  (2,0) → (0,+1)` (x,y; +y ke atas) dan pakai yang pertama bebas; semua
  gagal → rotasi ditolak (bunyi penolakan lembut, balok tidak bergerak).
  Untuk bentuk lurus daftar yang sama dipakai (offset ±2 menutup kasus
  dinding yang umum). Ini sengaja **bukan** tabel tendangan waralaba mana
  pun: lebih sederhana, mudah dijelaskan, dan cukup untuk permainan
  kasual; konsekuensinya beberapa putaran sempit tingkat lanjut yang
  mungkin di game lain tidak bisa di sini — dinyatakan jujur, dan
  **tidak ada bonus putaran-T khusus di v1** (baris yang bersih oleh
  balok T dinilai sebagai baris biasa). Pertanyaan terbuka §9 bila Aris
  ingin sistem tendangan lebih kaya.
- Rotasi di lantai/tumpukan yang berhasil lewat tendangan ke atas
  `(0,+1)` tetap tunduk pada jeda kunci dan batas reset §3.4.

### 3.4 Gravitasi, jatuhan, jeda kunci

- **Gravitasi:** balok turun 1 baris per interval level (§3.5), akumulator
  timestep tetap shell. **Jatuh lunak** (tahan bawah): interval menjadi
  30 ms/baris (atau interval level bila lebih cepat), skor +1 per sel.
  **Jatuh keras** (jentik bawah/Spasi/tombol): balok seketika ke posisi
  bayangan, skor +2 per sel, langsung terkunci (tanpa jeda kunci).
- **Jeda kunci (lock delay) 500 ms:** saat balok menyentuh permukaan,
  timer kunci berjalan; geser/putar yang berhasil me-reset timer, maks
  **15 reset** per balok; sesudah itu balok terkunci pada sentuhan
  berikutnya. Balok yang bergerak turun menjauhi permukaan (mis. digeser
  dari tebing) membatalkan timer; menyentuh lagi memulai timer baru tetapi
  hitungan reset tidak pulih. Angka tampil tidak ditampilkan; balok
  berdenyut halus saat timer berjalan sebagai isyarat.
- **Bayangan (ghost):** siluet tembus pandang di posisi jatuh keras;
  selalu menyala di v1 (mematikannya adalah tantangan pemain ahli —
  pengaturan opsional, default menyala).

### 3.5 Level & kurva kecepatan

Level naik tiap **10 baris** bersih (Maraton; Sprint/Ultra memakai kurva
yang sama berdasarkan baris bersih, agar rasa konsisten antar-mode).

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| ms/baris | 800 | 720 | 640 | 560 | 480 | 420 | 360 | 300 |

| Level | 9 | 10 | 11 | 12 | 13 | 14 | 15+ |
|---|---:|---:|---:|---:|---:|---:|---:|
| ms/baris | 250 | 200 | 160 | 130 | 100 | 80 | 60 (batas) |

Angka titik awal balancing dari rasa genre, disetel playtest; yang dikunci
dokumen adalah bentuk kurvanya (landai di awal untuk menit pertama ramah,
curam di tengah, batas bawah agar tetap manusiawi di ponsel).

### 3.6 Skor (tabel persis)

| Kejadian | Skor dasar |
|---|---:|
| 1 baris | 100 |
| 2 baris | 300 |
| 3 baris | 500 |
| 4 baris sekaligus | 800 |
| Jatuh lunak | +1 / sel |
| Jatuh keras | +2 / sel |

- Skor baris dikali **level saat baris bersih**.
- **Beruntun empat (back-to-back):** membersihkan 4 baris dua kali
  berurutan tanpa pembersihan baris lain di antaranya memberi ×1,5 pada
  skor dasar 4-baris kedua dan seterusnya selama rantai berlanjut
  (800 → 1.200 sebelum pengali level); label "Beruntun!" tampil.
- **Combo:** pembersihan baris pada balok berurutan tanpa balok kosong di
  antaranya: bonus `50 × hitunganCombo × level` (combo pertama sesudah
  pembersihan awal bernilai 50×1×level), label "Combo ×N".
- Tidak ada bonus papan-kosong-sempurna (perfect clear) dan tidak ada
  bonus putaran-T di v1 (ponytail; keduanya bisa ditambah tanpa mengubah
  save). Sprint menilai waktu, bukan skor (skor tetap dihitung dan tampil
  sebagai pendamping); Ultra menilai skor.

### 3.7 Akhir permainan, pause

- **Kalah (top out):** balok baru tidak bisa spawn karena sel spawn
  terisi, atau balok terkunci seluruhnya di baris penyangga (y ≥ 20 semua
  selnya). Terkunci sebagian di penyangga masih sah dan permainan lanjut.
- **Pause:** tombol jeda, P/Esc, tab tersembunyi, kehilangan fokus.
  Timer Sprint/Ultra membeku selama pause (waktu adalah skor; pause tidak
  boleh menguntungkan maupun merugikan). Overlay: Lanjutkan (utama),
  Ulangi, Ganti Mode, Pengaturan. Resume dengan jeda napas 600 ms
  (balok diam, hitung ringkas bila pause >5 detik) seperti Ular Klasik.
- Kartu hasil: skor/waktu besar, terbaik + selisih, baris/balok/level,
  Main Lagi utama, Bagikan, Ganti Mode.

---

## 4. UX konsep

### 4.1 Tata letak

- **Ponsel portrait (utama):** HUD ringkas (skor/waktu, baris, level,
  jeda) → baris panggung: panel Simpan sempit | sumur 10×20 | panel
  Berikutnya sempit → baris tombol aksi di bawah. Sumur setinggi mungkin
  tanpa scroll di 360×640; panel samping menyusut jadi ikon+mini-balok
  sebelum sumur mengecil di bawah sel ±18px. Tombol aksi ≥52px.
- **Desktop:** sumur tengah ±300×600, panel Simpan/Berikutnya lebih lega
  dengan label, panel kanan mode/terbaik/cara main. Keyboard penuh.
- Safe-area untuk HUD/tombol; `touch-action: none` di panggung;
  fullscreen opsional `presentasi.ts` existing.

### 4.2 Kontrol (aksi bernama, alternatif non-gesture penuh)

Aksi: `geser-kiri/kanan`, `putar-searah`, `putar-balik`, `jatuh-lunak`,
`jatuh-keras`, `simpan`, `jeda`, `konfirmasi`.

- **Gesture di sumur:** geser horizontal = pindah 1 kolom per 24px seret
  (mengikuti jari, bukan per swipe terpisah); ketuk = putar searah;
  seret ke bawah dan tahan = jatuh lunak; jentik cepat ke bawah = jatuh
  keras; ketuk panel Simpan = simpan. Ambang jentik vs seret dibedakan
  kecepatan+ jarak dan **wajib diuji perangkat nyata** — salah tafsir
  jatuh-keras adalah frustrasi terbesar genre ini di ponsel.
- **Tombol layar (selalu tampil di ponsel):** ◀ ▶ (geser, tahan untuk
  mengulang), ⟳ putar, ▼ jatuh lunak (tahan), ⤓ jatuh keras, Simpan.
  Semua ≥52px, primer (putar/jatuh keras) ≥56px, dalam jangkauan ibu jari.
  Gesture adalah jalan pintas; tombol adalah jalur setara penuh.
- **Keyboard:** ◀ ▶ geser dengan DAS 150 ms lalu ulang tiap 40 ms
  (perilaku standar genre, dispesifikasikan agar tidak terasa lengket),
  ▲/X putar searah, Z putar balik, ▼ jatuh lunak, Spasi jatuh keras,
  C/Shift simpan, P/Esc jeda. Prompt mengikuti perangkat input terakhir.

### 4.3 Juice & identitas visual

- Balok vektor Canvas sudut membulat kecil, gradasi + garis pola khas per
  bentuk (titik, garis miring, anyaman) di atas palet Nusantara kita:
  kunyit, bata, daun, nila, cokelat, krem, ungu terong — dipilih dan diuji
  agar tujuh warna terbedakan termasuk buta warna umum sejauh mungkin,
  pola menutup sisanya (verifikasi simulator saat sprint, UNVERIFIED).
- Mendarat: debu partikel kecil di dasar + bunyi ketuk; jatuh keras:
  garis kecepatan singkat + shake trauma sangat kecil sebanding jarak.
- Baris bersih: baris berkilau putih 120 ms lalu runtuh (baris di atas
  turun beranimasi 100 ms, input balok berikutnya tidak menunggu animasi
  selesai — rules sudah lanjut, view mengejar; skill `puzzle`: view
  memutar events, input saat resolusi di-buffer bukan diterapkan di tengah).
  4 baris: kilau lebih besar + label "Empat Baris!" + shake sedang.
  Combo/beruntun: label melayang di sisi sumur.
- Tumpukan mendekati atas (sel tertinggi ≥ y=16): tepi sumur berdenyut
  merah lembut + nada peringatan pelan sekali per balok — isyarat bahaya
  tanpa mengagetkan. `prefers-reduced-motion`: tanpa shake/kilau besar/
  partikel, runtuh menjadi fade instan, label tetap tampil.

### 4.4 Audio (sintesis, nol aset)

| Event | SFX |
|---|---|
| Geser | tick sangat lembut (default menyala pelan, bisa dimatikan) |
| Putar berhasil / ditolak | klik naik / ketuk datar |
| Mendarat / kunci | ketuk kayu sintesis |
| Jatuh keras | whoosh pendek + ketuk |
| Baris bersih 1/2/3/4 | tangga nada naik sesuai jumlah; 4 = arpeggio penuh |
| Combo / beruntun | nada tambahan lebih tinggi per tingkat |
| Simpan | tukar dua nada |
| Level naik | tangga tiga nada |
| Bahaya (tumpukan tinggi) | nada peringatan pelan |
| Kalah / menang Sprint | turun panjang / fanfare pendek |

Bus/mute/slider shell §3.4; tanpa musik latar v1.

### 4.5 HUD & pengaturan

HUD: Skor (atau Waktu di Sprint/Ultra besar), Baris (Sprint: sisa menuju
40), Level, Terbaik mode, jeda. Pengaturan: suara + bunyi geser,
bayangan on/off, kurangi gerak, pola balok on/off, tombol layar selalu
tampil (desktop), sensitivitas seret (rendah/sedang/tinggi = 32/24/18px
per kolom). Teks Bahasa Indonesia string table; aria-live mengumumkan
peristiwa besar saja (level naik, empat baris, kalah/menang) — mengumumkan
tiap balok akan membanjiri pembaca layar; papan Canvas diberi label ringkas
+ ringkasan skor yang bisa dibaca.

---

## 5. Save (≤64 KB)

Envelope shell. Isi `data` v1:

```jsonc
{
  "v": 1,
  "terbaik": { "maraton": {"skor":0,"baris":0,"level":0,"tanggal":null},
               "sprint":  {"waktuMs":null,"skor":0,"tanggal":null},
               "ultra":   {"skor":0,"baris":0,"tanggal":null} },
  "total": { "main": 0, "baris": 0, "balok": 0, "empatBaris": 0 },
  "run": null,
  "pengaturan": { "bayangan": true, "bunyiGeser": true, "pola": true,
                  "sensitivitas": "sedang", "tombolSelalu": false }
}
```

Snapshot `run`: mode, seed + state RNG + isi kantong, antrean 3, simpan +
hak simpan, papan 10×24 sebagai string baris (tiap sel 0–7, ±240 byte),
balok aktif (bentuk, orientasi, x, y), skor, baris, combo/beruntun,
timer mode (Sprint berlalu / Ultra sisa, membeku saat pause), hitungan
reset kunci. Total save perkiraan <3 KB — jauh di bawah cap 64 KB; diukur
sprint.

- Autosave di batas aman: tiap balok terkunci (throttle), pause,
  `visibilitychange`/`pagehide`. Run selesai/kalah membersihkan snapshot
  dan menulis terbaik dalam transaksi yang sama.
- Resume memulihkan persis termasuk urutan balok berikutnya (state RNG +
  kantong), timer membeku sampai pemain menekan Lanjutkan.
- Versioning/migrasi/korupsi fondasi §4.2. Sync opsional: konflik = pilihan
  pemain dengan ringkasan terbaik per mode (fondasi §6.3), tanpa gabung
  otomatis. Riwayat sesi shell maks 20 terpisah.
- Seed run acak CSPRNG, bukan harian; skor lokal bisa dikarang lewat edit
  save — diterima, tanpa leaderboard/hadiah, tidak diklaim anti-curang.

---

## 6. Teknis, budget, tes

### 6.1 Putusan teknis

Canvas 2D vanilla + rules polos (`terapkan(state, aksi) -> (state, events)`:
spawn, geser, putar+tendangan, gravitasi, kunci, bersih baris, skor).
Render membaca state + events untuk animasi; animasi tidak pernah
menghambat rules berikutnya. Satu canvas sumur + panel mini digambar di
canvas yang sama atau DOM mini — diputuskan sprint dari kesederhanaan
(ponytail: satu canvas). DPR cap 2, pool partikel, nol alokasi per-frame.

### 6.2 Budget

- Chunk JS ≤60 KB gzip, nol aset. UNVERIFIED sampai probe build.
- 60fps Android kelas bawah: sumur 200 sel + partikel terbatas adalah
  beban kecil; gerbang frame time p95 ≤16,67 ms di perangkat uji, input
  masuk buffer pada event (bukan menunggu frame), DAS/ARR keyboard persis
  §4.2. Perangkat nyata UNVERIFIED sampai uji Aris.
- Offline sesudah kunjungan pertama, dinyatakan jujur.

### 6.3 Strategi tes

- **Rotasi/tendangan vektor:** tiap bentuk × 4 orientasi di ruang kosong
  kembali ke awal sesudah 4 putaran; putaran di dinding kiri/kanan/lantai
  memakai offset yang dispesifikasikan (kasus golden per bentuk termasuk
  lurus vertikal di dinding); putaran mustahil ditolak tanpa mengubah state.
- **Kantong tujuh:** 700 balok seeded = 100 kantong, tiap bentuk tepat 100,
  kekeringan maks ≤12; urutan golden untuk seed tetap; resume di tengah
  kantong melanjutkan urutan yang sama.
- **Skor:** tabel §3.6 termasuk pengali level, beruntun ×1,5 dan putusnya,
  combo bertingkat dan resetnya, jatuh lunak/keras per sel.
- **Kunci:** jeda 500 ms dengan jam palsu, maks 15 reset, jatuh keras
  kunci seketika, geser dari tebing membatalkan timer.
- **Akhir:** spawn terhalang = kalah, kunci seluruhnya di penyangga =
  kalah, sebagian di penyangga = lanjut; Sprint berhenti tepat di baris
  40; Ultra berhenti tepat 120.000 ms permainan (pause tidak dihitung).
- **Save:** round-trip snapshot (urutan balok + timer sama), migrasi
  fixture, slot korup, selesai membersihkan run + menulis terbaik atomik.
- **UI:** sensus, nol tautan mati, pencarian posisi 0, overflow 390px,
  screenshot desktop + mobile direview manusia, tombol terukur ≥52/56px,
  pause tab tersembunyi, reduced-motion/muted terbaca.

---

## 7. Konten & lisensi

Semua buatan sendiri: bentuk geometri generik, palet + pola Canvas, SFX
sintesis, teks Bahasa Indonesia. Nol aset pihak ketiga, nol font baru,
nol lisensi baru. Tidak ada nama/aset/warna khas waralaba mana pun.

---

## 8. Risiko

1. **Salah tafsir gesture ponsel** (seret bawah terbaca jentik jatuh-keras)
   adalah risiko frustrasi utama. Mitigasi: tombol setara selalu tampil,
   ambang jentik konservatif, sensitivitas bisa diatur, uji perangkat
   nyata Aris sebagai gerbang — headless tidak bisa menilai ini.
2. **Tendangan sederhana** bisa terasa kurang luwes bagi pemain ahli yang
   terbiasa sistem kaya; diterima sadar demi kesederhanaan + kejujuran
   merek, dengan jalur peningkatan terbuka (§9) tanpa mengubah save.
3. **Kecepatan level tinggi di layar kecil** (60 ms/baris) menuntut
   ketepatan sentuh; kurva adalah titik awal playtest, bukan janji.
4. **Panel samping menyempitkan sumur** di ponsel kecil; gerbang screenshot
   360px memastikan sel tetap terbaca dan tombol tidak menyusut.

## 9. Pertanyaan terbuka untuk Aris

1. **Sistem tendangan lebih kaya + bonus putaran-T** — rekomendasi: tidak
   di v1; nilai dari masukan pemain sesudah live.
2. **Antrean Berikutnya 3 vs 5** — rekomendasi: 3 di semua perangkat.
3. **Ultra 2 menit** (vs 3 menit) — rekomendasi: 2 menit, sesi pendek.
4. **Musik latar sintesis** — rekomendasi: tunda, SFX saja v1.
5. **Mode santai tanpa kalah** (tumpukan dibersihkan sebagian saat penuh)
   untuk anak/pemula — rekomendasi: catat gelombang berikutnya.

## 10. Estimasi sprint build

Prasyarat fondasi-1 shell. Pembanding sprint tool ekspansi existing:
**±1,5 sprint** (rules rotasi/kantong/skor + tes vektor adalah bagian
terberat, lalu Canvas/animasi, kontrol sentuh+keyboard, tiga mode,
save/resume, kartu/SEO/tes + screenshot). Tanpa dataset/kurasi; lebih
berat dari Ular Klasik karena permukaan rules-nya, lebih ringan dari
Tebak Kata Harian yang jalur kritisnya kurasi. Commit lokal per unit,
push/deploy per milestone atas kartu Aris.
