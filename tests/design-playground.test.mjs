// Tes Kategori 7 DSG-4: playground & editor geometri — state→string untuk
// layout Grid/Flex (#104), clip-path & border-radius (#105), cubic-bezier
// (#111). Aturan spek yang dikunci di sini:
// - Template grid dari bobot fr state; span item di-clamp ke jumlah trek;
//   drag garis trek menjaga jumlah pasangan trek (adjustTrackPair).
// - Serialisasi flex kontainer + shorthand item; urutan = urutan array.
// - Polygon → string pada satuan terpilih (% dan px terhadap kotak);
//   border-radius 8 nilai runtuh dengan benar (dengan/tanpa daftar `/`).
// - cubic-bezier: x di luar [0,1] TIDAK DAPAT dihasilkan dari jalur state
//   mana pun (clamp/nudge/numerik); y DAPAT melewati [0,1] (Jebakan 10).
// - Kata kunci easing persis F14 konsep (CSS Easing Level 1).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  gridContainerCss,
  gridItemCss,
  clampSpan,
  withItemSpan,
  adjustTrackPair,
  setTrack,
  addTrack,
  removeTrack,
  flexContainerCss,
  flexItemCss,
  moveFlexItem,
  withFlexItem,
} from '../src/lib/css-pipeline/layout.ts';
import {
  serializeClipPath,
  collapse4,
  midpoint,
  addPointOnEdge,
  removePoint,
  nudgePoint,
  pointSegmentDistance,
  serializeBorderRadius,
  setRadiusValue,
  POLYGON_PRESETS,
  RADIUS_PRESETS,
} from '../src/lib/css-pipeline/clip.ts';
import {
  clampBezier,
  setBezierChannel,
  nudgeBezier,
  serializeCubicBezier,
  bezierPoint,
  solveBezierY,
  EASING_KEYWORDS,
  EASING_PRESETS,
} from '../src/lib/css-pipeline/easing.ts';

describe('#104 layout — grid', () => {
  const grid = {
    cols: [1, 2, 1], rows: [1, 1], gap: 12,
    justifyItems: 'stretch', alignItems: 'center',
    justifyContent: 'start', alignContent: 'space-between',
    items: [],
  };
  it('template dari bobot fr + gap + alignment', () => {
    const css = gridContainerCss(grid);
    assert.match(css, /display: grid;/);
    assert.match(css, /grid-template-columns: 1fr 2fr 1fr;/);
    assert.match(css, /grid-template-rows: 1fr 1fr;/);
    assert.match(css, /gap: 12px;/);
    assert.match(css, /align-items: center;/);
    assert.match(css, /align-content: space-between;/);
  });
  it('fr pecahan ditulis ringkas (1.5fr, bukan 1.50fr)', () => {
    assert.match(gridContainerCss({ ...grid, cols: [1.5, 0.5] }), /1\.5fr 0\.5fr/);
  });
  it('item: span saja, penempatan eksplisit, dan bawaan kosong', () => {
    assert.equal(gridItemCss({ colSpan: 2, rowSpan: 1 }), 'grid-column: span 2;');
    assert.equal(gridItemCss({ colSpan: 1, rowSpan: 3 }), 'grid-row: span 3;');
    assert.equal(
      gridItemCss({ colSpan: 2, rowSpan: 1, colStart: 2, rowStart: 1 }),
      'grid-column: 2 / span 2;\ngrid-row: 1 / span 1;',
    );
    assert.equal(gridItemCss({ colSpan: 1, rowSpan: 1 }), '');
  });
  it('clampSpan: 1..jumlah trek, NaN → 1', () => {
    assert.equal(clampSpan(9, 3), 3);
    assert.equal(clampSpan(0, 3), 1);
    assert.equal(clampSpan(2.4, 4), 2);
    assert.equal(clampSpan(Number.NaN, 4), 1);
  });
  it('withItemSpan meng-clamp dan tidak mengubah array asal', () => {
    const items = [{ colSpan: 1, rowSpan: 1 }, { colSpan: 1, rowSpan: 1 }];
    const out = withItemSpan(items, 1, 'col', 99, 3);
    assert.equal(out[1].colSpan, 3);
    assert.equal(items[1].colSpan, 1);
    assert.equal(withItemSpan(items, 5, 'col', 2, 3), items);
  });
  it('adjustTrackPair menjaga jumlah pasangan + lantai 0.2fr', () => {
    const out = adjustTrackPair([1, 2, 1], 0, 0.5);
    assert.deepEqual(out, [1.5, 1.5, 1]);
    const mentok = adjustTrackPair([1, 0.3], 0, 5);
    assert.equal(mentok[1], 0.2);
    assert.ok(Math.abs(mentok[0] + mentok[1] - 1.3) < 1e-9);
    assert.deepEqual(adjustTrackPair([1, 1], 3, 0.5), [1, 1]);
  });
  it('setTrack clamp 0.2..6; add/remove trek berlantai 1', () => {
    assert.deepEqual(setTrack([1, 1], 0, 99), [6, 1]);
    assert.deepEqual(setTrack([1, 1], 0, 0), [0.2, 1]);
    assert.deepEqual(addTrack([1, 2]), [1, 2, 2]);
    assert.deepEqual(removeTrack([1]), [1]);
    assert.deepEqual(removeTrack([1, 2]), [1]);
  });
});

describe('#104 layout — flex', () => {
  const flex = {
    direction: 'row', wrap: 'wrap', justifyContent: 'space-between',
    alignItems: 'center', alignContent: 'start', gap: 8, items: [],
  };
  it('kontainer flex lengkap', () => {
    const css = flexContainerCss(flex);
    assert.match(css, /display: flex;/);
    assert.match(css, /flex-direction: row;/);
    assert.match(css, /flex-wrap: wrap;/);
    assert.match(css, /justify-content: space-between;/);
    assert.match(css, /gap: 8px;/);
  });
  it('item shorthand flex: grow shrink basis', () => {
    assert.equal(flexItemCss({ grow: 1, shrink: 0, basis: '120px' }), 'flex: 1 0 120px;');
    assert.equal(flexItemCss({ grow: 0, shrink: 1, basis: 'auto' }), 'flex: 0 1 auto;');
  });
  it('moveFlexItem memindah urutan; indeks tak valid = apa adanya', () => {
    assert.deepEqual(moveFlexItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
    assert.deepEqual(moveFlexItem(['a', 'b'], 0, 5), ['a', 'b']);
  });
  it('withFlexItem clamp grow/shrink ≥ 0', () => {
    const out = withFlexItem([{ grow: 0, shrink: 1, basis: 'auto' }], 0, { grow: -3 });
    assert.equal(out[0].grow, 0);
  });
});

describe('#105 clip-path', () => {
  const tri = { type: 'polygon', points: [{ x: 50, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }] };
  it('polygon % dan px (terhadap kotak) berbeda nyata', () => {
    assert.equal(serializeClipPath(tri, '%'), 'polygon(50% 0%, 100% 100%, 0% 100%)');
    assert.equal(
      serializeClipPath(tri, 'px', { w: 400, h: 200 }),
      'polygon(200px 0px, 400px 200px, 0px 200px)',
    );
  });
  it('circle/ellipse/inset', () => {
    assert.equal(
      serializeClipPath({ type: 'circle', r: 40, cx: 50, cy: 50 }, '%'),
      'circle(40% at 50% 50%)',
    );
    assert.equal(
      serializeClipPath({ type: 'ellipse', rx: 40, ry: 25, cx: 50, cy: 50 }, '%'),
      'ellipse(40% 25% at 50% 50%)',
    );
    assert.equal(
      serializeClipPath({ type: 'inset', top: 10, right: 10, bottom: 10, left: 10, radius: 0 }, '%'),
      'inset(10%)',
    );
    assert.equal(
      serializeClipPath({ type: 'inset', top: 5, right: 10, bottom: 15, left: 10, radius: 16 }, '%'),
      'inset(5% 10% 15% round 16px)',
    );
  });
  it('collapse4 mengikuti pola margin', () => {
    assert.equal(collapse4(['1', '1', '1', '1']), '1');
    assert.equal(collapse4(['1', '2', '1', '2']), '1 2');
    assert.equal(collapse4(['1', '2', '3', '2']), '1 2 3');
    assert.equal(collapse4(['1', '2', '3', '4']), '1 2 3 4');
  });
  it('titik: sisip di tepi, hapus berlantai 3, nudge clamp', () => {
    const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    assert.deepEqual(midpoint(pts[0], pts[1]), { x: 50, y: 0 });
    const added = addPointOnEdge(pts, 0, { x: 50, y: 0 });
    assert.equal(added.length, 5);
    assert.deepEqual(added[1], { x: 50, y: 0 });
    assert.equal(removePoint(pts, 0).length, 3);
    assert.equal(removePoint(removePoint(pts, 0), 0).length, 3);
    assert.deepEqual(nudgePoint(pts, 0, -5, 250)[0], { x: 0, y: 100 });
  });
  it('jarak titik-segmen untuk deteksi klik tepi', () => {
    assert.equal(pointSegmentDistance({ x: 50, y: 4 }, { x: 0, y: 0 }, { x: 100, y: 0 }), 4);
    assert.equal(pointSegmentDistance({ x: 50, y: 0 }, { x: 0, y: 0 }, { x: 100, y: 0 }), 0);
  });
  it('preset polygon valid: ≥3 titik, semua dalam 0..100', () => {
    for (const p of Object.values(POLYGON_PRESETS)) {
      assert.ok(p.points.length >= 3, p.label);
      for (const pt of p.points) {
        assert.ok(pt.x >= 0 && pt.x <= 100 && pt.y >= 0 && pt.y <= 100, `${p.label} ${pt.x},${pt.y}`);
      }
    }
  });
});

describe('#105 border-radius', () => {
  it('seragam → satu nilai tanpa garis miring', () => {
    assert.equal(serializeBorderRadius({ h: [50, 50, 50, 50], v: [50, 50, 50, 50] }), '50%');
  });
  it('h ≠ v → daftar dengan / ; runtuh per daftar', () => {
    assert.equal(
      serializeBorderRadius({ h: [62, 38, 46, 54], v: [60, 55, 45, 40] }),
      '62% 38% 46% 54% / 60% 55% 45% 40%',
    );
    assert.equal(
      serializeBorderRadius({ h: [30, 70, 30, 70], v: [40, 40, 40, 40] }),
      '30% 70% / 40%',
    );
    assert.equal(
      serializeBorderRadius(RADIUS_PRESETS.daun.state),
      '100% 0%',
    );
  });
  it('setRadiusValue clamp 0..100 dan sudut tak valid ditolak', () => {
    const s = { h: [10, 10, 10, 10], v: [10, 10, 10, 10] };
    assert.equal(setRadiusValue(s, 0, 'h', 250).h[0], 100);
    assert.equal(setRadiusValue(s, 9, 'h', 20), s);
  });
});

describe('#111 cubic-bezier', () => {
  it('kata kunci persis F14 (CSS Easing Level 1)', () => {
    assert.deepEqual(EASING_KEYWORDS['ease'], { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 });
    assert.deepEqual(EASING_KEYWORDS['ease-in'], { x1: 0.42, y1: 0, x2: 1, y2: 1 });
    assert.deepEqual(EASING_KEYWORDS['ease-out'], { x1: 0, y1: 0, x2: 0.58, y2: 1 });
    assert.deepEqual(EASING_KEYWORDS['ease-in-out'], { x1: 0.42, y1: 0, x2: 0.58, y2: 1 });
    assert.deepEqual(EASING_KEYWORDS['linear'], { x1: 0, y1: 0, x2: 1, y2: 1 });
  });
  it('preset terkenal: easeOutExpo, easeInOutQuart, overshoot, Material emphasized', () => {
    const byId = Object.fromEntries(EASING_PRESETS.map((p) => [p.id, p.bezier]));
    assert.deepEqual(byId['easeOutExpo'], { x1: 0.16, y1: 1, x2: 0.3, y2: 1 });
    assert.deepEqual(byId['easeInOutQuart'], { x1: 0.76, y1: 0, x2: 0.24, y2: 1 });
    assert.deepEqual(byId['easeOutBack'], { x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 });
    assert.deepEqual(byId['material-emphasized'], { x1: 0.2, y1: 0, x2: 0, y2: 1 });
    for (const p of EASING_PRESETS) {
      assert.ok(p.bezier.x1 >= 0 && p.bezier.x1 <= 1 && p.bezier.x2 >= 0 && p.bezier.x2 <= 1, p.id);
    }
  });
  it('serialisasi ringkas tanpa nol ekor', () => {
    assert.equal(serializeCubicBezier(EASING_KEYWORDS['ease']), 'cubic-bezier(0.25, 0.1, 0.25, 1)');
    assert.equal(serializeCubicBezier(EASING_KEYWORDS['linear']), 'cubic-bezier(0, 0, 1, 1)');
    assert.equal(
      serializeCubicBezier({ x1: 0.34, y1: 1.56, x2: 0.64, y2: 1 }),
      'cubic-bezier(0.34, 1.56, 0.64, 1)',
    );
  });
  it('Jebakan 10: x di luar [0,1] TIDAK DAPAT dihasilkan — clamp, nudge, numerik', () => {
    const liar = clampBezier({ x1: -0.5, y1: 0, x2: 1.7, y2: 1 });
    assert.equal(liar.x1, 0);
    assert.equal(liar.x2, 1);
    const digeser = nudgeBezier({ x1: 0.98, y1: 0, x2: 0.02, y2: 1 }, 1, 0.05, 0);
    assert.equal(digeser.x1, 1);
    const digeser2 = nudgeBezier({ x1: 0.98, y1: 0, x2: 0.02, y2: 1 }, 2, -0.05, 0);
    assert.equal(digeser2.x2, 0);
    const numerik = setBezierChannel(EASING_KEYWORDS['ease'], 'x1', 42);
    assert.equal(numerik.x1, 1);
    const nan = setBezierChannel(EASING_KEYWORDS['ease'], 'x1', Number.NaN);
    assert.equal(nan.x1, 0.25);
  });
  it('y BEBAS melewati [0,1] lewat jalur yang sama (overshoot sah)', () => {
    const over = nudgeBezier({ x1: 0.3, y1: 0.9, x2: 0.6, y2: 1 }, 1, 0, 0.8);
    assert.ok(over.y1 > 1, `y1=${over.y1}`);
    const anti = setBezierChannel(EASING_KEYWORDS['ease'], 'y2', -0.4);
    assert.equal(anti.y2, -0.4);
  });
  it('kurva: ujung (0,0)→(1,1); linear identitas; solveBezierY konsisten', () => {
    const b = EASING_KEYWORDS['ease-in-out'];
    assert.deepEqual(bezierPoint(b, 0), { x: 0, y: 0 });
    const end = bezierPoint(b, 1);
    assert.ok(Math.abs(end.x - 1) < 1e-9 && Math.abs(end.y - 1) < 1e-9);
    assert.ok(Math.abs(solveBezierY(EASING_KEYWORDS['linear'], 0.37) - 0.37) < 1e-4);
    assert.ok(Math.abs(solveBezierY(b, 0.5) - 0.5) < 1e-4, 'ease-in-out simetris di tengah');
    assert.ok(solveBezierY(EASING_KEYWORDS['ease-in'], 0.5) < 0.5, 'ease-in lambat di awal');
    assert.ok(solveBezierY(EASING_KEYWORDS['ease-out'], 0.5) > 0.5, 'ease-out cepat di awal');
    assert.equal(solveBezierY(b, 0), 0);
    assert.equal(solveBezierY(b, 1), 1);
  });
});
