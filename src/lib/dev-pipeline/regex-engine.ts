// Regex engine JS (#47 mode ECMAScript) — logika murni yang bisa diuji
// di Node dan dipakai regex-worker.ts. Posisi start/end dalam unit
// UTF-16 (indeks string JS) agar cocok dengan textarea/highlighter.
// Flag 'd' (indices) ditambahkan internal untuk posisi capture group.
export interface RegexGroup {
  start: number;
  end: number;
  text: string;
}

export interface RegexMatch {
  start: number;
  end: number;
  text: string;
  groups: (RegexGroup | null)[];
}

export interface RegexExecResult {
  matches: RegexMatch[];
  count: number;
  replaced?: string;
}

// compileRegex membangun RegExp dengan flag d internal. Melempar
// Error berbahasa Indonesia bila pola kosong atau tidak valid.
export function compileRegex(pattern: string, flags: string): RegExp {
  if (!pattern.trim()) throw new Error('Pola regex kosong — tulis pola dulu.');
  const clean = flags.replace(/[^gimsuy]/g, '').replace(/d/g, '');
  try {
    return new RegExp(pattern, clean + 'd');
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`Pola regex tidak valid: ${msg}`);
  }
}

// execJsRegex menjalankan pola pada input. replaceMode=true: kembalikan
// teks hasil replace (referensi grup $1, $2, ... ala JS).
export function execJsRegex(
  pattern: string,
  flags: string,
  input: string,
  replace: string,
  replaceMode: boolean,
): RegexExecResult {
  const re = compileRegex(pattern, flags);
  const global = flags.includes('g');

  if (replaceMode) {
    // String.replace memakai flag yang sama (g = semua, tanpa g = pertama).
    const replaced = input.replace(re, replace);
    // Hitung match yang sebenarnya diganti lewat exec loop.
    let n = 0;
    const probe = compileRegex(pattern, flags);
    let m: RegExpExecArray | null;
    probe.lastIndex = 0;
    while ((m = probe.exec(input)) !== null) {
      n++;
      if (!global) break;
      if (m[0] === '') probe.lastIndex++;
      if (probe.lastIndex > input.length) break;
    }
    return { matches: [], count: n, replaced };
  }

  const matches: RegexMatch[] = [];
  re.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input)) !== null) {
    const indices = (m as RegExpExecArray & { indices?: [number, number][] }).indices;
    const groups: (RegexGroup | null)[] = [];
    if (indices) {
      for (let i = 0; i < indices.length; i++) {
        const g = indices[i];
        groups.push(g === undefined ? null : { start: g[0], end: g[1], text: input.slice(g[0], g[1]) });
      }
    } else {
      // Fallback bila flag d tidak didukung: grup tanpa posisi.
      for (let i = 0; i < m.length; i++) {
        groups.push(m[i] === undefined ? null : { start: -1, end: -1, text: m[i] });
      }
    }
    matches.push({ start: m.index, end: m.index + m[0].length, text: m[0], groups });
    if (!global) break;
    // Match kosong tidak memajukan lastIndex — majukan manual agar
    // tidak infinite loop (RegExp.exec sudah melakukannya di ES6+, tapi
    // pertahanan eksplisit lebih aman).
    if (m[0] === '') re.lastIndex++;
    if (re.lastIndex > input.length) break;
  }
  return { matches, count: matches.length };
}
