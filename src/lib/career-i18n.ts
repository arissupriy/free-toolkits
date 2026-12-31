// Penerjemah string mesin kategori Karier & Administrasi Indonesia
// (English Part 6 chunk A): lib karier-pipeline/* tetap menghasilkan
// label/pesan Bahasa Indonesia (dikunci tes unit + dataset resmi);
// komponen locale en menerjemahkannya di sisi klien lewat peta eksak +
// templat regex di sini — pola yang sama dengan finance-i18n.ts.
// Data khas Indonesia (nama wilayah, istilah resmi CPNS/SNPMB/NIK/
// NPWP/KK, label sumber + validUntil dataset) tetap persis; yang
// diterjemahkan hanya label/penjelasan UI di sekitarnya. Angka
// regulasi dan isi dataset tidak diubah.

const EXACT: Record<string, string> = {
  // --- NIK/NPWP/KK: label segmen ---
  'Provinsi': 'Province',
  'Kabupaten/Kota': 'Regency/City',
  'Kecamatan': 'District (kecamatan)',
  'Tanggal lahir': 'Date of birth',
  'Bulan lahir': 'Month of birth',
  'Tahun lahir': 'Year of birth',
  'Nomor urut': 'Sequence number',
  'Tanggal penerbitan': 'Issue date',
  'Kode provinsi 2 digit pertama — menunggu digit.': 'First 2 digits: province code — waiting for digits.',
  'Kode kab/kota digit 1–4 — menunggu digit.': 'Digits 1–4: regency/city code — waiting for digits.',
  'Kode kecamatan digit 1–6 — menunggu digit.': 'Digits 1–6: district code — waiting for digits.',
  'Digit 7–8: tanggal; perempuan ditambah 40 (41–71).':
    'Digits 7–8: day; for women 40 is added (41–71).',
  'Digit 9–10: bulan 01–12.': 'Digits 9–10: month 01–12.',
  'Digit 11–12: dua digit terakhir tahun.': 'Digits 11–12: last two digits of the year.',
  'Digit 13–16: nomor urut pendaftaran di kecamatan pada tanggal lahir yang sama.':
    'Digits 13–16: registration sequence in the district for the same birth date.',
  'Digit 13–16: nomor urut penerbitan.': 'Digits 13–16: issuance sequence number.',
  'Digit 7–12: tanggal KK diterbitkan (DDMMYY), tanpa aturan +40.':
    'Digits 7–12: KK issue date (DDMMYY), without the +40 rule.',
  'Tanggal NIK hanya 01–31 (laki-laki) atau 41–71 (perempuan, tanggal + 40). Nilai 00, 32–40, dan 72–99 tidak dipakai.':
    'NIK day digits are only 01–31 (male) or 41–71 (female, day + 40). Values 00, 32–40, and 72–99 are not used.',
  'Bulan hanya 01–12; periksa digit 9–10, mungkin tertukar dengan tanggal.':
    'Months are only 01–12; check digits 9–10, they may be swapped with the day.',
  'Nomor urut 0000 janggal': 'Sequence 0000 looks wrong',
  'Nomor urut dimulai dari 0001; 0000 menandakan kemungkinan salah ketik.':
    'Sequence numbers start at 0001; 0000 suggests a possible typo.',
  'Nomor urut pendaftaran kelahiran di kecamatan tersebut pada tanggal yang sama.':
    'Birth registration sequence in that district on the same date.',
  'Nomor urut penerbitan KK di kecamatan tersebut pada tanggal itu.':
    'KK issuance sequence in that district on that date.',
  'Format konsisten: semua segmen masuk akal. Ini bukan bukti NIK terdaftar di Dukcapil.':
    'Consistent format: every segment makes sense. This is not proof the NIK is registered at Dukcapil (civil registry).',
  'Ada segmen yang janggal — kartu merah menunjuk digit persisnya.':
    'A segment looks wrong — the red card points at the exact digits.',
  'Format konsisten: wilayah, tanggal penerbitan, dan nomor urut masuk akal. Bukan bukti KK aktif di Dukcapil.':
    'Consistent format: region, issue date, and sequence make sense. Not proof the KK is active at Dukcapil (civil registry).',
  'Isi kedua NIK sampai tanggal lahirnya terbaca untuk membandingkan.':
    'Fill in both NIKs until their birth dates can be read to compare them.',
  'Uraian struktur NIK (format saja, bukan cek Dukcapil):':
    'NIK structure breakdown (format only, not a Dukcapil check):',
  // --- NPWP ---
  'Ketik digit NPWP — tanda pisah muncul sendiri di tempatnya.':
    'Type the NPWP digits — separators appear in place by themselves.',
  'Format lama 15 digit (XX.XXX.XXX.X-XXX.XXX). Sejak 1 Juli 2024 layanan DJP memakai 16 digit: badan/nonpenduduk/instansi = 15 digit ini diawali angka 0; orang pribadi penduduk memakai NIK-nya.':
    'Legacy 15-digit format (XX.XXX.XXX.X-XXX.XXX). Since 1 July 2024 DJP (tax office) services use 16 digits: entities/non-residents/government bodies = these 15 digits prefixed with 0; resident individuals use their NIK.',
  'Berformat 15 digit': 'Formatted 15 digits',
  '16 digit (diawali 0, untuk badan/nonpenduduk/instansi)':
    '16 digits (prefixed with 0, for entities/non-residents/government bodies)',
  'Digit polos 15': 'Plain 15 digits',
  '16 digit diawali 0: bentuk NPWP badan / orang pribadi nonpenduduk / instansi pemerintah (NPWP lama 15 digit + 0 di depan, PMK 136/2023). Kelompok 4-4-4-4 hanya bantuan baca, bukan format resmi DJP.':
    '16 digits starting with 0: the NPWP form for entities / non-resident individuals / government bodies (legacy 15-digit NPWP + 0 in front, PMK 136/2023). The 4-4-4-4 grouping is only a reading aid, not an official DJP format.',
  '16 digit tanpa awalan 0: untuk orang pribadi penduduk, NPWP sekarang adalah NIK KTP itu sendiri (PMK 136/2023, berlaku penuh 1 Juli 2024). Kelompok 4-4-4-4 hanya bantuan baca — formulir resmi meminta 16 digit polos. Urai strukturnya di Pembaca Struktur NIK.':
    '16 digits without a leading 0: for resident individuals, the NPWP is now the NIK on the KTP itself (PMK 136/2023, fully in effect 1 July 2024). The 4-4-4-4 grouping is only a reading aid — official forms ask for plain 16 digits. Break down its structure in the NIK Structure Reader.',
  '16 digit polos (siap formulir resmi)': 'Plain 16 digits (ready for official forms)',
  'Kelompok 4-4-4-4 (bantuan baca)': '4-4-4-4 groups (reading aid)',
  'Format lama 15 digit bertanda pisah': 'Legacy 15-digit format with separators',
  'Kelompok 4-4-4-4 (siap salin)': '4-4-4-4 groups (ready to copy)',
  'Digit polos 16 (formulir tanpa tanda pisah)': 'Plain 16 digits (forms without separators)',
  'Tanggal penerbitan KK terbaca dari digit 7–12 (abad tidak tertulis).':
    'The KK issue date is read from digits 7–12 (the century is not written).',
  'Digit 7–12 harus tanggal penerbitan yang nyata (DDMMYY).':
    'Digits 7–12 must be a real issue date (DDMMYY).',
  // --- preset portal (label + provenance bertanggal tetap) ---
  'SSCASN pas foto': 'SSCASN ID photo',
  'Lamaran email': 'Email application',
  'Kustom': 'Custom',
  '80–200 KB, dicek dari riset 12 Des 2026 — selalu cocokkan pengumuman resmi seleksi berjalan.':
    '80–200 KB, checked from research on 12 Dec 2026 — always match it against the official announcement of the running selection.',
  'Contoh umum ≤500 KB, bukan ketentuan resmi instansi mana pun — sesuaikan permintaan lowongan.':
    'A common example ≤500 KB, not an official rule of any institution — adjust to what the vacancy asks.',
  'Atur sendiri batas min–maks sesuai pengumuman yang kamu ikuti.':
    'Set the min–max limits yourself to match the announcement you are following.',
  'Nilai manual — preset tidak mengunci; cocokkan angka ini dengan pengumuman resmi yang kamu ikuti.':
    'Manual values — presets never lock you in; match these numbers against the official announcement you are following.',
  // --- gabung berkas: jenis dokumen + error lib ---
  'Surat Lamaran': 'Cover Letter', 'Ijazah': 'Ijazah (Diploma)',
  'Transkrip': 'Transcript', 'KTP': 'KTP (ID Card)',
  'Pas Foto': 'ID Photo (Pas Foto)', 'Sertifikat': 'Certificate',
  'Lainnya': 'Other',
  'Format tidak didukung — pakai PDF, JPG, atau PNG.':
    'Unsupported format — use PDF, JPG, or PNG.',
  'PDF terenkripsi / berpassword — tidak dapat digabung. Buka kuncinya dulu di aplikasi PDF-mu, lalu tambahkan lagi.':
    'Encrypted / password-protected PDF — cannot be merged. Unlock it first in your PDF app, then add it again.',
  'Berkas rusak atau bukan PDF/gambar yang valid — tidak dapat dibaca. Berkas lain tetap bisa digabung.':
    'The file is damaged or not a valid PDF/image — it cannot be read. Other files can still be merged.',
  // --- checklist seleksi: dataset diterjemahkan, istilah/tanggal/angka persis ---
  "Buat pas foto": "Make an ID photo",
  "Kompres ke target KB": "Compress to target KB",
  "Buat CV & surat lamaran": "Make CV & cover letter",
  "Buat surat resmi": "Make a formal letter",
  "Buat tanda tangan": "Make a signature",
  "Gabungkan jadi satu PDF": "Merge into one PDF",
  "Lamaran Kerja Umum": "General Job Application",
  "Seleksi CPNS 2026 (pendaftaran mulai 27 Nov 2026 via SSCASN)": "CPNS 2026 selection (registration from 27 Nov 2026 via SSCASN)",
  "Penyederhanaan 2026 terverifikasi resmi: pas foto dan ijazah tidak lagi wajib diunggah, surat lamaran + pernyataan menjadi satu dokumen. Rincian format/ukuran tiap berkas mengikuti pengumuman instansi tujuanmu di SSCASN — tambahkan butirnya di bawah.": "The 2026 simplification is officially verified: ID photo and ijazah (diploma) no longer have to be uploaded, and the application letter + statement become one document. Format/size details for each file follow your destination institution’s announcement on SSCASN — add its items below.",
  "Akun SSCASN": "SSCASN account",
  "Pendaftaran hanya lewat portal resmi sscasn.bkn.go.id. Siapkan data kependudukanmu persis seperti di KTP/KK.": "Registration is only through the official portal sscasn.bkn.go.id. Prepare your civil-registration data exactly as on your KTP/KK.",
  "Transkrip nilai (dokumen akademik)": "Academic transcript",
  "Cukup transkrip nilai — ijazah tidak perlu diunggah pada CPNS 2026 karena transkrip memuat program studi dan nilai. Pindai yang jelas terbaca; format & batas ukuran mengikuti pengumuman instansi.": "The transcript is enough — the ijazah does not need uploading for CPNS 2026 because the transcript contains the study program and grades. Scan it clearly readable; format & size limits follow the institution announcement.",
  "Surat lamaran + pernyataan (satu dokumen)": "Application letter + statement (one document)",
  "Dua surat kini disatukan dalam satu dokumen yang diunggah, bermeterai kertas atau elektronik, tanda tangan basah atau elektronik sesuai ketentuan.": "The two letters are now combined into one uploaded document, with a paper or electronic meterai (stamp duty), wet or electronic signature as required.",
  "Tanda tangan di surat gabungan": "Signature on the combined letter",
  "Tanda tangan basah di atas meterai, atau tanda tangan elektronik bila instansi mengizinkan. Gambar tanda tangan bukan TTE tersertifikasi.": "A wet signature over the meterai, or an electronic signature if the institution allows it. A signature image is not a certified TTE.",
  "Dokumen tambahan instansi/formasi": "Additional institution/formation documents",
  "Mis. sertifikat keahlian/STR/bahasa sesuai jabatan — hanya yang diminta pengumuman instansi tujuanmu. Sunting butir ini menjadi daftar persisnya.": "E.g. expertise/STR/language certificates for the position — only what your destination institution’s announcement asks for. Edit this item into the exact list.",
  "Cek ulang sebelum submit": "Recheck before submitting",
  "Pas foto tidak wajib diunggah pada 2026 — bila instansimu tetap memintanya di pengumuman, pengumuman instansi yang menang. Periksa nama, NIK, dan kualifikasi pendidikan sebelum mengakhiri pendaftaran.": "An ID photo is not required to be uploaded in 2026 — if your institution still asks for it in its announcement, the institution announcement wins. Check name, NIK, and education qualification before finishing registration.",
  "Belum dibekukan — PPPK dibuka per instansi": "Not frozen yet — PPPK opens per institution",
  "Daftar awal generik, BUKAN dataset resmi: seleksi PPPK dibuka per instansi dengan syarat berbeda. Sunting daftar ini persis mengikuti pengumuman instansi tujuanmu di SSCASN sebelum dipakai.": "A generic starter list, NOT an official dataset: PPPK selection opens per institution with different requirements. Edit this list exactly following your destination institution’s announcement on SSCASN before using it.",
  "KTP elektronik": "Electronic KTP (ID card)",
  "Pindai berwarna yang jelas; data harus cocok dengan akun SSCASN. (Generik — cek pengumuman instansi.)": "A clear color scan; the data must match the SSCASN account. (Generic — check the institution announcement.)",
  "Ijazah & transkrip nilai": "Ijazah (diploma) & transcript",
  "Sesuai kualifikasi jabatan yang dilamar. (Generik — cek pengumuman instansi.)": "Matching the qualification of the position applied for. (Generic — check the institution announcement.)",
  "Pas foto formal": "Formal ID photo",
  "Latar dan ukuran mengikuti pengumuman instansi. (Generik.)": "Background and size follow the institution announcement. (Generic.)",
  "Surat lamaran & pernyataan bermeterai": "Application letter & statement with meterai",
  "Format mengikuti templat instansi. (Generik.)": "Format follows the institution template. (Generic.)",
  "Dokumen khusus jabatan": "Position-specific documents",
  "Mis. sertifikat pendidik, STR, atau surat pengalaman kerja — hanya bila diminta pengumuman. (Generik.)": "E.g. educator certificate, STR, or work-experience letter — only if the announcement asks. (Generic.)",
  "UTBK-SNBT 2027 (pendaftaran 29 Mar–5 Apr 2027, UTBK 20–29 Apr 2027)": "UTBK-SNBT 2027 (registration 29 Mar–5 Apr 2027, UTBK 20–29 Apr 2027)",
  "Jadwal resmi 2027 tayang di snpmb.id: registrasi akun siswa 13 Jan–5 Apr 2027, pendaftaran 29 Mar–5 Apr 2027, pembayaran 29 Mar–6 Apr 2027, unduh kartu 11–14 Apr 2027, UTBK 20–29 Apr 2027, pengumuman SNBT 1 Jun 2027 (semua tahap mulai/berakhir 15.00 WIB). Ketentuan peserta 2027 sudah tayang resmi di snpmb.id (dicek 30 Des 2026): kelas terakhir/Paket C 2027 atau lulusan 2025–2026, umur maks 25 per 1 Jul 2027, WNI ber-NIK; lulus SNBP 2027/2026/2025 tidak dapat mengikuti SNBT 2027. Satu inkonsistensi resmi: kalimat biaya masih berlabel UTBK-SNBT 2026 — lihat butir Biaya UTBK.": "The official 2027 schedule is published on snpmb.id: student account registration 13 Jan–5 Apr 2027, registration 29 Mar–5 Apr 2027, payment 29 Mar–6 Apr 2027, card download 11–14 Apr 2027, UTBK 20–29 Apr 2027, SNBT announcement 1 Jun 2027 (every stage starts/ends 15.00 WIB). The 2027 participant rules are now officially published on snpmb.id (checked 30 Dec 2026): final-year/Paket C 2027 or 2025–2026 graduates, maximum age 25 on 1 Jul 2027, Indonesian citizens (WNI) with a NIK; those who passed SNBP 2027/2026/2025 cannot take SNBT 2027. One official inconsistency: the fee sentence is still labelled UTBK-SNBT 2026 — see the UTBK fee item.",
  "Akun SNPMB Siswa": "SNPMB Student account",
  "Registrasi akun siswa UTBK-SNBT 2027 dibuka 13 Jan–5 Apr 2027 di Portal SNPMB (jadwal resmi). Peserta wajib WNI dan memiliki NIK (ketentuan resmi 2027). Eligible: kelas terakhir/Paket C 2027 atau lulusan 2025–2026, umur maks 25 per 1 Jul 2027.": "UTBK-SNBT 2027 student account registration opens 13 Jan–5 Apr 2027 on the SNPMB Portal (official schedule). Participants must be Indonesian citizens (WNI) and have a NIK (official 2027 rules). Eligible: final-year/Paket C 2027 or 2025–2026 graduates, maximum age 25 on 1 Jul 2027.",
  "Pas foto berwarna terbaru": "Latest color ID photo",
  "Diunggah saat melengkapi biodata pendaftaran UTBK-SNBT. Ketentuan teknis foto mengikuti panduan pendaftaran musim berjalan.": "Uploaded when completing the UTBK-SNBT registration biodata. Technical photo rules follow the running season’s registration guide.",
  "Surat keterangan siswa kelas 12 (bila belum punya ijazah)": "Grade-12 student certificate letter (if you do not have an ijazah yet)",
  "Sekurang-kurangnya memuat identitas (nama, kelas, NISN, NPSN), pas foto terbaru berwarna, tanda tangan Kepala Sekolah/Madrasah, dan stempel sekolah di atas foto.": "At minimum contains identity (name, class, NISN, NPSN), latest color ID photo, the Principal’s signature, and the school stamp over the photo.",
  "Portofolio (prodi seni dan/atau olahraga)": "Portfolio (art and/or sports study programs)",
  "Wajib diunggah bagi peserta yang memilih program studi bidang seni dan/atau olahraga. Portofolio yang pernah diunggah saat pendaftaran SNBP 2027 dapat dipakai kembali.": "Must be uploaded by participants choosing study programs in art and/or sports. A portfolio previously uploaded during SNBP 2027 registration may be reused.",
  "Surat Pernyataan Tuna Netra (bila relevan)": "Blind Participant Statement Letter (if relevant)",
  "Bagi peserta tunanetra: pernyataan tunanetra dan/atau hambatan visual diunduh dan diunggah kembali saat melengkapi biodata pendaftaran.": "For blind participants: the blind and/or visual-impairment statement is downloaded and re-uploaded when completing the registration biodata.",
  "Ijazah penyetaraan (lulusan luar negeri)": "Equivalency ijazah (overseas graduates)",
  "Lulusan SMA sederajat dari luar negeri harus memiliki ijazah yang sudah disetarakan.": "Graduates of senior-high-school equivalents from abroad must have an equivalency-certified ijazah.",
  "Biaya UTBK": "UTBK fee",
  "Halaman resmi mencantumkan Rp200.000, tetapi kalimatnya masih berlabel UTBK-SNBT 2026 — verifikasi nominal final di snpmb.id/mitra bank saat pembayaran 29 Mar–6 Apr 2027.": "The official page lists Rp200.000, but its sentence is still labelled UTBK-SNBT 2026 — verify the final amount on snpmb.id/with the partner bank when paying 29 Mar–6 Apr 2027.",
  "Belum dibekukan — syarat berbeda per program beasiswa": "Not frozen yet — requirements differ per scholarship program",
  "Daftar awal generik, BUKAN dataset resmi: LPDP punya banyak program dengan syarat dokumen berbeda-beda. Sunting daftar ini persis mengikuti pengumuman program yang kamu ikuti di lpdp.kemenkeu.go.id.": "A generic starter list, NOT an official dataset: LPDP has many programs with different document requirements. Edit this list exactly following the announcement of the program you are applying to at lpdp.kemenkeu.go.id.",
  "Unggahan identitas pada aplikasi pendaftaran. (Generik — cek pengumuman program.)": "Identity upload in the registration application. (Generic — check the program announcement.)",
  "Jenjang sebelumnya, asli atau legalisir sesuai pengumuman. (Generik.)": "Previous level, original or legalized as the announcement requires. (Generic.)",
  "Sertifikat bahasa / LoA (bila diminta program)": "Language certificate / LoA (if the program asks)",
  "Ketentuan skor dan masa berlaku per program. (Generik.)": "Score and validity rules per program. (Generic.)",
  "Esai / rencana studi": "Essay / study plan",
  "Ditandatangani bila pengumuman mensyaratkan. (Generik.)": "Signed if the announcement requires it. (Generic.)",
  "Surat rekomendasi / usulan (bila diminta)": "Recommendation / proposal letter (if asked)",
  "Format terlampir pada pengumuman program. (Generik.)": "Format attached to the program announcement. (Generic.)",
  "Daftar generik lamaran kerja — sesuaikan lowongan": "Generic job-application list — adjust to the vacancy",
  "Kebiasaan umum melamar kerja, bukan aturan perusahaan tertentu. Lowongan yang kamu ikuti selalu menang — hapus butir yang tidak diminta, tambah yang diminta.": "Common job-application habits, not any specific company’s rules. The vacancy you are applying to always wins — delete items not asked for, add ones that are.",
  "Surat lamaran": "Cover letter",
  "Ditujukan ke perusahaan/posisi yang dilamar, ditandatangani.": "Addressed to the company/position applied for, signed.",
  "Satu-dua halaman, teks asli agar terbaca sistem penyaring (ATS).": "One to two pages, real text so screening systems (ATS) can read it.",
  "Pindai jelas; kompres bila lowongan membatasi ukuran berkas.": "Clear scan; compress if the vacancy limits file size.",
  "Hanya bila diminta lowongan — jangan kirim dokumen identitas ke lowongan yang tidak jelas.": "Only if the vacancy asks — do not send identity documents to unclear vacancies.",
  "Pas foto": "ID photo (pas foto)",
  "Ukuran dan latar mengikuti permintaan lowongan.": "Size and background follow the vacancy request.",
  "Sertifikat pendukung": "Supporting certificates",
  "Hanya yang relevan dengan posisi.": "Only ones relevant to the position.",
  "Satukan jadi satu PDF (bila diminta)": "Combine into one PDF (if asked)",
  "Banyak lowongan meminta satu berkas PDF berurutan rapi dengan batas ukuran.": "Many vacancies ask for one neatly ordered PDF file with a size limit.",
  "Syarat pembuatan SKCK WNI": "SKCK requirements for Indonesian citizens (WNI)",
  "Syarat WNI menurut laman resmi SKCK Polri. Praktik loket bisa berbeda antar-Polres (mis. bukti JKN) — cek Polres/Polsek tujuanmu sebelum berangkat.": "WNI requirements according to the official Polri SKCK page. Counter practice can differ between Polres (e.g. JKN proof) — check your destination Polres/Polsek before going.",
  "Fotokopi KTP + KTP asli": "KTP photocopy + original KTP",
  "Tunjukkan KTP asli saat menyerahkan fotokopinya.": "Show the original KTP when handing over its photocopy.",
  "Fotokopi Kartu Keluarga (KK)": "Family Card (KK) photocopy",
  "Satu lembar fotokopi KK.": "One sheet of KK photocopy.",
  "Fotokopi akta lahir / surat kenal lahir / ijazah / surat nikah": "Photocopy of birth certificate / birth letter / ijazah / marriage letter",
  "Salah satu dokumen pendukung identitas tersebut.": "One of those identity-supporting documents.",
  "Dokumen sidik jari & rumus sidik jari": "Fingerprint document & fingerprint formula",
  "Dari fungsi identifikasi kepolisian; pemohon baru biasanya diambil sidik jarinya di tempat.": "From the police identification function; new applicants usually have fingerprints taken on site.",
  "Pas foto 4×6 latar merah, 6 lembar": "4×6 ID photos, red background, 6 sheets",
  "Berwarna, berpakaian sopan dan berkerah, tampak muka, tanpa aksesori wajah; pemohon berjilbab tampak muka utuh.": "Color, polite collared clothing, face visible, no face accessories; applicants wearing hijab show the full face.",
  "Bukti kepesertaan aktif JKN/BPJS Kesehatan": "Proof of active JKN/BPJS Kesehatan membership",
  "Diminta pada standar pelayanan sejumlah Polres (Perpol 6/2023) — siapkan bila loket tujuanmu mensyaratkannya.": "Asked for in the service standards of a number of Polres (Perpol 6/2023) — prepare it if your destination counter requires it.",
  // --- label pengiriman: validasi + field CSV ---
  "Nama penerima kosong": "Recipient name is empty",
  "Alamat penerima kosong": "Recipient address is empty",
  "Tanpa nomor resi — barcode tidak digambar": "No tracking number — barcode is not drawn",
  "Resi mengandung karakter non-ASCII — Code128 tidak bisa mengkodekannya": "Tracking contains non-ASCII characters — Code128 cannot encode them",
  "Resi lebih dari 40 karakter — bar barcode jadi sangat tipis": "Tracking is over 40 characters — barcode bars become very thin",
  "Nama pengirim kosong": "Sender name is empty",
  "Teks meluber dari label — perpendek alamat/catatan": "Text overflows the label — shorten the address/note",
  "Nama penerima": "Recipient name",
  "Alamat penerima": "Recipient address",
  "No. HP penerima": "Recipient phone",
  "Nomor resi": "Tracking number",
  "Ekspedisi": "Courier",
  "Layanan": "Service",
  "Catatan / isi paket": "Note / package contents",
  // --- CV ATS: template + cek format ---
  "Klasik": "Classic",
  "Ringkas": "Compact",
  "Formal": "Formal",
  "Visual": "Visual",
  "Satu kolom, judul bagian kapital, garis pemisah.": "One column, capital section titles, divider lines.",
  "Margin sempit untuk CV padat satu halaman.": "Narrow margins for a dense one-page CV.",
  "Serif Times, nama di tengah — gaya lamaran instansi.": "Times serif, centered name — institution-application style.",
  "Aksen warna untuk lamaran kreatif. Bukan untuk ATS.": "Color accents for creative applications. Not for ATS.",
  "Kontak lengkap (email + nomor HP)": "Complete contact (email + phone number)",
  "Email dan nomor HP terisi — perekrut bisa menghubungimu.": "Email and phone number are filled — recruiters can contact you.",
  "Format satu kolom tanpa tabel/gambar": "One-column format without tables/images",
  "Ringkasan profil 1–4 kalimat": "Profile summary of 1–4 sentences",
  "Ringkasan kosong — tulis 2–3 kalimat kekuatan utamamu.": "Summary is empty — write 2–3 sentences of your main strengths.",
  "Pengalaman berisi poin hasil kerja": "Experience with work-result points",
  "Belum ada pengalaman — fresh graduate bisa isi magang/organisasi.": "No experience yet — fresh graduates can fill in internships/organizations.",
  "Keterampilan terdaftar (≥4)": "Skills listed (≥4)",
  "Panjang CV": "CV length",
  "Satu halaman — ideal untuk kebanyakan lamaran.": "One page — ideal for most applications.",
  "Dua halaman — wajar untuk pengalaman panjang; satu halaman lebih ringkas untuk fresh graduate.": "Two pages — reasonable for long experience; one page is more concise for fresh graduates.",
  // --- surat resmi: jenis + label field (isi surat tetap bahasa baku) ---
  "Surat Izin Kerja": "Work Leave Letter",
  "Izin tidak masuk kerja": "Permission to be absent from work",
  "Surat Izin Sekolah": "School Absence Letter",
  "Orang tua untuk anak": "Parent for a child",
  "Surat Kuasa": "Power of Attorney Letter",
  "Memberi kuasa ke orang lain": "Granting authority to another person",
  "Surat Resign": "Resignation Letter",
  "Pengunduran diri karyawan": "Employee resignation",
  "Surat Cuti": "Leave Request Letter",
  "Permohonan cuti karyawan": "Employee leave request",
  "Surat Keterangan": "Certificate Letter",
  "Domisili / usaha / lainnya": "Domicile / business / other",
  "Surat Pernyataan": "Statement Letter",
  "Pernyataan bermeterai": "Statement with meterai",
  "Nama lengkap": "Full name",
  "mis. Budi Santoso": "e.g. Budi Santoso",
  "Jabatan / posisi": "Position / role",
  "mis. Staf Administrasi": "e.g. Administration Staff",
  "Nama perusahaan": "Company name",
  "mis. PT Contoh Sejahtera": "e.g. PT Contoh Sejahtera",
  "Izin mulai tanggal": "Leave starts on",
  "Sampai tanggal": "Until date",
  "Alasan izin": "Reason for leave",
  "mis. menghadiri acara keluarga di luar kota": "e.g. attending a family event out of town",
  "Pekerjaan dialihkan ke (opsional)": "Work handed over to (optional)",
  "mis. rekan satu tim, Sari": "e.g. a teammate, Sari",
  "Nama orang tua / wali": "Parent / guardian name",
  "mis. Sari Wulandari": "e.g. Sari Wulandari",
  "Nama siswa": "Student name",
  "mis. Andi Pratama": "e.g. Andi Pratama",
  "Kelas": "Class",
  "mis. 5B": "e.g. 5B",
  "Nama sekolah": "School name",
  "mis. SDN Contoh 01": "e.g. SDN Contoh 01",
  "Tanggal izin": "Absence date",
  "mis. sedang sakit demam dan perlu beristirahat di rumah": "e.g. has a fever and needs to rest at home",
  "Nama pemberi kuasa": "Grantor name",
  "Alamat pemberi kuasa": "Grantor address",
  "Nama penerima kuasa": "Grantee name",
  "Alamat penerima kuasa": "Grantee address",
  "Keperluan kuasa": "Purpose of the authority",
  "mis. mengambil dokumen kependudukan di kantor kelurahan": "e.g. collecting civil documents at the kelurahan office",
  "Nominal terkait (Rp, opsional)": "Related amount (Rp, optional)",
  "Terbilang ditulis otomatis di surat.": "The amount in words (terbilang) is written into the letter automatically.",
  "Berlaku sampai (opsional)": "Valid until (optional)",
  "mis. keperluan selesai dilaksanakan": "e.g. the purpose is completed",
  "Bekerja sejak (opsional)": "Working since (optional)",
  "mis. Januari 2022": "e.g. January 2022",
  "Tanggal efektif resign": "Effective resignation date",
  "Alasan (opsional, singkat)": "Reason (optional, brief)",
  "mis. ingin fokus pada urusan keluarga": "e.g. wants to focus on family matters",
  "Jenis cuti": "Leave type",
  "mis. cuti tahunan": "e.g. annual leave",
  "Cuti mulai tanggal": "Leave starts on",
  "Keperluan cuti": "Leave purpose",
  "mis. pulang kampung dan berkumpul dengan keluarga": "e.g. going home to gather with family",
  "Nama yang diterangkan": "Name being certified",
  "Tempat, tanggal lahir (opsional)": "Place, date of birth (optional)",
  "mis. Jakarta, 1 Januari 1995": "e.g. Jakarta, 1 January 1995",
  "Alamat": "Address",
  "Isi keterangan": "Certificate contents",
  "mis. benar berdomisili di alamat tersebut di atas sejak tahun 2020": "e.g. truly domiciled at the address above since 2020",
  "Keperluan surat": "Letter purpose",
  "mis. melengkapi berkas administrasi kependudukan": "e.g. completing civil administration files",
  "Isi pernyataan": "Statement contents",
  "mis. bersedia mematuhi seluruh ketentuan yang berlaku dan menerima sanksi apabila melanggar": "e.g. willing to obey all applicable rules and accept sanctions if violating them",
  "Nama saksi (opsional)": "Witness name (optional)",
  "Kota": "City",
  "Perihal": "Subject",
  "Tujuan surat": "Letter destination",
  "Nama penanda tangan": "Signer name",
};

const MONTHS_ID_EN: Record<string, string> = {
  Januari: 'January', Februari: 'February', Maret: 'March', April: 'April',
  Mei: 'May', Juni: 'June', Juli: 'July', Agustus: 'August',
  September: 'September', Oktober: 'October', November: 'November', Desember: 'December',
};
const MONTH_RE = /\b(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\b/g;
export const monthEn = (s: string) => s.replace(MONTH_RE, (m) => MONTHS_ID_EN[m]);

type Tpl = [RegExp, (...g: string[]) => string];
const TEMPLATES: Tpl[] = [
  // --- wilayah / segmen NIK-KK ---
  [/^(Kode provinsi 2 digit pertama|Kode kab\/kota digit 1–4|Kode kecamatan digit 1–6): (\d+) dikenal di dataset Kepmendagri 2025\.$/,
    (hint, code) => `${hint === 'Kode provinsi 2 digit pertama' ? 'First 2 digits: province code' : hint === 'Kode kab/kota digit 1–4' ? 'Digits 1–4: regency/city code' : 'Digits 1–6: district code'}: ${code} is known in the Kepmendagri 2025 dataset.`],
  [/^(.+) tidak dikenal$/, (label) => `${EXACT[label] ?? label} not recognised`],
  [/^Kode (\d+) tidak ada di dataset wilayah beku 13 Des 2026\. Bisa salah ketik, atau kode hasil pemekaran sesudah dataset dibekukan\.$/,
    (code) => `Code ${code} is not in the region dataset frozen 13 Dec 2026. It may be a typo, or a code from a regional split after the dataset was frozen.`],
  [/^Tanggal (\d+) · laki-laki$/, (d) => `Day ${d} · male`],
  [/^Digit tanggal (\d+) tanpa tambahan 40 berarti laki-laki\.$/,
    (dd) => `Day digits ${dd} without the added 40 mean male.`],
  [/^Tanggal (\d+) · perempuan$/, (d) => `Day ${d} · female`],
  [/^Digit tanggal (\d+) = (\d+) \+ 40, aturan penanda perempuan pada NIK\.$/,
    (dd, d) => `Day digits ${dd} = ${d} + 40, the female marker rule in the NIK.`],
  [/^Digit tanggal (\d+) tidak masuk akal$/, (dd) => `Day digits ${dd} do not make sense`],
  [/^Bulan (\d+) tidak ada$/, (mm) => `Month ${mm} does not exist`],
  [/^Bulan (\d+) = (.+)\.$/, (mm, mon) => `Month ${mm} = ${monthEn(mon)}.`],
  [/^Tahun \.\.(\d+)$/, (yy) => `Year ..${yy}`],
  [/^NIK hanya menulis dua digit tahun \(\.\.(\d+)\); abadnya tidak tertulis, jadi umur persis tidak bisa dipastikan dari NIK saja\.$/,
    (yy) => `The NIK only writes two year digits (..${yy}); the century is not written, so exact age cannot be determined from the NIK alone.`],
  [/^Tanggal (\d+) (.+) tidak ada$/, (d, mon) => `${monthEn(mon)} ${d} does not exist`],
  [/^(.+) tidak punya tanggal (\d+); periksa digit tanggal\/bulan\.$/,
    (mon, d) => `${monthEn(mon)} has no day ${d}; check the day/month digits.`],
  [/^Urut ke-(\d+)$/, (n) => `Sequence #${n}`],
  [/^(\d+) dari 16 digit — segmen yang lengkap terurai di bawah\.$/,
    (n) => `${n} of 16 digits — complete segments are broken down below.`],
  [/^(\d+) dari 16 digit nomor KK\.$/, (n) => `${n} of 16 KK-number digits.`],
  [/^Tanggal (\d+)\/(\d+)\/(\d+) tidak masuk akal$/,
    (dd, mm, yy) => `Date ${dd}/${mm}/${yy} does not make sense`],
  [/^- (.+) \((\d+|…)\): (.+)$/,
    (label, digits, title) => `- ${EXACT[label] ?? label} (${digits}): ${translateCareer(title)}`],
  [/^- Tanggal lahir terbaca: (\d+) (.+) \.\.(\d+) \((perempuan|laki-laki)\)$/,
    (d, mon, yy, sex) => `- Birth date read: ${monthEn(mon)} ${d}, ..${yy} (${sex === 'perempuan' ? 'female' : 'male'})`],
  [/^(Tanggal lahir kedua NIK sama persis|Tanggal lahir kedua NIK berbeda); (kode kecamatan sama|kode kecamatan berbeda) \(kode wilayah adalah tempat pendaftaran awal, bukan alamat sekarang\)\.$/,
    (a, b) => `${a.includes('sama') ? 'Both NIK birth dates are identical' : 'The two NIK birth dates differ'}; ${b.includes('sama') ? 'the district codes match' : 'the district codes differ'} (the region code is the original registration place, not the current address).`],
  // --- NPWP ---
  [/^(\d+) digit — NPWP lama 15 digit, NPWP sekarang 16 digit\. Terus ketik\.$/,
    (n) => `${n} digits — the legacy NPWP is 15 digits, the current NPWP is 16 digits. Keep typing.`],
  [/^(\d+) digit — kelebihan (\d+) digit dari NPWP 16 digit\. Periksa apakah ikut tertempel nomor lain \(NITKU cabang memang 22 digit dan bukan NPWP\)\.$/,
    (n, over) => `${n} digits — ${over} digits over a 16-digit NPWP. Check whether another number got pasted in (a branch NITKU really is 22 digits and is not an NPWP).`],
  [/^Resi duplikat dengan baris (\d+)$/, (n) => `Duplicate tracking with row ${n}`],
  [/^Belum lengkap: (.+) perlu diisi\/diperbaiki\.$/, (x) => `Incomplete: ${x.replace('nomor HP', 'phone number')} needs filling/fixing.`],
  [/^Template (.+) satu kolom teks asli — mudah dibaca mesin penyaring\.$/, (t) => `The ${EXACT[t] ?? t} template is one column of real text — easy for screening machines to read.`],
  [/^Template (.+) beraksen visual, dilabeli bukan untuk ATS\. Pilih Klasik\/Ringkas\/Formal untuk portal ATS\.$/, (t) => `The ${EXACT[t] ?? t} template has visual accents, labelled not for ATS. Choose Classic/Compact/Formal for ATS portals.`],
  [/^Ringkasan terlalu pendek \((\d+) karakter\)\.$/, (n) => `Summary is too short (${n} characters).`],
  [/^Ringkasan kepanjangan \((\d+) karakter\) — pangkas ke inti\.$/, (n) => `Summary is too long (${n} characters) — trim it to the core.`],
  [/^Ringkasan (\d+) karakter, pas\.$/, (n) => `Summary of ${n} characters, just right.`],
  [/^(\d+) pengalaman, semua punya ≥2 poin\. Sertakan angka hasil bila ada\.$/, (n) => `${n} experiences, all with ≥2 points. Include result numbers where you have them.`],
  [/^(\d+) pengalaman belum punya ≥2 poin hasil kerja\.$/, (n) => `${n} experiences do not have ≥2 work-result points yet.`],
  [/^(\d+) keterampilan terdaftar\.$/, (n) => `${n} skills listed.`],
  [/^Baru (\d+) keterampilan — tambahkan yang relevan dengan lowongan\.$/, (n) => `Only ${n} skills — add ones relevant to the vacancy.`],
  [/^(\d+) halaman — terlalu panjang, pangkas poin yang kurang relevan\.$/, (n) => `${n} pages — too long, trim less relevant points.`],
];

/** Terjemahkan satu string mesin karier ke Inggris (locale en saja). */
export function translateCareer(text: string): string {
  if (!text) return text;
  if (text.includes('\n')) return text.split('\n').map((line) => translateCareer(line)).join('\n');
  const exact = EXACT[text];
  if (exact) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = text.match(re);
    if (m) return fn(...m.slice(1));
  }
  // Judul segmen yang hanya nama bulan / tanggal berbulan Indonesia.
  const mon = monthEn(text);
  if (mon !== text) return mon;
  return text;
}

