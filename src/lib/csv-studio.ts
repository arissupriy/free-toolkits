// CSV Studio — logika murni (tanpa DOM): parse, profil kolom, pembersihan,
// sortir/filter, histogram, agregasi group-by, ekspor tersanitasi.
// Dipakai CsvStudioTool.astro dan diuji tests/csv-studio.test.mjs
// (Node mengimpor .ts langsung, pola yang sama dengan csv-tools.test.mjs).
//
// Batas produk tool ini: ~20 MB / 200.000 baris data dimuat penuh di
// memori halaman agar bisa diprofil & dibersihkan. File yang lebih besar
// adalah wilayah #91 csv-viewer (streaming Worker, hingga 200 MB) —
// UI wajib mengarahkan ke sana, bukan memotong data diam-diam.

import { sanitizeRow } from './csv-pipeline/sanitize.ts';

export const MAX_BYTES = 20 * 1024 * 1024;
export const MAX_ROWS = 200_000;

export type Delimiter = ',' | ';' | '\t' | '|';
export type ColumnType = 'number' | 'date' | 'bool' | 'text';

export interface CsvTable {
  headers: string[];
  rows: string[][];
}

export interface ParseResult extends CsvTable {
  delimiter: Delimiter;
  /** Total baris data di file (bisa > rows.length bila terpotong cap). */
  totalRows: number;
  /** true bila totalRows > maxRows — pemanggil wajib menolak/melabeli. */
  truncated: boolean;
}

export interface NumberOptions {
  /**
   * true (bawaan): angka gaya Indonesia — titik ribuan, koma desimal
   * ("1.234,56" → 1234.56, "12.500" → 12500).
   * false: gaya internasional — koma ribuan, titik desimal
   * ("1,234.56" → 1234.56, "12.500" → 12.5).
   */
  idFormat?: boolean;
}

const DELIMITERS: Delimiter[] = [',', ';', '\t', '|'];

/** Hitung kemunculan delimiter di luar tanda kutip pada beberapa baris pertama. */
export function detectDelimiter(text: string): Delimiter {
  const sample = text.replace(/^\uFEFF/, '').slice(0, 64 * 1024);
  let best: Delimiter = ',';
  let bestScore = -1;
  for (const d of DELIMITERS) {
    // Skor: jumlah kolom konsisten antar-baris lebih penting dari total mentah.
    const counts: number[] = [];
    let inQuotes = false;
    let count = 0;
    let lines = 0;
    for (let i = 0; i < sample.length && lines < 20; i++) {
      const ch = sample[i];
      if (ch === '"') {
        if (inQuotes && sample[i + 1] === '"') i++;
        else inQuotes = !inQuotes;
      } else if (!inQuotes && ch === d) count++;
      else if (!inQuotes && ch === '\n') {
        counts.push(count);
        count = 0;
        lines++;
      }
    }
    if (count > 0 || counts.length === 0) counts.push(count);
    const positive = counts.filter((c) => c > 0);
    if (positive.length === 0) continue;
    const mode = positive.sort((a, b) => a - b)[Math.floor(positive.length / 2)];
    const consistent = positive.filter((c) => c === mode).length;
    const score = consistent * 1000 + mode;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

/**
 * Parse CSV RFC 4180: field berkutip, kutip ganda "" sebagai escape,
 * newline di dalam kutip, CRLF/LF/CR. Baris kosong di akhir dibuang;
 * baris ragged dipadatkan/dipotong ke lebar header.
 */
export function parseCsv(
  text: string,
  opts: { delimiter?: Delimiter; hasHeader?: boolean; maxRows?: number } = {},
): ParseResult {
  const clean = text.replace(/^\uFEFF/, '');
  const delimiter = opts.delimiter ?? detectDelimiter(clean);
  const maxRows = opts.maxRows ?? MAX_ROWS;

  const all: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldQuoted = false;
  let totalDataRows = 0;
  const hasHeader = opts.hasHeader ?? true;

  const pushRow = () => {
    row.push(field);
    field = '';
    fieldQuoted = false;
    const isBlank = row.length === 1 && row[0] === '';
    if (!isBlank) {
      const isHeaderRow = hasHeader && all.length === 0 && totalDataRows === 0;
      if (!isHeaderRow) totalDataRows++;
      // Simpan header + hingga maxRows baris data; sisanya hanya dihitung
      // agar cap jujur tanpa menahan memori.
      if (all.length <= maxRows) all.push(row);
    }
    row = [];
  };

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"' && field === '' && !fieldQuoted) {
      inQuotes = true;
      fieldQuoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
      fieldQuoted = false;
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      pushRow();
    } else field += ch;
  }
  if (field !== '' || row.length > 0) pushRow();

  if (all.length === 0) {
    return { headers: [], rows: [], delimiter, totalRows: 0, truncated: false };
  }

  let headers: string[];
  let rows: string[][];
  if (hasHeader) {
    headers = all[0].map((h, i) => (h.trim() === '' ? `Kolom ${i + 1}` : h));
    rows = all.slice(1);
  } else {
    const width = Math.max(...all.map((r) => r.length));
    headers = Array.from({ length: width }, (_, i) => `Kolom ${i + 1}`);
    rows = all;
  }
  const width = headers.length;
  rows = rows.map((r) =>
    r.length === width ? r : Array.from({ length: width }, (_, i) => r[i] ?? ''),
  );
  return {
    headers,
    rows: rows.slice(0, maxRows),
    delimiter,
    totalRows: totalDataRows,
    truncated: totalDataRows > maxRows,
  };
}

// ---------- Pengenalan nilai ----------

/** Parse angka gaya ID/internasional; null bila bukan angka polos. */
export function parseNumber(raw: string, opts: NumberOptions = {}): number | null {
  const idFormat = opts.idFormat ?? true;
  let s = raw.trim().replace(/^(?:Rp|IDR)\s*/i, '').replace(/%$/, '').trim();
  if (s === '') return null;
  const sign = s.startsWith('-') ? -1 : 1;
  if (s[0] === '-' || s[0] === '+') s = s.slice(1);
  if (!/^[\d.,]+(?:[eE][+-]?\d+)?$/.test(s)) return null;

  const expMatch = s.match(/^([\d.,]+)([eE][+-]?\d+)$/);
  const mantissa = expMatch ? expMatch[1] : s;
  const exp = expMatch ? Number(expMatch[2].slice(1)) : 0;

  const thousands = idFormat ? '.' : ',';
  const decimal = idFormat ? ',' : '.';
  let normalized: string | null = null;

  if (mantissa.includes(thousands) && mantissa.includes(decimal)) {
    // Keduanya ada: pemisah terakhir adalah desimal, yang lain ribuan.
    const lastDec = mantissa.lastIndexOf(decimal);
    const lastThou = mantissa.lastIndexOf(thousands);
    if (lastDec > lastThou) {
      const int = mantissa.slice(0, lastDec).split(thousands).join('');
      const frac = mantissa.slice(lastDec + 1);
      if (/^\d+$/.test(int) && /^\d+$/.test(frac)) normalized = `${int}.${frac}`;
    } else {
      // Urutan terbalik dari gaya terpilih (mis. "1,234.56" saat mode ID):
      // tetap terima dengan gaya sebaliknya agar data campuran terbaca.
      const int = mantissa.slice(0, lastThou).split(decimal).join('');
      const frac = mantissa.slice(lastThou + 1);
      if (/^\d+$/.test(int) && /^\d+$/.test(frac)) normalized = `${int}.${frac}`;
    }
  } else if (mantissa.includes(decimal)) {
    const parts = mantissa.split(decimal);
    if (parts.length === 2 && /^\d*$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
      normalized = `${parts[0] || '0'}.${parts[1]}`;
    }
  } else if (mantissa.includes(thousands)) {
    const parts = mantissa.split(thousands);
    const isGrouped =
      parts.length > 1 &&
      /^\d{1,3}$/.test(parts[0]) &&
      parts.slice(1).every((p) => /^\d{3}$/.test(p));
    if (isGrouped) normalized = parts.join('');
    else if (!idFormat && parts.length === 2) normalized = null; // koma tunggal bukan ribuan sah
    else if (idFormat && parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
      // Titik tunggal tak-tergrup dalam mode ID (mis. "3.14" dari ekspor
      // internasional): baca sebagai desimal, jangan buang.
      normalized = `${parts[0]}.${parts[1]}`;
    }
  } else if (/^\d+$/.test(mantissa)) {
    normalized = mantissa;
  }

  if (normalized === null) return null;
  const value = sign * Number(normalized) * 10 ** exp;
  return Number.isFinite(value) ? value : null;
}

const BOOL_VALUES = new Set(['true', 'false', 'ya', 'tidak', 'yes', 'no']);
export function isBoolValue(raw: string): boolean {
  return BOOL_VALUES.has(raw.trim().toLowerCase());
}

/** Tanggal ISO (2026-12-17) atau Indonesia (17/12/2026, 17-12-2026). */
export function parseDateValue(raw: string): Date | null {
  const s = raw.trim();
  let y = 0, m = 0, d = 0;
  let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);
  if (match) { y = Number(match[1]); m = Number(match[2]); d = Number(match[3]); }
  else {
    match = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (!match) return null;
    d = Number(match[1]); m = Number(match[2]); y = Number(match[3]);
  }
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
    ? date
    : null;
}

export function isMissing(raw: string): boolean {
  const s = raw.trim();
  return s === '' || s === '-' || /^n\/?a$/i.test(s) || /^null$/i.test(s);
}

// ---------- Profil kolom ----------

export interface TopValue {
  value: string;
  count: number;
  pct: number;
}

export interface ColumnProfile {
  index: number;
  name: string;
  type: ColumnType;
  total: number;
  missing: number;
  missingPct: number;
  unique: number;
  top: TopValue[];
  numeric: { count: number; min: number; max: number; mean: number; median: number; sum: number } | null;
  dateRange: { min: string; max: string } | null;
}

export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function profileColumns(
  headers: string[],
  rows: string[][],
  opts: NumberOptions & { topN?: number } = {},
): ColumnProfile[] {
  const topN = opts.topN ?? 5;
  return headers.map((name, index) => {
    let missing = 0;
    const counts = new Map<string, number>();
    const numbers: number[] = [];
    let boolCount = 0;
    let dateCount = 0;
    let present = 0;
    let minDate: Date | null = null;
    let maxDate: Date | null = null;

    for (const row of rows) {
      const cell = row[index] ?? '';
      if (isMissing(cell)) {
        missing++;
        continue;
      }
      present++;
      const key = cell.trim();
      counts.set(key, (counts.get(key) ?? 0) + 1);
      const num = parseNumber(cell, opts);
      if (num !== null) numbers.push(num);
      if (isBoolValue(cell)) boolCount++;
      const date = parseDateValue(cell);
      if (date) {
        dateCount++;
        if (!minDate || date < minDate) minDate = date;
        if (!maxDate || date > maxDate) maxDate = date;
      }
    }

    const ratio = (n: number) => (present === 0 ? 0 : n / present);
    let type: ColumnType = 'text';
    if (present > 0 && ratio(boolCount) >= 0.9) type = 'bool';
    else if (present > 0 && ratio(numbers.length) >= 0.9) type = 'number';
    else if (present > 0 && ratio(dateCount) >= 0.9) type = 'date';

    const top = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, topN)
      .map(([value, count]) => ({
        value,
        count,
        pct: rows.length === 0 ? 0 : (count / rows.length) * 100,
      }));

    const numeric =
      type === 'number' && numbers.length > 0
        ? {
            count: numbers.length,
            min: numbers.reduce((a, b) => Math.min(a, b), Infinity),
            max: numbers.reduce((a, b) => Math.max(a, b), -Infinity),
            mean: numbers.reduce((a, b) => a + b, 0) / numbers.length,
            median: median(numbers),
            sum: numbers.reduce((a, b) => a + b, 0),
          }
        : null;

    return {
      index,
      name,
      type,
      total: rows.length,
      missing,
      missingPct: rows.length === 0 ? 0 : (missing / rows.length) * 100,
      unique: counts.size,
      top,
      numeric,
      dateRange:
        type === 'date' && minDate && maxDate
          ? { min: minDate.toISOString().slice(0, 10), max: maxDate.toISOString().slice(0, 10) }
          : null,
    };
  });
}

// ---------- Pembersihan (semua murni, mengembalikan tabel baru) ----------

export interface CleanResult extends CsvTable {
  changed: number;
}

export function trimCells(table: CsvTable): CleanResult {
  let changed = 0;
  const rows = table.rows.map((r) =>
    r.map((c) => {
      const t = c.trim().replace(/\s+/g, ' ');
      if (t !== c) changed++;
      return t;
    }),
  );
  const headers = table.headers.map((h) => {
    const t = h.trim();
    if (t !== h) changed++;
    return t;
  });
  return { headers, rows, changed };
}

export function dropEmptyRows(table: CsvTable): CleanResult {
  const rows = table.rows.filter((r) => r.some((c) => !isMissing(c)));
  return { headers: table.headers, rows, changed: table.rows.length - rows.length };
}

export function dropEmptyColumns(table: CsvTable): CleanResult {
  const keep = table.headers
    .map((_, i) => i)
    .filter((i) => table.rows.some((r) => !isMissing(r[i] ?? '')));
  return {
    headers: keep.map((i) => table.headers[i]),
    rows: table.rows.map((r) => keep.map((i) => r[i] ?? '')),
    changed: table.headers.length - keep.length,
  };
}

export function dedupeRows(table: CsvTable): CleanResult {
  const seen = new Set<string>();
  const rows = table.rows.filter((r) => {
    const key = r.join('\u0000');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { headers: table.headers, rows, changed: table.rows.length - rows.length };
}

export function fillMissingValue(table: CsvTable, value: string): CleanResult {
  let changed = 0;
  const rows = table.rows.map((r) =>
    r.map((c) => {
      if (isMissing(c)) {
        changed++;
        return value;
      }
      return c;
    }),
  );
  return { headers: table.headers, rows, changed };
}

/** Isi sel kosong kolom numerik dengan median kolomnya (format polos). */
export function fillMissingMedian(table: CsvTable, opts: NumberOptions = {}): CleanResult {
  const profiles = profileColumns(table.headers, table.rows, opts);
  const medians = profiles.map((p) => (p.type === 'number' && p.numeric ? p.numeric.median : null));
  let changed = 0;
  const rows = table.rows.map((r) =>
    r.map((c, i) => {
      if (isMissing(c) && medians[i] !== null) {
        changed++;
        return formatPlainNumber(medians[i] as number);
      }
      return c;
    }),
  );
  return { headers: table.headers, rows, changed };
}

/** Angka → string polos tanpa ribuan, desimal titik ("1234.56"). */
export function formatPlainNumber(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  const rounded = Math.round(value * 1e10) / 1e10;
  return String(rounded);
}

/**
 * Normalisasi angka format Indonesia → polos: "1.234,56" → "1234.56",
 * "Rp 12.500" → "12500". Hanya sel yang murni angka yang disentuh;
 * teks lain dibiarkan apa adanya.
 */
export function normalizeIdNumbers(table: CsvTable): CleanResult {
  let changed = 0;
  const rows = table.rows.map((r) =>
    r.map((c) => {
      if (isMissing(c)) return c;
      const num = parseNumber(c, { idFormat: true });
      if (num === null) return c;
      const plain = formatPlainNumber(num);
      if (plain !== c.trim()) changed++;
      return plain;
    }),
  );
  return { headers: table.headers, rows, changed };
}

// ---------- Sortir & filter pratinjau ----------

export function sortRows(
  rows: string[][],
  col: number,
  dir: 1 | -1,
  opts: NumberOptions = {},
): string[][] {
  return [...rows].sort((a, b) => {
    const av = a[col] ?? '';
    const bv = b[col] ?? '';
    const aMiss = isMissing(av);
    const bMiss = isMissing(bv);
    if (aMiss && bMiss) return 0;
    if (aMiss) return 1; // kosong selalu di bawah, arah apa pun
    if (bMiss) return -1;
    const an = parseNumber(av, opts);
    const bn = parseNumber(bv, opts);
    const cmp =
      an !== null && bn !== null
        ? an - bn
        : av.localeCompare(bv, 'id-ID', { numeric: true, sensitivity: 'base' });
    return cmp * dir;
  });
}

export function filterRows(rows: string[][], query: string, col: number | null = null): string[][] {
  const q = query.trim().toLowerCase();
  if (q === '') return rows;
  return rows.filter((r) =>
    col === null
      ? r.some((c) => c.toLowerCase().includes(q))
      : (r[col] ?? '').toLowerCase().includes(q),
  );
}

// ---------- Grafik: histogram, kategori, agregasi ----------

export interface HistogramBin {
  from: number;
  to: number;
  count: number;
}

export function histogram(values: number[], binCount = 10): HistogramBin[] {
  const clean = values.filter((v) => Number.isFinite(v));
  if (clean.length === 0) return [];
  const min = clean.reduce((a, b) => Math.min(a, b), Infinity);
  const max = clean.reduce((a, b) => Math.max(a, b), -Infinity);
  if (min === max) return [{ from: min, to: max, count: clean.length }];
  const bins = Math.max(1, Math.min(binCount, clean.length));
  const width = (max - min) / bins;
  const out: HistogramBin[] = Array.from({ length: bins }, (_, i) => ({
    from: min + i * width,
    to: min + (i + 1) * width,
    count: 0,
  }));
  for (const v of clean) {
    const idx = Math.min(bins - 1, Math.floor((v - min) / width));
    out[idx].count++;
  }
  return out;
}

export function numericValues(rows: string[][], col: number, opts: NumberOptions = {}): number[] {
  const out: number[] = [];
  for (const r of rows) {
    const n = parseNumber(r[col] ?? '', opts);
    if (n !== null) out.push(n);
  }
  return out;
}

export type AggregateOp = 'sum' | 'avg' | 'count' | 'min' | 'max';

export const AGGREGATE_OPS: AggregateOp[] = ['count', 'sum', 'avg', 'min', 'max'];

export interface AggregateRow {
  key: string;
  value: number;
  count: number;
}

/** Group-by satu kolom kategori, agregasi kolom numerik (atau hitung baris). */
export function groupAggregate(
  rows: string[][],
  groupCol: number,
  valueCol: number | null,
  op: AggregateOp,
  opts: NumberOptions = {},
): AggregateRow[] {
  const groups = new Map<string, { sum: number; count: number; rows: number; min: number; max: number }>();
  for (const r of rows) {
    const key = (r[groupCol] ?? '').trim() || '(kosong)';
    const g = groups.get(key) ?? { sum: 0, count: 0, rows: 0, min: Infinity, max: -Infinity };
    g.rows++;
    if (valueCol !== null) {
      const n = parseNumber(r[valueCol] ?? '', opts);
      if (n !== null) {
        g.sum += n;
        g.count++;
        g.min = Math.min(g.min, n);
        g.max = Math.max(g.max, n);
      }
    }
    groups.set(key, g);
  }
  return [...groups.entries()]
    .map(([key, g]) => ({
      key,
      count: g.rows,
      value: op === 'count' ? g.rows
        : op === 'avg' ? (g.count ? g.sum / g.count : 0)
        : op === 'min' ? (g.count ? g.min : 0)
        : op === 'max' ? (g.count ? g.max : 0)
        : g.sum,
    }))
    .sort((a, b) => b.value - a.value || a.key.localeCompare(b.key));
}

// ---------- Ekspor & ringkasan ----------

function escapeField(cell: string, delimiter: Delimiter): string {
  return cell.includes(delimiter) || cell.includes('"') || /[\r\n]/.test(cell)
    ? `"${cell.replace(/"/g, '""')}"`
    : cell;
}

/**
 * Serialisasi CSV RFC 4180 (CRLF) dengan sanitasi formula-injection
 * lapisan situs (sanitize.ts): sel berawalan = + - @ (termasuk
 * full-width & tersembunyi di balik spasi) diberi awalan ', angka
 * sah tidak dirusak.
 */
export function toCsv(table: CsvTable, delimiter: Delimiter = ','): string {
  const lines = [table.headers, ...table.rows].map((r) =>
    sanitizeRow(r).map((c) => escapeField(c, delimiter)).join(delimiter),
  );
  return lines.join('\r\n') + '\r\n';
}

const TYPE_LABELS: Record<ColumnType, string> = {
  number: 'angka',
  date: 'tanggal',
  bool: 'ya/tidak',
  text: 'teks',
};
const TYPE_LABELS_EN: Record<ColumnType, string> = {
  number: 'number',
  date: 'date',
  bool: 'yes/no',
  text: 'text',
};

export function summarize(
  table: CsvTable, profiles: ColumnProfile[], locale: 'id' | 'en' = 'id',
): string {
  const en = locale === 'en';
  const numLocale = en ? 'en-US' : 'id-ID';
  const labels = en ? TYPE_LABELS_EN : TYPE_LABELS;
  const lines = [
    en
      ? `CSV summary — ${table.rows.length.toLocaleString(numLocale)} rows × ${table.headers.length} columns`
      : `Ringkasan CSV — ${table.rows.length.toLocaleString(numLocale)} baris × ${table.headers.length} kolom`,
    '',
  ];
  for (const p of profiles) {
    const pct = en ? p.missingPct.toFixed(1) : p.missingPct.toFixed(1).replace('.', ',');
    let line = en
      ? `• ${p.name} (${labels[p.type]}): ${p.unique.toLocaleString(numLocale)} unique, ${pct}% empty`
      : `• ${p.name} (${labels[p.type]}): ${p.unique.toLocaleString(numLocale)} unik, ${pct}% kosong`;
    if (p.numeric) {
      line += en
        ? `, min ${formatPlainNumber(p.numeric.min)}, max ${formatPlainNumber(p.numeric.max)}, average ${formatPlainNumber(Math.round(p.numeric.mean * 100) / 100)}, median ${formatPlainNumber(p.numeric.median)}`
        : `, min ${formatPlainNumber(p.numeric.min)}, maks ${formatPlainNumber(p.numeric.max)}, rata-rata ${formatPlainNumber(Math.round(p.numeric.mean * 100) / 100)}, median ${formatPlainNumber(p.numeric.median)}`;
    }
    if (p.dateRange) line += en ? `, ${p.dateRange.min} to ${p.dateRange.max}` : `, ${p.dateRange.min} s.d. ${p.dateRange.max}`;
    if (p.top.length > 0 && p.type !== 'number') {
      line += en
        ? `, top: ${p.top.slice(0, 3).map((t) => `${t.value} (${t.count}×)`).join(', ')}`
        : `, teratas: ${p.top.slice(0, 3).map((t) => `${t.value} (${t.count}×)`).join(', ')}`;
    }
    lines.push(line);
  }
  return lines.join('\n');
}

// ---------- Kolom: split / merge / find-replace / rename (Wave F) ----------

/** Pecah satu kolom menjadi beberapa kolom pada pemisah teks. */
export function splitColumn(
  table: CsvTable, col: number, separator: string,
): CleanResult {
  if (!separator || col < 0 || col >= table.headers.length) {
    return { ...table, changed: 0 };
  }
  const parts = table.rows.map((r) => (r[col] ?? '').split(separator));
  const lebar = Math.max(1, ...parts.map((x) => x.length));
  if (lebar < 2) return { ...table, changed: 0 };
  const nama = table.headers[col];
  const headers = [
    ...table.headers.slice(0, col),
    ...Array.from({ length: lebar }, (_, i) => `${nama} ${i + 1}`),
    ...table.headers.slice(col + 1),
  ];
  const rows = table.rows.map((r, ri) => [
    ...r.slice(0, col),
    ...Array.from({ length: lebar }, (_, i) => parts[ri][i] ?? ''),
    ...r.slice(col + 1),
  ]);
  return { headers, rows, changed: rows.length };
}

/** Gabung dua kolom menjadi satu dengan pemisah; kolom kedua hilang. */
export function mergeColumns(
  table: CsvTable, colA: number, colB: number, separator = ' ',
  newName?: string,
): CleanResult {
  if (colA === colB || colA < 0 || colB < 0
    || colA >= table.headers.length || colB >= table.headers.length) {
    return { ...table, changed: 0 };
  }
  const headers = table.headers
    .map((h, i) => (i === colA ? (newName?.trim() || `${table.headers[colA]} ${table.headers[colB]}`) : h))
    .filter((_, i) => i !== colB);
  const rows = table.rows.map((r) => r
    .map((c, i) => (i === colA
      ? [r[colA] ?? '', r[colB] ?? ''].filter((x) => x !== '').join(separator)
      : c))
    .filter((_, i) => i !== colB));
  return { headers, rows, changed: rows.length };
}

/** Cari-ganti teks atau regex di satu kolom (atau semua bila col null).
 *  Regex tidak sah melempar Error berlabel, bukan diam. */
export function findReplace(
  table: CsvTable, col: number | null, find: string, replace: string,
  useRegex = false, locale: 'id' | 'en' = 'id',
): CleanResult {
  if (!find) return { ...table, changed: 0 };
  let re: RegExp;
  try {
    re = useRegex ? new RegExp(find, 'g')
      : new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
  } catch {
    throw new Error(locale === 'en' ? `Invalid regex pattern: ${find}` : `Pola regex tidak sah: ${find}`);
  }
  let changed = 0;
  const rows = table.rows.map((r) => r.map((c, i) => {
    if (col !== null && i !== col) return c;
    const baru = c.replace(re, replace);
    if (baru !== c) changed++;
    return baru;
  }));
  return { headers: table.headers, rows, changed };
}

export function renameColumn(
  table: CsvTable, col: number, newName: string,
): CleanResult {
  const nama = newName.trim();
  if (!nama || col < 0 || col >= table.headers.length
    || table.headers[col] === nama) return { ...table, changed: 0 };
  const headers = table.headers.map((h, i) => (i === col ? nama : h));
  return { headers, rows: table.rows, changed: 1 };
}

/** 6 tipe grafik CSV Studio (Wave F). */
export const CHART_TYPES = [
  'batang', 'garis', 'area', 'scatter', 'pie', 'histogram',
] as const;
export type ChartType = (typeof CHART_TYPES)[number];

export interface PieSlice {
  label: string; value: number; pct: number;
  startAngle: number; endAngle: number;
}

/** Irisan pie/donut dari seri label-nilai (nilai negatif dibuang,
 *  dinyatakan pemanggil). Sudut radian mulai -90 derajat. */
export function pieSlices(
  items: Array<{ label: string; value: number }>,
): PieSlice[] {
  const positif = items.filter((i) => i.value > 0);
  const total = positif.reduce((a, i) => a + i.value, 0);
  if (!total) return [];
  let sudut = -Math.PI / 2;
  return positif.map((i) => {
    const lebar = (i.value / total) * Math.PI * 2;
    const slice = {
      label: i.label, value: i.value, pct: (i.value / total) * 100,
      startAngle: sudut, endAngle: sudut + lebar,
    };
    sudut += lebar;
    return slice;
  });
}

// ---------- Data contoh: penjualan UMKM (delimiter ;, angka format ID) ----------

export const SAMPLE_CSV = [
  'Tanggal;Produk;Kategori;Kota;Qty;Harga Satuan;Total;Terbayar',
  '02/12/2026;Kopi Arabika 200g;Minuman;Yogyakarta;12;85.000;1.020.000;ya',
  '02/12/2026;Gula Aren 1kg;Bahan Pokok;Yogyakarta;20;28.500;570.000;ya',
  '03/12/2026;Kopi Arabika 200g;Minuman;Semarang;8;85.000;680.000;ya',
  '03/12/2026;Keripik Singkong; Camilan ;Solo;50;12.000;600.000;tidak',
  '04/12/2026;Batik Tulis Mega Mendung;Fashion;Cirebon;3;450.000;1.350.000;ya',
  '04/12/2026;Kopi Robusta 200g;Minuman;Yogyakarta;15;65.000;975.000;ya',
  '05/12/2026;Madu Hutan 500ml;Kesehatan;Bogor;6;120.000;720.000;ya',
  '05/12/2026;Keripik Singkong;Camilan;Solo;50;12.000;600.000;tidak',
  '06/12/2026;Gula Aren 1kg;Bahan Pokok;Semarang;;28.500;;ya',
  '06/12/2026;Kopi Arabika 200g;Minuman;Jakarta;25;85.000;2.125.000;ya',
  '07/12/2026;Sambal Bawang 150g;Camilan;Yogyakarta;40;18.500;740.000;ya',
  '07/12/2026;Batik Tulis Mega Mendung;Fashion;Jakarta;2;450.000;900.000;tidak',
  '08/12/2026;Madu Hutan 500ml;Kesehatan;Yogyakarta;10;120.000;1.200.000;ya',
  '08/12/2026;Kopi Robusta 200g;Minuman;Solo;9;65.000;585.000;ya',
  '09/12/2026;Sambal Bawang 150g;Camilan;Semarang;35;18.500;647.500;ya',
  '09/12/2026;Gula Aren 1kg;Bahan Pokok;Yogyakarta;30;28.500;855.000;ya',
  '10/12/2026;Keripik Singkong;Camilan;Jakarta;80;12.000;960.000;ya',
  '10/12/2026;Kopi Arabika 200g;Minuman;Yogyakarta;12;85.000;1.020.000;ya',
  '10/12/2026;Kopi Arabika 200g;Minuman;Yogyakarta;12;85.000;1.020.000;ya',
  '11/12/2026;Madu Hutan 500ml;Kesehatan;;4;120.000;480.000;tidak',
  '11/12/2026;Sambal Bawang 150g;Camilan;Solo;22;18.500;407.000;ya',
  '12/12/2026;Batik Tulis Mega Mendung;Fashion;Yogyakarta;5;450.000;2.250.000;ya',
  '12/12/2026;Kopi Robusta 200g;Minuman;Jakarta;18;65.000;1.170.000;ya',
  '13/12/2026;Gula Aren 1kg;Bahan Pokok;Bogor;14;28.500;399.000;ya',
  '',
].join('\n');

// ---------- Sample data (English): small-shop sales, plain numbers ----------
// Same cleaning demos as SAMPLE_CSV: duplicate row, empty cells, stray
// spaces, yes/no column; comma delimiter and plain numbers for EN users.
export const SAMPLE_CSV_EN = [
  'Date,Product,Category,City,Qty,Unit Price,Total,Paid',
  '2026-12-02,Arabica Coffee 200g,Drinks,Yogyakarta,12,85000,1020000,yes',
  '2026-12-02,Palm Sugar 1kg,Groceries,Yogyakarta,20,28500,570000,yes',
  '2026-12-03,Arabica Coffee 200g,Drinks,Semarang,8,85000,680000,yes',
  '2026-12-03,Cassava Chips, Snacks ,Solo,50,12000,600000,no',
  '2026-12-04,Mega Mendung Batik,Fashion,Cirebon,3,450000,1350000,yes',
  '2026-12-04,Robusta Coffee 200g,Drinks,Yogyakarta,15,65000,975000,yes',
  '2026-12-05,Forest Honey 500ml,Health,Bogor,6,120000,720000,yes',
  '2026-12-05,Cassava Chips,Snacks,Solo,50,12000,600000,no',
  '2026-12-06,Palm Sugar 1kg,Groceries,Semarang,,28500,,yes',
  '2026-12-06,Arabica Coffee 200g,Drinks,Jakarta,25,85000,2125000,yes',
  '2026-12-07,Bird Chili Sambal,Snacks,Yogyakarta,40,18500,740000,yes',
  '2026-12-07,Mega Mendung Batik,Fashion,Jakarta,2,450000,900000,no',
  '2026-12-08,Forest Honey 500ml,Health,Yogyakarta,10,120000,1200000,yes',
  '2026-12-08,Robusta Coffee 200g,Drinks,Solo,9,65000,585000,yes',
  '2026-12-09,Bird Chili Sambal,Snacks,Semarang,35,18500,647500,yes',
  '2026-12-09,Palm Sugar 1kg,Groceries,Yogyakarta,30,28500,855000,yes',
  '2026-12-10,Cassava Chips,Snacks,Jakarta,80,12000,960000,yes',
  '2026-12-10,Arabica Coffee 200g,Drinks,Yogyakarta,12,85000,1020000,yes',
  '2026-12-10,Arabica Coffee 200g,Drinks,Yogyakarta,12,85000,1020000,yes',
  '2026-12-11,Forest Honey 500ml,Health,,4,120000,480000,no',
  '2026-12-11,Bird Chili Sambal,Snacks,Solo,22,18500,407000,yes',
  '2026-12-12,Mega Mendung Batik,Fashion,Yogyakarta,5,450000,2250000,yes',
  '2026-12-12,Robusta Coffee 200g,Drinks,Jakarta,18,65000,1170000,yes',
  '2026-12-13,Palm Sugar 1kg,Groceries,Bogor,14,28500,399000,yes',
  '',
].join('\n');
