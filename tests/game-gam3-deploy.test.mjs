// Tes GAM-3 perluasan deploy.py (konektor custom.cloudflare-api,
// di luar repo): dry-run tanpa jaringan membuktikan jalur statis
// tidak regresi (metadata persis perilaku lama), jalur API
// menambah run_worker_first /api/* + binding D1 + var publik +
// keep_bindings, _headers tidak masuk manifest, dan var terlarang
// (bypass Turnstile/pepper/secret sebagai plain_text) ditolak.
// Jalankan: node --test tests/game-gam3-deploy.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const DEPLOY = join(homedir(), 'workspace/custom-connectors/custom.cloudflare-api/bin/deploy.py');

function distFixture() {
  const dist = mkdtempSync(join(tmpdir(), 'gn-dist-'));
  writeFileSync(join(dist, 'index.html'), '<h1>tes</h1>');
  writeFileSync(join(dist, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n');
  mkdirSync(join(dist, 'tools', 'ular-klasik'), { recursive: true });
  writeFileSync(join(dist, 'tools', 'ular-klasik', 'index.html'), '<p>ular</p>');
  return dist;
}
function dryRun(args) {
  const out = execFileSync('python3', [DEPLOY, ...args, '--dry-run'],
    { encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').at(-1));
}

test('GAM-3 deploy.py ada di konektor', () => {
  assert.ok(existsSync(DEPLOY), DEPLOY);
});

test('GAM-3 dry-run statis: metadata persis perilaku lama, _headers bukan aset', () => {
  const rencana = dryRun([distFixture(), 'free-toolkits']);
  assert.equal(rencana.manifest_files, 2);
  assert.ok(!rencana.manifest_keys.includes('/_headers'));
  assert.deepEqual(rencana.special, ['_headers']);
  assert.deepEqual(rencana.metadata.bindings, [{ name: 'ASSETS', type: 'assets' }]);
  assert.equal(rencana.metadata.assets.config.run_worker_first, undefined);
  assert.equal(rencana.metadata.keep_bindings, undefined);
  assert.match(rencana.metadata.assets.config._headers, /nosniff/);
  assert.equal(rencana.metadata.compatibility_date, '2026-12-01');
});

test('GAM-3 dry-run API: run_worker_first /api/*, D1, var publik, modul, secrets terencana', () => {
  const rencana = dryRun([
    distFixture(), 'free-toolkits',
    '--worker-entry', join(root, 'worker/api.js'),
    '--worker-module', `api-core.js=${join(root, 'worker/api-core.js')}`,
    '--d1-binding', 'DB=00000000-0000-4000-8000-000000000001',
    '--var', 'TURNSTILE_SITE_KEY=sitekey-publik',
    '--secret-from-env', 'SYNC_PEPPER',
    '--secret-from-env', 'TURNSTILE_SECRET',
  ]);
  assert.deepEqual(rencana.metadata.assets.config.run_worker_first, ['/api/*']);
  assert.deepEqual(rencana.metadata.bindings, [
    { name: 'ASSETS', type: 'assets' },
    { name: 'DB', type: 'd1', database_id: '00000000-0000-4000-8000-000000000001' },
    { name: 'TURNSTILE_SITE_KEY', type: 'plain_text', text: 'sitekey-publik' },
  ]);
  assert.deepEqual(rencana.metadata.keep_bindings, ['secret_text', 'secret_key']);
  assert.deepEqual(rencana.worker_modules, ['api-core.js']);
  assert.deepEqual(rencana.secrets_planned, ['SYNC_PEPPER', 'TURNSTILE_SECRET']);
  assert.ok(!JSON.stringify(rencana).includes('pepper-'),
    'nilai secret tidak pernah masuk rencana/metadata');
});

test('GAM-3 deploy.py menolak var terlarang + binding tanpa entry', () => {
  const dist = distFixture();
  for (const args of [
    [dist, 'free-toolkits', '--worker-entry', join(root, 'worker/api.js'),
      '--var', 'TURNSTILE_DEV_BYPASS=1'],
    [dist, 'free-toolkits', '--worker-entry', join(root, 'worker/api.js'),
      '--var', 'SYNC_PEPPER=rahasia'],
    [dist, 'free-toolkits', '--d1-binding', 'DB=00000000-0000-4000-8000-000000000001'],
    [dist, 'free-toolkits', '--worker-entry', join(root, 'worker/api.js'),
      '--d1-binding', 'DB=bukan-uuid'],
  ]) {
    assert.throws(
      () => execFileSync('python3', [DEPLOY, ...args, '--dry-run'],
        { encoding: 'utf8', stdio: 'pipe' }),
      /Command failed/, args.join(' '));
  }
});

test('GAM-3 rollback statis --keep-secrets menjaga secret existing', () => {
  const rencana = dryRun([distFixture(), 'free-toolkits', '--keep-secrets']);
  assert.deepEqual(rencana.metadata.keep_bindings, ['secret_text', 'secret_key']);
  assert.equal(rencana.metadata.assets.config.run_worker_first, undefined);
});
