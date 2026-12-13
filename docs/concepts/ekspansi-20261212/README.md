# Ekspansi free-toolkits — Indeks Konsep (12 Desember 2026)

Perintah Aris: *"buat semua konsep, dan pastikan semuanya SEO friendly, dan
tidak hanya form, tapi juga harus interaktif, UX yang cerdas."*

Sumber: riset `~/workspace/research_notes/ide-tools-baru-20261212/report.md`
(±55 ide). Dokumen ini memetakan **seluruh** ide yang lolos saringan riset ke
enam spec konsep. Ide yang ditolak riset (§5 laporan: downloader sosmed, AI
writing/chat-PDF server, cek ongkir/emas/kurs live, generator QRIS, cek
NIK/Samsat asli, fake-chat tanpa penanda, credit-card generator, imgly/RMBG,
DuckDB-WASM, varian format massal tipis) **tetap ditolak** — dicatat sekali
di spec terkait, tidak dikonsep ulang. Status: **konsep saja** — tidak ada
yang dibangun, di-push, atau di-deploy dari paket ini.

## Peta konsep

Penomoran: kategori konsep 13–17 melanjutkan penomoran rencana 1–12 (situs
live 13 kategori termasuk kategori hash monumen; nomor konsep ≠ jumlah
kategori live). Tool yang muncul di dua tempat riset diberi **satu rumah
utama**; spec lain hanya merujuk silang.

| Spec | Isi | Tool |
|---|---|---|
| [kategori-13-karier-administrasi](../kategori-13-karier-administrasi/spec.md) | K1 Karier & Administrasi Indonesia (`karier-administrasi-indonesia`, gradien `#0284c7 → #0f766e`) | 10 |
| [kategori-14-kalkulator-gaji-pajak-umkm](../kategori-14-kalkulator-gaji-pajak-umkm/spec.md) | K2 Kalkulator Gaji, Pajak & UMKM (`kalkulator-gaji-pajak-umkm`, `#15803d → #a16207`) | 13 |
| [kategori-15-islami-budaya](../kategori-15-islami-budaya/spec.md) | K3 Islami & Budaya (`islami-budaya`, `#047857 → #b45309`) | 10 |
| [kategori-16-tes-perangkat-ketik](../kategori-16-tes-perangkat-ketik/spec.md) | K4 Tes Perangkat & Ketik (`tes-perangkat-ketik`, `#0891b2 → #7c3aed`) | 10 |
| [kategori-17-acak-permainan-kreator](../kategori-17-acak-permainan-kreator/spec.md) | K5 Acak, Permainan & Kreator Sosial (`acak-permainan-kreator`, `#db2777 → #f59e0b`) | 10 |
| [tambahan-kategori-lama](../tambahan-kategori-lama/spec.md) | Tambahan kategori existing (Gambar +5, PDF +9, Developer +4, Desain +2, Teks +2, Arsip +2, Audio/Video +5, Matematika +1, AppSec/Kripto/Keuangan +3) + 1 ditunda bergerbang (`transkripsi-audio`) + appendix alternatif tergrade (Pendidikan, Musik, 3D, AI lokal) | 33 + 1 |

Rumah utama tool lintas-spec: `pas-foto`, `kompres-target-kb`,
`tanda-tangan` → Kategori 13; `gaji-bersih`, `slip-gaji`, `kwitansi-umkm`,
`harga-jual-umkm`, `pajak-umkm`, `token-listrik`, `patungan` → Kategori 14;
`og-image-generator`, `kode-ke-gambar`, `meme-generator` → Kategori 17.

## Aritmetika bila semuanya dibangun

Dihitung dari komposisi, bukan ditebak (basis live: 179 tool / 13 kategori /
sitemap 193 loc / build 194 halaman):

- Tool baru dapat dibangun: 53 (kategori baru) + 33 (tambahan) = **86**
- **Total: 265 tool / 18 kategori / sitemap 284 loc / build 285 halaman**
  (sitemap = tool + kategori + beranda; build = sitemap + 404)
- `transkripsi-audio` hanya bila gerbang G1–G4 spec tambahan lolos:
  266 / 18 / 285 / 286.
- Per kategori sendirian: delta +N tool, +1 kategori, +(N+1) sitemap/build.

## Verifikasi koordinator (programatik, 12 Des 2026)

- **Slug:** 87 slug usulan (86 + 1 ditunda) unik, **nol tabrakan** terhadap
  179 slug registry `src/content/tools/*.json`, nol duplikat antar-spec,
  semuanya benar-benar muncul di spec rumahnya.
- **Gradien:** 5 pasangan kategori baru bebas tabrakan (dua arah) terhadap
  203 pasangan terdaftar / 193 unik di `src/lib/categories.ts`, dan saling
  unik. Warna ujung individual sebagian sudah dipakai pasangan lain — yang
  unik pasangannya, dinyatakan di tiap spec.
- **Keywords/tags (fakta kanonis, diverifikasi dari kode):** skema konten
  (`src/content.config.ts`) hanya mendefinisikan `keywords`; 62 entri JSON
  live membawa `tags` yang terbuang dari `t.data`, sehingga palet pencarian
  SiteNav (`t.data.keywords`) tidak melihatnya — tetapi indeks pencarian
  wasm (`scripts/build-search-index.mjs`) membaca JSON mentah dengan
  `keywords ?? tags`. Dua jalur pencarian tidak konsisten hari ini. Semua
  spec mengikat: **isi `keywords` DAN `tags` identik** per tool baru, plus
  keputusan platform di bawah.

## Prasyarat platform bersama (sekali bangun, dipakai semua)

1. **FAQPage JSON-LD + blok FAQ terlihat** — `seo.ts`/ToolLayout hari ini
   hanya SoftwareApplication + Breadcrumb. Semua spec menulis pertanyaan
   FAQ per tool; kemampuan render-nya pekerjaan build pertama ekspansi.
2. **Skema registry `tags`** — tambahkan ke `content.config.ts` agar dua
   jalur pencarian konsisten (atau putuskan satu jalur; lihat keputusan 3).
3. **Audit gradien per-tool** saat build tiap kategori (metode sama dengan
   audit kategori di atas).

## Keputusan pemilik terkonsolidasi (Aris, dapat diarahkan ulang)

Urutan menurut dampak; detail + rekomendasi penuh di spec masing-masing.

1. **Ritme update regulasi Kategori 14** (kunci): review triwulanan
   (PLN/fee/BPJS) + tahunan Jan–Mar (plafon JP) + pemicu publikasi resmi,
   tiap review commit dataset atau catatan "dicek, tidak berubah". Tanpa
   ritme ini grade kategori turun; tanpa komitmen sama sekali, tunda
   kategorinya dan Kategori 15 menggantikan urutan prioritas.
2. **Kebijakan unduhan model belasan MB** (pas foto AI, hapus-background,
   sensor-wajah; ORT+u2netp ±17 MB): rekomendasi v1 tanpa AI untuk pas
   foto; AI hanya opt-in berlabel ukuran + cache, sesudah probe ukuran
   nyata. Transkripsi Whisper tetap ditunda (decoder 30,7 MB > 25 MiB;
   split-assembly keputusan terpisah).
3. **Lisensi copyleft terkelola:** LGPL-3.0 `heic-to`, LGPL LAME di
   mp3-encoder (pola lamejs: berkas terpisah replaceable + notice), EPL
   Graphviz — rekomendasi terima ketiganya dengan syarat di spec tambahan.
4. **Dataset beku bertanggal** pola SKB: syarat seleksi + preset portal
   (Kat. 13), tarif/fee/NPOPTKP (Kat. 14), parameter Kemenag + SK nisab
   BAZNAS (Kat. 15) — sumber resmi saja, tidak pernah menyalin incumbent.
5. **Bentuk multi-mode vs slug terpisah:** `cv-ats` (CV+surat),
   `format-npwp-kk`, `acak-nama`, `dadu-koin-kartu`, weton sebagai mode —
   rekomendasi satu slug + anchor/H2/FAQ per mode; pecah hanya berbasis
   data Search Console.
6. **Dataset kurasi sendiri:** kata typing Indonesia, pertanyaan
   truth-or-dare (≥300 kartu, tanpa dewasa), nama bayi Islami (300–600
   bersumber per nama) — scraping incumbent ditolak.
7. **Watermark mockup permanen** tidak dapat dihapus (Kat. 17) —
   rekomendasi ya, anti-penipuan.
8. **Faraid:** fiqh klasik v1 + catatan KHI; mode KHI penuh v2.
9. **Halaman per kota jadwal sholat ditolak** — satu halaman + `?kota=`
   canonical + chip kota; tanpa 514 varian tipis.

## UNVERIFIED menonjol (register lengkap di tiap spec)

- Volume pencarian **semua** intent — peringkat dari bukti kualitatif.
- Ukuran kirim persis ORT/MediaPipe/mermaid/wawoff2/sql.js/libarchive —
  probe dari dist wajib sebelum build (pelajaran size-gate proyek).
- Angka regulasi 2026 (plafon JP, UU/PP, fee marketplace, tarif PLN,
  NPOPTKP/PKB per daerah, parameter Kemenag dari dokumen Bimas Islam
  langsung) — verifikasi sumber resmi + freeze sebelum angka apa pun tampil.
- Kualitas u2netp rambut/kerudung, akurasi OCR `ind` di scan KTP/ijazah,
  wajah terlewat sensor-wajah, matriks codec WebCodecs + API perangkat
  Safari/Firefox.

## Urutan bangun yang disarankan (bila Aris memerintahkan)

1. Prasyarat platform (FAQPage, skema tags).
2. Kategori 13 (demand × privasi tertinggi; mulai `kompres-target-kb` +
   `pas-foto` v1 tanpa AI).
3. Tambahan gelombang cepat (heic-ke-jpg, ocr-gambar, qris-decoder,
   kalkulator-ipk) + Kategori 16 pembuka (tes-keyboard, typing-test).
4. Kategori 14 bila ritme regulasi disetujui; bila tidak, Kategori 15.
5. Kategori 17 (spin-wheel + acak-nama dulu), sisa tambahan per gelombang
   spec-nya, appendix alternatif terakhir.
