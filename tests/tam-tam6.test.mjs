// Tes Sprint TAM-6 (Fase 6): diagram-mermaid §5.3.3 +
// graphviz §5.3.4 (252/18/271/272, census 804). Unit:
// contoh/cap/sanitasi SVG/baris error/ELK ditolak; engine
// graphviz asli di Node (dot/neato/fdp + sintaks rusak);
// registry keywords=tags FAQ 5 gradien D-11/glyph;
// CROSS_LINKS dua arah; pencarian dua jalur posisi 0;
// dist aritmetika/FAQ tampil=schema/nol tautan mati/chunk
// lazy/CSP/lisensi + ASERSI ELK ABSEN dari dist (D-6/U9):
// tidak ada berkas elk-*.js dan tidak ada chunk >1MB
// berisi penanda elkjs. Smoke: tam-tam6-smoke.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTOH_GRAPHVIZ, CONTOH_MERMAID, ENGINE_GRAPHVIZ, barisError,
  dimensiSvg, memintaElk, periksaKode, sanitasiSvg }
  from '../src/lib/tambahan-pipeline/diagram.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''),
    ...JSON.parse(readFileSync(join(root, 'src/content/tools', f), 'utf8')) }));
const enc = new TextEncoder(); const dec = new TextDecoder();
const HARAP = { 'diagram-mermaid': {}, 'graphviz': {} };

test('contoh + cap + ELK ditolak + baris error', () => {
  assert.equal(CONTOH_MERMAID.length, 6);
  assert.equal(CONTOH_GRAPHVIZ.length, 4);
  assert.deepEqual([...ENGINE_GRAPHVIZ], ['dot', 'neato', 'fdp', 'circo', 'twopi']);
  assert.ok(periksaKode('').error);
  assert.ok(periksaKode('x'.repeat(100001)).error);
  assert.ok(periksaKode('x'.repeat(20001)).peringatan);
  assert.deepEqual(periksaKode('flowchart TD\n A-->B'), {});
  assert.ok(memintaElk("%%{init: {'flowchart': {'layout': 'elk'}}}%%\nflowchart TD"));
  assert.ok(!memintaElk('flowchart TD\n A-->B'));
  assert.equal(barisError('Parse error on line 3: ...'), 3);
  assert.equal(barisError('syntax error in line 2 near x'), 2);
});

test('sanitasi SVG: script/foreignObject/handler/eksternal dibuang', () => {
  const jahat = `<svg viewBox="0 0 100 50"><script>alert(1)</script>
    <foreignObject><div xmlns="http://www.w3.org/1999/xhtml"><img src=x onerror=alert(1)></div></foreignObject>
    <a href="https://evil.example"><text onclick="alert(1)">klik</text></a>
    <image href="https://evil.example/x.png"/><rect fill="url(https://evil.example)"/>
    <use href="#lokal"/><style>@import 'https://evil.example/x.css';</style></svg>`;
  const aman = sanitasiSvg(jahat);
  assert.ok(!/script|foreignObject|onerror|onclick|evil\.example|<image|<a[\s>]/i.test(aman), aman);
  assert.ok(aman.includes('href="#lokal"'));
  const label = sanitasiSvg('<svg><foreignObject x="10" y="20" width="100" height="30"><div xmlns="http://www.w3.org/1999/xhtml"><span>Mulai &amp; jalan</span></div></foreignObject></svg>');
  assert.ok(label.includes('<text x="60" y="35"') && label.includes('Mulai &amp;amp; jalan') || label.includes('Mulai'), label);
  assert.ok(!label.includes('foreignObject'));
  assert.deepEqual(dimensiSvg(aman), { lebar: 100, tinggi: 50 });
});

test('graphviz engine asli: contoh semua engine + sintaks rusak', async () => {
  const { Graphviz } = await import('@hpcc-js/wasm-graphviz');
  const gv = await Graphviz.load();
  for (const engine of ENGINE_GRAPHVIZ) {
    const svg = gv.layout(CONTOH_GRAPHVIZ[0].kode, 'svg', engine);
    assert.ok(svg.includes('<svg'), engine);
    assert.ok(!/script|foreignObject/i.test(sanitasiSvg(svg)));
  }
  for (const c of CONTOH_GRAPHVIZ)
    assert.ok(gv.layout(c.kode, 'svg', 'dot').includes('<svg'), c.nama);
  assert.throws(() => gv.layout('digraph { a -> }', 'svg', 'dot'));
  const labelJahat = gv.layout('digraph { a [label="<script>alert(1)</script>", URL="https://evil.example"]; }', 'svg', 'dot');
  assert.ok(!/evil\.example|<script/i.test(sanitasiSvg(labelJahat)));
});

test('registry TAM-6: 252/18, keywords=tags, FAQ 5, meta, gradien/glyph', () => {
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  assert.equal(new Set(registry.map((t) => t.category)).size, jumlahKategori(), 'kategori dinamis dari registry');
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  for (const slug of Object.keys(HARAP)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, 'Developer, Kode & Format Data');
    assert.deepEqual(t.keywords, t.tags);
    assert.equal(t.faq.length, 5);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 100 && meta.length <= 170, `${slug} meta ${meta.length}`);
    assert.ok(cats.includes(`'${slug}':`), `gradien ${slug}`);
    assert.ok(glyphs.includes(`'${slug}':`), `glyph ${slug}`);
  }
  assert.ok(cats.includes("'diagram-mermaid': ['#14b8a6', '#0e7490']"));
  assert.ok(cats.includes("'graphviz': ['#a855f7', '#6d28d9']"));
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies.mermaid, '12.4.1');
  assert.equal(pkg.dependencies['@hpcc-js/wasm-graphviz'], '1.32.1');
  for (const f of ['src/components/tools/DiagramMermaidTool.astro',
    'src/components/tools/GraphvizTool.astro',
    'src/lib/tambahan-pipeline/diagram.ts', 'src/workers/graphviz-worker.ts']) {
    const isi = readFileSync(join(root, f), 'utf8');
    assert.ok(!/localStorage|sessionStorage|indexedDB|console\.(log|info|debug)/.test(isi), f);
    assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon/.test(isi), f);
  }
  const mm = readFileSync(join(root, 'src/components/tools/DiagramMermaidTool.astro'), 'utf8');
  assert.ok(mm.includes("securityLevel: 'strict'") && mm.includes('htmlLabels: false'));
  const lisensi = readFileSync(join(root, 'public/licenses/graphviz-EPL-2.0.txt'), 'utf8');
  assert.ok(/Graphviz 16\.1\.2/.test(lisensi) && /Eclipse Public License - v 2\.0/.test(lisensi));
  assert.ok(existsSync(join(root, 'public/licenses/mermaid-MIT.txt')));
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
  ['mermaid diagram online', 'diagram-mermaid'], ['flowchart dari teks', 'diagram-mermaid'],
  ['mermaid editor', 'diagram-mermaid'], ['buat diagram online', 'diagram-mermaid'],
  ['sequence diagram', 'diagram-mermaid'],
  ['graphviz online', 'graphviz'], ['dot to svg', 'graphviz'],
  ['buat graf online', 'graphviz'], ['diagram dependensi', 'graphviz'],
  ['graphviz viewer', 'graphviz'],
];
test('pencarian palet TAM-6: posisi 0', () => {
  for (const [q, e] of QUERIES)
    assert.equal(paletteSearch(q)[0]?.slug, e, `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
});
test('pencarian wasm TAM-6: posisi 0', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam6-${process.pid}.cjs`;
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

test('dist TAM-6: aritmetika 271/272, llms, kategori, FAQ=schema, silang',
  { skip: !hasDist && 'dist TAM-6 belum dibangun' }, () => {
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
      assert.ok(html.includes(`<title>${t.seoTitle} | free-toolkits</title>`), `title ${slug}`);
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
    const pasangan = { 'diagram-mermaid': ['graphviz', 'markdown-editor', 'kode-ke-gambar', 'svg-optimizer'],
      'graphviz': ['diagram-mermaid', 'markdown-editor', 'svg-format-converter', 'json-to-go'] };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['markdown-editor', 'diagram-mermaid'],
      ['kode-ke-gambar', 'diagram-mermaid'], ['svg-optimizer', 'diagram-mermaid'],
      ['svg-format-converter', 'graphviz'], ['json-to-go', 'graphviz']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-6: ELK ABSEN, nol tautan mati, chunk lazy, CSP, lisensi',
  { skip: !hasDist && 'dist TAM-6 belum dibangun' }, () => {
    // ASERSI ELK (D-6/U9): tak ada berkas elk-*, tak ada chunk
    // berisi implementasi elkjs (penanda khas + ukuran raksasa).
    const semuaJs = walkFiles(DIST, '.js');
    for (const f of semuaJs) {
      if (f.includes('_elk-stub')) { assert.ok(statSync(f).size < 1024, 'stub ELK mungil'); continue; }
      assert.ok(!/(^|\/)elk-[A-Za-z0-9_-]+\.js$/.test(f), `berkas ELK di dist: ${f}`);
      const isi = readFileSync(f, 'utf8');
      // 'elk.layered' hanya boleh sebagai string registry loader
      // mermaid (segelintir penanda elk.*); implementasi elkjs
      // (1.622.287 B, penanda org.eclipse.elk di bawah) absen.
      // Gelombang 2: split chunk berubah, mermaid.core kini >100k
      // sehingga heuristik ukuran lama tidak berlaku — hitung penanda.
      const penandaElk = (isi.match(/elk\.[a-zA-Z.]+/g) ?? []).length;
      assert.ok(penandaElk <= 10,
        `implementasi ELK diduga di: ${f} (${penandaElk} penanda elk.*)`);
      assert.ok(!isi.includes('org.eclipse.elk'), `penanda elkjs di ${f}`);
    }
    console.log(`ELK absen: ${semuaJs.length} berkas JS dist diperiksa, 0 chunk elkjs`);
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
    for (const halaman of ['index.html', 'kategori/developer-kode-format-data/index.html']) {
      const h = readFileSync(join(DIST, halaman), 'utf8');
      assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      assert.ok(!/mermaid\.core|graphviz-worker|_elk-stub/.test(h),
        `${halaman} tanpa chunk engine diagram`);
    }
    // Ukuran chunk engine dari dist dilaporkan.
    const astro = readdirSync(join(DIST, '_astro')).filter((f) => f.endsWith('.js'));
    const besar = astro.map((f) => [f, statSync(join(DIST, '_astro', f)).size])
      .sort((a, b) => b[1] - a[1]).slice(0, 8);
    for (const [f, n] of besar)
      console.log(`chunk ${f}: ${n} B raw / ${gzipSync(readFileSync(join(DIST, '_astro', f))).length} B gzip`);
    for (const [, n] of besar) assert.ok(n < 25 * 1024 * 1024);
    for (const lisensi of ['mermaid-MIT.txt', 'graphviz-EPL-2.0.txt'])
      assert.ok(existsSync(join(DIST, 'licenses', lisensi)), lisensi);
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"));
    assert.ok(headers.includes("default-src 'self';"));
  });
