# free-toolkits — Konsep Kategori 15: Islami & Budaya (10 Tools)

Dokumen ini adalah **konsep/spesifikasi produksi** (belum dibangun) untuk kategori baru
**Islami & Budaya**, disusun 12 Desember 2026 dari riset
`research_notes/ide-tools-baru-20261212/report.md` §3-K3, mengikuti format
`docs/concepts/kategori-11/spec.md`, dan tunduk pada aturan repo
(`fee-toolkits/AGENTS.md`: spec-driven-development untuk konsep, impeccable untuk
desain UI, ponytail sebagai sikap kesederhanaan). Perintah pemilik yang mengikat
konsep ini, verbatim: *"buat semua konsep, dan pastikan semuanya SEO friendly,
dan tidak hanya form, tapi juga harus interaktif, UX yang cerdas"* dan standar
berdiri: *"anda harus benar-benar memikirkan setiap konsep pada setiap tools!!!
interactive, rapi, animatif, sesuai dengan tool..."* — karena itu setiap tool di
§2 dirancang pengalamannya satu per satu (apa yang hidup, apa yang beranimasi,
bagaimana hasilnya ditampilkan, bagaimana ibu jari menggerakkannya), bukan
distempel templat form yang sama.

Verifikasi penulis konsep (12 Desember 2026), semua dari sumber yang benar-benar
dibuka/dijalankan sesi ini:

1. **Slug bebas tabrakan.** Kesepuluh slug usulan (`jadwal-sholat`,
   `kalkulator-zakat`, `waris-faraid`, `konverter-hijriah`, `kalender-puasa`,
   `tasbih-digital`, `arah-kiblat`, `nama-bayi-islami`, `imsakiyah-cetak`,
   `konverter-satuan-tanah`) dan slug kategori `islami-budaya` dicari dengan
   `grep -ril` ke seluruh `src/` — **nol hasil** untuk semuanya. Registry saat
   ini tepat **179 berkas** `src/content/tools/*.json` dalam **13 kategori**.
2. **Gradien kategori bebas tabrakan** (metode dan hasil lengkap di §1.A).
3. **Engine terverifikasi ke registry npm + isi tarball**: `adhan` **4.4.6**,
   lisensi **MIT** (teks LICENSE di tarball), tanpa dependensi, ESM+types;
   `suncalc` **2.1.4**, lisensi **BSD-2-Clause** — dibuktikan dari berkas
   `LICENSE` di dalam tarball, karena field `license` di metadata npm-nya
   **kosong** (jangan menyimpulkan lisensi dari metadata saja).
4. **Nisab zakat terverifikasi dari sumber resmi**: baznas.go.id menyatakan
   nisab zakat penghasilan/jasa 2026 = 85 gram emas 14 karat =
   **Rp91.681.728/tahun** atau **Rp7.640.144/bulan**, kadar 2,5%, berdasarkan
   **SK Ketua BAZNAS Nomor 15 Tahun 2026** (§2.2, register §6.A).
5. **Parameter Kemenag konsisten di sumber sekunder, belum dari dokumen resmi
   langsung**: Subuh −20°, Isya −18°, Ashar Syafi'i, ihtiyat 2 menit, imsak =
   Subuh −10 menit. Dokumen resmi Bimas Islam **wajib** dibuka dan dibekukan
   saat build (§2.1) — angka ini tidak boleh dikutip sebagai "resmi" sebelum
   itu (UNVERIFIED U1).
6. **Struktur SEO existing dibaca dari kode**: halaman tool memakai
   `ToolLayout` (deskripsi ringkas di atas workspace, detail + "Cara pakai" di
   bawah), `SeoHead` (title/meta/canonical/OG/Twitter), JSON-LD
   `SoftwareApplication` + `BreadcrumbList` dari `src/lib/seo.ts`, halaman
   kategori `CollectionPage` + `ItemList` + `CATEGORY_INTROS`. **Belum ada**
   `FAQPage` di mana pun — konsep ini mensyaratkan penambahannya (§3.C).
   Registry memakai field `keywords` (skema `content.config.ts`, dipakai
   pencarian situs); 62 berkas lama juga membawa `tags`. Konsep ini mengisi
   **keduanya dengan himpunan yang sama** agar konsisten (§3.C).

**Dua keputusan bentuk yang diambil konsep ini** (alasan SEO lengkap di §2.4 dan
§2.9, dikumpulkan sebagai keputusan pemilik §7.5–7.6): **weton tidak dipecah**
menjadi tool sendiri di v1 — ia menjadi mode kelas-satu di dalam
`konverter-hijriah` dengan deep-link `#weton`; **`imsakiyah-cetak` tetap tool
terpisah** dari `jadwal-sholat` — intent pencarian, pengguna (takmir masjid),
dan hasil akhirnya (lembar A4) berbeda, mesinnya sama.

---

## 1. Overview, Prinsip & Stack

### A. Posisi kategori & gradien

Kategori 15 adalah **Islami & Budaya** — 10 tool: Jadwal Sholat, Kalkulator
Zakat, Waris Islam (Faraid), Konverter Hijriah & Weton, Kalender Puasa &
Hari Besar Islam, Tasbih Digital, Arah Kiblat, Nama Bayi Islami, Imsakiyah
Cetak untuk Masjid, dan Konverter Satuan Tanah Lokal. Rasional dari riset K3:
ini satu-satunya usulan kategori dengan **retensi harian** (jadwal sholat
dibuka tiap hari), **puncak musiman Ramadan** (zakat fitrah, imsakiyah,
kalender puasa), dan **muatan shareable budaya** (weton, nama bayi) sekaligus —
kombinasi yang tidak dimiliki kategori existing mana pun, sementara
incumbent-nya tersebar satu-topik. Fit zero-upload-nya sempurna: astronomi dan
aritmetika murni di perangkat, lokasi tidak pernah dikirim ke mana pun.

Slug kategori mengikuti `categorySlug()` di `src/lib/categories.ts` (lowercase,
`&` menjadi spasi, run non-alfanumerik menjadi satu `-`): nama "Islami &
Budaya" → **`islami-budaya`**. Judul tampilan: "Islami & Budaya".

**Gradien kategori — `#047857 → #b45309`** (emerald-700 → amber-700: hijau
Islami menuju cokelat-emas budaya/agraris). Bukti pemeriksaan programatik
penulis konsep: skrip Python mengekstrak **seluruh** pasangan hex dari
`src/lib/categories.ts` dengan regex atas pola `'#rrggbb', '#rrggbb'` —
**203 pasangan terdaftar, 193 unik** (mencakup `CATEGORY_GRADIENTS`,
`TOOL_GRADIENTS`, dan `BRAND_GRADIENT`). Pasangan `#047857 → #b45309`
**tidak muncul**, dan arah baliknya pun tidak. Ujung-ujungnya memang dipakai
pasangan lain (`#047857` sebagai ujung akhir dua pasangan; `#b45309` di tujuh
pasangan), tetapi **pasangannya** unik — itulah kriteria bebas-tabrakan yang
dipakai kategori sebelumnya. Sepuluh pasangan gradien per tool adalah
kewajiban tahap perencanaan dengan audit yang sama (§3.B).

**Intro kategori (draf untuk `CATEGORY_INTROS['Islami & Budaya']`, dua
paragraf mengikuti pola existing):**

> Sepuluh tool gratis untuk ibadah dan budaya Nusantara yang berjalan
> sepenuhnya di browser: jadwal sholat metode Kemenag dengan hitung mundur
> waktu berikutnya, arah kiblat berkompas, dan imsakiyah Ramadan siap cetak
> A4 untuk masjid; kalkulator zakat penghasilan, maal, emas, fitrah, dan
> fidyah dengan nisab berlabel SK BAZNAS; pembagian waris faraid dengan pohon
> keluarga interaktif; konverter tanggal Hijriah, Masehi, dan Jawa lengkap
> dengan pasaran, weton, dan neptu; kalender puasa sunnah dan hari besar
> Islam; tasbih digital sentuh besar; pencari nama bayi Islami beserta
> artinya; dan konverter satuan tanah lokal tumbak, bata, rante, dan bau.
>
> Semua dihitung di perangkatmu — lokasi untuk jadwal sholat dan kiblat tidak
> pernah dikirim ke server, angka zakat dan warismu tidak pernah diunggah,
> tanpa akun dan tanpa iklan. Parameter hisab, sumber nisab, dan batas
> kejujuran tiap tool (termasuk selisih ±1 hari kalender Hijriah terhadap
> keputusan isbat pemerintah) dinyatakan terbuka di halaman masing-masing.

Sudut intro yang disengaja: **retensi + privasi + transparansi metode**. Tiga
hal yang membedakan dari incumbent satu-topik: (1) satu katalog tepercaya
dengan metode hisab dan sumber angka dinyatakan, bukan kotak hitam;
(2) zero-upload yang benar-benar berarti di sini — lokasi, penghasilan, dan
susunan keluarga adalah data sensitif; (3) PWA offline: jadwal sholat tetap
terbuka di masjid/sawah tanpa sinyal.

### B. Prinsip non-negosiable

1. **100% client-side, zero-upload, zero backend.** Tidak ada tool kategori
   ini yang butuh jaringan setelah halaman dimuat. Tidak ada API jadwal
   sholat, tidak ada harga emas live, tidak ada geocoding server. CSP
   `connect-src 'self'` tidak berubah; tidak ada origin eksternal baru.
2. **Lokasi adalah API perangkat, bukan jaringan.** Geolocation dan sensor
   orientasi hanya diminta **atas klik eksplisit** (preseden kamera QR #97),
   hasilnya hanya dipakai menghitung di halaman itu, tidak disimpan kecuali
   kota preset pilihan pengguna di localStorage (konvensi `free.*.v1`, dapat
   dihapus satu klik), dan **tidak pernah dikirim**. Pernyataan privasi ini
   tampil di UI tiap tool berlokasi, bukan hanya di teks SEO bawah.
3. **ATURAN PEMILIK 1 — Interaktif & animatif sesuai fungsi (mengikat).**
   Setiap tool adalah workspace yang dirancang dari fungsinya: hitung mundur
   sholat yang hidup, kompas yang bergerak mengikuti tangan, pohon keluarga
   faraid yang tumbuh saat ahli waris ditambah, tasbih sebesar telapak
   tangan. Input → tombol → teks output = **GAGAL brief**. Hasil selalu
   berupa kartu/batang/lembar yang dirancang — tidak pernah dump mentah,
   tidak pernah tautan polos sebagai aksi utama.
4. **ATURAN PEMILIK 2 — Mobile UX dirancang sengaja (mengikat).** Semua
   kontrol ≥44×44px; aksi primer (cetak, unduh, salin, hitung) **≥52px** di
   zona ibu jari; satu tangan; setiap gesture (geser tanggal, putar kompas,
   ketuk tasbih) punya alternatif non-gesture setara (stepper, input angka,
   tombol); tidak ada makna yang hanya ada di hover. Animasi menghormati
   `prefers-reduced-motion`. Keadaan "izin ditolak / sensor tidak ada"
   dirancang sebagai warga kelas satu dengan jalan keluar manual, bukan
   pesan error.
5. **Kejujuran metode di muka.** Parameter hisab (sudut, ihtiyat, mazhab
   Ashar), tahun SK nisab, dan label ±1 hari Hijriah-vs-isbat tampil di
   workspace, bukan disembunyikan di catatan kaki. Tool yang menyangkut
   hukum (faraid, zakat) membawa disclaimer "alat bantu hitung, bukan
   putusan hukum/fatwa" di workspace.
6. **Angka resmi dibekukan dengan provenance.** Setiap angka yang berasal
   dari otoritas (parameter Kemenag, nisab BAZNAS, nilai fitrah/fidyah)
   disimpan sebagai dataset bertanggal + sumber + tautan resmi, ditampilkan
   di UI ("Nisab per SK BAZNAS No. 15 Tahun 2026"), dan selalu dapat
   **diedit manual** oleh pengguna. Tanpa ritme peninjauan tahunan, angka
   beku menjadi kebohongan — ritmenya dicatat di §3.D.
7. **Offline adalah fitur, bukan efek samping.** PWA existing (service
   worker) membuat halaman yang pernah dibuka tetap bekerja tanpa jaringan;
   karena semua hitungan lokal, jadwal sholat/kiblat/tasbih berfungsi penuh
   offline. Ini dinyatakan di UI ("bekerja offline setelah dibuka sekali")
   dan diuji (§3.C) — sudut diferensiasi nyata melawan situs jadwal yang
   bergantung server.
8. **Lazy per tool.** Chunk JS kategori ini hanya dimuat di halaman tool-nya;
   beranda & katalog tetap 0 chunk kategori ini dan 0 referensi `.wasm`.
   Nol modul Wasm baru di seluruh kategori — 10/10 JavaScript.

### C. Stack & versi terverifikasi (12 Desember 2026)

| Komponen | Paket / Runtime | Versi | Lisensi | Metode verifikasi | Peran |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Mesin waktu sholat + kiblat | `adhan` | **4.4.6** | **MIT** | Registry npm + LICENSE & type definitions di tarball aktual; nol dependensi; `CalculationParameters(method, fajrAngle, ishaAngle, …)` + `adjustments` + `Madhab`; `Qibla(coordinates)` | #1 jadwal, #7 bearing kiblat, #9 imsakiyah |
| Posisi matahari (visual) | `suncalc` | **2.1.4** | **BSD-2-Clause** | LICENSE di tarball (metadata npm kosong — lihat jebakan §5); `sideEffects: false` | Busur matahari & posisi matahari hidup di #1; fase bulan di #5 (opsional) |
| Kalender Hijriah platform | `Intl.DateTimeFormat` (`islamic`, `islamic-umalqura`, `islamic-civil`) | API platform | — | Dukungan per browser **UNVERIFIED** (U6) — wajib probe + fallback aritmetika tabular tulisan tangan | #4, #5 |
| Sensor kompas | `DeviceOrientationEvent` (+ `requestPermission` iOS) | API platform | — | Perilaku per platform UNVERIFIED (U7); fallback manual wajib | #7 |
| Getar | `navigator.vibrate` | API platform | — | Tidak ada di iOS Safari — degradasi diam berlabel | #6, #7 |
| Cetak A4 | CSS `@media print` + `window.print()` | API platform | — | Pola invoice existing | #9, #1, #5 |
| Ekspor kalender | `.ics` tulisan tangan | kode sendiri | — | Format RFC 5545 terdokumentasi | #5, #1 (pengingat) |
| Semua hitungan lain | JS tulisan tangan | kode sendiri | — | Zakat/faraid/konversi adalah aritmetika + aturan; fixture mengunci (§3.C) | #2, #3, #4, #8, #10 |

**Sengaja TIDAK dipakai:** API jadwal sholat eksternal (melanggar zero-upload
+ CSP), peta tile eksternal untuk kiblat (origin baru + lokasi bocor ke
penyedia tile — kompas + bearing cukup, §2.7), dataset nama bayi hasil
scraping situs lain (risiko lisensi kompilasi, §2.8), harga emas live
(data live = angka beku berbahaya; input manual + preset SK, §2.2).

Ukuran bundle final per tool **diukur dari `dist/` saat build** (aturan
ukur-dari-dist proyek); angka tarball di sini (`adhan` unpacked 769.016 B
termasuk bundle UMD/CJS/types — yang dikirim hanya modul ESM yang
ter-tree-shake) adalah bukti arah, bukan anggaran byte.

### D. Konteks musiman & retensi (dasar urutan bangun)

- **Harian:** jadwal sholat + kiblat + tasbih — alasan pengguna kembali dan
  memasang PWA. Ini pintu retensi kategori.
- **Ramadan (puncak tahunan):** imsakiyah cetak (takmir mencetak sebelum
  Ramadan), zakat fitrah (akhir Ramadan), kalender puasa, jadwal sholat
  (imsak/maghrib). Halaman-halaman ini harus live **jauh sebelum** Ramadan
  agar terindeks saat puncak; konsep tidak menjanjikan tanggal Ramadan
  berikutnya sebagai fakta isbat (±1 hari, §2.4).
- **Sepanjang tahun, momen hidup:** nama bayi (kehamilan), faraid (kematian
  keluarga — sensitif, nada UI wajib tenang), zakat maal/penghasilan
  (gajian/akhir tahun), weton (pernikahan, pindah rumah — framing budaya).
- **Budaya/agraris:** satuan tanah muncul saat jual-beli warisan/sawah —
  intent transaksional, volume kecil tapi sangat spesifik.

---

## 2. Matriks Spesifikasi Detail 10 Tools

Konvensi tiap tool: **Identitas** (nama Indonesia, slug, fungsi, pengguna) →
**Pengalaman interaktif** (yang hidup, animasi, hasil, mobile, keadaan) →
**SEO** (intent, title/H1/meta draf, keywords+tags, FAQ, structured data,
tautan internal) → **Engine & data** → **Batas jujur**. Pola halaman mengikuti
ToolLayout existing: deskripsi ringkas di atas, workspace langsung, detail +
FAQ + cara pakai di bawah workspace. Title halaman final = `{title} —
free-toolkits` oleh layout; draf title di bawah adalah `{title}`-nya. H1 =
title registry. Meta description = kalimat pertama deskripsi registry
(dipotong `metaDescription()`), jadi draf meta di bawah wajib menjadi kalimat
pertama deskripsi.

### 2.1 Jadwal Sholat — slug `jadwal-sholat`

- **Identitas.** Nama: **Jadwal Sholat & Imsakiyah**. Fungsi: jadwal
  Imsak–Isya hari ini (dan tanggal pilihan) untuk kota preset atau lokasi
  perangkat, hitung mundur ke waktu berikutnya, kiblat ringkas, strip
  imsakiyah 7 hari / mode Ramadan. Pengguna: semua Muslim Indonesia, tiap
  hari; takmir yang mengecek jadwal masjid; musafir.
- **Pengalaman interaktif — WAJIB.**
  - **Hero hitung mundur hidup:** kartu besar "Maghrib dalam 02:14:33"
    berdetak tiap detik (tabular-nums, tanpa layout shift), cincin progres
    melingkar yang terisi dari waktu sebelumnya ke berikutnya, dan **busur
    matahari** (suncalc) dengan titik matahari bergerak sesuai jam perangkat
    — langit kartu berubah gradasi mengikuti fase hari (fajar/siang/senja/
    malam) dengan transisi halus, menghormati `prefers-reduced-motion`
    (gradasi statis per fase bila reduced).
  - **Kartu jadwal:** 8 baris kartu (Imsak, Subuh, Terbit, Dhuha, Dzuhur,
    Ashar, Maghrib, Isya), waktu yang sedang berjalan tersorot, yang sudah
    lewat diredupkan dengan centang halus, yang berikutnya berdenyut lembut.
    Ketuk baris → detail satu baris (kriteria sudutnya, mis. "Subuh: matahari
    −20°") — edukasi metode tanpa meninggalkan workspace.
  - **Pemilih kota:** pencarian kota preset (chip kota populer + kolom cari
    ≥52px) dan tombol "Pakai lokasiku" (izin hanya atas klik). Kota
    terpilih tersimpan lokal; kunjungan berikutnya langsung menampilkan
    jadwal tanpa bertanya lagi. Stepper tanggal ‹ › + tombol "Hari ini";
    geser (swipe) kartu untuk ganti hari di mobile, stepper tetap ada.
  - **Kiblat ringkas:** chip kompas mini dengan bearing derajat dari kota/
    lokasi terpilih + tautan kartu besar ke `arah-kiblat` (bukan tautan
    polos).
  - **Strip imsakiyah:** 7 hari ke depan sebagai tabel mini yang dapat
    digeser; saat bulan Hijriah = Ramadan (atau dipilih manual), strip
    berubah mode imsakiyah dengan kolom Imsak/Maghrib ditebalkan dan CTA
    kartu ke `imsakiyah-cetak`.
  - **Aksi primer ≥52px:** "Cetak jadwal bulan ini" (print CSS tabel
    sebulan) dan "Salin jadwal hari ini" (teks rapi siap WhatsApp).
    Pengingat: tombol "Ingatkan saat waktunya" memakai notifikasi opt-in
    situs yang sudah ada **selama halaman/PWA terbuka** — dilabeli jujur
    bukan alarm latar (tidak ada push server; §5 jebakan).
  - **Keadaan & error jujur:** lokasi ditolak/gagal → banner tenang "Lokasi
    tidak dibagikan — pilih kota manual, jadwal tetap akurat untuk kota
    itu" + fokus ke pencarian kota (bukan halaman mati). Zona waktu
    perangkat ≠ zona kota terpilih → label eksplisit "menampilkan waktu
    {kota} (WIB/WITA/WIT), jam perangkatmu berbeda". Offline → badge kecil
    "Offline — jadwal dihitung di perangkat".
- **SEO.**
  - Intent: "jadwal sholat hari ini", "jadwal sholat [kota]" (Jakarta,
    Surabaya, Bandung, Medan, Makassar, Semarang, Palembang, Depok, Bekasi,
    Tangerang…), "jadwal imsakiyah", "jam berapa maghrib hari ini".
  - **Strategi halaman kota — keputusan konsep (mengikat): SATU halaman tool
    + preset kota di query, BUKAN halaman per kota.** Alasan: 514
    kabupaten/kota × halaman yang isinya hanya beda angka adalah varian
    tipis massal yang ditolak standar proyek (riset §5) dan berisiko
    dianggap doorway; satu halaman kuat memusatkan otoritas, dan jadwal
    per kota tetap dapat dibagikan lewat URL `?kota=surabaya` (canonical
    tetap ke `/tools/jadwal-sholat/`, query tidak diindeks terpisah).
    Relevansi kota ditangkap secara sah di dalam halaman: bagian H2 di bawah
    workspace "Jadwal sholat kota-kota besar" berisi chip/tautan preset
    (teks kota terindeks sebagai konten halaman, tiap chip membuka tool
    dengan kota itu), FAQ menyebut contoh kota, dan title/meta menyebut
    "semua kota Indonesia". Bila data Search Console kelak membuktikan
    intent kota tertentu sangat besar, halaman kota **kurasi terbatas**
    (mis. 10 kota) dengan konten unik nyata (koordinat acuan, masjid agung,
    catatan zona) dapat dipertimbangkan sebagai keputusan pemilik baru —
    bukan varian massal (§7.2).
  - Title/H1: `Jadwal Sholat Hari Ini — Kemenag, Semua Kota Indonesia`.
    Meta: "Jadwal sholat hari ini metode Kemenag (Subuh −20°, Isya −18°)
    untuk semua kota Indonesia, dengan hitung mundur waktu berikutnya,
    imsakiyah, dan arah kiblat — dihitung di perangkatmu, bisa offline,
    tanpa akun."
  - Keywords = tags: `jadwal sholat`, `jadwal sholat hari ini`,
    `jadwal sholat jakarta`, `jadwal imsakiyah`, `waktu sholat`,
    `jadwal sholat kemenag`, `imsak maghrib hari ini`, `prayer times
    indonesia`.
  - FAQ (tampil + FAQPage): "Metode apa yang dipakai jadwal ini?" ·
    "Kenapa jadwal di sini beda 1–2 menit dari masjid dekat rumah?" ·
    "Jam berapa imsak dan maghrib hari ini?" · "Apakah lokasi saya
    dikirim ke server?" · "Bisakah dipakai offline?" · "Apa beda metode
    Kemenag dan Muhammadiyah untuk Subuh?"
  - Structured data: `SoftwareApplication` + `BreadcrumbList` (existing) +
    `FAQPage` (baru, §3.C). **Tidak** memakai markup Event per waktu sholat
    (bukan event publik; menyesatkan).
  - Tautan internal: `arah-kiblat`, `imsakiyah-cetak`, `kalender-puasa`,
    `tasbih-digital`; dari kategori dan dari `timezone-converter` (konteks
    zona) sebagai related.
- **Engine & data.** `adhan` 4.4.6: `CalculationParameters(null, 20, 18)`
  kustom berlabel "Kemenag" (bukan mengandalkan preset bernama negara lain),
  `madhab = Shafi`, `adjustments` untuk ihtiyat. **Parameter resmi wajib
  diverifikasi dari sumber Kemenag/Bimas Islam saat build lalu dibekukan**
  sebagai dataset `falak-params` bertanggal+sumber: sudut Subuh/Isya, besar
  dan arah ihtiyat per waktu (termasuk perlakuan Terbit), pembulatan menit,
  koreksi ketinggian bila ada, imsak = Subuh −10 menit. Fixture penerimaan:
  cocokkan ≥3 kota × ≥2 bulan terhadap tabel resmi Bimas Islam yang
  diterbitkan; selisih >1 menit = gagal build sampai dijelaskan. Dataset
  kota preset: nama, provinsi, lat/lng titik acuan, zona waktu — sumber
  koordinat dicatat per baris (ibu kota kabupaten/kota), dibekukan sebagai
  berkas data lokal; cakupan awal §7.2. Pilihan metode alternatif (keputusan
  §7.1): Muhammadiyah (Subuh −18°) dan MWL sebagai opsi berlabel, default
  Kemenag — perbedaan Subuh ±8 menit dijelaskan di UI, bukan disembunyikan.
- **Batas jujur.** Jadwal hitungan dapat beda ±1–2 menit dari tabel masjid
  setempat (titik koordinat, ihtiyat, pembulatan) — UI menyatakan "untuk
  ibadah berjamaah ikuti azan masjid terdekat". Bukan jadwal resmi Kemenag;
  menyebut metode ≠ mengklaim diterbitkan Kemenag. Pengingat hanya selama
  halaman terbuka. Tanggal jauh di masa depan tetap hitungan astronomi,
  bukan ketetapan.

### 2.2 Kalkulator Zakat — slug `kalkulator-zakat`

- **Identitas.** Nama: **Kalkulator Zakat**. Fungsi: zakat penghasilan,
  maal/tabungan, emas, perdagangan, fitrah, dan fidyah dalam satu workspace
  bertab. Pengguna: karyawan (gajian), pemilik tabungan/emas, pedagang,
  kepala keluarga menjelang Idul Fitri.
- **Pengalaman interaktif — WAJIB.**
  - **Tab jenis zakat** sebagai kartu pilihan besar (≥52px) dengan ikon
    garis; berganti tab menganimasikan panel (fade/slide pendek) dan
    mempertahankan angka yang relevan (mis. harga emas).
  - **Meter nisab hidup:** batang horizontal yang terisi mengikuti input,
    garis ambang nisab berlabel rupiah; di bawah nisab batang berwarna
    netral dengan teks "kurang RpX lagi mencapai nisab", melewati ambang
    batang berubah hijau dengan animasi dan kartu hasil muncul. Ini inti
    interaktifnya: pengguna *melihat* kewajiban lahir saat angka digeser.
  - Input rupiah berformat ribuan otomatis + slider pendamping untuk
    penghasilan (slider selalu berpasangan input angka); stepper jiwa untuk
    fitrah; pilihan beras (kg/liter) dan harga per kg yang dapat diedit.
  - **Kartu hasil besar:** nominal zakat (angka tabular besar), rincian
    langkah hitung sebagai daftar berurutan yang dapat dilipat ("2,5% ×
    Rp… = Rp…"), label sumber nisab + tahun SK, dan saklar bruto/bersih
    untuk penghasilan yang dilabeli jelas mana yang sedang dipakai.
  - Aksi primer ≥52px: "Salin ringkasan" (teks siap WhatsApp: jenis,
    dasar, nisab, hasil, sumber) dan "Cetak ringkasan". **Tidak ada tombol
    bayar/donasi** — tool menghitung, bukan menyalurkan (§5).
  - Keadaan: input kosong → meter di nol dengan contoh angka samar
    (placeholder), bukan hasil Rp0 yang membingungkan; harga emas diubah
    manual → label berubah "harga emas manualmu" menggantikan label SK.
- **SEO.** Intent: "kalkulator zakat", "cara menghitung zakat penghasilan",
  "nisab zakat 2026", "zakat fitrah berapa", "zakat emas 85 gram".
  Title/H1: `Kalkulator Zakat — Penghasilan, Maal, Emas & Fitrah`.
  Meta: "Hitung zakat penghasilan, maal, emas, perdagangan, fitrah, dan
  fidyah dengan nisab 85 gram emas berlabel SK BAZNAS — meter nisab hidup,
  rincian langkah, tanpa unggah data penghasilanmu."
  Keywords = tags: `kalkulator zakat`, `zakat penghasilan`, `nisab zakat`,
  `zakat fitrah`, `zakat emas`, `zakat maal`, `cara menghitung zakat`,
  `fidyah puasa`.
  FAQ: "Berapa nisab zakat penghasilan tahun ini?" · "Zakat penghasilan
  dihitung dari gaji bruto atau bersih?" · "Apakah tabungan di bawah nisab
  wajib zakat?" · "Berapa zakat fitrah per jiwa?" · "Kapan zakat maal
  dibayar (haul)?"
  Structured data: SoftwareApplication + Breadcrumb + FAQPage.
  Tautan internal: `jadwal-sholat` (Ramadan), `kalender-puasa`,
  `waris-faraid`, dan related keuangan existing (invoice/compound) secukupnya.
- **Engine & data.** Aritmetika JS tulisan tangan + dataset beku
  `zakat-params` bertanggal+sumber: nisab 85 gram, kadar 2,5%, nilai rupiah
  SK BAZNAS No. 15 Tahun 2026 (Rp91.681.728/thn; Rp7.640.144/bln — terverifikasi
  baznas.go.id sesi ini), fitrah 2,5 kg/3,5 liter beras per jiwa + nilai
  rupiah acuan tahun berjalan, fidyah per hari. **Saat build wajib
  verifikasi ulang ke baznas.go.id** (SK tahun berjalan bisa berganti) dan
  bekukan dengan tanggal cek; UI selalu menampilkan "per SK … tahun …" dan
  semua nilai dapat diedit. Harga emas preset = turunan SK (bukan harga
  pasar live — dilarang mengklaim "harga emas hari ini").
- **Batas jujur.** Alat bantu hitung, bukan fatwa; perbedaan pendapat
  (bruto/bersih, zakat profesi) ditampilkan sebagai pilihan berlabel, bukan
  diputuskan diam-diam. Nilai rupiah nisab/fitrah basi bila SK baru terbit —
  label tahun adalah pengamannya, ritme cek tahunan §3.D. Tidak menyalurkan
  zakat; penyaluran diarahkan menyebut BAZNAS/LAZ resmi secara teks saja.

### 2.3 Waris Islam (Faraid) — slug `waris-faraid`

- **Identitas.** Nama: **Kalkulator Waris Islam (Faraid)**. Fungsi:
  pembagian harta waris menurut faraid dengan pohon keluarga interaktif,
  pecahan eksak, dan penjelasan tiap bagian. Pengguna: keluarga yang baru
  kehilangan, mahasiswa hukum Islam, penyuluh/KUA sebagai alat bantu.
  Nada UI: tenang, tanpa selebrasi/confetti — konteks duka.
- **Pengalaman interaktif — WAJIB.**
  - **Pohon keluarga hidup:** kanvas/diagram sederhana — pewaris di tengah,
    kartu ahli waris tumbuh mengelilingi saat ditambahkan lewat chip
    stepper besar (Suami/Istri, Anak laki-laki, Anak perempuan, Ayah, Ibu,
    Saudara laki-laki, Saudara perempuan, Kakek, Nenek, Cucu… cakupan §7.3).
    Kartu yang **terhalang (hijab)** tampil redup bergaris coret halus
    dengan alasan satu baris ("terhalang oleh anak laki-laki") — pengguna
    belajar aturan dari melihatnya bekerja.
  - **Batang bagian beranimasi:** batang horizontal bertumpuk 100% yang
    beranimasi ulang tiap perubahan susunan; tiap segmen berwarna konsisten
    per ahli waris, ketuk segmen/kartu → panel penjelasan (dasar bagian:
    fardhu 1/8, ashabah, 'aul menaikkan penyebut, radd mengembalikan sisa).
  - Input harta: total harta, dikurangi biaya jenazah, utang, wasiat
    (wasiat dibatasi peringatan bila >1/3 sisa — bukan diblokir diam-diam,
    dijelaskan). Hasil per ahli waris: **pecahan eksak + persen + rupiah**
    dalam kartu, jumlah terbukti 100%.
  - Aksi primer ≥52px: "Cetak rincian pembagian" (lembar rapi untuk
    musyawarah keluarga) dan "Salin ringkasan". Skenario contoh satu ketuk
    ("Suami + 2 anak perempuan + ibu") untuk yang baru pertama membuka.
  - Keadaan: belum ada ahli waris → pohon kosong berpetunjuk; susunan
    mustahil (suami + istri bersamaan) dicegah di UI dengan penjelasan;
    sisa tak terbagi (radd/baitul mal) ditampilkan sebagai baris eksplisit,
    tidak hilang.
- **SEO.** Intent: "kalkulator waris islam", "cara menghitung faraid",
  "pembagian warisan anak laki laki perempuan", "hukum waris islam".
  Title/H1: `Kalkulator Waris Islam (Faraid) — Pohon Keluarga Interaktif`.
  Meta: "Hitung pembagian waris Islam (faraid) dengan pohon keluarga
  interaktif: bagian tiap ahli waris dalam pecahan, persen, dan rupiah,
  lengkap dengan penjelasan hijab, 'aul, dan radd — data keluarga tidak
  diunggah."
  Keywords = tags: `kalkulator waris islam`, `faraid`, `pembagian warisan`,
  `hukum waris islam`, `ahli waris`, `bagian anak perempuan warisan`,
  `aul radd hijab`.
  FAQ: "Berapa bagian anak perempuan bila ada anak laki-laki?" · "Apa itu
  'aul dan radd?" · "Apakah wasiat boleh lebih dari sepertiga?" · "Siapa
  saja yang terhalang (hijab)?" · "Apakah hasil ini bisa dipakai di
  pengadilan?" (jawaban jujur: alat bantu, putusan di Pengadilan Agama).
  Structured data: SoftwareApplication + Breadcrumb + FAQPage.
  Tautan internal: `kalkulator-zakat`, `konverter-satuan-tanah` (warisan
  tanah), `nama-bayi-islami` secukupnya.
- **Engine & data.** Rule engine JS tulisan tangan dengan aritmetika pecahan
  eksak (BigInt rasional — bukan float; jumlah bagian harus tepat 1).
  Cakupan aturan v1 dirancang eksplisit: fardhu pasangan/orang tua/anak/
  saudara, ashabah, hijab, 'aul, radd, wasiat ≤1/3, urutan potong
  (jenazah → utang → wasiat → waris). **Suite tes kasus baku wajib** sebelum
  rilis (§3.C): minimal kasus-kasus klasik terdokumentasi — umariyyatain,
  'aul (suami + 2 saudara perempuan kandung), radd (ibu + anak perempuan),
  hijab saudara oleh anak laki-laki/ayah, anak perempuan tunggal 1/2,
  istri + anak 1/8, kakek bersama saudara (kasus beda pendapat — dilabeli
  atau dikeluarkan dari v1), dan kasus KHI (ahli waris pengganti Pasal 185)
  bila mode KHI diambil (§7.3). Setiap kasus: susunan → pecahan harapan dari
  sumber tertulis yang dicatat di berkas tes.
- **Batas jujur.** Disclaimer permanen di workspace: "Alat bantu hitung
  faraid, bukan putusan hukum. Pembagian resmi melalui musyawarah keluarga,
  KUA, atau Pengadilan Agama." Kasus beda pendapat mazhab dan kasus langka
  (khuntsa, mafqud, janin, beda agama, pembunuh pewaris) **di luar v1 dan
  dinyatakan** di halaman, bukan dihitung setengah-setengah. Harta bersama
  (gono-gini) sebelum waris: peringatan + input pemisahan manual, tool tidak
  memutuskan status harta.

### 2.4 Konverter Hijriah, Jawa & Weton — slug `konverter-hijriah`

- **Identitas.** Nama: **Konverter Hijriah, Jawa & Weton**. Fungsi: konversi
  tanggal Masehi ↔ Hijriah ↔ Jawa (Sultan Agung) dengan pasaran, weton, dan
  neptu; mode weton dua tanggal. Pengguna: pencari "1 Ramadan tanggal
  berapa", keluarga Jawa mengecek weton kelahiran/pernikahan, guru/peneliti
  kalender.
- **Keputusan weton (mengikat v1): tidak dipecah.** Alasan SEO: intent
  "cek weton" memang berbeda dari "konverter hijriah", tetapi memecahnya
  sekarang berarti dua halaman tipis berbagi mesin tanggal yang sama dan
  saling mengkanibal kata "weton/tanggal Jawa"; satu halaman kuat dengan
  weton sebagai mode kelas-satu (deep-link `#weton`, H2 + FAQ khusus weton,
  title memuat "Weton") menangkap kedua intent tanpa varian tipis. Pintu
  pecah dibuka berbasis data: bila Search Console menunjukkan query weton
  mendominasi dan CTR-nya tertahan title gabungan, pecah menjadi
  `cek-weton` dengan redirect/kanonik yang direncanakan (§7.5).
- **Pengalaman interaktif — WAJIB.**
  - **Tiga kartu kalender hidup:** Masehi, Hijriah, Jawa berdampingan
    (bertumpuk di mobile); mengubah satu kartu (stepper hari/bulan/tahun
    ≥44px + input tanggal) menganimasikan dua kartu lain ke tanggal
    padanannya. Kartu Jawa menampilkan pasaran besar (Legi/Pahing/Pon/Wage/
    Kliwon), weton ("Jumat Kliwon"), dan neptu sebagai lencana angka.
  - **Garis waktu geser:** slider/scrub horizontal ±1 tahun — seret untuk
    melihat ketiga kalender berputar bersama; alternatif stepper ±1 hari/
    ±1 bulan/±1 tahun yang setara.
  - **Mode weton dua orang:** dua pemilih tanggal lahir → dua kartu weton +
    jumlah neptu berdampingan, disajikan sebagai **budaya** dengan label
    "tradisi perhitungan Jawa — bukan ramalan, bukan penentu jodoh".
    Hasil dapat disalin sebagai kartu teks.
  - Aksi primer ≥52px: "Salin tanggal lengkap" (ketiga kalender + weton)
    dan tombol "Hari ini".
  - Keadaan: tanggal di luar rentang dukungan kalender platform → pesan
    jujur rentang yang didukung; hasil Hijriah selalu berlabel
    "hisab — dapat beda ±1 hari dari keputusan isbat pemerintah".
- **SEO.** Intent: "konverter hijriah masehi", "1 ramadan 1448 tanggal
  berapa", "cek weton", "weton jodoh", "kalender jawa hari ini", "neptu".
  Title/H1: `Konverter Hijriah, Jawa & Weton — Cek Pasaran dan Neptu`.
  Meta: "Konversi tanggal Masehi, Hijriah, dan Jawa dalam satu tempat,
  lengkap dengan pasaran, weton, dan neptu — geser garis waktunya, salin
  hasilnya, semua dihitung di perangkatmu."
  Keywords = tags: `konverter hijriah`, `hijriah ke masehi`, `kalender
  jawa`, `cek weton`, `weton jodoh`, `pasaran`, `neptu`, `tanggal jawa hari
  ini`.
  FAQ: "1 Ramadan tahun ini tanggal berapa?" (jawaban berlabel hisab ±1
  hari) · "Apa itu weton dan neptu?" · "Kenapa tanggal Hijriah bisa beda
  dari pengumuman pemerintah?" · "Kalender Jawa dimulai dari kapan?"
  Structured data: SoftwareApplication + Breadcrumb + FAQPage.
  Tautan internal: `kalender-puasa`, `jadwal-sholat`, `nama-bayi-islami`.
- **Engine & data.** Hijriah: probe `Intl.DateTimeFormat` varian islamic di
  perangkat; fallback aritmetika tabular (civil) tulisan tangan yang
  dikunci fixture tanggal padanan terdokumentasi — dan UI menyebut varian
  yang sedang dipakai (umalqura/civil/tabular) karena hasilnya bisa beda
  sehari. Jawa: aritmetika dari epoch 1 Sura 1555 (8 Juli 1633) dengan
  windu/kurup — **rumus kurup dan tabel neptu wajib dibekukan dari sumber
  tertulis saat build** (UNVERIFIED U5; jangan menyalin dari blog tanpa
  verifikasi silang ≥2 sumber + fixture tanggal Jawa terdokumentasi).
- **Batas jujur.** ±1 hari vs isbat selalu berlabel; weton/neptu framing
  budaya, bukan ramalan/jodoh; kalender Jawa varian Surakarta/Yogyakarta
  dapat beda — varian yang dipakai dinyatakan.

### 2.5 Kalender Puasa & Hari Besar Islam — slug `kalender-puasa`

- **Identitas.** Nama: **Kalender Puasa & Hari Besar Islam**. Fungsi:
  kalender bulanan/tahunan dengan penanda puasa sunnah (Senin-Kamis,
  Ayyamul Bidh, Arafah, Asyura, Syawal), hari besar Islam, dan hari haram
  puasa. Pengguna: perencana ibadah, guru, pengelola masjid/majelis.
- **Pengalaman interaktif — WAJIB.**
  - **Grid bulan hidup:** sel tanggal Masehi dengan tanggal Hijriah kecil di
    pojok; titik/lencana berwarna per jenis (puasa sunnah, hari besar,
    haram puasa); hari ini berdenyut halus. Geser untuk ganti bulan,
    stepper ‹ › + pemilih bulan/tahun setara.
  - **Chip filter** (Semua / Puasa sunnah / Hari besar / Ramadan) ≥44px
    yang menyorot/menredupkan sel dengan animasi; ketuk sel → laci detail
    dari bawah (bottom sheet mobile): nama hari, tanggal Hijriah, keterangan
    singkat, dan tombol "Tambah ke kalender (.ics)".
  - **Kartu hitung mundur** di atas grid: "Ramadan ±X hari lagi" /
    "Idul Adha ±X hari" (berlabel hisab), beranimasi angka saat filter/
    bulan berubah.
  - Aksi primer ≥52px: "Unduh .ics setahun" dan "Cetak kalender tahun ini".
  - Keadaan: tahun jauh → label hisab makin tegas; fase bulan (suncalc)
    opsional sebagai ikon kecil di sel 1/15 Hijriah — hanya bila tidak
    mengacaukan keterbacaan (keputusan desain saat build).
- **SEO.** Intent: "kalender puasa sunnah", "puasa senin kamis tanggal
  berapa", "ayyamul bidh bulan ini", "hari besar islam 2027", "jadwal puasa
  sunnah".
  Title/H1: `Kalender Puasa Sunnah & Hari Besar Islam`.
  Meta: "Kalender puasa sunnah (Senin-Kamis, Ayyamul Bidh, Arafah, Asyura)
  dan hari besar Islam dalam tampilan bulanan interaktif — ketuk tanggalnya,
  unduh .ics, cetak setahun, tanpa akun."
  Keywords = tags: `kalender puasa`, `puasa sunnah`, `puasa senin kamis`,
  `ayyamul bidh`, `hari besar islam`, `jadwal puasa sunnah`, `puasa arafah
  asyura`.
  FAQ: "Puasa sunnah apa saja bulan ini?" · "Kapan Ayyamul Bidh?" · "Hari
  apa saja yang haram berpuasa?" · "Kenapa tanggal hari besar bisa geser
  sehari?"
  Structured data: SoftwareApplication + Breadcrumb + FAQPage. **Tidak**
  menandai tiap hari besar sebagai Event schema (tanggal hisab, bukan event
  terdaftar).
  Tautan internal: `jadwal-sholat`, `konverter-hijriah`, `kalkulator-zakat`
  (fitrah), `imsakiyah-cetak`.
- **Engine & data.** Mesin tanggal bersama §3.B (Hijriah dari §2.4) +
  aturan tetap: Senin/Kamis mingguan, 13–15 H Ayyamul Bidh (kecuali yang
  jatuh pada hari haram — ditandai konfliknya, bukan disembunyikan),
  9 Dzulhijjah Arafah, 10 Muharram Asyura (+9), 6 hari Syawal (ditampilkan
  sebagai rentang anjuran, bukan tanggal pasti per orang), 1 Ramadan,
  1 Syawal, 10 Dzulhijjah, 1 Muharram, Maulid, Isra Mikraj, Nuzulul Quran
  (17 Ramadan, berlabel tradisi). Semua tanggal Hijriah-turunan berlabel
  hisab ±1 hari vs isbat.
- **Batas jujur.** Tanggal hari besar mengikuti hisab; ketetapan resmi
  pemerintah (isbat/libur nasional) dapat beda sehari — dinyatakan di grid
  dan di .ics (deskripsi event memuat labelnya).


### 2.6 Tasbih Digital — slug `tasbih-digital`

- **Identitas.** Nama: **Tasbih Digital**. Fungsi: penghitung dzikir sentuh
  besar dengan target, getar, dan preset dzikir. Pengguna: siapa pun
  berdzikir tanpa tasbih fisik; lansia (target sentuh raksasa adalah
  fitur aksesibilitasnya).
- **Pengalaman interaktif — WAJIB.** Ini tool paling murni sentuhnya:
  - **Lingkaran sentuh raksasa** (≥240px, hampir selebar layar mobile) di
    zona ibu jari; tiap ketuk: angka besar beranimasi naik, cincin progres
    target terisi, riak (ripple) halus dari titik sentuh, getar pendek
    (`navigator.vibrate`, saklar on/off; di iOS tidak tersedia —
    saklarnya disembunyikan, bukan ditampilkan lalu gagal).
  - **Preset dzikir** sebagai chip besar: Subhanallah, Alhamdulillah,
    Allahu Akbar, Astaghfirullah, La ilaha illallah, shalawat, + dzikir
    kustom (ketik sendiri). Teks Arab tampil besar di atas lingkaran
    (font sistem; tidak mengunduh font eksternal — CSP).
  - **Target** 33/99/100/1000/kustom; mencapai target → getar pola panjang
    + cincin penuh beranimasi + pilihan lanjut putaran berikutnya (penghitung
    putaran tampil), tanpa suara bawaan (suara klik opsional, mati secara
    default, dibangkitkan Web Audio lokal bila dihidupkan).
  - Kontrol ≥52px: Reset (dengan urungkan/undo satu ketuk — reset tak
    sengaja adalah keluhan klasik tasbih digital), kurangi satu (−1) untuk
    salah ketuk. Spasi/Enter di keyboard = ketuk; layar dijaga tetap menyala
    opsional (Wake Lock bila tersedia, saklar berlabel).
  - Riwayat sesi hari ini tersimpan lokal (konvensi `free.*.v1`, hapus satu
    klik); tidak ada akun, tidak ada leaderboard.
- **SEO.** Intent: "tasbih digital", "tasbih online", "penghitung dzikir",
  "dzikir counter".
  Title/H1: `Tasbih Digital — Penghitung Dzikir Sentuh Besar`.
  Meta: "Tasbih digital dengan lingkaran sentuh raksasa, target 33/99/100,
  getar tiap hitungan, dan preset dzikir — bekerja offline, tanpa iklan,
  tanpa akun."
  Keywords = tags: `tasbih digital`, `tasbih online`, `penghitung dzikir`,
  `dzikir counter`, `tasbih 33 99`.
  FAQ: "Apakah tasbih ini bekerja offline?" · "Bisakah membuat dzikir
  sendiri?" · "Kenapa tidak bergetar di iPhone?" (jawaban jujur platform).
  Structured data: SoftwareApplication + Breadcrumb + FAQPage.
  Tautan internal: `jadwal-sholat`, `kalender-puasa`.
- **Engine & data.** JS murni nol dependensi; keadaan di memori +
  localStorage sesi. Animasi cincin via CSS/SVG stroke-dashoffset.
- **Batas jujur.** Getar dan wake-lock bergantung platform; hitungan sesi
  hilang bila data situs dibersihkan — dinyatakan; bukan pengganti
  kekhusyukan, tidak ada klaim pahala/angka keberkahan.

### 2.7 Arah Kiblat — slug `arah-kiblat`

- **Identitas.** Nama: **Arah Kiblat (Kompas)**. Fungsi: bearing kiblat dari
  lokasi/kota + kompas perangkat hidup + jarak ke Ka'bah. Pengguna: di rumah
  baru, hotel, tempat kerja, musala darurat.
- **Pengalaman interaktif — WAJIB.**
  - **Dial kompas besar** yang berputar mengikuti orientasi perangkat
    (dihaluskan/low-pass agar tidak bergetar), jarum kiblat tetap menunjuk
    arah Ka'bah relatif terhadap hadap pengguna; saat selaras (±2°) dial
    menyala hijau + getar pendek + label "Menghadap kiblat". Angka bearing
    besar (mis. "295° dari utara") dan jarak ("±7.900 km ke Ka'bah")
    selalu terlihat.
  - Izin sensor hanya atas tombol "Aktifkan kompas" ≥52px (iOS meminta
    izin eksplisit); petunjuk kalibrasi gambar-8 tampil bila akurasi sensor
    rendah/tidak dilaporkan.
  - **Fallback kelas satu** (sensor tidak ada/ditolak/desktop): dial statis
    dengan jarum kiblat + instruksi "hadapkan bagian atas HP ke utara
    (kompas fisik/aplikasi kompas), lalu putar badan searah jarum" +
    bearing angka besar. Ini bukan pesan error — ini mode desktop yang
    dirancang.
  - Pemilih kota preset sama dengan §2.1 (dataset bersama) + "Pakai
    lokasiku"; lokasi tidak dikirim, dinyatakan di UI.
  - Animasi: rotasi dial mengikuti tangan secara real-time adalah
    animasinya; transisi warna selaras; `prefers-reduced-motion` mematikan
    denyut, bukan kompasnya (kompas adalah fungsi).
- **SEO.** Intent: "arah kiblat", "kompas kiblat online", "arah kiblat
  [kota] derajat", "qibla direction".
  Title/H1: `Arah Kiblat — Kompas Kiblat Online Akurat`.
  Meta: "Temukan arah kiblat dari lokasimu dengan kompas hidup dan bearing
  derajat dari utara, plus jarak ke Ka'bah — lokasi tidak dikirim ke
  server, bisa dari kota preset tanpa izin lokasi."
  Keywords = tags: `arah kiblat`, `kompas kiblat`, `qibla direction`,
  `arah kiblat derajat`, `kiblat jakarta`.
  FAQ: "Berapa derajat arah kiblat dari Jakarta?" (jawaban contoh terhitung,
  berlabel titik acuan) · "Kenapa kompas HP bisa meleset?" · "Apakah lokasi
  saya dikirim?" · "Bagaimana bila kompas tidak bergerak?"
  Structured data: SoftwareApplication + Breadcrumb + FAQPage.
  Tautan internal: `jadwal-sholat` (kiblat ringkasnya menaut ke sini),
  `imsakiyah-cetak`.
- **Engine & data.** `adhan` `Qibla(coordinates)` untuk bearing lingkaran
  besar; jarak haversine tulisan tangan ke koordinat Ka'bah yang dibekukan
  dengan sumber. Sensor: `deviceorientationabsolute` bila ada, fallback
  `deviceorientation` + `webkitCompassHeading` (iOS) — matriks platform
  UNVERIFIED (U7), wajib uji perangkat nyata saat build; yang tidak
  terverifikasi tidak dijanjikan.
- **Batas jujur.** Kompas magnetik HP dipengaruhi logam/casing magnetik dan
  deklinasi magnetik **tidak dikoreksi** di v1 (dataset deklinasi = beban
  data baru; label jujur "utara magnetik, dapat beda beberapa derajat dari
  utara sejati — untuk masjid, ukur dengan metode falak/theodolit").
  Bearing kota preset memakai titik acuan kota, bukan alamat pengguna.

### 2.8 Nama Bayi Islami — slug `nama-bayi-islami`

- **Identitas.** Nama: **Nama Bayi Islami & Artinya**. Fungsi: jelajah/cari
  nama bayi laki-laki/perempuan Islami beserta arti, tulisan Arab, dan asal
  bahasa; penyusun rangkaian nama; daftar favorit. Pengguna: calon orang
  tua, keluarga.
- **Pengalaman interaktif — WAJIB.**
  - **Kartu nama** sebagai unit utama: nama Latin besar, tulisan Arab,
    arti satu baris, lencana asal (Arab/Persia/Turki/Nusantara) dan gender;
    ketuk kartu → detail (arti lengkap, varian ejaan, nama padanan yang
    serasi). Grid kartu yang dapat digeser; filter chip ≥44px: Laki-laki /
    Perempuan, awalan huruf (rel A–Z geser), tema arti (cahaya, keberanian,
    kelembutan…), dan kolom cari arti/nama hidup (hasil menyaring sambil
    mengetik, dengan hitungan hasil).
  - **Tombol acak besar** "Acak nama" ≥52px dengan animasi kartu berganti
    (shuffle) — momen shareable-nya; hati favorit per kartu, daftar
    favorit tersimpan lokal dan dapat disalin sebagai teks.
  - **Penyusun rangkaian:** ketuk 2–3 nama favorit → pratinjau rangkaian
    (Latin + Arab + arti gabungan) yang dapat disalin; bukan generator
    klaim makna gabungan — arti ditampilkan per kata apa adanya.
  - Keadaan: hasil saringan kosong → saran longgarkan filter, bukan grid
    kosong; dataset dimuat lazy per halaman (chunk data terpisah).
- **SEO.** Intent: "nama bayi islami", "nama bayi laki laki islami dan
  artinya", "nama bayi perempuan islami", "arti nama [nama]".
  Title/H1: `Nama Bayi Islami & Artinya — Laki-laki dan Perempuan`.
  Meta: "Jelajahi nama bayi Islami laki-laki dan perempuan beserta arti dan
  tulisan Arabnya — saring per awalan dan tema, acak nama, simpan favorit,
  susun rangkaiannya, tanpa akun."
  Keywords = tags: `nama bayi islami`, `nama bayi laki laki islami`,
  `nama bayi perempuan islami`, `arti nama islami`, `nama anak islami`.
  FAQ: "Nama bayi Islami apa yang artinya cahaya?" · "Bagaimana memilih
  rangkaian nama?" · "Apakah arti nama di sini terverifikasi?" (jawaban:
  kurasi + sumber per nama, tetap cek ke ahli bahasa untuk kepastian).
  Structured data: SoftwareApplication + Breadcrumb + FAQPage. **Tidak**
  membuat halaman per nama (varian tipis massal); arti nama populer
  ditangkap lewat FAQ/konten bawah workspace secukupnya.
  Tautan internal: `konverter-hijriah` (weton kelahiran), `tasbih-digital`
  secukupnya, kategori.
- **Engine & data — risiko utama tool ini adalah dataset.** Menyalin daftar
  nama+arti dari situs nama bayi lain adalah risiko lisensi kompilasi dan
  kualitas (arti karangan beredar luas). Ketentuan konsep: dataset
  **dikurasi sendiri** (target awal §7.4, mis. 300–600 nama) dari sumber
  yang dapat dirujuk per nama (kamus nama/kamus Arab yang dicatat di berkas
  data), tiap entri: nama, Arab, gender, arti, asal, sumber. Entri tanpa
  sumber tidak masuk. Ini pekerjaan kurasi manusia/agent yang panjang —
  dimulai paling awal dalam urutan bangun (§3.D) meski tool-nya rilis
  belakangan. Pencarian/filter JS murni atas dataset lokal.
- **Batas jujur.** Arti nama adalah glosa kamus, bukan jaminan sifat anak;
  ejaan Arab varian dinyatakan; dataset v1 terbatas dan dinyatakan jumlahnya
  di halaman ("N nama terkurasi"), bukan diklaim "terlengkap".

### 2.9 Imsakiyah Cetak Masjid — slug `imsakiyah-cetak`

- **Identitas.** Nama: **Jadwal Imsakiyah Cetak untuk Masjid**. Fungsi:
  lembar imsakiyah Ramadan sebulan (atau jadwal sholat sebulan) siap cetak
  A4 dengan nama masjid/kota yang dapat disunting. Pengguna: takmir masjid/
  musala, panitia Ramadan, guru.
- **Keputusan pisah dari `jadwal-sholat` (mengikat): tetap terpisah.**
  Alasan SEO + UX: intent "jadwal imsakiyah [kota] ramadan" dan "imsakiyah
  cetak" berbeda dari intent harian "jadwal sholat hari ini"; penggunanya
  takmir dengan hasil akhir lembar A4, bukan hitung mundur; menggabungkannya
  sebagai tab di jadwal-sholat mengubur fungsi cetak di bawah hero harian
  dan melemahkan kedua title. Mesin dan dataset kota **sama persis**
  (§3.B) — yang terpisah hanya halaman dan pengalamannya, jadi biaya
  pemeliharaan tidak dobel. Konten bawah workspace ditulis berbeda
  (panduan takmir mencetak/menempel) agar tidak duplikat dengan §2.1.
- **Pengalaman interaktif — WAJIB.**
  - **Pratinjau lembar A4 hidup** di tengah workspace (rasio kertas nyata,
    bayangan lembar): tabel 29/30 hari Ramadan (tanggal Masehi + Hijriah,
    Imsak–Isya, kolom Imsak & Maghrib ditebalkan, baris hari ini/Jumat
    disorot), kepala lembar dengan nama masjid, kota, tahun Hijriah yang
    **dapat disunting langsung di pratinjau** (contenteditable/field
    berpasangan).
  - Kontrol sebagai panel ramah ibu jari: kota preset/cari, tahun Ramadan
    (stepper), orientasi potret/lanskap, tema warna lembar (3–4 tema
    pratinjau chip), ukuran huruf tabel (slider + angka), unggah logo
    masjid lokal (diproses di perangkat, tidak diunggah — dinyatakan),
    catatan kaki bebas (mis. jadwal tarawih/kultum).
  - Aksi primer ≥52px: **"Cetak / Simpan PDF A4"** (print CSS presisi A4,
    margin aman printer) — ini tombol terbesar di halaman. Sekunder:
    salin tabel sebagai teks/CSV untuk dibagikan ke grup.
  - Mode di luar Ramadan: "Jadwal sholat sebulan" untuk bulan Masehi
    pilihan — lembar yang sama, agar tool berguna sepanjang tahun dan
    tidak mati 11 bulan.
  - Keadaan: kota belum dipilih → lembar contoh berlabel "contoh — pilih
    kotamu"; logo terlalu besar → diperkecil otomatis berpesan.
- **SEO.** Intent: "jadwal imsakiyah ramadan", "imsakiyah [kota]",
  "jadwal imsakiyah cetak", "jadwal buka puasa ramadan".
  Title/H1: `Jadwal Imsakiyah Ramadan Siap Cetak A4 untuk Masjid`.
  Meta: "Buat jadwal imsakiyah Ramadan sebulan siap cetak A4 untuk masjidmu:
  pilih kota, tulis nama masjid, atur tema, lalu cetak atau simpan PDF —
  metode Kemenag, tanpa akun, logo tidak diunggah."
  Keywords = tags: `jadwal imsakiyah`, `imsakiyah ramadan`, `jadwal buka
  puasa`, `imsakiyah cetak`, `jadwal imsakiyah masjid`.
  FAQ: "Kapan Ramadan dimulai tahun ini?" (hisab ±1 hari) · "Bisakah
  mengganti nama masjid dan logo?" · "Ukuran kertas apa yang didukung?" ·
  "Kenapa imsakiyah bisa beda dari masjid sebelah?"
  Structured data: SoftwareApplication + Breadcrumb + FAQPage.
  Tautan internal: `jadwal-sholat`, `kalender-puasa`, `kalkulator-zakat`
  (fitrah).
- **Engine & data.** Mesin falak + dataset kota yang sama dengan §2.1;
  penentuan 1 Ramadan dari mesin Hijriah §2.4 berlabel hisab; print CSS A4.
  Tidak ada pustaka PDF baru — PDF lewat dialog cetak browser (pola existing),
  dilabeli apa adanya.
- **Batas jujur.** Tanggal Ramadan hisab dapat geser ±1 hari dari isbat —
  lembar cetak memuat catatan kaki bawaan "tanggal mengikuti hisab; awal
  Ramadan mengikuti keputusan pemerintah" yang dapat disunting takmir.
  Jadwal per kota memakai titik acuan kota.

### 2.10 Konverter Satuan Tanah Lokal — slug `konverter-satuan-tanah`

- **Identitas.** Nama: **Konverter Satuan Tanah Lokal**. Fungsi: konversi
  tumbak/bata, rante, bau, are, hektare, dan m² dengan visual petak tanah.
  Pengguna: jual-beli tanah/sawah warisan di Jawa dan daerah pemakai satuan
  adat, perangkat desa, makelar lokal.
- **Pengalaman interaktif — WAJIB.**
  - **Petak tanah visual:** persegi panjang berskala yang beranimasi
    membesar/mengecil mengikuti nilai (dengan pembanding tetap: lapangan
    sepak bola / rumah 36 m² sebagai siluet acuan berlabel), sehingga
    "250 tumbak" terasa luasnya, bukan sekadar angka.
  - Input nilai + chip satuan sumber ≥44px; **semua satuan lain tampil
    serentak sebagai kartu nilai hidup** (pola unit-converter existing:
    ketuk kartu untuk menjadikannya sumber, salin per kartu). Faktor yang
    dipakai tampil per kartu sebagai provenans ("1 tumbak ≈ 14,0625 m² ·
    perkiraan adat").
  - Slider luas logaritmik pendamping input angka untuk menjelajah skala.
  - Aksi primer ≥52px: "Salin hasil konversi" (semua satuan, teks rapi
    untuk chat jual-beli).
  - Keadaan: nilai 0/kosong → petak acuan saja; faktor diubah manual
    (pengguna daerah lain) → semua kartu berlabel "faktor manualmu".
- **SEO.** Intent: "1 tumbak berapa meter", "1 bau berapa hektare",
  "konverter satuan tanah", "1 rante berapa meter persegi", "1 bata tanah".
  Title/H1: `Konverter Satuan Tanah — Tumbak, Bata, Rante, Bau ke Meter`.
  Meta: "Konversi satuan tanah lokal tumbak, bata, rante, dan bau ke meter
  persegi, are, dan hektare dengan visual petak berskala — nilai adat
  berlabel perkiraan dan dapat disesuaikan daerahmu."
  Keywords = tags: `konverter satuan tanah`, `1 tumbak berapa meter`,
  `1 bau berapa hektare`, `rante tanah`, `bata tanah`, `satuan tanah jawa`.
  FAQ: "1 tumbak berapa meter persegi?" · "1 bau berapa hektare?" ·
  "Apakah nilai tumbak sama di semua daerah?" (jawaban jujur: tidak selalu).
  Structured data: SoftwareApplication + Breadcrumb + FAQPage.
  Tautan internal: `unit-converter` (satuan baku NIST), `waris-faraid`
  (tanah warisan).
- **Engine & data.** Aritmetika JS + tabel faktor beku berprovenans:
  nilai yang umum dirujuk (1 tumbak/bata ≈ 14,0625 m² dari 3,75×3,75 m;
  1 rante = 400 m²; 1 bau = 500 tumbak ≈ 7.031,25 m² ≈ 0,703 ha) **wajib
  diverifikasi silang ≥2 sumber tertulis saat build** dan dilabeli
  perkiraan adat (UNVERIFIED U8) — variasi daerah nyata adanya, karena itu
  faktor dapat diedit dan label "perkiraan" permanen di UI.
- **Batas jujur.** Bukan ukuran legal; untuk sertifikat/akta gunakan
  pengukuran BPN. Nilai adat berbeda antar daerah — tool menyatakan ini
  di workspace, bukan hanya FAQ.

---

## 3. Arsitektur

### A. Keputusan engine: 10/10 JavaScript, nol Wasm baru, dua dependensi lazy

| Tool | Engine | Bukti/aturan |
| :--- | :--- | :--- |
| `jadwal-sholat`, `imsakiyah-cetak` | `adhan` 4.4.6 (MIT) + dataset kota/parameter beku | Parameter kustom (20/18) + adjustments; fixture vs tabel Bimas Islam |
| `arah-kiblat` | `adhan` `Qibla()` + sensor platform | Fallback manual kelas satu |
| `jadwal-sholat` (busur), `kalender-puasa` (fase) | `suncalc` 2.1.4 (BSD-2) | Hanya visual; tidak menentukan waktu sholat |
| `konverter-hijriah`, `kalender-puasa` | Intl islamic (probe) + tabular tulisan tangan + aritmetika Jawa | Varian yang dipakai dinyatakan di UI |
| `kalkulator-zakat`, `waris-faraid`, `konverter-satuan-tanah` | JS tulisan tangan + dataset beku berprovenans | Faraid: rasional BigInt eksak |
| `tasbih-digital`, `nama-bayi-islami` | JS murni + localStorage/dataset lokal | Nol dependensi |

Tidak ada panggilan jaringan, tidak ada perubahan CSP, tidak ada origin baru.
Geolocation/sensor adalah API perangkat (§1.B.2). Beranda & katalog tetap
bersih dari chunk kategori ini.

**Aritmetika situs sesudah kategori ini** (dari baseline live 179 tool /
13 kategori / sitemap 193 loc / build 194 halaman, dihitung bukan ditebak):

| Besaran | Sekarang (live) | Sesudah Kategori 15 | Aritmetika |
| :--- | :--- | :--- | :--- |
| Tool | 179 | **189** | 179 + 10 |
| Kategori | 13 | **14** | 13 + 1 |
| Sitemap (loc) | 193 | **204** | 193 + 10 tool + 1 kategori |
| Halaman build | 194 | **205** | 194 + 10 + 1 (404 sudah termasuk di baseline) |

Catatan koordinator: angka ini mengasumsikan kategori ini mendarat langsung
di atas baseline live; bila kategori konsep lain (13/14/16) mendarat lebih
dulu, tambahkan N mereka — rumus `179+N`, sitemap `193+N+1`, build `+N+1`
per kategori yang berlaku. Kegagalan hitung klasik proyek ini adalah
melupakan halaman kategori baru; tabel di atas memasukkannya eksplisit.

### B. Modul bersama & kewajiban registry

- **`src/lib/falak/`** (nama final di perencanaan): parameter Kemenag beku
  + pembungkus adhan (jadwal sehari/sebulan, imsak, kiblat), dataset kota
  preset, pemformat zona WIB/WITA/WIT. Dipakai `jadwal-sholat`,
  `arah-kiblat`, `imsakiyah-cetak` — satu sumber kebenaran hisab.
- **`src/lib/kalender/`**: konversi Hijriah (probe Intl + tabular), Jawa/
  pasaran/neptu, aturan puasa/hari besar. Dipakai `konverter-hijriah`,
  `kalender-puasa`, dan penanda Ramadan `imsakiyah-cetak`/`jadwal-sholat`.
- **Dataset beku berprovenans** (pola proyek): `falak-params`,
  `kota-preset`, `zakat-params`, `nama-bayi`, `satuan-tanah` — tiap berkas
  membawa sumber + tanggal cek; UI menampilkan label sumbernya.
- **Penyimpanan lokal:** hanya preferensi (kota terpilih, metode, favorit
  nama, sesi tasbih) dengan konvensi `free.*.v1` + hapus satu klik.
  Koordinat geolocation **tidak** disimpan; yang disimpan hanya kota preset
  pilihan pengguna.
- **Kewajiban registry:** 10 entri `src/content/tools/*.json` (title,
  description dengan meta sebagai kalimat pertama, category
  `Islami & Budaya`, compiler `js`, component, **keywords dan tags himpunan
  sama**, howTo), entri `CATEGORY_GRADIENTS['Islami & Budaya'] =
  ['#047857', '#b45309']`, `CATEGORY_INTROS` (§1.A), dan **10 pasangan
  `TOOL_GRADIENTS`** yang diaudit programatik terhadap seluruh pasangan
  terdaftar (metode §1.A) sebelum commit — duplikat baru tidak boleh lolos.
- **llms.txt & sitemap:** keduanya dihasilkan dari registry yang sama
  (llms.txt menyatakan dirinya sinkron katalog); sesudah kategori ini
  llms.txt memuat 189 tool + bagian "Islami & Budaya", sitemap 204 loc
  dengan lastmod per halaman. Verifikasi build wajib menghitung keduanya,
  bukan mengasumsikan generatornya benar.

### C. SEO lintas kategori, pengujian & quality gates

**SEO yang dibangun, bukan ditempel:**

1. **FAQPage baru:** tambah `faqJsonLd()` di `src/lib/seo.ts` + bagian FAQ
   terlihat di bawah workspace (schema wajib sama persis dengan teks
   terlihat — FAQ tersembunyi khusus mesin pencari dilarang). Pertanyaan
   per tool di §2 adalah drafnya; jawaban ditulis saat build dari fakta
   tool yang sebenarnya.
2. **Query kota tanpa halaman tipis:** `?kota=` di `jadwal-sholat`/
   `imsakiyah-cetak`/`arah-kiblat` dengan canonical ke halaman dasar;
   chip kota di konten bawah workspace sebagai teks terindeks (§2.1).
   Fragment `#weton` untuk deep-link mode weton.
3. **Musiman Ramadan:** halaman imsakiyah/zakat/kalender harus terindeks
   sebelum Ramadan; title/meta memuat tahun Hijriah berjalan **hanya bila**
   diperbarui ritmis (§3.D) — title bertahun basi lebih buruk daripada
   tanpa tahun. Rekomendasi konsep: tanpa tahun di title, tahun tampil di
   workspace/FAQ yang diperbarui dataset.
4. **Konsistensi keywords/tags/title/FAQ:** satu himpunan istilah per tool
   (§2) dipakai di keywords, tags, H2 bawah workspace, dan FAQ — bukan
   daftar kata kunci terpisah yang saling bertentangan.
5. **Tautan internal** per §2 + related otomatis kategori; kategori
   menautkan kesepuluh tool; `jadwal-sholat` adalah hub-nya.

**Pengujian wajib sebelum selesai:**

- **Fixture falak:** jadwal ≥3 kota (WIB/WITA/WIT) × ≥2 bulan vs tabel
  resmi Bimas Islam; selisih >1 menit gagal sampai dijelaskan. Bearing
  kiblat kota acuan vs hitungan lingkaran besar independen.
- **Fixture zakat:** nisab tepat di ambang (di bawah = tidak wajib, di
  ambang = wajib), fitrah per jiwa, fidyah, label SK tampil.
- **Suite faraid kasus baku** (§2.3) — pecahan eksak, jumlah = 1, hijab/
  'aul/radd terbukti per kasus; kasus di luar cakupan menolak berpesan.
- **Fixture kalender:** padanan tanggal Masehi↔Hijriah terdokumentasi,
  pasaran/weton tanggal acuan terdokumentasi, Ayyamul Bidh yang jatuh hari
  haram ditandai.
- **Keadaan platform:** lokasi ditolak → kota manual; sensor absen → dial
  statis; iOS tanpa vibrate → saklar hilang; offline sesudah kunjungan
  pertama → jadwal/tasbih/kiblat tetap bekerja (uji service worker).
- **Build hijau** (`npm run build`), CDP smoke per tool: 0 console error,
  0 external request, beranda 0 chunk kategori ini; audit overflow 390px
  0 meluber termasuk keadaan terisi.
- **Gerbang interaktif & mobile (mengikat):** screenshot review desktop +
  mobile 390px dalam **keadaan terisi/berinteraksi** (hitung mundur
  berjalan, pohon faraid terisi, dial kompas, lembar A4 terpratinjau,
  lingkaran tasbih) — bukan halaman kosong; semua kontrol ≥44px, primer
  ≥52px; alternatif non-gesture berfungsi. Tool yang lulus hanya sebagai
  form statis **tidak** memenuhi Definition of Done kategori ini.

### D. Urutan bangun (retensi dulu, kurasi mulai paling awal)

1. **Fondasi falak + `jadwal-sholat`** — pintu retensi harian; membuktikan
   parameter Kemenag + dataset kota + fixture Bimas Islam. Tanpa ini,
   imsakiyah dan kiblat tidak punya mesin.
2. **`arah-kiblat` + `imsakiyah-cetak`** — memakai fondasi yang sama;
   imsakiyah harus siap jauh sebelum Ramadan.
3. **`tasbih-digital`** — kecil, murni sentuh, etalase interactive-first;
   bisa menyela kapan pun sebagai kemenangan cepat.
4. **Mesin kalender + `konverter-hijriah` → `kalender-puasa`** — weton
   shareable lebih dulu, kalender puasa menumpang mesinnya.
5. **`kalkulator-zakat`** — dataset SK dibekukan; idealnya live sebelum
   Ramadan (fitrah).
6. **`waris-faraid`** — paling berat aturan + suite tes; jangan dikejar
   tenggat musiman.
7. **`konverter-satuan-tanah`** — kecil, kapan pun.
8. **`nama-bayi-islami`** — tool-nya ringan, **kurasinya yang panjang**:
   kurasi dataset dimulai sejak gelombang 1 sebagai pekerjaan latar,
   rilis terakhir.
9. Integrasi: registry, gradien per tool (audit), intro kategori, FAQPage,
   llms/sitemap, screenshot gate, aritmetika §3.A diverifikasi dari dist.

**Ritme pemeliharaan tahunan (dicatat agar tidak basi diam-diam):** cek SK
nisab BAZNAS tiap awal tahun; cek parameter/tabel Bimas Islam menjelang
Ramadan; perbarui label tahun Hijriah di FAQ imsakiyah/kalender. Tanpa
ritme ini, label tahun di UI adalah satu-satunya pengaman — dan itu
disengaja terlihat.

---

## 4. Resolusi Overlap dengan Tool yang Sudah Live

Registry diperiksa penulis konsep: tidak ada tool Islami/budaya yang live;
overlap yang dijaga adalah kapabilitas tetangga.

- **`konverter-satuan-tanah` vs `unit-converter` (live):** unit-converter
  adalah satuan baku bersumber NIST; satuan adat tumbak/bau bukan satuan
  baku dan nilainya perkiraan daerah — mencampurnya ke tabel NIST merusak
  klaim provenansnya. Tool terpisah berlabel perkiraan, saling menautkan.
- **`konverter-hijriah` vs `date-difference-calculator` /
  `timezone-converter` (live):** selisih tanggal dan zona waktu ≠ konversi
  sistem kalender. Jadwal sholat memakai zona kota dari datasetnya sendiri,
  bukan mengimpor workspace timezone.
- **`kalkulator-zakat` vs tool keuangan (live):** tidak ada tool zakat;
  invoice/compound tidak menghitung nisab. Angka penghasilan tidak dibagi
  antar-tool (privasi) — tidak ada profil keuangan bersama.
- **`jadwal-sholat` vs `pomodoro-timer` (live):** sama-sama timer, fungsi
  berbeda total; pengingat sholat memakai jalur notifikasi opt-in situs
  yang sama, bukan mesin pomodoro.

---

## 5. Aturan Anti-Halusinasi untuk AI Coding Agent

### Jebakan 1: "Parameter Kemenag sudah pasti −20/−18/ihtiyat 2, langsung pakai"
Angka itu konsisten di sumber sekunder, tetapi dokumen resmi Bimas Islam
belum dibuka penulis konsep (U1). Wajib verifikasi resmi + fixture tabel
sebelum rilis; perlakuan ihtiyat per waktu (termasuk Terbit) dan pembulatan
adalah detail yang menentukan selisih menit.

### Jebakan 2: "Pakai preset Singapore/MWL saja, mirip"
Preset bernama negara lain menyembunyikan parameter dan dapat berubah di
versi library berikutnya. Bangun `CalculationParameters` kustom berlabel
Kemenag dari dataset beku; metode alternatif pun eksplisit angkanya.

### Jebakan 3: "Lisensi suncalc kosong di npm, berarti tidak jelas/aman"
Metadata npm-nya memang kosong; LICENSE di tarball adalah BSD-2-Clause
(terverifikasi). Selalu baca tarball, bukan metadata.

### Jebakan 4: "Halaman per kota = SEO jadwal sholat"
514 halaman beda-angka adalah varian tipis massal yang ditolak standar
proyek. Satu halaman + `?kota=` + chip kota terindeks (§2.1); halaman kota
kurasi hanya lewat keputusan pemilik berbasis data.

### Jebakan 5: "Tanggal Hijriah hasil hitungan = tanggal resmi"
Isbat pemerintah dapat beda ±1 hari. Setiap tanggal Hijriah-turunan
(Ramadan, Idul Fitri/Adha, hari besar) berlabel hisab di UI, FAQ, lembar
cetak, dan .ics.

### Jebakan 6: "Faraid cukup if-else bagian standar"
Hijab, 'aul, radd, ashabah, dan kasus beda pendapat membuat rule engine
tanpa suite kasus baku berbahaya. Pecahan eksak BigInt; kasus di luar
cakupan dinyatakan, bukan ditebak. Disclaimer bukan putusan hukum permanen.

### Jebakan 7: "Dataset nama bayi tinggal ambil dari situs sebelah"
Risiko lisensi kompilasi + arti karangan. Kurasi sendiri bersumber per
nama (§2.8); jumlah dataset dinyatakan apa adanya.

### Jebakan 8: "Kompas HP menunjuk utara sejati"
Utara magnetik + gangguan logam; deklinasi tidak dikoreksi v1 dan
dilabeli. Sensor absen/ditolak adalah mode yang dirancang, bukan error.

### Jebakan 9: "Pengingat adzan seperti aplikasi native"
Tanpa server push, pengingat hanya hidup selama halaman/PWA terbuka.
Jangan menjanjikan alarm latar; jangan menambahkan audio adzan tanpa
lisensi aset yang jelas (keputusan §7.7).

### Jebakan 10: "Nilai tumbak/bau itu baku nasional"
Nilai adat bervariasi daerah. Label perkiraan permanen + faktor dapat
diedit + arahan pengukuran BPN untuk keperluan legal.

### Jebakan 11: "Tambahkan tombol bayar zakat biar lengkap"
Tool menghitung; menyalurkan zakat adalah ranah BAZNAS/LAZ berizin.
Tidak ada tautan donasi berbayar/afiliasi di v1.

### Jebakan 12: "Weton jodoh sebagai ramalan"
Framing budaya/tradisi dengan label eksplisit bukan ramalan dan bukan
penentu jodoh — di UI, FAQ, dan teks salinan hasil.

---

## 6. Lampiran Verifikasi

### A. Register fakta terverifikasi (12 Desember 2026)

| # | Fakta | Sumber/metode |
| :--- | :--- | :--- |
| F1 | Registry 179 tool / 13 kategori; sitemap 193 loc; kesepuluh slug + `islami-budaya` nol tabrakan di `src/` | Hitung berkas + `grep -ril` penulis konsep |
| F2 | Gradien `#047857 → #b45309` bebas tabrakan (203 pasangan terdaftar, 193 unik; pasangan dan baliknya absen) | Skrip regex atas `src/lib/categories.ts` |
| F3 | `adhan` 4.4.6, MIT, nol dependensi, API `CalculationParameters(method, fajrAngle, ishaAngle,…)`, `adjustments`, `Madhab`, `Qibla()` | Registry npm + LICENSE/types di tarball |
| F4 | `suncalc` 2.1.4, BSD-2-Clause (LICENSE tarball; field license metadata npm kosong), `sideEffects: false` | Registry npm + tarball aktual |
| F5 | Nisab zakat penghasilan/jasa 2026 = 85 g emas 14 karat = Rp91.681.728/thn, Rp7.640.144/bln, kadar 2,5%, SK Ketua BAZNAS No. 15 Tahun 2026 | baznas.go.id (sumber resmi) |
| F6 | Struktur SEO existing: ToolLayout ringkas-di-atas, SeoHead, JSON-LD SoftwareApplication+Breadcrumb, CollectionPage+ItemList kategori, belum ada FAQPage; registry `keywords` (skema) + `tags` (62 berkas lama) | Baca `src/layouts/ToolLayout.astro`, `src/lib/seo.ts`, `src/content.config.ts`, hitung kunci JSON |
| F7 | `categorySlug('Islami & Budaya') = 'islami-budaya'` mengikuti logika existing | Baca fungsi di `src/lib/categories.ts` |

### B. Daftar UNVERIFIED (tidak boleh dikutip sebagai fakta)

- **U1.** Parameter resmi Kemenag dari dokumen Bimas Islam langsung
  (sudut, ihtiyat per waktu, pembulatan, koreksi ketinggian) — sumber
  sekunder konsisten −20°/−18°/ihtiyat 2 mnt/imsak −10 mnt; wajib freeze
  resmi + fixture tabel saat build.
- **U2.** Volume pencarian semua intent §2 — penilaian kualitatif dari
  pola query incumbent (riset K3); tidak ada angka demand terukur.
- **U3.** Nilai fitrah rupiah & fidyah per hari tahun berjalan dari SK/
  ketetapan resmi terbaru — wajib cek baznas.go.id saat build.
- **U4.** SK nisab tahun sesudah 2026 — dataset dibekukan per tahun cek.
- **U5.** Rumus kurup kalender Jawa + tabel neptu dari sumber tertulis
  otoritatif — wajib verifikasi silang + fixture saat build.
- **U6.** Dukungan & varian `Intl` islamic per browser (umalqura/civil/
  tabular) dan rentang tahunnya — wajib probe; fallback tabular disiapkan.
- **U7.** Perilaku sensor orientasi per platform (iOS izin, Android
  absolute vs relatif, akurasi) — wajib uji perangkat nyata.
- **U8.** Nilai faktor satuan tanah adat per daerah — nilai umum dirujuk
  §2.10 belum diverifikasi silang sumber tertulis.
- **U9.** Ukuran bundle final `adhan`/`suncalc` sesudah tree-shaking di
  dist — diukur saat build, bukan dari tarball.
- **U10.** Tanggal Ramadan/Idul Fitri/Adha berikutnya sebagai ketetapan —
  selalu hisab ±1 hari sampai isbat.
- **U11.** Dataset nama bayi: jumlah, cakupan, dan sumber per nama belum
  ada — pekerjaan kurasi §2.8/§7.4.
- **U12.** Koordinat titik acuan kota preset — sumber per baris dicatat
  saat dataset dibangun; belum ada daftar final.

---

## 7. Keputusan Pemilik (dengan rekomendasi konsep)

1. **Metode hisab default & alternatif.** Rekomendasi: default **Kemenag**
   (−20°/−18°, ihtiyat sesuai freeze resmi), opsi berlabel **Muhammadiyah**
   (Subuh −18°) dan **MWL** di pemilih metode, perbedaan dijelaskan di UI.
   Alternatif: Kemenag saja (lebih sederhana, mengabaikan pengguna
   Muhammadiyah yang nyata jumlahnya).
2. **Cakupan kota preset & halaman kota.** Rekomendasi: v1 **38 ibu kota
   provinsi + kota besar** (±60–80 kota, dataset terkurasi titik acuannya),
   satu halaman + `?kota=`; perluasan ke kabupaten/kota penuh hanya bila
   dataset koordinatnya dapat dipertanggungjawabkan per baris. Halaman per
   kota: **tidak** di v1 (§2.1); ditinjau ulang berbasis Search Console.
3. **Cakupan faraid: fiqh klasik vs KHI.** Rekomendasi: v1 **fiqh klasik**
   (jumhur/Syafi'i) dengan suite kasus baku, **ditambah catatan KHI** di
   panel penjelasan untuk titik beda yang terkenal (ahli waris pengganti
   Pasal 185, wasiat wajibah) sebagai informasi, bukan mode hitung kedua —
   mode KHI penuh adalah v2 sesudah suite tesnya sendiri. Kasus kakek+
   saudara (beda pendapat klasik) dilabeli atau dikeluarkan, diputuskan
   saat perencanaan dengan sumber tertulis.
4. **Dataset nama bayi.** Rekomendasi: kurasi sendiri **300–600 nama**
   bersumber per nama untuk v1, dimulai sejak gelombang pertama; jumlah
   dinyatakan di halaman. Alternatif dataset besar hasil scraping:
   **ditolak** (lisensi + kualitas).
5. **Weton: mode vs tool sendiri.** Rekomendasi: **mode kelas-satu** di
   `konverter-hijriah` (`#weton`) untuk v1; pecah menjadi `cek-weton`
   hanya berbasis data Search Console (§2.4).
6. **Imsakiyah: pisah vs gabung.** Rekomendasi: **pisah** sebagai
   `imsakiyah-cetak` (intent, pengguna takmir, hasil A4 berbeda; mesin
   sama) — §2.9.
7. **Audio adzan & pengingat.** Rekomendasi: **tanpa audio adzan** di v1
   (lisensi aset + kebijakan autoplay); pengingat visual/notifikasi
   opt-in selama halaman terbuka, dilabeli jujur. Audio hanya bila aset
   berlisensi jelas disediakan pemilik.
8. **Gradien kategori.** Rekomendasi: terima **`#047857 → #b45309`**
   (terbukti bebas tabrakan, §1.A); gradien per tool diaudit saat
   perencanaan.
9. **Ritme pemeliharaan angka resmi.** Rekomendasi: pemilik menyetujui
   cek tahunan SK BAZNAS + cek pra-Ramadan parameter Bimas Islam sebagai
   pekerjaan terjadwal; tanpa itu label tahun di UI menjadi pengaman
   terakhir dan kategori ini turun kelas kepercayaannya.

---

*Konsep ini tidak membangun apa pun. Langkah berikutnya sesudah persetujuan
pemilik: perencanaan (planning-and-task-breakdown) per gelombang §3.D,
dimulai fondasi falak + `jadwal-sholat`, dengan verifikasi resmi U1 sebagai
gerbang pertama.*
