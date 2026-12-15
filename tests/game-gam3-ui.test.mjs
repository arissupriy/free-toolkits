// Tes GAM-3 permukaan UI/auth statis: CSP Turnstile hanya di
// /akun/ + game cloud-opsional (halaman lain utuh), registry
// sinkron GAME_IDS worker + FULL_RELOAD_SLUGS, aritmetika
// 266/19/287/288 dari dist, chunk game ≤60 KB gzip, beranda nol
// chunk game/akun, copy retensi jujur di halaman akun.
// Jalankan sesudah build: node --test tests/game-gam3-ui.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { GAME_IDS } from '../worker/api-core.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');

test('GAM-3 CSP: challenges.cloudflare.com hanya blok permukaan auth', () => {
  const headers = read('public/_headers');
  const blok = headers.split(/\n(?=\/)/);
  const auth = blok.filter((b) => b.startsWith('/')
    && /Content-Security-Policy:.*challenges\.cloudflare\.com/.test(b));
  assert.equal(auth.length, 2, 'tepat dua blok auth');
  assert.ok(auth.some((b) => b.startsWith('/akun/*')));
  assert.ok(auth.some((b) => b.startsWith('/tools/ular-klasik/*')));
  for (const b of auth) {
    assert.match(b, /script-src[^;]*https:\/\/challenges\.cloudflare\.com/);
    assert.match(b, /frame-src[^;]*https:\/\/challenges\.cloudflare\.com/);
    assert.match(b, /connect-src 'self' blob: data:;/, 'connect-src tidak dilonggarkan');
    assert.match(b, /frame-ancestors 'none'/);
  }
  const global = blok.find((b) => b.startsWith('/*'));
  assert.ok(global && !global.includes('challenges.cloudflare.com'),
    'CSP global utuh tanpa Turnstile');
});

test('GAM-3 registry cloud-opsional sinkron worker + full-reload + _headers', () => {
  const berkas = readdirSync(join(root, 'src/content/tools'))
    .filter((f) => f.endsWith('.json'));
  const cloud = berkas.map((f) => f.replace(/\.json$/, ''))
    .filter((slug) => JSON.parse(read(`src/content/tools/${slug}.json`))
      .game?.simpan === 'cloud-opsional');
  assert.deepEqual(cloud.sort(), [...GAME_IDS].sort());
  const site = read('src/lib/site.ts');
  const headers = read('public/_headers');
  for (const slug of cloud) {
    assert.ok(site.includes(`'${slug}'`), `${slug} di FULL_RELOAD_SLUGS`);
    assert.ok(headers.includes(`/tools/${slug}/*`), `${slug} blok CSP auth`);
  }
});

test('GAM-3 aritmetika dari dist: 266 entri/19 kategori/sitemap 287/build 288', () => {
  assert.ok(existsSync(join(root, 'dist/index.html')), 'build dulu');
  const registry = readdirSync(join(root, 'src/content/tools'))
    .filter((f) => f.endsWith('.json'));
  assert.equal(registry.length, 266);
  const kategori = new Set(registry.map((f) =>
    JSON.parse(read(`src/content/tools/${f}`)).category));
  assert.equal(kategori.size, 19);
  const sitemap = read('dist/sitemap.xml');
  assert.equal((sitemap.match(/<loc>/g) ?? []).length, 287);
  assert.ok(sitemap.includes('/akun/'), 'halaman akun di sitemap');
  const html = [];
  const jalan = (dir) => {
    for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (e.isDirectory()) jalan(join(dir, e.name));
      else if (e.name.endsWith('.html')) html.push(join(dir, e.name));
    }
  };
  jalan('dist');
  assert.equal(html.length, 288, '287 sitemap + 404');
  assert.ok(existsSync(join(root, 'dist/akun/index.html')));
});

test('GAM-3 chunk: game ≤60 KB gzip, beranda nol chunk game/akun', () => {
  const chunkDari = (page) => [...new Set(
    [...read(page).matchAll(/\/_astro\/[^"]+\.js/g)].map((m) => m[0]))];
  const ular = chunkDari('dist/tools/ular-klasik/index.html')
    .filter((c) => c.includes('UlarKlasik'));
  assert.equal(ular.length, 1);
  const gzip = gzipSync(readFileSync(join(root, 'dist', ular[0]))).length;
  assert.ok(gzip <= 60 * 1024, `chunk Ular ${gzip} B gzip`);
  const beranda = chunkDari('dist/index.html').join(' ');
  assert.ok(!/UlarKlasik|akun\.astro/.test(beranda),
    'beranda tanpa chunk game/API');
});

test('GAM-3 copy jujur: retensi 90 hari + Time Travel + kode hilang', () => {
  const akun = read('src/lib/game/akun-main.ts');
  assert.match(akun, /90 hari/);
  assert.match(akun, /Time Travel/);
  assert.match(akun, /jendela 7 hari/);
  assert.match(akun, /tanpa email, nama, atau nomor telepon/);
  const panel = read('src/lib/game/sync-ui.ts');
  assert.match(panel, /Hanya ditampilkan SEKALI/);
  assert.match(panel, /Tidak ada yang ditimpa sebelum kamu memilih/);
  const ular = JSON.parse(read('src/content/tools/ular-klasik.json'));
  assert.equal(ular.faq.length, 5);
  assert.deepEqual(ular.keywords, ular.tags);
  assert.match(ular.description, /sinkronisasi opsional berkode anonim/);
});

// Pencarian posisi 0 dua jalur (palet + wasm) untuk kueri game.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { searchTerms } from '../src/lib/search-terms.ts';

const registrySemua = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(read(`src/content/tools/${f}`)) }));
function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
  return registrySemua.map((t) => {
    const title = t.title.toLowerCase(); let s = 0;
    if (title.startsWith(q)) s = 3; else if (title.includes(q)) s = 2;
    else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category)
      .toLowerCase().includes(q)) s = 1;
    return { slug: t.slug, score: s, title: t.title };
  }).filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
const KUERI_GAME = [
  ['game ular', 'ular-klasik'],
  ['ular klasik', 'ular-klasik'],
  ['game ular online', 'ular-klasik'],
];
test('GAM-3 pencarian palet: game ular posisi 0', () => {
  for (const [q, e] of KUERI_GAME) {
    assert.equal(paletteSearch(q)[0]?.slug, e,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('GAM-3 pencarian wasm: game ular posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(read('src/generated/wasm-manifest.json'));
  const tmp = `/tmp/glue-gam3-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(
    join(process.env.HOME, '.local/toolchains/tinygo/targets/wasm_exec.js'), 'utf8'));
  require(tmp);
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(
    readFileSync(join(root, 'public/wasm', manifest.search)), go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  const enc = new TextEncoder(); const dec = new TextDecoder();
  const search = (q) => {
    const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 12 }));
    assert.ok(res.ok, res.error);
    return JSON.parse(dec.decode(res.data)).hits;
  };
  for (const [q, e] of KUERI_GAME) {
    assert.equal(search(q)[0]?.id, e,
      `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
  }
});

test('GAM-3 nol tautan mati internal dari halaman akun + ular', () => {
  for (const page of ['dist/akun/index.html', 'dist/tools/ular-klasik/index.html']) {
    const hrefs = [...read(page).matchAll(/href="(\/[^"#]*)"/g)].map((m) => m[1]);
    for (const href of new Set(hrefs)) {
      const bersih = href.split('?')[0];
      const kandidat = bersih.endsWith('/')
        ? join(root, 'dist', bersih, 'index.html')
        : join(root, 'dist', bersih);
      assert.ok(existsSync(kandidat), `${page} -> ${href} mati`);
    }
  }
});

test('GAM-3 form Turnstile: submit ter-gate token + status lokal aria-live', () => {
  // Regresi defect cek live 15 Des: pesan anti-bot jauh di bawah
  // lipatan + tombol aktif sebelum verifikasi. Kedua permukaan
  // (halaman akun + panel sync) wajib pola yang sama.
  for (const berkas of ['src/lib/game/akun-main.ts', 'src/lib/game/sync-ui.ts']) {
    const src = read(berkas);
    assert.match(src, /role', 'status'/, `${berkas} status role=status`);
    assert.match(src, /aria-live', 'polite'/, `${berkas} status aria-live`);
    assert.match(src, /Selesaikan verifikasi anti-bot untuk mengaktifkan tombol/,
      `${berkas} petunjuk gating berdampingan widget`);
    assert.match(src, /disabled = !t/, `${berkas} tombol mengikuti token`);
    assert.doesNotMatch(src, /catatan\.textContent = 'Selesaikan verifikasi anti-bot dulu/,
      `${berkas} pesan anti-bot tidak lagi ke catatan global jauh`);
  }
});
