// Render aman untuk laporan audit (konsep §6 Safe Evidence Rendering):
// SEMUA nilai dari pengguna / laporan dirender sebagai text node —
// tidak ada innerHTML di file ini. Salin memakai copyText (clipboard).
import type { SecAuditReport, SecSeverity, SecurityFinding } from './types';
import { SEVERITY_LABEL, SEVERITY_ORDER } from './types';
import { exportReport } from './client';
import type { ExportFormat } from './client';
import { copyText } from '../dev-pipeline/workspace';
import {
  severityCounts, visibleFindings, expandedByDefault, filterNotice, headerCoverage,
} from './findings-model.ts';
import type { HeaderStatus } from './findings-model.ts';

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text !== undefined) el.textContent = text;
  return el;
}

// RETRO-1: pembungkus gulir horizontal konsisten untuk tabel matriks
// HAR/SBOM/lockfile agar tidak meluber di mobile.
function matrixWrap(table: HTMLElement): HTMLElement {
  const wrap = h('div', 'sec-matrix-wrap');
  wrap.appendChild(table);
  return wrap;
}

export function severityChip(sev: SecSeverity): HTMLSpanElement {
  const chip = h('span', `sec-chip sec-chip-${sev}`, SEVERITY_LABEL[sev]);
  return chip;
}

function gradeClass(grade?: string): string {
  if (!grade) return 'sec-grade-f';
  if (grade === 'A+' || grade === 'A') return 'sec-grade-a';
  if (grade === 'B') return 'sec-grade-b';
  if (grade === 'C') return 'sec-grade-c';
  if (grade === 'D') return 'sec-grade-d';
  return 'sec-grade-f';
}

// renderScoreCard: badge nilai + skor + bar ringkasan per severity.
export function renderScoreCard(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const wrap = h('div', 'sec-score');
  const badge = h('div', `sec-grade ${gradeClass(report.grade)}`, report.grade ?? '—');
  wrap.appendChild(badge);
  const meta = h('div', 'sec-score-meta');
  meta.appendChild(h('div', 'sec-score-num', report.score !== undefined ? `${report.score}/100` : 'Tanpa skor'));
  const sub = h('div', 'sec-score-sub');
  const s = report.summary;
  const total = report.findings.length;
  sub.textContent = `${total} temuan · ${s.critical} kritis · ${s.high} tinggi · ${s.medium} sedang · ${s.low} rendah · ${s.info} info · ${s.pass} lolos`;
  meta.appendChild(sub);
  if (report.elapsedMs !== undefined) {
    meta.appendChild(h('div', 'sec-score-sub', `Diproses lokal dalam ${report.elapsedMs} ms`));
  }
  wrap.appendChild(meta);
  container.appendChild(wrap);

  const bars = h('div', 'sec-bars');
  for (const sev of SEVERITY_ORDER) {
    const count = s[sev];
    const row = h('div', 'sec-bar-row');
    row.appendChild(h('span', 'sec-bar-label', SEVERITY_LABEL[sev]));
    const track = h('div', 'sec-bar-track');
    const fill = h('div', `sec-bar-fill sec-bar-${sev}`);
    const max = Math.max(1, ...SEVERITY_ORDER.map((x) => s[x]));
    fill.style.width = `${Math.max(count > 0 ? 6 : 0, (count / max) * 100)}%`;
    track.appendChild(fill);
    row.appendChild(track);
    row.appendChild(h('span', 'sec-bar-count', String(count)));
    bars.appendChild(row);
  }
  container.appendChild(bars);
}

// renderFindings (RETRO-6, R-13): chip filter keparahan + lipat-ke-judul
// (ketuk judul membuka; kritis/tinggi terbuka bawaan) untuk 19 tool
// pipeline. Filter hanya tampilan — laporan dan ekspor JSON/MD/CSV tetap
// SELURUH temuan, dinyatakan di UI bila filter aktif. Nilai termasking
// tidak pernah dibuka oleh filter/lipat (R-06): badan temuan hanya
// merender evidenceMasked apa adanya.
// opts.onFindingClick (opsional, #169/#170): tombol "Baris N" eksplisit
// di kepala temuan untuk lompat ke baris input.
export function renderFindings(
  container: HTMLElement,
  report: SecAuditReport,
  opts?: { onFindingClick?: (f: SecurityFinding) => void },
): void {
  container.replaceChildren();
  const total = report.findings.length;
  if (total === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada temuan.'));
    return;
  }
  const counts = severityCounts(report.findings);
  const active = new Set<SecSeverity>();
  // Keadaan lipat per temuan (indeks urutan tampil) bertahan melewati filter.
  const expanded = new Map<number, boolean>();
  const sortedAll = visibleFindings(report.findings, new Set());
  sortedAll.forEach((f, i) => expanded.set(i, expandedByDefault(f.severity)));

  const head = h('div', 'sec-findings-head');
  container.appendChild(head);

  const chips = h('div', 'sec-filter-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', 'Filter temuan berdasarkan keparahan');
  container.appendChild(chips);

  const notice = h('p', 'sec-filter-notice');
  notice.setAttribute('aria-live', 'polite');
  notice.hidden = true;
  container.appendChild(notice);

  const list = h('div', 'sec-findings-list');
  container.appendChild(list);

  const chipBtns = new Map<SecSeverity | 'all', HTMLButtonElement>();
  const mkChip = (key: SecSeverity | 'all', label: string) => {
    const btn = h('button', `sec-filter-chip${key === 'all' ? ' sec-filter-chip-all' : ` sec-filter-chip-${key}`}`, label);
    btn.type = 'button';
    btn.dataset.filter = key;
    btn.addEventListener('click', () => {
      if (key === 'all') active.clear();
      else if (active.has(key)) active.delete(key);
      else active.add(key);
      draw();
    });
    chipBtns.set(key, btn);
    chips.appendChild(btn);
  };
  mkChip('all', `Semua (${total})`);
  for (const sev of SEVERITY_ORDER) {
    if (counts[sev] > 0) mkChip(sev, `${SEVERITY_LABEL[sev]} (${counts[sev]})`);
  }

  function draw() {
    for (const [key, btn] of chipBtns) {
      const on = key === 'all' ? active.size === 0 : active.has(key);
      btn.setAttribute('aria-pressed', String(on));
      btn.classList.toggle('sec-filter-chip-on', on);
    }
    const shown = visibleFindings(report.findings, active);
    head.textContent = active.size === 0
      ? `${total} temuan — diurutkan dari yang paling berat, ketuk judul untuk membuka/menutup`
      : `${shown.length} dari ${total} temuan ditampilkan`;
    const note = filterNotice(active, shown.length, total);
    notice.hidden = note === null;
    notice.textContent = note ?? '';
    list.replaceChildren();
    if (shown.length === 0) {
      list.appendChild(h('p', 'sec-empty', 'Tidak ada temuan pada keparahan terpilih.'));
      return;
    }
    for (const f of shown) {
      const idx = sortedAll.indexOf(f);
      list.appendChild(renderFinding(f, {
        expanded: expanded.get(idx) ?? expandedByDefault(f.severity),
        onToggle: (open) => expanded.set(idx, open),
        onFindingClick: opts?.onFindingClick,
      }));
    }
  }
  draw();
}

function renderFinding(
  f: SecurityFinding,
  opts: {
    expanded: boolean;
    onToggle: (open: boolean) => void;
    onFindingClick?: (f: SecurityFinding) => void;
  },
): HTMLElement {
  const art = h('article', `sec-finding sec-finding-${f.severity}`);
  const head = h('div', 'sec-finding-head');
  const toggle = h('button', 'sec-finding-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', String(opts.expanded));
  toggle.appendChild(severityChip(f.severity));
  toggle.appendChild(h('span', 'sec-finding-title', f.title));
  if (f.standardRef) toggle.appendChild(h('span', 'sec-finding-ref', f.standardRef));
  toggle.appendChild(h('span', 'sec-finding-chevron', '▾'));
  head.appendChild(toggle);
  if (opts.onFindingClick && f.location?.line) {
    const jump = h('button', 'btn btn-sm sec-finding-jump', `Baris ${f.location.line} ↗`);
    jump.type = 'button';
    jump.title = `Lompat ke baris ${f.location.line} di input`;
    jump.addEventListener('click', () => opts.onFindingClick!(f));
    head.appendChild(jump);
  }
  art.appendChild(head);

  const body = h('div', 'sec-finding-body');
  body.hidden = !opts.expanded;
  toggle.addEventListener('click', () => {
    body.hidden = !body.hidden;
    toggle.setAttribute('aria-expanded', String(!body.hidden));
    opts.onToggle(!body.hidden);
  });
  if (f.location?.field) {
    body.appendChild(h('div', 'sec-finding-loc', `Lokasi: ${f.location.field}`));
  }
  if (f.evidenceMasked) {
    const ev = h('div', 'sec-evidence');
    ev.appendChild(h('span', 'sec-evidence-label', 'Bukti'));
    ev.appendChild(h('code', '', f.evidenceMasked));
    body.appendChild(ev);
  }
  body.appendChild(h('p', 'sec-finding-desc', f.description));
  const remed = h('p', 'sec-finding-remed');
  remed.appendChild(h('strong', '', 'Perbaikan: '));
  remed.appendChild(document.createTextNode(f.remediation));
  body.appendChild(remed);
  if (f.fixSnippet) {
    const fixWrap = h('div', 'sec-fix-wrap');
    fixWrap.appendChild(h('pre', 'sec-fix', f.fixSnippet));
    const copyBtn = h('button', 'btn btn-sm sec-copy', 'Salin perbaikan');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(f.fixSnippet ?? '');
      copyBtn.textContent = ok ? 'Disalin ✓' : 'Gagal menyalin';
      setTimeout(() => { copyBtn.textContent = 'Salin perbaikan'; }, 1500);
    });
    fixWrap.appendChild(copyBtn);
    body.appendChild(fixWrap);
  }
  art.appendChild(body);
  return art;
}

// renderHeaderCoverage (RETRO-6): matriks cakupan per-header headers-audit
// (ada kuat / ada lemah / hilang / tidak dikirim-benar) di atas temuan,
// pola renderCookieMatrix + sec-matrix-wrap (RETRO-1). Murni dari
// metadata.present + location.field temuan yang sudah ada.
export function renderHeaderCoverage(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const rows = headerCoverage(report);
  const strong = rows.filter((r) => r.status === 'ada-kuat' || r.status === 'absen-benar').length;
  container.appendChild(h('div', 'sec-findings-head',
    `Matriks cakupan header — ${strong} dari ${rows.length} header berstatus baik`));
  const label: Record<HeaderStatus, { text: string; cls: string }> = {
    'ada-kuat': { text: '✓ Ada — kuat', cls: 'sec-cell-pass' },
    'ada-lemah': { text: '⚠ Ada — lemah', cls: 'sec-cell-warn' },
    'hilang': { text: '✗ Hilang', cls: 'sec-cell-fail' },
    'absen-benar': { text: '✓ Tidak dikirim (benar)', cls: 'sec-cell-pass' },
  };
  const table = h('table', 'sec-matrix');
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of ['Header', 'Status', 'Terberat', 'Temuan terberat']) {
    headRow.appendChild(h('th', '', col));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  for (const r of rows) {
    const row = h('tr');
    row.dataset.headerField = r.field;
    row.dataset.headerStatus = r.status;
    row.appendChild(h('td', 'sec-matrix-name', r.name));
    row.appendChild(h('td', label[r.status].cls, label[r.status].text));
    const sevCell = h('td');
    if (r.worst) sevCell.appendChild(severityChip(r.worst));
    else sevCell.textContent = '—';
    row.appendChild(sevCell);
    row.appendChild(h('td', 'sec-matrix-note', r.count > 1 ? `${r.worstTitle} (+${r.count - 1} lagi)` : r.worstTitle));
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  container.appendChild(matrixWrap(table));
}

// initExportBar: tombol unduh JSON/Markdown/CSV + salin JSON.
// getReport mengembalikan laporan terbaru (atau undefined bila belum ada).
export function initExportBar(container: HTMLElement, getReport: () => SecAuditReport | undefined): void {
  container.replaceChildren();
  const mkBtn = (label: string, format: ExportFormat | 'copy'): HTMLButtonElement => {
    const btn = h('button', 'btn btn-sm', label);
    btn.type = 'button';
    btn.addEventListener('click', async () => {
      const report = getReport();
      if (!report) return;
      if (format === 'copy') {
        const ok = await copyText(JSON.stringify(report, null, 2));
        btn.textContent = ok ? 'JSON disalin ✓' : 'Gagal menyalin';
        setTimeout(() => { btn.textContent = 'Salin JSON'; }, 1500);
        return;
      }
      exportReport(report, format);
    });
    return btn;
  };
  container.appendChild(h('span', 'sec-export-label', 'Ekspor laporan (lokal):'));
  container.appendChild(mkBtn('Unduh JSON', 'json'));
  container.appendChild(mkBtn('Unduh Markdown', 'md'));
  container.appendChild(mkBtn('Unduh CSV', 'csv'));
  container.appendChild(mkBtn('Salin JSON', 'copy'));
}

// renderVerdictBanner: kartu putusan #155 (aman / perhatian / tidak-aman).
export function renderVerdictBanner(container: HTMLElement, verdict: string): void {
  container.replaceChildren();
  const map: Record<string, { cls: string; title: string; desc: string }> = {
    aman: {
      cls: 'sec-verdict-aman',
      title: 'Konfigurasi CORS aman',
      desc: 'Tidak ada misconfig berbahaya yang terdeteksi pada respons ini.',
    },
    perhatian: {
      cls: 'sec-verdict-perhatian',
      title: 'Perlu perhatian',
      desc: 'Ada konfigurasi CORS yang berisiko — tinjau temuan di bawah sebelum memakai respons ini lintas origin.',
    },
    'tidak-aman': {
      cls: 'sec-verdict-bahaya',
      title: 'Tidak aman — jangan dipakai apa adanya',
      desc: 'Ditemukan misconfig CORS kritis/berat. Perbaiki di server sebelum API ini dipanggil lintas origin dengan kredensial.',
    },
  };
  const v = map[verdict] ?? map.perhatian;
  const banner = h('div', `sec-verdict ${v.cls}`);
  banner.appendChild(h('div', 'sec-verdict-title', v.title));
  banner.appendChild(h('div', 'sec-verdict-desc', v.desc));
  container.appendChild(banner);
}

// renderCookieMatrix: matriks flag per cookie (#154) dari metadata.cookies.
export function renderCookieMatrix(container: HTMLElement, cookies: unknown): void {
  container.replaceChildren();
  if (!Array.isArray(cookies) || cookies.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada cookie untuk ditampilkan.'));
    return;
  }
  const table = h('table', 'sec-matrix');
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of ['Cookie', 'Secure', 'HttpOnly', 'SameSite', 'Prefix', 'Path', 'Domain']) {
    headRow.appendChild(h('th', '', col));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  for (const raw of cookies as Array<Record<string, unknown>>) {
    const row = h('tr');
    row.appendChild(h('td', 'sec-matrix-name', String(raw.name ?? '')));
    const flagCell = (ok: boolean): HTMLElement => {
      const td = h('td', ok ? 'sec-cell-pass' : 'sec-cell-fail', ok ? '✓ Ya' : '✗ Tidak');
      return td;
    };
    row.appendChild(flagCell(raw.secure === true));
    row.appendChild(flagCell(raw.httpOnly === true));
    const ss = String(raw.sameSite ?? '');
    row.appendChild(h('td', ss ? 'sec-cell-pass' : 'sec-cell-fail', ss ? ss : '✗ Tidak ada'));
    row.appendChild(h('td', '', String(raw.prefix ?? '—') || '—'));
    row.appendChild(h('td', '', String(raw.path ?? '—') || '—'));
    row.appendChild(h('td', '', String(raw.domain ?? '—') || '—'));
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  container.appendChild(table);
}

// renderSriResult: viewer #156 — baris hash per algoritma + tag
// <script>/<link> siap salin + banner hasil verifikasi.
export function renderSriResult(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const match = meta.match;
  if (typeof match === 'boolean') {
    const banner = h('div', `sec-verdict ${match ? 'sec-verdict-aman' : 'sec-verdict-bahaya'}`);
    banner.appendChild(h('div', 'sec-verdict-title', match ? 'Integrity COCOK — konten tidak berubah' : 'Integrity TIDAK COCOK — konten berubah / file salah'));
    banner.appendChild(h('div', 'sec-verdict-desc', match
      ? 'Hash konten sama dengan nilai integrity yang ditempel.'
      : 'Hash konten berbeda dari nilai integrity. Jangan pakai tag ini sebelum membuat ulang hash dari file yang benar.'));
    container.appendChild(banner);
  }
  const algos = ['sha256', 'sha384', 'sha512'] as const;
  const hashWrap = h('div', 'sec-tree');
  for (const a of algos) {
    const v = meta[a];
    if (typeof v !== 'string' || !v) continue;
    const row = h('div', 'sec-tree-row');
    row.appendChild(h('span', 'sec-tree-dir', a.toUpperCase()));
    const code = h('code', 'sec-tree-vals', v);
    row.appendChild(code);
    const copyBtn = h('button', 'btn btn-sm sec-copy', 'Salin');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(v);
      copyBtn.textContent = ok ? 'Disalin ✓' : 'Gagal';
      setTimeout(() => { copyBtn.textContent = 'Salin'; }, 1500);
    });
    row.appendChild(copyBtn);
    hashWrap.appendChild(row);
  }
  if (hashWrap.children.length > 0) container.appendChild(hashWrap);
  for (const [key, label] of [['tagScript', '<script>'], ['tagLink', '<link>']] as const) {
    const tag = meta[key];
    if (typeof tag !== 'string' || !tag) continue;
    const wrap = h('div', 'sec-fix-wrap');
    wrap.appendChild(h('span', 'sec-export-label', `Tag ${label} (sha384, siap tempel):`));
    wrap.appendChild(h('pre', 'sec-fix', tag));
    const copyBtn = h('button', 'btn btn-sm sec-copy', 'Salin tag');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(tag);
      copyBtn.textContent = ok ? 'Disalin ✓' : 'Gagal menyalin';
      setTimeout(() => { copyBtn.textContent = 'Salin tag'; }, 1500);
    });
    wrap.appendChild(copyBtn);
    container.appendChild(wrap);
  }
}

// renderDirectiveTree: pohon direktif CSP (#152) dari metadata.directives.
export function renderDirectiveTree(container: HTMLElement, directives: unknown): void {
  container.replaceChildren();
  if (typeof directives !== 'object' || directives === null || Object.keys(directives as object).length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada direktif yang terurai.'));
    return;
  }
  const list = h('div', 'sec-tree');
  for (const [name, values] of Object.entries(directives as Record<string, string[]>)) {
    const row = h('div', 'sec-tree-row');
    row.appendChild(h('span', 'sec-tree-dir', name));
    const vals = h('span', 'sec-tree-vals');
    vals.textContent = (values ?? []).join(' ');
    row.appendChild(vals);
    list.appendChild(row);
  }
  container.appendChild(list);
}

// renderTraceFrames: frame terpetakan #158 (frame mentah → lokasi asli).
export function renderTraceFrames(
  container: HTMLElement,
  frames: Array<{ raw: string; fnName: string; genLine: number; genColumn: number; source: string | null; line: number | null; column: number | null; name: string | null; mapped: boolean }>,
  onFrameClick?: (frame: { source: string; line: number; column: number }) => void,
): void {
  container.replaceChildren();
  const mappedCount = frames.filter((f) => f.mapped).length;
  const chips = h('div', 'sec-chips');
  chips.appendChild(h('span', 'sec-chip sec-chip-info', `Frame: ${frames.length}`));
  chips.appendChild(h('span', `sec-chip ${mappedCount === frames.length ? 'sec-chip-pass' : 'sec-chip-medium'}`, `Terpetakan: ${mappedCount}`));
  container.appendChild(chips);
  if (frames.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada frame yang bisa dipetakan — tempel stack trace dan unggah berkas .map.'));
    return;
  }
  const table = h('table', 'sec-matrix');
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of ['#', 'Fungsi', 'Lokasi hasil build', 'Lokasi asli']) {
    headRow.appendChild(h('th', '', col));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  for (const f of frames) {
    const row = h('tr');
    row.appendChild(h('td', '', String(f.index + 1)));
    row.appendChild(h('td', 'sec-matrix-name', f.fnName || '—'));
    row.appendChild(h('td', '', `${f.genLine}:${f.genColumn}`));
    if (f.mapped && f.source !== null && f.line !== null && f.column !== null) {
      const cell = h('td', 'sec-cell-pass');
      const loc = `${f.source}:${f.line}:${f.column}`;
      if (onFrameClick) {
        const btn = h('button', 'sec-link-btn', loc);
        btn.type = 'button';
        const src = f.source; const ln = f.line; const col = f.column;
        btn.addEventListener('click', () => onFrameClick({ source: src, line: ln, column: col }));
        cell.appendChild(btn);
      } else {
        cell.appendChild(h('code', '', loc));
      }
      if (f.name) {
        cell.appendChild(h('span', 'sec-cell-sub', ` (${f.name})`));
      }
      row.appendChild(cell);
    } else {
      row.appendChild(h('td', 'sec-cell-fail', 'Tidak terpetakan'));
    }
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  container.appendChild(table);
}

// ---------- SEC-3 ----------

// renderHarTable: tabel entri #153 dari metadata.entriesList + ringkasan.
export function renderHarTable(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const chips = h('div', 'sec-chips');
  const total = typeof meta.entries === 'number' ? meta.entries : 0;
  chips.appendChild(h('span', 'sec-chip sec-chip-info', `Entri: ${total}`));
  chips.appendChild(h('span', 'sec-chip sec-chip-info', `Pihak pertama: ${String(meta.firstParty ?? '—')}`));
  const third = Array.isArray(meta.thirdParty) ? (meta.thirdParty as string[]) : [];
  chips.appendChild(h('span', `sec-chip ${third.length > 0 ? 'sec-chip-medium' : 'sec-chip-pass'}`, `Pihak ketiga: ${third.length}`));
  chips.appendChild(h('span', `sec-chip ${(typeof meta.httpCount === 'number' && meta.httpCount > 0) ? 'sec-chip-medium' : 'sec-chip-pass'}`, `HTTP: ${String(meta.httpCount ?? 0)}`));
  const skipped = typeof meta.bodySkippedBytes === 'number' ? meta.bodySkippedBytes : 0;
  chips.appendChild(h('span', 'sec-chip sec-chip-info', `Isi respons dilewati: ${formatSkippedBytes(skipped)}`));
  container.appendChild(chips);
  if (meta.bodyInspected !== true) {
    const note = h('p', 'sec-empty', 'Isi respons (response.content.text) sengaja TIDAK dibaca — audit hanya memeriksa header, cookie, dan URL agar HAR besar tidak membebani memori. Aktifkan "Periksa isi respons (≤512 KB/entri)" bila ingin memindai body juga.');
    container.appendChild(note);
  }
  const entries = Array.isArray(meta.entriesList) ? (meta.entriesList as Array<Record<string, unknown>>) : [];
  if (entries.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada entri untuk ditampilkan.'));
    return;
  }
  const shown = entries.slice(0, 200);
  const table = h('table', 'sec-matrix');
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of ['#', 'Metode', 'URL', 'Status', 'Ukuran', 'Waktu']) {
    headRow.appendChild(h('th', '', col));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  for (const e of shown) {
    const row = h('tr');
    row.appendChild(h('td', '', String(e.index ?? '')));
    row.appendChild(h('td', '', String(e.method ?? '')));
    const urlCell = h('td', 'sec-matrix-name');
    urlCell.appendChild(h('code', '', String(e.url ?? '')));
    row.appendChild(urlCell);
    row.appendChild(h('td', '', String(e.status ?? '')));
    row.appendChild(h('td', '', typeof e.size === 'number' ? formatBytesShort(e.size) : '—'));
    row.appendChild(h('td', '', typeof e.timeMs === 'number' ? `${Math.round(e.timeMs)} ms` : '—'));
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  container.appendChild(matrixWrap(table));
  if (entries.length > shown.length) {
    container.appendChild(h('p', 'sec-empty', `Menampilkan ${shown.length} dari ${entries.length} entri — unduh laporan JSON/CSV untuk daftar lengkap.`));
  }
}

function formatSkippedBytes(n: number): string {
  if (n < 0) return 'ukuran tak diketahui';
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${n} B`;
}

function formatBytesShort(n: number): string {
  if (n < 0) return '—';
  return formatSkippedBytes(n);
}

// renderSbomTree: lencana format + ringkasan lisensi + tabel komponen #159.
export function renderSbomTree(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const chips = h('div', 'sec-chips');
  chips.appendChild(h('span', 'sec-chip sec-chip-info', `Format: ${String(meta.format ?? '—')}`));
  if (meta.specVersion) chips.appendChild(h('span', 'sec-chip sec-chip-info', `Versi: ${String(meta.specVersion)}`));
  chips.appendChild(h('span', 'sec-chip sec-chip-info', `Komponen: ${String(meta.total ?? 0)}`));
  chips.appendChild(h('span', `sec-chip ${(typeof meta.missingLicense === 'number' && meta.missingLicense > 0) ? 'sec-chip-high' : 'sec-chip-pass'}`, `Tanpa lisensi: ${String(meta.missingLicense ?? 0)}`));
  chips.appendChild(h('span', `sec-chip ${(typeof meta.copyleft === 'number' && meta.copyleft > 0) ? 'sec-chip-medium' : 'sec-chip-pass'}`, `Copyleft: ${String(meta.copyleft ?? 0)}`));
  chips.appendChild(h('span', `sec-chip ${(typeof meta.noHash === 'number' && meta.noHash > 0) ? 'sec-chip-medium' : 'sec-chip-pass'}`, `Tanpa hash: ${String(meta.noHash ?? 0)}`));
  container.appendChild(chips);
  const licenses = (meta.licenses ?? {}) as Record<string, number>;
  const licNames = Object.keys(licenses);
  if (licNames.length > 0) {
    const licWrap = h('div', 'sec-tree');
    for (const name of licNames.sort((a, b) => licenses[b] - licenses[a])) {
      const row = h('div', 'sec-tree-row');
      row.appendChild(h('span', 'sec-tree-dir', name));
      row.appendChild(h('span', 'sec-tree-vals', `${licenses[name]} komponen`));
      licWrap.appendChild(row);
    }
    container.appendChild(licWrap);
  }
  const comps = Array.isArray(meta.components) ? (meta.components as Array<Record<string, unknown>>) : [];
  if (comps.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada komponen untuk ditampilkan.'));
    return;
  }
  const table = h('table', 'sec-matrix');
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of ['Komponen', 'Versi', 'Lisensi', 'Hash', 'PURL']) {
    headRow.appendChild(h('th', '', col));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  for (const c of comps.slice(0, 200)) {
    const row = h('tr');
    row.appendChild(h('td', 'sec-matrix-name', String(c.name ?? '')));
    row.appendChild(h('td', '', String(c.version ?? '—') || '—'));
    row.appendChild(h('td', '', String(c.licenses ?? '—') || '—'));
    const hashes = Array.isArray(c.hashes) ? (c.hashes as string[]) : [];
    row.appendChild(h('td', '', hashes.length > 0 ? hashes.join(', ') : '—'));
    row.appendChild(h('td', '', String(c.purl ?? '—') || '—'));
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  container.appendChild(matrixWrap(table));
  if (comps.length > 200) {
    container.appendChild(h('p', 'sec-empty', `Menampilkan 200 dari ${comps.length} komponen — unduh laporan JSON/CSV untuk daftar lengkap.`));
  }
}

// renderLockfileTable: ringkasan jenis + tabel paket #160.
export function renderLockfileTable(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const chips = h('div', 'sec-chips');
  chips.appendChild(h('span', 'sec-chip sec-chip-info', `Jenis: ${String(meta.kind ?? '—')}`));
  chips.appendChild(h('span', 'sec-chip sec-chip-info', `Paket: ${String(meta.total ?? 0)}`));
  const http = Array.isArray(meta.httpUrls) ? (meta.httpUrls as string[]) : [];
  chips.appendChild(h('span', `sec-chip ${http.length > 0 ? 'sec-chip-high' : 'sec-chip-pass'}`, `URL HTTP: ${http.length}`));
  const missing = Array.isArray(meta.missingIntegrity) ? (meta.missingIntegrity as string[]) : [];
  chips.appendChild(h('span', `sec-chip ${missing.length > 0 ? 'sec-chip-medium' : 'sec-chip-pass'}`, `Tanpa integrity: ${missing.length}`));
  const unpinned = Array.isArray(meta.unpinned) ? (meta.unpinned as string[]) : [];
  if (unpinned.length > 0) chips.appendChild(h('span', 'sec-chip sec-chip-medium', `Tidak di-pin: ${unpinned.length}`));
  container.appendChild(chips);
  const pkgs = Array.isArray(meta.packages) ? (meta.packages as Array<Record<string, unknown>>) : [];
  if (pkgs.length === 0) {
    if (unpinned.length > 0) {
      const list = h('div', 'sec-tree');
      for (const u of unpinned.slice(0, 100)) {
        const row = h('div', 'sec-tree-row');
        row.appendChild(h('span', 'sec-tree-dir', 'Tidak di-pin'));
        row.appendChild(h('span', 'sec-tree-vals', u));
        list.appendChild(row);
      }
      container.appendChild(list);
    } else {
      container.appendChild(h('p', 'sec-empty', 'Tidak ada paket untuk ditampilkan.'));
    }
    return;
  }
  const table = h('table', 'sec-matrix');
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of ['Paket', 'Versi', 'Resolved', 'Integrity']) {
    headRow.appendChild(h('th', '', col));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  for (const p of pkgs.slice(0, 200)) {
    const row = h('tr');
    row.appendChild(h('td', 'sec-matrix-name', String(p.name ?? '')));
    row.appendChild(h('td', '', String(p.version ?? '—') || '—'));
    const res = String(p.resolved ?? '');
    row.appendChild(h('td', '', res ? truncateText(res, 60) : '—'));
    const integ = String(p.integrity ?? '');
    row.appendChild(h('td', integ ? 'sec-cell-pass' : 'sec-cell-fail', integ ? truncateText(integ, 24) : '✗ Tidak ada'));
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  container.appendChild(matrixWrap(table));
  if (pkgs.length > 200) {
    container.appendChild(h('p', 'sec-empty', `Menampilkan 200 dari ${pkgs.length} paket — unduh laporan JSON/CSV untuk daftar lengkap.`));
  }
}

function truncateText(s: string, n: number): string {
  if (s.length <= n) return s;
  return s.slice(0, n) + '…';
}

// renderCertChain: kartu per sertifikat #162.
export function renderCertChain(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const certs = Array.isArray(meta.certs) ? (meta.certs as Array<Record<string, unknown>>) : [];
  if (certs.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada sertifikat untuk ditampilkan.'));
    return;
  }
  certs.forEach((c, i) => {
    const card = h('div', 'sec-tree');
    const head = h('div', 'sec-tree-row');
    head.appendChild(h('span', 'sec-tree-dir', `Sertifikat #${i + 1}${c.isCA === true ? ' (CA)' : ''}${c.selfSigned === true ? ' · self-signed' : ''}`));
    head.appendChild(h('span', 'sec-tree-vals', String(c.subject ?? '')));
    card.appendChild(head);
    const rows: Array<[string, string]> = [
      ['Issuer', String(c.issuer ?? '—')],
      ['Berlaku', `${String(c.notBeforeUTC ?? '—')} → ${String(c.notAfterUTC ?? '—')}`],
      ['Berlaku (WIB)', `${String(c.notBeforeWIB ?? '—')} → ${String(c.notAfterWIB ?? '—')}`],
      ['Sisa hari', typeof c.daysLeft === 'number' ? `${c.daysLeft} hari` : '—'],
      ['Kunci', `${String(c.keyAlgo ?? '—')}${typeof c.keyBits === 'number' && c.keyBits > 0 ? ` ${c.keyBits}-bit` : ''}`],
      ['Tanda tangan', String(c.sigAlgo ?? '—')],
      ['Serial', String(c.serial ?? '—')],
      ['Fingerprint SHA-256', truncateText(String(c.fingerprint ?? ''), 32)],
    ];
    for (const [k, v] of rows) {
      const row = h('div', 'sec-tree-row');
      row.appendChild(h('span', 'sec-tree-dir', k));
      row.appendChild(h('span', 'sec-tree-vals', v));
      card.appendChild(row);
    }
    const sans = Array.isArray(c.sans) ? (c.sans as string[]) : [];
    const sanRow = h('div', 'sec-tree-row');
    sanRow.appendChild(h('span', 'sec-tree-dir', 'SAN'));
    sanRow.appendChild(h('span', 'sec-tree-vals', sans.length > 0 ? sans.join(', ') : '— (tidak ada)'));
    card.appendChild(sanRow);
    container.appendChild(card);
  });
  const note = h('p', 'sec-empty', 'Verifikasi rantai di sini memeriksa tanda tangan antar-sertifikat dalam berkas, bukan validasi trust store sistem (tidak tersedia di browser).');
  container.appendChild(note);
}

// renderSamlSummary: kartu ringkasan assertion #164.
export function renderSamlSummary(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const card = h('div', 'sec-tree');
  const rows: Array<[string, string]> = [
    ['Encoding input', String(meta.encoding ?? '—')],
    ['Issuer', String(meta.issuer ?? '—')],
    ['NameID (tersamar)', String(meta.nameIDMasked ?? '—')],
    ['Format NameID', String(meta.nameIDFormat ?? '—') || '—'],
    ['Audience', String(meta.audience ?? '—')],
    ['NotBefore', String(meta.notBefore ?? '—') || '—'],
    ['NotOnOrAfter', String(meta.notOnOrAfter ?? '—') || '—'],
    ['Status', String(meta.statusCode ?? '—')],
    ['Tanda tangan', meta.hasSignature === true ? 'Ada' : 'Tidak ada'],
    ['SignatureMethod', String(meta.sigMethod ?? '—') || '—'],
    ['DigestMethod', String(meta.digestMethod ?? '—') || '—'],
    ['Assertion terenkripsi', meta.encrypted === true ? 'Ya' : 'Tidak'],
    ['Jumlah Assertion', String(meta.assertions ?? 0)],
    ['Destination', String(meta.destination ?? '—') || '—'],
  ];
  for (const [k, v] of rows) {
    const row = h('div', 'sec-tree-row');
    row.appendChild(h('span', 'sec-tree-dir', k));
    row.appendChild(h('span', 'sec-tree-vals', v));
    card.appendChild(row);
  }
  container.appendChild(card);
  const attrs = Array.isArray(meta.attributes) ? (meta.attributes as Array<Record<string, unknown>>) : [];
  if (attrs.length > 0) {
    const head = h('div', 'sec-findings-head', `Atribut (${attrs.length}) — hanya nama, nilai tidak ditampilkan`);
    container.appendChild(head);
    const list = h('div', 'sec-tree');
    for (const a of attrs) {
      const row = h('div', 'sec-tree-row');
      row.appendChild(h('span', 'sec-tree-dir', String(a.name ?? '')));
      row.appendChild(h('span', 'sec-tree-vals', `${String(a.values ?? 0)} nilai`));
      list.appendChild(row);
    }
    container.appendChild(list);
  }
  const pretty = typeof meta.prettyXml === 'string' ? meta.prettyXml : '';
  if (pretty) {
    const head = h('div', 'sec-findings-head', 'XML terformat');
    container.appendChild(head);
    const wrap = h('div', 'sec-fix-wrap');
    wrap.appendChild(h('pre', 'sec-fix', pretty));
    const copyBtn = h('button', 'btn btn-sm sec-copy', 'Salin XML');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(pretty);
      copyBtn.textContent = ok ? 'Disalin ✓' : 'Gagal menyalin';
      setTimeout(() => { copyBtn.textContent = 'Salin XML'; }, 1500);
    });
    wrap.appendChild(copyBtn);
    container.appendChild(wrap);
  }
  const note = h('p', 'sec-empty', 'Tool ini memeriksa keberadaan tanda tangan, BUKAN memverifikasi tanda tangan secara kriptografis. Validasi tanda tangan harus dilakukan service provider Anda dengan kunci publik IdP.');
  container.appendChild(note);
}

// offsetOf: offset byte dari (baris, kolom) 1-based di dalam teks.
function offsetOf(text: string, line: number, column: number): number {
  const lines = text.split('\n');
  let off = 0;
  for (let i = 0; i < Math.min(line - 1, lines.length); i++) off += lines[i].length + 1;
  return off + Math.max(0, column - 1);
}

// renderSecretMatches: tabel temuan #157 — nilai tersamar secara default
// + tombol "Tampilkan" per baris. Nilai asli TIDAK ada di laporan; reveal
// mengambil irisan dari teks input lokal (hanya di memori halaman).
export function renderSecretMatches(container: HTMLElement, report: SecAuditReport, inputText: string): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const matches = Array.isArray(meta.matches) ? (meta.matches as Array<Record<string, unknown>>) : [];
  const redacted = typeof meta.redacted === 'string' ? meta.redacted : '';
  const head = h('div', 'sec-findings-head', `${matches.length} secret terdeteksi — nilai tersamar secara default`);
  container.appendChild(head);
  if (matches.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada secret terdeteksi pada masukan ini.'));
    return;
  }
  const table = h('table', 'sec-matrix');
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of ['Baris', 'Jenis', 'Nilai (tersamar)', 'Entropi', '']) {
    headRow.appendChild(h('th', '', col));
  }
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  for (const m of matches) {
    const row = h('tr');
    const line = typeof m.line === 'number' ? m.line : 0;
    const col = typeof m.column === 'number' ? m.column : 0;
    row.appendChild(h('td', 'sec-matrix-name', `${line}:${col}`));
    row.appendChild(h('td', '', String(m.type ?? '')));
    const masked = String(m.masked ?? '');
    const valCell = h('td', 'sec-matrix-name');
    const code = h('code', '', masked);
    valCell.appendChild(code);
    row.appendChild(valCell);
    row.appendChild(h('td', '', typeof m.entropy === 'number' ? m.entropy.toFixed(1) : '—'));
    const actCell = h('td');
    const revealBtn = h('button', 'btn btn-sm sec-copy', 'Tampilkan');
    revealBtn.type = 'button';
    let shown = false;
    revealBtn.addEventListener('click', () => {
      shown = !shown;
      if (shown) {
        const len = typeof m.length === 'number' ? m.length : 0;
        const full = inputText.slice(offsetOf(inputText, line, col), offsetOf(inputText, line, col) + len);
        code.textContent = full || masked;
        revealBtn.textContent = 'Sembunyikan';
      } else {
        code.textContent = masked;
        revealBtn.textContent = 'Tampilkan';
      }
    });
    actCell.appendChild(revealBtn);
    row.appendChild(actCell);
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  container.appendChild(table);
  if (redacted) {
    const wrap = h('div', 'sec-fix-wrap');
    wrap.appendChild(h('span', 'sec-export-label', 'Versi teredaksi (aman dibagikan):'));
    const copyBtn = h('button', 'btn btn-sm sec-copy', 'Salin versi teredaksi');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(redacted);
      copyBtn.textContent = ok ? 'Disalin ✓' : 'Gagal menyalin';
      setTimeout(() => { copyBtn.textContent = 'Salin versi teredaksi'; }, 1500);
    });
    wrap.appendChild(copyBtn);
    container.appendChild(wrap);
  }
}

// renderRedactResult: Diff Preview #161 — asli vs teredaksi berdampingan
// + chip hitungan per jenis.
export function renderRedactResult(container: HTMLElement, report: SecAuditReport, inputText: string): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const redacted = typeof meta.redacted === 'string' ? meta.redacted : '';
  const total = typeof meta.totalRedactions === 'number' ? meta.totalRedactions : 0;
  const counts = (meta.counts ?? {}) as Record<string, number>;
  const head = h('div', 'sec-findings-head', total > 0
    ? `${total} redaksi diterapkan`
    : 'Tidak ada redaksi — tidak ada PII/rahasia terdeteksi');
  container.appendChild(head);
  const chips = h('div', 'sec-chips');
  for (const [type, n] of Object.entries(counts)) {
    chips.appendChild(h('span', 'sec-chip sec-chip-medium', `${type}: ${n}`));
  }
  if (chips.children.length > 0) container.appendChild(chips);
  const diff = h('div', 'sec-diff');
  const left = h('div', 'sec-diff-pane');
  left.appendChild(h('div', 'sec-diff-head', 'Asli'));
  left.appendChild(h('pre', 'sec-diff-pre', inputText));
  const right = h('div', 'sec-diff-pane');
  right.appendChild(h('div', 'sec-diff-head', 'Teredaksi'));
  right.appendChild(h('pre', 'sec-diff-pre', redacted));
  diff.appendChild(left);
  diff.appendChild(right);
  container.appendChild(diff);
  const copyBtn = h('button', 'btn btn-sm sec-copy', 'Salin hasil teredaksi');
  copyBtn.type = 'button';
  copyBtn.addEventListener('click', async () => {
    const ok = await copyText(redacted);
    copyBtn.textContent = ok ? 'Disalin ✓' : 'Gagal menyalin';
    setTimeout(() => { copyBtn.textContent = 'Salin hasil teredaksi'; }, 1500);
  });
  container.appendChild(copyBtn);
}

// renderEmailGrader: kartu Policy Grader #163 dari metadata + callout
// deprecation RFC 9989 bila ada temuan DMARC-*-DEPRECATED.
export function renderEmailGrader(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const kind = typeof meta.kind === 'string' ? meta.kind : '';
  const rows: Array<[string, string]> = [];
  if (kind === 'spf') {
    rows.push(['Lookup DNS', `${String(meta.lookups ?? '?')} / 10 (batas RFC 7208)`]);
  } else if (kind === 'dmarc') {
    rows.push(['Mode kebijakan', String(meta.mode ?? '—')]);
    rows.push(['Kebijakan p=', String(meta.policy ?? '—')]);
    const tags = (meta.tags ?? {}) as Record<string, string>;
    const shown = ['sp', 'np', 'psd', 't', 'rua', 'ruf', 'adkim', 'aspf']
      .filter((t) => tags[t] !== undefined)
      .map((t) => `${t}=${tags[t]}`);
    if (shown.length > 0) rows.push(['Tag lain', shown.join(' · ')]);
  } else if (kind === 'dkim') {
    rows.push(['Algoritma kunci', String(meta.keyType ?? '—')]);
  } else if (kind === 'mta-sts') {
    rows.push(['Mode', String(meta.mode ?? '—')]);
    rows.push(['Entri mx:', String(meta.mxCount ?? '?')]);
  }
  if (rows.length > 0) {
    const card = h('div', 'sec-tree');
    for (const [k, v] of rows) {
      const row = h('div', 'sec-tree-row');
      row.appendChild(h('span', 'sec-tree-dir', k));
      row.appendChild(h('span', 'sec-tree-vals', v));
      card.appendChild(row);
    }
    container.appendChild(card);
  }
  const deprecated = report.findings.filter((f) => f.id.includes('DEPRECATED'));
  if (deprecated.length > 0) {
    const callout = h('div', 'sec-verdict sec-verdict-perhatian');
    callout.appendChild(h('div', 'sec-verdict-title', 'Tag historic (deprecated) — RFC 9989, Mei 2026'));
    const desc = h('div', 'sec-verdict-desc');
    desc.textContent = deprecated.map((f) => f.title).join(' · ') + '. Tag pct=/rf=/ri= sudah dihapus dari DMARC; hapus dari record Anda.';
    callout.appendChild(desc);
    container.appendChild(callout);
  }
  if (rows.length === 0 && deprecated.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada ringkasan kebijakan untuk record ini.'));
  }
}

// renderSecurityTxtStatus: status kedaluwarsa + PGP #166 dari metadata.
export function renderSecurityTxtStatus(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  const days = typeof meta.expiresDays === 'number' ? meta.expiresDays : -1;
  const signed = meta.signed === true;
  const chips = h('div', 'sec-chips');
  if (days < 0) {
    chips.appendChild(h('span', 'sec-chip sec-chip-high', 'Expires: tidak valid / tidak ada'));
  } else if (days > 365) {
    chips.appendChild(h('span', 'sec-chip sec-chip-high', `Expires: ${days} hari lagi (melebihi batas 1 tahun)`));
  } else if (days < 30) {
    chips.appendChild(h('span', 'sec-chip sec-chip-medium', `Expires: ${days} hari lagi — segera perbarui`));
  } else {
    chips.appendChild(h('span', 'sec-chip sec-chip-pass', `Expires: ${days} hari lagi`));
  }
  chips.appendChild(h('span', `sec-chip ${signed ? 'sec-chip-pass' : 'sec-chip-info'}`, signed ? 'Ditandatangani PGP' : 'Tanpa tanda tangan PGP'));
  const contacts = typeof meta.contactCount === 'number' ? meta.contactCount : 0;
  chips.appendChild(h('span', 'sec-chip sec-chip-info', `Contact: ${contacts}`));
  container.appendChild(chips);
}
