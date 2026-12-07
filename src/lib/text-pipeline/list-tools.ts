// Logika murni #79: penambah prefix/suffix + penomoran per baris, dan
// konverter delimiter dengan mode quote-aware RFC 4180 yang DILABELI
// terpisah dari mode polos (konsep #79). Parser CSV di sini adalah
// parser sungguhan (kuotasi + penggandaan kutip + delimiter/newline
// di dalam field) — dilarang split(',') untuk mode quote-aware.
// Jebakan yang ditangani eksplisit: trailing newline BUKAN baris
// ekstra.
import { splitLines } from './lines-js.ts';

// --- Penomoran ---
export function toAlpha(n: number): string {
  // 1 -> a, 26 -> z, 27 -> aa (bijective base-26)
  let out = '';
  let x = n;
  while (x > 0) {
    const rem = (x - 1) % 26;
    out = String.fromCharCode(97 + rem) + out;
    x = Math.floor((x - 1) / 26);
  }
  return out || 'a';
}

const ROMAN_TABLE: Array<[number, string]> = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'],
  [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'],
  [5, 'V'], [4, 'IV'], [1, 'I'],
];

export function toRoman(n: number): string {
  if (n < 1 || n > 3999) return String(n); // di luar rentang: angka apa adanya (dilaporkan UI)
  let out = '';
  let x = n;
  for (const [value, glyph] of ROMAN_TABLE) {
    while (x >= value) {
      out += glyph;
      x -= value;
    }
  }
  return out;
}

export type NumberFormat = 'decimal' | 'alpha' | 'roman';

export function formatNumber(n: number, format: NumberFormat, pad: number): string {
  let s: string;
  if (format === 'alpha') s = toAlpha(n);
  else if (format === 'roman') s = toRoman(n);
  else s = String(n);
  if (format === 'decimal' && pad > 0) s = s.padStart(pad, '0');
  return s;
}

// --- Prefix / suffix ---
export type AffixTarget = 'all' | 'nonempty' | 'contains' | 'regex';

export interface AffixOptions {
  prefix: string;
  suffix: string;
  numbering: {
    enabled: boolean;
    format: NumberFormat;
    start: number;
    step: number;
    pad: number;
    position: 'before' | 'after'; // sebelum / sesudah prefix
    separator: string; // teks antara nomor dan isi, mis. ". "
  };
  target: AffixTarget;
  pattern: string;
}

export interface AffixResult {
  result: string;
  linesTotal: number;
  linesChanged: number;
}

export function addAffixes(text: string, opts: AffixOptions): AffixResult {
  const { lines, trailingNL } = splitLines(text);
  let counter = opts.numbering.start;
  let changed = 0;
  let regex: RegExp | null = null;
  if (opts.target === 'regex' && opts.pattern !== '') {
    try {
      regex = new RegExp(opts.pattern);
    } catch {
      regex = null; // pola tidak valid: tidak ada baris yang cocok (UI melaporkan)
    }
  }
  const out = lines.map((line) => {
    let applies = false;
    if (opts.target === 'all') applies = true;
    else if (opts.target === 'nonempty') applies = line.trim() !== '';
    else if (opts.target === 'contains') applies = opts.pattern !== '' && line.includes(opts.pattern);
    else if (opts.target === 'regex') applies = regex !== null && regex.test(line);
    if (!applies) return line;
    changed++;
    let numStr = '';
    if (opts.numbering.enabled) {
      numStr = formatNumber(counter, opts.numbering.format, opts.numbering.pad) + opts.numbering.separator;
      counter += opts.numbering.step;
    }
    const head = opts.numbering.position === 'before' ? numStr + opts.prefix : opts.prefix + numStr;
    return head + line + opts.suffix;
  });
  let result = out.join('\n');
  if (trailingNL && out.length > 0) result += '\n';
  return { result, linesTotal: lines.length, linesChanged: changed };
}

// --- Delimiter: parser/serializer RFC 4180 ---
// parseDelimited membaca teks sebagai record RFC 4180 dengan
// delimiter field `delim`: field boleh dibungkus kutip ganda, kutip
// di dalam field digandakan (""), dan delimiter/newline boleh hidup
// di dalam field terkutip. Record dipisah LF/CRLF di luar kutip.
export function parseDelimited(text: string, delim: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldStarted = false;
  let i = 0;
  const pushField = () => {
    row.push(field);
    field = '';
    fieldStarted = false;
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };
  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"' && !fieldStarted && field === '') {
      inQuotes = true;
      fieldStarted = true;
      i++;
      continue;
    }
    if (delim !== '' && text.startsWith(delim, i)) {
      pushField();
      i += delim.length;
      continue;
    }
    if (ch === '\r' && text[i + 1] === '\n') {
      pushRow();
      i += 2;
      continue;
    }
    if (ch === '\n') {
      pushRow();
      i++;
      continue;
    }
    field += ch;
    fieldStarted = true;
    i++;
  }
  // Baris terakhir: hanya bila ada isi / field yang dimulai / baris
  // yang belum tertutup — trailing newline tidak membuat record
  // kosong ekstra.
  if (fieldStarted || field !== '' || row.length > 0) pushRow();
  return rows;
}

export function serializeField(field: string, delim: string): string {
  if (field.includes('"') || (delim !== '' && field.includes(delim)) || field.includes('\n') || field.includes('\r')) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

export interface DelimiterOptions {
  from: string; // '\n' berarti per baris
  to: string;
  quoteAware: boolean;
}

export interface DelimiterResult {
  result: string;
  items: number;
}

export function convertDelimiter(text: string, opts: DelimiterOptions): DelimiterResult {
  let items: string[];
  if (opts.from === '\n') {
    items = splitLines(text).lines;
  } else if (opts.quoteAware) {
    items = parseDelimited(text, opts.from).flat();
  } else {
    items = text.split(opts.from);
    // Untuk sumber karakter, trailing delimiter menghasilkan item
    // kosong terakhir yang merupakan artefak, bukan item — selaras
    // dengan aturan trailing newline.
    if (items.length > 1 && items[items.length - 1] === '' && text.endsWith(opts.from)) items.pop();
  }
  let result: string;
  if (opts.to === '\n') {
    result = items.join('\n');
  } else if (opts.quoteAware) {
    result = items.map((f) => serializeField(f, opts.to)).join(opts.to);
  } else {
    result = items.join(opts.to);
  }
  return { result, items: items.length };
}
