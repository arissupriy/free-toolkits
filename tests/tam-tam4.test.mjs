// Tes Sprint TAM-4 (Fase 6 tambahan kategori lama):
// email-header-analyzer spec §5.9.1 + shamir-secret §5.9.2
// (252/18/271/272, census 792). Unit: parser header fixture
// teranonimkan (folded lines, Received berlapis,
// Authentication-Results multi, anomali, encoded-word),
// Shamir GF(256) vektor known-answer hasil hitung independen
// (implementasi Python polinomial mentah, bukan tabel TS)
// + k=1/k=n/rahasia panjang/checksum rusak/duplikat/campur
// set/k-1 gagal. Review security-and-hardening tercatat di
// kepala shamir.ts. Registry keywords=tags FAQ 5, gradien
// D-11/glyph, CROSS_LINKS dua arah, pencarian dua jalur,
// dist aritmetika/FAQ tampil=schema/nol tautan mati/chunk
// lazy/CSP. Smoke CDP: tam-tam4-smoke.mjs. Safari/Firefox/
// perangkat nyata UNVERIFIED headless.
// Jalankan: node --test tests/tam-tam4.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CONTOH_HEADER, analisisHeader, laporanHeader, formatJeda,
  dekodeEncodedWord, parseHeaderMentah,
} from '../src/lib/tambahan-pipeline/email-header.ts';
import {
  gfKali, gfBagi, crc32, pecahRahasia, parseBagian,
  pulihkanRahasia, CONTOH_RAHASIA,
} from '../src/lib/tambahan-pipeline/shamir.ts';
import { searchTerms } from '../src/lib/search-terms.ts';
import { metaDescription } from '../src/lib/site.ts';
import { htmlDiharapkan, jumlahKategori, jumlahTool, jumlahToolKategori, regexJumlahAlat, sitemapDiharapkan } from './helpers/aritmetika.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const readJson = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const registry = readdirSync(join(root, 'src/content/tools'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(`src/content/tools/${f}`) }));
const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------- Email header: fixture teranonimkan ----------
test('header contoh: folded, Received berlapis, auth multi, jeda', () => {
  const h = analisisHeader(CONTOH_HEADER);
  assert.equal(h.valid, true);
  assert.equal(h.headers.length, 17);
  assert.equal(h.barisInvalid, 0);
  assert.equal(h.ringkas.Subjek,
    'Tagihan kartu kredit — jatuh tempo 15 Desember');
  assert.equal(h.hops.length, 3);
  // Kronologis pengirim -> penerima (kebalikan urutan header).
  assert.match(h.hops[0].dari, /aplikasi-internal/);
  assert.match(h.hops[1].dari, /mail\.bank\.contoh\.example/);
  assert.equal(h.hops[1].jedaDetik, 108);
  assert.equal(h.hops[2].jedaDetik, 24);
  assert.equal(h.totalJedaDetik, 132);
  assert.deepEqual(h.verdict.map((v) => [v.metode, v.status]),
    [['SPF', 'pass'], ['DKIM', 'pass'], ['DMARC', 'pass'], ['ARC', 'pass']]);
  assert.ok(h.auth.length >= 7, 'Authentication-Results multi terurai');
  assert.deepEqual(h.anomali, []);
  const laporan = laporanHeader(h, true);
  assert.match(laporan, /bukan verifikasi DNS live/);
  assert.match(laporan, /Total perjalanan tercatat: 2 mnt 12 dtk/);
  assert.equal(formatJeda(-90), '−1 mnt 30 dtk');
  assert.equal(dekodeEncodedWord('=?UTF-8?B?SGFsbw==?= dunia'), 'Halo dunia');
});

test('header anomali: jam mundur, Reply-To/DKIM beda, verdict gagal', () => {
  const jahat = `Received: by mx.korban.example with ESMTPS id a; Tue, 08 Dec 2026 09:00:00 +0700
Received: from palsu.example (unknown [203.0.113.9]) by mx.korban.example with SMTP id b; Tue, 08 Dec 2026 10:00:00 +0700
Authentication-Results: mx.korban.example; spf=fail smtp.mailfrom=x@palsu.example; dkim=fail header.i=@palsu.example; dmarc=fail header.from=bank.example
DKIM-Signature: v=1; a=rsa-sha256; d=palsu.example; s=s1; b=XXX
From: Bank <info@bank.example>
Reply-To: <balas@palsu.example>
To: korban@korban.example
Subject: Verifikasi akun
Date: Tue, 08 Dec 2026 09:59:00 +0700
Message-ID: <x@palsu.example>

Isi email diabaikan parser.`;
  const h = analisisHeader(jahat);
  assert.equal(h.valid, true);
  assert.equal(h.adaBadan, true);
  assert.deepEqual(h.verdict.slice(0, 3).map((v) => v.tingkat),
    ['buruk', 'buruk', 'buruk']);
  assert.equal(h.verdict[3].status, 'tidak tercatat');
  assert.ok(h.anomali.some((a) => /Jam mundur/.test(a)), h.anomali.join('|'));
  assert.ok(h.anomali.some((a) => /Reply-To/.test(a)));
  assert.ok(h.anomali.some((a) => /DKIM ditandatangani domain palsu/.test(a)));
  assert.ok(h.anomali.some((a) => /Message-ID/.test(a)));
});

test('header bukan-header + cap ukuran ditolak berpesan', () => {
  const bukan = analisisHeader('halo dunia\nini bukan header email sama sekali');
  assert.equal(bukan.valid, false);
  assert.match(bukan.pesanInvalid, /Gmail\/Outlook|header lengkap/);
  const raksasa = analisisHeader('From: a@b.example\n'.repeat(20000));
  assert.equal(raksasa.valid, false);
  assert.match(raksasa.pesanInvalid, /256 KiB/);
  const { headers } = parseHeaderMentah(
    'Subject: baris pertama\n\tlanjutan terlipat\nFrom: a@b.example');
  assert.equal(headers[0].nilai, 'baris pertama lanjutan terlipat');
});

// ---------- Shamir: vektor known-answer independen ----------
test('GF(256) + CRC32: nilai acuan publik', () => {
  assert.equal(gfKali(0x57, 0x83), 0xc1, 'contoh AES FIPS-197');
  assert.equal(gfKali(0xff, 0x02), 0xe5);
  assert.equal(gfBagi(0xc1, 0x83), 0x57);
  assert.equal(crc32(enc.encode('123456789')), 0xcbf43926);
});

test('vektor Shamir KAT: halo 3-dari-5, k=1, k=n (hitung Python independen)', () => {
  const acakA = new Uint8Array([1, 2, 3, 4,
    ...Array.from({ length: 20 }, (_, i) => 0x10 + i)]);
  assert.deepEqual(
    pecahRahasia(enc.encode('halo'), 5, 3, () => acakA).map((b) => b.teks),
    ['FTKS1.3.5.1.01020304.R1VpYG1ug4f4hA.07f07110',
     'FTKS1.3.5.2.01020304.IjwUETg3zsY9TQ.0689dee1',
     'FTKS1.3.5.3.01020304.Iz0VEDk2z8c8TA.3bc4870f',
     'FTKS1.3.5.4.01020304.DTdzUoesORVfCw.842a2267',
     'FTKS1.3.5.5.01020304.DDZyU4atOBReCg.b0c5d69f']);
  assert.deepEqual(
    pecahRahasia(enc.encode('abc'), 3, 1,
      () => new Uint8Array([0xaa, 0xbb, 0xcc, 0xdd])).map((b) => b.teks),
    ['FTKS1.1.3.1.aabbccdd.RlRhYmM1JEHC.d8dfc0fe',
     'FTKS1.1.3.2.aabbccdd.RlRhYmM1JEHC.ae3af9c3',
     'FTKS1.1.3.3.aabbccdd.RlRhYmM1JEHC.35491317']);
  const acakC = new Uint8Array([9, 8, 7, 6, 0x21, 0x43, 0x65, 0x87,
    0xa9, 0xcb, 0xed, 0x0f, 0x1e, 0x2d, 0x3c, 0x4b, 0x5a, 0x69,
    0x78, 0x87, 0x96, 0xa5]);
  assert.deepEqual(
    pecahRahasia(new Uint8Array([0, 255, 16]), 3, 3, () => acakC)
      .map((b) => b.teks),
    ['FTKS1.3.3.1.09080706.JLZiHSMG4cs3.6ba1ab9b',
     'FTKS1.3.3.2.09080706.E7RIApg-2e6R.2107a241',
     'FTKS1.3.3.3.09080706.cVYq4KtJ6hGi.513af6eb']);
});

test('Shamir: pulih k acak, k-1 gagal, panjang, rusak/duplikat/campur', () => {
  const rahasia = 'seed phrase contoh '.repeat(40); // 800 byte
  const bagian = pecahRahasia(enc.encode(rahasia), 7, 4); // CSPRNG asli
  const acakPilih = [bagian[6], bagian[0], bagian[3], bagian[1]];
  const pulih = pulihkanRahasia(acakPilih.map((b) => b.teks));
  assert.equal(pulih.ok, true, pulih.pesan);
  assert.equal(dec.decode(pulih.rahasia), rahasia);
  // Lebih dari k juga pulih.
  assert.equal(pulihkanRahasia(bagian.map((b) => b.teks)).ok, true);
  // k-1 gagal terbukti, tanpa rahasia ditampilkan.
  const kurang = pulihkanRahasia(bagian.slice(0, 3).map((b) => b.teks));
  assert.equal(kurang.ok, false);
  assert.equal(kurang.rahasia, undefined);
  assert.match(kurang.pesan, /3 dari 4/);
  // Checksum rusak ditolak.
  const rusak = bagian[0].teks.slice(0, -1)
    + (bagian[0].teks.endsWith('0') ? '1' : '0');
  assert.match(parseBagian(rusak).galat, /checksum/);
  assert.match(pulihkanRahasia([rusak, ...bagian.slice(1, 4)
    .map((b) => b.teks)]).pesan, /ditolak/);
  // Duplikat ditolak.
  assert.match(pulihkanRahasia([bagian[0].teks, bagian[0].teks,
    bagian[1].teks, bagian[2].teks]).pesan, /duplikat/);
  // Campur set lain ditolak.
  const setLain = pecahRahasia(enc.encode(rahasia), 7, 4);
  assert.match(pulihkanRahasia([setLain[4].teks,
    ...bagian.slice(0, 3).map((b) => b.teks)]).pesan, /set pemecahan/);
  // Bagian palsu ber-checksum valid (CRC bukan MAC): rekonstruksi
  // gagal verifikasi payload, rahasia tidak ditampilkan.
  const palsu = pecahRahasia(enc.encode('x'.repeat(rahasia.length)), 7, 4);
  const intiPalsu = palsu[0].teks.split('.').slice(0, 6).join('.')
    .replace(palsu[0].setId, bagian[0].setId);
  const palsuValid = `${intiPalsu}.${crc32(enc.encode(intiPalsu))
    .toString(16).padStart(8, '0')}`;
  assert.ok(parseBagian(palsuValid).bagian, 'checksum palsu valid');
  const campuran = pulihkanRahasia(
    [palsuValid, ...bagian.slice(1, 4).map((b) => b.teks)]);
  assert.equal(campuran.ok, false);
  assert.match(campuran.pesan, /gagal diverifikasi/);
  // Batas parameter.
  assert.throws(() => pecahRahasia(enc.encode('x'), 1, 1), /n harus/);
  assert.throws(() => pecahRahasia(enc.encode('x'), 3, 4), /k harus/);
  assert.throws(() => pecahRahasia(new Uint8Array(4097), 3, 2), /4096/);
  assert.equal(CONTOH_RAHASIA.includes('jangan-dipakai'), true);
});

// ---------- Registry ----------
const HARAP = {
  'email-header-analyzer': {
    kategori: 'Audit Keamanan Defensif & AppSec',
    seo: 'Penganalisis Header Email — Rantai Received & SPF/DKIM/DMARC',
    kw: ['email header analyzer', 'cek header email',
      'analisis header email', 'spf dkim dmarc', 'lacak email'],
    faq: [/mengambil header/, /dikirim atau disimpan/,
      /pengirim asli/, /diverifikasi langsung/, /SPF pass/],
  },
  'shamir-secret': {
    kategori: 'Kriptografi, Keamanan & Privasi',
    seo: 'Shamir Secret Sharing — Pecah Rahasia Jadi n Bagian, Ambang k',
    kw: ['shamir secret sharing', 'pecah rahasia', 'bagi seed phrase',
      'secret sharing online', 'ambang pemulihan'],
    faq: [/dikirim atau disimpan/, /Berapa bagian yang aman/,
      /membagi teks biasa/, /hilang atau rusak/, /checksum/],
  },
};
test('registry TAM-4: 246/18, keywords=tags, FAQ 5, meta, kategori rumah', () => {
  for (const [slug, h] of Object.entries(HARAP)) {
    const t = registry.find((x) => x.slug === slug);
    assert.ok(t, slug);
    assert.equal(t.category, h.kategori, slug);
    assert.equal(t.compiler, 'js');
    assert.equal(t.component, slug);
    assert.equal(t.wasm, '');
    assert.equal(t.seoTitle, h.seo);
    assert.deepEqual(t.keywords, t.tags, 'keywords = tags identik');
    for (const k of h.kw) assert.ok(t.keywords.includes(k), `keyword spec ${slug}: ${k}`);
    assert.equal(t.faq.length, 5);
    h.faq.forEach((pola, i) => assert.match(`${t.faq[i].q} ${t.faq[i].a}`, pola, `FAQ ${slug} ${i}`));
    assert.ok(t.howTo.length >= 3);
    const meta = metaDescription(t.description);
    assert.ok(meta.length >= 140 && meta.length <= 160, `meta ${slug} ${meta.length}`);
  }
  assert.equal(registry.length, jumlahTool(), 'total tool dinamis dari registry');
  const cats = new Map();
  for (const x of registry) cats.set(x.category, (cats.get(x.category) ?? 0) + 1);
  assert.equal(cats.size, jumlahKategori(), 'kategori dinamis dari registry');
  assert.equal(cats.get('Audit Keamanan Defensif & AppSec'), jumlahToolKategori('Audit Keamanan Defensif & AppSec'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Audit Keamanan Defensif & AppSec') >= 22,
    'kategori tidak menyusut dari 22 tool saat sprint ini');
  assert.equal(cats.get('Kriptografi, Keamanan & Privasi'), jumlahToolKategori('Kriptografi, Keamanan & Privasi'),
    'jumlah tool kategori dinamis dari registry');
  assert.ok(cats.get('Kriptografi, Keamanan & Privasi') >= 17,
    'kategori tidak menyusut dari 17 tool saat sprint ini'); // +sha256-hash, kategori yatim digabung gelombang 3
});

test('gradien D-11 + glyph + CROSS_LINKS dua arah TAM-4', () => {
  const cats = readFileSync(join(root, 'src/lib/categories.ts'), 'utf8');
  const pairs = [...cats.matchAll(/\['(#[0-9a-f]{6})',\s*'(#[0-9a-f]{6})'\]/g)]
    .map((m) => `${m[1]}>${m[2]}`);
  for (const [slug, pair, balik] of [
    ['email-header-analyzer', '#ef4444>#c2410c', '#c2410c>#ef4444'],
    ['shamir-secret', '#2dd4bf>#059669', '#059669>#2dd4bf'],
  ]) {
    assert.ok(cats.includes(`'${slug}': ['${pair.split('>')[0]}', '${pair.split('>')[1]}']`));
    assert.equal(pairs.filter((p) => p === pair).length, 1, pair);
    assert.equal(pairs.filter((p) => p === balik).length, 0, balik);
  }
  assert.match(cats, /\{n\} tool gratis untuk mengaudit/);
  assert.match(cats, /\{n\} tool gratis untuk kriptografi/);
  const glyphs = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
  const semua = [...glyphs.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)].map((m) => m[2]);
  for (const slug of Object.keys(HARAP)) {
    const glyph = glyphs.match(new RegExp(`'${slug}': '([^']+)'`))?.[1];
    assert.ok(glyph && glyph.length > 40, `glyph ${slug}`);
    assert.equal(semua.filter((g) => g === glyph).length, 1, `glyph ${slug} unik`);
  }
  const slugPage = readFileSync(join(root, 'src/pages/tools/[slug].astro'), 'utf8');
  for (const [slug, komp] of [['email-header-analyzer', 'EmailHeaderAnalyzerTool'],
    ['shamir-secret', 'ShamirSecretTool']]) {
    assert.ok(slugPage.includes(`'${slug}': '${komp}.astro'`), `map ${slug}`);
  }
  const tautan = (slug) => {
    const m = slugPage.match(new RegExp(`  '${slug}': \\[([^\\]]*)\\]`));
    return m ? [...m[1].matchAll(/'([a-z0-9-]+)'/g)].map((x) => x[1]) : [];
  };
  const pasangan = [
    ['email-header-analyzer', 'email-auth'],
    ['email-header-analyzer', 'headers-audit'],
    ['email-header-analyzer', 'har-security-auditor'],
    ['email-header-analyzer', 'extract-emails-urls-ips'],
    ['shamir-secret', 'bip39-mnemonic-generator'],
    ['shamir-secret', 'aes-gcm-encryptor'],
    ['shamir-secret', 'password-generator'],
    ['shamir-secret', 'qr-code-generator'],
  ];
  for (const [a, b] of pasangan) {
    assert.ok(tautan(a).includes(b), `${a} -> ${b}`);
    assert.ok(tautan(b).includes(a), `${b} -> ${a} (tautan balik)`);
  }
  // Nol dependensi baru + nol penyimpanan/console di lib/tool.
  const pkg = readJson('package.json');
  assert.ok(!JSON.stringify(pkg.dependencies).match(/shamir|mailparser/i));
  for (const berkas of ['src/lib/tambahan-pipeline/shamir.ts',
    'src/lib/tambahan-pipeline/email-header.ts',
    'src/components/tools/ShamirSecretTool.astro',
    'src/components/tools/EmailHeaderAnalyzerTool.astro']) {
    const isi = readFileSync(join(root, berkas), 'utf8');
    assert.ok(!/localStorage|sessionStorage|indexedDB|console\.(log|info|debug)/.test(isi),
      `${berkas} nol penyimpanan/console`);
    assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon/.test(isi),
      `${berkas} nol jaringan`);
  }
});

// ---------- Pencarian dua jalur ----------
function paletteSearch(q, limit = 12) {
  q = q.toLowerCase();
  return registry
    .map((t) => {
      const title = t.title.toLowerCase();
      let s = 0;
      if (title.startsWith(q)) s = 3;
      else if (title.includes(q)) s = 2;
      else if ((searchTerms(t.keywords, t.tags).join(' ') + ' ' + t.category)
        .toLowerCase().includes(q)) s = 1;
      return { slug: t.slug, score: s, title: t.title };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}
const QUERIES = [
  ['header email', 'email-header-analyzer'],
  ['cek header email', 'email-header-analyzer'],
  ['email header analyzer', 'email-header-analyzer'],
  ['analisis header email', 'email-header-analyzer'],
  ['lacak email', 'email-header-analyzer'],
  ['shamir', 'shamir-secret'],
  ['shamir secret sharing', 'shamir-secret'],
  ['pecah rahasia', 'shamir-secret'],
  ['bagi seed phrase', 'shamir-secret'],
  ['secret sharing', 'shamir-secret'],
  ['ambang pemulihan', 'shamir-secret'],
];
test('pencarian palet TAM-4: posisi 0 kueri representatif', () => {
  for (const [q, expect] of QUERIES) {
    assert.equal(paletteSearch(q)[0]?.slug, expect,
      `palet "${q}" -> ${JSON.stringify(paletteSearch(q).slice(0, 3))}`);
  }
});
test('pencarian wasm TAM-4: posisi 0 kueri representatif', async () => {
  const require = createRequire(import.meta.url);
  const manifest = JSON.parse(
    readFileSync(join(root, 'src/generated/wasm-manifest.json'), 'utf8'));
  const tmp = `/tmp/glue-tam4-${process.pid}.cjs`;
  writeFileSync(tmp, readFileSync(
    process.env.HOME + '/.local/toolchains/tinygo/targets/wasm_exec.js', 'utf8'));
  require(tmp);
  const go = new globalThis.Go();
  const bytes = readFileSync(join(root, 'public/wasm', manifest.search));
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject);
  void go.run(instance);
  for (let i = 0; i < 200 && typeof globalThis.wasmRun !== 'function'; i++) {
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.equal(typeof globalThis.wasmRun, 'function');
  const search = (q) => {
    const res = globalThis.wasmRun(enc.encode(q), JSON.stringify({ limit: 12 }));
    assert.ok(res.ok, res.error);
    return JSON.parse(dec.decode(res.data)).hits;
  };
  for (const [q, expect] of QUERIES) {
    assert.equal(search(q)[0]?.id, expect,
      `wasm "${q}" -> ${JSON.stringify(search(q).slice(0, 3))}`);
  }
});

// ---------- Dist ----------
const DIST = join(root, 'dist');
const hasDist = Object.keys(HARAP)
  .every((slug) => existsSync(join(DIST, `tools/${slug}/index.html`)));
const unesc = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/&nbsp;/g, ' ');
const norm = (s) => unesc(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
function htmlFiles() {
  const out = [];
  (function walk(d) {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.html')) out.push(p);
    }
  })(DIST);
  return out;
}

test('dist TAM-4: aritmetika 271 sitemap / 272 halaman, llms, kategori',
  { skip: !hasDist && 'dist TAM-4 belum dibangun' }, () => {
    const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.equal(locs.length, sitemapDiharapkan(), 'sitemap = tool + kategori + beranda (dinamis)');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(locs.some((u) => u.endsWith(`/tools/${slug}/`)), slug);
    }
    assert.equal(htmlFiles().length, htmlDiharapkan(), 'build = sitemap + 404 (dinamis)');
    const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
    for (const slug of Object.keys(HARAP)) {
      assert.ok(llms.includes(`/tools/${slug}/`), `llms ${slug}`);
    }
    assert.match(llms, regexJumlahAlat());
    for (const [kat, slug] of [
      ['audit-keamanan-defensif-appsec', 'email-header-analyzer'],
      ['kriptografi-keamanan-privasi', 'shamir-secret']]) {
      const html = readFileSync(join(DIST, `kategori/${kat}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `kategori ${kat} memuat ${slug}`);
    }
  });

test('dist TAM-4: FAQ tampil = schema = registry, title/H1, tautan silang',
  { skip: !hasDist && 'dist TAM-4 belum dibangun' }, () => {
    for (const slug of Object.keys(HARAP)) {
      const t = registry.find((x) => x.slug === slug);
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      assert.ok(html.includes(`<title>${t.seoTitle.replace('&', '&amp;')} | free-toolkits</title>`),
        `title ${slug}`);
      const judulEsc = t.title.replace('&', '&amp;')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      assert.match(html, new RegExp(`<h1[^>]*>${judulEsc}<\\/h1>`), `H1 ${slug}`);
      const faqBlok = [...html.matchAll(/class="faq-item[^"]*"[^>]*>([\s\S]*?)<\/details>/g)]
        .map((m) => norm(m[1]));
      assert.equal(faqBlok.length, 5, `FAQ tampil ${slug}`);
      const ld = [...html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const faqLd = ld.flatMap((x) => (Array.isArray(x) ? x : [x]))
        .find((x) => x?.['@type'] === 'FAQPage');
      assert.ok(faqLd, `FAQPage schema ${slug}`);
      assert.equal(faqLd.mainEntity.length, 5);
      t.faq.forEach((f, i) => {
        assert.equal(faqLd.mainEntity[i].name, f.q);
        assert.equal(faqLd.mainEntity[i].acceptedAnswer.text, f.a);
        assert.ok(faqBlok[i].includes(norm(f.q)), `FAQ tampil ${slug} q${i}`);
        assert.ok(faqBlok[i].includes(norm(f.a).slice(0, 80)), `FAQ tampil ${slug} a${i}`);
      });
    }
    const pasangan = {
      'email-header-analyzer': ['email-auth', 'headers-audit'],
      'shamir-secret': ['bip39-mnemonic-generator', 'aes-gcm-encryptor'],
    };
    for (const [slug, saudara] of Object.entries(pasangan)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      for (const s of saudara) assert.ok(html.includes(`/tools/${s}/`), `${slug} -> ${s}`);
    }
    for (const [saudara, slug] of [['email-auth', 'email-header-analyzer'],
      ['headers-audit', 'email-header-analyzer'],
      ['bip39-mnemonic-generator', 'shamir-secret'],
      ['aes-gcm-encryptor', 'shamir-secret'],
      ['qr-code-generator', 'shamir-secret']]) {
      const html = readFileSync(join(DIST, `tools/${saudara}/index.html`), 'utf8');
      assert.ok(html.includes(`/tools/${slug}/`), `${saudara} -> ${slug} (balik)`);
    }
  });

test('dist TAM-4: nol tautan mati, chunk lazy, beranda/katalog bersih, CSP',
  { skip: !hasDist && 'dist TAM-4 belum dibangun' }, () => {
    const files = htmlFiles();
    const ada = new Set(files.map((f) => '/' + f.slice(DIST.length + 1)
      .replace(/index\.html$/, '')));
    ada.add('/');
    const mati = [];
    for (const f of files) {
      const html = readFileSync(f, 'utf8');
      for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
        const url = m[1];
        if (url.startsWith('/_astro/') || /\.[a-z0-9]+$/i.test(url)) continue;
        const normUrl = url.endsWith('/') ? url : url + '/';
        if (!ada.has(normUrl)) mati.push(`${f.slice(DIST.length)} -> ${url}`);
      }
    }
    assert.deepEqual(mati.slice(0, 10), [], 'nol tautan mati');

    const penanda = {
      'email-header-analyzer': ['laporan-header-email.md'],
      'shamir-secret': ['bagian-shamir-set-'],
    };
    for (const slug of Object.keys(HARAP)) {
      const html = readFileSync(join(DIST, `tools/${slug}/index.html`), 'utf8');
      const chunks = [...html.matchAll(/\/_astro\/([A-Za-z0-9._-]+\.js)/g)]
        .map((m) => m[1]);
      let chunkTool = null;
      for (const c of new Set(chunks)) {
        const isi = readFileSync(join(DIST, '_astro', c), 'utf8');
        if (penanda[slug].some((p) => isi.includes(p))) chunkTool = c;
      }
      assert.ok(chunkTool, `chunk ${slug} terpisah (lazy)`);
      const raw = statSync(join(DIST, '_astro', chunkTool)).size;
      const gz = gzipSync(readFileSync(join(DIST, '_astro', chunkTool))).length;
      console.log(`chunk ${slug} ${chunkTool}: ${raw} B raw / ${gz} B gzip`);
      assert.ok(raw < 25 * 1024 * 1024, 'di bawah gerbang 25 MiB');
      for (const halaman of ['index.html',
        'kategori/audit-keamanan-defensif-appsec/index.html',
        'kategori/kriptografi-keamanan-privasi/index.html']) {
        const h = readFileSync(join(DIST, halaman), 'utf8');
        assert.ok(!h.includes(chunkTool), `${halaman} tanpa chunk ${slug}`);
        assert.ok(!h.includes('.wasm'), `${halaman} tanpa wasm`);
      }
    }
    const headers = readFileSync(join(root, 'public/_headers'), 'utf8');
    assert.ok(headers.includes("connect-src 'self' blob: data:;"),
      'CSP connect-src tidak berubah');
    assert.ok(headers.includes("default-src 'self';"), 'CSP default-src utuh');
  });
