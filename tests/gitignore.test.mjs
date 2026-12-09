// Tes #123: dataset subset .gitignore beku + perakit
// src/lib/devops-pipeline/gitignore.ts.
// Aturan yang dikunci (delta 08-12, Jebakan 14 & 15):
// - Manifes dataset konsisten dengan berkas tervendor: setiap
//   template punya path sumber, hash cocok dengan isi, lisensi
//   CC0-1.0 (BUKAN MIT), commit terkunci, hitungan tree = berkas
//   tree.txt (316 pada pembekuan 2026-12-09).
// - Gabung mempertahankan URUTAN pilihan; negasi TIDAK PERNAH
//   dibuang dedupe dan tetap sesudah pola umumnya; dedupe hanya
//   membuang baris non-negasi yang persis sama.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { composeGitignore, explainPattern } from '../src/lib/devops-pipeline/gitignore.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dataset = JSON.parse(readFileSync(path.join(root, 'src', 'data', 'gitignore-templates.json'), 'utf8'));
const SRC = path.join(root, 'scripts', 'data', 'gitignore-source');

describe('gitignore (#123) — manifes ↔ berkas tervendor', () => {
  it('meta: sumber, commit terkunci, lisensi CC0-1.0, tanggal beku', () => {
    assert.equal(dataset.meta.source, 'https://github.com/github/gitignore');
    assert.equal(dataset.meta.commit, '34e7fdd2349595fbbdfa2fb4958a1bd2fb0d9303');
    assert.equal(dataset.meta.license, 'CC0-1.0');
    assert.equal(dataset.meta.frozenAt, '2026-12-09');
  });
  it('hitungan tree dari tree.txt tervendor = meta.treeCount (bukan angka kutipan)', () => {
    const tree = readFileSync(path.join(SRC, 'tree.txt'), 'utf8').split('\n').filter(Boolean);
    assert.equal(tree.length, dataset.meta.treeCount);
    assert.equal(dataset.meta.treeCount, 316);
    for (const t of dataset.templates) assert.ok(tree.includes(t.sourcePath), `${t.sourcePath} harus ada di tree`);
  });
  it('setiap template: berkas tervendor ada & sha256 cocok dengan isi dataset', () => {
    assert.equal(dataset.templates.length, dataset.meta.subsetCount);
    assert.equal(dataset.meta.subsetCount, 50);
    for (const t of dataset.templates) {
      const file = path.join(SRC, 'templates', t.sourcePath);
      assert.ok(existsSync(file), `hilang: ${t.sourcePath}`);
      const buf = readFileSync(file);
      assert.equal(createHash('sha256').update(buf).digest('hex'), t.sha256, `hash menyimpang: ${t.sourcePath}`);
      assert.equal(buf.toString('utf8'), t.content);
      assert.equal(buf.length, t.bytes);
    }
  });
  it('LICENSE tervendor adalah CC0', () => {
    assert.ok(readFileSync(path.join(SRC, 'LICENSE'), 'utf8').startsWith('CC0 1.0 Universal'));
  });
});

describe('gitignore (#123) — aturan gabung (Jebakan 15)', () => {
  const mini = {
    meta: dataset.meta,
    templates: [
      { id: 'a', name: 'A', category: 'X', sourcePath: 'A.gitignore', sha256: '', bytes: 0, content: '# A\n*.log\nbuild/\n' },
      { id: 'b', name: 'B', category: 'X', sourcePath: 'B.gitignore', sha256: '', bytes: 0, content: '# B\n*.log\n!important.log\n!important.log\ntemp/\n' },
    ],
  };
  it('urutan pilihan dipertahankan; header sumber per bagian', () => {
    const out = composeGitignore(mini, ['b', 'a']);
    assert.ok(out.text.indexOf('### B ###') < out.text.indexOf('### A ###'));
    assert.ok(out.text.includes('# Sumber: B.gitignore'));
    assert.equal(out.sections.length, 2);
    assert.equal(out.sections[0].id, 'b');
  });
  it('dedupe membuang non-negasi persis; NEGASI bertahan — termasuk yang terduplikasi — dan tetap sesudah pola umumnya', () => {
    const out = composeGitignore(mini, ['a', 'b']);
    const lines = out.text.split('\n');
    assert.equal(lines.filter((l) => l === '*.log').length, 1, '*.log kedua (dari B) harus ter-dedupe');
    assert.equal(lines.filter((l) => l === '!important.log').length, 2, 'negasi tidak pernah dibuang dedupe');
    assert.ok(lines.indexOf('!important.log') > lines.indexOf('*.log'), 'negasi tetap sesudah pola umumnya');
    assert.deepEqual(out.duplicatesRemoved, ['*.log']);
    assert.equal(out.patternCount, 5); // *.log, build/, !important.log x2, temp/
  });
  it('pola kustom menjadi bagian terakhir; kosong tidak membuat bagian', () => {
    const withCustom = composeGitignore(mini, ['a'], 'dist/\n.env\n');
    assert.equal(withCustom.sections[withCustom.sections.length - 1].id, 'custom');
    assert.ok(withCustom.text.includes('### Pola kustom ###'));
    const noCustom = composeGitignore(mini, ['a'], '  \n');
    assert.equal(noCustom.sections.length, 1);
  });
  it('dataset nyata: Node + macOS terakit dengan bagian & hitungan konsisten', () => {
    const out = composeGitignore(dataset, ['node', 'macos']);
    assert.equal(out.sections.length, 2);
    assert.ok(out.patternCount > 30);
    assert.ok(out.text.includes('node_modules'));
    assert.ok(out.text.includes('.DS_Store'));
    const nodeSection = out.sections[0];
    assert.ok(out.text.split('\n')[nodeSection.startLine - 1].startsWith('### Node.js'));
  });
  it('explainPattern mengenali bentuk pola', () => {
    assert.equal(explainPattern('!penting.log').kind, 'negation');
    assert.equal(explainPattern('build/').kind, 'directory');
    assert.equal(explainPattern('/dist').kind, 'anchored');
    assert.equal(explainPattern('*.log').kind, 'glob');
    assert.equal(explainPattern('README.md').kind, 'plain');
  });
});
