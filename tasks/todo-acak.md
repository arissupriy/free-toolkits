# Todo — Fase 5 Ekspansi: Kategori 17 Acak, Permainan & Kreator Sosial

Sumber konsep: docs/concepts/kategori-17-acak-permainan-kreator/spec.md ·
Delta + verifikasi: docs/plans/17-acak-permainan-kreator.md ·
Rencana: tasks/plan-acak.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 5 =
Kategori 17 (10 tool) sesudah Fase 1 + Fase 2 + Fase 3 + Fase 4
selesai lokal `6384c0d`. Live arc.ai.id 212/16. Arsitektur:
10/10 JavaScript native canvas/DOM/WebAudio, nol Wasm baru, nol
dependensi baru kecuali maks. satu font display OFL subset
≤60 KB lazy terverifikasi; fondasi tipis src/lib/acak-pipeline/
(RNG memakai ulang math-pipeline/random.ts, daftar nama,
konfeti DIY, suara DIY, presentasi, ekspor gambar); dataset
truth-or-dare orisinal ≥300 kartu. Aturan mengikat: zero-upload,
CSP utuh, 0 request eksternal; pemenang diputuskan CSPRNG dulu
animasi berhenti pada hasil itu, lewati/reduced-motion tak
mengubah hasil, Math.random hanya visual (delta D-4); konfeti
nyala + suara nyala setelah gestur saklar bisu diingat (delta
D-3.2); watermark mockup permanen terbakar (delta D-3.3);
interaktif & animatif per tool (form statis = gagal DoD);
mobile sentuh ≥44px, primer ≥52px terukur rendered
(PUTAR/KOCOK/PANGGIL ≥56px, TRUTH/DARE ≥64px), gestur
beralternatif, :global root-anchored elemen JS; screenshot
desktop + mobile berinteraksi sebelum commit; FAQ 5 tampil =
schema persis; keywords = tags identik; beranda/katalog 0-Wasm
baru dan 0 chunk kategori. Keputusan spec §7 sesuai rekomendasi
(delta D-3): dataset ≥300 orisinal, konfeti/suara nyala setelah
gestur, watermark permanen, acak-nama & dadu-koin-kartu
multi-mode satu slug, bracket eliminasi tunggal 2–64, maks.
satu font OFL ≤60 KB. Target akhir Fase 5: 232 tool /
18 kategori / sitemap 251 / build 252 (basis 222/17/240/241;
kategori 18 sejak ACAK-2; census akhir 252 × 3 = 756).

Total: **54 item** (Perencanaan: 6 · ACAK-1: 7 · ACAK-2: 7 ·
ACAK-3: 7 · ACAK-4: 6 · ACAK-5: 7 · ACAK-6: 7 · ACAK-7: 7 —
dihitung programatik, header = hitungan aktual). Item
perencanaan dicentang karena selesai dan terverifikasi di tugas
perencanaan 2026-12-14; item sprint dicentang hanya sesudah
verifikasi sprint pemiliknya. ACAK-1..ACAK-7 selesai lokal (54/54; integrasi akhir + tautan balik 3 tool live)
232/18/251/252 (kategori 10/10: spin-wheel + acak-nama +
dadu-koin-kartu + truth-or-dare 322 kartu + bingo-generator +
bracket-turnamen + og-image-generator + kode-ke-gambar +
meme-generator + mockup-postingan berlabel permanen;
font Anton OFL subset 26.208 B), siap milestone Fase 5 menunggu kartu Aris — belum push/deploy. Fase 4 milestone juga masih menunggu (sync base 82ea8f0); milestone berikutnya membawa Fase 4+5 bila Aris menggabung.

## Perencanaan Fase 5 + verifikasi (2026-12-14)
- [x] Artefak perencanaan Fase 5: docs/plans/17-acak-permainan-kreator.md (delta D-1..D-10, peta tool→sprint→mekanisme, register risiko R-1..R-12, UNVERIFIED U1–U7, aritmetika 232/18/251/252) + tasks/plan-acak.md + tasks/todo-acak.md (jumlah checkbox header = hitungan programatik ter-assert) — tanpa kode produk/package, tanpa install, tanpa push/deploy
- [x] Audit slug + gradien programatik: HEAD 6384c0d tree bersih, registry 222/17, 10 slug + nama kategori nol tabrakan, 3 tool tetangga batas spec §4 terkonfirmasi ada (random-picker, screenshot-mockup, qr-code-generator); categories.ts 250 kemunculan/240 pasangan unik, gradien kategori #db2777 → #f59e0b dan 10 pasangan per-tool usulan (delta D-9) bebas tabrakan dua arah + saling unik
- [x] Verifikasi platform nyata di kode: faqJsonLd() src/lib/seo.ts + FAQ terlihat ToolLayout (tampil = schema), skema faq/tags/seoTitle src/content.config.ts, pola CROSS_LINKS "Alat Terkait" di bawah workspace Fase 1–4, CSP connect-src 'self' blob: data: tidak diubah fase ini, sitemap basis tepat 240 loc — prasyarat spec §8 tidak ada yang tersisa, tanpa sprint platform (delta D-2)
- [x] Verifikasi fondasi existing: RNG adil src/lib/math-pipeline/random.ts (randomIntBelow rejection sampling, shuffled, rollDie, flipCoin) dipakai ulang bukan ditulis ulang; tokenizer src/lib/dev-pipeline/highlight.ts murni dites Node beroutput HTML (refactor token pekerjaan ACAK-5); pdf-lib dependensi existing lazy; font Inter 48.256 B + JetBrains Mono 31.432 B self-host, teks lisensi OFL keduanya belum di repo (pekerjaan ACAK-5)
- [x] Keputusan pemilik spec §7 dicatat sesuai rekomendasi sebagai delta D-3 dapat diarahkan ulang: dataset truth-or-dare ≥300 kartu orisinal pagar §2.6, konfeti nyala + suara nyala setelah gestur saklar bisu diingat, watermark mockup permanen terbakar, acak-nama & dadu-koin-kartu multi-mode satu slug, bracket v1 eliminasi tunggal 2–64, maks. satu font display OFL subset ≤60 KB lazy gagal probe = Inter tebal
- [x] Kontrak mengikat dirumuskan: keadilan delta D-4 (CSPRNG dulu animasi sesudah, Math.random hanya visual, tes distribusi/bias/tepi), dataset delta D-6 (skema + kata terlarang + provenans), refactor token delta D-7 (fixture HTML identik), SEO delta D-8 (seoTitle/H1/meta/FAQ 5, keywords = tags identik, CROSS_LINKS + tautan balik 3 tool live di ACAK-7), batas overlap delta D-10; register UNVERIFIED U1–U7 spec §6 dibawa utuh + gerbang tiap sprint + catatan lingkungan (build ±23 menit, satu build sekali jalan, toolchain PATH+GOTMPDIR, astro build gerbang)

## Sprint ACAK-1 — Fondasi acak-pipeline + shell kategori
- [x] Pembungkus RNG adil di atas math-pipeline/random.ts existing (pilih pemenang, kocok Fisher–Yates, bagi kelompok selisih ≤1, sampling tanpa pengulangan) fungsi murni — tanpa implementasi RNG kedua, Math.random dilarang jalur hasil (delta D-4)
- [x] Pengurai daftar nama bersama: baris/koma/kolom spreadsheet, deteksi duplikat, baris kosong terhitung + dilaporkan, chip editor, simpan lokal free.<slug>.v1 dinyatakan + dapat dihapus
- [x] Konfeti DIY canvas (partikel, gravitasi, putaran, palet kategori, berhenti sendiri, tak memblokir interaksi, mati pada prefers-reduced-motion, saklar mati diingat) — nol library
- [x] Suara DIY WebAudio sintesis (tick, ketukan, fanfare, flip; nol berkas audio, volume rendah, lahir hanya dari gestur, saklar bisu terlihat diingat free.acak.prefs.v1)
- [x] Mode presentasi: fullscreen diprobe + fallback panggung tanpa chrome, tipografi hero, kontrol ≥56px, Esc/ketuk keluar
- [x] Ekspor gambar hasil canvas offscreen → PNG/JPG nama berkas bermakna + salin gambar probe ClipboardItem + salin teks WhatsApp + salinan jujur unduhan iOS; shell kategori "Acak, Permainan & Kreator Sosial" slug acak-permainan-kreator gradien #db2777 → #f59e0b + CATEGORY_INTROS/SEO_TITLES spec §3.C (halaman lahir ACAK-2)
- [x] Gerbang sprint: unit Node RNG rejection/distribusi/bias/tepi + Fisher–Yates + bagi kelompok + pengurai daftar hijau, smoke fondasi 0 request eksternal + 0 AudioContext sebelum gestur, regresi hijau, census 723, aritmetika dist 222/17/240/241, beranda/katalog 0 chunk kategori & 0 wasm baru, CSP diff nol; commit lokal Indonesia

## Sprint ACAK-2 — spin-wheel + acak-nama
- [x] spin-wheel roda canvas segmen sama besar nama radial + panel daftar tempel baris/kolom, tambah/hapus, acak urutan; PUTAR ≥56px putaran 4–7 detik ease-out kubik jarum bergetar tick melambat berhenti di pemenang CSPRNG yang ditarik sebelum roda bergerak
- [x] Pemenang hero + konfeti + fanfare, unduh kartu pemenang PNG ≥52px, salin teks, hapus pemenang & putar lagi eliminasi, riwayat sesi, presentasi fullscreen, simpan daftar free.spin-wheel.v1 dinyatakan; flick mobile + ketuk lewati animasi hasil tak berubah
- [x] Kejujuran spin-wheel: <2 entri nonaktif berpesan, duplikat peringatan peluang berlipat + hapus duplikat, maks. 100 segmen berlabel arahkan acak-nama, nama panjang elipsis segmen utuh hero, disclaimer undian terlihat, berbobot diarahkan random-picker
- [x] acak-nama satu slug dua mode: tempel daftar chip hapus per chip; mode Pilih KOCOK ≥56px animasi slot ke pemenang hero, 1–N pemenang tanpa pengulangan dapat dikeluarkan; mode Bagi Kelompok anchor #bagi-kelompok stepper jumlah/ukuran, kartu terbang stagger, grid berwarna, selisih ≤1 terbukti, Kocok Ulang
- [x] Salin format WhatsApp + unduh gambar hasil ≥52px + presentasi + simpan daftar lokal; duplikat ditandai + hapus duplikat, baris kosong dilaporkan, disclaimer undian
- [x] Registry spec §2.1/§2.2 (seoTitle/H1/meta, keywords = tags identik, FAQ 5, H2+FAQ per mode) + glyph + gradien #db2777 → #f97316 / #e11d48 → #f59e0b + CROSS_LINKS antar-saudara/random-picker tanpa tautan mati
- [x] Gerbang sprint: unit sudut berhenti/bagi kelompok hijau, smoke hasil sama animasi penuh/dilewati/reduced-motion stub byte + screenshot desktop+mobile berinteraksi diperiksa mata, sentuh ≥44/primer ≥52 terukur rendered, :global elemen JS, regresi hijau, census 732, aritmetika 224/18/243/244, pencarian dua jalur posisi 0, nol tautan mati, 0 chunk kategori beranda/katalog, 0 request eksternal; commit lokal Indonesia

## Sprint ACAK-3 — dadu-koin-kartu + truth-or-dare
- [x] dadu-koin-kartu satu slug tiga mode meja permainan: Dadu 1–6 d6 visual berguling berhenti wajah hasil CSPRNG total hero riwayat sesi; Koin 3D Kepala/Ekor hero hitungan observasi berlabel bukan bukti/prediksi
- [x] Kartu 52 remi vektor sendiri KOCOK riffle, ketuk tumpukan ambil teratas flip, terambil berjejer sisa terhitung, kembalikan & kocok ulang, opsi 2 Joker, tumpukan habis keadaan jelas; salin teks + unduh gambar ≥52px; meja ketuk raksasa + tombol ≥56px, tanpa devicemotion, batas random-picker dinyatakan + ditautkan
- [x] Dataset truth-or-dare ≥300 kartu orisinal Truth/Dare × Keluarga/Teman (target ≥75/sel) di src/data/ + catatan provenans/pagar kurasi §2.6/checklist tercatat siap review Aris (delta D-6, U7)
- [x] Tes dataset Node: skema id unik/jenis/tingkat/teks, total ≥300 + jumlah per sel sesuai catatan, tanpa duplikat ternormalisasi, kata/frasa terlarang pagar §2.6 nol temuan
- [x] truth-or-dare panggung: TRUTH/DARE ≥64px flip 3D tipografi besar, saklar Keluarga/Teman terlihat sebelum bermain, Lewati tanpa hukuman, Berikutnya ≥56px swipe beralternatif tombol, mode giliran nama hero, kustom lokal berlabel kartu buatanmu, permutasi tanpa ulang sesi habis dinyatakan + kocok ulang, salin + unduh kartu ≥52px, presentasi, tanpa input jawaban dinyatakan
- [x] Registry spec §2.5/§2.6 + glyph + gradien #dc2626 → #b45309 / #a21caf → #db2777 + CROSS_LINKS random-picker/spin-wheel sejauh lahir tanpa tautan mati; dataset lazy hanya halaman truth-or-dare
- [x] Gerbang sprint: unit dadu/koin/tumpukan kartu/dataset hijau, smoke + screenshot desktop+mobile berinteraksi (kartu terbalik, meja hasil), sentuh/primer terukur, regresi hijau, census 738, aritmetika 226/18/245/246, pencarian posisi 0 dua jalur, nol tautan mati, 0 chunk kategori/dataset di beranda/katalog; commit lokal Indonesia

## Sprint ACAK-4 — bingo-generator + bracket-turnamen
- [x] bingo-generator Buat kartu: Angka 75 5×5 B-I-N-G-O tengah bebas rentang kolom klasik CSPRNG atau Kata Kustom, pratinjau lembar hidup stepper jumlah, keunikan kartu ter-hash dijamin + dinyatakan, unduh lembar cetak PNG + PDF pdf-lib lazy ≥52px, hemat tinta berlabel
- [x] bingo Main: papan 1–75 PANGGIL ≥56px animasi bola nomor hero, permutasi CSPRNG penuh di awal tanpa pengulangan, riwayat + koreksi manual ketuk, kartu digital sel ≥44px ditandai, deteksi menang + konfeti, habis keadaan akhir, presentasi; kata <24 unik pesan kekurangan persis, duplikat ditandai, disclaimer berhadiah
- [x] bracket-turnamen v1 eliminasi tunggal 2–64: tempel peserta bracket kolom babak garis SVG bye berlabel, seeding seret beralternatif naik/turun atau acak CSPRNG, ketuk menang meluncur / stepper skor maju otomatis, Urungkan, seri ditolak berpesan, juara hero + konfeti
- [x] Unduh gambar bracket PNG dari model canvas ≥52px + salin ringkasan WhatsApp + presentasi + simpan lokal free.bracket-turnamen.v1 dinyatakan dapat dihapus + peringatan reset ubah peserta; mobile geser snap per babak beralternatif daftar, kartu ≥48px stepper ≥44px
- [x] Registry spec §2.4/§2.3 + glyph + gradien #c026d3 → #f59e0b / #be185d → #ea580c + CROSS_LINKS spin-wheel/acak-nama/truth-or-dare/dadu-koin-kartu
- [x] Gerbang sprint: unit keunikan bingo/permutasi panggilan/bye bracket semua n 2–64 hijau, smoke + screenshot desktop+mobile terisi (lembar bingo, bracket 64/juara), sentuh/primer terukur, regresi hijau, census 744, aritmetika 228/18/247/248, pencarian posisi 0 dua jalur, nol tautan mati, pdf-lib hanya halaman bingo; commit lokal Indonesia

## Sprint ACAK-5 — og-image-generator + kode-ke-gambar
- [x] Probe font display OFL: lisensi sumber resmi terverifikasi, subset woff2 latin + tanda baca Indonesia terukur ≤60 KB atau keputusan Inter tebal tercatat (delta D-3.6/U3); teks lisensi OFL Inter + JetBrains Mono dicatat repo; font lazy hanya tool pemakai
- [x] og-image-generator kanvas WYSIWYG ketuk teks sunting di tempat, seret elemen snap beralternatif nudge, chip template/ukuran 1200×630/1080×1080/1080×1920/1600×900 + zona aman, auto-fit berhenti minimum terbaca berperingatan, FontFace + fonts.ready sebelum ekspor
- [x] Panel salin meta tag og:/twitter: + pratinjau konteks WhatsApp/X + unduh PNG/JPG ≥52px tanpa watermark; logo/latar lokal maks. 20 MB berlabel, canvas tak tainted, platform memotong ulang dinyatakan
- [x] Refactor aliran token highlight.ts: fungsi token murni dites Node dikonsumsi renderer HTML existing (fixture json/go/ts/xml/sql/yaml/toml identik byte-per-byte gerbang) + renderer canvas; bahasa python/php/java/bash hanya dengan fixture per bahasa (delta D-7)
- [x] kode-ke-gambar editor + hasil hidup berjendela judul berkas disunting, chip tema, slider padding/radius/font ≥44px, nomor baris, bahasa deteksi + penimpa (tak dikenal polos berlabel), latar gradien, seret tepi snap, unduh PNG 2× dinyatakan ≥52px, salin gambar probe ClipboardItem
- [x] Batas 200 baris/120 kolom berlabel baris terpanjang tak memotong diam-diam; mobile pratinjau lengket tempel clipboard alur utama; tokenizer ringan bukan parser dinyatakan; registry spec §2.7/§2.8 + glyph + gradien #db2777 → #2563eb / #7c2d12 → #db2777 + CROSS_LINKS screenshot-mockup/qr-code-generator/developer
- [x] Gerbang sprint: unit token/auto-fit hijau + regresi highlight existing hijau, smoke ekspor font terpilih bukan fallback + screenshot desktop+mobile kanvas terisi, sentuh/primer terukur, census 750, aritmetika 230/18/249/250, pencarian posisi 0 dua jalur, nol tautan mati, 0 chunk kategori/font di beranda/katalog, 0 dependensi baru selain font terverifikasi; commit lokal Indonesia

## Sprint ACAK-6 — meme-generator + mockup-postingan
- [x] meme-generator unggah/tempel gambar lokal kanvas edit langsung teks atas/bawah ketuk sunting di tempat, seret teks ≥44px, cubit/slider ukuran, outline strokeText+fillText, font display OFL + Inter FontFace sebelum ekspor, kotak teks bebas, stiker buatan sendiri, chip rasio panduan potong
- [x] Unduh PNG/JPG ≥52px tanpa watermark + salin gambar bila didukung; tanpa gambar keadaan undang unggah, gambar besar batas + penurunan skala dinyatakan, teks dijepit terlihat; tanpa pustaka template meme terkenal dinyatakan di UI
- [x] mockup-postingan bingkai generik buatan sendiri tanpa logo platform/lencana terverifikasi, pil MOCKUP, identitas fiktif @namakamu, ketuk nama/handle/teks/angka sunting di tempat, foto/avatar lokal atau inisial, chip terang/gelap + rasio, pernyataan tujuan terlihat
- [x] Watermark MOCKUP — contoh tampilan terbakar permanen ke berkas hasil + pratinjau persis ekspor tanpa keadaan bersih (delta D-3.3), teks panjang dijepit berperingatan, unduh PNG ≥52px, kata fake/palsu tidak di title/keywords
- [x] Bukti watermark hadir pada berkas ekspor yang benar-benar diunduh smoke + tidak ada jalur UI mematikannya
- [x] Registry spec §2.9/§2.10 + glyph + gradien #f97316 → #a21caf / #9d174d → #f97316 + CROSS_LINKS og-image/kode-ke-gambar/screenshot-mockup
- [x] Gerbang sprint: unit model render watermark hijau, smoke unggah 0 request eksternal + screenshot desktop+mobile kanvas terisi, sentuh/primer terukur, regresi hijau, census 756, aritmetika 232/18/251/252, pencarian posisi 0 dua jalur, nol tautan mati, 0 chunk kategori beranda/katalog; commit lokal Indonesia

## Sprint ACAK-7 — Integrasi akhir Fase 5
- [x] Audit programatik FAQ 5 × 10 tampil = schema = registry; gradien 10 per-tool + kategori nol tabrakan dua arah categories.ts akhir; glyph 10/10 unik; keywords = tags identik 10/10
- [x] Internal linking menyeluruh antar-saudara spec §2 + tautan tertunda + tautan balik random-picker → spin-wheel/acak-nama/dadu-koin-kartu kalimat pembeda dua arah, screenshot-mockup → og-image/mockup-postingan, qr-code-generator → og-image; halaman kategori tepat 10 kartu
- [x] Sitemap/llms.txt dari registry terverifikasi (232 tool + seksi kategori); asersi nol tautan mati seluruh dist; pencarian dua jalur posisi 0 kueri representatif 10 tool
- [x] Census 756 + regresi hijau + aritmetika akhir 232/18/251/252 dari dist; 0 request eksternal, CSP diff nol, chunk lazy terukur (dataset/font/pdf-lib hanya pemakai), beranda/katalog 0 chunk kategori & 0 wasm baru, 0 dependensi baru selain font OFL terverifikasi terbukti package.json + probe tercatat
- [x] Smoke keadilan ulang (hasil sama animasi penuh/dilewati/reduced-motion stub byte, grep Math.random jalur hasil nol di luar daftar putih visual, 0 AudioContext sebelum gestur) + bukti ekspor ulang terbaca/watermark hadir/font terpilih + screenshot review 10 tool berinteraksi + keadaan jujur desktop + mobile diperiksa mata
- [x] Adendum docs/plans/17-acak-permainan-kreator.md: status UNVERIFIED U1–U7 akhir, angka probe font + jumlah dataset per sel tercatat — yang belum teruji perangkat nyata dinyatakan apa adanya
- [x] Milestone siap push + deploy atas persetujuan Aris (approval card, verifikasi header live sesudah deploy) — bukan dieksekusi sprint ini; commit lokal Indonesia integrasi
