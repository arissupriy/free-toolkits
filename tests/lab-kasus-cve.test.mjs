// LAB Kasus CVE pertama (Aris setujui 2026-12-16: dua kasus teratas +
// ritme triwulanan): kelas CVE-2026-105519 path equivalence dan kelas
// CVE-2026-136858 pengambilalihan agen — kedua jalur + ditambal per
// misi, validator 29 misi, reset persis. Kelas dimodelkan jujur:
// bentuk path/root cause vendor tidak dipublikasikan.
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
const get = (w, url, cookies, headers) => w.handle({ method: 'GET', url, cookies, headers });
const post = (w, url, body, cookies, headers) => w.handle({ method: 'POST', url, body, cookies, headers });
const B = 'http://wirasekara.local';

test('validator: 29 misi lolos; dua Kasus CVE berlabel CVE + KEV', () => {
  assert.equal(SEMUA_MISI.length, jumlahToolKategori('Lab Keamanan'), 'misi lab = tool kategori Lab Keamanan (dinamis)');
  for (const m of SEMUA_MISI) assert.deepEqual(validateMission(m), [], m.slug);
  const cve = SEMUA_MISI.filter((m) => m.topik === 'Kasus CVE');
  assert.equal(cve.length, 2);
  for (const m of cve) {
    assert.match(m.rujukan.cve, /^CVE-2026-\d+$/);
    assert.match(m.skenario, /KEV 10 Desember 2026/);
    assert.match(m.skenario, /kelas/i);
  }
});

test('dua ejaan: ejaan sah dialihkan login, normalisasi proksi jalan buntu', () => {
  const w = newWorld();
  assert.equal(get(w, B + '/panel-laporan').status, 302);
  assert.equal(get(w, B + '/panel-laporan/').status, 302);
  assert.equal(get(w, B + '/./panel-laporan').status, 302); // dinormalisasi sebelum cek
  assert.equal(get(w, B + '//panel-laporan').status, 302); // slash ganda dinormalisasi
  assert.equal(get(w, B + '/panel-laporan?id=1').status, 302); // IDOR bukan celahnya
  assert.equal(get(w, B + '/panel-laporan/../.env').status, 403); // traversal ditambal
  assert.equal(w.assessment().pathEquiv, false);
});

test('dua ejaan jalur A/B: encoding, huruf besar, titik koma membuka laporan', async () => {
  for (const ejaan of ['/%70anel-laporan', '/PANEL-LAPORAN', '/panel-laporan;v=2', '/panel-laporan.']) {
    const w = newWorld();
    const r = get(w, B + ejaan);
    assert.equal(r.status, 200, ejaan);
    assert.match(r.body, /Laporan penjualan/);
    assert.equal(w.assessment().pathEquiv, true, ejaan);
    assert.ok(w.assessment().flagsTerbuka.includes('FTK{kasus_cve_dua_ejaan_satu_pintu}'));
  }
  const m = SEMUA_MISI.find((x) => x.slug === 'lab-kasus-cve-dua-ejaan');
  assert.equal(await verifyFlag('FTK{kasus_cve_dua_ejaan_satu_pintu}', m.flagHash), true);
});

test('dua ejaan rantai dalam: ekspor via backslash -> kredensial layanan -> API', () => {
  const w = newWorld();
  assert.equal(get(w, B + '/panel-laporan/ekspor').status, 302);
  const r = get(w, B + '/panel-laporan\\ekspor');
  assert.equal(r.status, 200);
  assert.match(r.body, /token-layanan-laporan/);
  const api = get(w, B + '/api/layanan/pelanggan', undefined, { authorization: 'Bearer token-layanan-laporan' });
  assert.equal(api.status, 200);
  assert.match(api.body, /sari@mail\.local/);
  assert.equal(w.assessment().pathEquivDalam, true);
  // Tanpa kredensial hasil rantai, API layanan menolak.
  assert.equal(get(newWorld(), B + '/api/layanan/pelanggan').status, 401);
});

test('dua ejaan kebisingan: WAF menutup encoding, vektor huruf besar tetap sah', () => {
  const w = newWorld();
  get(w, B + '/panel-laporan/../.env');
  get(w, B + '/%252fpanel-laporan');
  get(w, B + '/panel-laporan/../../etc/passwd');
  assert.ok(w.assessment().kewaspadaan >= 1);
  assert.equal(get(w, B + '/%70anel-laporan').status, 403); // kelas encoding ditutup WAF
  assert.equal(get(w, B + '/PANEL-LAPORAN').status, 200); // vektor alternatif
  assert.equal(w.assessment().pathEquiv, true);
});

test('dua ejaan ditambal: semua ejaan sama-sama dialihkan login', () => {
  const t = newWorld({ ditambal: { pathEquiv: true } });
  for (const ejaan of ['/panel-laporan', '/%70anel-laporan', '/PANEL-LAPORAN', '/panel-laporan;v=2', '/panel-laporan\\ekspor'])
    assert.equal(get(t, B + ejaan).status, 302, ejaan);
  assert.equal(t.assessment().pathEquiv, false);
  assert.equal(t.assessment().pathEquivDalam, false);
});

test('agen kurir: recon ID dari status, daftar ulang menggantikan agen sah', async () => {
  const w = newWorld();
  assert.match(get(w, B + '/status-pengiriman').body, /AGEN-KURIR-01/);
  assert.equal(get(w, B + '/gudang/agen/tugas').status, 401);
  const daftar = post(w, B + '/gudang/agen/daftar', 'id=AGEN-KURIR-01&nama=kurir-palsu');
  assert.equal(daftar.status, 200);
  assert.ok(daftar.setCookies.agen);
  const tugas = get(w, B + '/gudang/agen/tugas', { agen: daftar.setCookies.agen });
  assert.equal(tugas.status, 200);
  assert.match(tugas.body, /kode brankas gudang/i);
  assert.equal(w.assessment().agenKurirDiambilAlih, true);
  assert.ok(w.assessment().flagsTerbuka.includes('FTK{kasus_cve_agen_kurir_diambil_alih}'));
  const m = SEMUA_MISI.find((x) => x.slug === 'lab-kasus-cve-agen-kurir');
  assert.equal(await verifyFlag('FTK{kasus_cve_agen_kurir_diambil_alih}', m.flagHash), true);
});

test('agen kurir jalur B: header X-Agen-Id dipercaya tanpa token', () => {
  const w = newWorld();
  const r = get(w, B + '/gudang/agen/tugas', undefined, { 'x-agen-id': 'AGEN-KURIR-01' });
  assert.equal(r.status, 200);
  assert.equal(w.assessment().agenKurirDiambilAlih, true);
});

test('agen kurir rantai: kode brankas dari tugas membuka manifest', () => {
  const w = newWorld();
  assert.equal(post(w, B + '/gudang/brankas', 'kode=tebakan').status, 403);
  get(w, B + '/gudang/agen/tugas', undefined, { 'x-agen-id': 'AGEN-KURIR-01' });
  const r = post(w, B + '/gudang/brankas', 'kode=BRANKAS-7419');
  assert.equal(r.status, 200);
  assert.match(r.body, /manifest/i);
  assert.equal(w.assessment().manifestGudangTerbaca, true);
});

test('agen kurir jalan buntu + alarm: agen baru menunggu, tebakan ID mengunci lalu pulih', () => {
  const w = newWorld();
  assert.equal(post(w, B + '/gudang/agen/daftar', 'id=AGEN-BARU-99&nama=kurir-baru').status, 202);
  assert.equal(w.assessment().agenKurirDiambilAlih, false);
  for (const id of ['AGEN-KURIR-77', 'AGEN-KURIR-78', 'AGEN-KURIR-79'])
    assert.equal(post(w, B + '/gudang/agen/daftar', 'id=' + id + '&nama=x').status, 404);
  assert.ok(w.assessment().kewaspadaan >= 1);
  assert.equal(post(w, B + '/gudang/agen/daftar', 'id=AGEN-KURIR-01&nama=x').status, 429); // alarm mengunci
  for (let i = 0; i < 12; i++) get(w, B + '/'); // jam virtual berjalan, kunci pulih
  assert.equal(post(w, B + '/gudang/agen/daftar', 'id=AGEN-KURIR-01&nama=kurir-palsu').status, 200);
});

test('agen kurir konsekuensi: heartbeat agen asli membatalkan token palsu', () => {
  const w = newWorld();
  const daftar = post(w, B + '/gudang/agen/daftar', 'id=AGEN-KURIR-01&nama=kurir-palsu');
  for (let i = 0; i < 10; i++) get(w, B + '/');
  assert.equal(get(w, B + '/gudang/agen/tugas', { agen: daftar.setCookies.agen }).status, 401);
});

test('agen kurir ditambal: daftar ulang + header ditolak, token agen sah tetap jalan', () => {
  const t = newWorld({ ditambal: { agenKurir: true } });
  assert.equal(post(t, B + '/gudang/agen/daftar', 'id=AGEN-KURIR-01&nama=kurir-palsu').status, 403);
  assert.equal(get(t, B + '/gudang/agen/tugas', undefined, { 'x-agen-id': 'AGEN-KURIR-01' }).status, 401);
  const sah = post(t, B + '/gudang/agen/daftar', 'id=AGEN-KURIR-01&nama=kurir-01&token=token-agen-kurir-01-rahasia');
  assert.equal(sah.status, 200);
  assert.equal(get(t, B + '/gudang/agen/tugas', { agen: sah.setCookies.agen }).status, 200);
  assert.equal(t.assessment().agenKurirDiambilAlih, false);
});

test('terminal: curl ejaan alternatif + ffuf menemukan panel & status', () => {
  const w = newWorld();
  const term = runCommand(w, 'curl http://wirasekara.local/PANEL-LAPORAN', []);
  assert.match(term.lines.join('\n'), /Laporan penjualan/);
  const ffuf = runCommand(newWorld(), 'ffuf-lite http://wirasekara.local/FUZZ', []);
  assert.match(ffuf.lines.join('\n'), /panel-laporan/);
  assert.match(ffuf.lines.join('\n'), /status-pengiriman/);
});

test('reset persis Kasus CVE: sidik dunia baru identik', () => {
  assert.equal(newWorld().fingerprint(), newWorld().fingerprint());
});
