// Tes inti murni Screenshot Studio (src/lib/screenshot-studio.ts).
// Fokus: koordinat anotasi relatif rect screenshot (tetap sejajar saat
// padding/bingkai berubah), geometri bingkai, validasi anotasi, riwayat.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GRADIENT_PRESETS, MESH_PRESETS, SOLID_PRESETS, ANNOTATION_COLORS,
  fitContent, frameLayout, exportSize, toRelative, toAbsolute, normalizeRect,
  isDegenerate, createAnnotation, nextBadgeNumber, arrowHead, pixelateGrid,
  createHistory, pushHistory, undoHistory, redoHistory, HISTORY_CAP,
  contrastTextOn, sanitizeUrlText, CONTENT_W, CONTENT_MAX_H,
} from '../src/lib/screenshot-studio.ts';

describe('fitContent', () => {
  it('menormalkan lebar ke CONTENT_W', () => {
    assert.deepEqual(fitContent(2400, 1500), { w: CONTENT_W, h: 750 });
    assert.deepEqual(fitContent(600, 400), { w: CONTENT_W, h: 800 });
  });
  it('membatasi tinggi screenshot sangat panjang (HP)', () => {
    const c = fitContent(1080, 2400);
    assert.equal(c.h, CONTENT_MAX_H);
    assert.equal(c.w, 720);
  });
  it('tahan dimensi nol/negatif', () => {
    const c = fitContent(0, -5);
    assert.ok(c.w >= 1 && c.h >= 1);
  });
});

describe('frameLayout', () => {
  it('tanpa bingkai: shot = frame, canvas = konten + 2*padding', () => {
    const l = frameLayout('none', 1200, 800, 72, 16);
    assert.deepEqual(l.shot, { x: 72, y: 72, w: 1200, h: 800 });
    assert.deepEqual(l.frame, l.shot);
    assert.equal(l.canvasW, 1344);
    assert.equal(l.canvasH, 944);
    assert.equal(l.chromeTop, 0);
  });
  it('browser: chrome 44 di atas shot', () => {
    const l = frameLayout('browser', 1200, 800, 72, 16);
    assert.equal(l.chromeTop, 44);
    assert.equal(l.shot.y, 72 + 44);
    assert.equal(l.frame.h, 844);
    assert.equal(l.canvasH, 72 * 2 + 844);
  });
  it('phone: bezel keliling + radius minimum 36', () => {
    const l = frameLayout('phone', 1080, 2400, 60, 8);
    assert.equal(l.bezel, 14);
    assert.equal(l.shot.x, 60 + 14);
    assert.equal(l.frame.w, l.shot.w + 28);
    assert.equal(l.radius, 36);
  });
  it('laptop: alas lebih lebar dari bingkai, padding dari tepi alas', () => {
    const l = frameLayout('laptop', 1200, 800, 72, 16);
    assert.equal(l.baseH, 24);
    assert.equal(l.canvasW, 72 * 2 + l.frame.w + 96);
    assert.equal(l.frame.x, 72 + 48);
    assert.equal(l.canvasH, 72 * 2 + l.frame.h + 24);
  });
  it('radius dijepit setengah sisi terpendek', () => {
    const l = frameLayout('none', 1200, 200, 0, 999);
    assert.equal(l.radius, 100);
  });
  it('exportSize skala 1x/2x', () => {
    const l = frameLayout('browser', 1200, 800, 72, 16);
    assert.deepEqual(exportSize(l, 1), { w: l.canvasW, h: l.canvasH });
    assert.deepEqual(exportSize(l, 2), { w: l.canvasW * 2, h: l.canvasH * 2 });
  });
});

describe('koordinat relatif anotasi', () => {
  it('toRelative/toAbsolute bolak-balik', () => {
    const shot = { x: 72, y: 116, w: 1200, h: 800 };
    const rel = toRelative(72 + 300, 116 + 200, shot);
    assert.deepEqual(rel, { x: 0.25, y: 0.25 });
    assert.deepEqual(toAbsolute(rel.x, rel.y, shot), { x: 372, y: 316 });
  });
  it('titik di luar shot dijepit 0..1', () => {
    const shot = { x: 100, y: 100, w: 400, h: 300 };
    assert.deepEqual(toRelative(0, 9999, shot), { x: 0, y: 1 });
  });
  it('anotasi tetap menunjuk titik sama saat padding/bingkai berubah', () => {
    const a = createAnnotation('badge', { x: 0.25, y: 0.5 }, { x: 0, y: 0 },
      { color: '#ef4444', stroke: 5, n: 1 });
    for (const [frame, pad] of [['none', 0], ['browser', 72], ['phone', 160], ['laptop', 40]]) {
      const l = frameLayout(frame, 1200, 800, pad, 16);
      const p = toAbsolute(a.x, a.y, l.shot);
      // Fraksi posisi di dalam shot tidak berubah.
      assert.equal((p.x - l.shot.x) / l.shot.w, 0.25);
      assert.equal((p.y - l.shot.y) / l.shot.h, 0.5);
    }
  });
  it('normalizeRect menerima seret ke arah mana pun', () => {
    const r = normalizeRect(0.8, 0.9, 0.2, 0.1);
    assert.ok(Math.abs(r.x - 0.2) < 1e-9 && Math.abs(r.w - 0.6) < 1e-9 && Math.abs(r.h - 0.8) < 1e-9);
    assert.deepEqual(normalizeRect(-1, 0, 2, 0.5), { x: 0, y: 0, w: 1, h: 0.5 });
  });
});

describe('createAnnotation / isDegenerate', () => {
  const opts = { color: '#ef4444', stroke: 5 };
  it('kotak/panah yang cukup besar diterima, id unik', () => {
    const a = createAnnotation('rect', { x: 0.1, y: 0.1 }, { x: 0.5, y: 0.4 }, opts);
    const b = createAnnotation('arrow', { x: 0.1, y: 0.9 }, { x: 0.6, y: 0.3 }, opts);
    assert.ok(a && b && a.id !== b.id);
  });
  it('klik tanpa seret pada alat area/panah ditolak', () => {
    assert.equal(createAnnotation('rect', { x: 0.5, y: 0.5 }, { x: 0.502, y: 0.9 }, opts), null);
    assert.equal(createAnnotation('ellipse', { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }, opts), null);
    assert.equal(createAnnotation('redact', { x: 0.5, y: 0.5 }, { x: 0.9, y: 0.501 }, opts), null);
    assert.equal(createAnnotation('arrow', { x: 0.5, y: 0.5 }, { x: 0.505, y: 0.505 }, opts), null);
  });
  it('teks kosong ditolak, teks dirapikan + dibatasi 80', () => {
    assert.equal(createAnnotation('text', { x: 0.2, y: 0.2 }, { x: 0, y: 0 }, { ...opts, text: '  ' }), null);
    const a = createAnnotation('text', { x: 0.2, y: 0.2 }, { x: 0.9, y: 0.9 },
      { ...opts, text: '  halo  ' + 'x'.repeat(100) });
    assert.equal(a.text.length, 80);
    assert.equal(a.x2, a.x); // titik, bukan area
  });
  it('badge selalu valid sebagai titik, nomor minimal 1', () => {
    const a = createAnnotation('badge', { x: 2, y: -1 }, { x: 0, y: 0 }, { ...opts, n: 0 });
    assert.deepEqual([a.x, a.y, a.n], [1, 0, 1]);
    assert.equal(isDegenerate(a), false);
  });
  it('stroke dijepit 1..40', () => {
    assert.equal(createAnnotation('badge', { x: 0, y: 0 }, { x: 0, y: 0 }, { ...opts, stroke: 999 }).stroke, 40);
  });
  it('nextBadgeNumber = maks + 1, tahan penghapusan di tengah', () => {
    const mk = (n) => createAnnotation('badge', { x: 0, y: 0 }, { x: 0, y: 0 }, { ...opts, n });
    assert.equal(nextBadgeNumber([]), 1);
    assert.equal(nextBadgeNumber([mk(1), mk(3)]), 4);
  });
});

describe('arrowHead & pixelateGrid', () => {
  it('sayap panah horizontal simetris di belakang ujung', () => {
    const [w1, w2] = arrowHead({ x: 0, y: 0 }, { x: 100, y: 0 }, 20);
    assert.ok(w1.x < 100 && w2.x < 100);
    assert.ok(Math.abs(w1.y + w2.y) < 1e-9);
    assert.ok(Math.abs(Math.hypot(100 - w1.x, w1.y) - 20) < 1e-9);
  });
  it('grid pixelate menutup penuh, sel >= 1', () => {
    const g = pixelateGrid(205, 61, 14);
    assert.equal(g.cols, 15);
    assert.equal(g.rows, 5);
    assert.ok(Math.abs(g.cellW * g.cols - 205) < 1e-9);
    assert.deepEqual(pixelateGrid(5, 5, 14).cols, 1);
  });
});

describe('riwayat undo/redo', () => {
  const mk = (n) => createAnnotation('badge', { x: 0, y: 0 }, { x: 0, y: 0 },
    { color: '#000000', stroke: 3, n });
  it('push/undo/redo, cabang baru membuang future', () => {
    let h = createHistory();
    h = pushHistory(h, [mk(1)]);
    h = pushHistory(h, [mk(1), mk(2)]);
    assert.equal(h.present.length, 2);
    h = undoHistory(h);
    assert.equal(h.present.length, 1);
    h = redoHistory(h);
    assert.equal(h.present.length, 2);
    h = undoHistory(h);
    h = pushHistory(h, []);
    assert.equal(h.future.length, 0);
    assert.equal(redoHistory(h).present.length, 0);
  });
  it('undo/redo di ujung adalah no-op; state lama tak berubah', () => {
    const h0 = createHistory([mk(1)]);
    assert.equal(undoHistory(h0), h0);
    const h1 = pushHistory(h0, []);
    assert.equal(h0.present.length, 1);
    assert.equal(redoHistory(h1), h1);
  });
  it('past dibatasi HISTORY_CAP', () => {
    let h = createHistory();
    for (let i = 0; i < HISTORY_CAP + 10; i++) h = pushHistory(h, [mk(i + 1)]);
    assert.equal(h.past.length, HISTORY_CAP);
  });
});

describe('preset & warna', () => {
  it('preset gradien/mesh/solid/warna anotasi terisi & hex valid', () => {
    const hex = /^#[0-9a-f]{6}$/i;
    assert.ok(GRADIENT_PRESETS.length >= 4);
    for (const g of GRADIENT_PRESETS) {
      assert.ok(g.stops.length >= 2 && g.stops.every((s) => hex.test(s)), g.id);
    }
    assert.ok(MESH_PRESETS.length >= 3);
    for (const m of MESH_PRESETS) {
      assert.ok(hex.test(m.base) && m.blobs.length >= 2, m.id);
      for (const b of m.blobs) assert.ok(hex.test(b.color) && b.r > 0);
    }
    assert.ok(SOLID_PRESETS.every((s) => hex.test(s.color)));
    assert.ok(ANNOTATION_COLORS.every((c) => hex.test(c.color)));
    const ids = [...GRADIENT_PRESETS, ...MESH_PRESETS, ...SOLID_PRESETS].map((p) => p.id);
    assert.equal(new Set(ids).size, ids.length);
  });
  it('contrastTextOn memilih teks terbaca', () => {
    assert.equal(contrastTextOn('#ffffff'), '#0f172a');
    assert.equal(contrastTextOn('#eab308'), '#0f172a');
    assert.equal(contrastTextOn('#0f172a'), '#ffffff');
    assert.equal(contrastTextOn('#ef4444'), '#ffffff');
    assert.equal(contrastTextOn('bukan-warna'), '#ffffff');
  });
  it('sanitizeUrlText', () => {
    assert.equal(sanitizeUrlText('  arc.ai.id/tools  '), 'arc.ai.id/tools');
    assert.equal(sanitizeUrlText('   '), 'https://contoh.id');
    assert.equal(sanitizeUrlText('a'.repeat(200)).length, 90);
  });
});
