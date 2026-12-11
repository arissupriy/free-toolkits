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
import {
  harFacets, harFilterEntries, harFindingsForEntry, harParty, harIsHttp, harStatusClass,
  HAR_FILTER_EMPTY, sbomFlags, sbomFilter, sbomDupKeys, sbomFindingsFor, SBOM_FLAG_LABEL,
  lockIssues, lockFilter, lockDupNames, lockFindingsFor, LOCK_ISSUE_LABEL,
  samlPipeline, samlVerdicts, samlLiveProbe, samlFindingLine, maskSamlSnippet,
} from './retro12-model.ts';
import type { HarEntry, HarFilter, SbomComponent, LockPackage, SamlStep } from './retro12-model.ts';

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
  opts?: {
    onFindingClick?: (f: SecurityFinding) => void;
    // RETRO-12 (SAML): label tombol lompat kustom; null = tanpa tombol.
    // Tanpa jumpLabel, perilaku lama: tombol "Baris N" bila location.line.
    jumpLabel?: (f: SecurityFinding) => string | null;
  },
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
        jumpLabel: opts?.jumpLabel,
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
    jumpLabel?: (f: SecurityFinding) => string | null;
  },
): HTMLElement {
  const art = h('article', `sec-finding sec-finding-${f.severity}`);
  // RETRO-12: penanda agar baris tabel (lockfile) dapat menyorot temuan.
  art.dataset.findingId = f.id;
  if (f.location?.field) art.dataset.findingLocation = f.location.field;
  const head = h('div', 'sec-finding-head');
  const toggle = h('button', 'sec-finding-toggle');
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', String(opts.expanded));
  toggle.appendChild(severityChip(f.severity));
  toggle.appendChild(h('span', 'sec-finding-title', f.title));
  if (f.standardRef) toggle.appendChild(h('span', 'sec-finding-ref', f.standardRef));
  toggle.appendChild(h('span', 'sec-finding-chevron', '▾'));
  head.appendChild(toggle);
  const jumpText = opts.jumpLabel
    ? opts.jumpLabel(f)
    : (f.location?.line ? `Baris ${f.location.line} ↗` : null);
  if (opts.onFindingClick && jumpText) {
    const jump = h('button', 'btn btn-sm sec-finding-jump', jumpText);
    jump.type = 'button';
    jump.title = f.location?.line
      ? `Lompat ke baris ${f.location.line} di input`
      : 'Sorot baris terkait';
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

// ---------- SEC-3 + RETRO-12 (AppSec B) ----------
// Filter chip, baris ketuk, dan sheet detail adalah presentasi saja:
// laporan + ekspor tetap utuh, nilai termasking tak pernah dibuka (R-06).

function filterChip(
  label: string,
  on: boolean,
  onClick: () => void,
  datasetKey?: string,
): HTMLButtonElement {
  const btn = h('button', 'sec-filter-chip', label);
  btn.type = 'button';
  btn.setAttribute('aria-pressed', String(on));
  btn.classList.toggle('sec-filter-chip-on', on);
  if (datasetKey) btn.dataset.filterChip = datasetKey;
  btn.addEventListener('click', onClick);
  return btn;
}

function chipGroup(label: string): HTMLElement {
  const wrap = h('div', 'r12-filter-group');
  wrap.appendChild(h('span', 'r12-filter-label', label));
  const chips = h('div', 'sec-filter-chips r12-filter-chips');
  chips.setAttribute('role', 'group');
  chips.setAttribute('aria-label', `Filter ${label.toLowerCase()}`);
  wrap.appendChild(chips);
  return wrap;
}

function chipsOf(group: HTMLElement): HTMLElement {
  return group.querySelector<HTMLElement>('.sec-filter-chips')!;
}

// Sheet detail dinamis (pola BottomSheet design/: statis desktop,
// meluncur dari bawah ≤860px). Satu markup, konten diisi per baris.
interface SecSheet {
  open: (title: string, build: (body: HTMLElement) => void, trigger?: HTMLElement) => void;
}

function createSecSheet(container: HTMLElement): SecSheet {
  const wrap = h('div', 'dsg-sheet-wrap r12-sheet-wrap');
  wrap.hidden = true;
  const panel = h('section', 'dsg-sheet r12-sheet');
  panel.setAttribute('aria-label', 'Detail');
  const head = h('div', 'dsg-sheet-head');
  const title = h('h3', 'dsg-sheet-title');
  const close = h('button', 'dsg-sheet-close r12-sheet-close', '✕');
  close.type = 'button';
  close.setAttribute('aria-label', 'Tutup detail');
  head.appendChild(title);
  head.appendChild(close);
  const body = h('div', 'dsg-sheet-body r12-sheet-body');
  panel.appendChild(head);
  panel.appendChild(body);
  wrap.appendChild(panel);
  container.appendChild(wrap);
  let lastTrigger: HTMLElement | undefined;
  const doClose = () => {
    wrap.dataset.open = '';
    wrap.hidden = true;
    lastTrigger?.focus({ preventScroll: true });
  };
  close.addEventListener('click', doClose);
  wrap.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') doClose();
  });
  return {
    open(t, build, trigger) {
      title.textContent = t;
      body.replaceChildren();
      build(body);
      lastTrigger = trigger;
      wrap.hidden = false;
      // Paksa reflow agar transisi sheet mobile berjalan dari tertutup.
      void wrap.offsetHeight;
      wrap.dataset.open = '1';
      close.focus({ preventScroll: true });
    },
  };
}

function sheetRows(body: HTMLElement, rows: Array<[string, string]>): void {
  const dl = h('dl', 'r12-detail-rows');
  for (const [k, v] of rows) {
    const row = h('div', 'r12-detail-row');
    row.appendChild(h('dt', '', k));
    row.appendChild(h('dd', '', v));
    dl.appendChild(row);
  }
  body.appendChild(dl);
}

function sheetFindings(
  body: HTMLElement,
  findings: SecurityFinding[],
  emptyText: string,
): void {
  body.appendChild(h('h4', 'r12-sheet-subhead', `Temuan terkait (${findings.length})`));
  if (findings.length === 0) {
    body.appendChild(h('p', 'sec-empty', emptyText));
    return;
  }
  for (const f of findings) {
    const item = h('div', 'r12-sheet-finding');
    const head = h('div', 'r12-sheet-finding-head');
    head.appendChild(severityChip(f.severity));
    head.appendChild(h('span', '', f.title));
    item.appendChild(head);
    if (f.evidenceMasked) {
      const ev = h('div', 'sec-evidence');
      ev.appendChild(h('span', 'sec-evidence-label', 'Bukti'));
      ev.appendChild(h('code', '', f.evidenceMasked));
      item.appendChild(ev);
    }
    body.appendChild(item);
  }
}

function detailButton(label: string, aria: string, onClick: (btn: HTMLButtonElement) => void): HTMLButtonElement {
  const btn = h('button', 'btn btn-sm r12-row-btn', label);
  btn.type = 'button';
  btn.setAttribute('aria-label', aria);
  btn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    onClick(btn);
  });
  return btn;
}

function matrixTable(cols: string[], cls = ''): { table: HTMLElement; tbody: HTMLElement } {
  const table = h('table', `sec-matrix ${cls}`.trim());
  const thead = h('thead');
  const headRow = h('tr');
  for (const col of cols) headRow.appendChild(h('th', '', col));
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = h('tbody');
  table.appendChild(tbody);
  return { table, tbody };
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

function truncateText(s: string, n: number): string {
  if (s.length <= n) return s;
  return s.slice(0, n) + '…';
}

// renderHarTable (RETRO-12): linimasa permintaan — chip filter
// metode/kelas status/pihak/HTTP + baris ketuk membuka sheet detail
// (fakta entri + temuan header/cookie terkait, bukti tetap termasking).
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
    container.appendChild(h('p', 'sec-empty', 'Isi respons (response.content.text) sengaja TIDAK dibaca — audit hanya memeriksa header, cookie, dan URL agar HAR besar tidak membebani memori. Aktifkan "Periksa isi respons (≤512 KB/entri)" bila ingin memindai body juga.'));
  }
  const entries = Array.isArray(meta.entriesList) ? (meta.entriesList as HarEntry[]) : [];
  if (entries.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada entri untuk ditampilkan.'));
    return;
  }
  const firstParty = String(meta.firstParty ?? '');
  const facets = harFacets(entries, firstParty);
  const filter: HarFilter = { ...HAR_FILTER_EMPTY };

  const filtersBox = h('div', 'r12-filters');
  container.appendChild(filtersBox);
  const readout = h('p', 'r12-readout');
  readout.setAttribute('aria-live', 'polite');
  container.appendChild(readout);
  const tableBox = h('div');
  container.appendChild(tableBox);
  const sheet = createSecSheet(container);
  let selectedIndex: number | null = null;

  function openDetail(e: HarEntry, trigger?: HTMLElement) {
    selectedIndex = typeof e.index === 'number' ? e.index : null;
    drawRows();
    const findings = harFindingsForEntry(report.findings, Number(e.index ?? 0));
    sheet.open(`Entri #${String(e.index ?? '—')} — ${String(e.method ?? '')} ${String(e.status ?? '')}`, (body) => {
      sheetRows(body, [
        ['Host', String(e.host ?? '—') || '—'],
        ['Pihak', harParty(e, firstParty) === 'ketiga' ? 'Ketiga' : 'Pertama'],
        ['Skema', harIsHttp(e) ? 'HTTP (tanpa enkripsi)' : 'HTTPS'],
        ['URL (tersamar)', String(e.url ?? '—')],
        ['Ukuran respons', typeof e.size === 'number' ? formatBytesShort(e.size) : '—'],
        ['Waktu', typeof e.timeMs === 'number' ? `${Math.round(e.timeMs)} ms` : '—'],
      ]);
      sheetFindings(body, findings, 'Tidak ada temuan header/cookie/URL pada entri ini.');
      body.appendChild(h('p', 'sec-empty r12-sheet-note',
        'Nilai header mentah (Authorization, Cookie) tidak dibawa laporan — hanya bukti termasking di atas yang ditampilkan (R-06).'));
    }, trigger);
  }

  function drawRows() {
    const shownAll = harFilterEntries(entries, filter, firstParty);
    const shown = shownAll.slice(0, 200);
    const active = filter.method || filter.statusClass || filter.party || filter.httpOnly;
    readout.textContent = active
      ? `Menampilkan ${shown.length} dari ${shownAll.length} entri terfilter (${entries.length} total) — filter hanya tampilan, ekspor laporan tetap utuh.`
      : `Menampilkan ${shown.length} dari ${entries.length} entri — ketuk baris untuk detail header/cookie.`;
    tableBox.replaceChildren();
    if (shown.length === 0) {
      tableBox.appendChild(h('p', 'sec-empty', 'Tidak ada entri yang cocok dengan filter.'));
      return;
    }
    const { table, tbody } = matrixTable(['#', 'Metode', 'URL', 'Status', 'Ukuran', 'Waktu', ''], 'r12-har-matrix');
    for (const e of shown) {
      const row = h('tr', 'r12-tap-row');
      if (e.index === selectedIndex) row.classList.add('r12-row-on');
      row.dataset.harIndex = String(e.index ?? '');
      row.appendChild(h('td', '', String(e.index ?? '')));
      row.appendChild(h('td', 'r12-method', String(e.method ?? '')));
      const urlCell = h('td', 'sec-matrix-name r12-url-cell');
      urlCell.appendChild(h('code', '', truncateText(String(e.url ?? ''), 72)));
      const metaLine = h('span', 'r12-row-meta');
      const party = harParty(e, firstParty);
      metaLine.textContent = `${String(e.host ?? '')} · pihak ${party}`;
      urlCell.appendChild(metaLine);
      const badges = h('span', 'r12-row-badges');
      if (harIsHttp(e)) badges.appendChild(h('span', 'sec-chip sec-chip-high', 'HTTP'));
      if (party === 'ketiga') badges.appendChild(h('span', 'sec-chip sec-chip-medium', 'Pihak ketiga'));
      const nFind = harFindingsForEntry(report.findings, Number(e.index ?? 0)).length;
      if (nFind > 0) badges.appendChild(h('span', 'sec-chip sec-chip-info', `${nFind} temuan`));
      if (badges.childNodes.length) urlCell.appendChild(badges);
      row.appendChild(urlCell);
      const statusCell = h('td');
      statusCell.appendChild(h('span', `r12-status r12-status-${harStatusClass(e.status)}`, String(e.status ?? '—')));
      row.appendChild(statusCell);
      row.appendChild(h('td', 'r12-col-wide', typeof e.size === 'number' ? formatBytesShort(e.size) : '—'));
      row.appendChild(h('td', 'r12-col-wide', typeof e.timeMs === 'number' ? `${Math.round(e.timeMs)} ms` : '—'));
      const btnCell = h('td');
      btnCell.appendChild(detailButton('Detail', `Detail entri ${String(e.index ?? '')}`, (btn) => openDetail(e, btn)));
      row.appendChild(btnCell);
      row.addEventListener('click', () => openDetail(e));
      tbody.appendChild(row);
    }
    tableBox.appendChild(matrixWrap(table));
    if (shownAll.length > shown.length) {
      tableBox.appendChild(h('p', 'sec-empty', `Menampilkan ${shown.length} dari ${shownAll.length} entri — persempit filter atau unduh laporan JSON/CSV untuk daftar lengkap.`));
    }
  }

  function drawFilters() {
    filtersBox.replaceChildren();
    const methodGroup = chipGroup('Metode');
    chipsOf(methodGroup).appendChild(filterChip(`Semua (${entries.length})`, !filter.method, () => { filter.method = ''; drawFilters(); drawRows(); }, 'har-method-all'));
    for (const [m, n] of facets.methods) {
      chipsOf(methodGroup).appendChild(filterChip(`${m} (${n})`, filter.method === m, () => {
        filter.method = filter.method === m ? '' : m; drawFilters(); drawRows();
      }, `har-method-${m}`));
    }
    filtersBox.appendChild(methodGroup);
    const statusGroup = chipGroup('Kelas status');
    chipsOf(statusGroup).appendChild(filterChip('Semua', !filter.statusClass, () => { filter.statusClass = ''; drawFilters(); drawRows(); }, 'har-status-all'));
    for (const [c, n] of facets.classes) {
      chipsOf(statusGroup).appendChild(filterChip(`${c} (${n})`, filter.statusClass === c, () => {
        filter.statusClass = filter.statusClass === c ? '' : c; drawFilters(); drawRows();
      }, `har-status-${c}`));
    }
    filtersBox.appendChild(statusGroup);
    const partyGroup = chipGroup('Pihak');
    chipsOf(partyGroup).appendChild(filterChip('Semua', !filter.party, () => { filter.party = ''; drawFilters(); drawRows(); }, 'har-party-all'));
    chipsOf(partyGroup).appendChild(filterChip(`Pertama (${facets.first})`, filter.party === 'pertama', () => {
      filter.party = filter.party === 'pertama' ? '' : 'pertama'; drawFilters(); drawRows();
    }, 'har-party-pertama'));
    chipsOf(partyGroup).appendChild(filterChip(`Ketiga (${facets.third})`, filter.party === 'ketiga', () => {
      filter.party = filter.party === 'ketiga' ? '' : 'ketiga'; drawFilters(); drawRows();
    }, 'har-party-ketiga'));
    if (facets.http > 0) {
      chipsOf(partyGroup).appendChild(filterChip(`HTTP saja (${facets.http})`, filter.httpOnly, () => {
        filter.httpOnly = !filter.httpOnly; drawFilters(); drawRows();
      }, 'har-http'));
    }
    filtersBox.appendChild(partyGroup);
  }
  drawFilters();
  drawRows();
}

// renderSbomTree (RETRO-12): cari komponen + chip lisensi/copyleft/hash
// + baris ketuk sheet detail. Batang distribusi lisensi proporsional.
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
  const comps = Array.isArray(meta.components) ? (meta.components as SbomComponent[]) : [];
  const licenses = (meta.licenses ?? {}) as Record<string, number>;
  const licNames = Object.keys(licenses).sort((a, b) => licenses[b] - licenses[a]);
  if (licNames.length > 0 && comps.length > 0) {
    const bar = h('div', 'r12-lic-bar');
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', `Distribusi lisensi: ${licNames.map((n) => `${n} ${licenses[n]}`).join(', ')}`);
    licNames.forEach((name, i) => {
      const seg = h('span', `r12-lic-seg r12-lic-seg-${i % 6}`);
      seg.style.width = `${Math.max(2, (licenses[name] / comps.length) * 100)}%`;
      seg.title = `${name}: ${licenses[name]} komponen`;
      bar.appendChild(seg);
    });
    container.appendChild(bar);
  }
  if (comps.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tidak ada komponen untuk ditampilkan.'));
    return;
  }
  const state = { query: '', license: '', flag: '' };
  const searchWrap = h('div', 'r12-search-wrap');
  const searchLabel = h('label', 'r12-search-label', 'Cari komponen');
  const search = h('input', 'field-input r12-search');
  search.type = 'search';
  search.placeholder = 'Nama, versi, lisensi, atau PURL…';
  search.setAttribute('aria-label', 'Cari komponen SBOM');
  search.addEventListener('input', () => {
    state.query = search.value;
    drawRows();
  });
  searchLabel.appendChild(search);
  searchWrap.appendChild(searchLabel);
  container.appendChild(searchWrap);
  const filtersBox = h('div', 'r12-filters');
  container.appendChild(filtersBox);
  const readout = h('p', 'r12-readout');
  readout.setAttribute('aria-live', 'polite');
  container.appendChild(readout);
  const tableBox = h('div');
  container.appendChild(tableBox);
  const sheet = createSecSheet(container);
  const dups = sbomDupKeys(comps);
  let selectedKey: string | null = null;

  function openDetail(c: SbomComponent, trigger?: HTMLElement) {
    selectedKey = `${String(c.name ?? '')}@${String(c.version ?? '')}`;
    drawRows();
    const flags = sbomFlags(c, report.findings, dups);
    sheet.open(`${String(c.name ?? 'Komponen')} ${String(c.version ?? '')}`.trim(), (body) => {
      if (flags.length) {
        const badgeRow = h('div', 'r12-row-badges r12-sheet-badges');
        for (const f of flags) badgeRow.appendChild(h('span', 'sec-chip sec-chip-medium', SBOM_FLAG_LABEL[f]));
        body.appendChild(badgeRow);
      }
      const hashes = Array.isArray(c.hashes) ? c.hashes : [];
      sheetRows(body, [
        ['Versi', String(c.version ?? '—') || '—'],
        ['Tipe', String(c.type ?? '—') || '—'],
        ['Lisensi', String(c.licenses ?? '—') || '— (tidak dinyatakan)'],
        ['Hash', hashes.length ? hashes.join('\n') : '— (tidak ada)'],
        ['PURL', String(c.purl ?? '—') || '—'],
        ['Supplier', String(c.supplier ?? '—') || '—'],
      ]);
      sheetFindings(body, sbomFindingsFor(report.findings, c), 'Tidak ada temuan untuk komponen ini.');
    }, trigger);
  }

  function drawRows() {
    const shownAll = sbomFilter(comps, state, report.findings);
    const shown = shownAll.slice(0, 200);
    const active = state.query || state.license || state.flag;
    readout.textContent = active
      ? `Menampilkan ${shown.length} dari ${shownAll.length} komponen terfilter (${comps.length} total) — filter hanya tampilan, ekspor tetap utuh.`
      : `Menampilkan ${shown.length} dari ${comps.length} komponen — ketuk baris untuk detail.`;
    tableBox.replaceChildren();
    if (shown.length === 0) {
      tableBox.appendChild(h('p', 'sec-empty', 'Tidak ada komponen yang cocok — longgarkan pencarian/filter.'));
      return;
    }
    const { table, tbody } = matrixTable(['Komponen', 'Versi', 'Lisensi', 'Hash', ''], 'r12-sbom-matrix');
    for (const c of shown) {
      const key = `${String(c.name ?? '')}@${String(c.version ?? '')}`;
      const row = h('tr', 'r12-tap-row');
      if (key === selectedKey) row.classList.add('r12-row-on');
      row.dataset.sbomKey = key;
      const nameCell = h('td', 'sec-matrix-name');
      nameCell.appendChild(h('span', '', String(c.name ?? '')));
      const flags = sbomFlags(c, report.findings, dups);
      if (flags.length) {
        const badges = h('span', 'r12-row-badges');
        for (const f of flags) badges.appendChild(h('span', 'sec-chip sec-chip-medium', SBOM_FLAG_LABEL[f]));
        nameCell.appendChild(badges);
      }
      row.appendChild(nameCell);
      row.appendChild(h('td', '', String(c.version ?? '—') || '—'));
      row.appendChild(h('td', '', String(c.licenses ?? '—') || '—'));
      const hashes = Array.isArray(c.hashes) ? c.hashes : [];
      row.appendChild(h('td', hashes.length ? 'sec-cell-pass' : 'sec-cell-fail', hashes.length ? `✓ ${hashes.map((x) => String(x).split(':')[0]).join(', ')}` : '✗ Tidak ada'));
      const btnCell = h('td');
      btnCell.appendChild(detailButton('Detail', `Detail komponen ${String(c.name ?? '')}`, (btn) => openDetail(c, btn)));
      row.appendChild(btnCell);
      row.addEventListener('click', () => openDetail(c));
      tbody.appendChild(row);
    }
    tableBox.appendChild(matrixWrap(table));
    if (shownAll.length > shown.length) {
      tableBox.appendChild(h('p', 'sec-empty', `Menampilkan ${shown.length} dari ${shownAll.length} komponen — persempit pencarian atau unduh laporan untuk daftar lengkap.`));
    }
  }

  function drawFilters() {
    filtersBox.replaceChildren();
    const licGroup = chipGroup('Lisensi');
    chipsOf(licGroup).appendChild(filterChip(`Semua (${comps.length})`, !state.license, () => { state.license = ''; drawFilters(); drawRows(); }, 'sbom-lic-all'));
    for (const name of licNames) {
      chipsOf(licGroup).appendChild(filterChip(`${name} (${licenses[name]})`, state.license === name, () => {
        state.license = state.license === name ? '' : name; drawFilters(); drawRows();
      }, `sbom-lic-${name}`));
    }
    const missing = typeof meta.missingLicense === 'number' ? meta.missingLicense : 0;
    if (missing > 0) {
      chipsOf(licGroup).appendChild(filterChip(`Tanpa lisensi (${missing})`, state.license === '__none__', () => {
        state.license = state.license === '__none__' ? '' : '__none__'; drawFilters(); drawRows();
      }, 'sbom-lic-none'));
    }
    filtersBox.appendChild(licGroup);
    const flagGroup = chipGroup('Kebersihan');
    chipsOf(flagGroup).appendChild(filterChip('Semua', !state.flag, () => { state.flag = ''; drawFilters(); drawRows(); }, 'sbom-flag-all'));
    for (const flag of ['copyleft', 'tanpa-hash', 'hash-lemah', 'duplikat'] as const) {
      const n = comps.filter((c) => sbomFlags(c, report.findings, dups).includes(flag)).length;
      if (n === 0) continue;
      chipsOf(flagGroup).appendChild(filterChip(`${SBOM_FLAG_LABEL[flag]} (${n})`, state.flag === flag, () => {
        state.flag = state.flag === flag ? '' : flag; drawFilters(); drawRows();
      }, `sbom-flag-${flag}`));
    }
    filtersBox.appendChild(flagGroup);
  }
  drawFilters();
  drawRows();
}

// Sorot temuan di daftar temuan tool yang sama (lockfile baris ketuk).
// Mengembalikan false bila temuan tersembunyi filter keparahan.
function highlightFindings(container: HTMLElement, fields: string[]): boolean {
  const root = container.closest('[data-sec-tool]');
  const box = root?.querySelector<HTMLElement>('[data-sec-findings]');
  if (!box) return false;
  const arts = [...box.querySelectorAll<HTMLElement>('.sec-finding')]
    .filter((a) => fields.includes(a.dataset.findingLocation ?? ''));
  if (arts.length === 0) return false;
  for (const art of arts) {
    const body = art.querySelector<HTMLElement>('.sec-finding-body');
    const toggle = art.querySelector<HTMLButtonElement>('.sec-finding-toggle');
    if (body?.hidden && toggle) toggle.click();
    art.classList.remove('r12-finding-flash');
    void art.offsetWidth;
    art.classList.add('r12-finding-flash');
  }
  arts[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
  arts[0].querySelector<HTMLButtonElement>('.sec-finding-toggle')
    ?.focus({ preventScroll: true });
  return true;
}

// renderLockfileTable (RETRO-12): chip filter isu + baris ketuk
// menyorot temuan terkait di daftar temuan.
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
  const pkgs = Array.isArray(meta.packages) ? (meta.packages as LockPackage[]) : [];
  const readout = h('p', 'r12-readout');
  readout.setAttribute('aria-live', 'polite');

  if (pkgs.length === 0) {
    if (unpinned.length === 0) {
      container.appendChild(h('p', 'sec-empty', 'Tidak ada paket untuk ditampilkan.'));
      return;
    }
    // pip: daftar tidak-di-pin sebagai baris ketuk penyorot temuan.
    container.appendChild(readout);
    readout.textContent = `${unpinned.length} paket tidak di-pin — ketuk baris untuk menyorot temuannya.`;
    const list = h('div', 'sec-tree');
    for (const u of unpinned.slice(0, 100)) {
      const name = u.split(' (')[0];
      const row = h('button', 'sec-tree-row r12-tap-btn');
      row.type = 'button';
      row.dataset.lockName = name;
      row.appendChild(h('span', 'sec-chip sec-chip-medium', 'Tidak di-pin'));
      row.appendChild(h('span', 'sec-tree-vals', u));
      row.appendChild(h('span', 'r12-tap-hint', 'Sorot temuan ›'));
      row.addEventListener('click', () => {
        const ok = highlightFindings(container, [name]);
        readout.textContent = ok
          ? `Temuan ${name} disorot di daftar temuan di bawah.`
          : `Temuan ${name} tersembunyi filter keparahan — pilih chip "Semua" pada daftar temuan.`;
      });
      list.appendChild(row);
    }
    container.appendChild(list);
    return;
  }

  const dups = lockDupNames(pkgs);
  let issue = '';
  const filtersBox = h('div', 'r12-filters');
  container.appendChild(filtersBox);
  container.appendChild(readout);
  const tableBox = h('div');
  container.appendChild(tableBox);
  let selectedKey: string | null = null;

  function tapPackage(p: LockPackage) {
    selectedKey = `${String(p.name ?? '')}@${String(p.version ?? '')}`;
    drawRows();
    const related = lockFindingsFor(report.findings, p);
    if (related.length === 0) {
      readout.textContent = `${selectedKey} bersih — tidak ada temuan untuk paket ini.`;
      return;
    }
    const fields = [...new Set(related.map((f) => f.location?.field ?? ''))];
    const ok = highlightFindings(container, fields);
    readout.textContent = ok
      ? `${related.length} temuan ${selectedKey} disorot di daftar temuan di bawah.`
      : `Temuan ${selectedKey} tersembunyi filter keparahan — pilih chip "Semua" pada daftar temuan.`;
  }

  function drawRows() {
    const shownAll = lockFilter(pkgs, issue);
    const shown = shownAll.slice(0, 200);
    if (!readout.dataset.tapped) {
      readout.textContent = issue
        ? `Menampilkan ${shown.length} dari ${shownAll.length} paket berisu (${pkgs.length} total) — filter hanya tampilan, ekspor tetap utuh.`
        : `Menampilkan ${shown.length} dari ${pkgs.length} paket — ketuk baris untuk menyorot temuannya.`;
    }
    tableBox.replaceChildren();
    if (shown.length === 0) {
      tableBox.appendChild(h('p', 'sec-empty', 'Tidak ada paket dengan isu ini.'));
      return;
    }
    const { table, tbody } = matrixTable(['Paket', 'Versi', 'Resolved', 'Integrity', ''], 'r12-lock-matrix');
    for (const p of shown) {
      const key = `${String(p.name ?? '')}@${String(p.version ?? '')}`;
      const row = h('tr', 'r12-tap-row');
      if (key === selectedKey) row.classList.add('r12-row-on');
      row.dataset.lockKey = key;
      const nameCell = h('td', 'sec-matrix-name');
      nameCell.appendChild(h('span', '', String(p.name ?? '')));
      const issues = lockIssues(p, dups);
      if (issues.length) {
        const badges = h('span', 'r12-row-badges');
        for (const i of issues) {
          badges.appendChild(h('span', `sec-chip ${i === 'http' ? 'sec-chip-high' : 'sec-chip-medium'}`, LOCK_ISSUE_LABEL[i]));
        }
        nameCell.appendChild(badges);
      }
      row.appendChild(nameCell);
      row.appendChild(h('td', '', String(p.version ?? '—') || '—'));
      const res = String(p.resolved ?? '');
      row.appendChild(h('td', 'r12-col-wide', res ? truncateText(res, 60) : '—'));
      const integ = String(p.integrity ?? '');
      row.appendChild(h('td', integ ? 'sec-cell-pass' : 'sec-cell-fail', integ ? `✓ ${integ.split('-')[0]}` : '✗ Tidak ada'));
      const btnCell = h('td');
      const related = lockFindingsFor(report.findings, p).length;
      btnCell.appendChild(detailButton(
        related > 0 ? 'Temuan ›' : 'Bersih',
        related > 0 ? `Sorot temuan ${key}` : `${key} bersih`,
        () => { readout.dataset.tapped = '1'; tapPackage(p); },
      ));
      row.appendChild(btnCell);
      row.addEventListener('click', () => { readout.dataset.tapped = '1'; tapPackage(p); });
      tbody.appendChild(row);
    }
    tableBox.appendChild(matrixWrap(table));
    if (shownAll.length > shown.length) {
      tableBox.appendChild(h('p', 'sec-empty', `Menampilkan ${shown.length} dari ${shownAll.length} paket — persempit filter isu atau unduh laporan untuk daftar lengkap.`));
    }
  }

  function drawFilters() {
    filtersBox.replaceChildren();
    const group = chipGroup('Isu');
    chipsOf(group).appendChild(filterChip(`Semua (${pkgs.length})`, !issue, () => {
      issue = ''; delete readout.dataset.tapped; drawFilters(); drawRows();
    }, 'lock-issue-all'));
    for (const key of ['http', 'tanpa-integrity', 'registri', 'duplikat', 'git-tanpa-sha'] as const) {
      const n = lockFilter(pkgs, key).length;
      if (n === 0) continue;
      chipsOf(group).appendChild(filterChip(`${LOCK_ISSUE_LABEL[key]} (${n})`, issue === key, () => {
        issue = issue === key ? '' : key;
        delete readout.dataset.tapped;
        drawFilters(); drawRows();
      }, `lock-issue-${key}`));
    }
    filtersBox.appendChild(group);
  }
  drawFilters();
  drawRows();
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

// ---------- SAML (RETRO-12): pipa hidup + vonis + sorot XML ----------

function samlPipeEl(steps: SamlStep[]): HTMLElement {
  const ol = h('ol', 'r12-pipe');
  for (const s of steps) {
    const li = h('li', `r12-pipe-step r12-pipe-${s.state}`);
    li.dataset.pipeStep = s.key;
    li.appendChild(h('span', 'r12-pipe-dot', s.state === 'ok' ? '✓' : s.state === 'bad' ? '✗' : s.state === 'warn' ? '!' : '·'));
    const text = h('span', 'r12-pipe-text');
    text.appendChild(h('span', 'r12-pipe-label', s.label));
    text.appendChild(h('span', 'r12-pipe-detail', s.detail));
    li.appendChild(text);
    ol.appendChild(li);
  }
  return ol;
}

// Probe hidup saat menempel (sebelum Periksa): encoding + keberadaan
// elemen saja, tanpa menampilkan nilai apa pun dari input.
export function renderSamlLive(container: HTMLElement, text: string): void {
  container.replaceChildren();
  const steps = samlLiveProbe(text);
  if (steps.length === 0) {
    container.appendChild(h('p', 'sec-empty', 'Tempel respons SAML — pipa kepercayaan terbaca langsung di sini, lalu tekan Periksa untuk vonis penuh.'));
    return;
  }
  container.appendChild(h('div', 'sec-findings-head', 'Pipa kepercayaan (hidup, sebelum Periksa)'));
  container.appendChild(samlPipeEl(steps));
}

// Sorot baris XML terformat untuk satu temuan; false bila tak ada baris.
export function highlightSamlLine(container: HTMLElement, finding: SecurityFinding, prettyXml: string): boolean {
  const idx = samlFindingLine(finding, prettyXml);
  if (idx < 0) return false;
  const lines = container.querySelectorAll<HTMLElement>('.sec-snippet-line');
  lines.forEach((l) => l.classList.remove('sec-snippet-hl', 'r12-line-flash'));
  const line = lines[idx];
  if (!line) return false;
  line.classList.add('sec-snippet-hl');
  void line.offsetWidth;
  line.classList.add('r12-line-flash');
  line.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return true;
}

// renderSamlSummary (RETRO-12): pipa kepercayaan + kartu vonis tanda
// tangan/enkripsi + ringkasan + XML tersamar berbaris (sorot temuan).
export function renderSamlSummary(container: HTMLElement, report: SecAuditReport): void {
  container.replaceChildren();
  const meta = report.metadata ?? {};
  container.appendChild(h('div', 'sec-findings-head', 'Pipa kepercayaan'));
  container.appendChild(samlPipeEl(samlPipeline(meta)));
  const verdicts = h('div', 'r12-verdicts');
  for (const v of samlVerdicts(meta)) {
    const card = h('section', `r12-verdict r12-verdict-${v.state}`);
    card.dataset.verdict = v.kind;
    card.setAttribute('aria-label', v.title);
    const head = h('div', 'r12-verdict-head');
    head.appendChild(h('span', 'r12-pipe-dot', v.state === 'ok' ? '✓' : v.state === 'bad' ? '✗' : '!'));
    head.appendChild(h('h4', 'r12-verdict-title', v.title));
    card.appendChild(head);
    for (const line of v.lines) card.appendChild(h('p', 'r12-verdict-line', line));
    verdicts.appendChild(card);
  }
  container.appendChild(verdicts);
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
    container.appendChild(h('div', 'sec-findings-head', `Atribut (${attrs.length}) — hanya nama, nilai tidak ditampilkan`));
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
    container.appendChild(h('div', 'sec-findings-head',
      'XML terformat (NameID & nilai atribut tersamar) — ketuk "Lihat di XML" pada temuan untuk menyorot barisnya'));
    const masked = maskSamlSnippet(pretty);
    const snippet = h('div', 'sec-snippet r12-snippet');
    masked.split('\n').forEach((line, i) => {
      const row = h('div', 'sec-snippet-line');
      row.dataset.line = String(i + 1);
      row.appendChild(h('span', 'sec-snippet-no', String(i + 1)));
      row.appendChild(h('span', 'r12-snippet-code', line || ' '));
      snippet.appendChild(row);
    });
    container.appendChild(snippet);
    const copyBtn = h('button', 'btn btn-sm sec-copy', 'Salin XML tersamar');
    copyBtn.type = 'button';
    copyBtn.addEventListener('click', async () => {
      const ok = await copyText(masked);
      copyBtn.textContent = ok ? 'Disalin ✓' : 'Gagal menyalin';
      setTimeout(() => { copyBtn.textContent = 'Salin XML tersamar'; }, 1500);
    });
    container.appendChild(copyBtn);
  }
  container.appendChild(h('p', 'sec-empty', 'Tool ini memeriksa keberadaan tanda tangan, BUKAN memverifikasi tanda tangan secara kriptografis. Validasi tanda tangan harus dilakukan service provider Anda dengan kunci publik IdP.'));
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
