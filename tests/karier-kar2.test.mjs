// Tes Node Sprint KAR-2: pas-foto (dimensi 300dpi, lembar cetak,
// flood-fill latar) + preset portal kompres-target-kb + registry
// 2 tool (keywords=tags, FAQ, gradien/glyph ter-audit).
// Jalankan: node --test tests/karier-kar2.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PAS_FOTO_SIZES, SHEET_PAPERS, pasFotoPx, sheetLayout,
  floodFillBackground, applyBackground, hexToRgb,
} from '../src/lib/karier-pipeline/pas-foto.ts';
import { PORTAL_PRESETS, applyPreset, windowState } from '../src/lib/karier-pipeline/portal-presets.ts';
import { encodeToWindow } from '../src/lib/karier-pipeline/target-kb.ts';
import { TOOL_GRADIENTS, CATEGORY_GRADIENTS } from '../src/lib/categories.ts';
import { GLYPHS } from '../src/lib/glyphs.ts';
import { searchTerms } from '../src/lib/search-terms.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const size = (id) => PAS_FOTO_SIZES.find((s) => s.id === id);
const paper = (id) => SHEET_PAPERS.find((p) => p.id === id);

test('pas-foto: dimensi piksel 300 dpi persis (3x4 = 354x472)', () => {
  assert.deepEqual(pasFotoPx(size('3x4')), { w: 354, h: 472 });
  assert.deepEqual(pasFotoPx(size('2x3')), { w: 236, h: 354 });
  assert.deepEqual(pasFotoPx(size('4x6')), { w: 472, h: 709 });
});

test('pas-foto: lembar 4R memuat 8 salinan 3x4 (lanskap, contoh spec 6 di potret), A4 lebih banyak, sel di dalam kertas', () => {
  const l4 = sheetLayout(size('3x4'), paper('4r'));
  assert.equal(l4.count, 8); // orientasi kertas dipilih yang memuat terbanyak
  const la = sheetLayout(size('3x4'), paper('a4'));
  assert.ok(la.count > l4.count, `A4=${la.count}`);
  for (const cell of la.cells) {
    assert.ok(cell.xCm >= 0 && cell.xCm + 3 <= 21.01, `x=${cell.xCm}`);
    assert.ok(cell.yCm >= 0 && cell.yCm + 4 <= 29.71, `y=${cell.yCm}`);
  }
  assert.ok(sheetLayout(size('2x3'), paper('4r')).count >= 8);
  assert.ok(sheetLayout(size('4x6'), paper('4r')).count >= 2);
});

function fixture(w, h, bg, fg) {
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const inside = x > w * 0.3 && x < w * 0.7 && y > h * 0.25 && y < h * 0.9;
    const c = inside ? fg : bg;
    rgba[i] = c[0]; rgba[i + 1] = c[1]; rgba[i + 2] = c[2]; rgba[i + 3] = 255;
  }
  return rgba;
}

test('pas-foto: flood-fill mengganti latar polos, subjek utuh', () => {
  const rgba = fixture(60, 80, [240, 240, 235], [120, 70, 40]);
  const r = floodFillBackground(rgba, 60, 80, 40);
  assert.equal(r.busy, false);
  assert.ok(r.coverage > 0.5 && r.coverage < 0.9, `coverage=${r.coverage}`);
  applyBackground(rgba, r.mask, hexToRgb('#db0f0f'));
  assert.deepEqual([rgba[0], rgba[1], rgba[2]], [0xdb, 0x0f, 0x0f]); // sudut = merah
  const c = (40 * 60 + 30) * 4;
  assert.deepEqual([rgba[c], rgba[c + 1], rgba[c + 2]], [120, 70, 40]); // tengah subjek utuh
});

test('pas-foto: latar ramai / toleransi menelan subjek ditandai busy', () => {
  // Subjek sewarna latar: mask menelan hampir semua -> busy.
  const same = fixture(40, 40, [200, 200, 200], [205, 205, 205]);
  assert.equal(floodFillBackground(same, 40, 40, 40).busy, true);
  // Toleransi 0 pada latar bergradasi: hampir tak ada yang termask.
  const grad = new Uint8ClampedArray(40 * 40 * 4);
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const i = (y * 40 + x) * 4;
    grad[i] = x * 6; grad[i + 1] = y * 6; grad[i + 2] = 128; grad[i + 3] = 255;
  }
  assert.equal(floodFillBackground(grad, 40, 40, 0).busy, true);
});

test('kompres: preset SSCASN 80-200 bertanggal, preset tidak mengunci edit manual', () => {
  const sscasn = PORTAL_PRESETS.find((p) => p.id === 'sscasn');
  assert.deepEqual([sscasn.minKb, sscasn.maxKb], [80, 200]);
  assert.match(sscasn.note, /cocokkan pengumuman resmi/);
  const v = applyPreset(sscasn);
  v.minKb = 100; v.maxKb = 300; // edit manual bebas
  assert.deepEqual([sscasn.minKb, sscasn.maxKb], [80, 200]); // preset tak berubah
  for (const p of PORTAL_PRESETS) assert.ok(p.note.length > 20, p.id);
});

test('kompres: keadaan meter jendela in/near/out', () => {
  assert.equal(windowState(150, 80, 200), 'in');
  assert.equal(windowState(85, 80, 200), 'near');
  assert.equal(windowState(250, 80, 200), 'out');
  assert.equal(windowState(50, 80, 200), 'out');
});

test('kompres: jendela KB fixture tercapai lewat fondasi KAR-1', async () => {
  const KB = 1024;
  const enc = async (q, s) => {
    const sizeB = Math.round(900 * KB * s * s * (0.15 + 0.85 * q * q));
    return { size: sizeB, payload: sizeB };
  };
  const r = await encodeToWindow(enc, { minBytes: 80 * KB, maxBytes: 200 * KB });
  assert.equal(r.status, 'in-window');
});

test('registry KAR-2: keywords=tags identik, FAQ ada, kategori benar', () => {
  for (const slug of ['pas-foto', 'kompres-target-kb']) {
    const e = JSON.parse(readFileSync(join(root, 'src/content/tools', slug + '.json'), 'utf8'));
    assert.equal(e.category, 'Karier & Administrasi Indonesia', slug);
    assert.equal(e.compiler, 'js', slug);
    assert.deepEqual(e.keywords, e.tags, slug);
    assert.ok(e.keywords.length >= 8, slug);
    assert.ok(e.faq.length >= 4, slug);
    for (const f of e.faq) { assert.ok(f.q.length > 10 && f.a.length > 30, slug); }
    assert.ok(e.howTo.length >= 3, slug);
    assert.ok(GLYPHS[slug], `glyph ${slug}`);
  }
});

test('gradien per-tool KAR-2 bebas tabrakan dua arah vs semua pasangan', () => {
  const all = [...Object.values(TOOL_GRADIENTS), ...Object.values(CATEGORY_GRADIENTS)];
  for (const slug of ['pas-foto', 'kompres-target-kb']) {
    const g = TOOL_GRADIENTS[slug];
    assert.ok(g, slug);
    const dup = all.filter(([a, b]) => (a === g[0] && b === g[1]) || (a === g[1] && b === g[0]));
    assert.equal(dup.length, 1, `${slug} ${g} tabrakan ${dup.length}`);
  }
  assert.notDeepEqual(TOOL_GRADIENTS['pas-foto'], TOOL_GRADIENTS['kompres-target-kb']);
});

test('registry total >=181 tool sesudah KAR-2 (bertambah per sprint KAR berikutnya)', () => {
  const files = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 181, `total=${files.length}`);
});

test('pencarian palet: query kepala KAR-2 posisi 0', () => {
  const registry = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'))
    .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
  const palette = (query) => {
    const q = query.toLowerCase();
    return registry.map((t) => {
      const title = t.title.toLowerCase();
      const score = title.startsWith(q) ? 3 : title.includes(q) ? 2
        : (searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q) ? 1 : 0;
      return { slug: t.slug, score, title: t.title };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
  };
  assert.equal(palette('pas foto')[0]?.slug, 'pas-foto');
  assert.equal(palette('kompres foto cpns')[0]?.slug, 'kompres-target-kb');
});

test('pencarian wasm: query kepala KAR-2 posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-search-kar2-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(join(process.env.HOME, '.local/toolchains/tinygo/targets/wasm_exec.js'), 'utf8'));
  delete require.cache[tmp];
  require(tmp);
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(readFileSync(join(root, 'public/wasm', manifest['search'])), go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++) await new Promise((r) => setTimeout(r, 10));
  const enc = new TextEncoder(); const dec = new TextDecoder();
  const search = (q) => JSON.parse(dec.decode(globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 5 })).data)).hits;
  assert.equal(search('pas foto')[0]?.id, 'pas-foto');
  assert.equal(search('pas foto 3x4')[0]?.id, 'pas-foto');
  assert.equal(search('kompres foto cpns')[0]?.id, 'kompres-target-kb');
  assert.equal(search('target kb')[0]?.id, 'kompres-target-kb');
});
