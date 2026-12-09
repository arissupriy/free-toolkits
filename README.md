# free-toolkits

Platform utilitas web 100% client-side (zero-upload). Semua pemrosesan file, teks,
gambar, PDF, dan kriptografi berjalan di perangkat pengguna lewat Go / TinyGo
yang dikompilasi ke WebAssembly dan dijalankan di Web Worker.

**Situs live: [https://arc.ai.id](https://arc.ai.id)**

## Stack

- Astro 7.4+ (output: 'static') + TypeScript strict + Tailwind CSS 4
- Go 1.27 standar & TinyGo 0.45.0 -> WebAssembly
- Node.js >= 22.12.0
- Cloudflare Workers Static Assets (Wrangler)

## Perintah

```bash
npm install
npm run build:wasm   # kompilasi semua wasm/tools/* ke public/wasm/
npm run build        # build:wasm + astro build -> dist/
npm run preview      # wrangler dev (preview lokal dari dist/)
npm run deploy       # build + wrangler deploy
```

Toolchain Go/TinyGo dicari di PATH, atau di ~/.local/toolchains/{go,tinygo}/bin
(override dengan env GO_BIN / TINYGO_BIN).

## Menambah tool baru

1. Buat `wasm/tools/<slug>/main.go` yang memakai `wasm/pkg/bridge` dan
   `wasm/tools/<slug>/tool.json` berisi `{"compiler": "tinygo"}` atau `{"compiler": "go"}`.
2. Daftarkan metadata di `src/content/tools/<slug>.json`.
3. Buat komponen UI di `src/components/tools/` dan petakan di `src/pages/tools/[slug].astro`.
4. Kontrak standar: `wasmRun(inputBytes, optionsJson)` ->
   `{ ok, data?: Uint8Array, mimeType?, error? }`.

## Guardrails

- Zero backend: tidak ada API server / database / SSR untuk data pengguna.
- Setiap .wasm wajib jauh di bawah 25 MiB (target TinyGo < 500 KB, Go standar < 5 MB sebelum Brotli).
- Semua eksekusi .wasm di Web Worker, bukan main thread.
- Beranda & katalog tidak memuat .wasm / wasm_exec.js. Modul hanya diunduh saat tool dipakai.
- Jangan campur wasm_exec.js Go standar dan TinyGo.

Catatan ukuran TinyGo: hindari `encoding/json` dan `fmt` di tool TinyGo.
Keduanya menarik reflect dan membengkakkan .wasm SHA-256 dari 208 KB menjadi
>1 MB. Baca opsi sederhana langsung dari string JSON, dan gunakan
`errors`/`strings`/`strconv` seperlunya. Tool Go standar tidak sepeka ini.

## Tools saat ini

- File SHA-256 Hasher (TinyGo, 208 KB wasm) — `wasm/tools/sha256-hash/`
- JSON Formatter (Go 1.27 standar + encoding/json/v2, 4,2 MB wasm) — `wasm/tools/json-format/`

Catatan ukuran Go standar: PDF Merge memakai pdfcpu (v0.16.4) menghasilkan
.wasm 7,6 MB, melewati target < 5 MB, jadi belum dipakai. Opsi berikutnya:
cari library PDF yang lebih ringan, tulis merger PDF minimal sendiri, atau
terima ukuran di atas target dengan catatan eksplisit.
