// Tes Node untuk search.wasm (TinyGo, konsep §5): memuat modul lewat glue
// TinyGo resmi dan memanggil kontrak bridge standar globalThis.wasmRun
// (input = kueri UTF-8, optionsJson = {"limit":N}).
// Jalankan: node tests/search-engine.test.mjs  (setelah npm run build:wasm)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { brotliCompressSync } from 'node:zlib';
const require = createRequire(import.meta.url);
const root = new URL('..', import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(root + 'src/generated/wasm-manifest.json', 'utf8'));

let glueSeq = 0;
async function loadSearch() {
  const tmp = `/tmp/glue-search-${process.pid}-${glueSeq++}.cjs`;
  writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
  delete require.cache[tmp];
  require(tmp);
  const Go = globalThis.Go;
  if (!Go) throw new Error('glue TinyGo tidak memasang global Go');
  const go = new Go();
  const file = root + 'public/wasm/' + manifest['search'];
  const bytes = readFileSync(file);
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++) await new Promise((r) => setTimeout(r, 10));
  if (typeof globalThis.wasmRun !== 'function') throw new Error('wasmRun tidak terdaftar oleh search.wasm');
  return { file, bytes };
}

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  ok', name); } else { fail++; console.log('  FAIL', name, extra); }
}

const { file, bytes } = await loadSearch();
const enc = new TextEncoder();
const dec = new TextDecoder();
function search(q, limit = 12) {
  const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit }));
  if (!res.ok) throw new Error('search error: ' + res.error);
  return JSON.parse(dec.decode(res.data));
}

{
  const r = search('json');
  check('json -> top json-format', r.hits[0]?.id === 'json-format', JSON.stringify(r.hits.slice(0, 3)));
  check('ms adalah angka >= 0', typeof r.ms === 'number' && r.ms >= 0, String(r.ms));
  check('hits membawa id + score', r.hits.every((h) => typeof h.id === 'string' && typeof h.score === 'number'));
}
{
  const r = search('kompers foto');
  check('kompers foto (typo) -> top kompres-target-kb (KAR-2: judul memuat Kompres Foto)', r.hits[0]?.id === 'kompres-target-kb', JSON.stringify(r.hits.slice(0, 3)));
}
{
  const r = search('hapus metadata');
  check('hapus metadata -> top exif-stripper', r.hits[0]?.id === 'exif-stripper', JSON.stringify(r.hits.slice(0, 3)));
}
{
  const r = search('sha');
  check('sha -> top sha256-hash', r.hits[0]?.id === 'sha256-hash', JSON.stringify(r.hits.slice(0, 3)));
}
{
  // Dulu "gabung pdf" dipakai sebagai kueri tanpa hit kuat (tool-nya belum
  // ada). Sejak Kategori 2 merge-pdf hit teratas; sejak KAR-5
  // gabung-berkas-lamaran seri skor persis (judul memuat "Gabung",
  // keyword memuat "pdf") dan menang tie-break alfabet — keduanya
  // harus tetap dua teratas berkalimat pembeda + tautan silang.
  const r = search('gabung pdf');
  check('gabung pdf -> tanpa crash', Array.isArray(r.hits));
  check('gabung pdf -> gabung-berkas-lamaran + merge-pdf seri dua teratas (kuat)',
    r.hits[0]?.id === 'gabung-berkas-lamaran' && r.hits[1]?.id === 'merge-pdf'
    && r.hits[0].score === r.hits[1].score && r.hits[0].score >= 40,
    JSON.stringify(r.hits.slice(0, 3)));
  // Dulu "gabung video" adalah kontrol negatif (tool-nya belum ada).
  // Sejak Wave B audio-joiner-silence ada di kategori "Audio, Video &
  // Media Lokal": token "gabung" cocok keyword (60) dan "video" cocok
  // kategori (35) sesuai bobot konsep §5C.2, jadi ia satu-satunya hit
  // dengan skor 95.5 — jauh di bawah hit sejati "gabung audio" (250.5)
  // dan di bawah satu token judul persis (120). Itu perilaku terdesain,
  // bukan regresi; kontrol negatif pindah ke kueri yang tool-nya memang
  // belum ada.
  const gv = search('gabung video');
  check('gabung video -> audio-joiner-silence satu-satunya hit, skor lemah (<120)',
    gv.hits.length === 1 && gv.hits[0].id === 'audio-joiner-silence' && gv.hits[0].score < 120,
    JSON.stringify(gv.hits.slice(0, 3)));
  const none = search('rakit video');
  check('rakit video -> tidak ada hit kuat', none.hits.length === 0 || none.hits[0].score < 40, JSON.stringify(none.hits.slice(0, 3)));
}
{
  const r = search('kompres gambar');
  check('AND positif: kompres gambar -> top image-compressor', r.hits[0]?.id === 'image-compressor', JSON.stringify(r.hits.slice(0, 3)));
  const neg = search('kompres json');
  check('AND negatif: kompres json -> kosong', neg.hits.length === 0, JSON.stringify(neg.hits.slice(0, 3)));
}
{
  const r = search('kompres', 2);
  check('limit dihormati', r.hits.length <= 2, String(r.hits.length));
  const empty = search('   ');
  check('kueri kosong -> hits kosong', empty.hits.length === 0);
}

const brotli = brotliCompressSync(bytes).length;
console.log(`search.wasm: ${(bytes.length / 1024).toFixed(1)} KB mentah, ~${(brotli / 1024).toFixed(1)} KB Brotli (${file})`);
check('ukuran Brotli <= 250 KB', brotli <= 250 * 1024, `${(brotli / 1024).toFixed(1)} KB`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
