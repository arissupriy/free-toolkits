// Audit unggahan 2026-12-23 unit 2: COOP same-origin di blok /*
// (tanpa COEP — ditolak laporan). Dist harus sama persis dengan public.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('_headers: COOP same-origin global, tanpa COEP, dist = public', () => {
  const pub = readFileSync(join(root, 'public/_headers'), 'utf8');
  const blokGlobal = pub.split('\n/*\n')[1]?.split('\n\n')[0] ?? '';
  assert.ok(blokGlobal.includes('Cross-Origin-Opener-Policy: same-origin'), 'COOP hilang di blok /*');
  assert.ok(!pub.includes('Cross-Origin-Embedder-Policy'), 'COEP tidak boleh ditambah (keputusan laporan)');
  assert.equal(readFileSync(join(root, 'dist/_headers'), 'utf8'), pub, 'dist _headers != public');
});
