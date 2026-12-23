// Tes Node unit SEO/discovery: generator robots.txt + sitemap.xml + llms.txt.
// Jalankan: node --test tests/discovery-files.test.mjs
// Kebijakan pemilik (2026-12-07): mesin pencari + AI penjawab DIIZINKAN,
// crawler pelatihan AI DIBLOKIR. lastmod sitemap = tanggal commit git terakhir
// berkas pendefinisi halaman (bukan tanggal build untuk semua URL).
// Tes ini menjalankan generator sungguhan lalu memvalidasi artefak di public/.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ALLOW_AGENTS, DISALLOW_AGENTS, buildRobotsTxt, buildLlmsTxt,
} from '../scripts/generate-sitemap.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = readFileSync(join(root, 'src/lib/site.ts'), 'utf8')
  .match(/export const SITE = '([^']+)'/)?.[1];
const buildDate = new Date().toISOString().slice(0, 10);

const toolsDir = join(root, 'src/content/tools');
const slugs = readdirSync(toolsDir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort();
const registry = slugs.map((slug) => ({ slug, ...JSON.parse(readFileSync(join(toolsDir, `${slug}.json`), 'utf8')) }));
const categories = [...new Set(registry.map((t) => t.category))];
// i18n bertahap: overlay EN menentukan URL Inggris di sitemap.
const enSlugs = readdirSync(join(root, 'src/content/tools-en')).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''));
const enCats = [...new Set(registry.filter((t) => enSlugs.includes(t.slug)).map((t) => t.category))];
// Halaman info EN diturunkan dari INFO_PAIRS (lib/i18n.ts), bukan angka tetap.
const enInfo = (readFileSync(join(root, 'src/lib/i18n.ts'), 'utf8')
  .match(/INFO_PAIRS[^}]*\{([^}]*)\}/)?.[1].match(/'\/[^']+':/g) ?? []).length;

before(() => {
  execFileSync('node', ['scripts/generate-sitemap.mjs'], { cwd: root, stdio: 'pipe' });
});

// Parser robots.txt minimal (RFC 9309): grup = 1+ baris User-agent diikuti rules.
function parseRobots(txt) {
  const groups = [];
  let cur = null;
  for (const raw of txt.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const ua = line.match(/^User-agent:\s*(.+)$/i);
    if (ua) {
      if (!cur || cur.rules.length) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(ua[1].trim());
      continue;
    }
    const rule = line.match(/^(Allow|Disallow):\s*(\S*)$/i);
    if (rule && cur) cur.rules.push([rule[1].toLowerCase(), rule[2]]);
  }
  return groups;
}
const policyOf = (groups, ua) => {
  const g = groups.find((x) => x.agents.includes(ua));
  if (!g) return 'unspecified';
  if (g.rules.some(([k, v]) => k === 'disallow' && v === '/')) return 'blocked';
  if (g.rules.some(([k, v]) => k === 'allow' && v === '/')) return 'allowed';
  return 'unspecified';
};

// ---------- Daftar agen ----------

test('daftar agen: tidak ada nama yang muncul di dua kebijakan', () => {
  const overlap = ALLOW_AGENTS.filter((a) => DISALLOW_AGENTS.includes(a));
  assert.deepEqual(overlap, []);
});

test('daftar agen pelatihan yang wajib diblokir hadir semua', () => {
  for (const ua of ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended',
    'Meta-ExternalAgent', 'Bytespider', 'Amazonbot', 'cohere-ai', 'Diffbot', 'ImagesiftBot', 'Omgilibot']) {
    assert.ok(DISALLOW_AGENTS.includes(ua), `${ua} hilang dari daftar blokir`);
  }
});

test('daftar agen pencari/penjawab yang wajib diizinkan hadir semua', () => {
  for (const ua of ['Googlebot', 'Bingbot', 'DuckDuckBot', 'Applebot',
    'OAI-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Claude-SearchBot', 'Claude-User']) {
    assert.ok(ALLOW_AGENTS.includes(ua), `${ua} hilang dari daftar izinkan`);
  }
});

// ---------- robots.txt ----------

test('robots.txt: pelatihan diblokir, pencari + AI penjawab diizinkan, tanpa agen ganda', () => {
  const txt = readFileSync(join(root, 'public/robots.txt'), 'utf8');
  const groups = parseRobots(txt);
  for (const ua of DISALLOW_AGENTS) assert.equal(policyOf(groups, ua), 'blocked', `${ua} harus blocked`);
  for (const ua of ALLOW_AGENTS) assert.equal(policyOf(groups, ua), 'allowed', `${ua} harus allowed`);
  assert.equal(policyOf(groups, '*'), 'allowed', 'grup default harus allowed');
  const seen = groups.flatMap((g) => g.agents);
  assert.equal(new Set(seen).size, seen.length, 'satu agen tidak boleh muncul di dua grup');
  assert.ok(txt.includes(`Sitemap: ${site}/sitemap.xml`), 'baris Sitemap harus menunjuk domain kanonis');
});

test('buildRobotsTxt memakai domain dari argumen (satu sumber: SITE)', () => {
  const txt = buildRobotsTxt('https://contoh.invalid');
  assert.ok(txt.includes('Sitemap: https://contoh.invalid/sitemap.xml'));
});

// ---------- sitemap.xml ----------

function sitemapEntries() {
  const xml = readFileSync(join(root, 'public/sitemap.xml'), 'utf8');
  return [...xml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<xhtml:link[^>]*\/>)*<lastmod>([^<]+)<\/lastmod>/g)]
    .map((m) => ({ loc: m[1], lastmod: m[2] }));
}
const gitDate = (rel) => execFileSync('git', ['log', '-1', '--format=%cs', '--', rel], { cwd: root, encoding: 'utf8' }).trim();

test('sitemap: jumlah URL = ID (beranda+mega+kategori+tool+7 info) + EN (beranda+mega+kategori EN+tool EN+info EN)', () => {
  assert.equal(sitemapEntries().length,
    1 + 1 + categories.length + slugs.length + 7
    + 1 + 1 + enCats.length + enSlugs.length + enInfo);
  assert.ok(sitemapEntries().some((e) => e.loc === `${site}/tools/`), 'mega-indeks /tools/ harus ada di sitemap');
});

test('sitemap: lastmod tool = tanggal commit git berkas JSON-nya (3 sampel lintas era)', () => {
  const entries = new Map(sitemapEntries().map((e) => [e.loc, e.lastmod]));
  for (const slug of ['merge-pdf', 'image-compressor', 'qr-code-generator']) {
    assert.equal(
      entries.get(`${site}/tools/${slug}/`),
      gitDate(`src/content/tools/${slug}.json`),
      `lastmod ${slug} harus sama dengan git`,
    );
  }
});

test('sitemap: tool lama TIDAK memakai tanggal build (lastmod jujur per halaman)', () => {
  const entries = new Map(sitemapEntries().map((e) => [e.loc, e.lastmod]));
  // acak-nama tidak disentuh gelombang 3: lastmod-nya tanggal commit
  // registry-nya sendiri, bukan tanggal build hari ini.
  assert.equal(entries.get(`${site}/tools/acak-nama/`), gitDate('src/content/tools/acak-nama.json'));
  // Bila registry-nya memang disentuh hari ini (mis. metadata baru),
  // lastmod = hari ini itu jujur; yang dilarang adalah tanggal build
  // menggantikan tanggal git.
  if (gitDate('src/content/tools/acak-nama.json') !== buildDate) {
    assert.notEqual(entries.get(`${site}/tools/acak-nama/`), buildDate);
  }
});

test('sitemap: lastmod beranda = commit terakhir index.astro ATAU JSON tool mana pun', () => {
  // Beranda menampilkan katalog penuh: tool baru mengubah beranda walau
  // index.astro tidak disentuh (cuplikan basi 2026-12-16). lastmod =
  // yang terbaru di antara keduanya, tidak pernah lebih tua dari itu.
  const entries = new Map(sitemapEntries().map((e) => [e.loc, e.lastmod]));
  const home = entries.get(`${site}/`);
  assert.ok(home >= gitDate('src/pages/index.astro'), `beranda ${home} < index.astro`);
  const newestTool = [...entries.entries()]
    .filter(([loc]) => loc.includes('/tools/') && !loc.includes('/en/')).map(([, d]) => d).sort().at(-1);
  assert.ok(home >= newestTool, `beranda ${home} < tool terbaru ${newestTool}`);
});

// ---------- llms.txt ----------

test('llms.txt: format llmstxt.org + semua tool tepat sekali, tergrup per kategori', () => {
  const txt = readFileSync(join(root, 'public/llms.txt'), 'utf8');
  const lines = txt.split('\n');
  assert.equal(lines[0], '# free-toolkits', 'baris pertama harus H1 brand');
  assert.ok(lines.some((l) => l.startsWith('> ')), 'harus ada blockquote ringkasan');
  const sections = lines.filter((l) => l.startsWith('## ')).map((l) => l.slice(3));
  for (const c of categories) assert.ok(sections.includes(c), `seksi kategori "${c}" hilang`);
  const links = [...txt.matchAll(/^- \[(.+)\]\((https:\/\/[^\s)]+)\): (.+)$/gm)]
    .map((m) => ({ title: m[1], url: m[2] }));
  const toolLinks = links.filter((l) => /\/tools\/[^/]+\/$/.test(l.url));
  assert.equal(toolLinks.length, slugs.length, 'jumlah tautan tool harus = jumlah registry');
  assert.equal(new Set(toolLinks.map((l) => l.url)).size, slugs.length, 'setiap tool tepat satu kali');
  for (const slug of slugs) {
    assert.ok(toolLinks.some((l) => l.url === `${site}/tools/${slug}/`), `${slug} hilang dari llms.txt`);
  }
});

test('buildLlmsTxt: struktur fixture kecil sesuai format (H1, blockquote, H2, daftar tautan)', () => {
  const txt = buildLlmsTxt('https://contoh.invalid', [
    { name: 'Kategori A', tools: [{ slug: 'tool-satu', title: 'Tool Satu', description: 'Deskripsi\n  satu baris.' }] },
  ]);
  const lines = txt.split('\n');
  assert.equal(lines[0], '# free-toolkits');
  assert.ok(txt.includes('- [Tool Satu](https://contoh.invalid/tools/tool-satu/): Deskripsi satu baris.'));
});

test('llms-full.txt: deskripsi penuh semua tool tepat sekali; llms.txt ringkas menunjuk ke sana', () => {
  const full = readFileSync(join(root, 'public/llms-full.txt'), 'utf8');
  const short = readFileSync(join(root, 'public/llms.txt'), 'utf8');
  const toolLinks = [...full.matchAll(/^- \[(.+)\]\((https:\/\/[^\s)]+)\): (.+)$/gm)]
    .filter((m) => /\/tools\/[^/]+\/$/.test(m[2]));
  assert.equal(toolLinks.length, slugs.length, 'llms-full harus memuat semua tool');
  assert.equal(new Set(toolLinks.map((m) => m[2])).size, slugs.length, 'setiap tool tepat sekali di llms-full');
  // Deskripsi penuh registry benar-benar hadir (sampel tool berdeskripsi panjang).
  const longTool = registry.reduce((a, b) => (b.description.length > a.description.length ? b : a));
  assert.ok(full.includes(longTool.description.replace(/\s+/g, ' ').trim()),
    'deskripsi penuh tool terpanjang harus utuh di llms-full');
  assert.ok(full.length > short.length, 'llms-full harus lebih panjang dari llms ringkas');
  assert.ok(short.includes(`${site}/llms-full.txt`), 'llms.txt harus menunjuk llms-full.txt');
  // Angka total di kedua berkas diturunkan dari registry, bukan tanam.
  assert.ok(short.includes(`${slugs.length} alat`), 'total di llms.txt harus = registry');
  assert.ok(full.includes(`${slugs.length} alat`), 'total di llms-full.txt harus = registry');
});

// ---------- llms.txt Inggris (public/en/) ----------

const enOverlays = new Map(enSlugs.map((slug) => [slug,
  JSON.parse(readFileSync(join(root, `src/content/tools-en/${slug}.json`), 'utf8'))]));
const catEnName = Object.fromEntries(
  [...readFileSync(join(root, 'src/lib/i18n.ts'), 'utf8')
    .matchAll(/'([^']+)': \{ name: '([^']+)', slug: '([^']+)' \}/g)]
    .map((m) => [m[1], m[2]]),
);

test('en/llms.txt + en/llms-full.txt: tiap tool EN tepat sekali, kategori EN, tanpa link /tools/ polos', () => {
  for (const berkas of ['public/en/llms.txt', 'public/en/llms-full.txt']) {
    const txt = readFileSync(join(root, berkas), 'utf8');
    const lines = txt.split('\n');
    assert.equal(lines[0], '# free-toolkits', `${berkas}: baris pertama harus H1 brand`);
    assert.ok(lines.some((l) => l.startsWith('> ')), `${berkas}: harus ada blockquote ringkasan`);
    const sections = lines.filter((l) => l.startsWith('## ')).map((l) => l.slice(3));
    for (const c of enCats) {
      assert.ok(sections.includes(catEnName[c]), `${berkas}: seksi kategori EN "${catEnName[c]}" hilang`);
      assert.ok(!sections.includes(c), `${berkas}: seksi kategori ID "${c}" tidak boleh ikut`);
    }
    const links = [...txt.matchAll(/^- \[(.+)\]\((https:\/\/[^\s)]+)\): (.+)$/gm)]
      .map((m) => ({ title: m[1], url: m[2] }));
    const toolLinks = links.filter((l) => /\/en\/tools\/[^/]+\/$/.test(l.url));
    assert.equal(toolLinks.length, enSlugs.length, `${berkas}: jumlah tautan tool EN harus = jumlah overlay`);
    assert.equal(new Set(toolLinks.map((l) => l.url)).size, enSlugs.length, `${berkas}: setiap tool EN tepat satu kali`);
    for (const slug of enSlugs) {
      const link = toolLinks.find((l) => l.url === `${site}/en/tools/${slug}/`);
      assert.ok(link, `${slug} hilang dari ${berkas}`);
      assert.equal(link.title, enOverlays.get(slug).title, `${berkas}: judul ${slug} harus dari overlay EN`);
    }
    // Nol tautan /tools/ polos (Indonesia): semua /tools/ harus berawalan /en.
    assert.ok(!txt.replaceAll('/en/tools/', '').includes('/tools/'),
      `${berkas}: tidak boleh ada link /tools/ polos`);
    assert.ok(txt.includes(`${enSlugs.length} tools`), `${berkas}: total dinamis harus = jumlah overlay`);
    // Optional EN menunjuk halaman EN + cross-link ke llms Indonesia.
    for (const path of ['/en/tools/', '/en/about/', '/en/contact/', '/en/faq/', '/en/privacy/',
      '/en/privacy-center/', '/en/terms/', '/en/benchmark/', '/sitemap.xml', '/llms.txt']) {
      assert.ok(txt.includes(`${site}${path}`), `${berkas}: Optional harus memuat ${path}`);
    }
  }
  const full = readFileSync(join(root, 'public/en/llms-full.txt'), 'utf8');
  const short = readFileSync(join(root, 'public/en/llms.txt'), 'utf8');
  assert.ok(full.length > short.length, 'en/llms-full harus lebih panjang dari en/llms ringkas');
  assert.ok(short.includes(`${site}/en/llms-full.txt`), 'en/llms.txt harus menunjuk en/llms-full.txt');
  const longEn = [...enOverlays.values()].reduce((a, b) => (b.description.length > a.description.length ? b : a));
  assert.ok(full.includes(longEn.description.replace(/\s+/g, ' ').trim()),
    'deskripsi EN penuh terpanjang harus utuh di en/llms-full');
  // Cross-link dua arah: llms Indonesia menunjuk versi Inggris.
  for (const berkas of ['public/llms.txt', 'public/llms-full.txt']) {
    assert.ok(readFileSync(join(root, berkas), 'utf8').includes(`${site}/en/llms.txt`),
      `${berkas}: Optional harus menunjuk /en/llms.txt`);
  }
});

test('buildLlmsTxt en: fixture kecil memakai URL /en/tools/ + Optional EN', () => {
  const txt = buildLlmsTxt('https://contoh.invalid', [
    { name: 'Category A', tools: [{ slug: 'tool-one', title: 'Tool One', description: 'One\n  line description.' }] },
  ], { en: true });
  assert.ok(txt.includes('- [Tool One](https://contoh.invalid/en/tools/tool-one/): One line description.'));
  assert.ok(txt.includes('https://contoh.invalid/en/llms-full.txt'));
  assert.ok(txt.includes('https://contoh.invalid/llms.txt'));
  assert.ok(!txt.replaceAll('/en/tools/', '').includes('/tools/'));
});

test('sitemap: prioritas bertingkat — hero registry 0.9, tool biasa 0.7', () => {
  const xml = readFileSync(join(root, 'public/sitemap.xml'), 'utf8');
  const prio = new Map([...xml.matchAll(/<url><loc>([^<]+)<\/loc>(?:<xhtml:link[^>]*\/>)*<lastmod>[^<]+<\/lastmod><changefreq>[^<]+<\/changefreq><priority>([^<]+)<\/priority><\/url>/g)]
    .map((m) => [m[1], m[2]]));
  const heroes = registry.filter((t) => t.hero);
  assert.ok(heroes.length >= 9, 'daftar hero tidak boleh kosong/menyusut diam-diam');
  for (const t of registry) {
    assert.equal(prio.get(`${site}/tools/${t.slug}/`), t.hero ? '0.9' : '0.7',
      `prioritas ${t.slug} harus mengikuti flag hero`);
  }
  assert.equal(prio.get(`${site}/`), '1.0', 'beranda tetap 1.0');
});
