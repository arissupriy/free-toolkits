import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseUrl, buildUrl, encodeComponent, decodeComponent, encodeFullUrl, decodeFullUrl } from '../src/lib/dev-pipeline/url-client.ts';

describe('url-client (#51)', () => {
  it('parseUrl memecah komponen + param', () => {
    const p = parseUrl('https://user:pass@contoh.id:8080/jalan/x?a=1&b=dua%20kata&b=3#frag');
    assert.equal(p.valid, true);
    assert.equal(p.protocol, 'https:');
    assert.equal(p.hostname, 'contoh.id');
    assert.equal(p.port, '8080');
    assert.equal(p.pathname, '/jalan/x');
    assert.equal(p.hash, '#frag');
    assert.equal(p.username, 'user');
    assert.deepEqual(p.params, [
      { key: 'a', value: '1' },
      { key: 'b', value: 'dua kata' },
      { key: 'b', value: '3' },
    ]);
  });

  it('parseUrl menolak URL tanpa skema', () => {
    const p = parseUrl('contoh.id/jalan');
    assert.equal(p.valid, false);
    assert.match(p.error ?? '', /skema/);
  });

  it('buildUrl merakit + encode param', () => {
    const { url, error } = buildUrl('https://contoh.id/cari', [
      { key: 'q', value: 'hello world' },
      { key: 'tag', value: 'a&b' },
      { key: '', value: '' },
    ]);
    assert.equal(error, undefined);
    assert.equal(url, 'https://contoh.id/cari?q=hello+world&tag=a%26b');
  });

  it('buildUrl mempertahankan kunci duplikat berurutan', () => {
    const { url } = buildUrl('https://x.id/', [
      { key: 'a', value: '1' },
      { key: 'a', value: '2' },
    ]);
    assert.equal(url, 'https://x.id/?a=1&a=2');
  });

  it('encode/decode komponen round-trip', () => {
    const raw = 'a b&c=d?/é';
    const enc = encodeComponent(raw);
    assert.equal(enc, 'a%20b%26c%3Dd%3F%2F%C3%A9');
    assert.equal(decodeComponent(enc).value, raw);
    assert.equal(decodeComponent('%ZZ').error !== undefined, true);
  });

  it('encode/decode URL penuh', () => {
    const u = 'https://contoh.id/jalan dengan spasi/?q=a b';
    assert.equal(encodeFullUrl(u), 'https://contoh.id/jalan%20dengan%20spasi/?q=a%20b');
    assert.equal(decodeFullUrl(encodeFullUrl(u)).value, u);
  });
});
