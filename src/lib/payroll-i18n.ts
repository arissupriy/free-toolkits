// Penerjemah string mesin kategori Kalkulator Gaji, Pajak & UMKM
// (English Part 6 chunk B): lib id-payroll/*, umkm.ts, properti.ts,
// kendaraan.ts, listrik.ts, ppn.ts, kwitansi-umkm.ts tetap menghasilkan
// label/pesan Bahasa Indonesia (dikunci tes unit + dataset resmi);
// komponen locale en menerjemahkannya di sisi klien lewat peta eksak +
// templat regex di sini — pola yang sama dengan career-i18n.ts.
// Angka regulasi/dataset khas Indonesia (PPh 21 TER, BPJS, UMK/UMP,
// pesangon PP 35/2021, THR, PPN, PPh UMKM, BPHTB/PBB, PKB, PLN, KPR
// LTV, fee marketplace) tetap persis termasuk label sumber resmi +
// validUntil; yang diterjemahkan hanya label/penjelasan UI di
// sekitarnya. Format rupiah tetap Indonesia (Rp1.000.000).

const MONTHS: Record<string, string> = {
  Januari: 'January', Februari: 'February', Maret: 'March', April: 'April',
  Mei: 'May', Juni: 'June', Juli: 'July', Agustus: 'August',
  September: 'September', Oktober: 'October', November: 'November', Desember: 'December',
  Jan: 'Jan', Feb: 'Feb', Mar: 'Mar', Apr: 'Apr', Jun: 'Jun', Jul: 'Jul',
  Agu: 'Aug', Sep: 'Sep', Okt: 'Oct', Nov: 'Nov', Des: 'Dec',
};
export function monthEn(text: string): string {
  return text.replace(/\b(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember|Jan|Feb|Mar|Apr|Jun|Jul|Agu|Sep|Okt|Nov|Des)\b/g,
    (m) => MONTHS[m] ?? m);
}

const EXACT: Record<string, string> = {
  // --- umum ---
  'Kustom': 'Custom',
  'Lainnya': 'Other',
  'Total': 'Total',
  'Batal': 'Cancel',
  'Hapus': 'Delete',
  'Tambah': 'Add',
  'Salin': 'Copy',
  'Unduh': 'Download',
  'Cetak': 'Print',
  'Tutup': 'Close',
  'Contoh': 'Example',
  'Bersihkan': 'Clear',
  'Manual': 'Manual',
  'Otomatis': 'Automatic',
  // --- PPN: langkah lib ppn.ts (templat di bawah) ---
  // --- pajak UMKM: catatan subjek + stat (dinamis statis) ---
  'Orang pribadi (PP 20/2026): tarif final 0,5% tanpa batas waktu sepanjang omzet gabungan tidak melebihi Rp4,8 miliar/tahun, dan Rp500 juta pertama setiap tahun tidak dikenai pajak (dihitung kumulatif sejak Januari, reset tiap tahun).':
    'Individual (PP 20/2026): the 0.5% final rate with no time limit as long as combined revenue does not exceed Rp4.8 billion/year, and the first Rp500 million each year is not taxed (counted cumulatively from January, resetting every year).',
  'Perseroan perorangan yang didirikan 1 orang (PP 20/2026): tarif final 0,5% tanpa batas waktu sepanjang memenuhi kriteria, TANPA fasilitas bebas Rp500 juta — pajak sejak rupiah pertama. Perseroan perorangan dari pendiri berkeahlian khusus yang menyerahkan jasa sejenis pekerjaan bebas dikecualikan.':
    'Sole proprietorship (perseroan perorangan) founded by 1 person (PP 20/2026): the 0.5% final rate with no time limit as long as criteria are met, WITHOUT the Rp500 million exempt facility — tax from the first rupiah. Sole proprietorships whose founder has special expertise delivering independent-professional-type services are excluded.',
  'Koperasi (PP 20/2026): tarif final 0,5% paling lama 4 tahun pajak sejak tahun terdaftar (koperasi lama tertentu diperpanjang peralihan sampai 2029), tanpa fasilitas bebas Rp500 juta.':
    'Cooperative (PP 20/2026): the 0.5% final rate for at most 4 tax years from the registration year (certain older cooperatives extended by transition until 2029), without the Rp500 million exempt facility.',
  'CV, firma, PT biasa, dan BUMDes yang baru terdaftar sejak 22 April 2026 bukan subjek tarif final 0,5% menurut PP 20/2026 — hitungan di bawah hanya ilustrasi skema final. Badan lama yang jangka waktunya belum habis dapat meneruskan sampai habis (ketentuan peralihan Pasal II); sesudah itu tarif umum atas laba bersih.':
    'CVs, firms, ordinary PTs, and BUMDes newly registered since 22 April 2026 are not subjects of the 0.5% final rate under PP 20/2026 — the calculation below is only an illustration of the final scheme. Older entities whose period has not expired may continue until it expires (transitional provision Article II); after that, general rates on net profit apply.',
  'Melewati plafon kelayakan Rp4,8 miliar — lihat peringatan di bawah.':
    'Past the Rp4.8 billion eligibility ceiling — see the warning below.',
  'Sesudah dikurangi bebas Rp500 juta pertama (kumulatif).':
    'After deducting the first Rp500 million exempt (cumulative).',
  'Seluruh omzet, tanpa fasilitas bebas Rp500 juta.':
    'All revenue, without the Rp500 million exempt facility.',
  'Setor sendiri setiap bulan paling lambat tanggal 15 bulan berikutnya (PMK 164/2023); pengingat .ics menggeser tenggat yang jatuh akhir pekan/hari libur SKB (dataset libur snapshot) ke hari kerja berikutnya — ketentuan resmi tetap milik DJP. Laporkan rincian peredaran bruto di lampiran SPT Tahunan.':
    'Self-pay every month by the 15th of the following month (PMK 164/2023); the .ics reminder shifts deadlines falling on weekends/SKB holidays (snapshot holiday dataset) to the next working day — official provisions remain with DJP. Report gross-revenue details in the annual SPT attachment.',
  'ambang terlampaui': 'threshold passed',
  'plafon terlampaui': 'ceiling passed',
  'omzet bulan ini': "this month's revenue",
  // --- harga jual: kategori dinamis resmi (nama diterjemahkan, persen persis) ---
  "Telepon & Elektronik": "Phones & Electronics",
  "Komputer & Peralatan Kantor": "Computers & Office Equipment",
  "Otomotif & Sepeda Motor": "Automotive & Motorcycles",
  "Peralatan Rumah Tangga": "Household Appliances",
  "Perbaikan Rumah": "Home Improvement",
  "Makanan & Minuman": "Food & Beverages",
  "Perkakas & Perangkat Keras": "Tools & Hardware",
  "Kesehatan": "Health",
  "Olahraga & Aktivitas Luar Ruangan": "Sports & Outdoor Activities",
  "Perlengkapan Rumah Tangga": "Household Supplies",
  "Kecantikan & Perawatan Pribadi": "Beauty & Personal Care",
  "Perlengkapan Hewan Peliharaan": "Pet Supplies",
  "Mainan & Hobi": "Toys & Hobbies",
  "Peralatan Dapur": "Kitchen Equipment",
  "Furnitur": "Furniture",
  "Pakaian Pria & Pakaian Dalam": "Men's Clothing & Underwear",
  "Aksesoris Perhiasan & Turunannya": "Jewellery Accessories & Derivatives",
  "Aksesoris Fesyen": "Fashion Accessories",
  "Koper & Tas": "Luggage & Bags",
  "Bayi & Ibu Hamil": "Baby & Maternity",
  "Sepatu": "Shoes",
  "Pemesanan & Voucher": "Bookings & Vouchers",
  "Pakaian Wanita & Pakaian Dalam": "Women's Clothing & Underwear",
  "Tekstil & Perabot Rumah Tangga": "Textiles & Home Furnishings",
  "Buku, Majalah & Audio": "Books, Magazines & Audio",
  "Barang Koleksi": "Collectibles",
  "Busana Muslim": "Muslim Fashion",
  "Busana Anak-Anak": "Children's Fashion",
  "Produk Virtual": "Virtual Products",
  "Peralatan dan Perlengkapan Kantor": "Office Equipment & Supplies",
  'Fee manual — dari dashboard/perjanjianmu': 'Manual fee — from your dashboard/agreement',
  'Fee kustom': 'Custom fee',
  'Jujur: tabel biaya administrasi Shopee per subkategori tidak kami preset karena belum terverifikasi langsung dari halaman resmi Shopee dalam snapshot ini. Isi persen admin produkmu dari Seller Centre — hasil berlabel fee manual. Yang terpreset resmi hanya fee pembayaran Mall 1,8% maks Rp50.000 (saklar di bawah).':
    'Honestly: the Shopee per-subcategory administration fee table is not preset here because it was not verified directly from official Shopee pages in this snapshot. Enter your product admin percentage from Seller Centre — results are labelled manual fee. The only official preset is the Mall payment fee of 1.8% max Rp50,000 (toggle below).',
  'Komisi ojol food diatur per perjanjian merchant dan tidak diumumkan sebagai tarif standar terbuka — isi persen dari perjanjian/aplikasi merchant-mu. Contoh isian awal bukan tarif platform.':
    'Food-delivery (ojol food) commissions are set per merchant agreement and are not published as an open standard tariff — enter the percentage from your agreement/merchant app. The initial example entry is not a platform tariff.',
  'Tanpa fee platform: pembanding harga toko/offline. Biaya pembayaran QRIS/kartu bila ada, isi di program opsional/fee tetap.':
    'No platform fee: a shop/offline price comparison. QRIS/card payment costs if any go in the optional programme/fixed fee.',
  'Komisi ojol dari perjanjianmu (%)': 'Food-delivery commission from your agreement (%)',
  'Biaya administrasi Shopee produkmu (%)': "Your product's Shopee administration fee (%)",
  'Lihat formulir kemitraan / rincian settlement aplikasi merchant. Contoh isian awal 20% hanya contoh hitung, bukan tarif resmi.':
    'See the partnership form / merchant app settlement details. The initial 20% example entry is only a calculation example, not an official tariff.',
  'Lihat Rincian Biaya per Kategori Produk di Pusat Edukasi Penjual / rincian penghasilan Seller Centre. Contoh isian awal 8% hanya contoh hitung, bukan tarif resmi.':
    'See the Fee Details per Product Category in the Seller Education Centre / Seller Centre income details. The initial 8% example entry is only a calculation example, not an official tariff.',
  'Growth Xtra opsional resmi 2–4% (Tokopedia/TikTok). 0 bila tidak ikut program.':
    'Official optional Growth Xtra 2–4% (Tokopedia/TikTok). 0 if not in the programme.',
  'Program opsional yang kamu ikuti (gratis ongkir/promo/dll.) menurut dashboard-mu. 0 bila tidak ikut.':
    'Optional programmes you join (free shipping/promos/etc.) per your dashboard. 0 if not joined.',
  'Margin target tidak tercapai dengan fee sebesar ini — turunkan target atau fee.':
    'The target margin is not reachable with fees this large — lower the target or the fees.',
  'Diskon penjual': 'Seller discount',
  'Program opsional / pembayaran Mall': 'Optional programme / Mall payment',
  'Fee tetap per pesanan': 'Fixed fee per order',
  'Rugi per unit': 'Loss per unit',
  'Untung bersih': 'Net profit',
  'Total fee': 'Total fees',
  'Rugi': 'Loss',
  'Untung': 'Profit',
  'Rincian harga tersalin — siap tempel ke WhatsApp/catatan.':
    'Price breakdown copied — ready to paste into WhatsApp/notes.',
  'Sangat rendah': 'Very low', 'Rendah': 'Low', 'Sedang': 'Medium',
  'Tinggi': 'High', 'Sangat tinggi': 'Very high',
  'Gaji bersih': 'Take-home pay', 'Gaji bruto': 'Gross salary',
  'BPJS Kesehatan (pekerja)': 'BPJS Kesehatan (employee)',
  'JHT (pekerja)': 'JHT (employee)', 'JP (pekerja)': 'JP (employee)',
  'Iuran pensiun pegawai': 'Employee pension contribution',
  'BPJS Kesehatan (perusahaan)': 'BPJS Kesehatan (employer)',
  'JHT (perusahaan)': 'JHT (employer)', 'JP (perusahaan)': 'JP (employer)',
  'JKK (perusahaan)': 'JKK (employer)', 'JKM (perusahaan)': 'JKM (employer)',
  'Tarif kustom': 'Custom rates',
  'Isi gaji kotor di atas Rp0 (angka negatif tidak dihitung) — rincian muncul lagi begitu angkanya masuk akal.':
    'Enter gross pay above Rp0 (negative figures are not calculated) — the breakdown reappears once the figures make sense.',
  'Gaji bersih: —': 'Take-home pay: —',
  'Isi dulu gaji kotor yang masuk akal, lalu buat slipnya.':
    'First enter a sensible gross salary, then create the payslip.',
  'Idul Fitri': 'Idul Fitri (Eid al-Fitr)', 'Natal': 'Natal (Christmas)',
  'Nyepi': 'Nyepi (Balinese Day of Silence)', 'Waisak': 'Waisak (Vesak)',
  'Imlek': 'Imlek (Chinese New Year)',
  'Belum berhak': 'Not yet entitled', 'Penuh 1× upah': 'Full 1× wages',
  'THR bersih': 'Net THR', 'PPh 21 atas THR (estimasi)': 'PPh 21 on THR (estimate)',
  'Belum berhak THR pada masa kerja ini — geser linimasa melewati penanda 1 bulan.':
    'Not yet entitled to THR at this length of service — drag the timeline past the 1-month marker.',
  'PPh 21 tidak dihitung karena THR-nya belum berhak.':
    'PPh 21 is not calculated because the THR is not yet entitled.',
  'Belum berhak THR (<1 bulan)': 'Not yet entitled to THR (<1 month)',
  'Isi kedua tanggal untuk menghitung masa kerja, atau geser slider masa kerja.':
    'Fill in both dates to calculate length of service, or drag the service slider.',
  'Tanggal hari raya sebelum tanggal masuk kerja — masa kerja tidak bisa negatif. Periksa kedua tanggalnya.':
    'The holiday date is before the start date — length of service cannot be negative. Check both dates.',
  'Rincian THR tersalin — tempel ke WhatsApp atau catatanmu.':
    'THR breakdown copied — paste it into WhatsApp or your notes.',
  'Clipboard tidak tersedia di browser ini — salin manual dari rincian di atas.':
    'Clipboard is not available in this browser — copy manually from the breakdown above.',
  'Senin': 'Monday', 'Selasa': 'Tuesday', 'Rabu': 'Wednesday', 'Kamis': 'Thursday',
  'Jumat': 'Friday', 'Sabtu': 'Saturday', 'Minggu': 'Sunday',
  'Hari kerja': 'Workday', 'Istirahat / libur resmi': 'Rest day / official holiday',
  'Libur di hari terpendek': 'Holiday on the shortest workday',
  'hari kerja': 'workday', 'istirahat / libur resmi': 'rest day / official holiday',
  'libur di hari terpendek': 'holiday on the shortest workday',
  'Tidak lembur — ketuk + untuk menambah jam.': 'No overtime — tap + to add hours.',
  'Hari Buruh Internasional': 'International Labour Day',
  'Hari Lahir Pancasila': 'Pancasila Day',
  'Proklamasi Kemerdekaan': 'Independence Day (Proclamation)',
  'Kelahiran Yesus Kristus': 'Christmas (Birth of Jesus Christ)',
  'Wafat Yesus Kristus': 'Good Friday (Death of Jesus Christ)',
  'Kenaikan Yesus Kristus': 'Ascension of Jesus Christ',
  'Kebangkitan Yesus Kristus (Paskah)': 'Easter (Resurrection of Jesus Christ)',
  'Maulid Nabi Muhammad S.A.W.': "Prophet Muhammad's Birthday (Maulid)",
  'Rincian lembur tersalin — tempel ke WhatsApp atau catatanmu.':
    'Overtime breakdown copied — paste it into WhatsApp or your notes.',
  'Clipboard tidak tersedia di browser ini — salin manual dari rincian di atas.':
    'Clipboard is not available in this browser — copy manually from the breakdown above.',
  'Tidak ada hari kerja minggu ini yang jatuh pada libur SKB — tidak ada yang diubah.':
    'No workday this week falls on an SKB holiday — nothing was changed.',
  // --- pesangon: alasan PHK dataset (label+keterangan diterjemahkan, pasal/faktor persis) ---
  "Penggabungan / peleburan / pemisahan perusahaan": "Company merger / consolidation / separation",
  "Pekerja tidak bersedia melanjutkan hubungan kerja, atau pengusaha tidak bersedia menerima pekerja.": "The employee is unwilling to continue the employment relationship, or the employer is unwilling to accept the employee.",
  "Pengambilalihan perusahaan (akuisisi)": "Company takeover (acquisition)",
  "PHK karena alasan pengambilalihan perusahaan.": "Termination due to a company takeover.",
  "Pengambilalihan + perubahan syarat kerja, pekerja tidak bersedia": "Takeover + changed working conditions, employee unwilling",
  "Pengambilalihan mengakibatkan perubahan syarat kerja dan pekerja tidak bersedia melanjutkan hubungan kerja.": "The takeover changes working conditions and the employee is unwilling to continue the employment relationship.",
  "Efisiensi karena perusahaan mengalami kerugian": "Efficiency because the company is making losses",
  "Efisiensi yang disebabkan perusahaan mengalami kerugian.": "Efficiency caused by the company making losses.",
  "Efisiensi untuk mencegah kerugian": "Efficiency to prevent losses",
  "Efisiensi untuk mencegah terjadinya kerugian (perusahaan belum rugi).": "Efficiency to prevent losses occurring (the company is not yet losing money).",
  "Perusahaan tutup karena rugi 2 tahun": "Company closes due to 2 years of losses",
  "Tutup karena kerugian terus-menerus selama 2 tahun, atau tidak terus-menerus selama 2 tahun.": "Closure due to continuous losses for 2 years, or non-continuous losses over 2 years.",
  "Perusahaan tutup bukan karena rugi": "Company closes not due to losses",
  "Perusahaan tutup yang disebabkan bukan karena mengalami kerugian.": "Company closure not caused by making losses.",
  "Tutup karena keadaan memaksa (force majeure)": "Closure due to force majeure",
  "Perusahaan tutup yang disebabkan keadaan memaksa.": "Company closure caused by force majeure.",
  "Keadaan memaksa, perusahaan tidak tutup": "Force majeure, company does not close",
  "Keadaan memaksa yang tidak mengakibatkan perusahaan tutup.": "Force majeure that does not cause the company to close.",
  "PKPU karena perusahaan rugi": "PKPU (debt-payment suspension) because the company is losing money",
  "Penundaan kewajiban pembayaran utang yang disebabkan perusahaan mengalami kerugian.": "Suspension of debt-payment obligations caused by the company making losses.",
  "PKPU bukan karena rugi": "PKPU not due to losses",
  "Penundaan kewajiban pembayaran utang bukan karena perusahaan mengalami kerugian.": "Suspension of debt-payment obligations not because the company is making losses.",
  "Perusahaan pailit": "Company bankrupt",
  "PHK karena alasan perusahaan pailit.": "Termination because the company is bankrupt.",
  "Permohonan pekerja: pengusaha melakukan perbuatan Pasal 36 huruf g": "Employee application: employer committed an Article 36 letter g act",
  "Permohonan PHK diajukan pekerja karena pengusaha melakukan perbuatan sebagaimana Pasal 36 huruf g.": "Termination application filed by the employee because the employer committed an act as in Article 36 letter g.",
  "Putusan PHI: pengusaha tidak terbukti melakukan perbuatan Pasal 36 huruf g": "PHI ruling: employer not proven to have committed the Article 36 letter g act",
  "Lembaga penyelesaian perselisihan hubungan industrial menyatakan pengusaha tidak melakukan perbuatan itu. Hak: UPH + uang pisah menurut PK/PP/PKB — tanpa UP dan tanpa UPMK.": "The industrial-relations dispute body states the employer did not commit that act. Entitlement: UPH + separation payment under PK/PP/PKB — without UP and without UPMK.",
  "Mengundurkan diri atas kemauan sendiri (resign)": "Resigning of own will",
  "Memenuhi syarat Pasal 36 huruf i. Hak: UPH + uang pisah menurut PK/PP/PKB — resign tidak mendapat uang pesangon dan tidak mendapat UPMK.": "Meets the Article 36 letter i requirements. Entitlement: UPH + separation payment under PK/PP/PKB — resigning gets no severance pay and no UPMK.",
  "Mangkir 5 hari kerja+ berturut-turut tanpa keterangan sah": "Absent 5+ consecutive workdays without valid explanation",
  "Sudah dipanggil pengusaha 2 kali secara patut dan tertulis. Hak: UPH + uang pisah menurut PK/PP/PKB.": "Already summoned by the employer 2 times properly and in writing. Entitlement: UPH + separation payment under PK/PP/PKB.",
  "Pelanggaran PK/PP/PKB sesudah SP 1, 2, dan 3 berturut-turut": "PK/PP/PKB violation after warning letters SP 1, 2, and 3 in sequence",
  "Pelanggaran ketentuan perjanjian kerja, peraturan perusahaan, atau PKB, sebelumnya telah diberikan surat peringatan pertama, kedua, dan ketiga secara berturut-turut.": "Violation of the employment agreement, company regulation, or PKB, after first, second, and third warning letters given in sequence.",
  "Pelanggaran bersifat mendesak menurut PK/PP/PKB": "Urgent violation under PK/PP/PKB",
  "Hak: UPH + uang pisah menurut PK/PP/PKB — tanpa UP dan tanpa UPMK. PHK dapat dilakukan tanpa pemberitahuan Pasal 37 ayat (2).": "Entitlement: UPH + separation payment under PK/PP/PKB — without UP and without UPMK. Termination can be done without the Article 37 paragraph (2) notice.",
  "Ditahan 6 bulan, diduga tindak pidana yang merugikan perusahaan": "Detained 6 months, alleged criminal act harming the company",
  "Tidak dapat melakukan pekerjaan selama 6 bulan akibat ditahan pihak berwajib karena diduga tindak pidana yang menyebabkan kerugian perusahaan. Hak: UPH + uang pisah menurut PK/PP/PKB.": "Unable to work for 6 months due to detention by authorities over an alleged criminal act causing company losses. Entitlement: UPH + separation payment under PK/PP/PKB.",
  "Ditahan 6 bulan, diduga tindak pidana yang tidak merugikan perusahaan": "Detained 6 months, alleged criminal act not harming the company",
  "Tidak dapat melakukan pekerjaan selama 6 bulan akibat ditahan pihak berwajib karena diduga tindak pidana yang tidak menyebabkan kerugian perusahaan. Hak: UPMK 1x + UPH — tanpa uang pesangon.": "Unable to work for 6 months due to detention by authorities over an alleged criminal act not causing company losses. Entitlement: UPMK 1x + UPH — without severance pay.",
  "Sakit berkepanjangan / cacat kecelakaan kerja, tidak dapat bekerja >12 bulan": "Prolonged illness / work-accident disability, unable to work >12 months",
  "Sakit berkepanjangan atau cacat akibat kecelakaan kerja dan tidak dapat melakukan pekerjaan setelah melampaui batas 12 bulan (dapat diajukan pengusaha maupun pekerja).": "Prolonged illness or disability from a work accident and unable to work after passing the 12-month limit (can be filed by employer or employee).",
  "Memasuki usia pensiun": "Reaching retirement age",
  "PHK karena pekerja memasuki usia pensiun.": "Termination because the employee reaches retirement age.",
  "Pekerja meninggal dunia (untuk ahli waris)": "Employee dies (for the heirs)",
  "Kepada ahli waris diberikan sejumlah uang yang perhitungannya sama dengan 2x UP + 1x UPMK + UPH.": "The heirs are given an amount calculated the same as 2x UP + 1x UPMK + UPH.",
  "Sisa cuti belum diambil": "Remaining leave not yet taken",
  "Ongkos pulang pekerja & keluarga": "Travel home for employee & family",
  "Lainnya menurut PK/PP/PKB": "Other under PK/PP/PKB",
  "Uang penggantian hak (UPH)": "Compensation of rights (UPH)",
  "Uang pisah (PK/PP/PKB)": "Separation payment (uang pisah, PK/PP/PKB)",
  "Terbilang tidak ditampilkan untuk nilai di luar rentang ejaan.": "Amount in words is not shown for values outside the spelling range.",
  "Isi kedua tanggal untuk menghitung masa kerja, atau geser slider masa kerja.": "Fill in both dates to calculate length of service, or drag the service slider.",
  "Tanggal PHK sebelum tanggal masuk kerja — masa kerja tidak bisa negatif. Periksa kedua tanggalnya.": "The termination date is before the start date — length of service cannot be negative. Check both dates.",
  "Dialog cetak dibuka — pilih “Save as PDF” sebagai tujuan. Rincian ini bahan diskusi, bukan dokumen resmi.": "Print dialog opened — choose “Save as PDF” as the destination. This breakdown is discussion material, not an official document.",
  'Gaji pokok': 'Base salary', 'Tunjangan tetap': 'Fixed allowances',
  'Tunjangan tidak tetap': 'Non-fixed allowances', 'Potongan lain': 'Other deductions',
  'Tunjangan lain': 'Other allowances',
  'Profil perusahaan tersimpan di perangkat ini (nama + alamat saja). Matikan saklar untuk menghapusnya.':
    'Company profile stored on this device (name + address only). Switch the toggle off to delete it.',
  'Profil perusahaan disimpan di perangkat ini (nama + alamat saja, tanpa data karyawan). Matikan saklar untuk menghapusnya.':
    'Company profile saved on this device (name + address only, no employee data). Switch the toggle off to delete it.',
  'Profil perusahaan dihapus dari perangkat ini. Tidak ada data yang disimpan.':
    'Company profile deleted from this device. No data is stored.',
  'Angka dibawa dari Kalkulator Gaji Bersih lewat parameter lokal di alamat halaman ini — tidak dikirim ke server. Isi nama perusahaan dan karyawan, lalu cetak.':
    'Figures carried from the Take-Home Pay Calculator via local parameters in this page address — not sent to a server. Fill in the company and employee names, then print.',
  'Seret untuk mengurutkan': 'Drag to reorder',
  'Total penghasilan masih Rp0 — isi gaji pokok atau baris penghasilan agar slipnya bermakna.':
    'Total income is still Rp0 — enter base salary or income lines so the payslip means something.',
  'Potongan melebihi penghasilan: gaji bersih negatif. Periksa baris potonganmu.':
    'Deductions exceed income: negative take-home pay. Check your deduction lines.',
  'Header CSV wajib memuat kolom nama dan gaji_pokok (kolom opsional: jabatan, nik, status_ptkp, tunjangan_tetap, tunjangan_tidak_tetap, potongan_lain).':
    'The CSV header must contain nama and gaji_pokok columns (optional columns: jabatan, nik, status_ptkp, tunjangan_tetap, tunjangan_tidak_tetap, potongan_lain — column names stay as documented).',
  'nama kosong': 'empty name',
  'gaji_pokok harus di atas Rp0': 'gaji_pokok must be above Rp0',
  'Dialog cetak dibuka — pilih “Save as PDF” sebagai tujuan.':
    'Print dialog opened — choose “Save as PDF” as the destination.',
  'Tunai': 'Cash', 'Kembalian': 'Change', 'Kurang bayar': 'Underpaid',
  'Profil toko termuat dari perangkat ini. Matikan saklar untuk menghapusnya.':
    'Shop profile loaded from this device. Switch the toggle off to delete it.',
  'Profil toko disimpan di perangkat ini (nama, alamat, telepon, nomor urut). Matikan saklar untuk menghapusnya.':
    'Shop profile saved on this device (name, address, phone, sequence number). Switch the toggle off to delete it.',
  'Profil toko dihapus dari perangkat ini.': 'Shop profile deleted from this device.',
  'Belum ada item — ketuk “+ Tambah item” untuk mulai mencatat transaksi.':
    'No items yet — tap “+ Add item” to start recording a transaction.',
  'Teks nota tersalin — tempel ke WhatsApp pembeli.':
    "Note text copied — paste it into the buyer WhatsApp.",
  'Clipboard tidak tersedia di browser ini — salin manual dari pratinjau nota.':
    'Clipboard is not available in this browser — copy manually from the note preview.',
  'Nama item': 'Item name',
  'Persentase NJOP hunian diatur Pergub 17/2024 — nilai persisnya tidak terverifikasi langsung saat freeze, jadi input manual berlabel (isi dari SPPT).':
    'The residential NJOP percentage is set by Pergub (Governor Regulation) 17/2024 — its exact value was not directly verified at freeze, so it is a labelled manual input (fill from your SPPT).',
  'Persentase NJOP diatur Peraturan Wali Kota — nilai persisnya tidak terverifikasi langsung saat freeze, jadi input manual berlabel (isi dari SPPT).':
    'The NJOP percentage is set by a Mayoral Regulation (Peraturan Wali Kota) — its exact value was not directly verified at freeze, so it is a labelled manual input (fill from your SPPT).',
  'NJOPTKP (bebas)': 'NJOPTKP (exempt)',
  'Dasar pengenaan sesudah persentase NJOP': 'Tax base after the NJOP percentage',
  'Sisa NJOP di luar dasar (persentase <100%)': 'Remaining NJOP outside the base (percentage <100%)',
  'Harga properti': 'Property price', 'Notaris/PPAT (estimasi)': 'Notary/PPAT (estimate)',
  'Biaya lain': 'Other costs',
  'Rincian biaya disalin — tempel ke WhatsApp/catatanmu. Estimasi, bukan ketetapan Bapenda/PPAT.':
    'Cost breakdown copied — paste it into WhatsApp/your notes. An estimate, not a Bapenda/PPAT assessment.',
  'ringan': 'light', 'hati-hati': 'caution', 'berat': 'heavy',
  'Fixed menutup seluruh tenor pada asumsi ini — tidak ada masa floating.':
    'Fixed covers the whole tenor under this assumption — there is no floating period.',
  'Isi gaji bersih untuk melihat rasio cicilan terhadap gaji.':
    'Enter net salary to see the instalment-to-salary ratio.',
  'Patokan umum, bukan persetujuan bank: cicilan di bawah 30% gaji umumnya ringan, 30–40% hati-hati, di atas 40% berat — bank menilai dengan caranya sendiri.':
    'A general benchmark, not bank approval: instalments under 30% of salary are generally light, 30–40% caution, above 40% heavy — banks assess in their own way.',
  'BPHTB (estimasi cepat)': 'BPHTB (quick estimate)',
  'Notaris/PPAT (estimasi 1%)': 'Notary/PPAT (1% estimate)',
  'Biaya bank/admin': 'Bank/admin fees',
  'Ringkasan simulasi disalin — tempel ke WhatsApp/catatanmu. Simulasi asumsi, bukan penawaran bank.':
    'Simulation summary copied — paste it into WhatsApp/your notes. An assumption simulation, not a bank offer.',
  'Sembunyikan jadwal bulanan': 'Hide monthly schedule',
  'Lihat jadwal bulanan lengkap': 'View the full monthly schedule',
  'Sepeda motor >50–250 cc / roda tiga': 'Motorcycle >50–250 cc / three-wheeler',
  'Sepeda motor >250 cc': 'Motorcycle >250 cc',
  'Mobil penumpang bukan angkutan umum / pikap s.d. 2.400 cc':
    'Passenger car not for public transport / pickup up to 2,400 cc',
  'SWDKLLJ + kartu dana': 'SWDKLLJ + dana card',
  'Bunga sanksi keterlambatan': 'Late-payment sanction interest',
  'Denda SWDKLLJ': 'SWDKLLJ fine',
  'Periksa lagi huruf awal platmu; seri huruf belakang alokasinya per Kapolda dan tidak diuraikan di sini.':
    'Check the opening letters of your plate again; the trailing letter series is allocated per regional police chief (Kapolda) and is not broken down here.',
  'Mode manual: angka awal tarif 1,2% adalah batas atas UU HKPD untuk kepemilikan pertama dan opsen 66% — BUKAN tarif nasional. Isi tarif progresif dari Perda provinsi daerahmu sebelum memakai hasilnya.':
    'Manual mode: the starting 1.2% rate is the UU HKPD cap for first ownership and the opsen is 66% — NOT national rates. Fill the progressive rates from your provincial Perda before using the result.',
  'Jakarta adalah daerah setingkat provinsi yang tidak terbagi dalam kabupaten/kota otonom (kerangka tarif khusus UU HKPD Pasal 10 ayat 2), sehingga tidak ada opsen kabupaten/kota terpisah di preset ini.':
    'Jakarta is a province-level region not divided into autonomous regencies/cities (special rate framework, UU HKPD Article 10 paragraph 2), so there is no separate regency/city opsen in this preset.',
  'Opsen PKB 66% dari PKB terutang untuk kabupaten/kota (UU HKPD Pasal 83), dipungut bersamaan dengan PKB.':
    'PKB opsen of 66% of PKB due for the regency/city (UU HKPD Article 83), collected together with PKB.',
  'Belum terlambat: bunga sanksi dan denda SWDKLLJ Rp0. Batang linimasa menunjukkan bunga 1% per bulan sampai 24 bulan bila kamu telat.':
    'Not late yet: sanction interest and SWDKLLJ fine Rp0. The timeline bars show 1% interest per month up to 24 months if you are late.',
  'Rincian pajak kendaraan disalin — tempel ke WhatsApp/catatanmu. Estimasi, bukan tagihan Samsat.':
    'Vehicle tax breakdown copied — paste it into WhatsApp/your notes. An estimate, not a Samsat bill.',
  'Ketik kode wilayah platmu': 'Type your plate region code',
  'Nilai energi (jadi kWh)': 'Energy value (becomes kWh)',
  'Biaya admin kanal': 'Channel admin fee', 'Materai': 'Meterai (stamp duty)',
  'Tarif per kWh masih Rp0 — pilih kartu golongan atau isi tarif manual.':
    'The per-kWh tariff is still Rp0 — choose a class card or enter a manual tariff.',
  'Watt preset adalah contoh umum, bukan label alatmu — sesuaikan dengan nameplate. Kulkas dihitung jam kompresor menyala; estimasi tagihan pascabayar memakai tarif per kWh yang sama (blok subsidi/rekening minimum tidak dimodelkan rinci).':
    'Preset watts are common examples, not your appliance label — adjust to the nameplate. Fridges count compressor-on hours; postpaid bill estimates use the same per-kWh tariff (subsidy blocks/minimum bills are not modelled in detail).',
  'Tambah alat untuk melihat biayanya.': 'Add an appliance to see its cost.',
  'Rincian token disalin — tempel ke WhatsApp/catatanmu.':
    'Token breakdown copied — paste it into WhatsApp/your notes.',
  'Kulkas': 'Fridge', 'Mesin cuci': 'Washing machine', 'Lampu LED': 'LED lamp',
  'Pompa air': 'Water pump', 'Alat kustom': 'Custom appliance',
  'Belum ada yang ditandai — item ini dibagi ke semua orang.':
    'Nobody marked yet — this item is split across everyone.',
  'Jadwal arisan disalin.': 'Arisan schedule copied.',
  'Rincian patungan disalin — tempel ke WhatsApp grupmu.':
    'Split breakdown copied — paste it into your WhatsApp group.',
  'Salin jadwal arisan': 'Copy arisan schedule',
  'Salin untuk WhatsApp': 'Copy for WhatsApp',
};

const TEMPLATES: [RegExp, (...a: string[]) => string][] = [
  // --- PPN langkah ---
  [/^Harga jual \(belum PPN\) = (.+)$/, (x) => `Selling price (excluding PPN) = ${x}`],
  [/^Harga jual = total ÷ \(1 \+ beban efektif\) = (.+) ÷ ([\d,]+) = (.+)$/,
    (a, b, c) => `Selling price = total ÷ (1 + effective burden) = ${a} ÷ ${b} = ${c}`],
  [/^DPP nilai lain = 11\/12 × harga jual = (.+)$/, (x) => `Other-value tax base (DPP) = 11/12 × selling price = ${x}`],
  [/^DPP = harga jual penuh = (.+)$/, (x) => `Tax base (DPP) = full selling price = ${x}`],
  [/^PPN = ([\d,]+)% × DPP = (.+)$/, (r, x) => `PPN = ${r}% × tax base = ${x}`],
  [/^Total bayar = harga jual \+ PPN = (.+) \(beban efektif ([\d,]+)% dari harga jual\)$/,
    (x, e) => `Total payable = selling price + PPN = ${x} (effective burden ${e}% of the selling price)`],
  // --- pajak UMKM dinamis ---
  [/^Tanpa fasilitas Rp500 juta untuk subjek ini: seluruh omzet (.+) kena tarif 0,5%\.$/,
    (x) => `No Rp500 million facility for this subject: all revenue of ${x} is subject to the 0.5% rate.`],
  [/^Kumulatif (.+) masih di dalam bebas Rp500 juta — sisa kuota bebas (.+), PPh tahun ini Rp0 selama tidak melewati ambang\.$/,
    (a, b) => `Cumulative ${a} is still within the Rp500 million exemption — remaining exempt quota ${b}, this year's PPh is Rp0 as long as the threshold is not passed.`],
  [/^Ambang Rp500 juta terlampaui di (.+) — bulan itu pajak hanya atas kelebihannya, bulan berikutnya atas seluruh omzet bulan tersebut\. Total kena pajak (.+)\.$/,
    (m, x) => `The Rp500 million threshold is passed in ${monthEn(m)} — that month tax applies only to the excess, following months to that month's whole revenue. Total taxable ${x}.`],
  [/^kumulatif (.+) · kena pajak (.+) · PPh (.+)$/,
    (a, b, c) => `cumulative ${a} · taxable ${b} · PPh ${c}`],
  [/^0,5% × omzet kena pajak (.+)( · ILUSTRASI — subjek ini bukan penerima skema final PP 20\/2026)?$/,
    (x, ill) => `0.5% × taxable revenue ${x}${ill ? ' · ILLUSTRATION — this subject is not a recipient of the PP 20/2026 final scheme' : ''}`],
  [/^Masa (.+) (\d+): omzet kena pajak (.+), tenggat (.+?)( \(digeser dari akhir pekan\/hari libur SKB\))?\.$/,
    (m, y, x, d, sh) => `${monthEn(m)} ${y} period: taxable revenue ${x}, deadline ${monthEn(d)}${sh ? ' (shifted from a weekend/SKB holiday)' : ''}.`],
  [/^Plafon kelayakan Rp4\.800\.000\.000 · sisa ruang (.+)\.$/,
    (x) => `Eligibility ceiling Rp4.800.000.000 · remaining room ${x}.`],
  [/^PPh setahun (.+) · omzet (.+)$/, (a, b) => `PPh for the year ${a} · revenue ${b}`],
  [/^Omzet (.+) dalam rupiah$/, (m) => `${monthEn(m)} revenue in rupiah`],
  [/^Pengingat setor (\d+) \(\.ics\) diunduh — 12 tenggat tanggal 15 bulan berikutnya, digeser dari akhir pekan\/hari libur SKB\. Impor ke kalender HP-mu; estimasi per bulan ikut tertulis di tiap acara\.$/,
    (y) => `${y} payment reminder (.ics) downloaded — 12 deadlines on the 15th of the following month, shifted from weekends/SKB holidays. Import it into your phone calendar; the monthly estimate is written in each event.`],
  [/^Preset resmi dicek 13 Des 2026: komisi dinamis (.+) ([\d,]+%) \(maks Rp60\.000\/item\) \+ komisi platform subkategorimu \+ pemrosesan Rp1\.250\/pesanan\. Logistik resmi Rp540–Rp5\.060\/pesanan belum termasuk — tambahkan di fee tetap\.$/,
    (k, p) => `Official preset checked 13 Dec 2026: dynamic commission ${translatePayroll(k)} ${p} (max Rp60,000/item) + your subcategory platform commission + Rp1,250/order processing. Official logistics of Rp540–Rp5,060/order are not included yet — add them to the fixed fee.`],
  [/^(RUGI per unit — harga belum menutup HPP \+ fee\. |Sesudah HPP, diskon, dan semua fee di bawah\. )Margin ([\d,]+%|—) dari harga · markup ([\d,]+%|—) dari biaya( · fee kustom\/manual| · preset resmi berlabel tanggal)$/,
    (a, m, mk, b) => `${a.startsWith('RUGI') ? 'LOSS per unit — the price does not cover COGS (HPP) + fees yet. ' : 'After COGS (HPP), discount, and all fees below. '}Margin ${m} of price · markup ${mk} of cost${b.includes('kustom') ? ' · custom/manual fee' : ' · official preset labelled with its date'}`],
  [/^Fee platform \(komisi ([\d,]+%) \+ dinamis ([\d,]+%)\)$/,
    (a, b) => `Platform fee (commission ${a} + dynamic ${b})`],
  [/^Dasar fee (.+) \(harga − diskon penjual\)\. Total fee (.+?)( — komisi dinamis kena cap Rp60\.000\/item\.|\.) Margin memakai penyebut harga, markup penyebut biaya — keduanya ditampilkan agar tidak tertukar\.$/,
    (a, b, c) => `Fee base ${a} (price − seller discount). Total fees ${b}${c.includes('cap') ? ' — dynamic commission hits the Rp60,000/item cap.' : '.'} Margin uses price as the denominator, markup uses cost — both are shown so they are not confused.`],
  [/^Untung (.+)\/unit di harga ini \(margin ([\d,]+%)\)\. Di bawah ini margin targetmu jebol\.$/,
    (a, m) => `Profit ${a}/unit at this price (margin ${m}). Below this your target margin breaks.`],
  [/^Pembulatan …900\/…000 terdekat di atas harga minimum, selisih \+(.+) ditampilkan apa adanya\.$/,
    (x) => `Nearest …900/…000 rounding above the minimum price, the +${x} difference shown as it is.`],
  [/^Untung per unit (.+) tidak positif — BEP tidak pernah tercapai pada harga ini, berapa pun unit terjual\. Naikkan harga \(lihat harga aman\) atau turunkan HPP\/fee\.$/,
    (x) => `Profit per unit ${x} is not positive — BEP is never reached at this price, however many units sell. Raise the price (see the safe price) or lower COGS/fees.`],
  [/^BEP (\d+) unit\/bulan: kontribusi (.+)\/unit menutup biaya tetap (.+)\. Simulasi (\d+) unit = kontribusi (.+) \((di atas|di bawah) biaya tetap\)\.$/,
    (u, a, b, s, c, d) => `BEP ${u} units/month: contribution of ${a}/unit covers fixed costs of ${b}. Simulating ${s} units = contribution ${c} (${d === 'di atas' ? 'above' : 'below'} fixed costs).`],
  [/^Selisih untung (.+) vs (.+): ([+-]?.+)\/unit pada HPP & harga yang sama\. Kanal pembanding memakai preset\/contoh fee-nya sendiri berlabel — sesuaikan dengan dashboard-mu sebelum memutuskan\.$/,
    (a, b, x) => `Profit difference ${a} vs ${b}: ${x}/unit at the same COGS & price. The comparison channel uses its own labelled fee preset/example — adjust it to your dashboard before deciding.`],
  [/^(Rugi|Untung) (.+)\/unit · harga aman (.+)$/,
    (a, x, y) => `${a === 'Rugi' ? 'Loss' : 'Profit'} ${x}/unit · safe price ${y}`],
  [/^untung (.+)$/, (x) => `profit ${x}`],
  [/^(.+) \(contoh fee manual\)$/, (x) => `${x} (manual-fee example)`],
  [/^Batang (.+): untung (.+) dari harga (.+)$/, (a, x, y) => `${a} bar: profit ${x} from price ${y}`],
  [/^Kontribusi kumulatif vs biaya tetap (.+)\/bulan$/, (x) => `Cumulative contribution vs fixed costs ${x}/month`],
  [/^(\d+) unit$/, (n) => `${n} units`],
  [/^TER kategori ([ABC]) · tarif ([\d,]+%)$/, (k, t) => `TER category ${k} · rate ${t}`],
  [/^ PTKP (.+) setahun\.$/, (x) => ` PTKP ${x} per year.`],
  [/^([\d,]+%) dari bruto (.+) · total potongan (.+?)( · tarif kustom)?$/,
    (a, b, c, d) => `${a} of gross ${b} · total deductions ${c}${d ? ' · custom rates' : ''}`],
  [/^PPh 21 TER ([ABC]) \(([\d,]+%)\)$/, (k, t) => `PPh 21 TER ${k} (${t})`],
  [/^PPh 21 Rp0 bulan ini: bruto (.+) masih di bawah ambang TER kategori ([ABC]) \((.+) sebulan\), jadi tarif efektifnya 0% — bukan error\. Potongan yang berjalan hanya BPJS pekerja (.+)\.$/,
    (a, k, b, c) => `PPh 21 is Rp0 this month: gross ${a} is still below the TER category ${k} threshold (${b} per month), so the effective rate is 0% — not an error. The only running deduction is employee BPJS of ${c}.`],
  [/^PPh 21 dihitung TER kategori ([ABC]) tarif ([\d,]+%) × bruto (.+) = (.+)\. Dasar iuran BPJS (.+) \(gaji pokok \+ tunjangan tetap\)(, dengan plafon Kesehatan\/JP yang membatasi sebagian iuran)?\.$/,
    (k, t, a, b, c, d) => `PPh 21 is calculated at TER category ${k} rate ${t} × gross ${a} = ${b}. BPJS contribution base ${c} (base salary + fixed allowances)${d ? ', with Kesehatan/JP ceilings limiting part of the contributions' : ''}.`],
  [/^Bruto (.+) \+ BPJS pemberi kerja (.+) \(([\d,]+%) di atas bruto\)$/,
    (a, b, c) => `Gross ${a} + employer BPJS ${b} (${c} on top of gross)`],
  [/^lebih potong (.+)$/, (x) => `over-withheld ${x}`],
  [/^Desember lebih potong (.+): TER Jan–Nov melebihi PPh terutang setahun, selisihnya dikembalikan ke pegawai pada masa pajak terakhir\.$/,
    (x) => `December over-withholds ${x}: January–November TER exceeds the year's PPh payable, and the difference is refunded to the employee in the final tax period.`],
  [/^Potongan Desember (.+) lebih besar dari potongan TER bulanan (.+) — inilah kenapa gaji bersih Desember sering terasa menyusut\.$/,
    (a, b) => `The December deduction of ${a} is larger than the monthly TER deduction of ${b} — this is why December take-home pay often feels smaller.`],
  [/^Potongan Desember (.+) tidak lebih besar dari potongan TER bulanan (.+) pada angka ini\.$/,
    (a, b) => `The December deduction of ${a} is not larger than the monthly TER deduction of ${b} at these figures.`],
  [/^(.+): potongan TER (.+) \(([\d,]+%) × bruto\)\. Geser ke Desember untuk rekalkulasinya\.$/,
    (m, a, t) => `${monthEn(m)}: TER deduction ${a} (${t} × gross). Drag to December for its recalculation.`],
  [/^Desember: rekalkulasi Pasal 17 — potongan (lebih potong .+|.+), bukan TER (.+) seperti Jan–Nov\.$/,
    (a, b) => `December: Article 17 recalculation — deduction ${translatePayroll(a)}, not TER ${b} as in January–November.`],
  [/^Bersih (.+) · potongan (.+?)( · CONTOH)?$/, (a, b, c) => `Net ${a} · deductions ${b}${c ? ' · EXAMPLE' : ''}`],
  [/^Masa kerja ([\d.,]+) bulan — belum mencapai 1 bulan terus-menerus, jadi THR belum wajib menurut Permenaker 6\/2016 Pasal 2 ayat \(1\)\. Bukan nol yang membingungkan: haknya mulai di bulan pertama\.$/,
    (m) => `Length of service ${m} months — not yet 1 continuous month, so THR is not yet mandatory under Permenaker 6/2016 Article 2 paragraph (1). Not a confusing zero: entitlement starts in the first month.`],
  [/^Masa kerja ([\d.,]+) bulan \(≥12\) — THR penuh 1× upah sebulan (.+)\.$/,
    (m, x) => `Length of service ${m} months (≥12) — full THR of 1× one month's wages ${x}.`],
  [/^Proporsional ([\d.,]+)\/12$/, (m) => `Proportional ${m}/12`],
  [/^Masa kerja ([\d.,]+) bulan — THR proporsional ([\d.,]+)\/12 × (.+) = (.+)\.$/,
    (m, m2, a, b) => `Length of service ${m} months — proportional THR ${m2}/12 × ${a} = ${b}.`],
  [/^THR kotor (.+) − PPh 21 (.+) · ([\d,]+%) dari kotor$/,
    (a, b, c) => `Gross THR ${a} − PPh 21 ${b} · ${c} of gross`],
  [/^THR adalah penghasilan tidak teratur: digabung ke bruto bulan pembayaran \((.+) \+ (.+) = (.+)\), TER kategori ([ABC]) bergerak ([\d,]+)% → ([\d,]+)%, jadi tambahan potongan bulan itu (.+) − (.+) = (.+)\. Di Desember pajak setahun direkalkulasi Pasal 17, jadi lonjakan bulan THR bukan pajak ekstra setahun\.$/,
    (a, b, c, k, t1, t2, d, e, f) => `THR is irregular income: combined into the payment month's gross (${a} + ${b} = ${c}), TER category ${k} moves ${t1}% → ${t2}%, so that month's extra deduction is ${d} − ${e} = ${f}. In December the year's tax is recalculated under Article 17, so the THR-month spike is not extra annual tax.`],
  [/^H-7 dari (.+?) (.+?) \(Permenaker 6\/2016 Pasal 5 ayat 4; PP 36\/2021 Pasal 9 ayat 2\)\. (Masih (\d+) hari dari hari ini\.|Hari ini batas terakhirnya\.|Sudah lewat (\d+) hari dari hari ini — bila belum dibayar, denda keterlambatan 5% berlaku dan kewajiban membayar tidak hilang\.)$/,
    (hari, tgl, rest, d1, d2) => `H-7 from ${translatePayroll(hari)} ${tgl} (Permenaker 6/2016 Article 5 paragraph 4; PP 36/2021 Article 9 paragraph 2). ${d1 ? `Still ${d1} days from today.` : d2 ? `Already ${d2} days past today — if unpaid, the 5% late fine applies and the obligation to pay does not disappear.` : 'Today is the final deadline.'}`],
  [/^Saran tanggal (.+?) dari dataset libur SKB \(snapshot ([\d-]+)\): (.+)\. Tanggal Hijriah dapat berubah oleh SKB perubahan\/Keputusan Menteri Agama — tanggal di atas tetap bisa kamu ketik sendiri\.$/,
    (hari, snap, tgl) => `Suggested ${translatePayroll(hari)} date from the SKB holiday dataset (snapshot ${snap}): ${tgl}. Hijri dates can change by SKB amendment/Minister of Religious Affairs decree — you can still type the date above yourself.`],
  [/^Dataset SKB \(snapshot ([\d-]+)\) tidak memuat saran (.+?) berikutnya — ketik tanggal hari rayamu sendiri\.$/,
    (snap, hari) => `The SKB dataset (snapshot ${snap}) has no next ${translatePayroll(hari)} suggestion — type your own holiday date.`],
  [/^THR bersih (.+) · kotor (.+)$/, (a, b) => `Net THR ${a} · gross ${b}`],
  [/^1 Muharam Tahun Baru Islam (\d+) Hijriah$/, (y) => `1 Muharram Islamic New Year ${y} Hijri`],
  [/^Hari Raya Waisak (\d+) BE$/, (y) => `Waisak (Vesak) ${y} BE`],
  [/^Hari Suci Nyepi \(Tahun Baru Saka (\d+)\)$/, (y) => `Nyepi Holy Day (Saka New Year ${y})`],
  [/^Idul Adha (\d+) Hijriah$/, (y) => `Idul Adha (Eid al-Adha) ${y} Hijri`],
  [/^Idul Fitri (\d+) Hijriah( \(hari (pertama|kedua)\))?$/,
    (y, _x, d) => `Idul Fitri (Eid al-Fitr) ${y} Hijri${d ? ` (${d === 'pertama' ? 'first' : 'second'} day)` : ''}`],
  [/^Isra Mikraj Nabi Muhammad S\.A\.W\.( (\d+) Hijriah)?$/,
    (_x, y) => `Isra Mi'raj of Prophet Muhammad${y ? ` ${y} Hijri` : ''}`],
  [/^Tahun Baru (\d+) Masehi$/, (y) => `New Year ${y}`],
  [/^Tahun Baru Imlek (\d+) Kongzili$/, (y) => `Chinese New Year (Imlek) ${y} Kongzili`],
  [/^(.+) \(cuti bersama\)$/, (x) => `${translatePayroll(x)} (joint leave / cuti bersama)`],
  [/^SKB: (.+)$/, (x) => `SKB: ${translatePayroll(x)}`],
  [/^Dasar (.+) ÷ 173 — tampilan dibulatkan; jumlah per hari dihitung dari nilai eksak dasar\/173\.$/,
    (x) => `Base ${x} ÷ 173 — display is rounded; daily amounts are calculated from the exact base/173 value.`],
  [/^Dasar lembur memakai 75% keseluruhan upah \((.+) × 75% = (.+)\) karena upah pokok \+ tunjangan tetap \((.+)\) di bawah 75% keseluruhan — PP 35\/2021 Pasal 32 ayat \(4\)\.$/,
    (a, b, c) => `The overtime base uses 75% of total wages (${a} × 75% = ${b}) because base wages + fixed allowances (${c}) are below 75% of the total — PP 35/2021 Article 32 paragraph (4).`],
  [/^Dasar lembur 100% upah pokok \+ tunjangan tetap \((.+)\) — PP 35\/2021 Pasal 32 ayat \(3\)\. Upah harian: sebulan = upah sehari × (\d+) untuk pola (\d+) hari \(Pasal 33 ayat 1\), masukkan hasil kalinya sebagai upah pokok\.$/,
    (a, m, p) => `Overtime base is 100% of base wages + fixed allowances (${a}) — PP 35/2021 Article 32 paragraph (3). Daily wages: one month = a day's wages × ${m} for the ${p}-day pattern (Article 33 paragraph 1); enter the product as base wages.`],
  [/^(\d+) jam$/, (n) => `${n} hours`],
  [/^Jenis hari (.+), ketuk untuk mengganti$/, (d) => `Day type for ${translatePayroll(d)}, tap to change`],
  [/^Kurangi jam lembur (.+)$/, (d) => `Reduce ${translatePayroll(d)} overtime hours`],
  [/^Tambah jam lembur (.+)$/, (d) => `Add ${translatePayroll(d)} overtime hours`],
  [/^(.+) jam ke-(\d+): (×[\d,]+) upah sejam$/, (d, j, k) => `${translatePayroll(d)} hour ${j}: ${k} the hourly wage`],
  [/^Libur SKB minggu ini \(snapshot ([\d-]+)\): (.+)\. Tombol di atas menandai hari itu sebagai istirahat\/libur resmi\.$/,
    (snap, list) => `SKB holidays this week (snapshot ${snap}): ${list.split('; ').map((x) => { const m = x.match(/^(\S+) (.+)$/); return m ? `${translatePayroll(m[1])} ${translatePayroll(m[2])}` : x; }).join('; ')}. The button above marks those days as rest/official holidays.`],
  [/^Tidak ada libur nasional\/cuti bersama SKB minggu ini \(snapshot ([\d-]+)\)\. Hari istirahat mingguan tetap kamu tandai sendiri lewat label jenis hari\.$/,
    (snap) => `No SKB national holiday/joint leave this week (snapshot ${snap}). Mark your weekly rest day yourself via the day-type label.`],
  [/^Ada hari kerja lembur di atas (\d+) jam — batas PP 35\/2021 Pasal 26 ayat \(1\) adalah paling lama (\d+) jam sehari di luar hari istirahat\/libur resmi\. Hitungan tetap jalan sebagai estimasi\.$/,
    (a, b) => `A workday has overtime above ${a} hours — the PP 35/2021 Article 26 paragraph (1) limit is at most ${b} hours a day outside rest days/official holidays. The calculation keeps running as an estimate.`],
  [/^Total lembur hari kerja (\d+) jam melewati batas (\d+) jam seminggu \(PP 35\/2021 Pasal 26 ayat \(1\), di luar istirahat mingguan\/libur resmi\)\. Hitungan tetap jalan sebagai estimasi\.$/,
    (a, b) => `Total workday overtime of ${a} hours passes the ${b}-hours-a-week limit (PP 35/2021 Article 26 paragraph (1), outside weekly rest/official holidays). The calculation keeps running as an estimate.`],
  [/^(\d+) jam lembur \((\d+) jam hari kerja \+ (\d+) jam istirahat\/libur\) · pola (\d+) hari( · pengali kustom)?$/,
    (a, b, c, p, k) => `${a} overtime hours (${b} workday hours + ${c} rest/holiday hours) · ${p}-day pattern${k ? ' · custom multipliers' : ''}`],
  [/^(.+) — (.+) (\d+) jam \(([\d,]+)× upah sejam\)$/,
    (d, j, jam, k) => `${translatePayroll(d)} — ${translatePayroll(j)} ${jam} hours (${k}× hourly wage)`],
  [/^Lembur (.+) · (\d+) jam$/, (a, n) => `Overtime ${a} · ${n} hours`],
  [/^(\d+) hari libur SKB ditandai sebagai istirahat\/libur resmi\.$/,
    (n) => `${n} SKB holiday day(s) marked as rest/official holidays.`],
  [/^Pasal (\d+)( ayat \((\d+)\))?$/, (n, _x, a) => `Article ${n}${a ? ` paragraph (${a})` : ''}`],
  [/^(\d+) tahun( (\d+) bulan)?$/, (t, _x, b) => `${t} years${b ? ` ${b} months` : ''}`],
  [/^(\d+) bulan$/, (b) => `${b} months`],
  [/^Masa kerja (.+) \((\d+) bulan\) → tangga UP (\d+) bulan upah(, UPMK (\d+) bulan upah\.|, UPMK belum berlaku \(mulai masa kerja 3 tahun\)\.)( UP sudah di puncak tangga 9× sejak 8 tahun\.)?$/,
    (masa, bln, up, _x, upmk, puncak) => `Length of service ${translatePayroll(masa)} (${bln} months) → UP ladder ${up} months' wages${upmk ? `, UPMK ${upmk} months' wages.` : ', UPMK not yet applicable (starts at 3 years of service).'}${puncak ? ' UP is already at the 9× ladder peak since 8 years.' : ''}`],
  [/^(.+) Faktor menurut (.+): UP (.+), UPMK (.+?)(, ditambah UPH dan uang pisah menurut PK\/PP\/PKB\.|, ditambah UPH\.)( Hasil di bawah memakai faktor kustom pilihanmu\.)?$/,
    (ket, pasal, fup, fupmk, tambah, kustom) => `${translatePayroll(ket)} Factors under ${translatePayroll(pasal)}: UP ${fup}, UPMK ${fupmk}${tambah.includes('uang pisah') ? ', plus UPH and separation payment under PK/PP/PKB.' : ', plus UPH.'}${kustom ? ' The result below uses your chosen custom factors.' : ''}`],
  [/^Total kotor (.+) − PPh final (.+) · ([\d,]+%) dari kotor( · faktor kustom)?$/,
    (a, b, c, d) => `Gross total ${a} − final PPh ${b} · ${c} of gross${d ? ' · custom factors' : ''}`],
  [/^Uang pesangon \(UP\) (\d+)× upah × (.+)$/, (n, f) => `Severance pay (UP) ${n}× wages × ${f}`],
  [/^UPMK (\d+)× upah × (.+)$/, (n, f) => `UPMK ${n}× wages × ${f}`],
  [/^Terbilang bersih: (.+) rupiah\.$/, (x) => `Net amount in words (Indonesian terbilang, as on Indonesian documents): ${x} rupiah.`],
  [/^PPh 21 final pesangon \(PP 68\/2009 Pasal 4\) atas total kotor (.+) — definisinya termasuk UPMK dan UPH: (.+) → total (.+)\. (Bruto sampai Rp50\.000\.000 tarifnya 0%, tetapi perusahaan tetap wajib memberi bukti potong\.|Lapisan 0% berlaku untuk Rp50\.000\.000 pertama\. )Dibayar dalam paling lama 2 tahun kalender tetap dianggap sekaligus; bagian yang baru dibayar tahun ketiga memakai tarif Pasal 17 \(Pasal 6\)\.$/,
    (a, lap, tot, mid) => `Final PPh 21 on severance (PP 68/2009 Article 4) on the gross total ${a} — its definition includes UPMK and UPH: ${lap} → total ${tot}. ${mid.startsWith('Bruto') ? 'Gross up to Rp50,000,000 is taxed at 0%, but the company must still provide a withholding slip. ' : 'The 0% layer applies to the first Rp50,000,000. '}Paid within at most 2 calendar years still counts as a lump sum; parts only paid in the third year use Article 17 rates (Article 6).`],
  [/^Bersih (.+) · kotor (.+)$/, (a, b) => `Net ${a} · gross ${b}`],
  [/^Label baris UPH (\d+)$/, (n) => `UPH line ${n} label`],
  [/^Jumlah baris UPH (\d+) dalam rupiah$/, (n) => `UPH line ${n} amount in rupiah`],
  [/^Hapus baris UPH (\d+)$/, (n) => `Delete UPH line ${n}`],
  [/^Gagal membuka dialog cetak: (.+)$/, (x) => `Failed to open the print dialog: ${x}`],
  [/^PPh 21 \(TER ([ABC])\)$/, (k) => `PPh 21 (TER ${k})`],
  [/^PPh 21 Rp0: bruto (.+) di bawah ambang TER kategori ([ABC]) \((.+)\/bulan\) — bukan error\. BPJS pekerja (.+)\.$/,
    (a, k, b, c) => `PPh 21 is Rp0: gross ${a} is below the TER category ${k} threshold (${b}/month) — not an error. Employee BPJS ${c}.`],
  [/^TER kategori ([ABC]) tarif ([\d,]+)% × bruto (.+) = PPh 21 (.+); BPJS pekerja (.+) \(dasar iuran (.+)\)\.$/,
    (k, t, a, b, c, d) => `TER category ${k} rate ${t}% × gross ${a} = PPh 21 ${b}; employee BPJS ${c} (contribution base ${d}).`],
  [/^Label baris (penghasilan|potongan) (\d+)$/,
    (j, n) => `${j === 'penghasilan' ? 'Income' : 'Deduction'} line ${n} label`],
  [/^Jumlah baris (penghasilan|potongan) (\d+) \(rupiah\)$/,
    (j, n) => `${j === 'penghasilan' ? 'Income' : 'Deduction'} line ${n} amount (rupiah)`],
  [/^(Naikkan|Turunkan|Hapus) baris (penghasilan|potongan) (\d+)$/,
    (v, j, n) => `${v === 'Naikkan' ? 'Move up' : v === 'Turunkan' ? 'Move down' : 'Delete'} ${j === 'penghasilan' ? 'income' : 'deduction'} line ${n}`],
  [/^(\d+) karyawan valid siap cetak( · (\d+) baris bermasalah \(tidak ikut dicetak\))?\. Ketuk nama untuk pratinjau slipnya\.$/,
    (n, _x, g) => `${n} valid employees ready to print${g ? ` · ${g} problem rows (not printed)` : ''}. Tap a name to preview their payslip.`],
  [/^Baris (\d+): (.+)$/, (n, m) => `Row ${n}: ${m.split('; ').map((x) => translatePayroll(x)).join('; ')}`],
  [/^gaji_pokok "(.+)" bukan angka$/, (x) => `gaji_pokok "${x}" is not a number`],
  [/^(tunjangan_tetap|tunjangan_tidak_tetap|potongan_lain) "(.+)" bukan angka ≥ 0$/,
    (l, x) => `${l} "${x}" is not a number ≥ 0`],
  [/^status_ptkp "(.+)" tidak dikenal \(pakai TK\/0–TK\/3 atau K\/0–K\/3\)$/,
    (x) => `status_ptkp "${x}" is not recognised (use TK/0–TK/3 or K/0–K/3)`],
  [/^duplikat baris (\d+) \(nama( \+ NIK)? sama\) — periksa, baris ini tidak ikut dicetak$/,
    (n, nik) => `duplicate of row ${n} (same name${nik ? ' + NIK' : ''}) — check it, this row is not printed`],
  [/^CSV tidak terbaca: (.+)$/, (x) => `CSV unreadable: ${x}`],
  [/^bersih (.+)$/, (x) => `net ${x}`],
  [/^Cetak (\d+) slip batch berurutan$/, (n) => `Print ${n} batch payslips in sequence`],
  [/^Dialog cetak dibuka untuk (\d+) slip berurutan — pilih “Save as PDF” sebagai tujuan\.$/,
    (n) => `Print dialog opened for ${n} payslips in sequence — choose “Save as PDF” as the destination.`],
  [/^Uang dibayar (.+) belum menutup total (.+) — kurang (.+)\.$/,
    (a, b, c) => `Cash paid ${a} does not cover the total ${b} yet — short ${c}.`],
  [/^Total (.+) · dibayar (.+) \((.+)\)( · terbilang (.+) rupiah)?$/,
    (a, b, m, _x, t) => `Total ${a} · paid ${b} (${translatePayroll(m)})${t ? ` · amount in words (Indonesian) ${t} rupiah` : ''}`],
  [/^Nomor nota (.+) — urut harian naik otomatis saat kamu menekan “Nota baru”( dan tersimpan di profil toko perangkat ini\.| selama halaman ini terbuka; nyalakan profil toko agar urutnya tersimpan antar kunjungan\.)$/,
    (n, rest) => `Note number ${n} — the daily sequence rises automatically when you press “New note”${rest.includes('tersimpan di profil') ? ' and is stored in this device shop profile.' : ' while this page is open; switch on the shop profile so the sequence is stored between visits.'}`],
  [/^Total (.+) · (kurang|kembali) (.+)$/,
    (a, k, b) => `Total ${a} · ${k === 'kurang' ? 'short' : 'change'} ${b}`],
  [/^Nama item (\d+)$/, (n) => `Item ${n} name`],
  [/^(Kurangi|Tambah) qty item (\d+)$/, (v, n) => `${v === 'Kurangi' ? 'Reduce' : 'Add'} item ${n} quantity`],
  [/^Harga satuan item (\d+) dalam rupiah$/, (n) => `Item ${n} unit price in rupiah`],
  [/^Hapus item (\d+)$/, (n) => `Delete item ${n}`],
  [/^Nota baru (.+) — item dikosongkan, nomor urut naik\.$/,
    (n) => `New note ${n} — items cleared, sequence number raised.`],
  [/^Dialog cetak dibuka untuk kertas (.+) — hasil thermal bergantung printer\/driver kamu\.$/,
    (k) => `Print dialog opened for ${k} paper — thermal results depend on your printer/driver.`],
  [/^(.+): (Perda .+)\. BPHTB (.+)%\, NPOPTKP (.+) \(waris (.+)\), PBB-P2 (.+)%\, NJOPTKP (.+)\. (.+)$/,
    (nama, perda, t, n, w, tp, nj, cat) => `${nama}: ${translatePayroll(perda)}. BPHTB ${t}%, NPOPTKP ${n} (inheritance ${w}), PBB-P2 ${tp}%, NJOPTKP ${nj}. ${translatePayroll(cat)}`],
  [/^Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024 tentang Pajak Daerah dan Retribusi Daerah \(berlaku 5 Januari 2024\)$/,
    () => 'Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024 tentang Pajak Daerah dan Retribusi Daerah (DKI Jakarta Provincial Regulation No. 1 of 2024 on Regional Taxes and Levies, in force 5 January 2024)'],
  [/^Perda Kota Bogor Nomor 11 Tahun 2023 tentang Pajak Daerah dan Retribusi Daerah jo\. Perda Nomor 4 Tahun 2025 \(tarif PBB-P2 tunggal 0,25%\)$/,
    () => 'Perda Kota Bogor Nomor 11 Tahun 2023 tentang Pajak Daerah dan Retribusi Daerah jo. Perda Nomor 4 Tahun 2025 (Bogor City Regulation No. 11 of 2023 on Regional Taxes and Levies as amended by Regulation No. 4 of 2025; single PBB-P2 rate 0.25%)'],
  [/^Mode manual: angka awal adalah lantai\/batas UU HKPD \(NPOPTKP Rp80 jt\/waris Rp300 jt, NJOPTKP Rp10 jt, tarif BPHTB batas atas 5%\) dan contoh tarif PBB 0,2% — BUKAN tarif nasional\. Isi dari Perda daerahmu sebelum memakai hasilnya\.$/,
    () => 'Manual mode: the starting figures are the UU HKPD floors/caps (NPOPTKP Rp80 million/inheritance Rp300 million, NJOPTKP Rp10 million, BPHTB rate cap 5%) and an example PBB rate of 0.2% — NOT national rates. Fill them from your regional regulation (Perda) before using the result.'],
  [/^Dasar (.+) masih di dalam NPOPTKP (.+) — BPHTB Rp0 untuk perolehan ini \(pengecualian\/fasilitas lain tetap periksa ke Bapenda\)\.$/,
    (a, b) => `Base ${a} is still within NPOPTKP ${b} — BPHTB Rp0 for this acquisition (still check other exemptions/facilities with Bapenda).`],
  [/^NPOPTKP (.+) bebas pajak; sisanya (.+) kena tarif (.+)%\.( Dasar memakai NJOP karena NPOP lebih rendah dari NJOP\.)?$/,
    (a, b, t, njop) => `NPOPTKP ${a} is tax-free; the remaining ${b} is taxed at ${t}%.${njop ? ' The base uses NJOP because NPOP is lower than NJOP.' : ''}`],
  [/^(.+)% × \((.+) − NPOPTKP (.+)\)( · parameter manual\/kustom)?$/,
    (t, a, b, k) => `${t}% × (${a} − NPOPTKP ${b})${k ? ' · manual/custom parameters' : ''}`],
  [/^NJOP (.+) dipakai karena lebih tinggi dari NPOP (.+)\.$/,
    (a, b) => `NJOP ${a} is used because it is higher than NPOP ${b}.`],
  [/^NPOP (.+) \(NJOP pembanding (.+)\)\.$/, (a, b) => `NPOP ${a} (comparison NJOP ${b}).`],
  [/^Bumi (.+) m² × (.+) \+ bangunan (.+) m² × (.+)\.$/,
    (a, b, c, d) => `Land ${a} m² × ${b} + building ${c} m² × ${d}.`],
  [/^Harga (.+) \+ biaya di luar harga (.+)\.$/, (a, b) => `Price ${a} + costs beyond the price ${b}.`],
  [/^BPHTB (.+) \+ notaris estimasi (.+) \+ lain-lain (.+)\.$/,
    (a, b, c) => `BPHTB ${a} + notary estimate ${b} + other costs ${c}.`],
  [/^PBB-P2 dipungut berdasarkan penetapan \(SPPT\), bukan hitungan sendiri — angka ini estimasi dari NJOP yang kamu isi\. NJOPTKP hanya untuk satu objek per wajib pajak di daerah ini per tahun\.( .+)?$/,
    (cat) => `PBB-P2 is collected based on an assessment (SPPT), not self-calculation — this figure is an estimate from the NJOP you entered. NJOPTKP applies to only one object per taxpayer in this region per year.${cat ? ' ' + translatePayroll(cat.trim()) : ''}`],
  [/^BPHTB (.+) · total dana (.+)$/, (a, b) => `BPHTB ${a} · total funds ${b}`],
  [/^(\d+) tahun$/, (n) => `${n} years`],
  [/^Bunga fixed (.+)%\/tahun selama (\d+) tahun pertama, plafon (.+)\.$/,
    (a, b, c) => `Fixed interest ${a}%/year for the first ${b} years, ceiling ${c}.`],
  [/^Asumsi floating (.+)%\/tahun mulai bulan (\d+): (naik|turun) (.+)\/bulan dari masa fixed\.$/,
    (a, b, v, c) => `Floating assumption ${a}%/year from month ${b}: ${v === 'naik' ? 'up' : 'down'} ${c}/month from the fixed period.`],
  [/^Harga (.+) − DP (.+)% \((.+)\) · LTV (.+)%\.$/,
    (a, b, c, d) => `Price ${a} − DP ${b}% (${c}) · LTV ${d}%.`],
  [/^Total dibayar (.+) selama (\d+) tahun pada asumsi bunga ini\.$/,
    (a, b) => `Total paid ${a} over ${b} years under this interest assumption.`],
  [/^DP (.+) \+ BPHTB estimasi (.+) \+ notaris estimasi 1% (.+) \+ biaya bank (.+)\.$/,
    (a, b, c, d) => `DP ${a} + BPHTB estimate ${b} + notary 1% estimate ${c} + bank fees ${d}.`],
  [/^Cicilan acuan (.+) dari gaji (.+) — zona (.+)\.$/,
    (a, b, z) => `Reference instalment ${a} from salary ${b} — ${translatePayroll(z)} zone.`],
  [/^DSR (.+)% berada di zona (.+) menurut patokan umum \(≤30% ringan, 30–40% hati-hati, >40% berat\) — patokan umum, bukan persetujuan bank\.$/,
    (a, z) => `DSR ${a}% is in the ${translatePayroll(z)} zone by the general benchmark (≤30% light, 30–40% caution, >40% heavy) — a general benchmark, not bank approval.`],
  [/^Saldo turun ke Rp0 persis di bulan (\d+) \(jadwal integer rupiah\)\.$/,
    (n) => `The balance falls to exactly Rp0 in month ${n} (integer-rupiah schedule).`],
  [/^Tebing cicilan di bulan (\d+): dari (.+) menjadi (.+) \(([+−])(.+)\) pada asumsi floating (.+)%\. Saldo menutup persis Rp0 di bulan (\d+)\.$/,
    (m, a, b, s, d, f, n) => `Instalment cliff in month ${m}: from ${a} to ${b} (${s}${d}) under the ${f}% floating assumption. The balance closes at exactly Rp0 in month ${n}.`],
  [/^Thn (\d+)$/, (n) => `Yr ${n}`],
  [/^Pokok (.+)$/, (a) => `Principal ${a}`],
  [/^Bunga (.+)$/, (a) => `Interest ${a}`],
  [/^Penawaran A \(utama\): cicilan fixed (.+), floating (.+), total bunga (.+)\. Penawaran B: cicilan fixed (.+), floating (.+), total bunga (.+)\. (.+)$/,
    (a, b, c, d, e, f, g) => `Offer A (main): fixed instalment ${a}, floating ${b}, total interest ${c}. Offer B: fixed instalment ${d}, floating ${e}, total interest ${f}. ${translatePayroll(g)}`],
  [/^Total bunga keduanya sama pada asumsi ini\.$/, () => 'Both total interest figures are equal under this assumption.'],
  [/^Selisih total bunga (.+) — penawaran (A|B) lebih hemat bunga pada asumsi ini \(biaya awal\/provisi belum dibandingkan\)\.$/,
    (a, w) => `Total interest difference ${a} — offer ${w} saves more interest under this assumption (upfront/provision fees not yet compared).`],
  [/^Jadwal (\d+) bulan integer rupiah: Σ pokok = plafon (.+), saldo akhir Rp0 persis, cicilan terakhir (.+) menyerap residu pembulatan\.$/,
    (n, a, b) => `${n}-month integer-rupiah schedule: Σ principal = ceiling ${a}, final balance exactly Rp0, final instalment ${b} absorbs the rounding residue.`],
  [/^Cicilan fixed (.+) · floating (.+)$/, (a, b) => `Fixed instalment ${a} · floating ${b}`],
  [/^Plat (.+) — (.+)$/, (k, w) => `Plate ${k} — ${platEn(w)}`],
  [/^Kode "(.+)" tidak ada di dataset plat$/, (k) => `Code "${k}" is not in the plate dataset`],
  [/^(.+)\. Kode menunjukkan wilayah registrasi kendaraan, bukan domisili pemilik sekarang\.( Plat B lintas provinsi \(Jakarta\/Depok\/Bekasi\/Tangerang\) — pilih preset provinsi sesuai STNK-mu, tidak dipasang otomatis\.)?$/,
    (lingkup, lintas) => `${platEn(lingkup)}. The code shows the vehicle registration region, not the owner current domicile.${lintas ? ' Plate B crosses provinces (Jakarta/Depok/Bekasi/Tangerang) — choose the province preset matching your STNK; it is not applied automatically.' : ''}`],
  [/^(.+): (Perda .+)\. Tarif progresif (.+)% \(ke-1 s\.d\. ke-5\+\)\. (.+)$/,
    (nama, perda, tarif, cat) => `${platEn(nama)}: ${translatePayroll(perda)}. Progressive rates ${tarif}% (1st to 5th+). ${translatePayroll(cat)}`],
  [/^Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024 tentang Pajak Daerah dan Retribusi Daerah$/,
    () => 'Perda Provinsi DKI Jakarta Nomor 1 Tahun 2024 tentang Pajak Daerah dan Retribusi Daerah (DKI Jakarta Provincial Regulation No. 1 of 2024 on Regional Taxes and Levies)'],
  [/^Perda Provinsi Jawa Barat Nomor 9 Tahun 2023 tentang Pajak Daerah dan Retribusi Daerah \(ditetapkan 29 Desember 2023, berlaku 1 Januari 2024; ketentuan PKB\/opsen mengikuti UU HKPD mulai 5 Januari 2025\)$/,
    () => 'Perda Provinsi Jawa Barat Nomor 9 Tahun 2023 tentang Pajak Daerah dan Retribusi Daerah (West Java Provincial Regulation No. 9 of 2023 on Regional Taxes and Levies; enacted 29 December 2023, in force 1 January 2024; PKB/opsen provisions follow UU HKPD from 5 January 2025)'],
  [/^PKB pokok \((.+)% kepemilikan ke-(.+)\)$/, (t, n) => `Principal PKB (${t}% ownership #${n})`],
  [/^Opsen PKB \((.+)% dari PKB\)$/, (t) => `PKB opsen (${t}% of PKB)`],
  [/^PKB (.+) \+ opsen (.+) \+ SWDKLLJ (Rp\s?[\d.]+)( \+ denda (.+))?( · tarif manual\/kustom)?$/,
    (a, b, c, _x, d, k) => `PKB ${a} + opsen ${b} + SWDKLLJ ${c}${d ? ` + fines ${d}` : ''}${k ? ' · manual/custom rates' : ''}`],
  [/^(.+)% × dasar (.+) \(NJKB (.+) × bobot (.+)\)$/,
    (t, a, b, c) => `${t}% × base ${a} (NJKB ${b} × weight ${c})`],
  [/^Terlambat (\d+) hari, tetapi saklar pemutihan menyala: bunga \+ denda dikosongkan hanya bila daerahmu benar sedang pemutihan — periksa pengumuman resmi\.$/,
    (n) => `${n} days late, but the amnesty (pemutihan) switch is on: interest + fines are zeroed only if your region truly has an amnesty running — check the official announcement.`],
  [/^Terlambat (\d+) hari \((\d+) bulan bunga\): bunga sanksi 1%\/bulan × (\d+) × \(PKB\+opsen\) = (.+), denda SWDKLLJ tangga hari = (.+)\.$/,
    (d, m, m2, a, b) => `${d} days late (${m} interest months): sanction interest 1%/month × ${m2} × (PKB+opsen) = ${a}, SWDKLLJ day-ladder fine = ${b}.`],
  [/^Total estimasi (.+) · PKB (.+) \+ opsen (.+)$/,
    (a, b, c) => `Estimated total ${a} · PKB ${b} + opsen ${c}`],
  [/^(.+) − potongan (.+)$/, (a, b) => `${a} − deductions ${b}`],
  [/^PPJ (.+) \+ admin (.+) \+ materai (.+)$/, (a, b, c) => `PPJ ${a} + admin ${b} + meterai ${c}`],
  [/^(.+) kWh seminggu incl\. PPJ\/admin\/materai sekali beli$/,
    (a) => `${a} kWh a week incl. PPJ/admin/meterai in one purchase`],
  [/^(.+) kWh sebulan incl\. PPJ\/admin\/materai sekali beli$/,
    (a) => `${a} kWh a month incl. PPJ/admin/meterai in one purchase`],
  [/^Target (.+) kWh\/hari pada tarif Rp(.+)\/kWh \+ PPJ (.+)%\. Beli token mingguan\/bulanan sekali jalan menghemat biaya admin kanal per transaksi\.$/,
    (a, b, c) => `Target ${a} kWh/day at Rp${b}/kWh + PPJ ${c}%. Buying weekly/monthly tokens in one go saves the per-transaction channel admin fee.`],
  [/^(.+) kWh\/hari semua alat, tarif \+ PPJ$/, (a) => `${a} kWh/day all appliances, tariff + PPJ`],
  [/^Termahal: (.+) (.+)\/bulan$/, (n, a) => `Most expensive: ${translatePayroll(n)} ${a}/month`],
  [/^Token (.+) = (.+) kWh · alat (.+)\/bln$/, (a, b, c) => `Token ${a} = ${b} kWh · appliances ${c}/month`],
  [/^Nama alat (\d+)$/, (n) => `Appliance ${n} name`],
  [/^Hapus alat (.+)$/, (n) => `Delete appliance ${translatePayroll(n)}`],
  [/^Watt (.+)$/, (n) => `Watts ${translatePayroll(n)}`],
  [/^Geser jam pemakaian (.+) per hari$/, (n) => `Slide ${translatePayroll(n)} usage hours per day`],
  [/^Nama orang (\d+)$/, (n) => `Person ${n} name`],
  [/^Hapus (.+)$/, (n) => `Delete ${n}`],
  [/^Nama item (\d+)$/, (n) => `Item ${n} name`],
  [/^Hapus item (.+)$/, (n) => `Delete item ${n}`],
  [/^Harga (.+) dalam rupiah$/, (n) => `${n} price in rupiah`],
  [/^Siapa ikut (.+)$/, (n) => `Who joins ${n}`],
  [/^Dibagi ke (\d+) orang\.$/, (n) => `Split across ${n} people.`],
  [/^Orang (\d+)$/, (n) => `Person ${n}`],
  [/^Peserta (\d+)$/, (n) => `Participant ${n}`],
  [/^Item (\d+)$/, (n) => `Item ${n}`],
  [/^Nama peserta arisan (\d+), giliran ke-(\d+)$/, (a, b) => `Arisan participant ${a} name, turn #${b}`],
  [/^Naikkan giliran (.+)$/, (n) => `Move ${n} turn up`],
  [/^Turunkan giliran (.+)$/, (n) => `Move ${n} turn down`],
  [/^Hapus peserta (.+)$/, (n) => `Delete participant ${n}`],
  [/^Subtotal (.+) \+ pajak (.+) \+ servis (.+)$/, (a, b, c) => `Subtotal ${a} + tax ${b} + service ${c}`],
  [/^(\d+) item · (\d+) orang( · bagi rata| · per item)$/,
    (a, b, m) => `${a} items · ${b} people${m.includes('rata') ? ' · split equally' : ' · per item'}`],
  [/^Sisa pembulatan rupiah ditanggung: (.+) \(metode sisa terbesar, deterministik\)\. Jumlah semua bagian = (.+), persis total tagihan\.$/,
    (n, a) => `Rupiah rounding remainder borne by: ${n} (largest-remainder method, deterministic). Sum of all shares = ${a}, exactly the bill total.`],
  [/^Pembagian menutup persis tanpa sisa pembulatan\. Jumlah semua bagian = (.+)\.$/,
    (a) => `The split closes exactly with no rounding remainder. Sum of all shares = ${a}.`],
  [/^(\d+) peserta × iuran (.+)$/, (n, a) => `${n} participants × contribution ${a}`],
  [/^(\d+) putaran$/, (n) => `${n} rounds`],
  [/^Satu penerima per putaran, semua kebagian dalam (\d+) putaran\.$/,
    (n) => `One recipient per round, everyone gets a turn within ${n} rounds.`],
  [/^Arisan (\d+) peserta · terkumpul (.+)\/putaran$/,
    (n, a) => `Arisan ${n} participants · collected ${a}/round`],
  [/^Total (.+) · (\d+) orang$/, (a, n) => `Total ${a} · ${n} people`],
  [/^(RUGI per unit — harga belum menutup HPP \+ fee\. |Sesudah HPP, diskon, dan semua fee di bawah\. )Margin (.+) dari harga · markup (.+) dari biaya( · fee kustom\/manual| · preset resmi berlabel tanggal)$/,
    (awal, m, mk, akhir) => `${awal.startsWith('RUGI') ? 'LOSS per unit — the price does not cover COGS + fees yet. ' : 'After COGS, discount, and all fees below. '}Margin ${m} of price · markup ${mk} of cost${akhir.includes('kustom') ? ' · custom/manual fees' : ' · dated official preset'}`],
];

/** Terjemahkan satu string mesin gaji/pajak/UMKM ke Inggris (locale en saja). */
export function translatePayroll(text: string): string {
  if (!text) return text;
  if (text.includes('\n')) return text.split('\n').map((line) => translatePayroll(line)).join('\n');
  const exact = EXACT[text];
  if (exact) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = text.match(re);
    if (m) return fn(...m.slice(1));
  }
  const mon = monthEn(text);
  if (mon !== text) return mon;
  return text;
}

/** Nama wilayah plat: nama resmi dipertahankan, arah mata angin diglos. */
export function platEn(text: string): string {
  return text
    .replace(/DKI Jakarta & sekitar/g, 'DKI Jakarta & surroundings')
    .replace(/DI Yogyakarta/g, 'DI Yogyakarta (Special Region of Yogyakarta)')
    .replace(/Jawa Tengah/g, 'Central Java (Jawa Tengah)')
    .replace(/Jawa Timur/g, 'East Java (Jawa Timur)')
    .replace(/Jawa Barat/g, 'West Java (Jawa Barat)')
    .replace(/Sumatera Barat/g, 'West Sumatra (Sumatera Barat)')
    .replace(/Sumatera Utara/g, 'North Sumatra (Sumatera Utara)')
    .replace(/Sumatera Selatan/g, 'South Sumatra (Sumatera Selatan)')
    .replace(/Kepulauan Bangka Belitung/g, 'Bangka Belitung Islands (Kepulauan Bangka Belitung)')
    .replace(/Kepulauan Riau/g, 'Riau Islands (Kepulauan Riau)')
    .replace(/Kalimantan Selatan/g, 'South Kalimantan (Kalimantan Selatan)')
    .replace(/Kalimantan Barat/g, 'West Kalimantan (Kalimantan Barat)')
    .replace(/Kalimantan Tengah/g, 'Central Kalimantan (Kalimantan Tengah)')
    .replace(/Kalimantan Timur/g, 'East Kalimantan (Kalimantan Timur)')
    .replace(/Kalimantan Utara/g, 'North Kalimantan (Kalimantan Utara)')
    .replace(/Sulawesi Utara/g, 'North Sulawesi (Sulawesi Utara)')
    .replace(/Sulawesi Barat/g, 'West Sulawesi (Sulawesi Barat)')
    .replace(/Sulawesi Selatan/g, 'South Sulawesi (Sulawesi Selatan)')
    .replace(/Sulawesi Tengah/g, 'Central Sulawesi (Sulawesi Tengah)')
    .replace(/Sulawesi Tenggara/g, 'Southeast Sulawesi (Sulawesi Tenggara)')
    .replace(/Maluku Utara/g, 'North Maluku (Maluku Utara)')
    .replace(/Nusa Tenggara Timur/g, 'East Nusa Tenggara (Nusa Tenggara Timur)')
    .replace(/Nusa Tenggara Barat/g, 'West Nusa Tenggara (Nusa Tenggara Barat)')
    .replace(/Papua Pegunungan/g, 'Highland Papua (Papua Pegunungan)')
    .replace(/Papua Selatan/g, 'South Papua (Papua Selatan)')
    .replace(/Papua Tengah/g, 'Central Papua (Papua Tengah)')
    .replace(/Papua Barat Daya/g, 'Southwest Papua (Papua Barat Daya)')
    .replace(/Papua Barat/g, 'West Papua (Papua Barat)')
    .replace(/sebagian/g, 'part of')
    .replace(/dan sekitarnya/g, 'and surroundings')
    .replace(/dan Nias bagian barat/g, 'and western Nias')
    .replace(/dan pesisir timur/g, 'and the east coast')
    .replace(/dan daratan Minahasa/g, 'and the Minahasa mainland')
    .replace(/dan bagian selatan/g, 'and the southern part')
    .replace(/Seluruh/g, 'All of')
    .replace(/Kepulauan Sangihe/g, 'Sangihe Islands')
    .replace(/^Bagian utara$/g, 'Northern part')
    .replace(/^Bagian tengah:/g, 'Central part:')
    .replace(/dan wilayah terkait sesudah pemekaran/g, 'and related areas after the regional split')
    .replace(/\(penyesuaian Regident\)/g, '(Regident adjustment)')
    .replace(/\(penyesuaian 2024\)/g, '(2024 adjustment)')
    .replace(/\(penyesuaian dari PB\)/g, '(adjustment from PB)')
    .replace(/\bdan\b/g, 'and');
}

