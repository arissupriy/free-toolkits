#!/usr/bin/env node
// Asersi dataset UCD 18.0.0 untuk #81 Unicode Inspector (build-time,
// Delta 05-09 — pola asersi dataset ASVS #168 / wordlist BIP39 #66).
//
// Sumber (satu-satunya yang resmi): unicode.org Public/18.0.0/ucd/
// (UnicodeData.txt, Blocks.txt, Scripts.txt, DerivedCoreProperties.txt),
// diturunkan menjadi TSV ringkas oleh scripts/build-ucd-data.mjs dan
// di-vendor ke src/data/ucd/. Hash + jumlah entri terpin di bawah.
//
// GERBANG MENGIKAT: hash harus cocok persis DAN jumlah entri tepat.
// Bila tidak, skrip gagal (exit 1) dan build berhenti — pembaruan versi
// dataset adalah pekerjaan eksplisit mengikuti rilis Unicode tahunan:
// unduh UCD baru, jalankan generator, perbarui pin di sini dengan sadar.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const PINNED = {
  'names.tsv': {
    entries: 41319,
    sha256: 'd26de723acc4c73edb79bb3f993766f063aee93fea3e51ec1135be6b64dd9ebc',
  },
  'blocks.tsv': {
    entries: 353,
    sha256: '3507862ba3d176f766dd840c34cbed155c194d9d5b2d965a00cff76fb3fd191b',
  },
  'scripts.tsv': {
    entries: 2321,
    sha256: 'f2690f6199711cddec6e3773d2ac756920826d5f7e4308823415f08bcf0a1034',
  },
  'dcp.tsv': {
    entries: 27,
    sha256: '6625a1cc1ae610fb9cac8df2b91ac26e135eb3638fae75569d36fe4d46be39d1',
  },
};

function fail(msg) {
  console.error(`check-ucd-data: GAGAL — ${msg}`);
  process.exit(1);
}

for (const [file, pin] of Object.entries(PINNED)) {
  const raw = readFileSync(path.join(root, 'src', 'data', 'ucd', file));
  const sha = createHash('sha256').update(raw).digest('hex');
  if (sha !== pin.sha256) {
    fail(`${file} berubah (sha256 ${sha}) — dataset UCD hanya boleh berubah lewat regenerasi sadar dari unicode.org + pembaruan pin.`);
  }
  const entries = raw.toString('utf8').split('\n').filter((l) => l && !l.startsWith('#')).length;
  if (entries !== pin.entries) {
    fail(`${file} berisi ${entries} entri, diharapkan tepat ${pin.entries}.`);
  }
  console.log(`check-ucd-data: OK — ${file} ${entries} entri, sha256 ${sha.slice(0, 12)}…`);
}
console.log('check-ucd-data: dataset UCD 18.0.0 utuh (names + blocks + scripts + dcp).');
