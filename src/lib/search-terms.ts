// Satu definisi himpunan kata pencarian tool (Delta P-2 ekspansi
// Fase 1): union keywords + tags ter-dedupe. Dipakai indeks palet
// SiteNav (dari t.data) dan indeks search.wasm
// (scripts/build-search-index.mjs dari JSON mentah) agar dua jalur
// pencarian melihat data yang sama. Tool baru menulis keywords =
// tags identik; dedupe mencegah kata ganda di indeks.
export function searchTerms(
  keywords: string[] | undefined,
  tags: string[] | undefined,
): string[] {
  return [...new Set([...(keywords ?? []), ...(tags ?? [])])];
}
