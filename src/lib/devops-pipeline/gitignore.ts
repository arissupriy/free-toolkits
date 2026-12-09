// Perakit .gitignore #123 atas subset beku github/gitignore (CC0-1.0,
// delta 08-12). Dataset ada di src/data/gitignore-templates.json
// (dibekukan oleh scripts/freeze-gitignore.mjs dari commit terkunci).
// Fungsi di sini MURNI atas data yang dilewatkan pemanggil agar dapat
// diuji Node tanpa impor JSON (pola http-reference.ts).
//
// ATURAN GABUNG YANG MENGIKAT (Jebakan 15): gitignore bersifat
// last-match-wins — dedupe HANYA membuang baris pola non-negasi yang
// PERSIS sama (urutan dipertahankan); negasi (`!`) TIDAK PERNAH
// dibuang; komentar dan baris kosong dipertahankan demi audit.

export interface GitignoreTemplate {
  id: string;
  name: string;
  category: string;
  sourcePath: string;
  sha256: string;
  bytes: number;
  content: string;
}

export interface GitignoreDataset {
  meta: {
    source: string;
    commit: string;
    license: string;
    frozenAt: string;
    treeCount: number;
    subsetCount: number;
    totalBytes: number;
  };
  templates: GitignoreTemplate[];
}

export interface GitignoreSection {
  id: string; // template id, atau 'custom'
  name: string;
  sourcePath: string | null;
  startLine: number; // 1-based, inklusif — untuk penyorotan pratinjau
  endLine: number;
}

export interface GitignoreComposition {
  text: string;
  patternCount: number;
  duplicatesRemoved: string[];
  sections: GitignoreSection[];
}

/** Baris pola = bukan komentar, bukan kosong. Negasi diawali '!'. */
function isPatternLine(line: string): boolean {
  const t = line.trim();
  return t !== '' && !t.startsWith('#');
}
function isNegationLine(line: string): boolean {
  return line.trimStart().startsWith('!');
}

/**
 * Rakit berkas .gitignore dari template terpilih (urutan = urutan
 * pilihan pengguna) + pola kustom opsional di bagian terakhir.
 */
export function composeGitignore(
  dataset: GitignoreDataset,
  selectedIds: string[],
  customText = '',
): GitignoreComposition {
  const byId = new Map(dataset.templates.map((t) => [t.id, t]));
  const seen = new Set<string>();
  const duplicatesRemoved: string[] = [];
  let patternCount = 0;
  const out: string[] = [];
  const sections: GitignoreSection[] = [];

  const pushSection = (id: string, name: string, sourcePath: string | null, bodyLines: string[]) => {
    if (out.length) out.push('');
    const startLine = out.length + 1;
    out.push(`### ${name} ###`);
    if (sourcePath) out.push(`# Sumber: ${sourcePath} — github/gitignore (CC0-1.0)`);
    for (const rawLine of bodyLines) {
      const line = rawLine.replace(/\s+$/, '');
      if (isPatternLine(line)) {
        if (!isNegationLine(line)) {
          if (seen.has(line)) { duplicatesRemoved.push(line); continue; }
          seen.add(line);
        }
        patternCount += 1;
      }
      out.push(line);
    }
    sections.push({ id, name, sourcePath, startLine, endLine: out.length });
  };

  for (const id of selectedIds) {
    const tpl = byId.get(id);
    if (!tpl) continue;
    const lines = tpl.content.replace(/\r\n/g, '\n').split('\n');
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    pushSection(tpl.id, tpl.name, tpl.sourcePath, lines);
  }

  const customLines = customText.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim() !== '' || false);
  const trimmedCustom = customLines.filter((l) => l.trim() !== '');
  if (trimmedCustom.length) {
    pushSection('custom', 'Pola kustom', null, trimmedCustom);
  }

  return { text: out.join('\n') + (out.length ? '\n' : ''), patternCount, duplicatesRemoved, sections };
}

/** Penjelasan bentuk satu pola kustom — untuk validator dasar UI. */
export function explainPattern(line: string): { kind: 'negation' | 'directory' | 'anchored' | 'glob' | 'plain'; note: string } {
  const t = line.trim();
  if (t.startsWith('!')) return { kind: 'negation', note: 'Negasi: mengecualikan kembali pola yang sebelumnya cocok. Urutannya penting — negasi harus sesudah pola yang dinegasikan (last-match-wins).' };
  if (t.endsWith('/')) return { kind: 'directory', note: 'Berakhiran / — hanya cocok untuk direktori.' };
  if (t.startsWith('/')) return { kind: 'anchored', note: 'Diawali / — berjangkar ke direktori tempat .gitignore ini berada, tidak berlaku di subdirektori.' };
  if (t.includes('*') || t.includes('?') || t.includes('[')) return { kind: 'glob', note: 'Mengandung wildcard glob (* ? [..]). Tanpa / di depan, pola berlaku di semua kedalaman.' };
  return { kind: 'plain', note: 'Nama polos: cocok sebagai berkas atau direktori di semua kedalaman.' };
}
