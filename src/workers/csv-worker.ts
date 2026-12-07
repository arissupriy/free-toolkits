// Worker CSV (ARC-4): Papa Parse berjalan DI SINI (bukan utas utama).
// Catatan arsitektur: opsi `worker: true` bawaan Papa menelurkan
// worker Blob dari sumbernya sendiri dan hanya mengalirkan hasil ke
// utas utama — model data akan tinggal di utas utama dan membekukan
// halaman pada file besar. Karena itu Worker ini MENJADI tuan rumah
// Papa: parse streaming per chunk, model array-of-arrays, filter/
// sortir/dedupe/gabung — semuanya di sini; utas utama hanya menerima
// jendela baris dan potongan teks keluaran.
import Papa from 'papaparse';
import { CsvModel, DEFAULT_BUDGET_CHARS, DEFAULT_PREVIEW_KEEP_ROWS } from '../lib/csv-pipeline/model.ts';
import { buildParseConfig, serializeChunk } from '../lib/csv-pipeline/serialize.ts';
import { createDeduper } from '../lib/csv-pipeline/dedupe.ts';
import type { CsvWorkerRequest, CsvWorkerResponse, CsvSchemaInfo } from '../lib/csv-pipeline/types.ts';
import type { CsvParseErrorInfo } from '../lib/csv-pipeline/model.ts';

const post = (msg: CsvWorkerResponse) => self.postMessage(msg);

let model: CsvModel | null = null;
let activeJob = 0;
let cancelled = false;

function mapErrors(errors: Papa.PapaParseError[]): CsvParseErrorInfo[] {
  return errors.map((e) => ({ row: e.row + 1, message: e.message, code: e.code }));
}

/** Parse satu file dengan Papa streaming; panggil onChunk per chunk.
 *  Mengembalikan jumlah chunk untuk progres (perkiraan dari ukuran). */
function streamParse(
  jobId: number,
  file: File,
  cfg: Papa.PapaConfig,
  onChunk: (rows: string[][], errors: CsvParseErrorInfo[], handle: Papa.PapaParseHandle, meta: Papa.PapaParseMeta) => void,
  onDone: () => void,
  label?: string,
): void {
  const chunksTotal = Math.max(1, Math.ceil(file.size / (cfg.chunkSize ?? 1048576)));
  let chunksDone = 0;
  let rowsRead = 0;
  Papa.parse(file, {
    ...cfg,
    chunk: (res, handle) => {
      if (cancelled) { handle.abort(); return; }
      chunksDone++;
      rowsRead += res.data.length;
      onChunk(res.data, mapErrors(res.errors), handle, res.meta);
      post({ id: jobId, type: 'progress', rowsRead, chunksDone, chunksTotal, label });
    },
    complete: () => { if (!cancelled) onDone(); else post({ id: jobId, type: 'cancelled' }); },
    error: (err) => post({ id: jobId, type: 'error', message: err.message }),
  });
}

self.onmessage = (e: MessageEvent<CsvWorkerRequest>) => {
  const msg = e.data;
  if (msg.type === 'cancel') { cancelled = true; return; }

  // --- Kueri atas model aktif (#91) — tidak membatalkan parse ---
  if (msg.type === 'window') {
    if (!model) { post({ id: msg.id, type: 'error', message: 'Belum ada data terparse.' }); return; }
    const w = model.window(msg.start, msg.count);
    post({ id: msg.id, type: 'window', rows: w.rows, start: w.start, total: w.total });
    return;
  }
  if (msg.type === 'view') {
    if (!model) { post({ id: msg.id, type: 'error', message: 'Belum ada data terparse.' }); return; }
    const r = model.setView({ search: msg.search, filters: msg.filters, sort: msg.sort });
    post({ id: msg.id, type: 'view', total: r.total, regexError: r.regexError });
    return;
  }
  if (msg.type === 'stats') {
    if (!model) { post({ id: msg.id, type: 'error', message: 'Belum ada data terparse.' }); return; }
    const s = model.columnStats(msg.col);
    post({ id: msg.id, type: 'stats', empty: s.empty, total: s.total, top: s.top });
    return;
  }
  if (msg.type === 'export-view') {
    if (!model) { post({ id: msg.id, type: 'error', message: 'Belum ada data terparse.' }); return; }
    const m = model;
    let first = true;
    let batch: string[][] = [];
    const flush = (end = false) => {
      if (batch.length || (first && end)) {
        post({ id: msg.id, type: 'out-chunk', text: serializeChunk(batch, { delimiter: msg.delimiter, withHeader: first, header: m.columns }) });
        batch = [];
        first = false;
      }
    };
    for (const row of m.viewRows()) {
      batch.push(row);
      if (batch.length >= 2000) flush();
    }
    flush(true);
    post({ id: msg.id, type: 'process-done', stats: { rows: m.viewCount }, previewRows: [], notes: [] });
    return;
  }

  // --- Pekerjaan berat: satu pada satu waktu ---
  activeJob = msg.id;
  cancelled = false;

  if (msg.type === 'parse') {
    const t0 = performance.now();
    model = new CsvModel({
      hasHeader: msg.opts.hasHeader,
      budgetChars: msg.opts.budgetChars ?? DEFAULT_BUDGET_CHARS,
      previewKeepRows: msg.opts.previewKeepRows ?? DEFAULT_PREVIEW_KEEP_ROWS,
    });
    const m = model;
    streamParse(msg.id, msg.file, buildParseConfig(msg.opts), (rows, errors, _handle, meta) => {
      if (!m.delimiter && meta.delimiter) m.delimiter = meta.delimiter;
      m.addChunk(rows, errors);
    }, () => {
      post({
        id: msg.id, type: 'parsed',
        meta: {
          delimiter: m.delimiter || msg.opts.delimiter, encoding: msg.opts.encoding,
          columns: m.columns, colCount: m.colCount,
          totalRows: m.totalRows, storedRows: m.storedRows, preview: m.preview,
          errors: m.errors, errorCount: m.errorCount,
          elapsedMs: Math.round(performance.now() - t0),
        },
      });
    });
    return;
  }

  if (msg.type === 'schema') {
    const t0 = performance.now();
    const info: CsvSchemaInfo = { delimiter: msg.opts.delimiter, columns: [], sampleRows: [], totalRows: 0, elapsedMs: 0 };
    let headerConsumed = false;
    streamParse(msg.id, msg.file, buildParseConfig({ ...msg.opts, hasHeader: msg.opts.hasHeader }), (rows, _errors, handle, meta) => {
      if (!info.delimiter && meta.delimiter) info.delimiter = meta.delimiter;
      for (const row of rows) {
        if (!headerConsumed) {
          headerConsumed = true;
          if (msg.opts.hasHeader) { info.columns = row.map((h, i) => (h === '' ? `Kolom ${i + 1}` : h)); continue; }
          info.columns = row.map((_, i) => `Kolom ${i + 1}`);
        }
        info.totalRows++;
        if (info.sampleRows.length < 5) info.sampleRows.push(row);
      }
      if (!msg.opts.countAll && info.sampleRows.length >= 5) handle.abort();
    }, () => {
      info.elapsedMs = Math.round(performance.now() - t0);
      post({ id: msg.id, type: 'schema', info });
    });
    return;
  }

  if (msg.type === 'process-columns') {
    const { opts } = msg;
    const deduper = opts.dedupe && opts.keyCols.length ? createDeduper(opts.keyCols, opts.dedupe) : null;
    let headerConsumed = false;
    let rowsIn = 0;
    let rowsOut = 0;
    const previewRows: string[][] = [];
    let outBatch: string[][] = [];
    let firstOut = true;
    const flushOut = (end = false) => {
      if (outBatch.length || (firstOut && end)) {
        post({ id: msg.id, type: 'out-chunk', text: serializeChunk(outBatch, { delimiter: opts.outDelimiter, withHeader: firstOut, header: opts.outHeader }) });
        outBatch = [];
        firstOut = false;
      }
    };
    streamParse(msg.id, msg.file, buildParseConfig(opts), (rows, _errors, handle) => {
      for (const row of rows) {
        if (!headerConsumed) {
          headerConsumed = true;
          if (opts.hasHeader) continue;
        }
        rowsIn++;
        if (deduper && !deduper.accept(row)) continue;
        const out = opts.outColumns.map((ci) => row[ci] ?? '');
        rowsOut++;
        if (previewRows.length < 100) previewRows.push(out);
        if (!opts.previewOnly) {
          outBatch.push(out);
          if (outBatch.length >= 2000) flushOut();
        }
        if (opts.previewOnly && previewRows.length >= 100) { handle.abort(); return; }
      }
    }, () => {
      if (!opts.previewOnly) flushOut(true);
      post({
        id: msg.id, type: 'process-done',
        stats: { rowsIn, rowsOut, duplicatesRemoved: deduper ? deduper.duplicates : 0 },
        previewRows, notes: [],
      });
    });
    return;
  }

  if (msg.type === 'process-merge') {
    const { maps, outHeader, sourceFileCol, outDelimiter, previewOnly } = msg;
    const previewRows: string[][] = [];
    const perFileRows: number[] = [];
    let outBatch: string[][] = [];
    let firstOut = true;
    const flushOut = (end = false) => {
      if (outBatch.length || (firstOut && end)) {
        post({ id: msg.id, type: 'out-chunk', text: serializeChunk(outBatch, { delimiter: outDelimiter, withHeader: firstOut, header: outHeader }) });
        outBatch = [];
        firstOut = false;
      }
    };
    let fileIdx = 0;
    let previewFull = false;
    const nextFile = () => {
      if (cancelled) { post({ id: msg.id, type: 'cancelled' }); return; }
      if (fileIdx >= msg.files.length || previewFull) {
        if (!previewOnly) flushOut(true);
        const stats: Record<string, number> = { totalRows: perFileRows.reduce((a, b) => a + b, 0) };
        perFileRows.forEach((n, i) => { stats[`file${i}`] = n; });
        post({ id: msg.id, type: 'process-done', stats, previewRows, notes: [] });
        return;
      }
      const fi = fileIdx++;
      const file = msg.files[fi];
      const map = maps[fi];
      let headerConsumed = false;
      let count = 0;
      streamParse(msg.id, file, buildParseConfig({ delimiter: msg.perFile[fi].delimiter, encoding: msg.perFile[fi].encoding, hasHeader: true }), (rows, _errors, handle) => {
        for (const row of rows) {
          if (!headerConsumed) { headerConsumed = true; continue; }
          count++;
          const out = map.map((src) => (src >= 0 ? row[src] ?? '' : ''));
          if (sourceFileCol) out.push(file.name);
          if (previewRows.length < 100) previewRows.push(out);
          if (!previewOnly) {
            outBatch.push(out);
            if (outBatch.length >= 2000) flushOut();
          }
          if (previewOnly && previewRows.length >= 100) { previewFull = true; handle.abort(); return; }
        }
      }, () => { perFileRows[fi] = count; nextFile(); }, file.name);
    };
    nextFile();
    return;
  }
};
