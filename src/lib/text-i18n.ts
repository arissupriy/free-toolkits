// Penerjemah string mesin kategori Manipulasi Teks & Penulisan
// (English Part 4 chunk A+B): engine Go text-lite (Wasm), lib
// text-pipeline (notices normalisasi, whitespace ops, base-convert,
// find-replace, client Worker) tetap menghasilkan pesan Bahasa
// Indonesia (dikunci tes unit); komponen locale en menerjemahkannya
// di sisi klien lewat peta eksak + templat regex di sini — pola yang
// sama dengan net-i18n.ts / sec-pipeline/engine-i18n.ts. String yang
// tidak dikenal diteruskan apa adanya (mis. pesan parser RegExp
// pihak ketiga yang memang berbahasa Inggris, atau isi pengguna).

const EXACT: Record<string, string> = {
  // --- notices normalisasi (text-pipeline/workspace) ---
  'BOM UTF-8 di awal input dilepas (tidak ikut diproses).':
    'The UTF-8 BOM at the start of the input was removed (not processed).',
  'Input mengandung carriage return (CR) tunggal bergaya Mac klasik — dipertahankan apa adanya.':
    'The input contains classic-Mac lone carriage returns (CR) — kept as-is.',
  // --- client Worker (text-pipeline/client, count-client, find-replace-client) ---
  'Respons worker bukan JSON yang valid.': 'The worker response was not valid JSON.',
  'Worker penghitung mengalami error.': 'The counting worker hit an error.',
  'Worker gagal memproses permintaan.': 'The worker failed to process the request.',
  'Worker find & replace mengalami error.': 'The find & replace worker hit an error.',
  'Dibatalkan oleh pengguna.': 'Cancelled by the user.',
  'Mesin JavaScript tidak selesai dalam 5 detik — pola ini kemungkinan menyebabkan backtracking katastrofik (ReDoS). Sederhanakan polanya, atau pakai mode RE2 yang dijamin linear-time.':
    'The JavaScript engine did not finish within 5 seconds — this pattern likely causes catastrophic backtracking (ReDoS). Simplify the pattern, or use RE2 mode, which is guaranteed linear-time.',
  // --- find-replace lib ---
  'Pola regex kosong — tulis pola dulu.': 'Empty regex pattern — write a pattern first.',
  'Teks pencarian kosong — tulis teks yang dicari dulu.':
    'Empty search text — write the text to search for first.',
  // --- extract: alasan penolakan validator (Go text-lite) ---
  'bukan alamat IPv6 yang valid menurut parser netip':
    'not a valid IPv6 address according to the netip parser',
  'alamat IPv4, bukan IPv6': 'an IPv4 address, not IPv6',
  'oktet dengan angka nol di depan (leading zero) — ambigu dan ditolak netip':
    'octet with a leading zero — ambiguous and rejected by netip',
  'oktet di luar 0–255 atau format tidak valid menurut netip':
    'octet outside 0–255 or invalid format according to netip',
  'bukan alamat IPv4': 'not an IPv4 address',
  'tanpa tanda @': 'no @ sign',
  'bagian lokal kosong': 'empty local part',
  'bagian lokal melebihi 64 karakter (batas struktur email)':
    'local part exceeds 64 characters (email structure limit)',
  'alamat melebihi 254 karakter': 'address exceeds 254 characters',
  'titik di awal, akhir, atau berurutan pada bagian lokal':
    'dot at the start, end, or doubled in the local part',
  'karakter tidak sah pada bagian lokal': 'invalid character in the local part',
  'domain tanpa titik — bukan alamat email publik':
    'domain without a dot — not a public email address',
  'label terakhir (TLD) tidak sah': 'invalid final label (TLD)',
  'URL tidak dapat di-parse': 'URL could not be parsed',
  'host kosong': 'empty host',
  'garis bawah (_) tidak sah pada nama host': 'underscore (_) is not valid in a host name',
  'label punycode tidak valid': 'invalid punycode label',
  'label punycode terpotong': 'truncated punycode label',
  'digit punycode tidak valid': 'invalid punycode digit',
  'label punycode meluap': 'punycode label overflow',
  'code point punycode di luar jangkauan': 'punycode code point out of range',
  // --- escape/unescape: error engine (Go text-lite) ---
  'Backslash menggantung di akhir input.': 'Dangling backslash at the end of the input.',
  'Escape \\u terpotong.': 'Truncated \\u escape.',
  'Escape \\u bukan heksadesimal yang valid.': '\\u escape is not valid hexadecimal.',
  'Surrogate tinggi tanpa pasangan surrogate rendah.':
    'High surrogate without a matching low surrogate.',
  'Surrogate rendah tanpa pasangan surrogate tinggi.':
    'Low surrogate without a matching high surrogate.',
  'Kutip ganda mentah di dalam literal JSON — literal tidak valid.':
    'Raw double quote inside a JSON literal — invalid literal.',
  'Escape \\x PostgreSQL bukan heksadesimal yang valid.':
    'PostgreSQL \\x escape is not valid hexadecimal.',
  'Escape \\x PostgreSQL terpotong.': 'Truncated PostgreSQL \\x escape.',
  'Escape \\u PostgreSQL bukan heksadesimal yang valid.':
    'PostgreSQL \\u escape is not valid hexadecimal.',
  'Escape \\u PostgreSQL terpotong.': 'Truncated PostgreSQL \\u escape.',
  'Escape \\U PostgreSQL di luar jangkauan Unicode.':
    'PostgreSQL \\U escape is outside the Unicode range.',
  'Escape \\U PostgreSQL terpotong.': 'Truncated PostgreSQL \\U escape.',
  'Escape oktal legacy (\\0 diikuti digit) tidak didukung.':
    'Legacy octal escapes (\\0 followed by a digit) are not supported.',
  'Escape \\x terpotong.': 'Truncated \\x escape.',
  'Escape \\x bukan heksadesimal yang valid.': '\\x escape is not valid hexadecimal.',
  'Escape \\u{…} tidak ditutup.': '\\u{…} escape is not closed.',
  'Escape \\u{…} di luar jangkauan Unicode.': '\\u{…} escape is outside the Unicode range.',
  "Referensi entitas XML tidak ditutup ';'.": "XML entity reference is not closed with ';'.",
  'pola regex kosong': 'empty regex pattern',
  // --- base-convert: alasan dekode ---
  'bukan kode Morse yang dikenal': 'not a known Morse code',
  'hex rapat harus berjumlah digit genap': 'compact hex must have an even number of digits',
  'grup biner melebihi 8 bit': 'binary group exceeds 8 bits',
  'bukan hex yang valid': 'not valid hex',
  'code point surrogate (U+D800–U+DFFF) tidak dapat berdiri sendiri':
    'surrogate code point (U+D800–U+DFFF) cannot stand alone',
  'urutan byte bukan UTF-8 yang valid — karakter pengganti (�) ditampilkan pada posisi yang rusak':
    'byte sequence is not valid UTF-8 — the replacement character (�) is shown at the broken position',
  // --- whitespace ops: label panel operasi ---
  'BOM awal dibuang': 'Leading BOM removed',
  '1 karakter U+FEFF': '1 U+FEFF character',
  'Akhir baris diseragamkan untuk pemrosesan': 'Line endings unified for processing',
  'CRLF → LF (hasil akhir mengikuti opsi akhir baris keluaran)':
    'CRLF → LF (final result follows the output line-ending option)',
  'CR tunggal → LF': 'Lone CR → LF',
  'Tab dikembangkan ke spasi': 'Tabs expanded to spaces',
  'Spasi awal baris menjadi tab': 'Leading spaces converted to tabs',
  'Run spasi digabungkan': 'Space runs collapsed',
  'Pangkas ujung baris': 'Trimmed line ends',
  'Pangkas awal baris': 'Trimmed line starts',
  'Pangkas awal + ujung baris': 'Trimmed line starts + ends',
  'Semua baris digabung': 'All lines joined',
  'Baris kosong beruntun dibatasi': 'Consecutive empty lines limited',
  // --- invisible: catatan dataset (chunk B) ---
  'Pemisah kata tak terlihat. Sering terbawa dari tempelan web; aman dibuang dari teks biasa.':
    'Invisible word separator. Often carried in from web pastes; safe to remove from ordinary text.',
  'Pengikat kata tak terlihat (pengganti ZWNBSP). Umumnya aman dibuang.':
    'Invisible word joiner (the ZWNBSP replacement). Generally safe to remove.',
  'Di awal teks ini adalah BOM (dilaporkan terpisah); di tengah teks ia karakter tak terlihat yang aman dibuang.':
    'At the start of the text this is a BOM (reported separately); mid-text it is an invisible character that is safe to remove.',
  'Kontrol format yang sudah deprecated sejak lama dan diabaikan renderer modern.':
    'Long-deprecated format controls, ignored by modern renderers.',
  'Kontrol bentuk digit yang sudah deprecated dan diabaikan renderer modern.':
    'Deprecated digit-shape controls, ignored by modern renderers.',
  'FUNGSIONAL: mengatur penyambungan huruf Arab/Persia/Indic (mis. می‌خواهم) dan mencegah ligatur. Menghapusnya mengubah kata.':
    'FUNCTIONAL: controls Arabic/Persian/Indic letter joining (e.g. می‌خواهم) and prevents ligatures. Removing it changes the word.',
  'FUNGSIONAL: merangkai emoji (👨‍👩‍👧‍👦 = 4 orang + 3 ZWJ) dan aksara Indic. Menghapusnya membongkar emoji dan kata.':
    'FUNCTIONAL: joins emoji (👨‍👩‍👧‍👦 = 4 people + 3 ZWJ) and Indic script. Removing it takes emoji and words apart.',
  'FUNGSIONAL: memilih bentuk presentasi, mis. ✈ (teks) vs ✈️ (emoji, dengan VS16). Menghapusnya mengubah tampilan.':
    'FUNCTIONAL: selects the presentation form, e.g. ✈ (text) vs ✈️ (emoji, with VS16). Removing it changes the display.',
  'FUNGSIONAL: memilih varian glif (CJK, Mongol, dsb.). Menghapusnya mengubah bentuk karakter.':
    'FUNCTIONAL: selects a glyph variant (CJK, Mongolian, etc.). Removing it changes the character shape.',
  'FUNGSIONAL: memilih varian huruf Mongol. Menghapusnya mengubah kata Mongol.':
    'FUNCTIONAL: selects a Mongolian letter variant. Removing it changes the Mongolian word.',
  'Titik pemenggalan kata opsional — tidak terlihat kecuali kata terpotong di ujung baris. Menghapusnya mengubah pemenggalan.':
    'Optional word-break point — invisible unless the word breaks at a line end. Removing it changes hyphenation.',
  'Mencegah pengurutan ulang tanda gabung dan pemisahan grafem dalam konteks tertentu (mis. transkripsi fonetik). Jarang, tapi fungsional.':
    'Prevents reordering of combining marks and grapheme splitting in certain contexts (e.g. phonetic transcription). Rare, but functional.',
  'FUNGSIONAL: vokal inheren aksara Khmer. Menghapusnya mengubah bunyi suku kata Khmer.':
    'FUNCTIONAL: Khmer inherent vowel. Removing it changes the sound of the Khmer syllable.',
  'Marka dwiarah yang sah: menambatkan arah teks campuran (mis. tanda baca setelah kata Arab). Menghapusnya dapat menggeser tampilan tanda baca.':
    'Legitimate bidirectional mark: anchors the direction of mixed text (e.g. punctuation after an Arabic word). Removing it can shift how punctuation displays.',
  'Marka dwiarah untuk teks Arab — pasangan LRM/RLM yang sah. Lihat catatan LRM/RLM.':
    'Bidirectional mark for Arabic text — the legitimate counterpart of LRM/RLM. See the LRM/RLM note.',
  'BUKAN spasi: sejak Unicode 6.3 ia adalah format (Cf), bukan White_Space. Fungsional sebagai pemisah kata Mongol dalam konteks lama.':
    'NOT a space: since Unicode 6.3 it is a format character (Cf), not White_Space. Functional as a Mongolian word separator in legacy contexts.',
  'Pengisi posisi jamo pada teks Hangul gaya lama/vertikal. Tampak kosong tetapi bagian dari struktur suku kata.':
    'Jamo position filler in legacy/vertical Hangul text. Looks empty but is part of the syllable structure.',
  'Pengisi Hangul kompatibilitas. Tampak kosong; menghapusnya mengubah teks sumber lama.':
    'Compatibility Hangul filler. Looks empty; removing it changes legacy source text.',
  'Pengisi Hangul setengah lebar dari set kompatibilitas. Lihat catatan filler Hangul.':
    'Halfwidth Hangul filler from the compatibility set. See the Hangul filler note.',
  'Sel Braille kosong: terlihat seperti spasi tetapi adalah karakter Braille yang sah (dipakai untuk indentasi Braille dan trik spasi di media sosial).':
    'Empty Braille cell: looks like a space but is a legitimate Braille character (used for Braille indentation and social-media spacing tricks).',
  'VEKTOR TROJAN SOURCE (CVE-2021-42574): kontrol dwiarah dapat membuat kode/teks tampil berbeda dari urutan logisnya — menipu peninjau manusia. Periksa konteksnya secara manual.':
    'TROJAN SOURCE VECTOR (CVE-2021-42574): bidirectional controls can make code/text display differently from its logical order — deceiving human reviewers. Inspect the context manually.',
  'Kontrol isolat dwiarah — bagian dari permukaan serangan Trojan Source (CVE-2021-42574) bila dipakai menyamarkan urutan tampil. Periksa konteksnya secara manual.':
    'Bidirectional isolate controls — part of the Trojan Source (CVE-2021-42574) attack surface when used to disguise display order. Inspect the context manually.',
  'Kanal steganografi & prompt injection: karakter tag dapat menyembunyikan instruksi/teks utuh yang tak terlihat manusia tetapi terbaca mesin. Pengecualian sah hanya urutan bendera subdivisi (mis. bendera Inggris) — yang dikenali tool ini sebagai fungsional.':
    'Steganography & prompt-injection channel: tag characters can hide whole instructions/text that humans cannot see but machines can read. The only legitimate exception is subdivision flag sequences (e.g. the England flag) — which this tool recognizes as functional.',
  'Bagian dari urutan bendera subdivisi yang sah (Emoji Tag Sequence) — fungsional, bukan steganografi.':
    'Part of a legitimate subdivision flag sequence (Emoji Tag Sequence) — functional, not steganography.',
  // --- keterbacaan: label, alasan, laporan (chunk B; data/formula
  // Indonesia tetap, hanya string tampil yang diterjemahkan) ---
  'Teks terlalu pendek': 'Text too short',
  'Sangat mudah dibaca': 'Very easy to read',
  'Mudah dibaca': 'Easy to read',
  'Sedang': 'Medium',
  'Sulit — perlu penyederhanaan': 'Hard — needs simplifying',
  'Sangat sulit — pecah dan sederhanakan': 'Very hard — split and simplify',
  '4 suku kata — kata panjang; wajar untuk istilah teknis, berat bila menumpuk':
    '4 syllables — a long word; normal for technical terms, heavy when they pile up',
  'Struktur kalimat dan pilihan kata sudah ringan. Skor ini indikator relatif — tetap baca keras-keras sekali untuk memeriksa alurnya.':
    'Sentence structure and word choice are already light. This score is a relative indicator — still read it aloud once to check the flow.',
  '# Laporan Keterbacaan Teks': '# Indonesian Text Readability Report',
  'LAPORAN KETERBACAAN TEKS': 'INDONESIAN TEXT READABILITY REPORT',
  'Catatan: bukan standar resmi Indonesia; rumus Flesch Inggris tidak dipakai. Skor membandingkan teks dengan teks.':
    'Note: not an official Indonesian standard; the English Flesch formula is not used. The score compares text with text. Syllable counting is calibrated for Indonesian.',
  '**Komponen:**': '**Components:**',
  'Komponen:': 'Components:',
  '**Saran:**': '**Advice:**',
  'Saran:': 'Advice:',
  '**Kata sulit terdaftar:**': '**Listed hard words:**',
  'Kata sulit terdaftar:': 'Listed hard words:',
  'Dihasilkan lokal di browser — free-toolkits (arc.ai.id)':
    'Generated locally in your browser — free-toolkits (arc.ai.id)',
};

const TEMPLATES: Array<[RegExp, string]> = [
  // notices dengan angka
  [/^([\d.,]+) akhir baris CRLF \(Windows\) dinormalisasi menjadi LF\.$/,
    '$1 CRLF (Windows) line endings were normalized to LF.'],
  [/^Input mengandung ([\d.,]+) akhir baris CRLF \(Windows\) — dipertahankan apa adanya karena merupakan isi string\.$/,
    'The input contains $1 CRLF (Windows) line endings — kept as-is because they are part of the string.'],
  // client
  [/^Input (.+) melebihi batas 25 MB\.$/, 'Input $1 exceeds the 25 MB limit.'],
  // extract dengan nilai
  [/^label domain tidak sah: (.+)$/, 'invalid domain label: $1'],
  [/^label host tidak sah: (.+)$/, 'invalid host label: $1'],
  [/^domain berakhiran ekstensi berkas \.(.+) — kemungkinan nama berkas \(mis\. gambar\), bukan alamat email$/,
    'domain ends with the file extension .$1 — probably a file name (e.g. an image), not an email address'],
  // escape/unescape dengan nilai
  [/^Dialek SQL tidak dikenal: (.+)$/, 'Unknown SQL dialect: $1'],
  [/^Target tidak dikenal: (.+)$/, 'Unknown target: $1'],
  [/^Gaya kutip JavaScript tidak dikenal: (.+)$/, 'Unknown JavaScript quote style: $1'],
  [/^Escape JSON tidak dikenal: (.+)$/, 'Unknown JSON escape: $1'],
  [/^Literal Go tidak valid: (.+)$/, 'Invalid Go literal: $1'],
  [/^Referensi numerik XML tidak valid: &(.+);$/, 'Invalid XML numeric reference: &$1;'],
  [/^Entitas XML tidak dikenal: &(.+); \(hanya 5 entitas bawaan \+ numerik yang didukung\)$/,
    'Unknown XML entity: &$1; (only the 5 built-in entities + numeric references are supported)'],
  // lines / replace engine
  [/^mode dedupe tidak dikenal: (.+)$/, 'unknown dedupe mode: $1'],
  [/^mode urut tidak dikenal: (.+)$/, 'unknown sort mode: $1'],
  [/^flag RE2 tidak dikenal: (.+) \(yang didukung: i, m, s\)$/,
    'unknown RE2 flag: $1 (supported: i, m, s)'],
  [/^Pola memakai (.+) yang tidak didukung RE2\. RE2 \(mesin regex Go\) tidak mendukung lookahead, lookbehind, backreference, dan atomic group — gunakan mode JavaScript untuk pola ini\.$/,
    'The pattern uses $1, which RE2 does not support. RE2 (the Go regex engine) does not support lookahead, lookbehind, backreferences, or atomic groups — use JavaScript mode for this pattern.'],
  [/^lookahead negatif \(\?!…\)$/, 'negative lookahead (?!…)'],
  [/^lookbehind negatif \(\?<!…\)$/, 'negative lookbehind (?<!…)'],
  [/^Pola tidak valid: (.+)$/, 'Invalid pattern: $1'],
  [/^aksi text-lite tidak dikenal: (.+)$/, 'unknown text-lite action: $1'],
  // base-convert dengan nilai (label basis ID -> EN)
  [/^bukan angka biner yang valid$/, 'not a valid binary number'],
  [/^bukan angka oktal yang valid$/, 'not a valid octal number'],
  [/^bukan angka desimal yang valid$/, 'not a valid decimal number'],
  [/^bukan angka hex yang valid$/, 'not a valid hex number'],
  [/^grup oktal terlalu panjang untuk satu byte$/, 'octal group too long for one byte'],
  [/^grup desimal terlalu panjang untuk satu byte$/, 'decimal group too long for one byte'],
  [/^grup hex terlalu panjang untuk satu byte$/, 'hex group too long for one byte'],
  [/^nilai (\d+) melebihi 255 \(satu byte\)$/, 'value $1 exceeds 255 (one byte)'],
  [/^(U\+[0-9A-F]+) di luar rentang Unicode \(maks U\+10FFFF\)$/,
    '$1 is outside the Unicode range (max U+10FFFF)'],
  // whitespace ops detail dengan angka
  [/^(\d+) tab · tab stop (\d+)$/, '$1 tabs · tab stop $2'],
  [/^(\d+) kelompok (\d+) spasi$/, '$1 groups of $2 spaces'],
  [/^(\d+) karakter whitespace berlebih dibuang$/, '$1 excess whitespace characters removed'],
  [/^(\d+) karakter whitespace dibuang$/, '$1 whitespace characters removed'],
  [/^(\d+) baris → 1 baris · pemisah (.+)$/, '$1 lines → 1 line · separator $2'],
  [/^\(tanpa pemisah\)$/, '(no separator)'],
  [/^(\d+) baris kosong dibuang \(maks (\d+) beruntun\)$/,
    '$1 empty lines removed (max $2 in a row)'],
  // keterbacaan: saran/alasan/laporan dengan nilai
  [/^(\d+) suku kata — sangat panjang, pertimbangkan kata yang lebih pendek bila ada padanannya$/,
    '$1 syllables — very long; consider a shorter word if an equivalent exists'],
  [/^Teks baru (\d+) kata \/ (\d+) kalimat — skor butuh minimal 30 kata dan 3 kalimat agar bermakna\. Komponen di bawah tetap ditampilkan apa adanya\.$/,
    'The text is only $1 words / $2 sentences — a score needs at least 30 words and 3 sentences to mean anything. The components below are still shown as they are.'],
  [/^Kalimat terpanjang (\d+) kata: “([\s\S]*)” — coba potong di koma atau kata penghubung \(dan, tetapi, sehingga, karena\) menjadi dua kalimat\.$/,
    'Longest sentence, $1 words: “$2” — try cutting it at a comma or a conjunction (dan, tetapi, sehingga, karena) into two sentences.'],
  [/^Rata-rata (\d+),(\d+) kata per kalimat itu panjang untuk pembaca umum; targetkan mayoritas kalimat di bawah 20 kata\.$/,
    'An average of $1.$2 words per sentence is long for general readers; aim for most sentences under 20 words.'],
  [/^(\d+)% kata berkategori sulit \(≥4 suku kata\)\. Istilah teknis yang memang perlu jangan diganti membabi buta — tetapi kata panjang non-teknis biasanya punya padanan lebih pendek\.$/,
    '$1% of words count as hard (≥4 syllables). Technical terms that are genuinely needed should not be replaced blindly — but long non-technical words usually have a shorter equivalent.'],
  [/^(\d+) kalimat melebihi 25 kata \(sorotan merah\)\. Satu kalimat satu gagasan utama biasanya lebih mudah diikuti\.$/,
    '$1 sentence(s) exceed 25 words (red highlight). One main idea per sentence is usually easier to follow.'],
  [/^(\*\*)?Skor indikator relatif:(\*\*)? — \(teks terlalu pendek\)$/,
    '$1Relative indicator score:$2 — (text too short)'],
  [/^(\*\*)?Skor indikator relatif:(\*\*)? (\d+)\/100 — (.+)$/,
    '$1Relative indicator score:$2 $3/100 — $4'],
  [/^- (\d+) kata · (\d+) kalimat · (\d+) suku kata$/,
    '- $1 words · $2 sentences · $3 syllables'],
  [/^- Rata-rata (\d+),(\d+) kata\/kalimat$/, '- Average $1.$2 words/sentence'],
  [/^- Rata-rata (\d+),(\d+) suku kata\/kata$/, '- Average $1.$2 syllables/word'],
  [/^- Kata sulit \(≥4 suku kata\): (\d+),(\d+)%$/,
    '- Hard words (≥4 syllables): $1.$2%'],
  [/^- Kalimat >25 kata: (\d+) \((\d+)%\)$/,
    '- Sentences >25 words: $1 ($2%)'],
  [/^- (.+) \((\d+) suku kata\)$/, '- $1 ($2 syllables)'],
  [/^- (Struktur kalimat[\s\S]*)$/, '- $1'],
];

export function translateText(message: string): string {
  const exact = EXACT[message];
  if (exact !== undefined) return exact;
  for (const [re, replacement] of TEMPLATES) {
    if (re.test(message)) return message.replace(re, replacement);
  }
  return message;
}

// formatDuration versi Inggris untuk word-counter (lib count.ts
// menghasilkan singkatan Indonesia dtk/mnt/j yang dikunci tes).
export function formatDurationEn(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  if (s <= 0) return '0 sec';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} hr`);
  if (m > 0) parts.push(`${m} min`);
  if (sec > 0 && h === 0) parts.push(`${sec} sec`);
  return parts.join(' ');
}
