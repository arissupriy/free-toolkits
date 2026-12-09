#!/usr/bin/env node
// Pembekuan dataset referensi HTTP #118 (delta 08-09, keputusan §7.3
// konsep Kategori 8 — menutup U1, menetapkan U2).
//
// Sumber (satu-satunya yang resmi):
//   IANA HTTP Status Code Registry (XML)
//     https://www.iana.org/assignments/http-status-codes/http-status-codes.xml
//   IANA HTTP Field Name Registry (XML)
//     https://www.iana.org/assignments/http-fields/http-fields.xml
// Kedua snapshot di-vendor di scripts/data/iana-snapshot/ agar dataset
// dapat diaudit dan dibekukan ulang tanpa menebak. Keluaran:
// src/data/http-reference.json — fakta registry (kode/nama/referensi/
// status) HANYA dari snapshot; teks pedagogis dari
// scripts/data/http-reference-curation.mjs (ditulis dari RFC, Jebakan 3).
//
// CEK ULANG 104 (kewajiban delta 08-09): pada snapshot riset, registrasi
// provisional 104 berkedaluwarsa tertera 13 Nov 2026. Skrip ini MEMBACA
// status 104 dari berkas snapshot yang dibekukan dan mencatat hasilnya
// di meta.recheck104; 104 tidak pernah disajikan sebagai kode stabil —
// kind-nya "temporary" mengikuti teks registry apa adanya.
//
// GERBANG: pembekuan GAGAL (exit 1) bila kurasi tidak cocok dengan
// snapshot (kode/field tak ada, referensi menyimpang), label 418/306
// bukan (Unused), himpunan cacheable menyimpang dari RFC 9111, atau
// hitungan tidak konsisten. Jangan pernah commit dataset parsial.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATUS_PEDAGOGY, FIELD_PEDAGOGY, CACHEABLE_BY_DEFAULT } from './data/http-reference-curation.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SNAP_DIR = path.join(root, 'scripts', 'data', 'iana-snapshot');
const STATUS_XML = path.join(SNAP_DIR, 'http-status-codes.xml');
const FIELDS_XML = path.join(SNAP_DIR, 'http-fields.xml');
const OUT_PATH = path.join(root, 'src', 'data', 'http-reference.json');

const STATUS_URL = 'https://www.iana.org/assignments/http-status-codes/http-status-codes.xml';
const FIELDS_URL = 'https://www.iana.org/assignments/http-fields/http-fields.xml';

function fail(msg) {
  console.error(`freeze-http-reference: GAGAL — ${msg}`);
  process.exit(1);
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// Ekstraksi record registry IANA: struktur XML registry teratur
// (<record><value/><description|status/><xref .../></record>).
function parseRecords(xml) {
  const records = [];
  const re = /<record(?:\s[^>]*)?>([\s\S]*?)<\/record>/g;
  let m;
  while ((m = re.exec(xml)) !== null) records.push(m[1]);
  return records;
}
function tagText(block, tag) {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : null;
}
function parseXrefs(block) {
  const out = [];
  const re = /<xref\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/xref>)/g;
  let m;
  while ((m = re.exec(block)) !== null) {
    const attrs = {};
    for (const a of m[1].matchAll(/(\w+)="([^"]*)"/g)) attrs[a[1]] = a[2];
    out.push({ type: attrs.type ?? '', data: (attrs.data ?? '').trim(), section: attrs.section ?? '' });
  }
  return out;
}
function formatReference(xref) {
  if (!xref) return '';
  if (xref.type === 'rfc') {
    const num = xref.data.replace(/^rfc/i, '');
    return xref.section ? `RFC ${num} §${xref.section}` : `RFC ${num}`;
  }
  return xref.data; // draft / uri: apa adanya dari registry
}
function registryUpdated(xml) {
  const m = xml.match(/<updated>(\d{4}-\d{2}-\d{2})<\/updated>/);
  return m ? m[1] : null;
}

// Alias pencarian untuk entri khusus — nama historis yang dicari
// pengguna, BUKAN nama registry (registry tetap otoritatif di `name`).
const STATUS_ALIASES = {
  306: 'Switch Proxy (nama historis RFC 2616 — sudah tidak berlaku)',
  418: "I'm a teapot (nama lelucon RFC 2324 — bukan nama registry)",
};

// ---------- Status codes ----------
const statusXmlBuf = readFileSync(STATUS_XML);
const statusXml = statusXmlBuf.toString('utf8');
const statusRecords = parseRecords(statusXml);
const statusCodes = [];
for (const block of statusRecords) {
  const value = tagText(block, 'value');
  const desc = tagText(block, 'description');
  if (!value || !desc) fail(`record status tanpa value/description: ${block.slice(0, 80)}`);
  if (desc === 'Unassigned') continue; // rentang tak terdaftar — bukan entri
  if (!/^\d+$/.test(value)) fail(`value status bukan kode tunggal: ${value} (${desc})`);
  const code = Number(value);
  const ref = formatReference(parseXrefs(block)[0]);
  let name = desc;
  let kind = 'standard';
  let registryNote = null;
  if (desc === '(Unused)') {
    kind = 'unused';
  } else if (desc.includes('(TEMPORARY')) {
    kind = 'temporary';
    name = desc.slice(0, desc.indexOf(' (TEMPORARY')).trim();
    registryNote = desc.slice(desc.indexOf('(') + 1, desc.lastIndexOf(')')).trim();
  } else if (desc.includes('(OBSOLETED)')) {
    kind = 'obsoleted';
    name = desc.slice(0, desc.indexOf(' (OBSOLETED)')).trim();
    registryNote = 'OBSOLETED';
  }
  const ped = STATUS_PEDAGOGY[code];
  if (!ped) fail(`kode ${code} (${desc}) ada di snapshot tetapi tidak punya kurasi pedagogis.`);
  const entry = {
    code,
    name,
    reference: ref,
    kind,
    summary: ped.s,
    usage: ped.u,
  };
  if (registryNote) entry.registryNote = registryNote;
  if (STATUS_ALIASES[code]) entry.alias = STATUS_ALIASES[code];
  if (CACHEABLE_BY_DEFAULT.includes(code)) entry.cacheableByDefault = true;
  statusCodes.push(entry);
}
statusCodes.sort((a, b) => a.code - b.code);

// Kurasi tidak boleh memuat kode di luar snapshot (Jebakan 3).
for (const key of Object.keys(STATUS_PEDAGOGY)) {
  if (!statusCodes.some((e) => e.code === Number(key))) {
    fail(`kurasi memuat kode ${key} yang tidak ada di snapshot IANA.`);
  }
}
// Label khusus wajib persis (Jebakan 2).
for (const code of [306, 418]) {
  const e = statusCodes.find((x) => x.code === code);
  if (!e || e.kind !== 'unused' || e.name !== '(Unused)') fail(`kode ${code} harus berlabel (Unused)/dicadangkan persis seperti registry.`);
}
const e103 = statusCodes.find((x) => x.code === 103);
if (!e103 || e103.reference !== 'RFC 8297') fail('103 harus informasional dengan referensi RFC 8297.');
const e104 = statusCodes.find((x) => x.code === 104);
if (!e104) fail('104 tidak ditemukan di snapshot — periksa berkas snapshot.');
if (e104.kind !== 'temporary') fail(`104 pada snapshot ini ber-kind "${e104.kind}", bukan temporary — hentikan dan laporkan perubahan registry.`);

// Himpunan cacheable harus tepat himpunan RFC 9111.
const cacheableInData = statusCodes.filter((e) => e.cacheableByDefault).map((e) => e.code);
if (JSON.stringify(cacheableInData) !== JSON.stringify([...CACHEABLE_BY_DEFAULT].sort((a, b) => a - b))) {
  fail('himpunan cacheableByDefault menyimpang dari RFC 9111.');
}

// ---------- Fields ----------
const fieldsXmlBuf = readFileSync(FIELDS_XML);
const fieldsXml = fieldsXmlBuf.toString('utf8');
const fieldRecords = parseRecords(fieldsXml);
const fields = [];
for (const block of fieldRecords) {
  const name = tagText(block, 'value');
  const status = tagText(block, 'status');
  if (!name || !status) fail(`record field tanpa value/status: ${block.slice(0, 80)}`);
  const entry = {
    name,
    status: status.toLowerCase(),
    reference: formatReference(parseXrefs(block)[0]),
  };
  const ped = FIELD_PEDAGOGY[name];
  if (ped) entry.curated = { direction: ped.direction, summary: ped.summary, example: ped.example, pitfall: ped.pitfall };
  fields.push(entry);
}
fields.sort((a, b) => a.name.localeCompare(b.name));
for (const name of Object.keys(FIELD_PEDAGOGY)) {
  if (!fields.some((f) => f.name === name)) fail(`kurasi field "${name}" tidak ada di snapshot IANA.`);
}
const curatedCount = fields.filter((f) => f.curated).length;

// ---------- Meta + keluaran ----------
const retrieved = new Date().toISOString().slice(0, 10);
const dataset = {
  meta: {
    dataset: 'http-reference',
    tool: '#118 HTTP Status Code & Header Reference Lookup',
    retrieved,
    sources: [
      {
        id: 'status-codes',
        name: 'IANA HTTP Status Code Registry',
        url: STATUS_URL,
        snapshotFile: 'scripts/data/iana-snapshot/http-status-codes.xml',
        registryUpdated: registryUpdated(statusXml),
        sha256: sha256(statusXmlBuf),
      },
      {
        id: 'field-names',
        name: 'IANA HTTP Field Name Registry',
        url: FIELDS_URL,
        snapshotFile: 'scripts/data/iana-snapshot/http-fields.xml',
        registryUpdated: registryUpdated(fieldsXml),
        sha256: sha256(fieldsXmlBuf),
      },
    ],
    statusEntries: statusCodes.length,
    fieldEntries: fields.length,
    curatedFields: curatedCount,
    recheck104:
      `Cek ulang pada snapshot ${registryUpdated(statusXml)}: 104 tetap tercatat sebagai registrasi TEMPORARY — "${e104.name}", catatan registry "${e104.registryNote}", referensi ${e104.reference}. ` +
      'Registrasi provisionalnya TIDAK kedaluwarsa: ia diperpanjang (extension registered 2026-12-08) dengan kedaluwarsa baru 2027-11-13. ' +
      'Sesuai delta 08-09, 104 disajikan berlabel sementara (kind "temporary"), BUKAN sebagai kode stabil.',
    curationNote:
      `Penjelasan pedagogis penuh ditulis untuk ${curatedCount} field terkurasi (daftar eksplisit di scripts/data/http-reference-curation.mjs); ` +
      `${fields.length} field registry tetap ditampilkan dengan fakta registry-nya (nama, status, referensi). Dataset ini TIDAK mengklaim menjelaskan "semua header" (U2).`,
  },
  statusCodes,
  fields,
};

writeFileSync(OUT_PATH, JSON.stringify(dataset, null, 2) + '\n', 'utf8');
console.log(`freeze-http-reference: OK — ${statusCodes.length} kode status, ${fields.length} field (${curatedCount} terkurasi), snapshot status ${registryUpdated(statusXml)}, field ${registryUpdated(fieldsXml)}.`);
console.log(`  sha256 status: ${sha256(statusXmlBuf)}`);
console.log(`  sha256 fields: ${sha256(fieldsXmlBuf)}`);
console.log(`  104: kind=${e104.kind} — ${e104.registryNote}`);
