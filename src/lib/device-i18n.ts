// Penerjemah string mesin kategori Tes Perangkat & Ketik
// (English Part 5 chunk D): lib perangkat/* tetap menghasilkan
// label/pesan Bahasa Indonesia (dikunci tes unit + format riwayat
// lokal yang harus tetap dapat diurai); komponen locale en
// menerjemahkannya di sisi klien lewat peta eksak + templat regex
// di sini — pola yang sama dengan random-i18n.ts. Pengukuran
// (WPM/akurasi/latensi/dBFS/Hz) tidak diubah; hanya labelnya.
// Teks tes ketik EN memakai dataset kata Inggris di bawah;
// versi ID tetap dataset kurasi 324 kata Indonesia.

const EXACT: Record<string, string> = {
  // --- label bersama probe/izin/kartu ---
  'Berjalan 100% lokal di perangkatmu — tidak direkam, tidak dikirim, tanpa akun.':
    'Runs 100% locally on your device — not recorded, not sent, no account.',
  'Pratinjau lokal — tidak direkam, tidak dikirim.':
    'Local preview — not recorded, not sent.',
  'Pratinjau berhenti otomatis bila tab tersembunyi lebih dari 5 detik, saat kamu menekan Berhenti, atau saat meninggalkan halaman ini.':
    'The preview stops automatically if the tab is hidden for more than 5 seconds, when you press Stop, or when you leave this page.',
  'free-toolkits · Tes Perangkat & Ketik': 'free-toolkits · Device Tests & Typing',
  'Tes Perangkat & Ketik': 'Device Tests & Typing',
  'tidak dilaporkan browser': 'not reported by the browser',
  'nama tidak diekspos browser': 'name not exposed by the browser',
  'aktif': 'on',
  'nonaktif': 'off',
  'Kanal': 'Channels',
  'Perangkat': 'Device',
  'senyap': 'silent',

  // --- izin: langkah pemulihan tanpa nama alat ---
  'Sesudah izin dibuka, tekan tombol nyalakan lagi di halaman ini.':
    'After opening permission, press the turn-on button again on this page.',
  'Periksa penutup privasi fisik / tombol mute kamera di laptop bila ada.':
    'Check the physical privacy cover / camera mute button on the laptop if there is one.',
  'Periksa tombol mute fisik di headset atau kabel bila ada.':
    'Check the physical mute button on the headset or cable if there is one.',
  'Coba lagi; bila tetap tidak ada, coba browser lain untuk membedakan masalah perangkat dan browser.':
    'Try again; if it is still missing, try another browser to tell a device problem from a browser problem.',
  'Tunggu beberapa detik, lalu tekan tombol nyalakan lagi.':
    'Wait a few seconds, then press the turn-on button again.',
  'Buka halaman ini lewat HTTPS di browser modern (Chrome, Edge, Firefox, Safari terbaru).':
    'Open this page over HTTPS in a modern browser (latest Chrome, Edge, Firefox, Safari).',
  'Tekan tombol nyalakan sekali lagi.': 'Press the turn-on button once more.',
  'Bila berulang, muat ulang halaman atau coba browser lain.':
    'If it repeats, reload the page or try another browser.',
  'Nama teknisnya tampil kecil di bawah untuk keperluan diagnosis.':
    'Its technical name is shown small below for diagnosis.',
  'Browser mengembalikan kesalahan yang tidak terklasifikasi. Nama teknisnya tampil kecil di bawah untuk keperluan diagnosis.':
    'The browser returned an unclassified error. Its technical name is shown small below for diagnosis.',
  'API perangkat (getUserMedia) tidak tersedia di browser atau konteks ini — misalnya halaman tidak aman (bukan HTTPS) atau browser lama. Tidak ada tombol rusak: memang tidak ada jalur yang dapat dibuka dari sini.':
    'The device API (getUserMedia) is not available in this browser or context — for example an insecure page (not HTTPS) or an old browser. No button is broken: there is simply no path that can be opened from here.',

  // --- mic ---
  'Senyap': 'Silent',
  'Terlalu pelan': 'Too quiet',
  'Baik untuk rapat': 'Good for meetings',
  'Sangat keras': 'Very loud',
  'Clipping terdeteksi': 'Clipping detected',
  'Level menyentuh langit dan suara dapat pecah. Jauhkan mic sedikit atau turunkan gain/volume masukan di sistem operasi, lalu bicara lagi.':
    'The level is hitting the ceiling and the voice can break up. Move the mic a little farther away or lower the input gain/volume in the operating system, then speak again.',
  'Belum ada suara terdeteksi': 'No voice detected yet',
  'Bicara dengan volume rapat biasa. Bila meter tetap senyap, periksa tombol mute fisik dan perangkat masukan yang dipilih.':
    'Speak at normal meeting volume. If the meter stays silent, check the physical mute button and the selected input device.',
  'Ruangan cenderung bising': 'The room tends to be noisy',
  'Suara terdeteksi, tetapi pelan': 'Voice detected, but quiet',
  'Dekatkan mic ke mulut atau naikkan gain/volume masukan di sistem operasi sampai bicara biasa masuk zona hijau (−24 s.d. −6 dBFS, panduan).':
    'Move the mic closer to your mouth or raise the input gain/volume in the operating system until normal speech enters the green zone (−24 to −6 dBFS, guide).',
  'Suara terdeteksi, level sehat': 'Voice detected, healthy level',
  'Bicara biasa berada di zona panduan rapat. Pertahankan jarak dan gain ini untuk rapat/streaming.':
    'Normal speech is in the meeting guide zone. Keep this distance and gain for meetings/streaming.',
  'noise floor belum terukur': 'noise floor not measured yet',
  'clipping terdeteksi': 'clipping detected',
  'tanpa clipping': 'no clipping',

  // --- webcam ---
  'Maksimal': 'Maximum',
  'Resolusi aktual': 'Actual resolution',
  'Frame rate trek': 'Track frame rate',
  'Arah kamera': 'Camera direction',
  'depan (user)': 'front (user)',
  'belakang (environment)': 'back (environment)',
  'fps belum terukur': 'fps not measured yet',
  'fps terukur dari frame video yang tampil (requestVideoFrameCallback)':
    'fps measured from displayed video frames (requestVideoFrameCallback)',
  'fps terukur dari frame yang tampil (fallback requestAnimationFrame — browser ini tidak menyediakan requestVideoFrameCallback)':
    'fps measured from displayed frames (requestAnimationFrame fallback — this browser does not provide requestVideoFrameCallback)',
  'Cahaya: belum terukur': 'Light: not measured yet',
  'Indikator terang/gelap adalah perkiraan dari luminansi frame pratinjau, bukan pengukuran lux.':
    'The bright/dark indicator is an estimate from preview-frame luminance, not a lux measurement.',
  'Cahaya: cenderung gelap (perkiraan)': 'Light: tends to be dark (estimate)',
  'Hadapkan wajah ke sumber cahaya (jendela/lampu di depan, bukan di belakang) agar wajah tidak siluet dan fps kamera tidak turun.':
    'Face the light source (window/lamp in front, not behind) so your face is not silhouetted and camera fps does not drop.',
  'Cahaya: cenderung sangat terang (perkiraan)': 'Light: tends to be very bright (estimate)',
  'Kurangi cahaya langsung ke lensa atau geser posisi agar wajah tidak silau/putih terbakar.':
    'Reduce direct light into the lens or shift position so your face is not dazzled/blown out.',
  'Cahaya: cukup (perkiraan)': 'Light: enough (estimate)',
  'Luminansi frame berada di rentang nyaman panduan. Pertahankan cahaya dari depan wajah.':
    'Frame luminance is in the comfortable guide range. Keep the light in front of your face.',
  'angka ringkasan saja · tanpa gambar wajah, video tidak disimpan':
    'numeric summary only · no face image, video not stored',

  // --- gamepad ---
  'A / ✕ (bawah)': 'A / ✕ (bottom)',
  'B / ○ (kanan)': 'B / ○ (right)',
  'X / □ (kiri)': 'X / □ (left)',
  'Y / △ (atas)': 'Y / △ (top)',
  'LT / L2 (trigger kiri)': 'LT / L2 (left trigger)',
  'RT / R2 (trigger kanan)': 'RT / R2 (right trigger)',
  'Klik stik kiri (L3)': 'Left stick click (L3)',
  'Klik stik kanan (R3)': 'Right stick click (R3)',
  'D-pad atas': 'D-pad up',
  'D-pad bawah': 'D-pad down',
  'D-pad kiri': 'D-pad left',
  'D-pad kanan': 'D-pad right',
  'Tombol tengah (Home/Guide)': 'Center button (Home/Guide)',
  'Pemetaan standard — nama tombol mengikuti tata letak umum Xbox/PlayStation.':
    'Standard mapping — button names follow the common Xbox/PlayStation layout.',
  'Pemetaan non-standar — tombol ditampilkan sebagai indeks mentah dari browser, namanya tidak ditebak.':
    'Non-standard mapping — buttons are shown as raw indices from the browser, their names are not guessed.',
  'dalam toleransi umum (panduan < 0,05)': 'within general tolerance (guide < 0.05)',
  'agak menyimpang — pantau (panduan 0,05–0,10)': 'slightly off — monitor (guide 0.05–0.10)',
  'indikasi drift (panduan > 0,10)': 'drift indication (guide > 0.10)',
  'drift belum diuji': 'drift not tested yet',
  'Uji drift belum dijalankan': 'Drift test not run yet',
  'Indikasi drift terdeteksi (ambang panduan)': 'Drift indication detected (guidance threshold)',
  'Tidak ada indikasi drift (ambang panduan)': 'No drift indication (guidance threshold)',

  // --- layar ---
  'Putih': 'White', 'Hitam': 'Black', 'Merah': 'Red', 'Hijau': 'Green',
  'Biru': 'Blue', 'Abu 50%': '50% gray', 'Gradien halus': 'Smooth gradient',
  'Papan catur halus': 'Fine checkerboard', 'Garis teks kecil': 'Small text lines',
  'Dead pixel gelap, noda, dan bercak kuning/kotor di panel.':
    'Dark dead pixels, stains, and yellow/dirty blotches on the panel.',
  'Stuck pixel terang yang menyala sendiri dan bleeding cahaya di tepi layar.':
    'Bright stuck pixels lit by themselves and light bleeding at the screen edges.',
  'Subpiksel merah yang mati atau menyala terus (titik menyimpang dari merah penuh).':
    'Red subpixels that are dead or always lit (dots deviating from full red).',
  'Subpiksel hijau yang mati atau menyala terus (titik menyimpang dari hijau penuh).':
    'Green subpixels that are dead or always lit (dots deviating from full green).',
  'Subpiksel biru yang mati atau menyala terus (titik menyimpang dari biru penuh).':
    'Blue subpixels that are dead or always lit (dots deviating from full blue).',
  'Ketidakrataan cahaya (dirty screen effect) dan bercak terang/gelap samar.':
    'Light unevenness (dirty screen effect) and faint bright/dark blotches.',
  'Banding: pita-pita tegas pada gradien yang seharusnya mulus.':
    'Banding: hard stripes on a gradient that should be smooth.',
  'Ketajaman dan pola moiré/berdenyut pada detail halus hitam-putih.':
    'Sharpness and moiré/pulsing patterns on fine black-and-white detail.',
  'Keterbacaan teks kecil dan ketajaman tepi huruf di seluruh layar.':
    'Small-text readability and letter-edge sharpness across the whole screen.',
  'Posisi temuan adalah perkiraan ketukan, bukan deteksi otomatis':
    'Finding positions are tap estimates, not automatic detection',
  'kiri': 'left', 'kanan': 'right', 'tengah': 'center',
  'atas': 'top', 'bawah': 'bottom', 'tengah layar': 'screen center',

  // --- speaker ---
  'Kiri': 'Left', 'Tengah': 'Center', 'Kanan': 'Right',
  'Belum ada kanal yang diuji': 'No channel tested yet',
  'Tekan “Kiri saja”, dengarkan, lalu jawab bunyi datang dari sisi mana. Ulangi untuk kanan dan tengah.':
    'Press “Left only”, listen, then answer which side the sound came from. Repeat for right and center.',
  'Kanal kiri–kanan tertukar': 'Left–right channels swapped',
  'Nada kiri terdengar dari kanan dan sebaliknya. Periksa apakah headphone terpasang terbalik (tanda L/R), kabel speaker tertukar, atau pengaturan keseimbangan/pembalik kanal di sistem operasi.':
    'The left tone is heard from the right and vice versa. Check whether the headphones are worn reversed (L/R marks), speaker cables are swapped, or balance/channel-reversal settings in the operating system.',
  'Tidak ada bunyi terdengar': 'No sound heard',
  'Naikkan volume perlahan dari slider dan volume perangkat, pastikan keluaran audio yang benar dipilih di sistem operasi, dan headphone/speaker tersambung penuh. Di speaker HP mono hasil kanal memang terbatas — ulangi dengan headphone.':
    'Raise the volume slowly from the slider and device volume, make sure the right audio output is selected in the operating system, and headphones/speakers are fully connected. On a mono phone speaker channel results are indeed limited — repeat with headphones.',
  'Kedua kanal terdengar di tengah — dugaan mono': 'Both channels heard in the center — suspected mono',
  'Kiri dan kanan sama-sama datang dari tengah. Itu dapat berarti pengaturan mono aktif (aksesibilitas mono audio, Bluetooth mode panggilan/headset hands-free) atau speaker HP mono — belum tentu kerusakan. Matikan mono audio di pengaturan aksesibilitas dan ulangi dengan headphone.':
    'Left and right both come from the center. That can mean a mono setting is active (mono audio accessibility, Bluetooth call mode/hands-free headset) or a mono phone speaker — not necessarily damage. Turn off mono audio in accessibility settings and repeat with headphones.',
  'Sebagian kanal sudah benar': 'Some channels are already correct',
  'Selesaikan kanal yang tersisa agar diagnosis tertukar/mati sebelah dapat dipastikan, bukan ditebak.':
    'Finish the remaining channels so a swapped/dead-side diagnosis can be confirmed, not guessed.',
  'Kanal stereo benar': 'Stereo channels correct',
  'Kiri, kanan, dan tengah terdengar dari sisi yang benar. Lanjutkan sweep terpandu bila ingin memeriksa rentang frekuensi yang terdengar sesi ini.':
    'Left, right, and center are heard from the correct sides. Continue with the guided sweep if you want to check this session’s audible frequency range.',
  'Hasil kanal tidak konsisten': 'Channel results inconsistent',
  'Jawaban antar-kanal tidak membentuk pola tertukar/mati/mono yang jelas. Ulangi tes dengan headphone dan volume tetap; bila pola sama berulang, catat sisi tiap nada untuk bahan garansi.':
    'The answers across channels do not form a clear swapped/dead/mono pattern. Repeat the test with headphones at a fixed volume; if the same pattern repeats, note each tone’s side for warranty material.',
  'belum diuji': 'not tested yet',
  'tidak terdengar': 'not audible',
  'sweep terdengar s.d. 20 kHz': 'sweep audible up to 20 kHz',
  'sweep belum dijalankan': 'sweep not run yet',

  // --- mouse/reaksi/refresh/typing/keyboard ---
  'klik santai': 'relaxed clicking',
  'klik cepat': 'fast clicking',
  'klik sangat cepat': 'very fast clicking',
  'klik ekstrem (biasanya teknik khusus)': 'extreme clicking (usually a special technique)',
  'tengah (roda)': 'middle (wheel)',
  'samping 4 (mundur)': 'side 4 (back)',
  'samping 5 (maju)': 'side 5 (forward)',
  'Klik mouse': 'Mouse click',
  'Ketuk sentuh': 'Touch tap',
  'Tombol spasi': 'Spacebar',
  'Kata umum': 'Common words',
  'Tanda baca & huruf besar': 'Punctuation & capitals',
  'Angka': 'Numbers',
  'keyboard layar': 'on-screen keyboard',
  'keyboard fisik': 'physical keyboard',
  'Spasi': 'Space',
  'Sumber sesi: keyboard fisik + ketuk visual': 'Session source: physical keyboard + visual taps',
  'Mode sentuh — bukan pengujian keyboard fisik': 'Touch mode — not a physical keyboard test',
  'Sumber sesi: keyboard fisik': 'Session source: physical keyboard',
  'Belum ada tombol ditekan': 'No key pressed yet',
};

const ALAT: Record<string, string> = { mikrofon: 'microphone', kamera: 'camera', Mikrofon: 'Microphone', Kamera: 'Camera' };

const TEMPLATES: [RegExp, (m: RegExpMatchArray) => string][] = [
  // izin ber-alat
  [/^Izin (mikrofon|kamera) ditolak$/, (m) => `${ALAT[m[1]]} permission denied`],
  [/^(Mikrofon|Kamera) tidak ditemukan$/, (m) => `${ALAT[m[1]]} not found`],
  [/^(Mikrofon|Kamera) sedang dipakai aplikasi lain$/, (m) => `${ALAT[m[1]]} is being used by another app`],
  [/^(Mikrofon|Kamera) gagal dinyalakan$/, (m) => `${ALAT[m[1]]} failed to turn on`],
  [/^Browser ini tidak menyediakan akses (mikrofon|kamera)$/, (m) => `This browser does not provide ${ALAT[m[1]]} access`],
  [/^Browser belum mengizinkan halaman ini memakai (mikrofon|kamera)mu, jadi tidak ada pratinjau yang berjalan\. Itu keputusan yang aman — kamu bisa mengubahnya kapan pun\.$/,
    (m) => `The browser has not allowed this page to use your ${ALAT[m[1]]}, so no preview is running. That is a safe decision — you can change it any time.`],
  [/^Browser tidak menemukan (mikrofon|kamera) yang dapat dipakai, atau pengaturan yang diminta tidak tersedia di perangkat ini\.$/,
    (m) => `The browser found no usable ${ALAT[m[1]]}, or the requested settings are not available on this device.`],
  [/^Perangkat ditemukan tetapi tidak dapat dibuka — biasanya karena aplikasi rapat, perekam, atau tab lain sedang memegang (mikrofon|kamera) ini\.$/,
    (m) => `A device was found but cannot be opened — usually because a meeting app, recorder, or another tab is holding this ${ALAT[m[1]]}.`],
  [/^Klik ikon gembok \/ pengaturan situs di bilah alamat browser, lalu izinkan (Mikrofon|Kamera)\.$/,
    (m) => `Click the lock / site-settings icon in the browser address bar, then allow ${ALAT[m[1]]}.`],
  [/^Di Chrome\/Edge: Pengaturan → Privasi dan keamanan → Pengaturan situs → (Mikrofon|Kamera) → izinkan situs ini\. Di Firefox: ikon izin di bilah alamat\. Di Safari: Pengaturan → Situs web → (Mikrofon|Kamera)\.$/,
    (m) => `In Chrome/Edge: Settings → Privacy and security → Site settings → ${ALAT[m[1]]} → allow this site. In Firefox: the permission icon in the address bar. In Safari: Settings → Websites → ${ALAT[m[1]]}.`],
  [/^Periksa juga izin (mikrofon|kamera) tingkat sistem operasi untuk browser ini\.$/,
    (m) => `Also check the operating-system-level ${ALAT[m[1]]} permission for this browser.`],
  [/^Sambungkan (mikrofon|kamera) \(USB\/Bluetooth\) dan tunggu beberapa detik sampai dikenali sistem\.$/,
    (m) => `Connect a ${ALAT[m[1]]} (USB/Bluetooth) and wait a few seconds until the system recognizes it.`],
  [/^Pastikan (mikrofon|kamera) dipilih sebagai perangkat masukan bawaan di pengaturan suara sistem operasi\.$/,
    (m) => `Make sure the ${ALAT[m[1]]} is selected as the default input device in the operating system sound settings.`],
  [/^Tutup atau jeda aplikasi lain yang memakai (mikrofon|kamera) \(Zoom, Meet, Teams, OBS, tab perekam\)\.$/,
    (m) => `Close or pause other apps using the ${ALAT[m[1]]} (Zoom, Meet, Teams, OBS, recorder tabs).`],
  [/^Bila ada (mikrofon|kamera) kedua, sambungkan dan pilih dari daftar perangkat sesudah izin diberikan\.$/,
    (m) => `If there is a second ${ALAT[m[1]]}, connect it and choose it from the device list after permission is granted.`],
  [/^Periksa bahwa izin (mikrofon|kamera) untuk browser ini tidak diblokir sistem operasi\.$/,
    (m) => `Check that ${ALAT[m[1]]} permission for this browser is not blocked by the operating system.`],
  [/^Cabut dan sambungkan ulang (mikrofon|kamera), atau tutup aplikasi lain yang mungkin memegangnya\.$/,
    (m) => `Unplug and reconnect the ${ALAT[m[1]]}, or close other apps that may be holding it.`],
  [/^(Mikrofon|Kamera) (\d+) \(nama tidak diekspos browser\)$/, (m) => `${ALAT[m[1]]} ${m[2]} (name not exposed by the browser)`],
  // mic/webcam ringkasan
  [/^Noise floor terukur (.+) saat diam \(panduan: di bawah −40 dBFS lebih nyaman\)\. Dekatkan mic ke mulut, jauhkan dari kipas\/AC, dan tutup jendela bila bisa\.$/,
    (m) => `Measured noise floor ${num(m[1])} while silent (guide: below −40 dBFS is more comfortable). Move the mic closer to your mouth, away from fans/AC, and close windows if you can.`],
  [/^Peak (.+) · (.+) · (.+)$/, (m) => `Peak ${num(m[1])} · ${translateDevice(m[2])} · ${translateDevice(m[3])}`],
  [/^noise floor (.+)$/, (m) => `noise floor ${num(m[1])}`],
  [/^(.+) · angka ringkasan saja, suara tidak disimpan$/, (m) => `${translateDevice(m[1])} · numeric summary only, voice not stored`],
  [/^Diminta: maksimal · Diberikan: (.+) — ini batas yang dinegosiasikan browser\/perangkat tanpa constraint ukuran\.$/,
    (m) => `Requested: maximum · Given: ${translateDevice(m[1])} — this is the limit negotiated by the browser/device without a size constraint.`],
  [/^Diminta: (.+) · Diberikan: tidak dilaporkan browser, jadi kesesuaiannya tidak dapat dinilai dari halaman ini\.$/,
    (m) => `Requested: ${m[1]} · Given: not reported by the browser, so whether it matches cannot be judged from this page.`],
  [/^Diminta: (.+) · Diberikan: (.+) — sesuai permintaan\.$/,
    (m) => `Requested: ${m[1]} · Given: ${m[2]} — as requested.`],
  [/^Diminta: (.+) · Diberikan: (.+) — lebih rendah dari permintaan; penyebab lazim: batas sensor\/driver, cahaya rendah, atau negosiasi browser\. Inilah resolusi yang benar-benar sampai ke halaman\.$/,
    (m) => `Requested: ${m[1]} · Given: ${m[2]} — lower than requested; common causes: sensor/driver limits, low light, or browser negotiation. This is the resolution that actually reaches the page.`],
  [/^([\d.]+) fps \(dilaporkan browser\)$/, (m) => `${m[1]} fps (reported by the browser)`],
  [/^(\d+) fps terukur$/, (m) => `${m[1]} fps measured`],
  [/^(.+) · (.+) · diminta (.+)$/, (m) => `${translateDevice(m[1])} · ${translateDevice(m[2])} · requested ${translateDevice(m[3])}`],
  // gamepad
  [/^Tombol (\d+) \(indeks mentah\)$/, (m) => `Button ${m[1]} (raw index)`],
  [/^simpangan diam (.+) \((.+)\)$/, (m) => `resting offset ${num(m[1])} (${translateDevice(m[2])})`],
  [/^Tombol teruji (\d+)\/(\d+) · stik kiri (.+) · stik kanan (.+)$/,
    (m) => `Buttons tested ${m[1]}/${m[2]} · left stick ${translateDevice(m[3])} · right stick ${translateDevice(m[4])}`],
  [/^(Uji drift belum dijalankan|Indikasi drift terdeteksi \(ambang panduan\)|Tidak ada indikasi drift \(ambang panduan\)) · (.+)$/, (m) => `${translateDevice(m[1])} · ${m[2]}`],
  // layar
  [/^(\d+)\/(\d+) pola diperiksa · tanpa temuan ditandai$/, (m) => `${m[1]}/${m[2]} patterns checked · no findings marked`],
  [/^(\d+)\/(\d+) pola diperiksa · (\d+) temuan ditandai$/, (m) => `${m[1]}/${m[2]} patterns checked · ${m[3]} findings marked`],
  [/^Perkiraan posisi: (.+) \(ketukan pengguna, bukan deteksi otomatis\)$/,
    (m) => `Estimated position: ${m[1].split(', ').map((p) => p.split(' ').map((w) => EXACT[w] ?? w).join(' ')).join(', ')} (user taps, not automatic detection)`],
  [/^(kiri|kanan) tengah$/, (m) => `${EXACT[m[1]]} center`],
  [/^tengah (atas|bawah)$/, (m) => `center ${EXACT[m[1]]}`],
  [/^(kiri|kanan) (atas|bawah)$/, (m) => `${EXACT[m[1]]} ${EXACT[m[2]]}`],
  // speaker
  [/^Kanal (kiri|kanan) tidak terdengar$/, (m) => `${EXACT[m[1]]} channel not audible`],
  [/^Kanal (kiri|kanan) mati sebelah atau sangat pelan\. Periksa colokan kabel \(sering hanya masuk separuh\), keseimbangan \(balance\) di pengaturan suara sistem operasi, dan coba perangkat lain untuk memastikan sumber masalahnya\.$/,
    (m) => `The ${EXACT[m[1]].toLowerCase()} channel is dead on that side or very quiet. Check the cable plug (often only half inserted), balance in the operating system sound settings, and try another device to confirm the source of the problem.`],
  [/^terdengar di (kiri|tengah|kanan)$/, (m) => `heard at ${EXACT[m[1]].toLowerCase()}`],
  [/^sweep berhenti terdengar ±(.+)$/, (m) => `sweep stopped being audible at ±${num(m[1])}`],
  [/^Kiri: (.+) · Kanan: (.+) · Tengah: (.+) · (.+)$/,
    (m) => `Left: ${translateDevice(m[1])} · Right: ${translateDevice(m[2])} · Center: ${translateDevice(m[3])} · ${translateDevice(m[4])}`],
  [/^(.+) · sweep bukan tes pendengaran medis$/, (m) => `${translateDevice(m[1])} · sweep is not a medical hearing test`],
  // mouse/reaksi/refresh/typing
  [/^tombol (\d+)$/, (m) => `button ${m[1]}`],
  [/^([\d,]+) CPS · (\d+) klik$/, (m) => `${num(m[1])} CPS · ${m[2]} clicks`],
  [/^(\d+) detik · sentuh \(tak sebanding mouse\)$/, (m) => `${m[1]} seconds · touch (not comparable to mouse)`],
  [/^(\d+) detik · mouse$/, (m) => `${m[1]} seconds · mouse`],
  [/^(\d+) ms rata-rata (\d+)$/, (m) => `${m[1]} ms average of ${m[2]}`],
  [/^Mode (.+) · terbaik (\d+) ms$/, (m) => `${cap(translateDevice(cap(m[1])))} mode · best ${m[2]} ms`],
  [/^(\d+) Hz terukur di browser$/, (m) => `${m[1]} Hz measured in the browser`],
  [/^Sebaran stabil (\d+)–(\d+) Hz · (\d+) frame drop dari (\d+) frame$/,
    (m) => `Stable spread ${m[1]}–${m[2]} Hz · ${m[3]} frame drops of ${m[4]} frames`],
  [/^(\d+) WPM · akurasi (\d+)%$/, (m) => `${m[1]} WPM · accuracy ${m[2]}%`],
  [/^(.+) · (\d+) detik · (.+)$/, (m) => `${translateDevice(m[1])} · ${m[2]} seconds · ${translateDevice(m[3])}`],
  // keyboard: ringkasan/detail riwayat + sumber sesi
  [/^(\d+)\/(\d+) tombol teruji \((\d+)%\)$/, (m) => `${m[1]}/${m[2]} keys tested (${m[3]}%)`],
  [/^Layout (.+) · keyboard fisik$/, (m) => `${m[1]} layout · physical keyboard`],
  [/^Layout (.+) · mode sentuh \(bukan pengujian fisik\)$/, (m) => `${m[1]} layout · touch mode (not a physical test)`],
  [/^Layout (.+) · keyboard fisik \+ ketuk visual$/, (m) => `${m[1]} layout · physical keyboard + visual taps`],
];

/** Angka desimal koma Indonesia -> titik Inggris (hanya tampilan EN). */
function num(s: string): string {
  return s.replace(/(\d),(\d)/g, '$1.$2');
}
function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function translateDevice(s: string): string {
  if (!s) return s;
  const exact = EXACT[s];
  if (exact) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = s.match(re);
    if (m) return fn(m);
  }
  return s;
}

/** Baris riwayat/kartu multi-baris: terjemahkan per baris. */
export function translateDeviceText(s: string): string {
  return s.split('\n').map((line) => translateDevice(line)).join('\n');
}

/**
 * Dataset kata Inggris untuk typing-test EN: kata umum sehari-hari
 * dikurasi tangan (bukan salinan daftar situs lain), sejajar peran
 * dataset Indonesia 324 kata. Mode tanda baca/angka dibangkitkan
 * komponen dari daftar ini dengan format angka Inggris.
 */
export const KATA_EN: string[] = (
  'the of and a to in is you that it he was for on are as with his they at ' +
  'be this have from or one had by word but not what all were we when your ' +
  'can said there use an each which she do how their if will up other about ' +
  'out many then them these so some her would make like him into time has ' +
  'look two more write go see number no way could people my than first water ' +
  'been call who oil its now find long down day did get come made may part ' +
  'over new sound take only little work know place year live me back give ' +
  'most very after thing our just name good sentence man think say great ' +
  'where help through much before line right too mean old any same tell boy ' +
  'follow came want show also around form three small set put end does ' +
  'another large must big even such because turn here why ask went men read ' +
  'need land different home us move try kind hand picture again change off ' +
  'play spell air away animal house point page letter mother answer found ' +
  'study still learn should world high every near add food between own below ' +
  'country plant last school father keep tree never start city earth eye ' +
  'light thought head under story saw left few while along might close ' +
  'something seem next hard open example begin life always those both paper ' +
  'together got group often run morning evening window garden market office ' +
  'family friend travel music story letter number picture question answer ' +
  'happy simple quick brown fox jumps lazy dog river mountain summer winter ' +
  'spring autumn coffee breakfast dinner kitchen bedroom village island ' +
  'bridge station airport ticket journey weather sunshine rainbow thunder ' +
  'purple orange yellow silver golden copper iron wooden plastic glass ' +
  'paper pencil notebook computer keyboard screen mouse phone camera watch ' +
  'clock table chair door floor wall roof stairs street corner shop store ' +
  'bank hotel museum library theater cinema concert festival holiday birthday ' +
  'wedding meeting lesson teacher student doctor nurse farmer driver singer ' +
  'writer artist baker tailor hunter fisher sailor pilot captain soldier ' +
  'king queen prince story magic dragon castle forest desert ocean beach'
).split(' ');
