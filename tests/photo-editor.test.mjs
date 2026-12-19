// Tes logika murni Photo Editor ber-layer (src/lib/photo-editor.ts):
// string filter, cap dimensi, pabrik layer, hit-test, resize,
// transformasi rotasi/flip, dan riwayat undo/redo.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAKS_SISI_PX, PENYESUAIAN_NOL, stringFilter, penyesuaianBerubah,
  capDimensi, dimensiKeluaran, muatKeKotak,
  buatLayerTeks, buatLayerBentuk, buatLayerGambar, duplikatLayer,
  pindahLayer, titikDalamLayer, layerDiTitik, resizeDariSudut,
  skalaLayer, jepitKeKanvas, putarLayers90, cerminkanLayers,
  salinKeadaan, Riwayat,
} from '../src/lib/photo-editor.ts';

const keadaan = (layers = [], ekstra = {}) => ({
  penyesuaian: { ...PENYESUAIAN_NOL }, rotasi: 0,
  balikH: false, balikV: false, layers, terpilihId: null, ...ekstra,
});

describe('stringFilter: ctx.filter dari penyesuaian', () => {
  it('semua nol = none, penyesuaianBerubah false', () => {
    assert.equal(stringFilter(PENYESUAIAN_NOL), 'none');
    assert.equal(penyesuaianBerubah(PENYESUAIAN_NOL), false);
  });
  it('semua slider terpetakan dengan satuan benar', () => {
    const f = stringFilter({
      kecerahan: 20, kontras: -10, saturasi: 50, rona: 90,
      blur: 4, grayscale: 60, sepia: 25,
    });
    assert.equal(f, 'brightness(1.2) contrast(0.9) saturate(1.5) '
      + 'hue-rotate(90deg) blur(4px) grayscale(0.6) sepia(0.25)');
    assert.equal(penyesuaianBerubah({ ...PENYESUAIAN_NOL, sepia: 1 }), true);
  });
  it('nilai di luar rentang dijepit; blur ikut skala pratinjau', () => {
    const f = stringFilter({
      kecerahan: 500, kontras: -500, saturasi: 0, rona: 999,
      blur: 10, grayscale: 200, sepia: -5,
    }, 0.5);
    assert.match(f, /brightness\(2\)/);
    assert.match(f, /contrast\(0\)/);
    assert.match(f, /hue-rotate\(180deg\)/);
    assert.match(f, /blur\(5px\)/);
    assert.match(f, /grayscale\(1\)/);
    assert.doesNotMatch(f, /sepia/);
  });
});

describe('capDimensi & dimensiKeluaran & muatKeKotak', () => {
  it('di bawah cap tidak berubah, tidak pernah memperbesar', () => {
    assert.deepEqual(capDimensi(4000, 3000), { w: 4000, h: 3000, dicap: false });
    assert.equal(MAKS_SISI_PX, 8000);
  });
  it('di atas cap diperkecil proporsional ke 8000', () => {
    assert.deepEqual(capDimensi(12000, 6000), { w: 8000, h: 4000, dicap: true });
    const ekstrem = capDimensi(20000, 10);
    assert.equal(ekstrem.w, 8000); assert.ok(ekstrem.h >= 1);
  });
  it('rotasi 90/270 menukar sisi, 0/180 tidak', () => {
    assert.deepEqual(dimensiKeluaran(800, 600, 90), { w: 600, h: 800 });
    assert.deepEqual(dimensiKeluaran(800, 600, 270), { w: 600, h: 800 });
    assert.deepEqual(dimensiKeluaran(800, 600, 180), { w: 800, h: 600 });
  });
  it('muatKeKotak menjaga rasio dan tidak memperbesar', () => {
    assert.deepEqual(muatKeKotak(2000, 1000, 600, 600), { w: 600, h: 300 });
    assert.deepEqual(muatKeKotak(100, 50, 600, 600), { w: 100, h: 50 });
  });
});

describe('pabrik layer & duplikat & pindah urutan', () => {
  it('teks/bentuk/gambar terpusat di kanvas dengan default sah', () => {
    const t = buatLayerTeks('a', 1600, 1000);
    assert.equal(t.jenis, 'teks'); assert.equal(t.tebal, true);
    assert.ok(Math.abs(t.x + t.w / 2 - 800) <= 1);
    assert.ok(t.ukuranFont >= 24);
    const b = buatLayerBentuk('b', 'elips', 1600, 1000);
    assert.equal(b.bentuk, 'elips'); assert.equal(b.w, b.h);
    const g = buatLayerGambar('c', 'src1', 4000, 2000, 1600, 1000);
    assert.equal(g.srcId, 'src1');
    assert.ok(g.w <= 960 && g.h <= 600);
    assert.equal(g.w / g.h, 2);
  });
  it('duplikat: id baru, nama salinan, digeser, asli utuh', () => {
    const t = buatLayerTeks('a', 800, 600);
    const d = duplikatLayer(t, 'a2');
    assert.equal(d.id, 'a2'); assert.match(d.nama, /salinan/);
    assert.equal(d.x, t.x + 24); assert.equal(t.nama, 'Teks');
  });
  it('pindahLayer naik/turun; di ujung tidak berubah; id asing aman', () => {
    const ls = ['a', 'b', 'c'].map((id) => buatLayerTeks(id, 800, 600));
    assert.deepEqual(pindahLayer(ls, 'a', 1).map((l) => l.id), ['b', 'a', 'c']);
    assert.deepEqual(pindahLayer(ls, 'c', -1).map((l) => l.id), ['a', 'c', 'b']);
    assert.deepEqual(pindahLayer(ls, 'c', 1).map((l) => l.id), ['a', 'b', 'c']);
    assert.deepEqual(pindahLayer(ls, 'x', 1).map((l) => l.id), ['a', 'b', 'c']);
    assert.deepEqual(ls.map((l) => l.id), ['a', 'b', 'c']); // asli utuh
  });
});

describe('hit-test: kotak, elips, garis, tumpukan', () => {
  const kotak = { ...buatLayerBentuk('k', 'persegi', 1000, 1000), x: 100, y: 100, w: 200, h: 200 };
  it('persegi: dalam kena, luar tidak', () => {
    assert.equal(titikDalamLayer(kotak, 200, 200), true);
    assert.equal(titikDalamLayer(kotak, 50, 200), false);
  });
  it('elips: sudut kotak pembatas tidak kena, tengah kena', () => {
    const e = { ...kotak, bentuk: 'elips' };
    assert.equal(titikDalamLayer(e, 200, 200), true);
    assert.equal(titikDalamLayer(e, 105, 105), false);
  });
  it('garis: dekat diagonal kena, jauh dari diagonal tidak', () => {
    const g = { ...kotak, bentuk: 'garis', ketebalan: 6 };
    // Diagonal dari (100,300) ke (300,100): titik tengah (200,200).
    assert.equal(titikDalamLayer(g, 200, 200), true);
    assert.equal(titikDalamLayer(g, 200, 120), false);
  });
  it('layerDiTitik memilih teratas yang terlihat', () => {
    const bawah = { ...kotak, id: 'bawah' };
    const atas = { ...kotak, id: 'atas' };
    assert.equal(layerDiTitik([bawah, atas], 200, 200).id, 'atas');
    const sembunyi = { ...atas, terlihat: false };
    assert.equal(layerDiTitik([bawah, sembunyi], 200, 200).id, 'bawah');
    assert.equal(layerDiTitik([bawah], 0, 0), null);
  });
});

describe('resize & skala & jepit', () => {
  it('resize sudut SE bentuk bebas; jangkar NW tetap', () => {
    const b = { ...buatLayerBentuk('b', 'persegi', 1000, 1000), x: 100, y: 100, w: 200, h: 200 };
    const r = resizeDariSudut(b, 'se', 400, 350);
    assert.deepEqual([r.x, r.y, r.w, r.h], [100, 100, 300, 250]);
  });
  it('resize gambar menjaga rasio; teks menskala ukuranFont', () => {
    const g = { ...buatLayerGambar('g', 's', 400, 200, 1000, 1000), x: 0, y: 0, w: 400, h: 200 };
    const rg = resizeDariSudut(g, 'se', 800, 800);
    assert.equal(rg.w / rg.h, 2);
    const t = { ...buatLayerTeks('t', 1000, 1000), x: 0, y: 0, w: 500, h: 100, ukuranFont: 80 };
    const rt = resizeDariSudut(t, 'se', 1000, 200);
    assert.equal(rt.ukuranFont, 160);
  });
  it('resize tidak runtuh di bawah ukuran minimum', () => {
    const b = { ...buatLayerBentuk('b', 'persegi', 1000, 1000), x: 100, y: 100, w: 200, h: 200 };
    const r = resizeDariSudut(b, 'se', 101, 101);
    assert.ok(r.w >= 24 && r.h >= 24);
  });
  it('skalaLayer dari tengah; jepitKeKanvas menahan tengah di dalam', () => {
    const t = { ...buatLayerTeks('t', 1000, 1000), x: 400, y: 400, w: 200, h: 100, ukuranFont: 50 };
    const s = skalaLayer(t, 2);
    assert.deepEqual([s.x, s.y, s.w, s.h, s.ukuranFont], [300, 350, 400, 200, 100]);
    const j = jepitKeKanvas({ ...t, x: -5000, y: 5000 }, 1000, 1000);
    assert.equal(j.x, -100); assert.equal(j.y, 950);
  });
});

describe('transformasi rotasi 90 & flip mengikuti isi foto', () => {
  it('putarLayers90: posisi/sisi berputar, 4x kembali semula', () => {
    const l = { ...buatLayerBentuk('b', 'persegi', 0, 0), x: 100, y: 50, w: 200, h: 80 };
    const [p] = putarLayers90([l], 600); // kanvas 1000x600 -> 600x1000
    assert.deepEqual([p.x, p.y, p.w, p.h], [470, 100, 80, 200]);
    let ls = [l]; let w = 1000; let h = 600;
    for (let i = 0; i < 4; i++) { ls = putarLayers90(ls, h); [w, h] = [h, w]; }
    assert.deepEqual([ls[0].x, ls[0].y, ls[0].w, ls[0].h], [100, 50, 200, 80]);
  });
  it('cerminkanLayers h/v; dua kali kembali semula', () => {
    const l = { ...buatLayerBentuk('b', 'persegi', 0, 0), x: 100, y: 50, w: 200, h: 80 };
    const [h1] = cerminkanLayers([l], 1000, 600, 'h');
    assert.deepEqual([h1.x, h1.y], [700, 50]);
    const [v1] = cerminkanLayers([l], 1000, 600, 'v');
    assert.deepEqual([v1.x, v1.y], [100, 470]);
    const [kembali] = cerminkanLayers([h1], 1000, 600, 'h');
    assert.equal(kembali.x, 100);
  });
});

describe('Riwayat undo/redo snapshot', () => {
  it('undo/redo berjalan; cabang baru membuang redo', () => {
    const r = new Riwayat();
    r.catat(keadaan([], { rotasi: 0 }));
    r.catat(keadaan([], { rotasi: 90 }));
    r.catat(keadaan([], { rotasi: 180 }));
    assert.equal(r.bisaUndo, true); assert.equal(r.bisaRedo, false);
    assert.equal(r.undo().rotasi, 90);
    assert.equal(r.undo().rotasi, 0);
    assert.equal(r.undo(), null);
    assert.equal(r.redo().rotasi, 90);
    r.catat(keadaan([], { rotasi: 270 }));
    assert.equal(r.bisaRedo, false);
    assert.equal(r.undo().rotasi, 90);
  });
  it('snapshot terisolasi dari mutasi sesudahnya', () => {
    const r = new Riwayat();
    const k = keadaan([buatLayerTeks('a', 800, 600)]);
    r.catat(k);
    k.layers[0].x = 9999; k.penyesuaian.kecerahan = 50;
    r.catat(keadaan([]));
    const kembali = r.undo();
    assert.notEqual(kembali.layers[0].x, 9999);
    assert.equal(kembali.penyesuaian.kecerahan, 0);
    kembali.layers[0].x = -1; // hasil undo juga salinan
    assert.notEqual(r.redo() && r.undo().layers[0].x, -1);
  });
  it('cap riwayat membuang yang tertua; reset memulai ulang', () => {
    const r = new Riwayat(3);
    for (let i = 0; i < 5; i++) r.catat(keadaan([], { rotasi: i * 90 % 360 }));
    let langkah = 0;
    while (r.undo()) langkah++;
    assert.equal(langkah, 2);
    r.reset(keadaan([], { rotasi: 90 }));
    assert.equal(r.bisaUndo, false);
    assert.equal(salinKeadaan(keadaan()).rotasi, 0);
  });
});

import { SLIDER_ADJUST_12, terapkanPenyesuaianPiksel } from '../src/lib/photo-editor.ts';
describe('Wave F: 12 slider adjust + piksel', () => {
  it('daftar 12 slider sesuai laporan', () => {
    assert.equal(SLIDER_ADJUST_12.length, 12);
    assert.ok(SLIDER_ADJUST_12.includes('vibrance'));
    assert.ok(SLIDER_ADJUST_12.includes('vignette'));
  });
  it('eksposur +100 menggandakan 4x (2 EV), temperatur menghangatkan', () => {
    const d = new Uint8ClampedArray([50, 50, 50, 255]);
    terapkanPenyesuaianPiksel(d, 1, 1, { ...PENYESUAIAN_NOL, eksposur: 100 });
    assert.equal(d[0], 200);
    const t = new Uint8ClampedArray([100, 100, 100, 255]);
    terapkanPenyesuaianPiksel(t, 1, 1, { ...PENYESUAIAN_NOL, temperatur: 100 });
    assert.ok(t[0] > 100 && t[2] < 100);
  });
  it('vignette menggelapkan sudut lebih dari tengah; nol = utuh', () => {
    const w = 9, h = 9;
    const d = new Uint8ClampedArray(w * h * 4).fill(200);
    for (let i = 3; i < d.length; i += 4) d[i] = 255;
    terapkanPenyesuaianPiksel(d, w, h, { ...PENYESUAIAN_NOL, vignette: 100 });
    assert.ok(d[0] < d[(4 * w + 4) * 4]);
    const e = new Uint8ClampedArray([10, 20, 30, 255]);
    terapkanPenyesuaianPiksel(e, 1, 1, PENYESUAIAN_NOL);
    assert.deepEqual([...e], [10, 20, 30, 255]);
  });
  it('ketajaman menaikkan kontras tepi', () => {
    const w = 5, h = 5;
    const d = new Uint8ClampedArray(w * h * 4).fill(100);
    for (let i = 3; i < d.length; i += 4) d[i] = 255;
    const tengah = (2 * w + 2) * 4;
    d[tengah] = d[tengah + 1] = d[tengah + 2] = 200;
    terapkanPenyesuaianPiksel(d, w, h, { ...PENYESUAIAN_NOL, ketajaman: 100 });
    assert.ok(d[tengah] > 200);
  });
});
