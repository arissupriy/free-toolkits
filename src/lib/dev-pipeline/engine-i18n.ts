// Terjemahan EN pesan engine dev-lite/dev-schema (Go): pesan sumber
// Bahasa Indonesia dari wasm/pkg/devlite + devschema diterjemahkan di
// sisi klien saat options.locale === 'en' (pola kamus per komponen
// i18n bertahap; kunci = string Indonesia sumber). Pesan parser
// stdlib (JSON/CSV/XML/YAML/TOML/JSON Schema) sudah Inggris dan
// lolos apa adanya. Pola berparameter memakai regex berurutan.
import type { DevJobResponse } from './types';

const EXACT: Record<string, string> = {
  'Input kosong — tempel JSON dulu.': 'Empty input — paste JSON first.',
  'Input kosong — tempel XML dulu.': 'Empty input — paste XML first.',
  'CSV kosong — tempel data dulu.': 'Empty CSV — paste data first.',
  'Array JSON harus berisi objek agar bisa menjadi baris CSV.':
    'The JSON array must contain objects to become CSV rows.',
  'JSON harus berupa objek atau array objek.':
    'JSON must be an object or an array of objects.',
  '#text harus bernilai skalar.': '#text must have a scalar value.',
  'Konten berlebih setelah elemen root.': 'Extra content after the root element.',
  'Teks di luar elemen root.': 'Text outside the root element.',
  'Konten berlebih setelah nilai JSON.': 'Extra content after the JSON value.',
  'JSON berakhir mendadak (unexpected end of input).':
    'JSON ended abruptly (unexpected end of input).',
  'dokumen YAML kosong': 'empty YAML document',
  'TOML butuh objek JSON di tingkat atas, bukan array atau nilai tunggal':
    'TOML needs a top-level JSON object, not an array or a single value',
  'nilai null tidak bisa diwakili TOML': 'null values cannot be represented in TOML',
  'aksi dev-lite tidak dikenal: ': 'unknown dev-lite action: ',
  'aksi dev-schema tidak dikenal: ': 'unknown dev-schema action: ',
  // cron-parser / curl-converter / code-minifier (Part 3 chunk B).
  'Ekspresi cron kosong — tulis ekspresi dulu.': 'Empty cron expression — write an expression first.',
  'Ekspresi cron tidak valid — periksa jumlah segmen (5–7) dan sintaks tiap segmen.':
    'Invalid cron expression — check the segment count (5–7) and each segment\'s syntax.',
  'Tidak ada jadwal berikutnya untuk ekspresi ini — tanggal yang diminta tidak pernah terjadi (mis. 31 Februari).':
    'There is no next run for this expression — the requested date never occurs (e.g. 31 February).',
  "Tanda kutip tunggal (') tidak ditutup.": "Unclosed single quote (').",
  "Kutipan ANSI-C ($'...') tidak ditutup.": "Unclosed ANSI-C quote ($'...').",
  'Tanda kutip ganda (") tidak ditutup.': 'Unclosed double quote (").',
  'Perintah kosong — tempel perintah cURL dulu.': 'Empty command — paste a cURL command first.',
  'Perintah harus diawali "curl".': 'The command must start with "curl".',
  'URL tidak ditemukan — tambahkan URL tujuan.': 'No URL found — add the destination URL.',
  'URL tanpa skema — diasumsikan http://.': 'URL without a scheme — assumed http://.',
  'mode Minify mendukung HTML, CSS, dan JavaScript; TypeScript belum didukung — pakai Beautify untuk TypeScript':
    'Minify mode supports HTML, CSS, and JavaScript; TypeScript is not supported yet — use Beautify for TypeScript',
  'Kode kosong — tempel kode dulu.': 'Empty code — paste some code first.',
  'Input melebihi batas 25 MB.': 'Input exceeds the 25 MB limit.',
  // openapi-validator / regex RE2 (Part 3 chunk C).
  'dokumen OpenAPI kosong': 'empty OpenAPI document',
  'dokumen memakai $ref yang tidak bisa diselesaikan tanpa mengambil file/URL eksternal':
    'the document uses a $ref that cannot be resolved without fetching an external file/URL',
  'bagian info wajib ada di Swagger 2.0': 'the info section is required in Swagger 2.0',
  'info.title wajib ada di Swagger 2.0': 'info.title is required in Swagger 2.0',
  'info.version wajib ada di Swagger 2.0': 'info.version is required in Swagger 2.0',
  'aksi dev-openapi tidak dikenal: ': 'unknown dev-openapi action: ',
  'Pola regex kosong — tulis pola dulu.': 'Empty regex pattern — write a pattern first.',
};

const PATTERNS: [RegExp, string][] = [
  [/^Nama elemen root tidak valid: (.+)$/, 'Invalid root element name: $1'],
  [/^Nama elemen tidak valid: (.+)$/, 'Invalid element name: $1'],
  [/^Nama atribut tidak valid: (.+)$/, 'Invalid attribute name: $1'],
  [/^Atribut (.+) harus bernilai skalar\.$/, 'Attribute $1 must have a scalar value.'],
  [/^Kueri JSONPath tidak valid: /, 'Invalid JSONPath query: '],
  [/^gagal menulis YAML: /, 'failed to write YAML: '],
  [/^gagal menulis JSON: /, 'failed to write JSON: '],
  [/^gagal menulis TOML: /, 'failed to write TOML: '],
  [/^nilai (.+) di (.+) tidak bisa diwakili JSON \(NaN\/Inf tidak valid di JSON\)$/,
    'value $1 at $2 cannot be represented in JSON (NaN/Inf are invalid in JSON)'],
  [/^nilai (.+) tidak valid di JSON$/, 'value $1 is invalid in JSON'],
  [/^nilai null di (.+) tidak bisa diwakili TOML \(TOML tidak mengenal null\)$/,
    'null value at $1 cannot be represented in TOML (TOML has no null)'],
  [/^skema memakai \$ref eksternal (.+) yang tidak diambil \(zero-upload\)$/,
    'the schema uses an external $ref $1 that is not fetched (zero-upload)'],
  [/^\$ref eksternal tidak didukung: /, 'external $ref not supported: '],
  [/^skema tidak bisa didaftarkan: /, 'schema could not be registered: '],
  [/^skema tidak bisa dikompilasi: /, 'schema could not be compiled: '],
  [/^data tidak valid menurut skema \((\d+) kesalahan\)$/,
    'data is not valid against the schema ($1 errors)'],
  [/^(skema|data) terlalu dalam \(melebihi (\d+) level\)$/,
    '$1 is nested too deeply (over $2 levels)'],
  [/^Header kosong diabaikan: (.+)$/, 'Empty header ignored: $1'],
  [/^Header (.+) dihapus \("Nama;"\) — tidak diteruskan ke codegen\.$/,
    'Header $1 removed ("Name;") — not passed to codegen.'],
  [/^Header tanpa titik dua diabaikan: (.+)$/, 'Header without a colon ignored: $1'],
  [/^Form tanpa '=' diabaikan: (.+)$/, "Form field without '=' ignored: $1"],
  [/^Argumen posisi tambahan diabaikan: (.+)$/, 'Extra positional argument ignored: $1'],
  [/^Flag (--\S+) membutuhkan nilai\.$/, 'Flag $1 needs a value.'],
  [/^Flag (-\S) membutuhkan nilai\.$/, 'Flag $1 needs a value.'],
  [/^Flag (--\S+) tidak didukung — diabaikan\.$/, 'Flag $1 is not supported — ignored.'],
  [/^Flag (-\S) tidak didukung — diabaikan\.$/, 'Flag $1 is not supported — ignored.'],
  [/^Timeout \((--\S+)\) tidak diterjemahkan ke codegen — atur manual bila perlu\.$/,
    'Timeout ($1) is not translated to codegen — set it manually if needed.'],
  [/^Timeout \(-m\) tidak diterjemahkan ke codegen — atur manual bila perlu\.$/,
    'Timeout (-m) is not translated to codegen — set it manually if needed.'],
  [/^kode tidak bisa di-minify: /, 'code could not be minified: '],
  [/^Kode tidak bisa dirapikan: /, 'Code could not be beautified: '],
  [/^Bahasa tidak dikenal: (.+)\.$/, 'Unknown language: $1.'],
  [/^\$ref (.+) (.+) tidak diambil — validasi hanya mencakup isi dokumen ini \(zero-upload\)$/,
    '$ref $1 $2 is not fetched — validation only covers this document\'s contents (zero-upload)'],
  [/^dokumen tidak bisa dibaca: /, 'the document cannot be read: '],
  [/^dokumen tidak valid \((\d+) kesalahan\)$/, 'invalid document ($1 errors)'],
  [/^model dokumen tidak bisa dibangun \((\d+) masalah\)$/,
    'the document model cannot be built ($1 problems)'],
  [/^Pola regex tidak valid: /, 'Invalid regex pattern: '],
];

export function translateEngineMessage(msg: string): string {
  if (EXACT[msg]) return EXACT[msg];
  for (const [re, rep] of PATTERNS) {
    if (re.test(msg)) {
      // 'skema'/'data' pada pola kedalaman: skema -> schema.
      return msg.replace(re, rep).replace(/^skema /, 'schema ');
    }
  }
  return msg;
}

// Terjemahkan message + diagnostics respons engine untuk locale en;
// locale lain (termasuk id) dikembalikan apa adanya.
export function localizeEngineResponse(
  res: DevJobResponse,
  locale: unknown,
): DevJobResponse {
  if (locale !== 'en') return res;
  const diagnostics = res.diagnostics?.map((d) => ({
    ...d,
    message: translateEngineMessage(d.message),
  }));
  if (res.ok) return diagnostics ? { ...res, diagnostics } : res;
  return { ...res, message: translateEngineMessage(res.message), diagnostics };
}
