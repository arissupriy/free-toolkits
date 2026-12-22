// Penerjemah string mesin kategori Arsip, File, Biner & CSV
// (English Part 4 chunk E+F): lib file-pipeline / csv-pipeline /
// magic-signatures dan worker arsip/comp-core/csv tetap menghasilkan
// pesan Bahasa Indonesia (dikunci tes unit); komponen locale en
// menerjemahkannya di sisi klien lewat peta eksak + templat regex di
// sini — pola yang sama dengan text-i18n.ts / net-i18n.ts. String yang
// tidak dikenal diteruskan apa adanya (mis. pesan parser pihak ketiga
// yang memang berbahasa Inggris, atau nama file pengguna).

const EXACT: Record<string, string> = {
  // --- umum client/worker ---
  'Operasi dibatalkan.': 'Operation cancelled.',
  'Dibatalkan': 'Cancelled',
  'Kesalahan tak dikenal di worker arsip.': 'Unknown error in the archive worker.',
  'Belum ada data terparse.': 'No parsed data yet.',
  'Sha256 sudah difinalisasi': 'Sha256 has already been finalized',
  'comp-core tidak ada di wasm-manifest; jalankan npm run build:wasm':
    'comp-core is not in the wasm manifest; run npm run build:wasm',
  '__compCoreExec tidak terdaftar oleh comp-core.wasm':
    '__compCoreExec is not registered by comp-core.wasm',
  'comp-core gagal memulai sesi': 'comp-core failed to start a session',
  'comp-core gagal memproses': 'comp-core failed to process',
  'comp-core gagal menyelesaikan': 'comp-core failed to finish',
  // --- nama/path entri (names.ts) ---
  'Nama entri kosong': 'Empty entry name',
  'Nama mengandung karakter kontrol': 'Name contains control characters',
  'Nama mengandung karakter kontrol bidi (U+202E dsb.)':
    'Name contains bidi control characters (U+202E etc.)',
  'Path absolut': 'Absolute path',
  'Path drive letter Windows': 'Windows drive-letter path',
  'Path mengandung titik dua mencurigakan': 'Path contains a suspicious colon',
  'Mengandung segmen .. (keluar dari folder tujuan)':
    'Contains a .. segment (escapes the destination folder)',
  'Path mengandung segmen kosong': 'Path contains an empty segment',
  // --- ZIP (zip-listing/zip-core) ---
  'File terlalu kecil untuk menjadi arsip ZIP.': 'The file is too small to be a ZIP archive.',
  'Tidak ditemukan akhir central directory — file ini bukan ZIP yang valid (atau ZIP multi-disk).':
    'No end of central directory found — this file is not a valid ZIP (or is a multi-disk ZIP).',
  'ZIP64 locator tidak ditemukan — arsip rusak.': 'ZIP64 locator not found — the archive is corrupt.',
  'Record ZIP64 EOCD tidak valid.': 'Invalid ZIP64 EOCD record.',
  'Central directory melewati ukuran file — arsip rusak.':
    'The central directory extends past the file size — the archive is corrupt.',
  'Entri terenkripsi — tidak didukung di v1': 'Encrypted entry — not supported in v1',
  'stream rusak': 'corrupt stream',
  // --- TAR (tar.ts/tar-ops) ---
  'Blok nol di tengah arsip TAR.': 'Zero block in the middle of the TAR archive.',
  'Checksum header TAR tidak cocok — arsip rusak.': 'TAR header checksum mismatch — the archive is corrupt.',
  'Entri ekstensi TAR terpotong.': 'Truncated TAR extension entry.',
  'Header ekstensi sparse terpotong.': 'Truncated sparse extension header.',
  'Peta sparse PAX 1.0 terpotong.': 'Truncated PAX 1.0 sparse map.',
  'Data entri TAR terpotong.': 'Truncated TAR entry data.',
  'Data sparse TAR terpotong.': 'Truncated TAR sparse data.',
  'Symlink/hardlink tidak pernah diwujudkan saat ekstraksi':
    'Symlinks/hardlinks are never materialized during extraction',
  // --- gzip/compress (gz.ts/compress.ts) ---
  'Stream gzip terpotong.': 'Truncated gzip stream.',
  // --- Base64 (base64-file.ts) ---
  'padding "=" muncul lebih dari dua kali': 'padding "=" appears more than twice',
  'data muncul setelah padding "="': 'data appears after the "=" padding',
  'karakter di luar alfabet Base64 (A–Z a–z 0–9 + /)':
    'character outside the Base64 alphabet (A–Z a–z 0–9 + /)',
  'panjang Base64 tidak valid (sisa 1 karakter pada kelompok terakhir)':
    'invalid Base64 length (1 leftover character in the final group)',
  // --- hex (hex.ts) ---
  'Pola kosong': 'Empty pattern',
  'Pola hex harus genap jumlah karakternya (dua per byte, ?? untuk wildcard)':
    'A hex pattern must have an even number of characters (two per byte, ?? for a wildcard)',
  'Pola hanya boleh berisi digit hex 0–9 A–F dan ? untuk wildcard':
    'A pattern may only contain hex digits 0–9 A–F and ? for a wildcard',
  'Float16 (dekode manual)': 'Float16 (manual decode)',
  // --- split/join (split-join.ts) ---
  'Ukuran part harus lebih dari 0': 'Part size must be greater than 0',
  'Ukuran file tidak valid': 'Invalid file size',
  'Manifest bukan JSON yang valid': 'The manifest is not valid JSON',
  'Manifest bukan objek JSON': 'The manifest is not a JSON object',
  'Bukan manifest free-toolkits (field "app" tidak cocok)':
    'Not a free-toolkits manifest (the "app" field does not match)',
  'Manifest tidak memiliki nama file asli': 'The manifest has no original file name',
  'Manifest tidak memiliki totalSize yang valid': 'The manifest has no valid totalSize',
  'Manifest tidak memiliki SHA-256 keseluruhan yang valid':
    'The manifest has no valid whole-file SHA-256',
  'Manifest tidak memiliki daftar part': 'The manifest has no part list',
  'Tidak ada file part yang dikenali (nama harus berakhiran .001, .002, … atau .part1, .part2, …)':
    'No recognized part files (names must end in .001, .002, … or .part1, .part2, …)',
  // --- vonis detektor (retro11-model) ---
  'Ekstensi cocok': 'Extension matches',
  'Ekstensi tidak cocok': 'Extension mismatch',
  'Tebakan heuristik': 'Heuristic guess',
  'Tidak dikenal': 'Unknown',
  // --- alasan deteksi encoding CSV (csv-pipeline/encoding.ts) ---
  'pola byte NUL (UTF-16LE tanpa BOM)': 'NUL byte pattern (UTF-16LE without BOM)',
  'pola byte NUL (UTF-16BE tanpa BOM)': 'NUL byte pattern (UTF-16BE without BOM)',
  'UTF-8 valid (tanpa BOM)': 'valid UTF-8 (no BOM)',
  // --- gabung CSV (merge-schema.ts, chunk F) ---
  'tidak ada di semua file (mode Intersection)':
    'not present in every file (Intersection mode)',
  'Tidak ada kolom yang sama di semua file — hasil Intersection kosong.':
    'No column is shared by every file — the Intersection result is empty.',
  // --- pemindai QR/barcode (scan-parse/scanner-client/worker, chunk F) ---
  'BarcodeDetector bawaan browser': 'Built-in browser BarcodeDetector',
  'Decoder lokal zxing-wasm': 'Local zxing-wasm decoder',
  'Worker decoder gagal dimulai.': 'The decoder worker failed to start.',
  'Decoder gagal membaca gambar.': 'The decoder failed to read the image.',
  'Canvas 2D tidak tersedia di browser ini.': 'Canvas 2D is not available in this browser.',
  'Sumber kamera memerlukan ImageData untuk engine zxing.':
    'The camera source requires ImageData for the zxing engine.',
  'Jaringan Wi-Fi': 'Wi-Fi network',
  'Keamanan': 'Security',
  'Kata sandi': 'Password',
  'SSID tersembunyi': 'Hidden SSID',
  'Ya': 'Yes',
  'Tidak': 'No',
  'Kontak (vCard)': 'Contact (vCard)',
  'Nama': 'Name',
  'Nama (terstruktur)': 'Name (structured)',
  'Organisasi': 'Organization',
  'Jabatan': 'Job title',
  'Alamat': 'Address',
  'Catatan': 'Note',
  'Telepon': 'Phone',
  'Isi': 'Content',
  'Nomor telepon': 'Phone number',
  'Nomor': 'Number',
  'Pesan': 'Message',
  'Subjek': 'Subject',
  'Lokasi (geo:)': 'Location (geo:)',
  'Koordinat': 'Coordinates',
  'Tautan tidak aman (ditampilkan sebagai teks)': 'Unsafe link (shown as text)',
  'Tautan web': 'Web link',
  'Tujuan': 'Destination',
  'Buka tautan': 'Open link',
  'Teks': 'Text',
  // --- arsip libarchive + EPUB (arsip.ts/worker, chunk F) ---
  'Symlink tidak pernah diikuti/diekstrak': 'Symlinks are never followed/extracted',
  'Ukuran entri tidak valid': 'Invalid entry size',
  'tidak dikenal': 'unknown',
  'Aksi tidak dikenal.': 'Unknown action.',
  'Arsip tidak dapat dibuka (format tidak dikenali atau rusak).':
    'The archive cannot be opened (unrecognized format or corrupt).',
  'Entri berubah sejak daftar dibuat — buka ulang arsipnya.':
    'The entry changed since the listing was made — reopen the archive.',
  'Entri tidak ditemukan di arsip.': 'Entry not found in the archive.',
  'Memori worker tidak cukup untuk arsip ini.': 'Not enough worker memory for this archive.',
  'gagal membaca entri': 'failed to read the entry',
  'Tanpa judul': 'Untitled',
  'Dibatalkan pengguna.': 'Cancelled by the user.',
  'Tidak ada entri yang berhasil diekstrak.': 'No entry was extracted successfully.',
  'Worker libarchive gagal dimuat.': 'The libarchive worker failed to load.',
  'Proses arsip melebihi batas waktu — worker dihentikan demi keamanan. Buka ulang arsipnya.':
    'The archive process exceeded the time limit — the worker was stopped for safety. Reopen the archive.',
  // --- kategori folder (folder-archive.ts, chunk F) ---
  'Gambar': 'Images',
  'Dokumen': 'Documents',
  'Arsip': 'Archives',
  'Kode/Data': 'Code/Data',
  'Lainnya': 'Other',
  '(tanpa ekstensi)': '(no extension)',
  // --- rute spesialis (file-inspector.ts, chunk F) ---
  'Ekstrak teks PDF': 'Extract PDF text',
  'Kompres gambar': 'Compress image',
  // --- deskripsi 40 format (magic-signatures.ts) ---
  'Gambar raster lossless dengan kanal alfa, format web paling umum untuk grafis dan tangkapan layar.':
    'Lossless raster image with an alpha channel, the most common web format for graphics and screenshots.',
  'Foto lossy dari kamera dan web; hampir semua foto digital memakai format ini.':
    'Lossy photo format from cameras and the web; almost all digital photos use it.',
  'Gambar 256 warna yang dapat beranimasi; format lama yang juga sering menjadi wadah polyglot.':
    '256-color image that can be animated; an old format that is also a frequent polyglot container.',
  'Gambar web modern dari Google di dalam kontainer RIFF, penerus JPEG/PNG yang lebih kecil.':
    'Modern web image from Google inside a RIFF container, a smaller successor to JPEG/PNG.',
  'Bitmap Windows tanpa kompresi; besar tetapi sederhana dan masih dipakai aplikasi lama.':
    'Uncompressed Windows bitmap; large but simple, still used by legacy applications.',
  'Ikon Windows berisi satu atau beberapa gambar kecil berbagai ukuran.':
    'Windows icon containing one or more small images at various sizes.',
  'Gambar berkualitas arsip untuk pemindaian dan fotografi profesional, little-endian maupun big-endian.':
    'Archival-quality image for scanning and professional photography, little-endian or big-endian.',
  'Gambar berbasis codec AV1 di dalam kontainer ISO BMFF; kompresi foto modern yang efisien.':
    'AV1-codec image inside an ISO BMFF container; efficient modern photo compression.',
  'Foto efisiensi tinggi (umum dari iPhone) di dalam kontainer ISO BMFF.':
    'High-efficiency photo (common from iPhones) inside an ISO BMFF container.',
  'Kontainer video ISO BMFF paling universal untuk web dan perangkat bergerak.':
    'The most universal ISO BMFF video container for the web and mobile devices.',
  'Kontainer video Apple QuickTime, leluhur format MP4.':
    'Apple QuickTime video container, ancestor of the MP4 format.',
  'Audio AAC di dalam kontainer MP4, umum dari ekosistem Apple.':
    'AAC audio inside an MP4 container, common in the Apple ecosystem.',
  'Video web terbuka berbasis kontainer EBML/Matroska dengan DocType webm.':
    'Open web video based on the EBML/Matroska container with DocType webm.',
  'Kontainer multimedia EBML serbaguna dengan DocType matroska.':
    'Versatile EBML multimedia container with DocType matroska.',
  'Audio MPEG Layer III — dikenali dari tag ID3 atau sinkronisasi frame FF FB/F3/F2.':
    'MPEG Layer III audio — recognized from an ID3 tag or FF FB/F3/F2 frame sync.',
  'Audio PCM tanpa kompresi di dalam kontainer RIFF.':
    'Uncompressed PCM audio inside a RIFF container.',
  'Audio lossless terbuka; mengompresi tanpa membuang kualitas suara.':
    'Open lossless audio; compresses without discarding sound quality.',
  'Kontainer multimedia terbuka Ogg (Vorbis/Opus/Theora) dengan halaman OggS.':
    'Open Ogg multimedia container (Vorbis/Opus/Theora) with OggS pages.',
  'Data pertunjukan musik (bukan rekaman suara): urutan nada untuk synthesizer.':
    'Music performance data (not a sound recording): a sequence of notes for a synthesizer.',
  'Kontainer video Windows klasik di dalam RIFF.':
    'Classic Windows video container inside RIFF.',
  'Arsip ZIP — juga wadah bagi DOCX/XLSX/PPTX/EPUB/APK/JAR/ODF yang dibedakan dari isi central directory-nya.':
    'ZIP archive — also the container for DOCX/XLSX/PPTX/EPUB/APK/JAR/ODF, told apart from its central directory contents.',
  'Arsip proprietari WinRAR (versi 4 maupun 5).': 'Proprietary WinRAR archive (version 4 or 5).',
  'Arsip 7-Zip dengan rasio kompresi tinggi.': '7-Zip archive with a high compression ratio.',
  'Stream terkompresi gzip (RFC 1952) untuk satu file.':
    'gzip-compressed stream (RFC 1952) for a single file.',
  'Stream terkompresi bzip2 dengan header BZh diikuti digit level 1–9.':
    'bzip2-compressed stream with a BZh header followed by a level digit 1–9.',
  'Stream terkompresi XZ (LZMA2) umum di distribusi Linux.':
    'XZ-compressed stream (LZMA2), common in Linux distributions.',
  'Stream terkompresi Zstandard (RFC 8878) dari Meta — cepat dan rasio baik.':
    'Zstandard-compressed stream (RFC 8878) from Meta — fast with a good ratio.',
  'Arsip pita Unix tanpa kompresi; tanda tangan "ustar" berada di offset 257.':
    'Uncompressed Unix tape archive; the "ustar" signature sits at offset 257.',
  'Dokumen Portable Document Format dari Adobe.': 'Portable Document Format document from Adobe.',
  'File kerja Adobe Photoshop berlapis (8BPS).': 'Layered Adobe Photoshop working file (8BPS).',
  'Audio tanpa kompresi klasik Apple di dalam kontainer FORM.':
    'Classic Apple uncompressed audio inside a FORM container.',
  'Executable/bibliotek Linux & Unix (Executable and Linkable Format).':
    'Linux & Unix executable/library (Executable and Linkable Format).',
  'Program Windows (PE) yang diawali header DOS "MZ".':
    'Windows program (PE) starting with the DOS "MZ" header.',
  'Executable macOS/iOS. Catatan: magic fat-binary CA FE BA BE juga dipakai file .class Java — keduanya berbagi tanda tangan ini.':
    'macOS/iOS executable. Note: the fat-binary magic CA FE BA BE is also used by Java .class files — both share this signature.',
  'Modul WebAssembly biner yang berjalan di browser dan runtime lain.':
    'Binary WebAssembly module that runs in browsers and other runtimes.',
  'Basis data SQLite satu-file yang dipakai banyak aplikasi.':
    'Single-file SQLite database used by many applications.',
  'Font TrueType klasik untuk teks di semua platform.':
    'Classic TrueType font for text on every platform.',
  'Font OpenType dengan outline CFF (OTTO).': 'OpenType font with CFF outlines (OTTO).',
  'Font web terkompresi generasi pertama (Web Open Font Format).':
    'First-generation compressed web font (Web Open Font Format).',
  'Font web terkompresi modern dengan Brotli (WOFF2).':
    'Modern compressed web font with Brotli (WOFF2).',
};

/** Angka berkelompok id-ID (10.000 / 1,5) -> en-US (10,000 / 1.5). */
function enNum(s: string): string {
  const n = Number(s.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(n) ? n.toLocaleString('en-US') : s;
}

const TEMPLATES: Array<[RegExp, (...m: string[]) => string]> = [
  [/^Arsip berisi lebih dari ([\d.,]+) entri — melewati batas tool\.$/,
    (n) => `The archive contains more than ${enNum(n)} entries — over the tool limit.`],
  [/^Arsip berisi ([\d.,]+) entri — melewati batas tool ([\d.,]+) entri per arsip\.$/,
    (a, b) => `The archive contains ${enNum(a)} entries — over the tool limit of ${enNum(b)} entries per archive.`],
  [/^Satu entri mengembang melewati batas ([\d.,]+) MB per entri — proses dihentikan demi keamanan \(kemungkinan zip bomb\)\.$/,
    (n) => `One entry expands past the ${enNum(n)} MB per-entry limit — stopped for safety (possible zip bomb).`],
  [/^Total hasil mengembang melewati batas ([\d.,]+) MB per operasi — proses dihentikan demi keamanan \(kemungkinan zip bomb\)\.$/,
    (n) => `The total output expands past the ${enNum(n)} MB per-operation limit — stopped for safety (possible zip bomb).`],
  [/^Central directory rusak pada entri ke-(\d+)\.$/,
    (n) => `Corrupt central directory at entry ${n}.`],
  [/^Gagal membuat ZIP: ([\s\S]+)$/, (m) => `Failed to create the ZIP: ${translateFileMsg(m)}`],
  [/^Gagal mengemas ulang ZIP: ([\s\S]+)$/, (m) => `Failed to re-pack the ZIP: ${translateFileMsg(m)}`],
  [/^Gagal mengompresi gzip(?:: ([\s\S]+))?$/,
    (m) => `Failed to compress gzip${m ? `: ${translateFileMsg(m)}` : ''}`],
  [/^Gagal mendekompresi gzip(?:: ([\s\S]+))?$/,
    (m) => `Failed to decompress gzip${m ? `: ${translateFileMsg(m)}` : ''}`],
  [/^Entri "([\s\S]+)" tidak muat dalam format USTAR \(nama\/ukuran melebihi batas\) — pakai Otomatis atau PAX\.$/,
    (name) => `Entry "${name}" does not fit the USTAR format (name/size over the limit) — use Automatic or PAX.`],
  [/^Ukuran data "([\s\S]+)" tidak cocok \((\d+) dari (\d+) byte\)\.$/,
    (name, a, b) => `Data size of "${name}" does not match (${a} of ${b} bytes).`],
  [/^Tipe entri TAR "([\s\S]+)" tidak diekstrak$/,
    (k) => `TAR entry type "${k}" is not extracted`],
  [/^Browser ini tidak menyediakan Compression Streams untuk ([\s\S]+)\.$/,
    (f) => `This browser does not provide Compression Streams for ${f}.`],
  [/^Browser ini tidak menyediakan Decompression Streams untuk ([\s\S]+)\.$/,
    (f) => `This browser does not provide Decompression Streams for ${f}.`],
  [/^Stream ([\s\S]+?) tidak dapat dibuka: ([\s\S]+)$/,
    (f, m) => `The ${f} stream could not be opened: ${translateFileMsg(m)}`],
  [/^Stream ([\s\S]+?) rusak atau terpotong: ([\s\S]+)$/,
    (f, m) => `The ${f} stream is corrupt or truncated: ${translateFileMsg(m)}`],
  [/^Operasi worker tidak dikenal: ([\s\S]+)$/, (op) => `Unknown worker operation: ${op}`],
  [/^Versi manifest ([\s\S]+) tidak didukung \(mengharapkan 1\)$/,
    (v) => `Manifest version ${v} is not supported (expected 1)`],
  [/^Entri part ke-(\d+) pada manifest tidak valid$/,
    (n) => `Part entry ${n} in the manifest is invalid`],
  [/^Part hilang menurut manifest: ([\s\S]+)$/,
    (list) => `Parts missing according to the manifest: ${list}`],
  [/^Ukuran tidak cocok dengan manifest: ([\s\S]+)$/,
    (list) => `Sizes do not match the manifest: ${list}`],
  [/^File tak terduga ikut terpilih \(diabaikan\): ([\s\S]+)$/,
    (list) => `Unexpected files were also selected (ignored): ${list}`],
  [/^Part hilang \(nomor ([\s\S]+?)\) dari rangkaian ([\s\S]+)$/,
    (nums, base) => `Missing parts (number ${nums}) from the ${base} set`],
  [/^bertubrukan dengan kolom lain setelah normalisasi \("([\s\S]+)"\) — hanya kolom pertama yang dipakai$/,
    (id) => `collides with another column after normalization ("${id}") — only the first column is used`],
  [/^Panggil ([\s\S]+)$/, (n) => `Call ${n}`],
  [/^Kirim SMS ke ([\s\S]+)$/, (n) => `Send an SMS to ${n}`],
  [/^Kirim email ke ([\s\S]+)$/, (n) => `Send an email to ${n}`],
  [/^Barcode ([\s\S]+)$/, (f) => `Barcode ${f}`],
  [/^Tipe entri khusus \(([\s\S]+)\) tidak diekstrak$/,
    (t) => `Special entry type (${translateFileMsg(t)}) is not extracted`],
  [/^Ukuran deklarasi ([\s\S]+?) melewati batas ([\s\S]+?) per entri \(kemungkinan arsip bom\)$/,
    (a, b) => `Declared size ${a.replace(',', '.')} exceeds the ${b.replace(',', '.')} per-entry limit (possible archive bomb)`],
];

/** Terjemahkan satu pesan/label mesin file ke Inggris. */
export function translateFileMsg(msg: string): string {
  const exact = EXACT[msg];
  if (exact !== undefined) return exact;
  for (const [re, fn] of TEMPLATES) {
    const m = msg.match(re);
    if (m) return fn(...m.slice(1));
  }
  return msg;
}
