// Kontrak komunikasi Tier-1 Kategori 3 (konsep §5B).
// Satu worker persisten (dev-lite-worker.ts) melayani semua aksi dev-lite;
// respons membawa output + meta JSON + diagnostics terstruktur.

export type DevLiteAction =
  | 'json-format'
  | 'json-validate'
  | 'jsonpath-query'
  | 'json-to-go'
  | 'json-to-ts-zod'
  | 'html-entities'
  | 'json-to-csv'
  | 'csv-to-json'
  | 'json-to-xml'
  | 'xml-to-json'
  | 'text-diff'
  | 'cron-parse'
  | 'curl-convert'
  | 'regex-re2';

export type DevSchemaAction =
  | 'json-to-yaml'
  | 'yaml-to-json'
  | 'json-to-toml'
  | 'toml-to-json'
  | 'json-schema-validate'
  | 'code-minify';

export type DevOpenApiAction = 'openapi-validate';

export interface DevJobRequest {
  jobId: string;
  action: DevLiteAction | DevSchemaAction;
  input: string;
  secondaryInput?: string; // Diff (teks B), JSON Schema (schema), JSONPath (query)
  options: Record<string, unknown>;
}

export interface DevDiagnostic {
  severity: 'error' | 'warning' | 'info';
  line?: number;
  column?: number;
  path?: string; // JSON Pointer atau JSONPath
  message: string;
}

export type DevJobResponse =
  | {
      jobId: string;
      ok: true;
      output: string;
      elapsedMs: number;
      meta?: Record<string, unknown>;
      diagnostics?: DevDiagnostic[];
    }
  | {
      jobId: string;
      ok: false;
      code:
        | 'SYNTAX_ERROR'
        | 'VALIDATION_FAILED'
        | 'INPUT_TOO_LARGE'
        | 'TIMEOUT_REDOS'
        | 'UNSUPPORTED_REMOTE_REF'
        | 'INTERNAL_ERROR';
      message: string;
      diagnostics?: DevDiagnostic[];
    };
