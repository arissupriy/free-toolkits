// Tes logika murni Studio 3D: dokumen scene, template, riwayat,
// kode boolean Sculta-Pipe, validasi proyek.
// Jalankan: node --test tests/studio-3d.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PRIMITIVES, makePrimitive, makeTemplate, uniqueName, descendants,
  SceneHistory, booleanPipe, validateSceneDoc, clampRenderWidth,
  renderFileName, emptyScene,
} from '../src/lib/studio-3d.ts';

test('primitif: delapan bentuk, nama/material/transform masuk akal', () => {
  assert.equal(PRIMITIVES.length, 8);
  for (const p of PRIMITIVES) {
    const o = makePrimitive(p.kind, 0);
    assert.equal(o.kind, 'primitive');
    assert.equal(o.primitive, p.kind);
    assert.ok(o.position.every(Number.isFinite));
    assert.ok(o.scale.every((n) => n > 0));
    assert.match(o.material.color, /^#/);
  }
  assert.equal(makePrimitive('bidang').position[1], 0.02);
});

test('template: kosong benar kosong, tiga template berisi objek bernama unik', () => {
  assert.equal(makeTemplate('kosong').objects.length, 0);
  for (const kind of ['meja-kursi', 'rumah', 'produk']) {
    const doc = makeTemplate(kind);
    assert.ok(doc.objects.length >= 5, kind);
    const names = doc.objects.map((o) => o.name);
    assert.equal(new Set(names).size, names.length, kind);
    assert.equal(validateSceneDoc(structuredClone(doc)).objects.length, doc.objects.length);
  }
});

test('uniqueName + descendants', () => {
  const doc = makeTemplate('produk');
  assert.equal(uniqueName(doc, 'Baru'), 'Baru');
  assert.equal(uniqueName(doc, 'Podium'), 'Podium 2');
  const grup = { ...makePrimitive('kubus'), kind: 'group', name: 'Grup' };
  doc.objects.push(grup);
  doc.objects[0].parentId = grup.id;
  doc.objects[1].parentId = doc.objects[0].id;
  assert.deepEqual(descendants(doc, grup.id).sort(), [doc.objects[0].id, doc.objects[1].id].sort());
});

test('riwayat undo/redo snapshot tidak berbagi referensi', () => {
  const h = new SceneHistory(3);
  const a = emptyScene();
  h.push(a);
  a.objects.push(makePrimitive('bola'));
  const back = h.undo(a);
  assert.equal(back.objects.length, 0);
  const fwd = h.redo(back);
  assert.equal(fwd.objects.length, 1);
  assert.equal(h.canUndo, true);
});

test('kode boolean Sculta-Pipe tetap, tanpa input pengguna', () => {
  assert.equal(booleanPipe('gabung'), 'hasil = load("a.glb") | add(load("b.glb"))');
  assert.match(booleanPipe('potong'), /\| cut\(/);
  assert.match(booleanPipe('iris'), /\| intersect\(/);
});

test('validasi proyek menolak bentuk asing dan GLB hilang', () => {
  assert.throws(() => validateSceneDoc(null), /bukan proyek Studio 3D/);
  assert.throws(() => validateSceneDoc({ versi: 2, objects: [] }), /bukan proyek/);
  const doc = makeTemplate('produk');
  doc.objects.push({
    ...makePrimitive('kubus'), kind: 'imported', name: 'Impor', glb: undefined,
  });
  assert.throws(() => validateSceneDoc(doc), /kehilangan data model/);
  const ok = makeTemplate('produk');
  ok.objects.push({
    ...makePrimitive('kubus'), kind: 'boolean', name: 'Hasil',
    glb: new ArrayBuffer(16),
  });
  assert.equal(validateSceneDoc(ok).objects.length, ok.objects.length);
});

test('render: lebar terjepit, nama berkas bersih', () => {
  assert.equal(clampRenderWidth(100), 320);
  assert.equal(clampRenderWidth(9999), 2560);
  assert.equal(clampRenderWidth(1280), 1280);
  assert.equal(renderFileName('Rumah Saya!', 'png'), 'rumah-saya-render.png');
  assert.equal(renderFileName('', 'webp'), 'studio-3d-render.webp');
});
