#!/usr/bin/env node
// Impor dataset OWASP ASVS 5.0.0 dari CSV resmi (build-time, Delta 12-07).
//
// Sumber (satu-satunya yang resmi):
//   https://github.com/OWASP/ASVS/raw/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv
//   Tag v5.0.0, rilis 30 Mei 2025. Lisensi CC BY-SA 4.0.
//   Salinan CSV di-vendor di scripts/data/asvs-5.0.0_en.csv (sha256
//   98c8fe911b9edb403af8ee05d3ce8201ecac2659e313b053890a62847cdcf680)
//   agar build tidak bergantung pada jaringan saat build.
// Keluaran: src/data/asvs-5.0.0.json (terstruktur per bab → seksi → item).
//
// GERBANG MENGIKAT: impor HARUS menghasilkan TEPAT 345 item, 17 bab, dan
// 345 req_id berbeda. Bila tidak, skrip gagal (exit 1) dan build berhenti —
// jangan pernah commit dataset parsial, jangan tambah/kurangi item, jangan
// ganti ke sumber tidak resmi. ID tampil memakai format huruf kecil `v`
// (mis. V1.2.5 -> v5.0.0-1.2.5).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const CSV_PATH = path.join(root, 'scripts', 'data', 'asvs-5.0.0_en.csv');
const OUT_PATH = path.join(root, 'src', 'data', 'asvs-5.0.0.json');
const EXPECTED_ITEMS = 345;
const EXPECTED_CHAPTERS = 17;
const EXPECTED_SHA256 = '98c8fe911b9edb403af8ee05d3ce8201ecac2659e313b053890a62847cdcf680';
const SOURCE_URL = 'https://github.com/OWASP/ASVS/raw/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv';

function fail(msg) {
  console.error(`import-asvs: GAGAL — ${msg}`);
  process.exit(1);
}

// Parser CSV RFC 4180 minimal: field ber-quote boleh berisi koma, kutip
// ganda ("") dan baris baru; baris berakhir CR/LF atau LF.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let i = 0;
  const pushField = () => { row.push(field); field = ''; };
  const pushRow = () => { pushField(); rows.push(row); row = []; };
  while (i < text.length) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        quoted = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"') { quoted = true; i++; continue; }
    if (c === ',') { pushField(); i++; continue; }
    if (c === '\r') { if (text[i + 1] === '\n') i++; pushRow(); i++; continue; }
    if (c === '\n') { pushRow(); i++; continue; }
    field += c; i++;
  }
  if (quoted) fail('CSV berakhir di dalam field ber-quote (file rusak).');
  if (field !== '' || row.length > 0) pushRow();
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

const raw = readFileSync(CSV_PATH);
const sha = createHash('sha256').update(raw).digest('hex');
if (sha !== EXPECTED_SHA256) {
  fail(`sha256 CSV sumber berubah (${sha}) — verifikasi ulang sumber resmi sebelum melanjutkan.`);
}
const rows = parseCsv(raw.toString('utf8'));
const header = rows[0];
const wantHeader = ['chapter_id', 'chapter_name', 'section_id', 'section_name', 'req_id', 'req_description', 'L'];
if (header.length !== wantHeader.length || !wantHeader.every((h, k) => header[k] === h)) {
  fail(`header CSV tidak sesuai ekspektasi: ${JSON.stringify(header)}`);
}

const chapters = new Map();
const seenIds = new Set();
let items = 0;
for (const r of rows.slice(1)) {
  const [chapterId, chapterName, sectionId, sectionName, reqId, reqDescription, level] = r;
  if (!/^V\d+$/.test(chapterId)) fail(`chapter_id tidak valid: ${chapterId}`);
  if (!/^V\d+\.\d+$/.test(sectionId)) fail(`section_id tidak valid: ${sectionId}`);
  if (!/^V\d+\.\d+\.\d+$/.test(reqId)) fail(`req_id tidak valid: ${reqId}`);
  if (seenIds.has(reqId)) fail(`req_id duplikat: ${reqId}`);
  seenIds.add(reqId);
  if (!reqDescription || !reqDescription.trim()) fail(`deskripsi kosong: ${reqId}`);
  if (!['1', '2', '3'].includes(level)) fail(`level tidak valid (${level}): ${reqId}`);
  if (!reqId.startsWith(chapterId + '.') || !reqId.startsWith(sectionId + '.')) {
    fail(`req_id ${reqId} tidak konsisten dengan bab/seksi ${chapterId}/${sectionId}`);
  }
  let ch = chapters.get(chapterId);
  if (!ch) {
    ch = { id: chapterId, name: chapterName, sections: new Map() };
    chapters.set(chapterId, ch);
  } else if (ch.name !== chapterName) {
    fail(`nama bab tidak konsisten untuk ${chapterId}`);
  }
  let sec = ch.sections.get(sectionId);
  if (!sec) {
    sec = { id: sectionId, name: sectionName, items: [] };
    ch.sections.set(sectionId, sec);
  } else if (sec.name !== sectionName) {
    fail(`nama seksi tidak konsisten untuk ${sectionId}`);
  }
  sec.items.push({ id: reqId, displayId: `v5.0.0-${reqId.slice(1)}`, description: reqDescription.trim(), level: Number(level) });
  items++;
}

if (items !== EXPECTED_ITEMS) {
  fail(`jumlah item ${items} ≠ ${EXPECTED_ITEMS} yang diharapkan — STOP, jangan pakai dataset parsial.`);
}
if (chapters.size !== EXPECTED_CHAPTERS) {
  fail(`jumlah bab ${chapters.size} ≠ ${EXPECTED_CHAPTERS} yang diharapkan.`);
}
const chapterNums = [...chapters.keys()].map((c) => Number(c.slice(1))).sort((a, b) => a - b);
for (let n = 1; n <= EXPECTED_CHAPTERS; n++) {
  if (chapterNums[n - 1] !== n) fail(`bab V${n} hilang dari dataset.`);
}

const out = {
  version: '5.0.0',
  source: SOURCE_URL,
  license: 'CC BY-SA 4.0',
  attribution: 'Based on OWASP ASVS 5.0.0 (CC BY-SA 4.0)',
  itemCount: items,
  chapterCount: chapters.size,
  chapters: [...chapters.values()].map((ch) => ({
    id: ch.id,
    name: ch.name,
    sections: [...ch.sections.values()],
  })),
};
mkdirSync(path.dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + '\n');
console.log(`import-asvs: OK — ${items} item, ${chapters.size} bab → ${path.relative(root, OUT_PATH)}`);
