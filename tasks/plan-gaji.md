# Plan — Fase 2 Ekspansi: Kategori 14 Kalkulator Gaji, Pajak & UMKM

Spek: docs/concepts/kategori-14-kalkulator-gaji-pajak-umkm/spec.md ·
Delta + peta dataset: docs/plans/14-kalkulator-gaji-pajak-umkm.md ·
Todo: tasks/todo-gaji.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 2 =
Kategori 14 (13 tool), sesudah Fase 1 (platform FAQ/tags +
Kategori 13) selesai lokal di `ae7a787`. Arsitektur (spec §3):
**13/13 JavaScript, nol modul Wasm baru, nol dependensi baru yang
direncanakan** — gerbang ukuran kategori adalah dataset JSON lazy
per halaman tool, diukur dari dist. Mesin bersama
`src/lib/id-payroll/` (TER PPh 21 + BPJS + rekalkulasi Desember
Pasal 17) ditulis sekali di GAJ-1, dipakai `gaji-bersih` +
`slip-gaji` + PPh THR/pesangon. Pakai ulang existing:
`finance-pipeline/` (money, terbilang, amortization integer rupiah,
invoice pola cetak + opt-in profil, margin), dataset libur SKB,
pipeline CSV proyek.

Aturan mengikat semua sprint: 100% client-side, zero-upload, zero
backend; **tidak ada angka tarif dari incumbent/blog/ingatan model**
— dataset beku bertanggal + ter-hash dari sumber resmi bernama
(peta dataset di delta doc), label provenans di dekat hasil, setiap
preset dapat diedit manual (suntingan = "tarif kustom"), banner
tarif-basi melewati `validUntil`/umur snapshot; hasil selalu
estimasi berlabel, bukan ketetapan/slip resmi/tagihan Samsat-PLN;
integer rupiah per komponen, jumlah segmen = total tampil;
ATURAN PEMILIK 1 — interaktif & animatif per konsep spec §4 (slider
menggerakkan rincian hidup, bukan form→tombol→teks; form statis =
gagal DoD); ATURAN PEMILIK 2 — mobile UX dirancang (sentuh ≥44px
termasuk chip, primer ≥52px zona ibu jari, ringkasan hasil sticky,
slider berpasangan input angka, `inputmode="numeric"` rupiah
terformat hidup, audit 390px 0 meluber keadaan terisi = lantai);
screenshot desktop + mobile keadaan terisi diperiksa mata sebelum
commit; FAQ tampil = FAQ schema persis; keywords = tags identik per
tool baru; CSP/`_headers` tanpa perubahan; beranda & katalog
0-Wasm dan 0 chunk kategori ini; commit lokal Bahasa Indonesia per
unit terverifikasi, push + deploy per milestone atas persetujuan
Aris. **Ritme update regulasi (spec §8.1) belum terkonfirmasi Aris**
— rencana membuat update jadi swap dataset dan menamai cadence-nya
(delta D-9); tidak ada cron/hook dibuat sebelum konfirmasi itu.

Basis hitungan (terverifikasi 2026-12-13): 189 tool / 14 kategori /
sitemap 204 loc / build 205 halaman. Target akhir Fase 2: **202
tool, 15 kategori, sitemap 218 loc (202 + 15 + 1), build 219
halaman (218 + 404)**. GAJ-1 tidak mengubah aritmetika; shell
kategori mendarat bersama tool pertama GAJ-2 (kategori 15 sejak
GAJ-2). Census responsive = halaman build × 3 lebar (360/390/768),
dihitung ulang dari keluaran audit tiap sprint (akhir 219 × 3 =
657 cek).

## Sprint GAJ-1 — Freeze dataset payroll + mesin id-payroll

Tanpa tool baru; fondasi yang membuat seluruh klaster karyawan
murah dan jujur. Freeze dari sumber resmi (peta dataset): tabel TER
kategori A/B/C + pemetaan PTKP→kategori + aturan pembulatan
(PP 58/2023 + PMK via DJP/JDIH), PTKP + lapisan Pasal 17 + biaya
jabatan bila dimodelkan (UU PPh/UU HPP via JDIH/DJP), tarif +
plafon BPJS Kesehatan/JHT/JP/JKK/JKM dua sisi (BPJS Kesehatan/BPJS
Ketenagakerjaan + Perpres/PP berlaku; plafon JP Maret 2026 U1
diverifikasi resmi, `validUntil` Maret berikutnya). Skrip
`scripts/freeze-id-payroll.mjs` berasersi keras menulis dataset
`src/data/` bermeta provenans + sha256 (delta D-4). Mesin
`src/lib/id-payroll/`: lookup TER, BPJS berplafon, rekalkulasi
Desember Pasal 17, integer rupiah per komponen, tarif kustom
sebagai input. Gerbang: fixture contoh perhitungan resmi DJP/BPJS
hijau (bukan incumbent); aritmetika tetap 189/14/204/205.

## Sprint GAJ-2 — Komponen rincian bersama + shell kategori + gaji-bersih

Komponen bersama spec §3 dibangun di pemilik pertamanya: stacked
bar rincian, kartu stat count-up, ringkasan sticky mobile, banner
tarif-basi, label provenans dataset, input rupiah terformat —
mekanisme bersama, presentasi per tool tetap dirancang sendiri.
Shell kategori: nama "Kalkulator Gaji, Pajak & UMKM", slug
`kalkulator-gaji-pajak-umkm`, gradien `#15803d → #a16207`,
CATEGORY_INTROS 2 paragraf spec §1.D. `gaji-bersih` (spec §4.1,
jangkar kategori): slider gaji logaritmik + input rupiah
menggerakkan batang rincian hidup, chip PTKP memindahkan kategori
TER ber-badge, saklar biaya perusahaan batang pembanding, panel
rekalkulasi Desember linimasa 12 bulan, contoh berlabel hidup,
primer sticky "Buat slip gaji dari angka ini". Registry (keywords =
tags, FAQ spec §4.1), glyph + gradien ter-audit, internal link
slip/thr/lembur/kpr/freelance (tautan ke tool belum lahir menyusul
di sprint pemiliknya, tanpa tautan mati).

## Sprint GAJ-3 — slip-gaji

Pratinjau dokumen hidup A5/A4 sticky mini-preview mobile (spec
§4.5): baris komponen tambah/hapus/urut seret + naik/turun ≥44px,
saklar hitung potongan otomatis dari `id-payroll` yang sama vs
manual, batch CSV v1 (delta D-3: parser CSV proyek, daftar slip
cetak berurutan, pratinjau per karyawan), profil perusahaan opt-in
`free.*.v1` dapat dihapus, cetak→PDF vektor pola invoice, terbilang.
Anti-pemalsuan mengikat: peringatan workspace + kaki cetak, bukan
slip resmi/bukti terverifikasi, tanpa stempel/tanda tangan palsu.
Menerima angka dari `gaji-bersih` lewat parameter lokal.

## Sprint GAJ-4 — kalkulator-thr + kalkulator-lembur

Freeze aturan THR (Permenaker THR keagamaan berlaku, JDIH Kemnaker;
metode PPh penghasilan tidak teratur PP 58/2023 + PMK via DJP) dan
lembur (PP waktu kerja/pengupahan + Permenaker pelaksana, JDIH;
pembagi 173, tangga pengali, batas jam) — nomor persis U6 dan kabar
UU 2026 U2 diverifikasi dari teks resmi sebelum angka ditanam.
THR (spec §4.2): linimasa masa kerja 0–12+ bulan terisi animasi,
penanda 1/12 bulan menyala, batang kotor→PPh→bersih, kartu tenggat
H-7, salin rincian WhatsApp; <1 bulan keadaan jujur belum berhak.
Lembur (spec §4.3): papan jam per hari stepper ≥44px, segmen pengali
berwarna per jam, saklar pola 5/6 hari, dataset SKB menandai libur
berlabel, indikator batas jam kuning. Penarikan musim THR delta D-7
hanya bila Lebaran mendekat dan dicatat.

## Sprint GAJ-5 — kalkulator-pesangon + kwitansi-umkm

Freeze tangga UP/UPMK + faktor pengali per alasan PHK + komponen
UPH (UU Ketenagakerjaan sebagaimana diubah + PP PHK berlaku, JDIH)
dan lapisan PPh final pesangon (UU PPh/PP via DJP); U2/U6
diverifikasi teks resmi. Pesangon (spec §4.4): linimasa masa kerja
bertahun menggerakkan batang UP/UPMK/UPH berlabel ambang, kartu
alasan PHK mengubah faktor terlihat, baris UPH tambah, total
kotor/PPh final/bersih + terbilang, unduh rincian PDF; nada tenang,
bukan nasihat hukum, arahan Disnaker/bipartit dekat hasil.
Kwitansi (spec §4.6): pratinjau struk thermal 58/80 mm toggle
animasi lebar + A5, item/stepper qty satu tangan, kembalian
count-up, chip metode bayar (QRIS hanya label), cap LUNAS, nomor
urut harian, profil toko opt-in, cetak + salin teks WhatsApp;
kalimat pemilih dua arah vs mode kwitansi invoice (spec §1.B).

## Sprint GAJ-6 — harga-jual-umkm + pajak-umkm

Freeze preset fee marketplace/ojol dari halaman bantuan resmi tiap
platform (URL di meta, label tanggal dicek, U3; delta D-6) dan
ketentuan PPh final UMKM (PP berlaku + PMK via DJP/JDIH; kelayakan
U2/U6 diverifikasi resmi). Harga jual (spec §4.7): batang untung
hidup HPP/fee/diskon/untung berubah warna melewati nol, chip
platform preset dapat diedit ("fee kustom"), mode harga aman margin
target + pembulatan psikologis, panel BEP persilangan garis,
banding dua platform batang kembar. Pajak UMKM (spec §4.8): tabel
12 bulan hidup, batang kumulatif melintasi ambang bebas orang
pribadi, saklar orang pribadi/badan, peringatan melewati plafon
kelayakan, unduh pengingat setor .ics lokal (SKB menggeser hari
libur berlabel), isi cepat slider rata-rata.

## Sprint GAJ-7 — bphtb-pbb + simulasi-kpr

Freeze kerangka BPHTB/PBB (UU HKPD, JDIH) + preset NPOPTKP/
NJOPTKP/tarif hanya kota yang Perda-nya terverifikasi (JDIH daerah;
U5, delta D-5 — cakupan v1 tercapai dilaporkan apa adanya, sisanya
input manual berlabel). BPHTB/PBB (spec §4.9): slider harga
menggerakkan batang total biaya peralihan (harga vs dana disiapkan
dua angka), chip kota preset berlabel sumber Perda, tab BPHTB |
PBB | Total, saklar pembeli pertama/waris/hibah berlabel dapat
diedit, biaya notaris kisaran estimasi dapat diedit. KPR (spec
§4.10): slider harga/DP% saling mengunci, kurva saldo pita
fixed/floating + tebing cicilan, kartu DSR meter zona berlabel
patokan, panel biaya awal menaut BPHTB, banding dua penawaran;
jadwal `amortization.ts` existing, tanpa dataset bunga bank, tanpa
lead-gen; patokan LTV hanya bila terverifikasi peraturan BI
berlabel tanggal (delta D-3).

## Sprint GAJ-8 — pajak-kendaraan + token-listrik + patungan

Freeze kerangka PKB/opsen (UU HKPD) + tarif/progresif/denda hanya
provinsi terverifikasi Perda-nya + SWDKLLJ (Jasa Raharja/PMK) +
kode plat (peraturan Kapolri); tarif PLN per golongan + periode
(Permen ESDM + penyesuaian triwulanan ESDM/PLN, U4, `validUntil`
akhir triwulan) + PPJ preset daerah berlabel/edit + ketentuan
materai/admin token. Pajak kendaraan (spec §4.11): plat digambar
kotak karakter, daerah registrasi muncul animasi + preset tarif
berlabel, slider NJKB batang PKB/opsen/SWDKLLJ, linimasa denda per
bulan terlambat, saklar pemutihan berlabel jujur; bukan tagihan
Samsat. Token listrik (spec §4.12): chip nominal → kWh count-up +
batang potongan PPJ/materai, kartu golongan tarif, mode target
kWh, daftar alat watt × jam batang biaya terurut. Patungan (spec
§4.13): avatar orang + chip ikut-item ≥44px, batang bagian per
orang menutup persis integer rupiah sisa berlabel, slider
pajak/servis proporsional, mode arisan seret/acak + tabel putaran +
.ics opsional, salin WhatsApp. Ukuran chunk dataset plat diukur
dari dist (delta D-8).

## Sprint GAJ-9 — Integrasi akhir Fase 2

FAQ 13 tool lengkap tampil = schema persis (audit programatik
registry vs dist), audit gradien 13 pasangan per-tool + kategori
nol tabrakan dua arah, glyph 13/13 unik, internal linking
menyeluruh (antar-saudara + pasangan Keuangan existing berkalimat
pemilih spec §1.B + tautan tertunda sprint awal), halaman kategori
13 kartu + beranda/katalog, sitemap/llms.txt otomatis terverifikasi
dari registry (202 alat + seksi kategori), asersi nol tautan mati
seluruh dist pola KAR-8, pencarian kedua jalur posisi 0 kueri
representatif 13 tool, census + regresi + aritmetika akhir
202/15/218/219 dari dist, screenshot review 13 tool keadaan terisi
desktop + mobile, adendum delta doc (termasuk status konfirmasi
ritme update D-9 dan cakupan preset daerah tercapai). Milestone
siap push + deploy — eksekusi hanya atas persetujuan Aris (approval
card), bukan bagian sprint ini.

## Penutup Fase 2 (GAJ-9, 2026-12-13)

Seluruh sprint GAJ-1..GAJ-9 selesai lokal; aritmetika akhir
terassert dari dist segar 202/15/218/219, regresi 1.694 tes
hijau, census 657 pemeriksaan 0 meluber, pencarian dua jalur
posisi 0 13/13 tool, audit sentuh 343 kontrol 0 pelanggaran,
screenshot desktop + mobile 13 tool + kategori diperiksa mata.
Detail gate, kanibalisasi, cakupan preset, register UNVERIFIED
terkonsolidasi, dan kebutuhan cadence D-9 ada di penutup
tasks/todo-gaji.md + adendum docs/plans/14-kalkulator-gaji-pajak-umkm.md.
Push + deploy milestone gabungan Fase 1 + Fase 2 menunggu
approval card Aris.
