import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEMUA_UKURAN, bangunIco, manifestPwa, cuplikanHtml } from '../src/lib/app-icon.ts';

test('daftar ukuran iOS/Android/PWA lengkap, path unik', () => {
  assert.equal(SEMUA_UKURAN.length, 22);
  assert.equal(new Set(SEMUA_UKURAN.map(u => u.path)).size, 22);
  assert.ok(SEMUA_UKURAN.some(u => u.ukuran === 1024));
  assert.ok(SEMUA_UKURAN.some(u => u.path.includes('maskable')));
});
test('ICO: header, entri, offset PNG tertanam', () => {
  const png16 = new Uint8Array([137, 80, 78, 71, 1]);
  const png32 = new Uint8Array([137, 80, 78, 71, 2, 3]);
  const ico = bangunIco([{ ukuran: 16, png: png16 }, { ukuran: 32, png: png32 }]);
  const dv = new DataView(ico.buffer);
  assert.equal(dv.getUint16(2, true), 1);
  assert.equal(dv.getUint16(4, true), 2);
  assert.equal(ico[6], 16); assert.equal(ico[22], 32);
  assert.equal(dv.getUint32(6 + 12, true), 6 + 32);
  assert.deepEqual([...ico.slice(38, 43)], [...png16]);
  assert.equal(ico.length, 38 + 5 + 6);
});
test('manifest dan cuplikan', () => {
  const m = JSON.parse(manifestPwa('WarungKu', '#111827', '#ffffff'));
  assert.equal(m.name, 'WarungKu');
  assert.equal(m.icons.length, 3);
  assert.equal(m.icons[2].purpose, 'maskable');
  assert.ok(cuplikanHtml('WarungKu').includes('apple-touch-icon'));
});
