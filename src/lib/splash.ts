// Tingkatan splash screen masuk tool (perintah Aris 2026-12-24): semua
// semua tool dapat splash, studio/editor/lab splash penuh, tool biasa
// splash singkat. Splash murni overlay presentasi di atas halaman yang
// sama — konten SEO server-rendered tidak berubah (bukti:
// tests/splash-seo.test.mjs).
export type SplashTier = 'studio' | 'brief';

/** Slug studio/editor di luar pola nama (viewer, annotator, maker). */
const STUDIO_SLUGS = new Set([
  'studio-3d',
  'viewer-model-3d',
  'photo-editor',
  'markdown-editor',
  'editor-excel-xlsx',
  'pdf-reader-annotator',
  'social-image-maker',
  'screenshot-studio',
  'csv-studio',
  'json-studio',
  'text-studio',
  'html-css-js-playground',
  'css-grid-flexbox-playground',
]);

const STUDIO_PATTERN = /(^|-)studio(-|$)|(^|-)editor(-|$)|playground|annotator|(^|-)suite(-|$)/;

export function splashTier(slug: string): SplashTier {
  if (slug.startsWith('lab-') || STUDIO_SLUGS.has(slug) || STUDIO_PATTERN.test(slug)) return 'studio';
  return 'brief';
}

/** Durasi tampil maksimum (ms) sebelum splash hilang sendiri via CSS. */
export const SPLASH_MS: Record<SplashTier, number> = { studio: 1400, brief: 800 };
