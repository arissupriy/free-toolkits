# Adu Layangan — Konsep Deep Game Nusantara

Tanggal konsep: 15 Desember 2026. Status: **konsep saja** — tidak ada kode,
tidak ada perubahan situs, tidak ada commit dari dokumen ini. Mengikat:
`fondasi.md` (disetujui Aris 15 Des 2026: local-first IndexedDB, login
sinkronisasi opsional, cap save 64 KB/game, shell bersama, gelombang-1 tanpa
engine — Canvas 2D untuk game ini, kategori ke-19 Game Nusantara, game di
`/tools/<slug>/`) dan `README.md` indeks. Skill yang dirutekan: `game-feel`,
`game-ui-ux`, `input-systems`, `save-systems`, `procedural-gen` (angin seeded),
`audio-design`, `game-performance-optimization`, `impeccable`, `ponytail`.
Flag `SOURCE.md` dihormati: self-host saja, tanpa CDN, aturan Aris menang.

Verifikasi slug: `grep -rn` pola slug persis di `src/` repo pada 15 Des 2026
→ **0 hasil**, tidak ada tabrakan. Volume pencarian keyword: **UNVERIFIED**.

Konteks budaya (diriset 15 Des 2026, ditulis ulang dengan kata sendiri):
layangan aduan adalah layangan kertas kecil berbentuk belah ketupat yang
diadu satu lawan satu; benangnya dilapisi *gelasan* (serbuk kaca halus +
perekat) sehingga benang yang saling bersilangan dan bergesekan bisa
memutus benang lawan — yang putus kalah, yang tetap terbang menang. Teknik
inti yang dikenal luas: *tarik* (menarik benang cepat untuk menggerus) dan
*ulur* (mengulur benang agar benang lawan yang menarik justru tergerus),
ditambah manuver posisi/ketinggian dan membaca angin (dirangkum antara lain
oleh UIN Sunan Kalijaga dan buku anak Kemendikdasmen *Sambitan*; istilah
daerah lain: sambitan di Jawa Timur). Catatan jujur: sudah ada game web adu
layangan lain di internet — konsep ini tidak menyalin mekanik, teks, aset,
atau tata letak produk mana pun; desain di bawah diturunkan dari permainan
tradisionalnya dan fondasi kita.

**Keselamatan (wajib di halaman)**: benang gelasan sungguhan tajam dan
berbahaya (melukai tangan, pengendara motor, tersangkut kabel listrik).
Halaman menyatakan game ini cara aman merasakan adu layangan, dan mengimbau
tidak bermain layangan dekat jalan/kabel listrik serta tidak memakai benang
gelasan di ruang publik. Ini bukan hiasan — bagian dari label jujur.

---

## 1. Identitas & SEO

| Field | Nilai |
|---|---|
| Slug / rute | `adu-layangan` → `/tools/adu-layangan/` |
| Nama tampil | Adu Layangan — Duel Benang Gelasan |
| Genre registry | `tradisional` (duel/arkade); pemain 1 (vs AI); durasi [2, 5] menit; simpan `cloud-opsional`; offline `true`; kontrol sentuh/keyboard/mouse |
| Sesi tipikal | Satu duel best-of-3: 2–4 menit; liga 3 lawan: ±10 menit (UNVERIFIED sampai playtest) |
| Gradien | Keluarga merah-bata/amber kategori; nilai persis diaudit dua arah saat sprint build |

- **seoTitle**: `Adu Layangan Online — Duel Layangan Aduan, Tarik-Ulur Benang Gelasan | free-toolkits`
- **H1**: `Adu Layangan Online`
- **Meta description**: `Main adu layangan online: terbangkan layangan aduanmu, silangkan benang gelasan dengan lawan, dan putuskan benangnya dengan teknik tarik dan ulur membaca angin. Duel vs komputer langsung di browser, tanpa unduh, tanpa akun, bisa offline sesudah kunjungan pertama.`
- **Keywords = tags** (identik): `adu layangan online`, `game layangan`,
  `layangan aduan`, `adu layang layang`, `benang gelasan`,
  `game tradisional indonesia`.
- **Label jujur**: simulasi kasual yang disederhanakan (lihat §3.4 kejujuran
  fisika), bukan simulator aerodinamika; lawan adalah AI, bukan pemain
  daring; benang gelasan hanya fiktif di layar.
- **Aman merek dagang**: nama generik permainan rakyat; motif layangan
  buatan sendiri, tanpa logo/tim/merek benang apa pun.
- **FAQ 5** (tampil = schema = registry):
  1. *Bagaimana cara menang adu layangan?* — Silangkan benangmu dengan
     benang lawan, lalu gerus benangnya sampai putus memakai tarik dan ulur
     pada saat yang tepat. Benang lawan putus = kamu menang; benangmu putus
     = kalah.
  2. *Apa beda tarik dan ulur?* — Tarik: menarik benang cepat untuk
     menggerus, kuat bila posisimu lebih tinggi. Ulur: mengulur benang saat
     lawan menarik, agar benang lawan yang bergerak tergerus benangmu.
     Salah membaca lawan membuat benangmu sendiri yang terkikis.
  3. *Bagaimana mengendalikan layangan?* — Seret untuk mengarahkan layangan,
     tahan tombol Tarik/Ulur (atau tombol keyboard) untuk teknik benang.
     Ada juga tombol arah sebagai alternatif tanpa seret.
  4. *Apakah anginnya acak?* — Angin berubah dengan embusan yang bisa
     dibaca dari bendera, awan, dan meter angin; tiap duel memakai pola
     angin seeded yang sama untuk kedua pemain.
  5. *Bisa offline/tanpa akun?* — Bisa sesudah kunjungan pertama; progres
     liga tersimpan di perangkat, sinkronisasi opsional.
- **Internal links**: hub kategori; `congklak`, `panjat-pinang`; Kategori 16
  (tes refleks/kecepatan) & 17 (acak) bila relevan; alat cuaca/angin hanya
  bila benar-benar ada & membantu (diverifikasi saat sprint). Nol tautan mati.
- Deskripsi singkat di atas workspace (langit duel), teknik/sejarah/
  keselamatan/FAQ di bawah.

## 2. Core loop

**Hook**: "Dua layangan menari di langit sore, benang gelasan bersilangan —
satu tarikan pada detik yang tepat dan layangan lawan melayang putus."

**60 detik pertama**: langit sore di atas sawah/atap kampung, layanganmu
sudah terbang stabil di kiri, lawan AI masuk dari kanan. Fase pembuka 10
detik adalah **fase posisi** yang diajarkan sambil jalan: prompt "Seret
untuk naik lebih tinggi dari lawan" → "Silangkan benangmu!" Saat benang
pertama bersilang, waktu melambat sepersekian detik (hit-stop kecil),
titik silang menyala, prompt "Tahan TARIK!" — pemain merasakan gerusan
pertama dan meter benang lawan terkikis. Satu duel pertama melawan AI
pemula yang sengaja lambat membaca, agar kemenangan pertama terasa dalam
±1 menit. Tidak ada menu sebelum langit.

**Loop sesi**: pilih lawan liga / duel cepat → best-of-3 ronde (tiap ronde
satu benang putus) → kartu hasil (menang/kalah, waktu putus tercepat,
teknik penentu) → lawan berikutnya / ulangi. Ronde 30–90 detik.

**Progresi**: **liga kampung** 8 lawan AI bernama & bermotif layangan sendiri
(Bocah Sawah → … → Empu Gelasan), membuka berurutan; tiap lawan punya gaya
(agresif tarik, sabar ulur, penari posisi, pembaca angin). Gelar dari
kemenangan liga. Motif layangan pemain bisa dipilih dari koleksi terbuka
(kosmetik, buatan sendiri, tanpa gacha/berbayar). Semua lawan yang terbuka
bisa ditantang ulang; duel cepat acak tersedia sejak awal agar tidak terkunci
progresi.

**Kurva kesulitan**: AI makin cepat bereaksi, makin tepat memilih tarik/ulur
melawan teknik pemain, makin baik merebut posisi tinggi, dan angin makin
berembus di liga atas. Satu sifat dominan per lawan agar pemain belajar
membaca gaya, bukan sekadar angka naik.

**Menang/kalah ronde**: benang lawan putus = menang ronde; benangmu putus =
kalah; keduanya putus pada tick yang sama = seri ronde, ulangi ronde (dinyatakan
jujur, bukan diundi). Batas waktu ronde 120 detik: yang integritas benangnya
lebih tinggi menang ronde (mencegah duel ulur tanpa akhir); seri persis =
ulangi. Menang duel = menang 2 ronde.

## 3. Mekanik

### 3.1 Model angin prosedural (seeded, terbaca)

- Angin horizontal dasar per duel (mis. 3–7 m/s arah tetap) + **embusan**
  (gust) dari value-noise 1D seeded terhadap waktu, amplitudo per tingkat
  liga; angin menguat mengikuti ketinggian (profil pangkat sederhana
  `v(h) = v0 × (h/h0)^0,15`, dinyatakan sebagai penyederhanaan).
- Angin **terbaca sebelum terasa**: meter angin (arah + kekuatan), bendera/
  umbul-umbul di tanah, awan & daun beterbangan, dan bunyi desir naik
  mendahului embusan ±0,5 detik. Tidak ada embusan tersembunyi yang
  memutuskan duel.
- Seed angin per duel disimpan di save/replay: pola yang sama untuk pemain
  dan AI, dan duel bisa diputar ulang deterministik untuk tes. Mode
  "Angin Harian" (seed tanggal WIB) kandidat v1.1.

### 3.2 Kendali layangan & benang (input)

State layangan: posisi (x,y), kecepatan, sudut miring, panjang benang
terulur, tegangan benang, integritas benang 0–100. Pemain di tanah kiri
bawah, AI kanan bawah (posisi penarik tetap; yang bergerak layangannya).

- **Arah**: seret (drag) di area langit = vektor target gerak layangan
  (deadzone radial + rescale, fondasi §3.3); layangan mengejar dengan
  inersia & batas kecepatan yang dipengaruhi angin (melawan angin lambat,
  searah angin cepat, menukik cepat tapi kehilangan ketinggian). Alternatif
  non-gesture: tombol arah ◀ ▶ ▲ ▼ di layar (≥52px) dan keyboard panah/WASD
  — setara penuh, bukan kelas dua.
- **Tarik** (tahan tombol TARIK ≥64px / Space / klik-tahan): benang ditarik
  masuk, tegangan naik, layangan tertarik ke arah penarik & cenderung naik
  melawan angin; kecepatan benang relatif tinggi.
- **Ulur** (tahan tombol ULUR / Shift / tombol kanan): benang terulur,
  tegangan turun, layangan menjauh/naik mengikuti angin, benang bergerak
  keluar.
- Tarik dan ulur tidak bisa bersamaan; melepas keduanya = benang ditahan
  (tegangan menengah). Buffer aksi 0,12 dtk; prompt mengikuti input terakhir.
  `touch-action: none` di panggung; dua jempol didukung (satu seret arah,
  satu tahan teknik) dan mode satu jempol (seret = arah, ketuk-tahan area
  teknik) diuji di screenshot/playtest — bila dua jempol terbukti sulit di
  perangkat nyata Aris, alternatifnya teknik jadi toggle ketuk (keputusan
  playtest, dicatat di §8).

### 3.3 Duel: persilangan, gerusan, putus

- **Persilangan**: benang digambar sebagai segmen penarik→layangan (dengan
  lengkung visual ringan; logika memakai segmen lurus — penyederhanaan
  dinyatakan). Bila segmen pemain & AI berpotongan, duel masuk status
  **bersilang**; titik potong ditandai percikan kecil & bunyi gesek.
  Berpisah lagi bila layangan bergerak hingga segmen tak lagi berpotongan
  (dengan histeresis kecil agar tidak berkedip di batas).
- **Gerusan** saat bersilang, per tick: kerusakan integritas tiap benang
  ∝ kecepatan gesek relatif benang di titik silang × tekanan (tegangan
  kedua benang) × faktor sudut silang. Inti tarik-vs-ulur muncul dari model,
  bukan tabel batu-gunting-kertas yang dihafal:
  - Benang yang **bergerak cepat** (tarik keras / ulur deras) menggerus
    benang yang relatif diam — tetapi bila lawan mengulur saat kamu menarik,
    benangmu yang bergerak melewati gelasan lawan dan benangmu yang
    terkikis lebih cepat (kecepatan relatif + teganganmu yang tinggi
    menekan benangmu ke mata gelasan lawan). Rumus persisnya adalah tuning
    terukur: targetnya, dalam simulasi AI-vs-AI, tarik mengalahkan diam,
    ulur mengalahkan tarik, dan tarik dari posisi lebih tinggi mengalahkan
    ulur lemah — tiga ketidaksamaan ini jadi tes balancing (§6), bukan klaim.
  - **Keunggulan posisi**: layangan lebih tinggi & sudut benang lebih curam
    memberi faktor gerus ×1,0–1,5 (dinyatakan di bantuan sebagai "posisi
    atas menggerus lebih keras", sesuai intuisi pemain sungguhan).
  - Tegangan berlebih saat embusan + tarik keras bisa memutus benang sendiri
    walau belum bersilang (peringatan tegangan merah + derit; ambang adil
    dan terbaca) — mengajarkan jangan tarik membabi buta.
- **Putus**: integritas ≤0 → benang putus, layangan kalah melayang berputar
  turun mengikuti angin (animasi perayaan/kecewa 2 detik, bisa dilewati),
  ronde selesai. Integritas ditampilkan sebagai meter benang kedua pemain
  + serat benang visual yang makin berjumbai di titik silang.
- **AI lawan**: mesin status (rebut posisi tinggi → silangkan → pilih teknik
  → lepas & reposisi bila kalah gerus) dengan parameter per lawan: waktu
  reaksi (450 ms pemula → 180 ms empu), akurasi membaca teknik pemain
  (peluang memilih counter yang benar 40% → 85%), agresivitas, keterampilan
  posisi (kecepatan & ketepatan target), kesabaran ulur. AI memakai input
  yang sama (arah + tarik/ulur) dan informasi yang sama (posisi, angin
  terbaca) — tidak ada bonus kerusakan tersembunyi; kesulitan murni dari
  keputusan & reaksi, dinyatakan di profil lawan.
- **Skor duel**: menang ronde 100, bonus putus cepat (sisa waktu), bonus
  integritas benang tersisa, bonus teknik penentu (putus saat lawan menarik
  melawan ulurmu = "Ulur Maut" +50, dsb.). Skor adalah bumbu kartu hasil;
  kemenangan liga ditentukan ronde, bukan poin.

### 3.4 Kejujuran penyederhanaan fisika

Dinyatakan di bantuan & teks bawah workspace: layangan dimodelkan sebagai
titik bermassa dengan gaya angkat/seret sederhana, benang sebagai segmen
lurus bertegangan (lengkung hanya visual), gerusan sebagai model integritas,
angin 2D. Tujuannya rasa tarik-ulur & baca angin, bukan akurasi aerodinamika.
Tidak ada klaim "fisika realistis" di SEO/UI.

## 4. UX konsep

Per-tool concept: adu layangan adalah **duel membaca lawan di langit sore** —
UX-nya membuat benang, titik silang, dan niat lawan terbaca: siapa lebih
tinggi, benang siapa terkikis, lawan sedang menarik atau mengulur.

- **Panggung Canvas 2D** landscape-utama di desktop; mobile portrait tetap
  bisa (langit vertikal, penarik di bawah, tombol teknik di zona jempol)
  dan landscape dianjurkan lewat petunjuk halus, tidak dipaksa. Parallax:
  langit gradien sore, awan bergerak mengikuti angin, siluet atap/sawah/
  pohon, penonton kecil di tanah. Layangan belah ketupat bermotif vektor
  canvas-drawn (pemain merah-bata/kunyit, lawan warna kontras per karakter),
  ekor pita bergelombang prosedural, miring mengikuti kecepatan.
- **Keterbacaan duel**: benang pemain & lawan warna berbeda + label kecil;
  titik silang bercahaya dengan percikan gesek; meter integritas benang di
  atas tiap layangan (mengikuti layangan, bukan pojok layar); indikator
  teknik lawan (ikon tarik/ulur di dekat layangannya saat bersilang — niat
  lawan harus terbaca agar counterplay adil); panah angin & meter embusan
  di atas tengah. Warna bukan satu-satunya sinyal: meter berlabel nama,
  bunyi gesek naik mengikuti laju gerusan.
- **HUD**: skor ronde (●●○), waktu ronde, meter angin, tombol TARIK/ULUR
  besar berlabel teks+ikon, tombol jeda ≥44px di safe-area. Event-driven,
  tidak polling per frame untuk teks.
- **Juice**: kecil — percikan & bunyi gesek saat bersilang, layangan
  bergetar halus saat tergerus; sedang — serat benang berjumbai, sorakan
  penonton saat integritas lawan <25; besar — putus: hit-stop 0,1 dtk,
  benang menyentak, layangan kalah berputar turun, konfeti tipis (pakai
  ulang `konfeti.ts`) hanya untuk kemenangan duel. Trauma shake sangat
  kecil & bisa dimatikan; reduced-motion: tanpa hit-stop/shake/konfeti,
  layangan putus turun lurus perlahan, outcome tetap jelas. Flash ≤3×/dtk.
- **Menu/jeda**: stack shell; jeda membekukan simulasi; pilihan lawan liga
  sebagai kartu karakter (nama, gaya, motif) di luar panggung; pengaturan
  (suara, bantuan arah, kurangi gerak). Pause otomatis saat tab tersembunyi;
  resume tanpa lompatan simulasi.
- **Kartu skor PNG** 1200×630: hasil duel, lawan, teknik penentu, motif
  layangan; ekspor/salin/WhatsApp pola existing.
- **SFX sintesis**: desir angin (noise terfilter mengikuti kekuatan angin &
  embusan), gesek gelasan (noise gesek berpitched mengikuti laju gerus),
  sentak putus (snap + nada turun), sorakan penonton, UI. Musik latar
  opsional mati default. Mute sejati, bus shell §3.4, AudioContext dari
  gesture mulai.
- **Keyboard penuh**: panah/WASD arah, Space tarik, Shift ulur, Esc jeda;
  fokus & aria-live mengumumkan peristiwa kunci ("Benang bersilang!",
  "Benang lawan hampir putus!", "Menang ronde 1.").

## 5. Save schema (≤64 KB)

Envelope fondasi §4.1; `data` v1:

```json
{
  "ligaTerbuka": 1,
  "gelar": "pengejar-angin",
  "motifDipakai": "merah-kunyit",
  "motifTerbuka": ["merah-kunyit"],
  "rekorLawan": { "bocah-sawah": { "menang": 0, "kalah": 0, "putusTercepatMs": 0 } },
  "statistik": { "duel": 0, "menangDuel": 0, "rondePutus": 0, "ulurMaut": 0 },
  "pengaturan": { "suara": true, "bantuanArah": false }
}
```

8 lawan + koleksi motif ≤24 id: target <3 KB terukur, jauh di bawah 64 KB.
Duel berjalan tidak disimpan di tengah ronde (ronde pendek; menutup tab =
duel batal tanpa hukuman — dinyatakan di UI jeda). Yang disinkronkan:
seluruh `data`. Versi + migrasi + fixture fondasi §4.2; riwayat 20 duel
terpisah pola `riwayat.ts`.

**Anti-cheat jujur**: progres lokal bisa diedit; tanpa leaderboard global/
hadiah nyata, tidak ada otoritas server yang dibutuhkan (fondasi §1.2).
**Seeded RNG**: angin & keputusan AI dari seed duel; partikel/sorakan RNG
kosmetik terpisah. Replay duel dari seed + log input = deterministik untuk
tes & laporan bug.

## 6. Teknologi, budget, tes

- **Verdict fondasi**: Canvas 2D vanilla + TypeScript, tanpa engine.
  Simulasi modul polos timestep tetap 60 Hz, render membaca state.
- **Budget**: chunk ≤60 KB gzip terukur; 60 fps Android kelas bawah, frame
  16,67 ms sub-budget shell §3.2, DPR cap `min(dpr,2)`, partikel ter-pool
  (percikan/daun/awan maks ±150), latar parallax di-cache offscreen,
  nol alokasi per-frame steady state. Ukur p95/p99 adegan terburuk
  (bersilang + percikan + sorakan + konfeti).
- **Offline**: sesudah kunjungan pertama, jujur (fondasi §8.5).
- **Tes deterministik**:
  - Replay seeded: seed + log input terekam → hasil ronde & integritas
    akhir persis, 100× identik.
  - Geometri persilangan: kasus segmen berpotongan/berpisah/histeresis
    sebagai vektor unit.
  - Balancing gerusan (tiga ketidaksamaan §3.3) sebagai simulasi AI-vs-AI
    seeded ≥200 duel per pasangan teknik; kegagalan = tuning ulang, bukan
    mengubah tes diam-diam.
  - AI liga: tingkat atas mengalahkan tingkat bawah pada laju target
    (mis. ≥65% duel) dalam simulasi; AI tidak memakai informasi tersembunyi
    (review kode + tes input yang sama).
  - Angin: generator seeded dalam rentang yang dinyatakan; embusan selalu
    didahului isyarat (tes urutan event).
  - Save round-trip/migrasi/korupsi/ukuran; sensus; overflow 390px;
    screenshot desktop+mobile portrait/landscape (fase posisi, bersilang,
    putus, kartu hasil) gerbang commit; reduced-motion/muted terbaca;
    target sentuh ≥44/≥52 terukur.

## 7. Konten, data, lisensi

- Semua visual canvas-drawn buatan sendiri (layangan, motif, latar, figur),
  SFX sintesis, nama/gaya lawan & teks kurasi sendiri. Tidak menyalin motif,
  nama karakter, atau mekanik khas game layangan lain yang sudah ada.
- Istilah budaya (layangan aduan, gelasan, tarik/ulur, sambitan) generik
  dengan penjelasan; peringatan keselamatan gelasan & kabel listrik wajib
  tampil di bantuan dan teks bawah workspace.
- Font pola existing OFL self-hosted; tanpa aset baru berbayar.

## 8. Risiko, pertanyaan terbuka, estimasi sprint

**Risiko**: (1) kendali dua jempol (seret + tahan teknik) sulit di ponsel
kecil — mitigasi mode satu jempol/toggle teknik, diputuskan playtest
perangkat nyata. (2) Model gerusan terasa tidak adil/acak — mitigasi
keterbacaan niat lawan, isyarat angin, tes balancing tiga ketidaksamaan.
(3) Duel ulur berkepanjangan membosankan — batas waktu ronde + AI yang
memaksa persilangan. (4) Topik gelasan sensitif keselamatan — copy peringatan
direview Aris; game diposisikan sebagai alternatif aman. (5) Sudah ada game
layangan web lain — diferensiasi kita: liga karakter Nusantara, keterbacaan
duel, offline/local-first, tanpa akun; tidak meniru mereka.

**Pertanyaan untuk Aris**:
1. Kendali primer seret-arah + tahan Tarik/Ulur diterima, atau teknik
   sebaiknya toggle ketuk sejak awal demi satu jempol?
2. Liga 8 lawan bernama cukup, atau duel cepat saja tanpa liga?
3. Best-of-3 sebagai format baku (rekomendasi) atau satu ronde penentu?
4. Seberapa menonjol peringatan keselamatan gelasan di halaman (bantuan saja
   vs juga di atas workspace)?
5. Mode berdua satu perangkat (dua layangan, layar terbagi tombol) masuk
   v1 atau menyusul? Rekomendasi: menyusul — AI dulu yang terbukti seru.

**Estimasi sprint build** (di luar fondasi shell/save): simulasi angin/
layangan/gerusan + tes balancing (1), AI liga 8 lawan + tuning (0,5–1),
panggung Canvas + HUD keterbacaan + juice/audio + screenshot gate (1),
integrasi save/kartu/SEO (0,5). Total ±3–3,5 sprint tool setara — terberat
dari tiga game tradisional ini karena balancing duel; prototipe rasa
tarik-ulur adalah gerbang pertama sebelum konten liga dibangun. UNVERIFIED
sampai prototipe dimainkan.
