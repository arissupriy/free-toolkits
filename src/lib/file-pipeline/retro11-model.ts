// RETRO-11 model presentasi murni: batang ukuran kompresi, anggaran
// sampel banding-semua, peta bagian splitter, ekspansi Base64, strip
// hex detektor, klasifikasi vonis. Tanpa DOM — diuji Node
// (tests/file-retro11.test.mjs). Kontrak engine/worker tidak disentuh.
import { estimateBase64Size } from './base64-file.ts';
import type { PartPlan } from './split-join.ts';

/** Batang sebelum/sesudah dari byte NYATA hasil operasi. */
export interface SizeBars {
  inBytes: number;
  outBytes: number;
  /** Lebar relatif batang masukan (0..1, yang terbesar = 1). */
  inFrac: number;
  outFrac: number;
  /** out/in; null bila masukan 0. */
  ratio: number | null;
  /** in-out (negatif = membesar). */
  savedBytes: number;
  /** Persen hemat terhadap masukan (negatif = membesar); null bila in 0. */
  savingsPct: number | null;
}

export function sizeBars(inBytes: number, outBytes: number): SizeBars {
  const max = Math.max(inBytes, outBytes, 1);
  return {
    inBytes,
    outBytes,
    inFrac: inBytes / max,
    outFrac: outBytes / max,
    ratio: inBytes > 0 ? outBytes / inBytes : null,
    savedBytes: inBytes - outBytes,
    savingsPct: inBytes > 0 ? ((inBytes - outBytes) / inBytes) * 100 : null,
  };
}

/** Anggaran sampel banding-semua: hanya awal file, terbatasi keras. */
export const COMPARE_SAMPLE_BUDGET = 1024 * 1024; // 1 MiB per format

export interface CompareSample {
  sampleBytes: number;
  isWholeFile: boolean;
  /** Total byte yang akan diproses semua format (anggaran kerja). */
  totalWorkBytes: number;
}

export function compareSample(fileSize: number, formatCount: number, budget = COMPARE_SAMPLE_BUDGET): CompareSample {
  const sampleBytes = Math.max(0, Math.min(fileSize, budget));
  return {
    sampleBytes,
    isWholeFile: sampleBytes >= fileSize,
    totalWorkBytes: sampleBytes * Math.max(0, formatCount),
  };
}

/** Segmen peta bagian: proporsional terhadap ukuran part. */
export interface PartSegment {
  /** Label rentang part, mis. "1" atau "3–5" saat diagregasi. */
  label: string;
  firstIndex: number;
  lastIndex: number;
  size: number;
  /** Fraksi lebar terhadap total (jumlah semua = 1 bila total > 0). */
  frac: number;
  isLast: boolean;
}

/**
 * Peta bagian dari planParts. Bila part sangat banyak, part berurutan
 * diagregasi agar segmen ≤ maxSegments — proporsi tetap jujur karena
 * ukuran segmen = jumlah ukuran part di dalamnya.
 */
export function partMapSegments(plans: PartPlan[], maxSegments = 48): PartSegment[] {
  if (!plans.length) return [];
  const total = plans.reduce((a, p) => a + p.size, 0);
  const groupSize = Math.max(1, Math.ceil(plans.length / Math.max(1, maxSegments)));
  const segments: PartSegment[] = [];
  for (let i = 0; i < plans.length; i += groupSize) {
    const group = plans.slice(i, i + groupSize);
    const size = group.reduce((a, p) => a + p.size, 0);
    segments.push({
      label: group.length === 1 ? String(group[0].index) : `${group[0].index}–${group[group.length - 1].index}`,
      firstIndex: group[0].index,
      lastIndex: group[group.length - 1].index,
      size,
      frac: total > 0 ? size / total : 0,
      isLast: i + groupSize >= plans.length,
    });
  }
  return segments;
}

/** Ekspansi Base64: batang file asli vs overhead +33%. */
export interface Expansion {
  fileBytes: number;
  encodedChars: number;
  overheadChars: number;
  overheadPct: number | null;
  /** Fraksi batang: bagian file asli dari total hasil. */
  fileFrac: number;
  overheadFrac: number;
}

export function base64Expansion(fileBytes: number): Expansion {
  const encodedChars = estimateBase64Size(fileBytes);
  const overheadChars = encodedChars - fileBytes;
  return {
    fileBytes,
    encodedChars,
    overheadChars,
    overheadPct: fileBytes > 0 ? (overheadChars / fileBytes) * 100 : null,
    fileFrac: encodedChars > 0 ? fileBytes / encodedChars : 0,
    overheadFrac: encodedChars > 0 ? overheadChars / encodedChars : 0,
  };
}

/** Sel strip hex detektor: byte + ASCII + penanda magic yang cocok. */
export interface HexCell {
  hex: string;
  ascii: string;
  matched: boolean;
}

export function hexStrip(bytes: Uint8Array, matchedBytes = 0, limit = 256): HexCell[] {
  const n = Math.min(bytes.length, Math.max(0, limit));
  const cells: HexCell[] = [];
  for (let i = 0; i < n; i++) {
    const b = bytes[i];
    cells.push({
      hex: b.toString(16).padStart(2, '0').toUpperCase(),
      ascii: b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '·',
      matched: i < matchedBytes,
    });
  }
  return cells;
}

/** Panjang magic cocok (byte) dari string hex hasil deteksi. */
export function matchedByteCount(matchedHex: string | undefined | null): number {
  if (!matchedHex) return 0;
  const clean = matchedHex.replace(/[^0-9a-fA-F]/g, '');
  return Math.floor(clean.length / 2);
}

export type VerdictKind = 'cocok' | 'tidak-cocok' | 'heuristik' | 'tidak-dikenal';

/** Klasifikasi vonis detektor untuk chip filter. */
export function verdictKind(input: {
  hasFormat: boolean;
  heuristic: boolean;
  extensionStatus: 'cocok' | 'tidak-cocok' | 'tidak-dikenal';
}): VerdictKind {
  if (input.extensionStatus === 'tidak-cocok') return 'tidak-cocok';
  if (input.hasFormat) return 'cocok';
  if (input.heuristic) return 'heuristik';
  return 'tidak-dikenal';
}

export const VERDICT_LABELS: Record<VerdictKind, string> = {
  cocok: 'Ekstensi cocok',
  'tidak-cocok': 'Ekstensi tidak cocok',
  heuristik: 'Tebakan heuristik',
  'tidak-dikenal': 'Tidak dikenal',
};
