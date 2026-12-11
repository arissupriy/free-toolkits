// RETRO-12: vektor CVSS identik chip vs select, filter HAR/SBOM/lockfile,
// pipa/vonis/sorot SAML, redaksi snippet (R-06).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyChip, cvssGauge, CVSS_BANDS,
  harFacets, harFilterEntries, harFindingsForEntry, HAR_FILTER_EMPTY,
  sbomFlags, sbomFilter, sbomDupKeys,
  lockIssues, lockFilter, lockDupNames, lockFindingsFor,
  samlPipeline, samlVerdicts, samlLiveProbe, samlFindingLine, maskSamlSnippet,
} from '../src/lib/sec-pipeline/retro12-model.ts';
import {
  metricsFor, buildVector, parseVectorToValues,
  CVSS40_DEFAULT_VECTOR, CVSS31_DEFAULT_VECTOR,
} from '../src/lib/sec-pipeline/cvss-metrics.ts';

describe('CVSS chip picker: vektor identik sebelum/sesudah', () => {
  for (const [version, def] of [['40', CVSS40_DEFAULT_VECTOR], ['31', CVSS31_DEFAULT_VECTOR]]) {
    it(`v${version}: setiap opsi setiap metrik — chip == select lama`, () => {
      const base = parseVectorToValues(version, def);
      assert.equal(buildVector(version, base), def);
      for (const m of metricsFor(version)) {
        for (const opt of m.options) {
          // Jalur lama: select change -> values[abbr] = select.value.
          const viaSelect = { ...base, [m.abbr]: opt.value };
          // Jalur baru: ketuk chip -> applyChip.
          const viaChip = applyChip(base, m.abbr, opt.value);
          assert.equal(buildVector(version, viaChip), buildVector(version, viaSelect),
            `${m.abbr}:${opt.value}`);
          // Bolak-balik: vektor hasil chip terurai kembali ke nilai sama.
          const back = parseVectorToValues(version, buildVector(version, viaChip));
          if (!m.required && opt.value === 'X') assert.equal(back[m.abbr], 'X');
          else assert.equal(back[m.abbr], opt.value);
        }
      }
    });
    it(`v${version}: urutan ketuk acak tidak mengubah vektor akhir`, () => {
      const target = {};
      for (const m of metricsFor(version)) target[m.abbr] = m.options[m.options.length - 1].value;
      let a = parseVectorToValues(version, def);
      for (const m of metricsFor(version)) a = applyChip(a, m.abbr, target[m.abbr]);
      let b = parseVectorToValues(version, def);
      for (const m of [...metricsFor(version)].reverse()) b = applyChip(b, m.abbr, target[m.abbr]);
      assert.equal(buildVector(version, a), buildVector(version, b));
    });
  }
  it('gauge: jepit 0–10, pita resmi berurutan', () => {
    assert.equal(cvssGauge(0).pct, 0);
    assert.equal(cvssGauge(10).pct, 100);
    assert.equal(cvssGauge(7.5).frac, 0.75);
    assert.equal(cvssGauge(99).pct, 100);
    assert.equal(cvssGauge(NaN).pct, 0);
    assert.deepEqual(CVSS_BANDS.map((x) => x.rating), ['NONE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']);
  });
});

const HAR = [
  { index: 1, method: 'GET', url: 'https://api.contoh.com/a?token=•••', host: 'api.contoh.com', status: 200, size: 10, timeMs: 5 },
  { index: 2, method: 'POST', url: 'http://api.contoh.com/login', host: 'api.contoh.com', status: 401, size: 10, timeMs: 5 },
  { index: 3, method: 'GET', url: 'https://cdn.pihak3.net/x.js', host: 'cdn.pihak3.net', status: 304, size: 10, timeMs: 5 },
  { index: 4, method: 'DELETE', url: 'https://api.contoh.com/b', host: 'api.contoh.com', status: 500, size: 10, timeMs: 5 },
];
const F = (id, field) => ({ id, title: id, severity: 'high', location: field ? { field } : undefined, description: '', remediation: '' });

describe('HAR filter', () => {
  it('faset metode/kelas/pihak/HTTP terhitung dari entri', () => {
    const f = harFacets(HAR, 'api.contoh.com');
    assert.deepEqual(f.methods[0], ['GET', 2]);
    assert.deepEqual(f.classes, [['2xx', 1], ['3xx', 1], ['4xx', 1], ['5xx', 1]]);
    assert.equal(f.first, 3); assert.equal(f.third, 1); assert.equal(f.http, 1);
  });
  it('filter gabungan menyaring tepat, kosong = semua', () => {
    assert.equal(harFilterEntries(HAR, HAR_FILTER_EMPTY, 'api.contoh.com').length, 4);
    assert.deepEqual(harFilterEntries(HAR, { ...HAR_FILTER_EMPTY, method: 'GET', party: 'ketiga' }, 'api.contoh.com').map((e) => e.index), [3]);
    assert.deepEqual(harFilterEntries(HAR, { ...HAR_FILTER_EMPTY, httpOnly: true }, 'api.contoh.com').map((e) => e.index), [2]);
    assert.deepEqual(harFilterEntries(HAR, { ...HAR_FILTER_EMPTY, statusClass: '4xx' }, 'api.contoh.com').map((e) => e.index), [2]);
  });
  it('temuan per entri: "entri #N" + cookie, tanpa membuka mask', () => {
    const findings = [F('A', 'entri #2'), F('B', 'entri #2 · cookie sid'), F('C', 'entri #20'), F('D')];
    assert.deepEqual(harFindingsForEntry(findings, 2).map((x) => x.id), ['A', 'B']);
    assert.deepEqual(harFindingsForEntry(findings, 20).map((x) => x.id), ['C']);
  });
});

const SBOM = [
  { name: 'lodash', version: '4.17.21', licenses: 'MIT', hashes: ['SHA-256:abc'], purl: 'pkg:npm/lodash@4.17.21' },
  { name: 'gpl-lib', version: '1.0', licenses: 'GPL-3.0-only', hashes: ['MD5:abc'], purl: '' },
  { name: 'vue', version: '3.4.0', licenses: '', hashes: [], purl: 'pkg:npm/vue@3.4.0' },
  { name: 'vue', version: '3.4.0', licenses: 'MIT', hashes: ['SHA-1:abc'], purl: '' },
];
const SBOM_FINDINGS = [F('SBOM-COPYLEFT', 'gpl-lib@1.0'), F('SBOM-WEAK-HASH', 'gpl-lib@1.0')];

describe('SBOM filter/cari/bendera', () => {
  it('bendera: copyleft dari temuan engine, sisanya metadata', () => {
    const dups = sbomDupKeys(SBOM);
    assert.deepEqual(sbomFlags(SBOM[0], SBOM_FINDINGS, dups), []);
    assert.ok(sbomFlags(SBOM[1], SBOM_FINDINGS, dups).includes('copyleft'));
    assert.ok(sbomFlags(SBOM[1], SBOM_FINDINGS, dups).includes('hash-lemah'));
    assert.ok(sbomFlags(SBOM[2], SBOM_FINDINGS, dups).includes('tanpa-lisensi'));
    assert.ok(sbomFlags(SBOM[2], SBOM_FINDINGS, dups).includes('tanpa-hash'));
    assert.ok(sbomFlags(SBOM[2], SBOM_FINDINGS, dups).includes('duplikat'));
    // Tanpa temuan copyleft, GPL tidak ditebak sendiri oleh presentasi.
    assert.ok(!sbomFlags(SBOM[1], [], dups).includes('copyleft'));
  });
  it('cari + chip lisensi + chip bendera', () => {
    assert.equal(sbomFilter(SBOM, { query: 'vue', license: '', flag: '' }, SBOM_FINDINGS).length, 2);
    assert.equal(sbomFilter(SBOM, { query: '', license: 'MIT', flag: '' }, SBOM_FINDINGS).length, 2);
    assert.equal(sbomFilter(SBOM, { query: '', license: '__none__', flag: '' }, SBOM_FINDINGS).length, 1);
    assert.equal(sbomFilter(SBOM, { query: '', license: '', flag: 'copyleft' }, SBOM_FINDINGS).length, 1);
    assert.equal(sbomFilter(SBOM, { query: 'lodash', license: 'GPL-3.0-only', flag: '' }, SBOM_FINDINGS).length, 0);
  });
});

const LOCK = [
  { name: 'lodash', version: '4.17.21', resolved: 'https://registry.npmjs.org/lodash/-/lodash.tgz', integrity: 'sha512-x', dev: false },
  { name: 'left-pad', version: '1.3.0', resolved: 'http://registry.internal.example.com/left-pad.tgz', integrity: '', dev: false },
  { name: 'vue', version: '3.4.0', resolved: 'https://registry.npmjs.org/vue/-/vue.tgz', integrity: 'sha512-y', dev: false },
  { name: 'vue', version: '2.7.0', resolved: 'https://registry.npmjs.org/vue/-/vue.tgz', integrity: 'sha512-z', dev: false },
  { name: 'devtool', version: '1.0', resolved: 'https://registry.npmjs.org/devtool.tgz', integrity: '', dev: true },
  { name: 'gitdep', version: '0.1', resolved: 'git+https://github.com/x/y.git', integrity: 'sha512-g', dev: false },
];

describe('Lockfile isu/filter', () => {
  it('isu per paket cermin aturan engine (dev tanpa integrity bukan isu)', () => {
    const dups = lockDupNames(LOCK);
    assert.deepEqual(lockIssues(LOCK[0], dups), []);
    assert.deepEqual(lockIssues(LOCK[1], dups), ['http', 'registri', 'tanpa-integrity']);
    assert.deepEqual(lockIssues(LOCK[2], dups), ['duplikat']);
    assert.deepEqual(lockIssues(LOCK[4], dups), []);
    assert.deepEqual(lockIssues(LOCK[5], dups), ['git-tanpa-sha']);
  });
  it('chip filter + temuan terkait paket', () => {
    assert.equal(lockFilter(LOCK, '').length, 6);
    assert.deepEqual(lockFilter(LOCK, 'duplikat').map((p) => p.version), ['3.4.0', '2.7.0']);
    assert.equal(lockFilter(LOCK, 'http').length, 1);
    const findings = [F('LOCK-DUP-VERSION', 'vue'), F('LOCK-HTTP-URL', 'left-pad@1.3.0'), F('X', 'lodash@4.17.21')];
    assert.deepEqual(lockFindingsFor(findings, LOCK[2]).map((x) => x.id), ['LOCK-DUP-VERSION']);
    assert.deepEqual(lockFindingsFor(findings, LOCK[1]).map((x) => x.id), ['LOCK-HTTP-URL']);
  });
});

const SAML_META = {
  encoding: 'xml', issuer: 'https://idp.contoh.dev', statusCode: 'urn:oasis:names:tc:SAML:2.0:status:Success',
  hasSignature: true, sigMethod: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
  digestMethod: 'http://www.w3.org/2001/04/xmlenc#sha256',
  notBefore: '2026-12-06T08:55:00Z', notOnOrAfter: '2026-12-06T09:05:00Z',
  audience: 'https://sp.contoh.dev', encrypted: false,
};
const PRETTY = [
  '<Response>', '  <Issuer>https://idp.contoh.dev</Issuer>',
  '  <Assertion>', '    <Signature>', '      <SignatureMethod Algorithm="rsa-sha1">',
  '      <DigestMethod Algorithm="sha1">', '    </Signature>',
  '    <NameID Format="persistent">user-rahasia-123</NameID>',
  '    <Conditions NotBefore="x">', '      <Audience>https://sp.contoh.dev</Audience>',
  '    <AttributeValue>user@contoh.dev</AttributeValue>', '</Response>',
].join('\n');

describe('SAML pipa/vonis/sorot/redaksi', () => {
  it('pipa dari metadata: enkripsi plaintext = warn, sisanya ok', () => {
    const steps = samlPipeline(SAML_META);
    assert.equal(steps.length, 7);
    assert.equal(steps.find((s) => s.key === 'signature').state, 'ok');
    assert.equal(steps.find((s) => s.key === 'encryption').state, 'warn');
    const bad = samlPipeline({ ...SAML_META, hasSignature: false, issuer: '', sigMethod: '' });
    assert.equal(bad.find((s) => s.key === 'signature').state, 'bad');
    assert.equal(bad.find((s) => s.key === 'issuer').state, 'bad');
    const weak = samlPipeline({ ...SAML_META, sigMethod: 'rsa-sha1' });
    assert.equal(weak.find((s) => s.key === 'signature').state, 'warn');
  });
  it('vonis tanda tangan/enkripsi', () => {
    const [sig, enc] = samlVerdicts(SAML_META);
    assert.equal(sig.title, 'Tanda tangan ada');
    assert.equal(enc.state, 'warn');
    assert.equal(samlVerdicts({ ...SAML_META, hasSignature: false })[0].state, 'bad');
    assert.equal(samlVerdicts({ ...SAML_META, encrypted: true })[1].state, 'ok');
  });
  it('probe hidup: XML/Base64/kosong, tanpa menampilkan nilai', () => {
    assert.deepEqual(samlLiveProbe('  '), []);
    const xml = samlLiveProbe('<samlp:Response><saml:Assertion><ds:Signature></ds:Signature></saml:Assertion></samlp:Response>');
    assert.equal(xml[0].detail, 'XML mentah');
    assert.equal(xml.find((s) => s.key === 'signature').state, 'ok');
    assert.equal(xml.find((s) => s.key === 'encryption').detail, 'plaintext');
    const b64 = samlLiveProbe('PHNhbWxwOlJlc3BvbnNlPg=='.repeat(4));
    assert.match(b64[0].detail, /Base64/);
    assert.equal(b64.find((s) => s.key === 'signature').state, 'idle');
  });
  it('sorot baris per ID temuan; elemen hilang jatuh ke Assertion', () => {
    assert.equal(samlFindingLine(F('SAML-WEAK-SIG'), PRETTY), 4);
    assert.equal(samlFindingLine(F('SAML-WEAK-DIGEST'), PRETTY), 5);
    assert.equal(samlFindingLine(F('SAML-EXPIRED'), PRETTY), 8);
    assert.equal(samlFindingLine(F('SAML-NO-SIGNATURE'), PRETTY), 2);
    assert.equal(samlFindingLine(F('LAINNYA'), PRETTY), -1);
    assert.equal(samlFindingLine(F('SAML-EXPIRED'), ''), -1);
  });
  it('R-06: snippet tersamar — NameID & nilai atribut tak pernah mentah', () => {
    const masked = maskSamlSnippet(PRETTY);
    assert.ok(!masked.includes('user-rahasia-123'));
    assert.ok(!masked.includes('user@contoh.dev'));
    assert.ok(masked.includes('<NameID'));
    assert.ok(masked.includes('tersamar'));
    // Jumlah baris utuh agar sorot baris tetap sejajar.
    assert.equal(masked.split('\n').length, PRETTY.split('\n').length);
  });
});
