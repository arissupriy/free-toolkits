// Aritmetika subnet #113 di atas parser net-calc (konsep §2 #113):
// semua nilai BigInt sampai render. "Usable hosts" adalah interpretasi
// BERLABEL: total-2 hanya IPv4 umum; /31 mengikuti RFC 3021 (kedua
// alamat dapat dipakai); /32 adalah host route; IPv6 tidak punya
// broadcast dan tidak memakai konvensi -2.
import { parseIp, parsePrefix, IpParseError, type IpFamily, type ParsedIp } from './ip.ts';

export type UsableKind = 'general' | 'rfc3021' | 'host-route' | 'ipv6';

export interface SubnetInfo {
  family: IpFamily;
  prefix: number;
  bits: number;
  address: bigint;
  network: bigint;
  /** Alamat numerik terakhir blok (untuk kedua famili). */
  lastAddress: bigint;
  netmask: bigint;
  /** Hanya IPv4; null untuk IPv6 (tidak ada wildcard mask). */
  wildcard: bigint | null;
  /** Hanya IPv4; null untuk IPv6 — IPv6 TIDAK punya broadcast. */
  broadcast: bigint | null;
  firstHost: bigint;
  lastHost: bigint;
  /** Total alamat blok, eksak. */
  total: bigint;
  /** Jumlah host yang dapat dipakai; null untuk IPv6 (konvensi -2 tidak berlaku). */
  usableHosts: bigint | null;
  usableKind: UsableKind;
  /** false bila alamat masukan adalah host address di dalam prefix. */
  isNetworkAddress: boolean;
}

export function computeSubnet(ip: ParsedIp, prefix: number): SubnetInfo {
  const bits = ip.family === 4 ? 32 : 128;
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > bits) {
    throw new IpParseError(`Prefix ${prefix} di luar rentang 0–${bits} untuk IPv${ip.family}.`);
  }
  const hostBits = bits - prefix;
  const total = 1n << BigInt(hostBits);
  const allOnes = (1n << BigInt(bits)) - 1n;
  const netmask = allOnes ^ (total - 1n);
  const network = ip.value & netmask;
  const lastAddress = network + total - 1n;

  let firstHost = network;
  let lastHost = lastAddress;
  let usableHosts: bigint | null = null;
  let usableKind: UsableKind = 'ipv6';

  if (ip.family === 4) {
    if (prefix <= 30) {
      usableKind = 'general';
      usableHosts = total - 2n;
      firstHost = network + 1n;
      lastHost = lastAddress - 1n;
    } else if (prefix === 31) {
      // RFC 3021: tautan point-to-point — kedua alamat dapat dipakai.
      usableKind = 'rfc3021';
      usableHosts = 2n;
    } else {
      usableKind = 'host-route';
      usableHosts = 1n;
    }
  } else {
    firstHost = network;
    lastHost = lastAddress;
  }

  return {
    family: ip.family,
    prefix,
    bits,
    address: ip.value,
    network,
    lastAddress,
    netmask,
    wildcard: ip.family === 4 ? total - 1n : null,
    broadcast: ip.family === 4 ? lastAddress : null,
    firstHost,
    lastHost,
    total,
    usableHosts,
    usableKind,
    isNetworkAddress: ip.value === network,
  };
}

/** Parse notasi CIDR "alamat/prefix" (kedua famili) dengan pesan yang sama. */
export function parseCidr(raw: string): { ip: ParsedIp; prefix: number } {
  const parts = raw.trim().split('/');
  if (parts.length !== 2) {
    throw new IpParseError('Format CIDR harus "alamat/prefix", misalnya 192.168.1.0/24 atau 2001:db8::/64.');
  }
  const ip = parseIp(parts[0]);
  const prefix = parsePrefix(parts[1], ip.family);
  return { ip, prefix };
}
