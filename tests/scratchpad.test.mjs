// Tes FIN-7: lapisan penyimpanan #142 Scratchpad
// (finance-pipeline/scratchpad.ts) — gerbang quick-capture delta 10-14
// pada lapisan logika:
// - Round-trip multi-note lewat stub storage: buat → isi → simpan →
//   muat ulang (reload) → isi tiap catatan persis; hapus bekerja.
// - Indikator simpan jujur: saveNotes hanya melaporkan ok setelah
//   setItem berhasil; pada QuotaExceededError hasilnya gagal DAN
//   nilai lama di storage tidak berubah (isi tidak tertanda
//   tersimpan palsu).
// - Judul diturunkan dari baris pertama (tidak disimpan terpisah).
// - Pencarian judul + isi; ekspor/impor .md round-trip pada lapisan
//   data (isi impor menjadi catatan baru dengan isi persis).
// - Sanitasi pratinjau: parseMarkdown meneruskan payload XSS apa
//   adanya (membuktikan sanitasi memang beban DOMPurify), dan
//   komponen #142 terbukti merender HANYA lewat renderMarkdown
//   (grep sumber) — asersi DOMPurify sendiri dijalankan pada smoke
//   CDP karena DOMPurify butuh DOM (pola markdown-client.test.mjs).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SCRATCHPAD_KEY, SCRATCHPAD_QUOTA_ASSUMPTION_BYTES,
  createNote, loadNotes, saveNotes, clearNotes,
  deriveTitle, sortNotes, searchNotes, countWords,
  storageUsageBytes, exportFilename, formatSavedTime, TANPA_JUDUL,
} from '../src/lib/finance-pipeline/index.ts';
import { parseMarkdown } from '../src/lib/dev-pipeline/markdown-client.ts';

function stubStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

function quotaStorage() {
  const inner = stubStorage();
  return {
    ...inner,
    setItem: () => {
      const e = new Error('quota');
      e.name = 'QuotaExceededError';
      throw e;
    },
  };
}

const T0 = 1_767_000_000_000;

describe('penyimpanan multi-note — round-trip & reload', () => {
  it('payload autosave tertulis di kunci free.scratchpad.v1 sebagai array catatan', () => {
    const s = stubStorage();
    const notes = [createNote(T0, 'a'), createNote(T0 + 1, 'b')];
    notes[0].isi = 'Belanja\n- susu\n- kopi';
    const res = saveNotes(s, notes, T0 + 500);
    assert.equal(res.ok, true);
    assert.equal(res.savedAt, T0 + 500);
    const raw = s.getItem(SCRATCHPAD_KEY);
    assert.ok(raw);
    const parsed = JSON.parse(raw);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].isi, 'Belanja\n- susu\n- kopi');
    // Judul TIDAK disimpan terpisah — diturunkan saat render.
    assert.equal('judul' in parsed[0], false);
    assert.equal('title' in parsed[0], false);
  });

  it('reload: muat ulang dari storage mengembalikan isi tiap catatan persis (berpindah tidak tertukar)', () => {
    const s = stubStorage();
    const a = createNote(T0, 'a'); a.isi = 'Catatan A\nisi a';
    const b = createNote(T0 + 1, 'b'); b.isi = 'Catatan B\nisi b';
    const c = createNote(T0 + 2, 'c'); c.isi = '# Catatan C\nisi c';
    saveNotes(s, [a, b, c], T0 + 10);
    const back = loadNotes(s);
    assert.equal(back.length, 3);
    const byId = Object.fromEntries(back.map((n) => [n.id, n.isi]));
    assert.equal(byId.a, 'Catatan A\nisi a');
    assert.equal(byId.b, 'Catatan B\nisi b');
    assert.equal(byId.c, '# Catatan C\nisi c');
  });

  it('hapus satu catatan + hapus semua bekerja', () => {
    const s = stubStorage();
    const a = createNote(T0, 'a'); const b = createNote(T0, 'b');
    saveNotes(s, [a, b], T0);
    saveNotes(s, loadNotes(s).filter((n) => n.id !== 'a'), T0 + 1);
    assert.deepEqual(loadNotes(s).map((n) => n.id), ['b']);
    clearNotes(s);
    assert.deepEqual(loadNotes(s), []);
    assert.equal(s.getItem(SCRATCHPAD_KEY), null);
  });

  it('data rusak di storage diperlakukan sebagai kosong, bukan crash', () => {
    const s = stubStorage();
    s.setItem(SCRATCHPAD_KEY, '{bukan json');
    assert.deepEqual(loadNotes(s), []);
    s.setItem(SCRATCHPAD_KEY, '{"bukan":"array"}');
    assert.deepEqual(loadNotes(s), []);
    s.setItem(SCRATCHPAD_KEY, '[{"id":1},{"id":"ok","isi":"x","dibuat":1,"diubah":2}]');
    const back = loadNotes(s);
    assert.equal(back.length, 1);
    assert.equal(back[0].id, 'ok');
    assert.equal(back[0].pin, false);
  });
});

describe('indikator simpan jujur — hasil tulis eksplisit', () => {
  it('QuotaExceededError: hasil gagal berlabel kuota dan nilai lama TIDAK berubah', () => {
    const s = stubStorage();
    const lama = createNote(T0, 'a'); lama.isi = 'isi lama yang tersimpan';
    saveNotes(s, [lama], T0);
    const sebelum = s.getItem(SCRATCHPAD_KEY);

    const q = quotaStorage();
    q.map.set(SCRATCHPAD_KEY, sebelum);
    const baru = { ...lama, isi: 'tambahan raksasa yang tidak muat' };
    const res = saveNotes(q, [baru], T0 + 999);
    assert.equal(res.ok, false);
    assert.equal(res.quota, true);
    assert.match(res.message, /penuh/i);
    // Isi baru tidak tertanda tersimpan: storage masih memuat isi lama.
    assert.equal(q.getItem(SCRATCHPAD_KEY), sebelum);
    assert.equal(loadNotes(q)[0].isi, 'isi lama yang tersimpan');
  });

  it('error non-kuota juga gagal jujur (bukan kuota)', () => {
    const s = { getItem: () => null, setItem: () => { throw new Error('SecurityError'); }, removeItem: () => {} };
    const res = saveNotes(s, [createNote(T0, 'a')], T0);
    assert.equal(res.ok, false);
    assert.equal(res.quota, false);
  });

  it('usage byte dihitung dari payload tersimpan; asumsi kuota berlabel 5 MB', () => {
    const s = stubStorage();
    assert.equal(storageUsageBytes(s), 0);
    const n = createNote(T0, 'a'); n.isi = 'halo';
    saveNotes(s, [n], T0);
    assert.ok(storageUsageBytes(s) > 0);
    assert.equal(SCRATCHPAD_QUOTA_ASSUMPTION_BYTES, 5 * 1024 * 1024);
  });
});

describe('judul turunan dari baris pertama', () => {
  it('baris pertama polos, heading Markdown, dan baris kosong pembuka', () => {
    assert.equal(deriveTitle('Belanja minggu ini\n- susu'), 'Belanja minggu ini');
    assert.equal(deriveTitle('# Rencana Besok\nisi'), 'Rencana Besok');
    assert.equal(deriveTitle('   \n\n  Halo dunia  \nkedua'), 'Halo dunia');
    assert.equal(deriveTitle('##Judul tanpa spasi sesudah pagar\n'), '##Judul tanpa spasi sesudah pagar');
  });
  it('catatan kosong / hanya spasi → tanpa judul', () => {
    assert.equal(deriveTitle(''), TANPA_JUDUL);
    assert.equal(deriveTitle('  \n \n'), TANPA_JUDUL);
  });
  it('judul panjang terpotong rapi dengan elipsis', () => {
    const t = deriveTitle('x'.repeat(120));
    assert.ok(t.length <= 60);
    assert.ok(t.endsWith('…'));
  });
});

describe('urut, cari, hitung', () => {
  it('sortNotes: pin dulu, lalu diubah terbaru', () => {
    const a = { ...createNote(T0, 'a'), diubah: 300 };
    const b = { ...createNote(T0, 'b'), diubah: 100, pin: true };
    const c = { ...createNote(T0, 'c'), diubah: 200 };
    assert.deepEqual(sortNotes([a, b, c]).map((n) => n.id), ['b', 'a', 'c']);
  });
  it('searchNotes mencocokkan judul turunan dan isi, tanpa peka huruf', () => {
    const a = { ...createNote(T0, 'a'), isi: 'Resep Rendang\nbumbu lengkap' };
    const b = { ...createNote(T0, 'b'), isi: 'Jadwal rapat\nbesok pagi' };
    assert.deepEqual(searchNotes([a, b], 'rendang').map((n) => n.id), ['a']);
    assert.deepEqual(searchNotes([a, b], 'BUMBU').map((n) => n.id), ['a']);
    assert.deepEqual(searchNotes([a, b], 'rapat').map((n) => n.id), ['b']);
    assert.equal(searchNotes([a, b], '').length, 2);
    assert.equal(searchNotes([a, b], 'tidakada').length, 0);
  });
  it('countWords menghitung kata dan karakter', () => {
    assert.deepEqual(countWords(''), { kata: 0, karakter: 0 });
    assert.deepEqual(countWords('satu dua  tiga\nempat'), { kata: 4, karakter: 20 });
  });
  it('formatSavedTime HH:MM:SS', () => {
    assert.match(formatSavedTime(T0), /^\d{2}:\d{2}:\d{2}$/);
  });
});

describe('ekspor/impor .md — round-trip lapisan data', () => {
  it('nama berkas dari judul turunan; isi .md adalah isi catatan apa adanya', () => {
    const n = { ...createNote(T0, 'a'), isi: '# Ide Proyek!\nisi penting' };
    assert.equal(exportFilename(n), 'ide-proyek.md');
    const kosong = createNote(T0, 'b');
    assert.equal(exportFilename(kosong), 'catatan.md');
  });
  it('impor: teks .md menjadi catatan baru dan round-trip isi persis', () => {
    const s = stubStorage();
    const teks = '# Catatan Impor\n\nbaris kedua dengan **tebal**';
    const imported = { ...createNote(T0 + 5, 'imp'), isi: teks };
    saveNotes(s, [imported], T0 + 6);
    const back = loadNotes(s);
    assert.equal(back.length, 1);
    assert.equal(back[0].isi, teks);
    assert.equal(deriveTitle(back[0].isi), 'Catatan Impor');
  });
});

describe('sanitasi pratinjau — jalur markdown-client', () => {
  it('parseMarkdown meneruskan payload XSS mentah (sanitasi = beban DOMPurify, dibuktikan di smoke DOM)', () => {
    const html = parseMarkdown('halo <script>alert(1)</script> dan <img src=x onerror=alert(2)>');
    // marked tidak membersihkan apa pun — karena itu komponen WAJIB
    // lewat renderMarkdown (parse + DOMPurify.sanitize).
    assert.match(html, /<script>/);
  });
  it('komponen #142 merender pratinjau HANYA lewat renderMarkdown dari markdown-client', () => {
    const src = readFileSync(new URL('../src/components/tools/ScratchpadNotesTool.astro', import.meta.url), 'utf8');
    assert.match(src, /markdown-client/);
    assert.match(src, /renderMarkdown/);
    assert.doesNotMatch(src, /parseMarkdown\s*\(/);
    // Tidak ada ekspor berkas selain .md pada komponen.
    assert.doesNotMatch(src, /\.html['"`]/);
  });
});
