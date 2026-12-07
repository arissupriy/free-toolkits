// Logika murni #78 Whitespace Cleaner. Definisi "spasi" mengikuti
// preset yang DITAMPILKAN daftarnya (konsep #78): ASCII atau Unicode
// White_Space — properti resmi PropList.txt yang himpunannya TEPAT
// 25 code point (terverifikasi dari PropList 18.0.0). U+180E BUKAN
// whitespace sejak Unicode 6.3 (kini Cf) — Jebakan 7: tidak pernah
// masuk daftar ini (dikunci tes). U+FEFF juga bukan White_Space;
// preset Unicode menanganinya secara EKPLISIT dan terlabel, bukan
// diam-diam. Tidak ada pembersihan yang tidak dilaporkan: setiap
// operasi mengembalikan hitungan perubahannya.
export const WHITE_SPACE_CPS: readonly number[] = [
  0x0009, 0x000a, 0x000b, 0x000c, 0x000d, 0x0020, 0x0085, 0x00a0, 0x1680,
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007,
  0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000,
];

export const WHITE_SPACE_SET: ReadonlySet<number> = new Set(WHITE_SPACE_CPS);

const ASCII_WS: ReadonlySet<number> = new Set([0x09, 0x0a, 0x0c, 0x0d, 0x20]);
const LINE_BREAKS: ReadonlySet<number> = new Set([0x0a, 0x0d, 0x2028, 0x2029]);

export type WsPreset = 'ascii' | 'unicode';

export interface CleanOptions {
  preset: WsPreset;
  trimLineEnds: boolean;
  trimLineStarts: boolean;
  collapseSpaces: boolean;
  collapseTabs: boolean; // sertakan tab dalam run yang digabungkan
  tabAction: 'keep' | 'expand' | 'spacesToTabs';
  tabStop: number; // 2 | 4 | 8
  emptyLineLimit: number | null; // null = mati; 0/1/2 = maks baris kosong beruntun
  joinLines: boolean;
  joinSeparator: string;
  stripBom: boolean;
  outputEol: 'keep' | 'lf' | 'crlf';
}

export const DEFAULT_CLEAN_OPTIONS: CleanOptions = {
  preset: 'unicode',
  trimLineEnds: true,
  trimLineStarts: false,
  collapseSpaces: false,
  collapseTabs: true,
  tabAction: 'keep',
  tabStop: 4,
  emptyLineLimit: null,
  joinLines: false,
  joinSeparator: ' ',
  stripBom: true,
  outputEol: 'keep',
};

export interface CleanOpStat {
  id: string;
  label: string;
  detail: string;
}

export interface CleanResult {
  result: string;
  charsBefore: number;
  charsAfter: number;
  linesBefore: number;
  linesAfter: number;
  ops: CleanOpStat[];
}

// Himpunan efektif per preset. Untuk preset Unicode, U+FEFF
// ditambahkan secara eksplisit (penanganan BOM/zero-width yang
// diakui di UI) — himpunan White_Space murninya tetap 25.
function effectiveSet(preset: WsPreset): ReadonlySet<number> {
  if (preset === 'ascii') return ASCII_WS;
  const s = new Set(WHITE_SPACE_CPS);
  s.add(0xfeff);
  return s;
}

function isHorizontal(cp: number, set: ReadonlySet<number>): boolean {
  return set.has(cp) && !LINE_BREAKS.has(cp);
}

function expandTabs(line: string, tabStop: number): { out: string; tabs: number } {
  let out = '';
  let col = 0;
  let tabs = 0;
  for (const ch of line) {
    if (ch === '\t') {
      const n = tabStop - (col % tabStop);
      out += ' '.repeat(n);
      col += n;
      tabs++;
    } else {
      out += ch;
      col += [...ch].length; // kolom dihitung per code point (penyederhanaan terlabel)
    }
  }
  return { out, tabs };
}

function countLines(text: string): number {
  if (text === '') return 0;
  const parts = text.split('\n');
  return text.endsWith('\n') ? parts.length - 1 : parts.length;
}

export function cleanWhitespace(raw: string, opts: CleanOptions): CleanResult {
  const ops: CleanOpStat[] = [];
  const charsBefore = [...raw].length;
  const linesBefore = countLines(raw);
  let text = raw;

  // 1) BOM di awal (deteksi prepareInput sudah melaporkannya di UI;
  //    opsi ini mengendalikannya di hasil).
  if (opts.stripBom && text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
    ops.push({ id: 'bom', label: 'BOM awal dibuang', detail: '1 karakter U+FEFF' });
  }

  // Normalisasi kerja: semua akhir baris menjadi \n untuk operasi
  // baris; outputEol memutuskan bentuk akhir. Ini langkah internal
  // yang dilaporkan sebagai op bila input memang campuran.
  const hadCrlf = text.includes('\r\n');
  const hadCrOnly = !hadCrlf && text.includes('\r');
  if (hadCrlf || hadCrOnly) {
    text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    ops.push({
      id: 'eol-normalize',
      label: 'Akhir baris diseragamkan untuk pemrosesan',
      detail: hadCrlf ? 'CRLF → LF (hasil akhir mengikuti opsi akhir baris keluaran)' : 'CR tunggal → LF',
    });
  }

  const set = effectiveSet(opts.preset);
  const trailingNL = text.endsWith('\n');
  const body = trailingNL ? text.slice(0, -1) : text;
  let lines = text === '' ? [] : body.split('\n');

  // 2) Aksi tab (per baris, sadar kolom untuk expand).
  if (opts.tabAction === 'expand') {
    let tabs = 0;
    lines = lines.map((ln) => {
      const r = expandTabs(ln, opts.tabStop);
      tabs += r.tabs;
      return r.out;
    });
    if (tabs > 0) ops.push({ id: 'tab-expand', label: 'Tab dikembangkan ke spasi', detail: `${tabs} tab · tab stop ${opts.tabStop}` });
  } else if (opts.tabAction === 'spacesToTabs') {
    let converted = 0;
    lines = lines.map((ln) => {
      const m = ln.match(/^ +/);
      if (!m) return ln;
      const groups = Math.floor(m[0].length / opts.tabStop);
      if (groups === 0) return ln;
      converted += groups;
      return '\t'.repeat(groups) + ln.slice(groups * opts.tabStop);
    });
    if (converted > 0) ops.push({ id: 'tab-contract', label: 'Spasi awal baris menjadi tab', detail: `${converted} kelompok ${opts.tabStop} spasi` });
  }

  // 3) Gabungkan run whitespace horizontal dalam baris.
  if (opts.collapseSpaces) {
    let removed = 0;
    lines = lines.map((ln) => {
      const chars = [...ln];
      let out = '';
      let i = 0;
      while (i < chars.length) {
        const cp = chars[i].codePointAt(0) ?? 0;
        const inRun = isHorizontal(cp, set) && (cp !== 0x09 || opts.collapseTabs);
        if (!inRun) {
          out += chars[i];
          i++;
          continue;
        }
        let j = i;
        while (j < chars.length) {
          const c2 = chars[j].codePointAt(0) ?? 0;
          if (!(isHorizontal(c2, set) && (c2 !== 0x09 || opts.collapseTabs))) break;
          j++;
        }
        out += ' ';
        removed += j - i - 1;
        i = j;
      }
      return out;
    });
    if (removed > 0) ops.push({ id: 'collapse', label: 'Run spasi digabungkan', detail: `${removed} karakter whitespace berlebih dibuang` });
  }

  // 4) Pangkas ujung/awal baris.
  if (opts.trimLineEnds || opts.trimLineStarts) {
    let removed = 0;
    lines = lines.map((ln) => {
      const chars = [...ln];
      let a = 0;
      let b = chars.length;
      if (opts.trimLineStarts) {
        while (a < b && isHorizontal(chars[a].codePointAt(0) ?? 0, set)) a++;
      }
      if (opts.trimLineEnds) {
        while (b > a && isHorizontal(chars[b - 1].codePointAt(0) ?? 0, set)) b--;
      }
      removed += a + (chars.length - b);
      return chars.slice(a, b).join('');
    });
    if (removed > 0) {
      ops.push({
        id: 'trim',
        label: `Pangkas ${opts.trimLineEnds && opts.trimLineStarts ? 'awal + ujung' : opts.trimLineEnds ? 'ujung' : 'awal'} baris`,
        detail: `${removed} karakter whitespace dibuang`,
      });
    }
  }

  // 5) Gabung semua baris ATAU batasi baris kosong beruntun.
  if (opts.joinLines) {
    const before = lines.length;
    text = lines.join(opts.joinSeparator);
    lines = [text];
    ops.push({ id: 'join', label: 'Semua baris digabung', detail: `${before} baris → 1 baris · pemisah ${opts.joinSeparator === '' ? '(tanpa pemisah)' : JSON.stringify(opts.joinSeparator)}` });
    text = lines[0];
    // newline akhir dipertahankan sebagai satu pemisah di ujung? Tidak:
    // gabung berarti satu baris; trailing newline input diabaikan dan
    // dilaporkan lewat hitungan baris.
    const outEol = opts.outputEol === 'crlf' ? '\r\n' : '\n';
    const result = opts.outputEol === 'keep' ? text : text.replace(/\n/g, outEol);
    return finish(result, raw, charsBefore, linesBefore, ops);
  }

  if (opts.emptyLineLimit !== null) {
    const limit = opts.emptyLineLimit;
    let removedLines = 0;
    const kept: string[] = [];
    let run = 0;
    for (const ln of lines) {
      const isEmpty = [...ln].every((ch) => isHorizontal(ch.codePointAt(0) ?? 0, set));
      if (isEmpty) {
        run++;
        if (run > limit) {
          removedLines++;
          continue;
        }
      } else {
        run = 0;
      }
      kept.push(ln);
    }
    if (removedLines > 0) {
      ops.push({ id: 'empty-limit', label: 'Baris kosong beruntun dibatasi', detail: `${removedLines} baris kosong dibuang (maks ${limit} beruntun)` });
    }
    lines = kept;
  }

  text = lines.join('\n') + (trailingNL && lines.length > 0 ? '\n' : '');
  if (opts.outputEol === 'crlf') text = text.replace(/\n/g, '\r\n');
  return finish(text, raw, charsBefore, linesBefore, ops);
}

function finish(result: string, raw: string, charsBefore: number, linesBefore: number, ops: CleanOpStat[]): CleanResult {
  void raw;
  return {
    result,
    charsBefore,
    charsAfter: [...result].length,
    linesBefore,
    linesAfter: countLines(result),
    ops,
  };
}
