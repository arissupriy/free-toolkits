// Peta kategori bersama: slug URL, gradien squircle (konsep §2C), label engine.
// Dipakai ToolSquircle, beranda discovery, halaman tool, dan indeks pencarian.

/** Gradien squircle per kategori — palet Tailwind konsep §2C sebagai pasangan hex. */
export const CATEGORY_GRADIENTS: Record<string, [string, string]> = {
  'Gambar & Grafik': ['#f43f5e', '#db2777'], // rose-500 -> pink-600
  'Dokumen & PDF': ['#6366f1', '#475569'], // indigo-500 -> slate-600 (keluarga dokumen)
  'Developer & Data': ['#3b82f6', '#4f46e5'], // blue-500 -> indigo-600
  'Kriptografi': ['#10b981', '#0d9488'], // emerald-500 -> teal-600
  'Teks & Penulisan': ['#0ea5e9', '#0891b2'], // sky-500 -> cyan-600
  'Arsip & CSV': ['#f59e0b', '#ea580c'], // amber-500 -> orange-600
  'Desain & CSS': ['#d946ef', '#9333ea'], // fuchsia-500 -> purple-600
  'Jaringan & DevOps': ['#06b6d4', '#2563eb'], // cyan-500 -> blue-600
  'Matematika': ['#6366f1', '#7c3aed'], // indigo-500 -> violet-600
  'Keuangan': ['#14b8a6', '#059669'], // teal-500 -> emerald-600
  'Audio & Media': ['#8b5cf6', '#9333ea'], // violet-500 -> purple-600
  'Developer, Kode & Format Data': ['#475569', '#1e40af'], // slate-600 -> blue-800 (editor kode)
  'Audit Keamanan Defensif & AppSec': ['#b91c1c', '#9f1239'], // red-700 -> rose-700 (perisai keamanan)
  'Kriptografi, Keamanan & Privasi': ['#0f766e', '#1e40af'], // teal-700 -> blue-800 (kunci & gembok; dilarang #10b981 -> #0d9488, delta 04-03)
  'Manipulasi Teks & Penulisan': ['#0ea5e9', '#0891b2'], // sky-500 -> cyan-600 (delta 05-03; pasangan sama dengan kunci konsep 'Teks & Penulisan')
  'Arsip, File, Biner & CSV': ['#f59e0b', '#b45309'], // amber-500 -> amber-700 (delta 06-03; terverifikasi berbeda dari semua pasangan lama)
  'Desain, CSS, Warna & SVG': ['#c026d3', '#7c3aed'], // fuchsia-600 -> violet-600 (delta 07-03; BUKAN kunci lama 'Desain & CSS')
  'Jaringan, Sistem & DevOps': ['#06b6d4', '#1d4ed8'], // cyan-500 -> blue-700 (delta 08-03; BUKAN kunci konsep lama 'Jaringan & DevOps')
  'Matematika, Statistik & Konversi': ['#4f46e5', '#d946ef'], // indigo-600 -> fuchsia-500 (delta 09-03; BUKAN kunci konsep lama 'Matematika' yang berduplikat dengan exif-viewer)
  'Keuangan, Bisnis & Produktivitas': ['#059669', '#0f766e'], // emerald-600 -> teal-700 (delta 10-03; BUKAN pasangan kunci konsep lama 'Keuangan' #14b8a6 -> #059669)
  'Audio, Video & Media Lokal': ['#8b5cf6', '#db2777'], // violet-500 -> pink-600 (delta 11-03; BUKAN kunci konsep lama 'Audio & Media' #8b5cf6 -> #9333ea)
  'Karier & Administrasi Indonesia': ['#0284c7', '#0f766e'], // sky-600 -> teal-700 (Fase 1 ekspansi; tampil bersama tool pertama KAR-2)
  'Kalkulator Gaji, Pajak & UMKM': ['#15803d', '#a16207'], // green-700 -> yellow-700 (Fase 2 ekspansi GAJ-2; pasangan ter-audit bebas tabrakan dua arah)
  'Islami & Budaya': ['#047857', '#b45309'], // emerald-700 -> amber-700 (Fase 3 ekspansi ISL-1; pasangan ter-audit bebas tabrakan dua arah, spec §1.A)
  'Tes Perangkat & Ketik': ['#0891b2', '#7c3aed'], // cyan-600 -> violet-600 (Fase 4 ekspansi PER-2; pasangan ter-audit bebas tabrakan dua arah, spec §1.A)
  'Acak, Permainan & Kreator Sosial': ['#db2777', '#f59e0b'], // pink-600 -> amber-500 (Fase 5 ekspansi ACAK-1 shell; halaman lahir bersama tool pertama ACAK-2, pasangan ter-audit bebas tabrakan dua arah, spec §1.B)
  'Lab Keamanan': ['#7c2d12', '#b91c1c'], // orange-900 -> red-700 (arena lab ofensif, beda dari AppSec defensif)
  // Nama kategori yang hidup di registri repo saat ini -> padanan terdekat di tabel konsep.
  'Text & Data': ['#3b82f6', '#4f46e5'], // = Developer & Data
};

/** Gradien brand (logo mockup: blue-600 -> indigo-600 -> violet-600) untuk kategori tak dikenal. */
export const BRAND_GRADIENT: [string, string] = ['#2563eb', '#7c3aed'];

export function categoryGradient(category: string): [string, string] {
  return CATEGORY_GRADIENTS[category] ?? BRAND_GRADIENT;
}

/**
 * Gradien per tool (pasangan hex palet Tailwind 500->600, keluarga saturasi yang
 * sama dengan gradien kategori). Warna dipilih per karakter tool; pasangan tool
 * yang berkerabat sengaja bertetangga dekat atau berbalik arah. Slug yang belum
 * terdaftar jatuh ke gradien kategorinya (lihat toolGradient).
 */
export const TOOL_GRADIENTS: Record<string, [string, string]> = {
  'arena-ai': ['#dc2626', '#2563eb'], // red-600 -> blue-600 (kubus arena benchmark AI)
  'studio-film': ['#f59e0b', '#be123c'], // amber-500 -> rose-700 (lampu panggung film; bebas tabrakan dua arah)
  'studio-3d': ['#9333ea', '#0891b2'], // purple-600 -> cyan-600 (studio create-edit-render; bebas tabrakan dua arah)
  'viewer-model-3d': ['#0ea5e9', '#8b5cf6'], // sky-500 -> violet-500 (kedalaman 3D; bebas tabrakan dua arah)
  'editor-excel-xlsx': ['#15803d', '#0f766e'], // green-700 -> teal-700 (editor spreadsheet, Gelombang G chunk 4; bebas tabrakan dua arah)
  'pratinjau-docx': ['#3b82f6', '#1d4ed8'], // blue-500 -> blue-700 (pratinjau Word, Gelombang G chunk 4; bebas tabrakan dua arah)
  'pdf-reader-annotator': ['#4f46e5', '#db2777'],
  'image-compressor': ['#f43f5e', '#db2777'], // rose-500 -> pink-600 (flagship, tak berubah)
  'png-compressor': ['#ec4899', '#c026d3'], // pink-500 -> fuchsia-600
  'image-format-converter': ['#f97316', '#d97706'], // orange-500 -> amber-600
  'bulk-image-resizer': ['#0ea5e9', '#2563eb'], // sky-500 -> blue-600
  'image-cropper': ['#84cc16', '#16a34a'], // lime-500 -> green-600
  'image-rotator': ['#06b6d4', '#0d9488'], // cyan-500 -> teal-600
  'exif-viewer': ['#6366f1', '#7c3aed'], // indigo-500 -> violet-600
  'exif-stripper': ['#8b5cf6', '#9333ea'], // violet-500 -> purple-600
  'favicon-generator': ['#eab308', '#d97706'], // yellow-500 -> amber-600
  'ico-to-png': ['#f59e0b', '#ea580c'], // amber-500 -> orange-600
  'png-to-ico': ['#ea580c', '#dc2626'], // orange-600 -> red-600
  'image-collage': ['#d946ef', '#db2777'], // fuchsia-500 -> pink-600
  'image-splitter': ['#0284c7', '#1d4ed8'], // sky-600 -> blue-700 (dibedakan dari json-format)
  'sprite-sheet-generator': ['#14b8a6', '#16a34a'], // teal-500 -> green-600 (dibedakan dari sha256-hash)
  'sprite-slicer': ['#ef4444', '#e11d48'], // red-500 -> rose-600
  'screenshot-mockup': ['#64748b', '#4b5563'], // slate-500 -> gray-600
  'batch-watermark': ['#0891b2', '#1d4ed8'], // cyan-600 -> blue-700
  'color-palette-extractor': ['#d946ef', '#7c3aed'], // fuchsia-500 -> violet-600
  'image-filters': ['#a855f7', '#c026d3'], // purple-500 -> fuchsia-600
  'dpi-inspector': ['#14b8a6', '#0891b2'], // teal-500 -> cyan-600
  'dpi-setter': ['#06b6d4', '#0284c7'], // cyan-500 -> sky-600
  'image-to-base64': ['#2563eb', '#4338ca'], // blue-600 -> indigo-700
  'base64-to-image': ['#6366f1', '#2563eb'], // indigo-500 -> blue-600
  'ascii-art-generator': ['#22c55e', '#059669'], // green-500 -> emerald-600
  'pixelate-tool': ['#7c3aed', '#4f46e5'], // violet-600 -> indigo-600 (dibedakan dari exif-stripper)
  'png-transparency-bg': ['#9ca3af', '#64748b'], // gray-400 -> slate-500
  'bmp-converter': ['#dc2626', '#ea580c'], // red-600 -> orange-600 (pasangan retro, arah berlawanan dari png-to-ico)
  'sha256-hash': ['#10b981', '#0d9488'], // emerald-500 -> teal-600 (tak berubah)
  'json-format': ['#3b82f6', '#4f46e5'], // blue-500 -> indigo-600 (tak berubah)
  'jsonpath-tester': ['#0ea5e9', '#7c3aed'], // sky-500 -> violet-600 (kueri menelusuri dokumen)
  'json-to-go': ['#0d9488', '#2563eb'], // teal-600 -> blue-600 (JSON menjadi Go)
  'json-to-ts-zod': ['#7c3aed', '#db2777'], // violet-600 -> pink-600 (JSON menjadi TS/Zod)
  'html-entities': ['#ea580c', '#b45309'], // orange-600 -> amber-700 (karakter khusus)
  'merge-pdf': ['#6366f1', '#2563eb'], // indigo-500 -> blue-600 (menyatukan dokumen)
  'split-pdf': ['#8b5cf6', '#4f46e5'], // violet-500 -> indigo-600 (memisahkan)
  'compress-pdf': ['#3b82f6', '#0891b2'], // blue-500 -> cyan-600 (memampatkan)
  'images-to-pdf': ['#64748b', '#4f46e5'], // slate-500 -> indigo-600 (gambar menjadi dokumen)
  'rotate-reorder-pdf': ['#0ea5e9', '#6366f1'], // sky-500 -> indigo-500 (gerakan memutar & menyusun)
  'delete-pdf-pages': ['#dc2626', '#f43f5e'], // red-600 -> rose-500 (menghapus)
  'pdf-to-images': ['#22d3ee', '#3b82f6'], // cyan-400 -> blue-500 (halaman menjadi gambar terang)
  'pdf-extract-text': ['#475569', '#1e293b'], // slate-600 -> slate-800 (tinta teks)
  'pdf-extract-images': ['#ec4899', '#8b5cf6'], // pink-500 -> violet-500 (gambar mencuat keluar)
  'pdf-watermark': ['#14b8a6', '#2563eb'], // teal-500 -> blue-600 (cap tinta basah)
  'pdf-page-numbers': ['#6366f1', '#a855f7'], // indigo-500 -> purple-500 (nomor tercetak)
  'protect-pdf': ['#d97706', '#92400e'], // amber-600 -> amber-800 (gembok kuningan)
  'unlock-pdf': ['#10b981', '#65a30d'], // emerald-500 -> lime-600 (terbuka & bebas)
  'pdf-metadata': ['#0f766e', '#155e75'], // teal-700 -> cyan-800 (label arsip)
  'markdown-to-pdf': ['#9333ea', '#2563eb'], // purple-600 -> blue-600 (teks menjadi dokumen)
  'json-csv': ['#059669', '#0d9488'], // emerald-600 -> teal-600 (tabel data)
  'json-xml': ['#0284c7', '#7c3aed'], // sky-600 -> violet-600 (tag bersudut)
  'diff-checker': ['#f59e0b', '#dc2626'], // amber-500 -> red-600 (tambah vs hapus)
  'cron-parser': ['#65a30d', '#16a34a'], // lime-600 -> green-600 (jadwal berdenyut)
  'url-encoder': ['#0891b2', '#0ea5e9'], // cyan-600 -> sky-500 (persen terurai)
  'curl-converter': ['#4f46e5', '#9333ea'], // indigo-600 -> purple-600 (terminal menjadi kode)
  'sql-formatter': ['#0ea5e9', '#0369a1'], // sky-500 -> sky-700 (kueri terurai rapi)
  'code-minifier-beautifier': ['#a855f7', '#7c3aed'], // purple-500 -> violet-600 (tongkat rapi)
  'regex-tester': ['#f97316', '#dc2626'], // orange-500 -> red-600 (pola membara)
  'jwt-decoder': ['#14b8a6', '#0f766e'], // teal-500 -> teal-700 (segel token)
  'markdown-editor': ['#64748b', '#0ea5e9'], // slate-500 -> sky-500 (tinta menjadi halaman)
  'json-yaml': ['#0ea5e9', '#06b6d4'], // sky-500 -> cyan-500 (dokumen mengalir)
  'json-toml': ['#f59e0b', '#84cc16'], // amber-500 -> lime-500 (konfigurasi kunci-nilai)
  'json-schema-validator': ['#db2777', '#9333ea'], // pink-600 -> purple-600 (segel validasi)
  'openapi-validator': ['#059669', '#0284c7'], // emerald-600 -> sky-600 (peta endpoint)
  'headers-audit': ['#dc2626', '#991b1b'], // red-600 -> red-800 (perisai header)
  'csp-evaluator': ['#7c3aed', '#be185d'], // violet-600 -> pink-700 (kebijakan skrip)
  'cookie-audit': ['#b45309', '#92400e'], // amber-700 -> amber-800 (kuki panggang)
  'cors-check': ['#1d4ed8', '#1e3a8a'], // blue-700 -> blue-900 (jaringan lintas origin)
  'sri-hash': ['#15803d', '#166534'], // green-700 -> green-800 (segel integritas)
  'secret-scan': ['#be123c', '#881337'], // rose-700 -> rose-900 (kunci tersembunyi)
  'pii-redact': ['#0f766e', '#134e4a'], // teal-700 -> teal-900 (sensor hitam)
  'email-auth': ['#1e40af', '#172554'], // blue-800 -> blue-950 (surat tersegel)
  'security-txt': ['#a16207', '#713f12'], // yellow-700 -> yellow-900 (papan pengumuman)
  'webserver-audit': ['#9f1239', '#4c0519'], // rose-800 -> rose-950 (menara server)
  'dockerfile-audit': ['#0369a1', '#0c4a6e'], // sky-700 -> sky-900 (lapisan kontainer)
  'har-security-auditor': ['#831843', '#500724'], // pink-900 -> pink-950 (rekaman lalu lintas)
  'sourcemap-exposure-inspector': ['#365314', '#1a2e05'], // lime-900 -> lime-950 (peta kode)
  'sbom-hygiene-auditor': ['#312e81', '#1e1b4b'], // indigo-900 -> indigo-950 (daftar komponen)
  'lockfile-hygiene-inspector': ['#581c87', '#3b0764'], // purple-900 -> purple-950 (rantai dependensi)
  'x509-cert-auditor': ['#14532d', '#052e16'], // green-900 -> green-950 (segel sertifikat)
  'saml-xml-inspector': ['#7c2d12', '#431407'], // orange-900 -> orange-950 (identitas federasi)
  'oauth-pkce-inspector': ['#1e1b4b', '#0f172a'], // indigo-950 -> slate-900 (kunci identitas)
  'cvss-v4-calculator': ['#7f1d1d', '#450a0a'], // red-900 -> red-950 (skor risiko)
  'owasp-asvs-checklist': ['#064e3b', '#022c22'], // emerald-900 -> emerald-950 (daftar periksa)
  'hash-generator': ['#0d9488', '#0f766e'], // teal-600 -> teal-700 (digest)
  'file-checksum-verifier': ['#16a34a', '#15803d'], // green-600 -> green-700 (verifikasi cocok)
  'hmac-generator': ['#7c3aed', '#6d28d9'], // violet-600 -> violet-700 (segel pesan)
  'base-encoder-decoder': ['#ea580c', '#c2410c'], // orange-600 -> orange-700 (transformasi teks)
  'uuid-ulid-nanoid-generator': ['#0891b2', '#155e75'], // cyan-600 -> cyan-800 (kartu identitas)
  'aes-gcm-encryptor': ['#4f46e5', '#312e81'], // indigo-600 -> indigo-900 (amplop terkunci)
  'key-pair-generator': ['#b45309', '#78350f'], // amber-700 -> amber-900 (kunci kuningan)
  'password-hash-generator': ['#be185d', '#831843'], // pink-700 -> pink-900 (brankas kata sandi)
  'bip39-mnemonic-generator': ['#a21caf', '#701a75'], // fuchsia-700 -> fuchsia-800 (kartu kata)
  'totp-generator': ['#0369a1', '#1e3a8a'], // sky-700 -> blue-900 (jam kode)
  'post-quantum-key-generator': ['#6d28d9', '#2e1065'], // violet-700 -> violet-950 (kisi kristal pasca-kuantum)
  'x509-csr-decoder': ['#15803d', '#052e16'], // green-700 -> green-950 (dokumen sertifikat terdekode)
  'ssh-fingerprint-inspector': ['#c2410c', '#431407'], // orange-700 -> orange-950 (sidik jari kunci besi)
  'password-generator': ['#d97706', '#b45309'], // amber-600 -> amber-700 (dadu acak CSPRNG)
  'csp-builder': ['#2563eb', '#1e40af'], // blue-600 -> blue-800 (dinding bata kebijakan)
  'site-reachability-checker': ['#0e7490', '#164e63'], // cyan-700 -> cyan-900 (sinyal menjawab)
  'extract-emails-urls-ips': ['#0284c7', '#0891b2'], // sky-600 -> cyan-600 (menyaring temuan dari teks)
  'string-escape-unescape': ['#0ea5e9', '#4f46e5'], // sky-500 -> indigo-600 (backslash & kutip)
  'remove-duplicate-lines': ['#0ea5e9', '#0d9488'], // sky-500 -> teal-600 (baris disaring lalu dirapikan)
  'find-and-replace': ['#0891b2', '#4f46e5'], // cyan-600 -> indigo-600 (mencari lalu mengganti)
  'word-counter': ['#0284c7', '#0d9488'], // sky-600 -> teal-600 (menghitung kata & waktu baca)
  'case-converter': ['#06b6d4', '#7c3aed'], // cyan-500 -> violet-600 (Aa berubah wujud)
  'text-to-binary-hex-morse': ['#0ea5e9', '#c026d3'], // sky-500 -> fuchsia-600 (titik-garis sinyal)
  'whitespace-cleaner': ['#38bdf8', '#0284c7'], // sky-400 -> sky-600 (ruang kosong dibersihkan)
  'prefix-suffix-adder': ['#0891b2', '#0d9488'], // cyan-600 -> teal-600 (daftar diberi awalan bernomor)
  'text-reverser': ['#06b6d4', '#4f46e5'], // cyan-500 -> indigo-600 (panah berbalik arah)
  'lorem-ipsum-generator': ['#eab308', '#b45309'], // yellow-500 -> amber-700 (paragraf pengisi)
  'slug-generator': ['#16a34a', '#166534'], // green-600 -> green-800 (rantai tautan)
  'invisible-character-detector': ['#7c3aed', '#312e81'], // violet-600 -> indigo-900 (mata tersembunyi)
  'unicode-inspector': ['#db2777', '#831843'], // pink-600 -> pink-900 (kaca pembesar karakter)
  'markdown-table-generator': ['#475569', '#0f172a'], // slate-600 -> slate-900 (kisi tabel)
  'zip-creator-extractor': ['#f59e0b', '#c2410c'], // amber-500 -> orange-700 (delta 06-20)
  'tar-extractor-creator': ['#b45309', '#7c2d12'], // amber-700 -> orange-900 (delta 06-20)
  'gzip-brotli-zstd-compressor': ['#f97316', '#c2410c'], // orange-500 -> orange-700 (delta 06-20)
  'hex-viewer': ['#78716c', '#44403c'], // stone-500 -> stone-700 (delta 06-20)
  'file-splitter-joiner': ['#eab308', '#a16207'], // yellow-500 -> yellow-700 (delta 06-20)
  'file-type-detector': ['#a16207', '#854d0e'], // yellow-700 -> yellow-800 (delta 06-20)
  'file-to-base64': ['#facc15', '#ca8a04'], // yellow-400 -> yellow-600 (delta 06-20)
  'csv-studio': ['#16a34a', '#0d9488'], // green-600 -> teal-600 (studio data)
  'photo-editor': ['#e11d48', '#9333ea'], // rose-600 -> purple-600 (editor flagship)
  'social-image-maker': ['#db2777', '#7c3aed'], // pink-600 -> violet-600 (kreator sosmed)
  'screenshot-studio': ['#475569', '#2563eb'], // slate-600 -> blue-600 (presentasi screenshot)
  'csv-viewer': ['#22c55e', '#15803d'], // green-500 -> green-700 (delta 06-20)
  'csv-column-extractor': ['#4ade80', '#16a34a'], // green-400 -> green-600 (delta 06-20)
  'csv-merger': ['#10b981', '#047857'], // emerald-500 -> emerald-700 (delta 06-20)
  'qr-code-generator': ['#1f2937', '#111827'], // gray-800 -> gray-900 (delta 06-20)
  'qr-barcode-scanner': ['#374151', '#030712'], // gray-700 -> gray-950 (delta 06-20)
  'color-converter': ['#e879f9', '#a855f7'], // fuchsia-400 -> purple-500 (delta 07-20)
  'wcag-contrast-checker': ['#9333ea', '#4f46e5'], // purple-600 -> indigo-600 (delta 07-20)
  'color-blindness-simulator': ['#f0abfc', '#c026d3'], // fuchsia-300 -> fuchsia-600 (delta 07-20)
  'css-gradient-generator': ['#e879f9', '#db2777'], // fuchsia-400 -> pink-600 (delta 07-20)
  'css-box-shadow-generator': ['#a78bfa', '#7c3aed'], // violet-400 -> violet-600 (delta 07-20)
  'glass-neumorphism-generator': ['#c084fc', '#9333ea'], // purple-400 -> purple-600 (delta 07-20)
  'css-grid-flexbox-playground': ['#8b5cf6', '#6d28d9'], // violet-500 -> violet-700 (delta 07-20)
  'css-clip-path-generator': ['#ec4899', '#9333ea'], // pink-500 -> purple-600 (delta 07-20)
  'cubic-bezier-visualizer': ['#a855f7', '#2563eb'], // purple-500 -> blue-600 (delta 07-20)
  'px-to-rem-converter': ['#7c3aed', '#2563eb'], // violet-600 -> blue-600 (delta 07-20)
  'fluid-typography-calculator': ['#f472b6', '#7c3aed'], // pink-400 -> violet-600 (delta 07-20)
  'aspect-ratio-calculator': ['#6d28d9', '#1d4ed8'], // violet-700 -> blue-700 (delta 07-20)
  'tailwind-shade-generator': ['#06b6d4', '#8b5cf6'], // cyan-500 -> violet-500 (delta 07-20)
  'svg-optimizer': ['#c026d3', '#4f46e5'], // fuchsia-600 -> indigo-600 (delta 07-20)
  'svg-format-converter': ['#db2777', '#7c3aed'], // pink-600 -> violet-600 (delta 07-20)
  'subnet-calculator': ['#22d3ee', '#0284c7'], // cyan-400 -> sky-600 (delta 08-22)
  'ip-range-to-cidr-converter': ['#38bdf8', '#2563eb'], // sky-400 -> blue-600 (delta 08-22)
  'unix-timestamp-converter': ['#0ea5e9', '#1d4ed8'], // sky-500 -> blue-700 (delta 08-22)
  'timezone-converter': ['#2dd4bf', '#0284c7'], // teal-400 -> sky-600 (delta 08-22)
  'chmod-calculator': ['#0891b2', '#0f766e'], // cyan-600 -> teal-700 (delta 08-22)
  'http-status-reference': ['#3b82f6', '#0e7490'], // blue-500 -> cyan-700 (delta 08-22)
  'user-agent-parser': ['#67e8f9', '#0891b2'], // cyan-300 -> cyan-600 (delta 08-22)
  'mac-address-generator': ['#14b8a6', '#1d4ed8'], // teal-500 -> blue-700 (delta 08-22)
  'bandwidth-calculator': ['#38bdf8', '#0891b2'], // sky-400 -> cyan-600 (delta 08-22)
  'docker-compose-to-run': ['#2563eb', '#0ea5e9'], // blue-600 -> sky-500 (delta 08-22)
  'gitignore-generator': ['#0e7490', '#2563eb'], // cyan-700 -> blue-600 (delta 08-22)
  'robots-sitemap-generator': ['#7dd3fc', '#0284c7'], // sky-300 -> sky-600 (delta 08-22)
  'number-base-converter': ['#60a5fa', '#7c3aed'], // blue-400 -> violet-600 (delta 09-22)
  'ieee-754-visualizer': ['#38bdf8', '#6366f1'], // sky-400 -> indigo-500 (delta 09-22)
  'scientific-calculator': ['#818cf8', '#4f46e5'], // indigo-400 -> indigo-600 (delta 09-22)
  'matrix-calculator': ['#a78bfa', '#6d28d9'], // violet-400 -> violet-700 (delta 09-22)
  'statistics-calculator': ['#818cf8', '#7c3aed'], // indigo-400 -> violet-600 (delta 09-22)
  'percentage-calculator': ['#e879f9', '#9333ea'], // fuchsia-400 -> purple-600 (delta 09-22)
  'roman-numeral-converter': ['#c084fc', '#6d28d9'], // purple-400 -> violet-700 (delta 09-22)
  'unit-converter': ['#6366f1', '#db2777'], // indigo-500 -> pink-600 (delta 09-22)
  'date-difference-calculator': ['#93c5fd', '#4f46e5'], // blue-300 -> indigo-600 (delta 09-22)
  'random-picker': ['#f0abfc', '#a21caf'], // fuchsia-300 -> fuchsia-700 (delta 09-22)
  'margin-markup-calculator': ['#a3e635', '#65a30d'], // lime-400 -> lime-600 (delta 10-22)
  'compound-interest-calculator': ['#34d399', '#047857'], // emerald-400 -> emerald-700 (delta 10-22)
  'loan-amortization-calculator': ['#2dd4bf', '#0d9488'], // teal-400 -> teal-600 (delta 10-22)
  'freelance-rate-calculator': ['#4ade80', '#15803d'], // green-400 -> green-700 (delta 10-22)
  'invoice-receipt-generator': ['#34d399', '#059669'], // emerald-400 -> emerald-600 (delta 10-22)
  'barcode-generator': ['#5eead4', '#0f766e'], // teal-300 -> teal-700 (delta 10-22)
  'pomodoro-timer': ['#ef4444', '#dc2626'], // red-500 -> red-600 (delta 10-22)
  'scratchpad-notes': ['#84cc16', '#4d7c0f'], // lime-500 -> lime-700 (delta 10-22)
  'audio-trimmer': ['#a855f7', '#db2777'],
  'audio-volume-normalizer': ['#8b5cf6', '#c026d3'], // violet-500 -> fuchsia-600 (delta 11-22)
  'audio-speed-pitch-changer': ['#a78bfa', '#9333ea'], // violet-400 -> purple-600 (delta 11-22)
  'subtitle-converter-time-shifter': ['#d946ef', '#a21caf'], // fuchsia-500 -> fuchsia-700 (delta 11-22)
  'video-frame-extractor': ['#ec4899', '#be185d'], // pink-500 -> pink-700 (delta 11-22)
  'screen-webcam-recorder': ['#f43f5e', '#be123c'], // rose-500 -> rose-700 (delta 11-22)
  'video-metadata-inspector': ['#9333ea', '#db2777'], // purple-600 -> pink-600 (delta 11-22)
  'tone-noise-generator': ['#f472b6', '#db2777'], // pink-400 -> pink-600 (delta 11-22)
  'pas-foto': ['#0284c7', '#0369a1'], // sky-600 -> sky-700 (KAR-2; pasangan ter-audit bebas tabrakan dua arah)
  'cv-ats': ['#0369a1', '#0f766e'], // sky-700 -> teal-700 (KAR-3; pasangan ter-audit bebas tabrakan dua arah)
  'kompres-target-kb': ['#0e7490', '#115e59'], // cyan-700 -> teal-800 (KAR-2; pasangan ter-audit bebas tabrakan dua arah)
  'generator-surat-resmi': ['#0e7490', '#0369a1'], // cyan-700 -> sky-700 (KAR-4; pasangan ter-audit bebas tabrakan dua arah)
  'tanda-tangan': ['#155e75', '#134e4a'], // cyan-800 -> teal-900 (KAR-4; pasangan ter-audit bebas tabrakan dua arah)
  'gabung-berkas-lamaran': ['#0369a1', '#155e75'], // sky-700 -> cyan-800 (KAR-5; pasangan ter-audit bebas tabrakan dua arah)
  'checklist-dokumen-seleksi': ['#0f766e', '#115e59'], // teal-700 -> teal-800 (KAR-5; pasangan ter-audit bebas tabrakan dua arah)
  'pembaca-nik': ['#0284c7', '#0e7490'], // sky-600 -> cyan-700 (KAR-6; pasangan ter-audit bebas tabrakan dua arah)
  'format-npwp-kk': ['#0e7490', '#0f766e'], // cyan-700 -> teal-700 (KAR-6; pasangan ter-audit bebas tabrakan dua arah)
  'label-pengiriman': ['#0284c7', '#115e59'], // sky-600 -> teal-800 (KAR-7; pasangan ter-audit bebas tabrakan dua arah)
  'gaji-bersih': ['#16a34a', '#a16207'], // green-600 -> yellow-700 (GAJ-2 jangkar kategori; pasangan ter-audit bebas tabrakan dua arah)
  'slip-gaji': ['#15803d', '#65a30d'], // green-700 -> lime-600 (GAJ-3; pasangan ter-audit bebas tabrakan dua arah)
  'kalkulator-thr': ['#65a30d', '#a16207'], // lime-600 -> yellow-700 (GAJ-4; pasangan ter-audit bebas tabrakan dua arah)
  'kalkulator-lembur': ['#166534', '#65a30d'], // green-800 -> lime-600 (GAJ-4; pasangan ter-audit bebas tabrakan dua arah)
  'kalkulator-pesangon': ['#166534', '#a16207'], // green-800 -> yellow-700 (GAJ-5; pasangan ter-audit bebas tabrakan dua arah)
  'kwitansi-umkm': ['#15803d', '#84cc16'], // green-700 -> lime-500 (GAJ-5; pasangan ter-audit bebas tabrakan dua arah)
  'harga-jual-umkm': ['#65a30d', '#84cc16'], // lime-600 -> lime-500 (GAJ-6; pasangan ter-audit bebas tabrakan dua arah)
  'pajak-umkm': ['#4d7c0f', '#a16207'], // lime-700 -> yellow-700 (GAJ-6; pasangan ter-audit bebas tabrakan dua arah)
  'bphtb-pbb': ['#166534', '#84cc16'], // green-800 -> lime-500 (GAJ-7; pasangan ter-audit bebas tabrakan dua arah)
  'simulasi-kpr': ['#14532d', '#a16207'], // green-900 -> yellow-700 (GAJ-7; pasangan ter-audit bebas tabrakan dua arah)
  'pajak-kendaraan': ['#166534', '#eab308'], // green-800 -> yellow-500 (GAJ-8; pasangan ter-audit bebas tabrakan dua arah)
  'token-listrik': ['#14532d', '#84cc16'], // green-900 -> lime-500 (GAJ-8; pasangan ter-audit bebas tabrakan dua arah)
  'patungan': ['#15803d', '#f59e0b'], // green-700 -> amber-500 (GAJ-8; pasangan ter-audit bebas tabrakan dua arah)
  'jadwal-sholat': ['#059669', '#d97706'], // emerald-600 -> amber-600 (ISL-1; delta D-8 ter-audit bebas tabrakan dua arah)
  'arah-kiblat': ['#047857', '#0d9488'], // emerald-700 -> teal-600 (ISL-2; delta D-8 ter-audit bebas tabrakan dua arah)
  'imsakiyah-cetak': ['#92400e', '#065f46'], // amber-800 -> emerald-800 (ISL-2; delta D-8 ter-audit bebas tabrakan dua arah)
  'tasbih-digital': ['#065f46', '#65a30d'], // emerald-800 -> lime-600 (ISL-3; delta D-8 ter-audit bebas tabrakan dua arah)
  'konverter-hijriah': ['#0f766e', '#b45309'], // teal-700 -> amber-700 (ISL-4; delta D-8 ter-audit bebas tabrakan dua arah)
  'kalender-puasa': ['#15803d', '#d97706'], // green-700 -> amber-600 (ISL-4; delta D-8 ter-audit bebas tabrakan dua arah)
  'kalkulator-zakat': ['#166534', '#ca8a04'], // green-800 -> yellow-600 (ISL-5; delta D-8 ter-audit bebas tabrakan dua arah)
  'waris-faraid': ['#134e4a', '#a16207'], // teal-900 -> yellow-700 (ISL-6; delta D-8 ter-audit bebas tabrakan dua arah)
  'konverter-satuan-tanah': ['#854d0e', '#4d7c0f'], // yellow-800 -> lime-700 (ISL-7; delta D-8 ter-audit bebas tabrakan dua arah)
  'nama-bayi-islami': ['#0d9488', '#f59e0b'], // teal-600 -> amber-500 (ISL-8; delta D-8 ter-audit bebas tabrakan dua arah)
  'tes-keyboard': ['#0891b2', '#2563eb'], // cyan-600 -> blue-600 (PER-2; delta D-9 ter-audit bebas tabrakan dua arah)
  'typing-test': ['#0e7490', '#7c3aed'], // cyan-700 -> violet-600 (PER-3; delta D-9 ter-audit bebas tabrakan dua arah)
  'tes-reaksi': ['#06b6d4', '#dc2626'], // cyan-500 -> red-600 (PER-4; delta D-9 ter-audit bebas tabrakan dua arah)
  'tes-mouse': ['#0284c7', '#9333ea'], // sky-600 -> purple-600 (PER-4; delta D-9 ter-audit bebas tabrakan dua arah)
  'tes-layar': ['#0891b2', '#db2777'], // cyan-600 -> pink-600 (PER-5; delta D-9 ter-audit bebas tabrakan dua arah)
  'tes-refresh-rate': ['#0284c7', '#4f46e5'], // sky-600 -> indigo-600 (PER-5; delta D-9 ter-audit bebas tabrakan dua arah)
  'tes-mic': ['#06b6d4', '#059669'], // cyan-500 -> emerald-600 (PER-6; delta D-9 ter-audit bebas tabrakan dua arah)
  'tes-webcam': ['#155e75', '#6d28d9'], // cyan-800 -> violet-700 (PER-6; delta D-9 ter-audit bebas tabrakan dua arah)
  'tes-speaker': ['#0891b2', '#d97706'], // cyan-600 -> amber-600 (PER-7; delta D-9 ter-audit bebas tabrakan dua arah)
  'tes-gamepad': ['#164e63', '#a21caf'], // cyan-900 -> fuchsia-700 (PER-7; delta D-9 ter-audit bebas tabrakan dua arah)
  'spin-wheel': ['#db2777', '#f97316'], // pink-600 -> orange-500 (ACAK-2; delta D-9 ter-audit bebas tabrakan dua arah)
  'acak-nama': ['#e11d48', '#f59e0b'], // rose-600 -> amber-500 (ACAK-2; delta D-9 ter-audit bebas tabrakan dua arah)
  'dadu-koin-kartu': ['#dc2626', '#b45309'], // red-600 -> amber-700 (ACAK-3; delta D-9 ter-audit bebas tabrakan dua arah)
  'truth-or-dare': ['#a21caf', '#db2777'], // fuchsia-700 -> pink-600 (ACAK-3; delta D-9 ter-audit bebas tabrakan dua arah)
  'bingo-generator': ['#c026d3', '#f59e0b'], // fuchsia-600 -> amber-500 (ACAK-4; delta D-9 ter-audit bebas tabrakan dua arah)
  'bracket-turnamen': ['#be185d', '#ea580c'], // pink-700 -> orange-600 (ACAK-4; delta D-9 ter-audit bebas tabrakan dua arah)
  'og-image-generator': ['#db2777', '#2563eb'], // pink-600 -> blue-600 (ACAK-5; delta D-9 ter-audit bebas tabrakan dua arah)
  'kode-ke-gambar': ['#7c2d12', '#db2777'], // orange-900 -> pink-600 (ACAK-5; delta D-9 ter-audit bebas tabrakan dua arah)
  'meme-generator': ['#f97316', '#a21caf'], // orange-500 -> fuchsia-700 (ACAK-6; delta D-9 ter-audit bebas tabrakan dua arah)
  'mockup-postingan': ['#9d174d', '#f97316'], // pink-800 -> orange-500 (ACAK-6; delta D-9 ter-audit bebas tabrakan dua arah)
  'twibbon': ['#ec4899', '#b45309'], // pink-500 -> amber-700 (TAM-1; delta D-11 ter-audit bebas tabrakan dua arah)
  'bionic-reading': ['#38bdf8', '#3b82f6'], // sky-400 -> blue-500 (TAM-1; delta D-11 ter-audit bebas tabrakan dua arah)
  'kalkulator-ipk': ['#6366f1', '#6d28d9'], // indigo-500 -> violet-700 (TAM-1; delta D-11 ter-audit bebas tabrakan dua arah)
  'qris-decoder': ['#10b981', '#0f766e'], // emerald-500 -> teal-700 (TAM-1; delta D-11 ter-audit bebas tabrakan dua arah)
  'pdf-booklet': ['#fbbf24', '#ea580c'], // amber-400 -> orange-600 (TAM-2; delta D-11 ter-audit bebas tabrakan dua arah)
  'potong-halaman-pdf': ['#f97316', '#b45309'], // orange-500 -> amber-700 (TAM-2; delta D-11 ter-audit bebas tabrakan dua arah)
  'bandingkan-pdf': ['#8b5cf6', '#4338ca'], // violet-500 -> indigo-700 (TAM-2; delta D-11 ter-audit bebas tabrakan dua arah)
  'keterbacaan-teks': ['#14b8a6', '#047857'], // teal-500 -> emerald-700 (TAM-3; delta D-11 ter-audit bebas tabrakan dua arah)
  'teks-tulisan-tangan': ['#ec4899', '#be123c'], // pink-500 -> rose-700 (TAM-3; delta D-11 ter-audit bebas tabrakan dua arah)
  'font-subset': ['#c026d3', '#6b21a8'], // fuchsia-600 -> purple-800 (TAM-3; delta D-11 ter-audit bebas tabrakan dua arah)
  'email-header-analyzer': ['#ef4444', '#c2410c'], // red-500 -> orange-700 (TAM-4; delta D-11 ter-audit bebas tabrakan dua arah)
  'shamir-secret': ['#2dd4bf', '#059669'], // teal-400 -> emerald-600 (TAM-4; delta D-11 ter-audit bebas tabrakan dua arah)
  'excel-ke-json': ['#10b981', '#15803d'], // emerald-500 -> green-700 (TAM-5; delta D-11 ter-audit bebas tabrakan dua arah)
  'sqlite-viewer': ['#0284c7', '#1e40af'], // sky-600 -> blue-800 (TAM-5; delta D-11 ter-audit bebas tabrakan dua arah)
  'diagram-mermaid': ['#14b8a6', '#0e7490'], // teal-500 -> cyan-700 (TAM-6; delta D-11 ter-audit bebas tabrakan dua arah)
  'graphviz': ['#a855f7', '#6d28d9'], // purple-500 -> violet-700 (TAM-6; delta D-11 ter-audit bebas tabrakan dua arah)
  'ekstrak-7z-rar': ['#f59e0b', '#a16207'], // amber-500 -> yellow-700 (TAM-7; delta D-11 ter-audit bebas tabrakan dua arah)
  'epub-reader': ['#fb923c', '#d97706'], // orange-400 -> amber-600 (TAM-7; delta D-11 ter-audit bebas tabrakan dua arah)
  'heic-ke-jpg': ['#f43f5e', '#be185d'], // rose-500 -> pink-700 (TAM-8; delta D-11 ter-audit bebas tabrakan dua arah)
  'ocr-gambar': ['#0ea5e9', '#0e7490'], // sky-500 -> cyan-700 (TAM-8; delta D-11 ter-audit bebas tabrakan dua arah)
  'ocr-pdf': ['#06b6d4', '#0369a1'], // cyan-500 -> sky-700 (TAM-9; delta D-11 ter-audit bebas tabrakan dua arah)
  'redaksi-pdf': ['#ef4444', '#334155'], // red-500 -> slate-700 (TAM-9; delta D-11 ter-audit bebas tabrakan dua arah)
  'word-ke-pdf': ['#3b82f6', '#4338ca'], // blue-500 -> indigo-700 (TAM-10; delta D-11 ter-audit bebas tabrakan dua arah)
  'pdf-ke-word': ['#3b82f6', '#0369a1'], // blue-500 -> sky-700 (TAM-10; delta D-11 ter-audit bebas tabrakan dua arah)
  'pdf-ke-excel': ['#22c55e', '#047857'], // green-500 -> emerald-700 (TAM-11; delta D-11 ter-audit bebas tabrakan dua arah)
  'edit-pdf': ['#6366f1', '#1d4ed8'], // indigo-500 -> blue-700 (TAM-11; delta D-11 ter-audit bebas tabrakan dua arah)
  'potong-video': ['#8b5cf6', '#7e22ce'], // violet-500 -> purple-700 (TAM-12; delta D-11 ter-audit bebas tabrakan dua arah)
  'kompres-video': ['#c084fc', '#7c3aed'], // purple-400 -> violet-600 (TAM-12; delta D-11 ter-audit bebas tabrakan dua arah)
  'buat-gif': ['#d946ef', '#be185d'], // fuchsia-500 -> pink-700 (TAM-12; delta D-11 ter-audit bebas tabrakan dua arah)
  'video-ke-gif': ['#ec4899', '#a21caf'], // pink-500 -> fuchsia-700 (TAM-13; delta D-11 ter-audit bebas tabrakan dua arah)
  'video-ke-mp3': ['#8b5cf6', '#be185d'], // violet-500 -> pink-700 (TAM-13; delta D-11 ter-audit bebas tabrakan dua arah)
  'hapus-background': ['#d946ef', '#7e22ce'], // fuchsia-500 -> purple-700 (TAM-14; delta D-11 ter-audit bebas tabrakan dua arah)
  'sensor-wajah': ['#ef4444', '#be123c'], // red-500 -> rose-700 (TAM-14; delta D-11 ter-audit bebas tabrakan dua arah)
  'lab-etika-recon': ['#9a3412', '#dc2626'], // orange-800 -> red-600 (target lab ofensif)
  'lab-sqli-error': ['#7f1d1d', '#ea580c'], // LAB G1 misi (bebas tabrakan dua arah)
  'lab-sqli-union': ['#831843', '#dc2626'], // LAB G1 misi (bebas tabrakan dua arah)
  'lab-xss-reflected': ['#713f12', '#eab308'], // LAB G1 misi (bebas tabrakan dua arah)
  'lab-xss-stored': ['#500724', '#db2777'], // LAB G1 misi (bebas tabrakan dua arah)
  'lab-idor-horizontal': ['#134e4a', '#0891b2'], // LAB G1 misi (bebas tabrakan dua arah)
  'lab-berkas-terekspos': ['#3b0764', '#9333ea'], // LAB G1 misi (bebas tabrakan dua arah)
  'lab-sqli-blind-boolean': ['#450a0a', '#b91c1c'], // LAB G2a misi (bebas tabrakan dua arah)
  'lab-sqli-blind-time': ['#451a03', '#ea580c'], // LAB G2a misi (bebas tabrakan dua arah)
  'lab-xss-dom': ['#422006', '#ca8a04'], // LAB G2a misi (bebas tabrakan dua arah)
  'lab-xss-konteks': ['#500724', '#be185d'], // LAB G2a misi (bebas tabrakan dua arah)
  'lab-xss-bypass-filter': ['#3b0764', '#a21caf'], // LAB G2a misi (bebas tabrakan dua arah)
  'lab-idor-vertikal': ['#042f2e', '#0d9488'], // LAB G2a misi (bebas tabrakan dua arah)
  'lab-mass-assignment': ['#082f49', '#0284c7'], // LAB G2a misi (bebas tabrakan dua arah)
  'lab-enumerasi-massal': ['#052e16', '#16a34a'], // LAB G2a misi (bebas tabrakan dua arah)
  'lab-auth-enumerasi-lemah': ['#1e1b4b', '#6d28d9'], // LAB G2a misi (bebas tabrakan dua arah)
  'lab-reset-password-bocor': ['#2e1065', '#7c3aed'], // LAB G2b misi
  'lab-csrf-klasik': ['#500724', '#e11d48'], // LAB G2b misi
  'lab-upload-tanpa-validasi': ['#082f49', '#0ea5e9'], // LAB G2b misi
  'lab-path-traversal': ['#1c1917', '#d97706'], // LAB G2b misi
  'lab-ssrf-internal': ['#042f2e', '#14b8a6'], // LAB G2b misi
  'lab-metadata-cloud': ['#0c1a2e', '#38bdf8'], // LAB G2b misi
  'lab-jwt-dasar': ['#3b0764', '#a855f7'], // LAB G2b misi
  'lab-logika-harga': ['#052e16', '#22c55e'], // LAB G2b misi
  'lab-header-error-bocor': ['#451a03', '#f59e0b'], // LAB G2b misi
  'lab-data-berlebih': ['#111827', '#64748b'], // LAB G2b misi
  'lab-prompt-injection': ['#1e1b4b', '#818cf8'], // LAB G2b misi
};

/** Gradien sebuah tool: peta per-tool dulu, lalu fallback gradien kategori. */
export function toolGradient(slug: string, category: string): [string, string] {
  return TOOL_GRADIENTS[slug] ?? categoryGradient(category);
}

export function toolGradientCss(slug: string, category: string): string {
  const [from, to] = toolGradient(slug, category);
  return `linear-gradient(135deg, ${from}, ${to})`;
}

export function gradientCss(category: string): string {
  const [from, to] = categoryGradient(category);
  return `linear-gradient(135deg, ${from}, ${to})`;
}

/**
 * Intro per kategori untuk halaman /kategori/<slug>/ — ditulis dari isi tool
 * yang sebenarnya ada di kategori itu (jujur, tanpa klaim yang dibuat-buat).
 * Kategori baru yang belum punya intro memakai fallback satu kalimat.
 * "{n}" di intro = jumlah tool kategori itu, diisi dari registry saat
 * render (perintah Aris 2026-12-16: angka harus dinamis, jangan ditanam —
 * cuplikan Google basi "44 alat" adalah akibat angka tanam).
 */
export const CATEGORY_INTROS: Record<string, string[]> = {
  'Gambar & Grafik': [
    'Kumpulan {n} tool gratis untuk mengolah gambar langsung di browser: kompres JPG, PNG, WebP, dan AVIF dengan kontrol kualitas; ubah ukuran, potong, putar, dan konversi format; ubah foto HEIC iPhone ke JPG/PNG; ekstrak teks dari foto dengan OCR Bahasa Indonesia dan Inggris; hapus background foto jadi transparan dan sensor wajah otomatis dengan AI lokal yang unduhan pertamanya berlabel ukuran; hapus atau baca metadata EXIF; buat favicon, sprite sheet, dan mockup tangkapan layar; pasang foto ke frame twibbon kampanye; hingga ubah gambar menjadi seni ASCII.',
    'Semua tool di kategori ini diproses secara lokal dengan WebAssembly (TinyGo dan Go) di perangkatmu — file tidak pernah diunggah ke server mana pun, tanpa akun, dan tanpa batasan jumlah file.',
  ],
  'Dokumen & PDF': [
    '{n} tool PDF gratis yang berjalan sepenuhnya di perangkatmu: gabung dan pisah PDF, kompres, putar dan susun ulang halaman, hapus halaman tertentu, susun booklet jilid tengah dan N-up siap cetak, potong margin halaman, bandingkan dua versi PDF per halaman dan per kata, beri lapisan teks OCR pada PDF scan agar bisa dicari, redaksi permanen data sensitif dengan bukti verifikasi ekstraksi, ubah gambar menjadi PDF dan sebaliknya, ekstrak teks serta gambar yang tertanam, tambah watermark dan nomor halaman, lindungi PDF dengan kata sandi AES-256, buka PDF yang terkunci, baca dan sunting metadata, mengubah Word dan tabel Excel menjadi PDF dengan pratinjau halaman, menyunting workbook Excel XLSX multi-sheet di grid editor dan mengekspornya kembali, mempratinjau dokumen DOCX setia-layout sebelum dicetak, mengubah PDF menjadi dokumen Word yang bisa disunting, mengambil tabel PDF menjadi Excel dengan pratinjau kisi yang bisa disunting, mengedit PDF dengan anotasi overlay, tanda tangan gambar, dan pengisian formulir AcroForm, sampai mengubah Markdown menjadi PDF vektor.',
    'Manipulasi halaman memakai pdf-lib, optimasi dan enkripsi memakai mesin pdfcpu, dan render memakai pdf.js — semuanya di browser, jadi dokumenmu tidak pernah meninggalkan perangkat.',
  ],
  'Text & Data': [
    'Tool gratis untuk memformat dan memvalidasi JSON langsung di browser. Tempel JSON mentah dan dapatkan hasil yang rapi dengan indentasi konsisten, sekaligus pemeriksaan struktur yang menunjukkan letak kesalahan bila JSON tidak valid.',
    'Pemformatan memakai Go encoding/json/v2 dan berjalan sepenuhnya di perangkatmu — teks yang kamu tempel tidak pernah dikirim ke server.',
  ],
  'Developer, Kode & Format Data': [
    '{n} tool gratis untuk bekerja dengan JSON, YAML, TOML, SQL, regex, JWT, Markdown, dan teks kode langsung di browser: ubah berkas Excel XLSX multi-sheet menjadi JSON/CSV dengan pemetaan kolom dan sebaliknya; buka database SQLite .db hanya-baca, jelajahi skemanya, dan jalankan query SELECT; gambar diagram Mermaid (flowchart/sequence/gantt) dan graf Graphviz bahasa DOT dari teks lalu ekspor SVG/PNG; format, validasi, dan minify JSON dengan mode ketat yang menolak kunci ganda; konversi JSON↔YAML dan JSON↔TOML; validasi JSON Schema dan dokumen OpenAPI; uji kueri JSONPath RFC 9535; ubah JSON menjadi struct Go atau interface, type, dan skema Zod TypeScript; encode/decode HTML entities; format SQL 19 dialek; rapikan HTML, CSS, JS, dan TS dengan Prettier; uji regex dua mesin (ECMAScript dan RE2); decode dan verifikasi JWT; bandingkan teks, uraikan cron, dan konversi cURL; serta tulis Markdown dengan pratinjau HTML langsung.',
    'Semua tool di kategori ini diproses secara lokal — WebAssembly TinyGo (dev-lite) untuk JSON, regex RE2, dan diff; modul Go (dev-schema dan dev-openapi) untuk YAML, TOML, JSON Schema, minify, dan OpenAPI; sql-formatter, Prettier, jose, marked, dan DOMPurify berjalan di Web Worker; read/write-excel-file, sql.js (SQLite WebAssembly), mermaid, dan Graphviz WebAssembly dimuat lazy hanya di halaman excel-ke-json, sqlite-viewer, diagram-mermaid, dan graphviz — data yang kamu tempel tidak pernah diunggah ke server mana pun.',
  ],
  'Kriptografi, Keamanan & Privasi': [
    '{n} tool gratis untuk kriptografi, keamanan, dan privasi langsung di browser: hitung hash MD5, SHA-1, SHA-256/384/512, SHA-3, dan BLAKE3 dari teks atau file; verifikasi checksum file terhadap hash dari sumber unduhan dengan verdict COCOK atau TIDAK COCOK; buat dan verifikasi HMAC-SHA-256/384/512, HMAC-SHA-3, dan HMAC-SHA-1 dengan kunci teks, hex, Base64, atau kunci acak; encode dan decode Base64, Base64 URL-safe, Base32, Base58, Ascii85, dan Z85; buat 1–10.000 UUID v4, UUID v7, ULID, atau NanoID sekaligus dengan pemeriksaan duplikat; enkripsi AES-GCM dan hash kata sandi; buat pasangan kunci RSA/Ed25519 dan kunci post-quantum ML-KEM/ML-DSA; generator mnemonic BIP39, TOTP, dan kata sandi berentropi; periksa CSR X.509 dan sidik jari SSH; bangun header CSP; serta pecah rahasia jadi n bagian ambang k dengan Shamir Secret Sharing yang cukup k bagian untuk pulih.',
    'Semua tool di kategori ini diproses sepenuhnya lokal di browser (WebAssembly TinyGo crypto-lite di Web Worker untuk tool hash/HMAC/encoding, JavaScript lokal untuk sisanya) — kunci, rahasia, dan input tidak pernah diunggah ke server mana pun, tidak pernah disimpan, dan tidak pernah di-log. MD5 dan SHA-1 selalu berlabel Lawas karena hanya untuk checksum dan kompatibilitas, dan base encoding selalu diberi label bukan enkripsi.',
  ],
  'Audit Keamanan Defensif & AppSec': [
    '{n} tool gratis untuk mengaudit keamanan aplikasi web langsung di browser: nilai header keamanan respons HTTP (CSP, HSTS, X-Content-Type-Options, dan lainnya) dengan skor A+ sampai F; evaluasi Content-Security-Policy dengan mesin Google csp_evaluator lengkap dengan peringatan bypass allowlist; periksa flag Secure, HttpOnly, dan SameSite pada cookie beserta aturan prefix __Host- dan __Secure-; simulasikan konfigurasi CORS dan deteksi misconfig berbahaya; buat dan verifikasi hash Subresource Integrity (SHA-256/384/512) untuk skrip dan stylesheet pihak ketiga; pindai kode dan file .env untuk 70+ pola secret dengan nilai tersamar; redaksi PII dan secret dari log dengan pratinjau diff; audit record SPF, DMARC (RFC 9989), DKIM, dan MTA-STS; urai header email mentah menjadi rantai hop Received dan verdict SPF/DKIM/DMARC/ARC yang tercatat server penerima; buat dan validasi security.txt (RFC 9116); audit konfigurasi Nginx, _headers, dan vercel.json; audit Dockerfile dan Compose dengan CIS Docker Bench; audit berkas .har secara streaming; petakan stack trace ke kode sumber lewat .map; audit SBOM CycloneDX dan SPDX; periksa lockfile npm, pnpm, go.sum, dan requirements.txt; periksa sertifikat dan rantai X.509/PEM; dekode dan periksa respons SAML 2.0; audit URL authorization OAuth 2.0/OIDC dan buat pasangan PKCE S256; hitung skor CVSS v4.0 dan v3.1 resmi; kerjakan checklist OWASP ASVS 5.0.0 (345 item, 17 bab); serta periksa keterjangkauan situs secara langsung dari browser: apakah situs menjawab beserta RTT-nya, ada redirect di hop pertama, favicon tersedia, record DNS menurut resolver publik, dan data pasif Shodan InternetDB.',
    'Semua tool di kategori ini bersifat defensif — mengaudit konfigurasi milikmu sendiri, bukan menyerang situs orang lain — dan diproses sepenuhnya lokal: header, cookie, dan konten yang kamu tempel tidak pernah diunggah ke server mana pun. Laporan bisa diekspor sebagai JSON, Markdown, atau CSV.',
  ],
  'Manipulasi Teks & Penulisan': [
    '{n} tool gratis untuk teks yang berjalan langsung di browser: ekstrak email, URL, dan alamat IP dari teks atau log dengan validasi dua tahap; escape dan unescape string untuk JSON, SQL, Go, JavaScript, dan XML; hitung kata dan ubah kapital; cari-ganti dan bersihkan spasi; buat slug dan tabel Markdown; periksa karakter tak terlihat dan Unicode; membaca artikel dengan mode bionic reading yang menebalkan awal kata, hingga mengukur keterbacaan tulisan Bahasa Indonesia dengan sorotan kalimat dan rincian komponennya.',
    'Semua tool di kategori ini diproses sepenuhnya lokal di perangkatmu — sebagian dengan WebAssembly TinyGo (text-lite) di Web Worker, sisanya JavaScript — teks yang kamu tempel tidak pernah diunggah ke server mana pun dan tidak pernah disimpan.',
  ],
  'Arsip, File, Biner & CSV': [
    '{n} tool gratis arsip, file, biner, dan CSV yang berjalan langsung di browser: buat dan bongkar arsip ZIP dengan daftar isi terlebih dahulu, perlindungan zip-slip, dan anggaran byte aktual anti zip-bomb; buat dan bongkar arsip TAR/TAR.GZ (USTAR, PAX, dan GNU) dengan parser streaming yang tidak pernah mengikuti symlink; ekstrak arsip 7z dan RAR4/RAR5 dengan pohon isi, pratinjau, dan password lokal; serta baca dan ekstrak teks buku EPUB di pembaca sandbox tanpa script.',
    'Semua pemrosesan file di kategori ini berjalan sepenuhnya lokal di perangkatmu — streaming per potongan atau di Web Worker sandbox dengan cap anti arsip bom berlabel, tanpa unggahan ke server mana pun. Isi arsip dan buku tidak pernah dieksekusi; symlink tidak diikuti dan EPUB terskrip tampil tanpa izin script.',
  ],
  'Desain, CSS, Warna & SVG': [
    '{n} tool gratis untuk desain web yang berjalan langsung di browser: konversi warna antar format HEX, RGB, HSL, OKLCH, Lab, dan CMYK; pemeriksa kontras WCAG 2.2 dan simulator buta warna berbasis model Machado; generator gradien, bayangan, glassmorphism, dan neumorphism; playground Grid & Flexbox; editor clip-path dan border-radius organik; konverter satuan px ke rem/em/vw/pt; generator tangga warna bergaya Tailwind; kalkulator tipografi fluid clamp(); pengoptimal SVG ber-plugin; konverter SVG ke PNG, JSX, dan Data URI; visualizer easing cubic-bezier; kalkulator rasio aspek dan breakpoint, pembuat tulisan tangan di kertas bergaris untuk kartu ucapan, serta subset dan konverter font TTF/OTF/WOFF/WOFF2 untuk webfont ringan.',
    'Semua tool di kategori ini interaktif dan diproses sepenuhnya lokal di perangkatmu — mesin warna culori dan pengoptimal SVGO berjalan di browser (SVGO di Web Worker), warna dan berkas SVG-mu tidak pernah diunggah ke server mana pun, tanpa akun.',
  ],
  'Jaringan, Sistem & DevOps': [
    '{n} tool gratis untuk jaringan, sistem, dan DevOps yang berjalan langsung di browser: kalkulator subnet IPv4/IPv6 dan konverter rentang IP ke CIDR dengan aritmetika BigInt yang eksak; konverter timestamp Unix dan pemeta zona waktu dengan pencari irisan jam kerja yang sadar DST; kalkulator izin chmod; referensi kode status dan header HTTP dari snapshot registry IANA; pembedah string User-Agent; generator alamat MAC dan kalkulator bandwidth; konverter Docker Compose ke docker run yang melaporkan field yang tidak diterjemahkan; generator .gitignore dari subset terkurasi github/gitignore (CC0-1.0); serta generator robots.txt dan sitemap.xml dengan simulator aturan.',
    'Semua tool di kategori ini dihitung dan diproses sepenuhnya lokal di perangkatmu — tanpa pemeriksaan jaringan live, tanpa proxy, dan tanpa unggahan: alamat IP, string UA, dan berkas Compose yang kamu tempel tidak pernah meninggalkan browser, tanpa akun.',
  ],
  'Matematika, Statistik & Konversi': [
    '{n} tool gratis untuk matematika, statistik, dan konversi yang berjalan langsung di browser: hitung IPS/IPK dan simulasikan target IPK dari mata kuliah dan SKS; kalkulator ekspresi ilmiah dengan parser tulisan tangan yang aman — tanpa eval; konverter basis bilangan 2–36 yang eksak dengan BigInt sampai ratusan digit; visualizer floating-point IEEE 754 yang membiarkanmu menyentuh bit sign, exponent, dan fraction; kalkulator matriks dengan mode pecahan eksak; statistik deskriptif dengan metode kuartil yang selalu dilabeli; kalkulator persen, perubahan, dan rasio yang membedakan poin persentase dari persen; konverter satuan bersumber NIST SP 811; kalkulator selisih tanggal, hari kerja, dan usia dengan dataset libur berprovenance; konverter angka Romawi dengan validasi beralasan; serta generator angka acak, dadu, koin, dan roda berbobot yang keadilannya dapat diaudit.',
    'Semua tool di kategori ini dihitung sepenuhnya lokal di perangkatmu dengan JavaScript — tanpa modul WebAssembly baru, tanpa unggahan, dan tanpa akun: ekspresi, dataset angka, dan daftar tanggalmu tidak pernah meninggalkan browser.',
  ],
  'Keuangan, Bisnis & Produktivitas': [
    '{n} tool gratis untuk keuangan, bisnis, dan produktivitas yang berjalan langsung di browser: periksa isi payload QRIS — merchant, nominal, dan CRC — sebelum membayar; buat invoice dan kwitansi siap cetak ke PDF dengan preset PPN berlabel sumber (PMK 131/2024) dan terbilang otomatis; proyeksikan bunga majemuk dan iuran berkala dengan nominal vs efektif selalu berdampingan; hitung cicilan KPR/pinjaman dengan perbandingan bunga flat vs anuitas dan jadwal amortisasi integer rupiah yang menutup persis; pisahkan margin dari markup, tumpuk diskon dengan benar, dan temukan titik impas; turunkan tarif freelance dari target pendapatanmu sendiri — tanpa tarif pajak yang ditanam; hasilkan barcode EAN-13, UPC, Code 128, dan ITF dengan check digit GS1 yang benar; jalankan timer Pomodoro yang tetap akurat di tab latar dengan log sesi lokal; dan tangkap catatan Markdown secepat membuka halamannya.',
    'Semua tool di kategori ini dihitung sepenuhnya lokal di perangkatmu dengan JavaScript — tanpa modul WebAssembly baru dan tanpa akun: isi invoice, angka pinjaman, tarif, dan catatanmu tidak pernah diunggah ke server mana pun. Tool yang menyimpan di perangkat (log Pomodoro dan scratchpad) menyatakannya terang-terangan, menyediakan ekspor, dan dapat dihapus satu klik; sisanya tidak menyimpan apa pun secara default.',
  ],
  'Audio, Video & Media Lokal': [
    '{n} tool gratis untuk audio, video, dan media yang berjalan langsung di browser: potong video pada timeline thumbnail dengan mode salin-paket atau re-encode presisi; kompres video ke target resolusi atau MB dengan meter perkiraan hidup; ubah klip video menjadi GIF animasi dengan pratinjau loop bingkai nyata dan meter ukuran hidup; ambil trek audio dari video menjadi MP3, WAV, atau Opus dari waveform dengan mode encode ulang atau salin trek; rangkai gambar menjadi GIF animasi dengan pratinjau loop dan ping-pong; potong audio pada waveform dengan fade dan pratinjau loop; naikkan dan normalkan volume dengan pengukuran peak, RMS, dan loudness yang dibedakan dengan jujur; ubah kecepatan dan pitch — terkait lewat resample atau independen lewat time-stretch; rekam layar, webcam, atau audio saja tanpa server; ekstrak frame video sebagai gambar atau filmstrip; periksa metadata dan codec media sedalam MediaInfo; konversi subtitle SRT↔VTT dengan koreksi drift dua jangkar; dan hasilkan nada murni, sweep, nada binaural, serta noise white, pink, dan brown.',
    'Semua tool di kategori ini diproses sepenuhnya lokal di perangkatmu dengan JavaScript dan API media browser — tanpa ffmpeg dan tanpa unggahan: berkas audio, video, gambar, dan rekamanmu tidak pernah meninggalkan perangkat. Satu-satunya WebAssembly di kategori ini adalah MediaInfo pada tool inspektur metadata, yang berjalan di Web Worker dan hanya dimuat di halaman tool itu; potong/kompres video, video-ke-GIF, dan ekstrak audio memakai mediabunny di atas WebCodecs browser-mu, encoder GIF berjalan di Web Worker, dan encoder MP3 LAME hanya dimuat saat kamu mengekspor MP3. Format hasil selalu dinyatakan apa adanya sesuai kemampuan browser-mu yang terprobe — opsi yang tidak didukung browser tidak ditampilkan — dan setiap tool menegakkan batas ukuran/durasi berlabel sebelum pekerjaan berat dimulai.',
  ],
  'Karier & Administrasi Indonesia': [
    'Tool gratis untuk urusan karier dan administrasi Indonesia yang berjalan langsung di browser: buat pas foto ukuran 2x3, 3x4, dan 4x6 berlatar merah, biru, atau putih; kompres foto dan dokumen ke jendela ukuran KB yang diminta portal seleksi; susun CV ramah ATS dan surat lamaran; buat surat resmi dan tanda tangan digital gambar; gabung berkas lamaran menjadi satu PDF bersampul; baca struktur NIK serta format NPWP dan nomor KK; ikuti checklist dokumen seleksi; dan cetak label pengiriman ukuran thermal.',
    'Semua tool di kategori ini diproses sepenuhnya lokal di perangkatmu dengan JavaScript — foto, CV, dan dokumenmu tidak pernah diunggah ke server mana pun, tanpa akun. Tool pemeriksa nomor hanya memeriksa format, bukan mengecek database Dukcapil atau DJP, dan tidak ada tool di sini yang menjanjikan berkasmu pasti diterima instansi mana pun.',
  ],
  'Kalkulator Gaji, Pajak & UMKM': [
    'Hitung gaji, pajak, dan usaha Indonesia tanpa mengunggah data gaji atau omzetmu ke siapa pun. Kategori ini dibuka dengan kalkulator gaji bersih — PPh 21 metode TER per status PTKP, potongan BPJS karyawan dan biaya perusahaan, sampai rekalkulasi Desember — dan menyusul bertahap: kalkulator THR, lembur, dan pesangon, generator slip gaji, kwitansi dan nota UMKM, harga jual setelah fee marketplace, pajak UMKM PPh final, BPHTB dan PBB, simulasi KPR, pajak kendaraan dan pembaca plat nomor, token listrik PLN, serta patungan dan arisan.',
    'Semua tool di kategori ini dihitung sepenuhnya lokal di perangkatmu dengan JavaScript — tanpa akun dan tanpa unggahan. Tarif yang ditanam berasal dari dataset beku berlabel tanggal berlaku dan sumber resmi, setiap preset dapat diedit manual sebagai tarif kustom, dan banner peringatan tampil bila snapshot melewati tanggal berlaku berikutnya. Hasilnya selalu estimasi untuk membantumu memeriksa dan merencanakan, bukan ketetapan pajak, slip resmi perusahaan, atau tagihan Samsat dan PLN.',
  ],
  'Islami & Budaya': [
    '{n} tool gratis untuk ibadah dan budaya Nusantara yang berjalan sepenuhnya di browser: jadwal sholat dengan hitung mundur waktu berikutnya, arah kiblat berkompas, dan imsakiyah Ramadan siap cetak A4 untuk masjid; kalkulator zakat penghasilan, maal, emas, fitrah, dan fidyah dengan nisab berlabel SK BAZNAS; pembagian waris faraid dengan pohon keluarga interaktif; konverter tanggal Hijriah, Masehi, dan Jawa lengkap dengan pasaran, weton, dan neptu; kalender puasa sunnah dan hari besar Islam; tasbih digital sentuh besar; pencari nama bayi Islami beserta artinya; dan konverter satuan tanah lokal tumbak, bata, rante, dan bau.',
    'Semua dihitung di perangkatmu — lokasi untuk jadwal sholat dan kiblat tidak pernah dikirim ke server, angka zakat dan warismu tidak pernah diunggah, tanpa akun dan tanpa iklan. Parameter hisab, sumber nisab, dan batas kejujuran tiap tool (termasuk selisih ±1 hari kalender Hijriah terhadap keputusan isbat pemerintah) dinyatakan terbuka di halaman masing-masing.',
  ],
  'Tes Perangkat & Ketik': [
    'Tes perangkat online yang berjalan langsung di browser: tekan tombol keyboard fisikmu dan lihat tombol padanannya menyala di panggung visual, ukur kecepatan mengetikmu dalam WPM dengan kata-kata Indonesia yang mengalir, uji waktu reaksimu di arena warna tunggu-hijau, ukur CPS mouse lengkap dengan panel tombol dan estimasi polling rate, periksa dead pixel dengan pola warna layar penuh, buktikan refresh rate monitor atau HP-mu dalam Hz terukur, lihat waveform dan level mikrofonmu hidup, periksa resolusi serta fps webcam yang benar-benar diberikan browser, buktikan kanal kiri/kanan speaker atau headphone tidak tertukar atau mati sebelah, dan lihat tombol serta stik gamepad menyala sambil mengukur drift-nya — tanpa memasang aplikasi dan tanpa membuat akun.',
    'Semua tes berjalan 100% lokal di perangkatmu. Kamera dan mikrofon hanya pratinjau lokal atas klik eksplisitmu: tidak direkam dan tidak dikirim ke server mana pun. Angka yang merupakan estimasi dilabeli apa adanya beserta metodenya, dan skor hanya tersimpan di perangkatmu sendiri.',
  ],
  'Acak, Permainan & Kreator Sosial': [
    'Tool gratis untuk memilih, bermain, dan membuat konten langsung di browser — dua bahasa dalam satu kategori. Sisi panggung untuk kelas dan acara: roda putar (spin wheel) dan acak nama untuk memilih siswa atau membagi kelompok, bracket turnamen dan generator bingo untuk lomba, serta dadu, koin, kartu, dan truth or dare untuk bermain. Sisi studio untuk kreator: generator OG image dan banner sosmed, ubah kode menjadi gambar, meme generator dari gambarmu sendiri, dan mockup postingan berlabel jelas untuk contoh tampilan.',
    'Semua berjalan 100% lokal di perangkatmu — daftar nama siswa, foto, dan gambarmu tidak pernah diunggah ke server mana pun, tanpa akun. Hasil acak yang menentukan pemenang ditarik dengan CSPRNG (crypto.getRandomValues) dan rejection sampling tanpa bias modulo, diputuskan sebelum animasi bergerak, jadi putaran roda dan kocokan hanya berhenti pada hasil yang adil itu. Mockup postingan selalu membawa label MOCKUP yang terbakar ke gambar hasil.',
  ],
  'Lab Keamanan': [
    'Lab Pentest Virtual berbahasa Indonesia dengan {n} misi: belajar penetration testing web dengan menyerang toko online fiktif yang hidup utuh di dalam halaman ini — browser virtual, terminal virtual, repeater HTTP, database SQLite asli, dan target yang bereaksi terhadap kebisinganmu seperti pentest sungguhan. Setiap misi adalah kasus bercabang, bukan tutorial linear: filter menutup satu vektor, kamu mencari jalur lain; penilaian dari state dan kualitas jalur, ditutup perbaikan yang harus kamu buktikan. Jalur Kasus CVE mengikuti ancaman nyata: tiap triwulan satu putaran seleksi dari CISA KEV/advisory vendor menjadi kasus baru yang dimodelkan jujur (kelasnya, bukan payload asli); label terbaru hanya untuk kasus berumur <1 triwulan sejak masuk KEV, sesudahnya ia hidup sebagai misi kelas kerentanan biasa.',
    'Semua berjalan 100% lokal di perangkatmu tanpa akun: tidak ada request keluar, payload hanya hidup di dunia virtual terisolasi, dan progres tersimpan di perangkat ini (bisa diekspor sebagai kode). Hanya serang sistem milikmu atau yang berizin tertulis — etika itu misi pertamanya.',
  ],
};

/** Isi placeholder {n} intro kategori dengan jumlah tool aktual. */
export function fillCategoryCount(text: string, count: number): string {
  return text.replaceAll('{n}', String(count));
}

/** Judul <title> SEO khusus per kategori bila spec menetapkannya. */
export const CATEGORY_SEO_TITLES: Record<string, string> = {
  'Kalkulator Gaji, Pajak & UMKM': 'Kalkulator Gaji, Pajak & UMKM Indonesia — Gratis, Tanpa Upload',
  'Acak, Permainan & Kreator Sosial': 'Acak, Permainan & Kreator Sosial — Tool Gratis Online',
};

/**
 * Slug kategori yang menyimpang dari turunan nama (URL direncanakan
 * spec): "Acak, Permainan & Kreator Sosial" -> "acak-permainan-kreator"
 * (turunan polos memberi "...-kreator-sosial"; spec §1.A keliru
 * menurunkan, URL rencana dipertahankan — ACAK-1). WAJIB sinkron
 * dengan categorySlug() di scripts/generate-sitemap.mjs.
 */
export const CATEGORY_SLUG_OVERRIDES: Record<string, string> = {
  'Acak, Permainan & Kreator Sosial': 'acak-permainan-kreator',
};

/** "Gambar & Grafik" -> "gambar-grafik" (id rak & tautan chip). */
export function categorySlug(name: string): string {
  return CATEGORY_SLUG_OVERRIDES[name] ?? name
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

type EngineKind = 'tinygo' | 'go' | 'js' | 'hybrid';
const ENGINE_LABELS: Record<EngineKind, string> = { tinygo: 'TinyGo', go: 'Go', js: 'JS', hybrid: 'JS' };

/** Label badge engine dari data konten: image.engine didahulukan, lalu compiler. */
export function engineLabel(data: { compiler: EngineKind; image?: { engine: EngineKind } | null }): string {
  return ENGINE_LABELS[data.image?.engine ?? data.compiler] ?? 'JS';
}

/** Tipe masukan utama tool (metadata registry `input`, chunk 3 G-poles). */
export type InputKind = 'file' | 'teks' | 'formulir' | 'kamera' | 'perangkat' | 'simulasi';
export const INPUT_LABELS: Record<InputKind, string> = {
  file: 'Input file',
  teks: 'Input teks',
  formulir: 'Formulir',
  kamera: 'Kamera',
  perangkat: 'Perangkat',
  simulasi: 'Simulasi',
};
export function inputLabel(kind: string): string {
  return INPUT_LABELS[kind as InputKind] ?? kind;
}
