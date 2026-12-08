// Tes Kategori 7 DSG-5: kalkulator presisi — konversi satuan CSS (#106),
// matematika clamp() fluid (#108), rasio FPB + breakpoint Tailwind v4 (#112).
// Aturan spek yang dikunci di sini:
// - 1pt = 4/3 px PERSIS (F17 konsep: 1in = 96px, 1pt = 1/72in);
//   1pc = 12pt = 16px persis.
// - Konversi dua arah konsisten (px → satuan → px kembali ke nilai asal).
// - rem/em/%/vw/vh selalu lewat konteks yang DINYATAKAN (root, induk,
//   viewport virtual) — tidak ada konstanta 16px yang disembunyikan
//   (Jebakan 12).
// - slope/intercept clamp() pada titik yang dihitung independen:
//   16px → 24px pada viewport 360 → 1200px.
// - Keadaan tidak sah (min > maks, rentang viewport runtuh) menghasilkan
//   error jujur dan TANPA string clamp — tidak pernah ditukar diam-diam.
// - Rasio tersederhanakan FPB benar (1920×1080 → 16:9).
// - Breakpoint PERSIS theme.css Tailwind v4 (F9 konsep): sm 40rem/640px,
//   md 48/768, lg 64/1024, xl 80/1280, 2xl 96/1536 — BUKAN angka Bootstrap.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PT_TO_PX,
  UNIT_DEFS,
  unitToPx,
  pxToUnit,
  convertUnit,
  formatUnitValue,
  logSliderToPx,
  pxToLogSlider,
  fluidCalc,
  fluidSizeAt,
  serializeClamp,
  gcd,
  simplifyRatio,
  solveOtherSide,
  serializeAspectRatio,
  paddingTopPercent,
  TAILWIND_BREAKPOINTS,
  breakpointAtWidth,
  serializeMediaQuery,
} from '../src/lib/css-pipeline/units.ts';

const CTX = { rootPx: 16, parentPx: 16, viewportW: 1280, viewportH: 800 };

describe('#106 konversi satuan', () => {
  it('1pt = 4/3 px persis (F17) dan 1pc = 16px persis', () => {
    assert.equal(PT_TO_PX, 4 / 3);
    assert.equal(convertUnit(1, 'pt', 'px', CTX), 4 / 3);
    assert.equal(convertUnit(12, 'pt', 'px', CTX), 16);
    assert.equal(convertUnit(16, 'px', 'pt', CTX), 12);
    assert.equal(convertUnit(1, 'pc', 'px', CTX), 16);
    assert.equal(convertUnit(1, 'pc', 'pt', CTX), 12);
    assert.equal(convertUnit(48, 'px', 'pc', CTX), 3);
  });

  it('rem mengikuti root yang dinyatakan, bukan konstanta tersembunyi', () => {
    assert.equal(convertUnit(2, 'rem', 'px', CTX), 32);
    assert.equal(convertUnit(2, 'rem', 'px', { ...CTX, rootPx: 10 }), 20);
    assert.equal(convertUnit(32, 'px', 'rem', { ...CTX, rootPx: 20 }), 1.6);
  });

  it('em dan % relatif ke konteks induk yang dinyatakan', () => {
    const ctx = { ...CTX, parentPx: 20 };
    assert.equal(convertUnit(1.5, 'em', 'px', ctx), 30);
    assert.equal(convertUnit(150, 'percent', 'px', ctx), 30);
    assert.equal(convertUnit(30, 'px', 'percent', ctx), 150);
  });

  it('vw/vh = persen viewport virtual yang dinyatakan', () => {
    assert.equal(convertUnit(50, 'vw', 'px', CTX), 640);
    assert.equal(convertUnit(25, 'vh', 'px', CTX), 200);
    assert.equal(convertUnit(640, 'px', 'vw', CTX), 50);
    assert.equal(convertUnit(50, 'vw', 'px', { ...CTX, viewportW: 360 }), 180);
  });

  it('dua arah konsisten: px → satuan → px kembali persis untuk semua satuan', () => {
    for (const def of UNIT_DEFS) {
      const there = pxToUnit(37.5, def.id, CTX);
      const back = unitToPx(there, def.id, CTX);
      assert.ok(Math.abs(back - 37.5) < 1e-9, `${def.id}: 37.5 → ${there} → ${back}`);
    }
  });

  it('antar satuan non-px lewat jangkar px', () => {
    assert.equal(convertUnit(1, 'rem', 'pt', CTX), 12); // 16px = 12pt
    assert.equal(convertUnit(100, 'vw', 'rem', CTX), 80); // 1280px = 80rem @root16
  });

  it('formatUnitValue: maks 4 desimal, nol ekor dibuang, -0 hilang', () => {
    assert.equal(formatUnitValue(1.3333333), '1.3333');
    assert.equal(formatUnitValue(2.5), '2.5');
    assert.equal(formatUnitValue(16), '16');
    assert.equal(formatUnitValue(-0.00001), '0');
  });

  it('slider logaritmik px: ujung dan titik tengah geometris', () => {
    assert.equal(logSliderToPx(0), 1);
    assert.equal(logSliderToPx(1000), 512);
    // Titik tengah slider = rata-rata geometris √(1×512) ≈ 22,627 → dibulatkan 22,63
    assert.equal(logSliderToPx(500), 22.63);
    assert.equal(pxToLogSlider(1), 0);
    assert.equal(pxToLogSlider(512), 1000);
    const rt = logSliderToPx(pxToLogSlider(100));
    assert.ok(Math.abs(rt - 100) < 0.01, `round-trip 100px → ${rt}`);
  });
});

describe('#108 matematika clamp() fluid', () => {
  // Contoh terhitung independen: 16px → 24px pada viewport 360 → 1200px.
  // slope = 8/840 = 0,009523809…; intercept = 16 − slope×360 = 12,571428…px
  // = 0,785714…rem; koefisien vw = slope×100 = 0,952381…
  const SPEC = { minSizePx: 16, maxSizePx: 24, minVwPx: 360, maxVwPx: 1200 };

  it('slope & intercept pada titik yang diketahui', () => {
    const r = fluidCalc(SPEC);
    assert.equal(r.valid, true);
    assert.deepEqual(r.errors, []);
    assert.ok(Math.abs(r.slope - 8 / 840) < 1e-12, `slope ${r.slope}`);
    assert.ok(Math.abs(r.interceptPx - 12.571428571428571) < 1e-9, `intercept ${r.interceptPx}`);
  });

  it('serializeClamp rem + vw+rem: string persis', () => {
    assert.equal(
      serializeClamp(SPEC, { unit: 'rem', mode: 'vw+rem', rootPx: 16 }),
      'clamp(1rem, 0.7857rem + 0.9524vw, 1.5rem)',
    );
  });

  it('serializeClamp px + vw murni (intercept px): string persis', () => {
    assert.equal(
      serializeClamp(SPEC, { unit: 'px', mode: 'vw', rootPx: 16 }),
      'clamp(16px, 12.5714px + 0.9524vw, 24px)',
    );
  });

  it('serializeClamp px + vw+rem: min/maks px, intercept tetap rem', () => {
    assert.equal(
      serializeClamp(SPEC, { unit: 'px', mode: 'vw+rem', rootPx: 16 }),
      'clamp(16px, 0.7857rem + 0.9524vw, 24px)',
    );
  });

  it('fluidSizeAt: linear di dalam rentang, ter-clamp di luarnya', () => {
    assert.equal(fluidSizeAt(SPEC, 360), 16);
    assert.equal(fluidSizeAt(SPEC, 1200), 24);
    assert.ok(Math.abs(fluidSizeAt(SPEC, 780) - 20) < 1e-9); // titik tengah
    assert.equal(fluidSizeAt(SPEC, 200), 16); // di bawah min → min
    assert.equal(fluidSizeAt(SPEC, 1920), 24); // di atas maks → maks
  });

  it('intercept negatif dilipat tandanya, bukan ditulis "+ -"', () => {
    // 8px → 40px pada 800 → 1200: slope 0,08; intercept = 8 − 64 = −56px.
    const spec = { minSizePx: 8, maxSizePx: 40, minVwPx: 800, maxVwPx: 1200 };
    assert.equal(
      serializeClamp(spec, { unit: 'px', mode: 'vw', rootPx: 16 }),
      'clamp(8px, 8vw - 56px, 40px)',
    );
  });

  it('ukuran sama (slope 0) → nilai tunggal yang waras, tanpa clamp', () => {
    const spec = { minSizePx: 18, maxSizePx: 18, minVwPx: 360, maxVwPx: 1200 };
    const r = fluidCalc(spec);
    assert.equal(r.valid, true);
    assert.equal(r.slope, 0);
    assert.equal(serializeClamp(spec, { unit: 'rem', mode: 'vw+rem', rootPx: 16 }), '1.125rem');
    assert.equal(fluidSizeAt(spec, 999), 18);
  });

  it('min > maks: error jujur, serializeClamp kosong — tidak ditukar diam-diam', () => {
    const spec = { minSizePx: 24, maxSizePx: 16, minVwPx: 360, maxVwPx: 1200 };
    const r = fluidCalc(spec);
    assert.equal(r.valid, false);
    assert.ok(r.errors.length >= 1);
    assert.equal(serializeClamp(spec, { unit: 'rem', mode: 'vw+rem', rootPx: 16 }), '');
    // Nilai tidak ditukar: slope tetap negatif sesuai masukan pengguna.
    assert.ok(r.slope < 0);
  });

  it('rentang viewport runtuh / tak positif: error jujur', () => {
    assert.equal(fluidCalc({ minSizePx: 16, maxSizePx: 24, minVwPx: 800, maxVwPx: 800 }).valid, false);
    assert.equal(fluidCalc({ minSizePx: 16, maxSizePx: 24, minVwPx: 1200, maxVwPx: 360 }).valid, false);
    assert.equal(fluidCalc({ minSizePx: 0, maxSizePx: 24, minVwPx: 360, maxVwPx: 1200 }).valid, false);
    assert.equal(fluidCalc({ minSizePx: 16, maxSizePx: 24, minVwPx: 0, maxVwPx: 1200 }).valid, false);
  });

  it('root kustom mengubah intercept rem secara transparan', () => {
    // intercept 12,5714px pada root 10 → 1,2571rem.
    assert.equal(
      serializeClamp(SPEC, { unit: 'rem', mode: 'vw+rem', rootPx: 10 }),
      'clamp(1.6rem, 1.2571rem + 0.9524vw, 2.4rem)',
    );
  });
});

describe('#112 rasio aspek & breakpoint', () => {
  it('gcd benar termasuk kasus koprima', () => {
    assert.equal(gcd(1920, 1080), 120);
    assert.equal(gcd(1366, 768), 2);
    assert.equal(gcd(7, 5), 1);
    assert.equal(gcd(0, 5), 5);
  });

  it('simplifyRatio: 1920×1080 → 16:9, desimal 1,778', () => {
    const r = simplifyRatio(1920, 1080);
    assert.deepEqual({ w: r.w, h: r.h }, { w: 16, h: 9 });
    assert.equal(r.decimal, 1.778);
    assert.deepEqual({ w: simplifyRatio(800, 800).w, h: simplifyRatio(800, 800).h }, { w: 1, h: 1 });
    assert.deepEqual({ w: simplifyRatio(1366, 768).w, h: simplifyRatio(1366, 768).h }, { w: 683, h: 384 });
    assert.deepEqual({ w: simplifyRatio(1080, 1920).w, h: simplifyRatio(1080, 1920).h }, { w: 9, h: 16 });
  });

  it('solveOtherSide dua arah dari rasio tersederhanakan', () => {
    assert.equal(solveOtherSide(16, 9, 'w', 1600), 900);
    assert.equal(solveOtherSide(16, 9, 'h', 900), 1600);
    assert.equal(solveOtherSide(4, 3, 'w', 800), 600);
    assert.ok(Math.abs(solveOtherSide(21, 9, 'w', 1000) - 428.5714) < 0.001);
  });

  it('serialisasi aspect-ratio + padding-top fallback', () => {
    assert.equal(serializeAspectRatio(16, 9), 'aspect-ratio: 16 / 9;');
    assert.equal(paddingTopPercent(16, 9), 56.25);
    assert.equal(paddingTopPercent(1, 1), 100);
    assert.ok(Math.abs(paddingTopPercent(21, 9) - 42.8571) < 0.001);
  });

  it('tabel breakpoint PERSIS theme.css Tailwind v4 (F9)', () => {
    assert.deepEqual(
      TAILWIND_BREAKPOINTS.map((b) => [b.name, b.rem, b.px]),
      [
        ['sm', 40, 640],
        ['md', 48, 768],
        ['lg', 64, 1024],
        ['xl', 80, 1280],
        ['2xl', 96, 1536],
      ],
    );
  });

  it('breakpointAtWidth: batas persis — 767 masih sm, 768 sudah md', () => {
    assert.equal(breakpointAtWidth(320).active, null); // di bawah sm = base
    assert.equal(breakpointAtWidth(320).next?.name, 'sm');
    assert.equal(breakpointAtWidth(639).active, null);
    assert.equal(breakpointAtWidth(640).active?.name, 'sm');
    assert.equal(breakpointAtWidth(767).active?.name, 'sm');
    assert.equal(breakpointAtWidth(768).active?.name, 'md');
    assert.equal(breakpointAtWidth(1024).active?.name, 'lg');
    assert.equal(breakpointAtWidth(1536).active?.name, '2xl');
    assert.equal(breakpointAtWidth(2400).active?.name, '2xl');
    assert.equal(breakpointAtWidth(2400).next, null);
  });

  it('serializeMediaQuery: min-width dalam rem (dan px), max-width tepat di bawah breakpoint berikutnya', () => {
    const md = TAILWIND_BREAKPOINTS[1];
    assert.equal(serializeMediaQuery(md, 'min'), '@media (min-width: 48rem)');
    assert.equal(serializeMediaQuery(md, 'min', 'px'), '@media (min-width: 768px)');
    // max untuk zona md = tepat di bawah lg (64rem) − 0,02 → konvensi Tailwind max-*
    assert.equal(serializeMediaQuery(md, 'max'), '@media (max-width: 63.98rem)');
  });
});
