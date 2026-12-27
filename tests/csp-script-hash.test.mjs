// Audit unggahan 2026-12-23 unit 4: script-src tanpa 'unsafe-inline',
// diganti hash sha256 tiap script inline eksekusi di dist. Tes ini
// penjaganya: script inline berubah -> hash berubah -> tes merah sampai
// _headers diperbarui (jangan longgarkan kembali ke unsafe-inline).
// Ekstraksi: script nyata Astro selalu diawali '>' di HTML minified;
// '<script>' di dalam nilai atribut kamus i18n (didahului spasi/;) bukan
// script eksekusi dan sengaja dilewati.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function inlineHashes() {
  const hashes = new Set();
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) {
        const html = readFileSync(p, 'utf8');
        for (const m of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
          if (/\bsrc=/.test(m[1]) || html[m.index - 1] !== '>') continue;
          const type = m[1].match(/type="([^"]*)"/)?.[1];
          if (type && type !== 'module' && type !== 'text/javascript') continue;
          if (!m[2].trim()) continue;
          hashes.add('sha256-' + createHash('sha256').update(m[2]).digest('base64'));
        }
      }
    }
  };
  walk(join(root, 'dist'));
  return hashes;
}

test('CSP script-src: hash persis set script inline dist, tanpa unsafe-inline', () => {
  const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
  const cspLines = headers.split('\n').filter((l) => l.includes('Content-Security-Policy:'));
  assert.equal(cspLines.length, 7, 'tujuh blok CSP (global + reachability ID/EN + studio-3d ID/EN + arena-ai ID/EN)');
  const expected = inlineHashes();
  assert.ok(expected.size > 0, 'tidak ada script inline terdeteksi');
  for (const line of cspLines) {
    const scriptSrc = line.match(/script-src ([^;]+);/)?.[1] ?? '';
    assert.ok(!scriptSrc.includes("'unsafe-inline'"), `script-src masih unsafe-inline: ${scriptSrc}`);
    const listed = new Set([...scriptSrc.matchAll(/'(sha256-[^']+)'/g)].map((m) => m[1]));
    assert.deepEqual([...listed].sort(), [...expected].sort(),
      'hash di _headers != set script inline dist — perbarui hash, jangan longgarkan');
    assert.ok(line.includes("style-src 'self' 'unsafe-inline'"), 'style-src tetap unsafe-inline (atribut gaya)');
  }
});

test('CSP worker-src data: hanya halaman studio-3d (Fase 8 Spark)', () => {
  const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
  const blocks = headers.split(/\n(?=\/)/).filter((b) => b.includes('Content-Security-Policy:'));
  const byPath = new Map(blocks.map((b) => [
    b.split('\n')[0].trim(),
    b.split('\n').find((l) => l.includes('Content-Security-Policy:')).trim(),
  ]));
  const global = byPath.get('/*');
  assert.ok(global && !/worker-src[^;]*data:/.test(global), 'CSP global tanpa worker-src data:');
  for (const path of ['/tools/studio-3d/*', '/en/tools/studio-3d/*']) {
    const csp = byPath.get(path);
    assert.ok(csp, `blok CSP ${path} ada`);
    assert.ok(csp.includes("worker-src 'self' blob: data:;"), `${path} worker-src data: untuk worker Spark`);
    // Satu-satunya delta dari global adalah worker-src itu.
    assert.equal(csp.replace("worker-src 'self' blob: data:;", "worker-src 'self' blob:;"), global,
      `${path} berbeda dari global selain worker-src`);
  }
  for (const [path, csp] of byPath) {
    if (path.includes('studio-3d')) continue;
    assert.ok(!/worker-src[^;]*data:/.test(csp), `${path} tidak boleh worker-src data:`);
  }
});

test('CSP connect-src wss: hanya halaman arena-ai (battle online)', () => {
  const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
  const blocks = headers.split(/\n(?=\/)/).filter((b) => b.includes('Content-Security-Policy:'));
  const byPath = new Map(blocks.map((b) => [
    b.split('\n')[0].trim(),
    b.split('\n').find((l) => l.includes('Content-Security-Policy:')).trim(),
  ]));
  const global = byPath.get('/*');
  assert.ok(global && !global.includes('wss:'), 'CSP global tanpa wss:');
  for (const path of ['/tools/arena-ai/*', '/en/tools/arena-ai/*']) {
    const csp = byPath.get(path);
    assert.ok(csp, `blok CSP ${path} ada`);
    assert.ok(csp.includes("connect-src 'self' blob: data: wss://arc.ai.id;"),
      `${path} connect-src wss arc.ai.id untuk ruang battle`);
    // Satu-satunya delta dari global adalah wss itu.
    assert.equal(csp.replace(' wss://arc.ai.id;', ';'), global,
      `${path} berbeda dari global selain wss`);
  }
  for (const [path, csp] of byPath) {
    if (path.includes('arena-ai')) continue;
    assert.ok(!csp.includes('wss:'), `${path} tidak boleh wss:`);
  }
});
