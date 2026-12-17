// Tes Sprint TAM-13 (Fase 6): video-ke-gif §5.7.3 +
// video-ke-mp3 §5.7.5 (265/18/284/285, census 849).
// Unit: cap/validasi GIF video (durasi/bingkai/
// anggaran piksel), timestamp bingkai, dimensi tanpa
// upscale, perkiraan audio MP3/WAV/Opus, salin trek
// cocok codec, akumulator peaks waveform streaming.
// BUKTI dependensi: @mediabunny/mp3-encoder pin eksak
// 1.66.6 menyamai mediabunny, LAME LGPL-2.0-or-later
// di tarball (licenses/lame/COPYING), bundle min
// 474.684 B, notice public/licenses + mp3dev.org.
// Registry keywords=tags FAQ 5 gradien D-11/glyph;
// pencarian dua jalur posisi 0; dist aritmetika/
// FAQ=schema/silang dua arah termasuk tautan tertunda
// TAM-12/nol tautan mati/chunk LAME lazy hanya rantai
// video-ke-mp3/CSP utuh. Smoke nyata:
// tam-tam13-smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buatAkumulatorPeaks, dimensiGifVideo, jumlahBingkaiGif,
  perkiraanAudio, salinAudioCocok, validasiGifVideo,
  waktuBingkaiGif, MP3_BITRATE_KBPS, OPUS_BITRATE_KBPS,
} from '../src/lib/tambahan-pipeline/video.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const enc = new TextEncoder(); const dec = new TextDecoder();

test('GIF video: jumlah + timestamp bingkai dari fps', () => {
  assert.equal(jumlahBingkaiGif(5, 12), 60);
  assert.equal(jumlahBingkaiGif(0.1, 5), 2);
  const w = waktuBingkaiGif(1.5, 2, 10);
  assert.equal(w.length, 20);
  assert.equal(w[0], 1.5);
  assert.ok(Math.abs(w[19] - 3.4) < 1e-9);
});

test('GIF video: dimensi chip tanpa upscale, cap lebar 640', () => {
  assert.deepEqual(dimensiGifVideo(1920, 1080, 480), { lebar: 480, tinggi: 270 });
  assert.deepEqual(dimensiGifVideo(1920, 1080, 640), { lebar: 640, tinggi: 360 });
  assert.deepEqual(dimensiGifVideo(320, 240, 640), { lebar: 320, tinggi: 240 });
  assert.deepEqual(dimensiGifVideo(1080, 1920, 320), { lebar: 320, tinggi: 569 });
});

test('GIF video: validasi cap durasi/bingkai/anggaran piksel', () => {
  const ok = validasiGifVideo({ durasiDtk: 5, fps: 12, lebar: 480, tinggi: 270 });
  assert.equal(ok.bingkai, 60);
  assert.deepEqual(ok.masalah, []);
  assert.ok(ok.perkiraan > 3_000_000 && ok.perkiraan < 4_500_000);
  const panjang = validasiGifVideo({ durasiDtk: 25, fps: 12, lebar: 480, tinggi: 270 });
  assert.ok(panjang.masalah.some((m) => m.includes('20 detik')));
  const banyak = validasiGifVideo({ durasiDtk: 15, fps: 24, lebar: 320, tinggi: 180 });
  assert.ok(banyak.masalah.some((m) => m.includes('240 bingkai')));
  const gemuk = validasiGifVideo({ durasiDtk: 10, fps: 24, lebar: 640, tinggi: 640 });
  assert.ok(gemuk.masalah.some((m) => m.includes('anggaran memori')));
});

test('audio: perkiraan MP3/Opus dari bitrate, WAV PCM 16-bit', () => {
  assert.equal(perkiraanAudio({
    format: 'mp3', bitrateKbps: 128, durasiDtk: 60, sampleRate: 48000, kanal: 2,
  }), 960_000);
  assert.equal(perkiraanAudio({
    format: 'opus', bitrateKbps: 96, durasiDtk: 60, sampleRate: 48000, kanal: 2,
  }), 720_000);
  assert.equal(perkiraanAudio({
    format: 'wav', bitrateKbps: 0, durasiDtk: 60, sampleRate: 48000, kanal: 2,
  }), 48000 * 2 * 2 * 60);
  assert.deepEqual([...MP3_BITRATE_KBPS], [96, 128, 192, 320]);
  assert.deepEqual([...OPUS_BITRATE_KBPS], [64, 96, 128, 192]);
});

test('audio: salin trek hanya bila codec sumber cocok tujuan', () => {
  assert.equal(salinAudioCocok('mp3', 'mp3'), true);
  assert.equal(salinAudioCocok('aac', 'mp3'), false);
  assert.equal(salinAudioCocok('opus', 'opus'), true);
  assert.equal(salinAudioCocok('vorbis', 'opus'), false);
  assert.equal(salinAudioCocok('pcm-s16', 'wav'), true);
  assert.equal(salinAudioCocok('flac', 'wav'), false);
  assert.equal(salinAudioCocok(null, 'mp3'), false);
});

test('waveform: akumulator peaks streaming per bucket', () => {
  const ak = buatAkumulatorPeaks(2, 4);
  const sr = 8000;
  const kanal = new Float32Array(sr).fill(0.1);
  kanal[100] = 0.9; // bucket 0 (0-0,5 dtk)
  kanal[sr - 10] = -0.5; // bucket 1 (0,5-1 dtk)
  ak.tambah(0, [kanal], sr);
  const kanal2 = new Float32Array(sr).fill(0.2);
  ak.tambah(1, [kanal2, new Float32Array(sr).fill(0.7)], sr);
  const peaks = ak.hasil();
  assert.equal(peaks.length, 4);
  assert.ok(Math.abs(peaks[0] - 0.9) < 1e-6, `bucket0 ${peaks[0]}`);
  assert.ok(Math.abs(peaks[1] - 0.5) < 1e-6, `bucket1 ${peaks[1]}`);
  assert.ok(Math.abs(peaks[2] - 0.7) < 1e-6, `bucket2 ${peaks[2]}`);
  assert.ok(peaks.every((p) => p <= 1));
});

test('BUKTI @mediabunny/mp3-encoder 1.66.6: pin, LAME LGPL, ukuran bundle', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['@mediabunny/mp3-encoder'], '1.66.6');
  assert.equal(pkg.dependencies.mediabunny, '1.66.6');
  const nm = join(root, 'node_modules/@mediabunny/mp3-encoder');
  const pkgNm = JSON.parse(readFileSync(join(nm, 'package.json'), 'utf8'));
  assert.equal(pkgNm.version, '1.66.6');
  assert.equal(pkgNm.license, 'MPL-2.0');
  const copying = readFileSync(join(nm, 'licenses/lame/COPYING'), 'utf8');
  assert.ok(copying.includes('GNU LIBRARY GENERAL PUBLIC LICENSE'));
  assert.ok(copying.includes('Version 2, June 1991'));
  const readme = readFileSync(join(nm, 'README.md'), 'utf8');
  assert.ok(readme.includes('LGPL v2 or later'));
  assert.ok(readme.includes('LAME 3.100'));
  const bundle = statSync(join(nm, 'dist/bundles/mediabunny-mp3-encoder.min.mjs'));
  assert.equal(bundle.size, 474_684);
  const notice = readFileSync(
    join(root, 'public/licenses/lame-LGPL-2.0-or-later.txt'), 'utf8');
  assert.ok(notice.includes('www.mp3dev.org'));
  assert.ok(notice.includes('LGPL-2.0-or-later'));
  assert.ok(notice.includes('GNU LIBRARY GENERAL PUBLIC LICENSE'));
  assert.ok(notice.includes('lame.sourceforge.io'));
  const mp3Engine = readFileSync(
    join(root, 'src/lib/tambahan-pipeline/mp3-engine.ts'), 'utf8');
  assert.ok(mp3Engine.includes("import('@mediabunny/mp3-encoder')"));
  assert.ok(!/from '@mediabunny\/mp3-encoder'/.test(mp3Engine),
    'impor LAME harus dinamis/lazy');
  const videoEngine = readFileSync(
    join(root, 'src/lib/tambahan-pipeline/video-engine.ts'), 'utf8');
  assert.ok(!videoEngine.includes('mp3-encoder'),
    'engine bersama tidak boleh menarik chunk LAME');
});

test('registry TAM-13: 265/18, Audio/Video 13, keywords=tags, FAQ 5', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(
    registry.filter((t) => t.category === 'Audio, Video & Media Lokal').length,
    jumlahToolKategori('Audio, Video & Media Lokal'), 'jumlah tool kategori dinamis dari registry');
  assert.ok(jumlahToolKategori('Audio, Video & Media Lokal') >= 13,
    'kategori tidak menyusut dari 13 tool saat sprint ini');
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  for (const slug of ['video-ke-gif', 'video-ke-mp3']) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Audio, Video & Media Lokal');
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 100 && meta.length <= 170, `${slug} meta ${meta.length}`);
    assert.ok(glyphs.includes(`'${slug}':`), `glyph ${slug}`);
  }
  assert.ok(cats.includes("'video-ke-gif': ['#ec4899', '#a21caf']"));
  assert.ok(cats.includes("'video-ke-mp3': ['#8b5cf6', '#be185d']"));
  assert.ok(cats.includes('{n} tool gratis untuk audio, video'));
  const vg = readFileSync(join(root, 'src/components/tools/VideoKeGifTool.astro'), 'utf8');
  const vm = readFileSync(join(root, 'src/components/tools/VideoKeMp3Tool.astro'), 'utf8');
  assert.ok(vg.includes('/licenses/mediabunny-MPL-2.0.txt'));
  assert.ok(vg.includes('/licenses/gifenc-MIT.txt'));
  assert.ok(vg.includes('256 warna'), 'kuantisasi dinyatakan');
  assert.ok(vm.includes('/licenses/mediabunny-MPL-2.0.txt'));
  assert.ok(vm.includes('/licenses/lame-LGPL-2.0-or-later.txt'));
  assert.ok(vm.includes('www.mp3dev.org'), 'pengakuan LAME');
  assert.ok(vm.includes("import('../../lib/tambahan-pipeline/mp3-engine.ts')"),
    'LAME dimuat dinamis hanya saat ekspor MP3');
  assert.ok(vm.includes('bukan janji kualitas'), 'bitrate jujur');
  for (const [nama, isi] of [['video-ke-gif', vg], ['video-ke-mp3', vm]]) {
    assert.ok(!/console\.(log|info|debug)/.test(isi), nama);
    assert.ok(isi.includes('tidak diunggah'), nama);
  }
});

function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
  return registry.map((t) => { const title = t.title.toLowerCase(); let s = 0;
      if (title.startsWith(q)) s = 3; else if (title.includes(q)) s = 2;
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title }; })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
const QUERIES = [
  ['video ke gif', 'video-ke-gif'], ['mp4 to gif', 'video-ke-gif'],
  ['buat gif dari video', 'video-ke-gif'], ['convert video gif', 'video-ke-gif'],
  ['gif maker video', 'video-ke-gif'],
  ['video ke mp3', 'video-ke-mp3'], ['mp4 to mp3', 'video-ke-mp3'],
  ['ekstrak audio video', 'video-ke-mp3'], ['convert video mp3', 'video-ke-mp3'],
  ['ambil suara video', 'video-ke-mp3'],
];
test('pencarian palet TAM-13: posisi 0', () => {
  for (const [q, e] of QUERIES)
    assert.equal(paletteSearch(q)[0]?.slug, e, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
});
test('pencarian wasm TAM-13: posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam13-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
  require(tmp);
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(
    readFileSync(join(root, 'public/wasm', manifest.search)), go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++)
    await new Promise((r) => setTimeout(r, 10));
  const search = (q) => { const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 12 }));
    assert.ok(res.ok, res.error); return JSON.parse(dec.decode(res.data)).hits; };
  for (const [q, e] of QUERIES)
    assert.equal(search(q)[0]?.id, e, `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
});

// ---------- Dist ----------
const DIST = join(root, 'dist');
const hasDist = ['video-ke-gif', 'video-ke-mp3']
  .every((s) => existsSync(join(DIST, `tools/${s}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function walkFiles(d, ext) { const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, ext));
    else if (e.name.endsWith(ext)) out.push(p); } return out; }

test('dist TAM-13: aritmetika 284/285, llms, FAQ=schema, silang dua arah',
  { skip: !hasDist && 'dist TAM-13 belum dibangun' }, () => {
    const locs = [...readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
      .matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.equal(walkFiles(DIST, '.html').length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    for (const slug of ['video-ke-gif', 'video-ke-mp3']) {
      assert.ok(locs.some((u) => u.endsWith(`/tools/${slug}/`)), slug);
      assert.ok(llms.includes(`/tools/${slug}/`), `llms ${slug}`);
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace(/&/g, '&amp;')} | free-toolkits</title>`), `title ${slug}`);
      const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
        .map((m) => norm(m[1]));
      assert.equal(faqBlok.length, 5, `FAQ tampil ${slug}`);
      const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd && faqLd.mainEntity.length === 5, `FAQPage ${slug}`);
      t.faq.forEach((f, i) => {
        assert.equal(faqLd.mainEntity[i].name, f.q);
        assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a);
        assert.ok(faqBlok[i].includes(norm(f.q)));
      });
      assert.ok(html.includes('Engine &amp; lisensi'), `lisensi ${slug}`);
    }
    const pasangan = {
      'video-ke-gif': ['buat-gif', 'potong-video', 'video-frame-extractor', 'kompres-video'],
      'video-ke-mp3': ['audio-trimmer', 'potong-video', 'kompres-video'] };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    // Tautan balik, termasuk yang tertunda sejak TAM-12.
    for (const [saudara, slug] of [['buat-gif', 'video-ke-gif'],
      ['potong-video', 'video-ke-gif'], ['video-frame-extractor', 'video-ke-gif'],
      ['kompres-video', 'video-ke-gif'], ['audio-trimmer', 'video-ke-mp3'],
      ['potong-video', 'video-ke-mp3'], ['kompres-video', 'video-ke-mp3']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
    assert.ok(existsSync(join(DIST, 'licenses/lame-LGPL-2.0-or-later.txt')));
    const vmHtml = readFileSync(join(DIST, 'tools/video-ke-mp3/index.html'), 'utf8');
    assert.ok(vmHtml.includes('/licenses/lame-LGPL-2.0-or-later.txt'));
    assert.ok(vmHtml.includes('https://www.mp3dev.org'));
  });

test('dist TAM-13: nol tautan mati, chunk LAME lazy, CSP utuh',
  { skip: !hasDist && 'dist TAM-13 belum dibangun' }, () => {
    const files = walkFiles(DIST, '.html');
    const ada = new Set(files.map((f) => '/' + f.slice(DIST.length + 1).replace(/index\.html$/, '')));
    ada.add('/');
    const mati = [];
    for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#?]*)"/g)) {
      const url = m[1];
      if (url.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(url)) continue;
      if (!ada.has(url.endsWith('/') ? url : url + '/')) mati.push(`${f} -> ${url}`);
    }
    assert.deepEqual(mati.slice(0, 10), [], 'nol tautan mati');
    // Chunk LAME: tepat satu berkas JS memuat penanda LAME,
    // tidak dirujuk HTML mana pun (impor dinamis), dan
    // hanya dirujuk chunk rantai video-ke-mp3.
    const jsFiles = walkFiles(join(DIST, '_astro'), '.js');
    // Penanda registerMp3Encoder membedakan dari chunk
    // lamejs lama (lame.all.*) milik tool audio existing.
    const lameChunks = jsFiles.filter((f) =>
      readFileSync(f, 'utf8').includes('registerMp3Encoder')
      && readFileSync(f, 'utf8').includes('LAME encoding library'));
    assert.equal(lameChunks.length, 1,
      `chunk LAME: ${lameChunks.map((f) => f.split('/').pop())}`);
    const lameName = lameChunks[0].split('/').pop();
    const lameSize = statSync(lameChunks[0]).size;
    assert.ok(lameSize > 300_000 && lameSize < 700_000,
      `ukuran chunk LAME ${lameSize}`);
    for (const f of files) {
      assert.ok(!readFileSync(f, 'utf8').includes(lameName),
        `${f} tidak boleh merujuk chunk LAME langsung`);
    }
    const perujuk = jsFiles.filter((f) => f !== lameChunks[0]
      && readFileSync(f, 'utf8').includes(lameName));
    assert.ok(perujuk.length >= 1, 'chunk LAME dirujuk rantai impor dinamis');
    for (const halaman of ['index.html', 'kategori/audio-video-media-lokal/index.html',
      'tools/buat-gif/index.html', 'tools/potong-video/index.html',
      'tools/video-ke-gif/index.html', 'tools/kompres-video/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      for (const r of perujuk) {
        assert.ok(!h.includes(r.split('/').pop()),
          `${halaman} tanpa rantai chunk LAME`);
      }
    }
    for (const halaman of ['index.html', 'kategori/audio-video-media-lokal/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      assert.ok(!/_astro\/[^"']*(video-engine|gif-engine|gif-worker|mp3-engine)/.test(h),
        `${halaman} tanpa chunk TAM-13`);
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"));
    assert.ok(headers.includes("default-src 'self';"));
    assert.ok(headers.includes("worker-src 'self' blob:;"));
    assert.ok(headers.includes("'wasm-unsafe-eval'"));
  });
