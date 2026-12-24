// Executor pilot WebMCP: 16 tool teks/formulir murni. Input agent adalah
// input tak tepercaya — divalidasi per skema definisi, berplafon masuk dan
// keluar (output ≤1,5 ribu karakter anjuran Chrome). Tanpa rahasia, tanpa
// file, tanpa aksi berdampak.
import defs from './agent-tools.json' with { type: 'json' };
import type { AgentToolDef } from './webmcp-adapter';

export const PILOT_TOOLS = defs.pilot as unknown as AgentToolDef[];
const bySlug = new Map(PILOT_TOOLS.map((d) => [d.slug, d]));

const MAX_TEXT = 20000;
const MAX_OUT = 1200; // ruang untuk field pendamping di JSON hasil

function text(input: Record<string, unknown>, key = 'text'): string {
  const v = input[key];
  if (typeof v !== 'string') throw new Error(`${key} wajib string.`);
  if (v.length > MAX_TEXT) throw new Error(`${key} melebihi plafon ${MAX_TEXT} karakter.`);
  return v;
}
function num(input: Record<string, unknown>, key: string): number {
  const v = input[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${key} wajib angka.`);
  return v;
}
function mode(input: Record<string, unknown>, allowed: string[]): string {
  const v = input.mode;
  if (typeof v !== 'string' || !allowed.includes(v)) throw new Error(`mode harus salah satu: ${allowed.join(', ')}.`);
  return v;
}
function capped(result: string) {
  return {
    result: result.length > MAX_OUT ? result.slice(0, MAX_OUT) : result,
    truncated: result.length > MAX_OUT,
    originalLength: result.length,
  };
}
const round = (n: number) => Math.round(n * 1e10) / 1e10;

const EXECUTORS: Record<string, (input: Record<string, unknown>) => unknown> = {
  'json-format': (input) => {
    const raw = text(input);
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch (e) { throw new Error(`JSON tidak valid: ${(e as Error).message}`); }
    if (input.minify) return capped(JSON.stringify(parsed));
    const indent = input.indent === 'tab' ? '\t' : input.indent === '4' ? 4 : 2;
    return capped(JSON.stringify(parsed, null, indent));
  },
  'case-converter': (input) => {
    const t = text(input); const m = mode(input, ['upper', 'lower', 'title', 'sentence', 'camel', 'snake', 'kebab']);
    const words = t.toLowerCase().split(/[^a-z0-9]+/i).filter(Boolean);
    const out = {
      upper: t.toUpperCase(), lower: t.toLowerCase(),
      title: t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
      sentence: t.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase()),
      camel: words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join(''),
      snake: words.join('_'), kebab: words.join('-'),
    }[m];
    return capped(out);
  },
  'slug-generator': (input) => capped(
    text(input).normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')),
  'word-counter': (input) => {
    const t = text(input);
    const words = t.trim() ? t.trim().split(/\s+/).length : 0;
    return {
      words, characters: t.length,
      charactersNoSpaces: t.replace(/\s/g, '').length,
      sentences: (t.match(/[.!?]+(?=\s|$)/g) ?? []).length,
      paragraphs: t.trim() ? t.trim().split(/\n\s*\n/).length : 0,
      readingMinutes: round(words / 200),
    };
  },
  'remove-duplicate-lines': (input) => {
    const seen = new Set<string>(); const lines: string[] = [];
    for (const line of text(input).split('\n')) {
      const key = input.caseSensitive ? line : line.toLowerCase();
      if (!seen.has(key)) { seen.add(key); lines.push(line); }
    }
    if (input.sort) lines.sort((a, b) => a.localeCompare(b));
    return capped(lines.join('\n'));
  },
  'whitespace-cleaner': (input) => capped(
    text(input).split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim())
      .filter(Boolean).join('\n')),
  'url-encoder': (input) => {
    const t = text(input); const m = mode(input, ['encode', 'decode']);
    try { return capped(m === 'encode' ? encodeURIComponent(t) : decodeURIComponent(t)); }
    catch { throw new Error('Komponen URL tidak valid untuk di-decode.'); }
  },
  'html-entities': (input) => {
    const t = text(input); const m = mode(input, ['encode', 'decode']);
    if (m === 'encode') return capped(t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
    return capped(t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&'));
  },
  'base-encoder-decoder': (input) => {
    const t = text(input); const m = mode(input, ['encode', 'decode']);
    try {
      if (m === 'encode') return capped(btoa(String.fromCharCode(...new TextEncoder().encode(t))));
      const bytes = Uint8Array.from(atob(t.replace(/\s/g, '')), (c) => c.charCodeAt(0));
      return capped(new TextDecoder().decode(bytes));
    } catch { throw new Error('Base64 tidak valid.'); }
  },
  'percentage-calculator': (input) => {
    const m = mode(input, ['percent_of', 'what_percent', 'percent_change']);
    const a = num(input, 'a'); const b = num(input, 'b');
    if (m === 'percent_of') return { result: round((a / 100) * b) };
    if (b === 0 || (m === 'percent_change' && a === 0)) throw new Error('Pembagi tidak boleh nol.');
    return { result: round(m === 'what_percent' ? (a / b) * 100 : ((b - a) / Math.abs(a)) * 100) };
  },
  'margin-markup-calculator': (input) => {
    const cost = num(input, 'cost'); const margin = num(input, 'marginPercent');
    if (cost < 0 || margin < 0 || margin >= 100) throw new Error('cost ≥ 0 dan marginPercent 0–<100.');
    const sellingPrice = cost / (1 - margin / 100);
    return { sellingPrice: round(sellingPrice), profit: round(sellingPrice - cost),
      markupPercent: cost === 0 ? 0 : round(((sellingPrice - cost) / cost) * 100) };
  },
  'aspect-ratio-calculator': (input) => {
    const w = num(input, 'width'); const h = num(input, 'height');
    if (w <= 0 || h <= 0) throw new Error('width dan height harus positif.');
    const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
    const g = Number.isInteger(w) && Number.isInteger(h) ? gcd(w, h) : 1;
    const targetWidth = typeof input.targetWidth === 'number' ? input.targetWidth : null;
    return { ratio: `${w / g}:${h / g}`, decimal: round(w / h),
      targetHeight: targetWidth ? round((targetWidth * h) / w) : null };
  },
  'px-to-rem-converter': (input) => {
    const v = num(input, 'value'); const m = mode(input, ['px_to_rem', 'rem_to_px']);
    const rootPx = typeof input.rootPx === 'number' ? input.rootPx : 16;
    if (rootPx < 1 || rootPx > 100) throw new Error('rootPx harus 1–100.');
    return m === 'px_to_rem'
      ? { result: round(v / rootPx), unit: 'rem' }
      : { result: round(v * rootPx), unit: 'px' };
  },
  'roman-numeral-converter': (input) => {
    const t = text(input).trim().toUpperCase();
    const table: [number, string][] = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],
      [50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
    if (/^\d+$/.test(t)) {
      let n = Number(t);
      if (n < 1 || n > 3999) throw new Error('Bilangan harus 1–3999.');
      let out = '';
      for (const [v, s] of table) while (n >= v) { out += s; n -= v; }
      return { result: out };
    }
    if (!/^[IVXLCDM]+$/.test(t)) throw new Error('Masukkan bilangan 1–3999 atau angka Romawi.');
    const val: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    let total = 0;
    for (let i = 0; i < t.length; i++) total += val[t[i]] < (val[t[i + 1]] ?? 0) ? -val[t[i]] : val[t[i]];
    if (total < 1 || total > 3999) throw new Error('Angka Romawi di luar 1–3999.');
    return { result: String(total) };
  },
  'number-base-converter': (input) => {
    const t = text(input).trim().toLowerCase();
    const from = num(input, 'fromBase'); const to = num(input, 'toBase');
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 2 || from > 36 || to < 2 || to > 36) {
      throw new Error('Basis harus bilangan bulat 2–36.');
    }
    const neg = t.startsWith('-'); const digits = neg ? t.slice(1) : t;
    if (!digits || [...digits].some((c) => parseInt(c, 36) >= from || Number.isNaN(parseInt(c, 36)))) {
      throw new Error(`Digit tidak valid untuk basis ${from}.`);
    }
    let value = 0n;
    for (const c of digits) value = value * BigInt(from) + BigInt(parseInt(c, 36));
    return { result: (neg && value !== 0n ? '-' : '') + value.toString(to) };
  },
  'chmod-calculator': (input) => {
    const bits: Record<string, number> = { none: 0, execute: 1, write: 2, write_execute: 3,
      read: 4, read_execute: 5, read_write: 6, all: 7 };
    const parts = ['owner', 'group', 'others'].map((k) => {
      const v = input[k];
      if (typeof v !== 'string' || !(v in bits)) throw new Error(`${k} tidak valid.`);
      return bits[v];
    });
    const sym = (n: number) => `${n & 4 ? 'r' : '-'}${n & 2 ? 'w' : '-'}${n & 1 ? 'x' : '-'}`;
    return { octal: parts.join(''), symbolic: parts.map(sym).join('') };
  },
};

export async function executePilotTool(slug: string, input: Record<string, unknown>) {
  if (!bySlug.has(slug) || !EXECUTORS[slug]) throw new Error(`Tool pilot tidak dikenal: ${slug}`);
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Input wajib objek JSON.');
  return EXECUTORS[slug](input);
}
