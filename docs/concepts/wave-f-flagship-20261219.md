# Wave F chunk 1/4 — Flagship (perintah Aris 2026-12-19)

Sumber ide: riset Jellykit `~/workspace/research_notes/jellykit-20261217/report.md`
§8.3/§9.3 (mekanisme saja; implementasi, teks, dan aset orisinal sendiri).
Registry 363 dicek 2026-12-19: ketiga slug belum ada. Tetangga terdekat dan
pembeda: `edit-pdf` = overlay + formulir (bukan anotasi sejati, bukan reader);
`pas-foto` = foto formal ukuran dokumen; `social-image-maker` = ukuran sosmed
+ headline; `twibbon` = frame kampanye tempel; kalkulator matematika existing
= hasil akhir tanpa langkah ajar Bahasa Indonesia.

Probe anotasi (2026-12-19, Node, pdf-lib 1.17.1 + pdfjs-dist 6.5.438 legacy):
Highlight/Underline/Text(sticky)/FreeText/Ink ditulis sebagai objek anotasi
PDF sejati dengan appearance stream buatan sendiri, dibaca balik pdf.js
`getAnnotations()` 5/5 (subtype + Contents + Rect cocok). Nol dependensi baru.

## 1. pdf-reader-annotator (Dokumen & PDF)
Konsep: ruang baca + meja anotasi. Rail kiri = thumbnail halaman + outline;
stage = halaman pdf.js dengan lapisan anotasi SVG yang bisa disentuh;
inspector = Alat / Anotasi / Cari. Alat: Baca, Sorot (Highlight), Garis bawah
(Underline), Catatan tempel (Text), Teks bebas (FreeText), Tinta (Ink coret
bebas sentuh), Hapus. Warna, penulis, undo/redo, daftar anotasi per halaman
(klik = lompat), cari teks lintas halaman, zoom, fullscreen EditorChrome,
bottom toolbar + sheet di mobile (dock EditorChrome + rail alat horizontal).
Ekspor: (a) anotasi sejati — objek /Annot + appearance stream sendiri, bisa
diedit/dihapus pembaca PDF lain; label jujur: tampilan akhir bergantung
pembaca pihak ketiga (sebagian menggambar ulang dari QuadPoints/InkList,
sebagian memakai appearance stream). (b) ratakan (flatten) — coretan dibakar
ke isi halaman, tidak bisa diedit lagi, tampil sama di mana pun.
Anotasi lama di berkas ditampilkan daftarnya (pdf.js) dan dipertahankan.

## 2. foto-profil-frame-caption (Gambar & Grafik)
Konsep: studio foto profil satu karya dominan. Stage kanvas dengan panduan
bentuk (lingkaran/kotak membulat/kotak) persis seperti avatar tampil; seret
untuk geser, cubit/roda/slider untuk zoom, putar/flip. Rail = bentuk + preset
ukuran platform (panduan, berlabel bisa berubah); inspector = Bingkai
(tanpa/cincin/ganda/gradien/putus-putus), Latar (warna/gradien/blur foto),
Caption (teks + subteks, bilah bawah/atas/melengkung tidak — bilah lurus),
Ekspor PNG/JPG/WebP beberapa ukuran. EditorChrome + fullscreen + sheet mobile.

## 3. math-sekolah-suite (Matematika, Statistik & Konversi)
Konsep: papan tulis langkah demi langkah Bahasa Indonesia. Topik sekolah:
faktorisasi prima (pohon faktor), FPB & KPK, pecahan, persamaan linear satu
variabel, persamaan kuadrat (+grafik parabola), persen & perbandingan,
rata-rata/median/modus, faktorial-permutasi-kombinasi (BigInt), barisan
aritmetika & geometri. Langkah terungkap satu-satu (animasi) atau semua;
visual per topik (pohon faktor SVG, garis bilangan, grafik). Mode latihan:
soal acak per topik + cek jawaban. Semua hitung lokal, tanpa library baru.
