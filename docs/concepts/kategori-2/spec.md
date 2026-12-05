# LokalKit — Spesifikasi Produksi Kategori 2: Dokumen & PDF (15 Tools)

Dokumen ini adalah spesifikasi teknis **tanpa asumsi** berbasis riset rilis dan dokumentasi resmi per **Desember 2026**. Dokumen ini dirancang khusus sebagai *Single Source of Truth* agar **AI coding agent** dapat membangun seluruh 15 alat PDF (#21–#35) secara akurat tanpa halusinasi API lawas, *crash* memori browser, atau pelanggaran batas Cloudflare Workers Static Assets.

## 1. Stack Terverifikasi (Status Desember 2026)

Seluruh versi pustaka di bawah ini telah diverifikasi terhadap rilis stabil terbaru:

| Komponen | Paket / Runtime | Versi Terverifikasi | Tanggal Rilis | Peran Utama | 
| ----- | ----- | ----- | ----- | ----- | 
| **Go Wasm Runtime** | Go (`GOOS=js GOARCH=wasm`) | **Go 1.27** *(min. 1.26)* | Agt 2026 | Kompilasi `pdf-core.wasm` (WAJIB Go standar, bukan TinyGo) | 
| **PDF Manipulation (Go)** | `github.com/pdfcpu/pdfcpu` | **`v0.16.4`** | 27 Okt 2026 | Merge, Split, Optimize, Rotate, Reorder, Delete, Images→PDF, Watermark, Page Numbering, Encrypt/Decrypt, Metadata, Extract Images | 
| **PDF Render & Text (JS)** | `pdfjs-dist` (Mozilla PDF.js) | **`6.5.438`** | 1 Nov 2026 | Render halaman ke PNG/JPG (#27), ekstrak teks Unicode (#33), dan *thumbnail* visual untuk Split/Reorder/Delete | 
| **Markdown Parser (JS)** | `marked` | **`18.4.0`** | 1 Des 2026 | Parser Markdown cepat untuk #35 Markdown to PDF | 
| **HTML Sanitizer (JS)** | `dompurify` | **`>= 3.5.0`** | 2–3 Des 2026 | Sanitasi HTML hasil Markdown sebelum render/cetak (menutup `CVE-2026-140391` & `CVE-2026-144292` pada `< 3.5.0`) | 
| **Frontend & Hosting** | Astro 7.4+ (Vite 8) + Cloudflare Workers Static Assets | **Astro 7.4+** / **Node >= 22.12** | Okt 2026 | Pengiriman statis, Brotli otomatis, batas keras $25\text{ MiB}$/file | 

## 2. Daftar Aturan Anti-Halusinasi untuk AI Coding Agent

AI coding agent yang terlatih pada data 2023–2025 **hampir pasti akan berhalusinasi** pada 7 poin kritis berikut. Bagian ini wajib dibaca agent sebelum menulis satu baris kode pun:

### Jebakan 1: Breaking Changes `pdfcpu v0.16.0–v0.16.4` (WAJIB DIPATUHI)

1. **`api.LoadConfiguration()` tanpa argumen SUDAH DIHAPUS** dan **`api.DisableConfigDir()` berstatus DEPRECATED**.

2. Di browser WebAssembly **tidak ada filesystem**. Mengirim `conf = nil` ke fungsi `api.*` akan mencoba membuat file konfigurasi di disk dan **langsung gagal (*runtime error*)**.

3. **Cara wajib inisialisasi konfigurasi di Wasm:**

   ```
   conf, err := api.LoadConfiguration(api.ConfigurationOptions{
       Mode: api.ConfigurationModeStateless,
   })
   
   ```

   Mode `ConfigurationModeStateless` menggunakan pengaturan bawaan dan **14 core PDF fonts** (`Helvetica`, `Times-Roman`, `Courier`, `Symbol`, `ZapfDingbats`) tanpa pernah menyentuh filesystem.

4. **Argumen pertama `context.Context` WAJIB non-nil:** Seluruh fungsi operasi utama `pdfcpu/pkg/api` pada `v0.16.4` menerima `c context.Context` sebagai parameter pertama. Mengirim `nil` akan ditolak. Gunakan `context.Background()` atau `context.WithCancel(...)`.

5. **Parameter `*api.ProgressOptions` di akhir:** Fungsi `api.Validate`, `api.Optimize`, dan `api.ReadValidateAndOptimize` menerima parameter terakhir `*api.ProgressOptions` (kirim `nil` jika tidak dibutuhkan, atau *observer* untuk progres Web Worker).

6. **Dilarang memakai fungsi berakhiran `*File` di Wasm:** Gunakan hanya *in-memory layer* berbasis `io.ReadSeeker` (`bytes.NewReader(data)`) dan `io.Writer` (`&bytes.Buffer{}`).

7. **Dilarang mutasi `conf` bersama:** Konfigurasi milik pemanggil dapat dipakai ulang, tetapi **wajib di-load baru / di-clone per job** sebelum memodifikasi field seperti `UserPW`, `OwnerPW`, atau `Permissions`.

### Jebakan 2: `pdfcpu` TIDAK Bisa Ekstrak Teks Biasa & TIDAK Bisa Render Gambar Halaman

* `api.ExtractContent` pada `pdfcpu` hanya mengekspor *raw PDF content stream operators* (`BT`, `Tf`, `Tj`, `Td`), **bukan teks manusia yang terbaca**.

* **Koreksi arsitektur:** Tool **#33 Extract Text from PDF** dipindahkan dari `[Go]` ke **`[JS]` menggunakan `pdfjs-dist` (`page.getTextContent()`)** yang mendukung pemetaan `ToUnicode` CMap dan rekonstruksi urutan baris berdasarkan koordinat $(x, y)$.

* Begitu pula **#27 PDF to PNG/JPG** serta *thumbnail* pratinjau pada **#22, #24, #25** wajib menggunakan `pdfjs-dist` (`page.render()`).

### Jebakan 3: `pdfcpu` TIDAK Bisa Dikompilasi dengan TinyGo

* `pdfcpu` bergantung penuh pada pustaka standar Go (`reflect`, `image`, `crypto`, `encoding`) yang tidak sepenuhnya kompatibel dengan TinyGo.

* **Aturan:** Seluruh 12 alat berbasis `pdfcpu` dikompilasi ke dalam **1 modul domain tunggal `pdf-core.<hash>.wasm`** menggunakan **Go 1.27 standar** (`GOOS=js GOARCH=wasm go build -ldflags="-s -w"`) dan dijalankan bersama **`wasm_exec_go.js`** (bukan `wasm_exec_tinygo.js`).

### Jebakan 4: Enkripsi `pdfcpu` Mewajibkan `OwnerPW` Non-Kosong

* Secara desain resmi (`pdfcpu.io/encrypt/encryptpdf`), `api.Encrypt` **menolak enkripsi jika `OwnerPW` kosong** meskipun `UserPW` diisi.

* **Solusi di aplikasi:** Pada tool **#30 Protect PDF**, tampilkan input *Password Buka Dokumen (`UserPW`)* dan *Password Pemilik/Izin (`OwnerPW`, opsional di UI)*. Jika pengguna hanya mengisi `UserPW`, modul Go wajib menyalin nilai `UserPW` (atau membuat *random 32-byte owner key* dengan pemberitahuan jelas di UI) ke `conf.OwnerPW` agar tidak terjadi error.

### Jebakan 5: Ekspektasi Realistis pada `#23 Compress / Optimize PDF`

* `api.Optimize` pada `pdfcpu` melakukan optimasi struktural *lossless* (penghapusan objek duplikat, kompresi *object streams* & *xref streams*). Pada PDF yang sudah terkompresi namun berisi foto kamera raksasa, penghematannya bisa kecil ($5\%$–$20\%$).

* **Solusi 2 Mode di UI:**

  1. **Mode Standar (Lossless — Default):** `api.Optimize` di `pdf-core.wasm` (teks tetap tajam & dapat diseleksi).

  2. **Mode Kuat (Raster Re-compress — Opsional):** Render halaman via `pdfjs-dist` pada DPI pilihan ($96$ / $144$ / $150\text{ DPI}$) ke JPEG via `OffscreenCanvas`, lalu kemas ulang dengan `api.ImportImages` di `pdf-core.wasm`. Wajib tampilkan peringatan eksplisit di UI bahwa mode ini mengubah halaman menjadi gambar.

### Jebakan 6: Konfigurasi `pdfjs-dist` v6.5.438 di Astro 7 / Vite 8 + Strict CSP

* Worker `pdfjs-dist` versi 6 berformat ESM **`.mjs`** (`pdf.worker.min.mjs`), bukan `.js` dan bukan `require()`.

* Dilarang memuat worker atau `cmaps` dari CDN eksternal (melanggar CSP `connect-src 'self'`).

* **Solusi wajib:** Tambahkan langkah *copy* otomatis di `scripts/prepare-pdfjs.mjs` saat *build*:

  * `node_modules/pdfjs-dist/build/pdf.worker.min.mjs` $\rightarrow$ `public/pdfjs/pdf.worker.min.mjs`

  * `node_modules/pdfjs-dist/cmaps/` $\rightarrow$ `public/pdfjs/cmaps/`

  * `node_modules/pdfjs-dist/standard_fonts/` $\rightarrow$ `public/pdfjs/standard_fonts/`

* Di kode TS:

  ```
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
  
  ```

* Selalu panggil `page.cleanup()` setelah tiap halaman selesai dan `await pdfDoc.destroy()` saat selesai/unmount untuk mencegah kebocoran memori kanvas.

### Jebakan 7: `#35 Markdown to PDF` Tanpa *Blurry Screenshot*

* Dilarang memakai `html2canvas` + `jsPDF` (menghasilkan PDF gambar buram, teks tidak bisa diblok/dicari, dan memotong baris teks di batas halaman).

* **Solusi produksi:** Parse Markdown dengan `marked` (`18.4.0`), sanitasi ketat dengan `dompurify` (`>= 3.5.0`), lalu render ke *hidden sandboxed print `<iframe>`* dengan stylesheet `@page` dan `@media print` (`break-inside: avoid` pada blok kode/tabel) dan panggil `iframe.contentWindow.print()` agar browser menghasilkan **PDF vektor asli** dengan teks tajam yang dapat diseleksi.

## 3. Matriks Spesifikasi Detail 15 Tools PDF (#21–#35)

| \# | Slug & Nama Tool | Engine Final | API / Modul Terverifikasi | Pola UI Workspace | Format Output | 
| ----- | ----- | ----- | ----- | ----- | ----- | 
| 21 | `merge-pdf` **Merge PDF** | `Go` (`pdf-core`) | `api.MergeRaw(ctx, rsc, &out, dividerPage, conf)` | Drop & Queue (drag reorder) | `.pdf` | 
| 22 | `split-pdf` **Split PDF** | `Go` (`pdf-core`) + `pdfjs` (thumb) | `api.SplitRaw(ctx, rs, span, conf)` *(per N halaman)* atau `api.Collect` *(per rentang)* + `archive/zip` | Drop & Queue + Visual Grid | `.pdf` / `.zip` | 
| 23 | `compress-pdf` **Compress PDF** | `Go` (`pdf-core`) + Hybrid `pdfjs` | Mode Lossless: `api.Optimize(ctx, rs, &out, conf, progOpts)`. Mode Kuat: `pdfjs` JPEG + `api.ImportImages` | Drop & Queue + Size Delta | `.pdf` | 
| 24 | `rotate-reorder-pdf` **Rotate & Reorder PDF** | `Go` (`pdf-core`) + `pdfjs` (thumb) | `api.Collect(ctx, rs, &tmp, orderedPages, conf)` lalu `api.Rotate(ctx, rs2, &out, deg, selPages, conf)` | Visual Page Grid (drag + rotate) | `.pdf` | 
| 25 | `delete-pdf-pages` **Delete Specific Pages** | `Go` (`pdf-core`) + `pdfjs` (thumb) | Validasi `api.PageCount(ctx, rs, conf)` > jumlah hapus, lalu `api.RemovePages(ctx, rs, &out, selPages, conf)` | Visual Page Grid (click to mark) | `.pdf` | 
| 26 | `images-to-pdf` **Images to PDF** | `Go` (`pdf-core`) + `Canvas` | Pre-konversi WebP/AVIF ke JPG/PNG di browser, lalu `api.ImportImages(ctx, nil, &out, imgs, imp, conf)` | Drop & Queue (drag reorder) | `.pdf` | 
| 27 | `pdf-to-images` **PDF to PNG / JPG** | `JS` (`pdfjs-dist`) + `Go` (ZIP) | `pdfjsLib.getDocument` $\rightarrow$ `page.render` (`OffscreenCanvas`/Canvas) pada skala DPI $\rightarrow$ ZIP opsional | Drop & Queue + Page Selector | `.png`/`.jpg`/`.zip` | 
| 28 | `pdf-watermark` **PDF Watermark Adder** | `Go` (`pdf-core`) | Teks: `api.TextWatermark(ctx, text, desc, onTop, false, types.POINTS, conf)`. Logo: `api.ImageWatermarkForReader(...)` + `api.AddWatermarks(...)` | Drop & Queue + Live Preview | `.pdf` | 
| 29 | `pdf-page-numbers` **PDF Page Numbering** | `Go` (`pdf-core`) | `api.TextWatermark` dengan placeholder resmi **`%p`** (hal. kini) & **`%P`** (total hal.), `onTop: true`, `api.AddWatermarks(...)` | Drop & Queue + Position Picker | `.pdf` | 
| 30 | `protect-pdf` **Protect PDF** | `Go` (`pdf-core`) | `conf.EncryptUsingAES = true`, `conf.EncryptKeyLength = 256`, `conf.UserPW`, `conf.OwnerPW` *(wajib non-kosong)* $\rightarrow$ `api.Encrypt(ctx, rs, &out, conf)` | Drop & Queue + Password Form | `.pdf` | 
| 31 | `unlock-pdf` **Unlock PDF** | `Go` (`pdf-core`) | Isi `conf.UserPW` / `conf.OwnerPW` dari input pengguna $\rightarrow$ `api.Decrypt(ctx, rs, &out, conf)` | Drop & Queue + Password Form | `.pdf` | 
| 32 | `pdf-metadata` **PDF Metadata Viewer & Editor** | `Go` (`pdf-core`) | Baca: `api.PDFInfo(ctx, rs, name, nil, false, conf)` & `api.Properties`. Edit standar InfoDict: `api.ReadContext` $\rightarrow$ ubah `Title/Author/Subject/Creator` $\rightarrow$ `api.WriteContext`. Properti kustom: `api.AddProperties` / `api.RemoveProperties` | Drop & Structured Inspector | JSON / `.pdf` | 
| 33 | `pdf-extract-text` **Extract Text from PDF** | `JS` (`pdfjs-dist`) | `page.getTextContent()` + pengelompokan baris berbasis koordinat `item.transform[5]` (sumbu $y$) | Drop & Dual-Pane Text Output | `.txt` / `.md` / Copy | 
| 34 | `pdf-extract-images` **Extract Embedded Images** | `Go` (`pdf-core`) | `api.ExtractImagesRaw(ctx, rs, selectedPages, conf)` $\rightarrow$ tulis seluruh `model.Image` ke `archive/zip` di memori | Drop & Gallery Grid | `.zip` / Individual | 
| 35 | `markdown-to-pdf` **Markdown to PDF** | `JS` (`marked` + `DOMPurify`) | `DOMPurify.sanitize(marked.parse(md))` $\rightarrow$ *sandboxed print iframe* dengan `@page` CSS $\rightarrow$ `print()` | Dual-Pane Live Editor + Preview | `.pdf` (vektor) | 

## 4. Arsitektur Runtime, Memori & Kontrak Worker

### A. Strategi Bundling Domain (`pdf-core.<hash>.wasm`)

* Seluruh 12 alat Go digabung ke dalam **1 modul Wasm** (`wasm/tools/pdf-core/main.go`) agar pengguna cukup mengunduh sekali, lalu di-*cache* permanen oleh browser (`Cache-Control: public, max-age=31536000, immutable`).

* **Guardrail Ukuran Biner Cloudflare:**

  * Batas keras Cloudflare Workers Static Assets: $25\text{ MiB}$ **per file** (tidak terkompresi).

  * `scripts/build-wasm.mjs` **WAJIB** memeriksa ukuran file `pdf-core.<hash>.wasm` setelah kompilasi (`GOOS=js GOARCH=wasm go build -ldflags="-s -w" -trimpath`). Jika ukuran $> 20\text{ MiB}$, skrip *build* harus **gagal (exit code 1)** untuk mencegah kegagalan *deploy* mendadak.

  * Cloudflare secara otomatis melayani `.wasm` dengan kompresi **Brotli** saat transit ke browser.

### B. Manajemen Memori & Keamanan DoS (Anti-Crash Tab)

1. **Memanfaatkan Proteksi Bawaan `pdfcpu v0.16.4`:**

   * Versi `v0.16.4` telah membawa batas aman *cumulative decode budget* (`MaxDecodeBytes`), *iterative object traversal* (anti *stack overflow*), dan batas tabel/halaman.

   * Khusus lingkungan browser (RAM terbatas), atur nilai aman tambahan per job di Go:

     * Batas ukuran total input per job: **peringatan UI pada** $> 50\text{ MB}$, batas keras aman di perangkat mobile (`navigator.deviceMemory <= 4`): $100\text{ MB}$.

     * Validasi **Magic Bytes** di lapisan awal sebelum masuk Wasm: periksa header `%PDF-` (`0x25 0x50 0x44 0x46 0x2D`) pada 1024 byte pertama (sesuai spesifikasi PDF yang mengizinkan *leading junk bytes* sebelum `%PDF-`).

2. **Isolasi Web Worker Tunggal untuk PDF:**

   * Jangan jalankan 4 instance `pdf-core.wasm` secara paralel (masing-masing membawa *heap* Go sendiri). Gunakan **1 dedicated PDF Web Worker** dengan antrean FIFO (*First-In, First-Out*) agar konsumsi RAM tetap terkendali.

3. **Transferable Objects & Pembebasan Memori:**

   * Kirim `ArrayBuffer` input dan terima `ArrayBuffer` output via `postMessage(msg, [buffer])` (*zero-copy transfer*).

   * Di Go, hindari menyimpan `[]byte` hasil di variabel global. Setelah `js.CopyBytesToJS` selesai, biarkan *Green Tea GC* (aktif *default* sejak Go 1.26/1.27) mereklamasi memori sementara.

4. **Dukungan Pembatalan (*Cancellation*):**

   * Karena `pdfcpu v0.16.4` menerima `context.Context` di seluruh operasi panjang, sediakan fungsi `window.__pdfCoreCancel(jobId)` untuk memanggil `cancelFunc()` bila pengguna menekan tombol *Batal*, dan fallback `worker.terminate()` + re-spawn jika eksekusi terhenti pada file korup.

## 5. Kontrak Protokol Terstandar (TS $\leftrightarrow$ Go Wasm)

### A. Kontrak TypeScript (`src/lib/pdf-pipeline/types.ts`)

```
export type PdfToolAction =
  | 'merge'
  | 'split'
  | 'optimize'
  | 'rotate-reorder'
  | 'delete-pages'
  | 'images-to-pdf'
  | 'watermark'
  | 'page-numbers'
  | 'encrypt'
  | 'decrypt'
  | 'metadata-read'
  | 'metadata-write'
  | 'extract-images';

export interface PdfJobRequest {
  jobId: string;
  action: PdfToolAction;
  files: Array<{
    name: string;
    mimeType: string;
    buffer: ArrayBuffer; // Dikirim sebagai Transferable
  }>;
  options: Record<string, unknown>;
}

export type PdfJobResponse =
  | { jobId: string; type: 'PROGRESS'; percent: number; stage: string }
  | {
      jobId: string;
      type: 'DONE';
      outputs: Array<{
        filename: string;
        mimeType: string;
        buffer: ArrayBuffer; // Dikirim sebagai Transferable
      }>;
      meta?: Record<string, unknown>; // Contoh: PDFInfo JSON untuk metadata-read
    }
  | {
      jobId: string;
      type: 'ERROR';
      code:
        | 'INVALID_PDF'
        | 'PASSWORD_REQUIRED'
        | 'WRONG_PASSWORD'
        | 'PAGE_RANGE_INVALID'
        | 'ALL_PAGES_DELETED'
        | 'CANCELLED'
        | 'INTERNAL_ERROR';
      message: string;
    };

```

### B. Kontrak Go Dispatcher (`wasm/tools/pdf-core/main.go`)

Setiap aksi menerima slice file dari JS (`[]namedBytes`) + `optionsJson string`, mengembalikan struktur hasil seragam. Aturan keras implementasi Go:

1. **Validasi `optionsJson`** menggunakan `encoding/json/v2` (atau `encoding/json`) ke *typed struct* per aksi — dilarang memakai `map[string]any` tanpa pengecekan tipe.

2. **Pemetaan Error Terstruktur:** Tangkap error spesifik `pdfcpu` (misalnya PDF terenkripsi saat input tanpa sandi, atau sandi salah) lalu petakan ke `ErrorCode` baku (`PASSWORD_REQUIRED`, `WRONG_PASSWORD`) agar UI langsung menampilkan modal input sandi, bukan pesan stack trace mentah.

3. **Konfigurasi Stateless Wajib:** Buat helper tunggal `newStatelessConfig()` di `wasm/pkg/pdfbridge/config.go` yang **wajib** dipanggil di awal setiap handler:

   ```
   func newStatelessConfig() (*model.Configuration, error) {
       return api.LoadConfiguration(api.ConfigurationOptions{
           Mode: api.ConfigurationModeStateless,
       })
   }
   
   ```

4. **Descriptor Watermark & Page Numbering Aman:**

   * Hanya izinkan daftar font inti PDF (*whitelist*): `Helvetica`, `Helvetica-Bold`, `Times-Roman`, `Times-Bold`, `Courier`, `Courier-Bold`.

   * Sanitasi string *descriptor* (posisi `tl|tc|tr|l|c|r|bl|bc|br`, rotasi $-180 \le \theta \le 180$, opasitas $0.05 \le \alpha \le 1.0$) sebelum dikirim ke `api.TextWatermark`.

## 6. Kebijakan Header Keamanan & Caching (`public/_headers`)

Pastikan `public/_headers` di Cloudflare Workers Static Assets mengizinkan Web Worker lokal (`pdf.worker.min.mjs` dan `pdf-worker.js`) sekaligus memblokir seluruh koneksi jaringan keluar:

```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' blob: data:; frame-src 'self' blob:; object-src 'none'; base-uri 'self';
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer

/wasm/*.wasm
  Content-Type: application/wasm
  Cache-Control: public, max-age=31536000, immutable
  Cross-Origin-Resource-Policy: same-origin

/pdfjs/*
  Cache-Control: public, max-age=31536000, immutable

```

> **Catatan CSP Penting:** `'wasm-unsafe-eval'` wajib ada di `script-src` agar `WebAssembly.instantiateStreaming` dapat mengeksekusi `pdf-core.wasm` tanpa membuka `unsafe-eval` untuk JavaScript biasa. `frame-src 'self' blob:` digunakan khusus oleh *sandboxed print iframe* pada tool **#35 Markdown to PDF**.

## 7. Struktur Direktori Kategori 2 (Siap Eksekusi AI Agent)

```
project-root/
├── wasm/
│   ├── go.mod                             # go 1.27 + github.com/pdfcpu/pdfcpu v0.16.4
│   ├── pkg/
│   │   └── pdfbridge/
│   │       ├── config.go                  # newStatelessConfig() + error code mapper
│   │       ├── ziputil.go                 # In-memory archive/zip packager
│   │       └── handlers_test.go           # WAJIB: Unit test Go (native) untuk 12 handler
│   └── tools/
│       └── pdf-core/
│           ├── main.go                    # syscall/js entrypoint & dispatcher
│           ├── ops_organize.go            # Merge, Split, Rotate/Reorder, Delete, ImagesToPDF
│           ├── ops_optimize.go            # Optimize + ProgressObserver
│           ├── ops_security.go            # Encrypt (AES-256 + OwnerPW guard), Decrypt
│           ├── ops_branding.go            # Watermark (Text/Image) & Page Numbering (%p/%P)
│           └── ops_inspect.go             # Metadata Read/Write & ExtractImagesRaw
├── scripts/
│   ├── build-wasm.mjs                     # Build pdf-core.wasm + cek batas < 20 MiB + manifest
│   └── prepare-pdfjs.mjs                  # Copy pdf.worker.min.mjs, cmaps/, standard_fonts/
├── src/
│   ├── workers/
│   │   └── pdf-worker.ts                  # Dedicated FIFO Web Worker (wasm_exec_go.js)
│   ├── lib/
│   │   └── pdf-pipeline/
│   │       ├── types.ts                   # Kontrak PdfJobRequest / PdfJobResponse
│   │       ├── client.ts                  # Promise wrapper + lazy-load + abort
│   │       ├── pdfjs-renderer.ts          # Wrapper pdfjs-dist 6.5.438 (render & getTextContent)
│   │       └── markdown-print.ts          # marked 18.4.0 + dompurify >=3.5.0 + print iframe
│   └── components/
│       └── pdf/
│           ├── PdfPageGrid.tsx            # Komponen thumbnail bersama (#22, #24, #25, #27)
│           └── PdfPasswordPrompt.tsx      # Modal sandi otomatis saat error PASSWORD_REQUIRED
└── public/
    ├── _headers
    ├── wasm/                              # Output build (gitignored)
    └── pdfjs/                             # Output prepare-pdfjs.mjs (gitignored)

```

## 8. Strategi Pengujian Otomatis (Wajib Lolos Sebelum Selesai)

AI coding agent **tidak boleh menandai tugas selesai** sebelum 3 lapisan verifikasi berikut lulus:

1. **Go Unit Tests Native (`go test ./wasm/...`):**

   * Karena seluruh logika PDF berada di paket `pdfbridge` berbasis `io.ReadSeeker`/`io.Writer` (terpisah dari `syscall/js`), semua 12 operasi Go **wajib diuji secara native** memakai *fixture* PDF kecil yang dihasilkan secara terprogram:

     * Merge 2 PDF $\rightarrow$ `PageCount == 2`.

     * Split 3 halaman $\rightarrow$ menghasilkan 3 PDF valid dalam ZIP.

     * Rotate $90^\circ$ & Reorder `[3, 1, 2]` $\rightarrow$ validasi dimensi & jumlah halaman.

     * Delete 1 dari 3 halaman $\rightarrow$ `PageCount == 2`; hapus semua halaman $\rightarrow$ mengembalikan `ALL_PAGES_DELETED`.

     * Encrypt AES-256 (dengan hanya `UserPW` diisi user) $\rightarrow$ `ReadAndValidate` tanpa sandi gagal, lalu `Decrypt` dengan sandi berhasil.

     * Metadata Write (`Title`, `Author`, + custom property) $\rightarrow$ dibaca ulang via `PDFInfo` cocok 100%.

     * Page Numbering `"%p / %P"` & Watermark teks $\rightarrow$ `HasWatermarks == true`.

2. **Build & Size Gate (`npm run build`):**

   * `GOOS=js GOARCH=wasm go build` berhasil tanpa warning/error.

   * Ukuran `pdf-core.<hash>.wasm` terkonfirmasi $< 20\text{ MiB}$.

   * `public/pdfjs/pdf.worker.min.mjs` tersedia dan cocok versinya dengan `pdfjs-dist` di `package.json`.

3. **Browser Smoke Test (DevTools Network Audit):**

   * Buka setiap alat PDF, unggah file lokal, pastikan tab **Network** menunjukkan **0 request ke domain eksternal** dan tidak ada pelanggaran CSP di Console.

## 9. Urutan Eksekusi 3 Sprint untuk AI Agent

1. **Sprint PDF-1 (Core Pipeline & 4 Alat Trafik Tertinggi):**
   Setup `wasm/go.mod` (`pdfcpu v0.16.4`), `newStatelessConfig()`, `pdf-worker.ts`, `prepare-pdfjs.mjs`, dan implementasikan **#21 Merge PDF**, **#22 Split PDF**, **#23 Compress PDF (Lossless + Strong)**, **#26 Images to PDF**.

2. **Sprint PDF-2 (Visual Page Grid & Render/Extract):**
   Bangun komponen bersama `PdfPageGrid` (`pdfjs-dist 6.5.438`), lalu implementasikan **#24 Rotate & Reorder**, **#25 Delete Pages**, **#27 PDF to PNG/JPG**, **#33 Extract Text**, **#34 Extract Embedded Images**.

3. **Sprint PDF-3 (Security, Branding, Metadata & Markdown):**
   Implementasikan **#28 Watermark**, **#29 Page Numbering**, **#30 Protect PDF**, **#31 Unlock PDF**, **#32 Metadata Viewer & Editor**, dan **#35 Markdown to PDF** (`marked 18.4.0` + `dompurify >= 3.5.0`).