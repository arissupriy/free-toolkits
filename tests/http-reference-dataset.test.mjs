// Tes dataset beku #118 (delta 08-09) — pola gerbang dataset ASVS:
// setiap entri dataset HARUS tertelusur ke berkas snapshot registry
// IANA yang di-vendor di scripts/data/iana-snapshot/ (kode + referensi
// + status cocok), label khusus persis, dan provenance (tanggal + hash)
// tercatat. Parser XML di sini ditulis independen dari skrip pembekuan
// agar menjadi cross-check nyata, bukan salinan logika yang sama.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const data = JSON.parse(readFileSync(path.join(root, 'src', 'data', 'http-reference.json'), 'utf8'));
const statusXmlBuf = readFileSync(path.join(root, 'scripts', 'data', 'iana-snapshot', 'http-status-codes.xml'));
const fieldsXmlBuf = readFileSync(path.join(root, 'scripts', 'data', 'iana-snapshot', 'http-fields.xml'));

function records(xml) {
  return [...xml.matchAll(/<record(?:\s[^>]*)?>([\s\S]*?)<\/record>/g)].map((m) => m[1]);
}
function tag(block, name) {
  const m = block.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? m[1].trim() : null;
}
function firstXref(block) {
  const m = block.match(/<xref\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/xref>)/);
  if (!m) return null;
  const attrs = {};
  for (const a of m[1].matchAll(/(\w+)="([^"]*)"/g)) attrs[a[1]] = a[2];
  return attrs;
}
function fmtRef(x) {
  if (!x) return '';
  if (x.type === 'rfc') return x.section ? `RFC ${x.data.replace(/^rfc/i, '')} §${x.section}` : `RFC ${x.data.replace(/^rfc/i, '')}`;
  return (x.data ?? '').trim();
}

const snapshotCodes = new Map();
for (const block of records(statusXmlBuf.toString('utf8'))) {
  const desc = tag(block, 'description');
  if (desc === 'Unassigned') continue;
  snapshotCodes.set(Number(tag(block, 'value')), { desc, ref: fmtRef(firstXref(block)) });
}
const snapshotFields = new Map();
for (const block of records(fieldsXmlBuf.toString('utf8'))) {
  snapshotFields.set(tag(block, 'value'), {
    status: tag(block, 'status').toLowerCase(),
    ref: fmtRef(firstXref(block)),
  });
}

describe('dataset http-reference (#118) — provenance', () => {
  it('meta mencatat 2 sumber IANA + tanggal ambil + hash yang cocok dengan berkas snapshot', () => {
    assert.equal(data.meta.sources.length, 2);
    const byId = Object.fromEntries(data.meta.sources.map((s) => [s.id, s]));
    assert.match(byId['status-codes'].url, /^https:\/\/www\.iana\.org\/assignments\/http-status-codes\//);
    assert.match(byId['field-names'].url, /^https:\/\/www\.iana\.org\/assignments\/http-fields\//);
    assert.equal(byId['status-codes'].sha256, createHash('sha256').update(statusXmlBuf).digest('hex'));
    assert.equal(byId['field-names'].sha256, createHash('sha256').update(fieldsXmlBuf).digest('hex'));
    assert.match(data.meta.retrieved, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(byId['status-codes'].registryUpdated, '2026-12-08');
    assert.equal(byId['field-names'].registryUpdated, '2026-11-02');
  });

  it('hitungan entri dihitung dari berkas snapshot, bukan diketik', () => {
    assert.equal(data.statusCodes.length, snapshotCodes.size);
    assert.equal(data.meta.statusEntries, snapshotCodes.size);
    assert.equal(data.fields.length, snapshotFields.size);
    assert.equal(data.meta.fieldEntries, snapshotFields.size);
    assert.equal(data.meta.curatedFields, data.fields.filter((f) => f.curated).length);
  });
});

describe('dataset http-reference (#118) — kode status tertelusur', () => {
  it('setiap entri: kode ada di snapshot dan referensinya cocok persis', () => {
    const seen = new Set();
    for (const e of data.statusCodes) {
      assert.ok(snapshotCodes.has(e.code), `kode ${e.code} tidak ada di snapshot`);
      assert.equal(e.reference, snapshotCodes.get(e.code).ref, `referensi ${e.code}`);
      assert.ok(!seen.has(e.code), `kode duplikat ${e.code}`);
      seen.add(e.code);
      assert.ok(e.summary.trim().length > 20, `ringkasan ${e.code}`);
      assert.ok(e.usage.trim().length > 10, `catatan ${e.code}`);
    }
    assert.equal(seen.size, snapshotCodes.size);
  });

  it('418 & 306 berlabel (Unused)/dicadangkan persis seperti registry (Jebakan 2)', () => {
    const e418 = data.statusCodes.find((e) => e.code === 418);
    assert.equal(e418.name, '(Unused)');
    assert.equal(e418.kind, 'unused');
    assert.equal(e418.reference, 'RFC 9110 §15.5.19');
    assert.match(e418.alias, /teapot/i);
    const e306 = data.statusCodes.find((e) => e.code === 306);
    assert.equal(e306.name, '(Unused)');
    assert.equal(e306.kind, 'unused');
    assert.equal(e306.reference, 'RFC 9110 §15.4.7');
    assert.doesNotMatch(e306.summary, /Switch Proxy adalah/);
  });

  it('103 adalah informasional nyata dari RFC 8297', () => {
    const e103 = data.statusCodes.find((e) => e.code === 103);
    assert.equal(e103.name, 'Early Hints');
    assert.equal(e103.reference, 'RFC 8297');
    assert.equal(e103.kind, 'standard');
  });

  it('104 mengikuti hasil cek ulang pembekuan: TEMPORARY yang DIPERPANJANG, bukan kode stabil', () => {
    const snap = snapshotCodes.get(104);
    assert.match(snap.desc, /TEMPORARY/);
    assert.match(snap.desc, /expires 2027-11-13/);
    const e104 = data.statusCodes.find((e) => e.code === 104);
    assert.equal(e104.kind, 'temporary');
    assert.equal(e104.name, 'Upload Resumption Supported');
    assert.equal(e104.reference, 'draft-ietf-httpbis-resumable-upload-05');
    assert.match(e104.registryNote, /extension registered 2026-12-08/);
    assert.match(data.meta.recheck104, /TIDAK kedaluwarsa/);
  });

  it('404 menunjuk RFC 9110 §15.5.5 (terverifikasi dari snapshot)', () => {
    assert.equal(data.statusCodes.find((e) => e.code === 404).reference, 'RFC 9110 §15.5.5');
  });

  it('himpunan cacheableByDefault tepat himpunan RFC 9111', () => {
    const got = data.statusCodes.filter((e) => e.cacheableByDefault).map((e) => e.code);
    assert.deepEqual(got, [200, 203, 204, 206, 300, 301, 308, 404, 405, 410, 414, 501]);
  });

  it('tidak ada kode vendor/CDN di namespace IANA (Jebakan 3)', () => {
    for (const vendor of [419, 420, 509, 520, 521, 522, 523, 524, 525, 526, 527, 530]) {
      assert.ok(!data.statusCodes.some((e) => e.code === vendor), `kode vendor ${vendor} bocor`);
    }
  });
});

describe('dataset http-reference (#118) — field tertelusur', () => {
  it('setiap field: nama + status + referensi cocok dengan snapshot', () => {
    for (const f of data.fields) {
      const snap = snapshotFields.get(f.name);
      assert.ok(snap, `field ${f.name} tidak ada di snapshot`);
      assert.equal(f.status, snap.status, `status ${f.name}`);
      assert.equal(f.reference, snap.ref, `referensi ${f.name}`);
    }
    assert.equal(data.fields.length, snapshotFields.size);
  });

  it('X-Forwarded-For TIDAK ada di registry (dan tidak diklaim terdaftar)', () => {
    assert.ok(!snapshotFields.has('X-Forwarded-For'));
    assert.ok(!data.fields.some((f) => f.name === 'X-Forwarded-For'));
    assert.ok(data.fields.some((f) => f.name === 'Forwarded'));
  });

  it('field terkurasi membawa arah + ringkasan + contoh + jebakan (kurasi U2 eksplisit)', () => {
    const curated = data.fields.filter((f) => f.curated);
    assert.equal(curated.length, 54);
    for (const f of curated) {
      assert.ok(['request', 'response', 'both'].includes(f.curated.direction), f.name);
      assert.ok(f.curated.summary.length > 20, f.name);
      assert.ok(f.curated.example.includes(':'), f.name);
      assert.ok(f.curated.pitfall.length > 10, f.name);
    }
    assert.match(data.meta.curationNote, /TIDAK mengklaim/);
  });
});
