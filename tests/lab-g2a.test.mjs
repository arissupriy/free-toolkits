// LAB G2a: sembilan misi inti — kedua jalur + mode ditambal per misi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { officialAdapter } from '../src/lib/lab/sqlite-adapter.ts';
import { VirtualWorld, SEED_SQL } from '../src/lib/lab/world.ts';
import { runCommand } from '../src/lib/lab/terminal.ts';
import { validateMission, verifyFlag } from '../src/lib/lab/mission.ts';
import { SEMUA_MISI } from '../src/lib/lab/misi.ts';
import { jumlahToolKategori } from './helpers/aritmetika.mjs';

const sqlite3 = await sqlite3InitModule();
const newWorld = (cfg) => { const db = officialAdapter(sqlite3); db.exec(SEED_SQL); return new VirtualWorld(db, cfg); };
const get = (w, url, cookies) => w.handle({ method: 'GET', url, cookies });
const post = (w, url, body, cookies) => w.handle({ method: 'POST', url, body, cookies });
const loginSari = (w) => ({ sesi: post(w, 'http://wirasekara.local/login', 'email=sari%40mail.local&sandi=kopi123').setCookies.sesi });

test('validator: 29 misi (etika + G1 + G2a + G2b + Kasus CVE) lolos format bercabang 7 fase', () => {
  assert.equal(SEMUA_MISI.length, jumlahToolKategori('Lab Keamanan'), 'misi lab = tool kategori Lab Keamanan (dinamis)');
  for (const m of SEMUA_MISI) assert.deepEqual(validateMission(m), [], m.slug);
});

test('SQLi boolean blind: oracle Ya/Tidak, UNION ditutup WAF, jalur terminal, ditambal bilangan murni', async () => {
  const w = newWorld();
  assert.match(get(w, 'http://wirasekara.local/cek-stok?kode=1').body, /Stok tersedia/);
  assert.match(get(w, 'http://wirasekara.local/cek-stok?kode=99').body, /tidak tersedia/);
  assert.equal(get(w, 'http://wirasekara.local/cek-stok?kode=' + encodeURIComponent('1 UNION SELECT sandi FROM pengguna')).status, 403);
  const benar = "1 AND (SELECT substr(sandi,1,1) FROM pengguna WHERE email='admin@wirasekara.local')='s'";
  const salah = "1 AND (SELECT substr(sandi,1,1) FROM pengguna WHERE email='admin@wirasekara.local')='x'";
  assert.match(get(w, 'http://wirasekara.local/cek-stok?kode=' + encodeURIComponent(benar)).body, /Stok tersedia/);
  assert.equal(w.assessment().blindSqli, true);
  assert.match(get(w, 'http://wirasekara.local/cek-stok?kode=' + encodeURIComponent(salah)).body, /tidak tersedia/);
  // Jalur terminal
  const w2 = newWorld();
  const term = runCommand(w2, `curl "http://wirasekara.local/cek-stok?kode=${encodeURIComponent(benar)}"`, []);
  assert.match(term.lines.join('\n'), /Stok tersedia/);
  assert.equal(w2.assessment().blindSqli, true);
  // Ditambal
  const t = newWorld({ ditambal: { sqli: true } });
  get(t, 'http://wirasekara.local/cek-stok?kode=' + encodeURIComponent(benar));
  assert.equal(t.assessment().blindSqli, false);
  const m = SEMUA_MISI.find((x) => x.slug === 'lab-sqli-blind-boolean');
  assert.equal(await verifyFlag('FTK{sqli_blind_boolean_oracle}', m.flagHash), true);
});

test('SQLi time blind: latency virtual membedakan kondisi, ditambal datar', () => {
  const benar = "1 AND (SELECT substr(sandi,1,1) FROM pengguna WHERE email='admin@wirasekara.local')='s'";
  const salah = "1 AND (SELECT substr(sandi,1,1) FROM pengguna WHERE email='admin@wirasekara.local')='x'";
  const w = newWorld();
  assert.ok(get(w, 'http://wirasekara.local/cek-stok-lambat?kode=' + encodeURIComponent(benar)).ms > 2000);
  assert.equal(w.assessment().timeBlind, true);
  assert.ok(get(w, 'http://wirasekara.local/cek-stok-lambat?kode=' + encodeURIComponent(salah)).ms < 100);
  const w2 = newWorld();
  const term = runCommand(w2, `curl "http://wirasekara.local/cek-stok-lambat?kode=${encodeURIComponent(benar)}"`, []);
  assert.match(term.lines.join('\n'), /2512 ms virtual/);
  const t = newWorld({ ditambal: { sqli: true } });
  assert.ok(get(t, 'http://wirasekara.local/cek-stok-lambat?kode=' + encodeURIComponent(benar)).ms < 100);
  assert.equal(t.assessment().timeBlind, false);
});

test('XSS DOM: source hash -> sink innerHTML, ditambal textContent', () => {
  const w = newWorld();
  const r = get(w, 'http://wirasekara.local/promo#q=kopi');
  assert.match(r.body, /location\.hash/);
  assert.match(r.body, /innerHTML/);
  assert.doesNotMatch(r.body, /<img src=x onerror/); // server tidak memantulkan
  w.recordXssDom('dialog virtual dari fragment');
  assert.equal(w.assessment().xssDomMenyala, true);
  const t = newWorld({ ditambal: { xss: true } });
  const aman = get(t, 'http://wirasekara.local/promo#q=x');
  assert.match(aman.body, /textContent/);
  assert.doesNotMatch(aman.body, /innerHTML/);
});

test('XSS konteks: < > tersaring, kutip mematahkan atribut & string JS, ditambal encoding', () => {
  const w = newWorld();
  const r = get(w, 'http://wirasekara.local/salam?nama=' + encodeURIComponent('"><img src=x onerror=alert(1)>'));
  assert.doesNotMatch(r.body, /<img/); // konteks HTML tersaring (jalan buntu)
  const attr = get(w, 'http://wirasekara.local/salam?nama=' + encodeURIComponent('" onmouseover="alert(1)'));
  assert.match(attr.body, /title="" onmouseover="alert\(1\)"/);
  const js = get(w, 'http://wirasekara.local/salam?nama=' + encodeURIComponent("';alert(2);//"));
  assert.match(js.body, /var nama='';alert\(2\);\/\//);
  w.recordXssKonteks('dialog virtual konteks');
  assert.equal(w.assessment().xssKonteksMenyala, true);
  const t = newWorld({ ditambal: { xss: true } });
  const aman = get(t, 'http://wirasekara.local/salam?nama=' + encodeURIComponent('" onmouseover="alert(1)'));
  assert.doesNotMatch(aman.body, /onmouseover="alert/);
  assert.match(aman.body, /&quot;/);
});

test('XSS bypass filter: kata kunci huruf kecil diblokir, variasi huruf/elemen lolos, ditambal ter-escape', () => {
  const w = newWorld();
  assert.equal(get(w, 'http://wirasekara.local/cari-baru?q=' + encodeURIComponent('<img src=x onerror=alert(1)>')).status, 403);
  const lolos = get(w, 'http://wirasekara.local/cari-baru?q=' + encodeURIComponent("<IMG SRC=x ONERROR=eval('ale'+'rt(1)')>"));
  assert.equal(lolos.status, 200);
  assert.match(lolos.body, /<IMG SRC=x ONERROR=eval/);
  const details = get(w, 'http://wirasekara.local/cari-baru?q=' + encodeURIComponent("<details open ontoggle=eval('ale'+'rt(2)')>"));
  assert.match(details.body, /<details open ontoggle/);
  w.recordXssBypass('dialog virtual bypass');
  assert.equal(w.assessment().xssBypassMenyala, true);
  const t = newWorld({ ditambal: { xss: true } });
  const aman = get(t, 'http://wirasekara.local/cari-baru?q=' + encodeURIComponent("<IMG SRC=x ONERROR=eval('ale'+'rt(1)')>"));
  assert.doesNotMatch(aman.body, /<IMG SRC=x ONERROR/);
});

test('IDOR vertikal: pelanggan membuka laporan admin, API tanpa sesi, pengguna ditolak, ditambal cek peran', () => {
  const w = newWorld();
  assert.equal(get(w, 'http://wirasekara.local/admin/laporan').status, 401);
  const sesi = loginSari(w);
  assert.match(get(w, 'http://wirasekara.local/admin/laporan', sesi).body, /Laporan penjualan/);
  assert.equal(w.assessment().idorVertikal, true);
  assert.equal(get(w, 'http://wirasekara.local/admin/pengguna', sesi).status, 403); // jalan buntu
  const w2 = newWorld();
  assert.match(get(w2, 'http://wirasekara.local/api/admin/laporan').body, /Laporan penjualan/);
  assert.equal(w2.assessment().idorVertikal, true);
  const t = newWorld({ ditambal: { idor: true } });
  assert.equal(get(t, 'http://wirasekara.local/admin/laporan', loginSari(t)).status, 403);
  assert.equal(get(t, 'http://wirasekara.local/api/admin/laporan').status, 403);
  assert.equal(t.assessment().idorVertikal, false);
});

test('mass assignment: peran & saldo ikut terkirim, ditambal allowlist nama saja', () => {
  const w = newWorld();
  const sesi = loginSari(w);
  assert.match(get(w, 'http://wirasekara.local/api/profil', sesi).body, /"peran": "pelanggan"/);
  const r = post(w, 'http://wirasekara.local/api/profil', JSON.stringify({ nama: 'Sari', peran: 'admin' }), sesi);
  assert.match(r.body, /"peran": "admin"/);
  assert.equal(w.assessment().massAssignment, true);
  const w2 = newWorld();
  const r2 = post(w2, 'http://wirasekara.local/api/profil', 'nama=Sari&saldo=999999', loginSari(w2));
  assert.match(r2.body, /999999/);
  assert.equal(w2.assessment().massAssignment, true);
  const t = newWorld({ ditambal: { idor: true } });
  const rt = post(t, 'http://wirasekara.local/api/profil', JSON.stringify({ nama: 'Sari Baru', peran: 'admin', saldo: 999999 }), loginSari(t));
  assert.match(rt.body, /Sari Baru/);
  assert.match(rt.body, /"peran": "pelanggan"/);
  assert.equal(t.assessment().massAssignment, false);
});

test('enumerasi massal: tiga pesanan orang lain dipanen, ditambal cek pemilik + rate limit', () => {
  const w = newWorld();
  const sesi = loginSari(w);
  for (const id of [1002, 1004, 1005]) {
    assert.equal(get(w, `http://wirasekara.local/pesanan?id=${id}`, sesi).status, 200);
  }
  assert.equal(w.assessment().enumerasiMassal, true);
  // Jalur API tanpa sesi
  const w2 = newWorld();
  for (const id of [1002, 1004, 1005]) get(w2, `http://wirasekara.local/api/pesanan?id=${id}`);
  assert.equal(w2.assessment().enumerasiMassal, true);
  // Ditambal: pemilik dicek, enumerasi tidak panen
  const t = newWorld({ ditambal: { idor: true } });
  const st = loginSari(t);
  for (const id of [1002, 1004, 1005, 1001]) {
    assert.notEqual(get(t, `http://wirasekara.local/pesanan?id=${id}`, st).status, 200);
  }
  assert.equal(t.assessment().enumerasiMassal, false);
});

test('auth: enumerasi pesan login, sandi pola lemah Budi, lockout, ditambal generik + sandi kuat', () => {
  const w = newWorld();
  assert.match(get(w, 'http://wirasekara.local/tim').body, /budi@mail\.local/);
  assert.match(post(w, 'http://wirasekara.local/login-baru', 'email=ngawur%40mail.local&sandi=x').body, /tidak terdaftar/);
  assert.equal(w.assessment().enumerasiPengguna, true);
  assert.match(post(w, 'http://wirasekara.local/login-baru', 'email=budi%40mail.local&sandi=salah').body, /Kata sandi salah/);
  const masuk = post(w, 'http://wirasekara.local/login-baru', 'email=budi%40mail.local&sandi=budi2026');
  assert.equal(masuk.status, 200);
  assert.equal(w.assessment().authLemah, true);
  const t = newWorld({ ditambal: { auth: true } });
  assert.match(post(t, 'http://wirasekara.local/login-baru', 'email=ngawur%40mail.local&sandi=x').body, /Email atau kata sandi salah/);
  assert.equal(post(t, 'http://wirasekara.local/login-baru', 'email=budi%40mail.local&sandi=budi2026').status, 401);
  assert.equal(t.assessment().authLemah, false);
  assert.equal(t.assessment().enumerasiPengguna, false);
});

test('reset persis G2a: sidik dunia baru identik', () => {
  assert.equal(newWorld().fingerprint(), newWorld().fingerprint());
});
