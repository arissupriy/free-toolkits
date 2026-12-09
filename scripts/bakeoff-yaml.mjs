#!/usr/bin/env node
// Bake-off parser YAML #122 (delta 08-08, keputusan §7.2 konsep Kategori 8
// — menutup U5). Fixture Compose yang SAMA (tests/fixtures/yaml-bakeoff/)
// dijalankan ke `yaml` 2.9.1 (ISC) dan `js-yaml` 5.5.1 (MIT); setiap
// fixture dinilai dengan kriteria KESETIAAN COMPOSE (bukan sekadar
// "berhasil parse"): scalar yang Compose harapkan sebagai string harus
// tetap string (restart: no, environment on/off, ports "8080:80"),
// merge key/anchor harus diterapkan, kunci duplikat & multi-dokumen
// tidak boleh diterima diam-diam, error harus membawa posisi.
//
// TIE-BREAK (mengikat, delta 08-08): setara pada fixture → kandidat
// lebih kecil (js-yaml) menang; satu pihak gagal pada fixture yang
// dilalui pihak lain → yang lulus menang tanpa memandang ukuran.
//
// KONFIGURASI yang dinilai adalah konfigurasi yang akan dikirim #122:
// `yaml` dijalankan dengan { merge: true } (opsi terdokumentasi paket itu
// untuk merge key YAML — tanpa opsi ini `<<` tertinggal sebagai kunci
// literal). js-yaml 5.5.1 TIDAK memiliki opsi padanan: `load` tidak pernah
// menyelesaikan merge key (perilaku sejak js-yaml 4) — konsumen harus
// memproses `<<` manual di atasnya, yaitu semantik tulisan tangan.
//
// Keluaran: tests/fixtures/yaml-bakeoff/results.json + tabel manusia.
// Skrip ini adalah artefak keputusan — bukan bagian build.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as yamlParse } from 'yaml';
import { load as jsYamlLoad } from 'js-yaml';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FIX_DIR = path.join(root, 'tests', 'fixtures', 'yaml-bakeoff');

function describe(v) {
  if (v === null) return { type: 'null', value: null };
  if (v instanceof Date) return { type: 'date', value: v.toISOString() };
  if (Array.isArray(v)) return { type: 'array', value: v.map(describe) };
  if (typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) out[k] = describe(val);
    return { type: 'object', value: out };
  }
  return { type: typeof v, value: v };
}
const isStr = (d, s) => d && d.type === 'string' && d.value === s;
const isNum = (d, n) => d && d.type === 'number' && d.value === n;
const at = (obj, ...keys) => keys.reduce((o, k) => (o && o.type === 'object' ? o.value[k] : o && o.type === 'array' ? o.value[k] : undefined), obj);

// Setiap kriteria: (doc, err) -> true (setia) | false (tidak setia).
// doc adalah describe() dari dokumen pertama hasil parse; err adalah
// {message, line, column} | null.
const CRITERIA = {
  'anchors-aliases.yaml': [
    ['anchor mapping tergabung (development.adapter)', (d) => isStr(at(d, 'development', 'adapter'), 'postgresql')],
    ['nilai lokal menang atas anchor (database)', (d) => isStr(at(d, 'development', 'database'), 'dev_db')],
    ['alias scalar utuh', (d) => isStr(at(d, 'copy_of_anchor'), 'halo dunia')],
    ['alias sequence utuh & ports tetap string', (d) => { const l = at(d, 'list_alias'); return l && l.type === 'array' && isStr(l.value[0], '80:80') && isStr(l.value[1], '443:443'); }],
  ],
  'merge-keys.yaml': [
    ['merge key diterapkan (worker.restart dari anchor)', (d) => isStr(at(d, 'services', 'worker', 'restart'), 'unless-stopped')],
    ['override lokal menang (web.restart)', (d) => isStr(at(d, 'services', 'web', 'restart'), 'no')],
    ['merge key bersarang diterapkan (worker.logging.driver)', (d) => isStr(at(d, 'services', 'worker', 'logging', 'driver'), 'json-file')],
    ['kunci << tidak bocor sebagai kunci literal', (d) => { const w = at(d, 'services', 'web'); return w && !('<<' in w.value); }],
  ],
  'ambiguous-scalars.yaml': [
    ['restart: no -> string "no" (bukan boolean false)', (d) => isStr(at(d, 'restart_no'), 'no')],
    ['restart: off -> string "off"', (d) => isStr(at(d, 'restart_off'), 'off')],
    ['environment on -> string "on"', (d) => isStr(at(d, 'env_on'), 'on')],
    ['environment yes -> string "yes"', (d) => isStr(at(d, 'env_yes'), 'yes')],
    ['sexagesimal-like 1:30 -> string (bukan 90)', (d) => isStr(at(d, 'sexagesimal_like'), '1:30')],
    ['port-like 8080:80 -> string utuh', (d) => isStr(at(d, 'port_like'), '8080:80')],
    ['date-like 2024-01-01 -> string (bukan Date)', (d) => isStr(at(d, 'date_like'), '2024-01-01')],
    ['null ~ -> null', (d) => at(d, 'null_tilde')?.type === 'null'],
    ['true -> boolean true', (d) => at(d, 'plain_true')?.type === 'boolean' && at(d, 'plain_true').value === true],
    ['42 -> number 42', (d) => isNum(at(d, 'plain_number'), 42)],
    ['"no" terkutip -> string "no"', (d) => isStr(at(d, 'quoted_no'), 'no')],
  ],
  'tags.yaml': [
    ['!!str 123 -> string "123"', (d) => isStr(at(d, 'forced_string'), '123')],
    ['!!int "42" -> number 42', (d) => isNum(at(d, 'forced_int'), 42)],
    ['tag kustom: error eksplisit ATAU nilai terpreservasi', (d, e) => e !== null || isStr(at(d, 'custom_tagged'), 'enabled')],
  ],
  'multi-doc.yaml': [
    ['multi-dokumen: error eksplisit ATAU hanya dokumen pertama', (d, e) => e !== null || (at(d, 'services', 'web') !== undefined && at(d, 'services', 'db') === undefined)],
  ],
  'duplicate-keys.yaml': [
    ['kunci duplikat DITOLAK dengan error', (d, e) => e !== null],
  ],
  'deep-nesting.yaml': [
    ['sarang 10 lapis terurai (level10)', (d) => isStr(at(d, 'level1', 'level2', 'level3', 'level4', 'level5', 'level6', 'level7', 'level8', 'level9', 'level10'), 'nilai-dalam')],
    ['sequence bersarang utuh', (d) => { const l = at(d, 'level1', 'level2', 'level3', 'level4', 'level5', 'level6', 'level7', 'level8', 'level9', 'daftar'); return l && l.type === 'array' && isStr(l.value[0], 'satu') && l.value[1].type === 'array'; }],
  ],
  'invalid.yaml': [
    ['error membawa baris DAN kolom', (d, e) => e !== null && Number.isFinite(e.line) && Number.isFinite(e.column)],
  ],
  'realistic-compose.yaml': [
    ['parse berhasil tanpa error', (d, e) => e === null && d !== null],
    ['alias logging diterapkan (web.logging.driver)', (d) => isStr(at(d, 'services', 'web', 'logging', 'driver'), 'json-file')],
    ['ports tetap string "8080:80"', (d) => { const p = at(d, 'services', 'web', 'ports'); return p && isStr(p.value[0], '8080:80'); }],
    ['healthcheck test array utuh', (d) => { const t = at(d, 'services', 'web', 'healthcheck', 'test'); return t && t.type === 'array' && isStr(t.value[0], 'CMD'); }],
    ['top-level volumes & secrets hadir sebagai kunci', (d) => at(d, 'volumes') !== undefined && at(d, 'secrets') !== undefined],
    ['depends_on hadir (untuk dilaporkan, bukan hilang)', (d) => at(d, 'services', 'web', 'depends_on', 'db', 'condition') !== undefined],
  ],
};

function runYaml(text) {
  try {
    return { doc: describe(yamlParse(text, { merge: true })), err: null };
  } catch (e) {
    const pos = e.linePos?.[0];
    return { doc: null, err: { message: String(e.message || e).split('\n')[0], line: pos?.line ?? null, column: pos?.col ?? null } };
  }
}
function runJsYaml(text) {
  try {
    return { doc: describe(jsYamlLoad(text)), err: null };
  } catch (e) {
    return { doc: null, err: { message: String(e.message || e).split('\n')[0], line: e.mark?.line != null ? e.mark.line + 1 : null, column: e.mark?.column != null ? e.mark.column + 1 : null } };
  }
}

const files = readdirSync(FIX_DIR).filter((f) => f.endsWith('.yaml')).sort();
const results = { generatedAt: new Date().toISOString(), parsers: { yaml: '2.9.1', 'js-yaml': '5.5.1' }, config: { yaml: 'parse(text, { merge: true })', 'js-yaml': 'load(text) — tanpa opsi merge (tidak tersedia)' }, fixtures: {}, totals: { yaml: { pass: 0, total: 0 }, 'js-yaml': { pass: 0, total: 0 } } };

for (const file of files) {
  const text = readFileSync(path.join(FIX_DIR, file), 'utf8');
  const runs = { yaml: runYaml(text), 'js-yaml': runJsYaml(text) };
  const checks = [];
  for (const [label, fn] of CRITERIA[file] || []) {
    const row = { label };
    for (const name of ['yaml', 'js-yaml']) {
      let ok = false;
      try { ok = fn(runs[name].doc, runs[name].err) === true; } catch { ok = false; }
      row[name] = ok;
      results.totals[name].total += 1;
      if (ok) results.totals[name].pass += 1;
    }
    checks.push(row);
  }
  results.fixtures[file] = {
    checks,
    errors: { yaml: runs.yaml.err, 'js-yaml': runs['js-yaml'].err },
    scalarDump: file === 'ambiguous-scalars.yaml'
      ? Object.fromEntries(['yaml', 'js-yaml'].map((n) => [n, runs[n].doc ? Object.fromEntries(Object.entries(runs[n].doc.value).map(([k, v]) => [k, `${v.type}:${JSON.stringify(v.value)}`])) : null]))
      : undefined,
  };
}

const y = results.totals.yaml, j = results.totals['js-yaml'];
let winner, rationale;
if (y.pass !== j.pass) {
  winner = y.pass > j.pass ? 'yaml' : 'js-yaml';
  rationale = `${winner} lulus ${Math.max(y.pass, j.pass)}/${y.total} kriteria kesetiaan Compose vs ${Math.min(y.pass, j.pass)}/${y.total} — yang lulus menang tanpa memandang ukuran (delta 08-08).`;
} else {
  winner = 'js-yaml';
  rationale = `Setara pada fixture (${y.pass}/${y.total}) — tie-break delta 08-08: kandidat lebih kecil (js-yaml, 12.621 B Brotli vs 27.483 B) menang.`;
}
results.verdict = { winner, rationale, totals: results.totals };

writeFileSync(path.join(FIX_DIR, 'results.json'), JSON.stringify(results, null, 2) + '\n');
console.log(`yaml 2.9.1   : ${y.pass}/${y.total} kriteria setia`);
console.log(`js-yaml 5.5.1: ${j.pass}/${j.total} kriteria setia`);
for (const [file, f] of Object.entries(results.fixtures)) {
  for (const c of f.checks) if (c.yaml !== c['js-yaml']) console.log(`  BEDA ${file} — "${c.label}": yaml=${c.yaml} js-yaml=${c['js-yaml']}`);
}
console.log(`VERDICT: ${winner} — ${rationale}`);
