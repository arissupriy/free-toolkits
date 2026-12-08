// Tes Kategori 7 DSG-1: fondasi color-pipeline di atas culori 4.0.2.
// Nilai referensi diambil dari culori sendiri (dibaca dari paket terpasang)
// plus fixture keras untuk warna yang dikenal luas. Aturan spek yang diuji:
// - Lab/LCH memakai white point D50 (bukan D65) — dibuktikan berbeda.
// - Warna di luar gamut sRGB DIPETAKAN (CSS Color 4 gamut mapping via
//   toGamut culori), BUKAN dikliping kanal mentah.
// - CMYK = formula naif milik sendiri (culori tidak punya CMYK), terlabel.
// - Parse menolak string tidak valid / kanal di luar rentang — tidak pernah
//   menghasilkan NaN diam-diam.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseColor,
  toOklch,
  toRgb,
  toHsl,
  toLab,
  toLab65,
  toXyz50,
  toP3,
  formatString,
  getChannels,
  colorFromChannels,
  FORMAT_IDS,
} from '../src/lib/color-pipeline/color.ts';
import { rgbToCmyk, cmykToRgb, CMYK_LABEL } from '../src/lib/color-pipeline/cmyk.ts';
import { inSrgbGamut, inP3Gamut, mapToSrgb } from '../src/lib/color-pipeline/gamut.ts';
import { relativeLuminance, contrastRatio, simulateCvd } from '../src/lib/color-pipeline/vision.ts';
import { shadeScale } from '../src/lib/color-pipeline/scale.ts';

const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;
const BLUE = '#3b82f6'; // biru acuan: rgb(59, 130, 246)

describe('parse + konversi acuan (culori 4.0.2)', () => {
  it('mengurai HEX ke semua ruang acuan', () => {
    const c = parseColor(BLUE);
    assert.ok(c);
    const rgb = toRgb(c);
    assert.deepEqual([Math.round(rgb.r * 255), Math.round(rgb.g * 255), Math.round(rgb.b * 255)], [59, 130, 246]);
    const oklch = toOklch(c);
    assert.ok(near(oklch.l, 0.6231, 0.001), `l=${oklch.l}`);
    assert.ok(near(oklch.c, 0.188, 0.001), `c=${oklch.c}`);
    assert.ok(near(oklch.h, 259.81, 0.05), `h=${oklch.h}`);
    const hsl = toHsl(c);
    assert.ok(near(hsl.h, 217.2, 0.2), `h=${hsl.h}`);
    assert.ok(near(hsl.s * 100, 91.2, 0.3), `s=${hsl.s}`);
    assert.ok(near(hsl.l * 100, 59.8, 0.3), `l=${hsl.l}`);
    const xyz = toXyz50(c);
    assert.ok(near(xyz.x, 0.2369, 0.001) && near(xyz.y, 0.2256, 0.001) && near(xyz.z, 0.6804, 0.001));
    const p3 = toP3(c);
    assert.ok(near(p3.r, 0.3047, 0.001) && near(p3.g, 0.5035, 0.001) && near(p3.b, 0.9338, 0.001));
  });

  it('Lab memakai D50 — terbukti berbeda dari Lab65 pada warna uji yang sama', () => {
    const c = parseColor(BLUE);
    const d50 = toLab(c);
    const d65 = toLab65(c);
    assert.ok(near(d50.l, 54.62, 0.05), `L d50=${d50.l}`);
    assert.ok(near(d50.a, 8.76, 0.05), `a d50=${d50.a}`);
    assert.ok(near(d50.b, -65.79, 0.05), `b d50=${d50.b}`);
    assert.ok(Math.abs(d50.a - d65.a) > 5, `a D50 (${d50.a}) harus jauh dari D65 (${d65.a})`);
  });

  it('hitam dan putih ekstrem tetap eksak', () => {
    const black = toLab(parseColor('#000000'));
    assert.ok(near(black.l, 0, 0.01) && near(black.a, 0, 0.01) && near(black.b, 0, 0.01));
    const white = toLab(parseColor('#ffffff'));
    assert.ok(near(white.l, 100, 0.01) && near(white.a, 0, 0.05) && near(white.b, 0, 0.05));
    assert.equal(formatString(parseColor('#ffffff'), 'hex'), '#ffffff');
    assert.equal(formatString(parseColor('#000000'), 'hex'), '#000000');
  });

  it('alpha bertahan lintas format (HEX8 <-> RGBA)', () => {
    const c = parseColor('#3b82f680');
    assert.ok(c);
    assert.ok(near(c.alpha, 128 / 255, 0.001), `alpha=${c.alpha}`);
    assert.equal(formatString(c, 'hex'), '#3b82f680');
    assert.equal(formatString(c, 'rgb'), 'rgba(59, 130, 246, 0.5)');
    assert.equal(formatString(parseColor(BLUE), 'rgb'), 'rgb(59, 130, 246)');
  });

  it('string CSS modern ikut terurai (oklch, display-p3, nama warna)', () => {
    assert.ok(parseColor('oklch(0.7 0.3 30)'));
    const p3red = parseColor('color(display-p3 1 0 0)');
    assert.ok(p3red && p3red.mode === 'p3');
    assert.equal(formatString(parseColor('rebeccapurple'), 'hex'), '#663399');
  });
});

describe('parse menolak input tidak valid (tidak pernah NaN diam-diam)', () => {
  for (const bad of ['bukan-warna', '#12', '#gggggg', 'rgb(999, 0, 0)', 'rgb(1, 2)', '', 'hwb(120 150% 0%)', 'hsv(120, 50%, 50%)']) {
    it(`menolak ${JSON.stringify(bad)}`, () => {
      assert.equal(parseColor(bad), undefined);
    });
  }
  it('menolak nilai non-string dan objek kosong', () => {
    assert.equal(parseColor(undefined), undefined);
    assert.equal(parseColor(42), undefined);
  });
});

describe('format string per format (untuk salin + tampil)', () => {
  const c = parseColor(BLUE);
  it('menghasilkan notasi yang dikenal per format', () => {
    assert.equal(formatString(c, 'hsl'), 'hsl(217, 91%, 60%)');
    assert.equal(formatString(c, 'hsv'), 'hsv(217, 76%, 96%)');
    assert.equal(formatString(c, 'hwb'), 'hwb(217 23% 4%)');
    assert.equal(formatString(c, 'oklch'), 'oklch(62.3% 0.188 259.8)');
    assert.equal(formatString(c, 'lab'), 'lab(54.6% 8.8 -65.8)');
    assert.equal(formatString(c, 'xyz'), 'color(xyz-d50 0.237 0.226 0.68)');
    assert.equal(formatString(c, 'p3'), 'color(display-p3 0.305 0.503 0.934)');
    assert.equal(formatString(c, 'cmyk'), 'cmyk(76%, 47%, 0%, 4%)');
  });
  it('round-trip: string hasil format bisa diurai kembali ke warna yang sama (±1 kanal)', () => {
    const base = toRgb(c);
    for (const id of FORMAT_IDS) {
      if (id === 'cmyk' || id === 'hsv' || id === 'xyz') continue; // cmyk lossy by design; hsv/xyz bukan notasi CSS yang diurai culori
      const s = formatString(c, id);
      const back = parseColor(s);
      assert.ok(back, `${id}: ${s} harus bisa diurai`);
      const rgb = toRgb(back);
      for (const k of ['r', 'g', 'b']) {
        assert.ok(Math.abs(rgb[k] - base[k]) <= 1.5 / 255, `${id}: ${s} kanal ${k} meleset`);
      }
    }
  });
});

describe('kanal UI (getChannels <-> colorFromChannels)', () => {
  it('daftar format memuat 12 format spek #98', () => {
    assert.deepEqual(FORMAT_IDS, ['hex', 'rgb', 'hsl', 'hsv', 'hwb', 'oklch', 'oklab', 'lab', 'lch', 'xyz', 'p3', 'cmyk']);
  });
  it('round-trip kanal per format mengembalikan HEX yang sama', () => {
    const c = parseColor(BLUE);
    for (const id of FORMAT_IDS) {
      if (id === 'hex') continue;
      const back = colorFromChannels(id, getChannels(c, id), c.alpha ?? 1);
      assert.equal(formatString(back, 'hex'), '#3b82f6', `format ${id}`);
    }
  });
  it('mengedit kanal RGB mengubah warna secara dua arah', () => {
    const red = colorFromChannels('rgb', [255, 0, 0], 1);
    assert.equal(formatString(red, 'hex'), '#ff0000');
    assert.deepEqual(getChannels(red, 'rgb'), [255, 0, 0]);
  });
});

describe('gamut: bendera + pemetaan CSS Color 4 (bukan kliping)', () => {
  const wide = parseColor('oklch(0.7 0.3 30)');
  it('warna OKLCH lebar terdeteksi di luar sRGB dan di luar P3', () => {
    assert.equal(inSrgbGamut(wide), false);
    assert.equal(inP3Gamut(wide), false);
    assert.equal(inSrgbGamut(parseColor(BLUE)), true);
  });
  it('pemetaan menghasilkan warna hasil gamut mapping culori, bukan kliping kanal', () => {
    const mapped = mapToSrgb(wide);
    assert.equal(formatString(mapped, 'hex'), '#ff5843'); // hasil toGamut('rgb','oklch') culori
    assert.notEqual(formatString(mapped, 'hex'), '#ff0000'); // kliping naif akan memberi ini
    assert.equal(inSrgbGamut(mapped), true);
  });
  it('kanal format sRGB dari warna luar-gamut memakai warna terpeta, bukan nilai mentah', () => {
    const [r, g, b] = getChannels(wide, 'rgb').map((v) => Math.round(v));
    assert.deepEqual([r, g, b], [255, 88, 67]); // kanal #ff5843
  });
});

describe('CMYK naif (formula sendiri, terlabel jujur)', () => {
  it('label persis seperti spek', () => {
    assert.equal(CMYK_LABEL, 'aproksimasi layar (naif), bukan proof cetak');
  });
  it('fixture: putih K=0; hitam C=M=Y=0 K=100; merah murni M=Y=100', () => {
    const white = rgbToCmyk(1, 1, 1);
    assert.deepEqual([white.c, white.m, white.y, white.k], [0, 0, 0, 0]);
    const black = rgbToCmyk(0, 0, 0);
    assert.deepEqual([black.c, black.m, black.y, black.k], [0, 0, 0, 1]);
    const red = rgbToCmyk(1, 0, 0);
    assert.deepEqual([red.c, red.m, red.y, red.k], [0, 1, 1, 0]);
  });
  it('biru acuan: K dari kanal maksimum, C/M/Y proporsional', () => {
    const cmyk = rgbToCmyk(59 / 255, 130 / 255, 246 / 255);
    assert.ok(near(cmyk.k, 0.0353, 0.001), `k=${cmyk.k}`);
    assert.ok(near(cmyk.c, 0.7602, 0.001), `c=${cmyk.c}`);
    assert.ok(near(cmyk.m, 0.4715, 0.001), `m=${cmyk.m}`);
    assert.equal(cmyk.y, 0);
  });
  it('round-trip cmykToRgb mendekati warna asal (dalam toleransi pembulatan)', () => {
    const cmyk = rgbToCmyk(0.23, 0.51, 0.96);
    const back = cmykToRgb(cmyk.c, cmyk.m, cmyk.y, cmyk.k);
    assert.ok(near(back.r, 0.23, 0.005) && near(back.g, 0.51, 0.005) && near(back.b, 0.96, 0.005));
  });
});

describe('WCAG dari modul wcag culori (tidak diturunkan ulang)', () => {
  it('luminansi hitam 0, putih 1, kontras hitam-putih 21', () => {
    assert.equal(relativeLuminance(parseColor('#000000')), 0);
    assert.ok(near(relativeLuminance(parseColor('#ffffff')), 1, 1e-6));
    assert.ok(near(contrastRatio(parseColor('#000000'), parseColor('#ffffff')), 21, 1e-6));
    assert.ok(near(contrastRatio(parseColor('#ffffff'), parseColor('#000000')), 21, 1e-6));
  });
});

describe('simulasi CVD Machado 2009 lewat culori', () => {
  it('severity 0 = identitas; severity 1 mengubah merah untuk protan', () => {
    const red = parseColor('#e11d48');
    const same = simulateCvd(red, 'protan', 0);
    assert.equal(formatString(same, 'hex'), '#e11d48');
    const sim = simulateCvd(red, 'protan', 1);
    assert.notEqual(formatString(sim, 'hex'), '#e11d48');
  });
});

describe('helper tangga warna untuk #107 (OKLCH, jangkar 500 = warna dasar)', () => {
  it('menghasilkan 11 langkah dengan L monoton turun dan langkah 500 eksak', () => {
    const scale = shadeScale(parseColor(BLUE));
    assert.equal(scale.length, 11);
    assert.deepEqual(scale.map((s) => s.step), [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]);
    assert.equal(formatString(scale[5].color, 'hex'), '#3b82f6');
    for (let i = 1; i < scale.length; i++) {
      assert.ok(toOklch(scale[i].color).l < toOklch(scale[i - 1].color).l, `L langkah ${scale[i].step} harus lebih gelap`);
    }
  });
});
