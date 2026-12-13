# Catatan kurasi nama bayi Islami (delta D-9) — ISL-8

Status per Sprint ISL-8 (2026-12-13): **308 entri terkumpul
dan dibekukan** di `src/data/nama-bayi.json` — 150 laki-laki
+ 150 perempuan + 8 uniseks yang dicatat eksplisit (uniseks
tidak dipakai menggelembungkan hitungan L/P). Gerbang minimum
300 bersumber per nama seimbang L/P **tercapai**, tanpa
scraping incumbent nama bayi dan tanpa entri tanpa sumber.
Status lama ISL-1 (0 entri) superseded oleh catatan ini.

## Sumber yang dibuka langsung 2026-12-13

- Wiktionary, Appendix:Arabic given names
  (https://en.wiktionary.org/wiki/Appendix:Arabic_given_names)
  — nama Arab, gender, glosa Inggris.
- OpenArabic, Arabic girl names
  (https://openarabic.org/arabic-girl-names/, 160 nama) dan
  Arabic boy names (https://openarabic.org/arabic-boy-names/,
  166 nama) — indeks yang mengaitkan sumber Wiktionary per
  nama; hanya baris bersumber Wiktionary yang diambil, baris
  yang hanya bersumber Behind the Name dikeluarkan.
- Tiap entri mencatat `sumber {nama, url, dicekPada}` sendiri;
  arti bahasa Indonesia ditulis ulang dari glosa, pilihan
  nama dikurasi (nama bermakna negatif/terlarang, ejaan Arab
  meragukan, dan glosa tak pasti dikeluarkan, mis. Abbas,
  Muawiyah, Hind, Syaima).

## Keputusan lisensi (sadar, delta D-9)

Glosa diturunkan dari Wiktionary yang berlisensi
**CC BY-SA 4.0**; karena itu dataset turunan ini dilabeli
**CC BY-SA 4.0** secara eksplisit di berkas dataset
(`meta.lisensi` + `meta.atribusi`) dan di UI tool, dengan
atribusi kepada kontributor Wiktionary dan indeks OpenArabic.

## Skema entri (mengikat, delta D-9)

`nama, arab, gender (L/P/unisex), arti, asalBahasa, tema[],
varianEjaan[], sumber {nama, url/edisi, dicekPada}`

- Nama Latin ejaan Indonesia lazim; Arab hadir per entri.
- Asal terkendali: Arab, Persia, Turki, Ibrani, Aram, Yunani
  (nama Nabi bentuk Arab dicatat asal bahasanya apa adanya).
- Freeze berasersi di `tests/islami-isl8.test.mjs`: jumlah,
  keseimbangan, skema, sumber hadir + bentuk URL, duplikat
  nama+gender, Arab hadir, tema/asal terkendali, hash SHA-256
  kanon entri = `meta.hashSha256`.
- Dataset dimuat sebagai chunk lazy terpisah (dynamic import),
  ukurannya diukur dari dist di tes yang sama.
- Jumlah dinyatakan di halaman, bukan klaim terlengkap; arti
  glosa kamus bukan jaminan sifat, ejaan varian dinyatakan,
  pengguna diarahkan cek ke ahli bahasa. Arti/ejaan per nama
  di luar glosa sumber tetap UNVERIFIED.
