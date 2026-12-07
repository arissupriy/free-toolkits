// Mesin data #81 Unicode Inspector: dataset UCD 18.0.0 terpin
// (src/data/ucd/, dihasilkan scripts/build-ucd-data.mjs dari
// unicode.org, dijaga scripts/check-ucd-data.mjs — Delta 05-09).
//
// Go stdlib TIDAK punya nama karakter dan TIDAK punya blok (Jebakan
// 12) — semua fakta di sini datang dari dataset terpin ini, BUKAN
// dari tabel Go (17.0.0) dan BUKAN dari ICU browser. Nama algoritmik
// (CJK / Hangul / Tangut / Jurchen / Seal) TIDAK disimpan — dihitung
// runtime mengikuti Unicode Standard §3.12 (Hangul) dan pola
// "<LABEL>-<HEX>" untuk ideograf.

export interface UcdCore {
  // Entri nama terurut menurut code point awal.
  names: Array<{ lo: number; hi: number; name: string; gc: string }>;
  blocks: Array<{ lo: number; hi: number; name: string }>;
  scripts: Array<{ lo: number; hi: number; name: string }>;
}

export interface UcdDcp {
  ranges: Array<{ lo: number; hi: number }>;
}

const hexCp = (cp: number) => cp.toString(16).toUpperCase().padStart(4, '0');
const hexMin = (cp: number) => cp.toString(16).toUpperCase();

function parseRangeHead(head: string): { lo: number; hi: number } {
  const [a, b] = head.split('..');
  const lo = parseInt(a, 16);
  return { lo, hi: b ? parseInt(b, 16) : lo };
}

export function parseNamesTsv(text: string): UcdCore['names'] {
  const out: UcdCore['names'] = [];
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const [head, name, gc] = line.split('\t');
    const { lo, hi } = parseRangeHead(head);
    out.push({ lo, hi, name, gc });
  }
  return out;
}

export function parseRangesTsv(text: string): Array<{ lo: number; hi: number; name: string }> {
  const out: Array<{ lo: number; hi: number; name: string }> = [];
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const [head, name] = line.split('\t');
    const { lo, hi } = parseRangeHead(head);
    out.push({ lo, hi, name });
  }
  return out;
}

export function parseDcpTsv(text: string): UcdDcp {
  const ranges: UcdDcp['ranges'] = [];
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    ranges.push(parseRangeHead(line.trim()));
  }
  return { ranges };
}

function findRange<T extends { lo: number; hi: number }>(arr: T[], cp: number): T | null {
  let lo = 0;
  let hi = arr.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const e = arr[mid];
    if (cp < e.lo) hi = mid - 1;
    else if (cp > e.hi) lo = mid + 1;
    else return e;
  }
  return null;
}

// --- Nama algoritmik (Unicode Standard §3.12 + pola ideograf) ---
const HANGUL_L = ['G', 'GG', 'N', 'D', 'DD', 'R', 'M', 'B', 'BB', 'S', 'SS', '', 'J', 'JJ', 'C', 'K', 'T', 'P', 'H'];
const HANGUL_V = ['A', 'AE', 'YA', 'YAE', 'EO', 'E', 'YEO', 'YE', 'O', 'YO', 'U', 'YU', 'EU', 'YI', 'I'];
const HANGUL_T = ['', 'G', 'GG', 'GS', 'N', 'NJ', 'NH', 'D', 'L', 'LG', 'LM', 'LB', 'LS', 'LT', 'LP', 'LH', 'M', 'B', 'BS', 'S', 'SS', 'NG', 'J', 'C', 'K', 'T', 'P', 'H'];

export function hangulName(cp: number): string {
  const s = cp - 0xac00;
  const l = Math.floor(s / 588);
  const v = Math.floor((s % 588) / 28);
  const t = s % 28;
  return `HANGUL SYLLABLE ${HANGUL_L[l]}${HANGUL_V[v]}${HANGUL_T[t]}`;
}

export function algorithmicName(kind: string, cp: number): string {
  switch (kind) {
    case 'CJK': return `CJK UNIFIED IDEOGRAPH-${hexCp(cp)}`;
    case 'TANGUT': return `TANGUT IDEOGRAPH-${hexCp(cp)}`;
    case 'JURCHEN': return `JURCHEN CHARACTER-${hexCp(cp)}`;
    case 'SEAL': return `SEAL CHARACTER-${hexCp(cp)}`;
    case 'HANGUL': return hangulName(cp);
    default: return '';
  }
}

export interface CharInfo {
  cp: number;
  char: string;
  /** Nama resmi / algoritmik; null bila code point tidak bernama. */
  name: string | null;
  nameKind: 'tersimpan' | 'algoritmik' | 'tidak-ada';
  /** Kategori umum (GC) dari UnicodeData; 'Cn' bila tidak ditetapkan. */
  category: string;
  block: string | null;
  script: string | null;
}

export function lookupChar(core: UcdCore, cp: number): CharInfo {
  const entry = findRange(core.names, cp);
  let name: string | null = null;
  let nameKind: CharInfo['nameKind'] = 'tidak-ada';
  let category = 'Cn';
  if (entry) {
    category = entry.gc;
    if (entry.name.startsWith('@ALGO:')) {
      name = algorithmicName(entry.name.slice(6), cp);
      nameKind = 'algoritmik';
    } else if (entry.name === '@NONE') {
      name = null;
      nameKind = 'tidak-ada';
    } else if (entry.lo === entry.hi) {
      name = entry.name;
      nameKind = 'tersimpan';
    }
  }
  const block = findRange(core.blocks, cp)?.name ?? null;
  const script = findRange(core.scripts, cp)?.name ?? null;
  return { cp, char: String.fromCodePoint(cp), name, nameKind, category, block, script };
}

export function isDefaultIgnorable(dcp: UcdDcp, cp: number): boolean {
  return findRange(dcp.ranges, cp) !== null;
}

/** Pencarian karakter berdasarkan nama (substring, peka huruf tidak). */
export function searchByName(core: UcdCore, query: string, limit = 60): CharInfo[] {
  const q = query.trim().toUpperCase();
  if (q.length < 2) return [];
  const out: CharInfo[] = [];
  for (const e of core.names) {
    if (e.name.startsWith('@')) {
      // Rentang algoritmik: cocokkan label polanya sekali saja.
      const probe = algorithmicName(e.name.slice(6), e.lo);
      if (probe.includes(q)) {
        for (let cp = e.lo; cp <= e.hi && out.length < limit; cp++) out.push(lookupChar(core, cp));
      }
      continue;
    }
    if (e.name.toUpperCase().includes(q)) {
      out.push(lookupChar(core, e.lo));
      if (out.length >= limit) break;
    }
  }
  return out;
}

// --- Representasi per karakter ---
export interface CharRepresentations {
  codePoint: string; // U+XXXX
  utf8Bytes: string; // "F0 9F 98 80"
  utf16Units: string; // "D83D DE00"
  escUnicodeBrace: string; // \u{1F600}
  escU: string; // \uXXXX atau pasangan surrogate
  escX: string; // \xXX per byte UTF-8
  htmlDec: string; // &#128512;
  htmlHex: string; // &#x1F600;
  percent: string; // %F0%9F%98%80
  css: string; // \1F600<spasi>
}

export function representations(cp: number): CharRepresentations {
  const ch = String.fromCodePoint(cp);
  const utf8 = [...new TextEncoder().encode(ch)];
  const utf16: number[] = [];
  for (let i = 0; i < ch.length; i++) utf16.push(ch.charCodeAt(i));
  const hexByte = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');
  return {
    codePoint: `U+${hexCp(cp)}`,
    utf8Bytes: utf8.map(hexByte).join(' '),
    utf16Units: utf16.map((u) => u.toString(16).toUpperCase().padStart(4, '0')).join(' '),
    escUnicodeBrace: `\\u{${hexMin(cp)}}`,
    escU: utf16.map((u) => `\\u${u.toString(16).toUpperCase().padStart(4, '0')}`).join(''),
    escX: utf8.map((b) => `\\x${hexByte(b)}`).join(''),
    htmlDec: `&#${cp};`,
    htmlHex: `&#x${hexMin(cp)};`,
    percent: utf8.map((b) => `%${hexByte(b)}`).join(''),
    css: `\\${hexMin(cp)} `,
  };
}

// --- Escape seluruh string (mode escaper #81) ---
export type EscapeMode = 'unicode-brace' | 'u-escape' | 'html-dec' | 'html-hex' | 'percent' | 'css';

export function escapeString(text: string, mode: EscapeMode, asciiOnly: boolean): string {
  let out = '';
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const must = asciiOnly ? cp > 0x7e || cp < 0x20 : cp < 0x20 || cp === 0x7f;
    if (!must) {
      out += ch;
      continue;
    }
    const r = representations(cp);
    switch (mode) {
      case 'unicode-brace': out += r.escUnicodeBrace; break;
      case 'u-escape': out += r.escU; break;
      case 'html-dec': out += r.htmlDec; break;
      case 'html-hex': out += r.htmlHex; break;
      case 'percent': out += r.percent; break;
      case 'css': out += r.css; break;
    }
  }
  return out;
}

// --- Pemuatan lazy dataset (browser): ?url asset same-origin ---
let corePromise: Promise<UcdCore> | null = null;
let dcpPromise: Promise<UcdDcp> | null = null;

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`dataset UCD gagal dimuat (${res.status})`);
  return res.text();
}

export function loadUcdCore(): Promise<UcdCore> {
  corePromise ??= (async () => {
    const [namesUrl, blocksUrl, scriptsUrl] = await Promise.all([
      import('../../data/ucd/names.tsv?url'),
      import('../../data/ucd/blocks.tsv?url'),
      import('../../data/ucd/scripts.tsv?url'),
    ]);
    const [names, blocks, scripts] = await Promise.all([
      fetchText(namesUrl.default),
      fetchText(blocksUrl.default),
      fetchText(scriptsUrl.default),
    ]);
    return {
      names: parseNamesTsv(names),
      blocks: parseRangesTsv(blocks),
      scripts: parseRangesTsv(scripts),
    };
  })();
  return corePromise;
}

/** Lapisan kedua (Delta 05-09): Default_Ignorable — dimuat terpisah,
 * hanya saat panel detail membutuhkannya. */
export function loadUcdDcp(): Promise<UcdDcp> {
  dcpPromise ??= (async () => {
    const dcpUrl = await import('../../data/ucd/dcp.tsv?url');
    return parseDcpTsv(await fetchText(dcpUrl.default));
  })();
  return dcpPromise;
}
