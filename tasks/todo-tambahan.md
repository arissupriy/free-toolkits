# Todo — Fase 6 Ekspansi: Tambahan Kategori Lama (33 Tool, Fase Terakhir)

Sumber konsep: docs/concepts/tambahan-kategori-lama/spec.md · Delta
+ verifikasi: docs/plans/18-tambahan-kategori-lama.md · Rencana:
tasks/plan-tambahan.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 6 = 33
tambahan kategori existing sesudah Fase 1–5 selesai lokal
`f8bd8df` (232/18/251/252). transkripsi-audio ditunda bergerbang
G1–G4, tidak dibangun fase ini. Arsitektur: 33/33 JavaScript
native/Tier-3, nol TinyGo/Go baru, kategori tetap 18, gradien
kategori tak diubah; engine berat lazy self-host worker (heic-to
LGPL, tesseract, ORT, MediaPipe, mermaid tanpa ELK, graphviz EPL,
sql.js, libarchive, mammoth/docx, wawoff2, mp3-encoder LGPL LAME).
Aturan mengikat: zero-upload, CSP utuh, 0 request eksternal,
berkas <25 MiB; unduhan model hanya aksi eksplisit berlabel ukuran
terukur (delta D-3); copyleft berkas terpisah + notice
public/licenses + source (delta D-4/D-5/D-6/D-12); kapabilitas =
probe browser, cap berlabel dari probe, bg-jobs batal nyata tanpa
janji ETA; interaktif & animatif per tool (form statis = gagal
DoD); mobile sentuh ≥44px primer ≥52px terukur rendered, gestur
beralternatif, :global elemen JS; screenshot desktop + mobile
berinteraksi sebelum commit; FAQ 5 tampil = schema; keywords =
tags identik; pembeda kanibalisasi dua arah; beranda/katalog
0-Wasm baru 0 chunk Fase 6. Keputusan spec §9 sesuai rekomendasi
(delta D-3..D-8). Target akhir ekspansi: 265 tool / 18 kategori /
sitemap 284 / build 285 (census akhir 855).

Total: **88 item** (Perencanaan Fase 6 + verifikasi (2026-12-14): 6 · TAM-1: 6 · TAM-2: 6 · TAM-3: 5 · TAM-4: 5 · TAM-5: 5 · TAM-6: 6 · TAM-7: 5 · TAM-8: 6 · TAM-9: 5 · TAM-10: 4 · TAM-11: 5 · TAM-12: 6 · TAM-13: 5 · TAM-14: 6 · TAM-15: 7 — dihitung programatik, header = hitungan aktual). Item perencanaan dicentang karena selesai dan terverifikasi di tugas perencanaan 2026-12-14; item sprint dicentang hanya sesudah verifikasi sprint pemiliknya.


## Perencanaan Fase 6 + verifikasi (2026-12-14)
- [x] Artefak perencanaan Fase 6: docs/plans/18-tambahan-kategori-lama.md (delta D-1..D-14, kanibalisasi 33 tool, UNVERIFIED U1–U10, aritmetika 265/18/284/285) + tasks/plan-tambahan.md + tasks/todo-tambahan.md (jumlah checkbox header = hitungan programatik ter-assert) — tanpa kode produk/package, tanpa install, tanpa push/deploy
- [x] Audit slug + gradien programatik: HEAD f8bd8df tree bersih, registry 232/18 sitemap 251, 33 slug + transkripsi-audio ditunda nol tabrakan, seluruh saudara rujukan spec terkonfirmasi ada; categories.ts 261 kemunculan/251 pasangan unik, 33 pasangan per-tool usulan delta D-11 bebas tabrakan dua arah + saling unik, gradien kategori existing tidak diubah
- [x] Verifikasi engine/lisensi registry npm + tarball: semua versi spec masih ada (read-excel-file 9.3.27 + opentype.js 2.0.2 naik patch delta D-9); Graphviz 16.1.2 EPL-2.0 + LAME LGPL-2.0-or-later terkonfirmasi tarball menutup U4; heic-to 1.6.7 LGPL-3.0-or-later entry csp ada; ORT 14.848.852 B + MediaPipe 14.754.812 B mentah <25 MiB; elkjs EPL-2.0 OR GPL-3.0-or-later di mermaid → delta D-6; tesseract-core pin 7.0.0; foliate npm pihak ketiga terkonfirmasi
- [x] Verifikasi platform/fondasi existing: faqJsonLd + FAQ terlihat + skema faq/tags/seoTitle + pola CROSS_LINKS sudah nyata Fase 1–5 (spec D7 terlaksana, delta D-2), CSP tak diubah fase ini, pdfjs/pdf-lib/mediabunny 1.66.6/dompurify + pipeline pdf/media/file/text/math/sec/crypto/qr/csv dipakai ulang, font tulisan tangan OFL sudah terkirim delta D-10, pas-foto v1 tanpa AI (ORT belum pernah live), belum ada notice terpusat → delta D-12
- [x] Keputusan pemilik spec §9 dicatat sesuai rekomendasi delta D-3..D-8 dapat diarahkan ulang: unduhan model berlabel ukuran terukur, LGPL heic-to/LAME + EPL Graphviz diterima terkelola, ELK mermaid dikecualikan dari dist atau sprint berhenti, split-assembly transkripsi tetap ditunda (transkripsi-audio tidak dibangun fase ini), pin foliate vendor + sandbox gagal probe turun DIY
- [x] Kontrak mengikat dirumuskan: lazy per tool + worker + bg-jobs, kapabilitas = probe browser, cap berlabel dari probe delta D-14, aset model/data vendoring hash delta D-13, notice public/licenses delta D-12, SEO delta D-2 (FAQ 5, keywords = tags, pembeda kanibalisasi dua arah), gerbang tiap sprint + catatan lingkungan (build ±23 menit satu sekali jalan, toolchain PATH+GOTMPDIR, astro build gerbang); register UNVERIFIED U1–U10 dibawa utuh

## Sprint TAM-1 — twibbon + bionic-reading + kalkulator-ipk + qris-decoder
- [x] twibbon kanvas komposit hidup seret+cubit foto dalam frame PNG transparan + slider zoom/putar alternatif, chip rasio 1:1/4:5/9:16, frame bawaan netral + unggah frame sendiri, garis aman, unduh PNG/JPG ≥52px dimensi+ukuran; frame tanpa transparansi ditolak berpesan, foto kecil diperingatkan, tanpa tautan kampanye dinyatakan
- [x] bionic-reading tempel teks fiksasi hidup slider kekuatan/ukuran/jarak baris, mode fokus paragraf ketuk, mode gelap, contoh Indonesia keadaan kosong, salin teks/HTML ≥44px + unduh .txt/.html ≥52px; bukti manfaat campuran + bukan terapi dinyatakan
- [x] kalkulator-ipk tabel mata kuliah hidup stepper SKS ≥44px chip nilai, IP seketika meter target beranimasi, tempel transkrip pratinjau parse fixture format umum, mode target sisa SKS vonis realistis, preset skala kampus + kustom, salin/unduh CSV ≥52px; baris tak valid ditandai bukan NaN
- [x] qris-decoder parser EMVCo TLV + CRC16 dikunci fixture payload valid/rusak, unggah/pindai QR jalur existing atau tempel payload, segmen berwarna ketuk penjelasan, verdict CRC/merchant/kota/nominal/statis-dinamis + sorotan tanda bahaya, salin ringkasan + unduh laporan ≥52px; pembaca bukan pembuat + CRC valid ≠ resmi dinyatakan, QR bukan QRIS dinyatakan apa adanya
- [x] Registry spec §5.1.5/§5.5.1/§5.8.1/§5.9.3 (seoTitle/H1/meta, keywords = tags identik, FAQ 5) + glyph + gradien delta D-11 + CROSS_LINKS saudara tanpa tautan mati; intro kategori Gambar/Teks/Matematika/Keuangan diperbarui
- [x] Gerbang sprint: unit parse transkrip/CRC16 EMVCo/fiksasi hijau, smoke + screenshot desktop+mobile berinteraksi diperiksa mata, sentuh ≥44/primer ≥52 terukur rendered, :global elemen JS, regresi hijau, census 768, aritmetika 236/18/255/256, pencarian posisi 0 dua jalur, nol tautan mati, 0 chunk Fase 6 beranda/katalog, 0 request eksternal, nol dependensi baru; commit lokal Indonesia

## Sprint TAM-2 — pdf-booklet + potong-halaman-pdf + bandingkan-pdf
- [x] Kanvas halaman pdf.js + pdf-lib bersama tumbuh setipis kebutuhan sprint (render, zoom cubit + tombol ±, thumbnail) dipakai ulang tool PDF berikutnya
- [x] pdf-booklet pratinjau lembar hidup garis lipat/potong nomor sel, chip 2-up/4-up/booklet + A4/F4/Letter + orientasi, animasi balik lembar, unduh ≥52px lembar+ukuran + petunjuk duplex benar per mode; urutan booklet 8/12/16 fixture dikunci tes, halaman ganjil kosong dinyatakan, creep tak dikompensasi dinyatakan
- [x] potong-halaman-pdf seret bingkai crop area terbuang digelapkan hidup handle ≥44px, preset margin otomatis/A4/Letter/persegi + stepper mm, terapkan ini/semua/rentang pratinjau halaman lain, unduh ≥52px dimensi baru; peringatan memotong teks + crop bukan redaksi arahkan redaksi-pdf, judul potong margin pembeda delete-pdf-pages
- [x] bandingkan-pdf slider before/after per halaman handle ≥44px + peta halaman sama/berubah/baru/hilang ketuk, diff teks berdampingan sorotan + lompat perubahan, ringkasan halaman/kata berubah, unduh laporan ≥52px + salin ringkasan; halaman beda jumlah ditangani, scan hanya visual dinyatakan
- [x] Registry spec §5.2.8/§5.2.9/§5.2.7 + glyph + gradien delta D-11 + CROSS_LINKS merge/rotate/delete/diff-checker; intro Dokumen & PDF diperbarui
- [x] Gerbang sprint: unit urutan booklet/crop rotasi/diff fixture revisi hijau, smoke + screenshot desktop+mobile terisi, sentuh/primer terukur, regresi hijau, census 777, aritmetika 239/18/258/259, pencarian posisi 0, nol tautan mati, pdf-lib/pdf.js hanya halaman pemakai; commit lokal Indonesia

## Sprint TAM-3 — keterbacaan-teks + teks-tulisan-tangan + font-subset
- [x] keterbacaan-teks penghitung suku kata Indonesia + komponen skor divalidasi korpus contoh berlabel tercatat, editor hidup sorotan kalimat hijau/kuning/merah, meter skor beranimasi + rincian + kata sulit ketuk alasan + saran kalimat terpanjang, salin laporan + unduh ≥52px; skor indikator relatif bukan standar resmi, teks terlalu pendek dinyatakan (U6)
- [x] teks-tulisan-tangan kertas kanvas hidup variasi baseline/rotasi per kata, chip kertas bergaris/kotak/polos/buku + pulpen, slider ukuran/kemiringan/kerenggangan, font Caveat/Dancing Script/Great Vibes OFL existing probe glyph Indonesia (U7), unduh PNG A4 ≥52px, paginasi teks panjang dinyatakan; framing kartu ucapan/kreator
- [x] font-subset pin opentype.js 2.0.2 + wawoff2 2.0.1 lazy per arah worker (fontkit 3.0.0 hanya bila probe membuktikan perlu, dicatat), glyph render hidup kisi ketuk ≥44px chip preset Latin/Indonesia/angka, meter ukuran sebelum/sesudah beranimasi, unduh font ≥52px format+ukuran + snippet @font-face salin; glyph hilang ditandai, fitur OpenType/variable hilang diperingatkan, lisensi font pengguna dinyatakan
- [x] Registry spec §5.5.2/§5.4.2/§5.4.1 + glyph + gradien delta D-11 + CROSS_LINKS word-counter/tanda-tangan/fluid-typography; intro Teks + Desain diperbarui
- [x] Gerbang sprint: unit suku kata/skor korpus/subset fixture font OFL hijau, ukuran chunk wawoff2/opentype dari dist tercatat, smoke + screenshot desktop+mobile berinteraksi, sentuh/primer terukur, regresi hijau, census 786, aritmetika 242/18/261/262, pencarian posisi 0, 0 chunk font-subset di beranda/katalog; commit lokal Indonesia

## Sprint TAM-4 — email-header-analyzer + shamir-secret
- [x] email-header-analyzer parser header tulisan tangan dikunci fixture nyata teranonimkan (folded lines, Received berlapis, Authentication-Results multi), linimasa hop beranimasi jeda antar-hop, kartu verdict SPF/DKIM/DMARC/ARC penjelasan satu kalimat, daftar header lipat + sorotan anomali, contoh bawaan, salin laporan + unduh .md/.json ≥52px; petunjuk ambil header Gmail/Outlook, header bisa dipalsukan + tanpa DNS live dinyatakan
- [x] shamir-secret GF(256) + CSPRNG dikunci vektor tes (k=1, k=n, rahasia panjang, checksum rusak/duplikat ditolak) + review security-and-hardening tercatat sebelum live
- [x] shamir-secret UI slider n/k visualisasi ambang kartu menyala, kartu bagian bernomor + QR per bagian cetak, simulator rekonstruksi k pulih/k−1 gagal terbukti, unduh/cetak ≥52px + salin per bagian ≥44px; nol penyimpanan/jaringan terbukti, peringatan simpan terpisah
- [x] Registry spec §5.9.1/§5.9.2 + glyph + gradien delta D-11 + CROSS_LINKS email-auth/headers-audit/bip39/aes-gcm; intro AppSec + Kriptografi diperbarui
- [x] Gerbang sprint: unit parser header + vektor Shamir hijau, smoke k−1 gagal di UI + screenshot desktop+mobile, sentuh/primer terukur, regresi hijau, census 792, aritmetika 244/18/263/264, pencarian posisi 0, nol dependensi baru; commit lokal Indonesia

## Sprint TAM-5 — excel-ke-json + sqlite-viewer
- [x] Pin read-excel-file 9.3.27 + write-excel-file 4.1.13 lazy (fondasi TAM-10/11), chunk dari dist tercatat
- [x] excel-ke-json grid hidup sheet header disorot, ketuk header ganti nama kunci, saklar tipe kolom pratinjau JSON seketika, chip sheet ≥44px, arah balik JSON/CSV→XLSX, salin JSON ≥44px + unduh ≥52px baris+ukuran; fixture XLSX Indonesia tanggal/mata uang (sel gabungan tidak diklaim: nilai sel kiri-atas saja), .xls dilabeli, formula nilai tersimpan dinyatakan, cap baris berlabel
- [x] sqlite-viewer pin sql.js 1.17.0 wasm worker, pohon skema ketuk pratinjau 100 baris, editor query chip contoh, grid header lengket sortir ketuk, riwayat sesi, ekspor CSV/JSON ≥52px; hanya-baca by design tanpa mode tulis/unduh DB (keputusan brief sprint, menyimpang dari opsi mode tulis spec/todo), cap ukuran + aritmetika memori, magic bytes menolak bukan-SQLite, error SQLite apa adanya
- [x] Registry spec §5.3.1/§5.3.2 + glyph + gradien delta D-11 + CROSS_LINKS json-csv/csv-viewer/sql-formatter; intro Developer diperbarui
- [x] Gerbang sprint: unit konversi XLSX fixture + query DB fixture hijau, smoke + screenshot desktop+mobile grid terisi, sentuh/primer terukur, regresi hijau, census 798, aritmetika 246/18/265/266, pencarian posisi 0, chunk excel/sql hanya halaman pemakai; commit lokal Indonesia

## Sprint TAM-6 — diagram-mermaid + graphviz
- [x] diagram-mermaid pin mermaid 12.4.1 chunk lazy per jenis diagram ukuran per diagram dari dist tercatat, editor+pratinjau hidup debounce error menandai baris pratinjau valid terakhir utuh, chip contoh per jenis, zoom/pan + tombol ±, tema terang/gelap, ekspor SVG/PNG ≥52px + salin kode, sanitasi DOMPurify fixture label berbahaya
- [x] Pengecualian ELK: layout ELK tidak ditawarkan, alias/stub build + asersi grep dist chunk elkjs absen (delta D-6/U9) — gagal = sprint berhenti melapor, bukan menerima EPL diam-diam
- [x] graphviz pin @hpcc-js/wasm-graphviz 1.32.1 worker, editor DOT + pratinjau SVG zoom/pan cubit + tombol ±, chip contoh + engine dot/neato/fdp, error menandai baris, ekspor SVG/PNG ≥52px + salin DOT, sanitasi SVG hasil fixture; graf raksasa diperingatkan
- [x] Notice EPL-2.0 Graphviz 16.1.2 + source di public/licenses tertaut blok Engine & lisensi (delta D-6/D-12), berkas graphviz terpisah dapat diganti
- [x] Registry spec §5.3.3/§5.3.4 + glyph + gradien delta D-11 + CROSS_LINKS antar-saudara/markdown-editor/svg-optimizer
- [x] Gerbang sprint: unit render contoh + sintaks rusak kedua engine hijau, smoke + screenshot desktop+mobile pratinjau terisi, sentuh/primer terukur, regresi hijau, census 804, aritmetika 248/18/267/268, pencarian posisi 0, chunk diagram hanya halaman pemakai + elkjs absen terbukti dist; commit lokal Indonesia

## Sprint TAM-7 — ekstrak-7z-rar + epub-reader
- [x] ekstrak-7z-rar pin libarchive.js 2.0.2 sandbox worker, probe isi build/komponen kripto tercatat, pohon ArchiveListing existing cari hidup centang banyak pratinjau gambar/teks kecil, unduh per berkas ≥44px + terpilih ZIP ≥52px jumlah+ukuran, password lokal memori sesi, anggaran anti-zip-bomb existing ditegakkan sebelum menulis; fixture 7z/RAR4/RAR5/password/rusak/zip-bomb
- [x] Probe foliate-js pin commit upstream + manifest + lisensi (bukan npm pihak ketiga) vs DIY zip+DOMParser, keputusan tercatat delta sprint (D-8/U7) — HASIL: DIY zip+parser sendiri (pin upstream tanpa rilis/API tak stabil dinilai terlalu rapuh pada probe; bukan npm pihak ketiga), parser EPUB tulisan sendiri di atas fflate existing
- [x] epub-reader pembaca geser/ketuk tepi ≥44px + tombol sebelum/sesudah, tema terang/sepia/gelap, slider huruf, daftar isi lipat, progres bab, panel ekstrak bab → TXT/HTML ≥52px bab+ukuran; isi terskrip sandbox tanpa allow-scripts terbukti fixture EPUB berbahaya, DRM ditolak berpesan, MOBI/AZW3 tak dijanjikan, posisi sesi saja
- [x] Registry spec §5.6.1/§5.6.2 + glyph + gradien delta D-11 + CROSS_LINKS zip/tar/word-counter/bionic-reading; intro Arsip diperbarui
- [x] Gerbang sprint: unit ekstraksi fixture + parse EPUB hijau, smoke arsip password + buku terskrip tak mengeksekusi + screenshot desktop+mobile, sentuh/primer terukur, regresi hijau, census 810, aritmetika 250/18/269/270, pencarian posisi 0, wasm libarchive hanya halaman pemakai; commit lokal Indonesia

## Sprint TAM-8 — heic-ke-jpg + ocr-gambar
- [x] heic-ke-jpg pin heic-to 1.6.7 entry heic-to/csp chunk terpisah worker, antrean batch kartu thumbnail terisi per berkas progres per berkas, slider kualitas estimasi ukuran hidup, chip JPG/PNG, pratinjau hasil + EXIF ringkas pilihan pertahankan/hapus bawaan hapus lokasi, unduh per berkas + semua ZIP ≥52px; fixture HEIC asli rotasi/burst/bukan-HEIC per berkas, Brotli chunk dari dist tercatat
- [x] Notice LGPL-3.0-or-later heic-to/libheif/libde265 + source di public/licenses tertaut (delta D-4/D-12)
- [x] Pipeline tesseract lahir: pin tesseract.js 7.0.0 + tesseract.js-core 7.0.0 eksplisit, core SIMD-LSTM + cadangan non-SIMD self-host worker path CDN bawaan ditimpa same-origin, data bahasa ind/eng vendoring berversi hash SHA-256 manifest (delta D-13)
- [x] ocr-gambar kotak kata menyala berurutan di atas gambar, ketuk kata ↔ panel teks dua arah, kata keyakinan rendah garis kuning koreksi di tempat, pilihan bahasa + putar 90° + slider kontras/binerisasi pratinjau hidup, pinch-zoom + tombol ±, tombol primer menyebut unduhan bahasa pertama, panel teks sunting + statistik + salin ≥44px + unduh .txt ≥52px; akurasi fixture scan KTP/ijazah/nota diukur dinyatakan (U3), cap berlabel
- [x] Registry spec §5.1.1/§5.1.2 + glyph + gradien delta D-11 + CROSS_LINKS image-format-converter/exif-viewer/pdf-extract-text; intro Gambar diperbarui
- [x] Gerbang sprint: unit decode fixture HEIC + OCR fixture hijau, smoke 0 request eksternal (bukti self-host tesseract) + screenshot desktop+mobile kotak kata terisi, sentuh/primer terukur, regresi hijau, census 816, aritmetika 252/18/271/272, pencarian posisi 0, chunk heic/tesseract hanya halaman pemakai; commit lokal Indonesia

## Sprint TAM-9 — ocr-pdf + redaksi-pdf
- [x] ocr-pdf pdf.js render per halaman → pipeline TAM-8 → pdf-lib lapisan teks tak terlihat keselarasan kotak kata fixture scan terbukti, strip thumbnail progres + sorot kata halaman aktif, pilihan bahasa + hasil searchable/.txt, cap halaman berlabel dari probe waktu per halaman, bg-jobs progres per tahap + batal nyata, unduh ≥52px halaman+ukuran + statistik kata/keyakinan; PDF berlapisan teks ditawari extract-text
- [x] redaksi-pdf seret kotak satu jari + stepper tepi, daftar area per halaman ketuk lompat, mode cari-teks semua kemunculan sorot redaksi sekali klik, render-raster halaman teredaksi halaman lain vektor utuh, unduh ≥52px + ringkasan area; metadata dibersihkan dinyatakan, scan tanpa lapisan teks tetap bisa visual dinyatakan
- [x] Panel verifikasi redaksi: ekstraksi teks hasil membuktikan teks teredaksi tidak ditemukan berdampingan sebelum; fixture teks tersembunyi di bawah kotak wajib gagal diekstrak sesudahnya
- [x] Registry spec §5.2.6/§5.2.2 + glyph + gradien delta D-11 + CROSS_LINKS ocr-gambar/pdf-extract-text/pii-redact/edit-pdf tertunda sejauh lahir
- [x] Gerbang sprint: unit keselarasan lapisan OCR + permanensi redaksi hijau, smoke dokumen multi-halaman + screenshot desktop+mobile strip/verifikasi terisi, sentuh/primer terukur, regresi hijau, census 822, aritmetika 254/18/273/274, pencarian posisi 0; commit lokal Indonesia

## Sprint TAM-10 — word-ke-pdf + pdf-ke-word
- [x] word-ke-pdf pin mammoth 1.13.1 lazy + jalur render PDF existing, pratinjau halaman A4 hidup sebelum ekspor cubit-zoom, chip kertas/orientasi/margin, daftar elemen tak terbawa, tab mode Excel read-excel-file TAM-5, unduh PDF ≥52px halaman+ukuran; .doc biner ditolak berpesan, PPTX dinyatakan belum didukung, fixture surat/skripsi/tabel/gambar tertanam
- [x] pdf-ke-word blok teks pdf.js berwarna per jenis judul/paragraf/tabel kasar sebelum konversi, chip rentang halaman + input, saklar jeda baris/gabung paragraf, pin docx 9.16.2 lazy chunk dari dist tercatat, ringkasan halaman/paragraf/tabel + peringatan fidelitas sebelum unduh DOCX ≥52px; PDF scan diarahkan ocr-pdf, fixture laporan/tabel/surat multi-kolom
- [x] Registry spec §5.2.5/§5.2.3 + glyph + gradien delta D-11 + CROSS_LINKS antar-saudara/markdown-to-pdf/ocr-pdf/excel-ke-json
- [x] Gerbang sprint: unit konversi fixture kedua arah hijau, smoke DOCX hasil terbaca ulang + screenshot desktop+mobile pratinjau blok, sentuh/primer terukur, regresi hijau, census 828, aritmetika 256/18/275/276, pencarian posisi 0, chunk mammoth/docx hanya halaman pemakai; commit lokal Indonesia

## Sprint TAM-11 — pdf-ke-excel + edit-pdf
- [x] pdf-ke-excel deteksi kisi tabel heuristik garis/jarak kolom dikunci fixture bergaris/tanpa garis/sel gabungan, kisi digambar di atas halaman ketuk pilih/batal tabel, slider sensitivitas kisi berubah hidup, pratinjau grid hasil, write-excel-file TAM-5 unduh XLSX ≥52px sheet+ukuran atau CSV per tabel; angka Indonesia ribuan titik desimal koma tak berubah terbukti, tanpa tabel pesan jujur arahkan pdf-ke-word
- [x] edit-pdf kanvas pdf.js toolbar bawah zona ibu jari Teks/Coret/Gambar/Tanda tangan/Formulir, ketuk-posisi tambah elemen seret handle ≥44px panel properti stepper/chip, cubit zoom + tombol ± strip thumbnail, daftar perubahan + unduh PDF ≥52px halaman+ukuran; fidelitas posisi fixture multi-halaman/rotasi, font standar diakritik Indonesia
- [x] edit-pdf mode formulir sorot field AcroForm teks/centang/radio fixture + Berikutnya ≥52px lompat antar-field; tanda tangan gambar kanvas/unggah PNG dari tanda-tangan; teks existing tak dijanjikan + tanda tangan ≠ TTE PSrE dinyatakan, terenkripsi diarahkan unlock-pdf, scan tanpa field dinyatakan
- [x] Registry spec §5.2.4/§5.2.1 + glyph + gradien delta D-11 + CROSS_LINKS excel-ke-json/tanda-tangan/merge-pdf/redaksi-pdf
- [x] Gerbang sprint: unit deteksi tabel + posisi elemen/AcroForm hijau, smoke PDF hasil terbuka ulang elemen di tempat + screenshot desktop+mobile editor terisi, sentuh/primer terukur, regresi hijau, census 834, aritmetika 258/18/277/278, pencarian posisi 0; commit lokal Indonesia

## Sprint TAM-12 — potong-video + kompres-video + buat-gif
- [x] Probe gerbang klaster video: matriks WebCodecs isConfigSupported + codec sumber per browser tercatat (U5), opsi tak terprobe tidak tampil, cap ukuran/durasi berlabel dari probe
- [x] potong-video mediabunny existing pemutar + timeline handle awal/akhir ≥44px strip thumbnail, loop segmen, input mm:ss.ms + nudge ±0,1 dtk, meter perkiraan ukuran hidup, mode salin-paket keyframe vs re-encode presisi dilabeli, pemutar hasil + unduh ≥52px durasi+ukuran, bg-jobs + batal; codec tak terdecode disebut namanya
- [x] kompres-video kartu fakta sumber dimensi/durasi/bitrate/ukuran, chip 720p/480p/360p/target MB meter perkiraan hidup + pratinjau bingkai resolusi target, slider kualitas bacaan angka, perbandingan sebelum/sesudah + pemutar hasil + unduh ≥52px; target lebih besar dari sumber diperingatkan, tanpa janji ETA
- [x] buat-gif probe modern-gif 2.1.0 vs gifenc 1.0.3 kualitas palet/kecepatan keputusan tercatat, encoder worker bersama TAM-13; strip bingkai seret sentuh + tombol geser alternatif, slider durasi pratinjau loop hidup, chip kanvas, saklar ping-pong, gambar beda ukuran isi/potong terlihat, GIF terputar + unduh ≥52px bingkai+ukuran, meter ukuran + cap berlabel
- [x] Registry spec §5.7.1/§5.7.2/§5.7.4 + glyph + gradien delta D-11 + CROSS_LINKS video-frame-extractor/kompres-target-kb/image-collage; intro Audio/Video diperbarui
- [x] Gerbang sprint: unit rentang/estimasi/encoder GIF fixture hijau, smoke transcode fixture codec campuran + screenshot desktop+mobile timeline/strip terisi, sentuh/primer terukur, regresi hijau, census 843, aritmetika 261/18/280/281, pencarian posisi 0, chunk mediabunny/gif hanya halaman pemakai; commit lokal Indonesia

## Sprint TAM-13 — video-ke-gif + video-ke-mp3
- [x] video-ke-gif rentang timeline warisan TAM-12, mediabunny CanvasSink + encoder GIF TAM-12, chip lebar 320/480/640 slider fps pratinjau loop hidup perkiraan ukuran berubah seketika, GIF terputar + unduh ≥52px dimensi+ukuran; GIF perkiraan raksasa diperingatkan saran turun fps/lebar, cap durasi/resolusi/fps berlabel
- [x] video-ke-mp3 waveform dekode pilihan rentang handle ≥44px + input waktu, chip format/bitrate, pratinjau dengar segmen, pemutar hasil + unduh ≥52px durasi+ukuran; tanpa trek audio/codec tak terdecode disebut namanya, encode ulang vs salin trek dilabeli
- [x] Pin @mediabunny/mp3-encoder 1.66.6 menyamai mediabunny repo, hanya dimuat saat MP3 dipilih terbukti chunk dist, WAV/Opus tanpa encoder tambahan; notice LGPL-2.0-or-later LAME + tautan mp3dev.org public/licenses (delta D-5/D-12)
- [x] Registry spec §5.7.3/§5.7.5 + glyph + gradien delta D-11 + CROSS_LINKS buat-gif/potong-video/audio-trimmer
- [x] Gerbang sprint: unit rentang GIF/ekstrak audio fixture hijau, smoke MP3 hasil terputar + screenshot desktop+mobile waveform/loop terisi, sentuh/primer terukur, regresi hijau, census 849, aritmetika 263/18/282/283, pencarian posisi 0, encoder MP3 absen halaman lain terbukti dist; commit lokal Indonesia

## Sprint TAM-14 — hapus-background + sensor-wajah
- [x] Probe gerbang AI: ORT jalan tanpa COOP/COEP single-thread + SIMD saja (U10), ukuran kawat terukur label unduhan delta D-3; MediaPipe delegate CPU gagal tanpa WebGL + runtime kedua 14.754.812 B, alternatif YuNet di atas ORT menang angka (kerumunan 7/7, 57-221 ms) — keputusan tercatat adendum TAM-14
- [x] Vendoring u2netp + YuNet 2023mar berversi hash SHA-256 manifest aset (delta D-13; BlazeFace/MediaPipe gugur oleh probe), pin onnxruntime-web 1.31.1 varian tunggal ort-wasm-simd-threaded.wasm saja, asersi dist varian asyncify/jsep/jspi + MediaPipe absen
- [x] hapus-background tombol menyebut ukuran unduhan pertama terukur → progres unduh → inferensi worker, before/after slider handle ≥44px + tombol geser alternatif, chip latar transparan papan catur/putih/merah/biru/kustom, slider kelembutan tepi + kuas perbaiki sentuh kaca pembesar offset, unduh PNG ≥52px dimensi+ukuran + lanjut twibbon/pas-foto; matte fixture rambut/kerudung/produk kaca diukur dinyatakan (U3), cap dimensi berlabel
- [x] sensor-wajah kotak wajah beranimasi bernomor ketuk aktif/nonaktif area ketuk ≥44px, slider blur/pixelate + bentuk kotak/oval pratinjau hidup, tambah manual seret satu jari + stepper ukuran, pita peringatan wajah terlewat tetap, unduh ≥52px EXIF dihapus bawaan dinyatakan; fixture kerumunan wajah terlewat diukur (U3), tanpa identifikasi biometrik + bukan anonim terjamin dinyatakan, plat nomor bukan cakupan
- [x] Registry spec §5.1.3/§5.1.4 + glyph + gradien delta D-11 + CROSS_LINKS png-transparency-bg/pas-foto/twibbon/pixelate-tool/exif-stripper
- [x] Gerbang sprint: unit matte/deteksi fixture hijau, smoke unduhan pertama berlabel + kunjungan kedua cache + 0 request eksternal + screenshot desktop+mobile slider/kotak terisi, sentuh/primer terukur, regresi hijau, census 855, aritmetika 265/18/284/285, pencarian posisi 0, ORT/MediaPipe/model hanya halaman pemakai beranda/katalog bersih; commit lokal Indonesia

## Sprint TAM-15 — Integrasi akhir Fase 6
- [x] Audit programatik FAQ 5 × 33 tampil = schema = registry; gradien 33 delta D-11 nol tabrakan dua arah categories.ts akhir + gradien kategori tak berubah; glyph 33/33 unik; keywords = tags identik 33/33; intro 11 kategori tersentuh hitungan benar
- [x] Internal linking menyeluruh antar-saudara rencana §Kanibalisasi + tautan tertunda antar-sprint + tautan balik tool lama termasuk kalimat pembeda † dua arah; halaman kategori kartu tepat komposisi akhir (Gambar 32, PDF 24, Developer 24, Desain 17, Teks 17, Arsip 14, Audio/Video 13, Matematika 11, AppSec 22, Kriptografi 16, Keuangan 9)
- [x] Sitemap 284 loc/llms.txt dari registry terverifikasi; asersi nol tautan mati seluruh dist; pencarian dua jalur posisi 0 kueri representatif 33 tool; transkripsi-audio tetap tanpa halaman/registry
- [x] Census 855 + regresi hijau + aritmetika akhir 265/18/284/285 dari dist; 0 request eksternal, CSP diff nol, chunk/aset lazy terukur per engine (elkjs absen, varian ORT/MediaPipe tunggal, encoder MP3/heic/tesseract hanya pemakai), beranda/katalog 0 chunk Fase 6 & 0 wasm baru, dependensi baru persis pin delta D-9 terbukti package.json
- [x] Notice lisensi public/licenses lengkap tertaut (LGPL heic-to/LAME, EPL Graphviz, MPL mediabunny, atribusi permisif) + berkas copyleft terpisah dapat diganti terbukti dist
- [x] Screenshot review 33 tool berinteraksi + keadaan jujur desktop + mobile diperiksa mata; adendum docs/plans/18-tambahan-kategori-lama.md status UNVERIFIED U1–U10 akhir + angka probe/cap final delta D-14 — yang belum teruji perangkat nyata dinyatakan apa adanya
- [x] Milestone ekspansi utuh 265/18 siap push + deploy atas persetujuan Aris (approval card, verifikasi header live sesudah deploy) — bukan dieksekusi sprint ini; commit lokal Indonesia integrasi
