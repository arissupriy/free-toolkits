#!/usr/bin/env node
// Generator dataset UCD 18.0.0 untuk #81 Unicode Inspector (Delta 05-09).
//
// Sumber (satu-satunya yang resmi): unicode.org, direktori Public/18.0.0/ucd/
//   https://www.unicode.org/Public/18.0.0/ucd/UnicodeData.txt   (2.243.593 B)
//   https://www.unicode.org/Public/18.0.0/ucd/Blocks.txt
//   https://www.unicode.org/Public/18.0.0/ucd/Scripts.txt
//   https://www.unicode.org/Public/18.0.0/ucd/DerivedCoreProperties.txt
//
// Skrip ini adalah alat SATU KALI (tidak masuk rantai build): ia menurunkan
// dataset ringkas yang di-vendor ke src/data/ucd/ dari berkas UCD mentah.
// Yang menjaga dataset di rantai build adalah scripts/check-ucd-data.mjs
// (asersi hash + jumlah entri, pola ASVS/BIP39).
//
// Usage: node scripts/build-ucd-data.mjs <dir-ucd-mentah>
//
// Format keluaran (TSV, hex huruf besar tanpa awalan 0x):
//   names.tsv   : CP\tNAMA\tGC            — code point bernama tunggal
//                 LO..HI\t@ALGO:JENIS\tGC — rentang nama algoritmik
//                                        (CJK | HANGUL | TANGUT | JURCHEN | SEAL)
//                 LO..HI\t@NONE\tGC       — rentang tanpa nama (surrogate,
//                                        private use) — nama TIDAK dikarang
//                 Karakter <control> memakai nama bidang-10 UnicodeData
//                 (nama 1.0, mis. NULL) karena bidang namanya "<control>".
//   blocks.tsv  : LO..HI\tNama Blok
//   scripts.tsv : LO..HI\tNama Skrip
//   dcp.tsv     : LO..HI                  — Default_Ignorable_Code_Point saja
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcDir = process.argv[2];
if (!srcDir) {
  console.error('usage: node scripts/build-ucd-data.mjs <dir-ucd-mentah>');
  process.exit(1);
}
const outDir = path.join(root, 'src', 'data', 'ucd');
mkdirSync(outDir, { recursive: true });

const hex = (n) => n.toString(16).toUpperCase().padStart(4, '0');
const read = (f) => readFileSync(path.join(srcDir, f), 'utf8');

// --- names.tsv dari UnicodeData.txt ---
const ALGO_KIND = (label) => {
  if (/^<CJK Ideograph/.test(label)) return 'CJK';
  if (/^<Hangul Syllable/.test(label)) return 'HANGUL';
  if (/^<Tangut Ideograph/.test(label)) return 'TANGUT';
  if (/^<Jurchen Character/.test(label)) return 'JURCHEN';
  if (/^<Seal Character/.test(label)) return 'SEAL';
  return null;
};
const nameLines = [];
let pendingRange = null; // {start, label, gc}
let namedSingles = 0;
let algoRanges = 0;
for (const line of read('UnicodeData.txt').split('\n')) {
  if (!line.trim()) continue;
  const f = line.split(';');
  const cp = parseInt(f[0], 16);
  const name = f[1];
  const gc = f[2];
  if (name.endsWith(', First>')) {
    pendingRange = { start: cp, label: name, gc };
    continue;
  }
  if (name.endsWith(', Last>')) {
    if (!pendingRange) throw new Error(`Last tanpa First di ${f[0]}`);
    const kind = ALGO_KIND(pendingRange.label);
    if (kind) {
      nameLines.push(`${hex(pendingRange.start)}..${hex(cp)}\t@ALGO:${kind}\t${gc}`);
      algoRanges++;
    } else {
      // Surrogate / private use: rentang tanpa nama resmi.
      nameLines.push(`${hex(pendingRange.start)}..${hex(cp)}\t@NONE\t${gc}`);
    }
    pendingRange = null;
    continue;
  }
  if (name === '<control>') {
    // Bidang 10 = nama Unicode 1.0 (NULL, START OF HEADING, ...).
    nameLines.push(`${hex(cp)}\t${f[9]}\t${gc}`);
    namedSingles++;
    continue;
  }
  nameLines.push(`${hex(cp)}\t${name}\t${gc}`);
  namedSingles++;
}

// --- blocks.tsv dari Blocks.txt ---
const blockLines = [];
for (const line of read('Blocks.txt').split('\n')) {
  const m = line.match(/^([0-9A-F]+)\.\.([0-9A-F]+);\s*(.+)$/);
  if (m) blockLines.push(`${m[1]}..${m[2]}\t${m[3].trim()}`);
}

// --- scripts.tsv dari Scripts.txt ---
const scriptLines = [];
for (const line of read('Scripts.txt').split('\n')) {
  const clean = line.split('#')[0].trim();
  if (!clean) continue;
  const m = clean.match(/^([0-9A-F]+)(?:\.\.([0-9A-F]+))?\s*;\s*(\w+)$/);
  if (!m) throw new Error(`baris Scripts.txt tidak dikenal: ${line}`);
  scriptLines.push(`${m[1]}..${m[2] ?? m[1]}\t${m[3]}`);
}

// --- dcp.tsv dari DerivedCoreProperties.txt (hanya Default_Ignorable) ---
const dcpLines = [];
for (const line of read('DerivedCoreProperties.txt').split('\n')) {
  const clean = line.split('#')[0].trim();
  if (!clean) continue;
  const m = clean.match(/^([0-9A-F]+)(?:\.\.([0-9A-F]+))?\s*;\s*Default_Ignorable_Code_Point$/);
  if (m) dcpLines.push(`${m[1]}..${m[2] ?? m[1]}`);
}

const HEADER = '# Dataset turunan UCD 18.0.0 (unicode.org) — dihasilkan scripts/build-ucd-data.mjs; dijaga scripts/check-ucd-data.mjs\n';
// Scripts.txt tersusun per seksi nama skrip (bukan global menurut code
// point) — semua keluaran WAJIB diurutkan menurut awal rentang agar
// pencarian biner di klien benar.
const byLo = (a, b) => parseInt(a.split('\t')[0], 16) - parseInt(b.split('\t')[0], 16);
const files = {
  'names.tsv': nameLines.sort(byLo),
  'blocks.tsv': blockLines.sort(byLo),
  'scripts.tsv': scriptLines.sort(byLo),
  'dcp.tsv': dcpLines.sort(byLo),
};
for (const [file, lines] of Object.entries(files)) {
  const body = HEADER + lines.join('\n') + '\n';
  writeFileSync(path.join(outDir, file), body);
  const sha = createHash('sha256').update(body).digest('hex');
  console.log(`${file}: ${lines.length} entri, ${Buffer.byteLength(body)} B, sha256 ${sha}`);
}
console.log(`names: ${namedSingles} bernama tunggal + ${algoRanges} rentang algoritmik`);
