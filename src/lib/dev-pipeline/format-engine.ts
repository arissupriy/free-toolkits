// Format engine (#45 SQL + #46 beautify) — logika murni yang bisa diuji
// di Node dan dipakai worker (prettier-worker.ts). Import dinamis agar
// pustaka besar (prettier + plugin) hanya dimuat saat pertama dipakai.
import { format as formatSqlLib, supportedDialects } from 'sql-formatter';

export type KeywordCase = 'upper' | 'lower' | 'preserve';

export interface DialectOption {
  id: string;
  label: string;
}

// Dialek yang ditampilkan di UI — subset kanonis dari supportedDialects
// (tanpa alias 'tsql'/'sql' ganda; 'transactsql' = T-SQL).
const DIALECT_LABELS: Record<string, string> = {
  sql: 'SQL standar',
  postgresql: 'PostgreSQL',
  mysql: 'MySQL',
  mariadb: 'MariaDB',
  sqlite: 'SQLite',
  bigquery: 'BigQuery',
  transactsql: 'T-SQL (SQL Server)',
  clickhouse: 'ClickHouse',
  snowflake: 'Snowflake',
  redshift: 'Redshift',
  hive: 'Hive',
  spark: 'Spark SQL',
  trino: 'Trino',
  duckdb: 'DuckDB',
  plsql: 'PL/SQL (Oracle)',
  db2: 'DB2',
  n1ql: 'N1QL (Couchbase)',
  tidb: 'TiDB',
  singlestoredb: 'SingleStoreDB',
};

export const SQL_DIALECTS: DialectOption[] = supportedDialects
  .filter((d) => d in DIALECT_LABELS)
  .map((d) => ({ id: d, label: DIALECT_LABELS[d] }));

// formatSqlText memformat satu kueri SQL. Melempar Error berbahasa
// Indonesia bila input kosong, dialek tak dikenal, atau SQL tidak valid.
export function formatSqlText(input: string, dialect: string, keywordCase: KeywordCase): string {
  if (!input.trim()) throw new Error('SQL kosong — tempel kueri dulu.');
  if (!SQL_DIALECTS.some((d) => d.id === dialect)) {
    throw new Error(`Dialek SQL tidak dikenal: ${dialect}.`);
  }
  try {
    return formatSqlLib(input, { language: dialect as never, keywordCase });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`SQL tidak bisa diformat: ${msg}`);
  }
}

export type BeautifyLanguage = 'html' | 'css' | 'js' | 'ts';

// MinifyLanguage: bahasa yang didukung tdewolff/minify di dev-schema.
// TypeScript sengaja tidak ada — minifier JS tidak memahami sintaks TS;
// pengguna TS diarahkan ke Beautify (DEV-4).
export type MinifyLanguage = 'html' | 'css' | 'js';

export const BEAUTIFY_LANGUAGES: { id: BeautifyLanguage; label: string; parser: string }[] = [
  { id: 'html', label: 'HTML', parser: 'html' },
  { id: 'css', label: 'CSS', parser: 'css' },
  { id: 'js', label: 'JavaScript', parser: 'babel' },
  { id: 'ts', label: 'TypeScript', parser: 'typescript' },
];

// beautifyText memformat kode dengan prettier/standalone. Plugin dimuat
// dinamis per bahasa — JS/TS WAJIB babel + estree (tanpa estree, prettier
// langsung throw; lihat jebakan 5 konsep). Melempar Error bila bahasa
// tak dikenal atau kode tidak valid.
export async function beautifyText(code: string, language: BeautifyLanguage): Promise<string> {
  const lang = BEAUTIFY_LANGUAGES.find((l) => l.id === language);
  if (!lang) throw new Error(`Bahasa tidak dikenal: ${language}.`);
  if (!code.trim()) throw new Error('Kode kosong — tempel kode dulu.');
  const prettier = (await import('prettier/standalone')).default;
  try {
    switch (language) {
      case 'html': {
        const html = await import('prettier/plugins/html');
        return await prettier.format(code, { parser: 'html', plugins: [html] });
      }
      case 'css': {
        const postcss = await import('prettier/plugins/postcss');
        return await prettier.format(code, { parser: 'css', plugins: [postcss] });
      }
      case 'js': {
        const babel = await import('prettier/plugins/babel');
        const estree = await import('prettier/plugins/estree');
        return await prettier.format(code, { parser: 'babel', plugins: [babel, estree] });
      }
      case 'ts': {
        const ts = await import('prettier/plugins/typescript');
        const estree = await import('prettier/plugins/estree');
        return await prettier.format(code, { parser: 'typescript', plugins: [ts, estree] });
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Kode tidak bisa dirapikan: ${msg}`);
  }
}
