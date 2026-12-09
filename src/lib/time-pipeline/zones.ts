// Helper zona waktu #116 (konsep §2 #116): model WALL-CLOCK antar
// zona di atas Intl — model yang TIDAK dicampur dengan epoch.ts
// (instant murni, #115).
//
// Aturan yang dikunci tests/time-pipeline.test.mjs (fixture DST):
// - Offset SELALU per instant dari Intl.DateTimeFormat pada tanggal/
//   instant itu. Aritmetika offset tetap per zona DILARANG — ia
//   runtuh pada DST (F9: America/New_York -300 -> -240 pada transisi
//   Maret 2026, -240 -> -300 pada November 2026).
// - Konversi wall-clock lokal -> UTC diverifikasi dengan round-trip:
//   kandidat instant diformat kembali di zonanya dan harus
//   menghasilkan wall-clock yang diminta. Hasilnya terklasifikasi:
//   'exact' (satu instant), 'gap' (wall-clock tidak pernah ada —
//   lompatan DST), 'fold' (wall-clock terjadi dua kali — kebijakan
//   eksplisit pemanggil yang memilih).
// - Daftar zona berasal dari runtime pengguna
//   (Intl.supportedValuesOf('timeZone')); angka jumlah zona dari
//   runtime mana pun TIDAK PERNAH ditampilkan sebagai konstanta
//   (Jebakan 20). Fallback adalah daftar terkurasi BERLABEL.
// - Temporal (delta 08-10) HANYA jalur progresif: dipakai bila
//   terdeteksi DAN hasil pada input yang sama identik dengan jalur
//   Intl; tidak identik / tidak ada -> Intl yang berlaku. UI tidak
//   pernah mengklaim Temporal.

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function dtf(zone: string): Intl.DateTimeFormat {
  let f = dtfCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    dtfCache.set(zone, f);
  }
  return f;
}

/** Bagian wall-clock sebuah instant di sebuah zona (dari Intl). */
export function zonedParts(zone: string, ms: number): ZonedParts {
  const o: Record<string, string> = {};
  for (const p of dtf(zone).formatToParts(new Date(ms))) o[p.type] = p.value;
  return {
    year: Number(o.year),
    month: Number(o.month),
    day: Number(o.day),
    hour: Number(o.hour) % 24,
    minute: Number(o.minute),
    second: Number(o.second),
  };
}

/**
 * Offset zona pada instant tertentu, dalam menit (positif = timur
 * UTC). Dihitung dari selisih wall-clock Intl terhadap UTC pada
 * instant itu — tidak pernah dari tabel tetap.
 */
export function offsetMinutesAt(zone: string, ms: number): number {
  const p = zonedParts(zone, ms);
  const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((wallAsUtc - Math.floor(ms / 1000) * 1000) / 60000);
}

/** Format offset menit menjadi "UTC+07:00" / "UTC-05:00" / "UTC+05:45". */
export function formatOffset(offsetMin: number): string {
  const sign = offsetMin < 0 ? '-' : '+';
  const abs = Math.abs(offsetMin);
  const h = String(Math.floor(abs / 60)).padStart(2, '0');
  const m = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${h}:${m}`;
}

/** Daftar terkurasi cadangan — BERLABEL sebagai fallback, bukan daftar runtime. */
const FALLBACK_ZONES: string[] = [
  'Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura', 'Asia/Singapore',
  'Asia/Kuala_Lumpur', 'Asia/Bangkok', 'Asia/Ho_Chi_Minh', 'Asia/Manila',
  'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Hong_Kong', 'Asia/Taipei',
  'Asia/Seoul', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Dubai',
  'Australia/Sydney', 'Australia/Perth', 'Australia/Lord_Howe',
  'Pacific/Auckland', 'Pacific/Chatham',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Moscow',
  'Africa/Cairo', 'Africa/Johannesburg',
  'America/New_York', 'America/Chicago', 'America/Denver',
  'America/Los_Angeles', 'America/Toronto', 'America/Sao_Paulo',
  'UTC',
];

export interface ZoneList {
  zones: string[];
  /** 'runtime' = dari Intl.supportedValuesOf browser pengguna;
   *  'fallback' = daftar terkurasi di atas (wajib dilabeli di UI). */
  source: 'runtime' | 'fallback';
}

/** Daftar zona dari runtime pengguna bila tersedia; fallback terkurasi berlabel. */
export function listTimeZones(): ZoneList {
  const sv = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
  if (typeof sv === 'function') {
    try {
      const zones = sv.call(Intl, 'timeZone');
      if (Array.isArray(zones) && zones.length > 0) return { zones, source: 'runtime' };
    } catch {
      /* jatuh ke fallback */
    }
  }
  return { zones: [...FALLBACK_ZONES], source: 'fallback' };
}

export type LocalResolution =
  | { kind: 'exact'; ms: number }
  | { kind: 'gap' }
  | { kind: 'fold'; ms: [number, number] };

const wallKey = (y: number, mo: number, d: number, h: number, mi: number) =>
  `${y}-${mo}-${d} ${h}:${mi}`;

/**
 * Konversi wall-clock lokal (tanggal + menit-dalam-hari) di sebuah
 * zona menjadi instant UTC, terklasifikasi exact/gap/fold.
 * Kandidat dibangun dari offset pada tiga probe di sekitar tanggal
 * (±26 jam) lalu diverifikasi round-trip — 0 solusi = gap, 1 =
 * exact, 2 = fold (terurut menaik).
 */
export function localToUtc(
  zone: string,
  year: number,
  month: number,
  day: number,
  minuteOfDay: number,
): LocalResolution {
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  const offsets = new Set<number>();
  for (const probe of [wallAsUtc - 26 * 3600000, wallAsUtc, wallAsUtc + 26 * 3600000]) {
    offsets.add(offsetMinutesAt(zone, probe));
  }
  const solutions: number[] = [];
  for (const off of offsets) {
    const cand = wallAsUtc - off * 60000;
    const p = zonedParts(zone, cand);
    if (
      wallKey(p.year, p.month, p.day, p.hour, p.minute) === wallKey(year, month, day, hour, minute) &&
      !solutions.includes(cand)
    ) {
      solutions.push(cand);
    }
  }
  solutions.sort((a, b) => a - b);
  if (solutions.length === 0) return { kind: 'gap' };
  if (solutions.length === 1) return { kind: 'exact', ms: solutions[0] };
  return { kind: 'fold', ms: [solutions[0], solutions[1]] };
}

/**
 * Kebijakan batas jendela (dinyatakan di UI #116): fold pada batas
 * AWAL memakai instant paling awal, fold pada batas AKHIR memakai
 * instant paling akhir (jendela seluas yang benar-benar ada); gap
 * pada batas awal melompat ke instant sah pertama sesudahnya, gap
 * pada batas akhir mundur ke instant sah terakhir sebelumnya.
 */
function resolveBoundary(
  zone: string,
  year: number,
  month: number,
  day: number,
  minuteOfDay: number,
  edge: 'start' | 'end',
): number {
  const res = localToUtc(zone, year, month, day, minuteOfDay);
  if (res.kind === 'exact') return res.ms;
  if (res.kind === 'fold') return edge === 'start' ? res.ms[0] : res.ms[1];
  // gap: pindai per 5 menit ke arah yang sesuai kebijakan (maks 26 jam
  // menutup bahkan lompatan garis tanggal historis).
  const step = edge === 'start' ? 5 : -5;
  for (let delta = step; Math.abs(delta) <= 26 * 60; delta += step) {
    const m = minuteOfDay + delta;
    const dd = new Date(Date.UTC(year, month - 1, day) + Math.floor(m / 1440) * 86400000);
    const mm = ((m % 1440) + 1440) % 1440;
    const r2 = localToUtc(zone, dd.getUTCFullYear(), dd.getUTCMonth() + 1, dd.getUTCDate(), mm);
    if (r2.kind === 'exact') return r2.ms;
    if (r2.kind === 'fold') return edge === 'start' ? r2.ms[0] : r2.ms[1];
  }
  // Tidak terjangkau pada tzdb nyata; fallback ke tengah hari UTC.
  return Date.UTC(year, month - 1, day, 12);
}

export interface UtcWindow {
  startMs: number;
  endMs: number;
  /** true bila jendela lokal melewati tengah malam (end <= start lokal). */
  crossesMidnight: boolean;
  /** true bila salah satu batas jatuh pada fold/gap DST. */
  boundaryAdjusted: boolean;
}

/**
 * Jendela kerja lokal [startMin, endMin) pada satu tanggal lokal
 * menjadi interval UTC. endMin <= startMin berarti jendela melewati
 * tengah malam: batas akhir jatuh pada tanggal lokal berikutnya.
 */
export function windowToUtc(
  zone: string,
  year: number,
  month: number,
  day: number,
  startMin: number,
  endMin: number,
): UtcWindow {
  const crossesMidnight = endMin <= startMin;
  const startRes = localToUtc(zone, year, month, day, startMin);
  const startMs = resolveBoundary(zone, year, month, day, startMin, 'start');
  let endY = year;
  let endMo = month;
  let endD = day;
  if (crossesMidnight) {
    const next = new Date(Date.UTC(year, month - 1, day) + 86400000);
    endY = next.getUTCFullYear();
    endMo = next.getUTCMonth() + 1;
    endD = next.getUTCDate();
  }
  const endRes = localToUtc(zone, endY, endMo, endD, endMin);
  const endMs = resolveBoundary(zone, endY, endMo, endD, endMin, 'end');
  return {
    startMs,
    endMs,
    crossesMidnight,
    boundaryAdjusted: startRes.kind !== 'exact' || endRes.kind !== 'exact',
  };
}

/** Irisan sekumpulan interval UTC; null bila kosong. */
export function intersectWindows(
  windows: Array<{ startMs: number; endMs: number }>,
): { startMs: number; endMs: number } | null {
  if (windows.length === 0) return null;
  const startMs = Math.max(...windows.map((w) => w.startMs));
  const endMs = Math.min(...windows.map((w) => w.endMs));
  return endMs > startMs ? { startMs, endMs } : null;
}

/** Nomor hari (hari sejak epoch, UTC) dari bagian tanggal — untuk selisih tanggal antar zona. */
function dayNumber(year: number, month: number, day: number): number {
  return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
}

/**
 * Selisih tanggal lokal sebuah instant di `zone` terhadap tanggal
 * lokal instant yang sama di `refZone`: -1, 0, atau +1 hari.
 */
export function dayShift(zone: string, refZone: string, ms: number): number {
  const a = zonedParts(zone, ms);
  const b = zonedParts(refZone, ms);
  return dayNumber(a.year, a.month, a.day) - dayNumber(b.year, b.month, b.day);
}

export interface DstTransition {
  /** Perubahan offset dalam menit (positif = jam dimajukan). */
  deltaMinutes: number;
  /** Tanggal lokal (di zona itu) saat offset baru mulai berlaku. */
  year: number;
  month: number;
  day: number;
}

/**
 * Transisi DST dalam jendela [tanggal terpilih, +7 hari] di sebuah
 * zona: offset disampel pada TENGAH HARI lokal (12:00) — bukan
 * tengah malam, karena transisi umumnya terjadi dini hari (mis.
 * 02:00) sehingga offset tengah malam pada tanggal transisi masih
 * offset lama. Tanggal yang dilaporkan adalah tanggal lokal
 * pertama yang offset tengah-harinya sudah berubah. null bila
 * tidak ada transisi dalam jendela itu.
 */
export function dstTransitionNear(
  zone: string,
  year: number,
  month: number,
  day: number,
): DstTransition | null {
  const startMs = resolveBoundary(zone, year, month, day, 720, 'start');
  const off0 = offsetMinutesAt(zone, startMs);
  for (let i = 1; i <= 7; i++) {
    const d = new Date(Date.UTC(year, month - 1, day) + i * 86400000);
    const ms = resolveBoundary(zone, d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 720, 'start');
    const off = offsetMinutesAt(zone, ms);
    if (off !== off0) {
      return {
        deltaMinutes: off - off0,
        year: d.getUTCFullYear(),
        month: d.getUTCMonth() + 1,
        day: d.getUTCDate(),
      };
    }
  }
  return null;
}

// ------------------------------------------------------------------
// Temporal — jalur progresif (delta 08-10). Hanya dipakai bila
// terdeteksi DAN terbukti identik dengan jalur Intl pada fixture
// yang sama; UI tidak pernah mengklaimnya.
// ------------------------------------------------------------------

interface TemporalZonedDateTime {
  epochMilliseconds: number;
}
interface TemporalApi {
  ZonedDateTime: {
    from: (
      item: Record<string, unknown>,
      options?: Record<string, unknown>,
    ) => TemporalZonedDateTime;
  };
}

function temporalApi(): TemporalApi | null {
  const t = (globalThis as unknown as { Temporal?: TemporalApi }).Temporal;
  return t && typeof t.ZonedDateTime?.from === 'function' ? t : null;
}

export function temporalAvailable(): boolean {
  return temporalApi() !== null;
}

/**
 * Konversi lokal->UTC lewat Temporal dengan klasifikasi yang sama
 * (exact/gap/fold): 'earlier' dan 'later' dibandingkan — sama =
 * exact; berbeda lalu keduanya round-trip ke wall-clock yang sama =
 * fold; berbeda dan round-trip berbeda = gap. null bila Temporal
 * tidak tersedia.
 */
export function localToUtcTemporal(
  zone: string,
  year: number,
  month: number,
  day: number,
  minuteOfDay: number,
): LocalResolution | null {
  const t = temporalApi();
  if (!t) return null;
  const hour = Math.floor(minuteOfDay / 60);
  const minute = minuteOfDay % 60;
  const item = { timeZone: zone, year, month, day, hour, minute };
  const earlier = t.ZonedDateTime.from(item, { disambiguation: 'earlier' }).epochMilliseconds;
  const later = t.ZonedDateTime.from(item, { disambiguation: 'later' }).epochMilliseconds;
  if (earlier === later) return { kind: 'exact', ms: earlier };
  const pe = zonedParts(zone, earlier);
  const pl = zonedParts(zone, later);
  const key = wallKey(year, month, day, hour, minute);
  const eOk = wallKey(pe.year, pe.month, pe.day, pe.hour, pe.minute) === key;
  const lOk = wallKey(pl.year, pl.month, pl.day, pl.hour, pl.minute) === key;
  if (eOk && lOk) return { kind: 'fold', ms: [earlier, later] };
  return { kind: 'gap' };
}

/**
 * Resolusi yang dipakai UI: Intl adalah baseline; hasil Temporal
 * hanya dipakai bila IDENTIK dengan Intl pada input yang sama
 * (delta 08-10). `engine` melaporkan jalur yang benar-benar dipakai.
 */
export function resolveLocalToUtc(
  zone: string,
  year: number,
  month: number,
  day: number,
  minuteOfDay: number,
): { resolution: LocalResolution; engine: 'intl' | 'temporal' } {
  const intl = localToUtc(zone, year, month, day, minuteOfDay);
  const temp = localToUtcTemporal(zone, year, month, day, minuteOfDay);
  if (temp && JSON.stringify(temp) === JSON.stringify(intl)) {
    return { resolution: temp, engine: 'temporal' };
  }
  return { resolution: intl, engine: 'intl' };
}
