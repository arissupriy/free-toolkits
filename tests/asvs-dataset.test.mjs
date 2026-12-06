import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const data = JSON.parse(readFileSync(path.join(root, 'src', 'data', 'asvs-5.0.0.json'), 'utf8'));

// Dataset ASVS 5.0.0 (#168) — gerbang mengikat Delta 12-07: impor HARUS
// menghasilkan TEPAT 345 item, 17 bab (V1–V17), tanpa duplikat, dengan
// atribusi CC BY-SA 4.0. Bila tes ini gagal, dataset tidak boleh dipakai.
describe('asvs dataset 5.0.0 (#168)', () => {
  const items = data.chapters.flatMap((c) => c.sections.flatMap((s) => s.items));

  it('tepat 345 item', () => {
    assert.equal(items.length, 345);
    assert.equal(data.itemCount, 345);
  });

  it('tepat 17 bab V1–V17', () => {
    assert.equal(data.chapters.length, 17);
    assert.deepEqual(data.chapters.map((c) => c.id), [
      'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9', 'V10',
      'V11', 'V12', 'V13', 'V14', 'V15', 'V16', 'V17',
    ]);
  });

  it('345 req_id berbeda, format Vbab.seksi.item', () => {
    const ids = items.map((i) => i.id);
    assert.equal(new Set(ids).size, 345);
    for (const id of ids) assert.match(id, /^V\d+\.\d+\.\d+$/);
  });

  it('ID tampil format huruf kecil v (v5.0.0-1.2.5)', () => {
    for (const i of items) {
      assert.equal(i.displayId, `v5.0.0-${i.id.slice(1)}`);
      assert.match(i.displayId, /^v5\.0\.0-\d+\.\d+\.\d+$/);
    }
  });

  it('level hanya 1/2/3 dan terdistribusi (L1=70, L2=183, L3=92)', () => {
    const counts = { 1: 0, 2: 0, 3: 0 };
    for (const i of items) {
      assert.ok([1, 2, 3].includes(i.level), `level tidak valid: ${i.id}`);
      counts[i.level]++;
    }
    assert.deepEqual(counts, { 1: 70, 2: 183, 3: 92 });
  });

  it('setiap item punya deskripsi tak kosong; tiap bab punya nama', () => {
    for (const i of items) assert.ok(i.description.trim().length > 10, i.id);
    for (const c of data.chapters) assert.ok(c.name.trim().length > 0, c.id);
  });

  it('atribusi CC BY-SA 4.0 + sumber resmi tercatat', () => {
    assert.equal(data.version, '5.0.0');
    assert.equal(data.license, 'CC BY-SA 4.0');
    assert.equal(data.attribution, 'Based on OWASP ASVS 5.0.0 (CC BY-SA 4.0)');
    assert.match(data.source, /^https:\/\/github\.com\/OWASP\/ASVS\/raw\/v5\.0\.0\//);
  });
});
