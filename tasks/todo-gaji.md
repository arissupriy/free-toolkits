# Todo — Fase 2 Ekspansi: Kategori 14 Kalkulator Gaji, Pajak & UMKM

Sumber konsep: docs/concepts/kategori-14-kalkulator-gaji-pajak-umkm/spec.md ·
Delta + peta dataset: docs/plans/14-kalkulator-gaji-pajak-umkm.md ·
Rencana: tasks/plan-gaji.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 2 =
Kategori 14 (13 tool) sesudah Fase 1 selesai lokal `ae7a787`.
Arsitektur: 13/13 JavaScript, nol Wasm baru, nol dependensi baru
direncanakan; mesin bersama src/lib/id-payroll/ + komponen rincian
bersama; pakai ulang finance-pipeline + dataset SKB. Aturan
mengikat: zero-upload; tidak ada angka tarif dari
incumbent/blog/ingatan — dataset beku bertanggal + ter-hash dari
sumber resmi bernama, label provenans dekat hasil, preset dapat
diedit ("tarif kustom"), banner tarif-basi; hasil estimasi
berlabel bukan ketetapan; integer rupiah menutup persis;
interaktif & animatif per tool (form statis = gagal DoD); mobile
UX sentuh ≥44px termasuk chip, primer ≥52px, ringkasan sticky,
slider berpasangan input angka; screenshot desktop + mobile
keadaan terisi sebelum commit; FAQ tampil = schema persis;
keywords = tags identik; CSP utuh; beranda/katalog 0-Wasm dan
0 chunk kategori. Ritme update regulasi spec §8.1 belum
terkonfirmasi Aris (delta D-9) — update dirancang swap dataset,
cadence dinamai, tidak ada cron sebelum konfirmasi. Target akhir
Fase 2: 202 tool / 15 kategori / sitemap 218 / build 219 (basis
189/14/204/205; GAJ-1 tanpa tool, kategori 15 sejak GAJ-2).

Total: **53 item** (GAJ-1: 6 · GAJ-2: 6 · GAJ-3: 6 · GAJ-4: 6 ·
GAJ-5: 6 · GAJ-6: 6 · GAJ-7: 6 · GAJ-8: 7 · GAJ-9: 4 — dihitung
programatik, header = hitungan aktual).

## Sprint GAJ-1 — Freeze dataset payroll + mesin id-payroll
- [x] Artefak perencanaan Fase 2: docs/plans/14-kalkulator-gaji-pajak-umkm.md (delta D-1..D-9, peta dataset regulasi, register risiko R-1..R-12, aritmetika 202/15/218/219) + tasks/plan-gaji.md + tasks/todo-gaji.md (jumlah checkbox header = hitungan programatik ter-assert) — commit perencanaan terpisah sebelum kode GAJ-1
- [x] Freeze TER/PTKP/Pasal 17 dari sumber resmi: tabel TER A/B/C + pemetaan PTKP→kategori + aturan pembulatan (PP 58/2023 + PMK via DJP/JDIH), PTKP + lapisan Pasal 17 + biaya jabatan bila dimodelkan (UU PPh/UU HPP via JDIH/DJP); transkripsi manual teks resmi, nomor aturan dicatat di meta (U6)
- [x] Freeze BPJS dari sumber resmi: tarif Kesehatan/JHT/JP/JKK/JKM sisi karyawan + pemberi kerja dan plafon upah Kesehatan & JP (BPJS Kesehatan/BPJS Ketenagakerjaan + Perpres/PP berlaku); plafon JP Maret 2026 U1 diverifikasi resmi dan validUntil Maret berikutnya diisi — catatan jujur GAJ-1: surat BPJS B/1226/022026 tidak ter-fetch langsung dari domain resmi (UNVERIFIED di meta dataset); nilai Rp11.086.300 dibuktikan hitungan PP 45/2015 Pasal 29 dari plafon lama resmi Rp10.547.400 x 1,0511 (PDB 2025 BPS) bulat bawah Rp100, validUntil 2027-03-01
- [x] scripts/freeze-id-payroll.mjs berasersi keras (bentuk tabel, monotonisitas, rentang, sampel silang contoh resmi; gagal = tidak menulis) → dataset src/data/ bermeta {sumberResmi, nomorAturan, tanggalBerlaku, validUntil, frozenAt, sha256}; build tidak fetch
- [x] src/lib/id-payroll/: lookup TER per kategori, BPJS berplafon dua sisi, rekalkulasi Desember Pasal 17 (kredit TER Jan–Nov), integer rupiah per komponen, tarif kustom sebagai input berlabel; fungsi murni terfixture
- [x] Tes Node fixture contoh perhitungan resmi DJP (TER + rekalkulasi Desember) dan BPJS hijau + hash dataset cocok meta + banner-basi logika validUntil teruji jam dimock; build hijau aritmetika tetap 189/14/204/205 + regresi + commit GAJ-1

## Sprint GAJ-2 — Komponen rincian bersama + shell kategori + gaji-bersih
- [x] Komponen rincian bersama (spec §3): stacked bar rincian, kartu stat count-up (mati di prefers-reduced-motion), ringkasan sticky mobile, banner tarif-basi, label provenans dataset, input rupiah terformat inputmode numeric — mekanisme bersama, presentasi per tool sendiri
- [x] Shell kategori: "Kalkulator Gaji, Pajak & UMKM" slug kalkulator-gaji-pajak-umkm, gradien #15803d → #a16207 + CATEGORY_INTROS 2 paragraf spec §1.D di src/lib/categories.ts
- [x] gaji-bersih (spec §4.1): slider gaji logaritmik + input rupiah menggerakkan batang rincian hidup berlabel segmen, chip PTKP memindahkan kategori TER ber-badge, saklar biaya perusahaan batang pembanding (BPJS pemberi kerja + JKK/JKM), panel rekalkulasi Desember linimasa 12 bulan, tunjangan/iuran baris lipat, contoh berlabel hidup, gaji di bawah ambang TER = PPh 0 berpenjelasan, primer sticky ≥52px "Buat slip gaji dari angka ini" — catatan jujur GAJ-2: slip-gaji belum lahir (GAJ-3), primer menyalin rincian siap tempel dan menyatakannya; tautan parameter lokal dipasang di GAJ-3
- [x] Registry gaji-bersih (keywords = tags identik, FAQ spec §4.1) + glyph + TOOL_GRADIENTS ter-audit tabrakan + pendaftaran komponen [slug].astro + internal link yang sudah lahir (freelance-rate-calculator); tautan slip/thr/lembur/kpr menyusul sprint pemiliknya tanpa tautan mati
- [x] Tes Node (fixture TER per kategori + rekalkulasi Desember; jumlah segmen batang = gaji kotor persis; tarif kustom menandai hasil) + build hijau 190 tool/15 kategori/sitemap 206/build 207 + regresi
- [x] Smoke CDP jalur asli + mobile 390px keadaan terisi 0 meluber + sentuh ≥44px/primer ≥52px terukur + screenshot terisi desktop + 390px diperiksa mata + commit GAJ-2

## Sprint GAJ-3 — slip-gaji
- [x] slip-gaji (spec §4.5): pratinjau dokumen hidup A5/A4 (sticky mini-preview mobile), baris penghasilan/potongan tambah/hapus/urut seret + naik/turun ≥44px, gaji bersih besar + terbilang, contoh berlabel CONTOH hidup
- [x] Saklar potongan otomatis id-payroll (PPh 21 TER + BPJS dari gaji kotor, satu sumber tarif gaji-bersih) vs manual penuh; menerima angka dari gaji-bersih parameter lokal; profil perusahaan opt-in free.*.v1 dapat dihapus; cetak→PDF vektor pola invoice primer ≥52px
- [x] Batch CSV v1 (delta D-3): tempel/unggah CSV karyawan pipeline CSV proyek → daftar slip cetak berurutan + pratinjau per karyawan dapat diketuk; baris bermasalah ditandai tanpa membatalkan lain
- [x] Anti-pemalsuan mengikat: peringatan workspace + kaki dokumen cetak (bukan slip resmi/bukti terverifikasi, pemalsuan tindak pidana), tanpa stempel/tanda tangan perusahaan palsu; data karyawan tidak dikirim, tidak disimpan tanpa opt-in
- [x] Registry slip-gaji (keywords = tags, FAQ spec §4.5) + glyph + gradien ter-audit + internal link gaji-bersih dua arah + invoice-receipt-generator; kwitansi-umkm menyusul GAJ-5
- [x] Tes Node (total slip menutup persis; potongan otomatis = mesin gaji-bersih fixture sama; batch CSV fixture baris rusak) + build hijau 191/15/207/208 + regresi + smoke CDP + screenshot terisi diperiksa mata + commit GAJ-3

## Sprint GAJ-4 — kalkulator-thr + kalkulator-lembur
- [x] Freeze aturan THR + lembur dari teks resmi JDIH (Permenaker THR keagamaan berlaku; metode PPh tidak teratur PP 58/2023 + PMK via DJP; PP waktu kerja/pengupahan + Permenaker pelaksana untuk pembagi 173/tangga pengali/batas jam/upah dasar); nomor persis U6 + kabar UU 2026 U2 diverifikasi resmi sebelum angka ditanam, dataset bermeta + fixture
- [x] kalkulator-thr (spec §4.2): linimasa masa kerja 0–12+ bulan terisi animasi penanda 1/12 bulan menyala, status proporsional→penuh visual, slider upah batang kotor→PPh 21→bersih, chip hari raya konteks label + tanggal ketik (saran SKB berlabel), kartu tenggat H-7, <1 bulan keadaan jujur belum berhak, primer salin rincian WhatsApp ≥52px
- [x] kalkulator-lembur (spec §4.3): papan jam per hari stepper ≥44px, segmen pengali berwarna per jam terlihat kenapa jam berikutnya lebih mahal, saklar pola 5/6 hari, tarif per jam ÷173 kartu stat, dataset SKB menandai libur berlabel snapshot, indikator batas jam kuning berlabel aturan, pengali dapat diedit, primer salin rincian
- [x] Registry 2 tool (keywords = tags, FAQ spec §4.2–4.3) + glyph + gradien ter-audit + internal link gaji-bersih/slip-gaji dua arah; pesangon menyusul GAJ-5
- [x] Tes Node (proporsional 8/12 fixture; tangga pengali hari kerja/libur fixture; batas jam peringatan bukan penolakan) + build hijau 193/15/209/210 + regresi
- [x] Smoke CDP kedua tool + mobile 390px terisi 0 meluber + screenshot terisi diperiksa mata + commit GAJ-4 — catatan jujur GAJ-4: urutan default rencana dijalankan, penarikan musim THR delta D-7 tidak dipakai; UU Pelindungan Ketenagakerjaan 2026 (disebut UU 27/2026 di sumber sekunder) naskah resminya tidak terverifikasi langsung dari JDIH/peraturan.go.id sehingga UNVERIFIED di meta dataset dan tidak mengubah angka, validUntil 2027-12-13 adalah umur maksimum snapshot 12 bulan; teks Permenaker 6/2016 dibaca lengkap dari portal Pemprov Sumbar + Setkab (JDIH Kemnaker langsung tidak ter-fetch), PP 35/2021 dari Lembaran Negara peraturan.go.id, PP 36/2021 dari salinan resmi DPR; peraturan tidak memuat contoh rupiah resmi sehingga fixture adalah hitungan rumus resmi itu sendiri; pecahan bulan masa kerja dan jam libur di luar tangga Pasal 31 adalah konvensi berlabel di UI/meta

## Sprint GAJ-5 — kalkulator-pesangon + kwitansi-umkm
- [x] Freeze pesangon dari teks resmi: tangga UP/UPMK + faktor pengali per alasan PHK + komponen UPH (UU Ketenagakerjaan sebagaimana diubah + PP PHK berlaku, JDIH) + lapisan PPh final pesangon (UU PPh/PP via DJP); U2/U6 diverifikasi resmi, dataset bermeta + fixture, faktor dapat diedit berlabel
- [x] kalkulator-pesangon (spec §4.4): linimasa masa kerja bertahun batang UP/UPMK/UPH berlabel ambang, kartu alasan PHK mengubah faktor terlihat, slider upah, baris UPH tambah (sisa cuti, ongkos pulang), total kotor/PPh final/bersih + terbilang, primer unduh rincian PDF cetak vektor; nada tenang, bukan nasihat hukum, arahan Disnaker/bipartit dekat hasil
- [x] kwitansi-umkm (spec §4.6): pratinjau struk hidup thermal 58/80 mm toggle animasi lebar + A5, item + stepper qty ≥44px satu tangan, uang dibayar → kembalian count-up, chip metode bayar (QRIS hanya label), cap LUNAS, nomor urut harian naik otomatis, kotak meterai ruang tempel, profil toko opt-in, primer cetak nota ≥52px + salin teks WhatsApp
- [x] Registry 2 tool (keywords = tags, FAQ spec §4.4/§4.6) + glyph + gradien ter-audit + internal link: pesangon ↔ gaji-bersih/thr/slip; kwitansi ↔ invoice-receipt-generator kalimat pemilih dua arah (spec §1.B) + barcode-generator; harga-jual/pajak-umkm menyusul GAJ-6
- [x] Tes Node (tangga UP/UPMK ambang fixture; faktor alasan mengubah total; kembalian + terbilang nota menutup persis) + build hijau 195/15/211/212 + regresi
- [x] Smoke CDP kedua tool + mobile 390px terisi 0 meluber + screenshot terisi diperiksa mata + commit GAJ-5 — catatan jujur GAJ-5: PP 35/2021 Pasal 39-59 + PP 68/2009 dibaca dari Lembaran Negara peraturan.go.id, PP 36/2021 Pasal 66-67 salinan resmi DPR, PMK 16/PMK.03/2010 dari DJP pajak.go.id; UU ketenagakerjaan 2026 tetap UNVERIFIED di meta (naskah resmi tidak terverifikasi langsung), validUntil umur snapshot 12 bulan; peraturan tidak memuat contoh rupiah resmi sehingga fixture adalah hitungan rumus resmi itu sendiri; uang pisah + nilai per hari cuti adalah input/konvensi berlabel, bukan angka peraturan; usaha mikro/kecil Pasal 59 + program pensiun Pasal 58 dinyatakan tidak dimodelkan; nomor urut kwitansi tersimpan antar kunjungan hanya dengan opt-in profil toko; kueri wasm "kwitansi online" seri skor dengan invoice sehingga kueri representatif posisi-0 memakai frasa pembeda "nota penjualan umkm"

## Sprint GAJ-6 — harga-jual-umkm + pajak-umkm
- [x] Freeze preset fee marketplace/ojol dari halaman bantuan resmi tiap platform saja (URL di meta, label tanggal dicek, U3; delta D-6) + ketentuan PPh final UMKM dari PP berlaku + PMK via DJP/JDIH (tarif, plafon kelayakan, fasilitas bebas orang pribadi, jangka pemanfaatan, tenggat setor; U2/U6 diverifikasi resmi); dataset bermeta + fixture, umur snapshot fee terpendek + banner basi
- [x] harga-jual-umkm (spec §4.7): batang untung hidup HPP/fee platform/fee pembayaran/diskon/untung berubah warna melewati nol berlabel rugi, chip platform preset setiap persen dapat diedit ("fee kustom"), mode harga aman margin target + pembulatan psikologis berselisih tampil, panel BEP persilangan garis, banding dua platform batang kembar, definisi margin dari margin.ts ditaut bukan diajarkan ulang
- [x] pajak-umkm (spec §4.8): tabel 12 bulan hidup input omzet ≥44px, batang kumulatif melintasi ambang bebas orang pribadi bulan terlampaui menyala pajak hanya atas kelebihan, saklar orang pribadi/badan berpenjelasan, kartu total/kena pajak/setor bulan ini, peringatan melewati plafon kelayakan berlabel aturan, isi cepat slider rata-rata, primer unduh pengingat setor .ics lokal ≥52px (SKB geser hari libur berlabel)
- [x] Registry 2 tool (keywords = tags, FAQ spec §4.7–4.8) + glyph + gradien ter-audit + internal link margin-markup-calculator/freelance-rate-calculator/invoice-receipt-generator/kwitansi-umkm berkalimat pembeda
- [x] Tes Node (harga aman fixture fee; BEP unit; kumulatif 12 bulan ambang terlampaui tengah tahun; .ics valid) + build hijau 197/15/213/214 + regresi
- [x] Smoke CDP kedua tool + mobile 390px terisi 0 meluber + screenshot terisi diperiksa mata + commit GAJ-6 — catatan jujur GAJ-6: fee Tokopedia/TikTok Shop terverifikasi langsung dari Seller University resmi (komisi dinamis 30 kategori 3–8% maks Rp60.000/item + contoh resmi, komisi platform rentang resmi 2,5–12,20% diisi pengguna per subkategori, pemrosesan Rp1.250/pesanan, logistik Rp540–Rp5.060 belum termasuk berlabel, Mall 1,8% maks Rp50.000) dan fee pembayaran Shopee Mall 1,8% maks Rp50.000 dari Pusat Edukasi Penjual Shopee resmi; tabel admin Shopee per subkategori TIDAK ter-fetch langsung dari halaman resmi sehingga Shopee admin = fee manual berlabel (contoh isian 8% bukan tarif resmi), ojol food manual per perjanjian merchant (contoh 20% bukan tarif resmi) — tidak ada angka dari blog/incumbent; snapshot fee umur 3 bulan (validUntil 2027-03-13) + banner basi + override selalu tersedia (D-6). PPh final UMKM per PP 55/2022 sebagaimana diubah PP 20/2026 (22 April 2026, teks resmi DJP): subjek hanya orang pribadi/perseroan perorangan 1 orang/koperasi maks 4 tahun pajak, tarif 0,5%, plafon Rp4,8 miliar agregat, bebas Rp500 juta pertama hanya orang pribadi, tanpa batas waktu orang pribadi/perseroan perorangan, CV/firma/PT biasa baru bukan subjek (peralihan dinyatakan); fixture contoh resmi Tuan R penjelasan Pasal 60 cocok persis (omzet Rp1,2 miliar, kena Rp700 juta, PPh Rp3,5 juta); setor tanggal 15 bulan berikutnya per PMK 164/2023 (JDIH Kemenkeu), geser akhir pekan/libur SKB adalah konvensi pengingat .ics berlabel; PPh Pasal 22 marketplace tidak dicampur ke batang untung dan tidak dikurangkan otomatis (anti setor ganda berlabel). Gate: build penuh EXIT 0 214 halaman, tes GAJ-6 15/15, smoke CDP 10/10, regresi 97 file/1.646 tes hijau, census 214 pemeriksaan 0 meluber, aritmetika 197/15/213/214, pencarian posisi 0 dua jalur, chunk lazy harga 12.869 B (gzip 4.918) + pajak 8.085 B (gzip 3.330) + umkm bersama 13.640 B (gzip 5.576) hanya halaman pemilik; screenshot desktop+mobile diperiksa mata (~/workspace/design-screenshots/gaji-6/), temuan batang kembar platform sama diperbaiki (pembanding bergeser otomatis) + label ambang dipersingkat, rebuild astro-only terverifikasi sesudah perbaikan JS (wasm/sitemap/llms dari build penuh tidak berubah).

## Sprint GAJ-7 — bphtb-pbb + simulasi-kpr
- [x] Freeze kerangka BPHTB/PBB (UU HKPD, JDIH) + preset NPOPTKP/NJOPTKP/tarif HANYA kota yang Perda-nya terverifikasi (JDIH daerah/Bapenda; U5 delta D-5); cakupan preset v1 tercapai dilaporkan apa adanya di bukti sprint, daerah lain input manual berlabel "isi dari Perda daerahmu", tidak ada default disajikan universal — tercapai 2 preset: DKI Jakarta (Perda 1/2024, Bapenda DKI + BPK DKI) + Kota Bogor (Perda 11/2023 PDF Bapenda Bogor jo. 4/2025); persentase NJOP kedua preset manual berlabel SPPT (Pergub/Perwali tidak terverifikasi langsung); LTV PADG BI 30/2025 terverifikasi bi.go.id, perpanjangan 2027 UNVERIFIED
- [x] bphtb-pbb (spec §4.9): slider harga batang total biaya peralihan (harga vs dana disiapkan dua angka), chip kota preset berlabel sumber Perda mengubah segmen animasi, tab BPHTB | PBB | Total, mode PBB slider NJOP/luas batang dasar pengenaan, saklar pembeli pertama/waris/hibah berlabel dapat diedit, biaya notaris kisaran estimasi dapat diedit bukan tarif resmi, primer salin rincian
- [x] simulasi-kpr (spec §4.10): slider harga/DP% saling mengunci rupiah, kurva saldo pita fixed/floating + tebing cicilan visual, kartu DSR meter zona berlabel patokan bukan persetujuan bank (gaji dapat ditarik dari gaji-bersih), panel biaya awal menaut bphtb-pbb, banding dua penawaran delta total bunga; jadwal amortization.ts existing integer rupiah, tanpa dataset bunga bank/nama bank/form kontak, patokan LTV hanya bila terverifikasi peraturan BI berlabel tanggal (delta D-3)
- [x] Registry 2 tool (keywords = tags, FAQ spec §4.9–4.10) + glyph + gradien ter-audit + internal link bphtb ↔ kpr ↔ gaji-bersih + loan-amortization-calculator berkalimat pembeda (spec §1.B)
- [x] Tes Node (BPHTB preset vs manual fixture; jadwal KPR menutup ke nol; lompatan cicilan fixed→floating fixture) + build hijau 199/15/215/216 + regresi
- [x] Smoke CDP kedua tool + mobile 390px terisi 0 meluber + screenshot terisi diperiksa mata + commit GAJ-7 — catatan jujur GAJ-7: preset hanya 2/514 daerah (DKI + Kota Bogor) sisanya manual berlabel lantai UU bukan tarif nasional; tarif PBB Bogor 0,25% jo. Perda 4/2025 terkonfirmasi JDIH BPK + transkripsi teks perubahan, PDF resmi 4/2025 tidak ter-fetch langsung dari domain Kota Bogor (UNVERIFIED di meta); persentase NJOP manual isi SPPT; LTV validUntil 2027-01-01 banner basi sesudahnya; kueri wasm "cicilan rumah"/"kalkulator kpr" masih dimenangkan loan-amortization-calculator (kanibalisasi dicatat, posisi 0 untuk simulasi kpr/dsr/bunga fixed floating/dp rumah + 4 kueri bphtb). Gate: build penuh EXIT 0 216 halaman (rebuild bersih sesudah temuan screenshot label kurva bertabrakan + runtime restart di tengah rebuild pertama), tes GAJ-7 17/17, smoke CDP 11/11, regresi 98 file/1.663 tes hijau, census 648 pemeriksaan (216 halaman x 3 lebar 360/390/768) 0 meluber, aritmetika 199/15/215/216, pencarian posisi 0 dua jalur, chunk lazy bphtb 7.614 B (gzip 3.015) + kpr 9.981 B (gzip 3.843) + properti bersama 7.398 B (gzip 3.021) hanya halaman pemilik, beranda/kategori 0 wasm + 0 chunk properti, CSP utuh; screenshot desktop+mobile diperiksa mata (~/workspace/design-screenshots/gaji-7/).

## Sprint GAJ-8 — pajak-kendaraan + token-listrik + patungan
- [x] Freeze PKB/plat/PLN dari sumber resmi: kerangka PKB/opsen UU HKPD + tarif/progresif/denda hanya provinsi Perda terverifikasi + SWDKLLJ ketentuan Jasa Raharja/PMK + kode plat peraturan Kapolri (U5 delta D-5); tarif PLN per golongan + periode Permen ESDM/penyesuaian triwulanan ESDM-PLN (U4, validUntil akhir triwulan) + PPJ preset daerah berlabel/edit + materai/admin token; dataset bermeta + fixture, ukuran chunk plat diukur dari dist (delta D-8)
- [x] pajak-kendaraan (spec §4.11): plat digambar kotak karakter ketuk, huruf wilayah lengkap → daerah registrasi muncul animasi + preset tarif berlabel terpasang, slider NJKB panduan STNK/SKPD batang PKB/opsen/SWDKLLJ, chip kepemilikan progresif, linimasa denda per bulan terlambat, saklar pemutihan berlabel hanya bila daerah sedang pemutihan; bukan tagihan Samsat, plat tidak dikirim
- [x] token-listrik (spec §4.12): chip nominal token + slider bebas → kWh count-up + batang potongan PPJ/materai-admin, kartu golongan tarif daya mengubah batang, mode target kWh/hari → rupiah minggu/bulan, daftar alat preset watt + kustom slider jam/hari batang biaya terurut total hidup, tarif manual selalu tersedia, label periode + banner basi triwulan
- [x] patungan (spec §4.13): avatar inisial orang + item chip ikut ≥44px ketuk, batang bagian per orang hidup menutup persis total integer rupiah sisa pembulatan berlabel penanggung, slider pajak/servis proporsional, saklar bagi rata, mode arisan peserta/iuran/seret-acak urutan animasi/tabel putaran/.ics opsional, primer salin WhatsApp ≥52px; nama tidak disimpan tanpa opt-in
- [x] Registry 3 tool (keywords = tags, FAQ spec §4.11–4.13) + glyph + gradien ter-audit + internal link bphtb-pbb/gaji-bersih/harga-jual-umkm/kwitansi-umkm/token-listrik ↔ patungan
- [x] Tes Node (uraian plat fixture; denda per bulan; konversi token fixture tarif; pembagian patungan menutup persis termasuk sisa Rp1) + build hijau 202/15/218/219 + regresi
- [x] Smoke CDP ketiga tool + mobile 390px terisi 0 meluber + screenshot terisi diperiksa mata + commit GAJ-8 — catatan jujur GAJ-8: preset PKB hanya 2/38 provinsi terverifikasi Perda resmi (DKI Jakarta 1/2024 progresif 2–6% opsen 0; Jawa Barat 9/2023 1,12–3,12% opsen 66%), Banten tidak dipreset (Perda resmi tak terverifikasi langsung), provinsi lain manual berlabel; PPJ preset hanya DKI 2,4% (Perda 1/2024), daerah lain manual; lampiran Perpol 7/2021 kode plat tak ter-fetch langsung dari Polri (transkripsi ringkasan ITERA + Korlantas Papua PY/PS/PT, PG UNVERIFIED); PDF tariff adjustment PLN TW IV 2026 tak terekstrak (tarif Permen ESDM 7/2024 + status tetap PLN, validUntil 2027-01-01); bobot kendaraan/admin/materai manual; chunk dist gzip pajak-kendaraan 7.468 B (termasuk dataset plat 61 kode), token-listrik 5.030 B, patungan 4.320 B, lazy halaman pemilik; gate: build 219 halaman, regresi 99 berkas/1.682 tes hijau, smoke CDP 20/20, census 657 pemeriksaan (219×360/390/768) 0 meluber, screenshot ~/workspace/design-screenshots/gaji-8/ diperiksa mata desktop+mobile

## Sprint GAJ-9 — Integrasi akhir Fase 2
- [x] FAQ 13 tool lengkap tampil = schema = registry persis (audit programatik dist), title/H1/meta spec §4 terpasang, keywords = tags identik 13/13 ter-assert
- [x] Audit gradien 13 pasangan per-tool + kategori nol tabrakan dua arah vs seluruh pasangan terdaftar + glyph 13/13 unik + halaman kategori 13 kartu + kartu beranda/katalog + internal linking menyeluruh antar-saudara, pasangan Keuangan spec §1.B berkalimat pemilih, dan tautan tertunda sprint awal terpasang
- [x] Gerbang akhir: build EXIT:0 aritmetika dist 202/15/218/219 + regresi penuh hijau + census 0 meluber (219 × 3 lebar) + pencarian palet + search.wasm posisi 0 kueri representatif 13 tool + nol tautan mati seluruh dist pola KAR-8 + beranda/katalog/kategori 0 .wasm dan 0 chunk kategori + CSP utuh + sitemap 218 loc/llms.txt 202 alat + seksi kategori + label provenans/banner basi 13 tool terverifikasi
- [x] Screenshot review 13 tool keadaan terisi desktop + mobile diperiksa mata + adendum docs/plans/14-kalkulator-gaji-pajak-umkm.md (hasil, cakupan preset daerah tercapai, status konfirmasi ritme update D-9, pengecualian jujur) + commit GAJ-9; milestone siap push + deploy atas persetujuan Aris (bukan dieksekusi sprint ini)

### Penutup Fase 2 (GAJ-9, 2026-12-13)

Fase 2 selesai lokal: 202 tool / 15 kategori / sitemap 218 loc /
build 219 halaman dari dist segar (build penuh EXIT 0), regresi
100 berkas / 1.694 tes hijau, census 657 pemeriksaan
(219 × 360/390/768) 0 meluber, pencarian palet + search.wasm
posisi 0 untuk 28 kueri representatif 13/13 tool, FAQ 5
tampil = schema = registry 13/13, keywords = tags 13/13,
gradien/glyph nol tabrakan dua arah, kategori tepat 13 kartu,
nol tautan mati seluruh dist, tautan silang dua arah pasangan
bernama lengkap, CSP/`_headers` utuh (diff fase nol baris),
nol dependensi baru (diff package.json nol baris), beranda +
kategori 0 .wasm dan 0 chunk dataset kategori. Chunk JS
langsung per halaman tool terukur gzip 15.012–20.803 B (6 chunk
termasuk chrome bersama); dataset lazy hanya halaman pemilik
(chunk bersama klaster: umkm fee+pph, properti bphtb+ltv,
thr-lembur ikut menjangkau id-payroll untuk PPh THR sehingga
kalkulator-lembur ikut memuatnya — lazy sekategori, bukan
beranda). Audit sentuh mobile 390px: 343 kontrol terukur di
13 tool, 0 di bawah 44px, primer 52px semua; screenshot
desktop + mobile 13 tool + kategori diperiksa mata
(~/workspace/design-screenshots/gaji-9/, 28 berkas). Tes
integrasi permanen: tests/gaji-gaj9.test.mjs (12 tes) +
tests/gaji-gaj9-smoke.mjs (14 cek). Cacat integrasi ditemukan:
nol — tidak ada perbaikan kode di GAJ-9 selain tes + dokumen
penutup + manifest wasm hasil rebuild.

Kanibalisasi jujur (dicek ulang, ranking tidak di-hack):
"cicilan rumah" dan "kalkulator kpr" masih dimenangkan
loan-amortization-calculator (180,5/240,5) dengan simulasi-kpr
tepat kedua (120,5/180,5); "kwitansi online" seri skor 180,5
invoice-receipt-generator di atas kwitansi-umkm. Pembeda yang
bekerja adalah kueri intent-spesifik + kalimat pemilih dua arah.

Cakupan preset daerah v1 tercapai apa adanya: BPHTB/PBB 2 kota
(DKI Jakarta, Kota Bogor) dari 514; PKB 2 provinsi (DKI, Jawa
Barat) dari 38; PPJ 1 preset (DKI); fee marketplace preset
Tokopedia/TikTok Shop + pembayaran Shopee Mall, admin Shopee
dan ojol food manual berlabel. Sisanya input manual berlabel
"isi dari Perda daerahmu" (delta D-5/D-6), tidak pernah
dipresentasikan sebagai tarif nasional.

Register UNVERIFIED terkonsolidasi (meta dataset, 42 entri di
10 dataset): plafon JP 2026 surat BPJS tak ter-fetch langsung
(dibuktikan hitungan PP 45/2015); UU ketenagakerjaan 2026
naskah resmi tak terverifikasi langsung (tidak mengubah angka);
fee admin Shopee per subkategori + komisi ojol tak ter-fetch
resmi (manual); tarif PLN TW IV 2026 PDF tak terekstrak (Permen
ESDM 7/2024 + status tetap PLN); NPOPTKP/NJOPTKP/PKB/PPJ daerah
selain preset; persentase NJOP manual isi SPPT; PDF Perda Bogor
4/2025 tak ter-fetch langsung; perpanjangan LTV 2027 belum
terverifikasi teks PADG; lampiran Perpol 7/2021 tak ter-fetch
dari Polri + kode PG; bobot kendaraan/admin/materai manual;
volume pencarian tidak diukur. Tidak satu pun tampil di UI
sebagai fakta; semuanya berlabel manual/estimasi/banner basi.

Ritme update regulasi (delta D-9) MASIH menunggu konfirmasi
Aris — tidak ada cron/hook dibuat. Kebutuhan cadence konkret
dari validUntil dataset: review terdekat 2027-01-01 (tarif PLN
triwulan + LTV BI), 2027-03-01 (plafon JP), 2027-03-13 (fee
marketplace), lalu snapshot 12 bulan 2027-12-13 (THR/lembur,
pesangon, PPh UMKM, BPHTB/PBB, PKB, plat) + SKB tahun baru.
Prosedur swap per dataset: transkripsi teks resmi baru ke
scripts/data/id-*-source.json → jalankan scripts/freeze-id-*.mjs
(asersi keras, menulis dataset + meta sha256/validUntil baru)
→ fixture node --test tests/gaji-*.test.mjs hijau → build +
commit dataset berlabel tanggal; deploy mengikuti milestone
atas persetujuan Aris. Tanpa ritme yang dikonfirmasi, banner
tarif-basi menyala permanen sesudah validUntil dan kategori
tidak boleh dipromosikan sebagai "tarif terkini".

Milestone Fase 1 + Fase 2 (189 → 202 tool) siap push + deploy
atas approval card Aris; GAJ-9 tidak push, tidak deploy.
