# Rencana Kategori 10 — Keuangan, Bisnis & Produktivitas (Tool #135–#142)

Sumber konsep: `docs/concepts/kategori-10/spec.md` (spesifikasi
produksi Kategori 10, **ditulis oleh Muse** 2026-12-09 — bukan
hasil filing unggahan pemilik; commit `7a04ceb`). Dokumen itu
adalah Single Source of Truth untuk mekanisme PPN PMK 131/2024,
rezim flat vs anuitas, jadwal integer rupiah, definisi
margin/markup, disiplin pajak #139, vektor GS1 #140, timer
timestamp #141, batas eksistensial #142, 10 jebakan
anti-halusinasi, arsitektur 8/8 JS tanpa modul Wasm baru, modul
bersama, dan resolusi overlap. File ini hanya mencatat DELTA
adaptasi ke sistem free-toolkits — dan keputusan adopsi atas
§7 konsep (yang diminta pemilik dengan perintah "kerjakan",
2026-12-09, mengikuti preseden Kategori 4, 5, 6, 7, 8, dan 9).

## Status verifikasi (2026-12-09 — dilakukan penulis konsep)

Seperti Kategori 4–9, konsep Kategori 10 **sudah lahir
terverifikasi**: setiap klaim versi, lisensi, dan regulasi
dibuktikan penulis konsep terhadap sumber primer (teks resmi
PMK 131/2024 di JDIH Kemenkeu, PP 20/2026 di JDIH BPK beserta
matriks perbandingan resminya, `npm view` JsBarcode, isi paket
aktual) — plus **satu probe build TinyGo→Wasm yang dieksekusi
nyata** (boombuler/barcode), bundle JS pembanding yang diukur
mentah + Brotli, dan **simulasi numerik yang dijalankan**
(jadwal float vs integer, flat vs anuitas via bisection,
fixture rumus tertutup). Penulis spec kemudian **mengecek
ulang secara independen**: teks Pasal 2–3 PMK 131/2024,
metadata + matriks PP 20/2026, versi + lisensi JsBarcode,
ukuran mentah + Brotli artefak probe + bundle JsBarcode/
bwip-js, chunk pdf-lib dari `dist/` repo, dan fakta repo
(`package.json`, pola print-iframe, sistem notifikasi) —
**semua cocok dengan laporan riset**, dengan satu penambahan:
F18 (penutupan U2). Perencanaan ini TIDAK mengulang verifikasi
itu; tugasnya adalah mencatat hasilnya sebagai keputusan dan
meneruskan item yang masih UNVERIFIED ke sprint yang tepat.

### Dependensi: tepat SATU paket eksternal baru di v1

| Paket | Versi | Dipakai oleh | Catatan |
| :--- | :--- | :--- | :--- |
| `jsbarcode` | **3.12.3 — PIN EKSAK** (tanpa `^`) | #140 (lazy per halaman tool) | MIT (F10 konsep). Pin eksak disengaja: kebenaran encoding adalah gerbang uji kategori ini; versi tidak boleh melayang oleh `npm update`. Ditambahkan pada **FIN-5**, bukan sebelumnya |
| `marked` + `dompurify` | `^18.4.0` / `^3.5.1` — **sudah terpasang** | #142 lewat `src/lib/dev-pipeline/markdown-client.ts` yang sudah ada | Bukan dependensi baru; jalur lazy yang sama dengan Kategori 3 (F15 konsep) |

**Terverifikasi tapi TIDAK dipakai** (jangan diimpor tanpa
alasan):

| Pustaka / jalur | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| TinyGo + `boombuler/barcode` untuk #140 | v1.1.1 (MIT); probe repo | **Gugur oleh probe**: 176.851 B / 59.296 B Brotli (3 simbologi, belum `wasm_exec.js` + plumbing Worker) untuk pola bit yang **terbukti identik** dengan JsBarcode (F9, F10 konsep) |
| `bwip-js` | 4.11.4 (MIT) | **Ditolak untuk v1**: 1.112.458 B / 192.280 B Brotli (±20× JsBarcode) untuk ratusan simbologi di luar kebutuhan 4 simbologi v1 (F11 konsep). Jalan bila simbologi eksotis suatu hari dibutuhkan |
| `pdf-lib` untuk #135 | chunk repo 426.283 B / 162.713 B Brotli | **Ditolak untuk pembuatan dokumen** (delta 10-05): layout teks-per-koordinat; tetap rumah operasi halaman PDF (#21–35) |
| npm `terbilang` | 0.0.3 (MIT) | **BAN — cacat terbukti**: `1000 → "satu ribu"` (baku "seribu"), ≥10⁹ tidak diimplementasikan (F3 konsep). Terbilang ditulis tangan (delta 10-08) |

### Bukti ukuran probe (konsep §3.A — bukti keputusan arsitektur)

| Jalur | Terukur | Putusan |
| :--- | ---: | :--- |
| TinyGo boombuler/barcode (EAN-13 + Code 128 + ITF) | mentah 183.568 B → wasm-opt **176.851 B / 59.296 B Brotli** | Gugur — belum termasuk `wasm_exec.js` + Worker |
| JsBarcode 3.12.3 all-format | **66.420 B / 9.726 B Brotli** (per-simbologi mentah: ean-upc 34.715 B, code128 27.899 B, itf 20.967 B) | **Dipakai** — pola modul identik dengan boombuler pada vektor uji |
| bwip-js min | 1.112.458 B / 192.280 B Brotli | Ditolak v1 |
| pdf-lib chunk repo (`pdflib-engine`, dari `dist/`) | 426.283 B / 162.713 B Brotli | Ditolak untuk #135 |

Probe adalah **bukti biaya platform**, bukan implementasi
produksi dan bukan benchmark kecepatan — tidak ada klaim
latency yang boleh dikutip dari angka-angka ini.

### TIDAK TERVERIFIKASI (dari konsep §6.B — jangan dikutip sebagai fakta)

- **U1** Angka utilisasi/jam billable "yang wajar" untuk
  freelancer Indonesia — tidak ada sumber otoritatif.
  **Terpecahkan sebagian sebagai keputusan produk** (delta
  10-11): default slider utilisasi dipilih perencanaan dan
  **dinyatakan sebagai asumsi awal produk di UI**, bukan
  temuan. U1 tetap UNVERIFIED sebagai fakta — tidak ada angka
  utilisasi yang boleh diklaim "wajar/standar" di UI, deskripsi
  tool, maupun commit.
- **U2 — TERTUTUP oleh penulis spec** (F18 konsep): PP 20/2026
  terkonfirmasi dari JDIH BPK (metadata + matriks perbandingan
  resmi) + publikasi Kemenkeu. Catatan kejujuran yang ikut:
  verifikasi bertumpu pada metadata + matriks + publikasi,
  bukan pembacaan PDF pasal-per-pasal; rincian mikro transisi
  tidak dikutip di mana pun di kategori ini.
- **U3** Persentase NPPN per klasifikasi pekerjaan bebas tidak
  diverifikasi per-KLU. **Mengikat:** #139 v1 TIDAK
  menampilkan tabel NPPN; rezim hanya disebut sebagai nama +
  rujukan (delta 10-11).
- **U4** Quiet zone minimum per simbologi dalam satuan X
  persis — teks standar ISO berbayar tidak dibuka.
  **Keputusan §7.4 konsep diadopsi** (delta 10-12): default
  JsBarcode + margin aman, dilabeli **kebijakan tool**, bukan
  klaim angka standar.
- **U5** Status pemeliharaan upstream JsBarcode 3.12.3 per
  Des 2026 tidak diperiksa. Tidak memengaruhi putusan (pin
  eksak lewat npm seperti dependensi lain).
- **U6** Perilaku dialog "Save as PDF" per browser tidak
  diuji. **Mengikat:** instruksi UI #135 ditulis generik
  (delta 10-08).
- **U7** Dataset inflasi/return pasar Indonesia yang layak
  beku belum diriset. **Keputusan §7.5 konsep diadopsi**
  (delta 10-15): #136 v1 tanpa dataset.
- **U8** Kuota localStorage persis per browser tidak diukur.
  **Mengikat:** desain memakai ±5 MB sebagai **asumsi
  konservatif berlabel** + penanganan `QuotaExceededError`
  berpesan di #141/#142 (delta 10-20).

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Konsep sudah memakai nama
   free-toolkits (ditulis oleh Muse untuk repo ini). UI Bahasa
   Indonesia. File konsep dicatat di commit `7a04ceb`.
2. **Tanpa React.** Semua UI `.astro` + TypeScript vanilla,
   mengikuti pola Kategori 3–9. Komponen bersama kategori ini
   tinggal di **`src/components/finance/`** (konsep §3.B).
   Delta yang sama dengan Kategori 2 (delta 2), 3 (delta 2),
   12 (delta 2), 4 (delta 04-02), 5 (delta 05-02), 6
   (delta 06-02), 7 (delta 07-02), 8 (delta 08-02), 9
   (delta 09-02).
3. **Kategori baru "Keuangan, Bisnis & Produktivitas".** Slug
   dihitung `categorySlug()` di `src/lib/categories.ts` dari
   nama tampil tersebut → **`keuangan-bisnis-produktivitas`**
   (diverifikasi penulis konsep dengan menjalankan logika
   fungsi yang sama). Gradien kategori baru ditambahkan ke
   `CATEGORY_GRADIENTS` untuk nama registri tersebut:
   **`#059669 → #0f766e`** (emerald-600 → teal-700) —
   terverifikasi programatik (9 Des 2026) **berbeda dari
   seluruh 185 entri pasangan** (175 unik) yang sudah tercatat
   di `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` + brand
   (delta 10-22). Catatan: kunci konsep lama "Keuangan" yang
   sudah ada di peta membawa pasangan `#14b8a6 → #059669`
   (teal-500 → emerald-600) — pasangan itu **tidak** dipakai
   untuk nama registri baru ini, karena memakainya akan
   menciptakan grup duplikat baru; keluarga emerald/teal yang
   sama dipertahankan lewat pasangan berbeda. Entri
   `CATEGORY_INTROS` baru (2 paragraf, Bahasa Indonesia) —
   draf yang diadopsi:
   (1) "Delapan tool gratis untuk keuangan, bisnis, dan
   produktivitas yang berjalan langsung di browser: buat
   invoice dan kwitansi siap cetak ke PDF dengan preset PPN
   berlabel sumber (PMK 131/2024) dan terbilang otomatis;
   proyeksikan bunga majemuk dan iuran berkala dengan nominal
   vs efektif selalu berdampingan; hitung cicilan KPR/pinjaman
   dengan perbandingan bunga flat vs anuitas dan jadwal
   amortisasi integer rupiah yang menutup persis; pisahkan
   margin dari markup, tumpuk diskon dengan benar, dan temukan
   titik impas; turunkan tarif freelance dari target
   pendapatanmu sendiri — tanpa tarif pajak yang ditanam;
   hasilkan barcode EAN-13, UPC, Code 128, dan ITF dengan check
   digit GS1 yang benar; jalankan timer Pomodoro yang tetap
   akurat di tab latar dengan log sesi lokal; dan tangkap
   catatan Markdown secepat membuka halamannya."
   (2) "Semua tool di kategori ini dihitung sepenuhnya lokal
   di perangkatmu dengan JavaScript — tanpa modul WebAssembly
   baru dan tanpa akun: isi invoice, angka pinjaman, tarif,
   dan catatanmu tidak pernah diunggah ke server mana pun.
   Tool yang menyimpan di perangkat (log Pomodoro dan
   scratchpad) menyatakannya terang-terangan, menyediakan
   ekspor, dan dapat dihapus satu klik; sisanya tidak
   menyimpan apa pun secara default."
   **8 pasang `TOOL_GRADIENTS` baru** (delta 10-22) —
   semuanya terverifikasi programatik berbeda satu sama lain
   dan dari semua pasangan lama. Duplikat lama yang sudah
   diketahui (8 grup pada audit final Kategori 9 — lihat
   delta 10-22) **di luar scope kategori ini — jangan
   disentuh, jangan ditambah**.
4. **Roadmap tetap 171 tools / 12 kategori.** Kategori 10
   mengisi #135–#142 yang selama ini berstatus "plan" di
   master plan; tidak ada kategori baru dihitung. Baris
   #135–#142 di `docs/plans/MASTER-171-TOOLS.md` diperbarui
   pada **FIN-1**: kolom engine #140 (delta 10-05) + catatan
   konsep di header seksi. Status semua tool tetap "plan"
   pada tahap perencanaan ini.
5. **Perubahan kolom engine master plan: tepat SATU tebakan
   dibantah — #140 TinyGo → JS (JsBarcode 3.12.3); 7 tebakan
   JS dikonfirmasi.** Bukti penentu adalah probe konsep §3.A
   (tabel di atas): pola bit boombuler dan JsBarcode identik
   pada vektor uji, jadi sisi Go tidak punya keunggulan
   kebenaran — hanya biaya (±6× Brotli, belum termasuk
   `wasm_exec.js` + plumbing Worker). **Tidak ada tool yang
   memakai Wasm di kategori ini** — Kategori 10 adalah
   kategori JS penuh keempat berturut-turut (sesudah 7, 8,
   9): tidak ada biaya build Wasm, tidak ada gerbang ukuran
   Wasm, tidak ada `wasm_exec.js` baru. Satu jalur lagi
   ditolak oleh bukti: **pdf-lib untuk #135** — chunk repo
   terukur 426.283 B / 162.713 B Brotli dengan model layout
   teks-per-koordinat; invoice adalah dokumen layout dan
   jalur cetak HTML→print-iframe sudah produksi di repo ini
   (delta 10-08). Mesin bersama: **`src/lib/finance-pipeline/`**
   (delta 10-07). Yang diubah di master plan (pada FIN-1):
   baris #140 (TinyGo → JS) + catatan header seksi
   Kategori 10.
6. **Tidak ada gate Wasm; muatan lazy hanya dua jalur.**
   JsBarcode lazy di #140 (FIN-5) dan marked+DOMPurify lazy
   di #142 lewat jalur Kategori 3 yang sudah ada. Beranda &
   katalog tetap 0 referensi `.wasm`/`wasm_exec.js` **dan**
   0 chunk kategori ini. **Aturan ukur-dari-dist (mengikat,
   pola kategori sebelumnya):** ukuran graf produksi final
   per tool diukur dari `dist/` di sprint yang bersangkutan
   dan dicatat; angka bundle/probe konsep adalah bukti arah
   keputusan, bukan anggaran byte final.
7. **Modul bersama `finance-pipeline` — bentuk diputuskan
   (resolusi (d) mandat perencanaan).** `src/lib/finance-pipeline/`
   berisi fungsi murni yang difixture, satu file per domain —
   tanpa kode spekulatif, submodul dibangun per sprint
   pemiliknya:
   - `money.ts` — **satu-satunya jalur tampilan rupiah**:
     pembungkus `Intl.NumberFormat('id-ID', { style:
     'currency', currency: 'IDR' })` (F16 konsep) + varian
     tanpa simbol untuk sel tabel/input + `roundIDR(x)`
     (pembulatan ke integer rupiah untuk dokumen/jadwal).
     Formatter tangan per tool DILARANG. Konvensi tampilan
     angka umum (digit signifikan, penanda "≈") tetap milik
     `src/lib/math-pipeline/format.ts` Kategori 9 — TIDAK
     digabung: format itu konvensi tampilan float umum,
     `money.ts` adalah konvensi mata uang; memaksakan satu
     modul untuk keduanya mengaburkan dua kontrak berbeda.
   - `compound.ts` (#136, FIN-1): FV pokok majemuk, FV iuran
     berkala (annuity-due & ordinary sebagai fungsi/parameter
     terpisah berlabel), EAR, return riil Fisher.
   - `margin.ts` (#138, FIN-1): margin, markup, harga dari
     target margin/markup, biaya maksimum, diskon bertumpuk,
     BEP unit & rupiah (termasuk jawaban "tidak ada" untuk
     contribution margin ≤ 0).
   - `amortization.ts` (#137, FIN-2): jadwal **integer
     rupiah** anuitas + flat dari iterasi baris yang sama
     (bunga baris = `roundIDR(saldo × i)`, cicilan terakhir
     menyerap selisih → saldo akhir persis 0), solver
     ekuivalen-efektif tarif flat via bisection pada cicilan,
     pembayaran ekstra (per bulan & satu kali bulan ke-k)
     sebagai transformasi jadwal.
   - `freelance.ts` (#139, FIN-3): kerangka tarif dua arah
     (target → tarif/jam, tarif → pendapatan tersirat), tarif
     harian, tarif proyek berbuffer, penjumlahan fase proyek.
     **Nol konstanta pajak** di file ini — grep menegakkan
     (delta 10-11).
   - `terbilang.ts` (#135, FIN-4): fungsi rekursif skala
     tulisan tangan (delta 10-08).
   - `invoice.ts` (#135, FIN-4): model dokumen + hitungan
     total + pembangun dokumen cetak (delta 10-08).
   - `barcode.ts` (#140, FIN-5): helper murni yang dapat
     difixture — check digit GS1 (bobot 3/1 diangkur kanan),
     validasi panjang/paritas ITF, penentuan check digit
     ITF-14 — dipakai komponen untuk status validitas &
     penunjukan digit salah; **rendering** tetap JsBarcode.
     Helper ini BUKAN encoder kedua: pola modul selalu dari
     JsBarcode.
   - **Berbagi persen dengan #130 — diputuskan dengan
     penilaian, tidak dipaksakan:** `math-pipeline/percent.ts`
     (Kategori 9) mengekspor `percentOf`, `percentChange`,
     `applyPercentChange`, `recoverOriginal`,
     `comparePercents`, `compoundPercents`. Yang **nyata
     sama** dan dipakai ulang oleh #138 hanyalah
     **`compoundPercents`** (diskon bertumpuk multiplikatif
     berurutan dengan langkah ditunjukkan — persis semantik
     persen bertingkat #130) dan, untuk mode naik/turun di
     kartu harga, `applyPercentChange`. Sisanya TIDAK
     dibagikan: margin/markup adalah persen **konteks harga**
     (penyebut harga vs biaya) yang tidak ada di percent.ts;
     pajak invoice adalah hitungan **dokumen integer rupiah**
     dengan pembulatan `roundIDR`, bukan float tampilan
     percent.ts; buffer/cadangan #139 adalah aritmetika
     parameter biasa. `percent.ts` sendiri **TIDAK
     direfactor** — mengimpor dua fungsi murni lintas pipeline
     adalah preseden lib biasa, mengubah modul Kategori 9 yang
     teruji demi kategori ini bukan.
8. **#135 jalur cetak — bentuk implementasi diputuskan
   (resolusi (c) mandat perencanaan), diground ke pola
   produksi `MarkdownPdfTool.astro`.** Yang dipakai ulang
   adalah **polanya**, persis seperti konsep §3.B putuskan —
   bukan kodenya digabung:
   - Bagian pola yang diadopsi apa adanya: dokumen HTML
     lengkap dirangkai sebagai string → `Blob` `text/html` →
     object URL → iframe tersembunyi 1px (`position:fixed;
     right:0; bottom:0; visibility:hidden`, `aria-hidden`) →
     pada `load`, tunda ±60ms (satu frame agar stylesheet
     cetak teraplikasi) → `contentWindow.focus()` +
     `contentWindow.print()` → pembersihan tertunda (iframe
     di-remove, object URL di-revoke). CSP yang berlaku sudah
     mengizinkan ini (`frame-src 'self' blob:` — tercatat di
     komentar MarkdownPdfTool); tidak ada perubahan CSP.
   - Yang berbeda dari MarkdownPdfTool — dan alasannya:
     dokumen #135 **dibangun dari model terstruktur**, bukan
     dari teks pengguna. Karena itu pembangun dokumen adalah
     **fungsi murni di `finance-pipeline/invoice.ts`**:
     `buildInvoiceDocument(model)` mengembalikan string HTML
     lengkap (kepala dokumen + `INVOICE_PRINT_CSS` + badan
     invoice) dan dapat difixture di Node — MarkdownPdfTool
     merangkai dokumennya inline di komponen karena inputnya
     memang Markdown bebas; model invoice yang terstruktur
     pantas dan harus dapat diuji tanpa DOM.
   - `INVOICE_PRINT_CSS`: stylesheet cetak khusus invoice —
     `@page { size: A4; margin: ±1.5–2cm }`,
     `print-color-adjust: exact`, tipografi dokumen bisnis
     (bukan serif laporan MarkdownPdfTool), tabel item dengan
     garis, blok total bertingkat, stempel status untuk mode
     kwitansi. CSS cetak TIDAK dibagikan dengan PRINT_CSS
     MarkdownPdfTool (dua dokumen, dua tipografi) — yang
     dibagikan hanya mekanisme iframe-nya.
   - **Sumber kebenaran tunggal hitungan:** `computeInvoiceTotals(model)`
     di `invoice.ts` menghitung subtotal, diskon, DPP, PPN,
     total, dan memanggil `terbilang(total)` — **kanvas
     pratinjau layar dan dokumen cetak memakai fungsi yang
     sama**, sehingga yang dilihat pengguna di kanvas hidup
     persis yang tercetak. Pratinjau layar adalah rendering
     HTML model yang sama dengan CSS layar bergaya A4
     (fit-to-width), terpisah dari CSS cetak tetapi tidak
     pernah terpisah dari hitungannya.
   - **Model baris item:** array `items: { description, qty,
     unit, unitPrice, discountPct? }` dalam state halaman;
     total baris = `qty × unitPrice × (1 − discountPct/100)`,
     dibulatkan `roundIDR` per baris (dokumen rupiah);
     subtotal = Σ baris; diskon global (persen atau nominal —
     input pengguna); DPP = subtotal − diskon global; PPN =
     `roundIDR(taxRatePct/100 × DPP)` dengan `taxRatePct` +
     `taxLabel` tersimpan di model sehingga **label preset
     sumber ikut tercetak di dokumen**; total = DPP + PPN;
     terbilang dihitung dari total pada saat render.
   - **Semua string pengguna di-escape HTML** saat masuk
     dokumen cetak maupun pratinjau (nama, alamat, deskripsi
     item adalah input bebas — ini padanan disiplin DOMPurify
     untuk jalur string-built; tidak ada HTML mentah pengguna
     yang lolos). Logo adalah object URL lokal dari file yang
     dipilih pengguna, tidak pernah diunggah.
   - **Mode kwitansi** adalah cabang template dari model yang
     sama (`mode: 'invoice' | 'receipt'`): stempel
     LUNAS/PAID atau BELUM LUNAS, tanggal + metode pembayaran,
     frasa "Diterima dari / Untuk pembayaran". Bukan tool
     terpisah, bukan model terpisah.
   - **Penyimpanan:** default TANPA penyimpanan (delta
     10-20). Opt-in "simpan template di perangkat ini" hanya
     menyimpan identitas penjual + tarif/label pajak terakhir
     + pola nomor ke `free.invoice-template.v1` — isi item
     dan data pembeli TIDAK ikut disimpan oleh template.
   - Instruksi dialog cetak ditulis **generik** (U6):
     "pilih Save as PDF, matikan header/footer browser" —
     tanpa klaim perilaku per browser.
9. **PPN #135: preset berlabel sumber + pernyataan wajib
   (keputusan §7.1 konsep, DIADOPSI).** Tarif adalah input
   pengguna; preset UI persis tiga — "PPN efektif 11% (DPP
   nilai lain, PMK 131/2024 — non-mewah)", "PPN 12% (barang
   mewah)", "0% / non-PKP" — sebagai chip ≥44px berlabel
   sumber, dan tarif bebas dapat diketik. Mekanisme dua lapis
   dinyatakan di UI (tarif resmi 12% × DPP nilai lain 11/12).
   Pernyataan "**invoice komersial ≠ faktur pajak** (faktur
   pajak sah diterbitkan lewat e-Faktur DJP)" tampil di
   halaman tool DAN pada dokumen hasil. Meng-hardcode satu
   angka sebagai "tarif PPN" adalah Jebakan 1.
10. **#137: jadwal integer + perbandingan rezim wajib
    (keputusan §7.7 konsep, DIADOPSI).** Jadwal anuitas dan
    flat dihitung integer rupiah per baris dari iterasi yang
    sama (delta 10-07) dan menutup persis ke 0 secara
    konstruksi. **Mode perbandingan flat↔anuitas dengan
    ekuivalen efektif tarif flat adalah fitur v1 wajib** —
    bukan opsional, bukan hiasan: setiap tarif flat yang
    dihitung menampilkan ekuivalen anuitas nominal + EAR-nya
    (fixture acuan F5 konsep: flat 8% ≡ nominal ±11,74%,
    EAR ±12,40%). Panel penjelas perbedaan rezim selalu
    terlihat (bukan tooltip). Pembayaran ekstra dan tarif
    bertahap adalah skenario berlabel asumsi pengguna; biaya
    KPR (provisi/admin/asuransi) hanya input opsional
    berlabel input pengguna. Nama bank dan tarif bank tidak
    pernah tampil.
11. **#139: nol parameter pajak tertanam (keputusan §7.2
    konsep, DIADOPSI; menjawab U1 & U3).** `freelance.ts` dan
    komponen #139 mengandung **nol konstanta tarif pajak** —
    ditegakkan grep pada FIN-3 (tidak ada `0.5` persen pajak,
    tidak ada tabel NPPN, tidak ada angka rezim yang diklaim
    berlaku bagi pengguna). Cadangan pajak = input "%" yang
    diisi pengguna. Teks pendamping hanya menyebut rezim
    sebagai **nama + rujukan**: PPh final UMKM (PP 55/2022
    jo. PP 20/2026 — untuk usaha yang memenuhi syarat
    subjeknya, F8/F18 konsep) dan NPPN untuk pekerjaan bebas
    (disebut ada; tabel persentase per klasifikasi TIDAK
    ditampilkan — U3). Penafian "**Bukan nasihat pajak —
    verifikasi ke DJP/konsultan pajak**" wajib tampil.
    **Default utilisasi (menjawab U1 sebagai keputusan
    produk):** slider utilisasi mulai di **60%** dengan label
    "asumsi awal — geser sesuai keadaanmu; tidak ada angka
    utilisasi 'standar' yang terverifikasi". Angka 60% adalah
    pilihan produk perencanaan ini (titik awal netral di
    tengah rentang), **bukan** temuan riset dan tidak boleh
    dikutip sebagai standar di teks mana pun. Default lain
    yang dinyatakan sebagai asumsi produk dengan cara yang
    sama: hari kerja 260/tahun dan 8 jam/hari sebagai nilai
    awal input (keduanya dapat diubah pengguna).
12. **#140: quiet zone kebijakan tool + ITF/ITF-14 tidak
    dicampur (keputusan §7.4 konsep, DIADOPSI; menjawab U4).**
    Quiet zone mengikuti default JsBarcode **ditambah margin
    aman**, dirender sebagai bagian dari SVG (termasuk pada
    unduhan), dilabeli di UI sebagai **kebijakan tool**
    ("margin putih pengaman disertakan pada setiap unduhan")
    — bukan klaim angka standar GS1/ISO. Quiet zone tidak
    dapat dimatikan di v1; slider lebar/tinggi tidak boleh
    memakannya. **ITF diputuskan perencanaan:** simbologi
    yang ditawarkan adalah EAN-13, UPC-A, Code 128, ITF, dan
    **ITF-14 sebagai opsi simbologi terpisah** — ITF polos
    default tanpa check digit + opsi check digit berlabel;
    ITF-14 selalu dengan check digit GS1 wajib. Keduanya
    tidak dicampur diam-diam (konsep §2 #140 menyerahkan
    pilihan ITF-14 ke perencanaan; vektor ITF-14 adalah
    gerbang uji konsep §3.C, jadi ia masuk v1). Peringatan
    guna wajib tampil: barcode valid-format ≠ GTIN terdaftar
    GS1. Font OCR-B tidak ditanam; monospace sistem dinyatakan
    sebagai pengganti.
13. **#141: hook notifikasi DIEKSTRAK bersama (resolusi (a)
    mandat perencanaan atas §7.6 konsep) + cakupan timer
    diputuskan.** Pemeriksaan kode hidup (9 Des 2026):
    `maybeNotifyDone(job)` di `src/lib/jobs/store.ts`
    (baris 166–181) adalah fungsi **privat** yang menerima
    objek `Job`. Isinya dua lapisan: (i) **gerbang bersama**
    — `localStorage 'free.notif' === 'on'`, `'Notification'
    in window` + `permission === 'granted'`,
    `'serviceWorker' in navigator`, lalu
    `navigator.serviceWorker.ready.then(reg =>
    reg.showNotification(title, { body, icon:
    '/icons/icon-192.png', tag, data: { url } }))`, semuanya
    dalam try/catch yang menelan kegagalan; (ii) **bagian
    khusus Job** — supresi bila pengguna sedang melihat
    halaman tool job itu (`document.hidden` +
    `location.pathname`), body dirakit dari jumlah output
    job, `tag: job.id`, URL tool job.
    **Putusan: EKSTRAK.** Fungsi generik baru
    `notifyCompletion({ title, body, tag, path })` di modul
    kecil tersendiri **`src/lib/notify.ts`** (stateless, tanpa
    coupling ke registry `window.__freeJobs`) memuat gerbang
    (i) apa adanya; `maybeNotifyDone` di store.ts menjadi
    adaptor tipis yang mempertahankan bagian (ii) dan
    mendelegasikan pengiriman — **payload notifikasi job
    (judul, body, ikon, tag, data.url) dan syarat supresinya
    identik byte-per-byte perilakunya**. Alasan putusan:
    §7.6 konsep mewajibkan syarat **identik** antara bg-jobs
    dan #141 — gerbang izin/preferensi adalah permukaan
    kepercayaan (opt-in pengguna), dan satu-satunya cara
    menjamin dua pemakai tidak pernah divergen adalah satu
    sumber kebenaran; meniru pola berarti menyalin ±15 baris
    gerbang izin yang suatu hari akan diubah di satu tempat
    dan lupa di tempat lain. Ekstraksi ini kecil dan mekanis
    (satu modul baru + satu adaptor), dikerjakan di **FIN-6**
    (sprint #141, pemilik kebutuhan keduanya), dengan gerbang:
    regresi penuh hijau + smoke CDP jalur bg-jobs yang hidup
    (sebuah tool image/PDF menyelesaikan job; JobDock dan
    perilaku notifikasi job tidak berubah) di sprint yang
    sama. Yang TIDAK berubah: `free.notif` tetap satu-satunya
    preferensi, bell nav tetap satu-satunya opt-in,
    permintaan izin hanya dari klik eksplisit pengguna, dan
    #141 memakai `notifyCompletion` dengan syarat yang sama
    persis (isi notifikasi = teks sesi, `tag` per sesi,
    `path` ke tool #141; supresi saat pengguna sedang melihat
    halaman #141 mengikuti pola yang sama).
    **Cakupan timer (keputusan perencanaan atas catatan
    konsep §2 #141):** timer #141 hidup **di halaman tool**
    (tab boleh di latar — timestamp membuatnya tetap benar);
    persistensi lintas halaman dalam situs **TIDAK dibangun
    di v1** dan TIDAK dijanjikan — tidak ada store timer
    global baru, JobDock tidak diperluas untuk timer
    (delta 10-18). Cakupan ini dinyatakan di UI/dokumen tool.
14. **#142: gerbang quick-capture yang DAPAT DIUJI
    (resolusi (b) mandat perencanaan atas §7.3 konsep).**
    Perbedaan terhadap `markdown-editor` bukan selera —
    ia adalah **gerbang penerimaan FIN-7** dengan lima
    kriteria terukur, semuanya diuji lewat jalur UI asli
    (CDP) pada keadaan terisi:
    1. **0 klik ke mengetik:** halaman selesai dimuat →
       area tulis sudah fokus (caret aktif) → mengetik
       (keyboard event tanpa klik/tap sebelumnya) langsung
       masuk sebagai isi catatan aktif. Gagal bila ada satu
       pun klik/tap/langkah "buat catatan dulu" yang wajib.
    2. **Multi-note nyata:** ≥3 catatan hidup berdampingan;
       berpindah catatan mempertahankan isi masing-masing;
       catatan baru lahir dari satu tombol ≥48px tanpa
       dialog nama (judul diturunkan dari baris pertama).
    3. **Autosave terbukti:** ketik → dalam ≤±1 detik
       (debounce ±300ms) isi tertulis ke
       `free.scratchpad.v1`; indikator "tersimpan HH:MM:SS"
       berubah HANYA setelah tulis berhasil; **reload penuh
       halaman → isi kembali persis**.
    4. **Tanpa upacara dokumen:** TIDAK ada tombol Simpan,
       tidak ada konsep "dokumen aktif yang harus disimpan",
       tidak ada dialog nama berkas di seluruh UI (audit DOM).
    5. **Pratinjau sekunder, bukan editor kedua:** pratinjau
       Markdown tersembunyi secara default di balik toggle;
       TIDAK ada toolbar format; TIDAK ada ekspor HTML dan
       tidak ada tab Raw HTML (audit DOM — ketiganya milik
       markdown-editor). Ekspor #142 hanya .md per catatan
       (+ impor .md).
    **Mekanisme gerbang:** kelima kriteria adalah item todo
    FIN-7 tersendiri dan bagian dari smoke sprint itu. Bila
    satu kriteria tidak dapat dipenuhi **tanpa** mengubah
    tool menjadi editor (mis. gravitasinya bergeser ke
    toolbar + ekspor), FIN-7 **BERHENTI dan melaporkan ke
    pemilik** alih-alih mengirim editor kedua — kategori
    kemudian ditutup FIN-8 dengan 7 tool (171 → 170 tool,
    sitemap 183 loc, build 184 halaman) dan keputusan #142
    kembali ke Aris sebagai item terbuka. Mengirim #142 yang
    gagal gerbang lebih buruk daripada tidak mengirimnya
    (Jebakan 7).
15. **#136: tanpa dataset + perbandingan A/B dibangun
    (keputusan §7.5 konsep, DIADOPSI; menjawab U7).** v1
    tanpa dataset inflasi/return pasar — inflasi adalah input
    asumsi pengguna, judul hasil selalu "proyeksi pada asumsi
    X% per tahun", pajak atas hasil dinyatakan di luar
    cakupan, tidak ada nama produk investasi. **Bentuk akhir
    perbandingan skenario (diserahkan konsep ke
    perencanaan): DIBANGUN** — dua skenario A/B berbagi satu
    grafik pertumbuhan (dua garis berlabel asumsi masing-
    masing) dengan kolom input bertumpuk di mobile; ini
    satu-satunya fitur ekstra #136 (riset menilai pertanyaan
    utama pengguna tool ini memang "bagaimana bila asumsi
    berbeda"). Tidak ada skenario ketiga di v1.
16. **Dua aturan pemilik 2026-12-08 adalah gerbang Definition
    of Done per sprint (mengikat, konsep §1.B.5–6).**
    (a) **Interaktif & animatif sesuai fungsi:** desain
    interaktif §2 konsep per tool adalah persyaratan, bukan
    saran — tool yang hanya lulus sebagai form statis TIDAK
    memenuhi DoD kategori ini. Setiap sprint menamai interaksi
    spesifik per tool yang di-smoke-test lewat jalur UI asli:
    kanvas invoice hidup + urut-ulang item #135, grafik
    pertumbuhan A/B #136, kurva saldo + slider ekstra #137,
    kartu harga hidup + grafik BEP #138, stepper + visual
    kalender utilisasi #139, pratinjau barcode hidup per
    ketukan #140, cincin timer ketuk #141, instant-open +
    autosave #142.
    (b) **Mobile UX dirancang:** responsive tanpa-overflow
    (audit 390px = 0 meluber, termasuk keadaan terisi) adalah
    **lantai**; di atasnya setiap tool wajib lolos pemeriksaan
    manual: semua handle/aksi berarea sentuh efektif
    **≥44×44px — termasuk chip** (pelajaran NET-7), aksi
    primer **≥48px**, dan primer dokumen/timer sesuai rincian
    konsep: tombol Cetak/PDF #135 **≥52px**, unduh SVG/PNG
    #140 **≥52px**, mulai/jeda #141 **≥56px**, catatan baru
    #142 **≥48px**; total #135 sticky di zona ibu jari; drag
    (urut item #135) memakai Pointer Events +
    `touch-action: none` **dan** alternatif tombol ↑/↓ yang
    berfungsi; tidak ada fungsi bergantung hover; animasi
    menghormati `prefers-reduced-motion`. Screenshot review
    per tool wajib menyertakan keadaan terisi/berinteraksi
    pada 390px DAN desktop.
17. **Modul & komponen bersama dibangun sekali, dipakai semua
    (konsep §3.B, DIADOPSI).** `src/lib/finance-pipeline/`
    per delta 10-07; `src/components/finance/` (kanvas
    invoice, grafik pertumbuhan/saldo, meter margin, cincin
    timer, pratinjau barcode — nama final per sprint) dibangun
    di atas primitif repo yang SUDAH ADA (nama dari codebase,
    diverifikasi 9 Des 2026): pola hasil-bertiga
    `src/components/network/ResultStatus.astro`, stepper
    `src/components/network/NetStepper.astro`, panel kode
    `src/components/design/CodePanel.astro`, chip preset
    `src/components/design/PresetChips.astro`, bottom-sheet
    `src/components/design/BottomSheet.astro`, slider ibu jari
    `src/components/design/ThumbSlider.astro`, primitif drag
    bersama `src/components/design/drag.ts`, tombol salin
    `src/components/ui/CopyButton.astro`, kotak hasil
    `src/components/ui/ResultBox.astro`, konvensi tampilan
    angka `src/lib/math-pipeline/format.ts`, jalur render
    Markdown bersama `src/lib/dev-pipeline/markdown-client.ts`
    (`parseMarkdown`/`sanitizeHtml`/`renderMarkdown` — #142
    memakai ini, BUKAN menyalin marked/DOMPurify sendiri),
    pola print-iframe `src/components/tools/MarkdownPdfTool.astro`
    (delta 10-08), dan sistem notifikasi `src/lib/jobs/store.ts`
    → `src/lib/notify.ts` (delta 10-13). Komponen finance baru
    hanya dibuat bila primitif di atas tidak menampung
    kebutuhan §2 — bukan duplikasi pola.
18. **Worker & JobDock: tidak diperluas.** Semua pekerjaan
    kategori ini ringan dan interaktif di halaman — **tidak
    ada Web Worker baru**. JobDock/bg-jobs tidak ditambah
    job baru; satu-satunya sentuhan ke wilayah jobs adalah
    ekstraksi notifikasi delta 10-13 yang perilaku-netral.
    Timer #141 bukan job (delta 10-13).
19. **Toolchain & gotcha build carry-over.** Tidak ada build
    Wasm di kategori ini — resep Go/TinyGo dan `GOTMPDIR`
    tidak berlaku. PATH toolchain tetap dipasang sebelum
    `npm run build` mengikuti kebiasaan repo. `astro check`
    menggantung di VM ini — `astro build` adalah gerbangnya.
    Bila rebuild mengubah `src/generated/wasm-manifest.json`
    (hash modul lama), ikut di-commit sprint yang bersangkutan
    mengikuti pola repo. Verifikasi build selalu dari baris
    EXIT di log + isi `dist` (pelajaran DSG-4/DSG-5:
    notifikasi runtime dapat mendahului finalisasi dist;
    jangan pernah menjalankan dua `npm run build` paralel).
20. **Privasi & penyimpanan (konsep §1.B.4, mengikat).**
    Default kategori ini **tanpa penyimpanan**: data #135
    hidup di memori halaman (template hanya opt-in eksplisit,
    delta 10-08); **#139 menyimpan NOL di v1** (tarif, target,
    dan data klien tidak ditulis ke penyimpanan apa pun —
    konsep §4.E menyerahkan pola opt-in ke perencanaan dan
    perencanaan memutuskan tidak ada di v1: tidak ada
    kebutuhan yang membenarkan menyimpan data penghasilan
    pengguna); #136/#137/#138/#140 tidak menyimpan input.
    Penyimpanan lokal hanya ada di: `free.invoice-template.v1`
    (#135, opt-in), `free.pomodoro-log.v1` (#141, fungsi inti
    yang dinyatakan), `free.scratchpad.v1` (#142, fungsi inti
    yang dinyatakan) — ketiganya mengikuti konvensi `free.*.v1`
    (F14 konsep) dan wajib: indikator pemakaian, penanganan
    `QuotaExceededError` berpesan (bukan crash — U8), ekspor,
    dan hapus-satu-klik. Input pengguna dirender sebagai teks
    / di-escape (delta 10-08), tidak pernah `innerHTML` tanpa
    escape/sanitasi.
21. **Slug final 8 tool (DIADOPSI dari konvensi registry;
    audit programatik 9 Des 2026 — seluruhnya bebas di
    registry saat ini, 163 entri):** `invoice-receipt-generator`
    (#135), `compound-interest-calculator` (#136),
    `loan-amortization-calculator` (#137),
    `margin-markup-calculator` (#138),
    `freelance-rate-calculator` (#139), `barcode-generator`
    (#140), `pomodoro-timer` (#141), `scratchpad-notes`
    (#142). Dipakai apa adanya sebagai slug final. Catatan:
    `barcode-generator` berbeda dari `qr-barcode-scanner`
    (#97, live) — dua tool berbeda, tidak ada tabrakan slug
    maupun fungsi (konsep §4.F). Glyph per slug ditambahkan
    ke `src/lib/glyphs.ts` pada sprint pemiliknya
    (ketersediaan glyph diverifikasi di FIN-8 seperti NET-7/
    MAT-7).
22. **Gradien kategori + 8 pasang `TOOL_GRADIENTS`
    (audit programatik 9 Des 2026).** Audit membaca seluruh
    `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` + `BRAND_GRADIENT`
    di `src/lib/categories.ts`: **185 entri pasangan, 175
    unik**, **8 grup duplikat — seluruhnya pasangan lama**
    (Gambar & Grafik ↔ image-compressor `#f43f5e→#db2777`;
    Developer & Data/Text & Data/json-format
    `#3b82f6→#4f46e5` ×3 dan Kriptografi/Hash & Crypto/
    sha256-hash `#10b981→#0d9488` ×3; Teks & Penulisan ↔
    Manipulasi Teks & Penulisan `#0ea5e9→#0891b2`; Arsip &
    CSV ↔ ico-to-png `#f59e0b→#ea580c`; Matematika (kunci
    konsep lama) ↔ exif-viewer `#6366f1→#7c3aed`; Audio &
    Media ↔ exif-stripper `#8b5cf6→#9333ea`; base64-to-image
    ↔ merge-pdf `#6366f1→#2563eb` — konsisten dengan audit
    final MAT-7: 185 entri/175 unik). Ke-9 pasangan baru di
    bawah **berbeda dari seluruh 175 pasangan unik lama dan
    satu sama lain** (keluarga emerald/teal/hijau uang +
    aksen tomat untuk #141 — keluarga identitas kunci konsep
    lama "Keuangan", tetapi TIDAK memakai pasangan kunci lama
    `#14b8a6→#059669`, delta 10-03). **Tiga kandidat awal
    ditolak audit karena bertabrakan dengan pasangan lama
    yang unik** dan diganti sebelum dikunci:
    `#10b981→#047857` (milik `csv-merger`),
    `#4ade80→#16a34a` (milik `csv-column-extractor`),
    `#14b8a6→#0f766e` (milik `jwt-decoder`) — kandidat
    penggantinya di bawah lolos audit yang sama:

    | Slug | Gradien |
    | :--- | :--- |
    | **Kategori "Keuangan, Bisnis & Produktivitas"** | `#059669 → #0f766e` (emerald-600 → teal-700) |
    | `invoice-receipt-generator` | `#34d399 → #059669` (emerald-400 → emerald-600) |
    | `compound-interest-calculator` | `#34d399 → #047857` (emerald-400 → emerald-700) |
    | `loan-amortization-calculator` | `#2dd4bf → #0d9488` (teal-400 → teal-600) |
    | `margin-markup-calculator` | `#a3e635 → #65a30d` (lime-400 → lime-600) |
    | `freelance-rate-calculator` | `#4ade80 → #15803d` (green-400 → green-700) |
    | `barcode-generator` | `#5eead4 → #0f766e` (teal-300 → teal-700) |
    | `pomodoro-timer` | `#ef4444 → #dc2626` (red-500 → red-600) |
    | `scratchpad-notes` | `#84cc16 → #4d7c0f` (lime-500 → lime-700) |

    Audit programatik diulang di tiap sprint seperti kategori
    sebelumnya; duplikat lama tidak disentuh.
23. **Disiplin kejujuran per sprint.** Item UNVERIFIED di atas
    tidak boleh dikutip sebagai fakta di kode, UI, deskripsi
    tool, maupun commit message. Label kejujuran adalah
    **fitur**, bukan teks tempelan: preset PPN berlabel sumber
    + pernyataan bukan-faktur-pajak #135, label asumsi pada
    judul proyeksi #136, ekuivalen efektif tarif flat #137,
    pasangan margin & markup berlabel #138, penafian
    bukan-nasihat-pajak + label asumsi utilisasi #139, label
    kebijakan quiet zone + peringatan GTIN #140, label
    konvensi siklus #141, indikator simpan jujur #142 —
    semuanya masuk daftar smoke test sprint pemiliknya.
24. **Deploy tetap per milestone (persetujuan Aris), bukan per
    sprint.** Tidak ada push/deploy di tahap perencanaan ini.

## Sepuluh jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §5) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | PPN disebut sebagai satu angka ("11%" atau "12%" berdiri sendiri) | FIN-4: tes — harga Rp1.000.000 preset non-mewah → PPN Rp110.000, mewah → Rp120.000; audit UI: mekanisme dua lapis + pernyataan bukan-faktur-pajak tampil di halaman DAN dokumen |
| 2 | Tarif flat disajikan seolah tarif efektif | FIN-2: tes — contoh acuan F5 persis (anuitas Rp4.182.200/Rp503.728.083; flat Rp5.416.667/Rp800.000.000); ekuivalen efektif flat tampil di UI pada setiap perhitungan flat |
| 3 | Preset pajak freelancer 0,5% | FIN-3: grep konstanta pajak di graf modul #139 = 0; audit UI: cadangan = input pengguna + penafian tampil; nama rezim hanya sebagai nama + rujukan |
| 4 | Terbilang dari library npm tanpa fixture | FIN-4: grep `terbilang` di `package.json` = 0 (paket tidak dipasang); tes fixture irregular lengkap (11/100/1.000/115/1.000.000/miliaran) |
| 5 | Barcode "yang penting gambarnya keluar" (tanpa check digit/quiet zone/validasi ITF) | FIN-5: tes — seluruh vektor GS1 konsep §2 #140 lolos & penolakan bekerja; SVG unduhan memuat quiet zone; audit: label kebijakan quiet zone tampil |
| 6 | Timer dihitung dengan decrement interval | FIN-6: tes — jam dimajukan secara simulasi, sisa dihitung dari timestamp tetap benar tanpa bergantung jumlah tick; grep pola decrement dihitung-dari-tick = 0 |
| 7 | Editor Markdown kedua (#142 kehilangan gravitasi quick-capture) | FIN-7: **gerbang lima kriteria delta 10-14** — gagal satu = berhenti & lapor, bukan kirim |
| 8 | Jadwal amortisasi diakumulasi float | FIN-2: tes — saldo akhir jadwal integer persis 0 dan Σ pokok baris = pokok pinjaman pada contoh acuan 240 bulan |
| 9 | Margin disebut markup (atau sebaliknya) | FIN-1: tes — biaya 80 rb/harga 100 rb → margin 20% DAN markup 25% tampil bersamaan; target margin 25% → harga Rp106.667 |
| 10 | Angka finansial ditanam sebagai "fakta berlaku" (tarif bank, return pasar, utilisasi, NPPN) | Semua sprint: audit teks UI per tool — setiap angka non-input adalah rumus terverifikasi atau berlabel asumsi pengguna; FIN-8 audit klaim final atas U1/U3–U8 |

## Urutan eksekusi (dari konsep §3.B catatan urutan bangun)

- **Sprint FIN-1 — Fondasi Keuangan Bersama: #138 Margin/
  Markup/Diskon/BEP & #136 Bunga Majemuk.** Fondasi
  `finance-pipeline` (`money.ts` + `margin.ts` + `compound.ts`),
  komponen `src/components/finance/` di atas primitif repo
  (delta 10-17), shell kategori (gradien + intro + glyph
  delta 10-03/10-22) — plus #138 dan #136 sebagai tool
  pembukti fondasi end-to-end (urutan saran konsep §3.B:
  fondasi + rumus tertutup, risiko rendah, lebih dulu).
  Gerbang: tes Node (margin 20% & markup 25% berdampingan;
  target margin 25% → Rp106.667; diskon 20%+10% = 28%
  berlangkah via `compoundPercents`; contribution margin ≤ 0
  → "BEP tidak ada"; EAR 12% bulanan = 12,6825%; FV pokok
  Rp46.609.571; FV iuran annuity-due Rp592.947.218 dengan
  pokok Rp240.000.000 terpisah; ordinary ≠ due berlabel;
  Fisher fixture), build hijau (165 tool, sitemap 178 loc,
  179 halaman), smoke 2 alat (geser biaya/harga menggerakkan
  dua meter; grafik BEP bergerak; slider #136 menggambar
  ulang grafik + skenario A/B), regresi penuh.
- **Sprint FIN-2 — Jadwal & Rezim: #137 Amortisasi Pinjaman/
  KPR.** Inti jadwal integer + solver ekuivalen efektif +
  pembayaran ekstra. Gerbang: tes Node (contoh acuan F5
  persis kedua rezim; saldo akhir persis 0; Σ pokok = pokok;
  ekuivalen flat 8% dalam toleransi ±11,74% nominal dari
  bisection; ekstra mempercepat lunas + mengurangi total
  bunga; tarif bertahap berlabel asumsi), build hijau
  (166 tool, sitemap 179 loc, 180 halaman), smoke #137
  (segmented flat/anuitas ≥48px + panel penjelas selalu
  terlihat; slider ekstra menggeser kurva + delta terbaca;
  tabel tahunan terperluas), regresi penuh.
- **Sprint FIN-3 — Tarif Manusia: #139 Freelance.** Kerangka
  dua arah + stepper + visual kalender utilisasi. Gerbang:
  tes Node (fixture kerangka tarif; mode balik konsisten dua
  arah; **grep konstanta pajak di graf modul = 0**), build
  hijau (167 tool, sitemap 180 loc, 181 halaman), smoke #139
  (stepper end-to-end; slider utilisasi mengisi visual
  kalender; kartu tarif sticky; penafian tampil), regresi
  penuh.
- **Sprint FIN-4 — Dokumen: #135 Invoice & Kwitansi.**
  Terbilang tulisan tangan + inti invoice + kanvas hidup +
  jalur cetak delta 10-08 + mode kwitansi + template opt-in.
  Gerbang: tes Node (preset PPN Rp110.000/Rp120.000 pada
  Rp1.000.000; terbilang irregular lengkap + di luar rentang
  ditolak berpesan; totals baris/subtotal/DPP/total pada
  fixture; tanpa opt-in TIDAK ada penulisan localStorage —
  tes lapisan logika penyimpanan; dokumen terbangun memuat
  pernyataan bukan-faktur-pajak + label preset), build hijau
  (168 tool, sitemap 181 loc, 182 halaman), smoke #135
  (ketik per ketukan me-render ulang kanvas; urut ulang item
  via tombol ↑/↓ DAN drag; saklar mode kwitansi menampilkan
  stempel; tombol cetak membuka jalur iframe), regresi penuh.
- **Sprint FIN-5 — Barcode: #140 Generator Barcode 1D.**
  Pin `jsbarcode` 3.12.3 EKSAK + helper check digit murni +
  pratinjau hidup + mode validasi. Gerbang: tes Node (seluruh
  vektor konsep §2 #140: EAN-13 `400638133393→1` + penolakan
  `...932`; GS1 `931234567890→7`; UPC-A `03600029145→2`;
  Code 128 `12345678` lebih pendek dari `Hello123`; ITF
  `12345` ditolak, `123456` valid; ITF-14 `1001234500001→...7`;
  SVG unduhan memuat quiet zone), build hijau (169 tool,
  sitemap 182 loc, 183 halaman), smoke #140 (ketik digit →
  pratinjau + check digit beraksen berubah hidup; tempel
  13 digit salah → digit salah ditunjuk; unduh SVG/PNG
  ≥52px), regresi penuh.
- **Sprint FIN-6 — Timer: #141 Pomodoro & Log Sesi.**
  **Ekstraksi `src/lib/notify.ts` dikerjakan DULU** (delta
  10-13, perilaku bg-jobs tidak berubah — gerbang regresi +
  smoke bg-jobs di sprint yang sama), lalu timer timestamp +
  log lokal. Gerbang: tes Node (sisa dari timestamp pada jam
  simulasi yang dimajukan — benar tanpa bergantung tick;
  log menulis/membaca `free.pomodoro-log.v1`; notifikasi
  hanya dicoba bila opt-in + granted — uji lapisan syarat;
  preset semua angka dapat diubah), build hijau (170 tool,
  sitemap 183 loc, 184 halaman), smoke #141 (ketuk cincin =
  jeda/lanjut; sesi selesai menulis log + garis waktu;
  kontrol notifikasi hanya meminta izin dari klik eksplisit;
  smoke bg-jobs: job image/PDF selesai, JobDock normal),
  regresi penuh.
- **Sprint FIN-7 — Tangkap Cepat: #142 Scratchpad.**
  Penyimpanan multi-note + autosave + pratinjau sekunder
  lewat `markdown-client.ts`. **Gerbang lima kriteria
  quick-capture delta 10-14 adalah gerbang sprint ini
  sendiri** — gagal = berhenti & lapor (kategori ditutup
  7 tool, keputusan ke pemilik). Gerbang: tes Node (autosave
  menulis `free.scratchpad.v1`; indikator hanya berubah
  setelah tulis berhasil; `QuotaExceededError` tertangkap
  sebagai pesan; payload XSS di catatan menjadi inert lewat
  DOMPurify; multi-note + judul baris pertama + pencarian;
  ekspor/impor .md round-trip), build hijau (171 tool,
  sitemap 184 loc, 185 halaman), smoke #142 = lima kriteria
  delta 10-14 lewat jalur UI asli, regresi penuh.
- **Sprint FIN-8 — Integrasi akhir.** Indeks search 8 tool
  (cakupan keyword/tags diverifikasi eksplisit — pelajaran
  DSG-7), halaman kategori tepat 8 tool, llms.txt memuat
  kategori + 8 tool, sitemap 184 loc dengan lastmod per
  halaman, master plan Kategori 10 ditandai selesai, audit
  gradien final diulang, ukuran graf final per tool dicatat,
  audit klaim U1/U3–U8, regresi penuh + smoke final 8/8,
  sensus responsive penuh 0 meluber. Angka akhir terverifikasi
  di bawah.

## Hal terbuka sebelum Sprint FIN-1

1. **Tidak ada keputusan pemilik yang tertunda.** Semua
   keputusan §7 konsep sudah diadopsi sebagai delta di atas
   (10-09 PPN, 10-10 jadwal + perbandingan rezim, 10-11 pajak
   #139 + default utilisasi, 10-12 quiet zone + ITF-14,
   10-13 notifikasi + cakupan timer, 10-14 gerbang #142,
   10-15 dataset #136 + skenario A/B) atas perintah pemilik
   "kerjakan" (2026-12-09) — dicatat di sini agar pemilik bisa
   menolak bila tidak setuju, bukan sebagai blocker.
2. **Sudah terpecahkan di perencanaan (bukan blocker):** U2
   (tertutup penulis spec → F18); bentuk berbagi notifikasi
   (ekstraksi `notify.ts` — delta 10-13); kriteria #142
   (gerbang lima uji — delta 10-14); bentuk cetak #135
   (delta 10-08); bentuk modul bersama (delta 10-07); default
   utilisasi sebagai keputusan produk berlabel (delta 10-11 —
   U1 tetap UNVERIFIED sebagai fakta).
3. **Perlu dikerjakan saat sprint berjalan (bukan blocker):**
   ekstraksi notifikasi + bukti perilaku bg-jobs tidak
   berubah (FIN-6, delta 10-13); gerbang quick-capture #142
   (FIN-7, delta 10-14 — satu-satunya gerbang yang dapat
   mengubah jumlah tool akhir kategori); ukuran graf produksi
   per tool dari `dist` (semua sprint, delta 10-06).
4. **Hitungan integrasi akhir terverifikasi dari keadaan repo
   (9 Des 2026) — angka brief induk TERKONFIRMASI benar kali
   ini:** komposisi `public/sitemap.xml` dibaca langsung:
   **163 loc tool + 11 loc kategori + 1 loc beranda = 175
   loc**; build **176 halaman** (163 tool + 11 kategori +
   beranda + 404); registry 163 berkas tool. Kategori ini
   menambah 8 tool + 1 halaman kategori
   (`keuangan-bisnis-produktivitas` adalah kategori
   **kedua belas**): target akhir **171 tool, sitemap 184 loc
   (171 + 12 + 1), build 185 halaman (171 + 12 + 1 + 1)** —
   dan dengan itu roadmap 171 tool / 12 kategori TUNTAS.
   Angka per sprint di plan-fin.md dihitung dari basis ini
   (kategori menjadi 12 sejak FIN-1, jadi penambahan per
   sprint sesudahnya hanya +1 tool/+1 loc/+1 halaman).
   Pengecualian tercatat: bila gerbang #142 (delta 10-14)
   gagal, angka akhir menjadi 170 tool / 183 loc / 184
   halaman dengan keputusan #142 kembali ke pemilik.
5. **Tidak ada blocker teknis untuk FIN-1.** Semua yang
   dibutuhkan FIN-1 sudah terverifikasi di atas; kewajiban
   yang menggantung berada di sprint-nya masing-masing dan
   tidak menghalangi fondasi.

## Adendum FIN-8 — Integrasi akhir: ukuran graf final, status register U1/U3–U8, cleanup, audit sentuh

**Build final bersih (satu build, EXIT:0 terverifikasi dari log +
isi `dist`): 171 tool, sitemap 184 loc (semua arc.ai.id, semua
ber-lastmod per halaman), 185 halaman — roadmap 171 tool /
12 kategori TUNTAS.** Todo-fin terekonsiliasi: seluruh 39 baris
checkbox aktual tercentang, 0 tersisa (header todo menyebut 41
item karena FIN-6 dan FIN-7 masing-masing menghitung 5 item
yang tertulis sebagai 4 baris gabungan — tidak ada item yang
hilang, hanya perbedaan hitung baris vs item). Halaman kategori
`keuangan-bisnis-produktivitas` tepat 8 kartu tool; beranda &
halaman kategori 0 referensi `.wasm`/`wasm_exec.js` dan 0 chunk
tool kategori ini. Regresi Node penuh: 57 berkas tes, 0 gagal
(1.235 pemeriksaan terhitung lintas konvensi berkas node:test +
harness kustom; angka lari antar-sprint 1.117 pada FIN-7 memakai
konvensi lebih sempit — tidak ada berkas tes yang berubah di
FIN-8). Sensus responsive: 555 pemeriksaan (185 halaman ×
360/390/768), 0 meluber. Smoke final CDP 22/22 (beranda +
kategori + 8 interaksi bernama + regresi bg-jobs + kebersihan
global) dengan 0 console error, 0 pelanggaran CSP, 0 request
eksternal.

**Ukuran graf produksi final per tool (diukur dari `dist/` build
final):**

| Tool | Chunk tool (mentah / Brotli) |
|---|---|
| #135 invoice-receipt-generator | 10.346 B / 3.164 B |
| #136 compound-interest-calculator | 5.455 B / 2.116 B |
| #137 loan-amortization-calculator | 9.456 B / 3.435 B |
| #138 margin-markup-calculator | 9.013 B / 3.025 B |
| #139 freelance-rate-calculator | 10.414 B / 3.430 B |
| #140 barcode-generator | 9.398 B / 3.315 B |
| #141 pomodoro-timer | 10.262 B / 3.479 B |
| #142 scratchpad-notes | 7.747 B / 2.824 B |

Chunk bersama `finance-pipeline`: **12.533 B / 4.439 B Brotli**
(dimuat hanya oleh halaman tool kategori ini). Muatan pihak
ketiga satu-satunya: **JsBarcode 3.12.3 = 64.110 B / 9.795 B
Brotli**, lazy dan dirujuk HANYA dari graf skrip halaman
#140 (impor dinamis di dalam chunk tool-nya; tidak muncul di
HTML halaman mana pun) — subsetting per simbologi yang diukur
tahap riset tidak dipakai karena chunk all-format lazy sudah
cukup kecil; marked+DOMPurify #142 tetap chunk bersama lazy
Kategori 3 yang sudah ada.

**Audit search (pelajaran DSG-7):** indeks memuat 8/8 tool dan
17/17 kueri representatif peringkat 0 lewat search.wasm
sungguhan (invoice, kwitansi, bunga majemuk, investasi, kpr,
cicilan, amortisasi, margin, markup, break-even, tarif
freelance, barcode, ean-13, pomodoro, timer fokus, catatan,
scratchpad); generator membaca `keywords ?? tags` dan kedelapan
tool memakai `tags`. llms.txt: heading kategori + 8/8 tool.
Glyph 8/8 slug. **Audit gradien final: 194 entri / 184 unik;
9 pasangan baru (kategori `#059669→#0f766e` + 8 tool) unik
terhadap seluruh peta; 8 grup duplikat semuanya pasangan lama.**

**Regresi bg-jobs pada dist final (kewajiban ekstraksi
`notify.ts`, delta 10-13):** job image-compressor menyelesaikan
ke status `done` di registry dan JobDock menampilkan "Selesai"
— perilaku identik pasca-ekstraksi, dibuktikan ulang di FIN-8
sesudah pembuktian FIN-6.

**Audit sentuh @390px (terukur):** semua kontrol primer dan
chip ≥44px di 8/8 halaman; primer spesifik: tombol Cetak #135
= 52px, tombol unduh #140 = 52px, tombol mulai/jeda #141 =
56px, tombol catatan baru #142 = 48px. Pengecualian dicatat apa
adanya: (1) input checkbox opt-in template #135 ter-render
26×26px, tetapi dibungkus `<label>` 327×84px terukur — target
ketuk efektifnya adalah label penuh yang mengaktifkan checkbox;
(2) tautan silang teks inline di prose (tinggi teks 16px) pada
#138/#140/#141/#142 — hyperlink isi, pola situs-wide yang sama
dengan pengecualian tercatat MAT-7, bukan kontrol/chip.

**Cleanup ponytail (sebelum build final, jadi build memuat kode
bersih):** 0 simbol mati total di finance-pipeline; 3 helper
internal-only didemosi dari ekspor publik berbukti grep 0
rujukan eksternal (`TERBILANG_MAX_EXCLUSIVE` di terbilang.ts,
`formatTanggalID` di invoice.ts, `newNoteId` di scratchpad.ts —
ketiganya hanya dipakai di berkasnya sendiri); ekspor tipe
dibiarkan (permukaan API, terhapus saat kompilasi). Suite
finance diuji ulang pasca-cleanup sebelum build (161 tes hijau).
Grep final: paket `terbilang` tidak terpasang (package.json +
lockfile + node_modules = 0), konstanta pajak di graf #139 = 0
(hanya komentar penyebutan rezim tanpa angka), pola decrement
timer di pomodoro.ts = 0, `jsbarcode` tepat `3.12.3`.

**Status akhir register UNVERIFIED — tidak ada yang terpromosi
diam-diam menjadi fakta:**

- **Tertutup sebelum kategori dibangun:** U2 → F18 oleh
  verifikasi penulis spec (PP 20/2026 dari JDIH BPK).
- **Terjawab oleh keputusan tercatat / ketiadaan yang
  dinyatakan:** U1 (utilisasi tetap UNVERIFIED sebagai fakta;
  default 60% adalah keputusan produk berlabel "asumsi awal —
  bukan standar" di UI, delta 10-11); U3 (tabel NPPN TIDAK
  ditanam — #139 hanya menyebut rezimnya ada, tanpa persentase);
  U4 (quiet zone ≥10× lebar bar adalah **kebijakan tool
  berlabel** di UI dan bagian dari SVG/unduhan, bukan klaim
  angka standar ISO); U6 (instruksi dialog cetak #135 ditulis
  generik); U7 (dataset pasar TIDAK ada di v1 — inflasi/return
  adalah input asumsi berlabel).
- **Terbawa sebagai label jujur:** U5 (status pemeliharaan
  upstream JsBarcode tidak diperiksa — tidak memengaruhi
  putusan; paket ter-pin eksak dan ter-vendor lewat npm); U8
  (kuota localStorage ±5 MB tetap **asumsi berlabel** di UI
  #141/#142 + `QuotaExceededError` tertangkap sebagai pesan,
  bukan crash).

**Penundaan kategori ini (tercatat, bukan disembunyikan):**
timer #141 berlingkup halaman-terbuka di v1 (dinyatakan di UI:
tanpa akun/sinkronisasi/persistensi lintas halaman); tabel
NPPN tidak ditanam (U3); quiet zone sebagai kebijakan, bukan
klaim standar (U4).
