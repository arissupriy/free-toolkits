# Congklak — Konsep Deep Game Nusantara

Tanggal konsep: 15 Desember 2026. Status: **konsep saja** — tidak ada kode,
tidak ada perubahan situs, tidak ada commit dari dokumen ini. Mengikat:
`fondasi.md` (disetujui Aris 15 Des 2026: local-first IndexedDB, login
sinkronisasi opsional, cap save 64 KB/game, shell bersama, gelombang-1 tanpa
engine, kategori ke-19 Game Nusantara, game di `/tools/<slug>/`) dan
`README.md` indeks. Skill yang dirutekan: `puzzle` (papan diskret, undo,
solver/tes posisi), `game-feel`, `game-ui-ux`, `input-systems`,
`save-systems`, `audio-design`, `game-performance-optimization`,
`impeccable`, `ponytail`. Flag `SOURCE.md` dihormati: self-host saja, tanpa
CDN, aturan Aris menang.

Verifikasi slug: `grep -rn` pola slug persis (`"congklak"` / `slug.*congklak`)
di `src/` repo pada 15 Des 2026 → **0 hasil** (exit 1), tidak ada tabrakan.
Volume pencarian keyword: **UNVERIFIED** (tidak diukur; tidak ada angka yang
dikarang di dokumen ini).

---

## 1. Identitas & SEO

| Field | Nilai |
|---|---|
| Slug / rute | `congklak` → `/tools/congklak/` |
| Nama tampil | Congklak — Dakon Tradisional |
| Genre registry | `tradisional` (papan/strategi); pemain 1–2; durasi [3, 10] menit; simpan `cloud-opsional`; offline `true`; kontrol sentuh/keyboard/mouse |
| Sesi tipikal | Mode Cepat 3–6 menit; Mode Klasik 8–15 menit (UNVERIFIED sampai playtest) |
| Gradien | Keluarga merah-bata/amber kategori; nilai persis diaudit dua arah saat sprint build (fondasi §8.1) |

- **seoTitle**: `Congklak Online — Main Dakon Tradisional vs Komputer & Berdua | free-toolkits`
- **H1**: `Congklak Online`
- **Meta description**: `Main congklak (dakon) tradisional langsung di browser: tabur biji, jalan terus, tembak lubang lawan, dan penuhi lumbungmu. Lawan komputer 4 tingkat kesulitan atau main berdua satu perangkat. Tanpa unduh, tanpa akun, bisa offline sesudah kunjungan pertama.`
- **Keywords = tags** (identik, pola existing): `congklak online`, `main congklak`,
  `dakon online`, `permainan congklak`, `congklak vs komputer`,
  `game tradisional indonesia`, `congklak berdua`.
- **Label jujur**: ini adaptasi digital aturan congklak/dakon umum 7 lubang;
  halaman menyatakan varian yang dipakai dan bahwa aturan daerah/keluarga
  bisa berbeda (lihat §3.1). Bukan klaim "aturan resmi nasional" — tidak ada
  badan resmi yang kami kutip untuk itu (UNVERIFIED bila diklaim).
- **Aman merek dagang**: "congklak/dakon" nama generik permainan rakyat;
  tidak memakai nama/aset mancala komersial Barat (mis. Kalah) sebagai merek;
  penyebutan Kalah hanya sebagai pembeda edukatif di teks bawah workspace,
  tanpa logo/aset.
- **FAQ 5** (tampil = schema = registry):
  1. *Bagaimana cara main congklak?* — Ambil semua biji dari satu lubang di
     sisimu, tabur satu-satu searah jarum jam termasuk ke lumbungmu, lewati
     lumbung lawan. Biji terakhir di lubang berisi = jalan terus; di
     lumbung = giliran lagi; di lubang kosong sisimu = tembak lubang
     seberang. Biji terbanyak di lumbung menang.
  2. *Apa beda congklak dan dakon?* — Nama daerah untuk permainan yang sama
     (dakon/dhakon di Jawa, congkak di Melayu/Sumatra, dan nama lain di
     Sulawesi/Lampung); aturan intinya sama, detail bisa beda per daerah.
  3. *Bisa main berdua?* — Bisa, satu perangkat bergantian (pass-and-play),
     tanpa akun dan tanpa internet sesudah halaman termuat.
  4. *Apakah progres tersimpan?* — Ya, di perangkat ini (IndexedDB).
     Sinkronisasi antarperangkat opsional lewat kode sinkronisasi; tanpa
     login pun game utuh.
  5. *Kenapa giliranku bisa sangat panjang?* — Aturan jalan terus: biji
     terakhir yang jatuh di lubang berisi diraup lagi dan ditabur lanjut,
     khas congklak Nusantara, berbeda dari mancala Barat yang gilirannya
     berhenti.
- **Internal links**: hub `/kategori/game-nusantara/`; sesama tradisional
  `panjat-pinang`, `adu-layangan`; refleks/acak Kategori 17 (spin-wheel,
  truth-or-dare — slug persis diverifikasi saat sprint); alat hitung/acak
  relevan hanya bila tautannya benar-benar membantu. Nol tautan mati,
  pencarian posisi 0 untuk kueri representatif (gerbang fondasi §8.3).
- Deskripsi singkat di atas workspace (papan), detail aturan/sejarah/FAQ di
  bawah workspace (aturan layout Aris).

## 2. Core loop

**Hook**: "Satu raupan bisa berputar mengelilingi papan, menembak tumpukan
lawan, dan membalikkan skor — kalau kamu menghitung jatuhnya biji terakhir."

**60 detik pertama**: halaman membuka langsung ke papan siap main (bukan
menu berlapis): papan 7+1 terisi 7 biji/lubang, tombol utama besar
**"Main vs Komputer"** dan pilihan sekunder "Berdua" + tingkat kesulitan
terakhir dipakai. Ketukan pertama pada lubang sendiri langsung menabur
dengan animasi biji jatuh satu-satu + bunyi ketukan kayu; tooltip kontekstual
satu baris menjelaskan hasil jatuhnya biji terakhir ("Jalan terus!",
"Giliran lagi!", "Tembak! +9 biji"). Pemain paham tiga aturan inti dari
pengalaman, bukan dari membaca manual. Tutorial interaktif 4 langkah tersedia
sebagai tombol "Cara main", tidak memblokir main pertama.

**Loop sesi**: pilih mode/tingkat → satu pertandingan (ronde Cepat atau
Klasik multi-ronde) → kartu hasil (skor lumbung, tembakan terbesar, rantai
jalan-terus terpanjang, gelar sesi) → "Main lagi" satu ketuk / naik tingkat /
ganti mode. Autosave di batas giliran: menutup tab di tengah pertandingan
melanjutkan posisi persis saat kembali.

**Progresi**: bukan level terkunci — congklak adalah permainan papan utuh
sejak awal (mengunci aturan di balik progres adalah pengkhianatan genre).
Progresi berupa **gelar** dari statistik kumulatif (mis. *Penabur Pemula →
Juru Hitung → Penembak Ulung → Empu Dakon*; ambang dari kemenangan vs tiap
tingkat AI + total tembakan) dan rekor pribadi. Semua tingkat AI terbuka
sejak awal; gelar hanya pengakuan, tidak membuka mekanik. Tidak ada mata
uang, tidak ada gacha (fondasi §10).

**Kurva kesulitan**: tingkat AI (§3.3) + mode Klasik (lubang terbakar membuat
papan menyusut dan endgame makin tajam). Pemain memilih sendiri; saran
adaptif halus sesudah 3 kemenangan beruntun di satu tingkat ("Naik ke
Mahir?") — saran, bukan paksaan.

**Menang/kalah/seri**: biji lumbung terbanyak menang; seri 49–49 mungkin dan
dinyatakan jujur sebagai seri. Menyerah tersedia (konfirmasi), tercatat
sebagai kalah tanpa hukuman tambahan.

## 3. Mekanik

### 3.1 Aturan tradisional: riset, varian, dan pilihan implementasi

Sumber yang diriset 15 Des 2026 (aturan ditulis ulang dengan kata sendiri;
tidak ada teks/aset kompetitor yang disalin):

1. Wikipedia, "Southeast Asian mancala" (en.wikipedia.org/wiki/Sungkâ) —
   merangkum varian 7 lubang Malaysia/Brunei/Indonesia/Filipina yang "hampir
   identik": 7 biji per lubang kecil, 98 biji total, tabur searah jarum jam,
   masuk lumbung sendiri lewati lumbung lawan, jalan terus (relay) bila
   biji terakhir jatuh di lubang berisi, giliran lagi bila jatuh di lumbung,
   tembak lubang seberang bila jatuh di lubang kosong sendiri, mati bila
   jatuh di lubang kosong lawan; ronde berakhir saat satu sisi kosong, sisa
   biji ke lawan; ronde berikut isi ulang 7/lubang dari lumbung, lubang yang
   tak terisi "terbakar" (burnt) dan dilewati; yang kalah ronde mulai ronde
   berikut; main sampai satu pemain kehilangan semua lubang/menyerah.
   Nama daerah: dakon/dhakon (Jawa), congkak (Melayu), dentuman lamban
   (Lampung), mokaotan/maggaleceng/aggalacang/nogarata (Sulawesi).
   Jumlah lubang bervariasi 3–9+ antarvarian (papan 9 lubang terdokumentasi).
2. Kalurahan Condongcatur, Sleman (condongcatursid.slemankab.go.id, halaman
   data kebudayaan "Dakon / Congklak") — sumber pemerintah desa Indonesia:
   papan 16 lubang (7+1 per sisi), 7 biji/lubang, istilah *sawah* (lubang
   kecil), *lumbung/gunung*, *andhok* (biji terakhir di lubang kosong),
   perjanjian *mbedhil* (menembak seberang) vs *gotongan*; varian baris
   7/9/11 sawah dengan biji sejumlah sawah per baris.
3. IndoBoardGames, "Cara main Congklak" — versi umum yang sama (16 lubang,
   98 biji), mencatat aturan bervariasi per daerah/keluarga.
4. The Ludarium & Mancala Fun (dakon) — menguatkan relay, tembak, lubang
   terbakar, istilah sawah/lumbung/andhok; Mancala Fun juga mencatat varian
   *mikul* (tangkap dua tetangga sama besar saat mati di sisi lawan) yang
   tidak muncul di sumber 1–3.

**Varian yang diimplementasikan (keputusan konsep)**:

- **Papan 7 lubang kecil + 1 lumbung per pemain, 7 biji per lubang kecil
  (98 total), lumbung kosong.** Alasan: varian paling umum dan terdokumentasi
  di semua sumber; papan 9/11 memperpanjang sesi dan memperkecil target
  sentuh di ponsel.
- **Tabur searah jarum jam**; lumbung pemain bawah di kiri layar (desktop),
  lawan di kanan atas — konsisten dengan sumber 1 (lumbung di sisi kiri
  pemiliknya saat menabur searah jarum jam). Cerminannya (berlawanan jarum
  jam, lumbung kanan) setara secara matematis; kami memilih satu dan
  menyatakannya, tidak mencampur.
- **Jalan terus (relay)**: biji terakhir jatuh di lubang kecil berisi (sisi
  mana pun) → raup semua biji lubang itu, lanjut menabur. Ini pembeda
  congklak Nusantara dari Kalah Barat dan jantung permainannya — wajib ada.
- **Giliran lagi**: biji terakhir jatuh tepat di lumbung sendiri → pilih
  lubang lagi, tanpa batas rantai.
- **Tembak (andhok/mbedhil)**: biji terakhir jatuh di lubang kosong sisi
  sendiri → biji itu + semua biji lubang lawan tepat seberang masuk lumbung
  sendiri (seberang kosong pun biji terakhir tetap masuk lumbung, sesuai
  sumber 1); giliran selesai.
- **Mati**: biji terakhir jatuh di lubang kosong sisi lawan → biji tinggal di
  sana, giliran selesai. Varian *mikul* (sumber 4 saja) **tidak**
  diimplementasikan v1: bukti sumbernya tunggal dan menambah aturan tangkap
  kedua yang membingungkan pemula; dicatat sebagai kandidat opsi varian
  kelak bila Aris mau.
- **Akhir ronde**: satu sisi lubang kecil kosong semua → sisa biji di sisi
  lawan masuk lumbung lawan; hitung lumbung.
- **Mode Cepat (default)**: satu ronde, selesai. Alasan: sesi 3–6 menit
  cocok kasual/SEO; mayoritas 50 dari 98 biji memastikan pemenang ronde
  jelas. Ini penyederhanaan digital yang dinyatakan jujur di UI ("Mode
  Cepat: satu ronde"), bukan diklaim sebagai aturan tradisional penuh.
- **Mode Klasik**: multi-ronde tradisional — isi ulang 7/lubang dari
  lumbung masing-masing (dari lubang terdekat lumbung sendiri, urutan tetap
  dinyatakan di bantuan), lubang tak terisi **terbakar**: ditandai visual,
  dilewati saat menabur (tidak pernah menerima biji; aturan "biji tak sengaja
  masuk lubang terbakar disita" sumber 1 tidak relevan digital karena sistem
  yang menabur), sisa biji <7 tinggal di lumbung. Yang kalah ronde memulai
  ronde berikut. Pertandingan berakhir saat satu pemain tidak bisa mengisi
  satu lubang pun (<7 biji di lumbung saat isi ulang) atau menyerah; pemenang
  = lumbung terbanyak. Batas aman digital: maks 9 ronde, lalu lumbung
  terbanyak menang (dinyatakan di bantuan; mencegah pertandingan tanpa
  akhir — UNVERIFIED apakah 9 cukup, diukur di playtest).
- **Mulai bergantian, bukan serentak**: sebagian tradisi memulai kedua
  pemain menabur serentak (sumber 1). Digital memilih giliran bergantian
  demi kejelasan, aksesibilitas, dan determinisme tes; pemain pertama
  berganti tiap pertandingan (dan di Klasik mengikuti aturan kalah-mulai).
  Keunggulan pemain pertama pada varian ini: **UNVERIFIED** — diukur dengan
  simulasi AI-vs-AI saat build; bila timpang nyata, mitigasi (ganti pemain
  pertama / aturan pie) diajukan ke Aris sebagai delta, tidak diam-diam.
- **Pengaman loop**: relay secara teori bisa sangat panjang; rules engine
  mencatat hash state tiap raupan dalam satu giliran dan membatasi 1.000
  langkah tabur per giliran. Bila state berulang persis (siklus tanpa
  kemajuan lumbung), giliran diakhiri dan kejadian dicatat di log tes —
  perilaku ini harus dibuktikan tidak pernah terpicu dalam 100.000
  pertandingan simulasi acak sebelum rilis; bila terpicu, itu bug aturan
  yang dilaporkan, bukan ditutupi.

### 3.2 Mode permainan

1. **Vs Komputer** (default): 4 tingkat (§3.3), pemain selalu sisi bawah.
2. **Berdua satu perangkat** (pass-and-play): papan tidak berputar tiap
   giliran (memutar papan memusingkan dan merusak memori posisi); indikator
   giliran besar + warna sisi aktif; nama pemain bisa diisi lokal (tidak
   dikirim ke server, fondasi §10). Undo di mode ini butuh ketukan kedua
   pemain? Tidak — ponytail: undo bebas, ini permainan santai satu sofa;
   statistik gelar tidak dihitung dari mode berdua.
3. **Tantangan posisi** (kandidat v1.1, bukan janji v1): posisi papan
   kurasi sendiri ("Tembak 12 biji dalam satu giliran") — solver `puzzle`
   memvalidasi solusi. Dicatat agar save schema menyisakan ruang; tidak
   dibangun sebelum mode inti terbukti.

### 3.3 AI: tingkat kesulitan

Rules engine murni `apply(state, lubang) -> (stateBaru, events[])` (skill
`puzzle`: papan adalah satu-satunya kebenaran, view memutar ulang events).
Satu "langkah" pencarian = satu pilihan lubang yang resolusi relay-nya
selesai penuh, jadi percabangan maks 7.

- **Pencarian**: negamax + alpha-beta, urutan langkah dari heuristik
  (giliran-lagi & tembakan besar didahulukan), tabel transposisi sederhana
  per pencarian. Batas waktu keras per langkah AI (lihat bawah) dengan
  iterative deepening: hasil kedalaman terakhir yang selesai yang dipakai.
- **Heuristik evaluasi** (dari sisi pemain yang bergerak): selisih lumbung
  ×10; biji di sisi sendiri ×1; ancaman tembak (lubang kosong sendiri
  berhadapan tumpukan lawan) sebanding isi seberang; kerentanan (tumpukan
  sendiri berhadapan lubang kosong lawan) negatif; mobilitas (jumlah lubang
  tak kosong); bonus langkah yang berakhir giliran-lagi. Bobot awal ini
  titik mulai tuning, **UNVERIFIED** sampai turnamen AI-vs-AI diukur.
- **Tingkat**:
  - *Pemula*: kedalaman 1, memilih acak berbobot dari 3 langkah teratas,
    peluang kesalahan manusiawi 35% (memilih langkah suboptimal yang masih
    masuk akal, bukan langkah bunuh diri acak total).
  - *Santai*: kedalaman 3, kesalahan 15%.
  - *Mahir*: kedalaman 5, kesalahan 5%.
  - *Empu*: kedalaman 8 (iterative, cap waktu), kesalahan 0% — tetap
    dibatasi waktu agar tidak terasa "berpikir" terlalu lama; kekuatan
    riilnya UNVERIFIED sampai diukur lawan tingkat di bawahnya (target:
    menang ≥70% vs Mahir dalam 200 partai simulasi; bila tidak, naikkan
    kedalaman/heuristik, bukan mengklaim).
- **Waktu berpikir terasa manusia**: jeda tampil 450–900 ms (acak seeded per
  pertandingan) sebelum animasi tabur AI mulai, walau pencarian selesai
  lebih cepat; cap pencarian 800 ms di perangkat lambat (iterative
  deepening menjamin ada langkah). Animasi tabur AI sama kecepatannya dengan
  pemain — tidak ada kecurangan kecepatan.
- **Keadilan**: AI tidak melihat apa pun yang tidak dilihat pemain (papan
  terbuka penuh); tidak ada RNG tersembunyi dalam aturan — satu-satunya acak
  adalah pilihan kesalahan Pemula/Santai dan jeda berpikir, dari RNG seeded
  pertandingan agar replay/tes deterministik.

### 3.4 Undo, petunjuk, skor

- **Undo**: snapshot state sebelum tiap giliran pemain (skill `puzzle`:
  undo sejak hari pertama, termasuk skor & RNG state). Vs AI: undo membatalkan
  pasangan giliran (langkah AI terakhir + langkah pemain sebelumnya) agar
  pemain kembali memegang giliran. Tanpa batas jumlah; pemakaian undo
  ditandai di kartu hasil ("menang dengan 2× undo") dan gelar tingkat Empu
  mensyaratkan tanpa undo — jujur, bukan menghukum. Input selama animasi
  tabur diabaikan (buffer satu ketukan untuk lubang berikutnya hanya bila
  giliran lagi, agar rantai terasa mulus).
- **Petunjuk** (tombol "Petunjuk"): pencarian kedalaman 5 menyorot lubang
  yang disarankan + alasan satu baris ("berakhir di lumbung: giliran lagi" /
  "menembak 9 biji"). Petunjuk tidak pernah otomatis.
- **Skor**: skor pertandingan = biji lumbung akhir. Statistik sesi: tembakan
  terbesar, rantai relay terpanjang (jumlah raupan dalam satu giliran),
  jumlah giliran-lagi. Tidak ada skor poin buatan di atas biji — biji adalah
  skornya, sesuai permainan aslinya.

## 4. UX konsep

Per-tool concept (aturan Aris): congklak adalah permainan **menghitung** —
UX-nya membuat hitungan terlihat: pratinjau jatuhnya biji, jejak tabur, dan
sorotan lubang seberang. Bukan papan statis dengan angka.

- **Layout desktop**: papan horizontal di tengah workspace (lumbung kiri
  pemain, kanan atas lawan), panel kanan: skor lumbung besar, indikator
  giliran, mode/tingkat, tombol Undo/Petunjuk/Jeda. Biji digambar sebagai
  cangkang/biji sawo vektor SVG buatan sendiri di dalam lubang kayu.
- **Layout mobile (portrait)**: papan **vertikal** dua kolom (kolom kanan
  pemain bawah→atas menuju lumbung pemain di atas; topologi & arah jarum jam
  identik, hanya diputar 90°) agar 7 lubang muat dengan target sentuh
  ≥48px pada lebar 360px — papan horizontal 7 lubang + 2 lumbung tidak muat
  ≥44px di 360px (7×44 + lumbung = >360), jadi rotasi adalah keputusan
  mobile-UX, bukan sekadar responsif. Landscape memakai horizontal.
  Aksi utama (Main lagi / lubang) ≥52px, sekunder ≥44px (fondasi §3.1).
- **Pratinjau hitung**: menekan-tahan (atau hover desktop / fokus keyboard)
  lubang sendiri menampilkan bayangan jalur tabur: titik kecil di tiap
  lubang yang akan dilewati + penanda lubang jatuhnya biji terakhir dan
  label akibatnya ("jalan terus", "tembak +9", "giliran lagi", "mati").
  Ini mengajarkan congak (menghitung dalam kepala) tanpa mengambil alih
  keputusan. Bisa dimatikan di pengaturan ("Mode congak murni") untuk
  pemain mahir. Ketuk = jalan; tekan-tahan = pratinjau, lepas tidak jalan
  (mencegah salah ketuk); alternatif non-gesture: ketuk lubang sekali untuk
  memilih+pratinjau, ketuk lagi untuk jalan (pengaturan aksesibilitas).
- **Animasi tabur**: biji jatuh **satu-satu** mengikuti events rules engine:
  tangan/bayangan raupan melayang di atas papan, tiap biji jatuh dengan
  squash kecil + ketukan kayu (pitch naik halus mengikuti hitungan, variasi
  kecil anti-repetisi). Kecepatan 140 ms/biji, bisa dipercepat ketuk layar
  (2×) atau tombol lewati animasi; reduced-motion: biji berpindah tanpa
  melayang, angka berubah bertahap tetap terbaca. Tembakan: biji seberang
  meluncur berurutan ke lumbung + pop angka "+9"; giliran lagi: cincin
  cahaya lumbung. Semua juice dari event state nyata, tier kecil/sedang/
  besar (fondasi §3.5), tidak memblokir input berikutnya.
- **HUD**: skor lumbung kedua pemain selalu terlihat (angka + batang
  proporsi 98 biji), indikator giliran dengan nama/warna sisi, hitungan biji
  per lubang sebagai angka kecil di tepi lubang (biji visual dibatasi maks
  ±12 gambar/lubang, angka adalah kebenaran — menghindari lubang penuh
  sesak tak terbaca). Warna bukan satu-satunya sinyal: label "Giliranmu" /
  "Giliran lawan" teks.
- **Menu/jeda**: stack layar shell (fondasi §3.1): jeda (lanjut, ulang,
  ganti mode, pengaturan suara/pratinjau/animasi, cara main, menyerah),
  fokus terperangkap, Esc/jeda keyboard. Pause tidak mengubah state.
- **Kartu skor PNG** 1200×630 (shell §3.6): hasil, skor lumbung, tembakan
  terbesar, tingkat AI/mode, gelar; ekspor/salin/WhatsApp pola existing.
- **Keyboard**: ←/→ (atau ↑/↓ di papan vertikal) memilih lubang, Enter jalan,
  U undo, H petunjuk, Esc jeda; fokus terlihat jelas; aria-live mengumumkan
  hasil giliran ("Kamu menembak 9 biji. Skor 31–24.").
- **Identitas visual**: kayu jati cokelat hangat, biji sawo cokelat tua /
  cangkang krem, aksen kunyit & merah bata kategori, ukiran batik geometris
  sederhana buatan sendiri sebagai tepi papan (SVG, bukan foto/aset luar).
  Kontras teks ≥4,5:1. Tidak meniru papan produk komersial mana pun.
- **SFX sintesis** (WebAudio, fondasi §3.4): ketuk biji kayu (oscillator +
  noise pendek terfilter), raup (gesekan lembut), tembak (ketuk dalam +
  denting kecil), giliran lagi (dua nada naik), menang/kalah (stinger
  gamelan-sintesis pentatonik pendek — sintesis, bukan sampel), UI klik.
  Mute sejati, slider SFX/musik terpisah; tanpa musik latar wajib (ambience
  opsional mati default — ponytail).

## 5. Save schema (≤64 KB)

Envelope fondasi §4.1; `data` congklak v1 (JSON polos):

```json
{
  "gelar": "juru-hitung",
  "statistik": { "main": 0, "menang": 0, "seri": 0, "kalah": 0,
    "perTingkat": { "pemula": [0,0], "santai": [0,0], "mahir": [0,0], "empu": [0,0] },
    "tembakanTerbesar": 0, "rantaiTerpanjang": 0, "totalTembakan": 0 },
  "pengaturan": { "tingkat": "santai", "mode": "cepat", "pratinjau": true,
    "kecepatanAnimasi": 1, "suara": true },
  "pertandingan": null
}
```

`pertandingan` saat berjalan: `{ mode, tingkat, papan: [16 angka], giliran,
ronde, lubangTerbakar: [bool×14], seed, undoDipakai, mulaiMs }` — papan 16
angka kecil; total save terukur target <2 KB, jauh di bawah cap 64 KB
(dibuktikan tes ukuran saat build, bukan diklaim). Yang disinkronkan: seluruh
`data` di atas (statistik + pertandingan berjalan) sebagai satu blob;
konflik dua perangkat mengikuti fondasi §6.3 dengan ringkasan "statistik &
pertandingan terakhir". Versi skema integer + migrasi berantai + fixture
(fondasi §4.2). Riwayat 20 hasil terakhir terpisah pola `riwayat.ts`
(fondasi §3.6), bukan di dalam save cloud.

**Anti-cheat stance jujur**: save lokal bisa diedit pemain; tidak ada
leaderboard global/hadiah, jadi tidak ada yang perlu dilindungi server
(fondasi §1.2). Gelar adalah pengakuan lokal. Checksum kode cadangan hanya
deteksi korupsi salin-tempel, bukan anti-cheat.

**Seeded RNG**: satu RNG seeded per pertandingan untuk kesalahan AI + jeda
berpikir; seed disimpan di save pertandingan agar lanjut/replay identik.
Aturan papan sendiri deterministik penuh tanpa RNG.

## 6. Teknologi, budget, tes

- **Verdict fondasi**: DOM/SVG + vanilla TypeScript + WAAPI, tanpa engine,
  tanpa Canvas (16 lubang = tombol aksesibel gratis). Rules engine modul
  polos tanpa DOM, diuji Node.
- **Budget**: chunk JS game ≤60 KB gzip (fondasi §7.3, diukur saat build);
  nol aset gambar eksternal (SVG inline); animasi transform/opacity saja;
  frame budget shell §3.2 (16,67 ms; congklak tidak punya loop render
  kontinu — hanya animasi event, jadi budget longgar; tetap ukur p95 saat
  animasi tabur terpanjang di Android kelas bawah, target 60 fps).
- **Offline**: sesudah kunjungan pertama (fondasi §8.5), dinyatakan jujur.
- **Tes deterministik**:
  - Vektor aturan dari posisi yang diketahui: posisi awal (tiap lubang
    pilihan → state hasil persis), relay berantai, tembak (seberang isi &
    kosong), mati, giliran-lagi berantai, akhir ronde + sisa ke lawan, isi
    ulang Klasik + lubang terbakar dilewati, seri 49–49. Tiap vektor =
    papan masuk, langkah, papan keluar, events — ditulis dari aturan §3.1,
    bukan dari output kode.
  - Invarian: total biji selalu 98 di setiap state; 100.000 pertandingan
    acak seeded selesai tanpa loop/crash; undo hash bolak-balik 1.000×
    (pola skill `puzzle`).
  - AI: turnamen antar-tingkat seeded (target §3.3), cap waktu langkah
    dihormati di CPU ter-throttle.
  - Save: round-trip, migrasi fixture, slot korup → cadangan, ukuran < cap.
  - UI: sensus existing, audit overflow mobile 390px, screenshot desktop +
    mobile (papan vertikal & horizontal, pratinjau, tembakan, kartu hasil)
    sebagai gerbang sebelum commit (aturan Aris), target sentuh terukur
    rendered ≥44/≥52px, reduced-motion & muted tetap terbaca.

## 7. Konten, data, lisensi

- Semua visual buatan sendiri (SVG/CSS), SFX sintesis, teks Bahasa Indonesia
  ditulis sendiri. Aturan permainan rakyat adalah folklor/genre (fondasi
  §10); sumber §3.1 dikutip sebagai rujukan, teksnya tidak disalin.
- Nama daerah & istilah (dakon, sawah, lumbung, andhok) dipakai sebagai
  istilah budaya generik dengan penjelasan; tidak ada klaim afiliasi museum/
  lembaga mana pun.
- Font: pola existing OFL self-hosted subset; tidak ada font/aset baru
  khusus game ini (ponytail).

## 8. Risiko, pertanyaan terbuka, estimasi sprint

**Risiko**: (1) relay sangat panjang membuat giliran terasa lama — mitigasi
kecepatan animasi + lewati; diukur distribusi panjang giliran di simulasi.
(2) Keunggulan pemain pertama UNVERIFIED (§3.1). (3) Papan vertikal mobile
membingungkan pemain yang terbiasa horizontal — screenshot review + playtest
Aris menentukan; alternatifnya papan horizontal dengan lubang 44px dan
lumbung di baris skor (dicatat, bukan dipilih diam-diam). (4) AI Empu
kedalaman 8 mungkin terlalu lemah/kuat — turnamen terukur sebelum klaim.

**Pertanyaan untuk Aris**:
1. Mode default Cepat satu ronde (rekomendasi) atau Klasik tradisional
   sebagai default demi keaslian, dengan Cepat sebagai opsi?
2. Pratinjau jalur tabur default menyala (mengajarkan hitungan) atau mati
   (congak murni seperti main sungguhan)?
3. Papan mobile vertikal (rekomendasi demi target sentuh) diterima?
4. Varian *mikul* dan papan 9 lubang: lewati v1 (rekomendasi) atau masuk
   sebagai opsi varian sejak awal?
5. Gelar dari statistik cukup sebagai progresi, atau Aris mau liga/level
   tantangan posisi sejak v1?

**Estimasi sprint build** (relatif terhadap sprint tool existing; satu game =
satu unit commit terverifikasi, di luar sprint fondasi shell/save): rules
engine + tes vektor (0,5 sprint), AI + turnamen tuning (0,5), UI papan +
animasi + pratinjau + screenshot gate (1), integrasi save/kartu/SEO (0,5).
Total ±2,5 sprint tool setara — congklak kandidat game percontohan fondasi-1
(fondasi §9.2) karena rules-nya paling teruji deterministik. Estimasi kasar,
UNVERIFIED sampai sprint fondasi selesai.
