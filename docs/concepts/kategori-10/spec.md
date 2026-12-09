# free-toolkits — Spesifikasi Produksi Kategori 10: Keuangan, Bisnis & Produktivitas (8 Tools)

Dokumen ini merupakan spesifikasi teknis **tanpa asumsi** berbasis riset teknis terbaru per **Desember 2026**. Seluruh klaim yang memikul beban di dokumen ini menelusur ke register fakta terverifikasi pada laporan riset `research_notes/kategori-10-keuangan-bisnis-produktivitas-20261209/report.md` (verifikasi ke teks regulasi/JDIH resmi, registry npm, isi paket aktual, kode repo, **probe build TinyGo→Wasm yang dieksekusi nyata**, dan simulasi numerik yang dijalankan), yang dilakukan **9 Desember 2026**. Dokumen ini disusun sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 8 alat Kategori 10 (#135–#142) secara presisi dan bebas halusinasi.

Verifikasi penulis spec (9 Desember 2026) **mengonfirmasi** angka-angka beban riset dan **menutup satu butir UNVERIFIED**: (1) **PMK 131 Tahun 2024** — mekanisme DPP nilai lain dikonfirmasi dari **teks resmi di JDIH Kemenkeu** (jdih.kemenkeu.go.id): Pasal 2 ayat (2) menetapkan PPN terutang = tarif 12% × DPP berupa harga jual/nilai impor untuk BKP tergolong mewah, Pasal 3 menetapkan DPP berupa **nilai lain sebesar 11/12** dari nilai impor/harga jual/penggantian untuk BKP/JKP selain mewah (efektif 11%), dan abstrak resmi peraturan mengonfirmasi pengecualian Pasal 4 bagi PKP yang DPP-nya sudah diatur sebagai nilai lain/besaran tertentu oleh peraturan tersendiri; peraturan ditetapkan 31 Desember 2024 dan berlaku 1 Januari 2025; (2) **JsBarcode = 3.12.3, MIT** — dicek ulang via `npm view` dan cocok dengan paket terpasang di `jsprobe/`; ukuran artefak dihitung ulang dari berkasnya dan **cocok byte-for-byte** dengan laporan: probe TinyGo barcode mentah 183.568 B → teroptimasi **176.851 B / 59.296 B Brotli**; `JsBarcode.all.min.js` **66.420 B / 9.726 B Brotli** (per-simbologi: ean-upc 34.715 B, code128 27.899 B, itf 20.967 B mentah); `bwip-js-min.js` 1.112.458 B / 192.280 B Brotli; inti BWIPP 2.101.285 B / 256.098 B Brotli; (3) **chunk pdf-lib repo** diukur ulang dari `dist/` saat ini: `pdflib-engine` = **426.283 B mentah / 162.713 B Brotli** — cocok dengan laporan; (4) fakta repo dicek ulang: `marked ^18.4.0` + `dompurify ^3.5.1` terpasang di `package.json`, pola print-iframe produksi ada di `MarkdownPdfTool.astro`, dan sistem notifikasi opt-in (`maybeNotifyDone`, `src/lib/jobs/store.ts`) ada sebagaimana dilaporkan. (5) **U2 TERTUTUP oleh verifikasi penulis spec** — lihat §6.A F18 dan catatan penutupan di §6.B: PP 20 Tahun 2026 terkonfirmasi dari **sumber resmi JDIH BPK** (peraturan.bpk.go.id) beserta matriks perbandingan resminya dan publikasi resmi Kemenkeu. Semua butir UNVERIFIED lain (U1, U3–U8) dibawa utuh ke §6.B dokumen ini dan **tidak boleh dikutip sebagai fakta** oleh siapa pun yang mengimplementasikan spek ini.

---

## 1. Overview, Prinsip & Stack Terverifikasi

### A. Posisi kategori

Kategori 10 adalah **Keuangan, Bisnis & Produktivitas** (#135–#142, 8 tools): generator invoice & kwitansi PDF (#135), kalkulator bunga majemuk & investasi (#136), kalkulator amortisasi pinjaman/KPR (#137), kalkulator margin/markup/diskon/titik impas (#138), kalkulator tarif freelance & harga proyek (#139), generator barcode 1D (#140), timer Pomodoro & log sesi lokal (#141), serta scratchpad catatan Markdown lokal (#142).

Slug kategori (mengikuti `categorySlug()` di `src/lib/categories.ts`: lowercase, `&` menjadi spasi, run non-alfanumerik menjadi satu `-`, strip `-` di tepi — diverifikasi penulis spec dengan menjalankan logikanya atas nama kategori): `keuangan-bisnis-produktivitas`. Judul tampilan: "Keuangan, Bisnis & Produktivitas".

Perbedaan mendasar dengan kategori sebelumnya: pekerjaan kategori ini didominasi **uang dan janji** — angka yang keluar dari tool-tool ini akan dipakai orang untuk menagih, meminjam, dan menetapkan harga. Garis pemisah arsitekturnya karena itu adalah **kebenaran regulasi** (tarif pajak tidak pernah ditanam sebagai klaim tunggal; mekanisme DPP nilai lain PMK 131/2024 dinyatakan apa adanya), **kebenaran rezim bunga** (flat tidak pernah disajikan seolah efektif; ekuivalen efektifnya selalu dapat ditampilkan), **kebenaran jadwal** (amortisasi adalah dokumen rupiah integer yang menutup persis ke nol, bukan akumulasi float), dan **kejujuran cakupan** (tidak ada dataset pasar, tidak ada tarif bank, tidak ada nasihat pajak — yang ada adalah asumsi pengguna yang dilabeli). Satu-satunya tebakan TinyGo master plan (#140) gugur oleh probe (§3.A) — kategori ini **8/8 JavaScript tanpa modul Wasm baru**, kategori JS penuh keempat berturut-turut, dengan alasan yang sama: buktinya, bukan dogma. Berbeda dengan kategori sebelumnya, yang gugur di sini bukan hanya tebakan engine: jalur pdf-lib untuk #135 juga ditolak oleh bukti (chunk terukur + ketidakcocokan model layout), digantikan jalur cetak HTML yang sudah produksi di situs ini.

### B. Prinsip non-negosiable

1. **100% client-side, zero-upload, zero backend.** Tidak ada tool Kategori 10 yang membutuhkan jaringan setelah halaman dimuat. Data bisnis pengguna (isi invoice, daftar harga, catatan) adalah data paling sensitif yang pernah disentuh situs ini — perlakuannya dipertegas di butir 4.
2. **Uang diformat satu cara.** Semua tampilan rupiah memakai `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' })` (terverifikasi: `1234567.89 → "Rp 1.234.568"`, F16). Menulis formatter tangan dilarang. Hitung internal float64 penuh; bulatkan hanya saat menampilkan — **kecuali** jadwal amortisasi #137, yang memang dokumen rupiah: setiap baris integer rupiah dan cicilan terakhir menyerap selisih (§2 #137).
3. **Tidak ada tool yang menjanjikan hasil finansial.** Setiap proyeksi berlabel asumsi pengguna ("proyeksi pada asumsi X% per tahun"), tidak ada nama produk investasi/bank, tidak ada dataset return pasar atau tarif bank di v1 (§7.5). Pajak dihitung hanya dari parameter yang diisi pengguna (§7.1, §7.2).
4. **Privasi data bisnis dipertegas.** Default kategori ini adalah **tanpa penyimpanan**: data #135 hidup di memori halaman dan hilang saat tab ditutup — dan itu dinyatakan di UI. Penyimpanan lokal hanya boleh ada sebagai **opt-in eksplisit** per tool (#135 template, §2) atau sebagai fungsi inti yang memang dinyatakan sebagai penyimpanan lokal sejak awal (#141 log, #142 catatan — keduanya dengan kunci `free.*.v1`, indikator pemakaian, ekspor, dan hapus satu klik). Logo/gambar dimuat sebagai object URL lokal, tidak pernah diunggah.
5. **ATURAN PEMILIK 1 — Interaktif & animatif sesuai fungsi (mengikat, 2026-12-08).** Setiap tool adalah pengalaman interaktif yang dirancang dari fungsinya — kanvas invoice hidup, grafik pertumbuhan yang menggambar ulang, kurva saldo yang bergeser oleh slider ekstra, cincin timer raksasa, pratinjau barcode hidup per ketukan — **bukan sekadar form** (input → teks output = GAGAL brief). Desain interaktif per tool di §2 adalah **persyaratan**, bukan saran. Tool lama ditahan apa adanya; aturan ini berlaku untuk kategori ini dan selanjutnya.
6. **ATURAN PEMILIK 2 — Mobile UX dirancang sengaja (mengikat, 2026-12-08).** Responsive tanpa-overflow (gerbang `tests/responsive-audit.mjs` pada 390px) hanyalah **lantai**. Setiap tool wajib merancang pengalaman mobile-nya: area sentuh efektif **≥44×44px** untuk semua handle dan aksi (aksi primer dokumen/timer **≥52–56px** sebagaimana dirinci per tool), aksi utama terjangkau ibu jari, semua drag punya alternatif tombol/stepper, **tidak ada makna yang hanya tersedia lewat hover atau pointer presisi**. Animasi wajib menghormati `prefers-reduced-motion`.
7. **Definisi mengalahkan kebiasaan.** Margin ≠ markup, poin persentase ≠ persen, flat ≠ efektif, DPP ≠ harga jual. Tool wajib memilih definisi yang benar, **melabeli**, dan menampilkan pasangan yang mudah tertukar secara berdampingan (§2 #137, #138).
8. **Kejujuran hasil parsial dan batas adalah fitur.** BEP yang tidak ada dijawab "tidak ada", barcode yang tidak valid ditolak dengan digit yang salah ditunjuk, catatan yang melebihi kuota ditolak berpesan — bukan crash, bukan angka karangan.
9. **Lazy per tool, beranda & katalog tetap bersih.** Tidak ada modul Wasm baru di kategori ini (§3.A). Muatan lazy hanya chunk JS per halaman tool (JsBarcode di #140; marked+DOMPurify di #142 lewat jalur lazy yang sama dengan Kategori 3). Beranda & katalog tetap 0 referensi `.wasm`/`wasm_exec.js` dan tidak memuat chunk kategori ini.

### C. Stack & versi terverifikasi (Desember 2026)

Kategori ini berjalan di atas **primitif platform JS, kode tulisan tangan, dan tepat dua dependensi lazy** yang kelayakannya dibuktikan riset. Tidak ada pustaka lain yang dipakai pada v1 selain yang tercantum.

| Komponen | Paket / Runtime | Versi Terverifikasi | Lisensi | Metode verifikasi | Peran Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Mesin dokumen #135** | Print-iframe HTML/CSS (pola `MarkdownPdfTool.astro`) | pola repo, produksi | — | Kode repo dibaca: blob URL + iframe tersembunyi + `contentWindow.print()` + `@media print`; sudah produksi di markdown-to-pdf (F2) | #135 (invoice & kwitansi) |
| **Terbilang #135** | Tulisan tangan (rekursif skala) | kode sendiri | — | Kandidat npm terbukti cacat oleh pengujian langsung (F3) → tulis tangan dengan fixture irregular (§2 #135) | #135 |
| **Formatter uang** | `Intl.NumberFormat('id-ID', IDR)` | API platform | — | Dijalankan di Node 24: `1234567.89 → "Rp 1.234.568"` (F16) | Semua tool uang |
| **Inti finansial #136–#139** | Tulisan tangan (rumus tertutup + iterasi) | kode sendiri | — | Fixture numerik dijalankan dalam riset (F4, F5, F7) | #136, #137, #138, #139 |
| **Barcode #140** | JsBarcode | **3.12.3** | MIT | `npm view` dicek ulang penulis spec + paket terpasang di `jsprobe/`; lolos vektor GS1 riset; all-format **66.420 B / 9.726 B Brotli** dihitung ulang (F10) | #140 (lazy per halaman tool) |
| **Timer #141** | Timestamp `Date.now()` + sistem notifikasi situs | pola repo | — | Kode repo: `maybeNotifyDone` di `src/lib/jobs/store.ts`, opt-in `free.notif` (F13); throttling tab latar terdokumentasi (F17) | #141 |
| **Render Markdown #142** | marked + DOMPurify | **^18.4.0 / ^3.5.1** (terpasang) | MIT / MPL-2.0-Apache-2.0 | `package.json` dicek ulang penulis spec; DOMPurify 3.5.1 di atas versi perbaikan dua CVE yang tercatat proyek (3.4.18/3.5.0) (F15) | #142 (jalur lazy yang sama dengan Kategori 3) |

**Terverifikasi tapi TIDAK dipakai** (dicatat agar tidak diimpor tanpa alasan):

| Pustaka / jalur | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| `pdf-lib` untuk #135 | chunk repo terukur **426.283 B / 162.713 B Brotli** (dihitung ulang penulis spec dari `dist/`) | **Ditolak untuk pembuatan dokumen** (keputusan §3.A): model layout-nya teks per koordinat — tabel item, wrap teks, dan total bertingkat invoice harus dibangun tangan dan sulit konsisten kualitas-cetak. pdf-lib tetap rumah **operasi halaman** PDF (#21–35), bukan generator dokumen. |
| TinyGo + `boombuler/barcode` untuk #140 | v1.1.1 (MIT); probe repo | **Gugur oleh probe**: modul minimal 3 simbologi = 183.568 B mentah → **176.851 B / 59.296 B Brotli** sesudah wasm-opt — belum termasuk `wasm_exec.js` + plumbing Worker — untuk pola bit yang **terbukti identik** dengan JsBarcode (F9, F10). Tidak ada keunggulan kebenaran di sisi Go; yang tersisa hanya biaya. |
| `bwip-js` | 4.11.4 (MIT) | **Ditolak untuk v1**: 1.112.458 B / 192.280 B Brotli (min) — ±20× JsBarcode — untuk ratusan simbologi (termasuk 2D) yang tidak dibutuhkan 4 simbologi v1; subsetting BWIPP bukan artefak resmi yang bersih (F11). Dicatat sebagai jalan bila simbologi eksotis suatu hari dibutuhkan. |
| npm `terbilang` | 0.0.3 (MIT) | **Cacat untuk invoice, terbukti oleh pengujian**: `1000 → "satu ribu"` (baku: "seribu") dan ≥10⁹ tidak diimplementasikan ("terlalu besar / not implemented yet") — padahal nilai miliaran adalah nilai invoice yang normal (F3). |

### D. Konteks platform & regulasi Desember 2026 (dasar rekomendasi)

1. **PPN Indonesia sejak 1 Januari 2025 adalah mekanisme dua lapis, bukan satu angka.** Tarif resmi 12%, tetapi untuk BKP/JKP selain barang mewah DPP-nya adalah **nilai lain = 11/12 × harga** sehingga terutang efektif 11%; barang mewah (terkena PPnBM) memakai DPP harga penuh → 12% (PMK 131/2024, F1 — dikonfirmasi penulis spec dari teks resmi JDIH Kemenkeu). Tool invoice yang meng-hardcode salah satu angka sebagai "tarif PPN" sedang mengarang.
2. **Invoice komersial bukan faktur pajak.** Faktur pajak yang sah diterbitkan lewat e-Faktur DJP. Tool #135 menghasilkan dokumen komersial dan wajib menyatakan itu, agar tidak disalahartikan pengguna sebagai dokumen perpajakan resmi (§2 #135, §7.1).
3. **Rezim kredit Indonesia mengenal flat dan anuitas, dan pemasaran mencampurnya.** Pada contoh terverifikasi riset (Rp500 juta, 240 bulan, "8%"), flat menghasilkan bunga total Rp800 juta vs anuitas Rp503,7 juta, dan tarif flat 8% setara anuitas nominal ±11,74% (EAR ±12,40%) (F5). Tool amortisasi yang tidak membandingkan kedua rezim mengkhianati penggunanya (§5, Jebakan 2).
4. **PPh final UMKM berubah pada 2026.** PP 55/2022 (0,5%, batas Rp4,8 miliar, Rp500 juta pertama bebas bagi WP OP) diubah oleh **PP 20 Tahun 2026** yang mempersempit subjek fasilitas — dan penghasilan jasa pekerjaan bebas memang dikecualikan dari rezim final ini (F8, F18). Konsekuensi desainnya mengikat: **tidak ada tarif pajak yang ditanam di #139** (§7.2).
5. **Aritmetika float mengakumulasi kesalahan yang terlihat pada dokumen panjang.** `0.1` dijumlah 100× = `9.99999999999998`; jadwal float 240 bulan menyisakan saldo **−0,000010** (F6). Jadwal yang meniru dokumen bank harus integer rupiah; kalkulator eksploratif boleh float + label ≈.
6. **Timer browser di tab latar di-throttle.** Chrome men-throttle timer tab tersembunyi dan Intensive Throttling membatasi wake-up hingga ±1×/menit pada rantai timer tab lama tidak aktif (F17). Timer yang menghitung dengan decrement interval **akan** salah menit-menit; timer berbasis timestamp tetap benar.
7. **Barcode adalah standar, bukan gambar.** Check digit GS1 dihitung dengan bobot 3/1 yang diangkur dari kanan; Code 128 memiliki check digit modulo-103 dan code set A/B/C; ITF mengkode digit berpasangan (F12). Barcode tanpa check digit yang benar dan tanpa quiet zone adalah gambar yang tidak dapat dipindai (§5, Jebakan 5).
8. **Penyimpanan lokal situs berkonvensi.** Kunci `free.*` berversi (`free.asvs-checklist.v1`, `free.recent`, `free.pinned`, `free.notif`) adalah preseden nyata repo (F13, F14). Tool kategori ini yang menyimpan wajib mengikuti konvensi yang sama — dan menyatakan kuota ±5 MB sebagai asumsi konservatif berlabel, bukan angka pasti per browser (U8).

---

## 2. Matriks Spesifikasi Detail 8 Tools (#135–#142)

Slug mengikuti konvensi registry (`kebab-case` bahasa Inggris singkat, konsisten dengan tool yang sudah live). Slug final diputuskan pada tahap adaptasi/perencanaan. Untuk setiap tool: desain interaktif dan desain mobile UX adalah **persyaratan mengikat** (§1.B.5–6), bukan saran. Pola halaman mengikuti ToolLayout yang berlaku: deskripsi ringkas di atas, workspace langsung, detail lengkap di bawah workspace.

### #135 — Invoice & Receipt PDF Generator

- **Tujuan.** Membuat dokumen tagihan bisnis (invoice) dan bukti pembayaran (kwitansi/receipt) yang siap dicetak menjadi PDF — dari formulir terstruktur ke dokumen layout penuh, tanpa mengunggah data bisnis apa pun.
- **Engine.** JS, **jalur cetak HTML→print-iframe** — BUKAN pdf-lib (keputusan §3.A). Dokumen dirender sebagai template HTML/CSS cetak ke iframe tersembunyi mengikuti pola produksi `MarkdownPdfTool.astro` (blob URL, print setelah stylesheet teraplikasi, `@media print` + `print-color-adjust: exact`), lalu pengguna menyimpan lewat dialog cetak browser ("Save as PDF"). Outputnya vektor: teks tetap teks di PDF hasil. **Konsekuensi jujur yang wajib tertulis di halaman tool:** hasil akhir bergantung dialog cetak browser pengguna (pilihan "Save as PDF", margin, dan header/footer browser yang harus dimatikan pengguna) — tool memberi instruksi visual untuk itu; perilaku dialog persis per browser tidak diverifikasi (U6) dan instruksi ditulis generik. pdf-lib tidak dipakai di tool ini; implementer dilarang mencampur dua jalur.
- **Substansi invoice Indonesia yang mengikat.**
  - **PPN — tarif adalah input pengguna dengan preset berlabel sumber (keputusan §7.1).** Preset yang ditawarkan persis tiga: "PPN efektif 11% (DPP nilai lain, PMK 131/2024 — non-mewah)", "PPN 12% (barang mewah)", "0% / non-PKP" — dan pengguna dapat mengetik tarif apa pun. Mekanismenya dinyatakan di UI: tarif resmi 12% × DPP nilai lain 11/12 × harga = efektif 11% untuk BKP/JKP selain barang mewah; barang mewah memakai DPP harga jual penuh (PMK 131/2024 Pasal 2–3, F1). Meng-hardcode "PPN 11%" atau "PPN 12%" sebagai satu-satunya kebenaran adalah Jebakan 1.
  - **Pernyataan wajib tampil:** "Invoice ini adalah dokumen komersial, **bukan faktur pajak**. Faktur pajak yang sah diterbitkan melalui e-Faktur DJP." Tool tidak pernah mengklaim menentukan status pajak pengguna.
  - **Terbilang — tulisan tangan, terkunci fixture.** Fungsi rekursif skala (ribu/juta/miliar/triliun) ditulis sendiri; paket npm `terbilang` dilarang dipakai (F3). Irregulars yang wajib difixture: 11 = "sebelas", 100 = "seratus", 1.000 = "**seribu**" (bukan "satu ribu"), 115 = "seratus lima belas", 1.000.000 = "satu juta" (gaya formal yang dipilih spek ini — dinyatakan, bukan "sejuta"), belas/puluh/ratus. Rentang dukungan dinyatakan (mis. < 10¹⁵); nilai di luar rentang **ditolak berpesan**, bukan ditebak.
  - **Bidang dokumen:** identitas penjual (nama, alamat, NPWP opsional), pembeli, nomor invoice (format bebas input pengguna; tool boleh menawarkan pola template yang dapat diedit seperti `INV/{YYYY}/{MM}/{urut}` **tanpa mengklaim standar resmi**), tanggal terbit & jatuh tempo, baris item (deskripsi, qty, satuan, harga, diskon per item opsional), subtotal, diskon global, DPP, PPN (sesuai preset), total, **terbilang**, catatan, info pembayaran.
  - **Mode kwitansi/receipt** adalah mode kedua dari dokumen yang sama — bukan tool terpisah: stempel status **LUNAS/PAID** (dan opsi "BELUM LUNAS"), tanggal pembayaran, metode pembayaran, frasa "diterima dari / untuk pembayaran" ala kwitansi Indonesia.
- **Privasi (mengikat, §1.B.4).** Semua data hidup di memori halaman; **tidak ada penyimpanan default** — menutup tab = hilang, dan itu dinyatakan di UI. Template/riwayat lokal hanya sebagai **opt-in eksplisit** (saklar "simpan template di perangkat ini" → localStorage `free.invoice-template.v1`); tanpa opt-in, tidak ada satu byte pun ditulis. Logo dimuat sebagai object URL lokal.
- **Interaktif (desktop) — WAJIB.** **Kanvas invoice hidup**: pratinjau A4 yang me-render ulang per ketukan pada bidang mana pun; baris item dapat **diurut ulang seret** dengan pegangan ≥44px **dan** alternatif tombol ↑/↓ (tanpa drag pun bisa); total terhitung hidup; preset pajak sebagai chip berlabel sumber, bukan angka mati; mode invoice/kwitansi sebagai saklar dokumen yang terlihat.
- **Mobile UX — WAJIB.** Pratinjau A4 diskalakan fit-to-width; editor per bidang sebagai **bottom-sheet** di mobile; baris item menumpuk sebagai kartu yang dapat diurutkan dengan tombol; **total sticky di zona ibu jari**; tombol "Cetak / PDF" primer **≥52px**.

### #136 — Compound Interest & Investment Calculator

- **Tujuan.** Memproyeksikan pertumbuhan pokok + iuran berkala pada asumsi return yang **diisi pengguna** — dengan nominal vs efektif dan pokok vs bunga selalu terpisah terlihat, agar angka besar tidak menyesatkan.
- **Engine.** JS murni (sesuai tebakan master plan). Rumus tertutup + iterasi tabel; tidak ada library yang dibutuhkan dan tidak ada yang boleh ditanam.
- **Semantik yang mengikat** (fixture terverifikasi F4).
  - Pokok majemuk: `FV = P(1 + r/m)^(m·t)`; frekuensi m (tahunan/bulanan/harian) adalah pilihan berlabel.
  - Iuran berkala (anuitas): `FV = PMT × [((1+i)^n − 1)/i] × (1+i)` untuk iuran di **awal** periode (annuity-due) dan tanpa faktor terakhir untuk **akhir** periode (ordinary) — kedua timing ditawarkan dan **dilabeli**, karena hasilnya berbeda dan situs lain sering mencampurnya diam-diam.
  - **EAR ditampilkan berdampingan dengan nominal:** `EAR = (1 + r/m)^m − 1`; fixture: nominal 12% dimajemukkan bulanan → EAR **12,6825%**.
  - Fixture gabungan: pokok Rp10.000.000 @8% tahunan 20 tahun → **Rp46.609.571**; iuran Rp1.000.000/bulan @8% (bulanan, annuity-due) 20 tahun → **Rp592.947.218** dengan kontribusi pokok Rp240.000.000 — tool **wajib menampilkan pokok vs bunga terpisah**.
  - **Return riil** (Fisher): `(1+nominal)/(1+inflasi) − 1`, dilabeli persis sebagai pendekatan standar; inflasi adalah **input asumsi pengguna**, bukan data tertanam.
- **Kejujuran (mengikat).** Judul hasil selalu berbentuk "proyeksi pada asumsi X% per tahun" — bukan "investasi Anda akan menjadi". Tidak ada nama produk/reksa dana/saham. Pajak atas hasil investasi **tidak dihitung** dan dinyatakan di luar cakupan. **Tidak ada dataset inflasi/return pasar di v1** (keputusan §7.5; kelayakan datasetnya UNVERIFIED U7).
- **Interaktif (desktop) — WAJIB.** **Grafik pertumbuhan SVG** (pokok kumulatif vs total) yang menggambar ulang saat slider return/tahun/iuran digeser; slider + input angka tersinkron dua arah; tabel per tahun yang dapat dibuka; chip frekuensi majemuk ≥44px. **Perbandingan dua skenario A/B** berdampingan adalah satu-satunya fitur ekstra yang diriset bernilai nyata (asumsi berbeda adalah pertanyaan utama pengguna tool ini) — perencanaan memutuskan bentuk akhirnya, tetapi bila dibangun, kedua skenario memakai label asumsi masing-masing.
- **Mobile UX — WAJIB.** Grafik di atas, kontrol di zona ibu jari; skenario A/B bertumpuk vertikal dengan penanda warna yang konsisten dengan grafiknya; semua slider memiliki input angka setara (tidak ada nilai yang hanya bisa diatur lewat drag).

### #137 — Loan / KPR / Cicilan Amortization Calculator

- **Tujuan.** Menghitung cicilan dan jadwal amortisasi pinjaman/KPR dengan **kedua rezim bunga Indonesia dibedakan dan dibandingkan** — anuitas/efektif dan flat — karena mencampurnya adalah jebakan konsumen utama domain ini.
- **Engine.** JS murni, **jadwal dalam integer rupiah** (keputusan berbasis bukti F6): bunga baris = round(saldo × i), pokok = cicilan − bunga, cicilan terakhir = saldo + bunga terakhir sehingga jadwal **menutup persis ke 0** secara konstruksi. Simulasi float murni pada contoh acuan menyisakan saldo akhir −0,000010 — jadwal yang "hampir nol" tidak dapat diterima pada dokumen yang meniru jadwal bank.
- **Semantik yang mengikat** (bukti numerik F5 — pinjaman Rp500.000.000, 240 bulan, "8%").

  | | Anuitas 8% efektif | Flat 8% |
  |---|---|---|
  | Cicilan/bulan | Rp4.182.200 | Rp5.416.667 |
  | Total bunga | Rp503.728.083 | Rp800.000.000 |

  - **Anuitas/efektif** (standar KPR bank): bunga per periode atas saldo menurun; cicilan tetap `A = P·i/(1 − (1+i)^−n)`.
  - **Flat:** bunga selalu atas pokok awal: total bunga `= P × f × t`; cicilan `= (P + bunga)/n`.
  - **Mode perbandingan flat↔anuitas adalah fitur kejujuran utama tool ini (mengikat, bukan hiasan):** untuk setiap tarif flat, tool menampilkan **ekuivalen efektifnya** (pada contoh acuan: flat 8% ≡ anuitas nominal ±11,74% per tahun, EAR ±12,40% — diselesaikan numerik/bisection). Menyajikan tarif flat seolah setara tarif efektif adalah Jebakan 2.
  - **Pembayaran ekstra:** ekstra per bulan dan/atau ekstra satu kali pada bulan ke-k → jadwal dihitung ulang, menampilkan bulan lunas baru + total bunga dihemat. Semua sebagai skenario pengguna.
  - **Suku bunga bertahap** (mis. fixed lalu floating) hanya sebagai **input skenario berlabel asumsi** — tool tidak menyebut nama bank, tidak mengklaim tarif bank mana pun, tidak memiliki dataset tarif.
  - Mode KPR: DP (uang muka) & pokok diturunkan dari harga properti; tenor bulan/tahun; biaya-biaya (provisi/admin/asuransi) hanya sebagai **input opsional pengguna** yang ditambahkan ke total biaya kredit berlabel input pengguna — tidak ada angka "standar bank" yang ditanam.
- **Interaktif (desktop) — WAJIB.** **Grafik saldo menurun + komposisi cicilan** (pokok vs bunga, stacked) yang hidup; slider pembayaran ekstra menggeser kurva secara real-time dengan delta terbaca ("lunas X bulan lebih cepat, hemat RpY"); mode flat/anuitas sebagai **segmented control ≥48px** dengan panel penjelas perbedaan yang **selalu terlihat**, bukan tooltip; tabel jadwal diringkas per tahun (buka untuk bulanan) agar 240 baris tidak membanjiri layar.
- **Mobile UX — WAJIB.** Grafik dan delta ekstra di atas kontrol; tabel tahunan dapat diperluas per tahun; semua stepper/slider punya input angka setara ≥44px.

### #138 — Margin / Markup / Discount / Break-Even Calculator

- **Tujuan.** Menghitung harga, margin, markup, diskon bertumpuk, dan titik impas untuk penjual — dengan margin dan markup **tidak pernah tertukar**, karena mencampurnya adalah kesalahan penetapan harga klasik.
- **Engine.** JS murni (sesuai tebakan master plan). Aritmetika tertutup; nilai produk tool ini ada di definisi dan jebakannya, bukan engine.
- **Semantik yang mengikat** (fixture F7).
  - **Margin** = (harga − biaya)/**harga**. **Markup** = (harga − biaya)/**biaya**. Keduanya sah; tool menampilkan **kedua angka berdampingan pada setiap mode**.
  - Fixture jebakan: biaya Rp80.000, harga Rp100.000 → laba Rp20.000 adalah **margin 20%** dan **markup 25%**. "Saya mau margin 25% lalu saya markup 25%" menghasilkan harga yang salah (Rp100.000, bukan Rp106.667) — tool membuat perbedaan ini terlihat, bukan hanya menghitung.
  - Mode balik: target margin → harga `= biaya/(1 − margin)`; target markup → harga `= biaya × (1 + markup)`; dari harga + margin → biaya maksimum.
  - **Diskon bertumpuk bersifat multiplikatif:** 20% lalu 10% = 0,8 × 0,9 = 0,72 → **efektif 28%**, bukan 30% — ditampilkan berurutan dengan langkahnya (tautan konsep ke #130, §4).
  - **Break-even:** unit BEP `= biaya tetap / (harga − biaya variabel per unit)` (contribution margin); BEP rupiah `= biaya tetap / (1 − biaya variabel/harga)`. Contribution margin negatif/nol → **BEP tidak ada**: tool menjawab itu secara eksplisit, bukan menampilkan angka negatif sebagai hasil.
- **Interaktif (desktop) — WAJIB.** **Satu kartu harga hidup**: geser biaya/harga dan kedua meter (margin & markup) bergerak bersamaan dengan penanda zona rugi; mode BEP dengan **grafik dua garis** (pendapatan vs total biaya) yang titik potongnya adalah BEP dan bergerak saat input berubah; diskon bertumpuk sebagai **tumpukan chip** yang dapat ditambah/dihapus dengan total efektif selalu terlihat.
- **Mobile UX — WAJIB.** Meter dan grafik menumpuk di atas input; chip diskon ≥44px dengan tombol hapus ≥44px; hasil utama (harga/margin/markup) terbaca tanpa scroll dari zona input.

### #139 — Freelance Hourly Rate & Project Pricing Calculator

- **Tujuan.** Menurunkan tarif per jam/hari/proyek dari target pendapatan dan waktu billable pengguna — dua arah (target → tarif, dan tarif pasar → pendapatan tersirat sebagai reality check).
- **Engine.** JS murni (sesuai tebakan master plan). **Semua parameter adalah input pengguna; nol data pajak tertanam sebagai klaim** (keputusan §7.2).
- **Metodologi yang mengikat.**
  - Kerangka: `tarif/jam = (target pendapatan tahunan + biaya operasional + cadangan pajak + cadangan non-billable) / jam billable tahunan`, dengan jam billable = hari kerja × jam/hari × **tingkat utilisasi (%)**.
  - Utilisasi adalah **slider berlabel asumsi** — riset tidak menanam "standar 50%" atau angka wajar apa pun sebagai fakta (U1); default UI adalah keputusan produk yang dinyatakan sebagai asumsi, bukan temuan.
  - Turunan: tarif harian (× jam/hari); tarif proyek = tarif × estimasi jam × (1 + buffer %); **mode balik**: dari tarif pasar → pendapatan tahunan tersirat. Reality check dua arah adalah nilai utama tool ini.
- **Pajak Indonesia — yang boleh dan tidak boleh dikatakan (mengikat, §7.2).**
  - Tool **tidak menanam tarif pajak apa pun sebagai fakta yang berlaku untuk pengguna**. Yang ada: satu input "cadangan pajak (%)" yang diisi pengguna.
  - Teks pendamping bersifat netral dan menyebut rezim **sebagai nama + rujukan peraturan, tanpa angka yang diklaim berlaku bagi pengguna**: PPh final UMKM (PP 55/2022 sebagaimana diubah PP 20/2026 — untuk usaha yang memenuhi syarat subjeknya) dan NPPN untuk pekerjaan bebas (rezimnya disebut ada; **tabel persentase NPPN per klasifikasi TIDAK ditampilkan di v1** — U3).
  - Fakta latar yang terverifikasi dan boleh dirujuk sebagai konteks umum (F8, F18): tarif final UMKM 0,5% dari peredaran bruto dengan batas Rp4,8 miliar/tahun dan bagian Rp500 juta pertama bebas bagi WP orang pribadi (PP 55/2022); PP 20/2026 mempersempit subjek fasilitas menjadi WP orang pribadi, perseroan perorangan, dan koperasi, serta menghapus batas waktu Pasal 59; penghasilan dari jasa pekerjaan bebas **dikecualikan** dari rezim final. Menanam "0,5%" sebagai preset freelancer adalah **kesalahan faktual ganda** (rezimnya dipersempit pada 2026 DAN pekerjaan bebas dikecualikan) — Jebakan 3.
  - **Penafian eksplisit wajib tampil:** "Bukan nasihat pajak — verifikasi ke DJP/konsultan pajak."
- **Interaktif (desktop) — WAJIB.** **Alur stepper satu kolom**: target pendapatan (slider + input) → hari/jam & utilisasi (slider utilisasi dengan **visual kalender tahun** yang terisi proporsional) → biaya + cadangan → tarif muncul besar; mode balik dalam tab yang sama; rincian proyek: daftar fase (nama + jam) yang dijumlahkan × tarif dengan buffer slider.
- **Mobile UX — WAJIB.** Stepper vertikal ramah ibu jari; **kartu hasil tarif sticky**; semua slider berpasangan input angka ≥44px.

### #140 — Barcode Generator (EAN-13, Code 128, UPC, ITF)

- **Tujuan.** Menghasilkan barcode 1D ritel/logistik yang **valid secara format dan dapat dipindai** — check digit benar, quiet zone ada, panjang input divalidasi — dari angka/teks yang diisi pengguna.
- **Engine.** JS, **JsBarcode 3.12.3 (MIT)**, lazy per halaman tool. Tebakan TinyGo master plan **gugur oleh probe**: boombuler/barcode v1.1.1 → wasm teroptimasi **176.851 B / 59.296 B Brotli** untuk 3 simbologi (belum termasuk `wasm_exec.js` + plumbing Worker), sedangkan JsBarcode all-format hanya **66.420 B mentah / 9.726 B Brotli** — dan pola bit kedua engine **terbukti identik** pada vektor uji (F9, F10). bwip-js ditolak (±20× ukuran untuk simbologi di luar kebutuhan, F11).
- **Kebenaran encoding — vektor uji yang mengikat** (algoritme GS1: bobot 3/1 **diangkur dari kanan**, digit tepat di kiri check digit selalu ×3; check digit = pelengkap ke kelipatan 10 berikutnya; F12).
  - **EAN-13:** badan `400638133393` → jumlah berbobot 89 → check **1** → `4006381333931`. Input 12 digit → check digit dihitung; input 13 digit → divalidasi (`...932` **ditolak tidak valid**). Contoh resmi GS1: `931234567890` → check **7**.
  - **UPC-A:** `03600029145` → check **2** → `036000291452`. UPC-A adalah GTIN-12; hubungannya dengan EAN-13 (awalan 0) dinyatakan di UI bila relevan.
  - **Code 128** (ISO/IEC 15417): check digit modulo-103 atas jumlah berbobot posisi simbol; code set A/B/C dengan set C memadatkan pasangan digit (bukti perilaku: `Hello123` = 123 modul; `12345678` murni digit = **79 modul** — set C aktif).
  - **ITF:** digit dikode **berpasangan** → panjang harus **genap** (`12345` tidak valid, `123456` valid, 63 modul). Check digit ITF **opsional** (mod-10 gaya GS1 bila dipakai). **ITF-14 adalah GTIN-14 dan wajib check digit GS1** (`1001234500001` → `10012345000017`). Desain mengikat: mode "ITF" polos tanpa check digit secara default + opsi check digit berlabel; "ITF-14" sebagai preset terpisah bila perencanaan memilihnya — **keduanya tidak dicampur diam-diam**.
- **Output & aturan tampil (mengikat).**
  - **SVG adalah output utama** (JsBarcode merender SVG native): vektor tajam untuk cetak; dapat diunduh sebagai .svg dan .png (render ke canvas pada resolusi yang dipilih pengguna, dinyatakan sebagai kebijakan tool).
  - **Quiet zone dirender sebagai bagian dari SVG** dengan pengaman minimum yang dinyatakan sebagai **kebijakan tool** (keputusan §7.4) — angka X persis per simbologi tidak diverifikasi dari teks standar berbayar (U4), jadi tool tidak mengklaim angka standarnya; mengunduh barcode tanpa quiet zone adalah Jebakan 5.
  - **Human-readable text** di bawah bar mengikuti konvensi simbologi (EAN-13: digit pertama di luar kiri; pengelompokan UPC) mengikuti perilaku default JsBarcode; font OCR-B **tidak** ditanam (lisensi/distribusi font adalah beban tanpa kebutuhan) — font monospace sistem dinyatakan sebagai pengganti.
  - **Peringatan guna wajib tampil:** generator ini membuat barcode yang valid secara format dari angka apa pun; angka GTIN resmi diterbitkan GS1 — barcode "asal nomor" tidak terdaftar dan tidak boleh diklaim sebagai identitas produk resmi.
- **Interaktif (desktop) — WAJIB.** **Pratinjau hidup per ketukan digit** dengan status validitas real-time; check digit yang dihitung ditampilkan terpisah secara visual (digit terakhir berwarna aksen + label "check digit (dihitung)"); pemilih simbologi segmented; slider lebar bar/tinggi; **mode validasi**: tempel nomor 13 digit → tool memeriksa dan **menunjuk digit yang salah** bila check digit tidak cocok.
- **Mobile UX — WAJIB.** Pemilih simbologi segmented **≥48px**; tombol unduh SVG/PNG **≥52px** di zona ibu jari; pratinjau diskalakan fit-to-width tanpa memotong quiet zone.

### #141 — Pomodoro Timer & Local Session Log

- **Tujuan.** Timer fokus/istirahat yang **tetap akurat di tab latar** dengan log sesi lokal — produktivitas tanpa akun, tanpa sinkronisasi, tanpa janji lintas perangkat.
- **Engine.** JS murni, **timer berbasis timestamp (mengikat)**: simpan `endsAt = Date.now() + durasi`; sisa = `endsAt − Date.now()` pada setiap tick. Tick (requestAnimationFrame/interval ±250ms) hanya untuk menggambar ulang, **tidak pernah untuk menghitung**. Menghitung mundur dengan decrement per `setInterval` dilarang — throttling tab latar (F17) membuatnya meleset menit-menit (Jebakan 6). Selesai saat tab di latar: terdeteksi lewat perbandingan timestamp saat tick/`visibilitychange`; bunyi + notifikasi ditembakkan saat terdeteksi.
- **Notifikasi — memakai sistem yang sudah ada (mengikat).** Preferensi opt-in `free.notif` di localStorage + bell di nav; pengiriman via `navigator.serviceWorker.ready → reg.showNotification(...)` dengan syarat `Notification.permission === 'granted'` (pola `maybeNotifyDone` di `src/lib/jobs/store.ts`, F13). Pola itu saat ini terikat objek Job bg-jobs — #141 memerlukan **hook notifikasi generik** dengan syarat yang sama (opt-in on + granted + SW ready); apakah mengekstrak fungsi bersama atau meniru polanya adalah keputusan arsitektur §3.B/§7.6. Yang tidak boleh: meminta izin notifikasi secara agresif — permintaan izin **hanya dari klik eksplisit pengguna** pada kontrol notifikasi tool, mengikuti pola opt-in situs. Isi notifikasi adalah teks sesi ("Fokus 25 menit selesai — istirahat?"), bukan klaim job file. Audio penanda: bunyi singkat via WebAudio oscillator (tanpa aset audio); dapat dimatikan.
- **Semantik sesi & log yang mengikat.**
  - Siklus klasik 25/5, istirahat panjang 15–30 setelah 4 fokus — **sebagai preset yang semua angkanya dapat diubah**, dilabeli **konvensi** (Pomodoro® adalah teknik Francesco Cirillo; 25/5 adalah konvensi awalnya), bukan "metode resmi"/standar.
  - Log: `free.pomodoro-log.v1` di localStorage (konvensi F14) — entri per sesi selesai: tanggal, durasi fokus terencana vs aktual, label tugas opsional, selesai/terinterupsi.
  - Ringkasan hari/minggu dihitung dari log (total menit fokus, jumlah sesi, streak hari) — semua dari data lokal; ekspor log .json/.md; hapus log satu klik. **Tidak ada akun, tidak ada sinkronisasi — dinyatakan**; ganti perangkat = log tidak ikut.
  - **Cakupan persistensi dinyatakan:** timer hidup selama halaman tool terbuka (tab boleh di latar). Persistensi lintas halaman dalam situs **tidak dijanjikan di v1** kecuali diimplementasikan lewat store global pada tahap perencanaan — ini keputusan cakupan, bukan fakta tak terverifikasi.
- **Interaktif (desktop) — WAJIB.** **Cincin progres raksasa yang dapat diketuk** (tap = jeda/lanjut), angka sisa besar, mode fokus/istirahat berganti warna kategori, log hari ini sebagai garis waktu vertikal di bawah timer.
- **Mobile UX — WAJIB.** Tombol primer mulai/jeda **≥56px** di zona ibu jari; preset durasi chip ≥44px; getar opsional di HP (`navigator.vibrate`) saat selesai, berlabel izin perangkat.

### #142 — Local Scratchpad / Markdown Notes

- **Tujuan.** Tangkap-cepat catatan: membuka tool berarti **langsung mengetik** — banyak catatan, autosave terus-menerus, pencarian — modelnya aplikasi notes, bukan editor dokumen. Keberadaan tool ini **bersyarat** pada perbedaan itu tetap tajam (keputusan §7.3).
- **Batas eksistensial (mengikat, §4).** Situs sudah memiliki `markdown-editor` (dokumen: satu dokumen, toolbar format, tab Raw HTML, ekspor .html, pratinjau langsung) dan `markdown-to-pdf`. #142 **bukan editor Markdown kedua**. Gravitasinya: **instant-open** (fokus otomatis, 0 klik dari buka ke mengetik), **multi-note** (daftar catatan; judul otomatis dari baris pertama; pencarian judul/isi; pin; arsip), **autosave** terus-menerus ke localStorage. Pratinjau Markdown adalah **sekunder** (toggle), bukan pusat; ekspor per catatan **.md** (+ impor .md) — bukan HTML. Toolbar format lengkap dan ekspor HTML **tidak ditambahkan** — itu milik markdown-editor. Uji batasnya dapat dilakukan di review: waktu-dari-buka-ke-mengetik = 0 klik; jumlah catatan > 1; tidak ada konsep "dokumen aktif yang harus disimpan".
- **Stack rendering & penyimpanan (mengikat).**
  - Render: **marked 18.4.0 + DOMPurify 3.5.1** (versi terpasang repo, F15) lewat jalur lazy yang sama dengan Kategori 3. Pratinjau **selalu** lewat DOMPurify — tanpa pengecualian, termasuk catatan buatan sendiri.
  - Penyimpanan: satu objek localStorage `free.scratchpad.v1` — array catatan {id, judul-turunan, isi, dibuat, diubah, pin}. Kuota praktis ±5 MB per origin diperlakukan sebagai **asumsi konservatif berlabel** (U8): teks catatan rata-rata ±2 KB → bukan batas praktis, tetapi satu tempelan raksasa bisa memakan kuota — karena itu wajib ada **indikator pemakaian storage**, penolakan simpan berpesan saat `QuotaExceededError` (ditangkap, bukan crash), dan ekspor-impor .md sebagai jalan keluar.
  - Autosave debounce ±300ms setelah ketukan terakhir + indikator "tersimpan HH:MM:SS" yang **jujur** (hanya berubah setelah tulis berhasil).
  - Privasi dinyatakan di UI: catatan tidak pernah meninggalkan perangkat; tidak ada telemetri isi; menghapus = menghapus dari localStorage saat itu juga.
- **Interaktif (desktop) — WAJIB.** Buka → kursor sudah di area tulis; daftar catatan sebagai kolom kiri di desktop; judul otomatis dari baris pertama; pencarian selalu terlihat; toggle tulis/pratinjau segmented; hitungan kata kecil di footer editor (menautkan konsep ke tool teks yang ada, tanpa menduplikasi fitur analisisnya).
- **Mobile UX — WAJIB.** Daftar catatan sebagai **sheet geser** di HP; tombol catatan baru **≥48px**; area tulis memenuhi layar dengan footer status simpan selalu terlihat; semua kontrol daftar (pin/arsip/hapus) ≥44px.

---

## 3. Arsitektur

### A. Keputusan engine: 8/8 JS — TANPA modul Wasm baru; satu tebakan TinyGo dan satu jalur pdf-lib gugur oleh bukti

Master plan menebak TinyGo hanya untuk #140 dan JS untuk tujuh tool lain. Verifikasi **membantah tebakan TinyGo itu** oleh angka probe yang dieksekusi nyata dalam riset (TinyGo 0.45.0; modul boombuler/barcode minimal untuk EAN-13 + Code 128 + ITF; artefak di `probes/barcode/` pada direktori riset, ukurannya dihitung ulang penulis spec dan cocok byte-for-byte), dan **menolak jalur pdf-lib untuk #135** oleh ukuran chunk terukur + ketidakcocokan model layout:

| Tool | Tebakan master plan | Keputusan spek | Bukti penentu |
| :--- | :--- | :--- | :--- |
| #135 Invoice & Receipt | JS | **JS (print-iframe HTML/CSS)** ✓ engine, jalur ditentukan | pdf-lib chunk repo **426.283 B / 162.713 B Brotli** (dihitung ulang dari `dist/`) dengan layout teks-per-koordinat; pola print-iframe sudah produksi di MarkdownPdfTool (F2) |
| #136 Compound Interest | JS | **JS murni** ✓ | Rumus tertutup + iterasi; fixture F4 dijalankan; tidak ada kandidat library yang dibutuhkan |
| #137 Loan Amortization | JS | **JS murni, jadwal integer rupiah** ✓ | Jadwal float 240 bulan menyisakan saldo −0,000010 (F6) → integer menutup persis secara konstruksi |
| #138 Margin/Markup/BEP | JS | **JS murni** ✓ | Aritmetika tertutup (F7); pekerjaan produknya definisi |
| #139 Freelance Rate | JS | **JS murni** ✓ | Semua parameter input pengguna; nol data pajak tertanam (F8, F18) |
| #140 Barcode Generator | TinyGo | **JS (JsBarcode 3.12.3)** ✗ DIBANTAH | Probe TinyGo 176.851 B / 59.296 B Brotli (3 simbologi, belum `wasm_exec.js`/Worker) vs JsBarcode all-format **66.420 B / 9.726 B Brotli**; pola bit kedua engine identik pada vektor uji (F9, F10); bwip-js 192.280 B Brotli ditolak (F11) |
| #141 Pomodoro Timer | JS | **JS murni (timestamp)** ✓ | Throttling tab latar terdokumentasi (F17); sistem notifikasi situs sudah ada (F13) |
| #142 Scratchpad Notes | JS | **JS (marked + DOMPurify terpasang)** ✓ | Versi terpasang terverifikasi di `package.json` (F15); jalur lazy yang sama dengan Kategori 3 |

Probe adalah **bukti biaya platform**, bukan implementasi produksi dan bukan benchmark kecepatan — tidak ada klaim latency yang dibuat atau boleh dikutip dari angka-angka ini.

**Konsekuensi arsitektur:** tidak ada biaya build Wasm, tidak ada gerbang ukuran Wasm, tidak ada `wasm_exec.js` baru. Muatan lazy per halaman tool: JsBarcode (#140) dan marked+DOMPurify (#142). CSP situs tidak berubah; tidak ada origin eksternal baru; tidak ada font yang ditanam (#140 memakai monospace sistem).

### B. Modul bersama, penyimpanan & guardrail

- **Modul keuangan bersama** (`src/lib/finance-pipeline/` — nama final di tahap perencanaan):
  - **Formatter uang** — satu-satunya jalur tampilan rupiah: `Intl.NumberFormat('id-ID', IDR)` (F16), dipakai semua tool uang kategori ini; tidak ada formatter tangan per tool.
  - **Inti jadwal integer** (#137): iterasi baris integer rupiah dengan penyesuaian cicilan terakhir; dipakai jadwal anuitas maupun flat agar keduanya sebanding baris-per-baris.
  - **Inti rumus tertutup** (#136/#138/#139): FV/anuitas/EAR, margin/markup/BEP, tarif — sebagai fungsi murni yang difixture (§3.C).
  - **Terbilang** (#135): fungsi rekursif skala tulisan tangan dengan fixture irregular; kandidat berbagi ke tool lain hanya bila ada kebutuhan nyata di perencanaan — tidak digeneralisasi di muka.
- **Jalur dokumen bersama:** #135 memakai **pola** print-iframe yang sama dengan markdown-to-pdf (bukan kodenya digabung): blob URL + iframe tersembunyi + print setelah stylesheet teraplikasi + CSS `@media print`. Instruksi dialog cetak ditulis generik (U6).
- **Hook notifikasi #141:** pola `maybeNotifyDone` (`src/lib/jobs/store.ts`) saat ini terikat objek Job. Perencanaan memutuskan satu dari dua: **mengekstrak** fungsi notifikasi generik (syarat: opt-in `free.notif` aktif + `Notification.permission === 'granted'` + `navigator.serviceWorker.ready`) yang dipakai bg-jobs dan #141, atau **meniru pola** yang sama di #141 tanpa menyentuh store job. Yang mengikat: syarat-syaratnya identik, dan permintaan izin hanya dari klik eksplisit pengguna (§7.6).
- **Penyimpanan lokal (mengikat):** kunci mengikuti konvensi `free.*.v1` (F14): `free.invoice-template.v1` (opt-in saja), `free.pomodoro-log.v1`, `free.scratchpad.v1`. Setiap tool yang menyimpan wajib: indikator pemakaian, penanganan `QuotaExceededError` berpesan (bukan crash), ekspor data, dan hapus-satu-klik. Kuota ±5 MB adalah asumsi konservatif berlabel (U8), bukan klaim per browser.
- **Komponen bersama:** pola hasil-bertiga (berhasil/sebagian/gagal dengan alasan), panel kode + tombol salin, chip preset berlabel, stepper/slider berpasangan input angka, segmented control, dan pola bottom-sheet mobile dipakai ulang lintas tool kategori ini — konsistensi kontrol adalah fitur, dan setiap komponen wajib memenuhi kontrak sentuh §1.B.6.
- **Gate ukuran:** tidak ada gate Wasm. **Aturan ukur-dari-dist (mengikat, pola kategori sebelumnya):** ukuran graf produksi final per tool diukur dari `dist/` pada tahap implementasi dan dilaporkan; angka bundle/probe di spek ini adalah bukti arah keputusan, **bukan** anggaran byte final (U1 berlaku analog untuk kategori ini: angka harness bukan chunk produksi).
- **Struktur direktori (mengikuti pola kategori lain):**
  - `src/lib/finance-pipeline/` (formatter uang, inti jadwal integer, rumus tertutup, terbilang)
  - `src/components/finance/` (kanvas invoice, grafik pertumbuhan/saldo, meter margin, cincin timer, pratinjau barcode — nama final di perencanaan)
  - Registry: 8 entri `src/content/tools/*.json` + entri `CATEGORY_INTROS` untuk "Keuangan, Bisnis & Produktivitas" (slug `keuangan-bisnis-produktivitas`).
- **Kewajiban registry (tahap perencanaan/build, mengikat):** kategori ini memerlukan **8 pasangan `TOOL_GRADIENTS` yang berbeda satu sama lain** untuk #135–#142 plus pasangan gradien kategori. **Pemeriksaan tabrakan gradien adalah kewajiban eksplisit tahap perencanaan** — preseden kehati-hatiannya nyata dari audit kategori sebelumnya: repo membawa duplikat gradien lama yang diketahui (antara lain `base64-to-image` vs `merge-pdf`; kunci kategori Matematika vs `exif-viewer`; kategori Kriptografi/Hash & Crypto vs `sha256-hash`). Perencanaan wajib memeriksa 8 pasangan baru terhadap **seluruh** pasangan yang sudah terdaftar dan melaporkan hasil pemeriksaannya; duplikat baru tidak boleh lolos diam-diam. Pasangan gradien **tidak dipilih di spek ini**.
- **Catatan urutan bangun (saran perencanaan, bukan keputusan):** riset menyarankan fondasi `finance-pipeline` (formatter + rumus murni, risiko rendah) → #138 + #136 (rumus tertutup) → #137 (jadwal + perbandingan rezim) → #139 (alur stepper) → #135 (dokumen, terbilang, jalur cetak) → #140 (barcode + vektor GS1) → #141 (timer + hook notifikasi) → #142 (scratchpad — dengan uji batas §7.3 sebagai gerbangnya sendiri) → integrasi.

### C. Strategi pengujian & quality gates (wajib lolos sebelum selesai)

- **Fixture lintas tool (wajib, dari riset):** mekanisme PPN dua lapis (#135); flat-vs-anuitas pada contoh acuan (#137); jadwal integer menutup ke 0 (#137); margin≠markup (#138); diskon bertumpuk 28% (#138); vektor check digit GS1 (#140); artefak float `0.1×100` (#136/#137 konteks); timer yang benar setelah tab latar (#141, uji simulasi timestamp).
- **Tes #135:** preset PPN: harga Rp1.000.000 non-mewah → PPN Rp110.000 (12% × 11/12); mewah → Rp120.000; terbilang fixture irregular (11 "sebelas", 100 "seratus", 1.000 "seribu", 115 "seratus lima belas", 1.000.000 "satu juta", nilai miliaran terucap penuh); nilai di luar rentang terbilang ditolak berpesan; tanpa opt-in, tidak ada penulisan localStorage (tes pada lapisan logika penyimpanan); pernyataan bukan-faktur-pajak tampil.
- **Tes #136:** EAR nominal 12% bulanan = 12,6825%; FV pokok 10 jt @8%/20 th = Rp46.609.571; FV iuran 1 jt/bln annuity-due @8%/20 th = Rp592.947.218 dengan pokok terpisah Rp240.000.000; ordinary vs annuity-due berbeda dan berlabel; return riil Fisher pada fixture.
- **Tes #137:** contoh acuan persis tabel §2 #137 (cicilan anuitas Rp4.182.200, total bunga Rp503.728.083; flat Rp5.416.667 / Rp800.000.000); jadwal integer: saldo akhir **persis 0** dan jumlah pokok baris = pokok pinjaman; ekuivalen efektif tarif flat pada fixture berada pada toleransi yang dinyatakan dari ±11,74% nominal; pembayaran ekstra mempercepat lunas dan mengurangi total bunga; tarif bertahap berlabel asumsi.
- **Tes #138:** biaya 80 rb/harga 100 rb → margin 20% DAN markup 25% tampil bersamaan; target margin 25% dari biaya 80 rb → harga Rp106.667 (bukan 100.000); diskon 20%+10% → efektif 28% dengan langkah; contribution margin ≤ 0 → jawaban "BEP tidak ada" eksplisit.
- **Tes #139:** kerangka tarif pada fixture (target + biaya + cadangan dibagi jam billable); mode balik konsisten dua arah (tarif → pendapatan tersirat → kembali); **tidak ada konstanta tarif pajak di graf modul tool** (pemeriksaan grep pada implementasi); penafian tampil.
- **Tes #140:** seluruh vektor §2 #140 (EAN-13 `400638133393→1` dan penolakan `...932`; GS1 `931234567890→7`; UPC-A `03600029145→2`; Code 128 `12345678` lebih pendek dari `Hello123` karena set C; ITF `12345` ditolak, `123456` valid; ITF-14 `1001234500001→...7`); pola modul EAN-13 cocok dengan vektor acuan; SVG unduhan memuat quiet zone.
- **Tes #141:** sisa waktu dihitung dari timestamp (uji dengan jam yang dimajukan secara simulasi — sisa tetap benar tanpa bergantung jumlah tick); log menulis/membaca `free.pomodoro-log.v1`; notifikasi hanya dicoba bila opt-in + granted (uji pada lapisan syarat); preset dapat diubah semua angkanya.
- **Tes #142:** autosave menulis `free.scratchpad.v1` dan indikator simpan hanya berubah setelah tulis berhasil; `QuotaExceededError` tertangkap sebagai pesan, bukan crash; pratinjau selalu melewati DOMPurify (fixture payload XSS pada catatan menjadi inert); multi-note + judul-dari-baris-pertama + pencarian bekerja; ekspor/impor .md round-trip.
- **Build hijau** (`npm run build`) dan **CDP smoke lewat jalur UI asli per tool**: 0 *console error*, 0 *external request*, beranda 0-Wasm dan 0 chunk kategori ini.
- **Gerbang interaktif & mobile (khusus kategori ini, mengikat):** untuk setiap tool, screenshot review wajib menyertakan **keadaan terisi/berinteraksi** (bukan hanya halaman kosong) pada lebar mobile 390px **dan** desktop; audit `tests/responsive-audit.mjs` = 0 meluber pada 390px termasuk keadaan terisi; dan pemeriksaan manual bahwa setiap permukaan drag memiliki alternatif non-drag yang berfungsi serta semua handle/aksi memenuhi kontrak sentuh §1.B.6 (primer dokumen/timer ≥52–56px sebagaimana dirinci per tool). Tool yang hanya lulus sebagai form statis **tidak** memenuhi Definition of Done kategori ini (§1.B.5–6).

---

## 4. Resolusi Overlap dengan Tool yang Sudah Live

Prinsipnya sama dengan kategori sebelumnya: tool yang sudah live tidak diduplikasi; tool Kategori 10 melakukan hal yang **berbeda**, dan halaman-halamannya saling menautkan. Semua tool pembanding di bawah diperiksa dari registry repo (`src/content/tools/*.json`) pada tahap riset.

### A. #138 vs #130 Percentage Calculator (live, Kategori 9)

Persen dasar (X% dari Y, perubahan %, poin-vs-relatif) adalah rumah #130 — #138 **menautkan**, tidak membangun ulang mode-mode itu. #138 adalah persen **dalam konteks harga/biaya**: margin, markup, diskon dagang bertumpuk, dan titik impas. Sebaliknya #130 tidak menghitung margin/markup/BEP. Tautan silang dua arah dari mode yang beririsan konsep (diskon bertumpuk #138 ↔ persen bertingkat #130).

### B. #135 vs #21–35 PDF Tools dan markdown-to-pdf (live)

Tool PDF yang ada **memanipulasi PDF yang sudah ada** (merge/split/rotate/dll.) lewat pdf-lib/pdfjs. #135 **menciptakan** dokumen bisnis dari data terstruktur lewat jalur cetak — tidak ada tumpang tindih fungsi, dan pdf-lib tidak dipakai di #135 (§3.A). Dengan `markdown-to-pdf`, #135 berbagi **pola** print-iframe, bukan fitur: markdown-to-pdf mengubah Markdown pengguna menjadi PDF; #135 menghasilkan invoice dari formulir terstruktur.

### C. #142 vs markdown-editor (live) — batas eksistensial

`markdown-editor` adalah **editor dokumen** Markdown: satu dokumen, orientasi hasil (HTML/PDF), toolbar format, tab Raw HTML, salin HTML, unduh .html, sanitasi DOMPurify (F15). #142 adalah **tangkap-cepat**: instant-open, multi-note, autosave (rincian mengikat di §2 #142 dan gerbang keputusan §7.3). Toolbar format lengkap & ekspor HTML tetap milik markdown-editor; #142 tidak menambahkannya. `markdown-table-generator` tetap rumah tabel Markdown; #142 tidak membuat tabel.

### D. #141 vs #115 Unix Timestamp dan #116 Timezone Converter (live, Kategori 8)

#115 mengonversi **instant/epoch** ↔ tanggal-waktu; #116 memetakan **wall-clock antar zona**. #141 adalah **timer sesi lokal** — tidak ada konversi waktu sama sekali; satu-satunya irisan adalah jam dinding untuk cap waktu log, yang bukan fitur konversi. #141 tidak menampilkan epoch dan tidak memilih zona waktu.

### E. #139 vs #138 (di dalam kategori sendiri) dan #70 (disiplin penyimpanan rahasia)

#138 menghitung harga dari biaya/margin untuk barang/jasa umum; #139 menghitung tarif dari target pendapatan & waktu (inputnya manusia, bukan produk). Mode "harga proyek" #139 memakai tarif keluarannya sendiri, bukan mode #138. Terpisah dari itu: **disiplin penyimpanan meniru kehati-hatian #70** (Password Generator) — data sensitif tidak disimpan diam-diam; di kategori ini itu berarti default tanpa-penyimpanan di #135 dan opt-in eksplisit untuk semua penulisan lokal (§1.B.4). #139 tidak menyimpan tarif/klien pengguna di luar sesi kecuali pola opt-in yang sama diputuskan di perencanaan.

### F. Batas tambahan yang dijaga riset

- **#140 vs #97 QR Code Scanner / generator QR Kategori 6:** QR adalah simbologi 2D yang sudah punya rumahnya; #140 murni barcode 1D ritel/logistik (EAN/UPC/Code 128/ITF). **QR tidak ditambahkan ke #140.**
- **#136/#137 vs #125 Scientific Calculator:** ekspresi umum tetap di #125; #136/#137 adalah model finansial khusus dengan jadwal/grafik — tidak menanam parser ekspresi.

---

## 5. Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada korpus lama rentan melakukan kesalahan pada titik-titik berikut. Semua poin ini berstatus **wajib dipatuhi**; faktanya menelusur ke register terverifikasi §6.A. Jebakan-jebakan ini dibawa dari register jebakan laporan riset (§12 laporan), masing-masing dengan putusan spek yang mengikatnya.

### Jebakan 1: PPN disebut sebagai satu angka

"PPN 11%" dan "PPN 12%" sama-sama salah bila berdiri sendiri. Yang benar adalah mekanisme PMK 131/2024: tarif 12% × DPP nilai lain 11/12 (efektif 11%, non-mewah) vs 12% × DPP harga penuh (mewah) (F1). Putusan spek: tarif adalah input pengguna dengan preset berlabel sumber (§7.1), dan invoice komersial tidak pernah disebut faktur pajak.

### Jebakan 2: Tarif flat disajikan seolah tarif efektif

Pada contoh terverifikasi riset ini, flat 8% ≡ efektif ±12,40% EAR dan bunga totalnya Rp800 jt vs Rp503,7 jt anuitas (F5). Tool yang hanya menghitung cicilan flat tanpa ekuivalen efektifnya sedang menyesatkan penggunanya dengan angka yang benar secara aritmetika. Putusan spek: mode perbandingan flat↔anuitas dengan ekuivalen efektif adalah fitur wajib #137 (§2 #137).

### Jebakan 3: Preset pajak freelancer 0,5%

Salah ganda di 2026: rezim PPh final UMKM dipersempit PP 20/2026 (subjek kini WP orang pribadi, perseroan perorangan, koperasi) **dan** penghasilan jasa pekerjaan bebas memang dikecualikan dari rezim final itu (F8, F18). Freelancer profesional pada umumnya justru tidak memakai 0,5%. Putusan spek: #139 menanam **nol** parameter pajak — cadangan pajak adalah input pengguna + penafian bukan-nasihat-pajak (§7.2).

### Jebakan 4: Terbilang diambil dari library npm tanpa fixture

Paket `terbilang` 0.0.3 menghasilkan "satu ribu" untuk 1.000 (baku: "seribu") dan menyerah di ≥10⁹ (F3) — persis pada rentang nilai invoice yang normal. Putusan spek: terbilang ditulis tangan dan dikunci fixture irregular (§2 #135, §3.C).

### Jebakan 5: Barcode "yang penting gambarnya keluar"

Tanpa check digit GS1 yang benar (bobot 3/1 diangkur dari kanan), tanpa quiet zone yang dirender, dan tanpa validasi panjang ITF (harus genap), outputnya adalah gambar yang tidak dapat dipindai (F12). Putusan spek: vektor GS1 di §2 #140 adalah **gerbang uji**, bukan dokumentasi; quiet zone adalah bagian dari SVG unduhan dengan minimum kebijakan tool yang dinyatakan (§7.4).

### Jebakan 6: Timer dihitung dengan decrement interval

`setInterval` yang mengurangi 1 per tick akan salah menit-menit di tab latar karena throttling browser (F17). Putusan spek: timer #141 berbasis timestamp (`endsAt − Date.now()`); tick hanya menggambar (§2 #141).

### Jebakan 7: Editor Markdown kedua

#142 yang kehilangan instant-open + multi-note + autosave sebagai pusat gravitasinya adalah duplikasi `markdown-editor` (F15). Putusan spek: batas §2 #142/§4.C dapat diuji dan wajib diuji di review; bila perbedaan tidak dapat dijaga tajam, #142 tidak dibangun sebagai editor (§7.3).

### Jebakan 8: Jadwal amortisasi diakumulasi float

Jadwal float 240 bulan menyisakan saldo −0,000010 (F6) — dokumen yang meniru jadwal bank tidak boleh "hampir nol". Putusan spek: jadwal #137 integer rupiah per baris, cicilan terakhir menyerap selisih, menutup persis ke 0 (§2 #137).

### Jebakan 9: Margin disebut markup (atau sebaliknya)

Biaya 80 rb/harga 100 rb adalah margin 20% **dan** markup 25% (F7) — satu laba, dua penyebut. Tool yang menampilkan satu angka tanpa nama penyebutnya, atau menghitung target margin dengan rumus markup, menghasilkan harga yang salah dengan percaya diri. Putusan spek: kedua angka tampil berdampingan berlabel pada setiap mode #138.

### Jebakan 10: Angka finansial ditanam sebagai "fakta berlaku"

Tarif bank "standar", return pasar "rata-rata", utilisasi freelancer "yang wajar", persentase NPPN per klasifikasi — semuanya adalah klaim bertanggal dan bersyarat yang tidak diverifikasi kategori ini (U1, U3, U7). Putusan spek: semuanya adalah **input pengguna berlabel asumsi** atau tidak tampil sama sekali; yang boleh disebut adalah nama rezim + rujukan peraturannya (§2 #136, #137, #139).

---

## 6. Lampiran Verifikasi

### A. Metode & register fakta terverifikasi

Seluruh klaim di dokumen ini menelusur ke laporan riset `research_notes/kategori-10-keuangan-bisnis-produktivitas-20261209/report.md`, diverifikasi **9 Desember 2026** dengan metode: (P) probe/pengukuran lokal sesi riset; (R) registry npm via `npm view`; (D) dokumentasi/teks resmi penerbit/standar/regulasi; (W) sumber web yang dibaca pada sesi riset; (N) verifikasi perilaku Node v24 lokal; (K) kode repo yang dibaca. Penulis spec **mengecek ulang secara independen**: teks resmi PMK 131/2024 di JDIH Kemenkeu (Pasal 2–3 + abstrak Pasal 4), PP 20/2026 di JDIH BPK (metadata + matriks perbandingan resmi) dan publikasi resmi Kemenkeu, versi+lisensi JsBarcode via `npm view`, ukuran mentah + Brotli artefak probe TinyGo + bundle JsBarcode/bwip-js dari berkasnya, chunk pdf-lib dari `dist/` repo, dan fakta repo (package.json, pola print-iframe, sistem notifikasi) — **semua cocok dengan laporan**, dengan satu penambahan: F18 (penutupan U2).

| # | Fakta | Sumber primer |
| :--- | :--- | :--- |
| F1 | PMK 131/2024 (JDIH Kemenkeu): tarif PPN 12% sejak 1 Jan 2025; non-mewah memakai DPP nilai lain 11/12 × harga → efektif 11%; mewah memakai DPP harga penuh → 12%; PKP dengan DPP nilai lain/besaran tertentu dari aturan lain dikecualikan dari mekanisme Pasal 3 (Pasal 4) | jdih.kemenkeu.go.id — teks peraturan + abstrak resmi (dikonfirmasi ulang penulis spec dari teks Pasal 2 ayat (2) dan Pasal 3) |
| F2 | pdf-lib chunk repo saat ini 426.283 B mentah / 162.713 B Brotli (diukur dari dist), di-import dinamis oleh komponen tool PDF; pola print-iframe produksi ada di MarkdownPdfTool.astro (blob URL + iframe 1px + print setelah load + `@media print`) | Pengukuran `dist/` repo (dihitung ulang penulis spec: chunk `pdflib-engine`) + kode repo |
| F3 | npm `terbilang` 0.0.3 (MIT) cacat untuk invoice: `1000 → "satu ribu"` (baku "seribu"), ≥10⁹ tidak diimplementasikan. Diuji langsung dari paket terpasang | Paket `jsprobe/node_modules/terbilang` dijalankan sesi riset |
| F4 | EAR nominal 12% bulanan = 12,6825%; FV pokok 10 jt @8%/20 th = Rp46.609.571; FV iuran 1 jt/bln annuity-due @8%/20 th = Rp592.947.218 | Dihitung & dicetak dalam riset |
| F5 | Contoh Rp500 jt/240 bln: anuitas 8% → cicilan Rp4.182.200, total bunga Rp503.728.083; flat 8% → cicilan Rp5.416.667, total bunga Rp800.000.000; tarif flat 8% ≡ anuitas nominal ±11,74% (EAR ±12,40%) via bisection | Dijalankan dalam riset |
| F6 | Jadwal float 240 bulan menyisakan saldo −0,000010; `0.1×100 = 9.99999999999998` | Dijalankan dalam riset |
| F7 | Margin vs markup: biaya 80 rb/harga 100 rb = margin 20%, markup 25%; diskon 20%+10% = efektif 28% | Aritmetika tertutup, dijalankan |
| F8 | PPh final UMKM 0,5%: PP 55/2022 (tarif, batas Rp4,8 M, Rp500 jt pertama bebas bagi OP); PP 20/2026 mempersempit peserta; jasa pekerjaan bebas dikecualikan dari rezim final | PP 55/2022 + penerbit pajak independen yang konsisten pada tahap riset; rincian PP 20/2026 kini terverifikasi resmi — lihat F18 |
| F9 | boombuler/barcode: MIT; repo menanam pseudo-version 2019 secara transitif via pquerna/otp (wasm/go.sum); rilis tag v1.1.1 tersedia. Probe TinyGo (ean+code128+twooffive): mentah 183.568 B → wasm-opt **176.851 B / 59.296 B Brotli** | Probe lokal (dihitung ulang penulis spec dari `probes/barcode/probe-*.wasm`) |
| F10 | JsBarcode 3.12.3 MIT (npm terverifikasi): all-format 66.420 B / 9.726 B Brotli; lolos vektor GS1 riset (EAN-13 check digit dihitung & divalidasi, UPC-A, ITF14, ITF ganjil ditolak, Code 128 set C memadatkan digit: 79 vs 123 modul). Pola modul EAN-13 & ITF **identik** dengan boombuler | `npm view jsbarcode` (dicek ulang penulis spec: 3.12.3, MIT) + paket terpasang dihitung ulang |
| F11 | bwip-js 4.11.4 MIT: min 1.112.458 B / 192.280 B Brotli; BWIPP murni 2.101.285 B / 256.098 B Brotli | Paket terpasang (dihitung ulang penulis spec) |
| F12 | Algoritme check digit GS1: bobot 3/1 diangkur dari kanan; vektor `400638133393→1` (jumlah 89) dan contoh GS1 `931234567890→7`. Code 128: check mod-103, set A/B/C (ISO/IEC 15417). ITF: pasangan digit → panjang genap; check digit opsional (ITF-14 wajib, gaya GS1) | GS1 General Specifications §7.9 sebagaimana dijalankan pada vektor riset |
| F13 | Sistem notifikasi situs ada & opt-in: `free.notif` + bell nav; pengiriman via Service Worker `showNotification` dengan syarat permission granted (src/lib/jobs/store.ts, `maybeNotifyDone`) — saat ini terikat objek Job | Kode repo (dicek ulang penulis spec) |
| F14 | Konvensi storage situs: kunci `free.*` berversi (`free.asvs-checklist.v1` preseden data per-tool; `free.recent`, `free.pinned`, `free.theme`) | Kode repo |
| F15 | markdown-editor live = editor dokumen Markdown (GFM, toolbar, ekspor .html, DOMPurify) — registry `src/content/tools/markdown-editor.json`. marked ^18.4.0 + dompurify ^3.5.1 terpasang (package.json) — di atas versi perbaikan CVE yang tercatat proyek (3.4.18/3.5.0) | Registry + `package.json` (dicek ulang penulis spec) |
| F16 | `Intl.NumberFormat('id-ID', currency IDR)` memformat `Rp 1.234.568` untuk 1234567.89 | Node 24, dijalankan |
| F17 | Throttling timer tab latar adalah perilaku browser terdokumentasi (MDN/Chrome Intensive Throttling) → timer wajib berbasis timestamp, bukan decrement interval | Dokumentasi MDN/Chrome |
| F18 | **PP 20 Tahun 2026** tentang Perubahan atas PP 55 Tahun 2022: ditetapkan, diundangkan, dan berlaku **22 April 2026** (LN 2026 No. 43, TLN 7173). Isi perubahan yang terkonfirmasi dari matriks perbandingan resmi: menyisipkan Pasal 20A, mengubah Pasal 56, 57, dan 58, serta **menghapus Pasal 59** (jangka waktu pengenaan PPh final); subjek fasilitas PPh final 0,5% adalah **WP orang pribadi, WP badan berbentuk perseroan perorangan yang didirikan oleh 1 orang, dan koperasi**, dengan peredaran bruto ≤ Rp4.800.000.000 dalam 1 Tahun Pajak — CV/firma/PT biasa/BUMDes tidak lagi termasuk subjek (pengguna baru tidak dapat memakai; transisi berlaku bagi pemakai lama); tarif 0,5% dipertahankan; penghasilan dari jasa pekerjaan bebas ditegaskan tidak memakai rezim final | **JDIH BPK** (peraturan.bpk.go.id — metadata peraturan + matriks perbandingan resmi PP 55/2022 × PP 20/2026) dan publikasi resmi Kemenkeu (opini.kemenkeu.go.id) — diverifikasi penulis spec 9 Des 2026; menutup U2 (lihat §6.B) |

### B. Daftar UNVERIFIED (tidak boleh dikutip sebagai fakta)

Delapan butir berikut dibawa dari register UNVERIFIED laporan riset (U1–U8). **U2 tertutup** oleh verifikasi penulis spec (F18); tujuh butir sisanya (U1, U3–U8) dibawa **utuh** — tidak satu pun boleh dipromosikan menjadi klaim desain, angka UI, atau teks pemasaran tanpa verifikasi tersendiri yang tercatat.

| # | Item | Mengapa belum terbukti | Tindakan aman |
| :--- | :--- | :--- | :--- |
| U1 | Angka utilisasi/jam billable "yang wajar" untuk freelancer Indonesia — tidak ada sumber otoritatif | Tidak ada sumber yang dapat ditunjuk riset | Utilisasi adalah slider asumsi berlabel; riset tidak memberi default yang diklaim faktual (default UI adalah keputusan produk tahap perencanaan, dinyatakan sebagai asumsi) (§2 #139) |
| ~~U2~~ | ~~Teks resmi PP 20/2026 belum dibuka baris-per-baris dalam riset~~ | — | **TERTUTUP oleh penulis spec (9 Des 2026):** PP 20/2026 terkonfirmasi dari sumber resmi JDIH BPK (metadata: ditetapkan/diundangkan/berlaku 22 April 2026, LN 2026 No. 43, TLN 7173) beserta matriks perbandingan resminya (Pasal 20A disisipkan; Pasal 56/57/58 diubah; Pasal 59 dihapus; subjek = WP OP, perseroan perorangan, koperasi; batas Rp4,8 M) dan publikasi resmi Kemenkeu — menjadi **F18**. Catatan kejujuran: verifikasi dilakukan pada metadata + matriks perbandingan + publikasi resmi, bukan pembacaan PDF pasal-per-pasal; rincian mikro transisi (mis. tahun persis berakhirnya transisi per bentuk badan) tidak dikutip di spek ini. Desain #139 kebal terhadap sisanya: tidak ada tarif yang ditanam (§7.2) |
| U3 | Persentase NPPN per klasifikasi pekerjaan bebas (peraturan DJP tentang norma penghitungan) tidak diverifikasi per-KLU dalam riset ini | Tidak ada pembacaan peraturan DJP per klasifikasi | #139 v1 tidak menampilkan tabel NPPN; hanya menyebut rezimnya ada (§2 #139) |
| U4 | Quiet zone minimum per simbologi dalam satuan X yang persis (EAN/UPC/ITF/Code 128) dikutip dari konvensi GS1/ISO tanpa membuka teks standar berbayar ISO dalam riset ini | Teks standar ISO berbayar tidak dibuka | Implementasi mengikuti default JsBarcode + margin aman yang dinyatakan sebagai **kebijakan tool**, bukan klaim standar (§7.4) |
| U5 | Apakah JsBarcode 3.12.3 adalah rilis terakhir & status pemeliharaan upstream per Des 2026 — versi terverifikasi dari registry, tanggal rilis terakhir tidak diperiksa | Tanggal rilis/status upstream tidak diperiksa | Tidak memengaruhi putusan (paket di-vendor lewat npm pin seperti dependensi lain) |
| U6 | Perilaku dialog "Save as PDF" (nama berkas default, header/footer) berbeda antar browser & versi — tidak diuji per browser dalam riset ini | Tidak ada uji per browser | Instruksi UI ditulis generik (§2 #135) |
| U7 | Dataset inflasi/return pasar Indonesia yang layak beku (sumber, lisensi, pemutakhiran) untuk #136 — belum diriset | Belum ada riset dataset | v1 tanpa dataset, sesuai §3 laporan (§7.5) |
| U8 | Batas kuota localStorage persis per browser (Chrome/Firefox/Safari/Android WebView) tidak diukur satu-satu | Tidak ada pengukuran per browser | Desain memakai ±5 MB sebagai asumsi konservatif berlabel + penanganan `QuotaExceededError` (§2 #141, #142) |

---

## 7. Keputusan Pemilik (diadopsi sebagai keputusan kerja)

Butir-butir berikut berasal dari rekomendasi laporan riset. Mengikuti pola proyek yang berlaku, semuanya **diadopsi sebagai keputusan kerja** — berlaku untuk perencanaan dan implementasi sampai pemilik (Aris) mengarahkannya lain. Setiap keputusan mencatat rasionalnya agar dapat diarahkan ulang dengan informasi penuh.

### 7.1 Preset PPN #135: tarif input pengguna, preset berlabel sumber, dan pernyataan bukan-faktur-pajak

**Keputusan:** Tarif pajak di #135 adalah **input pengguna**. Default UI menawarkan tepat tiga preset berlabel sumber — "PPN efektif 11% (DPP nilai lain, PMK 131/2024 — non-mewah)", "PPN 12% (barang mewah)", "0% / non-PKP" — dan pengguna dapat mengetik tarif apa pun. Pernyataan "**invoice komersial ≠ faktur pajak** (faktur pajak sah diterbitkan lewat e-Faktur DJP)" tampil di halaman tool dan/atau dokumen. Tool tidak pernah mengklaim menentukan status pajak pengguna. **Rasional:** mekanisme yang benar adalah dua lapis (F1); satu angka yang ditanam pasti salah untuk salah satu kelas barang, dan dokumen yang disalahartikan sebagai faktur pajak adalah risiko nyata bagi pengguna.

### 7.2 Pajak #139: nol parameter tertanam — cadangan adalah input pengguna + penafian

**Keputusan:** #139 menanam **nol** parameter pajak: tidak ada preset 0,5%, tidak ada tabel NPPN (U3), tidak ada angka rezim yang diklaim berlaku bagi pengguna. Yang ada: input "cadangan pajak (%)" yang diisi pengguna, teks pendamping netral yang menyebut rezim yang *mungkin* relevan **sebagai nama + rujukan peraturan** (PPh final UMKM per PP 55/2022 jo. PP 20/2026 untuk usaha yang memenuhi syarat subjeknya — F8, F18; NPPN untuk pekerjaan bebas), dan penafian eksplisit "bukan nasihat pajak — verifikasi ke DJP/konsultan". **Rasional:** preset 0,5% untuk freelancer salah ganda di 2026 (Jebakan 3); desain ini kebal terhadap perubahan rezim berikutnya karena tidak ada klaim yang bisa basi.

### 7.3 #142 dibangun hanya bila perbedaan quick-capture dapat dijaga tajam

**Keputusan:** #142 **dibangun bersyarat**: instant-open (0 klik ke mengetik, fokus otomatis), multi-note dengan autosave sebagai pusat gravitasi, dan pratinjau sebagai fitur sekunder adalah **syarat keberadaan** tool ini, dapat diuji di review dengan tiga uji §2 #142. Bila pada tahap perencanaan/implementasi perbedaan terhadap `markdown-editor` tidak dapat dijaga tajam (mis. gravitasinya bergeser menjadi toolbar + ekspor), rekomendasi yang berlaku adalah **jangan bangun #142 sebagai editor** — tunda atau batalkan daripada menduplikasi tool live. **Rasional:** situs tidak membutuhkan editor Markdown kedua (F15); yang bernilai adalah perilaku notes-app yang tidak dimiliki tool mana pun saat ini.

### 7.4 Quiet zone #140: default JsBarcode + margin aman sebagai kebijakan tool berlabel

**Keputusan:** Quiet zone #140 mengikuti **default JsBarcode ditambah margin aman**, dan dinyatakan di UI/dokumen tool sebagai **kebijakan tool** ("margin putih pengaman disertakan pada setiap unduhan") — **bukan** sebagai klaim angka standar GS1/ISO, karena angka X persis per simbologi tidak diverifikasi dari teks standar berbayar (U4). Quiet zone tidak dapat dimatikan pengguna di v1; slider lebar/tinggi bar tidak boleh memakannya. **Rasional:** barcode tanpa quiet zone tidak dapat dipindai (Jebakan 5); melabeli margin sebagai kebijakan menjaga tool tetap jujur tentang apa yang ia ketahui.

### 7.5 #136 v1 tanpa dataset pasar

**Keputusan:** #136 v1 **tidak memiliki dataset** inflasi/return pasar Indonesia — tidak ada angka "rata-rata IHSG", tidak ada deret inflasi tertanam. Inflasi dan return adalah input asumsi pengguna, dilabeli sebagai asumsi pada judul hasil. **Rasional:** dataset yang layak beku (sumber, lisensi, pemutakhiran) belum diriset (U7); mengklaim rata-rata pasar tanpa dataset beku bersumber adalah pelanggaran disiplin kategori ini. Dataset masa depan memerlukan riset tersendiri sebelum menjadi fitur.

### 7.6 Hook notifikasi #141: syarat identik, bentuk berbagi diputuskan di perencanaan

**Keputusan:** #141 memakai sistem notifikasi situs yang sudah ada dengan syarat yang **identik** dengan bg-jobs (opt-in `free.notif` aktif + permission granted + Service Worker ready), dan permintaan izin hanya dari klik eksplisit pengguna. Apakah implementasinya mengekstrak fungsi generik bersama dari `src/lib/jobs/store.ts` atau meniru polanya di #141 adalah keputusan perencanaan — yang tidak boleh berubah adalah syarat dan perilaku opt-in-nya (F13). **Rasional:** dua jalur notifikasi dengan syarat berbeda akan membingungkan pengguna dan menggerus kepercayaan pada bell nav yang sudah ada.

### 7.7 Jadwal #137 integer rupiah dan perbandingan rezim sebagai fitur wajib

**Keputusan:** Jadwal amortisasi #137 dihitung **integer rupiah** per baris dengan cicilan terakhir menyerap selisih (menutup persis ke 0), dan **mode perbandingan flat↔anuitas dengan ekuivalen efektif tarif flat adalah fitur wajib v1**, bukan tambahan opsional. **Rasional:** kedua keputusan ini adalah kesimpulan berbasis bukti terkuat kategori ini (F5, F6); menjadikannya opsional berarti membiarkan jebakan konsumen utama domain ini tetap hidup di tool yang mengaku menghitungnya.

