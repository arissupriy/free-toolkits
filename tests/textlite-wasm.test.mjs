// Tes perilaku Node untuk text-lite.wasm (TinyGo, Kategori 5 TXT-1) —
// DISIPLIN Jebakan 13 (delta 05-14): regexp/sort/strings/strconv/netip
// TinyGo dapat diimpor tetapi TIDAK lulus tes penuh di upstream, jadi
// setiap handler dibuktikan pada Wasm yang BENAR-BENAR dibangun, bukan
// hanya go test: netip menolak leading zero, RE2 menolak
// lookahead/backreference dengan kode PATTERN_UNSUPPORTED_IN_RE2,
// strconv.Quote/QuoteToASCII persis, punycode cocok dengan WHATWG
// Node (url.domainToASCII lewat new URL).
// Jalankan: node tests/textlite-wasm.test.mjs  (setelah npm run build)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = new URL('..', import.meta.url).pathname;
const manifest = JSON.parse(readFileSync(root + 'src/generated/wasm-manifest.json', 'utf8'));

const tmp = `/tmp/glue-textlite-${process.pid}.cjs`;
writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
require(tmp);
const Go = globalThis.Go;
if (!Go) throw new Error('glue TinyGo tidak memasang global Go');
const go = new Go();
const bytes = readFileSync(root + 'public/wasm/' + manifest['text-lite']);
const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
void go.run(instance);
for (let i = 0; i < 200 && typeof globalThis.__textLiteExec !== 'function'; i++) await new Promise((r) => setTimeout(r, 10));
if (typeof globalThis.__textLiteExec !== 'function') throw new Error('__textLiteExec tidak terdaftar');

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  ok', name); } else { fail++; console.log('  FAIL', name, extra); }
}

const enc = new TextEncoder();
const dec = new TextDecoder();
function call(action, text, opts = {}) {
  return globalThis.__textLiteExec(action, enc.encode(text), JSON.stringify(opts));
}
function callJSON(action, text, opts = {}) {
  const res = call(action, text, opts);
  if (!res.ok) throw new Error(`${action} error: ${res.error}`);
  return JSON.parse(dec.decode(res.data));
}

// --- #83 extract: vektor wajib rencana ---
{
  const fixture = [
    'Hubungi budi@example.co.id atau budi@example.co.id lagi.',
    'Gambar: file@2x.png bukan email. IP lama 010.0.0.1 dan 999.1.1.1 salah.',
    'Server di 192.0.2.10 dan ::ffff:192.0.2.1 serta 2001:db8::1.',
    'Kunjungi https://contoh.id/halaman. Mirror (https://contoh.id/a(b)) ya.',
    'Login https://user@host.id/masuk bukan email tersendiri.',
    'Situs https://münchen.de/start dan https://xn--mnchen-3ya.de/start.',
  ].join('\n');
  const ex = callJSON('extract', fixture);
  check('email dedupe occurrences=2', ex.emails.some((e) => e.value === 'budi@example.co.id' && e.occurrences === 2), JSON.stringify(ex.emails));
  check('file@2x.png ditolak (ekstensi berkas)', ex.rejected.some((r) => r.value.startsWith('file@2x.png') && r.kind === 'email' && r.reason.includes('ekstensi berkas')));
  check('010.0.0.1 ditolak (netip leading zero)', ex.rejected.some((r) => r.value === '010.0.0.1' && r.reason.includes('leading zero')));
  check('999.1.1.1 ditolak (>255)', ex.rejected.some((r) => r.value === '999.1.1.1'));
  check('::ffff:192.0.2.1 diterima IPv6', ex.ips.some((i) => i.value === '::ffff:192.0.2.1' && i.version === 6), JSON.stringify(ex.ips));
  check('ekor IPv4-mapped bukan temuan sendiri', !ex.ips.some((i) => i.value === '192.0.2.1'));
  check('URL titik penutup dipangkas', ex.urls.some((u) => u.value === 'https://contoh.id/halaman'));
  check('URL kurung seimbang utuh', ex.urls.some((u) => u.value === 'https://contoh.id/a(b)'));
  check('email di dalam URL dieksklusi', !ex.emails.some((e) => e.value === 'user@host.id'));
  const mun = ex.urls.find((u) => u.value.includes('münchen'));
  check('punycodeHost münchen', mun?.punycodeHost === 'xn--mnchen-3ya.de', JSON.stringify(mun));
  check('punycode == Node WHATWG', new URL('https://münchen.de/').hostname === 'xn--mnchen-3ya.de');
  const xn = ex.urls.find((u) => u.value.includes('xn--'));
  check('unicodeHost xn-- dibalik', xn?.unicodeHost === 'münchen.de', JSON.stringify(xn));
}

// --- #85 escape: dialek + strconv + JSON tangan ---
{
  const std = callJSON('escape-codec', "O'Brien", { target: 'sql', dialect: 'standard', mode: 'escape' });
  check("SQL standard O''Brien", std.result === "O''Brien", std.result);
  const my = callJSON('escape-codec', "O'Brien", { target: 'sql', dialect: 'mysql', mode: 'escape' });
  check("SQL MySQL O\\'Brien", my.result === "O\\'Brien", my.result);
  const pg = callJSON('escape-codec', 'a\nb', { target: 'sql', dialect: 'postgresql', mode: 'escape', pgE: true });
  check("PG E'a\\nb'", pg.result === "E'a\\nb'", pg.result);
  const pgBack = callJSON('escape-codec', "E'a\\nb'", { target: 'sql', dialect: 'postgresql', mode: 'unescape', pgE: true });
  check('PG E round-trip', pgBack.result === 'a\nb', JSON.stringify(pgBack.result));
  const goA = callJSON('escape-codec', 'café\n', { target: 'go', mode: 'escape', goAscii: true });
  check('Go QuoteToASCII persis', goA.result === '"caf\\u00e9\\n"', goA.result);
  const goQ = callJSON('escape-codec', 'halo\n', { target: 'go', mode: 'escape' });
  check('Go Quote persis', goQ.result === '"halo\\n"', goQ.result);
  const js = callJSON('escape-codec', 'a/b', { target: 'json', mode: 'escape' });
  check('JSON: / tidak di-escape', js.result === 'a/b', js.result);
  const one = callJSON('escape-codec', '\\\\n', { target: 'json', mode: 'unescape' });
  check('unescape tepat satu lapis + residual', one.result === '\\n' && one.residualEscape === true, JSON.stringify(one));
  const errHtml = call('escape-codec', 'x', { target: 'html', mode: 'escape' });
  check('target html tidak ada (delta 05-11)', !errHtml.ok && String(errHtml.error).includes('VALIDATION_FAILED'));
  const errUrl = call('escape-codec', 'x', { target: 'url', mode: 'escape' });
  check('target url tidak ada (delta 05-11)', !errUrl.ok && String(errUrl.error).includes('VALIDATION_FAILED'));
  const errJson = call('escape-codec', '"\\q"', { target: 'json', mode: 'unescape' });
  check('JSON \\q -> INVALID_ESCAPE_SEQUENCE', !errJson.ok && String(errJson.error).includes('INVALID_ESCAPE_SEQUENCE'));
  const errSurr = call('escape-codec', '"\\ud800"', { target: 'json', mode: 'unescape' });
  check('surrogate tunggal -> error eksplisit', !errSurr.ok && String(errSurr.error).includes('INVALID_ESCAPE_SEQUENCE'));
  const xml = callJSON('escape-codec', '&lt;&#x41;', { target: 'xml', mode: 'unescape' });
  check('XML unescape entitas + numerik', xml.result === '<A', xml.result);
  const errXml = call('escape-codec', '&nbsp;', { target: 'xml', mode: 'unescape' });
  check('XML &nbsp; -> error eksplisit', !errXml.ok && String(errXml.error).includes('INVALID_ESCAPE_SEQUENCE'));
}

// --- re2-replace: Jebakan 13 (RE2 menolak konstruksi non-reguler) ---
{
  for (const [name, pattern] of [['lookahead', '(?=a)a'], ['lookbehind', '(?<=a)b'], ['backreference', '(a)\\1'], ['atomic group', '(?>a)']]) {
    const res = call('re2-replace', 'aab', { pattern, replacement: 'x' });
    check(`${name} -> PATTERN_UNSUPPORTED_IN_RE2`, !res.ok && String(res.error).includes('PATTERN_UNSUPPORTED_IN_RE2'), String(res.error));
  }
  const bad = call('re2-replace', 'a', { pattern: '(', replacement: 'x' });
  check('regex rusak -> INVALID_REGEX', !bad.ok && String(bad.error).includes('INVALID_REGEX'));
  const dollar = callJSON('re2-replace', 'aaa', { pattern: 'a+', replacement: '[$&]' });
  check('$& literal di Go Expand', dollar.result === '[$&]', dollar.result);
  const named = callJSON('re2-replace', '2026-12', { pattern: '(?P<y>\\d{4})-\\d{2}', replacement: '${y}' });
  check('grup bernama RE2 didukung', named.result === '2026', named.result);
}

// --- lines-process dasar (fondasi #73) ---
{
  const lp = callJSON('lines-process', 'b\na\nb\n', { dedupe: 'first', sort: 'asc' });
  check('lines dedupe+sort+statistik', lp.result === 'a\nb\n' && lp.stats.linesIn === 3 && lp.stats.removed === 1, JSON.stringify(lp));
}

// --- TXT-2: lines-process pra-proses + sort code point (gerbang rencana) ---
{
  const gate = callJSON('lines-process', 'apple\nZebra\n2\n10\n1', { dedupe: 'off', sort: 'asc' });
  check('sort code point: 1,10,2,Zebra,apple', gate.result === '1\n10\n2\nZebra\napple', gate.result);
  const trim = callJSON('lines-process', ' a \na\n a\n', { dedupe: 'first', trim: true });
  check('trim membentuk kunci (keluaran = baris asli pertama)', trim.result === ' a \n' && trim.stats.removed === 2, JSON.stringify(trim));
  const trimOff = callJSON('lines-process', ' a \na\n a\n', { dedupe: 'first' });
  check('tanpa trim ketiganya unik', trimOff.stats.linesOut === 3, JSON.stringify(trimOff));
  const ic = callJSON('lines-process', 'Apple\napple\nAPPLE', { dedupe: 'first', ignoreCase: true });
  check('ignoreCase menyatukan Apple/apple/APPLE', ic.result === 'Apple' && ic.stats.linesOut === 1, JSON.stringify(ic));
  const nfcIn = 'caf\u00e9\ncafe\u0301\n'; // é U+00E9 vs e + U+0301
  const raw = callJSON('lines-process', nfcIn, { dedupe: 'first' });
  check('NFC mentah: é dan e+U+0301 tetap 2 baris', raw.stats.linesOut === 2, JSON.stringify(raw));
  const nfc = callJSON('lines-process', nfcIn, { dedupe: 'first', nfc: true });
  check('NFC aktif: é dan e+U+0301 menyatu (norm TinyGo terbukti di Wasm)', nfc.stats.linesOut === 1 && nfc.result === 'caf\u00e9\n', JSON.stringify(nfc));
  const crlf = callJSON('lines-process', 'a\r\nb\r\na\r\n', { dedupe: 'last' });
  check('CRLF ditoleransi per baris + dedupe last', crlf.result === 'b\na\n' && crlf.stats.linesIn === 3, JSON.stringify(crlf));
  const stable = callJSON('lines-process', 'b\nB\na', { dedupe: 'off', sort: 'asc', ignoreCase: true });
  check('sort stabil atas kunci ignoreCase', stable.result === 'a\nb\nB', stable.result);
}

// --- TXT-2: re2-replace flags, whole word, sampel pratinjau ---
{
  const fi = callJSON('re2-replace', 'ABC abc', { pattern: 'abc', replacement: 'x', flags: 'i' });
  check('flag i RE2', fi.result === 'x x' && fi.matches === 2, JSON.stringify(fi));
  const noS = callJSON('re2-replace', 'a\nb', { pattern: 'a.b', replacement: 'x' });
  const withS = callJSON('re2-replace', 'a\nb', { pattern: 'a.b', replacement: 'x', flags: 's' });
  check('flag s (dotall) RE2', noS.matches === 0 && withS.matches === 1, JSON.stringify({ noS, withS }));
  const fm = callJSON('re2-replace', 'a\nb', { pattern: '^b', replacement: 'x', flags: 'm' });
  check('flag m (multiline) RE2', fm.result === 'a\nx' && fm.matches === 1, JSON.stringify(fm));
  const badFlag = call('re2-replace', 'a', { pattern: 'a', replacement: 'x', flags: 'x' });
  check('flag tak dikenal -> VALIDATION_FAILED', !badFlag.ok && String(badFlag.error).includes('VALIDATION_FAILED'), String(badFlag.error));
  const ww = callJSON('re2-replace', 'cat concat cat', { pattern: 'cat', replacement: 'dog', wholeWord: true });
  check('whole word RE2 (grup non-tangkap)', ww.result === 'dog concat dog' && ww.matches === 2, JSON.stringify(ww));
  const samples = callJSON('re2-replace', 'a 42 b 7', { pattern: '(\\d+)', replacement: '<$1>' });
  check('sampel pratinjau RE2 (Expand per match)', JSON.stringify(samples.samples) === JSON.stringify([{ match: '42', replacement: '<42>' }, { match: '7', replacement: '<7>' }]), JSON.stringify(samples));
  const namedJs = callJSON('re2-replace', '2026-12', { pattern: '(?<y>\\d{4})-\\d{2}', replacement: '${y}' });
  check('grup bernama sintaks (?<y>) juga didukung RE2', namedJs.result === '2026', namedJs.result);
}

console.log(`\ntextlite-wasm: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
