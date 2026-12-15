// LAB-1: primitif reaktif, VFS/jaringan, format misi, progres, mode ditambal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { officialAdapter } from '../src/lib/lab/sqlite-adapter.ts';
import { VirtualClock, Vigilance, Lockout, SessionStore, Waf, Assessment } from '../src/lib/lab/reactive.ts';
import { Vfs, InternalNetwork } from '../src/lib/lab/vfs.ts';
import { validateMission } from '../src/lib/lab/mission.ts';
import { emptyProgress, recordMission, exportCode, importCode } from '../src/lib/lab/progress.ts';
import { VirtualWorld, SEED_SQL } from '../src/lib/lab/world.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sqlite3 = await sqlite3InitModule();
const newWorld = (cfg) => { const db = officialAdapter(sqlite3); db.exec(SEED_SQL); return new VirtualWorld(db, cfg); };

test('primitif: kewaspadaan, lockout jam virtual, sesi kedaluwarsa/rotasi/cabut', () => {
  const v = new Vigilance(); assert.equal(v.probe(), null); v.probe(); assert.equal(v.probe(), 1);
  const l = new Lockout(2, 60); assert.equal(l.fail('a', 0), false); assert.equal(l.fail('a', 1), true);
  assert.equal(l.locked('a', 30), true); assert.equal(l.locked('a', 62), false);
  const s = new SessionStore(10); const t = s.create('u', 0);
  assert.equal(s.user(t, 5), 'u'); const t2 = s.rotate(t, 5); assert.ok(t2 && t2 !== t);
  assert.equal(s.user(t2, 99), null);
  const w = new Waf([{ id: 'X', kelas: 'sqli', pola: /union/i }, { id: 'Y', kelas: 'sqli', pola: /--/, minVigilance: 1 }]);
  assert.equal(w.check('a--b', 0), null); assert.equal(w.check('a--b', 1).id, 'Y');
  const c = new VirtualClock(); const a = new Assessment(c);
  a.achieve('dump', 40, 'x'); a.penalti = 6; assert.equal(a.skor, 34);
});

test('VFS traversal rentan vs ditambal; internal hanya via aplikasi', () => {
  const vfs = new Vfs({ '/var/www/toko/robots.txt': 'r', '/var/www/.env': 'rahasia' });
  assert.equal(vfs.readWebroot('/var/www/toko', '../.env', true).keluar, true);
  assert.equal(vfs.readWebroot('/var/www/toko', '../.env', false), null);
  const net = new InternalNetwork([{ host: 'metadata.local', ip: '169.254.169.254', respons: 'token' }]);
  assert.match(net.dns('metadata.local'), /169\.254/);
  assert.equal(net.fetchFromApp('http://metadata.local/'), 'token');
  assert.equal(net.fetchFromApp('http://luar.example/'), null);
});

test('format misi: percabangan + fase + hint wajib', () => {
  const base = { slug: 'x', topik: 'SQLi', model: 'UNION', level: 'pemula', judul: 'x', skenario: 'x',
    prasyarat: [], rujukan: {}, cabang: { jalurAlternatif: ['cookie'], jalanBuntu: ['q ter-encode'] },
    flagHash: 'a'.repeat(64), perbaikan: 'parameterized', dunia: {},
    tujuanAkhir: 'buktikan dampaknya', aksiPertama: { label: 'Mulai', tab: 'target' }, dampakLabel: {},
    langkah: ['recon','hipotesis','uji','eksploitasi','dampak','perbaikan','buktikan-perbaikan'].map((fase, i) =>
      ({ id: 'l'+i, fase, judul: fase, tujuan: 'buktikan', buktiState: 'x', hint: ['a','b','c'] })) };
  assert.deepEqual(validateMission(base), []);
  assert.ok(validateMission({ ...base, cabang: { jalurAlternatif: [], jalanBuntu: [] } }).length >= 2);
});

test('progres sync-ready: ekspor/impor LAB1, skor terbaik dipertahankan', () => {
  let p = recordMission(emptyProgress(), 'lab-x', { selesai: true, mode: 'bebas', hintTerpakai: 1,
    skorJalurTerbaik: 30, langkahSelesai: ['a'], terakhir: '2026-12-16T00:00:00Z' });
  p = recordMission(p, 'lab-x', { selesai: false, mode: 'terpandu', hintTerpakai: 0,
    skorJalurTerbaik: 10, langkahSelesai: ['b'], terakhir: '2026-12-16T01:00:00Z' });
  assert.equal(p.misi['lab-x'].selesai, true);
  assert.equal(p.misi['lab-x'].skorJalurTerbaik, 30);
  assert.deepEqual(importCode(exportCode(p)), p);
  assert.throws(() => importCode('LAB9.xxx'));
});

test('dunia LAB-1: host wirasekara, mode ditambal menutup SQLi/traversal/SSRF/XSS', () => {
  const w = newWorld();
  assert.equal(w.handle({ method: 'GET', url: 'http://wirasekara.local/' }).status, 200);
  const rentan = w.handle({ method: 'GET', url: "http://wirasekara.local/cari?q='", cookies: {} });
  assert.equal(rentan.status, 500);
  const t = newWorld({ ditambal: { sqli: true, traversal: true, ssrf: true, xss: true } });
  assert.notEqual(t.handle({ method: 'GET', url: "http://wirasekara.local/cari?q='", cookies: {} }).status, 500);
  assert.equal(t.handle({ method: 'GET', url: 'http://wirasekara.local/berkas?nama=../.env' }).status, 404);
  assert.equal(t.handle({ method: 'GET', url: 'http://wirasekara.local/ambil?url=http://metadata.local/' }).status, 403);
  t.handle({ method: 'POST', url: 'http://wirasekara.local/ulasan', body: 'penulis=x&isi=<script>alert(1)</script>' });
  assert.doesNotMatch(t.handle({ method: 'GET', url: 'http://wirasekara.local/admin/ulasan' }).body, /<script>alert/);
});

test('SQLite resmi: versi 3.55.0, UNION dump, error asli, FTS5', () => {
  const db = officialAdapter(sqlite3);
  assert.equal(db.version, '3.55.0');
  db.exec("CREATE TABLE pengguna(email,sandi);INSERT INTO pengguna VALUES('admin@wirasekara.local','rahasia')");
  const dump = db.exec("SELECT 'x',1,2 UNION SELECT email,sandi,3 FROM pengguna")[0].values;
  assert.ok(dump.some((r) => String(r[0]).includes('admin@wirasekara.local')));
  assert.throws(() => db.exec('SELECT * FROM tabel_tidak_ada'), /no such table/);
  db.exec("CREATE VIRTUAL TABLE f USING fts5(x);INSERT INTO f VALUES('kopi tubruk')");
  assert.equal(db.exec("SELECT x FROM f WHERE f MATCH 'kopi'")[0].values[0][0], 'kopi tubruk');
  db.close();
});
