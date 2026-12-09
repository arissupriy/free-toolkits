// Tes Kategori 9 MAT-5: inti satuan #131 + inti kalender #132.
// Fixture jangkar dihitung dari definisi sumbernya (NIST SP 811 App. B /
// traktat 1959; kalender Gregorian proleptik), BUKAN dari implementasi:
//  - 1 in = 25,4 mm; 1 lb = 0,45359237 kg; 1 mil = 1609,344 m — eksak.
//  - Suhu AFIN: 0 °C = 32 °F = 273,15 K; −40 °C = −40 °F (titik silang).
//  - Digital: 1 KiB = 1024 B ≠ 1 kB = 1000 B (konsisten #121).
//  - Kalender: 1900 BUKAN kabisat, 2000 kabisat; rentang melintasi
//    transisi DST (AS 2026-03-08, Eropa 2026-03-29) tetap BULAT —
//    regresi Jebakan 16 (milidetik lokal ÷ 86.400.000 dilarang).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  QUANTITIES, ALL_QUANTITY_IDS, getQuantity, getUnit, convertUnit, convertAll,
  convertTemperature, convertTemperatureDelta,
  isLeapYear, daysInMonth, daysFromCivil, civilFromDays, weekday, toISO, parseISO,
  addDays, addMonths, diffDays, diffYMD, ageOn, countWorkingDays,
} from '../src/lib/math-pipeline/index.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const unitData = JSON.parse(readFileSync(path.join(root, 'src', 'data', 'unit-factors.json'), 'utf8'));
const approx = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

describe('#131 dataset faktor — kontrak delta 09-11', () => {
  it('tepat 14 besaran terkunci, suhu di antaranya sebagai besaran afin tanpa baris faktor', () => {
    assert.deepEqual(ALL_QUANTITY_IDS, [
      'length', 'area', 'volume', 'mass', 'time', 'temperature', 'speed',
      'force', 'pressure', 'energy', 'power', 'frequency', 'angle', 'digital',
    ]);
    const temp = unitData.quantities.find((q) => q.id === 'temperature');
    assert.equal(temp.affine, true);
    assert.equal(temp.units.length, 0, 'REGRESI Jebakan 7: suhu TIDAK BOLEH punya baris faktor');
  });

  it('setiap besaran non-suhu punya 6–12 satuan; SETIAP satuan punya faktor string + sumber per baris', () => {
    for (const q of unitData.quantities) {
      if (q.id === 'temperature') continue;
      assert.ok(q.units.length >= 6 && q.units.length <= 12, `${q.id}: ${q.units.length} satuan`);
      const ids = new Set();
      for (const u of q.units) {
        assert.equal(typeof u.factor, 'string', `${q.id}/${u.id} faktor harus string desimal`);
        assert.ok(Number.isFinite(Number(u.factor)) && Number(u.factor) > 0, `${q.id}/${u.id}`);
        assert.ok(typeof u.source === 'string' && u.source.length >= 12, `${q.id}/${u.id} wajib sumber per baris`);
        assert.ok(!ids.has(u.id), `duplikat ${q.id}/${u.id}`);
        ids.add(u.id);
      }
    }
  });

  it('percepatan & torsi TIDAK ada di dataset (dinyatakan belum tercakup di UI)', () => {
    assert.ok(!ALL_QUANTITY_IDS.includes('acceleration'));
    assert.ok(!ALL_QUANTITY_IDS.includes('torque'));
  });

  it('nama ambigu berkualifikasi di label: galon AS vs imperial, tiga ton, ons vs troy ons, dua kalori', () => {
    const vol = getQuantity('volume');
    assert.match(getUnit(vol, 'gal-us').label, /AS, cair/);
    assert.match(getUnit(vol, 'gal-imp').label, /imperial/);
    const mass = getQuantity('mass');
    assert.match(getUnit(mass, 'ton-us').label, /short/);
    assert.match(getUnit(mass, 'ton-uk').label, /long/);
    assert.match(getUnit(mass, 't-metric').label, /metrik/);
    assert.match(getUnit(mass, 'oz-troy').label, /troy/);
    const energy = getQuantity('energy');
    assert.match(getUnit(energy, 'cal-th').label, /termokimia/);
    assert.match(getUnit(energy, 'cal-it').label, /IT/);
    assert.match(getUnit(energy, 'kcal').label, /makanan/);
    const pressure = getQuantity('pressure');
    assert.match(getUnit(pressure, 'mmhg').label, /konvensional/);
    assert.equal(getUnit(pressure, 'mmhg').exact, false);
  });

  it('kaki survei AS tidak ditawarkan', () => {
    const len = getQuantity('length');
    assert.ok(!len.units.some((u) => /survei|survey/i.test(u.label + u.id)));
  });
});

describe('#131 konversi — jangkar eksak NIST SP 811', () => {
  const len = getQuantity('length');
  const mass = getQuantity('mass');
  const vol = getQuantity('volume');
  const pressure = getQuantity('pressure');

  it('1 in = 25,4 mm EKSAK; 1 ft = 0,3048 m; 1 mi = 1609,344 m; 1 mil laut = 1852 m', () => {
    assert.ok(approx(convertUnit(len, 1, 'in', 'mm'), 25.4, 1e-12));
    assert.ok(approx(convertUnit(len, 1, 'ft', 'm'), 0.3048, 1e-12));
    assert.ok(approx(convertUnit(len, 1, 'mi', 'm'), 1609.344, 1e-12));
    assert.ok(approx(convertUnit(len, 1, 'nmi', 'm'), 1852, 1e-12));
  });

  it('1 lb = 0,45359237 kg EKSAK; 1 oz = 28,349523125 g; 1 troy oz = 31,1034768 g (berbeda!)', () => {
    assert.ok(approx(convertUnit(mass, 1, 'lb', 'kg'), 0.45359237, 1e-12));
    assert.ok(approx(convertUnit(mass, 1, 'oz', 'g'), 28.349523125, 1e-12));
    assert.ok(approx(convertUnit(mass, 1, 'oz-troy', 'g'), 31.1034768, 1e-12));
    assert.notEqual(convertUnit(mass, 1, 'oz', 'g'), convertUnit(mass, 1, 'oz-troy', 'g'));
  });

  it('galon AS cair = 3,785411784 L ≠ galon imperial = 4,54609 L', () => {
    assert.ok(approx(convertUnit(vol, 1, 'gal-us', 'l'), 3.785411784, 1e-12));
    assert.ok(approx(convertUnit(vol, 1, 'gal-imp', 'l'), 4.54609, 1e-12));
    assert.ok(convertUnit(vol, 1, 'gal-imp', 'l') > convertUnit(vol, 1, 'gal-us', 'l'));
  });

  it('1 atm = 101325 Pa; 1 bar = 100000 Pa; mmHg konvensional ≠ torr walau hampir sama', () => {
    assert.ok(approx(convertUnit(pressure, 1, 'atm', 'pa'), 101325, 1e-12));
    assert.ok(approx(convertUnit(pressure, 1, 'bar', 'pa'), 100000, 1e-12));
    const mmhg = convertUnit(pressure, 1, 'mmhg', 'pa');
    const torr = convertUnit(pressure, 1, 'torr', 'pa');
    assert.ok(approx(mmhg, 133.322387415, 1e-9));
    assert.ok(approx(torr, 101325 / 760, 1e-12));
    assert.notEqual(mmhg, torr);
  });

  it('properti round-trip: konversi pergi-pulang kembali ke nilai awal di setiap besaran', () => {
    for (const q of QUANTITIES) {
      const [a, b] = [q.units[0], q.units[q.units.length - 1]];
      const there = convertUnit(q, 123.456, a.id, b.id);
      const back = convertUnit(q, there, b.id, a.id);
      assert.ok(approx(back, 123.456, 1e-9), `${q.id}: ${back}`);
    }
  });

  it('digital: 1 KiB = 1024 B dan 1 kB = 1000 B — keduanya hadir, berlabel, tidak tertukar', () => {
    const dig = getQuantity('digital');
    assert.equal(convertUnit(dig, 1, 'kib', 'byte'), 1024);
    assert.equal(convertUnit(dig, 1, 'kb', 'byte'), 1000);
    assert.equal(convertUnit(dig, 1, 'mib', 'byte'), 1024 * 1024);
    assert.equal(convertUnit(dig, 1, 'mb', 'byte'), 1000 * 1000);
    assert.equal(convertUnit(dig, 8, 'bit', 'byte'), 1);
    assert.match(getUnit(dig, 'kb').label, /SI = 1000/);
    assert.match(getUnit(dig, 'kib').label, /IEC = 1024/);
  });

  it('convertAll mengisi semua satuan sebanding', () => {
    const all = convertAll(len, 1, 'mi');
    assert.equal(all.size, len.units.length);
    assert.ok(approx(all.get('km'), 1.609344, 1e-12));
  });
});

describe('#131 suhu — jalur AFIN (Jebakan 7)', () => {
  it('0 °C = 32 °F = 273,15 K', () => {
    assert.equal(convertTemperature(0, 'C', 'F'), 32);
    assert.equal(convertTemperature(0, 'C', 'K'), 273.15);
    assert.equal(convertTemperature(32, 'F', 'C'), 0);
    assert.equal(convertTemperature(273.15, 'K', 'C'), 0);
  });

  it('titik silang −40 °C = −40 °F; 100 °C = 212 °F', () => {
    assert.ok(approx(convertTemperature(-40, 'C', 'F'), -40, 1e-12));
    assert.ok(approx(convertTemperature(-40, 'F', 'C'), -40, 1e-12));
    assert.ok(approx(convertTemperature(100, 'C', 'F'), 212, 1e-12));
  });

  it('Δ suhu TANPA offset: Δ10 °C = Δ18 °F = Δ10 K', () => {
    assert.ok(approx(convertTemperatureDelta(10, 'C', 'F'), 18, 1e-12));
    assert.equal(convertTemperatureDelta(10, 'C', 'K'), 10);
    assert.ok(approx(convertTemperatureDelta(18, 'F', 'C'), 10, 1e-12));
  });
});

describe('#132 inti kalender — days-from-civil', () => {
  it('kabisat Gregorian penuh: 1900 BUKAN kabisat, 2000 kabisat, 2024 kabisat, 2023 bukan', () => {
    assert.equal(isLeapYear(1900), false);
    assert.equal(isLeapYear(2000), true);
    assert.equal(isLeapYear(2024), true);
    assert.equal(isLeapYear(2023), false);
    assert.equal(daysInMonth(1900, 2), 28);
    assert.equal(daysInMonth(2000, 2), 29);
  });

  it('epoch: 1970-01-01 = hari 0, Kamis (4); round-trip civilFromDays∘daysFromCivil identitas', () => {
    assert.equal(daysFromCivil(1970, 1, 1), 0);
    assert.equal(weekday({ y: 1970, m: 1, d: 1 }), 4);
    for (const c of [
      { y: 1900, m: 2, d: 28 }, { y: 2000, m: 2, d: 29 }, { y: 2026, m: 12, d: 9 },
      { y: 1582, m: 10, d: 15 }, { y: 9999, m: 12, d: 31 }, { y: 1, m: 1, d: 1 },
    ]) {
      assert.deepEqual(civilFromDays(daysFromCivil(c.y, c.m, c.d)), c);
    }
  });

  it('selisih rentang kabisat: 2024-02-28 → 2024-03-01 = 2 hari; 2023 rentang sama = 1 hari', () => {
    assert.equal(diffDays(parseISO('2024-02-28'), parseISO('2024-03-01')), 2);
    assert.equal(diffDays(parseISO('2023-02-28'), parseISO('2023-03-01')), 1);
  });

  it('REGRESI Jebakan 16: rentang melintasi transisi DST AS (2026-03-08) & Eropa (2026-03-29) tetap BULAT', () => {
    // Cara terlarang (milidetik lokal di zona DST) akan memberi 6,9583…
    // atau 7,0416…; hitungan komponen kalender memberi tepat 7.
    assert.equal(diffDays(parseISO('2026-03-06'), parseISO('2026-03-13')), 7);
    assert.equal(diffDays(parseISO('2026-03-27'), parseISO('2026-04-03')), 7);
    assert.equal(diffDays(parseISO('2026-10-30'), parseISO('2026-11-06')), 7); // DST AS berakhir 1 Nov
  });

  it('parseISO menolak tanggal mustahil (2026-02-30, 2023-02-29) dan format longgar', () => {
    assert.equal(parseISO('2026-02-30'), null);
    assert.equal(parseISO('2023-02-29'), null);
    assert.equal(parseISO('09/12/2026'), null);
    assert.deepEqual(parseISO('2024-02-29'), { y: 2024, m: 2, d: 29 });
    assert.equal(toISO({ y: 2026, m: 3, d: 5 }), '2026-03-05');
  });

  it('addMonths CLAMPING akhir bulan (dinyatakan): 31 Jan + 1 bulan → 28/29 Feb', () => {
    assert.equal(toISO(addMonths(parseISO('2026-01-31'), 1)), '2026-02-28');
    assert.equal(toISO(addMonths(parseISO('2024-01-31'), 1)), '2024-02-29');
    assert.equal(toISO(addMonths(parseISO('2026-03-31'), -1)), '2026-02-28');
    assert.equal(toISO(addDays(parseISO('2026-12-31'), 1)), '2027-01-01');
  });

  it('diffYMD gaya umur (anchor-date): 2026-01-15 → 2026-03-20 = 0 th 2 bl 5 hr; lintas tahun', () => {
    assert.deepEqual(diffYMD(parseISO('2026-01-15'), parseISO('2026-03-20')), { years: 0, months: 2, days: 5, negative: false });
    assert.deepEqual(diffYMD(parseISO('2025-03-10'), parseISO('2026-01-05')), { years: 0, months: 9, days: 26, negative: false });
    assert.deepEqual(diffYMD(parseISO('2000-02-29'), parseISO('2026-02-28')), { years: 25, months: 11, days: 30, negative: false });
    const rev = diffYMD(parseISO('2026-03-20'), parseISO('2026-01-15'));
    assert.equal(rev.negative, true);
    assert.deepEqual([rev.years, rev.months, rev.days], [0, 2, 5]);
  });
});

describe('#132 usia — aturan 29 Feb = 1 Maret BERLABEL (§7.4)', () => {
  it('lahir 2000-02-29: pada 2027-02-28 berusia 26 th; ulang tahun teramati 1 Mar 2027', () => {
    const age = ageOn(parseISO('2000-02-29'), parseISO('2027-02-28'));
    assert.equal(age.ymd.years, 26);
    assert.equal(toISO(age.nextBirthday), '2027-03-01');
    assert.equal(age.daysToNextBirthday, 1);
    assert.equal(age.turningAge, 27);
    assert.equal(age.feb29RuleApplied, true);
  });

  it('lahir 2000-02-29: pada 2027-03-01 tepat berusia 27 th (aturan tool)', () => {
    const age = ageOn(parseISO('2000-02-29'), parseISO('2027-03-01'));
    assert.equal(age.ymd.years, 27);
    assert.equal(age.daysToNextBirthday, 0);
  });

  it('lahir 2000-02-29: pada tahun kabisat 2028 ulang tahun jatuh 29 Feb sendiri', () => {
    const age = ageOn(parseISO('2000-02-29'), parseISO('2028-02-01'));
    assert.equal(toISO(age.nextBirthday), '2028-02-29');
    assert.equal(age.feb29RuleApplied, false);
  });

  it('usia biasa: lahir 1990-05-10, pada 2026-12-09 → 36 th 6 bl 29 hr; total hari cocok diffDays', () => {
    const birth = parseISO('1990-05-10'); const on = parseISO('2026-12-09');
    const age = ageOn(birth, on);
    assert.deepEqual([age.ymd.years, age.ymd.months, age.ymd.days], [36, 6, 29]);
    assert.equal(age.totalDays, diffDays(birth, on));
    assert.equal(toISO(age.nextBirthday), '2027-05-10');
    assert.equal(ageOn(parseISO('2027-01-01'), on), null, 'tanggal lahir di masa depan → null');
  });
});

describe('#132 hari kerja — akhir pekan terpilih + libur kustom + dataset', () => {
  // Fixture: Senin 2026-12-07 .. Minggu 2026-12-13 (7 hari inklusif).
  const start = parseISO('2026-12-07'); const end = parseISO('2026-12-13');
  const base = { includeDataset: false, includeCutiBersama: false, custom: new Set() };

  it('akhir pekan Sabtu–Minggu: 5 hari kerja, 2 akhir pekan', () => {
    const r = countWorkingDays(start, end, { ...base, weekend: new Set([0, 6]) });
    assert.deepEqual([r.totalDays, r.weekendDays, r.workingDays], [7, 2, 5]);
  });

  it('akhir pekan Jumat–Sabtu ≠ Sabtu–Minggu pada fixture yang sama: 5 kerja tetapi komposisi beda hari', () => {
    const r = countWorkingDays(start, end, { ...base, weekend: new Set([5, 6]) });
    assert.equal(r.weekendDays, 2);
    assert.equal(r.workingDays, 5);
    // Minggu 13 Des adalah hari KERJA pada pola Jumat–Sabtu, akhir pekan pada pola Sabtu–Minggu.
    assert.equal(r.kinds[6], 'work');
    const r2 = countWorkingDays(start, end, { ...base, weekend: new Set([0, 6]) });
    assert.equal(r2.kinds[6], 'weekend');
    assert.equal(r.kinds[4], 'weekend'); // Jumat 11 Des
    assert.equal(r2.kinds[4], 'work');
  });

  it('satu libur kustom (Rabu 2026-12-09) mengurangi hari kerja tepat 1 dan terklasifikasi custom', () => {
    const r = countWorkingDays(start, end, { ...base, weekend: new Set([0, 6]), custom: new Set(['2026-12-09']) });
    assert.deepEqual([r.customDays, r.workingDays], [1, 4]);
    assert.equal(r.kinds[2], 'custom');
  });

  it('inklusif: rentang satu hari = 1 hari total (konvensi ujung dinyatakan)', () => {
    const r = countWorkingDays(start, start, { ...base, weekend: new Set([0, 6]) });
    assert.equal(r.totalDays, 1);
    assert.equal(r.workingDays, 1);
  });

  it('dataset: libur nasional mengurangi; cuti bersama HANYA bila saklarnya aktif (terpisah)', () => {
    // Rentang Idul Fitri 2026: Jumat 20 Mar (cuti) .. Selasa 24 Mar (cuti);
    // 21–22 Mar akhir pekan + libur nasional (prioritas akhir pekan).
    const s = parseISO('2026-03-20'); const e = parseISO('2026-03-24');
    const national = new Set(['2026-03-21', '2026-03-22']);
    const cuti = new Set(['2026-03-20', '2026-03-23', '2026-03-24']);
    const off = countWorkingDays(s, e, { weekend: new Set([0, 6]), datasetNational: national, datasetCuti: cuti, includeDataset: false, includeCutiBersama: true, custom: new Set() });
    assert.equal(off.workingDays, 3, 'dataset mati → hanya akhir pekan yang dikecualikan');
    const noCuti = countWorkingDays(s, e, { weekend: new Set([0, 6]), datasetNational: national, datasetCuti: cuti, includeDataset: true, includeCutiBersama: false, custom: new Set() });
    assert.equal(noCuti.workingDays, 3, 'cuti bersama mati → 20/23/24 Mar tetap hari kerja (nasional jatuh di akhir pekan)');
    const all = countWorkingDays(s, e, { weekend: new Set([0, 6]), datasetNational: national, datasetCuti: cuti, includeDataset: true, includeCutiBersama: true, custom: new Set() });
    assert.deepEqual([all.datasetCutiDays, all.workingDays], [3, 0]);
  });
});
