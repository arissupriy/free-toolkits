// Model murni pohon JSON + tabel field→tipe + klausa SQL (RETRO-4).
// Tanpa DOM supaya bisa dites Node; rendering di workspace.ts:initJsonTree.

export type TreeKind = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

export interface TreeNode {
  key: string; // kunci objek / indeks array / '' untuk root
  path: string; // JSON Pointer (RFC 6901); '' = root
  kind: TreeKind;
  badge: '@attr' | '#text' | null; // konvensi json-xml
  count: number; // jumlah anak (container), 0 untuk daun
  preview: string; // pratinjau nilai daun / ringkasan container
  children: TreeNode[];
}

const escSeg = (s: string) => s.replace(/~/g, '~0').replace(/\//g, '~1');
const unescSeg = (s: string) => s.replace(/~1/g, '/').replace(/~0/g, '~');

export function parsePointer(path: string): string[] {
  if (!path) return [];
  return path.split('/').slice(1).map(unescSeg);
}

export function resolvePointer(value: unknown, path: string): unknown {
  let cur: unknown = value;
  for (const seg of parsePointer(path)) {
    if (Array.isArray(cur)) cur = cur[Number(seg)];
    else if (cur !== null && typeof cur === 'object') cur = (cur as Record<string, unknown>)[seg];
    else return undefined;
    if (cur === undefined) return undefined;
  }
  return cur;
}

// Path semua leluhur (termasuk root '') — untuk membuka lipatan ke node.
export function ancestorPaths(path: string): string[] {
  const segs = parsePointer(path);
  const out = [''];
  for (let i = 0; i < segs.length - 1; i++) out.push('/' + segs.slice(0, i + 1).map(escSeg).join('/'));
  return segs.length ? out : [];
}

function kindOf(v: unknown): TreeKind {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  const t = typeof v;
  return t === 'object' ? 'object' : t === 'number' ? 'number' : t === 'boolean' ? 'boolean' : 'string';
}

function previewOf(v: unknown, kind: TreeKind): string {
  if (kind === 'object') return `{ ${Object.keys(v as object).length} kunci }`;
  if (kind === 'array') return `[ ${(v as unknown[]).length} item ]`;
  if (kind === 'string') {
    const s = v as string;
    return JSON.stringify(s.length > 58 ? s.slice(0, 57) + '…' : s);
  }
  return String(v);
}

export function buildTree(value: unknown, key = '', path = ''): TreeNode {
  const kind = kindOf(value);
  const badge = key.startsWith('@') ? '@attr' : key === '#text' ? '#text' : null;
  let children: TreeNode[] = [];
  if (kind === 'object') {
    children = Object.entries(value as Record<string, unknown>)
      .map(([k, v]) => buildTree(v, k, `${path}/${escSeg(k)}`));
  } else if (kind === 'array') {
    children = (value as unknown[]).map((v, idx) => buildTree(v, String(idx), `${path}/${idx}`));
  }
  return { key, path, kind, badge, count: children.length, preview: previewOf(value, kind), children };
}

// --- Tabel field→tipe: diurai dari kode hasil engine (sumber kebenaran),
// bukan ditebak ulang dari JSON — tabel selalu sinkron dengan output. ---

export interface FieldRow {
  field: string;
  type: string;
  constraint: string; // '' bila tak ada
  line: number; // indeks baris 0-based di kode hasil
}

export function parseGoFields(code: string): FieldRow[] {
  const rows: FieldRow[] = [];
  code.split('\n').forEach((line, idx) => {
    const inline = line.match(/^\s*}\s+`json:"([^",]+)/); // struct inline: tag di kurung tutup
    if (inline) { rows.push({ field: inline[1], type: 'struct', constraint: '', line: idx }); return; }
    const m = line.match(/^\s*[A-Z]\w*\s+(.+?)\s+`json:"([^",]+)/);
    if (!m) return;
    const type = m[1].replace(/\s*\{$/, '').trim();
    rows.push({ field: m[2], type: type === 'struct' || type.endsWith('struct') ? 'struct' : type, constraint: '', line: idx });
  });
  return rows;
}

export function parseTsFields(code: string, mode: 'interface' | 'type' | 'zod'): FieldRow[] {
  const rows: FieldRow[] = [];
  code.split('\n').forEach((line, idx) => {
    if (mode === 'zod') {
      const m = line.match(/^\s*"?([\w$-]+)"?\s*:\s*(z\.\w+\()/);
      if (!m) return;
      // Tipe dasar z.xxx(...) dengan kurung seimbang (z.array(z.string())).
      let depth = 0;
      let end = m[0].length - 1;
      for (; end < line.length; end++) {
        if (line[end] === '(') depth++;
        else if (line[end] === ')' && --depth === 0) { end++; break; }
      }
      const type = line.slice(m[0].length - m[2].length, end);
      const chain = line.slice(end).trim().replace(/,$/, '');
      rows.push({ field: m[1], type, constraint: chain, line: idx });
      return;
    }
    const m = line.match(/^\s*"?([\w$-]+)"?(\?)?\s*:\s*(.+?);?\s*$/);
    if (!m || m[1] === 'export') return;
    const type = m[3].replace(/;$/, '');
    const cons: string[] = [];
    if (m[2]) cons.push('opsional');
    if (/\bnull\b/.test(type)) cons.push('null');
    if (/\bundefined\b/.test(type)) cons.push('undefined');
    rows.push({ field: m[1], type, constraint: cons.join(' · '), line: idx });
  });
  return rows;
}

// --- Klausa SQL untuk chip rincian: awal baris terformat, di luar string. ---

export interface SqlClause { name: string; line: number }

const CLAUSE_RE = /^(SELECT|FROM|LEFT(?: OUTER)? JOIN|RIGHT(?: OUTER)? JOIN|INNER JOIN|FULL(?: OUTER)? JOIN|CROSS JOIN|JOIN|WHERE|GROUP BY|HAVING|ORDER BY|LIMIT|OFFSET|UNION(?: ALL)?|INTERSECT|EXCEPT|INSERT INTO|UPDATE|DELETE FROM|VALUES|SET|RETURNING|WINDOW)\b/i;

export function sqlClauses(sql: string): SqlClause[] {
  const out: SqlClause[] = [];
  sql.split('\n').forEach((line, idx) => {
    const m = line.trimStart().match(CLAUSE_RE);
    if (m) out.push({ name: m[1].toUpperCase().replace(/\s+/g, ' '), line: idx });
  });
  return out;
}
