# Rencana Fase 2 Ekspansi — Kategori 14: Kalkulator Gaji, Pajak & UMKM (13 Tool)

Sumber konsep: `docs/concepts/kategori-14-kalkulator-gaji-pajak-umkm/spec.md`
(13 tool: `gaji-bersih`, `kalkulator-thr`, `kalkulator-lembur`,
`kalkulator-pesangon`, `slip-gaji`, `kwitansi-umkm`, `harga-jual-umkm`,
`pajak-umkm`, `bphtb-pbb`, `simulasi-kpr`, `pajak-kendaraan`,
`token-listrik`, `patungan`) + indeks ekspansi
`docs/concepts/ekspansi-20261212/README.md`. Perintah pemilik
(Aris, 2026-12-12): "kerjakan semua" — 86 tool ekspansi dibangun
bertahap; **Fase 2 = Kategori 14** (Fase 1 prasyarat platform +
Kategori 13 selesai lokal di `ae7a787`). Dokumen ini mencatat delta
adaptasi + urutan sprint + peta dataset regulasi; semantik per tool
tetap milik spec konsep (Single Source of Truth). Rencana sprint:
`tasks/plan-gaji.md` · Todo: `tasks/todo-gaji.md`.

**Putusan headline spec yang tidak dilunakkan:** 13/13 JavaScript
murni, nol Wasm baru, nol dependensi baru yang direncanakan; tidak
ada angka tarif disalin dari incumbent/blog/ingatan model — setiap
angka ditranskripsi dari sumber resmi bernama ke dataset beku
bertanggal + ter-hash; semua hasil estimasi berlabel di dekat hasil,
bukan ketetapan; data gaji/omzet tidak pernah meninggalkan perangkat.

## Basis & target aritmetika (dihitung dari komposisi)

Basis Fase 2 terverifikasi (HEAD `ae7a787`, tree bersih, registry
189 berkas `src/content/tools/*.json`): **189 tool / 14 kategori /
sitemap 204 loc / build 205 halaman** (sitemap = tool + kategori +
beranda; build = sitemap + 404). Aritmetika spec §1.E (179→192)
sudah superseded oleh urutan fase — komposisinya sama, basisnya
bergerak (Delta D-1).

| Besaran | Basis | Sesudah Fase 2 | Aritmetika |
| :--- | :--- | :--- | :--- |
| Tool | 189 | **202** | 189 + 13 |
| Kategori | 14 | **15** | 14 + 1 |
| Sitemap (loc) | 204 | **218** | 202 + 15 + 1 |
| Halaman build | 205 | **219** | 218 + 1 (404) |

GAJ-1 (freeze + mesin, tanpa tool) tidak mengubah aritmetika.
Shell kategori mendarat bersama tool pertama (GAJ-2), sehingga
kategori menjadi 15 sejak GAJ-2. Census responsive terparameterisasi
dari `dist/` (halaman build × 3 lebar 360/390/768; akhir Fase 2 =
219 × 3 = 657 cek) — dihitung ulang dari keluaran audit tiap
sprint, bukan diasumsikan.

## Status verifikasi tahap perencanaan (2026-12-13, dijalankan)

- **Registry & slug:** 189 entri; ketiga belas slug final spec §1.C
  **nol tabrakan** terhadap registry aktual (dihitung programatik).
- **Gradien kategori** `#15803d → #a16207`: bebas tabrakan pasangan
  dua arah terhadap 214 kemunculan / 204 pasangan unik di
  `src/lib/categories.ts` saat ini (spec mengaudit 203/193 pada basis
  179; audit ulang di basis 189 tetap bersih). 13 pasangan gradien
  per-tool = kewajiban sprint pemilik + audit akhir GAJ-9, metode
  sama persis.
- **Platform Fase 1 sudah nyata di kode** (spec §2/§8.3 tertutup,
  Delta D-2): `faqJsonLd()` di `src/lib/seo.ts` + blok FAQ terlihat
  ToolLayout (Delta P-1); `tags` + `faq` di skema
  `src/content.config.ts`, union keywords+tags ter-dedupe di palet
  SiteNav DAN `scripts/build-search-index.mjs` lewat
  `src/lib/search-terms.ts` (Delta P-2). Fase 2 tidak butuh Sprint 0
  platform; tool baru tetap menulis keywords = tags identik + FAQ
  spec §4 di entri registry-nya.
- **Pola freeze dataset Fase 1** (yang digeneralisasi Fase 2,
  Delta D-4): skrip `scripts/freeze-*.mjs` dengan asersi keras
  (jumlah, hierarki, sampel silang) menulis JSON `src/data/` bermeta
  provenans — `id-holidays.json` (`frozenAt`, `sourceSha256`,
  catatan verifikasi), `kode-wilayah.json` (`frozenAt`,
  `legalSource`, `transcription`), dataset seleksi KAR-5 dengan
  `validUntil` + pita kedaluwarsa. Build tidak pernah fetch.
- **Mesin pakai-ulang terverifikasi ada:** `finance-pipeline/`
  (`money.ts`, `terbilang.ts`, `amortization.ts` integer rupiah
  #137, `invoice.ts` pola cetak→PDF + opt-in profil, `margin.ts`),
  dataset libur SKB `src/data/id-holidays.json`, pipeline CSV proyek.
- **Asersi tautan mati** pola `tests/karier-kar8.test.mjs` (nol
  tautan mati `/tools|/kategori` di seluruh dist) dipakai ulang dan
  diperluas di GAJ-9.

## Delta & keputusan (nomor, dapat diarahkan ulang Aris)

### Delta D-1 — Basis aritmetika spec superseded oleh urutan fase
Spec §1.E menghitung dari basis live 179 (192/14/207/208). Fase 1
sudah mendarat lokal (189/14/204/205), jadi Fase 2 berakhir
**202/15/218/219**. Bukan perubahan scope: delta +13 tool, +1
kategori, +14 sitemap/build persis seperti spec.

### Delta D-2 — Prasyarat platform spec sudah selesai di Fase 1
FAQPage JSON-LD + blok FAQ terlihat dan skema `tags` (spec §2
temuan registry, §8.3, indeks prasyarat 1–2) dibangun sekali di
Fase 1 Sprint 0. Fase 2 langsung memakai: FAQ per tool dari spec §4
masuk registry, schema = teks tampil persis, keywords = tags
identik, tes pencarian kedua jalur per sprint pemilik.

### Delta D-3 — Keputusan pemilik spec §8 yang diadopsi per rekomendasi
Diambil sesuai rekomendasi spec di bawah perintah "kerjakan semua",
tercatat agar Aris bisa mengarahkan ulang sebelum sprint pemiliknya:
(§8.2) preset daerah v1 hanya yang Perda-nya terverifikasi saat
freeze, sisanya input manual berlabel; (§8.3) FAQPage ya — sudah
terbangun Fase 1; (§8.4) batch CSV `slip-gaji` masuk v1 (parser CSV
proyek sudah ada; bila waktu sempit yang dipotong batch-nya, bukan
mesin otomatis PPh/BPJS); (§8.5) patokan LTV/DP KPR hanya bila
dikutip dari peraturan Bank Indonesia berlaku berlabel tanggal —
bila verifikasi tidak sempat, tidak ditampilkan sama sekali;
(§8.6) tiga slug diubah penulis konsep (`kalkulator-lembur`,
`kalkulator-pesangon`, `kwitansi-umkm`) diterima. **Pengecualian:
§8.1 ritme update regulasi TIDAK dianggap terkonfirmasi** — lihat
D-9.

### Delta D-4 — Format freeze dataset diseragamkan dari realitas Fase 1
Setiap dataset regulasi Fase 2: transkripsi manual dari teks resmi
→ `scripts/freeze-<dataset>.mjs` (asersi keras: bentuk, rentang,
monotonisitas tabel, sampel silang contoh resmi; gagal = exit
non-nol, tidak menulis) → JSON `src/data/id-<domain>.json` bermeta
`{ dataset, sumberResmi, nomorAturan, tanggalBerlaku, validUntil?,
frozenAt, sha256 }` → fixture contoh perhitungan resmi hijau →
label provenans di UI dekat hasil ("Tarif per [tanggal berlaku] ·
sumber [resmi] · snapshot [frozenAt] — bisa diedit manual").
`validUntil` diisi bila tanggal perubahan berikutnya diketahui
(plafon JP Maret, triwulan PLN); melewatinya (atau melewati umur
maksimum snapshot per tool) menyalakan banner tarif-basi spec §2.5,
diuji dengan jam dimock. Build tidak fetch apa pun; memperbarui
tarif = menjalankan ulang freeze + commit dataset (swap dataset,
bukan edit kode tool).

### Delta D-5 — Angka bergantung daerah tidak pernah jadi "tarif nasional"
BPHTB/PBB (NPOPTKP/NJOPTKP/tarif), PKB progresif + denda, dan PPJ
berbeda per daerah (spec U5). Penanganan jujur yang mengikat:
preset chip hanya untuk daerah yang Perda/ketentuannya benar-benar
diverifikasi saat freeze (target awal spec §8.2: Jabodetabek + ibu
kota provinsi yang dokumennya terjangkau JDIH), setiap preset
berlabel nama daerah + nomor/tanggal Perda; daerah lain = parameter
yang dapat diedit pengguna dengan label "isi dari Perda daerahmu";
default manual tidak pernah dipresentasikan sebagai kebenaran
universal. Cakupan preset v1 yang benar-benar tercapai dilaporkan
apa adanya di todo sprint pemiliknya — menjanjikan 514 daerah
adalah kegagalan konsep.

### Delta D-6 — Fee marketplace: sumber resmi platform, paling cepat basi
Preset fee hanya dari halaman bantuan resmi tiap platform (URL
dicatat di meta dataset), berlabel tanggal dicek, setiap persen
dapat diedit (suntingan = badge "fee kustom"). Umur maksimum
snapshot terpendek di kategori; banner basi adalah perilaku yang
dirancang. Tidak ada scraping, tidak ada angka dari blog seller.

### Delta D-7 — Penarikan musim THR
Sesuai spec §5: bila Lebaran mendekat sebelum kategori selesai,
`kalkulator-thr` boleh ditarik ke depan sesudah `id-payroll`
(GAJ-1) — satu-satunya penarikan urutan yang dibenarkan musim, dan
harus live jauh sebelum Ramadan agar terindeks. Keputusan penarikan
dicatat di todo; urutan default rencana ini tidak menariknya.

### Delta D-8 — Gerbang ukuran kategori = dataset per halaman
13/13 JS, nol Wasm, nol dependensi baru. Dataset JSON lazy hanya di
halaman tool pemiliknya; ukuran chunk per halaman tool diukur dari
`dist/` (raw + gzip) dan dilaporkan di todo sprint pemiliknya —
dataset kode plat adalah yang berpotensi terbesar dan wajib
dilaporkan eksplisit. Beranda/katalog/halaman kategori 0 chunk
kategori ini. Library baru apa pun yang ternyata dibutuhkan melewati
gerbang lisensi+ukuran proyek dan dicatat sebagai delta baru, tidak
diselundupkan.

### Delta D-9 — Ritme update regulasi: komitmen Aris masih harus dikonfirmasi
Spec §8.1 + keputusan terkonsolidasi indeks #1 adalah keputusan
kunci kategori ini dan **belum terkonfirmasi Aris** — perintah
"kerjakan semua" mengizinkan pembangunan, bukan otomatis
mengikatkan ritme pemeliharaan bertahun-tahun. Rencana ini membuat
update semurah mungkin (swap dataset beku + fixture, D-4) dan
menamai kebutuhan cadence-nya secara eksplisit: **review
triwulanan** (tarif PLN, fee marketplace, plafon BPJS, pengumuman
DJP/Kemnaker/ESDM), **review tahunan Januari–Maret** (plafon JP
Maret, PTKP/TER bila berubah, dataset SKB tahun baru), **review
pemicu peristiwa** (publikasi UU/PP/Permen/Perda resmi yang
menyentuh peta dataset di bawah — pemicunya publikasi resmi, bukan
berita); tiap review menghasilkan commit dataset baru atau catatan
"dicek [tanggal], tidak berubah" yang memperbarui label snapshot.
Eksekusi review adalah tugas terjadwal Muse yang melaporkan per
dataset; deploy perubahan tarif atas persetujuan Aris seperti
milestone biasa. **Yang masih milik Aris untuk dikonfirmasi:
menyetujui ritme ini sebagai komitmen.** Tanpa ritme itu, banner
tarif-basi menyala permanen di tool terdampak dan grade kategori
turun satu tingkat (peringatan riset K2) — kategori tetap jujur,
tetapi tidak boleh dipromosikan sebagai "tarif terkini". Rencana ini
tidak membuat cron/hook apa pun; penjadwalan review menunggu
konfirmasi Aris.

## Peta dataset regulasi (angka → sumber resmi → sprint freeze)

Tidak ada nilai tarif di rencana ini — nilai lahir di sprint freeze
dari sumber resmi bernama. Metode bekukan seragam Delta D-4.
"Ragu/daerah" = sumber resmi diragukan atau angka bergantung daerah
(penanganan D-5/D-6).

| Angka yang dibutuhkan | Sumber resmi verifikasi | Sprint | Ragu / daerah? |
| :--- | :--- | :--- | :--- |
| Tabel TER PPh 21 kategori A/B/C, pemetaan PTKP→kategori, aturan pembulatan | PP 58/2023 lampiran + PMK pelaksana, via DJP (pajak.go.id) / JDIH | GAJ-1 | Tidak |
| PTKP per status, lapisan tarif Pasal 17, biaya jabatan bila dimodelkan | UU PPh sebagaimana diubah UU HPP, via JDIH/DJP | GAJ-1 | Tidak |
| Tarif BPJS Kesehatan/JHT/JP/JKK/JKM (karyawan + pemberi kerja), plafon upah Kesehatan & JP | BPJS Kesehatan, BPJS Ketenagakerjaan, Perpres/PP yang berlaku | GAJ-1 | Plafon JP Maret 2026 UNVERIFIED (U1) sampai dicek resmi; `validUntil` Maret berikutnya |
| Aturan THR: ambang masa kerja, proporsional, komponen upah, tenggat H-7; metode PPh 21 penghasilan tidak teratur | Permenaker THR keagamaan yang berlaku (JDIH Kemnaker); PP 58/2023 + PMK via DJP | GAJ-4 | Nomor/tahun persis UNVERIFIED (U6) — kutip teks resmi, bukan ingatan |
| Lembur: pembagi 173, tangga pengali hari kerja/libur, batas jam, definisi upah dasar | PP waktu kerja/istirahat & pengupahan + Permenaker pelaksana, JDIH | GAJ-4 | Kabar perubahan UU ketenagakerjaan 2026 UNVERIFIED (U2); hanya teks resmi mengubah dataset |
| Pesangon: tangga UP/UPMK, faktor pengali per alasan PHK, komponen UPH; lapisan PPh final pesangon | UU Ketenagakerjaan sebagaimana diubah + PP PHK yang berlaku (JDIH); UU PPh/PP pelaksana via DJP | GAJ-5 | Sama: U2 + U6; faktor dapat diedit berlabel |
| Fee marketplace/ojol per platform/kategori + fee pembayaran | Halaman bantuan resmi tiap platform (Shopee/Tokopedia/TikTok Shop/GrabFood/GoFood), URL di meta | GAJ-6 | **Ragu-cepat-basi** (U3): berubah beberapa kali setahun, beda per kategori/status seller; label tanggal + edit manual (D-6) |
| PPh final UMKM: tarif, plafon omzet kelayakan, fasilitas bebas orang pribadi, jangka pemanfaatan, tenggat setor | PP PPh final UMKM yang berlaku + PMK pelaksana, via DJP/JDIH | GAJ-6 | Kelayakan menurut PP terbaru UNVERIFIED (U2/U6) sampai verifikasi resmi |
| BPHTB: kerangka tarif + NPOPTKP; PBB: NJOPTKP + tarif; preset per kota | UU HKPD (JDIH); Perda tiap kota preset (JDIH daerah / Bapenda) | GAJ-7 | **Bergantung daerah** (U5): preset hanya terverifikasi, sisanya manual berlabel (D-5); biaya notaris = kisaran estimasi dapat diedit, bukan tarif resmi |
| KPR: konvensi amortisasi; patokan LTV/DP bila ditampilkan | Mesin `amortization.ts` existing (integer rupiah); peraturan Bank Indonesia yang berlaku | GAJ-7 | Tanpa dataset bunga bank (input pengguna berlabel asumsi); LTV hanya bila terverifikasi BI (D-3) |
| PKB + tarif progresif per provinsi, opsen PKB, denda keterlambatan; SWDKLLJ | UU HKPD; Perda provinsi (Bapenda/JDIH provinsi); ketentuan Jasa Raharja/PMK | GAJ-8 | **Bergantung provinsi** (U5): preset hanya terverifikasi, sisanya edit manual; pemutihan tidak pernah diklaim sedang berlaku |
| Kode wilayah plat nomor (huruf → daerah registrasi) | Peraturan Kapolri tentang registrasi kendaraan | GAJ-8 | Dataset lokal, bukan cek Samsat; ukuran chunk diukur (D-8) |
| Tarif PLN per kWh per golongan + periode berlaku; PPJ; materai/admin token | Permen ESDM tarif tenaga listrik + penyesuaian triwulanan ESDM/PLN resmi; ketentuan PPJ daerah | GAJ-8 | Tarif triwulan berjalan UNVERIFIED (U4); PPJ **bergantung daerah** (preset berlabel + edit); `validUntil` akhir triwulan |
| Hari libur nasional/cuti bersama (lembur, konteks THR, geser .ics pajak-umkm) | Dataset SKB produksi `src/data/id-holidays.json` | Sudah ada | Dipakai apa adanya berlabel snapshot; tanggal hari raya saran THR hanya dari dataset ini (U8) |

`kwitansi-umkm` dan `patungan` tanpa dataset tarif (terbilang +
pola cetak; pembagian integer rupiah deterministik).

## Urutan sprint Fase 2

Mesin + dataset dulu, permukaan kemudian; klaster karyawan →
UMKM → properti/kendaraan/rumah tangga → integrasi. Detail +
gerbang per sprint di `tasks/plan-gaji.md`; checklist di
`tasks/todo-gaji.md`.

| Sprint | Isi | Tool/kategori kumulatif |
| :--- | :--- | :--- |
| GAJ-1 | Freeze dataset payroll (TER/PTKP/Pasal 17/BPJS) + mesin `src/lib/id-payroll/` + fixture contoh resmi | 189/14 |
| GAJ-2 | Komponen rincian bersama + shell kategori + `gaji-bersih` (jangkar) | 190/15 |
| GAJ-3 | `slip-gaji` (mesin sama, batch CSV v1, anti-pemalsuan) | 191/15 |
| GAJ-4 | Freeze THR/lembur + `kalkulator-thr` + `kalkulator-lembur` | 193/15 |
| GAJ-5 | Freeze pesangon + `kalkulator-pesangon` + `kwitansi-umkm` | 195/15 |
| GAJ-6 | Freeze fee marketplace + PPh final UMKM; `harga-jual-umkm` + `pajak-umkm` | 197/15 |
| GAJ-7 | Freeze preset BPHTB/PBB terbatas + `bphtb-pbb` + `simulasi-kpr` | 199/15 |
| GAJ-8 | Freeze PKB/plat/PLN + `pajak-kendaraan` + `token-listrik` + `patungan` | 202/15 |
| GAJ-9 | Integrasi: FAQ 13 tool, gradien per-tool, internal linking, gerbang akhir 202/15/218/219 | 202/15 |

Mekanisme bersama dibangun di sprint pemilik pertamanya, bukan
spekulatif: `id-payroll` (GAJ-1) dipakai `gaji-bersih` +
`slip-gaji` + PPh THR/pesangon; komponen rincian bersama (GAJ-2:
stacked bar, kartu stat count-up, ringkasan sticky, banner basi,
label provenans, input rupiah) dipakai 13 tool dengan presentasi
per tool tetap dirancang sendiri (spec §4); pola dokumen cetak
invoice dipakai `slip-gaji` + `kwitansi-umkm`; `amortization.ts`
dipakai `simulasi-kpr` tanpa menulis ulang jadwal.

## Register risiko

| # | Risiko | Dampak | Mitigasi / gerbang |
| :--- | :--- | :--- | :--- |
| R-1 | Ritme update regulasi tidak dikonfirmasi/dipegang (D-9) | Tarif basi diam-diam; grade kategori turun | Banner basi + `validUntil` + label snapshot sejak v1; cadence dinamai; konfirmasi Aris dicatat terbuka, bukan diasumsikan |
| R-2 | Angka disalin dari incumbent/blog/ingatan model | Tarif salah tampil sebagai fakta | Freeze hanya dari sumber resmi bernama (peta dataset); fixture contoh resmi; UNVERIFIED tidak tampil di UI |
| R-3 | Preset daerah (NPOPTKP/PKB/PPJ) diklaim nasional | Estimasi menyesatkan daerah lain | D-5: preset terverifikasi berlabel Perda, sisanya manual; cakupan v1 dilaporkan apa adanya |
| R-4 | Fee marketplace berubah sebelum/sesudah live | Harga aman seller salah | D-6: label tanggal dicek, edit manual, umur snapshot terpendek, banner basi |
| R-5 | Plafon JP Maret / triwulan PLN berganti di tengah fase | Dataset lahir sudah basi | `validUntil` + banner; freeze ulang adalah swap dataset murah (D-4); review Jan–Mar/triwulanan (D-9) |
| R-6 | Kabar perubahan UU/PP 2026 (U2) ternyata nyata di tengah build | Aturan THR/lembur/pesangon/UMKM berubah | Hanya teks resmi JDIH mengubah dataset; sprint pemilik memverifikasi ulang sebelum freeze; delta dicatat |
| R-7 | Selisih Rp1 float pada rincian/batang/pembagian | Dokumen rupiah tidak menutup persis | Integer rupiah per komponen (pelajaran #137); tes jumlah segmen = total tampil; sisa patungan terdistribusi berlabel |
| R-8 | Slip gaji disalahgunakan memalsukan penghasilan | Kerugian pihak ketiga; reputasi | Peringatan workspace + kaki cetak, tanpa stempel/tanda tangan palsu, bukan bukti terverifikasi (spec §4.5 mengikat) |
| R-9 | Kanibalisasi SEO vs Keuangan live (kwitansi, KPR, margin) | Dua halaman berebut intent | Garis pemisah spec §1.B + kalimat pemilih dua arah; title/H1 intent-spesifik; slug `kwitansi-umkm` |
| R-10 | Data gaji/omzet/nama karyawan bocor lewat penyimpanan/request | Kepercayaan = produk kategori ini | Zero-upload konstruksi (CSP `connect-src 'self'` utuh, 0 request eksternal); penyimpanan hanya opt-in eksplisit `free.*.v1` dapat dihapus |
| R-11 | Dataset plat/preset membengkakkan chunk halaman | Halaman tool berat, katalog ikut memuat | Lazy per halaman; ukur raw+gzip dari dist (D-8); beranda/katalog/kategori 0 chunk kategori |
| R-12 | Build ±23 menit + runtime restart membunuh build | Gerbang palsu / dist setengah jadi | Satu build sekali jalan; verifikasi baris EXIT + isi dist sebelum rebuild bersih; `astro check` tidak dipakai (hang di VM ini) |

## UNVERIFIED yang diwariskan (spec §7 — jangan dikutip sebagai fakta)

U1 plafon JP/Kesehatan Maret 2026 · U2 perubahan UU/PP 2026
(ketenagakerjaan, UMKM) · U3 fee marketplace/ojol terkini · U4 tarif
PLN triwulan berjalan + PPJ + materai/admin token · U5
NPOPTKP/NJOPTKP per kota + tarif PKB per provinsi · U6 nomor/tahun
persis peraturan pelaksana · U7 volume pencarian semua intent ·
U8 tanggal hari raya tahun berjalan (hanya dataset SKB berlabel).
Tindakan aman per item ada di spec §7 dan menjadi gerbang sprint
pemiliknya pada peta dataset di atas.

## Gerbang setiap sprint (Definition of Done repo + aturan pemilik)

Build lolos (`npm run build`, EXIT terverifikasi) · regresi
`node --test tests/*.test.mjs` hijau · census responsive
`node tests/responsive-audit.mjs` 0 meluber (halaman build × 3
lebar, dihitung ulang tiap sprint) · aritmetika dari `dist/` ·
beranda/katalog 0 `.wasm`/`wasm_exec` dan 0 chunk kategori ini ·
CSP ketat tidak berubah · fixture contoh resmi hijau untuk mesin
yang disentuh · label provenans + banner basi teruji (jam dimock) ·
screenshot desktop + mobile keadaan terisi diperiksa mata sebelum
commit (bukan metrik CDP saja) · sentuh ≥44px termasuk chip,
primer ≥52px, slider selalu berpasangan input angka,
`prefers-reduced-motion` mematikan count-up · FAQ tampil = schema
persis, keywords = tags identik · commit lokal Bahasa Indonesia per
unit terverifikasi; push + deploy hanya per milestone atas
persetujuan Aris.

## Adendum penutup GAJ-9 (2026-12-13)

Fase 2 selesai lokal sesuai rencana: 13/13 JavaScript, nol Wasm
baru, nol dependensi baru (diff `package.json` fase ini nol
baris), CSP/`_headers` tanpa perubahan (diff nol baris).
Aritmetika akhir terassert dari dist build penuh segar (EXIT 0):
**202 tool / 15 kategori / sitemap 218 loc / build 219 halaman**;
regresi 100 berkas / 1.694 tes hijau; census responsive 657
pemeriksaan (219 × 360/390/768) 0 meluber; pencarian palet +
search.wasm posisi 0 untuk 28 kueri representatif 13/13 tool;
FAQ 5 tampil = schema = registry 13/13; keywords = tags 13/13;
gradien 13 pasangan + kategori dan glyph 13/13 nol tabrakan dua
arah; halaman kategori tepat 13 kartu; nol tautan mati seluruh
dist; tautan silang dua arah pasangan bernama spec §1.B lengkap;
beranda + kategori 0 .wasm dan 0 chunk dataset kategori; chunk
JS langsung per halaman tool gzip 15.012–20.803 B, dataset lazy
hanya halaman pemilik (chunk bersama klaster umkm/properti/
thr-lembur tercatat di todo). Audit sentuh mobile: 343 kontrol,
0 di bawah 44px, primer 52px semua. Screenshot desktop + mobile
13 tool + kategori diperiksa mata
(~/workspace/design-screenshots/gaji-9/). Cacat integrasi yang
ditemukan GAJ-9: nol.

Pengecualian jujur yang tetap terbuka: kanibalisasi intent
generik KPR ("cicilan rumah"/"kalkulator kpr" dimenangkan
loan-amortization-calculator, simulasi-kpr kedua) dan seri
"kwitansi online" — ranking tidak di-hack; cakupan preset daerah
v1 terbatas (BPHTB/PBB 2 kota, PKB 2 provinsi, PPJ 1 preset,
fee admin Shopee + ojol manual) sisanya manual berlabel delta
D-5/D-6; register UNVERIFIED 42 entri di meta 10 dataset
(terkonsolidasi di tasks/todo-gaji.md) tidak tampil sebagai
fakta di UI.

Status delta D-9: ritme update regulasi **belum terkonfirmasi
Aris** dan tidak ada cron/hook dibuat. validUntil terdekat
2027-01-01 (PLN triwulan, LTV BI), 2027-03-01 (plafon JP),
2027-03-13 (fee marketplace), snapshot 12 bulan 2027-12-13
untuk dataset lain. Update = swap dataset beku (transkripsi
sumber resmi ke `scripts/data/id-*-source.json` → 
`scripts/freeze-id-*.mjs` berasersi → fixture hijau → build →
commit dataset; deploy per milestone atas persetujuan Aris).
Konfirmasi ritme triwulanan + tahunan Jan–Mar + pemicu
publikasi resmi adalah keputusan Aris yang masih ditunggu;
tanpanya banner tarif-basi menyala permanen sesudah validUntil.

Milestone gabungan Fase 1 + Fase 2 (179 live → 202 lokal) siap
push + deploy atas approval card Aris; tidak dieksekusi di
GAJ-9.
