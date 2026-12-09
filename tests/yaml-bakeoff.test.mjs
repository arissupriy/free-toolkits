// Tes bake-off parser YAML #122 (delta 08-08, menutup U5).
// Keputusan diambil oleh fixture yang SAMA ke kedua kandidat
// (scripts/bakeoff-yaml.mjs; hasil mentah di
// tests/fixtures/yaml-bakeoff/results.json):
//   yaml 2.9.1 (ISC)  : 33/33 kriteria kesetiaan Compose
//   js-yaml 5.5.1     : 27/33 — GAGAL seluruh kriteria merge key
//                       (load tidak pernah menyelesaikan `<<`) dan
//                       fixture tags (error tag kustom menggugurkan
//                       satu dokumen termasuk !!str/!!int).
// Aturan delta 08-08: yang lulus fixture menang tanpa memandang
// ukuran → yaml menang; js-yaml TIDAK BOLEH tersisa di pohon
// dependensi. Tes ini mengunci ketiganya: putusan tercatat, pin
// pemenang, ketiadaan yang kalah, dan corpus dilalui pemenang.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as yamlParse, parseAllDocuments } from 'yaml';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FIX = path.join(root, 'tests', 'fixtures', 'yaml-bakeoff');
const fixture = (name) => readFileSync(path.join(FIX, name), 'utf8');
const results = JSON.parse(readFileSync(path.join(FIX, 'results.json'), 'utf8'));

describe('yaml-bakeoff (#122) — putusan & pin', () => {
  it('putusan tercatat: yaml menang 33/33 vs js-yaml 27/33', () => {
    assert.equal(results.verdict.winner, 'yaml');
    assert.equal(results.totals.yaml.pass, 33);
    assert.equal(results.totals.yaml.total, 33);
    assert.equal(results.totals['js-yaml'].pass, 27);
  });

  it('pemenang terpin exact 2.9.1 di package.json', () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.equal(pkg.dependencies.yaml, '2.9.1');
  });

  it('yang kalah (js-yaml) TIDAK ada di package.json maupun package-lock', () => {
    const pkgText = readFileSync(path.join(root, 'package.json'), 'utf8');
    const lockText = readFileSync(path.join(root, 'package-lock.json'), 'utf8');
    assert.ok(!pkgText.includes('js-yaml'));
    assert.ok(!lockText.includes('node_modules/js-yaml'));
  });
});

describe('yaml-bakeoff (#122) — corpus dilalui pemenang (yaml, merge:true)', () => {
  it('merge key diterapkan dan override lokal menang', () => {
    const doc = yamlParse(fixture('merge-keys.yaml'), { merge: true });
    assert.equal(doc.services.worker.restart, 'unless-stopped');
    assert.equal(doc.services.worker.logging.driver, 'json-file');
    assert.equal(doc.services.web.restart, 'no');
    assert.ok(!('<<' in doc.services.web));
  });

  it('anchors & aliases utuh', () => {
    const doc = yamlParse(fixture('anchors-aliases.yaml'), { merge: true });
    assert.equal(doc.development.adapter, 'postgresql');
    assert.equal(doc.copy_of_anchor, 'halo dunia');
    assert.deepEqual(doc.list_alias, ['80:80', '443:443']);
  });

  it('scalar ambigu setia Compose: no/on/yes string, port string, tanggal string', () => {
    const doc = yamlParse(fixture('ambiguous-scalars.yaml'), { merge: true });
    assert.equal(doc.restart_no, 'no');
    assert.equal(doc.restart_off, 'off');
    assert.equal(doc.env_on, 'on');
    assert.equal(doc.env_yes, 'yes');
    assert.equal(doc.sexagesimal_like, '1:30');
    assert.equal(doc.port_like, '8080:80');
    assert.equal(doc.date_like, '2024-01-01');
    assert.equal(doc.plain_true, true);
    assert.equal(doc.plain_number, 42);
  });

  it('tag !!str/!!int dihormati', () => {
    const doc = yamlParse(fixture('tags.yaml'), { merge: true });
    assert.equal(doc.forced_string, '123');
    assert.equal(doc.forced_int, 42);
  });

  it('kunci duplikat ditolak; multi-dokumen ditolak parser tunggal', () => {
    assert.throws(() => yamlParse(fixture('duplicate-keys.yaml'), { merge: true }), /unique|duplicat/i);
    assert.equal(parseAllDocuments(fixture('multi-doc.yaml')).length, 2);
    assert.throws(() => yamlParse(fixture('multi-doc.yaml'), { merge: true }), /multiple documents/i);
  });

  it('YAML tidak sah memberi error berposisi (baris & kolom)', () => {
    const docs = parseAllDocuments(fixture('invalid.yaml'));
    assert.ok(docs[0].errors.length > 0);
    const pos = docs[0].errors[0].linePos?.[0];
    assert.ok(pos && Number.isFinite(pos.line) && Number.isFinite(pos.col));
  });

  it('compose realistis: alias logging, ports string, depends_on hadir', () => {
    const doc = yamlParse(fixture('realistic-compose.yaml'), { merge: true });
    assert.equal(doc.services.web.logging.driver, 'json-file');
    assert.equal(doc.services.web.ports[0], '8080:80');
    assert.equal(doc.services.web.depends_on.db.condition, 'service_healthy');
    assert.ok(doc.volumes && doc.secrets);
  });
});
