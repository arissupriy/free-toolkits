// Kontrak text-lite Kategori 5 (delta 05-14) — cerminan persis
// wasm/pkg/textlite/dispatch.go. Semua nilai dari pengguna dirender
// sebagai text node, TIDAK PERNAH innerHTML. Teks pengguna tidak
// pernah disimpan (tanpa localStorage) dan tidak pernah di-log.
export type TextLiteAction =
  | 'extract'
  | 'escape-codec'
  | 'lines-process'
  | 're2-replace';

// Kode error yang dipin (delta 05-14) + kode generik pipeline.
export const TEXT_ERROR_CODES = [
  'VALIDATION_FAILED',
  'INTERNAL_ERROR',
  'INPUT_TOO_LARGE',
  'INVALID_ESCAPE_SEQUENCE',
  'PATTERN_UNSUPPORTED_IN_RE2',
  'INVALID_REGEX',
] as const;
export type TextErrorCode = (typeof TEXT_ERROR_CODES)[number];

export interface ExtractedItem {
  value: string;
  occurrences: number;
}

export interface ExtractedUrl {
  value: string;
  occurrences: number;
  punycodeHost?: string;
  unicodeHost?: string;
}

export interface ExtractedIp {
  value: string;
  version: 4 | 6;
  occurrences: number;
}

export interface RejectedCandidate {
  value: string;
  kind: 'email' | 'url' | 'ipv4' | 'ipv6';
  reason: string;
}

export interface ExtractResult {
  tool: 'extract';
  emails: ExtractedItem[];
  urls: ExtractedUrl[];
  ips: ExtractedIp[];
  rejected: RejectedCandidate[];
  stats: {
    inputBytes: number;
    emailCount: number;
    urlCount: number;
    ipCount: number;
    rejectedCount: number;
    truncated?: boolean;
  };
}

export type SqlDialect = 'standard' | 'mysql' | 'postgresql' | 'sqlserver' | 'sqlite';
export type EscapeTarget = 'json' | 'sql' | 'go' | 'javascript' | 'xml';

export interface EscapeResult {
  tool: 'escape-codec';
  target: EscapeTarget;
  dialect?: SqlDialect;
  mode: 'escape' | 'unescape';
  result: string;
  inputBytes: number;
  outputBytes: number;
  residualEscape?: boolean;
}

export interface LinesResult {
  tool: 'lines-process';
  result: string;
  stats: { linesIn: number; linesOut: number; removed: number };
}

export interface Re2Sample {
  match: string;
  replacement: string;
}

export interface Re2ReplaceResult {
  tool: 're2-replace';
  result: string;
  matches: number;
  samples?: Re2Sample[];
}

export type TextResultData =
  | ExtractResult
  | EscapeResult
  | LinesResult
  | Re2ReplaceResult
  | Record<string, unknown>;

export interface TextJobResponse {
  jobId: string;
  ok: boolean;
  data?: TextResultData;
  code?: string;
  message?: string;
  elapsedMs?: number;
}
