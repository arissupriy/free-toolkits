# Rencana Fase 1 Ekspansi — Kategori 13: Karier & Administrasi Indonesia (10 Tool)

Sumber konsep: `docs/concepts/kategori-13-karier-administrasi/spec.md`
(10 tool: `pas-foto`, `kompres-target-kb`, `cv-ats`,
`generator-surat-resmi`, `tanda-tangan`, `gabung-berkas-lamaran`,
`pembaca-nik`, `format-npwp-kk`, `checklist-dokumen-seleksi`,
`label-pengiriman`) + indeks ekspansi
`docs/concepts/ekspansi-20261212/README.md`. Perintah pemilik
(Aris, 2026-12-12): "kerjakan semua" — 86 tool ekspansi dibangun
bertahap; **Fase 1 = prasyarat platform + Kategori 13**.
Dokumen ini mencatat delta adaptasi + urutan sprint; semantik
per tool tetap milik spec konsep (Single Source of Truth).
Rencana sprint: `tasks/plan-karier.md` · Todo:
`tasks/todo-karier.md`.

## Basis & target aritmetika (dihitung dari komposisi)

Basis live terverifikasi: **179 tool / 13 kategori / sitemap
193 loc / build 194 halaman** (sitemap = tool + kategori +
beranda; build = sitemap + 404).

| Besaran | Basis | Sesudah Fase 1 | Aritmetika |
| :--- | :--- | :--- | :--- |
| Tool | 179 | **189** | 179 + 10 |
| Kategori | 13 | **14** | 13 + 1 |
| Sitemap (loc) | 193 | **204** | 189 + 14 + 1 |
| Halaman build | 194 | **205** | 204 + 1 (404) |

Sprint 0 (platform) tidak menambah tool: aritmetika tetap
179/13/193/194 dan wajib terbukti dari `dist/` sesudah build.

## Status verifikasi tahap perencanaan (2026-12-12, dijalankan)

- **Registry:** 179 berkas `src/content/tools/*.json`. Komposisi
  keywords/tags dihitung programatik: **62 entri tag-only**
  (punya `tags`, tanpa `keywords`), **117 keyword-only**,
  **0 entri punya keduanya**, 0 tanpa keduanya. Jadi union
  keywords+tags tidak mengubah isi indeks wasm untuk entri
  existing (satu sisi selalu kosong) dan hanya menutup lubang
  palet.
- **Dua jalur pencarian tidak konsisten (terbukti):** palet
  SiteNav membangun indeks tertanam dari `t.data.keywords`
  (`src/components/ui/SiteNav.astro`), sedangkan `tags` tidak
  ada di skema `src/content.config.ts` sehingga terbuang dari
  `t.data` — 62 tool tampil dengan keywords kosong di palet
  (termasuk fallback JS `search-client.ts`). Indeks wasm
  (`scripts/build-search-index.mjs`) membaca JSON mentah
  `keywords ?? tags`. Probe kueri tag-only **"rasio aspek"**
  (tag unik `aspect-ratio-calculator`): palet lama **0 hasil**,
  search.wasm **posisi 0 = aspect-ratio-calculator**, palet
  sesudah union **1 hasil = aspect-ratio-calculator**.
- **SEO hari ini:** `src/lib/seo.ts` hanya BreadcrumbList,
  WebSite/WebApplication, SoftwareApplication, CollectionPage.
  Belum ada FAQPage; `ToolLayout.astro` belum punya blok FAQ.
  Layout existing: deskripsi ringkas di atas workspace, detail
  ("Tentang tool ini", "Alat Terkait", "Cara pakai") di bawah.
- **Slug & gradien kategori** sudah terverifikasi di spec konsep
  (10 slug bebas tabrakan; gradien kategori `#0284c7 → #0f766e`
  bebas tabrakan pasangan; slug kategori
  `karier-administrasi-indonesia`). 10 pasangan gradien per-tool
  = kewajiban sprint integrasi (audit programatik metode sama).
- **Engine:** 10/10 JavaScript, nol modul Wasm baru, nol
  dependensi baru v1 (spec §3; segmentasi AI = keputusan
  tertunda, lihat di bawah). Dependensi existing yang dipakai
  ulang: pdf-lib, pdfjs-dist, jsbarcode, papaparse, fflate.

## Delta platform (Sprint 0 — mengikat semua fase ekspansi)

### Delta P-1 — FAQPage JSON-LD + blok FAQ terlihat

- Bentuk field registry: `faq: [{ q: string, a: string }]`
  opsional di skema konten, default `[]`. Tool baru Kategori 13
  mendeklarasikan FAQ dari spec §2 per tool di entri JSON-nya.
- `faqJsonLd(faq)` baru di `src/lib/seo.ts`: menghasilkan
  `FAQPage` dengan `mainEntity` Question/acceptedAnswer persis
  teks yang tampil (tidak ada FAQ siluman — keputusan spec §6.6).
- `ToolLayout.astro` menerima prop `faq`; bila non-kosong:
  (a) FAQPage masuk array JSON-LD di head, (b) blok FAQ terlihat
  di area detail bawah workspace (sesudah "Cara pakai"), judul
  Bahasa Indonesia "Pertanyaan yang sering diajukan",
  `details/summary` aksesibel, baris sentuh ≥44px, chevron
  berputar, menghormati `prefers-reduced-motion`.
- Tool tanpa FAQ: **nol perubahan keluaran** — tidak ada schema
  FAQ kosong, tidak ada blok kosong. Sprint 0 tidak mengarang
  FAQ untuk tool existing; bukti render memakai deklarasi
  sementara yang dicabut sebelum commit + tes fixture.

### Delta P-2 — Skema registry `tags` + konsistensi pencarian

- `tags: z.array(z.string()).default([])` ditambahkan ke
  `src/content.config.ts` agar `tags` mengalir ke `t.data`.
  Tanpa migrasi registry: 62 entri tag-only langsung terbaca.
- Satu definisi himpunan kata pencarian di kedua jalur:
  **union keywords + tags, deduplikasi** (tool baru menulis
  keywords = tags identik per spec; dedupe mencegah kata ganda
  di indeks).
  - Palet: indeks tertanam SiteNav memakai union dari `t.data`.
  - Wasm: `scripts/build-search-index.mjs` berubah dari
    `keywords ?? tags` menjadi union ter-dedupe yang sama.
- Perbedaan yang **tetap** dan bukan cakupan delta ini: fallback
  JS palet adalah substring persis, wasm fuzzy (mis. "kompres
  foto" hanya ketemu di wasm). Delta ini menyamakan *data* yang
  dicari, bukan algoritma peringkatnya.

## Keputusan pemilik yang diadopsi (spec §6, berlaku sampai diarahkan lain)

1. Pas foto v1 **tanpa AI** (flood-fill latar polos); segmentasi
   u2netp+ORT = sprint opsional sesudah kategori live, dengan
   probe ukuran/lisensi nyata dulu (U-1/U-2).
2. Dataset syarat seleksi + preset portal: freeze bertanggal
   per musim dari pengumuman resmi, bisa diedit manual di UI,
   pita kedaluwarsa di luar musim.
3. Dataset kode wilayah: sumber resmi Kemendagri bila bersih;
   bila tidak, dataset komunitas berlisensi permisif dibekukan
   bertanggal (U-4). Lazy per halaman, ukuran diukur dari dist.
4. Satu slug `cv-ats` (CV + surat lamaran) dan satu slug
   `format-npwp-kk` (NPWP | KK dua tab).
5. Ekspor DOCX `cv-ats` ditunda dari v1 (U-8).
6. FAQ schema dibangun sekali di platform (Sprint 0, lebih awal
   dari sketsa spec S8 karena semua fase ekspansi memakainya),
   teks tampil = teks schema persis.

## Urutan sprint Fase 1

Sprint 0 platform → fondasi bersama → pasangan demand terkuat →
workflow → dataset → integrasi. Detail + gerbang per sprint di
`tasks/plan-karier.md`; checklist di `tasks/todo-karier.md`.

| Sprint | Isi | Tool kumulatif |
| :--- | :--- | :--- |
| 0 | Prasyarat platform P-1 + P-2 + perencanaan | 179 |
| KAR-1 | Fondasi `karier-pipeline` (target-KB, render A4) + shell kategori | 179 |
| KAR-2 | `pas-foto` + `kompres-target-kb` (pasangan portal) | 181 |
| KAR-3 | `cv-ats` | 182 |
| KAR-4 | `generator-surat-resmi` + `tanda-tangan` | 184 |
| KAR-5 | `gabung-berkas-lamaran` + `checklist-dokumen-seleksi` (freeze dataset seleksi) | 186 |
| KAR-6 | `pembaca-nik` + `format-npwp-kk` (freeze dataset wilayah; verifikasi NPWP DJP) | 188 |
| KAR-7 | `label-pengiriman` | 189 |
| KAR-8 | Integrasi: FAQ 10 tool, gradien per-tool, internal linking, gerbang akhir | 189 |

Mekanisme bersama dibangun di sprint pemilik pertamanya
(KAR-1), bukan spekulatif: binary-search target-KB dipakai
`kompres-target-kb` + `pas-foto` + `gabung-berkas-lamaran`;
render A4 teks pdf-lib dipakai `cv-ats` +
`generator-surat-resmi` + sampul `gabung-berkas-lamaran`;
dataset wilayah dipakai `pembaca-nik` + `format-npwp-kk`.

## Register risiko

| # | Risiko | Dampak | Mitigasi / gerbang |
| :--- | :--- | :--- | :--- |
| R-1 | Preset portal & syarat seleksi basi/berubah per musim (U-6) | Pengguna ditolak portal; klaim menyesatkan | Dataset bertanggal + bersumber resmi + bisa diedit; pita kedaluwarsa; tidak ada klaim penerimaan instansi |
| R-2 | Dataset kode wilayah: lisensi/ukuran belum terverifikasi (U-4) | Chunk halaman membengkak; risiko lisensi | Keputusan sumber sebelum KAR-6; lazy per halaman; ukur dari dist; freeze bertanggal pola `freeze-id-holidays.mjs` |
| R-3 | Format NPWP 16 digit disalin dari incumbent (U-5) | Format salah tampil sebagai baku | Verifikasi djp.go.id sebelum KAR-6; digit pemeriksa hanya bila rumus terverifikasi resmi |
| R-4 | Flood-fill pas foto gagal di latar ramai | Hasil rusak diam-diam | Pratinjau tepi sebelum terapkan; kegagalan dinyatakan + saran foto ulang; AI tetap keputusan terpisah |
| R-5 | Font tulisan tangan `tanda-tangan` lisensi belum terverifikasi (U-3) | Risiko lisensi font | Verifikasi berkas lisensi OFL + self-host sebelum KAR-4; catat register lisensi |
| R-6 | PDF teks A4 (pdf-lib, font standar) meluber/pecah halaman | CV/surat tidak rapi | Indikator halaman hidup di pratinjau; fixture teks panjang; uji ekstrak teks pdfjs |
| R-7 | Data sensitif (NIK, KTP, ijazah, alamat pembeli) | Kepercayaan = produk kategori ini | Zero-upload konstruksi (CSP `connect-src 'self'` utuh); tidak ada penyimpanan kecuali draf lokal berlabel dapat dihapus; NIK tidak disimpan sama sekali |
| R-8 | Kanibalisasi SEO vs tool existing (image-compressor, merge-pdf, barcode-generator) | Dua halaman berebut intent sama | Kalimat pembeda + internal link dua arah per pasangan (spec §3); title/H1 intent-spesifik |
| R-9 | Build ±23 menit + runtime restart membunuh build | Gerbang palsu / dist setengah jadi | Satu build sekali jalan; verifikasi baris EXIT + isi dist sebelum rebuild bersih; `astro check` tidak dipakai (hang di VM ini) |
| R-10 | FAQ schema ≠ teks tampil (FAQ siluman) | Pelanggaran kebijakan structured data | Satu sumber data registry untuk schema + blok; tes menegaskan kesamaan teks |

## UNVERIFIED yang diwariskan (spec §5 — jangan dikutip sebagai fakta)

U-1 ukuran wasm onnxruntime-web yang dikirim · U-2 lisensi bobot
u2netp + kualitas tepi · U-3 font tulisan tangan · U-4 dataset
kode wilayah · U-5 format NPWP 16 digit · U-6 preset portal
selain SSCASN 80–200 KB + syarat seleksi per tahun · U-7 volume
pencarian semua intent · U-8 ukuran chunk `docx`. Tindakan aman
per item ada di spec §5 dan menjadi gerbang sprint pemiliknya.

## Gerbang setiap sprint (Definition of Done repo + aturan pemilik)

Build lolos (`npm run build`, EXIT terverifikasi) · regresi
`node --test tests/*.test.mjs` hijau · census responsive
`node tests/responsive-audit.mjs` 0 meluber (basis 582 cek pada
194 halaman build; bertambah mengikuti halaman baru) ·
aritmetika dari `dist/` · beranda/katalog 0 `.wasm`/`wasm_exec`
dan 0 chunk kategori ini · CSP ketat tidak berubah · screenshot
desktop + mobile keadaan terisi diperiksa mata sebelum commit
(bukan metrik CDP saja) · sentuh ≥44px termasuk chip, ekspor
primer ≥52px, gesture selalu beralternatif non-gesture ·
commit lokal Bahasa Indonesia per unit terverifikasi; push +
deploy hanya per milestone atas persetujuan Aris.

## Adendum penutup Fase 1 (Sprint KAR-8, 2026-12-13)

Fase 1 SELESAI lokal: prasyarat platform (Delta P-1 FAQPage +
blok FAQ, Delta P-2 skema `tags` union dua jalur pencarian) +
Kategori 13 Karier & Administrasi Indonesia 10 tool
(`pas-foto`, `kompres-target-kb`, `cv-ats`,
`generator-surat-resmi`, `tanda-tangan`,
`gabung-berkas-lamaran`, `checklist-dokumen-seleksi`,
`pembaca-nik`, `format-npwp-kk`, `label-pengiriman`), 10/10
JavaScript, nol modul Wasm baru, nol dependensi baru v1.
Aritmetika akhir dari dist: **189 tool / 14 kategori / sitemap
204 loc / build 205 halaman**. Todo `tasks/todo-karier.md`
45/45. Live arc.ai.id masih 179/13 sampai milestone push +
deploy dieksekusi atas persetujuan Aris (approval card) —
KAR-8 tidak push dan tidak deploy.

Gerbang akhir KAR-8 (bukti di todo): build penuh EXIT:0 +
astro build EXIT:0 sesudah fix; regresi 1.542/1.542 (91
berkas, termasuk `tests/karier-kar8.test.mjs` 9 tes integrasi
permanen); census 615 cek (205 × 360/390/768) 0 meluber;
pencarian palet + search.wasm posisi 0 untuk 20 kueri
representatif 10 tool + kueri regresi lama; FAQ tampil =
schema = registry persis 10/10 dari dist; keywords = tags
identik 10/10; gradien 10 pasangan + kategori nol tabrakan
dua arah vs 189 pasangan tool + 24 kategori; glyph 10/10
unik; sitemap/llms.txt memuat kategori + 10 tool; beranda +
halaman kategori 0 `.wasm` dan 0 chunk karier; CSP/`_headers`
utuh. Cacat integrasi yang ditemukan audit dan diperbaiki
dalam cakupan: 3 tautan mati lama di tool existing
(csv-viewer, markdown-table-generator, whitespace-cleaner)
menunjuk slug yang tidak pernah ada — diperbaiki ke slug
asli; sesudahnya nol tautan mati di seluruh dist.

Pengecualian jujur / UNVERIFIED yang diwariskan:

- **Dataset bertanggal akan kedaluwarsa.** Checklist SNPMB
  `validUntil: 2026-12-14` — pita kedaluwarsa tampil sesudah
  tanggal itu, termasuk bila milestone deploy terjadi
  sesudahnya; itu perilaku yang dirancang, bukan cacat, tapi
  dataset SNPMB/CPNS/preset SSCASN wajib di-freeze ulang dari
  pengumuman resmi tiap musim (keputusan pemilik §6.2).
  Dataset kode wilayah beku 2026-12-13 (Kepmendagri
  300.2.2-2138/2025; transkripsi mesin-readable proyek
  independen, bukan API resmi Kemendagri) — pemekaran sesudah
  freeze dilaporkan tak dikenal.
- **U-1/U-2 tetap UNVERIFIED**: segmentasi AI pas foto
  (u2netp+ORT) tidak dibangun v1; pas foto flood-fill latar
  polos dan menyatakan kegagalan latar ramai dengan jujur.
  Sprint AI opsional sesudah live tetap keputusan terpisah.
- **U-7 volume pencarian** semua intent tetap UNVERIFIED;
  **U-8 DOCX** cv-ats ditunda. U-3 (font OFL), U-4 (dataset
  wilayah), U-5 (NPWP 16 digit dari pajak.go.id), U-6
  (dataset seleksi/preset dari sumber resmi; PPPK/LPDP hanya
  daftar generik berlabel) tertutup di sprint pemiliknya
  dengan bukti di todo.
- **Fallback JS palet** adalah substring kasar: kueri "json"
  dan "sha" menaruh tool lain di atas json-format/sha256-hash
  di fallback (perilaku lama pra-Fase 1; jalur utama palet
  worker search.wasm benar posisi 0). Delta P-2 menyamakan
  data, bukan algoritma peringkat fallback.
- **Meta description** 8/10 tool baru >160 karakter sehingga
  `metaDescription()` memotongnya rapi di batas kata + "…";
  ekor kalimat (sering klaim tanpa-upload) tidak tampil di
  SERP. Perilaku platform yang sama untuk 39 tool lama.
- **Headless tidak memverifikasi**: sentuhan jari/stylus
  asli, kamera asli, clipboard gambar nyata, cetak fisik
  printer thermal, Safari/Firefox, keypad numerik asli.
  Sesi uji perangkat asli hanya bisa ditutup Aris.
- Satu kegagalan timing tes reachability (31 ms vs ambang
  30 ms) pada run regresi pertama KAR-8; lolos terisolasi
  dan run penuh ulang 1.542/1.542 bersih — flake beban,
  bukan regresi Fase 1.

Kesiapan milestone: basis sinkron GitHub terakhir
`d280b14` (snapshot `69f3db38`, catatan
`~/workspace/fee-toolkits.muse-github-snapshot-sync.json`);
seluruh commit konsep ekspansi + Fase 1 sesudahnya menunggu
push snapshot + deploy `dist/` lokal dalam satu milestone
dengan Aris hadir untuk approval card, lalu verifikasi live
termasuk header respons (pelajaran CSP 2026-12-06).
