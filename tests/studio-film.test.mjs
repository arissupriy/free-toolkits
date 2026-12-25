// Studio Film fase 1+2: model deklaratif serializable + kompositor
// deterministik seekable + komponen/transisi/efek/keyframe. Jalankan:
// node --test tests/studio-film.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ASPECTS, ASPECT_DIMENSIONS, COMPONENT_CATALOG, EASING_NAMES, EFFECT_FIELDS,
  SHAPE_KINDS, STICKER_ICONS, TEMPLATE_IDS, TEXT_EFFECTS, TRANSITION_KINDS,
  addComponentClip, addImageClip, addKeyframeAt, addTextClip,
  allClips, clipProgress, createTemplateProject, easingValue, effectsFilter,
  findClip, isClipActive, moveClip, parseProject, removeClip, removeKeyframe,
  renderFrame, resolvedEffects, resizeClip, sampleKeyframes, seededRandom,
  serializeProject, setEffect, setTransition, transitionProgress, updateKeyframe,
} from '../src/lib/studio-film.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Ctx perekam: mencatat setiap operasi gambar sebagai string agar dua
// render bisa dibandingkan persis (determinisme frame).
function recordingCtx(width, height) {
  const ops = [];
  const ctx = {
    canvas: { width, height },
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '',
    globalAlpha: 1, filter: 'none', shadowColor: '', shadowBlur: 0,
    font: '', textAlign: '', textBaseline: '',
    save: () => ops.push('save'),
    restore: () => ops.push('restore'),
    translate: (x, y) => ops.push(`translate ${x.toFixed(3)} ${y.toFixed(3)}`),
    scale: (x, y) => ops.push(`scale ${x.toFixed(4)} ${y.toFixed(4)}`),
    rotate: (a) => ops.push(`rotate ${a.toFixed(5)}`),
    beginPath: () => ops.push('begin'),
    closePath: () => ops.push('close'),
    moveTo: (x, y) => ops.push(`move ${x.toFixed(2)} ${y.toFixed(2)}`),
    lineTo: (x, y) => ops.push(`line ${x.toFixed(2)} ${y.toFixed(2)}`),
    quadraticCurveTo: (a, b, x, y) => ops.push(`quad ${a.toFixed(1)} ${b.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`),
    bezierCurveTo: (a, b, c, d, x, y) => ops.push(`bez ${a.toFixed(1)} ${b.toFixed(1)} ${c.toFixed(1)} ${d.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`),
    stroke: () => ops.push(`stroke ${ctx.strokeStyle} w=${ctx.lineWidth}`),
    arc: (x, y, r) => ops.push(`arc ${x.toFixed(2)} ${y.toFixed(2)} ${r.toFixed(2)}`),
    fill: () => ops.push(`fill ${ctx.fillStyle} a=${ctx.globalAlpha.toFixed(4)} f=${ctx.filter} sh=${ctx.shadowBlur}`),
    fillRect: (x, y, w, h) => ops.push(`rect ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} ${ctx.fillStyle} a=${ctx.globalAlpha.toFixed(4)}`),
    fillText: (t, x, y) => ops.push(`text ${JSON.stringify(t)} ${x.toFixed(2)} ${y.toFixed(2)} ${ctx.font} ${ctx.fillStyle} a=${ctx.globalAlpha.toFixed(4)}`),
    measureText: (t) => ({ width: t.length * 10 }),
    createRadialGradient: (x0, y0, r0, x1, y1, r1) => {
      const stops = [];
      ops.push(`radial ${x0.toFixed(1)} ${y0.toFixed(1)} ${r0.toFixed(1)} ${r1.toFixed(1)}`);
      return { addColorStop: (o, c) => stops.push(`${o}:${c}`), toString: () => `rad(${stops.join(',')})` };
    },
    createLinearGradient: (x0, y0, x1, y1) => {
      const stops = [];
      ops.push(`gradient ${x0} ${y0} ${x1} ${y1}`);
      return { addColorStop: (o, c) => stops.push(`${o}:${c}`), toString: () => `grad(${stops.join(',')})` };
    },
    roundRect: (x, y, w, h, r) => ops.push(`round ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} ${r.toFixed(2)}`),
    clip: () => ops.push('clip'),
    drawImage: (img, x, y, w, h) => ops.push(`image ${img.width}x${img.height} ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`),
  };
  return { ctx, ops };
}

function frameOps(project, timeMs, assets) {
  const d = ASPECT_DIMENSIONS[project.aspect];
  const { ctx, ops } = recordingCtx(d.width, d.height);
  renderFrame(ctx, project, timeMs, assets);
  return ops.join('\n');
}

test('template Indonesia: 6 template, track latar/gambar/teks/lencana/komponen/audio, klip lengkap', () => {
  assert.deepEqual(TEMPLATE_IDS, ['promo-warung', 'undangan', 'produk', 'lirik', 'presentasi', 'ucapan']);
  for (const id of TEMPLATE_IDS) {
    for (const locale of ['id', 'en']) {
      const p = createTemplateProject(id, locale);
      assert.equal(p.schemaVersion, 1);
      assert.equal(p.fps, 30);
      assert.equal(p.durationMs, id === 'lirik' || id === 'presentasi' ? 8000 : 6000);
      assert.deepEqual(p.tracks.map((t) => t.kind), ['scene', 'image', 'text', 'overlay', 'component', 'audio']);
      const kinds = allClips(p).map(({ clip }) => clip.kind);
      // Lirik/presentasi: komponen menggantikan badge/CTA bawaan.
      const wajib = id === 'lirik' || id === 'presentasi'
        ? ['scene', 'image', 'text'] : ['scene', 'image', 'text', 'badge', 'cta'];
      for (const k of wajib) assert.ok(kinds.includes(k), `${id} ${k}`);
      for (const { clip } of allClips(p)) {
        assert.ok(clip.startMs >= 0 && clip.startMs + clip.durationMs <= p.durationMs, clip.id);
        for (const aspect of ASPECTS) {
          const f = clip.frames[aspect];
          assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= 1.001 && f.y + f.h <= 1.001,
            `${id} ${clip.id} ${aspect} frame di luar kanvas`);
        }
      }
    }
  }
  const warung = createTemplateProject('promo-warung', 'id');
  assert.match(findClip(warung, 'clip-headline').clip.props.text, /Mie Ayam/);
  const undangan = createTemplateProject('undangan', 'en');
  assert.match(findClip(undangan, 'clip-support').clip.props.text, /Yogyakarta/);
});

test('model deklaratif: round-trip JSON persis, tanpa fungsi/Date di model', () => {
  const p = createTemplateProject('produk', 'id');
  addTextClip(p, 'id');
  addImageClip(p, { id: 'asset-1', kind: 'image', name: 'kopi.jpg', mimeType: 'image/jpeg', sizeBytes: 12345 }, 'id');
  const json = serializeProject(p);
  assert.deepEqual(parseProject(json), p);
  // Kunci serialisasi fase ekspor: waktu + track + properti cukup untuk
  // HyperFrames (data-start/duration/track) & Remotion (Sequence).
  const parsed = JSON.parse(json);
  assert.equal(parsed.tracks.length, 6); // + track audio fase 3
  for (const track of parsed.tracks) {
    for (const clip of track.clips) {
      assert.equal(typeof clip.startMs, 'number');
      assert.equal(typeof clip.durationMs, 'number');
      assert.equal(typeof clip.animation.easing, 'string');
      assert.ok(clip.props && typeof clip.props === 'object');
    }
  }
  // Aset hanya referensi, bukan data biner tertanam.
  assert.deepEqual(parsed.assets, [{ id: 'asset-1', kind: 'image', name: 'kopi.jpg', mimeType: 'image/jpeg', sizeBytes: 12345 }]);
  assert.ok(!json.includes('data:image'), 'model tidak menanam data URL gambar');
  assert.throws(() => parseProject('{"schemaVersion":2,"tracks":[]}'));
});

test('kompositor deterministik seekable: frame sama = operasi sama persis', () => {
  const p = createTemplateProject('promo-warung', 'id');
  for (const aspect of ASPECTS) {
    p.aspect = aspect;
    for (const t of [0, 450, 1200, 2600, 4200, 5900, 6000]) {
      assert.equal(frameOps(p, t), frameOps(p, t), `${aspect} t=${t} tidak deterministik`);
    }
    // Seek bolak-balik kembali ke frame yang sama.
    const before = frameOps(p, 2600);
    frameOps(p, 500);
    frameOps(p, 5000);
    assert.equal(frameOps(p, 2600), before, `${aspect} seek kembali berubah`);
    // Waktu berbeda menghasilkan frame berbeda (animasi benar-benar jalan).
    assert.notEqual(frameOps(p, 300), frameOps(p, 3000));
  }
  // Di luar rentang dijepit, bukan meledak.
  p.aspect = '9:16';
  assert.equal(frameOps(p, -500), frameOps(p, 0));
  assert.equal(frameOps(p, 99999), frameOps(p, 6000));
});

test('kompositor menggambar isi template dan gambar aset pengguna (cover)', () => {
  const p = createTemplateProject('promo-warung', 'id');
  const ops = frameOps(p, 4200);
  assert.match(ops, /Mie Ayam Spesial/);
  assert.match(ops, /Rp15\.000/);
  assert.match(ops, /Pesan sekarang/);
  const clip = addImageClip(p, { id: 'asset-x', kind: 'image', name: 'menu.png', mimeType: 'image/png', sizeBytes: 10 }, 'id');
  const assets = new Map([['asset-x', { width: 800, height: 600 }]]);
  assert.match(frameOps(p, 2000, assets), /image 800x600/);
  assert.ok(clip.props.assetId === 'asset-x');
});

test('easing + PRNG berbenih deterministik', () => {
  assert.equal(easingValue('linear', 0.5), 0.5);
  assert.equal(easingValue('easeOutCubic', 0), 0);
  assert.equal(easingValue('easeOutCubic', 1), 1);
  assert.ok(easingValue('easeOutBack', 0.8) > 1, 'easeOutBack overshoot');
  const a = seededRandom(42); const b = seededRandom(42);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test('timeline: geser/durasi snap 100ms + jepit batas proyek', () => {
  const p = createTemplateProject('undangan', 'id');
  const headline = findClip(p, 'clip-headline').clip;
  resizeClip(p, 'clip-headline', 3000);
  assert.equal(moveClip(p, 'clip-headline', 1234), true);
  assert.equal(headline.startMs, 1200);
  assert.equal(moveClip(p, 'clip-headline', 99999), true);
  assert.equal(headline.startMs, p.durationMs - headline.durationMs);
  assert.equal(moveClip(p, 'tidak-ada', 0), false);
  assert.equal(resizeClip(p, 'clip-headline', 2222), true);
  assert.equal(headline.durationMs, 2200);
  resizeClip(p, 'clip-headline', 10);
  assert.equal(headline.durationMs, 500, 'durasi minimum 500ms');
  resizeClip(p, 'clip-headline', 3000);
  moveClip(p, 'clip-headline', 1000);
  assert.ok(isClipActive(headline, headline.startMs));
  assert.ok(!isClipActive(headline, headline.startMs - 1));
  assert.equal(clipProgress(headline, headline.startMs - 1), 0);
  assert.ok(clipProgress(headline, headline.startMs + headline.animation.enterMs) > 0.99);
});

test('tambah/hapus klip: teks & gambar masuk track yang benar, latar terkunci', () => {
  const p = createTemplateProject('produk', 'en');
  const before = allClips(p).length;
  const text = addTextClip(p, 'en');
  assert.equal(findClip(p, text.id).track.kind, 'text');
  const img = addImageClip(p, { id: 'a1', kind: 'image', name: 'x.jpg', mimeType: 'image/jpeg', sizeBytes: 1 }, 'en');
  assert.equal(findClip(p, img.id).track.kind, 'image');
  assert.equal(allClips(p).length, before + 2);
  assert.equal(removeClip(p, 'clip-scene'), false, 'latar tidak boleh dihapus');
  assert.equal(removeClip(p, text.id), true);
  assert.equal(findClip(p, text.id), null);
});

test('registry: studio-film editor, kategori media, overlay EN sejajar', () => {
  const reg = JSON.parse(readFileSync(join(root, 'src/content/tools/studio-film.json'), 'utf8'));
  const en = JSON.parse(readFileSync(join(root, 'src/content/tools-en/studio-film.json'), 'utf8'));
  assert.equal(reg.layout, 'editor');
  assert.equal(reg.category, 'Audio, Video & Media Lokal');
  assert.equal(reg.component, 'studio-film');
  assert.equal(en.faq.length, reg.faq.length);
  assert.equal(en.howTo.length, reg.howTo.length);
  assert.ok(existsSync(join(root, 'src/components/tools/StudioFilmTool.astro')));
  for (const page of ['src/pages/tools/[slug].astro', 'src/pages/en/tools/[slug].astro']) {
    assert.match(readFileSync(join(root, page), 'utf8'), /'studio-film': 'StudioFilmTool\.astro'/, page);
  }
  const comp = readFileSync(join(root, 'src/components/tools/StudioFilmTool.astro'), 'utf8');
  assert.match(comp, /ed-root--app/);
  assert.match(comp, /EditorChrome[^>]*variant="app"/);
  assert.match(comp, /data-bottombar|sf-bottombar/);
  // Fase 3: panel audio/proyek/ekspor ada; encoder berat tetap lazy
  // (mediabunny tidak diimpor statis di komponen, libav dari /libav/).
  for (const panel of ['audio', 'project', 'export']) {
    assert.match(comp, new RegExp(`data-panel="${panel}"`), panel);
  }
  assert.ok(!/from 'mediabunny'/.test(comp), 'mediabunny lazy, bukan statis');
  const exportLib = readFileSync(join(root, 'src/lib/studio-film-export.ts'), 'utf8');
  assert.match(exportLib, /import\('mediabunny'\)/);
  assert.match(exportLib, /\/libav\/libav-vp8-opus\.mjs/);
});

// ---------------------------------------------------------------------
// Fase 2
// ---------------------------------------------------------------------
test('fase2 komponen: katalog 10 komponen, semua bisa ditambah + render deterministik', () => {
  assert.equal(COMPONENT_CATALOG.length, 10);
  for (const { kind, labelId, labelEn } of COMPONENT_CATALOG) {
    assert.ok(labelId && labelEn, kind);
    const p = createTemplateProject('promo-warung', 'id');
    const clip = addComponentClip(p, kind, 'id', 500);
    assert.equal(findClip(p, clip.id).track.kind, 'component');
    for (const aspect of ASPECTS) {
      p.aspect = aspect;
      const a = frameOps(p, 1600);
      assert.equal(frameOps(p, 1600), a, `${kind} ${aspect} tidak deterministik`);
      frameOps(p, 300);
      assert.equal(frameOps(p, 1600), a, `${kind} ${aspect} seek kembali berubah`);
    }
    // JSON murni: komponen ikut round-trip persis.
    assert.deepEqual(parseProject(serializeProject(p)), p, kind);
  }
});

test('fase2 bentuk & stiker: semua varian prosedural tergambar', () => {
  for (const shape of SHAPE_KINDS) {
    const p = createTemplateProject('produk', 'id');
    const clip = addComponentClip(p, 'shape', 'id', 0);
    clip.props.shape = shape;
    assert.equal(frameOps(p, 1200), frameOps(p, 1200), shape);
    assert.match(frameOps(p, 1200), /fill|stroke/);
  }
  for (const icon of STICKER_ICONS) {
    const p = createTemplateProject('produk', 'en');
    const clip = addComponentClip(p, 'sticker', 'en', 0);
    clip.props.icon = icon;
    assert.equal(frameOps(p, 1200), frameOps(p, 1200), icon);
  }
});

test('fase2 teks animasi: 8 efek, typewriter/karaoke berubah menurut waktu', () => {
  assert.equal(TEXT_EFFECTS.length, 8);
  for (const effect of TEXT_EFFECTS) {
    const p = createTemplateProject('lirik', 'id');
    const clip = addComponentClip(p, 'text', 'id', 0);
    clip.props.effect = effect;
    clip.props.text = 'Kita pulang saat lampu kota menyala';
    assert.equal(frameOps(p, 1500), frameOps(p, 1500), effect);
    if (effect !== 'none') {
      assert.notEqual(frameOps(p, 250), frameOps(p, 2400), `${effect} harus bergerak`);
    }
  }
});

test('fase2 transisi: semua jenis deterministik, tengah != menetap, progres benar', () => {
  assert.ok(TRANSITION_KINDS.length >= 12);
  for (const kind of TRANSITION_KINDS) {
    const p = createTemplateProject('promo-warung', 'id');
    setTransition(p, 'clip-headline', 'in', kind, 800);
    setTransition(p, 'clip-headline', 'out', kind, 800);
    const clip = findClip(p, 'clip-headline').clip;
    const mid = clip.startMs + 400;
    assert.equal(frameOps(p, mid), frameOps(p, mid), kind);
    frameOps(p, 5000);
    assert.equal(frameOps(p, mid), frameOps(p, mid), `${kind} seek`);
    if (kind !== 'none') {
      assert.notEqual(frameOps(p, mid), frameOps(p, clip.startMs + 2000),
        `${kind}: frame tengah transisi harus beda dari menetap`);
      const prog = transitionProgress(clip, mid);
      assert.ok(prog.inP > 0 && prog.inP < 1, `${kind} inP=${prog.inP}`);
      assert.equal(transitionProgress(clip, clip.startMs + 2000).inP, 1);
      const outMid = clip.startMs + clip.durationMs - 400;
      const outProg = transitionProgress(clip, outMid);
      assert.ok(outProg.outP > 0 && outProg.outP < 1, `${kind} outP=${outProg.outP}`);
    }
  }
  const p = createTemplateProject('promo-warung', 'id');
  setTransition(p, 'clip-headline', 'in', 'none');
  assert.equal(findClip(p, 'clip-headline').clip.transitionIn, undefined);
  assert.equal(setTransition(p, 'tidak-ada', 'in', 'fade'), false);
});

test('fase2 efek: 9 field, filter string benar, render deterministik + grain/vignette', () => {
  assert.equal(EFFECT_FIELDS.length, 9);
  const p = createTemplateProject('promo-warung', 'id');
  for (const f of EFFECT_FIELDS) {
    assert.equal(setEffect(p, 'clip-image', f.key, f.max), true, f.key);
  }
  const clip = findClip(p, 'clip-image').clip;
  const eff = resolvedEffects(clip);
  assert.equal(eff.blur, 24);
  assert.equal(eff.saturate, 2.4);
  const filter = effectsFilter(eff);
  for (const part of ['blur(24', 'grayscale(1', 'sepia(1', 'brightness(1.8', 'contrast(1.8', 'saturate(2.4']) {
    assert.ok(filter.includes(part), `${part} di ${filter}`);
  }
  assert.equal(effectsFilter(resolvedEffects(findClip(p, 'clip-brand').clip)), 'none');
  const ops = frameOps(p, 2600);
  assert.equal(frameOps(p, 2600), ops, 'efek tidak deterministik');
  assert.match(ops, /radial/, 'vignette radial harus tergambar');
  // Jepit nilai di luar rentang.
  setEffect(p, 'clip-image', 'blur', 999);
  assert.equal(resolvedEffects(clip).blur, 24);
  assert.equal(setEffect(p, 'tidak-ada', 'blur', 4), false);
});

test('fase2 keyframe: tambah di playhead tanpa lompat, interpolasi + easing, ubah/hapus', () => {
  const p = createTemplateProject('promo-warung', 'id');
  const clip = findClip(p, 'clip-headline').clip;
  clip.keyframes = [];
  const kf1 = addKeyframeAt(p, 'clip-headline', clip.startMs + 1000);
  assert.equal(kf1.atMs, 1000);
  assert.deepEqual(
    { x: kf1.x, y: kf1.y, scale: kf1.scale, opacity: kf1.opacity },
    { x: 0, y: 0, scale: 1, opacity: 1 }, 'keyframe pertama netral, tidak melompat');
  const kf2 = addKeyframeAt(p, 'clip-headline', clip.startMs + 3000);
  updateKeyframe(p, 'clip-headline', kf2.atMs, { x: 0.2, y: -0.1, scale: 1.5, rotateDeg: 30, opacity: 0.5 });
  const mid = sampleKeyframes(clip, clip.startMs + 2000);
  assert.ok(mid.x > 0.05 && mid.x < 0.15, `x tengah ${mid.x}`);
  assert.ok(mid.scale > 1.15 && mid.scale < 1.35);
  assert.equal(sampleKeyframes(clip, clip.startMs).x, 0, 'sebelum kf pertama menahan nilai');
  assert.equal(sampleKeyframes(clip, clip.startMs + 5000).x, 0.2, 'sesudah kf terakhir menahan');
  // Render dengan keyframe deterministik + beda dari tanpa keyframe.
  const withKf = frameOps(p, clip.startMs + 2000);
  assert.equal(frameOps(p, clip.startMs + 2000), withKf);
  clip.keyframes = [];
  assert.notEqual(frameOps(p, clip.startMs + 2000), withKf);
  // Jepit + hapus.
  const kf3 = addKeyframeAt(p, 'clip-headline', clip.startMs + 500);
  updateKeyframe(p, 'clip-headline', kf3.atMs, { scale: 99, opacity: 7 });
  assert.equal(kf3.scale, 3);
  assert.equal(kf3.opacity, 1);
  assert.equal(removeKeyframe(p, 'clip-headline', kf3.atMs), true);
  assert.equal(removeKeyframe(p, 'clip-headline', kf3.atMs), false);
  assert.equal(addKeyframeAt(p, 'tidak-ada', 0), null);
});

test('fase2 easing beragam: ujung 0/1 persis untuk semua', () => {
  assert.ok(EASING_NAMES.length >= 10);
  for (const name of EASING_NAMES) {
    assert.ok(Math.abs(easingValue(name, 0)) < 1e-9, `${name}(0)`);
    assert.ok(Math.abs(easingValue(name, 1) - 1) < 1e-9, `${name}(1)`);
    assert.equal(easingValue(name, 0.5), easingValue(name, 0.5));
  }
});

test('fase2 template baru: lirik/presentasi/ucapan membawa komponen khasnya', () => {
  const lirik = createTemplateProject('lirik', 'id');
  const lirikKinds = allClips(lirik).map(({ clip }) => clip.kind);
  for (const k of ['waveform', 'caption', 'sticker']) assert.ok(lirikKinds.includes(k), k);
  assert.equal(allClips(lirik).filter(({ clip }) => clip.kind === 'caption').length, 2);
  const pres = createTemplateProject('presentasi', 'id');
  const presKinds = allClips(pres).map(({ clip }) => clip.kind);
  for (const k of ['logo', 'lower-third', 'progress', 'shape']) assert.ok(presKinds.includes(k), k);
  const ucapan = createTemplateProject('ucapan', 'id');
  const ucapanKinds = allClips(ucapan).map(({ clip }) => clip.kind);
  for (const k of ['countdown', 'sticker', 'caption']) assert.ok(ucapanKinds.includes(k), k);
  // Semua template: contoh transisi/efek/keyframe terpasang + deterministik.
  for (const id of TEMPLATE_IDS) {
    const p = createTemplateProject(id, 'id');
    const clips = allClips(p).map(({ clip }) => clip);
    assert.ok(clips.some((c) => c.transitionIn), `${id} transisi`);
    assert.ok(clips.some((c) => c.effects), `${id} efek`);
    assert.ok(clips.some((c) => c.keyframes?.length), `${id} keyframe`);
    assert.ok(clips.some((c) => c.kind === 'price' || c.kind === 'caption'
      || c.kind === 'lower-third' || c.kind === 'logo'), `${id} komponen`);
    for (const t of [0, 900, 2600, p.durationMs - 100]) {
      assert.equal(frameOps(p, t), frameOps(p, t), `${id} t=${t}`);
    }
    assert.deepEqual(parseProject(serializeProject(p)), p, `${id} round-trip`);
  }
});

test('fase2 hitung mundur & progress: nilai fungsi waktu persis', () => {
  const p = createTemplateProject('ucapan', 'id');
  const cd = findClip(p, 'clip-countdown').clip;
  assert.match(frameOps(p, cd.startMs + 100), /text "3"/);
  assert.match(frameOps(p, cd.startMs + 1100), /text "2"/);
  assert.match(frameOps(p, cd.startMs + 2100), /text "1"/);
  const pres = createTemplateProject('presentasi', 'id');
  const prog = findClip(pres, 'clip-progress').clip;
  assert.match(frameOps(pres, prog.startMs + prog.durationMs / 2), /50%/);
});

// ---- Fase 3: audio ----
import {
  MOODS, audioGainAt, computePeaks, encodeWavPcm16, mixProjectAudio,
  peaksForClip, scheduleNotes, synthProcedural,
} from '../src/lib/studio-film-audio.ts';
import {
  addAudioClip, audioClips, defaultAudioProps, setAudioProps,
} from '../src/lib/studio-film.ts';

test('fase3 audio: template membawa track audio prosedural', () => {
  for (const id of TEMPLATE_IDS) {
    const project = createTemplateProject(id, 'id');
    const clips = audioClips(project);
    assert.equal(clips.length, 1, id);
    assert.equal(clips[0].props.source, 'procedural');
    assert.ok(clips[0].durationMs === project.durationMs);
  }
});

test('fase3 audio: sintesis prosedural deterministik per mood', () => {
  for (const mood of MOODS) {
    const a = synthProcedural(mood.id, 4000, 12345, 22050);
    const b = synthProcedural(mood.id, 4000, 12345, 22050);
    assert.deepEqual([...a.left.slice(0, 200)], [...b.left.slice(0, 200)], mood.id);
    const peak = Math.max(...a.left.map(Math.abs));
    assert.ok(peak > 0.05 && peak <= 1, `${mood.id} peak ${peak}`);
    const notes = scheduleNotes(mood.id, 4000, 12345);
    assert.ok(notes.length > 10, mood.id);
    assert.ok(notes.every((n) => n.startMs < 4000));
  }
  const c = synthProcedural('ceria', 4000, 999, 22050);
  const d = synthProcedural('ceria', 4000, 12345, 22050);
  assert.notDeepEqual([...c.left.slice(0, 200)], [...d.left.slice(0, 200)]);
});

test('fase3 audio: gain fade + trim/volume terjepit', () => {
  const props = defaultAudioProps({ volume: 1, fadeInMs: 1000, fadeOutMs: 1000 });
  assert.equal(audioGainAt(props, 0, 4000), 0);
  assert.equal(audioGainAt(props, 2000, 4000), 1);
  assert.ok(audioGainAt(props, 3900, 4000) < 0.1);
  const project = createTemplateProject('promo-warung', 'id');
  const clip = audioClips(project)[0];
  setAudioProps(project, clip.id, { volume: 9, fadeInMs: 999999 });
  assert.equal(clip.props.volume, 1.5);
  assert.ok(clip.props.fadeInMs <= clip.durationMs);
});

test('fase3 audio: mixing berkas trim/loop + peaks nyata + wav', () => {
  const project = createTemplateProject('promo-warung', 'id');
  project.tracks = project.tracks.filter((t) => t.kind !== 'audio');
  const sr = 8000;
  const tone = {
    left: new Float32Array(sr).map((_, i) => Math.sin(i / 10) * 0.5),
    right: new Float32Array(sr).map((_, i) => Math.sin(i / 10) * 0.5),
    sampleRate: sr,
  };
  const clip = addAudioClip(project, defaultAudioProps({
    source: 'file', assetId: 'a1', trimStartMs: 500, volume: 1,
    fadeInMs: 0, fadeOutMs: 0, loop: true, sourceDurationMs: 1000,
  }), 'lagu.mp3');
  const buffers = new Map([['a1', tone]]);
  const { pcm, missingAssetIds } = mixProjectAudio(project, buffers, sr);
  assert.deepEqual(missingAssetIds, []);
  assert.equal(pcm.left.length, Math.round(project.durationMs / 1000 * sr));
  assert.ok(Math.max(...pcm.left.map(Math.abs)) > 0.2);
  const peaks = peaksForClip(project, clip, buffers, 48);
  assert.equal(peaks.length, 48);
  assert.ok(Math.max(...peaks) <= 1 && Math.max(...peaks) > 0.9);
  assert.deepEqual(computePeaks(tone, 10).length, 10);
  const wav = encodeWavPcm16(pcm);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  assert.equal(wav.length, 44 + pcm.left.length * 4);
  const missing = mixProjectAudio(project, new Map(), sr);
  assert.deepEqual(missing.missingAssetIds, ['a1']);
});

// ---- Fase 3: proyek IndexedDB (logika murni) ----
import {
  AUTOSAVE_ID, MAKS_PROYEK_FILM, MAKS_TOTAL_FILM_BYTES, cekBatasFilm,
  metaFilmValid, recordFilmValid, ukuranRecord, urutMetaFilm,
} from '../src/lib/studio-film-store.ts';

test('fase3 proyek: batas jumlah/ukuran jujur, autosave tidak dihitung', () => {
  const meta = (id, ukuran = 1000) => ({ id, nama: id, dibuat: 1, diubah: 2, ukuran });
  const penuh = Array.from({ length: MAKS_PROYEK_FILM }, (_, i) => meta(`p${i}`));
  assert.equal(cekBatasFilm(penuh, 'baru', 1000).ok, false);
  assert.equal(cekBatasFilm(penuh, 'p0', 1000).ok, true, 'menimpa proyek sama boleh');
  assert.equal(cekBatasFilm(penuh, AUTOSAVE_ID, 1000).ok, true, 'autosave selalu boleh');
  assert.equal(cekBatasFilm([meta('a', MAKS_TOTAL_FILM_BYTES)], 'b', 1000).alasan, 'ukuran');
  assert.equal(cekBatasFilm([], 'b', 1000).ok, true);
});

test('fase3 proyek: validasi record + ukuran termasuk Blob aset', () => {
  const project = createTemplateProject('undangan', 'id');
  const blob = new Blob(['x'.repeat(5000)], { type: 'image/png' });
  assert.ok(ukuranRecord(project, { a: blob }) >= 5000);
  const record = {
    id: 'p1', nama: 'Undangan', dibuat: 1, diubah: 2, ukuran: 10,
    project, assets: { a: blob },
  };
  assert.equal(recordFilmValid(record), true);
  assert.equal(recordFilmValid({ ...record, project: { schemaVersion: 9 } }), false);
  assert.equal(metaFilmValid({ id: 'x' }), false);
  assert.deepEqual(
    urutMetaFilm([{ id: 'a', nama: 'a', dibuat: 1, diubah: 5, ukuran: 1 },
      { id: 'b', nama: 'b', dibuat: 1, diubah: 9, ukuran: 1 }]).map((m) => m.id),
    ['b', 'a']);
});

// ---- Fase 3: tangga ekspor ----
import {
  chooseRung, exportBitrate, exportDimensions, exportLadder, rgbaToYuv420,
} from '../src/lib/studio-film-export.ts';

test('fase3 ekspor: tangga jujur per perangkat + pilihan rung', () => {
  const penuh = exportLadder({
    webcodecs: true, avc: true, vp9: true, aac: true, opus: true,
    wasm: true, mediaRecorderMime: 'video/webm',
  });
  assert.deepEqual(penuh.map((r) => r.id), ['mp4', 'webm', 'wasm-webm', 'mediarecorder']);
  assert.equal(chooseRung(penuh, 'auto').id, 'mp4');
  assert.equal(chooseRung(penuh, 'wasm-webm').id, 'wasm-webm');
  assert.equal(penuh[0].audioCodec, 'AAC');
  const tanpaAac = exportLadder({
    webcodecs: true, avc: true, vp9: true, aac: false, opus: true,
    wasm: true, mediaRecorderMime: null,
  });
  assert.equal(tanpaAac[0].audioCodec, 'Opus');
  assert.match(tanpaAac[0].noteId, /AAC tidak ada/);
  const safariLama = exportLadder({
    webcodecs: false, avc: false, vp9: false, aac: false, opus: false,
    wasm: true, mediaRecorderMime: 'video/mp4',
  });
  assert.equal(chooseRung(safariLama, 'auto').id, 'wasm-webm');
  assert.equal(chooseRung(safariLama, 'mp4').id, 'wasm-webm', 'preferensi tak tersedia jatuh ke tangga');
  assert.equal(safariLama[3].container, 'mp4');
  const kosong = exportLadder({
    webcodecs: false, avc: false, vp9: false, aac: false, opus: false,
    wasm: false, mediaRecorderMime: null,
  });
  assert.equal(chooseRung(kosong, 'auto'), null);
});

test('fase3 ekspor: dimensi resolusi genap + bitrate + YUV420', () => {
  for (const aspect of ASPECTS) {
    for (const res of ['rendah', 'sedang', 'tinggi']) {
      const d = exportDimensions(aspect, res);
      assert.equal(d.width % 2, 0, `${aspect} ${res}`);
      assert.equal(d.height % 2, 0, `${aspect} ${res}`);
    }
  }
  assert.deepEqual(exportDimensions('9:16', 'tinggi'), { width: 1080, height: 1920 });
  assert.ok(exportBitrate(720, 1280, 30) > 1_000_000);
  const hitam = new Uint8ClampedArray(4 * 4 * 4);
  const yuvHitam = rgbaToYuv420(hitam, 4, 4);
  assert.equal(yuvHitam.length, 16 + 8);
  assert.equal(yuvHitam[0], 16, 'hitam Y=16');
  assert.equal(yuvHitam[16], 128, 'hitam U=128');
  const putih = new Uint8ClampedArray(4 * 4 * 4).fill(255);
  assert.equal(rgbaToYuv420(putih, 4, 4)[0], 235, 'putih Y=235');
});

// ---- Fase 3: ekspor HyperFrames + Remotion ----
import {
  hyperframesExport, interchangeAssetPaths, remotionExport,
} from '../src/lib/studio-film-interchange.ts';

test('fase3 hyperframes: kontrak data-start/duration/track-index deterministik', () => {
  const project = createTemplateProject('lirik', 'id');
  const { files, warnings } = hyperframesExport(project);
  const html = files['index.html'];
  assert.match(html, /data-composition-id="video-lirik"/);
  assert.match(html, /data-width="720" data-height="1280"/);
  assert.match(html, /data-fps="30" data-duration="8"/);
  const visual = allClips(project).filter(({ clip }) => clip.kind !== 'audio');
  assert.equal((html.match(/data-track-index=/g) ?? []).length, visual.length + 1, 'klip + audio');
  for (const { clip } of visual) {
    assert.ok(html.includes(`data-clip-id="${clip.id}"`), clip.id);
    assert.ok(html.includes(`data-start="${clip.startMs / 1000}"`), clip.id);
    assert.ok(html.includes(`data-duration="${clip.durationMs / 1000}"`), clip.id);
  }
  assert.match(html, /assets\/audio\.wav/);
  assert.ok(!html.includes('Date.now') && !html.includes('Math.random'), 'deterministik');
  assert.match(files['README.md'], /hyperframes render/);
  assert.deepEqual(JSON.parse(files['project.json']).id, project.id);
  assert.ok(warnings.some((w) => /waveform/.test(w)), 'best-effort ditandai');
  assert.deepEqual(hyperframesExport(project).files['index.html'], html, 'ekspor sama persis');
});

test('fase3 remotion: Sequence/interpolate per klip + README render', () => {
  const project = createTemplateProject('promo-warung', 'id');
  addImageClip(project, { id: 'asset-9', kind: 'image', name: 'mie ayam.jpg', mimeType: 'image/jpeg', sizeBytes: 10 }, 'id');
  const { files, warnings } = remotionExport(project);
  const comp = files['src/StudioFilm.tsx'];
  const visual = allClips(project).filter(({ clip }) => clip.kind !== 'audio');
  assert.equal((comp.match(/<Sequence /g) ?? []).length, visual.length);
  assert.match(comp, /interpolate\(frame, \[0, \d+\], \[0, 1\]/);
  assert.match(comp, /durationInFrames=\{\d+\}/);
  assert.match(comp, /staticFile\('audio\.wav'\)/);
  assert.match(comp, /staticFile\("asset-9-mie-ayam\.jpg"\)/);
  assert.match(files['src/Root.tsx'], /durationInFrames=\{180\}/);
  assert.match(files['src/Root.tsx'], /width=\{720\}/);
  assert.match(files['README.md'], /npm run render/);
  assert.match(files['README.md'], /lisensi source-available/);
  const pkg = JSON.parse(files['package.json']);
  assert.ok(pkg.dependencies.remotion, 'remotion terpin di proyek ekspor');
  assert.equal(interchangeAssetPaths(project).get('asset-9'), 'assets/asset-9-mie-ayam.jpg');
  assert.ok(Array.isArray(warnings));
});
