// Tes Node Viewer Model 3D: logika murni (pengelompokan berkas,
// header GLB, hitungan inspektor) + parser nyata three.js untuk
// STL biner dan OBJ teks (tanpa DOM/WebGL).
// Jalankan: node --test tests/model-3d.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  detectFormat, groupFiles, parseGlbInfo, parseGltfInfo,
  unsupportedExtensions, countGeometry, summarizeMeshes,
  fitDistance, formatBytes, formatDims, scrubTime, screenshotName,
  MAX_TOTAL_BYTES,
} from '../src/lib/model-3d.ts';

const f = (name, size = 1000) => ({ name, size });

test('detectFormat: empat format utama, sisanya null', () => {
  assert.equal(detectFormat('robot.GLB'), 'glb');
  assert.equal(detectFormat('a.gltf'), 'gltf');
  assert.equal(detectFormat('cetak.stl'), 'stl');
  assert.equal(detectFormat('kursi.obj'), 'obj');
  assert.equal(detectFormat('model.step'), null);
  assert.equal(detectFormat('tanpa-ekstensi'), null);
});

test('groupFiles: GLB tunggal dan multi-file glTF/OBJ', () => {
  const glb = groupFiles([f('robot.glb', 2048)]);
  assert.equal(glb.ok, true);
  assert.equal(glb.format, 'glb');
  assert.equal(glb.totalBytes, 2048);

  const multi = groupFiles([f('scene.gltf'), f('scene.bin'), f('tekstur.png'), f('normal.jpg')]);
  assert.equal(multi.ok, true);
  assert.equal(multi.companions.length, 3);

  const obj = groupFiles([f('kursi.obj'), f('kursi.mtl'), f('kayu.webp')]);
  assert.equal(obj.ok, true);
  assert.equal(obj.format, 'obj');
});

test('groupFiles: penolakan berpesan (tanpa utama, dua utama, asing, kegedean)', () => {
  assert.match(groupFiles([f('tekstur.png')]).error, /Tidak ada berkas model utama/);
  assert.match(groupFiles([f('a.glb'), f('b.stl')]).error, /2 berkas model utama/);
  assert.match(groupFiles([f('a.obj'), f('catatan.txt')]).error, /tidak dikenal/);
  assert.match(groupFiles([f('raksasa.glb', MAX_TOTAL_BYTES + 1)]).error, /melebihi batas/);
  assert.equal(groupFiles([]).ok, false);
});

function makeGlb(jsonObj) {
  const json = new TextEncoder().encode(JSON.stringify(jsonObj));
  const padded = Math.ceil(json.length / 4) * 4;
  const buf = new ArrayBuffer(20 + padded);
  const view = new DataView(buf);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, buf.byteLength, true);
  view.setUint32(12, padded, true);
  view.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(buf, 20).set(json);
  new Uint8Array(buf, 20 + json.length).fill(0x20);
  return buf;
}

test('parseGlbInfo: ekstensi terbaca, Draco/KTX2/Meshopt ditandai', () => {
  const polos = parseGlbInfo(makeGlb({ asset: { version: '2.0' } }));
  assert.deepEqual(polos.unsupported, []);

  const draco = parseGlbInfo(makeGlb({
    asset: { version: '2.0' },
    extensionsUsed: ['KHR_draco_mesh_compression', 'KHR_materials_unlit'],
    extensionsRequired: ['KHR_draco_mesh_compression'],
  }));
  assert.deepEqual(draco.unsupported, ['kompresi Draco']);

  const ktx = parseGlbInfo(makeGlb({
    asset: { version: '2.0' },
    extensionsUsed: ['KHR_texture_basisu', 'EXT_meshopt_compression'],
  }));
  assert.deepEqual(ktx.unsupported, ['tekstur KTX2/Basis', 'kompresi Meshopt']);

  assert.equal(parseGlbInfo(new ArrayBuffer(8)), null);
  assert.equal(parseGlbInfo(makeGlb({ asset: { version: '2.0' }, padding: 'x'.repeat(64) }).slice(0, 24)), null);
});

test('parseGltfInfo + unsupportedExtensions', () => {
  const info = parseGltfInfo(JSON.stringify({
    asset: { version: '2.0' }, extensionsUsed: ['KHR_draco_mesh_compression'],
  }));
  assert.deepEqual(info.unsupported, ['kompresi Draco']);
  assert.equal(parseGltfInfo('bukan json'), null);
  assert.equal(parseGltfInfo('{"tanpa":"asset"}'), null);
  assert.deepEqual(unsupportedExtensions(['KHR_materials_unlit']), []);
});

test('countGeometry + summarizeMeshes: indexed, strip, fan', () => {
  assert.deepEqual(countGeometry(24, 36), { triangles: 12, vertices: 24 });
  assert.deepEqual(countGeometry(9, null), { triangles: 3, vertices: 9 });
  assert.deepEqual(countGeometry(10, null, 5), { triangles: 8, vertices: 10 });
  assert.deepEqual(countGeometry(10, null, 6), { triangles: 8, vertices: 10 });
  const total = summarizeMeshes([
    { name: 'a', material: 'm', triangles: 12, vertices: 24 },
    { name: 'b', material: 'm', triangles: 3, vertices: 9 },
  ]);
  assert.deepEqual(total, { meshCount: 2, triangles: 15, vertices: 33 });
});

test('fitDistance: bola muat, layar sempit lebih jauh, monoton radius', () => {
  const lebar = fitDistance(1, 45, 16 / 9);
  const sempit = fitDistance(1, 45, 9 / 16);
  assert.ok(lebar > 1);
  assert.ok(sempit > lebar);
  assert.ok(Math.abs(fitDistance(2, 45, 1) - 2 * fitDistance(1, 45, 1)) < 1e-9);
});

test('format + scrub + nama tangkapan', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1536), '1,5 KB');
  assert.equal(formatBytes(50 * 1024 * 1024), '50 MB');
  assert.equal(formatDims([2, 0.5, 120]), '2,00 × 0,500 × 120');
  assert.equal(scrubTime(0.5, 4), 2);
  assert.equal(scrubTime(2, 4), 4);
  assert.equal(scrubTime(0.5, 0), 0);
  assert.equal(screenshotName('Robot Saya.glb'), 'robot-saya-tangkapan.png');
  assert.equal(screenshotName(''), 'model-3d-tangkapan.png');
});

test('parser nyata three.js: STL biner satu segitiga', async () => {
  const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js');
  const buf = new ArrayBuffer(84 + 50);
  const view = new DataView(buf);
  view.setUint32(80, 1, true); // 1 segitiga
  const verts = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]; // normal + 3 vertex
  verts.forEach((v, i) => view.setFloat32(84 + i * 4, v, true));
  const geo = new STLLoader().parse(buf);
  const pos = geo.getAttribute('position');
  assert.equal(pos.count, 3);
  assert.deepEqual(countGeometry(pos.count, geo.getIndex()?.count ?? null),
    { triangles: 1, vertices: 3 });
});

test('parser nyata three.js: OBJ teks dua segitiga satu grup', async () => {
  const { OBJLoader } = await import('three/examples/jsm/loaders/OBJLoader.js');
  const obj = [
    'o Papan', 'v 0 0 0', 'v 1 0 0', 'v 1 1 0', 'v 0 1 0',
    'f 1 2 3', 'f 1 3 4',
  ].join('\n');
  const group = new OBJLoader().parse(obj);
  let meshes = 0;
  let tris = 0;
  group.traverse((o) => {
    if (o.isMesh) {
      meshes++;
      tris += countGeometry(
        o.geometry.getAttribute('position').count,
        o.geometry.getIndex()?.count ?? null,
      ).triangles;
    }
  });
  assert.equal(meshes, 1);
  assert.equal(tris, 2);
});
