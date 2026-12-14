# Rencana Fase 4 Ekspansi — Kategori 16: Tes Perangkat & Ketik (10 Tool)

Sumber konsep: `docs/concepts/kategori-16-tes-perangkat-ketik/spec.md`
(10 tool: `tes-keyboard`, `typing-test`, `tes-reaksi`, `tes-mouse`,
`tes-layar`, `tes-refresh-rate`, `tes-mic`, `tes-webcam`,
`tes-speaker`, `tes-gamepad`) + indeks ekspansi
`docs/concepts/ekspansi-20261212/README.md`. Perintah pemilik
(Aris, 2026-12-12): "kerjakan semua" — **Fase 4 = Kategori 16**,
sesudah Fase 1 (Kategori 13) + Fase 2 (Kategori 14) + Fase 3
(Kategori 15) selesai lokal. Dokumen ini mencatat delta keputusan
implementasi, hasil verifikasi tahap perencanaan (PER-1,
2026-12-13), arsitektur modul bersama, urutan sprint, dan gerbang;
semantik per tool tetap milik spec konsep (Single Source of Truth).
Rencana sprint: `tasks/plan-perangkat.md` · Todo:
`tasks/todo-perangkat.md`.

**Putusan headline spec yang tidak dilunakkan:** 10/10 JavaScript
murni + API platform, **nol Wasm baru, nol dependensi baru**;
kategori ini etalase interaktif — tidak ada tool berbentuk form
("input → tombol → teks hasil" = gagal, wajib didesain ulang);
kamera/mic hanya pratinjau lokal dari gestur eksplisit, tidak
direkam, tidak dikirim; angka estimasi (polling rate, refresh
rate, waktu reaksi) dilabeli estimasi beserta metodenya; tanpa
persentil karangan dan tanpa leaderboard server; label
desktop-first jujur untuk tool yang secara fisik butuh perangkat
desktop. **Probe, jangan tebak:** fitur tampil hanya bila API-nya
benar-benar ada; bila tidak ada, keadaan terdesain yang
menjelaskan — bukan tombol rusak.

## Basis & target aritmetika (dihitung dari komposisi)

Basis Fase 4 terverifikasi perencanaan ini (HEAD `82ea8f0`, tree
bersih, registry 212 berkas `src/content/tools/*.json`):
**212 tool / 16 kategori / sitemap 229 loc / build 230 halaman**
(sitemap = tool + kategori + beranda; build = sitemap + 404).
Aritmetika spec §3.D (179→189, kategori live 13→14) superseded
oleh urutan fase — komposisinya sama, basisnya bergerak
(Delta D-1). Nomor "16" adalah nomor urut konsep ekspansi;
jumlah kategori sesudah fase ini **17**.

| Besaran | Basis | Sesudah Fase 4 | Aritmetika |
| :--- | :--- | :--- | :--- |
| Tool | 212 | **222** | 212 + 10 |
| Kategori | 16 | **17** | 16 + 1 |
| Sitemap (loc) | 229 | **240** | 222 + 17 + 1 |
| Halaman build | 230 | **241** | 240 + 1 (404) |

Shell kategori mendarat bersama tool pertama (PER-2), sehingga
kategori menjadi 17 sejak PER-2. Census responsive
terparameterisasi dari `dist/` (halaman build × 3 lebar
360/390/768; akhir Fase 4 = 241 × 3 = 723 cek) — dihitung ulang
dari keluaran audit tiap sprint, bukan diasumsikan.

| Sprint | Isi | Tool/kat. | Sitemap/build | Census |
| :--- | :--- | :--- | :--- | :--- |
| PER-2 | Fondasi bersama + shell kategori + `tes-keyboard` | 213/17 | 231/232 | 696 |
| PER-3 | `typing-test` (dataset kurasi sendiri) | 214/17 | 232/233 | 699 |
| PER-4 | `tes-reaksi` + `tes-mouse` | 216/17 | 234/235 | 705 |
| PER-5 | `tes-layar` + `tes-refresh-rate` | 218/17 | 236/237 | 711 |
| PER-6 | `tes-mic` + `tes-webcam` | 220/17 | 238/239 | 717 |
| PER-7 | `tes-speaker` + `tes-gamepad` | 222/17 | 240/241 | 723 |
| PER-8 | Integrasi akhir (tanpa tool baru) | 222/17 | 240/241 | 723 |

## Status verifikasi tahap perencanaan (PER-1, 2026-12-13, dijalankan)

Semua butir di bawah dihitung/dibaca langsung sesi perencanaan
ini (skrip Python atas registry + `src/lib/categories.ts` +
skema/CSP; tanpa install, tanpa mengubah `package.json`, tanpa
kode produk).

- **Registry & slug:** 212 entri, 16 kategori registry;
  kesepuluh slug spec (`tes-keyboard`, `typing-test`,
  `tes-reaksi`, `tes-mouse`, `tes-layar`, `tes-refresh-rate`,
  `tes-mic`, `tes-webcam`, `tes-speaker`, `tes-gamepad`) **nol
  tabrakan** terhadap registry aktual; nama kategori "Tes
  Perangkat & Ketik" belum ada di `categories.ts`. Tiga tool
  live tetangga batas §1.C spec terkonfirmasi ada:
  `tone-noise-generator`, `screen-webcam-recorder`,
  `qr-barcode-scanner` (target tautan dua arah PER-8).
- **Gradien:** ekstraksi regex atas `src/lib/categories.ts` =
  239 kemunculan / **229 pasangan unik** (basis 212; spec
  mengaudit 203/193 pada basis 179). Gradien kategori
  `#0891b2 → #7c3aed` bebas tabrakan dua arah. Sepuluh pasangan
  per-tool usulan perencanaan (Delta D-9) diaudit programatik:
  bebas tabrakan dua arah terhadap 229 pasangan existing, saling
  unik, dan tidak ada yang merupakan arah balik pasangan usulan
  lain maupun gradien kategori.
- **Platform Fase 1 sudah nyata di kode** (Delta D-2):
  `faqJsonLd()` di `src/lib/seo.ts` (FAQ tampil = FAQ schema,
  kosong → tanpa schema), `faq` + `tags` + `seoTitle` di skema
  `src/content.config.ts`, union keywords+tags dua jalur
  pencarian. Fase 4 tidak butuh sprint platform; tool baru
  menulis `keywords` = `tags` **identik** (gabungan istilah
  pencarian + frasa intent panjang spec §2, satu daftar yang
  sama di kedua field) + FAQ 5 butir spec §2 di registry-nya.
  CSP `public/_headers` saat ini `connect-src 'self' blob:
  data:` — fase ini tidak mengubahnya dan tidak menambah origin.
- **Sitemap basis:** `public/sitemap.xml` memuat tepat 229
  `<loc>` — konsisten dengan komposisi 212 + 16 + 1.
- **Engine:** tidak ada yang perlu diprobe dari registry paket —
  nol dependensi baru adalah putusan spec §3.A; yang diprobe
  saat build adalah API platform per browser (register
  UNVERIFIED di bawah), bukan paket.

## Delta & keputusan (nomor, dapat diarahkan ulang Aris)

### Delta D-1 — Basis aritmetika spec superseded oleh urutan fase

Spec §1.A/§3.D menghitung dari basis live saat konsep ditulis
(179/13/193/194 → 189/14/204/205). Fase 1–3 mendarat lebih
dulu, jadi basis Fase 4 adalah 212/16/229/230 dan targetnya
**222/17/240/241** (delta kategori tetap +10 tool, +1 kategori,
+11 loc, +11 halaman, persis catatan spec §3.D). Angka final
diassert dari `dist/` tiap sprint, bukan disalin dari dokumen
ini.

### Delta D-2 — Prasyarat platform spec sudah selesai di Fase 1

FAQPage JSON-LD + blok FAQ terlihat dan skema registry `tags`
(indeks ekspansi, prasyarat 1–2) sudah nyata di kode
(terverifikasi PER-1 di atas). Yang tersisa dari prasyarat
indeks untuk fase ini hanyalah audit gradien per-tool — selesai
di perencanaan ini (Delta D-9), diaudit ulang di PER-8 terhadap
`categories.ts` akhir.

### Delta D-3 — Keputusan pemilik spec §7 diambil sesuai rekomendasi

Aris mendelegasikan lewat "kerjakan semua"; keenam rekomendasi
spec §7 diambil apa adanya, tercatat di sini sebagai delta yang
dapat diarahkan ulang kapan pun sebelum sprint pemiliknya:

1. **Dataset kata `typing-test`: kurasi tangan** ±200–400 kata
   Bahasa Indonesia paling umum oleh Muse, direview Aris —
   tanpa lisensi pihak ketiga, **tanpa menyalin daftar situs
   typing incumbent** (opsi (c) spec ditolak permanen). Sumber/
   metode kurasi + jumlah kata dicatat di repo bersama dataset
   (PER-3); kata yang terasa janggal mudah diganti saat review.
2. **Kartu hasil: satu templat bersama** (gradien kategori,
   skor besar, tanggal, `arc.ai.id`, PNG 1200×630 dari canvas
   lokal) **dengan aksen per tool** (heatmap mini typing,
   diagram gamepad, denah layar, keyboard mini) — yang unik
   datanya, bukan rangkanya. Kartu tidak pernah memuat gambar
   wajah/suara pengguna.
3. **Label desktop-first jujur** di atas workspace untuk
   `tes-keyboard`/`tes-mouse`/`tes-gamepad` + mode mobile
   terlabel (matriks spec §4.B) — pengguna HP diberi tahu di
   muka, bukan menemukan halaman yang terasa rusak.
4. **`tes-webcam` v1 TANPA tombol foto** (dan tanpa rekam):
   pratinjau murni, janji "tidak direkam" sekuat mungkin;
   foto/rekam diarahkan ke `screen-webcam-recorder`.
5. **Tanpa persentil/skor peringkat karangan** — hanya terbaik
   pribadi + konteks kasar berlabel (dan angka konteks hanya
   bila bersumber tepercaya saat build, selain itu tidak
   ditampilkan; U5). Leaderboard server di luar cakupan
   (zero-backend).
6. **Mode angka + tanda baca/huruf besar `typing-test` masuk
   v1**, dibangkitkan dari dataset yang sama, skor terpisah
   per mode; mode kalimat/paragraf ditunda (butuh kurasi teks
   + lisensi tersendiri).

### Delta D-4 — Disiplin privasi perangkat (mengikat, smoke-proven)

Kontrak yang wajib dibuktikan tiap sprint pemiliknya, bukan
sekadar dinyatakan:

- `getUserMedia` (mic/webcam) **hanya dari gestur eksplisit**
  tombol berlabel jelas ("Nyalakan mic"/"Nyalakan kamera"
  ≥64px); **0 panggilan saat halaman dimuat** dan 0 saat tool
  dipilih dari katalog — dibuktikan smoke CDP (instrumentasi/
  hitungan panggilan + 0 request eksternal) di PER-6 dan
  diassert ulang PER-8.
- Pratinjau lokal saja: **tidak ada `MediaRecorder`**, tidak
  ada Blob rekaman, tidak ada unduhan media, tidak ada
  screenshot diam-diam di `tes-mic`/`tes-webcam`; label tetap
  terlihat selama pratinjau hidup: "Pratinjau lokal — tidak
  direkam, tidak dikirim."
- Trek dihentikan (`track.stop()`) saat tombol **Berhenti**,
  saat navigasi SPA meninggalkan tool, dan saat halaman
  tersembunyi lama **sesuai perilaku yang dinyatakan label
  UI** (label dan perilaku harus sama persis — bila UI
  menyatakan berhenti saat tab disembunyikan, smoke
  membuktikannya; bila tidak dinyatakan, tidak dijanjikan).
  `AudioContext` speaker/mic mengikuti siklus hidup yang sama.
  Tidak ada indikator kamera/mic menyala sesudah pengguna
  meninggalkan tool.
- CSP tidak berubah, 0 external request, `blob:` hanya untuk
  unduhan kartu hasil. Penyimpanan hanya riwayat angka
  ringkasan + preferensi kecil di `localStorage` konvensi
  `free.*.v1` (`free.<slug>.history.v1`, maks. 20 entri, hapus
  dari UI) — tidak ada gambar, suara, ketikan mentah, atau nama
  perangkat melebihi yang dinyatakan per tool spec §2.

### Delta D-5 — Arsitektur modul bersama tipis (ponytail)

Mekanisme bersama boleh; presentasi generik tidak — setiap tool
tetap punya panggungnya sendiri (spec §2, standar pemilik).
Fondasi PER-2 dibangun **setipis yang dipakai tool pertama**,
lalu ditumbuhkan hanya oleh kebutuhan nyata sprint berikutnya
(tanpa abstraksi untuk nanti):

- `src/lib/perangkat/` — kartu hasil PNG (templat bersama
  Delta D-3.2: render canvas 1200×630 + unduh primer ≥52px +
  salin ringkasan teks ≥44px), riwayat sesi lokal
  (`free.<slug>.history.v1`, maks. 20, hapus dari UI), keadaan
  izin/perangkat terdesain (ditolak/tidak ada/tidak didukung +
  langkah pemulihan Bahasa Indonesia, nama error teknis kecil
  untuk diagnosis), label privasi pratinjau, dan probe
  kapabilitas (fitur tampil hanya bila API ada).
- Komponen per tool `src/components/tools/<Nama>Tool.astro`,
  registry `src/content/tools/<slug>.json` (`category: "Tes
  Perangkat & Ketik"`, `compiler: "js"`, `wasm: ""`),
  pendaftaran komponen di `src/pages/tools/[slug].astro`,
  gradien di `src/lib/categories.ts`, glyph di
  `src/lib/glyphs.ts`, dataset typing di `src/data/`
  (Delta D-6), tes `tests/perangkat-per<N>.test.mjs` +
  `tests/perangkat-per<N>-smoke.mjs`.
- Tanpa bg-jobs/Worker: semua pengukuran real-time di main
  thread dengan anggaran frame dijaga (canvas seperlunya,
  `requestAnimationFrame` berhenti saat arena tidak aktif/
  halaman tersembunyi; `visibilitychange` menjeda pengukuran
  refresh rate). Grafik (CPS per detik, WPM, interval frame,
  waveform) canvas tulisan tangan pola proyek — nol library
  grafik.
- Chunk JS per halaman tool diukur dari `dist/` (raw+gzip) dan
  dilaporkan tiap sprint; beranda/katalog/kategori 0 chunk
  kategori ini dan 0 `.wasm` baru.

### Delta D-6 — Dataset kata typing: kontrak kurasi (PER-3)

- ±200–400 kata Bahasa Indonesia paling umum, huruf kecil tanpa
  tanda baca untuk mode bawaan; dipilih acak dengan pengulangan
  terkendali. Mode tanda baca/huruf besar dan mode angka
  dibangkitkan dari daftar yang sama (Delta D-3.6), skor
  terpisah per mode dan per durasi, mode sentuh vs fisik
  terpisah.
- Provenans dicatat di berkas dataset + catatan kurasi di repo:
  metode kurasi tangan, tanggal, jumlah kata, pernyataan lisensi
  bersih (tidak disalin dari incumbent/korpus mana pun).
  Validasi programatik di tes: jumlah dalam rentang, tanpa
  duplikat, hanya huruf kecil a–z pada daftar dasar.
- Definisi WPM dinyatakan di halaman: (karakter benar ÷ 5) ÷
  menit, termasuk apakah spasi dihitung — dinyatakan eksplisit
  karena incumbent berbeda-beda. WPM antar-situs tidak sebanding
  persis (rumus & dataset berbeda) — dinyatakan; autocorrect
  mobile dapat menggelembungkan skor — dilabeli, atribut input
  mematikan autocorrect/saran kata dan UI mengingatkan bila
  masih aktif.

### Delta D-7 — Kejujuran pengukuran & ambang heuristik berlabel

- Polling rate = **estimasi dari event browser** (interval
  antar-event gerak yang benar-benar dikirim browser, dibatasi
  refresh layar + coalescing; `getCoalescedEvents()` bila
  probe menemukan) — UI menulis metodenya, tidak pernah
  "1000 Hz terverifikasi".
- Refresh rate = laju frame yang diserahkan browser ke halaman
  (median + sebaran, outlier tab-tidak-aktif dibuang), bukan
  pembacaan EDID/panel; caveat tampil di workspace; presisi
  sub-Hz tidak diklaim.
- Waktu reaksi = kamu + perangkatmu (latensi refresh/input/
  kompositor ikut terukur); mode mouse/sentuh/spasi terpisah,
  riwayat terpisah; tidak ada klaim presisi di bawah satu frame.
- Ambang heuristik (chatter keyboard, dugaan double-click
  mouse mis. <25 ms, simpangan diam drift gamepad, zona level
  mic dBFS, luminansi webcam) **dinyatakan di UI sebagai
  panduan/dugaan, bukan vonis/standar pabrik/medis**; kalibrasi
  perangkat sehat vs bermasalah dicatat saat build (U4).
- Bila browser tidak mengekspos data (fps kamera, label
  perangkat, resolusi aktual), UI menyatakan "tidak dilaporkan
  browser" — tidak menebak. Pemetaan gamepad non-standar
  ditampilkan sebagai indeks tombol mentah berlabel, bukan
  ditebak namanya; tombol tak terpetakan keyboard tampil sebagai
  `code` mentah berlabel.

### Delta D-8 — SEO per tool dari spec §2 (mengikat tiap registry)

Pola halaman ToolLayout berlaku: deskripsi ringkas di atas,
workspace langsung, detail lengkap + FAQ di bawah workspace.
Per tool, registry menulis: `seoTitle` + `title`/H1 + meta/
deskripsi dari draf spec §2 (draf konsep — penulisan final
mengikuti pola registry, intent tidak berubah), `keywords` =
`tags` identik (Delta D-2), FAQ **5 butir** spec §2 (tampil =
schema `FAQPage` persis, tanpa FAQ khusus mesin), `howTo`
sesuai alur nyata tool. Tautan internal dua arah: setiap tool
menaut minimal dua tool sekategori + tool live relevan spec
§2/§1.C; tautan ke tool yang belum lahir menyusul di sprint
pemiliknya (tanpa tautan mati di commit mana pun); **tautan
balik** dari `tone-noise-generator` (→ `tes-speaker`),
`screen-webcam-recorder` (→ `tes-mic`/`tes-webcam`), dan
`qr-barcode-scanner` (→ `tes-webcam`) adalah pekerjaan PER-8 —
satu baris tautan per halaman lama, bukan retrofit diam-diam.
Intro kategori `CATEGORY_INTROS` dari draf spec §3.C (ditulis
dari isi tool sebenarnya, frasa payung "tes perangkat online"
tanpa keyword stuffing); llms.txt + sitemap bertambah dari
registry yang sama lewat mekanisme generasi yang berlaku,
jumlahnya diverifikasi (PER-8). Rasional slug spec §2
dipertahankan apa adanya, termasuk satu-satunya slug Inggris
`typing-test` yang disengaja.

### Delta D-9 — Gradien per-tool usulan perencanaan (ter-audit)

Pasangan kategori `#0891b2 → #7c3aed` (cyan-600 → violet-600,
spec §1.B). Usulan per-tool PER-1, ter-audit programatik bebas
tabrakan dua arah terhadap 229 pasangan existing + saling unik
+ bukan arah balik satu sama lain/kategori:

| Tool | Gradien usulan |
| :--- | :--- |
| `tes-keyboard` | `#0891b2 → #2563eb` |
| `typing-test` | `#0e7490 → #7c3aed` |
| `tes-reaksi` | `#06b6d4 → #dc2626` |
| `tes-mouse` | `#0284c7 → #9333ea` |
| `tes-layar` | `#0891b2 → #db2777` |
| `tes-refresh-rate` | `#0284c7 → #4f46e5` |
| `tes-mic` | `#06b6d4 → #059669` |
| `tes-webcam` | `#155e75 → #6d28d9` |
| `tes-speaker` | `#0891b2 → #d97706` |
| `tes-gamepad` | `#164e63 → #a21caf` |

Glyph: satu glyph khusus per slug di `src/lib/glyphs.ts`
(kanvas 24×24, flat/filled `currentColor`, live area 2..22),
10/10 unik diaudit PER-8.

## Peta tool → sprint → API penentu

| Tool | Sprint | API platform penentu | Kelas mobile |
| :--- | :--- | :--- | :--- |
| `tes-keyboard` | PER-2 | `KeyboardEvent.code`, keydown/keyup/repeat | Desktop-first berlabel |
| `typing-test` | PER-3 | event input/keydown + dataset kurasi lokal | Mobile-valid berlabel |
| `tes-reaksi` | PER-4 | `performance.now()`, Pointer Events | Mobile-valid penuh |
| `tes-mouse` | PER-4 | Pointer Events, `wheel`, `getCoalescedEvents()` probe | Desktop-first berlabel |
| `tes-layar` | PER-5 | CSS/canvas pola, Fullscreen + Wake Lock probe | Mobile-valid penuh |
| `tes-refresh-rate` | PER-5 | `requestAnimationFrame` timestamp | Mobile-valid |
| `tes-mic` | PER-6 | `getUserMedia` audio, `AnalyserNode`, `enumerateDevices` | Mobile-valid penuh |
| `tes-webcam` | PER-6 | `getUserMedia` video, `track.getSettings()`, `requestVideoFrameCallback` probe | Mobile-valid penuh |
| `tes-speaker` | PER-7 | Web Audio `OscillatorNode` + `StereoPannerNode` | Mobile-valid berlabel |
| `tes-gamepad` | PER-7 | Gamepad API, `vibrationActuator` probe | Desktop-first berlabel |

Urutan mengikuti usulan spec §5 yang dirapikan ke pasangan
sprint brief PER-1: pembuka top-10 riset (keyboard + typing)
lebih dulu membuktikan fondasi, arena skor shareable menyusul,
pasangan layar, pasangan izin perangkat (disiplin izin diuji
paling keras sesudah pola probe matang), speaker + gamepad
(API paling tak merata) terakhir sebelum integrasi.

## Strategi pengujian (mengikat semua sprint)

- **Node unit:** logika murni per tool diekstrak dan diuji
  tanpa browser — pemetaan `code`→tombol layout + deteksi
  chatter berambang, statistik WPM/akurasi/konsistensi +
  validasi dataset (Delta D-6), statistik reaksi (rata-rata 5,
  mode terpisah), CPS per detik + heuristik double-click +
  estimasi polling dari deret timestamp, statistik interval
  frame refresh rate (median/sebaran/outlier), RMS→dBFS +
  zona level mic, simpangan diam drift gamepad, templat kartu
  hasil + riwayat (maks. 20, hapus), probe kapabilitas
  (ada/tidak ada → tampil/keadaan terdesain).
- **CDP smoke + screenshot:** per tool keadaan terisi/
  berinteraksi desktop + mobile 390px diperiksa mata sebelum
  commit (keyboard menyala + heatmap, aliran kata berjalan,
  arena hijau + hasil ms, arena klik + grafik CPS, pola layar
  penuh, meter Hz + grafik frame, waveform mic, pratinjau
  webcam + overlay readout, panel kanal menyala, diagram
  controller) — bukan halaman kosong, bukan metrik CDP saja.
  Keadaan gagal kelas satu ikut di-smoke/di-screenshot: izin
  ditolak, perangkat tidak ada, API tidak didukung, fullscreen
  ditolak, controller belum terdeteksi, mode sentuh berlabel.
  Sentuh ≥44px, primer ≥52px (nyalakan kamera/mic ≥64px)
  **terukur rendered**, bukan diasumsikan dari CSS; gesture
  beralternatif non-gesture; `prefers-reduced-motion`
  menghentikan gerakan dekoratif, umpan balik fungsional tetap.
  CSS untuk elemen yang dibuat JS wajib root-anchored `:global`
  (pelajaran retrofit: CSS scoped Astro tidak mencapai elemen
  JS).
- **Privasi/izin (Delta D-4):** smoke membuktikan 0
  `getUserMedia` saat load, hanya sesudah klik tombol mulai;
  trek berhenti saat Berhenti + navigasi SPA (+ halaman
  tersembunyi lama bila label UI menyatakannya); tidak ada
  `MediaRecorder`/Blob rekaman di bundle mic/webcam; 0 request
  eksternal per halaman tool baru; CSP/`_headers` diff nol.
- **Census + aritmetika dist:** responsive audit 0 meluber
  (halaman build × 360/390/768, dihitung ulang tiap sprint;
  akhir 723), aritmetika tool/kategori/sitemap/build dari
  `dist/` tiap sprint, llms.txt memuat tool baru + seksi
  kategori.
- **Pencarian dua jalur:** kueri representatif tiap tool
  posisi 0 di palet SiteNav DAN indeks search.wasm;
  keywords = tags identik; FAQ tampil = schema = registry
  (audit programatik PER-8).
- **Tautan mati + lazy:** asersi nol tautan mati
  `/tools|/kategori` seluruh dist; beranda/katalog/kategori 0
  `.wasm`/`wasm_exec` dan 0 chunk kategori ini; chunk lazy per
  halaman diukur raw+gzip dari dist.
- **Regresi:** `node --test tests/*.test.mjs` hijau,
  `npm run build` EXIT terverifikasi (`astro check` tidak
  dipakai — hang di VM ini; `astro build` adalah gerbangnya).

## Register risiko

| # | Risiko | Dampak | Mitigasi / gerbang |
| :--- | :--- | :--- | :--- |
| R-1 | Izin kamera/mic diminta otomatis / trek tidak berhenti | Indikator OS menyala sesudah pergi; janji privasi runtuh | Delta D-4 smoke-proven: 0 saat load, gestur eksplisit, `track.stop()` Berhenti/SPA/sembunyi-sesuai-label |
| R-2 | Angka estimasi dibaca sebagai fakta (polling/Hz/reaksi) | Klaim presisi palsu, diferensiasi kejujuran hilang | Delta D-7: label metode di workspace, sebaran tampil, tanpa persentil karangan |
| R-3 | Perilaku API beda antar-browser/perangkat (label perangkat, fps, fullscreen iOS, gamepad, panner) | Tombol rusak / readout menebak | Probe jangan tebak; fallback berlabel metode; keadaan terdesain; U2 uji nyata |
| R-4 | Dataset typing menyalin incumbent / kata janggal | Hak cipta kurasi tak jelas; skor terasa asing | Delta D-3.1/D-6: kurasi tangan, provenans tercatat, review Aris, validasi programatik |
| R-5 | Mode sentuh dicampur skor perangkat fisik | Skor tak sebanding dikira setara | Mode + riwayat terpisah berlabel di keyboard/mouse/reaksi/typing (spec §4.B) |
| R-6 | Kartu hasil membocorkan wajah/suara pengguna | Privasi bocor lewat fitur share | Templat Delta D-3.2: hanya angka/diagram/denah; webcam tanpa gambar wajah |
| R-7 | Fullscreen/Wake Lock ditolak atau absen | Pemeriksaan layar terganggu bilah browser/redup | Fallback viewport penuh berlabel jujur; pengingat kecerahan; tombol absen, bukan gagal |
| R-8 | Viewport visual mobile menyusut saat keyboard layar terbuka | WPM hidup tertutup keyboard | Layout dirancang terhadap viewport visual; U6 uji HP nyata |
| R-9 | Nada speaker keras / gain awal tinggi | Risiko dengar pengguna | Gain awal rendah + peringatan volume (warisan tone generator); sweep terpandu |
| R-10 | Arena klik menangkap klik kanan / kombinasi OS keyboard | Menu konteks / tombol tak pernah sampai browser | `contextmenu` dicegah hanya di arena (dinyatakan); tombol OS dilabeli tak teruji dari browser |
| R-11 | Chunk kategori bocor ke beranda/katalog | Halaman muka berat, lazy rusak | Gerbang tiap sprint: 0 chunk kategori + 0 wasm baru di beranda/katalog |
| R-12 | Build ±23 menit + runtime restart | Gerbang palsu / dist setengah jadi | Satu build sekali jalan, tidak pernah dua build bersamaan; verifikasi EXIT + isi dist sebelum rebuild |

## UNVERIFIED yang diwariskan (spec §6 — jangan dikutip sebagai fakta)

Register spec §6 dibawa utuh; tiap butir hanya boleh menjadi
fakta UI/SEO/plan sesudah diverifikasi dengan cara yang disebut.
Hasil verifikasi masuk matriks spec §4.A sebagai fakta
bertanggal (adendum PER-8).

| # | Butir | Cara verifikasi |
| :--- | :--- | :--- |
| U1 | Volume pencarian semua query spec §2 (termasuk dugaan `tes-mic` > `tes-mikrofon`, `typing-test` > `tes-mengetik`) | Data keyword planner/Search Console sesudah live; sampai itu urutan prioritas kualitatif dari riset sumber |
| U2 | Dukungan & perilaku Safari/Firefox: label `enumerateDevices`, `track.getSettings()`, `requestVideoFrameCallback`, Fullscreen iOS, Wake Lock, Gamepad API + getaran, `getCoalescedEvents()`, `StereoPannerNode` | Uji perangkat/browser nyata saat build; probe di kode, fallback berlabel; hasil bertanggal di adendum |
| U3 | Pemetaan `KeyboardEvent.code` tombol eksotik/media & layout non-QWERTY | Uji keyboard fisik beragam; tombol tak terpetakan tampil `code` mentah berlabel |
| U4 | Ambang heuristik: chatter keyboard, double-click mouse, drift gamepad, zona level mic | Kalibrasi perangkat sehat vs bermasalah yang diketahui; ambang tampil di UI sebagai panduan |
| U5 | Angka konteks "rata-rata manusia" reaksi & "WPM bagus untuk admin" | Sumber tepercaya dikutip saat build, atau tidak ditampilkan sama sekali |
| U6 | Perilaku viewport visual mobile saat keyboard layar terbuka (typing-test) | Uji HP Android + iOS nyata; WPM hidup tidak boleh tertutup keyboard |
| U7 | Lisensi & kualitas dataset kata typing | Delta D-3.1/D-6: kurasi tangan + provenans tercatat di repo sebelum slice typing selesai; review Aris |
| U8 | Refresh adaptif (LTPO) & fps kamera cahaya rendah di perangkat nyata | Uji perangkat; label UI disesuaikan temuan ("refresh yang sedang aktif", fps yang sampai ke halaman) |

## Gerbang setiap sprint (Definition of Done repo + aturan pemilik)

Build lolos (`npm run build`, EXIT terverifikasi) · regresi
`node --test tests/*.test.mjs` hijau · census responsive
0 meluber (halaman build × 3 lebar, dihitung ulang) ·
aritmetika dari `dist/` · beranda/katalog 0 `.wasm`/`wasm_exec`,
0 chunk kategori ini, **0 Wasm baru, 0 dependensi baru** · CSP
tidak berubah, 0 request eksternal · fixture/unit sprint hijau ·
label kejujuran pengukuran + privasi tampil di workspace ·
screenshot desktop + mobile keadaan terisi (termasuk keadaan
gagal) diperiksa mata sebelum commit · sentuh ≥44px, primer
≥52px terukur rendered, `:global` root-anchored untuk elemen
JS, gesture beralternatif non-gesture, `prefers-reduced-motion`
· FAQ 5 tampil = schema persis, keywords = tags identik ·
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

*Dokumen perencanaan ini (PER-1) tidak membangun tool apa pun,
tidak menginstall dependensi, dan tidak mengubah kode
produk/package. Langkah berikutnya: PER-2 fondasi bersama +
shell kategori + `tes-keyboard`.*

---

## Adendum PER-8 — status akhir Fase 4 (14 Desember 2026)

Kategori 16 selesai lokal: 10/10 tool, aritmetika akhir
222 tool / 17 kategori / sitemap 240 / build 241 terassert dari
`dist/` (tes `tests/perangkat-per8.test.mjs`), tautan balik tiga
tool live lengkap (tone-noise-generator → tes-speaker sejak
PER-7; screen-webcam-recorder → tes-mic + tes-webcam dan
qr-barcode-scanner → tes-webcam ditambah PER-8, satu baris per
halaman lama), perjalanan "cek perangkat" spec §3.C
(tes-layar → tes-keyboard → tes-webcam → tes-mic → tes-speaker)
utuh, nol tautan mati seluruh dist. Milestone push + deploy
menunggu persetujuan Aris (approval card + verifikasi header
live sesudah deploy) — bukan dieksekusi PER-8.

### Matriks dukungan spec §4.A — temuan nyata bertanggal

Yang terverifikasi adalah Chromium headless (fake media device +
stub gamepad) di VM ini, 13–14 Desember 2026. Itu membuktikan
alur kode dan probe, **bukan** perilaku perangkat/browser nyata.

| Kapabilitas | Temuan headless (Chromium) | Status nyata |
| :--- | :--- | :--- |
| Keyboard/Pointer/Wheel events | Event sintetis + dispatch terpetakan benar; `code` tak dikenal tampil mentah berlabel | Tombol eksotik/media + layout non-QWERTY UNVERIFIED (U3) |
| `getUserMedia` kamera/mic | 0 panggilan saat load, tepat 1 sesudah klik, trek berhenti saat Berhenti (fake device); keadaan izin-ditolak/tidak-didukung terdesain teruji stub | Perangkat + izin nyata, label `enumerateDevices` per browser UNVERIFIED (U2) |
| `track.getSettings()` / fps kamera | Readout dari fake track tampil; kosong = "tidak dilaporkan browser" | Resolusi/fps kamera nyata + cahaya rendah UNVERIFIED (U2/U8) |
| `requestVideoFrameCallback` | Probe + fallback rAF berlabel metode terpasang | Safari/Firefox UNVERIFIED (U2) |
| Fullscreen + Wake Lock | Probe + fallback viewport penuh berlabel terpasang dan teruji keadaan fallback | iOS Safari + perangkat nyata UNVERIFIED (U2) |
| Web Audio + `StereoPannerNode` | AudioContext 0 saat load, lahir dari gestur; pan kiri/kanan terrekam benar; fallback ChannelMerger terpasang | Bunyi nyata speaker/headphone + mono OS/Bluetooth UNVERIFIED (U2) |
| Gamepad API + getaran | Stub standard mapping: diagram, drift 0,18 terdeteksi, getaran hanya bila actuator ada; tanpa API = keadaan menunggu | Controller nyata + Safari/Firefox/mobile UNVERIFIED (U2) |
| `getCoalescedEvents()` | Probe terpasang; estimasi polling berlabel metode event browser | Nilai polling mouse gaming nyata UNVERIFIED (U2) |

### Register UNVERIFIED U1–U8 — status akhir fase

| # | Status akhir Fase 4 |
| :--- | :--- |
| U1 | **Tetap UNVERIFIED.** Volume pencarian tidak diukur; urutan prioritas kualitatif. Verifikasi: Search Console sesudah live. |
| U2 | **Sebagian terverifikasi headless** (alur + probe + fallback di Chromium, tabel di atas); **Safari/Firefox + perangkat nyata tetap UNVERIFIED**, menunggu sesi perangkat nyata Aris. Tidak ada klaim dukungan versi browser di UI/SEO. |
| U3 | **Tetap UNVERIFIED** untuk tombol eksotik/media + layout non-QWERTY; mitigasi terpasang (kode mentah berlabel, tombol OS dilabeli tak teruji dari browser). |
| U4 | **Ambang terpasang + dinyatakan di UI sebagai panduan, belum terkalibrasi perangkat sehat vs bermasalah** (lihat kalibrasi di bawah). |
| U5 | **Ditutup dengan tidak menampilkan angka tak bersumber**: tidak ada persentil/konteks "rata-rata manusia"/"WPM bagus" karangan di UI; hanya terbaik pribadi + label perkiraan kasar. |
| U6 | **Tetap UNVERIFIED**: viewport visual mobile saat keyboard layar terbuka belum diuji HP Android/iOS nyata; layout dirancang terhadapnya, WPM hidup di atas area kata. |
| U7 | **Lisensi ditutup, kualitas menunggu review Aris**: dataset 324 kata kurasi tangan, provenans + lisensi bersih tercatat di `src/data/kata-typing.json` (beku 2026-12-13), validasi programatik hijau; kata janggal dapat diganti Aris. |
| U8 | **Tetap UNVERIFIED** di perangkat nyata; label UI sudah jujur ("refresh yang sedang aktif", fps yang sampai ke halaman, catatan LTPO + cahaya rendah). |

### Kalibrasi ambang U4 tercatat (nilai terpasang)

- Chatter keyboard: lepas→tekan ulang tombol sama < 30 ms
  (`AMBANG_CHATTER_MS`, `src/lib/perangkat/keyboard.ts`) —
  dugaan berlabel, bukan vonis.
- Double-click mouse: dua klik kiri berjeda > 0 dan < 25 ms
  (`AMBANG_DOUBLE_MS`, `src/lib/perangkat/mouse.ts`) — dugaan
  berlabel + daftar kejadian.
- Drift gamepad: simpangan diam < 0,05 toleransi umum,
  0,05–0,10 pantau, > 0,10 indikasi drift
  (`AMBANG_DRIFT_PANTAU`/`AMBANG_DRIFT`,
  `src/lib/perangkat/gamepad.ts`) — panduan, bukan standar pabrik.
- Zona level mic: clipping peak ≥ 0,99; senyap ≤ −50 dBFS;
  pelan < −24; baik −24 s.d. −6; keras > −6 dBFS
  (`zonaLevel`, `src/lib/perangkat/mic.ts`) — panduan rapat.
Keempatnya belum dikalibrasi melawan perangkat sehat vs
bermasalah yang diketahui; itu pekerjaan sesi perangkat nyata,
dan UI menyatakannya sebagai panduan persis karena itu.

### Batas headless yang jujur

Headless tidak dapat membuktikan: bunyi speaker/headphone dan
kanal tertukar nyata, suara mic dan nama perangkat nyata, gambar
kamera nyata (resolusi/fps/cahaya), keyboard/mouse/gamepad fisik
(termasuk drift dan double-click sungguhan), getaran controller,
fullscreen/Wake Lock di HP nyata, perilaku Safari/Firefox,
keyboard layar + viewport visual (U6), refresh adaptif LTPO
(U8), dan sentuh jari sungguhan. Semua itu menunggu sesi
perangkat nyata Aris; tidak satu pun diklaim selesai di fase ini.
