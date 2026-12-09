// Dekomposisi interval #114 di atas parser net-calc (konsep §2 #114):
// dua endpoint arbitrer -> daftar blok CIDR MINIMAL yang tepat menutup
// interval. Algoritme greedy terikat: pada setiap langkah, ukuran blok
// dibatasi oleh (a) alignment alamat berjalan (trailing zero bits) DAN
// (b) sisa jumlah alamat (pangkat dua terbesar yang tidak melampauinya).
// Semua nilai BigInt sampai render (Jebakan 6). Invariant — gabungan
// blok tepat menutup interval, tidak tumpang tindih, terurut — dikunci
// tests/net-calc.test.mjs; kata "minimal" di UI hanya tampil bersama
// invariant itu.
import { IpParseError, type IpFamily, type ParsedIp } from './ip.ts';

export interface CidrBlock {
  family: IpFamily;
  /** Alamat network blok (== first). */
  network: bigint;
  prefix: number;
  first: bigint;
  last: bigint;
  /** Jumlah alamat blok, eksak. */
  count: bigint;
}

function trailingZeroBits(v: bigint, bits: number): number {
  if (v === 0n) return bits;
  let tz = 0;
  let x = v;
  while ((x & 1n) === 0n) {
    x >>= 1n;
    tz++;
  }
  return tz;
}

/** Total alamat interval [start, end] inklusif, eksak. */
export function rangeTotal(start: ParsedIp, end: ParsedIp): bigint {
  return end.value - start.value + 1n;
}

/**
 * Urai [start, end] menjadi blok CIDR minimal. Melempar IpParseError
 * berpesan untuk mixed-family dan end < start — urutan TIDAK PERNAH
 * ditukar diam-diam.
 */
export function decomposeRange(start: ParsedIp, end: ParsedIp): CidrBlock[] {
  if (start.family !== end.family) {
    throw new IpParseError(
      'Kedua endpoint harus satu famili (keduanya IPv4 atau keduanya IPv6). ' +
        'Alamat IPv4-mapped seperti ::ffff:192.0.2.1 dihitung sebagai IPv6.',
    );
  }
  if (end.value < start.value) {
    throw new IpParseError(
      'Alamat akhir lebih kecil dari alamat awal — periksa urutan endpoint. ' +
        'Tool ini tidak menukar urutan secara diam-diam.',
    );
  }
  const bits = start.family === 4 ? 32 : 128;
  const blocks: CidrBlock[] = [];
  let cur = start.value;
  while (cur <= end.value) {
    const remaining = end.value - cur + 1n;
    const align = trailingZeroBits(cur, bits);
    // Pangkat dua terbesar yang tidak melampaui sisa: floor(log2(remaining)).
    const sizeLog = remaining.toString(2).length - 1;
    const hostBits = Math.min(align, sizeLog);
    const count = 1n << BigInt(hostBits);
    blocks.push({
      family: start.family,
      network: cur,
      prefix: bits - hostBits,
      first: cur,
      last: cur + count - 1n,
      count,
    });
    cur += count;
  }
  return blocks;
}
