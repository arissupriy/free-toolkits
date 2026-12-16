// Katalog tool untuk pencarian/rak pribadi — dibangun sekali saat build
// menjadi /katalog.json (src/pages/katalog.json.ts), BUKAN ditanam inline
// di setiap halaman. Gelombang 2 audit kualitas: JSON 181 KiB raw / 44 KiB
// gzip tadinya byte-identik di 345/346 halaman dan tak bisa di-cache.
import { toolGradient, engineLabel } from './categories';
import { popularityRank } from './top-tools';
import { searchTerms } from './search-terms';
import { GLYPHS, GLYPH_FALLBACK } from './glyphs';

export interface CatalogEntry {
  slug: string;
  title: string;
  category: string;
  engine: string;
  keywords: string;
  rank: number;
  grad: [string, string];
  glyph: string;
}

interface ToolLike {
  id: string;
  data: {
    title: string;
    category: string;
    keywords?: string[];
    tags?: string[];
    compiler: Parameters<typeof engineLabel>[0]['compiler'];
    image?: Parameters<typeof engineLabel>[0]['image'];
  };
}

export function buildCatalog(tools: ToolLike[]): CatalogEntry[] {
  return tools
    .map((t) => ({
      slug: t.id,
      title: t.data.title,
      category: t.data.category,
      engine: engineLabel(t.data),
      // Union keywords+tags (Delta P-2): sama dengan indeks search.wasm.
      keywords: searchTerms(t.data.keywords, t.data.tags).join(' '),
      rank: popularityRank(t.id),
      grad: toolGradient(t.id, t.data.category),
      glyph: GLYPHS[t.id] ?? GLYPH_FALLBACK,
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
}
