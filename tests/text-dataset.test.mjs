// Tes engine JS Kategori 5 TXT-4: tool dataset & chunk lazy —
// #75 Lorem (seed deterministik) + Faker (Preset Aman RFC 2606 /
// RFC 5737), #76 slug tiga mode (NFKD / slugify / transliteration /
// Unicode), #80 dataset kurasi TERKUNCI tiga tingkat + Trojan
// Source, #81 dataset UCD 18.0.0 terpin (nama tersimpan +
// algoritmik CJK/Hangul, kategori Cf untuk U+180E), #84 tabel GFM
// (padding lebar tampilan string-width, escape pipe, <br>, CSV
// round-trip). Logika murni di src/lib/text-pipeline/.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import slugify from 'slugify';
import { transliterate } from 'transliteration';
import stringWidth from 'string-width';
import { faker as fakerID } from '@faker-js/faker/locale/id_ID';
import { faker as fakerEN } from '@faker-js/faker/locale/en';
import {
  generateLorem, generateFakeRows, rowsToJson, SAFE_EMAIL_DOMAINS,
} from '../src/lib/text-pipeline/fake-data.ts';
import {
  slugNfkd, slugViaSlugify, slugViaTransliteration, slugUnicode,
} from '../src/lib/text-pipeline/slug.ts';
import {
  INVISIBLE_DATASET, scanInvisible, cleanInvisible,
} from '../src/lib/text-pipeline/invisible.ts';
import {
  parseNamesTsv, parseRangesTsv, parseDcpTsv, lookupChar, searchByName,
  isDefaultIgnorable, representations, escapeString,
} from '../src/lib/text-pipeline/unicode-data.ts';
import {
  parseMarkdownTable, buildMarkdownTable, formatMarkdownTable,
  csvToTable, jsonToTable, tableToCsv, tableToJson, tableToHtml, escapeCell,
} from '../src/lib/text-pipeline/md-table.ts';

const OPTS = { separator: '-', lowercase: true, maxLength: 0, stopWords: new Set(), keepNumbers: true };
const ucd = (f) => readFileSync(new URL(`../src/data/ucd/${f}`, import.meta.url), 'utf8');
const core = {
  names: parseNamesTsv(ucd('names.tsv')),
  blocks: parseRangesTsv(ucd('blocks.tsv')),
  scripts: parseRangesTsv(ucd('scripts.tsv')),
};
const dcp = parseDcpTsv(ucd('dcp.tsv'));

describe('#75 Lorem (generator sendiri, seed deterministik)', () => {
  const base = { paragraphs: 3, sentences: [3, 5], words: [5, 10], classicOpening: true, seed: 42 };
  it('seed sama → teks sama persis; seed beda → teks beda', () => {
    assert.equal(generateLorem(base), generateLorem(base));
    assert.notEqual(generateLorem(base), generateLorem({ ...base, seed: 43 }));
  });
  it('pembuka klasik di awal bila diminta', () => {
    assert.ok(generateLorem(base).startsWith('Lorem ipsum dolor sit amet'));
    assert.ok(!generateLorem({ ...base, classicOpening: false }).startsWith('Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do'));
  });
  it('jumlah paragraf sesuai', () => {
    assert.equal(generateLorem(base).split('\n\n').length, 3);
  });
});

describe('#75 Faker + Preset Aman', () => {
  const fields = ['nama', 'email', 'ipv4', 'telepon'];
  it('seed sama → baris sama persis (id_ID)', () => {
    fakerID.seed(123);
    const a = generateFakeRows(fakerID, { fields, count: 10, safePreset: true });
    fakerID.seed(123);
    const b = generateFakeRows(fakerID, { fields, count: 10, safePreset: true });
    assert.equal(rowsToJson(a), rowsToJson(b));
  });
  it('Preset Aman ON: semua email berdomain RFC 2606, semua IPv4 di rentang RFC 5737', () => {
    fakerID.seed(99);
    const rows = generateFakeRows(fakerID, { fields, count: 60, safePreset: true });
    for (const r of rows) {
      const domain = r.email.split('@')[1];
      assert.ok(SAFE_EMAIL_DOMAINS.includes(domain), `domain tidak aman: ${r.email}`);
      assert.ok(
        /^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d{1,3}$/.test(r.ipv4),
        `IPv4 di luar rentang dokumentasi: ${r.ipv4}`,
      );
    }
  });
  it('Preset Aman OFF: email tidak dipaksa ke example.*', () => {
    fakerEN.seed(5);
    const rows = generateFakeRows(fakerEN, { fields: ['email'], count: 30, safePreset: false });
    assert.ok(rows.some((r) => !SAFE_EMAIL_DOMAINS.includes(r.email.split('@')[1])));
  });
  it('jumlah baris 1–1000 dihormati', () => {
    fakerID.seed(1);
    assert.equal(generateFakeRows(fakerID, { fields: ['nama'], count: 1000, safePreset: true }).length, 1000);
  });
});

describe('#76 slug tiga mode', () => {
  it('NFKD: Müller → muller (ä→a), dan tidak ada yang hilang', () => {
    const r = slugNfkd('Müller', OPTS);
    assert.equal(r.slug, 'muller');
    assert.deepEqual(r.dropped, []);
  });
  it('NFKD: ß hilang dan DILAPORKAN (tidak terurai NFKD)', () => {
    const r = slugNfkd('Straße', OPTS);
    assert.equal(r.slug, 'strae');
    assert.deepEqual(r.dropped, ['ß']);
  });
  it('NFKD: ø dan đ hilang dan dilaporkan', () => {
    const r = slugNfkd('København đakovo', OPTS);
    assert.deepEqual(new Set(r.dropped), new Set(['ø', 'đ']));
  });
  it('slugify de: ä→ae dan ß→ss (bukan hilang)', () => {
    const r = slugViaSlugify('Müller Straße', slugify, OPTS, 'de');
    assert.equal(r.slug, 'mueller-strasse');
    assert.deepEqual(r.dropped, []);
  });
  it('slugify default: ä→a', () => {
    const r = slugViaSlugify('Müller', slugify, OPTS, '');
    assert.equal(r.slug, 'muller');
  });
  it('slugify: Tionghoa hilang dari charmap dan dilaporkan', () => {
    const r = slugViaSlugify('你好世界', slugify, OPTS, '');
    assert.equal(r.slug, '');
    assert.deepEqual(new Set(r.dropped), new Set(['你', '好', '世', '界']));
  });
  it('transliteration: Tionghoa → ni-hao-shi-jie, tidak ada yang hilang', () => {
    const r = slugViaTransliteration('你好世界', transliterate, OPTS);
    assert.equal(r.slug, 'ni-hao-shi-jie');
    assert.deepEqual(r.dropped, []);
  });
  it('transliteration: Kirilik dan Arab menghasilkan huruf Latin', () => {
    assert.equal(slugViaTransliteration('Привет мир', transliterate, OPTS).slug, 'privet-mir');
    const ar = slugViaTransliteration('مرحبا بالعالم', transliterate, OPTS);
    assert.ok(ar.slug.length > 0 && /^[\p{L}\p{N}-]+$/u.test(ar.slug));
  });
  it('mode Unicode: huruf dipertahankan + bentuk percent-encoded', () => {
    const r = slugUnicode('Judul Bahasa Indonesia', OPTS);
    assert.equal(r.slug, 'judul-bahasa-indonesia');
    const zh = slugUnicode('你好世界', OPTS);
    assert.equal(zh.slug, '你好世界');
    assert.equal(zh.encoded, '%E4%BD%A0%E5%A5%BD%E4%B8%96%E7%95%8C');
  });
  it('stop-word dibuang; batas panjang memotong di batas kata', () => {
    const opts = { ...OPTS, stopWords: new Set(['dan', 'yang']) };
    assert.equal(slugNfkd('Kucing dan Anjing yang Lucu', opts).slug, 'kucing-anjing-lucu');
    const cut = slugNfkd('satu dua tiga empat lima', { ...OPTS, maxLength: 12 });
    assert.equal(cut.slug, 'satu-dua');
  });
});

describe('#80 dataset kurasi terkunci + pemindaian', () => {
  it('dataset memuat code point kunci pada tingkat yang benar', () => {
    const tierOf = (cp) => {
      const f = scanInvisible(String.fromCodePoint(cp));
      return f.length ? f[0].tier : null;
    };
    assert.equal(tierOf(0x200b), 'bersih'); // ZWSP
    assert.equal(tierOf(0x200d), 'tanya'); // ZWJ fungsional
    assert.equal(tierOf(0x200c), 'tanya'); // ZWNJ fungsional
    assert.equal(tierOf(0xfe0f), 'tanya'); // VS16 fungsional
    assert.equal(tierOf(0x202e), 'bahaya'); // RLO — Trojan Source
    assert.equal(tierOf(0x2066), 'bahaya'); // LRI
    assert.equal(tierOf(0xe0041), 'bahaya'); // tag 'A'
    assert.equal(tierOf(0x180e), 'tanya'); // MVS — bukan spasi
    assert.equal(tierOf(0x17b4), 'tanya'); // Khmer inherent
    assert.equal(tierOf(0x00ad), 'tanya'); // soft hyphen
    assert.equal(INVISIBLE_DATASET.length >= 20, true);
  });
  it('ZWJ dalam emoji keluarga = tingkat tanya, BUKAN dibersihkan default', () => {
    const text = 'Keluarga: 👨‍👩‍👧‍👦!';
    const findings = scanInvisible(text);
    const zwj = findings.filter((f) => f.cp === 0x200d);
    assert.equal(zwj.length, 3);
    assert.ok(zwj.every((f) => f.tier === 'tanya' && f.group === 'zwj-zwnj'));
    const cleaned = cleanInvisible(text, { cleanSafe: true, approvedGroups: new Set() });
    assert.equal(cleaned.result, text); // utuh — tidak ada yang dibuang
  });
  it('fixture Trojan Source (RLO) ditandai bahaya dan TIDAK pernah dibersihkan otomatis', () => {
    const trojan = 'const aman = true;\u202E // komentar dibalik';
    const findings = scanInvisible(trojan);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].tier, 'bahaya');
    const cleaned = cleanInvisible(trojan, {
      cleanSafe: true,
      approvedGroups: new Set(['zwj-zwnj', 'variation-selector', 'bidi-control']),
    });
    assert.equal(cleaned.result, trojan); // bahaya tidak pernah dihapus fungsi ini
  });
  it('ZWSP dibersihkan dengan laporan; teks Persia ber-ZWNJ selamat tanpa persetujuan', () => {
    const text = 'halo\u200B dunia می‌خواهم';
    const cleaned = cleanInvisible(text, { cleanSafe: true, approvedGroups: new Set() });
    assert.equal(cleaned.result, 'halo dunia می‌خواهم');
    assert.equal(cleaned.removed.length, 1);
    assert.equal(cleaned.removed[0].cp, 0x200b);
  });
  it('urutan bendera subdivisi (Inggris) dikenali fungsional, tag liar tetap bahaya', () => {
    const flag = '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}';
    const findings = scanInvisible(flag);
    assert.ok(findings.length > 0 && findings.every((f) => f.isFlagTag && f.tier === 'tanya'));
    const liar = 'teks\u{E0041}\u{E0042}';
    assert.ok(scanInvisible(liar).every((f) => f.tier === 'bahaya'));
  });
  it('BOM di awal dilaporkan sebagai BOM dan tidak dibuang cleanInvisible', () => {
    const text = '\uFEFFjudul';
    const findings = scanInvisible(text);
    assert.equal(findings.length, 1);
    assert.equal(findings[0].isBom, true);
    assert.equal(cleanInvisible(text, { cleanSafe: true, approvedGroups: new Set() }).result, text);
  });
});

describe('#81 dataset UCD 18.0.0 terpin', () => {
  it('U+1F600: nama tersimpan + kategori + blok + skrip benar', () => {
    const info = lookupChar(core, 0x1f600);
    assert.equal(info.name, 'GRINNING FACE');
    assert.equal(info.nameKind, 'tersimpan');
    assert.equal(info.category, 'So');
    assert.equal(info.block, 'Emoticons');
    assert.equal(info.script, 'Common');
  });
  it('U+0041: LATIN CAPITAL LETTER A / Basic Latin / Latin', () => {
    const info = lookupChar(core, 0x41);
    assert.equal(info.name, 'LATIN CAPITAL LETTER A');
    assert.equal(info.block, 'Basic Latin');
    assert.equal(info.script, 'Latin');
  });
  it('CJK: nama algoritmik dihitung, bukan disimpan', () => {
    const info = lookupChar(core, 0x4e2d);
    assert.equal(info.name, 'CJK UNIFIED IDEOGRAPH-4E2D');
    assert.equal(info.nameKind, 'algoritmik');
  });
  it('Hangul: nama algoritmik Jamo (한 = HANGUL SYLLABLE HAN)', () => {
    const info = lookupChar(core, 0xd55c);
    assert.equal(info.name, 'HANGUL SYLLABLE HAN');
    assert.equal(info.nameKind, 'algoritmik');
  });
  it('U+180E berkategori Cf (BUKAN whitespace) di dataset 18.0.0', () => {
    assert.equal(lookupChar(core, 0x180e).category, 'Cf');
  });
  it('representasi U+1F600 lengkap dan benar', () => {
    const r = representations(0x1f600);
    assert.equal(r.utf8Bytes, 'F0 9F 98 80');
    assert.equal(r.utf16Units, 'D83D DE00');
    assert.equal(r.escU, '\\uD83D\\uDE00');
    assert.equal(r.escUnicodeBrace, '\\u{1F600}');
    assert.equal(r.htmlDec, '&#128512;');
    assert.equal(r.percent, '%F0%9F%98%80');
  });
  it('lapisan DCP: ZWSP default-ignorable, huruf A bukan', () => {
    assert.equal(isDefaultIgnorable(dcp, 0x200b), true);
    assert.equal(isDefaultIgnorable(dcp, 0x41), false);
    assert.equal(isDefaultIgnorable(dcp, 0xe0041), true);
  });
  it('pencarian nama menemukan karakter', () => {
    const hits = searchByName(core, 'GRINNING FACE', 10);
    assert.ok(hits.some((h) => h.cp === 0x1f600));
  });
  it('escape string: mode unicode-brace hanya meng-escape non-ASCII bila diminta', () => {
    assert.equal(escapeString('aé', 'unicode-brace', true), 'a\\u{E9}');
    assert.equal(escapeString('aé', 'unicode-brace', false), 'aé');
  });
});

describe('#84 tabel Markdown GFM', () => {
  const table = {
    header: ['Nama', 'Kota', 'Skor'],
    aligns: ['left', 'center', 'right'],
    rows: [
      ['Ani', '中文', '90'],
      ['Budi', 'Jakarta', '8750'],
    ],
  };
  it('delimiter memakai alignment GFM ≥3 hyphen', () => {
    const md = buildMarkdownTable(table, stringWidth);
    const delim = md.split('\n')[1];
    assert.ok(delim.includes(':---'));
    assert.ok(delim.includes('---:'));
    assert.ok(delim.includes(':---:') || delim.includes(':--'));
  });
  it('padding memakai lebar tampilan: sel CJK (lebar 4) tidak kelebihan spasi', () => {
    const md = buildMarkdownTable(table, stringWidth);
    const lines = md.split('\n');
    // Semua baris harus punya lebar tampilan sama (rapi).
    const widths = lines.map((l) => stringWidth(l));
    assert.ok(widths.every((w) => w === widths[0]), `lebar baris tidak seragam: ${widths}`);
  });
  it('pipe dalam sel di-escape dan terbaca kembali utuh', () => {
    const t = { header: ['Kode'], aligns: ['none'], rows: [['a|b'], ['x `c|d` y']] };
    const md = buildMarkdownTable(t, stringWidth);
    assert.ok(md.includes('a\\|b'));
    const back = parseMarkdownTable(md);
    assert.equal(back.rows[0][0], 'a|b');
    assert.equal(back.rows[1][0], 'x `c|d` y');
  });
  it('line break dalam sel menjadi <br> dan kembali menjadi newline', () => {
    assert.equal(escapeCell('satu\ndua'), 'satu<br>dua');
    const t = { header: ['T'], aligns: ['none'], rows: [['satu\ndua']] };
    const back = parseMarkdownTable(buildMarkdownTable(t, stringWidth));
    assert.equal(back.rows[0][0], 'satu\ndua');
  });
  it('format ulang tabel berantakan menjadi rapi dan stabil', () => {
    const messy = '| Nama | Skor |\n| --- | ---: |\n| Ani | 90 |\n| Budiman | 8750 |';
    const once = formatMarkdownTable(messy, stringWidth);
    assert.ok(once);
    assert.equal(formatMarkdownTable(once, stringWidth), once);
    assert.equal(parseMarkdownTable(once).aligns[1], 'right');
  });
  it('CSV round-trip: tabel → CSV → parse → tabel sama (dengan koma & kutip dalam sel)', () => {
    const t = {
      header: ['Nama', 'Catatan'],
      aligns: ['none', 'none'],
      rows: [['Ani', 'halo, dunia'], ['Budi', 'dia berkata "hai"']],
    };
    const csv = tableToCsv(t);
    const back = csvToTable(csv);
    assert.deepEqual(back.header, t.header);
    assert.deepEqual(back.rows, t.rows);
  });
  it('impor CSV memakai parser RFC 4180 (koma di dalam kutip tidak membelah)', () => {
    const t = csvToTable('"a,b",c\n"1","2"');
    assert.deepEqual(t.header, ['a,b', 'c']);
    assert.deepEqual(t.rows, [['1', '2']]);
  });
  it('ekspor JSON dan HTML', () => {
    const objs = JSON.parse(tableToJson(table));
    assert.equal(objs[0]['Nama'], 'Ani');
    const html = tableToHtml(table);
    assert.ok(html.startsWith('<table>') && html.includes('<th'));
    assert.ok(html.includes('text-align:right'));
  });
  it('impor JSON array objek', () => {
    const t = jsonToTable('[{"a":1,"b":2},{"a":3,"b":4}]');
    assert.deepEqual(t.header, ['a', 'b']);
    assert.deepEqual(t.rows, [['1', '2'], ['3', '4']]);
  });
});
