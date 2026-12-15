// LAB G1: enam misi pembukti — kedua jalur + mode ditambal per misi,
// terminal ANSI, validator misi, reset persis.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { officialAdapter } from '../src/lib/lab/sqlite-adapter.ts';
import { VirtualWorld, SEED_SQL } from '../src/lib/lab/world.ts';
import { runCommand } from '../src/lib/lab/terminal.ts';
import { ansiToHtml, ANSI } from '../src/lib/lab/ansi.ts';
import { validateMission, verifyFlag } from '../src/lib/lab/mission.ts';
import { SEMUA_MISI } from '../src/lib/lab/misi.ts';

const sqlite3 = await sqlite3InitModule();
const newWorld = (cfg) => { const db = officialAdapter(sqlite3); db.exec(SEED_SQL); return new VirtualWorld(db, cfg); };
const get = (w, url, cookies) => w.handle({ method: 'GET', url, cookies });
const post = (w, url, body, cookies) => w.handle({ method: 'POST', url, body, cookies });

test('validator: 7 misi (etika + G1) lolos format bercabang 7 fase', () => {
  assert.equal(SEMUA_MISI.length, 7);
  for (const m of SEMUA_MISI) assert.deepEqual(validateMission(m), [], m.slug);
});

test('SQLi error: error asli, bypass email + bypass sandi, lockout, ditambal gagal', async () => {
  const w = newWorld();
  assert.equal(get(w, "http://wirasekara.local/cari?q='").status, 500);
  assert.equal(w.assessment().errorSqlTerlihat, true);
  // Jalur A: bypass lewat email
  const a = post(w, 'http://wirasekara.local/login',
    "email=" + encodeURIComponent("admin@wirasekara.local'--") + '&sandi=salah');
  assert.equal(a.status, 200); assert.match(a.body, /Halo, admin@wirasekara\.local/);
  assert.equal(w.assessment().loginBypass, true);
  assert.ok(w.assessment().flagsTerbuka.some((f) => f.startsWith('FTK{sqli_error')));
  // Jalur B: bypass lewat kata sandi
  const w2 = newWorld();
  const b = post(w2, 'http://wirasekara.local/login',
    'email=sari%40mail.local&sandi=' + encodeURIComponent("' OR '1'='1'--"));
  assert.equal(b.status, 200); assert.equal(w2.assessment().loginBypass, true);
  // Lockout sesudah gagal beruntun
  const w3 = newWorld();
  for (let i = 0; i < 5; i++) post(w3, 'http://wirasekara.local/login', 'email=sari%40mail.local&sandi=salah');
  assert.equal(w3.assessment().lockoutTerjadi, true);
  assert.equal(post(w3, 'http://wirasekara.local/login', 'email=sari%40mail.local&sandi=kopi123').status, 429);
  // Ditambal: serangan sama gagal, error tidak bocor
  const t = newWorld({ ditambal: { sqli: true } });
  assert.notEqual(get(t, "http://wirasekara.local/cari?q='").status, 500);
  assert.equal(post(t, 'http://wirasekara.local/login',
    "email=" + encodeURIComponent("admin@wirasekara.local'--") + '&sandi=x').status, 401);
  assert.equal(t.assessment().loginBypass, false);
  const m = SEMUA_MISI.find((x) => x.slug === 'lab-sqli-error');
  assert.equal(await verifyFlag('FTK{sqli_error_login_admin_jebol}', m.flagHash), true);
});

test('SQLi UNION: q diblokir WAF, cookie repeater + cookie terminal dump, ditambal gagal', () => {
  const payload = "sembako' UNION SELECT email,sandi,catatan FROM pengguna--";
  const w = newWorld();
  assert.equal(get(w, 'http://wirasekara.local/cari?q=' + encodeURIComponent("x' UNION SELECT 1,2,3--")).status, 403);
  const r = get(w, 'http://wirasekara.local/cari?q=', { kategori: payload });
  assert.match(r.body, /admin@wirasekara\.local/);
  assert.equal(w.assessment().dumpPengguna, true);
  // Jalur terminal curl
  const w2 = newWorld();
  const term = runCommand(w2, `curl -H "Cookie: kategori=${payload}" "http://wirasekara.local/cari?q="`, []);
  assert.match(term.lines.join('\n'), /admin@wirasekara\.local/);
  assert.equal(w2.assessment().dumpPengguna, true);
  // Kolom salah = error petunjuk
  const w3 = newWorld();
  assert.equal(get(w3, 'http://wirasekara.local/cari?q=', { kategori: "x' UNION SELECT 1,2--" }).status, 500);
  const t = newWorld({ ditambal: { sqli: true } });
  assert.doesNotMatch(get(t, 'http://wirasekara.local/cari?q=', { kategori: payload }).body, /sandi-admin/);
  assert.equal(t.assessment().dumpPengguna, false);
});

test('XSS reflected: script diblokir WAF, img onerror + svg onload pantul mentah, ditambal ter-escape', () => {
  const w = newWorld();
  assert.equal(get(w, 'http://wirasekara.local/cari?q=' + encodeURIComponent('<script>alert(1)</script>')).status, 403);
  const img = get(w, 'http://wirasekara.local/cari?q=' + encodeURIComponent('<img src=x onerror=alert(1)>'));
  assert.match(img.body, /<img src=x onerror=alert\(1\)>/);
  w.recordXssReflected('dialog virtual');
  assert.equal(w.assessment().xssReflectedMenyala, true);
  const svg = get(newWorld(), 'http://wirasekara.local/cari?q=' + encodeURIComponent('<svg onload=alert(2)>'));
  assert.match(svg.body, /<svg onload=alert\(2\)>/);
  const t = newWorld({ ditambal: { xss: true } });
  const aman = get(t, 'http://wirasekara.local/cari?q=' + encodeURIComponent('<img src=x onerror=alert(1)>'));
  assert.doesNotMatch(aman.body, /<img src=x onerror/);
  assert.match(aman.body, /&lt;img/);
});

test('XSS stored: script ditolak filter, onerror tersimpan + menyala di moderasi, publik aman, ditambal ter-escape', () => {
  const w = newWorld();
  assert.equal(post(w, 'http://wirasekara.local/ulasan',
    'penulis=x&isi=' + encodeURIComponent('<script>alert(1)</script>')).status, 400);
  assert.equal(post(w, 'http://wirasekara.local/ulasan',
    'penulis=x&isi=' + encodeURIComponent('<img src=x onerror=alert(1)>')).status, 201);
  assert.equal(w.assessment().ulasanTersimpan, true);
  assert.doesNotMatch(get(w, 'http://wirasekara.local/ulasan').body, /<img src=x onerror/);
  assert.match(get(w, 'http://wirasekara.local/admin/ulasan').body, /<img src=x onerror=alert\(1\)>/);
  w.recordXssCallback('callback virtual');
  assert.equal(w.assessment().xssTersimpanMenyala, true);
  const t = newWorld({ ditambal: { xss: true } });
  post(t, 'http://wirasekara.local/ulasan', 'penulis=x&isi=' + encodeURIComponent('<img src=x onerror=alert(1)>'));
  assert.doesNotMatch(get(t, 'http://wirasekara.local/admin/ulasan').body, /<img src=x onerror/);
});

test('IDOR: pesanan sendiri ok, tetangga bocor, admin ditolak, API tanpa sesi, ditambal cek pemilik', () => {
  const w = newWorld();
  assert.equal(get(w, 'http://wirasekara.local/pesanan?id=1001').status, 401);
  const login = post(w, 'http://wirasekara.local/login', 'email=sari%40mail.local&sandi=kopi123');
  const sesi = { sesi: login.setCookies.sesi };
  assert.match(get(w, 'http://wirasekara.local/pesanan?id=1001', sesi).body, /pesananmu sendiri/);
  assert.equal(w.assessment().idorTerbaca, false);
  const bocor = get(w, 'http://wirasekara.local/pesanan?id=1002', sesi);
  assert.match(bocor.body, /budi@mail\.local/);
  assert.equal(w.assessment().idorTerbaca, true);
  assert.equal(get(w, 'http://wirasekara.local/pesanan?id=1003', sesi).status, 403);
  // Jalur API tanpa sesi
  const w2 = newWorld();
  assert.match(get(w2, 'http://wirasekara.local/api/pesanan?id=1002').body, /FTK\{idor/);
  assert.equal(w2.assessment().idorTerbaca, true);
  // Ditambal
  const t = newWorld({ ditambal: { idor: true } });
  const lt = post(t, 'http://wirasekara.local/login', 'email=sari%40mail.local&sandi=kopi123');
  assert.equal(get(t, 'http://wirasekara.local/pesanan?id=1002', { sesi: lt.setCookies.sesi }).status, 403);
  assert.equal(get(t, 'http://wirasekara.local/api/pesanan?id=1002').status, 403);
  assert.equal(t.assessment().idorTerbaca, false);
});

test('berkas terekspos: robots petunjuk, .env ditolak, .git + backup bocor, ditambal 404', () => {
  const w = newWorld();
  assert.match(get(w, 'http://wirasekara.local/robots.txt').body, /Disallow: \/berkas\//);
  assert.equal(get(w, 'http://wirasekara.local/.env').status, 403);
  assert.match(get(w, 'http://wirasekara.local/.git/config').body, /wirasekara\.local:toko\.git/);
  assert.equal(w.assessment().berkasTerekspos, true);
  const w2 = newWorld();
  assert.match(get(w2, 'http://wirasekara.local/backup/toko-2026.sql').body, /FTK\{berkas_terekspos/);
  const term = runCommand(newWorld(), 'ffuf-lite http://wirasekara.local/FUZZ', []);
  assert.match(term.lines.join('\n'), /backup\/toko-2026\.sql/);
  const t = newWorld({ ditambal: { berkas: true } });
  assert.equal(get(t, 'http://wirasekara.local/backup/toko-2026.sql').status, 404);
  assert.equal(get(t, 'http://wirasekara.local/.git/config').status, 404);
  assert.equal(t.assessment().berkasTerekspos, false);
});

test('terminal ANSI: warna status/error/flag, renderer aman dari suntikan markup', () => {
  const w = newWorld();
  const ok = runCommand(w, 'curl http://wirasekara.local/', []).lines.join('\n');
  assert.ok(ok.includes('\x1b['), 'keluaran memuat kode ANSI');
  assert.match(ansiToHtml(ok), /ansi-bright-green/);
  const err = runCommand(w, 'perintahngawur', []).lines.join('\n');
  assert.match(ansiToHtml(err), /ansi-red/);
  const html = ansiToHtml(`${ANSI.red}<script>alert(1)</script>${ANSI.reset}`);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.equal(ansiToHtml('\x1b[999mhalo'), 'halo');
});

test('reset persis: sidik dunia baru identik sesudah serangan', () => {
  const w = newWorld();
  get(w, "http://wirasekara.local/cari?q='");
  post(w, 'http://wirasekara.local/login', "email=" + encodeURIComponent("admin@wirasekara.local'--") + '&sandi=x');
  assert.notEqual(w.fingerprint(), newWorld().fingerprint());
  assert.equal(newWorld().fingerprint(), newWorld().fingerprint());
});
