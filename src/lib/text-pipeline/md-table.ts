// Logika #84 Markdown Table Generator & Formatter (GFM §4.10,
// konsep §2 #84). Aturan mengikat:
//   - Delimiter row selalu ≥3 hyphen dengan alignment
//     :--- (kiri) / ---: (kanan) / :---: (tengah) / --- (default).
//   - Pipe dalam sel di-escape \| — TERMASUK di dalam code span
//     (GFM memecah sel sebelum parse inline, jadi \| satu-satunya
//     pelindung). Parser di sini membelah pada pipe yang TIDAK
//     didahului backslash, selaras dengan itu.
//   - Line break dalam sel → <br>.
//   - Padding rapi memakai LEBAR TAMPILAN (string-width 9.0.0:
//     CJK = 2, combining/zero-width = 0, emoji = 2), BUKAN .length.
//     Fungsi lebar disuntikkan agar modul murni & teruji di Node.
//   - Impor CSV memakai parser RFC 4180 yang sama dengan #79
//     (parseDelimited di list-tools.ts) — dilarang split(',').
import { parseDelimited, serializeField } from './list-tools.ts';

export type Align = 'left' | 'right' | 'center' | 'none';
export type WidthFn = (s: string) => number;

export interface MdTable {
  header: string[];
  aligns: Align[];
  rows: string[][];
}

export function escapeCell(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\r\n|\r|\n/g, '<br>');
}

export function unescapeCell(s: string): string {
  return s.replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, '\n');
}

/** Membelah satu baris tabel pada pipe yang tidak di-escape. */
export function splitRow(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '\\' && line[i + 1] === '|') {
      cur += '\\|';
      i++;
      continue;
    }
    if (ch === '|') {
      cells.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  cells.push(cur);
  // Buang sel kosong di tepi akibat pipe awal/akhir baris.
  if (cells.length > 0 && cells[0].trim() === '') cells.shift();
  if (cells.length > 0 && cells[cells.length - 1].trim() === '') cells.pop();
  return cells.map((c) => unescapeCell(c.trim()));
}

function parseDelimiterRow(line: string): Align[] | null {
  const cells = splitRow(line);
  if (cells.length === 0) return null;
  const aligns: Align[] = [];
  for (const c of cells) {
    const t = c.trim();
    if (!/^:?-+:?$/.test(t)) return null;
    if (t.startsWith(':') && t.endsWith(':')) aligns.push('center');
    else if (t.endsWith(':')) aligns.push('right');
    else if (t.startsWith(':')) aligns.push('left');
    else aligns.push('none');
  }
  return aligns;
}

/** Parse tabel Markdown (baris header + delimiter + data). */
export function parseMarkdownTable(md: string): MdTable | null {
  const lines = md.split(/\r\n|\r|\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;
  const header = splitRow(lines[0]);
  const aligns = parseDelimiterRow(lines[1]);
  if (!aligns || aligns.length !== header.length) return null;
  const rows = lines.slice(2).map((l) => {
    const cells = splitRow(l);
    while (cells.length < header.length) cells.push('');
    return cells.slice(0, header.length);
  });
  return { header, aligns, rows };
}

function delimiterCell(align: Align, width: number): string {
  const w = Math.max(3, width);
  switch (align) {
    case 'left': return ':' + '-'.repeat(w - 1);
    case 'right': return '-'.repeat(w - 1) + ':';
    case 'center': return ':' + '-'.repeat(w - 2) + ':';
    default: return '-'.repeat(w);
  }
}

function padCell(content: string, width: number, align: Align, widthFn: WidthFn): string {
  const escaped = escapeCell(content);
  const gap = Math.max(0, width - widthFn(escaped));
  if (align === 'right') return ' '.repeat(gap) + escaped;
  if (align === 'center') {
    const left = Math.floor(gap / 2);
    return ' '.repeat(left) + escaped + ' '.repeat(gap - left);
  }
  return escaped + ' '.repeat(gap);
}

/** Bangun tabel GFM terpoles dari data mentah. */
export function buildMarkdownTable(table: MdTable, widthFn: WidthFn): string {
  const cols = table.header.length;
  const widths: number[] = [];
  for (let c = 0; c < cols; c++) {
    let w = 3;
    w = Math.max(w, widthFn(escapeCell(table.header[c])));
    for (const row of table.rows) w = Math.max(w, widthFn(escapeCell(row[c] ?? '')));
    widths.push(w);
  }
  const fmtRow = (cells: string[]) =>
    '| ' + cells.map((cell, c) => padCell(cell, widths[c], table.aligns[c] ?? 'none', widthFn)).join(' | ') + ' |';
  const delim =
    '| ' + table.header.map((_, c) => delimiterCell(table.aligns[c] ?? 'none', widths[c])).join(' | ') + ' |';
  return [fmtRow(table.header), delim, ...table.rows.map(fmtRow)].join('\n');
}

/** Format ulang tabel Markdown yang sudah ada agar rapi. */
export function formatMarkdownTable(md: string, widthFn: WidthFn): string | null {
  const table = parseMarkdownTable(md);
  if (!table) return null;
  return buildMarkdownTable(table, widthFn);
}

// --- Impor ---
export function csvToTable(text: string, delim = ','): MdTable | null {
  const rows = parseDelimited(text, delim);
  if (rows.length === 0) return null;
  const header = rows[0];
  return {
    header,
    aligns: header.map(() => 'none' as Align),
    rows: rows.slice(1),
  };
}

export function jsonToTable(text: string): MdTable | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!Array.isArray(data) || data.length === 0) return null;
  if (Array.isArray(data[0])) {
    const rows = data as unknown[][];
    const header = rows[0].map((v) => String(v ?? ''));
    return {
      header,
      aligns: header.map(() => 'none' as Align),
      rows: rows.slice(1).map((r) => header.map((_, i) => String(r[i] ?? ''))),
    };
  }
  if (typeof data[0] === 'object' && data[0] !== null) {
    const header = Object.keys(data[0] as Record<string, unknown>);
    return {
      header,
      aligns: header.map(() => 'none' as Align),
      rows: (data as Array<Record<string, unknown>>).map((o) =>
        header.map((k) => String(o[k] ?? '')),
      ),
    };
  }
  return null;
}

// --- Ekspor ---
export function tableToCsv(table: MdTable): string {
  const all = [table.header, ...table.rows];
  return all.map((row) => row.map((c) => serializeField(c, ',')).join(',')).join('\n');
}

export function tableToJson(table: MdTable): string {
  const objs = table.rows.map((row) => {
    const o: Record<string, string> = {};
    table.header.forEach((h, i) => {
      o[h] = row[i] ?? '';
    });
    return o;
  });
  return JSON.stringify(objs, null, 2);
}

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

export function tableToHtml(table: MdTable): string {
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => HTML_ESCAPES[c]);
  const alignAttr = (a: Align) => (a === 'none' ? '' : ` style="text-align:${a}"`);
  const head = table.header.map((h, i) => `<th${alignAttr(table.aligns[i])}>${esc(h)}</th>`).join('');
  const body = table.rows
    .map((row) => '<tr>' + row.map((c, i) => `<td${alignAttr(table.aligns[i])}>${esc(c)}</td>`).join('') + '</tr>')
    .join('\n');
  return `<table>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${body}\n</tbody>\n</table>`;
}
