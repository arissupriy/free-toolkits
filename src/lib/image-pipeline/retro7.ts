// Logika murni presentasi RETRO-7 (eliminasi kelas C gambar): pengelompokan
// laporan EXIF, konversi GPS, kalkulator ukuran cetak DPI, statistik Base64,
// ringkasan diff strip. Tanpa DOM: diuji Node (tests/image-retro7.test.mjs),
// dipakai GenericImageTool. Kontrak engine img-lite tidak berubah — semua
// fungsi hanya mengonsumsi meta/hasil yang sudah dipancarkan engine.

export interface ExifRow { label: string; value: string }
export interface ExifGroup { id: string; title: string; rows: ExifRow[] }

// Engine memberi nama ramah untuk sebagian tag; tag eksposur umum datang
// sebagai Tag0x.... Peta presentasi ini menamainya tanpa menyentuh engine.
const TAG_LABELS: Record<string, string> = {
  Make: 'Merek kamera', Model: 'Model kamera', Software: 'Perangkat lunak',
  Artist: 'Fotografer', Copyright: 'Hak cipta', Orientation: 'Orientasi',
  XResolution: 'Resolusi X', YResolution: 'Resolusi Y',
  ResolutionUnit: 'Satuan resolusi', ExifVersion: 'Versi EXIF',
  PixelXDimension: 'Lebar piksel', PixelYDimension: 'Tinggi piksel',
  DateTime: 'Diubah', DateTimeOriginal: 'Diambil (asli)',
  DateTimeDigitized: 'Didigitalkan',
  GPSLatitudeRef: 'Lintang (ref)', GPSLatitude: 'Lintang',
  GPSLongitudeRef: 'Bujur (ref)', GPSLongitude: 'Bujur',
  GPSAltitudeRef: 'Ketinggian (ref)', GPSAltitude: 'Ketinggian',
  'Tag0x829a': 'Waktu eksposur', 'Tag0x829d': 'Bukaan (f-number)',
  'Tag0x8822': 'Program eksposur', 'Tag0x8827': 'ISO',
  'Tag0x8830': 'Jenis sensitivitas', 'Tag0x9201': 'Kecepatan rana (APEX)',
  'Tag0x9202': 'Bukaan (APEX)', 'Tag0x9204': 'Kompensasi eksposur',
  'Tag0x9207': 'Mode metering', 'Tag0x9208': 'Sumber cahaya',
  'Tag0x9209': 'Flash', 'Tag0x920a': 'Panjang fokal',
  'Tag0xa405': 'Fokal setara 35mm', 'Tag0xa402': 'Mode eksposur',
  'Tag0xa403': 'White balance', 'Tag0xa406': 'Jenis adegan',
  'Tag0xa001': 'Ruang warna', 'Tag0xa217': 'Metode sensing',
  'Tag0x010e': 'Deskripsi gambar', 'Tag0x02bc': 'Paket XML (XMP)',
};

export function exifLabel(key: string): string { return TAG_LABELS[key] ?? key; }

const GROUPS: Array<{ id: string; title: string; keys: string[] }> = [
  { id: 'kamera', title: 'Kamera & berkas', keys: ['Make', 'Model', 'Software', 'Artist', 'Copyright', 'Orientation', 'PixelXDimension', 'PixelYDimension', 'XResolution', 'YResolution', 'ResolutionUnit', 'ExifVersion', 'Tag0xa001', 'Tag0x010e'] },
  { id: 'eksposur', title: 'Eksposur', keys: ['Tag0x829a', 'Tag0x829d', 'Tag0x8827', 'Tag0x920a', 'Tag0xa405', 'Tag0x9209', 'Tag0x9207', 'Tag0x9208', 'Tag0x8822', 'Tag0xa402', 'Tag0xa403', 'Tag0xa406', 'Tag0x9204', 'Tag0x9201', 'Tag0x9202', 'Tag0x8830', 'Tag0xa217'] },
  { id: 'gps', title: 'Lokasi GPS', keys: ['GPSLatitude', 'GPSLatitudeRef', 'GPSLongitude', 'GPSLongitudeRef', 'GPSAltitude', 'GPSAltitudeRef'] },
  { id: 'linimasa', title: 'Linimasa', keys: ['DateTimeOriginal', 'DateTimeDigitized', 'DateTime'] },
];

function trimNum(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return String(Math.round(n * 10000) / 10000);
}

/** Nilai EXIF mentah (string dari engine) -> tampilan manusiawi. */
export function formatExifValue(key: string, raw: string): string {
  if (key === 'Tag0x829a') { // ExposureTime detik desimal -> 1/125 dtk
    const n = Number(raw);
    if (n > 0 && n < 1) return `1/${Math.round(1 / n)} detik`;
    if (n >= 1) return `${trimNum(raw)} detik`;
  }
  if (key === 'Tag0x829d') return `f/${trimNum(raw)}`;
  if (key === 'Tag0x8827') return `ISO ${trimNum(raw)}`;
  if (key === 'Tag0x920a' || key === 'Tag0xa405') return `${trimNum(raw)} mm`;
  if (key === 'GPSAltitude') return `${trimNum(raw)} m`;
  if (key === 'Orientation') {
    const names: Record<string, string> = { '1': 'Normal', '3': 'Terbalik 180°', '6': 'Putar 90° CW', '8': 'Putar 90° CCW' };
    return names[raw] ? `${raw} (${names[raw]})` : raw;
  }
  if (key.startsWith('DateTime')) {
    // "2026:12:10 21:30:00" -> "2026-12-10 21:30:00"
    return raw.replace(/^(\d{4}):(\d{2}):(\d{2})/, '$1-$2-$3');
  }
  return raw.split(',').map((p) => trimNum(p.trim())).join(', ');
}

/** Derajat desimal dari "deg,min,sec" + ref (S/W negatif). Null bila tak valid. */
export function gpsDecimal(dms: string, ref?: string): number | null {
  const parts = dms.split(',').map((p) => Number(p.trim()));
  if (parts.length < 1 || parts.some((p) => !Number.isFinite(p))) return null;
  const [d = 0, m = 0, s = 0] = parts;
  let v = Math.abs(d) + m / 60 + s / 3600;
  if (ref === 'S' || ref === 'W' || d < 0) v = -v;
  return Math.round(v * 1e6) / 1e6;
}

export interface GpsPoint { lat: number; lon: number; altitude?: string }
export function gpsPoint(fields: Record<string, string>): GpsPoint | null {
  if (!fields.GPSLatitude || !fields.GPSLongitude) return null;
  const lat = gpsDecimal(fields.GPSLatitude, fields.GPSLatitudeRef);
  const lon = gpsDecimal(fields.GPSLongitude, fields.GPSLongitudeRef);
  if (lat === null || lon === null) return null;
  return { lat, lon, altitude: fields.GPSAltitude ? formatExifValue('GPSAltitude', fields.GPSAltitude) : undefined };
}

/**
 * GPS desimal penuh dari byte berkas (presentasi saja). Meta engine
 * memotong rasional multi-komponen ke komponen pertama (derajat saja),
 * jadi menit/detik dibaca di sini dari TIFF asli; keluaran/unduhan engine
 * tidak berubah. Mendukung JPEG APP1, PNG eXIf, WebP EXIF.
 */
export function gpsFromBytes(bytes: Uint8Array): GpsPoint | null {
  let tiff: Uint8Array | null = null;
  const u16be = (o: number) => (bytes[o] << 8) | bytes[o + 1];
  const u32be = (o: number) => ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
  if (bytes[0] === 0xff && bytes[1] === 0xd8) { // JPEG
    let i = 2;
    while (i + 4 <= bytes.length && bytes[i] === 0xff) {
      const m = bytes[i + 1];
      if (m === 0xda) break;
      const ln = u16be(i + 2);
      if (m === 0xe1 && ln > 8 && String.fromCharCode(...bytes.slice(i + 4, i + 9)) === 'Exif\0') {
        tiff = bytes.slice(i + 10, i + 2 + ln); break;
      }
      i += 2 + ln;
    }
  } else if (bytes[0] === 0x89 && bytes[1] === 0x50) { // PNG
    let i = 8;
    while (i + 8 <= bytes.length) {
      const ln = u32be(i);
      if (String.fromCharCode(...bytes.slice(i + 4, i + 8)) === 'eXIf') { tiff = bytes.slice(i + 8, i + 8 + ln); break; }
      i += 12 + ln;
    }
  } else if (String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF') { // WebP
    let i = 12;
    while (i + 8 <= bytes.length) {
      const ln = (bytes[i + 4] | (bytes[i + 5] << 8) | (bytes[i + 6] << 16) | (bytes[i + 7] << 24)) >>> 0;
      if (String.fromCharCode(...bytes.slice(i, i + 4)) === 'EXIF') { tiff = bytes.slice(i + 8, i + 8 + ln); break; }
      i += 8 + ln + (ln % 2);
    }
  }
  if (!tiff || tiff.length < 8) return null;
  const le = tiff[0] === 0x49 && tiff[1] === 0x49;
  const be = tiff[0] === 0x4d && tiff[1] === 0x4d;
  if (!le && !be) return null;
  const dv = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const u16 = (o: number) => dv.getUint16(o, le);
  const u32 = (o: number) => dv.getUint32(o, le);
  if (u16(2) !== 42) return null;
  const entries = (off: number) => {
    const map = new Map<number, { type: number; count: number; valOff: number }>();
    if (off < 0 || off + 2 > tiff!.length) return map;
    const n = u16(off);
    for (let i = 0; i < n; i++) {
      const e = off + 2 + i * 12;
      if (e + 12 > tiff!.length) break;
      map.set(u16(e), { type: u16(e + 2), count: u32(e + 4), valOff: e + 8 });
    }
    return map;
  };
  const gpsPtr = entries(u32(4)).get(0x8825);
  if (!gpsPtr) return null;
  const gps = entries(u32(gpsPtr.valOff));
  const ascii = (tag: number) => {
    const e = gps.get(tag); if (!e) return undefined;
    const o = e.count <= 4 ? e.valOff : u32(e.valOff);
    return String.fromCharCode(...tiff!.slice(o, o + e.count)).replace(/\0.*$/, '');
  };
  const rationals = (tag: number) => {
    const e = gps.get(tag); if (!e) return null;
    const o = u32(e.valOff);
    const out: number[] = [];
    for (let i = 0; i < e.count; i++) {
      if (o + i * 8 + 8 > tiff!.length) return null;
      const den = u32(o + i * 8 + 4);
      out.push(den ? u32(o + i * 8) / den : 0);
    }
    return out;
  };
  const latParts = rationals(0x0002);
  const lonParts = rationals(0x0004);
  if (!latParts || !lonParts) return null;
  const lat = gpsDecimal(latParts.join(','), ascii(0x0001));
  const lon = gpsDecimal(lonParts.join(','), ascii(0x0003));
  if (lat === null || lon === null) return null;
  const alt = rationals(0x0006);
  return { lat, lon, altitude: alt?.length ? `${Math.round(alt[0] * 10) / 10} m` : undefined };
}

/** Kelompokkan field EXIF; field tak dikenal masuk "Lainnya" (tak dibuang). */
export function groupExifFields(fields: Record<string, string>): ExifGroup[] {
  const used = new Set<string>();
  const out: ExifGroup[] = [];
  for (const g of GROUPS) {
    const rows: ExifRow[] = [];
    for (const k of g.keys) {
      if (fields[k] === undefined || fields[k] === '') continue;
      used.add(k);
      rows.push({ label: TAG_LABELS[k] ?? k, value: formatExifValue(k, fields[k]) });
    }
    if (rows.length) out.push({ id: g.id, title: g.title, rows });
  }
  const rest = Object.keys(fields).filter((k) => !used.has(k) && fields[k] !== '');
  if (rest.length) {
    out.push({
      id: 'lainnya', title: 'Lainnya',
      rows: rest.map((k) => ({ label: TAG_LABELS[k] ?? k, value: formatExifValue(k, fields[k]) })),
    });
  }
  return out;
}

/** Ukuran cetak fisik (cm) dari piksel pada DPI tertentu. */
export function printSizeCm(widthPx: number, heightPx: number, dpi: number): { widthCm: number; heightCm: number } | null {
  if (!(widthPx > 0) || !(heightPx > 0) || !(dpi > 0)) return null;
  const r = (px: number) => Math.round((px / dpi) * 2.54 * 10) / 10;
  return { widthCm: r(widthPx), heightCm: r(heightPx) };
}

export interface Base64Stats {
  mime: string; originalBytes: number; base64Length: number;
  expansionPct: number; dataUri: boolean; totalLength: number;
}
export function base64Stats(meta: { mime?: string; base64Length?: number; originalBytes?: number }, dataUri: boolean): Base64Stats {
  const originalBytes = meta.originalBytes ?? 0;
  const base64Length = meta.base64Length ?? 0;
  const mime = meta.mime ?? 'application/octet-stream';
  const prefix = dataUri && mime.startsWith('image/') ? `data:${mime};base64,`.length : 0;
  return {
    mime, originalBytes, base64Length, dataUri: prefix > 0,
    expansionPct: originalBytes > 0 ? Math.round(((base64Length - originalBytes) / originalBytes) * 1000) / 10 : 0,
    totalLength: base64Length + prefix,
  };
}

export interface StripDiff {
  removedSegments: string[]; removedCount: number;
  originalBytes: number; cleanBytes: number; savedBytes: number; savedPct: number;
  beforeFieldCount: number | null;
}
export function stripDiff(
  meta: { removed?: string[]; originalBytes?: number; cleanBytes?: number },
  beforeFields?: Record<string, string> | null,
): StripDiff {
  const originalBytes = meta.originalBytes ?? 0;
  const cleanBytes = meta.cleanBytes ?? 0;
  const savedBytes = Math.max(0, originalBytes - cleanBytes);
  return {
    removedSegments: meta.removed ?? [],
    removedCount: (meta.removed ?? []).length,
    originalBytes, cleanBytes, savedBytes,
    savedPct: originalBytes > 0 ? Math.round((savedBytes / originalBytes) * 1000) / 10 : 0,
    beforeFieldCount: beforeFields ? Object.keys(beforeFields).length : null,
  };
}
