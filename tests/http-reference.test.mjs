// Tes logika loader #118: src/lib/devops-pipeline/http-reference.ts —
// parse masukan status line, pencarian, kelas kode tak dikenal
// (pola x00 RFC 9110), kelompok perbandingan, dan filter field.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  findStatus,
  parseStatusInput,
  searchStatuses,
  unknownCodeInfo,
  relatedGroup,
  searchFields,
  statusClassDigit,
} from '../src/lib/devops-pipeline/http-reference.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const data = JSON.parse(readFileSync(path.join(root, 'src', 'data', 'http-reference.json'), 'utf8'));

describe('http-reference loader (#118)', () => {
  it('parseStatusInput menerima status line penuh, kode telanjang, dan kode + frasa', () => {
    assert.equal(parseStatusInput('HTTP/1.1 404 Not Found'), 404);
    assert.equal(parseStatusInput('HTTP/2 200'), 200);
    assert.equal(parseStatusInput('404'), 404);
    assert.equal(parseStatusInput('418'), 418);
    assert.equal(parseStatusInput('503 Service Unavailable'), 503);
    assert.equal(parseStatusInput('halo'), null);
    assert.equal(parseStatusInput(''), null);
    assert.equal(parseStatusInput('99'), null);
    assert.equal(parseStatusInput('1234'), null);
  });

  it('kelas kode = digit pertama', () => {
    assert.equal(statusClassDigit(103), 1);
    assert.equal(statusClassDigit(200), 2);
    assert.equal(statusClassDigit(308), 3);
    assert.equal(statusClassDigit(451), 4);
    assert.equal(statusClassDigit(503), 5);
  });

  it('kode tak terdaftar dijelaskan menurut kelasnya (pola x00), bukan dikarang', () => {
    const info = unknownCodeInfo(499);
    assert.equal(info.digit, 4);
    assert.match(info.explanation, /tidak terdaftar/);
    assert.match(info.explanation, /400/);
    assert.equal(unknownCodeInfo(99), null);
    assert.equal(unknownCodeInfo(600), null);
    // 418/306 terdaftar (sebagai unused) — bukan "tak dikenal".
    assert.ok(findStatus(data, 418));
    assert.ok(findStatus(data, 306));
  });

  it('pencarian menemukan kode, nama, alias teapot, dan isi ringkasan', () => {
    assert.deepEqual(searchStatuses(data, 'teapot').map((e) => e.code), [418]);
    // Pencarian bersifat full-text: '404' menemukan 404 DAN entri yang
    // menyebutnya (403) — yang dikunci di sini adalah 404 ikut ditemukan.
    assert.ok(searchStatuses(data, '404').some((e) => e.code === 404));
    assert.deepEqual(searchStatuses(data, 'Moved Permanently').map((e) => e.code), [301]);
    assert.ok(searchStatuses(data, 'sementara').length >= 4); // full-text atas ringkasan
    assert.equal(searchStatuses(data, '').length, data.statusCodes.length);
  });

  it('kelompok perbandingan sesuai konsep: 401↔403, 301↔302↔307↔308, 404↔410', () => {
    assert.deepEqual(relatedGroup(data, 401).map((e) => e.code), [401, 403]);
    assert.deepEqual(relatedGroup(data, 403).map((e) => e.code), [401, 403]);
    assert.deepEqual(relatedGroup(data, 302).map((e) => e.code), [301, 302, 307, 308]);
    assert.deepEqual(relatedGroup(data, 410).map((e) => e.code), [404, 410]);
    assert.deepEqual(relatedGroup(data, 200), []);
  });

  it('filter field: status registry, arah kurasi, dan pencarian nama/fungsi', () => {
    const deprecated = searchFields(data, '', 'deprecated');
    assert.ok(deprecated.length > 0);
    assert.ok(deprecated.every((f) => f.status === 'deprecated'));
    const obsoleted = searchFields(data, '', 'obsoleted');
    assert.ok(obsoleted.some((f) => f.name === 'Warning'));
    const requests = searchFields(data, '', 'all', 'request');
    assert.ok(requests.some((f) => f.name === 'User-Agent'));
    assert.ok(!requests.some((f) => f.name === 'Set-Cookie'));
    assert.ok(requests.some((f) => f.name === 'Cache-Control')); // arah both ikut di request
    const cookie = searchFields(data, 'cookie');
    assert.ok(cookie.some((f) => f.name === 'Set-Cookie'));
    const curatedOnly = searchFields(data, '', 'all', 'all', true);
    assert.equal(curatedOnly.length, data.meta.curatedFields);
  });
});
