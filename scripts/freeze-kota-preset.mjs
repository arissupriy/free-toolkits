// Freeze dataset kota-preset (ISL-1, delta D-5): koordinat titik
// representatif kota dari GeoNames (CC BY 4.0, atribusi wajib),
// dump negara ID di download.geonames.org. Daftar kota (38 ibu
// kota provinsi + kota besar) dan zona waktu WIB/WITA/WIT adalah
// kurasi repo; koordinat TIDAK dikarang — tiap baris membawa
// geonameId + sumber + tanggal cek. Asersi keras: 38/38 ibu kota,
// total 60-80, slug unik, koordinat dalam rentang Indonesia,
// zona konsisten provinsi (pengecualian nyata Kalbar/Kalteng=WIB).
// Jalankan manual saat memperbarui dataset; build tidak fetch.
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';

const URL_ID = 'https://download.geonames.org/export/dump/ID.zip';
const DICEK = '2026-12-13';

// [nama tampil, provinsi, zona, nama GeoNames, ibuKotaProvinsi]
const KOTA = [
  ['Banda Aceh', 'Aceh', 'WIB', 'Banda Aceh', 1],
  ['Medan', 'Sumatera Utara', 'WIB', 'Medan', 1],
  ['Padang', 'Sumatera Barat', 'WIB', 'Padang', 1],
  ['Pekanbaru', 'Riau', 'WIB', 'Pekanbaru', 1],
  ['Jambi', 'Jambi', 'WIB', 'Jambi City', 1],
  ['Palembang', 'Sumatera Selatan', 'WIB', 'Palembang', 1],
  ['Bengkulu', 'Bengkulu', 'WIB', 'Bengkulu', 1],
  ['Bandar Lampung', 'Lampung', 'WIB', 'Bandar Lampung', 1],
  ['Pangkalpinang', 'Kepulauan Bangka Belitung', 'WIB', 'Pangkalpinang', 1],
  ['Tanjungpinang', 'Kepulauan Riau', 'WIB', 'Tanjung Pinang', 1],
  ['Jakarta', 'DKI Jakarta', 'WIB', 'Jakarta', 1],
  ['Bandung', 'Jawa Barat', 'WIB', 'Bandung', 1],
  ['Semarang', 'Jawa Tengah', 'WIB', 'Semarang', 1],
  ['Yogyakarta', 'DI Yogyakarta', 'WIB', 'Yogyakarta', 1],
  ['Surabaya', 'Jawa Timur', 'WIB', 'Surabaya', 1],
  ['Serang', 'Banten', 'WIB', 'Serang', 1],
  ['Denpasar', 'Bali', 'WITA', 'Denpasar', 1],
  ['Mataram', 'Nusa Tenggara Barat', 'WITA', 'Mataram', 1],
  ['Kupang', 'Nusa Tenggara Timur', 'WITA', 'Kupang', 1],
  ['Pontianak', 'Kalimantan Barat', 'WIB', 'Pontianak', 1],
  ['Palangka Raya', 'Kalimantan Tengah', 'WIB', 'Palangkaraya', 1],
  ['Banjarbaru', 'Kalimantan Selatan', 'WITA', 'Banjarbaru', 1],
  ['Samarinda', 'Kalimantan Timur', 'WITA', 'Samarinda', 1],
  ['Tanjung Selor', 'Kalimantan Utara', 'WITA', 'Tanjung Selor', 1],
  ['Manado', 'Sulawesi Utara', 'WITA', 'Manado', 1],
  ['Palu', 'Sulawesi Tengah', 'WITA', 'Palu', 1],
  ['Makassar', 'Sulawesi Selatan', 'WITA', 'Makassar', 1],
  ['Kendari', 'Sulawesi Tenggara', 'WITA', 'Kendari', 1],
  ['Gorontalo', 'Gorontalo', 'WITA', 'Gorontalo', 1],
  ['Mamuju', 'Sulawesi Barat', 'WITA', 'Mamuju', 1],
  ['Ambon', 'Maluku', 'WIT', 'Ambon', 1],
  ['Sofifi', 'Maluku Utara', 'WIT', 'Sofifi', 1],
  ['Jayapura', 'Papua', 'WIT', 'Jayapura', 1],
  ['Manokwari', 'Papua Barat', 'WIT', 'Manokwari', 1],
  ['Merauke', 'Papua Selatan', 'WIT', 'Merauke', 1],
  ['Nabire', 'Papua Tengah', 'WIT', 'Nabire', 1],
  ['Wamena', 'Papua Pegunungan', 'WIT', 'Wamena', 1],
  ['Sorong', 'Papua Barat Daya', 'WIT', 'Sorong', 1],
  // Kota besar non-ibu-kota provinsi
  ['Lhokseumawe', 'Aceh', 'WIB', 'Lhokseumawe', 0],
  ['Pematangsiantar', 'Sumatera Utara', 'WIB', 'Pematangsiantar', 0],
  ['Bukittinggi', 'Sumatera Barat', 'WIB', 'Bukittinggi', 0],
  ['Dumai', 'Riau', 'WIB', 'Dumai', 0],
  ['Lubuklinggau', 'Sumatera Selatan', 'WIB', 'Lubuklinggau', 0],
  ['Metro', 'Lampung', 'WIB', 'Metro', 0],
  ['Batam', 'Kepulauan Riau', 'WIB', 'Batam', 0],
  ['Bogor', 'Jawa Barat', 'WIB', 'Bogor', 0],
  ['Depok', 'Jawa Barat', 'WIB', 'Depok', 0],
  ['Bekasi', 'Jawa Barat', 'WIB', 'Bekasi', 0],
  ['Cirebon', 'Jawa Barat', 'WIB', 'Cirebon', 0],
  ['Sukabumi', 'Jawa Barat', 'WIB', 'Sukabumi', 0],
  ['Tasikmalaya', 'Jawa Barat', 'WIB', 'Tasikmalaya', 0],
  ['Surakarta', 'Jawa Tengah', 'WIB', 'Surakarta', 0],
  ['Magelang', 'Jawa Tengah', 'WIB', 'Magelang', 0],
  ['Tegal', 'Jawa Tengah', 'WIB', 'Tegal', 0],
  ['Pekalongan', 'Jawa Tengah', 'WIB', 'Pekalongan', 0],
  ['Malang', 'Jawa Timur', 'WIB', 'Malang', 0],
  ['Kediri', 'Jawa Timur', 'WIB', 'Kediri', 0],
  ['Madiun', 'Jawa Timur', 'WIB', 'Madiun', 0],
  ['Jember', 'Jawa Timur', 'WIB', 'Jember', 0],
  ['Banyuwangi', 'Jawa Timur', 'WIB', 'Banyuwangi', 0],
  ['Tangerang', 'Banten', 'WIB', 'Tangerang', 0],
  ['Tangerang Selatan', 'Banten', 'WIB', 'South Tangerang', 0],
  ['Cilegon', 'Banten', 'WIB', 'Cilegon', 0],
  ['Bima', 'Nusa Tenggara Barat', 'WITA', 'Bima', 0],
  ['Singkawang', 'Kalimantan Barat', 'WIB', 'Singkawang', 0],
  ['Banjarmasin', 'Kalimantan Selatan', 'WITA', 'Banjarmasin', 0],
  ['Balikpapan', 'Kalimantan Timur', 'WITA', 'Balikpapan', 0],
  ['Tarakan', 'Kalimantan Utara', 'WITA', 'Tarakan', 0],
  ['Bitung', 'Sulawesi Utara', 'WITA', 'Bitung', 0],
  ['Palopo', 'Sulawesi Selatan', 'WITA', 'Palopo', 0],
  ['Baubau', 'Sulawesi Tenggara', 'WITA', 'Baubau', 0],
  ['Ternate', 'Maluku Utara', 'WIT', 'Ternate', 0],
];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const CACHE = '/tmp/geonames-ID.zip';
let zip;
if (existsSync(CACHE)) zip = new Uint8Array(readFileSync(CACHE));
else {
  const res = await fetch(URL_ID);
  if (!res.ok) throw new Error(`GeoNames ID.zip HTTP ${res.status}`);
  zip = new Uint8Array(await res.arrayBuffer());
  writeFileSync(CACHE, zip);
}
const files = unzipSync(zip);
const txt = new TextDecoder().decode(files['ID.txt']);
if (!txt) throw new Error('ID.txt tidak ada di zip GeoNames');

// Kolom GeoNames: 0 geonameid, 1 name, 2 asciiname, 4 lat, 5 lng,
// 6 feature class, 7 feature code, 10 admin1, 14 population, 17 timezone
const byName = new Map();
for (const line of txt.split('\n')) {
  const c = line.split('\t');
  if (c.length < 18 || c[6] !== 'P') continue;
  const key = c[2].toLowerCase();
  if (!byName.has(key)) byName.set(key, []);
  byName.get(key).push({
    id: Number(c[0]), name: c[1], lat: Number(c[4]), lng: Number(c[5]),
    code: c[7], admin1: c[10], pop: Number(c[14] || 0), tz: c[17],
  });
}
const RANK = { PPLC: 0, PPLA: 1, PPLA2: 2, PPLA3: 3, PPLA4: 4, PPL: 5, PPLX: 6 };

const rows = KOTA.map(([nama, provinsi, zona, geoName, ibuKota]) => {
  const TZ = { WIB: ['Asia/Jakarta', 'Asia/Pontianak'], WITA: ['Asia/Makassar'], WIT: ['Asia/Jayapura'] };
  const cands = (byName.get(geoName.toLowerCase()) ?? [])
    .filter((g) => TZ[zona].includes(g.tz))
    .sort((a, b) => (b.pop > 0) - (a.pop > 0) || (RANK[a.code] ?? 9) - (RANK[b.code] ?? 9) || b.pop - a.pop);
  if (!cands.length) throw new Error(`tidak ditemukan di GeoNames: ${nama} (${geoName})`);
  const g = cands[0];
  return {
    nama, slug: slug(nama), provinsi, zona,
    lat: g.lat, lng: g.lng,
    titikAcuan: 'titik representatif kota (GeoNames)',
    ibuKotaProvinsi: ibuKota === 1,
    sumber: `GeoNames CC BY 4.0, geonameId ${g.id} (${g.name}, ${g.code}), ${URL_ID}`,
    dicekPada: DICEK,
    _tz: g.tz, _pop: g.pop,
  };
});

// Asersi kontrak delta D-5
const assert = (cond, msg) => { if (!cond) throw new Error('ASERSI GAGAL: ' + msg); };
assert(rows.length >= 60 && rows.length <= 80, `total ${rows.length} di luar 60-80`);
assert(rows.filter((r) => r.ibuKotaProvinsi).length === 38, 'ibu kota provinsi bukan 38');
assert(new Set(rows.map((r) => r.slug)).size === rows.length, 'slug duplikat');
assert(new Set(rows.map((r) => r.nama + '|' + r.provinsi)).size === rows.length, 'nama+provinsi duplikat');
for (const r of rows) {
  assert(r.lat >= -11 && r.lat <= 6.5, `${r.nama} lat ${r.lat} di luar rentang Indonesia`);
  assert(r.lng >= 94.5 && r.lng <= 141.5, `${r.nama} lng ${r.lng} di luar rentang Indonesia`);
  assert(['WIB', 'WITA', 'WIT'].includes(r.zona), `${r.nama} zona tak dikenal`);
  console.log(`${r.nama.padEnd(20)} ${r.provinsi.padEnd(28)} ${r.zona} ${r.lat.toFixed(4)},${r.lng.toFixed(4)} tz=${r._tz} pop=${r._pop}`);
}
const clean = rows.map(({ _tz, _pop, ...r }) => r);
const sha256 = createHash('sha256').update(JSON.stringify(clean)).digest('hex');
const out = {
  meta: {
    dataset: 'kota-preset',
    frozenAt: DICEK,
    sumberKoordinat: 'GeoNames geographical database, CC BY 4.0 (atribusi: GeoNames, geonames.org)',
    url: URL_ID,
    catatan: 'Koordinat adalah titik representatif kota dari GeoNames, bukan alamat pengguna dan bukan salinan Gazeter BIG. Zona waktu per baris mengikuti pembagian WIB/WITA/WIT yang berlaku (Kalimantan Barat & Tengah = WIB). Ibu kota Papua Pegunungan dicatat sebagai Wamena (pusat pemerintahan Kab. Jayawijaya), Papua Selatan sebagai Merauke, Papua Tengah sebagai Nabire.',
    jumlah: clean.length,
    ibuKotaProvinsi: clean.filter((r) => r.ibuKotaProvinsi).length,
    sha256,
  },
  kota: clean,
};
writeFileSync(new URL('../src/data/kota-preset.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`OK ${clean.length} kota (38 ibu kota), sha256 ${sha256}`);
