// Tes Kategori 8 NET-1: mesin IP bersama src/lib/net-calc/ — parser ketat
// (delta 08-13 / konsep §7.6) + aritmetika subnet BigInt (#113).
// Aturan yang dikunci di sini:
// - Semua hitungan alamat BigInt sampai render; total /0 IPv6 adalah
//   string 2^128 PERSIS, bukan aproksimasi Number (Jebakan 6).
// - Penolakan berpesan: oktet >255, leading-zero oktet IPv4 (ambiguitas
//   oktal), zone ID %eth0, prefix di luar rentang — tidak pernah ditebak.
// - Cabang embedded IPv4 (sisa U10, keputusan NET-1): DITERIMA hanya pada
//   alamat IPv4-mapped (::ffff:a.b.c.d) dan IPv4-compatible (::a.b.c.d)
//   karena formatter kanonis menampilkan nilai embedded APA ADANYA pada
//   dua rentang itu (round-trip eksak terbukti di bawah); bentuk embedded
//   di posisi lain DITOLAK berpesan, bukan diubah diam-diam ke hextet.
// - "Usable hosts" berlabel: total-2 hanya IPv4 umum; /31 mengikuti
//   RFC 3021; /32 host route; IPv6 tidak punya usable ala broadcast.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseIp,
  formatIp,
  formatIpExpanded,
  formatIpBinary,
  formatIpHex,
  classifyIp,
  formatCount,
  parsePrefix,
  parseCidr,
  computeSubnet,
  decomposeRange,
  rangeTotal,
} from '../src/lib/net-calc/index.ts';

const v6 = (s) => parseIp(s).value;

describe('parseIp — IPv4 kanonis', () => {
  it('mengurai dotted-quad ke BigInt yang benar', () => {
    const ip = parseIp('192.168.1.1');
    assert.equal(ip.family, 4);
    assert.equal(ip.value, 3232235777n);
    assert.equal(ip.embeddedIpv4, false);
  });
  it('menerima tepi 0.0.0.0 dan 255.255.255.255', () => {
    assert.equal(parseIp('0.0.0.0').value, 0n);
    assert.equal(parseIp('255.255.255.255').value, 4294967295n);
  });
  it('memangkas spasi luar, menolak spasi di dalam', () => {
    assert.equal(parseIp('  10.0.0.1 ').value, 167772161n);
    assert.throws(() => parseIp('10. 0.0.1'), /tidak sah/);
  });
});

describe('parseIp — penolakan IPv4 berpesan (delta 08-13)', () => {
  it('oktet >255 ditolak', () => {
    assert.throws(() => parseIp('192.168.1.256'), /melebihi 255/);
    assert.throws(() => parseIp('999.1.1.1'), /melebihi 255/);
  });
  it('leading zero ditolak sebagai ambigu oktal', () => {
    assert.throws(() => parseIp('192.168.001.1'), /leading zero/);
    assert.throws(() => parseIp('010.0.0.1'), /leading zero/);
    // "0" tunggal tetap sah.
    assert.equal(parseIp('0.1.2.3').value, 66051n);
  });
  it('jumlah oktet salah ditolak', () => {
    assert.throws(() => parseIp('192.168.1'), /4 oktet/);
    assert.throws(() => parseIp('192.168.1.1.1'), /4 oktet/);
  });
  it('oktet non-digit / kosong / bertanda ditolak', () => {
    assert.throws(() => parseIp('192.168.a.1'), /tidak sah/);
    assert.throws(() => parseIp('192.168..1'), /tidak sah/);
    assert.throws(() => parseIp('192.168.-1.1'), /tidak sah/);
    assert.throws(() => parseIp('192.168.+1.1'), /tidak sah/);
  });
});

describe('parseIp — IPv6 kanonis + kompresi ::', () => {
  it('mengurai alamat penuh 8 grup', () => {
    const ip = parseIp('2001:0db8:0000:0000:0000:ff00:0042:8329');
    assert.equal(ip.family, 6);
    assert.equal(formatIp(ip.value, 6), '2001:db8::ff00:42:8329');
  });
  it('mengurai :: dan ::1', () => {
    assert.equal(v6('::'), 0n);
    assert.equal(v6('::1'), 1n);
    assert.equal(v6('fe80::1'), (0xfe80n << 112n) | 1n);
  });
  it('huruf besar diterima, keluaran kanonis huruf kecil', () => {
    assert.equal(formatIp(v6('FE80::ABCD'), 6), 'fe80::abcd');
  });
  it('nilai BigInt eksak untuk alamat terdokumentasi', () => {
    assert.equal(v6('2001:db8::1'), (0x2001n << 112n) | (0xdb8n << 96n) | 1n);
  });
});

describe('parseIp — penolakan IPv6 berpesan (delta 08-13)', () => {
  it('zone ID ditolak dengan pesan khusus', () => {
    assert.throws(() => parseIp('fe80::1%eth0'), /Zone ID/);
    assert.throws(() => parseIp('fe80::1%25eth0'), /Zone ID/);
  });
  it(':: ganda ditolak', () => {
    assert.throws(() => parseIp('2001:db8::1::2'), /hanya boleh muncul sekali/);
  });
  it('grup tidak sah ditolak', () => {
    assert.throws(() => parseIp('gggg::1'), /tidak sah/);
    assert.throws(() => parseIp('12345::'), /tidak sah/);
    assert.throws(() => parseIp('2001:db8:::1'), /tidak sah/);
    assert.throws(() => parseIp(':2001:db8::1'), /tidak sah/);
    assert.throws(() => parseIp('2001:db8::1:'), /tidak sah/);
  });
  it('jumlah grup salah ditolak', () => {
    assert.throws(() => parseIp('1:2:3:4:5:6:7'), /8 grup/);
    assert.throws(() => parseIp('1:2:3:4:5:6:7:8:9'), /8 grup/);
    assert.throws(() => parseIp('1:2:3:4:5:6:7:8::'), /8 grup/);
  });
  it('input kosong / tak dikenal ditolak', () => {
    assert.throws(() => parseIp(''), /kosong/);
    assert.throws(() => parseIp('halo'), /tidak dikenali/);
  });
});

describe('cabang embedded IPv4 — keputusan NET-1 (delta 08-13)', () => {
  it('::ffff:192.0.2.1 diterima: keluarga IPv6, nilai embedded apa adanya', () => {
    const ip = parseIp('::ffff:192.0.2.1');
    assert.equal(ip.family, 6);
    assert.equal(ip.embeddedIpv4, true);
    assert.equal(ip.value, (0xffffn << 32n) | 3221225985n);
    // Tampilan kanonis menampilkan nilai embedded persis seperti ditulis.
    assert.equal(formatIp(ip.value, 6), '::ffff:192.0.2.1');
  });
  it('::192.0.2.1 (compatible) diterima dan round-trip eksak', () => {
    const ip = parseIp('::192.0.2.1');
    assert.equal(ip.value, 3221225985n);
    assert.equal(formatIp(ip.value, 6), '::192.0.2.1');
  });
  it('bentuk penuh tanpa :: pada rentang yang sama diterima', () => {
    assert.equal(formatIp(v6('0:0:0:0:0:ffff:192.0.2.1'), 6), '::ffff:192.0.2.1');
    assert.equal(formatIp(v6('0:0:0:0:0:0:192.0.2.1'), 6), '::192.0.2.1');
  });
  it('round-trip dua arah eksak untuk kedua rentang embedded', () => {
    for (const s of ['::ffff:192.0.2.1', '::ffff:0.0.0.0', '::192.0.2.1']) {
      assert.equal(formatIp(parseIp(s).value, 6), s);
      assert.equal(parseIp(formatIp(parseIp(s).value, 6)).value, parseIp(s).value);
    }
  });
  it('dua alamat khusus di rentang compatible dikanonkan ke bentuk universalnya', () => {
    // ::0.0.0.0 adalah unspecified (::) dan ::0.0.0.1 adalah loopback (::1):
    // nilai eksak, bentuk tampil adalah kanonis universal kedua alamat itu.
    assert.equal(parseIp('::0.0.0.0').value, 0n);
    assert.equal(formatIp(parseIp('::0.0.0.0').value, 6), '::');
    assert.equal(parseIp('::0.0.0.1').value, 1n);
    assert.equal(formatIp(parseIp('::0.0.0.1').value, 6), '::1');
  });
  it('embedded di luar rentang mapped/compatible DITOLAK berpesan', () => {
    assert.throws(() => parseIp('64:ff9b::192.0.2.1'), /IPv4 tertanam/);
    assert.throws(() => parseIp('1:2:3:4:5:6:192.0.2.1'), /IPv4 tertanam/);
    assert.throws(() => parseIp('::ffff:0:192.0.2.1'), /IPv4 tertanam/);
  });
  it('kuadran embedded tetap tunduk aturan ketat IPv4', () => {
    assert.throws(() => parseIp('::ffff:192.0.2.256'), /melebihi 255/);
    assert.throws(() => parseIp('::ffff:192.0.02.1'), /leading zero/);
    assert.throws(() => parseIp('::ffff:192.0.2'), /4 oktet/);
  });
  it('embedded bukan di posisi terakhir ditolak', () => {
    assert.throws(() => parseIp('192.0.2.1::'), /IPv4 tertanam/);
  });
});

describe('formatIp — kanonis RFC 5952', () => {
  it('kompresi :: memilih run nol terpanjang, kiri saat seri', () => {
    assert.equal(formatIp(v6('2001:0:0:1:0:0:1:1'), 6), '2001::1:0:0:1:1');
    assert.equal(formatIp(v6('2001:db8:0:0:1:0:0:1'), 6), '2001:db8::1:0:0:1');
  });
  it('satu grup nol tunggal TIDAK dikompresi', () => {
    assert.equal(formatIp(v6('2001:db8:0:1:1:1:1:1'), 6), '2001:db8:0:1:1:1:1:1');
  });
  it('tanpa leading zero di hextet', () => {
    assert.equal(formatIp(v6('2001:0db8:00a0:0000:0000:0000:0000:0001'), 6), '2001:db8:a0::1');
  });
  it('bentuk penuh (expanded) selalu 8 grup 4 digit', () => {
    assert.equal(formatIpExpanded(v6('2001:db8::1'), 6), '2001:0db8:0000:0000:0000:0000:0000:0001');
    assert.equal(formatIpExpanded(parseIp('192.168.1.1').value, 4), '192.168.1.1');
  });
  it('representasi biner dan hex', () => {
    assert.equal(formatIpBinary(parseIp('192.168.1.1').value, 4), '11000000.10101000.00000001.00000001');
    assert.equal(formatIpHex(parseIp('192.168.1.1').value, 4), 'c0a80101');
    assert.equal(formatIpHex(v6('2001:db8::1'), 6), '20010db8000000000000000000000001');
    assert.equal(
      formatIpBinary(v6('::1'), 6),
      '0000000000000000:0000000000000000:0000000000000000:0000000000000000:0000000000000000:0000000000000000:0000000000000000:0000000000000001',
    );
  });
});

describe('formatCount — pengelompokan id-ID dari BigInt', () => {
  it('mengelompokkan dengan titik, eksak untuk 2^128', () => {
    assert.equal(formatCount(0n), '0');
    assert.equal(formatCount(254n), '254');
    assert.equal(formatCount(18446744073709551616n), '18.446.744.073.709.551.616');
    assert.equal(formatCount(340282366920938463463374607431768211456n), '340.282.366.920.938.463.463.374.607.431.768.211.456');
  });
});

describe('parsePrefix', () => {
  it('menerima rentang sah per famili', () => {
    assert.equal(parsePrefix('0', 4), 0);
    assert.equal(parsePrefix('24', 4), 24);
    assert.equal(parsePrefix('32', 4), 32);
    assert.equal(parsePrefix('128', 6), 128);
    assert.equal(parsePrefix('/64', 6), 64);
  });
  it('menolak di luar rentang dan bentuk non-bulat berpesan', () => {
    assert.throws(() => parsePrefix('33', 4), /0–32/);
    assert.throws(() => parsePrefix('129', 6), /0–128/);
    assert.throws(() => parsePrefix('-1', 4), /bilangan bulat/);
    assert.throws(() => parsePrefix('24.5', 4), /bilangan bulat/);
    assert.throws(() => parsePrefix('', 4), /bilangan bulat/);
    assert.throws(() => parsePrefix('abc', 6), /bilangan bulat/);
  });
});

describe('computeSubnet — IPv4', () => {
  it('192.168.1.0/24 lengkap', () => {
    const s = computeSubnet(parseIp('192.168.1.0'), 24);
    assert.equal(formatIp(s.network, 4), '192.168.1.0');
    assert.equal(formatIp(s.broadcast, 4), '192.168.1.255');
    assert.equal(formatIp(s.firstHost, 4), '192.168.1.1');
    assert.equal(formatIp(s.lastHost, 4), '192.168.1.254');
    assert.equal(formatIp(s.netmask, 4), '255.255.255.0');
    assert.equal(formatIp(s.wildcard, 4), '0.0.0.255');
    assert.equal(s.total, 256n);
    assert.equal(s.usableHosts, 254n);
    assert.equal(s.usableKind, 'general');
    assert.equal(s.isNetworkAddress, true);
  });
  it('host address di dalam prefix dinormalisasi transparan', () => {
    const s = computeSubnet(parseIp('192.168.1.73'), 24);
    assert.equal(formatIp(s.network, 4), '192.168.1.0');
    assert.equal(s.isNetworkAddress, false);
  });
  it('/26: total 64, usable 62', () => {
    const s = computeSubnet(parseIp('192.168.1.64'), 26);
    assert.equal(formatIp(s.broadcast, 4), '192.168.1.127');
    assert.equal(formatIp(s.firstHost, 4), '192.168.1.65');
    assert.equal(formatIp(s.lastHost, 4), '192.168.1.126');
    assert.equal(formatIp(s.netmask, 4), '255.255.255.192');
    assert.equal(s.total, 64n);
    assert.equal(s.usableHosts, 62n);
  });
  it('/31 mengikuti RFC 3021: usable 2, tanpa pengurangan network/broadcast', () => {
    const s = computeSubnet(parseIp('10.0.0.0'), 31);
    assert.equal(s.usableKind, 'rfc3021');
    assert.equal(s.usableHosts, 2n);
    assert.equal(formatIp(s.firstHost, 4), '10.0.0.0');
    assert.equal(formatIp(s.lastHost, 4), '10.0.0.1');
  });
  it('/32 adalah host route: usable 1', () => {
    const s = computeSubnet(parseIp('10.0.0.5'), 32);
    assert.equal(s.usableKind, 'host-route');
    assert.equal(s.usableHosts, 1n);
    assert.equal(s.total, 1n);
    assert.equal(formatIp(s.firstHost, 4), '10.0.0.5');
    assert.equal(formatIp(s.lastHost, 4), '10.0.0.5');
  });
  it('/0 IPv4: total 2^32 eksak', () => {
    const s = computeSubnet(parseIp('0.0.0.0'), 0);
    assert.equal(s.total, 4294967296n);
    assert.equal(formatIp(s.netmask, 4), '0.0.0.0');
    assert.equal(formatIp(s.broadcast, 4), '255.255.255.255');
    assert.equal(s.usableHosts, 4294967294n);
  });
});

describe('computeSubnet — IPv6 (tanpa broadcast)', () => {
  it('2001:db8::/64: total 2^64 sebagai string eksak', () => {
    const s = computeSubnet(parseIp('2001:db8::'), 64);
    assert.equal(s.total, 18446744073709551616n);
    assert.equal(s.total.toString(), '18446744073709551616');
    assert.equal(formatIp(s.network, 6), '2001:db8::');
    assert.equal(formatIp(s.lastAddress, 6), '2001:db8::ffff:ffff:ffff:ffff');
    assert.equal(s.broadcast, null);
    assert.equal(s.wildcard, null);
    assert.equal(s.usableHosts, null);
    assert.equal(s.usableKind, 'ipv6');
  });
  it('/0 IPv6: total = 2^128 PERSIS (Jebakan 6)', () => {
    const s = computeSubnet(parseIp('::'), 0);
    assert.equal(s.total.toString(), '340282366920938463463374607431768211456');
    assert.equal(formatIp(s.lastAddress, 6), 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff');
  });
  it('/127 dan /128 tepi', () => {
    const a = computeSubnet(parseIp('2001:db8::1'), 127);
    assert.equal(formatIp(a.network, 6), '2001:db8::');
    assert.equal(formatIp(a.lastAddress, 6), '2001:db8::1');
    assert.equal(a.total, 2n);
    const b = computeSubnet(parseIp('2001:db8::5'), 128);
    assert.equal(b.total, 1n);
    assert.equal(formatIp(b.network, 6), '2001:db8::5');
    assert.equal(formatIp(b.lastAddress, 6), '2001:db8::5');
  });
  it('IPv4-mapped dihitung sebagai IPv6 128 bit', () => {
    const s = computeSubnet(parseIp('::ffff:192.0.2.0'), 120);
    assert.equal(s.family, 6);
    assert.equal(s.total, 256n);
    assert.equal(formatIp(s.network, 6), '::ffff:192.0.2.0');
    assert.equal(formatIp(s.lastAddress, 6), '::ffff:192.0.2.255');
  });
});

describe('parseCidr', () => {
  it('mengurai notasi CIDR kedua famili', () => {
    const a = parseCidr('192.168.1.0/24');
    assert.equal(a.prefix, 24);
    assert.equal(a.ip.family, 4);
    const b = parseCidr('2001:db8::/64');
    assert.equal(b.prefix, 64);
    assert.equal(b.ip.family, 6);
  });
  it('menolak CIDR cacat berpesan', () => {
    assert.throws(() => parseCidr('192.168.1.0/33'), /0–32/);
    assert.throws(() => parseCidr('192.168.1.0'), /CIDR/);
    assert.throws(() => parseCidr('fe80::1%eth0/64'), /Zone ID/);
    assert.throws(() => parseCidr('192.168.1.0/24/8'), /CIDR/);
  });
});

describe('classifyIp — lencana tipe alamat', () => {
  const labels = (s) => classifyIp(parseIp(s).value, parseIp(s).family).map((c) => c.id);
  it('IPv4: privat, loopback, link-local, multicast, dokumentasi, shared', () => {
    assert.ok(labels('192.168.0.1').includes('private'));
    assert.ok(labels('10.1.2.3').includes('private'));
    assert.ok(labels('172.16.5.5').includes('private'));
    assert.ok(!labels('172.32.0.1').includes('private'));
    assert.ok(labels('127.0.0.1').includes('loopback'));
    assert.ok(labels('169.254.1.1').includes('link-local'));
    assert.ok(labels('224.0.0.1').includes('multicast'));
    assert.ok(labels('192.0.2.1').includes('documentation'));
    assert.ok(labels('198.51.100.7').includes('documentation'));
    assert.ok(labels('203.0.113.9').includes('documentation'));
    assert.ok(labels('100.64.0.1').includes('shared'));
    assert.ok(labels('8.8.8.8').includes('global'));
  });
  it('IPv6: loopback, link-local, ULA, multicast, dokumentasi, mapped', () => {
    assert.ok(labels('::1').includes('loopback'));
    assert.ok(labels('fe80::1').includes('link-local'));
    assert.ok(labels('fd00::1').includes('unique-local'));
    assert.ok(labels('ff02::1').includes('multicast'));
    assert.ok(labels('2001:db8::1').includes('documentation'));
    assert.ok(labels('::ffff:192.0.2.1').includes('ipv4-mapped'));
    assert.ok(labels('2606:4700:4700::1111').includes('global'));
  });
});

describe('decomposeRange — dekomposisi interval #114 (NET-2)', () => {
  const cidrList = (a, b) => decomposeRange(parseIp(a), parseIp(b)).map((x) => `${formatIp(x.network, x.family)}/${x.prefix}`);

  it('range yang sudah CIDR -> tepat satu blok', () => {
    assert.deepEqual(cidrList('192.168.1.0', '192.168.1.255'), ['192.168.1.0/24']);
    assert.deepEqual(cidrList('10.0.0.0', '10.0.0.255'), ['10.0.0.0/24']);
  });

  it('range tak sejajar 10.0.0.1–10.0.0.14 -> pelapisan minimal 6 blok yang eksak', () => {
    // Dihitung tangan: .1/32, .2/31 (.2–.3), .4/30 (.4–.7), .8/30 (.8–.11),
    // .12/31 (.12–.13), .14/32 — total 1+2+4+4+2+1 = 14 alamat.
    assert.deepEqual(cidrList('10.0.0.1', '10.0.0.14'), [
      '10.0.0.1/32', '10.0.0.2/31', '10.0.0.4/30',
      '10.0.0.8/30', '10.0.0.12/31', '10.0.0.14/32',
    ]);
  });

  it('satu alamat -> /32 (IPv4) dan /128 (IPv6)', () => {
    assert.deepEqual(cidrList('192.0.2.7', '192.0.2.7'), ['192.0.2.7/32']);
    assert.deepEqual(cidrList('2001:db8::5', '2001:db8::5'), ['2001:db8::5/128']);
  });

  it('rentang penuh -> /0 untuk kedua famili', () => {
    assert.deepEqual(cidrList('0.0.0.0', '255.255.255.255'), ['0.0.0.0/0']);
    assert.deepEqual(
      cidrList('::', 'ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff'),
      ['::/0'],
    );
  });

  it('IPv6 sejajar -> satu blok; total span besar eksak sebagai BigInt', () => {
    assert.deepEqual(cidrList('2001:db8::', '2001:db8::ffff'), ['2001:db8::/112']);
    const blocks = decomposeRange(parseIp('::'), parseIp('::ffff:ffff:ffff'));
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].prefix, 80);
    assert.equal(blocks[0].count, 281474976710656n); // 2^48
    assert.equal(rangeTotal(parseIp('::'), parseIp('::ffff:ffff:ffff')), 281474976710656n);
    assert.equal(
      rangeTotal(parseIp('::'), parseIp('ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')),
      340282366920938463463374607431768211456n, // 2^128 persis, bukan Number
    );
  });

  it('invariant: blok tepat menutup, tidak tumpang tindih, terurut (vektor campuran)', () => {
    const vectors = [
      ['1.2.3.4', '5.6.7.8'],
      ['192.168.0.1', '192.168.3.254'],
      ['0.0.0.1', '0.0.1.0'],
      ['255.255.255.254', '255.255.255.255'],
      ['2001:db8::1', '2001:db8:1::ffff'],
      ['fe80::', 'fe80::ffff:ffff'],
      ['::ffff:192.0.2.1', '::ffff:192.0.2.200'],
    ];
    for (const [a, b] of vectors) {
      const s = parseIp(a);
      const e = parseIp(b);
      const blocks = decomposeRange(s, e);
      // Tepat menutup + terurut + tak tumpang tindih:
      assert.equal(blocks[0].first, s.value, `${a}: blok pertama mulai di start`);
      assert.equal(blocks[blocks.length - 1].last, e.value, `${b}: blok terakhir berakhir di end`);
      let sum = 0n;
      for (let i = 0; i < blocks.length; i++) {
        const blk = blocks[i];
        assert.equal(blk.first, blk.network);
        assert.equal(blk.last - blk.first + 1n, blk.count);
        // Setiap blok adalah CIDR sah: network sejajar pada prefix-nya.
        const hostBits = BigInt((blk.family === 4 ? 32 : 128) - blk.prefix);
        assert.equal(blk.count, 1n << hostBits);
        assert.equal(blk.network & (blk.count - 1n), 0n, 'network sejajar');
        if (i > 0) assert.equal(blk.first, blocks[i - 1].last + 1n, 'menempel tanpa celah/tumpang tindih');
        sum += blk.count;
      }
      assert.equal(sum, rangeTotal(s, e), `${a}–${b}: jumlah blok = total rentang`);
    }
  });

  it('detail blok: first/last/count per blok konsisten', () => {
    const [b0] = decomposeRange(parseIp('192.168.1.0'), parseIp('192.168.1.255'));
    assert.equal(formatIp(b0.first, 4), '192.168.1.0');
    assert.equal(formatIp(b0.last, 4), '192.168.1.255');
    assert.equal(b0.count, 256n);
  });

  it('end < start ditolak berpesan — TIDAK ditukar diam-diam', () => {
    assert.throws(() => decomposeRange(parseIp('192.168.1.10'), parseIp('192.168.1.1')), /lebih kecil|urut/);
    assert.throws(() => decomposeRange(parseIp('2001:db8::2'), parseIp('2001:db8::1')), /lebih kecil|urut/);
  });

  it('mixed-family ditolak berpesan', () => {
    assert.throws(() => decomposeRange(parseIp('192.168.1.1'), parseIp('2001:db8::1')), /famili/);
    assert.throws(() => decomposeRange(parseIp('::ffff:192.0.2.1'), parseIp('192.0.2.9')), /famili/);
  });
});
