// Tes Kategori 7 DSG-3: generator CSS visual — state→string untuk gradien
// (#101), box-shadow berlapis (#102), glassmorphism & neumorphism (#103).
// Aturan spek yang dikunci di sini:
// - String gradien MEMUAT ruang interpolasi & metode hue yang dipilih
//   (Jebakan 5: perbedaan sRGB vs OKLCH harus nyata di output, bukan janji).
// - Metode hue hanya sah untuk ruang polar (hsl/hwb/lch/oklch).
// - Urutan lapis box-shadow = urutan state (lapis pertama ditulis pertama).
// - Ekspor glass SELALU memuat fallback solid + blok @supports
//   backdrop-filter (konsep §2 #103, U2 tidak menghalangi).
// - Turunan bayangan Neu dihitung di OKLCH: terang LEBIH terang, gelap
//   LEBIH gelap dari warna dasar — bukan tebakan kanal RGB.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  serializeGradient,
  addStop,
  removeStop,
  interpolateColorAt,
  isPolarSpace,
} from '../src/lib/css-pipeline/gradient.ts';
import {
  serializeBoxShadow,
  shadowColor,
  moveLayer,
  duplicateLayer,
  SHADOW_PRESETS,
} from '../src/lib/css-pipeline/shadow.ts';
import {
  glassCss,
  glassBackground,
  neuColors,
  neuBoxShadow,
  neuCss,
} from '../src/lib/css-pipeline/glass.ts';
import { parseColor, toOklch } from '../src/lib/color-pipeline/color.ts';

const baseGradient = {
  kind: 'linear',
  angle: 90,
  fromAngle: 0,
  shape: 'ellipse',
  size: 'farthest-corner',
  cx: 50,
  cy: 50,
  space: 'srgb',
  hue: 'shorter',
  stops: [
    { color: '#2563eb', pos: 0 },
    { color: '#facc15', pos: 100 },
  ],
};

describe('#101 serialisasi gradien', () => {
  it('linear memuat sudut, ruang interpolasi srgb, dan posisi stop', () => {
    assert.equal(
      serializeGradient(baseGradient),
      'linear-gradient(90deg in srgb, #2563eb 0%, #facc15 100%)',
    );
  });

  it('ruang polar memuat metode hue yang dipilih', () => {
    const s = serializeGradient({ ...baseGradient, space: 'oklch', hue: 'longer' });
    assert.equal(s, 'linear-gradient(90deg in oklch longer hue, #2563eb 0%, #facc15 100%)');
  });

  it('ruang non-polar TIDAK memuat metode hue', () => {
    const s = serializeGradient({ ...baseGradient, space: 'srgb-linear', hue: 'longer' });
    assert.equal(s, 'linear-gradient(90deg in srgb-linear, #2563eb 0%, #facc15 100%)');
    assert.ok(!s.includes('hue'));
    assert.equal(isPolarSpace('srgb'), false);
    assert.equal(isPolarSpace('oklch'), true);
    assert.equal(isPolarSpace('hsl'), true);
  });

  it('radial memuat bentuk, ukuran, dan posisi pusat', () => {
    const s = serializeGradient({
      ...baseGradient, kind: 'radial', shape: 'circle', size: 'closest-side', cx: 30, cy: 40, space: 'oklab',
    });
    assert.equal(s, 'radial-gradient(circle closest-side at 30% 40% in oklab, #2563eb 0%, #facc15 100%)');
  });

  it('conic memuat sudut awal dan posisi pusat', () => {
    const s = serializeGradient({
      ...baseGradient, kind: 'conic', fromAngle: 45, space: 'hsl', hue: 'increasing',
      stops: [{ color: 'red', pos: 0 }, { color: 'blue', pos: 100 }],
    });
    assert.equal(s, 'conic-gradient(from 45deg at 50% 50% in hsl increasing hue, red 0%, blue 100%)');
  });

  it('A/B: string sRGB dan OKLCH untuk stop yang sama BERBEDA', () => {
    const a = serializeGradient({ ...baseGradient, space: 'srgb' });
    const b = serializeGradient({ ...baseGradient, space: 'oklch' });
    assert.notEqual(a, b);
    assert.ok(a.includes('in srgb'));
    assert.ok(b.includes('in oklch'));
  });
});

describe('#101 operasi stop', () => {
  it('addStop menyisipkan terurut menurut posisi', () => {
    const out = addStop(baseGradient.stops, 50, '#22c55e');
    assert.deepEqual(out.map((s) => s.pos), [0, 50, 100]);
    assert.equal(out[1].color, '#22c55e');
  });

  it('removeStop menolak menghapus di bawah 2 stop', () => {
    const two = baseGradient.stops;
    assert.equal(removeStop(two, 0).length, 2);
    const three = addStop(two, 50, '#22c55e');
    assert.equal(removeStop(three, 1).length, 2);
  });

  it('interpolateColorAt: titik tengah hitam→putih adalah abu netral di OKLCH L≈0,5', () => {
    const stops = [{ color: '#000000', pos: 0 }, { color: '#ffffff', pos: 100 }];
    const mid = interpolateColorAt(stops, 50);
    const c = parseColor(mid);
    assert.ok(c, `warna tengah tidak valid: ${mid}`);
    const o = toOklch(c);
    assert.ok(Math.abs((o.l ?? 0) - 0.5) < 0.02, `L=${o.l}`);
    assert.ok((o.c ?? 1) < 0.02, `C=${o.c} — titik tengah harus netral`);
    assert.equal(interpolateColorAt(stops, 0), '#000000');
  });
});

const layer = (over = {}) => ({
  x: 8, y: 8, blur: 0, spread: 0, color: '#111827', inset: false, enabled: true, ...over,
});

describe('#102 serialisasi box-shadow', () => {
  it('satu lapis keras (retro) terserialisasi persis', () => {
    assert.equal(serializeBoxShadow([layer()]), '8px 8px 0px 0px #111827');
  });

  it('urutan lapis mengikuti urutan state; inset tertulis', () => {
    const s = serializeBoxShadow([
      layer({ x: 0, y: 2, blur: 4, color: 'rgba(0, 0, 0, 0.2)' }),
      layer({ x: 0, y: 0, blur: 12, color: '#a855f7', inset: true }),
    ]);
    assert.equal(s, '0px 2px 4px 0px rgba(0, 0, 0, 0.2), inset 0px 0px 12px 0px #a855f7');
  });

  it('lapis nonaktif dikeluarkan; semua nonaktif → none', () => {
    assert.equal(serializeBoxShadow([layer({ enabled: false })]), 'none');
    assert.equal(serializeBoxShadow([]), 'none');
    const s = serializeBoxShadow([layer({ enabled: false }), layer({ x: 1 })]);
    assert.equal(s, '1px 8px 0px 0px #111827');
  });

  it('shadowColor: alpha < 1 → rgba(), alpha = 1 → hex apa adanya', () => {
    assert.equal(shadowColor('#000000', 0.2), 'rgba(0, 0, 0, 0.2)');
    assert.equal(shadowColor('#a855f7', 1), '#a855f7');
    assert.equal(shadowColor('#a855f7', 0.55), 'rgba(168, 85, 247, 0.55)');
  });

  it('moveLayer menukar posisi; duplicateLayer menyisipkan salinan sesudahnya', () => {
    const ls = [layer({ x: 1 }), layer({ x: 2 }), layer({ x: 3 })];
    assert.deepEqual(moveLayer(ls, 0, 1).map((l) => l.x), [2, 1, 3]);
    assert.deepEqual(moveLayer(ls, 0, -1).map((l) => l.x), [1, 2, 3]);
    const dup = duplicateLayer(ls, 1);
    assert.equal(dup.length, 4);
    assert.deepEqual(dup.map((l) => l.x), [1, 2, 2, 3]);
  });

  it('preset material berisi 3 lapis terurut umbra→penumbra→ambient', () => {
    const m = SHADOW_PRESETS['material-sedang'];
    assert.ok(m, 'preset material-sedang harus ada');
    assert.equal(m.layers.length, 3);
    const s = serializeBoxShadow(m.layers);
    assert.ok(s.indexOf('rgba(0, 0, 0, 0.2)') < s.indexOf('rgba(0, 0, 0, 0.14)'));
    assert.ok(s.indexOf('rgba(0, 0, 0, 0.14)') < s.indexOf('rgba(0, 0, 0, 0.12)'));
    for (const key of ['material-rendah', 'material-tinggi', 'retro', 'glow', 'lembut', 'inset']) {
      assert.ok(SHADOW_PRESETS[key]?.layers.length >= 1, `preset ${key} hilang`);
    }
  });
});

const glassState = {
  tint: '#ffffff', alpha: 0.25, blur: 16, saturate: 160,
  borderAlpha: 0.35, borderWidth: 1, radius: 20,
};

describe('#103 glassmorphism', () => {
  it('glassBackground memakai tint + alpha state', () => {
    assert.equal(glassBackground(glassState), 'rgba(255, 255, 255, 0.25)');
  });

  it('ekspor SELALU memuat fallback solid SEBELUM blok @supports backdrop-filter', () => {
    const css = glassCss(glassState);
    const supportsAt = css.indexOf('@supports');
    assert.ok(supportsAt > 0, 'blok @supports wajib ada');
    const fallbackAt = css.indexOf('background: rgb(255, 255, 255);');
    assert.ok(fallbackAt >= 0 && fallbackAt < supportsAt, 'fallback solid harus mendahului @supports');
    assert.ok(css.includes('backdrop-filter: blur(16px) saturate(160%)'));
    assert.ok(css.includes('-webkit-backdrop-filter: blur(16px) saturate(160%)'));
    assert.ok(css.includes('background: rgba(255, 255, 255, 0.25);'));
    assert.ok(css.includes('border-radius: 20px;'));
  });
});

const neuState = {
  base: '#e0e5ec', distance: 8, blur: 16, intensity: 0.5, shape: 'flat', radius: 24,
};

describe('#103 neumorphism — turunan OKLCH', () => {
  it('warna terang LEBIH terang dan warna gelap LEBIH gelap dari dasar di OKLCH', () => {
    const { light, dark } = neuColors(neuState.base, neuState.intensity);
    const baseL = toOklch(parseColor(neuState.base)).l ?? 0;
    const lightL = toOklch(parseColor(light)).l ?? 0;
    const darkL = toOklch(parseColor(dark)).l ?? 0;
    assert.ok(lightL > baseL, `light L=${lightL} harus > base L=${baseL}`);
    assert.ok(darkL < baseL, `dark L=${darkL} harus < base L=${baseL}`);
  });

  it('intensitas lebih besar → jarak L terang/gelap lebih lebar', () => {
    const lo = neuColors(neuState.base, 0.2);
    const hi = neuColors(neuState.base, 0.9);
    const span = (n) =>
      (toOklch(parseColor(n.light)).l ?? 0) - (toOklch(parseColor(n.dark)).l ?? 0);
    assert.ok(span(hi) > span(lo));
  });

  it('flat: dua bayangan luar berlawanan arah; pressed: keduanya inset', () => {
    const flat = neuBoxShadow(neuState);
    assert.ok(flat.startsWith('8px 8px 16px'), flat);
    assert.ok(flat.includes('-8px -8px 16px'), flat);
    assert.ok(!flat.includes('inset'));
    const pressed = neuBoxShadow({ ...neuState, shape: 'pressed' });
    assert.equal((pressed.match(/inset/g) ?? []).length, 2);
  });

  it('neuCss: convex/cekung memakai gradien latar 145deg, flat tidak', () => {
    assert.ok(neuCss({ ...neuState, shape: 'convex' }).includes('linear-gradient(145deg'));
    assert.ok(neuCss({ ...neuState, shape: 'concave' }).includes('linear-gradient(145deg'));
    assert.ok(!neuCss(neuState).includes('linear-gradient'));
    assert.ok(neuCss(neuState).includes('border-radius: 24px;'));
  });
});
