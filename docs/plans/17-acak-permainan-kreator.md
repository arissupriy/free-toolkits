# Rencana Fase 5 Ekspansi — Kategori 17: Acak, Permainan & Kreator Sosial (10 Tool)

Sumber konsep: `docs/concepts/kategori-17-acak-permainan-kreator/spec.md`
(928 baris; 10 tool: `spin-wheel`, `acak-nama`, `bracket-turnamen`,
`bingo-generator`, `dadu-koin-kartu`, `truth-or-dare`,
`og-image-generator`, `kode-ke-gambar`, `meme-generator`,
`mockup-postingan`) + indeks ekspansi
`docs/concepts/ekspansi-20261212/README.md`. Perintah pemilik
(Aris, 2026-12-12): "kerjakan semua" — **Fase 5 = Kategori 17**,
sesudah Fase 1 (Kategori 13) + Fase 2 (Kategori 14) + Fase 3
(Kategori 15) + Fase 4 (Kategori 16) selesai lokal. Live
arc.ai.id 212 tool / 16 kategori; Fase 4 (222/17) selesai lokal,
belum milestone. Dokumen ini mencatat delta keputusan
implementasi, hasil verifikasi tahap perencanaan
(2026-12-14), arsitektur modul bersama, urutan
sprint, dan gerbang; semantik per tool tetap milik spec konsep
(Single Source of Truth). Rencana sprint: `tasks/plan-acak.md` ·
Todo: `tasks/todo-acak.md`.

**Putusan headline spec yang tidak dilunakkan:** 10/10 JavaScript
native (canvas 2D + DOM + WebAudio), **nol Wasm baru, nol
dependensi baru** kecuali maksimal satu font display OFL subset
≤60 KB lazy terverifikasi (Delta D-3.6); dua bahasa desain dalam
satu kategori — panggung kelas/acara (tool 1–6, animasi adalah
produknya, pemenang hero terbaca dari bangku belakang, mode
presentasi) dan studio kreator (tool 7–10, kanvas adalah
produknya, edit WYSIWYG, unduh gambar primer); **pemenang
diputuskan CSPRNG terlebih dulu, animasi hanya berhenti pada
hasil itu** — `Math.random` hanya partikel/jitter visual;
`prefers-reduced-motion` menampilkan hasil langsung tanpa
mengubah hasil; anti-penipuan adalah fitur (`mockup-postingan`
berlabel terbakar permanen, fake-chat tanpa penanda ditolak);
tanpa pustaka template meme berhak cipta, tanpa tingkat
truth-or-dare dewasa/pasangan, tanpa halaman varian tipis per
mode.

## Basis & target aritmetika (dihitung dari komposisi)

Basis Fase 5 terverifikasi perencanaan ini (HEAD `6384c0d`, tree
bersih, registry 222 berkas `src/content/tools/*.json`):
**222 tool / 17 kategori / sitemap 240 loc / build 241 halaman**
(sitemap = tool + kategori + beranda; build = sitemap + 404).
Aritmetika spec §1.C (179→189, kategori live 13→14) superseded
oleh urutan fase — komposisinya sama, basisnya bergerak
(Delta D-1). Nomor "17" adalah nomor urut konsep ekspansi;
jumlah kategori sesudah fase ini **18**.

| Besaran | Basis | Sesudah Fase 5 | Aritmetika |
| :--- | :--- | :--- | :--- |
| Tool | 222 | **232** | 222 + 10 |
| Kategori | 17 | **18** | 17 + 1 |
| Sitemap (loc) | 240 | **251** | 232 + 18 + 1 |
| Halaman build | 241 | **252** | 251 + 1 (404) |

Shell kategori (gradien + intro + SEO title di
`src/lib/categories.ts`) mendarat di ACAK-1 bersama fondasi,
tetapi halaman kategori dibangkitkan dari registry tool
(`getStaticPaths` di `src/pages/kategori/[slug].astro`
mengelompokkan tool per kategori) — jadi kategori menjadi 18
dan loc/halaman bertambah sejak tool pertama mendarat
(ACAK-2), bukan ACAK-1. Census responsive terparameterisasi
dari `dist/` (halaman build × 3 lebar 360/390/768; akhir
Fase 5 = 252 × 3 = 756 cek) — dihitung ulang dari keluaran
audit tiap sprint, bukan diasumsikan.

| Sprint | Isi | Tool/kat. | Sitemap/build | Census |
| :--- | :--- | :--- | :--- | :--- |
| ACAK-1 | Fondasi `acak-pipeline` + shell kategori (tanpa tool) | 222/17 | 240/241 | 723 |
| ACAK-2 | `spin-wheel` + `acak-nama` | 224/18 | 243/244 | 732 |
| ACAK-3 | `dadu-koin-kartu` + `truth-or-dare` (dataset ≥300) | 226/18 | 245/246 | 738 |
| ACAK-4 | `bingo-generator` + `bracket-turnamen` | 228/18 | 247/248 | 744 |
| ACAK-5 | `og-image-generator` + `kode-ke-gambar` (refactor token) | 230/18 | 249/250 | 750 |
| ACAK-6 | `meme-generator` + `mockup-postingan` (watermark permanen) | 232/18 | 251/252 | 756 |
| ACAK-7 | Integrasi akhir (tanpa tool baru) | 232/18 | 251/252 | 756 |

Urutan mengikuti spec §8: fondasi → pasangan guru/kelas
(spin-wheel + acak-nama, membuktikan fondasi panggung) →
dadu-koin-kartu + truth-or-dare (dataset dikurasi di sprint
pemiliknya, pagar §2.6) → bingo + bracket → studio kreator
(og-image → kode-ke-gambar dengan refactor token → meme →
mockup) → integrasi. Pasangan sprint brief koordinator
dipertahankan apa adanya; tidak ada tuntutan spec yang
memaksa urutan lain.

## Status verifikasi tahap perencanaan (2026-12-14, dijalankan)

Semua butir di bawah dihitung/dibaca langsung sesi perencanaan
ini (skrip Python atas registry + `src/lib/categories.ts` +
skema/CSP/font; tanpa install, tanpa mengubah `package.json`,
tanpa kode produk). HEAD `6384c0d`, tree bersih terverifikasi.

- **Registry & slug:** 222 entri, 17 kategori registry;
  kesepuluh slug spec **nol tabrakan** terhadap registry
  aktual; nama kategori "Acak, Permainan & Kreator Sosial"
  dan slug `acak-permainan-kreator` belum ada di
  `categories.ts`. Tiga tool live tetangga batas spec §4
  terkonfirmasi ada: `random-picker` (Matematika, Statistik &
  Konversi), `screenshot-mockup` (Gambar & Grafik),
  `qr-code-generator` (Arsip, File, Biner & CSV) — target
  tautan silang dua arah.
- **Gradien:** ekstraksi regex atas `src/lib/categories.ts` =
  250 kemunculan / **240 pasangan unik** (basis 222; spec
  mengaudit 203/193 pada basis 179). Gradien kategori
  `#db2777 → #f59e0b` (pink-600 → amber-500) bebas tabrakan
  dua arah. Sepuluh pasangan per-tool usulan perencanaan
  (Delta D-9) diaudit programatik: bebas tabrakan dua arah
  terhadap 240 pasangan existing, saling unik, dan tidak ada
  yang merupakan arah balik pasangan usulan lain maupun
  gradien kategori.
- **Platform Fase 1 sudah nyata di kode** (Delta D-2):
  `faqJsonLd()` di `src/lib/seo.ts` (FAQ tampil = FAQ schema,
  kosong → tanpa schema), blok FAQ terlihat di
  `src/layouts/ToolLayout.astro`, `faq` + `tags` + `seoTitle`
  di skema `src/content.config.ts`. **Bagian tautan silang
  eksplisit di bawah workspace juga sudah ada polanya** dari
  Fase 1–4: peta `CROSS_LINKS` di `src/pages/tools/[slug].astro`
  ditambahkan ke daftar "Alat Terkait" ToolLayout (se-kategori
  maks. 8 alfabetis + entri CROSS_LINKS sesudahnya, dirender
  di bawah workspace). Jadi prasyarat §8 spec **tidak ada yang
  tersisa sebagai pekerjaan platform** — fase ini hanya
  menambah entri CROSS_LINKS per sprint + tautan balik tool
  live di ACAK-7. CSP `public/_headers` saat ini
  `connect-src 'self' blob: data:`, `font-src 'self' data:`,
  `img-src 'self' blob: data:` — fase ini tidak mengubahnya
  dan tidak menambah origin.
- **Sitemap basis:** `public/sitemap.xml` memuat tepat 240
  `<loc>` — konsisten dengan komposisi 222 + 17 + 1.
  `scripts/generate-sitemap.mjs` membangkitkan sitemap +
  robots + llms.txt dari registry yang sama saat build —
  tidak ada daftar manual yang bisa tertinggal; jumlahnya
  diverifikasi tiap sprint.
- **RNG adil sudah ada dan teruji** (Delta D-4):
  `src/lib/math-pipeline/random.ts` mengekspor
  `randomIntBelow`/`randomInt` (CSPRNG + rejection sampling
  BigInt, sumber byte dapat disuntikkan untuk tes),
  `shuffled` (Fisher–Yates), `rollDie`, `flipCoin`,
  `weightedIndex` — pola live `random-picker`. Fondasi fase
  ini memakai ulang modul itu, bukan menulis RNG kedua.
- **Tokenizer highlight sudah murni dan dites Node**
  (Delta D-7): `src/lib/dev-pipeline/highlight.ts` (246
  baris, bahasa json/go/ts/xml/sql/yaml/toml) mengekspor
  `highlightCode()` beroutput HTML `<span>`; refactor aliran
  token ACAK-5 adalah pekerjaan nyata yang direncanakan,
  bukan asumsi.
- **Font existing:** `public/fonts/` memuat Inter
  (48.256 B) + JetBrains Mono (31.432 B) woff2 self-host —
  tetapi **teks lisensi OFL untuk keduanya belum ada di
  repo** (yang ada OFL-Caveat/DancingScript/GreatVibes dari
  kategori lain). Verifikasi + pencatatan lisensi Inter/
  JetBrains Mono adalah pekerjaan ACAK-5 sebelum diklaim di
  halaman (spec §3.B, U3). Font display tambahan belum
  dipilih/di-probe — anggaran ≤60 KB subset, UNVERIFIED
  sampai di-probe (Delta D-3.6).
- **pdf-lib sudah dependensi proyek** (`^1.17.1`, diimpor
  dinamis di `src/lib/pdf-pipeline/pdflib-engine.ts`, chunk
  hanya di halaman pemakai) — lembar bingo PDF ACAK-4
  memakainya lazy, nol dependensi baru.

## Delta & keputusan (nomor, dapat diarahkan ulang Aris)

### Delta D-1 — Basis aritmetika spec superseded oleh urutan fase

Spec §1.C menghitung dari basis live saat konsep ditulis
(179/13/193/194 → 189/14/204/205). Fase 1–4 mendarat lebih
dulu, jadi basis Fase 5 adalah 222/17/240/241 dan targetnya
**232/18/251/252** (delta kategori tetap +10 tool, +1 kategori,
+11 loc, +11 halaman, persis catatan spec §1.C). Angka final
diassert dari `dist/` tiap sprint, bukan disalin dari dokumen
ini.

### Delta D-2 — Prasyarat platform spec §8 sudah selesai; nol sprint platform

Ketiga prasyarat spec §8/§3.C terverifikasi nyata di kode
(perencanaan di atas): (1) field `faq` + FAQ terlihat +
`FAQPage` JSON-LD (Fase 1); (2) field `tags` di skema registry
(Fase 1) — tool baru menulis `keywords` = `tags` **identik**
(gabungan istilah spec §2 keywords + tags, satu daftar yang
sama di kedua field, pola Fase 1–4) agar dua jalur pencarian
(palet SiteNav + indeks search.wasm) konsisten; (3) bagian
tautan silang eksplisit di bawah workspace = peta
`CROSS_LINKS` Fase 1–4 yang dirender sebagai "Alat Terkait"
di bawah workspace. Yang direncanakan fase ini hanyalah
entri CROSS_LINKS per tool spec §2 (ditambah di sprint
pemiliknya, tanpa tautan mati di commit mana pun) + tautan
balik dari `random-picker`, `screenshot-mockup`, dan
`qr-code-generator` di ACAK-7 beserta kalimat pembeda dua
arah spec §4. Audit gradien per-tool (prasyarat indeks
ekspansi) selesai di perencanaan ini (Delta D-9), diaudit
ulang di ACAK-7 terhadap `categories.ts` akhir.

### Delta D-3 — Keputusan pemilik spec §7 diambil sesuai rekomendasi

Aris mendelegasikan lewat "kerjakan semua"; keenam rekomendasi
spec §7 diambil apa adanya, tercatat di sini sebagai delta yang
dapat diarahkan ulang kapan pun sebelum sprint pemiliknya:

1. **Dataset truth-or-dare ≥300 kartu orisinal** Bahasa
   Indonesia (Truth/Dare × Keluarga/Teman), pagar kurasi
   §2.6, tanpa tingkat dewasa/pasangan. Bukan 200 — risiko
   pengulangan terasa kalah oleh pekerjaan konten sekali
   jalan; kontrak kurasi Delta D-6, sprint ACAK-3.
2. **Konfeti nyala, suara nyala setelah gestur:** konfeti
   bawaan nyala (dapat dimatikan, mati otomatis pada
   `prefers-reduced-motion`), suara WebAudio sintesis bawaan
   nyala **hanya sesudah gestur pengguna pertama** dengan
   saklar bisu terlihat yang diingat lokal
   (`free.acak.prefs.v1`); tidak ada suara saat halaman
   dimuat, tidak ada AudioContext sebelum gestur.
3. **Watermark mockup permanen terbakar** ke gambar hasil
   `mockup-postingan`, tidak dapat dimatikan/dihapus dari UI
   mana pun (termasuk tidak ada keadaan editor "bersih");
   pil "MOCKUP" pada bingkai + watermark "MOCKUP — contoh
   tampilan" pada berkas ekspor, dibuktikan pada berkas
   hasil ACAK-6/ACAK-7. Ini pembeda etis kategori.
4. **`acak-nama` & `dadu-koin-kartu` multi-mode satu slug**
   masing-masing (Pilih Nama/Bagi Kelompok dengan anchor
   `#bagi-kelompok`; Dadu/Koin/Kartu tab meja permainan),
   H2 + paragraf + FAQ per mode di bawah workspace;
   pemisahan halaman hanya berbasis data Search Console
   kelak, bukan tebakan.
5. **Bracket v1 eliminasi tunggal 2–64 peserta** dengan bye
   berlabel; double elimination + round robin dinilai
   sesudah v1 live dan dipakai, tidak dijanjikan di UI.
6. **Maksimal satu font display OFL subset ≤60 KB lazy**
   untuk meme/judul OG, lisensi terverifikasi dari sumber
   resmi + teks lisensi dicatat di repo, self-host subset
   woff2 (latin + tanda baca Indonesia), dimuat hanya di
   tool pemakai. Probe ukuran subset di ACAK-5 (sebelum
   og-image/meme memakainya); **bila probe gagal/melebihi
   anggaran, pakai Inter tebal saja** — anggaran tidak
   dilonggarkan diam-diam dan tidak ada font kedua aksen
   (spec §3.B mengusulkan maks. dua; rekomendasi §7.6
   mengikat satu).

### Delta D-4 — Kontrak keadilan (mengikat, tes-proven)

- **Satu sumber keacakan penentu hasil:**
  `src/lib/math-pipeline/random.ts` yang sudah live
  (`randomIntBelow` rejection sampling tanpa bias modulo,
  `shuffled` Fisher–Yates, `rollDie`, `flipCoin`).
  `acak-pipeline` (Delta D-5) **memakai ulang** modul itu —
  tidak ada implementasi RNG kedua, tidak menyentuh modul
  keamanan password (#70) yang kontraknya berbeda.
- **Pemenang diputuskan sebelum animasi:** roda, kocok nama,
  bagi kelompok, dadu, koin, kocokan kartu, urutan panggilan
  bingo, permutasi truth-or-dare, seeding acak bracket —
  semuanya ditarik CSPRNG dulu; animasi berhenti pada hasil
  itu; ketuk-untuk-melewati dan `prefers-reduced-motion`
  **tidak mengubah hasil** (dibuktikan smoke: hasil sama
  dengan/ tanpa lewati pada stub sumber byte deterministik).
- `Math.random` dilarang untuk hasil; hanya partikel konfeti,
  jitter visual di dalam segmen, dan "acak template"
  inspirasi og-image (dilabeli). Gerbang grep per sprint:
  `Math.random` tidak muncul di jalur penentu hasil
  `acak-pipeline`/komponen kategori ini di luar daftar putih
  visual yang dinyatakan.
- **Tes Node distribusi/bias/tepi** (sumber byte stub
  deterministik yang sudah didukung `random.ts`): rejection
  sampling menolak nilai ≥ limit (bukan modulo), distribusi
  `randomIntBelow`/`rollDie`/`flipCoin` dalam toleransi
  chi-square longgar yang dinyatakan, Fisher–Yates
  menghasilkan permutasi utuh tanpa duplikat/hilang,
  sampling tanpa pengulangan, keseimbangan bagi kelompok
  selisih ≤1 untuk semua pasangan (n, k) yang diuji,
  keunikan kartu bingo (hash), bye bracket untuk semua
  n 2–64, permutasi panggilan bingo 1–75 utuh.
- Kejujuran di UI: segmen sama besar = peluang sama
  dinyatakan; duplikat nama memperingatkan peluang berlipat
  (tidak digabung diam-diam); riwayat sesi adalah catatan,
  bukan bukti keadilan/prediksi; disclaimer undian terlihat
  di bawah workspace tool panggung (bukan perjudian/undian
  resmi/keputusan diatur hukum); pengguna yang butuh peluang
  berbobot/audit diarahkan ke `random-picker` dengan kalimat
  pembeda yang sama dua arah.

### Delta D-5 — Arsitektur modul bersama tipis (ponytail)

Mekanisme bersama boleh; presentasi generik tidak — panggung
dan studio tetap punya bahasanya sendiri per tool (spec §1.A,
standar pemilik). Fondasi ACAK-1 dibangun **setipis yang
dipakai pasangan tool pertama**, lalu ditumbuhkan hanya oleh
kebutuhan nyata sprint berikutnya (tanpa abstraksi untuk
nanti):

- `src/lib/acak-pipeline/` — pembungkus RNG adil di atas
  `math-pipeline/random.ts` (Delta D-4: pilih pemenang,
  kocok, bagi kelompok seimbang, sampling tanpa pengulangan
  sebagai fungsi murni dites Node), pengurai daftar nama
  bersama (baris/koma/kolom spreadsheet, deteksi duplikat,
  baris kosong terhitung, simpan lokal `free.<slug>.v1`
  dapat dihapus — dipakai spin-wheel, acak-nama, bracket,
  mode giliran truth-or-dare), konfeti DIY canvas
  (±100–150 baris, gravitasi/putaran, palet kategori,
  `prefers-reduced-motion` mati, tidak memblokir interaksi,
  berhenti sendiri), suara DIY WebAudio sintesis (tick roda,
  ketukan dadu, fanfare pendek, flip kartu; nol berkas audio,
  volume rendah, saklar bisu diingat, lahir hanya dari
  gestur — Delta D-3.2), mode presentasi (fullscreen
  diprobe + fallback panggung tanpa chrome halaman,
  tipografi hero, kontrol ≥56px, Esc/ketuk keluar; dipakai
  tool 1, 2, 3, 4, 6), ekspor gambar hasil (canvas
  offscreen → PNG/JPG, nama berkas bermakna, salin gambar
  di belakang probe `ClipboardItem`, salinan jujur unduhan
  iOS ke Files).
- Komponen per tool `src/components/tools/<Nama>Tool.astro`,
  registry `src/content/tools/<slug>.json` (category "Acak,
  Permainan & Kreator Sosial", `compiler: "js"`, `wasm: ""`),
  pendaftaran komponen + entri CROSS_LINKS di
  `src/pages/tools/[slug].astro`, gradien di
  `src/lib/categories.ts`, glyph di `src/lib/glyphs.ts`,
  dataset truth-or-dare di `src/data/` (Delta D-6), tes
  `tests/acak-acak<N>.test.mjs` + `tests/acak-acak<N>-smoke.mjs`.
- Tanpa bg-jobs/Worker/Wasm: semua animasi main thread dengan
  anggaran frame dijaga (`requestAnimationFrame` berhenti
  saat animasi selesai/halaman tersembunyi; konfeti berhenti
  sendiri). Grafik/render canvas tulisan tangan pola proyek —
  nol library konfeti/suara/bracket/highlight baru.
- Penyimpanan default tanpa simpan; yang disimpan hanya
  daftar nama, keadaan bracket, pertanyaan kustom
  truth-or-dare, preferensi suara/konfeti — semuanya lokal
  `free.*.v1`, dinyatakan di UI, dapat dihapus satu klik.
  Riwayat hasil hidup di memori halaman. Gambar unggahan
  pengguna (meme/OG/mockup) dibaca lokal via File API/object
  URL, tidak pernah dikirim, object URL dicabut saat diganti/
  ditinggalkan.
- Chunk JS per halaman tool diukur dari `dist/` (raw+gzip)
  dan dilaporkan tiap sprint; beranda/katalog/kategori 0
  chunk kategori ini dan 0 `.wasm` baru; dataset
  truth-or-dare + font display lazy hanya di halaman
  pemakainya.

### Delta D-6 — Dataset truth-or-dare: kontrak kurasi (ACAK-3)

- **≥300 kartu orisinal** Bahasa Indonesia ditulis proyek
  (bukan menyalin/menerjemahkan daftar situs lain — lisensi
  dan kualitasnya tak terverifikasi), terbagi Truth/Dare ×
  Keluarga/Teman dengan jumlah per sel dinyatakan di berkas
  dataset; tidak ada sel yang tipis secara diam-diam (target
  kerja ≥75 per sel agar total ≥300 seimbang — angka akhir
  hasil kurasi dilaporkan apa adanya, U7).
- Pagar kurasi §2.6 mengikat tertulis di berkas dataset +
  catatan kurasi repo: tanpa konten seksual/romantis
  eksplisit, tanpa alkohol/rokok, tanpa tantangan berbahaya
  fisik, tanpa mempermalukan/merendahkan, tanpa SARA, tanpa
  memaksa membuka rahasia pribadi sensitif (kata sandi,
  keuangan, kesehatan). Tingkat Teman lebih jenaka/menantang
  sosial, pagar sama. Setiap kartu melewati checklist kurasi
  sebelum masuk; provenans (metode, tanggal, jumlah per sel,
  pernyataan orisinal) dicatat seperti dataset kata typing
  Fase 4, siap direview Aris.
- **Tes skema + kata terlarang** di Node: skema kartu
  (id unik, jenis, tingkat, teks non-kosong dalam batas
  panjang terbaca panggung), jumlah total ≥300 dan per sel
  sesuai catatan, tanpa duplikat teks ternormalisasi, daftar
  kata/frasa terlarang pagar §2.6 (alkohol/rokok/seksual/
  SARA/berbahaya) nol temuan — daftar terlarang itu sendiri
  direview sebagai bagian kurasi, bukan dianggap bukti
  keamanan mutlak.
- Perilaku sesi: permutasi CSPRNG per tumpukan/tingkat,
  kartu tidak berulang dalam sesi sampai habis lalu
  dinyatakan + tawar kocok ulang; pertanyaan kustom pengguna
  tersimpan lokal berlabel "kartu buatanmu", tanggung jawab
  pengguna; tidak ada input jawaban sama sekali (dinyatakan).

### Delta D-7 — Refactor aliran token kode-ke-gambar (ACAK-5)

- `highlight.ts` saat ini mengembalikan HTML `<span>` dari
  tokenizer per karakter/per baris. ACAK-5 memfaktorkan
  tokenizer menjadi **fungsi token murni**
  (`tokenize(code, lang) → {type, text}[]`, tanpa DOM,
  dites Node) yang dikonsumsi dua permukaan: renderer HTML
  existing (output harus **identik byte-per-byte** untuk
  fixture bahasa existing json/go/ts/xml/sql/yaml/toml —
  gerbang regresi fixture sebelum/sesudah refactor) dan
  renderer canvas `kode-ke-gambar`.
- Penambahan bahasa (python, php, java, bash — set kata kunci
  pada tokenizer yang sama) hanya bila tiap bahasa membawa
  fixture tesnya sendiri; bahasa tak dikenal dirender polos
  berlabel "tanpa pewarnaan", tidak menebak. Jalur DOM +
  foreignObject SVG→canvas ditolak (rapuh CSP/font, tak
  deterministik) sesuai spec §2.8.
- Font kode JetBrains Mono self-host existing; render ekspor
  menunggu `FontFace` + `document.fonts.ready` agar hasil
  tidak pernah font fallback diam-diam (berlaku semua editor
  kreator ACAK-5/ACAK-6).

### Delta D-8 — SEO per tool dari spec §2 (mengikat tiap registry)

Pola halaman ToolLayout berlaku: deskripsi ringkas di atas,
workspace langsung, detail lengkap + FAQ di bawah workspace.
Per tool, registry menulis: `seoTitle` + `title`/H1 + meta/
deskripsi dari draf spec §2 (draf konsep — penulisan final
mengikuti pola registry, intent tidak berubah; slug mengikuti
query spec §3.C), `keywords` = `tags` identik (Delta D-2;
gabungan keywords + tags spec §2), FAQ **5 butir** (4 pertanyaan
spec §2 + 1 pertanyaan batas/kejujuran tool itu — mis.
disclaimer undian, watermark tak terhapus, tanpa template
meme terkenal — tampil = schema `FAQPage` persis, tanpa FAQ
khusus mesin), `howTo` sesuai alur nyata tool. Mode multi-mode
adalah anchor/H2 + paragraf + FAQ per mode, bukan URL
terpisah (Delta D-3.4). Kata "fake/palsu" tidak dipakai di
title/keywords `mockup-postingan` (intent mockup sah).
Tautan internal: entri CROSS_LINKS spec §2 per tool di sprint
pemiliknya (tanpa tautan mati); **tautan balik** dari
`random-picker` (→ spin-wheel/acak-nama/dadu-koin-kartu +
kalimat pembeda §4.A), `screenshot-mockup` (→
og-image-generator/mockup-postingan), dan `qr-code-generator`
(→ og-image-generator) adalah pekerjaan ACAK-7 — satu entri
per halaman lama, bukan retrofit diam-diam. Intro kategori
`CATEGORY_INTROS` + `CATEGORY_SEO_TITLES` dari draf spec §3.C
(sudut panggung + studio, privasi zero-upload, kejujuran
CSPRNG; title "Acak, Permainan & Kreator Sosial — Tool Gratis
Online"); llms.txt + sitemap bertambah dari registry yang
sama lewat generator build, jumlahnya diverifikasi (ACAK-7).

### Delta D-9 — Gradien per-tool usulan perencanaan (ter-audit)

Pasangan kategori `#db2777 → #f59e0b` (pink-600 → amber-500,
spec §1.B). Usulan per-tool perencanaan ini, ter-audit
programatik bebas tabrakan dua arah terhadap 240 pasangan
existing + saling unik + bukan arah balik satu sama
lain/kategori:

| Tool | Gradien usulan |
| :--- | :--- |
| `spin-wheel` | `#db2777 → #f97316` |
| `acak-nama` | `#e11d48 → #f59e0b` |
| `bracket-turnamen` | `#be185d → #ea580c` |
| `bingo-generator` | `#c026d3 → #f59e0b` |
| `dadu-koin-kartu` | `#dc2626 → #b45309` |
| `truth-or-dare` | `#a21caf → #db2777` |
| `og-image-generator` | `#db2777 → #2563eb` |
| `kode-ke-gambar` | `#7c2d12 → #db2777` |
| `meme-generator` | `#f97316 → #a21caf` |
| `mockup-postingan` | `#9d174d → #f97316` |

Glyph: satu glyph khusus per slug di `src/lib/glyphs.ts`
(kanvas 24×24, flat/filled `currentColor`, live area 2..22),
10/10 unik diaudit ACAK-7.

### Delta D-10 — Batas overlap ditegakkan, bukan diduplikasi

- `random-picker` (live) tetap rumah audit: angka, dadu
  d4–d100, koin statistik, roda berbobot persen eksplisit.
  Kategori ini: roda segmen sama besar panggung kelas +
  eliminasi + presentasi, daftar nama + bagi kelompok, meja
  d6 visual + koin + **kartu remi** (kapabilitas baru).
  Kalimat pembeda sama di kedua arah; risiko kanibalisasi
  query "dadu online"/"spin wheel" dicatat U2, mitigasi
  diferensiasi intent title/H1/H2/FAQ.
- `screenshot-mockup` (live) memberi bingkai pada screenshot
  existing; `og-image-generator` menyusun banner dari
  teks/template/logo; `mockup-postingan` menyusun contoh
  postingan generik berlabel. Tidak ada primitif bingkai
  dibangun ulang; saling ditautkan.
- `qr-code-generator` (live) tetap satu-satunya generator QR;
  editor kreator hanya menerima QR sebagai gambar tempelan
  pengguna. Kategori ini tidak membangun QR sendiri.
- Ditolak permanen (spec §5): fake-chat/fake-post tanpa
  penanda, credit-card generator, tingkat truth-or-dare
  dewasa/pasangan, pustaka template meme terkenal/aset
  platform (logo, lencana terverifikasi), halaman varian
  tipis per mode, goyang perangkat (devicemotion) v1
  dadu-koin-kartu (izin sensor + aksesibilitas; kandidat
  kelak, bukan janji UI).

## Peta tool → sprint → mekanisme penentu

| Tool | Sprint | Mekanisme penentu | Kelas mobile |
| :--- | :--- | :--- | :--- |
| `spin-wheel` | ACAK-2 | Canvas roda + RNG dulu baru sudut berhenti, flick, presentasi | Mobile-valid penuh, PUTAR ≥56px |
| `acak-nama` | ACAK-2 | Fisher–Yates + bagi seimbang ≤1, chip, salin WhatsApp | Mobile-valid penuh, KOCOK ≥56px |
| `dadu-koin-kartu` | ACAK-3 | CSS 3D/canvas dadu-koin, kartu vektor sendiri, kocok Fisher–Yates | Meja ketuk raksasa, aksi ≥56px |
| `truth-or-dare` | ACAK-3 | Dataset ≥300 orisinal, flip 3D, permutasi tanpa ulang sesi | Kartu penuh layar, TRUTH/DARE ≥64px |
| `bingo-generator` | ACAK-4 | Kartu unik ter-hash, lembar cetak canvas + pdf-lib lazy, pemanggil permutasi | Sel ≥44px, PANGGIL ≥56px |
| `bracket-turnamen` | ACAK-4 | Layout kolom + garis SVG, bye 2–64, ekspor canvas model | Geser snap per babak + daftar alternatif |
| `og-image-generator` | ACAK-5 | Canvas template data, auto-fit teks, FontFace, salin meta tag | Seret jari + nudge, chip ≥44px |
| `kode-ke-gambar` | ACAK-5 | Refactor aliran token highlight.ts, render canvas token | Tempel clipboard alur utama, pratinjau lengket |
| `meme-generator` | ACAK-6 | Canvas strokeText/fillText, font display OFL, gambar pengguna saja | Seret teks + cubit/slider setara |
| `mockup-postingan` | ACAK-6 | Canvas generik sendiri, watermark terbakar permanen | Editor kreator, unduh zona ibu jari |

## Strategi pengujian (mengikat semua sprint)

- **Node unit:** logika murni diekstrak dan diuji tanpa
  browser — RNG rejection/distribusi/bias/tepi + Fisher–Yates
  + sampling tanpa pengulangan (Delta D-4), pengurai daftar
  nama (baris/koma/kolom, duplikat, baris kosong terhitung),
  keseimbangan bagi kelompok selisih ≤1, sudut berhenti roda
  dari pemenang, model bracket (bye semua n 2–64, majukan
  pemenang, seri ditolak, reset babak terkait), kartu bingo
  (rentang kolom B-I-N-G-O, tengah bebas, keunikan hash, kata
  kustom ≥24 unik), permutasi panggilan 1–75, tumpukan kartu
  52(+2 Joker) tanpa pengulangan sampai habis, dataset
  truth-or-dare skema + kata terlarang + jumlah per sel
  (Delta D-6), tokenizer aliran token + fixture HTML identik
  (Delta D-7), auto-fit teks OG berhenti di minimum terbaca,
  watermark mockup hadir pada model render ekspor.
- **CDP smoke + screenshot:** per tool keadaan
  berinteraksi/terisi desktop + mobile 390px diperiksa mata
  sebelum commit (roda berhenti di pemenang hero, kelompok
  terbagi grid, dadu/koin/kartu hasil hero, kartu truth-or-dare
  terbalik, lembar bingo + papan pemanggil, bracket juara,
  kanvas OG/kode/meme/mockup terisi) — bukan halaman kosong,
  bukan metrik CDP saja. Keadaan jujur kelas satu ikut
  di-smoke/di-screenshot: daftar kosong/duplikat/terlalu
  banyak, tumpukan/kartu/nomor habis, teks terlalu panjang,
  gambar terlalu besar, fullscreen/clipboard tidak didukung.
  Sentuh ≥44px, primer ≥52px (PUTAR/KOCOK/PANGGIL ≥56px,
  TRUTH/DARE ≥64px) **terukur rendered**, bukan diasumsikan
  dari CSS; gestur (flick, seret, cubit, swipe) beralternatif
  tombol/input setara; `prefers-reduced-motion` hasil
  langsung tanpa mengubah hasil. CSS untuk elemen yang dibuat
  JS wajib root-anchored `:global` (pelajaran retrofit: CSS
  scoped Astro tidak mencapai elemen JS).
- **Keadilan/privasi:** smoke membuktikan hasil ditentukan
  sebelum animasi (stub sumber byte → pemenang sama dengan
  animasi penuh, dilewati, dan reduced-motion), 0 request
  eksternal per halaman tool baru, CSP/`_headers` diff nol,
  tidak ada AudioContext/suara sebelum gestur, gambar
  unggahan tidak pernah meninggalkan perangkat (0 request
  sesudah unggah/tempel), watermark hadir di berkas ekspor
  mockup yang benar-benar diunduh smoke.
- **Census + aritmetika dist:** responsive audit 0 meluber
  (halaman build × 360/390/768, dihitung ulang tiap sprint;
  akhir 756, termasuk keadaan terisi: roda 100 segmen,
  bracket 64, papan bingo 75, editor kreator), aritmetika
  tool/kategori/sitemap/build dari `dist/` tiap sprint,
  llms.txt memuat tool baru + seksi kategori.
- **Pencarian dua jalur:** kueri representatif tiap tool
  posisi 0 di palet SiteNav DAN indeks search.wasm;
  keywords = tags identik; FAQ tampil = schema = registry
  (audit programatik ACAK-7).
- **Tautan mati + lazy:** asersi nol tautan mati
  `/tools|/kategori` seluruh dist; beranda/katalog/kategori
  0 `.wasm`/`wasm_exec` dan 0 chunk kategori ini; chunk lazy
  per halaman (termasuk dataset truth-or-dare, pdf-lib bingo,
  font display) diukur raw+gzip dari dist.
- **Regresi:** `node --test tests/*.test.mjs` hijau,
  `npm run build` EXIT terverifikasi (`astro check` tidak
  dipakai — hang di VM ini; `astro build` adalah gerbangnya).

## Register risiko

| # | Risiko | Dampak | Mitigasi / gerbang |
| :--- | :--- | :--- | :--- |
| R-1 | Animasi menentukan/mengubah hasil (roda berhenti bukan di pemenang RNG) | Klaim adil runtuh di depan kelas | Delta D-4: RNG dulu, sudut dari pemenang, smoke stub byte tiga jalur animasi hasil sama |
| R-2 | Bias modulo / `Math.random` menyelinap ke jalur hasil | Keacakan tak dapat dipertahankan | Satu modul RNG existing, gerbang grep daftar putih visual, tes distribusi/bias Node |
| R-3 | Dataset truth-or-dare menyalin incumbent / lolos pagar kurasi | Hak cipta + keamanan konten kelas/keluarga | Delta D-6: orisinal, checklist, tes skema + kata terlarang, provenans, review Aris |
| R-4 | Watermark mockup bisa dimatikan/dihindari lewat jalur ekspor lain | Tool jadi fake-post generator | Delta D-3.3: terbakar di model render, tanpa keadaan bersih, bukti berkas ekspor smoke |
| R-5 | Template meme/aset platform berhak cipta masuk | Pelanggaran hak cipta | Delta D-10: gambar pengguna + elemen buatan sendiri saja, dinyatakan di UI |
| R-6 | Font display subset >60 KB / lisensi tak terverifikasi | Anggaran/lisensi dilanggar diam-diam | Probe ACAK-5 sebelum pakai; gagal = Inter tebal; teks lisensi dicatat repo |
| R-7 | Refactor token mengubah output highlight existing | Regresi tool developer live | Delta D-7: fixture HTML identik byte-per-byte gerbang sebelum canvas dibangun |
| R-8 | Kanibalisasi `random-picker` ("dadu online", "spin wheel") | Dua halaman berebut intent sama | Delta D-10 diferensiasi intent + kalimat pembeda dua arah; U2 data Search Console |
| R-9 | Fullscreen/clipboard gambar absen (iOS Safari dll.) | Presentasi/salin gambar rusak | Probe runtime + fallback panggung/salin teks berlabel; tombol absen, bukan gagal |
| R-10 | Animasi fisika berat di HP kelas bawah (roda 100, bracket 64, konfeti) | Panggung tersendat di kelas nyata | Anggaran frame, reduced-motion, census keadaan terisi; U6 perangkat nyata |
| R-11 | Chunk kategori/dataset/font bocor ke beranda/katalog | Halaman muka berat, lazy rusak | Gerbang tiap sprint: 0 chunk kategori + 0 wasm baru di beranda/katalog |
| R-12 | Build ±23 menit + runtime restart | Gerbang palsu / dist setengah jadi | Satu build sekali jalan, tidak pernah dua build bersamaan; verifikasi EXIT + isi dist sebelum rebuild |

## UNVERIFIED yang diwariskan (spec §6 — jangan dikutip sebagai fakta)

Register spec §6 dibawa utuh; tiap butir hanya boleh menjadi
fakta UI/SEO/plan sesudah diverifikasi dengan cara yang disebut.
Hasil verifikasi masuk adendum ACAK-7 sebagai fakta bertanggal.

| # | Butir | Cara verifikasi |
| :--- | :--- | :--- |
| U1 | Volume pencarian semua intent spec §2 | Data keyword planner/Search Console sesudah live; sampai itu prioritas kualitatif pola query + incumbent |
| U2 | Kanibalisasi `dadu-koin-kartu`/`spin-wheel` vs `random-picker` | Data Search Console sesudah live; mitigasi diferensiasi intent Delta D-10 |
| U3 | Ukuran subset font display (anggaran ≤60 KB) + teks lisensi OFL Inter/JetBrains Mono di repo | Probe subset + verifikasi lisensi sumber resmi di ACAK-5; gagal probe = Inter tebal (Delta D-3.6) |
| U4 | Lisensi/ukuran library konfeti bila DIY ditolak | Tidak relevan selama DIY Delta D-5 dipertahankan; library hanya sesudah probe tarball + lisensi |
| U5 | Fullscreen presentasi iOS Safari + clipboard gambar `ClipboardItem` lintas browser | Probe runtime + fallback dirancang; matriks pasti hanya perangkat nyata Aris |
| U6 | Kualitas animasi fisika (roda, dadu 3D, flip) di HP kelas bawah | Screenshot + census keadaan terisi headless; rasa nyata hanya perangkat nyata |
| U7 | Jumlah kartu truth-or-dare lolos kurasi pada target ≥300 | Hasil kurasi ACAK-3 dilaporkan apa adanya per sel (Delta D-6); target bukan hasil |

## Gerbang setiap sprint (Definition of Done repo + aturan pemilik)

Build lolos (`npm run build`, EXIT terverifikasi) · regresi
`node --test tests/*.test.mjs` hijau · census responsive
0 meluber (halaman build × 3 lebar, dihitung ulang) ·
aritmetika dari `dist/` · beranda/katalog 0 `.wasm`/`wasm_exec`,
0 chunk kategori ini, **0 Wasm baru, 0 dependensi baru** kecuali
font display OFL ≤60 KB terverifikasi · CSP tidak berubah,
0 request eksternal (smoke CDP) · tes Node RNG/distribusi/bias
+ logika sprint hijau · label kejujuran/disclaimer tampil di
workspace · screenshot desktop + mobile keadaan berinteraksi
(termasuk keadaan jujur/gagal) diperiksa mata sebelum commit ·
sentuh ≥44px, primer ≥52px terukur rendered, `:global`
root-anchored untuk elemen JS, gestur beralternatif
non-gestur, `prefers-reduced-motion` tanpa mengubah hasil ·
FAQ 5 tampil = schema persis, keywords = tags identik ·
pencarian dua jalur posisi 0 kueri representatif · nol tautan
mati · commit lokal Bahasa Indonesia per unit terverifikasi;
push + deploy hanya per milestone atas persetujuan Aris.

**Catatan lingkungan (mengikat eksekutor):** build ±23 menit —
satu build sekali jalan, **tidak pernah dua build bersamaan**;
toolchain di `~/.local/toolchains/` (PATH + `GOTMPDIR` sesuai
pola fase sebelumnya; kategori ini nol Wasm tetapi build situs
tetap membangun modul Wasm existing); `astro build` adalah
gerbang, `astro check` hang di VM ini dan tidak dipakai;
verifikasi EXIT + isi `dist/` sebelum menyimpulkan apa pun dari
build; header respons live diverifikasi sesudah deploy
milestone (pelajaran CSP 2026-12-06), bukan hanya status/konten.

*Dokumen perencanaan ini tidak membangun tool apa pun, tidak
menginstall dependensi/font, dan tidak mengubah kode
produk/package. Langkah berikutnya: ACAK-1 fondasi
`acak-pipeline` + shell kategori.*

---

## Adendum ACAK-7 — status akhir Fase 5 (14 Desember 2026)

Kategori 17 selesai lokal: 10/10 tool, aritmetika akhir
232 tool / 18 kategori / sitemap 251 / build 252 terassert dari
`dist/` (tes `tests/acak-acak7.test.mjs`), tautan balik tiga
tool live lengkap dua arah dengan kalimat pembeda spec §4
(random-picker → spin-wheel/acak-nama/dadu-koin-kartu;
screenshot-mockup → og-image-generator/mockup-postingan;
qr-code-generator → og-image-generator; CROSS_LINKS + kalimat
workspace), nol tautan mati seluruh dist, FAQ 5 tampil =
schema = registry 10/10, keywords = tags identik, gradien
kategori + 10 per-tool dan glyph bebas tabrakan dua arah,
pencarian palet + wasm posisi 0 kueri representatif 10 tool +
regresi tetangga (screenshot mockup, qr code generator, angka
acak tetap tool lama). `Math.random` hanya daftar putih visual:
partikel konfeti (`konfeti.ts`) + inspirasi template OG
berlabel (`OgImageTool.astro`) — jalur hasil CSPRNG semua.
Simbol mati kategori dibersihkan ACAK-7: konstanta
`FONT_DISPLAY/FONT_TEKS/FONT_KODE` tanpa pemakai dihapus dari
`kreator.ts` (ponytail-audit; ekspor lain terpakai internal/
tes/komponen). `package.json` + CSP nol diff sejak basis
6384c0d — 0 dependensi baru selain font OFL terverifikasi.
Milestone push + deploy menunggu persetujuan Aris (approval
card + verifikasi header live sesudah deploy) — bukan
dieksekusi ACAK-7. Catatan milestone: Fase 4 juga masih
menunggu (sync base 82ea8f0), jadi milestone berikutnya
membawa Fase 4 + 5 bila Aris menggabung.

### Angka probe tercatat

- Font display Anton OFL subset latin: **26.208 B** woff2
  (`public/fonts/anton-latin.woff2`, anggaran ≤60 KB),
  lisensi `OFL-Anton.txt` + `OFL-Inter.txt` +
  `OFL-JetBrainsMono.txt` di repo (ACAK-5).
- Dataset truth-or-dare orisinal: **322 kartu** — Truth/Keluarga
  80, Dare/Keluarga 80, Truth/Teman 81, Dare/Teman 81
  (`src/data/truth-or-dare.json`, ACAK-3, pagar §2.6).
- Kanibalisasi kueri pendek apa adanya (tanpa hack ranking):
  palet "dadu" → dadu-koin-kartu, random-picker; "roda" →
  spin-wheel, random-picker; wasm "roda" → random-picker,
  spin-wheel; "mockup" → mockup-postingan, screenshot-mockup
  dua jalur. Kueri spesifik kategori + tetangga posisi 0 di atas.

### Register UNVERIFIED U1–U7 — status akhir fase

| # | Status akhir Fase 5 |
| :--- | :--- |
| U1 | **Tetap UNVERIFIED.** Volume pencarian tidak diukur; prioritas kualitatif pola query. Verifikasi: Search Console sesudah live. |
| U2 | **Tetap UNVERIFIED** (kanibalisasi random-picker). Mitigasi terpasang: diferensiasi intent + kalimat pembeda dua arah ACAK-7; kueri pendek dicatat apa adanya di atas. Verifikasi: Search Console sesudah live. |
| U3 | **Ditutup terverifikasi ACAK-5:** Anton OFL subset 26.208 B ≤60 KB, teks lisensi OFL Anton/Inter/JetBrains Mono di repo. |
| U4 | **Tidak relevan/ditutup:** konfeti DIY dipertahankan (delta D-5), nol library konfeti. |
| U5 | **Sebagian terverifikasi headless** (probe fullscreen + fallback panggung, probe ClipboardItem + fallback salin teks di Chromium); **fullscreen iOS Safari + clipboard gambar lintas browser/perangkat nyata tetap UNVERIFIED**, menunggu sesi perangkat nyata Aris. |
| U6 | **Tetap UNVERIFIED** di HP kelas bawah nyata; animasi terverifikasi headless + reduced-motion tak mengubah hasil. Rasa/frame nyata hanya perangkat nyata. |
| U7 | **Ditutup dengan hasil kurasi apa adanya:** 322 kartu (80/80/81/81 per sel), provenans + pagar tercatat di dataset; kualitas rasa kartu menunggu review Aris. |

### Batas headless yang jujur

Headless tidak dapat membuktikan: fullscreen presentasi +
clipboard gambar di Safari/Firefox/iOS nyata, kualitas animasi
fisika (roda 100 segmen, bracket 64, konfeti) di HP kelas
bawah, sentuh jari sungguhan (flick/cubit/swipe), bunyi
WebAudio nyata, dan volume/kanibalisasi pencarian (U1/U2).
Semua itu menunggu sesi perangkat nyata + data Search Console
sesudah live; tidak satu pun diklaim selesai di fase ini.
