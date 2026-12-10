# Todo — Retrofit Pass Tool Lama (Kategori 1–6 + 12)

Audit: `~/workspace/research_notes/retrofit-pass-tool-lama-20261210/report.md`
· Delta: `docs/plans/retrofit-pass.md` (R-01..R-27) ·
Rencana: `tasks/plan-retro.md`

Cakupan 126 tool lama (A NO-TOUCH 45, B 68, C 13); 80
di-retrofit, `sha256-hash` monumen tak disentuh (R-21).
Aritmetika situs TIDAK berubah di sprint mana pun:
**179 tool / 13 kategori / sitemap 193 loc / build 194
halaman** (R-02). Mengikat semua sprint: interactive-first
+ mobile-UX (sentuh ≥44px termasuk chip/handle, primer
≥52px bila bar aksi disentuh, gestur + alternatif
non-gestur, tanpa hover, 390px terisi 0 meluber = lantai);
presentasi saja — kontrak Wasm/ftk1/ASVS/Unicode/indeks
arsip beku (R-05); tanpa penyimpanan/secret storage baru,
redaksi default termasking (R-06); fidelitas byte teks +
>2MB utuh (R-07); lazy tetap lazy; commit per sprint;
push/deploy hanya milestone M1 (RETRO-6), M2 (RETRO-8),
M3 (RETRO-15), M4 (RETRO-19) atas persetujuan Aris (R-26).
Keputusan kerja R-20..R-24 dapat dialihkan Aris saat
review; sprint pelaksananya menyebut keputusan di commit.

Total: **69 item** (RETRO-1: 4 · 2: 5 · 3: 4 · 4: 4 · 5: 4 ·
6: 4 · 7: 3 · 8: 3 · 9: 4 · 10: 3 · 11: 4 · 12: 3 · 13: 3 ·
14: 3 · 15: 3 · 16: 3 · 17: 3 · 18: 6 · 19: 3).

## RETRO-1 — Gelombang 0: lintasan sentuh kelas bersama
- [x] CSS kelas bersama (R-08): `.btn` min-height 44px; `.btn-sm` diberi aturan yang hilang (min-height 44px, padding/font lebih kecil); `.dev-seg-btn`/`.dev-tool-btn`/`.text-example-btn` min-height 44px; kontrol GenericImageTool (Proses/Batal/ZIP, field, range → ThumbSlider) + PdfTool (field, tombol antrean ↑/↓/✕) ≥44px; `.sec-matrix-wrap` konsisten di tabel HAR/SBOM/lockfile; `.uni-cp-btn` min-height; `.csp-chip-x` area ketuk ≥44px; ekspor/select screenshot-mockup ≥44px — TANPA perubahan perilaku
- [x] Verifikasi chip #119/#122 (R-24): ukur chip contoh user-agent-parser + chip layanan bandwidth-calculator di CDP 390px; sudah ≥44px → tutup kedaluwarsa tercatat; override lokal ditemukan → perbaiki di sprint ini (kelas sama, biaya nol)
- [x] Gerbang anti-regresi visual: sensus responsive penuh 0 meluber + screenshot terisi 390px ≥8 halaman wakil lintas kategori (termasuk 2 kelas A + 1 tool Kategori 7–11 pemakai kelas sama) diperiksa mata + audit sentuh CDP kelas bersama ≥44px terukur + regresi Node penuh + asersi aritmetika R-02 dari dist
- [x] Commit RETRO-1 (pesan Bahasa Indonesia: ringkasan + verifikasi)
  > Adendum RETRO-1 (2026-12-10): chip #119 terukur 44px (6 chip, min 154x44) dan #122 44px (9 chip, min 75x44) di CDP 390px — item chip ditutup kedaluwarsa sesuai R-24, tanpa override lokal.
  > Range GenericImageTool memakai pola ThumbSlider (kelas `.dsg-range`: area 44px, ibu jari 28px) tanpa mengganti komponen — ThumbSlider tak punya prop `name` dan konversi komponen berisiko perilaku untuk 24 tool; konversi penuh milik tool unggulan RETRO-2. Atribut name/output/readOptions utuh.
  > Temuan akar masalah: gaya scoped Astro tak pernah mengenai elemen buatan JS (tanpa cid). Diperbaiki sekeluarga dalam cakupan sprint: baris+tombol antrean PdfTool (terukur 12x21 -> 44x44) dan chip CSP (11x24 -> 44x44) via `:global` berjangkar root. Sisa pra-ada di luar cakupan, TIDAK diperbaiki sprint ini: gaya JS `.csp-dir/.csp-addrow/.csp-quick/.csb-finding` di CspBuilderTool (kelas A) dan `.queue li/.outputs figure` buatan JS di GenericImageTool — kandidat RETRO-2/3 saat komponen itu dibuka.
  > Verifikasi: build penuh EXIT:0 (194 halaman) lalu perbaikan scope CSS + `astro build` EXIT:0; sensus final 582 pemeriksaan (360/390/768) 0 meluber; audit sentuh CDP 390px 13 halaman terisi semua kelas bersama >=44px (primer Proses/Ekspor 52px), overflow 0; screenshot terisi 13 halaman diperiksa mata (termasuk A: case-converter, csp-builder, unicode-inspector, screenshot-mockup; Kat7: css-gradient-generator; Kat8: #119/#122); regresi Node 65 berkas/1.244 tes 0 gagal; aritmetika R-02 dari dist 179/13/193/194; beranda+kategori 0 referensi .wasm.

## RETRO-2 — Gelombang 1.1: pratinjau hidup GenericImageTool
- [x] Mekanisme pratinjau: thumbnail input saat berkas dipilih; re-run debounce atas salinan diperkecil (canvas JS engine JS; RGBA diperkecil Wasm) via WorkerPool terbatas, abort = terminasi job pratinjau; gerbang 100MP utuh; adopsi files/FileQueue + ProgressCancel + ResultSummary menggantikan antrean/status gulungan-sendiri; BA hidup selama penyesuaian (8 tool showBeforeAfter)
- [x] Restore bg-jobs (R-20): Job.restoreInput hanya berkas pertama ≤32 MiB; syncFromStore memanggil setupBA + chip berkas pulih (Proses ulang butuh pilih berkas, dinyatakan UI); di atas plafon placeholder jujur area BA
- [x] Lima unggulan hidup dari mekanisme: image-compressor (ThumbSlider kualitas + readout KB + BA hidup), image-filters (aproksimasi CSS-filter per gerakan, Wasm saat lepas/ekspor, chip preset), image-format-converter (encode hidup + chip ukuran PNG/WebP/AVIF), png-compressor (kuantisasi hidup salinan diperkecil + readout KB/warna), batch-watermark (canvas hidup berkas pertama + grid posisi 3×3 PresetChips + ThumbSlider opacity/ukuran)
- [x] Gerbang radius ledakan: matriks asap CDP 24 konfigurasi registry (semua tipe field range/checkbox/color/select/number × mode per-file/all × rgbaInput ascii-art/color-palette/image-filters): muat → ubah field → pratinjau berubah → Proses → hasil + unduhan valid; tes Node skala salinan/debounce/abort + restoreInput (≤32 MiB BA pulih, >32 MiB placeholder); regresi penuh; sensus; sentuh ≥44px; aritmetika R-02
- [x] Commit RETRO-2
  > Adendum RETRO-2 (2026-12-10): matriks CDP 24/24 lolos (tests/image-preview-matrix.mjs, 390px terisi: thumbnail+pratinjau, ubah field semua tipe range/checkbox/color/select/number/text x per-file/all x 3 rgbaInput, Proses, unduhan valid, sentuh >=44, overflow 0) + ekstra unggulan (CSS-approx+preset filters, chip PNG 548.8KB/WEBP 54.9KB converter — AVIF tidak didukung headless shell ini, chip menyatakan itu; grid 3x3 watermark) + restore R-20 terbukti dua arah (navigasi SPA pergi-pulang BA pulih + chip berkas; job restoreOmitted -> placeholder jujur). Tes Node baru 16 (skala/debounce/abort/restoreInput plafon tepat 32MiB); regresi penuh 66 berkas/1.260 tes 0 gagal; build penuh EXIT:0 194 halaman; sensus 582 pemeriksaan 0 meluber; aritmetika R-02 179/13/193/194; beranda+kategori 0 .wasm. Screenshot terisi 390px 3 unggulan diperiksa mata.
  > Keputusan implementasi tercatat: (1) inspector metadata (exif-viewer, dpi-inspector) dan bmp-converter arah png memakai payload asli berplafon 16 MiB untuk pratinjau — salinan diperkecil menghancurkan EXIF/DPI dan payload PNG ditolak arah BMP->PNG; (2) bug lama diperbaiki: kualitas registry 10-100 diteruskan mentah ke convertToBlob (0-1) sehingga slider kualitas JS tidak berpengaruh — worker menormalisasi >1 menjadi /100; (3) ThumbSlider mendapat prop name opsional (range saja) agar readOptions [name] utuh; (4) antrean kini FileQueue bersama: memilih berkas lagi MENAMBAH antrean (tool satu berkas: terakhir berlaku), tombol Hapus per berkas; (5) dpi-setter/png-transparency-bg pratinjau re-run terbukti walau piksel identik (metadata DPI / latar di gambar opak); bmp arah png dengan input PNG menampilkan error jujur di pratinjau. Sisa JS-created .queue/.outputs RETRO-1 tertutup: antrean diganti FileQueue, figure hasil via :global berjangkar .imgtool.
## RETRO-3 — Gelombang 1.2: paket PdfTool + PdfPageGrid
- [x] Fondasi paket: bar aksi BottomSheet lengket; sel PdfPageGrid ketuk-toggle semua mode (checkbox ≈16px hilang); tombol grid ≥44px; design/drag.ts mengganti DnD HTML5; restore grid/preview R-20; pesan batas PDF terenkripsi jujur + arahan unlock-pdf (R-23, password hanya-di-memori)
- [x] Tool: merge-pdf (thumbnail halaman-1 + jumlah halaman per baris, baris 44px), rotate-reorder-pdf (tombol pindah ◀/▶ 44px + seret sentuh — drag-only terakhir hilang), delete-pdf-pages (bar "X ditandai/Y tersisa"), images-to-pdf (strip thumbnail + overlay frame A4/A5/Letter), pdf-to-images (sel ketuk-toggle + chip format/DPI + hitungan), split-pdf (ketuk-untuk-memotong pita warna + daftar bagian hidup + field teks lanjutan tervalidasi), unlock-pdf (toggle tampil + error inline menempel field)
- [x] Gerbang: smoke CDP per tool dengan PDF uji (urut/putar/tandai/pisah-ketuk/password salah-benar); grep DnD HTML5 di page-grid = 0; markdown-to-pdf tak disentuh (diff kosong); regresi penuh; sensus; sentuh ≥44px terukur; aritmetika R-02
- [x] Commit RETRO-3
  > Adendum RETRO-3 (2026-12-11): smoke CDP 30/30 (tests/pdf-retro3-smoke.mjs, 390px terisi: merge thumbnail+halaman per baris+total, reorder tombol ▶/putar 90°/seret sentuh CDP, delete bar 2 ditandai·3 tersisa, restore R-20 navigasi SPA pergi-pulang, split ketuk-memotong pita 0,0,1,1,2+daftar bagian+ZIP, rentang invalid/valid hidup, pdf-to-images tanpa checkbox+chip JPG/72+hitungan, images-to-pdf strip+frame A4 1.414/0.707, R-23 catatan terenkripsi+tautan unlock, unlock sandi salah error inline/toggle/sandi benar, bar lengket sticky, sentuh ≥44 + overflow 0 per tool) + tes Node baru 7 (split-plan); regresi penuh 67 berkas/1.267 tes 0 gagal; build penuh EXIT:0 194 halaman (satu build pertama terputus restart runtime, diulang idempoten); sensus 582 pemeriksaan 0 meluber; aritmetika R-02 179/13/193/194; beranda 0 referensi .wasm; grep DnD HTML5 page-grid = 0; markdown-to-pdf diff kosong. Screenshot split 390px diperiksa mata.
  > Keputusan implementasi tercatat: (1) seret pointer tidak memindah node DOM selama gestur (memindah node di bawah pointer tertangkap membatalkan gestur sentuh — terbukti CDP); target ditandai, urutan diterapkan saat lepas — berlaku grid + antrean; (2) mode split bawaan kini "ketuk untuk memotong", span/ranges tetap ada dan mencerminkan diri ke pita grid, hasil ketuk diteruskan ke engine sebagai rentang (kontrak beku); (3) restore R-20 memulihkan berkas pertama utuh (≤32 MiB) sehingga grid/thumbnail tampil dan siap proses ulang, di atas plafon placeholder jujur; merge hanya berkas pertama yang pulih; (4) bar lengket + restore + catatan terenkripsi adalah fondasi PdfTool bersama sehingga tool RETRO-8 ikut mendapat bar/restore-nya (redesign per-tool mereka tetap RETRO-8); (5) chip format/DPI menggantikan select pdf-to-images saja.

## RETRO-4 — Gelombang 1.3: pohon JSON bersama + tokenizer
- [x] Komponen pohon lipat src/components/dev/ (toggle Preview/Raw, lipat/buka node, sorot node per path, badge @attr + daun #text) + tokenizer highlightCode sql/yaml/toml
- [x] Tool: json-format (toggle pohon), json-schema-validator (anotasi error ke node pohon, diagnostik tetap fallback), json-to-go (tabel field→tipe tersinkron), json-to-ts-zod (tabel sama + kolom batasan), json-xml (pohon badge atribut), json-yaml (pewarnaan YAML + pohon arah JSON), json-toml (pewarnaan TOML + pohon), sql-formatter (tokenizer sql + chip rincian klausa)
- [x] Gerbang: tes Node tokenizer + pemetaan path→node; smoke CDP per tool; regresi penuh; sensus; sentuh ≥44px; aritmetika R-02
- [x] Commit RETRO-4
  > Adendum RETRO-4 (2026-12-11): smoke CDP 27/27 (tests/dev-retro4-smoke.mjs, 390px terisi per tool: lipat/buka node + Lipat semua + toggle Mentah json-format; error schema menyorot node /email+/umur, diagnostik lama tetap 2 dan kliknya menyorot node; tabel field→tipe Go/TS/Zod + kolom Batasan, ketuk baris menyorot baris kode; badge atribut/teks json-xml; pewarnaan YAML/TOML + pohon sisi JSON; chip klausa SQL 8 + ketuk WHERE menyorot baris; sentuh kontrol baru ≥44 + overflow 0 per tool) + tes Node baru 15 (tokenizer sql/yaml/toml, path JSON Pointer bolak-balik ~0/~1, leluhur, parse field Go/TS/Zod, klausa SQL); regresi penuh 68 berkas/1.282 tes 0 gagal; build penuh EXIT:0 194 halaman lalu perbaikan parser zod (kurung seimbang z.array(z.string())) + `astro build` EXIT:0 + smoke ulang 27/27; sensus 582 pemeriksaan 0 meluber; aritmetika R-02 179/13/193/194; beranda 0 referensi .wasm.
  > Keputusan implementasi tercatat: (1) highlightCode dipindah ke lib/dev-pipeline/highlight.ts murni (workspace me-re-export) agar tokenizer dites Node; model pohon/tabel/klausa murni di tree-model.ts, rendering di workspace + komponen dev/JsonTree.astro, CSS global .dev-tree-*/.dev-field-*/.dev-clause-* (DOM buatan JS); (2) tabel field→tipe diurai dari KODE HASIL engine (tag json Go, baris interface/type, rantai z.*) — selalu sinkron, bukan inferensi ulang; kolom Batasan TS/Zod = opsional/null/undefined atau rantai .min()/.int() dst, sering "—" untuk hasil inferensi polos; (3) pohon berplafon render 2.000 node pertama dengan catatan jujur (Mentah untuk sisanya), kedalaman ≥2 terlipat bawaan, leluhur node error dibuka paksa; error properti-wajib-hilang menganotasi node induk (lokasi instance dari engine); (4) sorot baris kode me-render ulang penampil per baris — kode hasil generator/SQL tak punya string multi-baris yang pecah; (5) kontrak dev-lite/dev-schema beku, tak ada penyimpanan baru, lazy tetap lazy.

## RETRO-5 — Gelombang 1.4: ArchiveListing v2
- [x] ArchiveListing v2: pohon folder lipat dari path entri + filter nama + area ketuk baris ≥44px; batang ukuran/rasio per entri ZIP dari data renderEntryRow yang ada
- [x] Tool: tar-extractor-creator + zip-creator-extractor memakai v2 (sisi buat: aksi ekstraksi ringkasan BottomSheet mobile)
- [x] Gerbang keselamatan: tes Node pemetaan data-entry-index + keadaan nonaktif entri zip-slip/traversal/terenkripsi/direktori/symlink-hardlink IDENTIK sebelum/sesudah pohon pada fixture berbahaya; smoke pohon/filter/ekstrak; regresi penuh; sensus; aritmetika R-02
- [x] Commit RETRO-5
  > Adendum RETRO-5 (2026-12-11): model murni lib/file-pipeline/archive-tree.ts (pohon/lipat/filter/fraksi batang + entryDisabled sebagai satu-satunya rumus nonaktif, dipakai renderEntryRow) + ArchiveListingController di ui-helpers; gerbang keselamatan tests/archive-tree.test.mjs 6 tes — fixture ZIP berbahaya 11 entri (bersarang + direktori eksplisit + ../, /abs, C:\\, a/../../ ditolak + terenkripsi level flag) dan fixture TAR Go 6 entri (symlink/hardlink/dir/traversal): pemetaan indeks→{nama,nonaktif} IDENTIK daftar datar vs pohon (setiap indeks tepat sekali; entri direktori eksplisit terpetakan lewat dirIndex baris foldernya, tetap nonaktif); entri berbahaya tidak dikelompokkan (daun akar, nama utuh, tak tersembunyi lipatan); smoke CDP tests/archive-retro5-smoke.mjs 16/16 di 390px terisi (pohon dokumen/laporan/folder, indeks 0..10 tepat sekali, nonaktif persis 5 nama berbahaya, batang ZIP, lipat/filter/ketuk-baris, pilihan bertahan melewati lipat+filter, ekstrak ZIP+file aman dan TAR selesai, sentuh ≥44/baris ≥44/primer 52/overflow 0, bar lengket); regresi penuh 69 berkas/1.288 tes 0 gagal; build penuh EXIT:0 194 halaman; sensus 582 pemeriksaan (360/390/768) 0 meluber; aritmetika R-02 179/13/193/194; beranda 0 .wasm.
  > Keputusan implementasi tercatat: (1) "aksi ekstraksi ringkasan BottomSheet mobile" diwujudkan sebagai bar ringkasan pilihan (N entri · total header) + tombol ekstraksi tool (slot actions ArchiveListing) yang lengket gaya BottomSheet ≤860px (pola RETRO-3) dan statis di desktop — satu markup, tombol tetap tampak sebelum arsip dipilih; (2) pilihan disimpan per indeks asli di controller sehingga lipat/filter tidak mengubah pilihan; "Pilih semua" hanya memilih entri aktif yang sedang tampak (tak ada entri tersembunyi ikut terekstrak), "Batalkan pilihan" membersihkan semua; (3) daun berkelompok tampil nama daun (nama penuh di title/aria-label), akar tampil nama utuh; batang ZIP = ukuran terdekompresi relatif entri terbesar, rasio tetap teks info yang ada; (4) proteksi zip-slip/bom + kontrak worker tak disentuh, tanpa penyimpanan baru.

## RETRO-6 — Gelombang 1.5: renderFindings berfilter
- [x] renderFindings (src/lib/sec-pipeline/render.ts): chip filter keparahan + lipat-ke-judul ketuk-membuka, hanya mengonsumsi field laporan yang ada; ekspor JSON/MD/CSV tetap SELURUH temuan dan UI menyatakan bila filter aktif; nilai termasking tak terbuka oleh filter/lipat (R-06)
- [x] headers-audit: matriks cakupan per-header (ada/hilang/lemah, pola renderCookieMatrix) di atas temuan
- [x] Gerbang: tes Node filter/lipat atas laporan fixture (hitungan keparahan cocok, ekspor tak berubah oleh filter); smoke headers-audit + 2 tool pipeline lain + 1 tool redaksi; regresi penuh; sensus; chip ≥44px; aritmetika R-02
- [x] Commit RETRO-6 — **milestone M1 (RETRO-1..6) siap diajukan ke Aris**
  > Adendum RETRO-6 (2026-12-11): lipat-ke-judul membuka kritis/tinggi secara bawaan, sisanya terlipat (keputusan kerja agar yang terberat langsung terbaca; ketuk judul membuka/menutup, keadaan lipat bertahan melewati filter). Klik-kartu lompat-baris #169/#170 diganti tombol eksplisit "Baris N ↗" ≥44px di kepala temuan (judul kini tombol lipat; terverifikasi dockerfile-audit memfokuskan editor). Matriks headers murni dari metadata.present + location.field yang sudah ada — X-XSS-Protection/X-Powered-By absen dan XFO diganti CSP frame-ancestors berstatus "Tidak dikirim (benar)", bukan hilang. Contoh secret AWS (…EXAMPLE) ternyata diperlakukan pemindai sebagai placeholder (1 lolos), jadi smoke memakai secret sintetis non-contoh (1 kritis, tetap termasking di bawah filter+buka lipatan).
  > Verifikasi: tes Node tests/sec-findings.test.mjs 10/10 (hitungan chip, filter gabungan, laporan beku tak berubah, ekspor JSON/MD/CSV tetap 8/8 temuan, redaksi termasking, matriks 12 header); smoke CDP tests/sec-retro6-smoke.mjs 15/15 di 390px terisi (headers-audit matriks 12 baris di atas temuan + filter Tinggi 1/12 + pemberitahuan ekspor utuh, cookie-audit, dockerfile-audit tombol Baris N, secret-scan R-06; chip/judul/tombol ≥44px terukur, overflow 0); build penuh pertama terputus restart runtime di tengah wasm-opt, diulang utuh EXIT:0 194 halaman; regresi 70 berkas/1.298 tes 0 gagal; sensus 582 pemeriksaan 0 meluber; pencarian wakil posisi 0 (search-engine 14/14); aritmetika R-02 dari dist 179/13/193/194; beranda 0 referensi .wasm. **Milestone M1 (RETRO-1..6) siap diajukan ke Aris untuk push+deploy.**

## RETRO-7 — Gelombang 2a: eliminasi C gambar
- [ ] exif-viewer (auto-run, laporan visual tergrup kamera/eksposur/GPS/linimasa, JSON CodePanel lipat), exif-stripper (panel diff metadata sebelum→sesudah auto-run), ascii-art-generator (pratinjau ASCII hidup pane monospace dapat-zoom debounce + salin teks)
- [ ] dpi-inspector (kartu ResultSummary DPI/dimensi/ukuran cetak auto-run), dpi-setter (PresetChips 72/150/300/600 + kalkulator ukuran cetak hidup), image-to-base64 (CodePanel + salin + statistik panjang/format + thumbnail, auto-run)
- [ ] Gerbang: smoke CDP per tool berkas uji (EXIF ber-GPS terbaca tergrup; slider ASCII mengubah pratinjau; kalkulator DPI hidup); tanpa tombol Proses untuk inspector/auto-run terbukti; regresi penuh; sensus; sentuh ≥44px; aritmetika R-02; commit RETRO-7

## RETRO-8 — Gelombang 2b: eliminasi C PDF + sisa B PDF
- [ ] compress-pdf (pratinjau halaman-1 pdfjs pada DPI terpilih, mode PresetChips + DPI ThumbSlider — blur terlihat sebelum komitmen), pdf-page-numbers (pratinjau canvas cap hidup + grid posisi 6 sel PresetChips), pdf-extract-images (galeri grid + unduh per gambar di samping ZIP), protect-pdf (toggle tampil + meter kekuatan hidup + kecocokan user/owner + preset izin PresetChips)
- [ ] pdf-watermark (pratinjau halaman-1 menjadi hidup debounce + ThumbSlider opacity/sudut/ukuran), pdf-metadata (thumbnail halaman-1 + simpan bar BottomSheet lengket), pdf-extract-text (pane per halaman + chip halaman + sorot cari + tombol 44px)
- [ ] Gerbang: smoke CDP per tool; password hanya-di-memori (grep storage = 0); kelas C tersisa hanya sha256-hash dinyatakan; regresi penuh; sensus; sentuh ≥44px; aritmetika R-02; commit RETRO-8 — **milestone M2 (RETRO-7..8) siap diajukan**

## RETRO-9 — Gelombang 3: kripto B
- [ ] aes-gcm-encryptor (envelope ftk1 tersegmentasi header/salt/IV/ciphertext + ukuran byte di CodePanel + meter entropi pola password-generator + aksi BottomSheet; envelope diurai saja R-05), key-pair-generator (kartu ringkasan algoritma/bit/fingerprint hero + PEM/JWK CodePanel + unduh BottomSheet; RSA lambat tetap tombol-jalan), post-quantum-key-generator (skala batang ukuran skema vs RSA-2048 + kunci tersegmentasi CodePanel + toggle format PresetChips aria-pressed + label ditumpuk di atas select penuh — cek audit §8.2 tertutup)
- [ ] password-hash-generator (rincian PHC terurai berwarna + preset OWASP/kustom PresetChips + ThumbSlider memori/waktu/biaya), base-encoder-decoder (6 varian kartu hidup serentak + batang rasio ekspansi + CodePanel), uuid-ulid-nanoid-generator (regenerasi hidup + ketuk baris inspektor anatomi BottomSheet + PresetChips jenis)
- [ ] x509-csr-decoder (decode hidup tempel/jatuh + batang linimasa validitas penanda kini/sisa hari + chip SAN/ekstensi), ssh-fingerprint-inspector (inspeksi hidup debounce + randomart OpenSSH + banding chip COCOK/TIDAK hidup), hmac-generator (CodePanel tab hex/Base64 + strip kekuatan + sorot diff verify)
- [ ] Gerbang: tes Node pengurai envelope/PHC/anatomi UUID-ULID; smoke CDP per tool; grep storage/log secret di komponen disentuh = 0 (R-06); impor lazy tetap lazy (graf dist); regresi penuh; sensus; sentuh ≥44px; aritmetika R-02; commit RETRO-9

## RETRO-10 — Gelombang 3: teks B
- [ ] find-and-replace (pratinjau teks penuh sorot mark di tempat match/penggantian + CodePanel), remove-duplicate-lines (panel duplikat dibuang + hitungan kemunculan per baris), prefix-suffix-adder (baris berubah beraksen gaya diff + preset bungkus PresetChips + penomoran BottomSheet)
- [ ] string-escape-unescape (pewarnaan token escape beraksen di CodePanel + contoh PresetChips; prepareInput preserve utuh R-07), text-reverser (chip grafem input→output bertransisi mode flip), lorem-ipsum-generator (regenerasi hidup debounce + ThumbSlider hitungan + PresetChips pembuka/preset; seed deterministik + escape hatch >2MB utuh)
- [ ] Gerbang: tes Node posisi mark/hitungan duplikat/token escape/seed; smoke CDP per tool; perilaku >2MB run-manual terbukti; regresi penuh; sensus; sentuh ≥44px; aritmetika R-02; commit RETRO-10

## RETRO-11 — Gelombang 3: arsip/CSV/scanner B
- [ ] gzip-brotli-zstd-compressor (batang ukuran sebelum/sesudah + rasio/tabungan di ResultSummary dari byte nyata; bandingkan-semua hanya sampel terbatasi beranggaran; level ThumbSlider), csv-column-extractor (pratinjau CsvGrid auto-refresh debounce job preview-only + bar lengket BottomSheet), csv-merger (grid auto-refresh + kolom pertama matriks lengket + ↑/↓ urutan berkas FileQueue + sorot kolom terbuang/terganti)
- [ ] qr-barcode-scanner (viewfinder: senter + ganti kamera via kapabilitas track, scanline animasi di guide, vibrate + jeda-saat-kena, detail BottomSheet; kamera gestur eksplisit, zxing lazy, javascript:/data: tak pernah di-link)
- [ ] file-splitter-joiner (peta bagian tersegmen proporsional hidup dari planParts + ThumbSlider ukuran + preset 25 MiB/100 MiB/1.44/700 MiB; tabel gabung tak berubah), file-to-base64 (konversi otomatis berkas/format + batang ekspansi +33% + pratinjau gambar inline + ResultSummary), file-type-detector (chip filter vonis + strip hex dapat-luas + tautan hex-viewer)
- [ ] Gerbang: tes Node visual ukuran/peta bagian/estimasi ekspansi; smoke CDP CSV auto-refresh + scanner perangkat palsu (counter getUserMedia 0 saat muat, zxing tak termuat sebelum decode pertama); batasan uji perangkat asli scanner dicatat; regresi penuh; sensus; aritmetika R-02; commit RETRO-11

## RETRO-12 — Gelombang 3: AppSec B
- [ ] cvss-v4-calculator (grup chip PresetChips per metrik mengganti ±30 select + petunjuk opsi + gauge 0–10 beranimasi berwarna rating; buildVector/parseVectorToValues tak disentuh), har-security-auditor (chip filter metode/kelas status/pihak/HTTP + baris ketuk detail header BottomSheet + sec-matrix-wrap)
- [ ] saml-xml-inspector (pipa hidup + kartu vonis tanda tangan/enkripsi + temuan ketuk menyorot baris XML sec-snippet), sbom-hygiene-auditor (cari komponen + chip filter lisensi/copyleft/hash + baris detail BottomSheet), lockfile-hygiene-inspector (chip filter isu + baris ketuk menyorot temuan)
- [ ] Gerbang: tes Node vektor CVSS identik sebelum/sesudah picker chip; smoke CDP filter/baris-ketuk per tool; redaksi R-06 utuh; regresi penuh; sensus; chip ≥44px; aritmetika R-02; commit RETRO-12

## RETRO-13 — Gelombang 3: developer B sisa
- [ ] code-minifier-beautifier (batang rasio ukuran + toggle diff sebelum/sesudah CodePanel), cron-parser (linimasa strip/titik 7 hari dari next-runs yang sudah dihitung + preset PresetChips)
- [ ] curl-converter (inspektor request metode/URL/header/body tabel KV dapat-edit memancarkan ulang Fetch/Go), html-entities (strip rincian per karakter char→chip entitas ketuk-salin; jangan-render-HTML tetap)
- [ ] Gerbang: tes Node linimasa cron cocok next-runs, KV edit menghasilkan kode setara fixture; smoke CDP per tool; regresi penuh; sensus; sentuh ≥44px; aritmetika R-02; commit RETRO-13

## RETRO-14 — Sisa gambar B-1
- [ ] bulk-image-resizer (pratinjau overlay/readout dimensi target + toggle kunci rasio + PresetChips 800/1024/1920), favicon-generator (grid set ikon ukuran asli 16/32/180/192/512 checkerboard sejak pilih), base64-to-image (textarea tempel langsung + decode/pratinjau hidup + readout ukuran/dimensi)
- [ ] color-palette-extractor (ekstraksi hidup ThumbSlider count salinan diperkecil + ketuk swatch salin hex toast + batang proporsional), image-rotator (ketuk-putar/flip ≥48px preview transform beranimasi + ThumbSlider sudut bebas), png-transparency-bg (pratinjau checkerboard hidup ColorField + swatch preset + BA cek ekspor)
- [ ] Gerbang: smoke CDP per tool; spot matriks RETRO-2 6 konfigurasi tak regresi; regresi penuh; sensus; sentuh ≥44px; aritmetika R-02; commit RETRO-14

## RETRO-15 — Sisa gambar B-2
- [ ] image-splitter + sprite-slicer (overlay grid hidup kode bersama: stepper menggambar ulang garis potong + readout jumlah/ukuran tile-frame sebelum Proses)
- [ ] ico-to-png (auto-run grid frame berlabel 16/32/48/256), png-to-ico (pratinjau tangga 16→256 ukuran asli + auto-run), bmp-converter (badge format/dimensi/ukuran saat pilih + auto-run select + delta ResultSummary)
- [ ] Gerbang: smoke CDP overlay per stepper + auto-run ICO/BMP; regresi penuh; sensus; sentuh ≥44px; aritmetika R-02; commit RETRO-15 — **milestone M3 (RETRO-9..15) siap diajukan**

## RETRO-16 — image-collage (L)
- [ ] Pratinjau canvas kolase hidup disusun ulang per layout/gap/bg + urutan thumbnail (seret design/drag.ts + ketuk-tukar alternatif); kontrol BottomSheet mobile
- [ ] Gerbang: smoke CDP susun-ulang hidup + ekspor resolusi penuh cocok komposisi pratinjau; regresi penuh; sensus; sentuh ≥44px
- [ ] Commit RETRO-16 (aritmetika R-02 diasertikan)

## RETRO-17 — sprite-sheet-generator (L)
- [ ] Pratinjau sheet hidup outline per frame + readout dimensi; urut frame seret drag.ts + panah ketuk; padding ThumbSlider mengalir hidup
- [ ] Gerbang: smoke CDP sheet per padding/urutan + ekspor dan metadata frame cocok; regresi penuh; sensus; sentuh ≥44px
- [ ] Commit RETRO-17 (aritmetika R-02 diasertikan)

## RETRO-18 — Gelombang 4: pengecualian mobile kelas A
- [ ] hex-viewer (waive R-22): seleksi Pointer Events + mode ketuk-awal/akhir rentang + navigasi keyboard berfungsi (tabindex ada) + chip lompat ≥44px; grid tervirtualisasi + inspektor DataView tak berubah
- [ ] markdown-editor: toolbar ikon-saja ≥44px aria-label Bahasa Indonesia + title, urutan aksi sama, satu baris 390px (R-22)
- [ ] image-cropper: handle area sentuh ≥44px visual ramping + field numerik X/Y/W/H dapat-ketik alternatif non-seret penuh
- [ ] qr-code-generator: bar pratinjau mini lengket mobile (QR kecil + meter kapasitas terlihat saat mengetik)
- [ ] pixelate-tool: mode wilayah persegi (seret + input numerik) alternatif kuas + kontrol ≥44px + undo satu langkah usapan terapan (cacat Reset audit)
- [ ] Gerbang: smoke sentuh CDP per tool tanpa mouse (seleksi rentang, toolbar satu baris, crop numerik, pratinjau QR saat ketik, persegi + undo); regresi penuh; sensus; aritmetika R-02; commit RETRO-18

## RETRO-19 — Integrasi akhir
- [ ] Regresi Node penuh 0 gagal; sensus penuh 194 halaman × 360/390/768 0 meluber; audit sentuh lintas cakupan (kelas bersama + kontrol primer 80 tool di-retrofit) ≥44px terukur; pencarian kueri wakil peringkat 0 tak berubah
- [ ] Asersi akhir: aritmetika R-02 (179/13/193/194 dari dist); NO-TOUCH diff kelas A hanya Gelombang 0 + RETRO-18; grup duplikat gradien tak bertambah (R-25); sha256-hash tak tersentuh (R-21); cleanup ponytail simbol mati ber-grep 0; adendum kejujuran + batasan headless (kamera asli, Safari/Firefox, izin nyata) di docs/plans/retrofit-pass.md
- [ ] Commit RETRO-19 — **milestone M4 (RETRO-16..19) siap diajukan; retrofit pass tuntas**
