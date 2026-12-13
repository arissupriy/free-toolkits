// Freeze dataset kode wilayah KAR-6 (gerbang U-4).
// Sumber hukum: Kepmendagri 300.2.2-2138/2025 (25 Apr 2025) tentang
// Pemberian dan Pemutakhiran Kode, Data Wilayah Administrasi
// Pemerintahan, dan Pulau (amandemen 300.2.2-2430/2025 hanya pulau).
// Transkripsi mesin-readable: Indonesia Region API (proyek independen,
// BUKAN API resmi Kemendagri) yang menurunkan kode+nama dari dokumen
// resmi tersebut dengan provenansi halaman sumber per record; proyek
// itu tidak mengklaim lisensi atas data pemerintahnya. Yang dibekukan
// di sini hanya fakta kode+nama (tanpa koordinat/geometri/kode pos).
// Build TIDAK menjalankan skrip ini dan tidak pernah fetch.
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASE = 'https://indonesia-region.caturseptian.site/api/v1';
const fail = (m) => { console.error('FREEZE GAGAL:', m); process.exit(1); };
async function get(name) {
  const res = await fetch(`${BASE}/${name}`);
  if (!res.ok) fail(`${name} HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return { json: JSON.parse(buf.toString('utf8')), sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length };
}
const meta = await get('meta.json');
if (meta.json.dataset_version !== 'kepmendagri-300.2.2-2138-2025+2430-2025') fail(`versi dataset berubah: ${meta.json.dataset_version}`);
const prov = await get('provinces.json');
const kab = await get('regencies.json');
const kec = await get('districts.json');
// Bunyi rekap Kepmendagri: 38 provinsi, 416 kabupaten + 98 kota, 7.285 kecamatan.
if (prov.json.length !== 38) fail(`provinsi ${prov.json.length} != 38`);
if (kab.json.filter((r) => r.type === 'kabupaten').length !== 416) fail('kabupaten != 416');
if (kab.json.filter((r) => r.type === 'kota').length !== 98) fail('kota != 98');
if (kec.json.length !== 7285) fail(`kecamatan ${kec.json.length} != 7285`);
const strip = (rows, re) => rows.map((r) => {
  const code = r.code.replaceAll('.', '');
  if (!re.test(code) || !r.name?.trim()) fail(`record janggal ${JSON.stringify(r).slice(0, 120)}`);
  return [code, r.name.trim()];
}).sort((a, b) => a[0].localeCompare(b[0]));
const provinsi = strip(prov.json, /^\d{2}$/);
const kabkota = strip(kab.json, /^\d{4}$/);
const kecamatan = strip(kec.json, /^\d{6}$/);
for (const [label, rows] of [['provinsi', provinsi], ['kabkota', kabkota], ['kecamatan', kecamatan]]) {
  if (new Set(rows.map((r) => r[0])).size !== rows.length) fail(`${label} kode duplikat`);
}
const provSet = new Set(provinsi.map((r) => r[0]));
const kabSet = new Set(kabkota.map((r) => r[0]));
for (const [c] of kabkota) if (!provSet.has(c.slice(0, 2))) fail(`kabkota ${c} provinsi induk tak ada`);
for (const [c] of kecamatan) if (!kabSet.has(c.slice(0, 4))) fail(`kecamatan ${c} kab/kota induk tak ada`);
// Sampel silang yang dikenal dari dokumen resmi (Jakarta Pusat/Gambir).
const find = (rows, c) => rows.find((r) => r[0] === c)?.[1];
if (!/Jakarta/.test(find(provinsi, '31') ?? '')) fail('sampel provinsi 31 bukan Jakarta');
if (!/Jakarta Pusat/.test(find(kabkota, '3171') ?? '')) fail('sampel 3171 bukan Jakarta Pusat');
if (find(kecamatan, '317101') !== 'Gambir') fail('sampel 317101 bukan Gambir');
const out = {
  meta: {
    dataset: 'kode-wilayah',
    frozenAt: '2026-12-13',
    legalSource: 'Keputusan Menteri Dalam Negeri Nomor 300.2.2-2138 Tahun 2025 (25 April 2025); amandemen 300.2.2-2430 Tahun 2025 hanya mengubah data pulau',
    transcription: 'Indonesia Region API (indonesia-region.caturseptian.site), proyek independen bukan API resmi Kemendagri; kode+nama diturunkan dari dokumen resmi di atas',
    counts: { provinsi: 38, kabupaten: 416, kota: 98, kecamatan: 7285 },
    upstreamSha256: { meta: meta.sha256, provinces: prov.sha256, regencies: kab.sha256, districts: kec.sha256 },
  },
  provinsi, kabkota, kecamatan,
};
const outPath = path.join(root, 'src', 'data', 'kode-wilayah.json');
writeFileSync(outPath, JSON.stringify(out));
console.log(`OK 38 provinsi + 514 kab/kota + 7285 kecamatan -> ${outPath} (${JSON.stringify(out).length} B mentah)`);
