// Tes Kategori 8 NET-5: satuan bandwidth & waktu unduh
// src/lib/devops-pipeline/bandwidth.ts untuk #121.
// Aturan yang dikunci di sini (F20, Jebakan 11):
// - SI pangkat 10, IEC pangkat 2 — tidak pernah dicampur:
//   100 MB @ 100 Mbps = 8 detik PERSIS; 100 MiB @ 100 Mbps =
//   8,388608 detik (BUKAN 8).
// - Tiga arah kalkulator konsisten bolak-balik (waktu <-> laju
//   <-> jumlah data round-trip eksak).
// - Efisiensi adalah pengganda laju efektif (asumsi pengguna):
//   90% -> waktu x 1/(1-0,10), bukan model lain.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SIZE_UNITS,
  RATE_UNITS,
  sizeToBytes,
  bytesToSize,
  rateToBps,
  bpsToRate,
  downloadSeconds,
  requiredBps,
  bytesInTime,
  effectiveBps,
  formatDuration,
} from '../src/lib/devops-pipeline/index.ts';

describe('faktor satuan eksak', () => {
  it('SI pangkat 10 vs IEC pangkat 2 per besaran', () => {
    assert.equal(SIZE_UNITS.MB, 1_000_000);
    assert.equal(SIZE_UNITS.MiB, 1_048_576);
    assert.equal(RATE_UNITS.Mbps, 1_000_000);
    assert.equal(RATE_UNITS.Mibps, 1_048_576);
    assert.equal(sizeToBytes(1, 'MB') / sizeToBytes(1, 'MiB'), 1_000_000 / 1_048_576);
    assert.equal(rateToBps(1, 'Mbps'), 1_000_000, 'Mbps desimal — 1024 di sini adalah bug');
    assert.equal(sizeToBytes(1, 'GiB'), 1024 * 1024 * 1024);
  });
  it('1 byte = 8 bit di semua arah', () => {
    assert.equal(downloadSeconds(1, 8), 1);
    assert.equal(bytesInTime(8, 1), 1);
    assert.equal(requiredBps(1, 1), 8);
  });
});

describe('fixture SI vs IEC (pasangan pembeda basis)', () => {
  it('100 MB (SI) @ 100 Mbps = tepat 8 detik', () => {
    const bytes = sizeToBytes(100, 'MB');
    assert.equal(bytes, 100_000_000);
    assert.equal(downloadSeconds(bytes, rateToBps(100, 'Mbps')), 8);
  });
  it('100 MiB (IEC) @ 100 Mbps = 8,388608 detik — bukan 8', () => {
    const bytes = sizeToBytes(100, 'MiB');
    assert.equal(bytes, 104_857_600);
    const t = downloadSeconds(bytes, rateToBps(100, 'Mbps'));
    assert.ok(Math.abs(t - 8.388608) < 1e-9, `terima ${t}`);
    assert.notEqual(t, 8);
    // Rasio terhadap kasus SI persis faktor IEC/SI per byte.
    assert.ok(Math.abs(t / 8 - 1_048_576 / 1_000_000) < 1e-12);
  });
  it('100 MB @ 100 Mibps juga berbeda: 7,62939453125 detik', () => {
    const t = downloadSeconds(sizeToBytes(100, 'MB'), rateToBps(100, 'Mibps'));
    assert.ok(Math.abs(t - 7.62939453125) < 1e-9, `terima ${t}`);
  });
});

describe('tiga arah konsisten bolak-balik', () => {
  it('ukuran+laju -> waktu -> laju kembali eksak', () => {
    const bytes = sizeToBytes(700, 'MB');
    const bps = rateToBps(50, 'Mbps');
    const t = downloadSeconds(bytes, bps);
    assert.equal(t, 112);
    assert.ok(Math.abs(requiredBps(bytes, t) - bps) < 1e-6);
    assert.ok(Math.abs(bytesInTime(bps, t) - bytes) < 1e-6);
  });
  it('solve laju: 100 MB dalam 8 detik butuh tepat 100 Mbps', () => {
    const bps = requiredBps(sizeToBytes(100, 'MB'), 8);
    assert.equal(bps, 100_000_000);
    assert.equal(bpsToRate(bps, 'Mbps'), 100);
  });
  it('solve data: 100 Mbps selama 60 detik = 750 MB (SI)', () => {
    const bytes = bytesInTime(rateToBps(100, 'Mbps'), 60);
    assert.equal(bytesToSize(bytes, 'MB'), 750);
    assert.ok(Math.abs(bytesToSize(bytes, 'MiB') - 715.2557373046875) < 1e-9);
  });
});

describe('efisiensi = pengganda laju efektif (asumsi pengguna terlihat)', () => {
  it('90% efisiensi -> waktu x 1/(1-0,10)', () => {
    const bytes = sizeToBytes(100, 'MB');
    const base = downloadSeconds(bytes, rateToBps(100, 'Mbps'));
    const eff = downloadSeconds(bytes, effectiveBps(rateToBps(100, 'Mbps'), 90));
    assert.ok(Math.abs(eff - base / 0.9) < 1e-9);
    assert.ok(Math.abs(eff - base * (1 / (1 - 0.10))) < 1e-9);
    assert.equal(effectiveBps(100_000_000, 100), 100_000_000);
    assert.equal(effectiveBps(100_000_000, 50), 50_000_000);
  });
});

describe('formatDuration', () => {
  it('bentuk kanonis per rentang', () => {
    assert.equal(formatDuration(0), '0 detik');
    assert.equal(formatDuration(0.5), '500 milidetik');
    assert.equal(formatDuration(8), '8 detik');
    assert.equal(formatDuration(8.388608), '8,39 detik');
    assert.equal(formatDuration(90), '1 menit 30 detik');
    assert.equal(formatDuration(3600), '1 jam');
    assert.equal(formatDuration(3661), '1 jam 1 menit');
    assert.equal(formatDuration(90000), '1 hari 1 jam');
    assert.equal(formatDuration(Infinity), '—');
    assert.equal(formatDuration(NaN), '—');
  });
});
