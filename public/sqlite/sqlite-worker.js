// Worker SQLite hanya-baca (TAM-5): sql.js 1.17.0 (MIT,
// SQLite public domain) self-host /sqlite/sql-wasm-browser.*
// (prepare-sqljs.mjs). Hanya-baca lapis worker: PRAGMA
// query_only=ON sesudah DB dibuka, tidak ada pesan ekspor/
// simpan DB, ekstensi tidak dimuat. Query sudah divalidasi
// hanya-baca di halaman (sqlite.ts) sebelum sampai sini;
// pesan error SQLite diteruskan apa adanya. Hasil dibatasi
// cap baris dari halaman (ambil cap+1 untuk label potong).
'use strict';
let db = null;
let siap = null;

async function init() {
  if (!siap) {
    importScripts('/sqlite/sql-wasm-browser.js');
    siap = initSqlJs({
      locateFile: (f) => '/sqlite/' + f,
    });
  }
  return siap;
}

function skema() {
  const res = db.exec(
    "SELECT type, name, tbl_name, sql FROM sqlite_master "
    + "WHERE name NOT LIKE 'sqlite_%' ORDER BY rowid");
  if (!res.length) return [];
  return res[0].values.map((r) => ({
    jenis: r[0], nama: r[1], tabelInduk: r[2], sql: r[3] || '',
  }));
}

self.onmessage = async (ev) => {
  const { id, aksi, bytes, sql, cap } = ev.data;
  try {
    const SQL = await init();
    if (aksi === 'buka') {
      if (db) { db.close(); db = null; }
      db = new SQL.Database(new Uint8Array(bytes));
      // Lapis hanya-baca di mesin: tolak tulis apa pun.
      db.run('PRAGMA query_only = ON;');
      const versi = db.exec('SELECT sqlite_version() AS v');
      self.postMessage({
        id, ok: true, skema: skema(),
        versi: versi[0]?.values[0][0] || '',
      });
      return;
    }
    if (aksi === 'contoh') {
      if (db) { db.close(); db = null; }
      db = new SQL.Database();
      db.run([
        'CREATE TABLE produk (id INTEGER PRIMARY KEY, nama TEXT, harga INTEGER, stok INTEGER);',
        "INSERT INTO produk VALUES (1,'Kopi Arabika 1kg',185000,140),(2,'Teh Melati 500g',42000,320),(3,'Gula Aren 1kg',38000,95),(4,'Kakao Bubuk 250g',67000,60);",
        'CREATE TABLE pesanan (id INTEGER PRIMARY KEY, produk_id INTEGER REFERENCES produk(id), jumlah INTEGER, tanggal TEXT, lunas INTEGER);',
        "INSERT INTO pesanan VALUES (1,1,12,'2026-12-01',1),(2,2,30,'2026-12-02',1),(3,3,8,'2026-12-03',0),(4,1,5,'2026-12-04',1);",
        'CREATE VIEW ringkasan AS SELECT p.nama, SUM(o.jumlah) AS total_terjual FROM pesanan o JOIN produk p ON p.id=o.produk_id GROUP BY p.nama;',
        'CREATE INDEX idx_pesanan_produk ON pesanan(produk_id);',
      ].join('\n'));
      db.run('PRAGMA query_only = ON;');
      const versi = db.exec('SELECT sqlite_version() AS v');
      self.postMessage({ id, ok: true, skema: skema(),
        versi: versi[0]?.values[0][0] || '' });
      return;
    }
    if (!db) throw new Error('Database belum dibuka.');
    if (aksi === 'query') {
      const t0 = Date.now();
      const stmt = db.prepare(sql);
      try {
        const kolom = stmt.getColumnNames();
        const baris = [];
        let terpotong = false;
        while (stmt.step()) {
          if (baris.length >= cap) { terpotong = true; break; }
          baris.push(stmt.get());
        }
        self.postMessage({
          id, ok: true, kolom, baris, terpotong,
          ms: Date.now() - t0,
        });
      } finally {
        stmt.free();
      }
      return;
    }
    throw new Error('Aksi worker tidak dikenal: ' + aksi);
  } catch (e) {
    self.postMessage({
      id, ok: false,
      error: String((e && e.message) || e),
    });
  }
};
