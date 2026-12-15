// Identitas situs — SATU-SATUNYA sumber kebenaran untuk nama brand & URL.
// Diputuskan pemilik 2026-12-06: Worker + URL resmi free-toolkits.
// Bila domain berubah, cukup ubah SITE di sini — canonical, OG, sitemap, dan
// robots.txt semuanya diturunkan dari konstanta ini.
export const BRAND = 'free-toolkits';
export const SITE = 'https://arc.ai.id';

/**
 * Slug tool yang CSP-nya dilonggarkan khusus per-halaman (#171;
 * ular-klasik/warung-tycoon = permukaan auth Turnstile GAM-3).
 * ClientRouter tidak membuat dokumen baru, jadi CSP halaman asal yang ketat
 * tetap berlaku saat navigasi lunak — tautan ke tool ini harus memuat penuh
 * (data-astro-reload). Halaman tool-nya sendiri juga punya safety-net reload
 * (lihat ReachabilityTool.astro) bila sampai lewat jalur yang terlewat.
 */
export const FULL_RELOAD_SLUGS: ReadonlySet<string> = new Set(['site-reachability-checker', 'ular-klasik', 'warung-tycoon']);

/** Atribut ` data-astro-reload` untuk tautan ke tool di FULL_RELOAD_SLUGS. */
export function linkReloadAttr(slug: string): string {
  return FULL_RELOAD_SLUGS.has(slug) ? ' data-astro-reload' : '';
}

export function canonicalUrl(path: string): string {
  return new URL(path, SITE).toString();
}

/**
 * Normalisasi meta description ke kisaran 140–160 karakter.
 * - Lebih panjang: potong di batas kata terakhir sebelum 160.
 * - Lebih pendek: tambahkan sufiks jujur terpanjang dari tangga yang masih
 *   muat (gratis/tanpa akun/tanpa unggah — semua klaim benar untuk situs ini).
 */
const DESCRIPTION_SUFFIXES = [
  ' Gratis, tanpa akun, dan tanpa unggah — semuanya diproses di perangkatmu.',
  ' Gratis dan tanpa unggah — diproses di perangkatmu.',
  ' Gratis, tanpa akun, tanpa unggah.',
  ' Gratis, tanpa akun.',
  ' Gratis.',
];

export function metaDescription(text: string, opts: { tanpaUnggah?: boolean } = {}): string {
  // Game cloud-opsional (fondasi §8.4) tidak boleh mewarisi sufiks
  // "tanpa unggah"; tool/game lokal tetap seperti semula.
  const suffixes = opts.tanpaUnggah === false
    ? [' Gratis, tanpa akun — progres tersimpan di perangkatmu.', ' Gratis, tanpa akun.', ' Gratis.']
    : DESCRIPTION_SUFFIXES;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length > 160) {
    const cut = clean.slice(0, 157);
    return cut.slice(0, cut.lastIndexOf(' ') > 100 ? cut.lastIndexOf(' ') : 157).trimEnd() + '…';
  }
  if (clean.length >= 140) return clean;
  for (const s of suffixes) {
    if (clean.length + s.length <= 160 && clean.length + s.length >= 140) return clean + s;
  }
  for (const s of suffixes) {
    if (clean.length + s.length <= 160) return clean + s;
  }
  return clean;
}
