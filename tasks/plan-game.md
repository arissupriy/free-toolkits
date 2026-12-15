# Plan — Game Nusantara Gelombang Pertama (Fase-1: Spike → Shell/Save + Ular → Sync → Warung → Sisa)

Spek: docs/concepts/game-nusantara/fondasi.md + README.md + 10 spec
per game · Rencana + spike: docs/plans/19-game-nusantara.md ·
Todo: tasks/todo-game.md

Perintah Aris (2026-12-15): "Setujui rekomendasi semua spec, mulai
bangun: spike + shell/save + Ular percontohan". D-1 kode
sinkronisasi dulu (Google menyusul), D-2 amendemen terbatas
zero-backend (tool zero-upload selamanya; hanya save game
tersinkron yang naik), D-3..D-7 + semua rekomendasi per game apa
adanya. Basis terverifikasi programatik: 265 entri / 18 kategori /
sitemap 284 / build 285 (sitemap = entri + kategori + beranda;
build = sitemap + 404). Akhir percontohan 266/19/286/287; akhir
gelombang-1 275/19/295/296 (+ halaman akun bila dibangun, dihitung
ulang sprint-nya).

BAR KUALITAS BERDIRI (Aris, 2026-12-15, verbatim: "jika butuh
fisika, real time data dan lainnya harus support bisa, seluruh
assets harus dibuat terbaik, bukan asal jadi" + addendum aset 3D
prosedural + otonomi skill GitHub bermitigasi ketat — rincian
rencana 19): fisika/data real-time sungguhan (fixed-timestep
terpisah render, interpolasi, sim deterministik ber-seed, HUD
hidup, event/jam real-time tycoon; model tidak dipalsukan animasi
kalengan); aset terbaik per game (art direction vektor/canvas/3D
prosedural, bukan placeholder/template); screenshot gate
desktop+mobile mereview kualitas seni sebelum commit; Ular
percontohan = referensi kualitas kategori; konflik
budget-vs-kualitas dilaporkan berangka; vanilla tak mencapai bar
→ bukti profil frame + usulan engine lazy, bukan asal jadi.

Aturan mengikat semua sprint: local-first IndexedDB (login hanya
sync, tidak membuka konten); cloud blob ≤64 KB/game + ≤256
KB/akun, server tanpa logika game; gelombang-1 tanpa engine,
chunk JS ≤60 KB gzip terukur lazy per halaman game, beranda/
katalog nol chunk game; CSP utuh kecuali permukaan auth Turnstile
yang dinyatakan; klaim privasi kondisional per game.simpan;
sentuh ≥44px primer ≥52px terukur rendered, gestur beralternatif,
reduced-motion + muted terbaca; rules polos teruji Node (save
round-trip/migrasi/korupsi/settle jam palsu/seed); FAQ 5
tampil=schema, keywords=tags identik, pencarian posisi 0, nol
tautan mati, census dihitung ulang; commit lokal Indonesia per
unit, push/deploy + resource produksi per milestone kartu Aris,
header live diverifikasi sesudah deploy.

## Sprint

- **GAM-0 Spike + perencanaan** (docs saja): benchmark CPU lokal,
  cek read-only izin token D1/secrets/Turnstile, direktif CSP
  Turnstile docs resmi, desain perluasan deploy.py, putusan
  spike; artefak rencana 19 + plan/todo ini terhitung programatik.
- **GAM-1 Shell + save lokal**: shell fondasi §3 (layar/HUD,
  loop fixed-timestep, input aksi, audio sintesis, juice,
  kartu skor, fullscreen), save IndexedDB A/B + ekspor/impor
  kode §4, kategori/registry game + privasi kondisional + SW
  kecualikan /api/* + amendemen AGENTS.md D-2. Tanpa game,
  aritmetika tetap 265/18 (hub kategori lahir bersama Ular).
- **GAM-2 Ular Klasik percontohan**: rules+Canvas, 3 mode,
  kontrol sentuh/keyboard, save/resume, kartu skor, SEO/registry;
  referensi kualitas kategori. Akhir 266/19/286/287 — milestone
  live pertama tanpa backend, atas kartu Aris.
- **GAM-3 Sync kode sinkronisasi**: prasyarat izin D1/resource +
  persetujuan milestone; Worker /api/* run_worker_first, D1,
  sesi cookie __Host-, konflik 409 dipilih pemain, ekspor/hapus
  akun, Turnstile endpoint sensitif + CSP permukaan auth,
  deploy.py diperluas; verifikasi header live + dua browser.
- **GAM-4 Warung Tycoon** (±4 sub-sprint): rules+simulasi
  ekonomi/settle cap ganda → panggung+loop → meta (harga/
  upgrade/rekrut/lokasi, skema prestige disiapkan) → polish/
  balancing; tycoon pembukti pola.
- **GAM-5..12 Sisa gelombang-1** pola terbukti, urutan dapat
  diarahkan ulang Aris: Toko Kelontong (margin dilebihkan
  dinyatakan, rokok dikecualikan permanen) → Juragan Rental
  (cap 60 hari-game, dengan sopir v1) → Juragan Kos (cap 9
  bulan-game, warisan, aturan ringkas) → Congklak (Cepat
  default, pratinjau menyala, papan vertikal) → Tebak Kata
  Harian (seed WIB, hunspell-id LGPL terkelola, epoch 1 Jan
  2027) → Balok Susun → Panjat Pinang (model pegangan/selip)
  → Adu Layangan (model gerusan benang, prototipe rasa gerbang
  pertama). Akhir 275/19/295/296.
- **Sesudah gelombang-1**: Google/passkey hanya bila adopsi
  membuktikan kebutuhan (spike CPU wajib); backlog 24 ide dipilih
  Aris sesudah gelombang-1 live terukur.

Catatan lingkungan: build ±23 menit satu sekali jalan (cek ps
dulu); astro build gerbang (astro check hang di VM ini);
toolchain PATH + GOTMPDIR pola existing; scratch di workspace,
bukan /tmp untuk yang dibutuhkan kemudian.
