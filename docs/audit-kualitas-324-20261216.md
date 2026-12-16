# Audit Kualitas Menyeluruh 324 Tool — 2026-12-16

Perintah Aris 2026-12-16 17:47 WIB: "Audit kualitas menyeluruh 324 tool, cari yang lemah".
Audit saja, tanpa perbaikan — laporan untuk keputusan Aris.
Basis: repo HEAD `911b78a`, live arc.ai.id 324 tool / 19 kategori / sitemap 344 / build 346.
Metode: sensus statik 346 halaman dist + 324 JSON registry, suite tes penuh dijalankan,
sampel CDP mobile 390×844 stratified 37 tool (tertua+terbaru tiap kategori), analisis bundle dist.
Angka rendered = sampel; angka statik = sensus penuh, kecuali dinyatakan lain.

## Ringkasan eksekutif

Tidak ada yang rusak memalukan di permukaan: nol dead link internal praktis, nol duplikat eksak,
nol dataset kedaluwarsa, nol tool mengklaim fitur tak terimplementasi, meta/canonical/OG/JSON-LD
lengkap dan angka dinamis benar (324), target sentuh 99,6% ≥44px, overflow 0.
Kelemahan nyata terkonsentrasi di lima tempat:

1. **Suite tes tidak hijau** — 101/2.401 fail, semuanya aritmetika registry/dist basi masa sprint.
   Logika tool bersih, tapi sinyal regresi tenggelam.
2. **Dark mode kontras tombol rusak** — 18/37 tool sampel punya tombol <4,5:1, banyak ≈1,01–1,10:1
   (teks nyaris putih di latar putih hardcoded). Ini cacat terlihat pengguna.
3. **Beban awal halaman berat** — median tool 246 KiB gzip initial, 63%-nya CSS agregat
   render-blocking (1.106 KiB raw di setiap halaman tool) + katalog JSON 181 KiB inline
   di 345/346 halaman yang tak bisa di-cache. Beranda halaman terberat: 1.885 KiB HTML.
4. **Konten bimodal** — 179/324 tool (55%) tanpa FAQ dan seoTitle (beda generasi);
   median editorial kategori Gambar & Grafik hanya 207 karakter vs Tes Perangkat 4.262 (~20×).
   FAQ lab 86% boilerplate template yang sama di 59 misi.
5. **Chrome halaman memakan viewport** — workspace mulai median y=494/844 (58% viewport pertama
   habis header/chip/breadcrumb/H1/pill); primary action di viewport pertama hanya 6/37 tool.

Ditambah risiko terjadwal: tiga dataset jatuh tempo serentak 2027-01-01 (PLN, KPR-LTV, zakat;
16 hari) + SNPMB 2027-01-12; modul `dev-openapi.wasm` 96,4% batas file Cloudflare 25 MiB.

## Temuan per dimensi

### 1. Kebenaran fungsi + kejujuran batas
- Suite penuh `node --test tests/*.test.mjs`: 148 file, **2.401 tes, 2.300 pass, 101 fail**.
  Ke-101 fail satu kelas: total hardcoded masa sprint (mis. aktual `324 !== 292`), nol fail logika.
- Per keluarga hijau: lab engine 100/100, comp-core wasm Go 37/37, TinyGo/img/search payung hijau,
  JS pipeline hijau di luar kelas aritmetika basi.
- Spot-check independen cocok: zakat maal, token PLN, subnet, baseConvert, weekday.
  Artefak kecil: zakat fitrah preset Rp50.000 menghasilkan Rp50.001/jiwa (+Rp1/jiwa).
- Kejujuran copy bersih: 1 TODO (umpan misi lab disengaja), 0 FIXME, frasa fitur-belum-ada 0/324 JSON,
  batas dinyatakan terbuka (sqlite-viewer, bracket-turnamen); transkripsi-audio tak diklaim.
- Ukuran wasm: `dev-openapi` 25.274.003 B = **96,4% batas 25 MiB/file** (sisa ~0,9 MB),
  `pdf-core` 21,0 MB. Pertumbuhan kecil bisa menggagalkan deploy.

### 2. Interactive-first + mobile UX (sampel 37 tool)
Kuat: target sentuh hanya 6/1.528 kontrol <44px (0,4%); overflow 0/40 halaman; bukan bare form
kecuali sha256-hash (median 25 tombol); raw `<pre>` terlihat 1/37; hover-dependence ~nol;
dead space maks 54px seragam.
Lemah template-wide:
- Workspace mulai median **y=494/844**; hanya ~35% workspace terlihat di viewport pertama.
- Primary action di viewport pertama **6/37** (median y=1.594; caveat heuristik tombol-terbesar).
  PUTAR spin-wheel y=1.142, "Mulai" lab y≈1.100; 2 primary tertutup zona bottom-nav saat scroll 0
  (sha256-hash, patungan).
- Placeholder search terpotong "Cari toc…"; breadcrumb link 17px di 38/40 halaman;
  aria-live hanya 157/324 halaman tool.

### 3. SEO/meta/tautan
Bersih: title/meta 0 hilang 0 duplikat (344 halaman), meta 316/324 di 120–160 char,
canonical 344/344 tepat, OG/Twitter lengkap konsisten, H1 tepat 1 di 344/344,
JSON-LD 0 invalid, **angka dinamis PASS total** (beranda/llms.txt/kategori/sitemap semua 324/344 cocok),
dead link praktis nol (1 target meragukan `/404` canonical-nya sendiri, status live UNVERIFIED).
Lemah:
- Cross-link timpang: indegree 0 untuk **60 tool (18,5%)**, ≤2 untuk 107 (33%),
  sementara 8 misi lab menerima 58 link masing-masing — pola first-N kategori.
  Bukan orphan sejati (beranda menautkan 324/324).
- 5 judul double-brand "… | free-toolkits | free-toolkits"; 87 judul >70 char;
  1 meta berisi `<`/`>` mentah (`lab-xss-konteks`); offers JSON-LD tanpa `priceCurrency` ×324;
  HowTo schema 0 padahal 317 howTo tampil; og:image identik 344/344;
  `lab-spike` ter-deploy orphan noindex tanpa canonical/inbound.

### 4. Performa/bundle
- dist 253,7 MiB: wasm 103,4 MiB (20 file), HTML 100,5 MiB (median 293 KiB/halaman), JS 34,7 MiB,
  CSS 1,08 MiB dalam 2 file saja.
- Initial load gzip: beranda 250 KiB, lab median 368, tool median 246, kategori median 136.
  325/346 halaman >1 MiB raw initial. Terburuk non-lab: label-pengiriman 436 KiB gzip.
- **CSS agregat**: `_slug_.css` 732 KiB (scoped style 105 komponen) + `SeoHead.css` 374 KiB
  = 1.106 KiB raw / 155 gz render-blocking di setiap halaman tool (~63% median gzip initial).
- **Katalog JSON 181 KiB raw / 44 gz inline byte-identik di 345/346 halaman** — tak ter-cache,
  diunduh ulang tiap navigasi.
- Beranda HTML 1.885 KiB: 326 blok `<style>` inline per-kartu (763 KiB) + katalog + CSS eksternal.
- Lab: chunk misi 508 KiB memuat seluruh 59 misi di tiap halaman misi; boot menarik
  lab-worker 335 KiB + sqlite3 wasm 888 KiB sebelum interaksi → first load sejati ≈3,1 MiB raw / ~880 gz.
- Mega-wasm saat aksi: dev-openapi 24,1 MiB (gz 5,46), pdf-core 20,1 (5,11), ORT 14,2 (3,63),
  dev-schema 11,0, sec-core 9,2, comp-core 8,3 — lazy, tapi biaya unduh pengguna nyata.
- `_headers`: immutable 1 tahun hanya /wasm/, /pdfjs/, /heic/, /tesseract/, /ort/, /models/;
  **tidak ada aturan untuk hashed `/_astro/*`**, /sqlite/, /libarchive/, /wawoff2/, /fonts/.
  Immutable juga menutupi nama tak-terhash (MediaInfoModule.wasm, zxing, tesseract core, pdf.js)
  — update in-place bisa lengket sampai setahun.
- Kuat terverifikasi: nol wasm di HTML initial mana pun; beranda/kategori nol chunk lab;
  engine dynamic-import/Worker saat aksi; 243 lazy chunk; nol duplikat eksak >10 KiB;
  gambar total 0,20 MiB, font 221 KiB woff2/swap.
- Caveat: `search.wasm` (210 KiB) di-idle-preload ~1,5 dtk sesudah load di semua halaman —
  "zero wasm" berlaku initial load, bukan per sesi. `sha256-hash.wasm` dirujuk nol file.

### 5. Kesegaran dataset
24 `src/data/*.json` + checklist/portal/CVE terinventaris. **Nol kedaluwarsa** per 2026-12-16.
Jatuh tempo dekat: **2027-01-01 serentak** id-pln, id-kpr-ltv, zakat-params (16 hari);
SNPMB 2027-01-12 (27 hari); id-payroll 2027-03-01 (75 hari); marketplace-fee 2027-03-13 (87 hari);
enam dataset 2027-12-13. id-holidays cakupan 2026–2027 tanpa validUntil.
Banner basi terpasang di semua dataset bervalidUntil dan terverifikasi flip tanggal.
Catatan: catatan di zakat-params menyatakan "belum ada cron" — faktanya cek BAZNAS 2027-01-05
sudah terjadwal dan cek LTV/PLN 2026-12-28 juga; catatan datasetnya yang basi, bukan jadwalnya.

### 6. Aksesibilitas
Kuat: `lang=id` 346/346, H1 tepat satu 345/346, img 0 tanpa alt, link tanpa nama 0/20.865,
fokus keyboard terlihat 390/390 Tab stop, token teks utama lolos AA jauh.
Lemah:
- **Dark mode: 18/37 tool sampel, 112 tombol <4,5:1**, banyak ≈1,01–1,10:1.
  Terburuk kalkulator-ipk (30/52 tombol), nama-bayi-islami (24), graphviz (7/10),
  robots-sitemap, pas-foto.
- Hijau privasi #059669 teks kecil 3,58–3,77:1 di semua halaman.
- Lompat heading H1→H3 di 277/346 halaman; **skip link 0/346** (10 Tab pertama header/chip).
- Label: search global + cmdk placeholder-only di 345 halaman; 98 field tool tak berlabel
  di 77 halaman (74 file input tersembunyi, 14 select, 7 textarea); 2 tombol tanpa nama statik
  (buat-gif, roman-numeral-converter); median 48 elemen teks <12px/halaman.

### 7. Duplikat/overlap
52.326 pasangan Jaccard: **nol duplikat eksak**, hanya 6 pasangan ≥0,35, semuanya
invers/saudara disengaja (base64↔image, ico↔png, pdf↔word, sprite, sqli-blind, xss).
Overlap klaster: image 24 slug komponen, pdf 14, json-* 11, hash 4 lintas kategori dengan
kategori yatim **"Hash & Crypto" berisi 1 tool** (sha256-hash). Drift skema registry:
5 varian JSON, 179/324 tanpa faq/seoTitle, 117 tanpa tags, 62 tanpa keywords, 7 tanpa howTo.

### 8. Kedalaman konten
- **Bimodal**: 179/324 (55%) tanpa FAQ dan seoTitle, set-nya identik persis (beda generasi).
  Terburuk per kategori: Jaringan 0/12 FAQ, AppSec 1/22, Kriptografi 1/16, Gambar 5/32.
  7 tool CSV/arsip tanpa howTo.
- Median editorial 954 char; 148 tool <800 char; median Gambar & Grafik **207 char**
  vs Tes Perangkat 4.262. Tertipis: sprite-slicer 139, png-transparency-bg 145,
  file-type-detector 147. 163/324 deskripsi ≤159 char.
- **FAQ lab boilerplate**: 204/237 pertanyaan lab (86%) = 4 pasangan Q/A template sama;
  26/59 misi nol FAQ spesifik-misi; boilerplate keluar sebagai FAQPage JSON-LD ×59.
  Di luar lab FAQ sehat: 424 Q, 401 unik.

## Ranking tool terlemah (bukti)

1. **sha256-hash** — bare form (6 kontrol), 2 textarea terlihat tak berlabel, tanpa aria-live,
   satu-satunya tool tanpa Alat Terkait, sendirian di kategori yatim, wasm-nya dirujuk nol file.
   Monumen yang disengaja, tapi kini juga temuan audit terukur.
2. **kalkulator-ipk** — dark mode 30/52 tombol kontras ≈1,10:1.
3. **nama-bayi-islami** — halaman 8.711px, dark 24 tombol rusak.
4. **graphviz / robots-sitemap / pas-foto** — dark kontras ≈1,01–1,10:1.
5. **headers-audit / extract-emails / json-format** — editor-form polos, tanpa aria-live.
6. **label-pengiriman** — initial gzip terburuk non-lab 436 KiB (chunk pdf statis 411 KiB).
7. **sprite-slicer / png-transparency-bg / file-type-detector** — konten tertipis 139–147 char.
8. **Tool OpenAPI (dev-openapi)** — modul 96,4% batas file; satu tool menanggung risiko deploy.

## Usulan gelombang perbaikan (untuk keputusan Aris)

### Gelombang 1 — terlihat pengguna + sinyal regresi (perkiraan 1 sprint pendek)
- Perbaiki kontras dark mode sistemik (token tombol hardcoded) + hijau privasi; verifikasi sampel 37.
- Hijaukan suite: aritmetika registry/dist dinamis dari registry (sejalan aturan angka dinamis),
  hapus total hardcoded masa sprint. 101 fail → 0.
- `_headers`: immutable untuk hashed `/_astro/*` + /sqlite/ /libarchive/ /wawoff2/ /fonts/;
  keluarkan nama tak-terhash dari immutable.
- Cacat kecil SEO: 5 judul double-brand, meta `lab-xss-konteks`, `priceCurrency`, lab-spike
  dikeluarkan dari produksi atau diberi canonical.

### Gelombang 2 — performa struktural (1 sprint)
- Pecah CSS agregat per halaman/komponen (target: initial tool median 246 → <120 KiB gzip).
- Katalog JSON jadi file eksternal ter-cache (44 gz sekali, bukan tiap halaman).
- Beranda: style per-kartu jadi class bersama.
- Lab: chunk per misi (bukan 59 misi 508 KiB di tiap halaman); boot sqlite ditunda sampai aksi pertama.
- label-pengiriman: chunk pdf jadi lazy.

### Gelombang 3 — konten + UX template (1–2 sprint, bisa per kategori)
- FAQ/seoTitle 179 tool, prioritas Jaringan/AppSec/Kriptografi/Gambar; FAQ spesifik 26 misi lab;
  howTo 7 tool CSV/arsip. Seragamkan skema registry (tags/keywords).
- Cross-link: algoritma Alat Terkait menyeimbangkan indegree (60 tool indegree 0).
- Chrome halaman: rapatkan header/chip/breadcrumb/H1/pill supaya workspace naik
  (target workspace mulai <35% viewport), skip link, label search, aria-live 167 halaman,
  heading order, breadcrumb ≥44px target.
- Kategori yatim Hash & Crypto: gabung ke Kriptografi atau pindahkan tool hash lain masuk.
- Artefak zakat fitrah +Rp1/jiwa.

### Berjalan sendiri (sudah terjadwal, bukan gelombang)
Cek SNPMB 2026-12-17, LTV/PLN 2026-12-28, nisab BAZNAS 2027-01-05, Kasus CVE 2027-03-16.
Dataset jatuh tempo 2027-01-01 tertutup jadwal itu; catatan basi di zakat-params ikut dibersihkan
di refresh berikutnya.

## UNVERIFIED
- Perangkat asli (sentuh, keyboard mobile, gesture, kamera), Safari/Firefox, screen reader sungguhan.
- Keadaan pasca-interaksi di sampel UX (render hasil, live-region saat run, animasi);
  287 tool di luar sampel rendered; layout desktop dan lebar 360/768.
- 67 smoke CDP tidak dijalankan dalam audit ini; klaim kualitatif deskripsi (OCR/AI/sensor)
  tidak diuji berkas nyata; angka dataset tidak dicek ulang ke sumber resmi.
- Timing jaringan/perangkat nyata, kompresi produksi Cloudflare (gzip lokal = batas atas),
  caching default CF untuk `/_astro/*`, eviksi SW, UX unduh mega-wasm.
- Perilaku live `/404`, penerimaan rich-result/trunkasi SERP, link yang dibangun JS.

## Gelombang 2 — hasil (2026-12-16, perintah Aris "semua gelombang berurutan")

Diukur dari dist sebelum (HEAD gelombang 1) vs sesudah; initial = HTML +
CSS ter-link + JS statis transitif, gzip level 9 per berkas.

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Median tool initial gzip | 244,7 KiB | 102,6 KiB (target <120 tercapai) |
| Beranda HTML / initial gzip | 1.885 KiB / 245,8 KiB | 923 KiB / 180,8 KiB |
| Lab median initial gzip | 365,2 KiB | 101,2 KiB |
| label-pengiriman initial gzip | 433,2 KiB | 114,8 KiB |
| Berkas CSS dist | 2 (1.104 KiB raw) | 109 per komponen |
| Ukuran dist | 257 MiB | 185 MiB |

Cara: komponen tool diimpor dinamis per halaman (import.meta.glob) +
inlineStylesheets 'never' + scripts/prune-tool-css.mjs membuang tautan
CSS komponen yang tak dirender (Astro tetap melampirkan CSS semua
komponen glob); katalog jadi /katalog.json eksternal ter-cache;
transition:name per kartu dihapus (763 KiB style inline beranda);
misi lab ditanam per halaman (~3,7 KiB) + boot Worker/SQLite ditunda
sampai aksi pertama + xterm dinamis; pdf-lib/papaparse label dinamis.

Sisa yang disadari: global.css bersama masih 374 KiB raw / 58,8 KiB gzip
di tiap halaman (ter-cache immutable); tool karier lain (cv-ats,
generator-surat-resmi, checklist, gabung-berkas) masih ~272-276 KiB gzip
karena pdf-lib statis — pola lazy yang sama bisa diterapkan menyusul.

## Gelombang 3 — hasil (2026-12-16, perintah Aris "semua gelombang berurutan")

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Tool tanpa FAQ/seoTitle | 179/324 | 0/324 (3 FAQ spesifik per tool, pertanyaan unik registry) |
| Misi lab tanpa FAQ spesifik | 26/59 | 0/59 (2 FAQ khas misi di depan boilerplate) |
| howTo/tags/keywords kosong | 7 / 117 / 62 | 0 / 0 / 0 |
| Indegree Alat Terkait | 60 tool = 0 | min 10, maks 44, nol = 0 (3.888 tautan, 12 kartu/halaman) |
| Workspace mulai (mobile 390×844, sampel 48) | median y=494 (58,5%) | median y=283 (33,5%, target <35%) |
| Primary action viewport pertama (heuristik sama) | 19/48 | 25/48 |
| Skip link | 0/346 | 344/344 halaman build |
| aria-live halaman tool | 157/324 | 324/324 |
| Lompat heading H1→H3 | 258/324 | 0/324 |
| Kategori | 19 (Hash & Crypto yatim 1 tool) | 18 (sha256-hash gabung Kriptografi, redirect 301 kategori lama) |
| Sitemap / build | 344 / 345 | 343 / 344 |
| Median initial gzip tool | 102,6 KiB (gelombang 2) | 104,1 KiB (+1,5 FAQ + kartu terkait) |
| Suite tes | 2.401/2.401 | 2.401/2.401 |
| Overflow mobile 390px | 0 | 0/344 |

Cara: FAQ/seoTitle ditulis per tool dari fungsi/batas/privasi tool itu
sendiri per kategori (bukan boilerplate; pertanyaan divalidasi unik
terhadap registry, kata kunci kanibalisasi kueri tool lain diganti);
Alat Terkait algoritma greedy relevansi berpenalti indegree
(src/lib/related.ts, tautan eksplisit dulu); chrome ringkas (chip
kategori tidak sticky di halaman tool, breadcrumb satu baris 44px,
judul/deskripsi singkat rapat, lencana sebaris); skip link + label
pencarian/form + region aria-live hasil di template + aria-live region
hasil 12 komponen; h2 sr-only workspace memperbaiki urutan heading;
artefak zakat fitrah preset liter +Rp1/jiwa diperbaiki.

Sisa yang disadari: probe kontras dark mode metode sendiri (37 tool)
menandai 21 tombol — sebagian salah baca latar gradien, sebagian teks
aksen #3b82f6 3,68:1 yang sudah ada sebelum gelombang 3 dan tidak
disentuh gelombang ini; metode probe gelombang 1 tidak tersedia untuk
dibandingkan persis. Deskripsi editorial kategori Gambar tetap tipis
(FAQ kini menutup kedalaman, deskripsi tidak ditulis ulang). Primary
action masih di bawah viewport pertama pada tool berformulir panjang.
