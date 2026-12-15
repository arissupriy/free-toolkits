// LAB-1: adapter SQLite resmi (@sqlite.org/sqlite-wasm 3.55.0-build1,
// Apache-2.0; pemrosesan paket disetujui Aris 2026-12-16) ke kontrak
// DbAdapter dunia virtual. In-memory saja: tanpa OPFS, jadi tanpa
// COOP/COEP dan CSP produksi tidak dilonggarkan. Dipakai Worker
// browser dan tes Node (entry node paket yang sama).
import type { DbAdapter } from './world.ts';

export function officialAdapter(sqlite3: any): DbAdapter & { version: string; close(): void } {
  const db = new sqlite3.oo1.DB(':memory:', 'c');
  return {
    version: sqlite3.version.libVersion,
    close: () => db.close(),
    exec(sql: string) {
      const columns: string[] = [];
      const values = db.exec({ sql, rowMode: 'array', columnNames: columns, returnValue: 'resultRows' });
      return values.length || columns.length ? [{ columns, values }] : [];
    },
  };
}
