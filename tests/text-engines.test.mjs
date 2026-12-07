// Tes engine JS Kategori 5 TXT-2: mode collation/natural #73
// (Intl.Collator) dan mode JavaScript + Literal #74 (GetSubstitution
// harus sama persis dengan String.replace bawaan; $& hanya hidup di
// JS — Jebakan 9). Logika murni di src/lib/text-pipeline/, diuji di
// Node (ICU Node = keluarga engine yang sama dengan browser).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { processLinesCollated } from '../src/lib/text-pipeline/lines-js.ts';
import { jsRegexReplace, literalReplace, getSubstitution } from '../src/lib/text-pipeline/find-replace.ts';

const BASE = { dedupe: 'off', sort: 'off', trim: false, ignoreCase: false, nfc: false };

describe('#73 mode JS (Intl.Collator)', () => {
  it('natural sort: numeric:true menghasilkan 1,2,10', () => {
    const out = processLinesCollated('10\n2\n1', { ...BASE, sort: 'asc' }, { locale: 'id', numeric: true });
    assert.equal(out.result, '1\n2\n10');
    assert.equal(out.stats.linesIn, 3);
  });

  it('collation bahasa: huruf beraksen mengurut menurut bahasa, bukan code point', () => {
    // Code point: Zebra < apple < öland (Z=90, a=97, ö=246).
    // Collator id/en: apple < öland (ö ≈ o) < Zebra.
    const out = processLinesCollated('Zebra\napple\nöland', { ...BASE, sort: 'asc' }, { locale: 'en' });
    assert.equal(out.result, 'apple\nöland\nZebra');
  });

  it('dedupe collation sensitivity base: Apple/apple dianggap sama', () => {
    const out = processLinesCollated('Apple\napple\nAPPLE\nbanana', { ...BASE, dedupe: 'first' }, { locale: 'en', sensitivity: 'base' });
    assert.equal(out.result, 'Apple\nbanana');
    assert.equal(out.stats.removed, 2);
  });

  it('dedupe collation sensitivity variant: Apple/apple berbeda', () => {
    const out = processLinesCollated('Apple\napple', { ...BASE, dedupe: 'first' }, { locale: 'en', sensitivity: 'variant' });
    assert.equal(out.result, 'Apple\napple');
  });

  it('dedupe last + CRLF + trailing newline ditangani seperti handler Wasm', () => {
    const out = processLinesCollated('a\r\nb\r\na\r\n', { ...BASE, dedupe: 'last' }, { locale: 'id' });
    assert.equal(out.result, 'b\na\n');
    assert.equal(out.stats.linesIn, 3);
  });

  it('NFC/NFD di mode JS: Collator menyamakan bentuk kanonik dengan ATAU tanpa opsi NFC', () => {
    // Intl.Collator membandingkan menurut ekuivalensi kanonik —
    // berbeda dengan mode code point (Wasm) yang membedakan byte.
    const input = 'caf\u00e9\ncafe\u0301\n';
    const raw = processLinesCollated(input, { ...BASE, dedupe: 'first' }, { locale: 'id' });
    assert.equal(raw.stats.linesOut, 1);
    const nfc = processLinesCollated(input, { ...BASE, dedupe: 'first', nfc: true }, { locale: 'id' });
    assert.equal(nfc.stats.linesOut, 1);
  });
});

describe('#74 GetSubstitution (semantik $ JavaScript)', () => {
  const sub = (repl, m) => getSubstitution(m[0], m.input, m.index, m.slice(1), m.groups, repl);

  it('$& = seluruh match, $` = sebelum, $\' = sesudah', () => {
    const m = /\d+/.exec('harga 42 rupiah');
    assert.equal(sub('[$&]', m), '[42]');
    assert.equal(sub('$`', m), 'harga ');
    assert.equal(sub("$'", m), ' rupiah');
    assert.equal(sub('$$', m), '$');
  });

  it('$1 dan $12: dua digit hanya bila grupnya ada', () => {
    const m = /(a)(b)/.exec('ab');
    assert.equal(sub('$2$1', m), 'ba');
    assert.equal(sub('$12', m), 'a2'); // grup 12 tidak ada -> grup 1 + '2'
    assert.equal(sub('$3', m), '$3'); // grup 3 tidak ada -> literal
    assert.equal(sub('$0', m), '$0');
  });

  it('$<name> memakai grup bernama; tanpa grup bernama tetap literal', () => {
    const m = /(?<y>\d{4})-\d{2}/.exec('2026-12');
    assert.equal(sub('${y}', m), '$' + '{y}'); // ${} bukan sintaks JS
    assert.equal(sub('$<y>', m), '2026');
    const plain = /\d+/.exec('42');
    assert.equal(sub('$<y>', plain), '$<y>');
  });
});

describe('#74 mode JavaScript (jsRegexReplace)', () => {
  it('hasil identik dengan String.replace bawaan pada baterai kasus', () => {
    const cases = [
      ['harga 42 dan 7', '(\\d+)', '<$1>', ''],
      ['aaa', 'a+', '[$&]', ''],
      ['2026-12-07', '(?<y>\\d{4})-(?<m>\\d{2})-(?<d>\\d{2})', '$<d>/$<m>/$<y>', ''],
      ['a b a b', '\\b(a)\\b', '$$-$1-$`', ''],
      ['ABC abc', 'abc', 'x', 'i'],
      ['satu\ndua', '^d', 'D', 'm'],
      ['a\nb', 'a.b', 'X', 's'],
      ['foo@bar.id', '(\\w+)@(\\w+)', '$2@$1', ''],
      ['ab', 'x*', '-', ''],
      ['banana', 'a(?!n)', 'A', ''],
    ];
    for (const [input, pattern, repl, flags] of cases) {
      const out = jsRegexReplace(input, { pattern, replacement: repl, flags });
      const native = input.replace(new RegExp(pattern, flags + 'g'), repl);
      assert.equal(out.result, native, `kasus ${pattern} pada ${JSON.stringify(input)}`);
    }
  });

  it('lookahead BEKERJA di mode JS (berbeda dengan RE2)', () => {
    const out = jsRegexReplace('100 rupiah dan 50 rupiah', { pattern: '\\d+(?= rupiah)', replacement: '[$&]', flags: '' });
    assert.equal(out.result, '[100] rupiah dan [50] rupiah');
    assert.equal(out.matches, 2);
  });

  it('backreference BEKERJA di mode JS', () => {
    const out = jsRegexReplace('aa bb ab', { pattern: '(a)\\1', replacement: 'X', flags: '' });
    assert.equal(out.result, 'X bb ab');
  });

  it('sampel pratinjau berisi pasangan match->pengganti', () => {
    const out = jsRegexReplace('a 42 b 7', { pattern: '(\\d+)', replacement: '<$1>', flags: '' });
    assert.deepEqual(out.samples, [
      { match: '42', replacement: '<42>' },
      { match: '7', replacement: '<7>' },
    ]);
  });

  it('whole word membungkus pola dengan batas kata', () => {
    const out = jsRegexReplace('cat concat cat', { pattern: 'cat', replacement: 'dog', flags: '', wholeWord: true });
    assert.equal(out.result, 'dog concat dog');
    assert.equal(out.matches, 2);
  });

  it('pola tidak valid melempar error yang bisa ditampilkan', () => {
    assert.throws(() => jsRegexReplace('a', { pattern: '(', replacement: 'x', flags: '' }), /tidak valid/i);
  });
});

describe('#74 mode Literal', () => {
  it('pengganti dipakai apa adanya — $ tidak spesial', () => {
    const out = literalReplace('harga 42', { needle: '42', replacement: '$& $1 $$' });
    assert.equal(out.result, 'harga $& $1 $$');
    assert.equal(out.matches, 1);
  });

  it('case-insensitive menemukan semua varian huruf', () => {
    const out = literalReplace('Cat cat CAT', { needle: 'cat', replacement: 'dog', caseSensitive: false });
    assert.equal(out.result, 'dog dog dog');
    assert.equal(out.matches, 3);
  });

  it('whole word hanya mengganti kata utuh', () => {
    const out = literalReplace('cat concat cat', { needle: 'cat', replacement: 'dog', wholeWord: true });
    assert.equal(out.result, 'dog concat dog');
  });

  it('needle kosong ditolak', () => {
    assert.throws(() => literalReplace('abc', { needle: '', replacement: 'x' }), /kosong/i);
  });
});
