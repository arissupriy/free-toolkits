// Freeze dataset libur Indonesia #132 (MAT-5, delta 09-10, menutup U4).
//
// Sumber: transkripsi verbatim Lampiran SKB 3 Menteri dari PDF RESMI
// JDIH (scripts/data/skb-holidays-source.json) — dibaca tanggal-per-
// tanggal pada 2026-12-09 dari:
//   2026: jdih.kemenkoinfra.go.id — SKB No. 1497/2/5 Tahun 2025
//         (ditetapkan 19 September 2025; 17 libur nasional + 8 cuti bersama)
//   2027: jdih.kemnaker.go.id — SKB No. 1205/3/2 Tahun 2026
//         (ditetapkan 15 September 2026; 18 libur nasional + 8 cuti bersama)
//
// Gerbang freeze (gagal = exit 1, dataset TIDAK ditulis):
//  - jumlah per kategori per tahun persis seperti bunyi SKB (17/8, 18/8);
//  - weekday hitungan days-from-civil (implementasi independen di sini)
//    COCOK dengan kolom HARI yang tercetak di Lampiran SKB untuk SETIAP
//    tanggal — cross-check transkripsi yang nyata;
//  - tidak ada tanggal duplikat; semua tanggal berada di tahunnya;
//  - tidak ada tumpang tindih libur nasional vs cuti bersama.
// Build TIDAK menjalankan skrip ini dan tidak pernah fetch (pola repo).
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const srcPath = path.join(root, 'scripts', 'data', 'skb-holidays-source.json');
const outPath = path.join(root, 'src', 'data', 'id-holidays.json');
const srcBuf = readFileSync(srcPath);
const src = JSON.parse(srcBuf.toString('utf8'));

const EXPECTED = { 2026: { national: 17, cutiBersama: 8 }, 2027: { national: 18, cutiBersama: 8 } };

// days-from-civil (Howard Hinnant) — independen dari math-pipeline.
function daysFromCivil(y, m, d) {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const mp = (m + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}
function weekdayOf(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return (((daysFromCivil(y, m, d) + 4) % 7) + 7) % 7; // 1970-01-01 = Kamis (4)
}

const fail = (msg) => { console.error('FREEZE GAGAL:', msg); process.exit(1); };
const years = [];
for (const y of src.years) {
  const exp = EXPECTED[y.year];
  if (!exp) fail(`tahun ${y.year} tidak ada di tabel harapan`);
  if (y.national.length !== exp.national) fail(`${y.year}: libur nasional ${y.national.length} != ${exp.national} (bunyi SKB)`);
  if (y.cutiBersama.length !== exp.cutiBersama) fail(`${y.year}: cuti bersama ${y.cutiBersama.length} != ${exp.cutiBersama} (bunyi SKB)`);
  const seen = new Set();
  for (const listName of ['national', 'cutiBersama']) {
    for (const e of y[listName]) {
      if (!e.date.startsWith(`${y.year}-`)) fail(`${e.date} di luar tahun ${y.year}`);
      if (seen.has(e.date)) fail(`tanggal duplikat/tumpang tindih: ${e.date}`);
      seen.add(e.date);
      const wd = weekdayOf(e.date);
      if (wd !== e.weekday) fail(`${e.date}: weekday hitungan ${wd} != tercetak di SKB ${e.weekday} (${e.name})`);
    }
  }
  years.push({
    year: y.year,
    skbNumbers: y.skbNumbers,
    decreeDate: y.decreeDate,
    sourceUrl: y.sourceUrl,
    crossCheck: y.crossCheck,
    national: y.national.map(({ date, name }) => ({ date, name })),
    cutiBersama: y.cutiBersama.map(({ date, name }) => ({ date, name })),
  });
  console.log(`${y.year}: ${y.national.length} libur nasional + ${y.cutiBersama.length} cuti bersama — weekday tercetak cocok semua`);
}

const out = {
  meta: {
    dataset: 'id-holidays',
    tool: '#132 Date Difference, Working Days & Age Calculator',
    frozenAt: '2026-12-09',
    sourceFile: 'scripts/data/skb-holidays-source.json',
    sourceSha256: createHash('sha256').update(srcBuf).digest('hex'),
    verification: 'Nomor SKB + daftar tanggal per tahun diverifikasi tanggal-per-tanggal terhadap PDF SKB resmi JDIH (Kemenko Infrastruktur untuk 2026; Kemnaker untuk 2027) pada 2026-12-09; weekday tercetak di Lampiran cocok dengan hitungan kalender untuk semua 51 tanggal. Pencarian SKB perubahan untuk daftar 2026 tidak menemukan perubahan yang diterbitkan per tanggal freeze. Tanggal Hijriah (Idul Fitri/Idul Adha) menurut SKB sendiri ditetapkan dengan Keputusan Menteri Agama — dataset dapat berubah oleh SKB perubahan.',
  },
  years,
};
writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
console.log('Ditulis:', path.relative(root, outPath));
