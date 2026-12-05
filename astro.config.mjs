// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// Zero Backend: output wajib 'static'. Tidak ada SSR, API server, atau database.
export default defineConfig({
  output: 'static',
  vite: { plugins: [tailwindcss()] },
});
