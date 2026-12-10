# Rencana Kategori 11 — Audio, Video & Media Lokal (Tool #143–#150)

Sumber konsep: `docs/concepts/kategori-11/spec.md` (spesifikasi
produksi Kategori 11, **ditulis oleh Muse** 2026-12-10; commit
`9620cf5`). Dokumen itu adalah Single Source of Truth untuk
putusan ffmpeg (mustahil terukur), matriks engine 8/8 JS native,
semantik per tool (#143–#150), 12 jebakan anti-halusinasi,
register fakta F1–F23, register UNVERIFIED U1–U8, dan 11
keputusan pemilik §7. File ini hanya mencatat DELTA adaptasi
ke sistem free-toolkits — dan keputusan adopsi atas §7 konsep
(yang diminta pemilik dengan perintah "kerjakan kategori 11",
2026-12-10, mengikuti preseden Kategori 4–10).

## Status verifikasi (2026-12-10 — dilakukan tahap perencanaan)

Seperti Kategori 8–10, konsep Kategori 11 **sudah lahir
terverifikasi**: riset mengunduh dan membongkar tarball aktual
(@ffmpeg/core ST 32.232.419 B / MT 32.718.323 B vs batas
25 MiB Cloudflare; wavesurfer.js core 54.519 B; Regions
23.073 B; lamejs 156.043 B; soundtouchjs 25.065 B;
MediaInfoModule.wasm 2.637.071 B) dan memeriksa dokumentasi
resmi Cloudflare/MDN/BCD. Tahap perencanaan ini **mengecek
ulang secara independen** (10 Des 2026):

- **`npm view` ke-6 paket** (wavesurfer.js, lamejs,
  soundtouchjs, music-metadata, mediainfo.js, mediabunny):
  versi DAN lisensi persis sama dengan register konsep §1.C
  — wavesurfer.js **8.1.2** BSD-3-Clause, lamejs **1.2.1**
  LGPL-3.0, soundtouchjs **0.3.0** LGPL-2.1, music-metadata
  **13.2.2** MIT, mediainfo.js **0.3.9** BSD-2-Clause,
  mediabunny **1.66.6** MPL-2.0 — dan keenamnya adalah
  `latest` di registry pada hari perencanaan.
- **Ukuran berkas di node_modules sesudah install** cocok
  byte-per-byte dengan pengukuran riset: MediaInfoModule.wasm
  2.637.071 B; wavesurfer.esm.js 54.519 B; regions.esm.js
  23.073 B; soundtouch.js 25.065 B; lame.min.js 156.043 B.
- **Audit gradien programatik diulang** atas
  `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` + `BRAND_GRADIENT`
  di `src/lib/categories.ts`: **194 entri, 184 unik**;
  pasangan kategori konsep `#8b5cf6 → #db2777` dan ke-8
  pasangan tool delta 11-03 **seluruhnya bebas tabrakan**
  (delta 11-22).
- **API bg-jobs dibaca langsung** dari `src/lib/jobs/store.ts`:
  `registerJob(toolSlug, toolTitle)` → Job{id}, `setProgress`,
  `setAbort`, `completeJob(id, RawOutput[])`, `failJob` —
  persis F21 konsep.
- **Slug kategori dihitung** dari nama §11 dengan logika
  `categorySlug()` → `audio-video-media-lokal` (sudah
  diverifikasi penulis spec; perencanaan mengonfirmasi
  tidak ada kategori/registry bernama itu).

Perencanaan ini TIDAK mengulang riset; tugasnya mencatat
hasilnya sebagai keputusan dan meneruskan item UNVERIFIED
ke sprint yang tepat.

### Dependensi: tepat ENAM paket eksternal baru, semua PIN EKSAK, semua lazy

| Paket | Versi (PIN EKSAK) | Dipakai oleh | Catatan |
| :--- | :--- | :--- | :--- |
| `wavesurfer.js` | **8.1.2** | #143–#145 (lazy per halaman tool) | BSD-3-Clause (F14). Core + plugin Regions. Pin eksak: API editor adalah permukaan tool |
| `lamejs` | **1.2.1** | #143–#145 ekspor MP3 (lazy **hanya saat MP3 dipilih**) | LGPL-3.0 tercatat (F15, keputusan §7.2 konsep). `main` paket = `src/js/index.js` (CJS) — **probe bundel produksi wajib di MED-2**: chunk hasil build harus terbukti meng-encode MP3 sungguhan (header frame `FF FB`/ID3 terbaca), bukan sekadar ter-import |
| `soundtouchjs` | **0.3.0** | #145 mode independen (lazy) | LGPL-2.1 tercatat (F16) |
| `music-metadata` | **13.2.2** | #148 lapis tag (lazy) | MIT (F20); impor parser per format agar tree-shaking bekerja |
| `mediainfo.js` | **0.3.9** | #148 lapis dalam (lazy, Web Worker) | BSD-2-Clause (F19); wasm 2.637.071 B di-self-host (delta 11-19) |
| `mediabunny` | **1.66.6** | #143–#145 ekspor WebCodecs (lazy, hanya di belakang probe) | MPL-2.0 tercatat (F18). Resolusi ketegangan konsep: §1.C menaruh mediabunny di tabel "tidak dipakai" sebagai *kandidat peningkatan*, tetapi §7.3 yang DIADOPSI memakainya sebagai muxer jalur WebCodecs — tanpa muxer, `AudioEncoder` tidak menghasilkan berkas (F10/§1.D.2 konsep). Perencanaan mengunci: mediabunny dipakai **hanya** sebagai muxer ekspor WebCodecs, diimpor dinamis hanya setelah probe lolos; tidak dipakai untuk demux/trim/dll |

Keenamnya dipasang pada **tahap perencanaan ini** (perintah
koordinator) dengan `npm install --save-exact` — package.json
membawa pin tanpa `^` untuk keenamnya. Tidak ada dependensi
lain yang ditambahkan kategori ini; #146, #147, #149, #150
**nol dependensi** (API platform + kode sendiri).

**Terverifikasi tapi TIDAK dipakai** (jangan diimpor tanpa
alasan — sama dengan tabel konsep §1.C): `@ffmpeg/*` semua
versi (mustahil + GPL, F2–F6), `modern-gif`/`gif.js` (di luar
cakupan, F17), `mp4box` (jalur presisi #147 ditunda, §7.7
konsep), parser TinyGo untuk #148/#149 (gugur, §3.A konsep).

### TIDAK TERVERIFIKASI (dari konsep §6.B — jangan dikutip sebagai fakta)

- **U1** Kecepatan ffmpeg/WebCodecs di HP Android kelas
  bawah. **Mengikat:** tidak ada klaim kecepatan per
  perangkat di UI/spec/commit; progres berbasis tahap/persen.
- **U2** Pecah-rakit core ffmpeg di pipeline deploy repo.
  **Mengikat:** BUKAN fondasi v1 (keputusan §7.1 konsep,
  delta 11-09) — tidak ada sprint yang memprobenya.
- **U3** Plafon keras decodeAudioData iOS sebagai satu
  angka. **Terpecahkan sebagai keputusan produk** (delta
  11-13): cap §7.4 konsep dinyatakan sebagai **kebijakan
  tool berlabel** dengan aritmetika memori. U3 tetap
  UNVERIFIED sebagai fakta platform.
- **U4** Kebenaran LUFS BS.1770 tulisan tangan. **Gerbang
  fixture delta 11-14** di MED-1/MED-3: gagal = LUFS dipotong
  dari v1 (keputusan §7.5 konsep). Tidak ada angka LUFS yang
  tampil sebelum gerbang lulus.
- **U5** Daftar codec AudioEncoder Safari 26 di perangkat
  nyata. **Mengikat:** ekspor WebCodecs selalu per-codec
  di belakang `isConfigSupported` (delta 11-12); tidak ada
  daftar codec Safari yang ditanam di kode/UI.
- **U6** Matriks codec mediabunny/WebCodecs non-Chromium.
  **Mengikat:** jalur WebCodecs = progressive enhancement;
  kegagalan encode saat runtime menyembunyikan opsi dan
  berpesan jujur, tidak crash.
- **U7** Thermal throttling di HP. **Mengikat:** desain
  dilarang menjanjikan ETA di semua tool kategori ini.
- **U8** Ukuran worker gif.js. Tidak dipakai; tidak dikutip.

## Delta adaptasi (mengikat)

1. **Brand tetap free-toolkits.** Konsep sudah memakai nama
   free-toolkits (ditulis oleh Muse untuk repo ini). UI
   Bahasa Indonesia. File konsep dicatat di commit `9620cf5`.
2. **Tanpa React.** Semua UI `.astro` + TypeScript vanilla,
   mengikuti pola Kategori 3–10. Komponen bersama kategori
   ini tinggal di **`src/components/media/`** (konsep §3.B);
   komponen tool per alat tetap di `src/components/tools/`
   dan didaftarkan di peta `components` pada
   `src/pages/tools/[slug].astro` (pola repo yang berlaku).
   Delta yang sama dengan Kategori 2 (delta 2), 3, 4
   (04-02), 5 (05-02), 6 (06-02), 7 (07-02), 8 (08-02),
   9 (09-02), 10 (10-02).
3. **Kategori baru "Audio, Video & Media Lokal".** Slug
   `categorySlug()` → **`audio-video-media-lokal`**.
   Gradien kategori di `CATEGORY_GRADIENTS` untuk nama
   registri tersebut: **`#8b5cf6 → #db2777`** (violet-500 →
   pink-600) — dipilih konsep §1.A dan terverifikasi ulang
   programatik tahap perencanaan ini (delta 11-22): berbeda
   dari seluruh 184 pasangan unik lama. Catatan: kunci
   konsep lama "Audio & Media" yang sudah ada di peta
   membawa pasangan `#8b5cf6 → #9333ea` — **tidak** dipakai
   untuk nama registri baru ini (pasangan itu juga milik
   tool `exif-stripper`; memakainya menciptakan duplikat).
   Entri `CATEGORY_INTROS` baru (2 paragraf, Bahasa
   Indonesia) — draf yang diadopsi:
   (1) "Delapan tool gratis untuk audio, video, dan media
   yang berjalan langsung di browser: potong audio pada
   waveform dengan fade dan pratinjau loop; naikkan dan
   normalkan volume dengan pengukuran peak, RMS, dan
   loudness yang dibedakan dengan jujur; ubah kecepatan dan
   pitch — terkait lewat resample atau independen lewat
   time-stretch; rekam layar, webcam, atau audio saja tanpa
   server; ekstrak frame video sebagai gambar atau filmstrip;
   periksa metadata dan codec media sedalam MediaInfo;
   konversi subtitle SRT↔VTT dengan koreksi drift dua
   jangkar; dan hasilkan nada murni, sweep, nada binaural,
   serta noise white, pink, dan brown."
   (2) "Semua tool di kategori ini diproses sepenuhnya lokal
   di perangkatmu dengan JavaScript dan API media browser —
   tanpa ffmpeg dan tanpa unggahan: berkas audio, video, dan
   rekamanmu tidak pernah meninggalkan perangkat.
   Satu-satunya WebAssembly di kategori ini adalah
   MediaInfo pada tool inspektur metadata, yang berjalan di
   Web Worker dan hanya dimuat di halaman tool itu. Format
   hasil selalu dinyatakan apa adanya sesuai kemampuan
   browser-mu — opsi yang tidak didukung browser tidak
   ditampilkan — dan setiap tool menegakkan batas
   ukuran/durasi berlabel sebelum pekerjaan berat dimulai."
   **8 pasang `TOOL_GRADIENTS` baru** (delta 11-22) —
   semuanya terverifikasi programatik berbeda satu sama lain
   dan dari semua pasangan lama. Duplikat lama yang sudah
   diketahui (8 grup, audit FIN-8) **di luar scope kategori
   ini — jangan disentuh, jangan ditambah**.
4. **Roadmap berubah: 171 → 179 tool, 12 → 13 kategori.**
   Kategori 11 mengisi #143–#150 yang selama ini berstatus
   "plan" di master plan (audit retrofit 2026-12-10
   membuktikan kategori ini tidak pernah dibangun; angka
   171 lama tercapai lewat tool ekstra di kategori lain).
   Baris #143–#150 di `docs/plans/MASTER-171-TOOLS.md`
   diperbarui pada **MED-1**: kolom engine #148 dan #149
   (TinyGo → JS, delta 11-05) + catatan konsep di header
   seksi. Status tool tetap "plan" sampai sprint pemiliknya
   selesai (pola FIN: status diperbarui per sprint yang
   menyelesaikan tool-nya — lihat todo-med).
5. **Perubahan kolom engine master plan: tepat DUA tebakan
   dibantah — #148 TinyGo → JS berlapis dan #149 TinyGo →
   JS murni; 6 tebakan JS dikonfirmasi.** Bukti penentu
   adalah register riset (MediaInfoModule.wasm hanya
   2.637.071 B — menulis parser MP4/MKV/EBML/AVI di Go
   adalah usaha terbesar dengan hasil tersempit; #149
   aritmetika teks murni). **Tidak ada modul Wasm
   Go/TinyGo baru di kategori ini** — Kategori 11 adalah
   kategori JS penuh kelima berturut-turut (sesudah 7, 8,
   9, 10): tidak ada biaya build Wasm Go, tidak ada
   `wasm_exec.js` baru, tidak ada perubahan CSP, tidak ada
   header COOP/COEP di halaman mana pun. Satu-satunya wasm
   adalah MediaInfoModule pihak ketiga (#148, BSD-2,
   Emscripten, Web Worker, di-self-host — delta 11-19).
   Mesin bersama: **`src/lib/audio-pipeline/`** (delta
   11-07) + **`src/lib/media-pipeline/`** (delta 11-08).
   Yang diubah di master plan (pada MED-1): baris #148 +
   #149 (TinyGo → JS) + catatan header seksi Kategori 11.
6. **Tidak ada gate Wasm Go/TinyGo; gerbang ukuran kategori
   ini adalah graf lazy per tool.** Muatan lazy: wavesurfer
   (#143–#145), lamejs (hanya saat MP3 dipilih), soundtouchjs
   (#145 mode independen), mediabunny (hanya jalur WebCodecs
   yang lolos probe), music-metadata + mediainfo.js (#148).
   Beranda & katalog tetap 0 referensi `.wasm`/`wasm_exec.js`
   **dan** 0 chunk kategori ini. **Aturan ukur-dari-dist
   (mengikat, pola kategori sebelumnya):** ukuran graf
   produksi final per tool diukur dari `dist/` di sprint
   yang bersangkutan dan dicatat; angka tarball konsep
   adalah bukti arah keputusan, bukan anggaran byte final.
   MediaInfoModule.wasm wajib terverifikasi ulang dari
   `dist/` (2.637.071 B) di MED-8.
7. **Modul bersama `audio-pipeline` — bentuk diputuskan.**
   `src/lib/audio-pipeline/` berisi fungsi murni yang
   difixture + lapisan browser tipis, satu file per domain —
   tanpa kode spekulatif, submodul dibangun per sprint
   pemiliknya:
   - `caps.ts` (MED-1) — **satu-satunya sumber angka cap**
     audio (delta 11-13): konstanta kebijakan §7.4 konsep
     (100 MB / 20 menit untuk #143–#145; render 10 menit
     #150) + `estimatePcmBytes(sampleRate, channels,
     seconds)` + `checkDecodeCaps(fileSizeBytes)` →
     hasil beralasan yang menyebut estimasi memori.
     Komponen DILARANG menanam angka cap sendiri.
   - `wav.ts` (MED-1) — encoder WAV tulisan tangan (F22):
     header RIFF 44 byte + PCM 16-bit interleave dari
     `{ channels: Float32Array[], sampleRate }` →
     ArrayBuffer. Murni, difixture byte-per-byte.
   - `levels.ts` (MED-1) — analisis murni dari channel
     data: `peakDbfs`, `rmsDbfs`, dan **LUFS terintegrasi
     BS.1770** (K-weighting dua biquad + gating absolut
     −70 LUFS + gating relatif −10 LU) di belakang gerbang
     fixture delta 11-14. Koefisien biquad memakai
     **himpunan terpublikasi untuk 48 kHz**; untuk sample
     rate lain koefisien diturunkan dengan rumus
     transformasi bilinear dari prototipe analog yang sama
     (metode yang dipakai implementasi referensi terbuka) —
     fixture mengunci 48 kHz; rate lain dinyatakan
     mengikuti rumus yang sama, bukan fixture terpisah.
   - `segment.ts` (MED-1 fondasi, dipakai MED-2) — salin
     rentang sample **bit-exact** + ramp fade linear per
     tepi sebagai fungsi murni atas Float32Array (potong
     murni #143 tidak menyentuh OfflineAudioContext).
   - `noise.ts` (MED-1) — generator white/pink (keluarga
     Kellet)/brown (integrator bocor) sebagai fungsi murni
     dengan RNG yang dapat diinjeksi (fixture statistik
     deterministik) + pengukur kemiringan spektral untuk
     fixture (pink ≈ −3 dB/oktav, brown ≈ −6 dB/oktav,
     white ≈ datar, toleransi dinyatakan di tes).
   - `tone.ts` (MED-1) — matematika #150 murni: frekuensi ↔
     nama nada (jangkar A4 = 440 Hz), pemetaan slider
     logaritmik ↔ Hz dua arah, rentang kebijakan 20 Hz–
     20 kHz.
   - `format.ts` (MED-1) — format/parse waktu `mm:ss.ms`
     dan `hh:mm:ss.mmm` dua arah (dipakai #143–#145 dan
     editor cue #149 lewat media-pipeline).
   - `decode.ts` (MED-2) — lapisan browser: `decodeFile`
     (cap ditegakkan **sebelum** `decodeAudioData`; pesan
     penolakan menyebut estimasi PCM dari caps.ts) +
     daftar format-terdecode-aktual per browser (uji decode
     tidak dijanjikan statis — halaman menampilkan hasil
     probe decode berkas pengguna sendiri, bukan daftar
     klaim).
   - `render.ts` (MED-2/MED-3/MED-4) — lapisan browser
     render offline: graph gain/fade/compressor-limiter/
     playbackRate di `OfflineAudioContext`; token batal
     (delta 11-15).
   - `stretch.ts` (MED-4) — jembatan soundtouchjs murni:
     terima channel data Float32Array + rasio tempo/pitch →
     channel data hasil (SimpleFilter atas sumber buffer
     tulisan tangan; inti DSP-nya murni dan difixture di
     Node: durasi dipertahankan ±toleransi, fundamental
     bergeser terukur).
   - `export.ts` (MED-2) — tumpukan ekspor bersama:
     `exportWav(buffer)` selalu ada; `exportMp3(buffer,
     bitrate)` impor dinamis lamejs; `probeWebCodecsExport(
     sampleRate, channels)` → daftar konfigurasi yang lolos
     `AudioEncoder.isConfigSupported` (logika probe dapat
     diinjeksi stub untuk tes Node); `exportWebCodecs(
     buffer, config)` → AudioEncoder + mux mediabunny
     (AAC → `.m4a` via Mp4OutputFormat; Opus → `.webm` via
     WebMOutputFormat). Kegagalan runtime jalur WebCodecs
     = opsi disembunyikan + pesan jujur (U6), tidak crash.
   - `index.ts` — barrel (pola finance-pipeline).
8. **Modul bersama `media-pipeline` — bentuk diputuskan.**
   `src/lib/media-pipeline/` untuk domain non-audio-murni:
   - `subtitle.ts` (MED-5) — parser mesin-status SRT/VTT
     tulisan tangan: `parseSubtitles(text)` → cue[]
     {startMs, endMs, text} + statistik (cue tumpang tindih
     terhitung, dipertahankan apa adanya); `serializeVTT`
     (header `WEBVTT` + desimal titik wajib) dan
     `serializeSRT` (koma); `shiftCues(cues, offsetMs)` →
     {cues, clampedCount} (keputusan §7.10 konsep: negatif
     **dijepit ke 0 dan dilaporkan**); `driftCues(cues,
     a1, a2, b1, b2)` koreksi linear dua jangkar;
     `decodeSubtitleBytes(bytes)` → UTF-8 ketat, fallback
     Windows-1252 **berbendera** (delta 11-17).
   - `recorder.ts` (MED-7) — logika mime murni #146:
     daftar preferensi terurut per mode + `pickMimeType(
     candidates, isTypeSupported)` + `extensionForMime(
     actualMime)` (mp4 → `.mp4`/`.m4a` untuk audio-saja,
     webm → `.webm`, ogg → `.ogg`) — nama/tipe Blob SELALU
     dari `recorder.mimeType` aktual (Jebakan 4 konsep).
   - `mp4probe.ts` (MED-8) — parser box instan tulisan
     tangan (±30 baris sesuai konsep): ftyp (major brand),
     moov/mvhd (durasi dari timescale), tkhd (dimensi
     16.16), hdlr (jenis track vide/soun/text) — murni atas
     potongan ArrayBuffer, difixture dengan MP4 sintetis
     yang dibangun di tes. Bukan pengganti lapis dalam.
   - `index.ts` — barrel.
9. **ffmpeg ditolak utuh untuk v1 (keputusan §7.1 konsep,
   DIADOPSI).** Tidak ada core 0.12 (tidak muat, F3/F4),
   tidak ada core-mt (tidak muat + harga isolasi, F8),
   tidak ada core 0.11.0 (tak terawat, F5), tidak ada CDN
   (terblokir CSP, F6), tidak ada pecah-rakit Blob URL
   (UNVERIFIED U2). Tidak ada sprint yang membuka kembali
   pertanyaan ini; membukanya adalah keputusan terpisah
   pemilik di luar kategori ini.
10. **Ekspor MP3 via lamejs termasuk v1 (keputusan §7.2
    konsep, DIADOPSI).** Lazy hanya saat MP3 dipilih di
    #143–#145; lisensi LGPL-3.0 tercatat di register
    konsep §1.C/§6.A dan di halaman tentang/dependensi
    situs sebagaimana proyek mencatat lisensi lain. Probe
    bundel MED-2 (delta 11-06) adalah gerbangnya: bila
    chunk produksi terbukti tidak dapat meng-encode,
    MED-2 berhenti dan melapor — bukan mengganti library
    diam-diam.
11. **LUFS #144 di belakang gerbang fixture (keputusan
    §7.5 konsep, DIADOPSI) — bentuk fixture diputuskan
    perencanaan (delta 11-14 di bawah).** Peak/RMS masuk
    v1 tanpa syarat; angka LUFS hanya tampil bila fixture
    lulus.
12. **Ekspor WebCodecs di belakang probe (keputusan §7.3
    konsep, DIADOPSI).** Opsi Opus/AAC di #143–#145 tampil
    **hanya bila** `AudioEncoder.isConfigSupported()` lolos
    untuk konfigurasi persis itu di browser pengguna; tidak
    lolos = opsi tidak dirender (bukan dirender lalu
    gagal). WAV selalu tersedia; MP3 tersedia di mana pun
    lamejs berjalan. Muxernya mediabunny (delta 11-06).
13. **Cap per tool adalah kebijakan berlabel (keputusan
    §7.4 konsep, DIADOPSI persis angka konsep):**

    | Tool | Cap berkas | Cap durasi/kuantitas |
    | :--- | :--- | :--- |
    | #143, #144, #145 | ≤ 100 MB | durasi terdecode ≤ 20 menit (≈460 MB PCM worst-case) |
    | #146 | — | rekaman ≤ 60 menit + estimasi ukuran hidup + peringatan ambang |
    | #147 | ≤ 500 MB | ≤ 60 frame per ekstraksi batch |
    | #148 | ≤ 2 GB | — (dibaca per chunk; tidak pernah dimuat utuh) |
    | #149 | ≤ 5 MB | ≤ 10.000 cue |
    | #150 | — | ekspor render ≤ 10 menit |

    Cap ditegakkan **sebelum** pekerjaan mahal (sebelum
    decode untuk audio; sebelum muat untuk #148/#149),
    dengan pesan yang menyebut alasan memori — tidak pernah
    crash, tidak pernah diproses sebagian diam-diam. Angka
    cap audio hidup di `audio-pipeline/caps.ts` (delta
    11-07); cap tool lain hidup di modul pemiliknya dengan
    label kebijakan yang sama.
14. **Fixture LUFS — bentuk diputuskan (resolusi mandat
    perencanaan atas U4/§7.5 konsep).** Fixture berjalan di
    Node atas `levels.ts` murni (48 kHz) dengan empat
    jangkar independen:
    1. **Diam digital** → LUFS terintegrasi = −∞ (di bawah
       gerbang absolut; fungsi mengembalikan −Infinity,
       bukan angka).
    2. **Kalibrasi EBU:** sinus 1 kHz stereo (kedua channel
       sama) pada amplitudo puncak −23 dBFS → terukur
       **−23,0 LUFS ± 0,15 LU**. (Jangkar terdokumentasi:
       konstanta −0,691 BS.1770 + gain K-weighting pada
       1 kHz saling meniadakan, sehingga sinus 1 kHz terbaca
       ≈ level puncaknya dalam dBFS untuk sinyal stereo
       seimbang — ekspektasi ini TIDAK diturunkan dari kode
       implementasi.)
    3. **Mono vs stereo:** sinus yang sama satu channel →
       **−26,0 LUFS ± 0,15** (satu channel = −3,01 dB daya).
    4. **Gating relatif bekerja:** sinyal dua segmen (nada
       keras 4 dtk pada level jangkar 2 + nada sangat pelan
       4 dtk pada −53 dBFS) → hasil terintegrasi dalam
       ±0,2 LU dari level segmen keras saja (segmen pelan
       berada di bawah gerbang relatif −10 LU dan harus
       terbuang); implementasi yang tidak menggating akan
       membaca ±3 dB lebih pelan dan GAGAL jangkar ini.
    Keempatnya lulus → LUFS **dikirim** di #144 (MED-3).
    Satu pun gagal dan tidak dapat diperbaiki dalam
    MED-3 → mode loudness normalize **dipotong dari v1**,
    #144 rilis peak/RMS + boost + limiter saja, dan
    pemotongan dicatat di todo-med + adendum MED-9 —
    mengikuti keputusan §7.5 konsep persis (berhenti &
    catat, bukan kirim angka tak terverifikasi).
15. **bg-jobs: semantik batal dinyatakan apa adanya
    (konsep §1.B.6 + §3.B, DIADOPSI).** Render/encode
    > ±3 detik di #143–#145 (dan render ekspor #150)
    mendaftar via `registerJob`/`setProgress`/`setAbort`/
    `completeJob`/`failJob` persis API F21. Karena
    `OfflineAudioContext` tidak dapat dibatalkan di tengah
    render, fungsi abort **membuang konteks + hasil
    parsial** (token generasi: hasil render yang tiba
    sesudah abort dibuang, tool kembali ke keadaan bersih)
    — itulah yang diimplementasikan dan dinyatakan di UI,
    bukan tombol batal kosmetik. Progres render offline
    bersifat tahap (decode → render → encode) + persen
    hanya di tahap yang benar-benar terukur (encode
    MP3/WebCodecs per potongan); **tidak ada ETA** (U7).
16. **Dua aturan pemilik 2026-12-08 adalah gerbang
    Definition of Done per sprint (mengikat, konsep
    §1.B.4–5).**
    (a) **Interaktif & animatif sesuai fungsi:** desain
    interaktif §2 konsep per tool adalah persyaratan, bukan
    saran — tool yang hanya lulus sebagai form statis TIDAK
    memenuhi DoD kategori ini. Setiap sprint menamai
    interaksi spesifik per tool yang di-smoke-test lewat
    jalur UI asli: editor waveform + loop A/B #143; meter
    hidup + audisi A/B tersinkron #144; slider terkait
    visual + piano mini #145; kartu sumber + self-view +
    timer rekam #146; strip pratinjau progresif + stepper
    #147; kartu fakta terlipat + ringkasan visual #148;
    daftar cue tersinkron pemutar #149; osiloskop/spektrum
    hidup + piano sentuh #150.
    (b) **Mobile UX dirancang:** responsive tanpa-overflow
    (audit 390px = 0 meluber, termasuk keadaan terisi)
    adalah **lantai**; di atasnya setiap tool wajib lolos
    pemeriksaan manual: semua handle/aksi berarea sentuh
    efektif **≥44×44px termasuk chip** (pelajaran NET-7),
    pegangan tepi region waveform ≥44px, aksi primer ekspor
    **≥52px**, tombol rekam #146 **≥64px**, saklar mode
    #145 ≥48px; setiap drag/pinch punya alternatif
    non-gesture yang berfungsi (input angka mm:ss.ms,
    stepper, tombol nudge ±0,1 dtk); tidak ada fungsi
    bergantung hover/pointer presisi; animasi menghormati
    `prefers-reduced-motion`. Screenshot review per tool
    wajib menyertakan keadaan terisi/berinteraksi pada
    390px DAN desktop.
17. **#149: kebijakan tepi dikunci (keputusan §7.10
    konsep, DIADOPSI).** Cue negatif **dijepit ke 0 dan
    dilaporkan** di statistik (bukan dibuang); decoding
    UTF-8 ketat dulu, fallback Windows-1252 dengan
    **pemberitahuan terlihat**; keluaran selalu UTF-8;
    koreksi drift dua jangkar termasuk v1; cue tumpang
    tindih dipertahankan apa adanya dan terhitung di
    statistik (tidak "diperbaiki" diam-diam); konversi
    styling SRT **tidak diklaim lossless** (label tampil).
18. **#146: tanpa transcode + mime hanya dari probe
    (keputusan §7.6 konsep + Jebakan 4, DIADOPSI).** Hasil
    adalah format browser pengguna dengan ekstensi dari
    mime aktual; panel hasil WebM **menyatakan**
    keterbatasan metadata durasi/seek (F11) apa adanya;
    remux bukan cakupan v1. Izin hanya dari klik eksplisit
    (§1.B.7 konsep); kartu Layar nonaktif jujur di mobile
    (F12) dengan arahan perekam layar OS; jeda/lanjut
    diprobe (`MediaRecorder.prototype.pause`) — tombol
    disembunyikan bila tidak ada. Salinan hasil menyebut
    unduhan iOS mendarat di Files (§1.D.6 konsep).
19. **#148: tiga lapis + wasm di-self-host di Worker
    (keputusan §7.9 konsep, DIADOPSI).** Lapis 1 parser box
    instan (delta 11-08) tampil sebelum wasm termuat;
    lapis 2 music-metadata untuk tag; lapis 3 mediainfo.js
    di **Web Worker khusus** (`new Worker(new URL(...))`,
    pola Vite/Astro) dengan `locateFile` menunjuk
    `/wasm/MediaInfoModule.wasm` same-origin — disalin oleh
    **`scripts/prepare-mediainfo.mjs`** baru (pola persis
    `prepare-zxing.mjs` Kategori 6: output
    `public/wasm/MediaInfoModule.wasm` ter-gitignore,
    dijalankan saat build; baris build di package.json
    ditambah di MED-8). Worker membaca berkas per chunk
    (`analyzeData(getSize, readChunk)` atas potongan Blob)
    — berkas 2 GB tidak pernah dimuat utuh. Output tidak
    pernah disebut "ffprobe"; codec tidak pernah diturunkan
    dari ekstensi (fixture ekstensi menipu adalah gerbang
    tes MED-8). Perbandingan dua berkas **ditunda** (§7.9
    konsep) — v1 satu berkas.
20. **Privasi & penyimpanan (konsep §1.B.1 + §3.B,
    mengikat).** Default kategori ini **tanpa penyimpanan**:
    berkas media hidup sebagai Blob/object URL di memori
    halaman dan hilang saat tab ditutup, dinyatakan di UI.
    **Tidak ada tool kategori ini yang menulis localStorage
    di v1** — tidak ada pengecualian yang dibenarkan
    kebutuhan §2 konsep (preferensi mode #145 pun tidak
    disimpan; lebih sederhana dan sesuai prinsip konsep).
    Tidak ada riwayat berkas. Input teks pengguna (#149)
    dirender sebagai teks, tidak pernah `innerHTML` tanpa
    escape.
21. **Slug final 8 tool (DIADOPSI dari usulan konsep §2;
    audit programatik tahap perencanaan — seluruhnya bebas
    di registry saat ini, 171 entri):** `audio-trimmer`
    (#143), `audio-volume-normalizer` (#144),
    `audio-speed-pitch-changer` (#145),
    `screen-webcam-recorder` (#146), `video-frame-extractor`
    (#147), `video-metadata-inspector` (#148),
    `subtitle-converter-time-shifter` (#149),
    `tone-noise-generator` (#150). Dipakai apa adanya
    sebagai slug final. Glyph per slug ditambahkan ke
    `src/lib/glyphs.ts` pada sprint pemiliknya
    (ketersediaan glyph diverifikasi di MED-9 seperti
    NET-7/MAT-7/FIN-8).
22. **Gradien kategori + 8 pasang `TOOL_GRADIENTS`
    (audit programatik tahap perencanaan, 10 Des 2026).**
    Audit membaca seluruh `CATEGORY_GRADIENTS` +
    `TOOL_GRADIENTS` + `BRAND_GRADIENT` di
    `src/lib/categories.ts`: **194 entri pasangan, 184
    unik**, 8 grup duplikat — seluruhnya pasangan lama
    (konsisten audit FIN-8). Ke-9 pasangan baru di bawah
    **berbeda dari seluruh 184 pasangan unik lama dan satu
    sama lain** (keluarga violet → pink gradien kategori;
    tidak memakai pasangan kunci konsep lama "Audio &
    Media" `#8b5cf6→#9333ea`, delta 11-03). **Tidak ada
    kandidat yang perlu ditolak** pada audit ini — ke-9
    kandidat pertama lolos semuanya:

    | Slug | Gradien |
    | :--- | :--- |
    | **Kategori "Audio, Video & Media Lokal"** | `#8b5cf6 → #db2777` (violet-500 → pink-600) |
    | `audio-trimmer` | `#a855f7 → #db2777` (purple-500 → pink-600) |
    | `audio-volume-normalizer` | `#8b5cf6 → #c026d3` (violet-500 → fuchsia-600) |
    | `audio-speed-pitch-changer` | `#a78bfa → #9333ea` (violet-400 → purple-600) |
    | `screen-webcam-recorder` | `#f43f5e → #be123c` (rose-500 → rose-700) |
    | `video-frame-extractor` | `#ec4899 → #be185d` (pink-500 → pink-700) |
    | `video-metadata-inspector` | `#9333ea → #db2777` (purple-600 → pink-600) |
    | `subtitle-converter-time-shifter` | `#d946ef → #a21caf` (fuchsia-500 → fuchsia-700) |
    | `tone-noise-generator` | `#f472b6 → #db2777` (pink-400 → pink-600) |

    Audit programatik diulang di tiap sprint seperti
    kategori sebelumnya; duplikat lama tidak disentuh.
23. **Disiplin kejujuran per sprint.** Item UNVERIFIED di
    atas tidak boleh dikutip sebagai fakta di kode, UI,
    deskripsi tool, maupun commit message. Label kejujuran
    adalah **fitur**, bukan teks tempelan: daftar format =
    hasil decode aktual #143; MP3→WAV bukan peningkatan
    kualitas #143; peak ≠ LUFS + gerbang fixture #144;
    kualitas stretch di bawah DAW + rentang kebijakan
    #145; layar desktop-only + mime aktual + keterbatasan
    seek WebM #146; akurasi seek bukan frame-exact #147;
    bukan ffprobe + cakupan per lapis #148; styling tidak
    lossless + fallback encoding terlihat #149; rentang
    dengar vs speaker HP + binaural wajib headphone +
    gain awal rendah #150 — semuanya masuk daftar smoke
    test sprint pemiliknya.
24. **Toolchain & gotcha build carry-over.** Tidak ada
    build Wasm Go/TinyGo di kategori ini — tetapi
    `npm run build` tetap menjalankan `build:wasm` untuk
    modul kategori lama, jadi PATH toolchain Go/TinyGo +
    `GOTMPDIR` tetap dipasang sebelum build mengikuti
    kebiasaan repo. `astro check` menggantung di VM ini —
    `astro build` adalah gerbangnya. Verifikasi build selalu
    dari baris EXIT di log + isi `dist` (pelajaran
    DSG-4/DSG-5); jangan pernah menjalankan dua
    `npm run build` paralel. Bila rebuild mengubah
    `src/generated/wasm-manifest.json`, ikut di-commit
    sprint yang bersangkutan mengikuti pola repo.
25. **Deploy tetap per milestone (persetujuan Aris), bukan
    per sprint.** Tidak ada push/deploy di tahap
    perencanaan ini maupun di sprint mana pun kategori ini.

## Dua belas jebakan anti-halusinasi — ringkasan + kait verifikasi

| # | Jebakan (konsep §5) | Kait verifikasi (gate sprint) |
| :--- | :--- | :--- |
| 1 | "ffmpeg.wasm itu kecil (±10 MB)" | Tidak ada sprint yang mengimpor @ffmpeg/*; grep di MED-9 = 0; angka 32.232.419 B > 26.214.400 B tercatat di delta 11-09 |
| 2 | "Aktifkan core-mt biar cepat" | Tidak ada COOP/COEP ditambahkan di halaman mana pun; `public/_headers` tidak berubah di seluruh kategori (audit MED-9) |
| 3 | "Wrapper MIT = aman lisensi" | Register lisensi delta 11-06 lengkap sebelum pemakaian: LGPL-3.0 (lamejs), LGPL-2.1 (soundtouchjs), MPL-2.0 (mediabunny) tercatat, bukan ditemukan belakangan |
| 4 | Hardcode mime MediaRecorder | MED-7: tes stub isTypeSupported mensimulasikan Safari → ekstensi hasil `.mp4`; grep `video/webm` sebagai string hasil = 0 di komponen #146 |
| 5 | WebCodecs diasumsikan ada di mana-mana | MED-2: tes logika probe dengan stub (didukung → opsi ada; tidak → opsi tidak dirender); smoke Chromium memeriksa konsistensi UI ↔ hasil probe aktual |
| 6 | Lisensi encoder JS dianggap tanpa kewajiban | Delta 11-06 + halaman tentang situs mencatat keenam lisensi; tidak ada dependensi tanpa baris lisensi |
| 7 | decodeAudioData untuk berkas berapa pun | MED-2: tes — berkas di atas cap ditolak **sebelum** decode dengan pesan estimasi memori (uji lapisan caps/decode dengan stub) |
| 8 | Rekam layar dijanjikan di HP | MED-7: kartu Layar nonaktif pada UA mobile (uji lapisan deteksi + smoke 390px); salinan menyatakan fakta platform F12 |
| 9 | wavesurfer "v7" | Pin eksak 8.1.2 di package.json (tahap perencanaan); grep `wavesurfer` di MED-9 menunjukkan hanya impor v8 |
| 10 | SRT→VTT dianggap ganti ekstensi | MED-5: fixture parser konsep §3.C adalah gerbang tes (koma→titik, header WEBVTT, jepit + hitung, fallback encoding berbendera) |
| 11 | "Trim video" dikarang dari #143 | Tidak ada tool/fitur trim video di registry maupun UI kategori ini (audit MED-9 atas 8 deskripsi tool) |
| 12 | GIF dimasukkan sebagai fitur | Tidak ada ekspor GIF di #147 maupun tool mana pun; grep `gif` di komponen kategori ini hanya boleh menemukan penafian "bukan GIF" bila ada |

## Urutan eksekusi (dari konsep §3.B catatan urutan bangun, disesuaikan delta)

- **Sprint MED-1 — Fondasi Audio Bersama & #150 Generator
  Nada/Noise.** Fondasi `audio-pipeline` murni (`caps.ts`,
  `wav.ts`, `levels.ts` termasuk LUFS + fixture delta
  11-14, `noise.ts`, `tone.ts`, `format.ts`, `segment.ts`),
  kerangka `src/components/media/` + kelas CSS bersama
  `.med-*` di `src/styles/global.css`, shell kategori
  (gradien + intro + glyph, delta 11-03/11-22) — plus #150
  sebagai tool pembukti fondasi end-to-end (nol dependensi
  berkas, risiko terendah, etalase interactive-first).
  Gerbang: tes Node (header RIFF byte-exact + durasi PCM;
  peak/RMS fixture; **fixture LUFS 4 jangkar delta 11-14**;
  statistik noise pink/brown/white dalam toleransi;
  pemetaan slider log dua arah; salin-sample bit-exact),
  build hijau (172 tool, 13 kategori, sitemap 186 loc, 187
  halaman), smoke #150 (piano sentuh memainkan nada;
  osiloskop hidup; ekspor WAV terunduh), regresi penuh.
- **Sprint MED-2 — Editor Waveform: #143 Audio Trimmer.**
  `decode.ts` + `render.ts` + `export.ts` (WAV/MP3 lazy/
  WebCodecs-di-belakang-probe + mux mediabunny), komponen
  editor waveform bersama (wavesurfer + Regions), integrasi
  bg-jobs. Gerbang: tes Node (cap ditolak sebelum decode —
  lapisan stub; logika probe WebCodecs dengan stub; fade
  ramp monoton; **probe bundel lamejs: chunk produksi
  meng-encode MP3 sungguhan** lewat CDP), build hijau (173
  tool, sitemap 187 loc, 188 halaman), smoke #143 (muat
  berkas uji → waveform → geser region + nudge angka →
  loop A/B → ekspor WAV & MP3 terunduh; opsi WebCodecs
  konsisten dengan probe), regresi penuh.
- **Sprint MED-3 — Level: #144 Volume Booster & Normalizer.**
  Analisis + gain/limiter di pipeline yang sama; meter
  hidup; audisi A/B; **keputusan LUFS dieksekusi di sini**
  dari hasil fixture MED-1 (delta 11-14): lulus → mode
  loudness normalize tampil berlabel; gagal → dipotong dan
  dicatat. Gerbang: tes Node (headroom dihitung benar;
  normalize peak ke −1 dBFS menghasilkan peak tepat;
  clip terdeteksi pada sampel jenuh), build hijau (174
  tool, sitemap 188 loc, 189 halaman), smoke #144 (geser
  gain menggerakkan meter + badge Δ; audisi A/B tersinkron;
  peringatan clipping tampil pada fixture jenuh), regresi
  penuh.
- **Sprint MED-4 — Waktu & Nada: #145 Speed & Pitch.**
  Mode terkait (resample) + mode independen
  (`stretch.ts` + soundtouchjs lazy). Gerbang: tes Node
  (2× speed → fundamental +12 semitone terukur dari sinyal
  uji; mode independen: pitch +12 semitone dengan durasi
  dipertahankan ±toleransi yang dinyatakan; rentang di
  luar kebijakan ditolak berpesan), build hijau (175 tool,
  sitemap 189 loc, 190 halaman), smoke #145 (saklar mode
  ≥48px; slider speed menggerakkan indikator pitch di mode
  terkait; pratinjau 10 detik; chip preset ≥44px), regresi
  penuh.
- **Sprint MED-5 — Subtitle: #149 Konverter & Penggeser
  Waktu.** `media-pipeline/subtitle.ts` + editor cue hidup
  + sinkronisasi pemutar lokal. Gerbang: tes Node =
  **seluruh fixture parser konsep §3.C** (koma→titik;
  header WEBVTT; multi-baris; tanpa jam; tanpa nomor urut;
  shift negatif dijepit + terhitung; drift dua jangkar
  linear; Latin-1 tanpa mojibake + bendera fallback;
  keluaran UTF-8), build hijau (176 tool, sitemap 190 loc,
  191 halaman), smoke #149 (sunting cue di tempat; geser
  stepper mengubah statistik; putar media → cue aktif
  tersorot), regresi penuh.
- **Sprint MED-6 — Frame: #147 Ekstraktor Frame Video.**
  Primitif `<video>` + canvas, strip pratinjau progresif,
  filmstrip batch, unduh ZIP lewat pipa arsip proyek.
  Gerbang: tes Node/CDP (gambar hanya sesudah `seeked` —
  piksel frame cocok dengan timestamp, bukan frame
  sebelumnya; WebM durasi `Infinity` tertangani tanpa
  crash; filmstrip N frame menghasilkan N gambar), build
  hijau (177 tool, sitemap 191 loc, 192 halaman), smoke
  #147 (scrub strip; stepper ±1 frame/±1 detik; galeri +
  unduh per frame + ZIP), regresi penuh.
- **Sprint MED-7 — Rekam: #146 Perekam Layar/Webcam/
  Audio.** `media-pipeline/recorder.ts` + kartu sumber +
  self-view + timer/estimasi hidup. Gerbang: tes Node
  (pemilihan mime dari stub isTypeSupported — profil
  Chromium → webm, profil Safari → mp4, ekstensi dari mime
  aktual; izin tidak diminta sebelum klik — uji lapisan
  pemicu; kartu Layar nonaktif pada UA mobile), build
  hijau (178 tool, sitemap 192 loc, 193 halaman), smoke
  #146 (rekam audio dengan perangkat palsu CDP → hasil
  terputar + terunduh dengan ekstensi benar; keadaan
  mobile jujur), regresi penuh. **Batasan jujur:** izin
  kamera/mikrofon/layar nyata dan perekaman layar desktop
  tidak dapat diverifikasi headless — diverifikasi
  sejauh perangkat media palsu CDP mengizinkan dan dicatat
  apa adanya (preseden FIN-6/FIN-7).
- **Sprint MED-8 — Inspeksi: #148 Inspektur Metadata &
  Codec.** Tiga lapis (delta 11-19) + Worker mediainfo +
  `prepare-mediainfo.mjs` masuk rantai build. Gerbang:
  tes Node (parser box atas MP4 sintetis: brand/durasi/
  dimensi/jenis track cocok; fixture ekstensi menipu →
  codec tidak diturunkan dari ekstensi; pembaca chunk
  tidak memuat berkas utuh — uji lapisan pembaca dengan
  berkas 100 MB+ sintetis sparse), build hijau (179 tool,
  sitemap 193 loc, 194 halaman), smoke #148 (berkas uji →
  kartu fakta ketiga lapis terisi; wasm terverifikasi dari
  dist 2.637.071 B dan hanya termuat di halaman ini),
  regresi penuh.
- **Sprint MED-9 — Integrasi akhir.** Indeks search 8 tool
  (cakupan keyword/tags diverifikasi eksplisit — pelajaran
  DSG-7), halaman kategori tepat 8 tool, llms.txt memuat
  kategori + 8 tool, sitemap 193 loc dengan lastmod per
  halaman, master plan Kategori 11 ditandai selesai, audit
  gradien final diulang, ukuran graf final per tool
  dicatat, audit klaim U1–U8, audit Jebakan 1–12 (grep
  @ffmpeg = 0, _headers tak berubah, tak ada trim video/
  GIF), regresi penuh + smoke final 8/8, sensus responsive
  penuh 0 meluber. Angka akhir terverifikasi di bawah.

## Hal terbuka sebelum Sprint MED-1

1. **Tidak ada keputusan pemilik yang tertunda.** Semua
   keputusan §7 konsep sudah diadopsi sebagai delta di atas
   (11-09 ffmpeg, 11-10 MP3 lamejs, 11-11 LUFS gerbang
   fixture, 11-12 WebCodecs probe, 11-13 cap berlabel,
   11-17 tepi #149, 11-18 #146, 11-19 #148) atas perintah
   pemilik "kerjakan kategori 11" (2026-12-10) — dicatat di
   sini agar pemilik bisa menolak bila tidak setuju, bukan
   sebagai blocker.
2. **Sudah terpecahkan di perencanaan (bukan blocker):**
   bentuk fixture LUFS (delta 11-14 — empat jangkar
   independen, dua di antaranya ekspektasi terdokumentasi
   yang tidak diturunkan dari kode); bentuk modul bersama
   (delta 11-07/11-08); muxer WebCodecs = mediabunny
   (delta 11-06 — resolusi ketegangan §1.C vs §7.3
   konsep); semantik batal bg-jobs (delta 11-15);
   penyimpanan nol di v1 (delta 11-20).
3. **Perlu dikerjakan saat sprint berjalan (bukan blocker):**
   probe bundel lamejs di produksi (MED-2, delta 11-06/
   11-10 — satu-satunya gerbang yang dapat menghentikan
   sebuah sprint); keputusan LUFS dieksekusi dari fixture
   (MED-1 fixture, MED-3 pengiriman/pemotongan, delta
   11-14); `prepare-mediainfo.mjs` + rantai build (MED-8,
   delta 11-19); ukuran graf produksi per tool dari `dist`
   (semua sprint, delta 11-06).
4. **Hitungan integrasi akhir terverifikasi dari keadaan
   repo (10 Des 2026):** registry 171 berkas tool / 12
   kategori; sitemap berjalan 184 loc (171 + 12 + 1 —
   konsisten dengan build FIN-8: 185 halaman = 184 + 404).
   Kategori ini menambah 8 tool + 1 halaman kategori
   (`audio-video-media-lokal` adalah kategori **ketiga
   belas**): target akhir **179 tool, sitemap 193 loc
   (179 + 13 + 1), build 194 halaman (179 + 13 + 1 + 1)**.
   Angka per sprint di plan-med.md dihitung dari basis ini
   (kategori menjadi 13 sejak MED-1, jadi penambahan per
   sprint sesudahnya hanya +1 tool/+1 loc/+1 halaman).
   Pengecualian tercatat: tidak ada gerbang yang dapat
   mengubah jumlah tool akhir kategori ini (gerbang LUFS
   hanya mengubah satu mode di dalam #144, bukan tool).
5. **Tidak ada blocker teknis untuk MED-1.** Semua yang
   dibutuhkan MED-1 sudah terverifikasi di atas; kewajiban
   yang menggantung berada di sprint-nya masing-masing dan
   tidak menghalangi fondasi.

## Adendum MED-9 — integrasi akhir (2026-12-10)

**Build final bersih (satu build, EXIT:0 terverifikasi dari log +
isi `dist`): 179 tool, 13 kategori, sitemap 193 loc (semua
arc.ai.id, semua ber-lastmod), 194 halaman — Kategori 11
TUNTAS secara lokal (push/deploy milestone terpisah atas
persetujuan Aris).** Cleanup ponytail sebelum build mengubah
`src`, jadi build final ini memang dijalankan (bukan audit atas
dist MED-8): dua simbol mati ber-grep 0 rujukan dihapus —
`renderSegment` (render.ts) dan `bufferToWavArrayBuffer`
(export.ts); simbol internal-only/tipe lain dibiarkan (permukaan
API/fixture tes). Ukuran graf tidak berubah (keduanya sudah
ter-tree-shake). `src/generated/wasm-manifest.json` ikut
berubah mengikuti pola repo (delta 11-24).

**Audit search (pelajaran DSG-7):** indeks memuat 179 tool
termasuk 8/8 tool baru; generator membaca `keywords ?? tags` dan
kedelapan tool memakai `tags` — tidak ada perbaikan tags yang
perlu. **16/16 kueri representatif peringkat 0** lewat
search.wasm sungguhan dari dist final: potong audio (180,5),
trimmer (120,5), normalizer (120,5), loudness (60,5), pitch
(120,5), rekam layar (185,5), perekam (120,5), ekstrak frame
(210,5), thumbnail (120,5), metadata video (240,5), codec
(120,5), subtitle (120,5), srt (120,5), vtt (120,5), generator
nada (240,5), white noise (240,5) — skor = skor hit teratas.
Halaman kategori `audio-video-media-lokal` tepat 8 kartu tool;
llms.txt memuat heading kategori + 8/8 slug; glyph 8/8 slug.
**Audit gradien final: 203 entri / 193 unik; 9 pasangan baru
(kategori `#8b5cf6→#db2777` + 8 tool) unik terhadap seluruh
peta; 8 grup duplikat semuanya pasangan lama.**

**Audit 12 jebakan:** grep `@ffmpeg` di `src` + package.json =
0 (Jebakan 1/3/6); `public/_headers` identik dengan sebelum
kategori (`git diff a831534` = 0 baris — tanpa COOP/COEP,
Jebakan 2); mime #146 dari probe + `recorder.mimeType` aktual
(Jebakan 4, terverifikasi MED-7); WebCodecs hanya di belakang
`isConfigSupported` (Jebakan 5, delta 11-12); cap decode
ditegakkan sebelum decode berpesan estimasi memori (Jebakan 7);
kartu Layar nonaktif jujur di mobile (Jebakan 8, MED-7); pin
eksak keenam paket utuh di package.json — wavesurfer.js 8.1.2
(Jebakan 9), soundtouchjs 0.3.0, lamejs 1.2.1, music-metadata
13.2.2, mediainfo.js 0.3.9, mediabunny 1.66.6; fixture parser
subtitle gerbang MED-5 (Jebakan 10); **tidak ada fitur GIF
maupun trim/potong video di 8 deskripsi tool** (Jebakan 11–12;
grep `gif` di komponen kategori hanya menemukan `JSON.stringify`).

**Audit klaim U1–U8 — tidak ada yang terpromosi diam-diam
menjadi fakta:** tidak ada ETA/janji kecepatan per perangkat di
UI/komponen kategori (U1/U7; satu-satunya frasa "lebih cepat"
adalah komentar definisi faktor tempo di stretch.ts); jalur
pecah-rakit ffmpeg tidak ada (U2); cap dinyatakan sebagai
kebijakan/batas tool berlabel di UI (U3 — #143–#145 100 MB/20
menit sebelum decode, #146 60 menit, #147 500 MB/60 frame,
#148 2 GB, #149 5 MB/10.000 cue, #150 render 10 menit, #145
rentang 0,25×–4×/±12 semitone); LUFS #144 dikirim hanya sesudah
gerbang fixture delta 11-14 lulus di MED-1 (U4 tertutup bukti
fixture); tidak ada daftar codec Safari tertanam — opsi
WebCodecs murni hasil probe, satu-satunya penyebutan Safari di
UI adalah contoh format hasil recorder yang dibaca dari mime
aktual (U5/U6); gif.js tidak dipakai dan ukurannya tidak
dikutip (U8). Tanpa localStorage di 8/8 tool (delta 11-20).

**Ukuran graf produksi final per tool (diukur dari `dist/`
build final; graf JS yang dapat dicapai dari chunk tool
termasuk impor dinamis lazy bersyarat, di luar shell bersama
beranda):**

| Tool | Graf JS (mentah / Brotli) | Chunk |
|---|---|---|
| #143 audio-trimmer | 1.389.811 B / 277.237 B | 14 |
| #144 audio-volume-normalizer | 1.319.919 B / 258.802 B | 11 |
| #145 audio-speed-pitch-changer | 1.331.074 B / 261.461 B | 12 |
| #146 screen-webcam-recorder | 9.795 B / 3.552 B | 2 |
| #147 video-frame-extractor | 20.845 B / 8.448 B | 4 |
| #148 video-metadata-inspector | 310.231 B / 95.263 B | 28 |
| #149 subtitle-converter-time-shifter | 10.685 B / 4.035 B | 1 |
| #150 tone-noise-generator | 1.311.779 B / 255.373 B | 8 |

Graf #143–#145 dan #150 didominasi dua muatan lazy bersyarat
yang hanya dimuat saat dipilih: lame.all.js 530.087 B / 92.197 B
Brotli (ekspor MP3) dan chunk mediabunny 763.856 B / 155.878 B
Brotli (muxer WebCodecs di belakang probe) — keduanya tidak
dimuat saat halaman dibuka. wavesurfer+Regions
(52.647 + 21.304 B mentah) hanya di graf #143; soundtouchjs
(stretch 11.868 B) hanya #145. **MediaInfoModule.wasm =
2.637.071 B di dist, dirujuk HANYA dari chunk worker #148**
(grep seluruh `dist/_astro` = 1 berkas) dan tidak dirujuk
beranda/katalog/halaman tool lain. #146/#147/#149 nol
dependensi pihak ketiga di grafnya.

**Regresi & sensus & smoke pada dist final:** regresi Node
penuh `node --test tests/*.test.mjs` = 65 berkas, 1.244 tes,
0 gagal (EXIT:0); sensus responsive penuh 582 pemeriksaan
(194 halaman × 360/390/768), 0 meluber; smoke final CDP 10/10
(beranda + halaman kategori + 8/8 tool) dengan 0 console error,
0 pelanggaran CSP, 0 request eksternal, 0 request `.wasm`/
`wasm_exec.js` di semua halaman yang dibuka, dan beranda &
halaman kategori 0 chunk kategori ini.

**Kejujuran hitungan todo:** todo-med.md memuat 41 baris
checkbox aktual (MED-8 tertulis 5 baris) vs header "40 item"
(MED-8 dihitung 4) — tidak ada item hilang, hanya perbedaan
hitung baris vs item (pola FIN-8). Batasan yang tetap tercatat:
perekaman layar/izin perangkat nyata dan perilaku
Safari/Firefox tidak terverifikasi headless (MED-7); kecepatan
WebCodecs di HP kelas bawah, plafon decode iOS, dan thermal
throttling tetap UNVERIFIED (U1/U3/U7) dan tidak dijanjikan di
mana pun.
