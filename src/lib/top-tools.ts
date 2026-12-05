// Daftar kurasi "Paling Sering Dipakai" (9 alat esensial, konsep §1 & §5C).
// Satu-satunya sumber kebenaran: dipakai beranda (grid 3x3), indeks shell
// (peringkat palet), dan scripts/build-search-index.mjs (boost R_d search.wasm).
export const TOP_SLUGS = [
  'image-compressor',
  'json-format',
  'sha256-hash',
  'image-format-converter',
  'exif-stripper',
  'bulk-image-resizer',
  'favicon-generator',
  'image-to-base64',
  'color-palette-extractor',
];

/** R_d dalam [0,10]: peringkat 1 -> 10, peringkat 9 -> 2, di luar daftar -> 1. */
export function popularityRank(slug: string): number {
  const i = TOP_SLUGS.indexOf(slug);
  return i >= 0 ? 10 - i : 1;
}
