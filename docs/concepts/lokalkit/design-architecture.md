# LokalKit — Konsep Desain UI/UX & Arsitektur Wasm Search Engine

Dokumen ini merupakan spesifikasi *production-grade* untuk antarmuka pengguna (**UI/UX Design System**) dan mesin pencari lokal berbasis **TinyGo WebAssembly** pada platform **LokalKit** (direktori 150+ utilitas web *100% client-side* di atas **Astro 7.4+**, **Tailwind CSS**, **Go 1.27 / TinyGo v0.45.0**, dan **Cloudflare Workers Static Assets**).

---

## 1. Filosofi Desain: "Play Store Discovery, Zero Store Friction"

Tantangan utama katalog berisi 150+ alat lintas 11 kategori adalah **kelelahan visual (*wall of cards*)** dan **kebingungan navigasi**. LokalKit mengadopsi pola penemuan aplikasi ala **Google Play Store** yang sudah akrab bagi pengguna awam maupun *developer*, tetapi menyingkirkan seluruh friksi bergaya "toko".

### Matriks Adaptasi UX

| Pola Referensi | Dibuang Total (Kesan Toko) | Diterapkan di LokalKit (Instant Web-App Hub) |
| :--- | :--- | :--- |
| **Aksi Utama** | Tombol *Install* / *Beli* & halaman deskripsi perantara | **Klik kartu = langsung masuk ruang kerja aktif** (0 halaman perantara). |
| **Metrik Sosial** | Bintang rating palsu (`4.8`), ulasan, jumlah unduhan | **Metrik teknis nyata:** *badge engine* (`Go`, `TinyGo`, `JS`) & status `0 KB diunggah`. |
| **Katalog** | Tumpukan grid vertikal tak berujung | **Rak Kategori Horizontal (*Shelves*)** berbasis CSS `scroll-snap` murni. |
| **Akses Cepat** | *Top Charts* aplikasi berbayar/terlaris | **Grid Kompak 3x3 ("Paling Sering Dipakai")** untuk 9 alat esensial. |
| **Ikonografi** | Ikon beraneka ragam dari pihak ketiga | **Sistem Ikon Squircle Seragam** (`border-radius: 22%`, 11 gradien kategori, garis SVG `2px`). |
| **Retensi** | Akun login & sinkronisasi *cloud* | **Rak "Disematkan & Baru Dipakai"** otomatis dari `localStorage` perangkat. |

---

## 2. Sistem Warna, Tipografi & Tema (Light / Dark Mode)

Desain menggunakan permukaan netral ber kontras tinggi agar identitas 11 warna kategori tampil elegan tanpa terlihat ramai. **Light Mode** ditetapkan sebagai tampilan *default*, dengan dukungan penuh **Dark Mode** melalui kelas `.dark` pada elemen `<html>`.

### A. Token Warna Semantik

| Token | Light Mode (Default) | Dark Mode (`.dark`) | Fungsi |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F8F9FB` | `#0B0D12` | Latar belakang utama halaman |
| `--bg-surface` | `#FFFFFF` | `#141821` | Permukaan kartu, *header*, *workspace* |
| `--bg-elevated` | `#F1F3F7` | `#1B212E` | *Hover state*, *pill* sekunder, *output box* |
| `--border-hairline` | `#E6E8EE` | `#232938` | Garis batas presisi (`1px`) |
| `--text-ink` | `#0F172A` | `#F1F5F9` | Teks utama, judul, angka metrik |
| `--text-muted` | `#5B6475` | `#94A3B8` | Subjudul, deskripsi, label sekundernya |
| `--accent-brand` | `#2563EB` | `#3B82F6` | Aksi primer, *focus ring*, status aktif |
| `--accent-privacy` | `#059669` | `#10B981` | Indikator *Zero-Upload* & komputasi lokal |

> **Anti-FOUT (Flash of Unstyled Theme):** Skrip *inline* sinkron berkapasitas $< 150\text{ byte}$ wajib diletakkan di dalam `<head>` sebelum CSS dimuat untuk membaca `localStorage.getItem('lokalkit_theme')` dan memasang kelas `.dark` sebelum *first paint*.

### B. Tipografi

* **Antarmuka & Editorial:** `Inter` (`400`, `500`, `600`, `700`) — keterbacaan tinggi pada ukuran kompak (`12px`–`14px`).
* **Teknis & Metrik:** `JetBrains Mono` (`400`, `500`, `600`) — digunakan konsisten untuk ukuran file (`1.84 MB -> 412 KB`), latensi Wasm (`0.14 ms`), kode JSON/CSS/CIDR, *shortcut* (`⌘K`), dan *badge engine*.

### C. Identitas 11 Kategori & Aturan Ikon Squircle

Setiap ikon alat menggunakan wadah **Squircle** (`border-radius: 22%`) dengan *inner bevel* tipis (`inset 0 1px 0 rgba(255,255,255,0.32)` dan `inset 0 -1px 0 rgba(0,0,0,0.14)`) serta ikon vektor monokrom putih (`stroke-width: 2`, `stroke-linecap: round`).

| # | Kategori | Target Roadmap | Gradien Squircle (Tailwind) |
| :-: | :--- | :-: | :--- |
| 1 | Gambar & Grafik | 20 tools | `from-rose-500 to-pink-600` |
| 2 | Dokumen & PDF | 15 tools | `from-orange-500 to-red-600` |
| 3 | Developer & Data | 20 tools | `from-blue-500 to-indigo-600` |
| 4 | Kriptografi | 15 tools | `from-emerald-500 to-teal-600` |
| 5 | Teks & Penulisan | 15 tools | `from-sky-500 to-cyan-600` |
| 6 | Arsip & CSV | 12 tools | `from-amber-500 to-orange-600` |
| 7 | Desain & CSS | 15 tools | `from-fuchsia-500 to-purple-600` |
| 8 | Jaringan & DevOps | 12 tools | `from-cyan-500 to-blue-600` |
| 9 | Matematika | 10 tools | `from-indigo-500 to-violet-600` |
| 10 | Keuangan | 8 tools | `from-teal-500 to-emerald-600` |
| 11 | Audio & Media | 8 tools | `from-violet-500 to-purple-600` |

---

## 3. Arsitektur Tata Letak: "1 Shell, 4 Adaptive Workspaces"

### A. Global Shell (Konsisten di Seluruh Situs)

1. **Sticky Top Bar (`64px`):**
   * *Kiri:* Logo Squircle **LokalKit** + indikator hijau `100% Lokal · Wasm`.
   * *Tengah:* **Search Pill** bergaya Play Store (`rounded-full`) yang membuka *live fuzzy dropdown* saat diketik, dilengkapi tombol pintasan `⌘K` untuk *Command Palette*.
   * *Kanan:* Tombol **Disematkan** (dengan penghitung jumlah *pin*) dan *toggle* **Light/Dark Mode**.
2. **Sticky Category Chips Bar:** Baris *chip* horizontal (`Semua` + 11 kategori) tepat di bawah *header*. Mengklik *chip* langsung membuka tampilan grid penuh kategori tersebut.
3. **Mobile Bottom Navigation Bar (`< 768px`):** Navigasi 4 tab di bagian bawah layar (*Beranda*, *Kategori*, *Disematkan*, *Cari*) dengan `viewport-fit=cover` agar nyaman dijangkau ibu jari.

### B. Anatomi Halaman Beranda (*Discovery Hub*)

```text
+-------------------------------------------------------------------+
| [LokalKit]   [ 🔍 Cari 150+ tools... (⌘K) ]   [ 📌 2 ]  [ 🌙 ]    |
| (Semua) (Gambar) (PDF) (Developer) (Kripto) (Teks) (Arsip) ...    |
+-------------------------------------------------------------------+
|  1. Disematkan & Baru Dipakai  (muncul otomatis dari localStorage)|
|     [Card] [Card] [Card] --->                                     |
|                                                                   |
|  2. Spotlight Unggulan         (3 kartu editorial lebar)          |
|     [ Kompres Gambar ]   [ Gabung PDF Lokal ]   [ JSON & YAML ]   |
|                                                                   |
|  3. Paling Sering Dipakai      (Grid kompak 3x3 peringkat 1-9)    |
|     1. Image Compressor    4. SHA-256 Hash     7. QR Code Gen     |
|     2. Merge PDF           5. Password Gen     8. CSS Gradient    |
|     3. JSON Formatter      6. JWT Decoder      9. EXIF Stripper   |
|                                                                   |
|  4. 11 Rak Kategori Horizontal (CSS scroll-snap + tombol < >)     |
|     Gambar & Grafik (20 tools)                [<] [>] Lihat semua |
|     [Squircle] [Squircle] [Squircle] [Squircle] [Squircle] --->   |
+-------------------------------------------------------------------+
```

> **Aturan Performa Rak Horizontal:** Dilarang memasang *library* carousel JS eksternal (Swiper, Slick, Embla). Semua rak wajib memakai CSS murni `overflow-x: auto; scroll-snap-type: x mandatory;` ditambah tombol panah desktop berbasis `element.scrollBy({ left: ±420, behavior: 'smooth' })`.

### C. Empat Pola Ruang Kerja (*Adaptive Workspaces*)

Begitu pengguna mengklik kartu alat dari rak, *Top Charts*, atau hasil pencarian, halaman langsung membuka salah satu dari 4 pola ruang kerja berikut (bagian deskripsi/FAQ SEO diletakkan di bawah ruang kerja agar tidak menghalangi interaksi):

1. **Dual-Pane Live Pipe (~55 tools):**
   * *Domain:* JSON/YAML/CSV/SQL Formatter, Diff, Regex, SHA-256, Base64, JWT, Case Converter, Markdown, SRT/VTT.
   * *Layout:* Dua kolom sejajar (*Input* kiri -> *Output Real-Time* kanan) tanpa tombol *Submit*, dilengkapi *toolbar* mode (*pill*), tombol *Muat Sampel*, *Bersihkan*, *Salin Hasil*, dan indikator latensi milidetik.
2. **Drop & Queue Studio (~40 tools):**
   * *Domain:* Kompres/Resize/Konversi Gambar, Merge/Split/Compress PDF, EXIF Stripper, Favicon ZIP, Arsip ZIP/GZIP, Audio/Video.
   * *Layout:* Grid `8:4` — sisi kiri berupa *Universal Dropzone* (mendukung *drag-drop*, *Ctrl+V*, dan tombol *Muat File Sampel*) yang otomatis berubah menjadi daftar antrean (*Batch Queue*), sisi kanan berupa panel pengaturan *Web Worker* (slider kualitas, pilihan format, tombol *Proses/Unduh ZIP*).
3. **Interactive Visual Lab (~30 tools):**
   * *Domain:* CSS Gradient, Box Shadow, Color Converter, WCAG Contrast Checker, QR SVG Generator, Image Cropper, Screenshot Mockup.
   * *Layout:* Kanvas visual besar berlatar *checkerboard* transparansi atau gradien di sisi kiri/atas, dikelilingi kontrol taktil (*color picker*, *slider*, *preset*) dengan pratinjau langsung dan tombol salin kode CSS/SVG.
4. **Structured Calculator & Generator (~25 tools):**
   * *Domain:* Password & Entropi, UUID/ULID Bulk, Linux `chmod`, IPv4 Subnet CIDR, Simulasi KPR, Bunga Majemuk, Statistik Deskriptif.
   * *Layout:* Kolom input terstruktur berlabel jelas di kiri dan kartu ringkasan hasil berangka monospasi besar di kanan.

Di bawah setiap ruang kerja, selalu tampilkan rak horizontal **"Alat Terkait"** dari kategori yang sama untuk mendorong eksplorasi antar-alat.

---

## 4. Sistem Animasi Ringan & Standar Aksesibilitas

Agar terasa halus dan premium tanpa membebani CPU perangkat *mobile*:

* **Properti GPU-Only:** Animasi hanya diizinkan pada `transform`, `opacity`, dan transisi warna tipis (`border-color`, `background-color`). Dilarang menganimasikan properti *layout* (`width`, `height`, `top`, `left`, `margin`).
* **Kurva & Durasi Presisi:** Gunakan `cubic-bezier(0.2, 0.8, 0.2, 1)` dengan durasi ketat `150ms`–`200ms`:
  * *Card lift on hover:* `transform: translateY(-2px)` (`160ms`).
  * *View enter transition:* `opacity: 0 -> 1` dan `translateY(6px -> 0)` (`160ms`).
  * *Active press tactile feedback:* `transform: scale(0.99)`.
* **Prefers Reduced Motion:** Wajib menonaktifkan seluruh transisi *transform* jika `@media (prefers-reduced-motion: reduce)` aktif.
* **Kontrol Keyboard Penuh:**
  * `⌘K` / `Ctrl+K` membuka/menutup *Command Palette*.
  * `/` memfokuskan kolom pencarian beranda.
  * `↑` `↓` memindahkan sorotan hasil, `↵` langsung membuka ruang kerja alat, `ESC` menutup modal.

---

## 5. Arsitektur Wasm Search Engine (`search.wasm` via TinyGo v0.45.0)

Saat katalog bertumbuh dari 48 menuju 150–500+ alat beserta sinonim dua bahasa (Indonesia & Inggris), memuat *library* pencarian JS besar (seperti Fuse.js + file JSON mentah besar) di halaman beranda akan membebani *bundle* JavaScript utama. Solusinya adalah mesin pencari khusus yang dikompilasi dengan **TinyGo v0.45.0** menjadi modul WebAssembly sangat ringkas.

### A. Alur Arsitektur End-to-End

```text
[BUILD TIME — Astro 7 + Node 22]
  src/content/tools/*.json (150+ metadata & sinonim ID/EN)
        │
        ▼  scripts/build-search-index.mjs
  wasm/tools/search/index.bin  (Compact binary / JSON-packed < 25 KB)
        │
        ▼  tinygo build -target wasm -no-debug (embedded via //go:embed)
  public/wasm/search.<hash>.wasm  (~90-140 KB setelah kompresi Brotli)

[RUNTIME — Browser Client]
  Halaman Beranda Render (0 KB Wasm saat First Paint)
        │
        ├─> requestIdleCallback() / focus pada Search Pill / tekan ⌘K
        ▼
  Web Worker memuat search.<hash>.wasm (Cache-Control: immutable)
        │
        ├─> User mengetik: "kompers foto" atau "gabung pdf"
        ▼
  TinyGo Wasm Engine (Multi-token + Prefix + Synonym + Fuzzy Scoring)
        │
        ▼  (< 0.5 ms)
  Array Tool ID + Skor + Highlight Spans ──> Render Live Dropdown / ⌘K
```

### B. Keputusan Desain: `//go:embed` vs. Fetch Indeks Terpisah

Untuk skala **150 hingga 500 alat**, ukuran data indeks (ID, nama, subjudul singkat, ID kategori, *engine*, dan daftar kata kunci bilingual) berada di kisaran **$15\text{ KB}$ hingga $35\text{ KB}$** sebelum kompresi.

* **Rekomendasi Produksi:** Tanamkan file indeks langsung ke dalam biner Wasm menggunakan direktif `//go:embed index.bin` pada saat kompilasi TinyGo.
* **Keuntungan:** Browser cukup melakukan **1 permintaan HTTP tunggal** (`search.<hash>.wasm`), terkompresi Brotli otomatis oleh Cloudflare Workers Static Assets, dan langsung *immutable-cached* selama 1 tahun.

### C. Struktur Data Indeks & Algoritma Pencarian

Di dalam `wasm/tools/search/main.go`, indeks dimuat ke memori sekali saat inisialisasi modul (*cold init* $< 25\text{ ms}$):

1. **Normalisasi & Tokenisasi:**
   * Kueri pengguna diubah ke huruf kecil (*lowercase*), karakter non-alfanumerik dibersihkan, lalu dipecah menjadi himpunan token $Q = \{q_1, q_2, \dots, q_m\}$.
   * Setiap alat $d$ memiliki beberapa *field* terindeks: Judul ($T_d$), Kata Kunci/Sinonim ID-EN ($K_d$), Nama Kategori ($C_d$), *Engine* ($E_d$), dan Subjudul ($S_d$).
2. **Pencocokan Multi-Lapis per Token:**
   Untuk setiap token kueri $q_i$ terhadap dokumen alat $d$, dihitung skor kecocokan parsial $s(q_i, d)$ berdasarkan prioritas tertinggi:
   * *Exact title match* ($T_d = q_i$): bobot $w_{\text{exact}} = 120$.
   * *Title prefix match* ($T_d$ diawali $q_i$): bobot $w_{\text{prefix}} = 90$.
   * *Title substring match* ($q_i \subset T_d$): bobot $w_{\text{sub}} = 65$.
   * *Keyword / Synonym prefix match* (misal `"gabung"` $\rightarrow$ `Merge PDF`, `"cicilan"` $\rightarrow$ `Simulasi KPR`): bobot $w_{\text{kw}} = 60$.
   * *Category / Engine / Subtitle match*: bobot $w_{\text{meta}} = 35$.
   * *Fuzzy typo-tolerant match* (menggunakan jarak *Damerau-Levenshtein* terbatas $D(q_i, t) \le 1$ untuk panjang token $3\text{--}5$ karakter, dan $D(q_i, t) \le 2$ untuk panjang $\ge 6$ karakter):
     $$w_{\text{fuzzy}}(q_i, t) = \max\left(0,\; 30 - 12 \cdot D(q_i, t)\right)$$
3. **Formula Skor Akhir (AND-Semantics dengan Popularity Tie-Breaker):**
   Suatu alat lolos jika seluruh token kueri memiliki skor positif ($\forall q_i \in Q,\; s(q_i, d) > 0$). Skor total dihitung dengan:
   $$\text{Score}(Q, d) = \left(\sum_{i=1}^{m} s(q_i, d)\right) + \beta \cdot R_d$$
   dengan $R_d \in [0, 10]$ adalah skor prioritas alat esensial (*Top Charts boost*) dan $\beta = 0.5$ agar hasil dengan relevansi teks sama selalu mendahulukan alat paling populer.

### D. Kontrak Antarmuka JS $\leftrightarrow$ TinyGo Wasm

Untuk menghindari *overhead* alokasi memori berulang pada setiap ketikan tombol (*keystroke*), gunakan kontrak komunikasi ringkas melalui Web Worker (`src/workers/search-worker.ts`):

* **Fungsi Wasm yang Diekspos:**
  ```go
  // Dipanggil dari JS melalui wasm_exec_tinygo.js atau //go:wasmexport
  // Input : query (UTF-8 string), limit (int, misal 12)
  // Output: JSON ringkas berisi array id, score, dan elapsedUs
  // Contoh output: {"ms":0.14,"hits":[{"id":"merge-pdf","score":125}]}
  ```
* **Strategi *Progressive Hydration* & *Zero-Wait Fallback*:**
  1. Saat halaman pertama kali dimuat, browser tidak mengunduh `search.wasm` agar skor *Core Web Vitals* (LCP/FCP/INP) tetap sempurna.
  2. Pemicu pemuatan (*preload trigger*):
     * `requestIdleCallback` (tunda $1.5\text{ detik}$ setelah `load`), **atau**
     * *Event* `pointerenter` / `focus` pada *Search Pill*, **atau**
     * Pengguna menekan `⌘K` / `Ctrl+K`.
  3. Jika pengguna sangat cepat mengetik sebelum `search.wasm` selesai dikompilasi (*window* $< 40\text{ ms}$), klien JS menahan kueri selama inisialisasi lalu langsung mengeksekusi segera setelah `Promise` *ready* selesai (atau menjalankan *prefix filter* cadangan pada array nama alat).

### E. Budget Performa Mesin Pencari

| Metrik | Target Produksi | Batas Maksimal |
| :--- | :--- | :--- |
| Ukuran `search.<hash>.wasm` (Brotli) | $\le 120\text{ KB}$ | $250\text{ KB}$ |
| Inisialisasi Modul (*Cold Start*) | $\le 25\text{ ms}$ | $50\text{ ms}$ |
| Latensi Kueri (150–500 alat) | $\le 0.3\text{ ms}$ | $1.0\text{ ms}$ |
| Dampak pada *Main Thread* (INP) | $0\text{ ms}$ (berjalan di Worker) | $< 4\text{ ms}$ |

---

## 6. Struktur File & Guardrails untuk AI Coding Agent

Struktur direktori minimum untuk merealisasikan sistem desain dan mesin pencari ini di repositori **Astro 7 + Go/TinyGo**:

```text
project-root/
├── wasm/
│   └── tools/
│       └── search/
│           ├── main.go              # Engine pencarian TinyGo (//go:embed index.bin)
│           ├── matcher.go           # Normalizer, prefix, & Damerau-Levenshtein
│           └── index.bin            # Dihasilkan otomatis oleh build script (gitignored)
├── scripts/
│   ├── build-search-index.mjs       # Kompilasi src/content/tools/*.json -> index.bin
│   └── build-wasm.mjs               # Build TinyGo/Go + content-hash + wasm-manifest.json
├── src/
│   ├── styles/
│   │   └── tokens.css               # Variabel warna Light/Dark & kelas .squircle/.shelf-scroller
│   ├── components/
│   │   ├── shell/                   # TopBar, CategoryChips, MobileBottomNav, CommandPalette
│   │   ├── discovery/               # PersonalShelf, SpotlightGrid, TopCharts, CategoryShelf
│   │   └── workspaces/              # PipeWorkspace, DropStudio, VisualLab, CalculatorWorkspace
│   ├── workers/
│   │   └── search-worker.ts         # Loader TinyGo search.wasm & dispatcher query
│   └── lib/
│       ├── search-client.ts         # API Promise untuk TopBar & CommandPalette (idle preload)
│       └── storage.ts               # Wrapper aman localStorage (pinned, recent, theme)
└── public/
    ├── _headers                     # Cache-Control immutable (.wasm) & CSP connect-src 'self'
    └── wasm/                        # Output hasil kompilasi .wasm + wasm_exec_tinygo.js
```

### Aturan Keras (*Non-Negotiable Guardrails*)

1. **Zero Store Elements:** Dilarang menambahkan tombol *Install*, *Download App*, bintang rating, jumlah unduhan, atau halaman detail sebelum ruang kerja.
2. **Zero External Runtime UI Libraries:** Hindari *library* animasi atau carousel berat; gunakan Tailwind CSS, CSS `scroll-snap`, dan transisi GPU murni.
3. **Strict Privacy CSP:** Header produksi wajib menyertakan `connect-src 'self' blob: data:;` agar tidak ada data pengguna yang pernah keluar dari browser.
4. **Dual Glue-Script Isolation:** Modul `search.wasm` (dikompilasi **TinyGo v0.45.0**) wajib dijalankan dengan `wasm_exec_tinygo.js`, terpisah dari modul berat **Go 1.27** (`wasm_exec_go.js`).