// json-studio (Wave D): statistik pohon JSON, urut kunci rekursif,
// diff sadar-struktur (tambah/hapus/ubah per path), dan pencarian
// path. Melengkapi json-format (format/minify) dan
// json-flatten-schema (ratakan/skema): di sini jelajah pohon besar
// dan bandingkan dua dokumen secara struktural.
export interface StatistikJson {
  node: number; kedalamanMaks: number; objek: number; array: number;
  string: number; angka: number; boolean: number; nul: number;
  kunciUnik: number; panjangArrayMaks: number;
}
export function statistikJson(nilai: unknown): StatistikJson {
  const s: StatistikJson = { node: 0, kedalamanMaks: 0, objek: 0, array: 0, string: 0, angka: 0, boolean: 0, nul: 0, kunciUnik: 0, panjangArrayMaks: 0 };
  const kunci = new Set<string>();
  const jalan = (v: unknown, dalam: number) => {
    s.node++;
    s.kedalamanMaks = Math.max(s.kedalamanMaks, dalam);
    if (v === null) s.nul++;
    else if (Array.isArray(v)) {
      s.array++; s.panjangArrayMaks = Math.max(s.panjangArrayMaks, v.length);
      v.forEach(x => jalan(x, dalam + 1));
    } else if (typeof v === 'object') {
      s.objek++;
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) { kunci.add(k); jalan(x, dalam + 1); }
    } else if (typeof v === 'string') s.string++;
    else if (typeof v === 'number') s.angka++;
    else if (typeof v === 'boolean') s.boolean++;
  };
  jalan(nilai, 1);
  s.kunciUnik = kunci.size;
  return s;
}
export function urutKunci(nilai: unknown): unknown {
  if (Array.isArray(nilai)) return nilai.map(urutKunci);
  if (nilai && typeof nilai === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(nilai as Record<string, unknown>).sort((a, b) => a.localeCompare(b))) {
      out[k] = urutKunci((nilai as Record<string, unknown>)[k]);
    }
    return out;
  }
  return nilai;
}
export interface BedaJson { path: string; jenis: 'tambah' | 'hapus' | 'ubah'; sebelum?: string; sesudah?: string }
const ringkas = (v: unknown): string => {
  const s = JSON.stringify(v) ?? 'undefined';
  return s.length > 80 ? s.slice(0, 79) + '…' : s;
};
export function diffJson(a: unknown, b: unknown, path = '$', hasil: BedaJson[] = []): BedaJson[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return hasil;
  const objekA = a && typeof a === 'object' && !Array.isArray(a);
  const objekB = b && typeof b === 'object' && !Array.isArray(b);
  if (objekA && objekB) {
    const kunci = new Set([...Object.keys(a as object), ...Object.keys(b as object)]);
    for (const k of [...kunci].sort()) {
      const p = `${path}.${k}`;
      const adaA = k in (a as Record<string, unknown>);
      const adaB = k in (b as Record<string, unknown>);
      if (!adaA) hasil.push({ path: p, jenis: 'tambah', sesudah: ringkas((b as Record<string, unknown>)[k]) });
      else if (!adaB) hasil.push({ path: p, jenis: 'hapus', sebelum: ringkas((a as Record<string, unknown>)[k]) });
      else diffJson((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], p, hasil);
    }
    return hasil;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const maks = Math.max(a.length, b.length);
    for (let i = 0; i < maks; i++) {
      const p = `${path}[${i}]`;
      if (i >= a.length) hasil.push({ path: p, jenis: 'tambah', sesudah: ringkas(b[i]) });
      else if (i >= b.length) hasil.push({ path: p, jenis: 'hapus', sebelum: ringkas(a[i]) });
      else diffJson(a[i], b[i], p, hasil);
    }
    return hasil;
  }
  hasil.push({ path, jenis: 'ubah', sebelum: ringkas(a), sesudah: ringkas(b) });
  return hasil;
}
/** Semua path yang mengandung kata kunci (kunci atau nilai string). */
export function cariPath(nilai: unknown, kata: string, path = '$', hasil: string[] = []): string[] {
  const k = kata.toLowerCase();
  if (!k) return hasil;
  if (Array.isArray(nilai)) nilai.forEach((x, i) => cariPath(x, kata, `${path}[${i}]`, hasil));
  else if (nilai && typeof nilai === 'object') {
    for (const [kunci, x] of Object.entries(nilai as Record<string, unknown>)) {
      const p = `${path}.${kunci}`;
      if (kunci.toLowerCase().includes(k)) hasil.push(p);
      cariPath(x, kata, p, hasil);
    }
  } else if (typeof nilai === 'string' && nilai.toLowerCase().includes(k)) {
    hasil.push(`${path} = ${ringkas(nilai)}`);
  }
  return hasil.slice(0, 200);
}
export function tipeNilai(v: unknown): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return `array[${v.length}]`;
  if (typeof v === 'object') return `objek{${Object.keys(v as object).length}}`;
  return typeof v;
}
