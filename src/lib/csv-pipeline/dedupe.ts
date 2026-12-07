// Dedupe #92: kunci = gabungan kolom terpilih dengan pemisah tak-ambigu
// \u0000 (keputusan konsep §2 #92). Keputusan normalisasi EKSPLISIT dari
// UI: trim, abaikan kapital, dan perlakuan sel kunci kosong.

export interface DedupeOptions {
  trim: boolean;
  ignoreCase: boolean;
  /** 'value': sel kosong adalah nilai kunci biasa (baris berkunci sama
   *  tetap ter-dedupe). 'skip': baris dengan sel kunci kosong mana pun
   *  TIDAK PERNAH dianggap duplikat (selalu lolos). */
  emptyKey: 'value' | 'skip';
}

export function keyCell(value: string, opts: DedupeOptions): string {
  let v = value ?? '';
  if (opts.trim) v = v.trim();
  if (opts.ignoreCase) v = v.toLowerCase();
  return v;
}

/** Bangun kunci baris; null = baris dilewati dari dedupe (mode 'skip'
 *  dengan sel kunci kosong). */
export function buildKey(row: string[], keyCols: number[], opts: DedupeOptions): string | null {
  const parts: string[] = [];
  for (const col of keyCols) {
    const v = keyCell(row[col] ?? '', opts);
    if (opts.emptyKey === 'skip' && v === '') return null;
    parts.push(v);
  }
  return parts.join('\u0000');
}

export interface Deduper {
  /** true = baris pertama dengan kunci ini (simpan); false = duplikat. */
  accept(row: string[]): boolean;
  readonly seen: number;
  readonly duplicates: number;
}

export function createDeduper(keyCols: number[], opts: DedupeOptions): Deduper {
  const set = new Set<string>();
  let dups = 0;
  return {
    accept(row: string[]): boolean {
      const key = buildKey(row, keyCols, opts);
      if (key === null) return true;
      if (set.has(key)) { dups++; return false; }
      set.add(key);
      return true;
    },
    get seen() { return set.size; },
    get duplicates() { return dups; },
  };
}
