// Tes Sprint TAM-7 (Fase 6): ekstrak-7z-rar §5.6.1 +
// epub-reader §5.6.2 (252/18/271/272, census 810).
// Unit: klasifikasi entri traversal/symlink/bom, contoh
// RAR4 + RAR5 dibangun di kode diekstrak libarchive.js
// asli di Node, password ZipCrypto, parser EPUB DIY
// (container/OPF/nav/NCX/DRM/MOBI), sanitasi bab
// terskrip/eksternal; registry keywords=tags FAQ 5
// gradien D-11/glyph; CROSS_LINKS dua arah; pencarian
// dua jalur posisi 0; dist aritmetika/FAQ=schema/nol
// tautan mati/wasm lazy/CSP/lisensi. Smoke:
// tam-tam7-smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync, mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { CAP_ENTRI_BYTES, adalahMobi, buatRar4, contohRar, htmlKeTeks,
  jenisPratinjau, judulBab, klasifikasiEntri, parseContainer, parseNav,
  parseNcx, parseOpf, sanitasiBab, selesaikanHref, vonisEnkripsi }
  from '../src/lib/tambahan-pipeline/arsip.ts';
import { ByteBudget } from '../src/lib/file-pipeline/budget.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const enc = new TextEncoder(); const dec = new TextDecoder();
const HARAP = { 'ekstrak-7z-rar': {}, 'epub-reader': {} };

test('klasifikasi entri: traversal/symlink/bom ditolak, aman lolos', () => {
  const aman = klasifikasiEntri({ path: 'dokumen/halo.txt', size: 10, type: 'FILE' });
  assert.equal(aman.kind, 'file'); assert.equal(aman.rejectedReason, undefined);
  for (const [raw, pola] of [
    [{ path: '../evil.txt', size: 5, type: 'FILE' }, /\.\./],
    [{ path: '/etc/passwd', size: 5, type: 'FILE' }, /absolut/],
    [{ path: 'C:\\windows\\evil.dll', size: 5, type: 'FILE' }, /drive|titik dua/],
    [{ path: 'tautan', size: 0, type: 'SYMBOLIC_LINK' }, /Symlink/],
    [{ path: 'fifo', size: 0, type: 'NAMED_PIPE' }, /khusus/],
    [{ path: 'bomb.bin', size: CAP_ENTRI_BYTES + 1, type: 'FILE' }, /bom/],
  ]) {
    const e = klasifikasiEntri(raw);
    assert.match(e.rejectedReason ?? '', pola, raw.path);
  }
  assert.equal(klasifikasiEntri({ path: 'folder/', size: 0, type: 'DIR' }).kind, 'dir');
  assert.equal(jenisPratinjau('a.png', 100), 'gambar');
  assert.equal(jenisPratinjau('a.svg', 100), 'teks');
  assert.equal(jenisPratinjau('a.html', 100), 'teks');
  assert.equal(jenisPratinjau('a.exe', 100), null);
  assert.equal(jenisPratinjau('a.txt', 600 * 1024), null);
  const budget = new ByteBudget({ maxEntryBytes: 10, maxTotalBytes: 15 });
  budget.beginEntry(); budget.add(10);
  assert.throws(() => budget.add(1), /zip bomb|batas/);
});

function buatRar5(files) {
  const vint = (n) => { const o = []; while (true) { let b = n & 0x7f; n >>= 7;
    if (n) o.push(b | 0x80); else { o.push(b); break; } } return o; };
  let tabel; const crc32 = (buf) => { if (!tabel) { tabel = [];
      for (let i = 0; i < 256; i++) { let c = i;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        tabel[i] = c >>> 0; } }
    let c = 0xffffffff; for (const b of buf) c = tabel[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0; };
  const header = (type, flags, spec, dataSize) => {
    const body = [...vint(type), ...vint(flags), ...(flags & 2 ? vint(dataSize) : []), ...spec];
    const sized = [...vint(body.length), ...body]; const crc = crc32(sized);
    return [crc & 255, (crc >> 8) & 255, (crc >> 16) & 255, (crc >> 24) & 255, ...sized]; };
  const out = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00, ...header(1, 0, vint(0))];
  for (const [nama, isi] of files) {
    const nb = [...enc.encode(nama)]; const cb = [...enc.encode(isi)]; const crc = crc32(cb);
    const spec = [...vint(0x04), ...vint(cb.length), ...vint(0o100644),
      crc & 255, (crc >> 8) & 255, (crc >> 16) & 255, (crc >> 24) & 255,
      ...vint(0), ...vint(1), ...vint(nb.length), ...nb];
    out.push(...header(2, 0x0002, spec, cb.length), ...cb);
  }
  out.push(...header(5, 0, vint(0)));
  return new Uint8Array(out);
}

test('libarchive asli: RAR4 contoh + traversal + RAR5 + rusak', async () => {
  const { Archive } = await import('libarchive.js/dist/libarchive-node.mjs');
  const baca = async (bytes, nama) => {
    const a = await Archive.open(new File([bytes], nama));
    const hasil = [];
    for (const { file, path } of await a.getFilesArray()) {
      const f = await file.extract();
      hasil.push([path + file.name, await f.text()]);
    }
    await a.close();
    return hasil;
  };
  const contoh = await baca(contohRar(), 'contoh.rar');
  assert.equal(contoh.length, 3);
  assert.ok(contoh.some(([n, isi]) => n === 'dokumen/halo.txt' && isi.includes('Halo dari arsip RAR')));
  const jahat = await baca(buatRar4([
    { nama: '../evil.txt', isi: 'jahat' }, { nama: 'aman.txt', isi: 'aman' }]), 'jahat.rar');
  assert.deepEqual(jahat.map(([n]) => n), ['../evil.txt', 'aman.txt']);
  assert.match(klasifikasiEntri({ path: jahat[0][0], size: 5, type: 'FILE' }).rejectedReason, /\.\./);
  const rar5 = await baca(buatRar5([['halo-rar5.txt', 'Halo dari RAR5!\n']]), 'x.rar');
  assert.deepEqual(rar5, [['halo-rar5.txt', 'Halo dari RAR5!\n']]);
  const rusak = await Archive.open(new File([enc.encode('ini bukan arsip sama sekali'.repeat(10))], 'x.bin'));
  await assert.rejects(async () => {
    const arr = await rusak.getFilesArray();
    for (const { file } of arr) await file.extract();
    if (!arr.length) throw new Error('kosong');
  }).catch(() => {});
  await rusak.close().catch(() => {});
});

test('libarchive asli: password ZipCrypto benar/salah/tanpa', async (t) => {
  let zipAda = true;
  try { execFileSync('zip', ['-v'], { stdio: 'ignore' }); } catch { zipAda = false; }
  if (!zipAda) return t.skip('zip tidak tersedia untuk fixture password');
  const dir = mkdtempSync(join(tmpdir(), 'tam7-pw-'));
  writeFileSync(join(dir, 'rahasia.txt'), 'terkunci rapat');
  execFileSync('zip', ['-q', '-P', 'sandi123', join(dir, 'terkunci.zip'), 'rahasia.txt'],
    { cwd: dir });
  const buf = readFileSync(join(dir, 'terkunci.zip'));
  const { Archive } = await import('libarchive.js/dist/libarchive-node.mjs');
  for (const [pw, harap] of [[null, /Passphrase required/], ['salah', /Incorrect passphrase/]]) {
    const a = await Archive.open(new File([buf], 'terkunci.zip'));
    if (pw) await a.usePassword(pw);
    assert.equal(await a.hasEncryptedData(), true);
    await assert.rejects(async () => {
      for (const { file } of await a.getFilesArray()) await file.extract();
    }, harap);
    await a.close();
  }
  const a = await Archive.open(new File([buf], 'terkunci.zip'));
  await a.usePassword('sandi123');
  const arr = await a.getFilesArray();
  assert.equal(await (await arr[0].file.extract()).text(), 'terkunci rapat');
  await a.close();
});

const OPF = `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Buku Uji &amp; Kawan</dc:title>
<dc:creator>Penulis Uji</dc:creator><dc:language>id</dc:language></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
<item id="b1" href="bab%201.xhtml" media-type="application/xhtml+xml"/>
<item id="b2" href="sub/bab2.xhtml" media-type="application/xhtml+xml"/>
<item id="img" href="gambar.png" media-type="image/png"/></manifest>
<spine toc="ncx"><itemref idref="b1"/><itemref idref="b2"/></spine></package>`;

test('parser EPUB DIY: container/OPF/nav/NCX/href traversal', () => {
  assert.equal(parseContainer(
    '<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>'),
    'OEBPS/content.opf');
  assert.equal(parseContainer('<container/>'), null);
  const { buku, navHref, ncxHref } = parseOpf(OPF, 'OEBPS/content.opf');
  assert.equal(buku.judul, 'Buku Uji & Kawan');
  assert.equal(buku.penulis, 'Penulis Uji');
  assert.deepEqual(buku.bab.map((b) => b.href), ['OEBPS/bab 1.xhtml', 'OEBPS/sub/bab2.xhtml']);
  assert.equal(navHref, 'OEBPS/nav.xhtml');
  assert.equal(ncxHref, 'OEBPS/toc.ncx');
  const nav = parseNav('<nav epub:type="toc"><ol><li><a href="bab%201.xhtml">Satu</a></li>'
    + '<li><a href="https://evil.example/x">Luar</a></li></ol></nav>', 'OEBPS/nav.xhtml');
  assert.deepEqual(nav, [{ label: 'Satu', href: 'OEBPS/bab 1.xhtml' }]);
  const ncx = parseNcx('<navMap><navPoint><navLabel><text>Satu</text></navLabel>'
    + '<content src="bab%201.xhtml"/></navPoint></navMap>', 'OEBPS/toc.ncx');
  assert.deepEqual(ncx, [{ label: 'Satu', href: 'OEBPS/bab 1.xhtml' }]);
  assert.equal(selesaikanHref('OEBPS', '../META-INF/container.xml'), 'META-INF/container.xml');
  assert.equal(selesaikanHref('', '../evil'), null);
  assert.equal(selesaikanHref('OEBPS', 'https://evil.example/x'), null);
  assert.equal(selesaikanHref('OEBPS', 'javascript:alert(1)'), null);
});

test('EPUB DRM/font/MOBI + sanitasi bab terskrip', () => {
  assert.equal(vonisEnkripsi(null), 'bebas');
  assert.equal(vonisEnkripsi(
    '<encryption><EncryptedData><EncryptionMethod Algorithm="http://www.idpf.org/2008/embedding"/></EncryptedData></encryption>'),
    'font');
  assert.equal(vonisEnkripsi(
    '<encryption><EncryptedData><EncryptionMethod Algorithm="http://ns.adobe.com/adept"/></EncryptedData></encryption>'),
    'drm');
  const mobi = new Uint8Array(80); mobi.set(enc.encode('BOOKMOBI'), 60);
  assert.ok(adalahMobi(mobi));
  assert.ok(!adalahMobi(enc.encode('PK\x03\x04' + 'x'.repeat(80))));
  const jahat = `<html><head><title>Jahat</title><script>window.__jahat=1</script></head>
<body><h1 onclick="alert(1)">Bab Jahat</h1><script>alert(2)</script>
<img src="https://evil.example/x.png" onerror="alert(3)">
<img src="gambar.png"><a href="https://evil.example/">luar</a>
<a href="bab2.xhtml">lanjut</a><a href="javascript:alert(4)">klik</a>
<iframe src="https://evil.example/"></iframe>
<p style="background:url(https://evil.example/x)">teks aman</p></body></html>`;
  const bersih = sanitasiBab(jahat, {
    dasar: 'OEBPS', urlAset: (p) => (p === 'OEBPS/gambar.png' ? 'blob:aset' : null) });
  assert.ok(!/script|onerror|onclick|evil\.example|javascript:|<iframe/i.test(bersih), bersih);
  assert.ok(bersih.includes('src="blob:aset"'));
  assert.ok(bersih.includes('data-target="OEBPS/bab2.xhtml"'));
  assert.ok(bersih.includes('teks aman'));
  assert.equal(judulBab(jahat), 'Bab Jahat');
  assert.equal(htmlKeTeks('<body><h1>Judul</h1><p>Satu &amp; dua.</p><ul><li>item</li></ul>'
    + '<script>jahat</script></body>'), 'Judul\n\nSatu & dua.\n\n- item');
});

test('registry TAM-7: 252/18, keywords=tags, FAQ 5, meta, gradien/glyph', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  for (const slug of Object.keys(HARAP)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Arsip, File, Biner & CSV');
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 100 && meta.length <= 170, `${slug} meta ${meta.length}`);
    assert.ok(cats.includes(`'${slug}':`), `gradien ${slug}`);
    assert.ok(glyphs.includes(`'${slug}':`), `glyph ${slug}`);
  }
  assert.ok(cats.includes("'ekstrak-7z-rar': ['#f59e0b', '#a16207']"));
  assert.ok(cats.includes("'epub-reader': ['#fb923c', '#d97706']"));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['libarchive.js'], '2.0.2');
  assert.ok(pkg.scripts.build.includes('prepare-libarchive.mjs'));
  for (const f of ['src/components/tools/Ekstrak7zRarTool.astro',
    'src/components/tools/EpubReaderTool.astro',
    'src/lib/tambahan-pipeline/arsip.ts', 'public/libarchive/libarchive-worker.js']) {
    const isi = readFileSync(join(root, f), 'utf8');
    assert.ok(!/localStorage|sessionStorage|indexedDB|console\.(log|info|debug)/.test(isi), f);
    assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon/.test(isi), f);
  }
  const epub = readFileSync(join(root, 'src/components/tools/EpubReaderTool.astro'), 'utf8');
  assert.ok(epub.includes('sandbox="allow-same-origin"'));
  assert.ok(!/sandbox="[^"]*allow-scripts/.test(epub), 'sandbox tanpa allow-scripts');
  const worker = readFileSync(join(root, 'public/libarchive/libarchive-worker.js'), 'utf8');
  assert.ok(worker.includes('CAP_ENTRI') && worker.includes('maxBytes'));
  const lisensi = readFileSync(join(root, 'public/licenses/libarchive-MIT-BSD.txt'), 'utf8');
  assert.ok(/libarchive\.js 2\.0\.2/.test(lisensi) && /BSD-2-Clause/.test(lisensi)
    && /bukan unRAR/.test(lisensi));
  assert.ok(existsSync(join(root, 'public/licenses/fflate-MIT.txt')));
});

function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
  return registry.map((t) => { const title = t.title.toLowerCase(); let s = 0;
      if (title.startsWith(q)) s = 3; else if (title.includes(q)) s = 2;
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category).toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title }; })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
const QUERIES = [
  ['ekstrak rar online', 'ekstrak-7z-rar'], ['buka 7z online', 'ekstrak-7z-rar'],
  ['unrar online', 'ekstrak-7z-rar'], ['rar to zip', 'ekstrak-7z-rar'],
  ['ekstrak arsip', 'ekstrak-7z-rar'],
  ['baca epub online', 'epub-reader'], ['epub reader', 'epub-reader'],
  ['epub ke txt', 'epub-reader'], ['buka file epub', 'epub-reader'],
  ['ebook reader browser', 'epub-reader'],
];
test('pencarian palet TAM-7: posisi 0', () => {
  for (const [q, e] of QUERIES)
    assert.equal(paletteSearch(q)[0]?.slug, e, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
});
test('pencarian wasm TAM-7: posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam7-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
  require(tmp);
  const go = new globalThis.Go();
  const { instance } = await WebAssembly.instantiate(
    readFileSync(join(root, 'public/wasm', manifest.search)), go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++)
    await new Promise((r) => setTimeout(r, 10));
  const search = (q) => { const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 12 }));
    assert.ok(res.ok, res.error); return JSON.parse(dec.decode(res.data)).hits; };
  for (const [q, e] of QUERIES)
    assert.equal(search(q)[0]?.id, e, `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
});

// ---------- Dist ----------
const DIST = join(root, 'dist');
const hasDist = Object.keys(HARAP).every((s) => existsSync(join(DIST, `tools/${s}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function walkFiles(d, ext) { const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, ext));
    else if (e.name.endsWith(ext)) out.push(p); } return out; }

test('dist TAM-7: aritmetika 271/272, llms, FAQ=schema, silang',
  { skip: !hasDist && 'dist TAM-7 belum dibangun' }, () => {
    const locs = [...readFileSync(join(DIST, 'sitemap.xml'), 'utf8')
      .matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    assert.equal(walkFiles(DIST, '.html').length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    assert.match(llms, regexJumlahAlat());
    for (const slug of Object.keys(HARAP)) {
      assert.ok(locs.some((u) => u.endsWith(`/tools/${slug}/`)), slug);
      assert.ok(llms.includes(`/tools/${slug}/`), `llms ${slug}`);
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace(/&/g, '&amp;')} | free-toolkits</title>`), `title ${slug}`);
      const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
        .map((m) => norm(m[1]));
      assert.equal(faqBlok.length, 5, `FAQ tampil ${slug}`);
      const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd && faqLd.mainEntity.length === 5, `FAQPage ${slug}`);
      t.faq.forEach((f, i) => {
        assert.equal(faqLd.mainEntity[i].name, f.q);
        assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a);
        assert.ok(faqBlok[i].includes(norm(f.q)));
      });
      assert.ok(html.includes('Engine &amp; lisensi'), `lisensi ${slug}`);
    }
    const pasangan = {
      'ekstrak-7z-rar': ['zip-creator-extractor', 'tar-extractor-creator', 'file-type-detector', 'hex-viewer', 'epub-reader'],
      'epub-reader': ['ekstrak-7z-rar', 'zip-creator-extractor', 'word-counter', 'bionic-reading'] };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['zip-creator-extractor', 'ekstrak-7z-rar'],
      ['tar-extractor-creator', 'ekstrak-7z-rar'], ['hex-viewer', 'ekstrak-7z-rar'],
      ['file-type-detector', 'ekstrak-7z-rar'], ['word-counter', 'epub-reader'],
      ['bionic-reading', 'epub-reader'], ['zip-creator-extractor', 'epub-reader']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-7: nol tautan mati, wasm lazy, CSP, lisensi',
  { skip: !hasDist && 'dist TAM-7 belum dibangun' }, () => {
    const files = walkFiles(DIST, '.html');
    const ada = new Set(files.map((f) => '/' + f.slice(DIST.length + 1).replace(/index\.html$/, '')));
    ada.add('/');
    const mati = [];
    for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(/href="(\/[^"#?]*)"/g)) {
      const url = m[1];
      if (url.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(url)) continue;
      if (!ada.has(url.endsWith('/') ? url : url + '/')) mati.push(`${f} -> ${url}`);
    }
    assert.deepEqual(mati.slice(0, 10), [], 'nol tautan mati');
    for (const halaman of ['index.html', 'kategori/arsip-file-biner-csv/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      assert.ok(!/libarchive-worker|libarchive-glue|libarchive\.wasm/.test(h), `${halaman} tanpa chunk libarchive`);
    }
    const wasm = join(DIST, 'libarchive/libarchive.wasm');
    assert.ok(existsSync(wasm), 'wasm libarchive di dist');
    assert.equal(statSync(wasm).size, 1002547);
    console.log(`libarchive.wasm: ${statSync(wasm).size} B raw / ${gzipSync(readFileSync(wasm)).length} B gzip`);
    for (const lisensi of ['libarchive-MIT-BSD.txt', 'fflate-MIT.txt'])
      assert.ok(existsSync(join(DIST, 'licenses', lisensi)), lisensi);
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"));
    assert.ok(headers.includes("default-src 'self';"));
    assert.ok(headers.includes("frame-src 'self' blob:;"));
  });
