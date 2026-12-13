# Plan — Fase 1 Ekspansi: Kategori 13 Karier & Administrasi Indonesia

Spek: docs/concepts/kategori-13-karier-administrasi/spec.md ·
Delta: docs/plans/13-karier-administrasi.md · Todo:
tasks/todo-karier.md

Perintah Aris "kerjakan semua" (86 tool ekspansi); Fase 1 =
prasyarat platform + Kategori 13 (10 tool). Arsitektur (spec
§3): **10/10 JavaScript, nol modul Wasm baru, nol dependensi
baru v1** — segmentasi AI pas foto adalah sprint opsional
sesudah kategori live (keputusan spec §6.1), bukan Fase 1.
Modul bersama `src/lib/karier-pipeline/` dibangun di sprint
pemilik pertamanya: binary-search target-KB
(`kompres-target-kb` + `pas-foto` + `gabung-berkas-lamaran`),
render A4 teks pdf-lib (`cv-ats` + `generator-surat-resmi` +
sampul gabung berkas), dataset wilayah beku (`pembaca-nik` +
`format-npwp-kk`). Dependensi existing dipakai ulang: pdf-lib,
pdfjs-dist, jsbarcode, papaparse, fflate.

Aturan mengikat semua sprint: 100% client-side, zero-upload,
zero backend; **tidak ada klaim penerimaan instansi, tidak ada
cek database pemerintah (format saja, dilabeli), bukan TTE
tersertifikasi**; dataset berubah selalu bertanggal +
bersumber resmi + bisa diedit manual; ATURAN PEMILIK 1 —
interaktif & animatif per konsep spec §2, form statis = gagal
DoD; ATURAN PEMILIK 2 — mobile UX dirancang (sentuh ≥44px
termasuk chip, ekspor primer ≥52px, gesture beralternatif
non-gesture, tanpa hover, audit 390px 0 meluber termasuk
keadaan terisi = lantai); screenshot desktop + mobile keadaan
terisi diperiksa mata sebelum commit; FAQ tampil = FAQ schema
persis; keywords = tags identik per tool baru; CSP/`_headers`
tanpa perubahan; beranda & katalog 0-Wasm dan 0 chunk kategori
ini; commit lokal Bahasa Indonesia per unit terverifikasi,
push + deploy per milestone atas persetujuan Aris.

Basis hitungan (terverifikasi 2026-12-12): 179 tool / 13
kategori / sitemap 193 loc / build 194 halaman. Target akhir
Fase 1: **189 tool, 14 kategori, sitemap 204 loc (189 + 14 +
1), build 205 halaman (204 + 404)**. Sprint 0 tidak mengubah
aritmetika. Census responsive basis 582 cek pada 194 halaman
build — dihitung ulang dari keluaran audit tiap sprint, bukan
diasumsikan.

## Sprint 0 — Prasyarat platform + perencanaan

Delta P-1 FAQPage + blok FAQ dan Delta P-2 skema `tags`
(docs/plans/13-karier-administrasi.md). Bukti wajib: tool tanpa
FAQ keluaran SEO tidak berubah; kueri tag-only "rasio aspek"
ketemu di palet DAN wasm (sebelum fix palet 0 hasil); screenshot
blok FAQ desktop + mobile dari deklarasi sementara yang dicabut
sebelum commit (tidak mengarang FAQ tool existing).

## Sprint KAR-1 — Fondasi bersama + shell kategori

`src/lib/karier-pipeline/`: target-KB (binary-search kualitas
JPEG/WebP + penurunan dimensi bertahap, fungsi murni
terfixture) dan render A4 teks pdf-lib (model blok teks,
paginasi, font standar). Shell kategori: nama "Karier &
Administrasi Indonesia", slug `karier-administrasi-indonesia`,
gradien `#0284c7 → #0f766e`, CATEGORY_INTROS 2 paragraf pola
existing. Belum ada tool baru — kategori tampil saat tool
pertama KAR-2 mendarat (shell tidak dirender kosong ke
produksi lokal tanpa tool; bila registry kategori mengharuskan
tool, shell digabung ke KAR-2 dan dicatat di todo).

## Sprint KAR-2 — Pasangan portal: pas-foto + kompres-target-kb

Demand terkuat + workflow pembuka (spec §2.1–2.2). Pas foto v1
tanpa AI: panggung bingkai hidup, panduan oval, chip ukuran/
latar, flood-fill + slider toleransi berpratinjau tepi, lembar
cetak 4R/A4, ekspor target-KB memakai fondasi KAR-1. Kompres
target-KB: meter jendela hidup, chip preset portal bertanggal
(SSCASN 80–200 KB terverifikasi riset; preset lain hanya bila
sumber resmi dicek saat freeze — U-6), batch + ZIP, peringatan
keterbacaan. Registry 2 tool (keywords = tags, FAQ spec §2),
glyph + gradien per-tool ter-audit, internal link pasangan
portal + image-compressor/image-cropper.

## Sprint KAR-3 — cv-ats

Satu slug dua tab CV | Surat Lamaran (spec §2.3). Pratinjau A4
hidup, kartu pengalaman seret + alternatif naik/turun, cek
format & kata kunci berlabel jujur (bukan "skor lolos ATS"),
PDF teks asli + tombol uji ekstrak teks, draf lokal
`free.*.v1` dapat dihapus. DOCX ditunda (U-8).

## Sprint KAR-4 — generator-surat-resmi + tanda-tangan

Surat resmi (spec §2.4): galeri template kartu hidup, formulir
adaptif per jenis, kop/nomor/lampiran, kotak meterai, impor PNG
tanda tangan lokal, PDF teks fondasi KAR-1. Tanda tangan
(spec §2.5): tiga mode Gambar/Ketik/Foto, goresan
kecepatan-variabel tulisan tangan, pratinjau di dokumen contoh,
PNG transparan. Gerbang: lisensi font tulisan tangan
terverifikasi berkasnya sebelum mode Ketik dibangun (U-3);
label bukan TTE tersertifikasi di UI + meta.

## Sprint KAR-5 — gabung-berkas-lamaran + checklist-dokumen-seleksi

Meja susun visual (spec §2.6): kartu thumbnail berlabel jenis,
seret + naik/turun, sampul + daftar isi bernomor halaman hidup,
gambar jadi halaman A4, kompres target MB. Checklist (spec
§2.9) hub workflow: chip seleksi, cincin progres, tombol aksi
ke tool pembuat, tenggat + ekspor .ics. Gerbang dataset:
syarat seleksi dibekukan bertanggal dari pengumuman resmi
(U-6) — seleksi yang sumber resminya tidak terverifikasi saat
freeze tidak dimuat sebagai dataset, hanya daftar generik
lamaran kerja yang bisa disunting.

## Sprint KAR-6 — pembaca-nik + format-npwp-kk

Pita segmen digit hidup (spec §2.7–2.8), aturan +40 perempuan,
validasi format per segmen, nol penyimpanan NIK. Gerbang:
sumber + lisensi + ukuran dataset kode wilayah diputuskan dan
dibekukan bertanggal sebelum build (U-4, lazy per halaman);
format NPWP 16 digit diverifikasi dari djp.go.id (U-5) —
digit pemeriksa hanya bila rumus resmi terverifikasi.

## Sprint KAR-7 — label-pengiriman

Label thermal 100×150 + A4 4-up (spec §2.10): pratinjau ukuran
sebenarnya, barcode resi Code128 jsbarcode menggambar ulang
hidup, batch CSV papaparse + pemetaan kolom, profil pengirim
lokal, PDF presisi mm pdf-lib, print stylesheet. Label bukan
label resmi ekspedisi; alamat pembeli tidak pernah diunggah.

## Sprint KAR-8 — Integrasi akhir Fase 1

FAQ 10 tool lengkap (schema = tampil), audit gradien 10
pasangan per-tool programatik, internal linking menyeluruh
(antar-saudara + pasangan existing berkalimat pembeda),
halaman kategori + kartu beranda/katalog, llms.txt/sitemap
otomatis terverifikasi dari registry, census + regresi +
aritmetika akhir 189/14/204/205 dari dist, screenshot review
10 tool keadaan terisi desktop + mobile, adendum delta doc.
Milestone siap push + deploy — eksekusi hanya atas persetujuan
Aris (approval card), bukan bagian sprint ini.
