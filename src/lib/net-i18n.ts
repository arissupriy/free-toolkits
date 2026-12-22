// Penerjemah string mesin kategori Jaringan/Sistem/DevOps (English
// Part 3 chunk H): lib devops-pipeline/net-calc/time-pipeline tetap
// menghasilkan pesan Bahasa Indonesia (dikunci tes unit); komponen
// locale en menerjemahkannya di sisi klien lewat peta eksak +
// templat regex di sini — pola yang sama dengan
// sec-pipeline/engine-i18n.ts. String yang tidak dikenal diteruskan
// apa adanya (mis. pesan parser YAML pihak ketiga yang memang
// berbahasa Inggris, atau nama field pengguna).

const EXACT: Record<string, string> = {
  // --- net-calc: kelas alamat khusus ---
  'Broadcast terbatas': 'Limited broadcast',
  'Blok alamat ini (this network)': 'This network block',
  'Privat': 'Private',
  'Ruang alamat bersama (CGNAT)': 'Shared address space (CGNAT)',
  'Penugasan protokol IETF': 'IETF protocol assignments',
  'Dokumentasi (TEST-NET-1)': 'Documentation (TEST-NET-1)',
  'Dokumentasi (TEST-NET-2)': 'Documentation (TEST-NET-2)',
  'Dokumentasi (TEST-NET-3)': 'Documentation (TEST-NET-3)',
  'Dokumentasi': 'Documentation',
  'Dicadangkan': 'Reserved',
  'Tidak ditentukan (unspecified)': 'Unspecified',
  'Unique local (privat)': 'Unique local (private)',
  'Global (publik)': 'Global (public)',
  // --- net-calc: error parser ---
  'Kompresi "::" hanya boleh muncul sekali dalam alamat IPv6.':
    'The "::" compression may appear only once in an IPv6 address.',
  'Alamat IPv6 dengan "::" harus berjumlah tepat 8 grup hextet setelah ekspansi.':
    'An IPv6 address with "::" must total exactly 8 hextet groups after expansion.',
  'IPv4 tertanam hanya sah sebagai 32 bit terakhir alamat IPv6, misalnya ::ffff:192.0.2.1.':
    'Embedded IPv4 is only valid as the last 32 bits of an IPv6 address, e.g. ::ffff:192.0.2.1.',
  'IPv4 tertanam hanya didukung pada alamat IPv4-mapped (::ffff:192.0.2.1) dan IPv4-compatible (::192.0.2.1). Untuk alamat lain, tulis 32 bit terakhir sebagai dua grup hextet.':
    'Embedded IPv4 is only supported on IPv4-mapped (::ffff:192.0.2.1) and IPv4-compatible (::192.0.2.1) addresses. For other addresses, write the last 32 bits as two hextet groups.',
  'Alamat IP kosong — ketik alamat IPv4 atau IPv6 terlebih dahulu.':
    'Empty IP address — type an IPv4 or IPv6 address first.',
  'Zone ID (mis. %eth0) tidak didukung: zone adalah konsep antarmuka host, bukan bagian dari alamat yang dapat dihitung. Hapus bagian "%…" lalu hitung lagi.':
    'Zone IDs (e.g. %eth0) are not supported: a zone is a host-interface concept, not part of a computable address. Remove the "%…" part and calculate again.',
  'Format alamat tidak dikenali — gunakan notasi IPv4 (mis. 192.168.1.1) atau IPv6 (mis. 2001:db8::1).':
    'Unrecognized address format — use IPv4 notation (e.g. 192.168.1.1) or IPv6 (e.g. 2001:db8::1).',
  'Format CIDR harus "alamat/prefix", misalnya 192.168.1.0/24 atau 2001:db8::/64.':
    'CIDR format must be "address/prefix", e.g. 192.168.1.0/24 or 2001:db8::/64.',
  'Kedua endpoint harus satu famili (keduanya IPv4 atau keduanya IPv6). Alamat IPv4-mapped seperti ::ffff:192.0.2.1 dihitung sebagai IPv6.':
    'Both endpoints must be one family (both IPv4 or both IPv6). IPv4-mapped addresses like ::ffff:192.0.2.1 count as IPv6.',
  'Alamat akhir lebih kecil dari alamat awal — periksa urutan endpoint. Tool ini tidak menukar urutan secara diam-diam.':
    'The end address is smaller than the start address — check the endpoint order. This tool does not silently swap them.',
  // --- epoch ---
  'Nilai timestamp harus angka desimal (boleh negatif, pecahan memakai titik), misalnya 1234567890 atau 1234567890.123 — tanpa pemisah ribuan atau satuan.':
    'The timestamp value must be a decimal number (negatives allowed, fractions use a dot), e.g. 1234567890 or 1234567890.123 — no thousands separators or units.',
  'Detik': 'Seconds',
  'Milidetik': 'Milliseconds',
  'Mikrodetik': 'Microseconds',
  'Nanodetik': 'Nanoseconds',
  // --- chmod (permissions.ts) ---
  'String simbolik harus 9 karakter (mis. rwxr-xr-x) atau 10 dengan tipe di depan (mis. drwxr-xr-x).':
    'A symbolic string must be 9 characters (e.g. rwxr-xr-x) or 10 with the type in front (e.g. drwxr-xr-x).',
  'Ekspresi simbolik kosong.': 'Empty symbolic expression.',
  'Salin kelas (mis. g=u) hanya sah dengan operator =.':
    'Copying a class (e.g. g=u) is only valid with the = operator.',
  // --- MAC (mac-address.ts) ---
  'Alamat kosong — tempel atau ketik alamat MAC 48-bit.':
    'Empty address — paste or type a 48-bit MAC address.',
  'Pemisah tercampur (":", "-", ".") — pakai satu gaya notasi saja.':
    'Mixed separators (":", "-", ".") — use a single notation style.',
  '16 digit hex adalah panjang EUI-64 (64 bit), bukan MAC/EUI-48 (12 digit).':
    '16 hex digits is EUI-64 length (64 bits), not MAC/EUI-48 (12 digits).',
  'Prefix OUI kosong — isi 3 oktet pertama, mis. 00:1A:2B.':
    'Empty OUI prefix — fill in the first 3 octets, e.g. 00:1A:2B.',
  'Prefix OUI harus tepat 3 oktet.': 'The OUI prefix must be exactly 3 octets.',
  // --- gitignore ---
  'Pola kustom': 'Custom patterns',
  'Negasi: mengecualikan kembali pola yang sebelumnya cocok. Urutannya penting — negasi harus sesudah pola yang dinegasikan (last-match-wins).':
    'Negation: re-includes paths an earlier pattern matched. Order matters — the negation must come after the pattern it negates (last-match-wins).',
  'Berakhiran / — hanya cocok untuk direktori.':
    'Ends with / — matches directories only.',
  'Diawali / — berjangkar ke direktori tempat .gitignore ini berada, tidak berlaku di subdirektori.':
    'Starts with / — anchored to the directory containing this .gitignore, not valid in subdirectories.',
  'Mengandung wildcard glob (* ? [..]). Tanpa / di depan, pola berlaku di semua kedalaman.':
    'Contains glob wildcards (* ? [..]). Without a leading /, the pattern applies at every depth.',
  'Nama polos: cocok sebagai berkas atau direktori di semua kedalaman.':
    'Plain name: matches as a file or directory at every depth.',
  'Bahasa & Runtime': 'Languages & Runtimes',
  'Framework & Platform': 'Frameworks & Platforms',
  'Editor & IDE': 'Editors & IDEs',
  'Sistem Operasi': 'Operating Systems',
  // --- HTTP: kelas status ---
  'Permintaan diterima, proses berlanjut — respons interim, bukan hasil akhir.':
    'Request received, processing continues — an interim response, not the final result.',
  'Permintaan berhasil diterima, dipahami, dan diterima.':
    'The request was successfully received, understood, and accepted.',
  'Tindakan lanjutan harus diambil untuk menyelesaikan permintaan.':
    'Further action must be taken to complete the request.',
  'Permintaan mengandung sintaks buruk atau tidak dapat dipenuhi — sisi klien.':
    'The request contains bad syntax or cannot be fulfilled — client side.',
  'Server gagal memenuhi permintaan yang tampaknya sah — sisi server.':
    'The server failed to fulfill an apparently valid request — server side.',
  // --- robots/sitemap ---
  'Tidak ada grup yang cocok untuk user-agent ini — semua path diizinkan (robots.txt hanya membatasi agen yang disebut).':
    'No group matches this user-agent — every path is allowed (robots.txt only restricts the agents it names).',
  'Bukan URL absolut http(s) — dikeluarkan dari sitemap.':
    'Not an absolute http(s) URL — excluded from the sitemap.',
  'Duplikat — kemunculan kedua dikeluarkan.':
    'Duplicate — the second occurrence is excluded.',
  // --- user-agent: label klaim + contoh ---
  'Mesin render': 'Rendering engine',
  'Sistem operasi': 'Operating system',
  'Chrome desktop (Windows, tereduksi)': 'Chrome desktop (Windows, reduced)',
  'Chrome Android (tereduksi — model beku "K")': 'Chrome Android (reduced — frozen model "K")',
  'Safari iOS (iPhone)': 'Safari iOS (iPhone)',
  'Firefox desktop (Windows)': 'Firefox desktop (Windows)',
  'Edge (Windows — token Edg/ di atas Chrome/)': 'Edge (Windows — Edg/ token over Chrome/)',
  'Bot yang mengumumkan diri (Googlebot)': 'Self-declared bot (Googlebot)',
  'Token produk yang tidak dikenal parser — tidak ada klaim yang dibuat darinya.':
    'A product token the parser does not recognize — no claim is made from it.',
  'Potongan komentar yang tidak dikenal — diteruskan apa adanya, tidak diklaim sebagai apa pun.':
    'An unrecognized comment fragment — passed through as-is, not claimed as anything.',
  'String hanya membawa token AppleWebKit/ — Blink adalah fork WebKit, jadi token itulah buktinya.':
    'The string only carries the AppleWebKit/ token — Blink is a WebKit fork, so that token is the evidence.',
  'Token "Windows NT 10.0" juga dipakai Windows 11 — string tidak dapat membedakannya.':
    'The "Windows NT 10.0" token is also used by Windows 11 — the string cannot tell them apart.',
  'Bowser mengklasifikasikan platform string ini sebagai bot dari tokennya.':
    'Bowser classifies this string\'s platform as a bot from its tokens.',
  'Versi dibekukan UA Reduction: bagian build/patch ditampilkan 0.0.0. Versi persis di balik angka mayor ini tidak dapat diketahui dari string.':
    'Version frozen by UA Reduction: the build/patch parts show as 0.0.0. The exact version behind this major number cannot be known from the string.',
  'Model perangkat dibekukan UA Reduction menjadi penanda "K". Model ponsel TIDAK dapat diidentifikasi dari string ini — parser yang mengklaim sebaliknya sedang mengarang.':
    'Device model frozen by UA Reduction into the "K" marker. The phone model can NOT be identified from this string — a parser claiming otherwise is making it up.',
  'Versi Android pada string tereduksi dibekukan di 10 oleh UA Reduction, apa pun versi Android sebenarnya.':
    'The Android version in a reduced string is frozen at 10 by UA Reduction, whatever the real Android version is.',
  'Token platform dibekukan: Windows 11 mengirim token yang sama persis, jadi string ini tidak membuktikan Windows 10.':
    'Frozen platform token: Windows 11 sends the exact same token, so this string does not prove Windows 10.',
  'Versi macOS pada string Chrome desktop tereduksi dibekukan di 10.15.7 oleh UA Reduction.':
    'The macOS version in a reduced Chrome desktop string is frozen at 10.15.7 by UA Reduction.',
  'String ini MENGAKU sebagai bot/crawler lewat token tersebut. Itu klaim di dalam string — siapa pun dapat menulisnya, dan bot sungguhan juga dapat menyamar sebagai browser. Bukan verifikasi identitas.':
    'This string CLAIMS to be a bot/crawler via that token. That is a claim inside the string — anyone can write it, and a real bot can also pose as a browser. Not identity verification.',
  // --- user-agent: catatan token ---
  'Token kompatibilitas historis: hampir semua browser modern memakainya sejak perang browser era Netscape. Ia TIDAK berarti browser ini Mozilla/Netscape.':
    'Historical compatibility token: nearly every modern browser uses it since the Netscape-era browser wars. It does NOT mean this browser is Mozilla/Netscape.',
  'Token mesin WebKit. Chrome/Edge memakainya walau mesinnya Blink (fork WebKit) — token ini bukti garis keturunan, bukan nama mesin yang berjalan.':
    'WebKit engine token. Chrome/Edge carry it even though their engine is Blink (a WebKit fork) — this token is lineage evidence, not the name of the running engine.',
  'Token mesin Gecko milik Firefox. Banyak browser non-Firefox menulis "like Gecko" di komentar demi kompatibilitas situs lama.':
    'Firefox\'s Gecko engine token. Many non-Firefox browsers write "like Gecko" in the comment for old-site compatibility.',
  'Mesin Internet Explorer lama. Kemunculannya berarti mode kompatibilitas IE atau aplikasi tertanam lama.':
    'The old Internet Explorer engine. Its presence means IE compatibility mode or an old embedded app.',
  'Mesin Opera lama (sebelum Opera beralih ke Blink pada 2013).':
    'The old Opera engine (before Opera switched to Blink in 2013).',
  'Token Microsoft Edge modern (Chromium). Inilah bukti Edge yang sebenarnya — string Edge juga membawa token Chrome/ dan Safari/ untuk kompatibilitas.':
    'Modern Microsoft Edge token (Chromium). This is the real Edge evidence — an Edge string also carries Chrome/ and Safari/ tokens for compatibility.',
  'Token Microsoft Edge lama (EdgeHTML, sebelum Chromium).':
    'Old Microsoft Edge token (EdgeHTML, before Chromium).',
  'Token Opera modern. String Opera juga membawa Chrome/ dan Safari/; OPR/ adalah bukti yang menentukan.':
    'Modern Opera token. An Opera string also carries Chrome/ and Safari/; OPR/ is the deciding evidence.',
  'Chrome di iOS. Mesinnya tetap WebKit (kewajiban platform Apple) walau mereknya Chrome.':
    'Chrome on iOS. Its engine is still WebKit (an Apple platform requirement) despite the Chrome brand.',
  'Firefox di iOS. Mesinnya tetap WebKit (kewajiban platform Apple) walau mereknya Firefox.':
    'Firefox on iOS. Its engine is still WebKit (an Apple platform requirement) despite the Firefox brand.',
  'Token Firefox. Versi yang tertulis di sini adalah versi Firefox yang sebenarnya.':
    'Firefox token. The version written here is the actual Firefox version.',
  'Samsung Internet di perangkat Samsung; berbasis Chromium tetapi token inilah buktinya.':
    'Samsung Internet on Samsung devices; Chromium-based, but this token is the evidence.',
  'Yandex Browser; berbasis Chromium dengan token pembeda ini.':
    'Yandex Browser; Chromium-based with this distinguishing token.',
  'Vivaldi; berbasis Chromium. Sebagian versi Vivaldi sengaja tidak mengirim token ini dan tampil sebagai Chrome.':
    'Vivaldi; Chromium-based. Some Vivaldi versions deliberately do not send this token and appear as Chrome.',
  'Build Chromium murni (basis open-source Chrome) atau browser turunan yang memakai token ini.':
    'A pure Chromium build (Chrome\'s open-source base) or a derivative browser using this token.',
  'Token Chrome — tetapi juga dibawa SEMUA browser berbasis Chromium (Edge, Opera, Brave, Vivaldi…). Chrome murni hanya dapat disimpulkan bila tidak ada token browser lain yang lebih spesifik.':
    'Chrome token — but carried by ALL Chromium-based browsers too (Edge, Opera, Brave, Vivaldi…). Pure Chrome can only be concluded when no more specific browser token exists.',
  'Pembawa versi Safari yang sebenarnya. Token Safari/ di belakangnya membawa nomor build WebKit, BUKAN versi Safari.':
    'Carries the actual Safari version. The Safari/ token after it carries the WebKit build number, NOT the Safari version.',
  'Token Safari generik yang juga dikirim browser Chromium untuk kompatibilitas. Nomor sesudahnya adalah build WebKit, bukan versi Safari (lihat token Version/).':
    'Generic Safari token also sent by Chromium browsers for compatibility. The number after it is the WebKit build, not the Safari version (see the Version/ token).',
  'Penanda perangkat bergerak pada string ini.':
    'A mobile-device marker in this string.',
  'Token yang MENGAKU sebagai Googlebot. Klaim di dalam string dapat dipalsukan siapa pun — Google memverifikasi crawler-nya lewat DNS terbalik, bukan lewat string ini.':
    'A token CLAIMING to be Googlebot. Claims inside the string can be forged by anyone — Google verifies its crawler via reverse DNS, not via this string.',
  'Token yang mengaku sebagai bot/crawler. Itu klaim string, bukan verifikasi identitas.':
    'A token claiming to be a bot/crawler. That is a string claim, not identity verification.',
  'Klaim Windows 10 — TETAPI Windows 11 juga mengirim token yang persis sama (platform dibekukan). String ini tidak dapat membedakan Windows 10 dan 11.':
    'A Windows 10 claim — BUT Windows 11 sends the exact same token (frozen platform). This string cannot distinguish Windows 10 from 11.',
  'Klaim versi Windows keluarga NT (6.1 = Windows 7, 6.3 = Windows 8.1, 10.0 = Windows 10/11).':
    'A Windows NT-family version claim (6.1 = Windows 7, 6.3 = Windows 8.1, 10.0 = Windows 10/11).',
  'Penanda arsitektur 64-bit (WOW64 = browser 32-bit di Windows 64-bit).':
    '64-bit architecture marker (WOW64 = a 32-bit browser on 64-bit Windows).',
  'Platform Mac desktop.': 'Mac desktop platform.',
  'Klaim macOS. Pada string Chrome desktop modern nilainya dibekukan di 10_15_7 oleh UA Reduction, apa pun versi macOS sebenarnya.':
    'A macOS claim. In modern Chrome desktop strings the value is frozen at 10_15_7 by UA Reduction, whatever the real macOS version is.',
  'Klaim Android. Pada string Chrome Android modern versinya dibekukan menjadi "Android 10" oleh UA Reduction.':
    'An Android claim. In modern Chrome Android strings the version is frozen to "Android 10" by UA Reduction.',
  'Model perangkat DIBEKUKAN: huruf "K" adalah penanda UA Reduction yang menggantikan nama model ponsel sebenarnya. Model TIDAK dapat diidentifikasi dari string ini.':
    'Device model FROZEN: the letter "K" is the UA Reduction marker replacing the real phone model name. The model can NOT be identified from this string.',
  'Klaim keluarga perangkat Apple. Model persisnya (mis. iPhone seri berapa) tidak pernah tertulis di UA.':
    'An Apple device-family claim. The exact model (e.g. which iPhone series) is never written in the UA.',
  'Klaim versi iOS; garis bawah adalah pemisah versi (18_0 = 18.0).':
    'An iOS version claim; underscores are version separators (18_0 = 18.0).',
  'Platform Linux (juga menjadi awalan string Android).':
    'Linux platform (also the prefix of Android strings).',
  'Sistem jendela X11 pada Unix/Linux desktop.':
    'The X11 window system on Unix/Linux desktops.',
  'Frasa kompatibilitas historis: KHTML (mesin Konqueror) adalah leluhur WebKit; "like Gecko" ditulis agar situs lama melayani string ini seperti Firefox.':
    'Historical compatibility phrase: KHTML (the Konqueror engine) is WebKit\'s ancestor; "like Gecko" is written so old sites serve this string like Firefox.',
  'Penanda kompatibilitas yang biasa mendahului token bot/crawler.':
    'A compatibility marker that usually precedes bot/crawler tokens.',
  'URL informasi yang dicantumkan penulis string (umum pada bot yang mengumumkan diri).':
    'An information URL stated by the string\'s author (common on self-declared bots).',
  'Potongan komentar yang mengaku bot/crawler — klaim string, bukan verifikasi.':
    'A comment fragment claiming bot/crawler — a string claim, not verification.',
  // --- compose: alasan cakupan ---
  'Bernilai kosong (null) di berkas — tidak menghasilkan flag apa pun.':
    'Empty value (null) in the file — produces no flag at all.',
  'Bentuk objek (path init kustom) — flag --init memakai init bawaan Docker.':
    'Object form (custom init path) — the --init flag uses Docker\'s built-in init.',
  'Nilai restart bukan string yang dikenal.':
    'The restart value is not a recognized string.',
  'mode: host tidak punya padanan -p (port berada di namespace host).':
    'mode: host has no -p equivalent (the port lives in the host namespace).',
  'Entri ports bentuk panjang tanpa target.': 'Long-form ports entry without a target.',
  'Entri ports dengan bentuk tidak dikenal.': 'Ports entry with an unrecognized form.',
  'Entri volumes bentuk panjang tanpa target.': 'Long-form volumes entry without a target.',
  'volume.nocopy/subpath bergantung versi Docker — dihasilkan sebagai --mount dasar tanpa opsi itu.':
    'volume.nocopy/subpath depend on the Docker version — emitted as a basic --mount without those options.',
  'bind.create_host_path tidak punya padanan --mount di docker run.':
    'bind.create_host_path has no --mount equivalent in docker run.',
  'Entri volumes dengan bentuk tidak dikenal.': 'Volumes entry with an unrecognized form.',
  'Nilai mengandung ${...} — interpolasi variabel Compose TIDAK diselesaikan converter; nilai diteruskan apa adanya untuk diekspansi shell/host.':
    'Value contains ${...} — Compose variable interpolation is NOT resolved by the converter; the value is passed as-is for the shell/host to expand.',
  'Nilai kosong (KEY tanpa =) diteruskan sebagai -e KEY: diambil dari environment host saat perintah dijalankan.':
    'Empty value (KEY without =) passed as -e KEY: taken from the host environment when the command runs.',
  'Bentuk objek dengan required: false — docker run tidak punya padanan: perintah gagal bila berkas tidak ada.':
    'Object form with required: false — docker run has no equivalent: the command fails if the file is missing.',
  'Bentuk test healthcheck tidak dikenal.': 'Unrecognized healthcheck test form.',
  'test bentuk string diperlakukan sebagai perintah shell (CMD-SHELL).':
    'String-form test treated as a shell command (CMD-SHELL).',
  'Bentuk gpus kompleks — gunakan device_requests; lihat catatan device_requests.':
    'Complex gpus form — use device_requests; see the device_requests note.',
  'Sebagian device_requests diterjemahkan ke --device-request; options per perangkat tidak punya padanan flag tunggal.':
    'Part of device_requests translated to --device-request; per-device options have no single-flag equivalent.',
  'Diterjemahkan ke --device-request; semantik Compose untuk device_requests lebih kaya daripada satu flag — periksa kebutuhan driver/capabilities-mu.':
    'Translated to --device-request; Compose device_requests semantics are richer than one flag — check your driver/capabilities needs.',
  'Diterjemahkan ke --link, tetapi links adalah fitur legacy yang diabaikan Compose modern — pertimbangkan jaringan bersama sebagai gantinya.':
    'Translated to --link, but links is a legacy feature modern Compose ignores — consider a shared network instead.',
  'Diabaikan: network_mode sudah menetapkan mode jaringan service ini.':
    'Ignored: network_mode already sets this service\'s network mode.',
  'Hanya jaringan default — docker run memakai jaringan bawaannya.':
    'Only the default network — docker run uses its built-in network.',
  'Jaringan bernama memerlukan docker network create terlebih dahulu (lihat prasyarat).':
    'A named network requires docker network create first (see prerequisites).',
  'entrypoint bentuk array digabung menjadi satu string --entrypoint; bentuk exec persisnya dapat berbeda.':
    'Array-form entrypoint joined into one --entrypoint string; the exact exec form may differ.',
  'docker run tidak menunggu dependensi (service_started/service_healthy/service_completed_successfully). Jalankan service dalam urutan dependensi secara manual.':
    'docker run does not wait for dependencies (service_started/service_healthy/service_completed_successfully). Run services in dependency order manually.',
  'Memerlukan docker build terpisah + tag image. Converter TIDAK menebak nama image dari nama service.':
    'Requires a separate docker build + image tag. The converter does NOT guess an image name from the service name.',
  'Secrets memerlukan mekanisme berkas/Swarm. TIDAK diubah menjadi -e atau bind volume — itu akan membocorkan isi secret ke environment/inspect container.':
    'Secrets require a file/Swarm mechanism. NOT converted to -e or a bind volume — that would leak secret contents into the container environment/inspect.',
  'Field secrets TIDAK diterjemahkan dengan sengaja: mengubah secret menjadi variabel environment atau bind volume tanpa desain ulang adalah risiko keamanan besar.':
    'The secrets field is deliberately NOT translated: turning a secret into an environment variable or bind volume without a redesign is a major security risk.',
  'Configs memerlukan mekanisme berkas/Swarm; tidak ada flag docker run yang setara.':
    'Configs require a file/Swarm mechanism; no equivalent docker run flag exists.',
  'Semantik orchestrator/Swarm (replicas, update, resources tingkat swarm) — bukan konsep satu docker run.':
    'Orchestrator/Swarm semantics (replicas, update, swarm-level resources) — not a single docker run concept.',
  'Aktivasi selektif milik Compose; docker run selalu menjalankan perintah yang kamu berikan.':
    'Selective activation belongs to Compose; docker run always runs the command you give it.',
  'Kebijakan pull per service tidak diterjemahkan converter — docker run menarik image sesuai kebijakannya sendiri.':
    'Per-service pull policy is not translated by the converter — docker run pulls images under its own policy.',
  'gMSA/credential spec Windows tidak punya padanan flag docker run umum.':
    'Windows gMSA/credential specs have no common docker run flag equivalent.',
  'Watch/sync mode pengembangan Compose — tidak relevan untuk satu perintah run.':
    'Compose develop watch/sync mode — not relevant to a single run command.',
  'extends/fragments adalah pewarisan berkas Compose; converter bekerja pada service apa adanya tanpa menyelesaikan extends.':
    'extends/fragments are Compose file inheritance; the converter works on the service as-is without resolving extends.',
  'Anotasi OCI tidak punya flag docker run (bukan label).':
    'OCI annotations have no docker run flag (they are not labels).',
  'Hook siklus hidup Compose tidak punya padanan docker run.':
    'Compose lifecycle hooks have no docker run equivalent.',
  'Service berbasis provider eksternal — bukan container docker run biasa.':
    'External-provider-based service — not an ordinary docker run container.',
  'scale adalah field usang; jumlah replika tidak dapat dinyatakan satu perintah docker run.':
    'scale is a deprecated field; a replica count cannot be expressed by one docker run command.',
  'Field tidak dikenal converter — bukan field Compose yang dikenali, atau belum didukung. Periksa ejaan; field ini TIDAK diterjemahkan dan tidak diabaikan diam-diam.':
    'Field unknown to the converter — not a recognized Compose field, or not yet supported. Check the spelling; this field is NOT translated and not silently ignored.',
  'Service ini hanya punya build: tanpa image — bangun dulu (docker build) lalu jalankan hasilnya; converter tidak menghasilkan perintah run.':
    'This service only has build: without image — build first (docker build) then run the result; the converter produces no run command.',
  'Service tanpa image: perintah run tidak lengkap — tambahkan image pada service atau jalankan dengan image pilihanmu.':
    'Service without image: the run command is incomplete — add an image to the service or run it with an image of your choice.',
  'Tidak diisi di berkas — nama service dipakai sebagai --name (pilihan converter; Compose menamai container <proyek>-<service>-1).':
    'Not set in the file — the service name is used as --name (a converter choice; Compose names containers <project>-<service>-1).',
  'Berkas kosong — tempel isi docker-compose.yml terlebih dahulu.':
    'Empty file — paste your docker-compose.yml contents first.',
  'Berkas mengandung lebih dari satu dokumen YAML — Compose adalah satu dokumen. Gabung atau pilih satu dokumen.':
    'The file contains more than one YAML document — Compose is a single document. Merge them or pick one document.',
  'Dokumen YAML teratas harus berupa mapping (services:, volumes:, …).':
    'The top-level YAML document must be a mapping (services:, volumes:, …).',
  'Obsolete pada Compose modern — diabaikan oleh spesifikasi saat ini, bukan diterjemahkan.':
    'Obsolete in modern Compose — ignored by the current specification, not translated.',
  'include menggabungkan berkas Compose lain — di luar cakupan satu berkas converter ini.':
    'include merges other Compose files — outside this single-file converter\'s scope.',
  'Nama project memengaruhi penamaan bawaan Compose; tidak diterjemahkan ke perintah run.':
    'The project name affects Compose default naming; not translated into the run command.',
  'Tidak ada mapping services: di dokumen — ini bukan berkas Compose yang dapat dikonversi.':
    'No services: mapping in the document — this is not a convertible Compose file.',
  'Isi service bukan mapping — tidak dapat dikonversi.':
    'The service body is not a mapping — cannot be converted.',
};

const TEMPLATES: Array<[RegExp, (...m: string[]) => string]> = [
  // net-calc
  [/^Alamat IPv4 harus terdiri dari 4 oktet dipisah titik \(diterima (\d+) bagian\)\.$/,
    (n) => `An IPv4 address must consist of 4 dot-separated octets (got ${n} parts).`],
  [/^Oktet "(.+)" tidak sah: harus angka desimal 0–255 tanpa tanda atau spasi\.$/,
    (p) => `Octet "${p}" is invalid: it must be a decimal number 0–255 with no sign or spaces.`],
  [/^Oktet "(.+)" memakai leading zero — bentuk ini ambigu \(oktal historis\) dan ditolak\. Tulis "(.+)"\.$/,
    (p, c) => `Octet "${p}" uses a leading zero — that form is ambiguous (historical octal) and is rejected. Write "${c}".`],
  [/^Oktet "(.+)" melebihi 255\.$/, (p) => `Octet "${p}" exceeds 255.`],
  [/^Grup hextet "(.+)" tidak sah: harus 1–4 digit heksadesimal\.$/,
    (g) => `Hextet group "${g}" is invalid: it must be 1–4 hexadecimal digits.`],
  [/^Alamat IPv6 tanpa "::" harus terdiri dari 8 grup hextet \(diterima (\d+)\)\.$/,
    (n) => `An IPv6 address without "::" must consist of 8 hextet groups (got ${n}).`],
  [/^Prefix "(.+)" harus bilangan bulat 0–(\d+) untuk IPv(\d)\.$/,
    (r, max, f) => `Prefix "${r}" must be an integer 0–${max} for IPv${f}.`],
  [/^Prefix (\d+) di luar rentang 0–(\d+) untuk IPv(\d)\.$/,
    (n, max, f) => `Prefix ${n} is outside the range 0–${max} for IPv${f}.`],
  // epoch suggestion
  [/^Nilai ini berukuran (\d+) digit — perkiraan magnitudo menyarankan (\S+) untuk instant di era sekarang\. Ini hanya perkiraan dari jumlah digit, bukan kepastian: satuan yang berlaku tetap yang kamu pilih\.$/,
    (d, unit) => `This value has ${d} digits — a magnitude estimate suggests ${EXACT[unit[0].toUpperCase() + unit.slice(1)]?.toLowerCase() ?? unit} for a present-era instant. This is only an estimate from the digit count, not a certainty: the unit that applies is still the one you choose.`],
  // chmod
  [/^“(.+)” bukan mode oktal — mode oktal hanya berisi digit 0–7 \(3 atau 4 digit, mis\. 755 atau 4755\)\.$/,
    (r) => `"${r}" is not an octal mode — an octal mode contains only digits 0–7 (3 or 4 digits, e.g. 755 or 4755).`],
  [/^Digit 8\/9 pada “(.+)” tidak sah dalam oktal — setiap digit mode hanya boleh 0–7 \(r=4, w=2, x=1 per kelas\)\.$/,
    (s) => `Digits 8/9 in "${s}" are invalid in octal — each mode digit may only be 0–7 (r=4, w=2, x=1 per class).`],
  [/^Mode oktal harus 3 digit \(755\) atau 4 digit dengan bit khusus \(4755\) — “(.+)” berdigit (\d+)\.$/,
    (s, n) => `An octal mode must be 3 digits (755) or 4 digits with special bits (4755) — "${s}" has ${n} digits.`],
  [/^Posisi baca \(r\) kelas (\S+) harus 'r' atau '-', bukan '(.+)'\.$/,
    (k, c) => `The read (r) position of class ${k} must be 'r' or '-', not '${c}'.`],
  [/^Posisi tulis \(w\) kelas (\S+) harus 'w' atau '-', bukan '(.+)'\.$/,
    (k, c) => `The write (w) position of class ${k} must be 'w' or '-', not '${c}'.`],
  [/^Posisi eksekusi kelas (\S+) harus 'x', '-', atau '(.+)' \(bit khusus\), bukan '(.+)'\.$/,
    (k, sp, c) => `The execute position of class ${k} must be 'x', '-', or '${sp}' (special bit), not '${c}'.`],
  [/^Klausa “(.+)” tidak mengikuti bentuk who\+operator\+izin\. Subset yang didukung: (.+)$/,
    (c, sub) => `Clause "${c}" does not follow the who+operator+permissions form. Supported subset: ${translateNet(sub)}`],
  [/^Izin “(.+)” di luar subset\. Subset yang didukung: (.+)$/,
    (p, sub) => `Permissions "${p}" are outside the subset. Supported subset: ${translateNet(sub)}`],
  [/^klausa dipisah koma; who = u, g, o, a, atau kosong \(= a\); operator \+, -, =; izin r, w, x, X \(eksekusi bersyarat\), s \(setuid\/setgid\), t \(sticky\); dan salin kelas tunggal \(mis\. g=u\)$/,
    () => 'clauses separated by commas; who = u, g, o, a, or empty (= a); operators +, -, =; permissions r, w, x, X (conditional execute), s (setuid/setgid), t (sticky); and single-class copy (e.g. g=u)'],
  // MAC
  [/^“(.+)” punya 8 oktet — itu panjang EUI-64 \(64 bit\), bukan MAC\/EUI-48 \(6 oktet\)\.$/,
    (s) => `"${s}" has 8 octets — that is EUI-64 length (64 bits), not MAC/EUI-48 (6 octets).`],
  [/^Alamat MAC butuh 6 oktet terpisah "(.+)" — “(.+)” punya (\d+) bagian\.$/,
    (sep, s, n) => `A MAC address needs 6 octets separated by "${sep}" — "${s}" has ${n} parts.`],
  [/^Karakter “(.+)” pada oktet (\d+) bukan digit hex \(0–9, A–F\)\.$/,
    (c, i) => `Character "${c}" in octet ${i} is not a hex digit (0–9, A–F).`],
  [/^Oktet (\d+) \(“(.+)”\) harus tepat 2 digit hex\.$/,
    (i, p) => `Octet ${i} ("${p}") must be exactly 2 hex digits.`],
  [/^“(.+)” punya 4 grup dot — itu panjang EUI-64 \(64 bit\), bukan MAC\/EUI-48 \(3 grup\)\.$/,
    (s) => `"${s}" has 4 dot groups — that is EUI-64 length (64 bits), not MAC/EUI-48 (3 groups).`],
  [/^Notasi dot \(Cisco\) butuh 3 grup berisi 4 digit hex — “(.+)” punya (\d+) grup\.$/,
    (s, n) => `Dot notation (Cisco) needs 3 groups of 4 hex digits — "${s}" has ${n} groups.`],
  [/^Karakter “(.+)” pada grup (\d+) bukan digit hex \(0–9, A–F\)\.$/,
    (c, i) => `Character "${c}" in group ${i} is not a hex digit (0–9, A–F).`],
  [/^Grup dot (\d+) \(“(.+)”\) harus tepat 4 digit hex\.$/,
    (i, p) => `Dot group ${i} ("${p}") must be exactly 4 hex digits.`],
  [/^Karakter “(.+)” bukan digit hex \(0–9, A–F\) dan bukan pemisah yang dikenal\.$/,
    (c) => `Character "${c}" is not a hex digit (0–9, A–F) and not a recognized separator.`],
  [/^Notasi plain butuh tepat 12 digit hex — “(.+)” berdigit (\d+)\.$/,
    (s, n) => `Plain notation needs exactly 12 hex digits — "${s}" has ${n} digits.`],
  [/^Prefix OUI harus 3 oktet hex terpisah "(.+)" — “(.+)” tidak sesuai\.$/,
    (sep, s) => `The OUI prefix must be 3 hex octets separated by "${sep}" — "${s}" does not match.`],
  [/^Prefix OUI “(.+)” tidak dikenal — pakai bentuk 00:1A:2B atau 001A2B\.$/,
    (s) => `OUI prefix "${s}" not recognized — use the form 00:1A:2B or 001A2B.`],
  // HTTP unknown code
  [/^Kode (\d+) tidak terdaftar pada snapshot registry IANA yang dibekukan tool ini\. Menurut RFC 9110, penerima memperlakukan kode tak dikenal sebagai anggota kelasnya: (\S+) \((.+)\) — setara semantik kode (\d+)00 untuk kelas itu\. Kode di luar registry dapat berupa kode vendor\/CDN atau kode pribadi — ia bukan kode IANA\.$/,
    (code, label, title, digit) => `Code ${code} is not registered in the IANA registry snapshot frozen into this tool. Per RFC 9110, recipients treat an unknown code as a member of its class: ${label} (${title}) — semantically equivalent to code ${digit}00 for that class. Codes outside the registry may be vendor/CDN or private codes — they are not IANA codes.`],
  // robots/sitemap
  [/^Grup "(.+)" berlaku, tetapi tidak ada rule yang cocok dengan path ini — diizinkan\.$/,
    (a) => `Group "${a}" applies, but no rule matches this path — allowed.`],
  [/^Rule terpanjang yang cocok: (Allow|Disallow): (.+) \((\d+) oktet\) — (diizinkan|diblokir) untuk agen "(.+)"\.$/,
    (type, path, len, verdict, agent) => `Longest matching rule: ${type}: ${path} (${len} bytes) — ${verdict === 'diizinkan' ? 'allowed' : 'blocked'} for agent "${agent}".`],
  [/^URL melebihi (\d+) karakter — dikeluarkan dari sitemap\.$/,
    (n) => `URL exceeds ${n} characters — excluded from the sitemap.`],
  [/^Host berbeda \((.+) ≠ (.+)\) — satu sitemap harus satu host; dikeluarkan\.$/,
    (h, host) => `Different host (${h} ≠ ${host}) — one sitemap must be one host; excluded.`],
  // compose dynamic
  [/^Durasi "(.+)" tidak dikenali converter — --stop-timeout \(detik\) tidak dihasilkan\.$/,
    (d) => `Duration "${d}" not recognized by the converter — --stop-timeout (seconds) not produced.`],
  [/^Sub-field tidak diterjemahkan: (.+)\.$/,
    (f) => `Untranslated sub-fields: ${f}.`],
  [/^docker run hanya melampirkan satu jaringan saat start \((.+)\); (\d+) jaringan lain disambungkan lewat prasyarat docker network connect sesudahnya\.$/,
    (first, n) => `docker run attaches only one network at start (${first}); ${n} other network(s) are connected via docker network connect prerequisites afterwards.`],
  [/^Field ekstensi (.+) diabaikan sesuai Compose Specification \(memang dirancang untuk diabaikan tool\)\.$/,
    (f) => `Extension fields ${f} ignored per the Compose Specification (they are designed to be ignored by tools).`],
  [/^Deklarasi (\S+) tingkat atas memerlukan mekanisme berkas\/Swarm — tidak diterjemahkan; service yang memakainya tercantum di panelnya masing-masing\.$/,
    (k) => `Top-level ${k} declarations require a file/Swarm mechanism — not translated; services using them are listed in their own panels.`],
  [/^Service (.+): field ekstensi (.+) diabaikan sesuai Compose Specification\.$/,
    (svc, f) => `Service ${svc}: extension fields ${f} ignored per the Compose Specification.`],
];

/** Terjemahkan satu string mesin ID -> EN; tak dikenal = apa adanya. */
export function translateNet(text: string): string {
  if (!text) return text;
  const exact = EXACT[text];
  if (exact !== undefined) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = re.exec(text);
    if (m) return fn(...m.slice(1));
  }
  return text;
}
