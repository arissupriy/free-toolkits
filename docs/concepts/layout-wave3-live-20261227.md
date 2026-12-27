# Layout Wave 3 — Perangkat live + Simulasi (2026-12-27)

26 tool bertanda `layout: "perangkat"` (15) / `"simulasi"` (11) di
registry (daftar dinamis dari registry, bukan angka salinan konsep
2026-12-24 — kebetulan sama): perangkat = tes-speaker, typing-test,
tes-mouse, tes-keyboard, tes-gamepad, tes-webcam, tes-mic, tes-layar,
tes-reaksi, tes-refresh-rate, metronome-dtmf, qr-barcode-scanner,
screen-webcam-recorder, arah-kiblat, tanda-tangan; simulasi =
meme-generator, mockup-postingan, color-blindness-simulator,
spin-wheel, simulasi-kpr, dadu-koin-kartu, thread-splitter,
bracket-turnamen, acak-nama, truth-or-dare, tasbih-digital.
Total registry 390 tool; Wave 1 editor 41 dan Wave 2 batch 82 tetap.

Keluarga: tes perangkat PER (9: speaker/ketik/mouse/keyboard/
gamepad/webcam/mic/layar/reaksi/refresh — 10 dengan refresh),
kamera izin (tes-webcam, qr-barcode-scanner, screen-webcam-recorder),
sensor/kompas (arah-kiblat), audio live (metronome-dtmf), kanvas
sentuh (tanda-tangan), panggung acak kelas (spin-wheel, acak-nama,
dadu-koin-kartu, truth-or-dare, bracket-turnamen), simulasi
parameter (simulasi-kpr, color-blindness-simulator), kreator panggung
(meme-generator, mockup-postingan, thread-splitter), ritual ketuk
(tasbih-digital).

## Kerangka arketipe (ToolLayout, hanya halaman perangkat/simulasi)

- Header satu baris ID+EN: ikon, H1 judul SEO penuh terpotong
  visual, lencana privasi desktop, Bagikan, semat. Breadcrumb/chip/
  offline keluar dari jalur panggung (offline di bawah workspace).
- Workspace lebar mengisi viewport pertama; sidebar situs jadi rel
  ikon 72px di desktop agar panggung + panel hasil berdampingan.
- Panggung dominan: `*-panggung`/`*-arena`/`dkk-meja`/`cb-stage`/
  `swr-preview-wrap`/`tt-canvas-wrap` setinggi
  clamp(300px, 52dvh, 560px) desktop, clamp(260px, 46dvh, 460px)
  mobile. Video live maks 68dvh, canvas tidak meluber.
- Keadaan izin dirancang jujur: panel `*-awal` (belum diizinkan),
  `*-galat` (ditolak/gagal), `gp-menunggu` (menunggu perangkat)
  jadi panggung pertama setinggi clamp(220px, 38dvh, 380px),
  isi terpusat — tombol mulai izin adalah aksi primer pertama,
  bukan error mentah. Copy izin/pemulihan tetap milik komponen.
- Kontrol jempol: semua tombol workspace ≥44px, chip ≥44px,
  primer (`*-primer`/`*-primary`/btn-primary/med-primary/PUTAR/
  lingkaran tasbih) ≥52px, slider ≥44px, unduh ≥48px.
- Satu bar mobile: bottom nav situs mati di halaman Wave 3;
  pil keluar overlay tes-layar menempel safe-area (offset 92px
  bekas bottom nav dicabut khusus arketipe ini).
- Splash, share ganda, SEO di bawah workspace, satu H1,
  canonical/hreflang/JSON-LD tidak berubah (tes regresi
  tests/layout-wave3-live.test.mjs).

## Konsep per tool tetap milik komponennya

Shell memberi ruang dan urutan; pengalaman per tool tidak
diseragamkan: pratinjau kamera + readout fps, gelombang/meter mic,
keyboard visual menyala, arena reaksi, kompas kiblat, roda putar
proyektor, meja dadu/koin/kartu, kurva KPR hidup, lingkaran tasbih
ketuk — tetap seperti dirancang komponennya. Fungsi, izin
perangkat, dan privasi zero-upload tidak berubah sama sekali;
kamera/mikrofon/sensor hanya menyala atas klik eksplisit seperti
sebelumnya.

## UNVERIFIED

Perangkat nyata: kamera/mikrofon/sensor kompas/gamepad sungguhan,
izin ditolak di Safari/Firefox/iOS, sentuh + safe-area iPhone,
rasa panggung di ponsel lemah, LCP field sesudah milestone.
Screenshot headless hanya membuktikan keadaan tanpa izin.
