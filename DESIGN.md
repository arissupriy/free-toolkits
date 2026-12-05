# DESIGN.md — Sistem Desain free-toolkits

Dokumen ini mencatat dunia visual free-toolkits **sebagaimana yang benar-benar
dibangun dan terkirim** (diambil dari `src/styles/global.css`, `src/pages/index.astro`,
`src/layouts/ToolLayout.astro`, dan `src/components/ui/`). Arah dikunci pemilik
produk pada 2026-12-05: *"Terang bersih ala Apple — lapang, tenang, tipografi besar."*

## 1. Dunia dalam satu paragraf

free-toolkits tampil seperti halaman produk Apple untuk privasi: bidang putih dan
abu terang `#f5f5f7` berselang-seling, tinta nyaris-hitam `#1d1d1f`, dan **satu biru**
yang hanya muncul untuk aksi. Tipografi memakai tumpukan font sistem bergaya SF pada
ukuran display dengan tracking rapat; tombol selalu pill; radius besar (18–28px);
garis pemisah setipis rambut `#d2d2d7`; bayangan jarang, lembut, dan ber-offset.
Dikenali tanpa konten: ruang putih yang luas, satu headline hitam raksasa, satu pill
biru. Ada dua permukaan dalam satu dunia: beranda/katalog bersifat **Persuade**
(meyakinkan pengunjung dalam hitungan detik) dan halaman tool bersifat **Operate**
(ruang kerja yang tenang untuk menyelesaikan tugas).

## 2. Warna

Token didefinisikan dua kali dengan nilai identik: sebagai token Tailwind 4 di
`@theme` (`--color-*` di `src/styles/global.css`) dan sebagai CSS variable di `:root`
untuk stylesheet ter-scope di dalam komponen.

| Token | Nilai | Peran |
| --- | --- | --- |
| `ink` | `#1d1d1f` | Teks utama, headline, ubin logomark |
| `ink-2` | `#424245` | Teks sekunder, isi langkah "Cara pakai", teks lencana privasi |
| `faint` | `#6e6e73` | Teks tersier: sub-headline, deskripsi kartu, placeholder, footer |
| `mist` | `#f5f5f7` | Bidang terang bergantian: pita kategori ganjil, panel ruang kerja tool, kartu di pita putih, latar tombol ghost, lingkaran nomor langkah |
| `line` | `#d2d2d7` | Garis rambut: bingkai nav/footer (70% opacity), bingkai input & dropzone, bingkai lencana |
| `accent` | `#0066cc` | Biru untuk tautan & teks aksi: "Buka tool", tautan kembali "Semua tool", ikon gembok lencana |
| `btn` | `#0071e3` | Biru untuk permukaan aksi: tombol primer, fokus, bingkai dropzone saat hover/drag |
| `btn-hover` | `#0077ed` | Keadaan hover tombol primer |
| `danger` | `#d70015` | Aksi destruktif/batal (`.btn-danger`: teks & bingkai saat hover) |

Aturan warna:

- Biru hanya untuk aksi dan tautan. Tidak ada warna aksen kedua.
- Putih `#fff` adalah bidang dasar; `mist` adalah satu-satunya bidang alternatif.
- Pilihan teks (selection) memakai `rgba(0, 113, 227, 0.22)`; ring fokus input memakai
  `rgba(0, 113, 227, 0.25)`; ring fokus pencarian beranda `ring-btn/20`.
- Keadaan hover kartu katalog: terangkat `-translate-y-0.5` dengan bayangan lembut
  `0 12px 32px rgba(0,0,0,0.08)`. Bayangan lain hampir tidak dipakai.
- Scrollbar ditipiskan (8px) dengan thumb `#c7c7cc` membulat.

## 3. Tipografi

- **Sans:** `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display",
  "Helvetica Neue", Helvetica, Arial, sans-serif` (token `--font-sans`).
- **Mono:** `ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas, monospace`
  (token `--font-mono`; dipakai di `ResultBox`).
- Rendering: `optimizeLegibility` + `-webkit-font-smoothing: antialiased` di `body`.
- Headline selalu `font-semibold` dengan `tracking-tight`; tidak ada huruf kapital
  dekoratif, tidak ada font eksternal.

Skala yang dipakai:

| Elemen | Ukuran | Catatan |
| --- | --- | --- |
| H1 beranda | `text-5xl` → `sm:text-7xl` (±76px) | `leading-[1.04]`, dua baris: "Semua tool. / Tanpa upload." |
| H1 halaman tool | `text-4xl` → `sm:text-5xl` | `leading-[1.08]` |
| H2 beranda (nama kategori, pita privasi) | `text-3xl` → `sm:text-4xl` (pita privasi `sm:text-[40px]`) | `tracking-tight` |
| H2 "Cara pakai" | `text-2xl` | `font-semibold` |
| Sub-headline / deskripsi tool | `text-lg`–`text-xl`, `text-faint` | `leading-relaxed`, lebar maks `max-w-2xl` |
| Judul kartu tool | `17px`, `font-semibold` | `leading-snug` |
| Isi kartu & teks langkah | `14–15px`, `text-faint` / `text-ink-2` | `leading-relaxed` |
| Nav & footer | `13px` (wordmark nav `17px`) | — |
| Lencana privasi | `0.82rem`, `font-weight 500` | — |

## 4. Spasi & ritme layout

- Lebar bacaan: beranda `max-w-5xl`, halaman tool `max-w-4xl`, selalu `px-5`.
- Hero beranda: `pt-12 sm:pt-24`, `pb-8 sm:pb-16`, semua teks di tengah.
- Pita kategori: `py-14 sm:py-16` (pita pertama `pt-8`), berselang-seling putih/`mist`.
- Grid kartu: `gap-4`, `sm:grid-cols-2 lg:grid-cols-3`.
- Panel ruang kerja tool: `mt-9`, padding `p-5 sm:p-7`.
- Blok "Cara pakai" dan kategori di kaki halaman tool: `mt-14`; halaman berakhir
  `pb-20`.
- Pita privasi beranda: `py-16 sm:py-20` di atas `mist`, tiga kolom `gap-10` di `sm`.

### Radius

| Nilai | Dipakai di |
| --- | --- |
| `999px` (pill) | Semua tombol `.btn`, kolom pencarian, `.field-select`, lencana privasi |
| `28px` | (batas atas rentang dunia; panel besar mendekati ini) |
| `24px` | Panel ruang kerja tool (`rounded-[24px]`) |
| `20px` | Kartu tool, `Dropzone` & `UniversalDropzone` |
| `16px` | Kotak ikon di judul tool, gambar `BeforeAfterSlider` |
| `14px` | `.field-input`, `ResultBox` (`rounded-2xl`) |
| `11px` (pada kanvas 48) | Squircle logomark |

## 5. Inventaris komponen

Semua komponen UI hidup di `src/components/ui/`; kelas komponen bersama
(`.btn`, `.field-*`) hidup di `@layer components` dalam `global.css`.

### Kelas bersama (`global.css`)

| Kelas | Spesifikasi kunci |
| --- | --- |
| `.btn` | Pill `999px`, padding `0.6rem 1.4rem`, `0.95rem/500`, transisi background 0.2s; `:active` `scale(0.98)`; `:disabled` opacity 0.45 |
| `.btn-primary` | Latar `btn` `#0071e3`, teks putih; hover `btn-hover` `#0077ed` |
| `.btn-ghost` | Latar `mist`, teks `ink`; hover `#ececf0` |
| `.btn-dark` | Latar `ink`, teks putih; hover `#333336` |
| `.btn-danger` | Latar putih, teks `danger`, bingkai `line`; hover bingkai `danger` |
| `.field-input` | Lebar penuh, bingkai `line`, radius `14px`, padding `0.7rem 0.9rem`; fokus: bingkai `btn` + shadow `0 0 0 3px rgba(0,113,227,0.25)` |
| `.field-select` | Pill, bingkai `line`, padding `0.45rem 0.9rem`, `0.9rem` |
| `:focus-visible` global | Outline `2px solid btn`, offset 2px |
| Range & checkbox | `accent-color: var(--btn)` |

### Komponen Astro

| Komponen | Peran & spesifikasi kunci |
| --- | --- |
| `SiteNav` | Header sticky `h-12`, `bg-white/70` + `backdrop-blur-xl` + `backdrop-saturate-150`, bingkai bawah `line/70`. Kiri: `LogoMark` 24px + wordmark "free-toolkits" 17px semibold. Kanan: tautan "Semua Tool" dan label "100% client-side · zero-upload" (13px, `ink-2`) |
| `SiteFooter` | Bingkai atas `line/70`, teks 13px `faint`, dua baris pernyataan faktual (nama + cara pemrosesan) |
| `PrivacyBadge` | Pill putih, bingkai `line`, ikon gembok `accent`, teks `ink-2` 0.82rem/500: "100% lokal — file tidak pernah meninggalkan perangkatmu (terverifikasi CSP)". **Wajib** di setiap halaman tool dan tampil juga di pita privasi beranda |
| `ToolIcon` | Sistem ikon per tool — lihat §6 |
| `LogoMark` | Logomark inline — lihat §7 |
| `UniversalDropzone` | Label unggah utama: bingkai `1.5px dashed line`, radius 20px, latar putih, padding `2.25rem 1rem`; hover/drag: bingkai `btn`, latar `rgba(0,113,227,0.05)` |
| `Dropzone` | Varian sederhana: `border-[1.5px] dashed line`, `rounded-[20px]`, `p-8`, hover bingkai `btn` |
| `ResultBox` | `textarea` keluaran: bingkai `line`, `rounded-2xl`, font mono, teks `ink-2` |
| `CopyButton` | Tombol `.btn .btn-ghost` dengan target salin |
| `BeforeAfterSlider` | Perbandingan sebelum/sesudah: gambar radius 16px, lebar maks 640px, slider range di bawah gambar |
| `RevealObserver` | Skrip pengaktif gerakan fade-rise — lihat §8 |

### Permukaan

- **Beranda (`src/pages/index.astro`, Persuade):** hero terpusat (H1 display →
  sub satu paragraf → kolom pencarian pill besar di `mist` dengan ikon kaca
  pembesar, ring fokus biru → catatan "{n} tool tersedia · gratis · tanpa akun").
  Pencarian memfilter kartu secara lokal dan menyembunyikan pita kategori yang
  kosong; pesan kosong: "Tidak ada alat yang cocok dengan pencarianmu." Pita
  kategori berselang-seling putih/`mist`; kartu berkebalikan dengan pitanya
  (`mist` di pita putih, putih di pita `mist`). Setiap kartu: `ToolIcon` 27px,
  judul 17px, deskripsi `faint`, tautan "Buka tool" `accent` dengan chevron yang
  bergeser saat hover. Pita privasi `mist` menutup halaman: H2 "Filemu tidak
  pernah meninggalkan perangkatmu.", penjelasan arsitektur/CSP, `PrivacyBadge`,
  dan tiga kolom fakta (lokal, tanpa akun, Web Worker/Wasm).
- **Halaman tool (`src/layouts/ToolLayout.astro`, Operate):** tautan kembali
  "Semua tool" (`accent`, chevron kiri) → kotak ikon tool 56px (`rounded-[16px]`,
  latar `mist`, glyph 28px; hanya tampil `sm` ke atas) di samping H1 →
  deskripsi `faint` → `PrivacyBadge` → panel ruang kerja `mist`
  `rounded-[24px]` → "Cara pakai" bernomor (lingkaran `mist` 28px, angka
  semibold, teks `ink-2`) → baris "Kategori: …" kecil di kaki.

## 6. Sistem ikon (`ToolIcon.astro`)

- Satu glyph khusus per tool, dipetakan dari slug tool; slug tak dikenal memakai
  glyph cadangan (bingkai gambar generik).
- Kanvas `viewBox 0 0 24 24`, area gambar aman 2–22, maksimal ±6 elemen per glyph.
- Gaya: `fill="none"`, `stroke="currentColor"`, `stroke-width="1.75"`,
  `stroke-linecap/join="round"`; aksen titik kecil boleh `fill="currentColor"`.
- Dekoratif murni: `aria-hidden="true"`, `focusable="false"` — nama tool selalu
  hadir sebagai teks di sampingnya.
- Ukuran tampil: 27px di kartu katalog, 28px di kotak ikon halaman tool,
  24px default.
- 29 glyph terkirim: `ascii-art-generator`, `base64-to-image`, `batch-watermark`,
  `bmp-converter`, `bulk-image-resizer`, `color-palette-extractor`, `dpi-inspector`,
  `dpi-setter`, `exif-stripper`, `exif-viewer`, `favicon-generator`, `ico-to-png`,
  `image-collage`, `image-compressor`, `image-cropper`, `image-filters`,
  `image-format-converter`, `image-rotator`, `image-splitter`, `image-to-base64`,
  `json-format`, `pixelate-tool`, `png-compressor`, `png-to-ico`,
  `png-transparency-bg`, `screenshot-mockup`, `sha256-hash`,
  `sprite-sheet-generator`, `sprite-slicer`.
- Tool baru wajib mendapat glyph-nya sendiri dalam gaya yang sama sebelum terbit;
  jangan memakai emoji atau ikon stok bergaya lain.

## 7. Logomark

- Bentuk: squircle tinta `#1d1d1f` (kanvas 48×48, rect `x=4 y=4 w=40 h=40 rx=11`)
  berisi huruf **F geometris** dari tiga batang membulat (radius 2.75): batang
  vertikal dan batang atas putih `#ffffff`; **batang tengah biru `#0071e3`** —
  satu-satunya aksen warna pada mark.
- Tiga wujud resmi, satu gambar yang sama:
  - `src/components/ui/LogoMark.astro` — inline di nav (24px di samping wordmark).
  - `public/favicon.svg` — favicon SVG mandiri (dengan `xmlns`, 48×48).
  - `public/apple-touch-icon.png` — raster 180×180 untuk iOS, dirender dari SVG
    yang sama.
- Kedua halaman (beranda & layout tool) memasang
  `<link rel="icon" type="image/svg+xml" href="/favicon.svg">` dan
  `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`.

## 8. Gerakan

Satu sistem gerakan saja: **fade-rise**.

- Elemen bertanda `data-reveal` mulai dari `opacity: 0; translateY(18px)` dan
  masuk ke `opacity: 1` selama 0.7s dengan easing `cubic-bezier(0.22, 1, 0.36, 1)`
  saat `RevealObserver` (IntersectionObserver, threshold 0.12) menambahkan
  kelas `.in`.
- **Konten terlihat secara default.** Keadaan awal yang tersembunyi hanya berlaku
  bila JavaScript aktif: halaman memasang kelas `.js` di `<html>` lewat skrip
  sebaris di `<head>`, dan aturan sembunyi ditulis `.js [data-reveal]`. Tanpa JS
  atau tanpa IntersectionObserver, semua konten langsung tampil.
- `prefers-reduced-motion: reduce`: elemen `data-reveal` langsung tampil penuh
  dan `scroll-behavior` kembali `auto` (di luar itu `smooth`).
- Mikro-interaksi lain hanya milik komponen: hover kartu (angkat + bayangan),
  chevron "Buka tool" bergeser `0.5` saat hover grup, tombol `:active scale(0.98)`.
  Tidak ada animasi dekoratif lain.

## 9. Aturan yang mengikat pekerjaan berikutnya

1. **Beranda tetap bebas wasm.** Beranda dan katalog tidak boleh mereferensikan
   `.wasm` atau `wasm_exec.js`; pemuatan wasm selalu lazy di halaman tool, di
   Web Worker. (Komentar eksplisit di skrip pencarian `index.astro` menjaga ini.)
2. **Lencana privasi wajib.** Setiap halaman tool menampilkan `PrivacyBadge`;
   klaimnya harus tetap benar secara arsitektur (CSP `connect-src 'self' blob: data:`).
3. **Tidak ada klaim karangan.** Tidak ada testimoni, logo mitra, angka benchmark,
   atau statistik yang tidak ada buktinya (lihat `PRODUCT.md` → Evidence on Hand).
4. **Bahasa antarmuka Bahasa Indonesia.** Semua teks UI baru ditulis dalam Bahasa
   Indonesia; nama tool mengikuti registri konten.
5. **Satu dunia, dua permukaan.** Tool atau kategori baru memakai token, komponen,
   dan ritme di dokumen ini — bukan gaya per tool. Biru hanya untuk aksi; bidang
   hanya putih/`mist`; radius dan pill mengikuti §4–§5.
6. **Fungsi tidak berubah demi tampilan.** Redesign menyentuh presentasi saja:
   URL, teks fakta, dan perilaku tool tetap.
7. **Ukuran & platform tetap dijaga.** Situs statis Astro di Cloudflare Workers
   Static Assets; setiap `.wasm` jauh di bawah batas 25 MiB (TinyGo < 500 KB,
   Go standar < 5 MB); deploy dibatasi per milestone.

## 10. SPA, PWA, proses latar & notifikasi (ditambahkan 2026-12-05)

Empat kapabilitas platform di atas dunia visual yang sama (spek: `spec/capability-map.md`
+ `spec/SPEC-{spa-shell,pwa-core,bg-jobs,notif}.md`):

- **Navigasi ala SPA.** Semua shell (beranda, halaman tool, 404) memasang
  `ClientRouter` Astro: perpindahan halaman tanpa reload, dokumen dan state JS
  bertahan. Tanpa JS situs tetap MPA statis penuh. Inisialisasi komponen selalu
  idempoten dan berjalan lagi pada `astro:page-load`.
- **PWA.** `public/manifest.webmanifest` (nama "free-toolkits", `display: standalone`,
  tema putih) + ikon `/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`
  (dirender dari logomark SVG; varian maskable full-bleed dari `assets/icon-maskable.svg`).
  Service Worker tulisan tangan (`public/sw.js`): halaman network-first, aset
  `/_astro/*` cache-first, `/wasm/*` + ikon stale-while-revalidate — situs bisa
  di-install dan dibuka offline setelah kunjungan pertama. Hasil proses pengguna
  tidak pernah masuk cache.
- **JobDock (proses latar).** Registry job global (`src/lib/jobs/store.ts`, state di
  `window.__freeJobs`) membuat proses tetap berjalan saat pengguna berpindah halaman;
  hasil menunggu dan terpasang lagi saat tool dibuka kembali. Indikatornya adalah
  `JobDock` (`transition:persist` di semua shell): di layar sempit berupa pill tinta
  kanan bawah (cincin progres + persen), di layar lebar kartu putih 340px kanan bawah
  (radius 20px, bingkai `line`, bayangan lembut yang sama dengan hover kartu katalog)
  berisi per job: nama tool, bar progres biru `btn`, tahap, tombol "Buka tool" dan
  "Batalkan"; job selesai berlabel "Selesai" sampai ditutup atau tool-nya dibuka.
- **Notifikasi.** Lonceng opt-in di nav (glyph gambar sendiri, titik biru `btn` saat
  aktif; izin hanya diminta saat diklik, preferensi di `localStorage` kunci
  `free.notif`). Job yang selesai saat pengguna tidak sedang melihat tool-nya memicu
  `showNotification` lewat Service Worker; klik notifikasi memfokuskan tab aplikasi
  ke halaman tool tsb. Notifikasi hanya bekerja selama aplikasi/tab terbuka —
  konsekuensi jujur dari arsitektur zero-backend.

## 11. Discovery ala Play Store + tema Light/Dark (Fase 1, ditambahkan 2026-12-05)

Atas keputusan pemilik produk, dunia visual §1–§9 digantikan oleh sistem discovery
ala Play Store dari konsep di `docs/concepts/lokalkit/` (adaptasi binding:
`docs/concepts/lokalkit/ADAPTASI.md`). Nama produk tetap **free-toolkits**.

- **Token semantik dua tema** di `src/styles/global.css`: `--bg-canvas` `#F8F9FB`/`#0B0D12`,
  `--bg-surface` `#FFFFFF`/`#141821`, `--bg-elevated` `#F1F3F7`/`#1B212E`,
  `--border-hairline` `#E6E8EE`/`#232938`, `--text-ink` `#0F172A`/`#F1F5F9`,
  `--text-muted` `#5B6475`/`#94A3B8`, `--accent-brand` `#2563EB`/`#3B82F6`,
  `--accent-privacy` `#059669`/`#10B981`, diganti kelas `.dark` di `<html>`.
  Nama token lama (`ink`, `mist`, `line`, `btn`, …) hidup sebagai alias variable
  agar semua komponen lama ikut bertema. Tema disimpan di `localStorage free.theme`
  (fallback `prefers-color-scheme`); skrip anti-FOUT 147 byte (`ThemeInit.astro`)
  berjalan di `<head>` sebelum CSS, dan shell memasang ulang kelas `.dark` pada
  `astro:after-swap` karena ClientRouter menukar atribut `<html>`.
- **Font self-host:** Inter (UI) + JetBrains Mono (metrik, badge engine, angka) sebagai
  woff2 variabel di `public/fonts/` — tanpa permintaan font eksternal.
- **Shell:** TopBar 64px (logomark, indikator `100% Lokal · Wasm`, Search Pill,
  pin + penghitung, lonceng notifikasi, toggle tema) + Category Chips sticky +
  Mobile Bottom Nav 4 tab (< md). Pencarian Fase 1 = filter JS atas indeks JSON
  tertanam (dropdown live, ↑/↓/Enter/ESC, `/` dan ⌘K memfokuskan) — tanpa wasm.
- **Beranda = discovery hub:** rak "Disematkan & Baru Dipakai" (`free.pinned`/`free.recent`),
  Spotlight 3 kartu gradien, "Paling Sering Dipakai" 3×3 berperingkat, rak kategori
  horizontal scroll-snap murni CSS (+ panah `scrollBy ±420`, "Lihat semua" jadi grid).
- **Ikon squircle:** glyph `ToolIcon` yang sama (dipindah ke `src/lib/glyphs.ts`),
  putih stroke 2 di atas gradien kategori (peta di `src/lib/categories.ts`,
  radius 22% + bevel inset) lewat `ToolSquircle.astro`.
- **Gerakan** mengikuti konsep §4: GPU-only, 150–200ms `cubic-bezier(0.2, 0.8, 0.2, 1)`,
  kartu terangkat −2px, tekan 0.99, `prefers-reduced-motion` dihormati; fade-rise
  `data-reveal` disetel ulang ke 200ms/6px.
- Halaman tool: header squircle besar + pin, badge engine mono, rak "Alat Terkait",
  kunjungan dicatat ke `free.recent`. JobDock bertema token dan melayang di atas
  bottom nav pada layar kecil. Fase 2 (search.wasm TinyGo + Command Palette)
  belum dikerjakan.
