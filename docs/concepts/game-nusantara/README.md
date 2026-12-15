# Game Nusantara — Indeks Konsep

Perintah Aris (15 Desember 2026): *"Deep fondasi dulu (shell, save,
login/sync), lalu deep per game gelombang pertama."* Visi Aris: kumpulan game
tentang kehidupan di Nusantara — simulator bisnis/rental/kos/warung, game
tradisional, dan arcade/puzzle klasik. Syarat penyimpanan dari Aris: storage +
login pengguna **tidak wajib**; offline penuh tanpa login; login hanya untuk
gonta-ganti browser/perangkat; mekanismenya harus menjaga free tier tidak
bengkak.

Status: **fase-1 build** — Aris menyetujui semua rekomendasi semua spec
15 Desember 2026 dan memerintahkan mulai bangun (spike + shell/save +
Ular percontohan). Rencana: `docs/plans/19-game-nusantara.md` ·
`tasks/plan-game.md` · `tasks/todo-game.md`. Belum ada game dibangun,
akun/layanan eksternal dibuat, atau push/deploy; live tetap
265 tool / 18 kategori.

## Dokumen

| Dokumen | Isi | Status |
|---|---|---|
| [fondasi.md](fondasi.md) | Shell game bersama, format save, login/sinkronisasi opsional, model biaya free tier, arsitektur kategori/registry/SEO, privasi, rencana fase, keputusan pemilik | **Disetujui Aris 15 Des 2026** (D-1 kode sinkronisasi dulu, D-2 amendemen terbatas, D-3..D-7 sesuai rekomendasi) |
| `<slug>.md` per game | Deep per game gelombang pertama: mekanik, loop, ekonomi/balancing, save, UX, SEO | **Disetujui Aris 15 Des 2026** (semua rekomendasi per game apa adanya) |

## Gelombang pertama (10 game, disetujui Aris)

| # | Game | Slug | Lapis | Spec |
|---|---|---|---|---|
| 1 | Warung Tycoon | `warung-tycoon` | Simulator/tycoon | [warung-tycoon.md](warung-tycoon.md) |
| 2 | Juragan Rental | `juragan-rental` | Simulator/tycoon | [juragan-rental.md](juragan-rental.md) |
| 3 | Juragan Kos | `juragan-kos` | Simulator/tycoon | [juragan-kos.md](juragan-kos.md) |
| 4 | Toko Kelontong | `toko-kelontong` | Simulator/tycoon | [toko-kelontong.md](toko-kelontong.md) |
| 5 | Congklak | `congklak` | Tradisional | [congklak.md](congklak.md) |
| 6 | Panjat Pinang | `panjat-pinang` | Tradisional/kasual | [panjat-pinang.md](panjat-pinang.md) |
| 7 | Adu Layangan | `adu-layangan` | Tradisional/kasual | [adu-layangan.md](adu-layangan.md) |
| 8 | Tebak Kata Harian | `tebak-kata-harian` | Kata/harian | [tebak-kata-harian.md](tebak-kata-harian.md) |
| 9 | Ular Klasik | `ular-klasik` | Arcade | [ular-klasik.md](ular-klasik.md) |
| 10 | Balok Susun | `balok-susun` | Arcade/puzzle | [balok-susun.md](balok-susun.md) |

Kesepuluh slug diaudit bebas tabrakan terhadap registry 265 entri pada
deep masing-masing game (grep `src/` nol hasil).

Catatan lintas-game (**disetujui Aris 15 Des 2026**, detail di spec
terkait + fondasi §12 delta persetujuan 2): cap progres offline tycoon
dinyatakan dalam **waktu-game** (Rental 60 hari-game, Kos 9 bulan-game,
Warung/Kelontong cap ganda 8 jam @50% + ≤3× laba harian) karena cap
fondasi 8 jam nyata tidak sebanding antar skala waktu game; prestige
menyusul sesudah cabang (skema save disiapkan sejak sekarang);
wordlist Tebak Kata = jawaban kurasi tangan sendiri + daftar tebakan
turunan hunspell-id (LGPL, managed copyleft) — KBBI tidak dipakai bulk
karena lisensinya tidak terbuka; margin Kelontong dilebihkan +
dinyatakan terbuka dan rokok dikecualikan permanen; Congklak default
Mode Cepat + pratinjau menyala + papan mobile vertikal.

## Backlog ide (24 ide disetujui Aris, "semua ide bagus")

Simulator/tycoon: Warung Tycoon, Juragan Rental, Juragan Kos, Toko
Kelontong, Konter Pulsa & PPOB, Bengkel Motor, Kafe Kekinian, Tambak &
Kebun, Ekspedisi Kampung, Angkot Juragan.

Kehidupan & tradisional: Congklak, Panjat Pinang, Balap Karung & Lomba
17-an, Adu Layangan, Masak Rendang, Antar Paket/Ojek Kampung, Tebak Kota
Nusantara, Ular Tangga Nusantara.

Arcade & puzzle klasik: Ular Klasik, Balok Susun, 2048, Ranjau
(Minesweeper), Sudoku, Tebak Kata Harian.

Gelombang berikutnya dipilih dari backlog ini sesudah gelombang pertama
live dan terukur; urutan tidak dikunci dokumen ini.

## Aritmetika bila gelombang pertama dibangun

Basis live: 265 tool / 18 kategori / sitemap 284 loc / build 285 halaman.
Kategori baru ke-19 "Game Nusantara" (`game-nusantara`) + 10 game:

- **275 entri katalog / 19 kategori / sitemap 295 loc / build 296 halaman**
  (sitemap = entri + kategori + beranda; build = sitemap + 404).
- Halaman akun/sinkronisasi (bila dibangun sebagai rute statis tersendiri)
  menambah sitemap/build di luar angka itu dan dihitung pada sprint-nya.
- Akhir percontohan fase-1 (kategori + Ular Klasik saja): **266 entri /
  19 kategori / sitemap 286 loc / build 287 halaman** (266 + 19 + 1;
  +404) — dihitung ulang programatik di rencana 19.

## Prinsip yang mengikat semua deep game

1. **Local-first, login opsional.** Tanpa login: main + save + offline penuh.
   Login hanya menyinkronkan save antar browser/perangkat.
2. **Server tanpa logika game.** Cloud hanya menyimpan blob save kecil;
   outcome game selalu diputuskan di perangkat (tidak ada leaderboard/
   hadiah yang menuntut otoritas server di fondasi ini).
3. **Interaktif, rapi, animatif, sesuai game** (aturan Aris) + mobile UX
   sungguhan: target sentuh ≥44px, aksi utama ≥52px, alternatif
   non-gesture, reduced-motion dihormati.
4. **SEO friendly per game**, intent Bahasa Indonesia, label jujur
   ("simulator manajemen/tycoon", bukan simulator mengemudi).
5. **Nama aman merek dagang**: generik Indonesia, tanpa nama waralaba
   (Tetris/Pac-Man/Wordle/Monopoly dan sejenisnya dilarang).
6. **Tanpa judi**: tanpa uang asli, tanpa lootbox berbayar, tanpa mekanik
   gacha berbayar; acak di dalam game tidak pernah dijual.
7. **Bar kualitas Aris (15 Des 2026)**: *"jika butuh fisika, real time
   data dan lainnya harus support bisa, seluruh assets harus dibuat
   terbaik, bukan asal jadi"* — fisika/data real-time sungguhan bila
   spec menuntut model, aset terbaik per game (bukan placeholder,
   bukan tampilan template generik), Ular percontohan = referensi
   kualitas kategori; konflik budget-vs-kualitas dilaporkan dengan
   angka, tidak pernah diturunkan diam-diam. Addendum Aris
   15 Des 2026: aset 3D prosedural dalam kode bila game
   membutuhkannya (three.js lazy self-host, aman CSP), dan otonomi
   mencari/memasang skill GitHub yang relevan tanpa bertanya tiap
   kali dengan mitigasi ketat (pin commit, lisensi terverifikasi,
   baca SKILL.md utuh, teks saja, nol eksekusi dari clone, tolak
   eksfiltrasi/berbayar/API-key, laporkan di laporan fase; hanya
   kegunaan konkret, tidak menimbun).
