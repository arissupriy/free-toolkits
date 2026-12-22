// i18n bertahap (perintah Aris 2026-12-22; konsep:
// docs/concepts/versi-inggris-bertahap-20261222.md).
// Indonesia tetap di root, Inggris di /en/. Overlay registry EN di
// src/content/tools-en/<slug>.json: kehadiran berkas = tool tersedia
// dalam Inggris. Semua permukaan EN (beranda, kategori, sitemap,
// hreflang) diturunkan dari himpunan overlay ini.
export type Locale = 'id' | 'en';
export const localeOf = (pathname: string): Locale =>
  pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'id';

export interface ToolEnOverlay {
  title: string;
  seoTitle?: string;
  description: string;
  keywords?: string[];
  tags?: string[];
  faq?: { q: string; a: string }[];
  howTo?: string[];
  /** Label field workspace untuk konfigurasi generik (image/pdf):
      peta nama field -> label Inggris; dropLabel untuk PdfTool. */
  fieldLabels?: Record<string, string>;
  dropLabel?: string;
}

const overlayModules = import.meta.glob<{ default: ToolEnOverlay }>(
  '../content/tools-en/*.json',
  { eager: true },
);
export const TOOL_EN: ReadonlyMap<string, ToolEnOverlay> = new Map(
  Object.entries(overlayModules).map(([path, mod]) => [
    path.split('/').pop()!.replace(/\.json$/, ''),
    mod.default,
  ]),
);
export const hasEn = (slug: string) => TOOL_EN.has(slug);

// Kategori yang benar-benar punya halaman EN (≥1 tool ber-overlay).
const toolModules = import.meta.glob<{ default: { category: string } }>(
  '../content/tools/*.json',
  { eager: true },
);
export const EN_CATEGORIES: ReadonlySet<string> = new Set(
  Object.entries(toolModules)
    .filter(([path]) => TOOL_EN.has(path.split('/').pop()!.replace(/\.json$/, '')))
    .map(([, mod]) => mod.default.category),
);

/** Nama + slug Inggris per kategori (kunci = nama kategori registry). */
export const CATEGORY_EN: Record<string, { name: string; slug: string }> = {
  'Gambar & Grafik': { name: 'Images & Graphics', slug: 'images-graphics' },
  'Dokumen & PDF': { name: 'Documents & PDF', slug: 'documents-pdf' },
  'Developer, Kode & Format Data': { name: 'Developer, Code & Data Formats', slug: 'developer-code-data' },
  'Kriptografi, Keamanan & Privasi': { name: 'Cryptography, Security & Privacy', slug: 'cryptography-security-privacy' },
  'Audit Keamanan Defensif & AppSec': { name: 'Defensive Security Audit & AppSec', slug: 'security-audit-appsec' },
  'Manipulasi Teks & Penulisan': { name: 'Text & Writing', slug: 'text-writing' },
  'Arsip, File, Biner & CSV': { name: 'Archives, Files, Binary & CSV', slug: 'archives-files-csv' },
  'Desain, CSS, Warna & SVG': { name: 'Design, CSS, Color & SVG', slug: 'design-css-color-svg' },
  'Jaringan, Sistem & DevOps': { name: 'Network, Systems & DevOps', slug: 'network-systems-devops' },
  'Matematika, Statistik & Konversi': { name: 'Math, Statistics & Conversion', slug: 'math-statistics-conversion' },
  'Keuangan, Bisnis & Produktivitas': { name: 'Finance, Business & Productivity', slug: 'finance-business-productivity' },
  'Audio, Video & Media Lokal': { name: 'Audio, Video & Local Media', slug: 'audio-video-media' },
  'Kalkulator Gaji, Pajak & UMKM': { name: 'Salary, Tax & Small Business (Indonesia)', slug: 'salary-tax-small-business-indonesia' },
  'Karier & Administrasi Indonesia': { name: 'Careers & Indonesian Administration', slug: 'careers-indonesian-administration' },
  'Islami & Budaya': { name: 'Islamic & Culture', slug: 'islamic-culture' },
  'Acak, Permainan & Kreator Sosial': { name: 'Random, Games & Social Creators', slug: 'random-games-social' },
  'Tes Perangkat & Ketik': { name: 'Device Tests & Typing', slug: 'device-tests-typing' },
  'Lab Keamanan': { name: 'Security Lab', slug: 'security-lab' },
};
export const categoryEnBySlug = (slug: string) =>
  Object.entries(CATEGORY_EN).find(([, v]) => v.slug === slug)?.[0];

/** Pasangan halaman info ID <-> EN. */
export const INFO_PAIRS: Record<string, string> = {
  '/tentang/': '/en/about/',
  '/kontak/': '/en/contact/',
  '/faq/': '/en/faq/',
  '/privasi/': '/en/privacy/',
  '/syarat/': '/en/terms/',
  '/pusat-privasi/': '/en/privacy-center/',
  '/benchmark/': '/en/benchmark/',
};

/** Path pasangan locale lain untuk pathname ini, bila benar-benar ada.
    categorySlugId: fungsi slug kategori ID dari lib/categories. */
export function counterpartPath(
  pathname: string,
  categorySlugId: (name: string) => string,
): string | null {
  const en = localeOf(pathname) === 'en';
  if (pathname === '/') return '/en/';
  if (pathname === '/en/') return '/';
  if (pathname === '/tools/') return '/en/tools/';
  if (pathname === '/en/tools/') return '/tools/';
  const tool = pathname.match(/^\/(en\/)?tools\/([^/]+)\/$/);
  if (tool && hasEn(tool[2])) return en ? `/tools/${tool[2]}/` : `/en/tools/${tool[2]}/`;
  const catId = pathname.match(/^\/kategori\/([^/]+)\/$/);
  if (catId) {
    const name = Object.keys(CATEGORY_EN).find((n) => categorySlugId(n) === catId[1]);
    return name && EN_CATEGORIES.has(name) ? `/en/categories/${CATEGORY_EN[name].slug}/` : null;
  }
  const catEn = pathname.match(/^\/en\/categories\/([^/]+)\/$/);
  if (catEn) {
    const name = categoryEnBySlug(catEn[1]);
    return name ? `/kategori/${categorySlugId(name)}/` : null;
  }
  if (INFO_PAIRS[pathname]) return INFO_PAIRS[pathname];
  const rev = Object.entries(INFO_PAIRS).find(([, v]) => v === pathname);
  if (rev) return rev[0];
  return null;
}

/** String chrome bersama. Kunci sama untuk kedua locale. */
export const CHROME = {
  id: {
    home: 'Beranda', allTools: 'Semua Tool', categories: 'Kategori',
    about: 'Tentang', contact: 'Kontak', faq: 'FAQ', privacy: 'Privasi',
    terms: 'Syarat', privacyCenter: 'Pusat Privasi',
    uploaded0: '0 KB diunggah', openTool: 'Buka tool', seeAll: 'Lihat semua',
    relatedTools: 'Tool Terkait', howToUse: 'Cara pakai',
    aboutTool: 'Tentang tool ini', faqHeading: 'Pertanyaan yang sering diajukan',
    infoPages: 'Halaman informasi', lastUpdated: 'Terakhir diperbarui',
    switchLang: 'English', switchLangLabel: 'Switch to English',
  },
  en: {
    home: 'Home', allTools: 'All Tools', categories: 'Categories',
    about: 'About', contact: 'Contact', faq: 'FAQ', privacy: 'Privacy',
    terms: 'Terms', privacyCenter: 'Privacy Center',
    uploaded0: '0 KB uploaded', openTool: 'Open tool', seeAll: 'See all',
    relatedTools: 'Related Tools', howToUse: 'How to use',
    aboutTool: 'About this tool', faqHeading: 'Frequently asked questions',
    infoPages: 'Information pages', lastUpdated: 'Last updated',
    switchLang: 'Bahasa Indonesia', switchLangLabel: 'Ganti ke Bahasa Indonesia',
  },
} as const;
export const chrome = (locale: Locale) => CHROME[locale];
