// Tes #119: src/lib/devops-pipeline/user-agent.ts di atas Bowser 2.15.1.
// Aturan yang dikunci (konsep §2 #119 + delta 08-07):
// - UAParser.js DILARANG: tidak ada di package.json / package-lock.
// - Nilai beku UA Reduction tampil APA ADANYA + lencana beku; model
//   ponsel TIDAK diidentifikasi dari "K"; Windows NT 10.0 TIDAK
//   diklaim sebagai Windows 10 saja.
// - Setiap klaim membawa token buktinya; string tak dikenal adalah
//   hasil sah ("tidak dikenal"), string kosong tidak meledak
//   (Bowser melempar untuk string kosong — pembungkus menjaganya).
// - Deteksi bot = bot yang MENGAKU, dinyatakan sebagai klaim.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  analyzeUa,
  tokenizeUa,
  SAMPLE_UAS,
  UA_PARSER_VERSION,
} from '../src/lib/devops-pipeline/user-agent.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const sample = (id) => SAMPLE_UAS.find((s) => s.id === id).ua;
const claim = (a, key) => a.claims.find((c) => c.key === key);

describe('user-agent (#119) — lisensi & pin', () => {
  it('bowser terpin exact 2.15.1 di package.json dan modul menyatakannya', () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.equal(pkg.dependencies.bowser, '2.15.1');
    assert.equal(UA_PARSER_VERSION, pkg.dependencies.bowser);
  });

  it('ua-parser-js TIDAK ada di package.json maupun package-lock (Jebakan 1)', () => {
    const pkgText = readFileSync(path.join(root, 'package.json'), 'utf8');
    const lockText = readFileSync(path.join(root, 'package-lock.json'), 'utf8');
    assert.ok(!pkgText.includes('ua-parser-js'));
    assert.ok(!lockText.includes('ua-parser-js'));
  });
});

describe('user-agent (#119) — fixture terkurasi', () => {
  it('Chrome desktop: browser/engine/OS dari Bowser + bukti token + beku versi & platform', () => {
    const a = analyzeUa(sample('chrome-windows'));
    assert.equal(a.status, 'parsed');
    assert.equal(claim(a, 'browser').value, 'Chrome 140.0.0.0');
    assert.equal(claim(a, 'browser').evidence, 'Chrome/140.0.0.0');
    assert.equal(claim(a, 'engine').value, 'Blink');
    assert.equal(claim(a, 'engine').evidence, 'AppleWebKit/537.36');
    assert.match(claim(a, 'os').value, /^Windows/);
    assert.equal(claim(a, 'os').evidence, 'Windows NT 10.0');
    assert.match(claim(a, 'os').note, /juga dipakai Windows 11/);
    assert.ok(a.frozen.some((f) => f.token === 'Chrome/140.0.0.0'));
    assert.ok(a.frozen.some((f) => f.token === 'Windows NT 10.0'));
    assert.equal(a.selfDeclaredBot, null);
  });

  it('Chrome Android tereduksi: nilai beku tampil apa adanya, model TIDAK diidentifikasi dari K', () => {
    const a = analyzeUa(sample('chrome-android'));
    assert.equal(a.status, 'parsed');
    assert.equal(claim(a, 'os').value, 'Android 10');
    assert.equal(claim(a, 'platform').value, 'mobile');
    assert.ok(a.frozen.some((f) => f.token === 'K'));
    assert.ok(a.frozen.some((f) => f.token === 'Android 10'));
    // Tidak ada klaim model perangkat apa pun.
    assert.ok(!JSON.stringify(a.claims).match(/Pixel|Galaxy|SM-|Redmi/i));
    assert.equal(claim(a, 'platform').evidence, 'Mobile');
  });

  it('Safari iOS: versi Safari dari token Version/, BUKAN dari Safari/604.1', () => {
    const a = analyzeUa(sample('safari-ios'));
    assert.equal(claim(a, 'browser').value, 'Safari 18.0');
    assert.equal(claim(a, 'browser').evidence, 'Version/18.0');
    assert.equal(claim(a, 'engine').value, 'WebKit 605.1.15');
    assert.equal(claim(a, 'os').value, 'iOS 18.0');
    assert.match(claim(a, 'platform').value, /iPhone/);
  });

  it('Firefox: Gecko terbukti dari token Gecko/, versi dari Firefox/', () => {
    const a = analyzeUa(sample('firefox-windows'));
    assert.equal(claim(a, 'browser').value, 'Firefox 133.0');
    assert.equal(claim(a, 'browser').evidence, 'Firefox/133.0');
    assert.equal(claim(a, 'engine').value, 'Gecko 20100101');
  });

  it('Edge: token Edg/ mengalahkan token Chrome/ generik (prioritas parser)', () => {
    const a = analyzeUa(sample('edge-windows'));
    assert.equal(claim(a, 'browser').value, 'Microsoft Edge 140.0.0.0');
    assert.equal(claim(a, 'browser').evidence, 'Edg/140.0.0.0');
  });

  it('Googlebot: bot yang MENGAKU — dinyatakan sebagai klaim, bukan kepastian', () => {
    const a = analyzeUa(sample('googlebot'));
    assert.equal(a.status, 'parsed');
    assert.equal(claim(a, 'browser').value, 'Googlebot 2.1');
    assert.ok(a.selfDeclaredBot);
    assert.match(a.selfDeclaredBot.token, /Googlebot/);
    assert.match(a.selfDeclaredBot.note, /klaim/i);
    assert.equal(claim(a, 'os').status, 'absent');
    assert.equal(claim(a, 'engine').status, 'absent');
  });

  it('string sampah → "tidak dikenal" yang sah, tanpa crash', () => {
    const a = analyzeUa('halo ini bukan user agent sama sekali');
    assert.equal(a.status, 'unknown');
    assert.deepEqual(a.claims, []);
    assert.ok(a.tokens.length > 0); // token tetap ditampilkan untuk dibedah
  });

  it('string kosong/spasi → status empty, Bowser tidak dipanggil (ia melempar)', () => {
    assert.equal(analyzeUa('').status, 'empty');
    assert.equal(analyzeUa('   ').status, 'empty');
  });
});

describe('user-agent (#119) — tokenizer meja bedah', () => {
  it('offset token memotong string asli dengan tepat', () => {
    const ua = sample('chrome-windows');
    for (const t of tokenizeUa(ua)) {
      assert.equal(ua.slice(t.start, t.end), t.text);
    }
  });

  it('token dikenal berlabel peran; token Safari/ dijelaskan sebagai build WebKit', () => {
    const toks = tokenizeUa(sample('safari-ios'));
    const safari = toks.find((t) => t.text.startsWith('Safari/'));
    assert.match(safari.note, /build WebKit/);
    const mozilla = toks.find((t) => t.text.startsWith('Mozilla/'));
    assert.equal(mozilla.role, 'compat');
    const ver = toks.find((t) => t.text.startsWith('Version/'));
    assert.equal(ver.role, 'browser-version');
  });

  it('setiap contoh terkurasi terurai tanpa status empty', () => {
    for (const s of SAMPLE_UAS) {
      assert.notEqual(analyzeUa(s.ua).status, 'empty', s.id);
    }
  });
});
