# AGENTS.md — free-toolkits

Aturan kerja untuk setiap AI coding agent di repo ini. Wajib, bukan saran.

## Aturan utama: pakai skills yang sudah terpasang

Setiap development (fitur, bugfix, refactor, review, deploy) WAJIB diawali
dengan memilih skill yang relevan dari ~/workspace/custom-skills/ dan mengikuti
workflow-nya. Jangan mengerjakan dari nol bila ada skill yang mengatur caranya.

Routing fase -> skill (dari using-agent-skills):

- Belum jelas mau apa -> interview-me / idea-refine
- Fitur/perubahan baru -> spec-driven-development
- Punya spek, perlu tugas -> planning-and-task-breakdown (output: tasks/plan.md + tasks/todo.md)
- Implementasi -> incremental-implementation (slice vertikal tipis, verifikasi tiap slice)
  - UI -> frontend-ui-engineering + impeccable (design production-grade)
  - Kontrak/interface -> api-and-interface-design
  - Klaim soal library/API -> source-driven-development (cek dokumentasi resmi dulu)
  - Keputusan non-trivial berisiko -> doubt-driven-development
- Tes -> test-driven-development; tes browser -> browser-testing-with-devtools
- Rusak/error -> debugging-and-error-recovery
- Review -> code-review-and-quality; terlalu kompleks -> code-simplification;
  keamanan -> security-and-hardening; performa -> performance-optimization;
  aksesibilitas -> accessibility-engineering
- Commit -> git-workflow-and-versioning; CI/CD -> ci-cd-and-automation
- Dokumentasi/keputusan -> documentation-and-adrs
- Deploy -> shipping-and-launch

Aturan pendamping:

- ponytail (selalu aktif sebagai sikap): solusi terkecil yang menyelesaikan
  masalah sepenuhnya. Tanpa abstraksi/fitur untuk nanti. Hapus > tambah.
  Jalankan ponytail-review / ponytail-audit berkala untuk menjaga kode tetap ramping.
- impeccable: setiap pekerjaan UI/frontend melewati standar impeccable
  (setup context, playbook per perintah, craft-floor sebelum edit UI).
- find-skills: bila kapabilitas belum ada, cari skill yang sudah ada dulu
  (skills.sh / npx skills find) sebelum membangun sendiri.
- GitMCP (connector custom.gitmcp): untuk membaca dokumentasi/kode repo GitHub
  eksternal yang belum dikenal, bukan menebak dari ingatan model.
- Skills adalah workflow: ikuti langkahnya berurutan, jangan lewati verifikasi.

## Commit per unit kerja (aturan Aris, 2026-12-05)

Setiap unit kerja yang selesai dan terverifikasi WAJIB di-commit lokal sebagai
satu commit rapi (pesan Bahasa Indonesia: ringkasan perubahan + verifikasi).
Jangan menumpuk banyak unit kerja dalam satu commit, dan jangan commit pekerjaan
yang belum terverifikasi. Push GitHub dan deploy tetap per milestone atas
persetujuan Aris — commit lokal bukan push.

## Definition of Done (setiap tugas)

- Build lolos: npm run build (termasuk build:wasm; cache wasm inkremental
  per modul — lihat docs/build-per-tool.md; gerbang milestone memakai
  `node scripts/build-wasm.mjs --force` sebelum build penuh)
- Perilaku terverifikasi dengan bukti (tes Node untuk wasm, wrangler dev untuk UI)
- Pekerjaan UI: audit overflow mobile lolos — `node tests/responsive-audit.mjs` (CDP, lebar 390px) menunjukkan 0 halaman meluber (scrollWidth ≤ lebar target); screenshot review wajib menyertakan lebar mobile, bukan desktop saja
- Guardrail ukuran: TinyGo < 500 KB per modul single / img-lite < 400 KB,
  Go standar < 5 MB / img-pro < 4 MB (sebelum Brotli); > 25 MiB = gagal keras
- Beranda & katalog tetap tanpa referensi .wasm / wasm_exec.js (lazy loading)
- tasks/todo.md dicentang hanya setelah verifikasi, docs diperbarui bila keputusan berubah

## Guardrail proyek (dari spek pendiri)

- Zero backend, output Astro 'static', zero-upload: semua proses tool di perangkat pengguna, tanpa akun (Game Nusantara dipisah ke repo sendiri 2026-12-15 atas perintah Aris; amendemen D-2 tidak berlaku lagi di repo ini). SATU pengecualian disetujui Aris 2026-12-27: mode battle online Arena AI memakai Worker khusus `arena-battle` (route `arc.ai.id/api/arena/*`, Durable Object per ruang) agar dua model di perangkat berbeda bisa bertemu — langkah, state kubus, nama model isian pengguna, dan waktu pertandingan dikirim ke server pertandingan, ruang dihapus sesudah pertandingan, tanpa akun/cookie/analytics/replay tersimpan. Single dan battle satu browser tetap sepenuhnya lokal. Pengecualian ini tidak boleh meluas ke tool lain tanpa keputusan Aris baru; copy privasi jujurnya di halaman Arena + privasi, rancangan di docs/arena-battle.md
- Semua eksekusi wasm di Web Worker, tidak di main thread
- Jangan campur wasm_exec.js Go standar dan TinyGo
- Hindari encoding/json dan fmt di tool TinyGo (membengkakkan wasm ~5x);
  tool Go standar boleh memakai encoding/json/v2

## Aturan editor-grade (Aris, 2026-12-17)

Tool yang berupa editor/studio (kanvas, layer, anotasi, grid data yang
diolah) WAJIB terasa seperti aplikasi editor asli, bukan form di main
content: stage/karya dominan di tengah, rail alat di kiri, inspector
properties kontekstual di kanan, panel layer/objek bila relevan, top bar
berisi aksi berkas + undo/redo + zoom + ekspor yang selalu terlihat,
status bar di bawah, dan opsi **fullscreen workspace** (Fullscreen API +
fallback expanded sepenuh viewport) karena editor hidup di lebar bacaan
halaman tool. Mobile: bottom tool bar + panel sebagai sheet, target
sentuh besar, aksi primer terjangkau jempol, gestur kanvas tetap jalan.
Sebelum membangun/mengubah permukaan editor, riset exemplar kelasnya
(Photopea/Figma/Xnapper/OpenRefine — lihat
docs/riset-ui-editor-20261217.md), adopsi/tolak pola dengan alasan, dan
buktikan dengan screenshot desktop + mobile + fullscreen sebagai
pengguna pertama. Shell bersama: src/components/ui/EditorChrome.astro.
