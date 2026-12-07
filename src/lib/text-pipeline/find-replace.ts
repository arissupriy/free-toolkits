// Engine JS tool #74: mode JavaScript (RegExp penuh) + mode Literal.
// Logika murni — dijalankan di Worker (text-replace-worker.ts) agar
// pola ReDoS tidak membekukan UI (Jebakan 10); client menerapkan
// watchdog + tombol batal. Ekspansi $ mengikuti GetSubstitution
// ECMA-262 persis ($$, $&, $`, $', $n/$nn, $<name>) — dibuktikan
// setara String.replace bawaan oleh tes Node. Bandingkan mode RE2
// (Wasm): $& TIDAK diperluas di sana (Jebakan 9).
export interface ReplaceSample {
  match: string;
  replacement: string;
}

export interface ReplaceOutcome {
  result: string;
  matches: number;
  samples: ReplaceSample[];
}

const MAX_SAMPLES = 3;

function truncateRunes(s: string, max: number): string {
  const chars = [...s];
  return chars.length <= max ? s : chars.slice(0, max).join('') + '…';
}

// getSubstitution: implementasi ECMA-262 GetSubstitution.
// captures[i] boleh undefined (grup tidak ikut) -> string kosong.
export function getSubstitution(
  matched: string,
  input: string,
  position: number,
  captures: Array<string | undefined>,
  namedCaptures: Record<string, string | undefined> | undefined,
  replacement: string,
): string {
  const tailPos = position + matched.length;
  let out = '';
  let i = 0;
  while (i < replacement.length) {
    const ch = replacement[i];
    if (ch !== '$' || i + 1 >= replacement.length) {
      out += ch;
      i++;
      continue;
    }
    const next = replacement[i + 1];
    if (next === '$') {
      out += '$';
      i += 2;
    } else if (next === '&') {
      out += matched;
      i += 2;
    } else if (next === '`') {
      out += input.slice(0, position);
      i += 2;
    } else if (next === "'") {
      out += input.slice(tailPos);
      i += 2;
    } else if (next === '<') {
      if (namedCaptures === undefined) {
        out += '$<';
        i += 2;
        continue;
      }
      const gt = replacement.indexOf('>', i + 2);
      if (gt === -1) {
        out += '$<';
        i += 2;
        continue;
      }
      const name = replacement.slice(i + 2, gt);
      const value = namedCaptures[name];
      out += value === undefined ? '' : value;
      i = gt + 1;
    } else if (next >= '0' && next <= '9') {
      const firstDigit = next.charCodeAt(0) - 48;
      let groupIndex = 0;
      let advance = 0;
      if (i + 2 < replacement.length) {
        const second = replacement[i + 2];
        if (second >= '0' && second <= '9') {
          const nn = firstDigit * 10 + (second.charCodeAt(0) - 48);
          if (nn >= 1 && nn <= captures.length) {
            groupIndex = nn;
            advance = 3;
          }
        }
      }
      if (groupIndex === 0 && firstDigit >= 1 && firstDigit <= captures.length) {
        groupIndex = firstDigit;
        advance = 2;
      }
      if (groupIndex === 0) {
        out += '$'; // $ diikuti digit yang bukan grup sah -> literal
        i += 1;
      } else {
        const value = captures[groupIndex - 1];
        out += value === undefined ? '' : value;
        i += advance;
      }
    } else {
      out += '$';
      i += 1;
    }
  }
  return out;
}

export interface JsReplaceOptions {
  pattern: string;
  replacement: string;
  /** subset dari "imsu" (tanpa g — mode massal selalu global). */
  flags: string;
  wholeWord?: boolean;
}

// jsRegexReplace: replace-all dengan RegExp JS. Melempar Error
// berbahasa Indonesia untuk pola kosong/tidak valid.
export function jsRegexReplace(input: string, opts: JsReplaceOptions): ReplaceOutcome {
  if (!opts.pattern) throw new Error('Pola regex kosong — tulis pola dulu.');
  const clean = [...new Set(opts.flags.replace(/[^imsu]/g, ''))].join('');
  const effective = opts.wholeWord ? `\\b(?:${opts.pattern})\\b` : opts.pattern;
  let re: RegExp;
  try {
    re = new RegExp(effective, clean + 'g');
  } catch (e) {
    throw new Error(`Pola tidak valid: ${e instanceof Error ? e.message : String(e)}`);
  }
  let result = '';
  let lastEnd = 0;
  let matches = 0;
  const samples: ReplaceSample[] = [];
  let m: RegExpExecArray | null;
  re.lastIndex = 0;
  while ((m = re.exec(input)) !== null) {
    matches++;
    const expanded = getSubstitution(m[0], input, m.index, m.slice(1) as Array<string | undefined>, m.groups, opts.replacement);
    result += input.slice(lastEnd, m.index) + expanded;
    lastEnd = m.index + m[0].length;
    if (samples.length < MAX_SAMPLES) {
      samples.push({ match: truncateRunes(m[0], 200), replacement: truncateRunes(expanded, 200) });
    }
    if (m[0] === '') {
      // Match kosong tidak memajukan lastIndex secara otomatis pada
      // pola yang bisa cocok kosong di posisi yang sama.
      re.lastIndex++;
      if (re.lastIndex > input.length) {
        result += input.slice(lastEnd);
        lastEnd = input.length;
        break;
      }
    }
  }
  result += input.slice(lastEnd);
  return { result, matches, samples };
}

// Jalur cadangan case-insensitive untuk teks yang panjangnya berubah
// saat dilipat huruf: bandingkan lipatan (toLowerCase) per code point.
function literalReplaceFolded(input: string, opts: LiteralReplaceOptions): ReplaceOutcome {
  const cps: Array<{ ch: string; start: number; fold: string }> = [];
  let offset = 0;
  for (const ch of input) {
    cps.push({ ch, start: offset, fold: ch.toLowerCase() });
    offset += ch.length;
  }
  const ndlFolds = [...opts.needle].map((ch) => ch.toLowerCase());
  let result = '';
  let lastEnd = 0;
  let matches = 0;
  const samples: ReplaceSample[] = [];
  let i = 0;
  while (i + ndlFolds.length <= cps.length) {
    let hit = true;
    for (let k = 0; k < ndlFolds.length; k++) {
      if (cps[i + k].fold !== ndlFolds[k]) {
        hit = false;
        break;
      }
    }
    if (hit) {
      const startUnit = cps[i].start;
      const endUnit = cps[i + ndlFolds.length - 1].start + cps[i + ndlFolds.length - 1].ch.length;
      if (opts.wholeWord && (isWordAt(input, startUnit - 1) || isWordAt(input, endUnit))) {
        i++;
        continue;
      }
      matches++;
      result += input.slice(lastEnd, startUnit) + opts.replacement;
      lastEnd = endUnit;
      if (samples.length < MAX_SAMPLES) {
        samples.push({
          match: truncateRunes(input.slice(startUnit, endUnit), 200),
          replacement: truncateRunes(opts.replacement, 200),
        });
      }
      i += ndlFolds.length;
    } else {
      i++;
    }
  }
  result += input.slice(lastEnd);
  return { result, matches, samples };
}

export interface LiteralReplaceOptions {
  needle: string;
  replacement: string;
  caseSensitive?: boolean;
  wholeWord?: boolean;
}

const WORD_CHAR = /[\p{L}\p{N}_]/u;

function isWordAt(input: string, index: number): boolean {
  if (index < 0 || index >= input.length) return false;
  // Mundur melewati surrogate pair bila perlu.
  let start = index;
  const code = input.charCodeAt(index);
  if (code >= 0xdc00 && code <= 0xdfff && index > 0) start = index - 1;
  const ch = String.fromCodePoint(input.codePointAt(start) ?? 0);
  return WORD_CHAR.test(ch);
}

// literalReplace: pencarian teks polos. Teks pengganti dipakai APA
// ADANYA — $ tidak punya arti khusus di mode ini (dilabeli di UI).
// Case-insensitive: jalur cepat indexOf atas salinan lowercase bila
// panjangnya sama; bila toLowerCase mengubah panjang string (kasus
// langka seperti İ -> i + U+0307), jalur cadangan membandingkan
// lipatan per code point agar indeks tidak bergeser.
export function literalReplace(input: string, opts: LiteralReplaceOptions): ReplaceOutcome {
  const needle = opts.needle;
  if (!needle) throw new Error('Teks pencarian kosong — tulis teks yang dicari dulu.');
  const caseSensitive = opts.caseSensitive ?? true;
  if (!caseSensitive && input.toLowerCase().length !== input.length) {
    return literalReplaceFolded(input, opts);
  }
  const hay = caseSensitive ? input : input.toLowerCase();
  const ndl = caseSensitive ? needle : needle.toLowerCase();
  let result = '';
  let lastEnd = 0;
  let matches = 0;
  const samples: ReplaceSample[] = [];
  let pos = 0;
  while (pos <= hay.length - ndl.length) {
    const idx = hay.indexOf(ndl, pos);
    if (idx === -1) break;
    if (opts.wholeWord && (isWordAt(input, idx - 1) || isWordAt(input, idx + ndl.length))) {
      pos = idx + 1;
      continue;
    }
    matches++;
    result += input.slice(lastEnd, idx) + opts.replacement;
    lastEnd = idx + needle.length;
    if (samples.length < MAX_SAMPLES) {
      samples.push({
        match: truncateRunes(input.slice(idx, idx + needle.length), 200),
        replacement: truncateRunes(opts.replacement, 200),
      });
    }
    pos = idx + ndl.length;
  }
  result += input.slice(lastEnd);
  return { result, matches, samples };
}
