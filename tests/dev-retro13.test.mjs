// RETRO-13: batang rasio+diff minifier, linimasa cron cocok next-runs,
// inspektor cURL memancarkan kode setara fixture mesin (genFetch/genGo),
// pasangan karakter↔entitas dari input/output mesin.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  sizeRatio, lineDiff, cronTimeline,
  emitFetch, emitGo, jsStr, goQuote, entityPairs,
} from '../src/lib/dev-pipeline/retro13-model.ts';

describe('sizeRatio + lineDiff', () => {
  it('rasio terhadap yang terbesar, delta bertanda', () => {
    assert.deepEqual(sizeRatio(200, 50), { inPct: 100, outPct: 25, deltaPct: -75, saved: true });
    assert.deepEqual(sizeRatio(50, 200), { inPct: 25, outPct: 100, deltaPct: 300, saved: false });
    assert.equal(sizeRatio(0, 0).deltaPct, 0);
  });
  it('diff: konteks sama di ujung, tengah hapus+tambah', () => {
    const d = lineDiff('a\nb\nc\nd', 'a\nB\nc\nd');
    assert.deepEqual(d.lines.map((l) => l.kind), ['same', 'del', 'ins', 'same', 'same']);
    assert.equal(d.added, 1); assert.equal(d.removed, 1); assert.equal(d.truncated, 0);
  });
  it('diff identik = semua same; plafon memotong tengah saja', () => {
    assert.ok(lineDiff('x\ny', 'x\ny').lines.every((l) => l.kind === 'same'));
    const before = Array.from({ length: 500 }, (_, i) => `lama ${i}`).join('\n');
    const after = Array.from({ length: 500 }, (_, i) => `baru ${i}`).join('\n');
    const d = lineDiff(before, after, 100);
    assert.equal(d.lines.length, 100);
    assert.equal(d.truncated, 900);
    assert.equal(d.added, 500); assert.equal(d.removed, 500);
  });
});

describe('cronTimeline cocok next-runs persis', () => {
  // WIB = UTC+7. "Sekarang" Senin 2026-12-14 08:00 WIB.
  const now = Date.UTC(2026, 11, 14, 1, 0);
  const at = (day, hWib, m = 0) => Date.UTC(2026, 11, day, hWib - 7, m);
  it('hari kerja 09:00: titik di hari yang benar, sisa di luar jendela terhitung', () => {
    const runs = [14, 15, 16, 17, 18, 21, 22, 23, 24, 25].map((d) => at(d, 9));
    const t = cronTimeline(runs, now, 420);
    assert.equal(t.days.length, 7);
    assert.deepEqual(t.days.map((d) => d.runs.length), [1, 1, 1, 1, 1, 0, 0]);
    assert.equal(t.beyond, 5);
    assert.equal(t.total, 10);
    // Setiap titik adalah next-run yang sama persis, frac = 09:00/24.
    const flat = t.days.flatMap((d) => d.runs.map((r) => r.ms));
    assert.deepEqual(flat, runs.slice(0, 5));
    assert.ok(Math.abs(t.days[0].runs[0].frac - 9 / 24) < 1e-9);
  });
  it('tiap 15 menit: semua hari ini; tengah malam masuk hari berikutnya', () => {
    const runs = [at(14, 8, 15), at(14, 8, 30), at(15, 0, 0), at(15, 0, 15)];
    const t = cronTimeline(runs, now, 420);
    assert.deepEqual(t.days.map((d) => d.runs.length), [2, 2, 0, 0, 0, 0, 0]);
    assert.equal(t.days[1].runs[0].frac, 0);
    assert.equal(t.beyond, 0);
  });
  it('zona UTC menggeser pengelompokan hari', () => {
    const runs = [Date.UTC(2026, 11, 14, 23, 30)]; // 15 Des 06:30 WIB
    assert.equal(cronTimeline(runs, now, 420).days[1].runs.length, 1);
    assert.equal(cronTimeline(runs, now, 0).days[0].runs.length, 1);
  });
  it('startMs = awal hari lokal', () => {
    const t = cronTimeline([], now, 420);
    assert.equal(t.days[0].startMs, Date.UTC(2026, 11, 13, 17, 0));
    assert.equal(t.days[6].startMs - t.days[0].startMs, 6 * 86400000);
  });
});

const REQ = {
  method: 'POST',
  url: 'https://api.contoh.id/v1/pesan',
  headers: [
    { name: 'Content-Type', value: 'application/json' },
    { name: 'Authorization', value: 'Bearer TOKEN_RAHASIA' },
  ],
  body: '{"nama":"Ara","pesan":"Halo, dunia!"}',
  hasBody: true,
  followRedirects: false,
  insecure: false,
};

describe('emitFetch/emitGo setara fixture mesin', () => {
  it('Fetch contoh bawaan tool, persis genFetch', () => {
    assert.equal(emitFetch(REQ),
      'const res = await fetch("https://api.contoh.id/v1/pesan", {\n' +
      '  method: "POST",\n' +
      '  headers: {\n' +
      '    "Content-Type": "application/json",\n' +
      '    "Authorization": "Bearer TOKEN_RAHASIA",\n' +
      '  },\n' +
      '  body: "{\\"nama\\":\\"Ara\\",\\"pesan\\":\\"Halo, dunia!\\"}",\n' +
      '});\n');
  });
  it('Go contoh bawaan tool, persis genGo', () => {
    assert.equal(emitGo(REQ),
      'package main\n\nimport (\n\t"fmt"\n\t"io"\n\t"net/http"\n\t"strings"\n)\n\nfunc main() {\n' +
      '\tbody := strings.NewReader("{\\"nama\\":\\"Ara\\",\\"pesan\\":\\"Halo, dunia!\\"}")\n' +
      '\treq, err := http.NewRequest("POST", "https://api.contoh.id/v1/pesan", body)\n' +
      '\tif err != nil {\n\t\tpanic(err)\n\t}\n' +
      '\treq.Header.Set("Content-Type", "application/json")\n' +
      '\treq.Header.Set("Authorization", "Bearer TOKEN_RAHASIA")\n' +
      '\tclient := http.DefaultClient\n' +
      '\tresp, err := client.Do(req)\n\tif err != nil {\n\t\tpanic(err)\n\t}\n\tdefer resp.Body.Close()\n\tdata, _ := io.ReadAll(resp.Body)\n\tfmt.Println(resp.Status)\n\tfmt.Println(string(data))\n}\n');
  });
  it('edit KV: ganti nilai header, tambah header, hapus body, ganti metode/URL', () => {
    const edited = {
      ...REQ, method: 'PUT', url: 'https://api.contoh.id/v2/pesan?x=1&y=<2>',
      headers: [{ name: 'Content-Type', value: 'text/plain' }, { name: 'X-Jejak', value: 'abc' }],
      body: '', hasBody: false, followRedirects: true,
    };
    const f = emitFetch(edited);
    assert.ok(f.includes('fetch("https://api.contoh.id/v2/pesan?x=1\\u0026y=\\u003c2\\u003e"'), f);
    assert.ok(f.includes('method: "PUT"'));
    assert.ok(f.includes('"X-Jejak": "abc"'));
    assert.ok(!f.includes('body:'));
    assert.ok(f.includes('redirect: "follow"'));
    const g = emitGo(edited);
    assert.ok(g.includes('http.NewRequest("PUT", "https://api.contoh.id/v2/pesan?x=1&y=<2>", nil)'), g);
    assert.ok(g.includes('req.Header.Set("X-Jejak", "abc")'));
    assert.ok(!g.includes('strings.NewReader'));
  });
  it('GET polos tanpa header/body; -k memunculkan klien TLS', () => {
    const get = { method: 'GET', url: 'https://x.id/', headers: [], body: '', hasBody: false, followRedirects: false, insecure: false };
    assert.equal(emitFetch(get), 'const res = await fetch("https://x.id/", {\n  method: "GET",\n});\n');
    assert.ok(emitGo({ ...get, insecure: true }).includes('InsecureSkipVerify: true'));
    assert.ok(emitGo({ ...get, insecure: true }).includes('"crypto/tls"'));
  });
  it('escape literal: jsStr HTML-escape Go, goQuote strconv.Quote', () => {
    assert.equal(jsStr('<a>&"b"\n'), '"\\u003ca\\u003e\\u0026\\"b\\"\\n"');
    assert.equal(goQuote('halo "dunia"\ncafé 😀'), '"halo \\"dunia\\"\\ncafé 😀"');
    assert.equal(goQuote('a\tbc'), '"a\\tb\\x01c"');
    assert.equal(goQuote('back\\slash'), '"back\\\\slash"');
  });
});

describe('entityPairs dari input/output mesin', () => {
  it('encode minimal: pasangan unik + hitungan', () => {
    const input = '<b>Halo & selamat</b>';
    const output = '&lt;b&gt;Halo &amp; selamat&lt;/b&gt;';
    assert.deepEqual(entityPairs(input, output, true), [
      { char: '<', entity: '&lt;', count: 2 },
      { char: '>', entity: '&gt;', count: 2 },
      { char: '&', entity: '&amp;', count: 1 },
    ]);
  });
  it('encode semua non-ASCII: emoji & aksen jadi heksa', () => {
    const pairs = entityPairs('café 😀', 'caf&#xE9; &#x1F600;', true);
    assert.deepEqual(pairs, [
      { char: 'é', entity: '&#xE9;', count: 1 },
      { char: '😀', entity: '&#x1F600;', count: 1 },
    ]);
  });
  it('decode: entitas bernama & numerik ke karakter', () => {
    const pairs = entityPairs('&lt;div&gt; &mdash; caf&#xE9;', '<div> — café', false);
    assert.deepEqual(pairs, [
      { char: '<', entity: '&lt;', count: 1 },
      { char: '>', entity: '&gt;', count: 1 },
      { char: '—', entity: '&mdash;', count: 1 },
      { char: 'é', entity: '&#xE9;', count: 1 },
    ]);
  });
  it('tanpa perubahan = tanpa pasangan; teks yang mirip entitas tak dikarang', () => {
    assert.deepEqual(entityPairs('halo dunia', 'halo dunia', true), []);
    // Input mengandung literal &amp; yang di-encode jadi &amp;amp;
    assert.deepEqual(entityPairs('&amp;', '&amp;amp;', true),
      [{ char: '&', entity: '&amp;', count: 1 }]);
  });
});
