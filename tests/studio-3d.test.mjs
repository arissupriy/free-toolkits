// Tes logika murni Studio 3D: dokumen scene, template, riwayat,
// kode boolean Sculta-Pipe, validasi proyek.
// Jalankan: node --test tests/studio-3d.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  PRIMITIVES, makePrimitive, makeTemplate, uniqueName, descendants,
  SceneHistory, booleanPipe, validateSceneDoc, clampRenderWidth,
  renderFileName, emptyScene,
  GOALS, TEMPLATES, templateById, templatesForGoal,
  defaultTemplateValues, clampTemplateValues, templateOverrides,
  randomTemplateValues, buildTemplateScene,
  ENV_PRESETS, TONE_MAPPINGS, STYLE_PRESETS, MATERIAL_CATALOG,
  MATERIAL_PRESETS, defaultEnvironment, normalizeEnvironment,
  applyStylePreset, applyMaterialPreset, materialPresetById,
  ONBOARDING_PASSES, normalizeOnboarding, onboardingAdvance, onboardingSkip,
  onboardingRestart, onboardingProgress, shouldShowOnboarding,
  MAX_PINS, normalizePins, togglePin, resolvePin,
  MISSIONS, missionById, evaluateMission, sceneBounds,
  normalizeMissionProgress, recordMissionComplete, missionScore,
  PARAMETRIC_PRIMITIVES, parametricPrimitiveById, clampPrimitiveParams,
  glyphRuns, latheProfile, tubeCurvePoints, stairSteps, roofProfile,
  MOTION_PRESETS, curveValue, normalizeMotionStates, sampleMotion,
  motionDuration, buildMotionPreset, makeMotionState,
  analyzeScene, fixDuplicateNames, unusedData, fixRemoveUnused,
  normalizePlan, fixNormalizeScalePivot, decimateTriangles,
  textureCompressPlan, buildExportReport, recommendedFormats, formatBytes,
  HOTSPOT_KINDS, MAX_HOTSPOTS, makeHotspot, normalizeHotspots,
  hotspotDimensionText, hotspotDisplayBody,
  MAX_VARIANTS, captureVariant, applyVariant, normalizeVariants,
  buildPresentationPackage, presentationPackageEstimate, arChecklist,
  splatFormatOf, makeSplatObject, splatObjects, splatExportNote,
  MAX_SPLAT_BYTES, WARN_SPLAT_BYTES,
  SCULPT_BRUSHES, PAINT_TOOLS, REMESH_TARGETS, MAX_SCULPT_TRIANGLES,
  PAINT_PALETTE, weldMesh, meshAdjacency, applySculptDab, applyPaintDab,
  computeMeshNormals, partialMeshNormals, subdivideMesh, remeshMesh,
  sculptEligibility, normalizeSculptDoc, sculptExportNote,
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

// --- Fase 1 Studio Advanced: tujuan + template parametrik ---

const PARAMETRIC = ['warung-kopi', 'gerobak-bakso', 'produk-podium', 'rumah-pekarangan'];
const signature = (doc) => doc.objects.map((o) => [
  o.name, o.primitive, ...o.position.map((n) => n.toFixed(3)),
  ...o.scale.map((n) => n.toFixed(3)), o.material.color,
].join('|')).join(';');

test('tujuan: tujuh tujuan konsep, dwibahasa, tiap tujuan punya template', () => {
  assert.deepEqual(GOALS.map((g) => g.id), [
    'produk-umkm', 'ruang-rumah', 'karakter', 'cetak-3d',
    'presentasi', 'lab-belajar', 'impor',
  ]);
  for (const g of GOALS) {
    assert.ok(g.label && g.labelEn && g.label !== g.labelEn || g.id === 'presentasi', g.id);
    assert.ok(g.desc && g.descEn, g.id);
    assert.ok(templatesForGoal(g.id).length >= 1, g.id);
  }
});

test('registry: 4 template parametrik baru + 3 klasik terpetakan, hitungan dari registry', () => {
  for (const id of PARAMETRIC) {
    const def = templateById(id);
    assert.ok(def, id);
    assert.equal(def.parametric, true, id);
    assert.ok(def.params.length >= 4, id);
    assert.ok(def.presets.length >= 3, id);
    assert.ok(def.labelEn && def.descEn, id);
  }
  for (const id of ['meja-kursi', 'rumah', 'produk']) {
    const def = templateById(id);
    assert.ok(def, id);
    assert.equal(def.parametric, false, id);
  }
  assert.equal(TEMPLATES.length, 13);
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
});

test('template parametrik: bawaan valid, nama unik, deterministik, dwibahasa', () => {
  for (const id of PARAMETRIC) {
    const def = templateById(id);
    const a = buildTemplateScene(id, defaultTemplateValues(def), 'id');
    const b = buildTemplateScene(id, defaultTemplateValues(def), 'id');
    assert.ok(a.objects.length >= 8, id);
    assert.equal(signature(a), signature(b), `${id} deterministik`);
    const names = a.objects.map((o) => o.name);
    assert.equal(new Set(names).size, names.length, `${id} nama unik`);
    assert.ok(a.objects.every((o) => o.templateOwned === true), `${id} templateOwned`);
    assert.equal(a.template.id, id);
    assert.equal(validateSceneDoc(structuredClone(a)).objects.length, a.objects.length);
    const en = buildTemplateScene(id, defaultTemplateValues(def), 'en');
    assert.equal(en.objects.length, a.objects.length, id);
    assert.notEqual(signature(en), signature(a), `${id} nama EN beda`);
  }
});

test('parameter: slider terjepit batas + langkah, select/warna/teks divalidasi', () => {
  for (const id of PARAMETRIC) {
    const def = templateById(id);
    const wild = {};
    for (const p of def.params) {
      if (p.type === 'range') wild[p.id] = 99999;
      if (p.type === 'select') wild[p.id] = 'bukan-opsi';
      if (p.type === 'color') wild[p.id] = 'merah';
      if (p.type === 'text') wild[p.id] = 'x'.repeat(200);
      if (p.type === 'toggle') wild[p.id] = 'ya';
    }
    const clamped = clampTemplateValues(def, wild);
    for (const p of def.params) {
      if (p.type === 'range') assert.equal(clamped[p.id], p.max, `${id}.${p.id} maks`);
      if (p.type === 'select') assert.equal(clamped[p.id], p.default, `${id}.${p.id}`);
      if (p.type === 'color') assert.equal(clamped[p.id], p.default, `${id}.${p.id}`);
      if (p.type === 'text') assert.ok(String(clamped[p.id]).length <= 28, `${id}.${p.id}`);
      if (p.type === 'toggle') assert.equal(typeof clamped[p.id], 'boolean', `${id}.${p.id}`);
    }
    const low = {};
    for (const p of def.params) if (p.type === 'range') low[p.id] = -99999;
    const clampedLow = clampTemplateValues(def, low);
    for (const p of def.params) {
      if (p.type === 'range') assert.equal(clampedLow[p.id], p.min, `${id}.${p.id} min`);
    }
    // Nilai di luar langkah dibulatkan ke langkah terdekat.
    const range = def.params.find((p) => p.type === 'range');
    const snapped = clampTemplateValues(def, { [range.id]: range.min + range.step * 1.4 });
    assert.ok(Math.abs(snapped[range.id] - (range.min + range.step)) < 1e-9, `${id} snap`);
  }
});

test('parameter mengubah geometri: lebar warung + jumlah meja', () => {
  const def = templateById('warung-kopi');
  const base = defaultTemplateValues(def);
  const narrow = buildTemplateScene('warung-kopi', { ...base, lebar: 2.4, meja: 0 }, 'id');
  const wide = buildTemplateScene('warung-kopi', { ...base, lebar: 6, meja: 6 }, 'id');
  assert.notEqual(signature(narrow), signature(wide));
  assert.ok(wide.objects.length > narrow.objects.length);
  const maxX = (doc) => Math.max(...doc.objects.map((o) => Math.abs(o.position[0]) + o.scale[0] / 2));
  assert.ok(maxX(wide) > maxX(narrow));
});

test('preset + override: nilai preset bersih, ubahan terdeteksi', () => {
  for (const id of PARAMETRIC) {
    const def = templateById(id);
    for (const preset of def.presets) {
      const values = clampTemplateValues(def, { ...defaultTemplateValues(def), ...preset.values });
      assert.deepEqual(templateOverrides(def, preset.id, values), [], `${id}/${preset.id}`);
      const doc = buildTemplateScene(id, values, 'id', preset.id);
      assert.ok(doc.objects.length >= 8, `${id}/${preset.id}`);
    }
    const preset = def.presets[0];
    const values = clampTemplateValues(def, { ...defaultTemplateValues(def), ...preset.values });
    const range = def.params.find((p) => p.type === 'range' && p.max > p.min);
    values[range.id] = values[range.id] === range.max ? range.min : range.max;
    assert.deepEqual(templateOverrides(def, preset.id, values), [range.id], id);
  }
});

test('acak varian ber-seed: deterministik, dalam batas, seed beda hasil beda', () => {
  for (const id of PARAMETRIC) {
    const def = templateById(id);
    const a = randomTemplateValues(def, 42);
    assert.deepEqual(a, randomTemplateValues(def, 42), id);
    assert.notDeepEqual(a, randomTemplateValues(def, 43), id);
    for (const p of def.params) {
      if (p.type === 'range') assert.ok(a[p.id] >= p.min && a[p.id] <= p.max, `${id}.${p.id}`);
      if (p.type === 'select') assert.ok(p.options.some((o) => o.value === a[p.id]), `${id}.${p.id}`);
      if (p.type === 'color') assert.match(a[p.id], /^#[0-9a-f]{6}$/i, `${id}.${p.id}`);
    }
    assert.ok(buildTemplateScene(id, a, 'id').objects.length >= 8, id);
  }
});

test('proyek lama tanpa tujuan/template tetap dibuka; bidang baru dinormalisasi', () => {
  const lama = makeTemplate('meja-kursi');
  assert.equal(lama.tujuan, undefined);
  assert.equal(validateSceneDoc(structuredClone(lama)).objects.length, lama.objects.length);

  const baru = buildTemplateScene('warung-kopi', { lebar: 9999, meja: -3 }, 'id');
  baru.tujuan = 'produk-umkm';
  const bersih = validateSceneDoc(structuredClone(baru));
  assert.equal(bersih.tujuan, 'produk-umkm');
  assert.equal(bersih.template.values.lebar, templateById('warung-kopi').params.find((p) => p.id === 'lebar').max);
  assert.equal(bersih.template.values.meja, 0);

  const asing = structuredClone(baru);
  asing.tujuan = 'tujuan-asing';
  asing.template = { id: 'template-asing', values: {} };
  const dibersihkan = validateSceneDoc(asing);
  assert.equal(dibersihkan.tujuan, undefined);
  assert.equal(dibersihkan.template, undefined);
  assert.equal(dibersihkan.objects.length, baru.objects.length);
});

test('template klasik lewat registry tidak regresi dari makeTemplate', () => {
  for (const id of ['meja-kursi', 'rumah', 'produk']) {
    const viaRegistry = buildTemplateScene(id, {}, 'id');
    const direct = makeTemplate(id);
    assert.equal(viaRegistry.objects.length, direct.objects.length, id);
    assert.deepEqual(
      viaRegistry.objects.map((o) => o.name).sort(),
      direct.objects.map((o) => o.name).sort(), id);
  }
});

// --- Fase 2 Studio Advanced: paket rasa (environment/style/material/mode) ---

test('environment: 6 preset prosedural konsep + HDR pengguna, dwibahasa, data lukis sah', () => {
  assert.deepEqual(ENV_PRESETS.map((e) => e.id), [
    'studio-putih', 'studio-produk', 'warung-sore',
    'langit-tropis', 'ruangan-hangat', 'malam-kota',
  ]);
  for (const e of ENV_PRESETS) {
    assert.ok(e.label && e.labelEn && e.desc && e.descEn, e.id);
    assert.equal(e.sky.length, 3, e.id);
    for (const c of e.sky) assert.match(c, /^#[0-9a-f]{6}$/i, e.id);
    assert.ok(e.sun.intensity >= 0 && e.hemiIntensity >= 0, e.id);
    for (const g of [...(e.glow ?? []), ...(e.boxes ?? [])]) {
      assert.ok(g.u >= 0 && g.u <= 1 && g.v >= 0 && g.v <= 1, e.id);
      assert.match(g.color, /^#[0-9a-f]{6}$/i, e.id);
    }
  }
  assert.deepEqual(TONE_MAPPINGS.map((t) => t.id), ['standard', 'aces', 'pbr-neutral']);
});

test('environment: default proyek lama = tampilan lama (ACES, skybox mati)', () => {
  const env = defaultEnvironment();
  assert.equal(env.toneMapping, 'aces');
  assert.equal(env.skybox, false);
  assert.equal(env.intensity, 1);
  assert.equal(env.rotation, 0);
  const doc = emptyScene();
  assert.equal(doc.environment, undefined);
  assert.equal(validateSceneDoc(structuredClone(doc)).objects.length, 0);
});

test('environment: normalize menjepit nilai dan membuang preset asing', () => {
  const env = normalizeEnvironment({
    preset: 'malam-kota', intensity: 99, rotation: 725,
    skybox: true, toneMapping: 'pbr-neutral',
  });
  assert.equal(env.preset, 'malam-kota');
  assert.ok(env.intensity <= 3);
  assert.equal(env.rotation, 5);
  assert.equal(env.skybox, true);
  const asing = normalizeEnvironment({ preset: 'asing', toneMapping: 'asing', intensity: 'x' });
  assert.equal(asing.preset, defaultEnvironment().preset);
  assert.equal(asing.toneMapping, 'aces');
  assert.equal(asing.intensity, 1);
  const hdr = normalizeEnvironment({ preset: 'hdr-pengguna', hdrName: 'langit.hdr' });
  assert.equal(hdr.preset, 'hdr-pengguna');
  assert.equal(hdr.hdrName, 'langit.hdr');
});

test('style: 5 preset konsep mengikat environment+latar+post+mode bahan', () => {
  assert.deepEqual(STYLE_PRESETS.map((s) => s.id), [
    'katalog-putih', 'produk-premium', 'sore-hangat', 'blueprint', 'clay',
  ]);
  for (const s of STYLE_PRESETS) {
    assert.ok(s.label && s.labelEn && s.desc && s.descEn, s.id);
    const doc = buildTemplateScene('produk-podium', {}, 'id', 'kopi');
    const sebelum = doc.objects.length;
    applyStylePreset(doc, s.id);
    assert.equal(doc.style, s.id);
    assert.equal(doc.objects.length, sebelum, s.id);
    assert.ok(ENV_PRESETS.some((e) => e.id === doc.environment.preset), s.id);
    assert.match(doc.background, /^#[0-9a-f]{6}$/i, s.id);
    assert.ok(doc.exposure > 0, s.id);
    assert.ok(['pbr', 'clay', 'matcap'].includes(doc.view.mode), s.id);
    assert.equal(validateSceneDoc(structuredClone(doc)).style, s.id);
  }
  const clay = emptyScene();
  applyStylePreset(clay, 'clay');
  assert.equal(clay.view.mode, 'clay');
  const katalog = emptyScene();
  applyStylePreset(katalog, 'katalog-putih');
  assert.equal(katalog.environment.preset, 'studio-putih');
  assert.equal(katalog.view.mode, 'pbr');
});

test('material berkategori: kayu/rotan/bambu/plastik/logam/kaca/keramik/batik/beton/kulit', () => {
  const ids = MATERIAL_CATALOG.flatMap((c) => c.presets.map((p) => p.id));
  for (const wajib of ['kayu-jati', 'kayu-mahoni', 'rotan', 'bambu', 'plastik-produk',
    'logam-poles', 'kaca-bening', 'keramik-putih', 'kain-batik', 'beton', 'kulit']) {
    assert.ok(ids.includes(wajib), wajib);
  }
  assert.equal(new Set(ids).size, ids.length);
  for (const cat of MATERIAL_CATALOG) {
    assert.ok(cat.label && cat.labelEn, cat.id);
    for (const p of cat.presets) {
      assert.ok(p.label && p.labelEn, p.id);
      assert.match(p.material.color, /^#[0-9a-f]{6}$/i, p.id);
      assert.ok(p.material.roughness >= 0 && p.material.roughness <= 1, p.id);
      assert.ok(p.material.metalness >= 0 && p.material.metalness <= 1, p.id);
    }
  }
  // Preset lama template tetap ada (tidak regresi).
  for (const lama of ['plastik', 'kayu', 'logam', 'kaca', 'karet', 'bercahaya']) {
    assert.ok(MATERIAL_PRESETS[lama], lama);
  }
  const obj = makePrimitive('bola');
  applyMaterialPreset(obj, 'kain-batik');
  assert.equal(obj.material.presetId, 'kain-batik');
  assert.equal(obj.material.custom, true);
  assert.ok(materialPresetById('kain-batik').texture);
  const logam = makePrimitive('torus');
  applyMaterialPreset(logam, 'logam-poles');
  assert.ok(logam.material.metalness > 0.8);
});

test('SceneDoc fase 2: environment/style/view serializable, nilai asing dibersihkan', () => {
  const doc = buildTemplateScene('warung-kopi', {}, 'id', 'klasik');
  applyStylePreset(doc, 'sore-hangat');
  doc.view = { mode: 'matcap', solo: true, xray: false };
  const pulih = validateSceneDoc(structuredClone(doc));
  assert.equal(pulih.style, 'sore-hangat');
  assert.equal(pulih.environment.preset, 'warung-sore');
  assert.deepEqual(pulih.view, { mode: 'matcap', solo: true, xray: false });

  const asing = structuredClone(doc);
  asing.style = 'gaya-asing';
  asing.environment = { preset: 'asing', intensity: 50, rotation: -30, skybox: 'ya', toneMapping: 'asing' };
  asing.view = { mode: 'asing', solo: 'ya', xray: 1 };
  const bersih = validateSceneDoc(asing);
  assert.equal(bersih.style, undefined);
  assert.equal(bersih.environment.intensity, 3);
  assert.equal(bersih.environment.rotation, 330);
  assert.equal(bersih.environment.skybox, false);
  assert.deepEqual(bersih.view, { mode: 'pbr', solo: false, xray: false });
});

// --- Fase 3 Advanced: onboarding berpass + pin parameter + misi lab ---

test('onboarding: lima pass berurutan, gerak kini animasi nyata Fase 5', () => {
  assert.equal(ONBOARDING_PASSES.length, 5);
  assert.deepEqual(ONBOARDING_PASSES.map((p) => p.id),
    ['tujuan', 'parameter', 'bahan-cahaya', 'gerak', 'unduh']);
  for (const pass of ONBOARDING_PASSES) {
    assert.ok(pass.title && pass.titleEn && pass.body && pass.bodyEn, pass.id);
    assert.ok(pass.hint && pass.hintEn && pass.tab, pass.id);
  }
  const gerak = ONBOARDING_PASSES.find((p) => p.id === 'gerak');
  assert.equal(gerak.tab, 'gerak');
  assert.match(gerak.body, /tab Gerak/);
  assert.match(gerak.bodyEn, /Motion tab/);
});

test('onboarding state: baru tampil, maju per pass, selesai/dilewati tidak menghalangi', () => {
  let s = normalizeOnboarding(null);
  assert.equal(s.status, 'baru');
  assert.equal(shouldShowOnboarding(s), true);
  s = onboardingAdvance(s);
  assert.equal(s.status, 'berjalan');
  assert.equal(s.pass, 1);
  assert.deepEqual(s.selesaiPass, ['tujuan']);
  assert.deepEqual(onboardingProgress(s), { done: 1, total: 5, pct: 20 });
  for (let i = 0; i < 4; i++) s = onboardingAdvance(s);
  assert.equal(s.status, 'selesai');
  assert.equal(shouldShowOnboarding(s), false);
  assert.equal(onboardingAdvance(s).status, 'selesai');

  const dilewati = onboardingSkip(normalizeOnboarding({ status: 'berjalan', pass: 2 }));
  assert.equal(dilewati.status, 'dilewati');
  assert.equal(shouldShowOnboarding(dilewati), false);

  const ulang = onboardingRestart(dilewati);
  assert.equal(ulang.status, 'berjalan');
  assert.equal(ulang.pass, 0);
  assert.equal(shouldShowOnboarding(ulang), true);

  const asing = normalizeOnboarding({ status: 'asing', pass: 99, selesaiPass: ['tujuan', 'asing'] });
  assert.equal(asing.status, 'baru');
  assert.equal(asing.pass, 4);
  assert.deepEqual(asing.selesaiPass, ['tujuan']);
});

test('pin: normalisasi terhadap template aktif + cahaya, dedupe, batas maksimum', () => {
  const doc = buildTemplateScene('warung-kopi', { lebar: 4 }, 'id', 'klasik');
  assert.deepEqual(
    normalizePins(['param:lebar', 'param:lebar', 'param:papanNama', 'param:asing',
      'env:intensity', 'env:rotation', 'cahaya:asing', 42], doc),
    ['param:lebar', 'env:intensity', 'env:rotation']);
  // Tanpa template parametrik, pin parameter gugur; pin cahaya tetap.
  const klasik = buildTemplateScene('meja-kursi', {}, 'id');
  assert.deepEqual(normalizePins(['param:lebar', 'env:rotation'], klasik), ['env:rotation']);
  assert.equal(MAX_PINS, 4);
  let pins = [];
  for (const id of ['param:lebar', 'param:meja', 'param:kursi', 'env:intensity']) {
    pins = togglePin(pins, id, doc).pins;
  }
  const penuh = togglePin(pins, 'env:rotation', doc);
  assert.equal(penuh.pins.length, MAX_PINS);
  assert.equal(penuh.added, false);
  assert.equal(penuh.full, true);
  const lepas = togglePin(pins, 'param:meja', doc);
  assert.deepEqual(lepas.pins, ['param:lebar', 'param:kursi', 'env:intensity']);
  assert.equal(lepas.added, false);
});

test('pin: resolve memberi label dwibahasa, batas slider, dan nilai kini', () => {
  const doc = buildTemplateScene('warung-kopi', { lebar: 4.4 }, 'id', 'klasik');
  doc.environment = { ...defaultEnvironment(), intensity: 1.8, rotation: 140 };
  const lebar = resolvePin(doc, 'param:lebar', 'id');
  assert.equal(lebar.label, 'Lebar warung');
  assert.equal(lebar.value, 4.4);
  assert.equal(lebar.min, 2.4); assert.equal(lebar.max, 6); assert.equal(lebar.unit, ' m');
  assert.equal(resolvePin(doc, 'param:lebar', 'en').label, 'Stall width');
  const cahaya = resolvePin(doc, 'env:intensity', 'en');
  assert.equal(cahaya.label, 'Environment intensity');
  assert.equal(cahaya.value, 1.8); assert.equal(cahaya.max, 3);
  assert.equal(resolvePin(doc, 'env:rotation', 'id').value, 140);
  assert.equal(resolvePin(doc, 'param:papanNama', 'id'), null);
  assert.equal(resolvePin(doc, 'asing', 'id'), null);
});

test('SceneDoc fase 3: pins ikut proyek, nilai asing dibersihkan saat validasi', () => {
  const doc = buildTemplateScene('warung-kopi', {}, 'id', 'klasik');
  doc.pins = ['param:lebar', 'env:rotation'];
  assert.deepEqual(validateSceneDoc(structuredClone(doc)).pins, ['param:lebar', 'env:rotation']);
  const asing = structuredClone(doc);
  asing.pins = ['param:asing', 'env:intensity', 'env:intensity'];
  assert.deepEqual(validateSceneDoc(asing).pins, ['env:intensity']);
  const lama = buildTemplateScene('warung-kopi', {}, 'id', 'klasik');
  assert.equal(validateSceneDoc(structuredClone(lama)).pins, undefined);
});

test('misi: registry berjenjang, tiap misi hint 3 tingkat dwibahasa + target terukur', () => {
  assert.ok(MISSIONS.length >= 4);
  const ids = new Set(MISSIONS.map((m) => m.id));
  assert.equal(ids.size, MISSIONS.length);
  for (const m of MISSIONS) {
    assert.ok(m.level >= 1 && m.title && m.titleEn && m.brief && m.briefEn, m.id);
    assert.equal(m.hints.length, 3, m.id);
    for (const h of m.hints) assert.ok(h.id && h.en, m.id);
    assert.ok(m.goals.length >= 3, m.id);
    for (const g of m.goals) assert.ok(g.label && g.labelEn, `${m.id}/${g.id}`);
    assert.ok(templateById(m.templateId), m.id);
  }
  const level = MISSIONS.map((m) => m.level);
  assert.deepEqual(level, [...level].sort((a, b) => a - b));
});

test('misi warung: dinilai lokal dari parameter — 4 m, 3 meja, kursi cukup', () => {
  const misi = missionById('warung-4-meter');
  const awal = buildTemplateScene('warung-kopi', {}, 'id', 'klasik');
  const nilaiAwal = evaluateMission(misi, awal, {});
  assert.equal(nilaiAwal.complete, false);
  const jadi = buildTemplateScene('warung-kopi', { lebar: 4, meja: 3, kursi: 6 }, 'id', 'klasik');
  const nilai = evaluateMission(misi, jadi, {});
  assert.equal(nilai.complete, true);
  assert.equal(nilai.doneCount, nilai.total);
  // Template lain tidak ikut terhitung walau parameternya mirip.
  const lain = buildTemplateScene('rumah-pekarangan', { lebar: 4 }, 'id', 'asri');
  assert.equal(evaluateMission(misi, lain, {}).complete, false);
});

test('misi produk: label diubah + style katalog + ekspor/render dari konteks sesi', () => {
  const misi = missionById('produk-siap-katalog');
  const doc = buildTemplateScene('produk-podium',
    { tinggi: 1.8, labelTeks: 'SAMBAL ARIS' }, 'id', 'kopi');
  applyStylePreset(doc, 'katalog-putih');
  assert.equal(evaluateMission(misi, doc, {}).complete, false);
  assert.equal(evaluateMission(misi, doc, { rendered: true }).complete, true);
  assert.equal(evaluateMission(misi, doc, { exportedGlb: true }).complete, true);
  const labelBawaan = buildTemplateScene('produk-podium', { tinggi: 1.8 }, 'id', 'kopi');
  applyStylePreset(labelBawaan, 'katalog-putih');
  assert.equal(evaluateMission(misi, labelBawaan, { rendered: true }).complete, false);
});

test('misi boolean: hasil boolean tampil + ekspor GLB sesi ini', () => {
  const misi = missionById('lubang-boolean');
  const doc = buildTemplateScene('meja-kursi', {}, 'id');
  assert.equal(evaluateMission(misi, doc, { exportedGlb: true }).complete, false);
  doc.objects.push({
    id: 'hasil-1', name: 'Hasil Potong', kind: 'boolean', glb: new ArrayBuffer(8),
    parentId: null, position: [0, 0.5, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    material: { color: '#ffffff', roughness: 0.5, metalness: 0, opacity: 1, emissive: '#ffffff', emissiveIntensity: 0 },
    visible: true, locked: false, role: 'padat',
  });
  assert.equal(evaluateMission(misi, doc, {}).complete, false);
  assert.equal(evaluateMission(misi, doc, { exportedGlb: true }).complete, true);
});

test('sceneBounds: dimensi dari primitif tampil, lantai tipis tidak mendominasi tinggi', () => {
  const doc = emptyScene();
  const kubus = makePrimitive('kubus', 0);
  kubus.position = [1, 0.5, 0]; kubus.scale = [2, 1, 1];
  doc.objects = [kubus];
  const b = sceneBounds(doc);
  assert.equal(b.width, 2); assert.equal(b.height, 1); assert.equal(b.depth, 1);
  assert.ok(b.volume > 0);
  assert.deepEqual(sceneBounds(emptyScene()), { width: 0, height: 0, depth: 0, volume: 0 });
});

test('progres misi: normalisasi, skor terbaik dipertahankan, hint mengurangi skor', () => {
  assert.equal(missionScore(4, 4, 0), 100);
  assert.equal(missionScore(4, 4, 3), 85);
  assert.equal(missionScore(2, 4, 0), 50);
  let p = normalizeMissionProgress(null);
  assert.deepEqual(p.selesai, {});
  p = recordMissionComplete(p, 'warung-4-meter', 85, 3, '2026-12-24');
  p = recordMissionComplete(p, 'warung-4-meter', 70, 3, '2026-12-25');
  assert.equal(p.selesai['warung-4-meter'].skor, 85);
  p = recordMissionComplete(p, 'warung-4-meter', 100, 0, '2026-12-26');
  assert.equal(p.selesai['warung-4-meter'].skor, 100);
  const asing = normalizeMissionProgress({
    selesai: { 'warung-4-meter': { skor: 999, hint: 9 }, asing: { skor: 50 } },
    aktif: 'asing', hintLevel: 9,
  });
  assert.equal(asing.selesai['warung-4-meter'].skor, 100);
  assert.equal(asing.selesai.asing, undefined);
  assert.equal(asing.aktif, undefined);
  assert.equal(asing.hintLevel, 3);
});

// --- Fase 4 chunk A: primitif parametrik + ekspor STL (misi) ---------------

test('primitif parametrik: registry 7 bentuk dwibahasa berparameter dasar', () => {
  assert.equal(PARAMETRIC_PRIMITIVES.length, 7);
  const kinds = PARAMETRIC_PRIMITIVES.map((p) => p.kind);
  for (const k of ['teks-3d', 'lathe', 'tube', 'kubus-bevel', 'tangga', 'atap', 'plakat']) {
    assert.ok(kinds.includes(k), k);
  }
  for (const def of PARAMETRIC_PRIMITIVES) {
    assert.ok(def.label && def.labelEn && def.desc && def.descEn, def.kind);
    assert.ok(def.params.length >= 1, def.kind);
    for (const param of def.params) assert.ok(param.label && param.labelEn, `${def.kind}/${param.id}`);
    const o = makePrimitive(def.kind, 0);
    assert.equal(o.primitive, def.kind);
    assert.deepEqual(o.params, clampPrimitiveParams(def.kind, {}));
    assert.ok(o.scale.every((n) => n > 0), def.kind);
    const en = makePrimitive(def.kind, 0, 'en');
    assert.equal(en.name, def.labelEn);
  }
});

test('parameter primitif dijepit: slider, opsi, teks; proyek asing dibersihkan', () => {
  const tangga = clampPrimitiveParams('tangga', { anak: 999 });
  assert.equal(tangga.anak, parametricPrimitiveById('tangga').params[0].max);
  assert.equal(clampPrimitiveParams('lathe', { profil: 'asing' }).profil, 'vas');
  assert.equal(clampPrimitiveParams('teks-3d', { teks: 'x'.repeat(60) }).teks.length, 18);
  const doc = emptyScene();
  const o = makePrimitive('tube', 0);
  o.params = { bentuk: 'asing', radius: 99, asing: 1 };
  doc.objects = [o];
  const bersih = validateSceneDoc(structuredClone(doc));
  assert.equal(bersih.objects[0].params.bentuk, 'lengkung');
  assert.ok(bersih.objects[0].params.radius <= 0.3);
  assert.equal(bersih.objects[0].params.asing, undefined);
  const kubus = makePrimitive('kubus', 0);
  kubus.params = { asing: 1 };
  doc.objects = [kubus];
  assert.equal(validateSceneDoc(structuredClone(doc)).objects[0].params, undefined);
});

test('glif teks 3D: run balok prosedural, huruf kecil naik, asing jadi tanda tanya', () => {
  const a = glyphRuns('A');
  assert.ok(a.runs.length >= 3 && a.width === 5 && a.height === 7);
  assert.deepEqual(glyphRuns('aris'), glyphRuns('ARIS'));
  assert.ok(glyphRuns('ARIS 2026').width > glyphRuns('ARIS').width);
  assert.deepEqual(glyphRuns('~'), glyphRuns('?'));
  assert.equal(glyphRuns('').runs.length, 0);
  for (const r of glyphRuns('STUDIO 3D!').runs) {
    assert.ok(r.w >= 1 && r.x >= 0 && r.y >= 0 && r.y < 7);
  }
});

test('generator primitif murni: lathe/tube/tangga/atap masuk akal & deterministik', () => {
  for (const profil of ['vas', 'botol', 'mangkuk']) {
    const pts = latheProfile(profil, 0.5);
    assert.ok(pts.length >= 6, profil);
    assert.ok(pts.every(([r, y]) => r >= 0 && r <= 0.55 && y >= 0 && y <= 1), profil);
    assert.deepEqual(pts, latheProfile(profil, 0.5));
  }
  assert.notDeepEqual(latheProfile('vas', 0), latheProfile('vas', 1));
  for (const bentuk of ['lengkung', 's', 'spiral']) {
    const pts = tubeCurvePoints(bentuk, 3);
    assert.ok(pts.length >= 8, bentuk);
    assert.ok(pts.flat().every(Number.isFinite), bentuk);
  }
  assert.equal(stairSteps(5).length, 5);
  assert.equal(stairSteps(1).length, 1);
  const atap = roofProfile(0.5);
  assert.ok(atap.length >= 3 && atap.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
  assert.ok(roofProfile(1)[1][1] > roofProfile(0)[1][1]);
});

test('misi ekspor STL: konteks exportedStl dinilai (gerbang Cetak)', () => {
  const misi = {
    id: 'uji-stl', icon: 'x', level: 1, templateId: 'warung-kopi',
    title: 'x', titleEn: 'x', brief: 'x', briefEn: 'x',
    goals: [{ id: 'stl', label: 'x', labelEn: 'x', check: { kind: 'exported-stl' } }],
    hints: [],
  };
  const doc = buildTemplateScene('warung-kopi', {}, 'id', 'klasik');
  assert.equal(evaluateMission(misi, doc, {}).complete, false);
  assert.equal(evaluateMission(misi, doc, { exportedStl: true }).complete, true);
});

// --- Fase 4 chunk B: template gelombang 2 + misi per template -------------

const GELOMBANG2 = ['booth-pameran', 'panggung-hajatan', 'karakter-lowpoly',
  'gantungan-kunci', 'masjid-musala', 'meja-belajar-rak'];

test('template gelombang 2: registry parametrik, preset, tujuan, dwibahasa', () => {
  for (const id of GELOMBANG2) {
    const def = templateById(id);
    assert.ok(def, id);
    assert.equal(def.parametric, true, id);
    assert.ok(def.label && def.labelEn && def.desc && def.descEn, id);
    assert.ok(def.params.length >= 4, id);
    assert.ok(def.presets.length >= 3, id);
    assert.ok(def.goals.length >= 2, id);
    for (const param of def.params) assert.ok(param.label && param.labelEn, `${id}/${param.id}`);
    for (const preset of def.presets) {
      assert.ok(preset.label && preset.labelEn, `${id}/${preset.id}`);
      const doc = buildTemplateScene(id,
        { ...defaultTemplateValues(def), ...preset.values }, 'id', preset.id);
      assert.ok(doc.objects.length >= 8, `${id}/${preset.id}: ${doc.objects.length}`);
      const names = doc.objects.map((o) => o.name);
      assert.equal(new Set(names).size, names.length, `${id}/${preset.id} nama unik`);
      assert.ok(doc.objects.every((o) => o.templateOwned), id);
      assert.equal(validateSceneDoc(structuredClone(doc)).objects.length, doc.objects.length);
      const en = buildTemplateScene(id, {}, 'en');
      assert.ok(en.objects.length >= 8, `${id} EN`);
    }
    // Acak seed deterministik + override terdeteksi.
    assert.deepEqual(randomTemplateValues(def, 42), randomTemplateValues(def, 42));
    const preset = def.presets[0];
    const diubah = { ...defaultTemplateValues(def), ...preset.values };
    const rangeParam = def.params.find((x) => x.type === 'range');
    diubah[rangeParam.id] = rangeParam.max;
    assert.ok(templateOverrides(def, preset.id, diubah).includes(rangeParam.id), id);
  }
});

test('tujuan diperbarui: karakter tidak lagi menyusul, cetak berisi gantungan', () => {
  const karakter = GOALS.find((g) => g.id === 'karakter');
  assert.ok(!/menyusul/i.test(karakter.desc), karakter.desc);
  assert.ok(!/later phase/i.test(karakter.descEn), karakter.descEn);
  assert.ok(templatesForGoal('karakter').some((t) => t.id === 'karakter-lowpoly'));
  assert.ok(templatesForGoal('cetak-3d').some((t) => t.id === 'gantungan-kunci'));
  assert.ok(templatesForGoal('produk-umkm').some((t) => t.id === 'booth-pameran'));
  assert.ok(templatesForGoal('ruang-rumah').some((t) => t.id === 'masjid-musala'));
  assert.ok(templatesForGoal('ruang-rumah').some((t) => t.id === 'meja-belajar-rak'));
  assert.ok(templatesForGoal('presentasi').some((t) => t.id === 'panggung-hajatan'));
});

test('generator gelombang 2: parameter benar-benar mengubah geometri', () => {
  const boothKecil = buildTemplateScene('booth-pameran', { mejaDisplay: 0 }, 'id');
  const boothBesar = buildTemplateScene('booth-pameran', { mejaDisplay: 4, lebar: 6 }, 'id');
  assert.ok(boothBesar.objects.length > boothKecil.objects.length);
  const panggung = buildTemplateScene('panggung-hajatan', { kursiTamu: 24, lampuSorot: 6 }, 'id');
  const panggungSepi = buildTemplateScene('panggung-hajatan', { kursiTamu: 0, lampuSorot: 0 }, 'id');
  assert.ok(panggung.objects.length > panggungSepi.objects.length + 20);
  assert.ok(panggung.objects.some((o) => o.primitive === 'tangga'));
  const masjid2 = buildTemplateScene('masjid-musala', { menara: 2 }, 'id');
  const masjid0 = buildTemplateScene('masjid-musala', { menara: 0 }, 'id');
  assert.ok(masjid2.objects.length > masjid0.objects.length);
  const meja = buildTemplateScene('meja-belajar-rak', { rak: 5, buku: 18 }, 'id');
  const mejaSepi = buildTemplateScene('meja-belajar-rak', { rak: 1, buku: 0 }, 'id');
  assert.ok(meja.objects.length > mejaSepi.objects.length);
});

test('karakter low-poly: pose + rambut mengubah objek, berlabel bukan rig', () => {
  const def = templateById('karakter-lowpoly');
  assert.match(def.desc, /bukan rig/i);
  assert.match(def.descEn, /not a rig/i);
  const berdiri = buildTemplateScene('karakter-lowpoly', { pose: 'berdiri' }, 'id');
  const melambai = buildTemplateScene('karakter-lowpoly', { pose: 'melambai' }, 'id');
  const lengan = (doc) => doc.objects.find((o) => /Lengan Kanan/.test(o.name));
  assert.notDeepEqual(lengan(berdiri).rotation, lengan(melambai).rotation);
  const duduk = buildTemplateScene('karakter-lowpoly', { pose: 'duduk' }, 'id');
  assert.ok(duduk.objects.some((o) => /Bangku Duduk/.test(o.name)));
  const hijab = buildTemplateScene('karakter-lowpoly', { rambut: 'hijab' }, 'id');
  assert.ok(hijab.objects.some((o) => /Hijab/.test(o.name)));
  const tinggi = buildTemplateScene('karakter-lowpoly', { tinggi: 2 }, 'id');
  const pendek = buildTemplateScene('karakter-lowpoly', { tinggi: 1.2 }, 'id');
  assert.ok(sceneBounds(tinggi).height > sceneBounds(pendek).height);
});

test('gantungan kunci: plakat berlubang asli + huruf ekstrusi, siap STL', () => {
  const doc = buildTemplateScene('gantungan-kunci', { teksNama: 'SARI', lubang: 0.3 }, 'id');
  const plakat = doc.objects.find((o) => o.primitive === 'plakat');
  assert.ok(plakat && plakat.params.lubang === 0.3);
  const huruf = doc.objects.find((o) => o.primitive === 'teks-3d');
  assert.ok(huruf && huruf.params.teks === 'SARI');
  assert.ok(doc.objects.some((o) => o.primitive === 'torus'));
});

test('misi gelombang 2: enam misi baru dinilai lokal sampai selesai', () => {
  const kasus = [
    ['booth-3-meter', 'booth-pameran', { lebar: 3, mejaDisplay: 3, teksBackdrop: 'KOPI SAYA' }, {}],
    ['meja-belajar-rapi', 'meja-belajar-rak', { rak: 4, buku: 12, lampuBelajar: true }, {}],
    ['karakter-pose-melambai', 'karakter-lowpoly', { tinggi: 1.8, pose: 'melambai', kacamata: true }, {}],
    ['masjid-dua-menara', 'masjid-musala', { menara: 2, tinggiMenara: 5, jendela: 6 }, {}],
    ['panggung-meriah', 'panggung-hajatan', { lebar: 7, kursiTamu: 16, lampuSorot: 4 }, {}],
    ['gantungan-siap-cetak', 'gantungan-kunci', { teksNama: 'SARI', lubang: 0.26 }, { exportedStl: true }],
  ];
  for (const [misiId, templateId, values, ctx] of kasus) {
    const misi = missionById(misiId);
    assert.ok(misi, misiId);
    assert.equal(misi.templateId, templateId);
    const doc = buildTemplateScene(templateId, values, 'id');
    assert.equal(evaluateMission(misi, doc, ctx).complete, true, misiId);
    const awal = buildTemplateScene(templateId, {}, 'id');
    assert.equal(evaluateMission(misi, awal, {}).complete, false, `${misiId} awal belum selesai`);
  }
});

// --- Fase 5: gerak state A→B -------------------------------------------------

test('kurva gerak: linear/ease/spring ujung tepat 0 dan 1, spring overshoot', () => {
  for (const c of ['linear', 'ease', 'spring']) {
    assert.equal(curveValue(c, 0), 0, c);
    assert.equal(curveValue(c, 1), 1, c);
    assert.equal(curveValue(c, -0.5), 0, c);
    assert.equal(curveValue(c, 1.5), 1, c);
  }
  assert.equal(curveValue('linear', 0.3), 0.3);
  assert.ok(curveValue('ease', 0.25) < 0.25 && curveValue('ease', 0.75) > 0.75);
  assert.ok(Math.max(...Array.from({ length: 101 }, (_, i) => curveValue('spring', i / 100))) > 1.02);
});

test('sampleMotion: delay, durasi, loop membungkus, pemicu manual pakai progres', () => {
  const doc = buildTemplateScene('produk-podium', {}, 'id');
  const obj = doc.objects.find((o) => o.visible && o.kind !== 'group');
  const st = makeMotionState(obj, { trigger: 'otomatis', curve: 'linear', duration: 2, delay: 1 });
  st.to = { ...st.from, position: [st.from.position[0], st.from.position[1] + 2, st.from.position[2]] };
  assert.equal(sampleMotion(st, 0.5).position[1], st.from.position[1]);
  assert.ok(Math.abs(sampleMotion(st, 2).position[1] - (st.from.position[1] + 1)) < 1e-9);
  assert.equal(sampleMotion(st, 99).position[1], st.to.position[1]);
  const loop = { ...st, trigger: 'loop', delay: 0 };
  assert.ok(Math.abs(sampleMotion(loop, 2.5).position[1] - (st.from.position[1] + 0.5)) < 1e-9);
  const ketuk = { ...st, trigger: 'ketuk', delay: 0 };
  assert.equal(sampleMotion(ketuk, 99, 0).position[1], st.from.position[1]);
  assert.equal(sampleMotion(ketuk, 0, 1).position[1], st.to.position[1]);
  assert.equal(motionDuration([st, loop]), 3);
  assert.equal(motionDuration([]), 0);
});

test('normalizeMotionStates: proyek lama utuh, nilai asing dijepit/dibuang', () => {
  const doc = buildTemplateScene('warung-kopi', {}, 'id');
  assert.deepEqual(normalizeMotionStates(undefined, doc), []);
  const obj = doc.objects[2];
  const bagus = makeMotionState(obj, {});
  const hasil = normalizeMotionStates([
    bagus,
    { ...bagus, id: 'x1', target: 'tidak-ada' },
    { ...bagus, id: 'x2', trigger: 'ledak', curve: 'zigzag', duration: 999, delay: -3 },
    { rusak: true }, null, 'teks',
    { ...bagus, id: 'x3', target: 'kamera' },
  ], doc);
  assert.equal(hasil.length, 3);
  assert.equal(hasil[1].trigger, 'otomatis');
  assert.equal(hasil[1].curve, 'ease');
  assert.ok(hasil[1].duration <= 30 && hasil[1].delay >= 0);
  assert.equal(hasil[2].target, 'kamera');
  // validateSceneDoc: states sah tinggal, proyek tanpa states tetap sah.
  const lama = validateSceneDoc(structuredClone(doc));
  assert.equal(lama.states, undefined);
  const baru = structuredClone(doc); baru.states = [bagus, { rusak: 1 }];
  assert.equal(validateSceneDoc(baru).states.length, 1);
});

test('preset gerak: turntable/pintu/ledakan/kamera/warung/pose menghasilkan state terlihat', () => {
  assert.ok(MOTION_PRESETS.length >= 6);
  const produk = buildTemplateScene('produk-podium', {}, 'id');
  const sel = produk.objects.find((o) => /Botol|Kemasan|Produk/i.test(o.name)) ?? produk.objects[2];
  const tt = buildMotionPreset('turntable', produk, sel.id, 'id');
  assert.equal(tt.length, 1);
  assert.equal(tt[0].trigger, 'loop');
  assert.equal(tt[0].to.rotation[1] - tt[0].from.rotation[1], 360);

  const rumah = buildTemplateScene('rumah-pekarangan', {}, 'id');
  const pintu = rumah.objects.find((o) => /Pintu|Door/i.test(o.name));
  assert.ok(pintu, 'template rumah punya pintu');
  const dp = buildMotionPreset('pintu', rumah, pintu.id, 'id');
  assert.equal(dp.length, 1);
  assert.ok(Math.abs(dp[0].to.rotation[1] - dp[0].from.rotation[1]) >= 80);
  // Engsel: posisi ikut bergeser (berputar di tepi, bukan di tengah).
  assert.ok(Math.hypot(dp[0].to.position[0] - dp[0].from.position[0],
    dp[0].to.position[2] - dp[0].from.position[2]) > 0.05);

  const ledak = buildMotionPreset('ledakan', produk, null, 'id');
  assert.ok(ledak.length >= 3);
  assert.ok(ledak.every((s) => s.to.position.some((v, i) => Math.abs(v - s.from.position[i]) > 0.01)));

  const cam = { position: [4, 3, 6], target: [0, 0.8, 0] };
  const orbit = buildMotionPreset('kamera-orbit', produk, null, 'id', cam);
  assert.equal(orbit[0].target, 'kamera');
  // Lingkaran penuh: B = A, tetapi tengah jalan kamera di sisi berlawanan
  // (busur, bukan garis lurus menembus model).
  const tengah = sampleMotion(orbit[0], orbit[0].duration / 2);
  assert.ok(Math.hypot(tengah.position[0] - 4, tengah.position[2] - 6) > 4);
  assert.ok(Math.abs(Math.hypot(tengah.position[0], tengah.position[2])
    - Math.hypot(4, 6)) < 0.01);
  const dolly = buildMotionPreset('kamera-dolly', produk, null, 'id', cam);
  const d0 = Math.hypot(4, 2.2, 6);
  const d1 = Math.hypot(dolly[0].to.position[0], dolly[0].to.position[1] - 0.8, dolly[0].to.position[2]);
  assert.ok(d1 < d0 * 0.7);

  const warung = buildTemplateScene('warung-kopi', {}, 'id');
  const wb = buildMotionPreset('warung-buka', warung, null, 'id');
  assert.ok(wb.length >= 1, 'warung buka-tutup menemukan objeknya');

  const karakter = buildTemplateScene('karakter-lowpoly', { pose: 'berdiri' }, 'id');
  const pose = buildMotionPreset('pose-melambai', karakter, null, 'id');
  assert.ok(pose.length >= 1);
  const lengan = karakter.objects.find((o) => /Lengan Kanan/.test(o.name));
  assert.ok(pose.some((s) => s.target === lengan.id
    && Math.abs(s.to.rotation[2] - s.from.rotation[2]) > 30));
  // Tanpa objek cocok: jujur kosong, bukan state hantu.
  assert.deepEqual(buildMotionPreset('pose-melambai', produk, null, 'id'), []);
});

test('onboarding Gerak: animasi kini nyata, bukan janji fase berikutnya', () => {
  const gerak = ONBOARDING_PASSES.find((p) => p.id === 'gerak');
  assert.equal(gerak.tab, 'gerak');
  assert.ok(!/menyusul|belum ada|later phase|no timeline/i.test(gerak.body + gerak.bodyEn));
  assert.ok(/preset|tab Gerak/i.test(gerak.body));
});

// --- Fase 6: analyzer + perbaikan satu ketuk + laporan ekspor -------------
const infoUntuk = (doc, over = {}) => doc.objects.map((o) => ({
  id: o.id, triangles: 12, vertices: 24, meshes: 1, drawCalls: 1,
  textureCount: 0, textureBytes: 0, maxTextureDim: 0, hasNormals: true,
  degenerateTriangles: 0, watertight: 'ya', openEdges: 0,
  bounds: {
    min: [o.position[0] - 0.5, Math.max(0, o.position[1] - 0.5), o.position[2] - 0.5],
    max: [o.position[0] + 0.5, o.position[1] + 0.5, o.position[2] + 0.5],
  },
  ...over,
}));

test('analyzer: scene ringan skor tinggi, vonis ringan HP + siap katalog', () => {
  const doc = makeTemplate('produk');
  doc.tujuan = 'presentasi';
  const r = analyzeScene(doc, infoUntuk(doc), 'id');
  assert.ok(r.score >= 80, `skor ${r.score}`);
  assert.equal(r.grade, 'ringan');
  assert.equal(r.metrics.triangles, 12 * doc.objects.length);
  assert.ok(r.metrics.estGlbBytes > 0);
  const vonis = Object.fromEntries(r.verdicts.map((v) => [v.id, v.ok]));
  assert.equal(vonis['ringan-hp'], true);
  assert.equal(vonis['berat'], false);
  assert.equal(vonis['siap-katalog'], true);
  assert.ok(r.issues.every((i) => i.title && i.titleEn && i.detail && i.detailEn));
});

test('analyzer: model berat + terbuka + nama duplikat terdeteksi dwibahasa', () => {
  const doc = makeTemplate('produk');
  doc.tujuan = 'cetak-3d';
  doc.objects[1].name = doc.objects[0].name;
  const infos = infoUntuk(doc);
  infos[0] = { ...infos[0], triangles: 900000, vertices: 450000, drawCalls: 300,
    textureCount: 4, textureBytes: 96 * 1024 * 1024, maxTextureDim: 8192,
    watertight: 'tidak', openEdges: 42, hasNormals: false, degenerateTriangles: 9000 };
  const r = analyzeScene(doc, infos, 'en');
  assert.ok(r.score < 55, `skor ${r.score}`);
  assert.equal(r.grade, 'berat');
  const vonis = Object.fromEntries(r.verdicts.map((v) => [v.id, v.ok]));
  assert.equal(vonis['berat'], true);
  assert.equal(vonis['ringan-hp'], false);
  assert.equal(vonis['siap-cetak'], false);
  assert.equal(r.metrics.duplicateNames, 1);
  assert.equal(r.metrics.openObjects, 1);
  const fixIds = r.fixes.map((f) => f.id);
  assert.ok(fixIds.includes('nama-duplikat'), fixIds.join(','));
  for (const f of r.fixes) {
    assert.ok(f.before && f.beforeEn && f.after && f.afterEn, f.id);
  }
});

test('analyzer: watertight tidak terukur dinyatakan jujur, bukan dianggap siap cetak', () => {
  const doc = makeTemplate('produk');
  const infos = infoUntuk(doc, { watertight: 'tidak-terukur' });
  const r = analyzeScene(doc, infos, 'id');
  assert.equal(r.metrics.unmeasuredObjects, doc.objects.length);
  assert.equal(r.verdicts.find((v) => v.id === 'siap-cetak').ok, false);
  assert.ok(r.issues.some((i) => /tidak terukur|terlalu besar/i.test(i.detail)));
});

test('perbaikan nama duplikat: unik case-insensitive, hitungan benar', () => {
  const doc = makeTemplate('produk');
  doc.objects[1].name = doc.objects[0].name.toUpperCase();
  doc.objects[2].name = doc.objects[0].name;
  assert.equal(fixDuplicateNames(doc), 2);
  const lower = doc.objects.map((o) => o.name.toLowerCase());
  assert.equal(new Set(lower).size, lower.length);
  assert.equal(fixDuplicateNames(doc), 0);
});

test('perbaikan hapus tak terpakai: tersembunyi, grup kosong, state yatim', () => {
  const doc = makeTemplate('produk');
  doc.objects[0].visible = false;
  const grup = { ...makePrimitive('kubus'), kind: 'group', name: 'Grup Kosong' };
  doc.objects.push(grup);
  doc.states = [
    { id: 's1', name: 'Yatim', target: 'tidak-ada',
      from: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      to: { position: [0, 1, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
      trigger: 'otomatis', curve: 'ease', duration: 1, delay: 0 },
  ];
  const sebelum = unusedData(doc);
  assert.equal(sebelum.hidden, 1);
  assert.equal(sebelum.emptyGroups, 1);
  assert.equal(sebelum.orphanStates, 1);
  const hasil = fixRemoveUnused(doc);
  assert.equal(hasil.hidden + hasil.emptyGroups + hasil.orphanStates, 3);
  assert.equal(unusedData(doc).total, 0);
  assert.ok(doc.objects.every((o) => o.visible));
});

test('normalisasi skala/pivot: raksasa melayang dipusatkan ke lantai, gerak ikut', () => {
  const doc = emptyScene();
  const a = makePrimitive('kubus'); a.position = [100, 60, -80]; a.scale = [40, 40, 40];
  const b = makePrimitive('bola'); b.position = [140, 60, -80]; b.scale = [20, 20, 20];
  doc.objects = [a, b];
  doc.states = [makeMotionState(a, {}, 'id')];
  doc.states[0].to.position = [100, 90, -80];
  const infos = [
    { ...infoUntuk(doc)[0], bounds: { min: [80, 40, -100], max: [120, 80, -60] } },
    { ...infoUntuk(doc)[1], bounds: { min: [130, 50, -90], max: [150, 70, -70] } },
  ];
  const plan = normalizePlan(doc, infos);
  assert.ok(plan && plan.factor < 1);
  assert.ok(plan.sizeBefore[0] > 20 && plan.sizeAfter[0] <= 6.01);
  assert.equal(fixNormalizeScalePivot(doc, infos), true);
  const tengahX = (Math.min(...doc.objects.map((o) => o.position[0]))
    + Math.max(...doc.objects.map((o) => o.position[0]))) / 2;
  assert.ok(Math.abs(tengahX) < 1.6, `tengah ${tengahX}`);
  assert.ok(doc.states[0].to.position[1] < 10, 'state gerak ikut ternormalisasi');
  // Scene yang sudah rapi: tidak ada rencana.
  const rapi = makeTemplate('produk');
  assert.equal(normalizePlan(rapi, infoUntuk(rapi)), null);
});

test('desimasi segitiga: clustering verteks mengurangi padat, deterministik', () => {
  // Grid bola kasar: kubus tersubdivisi 12x12x12 permukaan via grid 3D penuh
  // cukup untuk membuktikan reduksi + indeks sah.
  const N = 14; const pos = []; const idx = [];
  const id = (x, y, z) => (z * (N + 1) + y) * (N + 1) + x;
  for (let z = 0; z <= N; z++) for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) {
    pos.push(x / N, y / N, z / N);
  }
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    // permukaan atas tiap sel saja (lembaran padat) — cukup padat untuk clustering
    idx.push(id(x, y, z), id(x + 1, y, z), id(x, y + 1, z));
    idx.push(id(x + 1, y, z), id(x + 1, y + 1, z), id(x, y + 1, z));
  }
  const hasil = decimateTriangles(new Float32Array(pos), new Uint32Array(idx), 0.5);
  assert.equal(hasil.before, idx.length / 3);
  assert.ok(hasil.after < hasil.before * 0.75, `${hasil.before} -> ${hasil.after}`);
  assert.ok(hasil.after > 0);
  const maks = Math.max(...hasil.index);
  assert.ok(maks < hasil.positions.length / 3);
  const lagi = decimateTriangles(new Float32Array(pos), new Uint32Array(idx), 0.5);
  assert.equal(lagi.after, hasil.after);
  // Kubus 12 segitiga tidak dihancurkan jadi kosong.
  const kubus = decimateTriangles(
    new Float32Array([0,0,0, 1,0,0, 1,1,0, 0,1,0]),
    new Uint32Array([0,1,2, 0,2,3]), 0.5);
  assert.ok(kubus.after >= 1);
});

test('rencana kompres tekstur: hanya blob besar, perkiraan sesudah lebih kecil', () => {
  const doc = makeTemplate('produk');
  assert.equal(textureCompressPlan(doc), null);
  doc.objects[0].material.texture = new Blob([new Uint8Array(2 * 1024 * 1024)]);
  const plan = textureCompressPlan(doc);
  assert.equal(plan.count, 1);
  assert.ok(plan.estAfter < plan.bytesBefore);
  assert.equal(plan.maxDim, 1024);
});

test('laporan ekspor: GLB/STL/WebM/render jujur soal yang hilang ID+EN', () => {
  const doc = makeTemplate('produk');
  doc.tujuan = 'presentasi';
  doc.states = buildMotionPreset('kamera-orbit', doc, null, 'id');
  const infos = infoUntuk(doc);
  const glb = buildExportReport('glb', doc, infos, { bytes: 123456, fileName: 'a.glb' }, 'id');
  assert.ok(glb.lost.some((s) => /kamera/i.test(s)));
  assert.ok(glb.included.some((s) => /geometri/i.test(s)));
  const stl = buildExportReport('stl', doc, infos, { bytes: 840, fileName: 'a.stl' }, 'id');
  assert.ok(stl.lost.some((s) => /warna/i.test(s)));
  assert.ok(stl.included.some((s) => /1 satuan = 1 cm/i.test(s)));
  const webm = buildExportReport('webm', doc, infos, { bytes: 9999, fileName: 'a.webm' }, 'en');
  assert.ok(webm.included.some((s) => /camera/i.test(s)));
  assert.ok(webm.lost.some((s) => /3D|geometry|model/i.test(s)));
  const render = buildExportReport('render-png', doc, infos, { bytes: 555, fileName: 'a.png' }, 'id');
  assert.ok(render.lost.some((s) => /3D|model/i.test(s)));
  const anim = buildExportReport('glb-animasi', doc, infos, { bytes: 777, fileName: 'a.glb' }, 'id');
  assert.ok(anim.lost.some((s) => /kamera/i.test(s)), 'gerak kamera tidak ikut GLB animasi');
  for (const r of [glb, stl, webm, render, anim]) {
    assert.ok(r.title && r.recommendation && r.bytes > 0 && r.fileName);
  }
});

test('rekomendasi format per tujuan aktif', () => {
  const doc = makeTemplate('produk');
  assert.equal(recommendedFormats('cetak-3d', doc)[0].kind, 'stl');
  assert.equal(recommendedFormats('presentasi', doc)[0].kind, 'paket-presentasi');
  assert.equal(recommendedFormats('ruang-rumah', doc)[0].kind, 'render-png');
  doc.states = buildMotionPreset('turntable', doc, doc.objects[2].id, 'id');
  assert.equal(recommendedFormats('karakter', doc)[0].kind, 'glb-animasi');
  for (const rec of recommendedFormats('produk-umkm', doc)) {
    assert.ok(rec.label && rec.labelEn && rec.reason && rec.reasonEn);
  }
});

test('formatBytes dwibahasa', () => {
  assert.match(formatBytes(512, 'id'), /512 B/);
  assert.match(formatBytes(1536, 'id'), /1,5 KB/);
  assert.match(formatBytes(1536, 'en'), /1\.5 KB/);
  assert.match(formatBytes(5 * 1024 * 1024, 'en'), /5\.0 MB/);
});

// --- Fase 7 Advanced: presentasi hotspot/poster/paket + varian katalog ---

test('hotspot: buat, normalisasi yatim/rusak, batas jumlah, serializable', () => {
  const doc = makeTemplate('produk');
  const target = doc.objects[2];
  const hs = makeHotspot(target, 'harga', [0.1, 0.5, 0.2], 'id');
  assert.equal(hs.objectId, target.id);
  assert.equal(hs.kind, 'harga');
  assert.ok(hs.title.includes(target.name));
  assert.ok(hs.titleEn.length > 0);
  doc.hotspots = [hs,
    { id: 'x', objectId: 'hilang', kind: 'bahan', local: [0, 0, 0], title: 'Yatim' },
    { id: 'y', objectId: target.id, kind: 'aneh', local: [0, 0], title: 'Rusak' },
    null, 'sampah'];
  const bersih = normalizeHotspots(doc.hotspots, doc);
  assert.equal(bersih.length, 1);
  assert.equal(bersih[0].id, hs.id);
  // Judul/isi dwibahasa dijepit panjangnya, titik lokal dijepit.
  const panjang = normalizeHotspots([{
    id: 'z', objectId: target.id, kind: 'perakitan', local: [999, -999, 0],
    title: 'A'.repeat(200), titleEn: 'B'.repeat(200),
    body: 'C'.repeat(600), bodyEn: 'D'.repeat(600),
  }], doc);
  assert.equal(panjang[0].title.length, 80);
  assert.equal(panjang[0].body.length, 400);
  assert.deepEqual(panjang[0].local, [50, -50, 0]);
  // Batas MAX_HOTSPOTS.
  const banyak = Array.from({ length: MAX_HOTSPOTS + 5 }, (_, i) => ({
    id: `h${i}`, objectId: target.id, kind: 'bahan', local: [0, 0, 0], title: `H${i}`,
  }));
  assert.equal(normalizeHotspots(banyak, doc).length, MAX_HOTSPOTS);
  // validateSceneDoc membersihkan hotspot yatim, proyek lama tetap sah.
  doc.hotspots = bersih;
  const sah = validateSceneDoc(structuredClone(doc));
  assert.equal(sah.hotspots.length, 1);
  const lama = makeTemplate('produk');
  assert.equal(validateSceneDoc(structuredClone(lama)).hotspots, undefined);
  for (const k of HOTSPOT_KINDS) assert.ok(k.label && k.labelEn && k.icon);
});

test('hotspot dimensi: teks otomatis dari bounds objek ID+EN', () => {
  const bounds = { min: [0, 0, 0], max: [1.2, 0.85, 0.6] };
  assert.match(hotspotDimensionText(bounds, 'id'), /1,20 × 0,85 × 0,60/);
  assert.match(hotspotDimensionText(bounds, 'en'), /1\.20 × 0\.85 × 0\.60/);
  assert.match(hotspotDimensionText(null, 'id'), /tidak terukur/i);
  assert.match(hotspotDimensionText(null, 'en'), /not measurable/i);
  // hotspotDisplayBody: dimensi dihitung, jenis lain memakai isi tersimpan.
  const doc = makeTemplate('produk');
  const o = doc.objects[2];
  const dim = makeHotspot(o, 'dimensi', [0, 0, 0], 'id');
  assert.match(hotspotDisplayBody(dim, bounds, 'id'), /1,20/);
  const harga = { ...makeHotspot(o, 'harga', [0, 0, 0], 'id'), body: 'Rp25.000', bodyEn: 'IDR 25,000' };
  assert.equal(hotspotDisplayBody(harga, bounds, 'id'), 'Rp25.000');
  assert.equal(hotspotDisplayBody(harga, bounds, 'en'), 'IDR 25,000');
  // EN kosong jatuh ke ID (tidak blank).
  assert.equal(hotspotDisplayBody({ ...harga, bodyEn: '' }, bounds, 'en'), 'Rp25.000');
});

test('varian katalog: tangkap tampilan, beralih satu ketuk, serializable', () => {
  const doc = makeTemplate('produk');
  applyStylePreset(doc, 'katalog-putih');
  doc.objects[2].material.color = '#ff0000';
  const v1 = captureVariant(doc, 'Merah Katalog');
  assert.equal(v1.name, 'Merah Katalog');
  assert.equal(v1.materials[doc.objects[2].id].color, '#ff0000');
  assert.equal(v1.style, 'katalog-putih');
  // Ubah tampilan lalu tangkap varian kedua.
  applyStylePreset(doc, 'produk-premium');
  doc.objects[2].material.color = '#0000ff';
  doc.objects[2].material.roughness = 0.1;
  const v2 = captureVariant(doc, 'Biru Premium');
  doc.variants = [v1, v2];
  // Beralih ke v1: bahan + environment/style/latar kembali.
  assert.equal(applyVariant(doc, v1.id), true);
  assert.equal(doc.objects[2].material.color, '#ff0000');
  assert.equal(doc.style, 'katalog-putih');
  assert.equal(doc.background, '#f4f6f8');
  assert.equal(doc.activeVariantId, v1.id);
  assert.equal(applyVariant(doc, v2.id), true);
  assert.equal(doc.objects[2].material.color, '#0000ff');
  assert.equal(doc.objects[2].material.roughness, 0.1);
  assert.equal(doc.style, 'produk-premium');
  assert.equal(applyVariant(doc, 'tidak-ada'), false);
  // Tekstur lokal tidak ikut varian dan tidak terhapus saat beralih.
  const blob = new Blob(['x']);
  doc.objects[2].material.texture = blob;
  applyVariant(doc, v1.id);
  assert.equal(doc.objects[2].material.texture, blob);
  assert.ok(!JSON.stringify(v1).includes('texture'));
  // Normalisasi: varian rusak dibuang, bahan yatim dibuang, batas jumlah.
  const kotor = normalizeVariants([
    v1, null, { id: 'rusak' },
    { ...v2, materials: { hilang: { color: '#123456' }, [doc.objects[2].id]: { color: 'bukan-warna', roughness: 9 } } },
  ], doc);
  assert.equal(kotor.length, 2);
  assert.ok(!('hilang' in kotor[1].materials));
  assert.equal(kotor[1].materials[doc.objects[2].id].roughness, 1);
  assert.match(kotor[1].materials[doc.objects[2].id].color, /^#[0-9a-f]{6}$/i);
  const banyak = Array.from({ length: MAX_VARIANTS + 3 }, (_, i) => captureVariant(doc, `V${i}`));
  assert.equal(normalizeVariants(banyak, doc).length, MAX_VARIANTS);
  // validateSceneDoc: varian sah tinggal, activeVariantId asing dibersihkan.
  doc.variants = [v1, v2];
  doc.activeVariantId = 'asing';
  const sah = validateSceneDoc(structuredClone(doc));
  assert.equal(sah.variants.length, 2);
  assert.equal(sah.activeVariantId, null);
});

test('paket presentasi: HTML mandiri tanpa aset eksternal, GLB+poster+hotspot tertanam', () => {
  const html = buildPresentationPackage({
    title: 'Warung <Kopi> & "Sore"',
    locale: 'id',
    posterDataUri: 'data:image/jpeg;base64,QUJD',
    glbBase64: 'R0xURg==',
    glbFileName: 'warung.glb',
    hotspots: [
      { n: 1, kindLabel: 'Harga', title: 'Kopi <b>susu</b>', body: 'Rp15.000', xPct: 42.5, yPct: 30 },
      { n: 2, kindLabel: 'Dimensi', title: 'Meja', body: '1,20 × 0,85 × 0,60 satuan', xPct: 120, yPct: -5 },
    ],
    variants: [{ name: 'Merah' }, { name: 'Biru' }],
    activeVariantName: 'Merah',
    data: { hotspots: [{ title: '</script><script>alert(1)</script>' }], variants: [] },
  });
  assert.match(html, /^<!DOCTYPE html>/);
  assert.ok(html.includes('data:image/jpeg;base64,QUJD'));
  assert.ok(html.includes('R0xURg=='));
  assert.ok(html.includes('warung.glb'));
  // Tanpa aset eksternal: tidak ada http(s) src/href, tidak ada CDN.
  assert.ok(!/(src|href)\s*=\s*"https?:/i.test(html), 'aset eksternal ditemukan');
  assert.ok(!/url\(\s*https?:/i.test(html));
  // Escape: judul & hotspot tidak menyuntik markup, JSON tidak menutup script.
  assert.ok(!html.includes('<Kopi>'));
  assert.ok(!html.includes('<b>susu</b>'));
  assert.ok(!html.includes('</script><script>alert(1)'));
  // Posisi hotspot dijepit 0..100.
  assert.ok(html.includes('left:100%') || html.includes('"xPct":100'));
  assert.ok(html.includes('Merah') && html.includes('Biru'));
  // Perkiraan ukuran paket dari byte GLB+poster (base64 +1/3).
  const est = presentationPackageEstimate(3000, 1500);
  assert.ok(est > 6000 && est < 12000, `est ${est}`);
  const en = buildPresentationPackage({
    title: 'Stall', locale: 'en', posterDataUri: 'data:image/jpeg;base64,QQ==',
    glbBase64: 'QQ==', glbFileName: 'stall.glb', hotspots: [], variants: [],
    activeVariantName: null, data: {},
  });
  assert.match(en, /Download GLB/);
  assert.match(html, /Unduh model GLB/);
});

test('checklist AR-ready jujur per platform dari analyzer', () => {
  const doc = makeTemplate('produk');
  const ringan = arChecklist(doc, infoUntuk(doc), 'id');
  const ids = ringan.map((p) => p.id);
  assert.deepEqual(ids, ['android-scene-viewer', 'ios-quick-look', 'webxr', 'katalog-web']);
  for (const p of ringan) {
    assert.ok(p.label && p.labelEn && p.items.length >= 2);
    for (const item of p.items) {
      assert.ok(['ok', 'perhatian', 'belum'].includes(item.status));
      assert.ok(item.text && item.textEn);
    }
  }
  // iOS Quick Look: jujur belum — studio tidak mengekspor USDZ.
  const ios = ringan.find((p) => p.id === 'ios-quick-look');
  assert.ok(ios.items.some((i) => i.status === 'belum' && /USDZ/.test(i.text)));
  assert.ok(!/siap Quick Look|Quick Look ready/i.test(JSON.stringify(ringan)));
  // Model berat: segitiga raksasa jadi perhatian/belum di Android.
  const berat = arChecklist(doc, infoUntuk(doc, { triangles: 900000 }), 'id');
  const android = berat.find((p) => p.id === 'android-scene-viewer');
  assert.ok(android.items.some((i) => i.status !== 'ok' && /segitiga/i.test(i.text)));
  const en = arChecklist(doc, infoUntuk(doc), 'en');
  assert.ok(en[0].items[0].textEn.length > 0);
});

test('laporan ekspor paket presentasi + poster jujur', () => {
  const doc = makeTemplate('produk');
  doc.tujuan = 'presentasi';
  doc.hotspots = [makeHotspot(doc.objects[2], 'harga', [0, 0, 0], 'id')];
  doc.variants = [captureVariant(doc, 'Merah')];
  const infos = infoUntuk(doc);
  const paket = buildExportReport('paket-presentasi', doc, infos,
    { bytes: 123456, fileName: 'warung-presentasi.html' }, 'id');
  assert.ok(paket.included.some((s) => /hotspot/i.test(s)));
  assert.ok(paket.included.some((s) => /GLB/i.test(s)));
  assert.ok(paket.lost.some((s) => /varian aktif|active variant/i.test(s)));
  const poster = buildExportReport('poster', doc, infos,
    { bytes: 54321, fileName: 'warung-poster.jpg' }, 'en');
  assert.ok(poster.lost.some((s) => /3D|model/i.test(s)));
  assert.equal(recommendedFormats('presentasi', doc)[0].kind, 'paket-presentasi');
});

// --- Fase 8: splat Gaussian (Spark) ---
test('splatFormatOf: hanya format nyata Spark', () => {
  for (const f of ['a.ply','a.SPZ','a.splat','a.ksplat','a.sog']) assert.ok(splatFormatOf(f), f);
  for (const f of ['a.glb','a.rad','a','a.ply.gz']) assert.equal(splatFormatOf(f), null, f);
  assert.ok(MAX_SPLAT_BYTES > WARN_SPLAT_BYTES);
});
test('makeSplatObject + validateSceneDoc roundtrip Blob', () => {
  const doc = emptyScene();
  const o = makeSplatObject('ruang.ksplat', 'ksplat', new Blob([new Uint8Array(64)]));
  doc.objects.push(o);
  const back = validateSceneDoc(structuredClone(doc));
  assert.equal(splatObjects(back).length, 1);
  assert.equal(back.objects[0].splat.bytes, 64);
  assert.equal(back.objects[0].splat.opacity, 1);
});
test('validateSceneDoc menolak splat tanpa Blob / format asing', () => {
  const doc = emptyScene();
  const o = makeSplatObject('x.spz', 'spz', new Blob(['abc']));
  o.splat.blob = null; doc.objects.push(o);
  assert.throws(() => validateSceneDoc(doc), /kehilangan data berkas/);
});
test('splatExportNote + laporan ekspor jujur GLB vs render', () => {
  const doc = emptyScene();
  doc.objects.push(makeSplatObject('x.sog', 'sog', new Blob(['abc'])));
  assert.match(splatExportNote(doc), /TIDAK ikut GLB/);
  assert.match(splatExportNote(doc, 'en'), /NOT included in GLB/);
  const glb = buildExportReport('glb', doc, [], { bytes: 10, fileName: 'a.glb' });
  assert.ok(glb.lost.some((l) => /splat/.test(l)));
  const png = buildExportReport('render-png', doc, [], { bytes: 10, fileName: 'a.png' });
  assert.ok(png.included.some((l) => /splat/.test(l)));
  const health = analyzeScene(doc, []);
  assert.ok(!health.issues.some((i) => i.id === 'kosong'), 'splat saja bukan scene kosong');
  assert.equal(health.metrics.visibleObjects, 0, 'splat bukan objek mesh');
});

// --- Fase 9: sculpt ringan + paint vertex (logika murni) ---
function gridMesh(n = 11, spacing = 0.1) {
  const positions = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    positions.push((x - (n - 1) / 2) * spacing, (y - (n - 1) / 2) * spacing, 0);
  }
  const index = [];
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const a = y * n + x; const b = a + 1; const c = a + n; const d = c + 1;
    index.push(a, b, c, b, d, c);
  }
  return {
    positions: new Float32Array(positions),
    index: new Uint32Array(index),
    colors: new Float32Array(n * n * 3).fill(1),
    rough: null, metal: null, mask: null,
  };
}
const centerVert = (mesh) => {
  let best = 0; let bd = Infinity;
  for (let v = 0; v < mesh.positions.length / 3; v++) {
    const d = mesh.positions[v * 3] ** 2 + mesh.positions[v * 3 + 1] ** 2;
    if (d < bd) { bd = d; best = v; }
  }
  return best;
};

test('Fase9 registry: brush/paint/remesh berlabel ID+EN, palet hex', () => {
  assert.deepEqual(SCULPT_BRUSHES.map((b) => b.id),
    ['kembungkan', 'haluskan', 'ratakan', 'cubit', 'tarik']);
  assert.deepEqual(PAINT_TOOLS.map((t) => t.id),
    ['warna', 'kasar', 'logam', 'hapus-cat', 'masker']);
  for (const b of [...SCULPT_BRUSHES, ...PAINT_TOOLS, ...REMESH_TARGETS]) {
    assert.ok(b.label && b.labelEn && b.desc && b.descEn, b.id);
  }
  assert.ok(REMESH_TARGETS.every((t) => t.triangles <= MAX_SCULPT_TRIANGLES));
  assert.ok(PAINT_PALETTE.length >= 8
    && PAINT_PALETTE.every((c) => /^#[0-9a-f]{6}$/i.test(c)));
});

test('Fase9 weldMesh: non-indexed dilas, warna ikut', () => {
  const pos = new Float32Array([0,0,0, 1,0,0, 0,1,0, 1,0,0, 1,1,0, 0,1,0]);
  const col = new Float32Array(18).fill(0.5);
  const m = weldMesh(pos, null, col);
  assert.equal(m.positions.length / 3, 4);
  assert.equal(m.index.length, 6);
  assert.equal(m.colors.length, 12);
});

test('Fase9 kembungkan: pusat naik sepanjang normal, tepi jauh diam', () => {
  const mesh = gridMesh();
  const adj = meshAdjacency(mesh.index, 121);
  const c = centerVert(mesh);
  const affected = applySculptDab(mesh, adj, {
    brush: 'kembungkan', center: [0, 0, 0], normal: [0, 0, 1],
    radius: 0.25, strength: 0.1,
  });
  assert.ok(affected > 10);
  assert.ok(mesh.positions[c * 3 + 2] > 0.09, 'pusat hampir strength penuh');
  assert.equal(mesh.positions[2], 0, 'sudut di luar radius tidak bergerak');
});

test('Fase9 haluskan menurunkan spike, ratakan menuju bidang, cubit menarik ke pusat', () => {
  const spike = gridMesh();
  const c = centerVert(spike);
  spike.positions[c * 3 + 2] = 1;
  applySculptDab(spike, meshAdjacency(spike.index, 121), {
    brush: 'haluskan', center: [0, 0, 1], normal: [0, 0, 1], radius: 0.3, strength: 0.8,
  });
  assert.ok(spike.positions[c * 3 + 2] < 0.6, `spike turun: ${spike.positions[c * 3 + 2]}`);

  const bumpy = gridMesh();
  for (let v = 0; v < 121; v++) bumpy.positions[v * 3 + 2] = bumpy.positions[v * 3] ** 2;
  applySculptDab(bumpy, meshAdjacency(bumpy.index, 121), {
    brush: 'ratakan', center: [0, 0, 0], normal: [0, 0, 1], radius: 0.4, strength: 1,
  });
  const near = 5 * 11 + 8; // x=0,3 -> z awal 0,09
  assert.ok(Math.abs(bumpy.positions[near * 3 + 2]) < 0.09, 'mendekati bidang z=0');

  const pinch = gridMesh();
  const before = Math.hypot(pinch.positions[near * 3], pinch.positions[near * 3 + 1]);
  applySculptDab(pinch, meshAdjacency(pinch.index, 121), {
    brush: 'cubit', center: [0, 0, 0], normal: [0, 0, 1], radius: 0.4, strength: 0.5,
  });
  const after = Math.hypot(pinch.positions[near * 3], pinch.positions[near * 3 + 1]);
  assert.ok(after < before, 'cubit mendekatkan ke pusat kuas');
});

test('Fase9 tarik mengikuti vektor seret, masker penuh memblokir', () => {
  const mesh = gridMesh();
  const c = centerVert(mesh);
  applySculptDab(mesh, meshAdjacency(mesh.index, 121), {
    brush: 'tarik', center: [0, 0, 0], normal: [0, 0, 1],
    radius: 0.25, strength: 1, drag: [0.2, 0, 0.1],
  });
  assert.ok(mesh.positions[c * 3] > 0.15 && mesh.positions[c * 3 + 2] > 0.07);

  const masked = gridMesh();
  masked.mask = new Float32Array(121).fill(1);
  applySculptDab(masked, meshAdjacency(masked.index, 121), {
    brush: 'kembungkan', center: [0, 0, 0], normal: [0, 0, 1], radius: 0.3, strength: 0.2,
  });
  assert.ok([...masked.positions].every((v, i) => i % 3 !== 2 || v === 0),
    'masker 1 = tidak ada deformasi');
});

test('Fase9 paint: warna/kasar/logam tercampur falloff, hapus-cat memulihkan, masker terlukis', () => {
  const mesh = gridMesh();
  const c = centerVert(mesh);
  const n = applyPaintDab(mesh, {
    tool: 'warna', center: [0, 0, 0], radius: 0.25, strength: 1, color: [1, 0, 0],
  });
  assert.ok(n > 10);
  assert.ok(mesh.colors[c * 3] > 0.99 && mesh.colors[c * 3 + 1] < 0.05, 'pusat merah');
  assert.equal(mesh.colors[1], 1, 'sudut jauh tetap putih');

  applyPaintDab(mesh, {
    tool: 'kasar', center: [0, 0, 0], radius: 0.25, strength: 1, value: 0.1,
    defaults: { rough: 0.45, metal: 0.05 },
  });
  applyPaintDab(mesh, {
    tool: 'logam', center: [0, 0, 0], radius: 0.25, strength: 1, value: 0.95,
    defaults: { rough: 0.45, metal: 0.05 },
  });
  assert.ok(Math.abs(mesh.rough[c] - 0.1) < 0.05 && mesh.metal[c] > 0.9);
  assert.ok(Math.abs(mesh.rough[0] - 0.45) < 1e-6, 'di luar kuas = default bahan');

  applyPaintDab(mesh, {
    tool: 'hapus-cat', center: [0, 0, 0], radius: 0.25, strength: 1,
    defaults: { rough: 0.45, metal: 0.05 },
  });
  assert.ok(mesh.colors[c * 3 + 1] > 0.95 && Math.abs(mesh.rough[c] - 0.45) < 0.05,
    'hapus-cat kembali putih + default');

  applyPaintDab(mesh, {
    tool: 'masker', center: [0, 0, 0], radius: 0.25, strength: 1,
  });
  assert.ok(mesh.mask[c] > 0.95 && mesh.mask[0] === 0);
});

test('Fase9 normal parsial sama dengan normal penuh sesudah dab', () => {
  const mesh = gridMesh(21, 0.05);
  const verts = mesh.positions.length / 3;
  const adj = meshAdjacency(mesh.index, verts);
  const normals = computeMeshNormals(mesh.positions, mesh.index);
  const affected = [];
  applySculptDab(mesh, adj, {
    brush: 'kembungkan', center: [0, 0, 0], normal: [0, 0, 1],
    radius: 0.2, strength: 0.15, collect: affected,
  });
  partialMeshNormals(mesh.positions, mesh.index, adj.vertTris, affected, normals);
  const full = computeMeshNormals(mesh.positions, mesh.index);
  for (let i = 0; i < normals.length; i++) {
    assert.ok(Math.abs(normals[i] - full[i]) < 1e-5, `normal[${i}]`);
  }
});

test('Fase9 subdivide: segitiga x4, warna titik tengah rata-rata', () => {
  const mesh = gridMesh(3, 1);
  mesh.colors.fill(0);
  mesh.colors[0] = 1; // sudut (0,0) merah
  const out = subdivideMesh(mesh);
  assert.equal(out.index.length / 3, (mesh.index.length / 3) * 4);
  assert.equal(out.colors.length, out.positions.length);
  assert.ok([...out.colors].some((v) => Math.abs(v - 0.5) < 1e-6), 'ada interpolasi 0,5');
});

test('Fase9 remeshMesh: turun mendekati target, naik via subdivisi, warna selamat', () => {
  const big = gridMesh(61, 0.02); // 7200 tri
  const down = remeshMesh(big, 1500);
  assert.equal(down.before, 7200);
  assert.ok(down.after < 3200 && down.after > 300, `turun ke ${down.after}`);
  assert.equal(down.mesh.colors.length, down.mesh.positions.length);

  const small = gridMesh(11, 0.1); // 200 tri
  const up = remeshMesh(small, 3000);
  assert.ok(up.after >= 800 && up.after <= MAX_SCULPT_TRIANGLES, `naik ke ${up.after}`);

  const same = remeshMesh(gridMesh(21, 0.05), 800);
  assert.ok(same.after > 0);
});

test('Fase9 kelayakan sculpt + validasi objek mesh di dokumen', () => {
  const prim = makePrimitive('bola', 0);
  assert.equal(sculptEligibility(prim).ok, true);
  assert.equal(sculptEligibility(prim).converts, true);
  const grup = { ...makePrimitive('kubus', 0), kind: 'group' };
  assert.equal(sculptEligibility(grup).ok, false);
  assert.match(sculptEligibility(grup, 'en').reason, /group/i);
  const splat = makeSplatObject('x.spz', 'spz', new Blob(['abc']));
  assert.equal(sculptEligibility(splat).ok, false);
  const terkunci = { ...makePrimitive('bola', 0), locked: true };
  assert.equal(sculptEligibility(terkunci).ok, false);

  const doc = emptyScene();
  doc.objects.push({
    ...makePrimitive('bola', 0), kind: 'mesh', primitive: undefined,
    glb: new ArrayBuffer(16),
    sculpt: { triangles: 1200, painted: true,
      rough: new Float32Array([0.2, 2, -1]), metal: new Float32Array([0.9]) },
  });
  const back = validateSceneDoc(structuredClone(doc));
  assert.equal(back.objects[0].kind, 'mesh');
  assert.ok(Math.abs(back.objects[0].sculpt.rough[0] - 0.2) < 1e-6
    && back.objects[0].sculpt.rough[1] === 1 && back.objects[0].sculpt.rough[2] === 0, 'dijepit 0..1');
  const rusak = structuredClone(doc);
  delete rusak.objects[0].glb;
  assert.throws(() => validateSceneDoc(rusak), /kehilangan data model/);
  assert.equal(normalizeSculptDoc({ triangles: 'x' }), undefined);
  assert.match(sculptExportNote(doc), /tidak ikut GLB/);
  assert.match(sculptExportNote(doc, 'en'), /not included in the GLB/);
  assert.equal(sculptExportNote(emptyScene()), null);
});

// --- Fase 10: timeline thumb-first di atas state Fase 5 ----------------------
import {
  timelineTracks, timelineSpan, timelineTicks, dragKeyframe,
  scrubTimeAt, makeCameraKeyframe, retargetCameraKeyframe,
} from '../src/lib/studio-3d.ts';

test('timeline: track per target, kamera di atas, keyframe urut waktu', () => {
  const doc = emptyScene();
  const a = makePrimitive('kubus', 0); a.name = 'Meja';
  const b = makePrimitive('bola', 1); b.name = 'Lampu';
  doc.objects.push(a, b);
  const s1 = makeMotionState(a, { name: 'Meja naik', delay: 1, duration: 2 });
  const s2 = makeMotionState(a, { name: 'Meja putar', delay: 0, duration: 1 });
  const s3 = makeMotionState(b, { name: 'Lampu turun', delay: 0.5, duration: 1.5 });
  const cam = makeCameraKeyframe({ position: [4, 3, 6], target: [0, 1, 0] });
  const tracks = timelineTracks([s1, s3, cam, s2], doc);
  assert.equal(tracks.length, 3);
  assert.equal(tracks[0].target, 'kamera');
  assert.equal(tracks[0].label, 'Kamera');
  const meja = tracks.find((t) => t.target === a.id);
  assert.equal(meja.label, 'Meja');
  assert.deepEqual(meja.keyframes.map((k) => k.name), ['Meja putar', 'Meja naik']);
  assert.equal(meja.keyframes[1].start, 1);
  assert.equal(meja.keyframes[1].end, 3);
  // Target hilang: label jujur dari nama state, tidak meledak.
  const yatim = { ...s3, target: 'hilang' };
  assert.equal(timelineTracks([yatim], doc)[0].label, 'Lampu turun');
  assert.deepEqual(timelineTracks([], doc), []);
});

test('timeline: rentang + tanda detik + scrub terjepit', () => {
  assert.equal(timelineSpan([]), 4);
  const doc = emptyScene();
  const a = makePrimitive('kubus', 0); doc.objects.push(a);
  const s = makeMotionState(a, { delay: 1, duration: 2 }); // selesai 3 dtk
  assert.ok(timelineSpan([s]) >= 3.6 && timelineSpan([s]) <= 4.5, 'ruang geser di kanan');
  const panjang = makeMotionState(a, { delay: 10, duration: 30 });
  assert.equal(timelineSpan([panjang]), 40);
  assert.deepEqual(timelineTicks(4), [0, 1, 2, 3, 4]);
  assert.deepEqual(timelineTicks(12), [0, 2, 4, 6, 8, 10, 12]);
  assert.deepEqual(timelineTicks(40), [0, 5, 10, 15, 20, 25, 30, 35, 40]);
  assert.equal(scrubTimeAt(0.5, 8), 4);
  assert.equal(scrubTimeAt(-1, 8), 0);
  assert.equal(scrubTimeAt(2, 8), 8);
});

test('timeline: geser keyframe mengubah delay, ujung mengubah durasi, snap 0,1', () => {
  const doc = emptyScene();
  const a = makePrimitive('kubus', 0); doc.objects.push(a);
  const s = makeMotionState(a, { delay: 1, duration: 2 });
  const geser = dragKeyframe(s, 'geser', 0.74);
  assert.equal(geser.delay, 1.7);
  assert.equal(geser.duration, 2);
  assert.equal(s.delay, 1, 'asli tidak berubah');
  assert.equal(dragKeyframe(s, 'geser', -5).delay, 0);
  assert.equal(dragKeyframe(s, 'geser', 99).delay, 10);
  const dur = dragKeyframe(s, 'durasi', 1.26);
  assert.equal(dur.duration, 3.3);
  assert.equal(dur.delay, 1);
  assert.equal(dragKeyframe(s, 'durasi', -99).duration, 0.1);
  assert.equal(dragKeyframe(s, 'durasi', 99).duration, 30);
});

test('timeline: keyframe kamera dari framing kini + tangkap ulang A/B', () => {
  const cam = makeCameraKeyframe({ position: [4, 3, 6], target: [0, 1, 0] }, { delay: 0.5 });
  assert.equal(cam.target, 'kamera');
  assert.deepEqual(cam.from.position, [4, 3, 6]);
  assert.deepEqual(cam.to.position, [4, 3, 6]);
  assert.deepEqual(cam.from.rotation, [0, 1, 0]);
  assert.equal(cam.delay, 0.5);
  assert.match(cam.name, /kamera/i);
  const camEn = makeCameraKeyframe({ position: [1, 2, 3], target: [0, 0, 0] }, {}, 'en');
  assert.match(camEn.name, /Camera/);
  const b = retargetCameraKeyframe(cam, { position: [-4, 2, 6], target: [0, 0.5, 0] }, 'to');
  assert.deepEqual(b.to.position, [-4, 2, 6]);
  assert.deepEqual(b.from.position, [4, 3, 6]);
  assert.equal(cam.to.position[0], 4, 'asli tidak berubah');
  // Lolos normalisasi proyek lama/baru.
  const doc = emptyScene();
  doc.objects.push(makePrimitive('kubus', 0));
  assert.equal(normalizeMotionStates([b], doc).length, 1);
});
