// Tes Sprint PER-6 (Kategori 16 Tes Perangkat & Ketik):
// tes-mic spec §2.3 + tes-webcam spec §2.4, pasangan izin
// perangkat. Logika murni: mesin keadaan izin + klasifikasi galat
// + teks keadaan terdesain + label perangkat jujur + hentikan
// trek; RMS/peak->dBFS, zona level panduan, noise floor, diagnosis
// berambang, readout audio aktual; preset/constraint video,
// readout getSettings (kosong = tidak dilaporkan browser),
// diminta vs diberikan, fps dari cap + label metode, luminansi
// perkiraan. Registry keywords=tags FAQ 5, gradien/glyph,
// pencarian dua jalur, dan (bila dist ada) aritmetika
// 252/18/271/272, FAQ tampil=schema, nol tautan mati, chunk lazy
// TANPA perekam media, beranda/katalog 0 wasm/0 chunk kategori,
// CSP utuh. Privasi runtime (0 getUserMedia saat load, trek
// berhenti) dibuktikan smoke CDP perangkat-per6-smoke.mjs.
// Jalankan: node --test tests/perangkat-per6.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  LABEL_PRATINJAU, LABEL_SEMBUNYI, SEMBUNYI_MS, transisiIzin,
  peristiwaGalat, teksKeadaan, labelPilihanPerangkat, hentikanTrek,
} from '../src/lib/perangkat/izin.ts';
import {
  rmsDariSampel, peakDariSampel, dbfsDariAmplitudo, formatDbfs,
  persenMeter, zonaLevel, noiseFloorDariDb, diagnosisMic, readoutAudio,
  ringkasanHasilMic, detailHasilMic,
} from '../src/lib/perangkat/mic.ts';
import {
  PRESET_RESOLUSI, presetDariId, constraintVideo, formatResolusi,
  readoutVideo, bandingResolusi, fpsDariCap, labelMetodeFps,
  rataLuminansi, labelCahaya, ringkasanHasilWebcam, detailHasilWebcam,
} from '../src/lib/perangkat/webcam.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));

// ---------- Izin: mesin keadaan + galat + teks terdesain ----------
test('mesin keadaan izin: hidup hanya lewat mulai->berhasil', () => {
  assert.equal(transisiIzin('awal', 'berhasil'), 'awal',
    'tanpa gestur tidak ada pratinjau hidup');
  assert.equal(transisiIzin('awal', 'mulai'), 'meminta');
  assert.equal(transisiIzin('meminta', 'mulai'), 'meminta');
  assert.equal(transisiIzin('meminta', 'berhasil'), 'hidup');
  assert.equal(transisiIzin('hidup', 'berhenti'), 'awal');
  assert.equal(transisiIzin('meminta', 'berhenti'), 'awal',
    'pergi saat prompt tampil membatalkan');
  assert.equal(transisiIzin('ditolak', 'mulai'), 'meminta', 'coba lagi sah');
  assert.equal(transisiIzin('awal', 'galat-tidak-didukung'), 'tidak-didukung');
  assert.equal(transisiIzin('hidup', 'galat-ditolak'), 'hidup',
    'galat basi tidak membunuh pratinjau hidup');
});

test('klasifikasi galat getUserMedia ke keadaan terdesain', () => {
  assert.equal(peristiwaGalat('NotAllowedError'), 'galat-ditolak');
  assert.equal(peristiwaGalat('SecurityError'), 'galat-ditolak');
  assert.equal(peristiwaGalat('NotFoundError'), 'galat-tidak-ada');
  assert.equal(peristiwaGalat('OverconstrainedError'), 'galat-tidak-ada');
  assert.equal(peristiwaGalat('NotReadableError'), 'galat-sibuk');
  assert.equal(peristiwaGalat('AbortError'), 'galat-sibuk');
  assert.equal(peristiwaGalat('NotSupportedError'), 'galat-tidak-didukung');
  assert.equal(peristiwaGalat('EntahApa'), 'galat-lain');
});

test('teks keadaan gagal: judul+penjelasan+langkah, bukan error mentah', () => {
  for (const jenis of ['mikrofon', 'kamera']) {
    for (const k of ['ditolak', 'tidak-ada', 'sibuk', 'tidak-didukung', 'gagal']) {
      const t = teksKeadaan(k, jenis);
      assert.ok(t && t.judul.length > 5 && t.penjelasan.length > 40, `${jenis}/${k}`);
      assert.ok(t.langkah.length >= 2, `${jenis}/${k} langkah pemulihan`);
      assert.ok(!t.judul.includes('Error'), 'bukan nama DOMException mentah');
    }
  }
  assert.match(teksKeadaan('ditolak', 'kamera').langkah.join(' '), /gembok/);
  assert.match(teksKeadaan('sibuk', 'mikrofon').judul, /dipakai aplikasi lain/);
  assert.equal(teksKeadaan('awal', 'kamera'), null);
  assert.equal(teksKeadaan('hidup', 'mikrofon'), null);
  assert.equal(LABEL_PRATINJAU, 'Pratinjau lokal — tidak direkam, tidak dikirim.');
  assert.equal(SEMBUNYI_MS, 5000);
  assert.match(LABEL_SEMBUNYI, /tersembunyi lebih dari 5 detik/);
});

test('label perangkat jujur: kosong dinyatakan, asli dipakai', () => {
  const pilihan = labelPilihanPerangkat([
    { deviceId: 'a', label: '' },
    { deviceId: 'b', label: 'Headset USB' },
    { deviceId: 'c', label: '  ' },
  ], 'mikrofon');
  assert.equal(pilihan[0].teks, 'Mikrofon 1 (nama tidak diekspos browser)');
  assert.equal(pilihan[0].labelAsli, false);
  assert.equal(pilihan[1].teks, 'Headset USB');
  assert.equal(pilihan[1].labelAsli, true);
  assert.match(labelPilihanPerangkat([{ deviceId: 'x', label: '' }], 'kamera')[0].teks,
    /^Kamera 1 \(nama tidak diekspos browser\)$/);
});

test('hentikanTrek memanggil stop semua trek, tahan trek rusak', () => {
  let berhenti = 0;
  const trek = [
    { stop: () => berhenti++ },
    { stop: () => { throw new Error('sudah mati'); } },
    { stop: () => berhenti++ },
  ];
  assert.equal(hentikanTrek(trek), 2);
  assert.equal(berhenti, 2);
  assert.equal(hentikanTrek([]), 0);
});

// ---------- Mic: level math ----------
test('RMS/peak/dBFS: senyap, sinus, skala meter', () => {
  assert.equal(rmsDariSampel([]), 0);
  assert.equal(rmsDariSampel([0, 0, 0]), 0);
  assert.ok(Math.abs(rmsDariSampel([1, -1, 1, -1]) - 1) < 1e-9);
  assert.ok(Math.abs(rmsDariSampel([0.5, -0.5]) - 0.5) < 1e-9);
  assert.equal(peakDariSampel([0.1, -0.9, 0.3]), 0.9);
  assert.equal(dbfsDariAmplitudo(0), -100);
  assert.ok(Math.abs(dbfsDariAmplitudo(1)) < 1e-9);
  assert.ok(Math.abs(dbfsDariAmplitudo(0.5) - -6.0206) < 0.001);
  assert.ok(Math.abs(dbfsDariAmplitudo(0.1) - -20) < 1e-9);
  assert.equal(formatDbfs(-100), 'senyap');
  assert.equal(formatDbfs(-12.34), '−12,3 dBFS');
  assert.equal(persenMeter(-60), 0);
  assert.equal(persenMeter(0), 100);
  assert.equal(persenMeter(-24), 60);
  assert.equal(persenMeter(-6), 90);
});

test('zona level panduan berambang dinyatakan + clipping dari peak', () => {
  assert.equal(zonaLevel(-60, 0.001), 'senyap');
  assert.equal(zonaLevel(-50, 0.01), 'senyap');
  assert.equal(zonaLevel(-30, 0.05), 'pelan');
  assert.equal(zonaLevel(-24, 0.1), 'baik');
  assert.equal(zonaLevel(-12, 0.4), 'baik');
  assert.equal(zonaLevel(-6, 0.6), 'baik');
  assert.equal(zonaLevel(-3, 0.8), 'keras');
  assert.equal(zonaLevel(-12, 0.995), 'clipping',
    'peak menyentuh langit = clipping walau RMS baik');
});

test('noise floor persentil-10, bukti kurang = null', () => {
  assert.equal(noiseFloorDariDb([-50, -52]), null);
  const diam = Array.from({ length: 100 }, (_, i) => -60 + i * 0.1);
  assert.ok(Math.abs(noiseFloorDariDb(diam) - -59) < 0.2);
  assert.equal(noiseFloorDariDb(Array(20).fill(-52)), -52);
});

test('diagnosis mic berambang: clipping/bising/pelan/sehat/belum', () => {
  assert.match(diagnosisMic({ peakDbfsSesi: -1, noiseFloorDbfs: -55,
    clipping: true, pernahBicara: true }).judul, /Clipping/);
  assert.match(diagnosisMic({ peakDbfsSesi: -100, noiseFloorDbfs: null,
    clipping: false, pernahBicara: false }).judul, /Belum ada suara/);
  assert.match(diagnosisMic({ peakDbfsSesi: -10, noiseFloorDbfs: -35,
    clipping: false, pernahBicara: true }).judul, /bising/);
  assert.match(diagnosisMic({ peakDbfsSesi: -30, noiseFloorDbfs: -55,
    clipping: false, pernahBicara: true }).judul, /pelan/);
  assert.match(diagnosisMic({ peakDbfsSesi: -12, noiseFloorDbfs: -55,
    clipping: false, pernahBicara: true }).judul, /sehat/);
});

test('readout audio dari nilai aktual, kosong dinyatakan', () => {
  const penuh = readoutAudio({ sampleRate: 48000, channelCount: 1,
    echoCancellation: false, noiseSuppression: true, autoGainControl: undefined });
  assert.equal(penuh[0].nilai, '48.000 Hz');
  assert.equal(penuh[1].nilai, '1 (mono)');
  assert.equal(penuh[2].nilai, 'nonaktif');
  assert.equal(penuh[3].nilai, 'aktif');
  assert.equal(penuh[4].nilai, 'tidak dilaporkan browser');
  for (const b of readoutAudio({})) {
    assert.equal(b.nilai, 'tidak dilaporkan browser', b.label);
  }
  const h = { peakDbfsSesi: -12.3, noiseFloorDbfs: -52, clipping: false };
  assert.equal(ringkasanHasilMic(h),
    'Peak −12,3 dBFS · noise floor −52,0 dBFS · tanpa clipping');
  assert.match(detailHasilMic(h), /suara tidak disimpan/);
});

// ---------- Webcam: settings/fps/cahaya ----------
test('preset + constraint video ideal, deviceId exact menang', () => {
  assert.deepEqual(PRESET_RESOLUSI.map((p) => p.id),
    ['480p', '720p', '1080p', 'maksimal']);
  assert.equal(presetDariId('ngawur').id, '720p');
  assert.deepEqual(constraintVideo({ preset: presetDariId('1080p'),
    facingMode: 'environment' }),
    { width: { ideal: 1920 }, height: { ideal: 1080 },
      facingMode: { ideal: 'environment' } });
  assert.deepEqual(constraintVideo({ preset: presetDariId('maksimal'),
    deviceId: 'cam1', facingMode: 'user' }),
    { deviceId: { exact: 'cam1' } });
});

test('readout video aktual + diminta vs diberikan', () => {
  assert.equal(formatResolusi({ width: 1280, height: 720 }), '1280×720');
  assert.equal(formatResolusi({}), 'tidak dilaporkan browser');
  const r = readoutVideo({ width: 1280, height: 720, frameRate: 30,
    facingMode: 'user' }, 'Kamera Depan');
  assert.equal(r[0].nilai, '1280×720');
  assert.match(r[1].nilai, /30 fps \(dilaporkan browser\)/);
  assert.match(r[2].nilai, /depan/);
  assert.equal(r[3].nilai, 'Kamera Depan');
  for (const b of readoutVideo({}, '')) {
    assert.match(b.nilai, /tidak diekspos browser|tidak dilaporkan browser/, b.label);
  }
  assert.match(bandingResolusi(presetDariId('1080p'),
    { width: 1280, height: 720 }), /Diminta: 1920×1080 · Diberikan: 1280×720 — lebih rendah/);
  assert.match(bandingResolusi(presetDariId('720p'),
    { width: 1280, height: 720 }), /sesuai permintaan/);
  assert.match(bandingResolusi(presetDariId('maksimal'),
    { width: 640, height: 480 }), /Diminta: maksimal · Diberikan: 640×480/);
  assert.match(bandingResolusi(presetDariId('720p'), {}),
    /tidak dilaporkan browser/);
});

test('fps dari cap frame tampil + label metode', () => {
  const cap30 = Array.from({ length: 61 }, (_, i) => i * (1000 / 30));
  assert.ok(Math.abs(fpsDariCap(cap30) - 30) < 0.5);
  const cap60 = Array.from({ length: 121 }, (_, i) => i * (1000 / 60));
  assert.ok(Math.abs(fpsDariCap(cap60) - 60) < 0.5);
  assert.equal(fpsDariCap([0, 33, 66]), null, 'cap kurang = belum terukur');
  assert.match(labelMetodeFps('requestVideoFrameCallback'),
    /requestVideoFrameCallback/);
  assert.match(labelMetodeFps('requestAnimationFrame'),
    /fallback requestAnimationFrame/);
});

test('luminansi perkiraan berlabel + ringkasan tanpa wajah', () => {
  assert.equal(rataLuminansi([]), null);
  assert.ok(Math.abs(rataLuminansi([255, 255, 255, 255]) - 1) < 1e-9);
  assert.equal(rataLuminansi([0, 0, 0, 255]), 0);
  assert.match(labelCahaya(0.05).label, /gelap \(perkiraan\)/);
  assert.match(labelCahaya(0.05).saran, /hadapkan wajah ke sumber cahaya/i);
  assert.match(labelCahaya(0.95).label, /sangat terang/);
  assert.match(labelCahaya(0.5).label, /cukup/);
  assert.match(labelCahaya(null).label, /belum terukur/);
  assert.equal(ringkasanHasilWebcam({ resolusi: '1280×720',
    fpsTerukur: 29.6, presetLabel: '720p' }),
    '1280×720 · 30 fps terukur · diminta 720p');
  assert.match(detailHasilWebcam(), /tanpa gambar wajah/);
});

// ---------- Registry ----------
test('registry tes-mic spec §2.3: seoTitle/H1/meta/FAQ 5/keywords=tags', () => {
  const t = registry.find((x) => x.slug === 'tes-mic');
  assert.ok(t, 'tes-mic terdaftar');
  assert.equal(t.title, 'Tes Mikrofon');
  assert.equal(t.seoTitle, 'Tes Mic Online — Cek Mikrofon & Level Suara');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'tes-mic');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['tes mic', 'mic test', 'cek mikrofon', 'tes headset',
    'tes mic online tanpa aplikasi', 'cek mikrofon laptop dan headset',
    'mic tidak bunyi saat rapat']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /direkam atau dikirim/);
  assert.match(t.faq[1].q, /tidak terdeteksi/);
  assert.match(t.faq[2].q, /level mic yang baik/);
  assert.match(t.faq[3].q, /merekam suara/);
  assert.match(t.faq[4].q, /nama perangkat tidak muncul/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /tes mic/);
});

test('registry tes-webcam spec §2.4 + aritmetika 232/18 kategori 10', () => {
  const t = registry.find((x) => x.slug === 'tes-webcam');
  assert.ok(t, 'tes-webcam terdaftar');
  assert.equal(t.title, 'Tes Webcam');
  assert.equal(t.seoTitle, 'Tes Webcam Online — Cek Kamera, Resolusi & FPS');
  assert.equal(t.category, 'Tes Perangkat & Ketik');
  assert.equal(t.compiler, 'js');
  assert.equal(t.component, 'tes-webcam');
  assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
  for (const k of ['tes webcam', 'webcam test', 'cek kamera',
    'tes kamera laptop', 'tes webcam online tanpa aplikasi',
    'cek resolusi webcam 720p 1080p', 'kamera laptop tidak terdeteksi']) {
    assert.ok(t.keywords.includes(k), `keyword spec: ${k}`);
  }
  assert.equal(t.faq.length, 5);
  assert.match(t.faq[0].q, /direkam atau dikirim/);
  assert.match(t.faq[1].q, /resolusi terbaca lebih rendah/);
  assert.match(t.faq[2].q, /kamera hitam/);
  assert.match(t.faq[3].q, /merekam video/);
  assert.match(t.faq[4].q, /memindai QR/);
  assert.ok(t.howTo.length >= 3);
  const meta = metaDescription(t.description);
  assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${meta.length}`);
  assert.match(meta, /tes webcam/);
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Tes Perangkat & Ketik'), jumlahToolKategori('Tes Perangkat & Ketik'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Tes Perangkat & Ketik') >= 10,
    'kategori tidak menyusut dari 10 tool saat sprint ini');
});

test('gradien + glyph kedua tool unik ter-audit dua arah', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['tes-mic', '#06b6d4>#059669', '#059669>#06b6d4'],
    ['tes-webcam', '#155e75>#6d28d9', '#6d28d9>#155e75'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`),
      `gradien ${slug} delta D-9`);
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of ['tes-mic', 'tes-webcam']) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1,
      `glyph ${slug} unik`);
  }
});

test('sumber komponen: privasi konstruksi, tanpa rekam/fetch/foto', () => {
  const mc = readFileSync(
    join(root, 'src/components/tools/TesMicTool.astro'), 'utf8');
  for (const pola of ['data-mc-nyalakan', 'data-mc-berhenti', 'data-mc-wave',
    'data-mc-meter', 'data-mc-galat', 'data-mc-perangkat', 'data-mc-kartu',
    'data-mc-riwayat', 'getUserMedia', 'astro:before-swap', 'pagehide',
    'visibilitychange', 'level sesudah pemrosesan browser',
    'prefers-reduced-motion', ':global',
    '/tools/tes-webcam/', '/tools/screen-webcam-recorder/']) {
    assert.ok(mc.includes(pola), `mic memuat ${pola}`);
  }
  const wc = readFileSync(
    join(root, 'src/components/tools/TesWebcamTool.astro'), 'utf8');
  for (const pola of ['data-wc-nyalakan', 'data-wc-berhenti', 'data-wc-video',
    'data-wc-overlay', 'data-wc-preset', 'data-wc-ganti', 'data-wc-galat',
    'data-wc-perangkat', 'data-wc-kartu', 'data-wc-riwayat', 'getUserMedia',
    'requestVideoFrameCallback', 'astro:before-swap', 'pagehide',
    'visibilitychange', 'tanpa gambar wajah',
    'prefers-reduced-motion', ':global',
    '/tools/tes-mic/', '/tools/screen-webcam-recorder/',
    '/tools/qr-barcode-scanner/']) {
    assert.ok(wc.includes(pola), `webcam memuat ${pola}`);
  }
  for (const [nama, isi] of [['mic', mc], ['webcam', wc]]) {
    assert.ok(!isi.includes('fetch('), `${nama} tanpa fetch`);
    assert.ok(!isi.includes('MediaRecorder'),
      `${nama} tanpa perekam media di kode`);
    assert.equal(isi.split('getUserMedia({').length - 1, 1,
      `${nama} tepat satu titik panggilan getUserMedia (dari klik)`);
  }
  assert.ok(!/foto|ambil gambar/i.test(
    wc.replace(/tanpa (tombol )?foto|tidak ada tombol foto|bukan rekaman|tanpa gambar wajah/gi, '')),
    'webcam tanpa tombol foto v1 (delta D-3.4)');
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  assert.ok(slugPage.includes("'tes-mic': 'TesMicTool.astro'"));
  assert.ok(slugPage.includes("'tes-webcam': 'TesWebcamTool.astro'"));
  assert.match(slugPage, /'tes-mic': \[[^\]]*'tes-webcam'[^\]]*'screen-webcam-recorder'/);
  assert.match(slugPage,
    /'tes-webcam': \[[^\]]*'tes-mic'[^\]]*'screen-webcam-recorder'[^\]]*'qr-barcode-scanner'/);
});

// ---------- Pencarian dua jalur ----------
function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
  return registry
    .map((t) => {
      const title = t.title.toLowerCase();
      let s = 0;
      if (title.startsWith(q)) s = 3;
      else if (title.includes(q)) s = 2;
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category)
        .toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
const QUERIES = [
  ['tes mic', 'tes-mic'],
  ['mic test', 'tes-mic'],
  ['cek mikrofon', 'tes-mic'],
  ['tes headset', 'tes-mic'],
  ['tes webcam', 'tes-webcam'],
  ['webcam test', 'tes-webcam'],
  ['cek kamera', 'tes-webcam'],
  ['tes kamera laptop', 'tes-webcam'],
];
test('pencarian palet PER-6: posisi 0 kueri mic+webcam', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm PER-6: posisi 0 kueri mic+webcam', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-per6-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(
    process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
  require(tmp);
  const go = new globalThis.Go();
  const bytes = readFileSync(join(root, 'public/wasm', manifest['search']));
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(typeof globalThis.wasmRun, 'function');
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const search = (q) => {
    const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 12 }));
    assert.ok(res.ok, res.error);
    return JSON.parse(dec.decode(res.data)).hits;
  };
  for (const [q, expect] of QUERIES) {
    assert.equal(search(q)[0]?.id, expect,
      `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
  }
});

// ---------- Dist ----------
const DIST = join(root, 'dist');
const hasDist = existsSync(join(DIST, 'tools/tes-mic/index.html'))
  && existsSync(join(DIST, 'tools/tes-webcam/index.html'));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function htmlFiles() {
  const out = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) out.push(p);
    }
  })(DIST);
  return out;
}

test('dist PER-6: aritmetika 271 sitemap / 272 halaman, llms, kategori 10 kartu',
  { skip: !hasDist && 'dist tes-mic/tes-webcam belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-mic/')));
    assert.ok(locs.some((u) => u.endsWith('/tools/tes-webcam/')));
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.ok(llms.includes('/tools/tes-mic/'));
    assert.ok(llms.includes('/tools/tes-webcam/'));
    assert.match(llms, regexJumlahAlat());
    const kat = readFileSync(
      join(DIST, 'kategori/tes-perangkat-ketik/index.html'), 'utf8');
    for (const slug of ['tes-keyboard', 'typing-test', 'tes-reaksi',
      'tes-mouse', 'tes-layar', 'tes-refresh-rate', 'tes-mic', 'tes-webcam']) {
      assert.ok(kat.includes(`/tools/${slug}/`), `kategori memuat ${slug}`);
    }
  });

test('dist PER-6: FAQ tampil = schema = registry, title/meta/H1, tautan dua arah',
  { skip: !hasDist && 'dist tes-mic/tes-webcam belum dibangun' }, () => {
    for (const slug of ['tes-mic', 'tes-webcam']) {
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace('&', '&amp;')} | free-toolkits</title>`),
        `title ${slug}`);
      assert.match(html, new RegExp(`<h1[^>]*>${t.title}<\\/h1>`),
        `H1 ${slug}`);
      assert.ok(html.includes('Pratinjau lokal — tidak direkam, tidak dikirim.'),
        `label privasi tampil ${slug}`);
      assert.ok(!html.includes('MediaRecorder'),
        `halaman ${slug} tanpa perekam media`);
      const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
        .map((m) => norm(m[1]));
      assert.equal(faqBlok.length, 5, `FAQ tampil ${slug}`);
      const ld = [...html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd, `FAQPage schema ${slug}`);
      assert.equal(faqLd.mainEntity.length, 5);
      t.faq.forEach((f, i) => {
        assert.equal(faqLd.mainEntity[i].name, f.q);
        assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a);
        assert.ok(faqBlok[i].includes(norm(f.q)), `FAQ tampil ${slug} q${i}`);
        assert.ok(faqBlok[i].includes(norm(f.a).slice(0, 80)), `FAQ tampil ${slug} a${i}`);
      });
    }
    const mc = readFileSync(join(DIST, 'tools/tes-mic/index.html'), 'utf8');
    const wc = readFileSync(join(DIST, 'tools/tes-webcam/index.html'), 'utf8');
    assert.ok(mc.includes('/tools/tes-webcam/'), 'mic -> webcam');
    assert.ok(wc.includes('/tools/tes-mic/'), 'webcam -> mic');
    assert.ok(mc.includes('/tools/screen-webcam-recorder/'), 'mic -> recorder');
    assert.ok(wc.includes('/tools/screen-webcam-recorder/'), 'webcam -> recorder');
    assert.ok(wc.includes('/tools/qr-barcode-scanner/'), 'webcam -> scanner');
  });

test('dist PER-6: nol tautan mati, chunk lazy tanpa perekam, beranda bersih, CSP',
  { skip: !hasDist && 'dist tes-mic/tes-webcam belum dibangun' }, () => {
    const files = htmlFiles();
    const ada = new Set(files.map((f) => '/' + f.slice(DIST.length + 1)
      .replace(/index\.html$/, '')));
    ada.add('/');
    const mati = [];
    for (const f of files) {
      const html = readFileSync(f, 'utf8');
      for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
        const url = m[1];
        if (url.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(url)) continue;
        const normUrl = url.endsWith('/') ? url : url + '/';
        if (!ada.has(normUrl)) mati.push(`${f.slice(DIST.length)} -> ${url}`);
      }
    }
    assert.deepEqual(mati.slice(0, 10), [], 'nol tautan mati');

    const penanda = {
      'tes-mic': ['free.tes-mic.history.v1', 'Nyalakan mic'],
      'tes-webcam': ['free.tes-webcam.history.v1', 'Nyalakan kamera'],
    };
    for (const slug of ['tes-mic', 'tes-webcam']) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(!html.includes('.wasm'), `halaman ${slug} tanpa wasm`);
      const chunks = [...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)]
        .map((m) => m[1]);
      let chunkTool = null;
      for (const c of new Set(chunks)) {
        const isi = readFileSync(join(DIST, '_astro', c), 'utf8');
        if (penanda[slug].some((p) => isi.includes(p))) chunkTool = c;
        assert.ok(!isi.includes('MediaRecorder'),
          `chunk ${c} halaman ${slug} tanpa perekam media`);
      }
      assert.ok(chunkTool, `chunk ${slug} terpisah (lazy)`);
      const raw = statSync(join(DIST, '_astro', chunkTool)).size;
      const gz = gzipSync(readFileSync(join(DIST, '_astro', chunkTool))).length;
      console.log(`chunk ${slug} ${chunkTool}: ${raw} B raw / ${gz} B gzip`);
      for (const halaman of ['index.html', 'kategori/tes-perangkat-ketik/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      }
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
  });
