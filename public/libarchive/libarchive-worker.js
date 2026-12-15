// Worker ekstrak arsip (TAM-7): libarchive.js 2.0.2
// (wrapper MIT; libarchive 3.7.2 BSD-2-Clause di dalamnya,
// kode RAR sendiri bukan unRAR; komponen kripto OpenSSL
// terdeteksi di build — notice public/licenses/
// libarchive-MIT-BSD.txt). Glue + wasm di-self-host
// /libarchive/* (prepare-libarchive.mjs), dimuat lazy
// hanya halaman ekstrak-7z-rar. Parser arsip adalah
// permukaan serangan: jalan di worker terpisah, cap entri
// + cap ukuran deklarasi ditegakkan DI SINI sebelum data
// entri dibaca, password hanya di memori worker sesi ini,
// isi entri tidak pernah dieksekusi/diikuti symlink-nya
// (vonis traversal/symlink di halaman, arsip.ts).
import libarchive from './libarchive-glue.js';

const CAP_ENTRI = 5000;
const TYPE_MAP = {
  32768: 'FILE', 16384: 'DIR', 40960: 'SYMBOLIC_LINK',
  49152: 'SOCKET', 8192: 'CHARACTER_DEVICE',
  24576: 'BLOCK_DEVICE', 4096: 'NAMED_PIPE',
};

let modul = null;
let siap = null;
let filePtr = 0;
let fileLen = 0;
let password = null;

async function init() {
  if (!siap) {
    const m = {
      locateFile: (p) => '/libarchive/' + p,
      print: () => {},
      printErr: () => {},
    };
    siap = libarchive(m).then(() => {
      const c = (nama, ret, args) => m.cwrap(nama, ret, args);
      modul = {
        m,
        getVersion: c('get_version', 'string', []),
        openArchive: c('archive_open', 'number', ['number', 'number', 'string', 'string']),
        getNextEntry: c('get_next_entry', 'number', ['number']),
        getFileData: c('get_filedata', 'number', ['number', 'number']),
        skipEntry: c('archive_read_data_skip', 'number', ['number']),
        closeArchive: c('archive_close', null, ['number']),
        getEntrySize: c('archive_entry_size', 'number', ['number']),
        getEntryName: c('archive_entry_pathname', 'string', ['number']),
        getEntryType: c('archive_entry_filetype', 'number', ['number']),
        getEntryMtime: c('archive_entry_mtime_nsec', 'number', ['number']),
        getError: c('archive_error_string', 'string', ['number']),
        hasEncrypted: c('archive_read_has_encrypted_entries', 'number', ['number']),
        malloc: c('malloc', 'number', ['number']),
        free: c('free', null, ['number']),
      };
      return modul;
    });
  }
  return siap;
}

function bukaArsip() {
  const a = modul.openArchive(filePtr, fileLen, password, 'en_US.UTF-8');
  if (!a) throw new Error('Arsip tidak dapat dibuka (format tidak dikenali atau rusak).');
  return a;
}

function daftar() {
  const a = bukaArsip();
  try {
    const entries = [];
    let encrypted = false;
    for (;;) {
      const e = modul.getNextEntry(a);
      if (!e) break;
      if (entries.length >= CAP_ENTRI)
        throw new Error(`Arsip berisi lebih dari ${CAP_ENTRI.toLocaleString('id-ID')} entri — melewati batas tool.`);
      const path = modul.getEntryName(e) || '';
      entries.push({
        path: path.slice(0, 4096),
        size: modul.getEntrySize(e),
        type: TYPE_MAP[modul.getEntryType(e)] || 'OTHER',
        lastModified: modul.getEntryMtime(e),
      });
      if (modul.hasEncrypted(a) > 0) encrypted = true;
      modul.skipEntry(a);
    }
    if (!entries.length) {
      const err = modul.getError(a);
      if (err && /passphrase|encrypt/i.test(err)) encrypted = true;
      else if (err) throw new Error(`Arsip tidak terbaca: ${err}`);
    }
    return { entries, encrypted, versi: modul.getVersion() };
  } finally {
    modul.closeArchive(a);
  }
}

function ekstrak(index, pathHarap, maxBytes) {
  const a = bukaArsip();
  try {
    let i = -1;
    for (;;) {
      const e = modul.getNextEntry(a);
      if (!e) break;
      i += 1;
      if (i !== index) { modul.skipEntry(a); continue; }
      const path = modul.getEntryName(e) || '';
      if (path !== pathHarap)
        throw new Error('Entri berubah sejak daftar dibuat — buka ulang arsipnya.');
      const size = modul.getEntrySize(e);
      // Cap deklarasi SEBELUM membaca data: getFileData
      // mengalokasi sebesar ukuran deklarasi di heap wasm.
      if (!(size >= 0) || size > maxBytes)
        throw new Error(`Ukuran entri ${size} B melewati batas ${maxBytes} B — ekstraksi ditolak (kemungkinan arsip bom).`);
      const ptr = modul.getFileData(a, size);
      if (ptr < 0) {
        const err = modul.getError(a) || 'gagal membaca entri';
        throw new Error(err);
      }
      const data = modul.m.HEAPU8.slice(ptr, ptr + size);
      modul.free(ptr);
      return data;
    }
    throw new Error('Entri tidak ditemukan di arsip.');
  } finally {
    modul.closeArchive(a);
  }
}

self.onmessage = async (ev) => {
  const { id, aksi, bytes, password: pw, index, path, maxBytes } = ev.data ?? {};
  try {
    await init();
    if (aksi === 'buka') {
      if (filePtr) { modul.free(filePtr); filePtr = 0; }
      const arr = new Uint8Array(bytes);
      fileLen = arr.length;
      filePtr = modul.malloc(Math.max(1, fileLen));
      if (!filePtr) throw new Error('Memori worker tidak cukup untuk arsip ini.');
      modul.m.HEAPU8.set(arr, filePtr);
      password = pw || null;
      const hasil = daftar();
      self.postMessage({ id, ok: true, ...hasil });
      return;
    }
    if (aksi === 'password') {
      password = pw || null;
      const hasil = daftar();
      self.postMessage({ id, ok: true, ...hasil });
      return;
    }
    if (aksi === 'ekstrak') {
      const data = ekstrak(index, path, maxBytes);
      self.postMessage({ id, ok: true, data: data.buffer, size: data.length }, [data.buffer]);
      return;
    }
    if (aksi === 'tutup') {
      if (filePtr) { modul.free(filePtr); filePtr = 0; }
      password = null;
      self.postMessage({ id, ok: true });
      return;
    }
    throw new Error('Aksi tidak dikenal.');
  } catch (e) {
    self.postMessage({ id, ok: false, error: String(e?.message ?? e) });
  }
};
