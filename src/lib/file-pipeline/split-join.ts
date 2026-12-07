// Inti #90 File Splitter & Joiner: penamaan part, rencana pecah,
// manifest SHA-256, rencana gabung + verifikasi, dan keputusan tangga
// keluaran. Semua fungsi murni — diuji di Node
// (tests/binary-tools.test.mjs). Penamaan `.001`/`.part1` adalah
// KONVENSI (HJSplit/Unix), bukan standar — join menerima keduanya.
import { BLOB_FALLBACK_LIMIT } from './download.ts';

export type PartStyle = 'numeric' | 'part';

export interface PartPlan {
  index: number; // 1-based
  start: number;
  size: number;
  name: string;
}

/** Nama part: `nama.001` (numeric, padding min 3) atau `nama.part1`. */
export function partFileName(base: string, index: number, style: PartStyle): string {
  if (style === 'part') return `${base}.part${index}`;
  return `${base}.${String(index).padStart(3, '0')}`;
}

/** Urai nama part → { base, index, style }; null bila bukan nama part. */
export function parsePartFileName(name: string): { base: string; index: number; style: PartStyle } | null {
  const partMatch = /^(.+)\.part(\d+)$/i.exec(name);
  if (partMatch) return { base: partMatch[1], index: Number(partMatch[2]), style: 'part' };
  const numMatch = /^(.+)\.(\d{3,})$/ .exec(name);
  if (numMatch) return { base: numMatch[1], index: Number(numMatch[2]), style: 'numeric' };
  return null;
}

/** Rencana pecah: daftar part berurutan untuk file sebesar totalSize. */
export function planParts(base: string, totalSize: number, partSize: number, style: PartStyle): PartPlan[] {
  if (!Number.isFinite(partSize) || partSize <= 0) throw new Error('Ukuran part harus lebih dari 0');
  if (totalSize < 0) throw new Error('Ukuran file tidak valid');
  const count = Math.max(1, Math.ceil(totalSize / partSize));
  const parts: PartPlan[] = [];
  for (let i = 0; i < count; i++) {
    const start = i * partSize;
    parts.push({ index: i + 1, start, size: Math.min(partSize, totalSize - start), name: partFileName(base, i + 1, style) });
  }
  return parts;
}

export interface SplitManifestPart {
  name: string;
  size: number;
  sha256: string;
}

export interface SplitManifest {
  app: 'free-toolkits-split';
  version: 1;
  name: string;
  totalSize: number;
  partSize: number;
  style: PartStyle;
  sha256: string;
  parts: SplitManifestPart[];
}

export function buildManifest(input: {
  name: string;
  totalSize: number;
  partSize: number;
  style: PartStyle;
  sha256: string;
  parts: SplitManifestPart[];
}): SplitManifest {
  return { app: 'free-toolkits-split', version: 1, ...input };
}

/** Urai + validasi manifest JSON; melempar Error berpesan jelas bila cacat. */
export function parseManifest(text: string): SplitManifest {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Manifest bukan JSON yang valid');
  }
  const m = data as Partial<SplitManifest>;
  if (!m || typeof m !== 'object') throw new Error('Manifest bukan objek JSON');
  if (m.app !== 'free-toolkits-split') throw new Error('Bukan manifest free-toolkits (field "app" tidak cocok)');
  if (m.version !== 1) throw new Error(`Versi manifest ${String(m.version)} tidak didukung (mengharapkan 1)`);
  if (typeof m.name !== 'string' || !m.name) throw new Error('Manifest tidak memiliki nama file asli');
  if (typeof m.totalSize !== 'number' || !(m.totalSize >= 0)) throw new Error('Manifest tidak memiliki totalSize yang valid');
  if (typeof m.sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(m.sha256)) throw new Error('Manifest tidak memiliki SHA-256 keseluruhan yang valid');
  if (!Array.isArray(m.parts) || m.parts.length === 0) throw new Error('Manifest tidak memiliki daftar part');
  for (const [i, p] of m.parts.entries()) {
    if (!p || typeof p.name !== 'string' || typeof p.size !== 'number' || typeof p.sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(p.sha256)) {
      throw new Error(`Entri part ke-${i + 1} pada manifest tidak valid`);
    }
  }
  return m as SplitManifest;
}

export interface JoinCandidate {
  name: string;
  size: number;
}

export interface JoinPlanPart {
  index: number;
  name: string;
  size: number;
  expectedSize?: number;
  expectedSha256?: string;
  present: boolean;
  sizeOk: boolean | null; // null = tidak ada ekspektasi (tanpa manifest)
}

export interface JoinPlan {
  base: string;
  totalSize: number; // total menurut part yang hadir (atau manifest)
  parts: JoinPlanPart[];
  missing: number[];
  unexpected: string[];
  ready: boolean;
  problems: string[];
}

/**
 * Susun rencana gabung dari kandidat file yang dijatuhkan pengguna.
 * Dengan manifest: ekspektasi nama/ukuran/hash per part dari manifest.
 * Tanpa manifest: kelompok nama part terbesar dipakai, diurutkan dari
 * nomor part; celah nomor = part hilang. File yang tidak dikenal
 * dilaporkan sebagai `unexpected` — tidak pernah dibuang diam-diam.
 */
export function planJoin(candidates: JoinCandidate[], manifest?: SplitManifest): JoinPlan {
  const problems: string[] = [];
  const unexpected: string[] = [];

  if (manifest) {
    const byName = new Map(candidates.map((c) => [c.name, c]));
    const used = new Set<string>();
    const parts: JoinPlanPart[] = manifest.parts.map((mp, i) => {
      const found = byName.get(mp.name);
      if (found) used.add(mp.name);
      return {
        index: i + 1,
        name: mp.name,
        size: found?.size ?? 0,
        expectedSize: mp.size,
        expectedSha256: mp.sha256,
        present: Boolean(found),
        sizeOk: found ? found.size === mp.size : null,
      };
    });
    for (const c of candidates) if (!used.has(c.name)) unexpected.push(c.name);
    const missing = parts.filter((p) => !p.present).map((p) => p.index);
    if (missing.length) problems.push(`Part hilang menurut manifest: ${missing.map((i) => manifest.parts[i - 1].name).join(', ')}`);
    const badSizes = parts.filter((p) => p.present && p.sizeOk === false);
    if (badSizes.length) problems.push(`Ukuran tidak cocok dengan manifest: ${badSizes.map((p) => p.name).join(', ')}`);
    if (unexpected.length) problems.push(`File tak terduga ikut terpilih (diabaikan): ${unexpected.join(', ')}`);
    return {
      base: manifest.name,
      totalSize: manifest.totalSize,
      parts,
      missing,
      unexpected,
      ready: missing.length === 0 && badSizes.length === 0,
      problems,
    };
  }

  // Tanpa manifest: kelompokkan menurut base name.
  const groups = new Map<string, Array<{ candidate: JoinCandidate; index: number; style: PartStyle }>>();
  for (const c of candidates) {
    const parsed = parsePartFileName(c.name);
    if (!parsed) { unexpected.push(c.name); continue; }
    const arr = groups.get(parsed.base) ?? [];
    arr.push({ candidate: c, index: parsed.index, style: parsed.style });
    groups.set(parsed.base, arr);
  }
  if (groups.size === 0) {
    return { base: '', totalSize: 0, parts: [], missing: [], unexpected, ready: false, problems: ['Tidak ada file part yang dikenali (nama harus berakhiran .001, .002, … atau .part1, .part2, …)'] };
  }
  let base = '';
  let best: Array<{ candidate: JoinCandidate; index: number; style: PartStyle }> = [];
  for (const [b, arr] of groups) {
    if (arr.length > best.length) { base = b; best = arr; }
  }
  for (const [b, arr] of groups) {
    if (b !== base) for (const item of arr) unexpected.push(item.candidate.name);
  }
  best.sort((a, b2) => a.index - b2.index);
  const maxIndex = best[best.length - 1].index;
  const presentIdx = new Set(best.map((b) => b.index));
  const missing: number[] = [];
  for (let i = 1; i <= maxIndex; i++) if (!presentIdx.has(i)) missing.push(i);
  const parts: JoinPlanPart[] = best.map((b) => ({
    index: b.index,
    name: b.candidate.name,
    size: b.candidate.size,
    present: true,
    sizeOk: null,
  }));
  if (missing.length) problems.push(`Part hilang (nomor ${missing.join(', ')}) dari rangkaian ${base}`);
  if (unexpected.length) problems.push(`File tak terduga ikut terpilih (diabaikan): ${unexpected.join(', ')}`);
  const totalSize = parts.reduce((a, p) => a + p.size, 0);
  return { base, totalSize, parts, missing, unexpected, ready: missing.length === 0 && parts.length > 0, problems };
}

export type OutputTierDecision = 'fsa' | 'opfs' | 'blob' | 'refused';

/**
 * Keputusan tangga keluaran gabung (delta 06-11, Jebakan 18):
 * FSA (Chromium) → OPFS → Blob HANYA ≤100 MB. Di atas ambang tanpa
 * FSA/OPFS: 'refused' — UI wajib menolak dengan jujur, bukan menumpuk
 * Blob raksasa di RAM. Ambang adalah batas produk tool.
 */
export function chooseOutputTier(env: { hasFSA: boolean; hasOPFS: boolean }, totalSize: number): OutputTierDecision {
  if (totalSize <= BLOB_FALLBACK_LIMIT) return 'blob';
  if (env.hasFSA) return 'fsa';
  if (env.hasOPFS) return 'opfs';
  return 'refused';
}
