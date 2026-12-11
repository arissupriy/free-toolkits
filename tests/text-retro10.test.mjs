// RETRO-10: posisi mark terbukti rekonstruksi / hitungan duplikat /
// token escape / determinisme seed lorem.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { deriveMarkSpans, markSegments, goExpand, duplicateGroups, occurrenceCounts, affixRows, escapeTokens, escapeTokenCounts, chipUnits } from '../src/lib/text-pipeline/retro10-model.ts';
import { jsRegexReplace, literalReplace } from '../src/lib/text-pipeline/find-replace.ts';
import { generateLorem } from '../src/lib/text-pipeline/fake-data.ts';
import { addAffixes } from '../src/lib/text-pipeline/list-tools.ts';

describe('deriveMarkSpans (posisi mark)', () => {
  it('RE2: span + Expand Go ($& literal) terbukti rekonstruksi', () => {
    const input = 'Total 150000 dan 25000 rupiah';
    const spans = deriveMarkSpans(input, { engine: 're2', pattern: '(\\d+)', replacement: '<$&-$1>',
      flags: '', wholeWord: false, caseSensitive: true, result: 'Total <$&-150000> dan <$&-25000> rupiah', matches: 2 });
    assert.deepEqual(spans.map((s) => [s.start, s.end, s.match, s.replacement]),
      [[6, 12, '150000', '<$&-150000>'], [17, 22, '25000', '<$&-25000>']]);
  });
  it('RE2: grup bernama (?P<>) + ${nama}', () => {
    const spans = deriveMarkSpans('harga 42', { engine: 're2', pattern: '(?P<angka>\\d+)', replacement: '[${angka}]',
      flags: '', wholeWord: false, caseSensitive: true, result: 'harga [42]', matches: 1 });
    assert.equal(spans[0].replacement, '[42]');
  });
  it('RE2: hasil tak cocok rekonstruksi → null (jatuh ke sampel)', () => {
    assert.equal(deriveMarkSpans('a42', { engine: 're2', pattern: '\\d+', replacement: 'X',
      flags: '', wholeWord: false, caseSensitive: true, result: 'aBERBEDA', matches: 1 }), null);
    assert.equal(deriveMarkSpans('a42', { engine: 're2', pattern: '\\d+', replacement: 'X',
      flags: '', wholeWord: false, caseSensitive: true, result: 'aX', matches: 5 }), null);
  });
  it('JavaScript: lookahead + $& setara engine', () => {
    const input = '100 rupiah dan 50 rupiah';
    const out = jsRegexReplace(input, { pattern: '\\d+(?= rupiah)', replacement: '[$&]', flags: '' });
    const spans = deriveMarkSpans(input, { engine: 'javascript', pattern: '\\d+(?= rupiah)', replacement: '[$&]',
      flags: '', wholeWord: false, caseSensitive: true, result: out.result, matches: out.matches });
    assert.deepEqual(spans.map((s) => [s.start, s.match]), [[0, '100'], [15, '50']]);
  });
  it('Literal: case-insensitive + kata utuh', () => {
    const input = 'Cat cat scatter CAT';
    const out = literalReplace(input, { needle: 'cat', replacement: 'dog', caseSensitive: false, wholeWord: true });
    const spans = deriveMarkSpans(input, { engine: 'literal', pattern: 'cat', replacement: 'dog',
      flags: '', wholeWord: true, caseSensitive: false, result: out.result, matches: out.matches });
    assert.deepEqual(spans.map((s) => s.start), [0, 4, 16]);
  });
  it('markSegments sumber vs hasil + cap jujur', () => {
    const spans = [{ start: 1, end: 3, match: '42', replacement: '[42]' }];
    assert.deepEqual(markSegments('a42b', spans, 'source').segments,
      [{ text: 'a', kind: 'plain' }, { text: '42', kind: 'match' }, { text: 'b', kind: 'plain' }]);
    assert.deepEqual(markSegments('a42b', spans, 'result').segments.map((s) => s.text), ['a', '[42]', 'b']);
    const capped = markSegments('x'.repeat(50), [], 'source', 10);
    assert.equal(capped.truncated, true);
    assert.equal(capped.segments[0].text.length, 10);
  });
  it('goExpand: $$, $1x ambigu, grup hilang', () => {
    assert.equal(goExpand('$$1', ['a'], undefined), '$1');
    assert.equal(goExpand('${1}x', ['a'], undefined), 'ax');
    assert.equal(goExpand('$9', ['a'], undefined), '');
    assert.equal(goExpand('$&', ['a'], undefined), '$&');
  });
});

describe('duplicateGroups / occurrenceCounts', () => {
  const opts = { dedupe: 'first', sort: 'asc', trim: false, ignoreCase: true, nfc: false };
  it('hitungan kemunculan + posisi disimpan pertama', () => {
    const g = duplicateGroups('apel\njeruk\nAPEL\napel\njeruk', opts);
    assert.deepEqual(g.map((x) => [x.line, x.count, x.positions, x.keptPosition]),
      [['apel', 3, [1, 3, 4], 1], ['jeruk', 2, [2, 5], 2]]);
  });
  it('simpan terakhir + dedupe mati', () => {
    assert.equal(duplicateGroups('a\nb\na', { ...opts, dedupe: 'last', ignoreCase: false })[0].keptPosition, 3);
    assert.equal(duplicateGroups('a\nb\na', { ...opts, dedupe: 'off', ignoreCase: false })[0].keptPosition, null);
  });
  it('occurrenceCounts per kunci', () => {
    const m = occurrenceCounts('x\ny\nx', { ...opts, ignoreCase: false });
    assert.equal(m.get('x'), 2); assert.equal(m.get('y'), 1);
  });
});

describe('affixRows', () => {
  it('kepala nomor+prefix / isi / ekor suffix terbelah', () => {
    const out = addAffixes('apel\njeruk', { prefix: '"', suffix: '",', target: 'all', pattern: '',
      numbering: { enabled: true, format: 'decimal', start: 1, step: 1, pad: 0, separator: '. ', position: 'before' } });
    const rows = affixRows('apel\njeruk', out.result, '"', '",');
    assert.deepEqual(rows.map((r) => [r.head, r.core, r.tail, r.changed]),
      [['1. "', 'apel', '",', true], ['2. "', 'jeruk', '",', true]]);
  });
  it('baris tak berubah + jumlah baris beda → []', () => {
    assert.equal(affixRows('a\nb', 'a\nb', '', '')[0].changed, false);
    assert.deepEqual(affixRows('a', 'a\nb', '', ''), []);
  });
});

describe('escapeTokens', () => {
  it('token \\n \\" \\uXXXX terpisah dari teks polos', () => {
    const t = escapeTokens('Dia \\"halo\\"\\n\\u0041');
    assert.deepEqual(t.filter((x) => x.kind === 'escape').map((x) => x.text), ['\\"', '\\"', '\\n', '\\u0041']);
    assert.equal(t.map((x) => x.text).join(''), 'Dia \\"halo\\"\\n\\u0041');
  });
  it('entitas XML + apostrof SQL ganda + kutip Go', () => {
    assert.deepEqual(escapeTokens('&lt;Tom &amp; Jerry&gt;').filter((x) => x.kind === 'entity').map((x) => x.text),
      ['&lt;', '&amp;', '&gt;']);
    assert.deepEqual(escapeTokens("O''Brien").filter((x) => x.kind === 'escape').map((x) => x.text), ["''"]);
    const go = escapeTokens('"a\\tb"');
    assert.deepEqual([go[0], go.at(-1)], [{ text: '"', kind: 'quote' }, { text: '"', kind: 'quote' }]);
  });
  it('hitungan token terurut', () => {
    assert.deepEqual(escapeTokenCounts(escapeTokens('\\n\\n\\t')), [{ token: '\\n', count: 2 }, { token: '\\t', count: 1 }]);
  });
});

describe('chipUnits + seed lorem', () => {
  it('grafem utuh (ZWJ/bendera satu chip), kata, baris', () => {
    assert.deepEqual(chipUnits('a👨‍👩‍👧‍👦🇮🇩b', 'all'), ['a', '👨‍👩‍👧‍👦', '🇮🇩', 'b']);
    assert.deepEqual(chipUnits('halo, dunia!', 'words'), ['halo', ',', 'dunia', '!']);
    assert.deepEqual(chipUnits('satu\ndua\n', 'lines'), ['satu', 'dua']);
  });
  it('seed sama → teks sama persis; seed beda → beda; pembuka klasik', () => {
    const o = { paragraphs: 3, sentences: [3, 5], words: [5, 12], classicOpening: true, seed: 42 };
    assert.equal(generateLorem(o), generateLorem(o));
    assert.notEqual(generateLorem(o), generateLorem({ ...o, seed: 43 }));
    assert.ok(generateLorem(o).startsWith('Lorem ipsum dolor sit amet'));
    assert.ok(!generateLorem({ ...o, classicOpening: false }).startsWith('Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod'));
  });
});
