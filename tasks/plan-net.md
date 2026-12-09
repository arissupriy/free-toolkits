# Plan — Kategori 8: Jaringan, Sistem & DevOps (#113–#124)

Spek: docs/concepts/kategori-8/spec.md · Delta: docs/plans/08-network-systems-devops.md

Arsitektur (konsep §3, delta 08-05): **12/12 JS — TANPA modul
Wasm baru** (empat tebakan TinyGo master plan gugur oleh probe:
#113 299.299 B/75.216 B Brotli, #114 186.500 B/47.757 B,
#119 404.513 B/107.971 B, #122 1.344.682 B/334.378 B — vs
BigInt platform, Bowser 6.966 B Brotli, parser YAML JS
27.483 B Brotli). Mesin bersama: `src/lib/net-calc/` (parser +
aritmetika BigInt #113/#114), `src/lib/time-pipeline/` (epoch
#115 + Intl/overlap #116), `src/lib/devops-pipeline/` (mapping
Compose #122, loader dataset #118/#123, generator #124);
dataset statis dibekukan di `src/data/`; komponen bersama di
`src/components/network/`. Muatan lazy hanya Bowser (#119) dan
parser YAML (#122), masing-masing hanya di halamannya.

Aturan yang mengikat semua sprint: 100% client-side,
zero-upload, zero backend, **tanpa proxy dan tanpa pemeriksaan
jaringan live dalam bentuk apa pun** (Jebakan 19); input
pengguna TIDAK PERNAH disimpan (memori sesi saja —
delta 08-18); aritmetika alamat tidak pernah melewati Number
(Jebakan 6); satuan SI vs IEC tidak pernah dicampur
(Jebakan 11); kejujuran cakupan adalah fitur (field Compose
tak diterjemahkan dilaporkan, bukan hilang — Jebakan 4);
feature-detect, bukan asumsi (Temporal #116, delta 08-10);
**ATURAN PEMILIK 1** — setiap tool interaktif & animatif
sesuai fungsinya per konsep §2, bukan form (delta 08-14a);
**ATURAN PEMILIK 2** — mobile UX dirancang: area sentuh
≥44×44px, drag Pointer Events + `touch-action: none`,
alternatif non-drag wajib berfungsi, tanpa ketergantungan
hover, audit responsive 390px = 0 meluber termasuk keadaan
terisi adalah lantai (delta 08-14b); UI .astro + TS
(delta 08-02); CSP tanpa perubahan; beranda & katalog tetap
0-Wasm dan 0 chunk Bowser/YAML.

Basis hitungan (terverifikasi 8 Des 2026): registry 141 tool /
9 kategori, sitemap 151 loc (141 + 9 + 1, dibaca langsung dari
`public/sitemap.xml`), build 152 halaman (141 + 9 + beranda +
404). Target akhir kategori: **153 tool, sitemap 164 loc
(153 + 10 kategori + beranda), build 165 halaman**.

## Sprint NET-1 — Fondasi Jaringan/Sistem Bersama & #113 Subnet Calculator
Tujuan: mesin IP bersama (parser ketat + aritmetika BigInt)
dan primitif interaktif bersama hidup end-to-end dengan satu
tool pembukti — kalkulator prefix, tool paling visual di
kategori ini.

Fondasi (dependensi: tidak ada; semua task ini memblokir tool NET-1):
- `src/lib/net-calc/`: parser IPv4/IPv6 + aritmetika BigInt —
  kebijakan bentuk input **delta 08-13** (terima kanonis +
  `::`; tolak berpesan: oktet >255, prefix di luar rentang,
  zone ID, leading-zero oktet IPv4), mask/network/first/last/
  total sebagai BigInt sampai render, konvensi "usable hosts"
  berlabel (total−2 hanya IPv4 umum; /31 RFC 3021 dan /32
  dinyatakan), normalisasi host-address-di-dalam-prefix yang
  transparan. Terkunci uji vektor konsep §3.C.
- **Keputusan cabang embedded IPv4 (delta 08-13, menutup sisa
  U10):** buktikan representasi + tampilan `::ffff:192.0.2.1`
  tidak ambigu (keluarga tampil IPv6, nilai embedded tampil
  apa adanya) — bersih → diterima; tidak bersih → ditolak
  berpesan. Keputusan + buktinya dicatat sebagai adendum di
  docs/plans/08-network-systems-devops.md pada sprint ini.
- `src/lib/time-pipeline/` + `src/lib/devops-pipeline/`:
  kerangka modul (dibangun isinya per sprint yang membutuhkannya
  — NET-2/NET-3/NET-6), tanpa kode spekulatif.
- `src/components/network/` di atas pola komponen repo yang
  ada: bitmap bit (blok bit + ruler prefix seret), pola
  hasil-bertiga (berhasil/sebagian/gagal dengan alasan), panel
  kode + tombol salin (micro-animation sukses), chip preset,
  stepper ≥44px, pola bottom-sheet mobile, **primitif drag
  bersama** (Pointer Events, `touch-action: none`, penangkapan
  pointer, pendaftaran alternatif non-drag per permukaan).
  Semua primitif memenuhi kontrak sentuh delta 08-14b sejak
  lahir.
- Registry + shell: kategori baru "Jaringan, Sistem & DevOps"
  (slug otomatis `jaringan-sistem-devops`), gradien kategori
  `#06b6d4 → #1d4ed8` di `src/lib/categories.ts` (delta 08-03)
  + `CATEGORY_INTROS` (teks delta 08-03), glyph flat +
  `TOOL_GRADIENTS` per tool baru (audit: pasangan NET-1
  berbeda dari semua pasangan lama — delta 08-22), indeks
  search diperbarui.
- `docs/plans/MASTER-171-TOOLS.md`: kolom engine #113, #114,
  #119, #122 → JS (delta 08-05) + catatan konsep di header
  seksi Kategori 8.

Alat:
- #113 IPv4/IPv6 Subnet & CIDR Calculator (`subnet-calculator`)
  (JS + BigInt via net-calc; **bit-map utama**: 32/128 blok
  bit, bit network kuat vs bit host pucat; **boundary prefix
  diseret pada ruler** — setiap perubahan menganimasikan
  network address, mask, first/last, dan hitungan host; panel
  hasil: network, first, last, total (string BigInt),
  mask/wildcard IPv4, representasi biner/hex; salin per baris;
  "usable hosts" berlabel dengan pengecualian /31 & /32
  dinyatakan; IPv6 last address tidak pernah disebut
  broadcast; **splitter/VLSM TIDAK dibangun dan TIDAK
  dijanjikan** (delta 08-11); mobile: IPv6 = **8 grup hextet
  yang dapat diperluas** (bukan 128 kotak mungil), ruler ≥44px
  dengan area tangkap 44px, stepper −/+ prefix + slider penuh
  lebar + input numerik sebagai alternatif non-drag, ketuk
  grup bit membuka inspector grup)

Gerbang sprint: tes Node (vektor subnet IPv4/IPv6 yang
diketahui benar — network/first/last/total sebagai string
BigInt, termasuk total /0 IPv6 = 2^128 persis; /31 & /32
usable berlabel; penolakan oktet >255, prefix di luar rentang,
zone ID, leading-zero; keputusan embedded-IPv4 teruji sesuai
adendum); build hijau (142 tool, sitemap 153 loc, 154
halaman); smoke CDP #113 jalur UI asli — seret ruler mengubah
semua hasil, stepper mobile mengubah prefix, ketuk grup hextet
membuka inspector; mobile 390px terisi: 0 meluber + area
sentuh diperiksa; screenshot terisi desktop + 390px diperiksa
mata; regresi penuh.

## Sprint NET-2 — Interval & Instant: #114 Range→CIDR & #115 Timestamp
Tujuan: dua tool di atas fondasi NET-1 — dekomposisi interval
(mesin yang sama, pekerjaan berbeda) dan konversi instant
(model waktu pertama: epoch, bukan wall-clock). Dependensi:
NET-1 (net-calc + komponen network); time-pipeline dimulai di
sprint ini.

Alat:
- #114 IP Address Range → CIDR Converter
  (`ip-range-to-cidr-converter`) (JS + BigInt via net-calc;
  algoritme greedy terikat: blok terbesar dibatasi alignment
  start (trailing zero bits) DAN sisa jumlah alamat; tolak
  mixed-family dan end < start berpesan; **timeline/range
  bar**: dua handle start/end pada lintasan skala log2; blok
  hasil sebagai **segmen berwarna berurutan** yang lebarnya
  menganimasikan cakupan relatif; ketuk segmen → detail blok
  (first/last/count) + tombol "buka di kalkulator" ke #113;
  ringkasan: jumlah blok, total alamat (string BigInt),
  cakupan terverifikasi; kata "minimal" hanya tampil bersama
  invariant yang terbukti tes; mobile: input endpoint presisi
  adalah jalur utama (stepper), segmen hasil = daftar kartu
  vertikal, ringkasan sticky)
- #115 Unix Timestamp Converter (`unix-timestamp-converter`)
  (JS murni `Date` + helper epoch time-pipeline; **jam epoch
  hidup** (detik berjalan, ms berputar) + tombol "pakai
  sekarang"; **unit dipilih eksplisit** (detik/ms/µs/ns) —
  saran magnitudo terlihat dan dapat dibatalkan, bukan tebakan
  diam (Jebakan 9); **timeline horizontal**: playhead diseret
  untuk geser kasar, input numerik/stepper untuk presisi;
  kartu hasil sinkron: UTC ISO, waktu lokal, relatif (aturan
  pembulatan dinyatakan), unit lain, hari/tahun; sisa sub-ms
  ditampilkan sebagai presisi sumber, tidak dibuang; nilai di
  luar rentang Date → perhitungan epoch + pesan, bukan
  `Invalid Date` telanjang; negatif (pra-1970) didukung; chip
  contoh terkurasi (0, 1.000.000.000, 1234567890, batas 2038
  sebagai konteks historis — **bukan** batas JS, Jebakan 10,
  nilai negatif); mobile: jam hidup sticky di atas, segmented
  unit ≥44px, hasil kartu tumpuk)

Gerbang sprint: tes Node (#114: invariant dekomposisi —
gabungan blok tepat menutup interval, tidak tumpang tindih,
terurut — pada vektor satu alamat, range-sudah-CIDR, lintas
oktet/hextet, IPv6 /128, range banyak blok; penolakan
mixed-family & end < start; #115: konversi detik/ms/µs/ns dua
arah pada vektor diketahui (0, 1234567890, negatif), sisa
sub-ms tampil, di luar rentang Date menghasilkan pesan);
build hijau (144 tool, sitemap 155 loc, 156 halaman); smoke
CDP 2 alat — seret handle range menggeser segmen + ketuk
segmen membuka detail; jam hidup berjalan, seret playhead +
chip contoh mengubah semua kartu; mobile 390px terisi 0
meluber + sentuh diperiksa; screenshot terisi diperiksa mata;
regresi penuh.

## Sprint NET-3 — Wall-Clock & Izin: #116 Timezone Overlap & #117 chmod
Tujuan: tool terberat secara algoritme di kategori ini
(overlap sadar DST) + tool pedagogi izin. Dependensi: NET-2
(time-pipeline epoch), NET-1 (komponen network).

Alat:
- #116 World Timezone Converter & Overlap Finder
  (`timezone-converter`) (JS + **Intl baseline**; helper
  time-pipeline: offset **per instant**, iterasi koreksi
  wall-clock lokal→UTC dengan verifikasi — gap DST ditandai
  tidak ada, fold menghasilkan dua instant/kebijakan eksplisit;
  enumerasi interval 5/15 menit pada hari lokal **tanggal
  yang dipilih**; irisan ditampilkan kembali per zona **dengan
  tanggal masing-masing** (Jebakan 7, 8); **timeline 24 jam**:
  tiap peserta satu baris, jendela kerja **tepinya dapat
  diseret**, irisan = pita hijau yang menganimasikan
  perubahan; penanda instant "geser jam rapat" diseret → semua
  jam peserta sinkron; peringatan transisi DST sebagai ikon +
  teks (bukan tooltip hover); zona ganjil benar: Lord Howe
  (30 menit), Chatham/Kathmandu (45 menit); daftar zona dari
  runtime pengguna + fallback terkurasi berlabel; UI
  menyatakan data dari database zona waktu **browser
  pengguna**; **Temporal hanya jalur progresif** bila
  terdeteksi DAN fixture-identik dengan Intl (delta 08-10) —
  bila tidak identik, jalur Temporal tidak dipakai; mobile:
  stepper 15-menit ≥44px sebagai alternatif drag, timeline
  geser horizontal dengan snap, ringkasan irisan + kontrol
  waktu sticky, daftar waktu numerik selalu tersedia)
- #117 Linux chmod Calculator (`chmod-calculator`) (JS murni,
  state 12 bit; **grid 3×3 toggle besar** r/w/x ×
  owner/group/other; karakter berkas/direktori di panggung
  **berubah** saat bit berubah (kunci terbuka, pintu dapat
  dimasuki, lencana eksekusi); segmented berkas vs direktori
  dengan makna yang diajarkan **terpisah** (r/w/x direktori ≠
  berkas; setgid direktori → warisan grup; sticky direktori →
  batas hapus; setuid direktori tidak dijanjikan efek); tiga
  toggle khusus (setuid 04000, setgid 02000, sticky 01000)
  dengan penjelasan kontekstual; simbolik menampilkan `s/S`
  dan `t/T` dengan benar (kapital = khusus aktif, execute
  mati); output oktal 3 & 4 digit, string `ls -l`, perintah
  `chmod` — **hidup dua arah** (ketik oktal/simbolik
  menggerakkan grid); parser simbolik: subset grammar yang
  diklaim **didaftarkan di UI** (`u+rwx`, `go-w`, `a=`, `g=u`,
  `X` sejauh diimplementasikan), di luar subset ditolak
  berpesan (Jebakan 18); pratinjau umask bila ada: mode dasar
  **AND NOT umask** (0666 & ~022 = 0644; 0777 & ~022 = 0755)
  — dilarang "666 − 022"; preset kartu (600, 644, 755, 2775,
  1777); 777 tidak pernah diajarkan sebagai "paling mudah";
  mobile: grid tetap 3 kolom sel ≥56px, output sticky bawah,
  tanpa drag)

Gerbang sprint: tes Node (#116: fixture DST — offset
`America/New_York` sebelum/sesudah transisi Maret & November
2026 (F9); irisan dua zona pada tanggal transisi; fold = dua
instant/kebijakan eksplisit; tanggal lokal berbeda per zona;
jalur Temporal (bila terdeteksi) identik Intl pada fixture
yang sama; #117: oktal↔simbolik dua arah termasuk `s/S` &
`t/T`; umask kanonis; subset simbolik diuji per bentuk, di
luar subset ditolak berpesan); build hijau (146 tool, sitemap
157 loc, 158 halaman); smoke CDP 2 alat — seret tepi jendela
mengubah pita irisan; peringatan DST tampil pada tanggal
transisi; toggle grid mengubah oktal/simbolik/perintah dan
sebaliknya; mobile 390px terisi 0 meluber + stepper 15-menit
berfungsi; screenshot terisi diperiksa mata; regresi penuh.

## Sprint NET-4 — Referensi & Identitas I: #118 HTTP Reference & #119 UA Parser
Tujuan: tool referensi berbasis dataset pertama di kategori
ini + parser UA berlisensi bersih. Dependensi: NET-1
(komponen network + devops-pipeline loader).

Kewajiban pembuka (memblokir tool yang terkait):
- **Pembekuan dataset #118 dikerjakan DULU (delta 08-09,
  menutup U1 + menetapkan U2):** unduh snapshot IANA HTTP
  Status Code Registry + HTTP Field Name Registry pada hari
  pembekuan; **cek ulang status registrasi 104 pada snapshot
  itu** (kedaluwarsa tertera 13 Nov 2026 pada snapshot riset)
  — bila kedaluwarsa/berubah, 104 tidak disajikan sebagai kode
  stabil; hitung jumlah entri dari berkas snapshot; simpan
  tanggal + hash berkas di `src/data/`; tetapkan daftar
  kurasi field berpenjelasan pedagogis penuh secara eksplisit
  (U2 — dilarang klaim "semua header"). Hasil pembekuan
  dicatat sebagai adendum di plan 08.
- **Verifikasi ulang versi NET-4 (delta 08-23):** `npm view
  bowser` = **2.15.1** + lisensi MIT persis; `npm view
  ua-parser-js` dicatat ulang sebagai bukti penolakan (AGPL).
  Pin `bowser` exact masuk `package.json` pada sprint ini.

Alat:
- #118 HTTP Status Code & Header Reference Lookup
  (`http-status-reference`) (JS + dataset statis beku di
  `src/data/`; **"mesin status" visual**: ketik/tempel
  `HTTP/1.1 404 Not Found` atau angka pada dial 100–599 →
  kelas menyala, kartu kode terbuka, contoh respons/permintaan
  tampil; penjelajah kelas = **lima rel berwarna**; geser
  antar kode terkait (401↔403, 301↔302↔307↔308, 404↔410)
  dengan perbandingan berdampingan; **103** informasional
  nyata (RFC 8297); **418** entri khusus berlabel persis
  dicadangkan/`(Unused)` dengan asal RFC 2324/7168 diceritakan
  (Jebakan 2); **306** juga `(Unused)` — "Switch Proxy" tidak
  dihidupkan kembali; kode tak dikenal diperlakukan menurut
  kelasnya (pola x00, RFC 9110); kode vendor/CDN **di luar
  v1**; header explorer: kartu request/response yang dapat
  dibalik, cari nama/fungsi, filter status registry (permanent/
  provisional/deprecated/obsoleted), tiap entri membawa status
  IANA + contoh + jebakan umum; header tak terdaftar tidak
  pernah dinyatakan "tidak valid"; **tanggal snapshot tampil
  di UI**; **TIDAK menerima URL, TIDAK fetch** (delta 08-16c,
  Jebakan 19); mobile: dial menjadi stepper + input numerik
  besar, perbandingan menumpuk, pencarian sticky, chip ≥44px)
- #119 User-Agent String Parser (`user-agent-parser`) (JS +
  **Bowser 2.15.1** lazy hanya di halaman ini; string ditempel
  ke **"meja bedah"**: token **diwarnai di tempat** (Mozilla/
  5.0, platform, engine, browser, device); ketuk token →
  penjelasan mengapa token itu menyesatkan; kartu hasil
  browser/engine/OS/device dengan **lencana bukti token** +
  status terdeteksi/tidak ada token/tidak dikenal ("tidak
  dikenal" adalah hasil sah); nilai beku UA Reduction
  (minor/build/patch `0.0.0`, Android `10; K`, platform desktop
  beku) tampil **apa adanya dengan lencana beku** — dilarang
  "dikoreksi" menjadi versi nyata; model ponsel tidak
  diidentifikasi dari `K`; `Windows NT 10.0` tidak diklaim
  Windows 10 saja; prioritas token parser (`Edg/`, `OPR/`,
  `CriOS/`, `FxiOS/` di atas `Safari/` generik); deteksi bot
  tidak pernah dinyatakan kepastian; tombol "gunakan UA
  browser ini" terpisah dan eksplisit — tool tidak mencampur
  UA pengunjung diam-diam; versi parser + tanggal tampil;
  chip contoh terkurasi (Chrome desktop, Chrome Android
  reduced, Safari iOS, Firefox, Edge, bot yang mengumumkan
  diri); mobile: token stream = chip dapat diketuk, hasil
  menumpuk, area tempel + tombol parse sticky, chip ≥44px)

Gerbang sprint: tes Node (dataset: setiap entri status
tertelusur ke berkas snapshot — kode + referensi cocok; 418 &
306 berlabel `(Unused)`/dicadangkan; 103 informasional;
status 104 sesuai hasil cek ulang pembekuan; tidak ada kode
vendor di namespace IANA; #119: fixture UA terkurasi — Chrome
desktop, Chrome Android reduced (nilai beku apa adanya),
Safari iOS, Firefox, Edge (`Edg/`), bot pengumum diri, string
tak dikenal → "tidak dikenal"; setiap klaim membawa token
buktinya; grep `ua-parser-js` di graf dependensi = 0); build
hijau (148 tool, sitemap 159 loc, 160 halaman); **chunk
Bowser diukur dari `dist` & dicatat**; beranda 0 chunk Bowser;
smoke CDP 2 alat — tempel status line menyalakan kelas + kartu
404; geser perbandingan 401↔403; ketuk token di meja bedah
menampilkan penjelasan; chip contoh reduced menampilkan
lencana beku; mobile 390px terisi 0 meluber + sentuh
diperiksa; screenshot terisi diperiksa mata; regresi penuh.

## Sprint NET-5 — Identitas & Satuan: #120 MAC & #121 Bandwidth
Tujuan: dua kalkulator JS murni — kebenarannya pada bit
(#120) dan satuan (#121). Dependensi: NET-1 (komponen
network).

Alat:
- #120 MAC Address Generator & Format Converter
  (`mac-address-generator`) (JS murni + **WebCrypto**
  `crypto.getRandomValues` — `Math.random` dilarang; **enam
  ubin oktet**: ketuk ubin untuk edit hex; dua bit bendera
  oktet pertama (I/G least-significant, U/L berikutnya, F19)
  sebagai **saklar fisik** pada diagram bit; generator
  memaksa oktet pertama `(b & 0b11111100) | 0b10` — I/G=0,
  U/L=1, digit hex kedua ∈ {2,6,A,E} (Jebakan 12);
  **animasi enam oktet bergulir lalu berhenti** saat generate;
  semua format (colon/hyphen/dot-Cisco/plain) terisi sinkron
  + salin per format; converter menerima format campuran dan
  menormalisasi; alamat khusus dikenali sebagai khusus —
  broadcast `FF:FF:FF:FF:FF:FF`, multicast IPv4
  `01:00:5E:…`, nol — bukan "vendor"; klaim vendor
  dikualifikasi (blok MA-M/MA-S berprefix lebih panjang +
  alamat lokal tak bervendor, Jebakan 13); **bukan OUI
  lookup** — tidak ada janji nama vendor; mode "acak murni"
  bila ada wajib memperingatkan kemungkinan multicast/
  reserved/tabrak blok terdaftar; mobile: ubin 3×2 besar,
  **keypad hex kustom ≥44px**, tombol generate ≥48px, salin
  per format sticky)
- #121 Bandwidth, Throughput & Download Time Calculator
  (`bandwidth-calculator`) (JS murni; rumus ideal `waktu =
  ukuran_byte × 8 / laju_bit_per_detik`; **aturan satuan
  mengikat (F20)**: SI pangkat 10 (Mbit = 1.000.000 bit,
  MB = 1.000.000 byte), IEC pangkat 2 (MiB = 1.048.576 byte,
  Mibit = 1.048.576 bit); Mbps desimal — dilarang 1024 untuk
  Mbps, dilarang bagi-10 "kira-kira" (Jebakan 11); pengguna
  memilih MB vs MiB eksplisit dan **basis tampil di hasil**;
  berkas divisualkan sebagai **tangki/blok data + pipa laju**
  dengan animasi pengisian pada laju terpilih (dapat dijeda;
  hormati `prefers-reduced-motion`); slider ukuran & laju
  **logaritmik** + input numerik presisi; segmented unit besar
  (MB/MiB, Mbps/Mibit/s); **balapan bar** perbandingan laju
  (10/50/100/1000 Mbps) selesai pada waktu relatif;
  kalkulator **tiga arah** (ukuran+laju→waktu; waktu target→
  laju minimum; laju+waktu→jumlah data); hasil dinyatakan
  **batas bawah teoretis**, bukan janji; slider efisiensi
  hanya sebagai asumsi pengguna yang terlihat ("pakai 90%
  laju") — **tanpa preset empiris** (U14); mobile: kontrol
  bertumpuk, hasil waktu sticky, balapan = daftar bar
  vertikal, kontrol ≥44px)

Gerbang sprint: tes Node (#120: sampel besar generator —
I/G=0 & U/L=1 selalu, digit hex kedua ∈ {2,6,A,E}; konversi
antar format round-trip eksak; broadcast/multicast/nol
dikenali khusus; #121: fixture satuan — 100 MB @ 100 Mbps =
8 detik; 100 MiB @ 100 Mbps ≠ 8 detik dengan basis tampil;
SI pangkat 10 vs IEC pangkat 2 per besaran; tiga arah
konsisten bolak-balik); build hijau (150 tool, sitemap 161
loc, 162 halaman); smoke CDP 2 alat — generate menganimasikan
ubin dan saklar bit mengubah klasifikasi alamat; slider laju
mengubah animasi tangki + balapan bar selesai berurutan;
ganti basis MB→MiB mengubah hasil dan label basis; mobile
390px terisi 0 meluber + keypad hex & segmented diperiksa;
screenshot terisi diperiksa mata; regresi penuh.

## Sprint NET-6 — Berkas DevOps: #122 Compose→run, #123 .gitignore, #124 Robots/Sitemap
Tujuan: tiga tool berkas di atas devops-pipeline — konversi
semantik, perakitan dataset, dan generator standar ganda.
Dependensi: NET-1 (komponen network + devops-pipeline),
NET-4 (pola dataset beku bila relevan).

Kewajiban pembuka (memblokir tool yang terkait):
- **Bake-off parser YAML dikerjakan DULU (delta 08-08,
  menutup U5):** fixture Compose yang sama (anchors/aliases,
  merge keys, scalar ambigu, tag, kebijakan multi-doc)
  dijalankan ke `yaml` 2.9.1 dan `js-yaml` 5.5.1 (verifikasi
  ulang `npm view` keduanya dulu — delta 08-23); hasil +
  kegagalan dicatat; **tie-break: setara pada fixture → yang
  lebih kecil (`js-yaml`) menang**; keputusan + fixture
  menjadi adendum di plan 08 dan artefak uji. Pin pemenang
  exact masuk `package.json` pada sprint ini.
- **Prosedur subset gitignore dikerjakan DULU (delta 08-12,
  menutup U6/U7):** kunci commit github/gitignore; **hitung
  tree** pada commit itu (angka hasil hitungan + tanggal
  dicatat sebagai adendum); pilih subset populer lintas
  bahasa/framework/editor/OS; simpan path sumber per template
  di manifes; ukur ukuran subset final dari artefak final.

Alat:
- #122 Docker Compose → `docker run` Converter
  (`docker-compose-to-run`) (JS + parser YAML pemenang
  bake-off, lazy hanya di halaman ini; **kontrak output**:
  mode default satu service terpilih → satu perintah; mode
  semua service → beberapa perintah dengan prasyarat
  dicantumkan **sebelum** perintah; **panel cakupan selalu
  tampil tiga kelompok**: Diterjemahkan / Diterjemahkan
  sebagian dengan caveat / **Tidak diterjemahkan (nama field
  + alasan)** — banner dilarang berkata "setara penuh" bila
  kelompok ketiga tak kosong (Jebakan 4); field terjemahkan
  per daftar kelas konsep §2 #122, dibuktikan **per field**
  terhadap Compose Specification + `docker run` reference
  lewat tabel fixture (U4); yang tak berpadanan dilaporkan:
  `depends_on`, `build`, top-level `volumes`/`networks`/
  `configs`/`secrets`, `deploy`, `profiles`, `include`,
  extends/multi-file, interpolasi & `.env`, `develop`,
  `pull_policy`, `credential_spec`, long-syntax tertentu per
  bentuk; **secrets dilarang diubah menjadi `-e`/bind volume
  tanpa peringatan keamanan besar**; `version:` dilaporkan
  obsolete, bukan diterjemahkan; **quoting shell adalah
  fitur**: nilai berspasi/bertanda kutip tidak pecah menjadi
  argumen lain; cakupan input v1 dinyatakan (satu berkas;
  tanpa janji `.env`/`include`/multi-file); editor + output
  berdampingan; **sorot field sumber menganimasikan flag
  hasil** (mapping line); ketuk baris output → lompat ke field
  YAML; service picker chip; kartu peringatan field tak
  didukung dapat diperluas; toggle prasyarat network/volume;
  salin per service; mobile: editor & output menjadi
  tab/accordion, salin sticky, sorotan bekerja lewat **ketuk**
  bukan hover)
- #123 .gitignore Generator (`gitignore-generator`) (JS +
  subset dataset beku di `src/data/` dari github/gitignore
  **CC0-1.0** (Jebakan 14); **papan template** kartu nama —
  ketuk untuk memilih; urutan pilihan tampil sebagai "rak"
  yang dapat disusun ulang (**tombol naik/turun jalur utama**;
  drag opsional desktop); pratinjau langsung **menyorot
  bagian dari template yang diketuk**; penghitung pola +
  duplikat terhapus tampil; aturan gabung mengikat:
  last-match-wins — dedupe hanya membuang baris non-negasi
  yang **persis sama**, urutan dipertahankan, **negasi tidak
  pernah dibuang** (Jebakan 15); gabung per bagian dengan
  header sumber; kolom pola kustom terpisah + validator dasar
  (leading slash, negasi, trailing slash direktori lewat
  contoh); label "subset terkurasi dari github/gitignore" +
  atribusi CC0-1.0 tampil; peringatan: pola `.env` tidak
  membuat berkas ter-track menjadi untracked; mobile:
  pencarian sticky, kartu dua kolom ≥44px, rak = bottom
  sheet, **unduh `.gitignore` aksi utama sticky**, salin
  sekunder)
- #124 Robots.txt & Sitemap.xml Generator
  (`robots-sitemap-generator`) (JS murni + serializer XML
  lolos escape di devops-pipeline; robots per **RFC 9309**:
  **pembangun grup visual** — kartu agen dengan rule path
  sebagai chip tambah/hapus; grup agen berbeda **dipertahankan
  terpisah** (tidak digabung ke `*`); **simulator path**:
  ketik `/admin/` → agen mana diizinkan/diblokir menurut
  **longest-match**, jalur kecocokan disorot; `Disallow: /`
  memicu **peringatan keras**; `Sitemap:` dilabeli ekstensi
  non-standar; `Crawl-delay` (bila ditawarkan) dilabeli
  ekstensi crawler tertentu; UI menyatakan robots **bukan
  mekanisme otorisasi/keamanan** (Jebakan 16); sitemap per
  protokol sitemaps.org: daftar URL kartu + tempel massal;
  duplikat, URL relatif, host campuran, URL >2.048 karakter
  **ditandai**; escaping XML (`&` → `&amp;`); **meter
  kapasitas menganimasikan** jumlah URL/byte menuju batas
  keras 50.000 URL / 52.428.800 byte; melampaui batas →
  **pemisahan divisualkan** (beberapa sitemap + sitemap
  index), bukan satu berkas tidak sah (Jebakan 17);
  `<changefreq>`/`<priority>` tanpa janji efek ranking; batas
  input massal UI ditetapkan lewat uji performa dan dicatat
  (U13); pratinjau kode sinkron kedua berkas; **engine
  generator internal situs TIDAK dipakai** (delta 08-16f);
  mobile: grup agen accordion, simulator tetap terlihat,
  unduh sticky, chip/rule ≥44px)

Gerbang sprint: tes Node (#122: fixture per kelas — field
terjemahkan menghasilkan flag yang diharapkan termasuk
quoting nilai berspasi/bertanda kutip; field tak berpadanan
muncul di panel "Tidak diterjemahkan" dengan alasan, tidak
pernah absen diam-diam; `version:` obsolete; banner "setara
penuh" absen bila kelompok ketiga tak kosong; bake-off
tercatat; #123: gabung mempertahankan urutan + negasi
(fixture `*.log` + `!penting.log`), dedupe hanya non-negasi
persis, setiap template punya path sumber + atribusi CC0-1.0
di manifes; #124: simulator longest-match pada fixture grup
multi-agen (agen tidak tergabung ke `*`), peringatan
`Disallow: /`, escaping query string, penolakan URL relatif
& host campuran, fixture 50.001 URL → pemisahan + sitemap
index); build hijau (153 tool, sitemap 164 loc, 165
halaman); **chunk parser YAML pemenang diukur dari `dist` &
dicatat**; beranda 0 chunk YAML; smoke CDP 3 alat — sorot
field sumber menganimasikan flag hasil; saklar mode semua
service menampilkan prasyarat + panel cakupan; ketuk kartu
template menyorot bagiannya di pratinjau; simulator path
menyorot jalur kecocokan; meter kapasitas bergerak; mobile
390px terisi 0 meluber + tab/accordion & bottom-sheet
berfungsi; screenshot terisi diperiksa mata; regresi penuh.

## Sprint NET-7 — Integrasi Akhir Kategori 8
Tujuan: kategori selesai sebagai satu kesatuan. Dependensi:
NET-1..NET-6.

- Indeks search memuat 12 tool; halaman kategori
  `jaringan-sistem-devops` tepat 12 tool; audit gradien final
  diulang programatik (13 pasangan baru tetap unik).
- Master plan: seksi Kategori 8 ditandai selesai (12 tool,
  engine JS semua baris); status tool → selesai.
- Ukuran chunk lazy final (Bowser #119, parser YAML #122)
  dicatat sebagai adendum di docs/plans/08-network-systems-devops.md.
- Regresi penuh semua suite Node + build final hijau (153
  tool, sitemap 164 loc, 165 halaman); beranda & katalog
  0-Wasm dan 0 chunk kategori ini.
- Smoke final CDP 12/12 lewat jalur UI asli (0 console error,
  0 request eksternal, 0 pelanggaran CSP) + sensus responsive
  penuh (360/390/768, termasuk keadaan terisi sampel per
  keluarga tool) = 0 meluber; pemeriksaan manual ulang kontrak
  sentuh delta 08-14b pada sampel tiap keluarga (bitmap IP,
  timeline waktu, referensi/dataset, berkas DevOps).

Gerbang kategori: semua gerbang sprint hijau; tidak ada
klaim UNVERIFIED (U1–U14) yang terpromosi menjadi fakta di
UI/deskripsi/commit — U10 & U11 tertutup oleh keputusan
§7.6/§7.5 (delta 08-13/08-11), U1/U2 tertutup oleh pembekuan
NET-4, U5/U6/U7 tertutup oleh kewajiban NET-6, sisanya
terbawa sebagai label jujur atau tercatat tertunda dengan
alasan.
