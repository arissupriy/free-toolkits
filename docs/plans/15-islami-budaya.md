# Rencana Fase 3 Ekspansi — Kategori 15: Islami & Budaya (10 Tool)

Sumber konsep: `docs/concepts/kategori-15-islami-budaya/spec.md`
(10 tool: `jadwal-sholat`, `kalkulator-zakat`, `waris-faraid`,
`konverter-hijriah`, `kalender-puasa`, `tasbih-digital`,
`arah-kiblat`, `nama-bayi-islami`, `imsakiyah-cetak`,
`konverter-satuan-tanah`) + indeks ekspansi
`docs/concepts/ekspansi-20261212/README.md`. Perintah pemilik
(Aris, 2026-12-12): "kerjakan semua" — **Fase 3 = Kategori 15**,
sesudah Fase 1 (Kategori 13) + Fase 2 (Kategori 14) selesai lokal.
Dokumen ini mencatat delta keputusan implementasi, hasil
verifikasi/freeze tahap perencanaan (2026-12-13), arsitektur modul,
urutan sprint, dan gerbang; semantik per tool tetap milik spec
konsep (Single Source of Truth). Rencana sprint:
`tasks/plan-islami.md` · Todo: `tasks/todo-islami.md`.

**Putusan headline spec yang tidak dilunakkan:** 10/10 JavaScript,
nol Wasm baru; lokasi/sensor hanya atas klik eksplisit dan tidak
pernah dikirim/disimpan (yang disimpan hanya kota preset pilihan
pengguna); tidak ada halaman per kota (satu halaman + `?kota=`);
weton mode kelas-satu di `konverter-hijriah` (`#weton`), bukan tool
terpisah; `imsakiyah-cetak` terpisah dari `jadwal-sholat`; tidak
ada tombol bayar/donasi zakat; tidak ada audio adzan v1; angka
resmi hanya dari sumber resmi langsung — yang belum terbukti
dilabeli UNVERIFIED dan tidak tampil sebagai fakta di UI.

## Basis & target aritmetika (dihitung dari komposisi)

Basis Fase 3 terverifikasi perencanaan ini (HEAD `01260dc`, tree
bersih, registry 202 berkas `src/content/tools/*.json`):
**202 tool / 15 kategori / sitemap 218 loc / build 219 halaman**
(sitemap = tool + kategori + beranda; build = sitemap + 404).
Aritmetika spec §3.A (179→189) superseded oleh urutan fase —
komposisinya sama, basisnya bergerak (Delta D-1).

| Besaran | Basis | Sesudah Fase 3 | Aritmetika |
| :--- | :--- | :--- | :--- |
| Tool | 202 | **212** | 202 + 10 |
| Kategori | 15 | **16** | 15 + 1 |
| Sitemap (loc) | 218 | **229** | 212 + 16 + 1 |
| Halaman build | 219 | **230** | 229 + 1 (404) |

Shell kategori mendarat bersama tool pertama (ISL-1), sehingga
kategori menjadi 16 sejak ISL-1. Census responsive
terparameterisasi dari `dist/` (halaman build × 3 lebar
360/390/768; akhir Fase 3 = 230 × 3 = 690 cek) — dihitung ulang
dari keluaran audit tiap sprint, bukan diasumsikan.

## Status verifikasi tahap perencanaan (2026-12-13, dijalankan)

Semua URL di bawah dibuka/dibaca langsung sesi perencanaan ini
(browser.search/browser.open + registry npm + tarball di `/tmp`,
tanpa install, tanpa mengubah `package.json`).

- **Registry & slug:** 202 entri, 15 kategori registry; kesepuluh
  slug spec + slug kategori `islami-budaya` **nol tabrakan**
  terhadap registry aktual (dihitung programatik).
- **Gradien:** ekstraksi regex atas `src/lib/categories.ts` =
  228 kemunculan / **218 pasangan unik** (basis 202; spec
  mengaudit 203/193 pada basis 179). Gradien kategori
  `#047857 → #b45309` bebas tabrakan dua arah. Sepuluh pasangan
  per-tool usulan perencanaan (Delta D-8) diaudit programatik:
  bebas tabrakan dua arah terhadap 218 pasangan existing, saling
  unik, dan tidak ada yang merupakan arah balik pasangan usulan
  lain maupun gradien kategori.
- **Platform Fase 1 sudah nyata di kode** (Delta D-2):
  `faqJsonLd()` di `src/lib/seo.ts`, `faq` + `tags` di skema
  `src/content.config.ts`, union keywords+tags dua jalur
  pencarian. Fase 3 tidak butuh Sprint 0 platform; tool baru
  menulis keywords = tags identik + FAQ spec §2 di registry-nya.
  CSP `public/_headers` saat ini `connect-src 'self' blob: data:`
  — fase ini tidak mengubahnya dan tidak menambah origin.
- **`adhan` 4.4.6** (registry npm `latest`, diakses 2026-12-13):
  lisensi **MIT** (teks `LICENSE` di tarball, © Batoul Apps),
  nol dependensi, ESM `lib/esm/Adhan.js` + types; tarball
  158.138 B, unpacked 769.016 B (termasuk CJS/UMD/types yang
  tidak dikirim); seluruh `lib/esm/*.js` mentah ±134 KB, gzip
  ±12,4 KB sebelum tree-shaking/minify — bukti arah saja,
  anggaran final diukur dari `dist/` (U9). API dari type
  definitions tarball: `CalculationParameters(method|null,
  fajrAngle, ishaAngle, ishaInterval, maghribAngle)` dengan
  `madhab` (`Madhab.Shafi`/`Hanafi`, shadowLength 1|2),
  `adjustments` per waktu (fajr/sunrise/dhuhr/asr/maghrib/isha,
  menit), `rounding` (`Nearest`/`Up`/`None`), `PrayerTimes`
  (fajr/sunrise/dhuhr/asr/sunset/maghrib/isha sebagai `Date`),
  `Qibla(coordinates)` → bearing derajat, `SunnahTimes`.
  **Tidak ada** field ketinggian/elevasi di `Coordinates` —
  koreksi ketinggian, bila fixture membuktikannya dipakai
  tabel resmi, harus dihitung di pembungkus kita (Delta D-4).
- **`suncalc` 2.1.4** (registry npm `latest`, 2026-12-13):
  field `license` metadata **kosong**; berkas `LICENSE` tarball
  adalah **BSD-2-Clause** (© 2026 Volodymyr Agafonkin) —
  jebakan spec §5.3 terkonfirmasi ulang. `sideEffects: false`,
  nol dependensi, ESM `index.js` 25.284 B mentah. API types:
  `getPosition(date, lat, lng)` (azimuth utara-searah-jarum-jam,
  altitude ter-refraksi), `getTimes(date, lat, lng, height?,
  utcOffset?)`, `getMoonIllumination`. Hanya visual (busur
  matahari, fase bulan); tidak menentukan waktu sholat.
  Kedua paket **belum** ada di `package.json`; install persis
  versi terverifikasi adalah pekerjaan ISL-1, bukan perencanaan.
- **Subuh −20° Kemenag: TERBUKTI dari sumber resmi langsung.**
  Kemenag RI, "Soal Penetapan Waktu Subuh di Indonesia, Ini
  Penjelasan Kemenag" (terbit 2025-12-01, diakses 2026-12-13):
  https://kemenag.go.id/nasional/soal-penetapan-waktu-subuh-di-indonesia-ini-penjelasan-kemenag-i08Hi
  — pemilihan derajat sekitar −20° melalui forum pakar falak,
  observasi fajar shadiq terdeteksi −19° s.d. −20°. Diperkuat
  pernyataan Dirjen Bimas Islam di subdomain resmi Kemenag
  (21-12-2020): kriteria Subuh −20° yang dipakai jadwal salat
  Kementerian Agama:
  https://sulteng.kemenag.go.id/berita/66jl/21-12-2020-kriteria-waktu-subuh-20-derajat-benar-secara-fikih-dan-sains
- **Imsak = Subuh −10 menit: TERBUKTI resmi.** Artikel Bimas
  Islam (simbi.kemenag.go.id, diakses 2026-12-13): jarak "sepanjang
  bacaan 50 ayat" dibakukan menjadi 10 menit sebagai waktu imsak
  di Indonesia, bersifat ihtiyat/sunnah, bukan memajukan batas
  puasa: https://simbi.kemenag.go.id/artikel/jadwal-imsak-dikritik-ini-penjelasan-direktur-urusan-agama-islam
- **Parameter Kemenag lain: UNVERIFIED dari dokumen resmi
  langsung** (U1 tetap terbuka sebagian): sudut Isya −18°,
  Ashar Syafi'i (bayangan 1:1), ihtiyat per waktu (termasuk
  perlakuan Terbit/Dhuha), pembulatan menit, dan koreksi
  ketinggian **tidak ditemukan** dalam dokumen resmi Kemenag/
  Bimas Islam yang dapat dibuka sesi ini. Sumber sekunder
  konsisten (−18°, Syafi'i, ihtiyat +2 menit, Terbit −2 menit),
  tetapi ada pula varian ihtiyat berbeda antar sumber sekunder
  — persis alasan angka ini tidak boleh diklaim resmi sebelum
  fixture. Gerbangnya Delta D-3.
- **Tabel jadwal resmi Bimas Islam ada, tetapi belum dapat
  diambil sebagai fixture sesi ini.** Halaman resmi
  https://bimasislam.kemenag.go.id/jadwal-sholat (diakses
  2026-12-13) menyatakan "Jadwal sholat resmi per
  kota/kabupaten se-Indonesia — data SIHAT Kemenag RI" dengan
  pemilih Provinsi/Kota/Bulan/Tahun + tombol "Tampilkan Jadwal";
  isinya dirender sesudah interaksi form sehingga fetch teks
  tidak mengembalikan tabelnya. Tidak ada tabel yang disalin
  dari incumbent/snippet. Instruksi fixture reproduksibel yang
  presisi ada di Delta D-3 dan menjadi gerbang ISL-1.
- **Nisab zakat penghasilan 2026: TERBUKTI resmi langsung.**
  Halaman resmi BAZNAS RI (diakses 2026-12-13)
  https://baznas.go.id/zakatpenghasilan — SK Ketua BAZNAS
  Nomor 15 Tahun 2026: nisab 85 gram emas 14 karat =
  **Rp91.681.728/tahun** atau **Rp7.640.144/bulan**, kadar
  **2,5%**, harga dari rata-rata emas 2025, PMA 31/2019 disebut
  sebagai landasan kewenangan karat. Contoh resmi di halaman
  yang sama: penghasilan Rp10.000.000/bulan → zakat
  Rp250.000/bulan (fixture ISL-5). Angka ini boleh dibekukan
  di ISL-5 dengan provenans ini; verifikasi ulang saat freeze
  tetap wajib (SK bisa berganti).
- **Fitrah 2026: TERBUKTI resmi pusat, dengan batas wilayah
  yang harus jujur.** Artikel resmi baznas.go.id (diakses
  2026-12-13)
  https://baznas.go.id/artikel-show/Bayar-Zakat-Fitrah-Online:-Praktis,-Aman,-dan-Sesuai-Syariat/2709
  — fitrah 1 sha' ≈ 2,5 kg/3,5 liter beras per jiwa; BAZNAS RI
  menetapkan Ramadan 1447 H/2026 M sebesar **Rp50.000/jiwa**
  berdasarkan SK Ketua BAZNAS Nomor 14 Tahun 2026, dan halaman
  itu sendiri menegaskan nilai uang **dapat berbeda menurut
  wilayah/periode** dan tidak otomatis berlaku tahun berikutnya.
  Bukti perbedaan daerah dari subdomain BAZNAS daerah sesi ini
  (mis. ketetapan kabupaten/kota 2026 berkisar Rp35.000–
  Rp50.000) menguatkan: preset UI berlabel "acuan BAZNAS RI
  2026", selalu dapat diedit, bukan "tarif nasional".
- **Fidyah 2026: UNVERIFIED dari sumber pusat langsung.**
  Nilai Rp65.000/jiwa/hari per SK 14/2026 hanya terbaca di
  halaman BAZNAS daerah yang mengutip SK tersebut; halaman
  pusat yang terbuka sesi ini masih memuat nilai 2025
  (Rp60.000). Angka Rp65.000 **tidak dibekukan** di perencanaan;
  gerbang ISL-5: baca teks SK/halaman pusat langsung, bila
  gagal fidyah tampil sebagai input manual berlabel + takaran
  makanan pokok (1 mud) tanpa nominal rupiah preset.
- **Muhammadiyah Subuh −18°: TERBUKTI resmi organisasi.**
  Keputusan PP Muhammadiyah Nomor 734/KEP/I.0/B/2021 (tanfidz
  Munas Tarjih XXXI): mengubah ketinggian matahari awal Subuh
  dari −20° menjadi **−18°** (diakses 2026-12-13):
  https://hpt.muhammadiyah.or.id/wiki/putusan/tanfidz-waktu-subuh-2025
  Opsi metode alternatif spec §7.1 punya dasar tertulis; sudut
  Isya/ihtiyat versi Muhammadiyah tidak diverifikasi sesi ini —
  opsi UI hanya mengubah sudut Subuh dan dilabeli persis itu,
  parameter lain mengikuti dataset yang sama dan dinyatakan.
- **Kalender Jawa/kurup/neptu: terverifikasi silang, varian
  dinyatakan.** Kurup Asapon (Alip Selasa Pon) berlaku
  1 Sura 1867 J / 24 Maret 1936 s.d. 29 Besar 1986 J /
  25 Agustus 2052 M; windu 8 tahun (Alip 354, Ehe 355,
  Jimawal 354, Je 354, Dal 355, Be 354, Wawu 354, Jimakir 355;
  total 2.835 hari = 81 selapan); bulan Besar 30 hari hanya
  pada tahun panjang. Sumber silang sesi ini: buku kajian
  Museum Sonobudoyo (jogjaprov.go.id, cetakan pertama November
  2026) yang menyebut kurup Salasiyah/Asapon 1867–1986 J
  dipakai Keraton Yogyakarta saat ini
  https://sonobudoyo.jogjaprov.go.id/en/layanan/publikasi/download/ptungan-laku-ing-mangsa-memahami-langit-dan-pertanda-alam-melalui-papan-kalender-tradisional-jawa
  dan tesis UIN Walisongo yang mengutip Ahmad Musonnif,
  *Ilmu Falak* (tabel kurup sama)
  https://eprints.walisongo.ac.id/id/eprint/23262/1/1902048004_MILATUL%20KHANIFAH_TUGAS%20AKHIR%20-%20Milatul%20Khanifah.pdf
  Neptu hari (Minggu 5, Senin 4, Selasa 3, Rabu 7, Kamis 8,
  Jumat 6, Sabtu 9) dan pasaran (Legi 5, Pahing 9, Pon 7,
  Wage 4, Kliwon 8) konsisten di ≥2 sumber tertulis sesi ini;
  atribusi primbon (Betaljemur Adammakna) dicatat sebagai
  atribusi tradisi, bukan fakta terverifikasi. Satu sumber
  blog sesi ini memuat rentang tahun kurup yang salah —
  bukti kenapa fixture jangkar wajib (Delta D-6).
- **Hijriah Intl: perilaku varian terdokumentasi + terprobe.**
  MDN (diakses 2026-12-13)
  https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/supportedValuesOf
  — `islamic-civil` = tabular epoch sipil (Jumat 16 Juli 622
  Julian), `islamic-tbla` = tabular epoch astronomis,
  `islamic-umalqura` = hitungan KACST 1300–1600 H lalu fallback
  civil di luar rentang, `islamic` generik = algoritma tak
  dispesifikasi (jangan dipakai). Probe Node sesi ini:
  2026-12-13 UTC → umalqura 4 Rajab 1448, civil 3 Rajab 1448 —
  selisih sehari antar varian itu nyata. Keputusan Delta D-6:
  mesin utama adalah aritmetika tabular civil tulisan tangan
  (deterministik, dapat dibalik Hijriah→Masehi, sama di semua
  browser), Intl hanya probe/pembanding berlabel; UI menyebut
  varian yang dipakai.
- **Dataset kota: sumber koordinat resmi ada, lisensi membatasi
  penyalinan.** Gazeter Republik Indonesia (BIG) memuat nama
  rupabumi baku + koordinat + keterangan wilayah, termasuk ibu
  kota provinsi (contoh terbaca sesi ini: Banda Aceh), diterbitkan
  berkala per PP 2/2021; tetapi halamannya menyatakan hak cipta
  BIG dan larangan memperbanyak tanpa izin tertulis
  (https://sinar.big.go.id/detail/referensi/16, diakses
  2026-12-13). Karena itu dataset kota **tidak** disalin massal
  dari Gazeter; metode yang sah di Delta D-5 (titik acuan
  ditranskripsi per baris dari sumber yang dicatat, fakta
  koordinat kota diverifikasi silang, bukan menyalin kompilasi).
  Zona waktu per kota mengikuti pembagian WIB/WITA/WIT yang
  berlaku; tiap baris membawa zona eksplisit, bukan diturunkan
  dari bujur.
- **Satuan tanah: nilai umum terverifikasi silang, variasi
  nyata.** ≥2 sumber tertulis sesi ini sepakat: 1
  tumbak/bata/ru/ubin = 14,0625 m² (3,75 × 3,75 m), 1 bau =
  500 ubin = 7.031,25 m² secara hitungan itu, 1 rante ≈ 400 m²
  (20 × 20 m). Sumber yang sama juga mencatat varian: bau
  7.096,5 m² (tradisi bouw/Cultuurstelsel), rante 404,685 m²
  (rantai persegi), pembulatan lisan 14 m². Kesimpulan jujur:
  faktor preset adalah **perkiraan adat berlabel**, dapat
  diedit, dengan varian terkenal ditampilkan sebagai catatan —
  bukan konstanta baku (Delta D-7).
- **Faraid: kerangka aturan + KHI terverifikasi silang.**
  Enam bagian pasti dari QS An-Nisa 11/12/176; hijab, 'aul,
  radd (pasangan tidak menerima radd menurut jumhur), dan
  kasus kakek+saudara sebagai beda pendapat klasik (Abu Bakr/
  Hanafi: kakek menghalangi saudara; Zaid bin Tsabit/jumhur:
  muqasamah) konsisten di sumber tertulis sesi ini, termasuk
  buku akademik IAIN Pontianak 2023 tentang kasus kontroversi
  kewarisan. KHI (Inpres 1/1991): Pasal 185 ahli waris
  pengganti (bagian tidak melebihi yang sederajat dengan yang
  diganti), Pasal 195 ayat (2) wasiat ≤1/3 kecuali semua ahli
  waris setuju, Pasal 209 wasiat wajibah anak/orang tua angkat
  ≤1/3 — teks pasal konsisten di ≥2 sumber sesi ini; naskah
  resmi KHI langsung **belum** dibuka, jadi catatan KHI di UI
  wajib diverifikasi ke naskah resmi saat ISL-6 sebelum tampil.
  Cakupan v1 + kasus baku: Delta D-7.
- **Nama bayi: tidak ada dataset terbuka siap pakai yang
  terbukti sah sesi ini.** Wiktionary (CC BY-SA 4.0) memuat
  lampiran nama Arab dengan sebagian glosa
  (https://en.wiktionary.org/wiki/Appendix:Arabic_given_names,
  diakses 2026-12-13) — dapat menjadi **salah satu** sumber
  kurasi per nama dengan atribusi + share-alike yang harus
  diputuskan sadar, bukan sumber tunggal dan bukan untuk
  disalin massal tanpa kurasi. Strategi kurasi + gerbang
  minimum jujur: Delta D-9.

## Delta & keputusan (nomor, dapat diarahkan ulang Aris)

### Delta D-1 — Basis aritmetika spec superseded oleh urutan fase
Spec §3.A menghitung dari basis live 179 (189/14/204/205). Fase 1+2
sudah mendarat lokal (202/15/218/219), jadi Fase 3 berakhir
**212/16/229/230**. Bukan perubahan scope: delta +10 tool,
+1 kategori, +11 sitemap/build persis seperti spec.

### Delta D-2 — Prasyarat platform spec sudah selesai di Fase 1
FAQPage JSON-LD + blok FAQ terlihat dan skema `tags` (spec §3.C,
indeks prasyarat 1–2) dibangun sekali di Fase 1. Fase 3 langsung
memakai: FAQ per tool dari spec §2 masuk registry, schema = teks
tampil persis, keywords = tags identik, tes pencarian kedua jalur
per sprint pemilik. Yang tersisa dari §3.C adalah kewajiban per
tool (query `?kota=` canonical, chip kota terindeks, `#weton`),
bukan pekerjaan platform baru.

### Delta D-3 — Gerbang fixture falak: label "Kemenag" harus dibuktikan, bukan diasumsikan
Ini gerbang pertama dan terpenting fase ini (spec U1). Yang sudah
terbukti resmi: Subuh −20° dan imsak −10 menit (di atas). Yang
belum: Isya, Ashar, ihtiyat per waktu, Terbit/Dhuha, pembulatan,
ketinggian. ISL-1 **tidak boleh** merilis label "metode Kemenag"
sebelum langkah berikut selesai dan tercatat di dataset:

1. Ambil tabel resmi dari https://bimasislam.kemenag.go.id/jadwal-sholat
   untuk minimal **3 kota** mewakili WIB/WITA/WIT (usulan:
   Jakarta, Makassar, Jayapura — kota final dicatat saat capture)
   × **2 bulan** berbeda musim (usulan: Februari dan Agustus
   tahun berjalan), seluruh kolom yang ditampilkan tabel
   (Imsak/Subuh/Terbit/Dhuha/Dzuhur/Ashar/Maghrib/Isya sejauh
   tersedia). Capture dilakukan lewat interaksi form resmi
   (browser/manusia); tiap tabel dicatat: kota persis seperti
   tertulis di pemilih, bulan/tahun, tanggal-jam capture, URL.
2. Simpan hasil capture sebagai fixture uji di repo
   (`tests/fixtures/falak-bimas-islam.json` atau setara) berisi
   fakta jadwal (angka waktu) + provenans capture — bukan
   menyalin tampilan/kompilasi situs; fixture hanya untuk
   pengujian, tidak ditampilkan sebagai konten.
3. Cocokkan hipotesis parameter awal (Subuh 20°, Isya 18°,
   Ashar Syafi'i, ihtiyat +2 menit semua waktu kecuali Terbit
   −2 menit, imsak Subuh−10, pembulatan ke atas/`Rounding.Up`,
   tanpa koreksi ketinggian) terhadap fixture dengan titik
   acuan kota dataset kita. Hipotesis ini **bukan klaim resmi**
   — ia titik mulai fitting. Selisih >1 menit pada waktu mana
   pun = gagal gerbang sampai dijelaskan (titik koordinat
   tabel resmi tidak diketahui persis, jadi selisih 1 menit
   yang konsisten arahnya dapat diterima beralasan tertulis;
   selisih sistematis ≥2 menit tidak).
4. Bila fitting membuktikan parameter lain (mis. ihtiyat
   berbeda per waktu, Dhuha = Terbit + N menit atau ketinggian
   matahari tertentu, koreksi ketinggian), dataset
   `falak-params` dibekukan dengan nilai hasil fitting +
   catatan "dibuktikan terhadap tabel resmi SIHAT capture
   [tanggal]", bukan "dikutip dari dokumen parameter resmi"
   bila dokumennya memang tidak ada/terbuka.
5. Bila tabel resmi tidak dapat dicapture sama sekali (form
   berubah, layanan mati): label metode turun jujur menjadi
   "Kriteria umum Indonesia — Subuh −20° (Kemenag), Isya −18°,
   ihtiyat 2 menit" tanpa mengklaim jadwal resmi/metode Kemenag
   penuh, FAQ menjelaskan statusnya, dan gerbang fixture
   diganti perbandingan terhadap ≥2 sumber jadwal independen
   yang dicatat. Keputusan turun label dicatat di todo ISL-1,
   tidak diam-diam.

Dataset `falak-params` mengikuti pola freeze Fase 1/2: berkas
data bermeta `{sumber, url, capturedAt/frozenAt, statusBukti
per parameter: resmi-langsung | hasil-fitting-fixture |
hipotesis-belum-terbukti, sha256}`; parameter berstatus terakhir
tidak boleh tampil di UI sebagai fakta.

### Delta D-4 — Arsitektur modul falak/kalender/dataset
Mekanisme bersama dibangun di sprint pemilik pertamanya, bukan
spekulatif (ponytail); presentasi per tool tetap dirancang
sendiri (aturan pemilik per-tool).

- `src/lib/falak/` (ISL-1): pembungkus `adhan` (satu-satunya
  tempat import `adhan`), parameter beku dari dataset, jadwal
  sehari/sebulan dalam zona kota (bukan zona perangkat),
  imsak/Dhuha turunan, bearing + jarak kiblat (haversine
  tulisan tangan; koordinat Ka'bah dibekukan dengan sumber
  tertulis yang dicatat saat ISL-2 — belum diverifikasi sesi
  perencanaan, jangan mengarang presisi), pemformat
  WIB/WITA/WIT. Dipakai `jadwal-sholat`, `arah-kiblat`,
  `imsakiyah-cetak`. Koreksi ketinggian hanya masuk bila
  Delta D-3 membuktikannya; `adhan` tidak menyediakannya.
- `src/lib/kalender/` (ISL-4): konversi tabular Hijriah
  (civil) dua arah tulisan tangan + probe Intl berlabel,
  aritmetika Jawa kurup Asapon (rentang dukungan dinyatakan),
  pasaran/weton/neptu, aturan puasa/hari besar. Dipakai
  `konverter-hijriah`, `kalender-puasa`, penanda Ramadan
  `jadwal-sholat`/`imsakiyah-cetak` (ISL-1/2 memakai penanda
  Ramadan sederhana dari tabular yang sama — bila modul belum
  lahir, fungsi tabular minimal lahir di ISL-1 dan dipindah
  utuh ke `kalender/` di ISL-4, bukan ditulis dua kali).
- Dataset beku berprovenans di `src/data/` pola Fase 1/2
  (meta sumber + tanggal + sha256, build tidak fetch):
  `falak-params`, `kota-preset`, `zakat-params`, `nama-bayi`,
  `satuan-tanah`. Skrip `scripts/freeze-*.mjs` berasersi keras
  hanya untuk dataset yang transkripsinya mekanis (kota, nama);
  dataset kecil hasil keputusan (parameter, zakat) cukup berkas
  data + tes hash/provenans — jangan membangun mesin freeze
  untuk 10 angka.
- Penyimpanan lokal hanya preferensi `free.*.v1` dapat dihapus
  satu klik: kota terpilih, metode, favorit nama, sesi tasbih.
  Koordinat geolocation tidak pernah disimpan/dikirim.
- Dependensi baru fase ini tepat dua: `adhan@4.4.6` +
  `suncalc@2.1.4` (versi persis terverifikasi, ISL-1), lazy
  hanya di halaman pemiliknya; beranda/katalog/kategori 0 chunk
  kategori ini dan 0 `.wasm`. Ukuran chunk per halaman diukur
  dari `dist/` raw+gzip dan dilaporkan di todo sprint pemilik.

### Delta D-5 — Dataset kota v1: 38 ibu kota provinsi + kota besar, titik acuan per baris
Cakupan mengikuti rekomendasi spec §7.2: **38 ibu kota provinsi
+ kota besar hingga total ±60–80 kota**. Dataset dibangun di
ISL-1 (bukan perencanaan — koordinat tidak dikarang di dokumen
ini) dengan kontrak:

- Tiap baris: `nama, provinsi, lat, lng, zona (WIB|WITA|WIT),
  titikAcuan (deskripsi, mis. "kantor wali kota"/"pusat kota"),
  sumber (nama sumber + URL/edisi), dicekPada`.
- Sumber koordinat per baris dicatat dan dapat
  dipertanggungjawabkan: transkripsi fakta titik acuan dari
  sumber tertulis per kota (Gazeter BIG sebagai rujukan
  pemeriksaan nama/koordinat ibu kota — dengan catatan hak
  cipta di atas, jadi bukan salinan massal kompilasinya),
  diverifikasi silang terhadap sumber kedua untuk sampel dan
  untuk semua kota fixture Delta D-3. Baris tanpa sumber tidak
  masuk; kota yang sumbernya tidak ditemukan ditunda, bukan
  ditebak koordinatnya.
- Validasi programatik saat freeze: jumlah baris, 38/38 ibu
  kota provinsi hadir, lat/lng dalam rentang Indonesia,
  zona konsisten dengan provinsi (pengecualian nyata dicatat
  eksplisit per baris), tidak ada duplikat nama+provinsi,
  slug `?kota=` unik. Kegagalan asersi = freeze tidak menulis.
- UI menyatakan jadwal kota memakai titik acuan kota; pengguna
  di luar daftar memakai geolocation atas klik atau kota
  terdekat. Perluasan ke kabupaten/kota penuh adalah keputusan
  pemilik berbasis data, bukan janji v1.

### Delta D-6 — Kalender: tabular civil sebagai mesin, Asapon berjangkar, label hisab permanen
- Hijriah: mesin utama aritmetika **tabular civil** tulisan
  tangan (epoch sipil, siklus 30 tahun) — deterministik,
  dua arah, identik di semua browser, dan cocok dengan
  definisi `islamic-civil` MDN. `Intl` umalqura hanya
  ditawarkan sebagai pembanding berlabel bila probe
  `resolvedOptions().calendar` membuktikan variannya benar
  tersedia; `islamic` generik dilarang (algoritma tak
  dispesifikasi). UI selalu menyebut "hisab tabular — dapat
  beda ±1 hari dari keputusan isbat pemerintah" di workspace,
  FAQ, lembar cetak, dan .ics.
- Jawa: aritmetika kurup **Asapon** dengan jangkar
  1 Sura 1867 J = Selasa Pon 24 Maret 1936; rentang dukungan
  v1 dinyatakan eksplisit (usulan: 1936–2052, rentang kurup
  Asapon; di luar itu weton/pasaran tetap dapat dihitung dari
  siklus 35 hari tetapi tanggal Jawa ditolak berpesan jujur,
  karena kurup sebelum/sesudahnya berbeda varian
  Surakarta/Yogyakarta). Fixture jangkar wajib: 1 Sura tahun
  Alip/Ehe/Jimawal/Je/Dal/Be/Wawu/Jimakir dalam satu windu
  (hari+pasaran+tanggal Masehi), 17 Agustus 1945 (Jumat Legi —
  diverifikasi ulang saat ISL-4 dari sumber tertulis, bukan
  ingatan), dan tanggal hari ini saat build. Neptu dari tabel
  terverifikasi silang di atas, framing budaya bukan ramalan.
- Kalender puasa memakai mesin yang sama; Ayyamul Bidh yang
  jatuh hari haram ditandai konfliknya; 6 hari Syawal sebagai
  rentang anjuran; Nuzulul Quran berlabel tradisi.

### Delta D-7 — Faraid & satuan tanah: cakupan v1 eksplisit, yang beda pendapat tidak dihitung diam-diam
**Faraid v1 (fiqh klasik jumhur/Syafi'i, pecahan BigInt eksak):**
ahli waris yang dimodelkan — suami; istri (1–4, bagian bersama
dibagi rata); anak laki-laki/perempuan; cucu laki-laki/perempuan
dari anak laki-laki (satu tingkat); ayah; ibu; kakek (ayah dari
ayah); nenek (ibu dari ibu, ibu dari ayah); saudara kandung
laki/perempuan; saudara seayah laki/perempuan; saudara seibu
laki/perempuan. Aturan: fardhu enam bagian, ashabah
(bi-nafsihi/bi-ghayrihi/ma'a ghayrihi), hijab, 'aul, radd ke
ahli waris nasab (pasangan tidak menerima radd; sisa tanpa
penerima radd tampil sebagai baris eksplisit "sisa — baitul
mal/musyawarah", tidak hilang), umariyyatain, urutan potong
jenazah → utang → wasiat (peringatan >1/3, bukan blokir diam)
→ waris.
**Di luar v1 dan dinyatakan di halaman:** kakek bersama saudara
kandung/seayah (beda pendapat klasik — UI menampilkan panel
penjelasan dua pendapat dan menolak menghitung kombinasi itu,
bukan memilih diam-diam; kakek tanpa saudara tetap dihitung
sebagai pengganti ayah), paman/keponakan/dzawil arham, cucu
dari anak perempuan, buyut ke bawah, munasakhat, khuntsa,
janin, mafqud, halangan waris (beda agama/pembunuhan — input
diasumsikan ahli waris yang berhak dan dinyatakan), ahli waris
pengganti KHI Pasal 185 dan wasiat wajibah Pasal 209 sebagai
**catatan informasi** (bukan mode hitung; teks diverifikasi ke
naskah resmi KHI saat ISL-6), harta bersama dipisah manual
berperingatan. Mode KHI penuh = v2 (spec §7.3).
**Kasus baku wajib hijau sebelum rilis** (susunan → harapan
pecahan eksak; sumber tertulis tiap kasus dicatat di berkas tes
ISL-6):
1. Istri + anak laki + anak perempuan → 1/8, 7/12, 7/24.
2. Suami + 2 anak perempuan + ibu + ayah → 'aul 15: suami
   1/5, tiap anak perempuan 4/15, ibu 2/15, ayah 2/15.
3. Suami + 2 saudara perempuan kandung → 'aul 7: suami 3/7,
   tiap saudara 2/7.
4. Ibu + anak perempuan → radd: ibu 1/4, anak 3/4.
5. Istri + ibu + ayah (umariyyatain) → 1/4, 1/4, 1/2.
6. Suami + ibu + ayah (umariyyatain) → 1/2, 1/6, 1/3.
7. Anak perempuan + ibu + ayah → 1/2, 1/6, 1/3 (ayah fardhu
   + sisa).
8. 2 anak perempuan + ibu → radd: tiap anak 2/5, ibu 1/5.
9. Anak laki + saudara laki kandung + ibu → ibu 1/6, anak
   5/6, saudara 0 (hijab, beralasan tampil).
10. Saudara perempuan kandung + saudara perempuan seayah +
    saudara perempuan seibu → radd: 3/5, 1/5, 1/5.
11. Anak perempuan + cucu perempuan (dari anak laki) + ibu
    → radd: 3/5, 1/5, 1/5.
12. Anak perempuan + saudara perempuan kandung → 1/2, 1/2
    (ashabah ma'a ghayrihi).
13. Ayah + ibu + 2 saudara laki kandung → ayah 5/6, ibu 1/6
    (turun karena saudara, meski saudara terhalang ayah),
    saudara 0.
14. Istri tunggal → 1/4 + sisa 3/4 baris eksplisit (tidak
    diradd ke pasangan).
15. Kakek + saudara laki kandung → **ditolak berpanel beda
    pendapat**, bukan angka.
Jumlah pecahan tiap kasus terbukti tepat 1 (kasus 14: 1/4 +
sisa eksplisit = 1).
**Satuan tanah v1:** preset berlabel perkiraan adat —
tumbak/bata/ru/ubin 14,0625 m², bau 7.031,25 m² (= 500 ×
14,0625, konsisten internal), rante 400 m², are 100 m²,
hektare 10.000 m²; catatan varian (bau 7.096,5 m² tradisi
bouw, rante 404,685 m² rantai persegi, pembulatan lisan
14 m²) tampil di workspace/FAQ; semua faktor dapat diedit
("faktor manualmu"); arahan pengukuran BPN untuk legal.

### Delta D-8 — Gradien per-tool usulan perencanaan (ter-audit)
Pasangan berikut lulus audit programatik perencanaan ini
(bebas tabrakan dua arah vs 218 pasangan existing + kategori
`#047857 → #b45309`, saling unik); sprint pemilik memasangnya
apa adanya atau mengaudit ulang bila mengubah:

| Tool | Gradien |
| :--- | :--- |
| `jadwal-sholat` | `#059669 → #d97706` |
| `arah-kiblat` | `#047857 → #0d9488` |
| `imsakiyah-cetak` | `#92400e → #065f46` |
| `tasbih-digital` | `#065f46 → #65a30d` |
| `konverter-hijriah` | `#0f766e → #b45309` |
| `kalender-puasa` | `#15803d → #d97706` |
| `kalkulator-zakat` | `#166534 → #ca8a04` |
| `waris-faraid` | `#134e4a → #a16207` |
| `konverter-satuan-tanah` | `#854d0e → #4d7c0f` |
| `nama-bayi-islami` | `#0d9488 → #f59e0b` |

Glyph per tool mengikuti gaya flat existing `src/lib/glyphs.ts`
(satu glyph khusus per slug, audit unik di ISL-9); loaded
symbols agama tidak dipakai sebagai ornamen dekoratif.

### Delta D-9 — Nama bayi: kurasi bersumber per nama, gerbang minimum jujur
Target spec 300–600 nama bersumber per nama adalah pekerjaan
kurasi terpanjang fase ini. Strategi yang mengikat:
- Skema entri: `nama, arab, gender (L/P/unisex), arti,
  asalBahasa, tema[], varianEjaan[], sumber {nama, url/edisi,
  dicekPada}`. Entri tanpa sumber tidak masuk; arti adalah
  glosa yang ditulis ulang dari sumber kamus, bukan salinan
  daftar incumbent.
- Sumber yang sah: kamus/ensiklopedia nama tertulis yang
  dicatat per entri; Wiktionary CC BY-SA 4.0 boleh menjadi
  salah satu rujukan glosa dengan atribusi dan kewajiban
  share-alike atas dataset turunan yang **diputuskan sadar
  sebelum** memakainya (bila tidak ingin share-alike, batasi
  Wiktionary sebagai alat cek silang, bukan sumber glosa).
  Scraping situs nama bayi ditolak (spec §2.8).
- Kurasi dimulai sebagai pekerjaan latar sejak ISL-1 (batch
  tercatat di todo, tiap batch terverifikasi sumbernya),
  tool-nya rilis ISL-8. **Gerbang minimum rilis: 300 nama**
  terkurasi bersumber (seimbang L/P, dinyatakan jumlahnya di
  halaman). Bila 300 tidak tercapai saat ISL-8 tiba, pilihannya
  hanya dua dan dicatat terbuka: tunda `nama-bayi-islami`
  (fase berakhir 211 tool sampai menyusul) atau rilis dengan
  jumlah tercapai yang dinyatakan apa adanya atas persetujuan
  Aris — **tidak** mengisi kekurangan dengan entri tanpa
  sumber. Mengurangi scope diam-diam dilarang.

### Delta D-10 — Ritme pemeliharaan angka resmi (belum terkonfirmasi Aris)
Spec §3.D/§7.9: cek SK nisab + fitrah/fidyah BAZNAS tiap awal
tahun/pra-Ramadan, cek tabel/parameter Bimas Islam pra-Ramadan,
perbarui label tahun Hijriah FAQ. Seperti Delta D-9 Fase 2,
perintah "kerjakan semua" mengizinkan pembangunan, bukan
otomatis mengikatkan ritme bertahun-tahun; rencana membuat
update semurah mungkin (swap dataset beku + fixture) dan
menamai cadence-nya. Label tahun/SK di UI + banner basi
melewati `validUntil` dataset zakat adalah pengaman sejak v1.
Tidak ada cron/hook dibuat sebelum konfirmasi Aris.

## Peta data (angka → sumber → sprint freeze)

| Data yang dibutuhkan | Sumber verifikasi | Sprint | Status perencanaan |
| :--- | :--- | :--- | :--- |
| Sudut Subuh −20°, imsak −10 mnt | Kemenag/Bimas Islam resmi langsung (URL di atas) | ISL-1 | **Terbukti** |
| Isya/Ashar/ihtiyat/Terbit/Dhuha/pembulatan/ketinggian | Fitting terhadap tabel resmi SIHAT capture (Delta D-3) | ISL-1 | UNVERIFIED — gerbang label |
| Tabel fixture 3 kota × 2 bulan | bimasislam.kemenag.go.id/jadwal-sholat (form resmi) | ISL-1 | Belum tercapture (form JS) |
| Opsi Subuh Muhammadiyah −18° | Keputusan PP 734/KEP/I.0/B/2021 | ISL-1 | **Terbukti** (Subuh saja) |
| Koordinat + zona kota preset ±60–80 | Transkripsi per baris bersumber + silang (Delta D-5) | ISL-1 | Kontrak siap, data belum |
| Koordinat Ka'bah (bearing/jarak) | Sumber tertulis dicatat saat freeze | ISL-2 | Belum diverifikasi |
| Nisab 2026 Rp91.681.728/thn, 2,5% | baznas.go.id/zakatpenghasilan, SK 15/2026 | ISL-5 | **Terbukti**, verifikasi ulang saat freeze |
| Fitrah Rp50.000/jiwa 2026 | baznas.go.id, SK 14/2026 (berbeda per daerah) | ISL-5 | **Terbukti** sebagai acuan RI |
| Fidyah rupiah/hari 2026 | Teks SK 14/2026 / halaman pusat langsung | ISL-5 | UNVERIFIED (baru kutipan daerah) |
| Kurup Asapon, windu, neptu | Sonobudoyo + tesis UIN Walisongo + silang | ISL-4 | Terverifikasi silang |
| Tabular Hijriah civil | Definisi MDN `islamic-civil` | ISL-4 | **Terbukti** definisi |
| Aturan faraid + kasus baku | Kitab/buku akademik tertulis per kasus | ISL-6 | Kerangka terverifikasi |
| Catatan KHI 185/195/209 | Naskah resmi KHI (Inpres 1/1991) | ISL-6 | Pasal konsisten ≥2 sumber, naskah resmi belum dibuka |
| Faktor satuan tanah + varian | ≥2 sumber tertulis (Delta D-7) | ISL-7 | Terverifikasi silang sebagai perkiraan |
| Nama bayi 300–600 bersumber | Kamus per entri (Delta D-9) | ISL-1→8 | Belum ada dataset |

## Urutan sprint Fase 3

Fondasi falak + retensi harian dulu, kurasi nama berjalan latar
sejak awal, faraid tidak dikejar musim. Detail + gerbang per
sprint di `tasks/plan-islami.md`; checklist di
`tasks/todo-islami.md`.

| Sprint | Isi | Tool/kategori kumulatif |
| :--- | :--- | :--- |
| ISL-1 | Install adhan/suncalc persis, fixture Bimas + freeze falak-params + dataset kota, modul `falak/`, shell kategori, `jadwal-sholat`; kurasi nama batch awal latar | 203/16 |
| ISL-2 | `arah-kiblat` + `imsakiyah-cetak` (mesin falak sama) | 205/16 |
| ISL-3 | `tasbih-digital` | 206/16 |
| ISL-4 | Modul `kalender/` + `konverter-hijriah` (weton `#weton`) + `kalender-puasa` | 208/16 |
| ISL-5 | Freeze zakat-params + `kalkulator-zakat` | 209/16 |
| ISL-6 | Mesin faraid BigInt + suite kasus baku + `waris-faraid` | 210/16 |
| ISL-7 | `konverter-satuan-tanah` | 211/16 |
| ISL-8 | `nama-bayi-islami` (gerbang ≥300 nama bersumber) | 212/16 |
| ISL-9 | Integrasi: FAQ 10 tool, gradien/glyph audit, internal linking, gerbang akhir 212/16/229/230 | 212/16 |

File ownership per sprint (pola existing): komponen
`src/components/tools/<Nama>Tool.astro`, registry
`src/content/tools/<slug>.json`, pendaftaran komponen di
`src/pages/tools/[slug].astro`, gradien di
`src/lib/categories.ts`, glyph di `src/lib/glyphs.ts`, mesin di
`src/lib/falak/` / `src/lib/kalender/` / berkas lib per tool,
dataset `src/data/`, tes `tests/islami-isl<N>.test.mjs` +
`tests/islami-isl<N>-smoke.mjs`. Tautan internal ke tool yang
belum lahir menyusul di sprint pemiliknya — tanpa tautan mati
di commit mana pun.

## Strategi pengujian (mengikat semua sprint)

- **Node unit/fixture:** fixture falak Delta D-3 (selisih
  menit per waktu per kota), bearing kiblat vs hitungan
  lingkaran besar independen di tes, fixture zakat contoh
  resmi BAZNAS + ambang nisab tepat, suite faraid 15 kasus
  Delta D-7 (pecahan eksak, jumlah = 1, penolakan kakek+
  saudara), fixture kalender (jangkar Asapon, tabular dua
  arah bolak-balik identitas, Ayyamul Bidh hari haram),
  faktor tanah konsisten internal, dataset nama (skema,
  sumber hadir, keseimbangan gender, duplikat).
- **CDP smoke + screenshot:** per tool keadaan terisi/
  berinteraksi desktop + mobile 390px diperiksa mata sebelum
  commit (hitung mundur berjalan, dial kompas fallback, lembar
  A4 terpratinjau, pohon faraid terisi, lingkaran tasbih,
  grid kalender, meter nisab) — bukan halaman kosong, bukan
  metrik CDP saja. Sentuh ≥44px, primer ≥52px, alternatif
  non-gesture berfungsi, `prefers-reduced-motion` dihormati.
- **Census + aritmetika dist:** responsive audit 0 meluber
  (halaman build × 360/390/768, dihitung ulang tiap sprint;
  akhir 690), aritmetika tool/kategori/sitemap/build dari
  `dist/` tiap sprint, llms.txt memuat tool baru + seksi
  kategori.
- **Pencarian dua jalur:** kueri representatif tiap tool
  posisi 0 di palet SiteNav DAN indeks search.wasm;
  keywords = tags identik; FAQ tampil = schema = registry.
- **Tautan mati + CSP/eksternal:** asersi nol tautan mati
  `/tools|/kategori` seluruh dist (pola KAR-8/GAJ-9); 0
  request eksternal per halaman tool baru; CSP/`_headers`
  diff nol; beranda/katalog/kategori 0 `.wasm` dan 0 chunk
  kategori ini; chunk lazy per halaman diukur raw+gzip.
- **Offline/sensor fallback:** lokasi ditolak → kota manual;
  sensor absen/ditolak → dial statis berinstruksi; iOS tanpa
  vibrate → saklar getar disembunyikan; halaman pernah dibuka
  tetap bekerja offline (service worker) untuk
  jadwal/kiblat/tasbih; zona perangkat ≠ zona kota berlabel.
  Perilaku sensor nyata (U7) hanya terbukti di perangkat
  fisik — headless tidak boleh mengklaimnya.
- **Regresi:** `node --test tests/*.test.mjs` hijau,
  `npm run build` EXIT terverifikasi (`astro check` tidak
  dipakai — hang di VM ini).

## Register risiko

| # | Risiko | Dampak | Mitigasi / gerbang |
| :--- | :--- | :--- | :--- |
| R-1 | Parameter Kemenag selain Subuh/imsak tidak terbukti resmi (U1) | Jadwal meleset menit / klaim resmi palsu | Delta D-3: fixture SIHAT 3 kota × 2 bulan, fitting, turun label jujur bila gagal |
| R-2 | Tabel resmi SIHAT tidak dapat dicapture (form JS/layanan berubah) | Gerbang fixture macet | Instruksi capture presisi + jalur turun label Delta D-3.5; capture manual/browser oleh koordinator |
| R-3 | Titik acuan kota ≠ titik tabel resmi | Selisih 1 menit disalahartikan parameter salah | Toleransi beralasan tertulis; kota fixture diverifikasi silang koordinatnya |
| R-4 | Angka zakat basi (SK tahunan, fitrah daerah) | Nominal salah tampil sebagai ketetapan | Label SK+tahun dekat hasil, edit manual, `validUntil` + banner basi, ritme Delta D-10 |
| R-5 | Fidyah Rp65.000 hanya kutipan daerah | Angka belum terbukti dibekukan | Tidak dibekukan di perencanaan; gerbang teks SK/pusat ISL-5 atau input manual |
| R-6 | Faraid salah aturan/kasus beda pendapat dihitung diam-diam | Pembagian waris menyesatkan keluarga berduka | Suite 15 kasus baku, pecahan eksak, penolakan kakek+saudara berpanel, disclaimer permanen |
| R-7 | Tanggal Hijriah hisab dikira ketetapan isbat | Ramadan/Idul meleset sehari tanpa peringatan | Label ±1 hari di workspace/FAQ/cetak/.ics; tabular dinyatakan |
| R-8 | Kurup Jawa varian/rentang salah | Weton/tanggal Jawa meleset | Asapon berjangkar + rentang dukungan dinyatakan + fixture windu |
| R-9 | Dataset nama bayi kurang/berarti karangan | Tool tipis atau menyesatkan | Delta D-9: sumber per entri, gerbang 300, tunda/nyatakan apa adanya, tanpa scraping |
| R-10 | Kompas magnetik meleset/deklinasi | Arah kiblat keliru beberapa derajat | Label utara magnetik, kalibrasi gambar-8, fallback manual kelas satu, arahan ukur falak untuk masjid |
| R-11 | Lokasi/data sensitif bocor lewat penyimpanan/request | Kepercayaan = produk kategori ini | Zero-upload konstruksi, 0 request eksternal teruji, koordinat tidak disimpan, preferensi `free.*.v1` dapat dihapus |
| R-12 | Chunk adhan/suncalc/dataset membengkakkan halaman | Halaman tool berat, katalog ikut memuat | Lazy per halaman, ukur raw+gzip dari dist, beranda/katalog 0 chunk |
| R-13 | Build ±23 menit + runtime restart | Gerbang palsu / dist setengah jadi | Satu build sekali jalan; verifikasi EXIT + isi dist sebelum rebuild |

## UNVERIFIED yang diwariskan (jangan dikutip sebagai fakta)

U1 parameter Kemenag selain Subuh −20°/imsak −10 (gerbang
Delta D-3) · U2 volume pencarian semua intent · U3 fidyah
rupiah 2026 dari pusat langsung · U4 SK nisab/fitrah tahun
sesudah 2026 · U5 naskah resmi KHI langsung (pasal konsisten
≥2 sumber) · U6 dukungan Intl islamic per browser nyata
(probe wajib, mesin utama tabular) · U7 perilaku sensor
orientasi per platform/perangkat nyata · U8 koordinat Ka'bah
bersumber tertulis · U9 ukuran bundle final dari dist ·
U10 tanggal Ramadan/Idul sebagai ketetapan (selalu hisab
±1 hari) · U11 dataset nama bayi (jumlah/sumber) · U12
koordinat kota per baris (kontrak Delta D-5, data di ISL-1).

## Gerbang setiap sprint (Definition of Done repo + aturan pemilik)

Build lolos (`npm run build`, EXIT terverifikasi) · regresi
`node --test tests/*.test.mjs` hijau · census responsive
0 meluber (halaman build × 3 lebar, dihitung ulang) ·
aritmetika dari `dist/` · beranda/katalog 0 `.wasm`/`wasm_exec`
dan 0 chunk kategori ini · CSP ketat tidak berubah · fixture
sprint hijau · label provenans/metode tampil di workspace ·
screenshot desktop + mobile keadaan terisi diperiksa mata
sebelum commit · sentuh ≥44px, primer ≥52px, slider
berpasangan input angka, gesture beralternatif non-gesture,
`prefers-reduced-motion` · FAQ tampil = schema persis,
keywords = tags identik · commit lokal Bahasa Indonesia per
unit terverifikasi; push + deploy hanya per milestone atas
persetujuan Aris.

*Dokumen perencanaan ini tidak membangun tool apa pun, tidak
menginstall dependensi, dan tidak mengubah kode produk/package.
Langkah berikutnya: ISL-1 dengan gerbang fixture Delta D-3
sebagai pekerjaan pertama.*

## Adendum eksekusi ISL-1 (2026-12-13)

- **Gerbang fixture D-3 → turun label D-3.5 dieksekusi.**
  Upaya capture resmi terdokumentasi: halaman
  bimasislam.kemenag.go.id/jadwal-sholat hanya menyajikan form
  pemilih Provinsi/Kota/Bulan/Tahun (JS) tanpa tabel, dan tidak
  ada endpoint/API publik resmi terdokumentasi yang ditemukan;
  agen implementasi tidak memiliki live browser untuk submit
  form. Label yang tampil karena itu persis D-3.5: “Kriteria
  umum Indonesia — Subuh −20° (Kemenag), Isya −18°, ihtiyat
  2 menit”, dengan pernyataan bukan jadwal resmi Kemenag di
  hero, FAQ, dan meta. Title/intro kategori disesuaikan tanpa
  klaim “metode Kemenag”. Fixture pembanding dua sumber
  independen (bukan klaim resmi): relay myQuran API publik
  (klaim penyedia data Bimas, tidak diverifikasi sebagai
  capture resmi) 3 kota WIB/WITA/WIT × Februari + Agustus 2026
  dan hitungan astronomis AzanMap Desember 2026, tercatat
  berprovenans di tests/fixtures/falak-pembanding.json.
  Parameter hasil fitting: Subuh 20°, Isya 18°, Ashar Syafi'i,
  ihtiyat +2 (Subuh/Dzuhur/Ashar/Maghrib/Isya), Terbit −3,
  imsak −10, Dhuha = Terbit tampil +27, rounding up, tanpa
  ketinggian — selisih ≤1 menit terhadap 18 baris myQuran.
  Status bukti per parameter di src/data/falak-params.json.
  Bila capture resmi kelak memungkinkan (live browser/sumber
  resmi baru), gerbang D-3 dapat diulang untuk menaikkan label.
- **Dataset kota D-5 tercapai:** 72 kota (38 ibu kota provinsi
  + 34 kota besar), koordinat titik representatif GeoNames
  (CC BY 4.0, atribusi tampil), kontrak per baris + asersi
  programatik di scripts/freeze-kota-preset.mjs; bukan salinan
  Gazeter BIG.
- **Nama bayi D-9:** 0 entri di ISL-1 (jujur, lihat
  docs/plans/nama-bayi-kurasi-catatan.md); gerbang 300 tetap
  di ISL-8.

## Adendum eksekusi ISL-2 (2026-12-13)

- **Koordinat Ka'bah dibekukan** di `src/data/kabah.json`:
  21,4225° LU / 39,82617° BT dari infobox artikel "Kaaba"
  Wikipedia bahasa Inggris yang dibuka dan dibaca langsung
  2026-12-13 (21°25′21″N 39°49′34″E), titik acuan pusat
  bangunan Masjidil Haram, sha256 atas titiknya. Disilang
  titik internal `adhan@4.4.6` (`Qibla.js` terpasang dibaca):
  21.4225241/39.8261818, beda ±3 m — bearing dari Indonesia
  beda <0,001°, jauh di bawah ketelitian kompas HP. Bearing
  memakai `Qibla()` adhan, jarak haversine tulisan tangan ke
  titik beku; keduanya dinyatakan apa adanya di UI/FAQ.
  Fixture kota acuan (Jakarta 295,15°/±7.920 km, Makassar
  292,48°/9.148 km, Jayapura 291,34°/11.238 km) cocok
  hitungan lingkaran besar dan hukum kosinus independen.
  Deklinasi magnetik tidak dikoreksi v1 dan dilabeli;
  untuk masjid diarahkan ukur falak/theodolit.
- **Ramadan tabular selalu 30 hari** (bulan ganjil dalam
  tabular civil), jadi `imsakiyah-cetak` menyediakan pilihan
  29/30 hari berlabel "sesuaikan isbat" — bukan mengarang
  panjang Ramadan dari hisab lain. 1 Ramadan 1448 H hisab
  tabular = 8 Februari 2027, selalu berlabel ±1 hari vs
  isbat di lembar, FAQ, dan salinan. Label metode D-3.5
  dipertahankan persis di lembar cetak (tetap, tidak dapat
  dihapus lewat catatan kaki yang dapat disunting).
- **Sensor kompas defensif**: `requestPermission` iOS,
  `deviceorientationabsolute`, `webkitCompassHeading/
  Accuracy`, orientasi relatif dilabeli belum terverifikasi
  utara, low-pass sirkular, selaras ±2° menyala + getar,
  kalibrasi gambar-8 saat akurasi rendah/tidak dilaporkan/
  izin gagal, fallback manual slider+angka setara.
  Perilaku sensor perangkat nyata tetap **UNVERIFIED
  headless** (smoke hanya mock + fallback absen).
- **Nama bayi D-9**: tetap 0 entri, tidak dikerjakan ISL-2;
  gerbang 300 tetap di ISL-8.

## Adendum eksekusi ISL-3..ISL-8 (ringkasan, 2026-12-13)

Detail per sprint + bukti ada di `tasks/todo-islami.md`
(centang + status jujur tiap item); ringkasan delta:

- **ISL-3 tasbih-digital**: logika murni `src/lib/tasbih.ts`,
  storage satu kunci `free.tasbih-digital.v1` dapat dihapus,
  getar/wake lock fallback berlabel; getar + wake lock
  perangkat nyata UNVERIFIED headless.
- **ISL-4 mesin kalender**: `src/lib/kalender/` tabular civil
  dua arah (mesin utama) + probe Intl umalqura berlabel
  (`islamic` generik dilarang), Jawa kurup Asapon berjangkar
  24 Maret 1936, rentang dukungan 24 Mar 1936–25 Agu 2052
  dinyatakan, di luar rentang weton tetap + tanggal Jawa
  ditolak berpesan. Tabular ISL-1 dipindah utuh (tanpa mesin
  kedua); penanda Ramadan memakai modul ini. Ketetapan isbat
  tetap di luar tool: semua tanggal Hijriah berlabel hisab
  tabular ±1 hari.
- **ISL-5 kalkulator-zakat**: nisab SK 15/2026 +
  fitrah SK 14/2026 diverifikasi ulang di halaman pusat
  baznas.go.id saat freeze; **fidyah Rp65.000/jiwa/hari kini
  terbukti dari halaman pusat langsung** (bukan lagi kutipan
  daerah — U3 tertutup) dan dibekukan berlabel SK 14/2026 +
  takaran 1 mud. `validUntil` 2027-01-01 + banner basi.
- **ISL-6 waris-faraid**: mesin BigInt eksak cakupan v1
  delta D-7, suite 15 kasus baku bersumber tertulis,
  penolakan kakek+saudara + musyarakah berpanel dua pendapat,
  sisa eksplisit. **Naskah resmi KHI berisi teks pasal
  185/195/209 belum berhasil dibuka** (JDIH BPK hanya Inpres
  penyebarluasan; JDIH MA artikel, bukan naskah pasal) —
  detail pasal TIDAK ditampilkan sebagai fakta di UI/FAQ
  (dikunci tes), hanya arahan umum KUA/Pengadilan Agama.
  U5 tetap terbuka.
- **ISL-7 konverter-satuan-tanah**: faktor perkiraan adat
  berprovenans 6 sumber tertulis, varian tampil, semua faktor
  adat dapat diedit berlabel faktor manual; bukan baku
  nasional/legal, arahan BPN di workspace.
- **ISL-8 nama-bayi-islami**: gerbang D-9 tercapai —
  **308 entri = 150 L + 150 P + 8 uniseks eksplisit**,
  sumber per entri Wiktionary Appendix:Arabic given names +
  indeks OpenArabic yang mengaitkan Wiktionary per nama,
  tanpa scraping incumbent, arti Indonesia ditulis ulang.
  Keputusan lisensi sadar D-9: glosa turunan Wiktionary
  **CC BY-SA 4.0**, dataset dilabeli CC BY-SA 4.0 + atribusi
  tampil di UI (catatan kurasi:
  `docs/plans/nama-bayi-kurasi-catatan.md`). Jumlah 308
  dinyatakan apa adanya, bukan klaim terlengkap.

## Adendum integrasi akhir ISL-9 (2026-12-13)

Audit programatik `tests/islami-isl9.test.mjs` (10 tes) +
smoke CDP `tests/islami-isl9-smoke.mjs` atas dist segar
satu build penuh; hasil gerbang akhir tercatat di
`tasks/todo-islami.md` ISL-9.

- **Status gerbang fixture D-3.5 (final fase ini):** capture
  tabel resmi SIHAT tetap mustahil terdokumentasi (form JS
  tanpa tabel/API publik; agen tanpa live browser). Label
  yang tampil persis D-3.5 — "Kriteria umum Indonesia —
  Subuh −20° (Kemenag), Isya −18°, ihtiyat 2 menit", bukan
  jadwal/mode resmi Kemenag — di hero, FAQ, meta, dan lembar
  imsakiyah; fixture pembanding dua sumber independen
  selisih ≤1 menit pada 18 baris uji. Menaikkan label
  mensyaratkan capture resmi kelak (live browser/sumber
  resmi baru) + fitting ulang; tidak diklaim sekarang.
- **Cakupan tercapai:** kota preset **72** (38 ibu kota
  provinsi + 34 kota besar, titik representatif GeoNames
  CC BY 4.0, atribusi tampil); nama bayi **308** bersumber
  CC BY-SA 4.0 (di atas); fidyah terbukti halaman pusat
  BAZNAS (ISL-5); KHI naskah resmi **belum** (ISL-6).
- **Audit integrasi:** FAQ tampil = schema = registry 10/10;
  keywords = tags 10/10; gradien kategori + 10 per-tool nol
  tabrakan dua arah terhadap `categories.ts` akhir; glyph
  10/10 unik; internal linking spec §2 antar-10-tool +
  related existing (`timezone-converter` ↔ jadwal,
  `unit-converter` ↔ tanah, keuangan ↔ zakat) + tautan
  tertunda sprint awal terpasang; kategori tepat 10 kartu;
  sitemap 229 + llms.txt seksi Islami & Budaya dari registry
  212; nol tautan mati seluruh dist; pencarian palet +
  search.wasm posisi 0 kueri representatif 10 tool; 0
  request eksternal halaman kategori + 10 tool; CSP diff nol
  sepanjang fase (`public/_headers` tidak disentuh
  ISL-1..9); beranda/kategori 0 wasm + 0 chunk kategori;
  chunk lazy per halaman terukur raw+gzip dari dist (tes
  ISL-9 mencetaknya). Review lintas fase: `adhan` hanya
  dibungkus `src/lib/falak/`, kalender satu mesin, nol
  `fetch(` di 10 komponen, storage hanya `free.*.v1`
  (kota slug/metode/preferensi/favorit/sesi) tanpa koordinat,
  tanpa klaim resmi di luar bukti.
- **Offline/sensor sejauh headless:** geolocation ditolak
  (jadwal + kiblat) → pesan + kota manual tetap jalan;
  sensor orientasi absen → dial manual + bearing tampil;
  offline service worker: reload jadwal/kiblat/tasbih dari
  cache berfungsi (hitung mundur, bearing, ketuk tasbih,
  lencana offline) — teruji emulasi jaringan CDP.
- **Register UNVERIFIED akhir fase:** parameter falak selain
  Subuh −20°/imsak −10 sebagai ketetapan resmi (D-3.5);
  naskah resmi KHI pasal 185/195/209; SK BAZNAS tahun
  sesudah 2026; ketetapan isbat Ramadan/Idul (selalu hisab
  ±1 hari); perilaku sensor orientasi, geolocation, getar,
  wake lock, clipboard, dan cetak/PDF pada perangkat/browser
  nyata (termasuk Safari/Firefox + iOS); dukungan Intl
  umalqura per browser nyata; arti/ejaan nama di luar glosa
  sumber; variasi satuan tanah per desa; volume pencarian
  intent. Tidak satu pun dikutip sebagai fakta di UI.
- **Ritme pemeliharaan delta D-10: belum terkonfirmasi
  Aris.** Cek SK BAZNAS tahunan/pra-Ramadan + cek parameter
  Bimas pra-Ramadan belum menjadi pekerjaan terjadwal; tidak
  ada cron/hook dibuat. Pengaman v1: label SK/tahun dekat
  hasil + banner basi melewati `validUntil` 2027-01-01 +
  label metode D-3.5. Update dirancang swap dataset beku +
  fixture.
- **Milestone:** Fase 3 selesai lokal 212 tool / 16 kategori
  / sitemap 229 / build 230, siap push + deploy **hanya atas
  approval card Aris** — tidak dieksekusi di sprint ini.
  Live tetap 179/13 sampai milestone itu disetujui
  (gabungan Fase 1+2+3 menanti keputusan cadence Aris).
