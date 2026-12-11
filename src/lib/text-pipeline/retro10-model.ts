// RETRO-10: model presentasi murni teks B — hanya menurunkan tampilan
// dari input+hasil engine yang sudah ada. Kontrak engine/Wasm beku
// (R-05), fidelitas byte utuh (R-07): tidak ada fungsi di sini yang
// menghasilkan teks hasil baru untuk disalin/diunduh; salin/unduh tetap
// memakai string hasil engine persis.
//
// find-and-replace: posisi <mark> diturunkan ulang di sisi presentasi
// lalu DIBUKTIKAN — rekonstruksi input+span+pengganti harus sama persis
// dengan hasil engine. Gagal bukti (sintaks RE2 yang tak setara JS,
// pola lambat, input besar) → null dan UI jatuh ke daftar sampel lama
// dengan catatan jujur, bukan sorotan yang mungkin salah.
import { getSubstitution } from './find-replace.ts';
import { splitLines, lineKey, type LineOptions } from './lines-js.ts';

export interface MarkSpan { start: number; end: number; match: string; replacement: string }
export interface MarkSegment { text: string; kind: 'plain' | 'match' | 'replacement' }

const MAX_SPANS = 2000;

// goExpand: sintaks Expand Go untuk pembuktian mode RE2 ($1, ${nama},
// $nama, $$ = $ literal; $& BUKAN token → literal, sesuai engine).
export function goExpand(template: string, captures: Array<string | undefined>,
  named: Record<string, string | undefined> | undefined): string {
  let out = '';
  for (let i = 0; i < template.length; i++) {
    if (template[i] !== '$' || i + 1 >= template.length) { out += template[i]; continue; }
    const rest = template.slice(i + 1);
    if (rest[0] === '$') { out += '$'; i++; continue; }
    let name = '';
    let adv = 0;
    if (rest[0] === '{') {
      const close = rest.indexOf('}');
      if (close > 1 && /^[A-Za-z0-9_]+$/.test(rest.slice(1, close))) { name = rest.slice(1, close); adv = close + 1; }
    } else {
      const m = rest.match(/^[A-Za-z0-9_]+/);
      if (m) { name = m[0]; adv = m[0].length; }
    }
    if (!name) { out += '$'; continue; } // mis. $& → literal apa adanya
    i += adv;
    if (/^\d+$/.test(name)) {
      const idx = Number(name);
      out += idx >= 1 && idx <= captures.length ? (captures[idx - 1] ?? '') : '';
    } else {
      out += named?.[name] ?? '';
    }
  }
  return out;
}

function spansFromRegex(input: string, re: RegExp,
  expand: (m: RegExpExecArray) => string): MarkSpan[] | null {
  const spans: MarkSpan[] = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input)) !== null) {
    spans.push({ start: m.index, end: m.index + m[0].length, match: m[0], replacement: expand(m) });
    if (spans.length > MAX_SPANS) return null;
    if (m[0] === '') { re.lastIndex++; if (re.lastIndex > input.length) break; }
  }
  return spans;
}

function reconstruct(input: string, spans: MarkSpan[]): string {
  let out = '';
  let last = 0;
  for (const s of spans) { out += input.slice(last, s.start) + s.replacement; last = s.end; }
  return out + input.slice(last);
}

export interface DeriveOptions {
  engine: 're2' | 'javascript' | 'literal';
  pattern: string;
  replacement: string;
  flags: string;
  wholeWord: boolean;
  caseSensitive: boolean;
  /** Hasil engine — pembuktian rekonstruksi wajib sama persis. */
  result: string;
  matches: number;
}

// deriveMarkSpans: span terbukti atau null. Pemanggil wajib membatasi
// ukuran input + waktu engine sebelum memanggil (pola JS lambat tidak
// boleh diulang di main thread).
export function deriveMarkSpans(input: string, o: DeriveOptions): MarkSpan[] | null {
  if (!o.pattern || o.matches > MAX_SPANS) return null;
  let spans: MarkSpan[] | null = null;
  try {
    if (o.engine === 'literal') {
      const hay = o.caseSensitive ? input : input.toLowerCase();
      const ndl = o.caseSensitive ? o.pattern : o.pattern.toLowerCase();
      if (hay.length !== input.length) return null; // lipatan mengubah panjang (İ)
      spans = [];
      let pos = 0;
      const word = /[\p{L}\p{N}_]/u;
      while (pos <= hay.length - ndl.length) {
        const idx = hay.indexOf(ndl, pos);
        if (idx === -1) break;
        if (o.wholeWord && (word.test(input[idx - 1] ?? '') || word.test(input[idx + ndl.length] ?? ''))) { pos = idx + 1; continue; }
        spans.push({ start: idx, end: idx + ndl.length, match: input.slice(idx, idx + ndl.length), replacement: o.replacement });
        if (spans.length > MAX_SPANS) return null;
        pos = idx + ndl.length;
      }
    } else if (o.engine === 'javascript') {
      const clean = [...new Set(o.flags.replace(/[^imsu]/g, ''))].join('');
      const eff = o.wholeWord ? `\\b(?:${o.pattern})\\b` : o.pattern;
      spans = spansFromRegex(input, new RegExp(eff, clean + 'g'),
        (m) => getSubstitution(m[0], input, m.index, m.slice(1) as Array<string | undefined>, m.groups, o.replacement));
    } else {
      // RE2 → JS seperlunya: (?P<nama>…) dan kelas POSIX umum; sisanya
      // dibiarkan — pembuktian rekonstruksi yang memutuskan sah/tidak.
      let pat = o.pattern.replace(/\(\?P<([A-Za-z0-9_]+)>/g, '(?<$1>');
      const posix: Record<string, string> = {
        alpha: 'A-Za-z', digit: '0-9', alnum: 'A-Za-z0-9', space: '\\s',
        upper: 'A-Z', lower: 'a-z', xdigit: 'A-Fa-f0-9', word: 'A-Za-z0-9_',
      };
      pat = pat.replace(/\[:(\^?)([a-z]+):\]/g, (whole, neg, name) =>
        posix[name] ? (neg ? `[^${posix[name]}]` : `[${posix[name]}]`) : whole);
      const flags = [...new Set(o.flags.replace(/[^ims]/g, ''))].join('') + (pat.includes('\\p{') ? 'u' : '');
      const eff = o.wholeWord ? `\\b(?:${pat})\\b` : pat;
      spans = spansFromRegex(input, new RegExp(eff, flags + 'g'),
        (m) => goExpand(o.replacement, m.slice(1) as Array<string | undefined>, m.groups));
    }
  } catch { return null; }
  if (!spans || spans.length !== o.matches) return null;
  return reconstruct(input, spans) === o.result ? spans : null;
}

// markSegments: potong teks sumber (kind match) atau teks hasil
// (kind replacement) menurut span terbukti. cap membatasi render.
export function markSegments(input: string, spans: MarkSpan[],
  view: 'source' | 'result', cap = 20000): { segments: MarkSegment[]; truncated: boolean } {
  const segments: MarkSegment[] = [];
  let used = 0;
  let last = 0;
  const push = (text: string, kind: MarkSegment['kind']): boolean => {
    if (!text) return true;
    if (used + text.length > cap) {
      const room = cap - used;
      if (room > 0) segments.push({ text: text.slice(0, room), kind });
      return false;
    }
    segments.push({ text, kind });
    used += text.length;
    return true;
  };
  for (const s of spans) {
    if (!push(input.slice(last, s.start), 'plain')) return { segments, truncated: true };
    if (!push(view === 'source' ? s.match : s.replacement, view === 'source' ? 'match' : 'replacement')) {
      return { segments, truncated: true };
    }
    last = s.end;
  }
  if (!push(input.slice(last), 'plain')) return { segments, truncated: true };
  return { segments, truncated: false };
}

// --- remove-duplicate-lines: kelompok duplikat dari input+opsi ---
export interface DupGroup {
  line: string; count: number; positions: number[]; keptPosition: number | null;
}
export function duplicateGroups(text: string, opts: LineOptions,
  cmp?: (a: string, b: string) => number): DupGroup[] {
  const { lines } = splitLines(text);
  const groups: DupGroup[] = [];
  const byKey = new Map<string, DupGroup>();
  lines.forEach((line, i) => {
    const key = lineKey(line, opts);
    let g = cmp ? groups.find((x) => cmp(lineKey(x.line, opts), key) === 0) : byKey.get(key);
    if (!g) {
      g = { line, count: 0, positions: [], keptPosition: null };
      groups.push(g);
      if (!cmp) byKey.set(key, g);
    }
    g.count++;
    g.positions.push(i + 1);
  });
  for (const g of groups) {
    g.keptPosition = opts.dedupe === 'first' ? g.positions[0]
      : opts.dedupe === 'last' ? g.positions[g.positions.length - 1] : null;
  }
  return groups.filter((g) => g.count > 1).sort((a, b) => b.count - a.count || a.positions[0] - b.positions[0]);
}
export function occurrenceCounts(text: string, opts: LineOptions,
  cmp?: (a: string, b: string) => number): Map<string, number> {
  const { lines } = splitLines(text);
  const map = new Map<string, number>();
  for (const line of lines) {
    const key = lineKey(line, opts);
    if (cmp) {
      const hit = [...map.keys()].find((k) => cmp(k, key) === 0);
      map.set(hit ?? key, (map.get(hit ?? key) ?? 0) + 1);
    } else map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

// --- prefix-suffix: belah baris berubah menjadi kepala/isi/ekor ---
export interface AffixRow { before: string; after: string; changed: boolean; head: string; core: string; tail: string }
export function affixRows(input: string, result: string, prefix: string, suffix: string): AffixRow[] {
  const a = splitLines(input).lines;
  const b = splitLines(result).lines;
  if (a.length !== b.length) return [];
  return a.map((before, i) => {
    const after = b[i];
    const changed = after !== before;
    let head = '';
    let tail = '';
    let core = after;
    if (changed && after.endsWith(before + suffix) && before !== '') {
      head = after.slice(0, after.length - before.length - suffix.length);
      core = before;
      tail = suffix;
    } else if (changed && prefix && after.startsWith(prefix)) {
      head = prefix; core = after.slice(prefix.length);
    }
    return { before, after, changed, head, core, tail };
  });
}

// --- string-escape: token escape untuk pewarnaan presentasi ---
export interface EscapeToken { text: string; kind: 'plain' | 'escape' | 'entity' | 'quote' }
const ESCAPE_RE = /\\(?:u\{[0-9A-Fa-f]+\}|u[0-9A-Fa-f]{4}|x[0-9A-Fa-f]{2}|[0-7]{1,3}|.)|&(?:#x[0-9A-Fa-f]+|#\d+|[A-Za-z][A-Za-z0-9]+);|''/g;
export function escapeTokens(result: string): EscapeToken[] {
  const tokens: EscapeToken[] = [];
  let last = 0;
  for (const m of result.matchAll(ESCAPE_RE)) {
    const idx = m.index ?? 0;
    if (idx > last) tokens.push({ text: result.slice(last, idx), kind: 'plain' });
    tokens.push({ text: m[0], kind: m[0].startsWith('&') ? 'entity' : 'escape' });
    last = idx + m[0].length;
  }
  if (last < result.length) tokens.push({ text: result.slice(last), kind: 'plain' });
  // Kutip pembungkus literal utuh (Go) ditandai terpisah.
  if (tokens.length > 1 && result.length > 1 && (result[0] === '"' || result[0] === '`' || result[0] === "'")
    && result[result.length - 1] === result[0]) {
    const first = tokens[0];
    const lastT = tokens[tokens.length - 1];
    if (first.kind === 'plain' && first.text.startsWith(result[0])) {
      tokens.splice(0, 1, { text: result[0], kind: 'quote' },
        ...(first.text.length > 1 ? [{ text: first.text.slice(1), kind: 'plain' as const }] : []));
    }
    const lt = tokens[tokens.length - 1];
    if (lt.kind === 'plain' && lt.text.endsWith(result[0]) && tokens.length > 1) {
      tokens.splice(tokens.length - 1, 1,
        ...(lt.text.length > 1 ? [{ text: lt.text.slice(0, -1), kind: 'plain' as const }] : []),
        { text: result[0], kind: 'quote' });
    }
    void lastT;
  }
  return tokens.filter((t) => t.text !== '');
}
export function escapeTokenCounts(tokens: EscapeToken[]): Array<{ token: string; count: number }> {
  const map = new Map<string, number>();
  for (const t of tokens) if (t.kind === 'escape' || t.kind === 'entity') map.set(t.text, (map.get(t.text) ?? 0) + 1);
  return [...map.entries()].map(([token, count]) => ({ token, count }))
    .sort((a, b) => b.count - a.count || a.token.localeCompare(b.token));
}

// --- text-reverser: satuan chip per mode (presentasi saja) ---
export function chipUnits(text: string, mode: 'all' | 'lines' | 'words' | 'flip', locale = 'id'): string[] {
  if (mode === 'lines') return splitLines(text).lines;
  const gran = mode === 'words' ? 'word' : 'grapheme';
  const segs = Array.from(new Intl.Segmenter(locale, { granularity: gran }).segment(text), (s) => s.segment);
  return mode === 'words' ? segs.filter((s) => s.trim() !== '') : segs;
}
