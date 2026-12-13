# Plan — Fase 3 Ekspansi: Kategori 15 Islami & Budaya

Spek: docs/concepts/kategori-15-islami-budaya/spec.md ·
Delta + verifikasi perencanaan: docs/plans/15-islami-budaya.md ·
Todo: tasks/todo-islami.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 3 =
Kategori 15 (10 tool), sesudah Fase 1 (Kategori 13) + Fase 2
(Kategori 14) selesai lokal di `01260dc`. Arsitektur (spec §3 +
delta D-4): **10/10 JavaScript, nol modul Wasm baru, tepat dua
dependensi baru lazy** (`adhan@4.4.6` MIT + `suncalc@2.1.4`
BSD-2-Clause, terverifikasi registry + tarball 2026-12-13,
install di ISL-1). Mesin bersama `src/lib/falak/` (pembungkus
adhan + parameter beku + dataset kota) dipakai `jadwal-sholat`
+ `arah-kiblat` + `imsakiyah-cetak`; `src/lib/kalender/`
(tabular Hijriah + Jawa Asapon + aturan puasa) dipakai
`konverter-hijriah` + `kalender-puasa` + penanda Ramadan.
Dataset beku berprovenans pola Fase 1/2 di `src/data/`.

Aturan mengikat semua sprint: 100% client-side, zero-upload,
zero backend, CSP `connect-src 'self'` utuh, 0 request
eksternal; lokasi/sensor hanya atas klik eksplisit, koordinat
tidak disimpan/dikirim, preferensi hanya `free.*.v1` dapat
dihapus; **angka resmi hanya dari sumber resmi langsung** —
Subuh −20° + imsak −10 mnt terbukti Kemenag/Bimas, nisab SK
15/2026 + fitrah SK 14/2026 terbukti BAZNAS pusat, parameter
falak lain + fidyah rupiah UNVERIFIED sampai gerbang sprint
pemiliknya (delta D-3/D-5 peta data); label metode/provenans
+ disclaimer hukum tampil di workspace, bukan catatan kaki;
tanggal Hijriah selalu berlabel hisab ±1 hari vs isbat;
satu halaman jadwal + `?kota=` (tanpa halaman per kota);
weton mode `#weton`; tanpa tombol bayar zakat, tanpa audio
adzan v1; ATURAN PEMILIK 1 — interaktif & animatif per konsep
spec §2 (hitung mundur hidup, dial kompas, pohon faraid,
lingkaran tasbih, lembar A4 hidup; form statis = gagal DoD);
ATURAN PEMILIK 2 — mobile UX dirancang (sentuh ≥44px termasuk
chip, primer ≥52px zona ibu jari, gesture beralternatif
non-gesture, keadaan izin-ditolak/sensor-absen kelas satu);
screenshot desktop + mobile keadaan terisi diperiksa mata
sebelum commit; FAQ tampil = FAQ schema persis; keywords =
tags identik per tool baru; beranda & katalog 0-Wasm dan
0 chunk kategori ini; commit lokal Bahasa Indonesia per unit
terverifikasi, push + deploy per milestone atas persetujuan
Aris. **Ritme pemeliharaan angka resmi belum terkonfirmasi
Aris** (delta D-10) — update dirancang swap dataset, tidak
ada cron/hook sebelum konfirmasi itu.

Basis hitungan (terverifikasi 2026-12-13): 202 tool /
15 kategori / sitemap 218 loc / build 219 halaman. Target
akhir Fase 3: **212 tool, 16 kategori, sitemap 229 loc
(212 + 16 + 1), build 230 halaman (229 + 404)**. Shell
kategori mendarat bersama tool pertama ISL-1 (kategori 16
sejak ISL-1). Census responsive = halaman build × 3 lebar
(360/390/768), dihitung ulang dari keluaran audit tiap
sprint (akhir 230 × 3 = 690 cek).

## Perencanaan (selesai 2026-12-13)

Delta doc + plan + todo ini; audit slug/gradien programatik
(202 registry, 218 pasangan unik, 10 pasangan per-tool usulan
bebas tabrakan dua arah); probe adhan/suncalc registry +
tarball tanpa install; verifikasi resmi Subuh/imsak/nisab/
fitrah/Muhammadiyah −18° dan penandaan UNVERIFIED parameter
falak lain + fidyah; kontrak dataset kota, cakupan faraid +
15 kasus baku, strategi kurasi nama bayi. Tanpa kode produk,
tanpa install, tanpa push/deploy.

## Sprint ISL-1 — Fondasi falak + shell kategori + jadwal-sholat

Gerbang pertama fase ini (delta D-3): capture tabel resmi
SIHAT Bimas Islam (bimasislam.kemenag.go.id/jadwal-sholat)
minimal 3 kota WIB/WITA/WIT × 2 bulan lewat form resmi,
simpan fixture berprovenans capture, fitting hipotesis
parameter (20°/18°/Syafi'i/ihtiyat +2, Terbit −2, imsak −10,
rounding up, tanpa ketinggian) — selisih >1 menit gagal
sampai dijelaskan; label "metode Kemenag" hanya sesudah
gerbang lolos, bila capture mustahil turun label jujur
tercatat. Install `adhan@4.4.6` + `suncalc@2.1.4` persis.
Freeze `falak-params` (status bukti per parameter) +
`kota-preset` 38 ibu kota provinsi + kota besar ±60–80
(kontrak delta D-5: sumber per baris, validasi programatik,
baris tanpa sumber tidak masuk). Modul `src/lib/falak/`:
pembungkus adhan satu-satunya, jadwal sehari/sebulan zona
kota, imsak/Dhuha turunan sesuai hasil fitting, opsi Subuh
Muhammadiyah −18° berlabel (Keputusan PP 734/KEP/I.0/B/2021,
hanya sudut Subuh yang berubah dan dinyatakan), tabular
Hijriah minimal untuk penanda Ramadan (dipindah utuh ke
`kalender/` di ISL-4). Shell kategori: "Islami & Budaya",
slug `islami-budaya`, gradien `#047857 → #b45309`,
CATEGORY_INTROS spec §1.A. `jadwal-sholat` (spec §2.1):
hero hitung mundur hidup + cincin progres + busur matahari
suncalc + gradasi fase hari, 8 kartu waktu ketuk-detail
kriteria, pemilih kota cari/chip + "Pakai lokasiku" atas
klik, stepper/swipe tanggal, kiblat ringkas, strip 7 hari/
mode Ramadan, cetak sebulan + salin hari ini primer ≥52px,
keadaan lokasi-ditolak/zona-beda/offline berlabel, `?kota=`
canonical + chip kota terindeks di bawah workspace.
Registry (keywords = tags, FAQ spec §2.1), glyph + gradien
`#059669 → #d97706` ter-audit. Kurasi nama bayi batch awal
latar dimulai (delta D-9, tercatat per batch bersumber).
Aritmetika akhir sprint: 203/16/220/221.

## Sprint ISL-2 — arah-kiblat + imsakiyah-cetak

Mesin falak + dataset kota yang sama, tanpa mesin kedua.
`arah-kiblat` (spec §2.7): dial kompas besar low-pass
mengikuti orientasi perangkat, selaras ±2° menyala + getar,
bearing + jarak Ka'bah selalu terlihat (koordinat Ka'bah
dibekukan bersumber tertulis di sprint ini), izin sensor
hanya atas tombol ≥52px, petunjuk kalibrasi gambar-8,
fallback dial statis + instruksi manual kelas satu untuk
desktop/sensor absen/ditolak, label utara magnetik +
deklinasi tidak dikoreksi v1. `imsakiyah-cetak` (spec §2.9):
pratinjau lembar A4 hidup rasio kertas nyata, tabel Ramadan
29/30 hari (Masehi+Hijriah, Imsak/Maghrib ditebalkan),
kepala lembar nama masjid/kota/tahun dapat disunting di
pratinjau, panel kota/tahun/orientasi/tema/ukuran huruf/
logo lokal (tidak diunggah, dinyatakan)/catatan kaki,
primer terbesar "Cetak / Simpan PDF A4" print CSS presisi,
salin teks/CSV, mode jadwal sebulan di luar Ramadan,
catatan kaki hisab ±1 hari bawaan dapat disunting.
Registry 2 tool + glyph + gradien ter-audit + internal link
jadwal-sholat dua arah. Aritmetika: 205/16/222/223.

## Sprint ISL-3 — tasbih-digital

Tool sentuh murni (spec §2.6): lingkaran ≥240px zona ibu
jari, angka beranimasi + cincin progres + ripple + getar
saklar (disembunyikan di iOS, bukan gagal), preset dzikir
chip besar + teks Arab font sistem + dzikir kustom, target
33/99/100/1000/kustom + penghitung putaran, reset ber-undo
+ tombol −1 ≥52px, spasi/Enter = ketuk, wake lock opsional
berlabel, suara klik opsional mati default (Web Audio
lokal), riwayat sesi lokal `free.*.v1` hapus satu klik.
Nol dependensi. Registry + glyph + gradien + link
jadwal/kalender (kalender menyusul ISL-4 tanpa tautan mati).
Aritmetika: 206/16/223/224.

## Sprint ISL-4 — Mesin kalender + konverter-hijriah + kalender-puasa

Modul `src/lib/kalender/` (delta D-6): tabular Hijriah
civil dua arah tulisan tangan (mesin utama), probe Intl
umalqura pembanding berlabel (`islamic` generik dilarang),
Jawa kurup Asapon berjangkar 1 Sura 1867 = Selasa Pon
24 Maret 1936 dengan rentang dukungan dinyatakan (di luar
rentang: weton tetap, tanggal Jawa ditolak berpesan),
pasaran/weton/neptu tabel terverifikasi silang, aturan
puasa/hari besar. Tabular minimal ISL-1 dipindah utuh ke
sini, penanda Ramadan jadwal/imsakiyah memakai modul ini.
`konverter-hijriah` (spec §2.4): tiga kartu kalender hidup
saling menganimasikan, kartu Jawa pasaran/weton/neptu
lencana, garis waktu geser ±1 tahun + stepper setara, mode
weton dua tanggal `#weton` framing budaya berlabel bukan
ramalan, salin tanggal lengkap primer ≥52px, label hisab
±1 hari + varian yang dipakai. `kalender-puasa` (spec
§2.5): grid bulan hidup sel Masehi+Hijriah kecil, lencana
puasa sunnah/hari besar/haram, chip filter ≥44px, bottom
sheet detail ketuk sel + .ics per hari, kartu hitung mundur
Ramadan/Idul berlabel hisab, unduh .ics setahun + cetak
setahun primer ≥52px, Ayyamul Bidh konflik hari haram
ditandai, Syawal rentang anjuran, Nuzulul Quran label
tradisi. Fixture jangkar Asapon satu windu + tabular
bolak-balik identitas. Registry 2 tool + glyph + gradien +
link dua arah klaster. Aritmetika: 208/16/225/226.

## Sprint ISL-5 — kalkulator-zakat

Freeze `zakat-params` berprovenans: nisab SK Ketua BAZNAS
15/2026 (Rp91.681.728/thn, Rp7.640.144/bln, 85 g emas
14 karat, 2,5% — verifikasi ulang baznas.go.id saat freeze),
fitrah SK 14/2026 Rp50.000/jiwa sebagai acuan BAZNAS RI
2026 berlabel dapat berbeda per daerah, fidyah hanya bila
teks SK/halaman pusat langsung terbaca (selain itu input
manual + takaran 1 mud tanpa preset rupiah), `validUntil`
+ banner basi. `kalkulator-zakat` (spec §2.2): tab jenis
(penghasilan/maal/emas/perdagangan/fitrah/fidyah) kartu
≥52px, meter nisab hidup batang berambang berlabel rupiah
("kurang RpX lagi" → hijau melewati ambang), input rupiah
terformat + slider berpasangan, saklar bruto/bersih
berlabel, stepper jiwa fitrah, kartu hasil besar + rincian
langkah lipat + label SK, salin/cetak ringkasan primer
≥52px, tanpa tombol bayar/donasi, disclaimer bukan fatwa.
Fixture contoh resmi BAZNAS (Rp10.000.000 → Rp250.000) +
ambang nisab tepat. Registry + glyph + gradien + link
jadwal/kalender/waris (waris menyusul ISL-6).
Aritmetika: 209/16/226/227.

## Sprint ISL-6 — waris-faraid

Mesin rule faraid JS pecahan BigInt eksak, cakupan v1
delta D-7 (suami, istri 1–4, anak, cucu dari anak laki satu
tingkat, ayah, ibu, kakek, nenek, saudara kandung/seayah/
seibu; fardhu, ashabah, hijab, 'aul, radd non-pasangan,
umariyyatain, potong jenazah→utang→wasiat berperingatan
>1/3). Suite 15 kasus baku delta D-7 hijau (termasuk
penolakan kakek+saudara berpanel beda pendapat dan sisa
istri tunggal eksplisit) sebelum UI dianggap selesai;
sumber tertulis tiap kasus dicatat di berkas tes; catatan
KHI 185/195/209 diverifikasi naskah resmi sebelum tampil
sebagai informasi (bukan mode hitung). `waris-faraid`
(spec §2.3): pohon keluarga hidup kartu ahli waris tumbuh
chip stepper besar, kartu terhalang redup beralasan satu
baris, batang bagian bertumpuk 100% beranimasi + panel
penjelasan ketuk segmen, input harta/potong, hasil pecahan
+ persen + rupiah terbukti 100%, cetak/salin rincian primer
≥52px, skenario contoh satu ketuk, susunan mustahil dicegah
berpenjelasan, disclaimer bukan putusan hukum permanen,
nada tenang tanpa selebrasi. Registry + glyph + gradien +
link zakat/satuan-tanah (tanah menyusul ISL-7).
Aritmetika: 210/16/227/228.

## Sprint ISL-7 — konverter-satuan-tanah

Dataset faktor berlabel perkiraan adat delta D-7
(tumbak/bata/ru/ubin 14,0625 m², bau 7.031,25 m², rante
400 m², are/hektare baku; catatan varian bau 7.096,5 /
rante 404,685 / pembulatan 14 m² tampil), semua faktor
dapat diedit ("faktor manualmu"). `konverter-satuan-tanah`
(spec §2.10): petak tanah visual berskala beranimasi +
siluet pembanding berlabel (lapangan sepak bola/rumah
36 m²), input + chip satuan sumber ≥44px, semua satuan
kartu nilai hidup serentak ketuk-jadi-sumber + salin per
kartu + provenans faktor per kartu, slider logaritmik
berpasangan input, salin hasil primer ≥52px, arahan BPN
untuk legal di workspace. Registry + glyph + gradien +
link unit-converter + waris-faraid dua arah.
Aritmetika: 211/16/228/229.

## Sprint ISL-8 — nama-bayi-islami

Dataset kurasi delta D-9 mencapai gerbang minimum **300
nama** bersumber per entri (skema nama/arab/gender/arti/
asal/tema/varian/sumber; seimbang L/P; jumlah dinyatakan
di halaman) — bila tidak tercapai: tunda tool atau rilis
apa adanya atas persetujuan Aris, tercatat terbuka, tanpa
entri tanpa sumber dan tanpa scraping incumbent. Dataset
lazy chunk terpisah, ukuran diukur dari dist.
`nama-bayi-islami` (spec §2.8): kartu nama unit utama
(Latin besar, Arab, arti, lencana asal/gender), grid +
filter chip ≥44px (gender, rel huruf A–Z geser, tema) +
cari hidup berhitungan hasil, detail ketuk kartu, tombol
acak ≥52px animasi shuffle, favorit hati tersimpan lokal
+ salin, penyusun rangkaian 2–3 nama pratinjau Latin+Arab+
arti per kata, keadaan saringan kosong bersaran. Registry
+ glyph + gradien + link konverter-hijriah.
Aritmetika: 212/16/229/230 (atau 211 bila ditunda —
dicatat, bukan diam-diam).

## Sprint ISL-9 — Integrasi akhir Fase 3

FAQ 10 tool lengkap tampil = schema = registry (audit
programatik), audit gradien 10 pasangan per-tool + kategori
nol tabrakan dua arah terhadap categories.ts akhir, glyph
10/10 unik, internal linking menyeluruh (antar-saudara
spec §2 + tautan tertunda sprint awal + related existing),
halaman kategori tepat 10 kartu + beranda/katalog,
sitemap/llms.txt terverifikasi dari registry (212 tool +
seksi Islami & Budaya), asersi nol tautan mati seluruh
dist, pencarian dua jalur posisi 0 kueri representatif
10 tool, census 690 + regresi + aritmetika akhir
212/16/229/230 dari dist, 0 request eksternal + CSP diff
nol + chunk lazy terukur, offline/sensor fallback teruji
sejauh headless mampu (sensor nyata dinyatakan belum
terverifikasi perangkat fisik), screenshot review 10 tool
keadaan terisi desktop + mobile, adendum delta doc
(status gerbang fixture, cakupan kota/nama tercapai,
register UNVERIFIED, status ritme delta D-10). Milestone
siap push + deploy — eksekusi hanya atas persetujuan Aris
(approval card), bukan bagian sprint ini.
