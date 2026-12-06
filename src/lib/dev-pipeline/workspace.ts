// Helper UI bersama untuk workspace tool developer (Kategori 3).
// Dipakai semua komponen tool dev: CodePane, DiagnosticsPanel, dan
// penampil hasil. Tanpa React — DOM vanilla + Astro.
import type { DevDiagnostic, DevJobResponse } from './types';
import { debounceMsFor } from './client';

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
    countEl.textContent = `${lines.toLocaleString('id-ID')} baris · ${formatBytesId(bytes)}`;
    if (bytes > 10 * 1024 * 1024) {
      warnEl.hidden = false;
      warnEl.textContent = `Input besar (${formatBytesId(bytes)}) — proses bisa lambat.`;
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
          countEl.textContent = 'Izin clipboard ditolak — tempel dengan Ctrl+V.';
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
  jumpTo: (line: number, column?: number) => void,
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
    const pos = d.line ? `Baris ${d.line}${d.column ? `, Kolom ${d.column}` : ''}` : 'Umum';
    const path = d.path ? ` · ${d.path}` : '';
    btn.textContent = `${pos} — ${d.message}${path}`;
    btn.addEventListener('click', () => {
      if (d.line) jumpTo(d.line, d.column);
    });
    container.appendChild(btn);
  }
}

// --- Syntax highlighter ringan (tanpa library) ---

const GO_KEYWORDS = new Set('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var'.split(' '));
const TS_KEYWORDS = new Set('const let var function return if else for while do switch case break continue class extends implements interface type enum import from export default new typeof instanceof in of try catch finally throw async await true false null undefined this super void delete'.split(' '));

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// highlightCode: tokenizer per karakter — string dulu, lalu komentar,
// angka, kata kunci. Output HTML yang sudah di-escape (aman disuntik).
export function highlightCode(code: string, lang: 'json' | 'go' | 'ts' | 'xml'): string {
  const keywords = lang === 'go' ? GO_KEYWORDS : lang === 'ts' ? TS_KEYWORDS : null;
  let out = '';
  let i = 0;
  const n = code.length;
  const push = (cls: string, text: string) => {
    out += cls ? `<span class="${cls}">${esc(text)}</span>` : esc(text);
  };
  while (i < n) {
    const c = code[i];
    // --- XML: komentar, nama tag (tok-key), nilai atribut (tok-str) ---
    if (lang === 'xml') {
      if (code.startsWith('<!--', i)) {
        const end = code.indexOf('-->', i + 4);
        const j = end === -1 ? n : end + 3;
        push('tok-com', code.slice(i, j));
        i = j;
        continue;
      }
      if (c === '<') {
        let j = i + 1;
        if (code[j] === '/' || code[j] === '?' || code[j] === '!') j++;
        const nameStart = j;
        while (j < n && /[A-Za-z0-9_:.\-]/.test(code[j])) j++;
        push('', code.slice(i, nameStart));
        if (j > nameStart) push('tok-key', code.slice(nameStart, j));
        i = j;
        continue;
      }
      if (c === '"') {
        let j = i + 1;
        while (j < n && code[j] !== '"' && code[j] !== '\n') j++;
        if (j < n) j++;
        push('tok-str', code.slice(i, j));
        i = j;
        continue;
      }
      // Teks di antara tag: sampai '<' berikutnya.
      let j = i;
      while (j < n && code[j] !== '<' && code[j] !== '"') j++;
      push('', code.slice(i, j));
      i = j;
      continue;
    }
    // String "..." (dan `...` untuk Go/TS, '...' untuk TS char literal)
    if (c === '"' || c === '`' || (c === "'" && lang === 'ts')) {
      const q = c;
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') { j += 2; continue; }
        if (code[j] === q) break;
        if (q !== '`' && code[j] === '\n') break;
        j++;
      }
      if (j < n) j++;
      const text = code.slice(i, j);
      // JSON: string yang diikuti ':' adalah kunci objek.
      let cls = 'tok-str';
      if (lang === 'json') {
        let k = j;
        while (k < n && /\s/.test(code[k])) k++;
        if (code[k] === ':') cls = 'tok-key';
      }
      push(cls, text);
      i = j;
      continue;
    }
    // Komentar // dan /* */ (Go/TS)
    if ((c === '/' && code[i + 1] === '/') || (c === '/' && code[i + 1] === '*')) {
      const end = code[i + 1] === '/' ? code.indexOf('\n', i) : code.indexOf('*/', i);
      const j = end === -1 ? n : code[i + 1] === '/' ? end : end + 2;
      push('tok-com', code.slice(i, j));
      i = j;
      continue;
    }
    // Angka
    if ((c >= '0' && c <= '9') || (c === '-' && code[i + 1] >= '0' && code[i + 1] <= '9')) {
      let j = i;
      if (code[j] === '-') j++;
      while (j < n && /[0-9a-fA-FxX._eE+-]/.test(code[j]) && !(code[j] === '+' || code[j] === '-') || (j > i && (code[j] === '+' || code[j] === '-') && (code[j - 1] === 'e' || code[j - 1] === 'E'))) j++;
      push('tok-num', code.slice(i, j));
      i = j;
      continue;
    }
    // Kata / identifier
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$]/.test(code[j])) j++;
      const word = code.slice(i, j);
      if (keywords?.has(word)) push('tok-kw', word);
      else if (word === 'true' || word === 'false' || word === 'null') push('tok-bool', word);
      else push('', word);
      i = j;
      continue;
    }
    push('', c);
    i++;
  }
  return out;
}

// renderCodeViewer: penampil hasil dengan nomor baris (gutter menempel,
// ikut scroll secara alami karena satu wadah scroll). lang 'text' =
// teks polos via textContent (tanpa highlight — aman untuk konten apa pun,
// mis. hasil decode HTML entities).
export function renderCodeViewer(container: HTMLElement, code: string, lang: 'json' | 'go' | 'ts' | 'xml' | 'text'): void {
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
