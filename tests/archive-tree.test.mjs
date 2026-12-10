// RETRO-5 gerbang keselamatan R-12: ArchiveListing v2 mengelompokkan ulang
// entri menjadi pohon folder MURNI presentasi. Tes ini membuktikan pemetaan
// data-entry-index + keadaan nonaktif (zip-slip/traversal, terenkripsi,
// direktori, symlink/hardlink) IDENTIK sebelum (daftar datar) dan sesudah
// pohon, pada fixture berbahaya yang sama dengan archive-core.test.mjs.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { bytesByteSource } from '../src/lib/file-pipeline/types.ts';
import { listZipEntries } from '../src/lib/file-pipeline/zip-listing.ts';
import { listTar } from '../src/lib/file-pipeline/tar-ops.ts';
import {
  buildArchiveTree,
  entryDisabled,
  flattenArchiveTree,
  sizeBarFraction,
} from '../src/lib/file-pipeline/archive-tree.ts';

const enc = (s) => strToU8(s);

/** Keadaan datar "sebelum pohon": indeks -> {nama, nonaktif} persis renderEntryRow lama. */
function flatStates(entries) {
  return entries.map((e, i) => ({
    index: i,
    name: e.name,
    // Rumus lama renderEntryRow, ditulis ulang di sini sebagai oracle:
    disabled: e.kind !== 'file' || e.encrypted || Boolean(e.rejectedReason),
  }));
}

/** Keadaan "sesudah pohon": semua folder terbuka, tanpa filter. */
function treeStates(entries) {
  const rows = flattenArchiveTree(buildArchiveTree(entries), { entries });
  const states = [];
  for (const row of rows) {
    if (row.type === 'entry') {
      states.push({ index: row.index, name: entries[row.index].name, disabled: entryDisabled(entries[row.index]) });
    } else if (row.dirIndex !== undefined) {
      // Baris folder menyerap entri direktori eksplisit: indeksnya tetap
      // terpetakan dan keadaannya nonaktif (tidak ada checkbox aktif).
      states.push({ index: row.dirIndex, name: entries[row.dirIndex].name, disabled: entryDisabled(entries[row.dirIndex]) });
    }
  }
  return states;
}

function assertIdenticalMapping(entries, label) {
  const before = flatStates(entries);
  const after = treeStates(entries);
  assert.equal(after.length, before.length, `${label}: jumlah entri terpetakan sama`);
  const byIndex = new Map(after.map((s) => [s.index, s]));
  assert.equal(byIndex.size, before.length, `${label}: tidak ada indeks ganda/hilang`);
  for (const b of before) {
    assert.deepEqual(byIndex.get(b.index), b, `${label}: indeks ${b.index} (${b.name}) identik`);
  }
  return { before, after };
}

describe('R-12 pemetaan indeks + nonaktif identik (fixture ZIP berbahaya)', () => {
  it('traversal/absolut/drive/terenkripsi/direktori bersarang tidak berubah oleh pohon', async () => {
    const bytes = new Uint8Array(zipSync({
      'dokumen/laporan/q1.txt': enc('isi q1 yang cukup panjang untuk rasio'),
      'dokumen/laporan/q2.txt': enc('q2'),
      'dokumen/catatan.txt': enc('catatan'),
      'folder/': new Uint8Array(0),
      'folder/berkas.txt': enc('berkas'),
      '../evil.txt': enc('x'),
      '/abs.txt': enc('x'),
      'C:\\evil.txt': enc('x'),
      'a/../../b.txt': enc('x'),
      'rahasia.txt': enc('isi rahasia'),
      'baik.txt': enc('aman'),
    }));
    // Tandai rahasia.txt terenkripsi pada level flag (pola archive-core):
    // cari local header-nya lewat nama, lalu central header yang cocok.
    const nameAt = [];
    for (let i = 0; i + 4 < bytes.length; i++) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x03 && bytes[i + 3] === 0x04) nameAt.push(i);
    }
    // Urutan local header = urutan sisip zipSync; rahasia.txt indeks 9.
    bytes[nameAt[9] + 6] |= 0x01;
    let centralSeen = -1;
    for (let i = 0; i + 4 < bytes.length; i++) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x01 && bytes[i + 3] === 0x02) {
        centralSeen++;
        if (centralSeen === 9) { bytes[i + 8] |= 0x01; break; }
      }
    }
    const entries = await listZipEntries(bytesByteSource(bytes));
    assert.equal(entries.length, 11);
    assert.equal(entries.find((e) => e.name === 'rahasia.txt')?.encrypted, true);
    assert.equal(entries.filter((e) => e.rejectedReason).length, 4);

    const { before } = assertIdenticalMapping(entries, 'ZIP');
    const disabledNames = before.filter((s) => s.disabled).map((s) => s.name).sort();
    assert.deepEqual(disabledNames, ['../evil.txt', '/abs.txt', 'C:\\evil.txt', 'a/../../b.txt', 'folder/', 'rahasia.txt'].sort());
    const enabledNames = before.filter((s) => !s.disabled).map((s) => s.name).sort();
    assert.deepEqual(enabledNames, ['baik.txt', 'dokumen/catatan.txt', 'dokumen/laporan/q1.txt', 'dokumen/laporan/q2.txt', 'folder/berkas.txt'].sort());

    // Entri berbahaya TIDAK dikelompokkan ke folder mana pun: tetap daun akar
    // dengan nama utuh, supaya tidak tersembunyi di balik lipatan.
    const rows = flattenArchiveTree(buildArchiveTree(entries), { entries });
    for (const row of rows) {
      if (row.type === 'entry' && entries[row.index].rejectedReason) {
        assert.equal(row.depth, 0, `${entries[row.index].name} di akar`);
      }
    }
    // Folder bersarang terbentuk dengan hitungan + ukuran turunan.
    const folders = rows.filter((r) => r.type === 'folder');
    assert.deepEqual(folders.map((f) => f.path), ['dokumen', 'dokumen/laporan', 'folder']);
    assert.equal(folders[0].entryCount, 3);
    assert.equal(folders[1].entryCount, 2);
    assert.equal(folders[2].dirIndex, entries.findIndex((e) => e.name === 'folder/'));
  });
});

describe('R-12 pemetaan identik (fixture TAR Go: symlink/hardlink/dir/traversal)', () => {
  it('go-tar.tar: indeks + nonaktif identik sebelum/sesudah pohon', async () => {
    const bytes = new Uint8Array(readFileSync(new URL('./fixtures/go-tar.tar', import.meta.url)));
    const entries = await listTar(bytesByteSource(bytes), { gzipped: false });
    assert.equal(entries.length, 6);
    const { before } = assertIdenticalMapping(entries, 'TAR');
    const byName = new Map(before.map((s) => [s.name, s.disabled]));
    assert.equal(byName.get('tautan'), true, 'symlink nonaktif');
    assert.equal(byName.get('keras'), true, 'hardlink nonaktif');
    assert.equal(byName.get('folder/'), true, 'direktori nonaktif');
    assert.equal(byName.get('../jahat.txt'), true, 'traversal nonaktif');
    assert.equal(byName.get('halo.txt'), false, 'file biasa aktif');
  });
});

describe('pohon: lipat + filter murni tampilan', () => {
  const mk = (name, extra = {}) => ({
    name, isDirectory: name.endsWith('/'), compressedSize: 10, uncompressedSize: 100,
    method: 8, kind: name.endsWith('/') ? 'dir' : 'file', encrypted: false, utf8Name: true, ...extra,
  });
  const entries = [
    mk('a/satu.txt'), mk('a/dua.log'), mk('a/b/tiga.txt'), mk('akar.txt'),
    mk('a/satu.txt'), // nama ganda: indeks berbeda, keduanya tampil
  ];

  it('folder terlipat menyembunyikan turunan, indeks lain tetap', () => {
    const tree = buildArchiveTree(entries);
    const rows = flattenArchiveTree(tree, { entries, collapsed: new Set(['a']) });
    assert.deepEqual(rows.map((r) => (r.type === 'folder' ? `F:${r.path}` : `E:${r.index}`)), ['F:a', 'E:3']);
    assert.equal(rows[0].expanded, false);
  });

  it('filter nama membuka folder leluhur dan hanya menampilkan yang cocok', () => {
    const tree = buildArchiveTree(entries);
    const rows = flattenArchiveTree(tree, { entries, collapsed: new Set(['a', 'a/b']), filter: 'TIGA' });
    assert.deepEqual(rows.map((r) => (r.type === 'folder' ? `F:${r.path}` : `E:${r.index}`)), ['F:a', 'F:a/b', 'E:2']);
    const none = flattenArchiveTree(tree, { entries, filter: 'tidak-ada' });
    assert.deepEqual(none, []);
    const dup = flattenArchiveTree(tree, { entries, filter: 'satu' });
    assert.deepEqual(dup.filter((r) => r.type === 'entry').map((r) => r.index), [0, 4]);
  });

  it('tanpa filter/lipat: setiap indeks muncul tepat sekali', () => {
    const rows = flattenArchiveTree(buildArchiveTree(entries), { entries });
    assert.deepEqual(rows.filter((r) => r.type === 'entry').map((r) => r.index).sort(), [0, 1, 2, 3, 4]);
  });
});

describe('batang ukuran ZIP', () => {
  it('fraksi relatif terhadap entri terbesar, aman untuk nol', () => {
    assert.equal(sizeBarFraction(50, 100), 0.5);
    assert.equal(sizeBarFraction(100, 100), 1);
    assert.equal(sizeBarFraction(0, 100), 0);
    assert.equal(sizeBarFraction(10, 0), 0);
    assert.equal(sizeBarFraction(200, 100), 1);
  });
});
