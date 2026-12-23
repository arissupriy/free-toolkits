// OG image per tool 1200x630 (perintah Aris 2026-12-24, mengubah D3
// audit unggahan menjadi perintah bangun). Dibangkitkan saat build dari
// registry ID + overlay EN: judul, kategori, gradien tool/kategori, dan
// glyph yang sama dengan kartu discovery — tidak ada teks tanam selain
// brand. Format WebP q85 terukur ~27KB/gambar (PNG ~88KB, JPG q85
// ~51KB pada probe yang sama): 776 gambar ±21MB dist, jauh di bawah
// batas Cloudflare 25MiB/berkas. Nama berkas ber-hash isi
// (slug.<hash8>.webp) agar cache immutable aman; manifest di
// src/generated/og-manifest.json dibaca ToolLayout. Cache render di
// .cache/og (gitignored) — build ulang tanpa perubahan judul = salin.
// sharp adalah dependensi transitif astro yang terpin di lockfile.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE_VERSION = 'og-v1-webp85';

// --- Sumber tunggal dari lib TS (parse, bukan duplikasi tabel) ---
function parseGradients(file, constName) {
  const src = readFileSync(join(root, file), 'utf8');
  const block = src.split(`export const ${constName}`)[1].split('\n};')[0];
  const out = {};
  for (const m of block.matchAll(/'([^']+)': \['(#[0-9a-fA-F]{6})', '(#[0-9a-fA-F]{6})'\]/g)) {
    out[m[1]] = [m[2], m[3]];
  }
  return out;
}
const categoryGradients = parseGradients('src/lib/categories.ts', 'CATEGORY_GRADIENTS');
const toolGradients = parseGradients('src/lib/categories.ts', 'TOOL_GRADIENTS');

const glyphsSrc = readFileSync(join(root, 'src/lib/glyphs.ts'), 'utf8');
const glyphs = {};
for (const m of glyphsSrc.matchAll(/'([a-z0-9-]+)': '([^']+)'/g)) glyphs[m[1]] = m[2];
const glyphFallback = glyphsSrc.match(/GLYPH_FALLBACK = '([^']+)'/)[1];

const i18nSrc = readFileSync(join(root, 'src/lib/i18n.ts'), 'utf8');
const categoryEn = {};
for (const m of i18nSrc.split('export const CATEGORY_EN')[1].split('\n};')[0]
  .matchAll(/'([^']+)': \{ name: '([^']+)', slug: '([^']+)' \}/g)) {
  categoryEn[m[1]] = m[2];
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrapTitle(title) {
  const size = title.length <= 34 ? 76 : title.length <= 48 ? 64 : 54;
  const maxChars = Math.floor(1056 / (size * 0.52));
  const lines = [];
  let line = '';
  for (const word of title.split(/\s+/)) {
    if (line && (line + ' ' + word).length > maxChars) { lines.push(line); line = word; }
    else line = line ? line + ' ' + word : word;
  }
  if (line) lines.push(line);
  return { size, lines: lines.slice(0, 3) };
}

function svgFor({ title, category, grad, glyph, locale }) {
  const { size, lines } = wrapTitle(title);
  const lineH = Math.round(size * 1.18);
  const startY = lines.length === 1 ? 372 : lines.length === 2 ? 330 : 292;
  const titleSvg = lines.map((l, i) =>
    `<text x="72" y="${startY + i * lineH}" font-family="Noto Sans" font-size="${size}" font-weight="700" fill="#ffffff">${esc(l)}</text>`).join('');
  const chip = locale === 'en' ? 'Free · No uploads · In your browser' : 'Gratis · Tanpa unggah · Di browser';
  const chipW = locale === 'en' ? 520 : 470;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${grad[0]}"/><stop offset="1" stop-color="${grad[1]}"/></linearGradient></defs>
<rect width="1200" height="630" fill="#0b0d12"/>
<rect width="1200" height="630" fill="url(#g)" opacity="0.92"/>
<circle cx="1050" cy="90" r="260" fill="#ffffff" opacity="0.10"/>
<circle cx="1120" cy="560" r="200" fill="#000000" opacity="0.14"/>
<rect x="72" y="64" width="104" height="104" rx="26" fill="#ffffff" opacity="0.16"/>
<g transform="translate(88,80) scale(3)" fill="#ffffff">${glyph}</g>
<text x="204" y="112" font-family="Noto Sans" font-size="30" font-weight="700" fill="#ffffff" opacity="0.92">${esc(category)}</text>
<text x="204" y="152" font-family="Noto Sans" font-size="24" fill="#ffffff" opacity="0.75">free-toolkits · arc.ai.id</text>
${titleSvg}
<rect x="72" y="478" width="${chipW}" height="56" rx="28" fill="#ffffff" opacity="0.16"/>
<text x="100" y="514" font-family="Noto Sans" font-size="25" font-weight="600" fill="#ffffff">${chip}</text>
</svg>`;
}

// --- Kumpulkan pekerjaan dari registry + overlay ---
const toolsDir = join(root, 'src/content/tools');
const enDir = join(root, 'src/content/tools-en');
const jobs = [];
for (const file of readdirSync(toolsDir).filter((f) => f.endsWith('.json')).sort()) {
  const slug = file.replace(/\.json$/, '');
  const tool = JSON.parse(readFileSync(join(toolsDir, file), 'utf8'));
  const en = JSON.parse(readFileSync(join(enDir, file), 'utf8'));
  const grad = toolGradients[slug] ?? categoryGradients[tool.category] ?? ['#2563eb', '#7c3aed'];
  const glyph = glyphs[slug] ?? glyphFallback;
  jobs.push({ slug, locale: 'id', title: tool.title, category: tool.category, grad, glyph });
  jobs.push({ slug, locale: 'en', title: en.title, category: categoryEn[tool.category] ?? tool.category, grad, glyph });
}

const cacheDir = join(root, '.cache/og');
const outDir = join(root, 'public/og');
mkdirSync(cacheDir, { recursive: true });
mkdirSync(join(outDir, 'en'), { recursive: true });

const manifest = { id: {}, en: {} };
const keep = new Set();
let rendered = 0, cached = 0, totalBytes = 0;

async function run(job) {
  const input = JSON.stringify([TEMPLATE_VERSION, job.locale, job.title, job.category, job.grad, job.glyph]);
  const hash = createHash('sha256').update(input).digest('hex').slice(0, 8);
  const rel = job.locale === 'en' ? `/og/en/${job.slug}.${hash}.webp` : `/og/${job.slug}.${hash}.webp`;
  manifest[job.locale][job.slug] = rel;
  keep.add(rel);
  const cacheFile = join(cacheDir, `${job.locale}-${job.slug}.${hash}.webp`);
  if (!existsSync(cacheFile)) {
    const buf = await sharp(Buffer.from(svgFor(job))).webp({ quality: 85 }).toBuffer();
    writeFileSync(cacheFile, buf);
    rendered++;
  } else cached++;
  copyFileSync(cacheFile, join(root, 'public', rel));
  totalBytes += readFileSync(cacheFile).length;
}

// Paralel terbatas agar build tidak meledakkan memori sharp.
const queue = [...jobs];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (queue.length) await run(queue.shift());
}));

// Pangkas berkas basi (judul berubah -> hash berubah -> nama lama mati).
for (const sub of ['', 'en']) {
  const dir = join(outDir, sub);
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.webp')) continue;
    const rel = `/og/${sub ? sub + '/' : ''}${f}`;
    if (!keep.has(rel)) rmSync(join(dir, f));
  }
}

const sorted = {
  id: Object.fromEntries(Object.entries(manifest.id).sort()),
  en: Object.fromEntries(Object.entries(manifest.en).sort()),
};
writeFileSync(join(root, 'src/generated/og-manifest.json'), JSON.stringify(sorted, null, 1) + '\n');
console.log(`og-images: ${jobs.length} gambar (${rendered} render, ${cached} cache), total ${(totalBytes / 1e6).toFixed(1)}MB`);
