// Deklarasi tipe subset Papa Parse 5.7.1 yang dipakai csv-pipeline
// (paket papaparse tidak membawa tipe dan @types tidak dipin — hanya
// permukaan API yang benar-benar dipakai yang dideklarasikan, sesuai
// sumber node_modules/papaparse/papaparse.js).
declare module 'papaparse' {
  export interface PapaParseMeta {
    delimiter: string;
    linebreak: string;
    aborted: boolean;
    truncated: boolean;
    cursor: number;
    fields?: string[];
  }

  export interface PapaParseError {
    type: string;
    code: string;
    message: string;
    row: number;
  }
  export interface PapaParseMeta {
    delimiter: string;
    linebreak: string;
    aborted: boolean;
    truncated: boolean;
    cursor: number;
    fields?: string[];
  }
  export interface PapaParseResult<T> {
    data: T;
    errors: PapaParseError[];
    meta: PapaParseMeta;
  }
  export interface PapaParseHandle {
    abort: () => void;
    pause: () => void;
    resume: () => void;
  }
  export interface PapaConfig {
    delimiter?: string;
    newline?: string;
    quoteChar?: string;
    escapeChar?: string;
    header?: boolean;
    transformHeader?: (header: string, index: number) => string;
    dynamicTyping?: boolean;
    preview?: number;
    encoding?: string;
    worker?: boolean;
    comments?: boolean | string;
    step?: (results: PapaParseResult<string[]>, handle: PapaParseHandle) => void;
    chunk?: (results: PapaParseResult<string[][]>, handle: PapaParseHandle) => void;
    chunkSize?: number;
    complete?: (results: PapaParseResult<unknown>) => void;
    error?: (error: Error) => void;
    skipEmptyLines?: boolean | 'greedy';
    delimitersToGuess?: string[];
    fastMode?: boolean;
  }
  export interface PapaUnparseConfig {
    quotes?: boolean | boolean[] | ((value: unknown, col: number) => boolean);
    quoteChar?: string;
    escapeChar?: string;
    delimiter?: string;
    header?: boolean;
    newline?: string;
    skipEmptyLines?: boolean | 'greedy';
    columns?: string[];
    escapeFormulae?: boolean | RegExp;
  }
  export function parse<T>(input: File | string, config?: PapaConfig): PapaParseResult<T> | void;
  export function unparse(data: string[][] | Record<string, unknown>[], config?: PapaUnparseConfig): string;
  const Papa: {
    parse: typeof parse;
    unparse: typeof unparse;
    LocalChunkSize: number;
    BAD_DELIMITERS: string[];
  };
  export default Papa;
}
