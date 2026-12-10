// Syntax highlighter ringan (tanpa library) — murni, tanpa DOM,
// supaya tokenizer bisa dites Node (RETRO-4). workspace.ts me-re-export.

export type HighlightLang = 'json' | 'go' | 'ts' | 'xml' | 'sql' | 'yaml' | 'toml';
const GO_KEYWORDS = new Set('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var'.split(' '));
const TS_KEYWORDS = new Set('const let var function return if else for while do switch case break continue class extends implements interface type enum import from export default new typeof instanceof in of try catch finally throw async await true false null undefined this super void delete'.split(' '));

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// highlightCode: tokenizer per karakter — string dulu, lalu komentar,
// angka, kata kunci. Output HTML yang sudah di-escape (aman disuntik).
const SQL_KEYWORDS = new Set('select from where join on and or not in is null as distinct union all intersect except limit offset fetch rows only insert update delete set values into create table view index drop alter add column primary key foreign references check default constraint case when then else end between like ilike exists any some cast asc desc nulls first last returning conflict do nothing excluded window over partition filter within'.split(' '));
const SQL_PHRASES = ['left outer join', 'right outer join', 'full outer join', 'left join', 'right join', 'inner join', 'outer join', 'full join', 'cross join', 'group by', 'order by', 'insert into', 'delete from', 'create table', 'primary key', 'union all', 'is not null', 'is null', 'not null'];

// --- YAML/TOML: tokenizer per baris (kunci, nilai, komentar) ---

// Pisahkan komentar (# di luar kutip, didahului spasi/awal) dari isi baris.
function splitHashComment(line: string): [string, string] {
  let q = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q && line[i - 1] !== '\\') q = ''; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return [line.slice(0, i), line.slice(i)];
  }
  return [line, ''];
}

// Warnai nilai skalar YAML/TOML: string kutip, bool/null, angka/tanggal,
// jangkar/alias/tag YAML (&x, *x, !!str). Sisanya polos.
function highlightScalar(text: string): string {
  let out = '';
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (c === '"' || c === "'") {
      const triple = text.startsWith(c.repeat(3), i);
      let j = i + (triple ? 3 : 1);
      while (j < n) {
        if (c === '"' && text[j] === '\\') { j += 2; continue; }
        if (triple ? text.startsWith(c.repeat(3), j) : text[j] === c) break;
        if (!triple && text[j] === '\n') break;
        j++;
      }
      j = Math.min(n, j + (triple ? 3 : 1));
      out += `<span class="tok-str">${esc(text.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    if (/[0-9]/.test(c) || ((c === '-' || c === '+') && /[0-9]/.test(text[i + 1] ?? ''))) {
      let j = i + 1;
      while (j < n && /[0-9a-fA-FxXoObB._:eE+-]/.test(text[j])) j++;
      // Jangan telan tanda +/- di tengah ekspresi (mis. rentang) selain eksponen.
      while (j > i + 1 && (text[j - 1] === '+' || text[j - 1] === '-') && !/[eE]/.test(text[j - 2])) j--;
      out += `<span class="tok-num">${esc(text.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_-]/.test(text[j])) j++;
      const word = text.slice(i, j);
      const low = word.toLowerCase();
      out += ['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'nan', 'inf'].includes(low)
        ? `<span class="tok-bool">${esc(word)}</span>` : esc(word);
      i = j;
      continue;
    }
    if ((c === '&' || c === '*' || c === '!') && /[A-Za-z!]/.test(text[i + 1] ?? '')) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_!-]/.test(text[j])) j++;
      out += `<span class="tok-kw">${esc(text.slice(i, j))}</span>`;
      i = j;
      continue;
    }
    out += esc(c);
    i++;
  }
  return out;
}

function highlightYaml(code: string): string {
  return code.split('\n').map((line) => {
    const [body, comment] = splitHashComment(line);
    const com = comment ? `<span class="tok-com">${esc(comment)}</span>` : '';
    if (/^\s*(---|\.\.\.)\s*$/.test(body)) return `<span class="tok-kw">${esc(body)}</span>${com}`;
    const m = body.match(/^(\s*(?:-\s+)?)("[^"]*"|'[^']*'|[^\s:#][^:#]*?)(:)(\s.*)?$/);
    if (m) return `${esc(m[1])}<span class="tok-key">${esc(m[2])}</span>${esc(m[3])}${highlightScalar(m[4] ?? '')}${com}`;
    return highlightScalar(body) + com;
  }).join('\n');
}

function highlightToml(code: string): string {
  return code.split('\n').map((line) => {
    const [body, comment] = splitHashComment(line);
    const com = comment ? `<span class="tok-com">${esc(comment)}</span>` : '';
    const table = body.match(/^(\s*)(\[\[?[^\]]*\]\]?)(\s*)$/);
    if (table) return `${esc(table[1])}<span class="tok-key">${esc(table[2])}</span>${esc(table[3])}${com}`;
    const m = body.match(/^(\s*)("[^"]*"|'[^']*'|[A-Za-z0-9_.-]+)(\s*=\s*)(.*)$/);
    if (m) return `${esc(m[1])}<span class="tok-key">${esc(m[2])}</span>${esc(m[3])}${highlightScalar(m[4])}${com}`;
    return highlightScalar(body) + com;
  }).join('\n');
}

export function highlightCode(code: string, lang: HighlightLang): string {
  if (lang === 'yaml') return highlightYaml(code);
  if (lang === 'toml') return highlightToml(code);
  const keywords = lang === 'go' ? GO_KEYWORDS : lang === 'ts' ? TS_KEYWORDS : null;
  let out = '';
  let i = 0;
  const n = code.length;
  const push = (cls: string, text: string) => {
    out += cls ? `<span class="${cls}">${esc(text)}</span>` : esc(text);
  };
  while (i < n) {
    const c = code[i];
    // --- SQL: komentar -- /* */, string '...' ('' = kutip lolos),
    // identifier terkutip "..." / `...` sebagai kunci ---
    if (lang === 'sql') {
      if (code.startsWith('--', i)) {
        const end = code.indexOf('\n', i);
        const j = end === -1 ? n : end;
        push('tok-com', code.slice(i, j));
        i = j;
        continue;
      }
      if (c === "'") {
        let j = i + 1;
        while (j < n) {
          if (code[j] === "'" && code[j + 1] === "'") { j += 2; continue; }
          if (code[j] === "'" || code[j] === '\n') break;
          j++;
        }
        if (j < n && code[j] === "'") j++;
        push('tok-str', code.slice(i, j));
        i = j;
        continue;
      }
      if (c === '"' || c === '`') {
        let j = i + 1;
        while (j < n && code[j] !== c && code[j] !== '\n') j++;
        if (j < n) j++;
        push('tok-key', code.slice(i, j));
        i = j;
        continue;
      }
    }
    // --- XML: komentar, nama tag (tok-key), nilai atribut (tok-str) ---
    if (lang === 'xml') {
      if (code.startsWith('<!--', i)) {
        const end = code.indexOf('-->', i + 4);
        const j = end === -1 ? n : end + 3;
        push('tok-com', code.slice(i, j));
        i = j;
        continue;
      }
      if (c === '<') {
        let j = i + 1;
        if (code[j] === '/' || code[j] === '?' || code[j] === '!') j++;
        const nameStart = j;
        while (j < n && /[A-Za-z0-9_:.\-]/.test(code[j])) j++;
        push('', code.slice(i, nameStart));
        if (j > nameStart) push('tok-key', code.slice(nameStart, j));
        i = j;
        continue;
      }
      if (c === '"') {
        let j = i + 1;
        while (j < n && code[j] !== '"' && code[j] !== '\n') j++;
        if (j < n) j++;
        push('tok-str', code.slice(i, j));
        i = j;
        continue;
      }
      // Teks di antara tag: sampai '<' berikutnya.
      let j = i;
      while (j < n && code[j] !== '<' && code[j] !== '"') j++;
      push('', code.slice(i, j));
      i = j;
      continue;
    }
    // String "..." (dan `...` untuk Go/TS, '...' untuk TS char literal)
    if (c === '"' || c === '`' || (c === "'" && lang === 'ts')) {
      const q = c;
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') { j += 2; continue; }
        if (code[j] === q) break;
        if (q !== '`' && code[j] === '\n') break;
        j++;
      }
      if (j < n) j++;
      const text = code.slice(i, j);
      // JSON: string yang diikuti ':' adalah kunci objek.
      let cls = 'tok-str';
      if (lang === 'json') {
        let k = j;
        while (k < n && /\s/.test(code[k])) k++;
        if (code[k] === ':') cls = 'tok-key';
      }
      push(cls, text);
      i = j;
      continue;
    }
    // Komentar // dan /* */ (Go/TS)
    if (((c === '/' && code[i + 1] === '/') && lang !== 'sql') || (c === '/' && code[i + 1] === '*')) {
      const end = code[i + 1] === '/' ? code.indexOf('\n', i) : code.indexOf('*/', i);
      const j = end === -1 ? n : code[i + 1] === '/' ? end : end + 2;
      push('tok-com', code.slice(i, j));
      i = j;
      continue;
    }
    // Angka
    if ((c >= '0' && c <= '9') || (c === '-' && code[i + 1] >= '0' && code[i + 1] <= '9')) {
      let j = i;
      if (code[j] === '-') j++;
      while (j < n && /[0-9a-fA-FxX._eE+-]/.test(code[j]) && !(code[j] === '+' || code[j] === '-') || (j > i && (code[j] === '+' || code[j] === '-') && (code[j - 1] === 'e' || code[j - 1] === 'E'))) j++;
      push('tok-num', code.slice(i, j));
      i = j;
      continue;
    }
    // Kata / identifier
    if (/[A-Za-z_$]/.test(c)) {
      if (lang === 'sql') {
        const rest = code.slice(i).toLowerCase();
        const phrase = SQL_PHRASES.find((p) => rest.startsWith(p) && !/[a-z0-9_$]/.test(rest[p.length] ?? ''));
        if (phrase) { push('tok-kw', code.slice(i, i + phrase.length)); i += phrase.length; continue; }
      }
      let j = i;
      while (j < n && /[A-Za-z0-9_$]/.test(code[j])) j++;
      const word = code.slice(i, j);
      const low = word.toLowerCase();
      if (keywords?.has(word) || (lang === 'sql' && SQL_KEYWORDS.has(low))) push('tok-kw', word);
      else if (low === 'true' || low === 'false' || low === 'null') push('tok-bool', word);
      else push('', word);
      i = j;
      continue;
    }
    push('', c);
    i++;
  }
  return out;
}
