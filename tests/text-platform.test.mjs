// Tes engine JS Kategori 5 TXT-3: tool API platform murni —
// #71 counting (Intl.Segmenter), #72 case (golden akronim + pemetaan
// full Unicode), #77 basis byte + Morse (timing PARIS), #78
// whitespace (tepat 25 code point White_Space, U+180E BUKAN spasi),
// #79 prefix/suffix + delimiter quote-aware RFC 4180, #82 pembalikan
// per grapheme cluster (Jebakan 1: ZWJ/bendera/combining utuh).
// Logika murni di src/lib/text-pipeline/, diuji di Node (ICU Node =
// keluarga engine yang sama dengan browser).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { countText, countTextChunked, readingSeconds, formatDuration } from '../src/lib/text-pipeline/count.ts';
import { graphemeCount } from '../src/lib/text-pipeline/segment.ts';
import { splitWords, convertCase, SMALL_WORDS } from '../src/lib/text-pipeline/case-convert.ts';
import {
  textToMorse, morseToText, morseUnitMs, morseTimeline, timelineTotalMs,
  textToByteGroups, groupsToBytes, textToCodePointHex, codePointHexToText, asciiRows,
} from '../src/lib/text-pipeline/base-convert.ts';
import { WHITE_SPACE_CPS, WHITE_SPACE_SET, cleanWhitespace, DEFAULT_CLEAN_OPTIONS } from '../src/lib/text-pipeline/whitespace.ts';
import { addAffixes, convertDelimiter, parseDelimited, toAlpha, toRoman, formatNumber } from '../src/lib/text-pipeline/list-tools.ts';
import { reverseGraphemes, reverseLines, reverseWords, flipText } from '../src/lib/text-pipeline/reverse.ts';

const FAMILY = '👨‍👩‍👧‍👦'; // 4 orang + 3 ZWJ = 7 code point, 1 grapheme
const FLAG_ID = '🇮🇩';

describe('#71 counting (Intl.Segmenter)', () => {
  it('keluarga ZWJ = 1 grapheme, 7 code point, 11 code unit, 25 byte UTF-8', () => {
    const c = countText(FAMILY);
    assert.equal(c.graphemes, 1);
    assert.equal(c.codePoints, 7);
    assert.equal(c.codeUnits, 11);
    assert.equal(c.bytesUtf8, 25);
    assert.equal(graphemeCount(FAMILY), 1);
  });

  it('empat hitungan karakter berbeda pada teks campuran', () => {
    // 'A' + é terkomposisi (U+00E9) + bendera (2 regional indicator)
    const c = countText('A\u00e9' + FLAG_ID);
    assert.equal(c.codeUnits, 6); // A(1) é(1) RI(2+2)
    assert.equal(c.codePoints, 4);
    assert.equal(c.graphemes, 3);
    assert.equal(c.bytesUtf8, 1 + 2 + 8);
  });

  it('kata via isWordLike: angka ikut kata, tanda baca tidak', () => {
    const c = countText('Halo, dunia! Ada 42 kucing.');
    assert.equal(c.words, 5);
    assert.equal(c.uniqueWords, 5);
    assert.equal(c.sentences, 2);
  });

  it('KNOWN LIMITATION (Jebakan 17): "Mr. Smith" terhitung kalimat ekstra', () => {
    // Segmenter UAX #29 tidak punya daftar singkatan: "Mr. " menjadi
    // segmen kalimat sendiri. Tes ini MENGUNCI keterbatasan agar
    // tidak ada yang mengklaim sebaliknya; UI #71 mengakuinya.
    const c = countText('Mr. Smith went to Washington. He stayed.', 'en');
    assert.equal(c.sentences, 3);
  });

  it('kata CJK dihitung per segmen Segmenter (bukan per karakter)', () => {
    const c = countText('我喜欢学习中文', 'zh');
    assert.equal(c.words, 4); // 我 / 喜欢 / 学习 / 中文
    assert.equal(c.graphemes, 7);
  });

  it('kata Thai tanpa spasi tersegmentasi oleh engine', () => {
    const c = countText('สวัสดีชาวโลก', 'th');
    assert.equal(c.words, 3);
  });

  it('paragraf + baris: baris kosong memisah paragraf, trailing newline bukan baris ekstra', () => {
    const c = countText('Satu.\nMasih satu.\n\nDua.\n');
    assert.equal(c.paragraphs, 2);
    assert.equal(c.lines, 4);
  });

  it('chunked == utuh pada fixture multi-paragraf', () => {
    const para = 'Kalimat pertama di sini. Kalimat kedua menyusul! Apakah ketiga? Ya.\n\n';
    const text = para.repeat(40) + FAMILY + ' penutup.';
    const whole = countText(text);
    const chunked = countTextChunked(text, 'id', 200);
    assert.deepEqual(chunked, whole);
  });

  it('waktu baca pada 238 wpm (Brysbaert) — matematika murni', () => {
    assert.equal(readingSeconds(238, 238), 60);
    assert.equal(readingSeconds(119, 238), 30);
    assert.equal(readingSeconds(0, 238), 0);
    assert.equal(formatDuration(60), '1 mnt');
    assert.equal(formatDuration(200), '3 mnt 20 dtk');
    assert.equal(formatDuration(3661), '1 j 1 mnt');
  });

  it('teks kosong: semua nol', () => {
    const c = countText('');
    assert.equal(c.words, 0);
    assert.equal(c.codeUnits, 0);
    assert.equal(c.lines, 0);
  });
});

describe('#72 case converter (golden)', () => {
  const NO = { locale: '', titleStyle: 'simple' };

  it('splitWords: HTTPResponse -> [HTTP, Response] (akronim terkunci)', () => {
    assert.deepEqual(splitWords('HTTPResponse'), ['HTTP', 'Response']);
    assert.deepEqual(splitWords('parseXMLDocument'), ['parse', 'XML', 'Document']);
    assert.deepEqual(splitWords('snake_case-kebab case'), ['snake', 'case', 'kebab', 'case']);
  });

  it('camel/snake dari akronim', () => {
    assert.equal(convertCase('HTTPResponse', 'camel', NO), 'httpResponse');
    assert.equal(convertCase('HTTPResponse', 'snake', NO), 'http_response');
    assert.equal(convertCase('parseXMLDocument', 'camel', NO), 'parseXmlDocument');
  });

  it('ß -> SS hanya di pemetaan full JS (Jebakan 3)', () => {
    assert.equal(convertCase('straße', 'upper', NO), 'STRASSE');
  });

  it('İ -> i + U+0307 (Jebakan 4)', () => {
    assert.equal(convertCase('İ', 'lower', NO), 'i̇');
  });

  it('final sigma: ΟΔΟΣ -> οδος (bukan οδοσ)', () => {
    assert.equal(convertCase('ΟΔΟΣ', 'lower', NO), 'οδος');
    assert.equal(convertCase('οδος', 'upper', NO), 'ΟΔΟΣ');
  });

  it('locale Turki: i -> İ, I -> ı', () => {
    const TR = { locale: 'tr', titleStyle: 'simple' };
    assert.equal(convertCase('i', 'upper', TR), 'İ');
    assert.equal(convertCase('I', 'lower', TR), 'ı');
    assert.equal(convertCase('i', 'upper', NO), 'I');
  });

  it('Title Editorial: kata kecil turun kecuali di tepi (daftar milik tool)', () => {
    const ED = { locale: '', titleStyle: 'editorial' };
    assert.equal(convertCase('the lord of the rings', 'title', ED), 'The Lord of the Rings');
    assert.equal(convertCase('perjalanan ke barat dan kembali', 'title', ED), 'Perjalanan ke Barat dan Kembali');
    assert.ok(SMALL_WORDS.has('the') && SMALL_WORDS.has('dan'));
  });

  it('Title Sederhana mengkapitalkan semua kata', () => {
    assert.equal(convertCase('the lord of the rings', 'title', NO), 'The Lord Of The Rings');
  });

  it('Sentence case: kapital di awal + setelah terminator', () => {
    assert.equal(convertCase('halo DUNIA. apa KABAR? baik!', 'sentence', NO), 'Halo dunia. Apa kabar? Baik!');
  });

  it('mode identifier lain: kebab/constant/dot/path/pascal/invert', () => {
    assert.equal(convertCase('helloWorld example', 'kebab', NO), 'hello-world-example');
    assert.equal(convertCase('helloWorld example', 'constant', NO), 'HELLO_WORLD_EXAMPLE');
    assert.equal(convertCase('helloWorld example', 'dot', NO), 'hello.world.example');
    assert.equal(convertCase('helloWorld example', 'path', NO), 'hello/world/example');
    assert.equal(convertCase('helloWorld', 'pascal', NO), 'HelloWorld');
    assert.equal(convertCase('AbC', 'invert', NO), 'aBc');
  });
});

describe('#77 basis byte + Morse', () => {
  it('byte UTF-8: "Aé" -> biner/oktal/hex/desimal', () => {
    assert.equal(textToByteGroups('Aé', 2), '01000001 11000011 10101001');
    assert.equal(textToByteGroups('Aé', 16), '41 C3 A9');
    assert.equal(textToByteGroups('Aé', 8), '101 303 251');
    assert.equal(textToByteGroups('Aé', 10), '65 195 169');
  });

  it('dekode grup byte kembali ke teks + posisi salah dilaporkan', () => {
    assert.equal(groupsToBytes('41 C3 A9', 16).text, 'Aé');
    const bad = groupsToBytes('01000001 102 01000010', 2);
    assert.equal(bad.errors.length, 1);
    assert.equal(bad.errors[0].index, 1);
    assert.equal(bad.text, 'AB'); // grup valid tetap diproses
    const tooBig = groupsToBytes('256', 10);
    assert.equal(tooBig.errors.length, 1);
    assert.match(tooBig.errors[0].reason, /255/);
  });

  it('hex rapat tanpa spasi diterima; ganjil dilaporkan', () => {
    assert.equal(groupsToBytes('41C3A9', 16).text, 'Aé');
    assert.equal(groupsToBytes('41C', 16).errors.length, 1);
  });

  it('hex code point: emoji satu token; surrogate ditolak', () => {
    assert.equal(textToCodePointHex('A😀'), '41 1F600');
    assert.equal(codePointHexToText('41 1F600').text, 'A😀');
    const bad = codePointHexToText('D800');
    assert.equal(bad.errors.length, 1);
    assert.match(bad.errors[0].reason, /[Ss]urrogate/);
  });

  it('asciiRows: byte non-ASCII ditandai bukan ASCII', () => {
    const rows = asciiRows('Aé');
    assert.deepEqual(rows.map((r) => r.byte), [65, 195, 169]);
    assert.deepEqual(rows.map((r) => r.isAscii), [true, false, false]);
  });

  it('Morse encode/decode round-trip + karakter luar tabel dilaporkan', () => {
    const enc = textToMorse('SOS 123');
    assert.equal(enc.code, '... --- ... / .---- ..--- ...--');
    assert.equal(enc.unsupported.length, 0);
    assert.equal(morseToText(enc.code).text, 'SOS 123');
    const odd = textToMorse('Halo~');
    assert.equal(odd.unsupported.length, 1);
    assert.equal(odd.unsupported[0].char, '~');
    const badToken = morseToText('... ........ ...'); // 8 titik: bukan token ITU mana pun
    assert.equal(badToken.errors.length, 1);
    assert.equal(badToken.errors[0].index, 1);
  });

  it('timing PARIS: 20 WPM = 60 ms per unit (dikunci)', () => {
    assert.equal(morseUnitMs(20), 60);
    assert.equal(morseUnitMs(5), 240);
    // "E" = 1 unit bunyi; total linimasa 1 unit.
    assert.equal(timelineTotalMs(morseTimeline('.'), 20), 60);
    // "EE": 1 bunyi + 3 jeda huruf + 1 bunyi = 5 unit.
    assert.equal(timelineTotalMs(morseTimeline('. .'), 20), 300);
    // Kata kedua: jeda kata 7 unit.
    const two = morseTimeline('. / .');
    assert.equal(timelineTotalMs(two, 20), (1 + 7 + 1) * 60);
  });
});

describe('#78 whitespace cleaner', () => {
  it('daftar White_Space TEPAT 25 code point (PropList 18.0.0)', () => {
    assert.equal(WHITE_SPACE_CPS.length, 25);
    assert.equal(WHITE_SPACE_SET.size, 25);
    assert.ok(WHITE_SPACE_SET.has(0x00a0)); // NBSP termasuk
    assert.ok(WHITE_SPACE_SET.has(0x3000)); // ideographic space
    assert.ok(WHITE_SPACE_SET.has(0x2028));
  });

  it('Jebakan 7: U+180E BUKAN whitespace — tidak dibersihkan sebagai spasi', () => {
    assert.ok(!WHITE_SPACE_SET.has(0x180e));
    const out = cleanWhitespace('a\u180eb', { ...DEFAULT_CLEAN_OPTIONS, collapseSpaces: true, trimLineEnds: true });
    assert.equal(out.result, 'a\u180eb'); // U+180E utuh di tengah kata
  });

  it('trim ujung baris + statistik per operasi dilaporkan', () => {
    const out = cleanWhitespace('halo   \ndunia\t \n', { ...DEFAULT_CLEAN_OPTIONS, trimLineEnds: true });
    assert.equal(out.result, 'halo\ndunia\n');
    assert.ok(out.ops.some((o) => o.id === 'trim'));
    assert.equal(out.linesBefore, 2);
    assert.ok(out.charsAfter < out.charsBefore);
  });

  it('NBSP: preset Unicode menggabungkan, preset ASCII tidak menyentuh', () => {
    const input = 'a\u00a0\u00a0b';
    const uni = cleanWhitespace(input, { ...DEFAULT_CLEAN_OPTIONS, preset: 'unicode', collapseSpaces: true });
    assert.equal(uni.result, 'a b');
    const asc = cleanWhitespace(input, { ...DEFAULT_CLEAN_OPTIONS, preset: 'ascii', collapseSpaces: true });
    assert.equal(asc.result, input);
  });

  it('tab stop: expand sadar kolom (tab stop 4)', () => {
    const out = cleanWhitespace('a\tb', { ...DEFAULT_CLEAN_OPTIONS, tabAction: 'expand', tabStop: 4 });
    assert.equal(out.result, 'a   b'); // kolom 1 -> 3 spasi ke kelipatan 4
    const atStop = cleanWhitespace('abcd\te', { ...DEFAULT_CLEAN_OPTIONS, tabAction: 'expand', tabStop: 4 });
    assert.equal(atStop.result, 'abcd    e'); // di kelipatan 4 -> 4 spasi
  });

  it('batasi baris kosong beruntun + BOM dibuang dilaporkan', () => {
    const out = cleanWhitespace('\ufeffa\n\n\n\nb', { ...DEFAULT_CLEAN_OPTIONS, emptyLineLimit: 1 });
    assert.equal(out.result, 'a\n\nb');
    assert.ok(out.ops.some((o) => o.id === 'bom'));
    assert.ok(out.ops.some((o) => o.id === 'empty-limit'));
  });

  it('keluaran CRLF bila dipilih', () => {
    const out = cleanWhitespace('a\nb', { ...DEFAULT_CLEAN_OPTIONS, outputEol: 'crlf' });
    assert.equal(out.result, 'a\r\nb');
  });

  it('gabung semua baris dengan pemisah pilihan', () => {
    const out = cleanWhitespace('satu\ndua\ntiga', { ...DEFAULT_CLEAN_OPTIONS, joinLines: true, joinSeparator: ', ' });
    assert.equal(out.result, 'satu, dua, tiga');
    assert.equal(out.linesAfter, 1);
    assert.ok(out.ops.some((o) => o.id === 'join'));
  });

  it('spasi awal baris menjadi tab per kelompok tab stop', () => {
    const out = cleanWhitespace('        dalam', { ...DEFAULT_CLEAN_OPTIONS, tabAction: 'spacesToTabs', tabStop: 4 });
    assert.equal(out.result, '\t\tdalam');
  });
});

describe('#79 prefix/suffix + delimiter', () => {
  const BASE = {
    prefix: '', suffix: '', pattern: '',
    numbering: { enabled: false, format: 'decimal', start: 1, step: 1, pad: 0, position: 'before', separator: '' },
    target: 'all',
  };

  it('prefix/suffix + penomoran ber-padding; trailing newline bukan baris ekstra', () => {
    const out = addAffixes('apel\njeruk\n', {
      ...BASE, prefix: '- ', numbering: { ...BASE.numbering, enabled: true, pad: 2, separator: '. ', position: 'before' },
    });
    assert.equal(out.result, '01. - apel\n02. - jeruk\n');
    assert.equal(out.linesTotal, 2);
    assert.equal(out.linesChanged, 2);
  });

  it('target non-kosong: baris kosong dilewati dan tidak mengonsumsi nomor', () => {
    const out = addAffixes('a\n\nb', {
      ...BASE, target: 'nonempty', numbering: { ...BASE.numbering, enabled: true, separator: ') ' },
    });
    assert.equal(out.result, '1) a\n\n2) b');
    assert.equal(out.linesChanged, 2);
  });

  it('format nomor: alpha bijective + roman', () => {
    assert.equal(toAlpha(1), 'a');
    assert.equal(toAlpha(26), 'z');
    assert.equal(toAlpha(27), 'aa');
    assert.equal(toRoman(2026), 'MMXXVI');
    assert.equal(formatNumber(7, 'decimal', 3), '007');
  });

  it('delimiter polos: newline -> koma dan sebaliknya', () => {
    assert.equal(convertDelimiter('a\nb\nc', { from: '\n', to: ',', quoteAware: false }).result, 'a,b,c');
    assert.equal(convertDelimiter('a,b,c', { from: ',', to: '\n', quoteAware: false }).result, 'a\nb\nc');
  });

  it('RFC 4180: koma di dalam field terkutip TIDAK memecah (quote-aware)', () => {
    const parsed = parseDelimited('"a,b","c""d",e', ',');
    assert.deepEqual(parsed, [['a,b', 'c"d', 'e']]);
    const out = convertDelimiter('"a,b","c""d",e', { from: ',', to: ';', quoteAware: true });
    // Field c"d tetap dikutip pada target ';' karena memuat karakter
    // kutip — RFC 4180 mewajibkan pengutipan untuk field berkutip.
    assert.equal(out.result, 'a,b;"c""d";e');
    assert.equal(out.items, 3);
    // Polos (tanpa quote-aware) memecah membabi buta — perbedaan inilah
    // yang dilabeli terpisah di UI.
    const plain = convertDelimiter('"a,b",e', { from: ',', to: ';', quoteAware: false });
    assert.equal(plain.items, 3);
  });

  it('RFC 4180 round-trip: serialisasi mengutip field yang butuh', () => {
    const back = convertDelimiter('a,b;c"d;e', { from: ';', to: ',', quoteAware: true });
    assert.equal(back.result, '"a,b","c""d",e');
  });

  it('newline di dalam field terkutip bertahan saat parse', () => {
    const parsed = parseDelimited('"satu\nbaris",dua', ',');
    assert.deepEqual(parsed, [['satu\nbaris', 'dua']]);
  });
});

describe('#82 text reverser (grapheme saja)', () => {
  it('emoji keluarga ZWJ utuh setelah dibalik (Jebakan 1)', () => {
    const input = `A${FAMILY}B`;
    const out = reverseGraphemes(input);
    assert.equal(out, `B${FAMILY}A`);
    assert.ok(out.includes(FAMILY));
  });

  it('bendera (pasangan regional indicator) tidak terbelah', () => {
    assert.equal(reverseGraphemes(`x${FLAG_ID}y`), `y${FLAG_ID}x`);
  });

  it('combining mark tetap menempel pada basenya (é NFD)', () => {
    const nfd = 'e\u0301'; // e + U+0301
    assert.equal(reverseGraphemes(`a${nfd}b`), `b${nfd}a`);
  });

  it('balik baris + balik kata', () => {
    assert.equal(reverseLines('satu\ndua\ntiga\n'), 'tiga\ndua\nsatu\n');
    assert.equal(reverseWords('satu dua tiga'), 'tiga dua satu');
    assert.equal(reverseWords('halo, dunia!'), 'dunia, halo!');
  });

  it('upside-down: dipetakan + urutan dibalik; tanpa padanan dilaporkan', () => {
    const out = flipText('abc', 'keep');
    assert.equal(out.result, 'ɔqɐ');
    const odd = flipText('ab~', 'keep');
    assert.equal(odd.result, '~qɐ');
    assert.deepEqual(odd.unmapped, [{ char: '~', count: 1 }]);
    const dropped = flipText('ab~', 'drop');
    assert.equal(dropped.result, 'qɐ');
  });

  it('upside-down mempertahankan combining mark pada basenya', () => {
    const out = flipText('éx', 'keep'); // é NFD + x
    assert.ok(out.result.startsWith('x'));
    assert.ok(out.result.includes('\u0301'));
  });
});
