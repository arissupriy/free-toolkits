// Model data CSV di Worker (#91): array-of-arrays + anggaran memori
// jujur (delta 06-08). Baris disimpan sampai anggaran karakter sel
// terlampaui; sesudahnya tool beralih ke MODE PRATINJAU — hanya
// `previewKeepRows` baris pertama yang dipertahankan, baris selebihnya
// tetap DIHITUNG (total baris file jujur) tetapi tidak disimpan.
// Filter/cari/sortir berjalan atas indeks tampilan di Worker; UI hanya
// menerima jendela baris.

export interface CsvParseErrorInfo {
  /** Nomor baris 1-based di file (termasuk baris header bila ada). */
  row: number;
  message: string;
  code?: string;
}

export interface CsvFilter {
  col: number;
  op: 'contains' | 'equals' | 'regex';
  value: string;
}

export interface CsvViewQuery {
  search?: string;
  filters: CsvFilter[];
  sort: { col: number; dir: 1 | -1 } | null;
}

export interface CsvModelOptions {
  hasHeader: boolean;
  /** Anggaran total karakter sel yang disimpan (delta 06-08). */
  budgetChars: number;
  /** Baris yang dipertahankan saat mode pratinjau aktif. */
  previewKeepRows: number;
}

export const DEFAULT_BUDGET_CHARS = 32 * 1024 * 1024;
export const DEFAULT_PREVIEW_KEEP_ROWS = 5000;
export const MAX_STORED_ERRORS = 100;

function compareCells(a: string, b: string): number {
  const na = a.trim() === '' ? NaN : Number(a);
  const nb = b.trim() === '' ? NaN : Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  return a.localeCompare(b, 'id', { numeric: true });
}

export class CsvModel {
  columns: string[] = [];
  colCount = 0;
  /** Baris data yang disimpan (tidak termasuk header). */
  rows: string[][] = [];
  /** Total baris data yang terlihat parser (termasuk yang tidak disimpan). */
  totalRows = 0;
  preview = false;
  errors: CsvParseErrorInfo[] = [];
  errorCount = 0;
  delimiter = '';
  private storedChars = 0;
  private headerConsumed = false;
  private view: number[] | null = null;
  private viewTotal = 0;
  private opts: CsvModelOptions;

  constructor(opts: CsvModelOptions) {
    this.opts = opts;
  }

  /** Umpan satu chunk hasil Papa (array-of-arrays, termasuk baris
   *  header sebagai baris pertama bila hasHeader). */
  addChunk(chunk: string[][], errors: CsvParseErrorInfo[] = []): void {
    for (const e of errors) {
      this.errorCount++;
      if (this.errors.length < MAX_STORED_ERRORS) this.errors.push(e);
    }
    let start = 0;
    if (!this.headerConsumed) {
      this.headerConsumed = true;
      if (chunk.length === 0) return;
      if (this.opts.hasHeader) {
        this.setColumns(chunk[0]);
        start = 1;
      } else {
        this.setColumns(null, chunk[0].length);
      }
    }
    for (let i = start; i < chunk.length; i++) {
      const row = chunk[i];
      if (row.length > this.colCount) {
        this.colCount = row.length;
        this.padColumns();
      }
      this.totalRows++;
      if (this.preview) continue;
      let chars = 0;
      for (const c of row) chars += c.length;
      this.storedChars += chars;
      if (this.storedChars > this.opts.budgetChars) {
        // Anggaran terlampaui: beralih ke pratinjau — pertahankan
        // hanya baris pertama, bebaskan sisanya.
        this.preview = true;
        if (this.rows.length > this.opts.previewKeepRows) {
          this.rows.length = this.opts.previewKeepRows;
        }
        continue;
      }
      this.rows.push(row);
    }
    this.view = null;
  }

  private setColumns(headerRow: string[] | null, fallbackCount = 0): void {
    if (headerRow) {
      this.columns = headerRow.map((h, i) => (h === '' ? `Kolom ${i + 1}` : h));
      this.colCount = headerRow.length;
    } else {
      this.colCount = fallbackCount;
      this.columns = Array.from({ length: fallbackCount }, (_, i) => `Kolom ${i + 1}`);
    }
  }

  private padColumns(): void {
    while (this.columns.length < this.colCount) {
      this.columns.push(`Kolom ${this.columns.length + 1}`);
    }
  }

  get storedRows(): number {
    return this.rows.length;
  }

  /** Terapkan query tampilan (cari + filter + sortir) di Worker. */
  setView(query: CsvViewQuery): { total: number; regexError?: string } {
    let indices = this.rows.map((_, i) => i);
    const search = (query.search ?? '').trim().toLowerCase();
    if (search) {
      indices = indices.filter((i) => this.rows[i].some((c) => c.toLowerCase().includes(search)));
    }
    for (const f of query.filters) {
      if (f.op === 'contains') {
        const needle = f.value.toLowerCase();
        indices = indices.filter((i) => (this.rows[i][f.col] ?? '').toLowerCase().includes(needle));
      } else if (f.op === 'equals') {
        indices = indices.filter((i) => (this.rows[i][f.col] ?? '') === f.value);
      } else {
        let re: RegExp;
        try {
          re = new RegExp(f.value, 'i');
        } catch (e) {
          return { total: 0, regexError: e instanceof Error ? e.message : String(e) };
        }
        indices = indices.filter((i) => re.test(this.rows[i][f.col] ?? ''));
      }
    }
    if (query.sort) {
      const { col, dir } = query.sort;
      indices.sort((ia, ib) => {
        const cmp = compareCells(this.rows[ia][col] ?? '', this.rows[ib][col] ?? '');
        return cmp !== 0 ? cmp * dir : ia - ib; // stabil
      });
    }
    this.view = indices;
    this.viewTotal = indices.length;
    return { total: this.viewTotal };
  }

  get viewCount(): number {
    return this.view ? this.viewTotal : this.rows.length;
  }

  /** Jendela baris dari tampilan aktif (atau model utuh bila tanpa query). */
  window(start: number, count: number): { rows: string[][]; start: number; total: number } {
    const total = this.viewCount;
    const out: string[][] = [];
    const end = Math.min(total, start + count);
    for (let v = Math.max(0, start); v < end; v++) {
      const srcIdx = this.view ? this.view[v] : v;
      out.push(this.rows[srcIdx]);
    }
    return { rows: out, start: Math.max(0, start), total };
  }

  /** Statistik sederhana satu kolom atas baris yang DISIMPAN. */
  columnStats(col: number): { empty: number; total: number; top: Array<{ value: string; count: number }> } {
    let empty = 0;
    const freq = new Map<string, number>();
    let capped = false;
    for (const row of this.rows) {
      const v = row[col] ?? '';
      if (v === '') { empty++; continue; }
      const cur = freq.get(v);
      if (cur !== undefined) freq.set(v, cur + 1);
      else if (!capped) {
        if (freq.size >= 10000) capped = true;
        else freq.set(v, 1);
      }
    }
    const top = [...freq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([value, count]) => ({ value, count }));
    return { empty, total: this.rows.length, top };
  }

  /** Semua baris tampilan aktif (untuk ekspor #91) — iterator hemat. */
  *viewRows(): Iterable<string[]> {
    const total = this.viewCount;
    for (let v = 0; v < total; v++) {
      yield this.rows[this.view ? this.view[v] : v];
    }
  }
}
