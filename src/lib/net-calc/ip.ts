// Mesin IP bersama Kategori 8 (konsep §3.B): parser ketat + formatter
// kanonis untuk #113/#114. Semua nilai alamat adalah BigInt dari parse
// sampai render — tidak pernah melewati Number (Jebakan 6).
//
// Kebijakan bentuk input (delta 08-13, konsep §7.6): terima IPv4
// dotted-quad kanonis dan IPv6 kanonis termasuk kompresi "::"; TOLAK
// BERPESAN: oktet >255, leading-zero oktet IPv4 (ambiguitas oktal
// historis), zone ID (%eth0), dan bentuk tak dikenal. Parser tidak
// pernah menebak diam-diam.
//
// Cabang embedded IPv4 (keputusan NET-1, adendum delta 08-13): diterima
// HANYA pada dua rentang yang formatter kanonisnya menampilkan nilai
// embedded apa adanya — IPv4-mapped ::ffff:a.b.c.d dan IPv4-compatible
// ::a.b.c.d (dengan :: dan ::1 dikanonkan ke bentuk universalnya).
// Bentuk embedded di posisi lain ditolak berpesan, karena tampilannya
// akan berubah menjadi hextet dan nilai embedded tidak tampil apa
// adanya — pembuktian round-trip eksak dikunci tests/net-calc.test.mjs.

export type IpFamily = 4 | 6;

export interface ParsedIp {
  family: IpFamily;
  value: bigint;
  /** true bila input memakai bentuk IPv4-tertanam (diterima per keputusan NET-1). */
  embeddedIpv4: boolean;
}

export class IpParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IpParseError';
  }
}

const err = (m: string) => new IpParseError(m);

/** Parse kuadran IPv4 ketat -> nilai 32-bit. Dipakai parser IPv4 dan embedded. */
function parseIpv4Quad(s: string): bigint {
  const parts = s.split('.');
  if (parts.length !== 4) {
    throw err(`Alamat IPv4 harus terdiri dari 4 oktet dipisah titik (diterima ${parts.length} bagian).`);
  }
  let value = 0n;
  for (const part of parts) {
    if (!/^[0-9]+$/.test(part)) {
      throw err(`Oktet "${part}" tidak sah: harus angka desimal 0–255 tanpa tanda atau spasi.`);
    }
    if (part.length > 1 && part.startsWith('0')) {
      const clean = part.replace(/^0+/, '') || '0';
      throw err(`Oktet "${part}" memakai leading zero — bentuk ini ambigu (oktal historis) dan ditolak. Tulis "${clean}".`);
    }
    const n = BigInt(part);
    if (n > 255n) throw err(`Oktet "${part}" melebihi 255.`);
    value = (value << 8n) | n;
  }
  return value;
}

function parseHextetGroups(s: string): number[] {
  const halves = s.split('::');
  if (halves.length > 2) {
    throw err('Kompresi "::" hanya boleh muncul sekali dalam alamat IPv6.');
  }
  const parseSide = (side: string): number[] => {
    if (side === '') return [];
    return side.split(':').map((g) => {
      if (!/^[0-9a-fA-F]{1,4}$/.test(g)) {
        throw err(`Grup hextet "${g}" tidak sah: harus 1–4 digit heksadesimal.`);
      }
      return parseInt(g, 16);
    });
  };
  const left = parseSide(halves[0]);
  if (halves.length === 1) {
    if (left.length !== 8) {
      throw err(`Alamat IPv6 tanpa "::" harus terdiri dari 8 grup hextet (diterima ${left.length}).`);
    }
    return left;
  }
  const right = parseSide(halves[1]);
  const explicit = left.length + right.length;
  if (explicit > 7) {
    throw err('Alamat IPv6 dengan "::" harus berjumlah tepat 8 grup hextet setelah ekspansi.');
  }
  return [...left, ...Array(8 - explicit).fill(0), ...right];
}

function groupsToValue(groups: number[]): bigint {
  let v = 0n;
  for (const g of groups) v = (v << 16n) | BigInt(g);
  return v;
}

function parseIpv6(s: string): ParsedIp {
  if (!s.includes('.')) {
    return { family: 6, value: groupsToValue(parseHextetGroups(s)), embeddedIpv4: false };
  }
  // Bentuk tertanam: kuadran IPv4 wajib menjadi komponen terakhir.
  const lastColon = s.lastIndexOf(':');
  const tail = lastColon >= 0 ? s.slice(lastColon + 1) : '';
  if (lastColon < 0 || !tail.includes('.')) {
    throw err('IPv4 tertanam hanya sah sebagai 32 bit terakhir alamat IPv6, misalnya ::ffff:192.0.2.1.');
  }
  const quad = parseIpv4Quad(tail); // aturan ketat IPv4 yang sama (berpesan)
  const hi = Number(quad >> 16n).toString(16);
  const lo = Number(quad & 0xffffn).toString(16);
  const value = groupsToValue(parseHextetGroups(`${s.slice(0, lastColon)}:${hi}:${lo}`));
  const high96 = value >> 32n;
  if (high96 !== 0n && high96 !== 0xffffn) {
    throw err(
      'IPv4 tertanam hanya didukung pada alamat IPv4-mapped (::ffff:192.0.2.1) dan IPv4-compatible (::192.0.2.1). ' +
        'Untuk alamat lain, tulis 32 bit terakhir sebagai dua grup hextet.',
    );
  }
  return { family: 6, value, embeddedIpv4: true };
}

/** Parse alamat IP ketat (delta 08-13). Melempar IpParseError berpesan. */
export function parseIp(raw: string): ParsedIp {
  const s = raw.trim();
  if (s === '') throw err('Alamat IP kosong — ketik alamat IPv4 atau IPv6 terlebih dahulu.');
  if (s.includes('%')) {
    throw err(
      'Zone ID (mis. %eth0) tidak didukung: zone adalah konsep antarmuka host, ' +
        'bukan bagian dari alamat yang dapat dihitung. Hapus bagian "%…" lalu hitung lagi.',
    );
  }
  if (s.includes(':')) return parseIpv6(s);
  if (s.includes('.')) return { family: 4, value: parseIpv4Quad(s), embeddedIpv4: false };
  throw err('Format alamat tidak dikenali — gunakan notasi IPv4 (mis. 192.168.1.1) atau IPv6 (mis. 2001:db8::1).');
}

function dottedQuad(low32: bigint): string {
  const parts: string[] = [];
  for (let i = 3; i >= 0; i--) parts.push(String((low32 >> BigInt(i * 8)) & 0xffn));
  return parts.join('.');
}

function hextetsOf(value: bigint): number[] {
  const groups: number[] = [];
  for (let i = 7; i >= 0; i--) groups.push(Number((value >> BigInt(i * 16)) & 0xffffn));
  return groups;
}

/** Format kanonis: dotted-quad untuk IPv4; RFC 5952 untuk IPv6. */
export function formatIp(value: bigint, family: IpFamily): string {
  if (family === 4) return dottedQuad(value & 0xffffffffn);
  const high96 = value >> 32n;
  if (high96 === 0xffffn) return `::ffff:${dottedQuad(value & 0xffffffffn)}`;
  if (value === 0n) return '::';
  if (value === 1n) return '::1';
  if (high96 === 0n) return `::${dottedQuad(value & 0xffffffffn)}`;
  const groups = hextetsOf(value);
  // Run nol terpanjang (>= 2) untuk "::"; seri -> yang paling kiri (RFC 5952).
  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;
  for (let i = 0; i < 8; i++) {
    if (groups[i] === 0) {
      if (curStart < 0) { curStart = i; curLen = 1; } else curLen++;
      if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; }
    } else { curStart = -1; curLen = 0; }
  }
  const hex = groups.map((g) => g.toString(16));
  if (bestLen < 2) return hex.join(':');
  const leftPart = hex.slice(0, bestStart).join(':');
  const rightPart = hex.slice(bestStart + bestLen).join(':');
  return `${leftPart}::${rightPart}`;
}

/** Bentuk penuh tanpa kompresi (IPv6: 8 grup 4 digit; IPv4: sama dengan kanonis). */
export function formatIpExpanded(value: bigint, family: IpFamily): string {
  if (family === 4) return formatIp(value, 4);
  return hextetsOf(value).map((g) => g.toString(16).padStart(4, '0')).join(':');
}

/** Representasi biner per grup (oktet IPv4, hextet IPv6). */
export function formatIpBinary(value: bigint, family: IpFamily): string {
  if (family === 4) {
    const parts: string[] = [];
    for (let i = 3; i >= 0; i--) parts.push(((value >> BigInt(i * 8)) & 0xffn).toString(2).padStart(8, '0'));
    return parts.join('.');
  }
  return hextetsOf(value).map((g) => g.toString(2).padStart(16, '0')).join(':');
}

/** Representasi hex mentah seluruh alamat (8 digit IPv4, 32 digit IPv6). */
export function formatIpHex(value: bigint, family: IpFamily): string {
  return value.toString(16).padStart(family === 4 ? 8 : 32, '0');
}

/** Kelompokkan digit BigInt dengan pemisah ribuan id-ID ('.'). Eksak, tanpa Number. */
export function formatCount(n: bigint, locale: 'id' | 'en' = 'id'): string {
  const neg = n < 0n;
  const digits = (neg ? -n : n).toString();
  const sep = locale === 'en' ? ',' : '.';
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += sep;
    out += digits[i];
  }
  return neg ? `-${out}` : out;
}

/** Parse prefix (boleh diawali '/') dengan pesan per famili. */
export function parsePrefix(raw: string, family: IpFamily): number {
  const max = family === 4 ? 32 : 128;
  const t = raw.trim().replace(/^\//, '');
  if (!/^[0-9]+$/.test(t)) {
    throw err(`Prefix "${raw.trim()}" harus bilangan bulat 0–${max} untuk IPv${family}.`);
  }
  const n = Number(t);
  if (n > max) throw err(`Prefix ${n} di luar rentang 0–${max} untuk IPv${family}.`);
  return n;
}

// --- Klasifikasi tipe alamat (lencana; registri khusus IANA/RFC) ---

export interface IpClass {
  id: string;
  label: string;
  ref: string;
}

const inPrefix = (value: bigint, base: bigint, prefix: number, bits: number): boolean => {
  const shift = BigInt(bits - prefix);
  return (value >> shift) === (base >> shift);
};

const V4_CLASSES: Array<{ id: string; label: string; ref: string; base: bigint; prefix: number }> = [
  { id: 'limited-broadcast', label: 'Broadcast terbatas', ref: 'RFC 919', base: 0xffffffffn, prefix: 32 },
  { id: 'this-network', label: 'Blok alamat ini (this network)', ref: 'RFC 1122', base: 0x00000000n, prefix: 8 },
  { id: 'private', label: 'Privat', ref: 'RFC 1918', base: 0x0a000000n, prefix: 8 },
  { id: 'private', label: 'Privat', ref: 'RFC 1918', base: 0xac100000n, prefix: 12 },
  { id: 'private', label: 'Privat', ref: 'RFC 1918', base: 0xc0a80000n, prefix: 16 },
  { id: 'shared', label: 'Ruang alamat bersama (CGNAT)', ref: 'RFC 6598', base: 0x64400000n, prefix: 10 },
  { id: 'loopback', label: 'Loopback', ref: 'RFC 1122', base: 0x7f000000n, prefix: 8 },
  { id: 'link-local', label: 'Link-local', ref: 'RFC 3927', base: 0xa9fe0000n, prefix: 16 },
  { id: 'ietf-assignments', label: 'Penugasan protokol IETF', ref: 'RFC 6890', base: 0xc0000000n, prefix: 24 },
  { id: 'documentation', label: 'Dokumentasi (TEST-NET-1)', ref: 'RFC 5737', base: 0xc0000200n, prefix: 24 },
  { id: 'documentation', label: 'Dokumentasi (TEST-NET-2)', ref: 'RFC 5737', base: 0xc6336400n, prefix: 24 },
  { id: 'documentation', label: 'Dokumentasi (TEST-NET-3)', ref: 'RFC 5737', base: 0xcb007100n, prefix: 24 },
  { id: 'benchmarking', label: 'Benchmarking', ref: 'RFC 2544', base: 0xc6120000n, prefix: 15 },
  { id: 'multicast', label: 'Multicast', ref: 'RFC 5771', base: 0xe0000000n, prefix: 4 },
  { id: 'reserved', label: 'Dicadangkan', ref: 'RFC 1112', base: 0xf0000000n, prefix: 4 },
];

const V6_CLASSES: Array<{ id: string; label: string; ref: string; base: bigint; prefix: number }> = [
  { id: 'unspecified', label: 'Tidak ditentukan (unspecified)', ref: 'RFC 4291', base: 0n, prefix: 128 },
  { id: 'loopback', label: 'Loopback', ref: 'RFC 4291', base: 1n, prefix: 128 },
  { id: 'ipv4-mapped', label: 'IPv4-mapped', ref: 'RFC 4291', base: 0xffffn << 32n, prefix: 96 },
  { id: 'nat64', label: 'NAT64 well-known prefix', ref: 'RFC 6052', base: (0x64n << 112n) | (0xff9bn << 96n), prefix: 96 },
  { id: 'discard', label: 'Discard-only', ref: 'RFC 6666', base: 0x100n << 112n, prefix: 64 },
  { id: 'documentation', label: 'Dokumentasi', ref: 'RFC 3849', base: (0x2001n << 112n) | (0xdb8n << 96n), prefix: 32 },
  { id: 'unique-local', label: 'Unique local (privat)', ref: 'RFC 4193', base: 0xfcn << 120n, prefix: 7 },
  { id: 'link-local', label: 'Link-local', ref: 'RFC 4291', base: 0xfe80n << 112n, prefix: 10 },
  { id: 'multicast', label: 'Multicast', ref: 'RFC 4291', base: 0xffn << 120n, prefix: 8 },
];

/** Semua kelas khusus yang cocok; kosong berarti alamat global/publik. */
export function classifyIp(value: bigint, family: IpFamily): IpClass[] {
  const bits = family === 4 ? 32 : 128;
  const table = family === 4 ? V4_CLASSES : V6_CLASSES;
  const hits = table
    .filter((c) => inPrefix(value, c.base, c.prefix, bits))
    .sort((a, b) => b.prefix - a.prefix)
    .map(({ id, label, ref }) => ({ id, label, ref }));
  return hits.length > 0 ? hits : [{ id: 'global', label: 'Global (publik)', ref: 'IANA' }];
}
