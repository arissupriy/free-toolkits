#!/usr/bin/env node
// Pembekuan subset .gitignore #123 (delta 08-12, keputusan §7.5(b)
// konsep Kategori 8 — menutup U6/U7).
//
// Sumber (satu-satunya yang resmi): repo github/gitignore, lisensi
// CC0-1.0 (Jebakan 14 — BUKAN MIT), pada commit terkunci di bawah.
// Tree pada commit itu dihitung dari daftar path yang divendorkan
// (scripts/data/gitignore-source/tree.txt) — angka hasil hitungan
// itulah satu-satunya yang boleh diklaim; angka sekunder pihak lain
// (312) DILARANG dikutip. Isi template subset divendorkan apa adanya
// di scripts/data/gitignore-source/templates/<sourcePath>.
//
// Keluaran: src/data/gitignore-templates.json — manifes (sumber +
// commit + lisensi + hitungan tree) dan isi template, dihasilkan,
// tidak pernah diedit tangan.
//
// GERBANG: pembekuan GAGAL (exit 1) bila berkas template subset
// hilang dari vendor, tree.txt tidak konsisten dengan hitungan,
// LICENSE tervendor bukan CC0, atau id subset duplikat. Jangan
// pernah commit dataset parsial. Skrip dijalankan manual saat
// pembekuan — TIDAK dirangkai ke `npm run build` (pola NET-4).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GITIGNORE_SUBSET } from './data/gitignore-subset.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SRC_DIR = path.join(root, 'scripts', 'data', 'gitignore-source');
const OUT_PATH = path.join(root, 'src', 'data', 'gitignore-templates.json');

const SOURCE_REPO = 'https://github.com/github/gitignore';
const PINNED_COMMIT = '34e7fdd2349595fbbdfa2fb4958a1bd2fb0d9303';
const FROZEN_AT = '2026-12-09';

function fail(msg) {
  console.error(`freeze-gitignore: GAGAL — ${msg}`);
  process.exit(1);
}
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// 1. LICENSE tervendor harus CC0.
const license = readFileSync(path.join(SRC_DIR, 'LICENSE'), 'utf8');
if (!license.startsWith('CC0 1.0 Universal')) fail('LICENSE tervendor tidak diawali "CC0 1.0 Universal"');

// 2. Hitung tree dari daftar path tervendor.
const tree = readFileSync(path.join(SRC_DIR, 'tree.txt'), 'utf8').split('\n').filter(Boolean);
if (new Set(tree).size !== tree.length) fail('tree.txt mengandung path duplikat');
const treeCount = tree.length;

// 3. Setiap entri kurasi harus ada di tree DAN berkasnya tervendor.
const ids = new Set();
const templates = [];
let totalBytes = 0;
for (const entry of GITIGNORE_SUBSET) {
  if (ids.has(entry.id)) fail(`id subset duplikat: ${entry.id}`);
  ids.add(entry.id);
  if (!tree.includes(entry.sourcePath)) fail(`${entry.sourcePath} tidak ada di tree commit terkunci`);
  const file = path.join(SRC_DIR, 'templates', entry.sourcePath);
  if (!existsSync(file)) fail(`berkas template tidak tervendor: ${entry.sourcePath}`);
  const buf = readFileSync(file);
  if (buf.length === 0) fail(`template kosong: ${entry.sourcePath}`);
  totalBytes += buf.length;
  templates.push({ ...entry, sha256: sha256(buf), bytes: buf.length, content: buf.toString('utf8') });
}

const out = {
  meta: {
    source: SOURCE_REPO,
    commit: PINNED_COMMIT,
    license: 'CC0-1.0',
    frozenAt: FROZEN_AT,
    treeCount,
    subsetCount: templates.length,
    totalBytes,
  },
  templates,
};
writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + '\n');
console.log(`freeze-gitignore: OK — tree ${treeCount} template pada ${PINNED_COMMIT.slice(0, 7)}; subset ${templates.length} template, ${totalBytes} byte; lisensi CC0-1.0.`);
