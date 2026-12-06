import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatSqlText, beautifyText, SQL_DIALECTS, BEAUTIFY_LANGUAGES } from '../src/lib/dev-pipeline/format-engine.ts';

describe('format-engine (#45 SQL)', () => {
  it('formatSqlText memformat postgres + keywordCase upper', () => {
    const out = formatSqlText('select a, b from t where x=1 and y=2', 'postgresql', 'upper');
    assert.match(out, /^SELECT\n/);
    assert.match(out, /FROM\n/);
    assert.match(out, /WHERE/);
  });

  it('formatSqlText keywordCase lower', () => {
    const out = formatSqlText('SELECT a FROM t', 'mysql', 'lower');
    assert.match(out, /^select\n/);
  });

  it('formatSqlText keywordCase preserve', () => {
    const out = formatSqlText('SeLeCt a FrOm t', 'sqlite', 'preserve');
    assert.match(out, /SeLeCt/);
  });

  it('formatSqlText menolak dialek tak dikenal', () => {
    assert.throws(() => formatSqlText('select 1', 'oracle', 'upper'), /tidak dikenal/i);
  });

  it('formatSqlText menolak SQL kosong', () => {
    assert.throws(() => formatSqlText('   ', 'postgresql', 'upper'), /kosong/i);
  });

  it('SQL_DIALECTS berisi 15+ dialek termasuk yang disyaratkan konsep', () => {
    const ids = SQL_DIALECTS.map((d) => d.id);
    assert.ok(ids.length >= 15, `dialek ${ids.length}`);
    for (const need of ['postgresql', 'mysql', 'mariadb', 'sqlite', 'bigquery', 'transactsql']) {
      assert.ok(ids.includes(need), `dialek ${need} harus ada`);
    }
  });
});

describe('format-engine (#46 beautify)', () => {
  it('beautifyText JS (babel + estree)', async () => {
    const out = await beautifyText('const x={a:1,b:[1,2,3]}', 'js');
    assert.equal(out, 'const x = { a: 1, b: [1, 2, 3] };\n');
  });

  it('beautifyText TS', async () => {
    const out = await beautifyText('const x:number=1', 'ts');
    assert.equal(out, 'const x: number = 1;\n');
  });

  it('beautifyText CSS (postcss)', async () => {
    const out = await beautifyText('a{color:red}', 'css');
    assert.equal(out, 'a {\n  color: red;\n}\n');
  });

  it('beautifyText HTML', async () => {
    const out = await beautifyText('<div><p>x</p></div>', 'html');
    assert.match(out, /<div>/);
    assert.match(out, /<p>x<\/p>/);
  });

  it('beautifyText menolak bahasa tak dikenal', async () => {
    await assert.rejects(() => beautifyText('x', 'python'), /bahasa/i);
  });

  it('beautifyText menolak kode JS sintaks rusak', async () => {
    await assert.rejects(() => beautifyText('const x = {', 'js'), /Unexpected|SyntaxError/i);
  });

  it('BEAUTIFY_LANGUAGES berisi html/css/js/ts', () => {
    assert.deepEqual(
      BEAUTIFY_LANGUAGES.map((l) => l.id).sort(),
      ['css', 'html', 'js', 'ts'],
    );
  });
});
