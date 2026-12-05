// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { SITE } from './src/lib/site.ts';

// Zero Backend: output wajib 'static'. Tidak ada SSR, API server, atau database.
// SITE adalah satu-satunya sumber kebenaran URL (canonical, OG, sitemap).
export default defineConfig({
  output: 'static',
  site: SITE,
  vite: { plugins: [tailwindcss()] },
});
