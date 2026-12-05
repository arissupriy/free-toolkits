// Peta kategori bersama: slug URL, gradien squircle (konsep §2C), label engine.
// Dipakai ToolSquircle, beranda discovery, halaman tool, dan indeks pencarian.

/** Gradien squircle per kategori — palet Tailwind konsep §2C sebagai pasangan hex. */
export const CATEGORY_GRADIENTS: Record<string, [string, string]> = {
  'Gambar & Grafik': ['#f43f5e', '#db2777'], // rose-500 -> pink-600
  'Dokumen & PDF': ['#f97316', '#dc2626'], // orange-500 -> red-600
  'Developer & Data': ['#3b82f6', '#4f46e5'], // blue-500 -> indigo-600
  'Kriptografi': ['#10b981', '#0d9488'], // emerald-500 -> teal-600
  'Teks & Penulisan': ['#0ea5e9', '#0891b2'], // sky-500 -> cyan-600
  'Arsip & CSV': ['#f59e0b', '#ea580c'], // amber-500 -> orange-600
  'Desain & CSS': ['#d946ef', '#9333ea'], // fuchsia-500 -> purple-600
  'Jaringan & DevOps': ['#06b6d4', '#2563eb'], // cyan-500 -> blue-600
  'Matematika': ['#6366f1', '#7c3aed'], // indigo-500 -> violet-600
  'Keuangan': ['#14b8a6', '#059669'], // teal-500 -> emerald-600
  'Audio & Media': ['#8b5cf6', '#9333ea'], // violet-500 -> purple-600
  // Nama kategori yang hidup di registri repo saat ini -> padanan terdekat di tabel konsep.
  'Text & Data': ['#3b82f6', '#4f46e5'], // = Developer & Data
  'Hash & Crypto': ['#10b981', '#0d9488'], // = Kriptografi
};

/** Gradien brand (logo mockup: blue-600 -> indigo-600 -> violet-600) untuk kategori tak dikenal. */
export const BRAND_GRADIENT: [string, string] = ['#2563eb', '#7c3aed'];

export function categoryGradient(category: string): [string, string] {
  return CATEGORY_GRADIENTS[category] ?? BRAND_GRADIENT;
}

export function gradientCss(category: string): string {
  const [from, to] = categoryGradient(category);
  return `linear-gradient(135deg, ${from}, ${to})`;
}

/** "Gambar & Grafik" -> "gambar-grafik" (id rak & tautan chip). */
export function categorySlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

type EngineKind = 'tinygo' | 'go' | 'js' | 'hybrid';
const ENGINE_LABELS: Record<EngineKind, string> = { tinygo: 'TinyGo', go: 'Go', js: 'JS', hybrid: 'JS' };

/** Label badge engine dari data konten: image.engine didahulukan, lalu compiler. */
export function engineLabel(data: { compiler: EngineKind; image?: { engine: EngineKind } | null }): string {
  return ENGINE_LABELS[data.image?.engine ?? data.compiler] ?? 'JS';
}
