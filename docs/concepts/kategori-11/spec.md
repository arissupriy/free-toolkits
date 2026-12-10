# free-toolkits — Spesifikasi Produksi Kategori 11: Audio, Video & Media Lokal (8 Tools)

Dokumen ini merupakan spesifikasi teknis **tanpa asumsi** berbasis riset teknis terbaru per **Desember 2026**. Seluruh klaim yang memikul beban di dokumen ini menelusur ke register fakta terverifikasi pada laporan riset `research_notes/kategori-11-audio-video-media-20261210/report.md` (verifikasi ke registry npm + **isi tarball aktual yang diunduh dan diukur**, dokumentasi resmi Cloudflare/MDN/BCD, dan kode repo), yang dilakukan **10 Desember 2026**. Dokumen ini disusun sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 8 alat Kategori 11 (#143–#150) secara presisi dan bebas halusinasi.

Kategori ini adalah kategori yang **tidak pernah dibangun**: audit retrofit 2026-12-10 membuktikan master plan §11 masih berstatus `plan` semua (nol entri registry, nol komponen, nol konsep, nol commit), sementara angka 171 tool tercapai lewat tool ekstra di kategori lain. Master plan §11 memberi **nama tool saja** — tidak ada deskripsi fungsi di luar nama (F1). Ruang lingkup fungsi per tool di §2 dokumen ini karena itu adalah **rekonstruksi riset yang dikunci spek ini sebagai keputusan**, bukan warisan plan; butir yang merupakan pilihan pemilik yang sesungguhnya dikumpulkan di §7 sebagai keputusan kerja yang dapat diarahkan ulang Aris saat review.

Verifikasi penulis spec (10 Desember 2026) **mengonfirmasi** angka-angka beban riset dari sisi repo: (1) slug kategori dihitung dengan **menjalankan logika `categorySlug()`** (`src/lib/categories.ts`) atas nama §11 → `audio-video-media-lokal`; (2) **audit gradien programatik** atas seluruh 184 pasangan unik di `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` + `BRAND_GRADIENT` — pasangan kategori terpilih `#8b5cf6 → #db2777` **bebas tabrakan**, dan satu kandidat (`#7c3aed → #db2777`) terbukti **bertabrakan** dengan `json-to-ts-zod` dan ditolak (§1.A); (3) registry saat ini berisi tepat **171** berkas `src/content/tools/*.json` dan tidak ada satu pun tool audio/video/subtitle di dalamnya; (4) API registry bg-jobs di `src/lib/jobs/store.ts` persis sebagaimana dilaporkan riset (F21: `registerJob`/`setProgress`/`setAbort`/`completeJob`/`failJob`); (5) mekanisme `FULL_RELOAD_SLUGS` ada di `src/lib/site.ts` sebagaimana dirujuk analisis COOP/COEP riset (F8). **Tidak ada butir UNVERIFIED yang ditutup penulis spec kali ini** — U1–U8 dibawa utuh ke §6.B dan tidak boleh dikutip sebagai fakta oleh siapa pun yang mengimplementasikan spek ini.

**Putusan headline yang tidak boleh dilunakkan: ffmpeg.wasm IMPOSSIBLE di situs ini.** Wasm `@ffmpeg/core` 0.12.10 terukur **32.232.419 B** (single-thread) / **32.718.323 B** (multi-thread) — keduanya melebihi batas **25 MiB per berkas** Cloudflare Workers Static Assets (26.214.400 B); core yang didistribusikan berlisensi **GPL-2.0-or-later** (wrapper-nya MIT, core-nya tidak); hosting CDN diblokir CSP produksi (`connect-src 'self'`); satu-satunya core yang muat (0.11.0, 24.465.514 B) adalah lini lama tak terawat. Kategori ini karena itu **8/8 JavaScript native, nol ffmpeg, nol modul Wasm baru** — dan kedua tebakan TinyGo master plan (#148, #149) gugur oleh bukti (§3.A).

---

## 1. Overview, Prinsip & Stack Terverifikasi

### A. Posisi kategori

Kategori 11 adalah **Audio, Video & Media Lokal** (#143–#150, 8 tools) — nama diambil **verbatim** dari heading master plan §11: pemotong audio (#143), peningkat volume & normalizer (#144), pengubah kecepatan & pitch (#145), perekam layar/webcam/audio lokal (#146), pengekstrak frame/thumbnail video (#147), inspektur metadata & codec video (#148), konverter subtitle SRT→VTT & penggeser waktu (#149), serta generator nada/frekuensi & white noise (#150).

Slug kategori (mengikuti `categorySlug()` di `src/lib/categories.ts`: lowercase, `&` menjadi spasi, run non-alfanumerik menjadi satu `-`, strip `-` di tepi — diverifikasi penulis spec dengan menjalankan logikanya): `audio-video-media-lokal`. Judul tampilan: "Audio, Video & Media Lokal".

**Gradien kategori — dipilih di spek ini, dengan bukti audit.** Mengikuti pola delta kategori sebelumnya (kunci nama lengkap baru, BUKAN kunci konsep lama), pasangan untuk `Audio, Video & Media Lokal` adalah **`#8b5cf6 → #db2777`** (violet-500 → pink-600: keluarga violet dari kunci lama 'Audio & Media', diarahkan ke pink media/play). Bukti pemeriksaan (audit programatik penulis spec atas 184 pasangan unik terdaftar): pasangan ini **tidak muncul** di `CATEGORY_GRADIENTS`, `TOOL_GRADIENTS`, maupun `BRAND_GRADIENT`. Kandidat yang **ditolak oleh audit yang sama**: `#8b5cf6 → #9333ea` — pasangan kunci konsep lama 'Audio & Media', sudah dipakai (dan juga pasangan tool `exif-stripper`); `#7c3aed → #db2777` — bertabrakan dengan tool `json-to-ts-zod`. Pasangan gradien untuk 8 tool individual adalah kewajiban tahap perencanaan dengan metode audit yang sama (§3.B).

Perbedaan mendasar kategori ini dari semua kategori sebelumnya: **medianya berat dan memorinya nyata**. Tool-tool sebelumnya mengolah teks, angka, dan gambar; tool-tool ini mengolah berkas yang terdecode menjadi **±23 MB PCM per menit** (F13) dan rekaman yang menahan Blob di memori. Garis pemisah arsitekturnya karena itu adalah **kejujuran kapabilitas platform** (dukungan format = matriks browser pengguna, bukan klaim statis; perekaman layar = desktop-only oleh platform, bukan oleh kemalasan implementasi), **kejujuran lisensi** (core ffmpeg GPL dan encoder LGPL/MPL tertulis di muka, diputuskan dengan fakta, pola preseden APCA Kategori 7 dan Bowser-vs-UAParser Kategori 8), dan **batas berlabel sebagai fitur** (cap ukuran/durasi per tool adalah kebijakan produk yang dinyatakan dengan aritmetika memorinya, §1.B.8, §7.4 — bukan crash diam-diam di tab mobile).

### B. Prinsip non-negosiable

1. **100% client-side, zero-upload, zero backend.** Tidak ada tool Kategori 11 yang membutuhkan jaringan setelah halaman dimuat. Berkas media pengguna tidak pernah meninggalkan perangkat — untuk #146 ini benar secara konstruksi (izin perangkat hanya atas klik eksplisit, semua Blob lokal), dan untuk semua tool lain dinyatakan di UI.
2. **ffmpeg tidak ada di kategori ini — dan tidak ada di peta jalan kategori ini.** Bukan "ditunda": core saat ini tidak dapat di-host (F3, F4), core lama tidak layak (F5), CDN terblokir CSP (F6), dan MT membayar harga cross-origin isolation untuk core yang tetap tidak muat (F8). Rencana apa pun yang menaruh ffmpeg di kategori ini tanpa menjawab §6.A F3/F4 adalah rencana cacat (Jebakan 1–3). Jalan keluar pecah-rakit Blob URL berstatus UNVERIFIED (U2) dan **tidak** menjadi fondasi v1 (keputusan §7.1).
3. **Kapabilitas dinyatakan dari probe, bukan dari klaim.** Format decode audio = yang dapat didecode browser pengguna; mime rekaman = hasil `isTypeSupported` + baca-kembali `recorder.mimeType`; ekspor WebCodecs = hanya bila `isConfigSupported` lolos. Daftar "format yang didukung browser Anda" dihasilkan dari uji aktual di perangkat pengguna, bukan teks statis (§2 per tool).
4. **ATURAN PEMILIK 1 — Interaktif & animatif sesuai fungsi (mengikat, 2026-12-08).** Setiap tool adalah workspace interaktif yang dirancang dari fungsinya — editor waveform dengan scrub sentuh, audisi A/B, strip frame yang dapat digeser, tombol rekam raksasa — **bukan sekadar form** (input → tombol → teks output = GAGAL brief). Berbeda dengan kategori sebelumnya, aturan ini di kategori ini dirancang **sejak tahap konsep** per perintah pemilik, dan desain per tool di §2 adalah **persyaratan**, bukan saran. Tool lama ditahan apa adanya (retrofit pass berjalan setelah kategori ini live, per urutan kerja pemilik).
5. **ATURAN PEMILIK 2 — Mobile UX dirancang sengaja (mengikat, 2026-12-08).** Responsive tanpa-overflow (gerbang `tests/responsive-audit.mjs` pada 390px) hanyalah **lantai**. Setiap tool wajib merancang pengalaman mobile-nya: area sentuh efektif **≥44×44px** untuk semua handle dan aksi (aksi primer ekspor/rekam **≥52–64px** sebagaimana dirinci per tool), aksi utama terjangkau ibu jari, setiap drag/pinch punya **alternatif non-gesture** yang setara (input angka, stepper, tombol nudge), **tidak ada makna yang hanya tersedia lewat hover atau pointer presisi**. Animasi wajib menghormati `prefers-reduced-motion`. Keadaan platform yang tidak tersedia di mobile (mode layar #146) dirancang sebagai warga kelas satu, bukan pesan error.
6. **Pekerjaan panjang = bg-jobs.** Render/encode yang melebihi beberapa detik wajib mendaftar ke registry `window.__feeJobs` (F21) persis seperti job gambar: progres berbasis tahap/persen, dan tombol batal yang benar-benar membatalkan. `OfflineAudioContext` **tidak dapat dibatalkan di tengah render** — batal berarti membuang konteks + hasil dan memulai dari keadaan bersih; itu yang diimplementasikan dan dinyatakan, bukan tombol batal kosmetik (§3.B). Desain **tidak menjanjikan estimasi waktu** (dampak thermal di HP UNVERIFIED, U7).
7. **Izin perangkat hanya dari klik eksplisit.** Kamera/mikrofon/layar tidak pernah diminta saat halaman dimuat (preseden proyek: kamera QR #97 hanya atas klik). Indikator merekam selalu terlihat selama perekaman.
8. **Batas ukuran/durasi adalah kebijakan produk berlabel.** Setiap tool berbasis decode/encode/rekam memiliki cap eksplisit (§7.4) yang ditegakkan **sebelum** pekerjaan mahal dimulai, dengan pesan jujur yang menyebut alasannya (estimasi memori), bukan penolakan generik. Berkas di luar cap ditolak berpesan — tidak pernah crash, tidak pernah diproses sebagian diam-diam.
9. **Lazy per tool, beranda & katalog tetap bersih.** Tidak ada modul Wasm Go/TinyGo baru di kategori ini (§3.A). Satu-satunya wasm adalah `MediaInfoModule.wasm` pihak ketiga di #148 (2.637.071 B, BSD-2-Clause, berjalan di Web Worker sesuai aturan proyek — wasm Emscripten, bukan Go/TinyGo, sehingga aturan `wasm_exec.js` tidak berlaku padanya). Muatan lazy lain hanya chunk JS per halaman tool (wavesurfer.js, lamejs, soundtouchjs, music-metadata). Beranda & katalog tetap 0 referensi `.wasm`/`wasm_exec.js` dan tidak memuat chunk kategori ini. CSP situs tidak berubah; tidak ada origin eksternal baru.
10. **GIF bukan cakupan kategori ini.** Tidak ada tool #143–#150 yang bernama atau berfungsi GIF (F1). Memasukkan fitur GIF adalah scope creep tanpa mandat plan (Jebakan 12). Demikian pula **tidak ada tool video trimmer** di kategori ini — #143 adalah *Audio* Trimmer; trim video tanpa re-encode terikat keyframe dan bukan nama tool mana pun di §11 plan (Jebakan 11).

### C. Stack & versi terverifikasi (Desember 2026)

Kategori ini berjalan di atas **API platform native, satu pipeline audio tulisan tangan bersama, dan lima dependensi lazy** yang kelayakannya dibuktikan riset dari tarball aktual. Tidak ada pustaka lain yang dipakai pada v1 selain yang tercantum.

| Komponen | Paket / Runtime | Versi Terverifikasi | Lisensi | Metode verifikasi | Peran Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Mesin audio #143–#145, #150** | Web Audio API (`decodeAudioData`, `OfflineAudioContext`, `AnalyserNode`) | API platform | — | Dokumentasi MDN + fakta decode/memori terukur (F13) | Pipeline audio bersama (§3.B) |
| **Waveform #143–#145** | wavesurfer.js (+ plugin Regions) | **8.1.2** | **BSD-3-Clause** | Tarball aktual diukur riset: core esm **54.519 B mentah / 13.795 B Brotli**; plugin Regions **23.073 B mentah** (F14). Latest adalah v8 — spec yang menulis v7 mengunci API generasi lama (Jebakan 9) | Editor waveform + seleksi region (lazy per tool) |
| **Ekspor WAV** | Header RIFF tulisan tangan + PCM 16-bit interleave | kode sendiri | — | Format terdokumentasi; ±60 baris, nol library (F22); preseden encoder tulisan tangan proyek (terbilang Kategori 10) | Ekspor lossless #143–#145, #150 |
| **Ekspor MP3 (opsional)** | lamejs | **1.2.1** | **LGPL-3.0** | Tarball aktual diukur riset: `lame.min.js` **156.043 B mentah / 46.239 B Brotli** (F15). Lisensi tercatat sebagai catatan kepatuhan (Jebakan 6, keputusan §7.2) | Ekspor MP3 #143–#145 (lazy, hanya saat dipilih) |
| **Pitch independen #145** | soundtouchjs | **0.3.0** | **LGPL-2.1** | Tarball aktual diukur riset: berkas dist **25.065 B mentah** (F16) | Time-stretch/pitch-shift di render offline #145 |
| **Perekam #146** | `MediaRecorder` + `getUserMedia`/`getDisplayMedia` | API platform | — | Matriks mime per browser dari MDN/BCD (F11, F12); **nol library** | #146 |
| **Ekstrak frame #147** | Elemen `<video>` + canvas (`drawImage`, `toBlob`) | API platform | — | Perilaku seek/`seeked` terdokumentasi; caveat akurasi dinyatakan di §2 #147 | #147 |
| **Inspektur #148 lapis tag** | music-metadata | **13.2.2** | MIT | Registry npm; parser modular per format, tree-shakeable (F20) | Tag & properti audio/video #148 (lazy) |
| **Inspektur #148 lapis dalam** | mediainfo.js (`MediaInfoModule.wasm`) | **0.3.9** | **BSD-2-Clause** | Tarball aktual diukur riset: wasm **2.637.071 B** (F19) — jauh di dalam gerbang 25 MiB; berjalan di Web Worker; baca berkas per chunk (`analyzeData`) | Inspeksi codec/container dalam #148 (lazy) |
| **Subtitle #149** | Parser mesin-status tulisan tangan (±150 baris) | kode sendiri | — | Fakta format W3C WebVTT vs SRT (F23); fixture dikunci di §3.C | #149 |
| **Generator #150** | `OscillatorNode` + buffer noise tulisan tangan | API platform + kode sendiri | — | Algoritma noise terdokumentasi (white/pink keluarga Kellet/brown integrator); fixture statistik di §3.C | #150, **nol dependensi** |

**Terverifikasi tapi TIDAK dipakai** (dicatat agar tidak diimpor tanpa alasan):

| Pustaka / jalur | Versi | Alasan tidak dipakai |
| :--- | :--- | :--- |
| `@ffmpeg/core` / `@ffmpeg/core-mt` | 0.12.10 (**GPL-2.0-or-later**) | **Impossible di situs ini**: wasm 32.232.419 B (ST) / 32.718.323 B (MT) > batas 25 MiB per berkas Cloudflare (F3, F4); lisensi core GPL (F2); MT menambah harga COOP/COEP + full-reload dan tetap tidak muat serta tetap ±2–4× lebih lambat dari native/WebCodecs (F7, F8). Wrapper `@ffmpeg/ffmpeg` 0.12.15 berlisensi MIT — yang didistribusikan adalah core-nya (Jebakan 3) |
| `@ffmpeg/core` lama | 0.11.0 | Satu-satunya core yang muat (24.465.514 B, F5) tetapi lini tak terawat, wrapper API lama, FFmpeg lebih tua. Muat bukan berarti layak (keputusan §7.1) |
| Hosting core ffmpeg via CDN (unpkg/jsdelivr) | — | **Ditolak oleh dua fakta situs**: CSP produksi `connect-src 'self' blob: data:` memblokir fetch lintas origin (F6), dan preseden proyek menolak loader CDN runtime (zxing-wasm di-self-host paksa di Kategori 6) |
| `mediabunny` | 1.66.6 (**MPL-2.0**) | **Kandidat peningkatan, bukan v1**: mux/demux WebCodecs + trim paket. Bundle min penuh 760.688 B mentah; build tree-shaken ±143 KB gzip (pengukuran pihak ketiga) (F18). Jalur presisi #147 dan mux ekspor WebCodecs memakainya **hanya bila** jalur peningkatan itu diambil lewat keputusan §7.3/§7.7 — lisensi MPL-2.0 (copyleft tingkat berkas) tercatat di register §6.A |
| `modern-gif` / `gif.js` | 2.1.0 (MIT) / 0.2.0 (MIT) | **Di luar cakupan**: tidak ada tool GIF di kategori ini (prinsip §1.B.10, Jebakan 12). modern-gif terukur (encoder 32.325 B + worker 32.507 B mentah, F17) hanya agar usulan masa depan tidak perlu menebak; gif.js basi (registry tak berubah sejak 2022) dan ukuran worker-nya UNVERIFIED (U8) |
| `mp4box` | 2.6.0 (BSD-3-Clause) | Demuxer MP4 untuk jalur presisi WebCodecs #147 — kandidat peningkatan yang sama dengan mediabunny, bukan v1 (F20, keputusan §7.7) |
| Parser MP4/MKV/AVI di TinyGo untuk #148 | tebakan master plan | **Gugur**: menulis parser EBML/box dari nol untuk kalah cakupan dari MediaInfoLib (wasm 2.637.071 B) adalah usaha terbesar dengan hasil tersempit (§3.A) |
| Wasm untuk #149 | tebakan master plan | **Gugur**: aritmetika teks + timestamp murni; tidak ada satu pun alasan teknis untuk Wasm (§3.A) |

### D. Konteks platform Desember 2026 (dasar rekomendasi)

1. **Memori decode adalah dinding utama kategori ini.** PCM float32 stereo 48 kHz = 384.000 B/detik ≈ **23 MB/menit**; memo suara 2 jam ≈ **1,4 GB** PCM dan laporan produksi nyata menunjukkan tab mobile mati pada decode sebesar itu. `decodeAudioData` juga menuntut seluruh berkas sebagai satu ArrayBuffer sebelum mulai (F13). Plafon keras per perangkat (khususnya iOS Safari) sebagai satu angka adalah UNVERIFIED (U3) — yang terverifikasi adalah mekanisme dindingnya; karena itu cap dirumuskan sebagai kebijakan dengan aritmetika (§7.4), bukan sebagai klaim batas platform.
2. **WebCodecs adalah jalur peningkatan, bukan fondasi.** VideoEncoder/Decoder: Chrome/Edge 94+, Firefox 130+ **desktop saja** (Firefox Android: tidak ada), Safari 16.4+. AudioEncoder/Decoder: Safari **baru dari versi 26** — Safari ≤25 tidak memilikinya sama sekali (F10). Rincian codec per browser di luar Chromium UNVERIFIED (U5, U6). WebCodecs juga tidak membaca/menulis kontainer — selalu butuh muxer/demuxer pendamping (mediabunny, §1.C).
3. **Tidak ada mime MediaRecorder yang universal.** Chromium → WebM (VP8/VP9 + Opus, sebagian MP4 di versi baru); Safari → MP4 (H.264 + AAC); Firefox → WebM/Ogg Opus (F11). WebM hasil MediaRecorder ditulis inkremental **tanpa metadata durasi/seek index** — pemutar dapat gagal menampilkan seek bar pada hasil mentah. Menamai ulang ekstensi tidak mentranskode apa pun.
4. **Perekaman layar adalah kapabilitas desktop.** `getDisplayMedia` tidak didukung di iOS Safari maupun Chrome/Firefox Android (F12). Ini fakta platform, bukan batasan implementasi — UI #146 wajib menyatakannya sebelum pengguna mencarinya.
5. **Kecepatan ffmpeg.wasm terukur jauh di bawah native** (benchmark resmi proyek v0.12.3: ST 128,8 dtk vs MT 60,4 dtk vs native 5,2 dtk untuk transcode WebM 1 MB → MP4; pengukuran independen Nov 2026 konsisten arahnya) — dan semua benchmark itu desktop; angka di HP Android kelas bawah UNVERIFIED (U1, F7). Argumen "pakai ffmpeg saja biar lengkap" gugur di ukuran (F3/F4) sebelum sempat gugur di kecepatan.
6. **Unduhan hasil di iOS mendarat di Files, bukan Photos.** Salinan UI hasil untuk video (#146, #147) harus jujur soal ini di perangkat sentuh Apple.
7. **Kebenaran loudness punya gerbang verifikasi sendiri.** Peak/RMS adalah aritmetika pasti; **LUFS terintegrasi BS.1770** (K-weighting + gating) algoritmanya terdokumentasi publik tetapi kebenaran implementasi tulisan tangan **belum dibuktikan fixture** — UNVERIFIED (U4) dengan gerbang di §7.5.

---

## 2. Matriks Spesifikasi Detail 8 Tools (#143–#150)

Slug mengikuti konvensi registry (`kebab-case` bahasa Inggris singkat, konsisten dengan tool yang sudah live). Slug di bawah adalah **usulan spek**; slug final diputuskan pada tahap adaptasi/perencanaan. Untuk setiap tool: desain interaktif dan desain mobile UX adalah **persyaratan mengikat** (§1.B.4–5), bukan saran. Pola halaman mengikuti ToolLayout yang berlaku: deskripsi ringkas di atas, workspace langsung, detail lengkap di bawah workspace. Cap ukuran/durasi per tool merujuk tabel kebijakan §7.4.

### #143 — Audio Trimmer & Cutter · usulan slug `audio-trimmer`

- **Tujuan.** Memotong rentang waktu dari berkas audio secara lokal — dengan seleksi visual pada waveform, pratinjau potongan sebelum render, dan ekspor ke format yang benar-benar dapat dihasilkan browser pengguna.
- **Engine.** JS native — **pipeline audio bersama** (§3.B): berkas → `decodeAudioData` → editor waveform **wavesurfer.js 8.1.2** (BSD-3-Clause; core 54.519 B mentah / 13.795 B Brotli + plugin Regions 23.073 B mentah, lazy per tool, F14) → render segmen. Untuk **potong murni** (tanpa fade), render cukup menyalin rentang sample dari AudioBuffer — lebih cepat dan **bit-exact**; `OfflineAudioContext` hanya dipakai bila fade aktif. Meng-decode ulang untuk memotong padahal salin-sample cukup adalah Jebakan riset §5 riset (buang waktu + risiko).
- **Ekspor (mengikat).** **WAV** tulisan tangan (lossless dari PCM terdecode — UI wajib menyatakan bahwa MP3→WAV **bukan** peningkatan kualitas, Jebakan riset); **MP3** via lamejs 1.2.1 (LGPL-3.0, 46.239 B Brotli, lazy **hanya saat MP3 dipilih**, keputusan §7.2); **Opus/AAC** via WebCodecs `AudioEncoder` + mux mediabunny **hanya di belakang probe runtime** (`AudioEncoder.isConfigSupported`) — opsi tidak ditampilkan sama sekali bila tidak didukung (Safari ≤25 tidak punya AudioEncoder; Firefox Android tidak punya WebCodecs — F10, U5, U6; keputusan §7.3). Menampilkan opsi lalu gagal adalah pola yang dilarang.
- **Fade in/out opsional per tepi** (gain ramp saat render offline) — fitur standar trimmer, murah di jalur ini, termasuk v1.
- **Batas jujur (mengikat).** Format masukan = yang dapat didecode browser pengguna (Safari tidak mendecode OGG Vorbis/FLAC via Web Audio; Chromium tidak mendecode sebagian Apple Lossless). Halaman menampilkan daftar "format yang didukung browser Anda" dari uji decode aktual. Cap berkas/durasi: §7.4 — penolakan terjadi **sebelum** decode, dengan estimasi memori PCM disebut di pesan.
- **Interaktif (desktop) — WAJIB.** Waveform adalah workspace-nya: scrub langsung di gelombang, region dengan playhead hidup, **loop A/B** untuk memeriksa potongan (putar segmen saja, berulang), panel hasil dengan perbandingan durasi/ukuran sebelum–sesudah dan pemutar hasil.
- **Mobile UX — WAJIB.** Scrub **sentuh** langsung pada waveform; **pinch-zoom + tombol zoom ±** (keduanya, bukan salah satu); pegangan tepi region **≥44px**; alternatif presisi non-gesture selalu ada: input angka mm:ss.ms untuk awal/akhir + tombol nudge ±0,1 dtk **≥44px** — tidak ada jalur presisi yang bergantung hover/mouse (Jebakan riset §5). Tombol Ekspor primer **≥52px** di zona ibu jari. Render > 3 detik terdaftar di bg-jobs dengan progres + batal (§1.B.6).

### #144 — Audio Volume Booster & Normalizer · usulan slug `audio-volume-normalizer`

- **Tujuan.** Menaikkan/menormalkan level audio dengan pengukuran yang benar — peak, RMS, dan loudness dibedakan dan dilabeli — tanpa menjual distorsi clipping sebagai keberhasilan.
- **Engine.** JS native, **pipeline audio yang sama dengan #143** (§3.B). Analisis dari PCM terdecode; render via `OfflineAudioContext` (GainNode + DynamicsCompressorNode); ekspor tumpukan yang sama persis dengan #143 (WAV/MP3/WebCodecs-di-belakang-probe).
- **Semantik yang mengikat.**
  - **Analisis:** peak absolut (dBFS) dan RMS adalah aritmetika pasti. **LUFS terintegrasi (BS.1770: K-weighting + gating)** ditulis tangan **tetapi** kebenaran implementasinya wajib dikunci fixture terhadap berkas uji berlevel diketahui **sebelum angka LUFS ditampilkan sebagai klaim** — statusnya UNVERIFIED (U4) dengan gerbang keputusan §7.5: bila fixture gagal di tahap build, mode LUFS **dipotong dari v1**, bukan dikirim tak terverifikasi.
  - **Boost:** gain linear/dB. Tool wajib (a) menampilkan **headroom** sebelum render, (b) menawarkan **limiter** (DynamicsCompressorNode: threshold −1 dB, ratio tinggi) sebagai saklar berlabel, (c) tidak pernah membiarkan pengguna mengekspor klip terpotong **tanpa peringatan yang terlihat**.
  - **Normalize dua mode berlabel jelas:** *peak normalize* (ke −x dBFS) dan *loudness normalize* (ke −x LUFS). Peak dan LUFS **tidak pernah dicampur** dalam satu angka "volume" (Jebakan riset §6). Target LUFS adalah **input pengguna**; preset angka apa pun yang ditampilkan berlabel "target umum", bukan standar platform yang dijanjikan — target loudness platform streaming adalah kebijakan platform yang berubah, bukan fakta yang ditanam.
- **Interaktif (desktop) — WAJIB.** **Meter level hidup** saat pemutaran (AnalyserNode); tampilan sebelum vs sesudah sebagai **dua waveform bertumpuk** dengan badge ΔdB/ΔLUFS; **audisi A/B**: dua tombol putar besar (Asli / Hasil) yang tersinkron posisi; slider gain dB dengan bacaan numerik tersinkron dua arah; peringatan clipping sebagai **pita merah pada waveform** di titik sampel yang jenuh.
- **Mobile UX — WAJIB.** Semua kontrol ≥44px; tombol audisi A/B besar di zona ibu jari; slider gain selalu berpasangan input angka (tidak ada nilai yang hanya bisa diatur lewat drag).

### #145 — Audio Speed & Pitch Changer · usulan slug `audio-speed-pitch-changer`

- **Tujuan.** Mengubah tempo dan/atau pitch audio dengan fisika DSP-nya dinyatakan jujur di UI — pengguna melihat kapan keduanya terkait dan kapan independen, bukan menemukannya sebagai kejutan.
- **Engine.** JS native **hybrid**, pipeline audio bersama (§3.B):
  - **Mode terkait** (speed ± pitch bersama): resample — mengubah `playbackRate` sumber buffer. 2× speed = +12 semitone adalah **fakta fisika resample**, bukan bug. Render offline sekejap, termurah, bit-prediktabel.
  - **Mode independen** (speed tanpa pitch / pitch tanpa speed): time-stretch/pitch-shift via **soundtouchjs 0.3.0** (LGPL-2.1, dist 25.065 B terukur, F16) di dalam render offline. Kualitas time-stretch JS murni **di bawah kualitas DAW** — dinyatakan sebagai label jujur, dan pratinjau mendahului ekspor.
  - **Pratinjau real-time:** `AudioBufferSourceNode`/`preservesPitch` untuk mode terkait — dukungan & kualitas algoritma bawaan **berbeda per browser**; tidak dijanjikan seragam (Jebakan riset §7). Mode independen dipratinjau sebagai render pendek (10 detik pertama).
- **Rentang kebijakan tool (berlabel, keputusan §7.8):** speed **0,25×–4×**; pitch **±12 semitone**. Ini judgement produk yang dinyatakan, bukan batas platform.
- **Interaktif (desktop) — WAJIB.** Dua slider besar yang **terkait secara visual**: menggeser speed dalam mode terkait menggerakkan indikator pitch secara simultan; **keyboard piano mini** untuk memilih pitch target dalam semitone; pratinjau putar 10 detik pertama sebelum render penuh.
- **Mobile UX — WAJIB.** Saklar mode "Kaitkan speed & pitch" **≥48px**; chip preset (0,5× / 1,25× / 1,5× / 2×) **≥44px**; slider selalu berpasangan bacaan numerik; tombol piano ≥44px. Ekspor memakai tumpukan #143; render panjang terdaftar di bg-jobs (§1.B.6).

### #146 — Local Screen, Webcam & Audio Recorder · usulan slug `screen-webcam-recorder`

- **Tujuan.** Merekam layar, webcam, dan/atau audio sepenuhnya lokal — tanpa server, tanpa unggahan — dengan format hasil dinyatakan apa adanya sesuai browser pengguna.
- **Engine.** JS native murni, **nol library**: `getDisplayMedia` (layar/jendela/tab), `getUserMedia` (webcam/mikrofon), `MediaRecorder`. Gabungan layar+kamera via compositing canvas `captureStream` (webcam sebagai picture-in-picture) mengikuti pola perekam browser produksi.
- **Mime diprobe, tidak pernah ditebak (mengikat).** Daftar preferensi terurut → `MediaRecorder.isTypeSupported()` → baca kembali **`recorder.mimeType` aktual** → nama/tipe Blob dari nilai aktual itu. Hardcode `video/webm` adalah Jebakan 4 (kasus produksi nyata: hasil Safari MP4 diberi label WebM). Bitrate dapat diatur (`videoBitsPerSecond`/`audioBitsPerSecond`).
- **Tidak ada transcode pasca-rekam di v1 (mengikat, keputusan §7.6).** Hasil adalah format yang dihasilkan browser pengguna, dinyatakan apa adanya dengan ekstensi yang benar. Mengonversi WebM↔MP4 adalah pekerjaan ffmpeg/WebCodecs — di luar nama tool ini dan di luar putusan §1.B.2.
- **WebM tanpa metadata durasi (mengikat).** Hasil rekaman WebM mentah dapat kehilangan seek bar di pemutar (F11). Tool wajib **menyatakan ini** pada panel hasil untuk berkas WebM; remux perbaikan bukan cakupan v1 (§7.6).
- **Privasi (mengikat).** Izin hanya diminta **saat tombol ditekan** (§1.B.7); tidak ada perekaman yang mulai sendiri; indikator merekam selalu terlihat; semua Blob lokal, nol unggahan — benar secara konstruksi.
- **Batas (kebijakan, §7.4).** MediaRecorder menahan hasil sebagai Blob chunk di memori — rekaman layar 1080p berjam-jam adalah risiko memori nyata. Tool menampilkan **penghitung durasi + estimasi ukuran hidup**, peringatan ambang, dan cap durasi berlabel.
- **Interaktif (desktop) — WAJIB.** Pemilih sumber sebagai kartu besar; pratinjau diri (self-view) sebelum merekam; status merekam berkedip + timer; jeda/lanjut (`MediaRecorder.pause/resume` — dukungan diprobe, tombol disembunyikan bila tidak ada); setelah berhenti: pemutar hasil + unduh + "rekam lagi".
- **Mobile UX — WAJIB.** Tiga kartu sumber besar (**Layar / Webcam / Audio saja**); kartu Layar **dinonaktifkan secara jujur di mobile** dengan penjelasan satu baris (fakta F12) + arahan memakai perekam layar OS lalu membuka hasilnya di tool lain — keadaan ini warga kelas satu (§1.B.5), bukan error. Tombol rekam raksasa **≥64px** dirancang satu tangan; mode Webcam & Audio adalah warga kelas satu di mobile. Salinan hasil menyebut unduhan iOS mendarat di Files (§1.D.6).

### #147 — Video Frame / Thumbnail Extractor · usulan slug `video-frame-extractor`

- **Tujuan.** Mengambil frame video sebagai gambar (thumbnail, filmstrip, galeri frame) secara lokal — dengan akurasi seek dinyatakan apa adanya.
- **Engine.** JS native: berkas → `<video>` blob URL → seek → tunggu event **`seeked`** → `drawImage` ke canvas → `canvas.toBlob` (PNG/JPEG/WebP, kualitas terpilih). Menggambar sebelum `seeked` menghasilkan frame sebelumnya (bug klasik "off by one", Jebakan riset §9). Ekstraksi **grid filmstrip** (N frame merata sepanjang durasi) dan mode per-detik sederhana adalah iterasi murah dari primitif yang sama dan termasuk v1.
- **Caveat yang wajib berlabel (mengikat).** Akurasi seek elemen video adalah *seek ke frame yang dapat ditampilkan terdekat* — **bukan** jaminan frame-exact pada semua kontainer; tool tidak mengklaim "frame-exact" tanpa jalur WebCodecs (Jebakan riset §9). Metadata `duration` dapat bernilai `Infinity` pada sebagian WebM (**termasuk hasil #146**) sampai browser dipaksa membaca akhir berkas (teknik seek-ke-waktu-besar yang dikenal) — tool wajib menangani video hasil #146 dengan anggun, bukan crash/diam.
- **Jalur presisi WebCodecs** (`VideoDecoder` + demuxer mp4box/mediabunny) ada dan jauh lebih cepat untuk filmstrip panjang, tetapi menambah dependensi MPL-2.0 dan matriks dukungan F10 — **kandidat peningkatan, bukan v1** (keputusan §7.7).
- **Interaktif (desktop) — WAJIB.** Scrubber frame dengan **strip pratinjau** (thumbnail sepanjang timeline yang terisi progresif); stepper frame ±1 dan ±1 detik; timestamp dapat diketik persis; galeri hasil sebagai grid dengan unduh per frame + unduh semua (ZIP — pipa arsip proyek sudah ada dari Kategori 6). Pemutar tetap dapat diputar untuk memilih momen secara alami.
- **Mobile UX — WAJIB.** Stepper dan chip resolusi output (asli / 720p / 480p) **≥44px**; strip pratinjau dapat digeser sentuh dengan alternatif stepper yang setara; unduh primer ≥52px di zona ibu jari.

### #148 — Video Metadata & Codec Inspector · usulan slug `video-metadata-inspector`

- **Tujuan.** Membaca metadata & fakta codec video/audio secara lokal — dari fakta dasar instan sampai inspeksi container sedalam MediaInfo — tanpa mengunggah satu byte pun.
- **Engine.** JS **berlapis** (tebakan TinyGo master plan **gugur**, §3.A):
  1. **Lapis instan** — parser box tulisan tangan (±30 baris: ftyp/moov/mvhd) untuk fakta dasar MP4 (durasi/dimensi) yang tampil sebelum wasm termuat. Bukan pengganti lapis 3.
  2. **Lapis tag** — **music-metadata 13.2.2** (MIT, modular/tree-shakeable, F20): tag & properti umum (ID3v2, MP4, Vorbis comments, FLAC, durasi, bitrate, codec string).
  3. **Lapis dalam** — **mediainfo.js 0.3.9** (BSD-2-Clause; `MediaInfoModule.wasm` **2.637.071 B** terukur, F19): inspeksi codec/container paling otoritatif yang tersedia client-side (track video/audio/subtitle, FourCC, profil, GOP, color space untuk MP4/MKV/AVI/WebM/MOV), berjalan di **Web Worker**, lazy per tool.
  Ketiganya lazy; penulis spek mengunci pembagian tampilannya di bawah. Menulis inspector ini di TinyGo berarti menulis parser MP4/MKV/EBML/AVI dari nol dan tetap kalah cakupan dari MediaInfoLib — usaha terbesar, hasil tersempit.
- **Privasi & memori (mengikat).** Membaca byte header secara lokal per potongan — mediainfo.js mendukung `analyzeData` per chunk; tool **tidak pernah** menuntut seluruh berkas video 2 GB masuk memori demi metadatanya (Jebakan riset §10). Cap berkas: §7.4.
- **Kejujuran (mengikat).** Output **tidak disebut "ffprobe"** — ini MediaInfo/parser JS. Codec tidak pernah diklaim dari ekstensi berkas. Durasi tidak hanya dari `mvhd` — fallback track wajib ada. Cakupan format per lapis dinyatakan apa adanya.
- **Interaktif (desktop) — WAJIB.** Hasil sebagai **kartu fakta terkelompok** (Kontainer / Video / Audio / Subtitle / Tag) yang dapat dilipat, dengan baris "yang penting" di atas (resolusi, codec, durasi, bitrate, ukuran, rasio) sebagai ringkasan visual; salin-sebagai-JSON per bagian (pola inspektur Kategori 3/12). **Perbandingan dua berkas** berdampingan adalah kandidat nyata untuk tool inspektur — keputusan §7.9 (rekomendasi spek: v1 satu berkas; perbandingan ditunda agar cakupan v1 terikat). Tabel dump mentah ala ffprobe **bukan** satu-satunya tampilan.
- **Mobile UX — WAJIB.** Kartu terlipat ramah sentuh ≥44px; ringkasan "yang penting" terbaca tanpa scroll panjang; tombol salin JSON ≥44px.

### #149 — Subtitle (SRT to VTT) Converter & Time Shifter · usulan slug `subtitle-converter-time-shifter`

- **Tujuan.** Mengonversi subtitle SRT↔VTT dengan benar secara format, dan menggeser waktu cue — termasuk koreksi drift linear — sebagai editor cue hidup, bukan konverter form.
- **Engine.** JS murni (tebakan TinyGo master plan **gugur**, §3.A). Parser mesin-status ±150 baris tulisan tangan, dikunci fixture (§3.C): cue multi-baris, timestamp tanpa jam, berkas tanpa nomor urut, cue tumpang tindih (dipertahankan apa adanya dan dilaporkan, tidak "diperbaiki" diam-diam).
- **Fakta format yang mengikat** (F23). VTT wajib diawali header **`WEBVTT`**; pemisah desimal VTT adalah **titik** (`00:00:01.500`), SRT memakai **koma** (`00:00:01,500`) — konversi yang melewatkan salah satunya menghasilkan berkas yang ditolak pemutar (Jebakan 10). Nomor urut cue SRT opsional di VTT. Tag SRT seperti `<i>` sebagian besar kompatibel; styling/posisi khas SRT **tidak punya janji konversi** — tool tidak mengklaim konversi styling bersifat lossless.
- **Time shift (mengikat).** Offset seragam (ms, positif/negatif) **dan** mode **dua jangkar untuk koreksi drift linear**: skala = (t2′−t1′)/(t2−t1) — pembeda nyata dari konverter naif, murni aritmetika, termasuk v1. Kebijakan tepi (keputusan §7.10): cue yang bergeser ke waktu negatif **dijepit ke 0** (bukan dibuang), dan jumlah cue yang dijepit **selalu dilaporkan** di statistik konversi.
- **Encoding (mengikat).** SRT di lapangan sering Windows-1252/Latin-1, bukan UTF-8. Decoding yang gagal harus **berpesan**, bukan menghasilkan mojibake diam-diam (Jebakan riset §11): coba UTF-8 ketat, jatuh ke Windows-1252 dengan **pemberitahuan terlihat** bahwa fallback dipakai (keputusan §7.10). Keluaran VTT selalu UTF-8.
- **Interaktif (desktop) — WAJIB.** Editor dua panel hidup: daftar cue sebagai baris yang dapat diklik dengan **teks dapat disunting di tempat**; pratinjau tersinkron dengan pemutar video/audio lokal opsional (cue aktif tersorot saat diputar — inilah yang membuatnya workspace); statistik konversi (jumlah cue, yang dijepit, yang tumpang tindih) selalu terlihat.
- **Mobile UX — WAJIB.** Kontrol shift sebagai stepper ±100 ms / ±1 dtk **besar** + mode dua jangkar; panel menumpuk vertikal di mobile dengan daftar cue tetap dapat diketuk ≥44px; unduh VTT primer **≥52px**.

### #150 — Tone / Frequency & White Noise Generator · usulan slug `tone-noise-generator`

- **Tujuan.** Menghasilkan nada murni, sweep, nada binaural, dan noise (white/pink/brown) untuk uji audio dan fokus/tidur — tool paling ringan di kategori, dan justru etalase aturan interactive-first: **tidak ada form sama sekali**.
- **Engine.** JS murni Web Audio, **nol dependensi**: `OscillatorNode` (sine/square/triangle/sawtooth), buffer noise tulisan tangan, `AnalyserNode` untuk visualisasi. Ekspor via render `OfflineAudioContext` → WAV lewat pipeline ekspor #143 (§3.B).
- **Semantik yang mengikat.**
  - Frekuensi **20 Hz–20 kHz** dilabeli rentang dengar manusia; speaker HP tidak mereproduksi ujung bawahnya — dinyatakan, bukan disembunyikan.
  - Sweep linear/log antar dua frekuensi. **Binaural** (dua oscillator L/R berbeda) **wajib berlabel headphone**.
  - Noise: **white** (acak seragam), **pink** (filtering keluarga Paul Kellet, −3 dB/oktav), **brown** (integrator dengan leak) — ketiganya algoritma terdokumentasi, ditulis tangan, dan **dikunci fixture statistik** (kemiringan spektral rata-rata, §3.C). Mengklaim pink/brown dari filter sembarang tanpa verifikasi kemiringan adalah Jebakan riset §12.
  - **Keamanan dengar (mengikat):** gain awal rendah + peringatan volume untuk frekuensi tinggi/nada murni keras. Volume awal penuh dilarang.
- **Interaktif (desktop) — WAJIB.** Osiloskop + spektrum hidup di canvas (AnalyserNode; pola visualisasi proyek dari Kategori 7/9); keyboard piano yang dapat dimainkan; chip bentuk gelombang; kartu noise tiga pilihan besar; timer tidur dengan fade-out terjadwal.
- **Mobile UX — WAJIB.** Keyboard piano satu oktav+ yang dapat dimainkan **sentuh** (tombol ≥44px); slider frekuensi **logaritmik** besar (slider linear tidak dapat dipakai di rentang rendah, Jebakan riset §12) dengan bacaan Hz + nama nada terdekat (jangkar A4 = 440 Hz yang dapat diketik); semua dapat dipakai satu tangan.

---

## 3. Arsitektur

### A. Keputusan engine: 8/8 JS native — nol ffmpeg, nol modul Wasm baru; kedua tebakan TinyGo gugur oleh bukti

Master plan menebak TinyGo untuk #148 dan #149 dan JS untuk enam tool lain. Verifikasi riset **membantah kedua tebakan TinyGo** dan **menolak kandidat "jelas" ekosistem (ffmpeg.wasm) untuk seluruh kategori** oleh angka terukur:

| Tool | Tebakan master plan | Keputusan spek | Bukti penentu |
| :--- | :--- | :--- | :--- |
| #143 Audio Trimmer & Cutter | JS | **JS native (Web Audio + wavesurfer.js 8.1.2)** ✓ | Decode + render offline + ekspor WAV tulisan tangan mencakup fungsi penuh; ffmpeg tidak dibutuhkan (§2 #143) |
| #144 Volume Booster & Normalizer | JS | **JS native (pipeline audio bersama #143)** ✓ | Peak/RMS/gain/limiter semuanya API platform; LUFS tulisan tangan dengan gerbang fixture (U4, §7.5) |
| #145 Speed & Pitch Changer | JS | **JS native hybrid (resample + soundtouchjs 0.3.0)** ✓ | playbackRate = mode terkait (fisika); pitch independen butuh time-stretch — soundtouchjs terukur 25.065 B (F16) |
| #146 Screen/Webcam/Audio Recorder | JS | **JS native murni (MediaRecorder)** ✓ | Nol library; batas-batasnya adalah fakta platform (F11, F12), bukan kekurangan engine |
| #147 Video Frame Extractor | JS | **JS native (`<video>` + canvas)** ✓ | Primitif platform cukup; jalur WebCodecs = peningkatan, bukan fondasi (F10) |
| #148 Metadata & Codec Inspector | TinyGo | **JS berlapis (parser tangan + music-metadata + mediainfo.js)** ✗ DIBANTAH | MediaInfoModule.wasm hanya **2.637.071 B** (F19); parser box/EBML tulisan tangan di Go kalah cakupan dari MediaInfoLib dengan usaha terbesar |
| #149 Subtitle Converter & Time Shifter | TinyGo | **JS murni** ✗ DIBANTAH | Aritmetika teks + timestamp murni (F23); pola gugur yang sama dengan tebakan TinyGo Kategori 8/9/10 |
| #150 Tone & Noise Generator | JS | **JS murni (Web Audio)** ✓ | OscillatorNode + buffer noise; nol dependensi |
| **ffmpeg.wasm (lintas tool)** | — (bukan tebakan plan) | **DITOLAK untuk seluruh kategori** | Core ST **32.232.419 B** / MT **32.718.323 B** > batas 25 MiB per berkas (F3, F4); core **GPL-2.0-or-later** (F2); CDN terblokir CSP (F6); MT membayar COOP/COEP untuk core yang tetap tidak muat (F8) |

**Konsekuensi arsitektur:** tidak ada biaya build Wasm Go/TinyGo, tidak ada `wasm_exec.js` baru, tidak ada perubahan CSP, tidak ada header COOP/COEP di halaman mana pun, tidak ada kewajiban distribusi source GPL. Satu-satunya wasm kategori ini adalah MediaInfoModule (#148, 2.637.071 B, BSD-2, Emscripten, Web Worker) — jauh di dalam gerbang ukuran proyek (bandingkan dev-openapi 24,10 MiB yang sudah produksi). Muatan lazy per halaman tool: wavesurfer.js (#143–#145), lamejs (hanya saat MP3 dipilih), soundtouchjs (#145 mode independen), music-metadata + mediainfo.js (#148).

**Aritmetika situs sesudah kategori ini (dihitung dari komposisi, bukan ditebak):**

| Besaran | Sekarang (live) | Sesudah Kategori 11 | Aritmetika |
| :--- | :--- | :--- | :--- |
| Tool | 171 | **179** | 171 + 8 |
| Kategori | 12 | **13** | 12 + 1 |
| Sitemap (loc) | 184 | **193** | tool + kategori + beranda = 179 + 13 + 1 (cek keadaan sekarang: 171 + 12 + 1 = 184 ✓) |
| Halaman build | 185 | **194** | loc sitemap + halaman 404 = 193 + 1 (cek: 184 + 1 = 185 ✓) |

Kegagalan hitung klasik proyek ini adalah melupakan halaman kategori baru — aritmetika di atas memasukkannya secara eksplisit di kedua sisi persamaan.

### B. Modul bersama, bg-jobs, penyimpanan & guardrail

- **Pipeline audio bersama** (`src/lib/audio-pipeline/` — nama final di tahap perencanaan), dipakai #143, #144, #145, dan ekspor #150 (pola per-domain yang sama dengan finance-pipeline/math-pipeline):
  - **Decode + penjaga cap:** satu jalur `decodeAudioData` yang menegakkan kebijakan §7.4 **sebelum** decode (ukuran berkas) dan sesudah metadata diketahui (estimasi PCM ditampilkan sebelum render penuh).
  - **Render offline:** graph gain/filter/compressor/playbackRate di `OfflineAudioContext`; salin-sample bit-exact untuk potong murni #143.
  - **Ekspor:** encoder WAV tulisan tangan (F22); encoder MP3 lamejs lazy; jalur WebCodecs di belakang probe (§7.3). Satu tumpukan ekspor untuk empat tool — tidak ada encoder per tool.
  - **Analisis:** peak/RMS pasti; LUFS di belakang gerbang fixture §7.5.
- **Integrasi bg-jobs (mengikat, F21):** render/encode > ±3 detik mendaftar via `registerJob(toolSlug, toolTitle)` di `src/lib/jobs/store.ts`, melaporkan `setProgress(id, percent, stage)`, dan memasang `setAbort(id, fn)`. Karena `OfflineAudioContext` tidak dapat dibatalkan di tengah render, fungsi abort **membuang konteks + hasil parsial** dan mengembalikan tool ke keadaan bersih — itulah semantik batal yang diimplementasikan dan dinyatakan di UI, bukan janji "cancel" yang menunggu render selesai. Selesai/gagal lewat `completeJob`/`failJob` seperti job gambar, termasuk notifikasi penyelesaian lewat jalur opt-in situs yang sudah ada.
- **Penyimpanan lokal:** default kategori ini adalah **tanpa penyimpanan** — berkas media hidup sebagai Blob/object URL di memori halaman dan hilang saat tab ditutup, dinyatakan di UI. Tidak ada tool kategori ini yang menulis localStorage di v1 kecuali keputusan perencanaan menyatakan lain mengikuti konvensi `free.*.v1`; preferensi kecil (mis. mode terakhir #145) bila disimpan wajib mengikuti konvensi yang sama + dapat dihapus. **Tidak ada riwayat berkas yang disimpan** — situs tidak menjadi perpustakaan media pengguna.
- **Komponen bersama:** editor waveform (wavesurfer + region), meter level, kartu sumber rekaman, scrubber frame-strip, kartu fakta inspektur, daftar cue, dan pola hasil (pemutar hasil + perbandingan + unduh) dipakai ulang lintas tool kategori ini — konsistensi kontrol adalah fitur, dan setiap komponen wajib memenuhi kontrak sentuh §1.B.5.
- **Gate ukuran:** tidak ada gate Wasm baru. **Aturan ukur-dari-dist (mengikat, pola kategori sebelumnya):** ukuran graf produksi final per tool diukur dari `dist/` pada tahap implementasi dan dilaporkan; angka tarball/probe di spek ini adalah bukti arah keputusan, **bukan** anggaran byte final. MediaInfoModule.wasm (2.637.071 B) wajib diverifikasi ulang dari `dist/` dan berjalan di Web Worker.
- **Struktur direktori (mengikuti pola kategori lain):**
  - `src/lib/audio-pipeline/` (decode+cap, render offline, ekspor WAV/MP3/WebCodecs, analisis level)
  - `src/lib/media-pipeline/` (probe mime MediaRecorder, parser box MP4 instan, parser subtitle — nama final di perencanaan)
  - `src/components/media/` (editor waveform, meter level, perekam, scrubber frame, kartu fakta, editor cue, generator nada — nama final di perencanaan)
  - Registry: 8 entri `src/content/tools/*.json` + entri `CATEGORY_INTROS` untuk "Audio, Video & Media Lokal" (slug `audio-video-media-lokal`).
- **Kewajiban registry (tahap perencanaan/build, mengikat):** kategori ini memerlukan **8 pasangan `TOOL_GRADIENTS` yang berbeda satu sama lain** untuk #143–#150. **Pemeriksaan tabrakan gradien adalah kewajiban eksplisit tahap perencanaan** dengan metode audit programatik yang sama seperti §1.A (seluruh pasangan di `CATEGORY_GRADIENTS` + `TOOL_GRADIENTS` + `BRAND_GRADIENT`): perencanaan wajib memeriksa 8 pasangan baru terhadap seluruh pasangan terdaftar dan melaporkan hasilnya; duplikat baru tidak boleh lolos diam-diam. (Pasangan **kategori** sudah dipilih dan dibuktikan di §1.A; yang tersisa untuk perencanaan adalah pasangan per tool.) Repo membawa duplikat gradien lama yang diketahui (antara lain `base64-to-image` vs `merge-pdf`) — itu utang lama, bukan izin menambah yang baru.
- **Catatan urutan bangun (saran perencanaan, bukan keputusan):** fondasi `audio-pipeline` (decode+cap + ekspor WAV, risiko rendah) → #143 (waveform + region) → #144 (analisis + limiter di pipeline yang sama) → #145 (mode terkait, lalu soundtouchjs) → #150 (generator murni, tanpa dependensi berkas) → #149 (parser + fixture) → #147 (primitif video) → #146 (rekaman + matriks mime) → #148 (berlapis; wasm terakhir) → integrasi.

### C. Strategi pengujian & quality gates (wajib lolos sebelum selesai)

- **Fixture audio (wajib):** berkas uji berdurasi/level diketahui untuk peak/RMS; **fixture LUFS berlevel diketahui** sebagai gerbang §7.5 (gagal = mode LUFS dipotong, bukan dikirim); potong murni #143 bit-exact (sample rentang hasil == sample rentang sumber); fade menghasilkan ramp gain yang monoton di tepi; ekspor WAV: header RIFF valid + durasi PCM cocok dengan segmen.
- **Tes #145:** mode terkait: 2× speed menaikkan pitch tepat +12 semitone (frekuensi fundamental hasil terukur); mode independen soundtouchjs: pitch +12 semitone mempertahankan durasi dalam toleransi yang dinyatakan; rentang di luar kebijakan (§7.8) ditolak berpesan.
- **Tes #146:** mime hasil **dibaca dari `recorder.mimeType`**, bukan dari string yang diminta (uji dengan stub isTypeSupported yang mensimulasikan Safari → ekstensi hasil .mp4); izin tidak diminta sebelum klik (uji pada lapisan pemicu); kartu Layar nonaktif pada UA mobile.
- **Tes #147:** menggambar terjadi hanya sesudah `seeked` (fixture video pendek: piksel frame hasil cocok dengan frame pada timestamp itu, bukan frame sebelumnya); WebM berdurasi `Infinity` ditangani (durasi teratasi atau pesan jujur — tidak crash, tidak diam); filmstrip N frame merata menghasilkan N gambar.
- **Tes #148:** fixture berkas MP4/MKV/WebM berfakta diketahui (resolusi, codec, durasi, bitrate) cocok di ketiga lapis yang relevan; berkas 100 MB+ dibaca per chunk tanpa memuat seluruh berkas ke memori (uji pada lapisan pembaca); codec tidak pernah diturunkan dari ekstensi (fixture berkas berekstensi menipu).
- **Tes #149 (fixture parser dikunci):** koma→titik pada semua timestamp; header `WEBVTT` selalu ada; cue multi-baris utuh; timestamp tanpa jam diterima; berkas tanpa nomor urut diterima; shift −5 dtk pada cue mulai 2 dtk → dijepit ke 0 **dan terhitung** di statistik; mode dua jangkar: skala drift diterapkan linear (fixture dua titik diketahui); SRT Latin-1 (fixture byte Windows-1252) ter-decode tanpa mojibake **dan** pemberitahuan fallback tampil; keluaran selalu UTF-8.
- **Tes #150:** fixture statistik noise — kemiringan spektral rata-rata pink ≈ −3 dB/oktav dan brown ≈ −6 dB/oktav dalam toleransi yang dinyatakan; white ≈ datar; gain awal di bawah ambang aman yang dinyatakan; binaural menghasilkan dua channel berfrekuensi berbeda persis sebesar selisih yang diminta.
- **Tes cap & bg-jobs:** berkas di atas cap §7.4 ditolak **sebelum** decode dengan pesan yang menyebut estimasi memori; render panjang terdaftar di registry job (muncul di JobDock), progres bergerak, dan abort membuang hasil serta mengembalikan tool ke keadaan bersih.
- **Build hijau** (`npm run build`) dan **CDP smoke lewat jalur UI asli per tool**: 0 *console error*, 0 *external request*, beranda 0-Wasm dan 0 chunk kategori ini.
- **Gerbang interaktif & mobile (khusus kategori ini, mengikat):** untuk setiap tool, screenshot review wajib menyertakan **keadaan terisi/berinteraksi** (waveform termuat, rekaman berjalan, strip frame terisi — bukan hanya halaman kosong) pada lebar mobile 390px **dan** desktop; audit `tests/responsive-audit.mjs` = 0 meluber pada 390px termasuk keadaan terisi; dan pemeriksaan manual bahwa setiap permukaan drag/pinch memiliki alternatif non-gesture yang berfungsi serta semua handle/aksi memenuhi kontrak sentuh §1.B.5 (primer ekspor ≥52px, rekam ≥64px sebagaimana dirinci per tool). Tool yang hanya lulus sebagai form statis **tidak** memenuhi Definition of Done kategori ini (§1.B.4–5).

---

## 4. Resolusi Overlap dengan Tool yang Sudah Live

Prinsipnya sama dengan kategori sebelumnya: tool yang sudah live tidak diduplikasi; tool Kategori 11 melakukan hal yang **berbeda**, dan halaman-halamannya saling menautkan. Seluruh registry diperiksa penulis spec: **tidak ada satu pun tool audio, video, atau subtitle yang live saat ini** — kategori ini mengisi wilayah yang benar-benar kosong; overlap yang dijaga adalah overlap *kapabilitas*, bukan fungsi.

### A. #146 vs #97 QR Code Scanner (live, Kategori 6) — preseden izin kamera

#97 memakai kamera untuk **memindai** (BarcodeDetector + zxing-wasm, kamera hanya atas klik eksplisit). #146 memakai kamera/mikrofon/layar untuk **merekam** (MediaRecorder). Tidak ada tumpang tindih fungsi; yang dibagi adalah **disiplin izin**: permintaan perangkat hanya dari klik eksplisit pengguna (§1.B.7) — preseden #97 yang diperluas ke mikrofon dan layar.

### B. #147 vs tool gambar Kategori 1 dan #27 pdf-to-images (live)

Frame hasil #147 adalah gambar, tetapi sumber dan pekerjaannya berbeda: #147 mengekstrak frame **dari video** pada timestamp terpilih; tool Kategori 1 mengolah gambar yang sudah ada (dan dapat menerima hasil #147 sebagai masukan lewat tautan silang). `pdf-to-images` merender **halaman PDF** — bukan frame video. Tidak ada primitif yang diduplikasi: #147 tidak membangun editor gambar; pengolahan lanjutan diarahkan ke tool gambar yang sudah live.

### C. #148 vs #93 File Type Detector (live, Kategori 6)

#93 mengidentifikasi **jenis berkas dari magic bytes** (dan menyatakan dirinya bukan pemindai malware). #148 membaca **metadata & fakta codec di dalam** berkas media (track, codec, profil, durasi, tag) — kedalaman yang berbeda sama sekali, untuk berkas yang jenisnya sudah diketahui pengguna. #148 tidak mengulang identifikasi magic-bytes sebagai fitur; bila jenis berkas tak dikenal, #148 menolak berpesan dan menautkan #93.

### D. #149 vs tool teks Kategori 5 dan #142 Scratchpad (live)

Tool teks Kategori 5 memanipulasi teks umum; #142 adalah catatan tangkap-cepat. #149 adalah **editor cue subtitle terstruktur** (timestamp sebagai data, bukan teks bebas) dengan sinkronisasi pemutar — tidak ada mode subtitle di tool mana pun yang live, dan #149 tidak menambahkan fitur teks umum (pencarian-ganti massal dsb. tetap rumah Kategori 5).

### E. Batas tambahan yang dijaga riset

- **Tidak ada video trimmer.** #143 adalah *Audio* Trimmer. Trim video tanpa re-encode terikat keyframe (stream-copy hanya tepat di keyframe; potongan tengah GOP memaksa re-encode segmen), dan tidak ada nama tool §11 yang memintanya — mengarangnya dari kedekatan #147 adalah scope creep (Jebakan 11).
- **Tidak ada fitur GIF** (prinsip §1.B.10, Jebakan 12) — termasuk "ekspor frame sebagai GIF" di #147. Keluaran #147 adalah gambar diam per frame + ZIP.
- **Tidak ada konverter format video/audio umum** ("MP4 ke MP3", "WebM ke MP4", dsb.). Itu adalah pekerjaan transcode — engine-nya (ffmpeg) mustahil di situs ini (§3.A) dan namanya tidak ada di §11 plan. Ekspor #143–#145 terbatas pada format yang dapat dihasilkan pipeline native dari audio yang sedang diolah.
- **#150 vs #125 Scientific Calculator:** tidak ada irisan — #150 menghasilkan bunyi, #125 menghitung ekspresi; nama nada/frekuensi di #150 adalah label akustik, bukan kalkulator.

---

## 5. Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada korpus lama rentan melakukan kesalahan pada titik-titik berikut. Semua poin ini berstatus **wajib dipatuhi**; faktanya menelusur ke register terverifikasi §6.A. Jebakan-jebakan ini dibawa **verbatim dalam substansi** dari register jebakan laporan riset (§13 laporan), masing-masing dengan putusan spek yang mengikatnya.

### Jebakan 1: "ffmpeg.wasm itu kecil (±10 MB)"

10,3 MB adalah ukuran *transfer gzip*; berkas wasm-nya **32.232.419 B** dan **melebihi batas 25 MiB per berkas Cloudflare** — core 0.12.x tidak dapat di-host utuh di situs ini (F3, F4). Setiap rencana yang menaruh ffmpeg di peta jalan tanpa menjawab fakta ini adalah rencana yang cacat. Putusan spek: ffmpeg tidak ada di kategori ini (§1.B.2, §3.A).

### Jebakan 2: "Aktifkan saja core-mt biar cepat"

MT butuh cross-origin isolation (COOP/COEP) per dokumen + full-reload (F8), tetap tidak muat 25 MiB (31,20 MiB), dan tetap ±2–4× lebih lambat dari native serta jauh di bawah WebCodecs (F7). Putusan spek: tidak ada halaman kategori ini yang menyajikan COOP/COEP demi ffmpeg (§3.A).

### Jebakan 3: "Wrapper-nya MIT, jadi aman lisensi"

Yang didistribusikan adalah core **GPL-2.0-or-later** (build `--enable-gpl` + libx264) (F2). Kasus APCA Kategori 7 adalah preseden cara proyek memperlakukan fakta lisensi: tertulis di muka, diputuskan pemilik. Putusan spek: lisensi setiap dependensi kategori ini tercatat di §1.C dan §6.A sebelum dipakai — termasuk yang akhirnya ditolak.

### Jebakan 4: Hardcode mime MediaRecorder

Menulis `video/webm` untuk semua hasil menghasilkan MP4 Safari berlabel WebM. Probe `isTypeSupported` + baca kembali `recorder.mimeType` adalah satu-satunya pola benar (F11). Putusan spek: §2 #146 — nama/tipe Blob selalu dari mime aktual.

### Jebakan 5: Mengasumsikan WebCodecs ada di mana-mana di 2026

AudioEncoder Safari baru ada di Safari 26; Firefox Android tidak punya WebCodecs sama sekali (F10). Feature-detect atau jangan tawarkan. Putusan spek: ekspor WebCodecs hanya di belakang `isConfigSupported`, opsi disembunyikan bila tidak didukung (§2 #143, §7.3).

### Jebakan 6: Lisensi encoder JS dianggap gratis dari kewajiban

lamejs **LGPL-3.0**, soundtouchjs **LGPL-2.1**, mediabunny **MPL-2.0** — semuanya dapat dipakai, semuanya membawa catatan kepatuhan yang tertulis di spek ini (§1.C, §6.A), sama seperti proyek mencatat Bowser-vs-UAParser di Kategori 8. Yang bersih tanpa catatan: wavesurfer (BSD-3), mediainfo.js (BSD-2), music-metadata (MIT), modern-gif (MIT). Putusan spek: tidak ada dependensi kategori ini yang diimpor tanpa baris lisensi di register.

### Jebakan 7: "decodeAudioData bisa untuk berkas berapa pun"

Ia mendecode seluruh berkas ke PCM float32 di memori (±23 MB/menit stereo 48 kHz); memo 2 jam ≈ 1,4 GB dan membunuh tab mobile (F13). Batas berlabel adalah fitur, bukan kekurangan. Putusan spek: cap §7.4 ditegakkan sebelum decode, dengan estimasi memori di pesannya.

### Jebakan 8: Menjanjikan perekaman layar di HP untuk #146

`getDisplayMedia` tidak ada di browser mobile mana pun (F12). Putusan spek: mode layar dirancang desktop-only dengan keadaan nonaktif yang jujur di mobile (§2 #146).

### Jebakan 9: wavesurfer "v7"

Versi latest saat riset adalah **8.1.2** (BSD-3-Clause); spec yang menulis v7 mengunci API generasi lama (F14). Putusan spek: pin **8.1.2** persis (§1.C).

### Jebakan 10: Konversi SRT→VTT dianggap ganti ekstensi

Header `WEBVTT` + koma→titik + kebijakan cue negatif adalah substansi tool-nya (F23, §2 #149). Putusan spek: fixture parser §3.C adalah gerbang uji, bukan dokumentasi.

### Jebakan 11: "Trim video tanpa re-encode selalu bisa"

Stream-copy terikat keyframe (§3.5 laporan) — dan kategori ini **tidak punya tool video trimmer**; jangan mengarangnya dari #143 (itu *Audio* Trimmer). Putusan spek: §4.E — tidak ada trim video di kategori ini.

### Jebakan 12: GIF dimasukkan sebagai fitur

Tidak ada tool #143–#150 yang berfungsi GIF; modern-gif terukur (F17) hanya agar spec tidak perlu menebak bila kelak ada usulan — memasukkan GIF sekarang adalah scope creep tanpa mandat plan. Putusan spek: §1.B.10 — GIF di luar cakupan, dinyatakan eksplisit.

---

## 6. Lampiran Verifikasi

### A. Metode & register fakta terverifikasi

Seluruh klaim di dokumen ini menelusur ke laporan riset `research_notes/kategori-11-audio-video-media-20261210/report.md`, diverifikasi **10 Desember 2026** dengan metode: (P) pengukuran tarball aktual yang diunduh dan dibongkar; (R) registry npm; (D) dokumentasi resmi Cloudflare/MDN/BCD/penerbit; (B) benchmark terpublikasi dengan kondisi uji dinyatakan; (K) kode repo yang dibaca. Penulis spec **mengecek ulang dari sisi repo**: logika `categorySlug()` dijalankan untuk slug, audit gradien programatik atas 184 pasangan terdaftar, hitungan registry (171 berkas tool, nol tool media), API bg-jobs di `src/lib/jobs/store.ts`, dan mekanisme `FULL_RELOAD_SLUGS` di `src/lib/site.ts` — semua cocok dengan laporan.

| # | Fakta | Sumber primer |
| :--- | :--- | :--- |
| F1 | Master plan §11 memuat persis 8 tool dengan tebakan engine JS ×6, TinyGo ×2 (#148, #149), tanpa deskripsi fungsi di luar nama (§11 dibaca langsung dari berkas) | `docs/plans/MASTER-171-TOOLS.md` baris 299–310 |
| F2 | `@ffmpeg/ffmpeg` 0.12.15 MIT; `@ffmpeg/core` & `@ffmpeg/core-mt` 0.12.10 berlisensi **GPL-2.0-or-later** per package.json tarball aktual; core dibangun dari FFmpeg 5.1.4 dengan `--enable-gpl` (termasuk libx264) | Tarball npm aktual + issue ffmpegwasm/ffmpeg.wasm#902 konsisten dengan metadata |
| F3 | Ukuran terukur: core ST wasm **32.232.419 B** + js 111.804 B; core MT wasm **32.718.323 B** + js 128.947 B + worker 2.115 B; transfer ST gzip-9 10.257.774 B, Brotli q5 8.573.887 B | Tarball diunduh & diukur pada sesi riset |
| F4 | Batas Cloudflare Workers Static Assets: **25 MiB per berkas** (26.214.400 B), Free & Paid → kedua core 0.12.x melebihinya sebagai berkas utuh (ST lebih 6.018.019 B; MT lebih 6.503.923 B) | Dokumentasi resmi Cloudflare (halaman Limits) |
| F5 | `@ffmpeg/core@0.11.0` wasm **24.465.514 B** — satu-satunya core resmi yang muat, dari lini lama tak terawat (wrapper API lama, FFmpeg lebih tua) | Tarball diukur sesi riset |
| F6 | CSP situs saat ini memblokir fetch core dari CDN (`connect-src 'self' blob: data:`); situs tidak memuat subresource lintas origin apa pun | `public/_headers` repo dibaca |
| F7 | Benchmark ffmpeg.wasm: resmi proyek v0.12.3 (WebM 1 MB → MP4, desktop: native 5,2 dtk; MT 60,4 dtk; ST 128,8 dtk); independen Nov 2026 (100 dtk media 1080p→720p: WebCodecs 10,5; MT 49,2; ST 199,4; native 11,5 dtk) → MT ±2–4× ST, keduanya jauh di bawah native/WebCodecs | Benchmark terpublikasi, kondisi dinyatakan |
| F8 | MT mensyaratkan SharedArrayBuffer → cross-origin isolation (COOP+COEP) per dokumen; situs tidak menyajikan COOP/COEP di mana pun; preseden `_headers` per-jalur (detach CSP #171) dan mekanisme `FULL_RELOAD_SLUGS` ada di repo (digabung dari F8/F9 laporan) | `public/_headers` + `src/lib/site.ts` (dicek ulang penulis spec) |
| F10 | WebCodecs (BCD, diverifikasi 2026-10): VideoEnc/Dec — Chrome/Edge 94+, Firefox 130+ desktop saja, Safari 16.4+; AudioEnc/Dec — Chrome/Edge 94+, Firefox 130+ desktop, **Safari baru dari 26**; Firefox Android tanpa WebCodecs | MDN/BCD |
| F11 | MediaRecorder: Chromium → WebM VP8/VP9+Opus (sebagian MP4 di versi baru), Safari → MP4 H.264+AAC, Firefox → WebM/Ogg Opus; tidak ada mime universal; WebM hasil rekaman tanpa metadata durasi/seek index | MDN/BCD + implementasi produksi |
| F12 | `getDisplayMedia` tidak didukung di iOS Safari maupun Chrome/Firefox Android — perekaman layar adalah kapabilitas desktop | MDN BCD |
| F13 | Memori decode: PCM float32 stereo 48 kHz = 384.000 B/dtk (±23 MB/menit; ±1,4 GB untuk 2 jam) dengan laporan produksi tab mobile mati; contoh kebijakan produk nyata: 50 MiB berkas / 5 menit / 64 MiB buffer terdecode (ZeroTools) | Aritmetika format + laporan produksi yang dirujuk riset |
| F14 | wavesurfer.js latest = **8.1.2**, **BSD-3-Clause**; core esm 54.519 B mentah / 13.795 B Brotli; plugin Regions 23.073 B mentah | Tarball aktual diukur sesi riset |
| F15 | lamejs 1.2.1, **LGPL-3.0**; `lame.min.js` 156.043 B mentah / 46.239 B Brotli | Tarball aktual diukur sesi riset |
| F16 | soundtouchjs 0.3.0, **LGPL-2.1**; berkas dist 25.065 B mentah | Tarball aktual diukur sesi riset |
| F17 | modern-gif 2.1.0 MIT terawat (registry berubah 2026-04); encoder 32.325 B + worker 32.507 B mentah. gif.js 0.2.0 basi (registry tak berubah sejak 2022) | Registry npm + tarball |
| F18 | mediabunny 1.66.6, **MPL-2.0**, sangat aktif (registry berubah 2026-12-09); bundle min penuh 760.688 B mentah, build tree-shaken ±143 KB gzip (pengukuran pihak ketiga); mendukung trim paket tanpa re-encode | Registry npm + tarball + pengukuran Voyager yang dirujuk riset |
| F19 | mediainfo.js 0.3.9, **BSD-2-Clause**; `MediaInfoModule.wasm` **2.637.071 B** | Tarball aktual diukur sesi riset |
| F20 | music-metadata 13.2.2 **MIT**, parser modular per format (tree-shakeable); mp4box 2.6.0 BSD-3-Clause | Registry npm |
| F21 | Registry bg-jobs repo (`src/lib/jobs/store.ts`) menyediakan `registerJob`/`setProgress`/`setAbort`/`completeJob`/`failJob` — job media panjang terintegrasi dengan API yang sama seperti job gambar | Kode repo (dicek ulang penulis spec) |
| F22 | WAV PCM dapat diekspor dengan header RIFF tulisan tangan (format terdokumentasi, tanpa library); ekspor MP3 tidak disediakan platform web mana pun | Dokumentasi format RIFF |
| F23 | WebVTT wajib berheader `WEBVTT` dengan pemisah desimal titik; SRT memakai koma dan nomor urut cue | Spesifikasi W3C WebVTT + praktik SRT |

### B. Daftar UNVERIFIED (tidak boleh dikutip sebagai fakta)

Delapan butir berikut dibawa **utuh** dari register UNVERIFIED laporan riset (U1–U8). Tidak satu pun ditutup penulis spec, dan tidak satu pun boleh dipromosikan menjadi klaim desain, angka UI, atau teks pemasaran tanpa verifikasi tersendiri yang tercatat.

| # | Item | Mengapa belum terbukti | Tindakan aman |
| :--- | :--- | :--- | :--- |
| U1 | Rasio kecepatan ST-vs-MT ffmpeg.wasm dan WebCodecs di HP Android kelas bawah | Semua benchmark terpublikasi adalah desktop; arahnya kokoh (MT ±2–4× ST; WebCodecs tercepat), angka mobile tidak ada | Tidak ada klaim kecepatan per perangkat di UI/spec; progres ditampilkan berbasis tahap/persen |
| U2 | Kelayakan pecah-rakit (split + concat ArrayBuffer + Blob URL) untuk core ffmpeg 0.12 di pipeline deploy repo ini | Masuk akal secara prinsip (pola baku komunitas), belum pernah diprobe di repo ini | **Tidak** menjadi fondasi v1 (§7.1); bila kelak diinginkan, wajib probe tercatat dulu |
| U3 | Plafon keras `decodeAudioData` iOS Safari sebagai satu angka (MB/menit) | Bervariasi per perangkat/versi iOS; yang terverifikasi adalah mekanisme dindingnya (F13) dan laporan crash produksi, bukan satu ambang universal | Cap dirumuskan sebagai **kebijakan produk berlabel** dengan aritmetika memori (§7.4), bukan klaim batas platform |
| U4 | Kebenaran implementasi LUFS BS.1770 tulisan tangan | Algoritmanya publik, tetapi fixture pembanding berlevel diketahui belum dijalankan | Gerbang fixture di tahap build (§7.5): gagal = mode LUFS dipotong dari v1; angka LUFS tidak ditampilkan sebagai klaim sebelum itu |
| U5 | Daftar codec persis `AudioEncoder` Safari 26 di perangkat nyata (AAC saja? Opus?) | BCD membuktikan antarmukanya ada; rincian codec per OS belum diverifikasi | Ekspor WebCodecs selalu di belakang `isConfigSupported` per codec (§7.3); tidak ada daftar codec Safari yang ditanam |
| U6 | Rincian dukungan codec mediabunny/WebCodecs per browser selain Chromium (matriks `isConfigSupported` Safari/Firefox) | Belum diprobe per codec | Jalur WebCodecs bersifat progressive enhancement dengan fallback jujur (§7.3, §7.7) |
| U7 | Dampak thermal throttling terhadap waktu encode/render panjang di HP | Tidak ditemukan pengukuran kredibel yang dapat dikutip | Desain dilarang menjanjikan ETA; progres berbasis tahap/persen saja (§1.B.6) |
| U8 | Ukuran berkas worker gif.js | Tidak diukur — paketnya basi dan sudah kalah dari modern-gif; pengukuran tidak mengubah putusan | Tidak dipakai; dicatat agar tidak ada yang mengutip angka dari ingatan |

---

## 7. Keputusan Pemilik (diadopsi sebagai keputusan kerja)

Butir-butir berikut adalah titik di mana master plan hanya memberi nama dan riset menyisakan pilihan produk yang sesungguhnya. Mengikuti pola proyek yang berlaku, semuanya **diadopsi sebagai keputusan kerja** dengan rekomendasi penulis spec + rasionalnya — berlaku untuk perencanaan dan implementasi sampai pemilik (Aris) mengarahkannya lain saat review.

### 7.1 ffmpeg: ditolak untuk v1 secara utuh — tanpa jalur belakang

**Keputusan:** Kategori 11 v1 **tidak memakai ffmpeg dalam bentuk apa pun**: bukan core 0.12 (tidak muat, F3/F4), bukan core-mt (tidak muat + harga isolasi, F8), bukan core 0.11.0 (muat tetapi lini tak terawat, F5), bukan CDN (terblokir CSP, F6), dan bukan pecah-rakit Blob URL (UNVERIFIED U2). **Rekomendasi penulis spec: adopsi.** Rasional: ke-8 tool tercakup penuh oleh jalur native/library ringan (§3.A); setiap jalan keluar ffmpeg membayar biaya nyata (unduhan ±8,6 MB Brotli per pengguna, kewajiban GPL, kecepatan ST) untuk menutupi format eksotik yang bukan fungsi bernama satu pun tool §11. Membuka kembali pertanyaan ini adalah keputusan terpisah di luar kategori ini, dengan F3/F4 di atas meja.

### 7.2 Ekspor MP3 via lamejs (LGPL-3.0): termasuk v1, lazy, lisensi tercatat

**Keputusan:** Ekspor MP3 **termasuk v1** untuk #143–#145, dimuat lazy hanya saat pengguna memilih MP3 (46.239 B Brotli, F15), dengan lisensi **LGPL-3.0 tercatat** di register §1.C/§6.A dan halaman tentang/dependensi situs sebagaimana proyek mencatat lisensi lain. **Rekomendasi penulis spec: adopsi.** Rasional: WAV-only akan membuat tool audio terasa setengah jadi bagi pengguna umum (MP3 adalah format yang mereka harapkan), dan preseden proyek (Bowser MIT dipilih atas UAParser AGPL di Kategori 8; APCA ditunda karena lisensinya di Kategori 7) menunjukkan pola proyek adalah *mencatat dan memutuskan dengan fakta*, bukan menghindari semua lisensi copyleft secara membabi buta — LGPL untuk library JS yang di-bundle apa adanya adalah catatan kepatuhan, bukan penolakan. Bila pemilik menilai berbeda, alternatifnya bersih: v1 WAV + WebCodecs saja, MP3 menyusul.

### 7.3 Ekspor Opus/AAC via WebCodecs: progressive enhancement di belakang probe

**Keputusan:** Opsi ekspor Opus/AAC di #143–#145 (dan mux-nya via mediabunny, MPL-2.0 tercatat) ditampilkan **hanya bila** `AudioEncoder.isConfigSupported()` lolos untuk konfigurasi itu di browser pengguna; bila tidak lolos, opsi **tidak ditampilkan** (bukan ditampilkan lalu gagal). WAV selalu tersedia; MP3 tersedia di mana pun lamejs berjalan. **Rekomendasi penulis spec: adopsi.** Rasional: matriks F10 membuat janji statis apa pun salah di sebagian browser nyata (Safari ≤25, Firefox Android); probe runtime adalah satu-satunya pernyataan yang benar per pengguna. Rincian codec Safari 26 (U5) dan matriks non-Chromium (U6) tetap UNVERIFIED dan tidak ditanam sebagai daftar.

### 7.4 Cap ukuran/durasi per tool: kebijakan produk berlabel dengan aritmetika memori

**Keputusan:** Cap berikut berlaku sebagai **kebijakan tool berlabel** (judgement produk yang dinyatakan di UI beserta alasannya — bukan klaim batas platform; U3), ditegakkan sebelum pekerjaan mahal dimulai:

| Tool | Cap berkas | Cap durasi/kuantitas | Dasar aritmetika |
| :--- | :--- | :--- | :--- |
| #143, #144, #145 | ≤ **100 MB** | Durasi terdecode ≤ **20 menit** | PCM stereo 48 kHz ≈ 23 MB/menit (F13) → 20 menit ≈ 460 MB PCM worst-case; berkas juga harus masuk sebagai satu ArrayBuffer |
| #146 | — (hasil rekaman) | Rekaman ≤ **60 menit** + peringatan ambang ukuran hidup | Blob chunk MediaRecorder ditahan di memori; estimasi ukuran ditampilkan hidup sejak awal |
| #147 | ≤ **500 MB** | ≤ **60 frame** per ekstraksi batch | Elemen video memutar dari blob URL tanpa decode penuh ke PCM; frame adalah gambar (±MB per frame) |
| #148 | ≤ **2 GB** | — | Dibaca per chunk (`analyzeData`); cap adalah batas kesabaran/IO, bukan memori — berkas tidak pernah dimuat utuh |
| #149 | ≤ **5 MB** | ≤ **10.000 cue** | Teks murni; cap menjaga editor cue tetap responsif |
| #150 | — | Ekspor render ≤ **10 menit** | Putar langsung tanpa cap; render WAV dibatasi agar tab tidak menggantung |

**Rekomendasi penulis spec: adopsi angka ini sebagai titik awal; perencanaan boleh menyesuaikan dengan probe perangkat, tetapi setiap perubahan wajib tetap berlabel kebijakan + aritmetika.** Rasional: titik data kebijakan produk nyata yang diriset (50 MiB / 5 menit / 64 MiB, F13) lebih ketat dari kebutuhan tool pemotong biasa; angka di atas menyeimbangkan kegunaan desktop dengan dinding memori mobile yang nyata — dan yang mengikat bukan angkanya melainkan kejujurannya: cap selalu disebut sebagai kebijakan dengan alasan memori, tidak pernah disamarkan sebagai "format tidak didukung".

### 7.5 LUFS #144: gerbang fixture — gagal berarti dipotong dari v1

**Keputusan:** Peak/RMS masuk v1 tanpa syarat. Angka **LUFS ditampilkan hanya setelah** implementasi BS.1770 tulisan tangan lulus fixture berkas uji berlevel diketahui pada tahap build (U4); bila fixture gagal dan tidak dapat diperbaiki dalam sprint-nya, mode loudness normalize **dipotong dari v1** dan #144 rilis dengan peak/RMS + boost + limiter saja. **Rekomendasi penulis spec: adopsi.** Rasional: angka loudness yang salah lebih buruk daripada tidak ada angka loudness — pengguna menormalkan untuk target platform dengan angka itu. Pola yang sama dengan gerbang quick-capture #142 di Kategori 10: fitur bersyarat pada bukti, bukan pada harapan.

### 7.6 #146: tanpa transcode pasca-rekam; keterbatasan WebM dinyatakan, tidak diperbaiki diam-diam

**Keputusan:** #146 v1 **tidak mentranskode** hasil rekaman (tidak ada WebM↔MP4), dan panel hasil untuk berkas WebM **menyatakan** keterbatasan metadata durasi/seek (F11) apa adanya. Remux perbaikan durasi (mis. via mediabunny) **bukan** cakupan v1. **Rekomendasi penulis spec: adopsi.** Rasional: nama tool-nya adalah perekam, bukan konverter; transcode membuka kembali seluruh pertanyaan engine §3.A untuk fitur yang tidak diminta plan. Menyatakan keterbatasan seek secara jujur lebih murah dan lebih benar daripada memperbaikinya diam-diam dengan dependensi baru.

### 7.7 #147: v1 elemen video + label akurasi; jalur presisi WebCodecs ditunda sebagai peningkatan

**Keputusan:** #147 v1 memakai `<video>` + canvas dengan label akurasi seek yang jujur (§2 #147). Jalur presisi WebCodecs `VideoDecoder` + demuxer (mp4box BSD-3 / mediabunny MPL-2.0) **ditunda** — diambil hanya bila kebutuhan filmstrip panjang/frame-exact terbukti nyata, sebagai keputusan peningkatan tersendiri. **Rekomendasi penulis spec: adopsi.** Rasional: primitif platform menutupi fungsi bernama tool-nya hari ini tanpa dependensi baru dan tanpa matriks dukungan F10; label jujur menjaga klaim tetap benar.

### 7.8 Rentang #145: speed 0,25×–4×, pitch ±12 semitone sebagai kebijakan tool

**Keputusan:** Rentang yang ditawarkan #145 adalah speed **0,25×–4×** dan pitch **±12 semitone**, dinyatakan di UI sebagai **kebijakan tool** (judgement), bukan batas platform. **Rekomendasi penulis spec: adopsi.** Rasional: di luar rentang ini artefak time-stretch JS murni mendominasi hasil; membatasi rentang adalah kejujuran kualitas, dan angka ini adalah titik awal yang dapat diarahkan ulang pemilik.

### 7.9 #148: tiga lapis termasuk v1; perbandingan dua berkas ditunda

**Keputusan:** #148 v1 memakai **ketiga lapis** (instan tulisan tangan + music-metadata untuk tag + mediainfo.js untuk kedalaman) untuk **satu berkas**. Perbandingan dua berkas berdampingan **ditunda** di luar v1. **Rekomendasi penulis spec: adopsi.** Rasional: pembagian lapis adalah substansi kejujuran cakupan tool ini (fakta instan tidak menunggu wasm 2,6 MB; kedalaman tidak diklaim dari parser 30 baris). Perbandingan adalah fitur nyata tetapi murni penambah cakupan — menundanya menjaga v1 terikat tanpa menghapus idenya dari catatan.

### 7.10 #149: cue negatif dijepit ke 0 dan dilaporkan; fallback encoding diberitahukan; koreksi drift termasuk v1

**Keputusan:** (a) Cue yang bergeser ke waktu negatif **dijepit ke 0** — bukan dibuang — dan jumlahnya selalu tampil di statistik konversi. (b) Decoding masukan: UTF-8 ketat dulu; fallback Windows-1252 dipakai dengan **pemberitahuan terlihat**; keluaran selalu UTF-8. (c) Mode **dua jangkar (koreksi drift linear) termasuk v1**, bukan tambahan. **Rekomendasi penulis spec: adopsi.** Rasional: menjepit mempertahankan isi subtitle pengguna (membuang cue adalah kehilangan data diam-diam); pemberitahuan fallback adalah perbedaan antara tool yang jujur dan mojibake yang membingungkan; dan drift adalah pembeda nyata tool ini dari konverter naif — mengeluarkannya dari v1 menghapus alasan tool ini ada sebagai workspace, bukan form.

### 7.11 Nama, slug & gradien kategori: verbatim dari plan, dibuktikan dari registry

**Keputusan:** Nama kategori adalah **"Audio, Video & Media Lokal"** — verbatim dari heading master plan §11 (bukan kunci konsep lama 'Audio & Media' yang ada di `CATEGORY_GRADIENTS`); slug **`audio-video-media-lokal`** (dihitung dengan menjalankan `categorySlug()`); gradien kategori **`#8b5cf6 → #db2777`** dengan bukti audit §1.A (bebas dari 184 pasangan terdaftar; dua kandidat lain ditolak karena sudah dipakai). 8 pasangan gradien tool menyusul di tahap perencanaan dengan metode audit yang sama (§3.B). **Rekomendasi penulis spec: adopsi.** Rasional: mengikuti persis pola delta nama-lengkap kategori 8/9/10, dan setiap elemennya (nama, slug, pasangan) memiliki bukti yang dapat diperiksa ulang, bukan selera.
