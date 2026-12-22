// Helper UI bersama untuk workspace tool developer (Kategori 3).
// Dipakai semua komponen tool dev: CodePane, DiagnosticsPanel, dan
// penampil hasil. Tanpa React — DOM vanilla + Astro.
import type { DevDiagnostic, DevJobResponse } from './types';
import { debounceMsFor } from './client';
import { highlightCode, type HighlightLang } from './highlight';
import { buildTree, ancestorPaths, type TreeNode, type FieldRow, type SqlClause } from './tree-model';

export { highlightCode, type HighlightLang };

export interface CodePaneApi {
  textarea: HTMLTextAreaElement;
  setValue: (v: string) => void;
  getValue: () => string;
  focusLine: (line: number, column?: number) => void;
}

export function initCodePane(
  root: HTMLElement,
  opts: { sample?: string; fileAccept?: string; onInput: (value: string) => void },
): CodePaneApi {
  const textarea = root.querySelector<HTMLTextAreaElement>('textarea')!;
  const gutter = root.querySelector<HTMLElement>('.dev-gutter')!;
  const countEl = root.querySelector<HTMLElement>('[data-count]')!;
  const warnEl = root.querySelector<HTMLElement>('[data-size-warn]')!;
  const fileInput = root.querySelector<HTMLInputElement>('[data-file-input]')!;
  const en = root.dataset.locale === 'en';

  let value = textarea.value;

  function renderGutter() {
    const lines = value.split('\n').length;
    let s = '';
    for (let i = 1; i <= lines; i++) s += i + '\n';
    gutter.textContent = s;
  }

  function renderMeta() {
    const lines = value.split('\n').length;
    const bytes = new TextEncoder().encode(value).length;
    countEl.textContent = en ? `${lines.toLocaleString('en-US')} ${lines === 1 ? 'line' : 'lines'} · ${formatBytesId(bytes)}` : `${lines.toLocaleString('id-ID')} baris · ${formatBytesId(bytes)}`;
    if (bytes > 10 * 1024 * 1024) {
      warnEl.hidden = false;
      warnEl.textContent = en ? `Large input (${formatBytesId(bytes)}) — processing may be slow.` : `Input besar (${formatBytesId(bytes)}) — proses bisa lambat.`;
    } else {
      warnEl.hidden = true;
    }
  }

  function sync() {
    value = textarea.value;
    renderGutter();
    renderMeta();
    gutter.style.transform = `translateY(${-textarea.scrollTop}px)`;
  }

  textarea.addEventListener('input', () => {
    sync();
    opts.onInput(textarea.value);
  });
  textarea.addEventListener('scroll', () => {
    gutter.style.transform = `translateY(${-textarea.scrollTop}px)`;
  });

  function setValue(v: string) {
    textarea.value = v;
    sync();
    opts.onInput(v);
  }

  root.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.dataset.action;
      if (action === 'sample' && opts.sample !== undefined) {
        setValue(opts.sample);
        textarea.focus();
      } else if (action === 'paste') {
        try {
          const text = await navigator.clipboard.readText();
          setValue(text);
          textarea.focus();
        } catch {
          textarea.focus();
          countEl.textContent = en ? 'Clipboard permission denied — paste with Ctrl+V.' : 'Izin clipboard ditolak — tempel dengan Ctrl+V.';
          setTimeout(renderMeta, 2500);
        }
      } else if (action === 'open') {
        fileInput.click();
      } else if (action === 'clear') {
        setValue('');
        textarea.focus();
      }
    });
  });

  if (opts.fileAccept) fileInput.setAttribute('accept', opts.fileAccept);
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    setValue(await file.text());
    fileInput.value = '';
    textarea.focus();
  });

  sync();

  return {
    textarea,
    setValue,
    getValue: () => textarea.value,
    focusLine(line: number, column = 1) {
      if (line < 1) return;
      const lines = textarea.value.split('\n');
      const idx = Math.max(0, Math.min(line - 1, lines.length - 1));
      let offset = 0;
      for (let i = 0; i < idx; i++) offset += lines[i].length + 1;
      offset += Math.max(0, Math.min(column - 1, lines[idx].length));
      textarea.focus();
      textarea.setSelectionRange(offset, offset);
      textarea.scrollTop = Math.max(0, (line - 1) * 21 - textarea.clientHeight / 3);
    },
  };
}

export function formatBytesId(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

// renderDiagnostics: daftar error/warning yang bisa diklik untuk lompat
// ke baris input. Container kosong = tidak ada masalah.
export function renderDiagnostics(
  container: HTMLElement,
  diags: DevDiagnostic[],
  jumpTo: (line: number, column?: number, path?: string) => void,
  locale?: 'id' | 'en',
): void {
  container.innerHTML = '';
  if (diags.length === 0) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  for (const d of diags) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `dev-diag dev-diag-${d.severity}`;
    const pos = d.line
      ? (locale === 'en' ? `Line ${d.line}${d.column ? `, Column ${d.column}` : ''}` : `Baris ${d.line}${d.column ? `, Kolom ${d.column}` : ''}`)
      : (locale === 'en' ? 'General' : 'Umum');
    const path = d.path ? ` · ${d.path}` : '';
    btn.textContent = `${pos} — ${d.message}${path}`;
    btn.addEventListener('click', () => {
      jumpTo(d.line ?? 0, d.column, d.path);
    });
    container.appendChild(btn);
  }
}

// renderCodeViewer: penampil hasil dengan nomor baris (gutter menempel,
// ikut scroll secara alami karena satu wadah scroll). lang 'text' =
// teks polos via textContent (tanpa highlight — aman untuk konten apa pun,
// mis. hasil decode HTML entities).
export function renderCodeViewer(container: HTMLElement, code: string, lang: HighlightLang | 'text'): void {
  const lines = code.split('\n').length;
  let nums = '';
  for (let i = 1; i <= lines; i++) nums += i + '\n';
  container.innerHTML = '';
  const gutter = document.createElement('div');
  gutter.className = 'dev-result-gutter';
  gutter.setAttribute('aria-hidden', 'true');
  gutter.textContent = nums;
  const pre = document.createElement('pre');
  pre.className = 'dev-result-pre';
  if (lang === 'text') pre.textContent = code;
  else pre.innerHTML = highlightCode(code, lang);
  container.append(gutter, pre);
}

// --- Diff Viewer (DEV-2 #48): side-by-side + unified patch ---

export interface DiffRowView {
  op: 'equal' | 'del' | 'ins' | 'change';
  aLine?: number;
  bLine?: number;
  a?: string;
  b?: string;
}

// renderDiffSideBySide mengisi <tbody> dengan baris diff; sel yang berubah
// diwarnai (merah = hapus, hijau = tambah), baris sama polos.
export function renderDiffSideBySide(tbody: HTMLElement, rows: DiffRowView[]): void {
  tbody.textContent = '';
  for (const r of rows) {
    const tr = document.createElement('tr');
    const aLn = document.createElement('td');
    aLn.className = 'ln';
    aLn.textContent = r.aLine ? String(r.aLine) : '';
    const aCell = document.createElement('td');
    if (r.op === 'del' || r.op === 'change') aCell.className = r.op === 'change' ? 'diff-chg-del' : 'diff-del';
    aCell.textContent = r.a ?? '';
    const bLn = document.createElement('td');
    bLn.className = 'ln';
    bLn.textContent = r.bLine ? String(r.bLine) : '';
    const bCell = document.createElement('td');
    if (r.op === 'ins' || r.op === 'change') bCell.className = r.op === 'change' ? 'diff-chg-ins' : 'diff-ins';
    bCell.textContent = r.b ?? '';
    tr.append(aLn, aCell, bLn, bCell);
    tbody.appendChild(tr);
  }
}

// renderDiffUnified menampilkan patch unified sebagai blok mono dengan
// pewarnaan baris +/- lewat token span (tanpa innerHTML pada isi).
export function renderDiffUnified(box: HTMLElement, patch: string): void {
  box.textContent = '';
  const pre = document.createElement('pre');
  pre.className = 'dev-result-pre';
  for (const line of patch.split('\n')) {
    const span = document.createElement('span');
    if (line.startsWith('+') && !line.startsWith('+++')) span.className = 'tok-str';
    else if (line.startsWith('-') && !line.startsWith('---')) span.className = 'tok-bool';
    else if (line.startsWith('@')) span.className = 'tok-num';
    span.textContent = line + '\n';
    pre.appendChild(span);
  }
  box.appendChild(pre);
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }
}

export function downloadText(filename: string, text: string, mime = 'text/plain'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// createLivePipe: live pipe dengan debounce adaptif (konsep §5C).
// Input > 2 MB tidak auto-run — tombol manual yang diberikan caller yang
// menjalankan. schedule() dipanggil setiap kali input/options berubah.
export function createLivePipe(opts: {
  run: (input: string) => Promise<DevJobResponse | null>;
  onResult: (res: DevJobResponse) => void;
  manualButton?: HTMLButtonElement | null;
}): { schedule: (input: string) => void; runNow: (input: string) => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let latest = '';
  const manual = opts.manualButton ?? null;
  if (manual) manual.hidden = true;

  async function fire(input: string) {
    latest = input;
    const res = await opts.run(input);
    if (res) opts.onResult(res);
  }

  function schedule(input: string) {
    latest = input;
    if (timer) clearTimeout(timer);
    const ms = debounceMsFor(new TextEncoder().encode(input).length);
    if (ms === null) {
      if (manual) manual.hidden = false;
      return;
    }
    if (manual) manual.hidden = true;
    timer = setTimeout(() => void fire(input), ms);
  }

  function runNow(input: string) {
    latest = input;
    if (timer) clearTimeout(timer);
    void fire(input);
  }

  if (manual) manual.addEventListener('click', () => runNow(latest));
  return { schedule, runNow };
}

// --- Pohon JSON lipat bersama (RETRO-4) ---
// Markup: components/dev/JsonTree.astro. CSS global .dev-tree-* karena
// baris node dibuat JS (scoped Astro tak menjangkau DOM suntikan).

export interface JsonTreeApi {
  show: (value: unknown, annotations?: Map<string, string>) => void;
  hide: () => void;
  focusPath: (path: string) => void;
}

const TREE_NODE_CAP = 2000;

export function initJsonTree(root: HTMLElement): JsonTreeApi {
  const body = root.querySelector<HTMLElement>('[data-tree-body]')!;
  const rawPane = root.querySelector<HTMLElement>('[data-tree-raw]');
  const modeBtns = [...root.querySelectorAll<HTMLButtonElement>('[data-tree-mode]')];
  const en = root.dataset.locale === 'en';
  let mode: 'tree' | 'raw' = 'tree';
  let annotations = new Map<string, string>();
  let rendered = 0;

  function setMode(m: 'tree' | 'raw') {
    mode = m;
    for (const b of modeBtns) b.setAttribute('aria-pressed', String(b.dataset.treeMode === m));
    body.hidden = m !== 'tree';
    if (rawPane) rawPane.hidden = m !== 'raw';
  }
  modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.treeMode as 'tree' | 'raw')));
  root.querySelectorAll<HTMLButtonElement>('[data-tree-all]').forEach((b) => {
    b.addEventListener('click', () => {
      const open = b.dataset.treeAll === 'open';
      body.querySelectorAll<HTMLElement>('.dev-tree-node').forEach((n) => setOpen(n, open));
    });
  });

  function setOpen(node: HTMLElement, open: boolean) {
    node.dataset.open = String(open);
    const kids = node.querySelector<HTMLElement>(':scope > .dev-tree-kids');
    if (kids) kids.hidden = !open;
    const row = node.querySelector<HTMLButtonElement>(':scope > .dev-tree-row');
    if (row) row.setAttribute('aria-expanded', String(open));
  }

  function renderNode(node: TreeNode, depth: number): HTMLElement {
    rendered++;
    const wrap = document.createElement('div');
    wrap.className = 'dev-tree-node';
    wrap.dataset.path = node.path;
    const isContainer = node.kind === 'object' || node.kind === 'array';
    const row = document.createElement(isContainer ? 'button' : 'div');
    row.className = 'dev-tree-row' + (annotations.has(node.path) ? ' dev-tree-err' : '');
    if (isContainer) {
      (row as HTMLButtonElement).type = 'button';
      const chev = document.createElement('span');
      chev.className = 'dev-tree-chev';
      chev.textContent = '▸';
      chev.setAttribute('aria-hidden', 'true');
      row.appendChild(chev);
    }
    const key = document.createElement('span');
    key.className = 'dev-tree-key';
    key.textContent = node.key === '' ? 'root' : node.key;
    row.appendChild(key);
    if (node.badge) {
      const badge = document.createElement('span');
      badge.className = 'dev-tree-badge';
      badge.textContent = en ? (node.badge === '@attr' ? 'attribute' : 'text') : (node.badge === '@attr' ? 'atribut' : 'teks');
      badge.title = en ? (node.badge === '@attr' ? '@… keys become XML attributes' : '#text keys become XML text content') : (node.badge === '@attr' ? 'Kunci @… menjadi atribut XML' : 'Kunci #text menjadi isi teks XML');
      row.appendChild(badge);
    }
    const val = document.createElement('span');
    val.className = `dev-tree-val tok-${node.kind === 'string' ? 'str' : node.kind === 'number' ? 'num' : node.kind === 'boolean' || node.kind === 'null' ? 'bool' : 'com'}`;
    val.textContent = node.preview;
    row.appendChild(val);
    wrap.appendChild(row);
    const note = annotations.get(node.path);
    if (note) {
      const n = document.createElement('p');
      n.className = 'dev-tree-note';
      n.textContent = note;
      wrap.appendChild(n);
    }
    if (isContainer && node.children.length > 0) {
      const kids = document.createElement('div');
      kids.className = 'dev-tree-kids';
      for (const child of node.children) {
        if (rendered >= TREE_NODE_CAP) break;
        kids.appendChild(renderNode(child, depth + 1));
      }
      wrap.appendChild(kids);
      const forced = [...annotations.keys()].some((p) => ancestorPaths(p).includes(node.path));
      setOpen(wrap, depth < 2 || forced);
      row.addEventListener('click', () => setOpen(wrap, wrap.dataset.open !== 'true'));
    }
    return wrap;
  }

  return {
    show(value, ann) {
      annotations = ann ?? new Map();
      rendered = 0;
      body.innerHTML = '';
      body.appendChild(renderNode(buildTree(value), 0));
      if (rendered >= TREE_NODE_CAP) {
        const p = document.createElement('p');
        p.className = 'dev-tree-note';
        p.style.color = 'var(--text-muted)';
        p.textContent = en ? `Tree truncated at the first ${TREE_NODE_CAP.toLocaleString('en-US')} nodes — use the Raw view for the rest.` : `Pohon dipotong pada ${TREE_NODE_CAP.toLocaleString('id-ID')} node pertama — pakai tampilan Mentah untuk sisanya.`;
        body.appendChild(p);
      }
      root.hidden = false;
      setMode(rawPane ? mode : 'tree');
    },
    hide() { root.hidden = true; },
    focusPath(path) {
      setMode('tree');
      for (const p of ancestorPaths(path)) {
        const n = body.querySelector<HTMLElement>(`.dev-tree-node[data-path="${CSS.escape(p)}"]`);
        if (n) setOpen(n, true);
      }
      const target = body.querySelector<HTMLElement>(`.dev-tree-node[data-path="${CSS.escape(path)}"] > .dev-tree-row`);
      if (!target) return;
      body.querySelectorAll('.dev-tree-flash').forEach((e) => e.classList.remove('dev-tree-flash'));
      target.classList.add('dev-tree-flash');
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    },
  };
}

// --- Tabel field→tipe tersinkron (RETRO-4): baris ketuk menyorot baris
// kode hasil lewat highlightViewerLine. ---

export function renderFieldTable(
  container: HTMLElement,
  rows: FieldRow[],
  opts: { constraint: boolean; onPick: (row: FieldRow) => void; locale?: 'id' | 'en' },
): void {
  container.innerHTML = '';
  container.hidden = rows.length === 0;
  if (rows.length === 0) return;
  const head = document.createElement('div');
  head.className = 'dev-field-row dev-field-head' + (opts.constraint ? ' dev-field-3col' : '');
  for (const label of opts.locale === 'en'
    ? (opts.constraint ? ['Field', 'Type', 'Constraint'] : ['Field', 'Type'])
    : (opts.constraint ? ['Field', 'Tipe', 'Batasan'] : ['Field', 'Tipe'])) {
    const s = document.createElement('span');
    s.textContent = label;
    head.appendChild(s);
  }
  container.appendChild(head);
  for (const r of rows) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dev-field-row' + (opts.constraint ? ' dev-field-3col' : '');
    btn.dataset.line = String(r.line);
    const cells = opts.constraint ? [r.field, r.type, r.constraint || '—'] : [r.field, r.type];
    cells.forEach((text, i) => {
      const s = document.createElement('span');
      s.className = i === 0 ? 'dev-field-name' : 'dev-field-type';
      s.textContent = text;
      btn.appendChild(s);
    });
    btn.addEventListener('click', () => {
      container.querySelectorAll('.dev-field-on').forEach((e) => e.classList.remove('dev-field-on'));
      btn.classList.add('dev-field-on');
      opts.onPick(r);
    });
    container.appendChild(btn);
  }
}

// Sorot satu baris di penampil hasil (render ulang per baris; kode hasil
// generator/SQL tak punya string multi-baris yang pecah oleh ini).
export function highlightViewerLine(container: HTMLElement, code: string, lang: HighlightLang, line: number): void {
  const pre = container.querySelector<HTMLElement>('.dev-result-pre');
  if (!pre) return;
  pre.innerHTML = code.split('\n')
    .map((l, i) => `<span class="dev-line${i === line ? ' dev-line-on' : ''}">${highlightCode(l, lang) || ' '}</span>`)
    .join('');
  const target = pre.querySelector<HTMLElement>('.dev-line-on');
  if (target) container.scrollTop = Math.max(0, target.offsetTop - container.clientHeight / 3);
}

// --- Chip rincian klausa SQL (RETRO-4) ---
export function renderClauseChips(
  container: HTMLElement,
  clauses: SqlClause[],
  onPick: (clause: SqlClause) => void,
): void {
  container.innerHTML = '';
  container.hidden = clauses.length === 0;
  for (const c of clauses) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dev-clause-chip';
    btn.textContent = c.name;
    btn.addEventListener('click', () => {
      container.querySelectorAll('.dev-clause-on').forEach((e) => e.classList.remove('dev-clause-on'));
      btn.classList.add('dev-clause-on');
      onPick(c);
    });
    container.appendChild(btn);
  }
}
