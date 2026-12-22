// Grid CSV tervirtualisasi bersama (#91/#92/#93): satu kontainer
// scroll, header sticky di atas, gutter nomor baris sticky di kiri,
// baris dirender hanya di sekitar viewport (tinggi baris tetap 28px,
// overscan 8) — 100k+ baris tetap mulus. Semua nilai sel & nama kolom
// dirender via textContent (delta 06-17: payload XSS nama header inert).
// Lebar kolom dihitung dari nama header; scroll horizontal hidup DI
// DALAM grid, tidak pernah meluber ke halaman.

export interface CsvGridSource {
  total: number;
  fetchWindow: (start: number, count: number) => Promise<{ rows: string[][]; start: number }>;
}

export const CSV_ROW_HEIGHT = 28;
const OVERSCAN = 8;

export function columnWidth(name: string): number {
  return Math.min(320, Math.max(90, name.length * 8 + 36));
}

export class CsvGridView {
  private root: HTMLElement;
  private scrollEl: HTMLElement;
  private innerEl: HTMLElement;
  private headEl: HTMLElement;
  private spacerEl: HTMLElement;
  private metaEl: HTMLElement;
  private en: boolean;
  private columns: string[] = [];
  private widths: number[] = [];
  private source: CsvGridSource | null = null;
  private cache: { start: number; rows: string[][] } = { start: 0, rows: [] };
  private renderQueued = false;
  private fetchSeq = 0;
  onSort: ((col: number) => void) | null = null;
  sortState: { col: number; dir: 1 | -1 } | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.scrollEl = root.querySelector('[data-grid-scroll]')!;
    this.innerEl = root.querySelector('[data-grid-inner]')!;
    this.headEl = root.querySelector('[data-grid-head]')!;
    this.spacerEl = root.querySelector('[data-grid-spacer]')!;
    this.metaEl = root.querySelector('[data-grid-meta]')!;
    this.en = root.dataset.locale === 'en';
    this.scrollEl.addEventListener('scroll', () => this.queueRender(), { passive: true });
  }

  setColumns(columns: string[]): void {
    this.columns = columns;
    this.widths = columns.map(columnWidth);
    const totalW = 52 + this.widths.reduce((a, b) => a + b, 0);
    this.innerEl.style.width = `${totalW}px`;
    this.headEl.replaceChildren();
    const gutter = document.createElement('div');
    gutter.className = 'csv-gutter csv-gutter-head';
    gutter.textContent = '#';
    this.headEl.appendChild(gutter);
    columns.forEach((name, i) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'csv-col-head';
      cell.style.width = `${this.widths[i]}px`;
      cell.style.flexBasis = `${this.widths[i]}px`;
      const label = document.createElement('span');
      label.className = 'csv-col-label';
      label.textContent = name; // teks — nama header XSS inert
      cell.appendChild(label);
      if (this.sortState && this.sortState.col === i) {
        const arrow = document.createElement('span');
        arrow.className = 'csv-sort-arrow';
        arrow.textContent = this.sortState.dir === 1 ? '▲' : '▼';
        cell.appendChild(arrow);
      }
      cell.title = this.onSort ? (this.en ? `Sort by ${name}` : `Urutkan menurut ${name}`) : name;
      if (this.onSort) cell.addEventListener('click', () => this.onSort?.(i));
      else cell.disabled = true;
      this.headEl.appendChild(cell);
    });
  }

  setSource(source: CsvGridSource): void {
    this.source = source;
    this.cache = { start: 0, rows: [] };
    this.spacerEl.style.height = `${source.total * CSV_ROW_HEIGHT}px`;
    this.scrollEl.scrollTop = 0;
    this.metaEl.textContent = this.en ? `${source.total.toLocaleString('en-US')} rows` : `${source.total.toLocaleString('id-ID')} baris`;
    this.queueRender();
  }

  refresh(): void {
    if (this.source) {
      this.spacerEl.style.height = `${this.source.total * CSV_ROW_HEIGHT}px`;
      this.cache = { start: 0, rows: [] };
      this.metaEl.textContent = this.en ? `${this.source.total.toLocaleString('en-US')} rows` : `${this.source.total.toLocaleString('id-ID')} baris`;
    }
    this.queueRender();
  }

  private queueRender(): void {
    if (this.renderQueued) return;
    this.renderQueued = true;
    requestAnimationFrame(() => {
      this.renderQueued = false;
      void this.render();
    });
  }

  private async render(): Promise<void> {
    if (!this.source) return;
    const total = this.source.total;
    const viewH = this.scrollEl.clientHeight;
    const first = Math.max(0, Math.floor(this.scrollEl.scrollTop / CSV_ROW_HEIGHT) - OVERSCAN);
    const count = Math.ceil(viewH / CSV_ROW_HEIGHT) + OVERSCAN * 2;
    const last = Math.min(total, first + count);
    if (last <= first) { this.spacerEl.replaceChildren(); return; }
    let rows: string[][] | null = null;
    if (first >= this.cache.start && last <= this.cache.start + this.cache.rows.length) {
      rows = this.cache.rows.slice(first - this.cache.start, last - this.cache.start);
    } else {
      const seq = ++this.fetchSeq;
      const res = await this.source.fetchWindow(first, count + OVERSCAN * 2);
      if (seq !== this.fetchSeq) return; // hasil basi — render yang lebih baru menang
      this.cache = { start: res.start, rows: res.rows };
      rows = res.rows.slice(first - res.start, last - res.start);
    }
    const frag = document.createDocumentFragment();
    rows.forEach((row, k) => {
      const viewIdx = first + k;
      const rowEl = document.createElement('div');
      rowEl.className = 'csv-row';
      rowEl.style.top = `${viewIdx * CSV_ROW_HEIGHT}px`;
      const gutter = document.createElement('div');
      gutter.className = 'csv-gutter';
      gutter.textContent = String(viewIdx + 1);
      rowEl.appendChild(gutter);
      this.columns.forEach((_, ci) => {
        const cell = document.createElement('div');
        cell.className = 'csv-cell';
        cell.style.width = `${this.widths[ci]}px`;
        cell.style.flexBasis = `${this.widths[ci]}px`;
        const v = row[ci] ?? '';
        cell.textContent = v; // teks — isi sel XSS inert
        if (v.length > 24) cell.title = v;
        rowEl.appendChild(cell);
      });
      frag.appendChild(rowEl);
    });
    this.spacerEl.replaceChildren(frag);
  }
}
