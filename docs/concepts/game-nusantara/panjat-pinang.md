# Panjat Pinang — Konsep Deep Game Nusantara

Tanggal konsep: 15 Desember 2026. Status: **konsep saja** — tidak ada kode,
tidak ada perubahan situs, tidak ada commit dari dokumen ini. Mengikat:
`fondasi.md` (disetujui Aris 15 Des 2026: local-first IndexedDB, login
sinkronisasi opsional, cap save 64 KB/game, shell bersama, gelombang-1 tanpa
engine — Canvas 2D untuk game ini, kategori ke-19 Game Nusantara, game di
`/tools/<slug>/`) dan `README.md` indeks. Skill yang dirutekan: `game-feel`,
`game-ui-ux`, `input-systems`, `save-systems`, `procedural-gen` (variasi
licin seeded), `audio-design`, `game-performance-optimization`, `impeccable`,
`ponytail`. Flag `SOURCE.md` dihormati: self-host saja, tanpa CDN, aturan
Aris menang.

Verifikasi slug: `grep -rn` pola slug persis di `src/` repo pada 15 Des 2026
→ **0 hasil**, tidak ada tabrakan. Volume pencarian keyword: **UNVERIFIED**.

Konteks budaya (diriset 15 Des 2026, ditulis ulang dengan kata sendiri):
panjat pinang adalah lomba khas perayaan 17 Agustus — batang pinang tinggi
dilumuri pelicin, hadiah digantung di puncak pada roda/bambu melingkar,
peserta beregu membentuk tangga manusia untuk mencapainya (antara lain
dirangkum INSTIKI dan Telkom Indonesia; tinggi batang lazim disebut 6–8 m).
Sejarahnya berlapis dan diperdebatkan (hiburan kolonial *de Klimmast* sejak
sekitar 1930-an, kemiripan dengan tradisi tiang licin di Tiongkok/Eropa);
makna kini dirayakan sebagai gotong royong dan perjuangan kemerdekaan.
Halaman game menyatakan lapisan ini secara jujur dan singkat di teks bawah
workspace — merayakan semangat 17-an tanpa mengklaim asal-usul tunggal yang
belum pasti (detail sejarah: UNVERIFIED untuk klaim definitif, jadi teks
memakai bahasa "diperdebatkan/beragam versi").

---

## 1. Identitas & SEO

| Field | Nilai |
|---|---|
| Slug / rute | `panjat-pinang` → `/tools/panjat-pinang/` |
| Nama tampil | Panjat Pinang — Lomba 17-an |
| Genre registry | `tradisional` (refleks/timing); pemain 1; durasi [1, 3] menit; simpan `cloud-opsional`; offline `true`; kontrol sentuh/keyboard/mouse |
| Sesi tipikal | Satu panjatan 45–90 detik; sesi 3–5 panjatan = 3–7 menit (UNVERIFIED sampai playtest) |
| Gradien | Keluarga merah-bata/amber kategori; nilai persis diaudit dua arah saat sprint build |

- **seoTitle**: `Panjat Pinang Online — Game Lomba 17 Agustus, Raih Hadiah di Puncak | free-toolkits`
- **H1**: `Panjat Pinang Online`
- **Meta description**: `Main panjat pinang online: panjat batang licin dengan irama pegangan kiri-kanan, jaga stamina, jangan meluncur turun, dan rebut hadiah di puncak. Game lomba 17-an langsung di browser, tanpa unduh, tanpa akun, bisa offline sesudah kunjungan pertama.`
- **Keywords = tags** (identik): `panjat pinang online`, `game panjat pinang`,
  `lomba 17 agustus online`, `game 17an`, `panjat pinang game`,
  `permainan tradisional indonesia`.
- **Label jujur**: adaptasi kasual satu pemain dari lomba beregu; halaman
  menyatakan ini permainan timing, bukan simulasi fisika panjat sungguhan,
  dan hadiahnya fiktif (tanpa hadiah nyata/uang — fondasi §10). Keselamatan:
  teks mengingatkan panjat pinang sungguhan butuh pengawasan & pengaman;
  game tidak mengajarkan teknik memanjat tiang licin sungguhan.
- **Aman merek dagang**: nama generik lomba rakyat; hadiah digambar generik
  (sepeda, kipas, ember, sembako) tanpa merek dagang apa pun.
- **FAQ 5** (tampil = schema = registry):
  1. *Bagaimana cara mainnya?* — Ketuk tombol Kiri dan Kanan bergantian
     mengikuti irama pegangan untuk memanjat; ketukan tepat di zona hijau
     memberi pegangan kuat, meleset membuatmu meluncur. Jaga stamina, capai
     puncak sebelum waktu habis, rebut hadiah.
  2. *Kenapa aku meluncur turun?* — Batangnya licin: pegangan lemah atau
     stamina habis membuat gesekan kalah dari gravitasi. Berhenti sejenak di
     titik istirahat untuk memulihkan stamina.
  3. *Apakah harus swipe?* — Tidak. Tombol besar Kiri/Kanan adalah cara
     utama; swipe ke atas dan keyboard (A/D atau ←/→) adalah alternatif.
  4. *Bisa main tanpa internet/akun?* — Bisa, sesudah halaman termuat
     pertama kali; progres tersimpan di perangkat, sinkronisasi opsional.
  5. *Apa hadiahnya?* — Hadiah fiktif dalam game (poin & koleksi piala
     kampung); tidak ada hadiah nyata, uang, atau undian.
- **Internal links**: hub kategori; `congklak`, `adu-layangan`; Kategori 17
  refleks/acak (spin-wheel dkk., slug diverifikasi saat sprint); Kategori 16
  tes refleks bila relevan. Nol tautan mati.
- Deskripsi singkat di atas workspace (panggung panjat), sejarah/cara/FAQ di
  bawah.

## 2. Core loop

**Hook**: "Batangnya licin, hadiahnya melambai di puncak, seluruh kampung
bersorak — satu pegangan meleset dan kamu meluncur turun di depan semua
orang."

**60 detik pertama**: panggung langsung tampil — lapangan kampung sore hari,
batang pinang menjulang keluar layar atas, hadiah berputar pelan di puncak
yang terlihat sebagai siluet jauh, regu teman di dasar membentuk tangga
manusia, penonton di sisi. Tombol utama **"Mulai Panjat"** ≥56px. Ketukan
pertama: teman mengangkatmu (boost awal gotong royong), lalu prompt irama
Kiri-Kanan muncul dengan zona hijau lebar di level pertama — pemain naik
beberapa meter dalam 10 detik pertama, merasakan licin pertama yang hanya
meluncurkan sedikit (tidak menghukum), dan melihat penanda ketinggian
melewati atap warung. Tutorial = level 1 itu sendiri, bukan layar teks.

**Loop sesi**: pilih tiang (level) → panjat melawan waktu & stamina → capai
puncak & rebut hadiah / waktu habis / menyerah → kartu hasil (ketinggian
maks, waktu, hadiah, skor, sorakan penonton) → "Panjat lagi" / tiang
berikutnya. Gagal tetap memberi skor ketinggian — tidak ada layar kalah
kosong.

**Progresi**: 8 tiang berurutan sebagai "liga kampung" (Lapangan RT → Alun-
Alun Kecamatan → … → Tiang Kemerdekaan), membuka tiang berikut dengan
mencapai puncak tiang sebelumnya (atau ketinggian ambang, agar tidak
terkunci total). Gelar dari koleksi hadiah & rekor waktu (*Jagoan RT →
Legenda 17-an*). Semua tiang yang sudah terbuka bisa dimainkan ulang untuk
skor. Tidak ada mata uang/gacha; hadiah koleksi murni pajangan profil lokal.

**Kurva kesulitan**: tiang makin tinggi, zona hijau irama menyempit, licin
makin parah (meluncur lebih cepat/jauh), stamina terkuras lebih cepat, titik
istirahat lebih jarang, gangguan angin penonton? (goyangan batang) muncul di
tiang akhir. Kesulitan naik lewat parameter terukur (§3), satu variabel
dominan per tiang agar pemain belajar (skill `puzzle` soal urutan mekanik
diterapkan longgar: ajarkan → uji → gabungkan).

**Menang/kalah**: menang = mencapai zona puncak dan menahan pegangan 1 detik
untuk merebut satu hadiah (pilih hadiah dengan ketuk saat di puncak — momen
perayaan). Kalah = waktu habis sebelum puncak; skor tetap dihitung dari
ketinggian tertinggi. Meluncur ke tanah bukan kalah langsung — naik lagi
selama waktu & stamina memungkinkan (kegagalan lunak, sesuai lomba aslinya
yang penuh percobaan ulang dan tawa).

## 3. Mekanik

### 3.1 Model timing/fisika (sederhana, jujur, deterministik)

Simulasi 1D vertikal + pegangan; bukan fisika rigid-body. State per tick
(timestep tetap 60 Hz, akumulator shell §3.2):

- `tinggi` (m), `kecepatan` (m/s), `stamina` 0–100, `pegangan` 0–1,
  `sisiBerikut` (kiri/kanan), `faseIrama` (0–1 berputar dengan tempo level).
- **Irama pegangan**: penanda berayun pada meter irama; zona hijau (pegangan
  kuat), kuning (lemah), merah (meleset). Menekan tombol sisi yang benar saat
  penanda di hijau: `pegangan=1`, impuls naik `+vNaik`, stamina −kecil.
  Kuning: impuls separuh, pegangan 0,5. Merah / sisi salah: tanpa impuls,
  pegangan turun, stamina −besar. Tempo irama naik perlahan seiring
  ketinggian (batang makin licin di atas — lapisan pelicin terasa).
- **Licin & gravitasi**: tiap tick `kecepatan -= gEfektif × (1 − pegangan×gesekan) × dt`;
  pegangan meluruh eksponensial sesudah tiap ketukan, jadi berhenti menekan =
  meluncur makin cepat. `gesekan` per level (licin). Kecepatan meluncur
  dibatasi `vLuncurMaks` agar tetap terbaca dan bisa diselamatkan ketukan
  hijau beruntun (rem pegangan: ketukan hijau saat meluncur mengurangi
  kecepatan turun lebih dulu sebelum menaikkan — terasa seperti mencengkeram).
- **Stamina**: terkuras oleh ketukan (meleset lebih boros) dan oleh menahan
  posisi melawan luncuran; pulih saat diam berpegangan di **titik istirahat**
  (simpul tali/bendera kecil tiap ±2 m, ditandai visual) atau sangat lambat
  saat pegangan kuat tanpa menekan. Stamina 0 = pegangan maks 0,3 (hampir
  pasti meluncur ke titik istirahat terdekat di bawah — checkpoint lunak,
  bukan jatuh bebas ke tanah dari puncak, kecuali meleset beruntun).
- **Boost regu (gotong royong)**: di dasar (0–1,5 m) teman membentuk tangga:
  ketukan pertama memberi impuls besar; bila meluncur kembali ke zona regu,
  mereka menangkapmu (tidak ada cedera, animasi komedi ringan) dan boost
  bisa dipakai lagi sesudah jeda 3 detik. Ini memasukkan unsur beregu lomba
  asli ke adaptasi satu pemain secara jujur.
- **Goyangan** (tiang ≥5): batang bergoyang sinusoidal seeded; saat goyangan
  puncak, zona hijau menyempit sesaat — ditandai bendera berkibar & bunyi
  derit agar adil dan terbaca, bukan acak tersembunyi.
- **Variasi licin prosedural**: peta `gesekan(tinggi)` per tiang dibangkitkan
  dari seed level (value noise 1D, skill `procedural-gen`: satu RNG seeded
  milik generator, hasil plain data) — petak ekstra licin ditandai kilau
  minyak lebih terang di batang, jadi pemain membaca batang, bukan menebak.
  Seed tetap per level = semua pemain menghadapi tiang yang sama; mode
  "Tiang Acak Harian" (seed tanggal WIB, pola fondasi D-5) kandidat v1.1.
- **Waktu**: batas per tiang (mis. 60–120 dtk naik mengikuti tinggi);
  sisa waktu jadi bonus skor. Tanpa waktu tak terbatas di mode liga; mode
  Santai tanpa batas waktu untuk anak/aksesibilitas (skor ditandai Santai).

Parameter awal (titik tuning, **UNVERIFIED** sampai playtest): tiang 1:
tinggi 6 m, tempo 0,9 ketuk/dtk, zona hijau 40% meter, gesekan 0,85,
stamina 100, waktu 75 dtk. Tiang 8: 14 m, tempo 1,6/dtk, zona hijau 18%,
gesekan 0,55, waktu 120 dtk. Target terukur: pemain baru menyelesaikan
tiang 1 dalam ≤3 percobaan; tiang 8 menantang tapi selesai <5 menit total
percobaan bagi pemain mahir — dibuktikan playtest, bukan diklaim.

### 3.2 Input touch-first + alternatif non-gesture

- **Utama (non-gesture)**: dua tombol besar **KIRI** dan **KANAN** di kiri-
  bawah & kanan-bawah layar (≥72px tinggi, zona jempol), ditekan bergantian
  mengikuti sisi yang ditunjuk prompt (tangan karakter & tombol menyala).
  Ini keputusan desain utama: tap bergantian = memanjat dengan dua tangan,
  terbaca, satu tangan pun bisa (dua tombol berdekatan di satu sisi sebagai
  pengaturan kidal/aksesibilitas), dan tidak menuntut swipe presisi.
- **Alternatif gesture**: swipe ke atas bergantian sisi layar (kiri/kanan)
  dipetakan ke aksi yang sama; swipe tidak pernah wajib (fondasi §3.3:
  alternatif non-gesture untuk setiap gesture — di sini tombol adalah
  primernya).
- **Keyboard**: A/D atau ←/→ untuk kiri/kanan, Space untuk boost/rebut
  hadiah, Esc jeda. Mouse: klik tombol yang sama. Gamepad: LB/RB atau
  D-pad kiri/kanan (binding data shell, fondasi §3.3).
- Aksi bernama `pegang-kiri`, `pegang-kanan`, `rebut`, `jeda`; edge-triggered
  dengan buffer 0,12 dtk agar ketukan sedikit awal tetap terhitung pada
  fase iramanya. `touch-action: none` di panggung; tidak ada scroll/zoom
  tak sengaja. Prompt mengikuti perangkat input terakhir.
- **Aksesibilitas motorik**: pengaturan tempo lambat (×0,7), zona hijau
  diperlebar, mode satu tombol (ketuk di mana saja bergantian otomatis
  sisinya — hanya timing yang diuji) dan mode Santai tanpa waktu. Skor mode
  bantuan ditandai jujur di kartu, tanpa mengunci progresi.

### 3.3 Ronde, skor, hadiah

- Satu panjatan = satu ronde. Skor = ketinggian maks (m ×100) + bonus puncak
  1.000 + sisa waktu (dtk ×10) + bonus pegangan sempurna beruntun
  (combo ×25, putus saat meleset) − penalti meluncur ke tanah (50, maks
  3×). Angka persis tuning playtest (UNVERIFIED).
- Hadiah di puncak: 5–7 hadiah generik tergantung tiang (sembako, ember,
  kipas, sepeda mini, TV tabung nostalgia, bendera pusaka untuk tiang
  terakhir); pemain memilih satu saat merebut; koleksi tersimpan. Hadiah
  lebih "mewah" di tiang lebih tinggi — koleksi, bukan ekonomi.
- Framing 17-an: bendera merah-putih, umbul-umbul, penonton bersorak
  (teks sorakan Bahasa Indonesia: "Ayo! Sedikit lagi!"), musik/sfx perayaan
  sintesis. Di luar Agustus tetap dimainkan sebagai lomba kampung — tidak
  dikunci musiman (SEO & kesenangan sepanjang tahun); banner musiman hanya
  kosmetik bila Aris mau.

## 4. UX konsep

Per-tool concept: panjat pinang adalah **ketegangan vertikal di depan
penonton** — UX-nya kamera yang mengikuti naik, tanah yang menjauh, sorakan
yang membesar, dan hadiah yang makin dekat. Bukan meter timing abstrak.

- **Panggung Canvas 2D** portrait-utama (mobile): batang di tengah, kamera
  vertikal mengikuti karakter dengan look-ahead ke atas (hadiah masuk frame
  saat mendekati puncak), parallax latar (langit sore, atap kampung, pohon,
  penonton di dasar yang mengecil). Desktop: panggung portrait di tengah
  dengan panel samping (skor, tiang, koleksi) — tidak memaksa landscape
  untuk permainan vertikal.
- **Karakter & regu**: figur vektor canvas-drawn sederhana bergaya flat
  Nusantara (kaus merah-putih, ikat kepala), animasi prosedural: tangan
  meraih bergantian sesuai ketukan, kaki mengunci batang, badan meluncur
  dengan goresan minyak & ekspresi panik komedi saat luncur panjang, teman
  regu di dasar melompat menyemangati. Squash/stretch visual saja, kembali
  persis ke rest (fondasi §3.5).
- **HUD**: meter irama melengkung di sekitar karakter (bukan di pojok —
  mata tetap di aksi) dengan zona hijau/kuning/merah + ikon tangan sisi
  berikut; batang stamina vertikal di sisi batang; penanda ketinggian
  (garis meter + label "4,2 m — setinggi atap warung!"); waktu & skor di
  atas dalam safe-area; combo pegangan sempurna sebagai pop angka kecil.
  Warna bukan satu-satunya sinyal: zona irama juga bertekstur/berlabel dan
  bunyi ketukan berbeda per kualitas pegangan.
- **Juice tier** (fondasi §3.5): kecil — ketukan hijau: percik minyak +
  bunyi cengkeram; sedang — combo 5: sorakan penonton membesar, umbul-umbul
  berkibar; besar — rebut hadiah: konfeti merah-putih (pakai ulang
  `konfeti.ts`), hit-stop singkat, hadiah terangkat. Meluncur: garis
  kecepatan + derit, trauma shake kecil hanya saat tertangkap regu.
  Reduced-motion: tanpa shake/konfeti besar, kamera mengikuti tanpa
  overshoot, outcome tetap terbaca; reduce-flash dihormati.
- **Menu/jeda**: stack shell; jeda membekukan simulasi (delta dibuang saat
  resume), pilihan lanjut/ulang/ganti tiang/pengaturan (tempo, satu tombol,
  suara)/cara main. Pause otomatis saat tab tersembunyi.
- **Kartu skor PNG** 1200×630: tiang, ketinggian/waktu/hadiah, gelar,
  ilustrasi batang & hadiah; ekspor/salin/WhatsApp pola existing.
- **SFX sintesis**: cengkeram kayu (noise terfilter pendek), meluncur
  (derit menurun), sorakan penonton (noise band-pass berlapis, membesar
  mengikuti ketinggian/combo — ducking di bawah stinger), peluit panitia
  saat mulai/selesai, denting hadiah, stinger menang pentatonik sintesis.
  Tanpa sampel eksternal; mute sejati; AudioContext dari gesture "Mulai".
- Target sentuh: tombol Kiri/Kanan ≥72px, utama ≥52px, sekunder ≥44px;
  safe-area `env(safe-area-inset-*)` untuk HUD (fondasi §3.1).

## 5. Save schema (≤64 KB)

Envelope fondasi §4.1; `data` v1:

```json
{
  "tiangTerbuka": 1,
  "gelar": "jagoan-rt",
  "rekor": { "1": { "skor": 0, "waktuMs": 0, "tinggiMaks": 0 } },
  "koleksiHadiah": ["ember"],
  "statistik": { "panjatan": 0, "puncak": 0, "luncurKeTanah": 0, "comboTerbaik": 0 },
  "pengaturan": { "tempo": 1, "satuTombol": false, "santai": false, "suara": true }
}
```

Rekor 8 tiang + koleksi ≤40 id hadiah: target <3 KB terukur, jauh di bawah
64 KB. Yang disinkronkan: seluruh `data`. Versi integer + migrasi + fixture
(fondasi §4.2). Riwayat 20 panjatan terakhir terpisah pola `riwayat.ts`.

**Anti-cheat jujur**: skor lokal bisa diedit; tanpa leaderboard global/
hadiah nyata, tidak ada yang dilindungi server (fondasi §1.2). Seed level
tetap membuat skor antarperangkat sebanding secara kasual, bukan kompetitif
resmi. **Seeded RNG**: peta licin & goyangan dari seed level; sorakan/
partikel dari RNG kosmetik terpisah agar tidak mengganggu determinisme
simulasi.

## 6. Teknologi, budget, tes

- **Verdict fondasi**: Canvas 2D vanilla + TypeScript, tanpa engine.
  Simulasi modul polos (state + `step(state, aksi, dt)`) terpisah dari
  render, timestep tetap 60 Hz akumulator, delta ter-clamp.
- **Budget**: chunk ≤60 KB gzip terukur; 60 fps di Android kelas bawah:
  frame 16,67 ms dengan sub-budget shell §3.2, DPR cap `min(dpr,2)` (1,5
  bila fill-heavy terbukti), partikel ter-pool (maks ±120 hidup), nol
  alokasi per-frame di steady state, latar parallax digambar dari path
  vektor yang di-cache ke offscreen canvas per ukuran. Ukur frame time
  p95/p99 pada adegan terburuk (puncak + konfeti + sorakan), bukan FPS
  sesaat (skill `game-performance-optimization`).
- **Offline**: sesudah kunjungan pertama, dinyatakan jujur (fondasi §8.5).
- **Tes deterministik**:
  - Simulasi seeded: urutan aksi terekam (ketukan pada tick tertentu) →
    ketinggian/skor akhir persis; replay identik 100×.
  - Invarian: stamina 0–100, tinggi ≥0, kecepatan luncur ≤ cap, combo reset
    benar, boost regu cooldown benar, rebut hanya di zona puncak.
  - Generator peta licin: 8 seed level menghasilkan peta dalam rentang
    gesekan yang dinyatakan; sweep 1.000 seed mode acak tanpa petak mustahil
    (gesekan di bawah ambang minimum beruntun >1 m ditolak & dibangkitkan
    ulang dengan seed turunan — skill `procedural-gen`).
  - Input: buffer ketukan, sisi salah, satu-tombol, keyboard — unit tes
    pemetaan aksi.
  - Save round-trip/migrasi/korupsi/ukuran; sensus; overflow mobile 390px;
    screenshot desktop+mobile (dasar, tengah meluncur, puncak rebut, kartu
    hasil) gerbang sebelum commit; reduced-motion/muted terbaca.

## 7. Konten, data, lisensi

- Semua visual canvas-drawn buatan sendiri, SFX sintesis, teks sorakan &
  nama tiang/hadiah kurasi sendiri. Tidak ada foto lomba, logo sponsor,
  atau merek hadiah. Istilah & framing 17-an adalah budaya publik; teks
  sejarah ditulis hati-hati sesuai catatan ketidakpastian di kepala dokumen.
- Tidak ada konten musiman berbayar, tidak ada iklan dalam game.

## 8. Risiko, pertanyaan terbuka, estimasi sprint

**Risiko**: (1) tap bergantian terasa repetitif/monoton sesudah beberapa
tiang — mitigasi goyangan, petak licin terbaca, combo, hadiah pilihan;
playtest menentukan apakah perlu mekanik tambahan (mis. tahan untuk
beristirahat aktif). (2) Frustrasi meluncur jauh — checkpoint titik
istirahat & kegagalan lunak; ukur tingkat penyelesaian tiang 1. (3) Sensitivitas
sejarah kolonial — teks jujur & merayakan makna kini, tanpa mengejek peserta;
review Aris atas copy sejarah sebelum rilis. (4) Keselamatan: jangan sampai
game terkesan menganjurkan panjat tiang licin sungguhan tanpa pengaman —
disclaimer singkat di bantuan.

**Pertanyaan untuk Aris**:
1. Input utama tap Kiri/Kanan bergantian (rekomendasi) diterima, atau Aris
   membayangkan tahan-lepas / swipe sebagai primer?
2. 8 tiang liga kampung cukup, atau mau mode tiang acak harian sejak v1?
3. Nada komedi meluncur (ekspresi panik, tertangkap regu) sesuai selera,
   atau lebih heroik/serius?
4. Copy sejarah: seberapa dalam lapisan kolonial dibahas di halaman?
5. Mode Santai tanpa waktu & satu tombol sejak v1 (rekomendasi aksesibilitas)
   atau menyusul?

**Estimasi sprint build** (di luar fondasi shell/save): simulasi + generator
+ tes (0,5), panggung Canvas + karakter/kamera/parallax (1), input/HUD/juice/
audio + screenshot gate (0,5–1), integrasi save/kartu/SEO (0,5). Total
±2,5–3 sprint tool setara; tuning rasa (tempo/licin/stamina) adalah risiko
jadwal terbesar, bukan kode. UNVERIFIED sampai prototipe dimainkan.
