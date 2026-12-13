# free-toolkits — Konsep Kategori 13: Karier & Administrasi Indonesia (10 Tools)

**Status:** konsep saja (belum dibangun), 12 Desember 2026. **Perintah pemilik (Aris):** "buat semua konsep, dan pastikan semuanya SEO friendly, dan tidak hanya form, tapi juga harus interaktif, UX yang cerdas" — dengan standar tetap: *"anda harus benar-benar memikirkan setiap konsep pada setiap tools!!! interactive, rapi, animatif, sesuai dengan tool..."* Dokumen ini adalah jawaban konsepnya: setiap tool dirancang pengalamannya sendiri (yang hidup, yang beranimasi, bentuk hasilnya, cara ibu jari menggerakkannya), bukan stempel template.

**Sumber:** riset `~/workspace/research_notes/ide-tools-baru-20261212/report.md` (scope dokumen ini = usulan kategori **K1** + ide **#1 pas-foto, #2 kompres-target-kb, #8 tanda-tangan**; ketiganya berumah primer di kategori ini dan hanya di-cross-reference dari spec additions), format mengikuti `docs/concepts/kategori-11/spec.md`, routing skill mengikuti `AGENTS.md` repo (spec-driven-development untuk konsep ini; impeccable untuk standar UX; ponytail sebagai sikap kesederhanaan: nol dependensi baru kecuali yang terbukti perlu).

**Verifikasi penulis konsep (12 Desember 2026, dijalankan, bukan diingat):**

1. **Slug bebas tabrakan.** Registry aktual = 179 berkas `src/content/tools/*.json`. Kesepuluh slug usulan (`pas-foto`, `kompres-target-kb`, `cv-ats`, `generator-surat-resmi`, `tanda-tangan`, `gabung-berkas-lamaran`, `pembaca-nik`, `format-npwp-kk`, `checklist-dokumen-seleksi`, `label-pengiriman`) **tidak ada** di registry. Slug tetangga yang sudah live dan wajib di-cross-link, bukan diduplikasi: `image-compressor`, `image-cropper`, `merge-pdf`, `compress-pdf`, `barcode-generator`, `invoice-receipt-generator`, `csv-viewer`.
2. **Gradien kategori bebas tabrakan.** Metode: skrip Python mengekstrak seluruh pasangan `['#hex', '#hex']` dari `src/lib/categories.ts` (`CATEGORY_GRADIENTS` + `TOOL_GRADIENTS`; `BRAND_GRADIENT` = `#2563eb → #7c3aed` diperiksa manual) → **202 pasangan terdaftar, 192 unik** (duplikat lama yang diketahui tetap ada). Kandidat usulan **`#0284c7 → #0f766e`** (sky-600 → teal-700): **tidak muncul** dalam arah mana pun (maju maupun terbalik). Catatan kejujuran: warna ujungnya masing-masing sudah dipakai tool lain (`#0284c7` sebagai warna awal 4 tool, `#0f766e` sebagai warna akhir 5 entri termasuk kategori Keuangan) — yang unik adalah **pasangannya**, sesuai preseden audit Kategori 11. Gradien diterima apa adanya; 10 pasangan per-tool adalah kewajiban tahap perencanaan dengan metode audit yang sama.
3. **Slug kategori.** `categorySlug()` (`src/lib/categories.ts`: lowercase, `&`→spasi, run non-alfanumerik→satu `-`) atas nama "Karier & Administrasi Indonesia" menghasilkan persis **`karier-administrasi-indonesia`**.
4. **Registry & pencarian.** Entri tool saat ini berfield `title, description, category, compiler, wasm, component, keywords, howTo, image` — **tidak ada field `tags`**; indeks pencarian (`src/lib/search-client.ts`) membaca `keywords + category + engine`. Konsep ini karena itu menspesifikasikan **keywords** sebagai set yang mengikat, dan **tags** sebagai cerminan persis set yang sama bila field itu kelak ditambahkan — tidak boleh ada dua set yang menyimpang.
5. **SEO terstruktur saat ini.** `src/lib/seo.ts` menyediakan `BreadcrumbList`, `WebSite`/`WebApplication`, `SoftwareApplication`, `CollectionPage` — **belum ada `FAQPage`**. FAQ schema di konsep ini berarti pekerjaan build baru (fungsi `faqJsonLd` di `seo.ts` + field FAQ per entri registry), dinyatakan eksplisit di §2, bukan diasumsikan ada.
6. **Versi library terverifikasi ke registry npm (12 Desember 2026, `npm view`):** `onnxruntime-web` **1.31.1** (MIT; unpacked 150.622.959 B / 511 berkas — angka paket penuh, **bukan** ukuran varian wasm yang dikirim; lihat UNVERIFIED U-1), `signature_pad` **5.1.9** (MIT), `docx` **9.16.2** (MIT). Dependensi yang **sudah ada** di `package.json` dan dipakai ulang: `pdf-lib ^1.17.1`, `pdfjs-dist ^6.5.438`, `jsbarcode 3.12.3`, `papaparse 5.7.1`, `fflate 0.8.4`, `qrcode-generator ^2.0.4`. Ponytail: kategori ini dirancang **10/10 JavaScript, nol modul Wasm Go/TinyGo baru, nol dependensi baru pada v1** kecuali keputusan pemilik §8.1 (segmentasi) diambil.

**Putusan headline:** ini kategori perjalanan pengguna terbesar di Indonesia — pencari kerja, pelamar CPNS/PPPK, pelajar, seller olshop — yang menyentuh dokumen paling sensitif (KTP, ijazah, pas foto, NIK) dan paling takut di-upload. Diferensiasinya bukan "belum ada yang buat" (incumbent lokal membuktikan demand dan sudah padat), melainkan **satu katalog tepercaya zero-upload + tanpa akun/watermark + PWA offline + UX interaktif per tool + workflow gabungan** (pas foto → kompres target KB → CV → gabung berkas → checklist). Privasi adalah produknya; setiap halaman menyatakannya dan konstruksinya membuktikannya.

---

## 1. Kategori: identitas, SEO halaman kategori, aritmetika

- **Nama:** Karier & Administrasi Indonesia · **Slug:** `karier-administrasi-indonesia` · **Gradien:** `#0284c7 → #0f766e` (terverifikasi bebas tabrakan, metode di kepala dokumen) · **Jumlah tool:** 10.
- **Sudut intro (`CATEGORY_INTROS`, 2 paragraf pola existing):** paragraf 1 menyebut perjalanan lengkapnya (pas foto berlatar resmi, kompres ke jendela KB portal, CV ATS + surat lamaran, surat resmi, tanda tangan, gabung berkas jadi satu PDF, baca struktur NIK, format NPWP/KK, checklist seleksi, label pengiriman); paragraf 2 menegaskan zero-upload untuk dokumen identitas — berkas tidak pernah meninggalkan perangkat, tanpa akun, tanpa watermark, bisa offline sebagai PWA. Draf kalimat pembuka: *"Sepuluh tool gratis untuk urusan lamaran kerja dan administrasi Indonesia — dari pas foto 3×4 berlatar merah/biru sampai berkas lamaran yang tergabung rapi dalam satu PDF — semuanya diproses langsung di browsermu."*
- **SEO halaman kategori:** intent primer "tool lamaran kerja online gratis" / "alat administrasi CPNS online" (frasa query kualitatif dari riset; volume **UNVERIFIED**). Title: `Karier & Administrasi Indonesia — 10 Tool Gratis Tanpa Upload | free-toolkits`; H1 = nama kategori; meta description ±155 karakter memuat "pas foto, CV ATS, kompres foto CPNS, surat resmi — gratis, tanpa upload, tanpa akun". Structured data: `CollectionPage` + `BreadcrumbList` (sudah ada di `seo.ts`). Internal linking: halaman kategori menautkan 10 tool; beranda/katalog mendapat satu kartu kategori baru; setiap tool menautkan saudara sekategori + tool existing terkait (§3 per tool).
- **Aritmetika bila kategori ini saja yang dibangun** (rumus: sitemap = tool + kategori + beranda; halaman build = sitemap + 404 — pola terverifikasi Kategori 11):

| Besaran | Sekarang (live) | Sesudah Kategori 13 | Aritmetika |
| :--- | :--- | :--- | :--- |
| Tool | 179 | **189** | 179 + 10 |
| Kategori | 13 | **14** | 13 + 1 |
| Sitemap (loc) | 193 | **204** | 189 + 14 + 1 (= 193 + 10 + 1) |
| Halaman build | 194 | **205** | 204 + 1 (404) |

- **llms.txt / sitemap:** keduanya dibangkitkan `scripts/generate-sitemap.mjs` dari registry saat build — 10 tool + 1 kategori masuk otomatis; kewajiban build hanya memastikan entri registry lengkap (title/description/keywords) agar baris llms.txt-nya layak dikutip mesin jawaban. Tidak ada pengeditan manual llms.txt.
- **Prinsip mengikat kategori ini** (di samping aturan pemilik interaktif + mobile-UX yang berlaku global): (a) **tidak ada klaim penerimaan instansi** di tool mana pun; (b) **tidak ada cek database pemerintah** — format saja, dilabeli; (c) dataset yang berubah (syarat seleksi, preset portal, kode wilayah) selalu **bertanggal + bersumber + bisa diedit manual**; (d) hasil unduhan selalu tombol primer **≥52px** dengan ukuran berkas tertulis — tidak pernah tautan teks polos, tidak pernah dump mentah; (e) semua target sentuh **≥44px**, setiap gesture punya alternatif non-gesture setara, animasi menghormati `prefers-reduced-motion`; (f) CSP tidak berubah (`connect-src 'self'`); pengecualian apa pun = keputusan pemilik.

---

## 2. Konsep per tool

Urutan mengikuti perjalanan pengguna. Setiap tool: identitas → konsep UX interaktif → desain SEO → vonis engine → batas jujur.

### 2.1 Pas Foto 2×3 / 3×4 / 4×6 — `pas-foto`

**Identitas.** *Pembuat Pas Foto* — potong foto jadi ukuran resmi 2×3, 3×4, 4×6 cm dengan latar merah/biru/putih, ekspor satuan target-KB dan lembar cetak 4R/A4. Pengguna: pelamar CPNS/PPPK, pembuat SKCK, pelajar/mahasiswa (ijazah, KTM), pencari kerja. Use case khas: foto selfie di rumah jam 23.00 sebelum deadline unggah portal.

**Konsep UX interaktif (bukan form crop generik).**
- **Panggung bingkai hidup:** foto tampil di dalam bingkai rasio pas foto terpilih dengan **panduan oval wajah + garis bahu** semi-transparan; pengguna menyeret foto (satu jari), cubit untuk zoom, dan bingkai tidak pernah kosong — chip ukuran (2×3 / 3×4 / 4×6) dan chip warna latar (merah `#db0f0f`-kelas, biru, putih — nilai persis dikunci saat build dari praktik umum, dilabeli "umum dipakai", bukan "standar resmi") mengubah panggung **seketika** dengan transisi morph rasio ±250 ms.
- **Yang hidup:** pratinjau hasil persis seperti berkas ekspor (canvas yang sama), meter dimensi piksel pada 300 dpi (3×4 = 354×472 px) yang berubah mengikuti chip, dan **pratinjau lembar cetak** yang menyusun salinan (mis. 4R berisi 6× 3×4 dengan garis potong putus-putus) secara real-time saat ukuran/kertas berubah.
- **Latar:** v1 = foto berlatar polos diganti warna via flood-fill/chroma dari tepi + slider toleransi dengan pratinjau tepi menyala (area yang akan diganti diarsir) sebelum diterapkan; segmentasi AI hanya bila keputusan §8.1 = ya. Kegagalan flood-fill (latar ramai) dinyatakan jujur dengan saran foto ulang di depan dinding polos — bukan hasil rusak diam-diam.
- **Hasil:** kartu hasil berisi pas foto final besar, lencana ukuran berkas, dan dua tombol primer ≥52px: "Unduh Pas Foto (JPG, 87 KB)" dan "Unduh Lembar Cetak 4R (JPG, 1,2 MB)"; slider target KB (maksimum portal) dengan meter yang berubah warna saat masuk jendela. Before/after slider membandingkan foto asli vs hasil.
- **Mobile:** seret + cubit di panggung; alternatif non-gesture: stepper zoom ±, tombol nudge arah 4× ≥44px, slider geser X/Y. Chip ukuran/warna ≥44px di zona ibu jari bawah; tombol unduh sticky di bawah panggung. Kamera hanya atas klik eksplisit "Ambil foto" (preseden QR scanner).
- **State:** kosong = siluet oval + ajakan unggah/ambil foto; terisi = panggung aktif; hasil = kartu unduh; error (berkas bukan gambar, wajah terlalu kecil terdeteksi dari resolusi crop < 300 px lebar) = pesan spesifik + jalan keluar, bukan toast generik.

**SEO.** Intent primer: "pas foto 3x4 background merah online" / "buat pas foto 4x6 background biru" (frasa incumbent dari riset; volume UNVERIFIED). Title: `Pas Foto 2×3, 3×4, 4×6 Background Merah/Biru — Gratis Tanpa Upload`; H1: `Pembuat Pas Foto Online`; meta: "Buat pas foto 2×3, 3×4, 4×6 berlatar merah, biru, atau putih langsung di browser. Tanpa upload, tanpa watermark, siap cetak 4R dan unggah portal." Keywords = tags: `pas foto, pas foto 3x4, pas foto 4x6, pas foto 2x3, background merah, background biru, foto CPNS, foto SKCK, cetak pas foto`. FAQ (schema FAQPage): ukuran piksel 3×4 pada 300 dpi; warna latar untuk CPNS vs ijazah (dijawab hati-hati: ikuti pengumuman instansi); apakah foto diunggah (tidak); cara cetak di rumah/percetakan. Structured data: `SoftwareApplication` + `FAQPage` + `BreadcrumbList`. Internal link: → `kompres-target-kb` (pasangan portal), `gabung-berkas-lamaran`, `image-cropper`, `image-compressor`; dari checklist seleksi. Slug rationale: frasa persis yang diketik pengguna Indonesia, bukan "passport-photo".

**Engine.** JS canvas murni v1 (crop, flood-fill, komposit lembar, binary-search kualitas JPEG memakai pola image-compressor existing) — **nol dependensi baru**. Segmentasi (keputusan §8.1): u2netp ONNX ±4,6 MB (Apache-2.0 menurut riset — **UNVERIFIED ulang lisensi bobot model**, U-2) di atas `onnxruntime-web` 1.31.1 (MIT, terverifikasi registry; ukuran varian wasm SIMD-threaded yang benar-benar dikirim ±12,9 MB menurut riset — **UNVERIFIED**, U-1; total unduhan pertama belasan MB, lazy hanya saat tombol "Hapus latar otomatis" ditekan, self-host agar CSP utuh). @imgly (AGPL + model 40–80 MB) dan RMBG-1.4 (non-komersial) **ditolak** (riset §2 #1). Ukuran: v1 chunk JS kecil; jalur AI jauh di bawah gerbang 25 MiB/berkas tetapi berat untuk kuota pengguna — itu inti keputusan pemiliknya. Privasi: foto tidak pernah meninggalkan perangkat, termasuk jalur AI (inferensi lokal).

**Batas jujur.** Tidak pernah mengklaim pas foto "pasti diterima" instansi/portal mana pun; warna latar dan ukuran mengikuti pengumuman resmi masing-masing seleksi; flood-fill gagal di latar ramai dan tool mengatakannya; kualitas segmentasi rambut/kerudung di bawah layanan berbayar dan dilabeli begitu bila jalur AI diambil.

### 2.2 Kompres ke Target KB — `kompres-target-kb`

**Identitas.** *Kompres Foto & Dokumen ke Target KB* — perkecil JPG/PNG/scan ke jendela ukuran min–maks KB dengan preset portal. Pengguna: pelamar SSCASN/CPNS, SNPMB, LPDP, beasiswa, lamaran email. Use case: scan ijazah 2,4 MB harus jadi 80–200 KB sebelum portal menolaknya.

**Konsep UX interaktif.**
- **Meter jendela hidup:** slider target KB + dua penanda min/maks membentuk **pita jendela** berwarna; setiap perubahan slider/preset memampatkan ulang (debounce ±150 ms, di Worker) dan meter ukuran hasil **beranimasi masuk/keluar pita** (hijau di dalam, kuning dekat tepi, merah di luar) lengkap angka KB persis — pengguna *melihat* berkasnya lolos, bukan menebak.
- **Preset portal sebagai chip:** SSCASN pas foto 80–200 KB (dari riset), preset lain (SNPMB, LPDP, lamaran email ≤ 500 KB, kustom) — setiap preset berlabel **"per [tanggal dicek] — selalu cocokkan pengumuman resmi"** dan semua angka bisa diedit manual (dataset basi tidak boleh mengunci pengguna).
- **Peringatan keterbacaan:** pratinjau hasil pada zoom 100% berdampingan dengan asli (before/after slider); bila kualitas JPEG yang dibutuhkan untuk masuk jendela jatuh di bawah ambang (mis. q < 35) atau dimensi harus diturunkan, muncul peringatan "teks kecil mungkin tak terbaca — periksa zoom ini" dengan area teks yang bisa dicubit.
- **Batch:** banyak berkas sekaligus, tiap baris punya meter jendelanya sendiri dan status lolos/belum; unduh semua sebagai ZIP (fflate existing) + unduh per berkas.
- **Hasil:** tombol primer ≥52px "Unduh Hasil (164 KB — di dalam jendela 80–200 KB)". Bila mustahil masuk jendela tanpa menghancurkan gambar, tool menyatakannya dan menawarkan jalan keluar (turunkan dimensi, potong area kosong) — bukan mengeluarkan berkas di luar jendela diam-diam.
- **Mobile:** slider target besar dengan bacaan KB tersinkron + input angka; chip preset ≥44px dapat digeser horizontal; meter selalu terlihat sticky di atas tombol unduh; satu tangan penuh.
- **State:** kosong = zona jatuhkan berkas + contoh jendela; terisi = meter hidup; error (berkas terenkripsi/rusak, target di bawah minimum fisik) = pesan spesifik.

**SEO.** Intent: "kompres foto CPNS maksimal 200 KB" / "kompres foto jadi 100 kb" (riset; volume UNVERIFIED). Title: `Kompres Foto ke Target KB — Preset SSCASN 80–200 KB, Tanpa Upload`; H1: `Kompres Foto & Dokumen ke Target KB`; meta menyebut preset portal + zero-upload untuk scan KTP/ijazah. Keywords = tags: `kompres foto, kompres 200 kb, kompres foto cpns, perkecil ukuran foto, kompres ijazah, sscasn, target kb, kompres scan`. FAQ: beda dengan kompres biasa; kenapa ada batas minimum KB; apakah scan KTP aman (tidak diunggah); format hasil. Structured data sama pola §2.1. Internal link: → `pas-foto`, `image-compressor` (kontrol kualitas bebas), `compress-pdf`, `gabung-berkas-lamaran`. Slug rationale: "target kb" adalah frasa pembeda dari image-compressor generik — nilai tool ini memang preset + landing query-spesifik (riset).

**Engine.** JS murni: binary-search kualitas JPEG/WebP di atas pipeline image-compressor existing + penurunan dimensi bertahap bila perlu; PDF satu halaman dirender via pdfjs-dist existing lalu diperlakukan sebagai gambar (dilabeli: hasil gambar, bukan PDF). **Nol dependensi baru, nol Wasm.** CSP tidak berubah. Privasi: scan dokumen identitas tidak pernah diunggah — kalimat ini di atas workspace, bukan di footer.

**Batas jujur.** Preset portal bisa berubah tiap musim seleksi (bertanggal + bisa diedit); masuk jendela KB tidak menjamin lolos verifikasi berkas instansi; kompresi agresif merusak keterbacaan dan tool memperingatkannya sebelum unduh.

### 2.3 CV ATS + Surat Lamaran — `cv-ats` (satu slug, keputusan di bawah)

**Identitas.** *Pembuat CV ATS & Surat Lamaran* — susun CV ramah ATS dan surat lamaran dari satu profil, pratinjau A4 hidup, ekspor PDF teks asli. Pengguna: pencari kerja fresh graduate & berpengalaman, pelamar BUMN/CPNS jalur reguler. Use case: CV lama berformat tabel/gambar ditolak ATS; butuh versi bersih malam ini juga.

**Keputusan satu slug vs dua: SATU slug `cv-ats` dengan dua tab workspace (CV | Surat Lamaran).** Alasan: (1) datanya satu profil — nama, kontak, pengalaman dipakai surat lamaran; dua tool memaksa ketik ulang atau sinkronisasi antarhalaman yang rapuh; (2) perjalanannya satu (lamaran = CV + surat), dan workflow gabungan adalah diferensiasi kategori ini; (3) dua halaman tipis yang saling meniru berisiko kanibalisasi SEO, sedangkan satu halaman kuat dengan H2 "Surat Lamaran Kerja" + anchor `#surat-lamaran` menangkap kedua intent; (4) ponytail: satu mesin render A4, bukan dua. Konsekuensi yang diterima: title/meta harus memuat kedua frasa, dan tab surat lamaran harus dapat dijangkau langsung via anchor dari internal link checklist/gabung-berkas.

**Konsep UX interaktif.**
- **Pratinjau A4 hidup adalah workspace-nya:** panel kiri formulir terstruktur (profil, ringkasan, pengalaman, pendidikan, keterampilan) sebagai kartu yang dapat dilipat dan **diseret urutannya**; panel kanan lembar A4 yang **mengetik ulang dirinya secara real-time** setiap ketukan (debounce render ±100 ms), dengan indikator halaman (1 halaman = hijau, meluber ke halaman 2 = penanda visual di tepi lembar + saran memangkas).
- **Skor kesiapan ATS yang jujur:** panel cek hidup — kata kunci dari lowongan yang ditempel pengguna dicocokkan ke CV (highlight kata yang hadir/hilang di pratinjau), cek format (tanpa tabel/gambar/kolom ganda pada template ATS), kelengkapan kontak, panjang ringkasan. Dilabeli "cek format & kata kunci", **bukan** "skor lolos ATS" — tidak ada yang tahu algoritma ATS perusahaan tertentu.
- **Template sebagai chip visual:** 3 template ATS bersih (satu kolom, tipografi berbeda) + 1 template visual untuk lamaran kreatif yang dilabeli "bukan untuk ATS"; pergantian template menganimasikan lembar (crossfade) tanpa kehilangan data.
- **Tab Surat Lamaran:** formulir posisi/perusahaan/sumber lowongan + paragraf pembuka-isi-penutup yang dapat disunting, pratinjau A4 yang sama, nama & kontak otomatis dari profil CV.
- **Hasil:** tombol primer ≥52px "Unduh CV (PDF, 84 KB)" + "Unduh Surat Lamaran (PDF)"; PDF berisi **teks asli yang dapat dipilih/diekstrak** (bukan gambar) — dibuktikan tombol "Uji ekstrak teks" yang menampilkan teks hasil ekstraksi pdfjs di panel kecil. Ekspor DOCX opsional (keputusan §8.5).
- **Mobile:** tab bawah [Isi | Pratinjau | Cek] ≥48px; pratinjau A4 dapat dicubit-zoom dengan tombol zoom ± sebagai alternatif; kartu pengalaman diseret via handle ≥44px + tombol naik/turun non-gesture; unduh sticky.
- **State:** kosong = contoh CV terisi (data contoh jelas-jelas contoh, satu ketuk untuk kosongkan); draf tersimpan lokal (localStorage konvensi `free.*.v1`, dapat dihapus, dinyatakan di UI — data pribadi tidak ke server); error render tidak pernah menghilangkan draf.

**SEO.** Intent: "buat cv ats online gratis" + "contoh surat lamaran kerja" (incumbent letterandcv/conexy/kasicv dari riset; volume UNVERIFIED). Title: `Buat CV ATS & Surat Lamaran Online Gratis — Tanpa Watermark, Tanpa Upload`; H1: `Pembuat CV ATS & Surat Lamaran`; meta memuat "PDF teks asli, tanpa akun, data tersimpan di perangkatmu saja". Keywords = tags: `cv ats, buat cv, cv online, surat lamaran, surat lamaran kerja, template cv, cv fresh graduate, lamaran kerja`. FAQ: apa itu ATS; kenapa PDF teks bukan gambar; apakah data CV disimpan server (tidak); CV satu atau dua halaman. Structured data: `SoftwareApplication` + `FAQPage` + `BreadcrumbList`. Internal link: → `gabung-berkas-lamaran`, `pas-foto`, `tanda-tangan`, `checklist-dokumen-seleksi`. Slug rationale: `cv-ats` adalah frasa intent terkuat; surat lamaran ditangkap H2/anchor (keputusan di atas).

**Engine.** JS murni: model data profil + renderer A4 canvas/HTML untuk pratinjau + **pdf-lib existing** untuk PDF teks (font standar PDF; font kustom tertanam = ukuran + lisensi font, ditunda). Ekspor DOCX bila diambil: `docx` 9.16.2 MIT (terverifikasi registry; unpacked 20,6 MB adalah paket penuh — ukuran chunk lazy yang dikirim **UNVERIFIED**, wajib probe dari dist sebelum janji ukuran). **Nol Wasm.** CSP tidak berubah. Privasi: seluruh data CV lokal; tidak ada analitik isi.

**Batas jujur.** "Ramah ATS" berarti format bersih + teks terekstrak + kata kunci cocok — bukan jaminan lolos seleksi administrasi perusahaan mana pun; cek kata kunci adalah pencocokan teks sederhana, bukan penilaian kualitas; template visual dilabeli bukan-ATS.

### 2.4 Generator Surat Resmi — `generator-surat-resmi`

**Identitas.** *Generator Surat Resmi* — surat izin, kuasa, resign, cuti, keterangan, dan pernyataan dari template berbahasa Indonesia baku, pratinjau A4 hidup, ekspor PDF. Pengguna: karyawan, orang tua siswa, warga mengurus administrasi RT/RW/kelurahan. Use case: surat izin tidak masuk kerja dibutuhkan besok pagi, formatnya tidak boleh salah.

**Konsep UX interaktif.**
- **Galeri template sebagai kartu hidup:** tiap jenis surat (izin kerja, izin sekolah, kuasa, resign, cuti, keterangan domisili/usaha, pernyataan) adalah kartu dengan **miniatur lembar yang terisi nama contoh**; memilih kartu menganimasikan lembar penuh terbuka dengan field yang relevan saja (formulir adaptif per jenis — surat kuasa menampilkan pemberi/penerima kuasa, resign menampilkan tanggal efektif + ucapan terima kasih).
- **Pratinjau A4 real-time** sama pola §2.3: ketik di kiri, lembar kanan berubah; kop surat opsional (nama instansi/perusahaan), nomor surat, lampiran/perihal terstruktur; tempat tanda tangan + nama terang + **kotak meterai** yang dapat dinyalakan; tanda tangan dari `tanda-tangan` dapat ditempel (impor PNG lokal).
- **Asisten bahasa baku:** pilihan frasa pembuka/penutup baku sebagai chip ("Dengan hormat," / "Demikian surat ini saya buat…"), tanggal otomatis format Indonesia ("Jakarta, 12 Desember 2026") dengan pemilih tanggal; terbilang untuk nominal/tanggal bila relevan memakai mesin terbilang existing (invoice).
- **Hasil:** tombol primer ≥52px "Unduh Surat (PDF, 62 KB)" teks asli; salin teks surat sebagai cadangan.
- **Mobile:** langkah [Jenis → Isi → Pratinjau] sebagai tab bawah; field besar ≥48px; pratinjau cubit-zoom + tombol zoom; unduh sticky satu tangan.
- **State:** kosong = galeri; terisi = lembar hidup; draf lokal per jenis surat (dapat dihapus); field wajib kosong ditandai di lembar sebagai sorotan kuning lembut, bukan error memblokir.

**SEO.** Intent: "contoh surat izin kerja" / "buat surat kuasa online" / "format surat resign" (incumbent buatsurat berbayar Rp2.000/unduh dari riset — diferensiasi: gratis penuh; volume UNVERIFIED). Title: `Generator Surat Resmi Gratis — Izin, Kuasa, Resign, Cuti (PDF)`; H1: `Generator Surat Resmi`; meta memuat daftar jenis + tanpa upload/akun. Keywords = tags: `surat resmi, surat izin kerja, surat kuasa, surat resign, surat cuti, contoh surat, format surat, surat keterangan`. FAQ: apakah surat ini sah (format baku; keabsahan tergantung tanda tangan/meterai & instansi); perlu meterai kapan; data disimpan di mana. Structured data pola §2.1. Internal link: → `tanda-tangan`, `cv-ats`, `gabung-berkas-lamaran`. Slug rationale: frasa generik yang menaungi semua jenis; jenis spesifik ditangkap H2 per template di bawah workspace (bukan halaman varian tipis massal — ditolak riset §5).

**Engine.** JS murni + pdf-lib existing; template sebagai data terstruktur di repo (bukan CMS). **Nol dependensi baru, nol Wasm.** CSP tidak berubah. Privasi: isi surat lokal sepenuhnya.

**Batas jujur.** Template adalah format umum berbahasa baku, bukan nasihat hukum; surat kuasa/keterangan tertentu punya syarat instansi sendiri (meterai, saksi, legalisasi) yang dinyatakan di halaman; tool tidak memalsukan kop/stempel instansi — kop hanya teks yang diketik pengguna untuk organisasinya sendiri.

### 2.5 Tanda Tangan PNG Transparan — `tanda-tangan`

**Identitas.** *Pembuat Tanda Tangan* — gambar dengan jari/mouse, ketik gaya tulisan tangan, atau foto tanda tangan di kertas lalu hapus latarnya; hasil PNG transparan siap tempel di dokumen. Pengguna: pelamar, karyawan, UMKM, mahasiswa. Use case: formulir PDF butuh tanda tangan malam ini, tidak ada scanner.

**Konsep UX interaktif.**
- **Tiga mode sebagai tab besar:** *Gambar* (kanvas coretan dengan **goresan berketebalan mengikuti kecepatan** — lambat = tebal, cepat = tipis, seperti pulpen), *Ketik* (nama dirender gaya tulisan tangan, pilihan gaya + kemiringan slider), *Foto* (unggah foto tanda tangan di kertas → threshold adaptif menghapus latar kertas, slider kepekaan dengan pratinjau tepi hidup).
- **Yang hidup:** pratinjau tanda tangan **di atas dokumen contoh** (lembar surat mini) yang dapat diseret posisinya dan diubah ukurannya — pengguna menilai hasil dalam konteks, bukan di ruang hampa; pilihan warna tinta (hitam/biru) mengubah goresan seketika; latar pratinjau dapat diganti putih/abu/papan catur transparansi.
- **Kontrol:** slider ketebalan, tombol urungkan per goresan, bersihkan; hasil dipotong otomatis ke bounding box goresan dengan padding.
- **Hasil:** tombol primer ≥52px "Unduh PNG Transparan (38 KB)"; salin ke clipboard sebagai gambar bila browser mendukung (diprobe, tombol disembunyikan bila tidak).
- **Mobile:** kanvas gambar memenuhi lebar, tinggi ≥40% viewport; mode gambar mengunci scroll halaman saat jari di kanvas (touch-action none) dengan tombol selesai yang jelas; semua kontrol ≥44px; satu tangan.
- **State:** kosong = garis dasar putus-putus + ajakan "tanda tangan di sini"; terisi = pratinjau dokumen contoh muncul; foto terlalu gelap/kontras rendah = pesan + saran foto ulang, slider tetap dapat dicoba.

**SEO.** Intent: "buat tanda tangan online gratis" / "tanda tangan png transparan" (banyak artikel incumbent dari riset; volume UNVERIFIED). Title: `Buat Tanda Tangan PNG Transparan Online — Gratis, Tanpa Upload`; H1: `Pembuat Tanda Tangan Online`; meta memuat tiga mode + bukan TTE tersertifikasi (kejujuran di meta sekalipun). Keywords = tags: `tanda tangan, tanda tangan online, tanda tangan png, ttd digital, buat tanda tangan, signature`. FAQ: apakah ini tanda tangan elektronik tersertifikasi (bukan — lihat batas jujur); cara tempel ke PDF (tautkan tool PDF existing); apakah gambar disimpan server (tidak). Structured data pola §2.1. Internal link: → `generator-surat-resmi`, `cv-ats`, `merge-pdf`/tool PDF existing untuk menempel. Slug rationale: frasa persis bahasa pengguna.

**Engine.** JS canvas murni + threshold tulisan tangan (±80 baris). `signature_pad` 5.1.9 MIT terverifikasi registry sebagai **kandidat** bila goresan kecepatan-variabel tulisan tangan kurang halus — keputusan build dengan probe ukuran chunk; bawaan konsep: tulis sendiri (ponytail). Font gaya tulisan untuk mode Ketik: font OFL yang di-self-host — **kandidat & lisensi persis UNVERIFIED** (U-3; wajib verifikasi berkas lisensi font sebelum build, pola preseden lisensi proyek). **Nol Wasm.** CSP tidak berubah (font self-host). Privasi: tanda tangan adalah biometrik perilaku — tidak pernah diunggah, tidak disimpan kecuali pengguna mengunduhnya; dinyatakan eksplisit.

**Batas jujur.** Ini **bukan** Tanda Tangan Elektronik tersertifikasi PSrE dan tidak punya kekuatan hukum setara; untuk dokumen yang mensyaratkan TTE tersertifikasi, pengguna diarahkan ke penyelenggara resmi. Tool juga tidak membantu meniru tanda tangan orang lain — framing-nya membuat tanda tangan sendiri.

### 2.6 Gabung Berkas Lamaran — `gabung-berkas-lamaran`

**Identitas.** *Gabung Berkas Lamaran Jadi Satu PDF* — susun pas foto, KTP, ijazah, transkrip, CV, surat lamaran, sertifikat menjadi satu PDF berurutan rapi dengan halaman sampul + daftar isi. Pengguna: pelamar kerja/CPNS yang diminta "satu berkas PDF maksimal 5 MB". Use case: tujuh berkas berserakan, urutan diminta pengumuman, ukuran total meledak.

**Konsep UX interaktif.**
- **Meja susun visual:** setiap berkas masuk sebagai **kartu thumbnail halaman pertama** dengan label jenis yang dapat dipilih (chip: Pas Foto / KTP / Ijazah / Transkrip / CV / Surat Lamaran / Sertifikat / Lainnya); kartu **diseret untuk mengurutkan** di desktop dan mobile, dengan tombol naik/turun ≥44px sebagai alternatif non-gesture; urutan saran bawaan (surat lamaran → CV → ijazah → transkrip → KTP → pas foto → sertifikat) dapat diterapkan satu ketuk.
- **Yang hidup:** meter total halaman + total ukuran hasil yang berubah setiap kartu ditambah/digeser/dihapus; saklar sampul + daftar isi (halaman pertama berisi nama, posisi dilamar, daftar dokumen dengan nomor halaman yang **dihitung ulang hidup** saat urutan berubah); pilihan kompres hasil (target MB slider dengan perkiraan ukuran) memakai pipeline kompres existing.
- **Gambar jadi halaman:** JPG/PNG (pas foto, scan KTP) otomatis menjadi halaman A4 dengan margin dan label kecil di bawahnya; PDF multi-halaman dipertahankan halamannya; halaman dapat diputar per kartu.
- **Hasil:** tombol primer ≥52px "Unduh PDF Gabungan (12 halaman, 3,8 MB)"; pratinjau lembar daftar isi sebelum unduh.
- **Mobile:** kartu bertumpuk vertikal, handle seret besar di kanan kartu, meter total sticky di atas tombol unduh; tambah berkas dari galeri/file satu ketuk.
- **State:** kosong = meja dengan slot contoh berlabel jenis dokumen (mengajar urutan); terisi = meter hidup; berkas terenkripsi/rusak = kartu error spesifik yang dapat dihapus tanpa membatalkan yang lain; total di atas cap memori = peringatan berlabel sebelum proses (pola cap Kategori 11).

**SEO.** Intent: "gabung berkas lamaran jadi satu pdf" / "satu file pdf lamaran kerja" (turunan perjalanan K1 riset; volume UNVERIFIED). Title: `Gabung Berkas Lamaran Jadi Satu PDF — Urut, Rapi, Tanpa Upload`; H1: `Gabung Berkas Lamaran`; meta memuat sampul + daftar isi + kompres target MB. Keywords = tags: `gabung pdf lamaran, berkas lamaran satu pdf, satukan dokumen lamaran, pdf lamaran kerja, gabung ktp ijazah cv`. FAQ: urutan berkas yang umum; cara mengecilkan hasil; apakah KTP aman (tidak diunggah). Structured data pola §2.1. Internal link: → `merge-pdf` (gabung PDF generik), `cv-ats`, `pas-foto`, `kompres-target-kb`, `checklist-dokumen-seleksi`. Slug rationale: membedakan dari `merge-pdf` generik lewat intent lamaran — nilai tool ini label jenis + urutan saran + sampul, bukan penggabungan mentahnya.

**Engine.** JS + **pdf-lib existing** (salin halaman, sematkan gambar, gambar sampul/daftar isi) + pdfjs-dist existing untuk thumbnail. **Nol dependensi baru, nol Wasm.** CSP tidak berubah. Privasi: KTP/ijazah tidak pernah meninggalkan perangkat — kalimat teratas workspace.

**Batas jujur.** Urutan saran adalah kebiasaan umum, bukan aturan instansi — pengumuman resmi menang; kompresi hasil menurunkan kualitas scan dan diperingatkan; PDF terenkripsi tidak dapat digabung dan dinyatakan begitu.

### 2.7 Pembaca Struktur NIK — `pembaca-nik`

**Identitas.** *Pembaca Struktur NIK (Format Saja)* — urai 16 digit NIK milikmu menjadi kode wilayah, tanggal lahir (termasuk aturan +40 untuk perempuan), dan nomor urut, dengan validasi format. Pengguna: pemilik NIK yang mengisi formulir dan ingin memastikan tidak salah ketik; orang tua memeriksa KK. Use case: portal menolak NIK, ingin tahu digit mana yang janggal.

**Konsep UX interaktif.**
- **Enam belas kotak digit hidup:** input berupa 16 sel besar yang terisi satu-satu (tempel sekaligus juga bisa); di bawahnya **pita segmen berwarna** (provinsi | kab/kota | kecamatan | tanggal | bulan | tahun | urut) yang menyala mengikuti digit yang sedang diketik — struktur NIK menjadi terlihat, bukan dijelaskan paragraf.
- **Uraian kartu per segmen:** setiap segmen jadi kartu fakta (nama wilayah dari dataset kode wilayah, tanggal lahir terbaca, jenis kelamin dari aturan +40, nomor urut) yang muncul beranimasi saat segmennya lengkap; digit tidak valid (bulan 13, tanggal 00, kode wilayah tak dikenal) membuat kartu segmen itu merah dengan penjelasan spesifik.
- **Mode banding KK:** tempel NIK kedua untuk memeriksa konsistensi tanggal lahir antar-anggota keluarga (opsional, lokal).
- **Hasil:** bukan unduhan — tombol primer ≥52px "Salin Uraian" + kartu ringkasan yang dapat disalin; tidak ada riwayat tersimpan, tombol "Bersihkan" besar.
- **Mobile:** keypad numerik bawaan (`inputmode=numeric`), sel digit ≥44px, pita segmen selalu terlihat sticky; satu tangan.
- **State:** kosong = 16 sel + contoh format berlabel contoh; parsial = segmen lengkap terurai, sisanya menunggu; lengkap valid = ringkasan hijau "format konsisten"; tidak valid = segmen bermasalah ditunjuk persis.

**SEO.** Intent: "cek nik" / "arti nomor nik" / "nik tanggal lahir" (frasa demand dari riset K1; volume UNVERIFIED — dan intent "cek" harus dijawab jujur: ini bukan cek Dukcapil). Title: `Pembaca Struktur NIK — Urai Kode Wilayah & Tanggal Lahir (Format Saja)`; H1: `Pembaca Struktur NIK`; meta eksplisit: "Mengurai format 16 digit NIK di perangkatmu. Bukan cek data Dukcapil; NIK tidak dikirim ke mana pun." Keywords = tags: `nik, cek nik, arti nik, struktur nik, kode wilayah nik, tanggal lahir dari nik, nomor ktp`. FAQ: apakah ini terhubung Dukcapil (tidak, format saja); kenapa tanggal perempuan ditambah 40; apakah NIK saya disimpan (tidak, tidak ada server). Structured data pola §2.1. Internal link: → `format-npwp-kk`, `checklist-dokumen-seleksi`, `gabung-berkas-lamaran`. Slug rationale: "pembaca" bukan "cek" — slug sendiri tidak boleh menjanjikan verifikasi database (riset §5 menolak cek NIK Dukcapil).

**Engine.** JS murni + **dataset kode wilayah beku** (provinsi/kab-kota/kecamatan) sebagai JSON lazy per halaman — sumber & lisensi dataset adalah keputusan pemilik §8.3 (kandidat: data wilayah Kemendagri terbuka vs dataset komunitas; ukuran & lisensi **UNVERIFIED**, U-4; pola freeze mengikuti `scripts/freeze-id-holidays.mjs` existing: unduh sekali, bekukan bertanggal, build tidak mengambil jaringan). **Nol Wasm.** CSP tidak berubah. Privasi: NIK tidak pernah meninggalkan perangkat, tidak disimpan, tidak dianalitik — dinyatakan di atas input, karena tool ini meminta data paling sensitif di kategori ini.

**Batas jujur.** Format saja: NIK berformat benar belum tentu terdaftar/aktif di Dukcapil, dan tool tidak pernah mengklaim sebaliknya; kode wilayah mengikuti dataset bertanggal (pemekaran wilayah bisa membuat kode baru belum dikenal — dinyatakan); framing "NIK milikmu" — bukan alat mengintip data orang lain, dan tidak ada data pribadi siapa pun di baliknya.

### 2.8 Format NPWP & Nomor KK — `format-npwp-kk` (satu slug, keputusan di bawah)

**Identitas.** *Pemformat NPWP & Nomor KK* — rapikan penulisan NPWP (15/16 digit) dan nomor KK (16 digit) ke format baku bertanda pisah, validasi format, salin siap tempel formulir. Pengguna: karyawan baru, freelancer, pengurus administrasi keluarga. Use case: formulir menolak NPWP karena tanda titik/strip salah tempat.

**Keputusan split atau tidak: TIDAK dipecah — satu slug `format-npwp-kk`, dua tab (NPWP | KK).** Alasan: fungsi identik (format + validasi digit), audiens dan momennya sama (mengisi formulir administrasi), dan dua halaman masing-masing setipis ini akan menjadi varian tipis yang ditolak standar proyek; satu halaman dengan H2 per tab menangkap kedua intent tanpa kanibalisasi. Bila kelak salah satu tab tumbuh (mis. NPWP 16 digit berbasis NIK butuh uraian sendiri), pemecahan adalah keputusan delta tercatat, bukan sekarang.

**Konsep UX interaktif.**
- **Input yang memformat dirinya:** mengetik digit membuat tanda pisah **muncul beranimasi di tempatnya** (NPWP `12.345.678.9-012.345` pola 15 digit; mode 16 digit ditampilkan sebagai kelompok 4-4-4-4 — pola persis dikunci saat build dari ketentuan DJP, status UNVERIFIED U-5 sampai dicek sumber resmi); KK ditampilkan 4-4-4-4 dengan segmen wilayah/tanggal penerbitan diurai ringan seperti §2.7.
- **Kartu hasil siap salin:** versi berformat, versi digit polos, dan versi untuk formulir yang menolak tanda pisah — tiga baris besar masing-masing tombol salin ≥44px; indikator validasi format (jumlah digit, digit pemeriksa bila rumusnya terverifikasi resmi — bila tidak, tidak ditampilkan sama sekali).
- **Mobile:** keypad numerik, tab NPWP/KK ≥48px, tombol salin primer ≥52px; satu tangan.
- **State:** kosong = contoh berlabel; parsial = format tumbuh mengikuti digit; digit berlebih/kurang = penanda persis di posisi masalah.

**SEO.** Intent: "format npwp" / "cara menulis npwp" / "nomor kk berapa digit" (turunan K1; volume UNVERIFIED). Title: `Format NPWP & Nomor KK — Rapikan dan Validasi Digit, Tanpa Upload`; H1: `Pemformat NPWP & Nomor KK`; meta memuat 15/16 digit + siap salin. Keywords = tags: `npwp, format npwp, nomor npwp, nomor kk, kartu keluarga, 16 digit`. FAQ: NPWP sekarang berapa digit; beda NPWP 15 vs 16; apakah nomor saya dikirim (tidak). Structured data pola §2.1. Internal link: → `pembaca-nik`, `checklist-dokumen-seleksi`, `generator-surat-resmi`. Slug rationale: kedua frasa dalam satu slug sesuai keputusan tidak-split.

**Engine.** JS murni ±100 baris + dataset wilayah kecil bersama §2.7 untuk uraian KK. **Nol dependensi, nol Wasm.** CSP tidak berubah. Privasi sama kelas §2.7: nomor tidak disimpan/dikirim.

**Batas jujur.** Format saja — bukan cek keaktifan NPWP di DJP maupun KK di Dukcapil; ketentuan format 16 digit wajib diverifikasi sumber resmi DJP sebelum build (U-5), tidak disalin dari incumbent.

### 2.9 Checklist Dokumen Seleksi — `checklist-dokumen-seleksi`

**Identitas.** *Checklist Dokumen CPNS, PPPK, SNPMB & Lamaran* — daftar syarat per seleksi yang dapat dicentang dengan progres, tenggat, dan tautan ke tool pembuat tiap dokumen. Pengguna: pelamar seleksi nasional & kerja. Use case: malam sebelum penutupan, memastikan tidak ada satu berkas pun yang tertinggal.

**Konsep UX interaktif.**
- **Pilih seleksi, daftar menyusun dirinya:** chip seleksi (CPNS, PPPK, SNPMB, LPDP, lamaran kerja umum, SKCK) memuat daftar syarat sebagai kartu dokumen; tiap kartu berisi nama dokumen, ketentuan format (PDF/JPG, jendela KB, latar pas foto), dan **tombol aksi yang menautkan tool pembuatnya** ("Buat pas foto" → `pas-foto`, "Kompres ke 200 KB" → `kompres-target-kb`, "Gabungkan" → `gabung-berkas-lamaran`) — checklist ini adalah peta workflow kategori.
- **Progres hidup:** cincin progres besar yang terisi beranimasi setiap centang; kartu selesai menyusut hijau; sisa dokumen selalu terlihat; pengingat tenggat (input tanggal penutupan → hitung mundur hari) dan ekspor daftar sebagai teks/PDF + .ics pengingat.
- **Dataset bertanggal di muka:** setiap daftar berlabel "syarat per pengumuman [seleksi tahun], dicek [tanggal], sumber [tautan resmi]" dan **setiap butir dapat disunting/ditambah/dihapus** pengguna (pengumuman instansi spesifik menang atas dataset).
- **Mobile:** kartu centang ≥52px seluruh permukaannya dapat diketuk; cincin progres sticky di atas; satu tangan; keadaan centang tersimpan lokal per seleksi (dapat direset).
- **State:** belum pilih = galeri seleksi; berjalan = progres parsial; lengkap = keadaan selesai dengan ajakan gabung berkas; dataset kedaluwarsa (lewat musimnya) = pita peringatan "cek pengumuman terbaru" yang tidak dapat disembunyikan diam-diam.

**SEO.** Intent: "syarat dokumen cpns" / "berkas pendaftaran pppk" / "dokumen snpmb" (musiman rekrutmen dari riset; volume UNVERIFIED). Title: `Checklist Dokumen CPNS, PPPK, SNPMB — Centang & Pantau Progres`; H1: `Checklist Dokumen Seleksi`; meta memuat daftar seleksi + tautan tool pembuat dokumen. Keywords = tags: `checklist dokumen, syarat cpns, berkas pppk, dokumen snpmb, syarat lamaran, dokumen seleksi`. FAQ: syarat berubah tiap tahun?; di mana pengumuman resmi; apakah centang saya tersimpan (lokal saja). Structured data pola §2.1 (+ `ItemList` untuk daftar seleksi bila layak). Internal link: ke **seluruh** tool kategori ini (hub workflow) + dari setiap tool saudara kembali ke sini. Slug rationale: "checklist dokumen seleksi" menaungi semua seleksi tanpa halaman per-tahun yang basi.

**Engine.** JS murni + dataset syarat beku bertanggal per seleksi (JSON di repo). **Nol dependensi, nol Wasm.** CSP tidak berubah. Privasi: centang & tenggat lokal; tidak ada akun pengingat server.

**Batas jujur.** Dataset adalah ringkasan pengumuman pada tanggal dicek — bukan pengganti pengumuman resmi; syarat antar-instansi/formasi berbeda dan tool menyediakan suntingan manual justru karena itu; ritme pembaruan dataset adalah keputusan pemilik §8.2, dan tanpa ritme itu tool ini harus menampilkan peringatan kedaluwarsa, bukan berpura-pura mutakhir.

### 2.10 Label Pengiriman Olshop — `label-pengiriman`

**Identitas.** *Pembuat Label Pengiriman* — label thermal 100×150 mm (dan A4 isi banyak) dari isian manual atau batch CSV, lengkap barcode nomor resi. Pengguna: seller marketplace & UMKM pengiriman manual. Use case: 40 paket sore ini, printer thermal menunggu, alamat di spreadsheet.

**Konsep UX interaktif.**
- **Pratinjau label hidup ukuran sebenarnya:** label dirender pada rasio 100×150 persis; mengetik pengirim/penerima/alamat/no. resi mengubah label real-time, barcode resi (Code128 via jsbarcode existing) **menggambar ulang dirinya** setiap ketukan; peringatan otomatis bila teks meluber dari label (alamat terlalu panjang → ukuran font menyusut bertahap lalu peringatan).
- **Batch CSV:** jatuhkan CSV (papaparse existing) → tabel pemetaan kolom yang dapat diseret/dipilih → galeri label terisi beranimasi baris demi baris; baris bermasalah (alamat kosong, resi duplikat) ditandai di tabel sebelum cetak.
- **Profil pengirim lokal:** nama toko/alamat/no. HP tersimpan lokal (dapat dihapus) agar label berikutnya satu ketuk; pilihan ekspedisi sebagai teks bebas + chip umum (bukan logo merek — menghindari klaim afiliasi).
- **Hasil:** tombol primer ≥52px "Unduh PDF Label (40 label, 1,1 MB)" siap cetak thermal 100×150 atau A4 4-up dengan garis potong; mode cetak langsung via print stylesheet.
- **Mobile:** tab [Isi | Pratinjau | Batch]; pratinjau label dapat dicubit-zoom; field ≥48px; unduh sticky. (Batch CSV adalah warga desktop yang tetap berfungsi di mobile, bukan disembunyikan.)
- **State:** kosong = label contoh berlabel contoh; terisi = pratinjau hidup; CSV salah format = pesan kolom mana yang tidak ditemukan + contoh format yang dapat diunduh.

**SEO.** Intent: "buat label pengiriman online" / "label thermal 100x150" / "cetak label olshop" (turunan K1 riset; volume UNVERIFIED). Title: `Buat Label Pengiriman 100×150 Gratis — Batch CSV, Tanpa Upload`; H1: `Pembuat Label Pengiriman`; meta memuat thermal + barcode resi + data alamat tidak diunggah. Keywords = tags: `label pengiriman, label thermal, label olshop, cetak label, label 100x150, resi`. FAQ: ukuran label thermal umum; cara batch dari spreadsheet; apakah alamat pembeli aman (lokal saja). Structured data pola §2.1. Internal link: → `barcode-generator`, `csv-viewer`, `invoice-receipt-generator`. Slug rationale: frasa persis seller Indonesia.

**Engine.** JS + pdf-lib existing (PDF label presisi mm) + jsbarcode 3.12.3 existing + papaparse 5.7.1 existing. **Nol dependensi baru, nol Wasm.** CSP tidak berubah. Privasi: alamat pembeli adalah data pribadi pihak ketiga — tidak pernah diunggah, profil pengirim lokal saja; dinyatakan di halaman batch.

**Batas jujur.** Label ini bukan label resmi ekspedisi/marketplace dan tidak menerbitkan nomor resi — resi berasal dari ekspedisi; barcode hanya mengkodekan teks resi yang diketik; kesesuaian hasil cetak tergantung kalibrasi printer pengguna (panduan uji cetak satu label disediakan).

---

## 3. Arsitektur & urutan bangun (sketsa sprint)

- **10/10 JavaScript, nol modul Wasm baru, nol dependensi baru v1** (segmentasi §8.1 adalah satu-satunya pengecualian bersyarat). Tidak ada gerbang TinyGo/Go yang disentuh; gerbang yang relevan: 25 MiB/berkas (jauh), chunk lazy per halaman tool, beranda/katalog 0 chunk kategori ini, CSP tidak berubah.
- **Modul bersama yang diusulkan:** `src/lib/karier-pipeline/` (render A4 teks via pdf-lib dipakai cv-ats + generator-surat-resmi + sampul gabung-berkas; binary-search target-KB dipakai kompres-target-kb + pas-foto + gabung-berkas; dataset wilayah dipakai pembaca-nik + format-npwp-kk) — nama final di perencanaan, pola per-domain existing.
- **Pekerjaan SEO build yang eksplisit:** fungsi `faqJsonLd` baru di `src/lib/seo.ts` + field FAQ opsional di registry; entri `CATEGORY_INTROS` + `CATEGORY_GRADIENTS` untuk kategori; 10 pasangan `TOOL_GRADIENTS` dengan audit tabrakan programatik metode kepala dokumen; sitemap/llms.txt otomatis dari registry.
- **Sketsa urutan sprint** (fondasi → pintu masuk demand → workflow → dataset): S1 fondasi A4+target-KB bersama → S2 `pas-foto` (tanpa AI) + `kompres-target-kb` (pasangan portal, demand terkuat) → S3 `cv-ats` → S4 `generator-surat-resmi` + `tanda-tangan` → S5 `gabung-berkas-lamaran` + `checklist-dokumen-seleksi` (hub workflow; dataset seleksi dibekukan di sini) → S6 `pembaca-nik` + `format-npwp-kk` (dataset wilayah) → S7 `label-pengiriman` → S8 integrasi (gradien per tool, FAQ schema, internal linking menyeluruh, screenshot review desktop+mobile keadaan terisi per tool sebagai gerbang commit, audit overflow 390px). Segmentasi AI, bila disetujui, adalah sprint tersendiri sesudah S2 dengan probe ukuran/kuota sendiri.
- **Overlap yang dijaga:** `pas-foto` ≠ `image-cropper` (rasio resmi + latar + lembar cetak); `kompres-target-kb` ≠ `image-compressor` (jendela min–maks + preset portal); `gabung-berkas-lamaran` ≠ `merge-pdf` (label jenis + urutan saran + sampul/daftar isi); `label-pengiriman` ≠ `barcode-generator` (label utuh vs barcode tunggal). Setiap pasangan saling menautkan dengan kalimat pembeda.

## 4. Ide ditolak yang relevan (riset §5 — dicatat sekali, tidak dikonsep ulang)

- **Cek NIK Dukcapil / cek keaktifan NPWP-KK** — database pemerintah live; versi format saja (§2.7–2.8), tidak diklaim lebih.
- **Background removal @imgly / RMBG-1.4** — AGPL / non-komersial + model 40–170 MB; satu-satunya jalur segmentasi yang dipertimbangkan adalah u2netp+ORT lewat keputusan §8.1.
- **Halaman varian massal** ("pas foto 3x4 merah", "pas foto 3x4 biru", "surat izin sakit", "surat izin acara" sebagai halaman sendiri-sendiri) — SEO tipis; varian hidup sebagai chip/H2 di satu halaman kuat.
- **Request-signature workflow multi-pihak** (kirim dokumen untuk ditandatangani orang lain) — butuh backend + identitas; `tanda-tangan` hanya membuat PNG milik sendiri.
- **Cek ongkir semua ekspedisi** untuk melengkapi label pengiriman — tarif live hanya akurat via API berbayar; dataset beku menyesatkan seller.
- **AI writing untuk surat lamaran** (generate isi lamaran dari prompt) — butuh server/API, merusak zero-upload; template + suntingan pengguna saja.

## 5. Register UNVERIFIED

| # | Item | Mengapa belum terbukti | Tindakan aman |
| :--- | :--- | :--- | :--- |
| U-1 | Ukuran varian wasm `onnxruntime-web` 1.31.1 yang benar-benar dikirim (SIMD-threaded) + total unduhan segmentasi | Registry hanya memberi unpacked paket penuh 150,6 MB/511 berkas; angka ±12,9 MB dari riset belum diprobe dari tarball | Probe tarball + ukur dari `dist/` sebelum keputusan §8.1 dieksekusi; tidak ada angka MB di UI sebelum itu |
| U-2 | Lisensi bobot model u2netp persis (klaim Apache-2.0 dari riset) + kualitas tepi rambut/kerudung | Belum dibaca berkas lisensi modelnya; kualitas belum diuji pada foto Indonesia | Verifikasi lisensi dari sumber model + uji fixture foto sebelum sprint segmentasi |
| U-3 | Font gaya tulisan tangan mode Ketik `tanda-tangan` (kandidat OFL + lisensi persis) | Belum dipilih & dibaca lisensinya | Verifikasi berkas lisensi font; self-host; catat di register lisensi |
| U-4 | Sumber, lisensi, dan ukuran dataset kode wilayah (provinsi s.d. kecamatan) | Kandidat Kemendagri vs komunitas belum dibandingkan | Keputusan §8.3; freeze bertanggal pola `freeze-id-holidays.mjs` |
| U-5 | Ketentuan format NPWP 16 digit persis (pengelompokan tampilan) | Wajib dari sumber resmi DJP, bukan incumbent | Cek djp.go.id sebelum build §2.8 |
| U-6 | Preset jendela KB portal selain SSCASN 80–200 KB (SNPMB, LPDP, dll.) + syarat seleksi per tahun | Berubah per musim; riset hanya mengunci SSCASN | Setiap preset/dataset bertanggal + bersumber resmi + bisa diedit; verifikasi saat freeze |
| U-7 | Volume pencarian seluruh intent SEO kategori ini | Riset kualitatif (incumbent + frasa query), tanpa pengukuran volume | Tidak ada klaim volume di spec/UI; urutan sprint memakai kekuatan bukti kualitatif |
| U-8 | Ukuran chunk lazy `docx` 9.16.2 yang dikirim bila ekspor DOCX diambil | Unpacked 20,6 MB adalah paket penuh | Probe dari `dist/`; DOCX hanya lazy saat tombol ditekan (§8.5) |

## 6. Keputusan pemilik (rekomendasi + alasan; berlaku sebagai keputusan kerja sampai diarahkan lain)

1. **Segmentasi latar pas foto (unduhan model belasan MB): rekomendasi — v1 TANPA AI (flood-fill latar polos), segmentasi sebagai sprint opsional sesudah kategori live.** Alasan: demand terkuat kategori ini tidak boleh menunggu unduhan ±17 MB (model + ORT, U-1/U-2 belum terprobe) di kuota pengguna mobile; v1 tanpa AI sudah menyelesaikan kasus foto dinding polos yang paling umum; keputusan AI diambil dengan angka probe nyata, bukan perkiraan riset. Bila Aris memilih AI sejak v1: wajib lazy-saat-ditekan + label ukuran unduhan sebelum mulai + self-host (CSP utuh).
2. **Dataset syarat seleksi & preset portal: rekomendasi — freeze bertanggal per musim seleksi, ditinjau ulang setiap musim pendaftaran dibuka, pola `freeze-id-holidays.mjs`** (unduh/salin sekali dari pengumuman resmi, bekukan sebagai JSON bertanggal + sumber di repo, build tidak mengambil jaringan). Di luar musim, halaman menampilkan pita kedaluwarsa. Tanpa ritme ini, `checklist-dokumen-seleksi` turun kelas menjadi daftar generik lamaran kerja saja.
3. **Dataset kode wilayah: rekomendasi — sumber resmi Kemendagri bila lisensi/aksesnya bersih; bila tidak, dataset komunitas berlisensi permisif yang dibekukan bertanggal.** Alasan: NIK adalah data paling sensitif di kategori ini; datasetnya harus dapat dipertanggungjawabkan sumbernya. Ukuran JSON kecamatan (±7 ribu baris kelas) wajib lazy per halaman dan diukur dari dist.
4. **Satu slug `cv-ats` (CV + surat lamaran) dan satu slug `format-npwp-kk`:** diadopsi dengan alasan §2.3/§2.8; pemecahan kelak hanya lewat delta tercatat bila intent terbukti berpisah.
5. **Ekspor DOCX di `cv-ats`: rekomendasi — tunda dari v1** (PDF teks adalah format lamaran yang diminta; `docx` menambah chunk lazy yang belum terprobe U-8). Ambil hanya bila permintaan pengguna nyata muncul.
6. **FAQ schema:** rekomendasi — bangun `faqJsonLd` sekali di S8 untuk seluruh kategori (dan tersedia bagi kategori lain), bukan per tool ad-hoc; FAQ yang tampil di halaman harus sama persis dengan yang di-schema (tidak ada FAQ siluman).

## 7. Definition of Done konsep → build (gerbang yang diwariskan)

Build lolos; regresi hijau; census/search tidak regresi; aritmetika §1 terbukti dari build (189/14/204/205 bila kategori ini saja); beranda & katalog 0 chunk kategori ini; audit overflow 390px = 0 termasuk keadaan terisi; **screenshot review desktop + mobile keadaan terisi/berinteraksi per tool** (panggung pas foto, meter jendela, lembar A4 hidup, kanvas tanda tangan, meja susun, pita segmen NIK, cincin progres, label hidup) sebagai gerbang sebelum commit — bukan metrik CDP saja; setiap gesture terbukti punya alternatif non-gesture; tidak ada klaim penerimaan instansi / cek Dukcapil / TTE tersertifikasi di teks mana pun; dataset bertanggal tampil di UI. Commit per unit kerja berpesan Bahasa Indonesia; push + deploy per milestone atas persetujuan Aris.
