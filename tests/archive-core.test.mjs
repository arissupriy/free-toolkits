// Tes inti Kategori 6 ARC-1: fondasi file-pipeline (anggaran byte,
// validasi path anti zip-slip, parser central directory ZIP, inti
// buat/bongkar fflate, parser/penulis TAR). Fixture TAR berasal dari
// implementasi independen (archive/tar Go + GNU tar) di tests/fixtures/.
// Fixture ZIP terenkripsi dibangun pada level FLAG header (bit 0 GPBF)
// karena tidak ada penulis ZIP berenkripsi yang tersedia offline —
// yang diuji adalah deteksi flag + pelaporan, sesuai delta 06-07.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { ByteBudget } from '../src/lib/file-pipeline/budget.ts';
import { sanitizeDownloadName, validateEntryPath } from '../src/lib/file-pipeline/names.ts';
import { CodedError, bytesByteSource } from '../src/lib/file-pipeline/types.ts';
import { listZipEntries } from '../src/lib/file-pipeline/zip-listing.ts';
import { createZip, extractZip } from '../src/lib/file-pipeline/zip-core.ts';
import { createTar, extractTar, listTar } from '../src/lib/file-pipeline/tar-ops.ts';

const enc = (s) => strToU8(s);
const concat = (parts) => {
  const total = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

async function collectCreate(files, level) {
  const parts = [];
  const res = await createZip(files.map((f) => ({ name: f.name, source: bytesByteSource(f.data) })), {
    level,
    onChunk: (c) => parts.push(new Uint8Array(c)),
  });
  return { bytes: concat(parts), res };
}

async function extractAll(bytes, listing, budget = new ByteBudget()) {
  const got = new Map();
  const res = await extractZip(bytesByteSource(bytes), listing, new Set(listing.map((_, i) => i)), {
    budget,
    onEntryStart: (entry) => { if (!got.has(entry.name)) got.set(entry.name, []); },
    onChunk: (entry, _i, chunk) => {
      const arr = got.get(entry.name) ?? [];
      arr.push(new Uint8Array(chunk));
      got.set(entry.name, arr);
    },
  });
  const files = new Map([...got].map(([k, v]) => [k, concat(v)]));
  return { res, files };
}

// CRC-32 (untuk fixture ZIP64 tulisan tangan)
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(data) {
  let c = 0xffffffff;
  for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

describe('validateEntryPath (anti zip-slip)', () => {
  it('menolak traversal, absolut, drive letter, dan karakter kontrol', () => {
    for (const bad of ['../evil.txt', 'a/../../b.txt', '/abs.txt', 'C:\\evil.txt', 'C:/evil.txt', 'a\\..\\b.txt', 'ctrl\u0007.txt', '', '..\\win.txt']) {
      const v = validateEntryPath(bad);
      assert.equal(v.ok, false, `harus ditolak: ${JSON.stringify(bad)}`);
    }
  });
  it('menerima path relatif normal', () => {
    assert.equal(validateEntryPath('ok/file.txt').ok, true);
    assert.equal(validateEntryPath('folder/').ok, true);
    assert.equal(validateEntryPath('berkas biasa.txt').ok, true);
  });
  it('sanitasi nama unduhan mengambil basename dan membuang bidi/kontrol', () => {
    assert.equal(sanitizeDownloadName('../../etc/passwd'), 'passwd');
    assert.equal(sanitizeDownloadName('a/b\\c.txt'), 'c.txt');
    assert.equal(sanitizeDownloadName('foto\u202egpj.exe'), 'fotogpj.exe');
    assert.equal(sanitizeDownloadName(''), 'file');
  });
});

describe('ByteBudget (anggaran byte aktual)', () => {
  it('melempar OUTPUT_BUDGET_EXCEEDED dari hitungan aktual', () => {
    const b = new ByteBudget({ maxEntryBytes: 100, maxTotalBytes: 150 });
    b.beginEntry();
    b.add(60);
    assert.throws(() => b.add(41), (e) => e instanceof CodedError && e.code === 'OUTPUT_BUDGET_EXCEEDED');
  });
  it('menghitung rasio agregat untuk peringatan', () => {
    const b = new ByteBudget();
    b.addCompressed(10);
    b.beginEntry();
    b.add(2000);
    assert.equal(b.ratioWarning, true);
  });
});

describe('ZIP buat -> daftar -> bongkar (round-trip)', () => {
  it('byte-identik untuk DEFLATE dan Store, termasuk file kosong & nama unicode', async () => {
    const files = [
      { name: 'halo.txt', data: enc('halo dunia') },
      { name: 'kosong.bin', data: new Uint8Array(0) },
      { name: 'folder/berkas-é.txt', data: new Uint8Array([0, 1, 2, 250, 251, 252]) },
    ];
    for (const level of [6, 0]) {
      const { bytes } = await collectCreate(files, level);
      const listing = await listZipEntries(bytesByteSource(bytes));
      assert.equal(listing.length, 3);
      const { res, files: got } = await extractAll(bytes, listing);
      assert.equal(res.extracted.length, 3);
      for (const f of files) assert.deepEqual(got.get(f.name), f.data, `level ${level}: ${f.name}`);
    }
  });
});

describe('ZIP slip fixture', () => {
  it('semua nama traversal ditandai ditolak di daftar isi dan tidak diekstrak', async () => {
    const bytes = zipSync({
      '../evil.txt': enc('x'),
      '/abs.txt': enc('x'),
      'C:\\evil.txt': enc('x'),
      'baik.txt': enc('aman'),
    });
    const listing = await listZipEntries(bytesByteSource(bytes));
    const rejected = listing.filter((e) => e.rejectedReason);
    assert.equal(rejected.length, 3);
    const { res, files } = await extractAll(bytes, listing);
    assert.deepEqual([...files.keys()], ['baik.txt']);
    assert.equal(res.skipped.filter((s) => s.code === 'ENTRY_REJECTED').length, 3);
  });
  it('nama payload XSS lolos sebagai string polos (rendering teks diuji di smoke DOM)', async () => {
    const payload = '<img src=x onerror=alert(1)>.txt';
    const bytes = zipSync({ [payload]: enc('x') });
    const listing = await listZipEntries(bytesByteSource(bytes));
    assert.equal(listing[0].name, payload);
    assert.equal(listing[0].rejectedReason, undefined);
  });
});

describe('Entri terenkripsi (fixture level flag)', () => {
  it('terdeteksi dari bit 0 GPBF dan dilaporkan ENCRYPTED_ENTRY, bukan gagal diam', async () => {
    const bytes = new Uint8Array(zipSync({ 'rahasia.txt': enc('isi rahasia') }));
    // Local header di offset 0: flags @6. Central header: pindai signaturenya.
    bytes[6] |= 0x01;
    for (let i = 0; i + 4 < bytes.length; i++) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x01 && bytes[i + 3] === 0x02) {
        bytes[i + 8] |= 0x01;
        break;
      }
    }
    const listing = await listZipEntries(bytesByteSource(bytes));
    assert.equal(listing[0].encrypted, true);
    const { res, files } = await extractAll(bytes, listing);
    assert.equal(files.size, 0);
    assert.equal(res.skipped[0].code, 'ENCRYPTED_ENTRY');
  });
});

describe('Anggaran byte menghentikan bom (byte aktual, bukan header)', () => {
  it('header yang BERBOHONG soal ukuran tetap dihentikan dari byte aktual', async () => {
    const big = new Uint8Array(4 * 1024 * 1024); // 4 MiB nol — terkompresi kecil
    const bytes = new Uint8Array(zipSync({ 'bom.txt': big }));
    // Bohongi header: ukuran terdekompresi ditulis 16 byte (lokal @22, sentral @24).
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    dv.setUint32(22, 16, true);
    for (let i = 0; i + 4 < bytes.length; i++) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x01 && bytes[i + 3] === 0x02) {
        dv.setUint32(i + 24, 16, true);
        break;
      }
    }
    const listing = await listZipEntries(bytesByteSource(bytes));
    assert.equal(listing[0].uncompressedSize, 16); // kebohongan header terbaca apa adanya
    await assert.rejects(
      extractAll(bytes, listing, new ByteBudget({ maxEntryBytes: 1024 * 1024, maxTotalBytes: 1024 * 1024 })),
      (e) => e instanceof CodedError && e.code === 'OUTPUT_BUDGET_EXCEEDED',
    );
  });
  it('bom DEFLATE biasa dihentikan anggaran total', async () => {
    const bytes = zipSync({ 'nol.bin': new Uint8Array(8 * 1024 * 1024) });
    assert.ok(bytes.length < 100 * 1024, 'fixture memang kecil terkompresi');
    const listing = await listZipEntries(bytesByteSource(bytes));
    await assert.rejects(
      extractAll(bytes, listing, new ByteBudget({ maxTotalBytes: 2 * 1024 * 1024 })),
      (e) => e instanceof CodedError && e.code === 'OUTPUT_BUDGET_EXCEEDED',
    );
  });
});

describe('ZIP64 tulisan tangan (dipaksakan pada arsip kecil)', () => {
  it('ukuran dari extra ZIP64 terbaca benar dan isi terekstrak', async () => {
    const data = enc('zip64!');
    const crc = crc32(data);
    const name = enc('z64.txt');
    const u16 = (v) => [v & 0xff, (v >> 8) & 0xff];
    const u32 = (v) => [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff];
    const u64 = (v) => [...u32(v >>> 0), ...u32(Math.floor(v / 4294967296))];
    const extraLocal = [...u16(0x0001), ...u16(16), ...u64(data.length), ...u64(data.length)];
    const local = new Uint8Array([
      ...u32(0x04034b50), ...u16(45), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
      ...u32(crc), ...u32(0xffffffff), ...u32(0xffffffff), ...u16(name.length), ...u16(extraLocal.length),
      ...name, ...extraLocal, ...data,
    ]);
    const cdOffset = local.length;
    const extraCentral = [...u16(0x0001), ...u16(24), ...u64(data.length), ...u64(data.length), ...u64(0)];
    const central = new Uint8Array([
      ...u32(0x02014b50), ...u16(45), ...u16(45), ...u16(0), ...u16(0), ...u16(0), ...u16(0),
      ...u32(crc), ...u32(0xffffffff), ...u32(0xffffffff), ...u16(name.length), ...u16(extraCentral.length),
      ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(0xffffffff),
      ...name, ...extraCentral,
    ]);
    const cdSize = central.length;
    const z64Offset = cdOffset + cdSize;
    const z64 = new Uint8Array([
      ...u32(0x06064b50), ...u64(44), ...u16(45), ...u16(45), ...u32(0), ...u32(0),
      ...u64(1), ...u64(1), ...u64(cdSize), ...u64(cdOffset),
    ]);
    const locator = new Uint8Array([...u32(0x07064b50), ...u32(0), ...u64(z64Offset), ...u32(1)]);
    const eocd = new Uint8Array([
      ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(0xffff), ...u16(0xffff),
      ...u32(0xffffffff), ...u32(0xffffffff), ...u16(0),
    ]);
    const bytes = concat([local, central, z64, locator, eocd]);
    const listing = await listZipEntries(bytesByteSource(bytes));
    assert.equal(listing.length, 1);
    assert.equal(listing[0].uncompressedSize, data.length);
    const { files } = await extractAll(bytes, listing);
    assert.deepEqual(files.get('z64.txt'), data);
  });
});

describe('Nama non-UTF-8 (Shift-JIS tanpa flag EFS)', () => {
  it('terdekode ulang dengan encoding pilihan; bukan tebakan diam', async () => {
    // 'テスト.txt' dalam Shift-JIS = 10 byte.
    const sjis = new Uint8Array([0x83, 0x65, 0x83, 0x58, 0x83, 0x67, 0x2e, 0x74, 0x78, 0x74]);
    const bytes = new Uint8Array(zipSync({ SJISNAME12: enc('isi') }));
    // Ganti nama placeholder (10 byte ASCII) dengan byte SJIS + matikan flag EFS (bit 11).
    // Cari placeholder utuh — byte timestamp ZIP bisa mengandung 'S'
    // sebelum nama, jadi indexOf(0x53) tidak andal.
    const placeholder = enc('SJISNAME12');
    let nameAt = -1;
    for (let i = 0; i + placeholder.length <= bytes.length; i++) {
      if (placeholder.every((b, j) => bytes[i + j] === b)) { nameAt = i; break; }
    }
    assert.equal(nameAt, 30);
    bytes.set(sjis, 30);
    bytes[7] &= ~0x08; // flags lokal byte tinggi: bit 11 = 0x0800 -> byte @7 bit 3
    for (let i = 0; i + 4 < bytes.length; i++) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x01 && bytes[i + 3] === 0x02) {
        bytes.set(sjis, i + 46);
        bytes[i + 9] &= ~0x08;
        break;
      }
    }
    const listing = await listZipEntries(bytesByteSource(bytes), { legacyEncoding: 'shift-jis' });
    assert.equal(listing[0].utf8Name, false);
    assert.equal(listing[0].name, 'テスト.txt');
    const mojibake = await listZipEntries(bytesByteSource(bytes), { legacyEncoding: 'windows-1252' });
    assert.notEqual(mojibake[0].name, 'テスト.txt');
  });
});

const FIX = new URL('./fixtures/', import.meta.url);
const readFix = (n) => new Uint8Array(readFileSync(new URL(n, FIX)));

describe('TAR — vektor archive/tar Go', () => {
  it('USTAR + PAX + symlink/hardlink + dir + traversal terparse benar', async () => {
    const bytes = readFix('go-tar.tar');
    const listing = await listTar(bytesByteSource(bytes), { gzipped: false });
    assert.equal(listing.length, 6);
    const byName = new Map(listing.map((e) => [e.name, e]));
    assert.equal(byName.get('halo.txt')?.uncompressedSize, 12);
    const long = listing.find((e) => e.name.length > 150);
    assert.ok(long, 'nama PAX panjang ditemukan');
    assert.equal(byName.get('tautan')?.kind, 'symlink');
    assert.equal(byName.get('tautan')?.linkName, '/etc/passwd');
    assert.equal(byName.get('keras')?.kind, 'hardlink');
    assert.equal(byName.get('folder/')?.kind, 'dir');
    assert.ok(byName.get('../jahat.txt')?.rejectedReason, 'entri traversal ditandai ditolak');
  });
  it('ekstrak: isi benar; symlink & traversal dilewati dengan laporan', async () => {
    const bytes = readFix('go-tar.tar');
    const listing = await listTar(bytesByteSource(bytes), { gzipped: false });
    const got = new Map();
    const res = await extractTar(bytesByteSource(bytes), listing, new Set(listing.map((_, i) => i)), {
      gzipped: false,
      budget: new ByteBudget(),
      onChunk: (entry, _i, chunk) => {
        const arr = got.get(entry.name) ?? [];
        arr.push(new Uint8Array(chunk));
        got.set(entry.name, arr);
      },
    });
    assert.equal(new TextDecoder().decode(concat(got.get('halo.txt'))), 'halo dunia!\n');
    assert.ok(res.skipped.some((s) => s.name === 'tautan' && s.code === 'ENTRY_REJECTED'));
    assert.ok(res.skipped.some((s) => s.name === '../jahat.txt'));
    assert.ok(!got.has('tautan'), 'symlink TIDAK diwujudkan');
  });
  it('.tar.gz dari Go terdaftar & terekstrak sama', async () => {
    const bytes = readFix('go-tar.tar.gz');
    const listing = await listTar(bytesByteSource(bytes), { gzipped: true });
    assert.equal(listing.length, 6);
    const got = new Map();
    await extractTar(bytesByteSource(bytes), listing, new Set([0]), {
      gzipped: true,
      budget: new ByteBudget(),
      onChunk: (entry, _i, chunk) => {
        const arr = got.get(entry.name) ?? [];
        arr.push(new Uint8Array(chunk));
        got.set(entry.name, arr);
      },
    });
    assert.equal(new TextDecoder().decode(concat(got.get('halo.txt'))), 'halo dunia!\n');
  });
});

describe('TAR — vektor GNU tar', () => {
  it('longname GNU (L) terparse sebagai satu nama utuh', async () => {
    const bytes = readFix('gnu-tar.tar');
    const listing = await listTar(bytesByteSource(bytes), { gzipped: false });
    assert.equal(listing.length, 2);
    assert.ok(listing.some((e) => e.name === 'g.txt'));
    assert.ok(listing.some((e) => e.name.length === 126 && e.name.endsWith('.txt')));
  });
  it('sparse GNU dimaterialisasi penuh sesuai anggaran', async () => {
    const bytes = readFix('gnu-sparse.tar');
    const listing = await listTar(bytesByteSource(bytes), { gzipped: false });
    assert.equal(listing.length, 1);
    assert.equal(listing[0].sparse, true);
    assert.equal(listing[0].uncompressedSize, 1024 * 1024);
    const parts = [];
    const res = await extractTar(bytesByteSource(bytes), listing, new Set([0]), {
      gzipped: false,
      budget: new ByteBudget(),
      onChunk: (_e, _i, chunk) => parts.push(new Uint8Array(chunk)),
    });
    const data = concat(parts);
    assert.equal(data.length, 1024 * 1024);
    assert.equal(new TextDecoder().decode(data.subarray(0, 11)), 'sparse-data');
    assert.equal(new TextDecoder().decode(data.subarray(data.length - 4)), 'tail');
    assert.equal(data[500000], 0);
    assert.equal(res.extracted[0].bytes, 1024 * 1024);
  });
});

describe('TAR — penulis sendiri (round-trip)', () => {
  it('auto memilih PAX untuk nama panjang; terparse balik identik', async () => {
    const longName = `dir/${'p'.repeat(140)}.txt`;
    const files = [
      { name: 'a.txt', data: enc('isi a') },
      { name: longName, data: enc('isi panjang') },
    ];
    const parts = [];
    await createTar(files.map((f) => ({ name: f.name, source: bytesByteSource(f.data) })), {
      gzipped: false,
      onChunk: (c) => parts.push(new Uint8Array(c)),
    });
    const bytes = concat(parts);
    const listing = await listTar(bytesByteSource(bytes), { gzipped: false });
    assert.deepEqual(listing.map((e) => e.name), ['a.txt', longName]);
    const got = new Map();
    await extractTar(bytesByteSource(bytes), listing, new Set([0, 1]), {
      gzipped: false,
      budget: new ByteBudget(),
      onChunk: (entry, _i, chunk) => {
        const arr = got.get(entry.name) ?? [];
        arr.push(new Uint8Array(chunk));
        got.set(entry.name, arr);
      },
    });
    assert.deepEqual(got.get(longName) && concat(got.get(longName)), files[1].data);
  });
  it('format USTAR paksa menolak nama yang tidak muat', async () => {
    await assert.rejects(
      createTar([{ name: `dir/${'p'.repeat(140)}.txt`, source: bytesByteSource(enc('x')) }], {
        format: 'ustar',
        gzipped: false,
        onChunk: () => {},
      }),
      (e) => e instanceof CodedError && e.code === 'UNSUPPORTED_FORMAT',
    );
  });
  it('.tar.gz buatan sendiri terparse balik', async () => {
    const parts = [];
    await createTar([{ name: 'g.txt', source: bytesByteSource(enc('terkompresi')) }], {
      gzipped: true,
      onChunk: (c) => parts.push(new Uint8Array(c)),
    });
    const bytes = concat(parts);
    assert.equal(bytes[0], 0x1f);
    assert.equal(bytes[1], 0x8b);
    const listing = await listTar(bytesByteSource(bytes), { gzipped: true });
    assert.equal(listing[0].name, 'g.txt');
  });
});
