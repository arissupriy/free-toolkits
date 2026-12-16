// Tes Sprint ACAK-1 (Fase 5 Kategori 17 Acak, Permainan &
// Kreator Sosial): fondasi src/lib/acak-pipeline/ + shell
// kategori, TANPA tool baru pada sprintnya (halaman kategori
// lahir ACAK-2 bersama spin-wheel + acak-nama; aritmetika
// asersi dist mengikuti keadaan terkini 228/18/247/248).
// Kontrak keadilan delta D-4: RNG memakai ulang
// math-pipeline/random.ts (rejection sampling CSPRNG), hasil
// diputuskan dulu animasi sesudah, Math.random hanya partikel
// konfeti (daftar putih visual). Distribusi dibuktikan
// enumeratif dengan stub byte deterministik (pola
// random-picker.test.mjs, anti-flaky).
// Jalankan: node --test tests/acak-acak1.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  pilihPemenang, pilihBanyak, kocok, bagiKelompok,
  jumlahKelompokDariUkuran, hasilDulu,
} from '../src/lib/acak-pipeline/acak.ts';
import {
  uraiDaftarNama, deteksiDuplikat, hapusDuplikat, kunciDaftar,
  bacaDaftar, simpanDaftar, hapusDaftar, LABEL_SIMPAN_LOKAL,
} from '../src/lib/acak-pipeline/daftar-nama.ts';
import {
  PALET_KONFETI, buatPartikel, langkahPartikel, ledakkanKonfeti,
} from '../src/lib/acak-pipeline/konfeti.ts';
import {
  KUNCI_PREFS, PREFS_BAWAAN, normalisasiPrefs, bacaPrefs,
  simpanPrefs, buatSuara,
} from '../src/lib/acak-pipeline/suara.ts';
import { dukunganFullscreen } from '../src/lib/acak-pipeline/presentasi.ts';
import {
  namaBerkasHasil, teksWhatsApp, dukunganSalinGambar,
  perangkatSentuhApple, SALINAN_UNDUH_IOS,
} from '../src/lib/acak-pipeline/ekspor.ts';
import {
  CATEGORY_GRADIENTS, CATEGORY_INTROS, CATEGORY_SEO_TITLES, categorySlug,
} from '../src/lib/categories.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Stub sumber byte berurutan (pola random-picker.test.mjs). */
function seqSource(bytes) {
  let i = 0;
  const src = (buf) => {
    for (let k = 0; k < buf.length; k++) buf[k] = bytes[i++ % bytes.length];
  };
  src.consumed = () => i;
  return src;
}
const byteCycle = Array.from({ length: 256 }, (_, i) => i);

function fakeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    _m: m,
  };
}

// ---------- RNG adil: distribusi enumeratif + tepi ----------
test('pilihPemenang n=4: byte 0..255 berurutan -> tiap indeks tepat 64 kali', () => {
  const src = seqSource(byteCycle);
  const items = ['A', 'B', 'C', 'D'];
  const hitung = [0, 0, 0, 0];
  for (let i = 0; i < 256; i++) hitung[pilihPemenang(items, src).indeks]++;
  assert.deepEqual(hitung, [64, 64, 64, 64]);
});

test('pilihPemenang n=3: rejection sampling menolak byte 255, hasil persis rata 85/85/85', () => {
  // limit n=3 adalah 255: byte 255 wajib ditolak (bukan modulo,
  // modulo naif memberi 86/85/85). 255 undian diterima dari satu
  // siklus penuh 0..255 -> tiap indeks tepat 85.
  const src = seqSource(byteCycle);
  const hitung = [0, 0, 0];
  for (let i = 0; i < 255; i++) hitung[pilihPemenang(['A', 'B', 'C'], src).indeks]++;
  assert.deepEqual(hitung, [85, 85, 85]);
  assert.equal(src.consumed(), 255, '255 undian diterima dari byte 0..254');
  // Undian berikutnya menabrak byte 255 (zona tolak): wajib
  // diambil ulang, hasil dari byte 0 berikutnya -> indeks 0.
  assert.equal(pilihPemenang(['A', 'B', 'C'], src).indeks, 0);
  assert.equal(src.consumed(), 257, 'byte zona tolak benar-benar ditolak + diambil ulang');
});

test('pilihPemenang tepi: 1 item selalu itu, kosong melempar', () => {
  assert.deepEqual(pilihPemenang(['satu-satunya']), { indeks: 0, item: 'satu-satunya' });
  assert.throws(() => pilihPemenang([]), /kosong/);
});

test('kocok Fisher-Yates: permutasi utuh tanpa duplikat/hilang, masukan tak diubah', () => {
  const asal = Array.from({ length: 52 }, (_, i) => i + 1);
  const hasil = kocok(asal);
  assert.deepEqual([...hasil].sort((a, b) => a - b), asal);
  assert.deepEqual(asal, Array.from({ length: 52 }, (_, i) => i + 1), 'array asal utuh');
  assert.deepEqual(kocok([]), []);
  assert.deepEqual(kocok(['x']), ['x']);
});

test('pilihBanyak: sampling tanpa pengulangan, n=len permutasi, tepi melempar', () => {
  const items = ['a', 'b', 'c', 'd', 'e', 'f'];
  const tiga = pilihBanyak(items, 3);
  assert.equal(new Set(tiga).size, 3, 'tanpa pengulangan');
  assert.ok(tiga.every((x) => items.includes(x)));
  assert.deepEqual([...pilihBanyak(items, 6)].sort(), [...items].sort());
  assert.deepEqual(pilihBanyak(items, 0), []);
  assert.throws(() => pilihBanyak(items, 7), /tanpa pengulangan/);
  assert.throws(() => pilihBanyak(items, -1));
  assert.throws(() => pilihBanyak(items, 1.5));
});

test('bagiKelompok 32/5 = 7,7,6,6,6 dan semua nama tepat sekali', () => {
  const nama = Array.from({ length: 32 }, (_, i) => `Siswa ${i + 1}`);
  const kelompok = bagiKelompok(nama, 5);
  assert.deepEqual(kelompok.map((g) => g.length).sort((a, b) => b - a), [7, 7, 6, 6, 6]);
  assert.deepEqual(kelompok.flat().sort(), [...nama].sort());
});

test('bagiKelompok: selisih ukuran <=1 untuk semua pasangan (n,k) teruji', () => {
  for (let n = 2; n <= 40; n++) {
    for (let k = 1; k <= Math.min(n, 8); k++) {
      const items = Array.from({ length: n }, (_, i) => i);
      const ukuran = bagiKelompok(items, k).map((g) => g.length);
      assert.equal(ukuran.length, k);
      assert.ok(Math.max(...ukuran) - Math.min(...ukuran) <= 1, `n=${n} k=${k}: ${ukuran}`);
      assert.equal(ukuran.reduce((a, b) => a + b, 0), n);
    }
  }
  assert.throws(() => bagiKelompok(['a'], 2), /kelompok/);
  assert.throws(() => bagiKelompok([], 1));
  assert.throws(() => bagiKelompok(['a', 'b'], 0));
  assert.equal(jumlahKelompokDariUkuran(32, 7), 5);
  assert.equal(jumlahKelompokDariUkuran(30, 6), 5);
  assert.throws(() => jumlahKelompokDariUkuran(10, 0));
});

test('hasilDulu: hasil diputuskan sebelum animasi, lewati/reduced-motion tak mengubahnya', async () => {
  for (const [opts, modeHarap] of [
    [{}, 'penuh'],
    [{ lewati: true }, 'lewati'],
    [{ kurangiGerak: true }, 'langsung'],
    [{ lewati: true, kurangiGerak: true }, 'langsung'],
  ]) {
    const urutan = [];
    const hasil = await hasilDulu(
      () => { urutan.push('putuskan'); return 'Budi'; },
      (h, mode) => { urutan.push(`animasi:${h}:${mode}`); },
      opts,
    );
    assert.equal(hasil, 'Budi');
    assert.deepEqual(urutan, ['putuskan', `animasi:Budi:${modeHarap}`]);
  }
});

// ---------- Pengurai daftar nama bersama ----------
test('uraiDaftarNama: baris, koma, titik koma, kolom spreadsheet (tab)', () => {
  assert.deepEqual(uraiDaftarNama('Budi\nAni\nCitra').nama, ['Budi', 'Ani', 'Citra']);
  assert.deepEqual(uraiDaftarNama('Budi, Ani, Citra').nama, ['Budi', 'Ani', 'Citra']);
  assert.deepEqual(uraiDaftarNama('Budi; Ani; Citra').nama, ['Budi', 'Ani', 'Citra']);
  // Tempelan kolom spreadsheet: tab antar kolom, baris antar siswa.
  assert.deepEqual(
    uraiDaftarNama('Budi\tAni\nCitra\tDedi').nama,
    ['Budi', 'Ani', 'Citra', 'Dedi'],
  );
  assert.deepEqual(
    uraiDaftarNama('  Budi Santoso \r\n Ani  Lestari ').nama,
    ['Budi Santoso', 'Ani Lestari'],
    'spasi tepi dipangkas, spasi ganda di dalam dirapikan',
  );
});

test('uraiDaftarNama: baris kosong terhitung + dilaporkan, newline penutup bukan kosong', () => {
  const r = uraiDaftarNama('Budi\n\nAni\n   \nCitra\n');
  assert.deepEqual(r.nama, ['Budi', 'Ani', 'Citra']);
  assert.equal(r.kosong, 2, 'dua baris kosong di tengah terhitung');
  assert.equal(uraiDaftarNama('Budi,,Ani').kosong, 1, 'token kosong antar koma terhitung');
  assert.deepEqual(uraiDaftarNama(''), { nama: [], kosong: 0, duplikat: [] });
  assert.deepEqual(uraiDaftarNama('   \n  ').nama, []);
});

test('duplikat: deteksi tak peka huruf besar/kecil, hapus simpan kemunculan pertama', () => {
  const r = uraiDaftarNama('Budi\nani\nBUDI\nAni\nCitra');
  assert.deepEqual(r.duplikat, [
    { nama: 'Budi', jumlah: 2 },
    { nama: 'ani', jumlah: 2 },
  ]);
  assert.deepEqual(deteksiDuplikat(['A', 'B']), []);
  assert.deepEqual(hapusDuplikat(['Budi', 'ani', 'BUDI', 'Ani', 'Citra']), ['Budi', 'ani', 'Citra']);
});

test('simpan lokal daftar: kunci free.<slug>.v1, putaran simpan/baca/hapus, data rusak aman', () => {
  const st = fakeStorage();
  assert.equal(kunciDaftar('spin-wheel'), 'free.spin-wheel.v1');
  assert.deepEqual(bacaDaftar(st, 'spin-wheel'), []);
  simpanDaftar(st, 'spin-wheel', ['Budi', ' Ani ', '', 'Citra']);
  assert.deepEqual(bacaDaftar(st, 'spin-wheel'), ['Budi', 'Ani', 'Citra']);
  hapusDaftar(st, 'spin-wheel');
  assert.deepEqual(bacaDaftar(st, 'spin-wheel'), []);
  st.setItem(kunciDaftar('acak-nama'), '{rusak');
  assert.deepEqual(bacaDaftar(st, 'acak-nama'), [], 'JSON rusak -> kosong, bukan gagal');
  st.setItem(kunciDaftar('acak-nama'), JSON.stringify(['Budi', 42, null, 'Ani']));
  assert.deepEqual(bacaDaftar(st, 'acak-nama'), ['Budi', 'Ani'], 'entri bukan string disaring');
  assert.match(LABEL_SIMPAN_LOKAL, /perangkat ini/);
  assert.match(LABEL_SIMPAN_LOKAL, /hapus/);
});

// ---------- Konfeti DIY (fisika murni) ----------
test('konfeti: palet kategori, partikel jatuh gravitasi + berputar, reduced-motion mati', () => {
  assert.ok(PALET_KONFETI.includes('#db2777') && PALET_KONFETI.includes('#f59e0b'));
  const p = buatPartikel(800, 600, () => 0.75);
  const vyAwal = p.vy;
  const rotAwal = p.rotasi;
  langkahPartikel(p, 0.1);
  assert.ok(p.vy > vyAwal, 'gravitasi menarik ke bawah');
  assert.notEqual(p.rotasi, rotAwal, 'partikel berputar');
  assert.ok(PALET_KONFETI.includes(p.warna));
  assert.equal(ledakkanKonfeti({ kurangiGerak: true }), false, 'reduced-motion: tidak meledak');
  assert.equal(ledakkanKonfeti({ aktif: false }), false, 'saklar mati: tidak meledak');
});

// ---------- Suara DIY + prefs ----------
test('prefs free.acak.prefs.v1: bawaan nyala/nyala (D-3.2), rusak -> bawaan, putaran simpan', () => {
  assert.equal(KUNCI_PREFS, 'free.acak.prefs.v1');
  assert.deepEqual(PREFS_BAWAAN, { suara: true, konfeti: true });
  assert.deepEqual(normalisasiPrefs(null), PREFS_BAWAAN);
  assert.deepEqual(normalisasiPrefs({ suara: false }), { suara: false, konfeti: true });
  assert.deepEqual(normalisasiPrefs('rusak'), PREFS_BAWAAN);
  const st = fakeStorage();
  assert.deepEqual(bacaPrefs(st), PREFS_BAWAAN);
  simpanPrefs(st, { suara: false, konfeti: true });
  assert.deepEqual(bacaPrefs(st), { suara: false, konfeti: true });
});

function fakeAudio() {
  const catatan = { konteks: 0, osilator: 0, noise: 0 };
  const pabrik = () => {
    catatan.konteks++;
    return {
      currentTime: 0,
      state: 'running',
      destination: {},
      resume() {},
      createOscillator() {
        catatan.osilator++;
        return {
          type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect() {}, start() {}, stop() {},
        };
      },
      createGain() {
        return {
          gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect() {},
        };
      },
      createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; },
      createBufferSource() {
        catatan.noise++;
        return { buffer: null, connect() {}, start() {}, stop() {} };
      },
      createBiquadFilter() {
        return { type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
      },
      sampleRate: 44100,
    };
  };
  return { catatan, pabrik };
}

test('suara: nol AudioContext sebelum gestur, bunyi sesudah gestur, bisu diingat', () => {
  const { catatan, pabrik } = fakeAudio();
  const st = fakeStorage();
  const suara = buatSuara({ pabrikKonteks: pabrik, storage: st });
  suara.tick(); suara.fanfare(); suara.flip(); suara.ketukan();
  assert.equal(catatan.konteks, 0, 'tidak ada AudioContext sebelum gestur');
  assert.equal(suara.konteksDibuat(), false);
  suara.gestur();
  assert.equal(catatan.konteks, 1, 'konteks lahir dari gestur');
  suara.tick();
  assert.ok(catatan.osilator >= 1, 'tick berbunyi');
  const sebelumFanfare = catatan.osilator;
  suara.fanfare();
  assert.equal(catatan.osilator - sebelumFanfare, 3, 'fanfare tiga nada');
  suara.flip();
  assert.equal(catatan.noise, 1, 'flip noise sintesis, nol berkas audio');
  suara.aturBisu(true);
  assert.equal(suara.bisu(), true);
  assert.deepEqual(bacaPrefs(st), { suara: false, konfeti: true }, 'bisu diingat lokal');
  const sebelumBisu = catatan.osilator;
  suara.tick(); suara.fanfare();
  assert.equal(catatan.osilator, sebelumBisu, 'bisu: tidak berbunyi');
});

// ---------- Presentasi + ekspor (probe murni) ----------
test('presentasi: probe fullscreen jujur (tanpa dukungan -> fallback panggung)', () => {
  assert.equal(dukunganFullscreen({ requestFullscreen() {} }, { fullscreenEnabled: true }), true);
  assert.equal(dukunganFullscreen({}, { fullscreenEnabled: true }), false);
  assert.equal(dukunganFullscreen({ requestFullscreen() {} }, { fullscreenEnabled: false }), false);
  assert.equal(dukunganFullscreen(null, null), false);
});

test('ekspor: nama berkas bermakna, teks WhatsApp, probe clipboard + iOS', () => {
  assert.equal(namaBerkasHasil('pemenang-spin-wheel'), 'pemenang-spin-wheel.png');
  assert.equal(
    namaBerkasHasil('pemenang-spin-wheel', 'png', 'Budi Santoso!'),
    'pemenang-spin-wheel-budi-santoso.png',
  );
  assert.equal(namaBerkasHasil('og-image', 'jpg'), 'og-image.jpg');
  assert.equal(namaBerkasHasil('  ', 'png'), 'hasil.png');
  const teks = teksWhatsApp('Pemenang Spin Wheel', ['Budi', 'Ani']);
  assert.match(teks, /\*Pemenang Spin Wheel\*/);
  assert.match(teks, /Budi/);
  assert.match(teks, /arc\.ai\.id/);
  assert.equal(dukunganSalinGambar({ clipboard: { write() {} } }, function ClipboardItem() {}), true);
  assert.equal(dukunganSalinGambar({ clipboard: {} }, function ClipboardItem() {}), false);
  assert.equal(dukunganSalinGambar({ clipboard: { write() {} } }, undefined), false);
  assert.equal(perangkatSentuhApple({ userAgent: 'Mozilla iPhone', maxTouchPoints: 5 }), true);
  assert.equal(perangkatSentuhApple({ userAgent: 'Mozilla Macintosh', maxTouchPoints: 5 }), true, 'iPad UA desktop');
  assert.equal(perangkatSentuhApple({ userAgent: 'Mozilla Macintosh', maxTouchPoints: 0 }), false);
  assert.match(SALINAN_UNDUH_IOS, /Files/);
});

// ---------- Shell kategori + gerbang grep ----------
test('shell kategori: gradien/intro/title spec 3.C, slug benar, belum ada tool kategori ini', () => {
  assert.deepEqual(CATEGORY_GRADIENTS['Acak, Permainan & Kreator Sosial'], ['#db2777', '#f59e0b']);
  assert.equal(categorySlug('Acak, Permainan & Kreator Sosial'), 'acak-permainan-kreator');
  // Override slug wajib sinkron di generator sitemap, kalau tidak
  // sitemap ACAK-2 menaut halaman kategori yang tidak ada.
  const generator = readFileSync(join(root, 'scripts/generate-sitemap.mjs'), 'utf8');
  assert.match(generator, /'Acak, Permainan & Kreator Sosial': 'acak-permainan-kreator'/);
  const intro = CATEGORY_INTROS['Acak, Permainan & Kreator Sosial'];
  assert.ok(Array.isArray(intro) && intro.length >= 2, 'intro dua paragraf');
  assert.match(intro.join(' '), /tidak pernah diunggah|tidak diunggah/);
  assert.match(intro.join(' '), /CSPRNG|acak yang adil|keadilan/);
  assert.equal(
    CATEGORY_SEO_TITLES['Acak, Permainan & Kreator Sosial'],
    'Acak, Permainan & Kreator Sosial — Tool Gratis Online',
  );
  const registry = readdirSync(join(root, 'src/content/tools')).filter((f) => f.endsWith('.json'));
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const toolKategoriBaru = registry.filter((f) =>
    JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')).category
      === 'Acak, Permainan & Kreator Sosial');
  assert.equal(toolKategoriBaru.length, jumlahToolKategori('Acak, Permainan & Kreator Sosial'),
    'jumlah tool kategori dinamis dari registry');
});

test('gerbang grep D-4: Math.random hanya partikel konfeti, nol request eksternal di fondasi', () => {
  const dir = join(root, 'src/lib/acak-pipeline');
  const berkas = readdirSync(dir).filter((f) => f.endsWith('.ts'));
  assert.ok(berkas.length >= 6, `modul fondasi ada: ${berkas.join(', ')}`);
  for (const f of berkas) {
    const src = readFileSync(join(dir, f), 'utf8');
    if (f !== 'konfeti.ts') {
      // Panggilan/referensi Math.random (komentar penyebutan boleh).
      assert.ok(!/Math\.random\s*[(,)]/.test(src), `${f}: Math.random dilarang jalur hasil`);
    }
    assert.ok(!/fetch\(|XMLHttpRequest|https?:\/\//.test(src), `${f}: nol request/origin eksternal`);
  }
  const acak = readFileSync(join(dir, 'acak.ts'), 'utf8');
  assert.match(acak, /math-pipeline\/random/, 'memakai ulang RNG existing, bukan RNG kedua');
  assert.ok(!acak.includes('getRandomValues'), 'tidak ada implementasi RNG kedua');
});

// ---------- Dist (bila ada): aritmetika tetap, fondasi belum ter-ship ----------
test('dist ACAK-1: 228/18/247/248, beranda 0 wasm/chunk kategori, CSP utuh', (t) => {
  const dist = join(root, 'dist');
  if (!existsSync(join(dist, 'sitemap.xml'))) return t.skip('dist belum ada');
  const locs = readFileSync(join(dist, 'sitemap.xml'), 'utf8').match(/<loc>/g) ?? [];
  assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
  const kategori = readdirSync(join(dist, 'kategori'), { withFileTypes: true })
    .filter((d) => d.isDirectory()).map((d) => d.name);
  assert.equal(kategori.length, jumlahKategori(), 'halaman kategori dinamis dari registry');
  assert.ok(kategori.includes('acak-permainan-kreator'),
    'kategori lahir ACAK-2 slug override');
  const html = [];
  const jalan = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      if (e.isDirectory()) jalan(join(d, e.name));
      else if (e.name.endsWith('.html')) html.push(join(d, e.name));
    }
  };
  jalan(dist);
  assert.equal(html.length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
  const beranda = readFileSync(join(dist, 'index.html'), 'utf8');
  assert.ok(!beranda.includes('.wasm'), 'beranda 0 wasm');
  const chunkKategori = readdirSync(join(dist, '_astro'))
    .filter((f) => /SpinWheel|AcakNama/.test(f));
  for (const f of chunkKategori) {
    assert.ok(!beranda.includes(f), `beranda tanpa chunk kategori ${f}`);
  }
  const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
  assert.match(headers, /connect-src 'self'/, 'CSP utuh');
});
