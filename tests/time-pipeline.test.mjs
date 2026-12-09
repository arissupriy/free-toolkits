// Tes Kategori 8 NET-2: helper epoch src/lib/time-pipeline/ untuk #115.
// Aturan yang dikunci di sini:
// - Satuan SELALU eksplisit; saran magnitudo hanyalah saran berlabel
//   heuristik (Jebakan 9) — bukan kebenaran.
// - Pecahan detik diparse sebagai string/BigInt: presisi tidak hilang
//   sebelum konversi; sisa sub-ms DITAMPILKAN, tidak dibuang.
// - Di luar rentang Date (±8.64e15 ms) -> perhitungan epoch + status,
//   BUKAN Invalid Date telanjang (Jebakan 10: 2038 BUKAN batas JS).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseEpochValue,
  suggestUnit,
  epochMsToUnitStrings,
  epochNsToUnitStrings,
  formatRelative,
  describeInstantUtc,
  DATE_MIN_MS,
  DATE_MAX_MS,
  EpochParseError,
} from '../src/lib/time-pipeline/index.ts';

describe('parseEpochValue — vektor diketahui dua arah', () => {
  it('0 detik -> epoch', () => {
    const r = parseEpochValue('0', 's');
    assert.equal(r.epochMs, 0n);
    assert.equal(r.subMsNs, 0n);
    assert.equal(r.inDateRange, true);
    assert.equal(r.date.toISOString(), '1970-01-01T00:00:00.000Z');
  });
  it('1234567890 detik -> 2009-02-13T23:31:30Z', () => {
    const r = parseEpochValue('1234567890', 's');
    assert.equal(r.epochMs, 1234567890000n);
    assert.equal(r.date.toISOString(), '2009-02-13T23:31:30.000Z');
  });
  it('-1 detik -> 1969-12-31T23:59:59Z (pra-1970 didukung)', () => {
    const r = parseEpochValue('-1', 's');
    assert.equal(r.epochMs, -1000n);
    assert.equal(r.date.toISOString(), '1969-12-31T23:59:59.000Z');
  });
  it('ms eksak termasuk pecahan milidetik Date', () => {
    const r = parseEpochValue('1234567890123', 'ms');
    assert.equal(r.epochMs, 1234567890123n);
    assert.equal(r.subMsNs, 0n);
    assert.equal(r.date.toISOString(), '2009-02-13T23:31:30.123Z');
  });
  it('µs: sisa sub-ms tampil sebagai presisi sumber, tidak dibuang', () => {
    const r = parseEpochValue('1234567890123456', 'us');
    assert.equal(r.epochMs, 1234567890123n);
    assert.equal(r.subMsNs, 456000n); // 456 µs di bawah 1 ms
    assert.equal(r.date.toISOString(), '2009-02-13T23:31:30.123Z');
  });
  it('ns: sisa sub-ms pada presisi nanodetik', () => {
    const r = parseEpochValue('1234567890123456789', 'ns');
    assert.equal(r.epochMs, 1234567890123n);
    assert.equal(r.subMsNs, 456789n);
  });
  it('pecahan desimal diparse eksak sebagai string (1.5 detik = 1500 ms)', () => {
    assert.equal(parseEpochValue('1.5', 's').epochMs, 1500n);
    assert.equal(parseEpochValue('0.000000001', 's').totalNs, 1n);
    const neg = parseEpochValue('-0.000000001', 's');
    assert.equal(neg.totalNs, -1n);
    // Semantik instant: -1 ns berada di milidetik -1 dengan sisa 999999 ns.
    assert.equal(neg.epochMs, -1n);
    assert.equal(neg.subMsNs, 999999n);
  });
  it('override satuan mengalahkan magnitudo: string yang sama, satuan lain, hasil lain', () => {
    assert.equal(parseEpochValue('1234567890', 's').epochMs, 1234567890000n);
    assert.equal(parseEpochValue('1234567890', 'ms').epochMs, 1234567890n);
  });
});

describe('parseEpochValue — rentang Date & penolakan', () => {
  it('tepi rentang Date sah; satu ms di luarnya -> status, bukan Invalid Date', () => {
    assert.equal(parseEpochValue(String(DATE_MAX_MS), 'ms').inDateRange, true);
    assert.equal(parseEpochValue(String(DATE_MIN_MS), 'ms').inDateRange, true);
    const over = parseEpochValue('8640000000000001', 'ms');
    assert.equal(over.inDateRange, false);
    assert.equal(over.date, null);
    assert.equal(over.epochMs, 8640000000000001n); // perhitungan epoch tetap ada
    const under = parseEpochValue('-8640000000000001', 'ms');
    assert.equal(under.inDateRange, false);
    assert.equal(under.date, null);
  });
  it('nilai jauh melampaui 2038 tetap sah di dalam rentang Date (Jebakan 10)', () => {
    const r = parseEpochValue('4102444800', 's'); // 2100-01-01T00:00:00Z
    assert.equal(r.inDateRange, true);
    assert.equal(r.date.toISOString(), '2100-01-01T00:00:00.000Z');
  });
  it('input tidak sah ditolak berpesan', () => {
    for (const bad of ['', 'abc', '1.2.3', '12a', '--1', '1,5', 'NaN', 'Infinity']) {
      assert.throws(() => parseEpochValue(bad, 's'), EpochParseError, JSON.stringify(bad));
    }
  });
});

describe('suggestUnit — heuristik magnitudo berlabel', () => {
  it('pita digit klasik: 10->s, 13->ms, 16->us, 19->ns', () => {
    assert.equal(suggestUnit('1234567890').unit, 's');
    assert.equal(suggestUnit('1234567890123').unit, 'ms');
    assert.equal(suggestUnit('1234567890123456').unit, 'us');
    assert.equal(suggestUnit('1234567890123456789').unit, 'ns');
    assert.equal(suggestUnit('-1234567890123').unit, 'ms');
    assert.equal(suggestUnit('0').unit, 's');
  });
  it('alasan selalu menyebut jumlah digit & sifat heuristik', () => {
    const s = suggestUnit('1234567890123');
    assert.match(s.reason, /13 digit/);
    assert.match(s.reason, /perkiraan/i);
  });
  it('input tidak sah -> null (bukan tebakan)', () => {
    assert.equal(suggestUnit('abc'), null);
    assert.equal(suggestUnit(''), null);
  });
});

describe('epochMsToUnitStrings — eksak dua arah', () => {
  it('dari ms ke semua satuan tanpa kehilangan presisi', () => {
    const u = epochMsToUnitStrings(1234567890123n);
    assert.equal(u.s, '1234567890.123');
    assert.equal(u.ms, '1234567890123');
    assert.equal(u.us, '1234567890123000');
    assert.equal(u.ns, '1234567890123000000');
  });
  it('negatif & nol eksak', () => {
    const u = epochMsToUnitStrings(-1n);
    assert.equal(u.s, '-0.001');
    assert.equal(u.ms, '-1');
    assert.equal(u.us, '-1000');
    assert.equal(u.ns, '-1000000');
    assert.deepEqual(epochMsToUnitStrings(0n), { s: '0', ms: '0', us: '0', ns: '0' });
  });
  it('round-trip: string satuan -> parse -> ms yang sama', () => {
    for (const ms of [0n, 1n, -1n, 1234567890123n, -1234567890123n]) {
      const u = epochMsToUnitStrings(ms);
      assert.equal(parseEpochValue(u.s, 's').epochMs, ms);
      assert.equal(parseEpochValue(u.us, 'us').epochMs, ms);
      assert.equal(parseEpochValue(u.ns, 'ns').epochMs, ms);
    }
  });
});

describe('epochNsToUnitStrings — eksak dari total ns (sisa sub-ms tidak hilang)', () => {
  it('1234567890123456789 ns tampil eksak di semua satuan', () => {
    const u = epochNsToUnitStrings(1234567890123456789n);
    assert.equal(u.ns, '1234567890123456789');
    assert.equal(u.us, '1234567890123456.789');
    assert.equal(u.ms, '1234567890123.456789');
    assert.equal(u.s, '1234567890.123456789');
  });
  it('negatif eksak; nol tanpa pecahan', () => {
    assert.equal(epochNsToUnitStrings(-1500n).us, '-1.5');
    assert.equal(epochNsToUnitStrings(-1500n).ms, '-0.0015');
    assert.deepEqual(epochNsToUnitStrings(0n), { s: '0', ms: '0', us: '0', ns: '0' });
  });
});

describe('formatRelative — aturan pembulatan dinyatakan: floor ke satuan terbesar', () => {
  const NOW = 1700000000000;
  const D = 86400000;
  it('masa depan & lampau', () => {
    assert.equal(formatRelative(NOW + 3 * D, NOW), 'dalam 3 hari');
    assert.equal(formatRelative(NOW - 3 * D, NOW), '3 hari yang lalu');
    assert.equal(formatRelative(NOW + 90000, NOW), 'dalam 1 menit'); // 90 dtk dibulatkan ke bawah
    assert.equal(formatRelative(NOW - 45000, NOW), '45 detik yang lalu');
    assert.equal(formatRelative(NOW + 2 * 365 * D, NOW), 'dalam 2 tahun');
    assert.equal(formatRelative(NOW, NOW), 'sekarang');
  });
});

describe('describeInstantUtc', () => {
  it('2009-02-13 adalah Jumat, hari ke-44 tahun itu (UTC)', () => {
    const d = describeInstantUtc(new Date(Date.UTC(2009, 1, 13, 23, 31, 30)));
    assert.equal(d.weekday, 'Jumat');
    assert.equal(d.dayOfYear, 44);
    assert.equal(d.year, 2009);
  });
});

// ------------------------------------------------------------------
// NET-3: helper zona waktu src/lib/time-pipeline/zones.ts untuk #116.
// Fixture DST dihitung INDEPENDEN dari implementasi (probe Intl
// terpisah): America/New_York spring-forward 2026-03-08 dan
// fall-back 2026-11-01; offset F9 -300 <-> -240.
// ------------------------------------------------------------------
import {
  offsetMinutesAt,
  formatOffset,
  zonedParts,
  localToUtc,
  localToUtcTemporal,
  resolveLocalToUtc,
  temporalAvailable,
  windowToUtc,
  intersectWindows,
  dayShift,
  dstTransitionNear,
  listTimeZones,
} from '../src/lib/time-pipeline/index.ts';

describe('offsetMinutesAt — offset per instant, bukan konstanta zona (F9)', () => {
  it('America/New_York: -300 sebelum transisi Maret 2026, -240 sesudahnya', () => {
    assert.equal(offsetMinutesAt('America/New_York', Date.UTC(2026, 2, 7, 12)), -300);
    assert.equal(offsetMinutesAt('America/New_York', Date.UTC(2026, 2, 9, 12)), -240);
  });
  it('America/New_York: -240 sebelum transisi November 2026, -300 sesudahnya', () => {
    assert.equal(offsetMinutesAt('America/New_York', Date.UTC(2026, 9, 31, 12)), -240);
    assert.equal(offsetMinutesAt('America/New_York', Date.UTC(2026, 10, 2, 12)), -300);
  });
  it('zona ganjil: Lord Howe bergeser 30 menit (660 DST / 630 standar)', () => {
    assert.equal(offsetMinutesAt('Australia/Lord_Howe', Date.UTC(2026, 0, 15)), 660);
    assert.equal(offsetMinutesAt('Australia/Lord_Howe', Date.UTC(2026, 6, 15)), 630);
  });
  it('zona ganjil: Kathmandu +345 dan Chatham +825/+765 (45 menit)', () => {
    assert.equal(offsetMinutesAt('Asia/Kathmandu', Date.UTC(2026, 0, 15)), 345);
    assert.equal(offsetMinutesAt('Pacific/Chatham', Date.UTC(2026, 0, 15)), 825);
    assert.equal(offsetMinutesAt('Pacific/Chatham', Date.UTC(2026, 6, 15)), 765);
  });
  it('formatOffset menampilkan menit untuk offset 45/30 menit', () => {
    assert.equal(formatOffset(345), 'UTC+05:45');
    assert.equal(formatOffset(-300), 'UTC-05:00');
    assert.equal(formatOffset(420), 'UTC+07:00');
    assert.equal(formatOffset(0), 'UTC+00:00');
  });
});

describe('localToUtc — klasifikasi exact / gap / fold terverifikasi round-trip', () => {
  it('exact: New York 2026-01-15 09:00 lokal = 14:00Z (EST -300)', () => {
    const r = localToUtc('America/New_York', 2026, 1, 15, 540);
    assert.deepEqual(r, { kind: 'exact', ms: Date.UTC(2026, 0, 15, 14) });
  });
  it('gap: New York 2026-03-08 02:30 tidak pernah ada (spring forward)', () => {
    assert.deepEqual(localToUtc('America/New_York', 2026, 3, 8, 150), { kind: 'gap' });
  });
  it('fold: New York 2026-11-01 01:30 terjadi dua kali (05:30Z EDT & 06:30Z EST)', () => {
    const r = localToUtc('America/New_York', 2026, 11, 1, 90);
    assert.equal(r.kind, 'fold');
    assert.deepEqual(r.ms, [Date.UTC(2026, 10, 1, 5, 30), Date.UTC(2026, 10, 1, 6, 30)]);
  });
  it('gap/fold Lord Howe hanya 30 menit (terbukti probe Intl)', () => {
    // Mundur 5 Apr 2026 pukul 02:00 (+660) -> 01:30 (+630): wall
    // 01:30-01:59 terjadi dua kali (fold). Maju 4 Okt 2026 pukul
    // 02:00 (+630) -> 02:30 (+660): wall 02:00-02:29 tidak ada (gap).
    assert.equal(localToUtc('Australia/Lord_Howe', 2026, 4, 5, 105).kind, 'fold');
    assert.equal(localToUtc('Australia/Lord_Howe', 2026, 10, 4, 135).kind, 'gap');
  });
});

describe('windowToUtc + intersectWindows — irisan sadar tanggal', () => {
  it('Jakarta 09-17 & London 09-17 pada 2026-01-13 beririsan 09:00-10:00Z', () => {
    const j = windowToUtc('Asia/Jakarta', 2026, 1, 13, 540, 1020);
    const l = windowToUtc('Europe/London', 2026, 1, 13, 540, 1020);
    assert.equal(j.startMs, Date.UTC(2026, 0, 13, 2));
    assert.equal(j.endMs, Date.UTC(2026, 0, 13, 10));
    const ix = intersectWindows([j, l]);
    assert.deepEqual(ix, { startMs: Date.UTC(2026, 0, 13, 9), endMs: Date.UTC(2026, 0, 13, 10) });
  });
  it('Jakarta 09-17 & Los Angeles 09-17 pada 2026-01-13 TIDAK beririsan', () => {
    const j = windowToUtc('Asia/Jakarta', 2026, 1, 13, 540, 1020);
    const la = windowToUtc('America/Los_Angeles', 2026, 1, 13, 540, 1020);
    assert.equal(intersectWindows([j, la]), null);
  });
  it('irisan berubah oleh DST: Jakarta & London pada 2026-07-13 bergeser 1 jam', () => {
    const j = windowToUtc('Asia/Jakarta', 2026, 7, 13, 540, 1020);
    const l = windowToUtc('Europe/London', 2026, 7, 13, 540, 1020);
    const ix = intersectWindows([j, l]);
    // London BST (UTC+1): jendela 08:00-16:00Z -> irisan 08:00-10:00Z.
    assert.deepEqual(ix, { startMs: Date.UTC(2026, 6, 13, 8), endMs: Date.UTC(2026, 6, 13, 10) });
  });
  it('jendela melewati tengah malam: Jakarta 22:00-06:00', () => {
    const w = windowToUtc('Asia/Jakarta', 2026, 1, 13, 1320, 360);
    assert.equal(w.crossesMidnight, true);
    assert.equal(w.startMs, Date.UTC(2026, 0, 13, 15));
    assert.equal(w.endMs, Date.UTC(2026, 0, 13, 23));
  });
});

describe('dayShift + dstTransitionNear + daftar zona', () => {
  it('instant 2026-01-15T02:00Z: New York masih 14 Jan (shift -1 vs Jakarta), London tanggal sama', () => {
    const ms = Date.UTC(2026, 0, 15, 2);
    assert.equal(dayShift('America/New_York', 'Asia/Jakarta', ms), -1);
    assert.equal(dayShift('Europe/London', 'Asia/Jakarta', ms), 0);
    const p = zonedParts('Asia/Jakarta', ms);
    assert.deepEqual([p.year, p.month, p.day, p.hour], [2026, 1, 15, 9]);
  });
  it('transisi dalam 7 hari: New York dari 2026-03-02 -> +60 menit pada 8 Mar', () => {
    const t = dstTransitionNear('America/New_York', 2026, 3, 2);
    assert.deepEqual(t, { deltaMinutes: 60, year: 2026, month: 3, day: 8 });
  });
  it('transisi dalam 7 hari: New York dari 2026-10-26 -> -60 menit pada 1 Nov', () => {
    const t = dstTransitionNear('America/New_York', 2026, 10, 26);
    assert.deepEqual(t, { deltaMinutes: -60, year: 2026, month: 11, day: 1 });
  });
  it('Jakarta tidak punya transisi: null', () => {
    assert.equal(dstTransitionNear('Asia/Jakarta', 2026, 3, 2), null);
  });
  it('daftar zona dari runtime pengguna; jumlahnya TIDAK dikunci (Jebakan 20)', () => {
    const { zones, source } = listTimeZones();
    assert.ok(zones.includes('Asia/Jakarta'));
    assert.ok(zones.includes('America/New_York'));
    assert.ok(zones.length > 100);
    assert.ok(source === 'runtime' || source === 'fallback');
  });
});

describe('Temporal — jalur progresif hanya bila identik (delta 08-10)', () => {
  const fixtures = [
    ['America/New_York', 2026, 1, 15, 540],
    ['America/New_York', 2026, 3, 8, 150],
    ['America/New_York', 2026, 11, 1, 90],
    ['Australia/Lord_Howe', 2026, 10, 4, 105],
    ['Asia/Kathmandu', 2026, 6, 1, 720],
  ];
  it('bila Temporal terdeteksi: identik Intl pada semua fixture; bila tidak: Intl yang berlaku', () => {
    for (const [zone, y, mo, d, mins] of fixtures) {
      const intl = localToUtc(zone, y, mo, d, mins);
      const temp = localToUtcTemporal(zone, y, mo, d, mins);
      if (temporalAvailable()) {
        assert.deepEqual(temp, intl, `Temporal harus identik Intl untuk ${zone} ${y}-${mo}-${d} ${mins}`);
        assert.equal(resolveLocalToUtc(zone, y, mo, d, mins).engine, 'temporal');
      } else {
        assert.equal(temp, null);
        assert.equal(resolveLocalToUtc(zone, y, mo, d, mins).engine, 'intl');
        assert.deepEqual(resolveLocalToUtc(zone, y, mo, d, mins).resolution, intl);
      }
    }
  });
});
