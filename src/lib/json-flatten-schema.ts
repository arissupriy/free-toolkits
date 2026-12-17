// JSON Flatten & Schema Generator (Wave C1) — ratakan JSON bersarang jadi
// pasangan path=nilai (dan sebaliknya), plus bangkitkan JSON Schema
// draft 2020-12 dari contoh data. Murni lokal, tanpa dependensi.
// Beda dari json-format (merapikan) dan json-schema-validator
// (memvalidasi terhadap skema yang sudah ada): di sini skemanya dibuat.

export type NilaiJson = string | number | boolean | null | NilaiJson[] | { [k: string]: NilaiJson };

export interface OpsiRata {
  pemisah: string;
  /** 'indeks': arr[0].x / arr.0.x mengikuti pemisah; 'gabung': array daun jadi JSON string */
  array: 'indeks' | 'gabung';
}

export interface BarisRata {
  path: string;
  nilai: NilaiJson;
  tipe: string;
}

function tipeDari(v: NilaiJson): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

/** Ratakan objek/array bersarang jadi daftar path daun. */
export function ratakan(data: NilaiJson, opsi: OpsiRata): BarisRata[] {
  const hasil: BarisRata[] = [];
  const jalan = (v: NilaiJson, path: string) => {
    if (Array.isArray(v)) {
      if (opsi.array === 'gabung' || v.length === 0) {
        hasil.push({ path: path || '(akar)', nilai: v, tipe: 'array' });
        return;
      }
      v.forEach((item, i) => {
        const p = opsi.pemisah === '.' ? `${path}${path ? '.' : ''}${i}` : `${path}[${i}]`;
        jalan(item, p);
      });
      return;
    }
    if (typeof v === 'object' && v !== null) {
      const entri = Object.entries(v);
      if (!entri.length) {
        hasil.push({ path: path || '(akar)', nilai: v, tipe: 'object' });
        return;
      }
      for (const [k, nilai] of entri) {
        jalan(nilai, path ? `${path}${opsi.pemisah}${k}` : k);
      }
      return;
    }
    hasil.push({ path: path || '(akar)', nilai: v, tipe: tipeDari(v) });
  };
  jalan(data, '');
  return hasil;
}

/** Objek rata {path: nilai} siap salin (mis. untuk .env / konfigurasi). */
export function objekRata(data: NilaiJson, opsi: OpsiRata): Record<string, NilaiJson> {
  const o: Record<string, NilaiJson> = {};
  for (const b of ratakan(data, opsi)) o[b.path] = b.nilai;
  return o;
}

/** Urai path "a.b[0].c" / "a_b_0" jadi segmen kunci/indeks. */
export function uraiPath(path: string, pemisah: string): (string | number)[] {
  const segmen: (string | number)[] = [];
  // Pisah dulu kurung siku: a[0][1] -> a, [0], [1]
  const potongan = path.split(/(\[\d+\])/).filter(Boolean);
  for (const potong of potongan) {
    const kurung = /^\[(\d+)\]$/.exec(potong);
    if (kurung) {
      segmen.push(Number(kurung[1]));
      continue;
    }
    for (const s of potong.split(pemisah).filter((x) => x !== '')) {
      segmen.push(/^\d+$/.test(s) ? Number(s) : s);
    }
  }
  return segmen;
}

/** Bangun kembali JSON bersarang dari objek rata. */
export function tidakRatakan(
  rata: Record<string, NilaiJson>,
  pemisah: string,
): NilaiJson {
  let akar: NilaiJson = {};
  for (const [path, nilai] of Object.entries(rata)) {
    const segmen = uraiPath(path, pemisah);
    if (!segmen.length) continue;
    if (typeof segmen[0] === 'number' && !Array.isArray(akar)) akar = [];
    let kini: NilaiJson = akar;
    for (let i = 0; i < segmen.length; i++) {
      const kunci = segmen[i];
      const terakhir = i === segmen.length - 1;
      const wadahBerikut: NilaiJson = terakhir
        ? nilai
        : typeof segmen[i + 1] === 'number' ? [] : {};
      if (Array.isArray(kini)) {
        const idx = typeof kunci === 'number' ? kunci : Number(kunci);
        if (kini[idx] === undefined) kini[idx] = wadahBerikut;
        kini = kini[idx];
      } else if (typeof kini === 'object' && kini !== null) {
        const k = String(kunci);
        if (kini[k] === undefined) kini[k] = wadahBerikut;
        kini = kini[k];
      }
    }
  }
  return akar;
}

// --- Skema dari contoh ------------------------------------------------------

export type Skema = Record<string, unknown>;

function tebakFormat(s: string): string | null {
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) return 'email';
  if (/^https?:\/\/\S+$/.test(s)) return 'uri';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return 'date-time';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return 'date';
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) return 'uuid';
  if (/^\+?[\d\s-]{9,}$/.test(s) && /\d/.test(s)) return 'phone (petunjuk, bukan format baku)';
  return null;
}

/** Gabungkan dua skema contoh (untuk item array / banyak contoh). */
function gabungSkema(a: Skema, b: Skema): Skema {
  if (JSON.stringify(a) === JSON.stringify(b)) return a;
  const tipeA = a.type as string | string[] | undefined;
  const tipeB = b.type as string | string[] | undefined;
  if (tipeA === 'object' && tipeB === 'object') {
    const propsA = (a.properties ?? {}) as Record<string, Skema>;
    const propsB = (b.properties ?? {}) as Record<string, Skema>;
    const properties: Record<string, Skema> = { ...propsA };
    for (const [k, v] of Object.entries(propsB)) {
      properties[k] = properties[k] ? gabungSkema(properties[k], v) : v;
    }
    const wajibA = new Set((a.required as string[]) ?? []);
    const required = ((b.required as string[]) ?? []).filter((k) => wajibA.has(k));
    const hasil: Skema = { type: 'object', properties };
    if (required.length) hasil.required = required;
    return hasil;
  }
  if (tipeA === 'array' && tipeB === 'array') {
    return { type: 'array', items: gabungSkema(a.items as Skema, b.items as Skema) };
  }
  if (tipeA === tipeB && typeof tipeA === 'string') {
    // tipe sama: pertahankan format hanya bila sepakat
    const hasil: Skema = { type: tipeA };
    if (a.format && a.format === b.format) hasil.format = a.format;
    return hasil;
  }
  const pasangan = new Set([tipeA, tipeB]);
  if (pasangan.has('integer') && pasangan.has('number')) return { type: 'number' };
  const tipe = [...new Set([
    ...(Array.isArray(tipeA) ? tipeA : tipeA ? [tipeA] : []),
    ...(Array.isArray(tipeB) ? tipeB : tipeB ? [tipeB] : []),
  ])];
  return { type: tipe.length === 1 ? tipe[0] : tipe };
}

function skemaDariNilai(v: NilaiJson): Skema {
  if (v === null) return { type: 'null' };
  if (Array.isArray(v)) {
    if (!v.length) return { type: 'array', items: {} };
    let items = skemaDariNilai(v[0]);
    for (const item of v.slice(1)) items = gabungSkema(items, skemaDariNilai(item));
    return { type: 'array', items };
  }
  switch (typeof v) {
    case 'object': {
      const properties: Record<string, Skema> = {};
      for (const [k, nilai] of Object.entries(v)) properties[k] = skemaDariNilai(nilai);
      return { type: 'object', properties, required: Object.keys(v) };
    }
    case 'string': {
      const format = tebakFormat(v);
      return format ? { type: 'string', format } : { type: 'string' };
    }
    case 'number':
      return { type: Number.isInteger(v) ? 'integer' : 'number' };
    case 'boolean':
      return { type: 'boolean' };
    default:
      return {};
  }
}

/**
 * JSON Schema draft 2020-12 dari satu contoh. Bila contoh berupa array
 * objek, required = kunci yang hadir di SEMUA item (yang kadang absen
 * jadi opsional) — itulah gunanya menggabungkan banyak contoh.
 */
export function skemaDariContoh(data: NilaiJson, judul = 'Skema dari contoh'): Skema {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: judul,
    ...skemaDariNilai(data),
  };
}
