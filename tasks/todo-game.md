# Todo — Game Nusantara Gelombang Pertama (Fase-1)

Sumber konsep: docs/concepts/game-nusantara/ (fondasi + 10 spec) ·
Rencana + spike: docs/plans/19-game-nusantara.md · Plan:
tasks/plan-game.md

Perintah Aris "Setujui rekomendasi semua spec, mulai bangun:
spike + shell/save + Ular percontohan" (2026-12-15). D-1 kode
sinkronisasi dulu, D-2 amendemen terbatas zero-backend, D-3..D-7
+ rekomendasi per game apa adanya. Bar kualitas berdiri Aris:
fisika/data real-time sungguhan, aset terbaik bukan asal jadi
(termasuk 3D prosedural bila perlu), Ular = referensi kualitas,
screenshot gate mereview kualitas seni desktop+mobile, konflik
budget-vs-kualitas dilaporkan berangka; otonomi skill GitHub
bermitigasi ketat (pin commit, lisensi, baca SKILL.md utuh, teks
saja, nol eksekusi clone, tolak eksfiltrasi/berbayar/API-key,
lapor per fase, kegunaan konkret saja). Basis 265/18/284/285 →
percontohan 266/19/286/287 → gelombang-1 275/19/295/296.

Total: **47 item** (GAM-0: 7 · GAM-1: 12 · GAM-2: 7 · GAM-3: 8 · GAM-4: 4 · GAM-5..12: 9 — dihitung programatik,
header = hitungan aktual). Item dicentang hanya sesudah
verifikasi sprint pemiliknya.

## GAM-0 — Spike + perencanaan (2026-12-15)
- [x] Delta persetujuan tercatat: fondasi §12 + README status fase-1 build, bar kualitas + addendum 3D/otonomi skill (commit docs tersendiri)
- [x] Artefak perencanaan: docs/plans/19-game-nusantara.md + tasks/plan-game.md + tasks/todo-game.md, aritmetika dihitung programatik dari registry/sitemap/dist, jumlah checkbox header = hitungan ter-assert
- [x] Spike CPU 10 ms: benchmark lokal Node operasi kandidat (SHA-256 kode ≥128-bit, HMAC sesi, JSON 64 KB, gzip 64 KB) berangka + analisis docs resmi apa yang dihitung CPU; sisa UNVERIFIED dinyatakan
- [x] Spike izin token read-only: verify token, list D1, list secrets, settings binding, list widget Turnstile via cf.py — tanpa pembuatan/mutasi resource
- [x] Spike CSP Turnstile dari docs resmi Cloudflare (direktif script/frame/connect + tanggal akses) + dampak ke CSP ketat kita
- [x] Desain perluasan deploy.py (bundle API + binding D1 + secrets) tanpa merusak deploy statis existing + risiko — rencana saja
- [x] Putusan spike: ada asumsi fondasi yang gugur atau tidak; bila gugur, berhenti-melapor + alternatif setia terdekat

## GAM-1 — Shell + save lokal (tanpa cloud, tanpa game)
- [x] Amendemen guardrail AGENTS.md repo sesuai D-2 + klaim privasi kondisional per game.simpan (badge/footer/llms/intro) — tool tetap "0 KB diunggah"
- [x] Registry objek game + kategori ke-19 game-nusantara (gradien #991b1b → #b45309 audit dua arah) siap tanpa halaman kosong terindeks; aritmetika tetap 265/18 terverifikasi
- [x] Shell: stack layar/fokus, safe-area, HUD event-driven hidup, string table Indonesia, token sentuh ≥44/≥52px terukur rendered
- [x] Loop fixed-timestep terpisah render + interpolasi + pause tab tersembunyi + cap DPR + budget frame p95/p99 terukur; sim deterministik ber-seed teruji
- [x] Input aksi bernama (sentuh/keyboard/mouse/gamepad binding data), buffer aksi, alternatif non-gesture tiap gesture
- [x] Audio bus WebAudio + SFX sintesis berkualitas (variasi pitch/volume, ducking, mute sejati, gesture-resume Safari) + setting persisten
- [x] Juice tier + trauma shake/hit-stop satu pemilik time-scale, reduced-motion/reduce-shake/flash, outcome terbaca muted+reduced
- [x] Save IndexedDB dua slot A/B + pointer satu transaksi, load defensif (tolak versi lebih baru, migrasi berantai + fixture, validasi), fallback private-mode berpesan Indonesia
- [x] Ekspor/impor kode cadangan GN1. gzip+base64url+checksum, round-trip + korupsi teruji; persist() sesudah progres bermakna
- [x] Kartu skor PNG 1200×630 terparameterkan + ekspor/salin/WhatsApp; riwayat lokal maks 20 terpisah dari save
- [x] Service worker kecualikan /api/* + path auth total, CACHE_VERSION naik; tes regresi offline sesudah kunjungan pertama
- [x] Gerbang GAM-1: unit shell/save hijau, chunk shell terukur, screenshot harness desktop+mobile direview mata, census 855, nol chunk game beranda/katalog; commit lokal Indonesia

Catatan direktif Aris 2026-12-15 (addendum 3): maksimalkan tools
crafting generasi baru terutama Rust-crafted (pola Forma) untuk
pipeline 3D/gambar/audio/codegen/testing/aset, dengan mitigasi
ketat (pin, lisensi, checksum/build dari source, tanpa
curl-pipe-shell, instal durabel, bukti end-to-end, lapor) dan
hanya bila ada kebutuhan konkret — GAM-1 tidak membutuhkan tool
baru (esbuild existing cukup untuk harness), jadi tidak ada
instalasi di sprint ini.

## GAM-2 — Ular Klasik percontohan (referensi kualitas kategori)
- [x] Rules polos teruji: gerak/makan/tumbuh/kecepatan, 3 mode (Klasik/Rintangan/Kecepatan), flood-fill rintangan, spawn adil, determinisme seed
- [x] Art direction terbaik: papan/ular sawah/buah tropis vektor-canvas khas (bukan placeholder), palet dipertimbangkan, glyph ular S buatan sendiri audit gradien dua arah
- [x] Gerak mulus interpolasi antar-tick, juice makan/mati (tier, partikel pool), SFX sintesis makan/mati/UI, HUD skor/terbaik hidup
- [x] Kontrol swipe + D-pad ≥56px setara penuh + keyboard, papan+D-pad muat 360×640 tanpa scroll, safe-area, touch-action none
- [x] Save/resume + skor terbaik per mode + kartu skor; pause/resume tanpa lompat simulasi
- [x] Registry/SEO spec ular-klasik (seoTitle/H1/meta, keywords=tags, FAQ 5), hub kategori game-nusantara lahir, CROSS_LINKS tanpa tautan mati
- [x] Gerbang GAM-2: tes hijau, chunk ≤60 KB gzip terukur (konflik budget-vs-kualitas dilaporkan berangka bila ada), screenshot desktop+mobile kualitas seni direview, sentuh terukur, census 861, aritmetika 266/19/286/287, pencarian posisi 0; commit lokal — milestone live tanpa backend atas kartu Aris

## GAM-3 — Sync kode sinkronisasi (prasyarat izin/resource + kartu Aris)
- [x] Prasyarat Aris: izin D1 token diperluas (token full-control baru di Vault, D1 list terbaca 2026-12-15) — database BELUM dibuat, persetujuan milestone resource produksi tetap gerbang di bawah
- [ ] deploy.py diperluas sesuai desain spike (bundle API, binding D1, secrets via API terpisah) + tes deploy statis tidak regresi — KODE+TES SELESAI LOKAL (dry-run 5/5); sisa: header live terverifikasi di milestone
- [ ] Worker /api/* run_worker_first + ASSETS, respons no-store/nosniff — SELESAI LOKAL (wrangler dev workerd+D1 lokal + benchmark in-process PUT 64 KB avg 0,71 ms); sisa: CPU per endpoint di Worker free sungguhan (menutup UNVERIFIED spike) di milestone
- [x] D1 users/identities/sessions/saves (+pair_codes/rate_limits delta) + kode sinkronisasi 160-bit hash HMAC+pepper, pairing sekali pakai TTL 10 menit klaim atomik, sesi cookie __Host- HttpOnly, CSRF Origin/Sec-Fetch-Site + header klien
- [x] Sync blob ≤64 KB/game + ≤256 KB/akun divalidasi server, debounce anggaran ≤6 request otomatis/sesi, antrean offline persisten, konflik 409 dipilih pemain (tanpa timpa diam-diam, termasuk ganti akun/progres pra-sync)
- [ ] Turnstile hanya create/pair/redeem + CSP permukaan auth sesuai spike, rate limit aplikasi, respons anti-enumerasi — SELESAI LOKAL (CSP ter-scope /akun/ + game cloud-opsional ter-assert); sisa: widget nyata + CSP halaman lain utuh terbukti header live di milestone
- [x] Ekspor data + hapus akun berjenjang (satu save/semua save/akun re-autentikasi) + copy retensi 90 hari/Time Travel 7 hari jujur; halaman /akun/ aritmetika 266/19/287/288 census 864
- [ ] Gerbang GAM-3: uji dua browser LOKAL lulus (pair, sync, konflik, offline-antre, hapus — smoke CDP 15/15); sisa milestone atas kartu Aris: buat D1 free-toolkits-game + migrasi, widget Turnstile, secrets SYNC_PEPPER/TURNSTILE_SECRET, deploy Worker free-toolkits, header live + CPU/kuota teramati (runbook worker/README.md)

## GAM-4 — Warung Tycoon (tycoon pembukti pola, ±4 sub-sprint)
- [x] Rules+simulasi ekonomi/pelanggan/event/settle offline cap ganda (8 jam @50% + ≤3× laba harian) teruji seeded; skema save prestige disiapkan, UI prestige menyusul — sub-sprint 1 selesai lokal (warung-rules.ts + warung-save.ts, tes GAM-4 20/20; deviasi terukur dicatat di kepala warung-rules.ts: λ spec dikalibrasi ke target pelanggan, 30 nama menu dipertahankan, cap 8 jam tidak pernah mengikat hasil pada rate spec, tahap 2 hari 19–22 tanpa jeda offline vs 12–16 dengan jeda)
- [x] Panggung etalase/antrean/masak/sajikan + HUD real-time + laporan hari, art direction warung khas terbaik, screenshot gate pertama — sub-sprint 2 selesai lokal (warung-art/audio/main + registry 267/19/288/289, chunk 30.989 B gzip, smoke CDP lulus: pelanggan pertama ≤6,1 dtk, inti 360×640 613–625 px dengan antrean, census 289/0 meluber, screenshot ~/workspace/design-screenshots/game-gam4/; meta harga/upgrade/rekrut/lokasi + sambutan offline + kartu skor + musik = sub-sprint 3)
- [x] Meta harga/upgrade/rekrut/lokasi/target + sambutan offline dinyatakan terbuka + kartu skor; nama warung teks bebas lokal + filter kartu; musik ditunda SFX saja — sub-sprint 3 selesai lokal (warung-meta.ts murni + panel Kelola Warung 5 tab, sambutan settle cap ganda ber-rincian cap pengikat, kartu 1200×630 pola shell nama tersaring hanya di kartu, chunk 38.327 B gzip, smoke CDP diperluas lulus: atur harga/beli upgrade/rekrut/kartu/sambutan simulasi tanpa dobel sesudah reload, census 289/0, screenshot ~/workspace/design-screenshots/game-gam4/ 20 berkas; belanja kas hanya pagi/sesudah laporan agar kas hari berjalan utuh, harga tengah hari berlaku besok; UI prestige tetap menyusul)
- [x] Polish/balancing playtest + gerbang penuh (tes, census, pencarian, chunk, sentuh, reduced-motion/muted); commit per sub-sprint — sub-sprint 4 selesai lokal (unit 11–14: playtest 4 kebijakan kasual/optimizer/harga-mahal/idle-berat multi-seed menemukan harga 1,8× dominan + laba tahap 4 negatif waste prep, dituning hanya parameter kalibrasi simulasi tanpa mengubah angka spec; hari-1 kasual Rp181–249 rb, tahap 2 hari 25–29 kasual/13–19 idle/10–13 terarah, prestige siap hari ±160 = 10,7 jam @×1 / 5,4 jam @×2 sejak hari 3; polish menu pagi pilihan + chip ×2 + onboarding + pinjaman/seadanya + Esc-jeda + nama warung ditanggalkan dari blob sync; sync dua perangkat vs Worker asli+D1 mock blob 693 byte; gerbang build penuh EXIT 0 289 halaman, aritmetika 267/19/sitemap 288/build 289, tes game 108/108 + discovery/sitemap/search/csp 42/42, chunk warung 39.997 B gzip, census 289/0 meluber, pencarian posisi-0 palet+wasm, CSP auth tepat 3 blok, smoke CDP diperluas lulus (pelanggan pertama ≤6,1 dtk, keyboard/reduced-motion/muted/frame throttle p50 16,7 p95 66,7 ms headless, inti 360×640 613 px, sentuh ≥44/primer ≥52, offline SW, nol error konsol), screenshot desktop+mobile 22 berkas ~/workspace/design-screenshots/game-gam4/ direview mata; GAM-4 SELESAI lokal, milestone push+deploy menunggu kartu Aris)

## GAM-5..12 — Sisa gelombang-1 (pola terbukti, urutan dapat diarahkan ulang)
- [ ] Toko Kelontong: rak/kulakan/bon kampung tanpa bunga, margin dilebihkan dinyatakan terbuka, rokok dikecualikan permanen, cap offline ganda
- [ ] Juragan Rental: garasi/order, segmen dengan sopir v1, cap offline 60 hari-game @50%, cabang dulu prestige menyusul, ambience default mati
- [ ] Juragan Kos: denah/pelamar, mulai bangunan warisan 4 kamar, aturan ringkas jam malam+tamu, cap offline 9 bulan-game @50%
- [ ] Congklak: rules vektor + AI turnamen tuning, default Mode Cepat, pratinjau jalur tabur menyala, papan mobile vertikal, pass-and-play
- [ ] Tebak Kata Harian: seed tanggal WIB epoch 1 Jan 2027, jawaban kurasi tangan + tebakan hunspell-id LGPL terkelola (dataset terpisah+notice+source), arsip, statistik gabung v1
- [ ] Balok Susun: rules rotasi/kantong/skor vektor, antrean Berikutnya 3, Ultra 2 menit, tanpa tendangan kaya/bonus-T v1, SFX saja
- [ ] Panjat Pinang: model pegangan/selip sungguhan (bukan animasi kalengan), tap Kiri/Kanan + Mode Santai satu tombol v1, 8 tiang liga
- [ ] Adu Layangan: prototipe rasa tarik-ulur gerbang pertama, model angin/gerusan benang sungguhan, best-of-3 baku, liga 8 lawan, berdua menyusul
- [ ] Gerbang tiap game: bar kualitas + fisika/model + aset terbaik + splash khas game + fullscreen/orientasi deklarasi registry (aturan Aris 2026-12-15, fondasi §3.1) + screenshot seni desktop+mobile splash+panggung + tes/census/pencarian/chunk/sentuh; akhir gelombang-1 275/19/295/296 terverifikasi programatik
