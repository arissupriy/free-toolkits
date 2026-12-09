// Tes dataset beku libur Indonesia #132 (MAT-5, delta 09-10) — pola
// gerbang dataset repo (ASVS/IANA): dataset HARUS tertelusur ke berkas
// sumber transkripsi SKB (hash cocok), jumlah per kategori per tahun
// persis bunyi SKB yang terverifikasi dari PDF resmi JDIH
// (2026: 17+8 — SKB 1497/2/5 Tahun 2025; 2027: 18+8 — SKB 1205/3/2
// Tahun 2026), weekday setiap tanggal cocok dengan kolom HARI yang
// tercetak di Lampiran SKB, dan provenans lengkap tercatat di meta.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { weekday, parseISO } from '../src/lib/math-pipeline/index.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const data = JSON.parse(readFileSync(path.join(root, 'src', 'data', 'id-holidays.json'), 'utf8'));
const srcBuf = readFileSync(path.join(root, 'scripts', 'data', 'skb-holidays-source.json'));
const src = JSON.parse(srcBuf.toString('utf8'));

describe('dataset id-holidays (#132) — provenance SKB terverifikasi', () => {
  it('meta: tanggal freeze + hash sumber cocok dengan berkas transkripsi di repo', () => {
    assert.equal(data.meta.frozenAt, '2026-12-09');
    assert.equal(data.meta.sourceSha256, createHash('sha256').update(srcBuf).digest('hex'));
    assert.match(data.meta.verification, /JDIH/);
  });

  it('dua tahun cakupan: 2026 (17 nasional + 8 cuti) & 2027 (18 nasional + 8 cuti)', () => {
    assert.deepEqual(data.years.map((y) => y.year), [2026, 2027]);
    const [y26, y27] = data.years;
    assert.equal(y26.national.length, 17);
    assert.equal(y26.cutiBersama.length, 8);
    assert.equal(y27.national.length, 18);
    assert.equal(y27.cutiBersama.length, 8);
  });

  it('nomor SKB per tahun persis hasil verifikasi PDF resmi', () => {
    const [y26, y27] = data.years;
    assert.match(y26.skbNumbers, /1497 Tahun 2025/);
    assert.match(y26.skbNumbers, /2 Tahun 2025/);
    assert.match(y26.skbNumbers, /5 Tahun 2025/);
    assert.equal(y26.decreeDate, '2025-09-19');
    assert.match(y26.sourceUrl, /^https:\/\/jdih\.kemenkopmk\.go\.id|^https:\/\/jdih\.kemenkoinfra\.go\.id/);
    assert.match(y27.skbNumbers, /1205 Tahun 2026/);
    assert.match(y27.skbNumbers, /3 Tahun 2026/);
    assert.match(y27.skbNumbers, /2 Tahun 2026/);
    assert.equal(y27.decreeDate, '2026-09-15');
    assert.match(y27.sourceUrl, /^https:\/\/jdih\.kemnaker\.go\.id/);
  });

  it('dataset identik dengan transkripsi sumber (tanggal + nama, urut)', () => {
    for (const sy of src.years) {
      const dy = data.years.find((y) => y.year === sy.year);
      assert.deepEqual(dy.national, sy.national.map(({ date, name }) => ({ date, name })));
      assert.deepEqual(dy.cutiBersama, sy.cutiBersama.map(({ date, name }) => ({ date, name })));
    }
  });

  it('weekday SETIAP tanggal cocok dengan kolom HARI tercetak di Lampiran SKB', () => {
    for (const sy of src.years) {
      for (const e of [...sy.national, ...sy.cutiBersama]) {
        assert.equal(weekday(parseISO(e.date)), e.weekday, `${e.date} ${e.name}`);
      }
    }
  });

  it('jangkar tanggal kunci: Idul Fitri & Natal kedua tahun', () => {
    const all = Object.fromEntries(data.years.flatMap((y) => [...y.national, ...y.cutiBersama].map((e) => [e.date, e.name])));
    assert.match(all['2026-03-21'], /Idul Fitri 1447/);
    assert.match(all['2026-03-22'], /Idul Fitri 1447/);
    assert.match(all['2026-12-25'], /Kelahiran Yesus Kristus/);
    assert.match(all['2027-03-10'], /Idul Fitri 1448/);
    assert.match(all['2027-03-11'], /Idul Fitri 1448/);
    assert.match(all['2027-12-25'], /Kelahiran Yesus Kristus/);
    assert.match(all['2027-12-26'], /Isra Mikraj/);
  });

  it('tidak ada duplikat & semua tanggal valid di tahunnya', () => {
    for (const y of data.years) {
      const dates = [...y.national, ...y.cutiBersama].map((e) => e.date);
      assert.equal(new Set(dates).size, dates.length);
      for (const dstr of dates) {
        assert.ok(parseISO(dstr), dstr);
        assert.ok(dstr.startsWith(`${y.year}-`), dstr);
      }
    }
  });
});
