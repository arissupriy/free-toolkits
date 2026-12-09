// Alamat MAC / EUI-48 untuk #120 (konsep §2 #120, F19).
//
// Semantik yang dikunci tests/mac-address.test.mjs:
// - Oktet pertama membawa dua bit bendera: bit least-significant
//   I/G (0 = individual/unicast, 1 = group/multicast) dan bit
//   berikutnya U/L (0 = universal/dikelola IEEE, 1 = lokal).
// - Generator lokal MEMAKSA (b & 0b11111100) | 0b10 — I/G=0,
//   U/L=1 — sehingga digit hex kedua selalu ∈ {2,6,A,E}
//   (Jebakan 12: bit tertukar = alamat multicast disebut alamat
//   perangkat).
// - Acak HANYA dari sumber yang disuntikkan pemanggil; UI
//   menyuntikkan crypto.getRandomValues. Math.random tidak
//   pernah dipakai untuk alamat.
// - Parser ketat berpesan: notasi colon/hyphen/dot-Cisco/plain
//   diterima; panjang salah, karakter non-hex, dan input 64-bit
//   ditolak dengan alasan spesifik — tidak ada "pembersihan
//   diam-diam".
// - Klaim vendor dikualifikasi (Jebakan 13): blok MA-M/MA-S
//   berprefix lebih panjang dari 3 oktet dan alamat lokal tidak
//   punya vendor. Modul ini TIDAK melakukan OUI lookup.

export class MacParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MacParseError';
  }
}

export type MacBytes = Uint8Array;

const HEX2 = /^[0-9a-fA-F]{2}$/;
const HEX4 = /^[0-9a-fA-F]{4}$/;

function assertMac(bytes: Uint8Array): void {
  if (bytes.length !== 6) throw new Error(`Alamat MAC harus 6 oktet, diterima ${bytes.length}.`);
}

function badChar(s: string): string | null {
  const m = /[^0-9a-fA-F]/.exec(s);
  return m ? m[0] : null;
}

/**
 * Urai alamat MAC 48-bit dari notasi umum:
 * colon `AA:BB:CC:DD:EE:FF`, hyphen `AA-BB-CC-DD-EE-FF`,
 * dot/Cisco `AABB.CCDD.EEFF`, plain `AABBCCDDEEFF`.
 * Input 64-bit (EUI-64) ditolak dengan pesan yang menyebutnya —
 * tool ini bekerja pada EUI-48; konversi KE EUI-64 ada di
 * toModifiedEui64().
 */
export function parseMac(raw: string): MacBytes {
  const s = raw.trim();
  if (!s) throw new MacParseError('Alamat kosong — tempel atau ketik alamat MAC 48-bit.');
  const hasColon = s.includes(':');
  const hasHyphen = s.includes('-');
  const hasDot = s.includes('.');
  const kinds = [hasColon, hasHyphen, hasDot].filter(Boolean).length;
  if (kinds > 1) {
    throw new MacParseError('Pemisah tercampur (":", "-", ".") — pakai satu gaya notasi saja.');
  }
  if (hasColon || hasHyphen) {
    const sep = hasColon ? ':' : '-';
    const parts = s.split(sep);
    if (parts.length === 8) {
      throw new MacParseError(
        `“${s}” punya 8 oktet — itu panjang EUI-64 (64 bit), bukan MAC/EUI-48 (6 oktet).`,
      );
    }
    if (parts.length !== 6) {
      throw new MacParseError(
        `Alamat MAC butuh 6 oktet terpisah "${sep}" — “${s}” punya ${parts.length} bagian.`,
      );
    }
    const out = new Uint8Array(6);
    for (let i = 0; i < 6; i++) {
      if (!HEX2.test(parts[i])) {
        const bad = badChar(parts[i]);
        throw new MacParseError(
          bad
            ? `Karakter “${bad}” pada oktet ${i + 1} bukan digit hex (0–9, A–F).`
            : `Oktet ${i + 1} (“${parts[i]}”) harus tepat 2 digit hex.`,
        );
      }
      out[i] = parseInt(parts[i], 16);
    }
    return out;
  }
  if (hasDot) {
    const parts = s.split('.');
    if (parts.length === 4) {
      throw new MacParseError(
        `“${s}” punya 4 grup dot — itu panjang EUI-64 (64 bit), bukan MAC/EUI-48 (3 grup).`,
      );
    }
    if (parts.length !== 3) {
      throw new MacParseError(
        `Notasi dot (Cisco) butuh 3 grup berisi 4 digit hex — “${s}” punya ${parts.length} grup.`,
      );
    }
    const out = new Uint8Array(6);
    for (let i = 0; i < 3; i++) {
      if (!HEX4.test(parts[i])) {
        const bad = badChar(parts[i]);
        throw new MacParseError(
          bad
            ? `Karakter “${bad}” pada grup ${i + 1} bukan digit hex (0–9, A–F).`
            : `Grup dot ${i + 1} (“${parts[i]}”) harus tepat 4 digit hex.`,
        );
      }
      out[i * 2] = parseInt(parts[i].slice(0, 2), 16);
      out[i * 2 + 1] = parseInt(parts[i].slice(2, 4), 16);
    }
    return out;
  }
  // Plain: 12 digit hex tanpa pemisah.
  if (s.length === 16 && /^[0-9a-fA-F]+$/.test(s)) {
    throw new MacParseError('16 digit hex adalah panjang EUI-64 (64 bit), bukan MAC/EUI-48 (12 digit).');
  }
  if (!/^[0-9a-fA-F]+$/.test(s)) {
    const bad = badChar(s);
    throw new MacParseError(`Karakter “${bad}” bukan digit hex (0–9, A–F) dan bukan pemisah yang dikenal.`);
  }
  if (s.length !== 12) {
    throw new MacParseError(`Notasi plain butuh tepat 12 digit hex — “${s}” berdigit ${s.length}.`);
  }
  const out = new Uint8Array(6);
  for (let i = 0; i < 6; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/**
 * Urai prefix OUI 3 oktet untuk mode generator berprefix:
 * colon `00:1A:2B`, hyphen, atau plain 6 digit hex.
 */
export function parseOuiPrefix(raw: string): MacBytes {
  const s = raw.trim();
  if (!s) throw new MacParseError('Prefix OUI kosong — isi 3 oktet pertama, mis. 00:1A:2B.');
  if (s.includes(':') || s.includes('-')) {
    const sep = s.includes(':') ? ':' : '-';
    const parts = s.split(sep);
    if (parts.length !== 3 || parts.some((p) => !HEX2.test(p))) {
      throw new MacParseError(`Prefix OUI harus 3 oktet hex terpisah "${sep}" — “${s}” tidak sesuai.`);
    }
    return new Uint8Array(parts.map((p) => parseInt(p, 16)));
  }
  if (/^[0-9a-fA-F]{6}$/.test(s)) {
    return new Uint8Array([0, 1, 2].map((i) => parseInt(s.slice(i * 2, i * 2 + 2), 16)));
  }
  throw new MacParseError(`Prefix OUI “${s}” tidak dikenal — pakai bentuk 00:1A:2B atau 001A2B.`);
}

export type MacFormat = 'colon' | 'hyphen' | 'dot' | 'plain';

const hex2 = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');

/** Format 6 oktet ke salah satu notasi penulisan umum (hex kapital). */
export function formatMac(bytes: Uint8Array, style: MacFormat): string {
  assertMac(bytes);
  const h = Array.from(bytes, hex2);
  switch (style) {
    case 'colon': return h.join(':');
    case 'hyphen': return h.join('-');
    case 'dot': return [0, 1, 2].map((i) => h[i * 2] + h[i * 2 + 1]).join('.');
    case 'plain': return h.join('');
  }
}

/** Paksa oktet pertama menjadi unicast + lokal: I/G=0, U/L=1. */
export function forceLocalUnicast(firstByte: number): number {
  return (firstByte & 0b11111100) | 0b10;
}

export type MacGenMode =
  | { kind: 'local' }
  | { kind: 'pure' }
  | { kind: 'oui'; prefix: Uint8Array };

/**
 * Hasilkan satu alamat dari sumber acak yang disuntikkan
 * (UI: crypto.getRandomValues).
 * - local: 6 oktet acak, oktet pertama dipaksa unicast+lokal.
 * - oui: 3 oktet pertama = prefix pengguna APA ADANYA (bit U/L
 *   mengikuti prefix — dinyatakan di UI), 3 oktet sisa acak.
 * - pure: 6 oktet acak mentah — dapat menghasilkan multicast /
 *   blok terdaftar; UI wajib memperingatkan (Jebakan 12/13).
 */
export function generateMac(rng: (buf: Uint8Array) => void, mode: MacGenMode): MacBytes {
  const out = new Uint8Array(6);
  if (mode.kind === 'oui') {
    if (mode.prefix.length !== 3) throw new Error('Prefix OUI harus tepat 3 oktet.');
    out.set(mode.prefix, 0);
    const rest = new Uint8Array(3);
    rng(rest);
    out.set(rest, 3);
    return out;
  }
  rng(out);
  if (mode.kind === 'local') out[0] = forceLocalUnicast(out[0]);
  return out;
}

export interface MacClass {
  /** I/G=1: group/multicast; I/G=0: individual/unicast. */
  multicast: boolean;
  /** U/L=1: locally administered; U/L=0: universal (IEEE). */
  local: boolean;
  broadcast: boolean;
  zero: boolean;
  /** Rentang multicast IPv4 01:00:5E:00:00:00 – 01:00:5E:7F:FF:FF. */
  ipv4Multicast: boolean;
  /** Digit hex kedua oktet pertama (membawa bit U/L di bit 1-nya). */
  secondHexDigit: string;
}

export function classifyMac(bytes: Uint8Array): MacClass {
  assertMac(bytes);
  const b0 = bytes[0];
  return {
    multicast: (b0 & 0b01) !== 0,
    local: (b0 & 0b10) !== 0,
    broadcast: bytes.every((b) => b === 0xff),
    zero: bytes.every((b) => b === 0x00),
    ipv4Multicast:
      b0 === 0x01 && bytes[1] === 0x00 && bytes[2] === 0x5e && (bytes[3] & 0x80) === 0,
    secondHexDigit: (b0 & 0x0f).toString(16).toUpperCase(),
  };
}

/**
 * Modified EUI-64 (RFC 4291): sisipkan FF:FE di tengah dan BALIK
 * bit U/L oktet pertama (universal→1, lokal→0 pada hasil).
 */
export function toModifiedEui64(mac: Uint8Array): Uint8Array {
  assertMac(mac);
  const out = new Uint8Array(8);
  out[0] = mac[0] ^ 0b10;
  out[1] = mac[1];
  out[2] = mac[2];
  out[3] = 0xff;
  out[4] = 0xfe;
  out[5] = mac[3];
  out[6] = mac[4];
  out[7] = mac[5];
  return out;
}

export function formatEui64(bytes8: Uint8Array): string {
  if (bytes8.length !== 8) throw new Error('EUI-64 harus 8 oktet.');
  return Array.from(bytes8, hex2).join(':');
}

/** Kompresi IPv6 sederhana: run nol terpanjang (>=2 grup) -> "::". */
function formatIpv6Groups(groups: number[]): string {
  let bestStart = -1;
  let bestLen = 0;
  let curStart = -1;
  let curLen = 0;
  for (let i = 0; i < groups.length; i++) {
    if (groups[i] === 0) {
      if (curStart < 0) { curStart = i; curLen = 1; } else curLen++;
      if (curLen > bestLen) { bestLen = curLen; bestStart = curStart; }
    } else { curStart = -1; curLen = 0; }
  }
  const hex = groups.map((g) => g.toString(16));
  if (bestLen < 2) return hex.join(':');
  const left = hex.slice(0, bestStart).join(':');
  const right = hex.slice(bestStart + bestLen).join(':');
  return `${left}::${right}`;
}

/** Alamat link-local IPv6 (fe80::/64) turunan modified EUI-64. */
export function linkLocalFromMac(mac: Uint8Array): string {
  const e = toModifiedEui64(mac);
  const groups = [0xfe80, 0, 0, 0,
    (e[0] << 8) | e[1], (e[2] << 8) | e[3], (e[4] << 8) | e[5], (e[6] << 8) | e[7]];
  return formatIpv6Groups(groups);
}
