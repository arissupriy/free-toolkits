// Generator sitemap.xml + robots.txt + llms.txt — dijalankan saat build,
// SEBELUM astro build (agar berkas di public/ ikut tersalin ke dist).
// URL berasal dari SATU sumber kebenaran: SITE di src/lib/site.ts.
// Daftar halaman diturunkan dari registry tool (src/content/tools/*.json):
// beranda + 1 halaman per kategori + 1 halaman per tool. 404 dikecualikan.
// lastmod sitemap = tanggal commit git terakhir berkas pendefinisi halaman
// (tool: JSON-nya; kategori: commit terakhir di antara templat kategori,
// intro kategori, dan JSON anggotanya; beranda: commit terakhir di antara
// index.astro dan SELURUH JSON tool — beranda menampilkan katalog penuh,
// jadi tool baru mengubah beranda walau index.astro tidak disentuh;
// lastmod basi membuat Google lambat mengindeks ulang cuplikan).
// Bila git tidak tersedia
// atau berkas belum ter-commit, URL itu saja yang jatuh ke tanggal build.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Agen yang DIIZINKAN (Allow: /): mesin pencari umum + crawler pencarian dan
// jawaban AI. Nama = token robots.txt resmi dari dokumentasi vendor masing-
// masing (Google, Microsoft, DuckDuckGo, Apple, OpenAI, Perplexity, Anthropic).
export const ALLOW_AGENTS = [
  'Googlebot', 'Bingbot', 'DuckDuckBot', 'Applebot',
  'OAI-SearchBot', 'ChatGPT-User',
  'PerplexityBot', 'Perplexity-User',
  'Claude-SearchBot', 'Claude-User',
];

// Agen yang DIBLOKIR (Disallow: /): crawler pengumpul data pelatihan AI.
// Token resmi vendor (OpenAI GPTBot, Anthropic ClaudeBot, Google-Extended,
// Applebot-Extended, Meta-ExternalAgent) dan crawler pelatihan terdokumentasi
// (CCBot/Common Crawl, Bytespider/ByteDance, Amazonbot, cohere-ai, Diffbot,
// ImagesiftBot, Omgilibot/Webz.io). Satu agen hanya boleh di SATU daftar.
export const DISALLOW_AGENTS = [
  'GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended',
  'Meta-ExternalAgent', 'Bytespider', 'Amazonbot', 'cohere-ai', 'Diffbot',
  'ImagesiftBot', 'Omgilibot',
];

export function buildRobotsTxt(site) {
  const group = (agents, rule) => [...agents.map((a) => `User-agent: ${a}`), rule].join('\n');
  return [
    '# free-toolkits — kebijakan crawler (dibangkitkan saat build; jangan edit manual).',
    '# Mesin pencari & AI penjawab: diizinkan. Crawler pelatihan AI: diblokir.',
    group(ALLOW_AGENTS, 'Allow: /'),
    '',
    group(DISALLOW_AGENTS, 'Disallow: /'),
    '',
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${site}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(site, pages) {
  const esc = (s) => s.replace(/&/g, '&amp;');
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];
  for (const p of pages) {
    // Pasangan hreflang (i18n bertahap): alternate id/en/x-default hanya
    // untuk halaman yang benar-benar punya pasangan.
    const alt = p.alt
      ? `<xhtml:link rel="alternate" hreflang="id" href="${esc(site + p.alt.id)}"/><xhtml:link rel="alternate" hreflang="en" href="${esc(site + p.alt.en)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${esc(site + p.alt.id)}"/>`
      : '';
    lines.push(`  <url><loc>${esc(site + p.path)}</loc>${alt}<lastmod>${p.lastmod}</lastmod><changefreq>${p.changefreq}</changefreq><priority>${p.priority}</priority></url>`);
  }
  lines.push('</urlset>', '');
  return lines.join('\n');
}

// Format llmstxt.org: H1, blockquote ringkasan, paragraf pengantar, lalu satu
// seksi H2 per kategori berisi daftar tautan "- [Judul](url): deskripsi",
// ditutup seksi "Optional" untuk sumber sekunder. llms.txt = versi ringkas
// (kalimat pertama deskripsi) yang menunjuk llms-full.txt; llms-full.txt =
// deskripsi penuh registry. Keduanya dibangkitkan dari registry yang sama
// dengan sitemap, jadi tidak pernah basi terhadap katalog.
// en=true: versi Inggris dari overlay tools-en (judul+deskripsi EN,
// nama kategori EN) dengan URL /en/tools/<slug>/; Optional menunjuk
// halaman EN dan cross-link ke llms Indonesia (dan sebaliknya).
export function buildLlmsTxt(site, cats, { full = false, en = false } = {}) {
  const oneLine = (s) => s.replace(/\s+/g, ' ').trim();
  const shortDesc = (s) => {
    const t = oneLine(s);
    const first = t.split(/(?<=[.!?])\s+/)[0] ?? t;
    return first.length > 200 ? `${first.slice(0, 197).trimEnd()}…` : first;
  };
  const total = cats.reduce((n, c) => n + c.tools.length, 0);
  const lines = [
    '# free-toolkits',
    '',
    en
      ? `> A collection of ${total} free web tools that run client-side in your browser — no uploads and no account. All processing happens on your device, so files and text never leave it.`
      : `> Kumpulan ${total} alat web gratis yang berjalan client-side di browser — tanpa unggah dan tanpa akun. Semua pemrosesan terjadi di perangkat pengguna, jadi file dan teks tidak pernah meninggalkan perangkat.`,
    '',
    en
      ? (full
        ? `Full version: the complete description of every tool, generated from the same registry as the sitemap, so this list always matches the site catalog. The short version is at [llms.txt](${site}/en/llms.txt).`
        : `Each link below opens the tool's page, with a short description from the same registry as the sitemap. Full descriptions of all ${total} tools are in [llms-full.txt](${site}/en/llms-full.txt).`)
      : (full
        ? 'Versi lengkap: deskripsi penuh setiap alat dari registry yang sama dengan sitemap, sehingga daftar ini selalu sinkron dengan katalog situs. Versi ringkasnya ada di llms.txt.'
        : `Setiap tautan di bawah membuka halaman alat yang bersangkutan, dengan deskripsi ringkas dari registry yang sama dengan sitemap. Deskripsi penuh semua ${total} alat ada di [llms-full.txt](${site}/llms-full.txt).`),
    '',
  ];
  for (const c of cats) {
    lines.push(`## ${c.name}`, '');
    for (const t of c.tools) {
      lines.push(`- [${t.title}](${site}${en ? '/en' : ''}/tools/${t.slug}/): ${full ? oneLine(t.description) : shortDesc(t.description)}`);
    }
    lines.push('');
  }
  lines.push(
    '## Optional',
    '',
    ...(en ? [
      ...(full ? [] : [`- [llms-full.txt](${site}/en/llms-full.txt): Full descriptions of all ${total} tools in one file.`]),
      `- [All Tools](${site}/en/tools/): HTML mega-index of all ${total} tools grouped by category.`,
      `- [Sitemap](${site}/sitemap.xml): Complete site map in XML format for search engines.`,
      `- [About](${site}/en/about/): About free-toolkits and its maker, Aris Supriyanto.`,
      `- [Contact](${site}/en/contact/): The maker's contact channels (GitHub, LinkedIn, X).`,
      `- [FAQ](${site}/en/faq/): Frequently asked questions.`,
      `- [Privacy Policy](${site}/en/privacy/): Zero-upload, no account, no trackers.`,
      `- [Privacy Center](${site}/en/privacy-center/): Dashboard of local data on your device, delete everything, offline status, browser capabilities.`,
      `- [Terms of Use](${site}/en/terms/): Terms for using free-toolkits.`,
      `- [Benchmark](${site}/en/benchmark/): Measured core-operation speeds, dated and per-device, open methodology.`,
      `- [Agent tool catalog](${site}/en/agent-tools.json): Machine-readable agent schemas generated from the registry; executable tools run via WebMCP in the visitor browser, catalog-only entries are not callable yet.`,
      `- [Versi Indonesia (llms.txt)](${site}/llms.txt): Katalog yang sama dalam Bahasa Indonesia.`,
    ] : [
      ...(full ? [] : [`- [llms-full.txt](${site}/llms-full.txt): Deskripsi penuh semua ${total} alat dalam satu berkas.`]),
      `- [Semua Tool](${site}/tools/): Mega-indeks HTML semua ${total} alat tergrup per kategori.`,
      `- [Sitemap](${site}/sitemap.xml): Peta situs lengkap format XML untuk mesin pencari.`,
      `- [Tentang](${site}/tentang/): Tentang free-toolkits dan pembuatnya, Aris Supriyanto.`,
      `- [Kontak](${site}/kontak/): Kanal kontak pembuat (GitHub, LinkedIn, X).`,
      `- [FAQ](${site}/faq/): Pertanyaan yang sering diajukan.`,
      `- [Kebijakan Privasi](${site}/privasi/): Zero-upload, tanpa akun, tanpa pelacak.`,
      `- [Pusat Privasi](${site}/pusat-privasi/): Dasbor data lokal di perangkat pengguna, hapus semua, status offline, kemampuan browser.`,
      `- [Syarat Penggunaan](${site}/syarat/): Syarat memakai free-toolkits.`,
      `- [Benchmark](${site}/benchmark/): Hasil ukur kecepatan operasi inti, bertanggal dan ber-perangkat, metodologi terbuka.`,
      `- [Katalog skema agent](${site}/agent-tools.json): Skema agent terbaca mesin dari registry; tool executable berjalan lewat WebMCP di browser pengunjung, entri katalog-saja belum bisa dipanggil.`,
      `- [English version (llms.txt)](${site}/en/llms.txt): The same catalog in English.`,
    ]),
    '',
  );
  return lines.join('\n');
}

// Satu lintasan `git log --name-only` untuk semua berkas yang dipetakan:
// kemunculan pertama sebuah berkas = commit terakhirnya. Kegagalan git
// (repo absen, dll.) tidak menggagalkan build — peta kosong, semua URL
// memakai fallback tanggal build, dan peringatan dicetak.
function gitFileDates(root) {
  const map = new Map();
  try {
    const out = execFileSync(
      'git',
      ['log', '--format=@@@%cs', '--name-only', '--', 'src/content/tools', 'src/content/tools-en', 'src/content/info-en', 'src/pages'],
      { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    let date = null;
    for (const line of out.split('\n')) {
      if (line.startsWith('@@@')) date = line.slice(3).trim();
      else if (line && date && !map.has(line)) map.set(line, date);
    }
  } catch {
    console.warn('generate-sitemap: git tidak tersedia — lastmod memakai tanggal build untuk semua URL.');
  }
  return map;
}

// WAJIB sinkron dengan CATEGORY_SLUG_OVERRIDES + categorySlug()
// di src/lib/categories.ts (URL kategori direncanakan spec).
const CATEGORY_SLUG_OVERRIDES = {
  'Acak, Permainan & Kreator Sosial': 'acak-permainan-kreator',
};

function categorySlug(name) {
  return CATEGORY_SLUG_OVERRIDES[name] ?? name
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function main() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const siteTs = readFileSync(join(root, 'src/lib/site.ts'), 'utf8');
  const site = siteTs.match(/export const SITE = '([^']+)'/)?.[1];
  if (!site) throw new Error('SITE tidak ditemukan di src/lib/site.ts');

  const toolsDir = join(root, 'src/content/tools');
  const slugs = readdirSync(toolsDir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')).sort();
  const tools = slugs.map((slug) => ({ slug, ...JSON.parse(readFileSync(join(toolsDir, `${slug}.json`), 'utf8')) }));

  const buildDate = new Date().toISOString().slice(0, 10);
  const dates = gitFileDates(root);
  const fileDate = (rel) => dates.get(rel) ?? buildDate;

  const byCat = new Map();
  for (const t of tools) {
    if (!byCat.has(t.category)) byCat.set(t.category, []);
    byCat.get(t.category).push(t);
  }
  const cats = [...byCat.entries()]
    .map(([name, items]) => ({ name, slug: categorySlug(name), tools: items }))
    .sort((a, b) => (a.slug < b.slug ? -1 : 1));
  const catDate = (c) => [
    fileDate('src/pages/kategori/[slug].astro'),
    fileDate('src/lib/categories.ts'),
    ...c.tools.map((t) => fileDate(`src/content/tools/${t.slug}.json`)),
  ].sort().at(-1);

  // i18n bertahap: overlay EN + peta kategori EN dari lib/i18n.ts.
  const enDir = join(root, 'src/content/tools-en');
  let enSlugs = [];
  try { enSlugs = readdirSync(enDir).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, '')); } catch { /* belum ada */ }
  const enSet = new Set(enSlugs);
  const i18nTs = readFileSync(join(root, 'src/lib/i18n.ts'), 'utf8');
  const catEn = {};
  const catEnName = {};
  for (const m of i18nTs.matchAll(/'([^']+)': \{ name: '([^']+)', slug: '([^']+)' \}/g)) {
    catEnName[m[1]] = m[2];
    catEn[m[1]] = m[3];
  }
  const enCats = cats.filter((c) => c.tools.some((t) => enSet.has(t.slug)));
  const enDate = (slug) => fileDate(`src/content/tools-en/${slug}.json`);
  // Pasangan halaman info ID<->EN (WAJIB sinkron INFO_PAIRS lib/i18n.ts).
  // Halaman trust EN dari markdown info-en; pusat-privasi/benchmark EN
  // adalah halaman Astro dwibahasa (Part 2) — lastmod dari berkasnya.
  const infoPairs = [['tentang','about'],['kontak','contact'],['faq','faq'],['privasi','privacy'],['syarat','terms'],['pusat-privasi','privacy-center'],['benchmark','benchmark']];
  const infoEnDate = (en) => fileDate(
    ['privacy-center', 'benchmark'].includes(en)
      ? `src/pages/en/${en}.astro`
      : `src/content/info-en/${en}.md`,
  );

  const pages = [
    { path: '/tools/', lastmod: [fileDate('src/pages/tools/index.astro'), ...cats.map(catDate), ...tools.map((t) => fileDate(`src/content/tools/${t.slug}.json`)), ...enSlugs.map(enDate)].sort().at(-1), changefreq: 'daily', priority: '0.9', alt: { id: '/tools/', en: '/en/tools/' } },
    { path: '/', lastmod: [fileDate('src/pages/index.astro'), ...cats.map(catDate), ...tools.map((t) => fileDate(`src/content/tools/${t.slug}.json`)), ...enSlugs.map(enDate)].sort().at(-1), changefreq: 'daily', priority: '1.0', alt: { id: '/', en: '/en/' } },
    { path: '/en/', lastmod: [fileDate('src/pages/en/index.astro'), ...enSlugs.map(enDate)].sort().at(-1), changefreq: 'daily', priority: '1.0', alt: { id: '/', en: '/en/' } },
    { path: '/en/tools/', lastmod: [fileDate('src/pages/en/tools/index.astro'), ...enSlugs.map(enDate)].sort().at(-1), changefreq: 'daily', priority: '0.9', alt: { id: '/tools/', en: '/en/tools/' } },
    ...cats.map((c) => ({ path: `/kategori/${c.slug}/`, lastmod: catDate(c), changefreq: 'weekly', priority: '0.8',
      ...(enCats.includes(c) ? { alt: { id: `/kategori/${c.slug}/`, en: `/en/categories/${catEn[c.name]}/` } } : {}) })),
    ...enCats.map((c) => ({ path: `/en/categories/${catEn[c.name]}/`, lastmod: [fileDate('src/pages/en/categories/[slug].astro'), ...c.tools.filter((t) => enSet.has(t.slug)).map((t) => enDate(t.slug))].sort().at(-1), changefreq: 'weekly', priority: '0.8', alt: { id: `/kategori/${c.slug}/`, en: `/en/categories/${catEn[c.name]}/` } })),
    // Prioritas bertingkat: tool unggulan (flag hero di registry) 0.9,
    // tool biasa 0.7 — satu daftar kurasi, diturunkan dari registry.
    ...tools.map((t) => ({ path: `/tools/${t.slug}/`, lastmod: fileDate(`src/content/tools/${t.slug}.json`), changefreq: 'weekly', priority: t.hero ? '0.9' : '0.7',
      ...(enSet.has(t.slug) ? { alt: { id: `/tools/${t.slug}/`, en: `/en/tools/${t.slug}/` } } : {}) })),
    ...tools.filter((t) => enSet.has(t.slug)).map((t) => ({ path: `/en/tools/${t.slug}/`, lastmod: enDate(t.slug), changefreq: 'weekly', priority: t.hero ? '0.9' : '0.7', alt: { id: `/tools/${t.slug}/`, en: `/en/tools/${t.slug}/` } })),
    ...['tentang', 'kontak', 'faq', 'privasi', 'pusat-privasi', 'syarat', 'benchmark'].map((slug) => {
      const pair = infoPairs.find(([id]) => id === slug);
      return {
        path: `/${slug}/`,
        lastmod: fileDate(`src/pages/${slug}/index.astro`),
        changefreq: 'monthly',
        priority: '0.5',
        ...(pair ? { alt: { id: `/${slug}/`, en: `/en/${pair[1]}/` } } : {}),
      };
    }),
    ...infoPairs.map(([id, en]) => ({
      path: `/en/${en}/`,
      lastmod: infoEnDate(en),
      changefreq: 'monthly',
      priority: '0.5',
      alt: { id: `/${id}/`, en: `/en/${en}/` },
    })),
  ];

  // llms Inggris: hanya tool ber-overlay EN, judul+deskripsi dari
  // overlay, nama kategori EN dari CATEGORY_EN — hitungan dinamis.
  const enLlmsCats = enCats.map((c) => ({
    name: catEnName[c.name] ?? c.name,
    tools: c.tools.filter((t) => enSet.has(t.slug)).map((t) => {
      const overlay = JSON.parse(readFileSync(join(enDir, `${t.slug}.json`), 'utf8'));
      return { slug: t.slug, title: overlay.title, description: overlay.description };
    }),
  }));

  writeFileSync(join(root, 'public/sitemap.xml'), buildSitemapXml(site, pages));
  writeFileSync(join(root, 'public/robots.txt'), buildRobotsTxt(site));
  writeFileSync(join(root, 'public/llms.txt'), buildLlmsTxt(site, cats));
  writeFileSync(join(root, 'public/llms-full.txt'), buildLlmsTxt(site, cats, { full: true }));
  mkdirSync(join(root, 'public/en'), { recursive: true });
  writeFileSync(join(root, 'public/en/llms.txt'), buildLlmsTxt(site, enLlmsCats, { en: true }));
  writeFileSync(join(root, 'public/en/llms-full.txt'), buildLlmsTxt(site, enLlmsCats, { en: true, full: true }));

  console.log(`sitemap.xml: 1 beranda + 1 mega-indeks + ${cats.length} kategori + ${tools.length} tool + 7 halaman informasi + EN (${enSlugs.length} tool, ${enCats.length} kategori, beranda/mega-indeks/${infoPairs.length} info); robots.txt + llms.txt + llms-full.txt + en/llms.txt + en/llms-full.txt dibangkitkan dari ${site}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
