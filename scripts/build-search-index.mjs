#!/usr/bin/env node
// Bangun indeks pencarian ringkas untuk search.wasm (TinyGo, konsep §5B):
// membaca src/content/tools/*.json dan menulis wasm/tools/search/index.bin
// yang di-embed ke biner wasm lewat //go:embed.
//
// Format: satu alat per baris, kolom dipisah \x1f (unit separator):
//   id \x1f title \x1f subtitle \x1f category \x1f engine \x1f keywords(spasi) \x1f rank
// Rank R_d: kurasi TOP_SLUGS (src/lib/top-tools.ts) peringkat 1 -> 10 ... 9 -> 2,
// alat lain -> 1. Daftar dibaca dari file TS-nya agar tetap satu sumber kebenaran.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchTerms } from '../src/lib/search-terms.ts';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SEP = '\x1f';

const topSrc = readFileSync(path.join(root, 'src', 'lib', 'top-tools.ts'), 'utf8');
const topMatch = topSrc.match(/TOP_SLUGS\s*=\s*\[([^\]]*)\]/);
if (!topMatch) throw new Error('TOP_SLUGS tidak ditemukan di src/lib/top-tools.ts');
const topSlugs = [...topMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const rankOf = (slug) => {
  const i = topSlugs.indexOf(slug);
  return i >= 0 ? 10 - i : 1;
};

// Cermin logika engineLabel() di src/lib/categories.ts.
const ENGINE_LABELS = { tinygo: 'TinyGo', go: 'Go', js: 'JS', hybrid: 'JS' };
const engineLabel = (d) => ENGINE_LABELS[d.image?.engine ?? d.compiler] ?? 'JS';

const clean = (s) => String(s ?? '').replace(/[\x00-\x1f\x7f]+/g, ' ').replace(/\s+/g, ' ').trim();

const dir = path.join(root, 'src', 'content', 'tools');
const rows = [];
for (const file of readdirSync(dir).sort()) {
  if (!file.endsWith('.json')) continue;
  const slug = file.slice(0, -'.json'.length);
  const d = JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
  const subtitle = clean(d.description).slice(0, 140);
  rows.push([
    slug,
    clean(d.title),
    subtitle,
    clean(d.category),
    engineLabel(d),
    // Union keywords+tags ter-dedupe (Delta P-2): definisi yang sama
    // dengan indeks palet SiteNav, bukan lagi keywords ?? tags.
    clean(searchTerms(d.keywords, d.tags).join(' ')),
    String(rankOf(slug)),
  ].join(SEP));
}

const outDir = path.join(root, 'wasm', 'tools', 'search');
mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, 'index.bin');
writeFileSync(out, rows.join('\n') + '\n');
console.log(`search index: ${rows.length} tools -> wasm/tools/search/index.bin (${(rows.join('\n').length / 1024).toFixed(1)} KB)`);
