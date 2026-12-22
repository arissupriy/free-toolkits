// Terjemahan EN pesan engine sec-lite/sec-core (Go): judul/deskripsi/
// remediasi/bukti/snippet temuan + pesan galat berbahasa Indonesia dari
// wasm/pkg/seclite & seccore diterjemahkan di sisi klien saat
// options.locale === 'en' (pola kamus i18n bertahap; kunci = string
// Indonesia sumber). Cakupan chunk F: cookie/cors/cvss/dockerfile/
// email-auth/headers/har/lockfile; chunk G: pii/secret/security-txt/
// sri/webserver/saml/sbom/x509. String statis = kamus exact; string
// berparameter (nama cookie/service/paket, nilai header) = pola regex
// berurutan spesifik→umum. Nilai pengguna tidak disentuh selain fragmen
// bahasa pada templatnya. Pesan pustaka pihak ketiga (go-cvss, parser
// JSON/YAML) diteruskan apa adanya sesudah awalan Indonesianya diterjemahkan.
import type { SecAuditReport, SecJobResponse } from './types';

const EXACT: Record<string, string> = {
  // Umum / galat
  'Tidak ada tindakan.': 'No action needed.',
  'masukan kosong': 'empty input',
  'header tidak ditemukan': 'header not found',
  'Respons worker bukan JSON laporan yang valid.': 'The worker response is not a valid report JSON.',
  // Cookie
  'Tempel minimal satu baris Set-Cookie (mis. dari DevTools → Network → Response Headers).':
    'Paste at least one Set-Cookie line (e.g. from DevTools → Network → Response Headers).',
  'Secure tidak ada': 'Secure missing',
  'Tanpa Secure, cookie dikirim juga lewat http: dan bisa disadap/diubah di jaringan.':
    'Without Secure, the cookie is also sent over http: and can be intercepted/modified on the network.',
  'Tambahkan flag Secure pada Set-Cookie.': 'Add the Secure flag to Set-Cookie.',
  'HttpOnly tidak ada': 'HttpOnly missing',
  'Tanpa HttpOnly, JavaScript bisa membaca cookie lewat document.cookie — XSS menjadi pencurian sesi.':
    'Without HttpOnly, JavaScript can read the cookie via document.cookie — XSS becomes session theft.',
  'Tambahkan flag HttpOnly (kecuali cookie memang harus dibaca JS — dan itu seharusnya tidak untuk sesi).':
    'Add the HttpOnly flag (unless the cookie truly must be read by JS — and a session cookie should not be).',
  'SameSite tidak ada': 'SameSite missing',
  'Tanpa SameSite, browser memakai default Lax — tapi eksplisit lebih aman dan konsisten antar browser.':
    'Without SameSite, browsers use the Lax default — but explicit is safer and consistent across browsers.',
  'Tambahkan SameSite=Lax (atau Strict untuk cookie yang hanya dipakai di situs sendiri).':
    'Add SameSite=Lax (or Strict for cookies only used on your own site).',
  'SameSite=None tanpa Secure': 'SameSite=None without Secure',
  'SameSite=None WAJIB disertai Secure — tanpanya browser modern MENOLAK cookie ini sepenuhnya.':
    'SameSite=None MUST be accompanied by Secure — without it, modern browsers REJECT this cookie entirely.',
  'Tambahkan Secure, atau ubah SameSite menjadi Lax.': 'Add Secure, or change SameSite to Lax.',
  'SameSite=None + Secure diizinkan — cookie lintas situs. Pastikan memang diperlukan (mis. iframe/embed pihak ketiga).':
    'SameSite=None + Secure is allowed — a cross-site cookie. Make sure it is really needed (e.g. third-party iframe/embed).',
  'Pastikan cookie ini memang harus lintas situs; bila tidak, pakai SameSite=Lax.':
    'Make sure this cookie really must be cross-site; if not, use SameSite=Lax.',
  'SameSite diatur dengan nilai yang aman.': 'SameSite is set to a safe value.',
  'Nilai SameSite selain Lax/Strict/None diabaikan browser — cookie berperilaku seperti tanpa SameSite.':
    'SameSite values other than Lax/Strict/None are ignored by browsers — the cookie behaves as if SameSite were absent.',
  'Ganti dengan SameSite=Lax atau Strict.': 'Replace it with SameSite=Lax or Strict.',
  '__Host- tanpa Secure': '__Host- without Secure',
  'Prefix __Host- mensyaratkan Secure — tanpanya browser menolak cookie ini.':
    'The __Host- prefix requires Secure — without it, browsers reject this cookie.',
  'Tambahkan Secure.': 'Add Secure.',
  'Prefix __Host- melarang atribut Domain — tanpanya browser menolak cookie ini.':
    'The __Host- prefix forbids the Domain attribute — with it, browsers reject this cookie.',
  'Hapus atribut Domain.': 'Remove the Domain attribute.',
  'Prefix __Host- mensyaratkan Path=/ — tanpanya browser menolak cookie ini.':
    'The __Host- prefix requires Path=/ — without it, browsers reject this cookie.',
  'Ubah Path menjadi /.': 'Change Path to /.',
  '__Host- + Secure + Path=/ + tanpa Domain': '__Host- + Secure + Path=/ + no Domain',
  'Prefix __Host- memenuhi semua syarat — cookie terkunci ke host ini.':
    'The __Host- prefix meets all requirements — the cookie is locked to this host.',
  '__Secure- tanpa Secure': '__Secure- without Secure',
  'Prefix __Secure- mensyaratkan Secure — tanpanya browser menolak cookie ini.':
    'The __Secure- prefix requires Secure — without it, browsers reject this cookie.',
  'Prefix __Secure- memenuhi syarat Secure.': 'The __Secure- prefix meets the Secure requirement.',
  'tanpa Expires/Max-Age': 'no Expires/Max-Age',
  'Cookie sesi hilang saat browser ditutup — cocok untuk sesi login, bukan untuk preferensi jangka panjang.':
    'A session cookie disappears when the browser closes — right for login sessions, not for long-term preferences.',
  'Tambahkan Max-Age bila cookie harus bertahan antar sesi.':
    'Add Max-Age if the cookie must persist across sessions.',
  'Cookie ini memakai Secure, HttpOnly, dan SameSite.':
    'This cookie uses Secure, HttpOnly, and SameSite.',
  // CORS
  'Tempel blok header respons (termasuk header Access-Control-*) terlebih dahulu.':
    'Paste the response header block (including the Access-Control-* headers) first.',
  'Access-Control-Allow-Origin tidak ada': 'Access-Control-Allow-Origin is missing',
  'Tanpa ACAO, browser memblokir respons untuk semua permintaan lintas origin (fetch/XHR gagal dengan CORS error).':
    'Without ACAO, the browser blocks the response for all cross-origin requests (fetch/XHR fails with a CORS error).',
  "Bila API memang dipanggil lintas origin, kirim ACAO dengan origin yang diizinkan — jangan '*' bila butuh kredensial.":
    "If the API is meant to be called cross-origin, send ACAO with the allowed origin — never '*' when credentials are needed.",
  "ACAO '*' + kredensial diizinkan (kritis)": "ACAO '*' + credentials allowed (critical)",
  'ACAO: *; Allow-Credentials: true': 'ACAO: *; Allow-Credentials: true',
  'Wildcard + kredensial berarti SITUS APAPUN bisa memanggil API dengan kredensial pengguna — pencurian data lintas situs.':
    "Wildcard + credentials means ANY SITE can call the API with the user's credentials — cross-site data theft.",
  "Jangan pernah kombinasikan '*' dengan kredensial. Ganti '*' dengan origin spesifik + Vary: Origin.":
    "Never combine '*' with credentials. Replace '*' with a specific origin + Vary: Origin.",
  "ACAO '*' (API terbuka untuk semua origin)": "ACAO '*' (API open to all origins)",
  'Semua origin bisa membaca respons — benar untuk API publik, berbahaya bila API mengembalikan data sensitif.':
    'Every origin can read the response — right for a public API, dangerous if the API returns sensitive data.',
  "Bila API bukan publik, ganti '*' dengan origin spesifik yang diizinkan.":
    "If the API is not public, replace '*' with the specific allowed origin.",
  "ACAO 'null' (origin null diizinkan)": "ACAO 'null' (null origin allowed)",
  'Origin null berasal dari file://, sandbox iframe, atau redirect — mengizinkannya membuka celah lewat konteks tak tepercaya.':
    'A null origin comes from file://, a sandboxed iframe, or a redirect — allowing it opens a hole via untrusted contexts.',
  'Jangan izinkan origin null. Izinkan hanya origin eksplisit.':
    'Do not allow the null origin. Allow only explicit origins.',
  'Origin direfleksikan + kredensial diizinkan': 'Origin reflected + credentials allowed',
  'Server mengembalikan origin permintaan apa adanya — bila tanpa allowlist server-side, origin penyerang pun akan diizinkan dengan kredensial.':
    "The server returns the request origin as-is — without a server-side allowlist, an attacker's origin will also be allowed with credentials.",
  'Pastikan server hanya merefleksikan origin yang ada di allowlist eksplisit; jangan echo Origin mentah-mentah.':
    'Make sure the server only reflects origins on an explicit allowlist; never echo the Origin blindly.',
  'Origin direfleksikan (tanpa kredensial)': 'Origin reflected (without credentials)',
  'Server mengembalikan origin permintaan — tanpa kredensial risikonya kecil, tapi pastikan ada allowlist server-side.':
    'The server returns the request origin — without credentials the risk is small, but make sure a server-side allowlist exists.',
  'Pastikan server hanya merefleksikan origin yang ada di allowlist eksplisit.':
    'Make sure the server only reflects origins on an explicit allowlist.',
  'ACAO tidak cocok dengan origin permintaan': 'ACAO does not match the request origin',
  'Browser akan memblokir respons untuk origin ini — permintaan lintas origin gagal.':
    'The browser will block the response for this origin — the cross-origin request fails.',
  'Periksa allowlist CORS server; pastikan origin ini termasuk, atau sesuaikan origin permintaan.':
    'Check the server CORS allowlist; make sure this origin is included, or adjust the request origin.',
  'Origin yang diizinkan dinyatakan eksplisit.': 'The allowed origin is stated explicitly.',
  'Vary: Origin terkirim': 'Vary: Origin sent',
  'Cache tidak akan menyajikan respons CORS untuk origin yang salah.':
    'Caches will not serve a CORS response for the wrong origin.',
  'Kredensial diizinkan dengan origin spesifik + Vary': 'Credentials allowed with a specific origin + Vary',
  'Allow-Credentials: true; ACAO spesifik': 'Allow-Credentials: true; specific ACAO',
  'Kombinasi kredensial + origin spesifik + Vary: Origin adalah konfigurasi CORS berkredensial yang benar.':
    'Credentials + specific origin + Vary: Origin is the correct credentialed CORS configuration.',
  'Vary: Origin tidak ada (risiko cache poisoning)': 'Vary: Origin missing (cache poisoning risk)',
  'Vary tidak mengandung Origin': 'Vary does not contain Origin',
  'Tanpa Vary: Origin, cache/proxy bisa menyimpan respons untuk satu origin lalu menyajikannya ke origin lain — termasuk respons berkredensial.':
    'Without Vary: Origin, a cache/proxy can store a response for one origin and serve it to another — including credentialed responses.',
  'Tambahkan Vary: Origin pada semua respons CORS.': 'Add Vary: Origin to all CORS responses.',
  'Preflight tanpa Access-Control-Allow-Methods': 'Preflight without Access-Control-Allow-Methods',
  'Tanpa Allow-Methods, browser menolak permintaan preflight — metode non-sederhana (PUT/DELETE/dsb.) gagal.':
    'Without Allow-Methods, the browser rejects the preflight request — non-simple methods (PUT/DELETE/etc.) fail.',
  'Kirim Access-Control-Allow-Methods dengan metode yang diizinkan, plus Allow-Headers bila memakai header kustom.':
    'Send Access-Control-Allow-Methods with the allowed methods, plus Allow-Headers if custom headers are used.',
  'Respons preflight menyatakan metode yang diizinkan.':
    'The preflight response states the allowed methods.',
  // CVSS
  'Tempel atau bangun string vektor CVSS, contoh: CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H':
    'Paste or build a CVSS vector string, e.g. CVSS:4.0/AV:N/AC:L/AT:N/PR:N/UI:N/VC:H/VI:H/VA:H/SC:H/SI:H/SA:H',
  'Vektor harus diawali CVSS:4.0 atau CVSS:3.1': 'The vector must start with CVSS:4.0 or CVSS:3.1',
  'Prioritaskan perbaikan segera: batasi eksposur (network segmentation, WAF, autentikasi), lalu tambal kerentanan. Tinjau ulang apakah sistem yang terdampak dapat dijangkau dari internet.':
    'Prioritize fixing immediately: limit exposure (network segmentation, WAF, authentication), then patch the vulnerability. Review whether the affected system is reachable from the internet.',
  'Jadwalkan perbaikan pada sprint berikutnya; sementara itu kurangi eksposur (batasi akses jaringan, perketat autentikasi) dan pantau eksploitasi.':
    'Schedule the fix for the next sprint; meanwhile reduce exposure (limit network access, tighten authentication) and watch for exploitation.',
  'Masukkan ke backlog perbaikan; perkuat kontrol kompensasi (monitoring, least privilege) sampai tambalan tersedia.':
    'Put it in the remediation backlog; strengthen compensating controls (monitoring, least privilege) until a patch is available.',
  'Perbaiki saat ada kesempatan; dokumentasikan risiko yang diterima bila ditunda.':
    'Fix it when there is an opportunity; document the accepted risk if deferred.',
  'Tidak ada dampak keamanan dari vektor ini — skor 0.0 berarti tidak ada kerentanan yang dapat dieksploitasi pada metrik yang dipilih.':
    'No security impact from this vector — a 0.0 score means no exploitable vulnerability for the chosen metrics.',
  'Skor temporal & lingkungan v3.1': 'v3.1 temporal & environmental scores',
  'Skor utama = skor dasar (Base). Lihat temuan info untuk temporal & lingkungan.':
    'Headline score = base score. See the info finding for temporal & environmental.',
};

const EXACT_HEADERS: Record<string, string> = {
  'Tempel blok header respons HTTP terlebih dahulu (mis. dari DevTools → Network → Response Headers).':
    'Paste the HTTP response header block first (e.g. from DevTools → Network → Response Headers).',
  "CSP: 'unsafe-inline' di script-src": "CSP: 'unsafe-inline' in script-src",
  "script-src mengandung 'unsafe-inline'": "script-src contains 'unsafe-inline'",
  "'unsafe-inline' memungkinkan eksekusi skrip inline apa pun — XSS yang lolos filter menjadi eksekusi penuh.":
    "'unsafe-inline' allows execution of any inline script — an XSS that slips past filters becomes full execution.",
  "Hapus 'unsafe-inline'; pindahkan skrip inline ke file eksternal, atau pakai nonce/hash.":
    "Remove 'unsafe-inline'; move inline scripts to external files, or use a nonce/hash.",
  "CSP: 'unsafe-inline' di style-src": "CSP: 'unsafe-inline' in style-src",
  "style-src mengandung 'unsafe-inline'": "style-src contains 'unsafe-inline'",
  "'unsafe-inline' di style-src membuka injeksi CSS; risikonya lebih kecil daripada script-src tapi tetap dihindari.":
    "'unsafe-inline' in style-src opens CSS injection; the risk is smaller than script-src but still avoid it.",
  "Hapus 'unsafe-inline' dari style-src; pakai file CSS eksternal atau nonce.":
    "Remove 'unsafe-inline' from style-src; use external CSS files or a nonce.",
  "CSP: 'unsafe-eval' di script-src": "CSP: 'unsafe-eval' in script-src",
  "script-src mengandung 'unsafe-eval'": "script-src contains 'unsafe-eval'",
  "'unsafe-eval' mengizinkan eval() dan sejenisnya — string apa pun bisa jadi kode.":
    "'unsafe-eval' allows eval() and the like — any string can become code.",
  "Hapus 'unsafe-eval'; ganti eval() dengan JSON.parse atau fungsi biasa.":
    "Remove 'unsafe-eval'; replace eval() with JSON.parse or plain functions.",
  "CSP: wildcard '*' di script-src": "CSP: '*' wildcard in script-src",
  "script-src mengandung '*'": "script-src contains '*'",
  'Wildcard mengizinkan skrip dari origin mana pun — CSP praktis tidak melindungi dari XSS.':
    'A wildcard allows scripts from any origin — the CSP effectively does not protect against XSS.',
  "Ganti '*' dengan daftar origin eksplisit atau 'self' + nonce.":
    "Replace '*' with an explicit origin list or 'self' + nonce.",
  'CSP: sumber http: (tanpa TLS) di script-src': 'CSP: http: source (no TLS) in script-src',
  'script-src mengandung sumber http:': 'script-src contains an http: source',
  'Skrip dimuat lewat http: bisa disadap/diganti di jaringan — membatalkan perlindungan TLS.':
    'Scripts loaded over http: can be intercepted/replaced on the network — voiding TLS protection.',
  'Ganti semua sumber http: menjadi https: atau hapus.':
    'Change all http: sources to https: or remove them.',
  'CSP: object-src tidak diatur': 'CSP: object-src is not set',
  'object-src tidak ada': 'object-src missing',
  "Tanpa object-src 'none', plugin/Flash-era (object/embed/applet) masih bisa dimuat.":
    "Without object-src 'none', plugin/Flash-era content (object/embed/applet) can still load.",
  "Tambahkan object-src 'none' ke CSP.": "Add object-src 'none' to the CSP.",
  'CSP: base-uri tidak diatur': 'CSP: base-uri is not set',
  'base-uri tidak ada': 'base-uri missing',
  'Tanpa base-uri, penyerang yang menyuntikkan <base> bisa membelokkan URL relatif.':
    'Without base-uri, an attacker who injects <base> can hijack relative URLs.',
  "Tambahkan base-uri 'self' (atau 'none' bila tidak memakai <base>).":
    "Add base-uri 'self' (or 'none' if you do not use <base>).",
  'CSP terkirim dan tidak ada pola berbahaya': 'CSP sent and no dangerous patterns',
  'CSP hadir, tanpa unsafe-inline/unsafe-eval/wildcard': 'CSP present, without unsafe-inline/unsafe-eval/wildcard',
  'Content-Security-Policy terkirim tanpa pola berbahaya yang umum.':
    'Content-Security-Policy is sent without common dangerous patterns.',
  'Tidak ada tindakan. Tinjau berkala dengan tool #152 (CSP Evaluator).':
    'No action needed. Review periodically with tool #152 (CSP Evaluator).',
  'Content-Security-Policy tidak ada': 'Content-Security-Policy is missing',
  'Tanpa CSP, browser tidak punya lapisan kedua bila ada celah XSS — skrip injeksi berjalan bebas.':
    'Without a CSP, the browser has no second layer if there is an XSS hole — injected scripts run freely.',
  "Kirim CSP dengan default-src 'self', object-src 'none', dan base-uri 'self'. Uji dengan tool #152 sebelum menerapkan.":
    "Send a CSP with default-src 'self', object-src 'none', and base-uri 'self'. Test with tool #152 before applying.",
  'HSTS: max-age tidak ada': 'HSTS: max-age is missing',
  'max-age tidak ditemukan': 'max-age not found',
  'Tanpa max-age, HSTS tidak aktif — browser tetap bisa memakai http:.':
    'Without max-age, HSTS is inactive — the browser can still use http:.',
  'Tambahkan max-age=63072000 (2 tahun).': 'Add max-age=63072000 (2 years).',
  'HSTS: max-age kurang dari 1 tahun': 'HSTS: max-age under 1 year',
  'max-age pendek membuat perlindungan HSTS cepat kedaluwarsa bila pengguna lama tidak berkunjung.':
    'A short max-age makes HSTS protection expire quickly if a user does not visit for a while.',
  'Naikkan max-age minimal 31536000 (1 tahun), idealnya 63072000.':
    'Raise max-age to at least 31536000 (1 year), ideally 63072000.',
  'HSTS: includeSubDomains tidak ada': 'HSTS: includeSubDomains is missing',
  'includeSubDomains tidak ada': 'includeSubDomains missing',
  'Subdomain masih bisa diakses lewat http: dan diserang sslstrip.':
    'Subdomains can still be accessed over http: and attacked with sslstrip.',
  'Tambahkan includeSubDomains setelah memastikan semua subdomain sudah HTTPS.':
    'Add includeSubDomains after making sure all subdomains are on HTTPS.',
  'HSTS: preload tidak ada': 'HSTS: preload is missing',
  'preload tidak ada': 'preload missing',
  'Tanpa preload, kunjungan pertama pengguna baru tetap lewat http: sebelum HSTS dikenal.':
    'Without preload, a new user\u2019s first visit still goes over http: before HSTS is known.',
  'Opsional: tambahkan preload dan daftarkan domain ke hstspreload.org setelah HSTS stabil.':
    'Optional: add preload and submit the domain to hstspreload.org once HSTS is stable.',
  'HSTS kuat (max-age ≥ 1 tahun, includeSubDomains, preload)':
    'Strong HSTS (max-age ≥ 1 year, includeSubDomains, preload)',
  'HSTS dikirim dengan max-age memadai, mencakup subdomain, dan siap preload.':
    'HSTS is sent with an adequate max-age, covers subdomains, and is preload-ready.',
  'Strict-Transport-Security tidak ada': 'Strict-Transport-Security is missing',
  'Tanpa HSTS, pengguna bisa dipaksa ke http: (sslstrip) pada kunjungan pertama.':
    'Without HSTS, users can be forced to http: (sslstrip) on their first visit.',
  'Kirim HSTS dengan max-age minimal 1 tahun dan includeSubDomains.':
    'Send HSTS with a max-age of at least 1 year and includeSubDomains.',
  'Browser tidak akan menebak tipe konten (mime sniffing) — respons text/plain tidak bisa dieksekusi sebagai skrip.':
    'The browser will not guess content types (mime sniffing) — a text/plain response cannot be executed as a script.',
  'X-Content-Type-Options bukan nosniff': 'X-Content-Type-Options is not nosniff',
  'Nilai selain nosniff tidak dikenal browser — perlindungan mime sniffing tidak aktif.':
    'Values other than nosniff are not recognized by browsers — mime sniffing protection is inactive.',
  'Ubah nilainya menjadi nosniff.': 'Change its value to nosniff.',
  'X-Content-Type-Options tidak ada': 'X-Content-Type-Options is missing',
  'Tanpa nosniff, browser lama bisa menebak tipe konten dan mengeksekusi respons sebagai skrip.':
    'Without nosniff, old browsers can guess content types and execute a response as a script.',
  'Kirim X-Content-Type-Options: nosniff.': 'Send X-Content-Type-Options: nosniff.',
  'Halaman tidak bisa di-frame oleh situs lain (DENY) atau hanya oleh origin sendiri (SAMEORIGIN) — clickjacking dicegah.':
    'The page cannot be framed by other sites (DENY) or only by its own origin (SAMEORIGIN) — clickjacking is prevented.',
  'X-Frame-Options bernilai tidak dikenal': 'X-Frame-Options has an unrecognized value',
  'Nilai selain DENY/SAMEORIGIN (mis. ALLOW-FROM) tidak didukung browser modern.':
    'Values other than DENY/SAMEORIGIN (e.g. ALLOW-FROM) are not supported by modern browsers.',
  'Ganti dengan DENY, atau pakai CSP frame-ancestors.':
    'Replace it with DENY, or use CSP frame-ancestors.',
  'Framing dibatasi via CSP frame-ancestors': 'Framing restricted via CSP frame-ancestors',
  'frame-ancestors ada di CSP': 'frame-ancestors present in CSP',
  'CSP frame-ancestors menggantikan X-Frame-Options di browser modern.':
    'CSP frame-ancestors replaces X-Frame-Options in modern browsers.',
  'X-Frame-Options tidak ada': 'X-Frame-Options is missing',
  'Tanpa pembatas framing, halaman bisa disematkan di situs lain untuk clickjacking.':
    'Without a framing restriction, the page can be embedded on other sites for clickjacking.',
  'Kirim X-Frame-Options: DENY (atau SAMEORIGIN bila perlu di-frame sendiri), atau CSP frame-ancestors.':
    'Send X-Frame-Options: DENY (or SAMEORIGIN if self-framing is needed), or CSP frame-ancestors.',
  'URL lengkap tidak bocor ke origin lain lewat header Referer.':
    'The full URL does not leak to other origins via the Referer header.',
  'unsafe-url mengirim URL lengkap (termasuk path/query yang mungkin sensitif) ke semua origin.':
    'unsafe-url sends the full URL (including possibly sensitive path/query) to every origin.',
  'Ganti dengan strict-origin-when-cross-origin.':
    'Replace it with strict-origin-when-cross-origin.',
  'Kebijakan ini masih mengirim sebagian URL lintas origin.':
    'This policy still sends part of the URL cross-origin.',
  'Ganti dengan strict-origin-when-cross-origin (atau no-referrer bila tidak butuh referrer sama sekali).':
    'Replace it with strict-origin-when-cross-origin (or no-referrer if you need no referrer at all).',
  'Referrer-Policy tidak ada': 'Referrer-Policy is missing',
  'Tanpa kebijakan, browser memakai default (strict-origin-when-cross-origin di browser modern) — tapi eksplisit lebih aman dan konsisten.':
    'Without a policy, browsers use the default (strict-origin-when-cross-origin in modern browsers) — but explicit is safer and consistent.',
  'Kirim Referrer-Policy: strict-origin-when-cross-origin.':
    'Send Referrer-Policy: strict-origin-when-cross-origin.',
  'Permissions-Policy terkirim': 'Permissions-Policy sent',
  'Fitur browser sensitif (kamera, mikrofon, geolokasi, dsb.) dibatasi secara eksplisit.':
    'Sensitive browser features (camera, microphone, geolocation, etc.) are explicitly restricted.',
  'Tidak ada tindakan. Pastikan daftar fitur sesuai kebutuhan situs.':
    'No action needed. Make sure the feature list matches the site\u2019s needs.',
  'Permissions-Policy tidak ada': 'Permissions-Policy is missing',
  'Tanpa kebijakan, fitur sensitif mengikuti default browser — iframe pihak ketiga bisa meminta kamera/mikrofon.':
    'Without a policy, sensitive features follow browser defaults — third-party iframes can request camera/microphone.',
  'Kirim Permissions-Policy yang menonaktifkan fitur yang tidak dipakai.':
    'Send a Permissions-Policy that disables unused features.',
  'Header isolasi lintas origin terkirim dengan nilai yang diharapkan.':
    'The cross-origin isolation header is sent with the expected value.',
  'Nilai ini tidak dikenali sebagai konfigurasi isolasi yang umum.':
    'This value is not recognized as a common isolation configuration.',
  'Header ini bagian dari isolasi lintas origin (crossOriginIsolated). Tidak wajib untuk semua situs, tapi diperlukan untuk fitur seperti SharedArrayBuffer.':
    'This header is part of cross-origin isolation (crossOriginIsolated). Not required for every site, but needed for features like SharedArrayBuffer.',
  'Tambahkan bila situs memakai SharedArrayBuffer atau ingin isolasi penuh.':
    'Add it if the site uses SharedArrayBuffer or wants full isolation.',
  'Resource situs tidak bisa dimuat lintas origin tanpa CORP yang cocok.':
    'Site resources cannot be loaded cross-origin without a matching CORP.',
  'Cross-Origin-Resource-Policy bernilai tidak dikenal':
    'Cross-Origin-Resource-Policy has an unrecognized value',
  'Nilai selain same-origin/same-site tidak dikenal.':
    'Values other than same-origin/same-site are not recognized.',
  'Gunakan same-origin (atau same-site bila resource dibagi antar subdomain).':
    'Use same-origin (or same-site if resources are shared across subdomains).',
  'Cross-Origin-Resource-Policy tidak ada': 'Cross-Origin-Resource-Policy is missing',
  'Header ini bagian dari isolasi lintas origin. Tidak wajib untuk semua situs.':
    'This header is part of cross-origin isolation. Not required for every site.',
  'Tambahkan bila situs ingin isolasi penuh (bersama COOP + COEP).':
    'Add it if the site wants full isolation (together with COOP + COEP).',
  'X-XSS-Protection: 0 (dinonaktifkan — benar)': 'X-XSS-Protection: 0 (disabled — correct)',
  'Header ini deprecated; menonaktifkannya (0) adalah praktik yang benar — XSS auditor lawas bisa memicu XSS baru.':
    'This header is deprecated; disabling it (0) is the correct practice — the legacy XSS auditor can trigger new XSS.',
  'Tidak ada tindakan. Lebih baik hapus header ini sepenuhnya.':
    'No action needed. Better yet, remove this header entirely.',
  'X-XSS-Protection terkirim (deprecated)': 'X-XSS-Protection sent (deprecated)',
  'X-XSS-Protection adalah XSS auditor lawas: sudah dihapus dari browser modern, dan nilai 1/mode=block pada browser lama dapat MEMICU XSS lewat manipulasi respons.':
    'X-XSS-Protection is the legacy XSS auditor: removed from modern browsers, and the 1/mode=block value on old browsers can TRIGGER XSS via response manipulation.',
  'Hapus header X-XSS-Protection sepenuhnya; andalkan Content-Security-Policy.':
    'Remove the X-XSS-Protection header entirely; rely on Content-Security-Policy.',
  'X-XSS-Protection tidak dikirim (benar)': 'X-XSS-Protection not sent (correct)',
  'Header ini deprecated dan tidak boleh dikirim — ketiadaannya adalah konfigurasi yang benar, bukan kekurangan.':
    'This header is deprecated and must not be sent — its absence is the correct configuration, not a shortcoming.',
  'Tidak ada tindakan. Jangan tambahkan header ini.':
    'No action needed. Do not add this header.',
  'Server membocorkan versi perangkat lunak': 'Server leaks its software version',
  'Nomor versi memudahkan penyerang memilih exploit yang cocok untuk versi tersebut.':
    'A version number helps attackers pick an exploit matching that version.',
  'Sembunyikan versi: nginx → server_tokens off; Apache → ServerTokens Prod + ServerSignature Off.':
    'Hide the version: nginx → server_tokens off; Apache → ServerTokens Prod + ServerSignature Off.',
  'Server terkirim tanpa nomor versi': 'Server sent without a version number',
  'Nama server terlihat tapi tanpa nomor versi — risikonya kecil.':
    'The server name is visible but without a version number — the risk is small.',
  'Opsional: sembunyikan nama server sepenuhnya (nginx: hapus header via modul headers-more atau proxy).':
    'Optional: hide the server name entirely (nginx: remove the header via the headers-more module or a proxy).',
  'Server tidak membocorkan nama/versi': 'Server does not leak name/version',
  'Header Server tidak dikirim — penyerang tidak mendapat petunjuk teknologi server.':
    'The Server header is not sent — attackers get no hint of the server technology.',
  'X-Powered-By membocorkan teknologi server': 'X-Powered-By leaks server technology',
  'Header ini mengumumkan framework/bahasa dan versinya — memudahkan fingerprinting.':
    'This header announces the framework/language and its version — easing fingerprinting.',
  "Hapus header: PHP → expose_php = Off; Express → app.disable('x-powered-by'); ASP.NET → hapus via web.config.":
    "Remove the header: PHP → expose_php = Off; Express → app.disable('x-powered-by'); ASP.NET → remove it via web.config.",
  'X-Powered-By tidak dikirim': 'X-Powered-By not sent',
  'Tidak ada kebocoran teknologi lewat X-Powered-By.':
    'No technology leak via X-Powered-By.',
};

const EXACT_EMAIL: Record<string, string> = {
  'record SPF harus diawali v=spf1': 'The SPF record must start with v=spf1',
  'Mekanisme yang sama muncul lebih dari sekali.': 'The same mechanism appears more than once.',
  'Hapus duplikat dari record.': 'Remove the duplicate from the record.',
  'Hapus atau perbaiki mekanisme tersebut.': 'Remove or fix that mechanism.',
  'Record SPF melebihi batas 10 lookup DNS; penerima boleh menolak evaluasi (permerror) dan surat berisiko ditolak.':
    'The SPF record exceeds the 10 DNS lookup limit; receivers may refuse evaluation (permerror) and mail risks rejection.',
  'Kurangi include/a/mx/ptr/exists/redirect hingga total ≤ 10, misalnya dengan flattening SPF.':
    'Reduce include/a/mx/ptr/exists/redirect to a total ≤ 10, for example with SPF flattening.',
  'Total mekanisme yang memicu lookup DNS masih dalam batas RFC 7208.':
    'The total DNS-lookup-causing mechanisms are still within the RFC 7208 limit.',
  'Pertahankan jumlah lookup ≤ 10 saat menambah penyedia baru.':
    'Keep the lookup count ≤ 10 when adding new providers.',
  'Tidak ada mekanisme all': 'No all mechanism',
  'Record tanpa all membuat kebijakan default ambigu bagi penerima.':
    'A record without all makes the default policy ambiguous for receivers.',
  'Tambahkan -all di akhir record (setelah menguji dengan ~all).':
    'Add -all at the end of the record (after testing with ~all).',
  'Kebijakan -all (hard fail)': '-all policy (hard fail)',
  'Pengirim yang tidak tercantum akan ditolak — kebijakan paling ketat.':
    'Unlisted senders will be rejected — the strictest policy.',
  'Pertahankan -all dan uji setiap perubahan pengirim.':
    'Keep -all and test every sender change.',
  'Kebijakan ~all (soft fail)': '~all policy (soft fail)',
  'Pengirim tak tercantum ditandai softfail, bukan ditolak.':
    'Unlisted senders are marked softfail, not rejected.',
  'Pertimbangkan naik ke -all setelah masa pemantauan.':
    'Consider moving up to -all after a monitoring period.',
  'Kebijakan ?all (netral)': '?all policy (neutral)',
  'Pengirim tak tercantum diperlakukan netral — hampir tanpa perlindungan.':
    'Unlisted senders are treated neutrally — almost no protection.',
  'Naikkan ke ~all lalu -all.': 'Move up to ~all, then -all.',
  'Kebijakan +all — semua pengirim lolos': '+all policy — every sender passes',
  '+all berarti siapa pun boleh mengirim atas nama domain ini: SPF menjadi tidak berguna dan domain mudah dipalsukan.':
    '+all means anyone may send as this domain: SPF becomes useless and the domain is easy to spoof.',
  'Ganti +all dengan -all (atau ~all selama pengujian).':
    'Replace +all with -all (or ~all during testing).',
  'record DMARC harus diawali v=DMARC1': 'The DMARC record must start with v=DMARC1',
  'v=DMARC2 tidak pernah diterima — versi record DMARC tetap v=DMARC1 (RFC 9989)':
    'v=DMARC2 is never accepted — the DMARC record version stays v=DMARC1 (RFC 9989)',
  'Tag p= wajib tidak ada': 'Required p= tag is missing',
  'Kebijakan p= adalah tag wajib DMARC; tanpa itu penerima tidak tahu harus berbuat apa.':
    'The p= policy is a required DMARC tag; without it, receivers do not know what to do.',
  'Tambahkan p=none untuk memulai, lalu naikkan ke quarantine/reject.':
    'Add p=none to start, then move up to quarantine/reject.',
  'Domain dalam Monitoring Mode (RFC 9989 §3.2): laporan dikumpulkan, surat gagal tidak ditindak.':
    'The domain is in Monitoring Mode (RFC 9989 §3.2): reports are collected, failing mail is not acted on.',
  'Setelah memantau laporan agregat, naikkan ke p=quarantine lalu p=reject.':
    'After monitoring aggregate reports, move up to p=quarantine, then p=reject.',
  'Domain dalam Enforcement (RFC 9989 §3.2): surat gagal DMARC dikarantina.':
    'The domain is in Enforcement (RFC 9989 §3.2): DMARC-failing mail is quarantined.',
  'Naikkan ke p=reject bila laporan agregat sudah bersih.':
    'Move up to p=reject once aggregate reports are clean.',
  'Domain dalam Enforcement (RFC 9989 §3.2): surat gagal DMARC ditolak.':
    'The domain is in Enforcement (RFC 9989 §3.2): DMARC-failing mail is rejected.',
  'Pertahankan p=reject dan pantau laporan agregat.':
    'Keep p=reject and monitor aggregate reports.',
  'Nilai p= yang valid: none, quarantine, reject.': 'Valid p= values: none, quarantine, reject.',
  'Perbaiki nilai p=.': 'Fix the p= value.',
  'Tag np= (RFC 9989) mengatur kebijakan untuk subdomain non-eksisten.':
    'The np= tag (RFC 9989) sets the policy for non-existent subdomains.',
  'Pertahankan np=reject untuk perlindungan maksimal.':
    'Keep np=reject for maximum protection.',
  'Nilai np= yang valid: none, quarantine, reject.': 'Valid np= values: none, quarantine, reject.',
  'Perbaiki nilai np=.': 'Fix the np= value.',
  'Nilai psd= yang valid: y, n, u (RFC 9989, Public Suffix Domain).':
    'Valid psd= values: y, n, u (RFC 9989, Public Suffix Domain).',
  'Perbaiki nilai psd=.': 'Fix the psd= value.',
  'Mode pengujian eksplisit (t=y)': 'Explicit testing mode (t=y)',
  'Tag t=y (RFC 9989) menandai record dalam mode pengujian tanpa persen sampling.':
    'The t=y tag (RFC 9989) marks the record as in testing mode without percent sampling.',
  'Hapus t=y saat kebijakan sudah diberlakukan penuh.':
    'Remove t=y once the policy is fully enforced.',
  'Nilai t= yang valid: y, n.': 'Valid t= values: y, n.',
  'Perbaiki nilai t=.': 'Fix the t= value.',
  'Tag pct= dihapus di RFC 9989 (Mei 2026). Gunakan mode pengujian eksplisit t=y sebagai pengganti sampling persen.':
    'The pct= tag was removed in RFC 9989 (May 2026). Use the explicit testing mode t=y instead of percent sampling.',
  'Tag rf= dihapus di RFC 9989 (Mei 2026). Format laporan forensik kini ditentukan penerima.':
    'The rf= tag was removed in RFC 9989 (May 2026). Forensic report format is now decided by the receiver.',
  'Tag ri= dihapus di RFC 9989 (Mei 2026). Interval laporan agregat kini ditentukan penerima.':
    'The ri= tag was removed in RFC 9989 (May 2026). Aggregate report interval is now decided by the receiver.',
  'Nilai sp= yang valid: none, quarantine, reject.': 'Valid sp= values: none, quarantine, reject.',
  'Perbaiki nilai sp=.': 'Fix the sp= value.',
  'Nilai alignment yang valid: r (relaxed), s (strict).':
    'Valid alignment values: r (relaxed), s (strict).',
  'Alamat laporan harus mailto: atau https: URI.':
    'The report address must be a mailto: or https: URI.',
  'Tidak ada rua= (laporan agregat)': 'No rua= (aggregate reports)',
  'Tanpa rua= Anda tidak menerima laporan agregat untuk memantau kebijakan.':
    'Without rua= you receive no aggregate reports to monitor the policy.',
  'Tambahkan rua=mailto:dmarc@domain-anda.': 'Add rua=mailto:dmarc@your-domain.',
  'record DKIM harus diawali v=DKIM1': 'The DKIM record must start with v=DKIM1',
  'Kunci publik p= tidak ada': 'Public key p= is missing',
  'Record DKIM tanpa p= tidak dapat memverifikasi tanda tangan.':
    'A DKIM record without p= cannot verify signatures.',
  'Tambahkan kunci publik p= (base64).': 'Add the public key p= (base64).',
  'Nilai p= bukan base64 yang valid': 'The p= value is not valid base64',
  'Kunci publik DKIM harus berupa base64 dari DER SubjectPublicKeyInfo.':
    'The DKIM public key must be base64 of the DER SubjectPublicKeyInfo.',
  'Panjang kunci memenuhi panduan minimal RSA 2048 bit.':
    'The key length meets the minimum RSA 2048-bit guidance.',
  'Pertahankan kunci ≥2048 bit dan rotasi berkala.':
    'Keep keys ≥2048 bits and rotate periodically.',
  'Kunci RSA 1024-bit sudah di bawah panduan minimal 2048 bit dan dapat difaktorkan dengan sumber daya modern.':
    'A 1024-bit RSA key is below the minimum 2048-bit guidance and can be factored with modern resources.',
  'Buat kunci RSA 2048-bit (atau Ed25519) dan rotasi selector.':
    'Create a 2048-bit RSA key (or Ed25519) and rotate the selector.',
  'Kunci di bawah 1024 bit tidak aman.': 'Keys under 1024 bits are not safe.',
  'Kunci Ed25519 valid': 'Valid Ed25519 key',
  'Kunci Ed25519 memenuhi panduan (32 byte).': 'The Ed25519 key meets the guidance (32 bytes).',
  'Pertahankan dan rotasi berkala.': 'Keep it and rotate periodically.',
  'Kunci Ed25519 tidak valid': 'Invalid Ed25519 key',
  'Panjang kunci Ed25519 harus 32 byte (DER SubjectPublicKeyInfo 44 byte).':
    'The Ed25519 key length must be 32 bytes (DER SubjectPublicKeyInfo 44 bytes).',
  'Buat kunci Ed25519 baru.': 'Create a new Ed25519 key.',
  'Algoritma DKIM yang didukung: rsa, ed25519.': 'Supported DKIM algorithms: rsa, ed25519.',
  'Gunakan k=rsa atau k=ed25519.': 'Use k=rsa or k=ed25519.',
  'Mode pengujian (t=y) aktif': 'Testing mode (t=y) active',
  'Domain dalam mode pengujian: penerima tidak boleh memperlakukan kegagalan verifikasi secara berbeda.':
    'The domain is in testing mode: receivers must not treat verification failures differently.',
  'Hapus t=y setelah pengujian selesai.': 'Remove t=y after testing is done.',
  'Daftar header h= tidak mencakup from': 'The h= header list does not include from',
  'Header From harus selalu ditandatangani agar DKIM bermakna.':
    'The From header must always be signed for DKIM to mean anything.',
  'Tambahkan from ke daftar h=.': 'Add from to the h= list.',
  'Version harus STSv1': 'Version must be STSv1',
  'Policy MTA-STS harus diawali version: STSv1.': 'The MTA-STS policy must start with version: STSv1.',
  'Perbaiki baris version menjadi STSv1.': 'Fix the version line to STSv1.',
  'Mode enforce': 'Enforce mode',
  'Server pengirim wajib memakai TLS dengan sertifikat valid untuk MX Anda.':
    'Sending servers must use TLS with a valid certificate for your MX.',
  'Pertahankan mode enforce.': 'Keep enforce mode.',
  'Mode testing': 'Testing mode',
  'Pelanggaran TLS hanya dilaporkan, tidak ditindak.':
    'TLS violations are only reported, not acted on.',
  'Naikkan ke mode enforce setelah masa pemantauan.':
    'Move up to enforce mode after a monitoring period.',
  'Mode none — policy tidak berlaku': 'None mode — policy not in effect',
  'Mode none menonaktifkan MTA-STS; pengirim boleh memakai koneksi tanpa TLS.':
    'None mode disables MTA-STS; senders may use connections without TLS.',
  'Ubah mode menjadi enforce (atau testing selama pemantauan).':
    'Change the mode to enforce (or testing during monitoring).',
  'Mode tidak ada': 'Mode is missing',
  'Policy MTA-STS wajib memiliki mode.': 'An MTA-STS policy must have a mode.',
  'Tambahkan mode: enforce.': 'Add mode: enforce.',
  'Mode yang valid: enforce, testing, none.': 'Valid modes: enforce, testing, none.',
  'Perbaiki nilai mode.': 'Fix the mode value.',
  'Tidak ada entri mx:': 'No mx: entries',
  'Policy tanpa mx: tidak ada server yang dilindungi.':
    'A policy without mx: protects no server.',
  'Tambahkan mx: untuk setiap host MX Anda.': 'Add mx: for each of your MX hosts.',
  'Setiap host MX tercantum dalam policy.': 'Every MX host is listed in the policy.',
  'Pastikan daftar mx: sama dengan record MX DNS Anda.':
    'Make sure the mx: list matches your DNS MX records.',
  'max_age tidak ada': 'max_age is missing',
  'Policy tanpa max_age tidak di-cache penerima.':
    'A policy without max_age is not cached by receivers.',
  'Tambahkan max_age: 86400 (minimal) — disarankan 2592000 (30 hari).':
    'Add max_age: 86400 (minimum) — 2592000 (30 days) recommended.',
  'max_age di bawah 86400 detik membuat policy sering kedaluwarsa dari cache.':
    'A max_age under 86400 seconds makes the policy expire from caches often.',
  'Naikkan max_age minimal 86400, disarankan 2592000.':
    'Raise max_age to at least 86400, 2592000 recommended.',
  'jenis record tidak dikenali — pilih SPF, DMARC, DKIM, atau MTA-STS':
    'record type not recognized — choose SPF, DMARC, DKIM, or MTA-STS',
};

const EXACT_DOCKER: Record<string, string> = {
  'tidak ada service yang dikenali di Compose': 'no recognized service in the Compose file',
  'Base image scratch (minimal)': 'scratch base image (minimal)',
  'Image scratch tidak membawa apa pun — permukaan serangan minimal.':
    'A scratch image carries nothing — a minimal attack surface.',
  'Pertahankan base minimal bila memungkinkan.': 'Keep the minimal base where possible.',
  'Digest sha256 membuat build reproducible dan tahan terhadap tag yang berubah.':
    'A sha256 digest makes builds reproducible and resistant to changing tags.',
  'Pertahankan pin digest.': 'Keep the digest pin.',
  'Tag latest berubah tanpa pemberitahuan — build tidak reproducible dan dapat menarik image yang belum diaudit.':
    'The latest tag changes without notice — builds are not reproducible and can pull unaudited images.',
  'Pin versi spesifik, contoh node:20-alpine, atau lebih baik digest sha256.':
    'Pin a specific version, e.g. node:20-alpine, or better a sha256 digest.',
  'Build multi-stage memisahkan alat build dari image akhir — praktik yang baik.':
    'A multi-stage build separates build tools from the final image — good practice.',
  'Pastikan hanya artefak yang dibutuhkan yang disalin ke stage akhir.':
    'Make sure only needed artifacts are copied to the final stage.',
  'Container berjalan sebagai root (USER root)': 'Container runs as root (USER root)',
  'Proses sebagai root memperbesar dampak bila container berhasil ditembus.':
    'Running as root increases the impact if the container is breached.',
  'Buat user non-root dan pakai USER <nama> di akhir Dockerfile.':
    'Create a non-root user and use USER <name> at the end of the Dockerfile.',
  'apt-get update tanpa membersihkan cache': 'apt-get update without cleaning the cache',
  'Cache apt memperbesar ukuran image.': 'The apt cache increases image size.',
  'Tambahkan && rm -rf /var/lib/apt/lists/* dalam instruksi RUN yang sama.':
    'Add && rm -rf /var/lib/apt/lists/* in the same RUN instruction.',
  'curl/wget di-pipe ke shell': 'curl/wget piped to a shell',
  'Menjalankan skrip jarak jauh tanpa verifikasi berarti mengeksekusi kode yang tidak diaudit.':
    'Running a remote script without verification means executing unaudited code.',
  'Unduh file, verifikasi checksum/signature, baru jalankan.':
    'Download the file, verify its checksum/signature, then run it.',
  'chmod 777 — izin terlalu longgar': 'chmod 777 — permissions too loose',
  'Semua pengguna dapat menulis ke file/direktori tersebut.':
    'Every user can write to that file/directory.',
  'Gunakan izin paling ketat yang masih berfungsi (misal 755/644).':
    'Use the tightest permissions that still work (e.g. 755/644).',
  'ADD dari URL jarak jauh': 'ADD from a remote URL',
  'ADD dengan URL mengunduh tanpa verifikasi dan membuat layer tidak reproducible — gunakan COPY + curl terverifikasi.':
    'ADD with a URL downloads without verification and makes layers non-reproducible — use COPY + verified curl.',
  'Ganti ADD <url> dengan COPY (file lokal) atau unduh + verifikasi checksum dalam RUN.':
    'Replace ADD <url> with COPY (local file) or download + checksum verification in RUN.',
  'ADD mengekstrak arsip secara otomatis': 'ADD extracts archives automatically',
  'ADD mengekstrak tar secara implisit — perilaku yang mengejutkan dan berisiko.':
    'ADD extracts tar implicitly — surprising and risky behavior.',
  'Gunakan COPY kecuali ekstraksi otomatis memang diinginkan.':
    'Use COPY unless automatic extraction is really wanted.',
  'Port SSH (22) di-EXPOSE': 'SSH port (22) EXPOSEd',
  'SSH di dalam container jarang dibutuhkan dan memperluas permukaan serangan.':
    'SSH inside a container is rarely needed and widens the attack surface.',
  'Hapus EXPOSE 22; kelola container via docker exec.':
    'Remove EXPOSE 22; manage the container via docker exec.',
  'API Docker yang terbuka sama dengan root di host.':
    'An open Docker API is equivalent to root on the host.',
  'Jangan pernah mengekspos 2375/2376.': 'Never expose 2375/2376.',
  'HEALTHCHECK dinonaktifkan': 'HEALTHCHECK disabled',
  'Orkestrator tidak dapat mendeteksi container yang tidak sehat.':
    'The orchestrator cannot detect an unhealthy container.',
  'Definisikan HEALTHCHECK yang memeriksa endpoint aplikasi.':
    'Define a HEALTHCHECK that checks the application endpoint.',
  'Shell form menjalankan perintah lewat /bin/sh -c; sinyal (misal SIGTERM) tidak diteruskan langsung ke proses.':
    'Shell form runs the command via /bin/sh -c; signals (e.g. SIGTERM) are not forwarded directly to the process.',
  'Tidak ada instruksi FROM': 'No FROM instruction',
  'Dockerfile tanpa FROM tidak dapat di-build.': 'A Dockerfile without FROM cannot be built.',
  'Tambahkan FROM <image>:<tag> di baris pertama.':
    'Add FROM <image>:<tag> on the first line.',
  'Tidak ada instruksi USER — container berjalan sebagai root':
    'No USER instruction — container runs as root',
  'Tanpa USER, proses container berjalan sebagai root secara default.':
    'Without USER, the container process runs as root by default.',
  'Tambahkan USER <non-root> sebelum CMD/ENTRYPOINT.':
    'Add USER <non-root> before CMD/ENTRYPOINT.',
  'Tidak ada HEALTHCHECK': 'No HEALTHCHECK',
  'Tanpa healthcheck, orkestrator tidak dapat mendeteksi container yang tidak sehat.':
    'Without a healthcheck, the orchestrator cannot detect an unhealthy container.',
  'Tambahkan HEALTHCHECK CMD curl -f http://localhost/ || exit 1.':
    'Add HEALTHCHECK CMD curl -f http://localhost/ || exit 1.',
  'Tidak ada WORKDIR': 'No WORKDIR',
  'Tanpa WORKDIR, path relatif dalam RUN/COPY bergantung pada direktori default image.':
    'Without WORKDIR, relative paths in RUN/COPY depend on the image default directory.',
  'Tambahkan WORKDIR /app (atau direktori aplikasi Anda).':
    'Add WORKDIR /app (or your application directory).',
  'Suntikkan secret saat runtime (docker secret, --env-file, atau secret manager), jangan di Dockerfile.':
    'Inject secrets at runtime (docker secret, --env-file, or a secret manager), not in the Dockerfile.',
  'Container privileged hampir setara root di host — semua device dan capability tersedia.':
    'A privileged container is almost equivalent to root on the host — all devices and capabilities are available.',
  'Hapus privileged: true; tambahkan capability spesifik via cap_add bila perlu.':
    'Remove privileged: true; add specific capabilities via cap_add if needed.',
  'Tag latest berubah tanpa pemberitahuan — deployment tidak reproducible.':
    'The latest tag changes without notice — deployments are not reproducible.',
  'Pin versi spesifik atau digest sha256.': 'Pin a specific version or a sha256 digest.',
  'Tanpa user:, container berjalan sebagai root secara default.':
    'Without user:, the container runs as root by default.',
  'Tambahkan user: "1000:1000" (atau user non-root image).':
    'Add user: "1000:1000" (or the image non-root user).',
  'Proses sebagai root memperbesar dampak bila container ditembus.':
    'Running as root increases the impact if the container is breached.',
  'Ganti user: dengan user non-root.': 'Replace user: with a non-root user.',
  'Akses docker.sock sama dengan root di host — container dapat membuat container privileged lain.':
    'docker.sock access is equivalent to root on the host — the container can create other privileged containers.',
  'Hapus mount docker.sock; gunakan Docker API proxy dengan izin terbatas bila perlu.':
    'Remove the docker.sock mount; use a Docker API proxy with limited permissions if needed.',
  'Mount / host memberi akses penuh ke filesystem host.':
    'Mounting the host / gives full access to the host filesystem.',
  'Mount hanya direktori yang dibutuhkan, read-only bila memungkinkan.':
    'Mount only needed directories, read-only where possible.',
  'Port 22 yang terbuka memperluas permukaan serangan.':
    'An open port 22 widens the attack surface.',
  'Hapus mapping port 22; kelola container via docker exec.':
    'Remove the port 22 mapping; manage the container via docker exec.',
  'Hapus mapping port daemon Docker.': 'Remove the Docker daemon port mapping.',
  'Secret yang ditulis langsung di Compose tersimpan di file dan riwayat git — gunakan docker secret atau file .env yang tidak di-commit.':
    'A secret written directly in Compose is stored in the file and git history — use docker secret or an uncommitted .env file.',
  'Pindahkan ke docker secret atau variabel lingkungan runtime.':
    'Move it to docker secret or a runtime environment variable.',
  'Mode host menonaktifkan isolasi jaringan container.':
    'Host mode disables container network isolation.',
  'Gunakan jaringan bridge dengan port mapping eksplisit.':
    'Use a bridge network with explicit port mappings.',
  'Hapus capability ini; tambahkan hanya capability spesifik yang dibutuhkan.':
    'Remove this capability; add only the specific capabilities needed.',
  'Filesystem container dapat ditulis — pertimbangkan read_only dengan tmpfs untuk direktori yang butuh tulis.':
    'The container filesystem is writable — consider read_only with tmpfs for directories that need writes.',
  'Tambahkan read_only: true dan tmpfs bila memungkinkan.':
    'Add read_only: true and tmpfs where possible.',
};

const EXACT_HAR_LOCK: Record<string, string> = {
  'Berkas bukan HAR yang valid (JSON tidak dapat diurai).':
    'The file is not a valid HAR (JSON cannot be parsed).',
  'Tidak ada entri ditemukan di HAR ini (log.entries kosong atau hilang).':
    'No entries found in this HAR (log.entries is empty or missing).',
  'Tempel atau jatuhkan berkas .har untuk diaudit.':
    'Paste or drop a .har file to audit.',
  'Parameter URL sensitif ini tercatat di riwayat browser, log server, dan header Referer. Token di URL mudah bocor ke pihak ketiga.':
    'This sensitive URL parameter is recorded in browser history, server logs, and the Referer header. Tokens in URLs easily leak to third parties.',
  'Kirim token lewat header Authorization, bukan query URL.':
    'Send tokens via the Authorization header, not the URL query.',
  'Kredensial Authorization lewat HTTP': 'Authorization credentials over HTTP',
  'Pakai HTTPS untuk semua endpoint yang memakai Authorization.':
    'Use HTTPS for all endpoints that use Authorization.',
  'Basic Auth (Base64, mudah dibaca)': 'Basic Auth (Base64, easily read)',
  'Basic Auth hanya meng-encode Base64 — bukan enkripsi. Bila token ini bocor dari log, kredensial langsung terbaca.':
    'Basic Auth only Base64-encodes — it is not encryption. If this token leaks from logs, the credentials are directly readable.',
  'Cookie dikirim lewat HTTP': 'Cookie sent over HTTP',
  'Pakai HTTPS dan tandai cookie sesi dengan flag Secure.':
    'Use HTTPS and mark session cookies with the Secure flag.',
  'Permintaan HTTP tidak terenkripsi': 'Unencrypted HTTP request',
  'Alihkan semua traffic ke HTTPS (HSTS).': 'Redirect all traffic to HTTPS (HSTS).',
  'Tambahkan flag Secure pada Set-Cookie.': 'Add the Secure flag to Set-Cookie.',
  'Tambahkan flag HttpOnly pada Set-Cookie.': 'Add the HttpOnly flag to Set-Cookie.',
  'Tambahkan SameSite=Lax (atau Strict untuk cookie sesi).':
    'Add SameSite=Lax (or Strict for session cookies).',
  'SameSite=None WAJIB disertai Secure — browser modern akan menolak cookie ini.':
    'SameSite=None MUST be accompanied by Secure — modern browsers will reject this cookie.',
  'Tambahkan flag Secure, atau ubah SameSite menjadi Lax.':
    'Add the Secure flag, or change SameSite to Lax.',
  'Cookie berprefix __Host- wajib memakai flag Secure (dan Path=/ tanpa Domain).':
    'A __Host- prefixed cookie must use the Secure flag (and Path=/ without Domain).',
  'Tambahkan flag Secure dan Path=/, hapus atribut Domain.':
    'Add the Secure flag and Path=/, remove the Domain attribute.',
  'Jangan kembalikan secret di respons API; audit endpoint ini.':
    'Do not return secrets in API responses; audit this endpoint.',
  'Tidak ada temuan privasi/keamanan': 'No privacy/security findings',
  'Tidak ditemukan token di URL, kredensial lewat HTTP, atau cookie tanpa flag pada entri yang diperiksa.':
    'No URL tokens, credentials over HTTP, or flagless cookies were found in the checked entries.',
  'Tetap audit HAR baru secara berkala.': 'Keep auditing new HARs periodically.',
  'Tempel atau jatuhkan berkas lockfile untuk diaudit.':
    'Paste or drop a lockfile to audit.',
  'Jenis lockfile tidak dikenali — dukung package-lock.json, yarn.lock, pnpm-lock.yaml, go.sum, dan requirements.txt.':
    'Lockfile type not recognized — supported: package-lock.json, yarn.lock, pnpm-lock.yaml, go.sum, and requirements.txt.',
  'Tidak ada paket ditemukan di package-lock.json ini.':
    'No packages found in this package-lock.json.',
  'Tidak ada paket ditemukan di yarn.lock ini.':
    'No packages found in this yarn.lock.',
  'Tidak ada paket ditemukan di pnpm-lock.yaml ini.':
    'No packages found in this pnpm-lock.yaml.',
  'Tidak ada modul ditemukan di go.sum ini.': 'No modules found in this go.sum.',
  'Tidak ada paket ditemukan di requirements.txt ini.':
    'No packages found in this requirements.txt.',
  'Paket diunduh dari index HTTP tanpa enkripsi — dapat disadap/diganti di jaringan.':
    'Packages are downloaded from an HTTP index without encryption — they can be intercepted/replaced on the network.',
  'Ganti --index-url dengan HTTPS (mis. https://pypi.org/simple).':
    'Replace --index-url with HTTPS (e.g. https://pypi.org/simple).',
  'Index paket non-PyPI — pastikan index ini tepercaya dan diaudit.':
    'A non-PyPI package index — make sure this index is trusted and audited.',
  'Pakai PyPI resmi bila memungkinkan, atau pin hash untuk paket dari index ini.':
    'Use official PyPI where possible, or pin hashes for packages from this index.',
  'Pakai URL HTTPS dan tambahkan hash (--hash=sha256:...).':
    'Use an HTTPS URL and add a hash (--hash=sha256:...).',
  'Tambahkan hash sha256 pada URL langsung.': 'Add a sha256 hash to the direct URL.',
  'requirements.txt bersih dari temuan umum': 'requirements.txt is clean of common findings',
  'Semua paket di-pin dan index memakai HTTPS.':
    'All packages are pinned and the index uses HTTPS.',
  'Tetap perbarui pin secara berkala.': 'Keep updating pins periodically.',
  'Ganti resolved URL dengan HTTPS.': 'Replace the resolved URL with HTTPS.',
  'Pin ke commit SHA penuh (git+https://...#<40 hex>).':
    'Pin to a full commit SHA (git+https://...#<40 hex>).',
  'Pastikan registri ini tepercaya; bila tidak sengaja, kembalikan ke registry.npmjs.org.':
    'Make sure this registry is trusted; if unintended, switch back to registry.npmjs.org.',
  'Jalankan ulang install dengan npm/yarn/pnpm terbaru agar integrity terisi.':
    'Re-run install with the latest npm/yarn/pnpm so integrity gets filled in.',
  'Lockfile bersih dari temuan umum': 'Lockfile is clean of common findings',
  'Semua paket memakai HTTPS, punya integrity, dan tanpa duplikasi versi.':
    'All packages use HTTPS, have integrity, and have no duplicate versions.',
  'Tetap perbarui lockfile setiap rilis.': 'Keep updating the lockfile every release.',
  'Unduh laporan JSON/CSV untuk daftar lengkap.':
    'Download the JSON/CSV report for the full list.',
  'JSON tidak valid': 'Invalid JSON',
};

// Chunk G: PII/secret/security-txt/SRI/webserver (sec-lite) +
// SAML/SBOM/X.509 (sec-core). Deskripsi/remediasi 75 aturan secret
// (rules.json) diterjemahkan exact; judul "<nama> terdeteksi" lewat pola.
const EXACT_G: Record<string, string> = {
  // PII redactor
  'Tidak ada PII atau rahasia terdeteksi': 'No PII or secrets detected',
  'Tidak ditemukan pola email, IP, nomor telepon, kartu, JWT, atau kredensial pada masukan ini.': 'No email, IP, phone number, card, JWT, or credential patterns were found in this input.',
  'Tetap jalankan redaksi sebelum membagikan log ke pihak ketiga.': 'Still run redaction before sharing logs with third parties.',
  'Periksa hasil redaksi sebelum dibagikan; pastikan tidak ada pola kustom yang terlewat.': 'Review the redacted result before sharing; make sure no custom pattern was missed.',
  'Kartu kredit': 'Credit card',
  'Alamat IP': 'IP address',
  'Alamat IPv6': 'IPv6 address',
  'Nomor telepon': 'Phone number',
  // Secret scan (aturan rules.json: deskripsi + remediasi)
  'Access Key ID AWS terdeteksi. Kunci ini memberi akses ke akun AWS.': 'AWS Access Key ID detected. This key grants access to the AWS account.',
  'Cabut kunci di IAM Console, buat kunci baru, dan simpan di secret manager.': 'Revoke the key in the IAM Console, create a new key, and store it in a secret manager.',
  'Secret Access Key AWS terdeteksi.': 'AWS Secret Access Key detected.',
  'Cabut kunci di IAM Console dan rotasi segera; jangan simpan di file konfigurasi.': 'Revoke the key in the IAM Console and rotate immediately; do not store it in configuration files.',
  'Token sesi sementara AWS terdeteksi.': 'Temporary AWS session token detected.',
  'Token sesi kedaluwarsa sendiri, tapi jangan commit; gunakan IAM Roles.': 'Session tokens expire on their own, but do not commit them; use IAM Roles.',
  'File kunci service account Google Cloud terdeteksi.': 'Google Cloud service account key file detected.',
  'Cabut kunci di IAM GCP, buat kunci baru, dan simpan di secret manager.': 'Revoke the key in GCP IAM, create a new key, and store it in a secret manager.',
  'API key Google (termasuk Firebase) terdeteksi.': 'Google API key (including Firebase) detected.',
  'Batasi key di Google Cloud Console (API + referrer/IP) dan rotasi.': 'Restrict the key in Google Cloud Console (API + referrer/IP) and rotate it.',
  'Token akses OAuth Google terdeteksi.': 'Google OAuth access token detected.',
  'Cabut token dan gunakan alur OAuth dengan penyimpanan aman.': 'Revoke the token and use the OAuth flow with secure storage.',
  'Client secret OAuth Google terdeteksi.': 'Google OAuth client secret detected.',
  'Rotasi client secret di Google Cloud Console.': 'Rotate the client secret in Google Cloud Console.',
  'Refresh token Google terdeteksi (berumur panjang).': 'Google refresh token detected (long-lived).',
  'Cabut token di akun Google dan simpan di secret manager.': 'Revoke the token in the Google account and store it in a secret manager.',
  'Kunci akun Azure Storage terdeteksi.': 'Azure Storage account key detected.',
  'Rotasi kunci di Azure Portal dan gunakan Managed Identity bila memungkinkan.': 'Rotate the key in the Azure Portal and use Managed Identity where possible.',
  'Signature Shared Access Signature Azure terdeteksi.': 'Azure Shared Access Signature detected.',
  'Buat SAS baru dengan masa berlaku pendek dan izin minimal.': 'Create a new SAS with a short lifetime and minimal permissions.',
  'Client secret Azure AD terdeteksi.': 'Azure AD client secret detected.',
  'Rotasi secret di App Registration Azure.': 'Rotate the secret in the Azure App Registration.',
  'Personal Access Token GitHub terdeteksi.': 'GitHub Personal Access Token detected.',
  'Cabut token di Settings GitHub dan buat ulang dengan scope minimal.': 'Revoke the token in GitHub Settings and recreate it with minimal scope.',
  'Fine-grained Personal Access Token GitHub terdeteksi.': 'GitHub fine-grained Personal Access Token detected.',
  'Cabut token di Settings GitHub dan buat ulang dengan izin minimal.': 'Revoke the token in GitHub Settings and recreate it with minimal permissions.',
  'Personal Access Token GitLab terdeteksi.': 'GitLab Personal Access Token detected.',
  'Cabut token di GitLab dan buat ulang dengan scope minimal.': 'Revoke the token in GitLab and recreate it with minimal scope.',
  'Token runner GitLab terdeteksi.': 'GitLab runner token detected.',
  'Reset token runner di GitLab.': 'Reset the runner token in GitLab.',
  'Secret key Stripe terdeteksi.': 'Stripe secret key detected.',
  'Rotasi key di Dashboard Stripe dan jangan commit key live.': 'Rotate the key in the Stripe Dashboard and never commit live keys.',
  'Webhook signing secret Stripe terdeteksi.': 'Stripe webhook signing secret detected.',
  'Rotasi endpoint secret di Dashboard Stripe.': 'Rotate the endpoint secret in the Stripe Dashboard.',
  'Publishable key Stripe terdeteksi (dirancang untuk klien, tapi sebaiknya tidak di-hardcode di repo).': 'Stripe publishable key detected (designed for clients, but best not hard-coded in a repo).',
  'Pindahkan ke variabel lingkungan atau konfigurasi build.': 'Move it to an environment variable or build configuration.',
  'Token Slack terdeteksi.': 'Slack token detected.',
  'Cabut token di Slack API dan buat ulang.': 'Revoke the token in the Slack API and recreate it.',
  'URL webhook Slack terdeteksi (siapa pun bisa mengirim pesan ke channel).': 'Slack webhook URL detected (anyone can post messages to the channel).',
  'Hapus webhook di Slack dan buat URL baru.': 'Delete the webhook in Slack and create a new URL.',
  'API key OpenAI terdeteksi.': 'OpenAI API key detected.',
  'Cabut key di platform OpenAI dan buat ulang.': 'Revoke the key on the OpenAI platform and recreate it.',
  'Organization ID OpenAI terdeteksi.': 'OpenAI Organization ID detected.',
  'ID organisasi bukan secret, tapi hindari menyebarkannya di repo publik.': 'An organization ID is not a secret, but avoid spreading it in public repos.',
  'API key Anthropic terdeteksi.': 'Anthropic API key detected.',
  'Cabut key di Console Anthropic dan buat ulang.': 'Revoke the key in the Anthropic Console and recreate it.',
  'Header private key PEM terdeteksi — file kunci privat tidak boleh ada di repo.': 'PEM private key header detected — private key files must not be in a repo.',
  'Hapus kunci dari repo, cabut/rotasi pasangan kuncinya, dan simpan di secret manager.': 'Remove the key from the repo, revoke/rotate the key pair, and store it in a secret manager.',
  'Blok private key PGP terdeteksi.': 'PGP private key block detected.',
  'Cabut kunci PGP dan buat pasangan kunci baru.': 'Revoke the PGP key and create a new key pair.',
  'Secret key age terdeteksi.': 'age secret key detected.',
  'Rotasi kunci age dan hapus dari repo.': 'Rotate the age key and remove it from the repo.',
  'Token JWT terdeteksi (mungkin berisi klaim sensitif dan dapat dipakai ulang).': 'JWT token detected (may contain sensitive claims and can be replayed).',
  'Jangan commit token; periksa masa berlaku dan rotasi bila bocor.': 'Do not commit tokens; check the expiry and rotate if leaked.',
  'URI koneksi PostgreSQL (berisi kredensial) terdeteksi.': 'PostgreSQL connection URI (containing credentials) detected.',
  'Pindahkan ke variabel lingkungan dan rotasi password database.': 'Move it to an environment variable and rotate the database password.',
  'URI koneksi MySQL (berisi kredensial) terdeteksi.': 'MySQL connection URI (containing credentials) detected.',
  'URI koneksi MongoDB (berisi kredensial) terdeteksi.': 'MongoDB connection URI (containing credentials) detected.',
  'URI koneksi Redis (berisi kredensial) terdeteksi.': 'Redis connection URI (containing credentials) detected.',
  'Pindahkan ke variabel lingkungan dan rotasi password.': 'Move it to an environment variable and rotate the password.',
  'URI koneksi AMQP/RabbitMQ (berisi kredensial) terdeteksi.': 'AMQP/RabbitMQ connection URI (containing credentials) detected.',
  'URL dengan username dan password tertanam terdeteksi.': 'URL with embedded username and password detected.',
  'Gunakan credential helper / token dengan scope minimal, jangan tanam di URL.': 'Use a credential helper / minimally scoped token; do not embed it in the URL.',
  'URL SSH/FTP dengan password tertanam terdeteksi.': 'SSH/FTP URL with an embedded password detected.',
  'Gunakan autentikasi berbasis kunci SSH, bukan password di URL.': 'Use SSH key-based authentication, not a password in the URL.',
  'Header Authorization Basic (base64 dari user:password) terdeteksi.': 'Authorization Basic header (base64 of user:password) detected.',
  'Ganti dengan token berumur pendek dan simpan di secret manager.': 'Replace it with a short-lived token stored in a secret manager.',
  'Header Authorization Bearer terdeteksi.': 'Authorization Bearer token header detected.',
  'Rotasi token dan simpan di secret manager.': 'Rotate the token and store it in a secret manager.',
  'Token akses npm terdeteksi.': 'npm access token detected.',
  'Cabut token di npm dan buat token granular baru.': 'Revoke the token on npm and create a new granular token.',
  'Auth token npm dari .npmrc terdeteksi.': 'npm auth token from .npmrc detected.',
  'Cabut token di npm dan jangan commit file .npmrc berisi token.': 'Revoke the token on npm and do not commit an .npmrc containing a token.',
  'Token API PyPI terdeteksi.': 'PyPI API token detected.',
  'Cabut token di PyPI dan buat token baru dengan scope proyek.': 'Revoke the token on PyPI and create a new project-scoped token.',
  'Personal Access Token Docker Hub terdeteksi.': 'Docker Hub Personal Access Token detected.',
  'Cabut token di Docker Hub dan buat ulang.': 'Revoke the token on Docker Hub and recreate it.',
  'Kredensial Docker ter-encode base64 terdeteksi di config.': 'Base64-encoded Docker credentials detected in config.',
  'Hapus dari config.json dan login ulang dengan credential store.': 'Remove them from config.json and log in again with a credential store.',
  'API key Twilio terdeteksi.': 'Twilio API key detected.',
  'Cabut key di Console Twilio dan buat ulang.': 'Revoke the key in the Twilio Console and recreate it.',
  'API key SendGrid terdeteksi.': 'SendGrid API key detected.',
  'Cabut key di SendGrid dan buat ulang dengan izin minimal.': 'Revoke the key in SendGrid and recreate it with minimal permissions.',
  'API key Mailgun terdeteksi.': 'Mailgun API key detected.',
  'Rotasi key di Mailgun.': 'Rotate the key in Mailgun.',
  'DSN Sentry terdeteksi (bisa dipakai mengirim event palsu).': 'Sentry DSN detected (can be used to send fake events).',
  'Rotasi DSN di Sentry dan batasi asal event.': 'Rotate the DSN in Sentry and restrict event origins.',
  'API key Datadog terdeteksi.': 'Datadog API key detected.',
  'Rotasi key di Datadog.': 'Rotate the key in Datadog.',
  'API key New Relic terdeteksi.': 'New Relic API key detected.',
  'Rotasi key di New Relic.': 'Rotate the key in New Relic.',
  'Token bot Discord terdeteksi.': 'Discord bot token detected.',
  'Reset token di Discord Developer Portal.': 'Reset the token in the Discord Developer Portal.',
  'Token bot Telegram terdeteksi.': 'Telegram bot token detected.',
  'Cabut token lewat @BotFather dengan /revoke.': 'Revoke the token via @BotFather with /revoke.',
  'Access token Facebook terdeteksi.': 'Facebook access token detected.',
  'Cabut token di Meta dan buat ulang.': 'Revoke the token in Meta and recreate it.',
  'Bearer token Twitter/X terdeteksi.': 'Twitter/X bearer token detected.',
  'Regenerasi token di Developer Portal X.': 'Regenerate the token in the X Developer Portal.',
  'Access token Shopify terdeteksi.': 'Shopify access token detected.',
  'Cabut token di Shopify dan buat ulang.': 'Revoke the token in Shopify and recreate it.',
  'Shared secret Shopify terdeteksi.': 'Shopify shared secret detected.',
  'Rotasi shared secret di Shopify.': 'Rotate the shared secret in Shopify.',
  'Access token Square terdeteksi.': 'Square access token detected.',
  'Cabut token di Square Developer Dashboard.': 'Revoke the token in the Square Developer Dashboard.',
  'OAuth secret Square terdeteksi.': 'Square OAuth secret detected.',
  'Rotasi secret di Square Developer Dashboard.': 'Rotate the secret in the Square Developer Dashboard.',
  'Access token Braintree terdeteksi.': 'Braintree access token detected.',
  'Rotasi token di Braintree Control Panel.': 'Rotate the token in the Braintree Control Panel.',
  'Token DigitalOcean terdeteksi.': 'DigitalOcean token detected.',
  'Cabut token di DigitalOcean dan buat ulang.': 'Revoke the token in DigitalOcean and recreate it.',
  'API token Cloudflare terdeteksi.': 'Cloudflare API token detected.',
  'Cabut token di Cloudflare dan buat token baru dengan izin minimal.': 'Revoke the token in Cloudflare and create a new one with minimal permissions.',
  'Token Netlify terdeteksi.': 'Netlify token detected.',
  'Cabut token di Netlify dan buat ulang.': 'Revoke the token in Netlify and recreate it.',
  'API token Okta terdeteksi.': 'Okta API token detected.',
  'Cabut token di Okta Admin Console.': 'Revoke the token in the Okta Admin Console.',
  'API token Atlassian terdeteksi.': 'Atlassian API token detected.',
  'Cabut token di Atlassian dan buat ulang.': 'Revoke the token in Atlassian and recreate it.',
  'Access key Alibaba Cloud terdeteksi.': 'Alibaba Cloud access key detected.',
  'Nonaktifkan key di Alibaba Cloud RAM dan buat ulang.': 'Disable the key in Alibaba Cloud RAM and recreate it.',
  'SecretId Tencent Cloud terdeteksi.': 'Tencent Cloud SecretId detected.',
  'Nonaktifkan key di Tencent CAM dan buat ulang.': 'Disable the key in Tencent CAM and recreate it.',
  'API key Yandex terdeteksi.': 'Yandex API key detected.',
  'Cabut key di Yandex Cloud dan buat ulang.': 'Revoke the key in Yandex Cloud and recreate it.',
  'Token Vault terdeteksi.': 'Vault token detected.',
  'Cabut token di Vault dan buat token baru dengan policy minimal.': 'Revoke the token in Vault and create a new one with a minimal policy.',
  'Data otoritas sertifikat kubeconfig terdeteksi (bisa dipakai memalsukan klaster).': 'Kubeconfig certificate authority data detected (can be used to impersonate the cluster).',
  'Hapus kubeconfig dari repo; gunakan akses klaster via identitas terkelola.': 'Remove the kubeconfig from the repo; use managed-identity cluster access.',
  'Connection string database dengan password terdeteksi.': 'Database connection string with a password detected.',
  'Client secret Auth0 terdeteksi.': 'Auth0 client secret detected.',
  'Rotasi secret di Auth0 Dashboard.': 'Rotate the secret in the Auth0 Dashboard.',
  'Variabel lingkungan dengan nama secret/password/token berisi nilai berkadar entropi tinggi.': 'Environment variable with a secret/password/token name containing a high-entropy value.',
  'Pindahkan nilai ke secret manager dan jangan commit file .env.': 'Move the value to a secret manager and do not commit the .env file.',
  'Penetapan api_key dengan nilai berkadar entropi tinggi terdeteksi.': 'api_key assignment with a high-entropy value detected.',
  'Pindahkan ke secret manager dan rotasi key tersebut.': 'Move it to a secret manager and rotate the key.',
  'Penetapan password dengan nilai berkadar entropi cukup tinggi terdeteksi.': 'Password assignment with a fairly high-entropy value detected.',
  'Ganti password, simpan di password manager, dan jangan commit.': 'Change the password, store it in a password manager, and do not commit it.',
  'Penetapan token/secret dengan nilai berkadar entropi tinggi terdeteksi.': 'Token/secret assignment with a high-entropy value detected.',
  'Pindahkan ke secret manager dan rotasi token tersebut.': 'Move it to a secret manager and rotate the token.',
  'Penetapan private_key berisi nilai panjang terdeteksi.': 'private_key assignment containing a long value detected.',
  'Hapus dari repo dan rotasi pasangan kuncinya.': 'Remove it from the repo and rotate the key pair.',
  'Penetapan kunci heksadesimal panjang terdeteksi.': 'Long hexadecimal key assignment detected.',
  'Pindahkan ke secret manager dan rotasi kunci tersebut.': 'Move it to a secret manager and rotate the key.',
  'ARN AWS terdeteksi (mengungkap nomor akun AWS).': 'AWS ARN detected (reveals the AWS account number).',
  'ARN bukan secret, tapi hindari menyebarkannya di repo publik.': 'An ARN is not a secret, but avoid spreading it in public repos.',
  'URL Git berisi kredensial': 'Git URL with credentials',
  'URL SSH/FTP berisi kredensial': 'SSH/FTP URL with credentials',
  'Header Basic Auth': 'Basic Auth header',
  'Header Bearer Token': 'Bearer token header',
  'Variabel lingkungan berisi secret': 'Environment variable containing a secret',
  'API Key generik': 'Generic API key',
  'Password generik': 'Generic password',
  'Token generik': 'Generic token',
  'Private key generik': 'Generic private key',
  'Kunci heksadesimal': 'Hexadecimal key',
  'ARN AWS': 'AWS ARN',
  'Tidak ada secret terdeteksi': 'No secrets detected',
  'Tidak ditemukan pola kunci/API yang dikenali pada masukan ini.': 'No recognized key/API patterns were found in this input.',
  'Tetap simpan secret di secret manager dan jangan commit ke repositori.': 'Keep secrets in a secret manager and never commit them to a repository.',
  // security.txt
  'Dokumen ditandatangani PGP (RFC 9116 §4.3)': 'Document is PGP-signed (RFC 9116 §4.3)',
  'Tanda tangan PGP terdeteksi. Catatan: tanda tangan membuktikan keaslian, tetapi verifikasi kriptografis kunci tidak dilakukan di sini — periksa sidik jari kunci terhadap kanal tepercaya.': 'PGP signature detected. Note: a signature proves authenticity, but cryptographic key verification is not done here — check the key fingerprint against a trusted channel.',
  'Verifikasi tanda tangan dengan kunci publik yang dipublikasikan di kanal resmi Anda.': 'Verify the signature with the public key published on your official channel.',
  'Field Contact wajib tidak ada': 'Required Contact field is missing',
  'RFC 9116 mewajibkan setidaknya satu field Contact agar peneliti keamanan dapat menghubungi Anda.': 'RFC 9116 requires at least one Contact field so security researchers can reach you.',
  'Tambahkan Contact: mailto:security@domain-anda (atau URL https:// formulir laporan).': 'Add Contact: mailto:security@your-domain (or an https:// report form URL).',
  'Contact harus berupa mailto: atau URL https:// (RFC 9116).': 'Contact must be a mailto: or https:// URL (RFC 9116).',
  'Ganti dengan Contact: mailto:security@domain-anda.': 'Replace it with Contact: mailto:security@your-domain.',
  'Field Expires wajib tidak ada': 'Required Expires field is missing',
  'RFC 9116 mewajibkan Expires agar peneliti tahu kapan informasi ini kedaluwarsa.': 'RFC 9116 requires Expires so researchers know when this information goes stale.',
  'Tambahkan Expires: <tanggal RFC 3339, maksimal 1 tahun ke depan>.': 'Add Expires: <RFC 3339 date, at most 1 year ahead>.',
  'Expires harus berupa tanggal-waktu RFC 3339, contoh 2027-06-01T00:00:00Z.': 'Expires must be an RFC 3339 date-time, e.g. 2027-06-01T00:00:00Z.',
  'Perbaiki format Expires ke RFC 3339.': 'Fix the Expires format to RFC 3339.',
  'Dokumen security.txt ini sudah kedaluwarsa — peneliti akan mengabaikannya.': 'This security.txt document has expired — researchers will ignore it.',
  'Perbarui Expires ke tanggal dalam 1 tahun ke depan.': 'Update Expires to a date within the next year.',
  'RFC 9116 §3.4.2: nilai Expires TIDAK BOLEH lebih dari satu tahun sejak tanggal publikasi.': 'RFC 9116 §3.4.2: the Expires value MUST NOT be more than one year from the publication date.',
  'Atur Expires maksimal 1 tahun ke depan.': 'Set Expires to at most 1 year ahead.',
  'Dokumen segera kedaluwarsa — jadwalkan pembaruan.': 'The document expires soon — schedule an update.',
  'Perbarui Expires sebelum tanggal tersebut.': 'Update Expires before that date.',
  'Canonical menunjuk lokasi kanonis dokumen; harus memakai https.': 'Canonical points to the canonical location of the document; it must use https.',
  'Ganti dengan URL https:// lengkap ke /.well-known/security.txt.': 'Replace it with the full https:// URL to /.well-known/security.txt.',
  'Preferred-Languages berisi tag bahasa BCP 47, contoh en, id, en-US.': 'Preferred-Languages contains BCP 47 language tags, e.g. en, id, en-US.',
  'Perbaiki tag bahasa ke format BCP 47.': 'Fix the language tag to BCP 47 format.',
  'Dokumen security.txt valid (RFC 9116)': 'security.txt document is valid (RFC 9116)',
  'Field wajib Contact dan Expires ada dan valid.': 'The required Contact and Expires fields are present and valid.',
  'Publikasikan di /.well-known/security.txt dan perbarui Expires sebelum kedaluwarsa.': 'Publish it at /.well-known/security.txt and update Expires before it lapses.',
  // SRI hash
  'Tempel atau jatuhkan konten file yang ingin dihitung hash-nya.': 'Paste or drop the file content you want to hash.',
  'Tempel nilai integrity (mis. sha384-...) atau tag <script>/<link> lengkap untuk diverifikasi.': 'Paste an integrity value (e.g. sha384-...) or a full <script>/<link> tag to verify.',
  'Format integrity tidak dikenali — harus diawali sha256-, sha384-, atau sha512-.': 'Integrity format not recognized — it must start with sha256-, sha384-, or sha512-.',
  'Integrity cocok — konten tidak berubah': 'Integrity matches — content unchanged',
  'Hash konten sama dengan nilai integrity — file yang dimuat sama dengan yang Anda periksa.': 'The content hash equals the integrity value — the loaded file is the one you reviewed.',
  'Tidak ada tindakan. Pakai tag ini apa adanya.': 'No action needed. Use this tag as-is.',
  'Integrity TIDAK COCOK — konten berubah / file salah': 'Integrity MISMATCH — content changed / wrong file',
  'Hash konten berbeda dari nilai integrity — file sudah berubah sejak tag dibuat, atau Anda memeriksa file yang salah.': 'The content hash differs from the integrity value — the file changed since the tag was created, or you are checking the wrong file.',
  'JANGAN pakai tag ini. Buat ulang hash dari file yang benar, atau periksa apakah CDN/file disusupi.': 'DO NOT use this tag. Regenerate the hash from the correct file, or check whether the CDN/file was tampered with.',
  'Hash Subresource Integrity berhasil dihitung dari konten. Salin tag di bawah ke HTML Anda.': 'The Subresource Integrity hash was computed from the content. Copy the tag below into your HTML.',
  'Pakai sha384 untuk keseimbangan keamanan dan panjang; tambahkan crossorigin="anonymous" agar browser memverifikasi.': 'Use sha384 for a balance of security and length; add crossorigin="anonymous" so the browser verifies it.',
  'URL file belum diisi — tag belum bisa dibuat': 'File URL not filled in — tag cannot be generated yet',
  'url kosong': 'empty url',
  'Hash sudah dihitung; isi URL file (src/href) untuk menghasilkan tag <script>/<link> siap salin.': 'The hash is computed; fill in the file URL (src/href) to generate a copy-ready <script>/<link> tag.',
  'Isi kolom URL file, lalu salin tag yang dihasilkan.': 'Fill in the file URL field, then copy the generated tag.',
  // Webserver / edge config
  'tidak ada blok header yang dikenali': 'no recognized header blocks',
  'server_tokens on — versi server dibocorkan': 'server_tokens on — server version leaked',
  'Header Server mengekspos versi Nginx (fingerprinting) kepada penyerang.': 'The Server header exposes the Nginx version (fingerprinting) to attackers.',
  'Atur server_tokens off; di http/server/location.': 'Set server_tokens off; in http/server/location.',
  'TLS 1.0/1.1 dan SSLv2/SSLv3 sudah tidak aman (POODLE, BEAST, dan kelemahan cipher lama).': 'TLS 1.0/1.1 and SSLv2/SSLv3 are no longer safe (POODLE, BEAST, and legacy cipher weaknesses).',
  'Gunakan hanya TLSv1.2 dan TLSv1.3.': 'Use only TLSv1.2 and TLSv1.3.',
  'Gunakan cipher modern, contoh ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256.': 'Use modern ciphers, e.g. ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256.',
  'autoindex on — daftar direktori terbuka': 'autoindex on — directory listing exposed',
  'Pengunjung dapat melihat isi direktori (information disclosure).': 'Visitors can see directory contents (information disclosure).',
  'Matikan autoindex kecuali memang dibutuhkan.': 'Turn autoindex off unless it is truly needed.',
  'Ketidakcocokan garis miring location/alias (path traversal)': 'location/alias trailing-slash mismatch (path traversal)',
  'Samakan garis miring akhir: bila location diakhiri /, alias juga harus diakhiri /.': 'Match the trailing slashes: if location ends with /, alias must also end with /.',
  'X-XSS-Protection: 1 aktif (trap 3)': 'X-XSS-Protection: 1 enabled',
  'Header X-XSS-Protection yang usang dan harus dimatikan (0) atau dihilangkan bila CSP aktif.': 'The obsolete X-XSS-Protection header must be disabled (0) or removed when CSP is active.',
  'Hapus X-XSS-Protection atau atur 0; andalkan Content-Security-Policy.': 'Remove X-XSS-Protection or set it to 0; rely on Content-Security-Policy.',
  'Hapus header ini; andalkan Content-Security-Policy.': 'Remove this header; rely on Content-Security-Policy.',
  'root mengandung .. — berpotensi path traversal': 'root contains .. — potential path traversal',
  'Root dengan .. dapat menunjuk ke luar direktori yang dimaksud.': 'A root with .. can point outside the intended directory.',
  'Gunakan path absolut tanpa .. .': 'Use an absolute path without .. .',
  'Versi server tidak dibocorkan.': 'The server version is not leaked.',
  'Pertahankan server_tokens off.': 'Keep server_tokens off.',
  'ssl_ciphers tidak disetel (pakai default Nginx)': 'ssl_ciphers not set (using Nginx defaults)',
  'Default Nginx modern sudah aman, tapi eksplisit lebih baik untuk audit.': 'Modern Nginx defaults are already safe, but explicit is better for auditing.',
  'Pertimbangkan menetapkan ssl_ciphers eksplisit yang modern.': 'Consider setting explicit modern ssl_ciphers.',
  'Tidak ada redirect HTTP → HTTPS terdeteksi': 'No HTTP → HTTPS redirect detected',
  'Tidak ditemukan return 301 https:// di konfigurasi — pastikan ada server yang mengalihkan port 80 ke HTTPS.': 'No return 301 https:// found in the configuration — make sure a server redirects port 80 to HTTPS.',
  'Tambahkan server listen 80 dengan return 301 https://$host$request_uri;': 'Add a listen 80 server with return 301 https://$host$request_uri;',
  'Header Server mengekspos nama/versi perangkat lunak server.': 'The Server header exposes the server software name/version.',
  'Hapus atau samarkan header Server di edge.': 'Remove or mask the Server header at the edge.',
  'Semua header keamanan utama ada': 'All main security headers present',
  'CSP, HSTS, X-Frame-Options, dan X-Content-Type-Options ditemukan di semua blok.': 'CSP, HSTS, X-Frame-Options, and X-Content-Type-Options were found in every block.',
  'Pertahankan dan audit berkala.': 'Keep them and audit periodically.',
  // SAML
  'Tempel respons SAML (XML, Base64, atau Base64+deflate) untuk diperiksa.': 'Paste a SAML response (XML, Base64, or Base64+deflate) to inspect.',
  'Input bukan XML maupun Base64 yang valid.': 'Input is neither valid XML nor valid Base64.',
  'Hasil decode bukan dokumen XML SAML.': 'The decoded result is not a SAML XML document.',
  'Gagal mendekompresi (bukan data deflate yang valid).': 'Decompression failed (not valid deflate data).',
  'Hasil dekompresi melebihi batas 2 MB — ditolak sebagai kemungkinan flate bomb.': 'The decompressed result exceeds the 2 MB limit — rejected as a possible flate bomb.',
  'Dokumen ditolak: mengandung <!DOCTYPE atau <!ENTITY (risiko Billion Laughs / XXE).': 'Document rejected: contains <!DOCTYPE or <!ENTITY (Billion Laughs / XXE risk).',
  'Dokumen ditolak: mengandung deklarasi <!DOCTYPE/<!ENTITY.': 'Document rejected: contains a <!DOCTYPE/<!ENTITY declaration.',
  'Dokumen XML ini bukan respons SAML (tidak ada Assertion/Issuer).': 'This XML document is not a SAML response (no Assertion/Issuer).',
  'Issuer tidak ditemukan': 'Issuer not found',
  'Respons SAML tanpa elemen Issuer — penerima tidak dapat memastikan siapa yang menerbitkan assertion ini.': 'SAML response without an Issuer element — the recipient cannot tell who issued this assertion.',
  'Pastikan IdP menyertakan <Issuer> di Response dan Assertion.': 'Make sure the IdP includes <Issuer> in the Response and Assertion.',
  'Periksa log IdP untuk alasan penolakan.': 'Check the IdP logs for the rejection reason.',
  'Respons/assertion tanpa tanda tangan digital': 'Response/assertion without a digital signature',
  'Tidak ditemukan elemen <ds:Signature> — keaslian respons ini TIDAK dapat diverifikasi. Catatan: tool ini hanya memeriksa keberadaan tanda tangan, bukan memverifikasi kriptografisnya.': 'No <ds:Signature> element found — the authenticity of this response CANNOT be verified. Note: this tool only checks signature presence, not cryptographic validity.',
  'Minta IdP menandatangani Response atau Assertion (disarankan keduanya).': 'Ask the IdP to sign the Response or Assertion (both recommended).',
  'Digest SHA-1 pada tanda tangan': 'SHA-1 digest in the signature',
  'DigestMethod memakai SHA-1 yang sudah rusak (collision).': 'DigestMethod uses SHA-1, which is broken (collisions).',
  'Ganti DigestMethod dengan SHA-256.': 'Replace DigestMethod with SHA-256.',
  'SignatureMethod memakai RSA-SHA1 yang sudah tidak aman.': 'SignatureMethod uses RSA-SHA1, which is no longer safe.',
  'Ganti SignatureMethod dengan RSA-SHA256.': 'Replace SignatureMethod with RSA-SHA256.',
  'Conditions tanpa batas waktu (NotBefore/NotOnOrAfter hilang)': 'Conditions without time bounds (NotBefore/NotOnOrAfter missing)',
  'Assertion tanpa jendela waktu berlaku — assertion yang dicuri dapat dipakai ulang tanpa batas.': 'Assertion without a validity window — a stolen assertion can be replayed indefinitely.',
  'Sertakan NotBefore dan NotOnOrAfter dengan jendela sempit (±5 menit).': 'Include NotBefore and NotOnOrAfter with a narrow window (±5 minutes).',
  'Assertion kedaluwarsa (NotOnOrAfter lewat)': 'Assertion expired (NotOnOrAfter passed)',
  'Minta assertion baru dari IdP.': 'Request a new assertion from the IdP.',
  'Audience tidak ditemukan': 'Audience not found',
  'Tanpa Audience, assertion ini dapat dipakai ulang di service provider lain (token confusion).': 'Without an Audience, this assertion can be replayed at another service provider (token confusion).',
  'Sertakan <Audience> berisi entityID service provider Anda.': 'Include <Audience> containing your service provider entityID.',
  'Assertion tidak terenkripsi (plaintext)': 'Assertion not encrypted (plaintext)',
  'Assertion dikirim plaintext (hanya ditandatangani, tidak dienkripsi). Wajar bila transport memakai TLS, tetapi atribut sensitif dapat dibaca siapa pun yang melihat respons.': 'The assertion is sent in plaintext (signed only, not encrypted). Normal when transport uses TLS, but sensitive attributes can be read by anyone who sees the response.',
  'Pertimbangkan <EncryptedAssertion> bila atribut berisi data sensitif.': 'Consider <EncryptedAssertion> if attributes contain sensitive data.',
  'NameID tanpa atribut Format': 'NameID without a Format attribute',
  'NameID tanpa Format membuat SP menebak jenis pengenal (email, persistent, transient).': 'A NameID without Format forces the SP to guess the identifier type (email, persistent, transient).',
  'Sertakan Format (mis. urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress).': 'Include Format (e.g. urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress).',
  'Respons SAML bersih dari temuan umum': 'SAML response clean of common findings',
  'Tanda tangan ada, Conditions dan Audience lengkap, dan assertion masih berlaku.': 'Signature present, Conditions and Audience complete, and the assertion is still valid.',
  'Ingat: tool ini tidak memverifikasi tanda tangan secara kriptografis.': 'Remember: this tool does not verify signatures cryptographically.',
  // SBOM
  'Dokumen SPDX 3.0 tidak dapat diurai sebagai JSON-LD.': 'The SPDX 3.0 document cannot be parsed as JSON-LD.',
  'Tempel atau jatuhkan berkas SBOM (CycloneDX/SPDX) untuk diaudit.': 'Paste or drop an SBOM file (CycloneDX/SPDX) to audit.',
  'Format SBOM tidak dikenali — dukung CycloneDX 1.4–1.7 (JSON/XML), SPDX 2.1–2.3 (JSON/Tag-Value), dan SPDX 3.0 (JSON-LD).': 'SBOM format not recognized — supports CycloneDX 1.4–1.7 (JSON/XML), SPDX 2.1–2.3 (JSON/Tag-Value), and SPDX 3.0 (JSON-LD).',
  'Tidak ada komponen ditemukan di SBOM ini.': 'No components found in this SBOM.',
  'Tambahkan lisensi (atau LicenseRef) untuk komponen ini di SBOM.': 'Add a license (or LicenseRef) for this component in the SBOM.',
  'Konsultasikan kebijakan lisensi perusahaan untuk lisensi copyleft.': 'Consult your company license policy for copyleft licenses.',
  'Tambahkan hash pada komponen SBOM.': 'Add a hash to the SBOM component.',
  'Ganti dengan SHA-256 atau SHA-512.': 'Replace it with SHA-256 or SHA-512.',
  'Hapus entri duplikat dari SBOM.': 'Remove the duplicate entry from the SBOM.',
  'SBOM bersih dari temuan umum': 'SBOM clean of common findings',
  'Semua komponen menyatakan lisensi dan hash integritas.': 'All components declare a license and integrity hash.',
  'Tetap perbarui SBOM setiap rilis.': 'Keep updating the SBOM every release.',
  // X.509
  'Tidak dikenal': 'Unknown',
  'Tempel atau jatuhkan berkas .pem / sertifikat untuk diaudit.': 'Paste or drop a .pem file / certificate to audit.',
  'Berkas ini mengandung KUNCI PRIVAT. Jangan pernah membagikan berkas ini; siapa pun yang memilikinya dapat menyamar sebagai pemilik sertifikat.': 'This file contains a PRIVATE KEY. Never share this file; anyone who has it can impersonate the certificate owner.',
  'Hapus blok kunci privat dari berkas; simpan kunci di secret manager dan rotasi bila sudah tersebar.': 'Remove the private key block from the file; store the key in a secret manager and rotate it if it has spread.',
  'Kirim CSR ini ke CA untuk diterbitkan menjadi sertifikat.': 'Send this CSR to a CA to be issued as a certificate.',
  'Pastikan berkas berisi sertifikat X.509 dalam format PEM.': 'Make sure the file contains an X.509 certificate in PEM format.',
  'Tidak ada blok PEM ditemukan — tempel sertifikat dalam format PEM (-----BEGIN CERTIFICATE-----).': 'No PEM block found — paste a certificate in PEM format (-----BEGIN CERTIFICATE-----).',
  'Tidak ada sertifikat ditemukan di berkas ini.': 'No certificate found in this file.',
  'Urutan rantai kemungkinan terbalik': 'Chain order is probably reversed',
  'Sertifikat pertama di berkas adalah CA, sedangkan yang terakhir bukan CA — urutan yang benar adalah leaf dulu, lalu intermediate, lalu root.': 'The first certificate in the file is a CA while the last is not — the correct order is leaf first, then intermediate, then root.',
  'Urutkan ulang rantai: leaf → intermediate → root.': 'Reorder the chain: leaf → intermediate → root.',
  'Periksa urutan rantai dan pastikan intermediate yang benar disertakan.': 'Check the chain order and make sure the correct intermediate is included.',
  'Terbitkan ulang sertifikat.': 'Reissue the certificate.',
  'Perbarui sertifikat sebelum kedaluwarsa.': 'Renew the certificate before it expires.',
  'Terbitkan ulang dengan RSA ≥2048 bit atau ECDSA P-256.': 'Reissue with RSA ≥2048 bits or ECDSA P-256.',
  'Terbitkan ulang dengan SHA-256 atau lebih kuat.': 'Reissue with SHA-256 or stronger.',
  'Browser modern mengabaikan Common Name — tanpa Subject Alternative Name, sertifikat ini ditolak untuk nama host apa pun.': 'Modern browsers ignore the Common Name — without a Subject Alternative Name, this certificate is rejected for every hostname.',
  'Terbitkan ulang dengan SAN (DNSNames) yang benar.': 'Reissue with correct SANs (DNSNames).',
  'Masa berlaku sertifikat melebihi 825 hari — praktik umum CA publik membatasi ~398 hari agar kunci yang bocor cepat kedaluwarsa.': 'The certificate validity exceeds 825 days — public CAs commonly limit it to ~398 days so leaked keys expire quickly.',
  'Perpendek masa berlaku pada penerbitan berikutnya.': 'Shorten the validity period at the next issuance.',
  'Tidak ada tindakan — kunci sudah pasca-kuantum.': 'No action needed — the key is already post-quantum.',
  'Pada Okt 2026, 8 intermediate eMudhra yang dikompromikan masuk denylist (CVE-2026-111943). Tool ini tidak memvalidasi terhadap trust store sistem — periksa rantai ini dengan trust store yang memuat denylist tersebut.': 'In Oct 2026, 8 compromised eMudhra intermediates entered a denylist (CVE-2026-111943). This tool does not validate against the system trust store — check this chain with a trust store containing that denylist.',
  'Verifikasi rantai dengan trust store terbaru (Go 1.27.3+ memuat denylist ini).': 'Verify the chain with an up-to-date trust store (Go 1.27.3+ includes this denylist).',
  'Rantai sertifikat bersih dari temuan umum': 'Certificate chain clean of common findings',
  'Sertifikat masih berlaku, kunci memadai, SAN lengkap, dan rantai tersambung.': 'Certificates are still valid, keys are adequate, SANs are complete, and the chain connects.',
  'Pantau tanggal kedaluwarsa.': 'Monitor the expiry date.',
};

// Pola berparameter: [regex, pengganti] diterapkan berurutan.
const PATTERNS: Array<[RegExp, string]> = [
  // Galat umum berparameter
  [/^Aksi tidak dikenal: /, 'Unknown action: '],
  [/^jenis tidak dikenal: /, 'unknown type: '],
  [/^jenis record tidak dikenali/, 'record type not recognized'],
  [/^Vektor CVSS v(4\.0|3\.1) tidak valid: /, 'Invalid CVSS v$1 vector: '],
  [/^Versi CVSS tidak dikenal: (\S+) \(pakai 40 atau 31\)$/, 'Unknown CVSS version: $1 (use 40 or 31)'],
  [/^package-lock\.json tidak dapat diurai: /, 'package-lock.json cannot be parsed: '],
  [/^pnpm-lock\.yaml tidak dapat diurai: /, 'pnpm-lock.yaml cannot be parsed: '],
  [/^Jenis lockfile tidak didukung: /, 'Unsupported lockfile type: '],
  [/^Input (.+) melebihi batas (25|160) MB\.$/, 'Input $1 exceeds the $2 MB limit.'],
  // Cookie (nama cookie = nilai pengguna, dipertahankan)
  [/^Cookie (.+): flag Secure tidak ada$/, 'Cookie $1: Secure flag missing'],
  [/^Cookie (.+): flag HttpOnly tidak ada$/, 'Cookie $1: HttpOnly flag missing'],
  [/^Cookie (.+): SameSite tidak ada$/, 'Cookie $1: SameSite missing'],
  [/^Cookie (.+): SameSite=None tanpa Secure \(ditolak browser\)$/, 'Cookie $1: SameSite=None without Secure (rejected by browsers)'],
  [/^Cookie (.+): SameSite bernilai tidak dikenal$/, 'Cookie $1: SameSite has an unrecognized value'],
  [/^Cookie (.+): prefix __Host- tanpa Secure$/, 'Cookie $1: __Host- prefix without Secure'],
  [/^Cookie (.+): prefix __Host- dengan Domain$/, 'Cookie $1: __Host- prefix with Domain'],
  [/^Cookie (.+): prefix __Host- tanpa Path=\/$/, 'Cookie $1: __Host- prefix without Path=/'],
  [/^Cookie (.+): prefix __Host- dipakai dengan benar$/, 'Cookie $1: __Host- prefix used correctly'],
  [/^Cookie (.+): prefix __Secure- tanpa Secure$/, 'Cookie $1: __Secure- prefix without Secure'],
  [/^Cookie (.+): prefix __Secure- dipakai dengan benar$/, 'Cookie $1: __Secure- prefix used correctly'],
  [/^Cookie (.+): cookie sesi \(tanpa Expires\/Max-Age\)$/, 'Cookie $1: session cookie (no Expires/Max-Age)'],
  [/^Cookie (.+): flag keamanan lengkap$/, 'Cookie $1: complete security flags'],
  // CORS
  [/^ACAO spesifik: /, 'Specific ACAO: '],
  [/^Preflight mengizinkan metode: /, 'Preflight allows methods: '],
  // CVSS
  [/^Skor CVSS v/, 'CVSS v'],
  [/^Skor temporal (.+), skor lingkungan (.+)\. Skor dasar di atas adalah skor utama; temporal\/lingkungan menyesuaikan bila metriknya diisi pada vektor\.$/,
    'Temporal score $1, environmental score $2. The base score above is the headline score; temporal/environmental adjust it when their metrics are set in the vector.'],
  [/^Skor dihitung oleh pustaka resmi pandatix\/go-cvss v0\.6\.4 dari vektor yang Anda berikan \(rumus tidak ditulis ulang\)\./,
    'Score computed by the official pandatix/go-cvss v0.6.4 library from the vector you provided (formulas are not reimplemented).'],
  [/ Nomenklatur (\S+) \(B=Base, T=Threat, E=Environmental — menandai kelompok metrik yang terisi\)\./,
    ' Nomenclature $1 (B=Base, T=Threat, E=Environmental — marks which metric groups are filled).'],
  // Headers berparameter
  [/^Referrer-Policy kurang ketat: /, 'Referrer-Policy not strict enough: '],
  [/^(.+) \(nilai tidak dikenal: (.+)\)$/, '$1 (unrecognized value: $2)'],
  [/^Gunakan nilai yang direkomendasikan: /, 'Use the recommended value: '],
  [/^(.+) tidak ada$/, '$1 is missing'],
  [/^nilai: /, 'value: '],
  // Email berparameter
  [/^Mekanisme duplikat: /, 'Duplicate mechanism: '],
  [/^Mekanisme tidak dikenal: /, 'Unknown mechanism: '],
  [/^Mekanisme (.+) bukan bagian dari RFC 7208\.$/, 'Mechanism $1 is not part of RFC 7208.'],
  [/^Terlalu banyak lookup DNS: (\d+) \(batas RFC 7208: 10\)$/, 'Too many DNS lookups: $1 (RFC 7208 limit: 10)'],
  [/^Jumlah lookup DNS: /, 'DNS lookup count: '],
  [/^versi DMARC tidak dikenal: /, 'unknown DMARC version: '],
  [/^Nilai p= tidak valid: /, 'Invalid p= value: '],
  [/^Kebijakan subdomain \(np=(.+)\)$/, 'Subdomain policy (np=$1)'],
  [/^Nilai np= tidak valid: /, 'Invalid np= value: '],
  [/^Nilai psd= tidak valid: /, 'Invalid psd= value: '],
  [/^Nilai t= tidak valid: /, 'Invalid t= value: '],
  [/^Tag (.+)= sudah tidak berlaku \(deprecated\)$/, 'Tag $1= is no longer valid (deprecated)'],
  [/ Nilai saat ini: /, ' Current value: '],
  [/^Hapus (.+) dari record; untuk pengujian gunakan t=y\.$/, 'Remove $1 from the record; use t=y for testing.'],
  [/^Nilai sp= tidak valid: /, 'Invalid sp= value: '],
  [/^Nilai (.+)= tidak valid: /, 'Invalid $1= value: '],
  [/^Perbaiki nilai (.+)=\.$/, 'Fix the $1= value.'],
  [/^Alamat laporan (.+)= tidak valid$/, 'Invalid report address $1='],
  [/^Perbaiki alamat (.+)=\.$/, 'Fix the $1= address.'],
  [/^Tag tidak dikenal: /, 'Unknown tag: '],
  [/^Tag (.+) bukan bagian dari RFC 9989; penerima akan mengabaikannya\.$/,
    'Tag $1 is not part of RFC 9989; receivers will ignore it.'],
  [/^Hapus tag (.+) dari record\.$/, 'Remove tag $1 from the record.'],
  [/^Kunci RSA ≥2048 bit \(DER ~(\d+) byte\)$/, 'RSA key ≥2048 bits (DER ~$1 bytes)'],
  [/^Kunci RSA ~1024 bit \(DER ~(\d+) byte\)$/, 'RSA key ~1024 bits (DER ~$1 bytes)'],
  [/^Kunci RSA terlalu pendek \(DER ~(\d+) byte\)$/, 'RSA key too short (DER ~$1 bytes)'],
  [/^Algoritma kunci tidak dikenal: /, 'Unknown key algorithm: '],
  [/^Mode tidak valid: /, 'Invalid mode: '],
  [/^(\d+) entri mx: ditemukan$/, '$1 mx: entries found'],
  [/^max_age terlalu pendek: (\d+) detik$/, 'max_age too short: $1 seconds'],
  // Dockerfile/Compose berparameter
  [/^Direktif # escape tidak valid: /, 'Invalid # escape directive: '],
  [/^Nilai escape yang didukung: /, 'Supported escape values: '],
  [/ \(backtick\) atau hapus\.$/, ' (backtick) or remove it.'],
  [/^Base image dipin digest: /, 'Base image pinned by digest: '],
  [/^Base image memakai tag :latest atau tanpa tag: /, 'Base image uses the :latest tag or no tag: '],
  [/^Multi-stage build: /, 'Multi-stage build: '],
  [/^Port daemon Docker \((\d+)\) di-EXPOSE$/, 'Docker daemon port ($1) EXPOSEd'],
  [/^(CMD|ENTRYPOINT) memakai shell form$/, '$1 uses shell form'],
  [/^Gunakan exec form: (CMD|ENTRYPOINT) /, 'Use exec form: $1 '],
  [/^Secret di (ENV|ARG) (.+) \(tersimpan di layer image\)$/, 'Secret in $1 $2 (stored in an image layer)'],
  [/^Nilai (ENV|ARG) (.+) tersimpan permanen di layer image dan dapat dibaca siapa pun yang memiliki image — secret di ENV\/ARG bukan rahasia\.$/,
    'The $1 $2 value is stored permanently in an image layer and can be read by anyone who has the image — secrets in ENV/ARG are not secret.'],
  [/^Service (.+) memakai privileged: true$/, 'Service $1 uses privileged: true'],
  [/^Service (.+) memakai image :latest atau tanpa tag: /, 'Service $1 uses a :latest or untagged image: '],
  [/^Service (.+) tanpa user: — berjalan sebagai root$/, 'Service $1 without user: — runs as root'],
  [/^Service (.+) berjalan sebagai root \(user: root\)$/, 'Service $1 runs as root (user: root)'],
  [/^Service (.+) mem-mount docker\.sock$/, 'Service $1 mounts docker.sock'],
  [/^Service (.+) mem-mount root host \(\/\)$/, 'Service $1 mounts the host root (/)'],
  [/^Service (.+) mengekspos port SSH \(22\) ke host$/, 'Service $1 exposes SSH port (22) to the host'],
  [/^Service (.+) mengekspos port daemon Docker \((\d+)\)$/, 'Service $1 exposes the Docker daemon port ($2)'],
  [/^Secret di environment service (.+): (.+)$/, 'Secret in service $1 environment: $2'],
  [/^Service (.+) memakai network_mode: host$/, 'Service $1 uses network_mode: host'],
  [/^Service (.+) menambahkan capability (.+)$/, 'Service $1 adds capability $2'],
  [/^Capability (.+) hampir setara dengan privileged\.$/, 'Capability $1 is almost equivalent to privileged.'],
  [/^Service (.+) tanpa read_only: true$/, 'Service $1 without read_only: true'],
  // HAR berparameter
  [/^Token di URL \((.+)\)$/, 'Token in URL ($1)'],
  [/^entri #(\d+)$/, 'entry #$1'],
  [/^entri #(\d+) · cookie (.+)$/, 'entry #$1 · cookie $2'],
  [/^Header Authorization dikirim tanpa enkripsi \(HTTP\) ke (.+) — dapat dibaca siapa pun di jaringan\.$/,
    'The Authorization header is sent without encryption (HTTP) to $1 — anyone on the network can read it.'],
  [/^Ganti Basic Auth dengan Bearer token berumur pendek\.$/,
    'Replace Basic Auth with a short-lived Bearer token.'],
  [/^Cookie \(termasuk kemungkinan cookie sesi\) dikirim tanpa enkripsi ke (.+) — dapat dicuri lewat jaringan \(session hijacking\)\.$/,
    'Cookies (possibly including session cookies) are sent without encryption to $1 — they can be stolen over the network (session hijacking).'],
  [/^Permintaan ke (.+) memakai HTTP — isi permintaan dan respons dapat dibaca\/dimodifikasi di jaringan\.$/,
    'The request to $1 uses HTTP — request and response contents can be read/modified on the network.'],
  [/^Cookie tanpa flag Secure: /, 'Cookie without the Secure flag: '],
  [/^Cookie tanpa flag HttpOnly: /, 'Cookie without the HttpOnly flag: '],
  [/^Cookie tanpa SameSite: /, 'Cookie without SameSite: '],
  [/^SameSite=None tanpa Secure: /, 'SameSite=None without Secure: '],
  [/^Prefix __Host- tanpa Secure: /, '__Host- prefix without Secure: '],
  [/ \(Secure: tidak ada\)$/, ' (Secure: missing)'],
  [/ \(HttpOnly: tidak ada\)$/, ' (HttpOnly: missing)'],
  [/ \(SameSite: tidak ada\)$/, ' (SameSite: missing)'],
  [/ \(SameSite=None, Secure: tidak ada\)$/, ' (SameSite=None, Secure: missing)'],
  [/^Cookie (.+) dapat dikirim lewat HTTP — berisiko dicuri di jaringan\.$/,
    'Cookie $1 can be sent over HTTP — at risk of theft on the network.'],
  [/^Cookie (.+) dapat dibaca JavaScript — berisiko dicuri lewat XSS\.$/,
    'Cookie $1 can be read by JavaScript — at risk of theft via XSS.'],
  [/^Cookie (.+) tanpa SameSite dapat dikirim lintas situs — berisiko CSRF\.$/,
    'Cookie $1 without SameSite can be sent cross-site — CSRF risk.'],
  [/^Pola secret di isi respons \((.+)\)$/, 'Secret pattern in response body ($1)'],
  [/^entri #(\d+) · (.+) terdeteksi di body \(≤512 KB diperiksa\)$/,
    'entry #$1 · $2 detected in body (≤512 KB checked)'],
  [/^Isi respons dari (.+) mengandung pola (.+) — kemungkinan secret bocor lewat respons API\.$/,
    'The response body from $1 contains a $2 pattern — a secret may be leaking via the API response.'],
  [/^(\d+) domain pihak ketiga terlihat$/, '$1 third-party domains seen'],
  [/^HAR ini memuat permintaan ke (\d+) domain selain (.+)\. Periksa apakah semuanya memang dibutuhkan\.$/,
    'This HAR contains requests to $1 domains besides $2. Check whether all of them are really needed.'],
  // Lockfile berparameter
  [/^Index URL memakai HTTP: /, 'Index URL uses HTTP: '],
  [/^Index pihak ketiga: /, 'Third-party index: '],
  [/^URL langsung HTTP: /, 'Direct HTTP URL: '],
  [/^Paket (.+) diunduh langsung dari URL HTTP tanpa hash\.$/,
    'Package $1 is downloaded directly from an HTTP URL without a hash.'],
  [/^URL langsung tanpa hash: /, 'Direct URL without a hash: '],
  [/^Paket (.+) diunduh dari URL tanpa hash — integritas tidak terverifikasi\.$/,
    'Package $1 is downloaded from a URL without a hash — integrity is unverified.'],
  [/^Paket tidak di-pin: /, 'Unpinned package: '],
  [/^Paket (.+) tidak di-pin ke versi pasti \((.+)\) — instalasi tidak reproduktif dan dapat menarik versi berbeda\.$/,
    'Package $1 is not pinned to an exact version ($2) — installs are not reproducible and can pull a different version.'],
  [/^Pin ke versi pasti \(mis\. (.+)==1\.2\.3\) dan hasilkan dari pip freeze \/ pip-compile\.$/,
    'Pin to an exact version (e.g. $1==1.2.3) and generate it from pip freeze / pip-compile.'],
  [/^URL resolved memakai HTTP: /, 'Resolved URL uses HTTP: '],
  [/^Paket (.+) diunduh lewat HTTP tanpa enkripsi\.$/,
    'Package $1 is downloaded over HTTP without encryption.'],
  [/^URL Git tanpa commit SHA: /, 'Git URL without a commit SHA: '],
  [/^Dependensi Git (.+) tidak di-pin ke commit SHA — branch dapat berubah sewaktu-waktu\.$/,
    'Git dependency $1 is not pinned to a commit SHA — the branch can change at any time.'],
  [/^Registri non-resmi: /, 'Unofficial registry: '],
  [/^Paket (.+) diambil dari registri (.+), bukan npmjs\/yarnpkg resmi\.$/,
    'Package $1 is fetched from registry $2, not official npmjs/yarnpkg.'],
  [/^Tanpa integrity hash: /, 'No integrity hash: '],
  [/^Paket (.+) tidak punya integrity hash — integritas unduhan tidak terverifikasi\.$/,
    'Package $1 has no integrity hash — download integrity is unverified.'],
  [/^Duplikasi versi: /, 'Duplicate versions: '],
  [/^Paket (.+) terkunci pada (\d+) versi berbeda — perbesar ukuran bundle dan risiko inkonsistensi\.$/,
    'Package $1 is locked at $2 different versions — increasing bundle size and inconsistency risk.'],
  [/^Samakan versi (.+) lewat overrides\/resolutions\.$/,
    'Align $1 versions via overrides/resolutions.'],
  [/^… dan (\d+) temuan serupa lainnya$/, '… and $1 more similar findings'],
  [/^Daftar temuan dibatasi (\d+) entri agar laporan tetap ringan; perbaiki temuan di atas lalu audit ulang\.$/,
    'The findings list is capped at $1 entries to keep the report light; fix the findings above and re-audit.'],
  // Chunk G berparameter (PII/secret/security-txt/SRI/webserver/SAML/SBOM/X.509)
  [/^(\d+) × (.+) diredaksi$/, '$1 × $2 redacted'],
  [/^Ditemukan (\d+) kemunculan (.+) dan diganti dengan (\[REDACTED_[^\]]+\])\.$/, 'Found $1 occurrences of $2, replaced with $3.'],
  [/^Pola kustom /, 'Custom pattern '],
  [/Kartu kredit/g, 'Credit card'],
  [/Alamat IPv6/g, 'IPv6 address'],
  [/Alamat IP/g, 'IP address'],
  [/Nomor telepon/g, 'Phone number'],
  [/^URL Git berisi kredensial terdeteksi$/, 'Git URL with credentials detected'],
  [/^URL SSH\/FTP berisi kredensial terdeteksi$/, 'SSH/FTP URL with credentials detected'],
  [/^Header Basic Auth terdeteksi$/, 'Basic Auth header detected'],
  [/^Header Bearer Token terdeteksi$/, 'Bearer token header detected'],
  [/^Variabel lingkungan berisi secret terdeteksi$/, 'Environment variable containing a secret detected'],
  [/^API Key generik terdeteksi$/, 'Generic API key detected'],
  [/^Password generik terdeteksi$/, 'Generic password detected'],
  [/^Token generik terdeteksi$/, 'Generic token detected'],
  [/^Private key generik terdeteksi$/, 'Generic private key detected'],
  [/^Kunci heksadesimal terdeteksi$/, 'Hexadecimal key detected'],
  [/^ARN AWS terdeteksi$/, 'AWS ARN detected'],
  [/ terdeteksi$/, ' detected'],
  [/^Nilai Contact tidak valid: /, 'Invalid Contact value: '],
  [/^Nilai Expires bukan RFC 3339: /, 'Expires value is not RFC 3339: '],
  [/^Expires sudah lewat: /, 'Expires has passed: '],
  [/^Expires lebih dari 1 tahun ke depan \((\d+) hari\)$/, 'Expires is more than 1 year ahead ($1 days)'],
  [/^Expires kurang dari 30 hari lagi \((\d+) hari\)$/, 'Expires in less than 30 days ($1 days)'],
  [/^Nilai Canonical harus URL https:\/\/: /, 'Canonical value must be an https:// URL: '],
  [/^Tag bahasa tidak valid: /, 'Invalid language tag: '],
  [/^Field tidak dikenal: /, 'Unknown field: '],
  [/^Field (.+) bukan bagian dari RFC 9116; parser standar akan mengabaikannya\.$/, 'Field $1 is not part of RFC 9116; standard parsers will ignore it.'],
  [/^Hapus field (.+) atau pindahkan ke dokumen lain\.$/, 'Remove the $1 field or move it to another document.'],
  [/domain-anda/g, 'your-domain'],
  [/^Algoritma tidak dikenali: (.+) — pakai sha256, sha384, atau sha512\.$/, 'Unrecognized algorithm: $1 — use sha256, sha384, or sha512.'],
  [/^Algoritma tidak dikenali: (.+) — pakai sha256, sha384, sha512, atau all\.$/, 'Unrecognized algorithm: $1 — use sha256, sha384, sha512, or all.'],
  [/^Hash SRI dibuat \((.+)\)$/, 'SRI hash generated ($1)'],
  [/^algoritma: /, 'algorithm: '],
  [/^diharapkan: /, 'expected: '],
  [/^format tidak dikenal: /, 'unknown format: '],
  [/^Protokol TLS lama diaktifkan: /, 'Legacy TLS protocol enabled: '],
  [/^Cipher lemah di ssl_ciphers: /, 'Weak cipher in ssl_ciphers: '],
  [/^Cipher (.+) sudah rusak atau tidak memberikan kerahasiaan\.$/, 'Cipher $1 is broken or provides no confidentiality.'],
  [/^location (.+) dan alias (.+) tidak konsisten garis miring akhirnya — celah klasik yang memungkinkan akses file di luar root \(CVE-2013-4547\)\.$/,
    'location $1 and alias $2 have inconsistent trailing slashes — the classic hole that allows access to files outside the root (CVE-2013-4547).'],
  [/^Header (.+) tidak disetel$/, 'Header $1 is not set'],
  [/^Tidak ada add_header (.+) di konfigurasi ini\.$/, 'There is no add_header $1 in this configuration.'],
  [/^Tambahkan: /, 'Add: '],
  [/^Header (.+) hilang di (\d+) blok$/, 'Header $1 missing in $2 blocks'],
  [/^Blok tanpa (.+): (.+)\.$/, 'Blocks without $1: $2.'],
  [/ \(\+(\d+) blok lain\)/, ' (+$1 more blocks)'],
  [/^Tambahkan di setiap blok: /, 'Add to every block: '],
  [/^X-XSS-Protection: 1 di blok /, 'X-XSS-Protection: 1 in block '],
  [/^Header Server membocorkan identitas: /, 'Server header leaks identity: '],
  [/^XML SAML tidak dapat diurai: /, 'SAML XML cannot be parsed: '],
  [/^Status respons bukan Success: /, 'Response status is not Success: '],
  [/^IdP mengembalikan status (.+) — login gagal atau ditolak\.$/, 'The IdP returned status $1 — login failed or was rejected.'],
  [/^Assertion ini kedaluwarsa pada (.+) — tidak boleh diterima lagi\.$/, 'This assertion expired at $1 — it must not be accepted anymore.'],
  [/^Dokumen CycloneDX tidak dapat diurai: /, 'CycloneDX document cannot be parsed: '],
  [/^Dokumen SPDX 2\.x \(JSON\) tidak dapat diurai: /, 'SPDX 2.x (JSON) document cannot be parsed: '],
  [/^Dokumen SPDX 2\.x \(Tag-Value\) tidak dapat diurai: /, 'SPDX 2.x (Tag-Value) document cannot be parsed: '],
  [/^Komponen tanpa lisensi: /, 'Component without a license: '],
  [/^Komponen (.+) tidak menyatakan lisensi — risiko hukum saat mendistribusikan\.$/, 'Component $1 declares no license — a legal risk when distributing.'],
  [/^Lisensi copyleft: /, 'Copyleft license: '],
  [/^Lisensi (.+) mewajibkan keterbukaan kode turunan dalam kondisi tertentu — tinjau sebelum memakai (.+) di produk tertutup\.$/,
    'License $1 requires disclosing derivative code under certain conditions — review before using $2 in a closed product.'],
  [/^Komponen tanpa hash integritas: /, 'Component without an integrity hash: '],
  [/^Tidak ada hash \(SHA-256\/512\) untuk memverifikasi integritas (.+)\.$/, 'There is no hash (SHA-256/512) to verify the integrity of $1.'],
  [/^Hash lemah \((.+)\): /, 'Weak hash ($1): '],
  [/^Hash (.+) sudah tidak aman untuk verifikasi integritas \(collision\)\.$/, 'Hash $1 is no longer safe for integrity verification (collisions).'],
  [/^Duplikat komponen: /, 'Duplicate component: '],
  [/^Komponen (.+) muncul (\d+) kali di SBOM — kemungkinan duplikasi entri\.$/, 'Component $1 appears $2 times in the SBOM — likely a duplicated entry.'],
  [/^Sertifikat PEM tidak dapat diurai: /, 'PEM certificate cannot be parsed: '],
  [/^Kunci privat ada di berkas \((.+)\)$/, 'Private key present in file ($1)'],
  [/^Blok (.+) — isi TIDAK pernah ditampilkan\/disimpan$/, 'Block $1 — contents are NEVER shown/stored'],
  [/^Berkas berisi CSR \(permintaan sertifikat\), bukan sertifikat jadi\. Kunci: (.+)\.$/, 'The file contains a CSR (certificate request), not a finished certificate. Key: $1.'],
  [/^Blok PEM tidak dikenal: /, 'Unknown PEM block: '],
  [/^Tipe blok: /, 'Block type: '],
  [/^Blok PEM bertipe (.+) dilewati — hanya CERTIFICATE \(dan deteksi PRIVATE KEY\/CSR\) yang diaudit\.$/,
    'PEM block of type $1 skipped — only CERTIFICATE (and PRIVATE KEY/CSR detection) is audited.'],
  [/^Tanda tangan rantai tidak cocok \(sertifikat #(\d+)\)$/, 'Chain signature mismatch (certificate #$1)'],
  [/^Sertifikat #(\d+) \((.+)\) tidak ditandatangani oleh sertifikat #(\d+) \((.+)\) — rantai putus atau urutan salah\.$/,
    'Certificate #$1 ($2) was not signed by certificate #$3 ($4) — the chain is broken or the order is wrong.'],
  [/^Sertifikat kedaluwarsa: /, 'Certificate expired: '],
  [/^Sertifikat kedaluwarsa pada (.+) — browser dan klien akan menolaknya\.$/, 'The certificate expired at $1 — browsers and clients will reject it.'],
  [/^Sertifikat segera kedaluwarsa \((\d+) hari\): /, 'Certificate expiring soon ($1 days): '],
  [/^Sertifikat kedaluwarsa dalam (\d+) hari — segera perbarui agar layanan tidak terganggu\.$/,
    'The certificate expires in $1 days — renew soon so the service is not disrupted.'],
  [/^Kunci RSA lemah \((\d+) bit\): /, 'Weak RSA key ($1 bits): '],
  [/^Kunci RSA (\d+) bit di bawah minimum 2048 bit — dapat difaktorkan dengan sumber daya modern\.$/,
    'The $1-bit RSA key is below the 2048-bit minimum — it can be factored with modern resources.'],
  [/^Algoritma tanda tangan lemah \((.+)\): /, 'Weak signature algorithm ($1): '],
  [/^Sertifikat ditandatangani dengan (.+) — algoritma ini sudah rusak \(collision\) dan ditolak browser modern\.$/,
    'The certificate is signed with $1 — this algorithm is broken (collisions) and rejected by modern browsers.'],
  [/^Sertifikat tanpa SAN \(hanya Common Name\): /, 'Certificate without SAN (Common Name only): '],
  [/^Masa berlaku sangat panjang \(>(\d+) hari\): /, 'Very long validity period (>$1 days): '],
  [/^Sertifikat memakai kunci (.+) \(ML-DSA, FIPS 204\) — tahan terhadap serangan komputer kuantum\. Catatan: ini inspeksi sertifikat; bukan klaim dukungan ML-DSA di TLS handshake\.$/,
    'The certificate uses a $1 key (ML-DSA, FIPS 204) — resistant to quantum computer attacks. Note: this is certificate inspection, not a claim of ML-DSA support in the TLS handshake.'],
  [/^Penerbit eMudhra terdeteksi: /, 'eMudhra issuer detected: '],
  // Snippet perbaikan: komentar + placeholder + domain contoh
  [/# Contoh \(server\): izinkan hanya origin di allowlist/g, '# Example (server): allow only allowlisted origins'],
  [/# Access-Control-Allow-Origin: <origin bila ada di allowlist>/g, '# Access-Control-Allow-Origin: <origin if allowlisted>'],
  [/# atau CSP:/g, '# or CSP:'],
  [/# Hapus baris ini dari konfigurasi server:/g, '# Remove this line from the server configuration:'],
  [/<nilai>/g, '<value>'],
  [/contoh\.com/g, 'example.com'],
  [/contoh\/app/g, 'example/app'],
];

const ALL_EXACT: Record<string, string> = {
  ...EXACT, ...EXACT_HEADERS, ...EXACT_EMAIL, ...EXACT_DOCKER, ...EXACT_HAR_LOCK, ...EXACT_G,
};

export function translateSecText(x: string): string {
  if (ALL_EXACT[x]) return ALL_EXACT[x];
  let out = x;
  for (const [re, rep] of PATTERNS) out = out.replace(re, rep);
  return out;
}

// Metadata chunk G yang memuat label bahasa: jenis secret pada tabel
// temuan + kunci typeCounts, dan komentar pemotongan prettyXml SAML.
// Nilai pengguna (nama komponen, subject, isi XML) tidak disentuh.
function localizeSecMetadata(
  metadata: SecAuditReport['metadata'],
): SecAuditReport['metadata'] {
  if (!metadata) return metadata;
  const out: Record<string, unknown> = { ...metadata };
  if (typeof out.scoreNote === 'string') out.scoreNote = translateSecText(out.scoreNote);
  if (Array.isArray(out.matches)) {
    out.matches = out.matches.map((m) => {
      const match = m as Record<string, unknown>;
      return typeof match.type === 'string'
        ? { ...match, type: translateSecText(match.type) }
        : match;
    });
  }
  if (out.typeCounts && typeof out.typeCounts === 'object') {
    out.typeCounts = Object.fromEntries(
      Object.entries(out.typeCounts as Record<string, unknown>)
        .map(([k, v]) => [translateSecText(k), v]),
    );
  }
  if (typeof out.prettyXml === 'string') {
    out.prettyXml = out.prettyXml.replace(
      '<!-- … (dipotong, dokumen lebih dari 200 KB) -->',
      '<!-- … (truncated, document over 200 KB) -->',
    );
  }
  return out;
}

export function localizeSecReport(report: SecAuditReport): SecAuditReport {
  return {
    ...report,
    findings: report.findings.map((f) => ({
      ...f,
      title: translateSecText(f.title),
      description: translateSecText(f.description),
      remediation: f.remediation ? translateSecText(f.remediation) : f.remediation,
      evidenceMasked: f.evidenceMasked ? translateSecText(f.evidenceMasked) : f.evidenceMasked,
      fixSnippet: f.fixSnippet ? translateSecText(f.fixSnippet) : f.fixSnippet,
      standardRef: f.standardRef ? translateSecText(f.standardRef) : f.standardRef,
      location: f.location?.field
        ? { ...f.location, field: translateSecText(f.location.field) }
        : f.location,
    })),
    metadata: localizeSecMetadata(report.metadata),
  };
}

export function localizeSecResponse(
  res: SecJobResponse,
  locale: unknown,
): SecJobResponse {
  if (locale !== 'en') return res;
  return {
    ...res,
    message: res.message ? translateSecText(res.message) : res.message,
    report: res.report ? localizeSecReport(res.report) : res.report,
  };
}
