// Kalkulator izin chmod #117 (konsep §2 #117): state 12 bit —
// 9 bit rwx (owner/group/other, r=4 w=2 x=1 per kelas) + setuid
// 04000, setgid 02000, sticky 01000 (F18).
//
// Aturan yang dikunci tests/permissions.test.mjs:
// - Simbolik ls-style menampilkan s/S pada posisi execute owner &
//   group dan t/T pada other — huruf KAPITAL berarti bit khusus
//   aktif TETAPI execute pasangannya mati. Menampilkan s tanpa
//   membedakan S adalah jebakan.
// - umask BUKAN pengurangan: hasil = mode dasar AND NOT umask
//   (kanonis 0666 & ~022 = 0644; 0777 & ~022 = 0755). Frasa
//   "666 - 022" dilarang di UI maupun di sini.
// - Parser simbolik hanya menerima SUBSET grammar yang didaftarkan
//   di UI (klausa who/op/perms, salin kelas u/g/o, dan X bersyarat);
//   di luar subset ditolak BERPESAN, tidak pernah ditebak
//   (Jebakan 18).

export type FileType = '-' | 'd' | 'l';

export interface ClassBits {
  r: boolean;
  w: boolean;
  x: boolean;
}

export interface ModeBits {
  setuid: boolean;
  setgid: boolean;
  sticky: boolean;
  owner: ClassBits;
  group: ClassBits;
  other: ClassBits;
}

const CLASS_KEYS = ['owner', 'group', 'other'] as const;
export type ClassKey = (typeof CLASS_KEYS)[number];

export class ChmodParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChmodParseError';
  }
}

export function bitsFromMode(mode: number): ModeBits {
  const cls = (shift: number): ClassBits => ({
    r: (mode & (4 << shift)) !== 0,
    w: (mode & (2 << shift)) !== 0,
    x: (mode & (1 << shift)) !== 0,
  });
  return {
    setuid: (mode & 0o4000) !== 0,
    setgid: (mode & 0o2000) !== 0,
    sticky: (mode & 0o1000) !== 0,
    owner: cls(6),
    group: cls(3),
    other: cls(0),
  };
}

export function modeFromBits(bits: ModeBits): number {
  const cls = (c: ClassBits) => (c.r ? 4 : 0) + (c.w ? 2 : 0) + (c.x ? 1 : 0);
  return (
    (bits.setuid ? 0o4000 : 0) +
    (bits.setgid ? 0o2000 : 0) +
    (bits.sticky ? 0o1000 : 0) +
    (cls(bits.owner) << 6) +
    (cls(bits.group) << 3) +
    cls(bits.other)
  );
}

/** Oktal 4 digit ("4755"); selalu 4 digit agar bit khusus terlihat. */
export function toOctal4(mode: number): string {
  return (mode & 0o7777).toString(8).padStart(4, '0');
}

/** Oktal 3 digit — hanya bit rwx ("755"). */
export function toOctal3(mode: number): string {
  return (mode & 0o777).toString(8).padStart(3, '0');
}

function execChar(x: boolean, special: boolean, on: string, off: string): string {
  if (special) return x ? on : off;
  return x ? 'x' : '-';
}

function classString(c: ClassBits, special: boolean, on: string, off: string): string {
  return `${c.r ? 'r' : '-'}${c.w ? 'w' : '-'}${execChar(c.x, special, on, off)}`;
}

/**
 * String simbolik 9 karakter gaya ls (tanpa karakter tipe):
 * posisi execute owner/group membawa s/S (setuid/setgid), posisi
 * execute other membawa t/T (sticky).
 */
export function toSymbolic(mode: number): string {
  const b = bitsFromMode(mode);
  return (
    classString(b.owner, b.setuid, 's', 'S') +
    classString(b.group, b.setgid, 's', 'S') +
    classString(b.other, b.sticky, 't', 'T')
  );
}

/** String `ls -l` 10 karakter: karakter tipe + simbolik. */
export function toLsString(mode: number, type: FileType): string {
  return type + toSymbolic(mode);
}

/**
 * Parse oktal yang diketik pengguna: 3 atau 4 digit, tiap digit
 * 0-7. Digit 8/9, panjang lain, dan karakter non-oktal ditolak
 * berpesan.
 */
export function parseOctal(raw: string): number {
  const s = raw.trim();
  if (!/^[0-9]+$/.test(s)) {
    throw new ChmodParseError(
      `“${raw}” bukan mode oktal — mode oktal hanya berisi digit 0–7 (3 atau 4 digit, mis. 755 atau 4755).`,
    );
  }
  if (/[89]/.test(s)) {
    throw new ChmodParseError(
      `Digit 8/9 pada “${s}” tidak sah dalam oktal — setiap digit mode hanya boleh 0–7 (r=4, w=2, x=1 per kelas).`,
    );
  }
  if (s.length !== 3 && s.length !== 4) {
    throw new ChmodParseError(
      `Mode oktal harus 3 digit (755) atau 4 digit dengan bit khusus (4755) — “${s}” berdigit ${s.length}.`,
    );
  }
  return parseInt(s, 8);
}

/**
 * Parse string simbolik 9 karakter (atau 10 dengan karakter tipe
 * -/d/l di depan) kembali menjadi mode. s/S dan t/T dibaca sebagai
 * bit khusus (+ execute untuk huruf kecil).
 */
export function parseSymbolicString(raw: string): { mode: number; type: FileType | null } {
  let s = raw.trim();
  let type: FileType | null = null;
  if (s.length === 10 && (s[0] === '-' || s[0] === 'd' || s[0] === 'l')) {
    type = s[0] as FileType;
    s = s.slice(1);
  }
  if (s.length !== 9) {
    throw new ChmodParseError(
      'String simbolik harus 9 karakter (mis. rwxr-xr-x) atau 10 dengan tipe di depan (mis. drwxr-xr-x).',
    );
  }
  const bits: ModeBits = {
    setuid: false, setgid: false, sticky: false,
    owner: { r: false, w: false, x: false },
    group: { r: false, w: false, x: false },
    other: { r: false, w: false, x: false },
  };
  const classes: Array<[ClassKey, 's' | 't' | null]> = [
    ['owner', 's'],
    ['group', 's'],
    ['other', 't'],
  ];
  for (let i = 0; i < 3; i++) {
    const [key, specialChar] = classes[i];
    const c = s.slice(i * 3, i * 3 + 3);
    const target = bits[key];
    if (c[0] !== 'r' && c[0] !== '-') throw new ChmodParseError(`Posisi baca (r) kelas ${key} harus 'r' atau '-', bukan '${c[0]}'.`);
    if (c[1] !== 'w' && c[1] !== '-') throw new ChmodParseError(`Posisi tulis (w) kelas ${key} harus 'w' atau '-', bukan '${c[1]}'.`);
    target.r = c[0] === 'r';
    target.w = c[1] === 'w';
    const e = c[2];
    if (e === 'x') target.x = true;
    else if (e === '-') target.x = false;
    else if (e === specialChar) {
      target.x = true;
      if (key === 'owner') bits.setuid = true;
      else if (key === 'group') bits.setgid = true;
      else bits.sticky = true;
    } else if (e === specialChar.toUpperCase()) {
      target.x = false;
      if (key === 'owner') bits.setuid = true;
      else if (key === 'group') bits.setgid = true;
      else bits.sticky = true;
    } else {
      throw new ChmodParseError(
        `Posisi eksekusi kelas ${key} harus 'x', '-', atau '${specialChar}/${specialChar.toUpperCase()}' (bit khusus), bukan '${e}'.`,
      );
    }
  }
  return { mode: modeFromBits(bits), type };
}

/** Subset grammar simbolik yang DIDUKUNG — didaftarkan juga di UI. */
const SYMBOLIC_SUBSET_DESCRIPTION =
  'klausa dipisah koma; who = u, g, o, a, atau kosong (= a); operator +, -, =; ' +
  'izin r, w, x, X (eksekusi bersyarat), s (setuid/setgid), t (sticky); ' +
  'dan salin kelas tunggal (mis. g=u)';

const WHO_MAP: Record<string, ClassKey[]> = {
  u: ['owner'],
  g: ['group'],
  o: ['other'],
  a: ['owner', 'group', 'other'],
};

/**
 * Terapkan ekspresi simbolik (subset terdaftar) ke mode dasar.
 * `X` dievaluasi terhadap mode dasar + tipe: berkas hanya mendapat
 * x bila direktori ATAU ada bit execute yang sudah menyala.
 * Di luar subset -> ChmodParseError berpesan.
 */
export function applySymbolic(baseMode: number, expr: string, type: FileType = '-'): number {
  const s = expr.trim();
  if (!s) throw new ChmodParseError('Ekspresi simbolik kosong.');
  let mode = baseMode & 0o7777;
  const anyExec = (mode & 0o111) !== 0;
  const xApplies = type === 'd' || anyExec;
  for (const rawClause of s.split(',')) {
    const clause = rawClause.trim();
    const m = /^([ugoa]*)([+\-=])(.*)$/.exec(clause);
    if (!m) {
      throw new ChmodParseError(
        `Klausa “${clause}” tidak mengikuti bentuk who+operator+izin. Subset yang didukung: ${SYMBOLIC_SUBSET_DESCRIPTION}.`,
      );
    }
    const [, whoRaw, op, perms] = m;
    const targets: ClassKey[] = [];
    for (const ch of whoRaw || 'a') {
      for (const k of WHO_MAP[ch]) if (!targets.includes(k)) targets.push(k);
    }
    // Salin kelas: perms tepat satu huruf u/g/o.
    if (/^[ugo]$/.test(perms)) {
      if (op === '+') {
        throw new ChmodParseError('Salin kelas (mis. g=u) hanya sah dengan operator =.');
      }
      const srcKey = WHO_MAP[perms][0];
      const srcBits = bitsFromMode(mode)[srcKey];
      const bits = bitsFromMode(mode);
      // Salin kelas menyalin triplet rwx saja; bit khusus tidak ikut
      // tersalin (perilaku GNU chmod untuk bentuk salin simbolik).
      for (const k of targets) bits[k] = { ...srcBits };
      mode = modeFromBits(bits);
      continue;
    }
    if (!/^[rwxXst]*$/.test(perms) || (perms.length === 0 && op !== '=')) {
      throw new ChmodParseError(
        `Izin “${perms}” di luar subset. Subset yang didukung: ${SYMBOLIC_SUBSET_DESCRIPTION}.`,
      );
    }
    const bits = bitsFromMode(mode);
    const applyTo = (key: ClassKey) => {
      const c = { ...bits[key] };
      const set = (field: 'r' | 'w' | 'x', on: boolean) => {
        if (op === '+') c[field] = true;
        else if (op === '-') c[field] = false;
        else c[field] = on;
      };
      if (perms.includes('r')) set('r', true); else if (op === '=') c.r = false;
      if (perms.includes('w')) set('w', true); else if (op === '=') c.w = false;
      if (perms.includes('x') || perms.includes('X')) {
        const want = perms.includes('x') || xApplies;
        if (op === '=') c.x = want;
        else if (op === '+') { if (want) c.x = true; }
        else c.x = false;
      } else if (op === '=') c.x = false;
      bits[key] = c;
      if (perms.includes('s')) {
        const on = op !== '-';
        if (key === 'owner') bits.setuid = on;
        if (key === 'group') bits.setgid = on;
        // 's' pada other tidak bermakna di GNU chmod untuk mode ini; diabaikan per kelas.
      }
      if (op === '=' && !perms.includes('s')) {
        if (key === 'owner') bits.setuid = false;
        if (key === 'group') bits.setgid = false;
      }
    };
    for (const k of targets) applyTo(k);
    if (perms.includes('t')) bits.sticky = op !== '-';
    if (op === '=' && targets.includes('other') && !perms.includes('t')) bits.sticky = false;
    mode = modeFromBits(bits);
  }
  return mode & 0o7777;
}

/** Hasil umask: mode dasar AND NOT umask — BUKAN pengurangan. */
export function applyUmask(baseMode: number, umask: number): number {
  return (baseMode & ~umask) & 0o777;
}

/**
 * Perintah chmod simbolik ekuivalen untuk sebuah mode, bentuk
 * per-kelas `who=perms` (s ditempel pada kelas u/g, t pada o) —
 * bentuk yang diterima GNU chmod dan dapat diverifikasi terhadap
 * applySymbolic di modul ini.
 */
export function toSymbolicCommand(mode: number): string {
  const b = bitsFromMode(mode);
  const perms = (c: ClassBits, extra: string) =>
    `${c.r ? 'r' : ''}${c.w ? 'w' : ''}${c.x ? 'x' : ''}${extra}` || '';
  const parts = [
    `u=${perms(b.owner, b.setuid ? 's' : '')}`,
    `g=${perms(b.group, b.setgid ? 's' : '')}`,
    `o=${perms(b.other, b.sticky ? 't' : '')}`,
  ];
  return `chmod ${parts.join(',')}`;
}

/** Perintah chmod oktal (4 digit bila ada bit khusus, selain itu 3 digit). */
export function toOctalCommand(mode: number): string {
  return `chmod ${mode & 0o7000 ? toOctal4(mode) : toOctal3(mode)}`;
}
