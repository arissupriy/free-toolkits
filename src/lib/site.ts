// Identitas situs — SATU-SATUNYA sumber kebenaran untuk nama brand & URL.
// Diputuskan pemilik 2026-12-06: Worker + URL resmi free-toolkits.
// Bila domain berubah, cukup ubah SITE di sini — canonical, OG, sitemap, dan
// robots.txt semuanya diturunkan dari konstanta ini.
export const BRAND = 'free-toolkits';
export const SITE = 'https://arc.ai.id';

// Pembuat situs (perintah Aris 2026-12-16; tautan terverifikasi dari profil
// publik GitHub/LinkedIn pada tanggal yang sama — jangan tambah kontak yang
// tidak tercantum publik).
export const MAKER = {
  name: 'Aris Supriyanto',
  github: 'https://github.com/arissupriy',
  linkedin: 'https://www.linkedin.com/in/arissupriy',
  // Tercantum publik di profil GitHub @arissupriy.
  twitter: 'https://twitter.com/anak13tahun',
} as const;

/**
 * Slug tool yang CSP-nya dilonggarkan khusus per-halaman (#171).
 * ClientRouter tidak membuat dokumen baru, jadi CSP halaman asal yang ketat
 * tetap berlaku saat navigasi lunak — tautan ke tool ini harus memuat penuh
 * (data-astro-reload). Halaman tool-nya sendiri juga punya safety-net reload
 * (lihat ReachabilityTool.astro) bila sampai lewat jalur yang terlewat.
 */
export const FULL_RELOAD_SLUGS: ReadonlySet<string> = new Set(['site-reachability-checker', 'studio-3d', 'arena-ai']);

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
  ' Diproses lokal di perangkatmu.',
  ' Langsung di browsermu.',
  ' Gratis.',
];

const DESCRIPTION_SUFFIXES_EN = [
  ' Free, no account, and no uploads — everything runs on your device.',
  ' Free with no uploads — processed on your device.',
  ' Free, no account, no uploads.',
  ' Free, no account.',
  ' Processed locally on your device.',
  ' Right in your browser.',
  ' Free.',
];

export function metaDescription(text: string, locale: 'id' | 'en' = 'id'): string {
  // Zero-upload tanpa syarat: semua tool lokal, sufiks selalu jujur.
  const suffixes = locale === 'en' ? DESCRIPTION_SUFFIXES_EN : DESCRIPTION_SUFFIXES;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length > 160) {
    // Utamakan batas kalimat utuh <=160 (cuplikan tidak berakhir "…"
    // di tengah klausa); jatuh ke potong kata bila tidak ada.
    const head = clean.slice(0, 160);
    const sentenceEnd = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '));
    if (sentenceEnd >= 100) {
      const base = head.slice(0, sentenceEnd + 1);
      if (base.length >= 140) return base;
      // Batas kalimat terlalu pendek (<140): lengkapi sufiks jujur agar
      // tetap di kisaran 140–160, bukan cuplikan 119–139 karakter.
      // Sufiks yang klaimnya sudah disebut cuplikan dilewati (anti dobel
      // "Gratis, tanpa akun. Gratis, tanpa akun, …").
      const klaim = locale === 'en' ? ['free', 'no account', 'no uploads', 'on your device'] : ['gratis', 'tanpa akun', 'tanpa unggah', 'di perangkatmu'];
      for (const s of suffixes) {
        const dobel = klaim.some(
          (k) => base.toLowerCase().includes(k) && s.toLowerCase().includes(k),
        );
        if (!dobel && base.length + s.length <= 160 && base.length + s.length >= 140) {
          return base + s;
        }
      }
      if (base.length >= 120) return base;
    }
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
