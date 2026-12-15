// Tes deploy statis sesudah pemisahan Game Nusantara (2026-12-15):
// deploy.py konektor custom.cloudflare-api dalam mode statis (tanpa
// --worker-entry) wajib: _headers/_redirects lewat assets.config
// (bukan manifest), tanpa run_worker_first/binding API, dan secret
// dormant dipertahankan (keep_bindings) agar tidak terhapus versi baru.
// Jalankan: node --test tests/deploy-static.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';

const deployPy = join(homedir(), 'workspace/custom-connectors/custom.cloudflare-api/bin/deploy.py');

test('deploy statis: _headers/_redirects via assets.config, secret dormant dipertahankan', () => {
  assert.ok(existsSync(deployPy), `deploy.py tidak ada: ${deployPy}`);
  const dist = mkdtempSync(join(tmpdir(), 'ftk-dist-'));
  writeFileSync(join(dist, 'index.html'), '<!doctype html><title>x</title>');
  writeFileSync(join(dist, '_headers'), "/*\n  Content-Security-Policy: default-src 'self'\n");
  writeFileSync(join(dist, '_redirects'), '/tools/ular-klasik/ / 301\n');
  const out = execFileSync('python3', [deployPy, dist, 'free-toolkits', '--dry-run'], { encoding: 'utf8' });
  const rencana = JSON.parse(out.trim().split('\n').at(-1));
  assert.deepEqual(rencana.special.sort(), ['_headers', '_redirects']);
  assert.deepEqual(rencana.manifest_keys, ['/index.html'], '_headers/_redirects tidak boleh jadi aset');
  const config = rencana.metadata.assets.config;
  assert.match(config._headers, /Content-Security-Policy/);
  assert.match(config._redirects, /\/tools\/ular-klasik\/ \/ 301/);
  assert.equal(config.run_worker_first, undefined, 'statis murni: tidak ada /api/*');
  assert.deepEqual(rencana.metadata.bindings, [{ name: 'ASSETS', type: 'assets' }]);
  assert.deepEqual(rencana.metadata.keep_bindings, ['secret_text', 'secret_key'],
    'secret dormant wajib dipertahankan deploy statis');
  assert.deepEqual(rencana.worker_modules, []);
  assert.deepEqual(rencana.secrets_planned, []);
});
