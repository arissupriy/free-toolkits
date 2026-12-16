// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { SITE } from './src/lib/site.ts';

// Delta D-6 (TAM-6): chunk layout ELK mermaid (elkjs 0.12.2,
// EPL-2.0 OR GPL-3.0-or-later, 1.622.287 B) TIDAK ditawarkan
// dan wajib absen dari dist/. Dynamic import elk-*.mjs di
// dalam mermaid dialihkan ke stub yang menolak dengan pesan
// jelas; asersi ketiadaan ELK di tests/tam-tam6.test.mjs.
const stubElkMermaid = {
  name: 'stub-elk-mermaid',
  enforce: 'pre',
  resolveId(id) {
    if (/(^|\/)elk-[A-Za-z0-9_-]+\.mjs$/.test(id)) return '\0elk-stub';
    return null;
  },
  load(id) {
    if (id === '\0elk-stub')
      return `export function render() { throw new Error('Layout ELK tidak ditawarkan di tool ini (lisensi elkjs EPL/GPL dikecualikan dari build). Gunakan layout dagre bawaan.'); }`;
    return null;
  },
};

// Zero Backend: output wajib 'static'. Tidak ada SSR, API server, atau database.
// SITE adalah satu-satunya sumber kebenaran URL (canonical, OG, sitemap).
export default defineConfig({
  output: 'static',
  site: SITE,
  // Gelombang 2: CSS tidak pernah di-inline ke HTML. Scoped style kecil
  // ratusan komponen tool tadinya menumpuk inline di tiap halaman;
  // sebagai berkas eksternal ter-hash ia ter-cache + bisa dipangkas
  // per halaman oleh scripts/prune-tool-css.mjs sesudah build.
  build: { inlineStylesheets: 'never' },
  vite: { plugins: [tailwindcss(), stubElkMermaid], optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] } },
});
