// Inti Romawi #133 (MAT-4, konsep §2 #133, F19). Algoritme greedy atas
// 13 pasangan. Validasi KETAT BERALASAN adalah fitur pedagogis utama:
// setiap penolakan menyebut aturan yang dilanggar dan — bila nilai yang
// mungkin dimaksud tidak ambigu — menyarankan bentuk bakunya.
//
// Rentang standar 1–3999. Vinculum (overline ×1000) adalah EKSTENSI
// skolastik/modern, BUKAN bentuk standar (Jebakan 8): fungsi terpisah,
// rentang hingga 3.999.999, representasi U+0305 combining overline,
// input kurung (IV) diterima di jalur ekstensi saja. Nol tidak memiliki
// angka Romawi — itu FAKTA yang dijawab tool, bukan string kosong.

const ROMAN_PAIRS: [number, string][] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'],
  [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'],
  [5, 'V'], [4, 'IV'], [1, 'I'],
];

const VALUES: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
const SUBTRACTIVE: Record<string, [string, string]> = {
  IV: ['I', 'V'], IX: ['I', 'X'], XL: ['X', 'L'],
  XC: ['X', 'C'], CD: ['C', 'D'], CM: ['C', 'M'],
};
/** Huruf yang boleh mengurangi target tertentu — dan hanya target itu. */
const SUBTRACTOR_TARGETS: Record<string, string> = { I: 'V atau X', X: 'L atau C', C: 'D atau M' };
export const OVERLINE = '\u0305'; // U+0305 combining overline

export interface RomanGroup { symbol: string; value: number }

/** Angka → Romawi kanonik (1–3999) + rincian kelompok penjumlahan. */
export function toRoman(n: number): { roman: string; groups: RomanGroup[] } | null {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return null;
  const groups: RomanGroup[] = [];
  let rest = n;
  for (const [value, symbol] of ROMAN_PAIRS) {
    while (rest >= value) { groups.push({ symbol, value }); rest -= value; }
  }
  return { roman: groups.map((g) => g.symbol).join(''), groups };
}

/**
 * Ekstensi vinculum (1–3.999.999): bagian ribuan digambar dengan
 * overline per huruf (U+0305). `plain` adalah bentuk teks polos tanpa
 * overline untuk konteks yang tidak merender combining char.
 */
export function toRomanVinculum(n: number): { text: string; high: RomanGroup[]; low: RomanGroup[] } | null {
  if (!Number.isInteger(n) || n < 1 || n > 3_999_999) return null;
  const high = Math.floor(n / 1000);
  const low = n % 1000;
  const highGroups = high > 0 ? toRoman(high)!.groups : [];
  const lowGroups = low > 0 ? toRoman(low)!.groups : [];
  const text = highGroups.map((g) => [...g.symbol].map((ch) => ch + OVERLINE).join('')).join('')
    + lowGroups.map((g) => g.symbol).join('');
  return { text, high: highGroups, low: lowGroups };
}

export type RomanParse =
  | { ok: true; value: number; canonical: string }
  | { ok: false; rule: string; message: string; suggestion?: string };

/** Nilai longgar (scan tambah/kurang) — hanya untuk menyusun saran. */
function lenientValue(s: string): number {
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const v = VALUES[s[i]];
    const next = i + 1 < s.length ? VALUES[s[i + 1]] : 0;
    total += next > v ? -v : v;
  }
  return total;
}

function fail(rule: string, message: string, s: string): RomanParse {
  const v = lenientValue(s);
  const suggestion = v >= 1 && v <= 3999 ? toRoman(v)?.roman : undefined;
  return { ok: false, rule, message, ...(suggestion && suggestion !== s ? { suggestion } : {}) };
}

/**
 * Parse ketat Romawi standar. Input huruf kecil diterima dan
 * dinormalisasi ke huruf besar (dinyatakan di UI). Setiap penolakan
 * menyebut aturannya; IIII mendapat penjelasan tradisi jam.
 */
export function parseRoman(input: string): RomanParse {
  const s = input.trim().toUpperCase();
  if (!s) return { ok: false, rule: 'kosong', message: 'Masih kosong — ketik angka Romawi atau bangun dari papan huruf.' };
  const bad = [...s].find((ch) => !(ch in VALUES));
  if (bad !== undefined) {
    return { ok: false, rule: 'karakter', message: `"${bad}" bukan huruf Romawi. Huruf yang sah hanya M, D, C, L, X, V, I.` };
  }
  if (s.includes('IIII')) {
    return {
      ok: false, rule: 'iiii', suggestion: toRoman(lenientValue(s))?.roman,
      message: 'IIII bukan bentuk standar: I boleh berulang paling banyak 3 kali, dan 4 ditulis IV. IIII memang hidup sebagai tradisi pada angka 4 di banyak jam dinding — tetapi bentuk bakunya adalah IV.',
    };
  }
  // Pengulangan: V, L, D tidak pernah berulang; I, X, C, M maks 3 berurutan.
  for (const ch of ['V', 'L', 'D']) {
    if (s.split(ch).length - 1 > 1) {
      return fail('pengulangan', `${ch} tidak pernah berulang dan tidak pernah mengurangi — ${ch}${ch} bukan penulisan yang sah.`, s);
    }
  }
  const run = s.match(/([IXCM])\1{3,}/);
  if (run) {
    return fail('pengulangan', `${run[1]} berulang ${run[0].length} kali — maksimum 3 kali berurutan; nilai berikutnya ditulis dengan pasangan subtraktif.`, s);
  }
  // Kelompokkan: pasangan subtraktif atau huruf tunggal.
  interface Group { text: string; value: number; sub?: [string, string] }
  const groups: Group[] = [];
  for (let i = 0; i < s.length;) {
    const cur = s[i];
    const next = s[i + 1];
    if (next && VALUES[next] > VALUES[cur]) {
      const pair = cur + next;
      if (!(pair in SUBTRACTIVE)) {
        const fix = toRoman(lenientValue(s));
        return {
          ok: false, rule: 'subtraktif',
          message: `${pair} adalah pengurangan yang tidak sah: ${cur} hanya boleh mengurangi ${SUBTRACTOR_TARGETS[cur]}. Hanya enam pasangan subtraktif yang ada: IV, IX, XL, XC, CD, CM.`,
          ...(fix ? { suggestion: fix.roman } : {}),
        };
      }
      groups.push({ text: pair, value: VALUES[next] - VALUES[cur], sub: [cur, next] });
      i += 2;
    } else {
      // Huruf yang sama berurutan = SATU kelompok ulangan (XX = 20).
      let j = i;
      while (j < s.length && s[j] === cur) j++;
      groups.push({ text: s.slice(i, j), value: VALUES[cur] * (j - i) });
      i = j;
    }
  }
  // Urutan: nilai kelompok harus menurun tegas; konteks pasangan subtraktif.
  for (let i = 1; i < groups.length; i++) {
    const prev = groups[i - 1];
    const cur = groups[i];
    if (cur.value >= prev.value) {
      return fail('urutan', `Urutan tidak monoton menurun: ${prev.text} (${prev.value}) diikuti ${cur.text} (${cur.value}). Angka Romawi ditulis dari nilai terbesar ke terkecil.`, s);
    }
    if (prev.sub) {
      const [subCh] = prev.sub;
      if (cur.value >= VALUES[subCh]) {
        return fail('urutan', `Setelah pasangan ${prev.text}, simbol berikutnya harus bernilai lebih kecil dari ${subCh} (${VALUES[subCh]}).`, s);
      }
    }
    if (cur.sub) {
      const [, bigCh] = cur.sub;
      // VIV / DCD / LXL: pasangan subtraktif didahului simbol "lima"
      // (V/L/D) yang sama dengan targetnya — nilai yang sama ditulis
      // dua kali. (Didahului simbol pangkat-sepuluh yang sama SAH:
      // XIX, CXC, MCM.)
      if (prev.text === bigCh && 'VLD'.includes(bigCh)) {
        return fail('urutan', `${prev.text}${cur.text} menulis nilai yang sama dua kali: ${bigCh} sebagai simbol berdiri sendiri tidak boleh mendahului pasangan ${cur.text}.`, s);
      }
    }
  }
  const value = groups.reduce((acc, g) => acc + g.value, 0);
  if (value > 3999) {
    return { ok: false, rule: 'rentang', message: `${s} bernilai ${value} — di atas 3999 tidak ada bentuk standar dengan tujuh huruf polos. Gunakan mode ekstensi vinculum (berlabel ekstensi, bukan standar).` };
  }
  const canonical = toRoman(value)!.roman;
  if (canonical !== s) return fail('kanonik', `${s} tidak dalam bentuk baku.`, s);
  return { ok: true, value, canonical };
}

/**
 * Parse mode ekstensi vinculum: menerima awalan kurung `(IV)` dan/atau
 * huruf ber-overline U+0305 sebagai bagian ribuan; sisanya bagian
 * satuan standar (< 1000). Hasil tidak pernah dianggap bentuk standar.
 */
export function parseRomanVinculum(input: string): RomanParse {
  const raw = input.trim();
  if (!raw) return { ok: false, rule: 'kosong', message: 'Masih kosong.' };
  let highStr = '';
  let lowStr = '';
  const paren = raw.match(/^\(([^)]*)\)(.*)$/);
  if (paren) {
    highStr = paren[1].toUpperCase();
    lowStr = paren[2].replaceAll(OVERLINE, '').toUpperCase();
    if (lowStr.includes('(') || lowStr.includes(')')) {
      return { ok: false, rule: 'kurung', message: 'Hanya satu kelompok kurung di awal yang diterima, mis. (IV) = 4000.' };
    }
  } else if (raw.includes(OVERLINE)) {
    // Huruf ber-overline harus membentuk awalan yang utuh.
    const chars = [...raw];
    let i = 0;
    let high = '';
    let low = '';
    let seenPlain = false;
    while (i < chars.length) {
      const ch = chars[i];
      if (chars[i + 1] === OVERLINE) {
        if (seenPlain) return { ok: false, rule: 'vinculum', message: 'Huruf ber-overline harus berkelompok di awal (bagian ribuan), tidak tercampur setelah huruf polos.' };
        high += ch.toUpperCase(); i += 2;
      } else {
        seenPlain = true; low += ch.toUpperCase(); i += 1;
      }
    }
    highStr = high; lowStr = low;
  } else {
    lowStr = raw.toUpperCase();
    // Tanpa penanda vinculum: nilai standar — delegasikan, nilai ≤ 3999.
    const std = parseRoman(lowStr);
    return std.ok ? std : std;
  }
  let highVal = 0;
  if (highStr) {
    const hp = parseRoman(highStr);
    if (!hp.ok) return { ...hp, message: `Bagian ribuan (${highStr}): ${hp.message}` };
    highVal = hp.value;
  }
  let lowVal = 0;
  if (lowStr) {
    const lp = parseRoman(lowStr);
    if (!lp.ok) return lp;
    lowVal = lp.value;
    if (highVal > 0 && lowVal >= 1000) {
      return { ok: false, rule: 'vinculum', message: 'Bagian satuan setelah kelompok ribuan harus < 1000 — kelebihannya masuk ke kelompok ribuan.' };
    }
  }
  const value = highVal * 1000 + lowVal;
  if (value < 1 || value > 3_999_999) {
    return { ok: false, rule: 'rentang', message: 'Mode ekstensi vinculum mencakup 1 – 3.999.999.' };
  }
  return { ok: true, value, canonical: toRomanVinculum(value)!.text };
}

/** Fakta nol — dijawab tool sebagai fakta, bukan hasil konversi. */
export const ROMAN_ZERO_FACT =
  'Nol tidak memiliki angka Romawi: sistem ini tidak mengenal 0 (dan tidak ada negatif atau pecahan). Kata Latin abad pertengahan "nulla" kadang ditulis dalam tabel — itu trivia sejarah, bukan angka Romawi.';
