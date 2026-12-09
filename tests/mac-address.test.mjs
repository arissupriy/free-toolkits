// Tes Kategori 8 NET-5: alamat MAC / EUI-48
// src/lib/devops-pipeline/mac-address.ts untuk #120.
// Aturan yang dikunci di sini:
// - Generator lokal (RNG disuntikkan & di-stub di tes): I/G=0 dan
//   U/L=1 SELALU; digit hex kedua oktet pertama ∈ {2,6,A,E}
//   (Jebakan 12). Mode OUI mempertahankan prefix apa adanya.
// - Parser menerima 4 notasi untuk alamat yang sama -> byte
//   identik; round-trip format->parse eksak.
// - Broadcast/multicast IPv4/nol dikenali KHUSUS (bukan vendor).
// - Modified EUI-64: sisip FF:FE + bit U/L DIBALIK (RFC 4291).
// - Input tidak sah ditolak BERPESAN (panjang salah, non-hex,
//   panjang EUI-64) — tidak ada pembersihan diam-diam.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMac,
  parseOuiPrefix,
  formatMac,
  forceLocalUnicast,
  generateMac,
  classifyMac,
  toModifiedEui64,
  formatEui64,
  linkLocalFromMac,
  MacParseError,
} from '../src/lib/devops-pipeline/index.ts';

const REF = [0x00, 0x1a, 0x2b, 0x3c, 0x4d, 0x5e];

describe('parser: empat notasi, satu alamat', () => {
  it('colon / hyphen / dot-Cisco / plain menghasilkan byte identik', () => {
    for (const s of ['00:1A:2B:3C:4D:5E', '00-1a-2b-3c-4d-5e', '001A.2B3C.4D5E', '001a2b3c4d5e']) {
      assert.deepEqual(Array.from(parseMac(s)), REF, s);
    }
  });
  it('round-trip format -> parse eksak untuk semua gaya', () => {
    const bytes = parseMac('02:9C:10:FE:00:A7');
    for (const style of ['colon', 'hyphen', 'dot', 'plain']) {
      assert.deepEqual(Array.from(parseMac(formatMac(bytes, style))), Array.from(bytes), style);
    }
    assert.equal(formatMac(bytes, 'colon'), '02:9C:10:FE:00:A7');
    assert.equal(formatMac(bytes, 'hyphen'), '02-9C-10-FE-00-A7');
    assert.equal(formatMac(bytes, 'dot'), '029C.10FE.00A7');
    assert.equal(formatMac(bytes, 'plain'), '029C10FE00A7');
  });
  it('input tidak sah ditolak berpesan, bukan dibersihkan diam-diam', () => {
    assert.throws(() => parseMac(''), MacParseError);
    assert.throws(() => parseMac('00:1A:2B:3C:4D'), /6 oktet/); // terlalu pendek
    assert.throws(() => parseMac('00:1A:2B:3C:4D:ZZ'), /bukan digit hex/);
    assert.throws(() => parseMac('001A2B3C4D5'), /12 digit hex/); // 11 digit
    assert.throws(() => parseMac('00:1A-2B:3C:4D:5E'), /tercampur/);
    assert.throws(() => parseMac('GG:1A:2B:3C:4D:5E'), MacParseError);
  });
  it('panjang EUI-64 ditolak sebagai 64 bit, bukan MAC', () => {
    assert.throws(() => parseMac('00:1A:2B:FF:FE:3C:4D:5E'), /EUI-64/);
    assert.throws(() => parseMac('001A.2BFF.FE3C.4D5E'), /EUI-64/);
    assert.throws(() => parseMac('001A2BFFFE3C4D5E'), /EUI-64/);
  });
  it('parseOuiPrefix: colon/hyphen/plain 3 oktet; selain itu ditolak', () => {
    assert.deepEqual(Array.from(parseOuiPrefix('00:1A:2B')), [0x00, 0x1a, 0x2b]);
    assert.deepEqual(Array.from(parseOuiPrefix('001A2B')), [0x00, 0x1a, 0x2b]);
    assert.throws(() => parseOuiPrefix('00:1A'), MacParseError);
    assert.throws(() => parseOuiPrefix(''), MacParseError);
  });
});

// RNG deterministik untuk tes (LCG) — produksi memakai WebCrypto.
function lcg(seed) {
  let state = seed >>> 0;
  return (buf) => {
    for (let i = 0; i < buf.length; i++) {
      state = (state * 1664525 + 1013904223) >>> 0;
      buf[i] = (state >>> 16) & 0xff;
    }
  };
}

describe('generator: invarian bit pada sampel besar', () => {
  it('mode lokal: I/G=0 & U/L=1 selalu, digit hex kedua ∈ {2,6,A,E} (2000 sampel)', () => {
    const rng = lcg(0xC0FFEE);
    for (let n = 0; n < 2000; n++) {
      const mac = generateMac(rng, { kind: 'local' });
      assert.equal(mac[0] & 0b01, 0, `I/G harus 0 pada ${formatMac(mac, 'colon')}`);
      assert.equal(mac[0] & 0b10, 0b10, `U/L harus 1 pada ${formatMac(mac, 'colon')}`);
      assert.ok(['2', '6', 'A', 'E'].includes(classifyMac(mac).secondHexDigit));
      const c = classifyMac(mac);
      assert.equal(c.multicast, false);
      assert.equal(c.local, true);
    }
  });
  it('forceLocalUnicast membersihkan multicast & menyalakan lokal', () => {
    assert.equal(forceLocalUnicast(0xff), 0xfe);
    assert.equal(forceLocalUnicast(0x01), 0x02);
    assert.equal(forceLocalUnicast(0x03), 0x02);
    assert.equal(forceLocalUnicast(0x00), 0x02);
  });
  it('mode OUI: prefix dipertahankan apa adanya, U/L mengikuti prefix', () => {
    const rng = lcg(42);
    const prefix = parseOuiPrefix('00:1A:2B'); // U/L = 0 (universal)
    for (let n = 0; n < 50; n++) {
      const mac = generateMac(rng, { kind: 'oui', prefix });
      assert.deepEqual(Array.from(mac.slice(0, 3)), [0x00, 0x1a, 0x2b]);
      assert.equal(classifyMac(mac).local, false, 'U/L mengikuti prefix, tidak dipaksa');
    }
  });
  it('mode murni: byte mentah RNG lolos apa adanya', () => {
    const fixed = (buf) => buf.set([0x01, 0x00, 0x5e, 0xaa, 0xbb, 0xcc].slice(0, buf.length));
    const mac = generateMac(fixed, { kind: 'pure' });
    assert.deepEqual(Array.from(mac), [0x01, 0x00, 0x5e, 0xaa, 0xbb, 0xcc]);
    assert.equal(classifyMac(mac).multicast, true, 'mode murni memang dapat multicast — UI wajib memperingatkan');
  });
});

describe('klasifikasi alamat khusus', () => {
  it('broadcast FF:FF:FF:FF:FF:FF dikenali khusus', () => {
    const c = classifyMac(parseMac('FF:FF:FF:FF:FF:FF'));
    assert.equal(c.broadcast, true);
    assert.equal(c.multicast, true);
    assert.equal(c.local, true);
  });
  it('multicast IPv4 01:00:5E:… dikenali; 01:00:5E:80:… bukan (bit ke-23 di luar rentang)', () => {
    assert.equal(classifyMac(parseMac('01:00:5E:7F:FF:FF')).ipv4Multicast, true);
    assert.equal(classifyMac(parseMac('01:00:5E:00:00:01')).ipv4Multicast, true);
    assert.equal(classifyMac(parseMac('01:00:5E:80:00:00')).ipv4Multicast, false);
  });
  it('alamat nol & universal vs lokal', () => {
    const zero = classifyMac(parseMac('00:00:00:00:00:00'));
    assert.equal(zero.zero, true);
    assert.equal(zero.local, false);
    assert.equal(classifyMac(parseMac('00:1A:2B:3C:4D:5E')).local, false);
    assert.equal(classifyMac(parseMac('02:1A:2B:3C:4D:5E')).local, true);
  });
});

describe('modified EUI-64 (RFC 4291)', () => {
  it('00:1A:2B:3C:4D:5E -> 02:1A:2B:FF:FE:3C:4D:5E (U/L dibalik 0->1, FF:FE disisipkan)', () => {
    const e = toModifiedEui64(parseMac('00:1A:2B:3C:4D:5E'));
    assert.equal(formatEui64(e), '02:1A:2B:FF:FE:3C:4D:5E');
  });
  it('alamat lokal 02:… -> U/L dibalik menjadi 0 pada EUI-64', () => {
    const e = toModifiedEui64(parseMac('02:9C:10:FE:00:A7'));
    assert.equal(formatEui64(e), '00:9C:10:FF:FE:FE:00:A7');
  });
  it('link-local fe80::/64 turunan EUI-64 terkompresi dengan benar', () => {
    assert.equal(linkLocalFromMac(parseMac('00:1A:2B:3C:4D:5E')), 'fe80::21a:2bff:fe3c:4d5e');
  });
});
