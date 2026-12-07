// Mode JS tool #73: dedupe + sort baris dengan Intl.Collator —
// rezim "Bahasa" (collation per locale) dan "Natural" (numeric:true).
// Semantik baris meniru handler Wasm lines-process persis (split \n,
// newline akhir bukan baris ekstra, \r ditoleransi) agar kedua engine
// konsisten; yang berbeda HANYA fungsi pembandingnya: Collator
// browser (ICU pengguna — hasil dapat berbeda antar browser, diakui
// di UI, delta 05-17) vs code point deterministik di Wasm.
// Pra-proses membentuk kunci pembanding seperti di Wasm (trim, NFC,
// abaikan kasus); kesetaraan dedupe = collator.compare(kunci) === 0.
export type DedupeMode = 'off' | 'first' | 'last';
export type SortMode = 'off' | 'asc' | 'desc';

export interface LineOptions {
  dedupe: DedupeMode;
  sort: SortMode;
  trim: boolean;
  ignoreCase: boolean;
  nfc: boolean;
}

export interface LineStats {
  linesIn: number;
  linesOut: number;
  removed: number;
}

export interface LineOutcome {
  result: string;
  stats: LineStats;
}

export function splitLines(text: string): { lines: string[]; trailingNL: boolean } {
  if (text === '') return { lines: [], trailingNL: false };
  const trailingNL = text.endsWith('\n');
  const parts = text.split('\n');
  if (trailingNL) parts.pop();
  return { lines: parts.map((ln) => (ln.endsWith('\r') ? ln.slice(0, -1) : ln)), trailingNL };
}

export function lineKey(s: string, opts: LineOptions): string {
  let k = s;
  if (opts.nfc) k = k.normalize('NFC');
  if (opts.trim) k = k.trim();
  if (opts.ignoreCase) k = k.toLowerCase();
  return k;
}

export interface CollatorOptions {
  locale: string;
  sensitivity?: 'base' | 'accent' | 'case' | 'variant';
  numeric?: boolean;
}

export function processLinesCollated(text: string, opts: LineOptions, col: CollatorOptions): LineOutcome {
  const { lines, trailingNL } = splitLines(text);
  const linesIn = lines.length;
  if (linesIn === 0) return { result: '', stats: { linesIn: 0, linesOut: 0, removed: 0 } };
  const keys = lines.map((ln) => lineKey(ln, opts));
  const collator = new Intl.Collator(col.locale, {
    usage: 'sort',
    sensitivity: col.sensitivity ?? 'variant',
    numeric: col.numeric ?? false,
  });
  const cmp = (a: string, b: string) => collator.compare(a, b);

  let kept = lines.map((_, i) => i);
  if (opts.dedupe !== 'off') {
    // Kelompokkan indeks yang kuncinya setara menurut Collator lewat
    // salinan terurut (stabil), lalu pilih first/last per kelompok.
    const order = [...kept].sort((a, b) => cmp(keys[a], keys[b]) || a - b);
    const removedIdx = new Set<number>();
    let groupStart = 0;
    for (let i = 1; i <= order.length; i++) {
      if (i === order.length || cmp(keys[order[i]], keys[order[groupStart]]) !== 0) {
        const group = order.slice(groupStart, i);
        let keep = group[0];
        for (const idx of group) keep = opts.dedupe === 'first' ? Math.min(keep, idx) : Math.max(keep, idx);
        for (const idx of group) if (idx !== keep) removedIdx.add(idx);
        groupStart = i;
      }
    }
    kept = kept.filter((i) => !removedIdx.has(i));
  }

  if (opts.sort !== 'off') {
    const dir = opts.sort === 'asc' ? 1 : -1;
    kept = [...kept].sort((a, b) => dir * cmp(keys[a], keys[b]) || a - b);
  }

  const outLines = kept.map((i) => lines[i]);
  let result = outLines.join('\n');
  if (trailingNL && outLines.length > 0) result += '\n';
  return {
    result,
    stats: { linesIn, linesOut: outLines.length, removed: linesIn - outLines.length },
  };
}
