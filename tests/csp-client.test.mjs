// Tes #70 CSP Header Builder (Tier-3 JS): logika builder murni.
// Gerbang utama delta 04-08: preset TIDAK BOLEH mengandung
// 'unsafe-inline'/'unsafe-eval'/'*' (builder tidak pernah menyarankan
// nilai berbahaya sebagai default), serialisasi deterministik, dan
// ekspor header/_headers/<meta> benar bentuknya.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CSP_PRESETS, presetState, emptyState, buildCsp, addSource,
  removeSource, validateSource, dangerousSources, toHeaderPair,
  toHeadersSnippet, toMetaTag, NONCE_PLACEHOLDER,
} from '../src/lib/crypto-pipeline/csp-client.ts';

describe('preset strict-first (#70)', () => {
  for (const p of CSP_PRESETS) {
    it(`preset ${p.key} bebas nilai berbahaya`, () => {
      const state = presetState(p.key);
      const csp = buildCsp(state);
      assert.ok(!csp.includes("'unsafe-inline'"), csp);
      assert.ok(!csp.includes("'unsafe-eval'"), csp);
      assert.ok(!/(^|\s)\*(\s|;|$)/.test(csp), csp);
      assert.deepEqual(dangerousSources(state), []);
    });
  }

  it('preset ketat: default-src none + nonce/strict-dynamic + upgrade', () => {
    const csp = buildCsp(presetState('ketat'));
    assert.ok(csp.startsWith("default-src 'none';"), csp);
    assert.ok(csp.includes(`script-src ${NONCE_PLACEHOLDER} 'strict-dynamic'`), csp);
    assert.ok(csp.includes("object-src 'none'"), csp);
    assert.ok(csp.includes("base-uri 'none'"), csp);
    assert.ok(csp.endsWith('upgrade-insecure-requests'), csp);
  });

  it('preset api: semua direktif fetch none + sandbox kosong', () => {
    const csp = buildCsp(presetState('api'));
    assert.ok(csp.includes("default-src 'none'"), csp);
    assert.ok(csp.includes("frame-ancestors 'none'"), csp);
    assert.ok(/(^|; )sandbox(;|$)/.test(csp), csp);
  });

  it('preset spa/statis: tanpa unsafe-inline di style-src sekalipun', () => {
    for (const key of ['spa', 'statis']) {
      const csp = buildCsp(presetState(key));
      assert.ok(csp.includes("style-src 'self'"), `${key}: ${csp}`);
    }
  });
});

describe('serialisasi & manipulasi sumber (#70)', () => {
  it('urutan direktif mengikuti DIRECTIVE_ORDER (default-src dulu)', () => {
    let s = emptyState();
    s = addSource(s, 'img-src', "'self'");
    s = addSource(s, 'default-src', "'none'");
    s = addSource(s, 'script-src', "'self'");
    const csp = buildCsp(s);
    assert.ok(csp.indexOf('default-src') < csp.indexOf('script-src'), csp);
    assert.ok(csp.indexOf('script-src') < csp.indexOf('img-src'), csp);
  });

  it("'none' eksklusif dua arah", () => {
    let s = emptyState();
    s = addSource(s, 'default-src', "'self'");
    s = addSource(s, 'default-src', 'contoh.com');
    s = addSource(s, 'default-src', "'none'");
    assert.deepEqual(s.sources['default-src'], ["'none'"]);
    s = addSource(s, 'default-src', "'self'");
    assert.deepEqual(s.sources['default-src'], ["'self'"]);
  });

  it('sumber duplikat tidak digandakan; removeSource membersihkan', () => {
    let s = emptyState();
    s = addSource(s, 'img-src', 'data:');
    s = addSource(s, 'img-src', 'data:');
    assert.deepEqual(s.sources['img-src'], ['data:']);
    s = removeSource(s, 'img-src', 'data:');
    assert.equal(buildCsp(s), '');
  });

  it('state kosong menghasilkan header kosong', () => {
    assert.equal(buildCsp(emptyState()), '');
  });
});

describe('validasi sumber (#70)', () => {
  it('menerima bentuk yang sah', () => {
    for (const v of ["'self'", "'none'", "'strict-dynamic'", 'https:', 'data:', 'blob:', 'wss:', 'contoh.com', '*.contoh.com', 'https://cdn.contoh.com', "'nonce-AbC123+/='", "'sha256-AbC123+/='"]) {
      assert.equal(validateSource(v), null, v);
    }
  });

  it('menolak bentuk yang rusak', () => {
    for (const v of ['', '  ', 'dua kata', 'a;b', 'a,b', 'self', 'nonce-tanpa-kutip']) {
      assert.ok(validateSource(v) !== null, JSON.stringify(v));
    }
  });
});

describe('deteksi nilai berbahaya (#70)', () => {
  it('menandai unsafe-inline/unsafe-eval/wildcard/http/data-script', () => {
    let s = emptyState();
    s = addSource(s, 'script-src', "'unsafe-inline'");
    s = addSource(s, 'script-src', "'unsafe-eval'");
    s = addSource(s, 'img-src', '*');
    s = addSource(s, 'connect-src', 'http:');
    s = addSource(s, 'script-src', 'data:');
    const danger = dangerousSources(s);
    assert.equal(danger.length, 5);
    assert.ok(danger.every((d) => d.reason.length > 10));
    assert.ok(danger.some((d) => d.directive === 'script-src' && d.value === "'unsafe-eval'"));
  });

  it('nilai aman tidak ditandai', () => {
    let s = emptyState();
    s = addSource(s, 'img-src', 'data:'); // data: aman untuk gambar
    s = addSource(s, 'script-src', "'self'");
    assert.deepEqual(dangerousSources(s), []);
  });
});

describe('ekspor (#70)', () => {
  it('header pair memakai nama yang benar; report-only mengganti nama', () => {
    const s = presetState('statis');
    assert.ok(toHeaderPair(s).startsWith('Content-Security-Policy: default-src'));
    const ro = { ...s, reportOnly: true };
    assert.ok(toHeaderPair(ro).startsWith('Content-Security-Policy-Report-Only: '));
  });

  it('snippet _headers berbentuk path /* + header menjorok', () => {
    const snip = toHeadersSnippet(presetState('api'));
    assert.ok(snip.startsWith('/*\n  Content-Security-Policy: '), snip);
  });

  it('tag meta membuang frame-ancestors, report-uri, dan sandbox', () => {
    let s = presetState('api');
    s = addSource(s, 'report-uri', 'https://contoh.com/laporan');
    const meta = toMetaTag(s);
    assert.ok(meta.startsWith('<meta http-equiv="Content-Security-Policy" content="'), meta);
    assert.ok(!meta.includes('frame-ancestors'), meta);
    assert.ok(!meta.includes('report-uri'), meta);
    assert.ok(!meta.includes('sandbox'), meta);
    assert.ok(meta.includes("default-src 'none'"), meta);
  });
});
