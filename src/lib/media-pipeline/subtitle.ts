// subtitle.ts — parser/serializer SRT↔VTT tulisan tangan untuk
// #149 (delta 11-08/11-17). Murni, nol dependensi, difixture penuh
// konsep §3.C di tests/subtitle.test.mjs.
//
// Fakta format yang mengikat (F23 konsep): VTT wajib header WEBVTT
// dan desimal TITIK; SRT memakai desimal KOMA dan nomor urut.
// Kebijakan tepi (keputusan §7.10 konsep): cue yang bergeser ke
// waktu negatif DIJEPIT ke 0 dan dihitung (bukan dibuang); cue
// tumpang tindih dipertahankan apa adanya dan dihitung; decoding
// UTF-8 ketat dulu, fallback Windows-1252 BERBENDERA; keluaran
// selalu UTF-8. Styling/posisi khas SRT tidak diklaim lossless —
// tag seperti <i>/<b> lewat apa adanya sebagai teks cue.

export interface Cue {
  startMs: number;
  endMs: number;
  text: string;
  /** Pengaturan cue sesudah timestamp akhir (mis. "align:center"), dipertahankan apa adanya. */
  settings?: string;
}

export interface SubtitleParseResult {
  cues: Cue[];
  format: 'srt' | 'vtt';
  stats: { total: number; overlapping: number; skippedBlocks: number };
}

/** Cap berkas subtitle #149: 5 MB (kebijakan delta 11-13). */
export const SUBTITLE_MAX_BYTES = 5 * 1024 * 1024;

/** Cap jumlah cue #149: 10.000 (kebijakan delta 11-13 — editor tetap responsif). */
export const SUBTITLE_MAX_CUES = 10000;

export type SubtitleCapResult = { ok: true } | { ok: false; reason: string };

/**
 * Penjaga cap berlabel (delta 11-13): byte diperiksa SEBELUM decode,
 * jumlah cue sesudah parse. cueCount boleh 0 untuk pemeriksaan byte saja.
 */
export function checkSubtitleCaps(byteLength: number, cueCount = 0): SubtitleCapResult {
  if (!Number.isFinite(byteLength) || byteLength < 0) {
    return { ok: false, reason: 'Ukuran berkas tidak valid — berkas tidak dapat diperiksa terhadap batas tool ini.' };
  }
  if (byteLength > SUBTITLE_MAX_BYTES) {
    const mb = (byteLength / (1024 * 1024)).toFixed(1).replace('.', ',');
    return {
      ok: false,
      reason: `Berkas ${mb} MB melebihi batas 5 MB untuk tool subtitle ini. Subtitle adalah teks murni — berkas di atas 5 MB hampir pasti bukan subtitle, dan editor cue di halaman ini dijaga tetap responsif. Periksa kembali berkasnya.`,
    };
  }
  if (cueCount > SUBTITLE_MAX_CUES) {
    return {
      ok: false,
      reason: `Subtitle berisi ${cueCount.toLocaleString('id-ID')} cue, melebihi batas 10.000 cue untuk tool ini. Batas ini kebijakan editor: di atas 10.000 baris cue yang dapat disunting, halaman menjadi tidak responsif terutama di HP. Potong berkasnya menjadi bagian yang lebih kecil.`,
    };
  }
  return { ok: true };
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

/** ms → "HH:MM:SS<sep>mmm" (jam selalu ada, minimal dua digit). */
export function formatCueTime(ms: number, sep: '.' | ','): string {
  const total = Math.max(0, Math.round(ms));
  const h = Math.floor(total / 3600000);
  const m = Math.floor((total % 3600000) / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const milli = total % 1000;
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}${sep}${pad(milli, 3)}`;
}

const CUE_TIME_RE = /^(\d+):(\d{1,2})(?::(\d{1,2}))?[.,](\d{1,3})$/;

/**
 * "HH:MM:SS,mmm" / "MM:SS.mmm" (jam opsional, koma atau titik) → ms.
 * Null untuk teks yang tidak cocok pola atau komponen di luar rentang.
 */
export function parseCueTime(str: string): number | null {
  const m = CUE_TIME_RE.exec(str.trim());
  if (!m) return null;
  const hasHours = m[3] !== undefined;
  const hours = hasHours ? Number(m[1]) : 0;
  const minutes = hasHours ? Number(m[2]) : Number(m[1]);
  const seconds = hasHours ? Number(m[3]) : Number(m[2]);
  if (seconds >= 60 || (hasHours && minutes >= 60)) return null;
  const milli = Number(m[4].padEnd(3, '0'));
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + milli;
}

const TIMING_RE =
  /^(\d+:\d{1,2}(?::\d{1,2})?[.,]\d{1,3})\s*-->\s*(\d+:\d{1,2}(?::\d{1,2})?[.,]\d{1,3})(?:\s+(\S.*))?$/;

/**
 * Parse SRT/VTT menjadi cue[] + statistik. Mesin-status per blok:
 * blok dipisah baris kosong; baris pertama boleh pengenal (nomor
 * urut SRT atau ID cue VTT); baris waktu dikenali dari "-->".
 * Blok rusak dihitung sebagai skippedBlocks, tidak pernah throw.
 * Blok non-cue VTT (NOTE/STYLE/REGION) dilewati diam-diam — itu
 * bukan kerusakan. Cue tumpang tindih dipertahankan & dihitung.
 */
export function parseSubtitles(text: string): SubtitleParseResult {
  const normalized = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  let format: 'srt' | 'vtt' = 'srt';
  let i = 0;
  if (/^WEBVTT(?:\s|$)/.test(lines[0] ?? '')) {
    format = 'vtt';
    // Header WEBVTT boleh diikuti baris metadata sampai baris kosong.
    while (i < lines.length && lines[i].trim() !== '') i++;
  }

  const cues: Cue[] = [];
  let skippedBlocks = 0;
  let block: string[] = [];

  const flush = () => {
    if (block.length === 0) return;
    const linesInBlock = block;
    block = [];
    if (/^(NOTE|STYLE|REGION)(?:\s|$)/.test(linesInBlock[0])) return;
    // Baris waktu di posisi 0, atau posisi 1 sesudah baris pengenal.
    let timingIdx = -1;
    if (TIMING_RE.test(linesInBlock[0].trim())) timingIdx = 0;
    else if (linesInBlock.length > 1 && TIMING_RE.test(linesInBlock[1].trim())) timingIdx = 1;
    if (timingIdx === -1) { skippedBlocks++; return; }
    const m = TIMING_RE.exec(linesInBlock[timingIdx].trim())!;
    const startMs = parseCueTime(m[1]);
    const endMs = parseCueTime(m[2]);
    const cueText = linesInBlock.slice(timingIdx + 1).join('\n');
    if (startMs === null || endMs === null || cueText.trim() === '') { skippedBlocks++; return; }
    const cue: Cue = { startMs, endMs, text: cueText };
    const settings = m[3]?.trim();
    if (settings) cue.settings = settings;
    cues.push(cue);
  };

  for (; i < lines.length; i++) {
    if (lines[i].trim() === '') flush();
    else block.push(lines[i]);
  }
  flush();

  let overlapping = 0;
  for (let k = 1; k < cues.length; k++) {
    if (cues[k].startMs < cues[k - 1].endMs) overlapping++;
  }
  return { cues, format, stats: { total: cues.length, overlapping, skippedBlocks } };
}

function timingLine(cue: Cue, sep: '.' | ','): string {
  const base = `${formatCueTime(cue.startMs, sep)} --> ${formatCueTime(cue.endMs, sep)}`;
  return cue.settings ? `${base} ${cue.settings}` : base;
}

/** Serialisasi WebVTT: header WEBVTT wajib + desimal titik + jam selalu ada. */
export function serializeVTT(cues: Cue[]): string {
  const blocks = cues.map((cue) => `${timingLine(cue, '.')}\n${cue.text}`);
  return 'WEBVTT\n\n' + (blocks.length ? blocks.join('\n\n') + '\n' : '');
}

/** Serialisasi SRT: blok bernomor urut + desimal koma. */
export function serializeSRT(cues: Cue[]): string {
  const blocks = cues.map((cue, idx) => `${idx + 1}\n${timingLine(cue, ',')}\n${cue.text}`);
  return blocks.length ? blocks.join('\n\n') + '\n' : '';
}

function clampCue(startMs: number, endMs: number, text: string, settings?: string): { cue: Cue; clamped: boolean } {
  const clamped = startMs < 0 || endMs < 0;
  const start = Math.max(0, Math.round(startMs));
  let end = Math.max(0, Math.round(endMs));
  if (end < start) end = start;
  const cue: Cue = { startMs: start, endMs: end, text };
  if (settings) cue.settings = settings;
  return { cue, clamped };
}

/**
 * Geser semua cue sebesar offsetMs (boleh negatif). Waktu negatif
 * dijepit ke 0 dan cue yang terjepit DIHITUNG (sekali per cue,
 * delta 11-17) — tidak ada cue yang dibuang diam-diam.
 */
export function shiftCues(cues: Cue[], offsetMs: number): { cues: Cue[]; clampedCount: number } {
  let clampedCount = 0;
  const out = cues.map((cue) => {
    const r = clampCue(cue.startMs + offsetMs, cue.endMs + offsetMs, cue.text, cue.settings);
    if (r.clamped) clampedCount++;
    return r.cue;
  });
  return { cues: out, clampedCount };
}

/**
 * Koreksi drift linear dua jangkar: waktu sekarang a1/a2 seharusnya
 * b1/b2, sehingga t' = b1 + (t − a1) × (b2 − b1)/(a2 − a1).
 * Penjepitan ke 0 + hitungan sama seperti shiftCues.
 */
export function driftCues(
  cues: Cue[], a1Ms: number, a2Ms: number, b1Ms: number, b2Ms: number,
): { cues: Cue[]; clampedCount: number } {
  if (a2Ms === a1Ms) {
    throw new Error('Dua jangkar waktu sekarang tidak boleh sama — skala drift tidak terdefinisi. Pilih dua titik waktu yang berbeda.');
  }
  const scale = (b2Ms - b1Ms) / (a2Ms - a1Ms);
  const map = (t: number) => b1Ms + (t - a1Ms) * scale;
  let clampedCount = 0;
  const out = cues.map((cue) => {
    const r = clampCue(map(cue.startMs), map(cue.endMs), cue.text, cue.settings);
    if (r.clamped) clampedCount++;
    return r.cue;
  });
  return { cues: out, clampedCount };
}

export interface DecodedSubtitle {
  text: string;
  encoding: 'utf-8' | 'windows-1252';
  fallbackUsed: boolean;
}

/**
 * Decode byte berkas subtitle: UTF-8 KETAT dulu; gagal → Windows-1252
 * (SRT di lapangan sering Latin-1) dengan fallbackUsed = true agar UI
 * wajib menampilkannya — mojibake diam-diam dilarang (delta 11-17).
 */
export function decodeSubtitleBytes(bytes: Uint8Array): DecodedSubtitle {
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'utf-8', fallbackUsed: false };
  } catch {
    return { text: new TextDecoder('windows-1252').decode(bytes), encoding: 'windows-1252', fallbackUsed: true };
  }
}
