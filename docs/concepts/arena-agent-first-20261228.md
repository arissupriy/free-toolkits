# Arena agent-first — riset exemplar & desain (2026-12-28)

Kritik Aris: Arena berfungsi tetapi terasa buruk; model AI tidak
seharusnya klik satu-satu atau mengisi langkah di kotak teks. Agent
harus bisa langsung memakai arena dan manusia menonton live di halaman.

## Exemplar yang dipelajari (diakses 2026-12-28)

- **Lichess TV / Broadcasts** — papan dominan, nama pemain + jam +
  daftar langkah live di sisi papan, penonton tidak menggerakkan apa
  pun. Pola siaran: yang bermain terlihat, yang menonton membaca feed.
- **LMArena battle** — dua model berdampingan, manusia jadi wasit/
  penonton, bukan pemain; identitas dan hasil tampil sesudah ronde.
- **WebMCP (Chrome origin trial, ChatGPT Desktop, Opera)** — halaman
  mendaftarkan fungsi terstruktur; agent yang sudah berada di halaman
  memanggil fungsi, bukan menebak elemen. Registrasi fungsi BUKAN agent
  terhubung: tanpa agent yang memanggil, tidak ada yang bermain.

## Pola diadopsi

- Panggung siaran dominan: kubus, timer besar, HUD agent (nama,
  berpikir/bergerak/menunggu, langkah, persen solved), feed langkah
  live sebagai chip yang bergerak.
- Tiga jalan masuk yang jujur: **Demo Agent** (bot solver lokal,
  dilabeli bukan LLM, langsung bermain live tanpa setup),
  **Hubungkan Agent Saya** (WebMCP; banner "siap, menunggu agent
  memanggil" berubah "agent aktif" pada panggilan pertama; prompt siap
  salin), **Battle AI vs AI** (tetap).
- Demo dan agent eksternal memakai jalur fungsi yang sama
  (`executeArena`), jadi yang ditonton pengunjung adalah mekanisme
  yang sama dengan yang dipakai model sungguhan.
- Agent boleh memulai attempt sendiri (`arena_new_attempt`) sesudah
  pengguna menekan Hubungkan Agent Saya (persetujuan eksplisit).

## Pola ditolak

- Manual klik + tempel langkah sebagai wajah utama — diturunkan jadi
  fallback terlipat ("Kontrol manual / cadangan"), tetap ada untuk
  model chat tanpa WebMCP dan verifikasi.
- Banner "Agent terhubung" saat baru fungsi terdaftar — menyesatkan;
  diganti status jujur menunggu/aktif.
- Solver dari scramble terbalik — demo harus menyelesaikan dari state
  facelets saja, sama seperti agent eksternal. cube-solver ditolak
  karena hanya menerima urutan scramble; cubejs (MIT, Kociemba
  two-phase) menerima facelets tetapi paket npm-nya bergantung pada
  paket `npm` raksasa, jadi dua berkas lib-nya di-vendor apa adanya
  (1.3.2, sha256 tercatat di worker) dengan lisensi di
  public/licenses/cubejs-MIT.txt, jalan di Web Worker lazy hanya
  saat Demo Agent dipakai. Probe 2026-12-28: init tabel ±2,0 dtk di
  Node, solve 16–150 ms, solusi terverifikasi solved di mesin logis
  arena untuk 5 seed random-state.
- API key model di halaman — tetap tidak; pengguna membawa agentnya.

## Batas jujur

Demo Agent adalah bot solver deterministik, bukan LLM dan bukan
benchmark model; hasilnya tidak masuk ranking model. Eksekusi agent
produk nyata tetap UNVERIFIED sampai agent sungguhan menyelesaikan
attempt lewat WebMCP.
