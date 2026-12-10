// ArchiveListing v2 (RETRO-5, R-12): pengelompokan-ulang MURNI presentasi.
// Pohon folder diturunkan dari path entri; indeks entri asli TIDAK pernah
// diurut ulang sebagai data — daun pohon selalu membawa indeks aslinya dan
// keadaan nonaktif dihitung rumus yang sama persis dengan renderEntryRow
// lama (entryDisabled di bawah adalah satu-satunya sumber rumus itu).
// Entri berbahaya (ditolak traversal, path absolut/drive/backslash, segmen
// '.'/'..') TIDAK dikelompokkan: tetap daun di akar dengan nama utuh supaya
// tidak pernah tersembunyi di balik folder terlipat.
import type { ArchiveEntryInfo } from './types.ts';

/** Rumus nonaktif tunggal: hanya file yang dapat diekstrak boleh dipilih. */
export function entryDisabled(
  entry: Pick<ArchiveEntryInfo, 'kind' | 'encrypted' | 'rejectedReason'>,
): boolean {
  return entry.kind !== 'file' || entry.encrypted || Boolean(entry.rejectedReason);
}

export interface ArchiveTreeFolder {
  type: 'folder';
  /** Path folder tanpa garis miring akhir, mis. "dokumen/laporan". */
  path: string;
  name: string;
  depth: number;
  children: ArchiveTreeNode[];
  /** Indeks entri direktori eksplisit ("folder/") bila ada di arsip. */
  dirIndex?: number;
  /** Jumlah entri turunan (termasuk dirIndex dan subfolder). */
  entryCount: number;
  /** Total ukuran terdekompresi (header) turunan file. */
  totalSize: number;
}

export interface ArchiveTreeEntry {
  type: 'entry';
  index: number;
  depth: number;
}

export type ArchiveTreeNode = ArchiveTreeFolder | ArchiveTreeEntry;

export type VisibleArchiveRow =
  | {
      type: 'folder';
      path: string;
      name: string;
      depth: number;
      expanded: boolean;
      entryCount: number;
      totalSize: number;
      dirIndex?: number;
    }
  | { type: 'entry'; index: number; depth: number };

/** Segmen folder aman untuk dikelompokkan; null = tampilkan utuh di akar. */
function safeSegments(entry: ArchiveEntryInfo): string[] | null {
  if (entry.rejectedReason) return null;
  const name = entry.name;
  if (!name || name.startsWith('/') || name.includes('\\') || /^[a-zA-Z]:/.test(name)) return null;
  const segments = name.split('/').filter((s) => s !== '');
  if (!segments.length || segments.some((s) => s === '.' || s === '..')) return null;
  return segments;
}

export function buildArchiveTree(entries: ArchiveEntryInfo[]): ArchiveTreeNode[] {
  const root: ArchiveTreeNode[] = [];
  const folders = new Map<string, ArchiveTreeFolder>();

  const ensureFolder = (segments: string[], upto: number): ArchiveTreeFolder => {
    const path = segments.slice(0, upto).join('/');
    let folder = folders.get(path);
    if (!folder) {
      folder = {
        type: 'folder',
        path,
        name: segments[upto - 1],
        depth: upto - 1,
        children: [],
        entryCount: 0,
        totalSize: 0,
      };
      folders.set(path, folder);
      if (upto === 1) root.push(folder);
      else ensureFolder(segments, upto - 1).children.push(folder);
    }
    return folder;
  };

  entries.forEach((entry, index) => {
    const segments = safeSegments(entry);
    if (!segments) {
      root.push({ type: 'entry', index, depth: 0 });
      return;
    }
    const isDirEntry = entry.isDirectory || entry.kind === 'dir';
    if (isDirEntry) {
      // Entri direktori eksplisit diserap baris foldernya; indeksnya tetap
      // terpetakan lewat dirIndex dan keadaannya nonaktif (kind 'dir').
      const folder = ensureFolder(segments, segments.length);
      folder.dirIndex = index;
      return;
    }
    const parent =
      segments.length > 1 ? ensureFolder(segments, segments.length - 1) : null;
    const leaf: ArchiveTreeEntry = {
      type: 'entry',
      index,
      depth: segments.length - 1,
    };
    if (parent) parent.children.push(leaf);
    else root.push(leaf);
  });

  // Hitungan turunan sesudah struktur utuh (folder bisa lahir dari turunan
  // yang datang lebih dulu daripada entri direktorinya sendiri).
  const tally = (folder: ArchiveTreeFolder): void => {
    let count = folder.dirIndex !== undefined ? 1 : 0;
    let size = 0;
    for (const child of folder.children) {
      if (child.type === 'folder') {
        tally(child);
        count += child.entryCount;
        size += child.totalSize;
      } else {
        count += 1;
        size += entries[child.index].uncompressedSize;
      }
    }
    folder.entryCount = count;
    folder.totalSize = size;
  };
  for (const node of root) if (node.type === 'folder') tally(node);
  return root;
}

/**
 * Ratakan pohon menjadi baris tampak. Filter nama (substring, tak peka
 * huruf) membuka folder leluhur dan hanya menampilkan entri yang cocok;
 * tanpa filter, folder di `collapsed` menyembunyikan turunannya.
 */
export function flattenArchiveTree(
  tree: ArchiveTreeNode[],
  opts: {
    entries: ArchiveEntryInfo[];
    collapsed?: ReadonlySet<string>;
    filter?: string;
  },
): VisibleArchiveRow[] {
  const query = (opts.filter ?? '').trim().toLowerCase();
  const rows: VisibleArchiveRow[] = [];

  const matches = (index: number): boolean =>
    !query || opts.entries[index].name.toLowerCase().includes(query);

  const folderHasMatch = (folder: ArchiveTreeFolder): boolean =>
    (folder.dirIndex !== undefined && matches(folder.dirIndex)) ||
    folder.children.some((c) =>
      c.type === 'entry' ? matches(c.index) : folderHasMatch(c),
    );

  const walk = (nodes: ArchiveTreeNode[]): void => {
    for (const node of nodes) {
      if (node.type === 'entry') {
        if (matches(node.index)) rows.push({ type: 'entry', index: node.index, depth: node.depth });
        continue;
      }
      if (query && !folderHasMatch(node)) continue;
      const expanded = query ? true : !opts.collapsed?.has(node.path);
      rows.push({
        type: 'folder',
        path: node.path,
        name: node.name,
        depth: node.depth,
        expanded,
        entryCount: node.entryCount,
        totalSize: node.totalSize,
        dirIndex: node.dirIndex,
      });
      if (expanded) walk(node.children);
    }
  };
  walk(tree);
  return rows;
}

/** Fraksi batang ukuran per entri terhadap entri terbesar (0..1). */
export function sizeBarFraction(size: number, maxSize: number): number {
  if (!(maxSize > 0) || !(size > 0)) return 0;
  return Math.min(1, size / maxSize);
}
