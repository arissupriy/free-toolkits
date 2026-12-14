# Plan — Fase 5 Ekspansi: Kategori 17 Acak, Permainan & Kreator Sosial

Spek: docs/concepts/kategori-17-acak-permainan-kreator/spec.md ·
Delta + verifikasi perencanaan:
docs/plans/17-acak-permainan-kreator.md · Todo:
tasks/todo-acak.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 5 =
Kategori 17 (10 tool), sesudah Fase 1 (Kategori 13) + Fase 2
(Kategori 14) + Fase 3 (Kategori 15) + Fase 4 (Kategori 16)
selesai lokal di `6384c0d`. Live arc.ai.id 212/16. Arsitektur
(spec §3 + delta D-5): **10/10 JavaScript native (canvas 2D +
DOM + WebAudio), nol modul Wasm baru, nol dependensi baru**
kecuali maksimal satu font display OFL subset ≤60 KB lazy
terverifikasi (delta D-3.6). Fondasi bersama tipis
`src/lib/acak-pipeline/` (RNG adil memakai ulang
`src/lib/math-pipeline/random.ts`, daftar nama bersama, konfeti
DIY, suara WebAudio DIY, mode presentasi, ekspor gambar)
dibangun di ACAK-1 setipis kebutuhan pasangan tool pertama lalu
ditumbuhkan hanya oleh kebutuhan nyata (ponytail). Dataset
truth-or-dare orisinal ≥300 kartu di `src/data/` (delta D-6).

Aturan mengikat semua sprint: 100% client-side, zero-upload,
zero backend, CSP tidak berubah, 0 request eksternal;
**pemenang diputuskan CSPRNG terlebih dulu, animasi hanya
berhenti pada hasil itu**, ketuk-lewati dan
`prefers-reduced-motion` tidak mengubah hasil, `Math.random`
hanya visual (delta D-4); **konfeti nyala, suara nyala setelah
gestur** + saklar bisu diingat, tidak ada AudioContext sebelum
gestur (delta D-3.2); **watermark mockup permanen terbakar**,
tanpa keadaan editor bersih (delta D-3.3); ATURAN PEMILIK 1 —
interaktif & animatif per konsep spec §2 (roda fisika +
pemenang hero, kocok slot + kartu terbang kelompok, dadu/koin/
kartu meja permainan, flip truth-or-dare, bingo cetak +
pemanggil, bracket hidup, kanvas kreator WYSIWYG; form statis
= gagal DoD); ATURAN PEMILIK 2 — mobile UX dirancang (sentuh
≥44px termasuk chip, primer ≥52px zona ibu jari,
PUTAR/KOCOK/PANGGIL ≥56px, TRUTH/DARE ≥64px, gestur
flick/seret/cubit/swipe beralternatif tombol/input setara,
satu tangan); screenshot desktop + mobile keadaan berinteraksi
diperiksa mata sebelum commit; sentuh/primer terukur rendered;
CSS elemen JS root-anchored `:global`; FAQ 5 tampil = schema
persis; keywords = tags identik per tool baru; beranda/katalog
0-Wasm baru dan 0 chunk kategori ini; commit lokal Bahasa
Indonesia per unit terverifikasi, push + deploy per milestone
atas persetujuan Aris.

Keputusan pemilik spec §7 diambil sesuai rekomendasi (delegasi
"kerjakan semua", delta D-3, dapat diarahkan ulang): dataset
truth-or-dare ≥300 kartu orisinal pagar §2.6; konfeti nyala +
suara nyala setelah gestur dengan saklar bisu; watermark
mockup permanen; `acak-nama` & `dadu-koin-kartu` multi-mode
satu slug; bracket v1 eliminasi tunggal 2–64; maks. satu font
display OFL subset ≤60 KB lazy, gagal probe = Inter tebal.

Basis hitungan (terverifikasi perencanaan 2026-12-14): 222 tool
/ 17 kategori / sitemap 240 loc / build 241 halaman. Target
akhir Fase 5: **232 tool, 18 kategori, sitemap 251 loc
(232 + 18 + 1), build 252 halaman (251 + 404)**. Shell kategori
mendarat ACAK-1, halaman kategori lahir bersama tool pertama
ACAK-2 (kategori 18 sejak ACAK-2). Census responsive = halaman
build × 3 lebar (360/390/768), dihitung ulang dari keluaran
audit tiap sprint (akhir 252 × 3 = 756 cek).

Catatan lingkungan: build ±23 menit, satu build sekali jalan,
tidak pernah dua build bersamaan; toolchain PATH + `GOTMPDIR`
pola fase sebelumnya; `astro build` gerbangnya (`astro check`
hang di VM ini); verifikasi EXIT + isi `dist/` tiap build.

## Perencanaan Fase 5 (selesai 2026-12-14)

Delta doc + plan + todo ini; audit slug/gradien programatik
(222 registry/17 kategori, 10 slug + nama kategori nol
tabrakan, categories.ts 250 kemunculan/240 pasangan unik,
gradien kategori `#db2777 → #f59e0b` + 10 pasangan per-tool
usulan delta D-9 bebas tabrakan dua arah); verifikasi platform
nyata di kode (faqJsonLd + FAQ terlihat, skema faq/tags/
seoTitle, pola CROSS_LINKS "Alat Terkait" di bawah workspace
Fase 1–4, CSP connect-src 'self' blob: data: — prasyarat spec
§8 tidak ada yang tersisa, delta D-2); RNG adil existing
`math-pipeline/random.ts` + tokenizer `highlight.ts` + pdf-lib
lazy + font Inter/JetBrains Mono terverifikasi keberadaannya
(teks lisensi OFL keduanya belum di repo — pekerjaan ACAK-5);
keputusan spec §7 dicatat delta D-3; kontrak keadilan delta
D-4, dataset delta D-6, refactor token delta D-7, SEO delta
D-8, batas overlap delta D-10; register UNVERIFIED U1–U7 spec
§6 dibawa utuh dengan cara verifikasi per butir. Tanpa kode
produk, tanpa install, tanpa push/deploy.

## Sprint ACAK-1 — Fondasi acak-pipeline + shell kategori

Fondasi `src/lib/acak-pipeline/` setipis kebutuhan ACAK-2
(delta D-5): pembungkus RNG adil di atas
`math-pipeline/random.ts` existing — pilih pemenang, kocok
Fisher–Yates, bagi kelompok seimbang selisih ≤1, sampling
tanpa pengulangan sebagai fungsi murni (tanpa implementasi RNG
kedua, delta D-4); pengurai daftar nama bersama
(baris/koma/kolom spreadsheet, deteksi duplikat, baris kosong
terhitung + dilaporkan, chip editor, simpan lokal
`free.<slug>.v1` dinyatakan + dapat dihapus); konfeti DIY
canvas (partikel persegi/lingkaran, gravitasi, putaran, palet
kategori, berhenti sendiri, tidak memblokir interaksi, mati
pada `prefers-reduced-motion`, saklar mati diingat); suara DIY
WebAudio sintesis (tick, ketukan, fanfare pendek, flip; nol
berkas audio, volume rendah, lahir hanya dari gestur, saklar
bisu terlihat diingat `free.acak.prefs.v1`); mode presentasi
(fullscreen diprobe + fallback panggung tanpa chrome, hero
raksasa, kontrol ≥56px, Esc/ketuk keluar); ekspor gambar hasil
(canvas offscreen → PNG/JPG nama berkas bermakna, salin gambar
di belakang probe `ClipboardItem`, salin teks ramah WhatsApp,
salinan jujur unduhan iOS). Shell kategori: "Acak, Permainan &
Kreator Sosial", slug `acak-permainan-kreator`, gradien
`#db2777 → #f59e0b`, CATEGORY_INTROS + CATEGORY_SEO_TITLES
spec §3.C (halaman kategori lahir ACAK-2 bersama tool pertama).
Tanpa tool baru sprint ini — fondasi dibuktikan tes Node +
harness smoke internal, bukan halaman setengah jadi.
Aritmetika akhir sprint: 222/17/240/241, census 723.

## Sprint ACAK-2 — spin-wheel + acak-nama (pasangan guru/kelas)

Pasangan panggung pembuka membuktikan fondasi ACAK-1.
`spin-wheel` (spec §2.1): roda canvas besar segmen sama besar
berwarna palet kategori, nama radial terbaca, panel daftar
(tempel banyak baris/kolom spreadsheet, tambah/hapus per
baris, acak urutan segmen); PUTAR ≥56px roda berputar 4–7
detik ease-out kubik, jarum bergetar + tick melambat, berhenti
tepat di pemenang yang **sudah ditarik CSPRNG sebelum roda
bergerak** (jitter hanya di dalam segmen); pemenang hero +
konfeti + fanfare; unduh kartu pemenang PNG primer ≥52px,
salin teks, hapus pemenang & putar lagi (eliminasi), riwayat
sesi; mode presentasi fullscreen proyektor; simpan daftar
lokal `free.spin-wheel.v1` dinyatakan. Mobile: roda selebar
layar, flick memutar, ketuk saat berputar melewati animasi
tanpa mengubah hasil. Kejujuran: <2 entri putar nonaktif
berpesan, duplikat diperingatkan peluang berlipat + tombol
hapus duplikat, maks. 100 segmen berlabel arahkan acak-nama,
nama panjang elipsis di segmen utuh di hero, disclaimer undian
terlihat, peluang berbobot diarahkan `random-picker`.
`acak-nama` (spec §2.2, satu slug dua mode delta D-3.4): area
tempel daftar chip dapat dihapus per chip; mode Pilih KOCOK
≥56px animasi slot melambat ke pemenang hero, jumlah pemenang
1–N tanpa pengulangan, pemenang dapat dikeluarkan; mode Bagi
Kelompok (anchor `#bagi-kelompok`) stepper jumlah/ukuran
kelompok, animasi kartu terbang stagger ke kolom kelompok,
grid berwarna + jumlah anggota, selisih ukuran ≤1 dinyatakan
dan terbukti (32/5 = 7,7,6,6,6), Kocok Ulang satu ketuk; salin
format WhatsApp + unduh gambar hasil ≥52px; presentasi;
simpan daftar lokal. Registry spec §2.1/§2.2 (seoTitle/H1/meta,
keywords = tags identik, FAQ 5, H2+FAQ per mode acak-nama),
glyph + gradien `#db2777 → #f97316` / `#e11d48 → #f59e0b`
ter-audit, entri CROSS_LINKS antar-saudara + `random-picker`
(tanpa tautan mati; tautan ke tool belum lahir menyusul sprint
pemiliknya).
Aritmetika: 224/18/243/244, census 732.

## Sprint ACAK-3 — dadu-koin-kartu + truth-or-dare (dataset ≥300)

`dadu-koin-kartu` (spec §2.5, satu slug tiga mode delta
D-3.4): meja permainan satu layar tab mode besar; Dadu 1–6 d6
visual besar berguling CSS 3D/canvas berhenti pada wajah hasil
CSPRNG, total hero, riwayat sesi; Koin 3D berputar mendarat
Kepala/Ekor hero, hitungan sesi berlabel frekuensi observasi
(bukan bukti/prediksi); Kartu 52 remi digambar vektor sendiri
(bukan aset berhak cipta), KOCOK riffle, ketuk tumpukan ambil
kartu teratas flip, kartu terambil berjejer, sisa terhitung,
kembalikan & kocok ulang, opsi 2 Joker, tumpukan habis keadaan
jelas; salin teks + unduh gambar hasil ≥52px tiap mode;
seluruh permukaan meja dapat diketuk + tombol ≥56px tetap ada;
tanpa devicemotion v1 (delta D-10); batas `random-picker`
(d4–d100/audit) dinyatakan + ditautkan. Dataset dulu untuk
`truth-or-dare` (delta D-6): ≥300 kartu orisinal Truth/Dare ×
Keluarga/Teman (target ≥75 per sel), pagar kurasi §2.6
tertulis, provenans + checklist kurasi tercatat di repo siap
review Aris, tes skema + kata terlarang + jumlah per sel +
tanpa duplikat. Tool (spec §2.6): dua tumpukan TRUTH/DARE
≥64px, ketuk flip 3D tipografi besar, saklar tingkat
Keluarga/Teman terlihat sebelum bermain, Lewati tanpa hukuman
visual, Kartu Berikutnya ≥56px, swipe beralternatif tombol;
mode giliran nama pemain hero (daftar nama bersama ACAK-1);
pertanyaan kustom lokal berlabel "kartu buatanmu"; permutasi
CSPRNG tanpa ulang sesi sampai habis dinyatakan + kocok ulang;
salin teks + unduh kartu gambar ≥52px; presentasi ice-breaking;
tanpa input jawaban dinyatakan. Registry spec §2.5/§2.6, glyph
+ gradien `#dc2626 → #b45309` / `#a21caf → #db2777`, CROSS_LINKS
random-picker/bracket/bingo/spin-wheel sejauh toolnya lahir.
Aritmetika: 226/18/245/246, census 738.

## Sprint ACAK-4 — bingo-generator + bracket-turnamen

`bingo-generator` (spec §2.4): dua wajah satu workspace; Buat
kartu mode Angka 75 (5×5 B-I-N-G-O tengah bebas, rentang kolom
klasik sampling CSPRNG tanpa pengulangan) atau Kata Kustom
(tempel kata pelajaran) → pratinjau lembar hidup, stepper
jumlah kartu, tiap kartu **dijamin unik ter-hash** dinyatakan
sebagai jaminan diperiksa, unduh lembar cetak PNG resolusi
cetak + PDF multi-halaman pdf-lib lazy primer ≥52px, mode
hemat tinta hitam-putih berlabel; Main papan pemanggil 1–75,
PANGGIL ≥56px animasi bola + nomor hero, urutan panggilan
permutasi CSPRNG penuh ditarik di awal (tanpa pengulangan
konstruksi), riwayat panggilan, ketuk nomor koreksi manual,
kartu digital pemain diketuk menandai sel ≥44px, deteksi
menang garis/penuh + konfeti, nomor habis keadaan akhir +
permainan baru, presentasi pemanggil kelas. Kejujuran: kata
kustom <24 unik pesan menyebut kekurangan persis, duplikat
ditandai, disclaimer bukan bingo berhadiah. `bracket-turnamen`
(spec §2.3, v1 eliminasi tunggal 2–64 delta D-3.5): tempel
peserta (daftar nama bersama) → bracket kolom babak
(Perempat Final → Semifinal → Final → Juara) garis penghubung
SVG, bye berlabel jelas untuk bukan pangkat dua; seeding
manual seret tukar posisi beralternatif tombol naik/turun atau
acak CSPRNG satu ketuk; ketuk kartu menyatakan menang animasi
meluncur babak berikut atau stepper skor pemenang maju
otomatis, Urungkan selalu ada, seri ditolak berpesan; juara
hero + konfeti; unduh gambar bracket PNG lebar dari model
canvas (bukan screenshot DOM) ≥52px, salin ringkasan WhatsApp,
presentasi; keadaan tersimpan lokal `free.bracket-turnamen.v1`
dinyatakan + dapat dihapus, ubah peserta sesudah ada hasil
memperingatkan reset babak terkait. Mobile bracket geser
horizontal snap + indikator babak beralternatif daftar
pertandingan per babak, kartu ≥48px, stepper ≥44px. Registry
spec §2.4/§2.3, glyph + gradien `#c026d3 → #f59e0b` /
`#be185d → #ea580c`, CROSS_LINKS spin-wheel/acak-nama/
truth-or-dare/dadu-koin-kartu.
Aritmetika: 228/18/247/248, census 744.

## Sprint ACAK-5 — og-image-generator + kode-ke-gambar (refactor token)

Probe font dulu (delta D-3.6/U3): pilih maksimal satu font
display OFL, verifikasi lisensi sumber resmi, subset woff2
latin + tanda baca Indonesia, ukur ≤60 KB — gagal/melebihi =
Inter tebal saja, keputusan + angka probe tercatat; teks
lisensi OFL Inter + JetBrains Mono diverifikasi/dicatat di
repo sebelum diklaim. `og-image-generator` (spec §2.7): editor
kanvas WYSIWYG ketuk teks sunting di tempat, seret elemen
judul/subjudul/logo garis bantu snap beralternatif nudge,
chip template gradien/pola geometris/foto latar pengguna,
chip ukuran 1200×630 / 1080×1080 / 1080×1920 / 1600×900 +
panduan zona aman dapat dinyalakan, auto-fit teks berhenti di
minimum terbaca berperingatan + slider penimpa, font self-host
FontFace + `document.fonts.ready` sebelum ekspor, warna +
palet, panel salin meta tag `og:`/`twitter:`, pratinjau kartu
mockup konteks WhatsApp/X, unduh PNG/JPG ≥52px tanpa
watermark; logo/latar lokal maks. 20 MB berlabel sebelum
proses, canvas tak pernah tainted (nol origin eksternal),
platform dapat memotong ulang dinyatakan. Refactor token
(delta D-7): `highlight.ts` difaktorkan fungsi token murni
dites Node, renderer HTML existing output identik
byte-per-byte fixture json/go/ts/xml/sql/yaml/toml sebagai
gerbang sebelum canvas; bahasa tambahan python/php/java/bash
hanya dengan fixture per bahasa. `kode-ke-gambar` (spec §2.8):
editor + gambar hasil hidup berjendela titik macOS judul berkas
dapat disunting, chip tema, slider padding/radius/ukuran font
≥44px, saklar nomor baris, pilihan bahasa deteksi sederhana +
penimpa manual (tak dikenal polos berlabel), latar gradien
palet situs, seret tepi lebar snap, unduh PNG skala 2×
dinyatakan ≥52px, salin gambar probe `ClipboardItem`; batas
200 baris/120 kolom berlabel menyebut baris terpanjang, tidak
memotong diam-diam; mobile pratinjau lengket + tempel clipboard
alur utama tombol tempel disediakan; tokenizer ringan bukan
parser dinyatakan. Registry spec §2.7/§2.8, glyph + gradien
`#db2777 → #2563eb` / `#7c2d12 → #db2777`, CROSS_LINKS
screenshot-mockup/qr-code-generator + tool developer.
Aritmetika: 230/18/249/250, census 750.

## Sprint ACAK-6 — meme-generator + mockup-postingan (watermark permanen)

`meme-generator` (spec §2.9): unggah/tempel gambar lokal →
kanvas edit langsung teks atas/bawah contoh diketuk sunting di
tempat, seret teks area sentuh ≥44px, cubit/slider ukuran
setara, slider ketebalan outline `strokeText`+`fillText`, font
display OFL ACAK-5 + Inter FontFace sebelum ekspor, kotak teks
bebas, stiker bentuk/teks digambar sendiri, chip rasio
asli/1:1/4:5/9:16 panduan potong, unduh PNG/JPG ≥52px tanpa
watermark, salin gambar bila didukung; tanpa gambar keadaan
awal mengundang unggah/tempel, gambar besar batas berlabel +
penurunan skala dinyatakan, teks keluar kanvas dijepit
terlihat; **tanpa pustaka template meme terkenal** dinyatakan
di UI sebagai pilihan lisensi (delta D-10). `mockup-postingan`
(spec §2.10, anti-penipuan mengikat): bingkai generik digambar
sendiri tanpa logo platform/lencana terverifikasi, pil
"MOCKUP" pada bingkai, **watermark "MOCKUP — contoh tampilan"
terbakar permanen ke berkas hasil** (delta D-3.3) dan pratinjau
selalu persis hasil ekspor — tidak ada keadaan bersih; ketuk
nama/handle/teks/angka sunting di tempat, foto/avatar lokal
atau avatar inisial, identitas bawaan fiktif `@namakamu`, chip
terang/gelap + rasio 1:1/4:5/9:16, pernyataan tujuan terlihat
di workspace, teks panjang dijepit berperingatan, unduh PNG
≥52px; kata "fake/palsu" tidak di title/keywords. Bukti
watermark pada berkas ekspor yang benar-benar diunduh smoke.
Registry spec §2.9/§2.10, glyph + gradien `#f97316 → #a21caf`
/ `#9d174d → #f97316`, CROSS_LINKS og-image/kode-ke-gambar/
screenshot-mockup.
Aritmetika: 232/18/251/252, census 756.

## Sprint ACAK-7 — Integrasi akhir Fase 5

FAQ 5 × 10 tool lengkap tampil = schema = registry (audit
programatik), audit gradien 10 pasangan per-tool + kategori
nol tabrakan dua arah terhadap categories.ts akhir, glyph
10/10 unik, keywords = tags identik 10/10, internal linking
menyeluruh (antar-saudara spec §2 + tautan tertunda sprint
awal + **tautan balik** `random-picker` →
spin-wheel/acak-nama/dadu-koin-kartu dengan kalimat pembeda
§4.A dua arah, `screenshot-mockup` →
og-image-generator/mockup-postingan, `qr-code-generator` →
og-image-generator — satu entri CROSS_LINKS per halaman lama),
halaman kategori tepat 10 kartu + beranda/katalog,
sitemap/llms.txt terverifikasi dari registry (232 tool + seksi
Acak, Permainan & Kreator Sosial), asersi nol tautan mati
seluruh dist, pencarian dua jalur posisi 0 kueri representatif
10 tool, census 756 + regresi + aritmetika akhir
232/18/251/252 dari dist, 0 request eksternal + CSP diff nol +
chunk lazy terukur (dataset/font/pdf-lib hanya halaman
pemakai) + beranda/katalog 0 chunk kategori & 0 wasm baru,
smoke keadilan ulang (hasil sama animasi penuh/dilewati/
reduced-motion stub byte, grep `Math.random` jalur hasil nol
di luar daftar putih visual, 0 AudioContext sebelum gestur),
bukti ekspor ulang (gambar pemenang/bracket/OG/kode/meme/
mockup terbaca, watermark mockup hadir di berkas, font hasil
font terpilih bukan fallback), screenshot review 10 tool
keadaan berinteraksi + keadaan jujur desktop + mobile,
adendum delta doc (status UNVERIFIED U1–U7 akhir, angka probe
font + jumlah dataset per sel tercatat). Milestone siap push +
deploy — eksekusi hanya atas persetujuan Aris (approval card),
bukan bagian sprint ini; verifikasi header respons live
sesudah deploy milestone.

**ACAK-7 selesai lokal 14 Desember 2026:** integrasi akhir
terverifikasi (audit gabungan `tests/acak-acak7.test.mjs` +
smoke `tests/acak-acak7-smoke.mjs`, adendum UNVERIFIED
U1–U7 di docs/plans/17-acak-permainan-kreator.md, todo
54/54). Fase 5 siap milestone push + deploy atas persetujuan
Aris; belum di-push/deploy. Fase 4 milestone juga masih
menunggu (sync base 82ea8f0) — milestone berikutnya membawa
Fase 4 + 5 bila Aris menggabung.
