# Evaluasi library: gifuct-js (Wave F quick, GIF Frame Extractor)

Tanggal: 19 Desember 2026. Keputusan: **diadopsi terpin**.

| Aspek | Hasil ukur |
|---|---|
| Paket | `gifuct-js@2.1.2` (exact, tanpa `^`) + dependensi `js-binary-schema-parser@2.0.3` (terkunci package-lock + integrity sha512) |
| Lisensi | MIT keduanya (Matt Way). Teks lisensi disalin ke `public/licenses/gifuct-js-MIT.txt` mengikuti pola gifenc |
| Ukuran | `lib/` gifuct-js 6.930 byte; `lib/` js-binary-schema-parser 10.156 byte (diukur `du -sb` sesudah instal). Chunk dinamis hasil build `dist/_astro/lib.*.js` 6.812 byte (gifuct-js + parser terminify, hanya dimuat saat GIF dibuka) |
| CSP | JS murni, tanpa eval/WASM/jaringan — cocok CSP strict situs, tidak dilonggarkan |
| Mobile | Decode sinkron per berkas; cap berlabel di UI (maks 25 MB, maks 300 frame ditampilkan) demi memori tab |
| Lazy | Diimpor dinamis hanya saat pengguna membuka GIF di halaman tool ini; beranda/katalog nol chunk GIF |
| Bukti fungsi | Tes Node: GIF dibuat dengan gifenc (dependensi lama) 3 frame berdelay, dibaca balik gifuct-js — frame/delay/piksel RGBA cocok; komposit disposal diuji di `tests/gif-frame-extractor.test.mjs` |
| Alternatif ditolak | Decode GIF tulisan sendiri (LZW + interlace + disposal rawan salah), ffmpeg.wasm (32 MB, GPL, sudah ditolak permanen), ImageDecoder WebCodecs (dukungan browser belum merata) |
| gifenc | Sudah dependensi lama (encode Buat GIF/Video ke GIF); dipakai ulang hanya untuk tombol Contoh, diimpor dinamis. Tidak ada kebutuhan library baru selain decoder |

Catatan jujur: delay GIF tersimpan dalam satuan 10 ms; delay 0–1 (0–10 ms) ditampilkan apa adanya dan pratinjau animasi memakai minimum 20 ms agar tidak berputar tak terkendali.
