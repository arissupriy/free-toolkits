// Tes RETRO-2: logika murni pratinjau hidup GenericImageTool
// (skala salinan diperkecil, debounce/abort, restoreInput R-20,
// opsi pratinjau, aproksimasi CSS-filter image-filters).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  previewSize, scaleOptionsForPreview, cssFilterFor,
  PreviewScheduler, RESTORE_CAP_BYTES, pickRestoreInput, restoreDecision,
  WATERMARK_POSITIONS, estimateFullBytes,
} from '../src/lib/image-pipeline/preview.ts';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('previewSize: salinan diperkecil, tak pernah diperbesar', () => {
  it('gambar besar diperkecil ke sisi terpanjang maks, rasio utuh', () => {
    assert.deepEqual(previewSize(4000, 3000, 640), { width: 640, height: 480, factor: 0.16 });
    assert.deepEqual(previewSize(300, 4000, 640), { width: 48, height: 640, factor: 0.16 });
  });
  it('gambar kecil tetap apa adanya (factor 1)', () => {
    assert.deepEqual(previewSize(320, 240, 640), { width: 320, height: 240, factor: 1 });
  });
  it('dimensi ekstrem tidak menghasilkan 0', () => {
    const s = previewSize(10000, 10, 640);
    assert.equal(s.width, 640); assert.ok(s.height >= 1);
  });
});

describe('scaleOptionsForPreview: opsi berdimensi ikut skala, lain utuh', () => {
  it('width/height/gap/cell diskala; 0 tetap 0; kualitas/format utuh', () => {
    const out = scaleOptionsForPreview(
      { width: 800, height: 0, gap: 8, cellWidth: 64, cellHeight: 32, quality: 80, format: 'image/png', size: 4 },
      0.5,
    );
    assert.deepEqual(out, { width: 400, height: 0, gap: 4, cellWidth: 32, cellHeight: 16, quality: 80, format: 'image/png', size: 4 });
  });
  it('factor 1 mengembalikan opsi setara', () => {
    assert.deepEqual(scaleOptionsForPreview({ width: 800 }, 1), { width: 800 });
  });
});

describe('cssFilterFor: aproksimasi image-filters', () => {
  it('nol semua = none', () => {
    assert.equal(cssFilterFor({ brightness: 0, contrast: 0, saturation: 0, blur: 0, mode: '' }), 'none');
  });
  it('brightness/contrast/saturation/blur/mode terpetakan', () => {
    const f = cssFilterFor({ brightness: 20, contrast: -10, saturation: 50, blur: 2, mode: 'sepia' });
    assert.match(f, /brightness\(1\.2\)/);
    assert.match(f, /contrast\(0\.9\)/);
    assert.match(f, /saturate\(1\.5\)/);
    assert.match(f, /blur\(2px\)/);
    assert.match(f, /sepia\(1\)/);
  });
});

describe('PreviewScheduler: debounce + abort job pratinjau sebelumnya', () => {
  it('panggilan beruntun hanya menjalankan yang terakhir', async () => {
    const runs = [];
    const s = new PreviewScheduler(10, async () => { runs.push(1); });
    s.schedule(); s.schedule(); s.schedule();
    await sleep(40);
    assert.equal(runs.length, 1);
  });
  it('run baru meng-abort run yang masih berjalan (terminasi job)', async () => {
    const aborted = [];
    const s = new PreviewScheduler(5, (signal) => new Promise((resolve) => {
      signal.addEventListener('abort', () => { aborted.push(1); resolve(); });
      setTimeout(resolve, 60);
    }));
    s.schedule();
    await sleep(15); // run pertama berjalan
    s.schedule();    // harus meng-abort yang pertama
    await sleep(20);
    assert.equal(aborted.length, 1);
    s.cancel();
  });
  it('cancel membatalkan jadwal tertunda dan run berjalan', async () => {
    let runs = 0; let aborts = 0;
    const s = new PreviewScheduler(5, (signal) => new Promise((resolve) => {
      runs++;
      signal.addEventListener('abort', () => { aborts++; resolve(); });
      setTimeout(resolve, 50);
    }));
    s.schedule(); s.cancel();
    await sleep(20);
    assert.equal(runs, 0);
    s.schedule();
    await sleep(15);
    s.cancel();
    await sleep(5);
    assert.equal(aborts, 1);
  });
});

describe('restoreInput R-20: hanya berkas pertama, plafon 32 MiB', () => {
  const f = (name, size) => ({ name, size, blob: { size } });
  it('berkas pertama ≤ plafon disimpan, sisanya diabaikan', () => {
    const r = pickRestoreInput([f('a.png', 1000), f('b.png', 2000)]);
    assert.equal(r.restoreInput.name, 'a.png');
    assert.equal(r.restoreOmitted, false);
  });
  it('tepat di plafon masih disimpan; di atas plafon diomit', () => {
    assert.ok(pickRestoreInput([f('a.png', RESTORE_CAP_BYTES)]).restoreInput);
    const over = pickRestoreInput([f('a.png', RESTORE_CAP_BYTES + 1)]);
    assert.equal(over.restoreInput, undefined);
    assert.equal(over.restoreOmitted, true);
  });
  it('tanpa berkas: tidak ada restore, tidak diomit', () => {
    assert.deepEqual(pickRestoreInput([]), { restoreInput: undefined, restoreOmitted: false });
  });
  it('restoreDecision: pulih / placeholder / tidak ada', () => {
    assert.equal(restoreDecision({ restoreInput: { name: 'a', blob: {} } }), 'restore');
    assert.equal(restoreDecision({ restoreOmitted: true }), 'placeholder');
    assert.equal(restoreDecision({}), 'placeholder');
    assert.equal(restoreDecision(null), 'none');
  });
});

describe('lainnya', () => {
  it('posisi watermark grid 3x3 = 9 nilai unik', () => {
    assert.equal(WATERMARK_POSITIONS.length, 9);
    assert.equal(new Set(WATERMARK_POSITIONS.map((p) => p.value)).size, 9);
  });
  it('estimateFullBytes menskala menurut rasio piksel', () => {
    assert.equal(estimateFullBytes(1000, 0.5), 4000);
    assert.equal(estimateFullBytes(1000, 1), 1000);
  });
});
