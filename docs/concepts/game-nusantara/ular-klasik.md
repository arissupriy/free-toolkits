# Ular Klasik — Konsep Deep (Game Nusantara #9)

Tanggal konsep: 15 Desember 2026. Status: **konsep saja** — tidak ada kode,
tidak ada perubahan situs, tidak ada commit dari dokumen ini. Mengikat:
[fondasi.md](fondasi.md) yang disetujui Aris 15 Des 2026 (local-first
IndexedDB, login kode sinkronisasi opsional hanya untuk sync save, cap save
64 KB/game, shell bersama, gelombang-1 tanpa engine — Canvas 2D untuk game
ini, kategori ke-19 Game Nusantara, game di `/tools/<slug>/`) dan
[README.md](README.md). Skill yang dirutekan: `game-feel`, `game-ui-ux`,
`input-systems`, `save-systems`, `procedural-gen`, `audio-design`,
`game-performance-optimization`, `impeccable`, `ponytail`. Flag `SOURCE.md`
dihormati: self-host saja, tanpa CDN; aturan Aris menang.

**Merek dagang:** nama, copy, dan keyword SEO generik Bahasa Indonesia.
Tidak memakai nama/branding waralaba ular mana pun; mekanik ular memakan
makanan di grid adalah folklor arcade, presentasi (ular sawah, buah tropis,
palet, tata letak) adalah milik kita.

**Cek slug:** `grep -RInE "tebak-kata-harian|ular-klasik|balok-susun" src/`
pada 15 Des 2026 menghasilkan 0 hasil; repo-wide (di luar
node_modules/dist/.git) hanya baris tabel di
`docs/concepts/game-nusantara/README.md`. Slug `ular-klasik` bebas.

Volume pencarian dan angka performa perangkat nyata **UNVERIFIED** sampai
diukur pada sprint build/uji perangkat Aris.

---

## 1. Identitas

| Field | Nilai |
|---|---|
| Slug / URL | `ular-klasik` → `/tools/ular-klasik/` |
| Nama tampil (H1) | Ular Klasik |
| Genre registry | `game.genre: 'arcade'`, pemain 1, `simpan: 'cloud-opsional'`, `offline: true`, kontrol `['sentuh','keyboard','mouse']` |
| Durasi sesi | 1–4 menit per run; sesi kunjungan 3–10 menit (beberapa run) |
| `durasiMenit` registry | `[1, 4]` |
| Compiler | `js` (Canvas 2D + vanilla TypeScript, tanpa engine) |
| Gradien usulan | Keluarga merah-bata/amber kategori, mis. `#7c2d12 → #b45309` — audit tabrakan dua arah saat sprint, UNVERIFIED |
| Glyph usulan | Ular melengkung S dengan titik buah (SVG buatan sendiri) |
| Peran gelombang-1 | Kandidat **game percontohan sprint fondasi-1** (fondasi §9.2): rules terkecil yang membuktikan shell + save + pause + kartu skor end-to-end |

Hook: *ular sawah yang makin panjang dan makin cepat setiap makan buah —
geser untuk berbelok, jangan tabrak dinding, rintangan, atau badanmu sendiri.*

### 1.1 SEO

- **seoTitle:** `Ular Klasik — Game Ular Online Gratis Tanpa Daftar`
- **H1:** `Ular Klasik`
- **Meta description (usulan):** "Main game ular klasik langsung di browser:
  geser atau pakai tombol arah, makan buah untuk tumbuh dan mempercepat,
  tiga mode (Klasik, Rintangan, Kecepatan). Gratis, tanpa daftar, skor
  tersimpan di perangkatmu dan bisa disinkronkan bila kamu mau."
- **keywords = tags:** `game ular`, `ular klasik`, `game ular online`,
  `permainan ular`, `game ular gratis`, `ular makan buah`,
  `game arcade ular`, `main ular tanpa daftar`. Volume UNVERIFIED.
- **Label jujur:** permainan arcade lokal; tidak ada papan peringkat global
  (skor terbaik per mode di perangkat/akun sinkronisasi pemain sendiri),
  tidak ada hadiah. Deskripsi singkat di atas workspace, detail di bawah.

### 1.2 FAQ (5, tampil = schema = registry)

1. **Bagaimana cara mengendalikan ularnya?** Di HP: geser (swipe) ke arah
   belokan, atau pakai tombol arah besar di bawah papan. Di komputer:
   tombol panah atau W/A/S/D. Ular tidak bisa berbalik 180° seketika —
   belokan cepat dua kali tetap bisa, asal tidak langsung menabrak leher
   sendiri.
2. **Apa beda tiga modenya?** Klasik: papan kosong, dinding mematikan,
   kecepatan naik bertahap. Rintangan: ada batu/pagar di papan yang juga
   mematikan. Kecepatan: mulai lebih cepat, naik lebih curam, buah bonus
   lebih sering — untuk yang Klasik sudah terasa lambat.
3. **Kenapa ular makin cepat?** Setiap buah membuat ular tumbuh dan sedikit
   mempercepat, sampai batas maksimum mode itu. Kecepatan saat ini tampil
   di HUD sebagai level, jadi kenaikannya tidak datang diam-diam.
4. **Apakah skor saya tersimpan?** Skor terbaik tiap mode, jumlah permainan,
   dan run yang sedang berjalan tersimpan di perangkat ini (IndexedDB),
   termasuk offline sesudah kunjungan pertama. Kode sinkronisasi opsional
   membawanya ke browser/perangkat lain; tanpa itu, menghapus data browser
   menghapus skor.
5. **Bisakah berhenti di tengah dan lanjut nanti?** Bisa. Tombol jeda,
   tombol P/Esc, atau berpindah tab akan menjeda permainan; menutup halaman
   menyimpan run apa adanya dan tombol Lanjutkan memulihkannya persis,
   termasuk posisi buah dan kecepatan.

### 1.3 Internal linking

Keluar dua arah: `balok-susun` + `tebak-kata-harian` (sesama Game
Nusantara), hub `/kategori/game-nusantara/`, `spin-wheel`/`bingo-generator`
(permainan Kategori 17), `typing-test` (refleks/ketik Kategori 16 — slug
existing terverifikasi 15 Des 2026). Pencarian posisi 0 untuk "game ular"
pada gerbang sprint.

---

## 2. Core loop

### 2.1 Enam puluh detik pertama

1. Halaman terbuka ke panggung: papan sawah kosong, ular diam di tengah
   menghadap kanan, satu buah sudah tampil, tombol besar **Main** di bawah
   papan (gesture yang juga membuka AudioContext, shell §3.4). Pilihan mode
   sebagai tiga chip di atas papan (Klasik terpilih default). Skor terbaik
   mode terpilih tampil kecil — target yang ingin dikalahkan terlihat
   sebelum mulai.
2. Ketuk Main (atau tekan panah/Spasi): hitung mundur singkat "Siap…"
   600 ms dengan ular berkedip, lalu ular bergerak. Tidak ada tutorial
   terpisah; petunjuk satu baris "Geser / tombol arah untuk berbelok"
   memudar sesudah belokan pertama berhasil.
3. Buah pertama sengaja diletakkan searah gerak awal ±6 sel di depan kepala
   (seed run mengecualikan spawn pertama dari acak penuh) agar pemain
   merasakan makan → tumbuh → bunyi → skor dalam ±5 detik pertama.
4. Mati pertama biasanya <60 detik untuk pemula: layar hasil langsung
   menawarkan **Main Lagi** (tombol utama ≥52px, juga Spasi/Enter) tanpa
   kembali ke menu. Loop "sekali lagi" adalah produknya.

### 2.2 Loop sesi, progresi, win/lose

- **Loop run:** berbelok menghindari diri/dinding → makan buah (tumbuh +
  cepat + skor) → papan makin sempit oleh badan sendiri → risiko naik →
  mati → kartu hasil → Main Lagi / ganti mode.
- **Progresi antar-run:** skor terbaik per mode, total buah dimakan,
  panjang terpanjang; tidak ada unlock — tiga mode terbuka sejak awal,
  login tidak membuka apa pun.
- **Tujuan:** skor setinggi mungkin; tujuan lunak: kalahkan terbaik sendiri
  di mode itu (ditandai garis "Terbaikmu: N" yang berubah warna saat
  terlampaui di tengah run).
- **Win state:** mengisi seluruh sel bebas papan (praktis mustahil di
  21×21; tetap didefinisikan: run berakhir sebagai "Papan Penuh!" dengan
  kartu khusus, bukan crash). **Lose state:** kepala menabrak dinding,
  rintangan, atau badan sendiri.
- **Kurva kesulitan** adalah kecepatan + panjang badan (§3.3): dua tekanan
  yang naik bersama dari satu aksi (makan), sehingga kesulitan terasa adil
  — pemain memilih sendiri seberapa rakus.

---

## 3. Mekanik mendalam

### 3.1 Papan & koordinat

- Grid diskret **21×21 sel** untuk semua mode (keputusan: satu ukuran agar
  skor antar-mode sebanding kasar dan tata letak rintangan satu keluarga;
  ukuran papan bukan pilihan pemain di v1 — ponytail).
- Sel di luar 0..20 = dinding. Tidak ada mode tembus dinding (wrap) di v1;
  dinding selalu mematikan di tiga mode (pertanyaan terbuka §9).
- Ular awal: panjang 4 sel, kepala di (10,10), badan ke kiri, menghadap
  kanan. Pertumbuhan: +3 sel per buah biasa (antrean tumbuh, bukan
  seketika), +1 sel per buah bonus.
- Rules adalah fungsi polos `langkah(state, aksi) -> (state, events)` di
  atas data grid (skill `puzzle`: model papan satu-satunya kebenaran, view
  memutar events). Render Canvas menginterpolasi posisi antar-tick untuk
  gerakan halus; **rules tetap diskret per tick** dan interpolasi tidak
  pernah mengubah hasil tabrakan.

### 3.2 Mode

| Mode | Papan | Kecepatan awal → maks | Kenaikan/buah | Buah bonus |
|---|---|---|---|---|
| **Klasik** | Kosong | 7,0 → 16 sel/detik | +0,15 sel/detik | Tiap 5 buah, hidup 8 detik |
| **Rintangan** | 1 dari 6 tata letak batu/pagar (dipilih seed run) | 6,5 → 14 sel/detik | +0,12 sel/detik | Tiap 5 buah, hidup 8 detik |
| **Kecepatan** | Kosong | 11,0 → 22 sel/detik | +0,25 sel/detik | Tiap 4 buah, hidup 6 detik |

- **Level HUD** = `1 + floor(buahDimakan / 5)`, murni label dari kecepatan;
  tidak ada transisi level yang menghentikan permainan.
- **Tata letak rintangan:** 6 pola buatan tangan (sudut-sudut, salib tengah
  berlubang, koridor S, pagar tengah dua celah, cincin berlubang, tangga
  diagonal), masing-masing 24–48 sel rintangan, simetris, dan diverifikasi
  tes: sel bebas terhubung penuh (flood-fill dari kepala awal menjangkau
  semua sel bebas), area spawn awal bebas, tidak ada kantong buntu 1 sel.
  Rintangan statis sepanjang run (tidak berpindah saat ular panjang —
  perubahan papan di tengah run terasa tidak adil dan sulit diuji).
- Skor terbaik disimpan **per mode**; tidak ada skor gabungan.

### 3.3 Tick, kecepatan, input buffering

- Simulasi timestep tetap (akumulator shell §3.2): interval tick =
  `1000 / kecepatan` ms. Delta frame di-clamp; tab tersembunyi = pause
  otomatis, resume tidak melompatkan simulasi.
- **Buffer arah maks 3 aksi**, dikonsumsi satu per tick. Aksi ditolak bila
  berlawanan 180° dengan arah **terakhir yang akan dieksekusi** (arah
  berjalan bila buffer kosong, aksi buffer terakhir bila ada) — sehingga
  belokan ganda cepat (atas lalu kiri saat bergerak kanan) sah dalam dua
  tick, tetapi bunuh diri 180° seketika mustahil dari input. Aksi searah
  dengan arah terakhir diabaikan (tidak memenuhi buffer).
- Tabrakan badan diperiksa terhadap badan sesudah ekor bergerak, kecuali
  saat antrean tumbuh >0 (ekor tidak bergerak tick itu) — aturan persis:
  sel ekor yang akan kosong tick ini boleh dimasuki kepala.
- Resume dari pause: jeda napas 600 ms (ular diam, papan tampil, hitung
  "3·2·1" ringkas hanya bila pause >5 detik; pause singkat langsung jalan
  sesudah jeda napas) agar pemain menemukan kembali kepala ular.

### 3.4 Buah & bonus (spawn seeded)

- Run punya **seed** (CSPRNG 32-bit saat Main ditekan, disimpan di save
  run) dan RNG mulberry32 yang state-nya bagian dari state rules —
  spawn dapat direproduksi persis di tes dan saat resume.
- Buah biasa: tepat satu di papan. Spawn = pilih seragam dari **daftar sel
  bebas** (bukan rejection sampling: saat papan hampir penuh rejection
  bisa berputar lama; daftar bebas juga membuat distribusi seragam persis).
  Sel bebas = bukan ular, bukan rintangan, bukan buah lain.
- Buah bonus (mangga emas): muncul sesudah setiap kelipatan buah biasa
  sesuai mode, di sel bebas acak seeded, hidup 8/6 detik (cincin waktu
  menyusut mengelilinginya), lalu hilang tanpa penalti. Nilai menurun
  seiring sisa waktu (§3.5).
- Buah pertama run: posisi tetap relatif kepala (±6 sel searah, §2.1),
  bukan dari RNG; RNG mulai dari spawn kedua. Dicatat agar tes seed tidak
  menganggapnya bug.

### 3.5 Skor

| Kejadian | Skor |
|---|---|
| Buah biasa | 10 |
| Buah bonus | 50 saat baru muncul, turun linear ke 10 saat kedaluwarsa (dibulatkan kelipatan 5) |
| Bertahan | Tidak ada skor waktu — skor hanya dari makan, agar bermain lambat tidak difarming |

Tidak ada pengali combo di v1 (ponytail: satu angka yang mudah dijelaskan
di kartu hasil). Panjang ular dan jumlah buah tampil sebagai statistik
pendamping, bukan skor kedua.

### 3.6 Pause & akhir run

- Pause: tombol jeda (≥44px), P, Esc, `document.hidden`, atau kehilangan
  fokus jendela. Overlay pause: Lanjutkan (utama), Ulangi Run, Ganti Mode,
  Pengaturan, Keluar ke menu mode. Animasi menu waktu unscaled (shell).
- Mati: kepala berkedip merah 400 ms, badan memudar ekor→kepala, lalu kartu
  hasil: skor besar beranimasi hitung naik, "Terbaik baru!" bila rekor,
  buah/panjang/level akhir, Main Lagi (utama), Bagikan kartu, Ganti Mode.
- Run yang ditinggal (tutup tab) tersimpan sebagai run berjalan dan
  ditawarkan Lanjutkan saat kembali — kecuali run sudah mati. Memulai run
  baru menimpa run tersimpan sesudah konfirmasi bila run lama skornya >0.

---

## 4. UX konsep

### 4.1 Tata letak desktop + mobile

- **Ponsel portrait (utama):** baris HUD (skor, terbaik, level, jeda) →
  papan persegi selebar viewport dikurangi padding aman → tombol arah
  D-pad besar di bawah papan (tombol ≥56px, susunan salib, dalam jangkauan
  ibu jari) → chip mode hanya di menu/pause, bukan saat bermain.
  Papan + D-pad harus muat tanpa scroll di viewport 360×640; bila tinggi
  kurang, papan menyusut (sel mengecil), D-pad tidak pernah <52px.
- **Desktop:** papan tengah ±560px, panel samping: mode, terbaik per mode,
  cara main, pengaturan. D-pad layar disembunyikan bila input terakhir
  keyboard/mouse, muncul lagi bila sentuhan terdeteksi (prompt mengikuti
  perangkat input terakhir, shell §3.3).
- Safe-area `env(safe-area-inset-*)` untuk HUD/D-pad; `touch-action: none`
  di papan + D-pad; tidak ada scroll/zoom tak sengaja saat bermain.
  Fullscreen opsional memakai `presentasi.ts` existing (tombol keluar
  ≥56px), bukan syarat bermain.

### 4.2 Kontrol (input-systems: aksi bernama)

Aksi: `belok-atas/bawah/kiri/kanan`, `jeda`, `konfirmasi`. Binding v1 tetap
(tanpa rebinding, fondasi §3.3):

- **Swipe di papan:** ambang 24px, arah dominan sumbu; swipe berikutnya
  bisa dimulai tanpa mengangkat jari jauh (jarak diukur dari titik belok
  terakhir) agar belokan beruntun terasa cair. Ketuk papan = jeda? Tidak —
  ketuk tidak sengaja terlalu mudah; jeda hanya tombol.
- **D-pad layar:** tekan = aksi; menahan tidak mengulang (arah adalah aksi
  diskret per tick, buffer §3.3 yang mengatur).
- **Keyboard:** panah + WASD; P/Esc jeda; Spasi/Enter konfirmasi (Main,
  Main Lagi, Lanjutkan). Panah tidak menggulir halaman saat panggung fokus.
- Alternatif non-gesture selalu ada: D-pad setara penuh dengan swipe.

### 4.3 Juice & identitas visual

- Ular sawah hijau bergradasi kepala→ekor, mata mengikuti arah, lidah
  bercabang kecil berkedip tiap ±2 detik (visual saja), badan membulat
  antar-sel (path Canvas, bukan kotak-kotak kaku), squash kecil saat makan.
- Buah biasa berganti jenis per spawn dari set vektor buatan sendiri
  (apel, jeruk, pisang, semangka mini, cabai) — murni kosmetik, nilai sama,
  jenis dipilih RNG seeded agar resume konsisten. Buah bonus mangga emas
  berdenyut + cincin waktu.
- Makan: partikel daun/bintang kecil (pool, maks ±24), angka "+10" melayang
  memudar, kepala pop skala. Level naik: kilau tepi papan + label "Level N"
  melayang. Mati: shake trauma kecil (shell §3.5), flash merah sangat
  singkat di kepala saja (≤3 flash/detik, tidak layar penuh).
- Latar papan: petak sawah dua nada hijau sangat lembut + pematang tepi;
  rintangan batu abu hangat/pagar bambu vektor. Kontras ular/buah terhadap
  latar ≥4,5:1 untuk elemen gameplay; tema gelap situs mendapat varian
  palet malam (sawah gelap, ular lebih terang) — dua palet diuji screenshot.
- `prefers-reduced-motion` + setting: tanpa shake/partikel/denyut,
  interpolasi gerak tetap (itu keterbacaan, bukan dekorasi) tetapi bisa
  dimatikan menjadi lompatan sel diskret di pengaturan "Gerak diskret".

### 4.4 Audio (sintesis, nol aset)

| Event | SFX |
|---|---|
| Makan buah | blip naik; pitch naik bertahap per buah beruntun dalam 3 detik, reset sesudahnya |
| Buah bonus muncul | denting dua nada |
| Makan bonus | arpeggio pendek |
| Bonus kedaluwarsa | nada turun pelan (sangat pelan, bukan hukuman) |
| Belok | tick sangat lembut, default **mati** (terlalu sering), bisa dinyalakan |
| Level naik | tangga tiga nada |
| Mati | nada turun panjang + ketuk rendah |
| Rekor baru | fanfare sintesis pendek di kartu hasil |

Bus/mute/slider shell §3.4; tidak ada musik latar v1 (loop musik sintesis
yang tidak mengganggu adalah pekerjaan tersendiri; SFX cukup).

### 4.5 HUD & menu

HUD event-driven: Skor (besar), Terbaik mode ini, Level + kecepatan,
panjang ular (ikon), tombol jeda. Menu awal = panggung itu sendiri (§2.1),
bukan layar terpisah. Pengaturan: suara, kurangi gerak, gerak diskret,
tampilkan D-pad selalu, palet kontras tinggi (ular/buah pola garis selain
warna). Semua teks Bahasa Indonesia dari string table.

---

## 5. Save (≤64 KB)

Envelope shell. Isi `data` v1:

```jsonc
{
  "v": 1,
  "terbaik": { "klasik": {"skor":0,"panjang":0,"buah":0,"tanggal":null},
               "rintangan": {"skor":0,"panjang":0,"buah":0,"tanggal":null},
               "kecepatan": {"skor":0,"panjang":0,"buah":0,"tanggal":null} },
  "total": { "main": 0, "buah": 0, "bonus": 0 },
  "run": null, // atau snapshot run berjalan di bawah
  "pengaturan": { "suaraBelok": false, "gerakDiskret": false,
                  "dpadSelalu": false, "kontrasTinggi": false }
}
```

Snapshot `run`: mode, seed, state RNG, sel ular (array pasangan terkompresi
sebagai string arah dari kepala — panjang maks 441 sel, ±0,5 KB), arah +
buffer, antrean tumbuh, posisi/jenis buah + sisa waktu bonus, skor, buah
dimakan, kecepatan saat ini, indeks tata letak rintangan. Total save
perkiraan <4 KB — jauh di bawah cap 64 KB; diukur sprint.

- Autosave run di batas aman: tiap makan buah (throttle), pause,
  `visibilitychange`/`pagehide`. Mati menghapus snapshot run dan menulis
  terbaik dalam transaksi yang sama (slot A/B shell).
- Versioning/migrasi/korupsi mengikuti fondasi §4.2; save versi lebih baru
  ditolak jujur.
- Sync opsional: konflik dua perangkat = pilihan pemain dengan ringkasan
  terbaik per mode (fondasi §6.3); tidak ada penggabungan otomatis skor
  (run berjalan dari perangkat lain tidak ditimpa diam-diam).
- Riwayat sesi shell (maks 20 run terakhir: mode, skor, tanggal) terpisah
  dari save, untuk panel "run terakhir".

**Seed/integritas:** seed run acak CSPRNG, bukan harian — tidak ada kata/
tantangan harian di game ini v1, jadi tidak ada integritas tanggal yang
dijaga. Skor lokal bisa dikarang pemain yang mengedit save; diterima
(tanpa leaderboard/hadiah, fondasi §10) dan tidak diklaim anti-curang.

---

## 6. Teknis, budget, tes

### 6.1 Putusan teknis

Canvas 2D vanilla + rules polos TypeScript (fondasi §7.1). Satu canvas
papan, DPR cap `min(dpr, 2)`, render hanya saat bermain/beranimasi (menu
diam tidak membakar baterai), pool partikel, nol alokasi per-frame di
steady state. Chunk lazy per halaman; beranda/katalog nol chunk game.

### 6.2 Budget

- Chunk JS ≤60 KB gzip (fondasi), nol aset gambar/font/audio. UNVERIFIED
  sampai probe build.
- 60fps di Android kelas bawah: grid 21×21 + partikel ≤24 adalah beban
  kecil; gerbangnya frame time p95 ≤16,67 ms pada perangkat uji yang
  tersedia, dan tidak ada jank input (aksi masuk buffer pada event, bukan
  menunggu frame). Angka perangkat nyata UNVERIFIED sampai uji manual Aris.
- Offline sesudah kunjungan pertama, dinyatakan jujur; run tersimpan bisa
  dilanjutkan offline penuh.

### 6.3 Strategi tes

- **Rules deterministik:** seed tetap → urutan spawn buah persis (vektor
  golden), buffer arah (belokan ganda sah, 180° ditolak, buffer penuh),
  tabrakan ekor yang sedang kosong vs antrean tumbuh, pertumbuhan +3,
  bonus kedaluwarsa/nilai menurun, kecepatan per mode pada jumlah buah
  tertentu, papan penuh = win.
- **Tata letak rintangan:** flood-fill keterhubungan, spawn awal bebas,
  jumlah sel dalam rentang, simetri — untuk keenam pola.
- **Save:** round-trip snapshot run (resume menghasilkan spawn berikutnya
  yang sama), migrasi fixture, slot korup, mati membersihkan run +
  menulis terbaik atomik.
- **Simulasi panjang:** bot acak seeded 10.000 tick tanpa crash/keadaan
  mustahil (buah selalu di sel bebas, panjang = 4 + 3×buah + bonus −
  …invarian dinyatakan di tes).
- **UI:** sensus, nol tautan mati, pencarian posisi 0, overflow 390px,
  screenshot desktop + mobile direview manusia, D-pad terukur ≥52px,
  pause saat tab disembunyikan (CDP), reduced-motion/muted terbaca.

---

## 7. Konten & lisensi

Semua buatan sendiri: ular/buah/batu/pagar vektor Canvas, palet, SFX
sintesis, teks Bahasa Indonesia. Nol aset pihak ketiga, nol font baru
(font situs existing), nol lisensi baru. Nama buah/ular generik.

---

## 8. Risiko

1. **Rasa kontrol di ponsel** adalah risiko utama genre ini: swipe yang
   terlambat satu tick terasa seperti game yang curang. Mitigasi: buffer
   3 aksi, ambang swipe 24px, D-pad setara, dan uji perangkat nyata Aris
   sebagai gerbang (headless tidak bisa menilai rasa sentuh).
2. **Kecepatan maksimum 22 sel/detik** (mode Kecepatan) bisa melewati
   kemampuan baca di layar kecil; angka adalah titik awal balancing,
   disetel dari playtest, bukan dikunci dokumen.
3. **Kebosanan:** tanpa unlock/level, retensi bertumpu pada skor terbaik +
   tiga mode. Diterima untuk arcade klasik; tantangan harian seeded adalah
   pengembangan masa depan yang tidak dijanjikan v1.
4. **Interpolasi vs rules diskret** bisa menimbulkan "sudah belok tapi
   tetap mati" bila visual kepala mendahului sel rules. Mitigasi: kepala
   visual tidak pernah melewati pusat sel rules berikutnya; diuji visual
   screenshot berurutan saat sprint.

## 9. Pertanyaan terbuka untuk Aris

1. **Mode tembus dinding (wrap) sebagai mode keempat/santai** —
   rekomendasi: tidak di v1 (tiga mode cukup); tambah bila pemain meminta.
2. **Ukuran papan pilihan pemain** (kecil/besar) — rekomendasi: tidak,
   satu ukuran menjaga skor sebanding.
3. **Musik latar sintesis** — rekomendasi: tunda; SFX saja v1.
4. **Tantangan harian seeded** (papan/buah sama untuk semua hari itu) —
   rekomendasi: catat sebagai gelombang berikutnya, bukan v1.
5. Game ini sebagai **percontohan fondasi-1** — rekomendasi: ya (rules
   terkecil, membuktikan shell/save/pause/kartu).

## 10. Estimasi sprint build

Prasyarat fondasi-1 shell (atau dibangun bersamaan sebagai percontohannya,
di mana sebagian biaya adalah biaya fondasi, bukan game ini). Pembanding
sprint tool ekspansi existing: **±1 sprint** untuk game ini sendiri
(rules+Canvas+kontrol, mode/rintangan, save/resume, kartu/SEO/tes +
screenshot). Tanpa dataset/kurasi, ini game termurah dari tiga konsep ini.
Commit lokal per unit, push/deploy per milestone atas kartu Aris.
