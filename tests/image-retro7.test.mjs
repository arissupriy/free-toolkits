// Tes RETRO-7: logika murni presentasi 6 tool C gambar (pengelompokan EXIF,
// GPS desimal, kalkulator cetak DPI, statistik Base64, diff strip).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  groupExifFields, gpsDecimal, gpsPoint, gpsFromBytes, formatExifValue,
  printSizeCm, base64Stats, stripDiff,
} from '../src/lib/image-pipeline/retro7.ts';

const FIELDS = {
  Make: 'Canon', Model: 'EOS Test', Orientation: '6',
  'Tag0x829a': '0.0080', 'Tag0x829d': '2.8000', 'Tag0x8827': '400',
  'Tag0x920a': '50.0000',
  GPSLatitudeRef: 'S', GPSLatitude: '6.0000,12.0000,0.0000',
  GPSLongitudeRef: 'E', GPSLongitude: '106.0000,49.0000,12.0000',
  GPSAltitude: '15.0000',
  DateTimeOriginal: '2026:12:10 21:30:00', DateTime: '2026:12:11 02:00:00',
  Aneh: 'nilai',
};

describe('groupExifFields', () => {
  it('mengelompokkan kamera/eksposur/GPS/linimasa/lainnya, tak ada field hilang', () => {
    const groups = groupExifFields(FIELDS);
    assert.deepEqual(groups.map((g) => g.id), ['kamera', 'eksposur', 'gps', 'linimasa', 'lainnya']);
    const total = groups.reduce((a, g) => a + g.rows.length, 0);
    assert.equal(total, Object.keys(FIELDS).length);
    const eks = groups.find((g) => g.id === 'eksposur');
    assert.ok(eks.rows.some((r) => r.value === '1/125 detik'));
    assert.ok(eks.rows.some((r) => r.value === 'f/2.8'));
    assert.ok(eks.rows.some((r) => r.value === 'ISO 400'));
    assert.ok(eks.rows.some((r) => r.value === '50 mm'));
  });
  it('field kosong dilewati, grup kosong tidak muncul', () => {
    assert.deepEqual(groupExifFields({ Make: '' }), []);
    assert.deepEqual(groupExifFields({}).length, 0);
  });
});

describe('GPS', () => {
  it('DMS + ref S/E menjadi desimal bertanda benar', () => {
    assert.equal(gpsDecimal('6.0000,12.0000,0.0000', 'S'), -6.2);
    assert.equal(gpsDecimal('106,49,12', 'E'), 106.82);
    assert.equal(gpsDecimal('bukan,angka', 'N'), null);
  });
  it('gpsPoint dari fields lengkap; null bila tak ada GPS', () => {
    const p = gpsPoint(FIELDS);
    assert.equal(p.lat, -6.2); assert.equal(p.lon, 106.82); assert.equal(p.altitude, '15 m');
    assert.equal(gpsPoint({ Make: 'Canon' }), null);
  });
});

describe('formatExifValue', () => {
  it('tanggal EXIF dinormalkan, orientasi diberi nama', () => {
    assert.equal(formatExifValue('DateTimeOriginal', '2026:12:10 21:30:00'), '2026-12-10 21:30:00');
    assert.equal(formatExifValue('Orientation', '6'), '6 (Putar 90° CW)');
    assert.equal(formatExifValue('Tag0x829a', '2.0000'), '2 detik');
  });
});

describe('printSizeCm (kalkulator DPI)', () => {
  it('3000x2000 @300dpi = 25.4 x 16.9 cm; @72 lebih besar', () => {
    assert.deepEqual(printSizeCm(3000, 2000, 300), { widthCm: 25.4, heightCm: 16.9 });
    assert.equal(printSizeCm(3000, 2000, 72).widthCm, 105.8);
  });
  it('input tak valid -> null', () => {
    assert.equal(printSizeCm(0, 100, 300), null);
    assert.equal(printSizeCm(100, 100, 0), null);
  });
});

describe('base64Stats', () => {
  it('ekspansi +33% dan panjang total termasuk awalan data URI', () => {
    const s = base64Stats({ mime: 'image/png', base64Length: 400, originalBytes: 300 }, true);
    assert.equal(s.expansionPct, 33.3);
    assert.equal(s.totalLength, 400 + 'data:image/png;base64,'.length);
    assert.equal(s.dataUri, true);
    const bare = base64Stats({ mime: 'image/png', base64Length: 400, originalBytes: 300 }, false);
    assert.equal(bare.totalLength, 400); assert.equal(bare.dataUri, false);
  });
});

describe('stripDiff', () => {
  it('hitungan segmen terhapus + hemat byte/persen + field sebelum', () => {
    const d = stripDiff(
      { removed: ['EXIF (APP1)', 'Comment'], originalBytes: 1000, cleanBytes: 900 },
      FIELDS,
    );
    assert.equal(d.removedCount, 2);
    assert.equal(d.savedBytes, 100); assert.equal(d.savedPct, 10);
    assert.equal(d.beforeFieldCount, Object.keys(FIELDS).length);
    assert.equal(stripDiff({ removed: [], originalBytes: 5, cleanBytes: 5 }).beforeFieldCount, null);
  });
});

describe('gpsFromBytes', () => {
  it('JPEG APP1: menit/detik terbaca penuh (meta engine derajat saja)', () => {
    // TIFF LE: IFD0(ptr GPS) -> GPSIFD(latRef,lat,lonRef,lon)
    const tiff = new Uint8Array(8 + 18 + 2 + 48 + 4 + 48);
    const dv = new DataView(tiff.buffer);
    tiff.set([0x49, 0x49, 42, 0], 0); dv.setUint32(4, 8, true);
    const gpsOff = 26, latOff = gpsOff + 54, lonOff = latOff + 24;
    dv.setUint16(8, 1, true);
    dv.setUint16(10, 0x8825, true); dv.setUint16(12, 4, true);
    dv.setUint32(14, 1, true); dv.setUint32(18, gpsOff, true);
    dv.setUint16(gpsOff, 4, true);
    const entry = (i, tag, type, count, val) => {
      const e = gpsOff + 2 + i * 12;
      dv.setUint16(e, tag, true); dv.setUint16(e + 2, type, true);
      dv.setUint32(e + 4, count, true);
      if (typeof val === 'number') dv.setUint32(e + 8, val, true);
      else tiff.set(val, e + 8);
    };
    const enc = new TextEncoder();
    entry(0, 1, 2, 2, enc.encode('S\0'));
    entry(1, 2, 5, 3, latOff);
    entry(2, 3, 2, 2, enc.encode('E\0'));
    entry(3, 4, 5, 3, lonOff);
    const rat = (o, n, d) => { dv.setUint32(o, n, true); dv.setUint32(o + 4, d, true); };
    rat(latOff, 6, 1); rat(latOff + 8, 12, 1); rat(latOff + 16, 0, 1);
    rat(lonOff, 106, 1); rat(lonOff + 8, 49, 1); rat(lonOff + 16, 12, 1);
    const app1Len = 2 + 6 + tiff.length;
    const jpg = new Uint8Array(2 + 2 + app1Len + 2);
    jpg.set([0xff, 0xd8, 0xff, 0xe1, app1Len >> 8, app1Len & 0xff], 0);
    jpg.set(enc.encode('Exif\0\0'), 6);
    jpg.set(tiff, 12);
    const p = gpsFromBytes(jpg);
    assert.equal(p.lat, -6.2); assert.equal(p.lon, 106.82);
    assert.equal(gpsFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xda])), null);
  });
});
