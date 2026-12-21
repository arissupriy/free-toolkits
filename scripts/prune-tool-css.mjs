// Gelombang 2 (audit kualitas 2026-12-16): pangkas tautan CSS per halaman tool.
//
// Latar: src/pages/tools/[slug].astro mengimpor komponen tool secara dinamis
// (import.meta.glob) agar scoped CSS terpisah per komponen, TETAPI Astro tetap
// melampirkan <link> CSS SEMUA komponen glob ke setiap halaman tool. Skrip ini
// berjalan sesudah `astro build` dan membuang tautan CSS yang komponennya tidak
// dirender di halaman itu. Yang dipertahankan per halaman:
//   - CSS komponen tool halaman itu + subkomponen .astro yang diimpornya
//     (graf impor transitif dari berkas sumber),
//   - CSS chrome bersama (graf impor ToolLayout),
//   - berkas CSS yang namanya bukan nama komponen mana pun (bundle global),
//     kecuali xterm.css: sejak gelombang 2 ia dimuat dinamis bersama
//     xterm.js saat tab Terminal dibuka, jadi tautan statisnya dibuang.
// Gagal keras bila slug/komponen tidak dikenal — jangan diam-diam membuang
// CSS yang dibutuhkan.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SRC = join(ROOT, 'src');

// --- Peta komponen dari [slug].astro (sumber kebenaran yang sama) ---
const slugPage = readFileSync(join(SRC, 'pages/tools/[slug].astro'), 'utf8');
const componentFiles = {};
for (const m of slugPage.matchAll(/'([^']+)': '([\w]+\.astro)'/g)) componentFiles[m[1]] = m[2];
if (Object.keys(componentFiles).length < 100) {
  console.error('prune-tool-css: COMPONENT_FILES tidak terbaca dari [slug].astro');
  process.exit(1);
}

// --- Graf impor .astro ---
const graphCache = new Map();
function componentGraph(file) {
  // Mengembalikan Set nama komponen (tanpa .astro) yang terjangkau dari file.
  if (graphCache.has(file)) return graphCache.get(file);
  const seen = new Set();
  const stack = [file];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f) || !existsSync(f)) continue;
    seen.add(f);
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/from\s+'([^']+\.astro)'/g)) {
      stack.push(resolve(dirname(f), m[1]));
    }
  }
  const names = new Set([...seen].map((f) => basename(f, '.astro')));
  graphCache.set(file, names);
  return names;
}

// Semua nama komponen yang ada (untuk membedakan bundle global).
const allComponentNames = new Set();
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) walk(join(dir, e.name));
    else if (e.name.endsWith('.astro')) allComponentNames.add(basename(e.name, '.astro'));
  }
})(join(SRC, 'components'));

const chromeNames = componentGraph(join(SRC, 'layouts/ToolLayout.astro'));

// --- Registry tool: slug -> berkas komponen yang dirender ---
const toolsDir = join(SRC, 'content/tools');
let prunedPages = 0;
let prunedLinks = 0;
for (const file of readdirSync(toolsDir).filter((f) => f.endsWith('.json'))) {
  const slug = basename(file, '.json');
  const data = JSON.parse(readFileSync(join(toolsDir, file), 'utf8'));
  const compFile = data.image ? 'GenericImageTool.astro'
    : data.pdf ? 'PdfTool.astro'
    : componentFiles[data.component];
  if (!compFile) {
    console.error(`prune-tool-css: komponen tidak dikenal untuk ${slug} (${data.component})`);
    process.exit(1);
  }
  const allowed = new Set([
    ...chromeNames,
    ...componentGraph(join(SRC, 'components/tools', compFile)),
  ]);
  // Halaman ID selalu ada; halaman EN ada bila overlay tools-en/<slug>.json ada.
  const pagePaths = [join(DIST, 'tools', slug, 'index.html')];
  if (existsSync(join(SRC, 'content/tools-en', `${slug}.json`))) {
    pagePaths.push(join(DIST, 'en/tools', slug, 'index.html'));
  }
  for (const pagePath of pagePaths) {
    if (!existsSync(pagePath)) {
      console.error(`prune-tool-css: halaman dist tidak ada: ${pagePath}`);
      process.exit(1);
    }
    const html = readFileSync(pagePath, 'utf8');
    const out = html.replace(/<link rel="stylesheet" href="\/_astro\/([^"]+)\.css">/g, (tag, name) => {
      const base = name.split('.')[0];
      const keep = allowed.has(base)
        || (!allComponentNames.has(base) && base !== 'xterm');
      if (!keep) prunedLinks += 1;
      return keep ? tag : '';
    });
    if (out !== html) { writeFileSync(pagePath, out); prunedPages += 1; }
  }
}
console.log(`prune-tool-css: ${prunedLinks} tautan CSS dipangkas dari ${prunedPages} halaman tool`);
