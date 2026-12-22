// Client sec-lite: satu worker persisten + stale-job discard + batas
// ukuran input. Error terstruktur dari Go (CodedError sebagai string JSON)
// di-parse kembali di sini. TIDAK PERNAH log isi input ke console dan
// TIDAK PERNAH simpan input ke localStorage.
import type { SecAuditReport, SecCoreAction, SecJobResponse, SecLiteAction } from './types';
import { formatBytes, formatMs } from '../dev-pipeline/client.ts';
import { localizeSecResponse } from './engine-i18n.ts';

export { formatBytes, formatMs };

export const MAX_INPUT_BYTES = 25 * 1024 * 1024; // batas keras per input teks
export const WARN_INPUT_BYTES = 10 * 1024 * 1024; // peringatan UI
const TRANSFERABLE_BYTES = 512 * 1024; // kirim sebagai Transferable di atas ini

interface Pending {
  resolve: (r: SecJobResponse) => void;
  started: number;
  locale?: unknown;
}

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../../workers/sec-lite-worker.ts', import.meta.url));
  worker.onmessage = (event: MessageEvent<{
    id: number; ok: boolean; data?: ArrayBuffer; metaJson?: string; error?: string; elapsedMs?: number;
  }>) => {
    const msg = event.data;
    const p = pending.get(msg.id);
    if (!p) return; // respons usang: job sudah digantikan
    pending.delete(msg.id);
    const elapsed = msg.elapsedMs ?? Date.now() - p.started;
    if (!msg.ok) {
      p.resolve(localizeSecResponse(parseError(msg.error ?? 'tool error'), p.locale));
      return;
    }
    const output = new TextDecoder().decode(msg.data ?? new ArrayBuffer(0));
    try {
      const report = JSON.parse(output) as SecAuditReport;
      report.elapsedMs = elapsed;
      p.resolve(localizeSecResponse({ jobId: `sec-${msg.id}`, ok: true, report, elapsedMs: elapsed }, p.locale));
    } catch {
      p.resolve(localizeSecResponse({ jobId: `sec-${msg.id}`, ok: false, code: 'INTERNAL_ERROR', message: 'Respons worker bukan JSON laporan yang valid.' }, p.locale));
    }
  };
  worker.onerror = (event) => {
    const err: SecJobResponse = { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: event.message || 'worker error' };
    for (const [, p] of pending) p.resolve(err);
    pending.clear();
  };
  return worker;
}

const KNOWN_CODES = ['VALIDATION_FAILED', 'INTERNAL_ERROR'] as const;
type ErrorCode = (typeof KNOWN_CODES)[number];

function parseError(raw: string): SecJobResponse {
  if (raw.startsWith('{')) {
    try {
      const e = JSON.parse(raw) as { code?: string; message?: string };
      if (e.code && (KNOWN_CODES as readonly string[]).includes(e.code)) {
        return { jobId: '', ok: false, code: e.code as ErrorCode, message: e.message ?? raw };
      }
    } catch { /* bukan JSON */ }
  }
  return { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: raw };
}

export function runSecJob(
  action: SecLiteAction,
  input: string,
  options: Record<string, unknown> = {},
): Promise<SecJobResponse> {
  return sendSecJob(action, new TextEncoder().encode(input), options);
}

// runSecJobBytes: sama seperti runSecJob tetapi menerima byte mentah
// (dipakai #156 untuk file biner hasil drop — hash dihitung dari byte
// aslinya, bukan dari hasil decode teks).
export function runSecJobBytes(
  action: SecLiteAction,
  bytes: Uint8Array,
  options: Record<string, unknown> = {},
): Promise<SecJobResponse> {
  return sendSecJob(action, bytes, options);
}

function sendSecJob(
  action: SecLiteAction,
  bytes: Uint8Array,
  options: Record<string, unknown>,
): Promise<SecJobResponse> {
  if (bytes.length > MAX_INPUT_BYTES) {
    return Promise.resolve(localizeSecResponse({
      jobId: '',
      ok: false,
      code: 'INPUT_TOO_LARGE',
      message: `Input ${formatBytes(bytes.length)} melebihi batas 25 MB.`,
    }, options.locale));
  }
  const id = ++seq;
  const started = Date.now();
  return new Promise((resolve) => {
    pending.set(id, { resolve, started, locale: options.locale });
    const w = getWorker();
    const transfer = bytes.length > TRANSFERABLE_BYTES;
    // Salin ke buffer yang tepat sepanjang view agar transfer aman.
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    w.postMessage(
      { id, action, input: buf, optionsJson: JSON.stringify(options) },
      transfer ? [buf] : undefined,
    );
  });
}

// createSecRunner: tiap run() baru membatalkan hasil run() sebelumnya.
export function createSecRunner() {
  let current = 0;
  return {
    run(action: SecLiteAction, input: string, options: Record<string, unknown> = {}): Promise<SecJobResponse | null> {
      const my = ++current;
      return runSecJob(action, input, options).then((res) => (my === current ? res : null));
    },
    cancel() {
      current++;
    },
  };
}

// ---------- SEC-CORE (Tier-2, Go standar) ----------

export const MAX_CORE_INPUT_BYTES = 160 * 1024 * 1024; // HAR bisa 20–150 MB

let coreWorker: Worker | null = null;
let coreSeq = 0;
const corePending = new Map<number, Pending>();

function getCoreWorker(): Worker {
  if (coreWorker) return coreWorker;
  coreWorker = new Worker(new URL('../../workers/sec-core-worker.ts', import.meta.url));
  coreWorker.onmessage = (event: MessageEvent<{
    id: number; ok: boolean; data?: ArrayBuffer; metaJson?: string; error?: string; elapsedMs?: number;
  }>) => {
    const msg = event.data;
    const p = corePending.get(msg.id);
    if (!p) return; // respons usang: job sudah digantikan
    corePending.delete(msg.id);
    const elapsed = msg.elapsedMs ?? Date.now() - p.started;
    if (!msg.ok) {
      p.resolve(localizeSecResponse(parseError(msg.error ?? 'tool error'), p.locale));
      return;
    }
    const output = new TextDecoder().decode(msg.data ?? new ArrayBuffer(0));
    try {
      const report = JSON.parse(output) as SecAuditReport;
      report.elapsedMs = elapsed;
      p.resolve(localizeSecResponse({ jobId: `seccore-${msg.id}`, ok: true, report, elapsedMs: elapsed }, p.locale));
    } catch {
      p.resolve(localizeSecResponse({ jobId: `seccore-${msg.id}`, ok: false, code: 'INTERNAL_ERROR', message: 'Respons worker bukan JSON laporan yang valid.' }, p.locale));
    }
  };
  coreWorker.onerror = (event) => {
    const err: SecJobResponse = { jobId: '', ok: false, code: 'INTERNAL_ERROR', message: event.message || 'worker error' };
    for (const [, p] of corePending) p.resolve(err);
    corePending.clear();
  };
  return coreWorker;
}

export function runSecCoreJob(
  action: SecCoreAction,
  input: string,
  options: Record<string, unknown> = {},
): Promise<SecJobResponse> {
  return sendSecCoreJob(action, new TextEncoder().encode(input), options);
}

// runSecCoreJobBytes: input biner mentah (drop file .har/.pem/SBOM/lockfile).
export function runSecCoreJobBytes(
  action: SecCoreAction,
  bytes: Uint8Array,
  options: Record<string, unknown> = {},
): Promise<SecJobResponse> {
  return sendSecCoreJob(action, bytes, options);
}

function sendSecCoreJob(
  action: SecCoreAction,
  bytes: Uint8Array,
  options: Record<string, unknown>,
): Promise<SecJobResponse> {
  if (bytes.length > MAX_CORE_INPUT_BYTES) {
    return Promise.resolve(localizeSecResponse({
      jobId: '',
      ok: false,
      code: 'INPUT_TOO_LARGE',
      message: `Input ${formatBytes(bytes.length)} melebihi batas 160 MB.`,
    }, options.locale));
  }
  const id = ++coreSeq;
  const started = Date.now();
  return new Promise((resolve) => {
    corePending.set(id, { resolve, started, locale: options.locale });
    const w = getCoreWorker();
    const transfer = bytes.length > TRANSFERABLE_BYTES;
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    w.postMessage(
      { id, action, input: buf, optionsJson: JSON.stringify(options) },
      transfer ? [buf] : undefined,
    );
  });
}

// createSecCoreRunner: cerminan createSecRunner untuk aksi Tier-2.
export function createSecCoreRunner() {
  let current = 0;
  return {
    run(action: SecCoreAction, input: string, options: Record<string, unknown> = {}): Promise<SecJobResponse | null> {
      const my = ++current;
      return runSecCoreJob(action, input, options).then((res) => (my === current ? res : null));
    },
    runBytes(action: SecCoreAction, bytes: Uint8Array, options: Record<string, unknown> = {}): Promise<SecJobResponse | null> {
      const my = ++current;
      return runSecCoreJobBytes(action, bytes, options).then((res) => (my === current ? res : null));
    },
    cancel() {
      current++;
    },
  };
}

export function debounceMsFor(byteLength: number): number | null {
  if (byteLength < 100 * 1024) return 80;
  if (byteLength <= 2 * 1024 * 1024) return 250;
  return null;
}

// createSecLivePipe: cerminan createLivePipe (dev-pipeline) untuk
// SecJobResponse — debounce adaptif, tombol manual untuk input besar.
export function createSecLivePipe(opts: {
  run: (input: string) => Promise<SecJobResponse | null>;
  onResult: (res: SecJobResponse) => void;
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

// --- Ekspor laporan (lokal saja; tanpa upload) ---

export type ExportFormat = 'json' | 'md' | 'csv';

function csvCell(v: string): string {
  if (/[",\n]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
  return v;
}

export function reportToMarkdown(report: SecAuditReport, locale: 'id' | 'en' = 'id'): string {
  const en = locale === 'en';
  const lines: string[] = [];
  lines.push(en ? `# Security Audit Report — ${report.tool}` : `# Laporan Audit Keamanan — ${report.tool}`);
  lines.push('');
  if (report.grade) lines.push(en ? `**Grade:** ${report.grade} (${report.score}/100)` : `**Nilai:** ${report.grade} (${report.score}/100)`);
  const s = report.summary;
  lines.push(en
    ? `**Summary:** ${s.critical} critical · ${s.high} high · ${s.medium} medium · ${s.low} low · ${s.info} info · ${s.pass} pass`
    : `**Ringkasan:** ${s.critical} kritis · ${s.high} tinggi · ${s.medium} sedang · ${s.low} rendah · ${s.info} info · ${s.pass} lolos`);
  lines.push('');
  lines.push(en ? '| Severity | Finding | Standard |' : '| Severity | Temuan | Standar |');
  lines.push('|---|---|---|');
  for (const f of report.findings) {
    lines.push(`| ${f.severity} | ${f.title} | ${f.standardRef ?? '-'} |`);
  }
  lines.push('');
  for (const f of report.findings) {
    lines.push(`## [${f.severity.toUpperCase()}] ${f.title}`);
    lines.push('');
    if (f.evidenceMasked) lines.push(en ? `Evidence: \`${f.evidenceMasked}\`` : `Bukti: \`${f.evidenceMasked}\``);
    lines.push(f.description);
    lines.push('');
    lines.push(en ? `Fix: ${f.remediation}` : `Perbaikan: ${f.remediation}`);
    if (f.fixSnippet) {
      lines.push('');
      lines.push('```');
      lines.push(f.fixSnippet);
      lines.push('```');
    }
    lines.push('');
  }
  lines.push(en
    ? '_Generated locally by free-toolkits — no data was uploaded._'
    : '_Dibuat lokal oleh free-toolkits — tidak ada data yang diunggah._');
  return lines.join('\n');
}

export function reportToCsv(report: SecAuditReport): string {
  const rows: string[] = [['id', 'severity', 'title', 'standardRef', 'evidenceMasked', 'description', 'remediation'].map(csvCell).join(',')];
  for (const f of report.findings) {
    rows.push([f.id, f.severity, f.title, f.standardRef ?? '', f.evidenceMasked ?? '', f.description, f.remediation].map(csvCell).join(','));
  }
  return rows.join('\n');
}

export function exportReport(report: SecAuditReport, format: ExportFormat, locale: 'id' | 'en' = 'id'): void {
  const ext = format === 'md' ? 'md' : format;
  const mime = format === 'json' ? 'application/json' : format === 'md' ? 'text/markdown' : 'text/csv';
  const content = format === 'json' ? JSON.stringify(report, null, 2) : format === 'md' ? reportToMarkdown(report, locale) : reportToCsv(report);
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = locale === 'en' ? `report-${report.tool}.${ext}` : `laporan-${report.tool}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
