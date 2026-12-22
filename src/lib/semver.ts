// Semver Calculator (Wave C1) — parse/compare/range/increment versi
// semantik 2.0.0 + rentang gaya npm (^ ~ >= <= x-range hyphen ||),
// ditulis sendiri murni (tanpa dependensi baru). Penjelasan rentang
// dalam Bahasa Indonesia.

export interface Versi {
  major: number;
  minor: number;
  patch: number;
  prerelease: (string | number)[];
  build: string;
  asli: string;
}

const RE_SEMVER = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

/** Parse versi ketat; null bila tidak valid. Awalan v diterima. */
export function parseVersi(teks: string): Versi | null {
  const m = RE_SEMVER.exec(teks.trim());
  if (!m) return null;
  return {
    major: Number(m[1]), minor: Number(m[2]), patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : [],
    build: m[5] ?? '',
    asli: teks.trim(),
  };
}

export function formatVersi(v: Versi): string {
  const pre = v.prerelease.length ? `-${v.prerelease.join('.')}` : '';
  const build = v.build ? `+${v.build}` : '';
  return `${v.major}.${v.minor}.${v.patch}${pre}${build}`;
}

/** Bandingkan presedensi semver §11 (build diabaikan). -1/0/1. */
export function bandingkan(a: Versi, b: Versi): number {
  for (const k of ['major', 'minor', 'patch'] as const) {
    if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
  }
  if (!a.prerelease.length && !b.prerelease.length) return 0;
  if (!a.prerelease.length) return 1; // rilis > prerelease
  if (!b.prerelease.length) return -1;
  const n = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < n; i++) {
    const x = a.prerelease[i];
    const y = b.prerelease[i];
    if (x === undefined) return -1; // lebih pendek < lebih panjang
    if (y === undefined) return 1;
    if (x === y) continue;
    if (typeof x === 'number' && typeof y === 'number') return x < y ? -1 : 1;
    if (typeof x === 'number') return -1; // numerik < alfanumerik
    if (typeof y === 'number') return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

export type JenisNaik = 'major' | 'minor' | 'patch' | 'premajor' | 'preminor' | 'prepatch' | 'prerelease';

/** Naikkan versi ala npm semver.inc. */
export function naikkan(v: Versi, jenis: JenisNaik, labelPre = 'alpha'): string {
  const buat = (major: number, minor: number, patch: number, pre: (string | number)[] = []): string =>
    formatVersi({ major, minor, patch, prerelease: pre, build: '', asli: '' });
  switch (jenis) {
    case 'major': return buat(v.major + 1, 0, 0);
    case 'minor': return buat(v.major, v.minor + 1, 0);
    case 'patch': return v.prerelease.length ? buat(v.major, v.minor, v.patch) : buat(v.major, v.minor, v.patch + 1);
    case 'premajor': return buat(v.major + 1, 0, 0, [labelPre, 0]);
    case 'preminor': return buat(v.major, v.minor + 1, 0, [labelPre, 0]);
    case 'prepatch': return buat(v.major, v.minor, v.patch + 1, [labelPre, 0]);
    case 'prerelease': {
      if (!v.prerelease.length) return buat(v.major, v.minor, v.patch + 1, [labelPre, 0]);
      const pre = [...v.prerelease];
      const idxAngka = pre.map((p, i) => (typeof p === 'number' ? i : -1)).filter((i) => i >= 0).pop();
      if (idxAngka === undefined) pre.push(0);
      else pre[idxAngka] = (pre[idxAngka] as number) + 1;
      return buat(v.major, v.minor, v.patch, pre);
    }
  }
}

// --- Rentang gaya npm -------------------------------------------------------

interface Pembanding {
  op: '>=' | '<=' | '>' | '<' | '=';
  versi: Versi;
}

const buatVersi = (major: number, minor: number, patch: number, pre: (string | number)[] = []): Versi =>
  ({ major, minor, patch, prerelease: pre, build: '', asli: '' });

/** Urai satu token rentang (^1.2.3, ~1.2, 1.2.x, >=1.0.0, 1.2.3 …) jadi pembanding AND. */
function uraiToken(token: string): Pembanding[] | null {
  const t = token.trim();
  if (!t || t === '*' || /^x$/i.test(t)) return [];
  const m = /^(\^|~|>=|<=|>|<|=)?\s*v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9a-zA-Z-.]+))?(?:\+[0-9a-zA-Z-.]+)?$/.exec(t);
  if (!m) return null;
  const op = m[1] ?? '';
  const bagian = [m[2], m[3], m[4]].map((p) =>
    p === undefined || /^[xX*]$/.test(p) ? null : Number(p));
  const [M, mn, p] = bagian;
  if (M === null) return [];
  const pre = m[5] ? m[5].split('.').map((x) => (/^\d+$/.test(x) ? Number(x) : x)) : [];
  const bawah = buatVersi(M, mn ?? 0, p ?? 0, pre);

  if (op === '^') {
    // ^ : tidak mengubah komponen bukan-nol paling kiri
    let atas: Versi;
    if (M > 0 || mn === null) atas = buatVersi(M + 1, 0, 0);
    else if (mn > 0 || p === null) atas = buatVersi(0, mn + 1, 0);
    else atas = buatVersi(0, 0, p + 1);
    return [{ op: '>=', versi: bawah }, { op: '<', versi: atas }];
  }
  if (op === '~') {
    const atas = mn === null ? buatVersi(M + 1, 0, 0) : buatVersi(M, mn + 1, 0);
    return [{ op: '>=', versi: bawah }, { op: '<', versi: atas }];
  }
  if (op === '' || op === '=') {
    if (mn === null) return [{ op: '>=', versi: bawah }, { op: '<', versi: buatVersi(M + 1, 0, 0) }];
    if (p === null) return [{ op: '>=', versi: bawah }, { op: '<', versi: buatVersi(M, mn + 1, 0) }];
    return [{ op: '=', versi: bawah }];
  }
  // >= <= > < dengan bagian hilang = diisi 0 (npm: >1.2 := >=1.3.0, <1.2 := <1.2.0)
  if (op === '>' && p === null) {
    return [{ op: '>=', versi: mn === null ? buatVersi(M + 1, 0, 0) : buatVersi(M, mn + 1, 0) }];
  }
  if (op === '<=' && p === null) {
    return [{ op: '<', versi: mn === null ? buatVersi(M + 1, 0, 0) : buatVersi(M, mn + 1, 0) }];
  }
  return [{ op: op as Pembanding['op'], versi: bawah }];
}

/** Urai rentang penuh: alternatif || dari rangkaian AND / hyphen. null bila rusak. */
export function uraiRentang(rentang: string): Pembanding[][] | null {
  const hasil: Pembanding[][] = [];
  for (const alternatif of rentang.split('||')) {
    const alt = alternatif.trim();
    if (!alt) { hasil.push([]); continue; }
    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(alt);
    if (hyphen) {
      const a = uraiToken(`>=${hyphen[1]}`);
      // batas atas hyphen parsial: 1.2 - 2.3 := >=1.2.0 <2.4.0
      const atasParsial = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9a-zA-Z-.]+))?$/.exec(hyphen[2]);
      if (!a || !atasParsial) return null;
      const [, M, mn, p, pre] = atasParsial;
      let atas: Pembanding;
      if (p !== undefined) {
        atas = { op: '<=', versi: buatVersi(Number(M), Number(mn), Number(p),
          pre ? pre.split('.').map((x) => (/^\d+$/.test(x) ? Number(x) : x)) : []) };
      } else if (mn !== undefined) atas = { op: '<', versi: buatVersi(Number(M), Number(mn) + 1, 0) };
      else atas = { op: '<', versi: buatVersi(Number(M) + 1, 0, 0) };
      hasil.push([...a, atas]);
      continue;
    }
    const pembanding: Pembanding[] = [];
    for (const token of alt.split(/\s+/)) {
      const urai = uraiToken(token);
      if (urai === null) return null;
      pembanding.push(...urai);
    }
    hasil.push(pembanding);
  }
  return hasil;
}

function lolosPembanding(v: Versi, p: Pembanding): boolean {
  const c = bandingkan(v, p.versi);
  switch (p.op) {
    case '>=': return c >= 0;
    case '<=': return c <= 0;
    case '>': return c > 0;
    case '<': return c < 0;
    case '=': return c === 0;
  }
}

/**
 * Apakah versi memenuhi rentang (semantik npm): versi prerelease hanya
 * lolos bila ada pembanding dalam rangkaian yang sama dengan
 * [major,minor,patch] sama dan ikut membawa prerelease.
 */
export function memenuhi(v: Versi, rentang: string): boolean | null {
  const alternatif = uraiRentang(rentang);
  if (alternatif === null) return null;
  return alternatif.some((pembanding) => {
    if (!pembanding.every((p) => lolosPembanding(v, p))) return false;
    if (v.prerelease.length && pembanding.length) {
      return pembanding.some((p) =>
        p.versi.prerelease.length &&
        p.versi.major === v.major && p.versi.minor === v.minor && p.versi.patch === v.patch);
    }
    return true;
  });
}

/** Penjelasan rentang untuk manusia (bukan parser); locale en = Inggris. */
export function jelaskanRentang(rentang: string, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  const alternatif = uraiRentang(rentang);
  if (alternatif === null) return en ? 'The range cannot be read — check how it is written.' : 'Rentang tidak bisa dibaca — periksa penulisannya.';
  const kataOp: Record<Pembanding['op'], string> = en
    ? { '>=': 'at least', '<=': 'at most', '>': 'above', '<': 'below', '=': 'exactly' }
    : { '>=': 'minimal', '<=': 'maksimal', '>': 'di atas', '<': 'di bawah', '=': 'persis' };
  const bagian = alternatif.map((pembanding) => {
    if (!pembanding.length) return en ? 'any version' : 'versi apa pun';
    return pembanding.map((p) => `${kataOp[p.op]} ${formatVersi(p.versi)}`).join(en ? ' and ' : ' dan ');
  });
  let teks = bagian.join(en ? ', or ' : ', atau ') + '.';
  if (rentang.includes('^')) {
    teks += en ? ' The ^ sign means updates that do not break compatibility under semver.' : ' Tanda ^ berarti pembaruan yang tidak mematahkan kompatibilitas menurut semver.';
  }
  if (rentang.includes('~')) {
    teks += en ? ' The ~ sign means only the patch level may increase.' : ' Tanda ~ berarti hanya level patch yang boleh naik.';
  }
  return teks.charAt(0).toUpperCase() + teks.slice(1);
}

/** Urutkan daftar versi (yang rusak dikumpulkan terpisah). */
export function urutkanVersi(daftar: string[]): { urut: string[]; rusak: string[] } {
  const valid: Versi[] = [];
  const rusak: string[] = [];
  for (const d of daftar) {
    const t = d.trim();
    if (!t) continue;
    const v = parseVersi(t);
    if (v) valid.push(v);
    else rusak.push(t);
  }
  valid.sort(bandingkan);
  return { urut: valid.map(formatVersi), rusak };
}
