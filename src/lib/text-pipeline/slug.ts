// Logika #76 URL Slug Generator (konsep §2 #76, Jebakan 11).
//
// TIGA mode yang hasilnya diakui BERBEDA — tidak ada satu "slug
// benar":
//   NFKD         — normalize('NFKD') + buang \p{M} + filter. Cepat,
//                  tetapi ø/ß/đ TIDAK terurai NFKD dan hilang —
//                  kehilangan itu DILAPORKAN, tidak disembunyikan.
//   Transliterasi— slugify 1.6.9 (charmap + locale, mis. de: ß→ss,
//                  ä→ae) untuk Latin/Kirilik umum; mode penuh memakai
//                  transliteration 2.7.0 (lazy) untuk skrip luas
//                  (CJK/Arab). Keduanya disuntikkan sebagai fungsi
//                  agar modul ini murni dan teruji di Node.
//   Unicode      — pertahankan huruf apa adanya (perilaku WordPress
//                  sanitize_title untuk non-Latin: dipertahankan &
//                  di-percent-encode, BUKAN ditransliterasi);
//                  tampilkan juga bentuk percent-encoded-nya.
//
// "Dropped" dihitung jujur: karakter sumber diuji lewat transformasi
// yang sama — ia "hilang" hanya bila hasil transformasinya tidak
// menyisakan karakter kata apa pun (ß→ss BUKAN hilang; ß→'' hilang).

export interface SlugOptions {
  separator: '-' | '_';
  lowercase: boolean;
  /** 0 = tanpa batas. Pemotongan selalu di batas kata. */
  maxLength: number;
  /** Kata yang dibuang (sudah dinormalisasi kecil). */
  stopWords: Set<string>;
  keepNumbers: boolean;
}

export const DEFAULT_STOP_WORDS: string[] = [
  // Bahasa Indonesia
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'dengan', 'pada', 'adalah',
  'ini', 'itu', 'atau', 'dalam', 'tidak', 'akan', 'juga', 'sudah', 'bisa',
  // Bahasa Inggris
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with',
];

export interface SlugResult {
  slug: string;
  /** Huruf/angka dari input yang hilang total di mode ini. */
  dropped: string[];
  /** Hanya mode Unicode: bentuk percent-encoded per segmen. */
  encoded?: string;
}

const isWordChar = (ch: string) => /[\p{L}\p{N}]/u.test(ch);

function wordsOf(text: string): string[] {
  return text.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 0);
}

function postProcess(words: string[], opts: SlugOptions): string {
  let kept = words.filter((w) => w.length > 0);
  if (!opts.keepNumbers) kept = kept.filter((w) => !/^\p{N}+$/u.test(w));
  if (opts.stopWords.size > 0) kept = kept.filter((w) => !opts.stopWords.has(w.toLowerCase()));
  let slug = kept.join(opts.separator);
  if (opts.maxLength > 0 && slug.length > opts.maxLength) {
    const cut = slug.slice(0, opts.maxLength + 1);
    const lastSep = cut.lastIndexOf(opts.separator);
    slug = (lastSep > 0 ? cut.slice(0, lastSep) : cut.slice(0, opts.maxLength)).replace(
      new RegExp(`\\${opts.separator}+$`),
      '',
    );
  }
  return slug;
}

/** Karakter kata dari input yang hasil transformasinya kosong. */
function droppedByTransform(input: string, fn: (ch: string) => string): string[] {
  const dropped = new Set<string>();
  const seen = new Set<string>();
  for (const ch of input) {
    if (!isWordChar(ch) || seen.has(ch)) continue;
    seen.add(ch);
    if (![...fn(ch)].some(isWordChar)) dropped.add(ch);
  }
  return [...dropped];
}

// --- Mode NFKD ---
export function slugNfkd(input: string, opts: SlugOptions): SlugResult {
  // Langkah "filter" pada konsep: setelah dekomposisi + buang mark,
  // huruf/angka non-ASCII yang tidak terurai (ø/ß/đ) DIHAPUS dari
  // kata (bukan menjadi pemisah) dan dilaporkan hilang; sisanya
  // dibelah pada non-kata seperti biasa.
  const strip = (s: string) =>
    s
      .normalize('NFKD')
      .replace(/\p{M}/gu, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .replace(/[^\x00-\x7F]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ');
  const words = wordsOf(strip(input)).map((w) => (opts.lowercase ? w.toLowerCase() : w));
  const slug = postProcess(words, opts);
  return { slug, dropped: droppedByTransform(input, strip) };
}

// --- Mode Transliterasi (slugify disuntikkan) ---
export type SlugifyFn = (
  text: string,
  options: { replacement: string; lower: boolean; strict: boolean; locale: string; trim: boolean },
) => string;

export function slugViaSlugify(
  input: string,
  slugifyFn: SlugifyFn,
  opts: SlugOptions,
  locale: string,
): SlugResult {
  const runOpts = {
    replacement: opts.separator,
    lower: false,
    strict: true,
    locale,
    trim: true,
  } as const;
  const raw = slugifyFn(input, { ...runOpts });
  const words = raw.split(opts.separator).filter(Boolean)
    .map((w) => (opts.lowercase ? w.toLowerCase() : w));
  const slug = postProcess(words, opts);
  return { slug, dropped: droppedByTransform(input, (ch) => slugifyFn(ch, { ...runOpts })) };
}

// --- Mode Transliterasi penuh (transliteration disuntikkan) ---
export type TransliterateFn = (text: string, options?: { unknown?: string }) => string;

export function slugViaTransliteration(
  input: string,
  trFn: TransliterateFn,
  opts: SlugOptions,
): SlugResult {
  const raw = trFn(input, { unknown: '' });
  const words = wordsOf(raw).map((w) => (opts.lowercase ? w.toLowerCase() : w));
  const slug = postProcess(words, opts);
  return { slug, dropped: droppedByTransform(input, (ch) => trFn(ch, { unknown: '' })) };
}

// --- Mode Unicode (dipertahankan; perilaku WordPress) ---
export function slugUnicode(input: string, opts: SlugOptions): SlugResult {
  const words = wordsOf(input).map((w) => (opts.lowercase ? w.toLowerCase() : w));
  const slug = postProcess(words, opts);
  const encoded = slug
    .split(opts.separator)
    .map((seg) => encodeURIComponent(seg))
    .join(opts.separator);
  return { slug, dropped: [], encoded };
}
