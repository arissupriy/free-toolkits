// Satuan bandwidth & waktu unduh untuk #121 (konsep §2 #121, F20).
//
// Aturan satuan yang dikunci tests/bandwidth.test.mjs (Jebakan 11):
// - 1 byte = 8 bit. Selalu.
// - Prefiks SI pangkat 10: kB = 1.000 byte, MB = 1.000.000 byte;
//   Kbps = 1.000 bit/detik, Mbps = 1.000.000 bit/detik. Mbps
//   adalah desimal — memakai 1024 untuk Mbps adalah bug.
// - Prefiks IEC pangkat 2: KiB = 1.024 byte, MiB = 1.048.576 byte;
//   Mibit = 1.048.576 bit. MB TIDAK PERNAH berarti MiB di sini.
// - Rumus ideal: detik = byte × 8 / bit-per-detik. Hasil adalah
//   BATAS BAWAH TEORETIS (overhead tidak dimodelkan universal).
// - Efisiensi adalah asumsi pengguna yang terlihat: laju efektif
//   = laju × efisiensi% — tidak ada preset empiris (U14).

export const SIZE_UNITS = {
  B: 1,
  kB: 1_000,
  MB: 1_000_000,
  GB: 1_000_000_000,
  TB: 1_000_000_000_000,
  KiB: 1_024,
  MiB: 1_048_576,
  GiB: 1_073_741_824,
  TiB: 1_099_511_627_776,
} as const;
export type SizeUnit = keyof typeof SIZE_UNITS;

export const RATE_UNITS = {
  bps: 1,
  Kbps: 1_000,
  Mbps: 1_000_000,
  Gbps: 1_000_000_000,
  Tbps: 1_000_000_000_000,
  Kibps: 1_024,
  Mibps: 1_048_576,
  Gibps: 1_073_741_824,
  Tibps: 1_099_511_627_776,
} as const;
export type RateUnit = keyof typeof RATE_UNITS;

export function sizeToBytes(value: number, unit: SizeUnit): number {
  return value * SIZE_UNITS[unit];
}

export function bytesToSize(bytes: number, unit: SizeUnit): number {
  return bytes / SIZE_UNITS[unit];
}

export function rateToBps(value: number, unit: RateUnit): number {
  return value * RATE_UNITS[unit];
}

export function bpsToRate(bps: number, unit: RateUnit): number {
  return bps / RATE_UNITS[unit];
}

/** Detik ideal mengunduh `bytes` pada `bps` (batas bawah teoretis). */
export function downloadSeconds(bytes: number, bps: number): number {
  return (bytes * 8) / bps;
}

/** Laju minimum (bps) agar `bytes` selesai dalam `seconds`. */
export function requiredBps(bytes: number, seconds: number): number {
  return (bytes * 8) / seconds;
}

/** Jumlah byte yang terunduh pada `bps` selama `seconds`. */
export function bytesInTime(bps: number, seconds: number): number {
  return (bps * seconds) / 8;
}

/** Laju efektif dari asumsi efisiensi pengguna ("pakai 90% laju"). */
export function effectiveBps(bps: number, efficiencyPct: number): number {
  return (bps * efficiencyPct) / 100;
}

/** Angka ringkas locale id-ID: koma desimal, pemisah ribuan titik. */
export function formatIdNumber(n: number, maxDecimals = 2, locale: 'id' | 'en' = 'id'): string {
  if (!Number.isFinite(n)) return '—';
  const rounded = Number(n.toFixed(maxDecimals));
  return rounded.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID', { maximumFractionDigits: maxDecimals });
}

/**
 * Durasi manusiawi Bahasa Indonesia: milidetik di bawah 1 detik,
 * lalu detik / menit / jam / hari dengan satu satuan pendamping.
 * Non-finite -> "—"; nol/negatif -> "0 detik".
 */
export function formatDuration(seconds: number, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  const u = (n: number, id: string, enS: string, enP: string) =>
    en ? `${n} ${n === 1 ? enS : enP}` : `${n} ${id}`;
  if (!Number.isFinite(seconds)) return '—';
  if (seconds <= 0) return en ? '0 seconds' : '0 detik';
  if (seconds < 1) return u(Math.round(seconds * 1000), 'milidetik', 'millisecond', 'milliseconds');
  if (seconds < 60) return en
    ? `${formatIdNumber(seconds, 2, locale)} ${seconds === 1 ? 'second' : 'seconds'}`
    : `${formatIdNumber(seconds)} detik`;
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds - m * 60);
    if (s === 60) return formatDuration((m + 1) * 60, locale);
    return s > 0 ? `${u(m, 'menit', 'minute', 'minutes')} ${u(s, 'detik', 'second', 'seconds')}` : u(m, 'menit', 'minute', 'minutes');
  }
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    const m = Math.round((seconds - h * 3600) / 60);
    if (m === 60) return formatDuration((h + 1) * 3600, locale);
    return m > 0 ? `${u(h, 'jam', 'hour', 'hours')} ${u(m, 'menit', 'minute', 'minutes')}` : u(h, 'jam', 'hour', 'hours');
  }
  const d = Math.floor(seconds / 86400);
  const h = Math.round((seconds - d * 86400) / 3600);
  if (h === 24) return u(d + 1, 'hari', 'day', 'days');
  return h > 0 ? `${u(d, 'hari', 'day', 'days')} ${u(h, 'jam', 'hour', 'hours')}` : u(d, 'hari', 'day', 'days');
}
