// RETRO-6 gerbang Node (R-13): filter keparahan + lipat-ke-judul
// renderFindings dan matriks cakupan headers-audit adalah presentasi
// murni atas field laporan yang sudah ada. Tes ini membuktikan:
// hitungan chip cocok, filter tidak mengubah laporan/ekspor (ekspor
// tetap SELURUH temuan), nilai termasking tidak pernah terbuka oleh
// filter/lipat (R-06), dan status matriks ada/lemah/hilang/absen-benar.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  severityCounts,
  visibleFindings,
  expandedByDefault,
  filterNotice,
  headerCoverage,
} from '../src/lib/sec-pipeline/findings-model.ts';
import { reportToMarkdown, reportToCsv } from '../src/lib/sec-pipeline/client.ts';

const F = (id, severity, extra = {}) => ({
  id, severity, title: `Temuan ${id}`, description: `Desc ${id}`,
  remediation: `Fix ${id}`, ...extra,
});

// Fixture campuran: semua keparahan + bukti termasking (R-06).
const report = {
  tool: 'fixture', grade: 'C', score: 70,
  summary: { critical: 1, high: 2, medium: 1, low: 1, info: 1, pass: 2 },
  findings: [
    F('P1', 'pass'),
    F('H1', 'high', { evidenceMasked: 'AKIA••••••••WXYZ' }),
    F('C1', 'critical'),
    F('M1', 'medium'),
    F('H2', 'high'),
    F('I1', 'info'),
    F('L1', 'low'),
    F('P2', 'pass'),
  ],
  metadata: {},
};

describe('RETRO-6 filter keparahan', () => {
  it('hitungan chip cocok dengan temuan', () => {
    assert.deepEqual(severityCounts(report.findings),
      { critical: 1, high: 2, medium: 1, low: 1, info: 1, pass: 2 });
  });

  it('tanpa filter: semua, terurut kritis dulu lolos terakhir', () => {
    assert.deepEqual(visibleFindings(report.findings, new Set()).map((f) => f.id),
      ['C1', 'H1', 'H2', 'M1', 'L1', 'I1', 'P1', 'P2']);
  });

  it('filter satu + gabungan keparahan', () => {
    assert.deepEqual(visibleFindings(report.findings, new Set(['high'])).map((f) => f.id), ['H1', 'H2']);
    assert.deepEqual(visibleFindings(report.findings, new Set(['pass', 'critical'])).map((f) => f.id),
      ['C1', 'P1', 'P2']);
    assert.deepEqual(visibleFindings(report.findings, new Set(['critical', 'high', 'medium', 'low', 'info', 'pass'])).length, 8);
  });

  it('filter tidak mengubah laporan (beku) dan ekspor tetap seluruh temuan', () => {
    const frozen = structuredClone(report);
    const before = JSON.stringify(report);
    const shown = visibleFindings(report.findings, new Set(['high']));
    assert.equal(shown.length, 2);
    assert.equal(JSON.stringify(report), before, 'laporan tak berubah oleh filter');
    // Ekspor membaca laporan utuh, bukan hasil filter:
    const md = reportToMarkdown(report);
    const csv = reportToCsv(report);
    const json = JSON.stringify(report, null, 2);
    for (const f of frozen.findings) {
      assert.ok(md.includes(f.title), `MD memuat ${f.id} walau terfilter keluar`);
      assert.ok(csv.includes(f.id), `CSV memuat ${f.id} walau terfilter keluar`);
      assert.ok(json.includes(f.id), `JSON memuat ${f.id} walau terfilter keluar`);
    }
    assert.equal(csv.trim().split('\n').length, 9, 'CSV 1 header + 8 temuan');
  });

  it('pemberitahuan filter aktif menyatakan ekspor tetap seluruhnya', () => {
    assert.equal(filterNotice(new Set(), 8, 8), null);
    const note = filterNotice(new Set(['high']), 2, 8);
    assert.match(note, /2 dari 8/);
    assert.match(note, /ekspor/i);
    assert.match(note, /seluruh 8/);
  });

  it('R-06: bukti tetap termasking sesudah filter/lipat', () => {
    const shown = visibleFindings(report.findings, new Set(['high']));
    assert.equal(shown[0].evidenceMasked, 'AKIA••••••••WXYZ');
    assert.ok(!JSON.stringify(shown).includes('AKIA7F3K9Q2M8X4P6R1T'));
    assert.ok(reportToCsv(report).includes('AKIA••••••••WXYZ'));
  });
});

describe('RETRO-6 lipat-ke-judul', () => {
  it('kritis+tinggi terbuka bawaan, sisanya terlipat', () => {
    assert.equal(expandedByDefault('critical'), true);
    assert.equal(expandedByDefault('high'), true);
    for (const s of ['medium', 'low', 'info', 'pass']) assert.equal(expandedByDefault(s), false, s);
  });
});

describe('RETRO-6 matriks cakupan headers-audit', () => {
  // Cerminan bentuk laporan Go AuditHeaders: metadata.present +
  // location.field per temuan.
  const hdr = {
    tool: 'headers-audit',
    summary: { critical: 0, high: 2, medium: 1, low: 2, info: 2, pass: 4 },
    metadata: {
      headersParsed: 4,
      present: ['content-security-policy', 'strict-transport-security', 'x-content-type-options', 'server'],
    },
    findings: [
      F('HDR-CSP-UNSAFE-INLINE', 'high', { location: { field: 'content-security-policy' } }),
      F('HDR-HSTS-OK', 'pass', { location: { field: 'strict-transport-security' } }),
      F('HDR-CTO-OK', 'pass', { location: { field: 'x-content-type-options' } }),
      F('HDR-XFO-MISSING', 'medium', { location: { field: 'x-frame-options' } }),
      F('HDR-RP-MISSING', 'low', { location: { field: 'referrer-policy' } }),
      F('HDR-PP-MISSING', 'low', { location: { field: 'permissions-policy' } }),
      F('HDR-COOP-MISSING', 'info', { location: { field: 'cross-origin-opener-policy' } }),
      F('HDR-COEP-MISSING', 'info', { location: { field: 'cross-origin-embedder-policy' } }),
      F('HDR-CORP-MISSING', 'info', { location: { field: 'cross-origin-resource-policy' } }),
      F('HDR-XXS-ABSENT', 'pass', { location: { field: 'x-xss-protection' } }),
      F('HDR-SERVER-VERSION', 'medium', { location: { field: 'server' } }),
      F('HDR-XPB-ABSENT', 'pass', { location: { field: 'x-powered-by' } }),
    ],
  };

  it('12 header kanonik, status ada/lemah/hilang/absen-benar', () => {
    const rows = headerCoverage(hdr);
    assert.equal(rows.length, 12);
    const by = Object.fromEntries(rows.map((r) => [r.field, r]));
    assert.equal(by['content-security-policy'].status, 'ada-lemah');
    assert.equal(by['content-security-policy'].worst, 'high');
    assert.equal(by['strict-transport-security'].status, 'ada-kuat');
    assert.equal(by['x-frame-options'].status, 'hilang');
    assert.equal(by['cross-origin-opener-policy'].status, 'hilang');
    assert.equal(by['cross-origin-opener-policy'].worst, 'info');
    // JEBAKAN 3: X-XSS-Protection absen = benar, bukan hilang.
    assert.equal(by['x-xss-protection'].status, 'absen-benar');
    assert.equal(by['x-powered-by'].status, 'absen-benar');
    assert.equal(by['server'].status, 'ada-lemah');
    assert.equal(by['content-security-policy'].present, true);
    assert.equal(by['x-frame-options'].present, false);
    assert.equal(by['content-security-policy'].count, 1);
  });

  it('XFO absen tapi CSP frame-ancestors (pass) = absen-benar', () => {
    const r2 = structuredClone(hdr);
    r2.findings = r2.findings.map((f) => f.id === 'HDR-XFO-MISSING'
      ? F('HDR-XFO-CSP', 'pass', { location: { field: 'x-frame-options' } }) : f);
    const row = headerCoverage(r2).find((r) => r.field === 'x-frame-options');
    assert.equal(row.status, 'absen-benar');
  });

  it('HSTS ada, hanya info (tanpa preload) = ada-kuat dengan worst info', () => {
    const r3 = structuredClone(hdr);
    r3.findings = r3.findings.map((f) => f.id === 'HDR-HSTS-OK'
      ? F('HDR-HSTS-NO-PRELOAD', 'info', { location: { field: 'strict-transport-security' } }) : f);
    const row = headerCoverage(r3).find((r) => r.field === 'strict-transport-security');
    assert.equal(row.status, 'ada-kuat');
    assert.equal(row.worst, 'info');
  });
});
