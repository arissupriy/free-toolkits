# Plan — Kategori 11: Audio, Video & Media Lokal (#143–#150)

Spek: docs/concepts/kategori-11/spec.md · Delta: docs/plans/11-audio-video-media.md

Arsitektur (konsep §3, delta 11-05): **8/8 JS native — TANPA
ffmpeg, TANPA modul Wasm Go/TinyGo baru** (ffmpeg mustahil
terukur: core ST 32.232.419 B / MT 32.718.323 B > batas
25 MiB Cloudflare F3/F4 + core GPL F2 + CDN terblokir CSP
F6; tebakan TinyGo #148 gugur — MediaInfoModule.wasm hanya
2.637.071 B; #149 gugur — aritmetika teks murni). Mesin
bersama: `src/lib/audio-pipeline/` (delta 11-07: `caps.ts`
satu-satunya sumber angka cap; `wav.ts` encoder RIFF tulisan
tangan; `levels.ts` peak/RMS/LUFS-belakang-gerbang-fixture;
`segment.ts` salin bit-exact + fade; `noise.ts` white/pink/
brown difixture statistik; `tone.ts` nada/slider log;
`format.ts` waktu; `decode.ts` + `render.ts` + `export.ts`
lapisan browser; `stretch.ts` jembatan soundtouchjs) +
`src/lib/media-pipeline/` (delta 11-08: `subtitle.ts` parser
mesin-status; `recorder.ts` logika mime probe; `mp4probe.ts`
parser box instan). Komponen bersama di
`src/components/media/` di atas primitif repo (delta 11-16).
Muatan lazy, semua PIN EKSAK terpasang tahap perencanaan:
wavesurfer.js **8.1.2** (#143–#145), lamejs **1.2.1** (MP3,
hanya saat dipilih), soundtouchjs **0.3.0** (#145 independen),
mediabunny **1.66.6** (muxer WebCodecs saja, di belakang
probe), music-metadata **13.2.2** + mediainfo.js **0.3.9**
(#148; wasm di-self-host via prepare-mediainfo.mjs, MED-8).

Aturan yang mengikat semua sprint: 100% client-side,
zero-upload, zero backend; **ffmpeg tidak ada dalam bentuk
apa pun** (delta 11-09, Jebakan 1–3); **kapabilitas dari
probe, bukan klaim** — mime dari `recorder.mimeType` aktual
(Jebakan 4), ekspor WebCodecs hanya di belakang
`isConfigSupported` dan opsi disembunyikan bila tak didukung
(Jebakan 5, delta 11-12), format decode = matriks browser
pengguna; **cap berlabel ditegakkan sebelum pekerjaan
mahal** (delta 11-13, Jebakan 7); **LUFS hanya bila fixture
delta 11-14 lulus** — gagal = dipotong dari v1 (keputusan
§7.5 konsep); pekerjaan panjang = bg-jobs dengan batal yang
membuang hasil (delta 11-15); izin perangkat hanya dari
klik eksplisit; **TANPA penyimpanan lokal di v1** (delta
11-20); **ATURAN PEMILIK 1** — setiap tool interaktif &
animatif sesuai fungsinya per konsep §2, bukan form (delta
11-16a); **ATURAN PEMILIK 2** — mobile UX dirancang: sentuh
≥44×44px **termasuk chip**, pegangan region ≥44px, ekspor
primer ≥52px, rekam #146 ≥64px, saklar #145 ≥48px, setiap
drag/pinch punya alternatif non-gesture berfungsi, tanpa
hover, audit responsive 390px = 0 meluber termasuk keadaan
terisi adalah lantai (delta 11-16b); **tidak ada ETA**
(U7); UI .astro + TS (delta 11-02); CSP & `_headers` tanpa
perubahan; beranda & katalog tetap 0-Wasm dan 0 chunk
kategori ini; **GIF dan trim video BUKAN cakupan** (Jebakan
11–12).

Basis hitungan (terverifikasi 10 Des 2026): registry 171
tool / 12 kategori, sitemap 184 loc (171 + 12 + 1), build
185 halaman (184 + 404). Target akhir kategori: **179 tool,
13 kategori, sitemap 193 loc (179 + 13 + 1), build 194
halaman**. (Kategori menjadi 13 sejak MED-1; pengecualian
tercatat: gerbang LUFS hanya mengubah mode di dalam #144,
bukan jumlah tool.)

## Sprint MED-1 — Fondasi Audio Bersama & #150 Generator Nada/Noise
Tujuan: inti audio murni (cap, WAV, level+LUFS, noise, nada,
waktu, segmen) hidup terfixture end-to-end dengan satu tool
pembukti berisiko nol-dependensi — #150, etalase
interactive-first kategori ini.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool MED-1):
- `src/lib/audio-pipeline/`: kerangka modul + **`caps.ts`**
  (delta 11-07/11-13) + **`wav.ts`** (F22) + **`levels.ts`**
  (peak/RMS + LUFS BS.1770) + **`noise.ts`** + **`tone.ts`**
  + **`format.ts`** + **`segment.ts`**; submodul browser
  (decode/render/export/stretch) dibangun per sprint
  pemiliknya — tanpa kode spekulatif.
- `src/components/media/` + kelas `.med-*` di
  `src/styles/global.css` di atas primitif repo: pola
  hasil-bertiga (`network/ResultStatus.astro`), stepper
  ≥44px (`network/NetStepper.astro`), chip preset ≥44px
  (`design/PresetChips.astro`), slider ibu jari berpasangan
  input angka (`design/ThumbSlider.astro`), tombol salin
  (`ui/CopyButton.astro`), kotak hasil (`ui/ResultBox.astro`),
  dropzone (`ui/Dropzone.astro`/`UniversalDropzone.astro`)
  — semua memenuhi kontrak sentuh ≥44px termasuk chip sejak
  lahir (delta 11-16b).
- Registry + shell: kategori "Audio, Video & Media Lokal"
  (slug audio-video-media-lokal), gradien kategori
  `#8b5cf6 → #db2777` di `src/lib/categories.ts` (delta
  11-03) + CATEGORY_INTROS (teks delta 11-03), glyph +
  TOOL_GRADIENTS #150 (delta 11-22), pendaftaran komponen
  di `[slug].astro`, indeks search.
- `docs/plans/MASTER-171-TOOLS.md`: kolom engine #148 +
  #149 TinyGo → JS (delta 11-05) + catatan konsep di header
  seksi Kategori 11.
- **#150 Tone / Frequency & White Noise Generator**
  (`tone-noise-generator`): osiloskop + spektrum hidup
  (AnalyserNode), keyboard piano sentuh (satu oktav terlihat
  + chip geser oktav ≥44px), slider frekuensi logaritmik +
  input Hz/nama nada dapat diketik, chip bentuk gelombang,
  kartu noise white/pink/brown, mode sweep + binaural
  berlabel headphone, timer tidur fade-out, gain awal
  rendah + peringatan volume, ekspor WAV via render offline
  (cap 10 menit, delta 11-13) memakai `wav.ts`.
- Tes: Node (WAV: header RIFF byte-exact, durasi PCM cocok;
  levels: peak/RMS fixture sinyal diketahui; **LUFS 4
  jangkar delta 11-14**; noise: kemiringan spektral pink
  ≈ −3 dB/oktav, brown ≈ −6, white ≈ datar dalam toleransi
  dinyatakan; tone: slider log dua arah konsisten, nama
  nada A4 = 440 Hz; segment: salin bit-exact, fade monoton;
  format: parse/format waktu dua arah), build hijau (172
  tool, sitemap 186 loc, 187 halaman), regresi penuh.
- Smoke + gerbang pemilik: CDP jalur UI asli #150 (ketuk
  piano → nada + osiloskop bergerak; geser slider log →
  bacaan Hz/nada berubah; kartu noise → spektrum sesuai
  jenis; ekspor WAV terunduh dan headernya valid); mobile
  390px keadaan terisi = 0 meluber + pemeriksaan manual
  area sentuh ≥44px; screenshot terisi desktop + 390px
  diperiksa mata.

## Sprint MED-2 — Editor Waveform: #143 Audio Trimmer & Cutter
Tujuan: editor waveform bersama + tumpukan ekspor lengkap
hidup pada tool pemotong — decode bercap, region sentuh,
fade, ekspor WAV/MP3/WebCodecs-probe, bg-jobs.
- `audio-pipeline/decode.ts` + `render.ts` + `export.ts`
  (delta 11-07/11-12/11-15) + komponen editor waveform
  bersama di `src/components/media/` (wavesurfer.js 8.1.2
  + Regions, impor dinamis lazy).
- **#143** (`audio-trimmer`): scrub waveform, region dengan
  pegangan ≥44px + input angka mm:ss.ms + nudge ±0,1 dtk
  ≥44px, pinch-zoom + tombol zoom ±, loop A/B segmen, fade
  in/out per tepi, panel sebelum/sesudah (durasi/ukuran) +
  pemutar hasil, ekspor primer ≥52px zona ibu jari, label
  "MP3→WAV bukan peningkatan kualitas", daftar format =
  hasil decode aktual berkas pengguna.
- Tes: Node (cap ditolak sebelum decode — lapisan caps/
  decode dengan stub konteks; logika probe WebCodecs
  dengan stub `isConfigSupported`: didukung → konfigurasi
  ditawarkan, tidak → daftar kosong; fade ramp monoton
  pada segment.ts; salin potong murni bit-exact), build
  hijau (173 tool, sitemap 187 loc, 188 halaman), regresi
  penuh.
- Smoke: CDP jalur UI asli (berkas WAV uji dibangkitkan di
  halaman → waveform termuat → geser region + nudge →
  loop A/B berputar → ekspor WAV terunduh & terverifikasi
  durasinya; **ekspor MP3 terunduh & header frame MP3
  terbaca — probe bundel lamejs delta 11-06**; opsi ekspor
  WebCodecs tampil/tidak tampil konsisten dengan hasil
  probe aktual browser uji); render panjang muncul di
  JobDock dengan progres + batal membuang hasil; mobile
  390px terisi 0 meluber; sentuh ≥44px terukur.

## Sprint MED-3 — Level: #144 Audio Volume Booster & Normalizer
Tujuan: analisis level + boost/normalize di pipeline yang
sama dengan #143; keputusan LUFS dieksekusi dari fixture
MED-1 (delta 11-14).
- Render gain + limiter (DynamicsCompressorNode −1 dB) di
  `render.ts`; komponen meter level hidup + dua waveform
  bertumpuk + audisi A/B tersinkron di `src/components/media/`.
- **#144** (`audio-volume-normalizer`): badge peak/RMS
  (dan LUFS **hanya bila gerbang lulus**) sebelum/sesudah,
  headroom tampil sebelum render, slider gain dB ↔ input
  angka dua arah, saklar limiter berlabel, pita merah
  clipping pada waveform di titik jenuh + peringatan
  ekspor klip, normalize peak (dan loudness bila lulus)
  dengan target input pengguna berlabel "target umum".
- Tes: Node (headroom = −peak; normalize peak ke −1 dBFS
  menghasilkan peak tepat −1 dBFS pada fixture; deteksi
  klip menghitung sampel ≥ 0 dBFS; gain dB ↔ linear dua
  arah), build hijau (174 tool, sitemap 188 loc, 189
  halaman), regresi penuh.
- Smoke: CDP (muat fixture → geser gain → meter + badge Δ
  bergerak; audisi A/B berputar tersinkron; fixture jenuh
  → pita clipping + peringatan tampil; ekspor hasil
  terunduh), mobile 390px terisi 0 meluber, sentuh ≥44px.

## Sprint MED-4 — Waktu & Nada: #145 Audio Speed & Pitch Changer
Tujuan: dua mode DSP jujur — terkait (resample) dan
independen (soundtouchjs) — dengan fisika resample terlihat
di UI.
- `audio-pipeline/stretch.ts` (jembatan soundtouchjs
  murni, difixture Node) + mode render playbackRate di
  `render.ts`; ekspor memakai tumpukan MED-2.
- **#145** (`audio-speed-pitch-changer`): saklar mode
  ≥48px, dua slider terkait-visual (speed menggerakkan
  indikator pitch di mode terkait), piano mini penarget
  semitone, chip preset 0,5×/1,25×/1,5×/2× ≥44px, pratinjau
  10 detik pertama (mode independen = render pendek),
  rentang kebijakan 0,25×–4× / ±12 semitone berlabel,
  label kualitas stretch jujur.
- Tes: Node (mode terkait: sinus uji 2× → fundamental
  terukur tepat 2×/+12 semitone via hitung zero-crossing/
  FFT sederhana di tes; mode independen: pitch +12 →
  fundamental 2× dengan durasi ±2% dari asli; di luar
  rentang → ditolak berpesan), build hijau (175 tool,
  sitemap 189 loc, 190 halaman), regresi penuh.
- Smoke: CDP (geser speed di mode terkait → indikator
  pitch bergerak bersamaan; ganti mode → pratinjau
  independen berbunyi; ekspor kedua mode terunduh), mobile
  390px terisi 0 meluber, sentuh ≥44px (saklar ≥48px).

## Sprint MED-5 — Subtitle: #149 Konverter SRT↔VTT & Penggeser Waktu
Tujuan: parser subtitle difixture penuh + editor cue hidup
tersinkron pemutar — workspace, bukan konverter form.
- `media-pipeline/subtitle.ts` (delta 11-08/11-17).
- **#149** (`subtitle-converter-time-shifter`): editor dua
  panel (daftar cue dapat diklik + sunting di tempat;
  pratinjau media lokal opsional dengan cue aktif
  tersorot), stepper geser ±100 ms/±1 dtk besar + input ms,
  mode dua jangkar drift, statistik selalu terlihat (total
  cue, dijepit, tumpang tindih, fallback encoding),
  unduh VTT/SRT primer ≥52px.
- Tes: Node = **seluruh fixture konsep §3.C** (koma→titik
  semua timestamp; header `WEBVTT` selalu ada; cue
  multi-baris utuh; timestamp tanpa jam diterima; tanpa
  nomor urut diterima; shift −5 dtk pada cue 2 dtk →
  dijepit ke 0 **dan terhitung**; drift dua jangkar linear
  pada fixture dua titik; byte Windows-1252 ter-decode
  tanpa mojibake **dan** bendera fallback terpasang;
  keluaran selalu UTF-8 valid), build hijau (176 tool,
  sitemap 190 loc, 191 halaman), regresi penuh.
- Smoke: CDP (tempel SRT contoh → daftar cue terisi →
  sunting teks cue → stepper −1 dtk → statistik dijepit
  berubah → unduh VTT terverifikasi header+titik; muat
  video uji → putar → cue aktif tersorot), mobile 390px
  panel menumpuk 0 meluber, baris cue ≥44px.

## Sprint MED-6 — Frame: #147 Ekstraktor Frame/Thumbnail Video
Tujuan: primitif video `<video>` + canvas dengan kejujuran
akurasi seek dan ketahanan WebM durasi-Infinity.
- Logika ekstraksi di komponen + helper murni seperlunya
  (daftar waktu filmstrip merata, resolusi durasi
  Infinity) — helper murni masuk `media-pipeline/` bila
  dapat difixture, sisanya diuji CDP.
- **#147** (`video-frame-extractor`): scrubber + strip
  pratinjau terisi progresif, stepper ±1 frame (1/fps dari
  metadata elemen; dinyatakan sebagai langkah waktu) dan
  ±1 detik ≥44px, timestamp dapat diketik, chip resolusi
  asli/720p/480p ≥44px, mode filmstrip N frame (≤60, delta
  11-13), galeri grid + unduh per frame + unduh ZIP (pipa
  fflate proyek), label akurasi seek tampil.
- Tes: CDP/Node (video uji dibangkitkan dari canvas
  captureStream di halaman uji / berkas WebM kecil
  tertanam: gambar hanya sesudah `seeked` — piksel frame
  pada timestamp cocok, bukan frame sebelumnya; WebM
  tanpa metadata durasi → durasi teratasi atau pesan
  jujur, tidak crash; filmstrip 6 frame → 6 gambar berbeda),
  build hijau (177 tool, sitemap 191 loc, 192 halaman),
  regresi penuh.
- Smoke: CDP jalur UI asli (muat video uji → strip terisi
  → stepper menggeser frame → tangkap → galeri + unduh
  PNG; unduh ZIP berisi semua frame), mobile 390px terisi
  0 meluber, sentuh ≥44px, unduh primer ≥52px.

## Sprint MED-7 — Rekam: #146 Perekam Layar, Webcam & Audio Lokal
Tujuan: perekam nol-library dengan mime hanya dari probe
dan keadaan mobile yang jujur.
- `media-pipeline/recorder.ts` (delta 11-08/11-18).
- **#146** (`screen-webcam-recorder`): tiga kartu sumber
  besar (Layar nonaktif jujur di mobile + arahan perekam
  OS), self-view, tombol rekam ≥64px satu tangan, timer +
  estimasi ukuran hidup + peringatan ambang + cap 60
  menit, jeda/lanjut diprobe, panel hasil (pemutar +
  unduh + rekam lagi) dengan pernyataan keterbatasan seek
  WebM + salinan unduhan iOS→Files, komposit layar+kamera
  PiP via canvas captureStream (desktop).
- Tes: Node (pickMimeType atas stub isTypeSupported:
  profil Chromium → webm, profil Safari → mp4, profil
  kosong → fallback berpesan; extensionForMime dari mime
  aktual berparameter codec; deteksi mobile dari UA untuk
  kartu Layar), build hijau (178 tool, sitemap 192 loc,
  193 halaman), regresi penuh.
- Smoke: CDP dengan perangkat media palsu (rekam audio →
  berhenti → hasil terputar, unduhan berekstensi sesuai
  mime aktual; izin tidak diminta sebelum klik — counter
  getUserMedia = 0 saat muat; tampilan 390px: kartu Layar
  nonaktif berpenjelasan), desktop: self-view tampil.
  **Batasan jujur dicatat:** perekaman layar nyata,
  izin perangkat nyata, dan hasil di Safari/Firefox tidak
  dapat diverifikasi headless.

## Sprint MED-8 — Inspeksi: #148 Inspektur Metadata & Codec Video
Tujuan: inspektur tiga lapis dengan wasm MediaInfo
di-self-host di Worker dan pembacaan per chunk.
- `media-pipeline/mp4probe.ts` + Worker mediainfo
  (`src/lib/media-pipeline/mediainfo.worker.ts`) +
  `scripts/prepare-mediainfo.mjs` masuk rantai build
  package.json (delta 11-19).
- **#148** (`video-metadata-inspector`): ringkasan "yang
  penting" di atas (resolusi, codec, durasi, bitrate,
  ukuran, rasio), kartu fakta terkelompok terlipat
  (Kontainer/Video/Audio/Subtitle/Tag) ≥44px, salin JSON
  per bagian ≥44px, lapis tampil progresif (instan → tag
  → dalam) dengan label sumber per lapis, penafian bukan
  ffprobe, tautan #93 untuk berkas tak dikenal.
- Tes: Node (mp4probe atas MP4 sintetis yang dibangun di
  tes: brand/durasi/dimensi/jenis track cocok; berkas
  berekstensi .mp4 berisi WebM → lapis instan melaporkan
  bukan-MP4, codec tidak diturunkan dari ekstensi;
  pembaca chunk: berkas sintetis 120 MB dibaca lewat
  readChunk tanpa satu alokasi utuh — uji pada lapisan
  pembaca), build hijau (179 tool, sitemap 193 loc, 194
  halaman), regresi penuh.
- Smoke: CDP (berkas video uji → ringkasan + kartu ketiga
  lapis terisi; wasm dari dist terverifikasi 2.637.071 B
  dan termuat hanya di halaman ini; berkas audio uji →
  tag music-metadata tampil), mobile 390px terisi 0
  meluber, sentuh ≥44px.

## Sprint MED-9 — Integrasi akhir
Indeks search 8 tool (cakupan keyword/tags diverifikasi
eksplisit — pelajaran DSG-7), halaman kategori tepat 8
tool, llms.txt memuat kategori + 8 tool, sitemap 193 loc
dengan lastmod per halaman, master plan Kategori 11
ditandai selesai, audit gradien final diulang, ukuran graf
final per tool dicatat, audit klaim U1–U8, audit 12 jebakan
(grep @ffmpeg = 0; `public/_headers` tak berubah; tak ada
trim video/GIF; pin eksak utuh), cleanup ponytail,
regresi penuh + smoke final 8/8, sensus responsive penuh
0 meluber. Angka akhir terverifikasi di adendum plan 11.
