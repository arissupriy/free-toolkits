// Alat Terkait seimbang (audit kualitas gelombang 3, 2026-12-16).
//
// Pola lama "8 pertama alfabetis sekategori" membuat 60 tool indegree 0
// (tidak pernah ditautkan dari Alat Terkait tool lain) sementara 8 misi lab
// menerima 58 tautan masing-masing. Algoritma ini:
//   1. tautan silang eksplisit (CROSS_LINKS di halaman tool) lebih dulu,
//   2. pengisian greedy round-robin global: skor relevansi (sekategori +
//      kata kunci/tag sama + token judul sama) dikurangi penalti indegree
//      saat ini, sehingga setiap tool menerima tautan masuk yang relevan
//      dan merata (simulasi registry 324: indegree min 10, maks hub eksplisit).
// Deterministik (tie-break urutan slug). Hasil di-cache di level modul:
// frontmatter halaman tool berjalan 324x per build, algoritma cukup sekali.

export interface RelatedToolLike {
  id: string;
  data: {
    title: string;
    category: string;
    keywords?: string[];
    tags?: string[];
  };
}

const RELATED_MAX = 12;
const STOP = new Set(['dan', 'di', 'ke', 'dari', 'yang', 'untuk', 'online', 'tool', 'alat']);

let cache: { key: string; map: Map<string, string[]> } | null = null;

export function balancedRelated(
  tools: RelatedToolLike[],
  crossLinks: Record<string, string[]>,
): Map<string, string[]> {
  const key = `${tools.length}:${tools[0]?.id ?? ''}:${tools[tools.length - 1]?.id ?? ''}`;
  if (cache && cache.key === key) return cache.map;

  const sorted = [...tools].sort((a, b) => a.id.localeCompare(b.id));
  const bySlug = new Map(sorted.map((t) => [t.id, t]));
  // Pra-hitung himpunan kata kunci + token judul sekali per tool.
  const kw = new Map<string, Set<string>>();
  const tok = new Map<string, Set<string>>();
  for (const t of sorted) {
    kw.set(t.id, new Set([...(t.data.keywords ?? []), ...(t.data.tags ?? [])].map((x) => x.toLowerCase())));
    tok.set(t.id, new Set((t.data.title.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((x) => !STOP.has(x))));
  }
  const score = (a: RelatedToolLike, b: RelatedToolLike) => {
    let s = a.data.category === b.data.category ? 10 : 0;
    const ka = kw.get(a.id)!;
    const kb = kw.get(b.id)!;
    let shared = 0;
    for (const k of ka) if (kb.has(k)) shared++;
    s += Math.min(6, shared * 2);
    const tb = tok.get(b.id)!;
    for (const t of tok.get(a.id)!) if (tb.has(t)) s += 1;
    return s;
  };

  const map = new Map<string, string[]>(sorted.map((t) => [t.id, []]));
  const indegree = new Map<string, number>(sorted.map((t) => [t.id, 0]));
  for (const t of sorted) {
    for (const slug of crossLinks[t.id] ?? []) {
      const list = map.get(t.id)!;
      if (bySlug.has(slug) && slug !== t.id && !list.includes(slug) && list.length < RELATED_MAX) {
        list.push(slug);
        indegree.set(slug, (indegree.get(slug) ?? 0) + 1);
      }
    }
  }
  for (let round = 0; round < RELATED_MAX; round++) {
    for (const t of sorted) {
      const list = map.get(t.id)!;
      if (list.length >= RELATED_MAX) continue;
      let best: string | null = null;
      let bestVal = -Infinity;
      for (const cand of sorted) {
        if (cand.id === t.id || list.includes(cand.id)) continue;
        const val = score(t, cand) - 1.5 * (indegree.get(cand.id) ?? 0);
        if (val > bestVal) {
          bestVal = val;
          best = cand.id;
        }
      }
      if (best) {
        list.push(best);
        indegree.set(best, (indegree.get(best) ?? 0) + 1);
      }
    }
  }
  cache = { key, map };
  return map;
}
