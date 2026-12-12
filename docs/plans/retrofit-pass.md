# Rencana Retrofit Pass — Tool Lama (Kategori 1–6 + 12)

Sumber kebenaran: laporan audit
`~/workspace/research_notes/retrofit-pass-tool-lama-20261210/report.md`
(64.899 B, 2026-12-10) — inventaris per tool 126 tool lama,
kelas A NO-TOUCH 45 / B 68 / C 13, upaya S 20 / M 59 / L 2,
Gelombang 0–4, daftar risiko §7, cek khusus §8, dan 8
pertanyaan pemilik §10. File ini hanya mencatat DELTA adaptasi
audit → program yang dapat dieksekusi (sprint RETRO-1..19),
resolusi §10 sebagai keputusan kerja, dan gerbang verifikasi.
Perintah pemilik: "Mulai perencanaan retrofit pass"
(2026-12-10, sesudah Kategori 11 live).

Dua aturan tetap Aris (2026-12-08) adalah definisi selesai
pass ini: (1) **interactive-first** — workspace interaktif
teranimasi sesuai fungsi, bukan form polos; (2) **mobile-UX**
— kontrol sentuh ≥44px termasuk chip, aksi primer zona ibu
jari, gestur selalu berpasangan alternatif non-gestur, tanpa
ketergantungan hover/presisi; responsive tanpa overflow
adalah lantai, bukan tujuan. Kategori 7–11 sudah memenuhinya;
pass ini menaikkan Kategori 1–6 + 12 ke standar yang sama.

## Status verifikasi perencanaan (2026-12-10, sesudah Kategori 11 live)

Audit ditulis sebelum Kategori 11 dibangun; perencanaan ini
memeriksa drift terhadap repo terkini (HEAD `b4f2763`,
registry 179 tool):

- **Tidak ada drift material.** Seluruh komponen bersama yang
  dinamai audit masih ada di tempatnya:
  `GenericImageTool.astro`, `PdfTool.astro`,
  `PdfPageGrid.astro`, `files/ArchiveListing.astro` +
  `FileQueue`/`ResultSummary`/`ProgressCancel`,
  `design/ThumbSlider|PresetChips|BottomSheet|CodePanel|ColorField`,
  `design/drag.ts`, `lib/jobs/store.ts`,
  `lib/sec-pipeline/render.ts` (`renderFindings` masih tanpa
  filter/lipat; `onFindingClick` hanya dipakai dockerfile +
  webserver), `lib/image-pipeline/client.ts`,
  `workers/pdf-worker.ts`. Kategori 11 menambah
  `components/media/` + pipeline audio/media — tidak
  menyentuh satu pun permukaan retrofit.
- **Kelas bersama masih persis seperti audit:** `.btn`
  (`global.css` @layer components) tanpa `min-height`;
  `.btn-sm` **masih tidak punya aturan CSS sama sekali**
  (dipakai 17 berkas komponen/halaman); `.dev-seg-btn`,
  `.dev-tool-btn`, `.text-example-btn` masih di bawah 44px.
  `.sec-matrix-wrap` ada di CSS tetapi hanya dipakai
  PostQuantumTool — belum konsisten di tabel AppSec (audit
  §3.7 benar).
- **Restore bg-jobs masih persis seperti audit §7.3:**
  `syncFromStore()` di GenericImageTool tidak memanggil
  `setupBA()`; `Job` di `lib/jobs/store.ts` hanya menyimpan
  `outputs`, tidak ada blob input. Sama di PdfTool.
- **Satu temuan drift positif (chip #119/#122):**
  `.dsg-chip` (kelas di balik `design/PresetChips`, dipakai
  user-agent-parser #119 dan bandwidth-calculator) **sudah
  `min-height: 44px`** di CSS terkini dan tidak ada override
  lokal 32px di kedua komponen. Angka 32px dari era NET
  kemungkinan sudah kedaluwarsa/sudah teratasi. Keputusan
  R-24 menanganinya sebagai verifikasi-dulu di RETRO-1.
- **Duplikat gradien masih ada** (contoh audit terverifikasi:
  `base64-to-image` ↔ `merge-pdf` = `#6366f1→#2563eb` di
  `src/lib/categories.ts`). Keputusan R-25: tidak dilipat.
- Aritmetika situs kini **179 tool / 13 kategori / sitemap
  193 loc / build 194 halaman** (Kategori 11 live
  2026-12-10). Audit menghitung 171/12 karena ditulis
  sebelumnya; cakupan retrofit tidak berubah: 126 tool lama
  (45 di luar cakupan audit kini 53 tool standar baru:
  Kategori 7–11).

## Delta adaptasi (mengikat)

1. **Cakupan terkunci 126 tool, kelas A NO-TOUCH.**
   45 tool kelas A (daftar audit §4) tidak dibuka, kecuali:
   (a) lintasan CSS kelas bersama Gelombang 0 yang juga
   menjangkau kelas yang mereka pakai — perbaikan platform,
   bukan retrofit per tool; (b) pengecualian mobile
   terdaftar Gelombang 4 (RETRO-18) yang masing-masing
   adalah cacat terverifikasi, bukan pengerjaan ulang.
   81 tool B/C adalah pekerjaan pass ini; satu di antaranya
   (`sha256-hash`) diputuskan tidak disentuh (R-21), jadi
   **80 tool benar-benar di-retrofit** (12 C + 68 B).
2. **Aritmetika situs TIDAK berubah.** Pass ini tidak
   menambah/menghapus tool, kategori, slug, atau halaman:
   **179 tool / 13 kategori / sitemap 193 loc / build 194
   halaman** di setiap sprint dan di akhir. Setiap sprint
   mengasertikan keempat angka itu dari `dist` (registry
   count, sitemap loc, jumlah HTML) — perubahan angka =
   sprint gagal, bukan "penyesuaian". Slug, URL, canonical,
   entri search, dan gradien tidak berubah (R-25).
3. **Kontrak sentuh ≥44px adalah gerbang, bukan aspirasi.**
   Semua kontrol interaktif yang disentuh pass ini —
   termasuk chip, tombol baris tabel, handle seret (area
   sentuh, visual boleh ramping), dan tombol ikon — berarea
   sentuh efektif ≥44×44px; aksi primer ekspor/proses
   ≥52px di zona ibu jari bila sprint menyentuh bar aksinya.
   Pengecualian hanya yang inheren dan tercatat di audit
   (sel grid CSV baca-saja, sel editor tabel markdown,
   sel byte hex-viewer sebagai *tampilan* — seleksinya yang
   diperbaiki, R-22). Setiap sprint mengukur kontrolnya di
   CDP 390px keadaan terisi, bukan mengklaim dari CSS.
4. **Setiap gestur berpasangan alternatif non-gestur yang
   berfungsi** (input angka, stepper, ketuk-awal/akhir,
   tombol pindah, grid ketuk). Drag-only adalah cacat yang
   dieliminasi pass ini (rotate-reorder-pdf adalah satu-
   satunya yang tersisa; RETRO-3 menghapusnya). Tidak ada
   fungsi bergantung hover; tooltip `title=` tidak boleh
   menjadi satu-satunya pembawa makna pada permukaan yang
   disentuh.
5. **Lapisan presentasi saja — kontrak engine beku.**
   Retrofit tidak mengubah: nama job/kunci opsi/field hasil
   pipeline Wasm mana pun (img-lite/img-pro, pdf-core,
   dev-lite/dev-schema/dev-openapi, text-lite, crypto-lite/
   crypto-heavy, sec-lite/sec-core); `SecAuditReport`
   (filter hanya mengonsumsi `metadata` yang sudah
   dipancarkan); envelope `ftk1` (diurai-ditampilkan, tak
   pernah diserialisasi ulang); dataset ASVS 5.0.0 +
   skema `free.asvs-checklist.v1`; dataset Unicode 18.0.0
   + cap render 120 klaster; indeks entri arsip dan
   keadaan nonaktif entri berbahaya; anggaran zip-bomb,
   sanitasi formula CSV, rute platform-vs-comp-core.
   Kebutuhan yang tampak menuntut perubahan kontrak =
   berhenti dan lapor, bukan melonggarkan diam-diam.
6. **Tidak ada penyimpanan baru, apalagi secret.**
   Tool kripto mempertahankan `data-secret`,
   `clearSecretsOnNavigate`, SecretViewer termasking
   default, tanpa storage/log; operasi lambat berlabel
   (RSA-4096, Argon2id, PBKDF2-600k) tetap tombol-jalan —
   yang di-retrofit tampilannya. Ekspor/pratinjau baru di
   pii-redact/secret-scan default ke sisi teredaksi/
   termasking saja; pane asli dan nilai terungkap tidak
   pernah masuk ekspor/state. Impor lazy (zxcvbn, qrcode,
   @noble/post-quantum, zxing-wasm) tetap lazy; beranda &
   katalog tetap 0 `.wasm`/`wasm_exec.js`/chunk tool.
7. **Fidelitas byte teks dipertahankan.** `prepareInput`
   mode `preserve` (string-escape) dan pengecualian
   whitespace-cleaner tidak di-refactor; perilaku >2 MB
   (debounce → run manual) dipertahankan di semua pipa
   hidup termasuk regenerasi hidup lorem-ipsum.
8. **Gelombang 0 = RETRO-1, satu sprint fondasi.**
   Perubahan kelas persis: `.btn` + `min-height:44px`;
   `.btn-sm` **diberi aturan yang hilang** (min-height
   44px, padding/font lebih kecil dari `.btn`); `.dev-seg-btn`,
   `.dev-tool-btn`, `.text-example-btn` → min-height 44px;
   kontrol `GenericImageTool` (tombol Proses/Batal/ZIP,
   field input, range → pola ThumbSlider) dan `PdfTool`
   (field, tombol antrean ↑/↓/✕ ≈24px) → ≥44px;
   `.sec-matrix-wrap` diterapkan konsisten ke tabel
   HAR/SBOM/lockfile; perbaikan satu-baris yang sekeluarga:
   `.uni-cp-btn` min-height, `.csp-chip-x` area ketuk
   ≥44px, tombol ekspor/select screenshot-mockup.
   Belum mengubah perilaku apa pun. Gerbang anti-regresi
   visual: sensus responsive penuh 0 meluber + screenshot
   spot-check terisi 390px pada ≥8 halaman wakil lintas
   kategori (termasuk 2 tool kelas A dan 1 tool Kategori
   7–11 yang memakai kelas yang sama) + audit sentuh CDP
   atas kelas-kelas itu + regresi Node penuh. Kelas ini
   dipakai tool standar baru juga — menaikkan lantai
   sentuhnya adalah perbaikan, tetapi screenshot membuktikan
   tidak ada layout yang pecah.
9. **Gelombang 1.1 = RETRO-2, pratinjau hidup
   GenericImageTool (radius ledakan 24 tool).**
   Mekanisme: thumbnail input saat berkas dipilih; re-run
   pratinjau ter-debounce atas **salinan diperkecil**
   (canvas JS untuk engine JS; RGBA diperkecil untuk Wasm)
   lewat WorkerPool terbatas yang sama dengan abort =
   terminasi job pratinjau itu — pratinjau tidak pernah
   menjalankan job resolusi penuh per tick dan tidak boleh
   membintangi run batch (gerbang 100MP utuh); adopsi
   `files/FileQueue` + `ProgressCancel` + `ResultSummary`
   menggantikan antrean/status gulungan-sendiri; BA hidup
   selama penyesuaian untuk 8 tool `showBeforeAfter`;
   restore bg-jobs per R-20. Tool unggulan yang menjadi
   hidup dari mekanisme ini di sprint yang sama:
   image-compressor, image-filters, image-format-converter,
   png-compressor, batch-watermark. **Strategi regresi
   eksplisit (wajib):** matriks asap atas seluruh 24 tool
   konfigurasi registry — setiap tipe field
   (range/checkbox/color/select/number), kedua mode
   (`per-file`, `all`), ketiga tool `rgbaInput`
   (ascii-art, color-palette, image-filters) — dijalankan
   CDP dengan berkas uji yang sama: muat → field berubah →
   pratinjau berubah → Proses → hasil + unduhan valid;
   ditambah tes Node atas logika pratinjau murni
   (perhitungan skala salinan, debounce/abort) dan regresi
   penuh. Satu tool matriks gagal = sprint belum selesai.
10. **Gelombang 1.2 = RETRO-3, paket PdfTool + PdfPageGrid.**
    Bar aksi `BottomSheet` lengket; sel grid ketuk-toggle
    di semua mode (menghapus checkbox ≈16px pdf-to-images);
    tombol grid ≥44px; seret penunjuk `design/drag.ts`
    menggantikan DnD HTML5 (rotate-reorder mendapat tombol
    pindah ◀/▶ 44px + seret sentuh — drag-only terakhir
    hilang); split-pdf mode ketuk-untuk-memotong (pita
    warna per bagian + daftar bagian hidup; field teks
    tetap alternatif lanjutan tervalidasi hidup); unlock-pdf
    toggle tampil + error inline (S, menumpang); restore
    grid/preview sesudah navigasi per R-20. Tool yang
    naik di sprint ini: merge-pdf (thumbnail + halaman per
    baris), rotate-reorder-pdf, delete-pdf-pages,
    images-to-pdf (strip thumbnail + frame), pdf-to-images,
    split-pdf, unlock-pdf. Batas PDF terenkripsi per R-23.
    Jalur cetak markdown-to-pdf (kelas A) tidak disentuh.
11. **Gelombang 1.3 = RETRO-4, pohon JSON bersama +
    tokenizer.** Komponen pohon lipat baru di
    `src/components/dev/` (toggle Preview/Raw; node
    tersorot per path untuk anotasi error; badge `@attr`/
    daun `#text` untuk XML) + tokenizer `highlightCode`
    untuk `sql`, `yaml`, `toml`. Tool: json-format (M,
    menanggung biaya bersama), json-schema-validator,
    json-to-go (tabel field→tipe), json-to-ts-zod,
    json-xml, json-yaml, json-toml, sql-formatter (8 tool).
    Diagnostik klikabel yang ada tetap fallback aksesibel.
12. **Gelombang 1.4 = RETRO-5, ArchiveListing v2.**
    Pohon folder lipat dari path entri + filter nama +
    area ketuk baris ≥44px + batang ukuran/rasio per entri
    (ZIP). **Pengelompokan-ulang murni:** `data-entry-index`
    asli dan keadaan nonaktif entri zip-slip/traversal,
    terenkripsi, direktori, symlink/hardlink dipertahankan
    persis — tes Node membuktikan pemetaan indeks dan
    keadaan nonaktif identik sebelum/sesudah pohon, pada
    fixture arsip berbahaya yang sama dengan tes yang ada.
    Tool: tar-extractor-creator (M bersama),
    zip-creator-extractor (S sesudahnya).
13. **Gelombang 1.5 = RETRO-6, renderFindings berfilter.**
    Chip filter keparahan + lipat-ke-judul (ketuk membuka)
    di `src/lib/sec-pipeline/render.ts`, mengonsumsi hanya
    field laporan yang sudah ada; ekspor JSON/MD/CSV tetap
    atas **seluruh** temuan (filter adalah tampilan, bukan
    data — dinyatakan di UI bila filter aktif). Mengangkat
    19 tool pipeline; headers-audit mendapat matriks
    cakupan per-header (pola `renderCookieMatrix`) sebagai
    inti retrofitnya di sprint yang sama. Redaksi R-06
    mengikat: filter/lipat tidak boleh membuka nilai
    termasking.
14. **Gelombang 2 = RETRO-7 + RETRO-8, eliminasi kelas C.**
    RETRO-7 gambar (6): exif-viewer (laporan visual
    tergrup auto-run; JSON di CodePanel lipat),
    exif-stripper (panel diff metadata sebelum→sesudah),
    ascii-art-generator (pratinjau ASCII hidup dapat-zoom
    + salin), dpi-inspector (kartu ResultSummary auto-run),
    dpi-setter (PresetChips + kalkulator ukuran cetak
    hidup), image-to-base64 (CodePanel + statistik +
    thumbnail auto-run). RETRO-8 PDF (7): compress-pdf
    (pratinjau halaman-1 pada DPI terpilih sebelum
    komitmen), pdf-page-numbers (pratinjau cap hidup +
    grid posisi 6 sel), pdf-extract-images (galeri +
    unduh per gambar), protect-pdf (toggle tampil + meter
    kekuatan + preset izin), plus sisa B PDF yang
    menumpang fondasi RETRO-3: pdf-watermark (pratinjau
    menjadi hidup), pdf-metadata (thumbnail + simpan di
    bar lengket), pdf-extract-text (pane per halaman +
    chip + sorot cari). Sesudah RETRO-8 tidak ada kelas C
    tersisa kecuali monumen R-21.
15. **Gelombang 3 kripto = RETRO-9 (9 tool).**
    aes-gcm-encryptor (envelope ftk1 tersegmentasi visual
    + meter entropi pola password-generator; R-05/R-06),
    key-pair-generator (kartu ringkasan + CodePanel),
    post-quantum-key-generator (skala ukuran kunci +
    PresetChips ber-`aria-pressed` + label ditumpuk di
    atas select — memperbaiki cek khusus audit §8.2),
    password-hash-generator (rincian PHC terurai + preset
    OWASP + ThumbSlider parameter), base-encoder-decoder
    (6 varian kartu hidup + batang ekspansi),
    uuid-ulid-nanoid-generator (regenerasi hidup +
    inspektor anatomi BottomSheet), x509-csr-decoder
    (decode hidup + batang linimasa validitas + chip SAN),
    ssh-fingerprint-inspector (inspeksi hidup + randomart
    + banding hidup), hmac-generator (S; CodePanel tab +
    strip kekuatan + sorot diff verify).
16. **Gelombang 3 teks = RETRO-10 (6 tool).** Pola sama:
    rendering beranotasi menggantikan dump `<pre>`, acuan
    dari kategori sendiri. find-and-replace (sorot
    `<mark>` di tempat), remove-duplicate-lines (panel
    duplikat dibuang + hitungan), prefix-suffix-adder
    (baris berubah beraksen gaya diff + BottomSheet
    penomoran), string-escape-unescape (pewarnaan token
    escape + PresetChips contoh; R-07), text-reverser
    (chip grafem membalik bertransisi), lorem-ipsum-generator
    (regenerasi hidup debounce + ThumbSlider + PresetChips;
    determinisme seed + escape hatch >2MB utuh).
17. **Gelombang 3 arsip/CSV = RETRO-11 (7 tool).**
    gzip-brotli-zstd-compressor (visual ukuran/rasio di
    ResultSummary; "bandingkan semua" hanya atas sampel
    terbatasi beranggaran — bukan jalur dekompresi kedua),
    csv-column-extractor + csv-merger (pratinjau CsvGrid
    auto-refresh debounce job preview-only; kolom pertama
    matriks lengket; ↑/↓ urutan berkas FileQueue),
    qr-barcode-scanner (viewfinder: senter/ganti kamera
    via kapabilitas track, scanline animasi, vibrate +
    jeda-saat-kena, detail BottomSheet; kamera tetap
    gestur eksplisit, zxing tetap lazy, kebijakan
    data-hostil utuh — uji perangkat asli dicatat sebagai
    batasan, audit §7.11), file-splitter-joiner (S; peta
    bagian tersegmen hidup + preset ukuran),
    file-to-base64 (S; konversi otomatis + batang ekspansi
    +33% + pratinjau gambar inline), file-type-detector
    (S; chip filter vonis + strip hex + tautan hex-viewer).
18. **Gelombang 3 AppSec + developer = RETRO-12 + RETRO-13.**
    RETRO-12 (5): cvss-v4-calculator (grup chip per metrik
    menggantikan ±30 select + gauge 0–10 beranimasi;
    `buildVector`/`parseVectorToValues` tak disentuh),
    har-security-auditor (chip filter + baris ketuk detail
    BottomSheet), saml-xml-inspector (pipa hidup + kartu
    vonis + temuan ketuk menyorot baris XML),
    sbom-hygiene-auditor (cari + chip filter + baris
    detail), lockfile-hygiene-inspector (S; chip filter +
    baris menyorot temuan). RETRO-13 (4):
    code-minifier-beautifier (batang rasio + toggle diff),
    cron-parser (linimasa strip 7 hari dari data yang
    sudah dihitung + PresetChips), curl-converter
    (inspektor request KV dapat-edit memancarkan ulang
    kode), html-entities (S; strip rincian per karakter;
    aturan jangan-render-HTML tetap).
19. **Sisa gambar B + L = RETRO-14/15/16/17.**
    RETRO-14 (6): bulk-image-resizer (overlay dimensi +
    kunci rasio + PresetChips), favicon-generator (grid
    ukuran asli checkerboard), base64-to-image (tempel
    teks + decode hidup), color-palette-extractor
    (ekstraksi hidup + ketuk-salin + batang proporsional),
    image-rotator (S; ketuk-putar hidup ≥48px +
    ThumbSlider sudut), png-transparency-bg (pratinjau
    checkerboard hidup). RETRO-15 (5): image-splitter +
    sprite-slicer (overlay grid hidup, kode overlay
    bersama), ico-to-png + png-to-ico (S; grid/tangga
    ukuran auto-run), bmp-converter (S; badge format +
    auto-run + delta ukuran). RETRO-16 image-collage (L)
    dan RETRO-17 sprite-sheet-generator (L) masing-masing
    sprint tersendiri bergerbang regresi sendiri:
    pratinjau komposisi canvas hidup, urut-ulang seret
    `design/drag.ts` + ketuk-tukar/panah, kontrol
    BottomSheet mobile. Keduanya terakhir karena
    visualisasi baru, bukan pengerjaan ulang.
20. **Resolusi §10.2 — restore BeforeAfter: simpan input
    pertama berplafon.** `Job` mendapat field opsional
    `restoreInput?: { name, blob }` yang diisi **hanya**
    berkas input pertama dan **hanya bila ≤32 MiB**;
    `syncFromStore()` GenericImageTool memanggil
    `setupBA()` sesudah render hasil tersimpan bila
    restoreInput ada, dan antrean menampilkan chip berkas
    pulih itu (Proses ulang tetap butuh pilih berkas —
    dinyatakan di UI, bukan disembunyikan). Di atas plafon
    atau tanpa restoreInput: placeholder jujur pada area
    BA ("slider sebelum/sesudah tidak dipulihkan untuk
    berkas sebesar ini — hasil unduhan tetap tersedia").
    Alasan: BA adalah cacat yang terlihat pengguna;
    menyimpan seluruh batch tidak sebanding biaya memorinya,
    tetapi satu berkas berplafon menutup kasus umum
    (satu gambar) dengan biaya terikat dan terukur.
    PdfTool memakai field yang sama untuk thumbnail/grid
    halaman pertama (RETRO-3). Alternatif yang ditolak:
    placeholder saja untuk semua (murah, tetapi membiarkan
    cacat terlihat pada kasus tersering) dan simpan semua
    input (memori tak terikat pada batch). *Dapat
    dialihkan Aris saat review.*
21. **Resolusi §10.1 + §10.3 — Kategori 11 tertutup;
    sha256-hash monumen.** §10.1 selesai oleh peristiwa:
    Kategori 11 dibangun dan live 2026-12-10 (179 tool /
    13 kategori); pertanyaan gugur, dicatat tertutup.
    §10.3: `sha256-hash` **tidak disentuh** — tool referensi
    historis bukti pipeline MVP; hash-generator kelas A
    sudah melayani kebutuhan yang sama dengan standar baru.
    Ia tetap satu-satunya kelas C yang tersisa sesudah
    pass, dengan sengaja dan tercatat. Alternatif upgrade
    minimal S ditolak: paritas kosmetik tidak sebanding
    menghapus artefak historisnya. *Dapat dialihkan Aris.*
22. **Resolusi §10.4 + §10.5 + §10.6 — pengecualian
    Gelombang 4 (RETRO-18).** §10.4 hex-viewer: **waive
    NO-TOUCH, ya** (rekomendasi audit) — seleksi Pointer
    Events + mode ketuk-awal/akhir rentang + navigasi
    keyboard sungguhan (tabindex yang ada dibuat berfungsi)
    + chip lompat ≥44px; grid tervirtualisasi dan inspektor
    DataView tidak berubah. §10.5 pixelate-tool: **tambah
    mode wilayah persegi** sebagai alternatif kuas (seret
    persegi + input numerik wilayah), kontrol ≥44px;
    cacat "Reset tak membatalkan usapan terapan" yang
    dicatat audit diperbaiki di sprint yang sama (undo
    satu langkah). §10.6 markdown-editor toolbar:
    **tombol ikon-saja ≥44px** dengan `aria-label` Bahasa
    Indonesia + `title`, urutan aksi sama — label kata
    penuh adalah penyebab struktural lipatan dua baris
    (audit §8.1); ikon editor adalah konvensi yang dikenal
    dan aria-label menjaga aksesibilitas. Alternatif pil
    geser horizontal ditolak (aksi ekor tersembunyi tanpa
    affordance) dan BottomSheet ditolak (kompleksitas untuk
    8 aksi). RETRO-18 juga memuat image-cropper (handle
    area sentuh ≥44px + field numerik X/Y/W/H) dan
    qr-code-generator (bar pratinjau mini lengket mobile).
    *Ketiganya dapat dialihkan Aris saat review.*
23. **Resolusi §10.7 + §10.8 — urutan gelombang; PDF
    terenkripsi diterima.** §10.7: **urutan audit
    Gelombang 0 → 1 lebih dulu** (leverage komponen
    bersama); kekhawatiran "yang terlihat pengguna"
    dijawab dengan menaruh lima tool gambar unggulan di
    dalam RETRO-2 itu sendiri, jadi sprint kedua sudah
    menghasilkan perubahan paling terlihat (image-compressor
    hidup) tanpa mengorbankan fondasi. §10.8: **batas PDF
    terenkripsi diterima dan dinyatakan di UI** — tool
    grid/pdf-lib menampilkan pesan jujur bahwa berkas
    berpassword belum dapat dibuka tool ini dan mengarahkan
    ke unlock-pdf; perutean ke worker pdf-core (pekerjaan
    L, mengubah cakupan dan permukaan keamanan password)
    adalah proyek terpisah bila Aris menginginkannya, bukan
    bagian pass ini. Nilai password tetap hanya-di-memori.
    *Dapat dialihkan Aris saat review.*
24. **Chip #119/#122 — verifikasi-dulu, termasuk bila
    gratis.** Audit menempatkannya di luar cakupan;
    perencanaan menemukan `.dsg-chip` sudah
    `min-height:44px` tanpa override lokal (drift positif
    di atas). Keputusan: RETRO-1 mengukur chip contoh
    user-agent-parser dan chip layanan bandwidth-calculator
    di CDP 390px sebagai bagian audit sentuhnya; bila
    sudah ≥44px, item ditutup sebagai kedaluwarsa dan
    dicatat; bila ada override lokal yang ditemukan,
    memperbaikinya **termasuk** karena kelas yang sama
    dengan lintasan Gelombang 0 (biaya nol, bukan ekspansi
    cakupan). Pertanyaan sticky #116/#117 tetap di luar
    pass, keputusan terpisah Aris.
25. **Duplikat gradien TIDAK dilipat.** 8 grup duplikat
    lama tetap apa adanya selama pass (rekomendasi audit
    §9): perubahan registry kosmetik berpermukaan risiko
    berbeda dan mengotori diff sprint. Dicatat sebagai
    kandidat micro-commit terpisah kapan pun Aris mau;
    RETRO-19 mengasertikan jumlah grup duplikat tidak
    bertambah. Tidak ada gradien baru di pass ini.
26. **Kadensi milestone: per kelompok gelombang, empat
    milestone.** Rekomendasi: **M1 = RETRO-1..6**
    (Gelombang 0+1 — ±60 tool terangkat sentuhnya dan
    lima komponen bersama hidup; nilai terbesar per
    deploy), **M2 = RETRO-7..8** (kelas C punah),
    **M3 = RETRO-9..15** (sisa B per kategori),
    **M4 = RETRO-16..19** (L + pengecualian + integrasi
    akhir). Alasan: push/deploy per sprint (19×) membakar
    kartu approval dan biaya deploy tanpa nilai pengguna
    sebanding; per seluruh pass (1×) menahan ±60 tool yang
    sudah membaik berbulan-bulan dan membuat regresi sulit
    dilacak ke gelombang penyebabnya. Setiap milestone:
    push teks sejak sync base terakhir + deploy dist +
    verifikasi live arc.ai.id **dengan header** (pelajaran
    tetap), termasuk halaman wakil gelombang itu. Commit
    lokal tetap per sprint (aturan Aris), push/deploy
    hanya di milestone atas persetujuannya.
27. **Integrasi akhir = RETRO-19.** Regresi Node penuh,
    sensus responsive penuh (194 halaman × 360/390/768)
    0 meluber, audit sentuh lintas cakupan (sampel kelas
    bersama + kontrol primer 80 tool yang di-retrofit),
    asersi aritmetika R-02, asersi NO-TOUCH (diff atas 45
    tool kelas A hanya menyentuh kelas bersama Gelombang 0
    dan pengecualian RETRO-18), asersi gradien R-25,
    pencarian tidak berubah (kueri wakil peringkat 0),
    cleanup ponytail, adendum kejujuran di plan ini.
    Batasan yang tetap dicatat apa adanya: kamera scanner
    perangkat asli, perilaku Safari/Firefox, dan prompt
    izin nyata tidak terverifikasi headless.

## Register risiko → mitigasi (dari audit §7)

| Risiko | Mitigasi mengikat | Sprint |
| :--- | :--- | :--- |
| GenericImageTool radius 24 tool | Matriks asap 24 konfigurasi (field×mode×rgbaInput) sebagai gerbang; gagal satu = belum selesai | RETRO-2 |
| Pratinjau membintangi Wasm batch | Salinan diperkecil + debounce + abort terminasi job pratinjau; gerbang 100MP utuh | RETRO-2, 14–17 |
| Restore BA/antrean | restoreInput berplafon 32 MiB + placeholder jujur di atasnya (R-20) | RETRO-2, 3 |
| PDF terenkripsi dijanjikan berlebih | Batas diterima + pesan jujur + arahan unlock-pdf (R-23); password hanya-di-memori | RETRO-3, 8 |
| Jalur cetak markdown-to-pdf | Kelas A, tidak disentuh sama sekali | — |
| Kontrak Wasm beku | Presentasi saja (R-05); berhenti-lapor bila tampak butuh ubah kontrak | semua |
| Format persisten (ftk1, ASVS, Unicode) | Urai-tampilkan saja; dataset/skema tak disentuh (R-05) | RETRO-9, 18 |
| Indeks entri arsip terurut ulang | Tes pemetaan indeks + keadaan nonaktif identik (R-12) | RETRO-5 |
| Redaksi bocor ke ekspor baru | Default teredaksi/termasking; pane asli tak pernah diserialisasi (R-06) | RETRO-6, 12 |
| Penyimpanan secret baru | Dilarang; operasi lambat tetap tombol-jalan (R-06) | RETRO-9 |
| Kamera scanner eager/izin | Gestur eksplisit, zxing lazy, data-hostil utuh; uji perangkat asli = batasan tercatat | RETRO-11 |
| Fidelitas byte teks | prepareInput preserve + pengecualian whitespace utuh; >2MB utuh (R-07) | RETRO-10 |

## Urutan eksekusi

RETRO-1 (Gel. 0) → RETRO-2..6 (Gel. 1) → **milestone M1** →
RETRO-7..8 (Gel. 2) → **M2** → RETRO-9..15 (Gel. 3) →
**M3** → RETRO-16..17 (L) → RETRO-18 (Gel. 4) → RETRO-19
(integrasi) → **M4**. Detail per sprint: `tasks/plan-retro.md`;
checkbox: `tasks/todo-retro.md`. Tidak ada blocker untuk
RETRO-1; keputusan R-20..R-24 adalah keputusan kerja yang
dapat dialihkan Aris saat review perencanaan ini, bukan
blocker — sprint yang mengimplementasikannya menyebut
keputusan itu di commit-nya.

## Adendum penutup RETRO-19 (2026-12-12) — pass tuntas lokal

**Status: retrofit pass TUNTAS secara lokal.** RETRO-1..19
seluruhnya ter-commit lokal; M1–M3 live di arc.ai.id; M4
(RETRO-16..19) menunggu kartu approval Aris untuk push+deploy
(R-26) — belum ada bagian M4 yang di-push/di-deploy.

Hasil akhir terukur (detail per sprint di adendum
`tasks/todo-retro.md`): 80 dari 80 tool terencana benar-benar
di-retrofit (68 B + 12 C: gambar 24, PDF 14, developer 12,
kripto 9, teks 6, arsip/file/CSV/scanner 9, AppSec 6), plus
Gelombang 0, sprint desain GenericImageTool, dan 5
pengecualian kelas A RETRO-18. Aritmetika situs tak pernah
berubah di sprint mana pun: 179 tool / 13 kategori / sitemap
193 loc / build 194 halaman, diasertikan dari dist tiap
sprint dan sekali lagi di integrasi akhir. Regresi akhir 82
berkas/1.425 tes 0 gagal; sensus 582 pemeriksaan 0 meluber;
audit sentuh lintas 80 tool 0 pelanggaran dalam cakupan
sesudah perbaikan kelas bersama terakhir (`.field-select`
44px, `.dsg-chip` min-width 44px). Kelas C tersisa hanya
monumen `sha256-hash` (R-21, diff kosong sejak perencanaan);
40 dari 45 tool kelas A sengaja tak di-retrofit; 8 grup
duplikat gradien tetap apa adanya (R-25).

Temuan akhir yang dicatat, bukan disembunyikan: (1) strip
linimasa cron-parser — tombol hari 36,9×184px, pengecualian
inheren kelas sel hex/CSV (7 kolom ×44px tak muat pada
390px); (2) chrome situs di luar cakupan pass — tombol pin
kartu tool 30×30px dan ikon sidebar 36×36px di semua halaman,
kandidat micro-sprint chrome tersendiri bila Aris mau.

### Kejujuran + batasan headless (seluruh pass)

Semua verifikasi browser pass ini berjalan di Chromium
headless shell lewat CDP (emulasi 360/390/768px, Pointer
Events sintetis, kamera palsu, berkas uji buatan). Yang
**tidak pernah terverifikasi** di sepanjang pass dan tidak
boleh diklaim sudah:

- **Perangkat & jari asli**: sentuhan, seret, ketuk-tukar,
  handle crop/pixelate, dan gestur lain dibuktikan dengan
  Pointer Events sintetis CDP, bukan jari di ponsel nyata;
  tidak ada uji perangkat fisik, layar sentuh nyata, atau
  perilaku gulir/zoom sentuh asli.
- **Kamera asli & izin nyata**: qr-barcode-scanner hanya
  diuji dengan kamera palsu headless — prompt izin kamera
  nyata, senter fisik, ganti kamera fisik, getar
  (vibrate), dan pemindaian kode nyata di dunia nyata belum
  terverifikasi; kapabilitas track di headless absen dan UI
  menyatakannya.
- **Safari/Firefox**: tidak ada satu pun sprint yang diuji
  di Safari (termasuk iOS) atau Firefox — perilaku
  EyeDropper, WebCodecs, clipboard, unduhan, dan rendering
  di kedua mesin itu di luar bukti pass ini.
- **Clipboard & unduhan nyata**: salin-ke-clipboard dan
  unduhan berkas dibuktikan sebatas payload/blob dan
  tautan unduh di headless (sebagian dibaca kembali dari
  clipboard headless); pengalaman salin/unduh di browser
  asli pengguna — termasuk prompt izin clipboard — belum
  terverifikasi.
- **Prompt izin & notifikasi nyata**: izin kamera,
  notifikasi JobDock (tampil + klik), dan prompt browser
  lain tidak teruji di browser asli; headless shell tak
  punya subsistem notifikasi.
- **Berkas & beban dunia nyata**: fixture uji buatan
  (gambar/PDF/arsip/HAR/SBOM sintetis) membuktikan jalur,
  bukan keberagaman berkas pengguna; kinerja di perangkat
  lambat, throttling termal, dan batas memori ponsel kelas
  bawah tidak terukur.
- **Pratinjau ≠ ekspor**: pratinjau hidup gambar/PDF adalah
  salinan diperkecil/overlay yang dinyatakan UI; komposisi
  terbukti sama, piksel persis hanya pada ekspor — dan itu
  pun dibuktikan pada fixture, bukan semua masukan.

Batasan-batasan ini adalah utang verifikasi yang diketahui,
bukan cacat tersembunyi: menutupnya butuh sesi uji manual
Aris di browser/perangkat asli (kamera scanner, Safari/
Firefox, salin/unduh, notifikasi) — di luar yang bisa
dibuktikan headless dari VM ini.
