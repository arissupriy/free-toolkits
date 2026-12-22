// sqlite-viewer (TAM-5, spec §5.3.2): logika murni penampil
// SQLite hanya-baca. Engine sql.js 1.17.0 (MIT, SQLite
// public domain) wasm 688.280 B di worker klasik self-host
// (public/sqlite/, pola wawoff2 TAM-3). Hanya-baca ditegakkan
// tiga lapis: (1) validasi query di sini — satu statement
// SELECT/WITH..SELECT/EXPLAIN SELECT/PRAGMA baca saja;
// (2) PRAGMA query_only=ON di worker; (3) tidak ada jalur
// ekspor/simpan DB — berkas asli tidak pernah diubah.
// DB berbahaya tidak mengeksekusi apa pun di luar query baca
// yang diketik pengguna: trigger/view tidak dijalankan saat
// membuka, ekstensi tidak dimuat. Cap berlabel: berkas
// <= 50 MB (seluruh DB masuk memori tab, kira-kira 2-3x
// ukuran berkas), hasil query ditampilkan/diekspor maks
// 1.000 baris dengan label pemotongan jujur. Ekspor CSV
// dilindungi formula injection pola proyek. Nol
// penyimpanan, nol jaringan, nol console di modul ini.
import { amanFormulaCsv } from './excel.ts';

/** Cap berkas DB: 50 MB (seluruhnya masuk memori tab). */
export const CAP_DB_BYTES = 50 * 1024 * 1024;
/** Baris pratinjau saat tabel diketuk. */
export const PRATINJAU_DB_BARIS = 100;
/** Cap baris hasil query yang ditampilkan + diekspor. */
export const CAP_HASIL_BARIS = 1000;

export type SelDb = string | number | null | Uint8Array;

export interface HasilQuery {
  kolom: string[];
  baris: SelDb[][];
  /** True bila hasil asli melebihi CAP_HASIL_BARIS. */
  terpotong: boolean;
  ms: number;
}

export interface ObjekSkema {
  nama: string;
  jenis: 'table' | 'view' | 'index' | 'trigger';
  sql: string;
  tabelInduk: string;
}

/** Magic bytes header SQLite: "SQLite format 3\0" (16 byte). */
export function adalahSqlite(bytes: Uint8Array): boolean {
  const magic = 'SQLite format 3\0';
  if (bytes.length < 16) return false;
  for (let i = 0; i < 16; i++) {
    if (bytes[i] !== magic.charCodeAt(i)) return false;
  }
  return true;
}

const PRAGMA_BACA = new Set([
  'table_info', 'table_xinfo', 'index_list', 'index_info',
  'foreign_key_list', 'integrity_check', 'quick_check',
  'database_list', 'compile_options', 'function_list',
  'module_list', 'pragma_list', 'collation_list',
  'user_version', 'application_id', 'page_count', 'page_size',
  'encoding', 'schema_version', 'freelist_count',
]);

const KATA_TULIS = /\b(insert|update|delete|drop|alter|create|replace|vacuum|attach|detach|reindex|analyze|truncate|grant|revoke)\b/i;

/** Buang string/komentar agar pemindaian kata kunci jujur. */
function bersihkanSql(sql: string): string {
  return sql
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""')
    .replace(/`[^`]*`/g, '``')
    .replace(/\[[^\]]*\]/g, '[]');
}

export interface VonisQuery { ok: boolean; pesan: string }

/**
 * Validasi query hanya-baca. Satu statement; SELECT,
 * WITH ... SELECT, EXPLAIN SELECT, atau PRAGMA baca dari
 * daftar putih. Kata tulis di mana pun (termasuk di dalam
 * WITH ... DELETE) ditolak berpesan.
 */
export function validasiQueryBaca(sqlMentah: string, locale: 'id' | 'en' = 'id'): VonisQuery {
  const en = locale === 'en';
  const sql = sqlMentah.trim();
  if (!sql) return { ok: false, pesan: en ? 'Write a SELECT query first.' : 'Tulis query SELECT dulu.' };
  const bersih = bersihkanSql(sql).trim().replace(/;\s*$/, '');
  if (bersih.includes(';')) {
    return {
      ok: false,
      pesan: en ? 'One query per run — split statements by running them one at a time.' : 'Satu query saja per jalan — pisahkan statement dengan menjalankan satu per satu.',
    };
  }
  const awal = bersih.match(/^[a-z]+/i)?.[0].toLowerCase() ?? '';
  if (KATA_TULIS.test(bersih)) {
    return {
      ok: false,
      pesan: en ? 'This viewer is read-only: INSERT/UPDATE/DELETE/DROP and friends are rejected. Your DB file is not modified.' : 'Viewer ini hanya-baca: INSERT/UPDATE/DELETE/DROP dan kawan-kawannya ditolak. Berkas DB-mu tidak diubah.',
    };
  }
  if (awal === 'select' || awal === 'values') return { ok: true, pesan: '' };
  if (awal === 'with') {
    return /\bselect\b/i.test(bersih)
      ? { ok: true, pesan: '' }
      : { ok: false, pesan: en ? 'WITH must end in SELECT in this read-only viewer.' : 'WITH harus diakhiri SELECT di viewer hanya-baca ini.' };
  }
  if (awal === 'explain') {
    return /^\s*explain\s+(query\s+plan\s+)?(select|with)\b/i.test(bersih)
      ? { ok: true, pesan: '' }
      : { ok: false, pesan: en ? 'EXPLAIN is only for SELECT in this viewer.' : 'EXPLAIN hanya untuk SELECT di viewer ini.' };
  }
  if (awal === 'pragma') {
    const nama = bersih.match(/^\s*pragma\s+(?:\w+\.)?(\w+)/i)?.[1]
      .toLowerCase() ?? '';
    if (bersih.includes('=')) {
      return { ok: false, pesan: en ? 'PRAGMAs that change settings are rejected — this viewer is read-only.' : 'PRAGMA yang mengubah setelan ditolak — viewer ini hanya-baca.' };
    }
    return PRAGMA_BACA.has(nama)
      ? { ok: true, pesan: '' }
      : { ok: false, pesan: en ? `PRAGMA ${nama || '?'} is not on this viewer's read list.` : `PRAGMA ${nama || '?'} tidak ada di daftar baca viewer ini.` };
  }
  return {
    ok: false,
    pesan: en ? 'This viewer only runs SELECT (or WITH … SELECT / read PRAGMAs). Other queries are rejected before touching the database.' : 'Viewer ini hanya menjalankan SELECT (atau WITH … SELECT / PRAGMA baca). Query lain ditolak sebelum menyentuh database.',
  };
}

/** Kutip identifier SQLite dengan aman. */
export function kutipIdent(nama: string): string {
  return `"${nama.replace(/"/g, '""')}"`;
}

/** Chip contoh query dari skema nyata (bukan karangan). */
export function contohQuery(skema: ObjekSkema[], locale: 'id' | 'en' = 'id'): { label: string; sql: string }[] {
  const en = locale === 'en';
  const tabel = skema.filter((o) => o.jenis === 'table'
    && !o.nama.startsWith('sqlite_'));
  const hasil: { label: string; sql: string }[] = [];
  if (tabel[0]) {
    hasil.push({
      label: `SELECT ${tabel[0].nama}`,
      sql: `SELECT * FROM ${kutipIdent(tabel[0].nama)} LIMIT 100;`,
    });
    hasil.push({
      label: en ? 'Count rows' : 'Hitung baris',
      sql: `SELECT COUNT(*) AS jumlah_baris FROM ${kutipIdent(tabel[0].nama)};`,
    });
  }
  if (tabel[1]) {
    hasil.push({
      label: `SELECT ${tabel[1].nama}`,
      sql: `SELECT * FROM ${kutipIdent(tabel[1].nama)} LIMIT 100;`,
    });
  }
  hasil.push({
    label: en ? 'List tables' : 'Daftar tabel',
    sql: "SELECT type, name, tbl_name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name;",
  });
  if (tabel[0]) {
    hasil.push({
      label: en ? 'Sample GROUP BY' : 'GROUP BY contoh',
      sql: en
        ? `-- Replace the column with your category column\nSELECT COUNT(*) AS jumlah FROM ${kutipIdent(tabel[0].nama)} GROUP BY 1 ORDER BY jumlah DESC;`
        : `-- Ganti kolomnya dengan kolom kategorimu\nSELECT COUNT(*) AS jumlah FROM ${kutipIdent(tabel[0].nama)} GROUP BY 1 ORDER BY jumlah DESC;`,
    });
  }
  return hasil;
}

/** Tampilan sel: NULL berlabel, BLOB diringkas byte-nya. */
export function formatSelDb(sel: SelDb, locale: 'id' | 'en' = 'id'): string {
  if (sel === null || sel === undefined) return 'NULL';
  if (sel instanceof Uint8Array) return locale === 'en' ? `BLOB ${sel.length} bytes` : `BLOB ${sel.length} byte`;
  return String(sel);
}

function selCsv(sel: SelDb): string {
  if (sel === null || sel === undefined) return '';
  if (sel instanceof Uint8Array) {
    const hex = [...sel.slice(0, 32)]
      .map((b) => b.toString(16).padStart(2, '0')).join('');
    return `blob:${sel.length}B:${hex}${sel.length > 32 ? '…' : ''}`;
  }
  if (typeof sel === 'string') return amanFormulaCsv(sel);
  return String(sel);
}

function kutipCsv(teks: string): string {
  return /[",\n\r;]/.test(teks) ? `"${teks.replace(/"/g, '""')}"` : teks;
}

/** Hasil query -> CSV anti formula-injection. */
export function hasilKeCsv(hasil: HasilQuery): string {
  const baris = [hasil.kolom.map((k) => kutipCsv(amanFormulaCsv(k))).join(',')];
  for (const r of hasil.baris) {
    baris.push(r.map((sel) => kutipCsv(selCsv(sel))).join(','));
  }
  return baris.join('\r\n') + '\r\n';
}

/** Hasil query -> JSON array objek (BLOB jadi ringkasan hex). */
export function hasilKeJson(hasil: HasilQuery): string {
  const objek = hasil.baris.map((r) => {
    const o: Record<string, string | number | null> = {};
    hasil.kolom.forEach((k, i) => {
      const sel = r[i];
      if (sel instanceof Uint8Array) {
        o[k] = selCsv(sel);
      } else {
        o[k] = sel ?? null;
      }
    });
    return o;
  });
  return JSON.stringify(objek, null, 2);
}

/** Urutkan baris hasil (klik header): angka sadar, NULL terakhir. */
export function urutkanBaris(
  baris: SelDb[][], kolom: number, naik: boolean,
): SelDb[][] {
  const arah = naik ? 1 : -1;
  return [...baris].sort((a, b) => {
    const x = a[kolom]; const y = b[kolom];
    if (x === null || x === undefined) return 1;
    if (y === null || y === undefined) return -1;
    if (typeof x === 'number' && typeof y === 'number') {
      return (x - y) * arah;
    }
    return formatSelDb(x).localeCompare(formatSelDb(y), 'id') * arah;
  });
}
