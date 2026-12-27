# WebMCP + katalog skema agent — Fase 0–1 (2026-12-24)

Sumber riset: `~/workspace/research_notes/webmcp-20261224/report.md`.
Keputusan Aris: mulai Fase 0. Delta tercatat mengikuti rekomendasi laporan:
file base64 berplafon + ringkasan (belum diekspos), Lab tanpa solver,
kripto berrahasia/kamera/perangkat tidak diekspos.

## Yang dibangun

- **Fase 0 — katalog skema agent.** `public/agent-tools.json` +
  `public/en/agent-tools.json` dibangkitkan `scripts/generate-agent-catalog.mjs`
  dari registry yang sama dengan sitemap/llms: 388 tool, 16 pilot skema
  presisi, 268 katalog-saja (skema per kelas, belum callable), 104 tidak
  diekspos. llms.txt ID+EN menunjuk katalog. Ini bukan MCP server.
- **Fase 1 — adapter + pilot.** `src/lib/webmcp-adapter.ts` satu-satunya
  yang menyentuh API browser: deteksi `window.toolManager` (draf baru)
  lalu `document.modelContext` (Chrome origin trial), diam bila tidak ada.
  16 tool teks/formulir murni terdaftar hanya di halamannya sendiri,
  sesudah idle, hasil tampil di panel halaman (shared context).
  Permissions-Policy eksplisit `tools=(self)`; CSP/COOP tidak dilonggarkan.
- Gerbang pilot lokal terbukti: Chromium 159 `--enable-features=WebMCP`,
  halaman json-format mendaftarkan `format_json`, `getTools()` menemukannya,
  `executeTool` mengembalikan hasil dan panel tampil.

## Berhenti sebelum gelombang (Fase 2)

Gelombang teks/formulir/file menunggu dua bukti yang belum ada:
eksekusi oleh agent nyata (ChatGPT Desktop/Opera) dan token origin trial
Chrome/Edge. Pendaftaran origin trial adalah langkah Aris dengan akun
Google/Microsoft-nya — token nanti masuk header `Origin-Trial` di
`public/_headers`. Tanpa token, WebMCP Chrome hanya jalan untuk
pengunjung berflag; katalog Fase 0 tetap berguna untuk semua agent.

## Batas yang dijaga tes

Nama aksi ≤30 karakter, deskripsi ≤500, parameter ≤150, output ≤1,5 ribu
karakter, input teks ≤20 ribu karakter, file kelak ≤1 MB ter-decode
kembali ringkasan. Aksi consequential wajib konfirmasi UI kita sendiri.

## Token origin trial terpasang (2026-12-27)

Token WebMCP Chrome diterbitkan Aris dan terpasang sebagai header
`Origin-Trial` di blok `/*` `public/_headers` (semua halaman ID+EN).
Token publik terikat origin `https://arc.ai.id` (subdomain tercakup),
**kedaluwarsa 2027-05-25**, trial sampai Chrome 166. Renewal datang via
email Google ke Aris; token baru menggantikan baris yang sama. Trial
berakhir/API stabil → baris dicabut. Verifikasi sesudah deploy: header
ada di `/`, `/tools/arena-ai/`, `/en/tools/arena-ai/` dan DevTools
Origin Trials menunjukkan WebMCP Success di Chrome biasa tanpa flag.
UNVERIFIED sampai deploy + cek Chrome nyata Aris.
