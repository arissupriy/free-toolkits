import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execJsRegex } from '../src/lib/dev-pipeline/regex-engine.ts';

describe('regex-engine (#47 mode JS)', () => {
  it('findAll mengembalikan match + grup + indeks UTF-16', () => {
    const r = execJsRegex('(\\w+)@(\\w+)', 'g', 'hubungi ara@contoh.id ya', '', false);
    assert.equal(r.count, 1);
    assert.equal(r.matches[0].text, 'ara@contoh');
    assert.equal(r.matches[0].start, 8);
    assert.equal(r.matches[0].end, 18);
    assert.equal(r.matches[0].groups[1]?.text, 'ara');
    assert.equal(r.matches[0].groups[2]?.text, 'contoh');
  });

  it('tanpa flag g hanya match pertama', () => {
    const r = execJsRegex('\\d+', '', 'a1 b2 c3', '', false);
    assert.equal(r.count, 1);
    assert.equal(r.matches[0].text, '1');
  });

  it('flag i case-insensitive, m multiline, s dotall', () => {
    assert.equal(execJsRegex('hello', 'i', 'HELLO', '', false).count, 1);
    assert.equal(execJsRegex('^b', 'm', 'a\nb', '', false).count, 1);
    assert.equal(execJsRegex('a.b', 's', 'a\nb', '', false).count, 1);
    assert.equal(execJsRegex('a.b', '', 'a\nb', '', false).count, 0);
  });

  it('grup yang tidak ikut bernilai null', () => {
    const r = execJsRegex('(a)|(b)', 'g', 'b', '', false);
    assert.equal(r.count, 1);
    assert.equal(r.matches[0].groups[1], null);
    assert.equal(r.matches[0].groups[2]?.text, 'b');
  });

  it('match kosong tidak infinite loop', () => {
    const r = execJsRegex('a*', 'g', 'baab', '', false);
    assert.ok(r.count >= 1 && r.count <= 5, `count ${r.count}`);
  });

  it('pola tidak valid melempar SyntaxError', () => {
    assert.throws(() => execJsRegex('(', 'g', 'abc', '', false), /Invalid regular expression/i);
  });

  it('pola kosong melempar', () => {
    assert.throws(() => execJsRegex('', 'g', 'abc', '', false), /kosong/i);
  });

  it('replace global dengan referensi grup $1', () => {
    const r = execJsRegex('(\\d+)-(\\d+)', 'g', '2026-12', '$2/$1', true);
    assert.equal(r.replaced, '12/2026');
    assert.equal(r.count, 1);
  });

  it('replace tanpa g hanya pertama', () => {
    const r = execJsRegex('\\d+', '', 'a1b2', 'N', true);
    assert.equal(r.replaced, 'aNb2');
  });

  it('indeks UTF-16 untuk karakter astral (emoji = 2 unit)', () => {
    // '😀' = 2 unit UTF-16; 'x' setelahnya di indeks 2.
    const r = execJsRegex('x', 'g', '😀x', '', false);
    assert.equal(r.matches[0].start, 2);
    assert.equal(r.matches[0].end, 3);
  });
});
