// Perencanaan skema gabungan #93: penggabungan BERDASARKAN NAMA HEADER,
// tidak pernah posisi. Union = urutan kemunculan pertama; Intersection
// = hanya kolom yang ada di semua file (yang dibuang didaftar).
// Normalisasi header (trim / huruf kecil) opsional — identitas kolom
// memakai nama ternormalisasi dan nama keluaran mengikuti pilihan itu;
// semua penggantian nama dan tabrakan dilaporkan, tidak diam.

export interface MergeFileSchema {
  name: string;
  columns: string[];
}

export interface MergeNormalizeOptions {
  trim: boolean;
  ignoreCase: boolean;
}

export interface MergePlan {
  /** Nama kolom keluaran (urutan final). */
  columns: string[];
  /** maps[f][outIdx] = indeks kolom sumber di file f, atau -1 (kosong). */
  maps: number[][];
  /** Kolom yang dibuang per file (Intersection / tabrakan normalisasi). */
  dropped: Array<{ file: string; column: string; reason: string }>;
  /** Penggantian nama header akibat normalisasi. */
  renames: Array<{ file: string; from: string; to: string }>;
  notes: string[];
}

export function normalizeHeaderName(name: string, opts: MergeNormalizeOptions): string {
  let v = name;
  if (opts.trim) v = v.trim();
  if (opts.ignoreCase) v = v.toLowerCase();
  return v;
}

export function planMerge(
  files: MergeFileSchema[],
  mode: 'union' | 'intersection',
  norm: MergeNormalizeOptions,
): MergePlan {
  const notes: string[] = [];
  const renames: MergePlan['renames'] = [];
  const dropped: MergePlan['dropped'] = [];

  // Identitas per file: nama ternormalisasi → indeks sumber pertama.
  const perFile = files.map((f) => {
    const map = new Map<string, number>();
    f.columns.forEach((raw, idx) => {
      const id = normalizeHeaderName(raw, norm);
      if (norm.trim || norm.ignoreCase) {
        const display = id;
        if (display !== raw) renames.push({ file: f.name, from: raw, to: display });
      }
      if (map.has(id)) {
        dropped.push({
          file: f.name,
          column: raw,
          reason: `bertubrukan dengan kolom lain setelah normalisasi ("${id}") — hanya kolom pertama yang dipakai`,
        });
      } else {
        map.set(id, idx);
      }
    });
    return map;
  });

  // Urutan kemunculan pertama (untuk Union & penamaan keluaran).
  const order: string[] = [];
  const seen = new Set<string>();
  for (const map of perFile) {
    for (const id of map.keys()) {
      if (!seen.has(id)) { seen.add(id); order.push(id); }
    }
  }

  let outIds: string[];
  if (mode === 'union') {
    outIds = order;
  } else {
    outIds = order.filter((id) => perFile.every((m) => m.has(id)));
    const kept = new Set(outIds);
    files.forEach((f, fi) => {
      f.columns.forEach((raw, idx) => {
        const id = normalizeHeaderName(raw, norm);
        // Hanya kolom representatif (indeks pertama identitasnya);
        // duplikat tabrakan sudah dilaporkan di atas.
        if (perFile[fi].get(id) === idx && !kept.has(id)) {
          dropped.push({ file: f.name, column: raw, reason: 'tidak ada di semua file (mode Intersection)' });
        }
      });
    });
    if (outIds.length === 0) notes.push('Tidak ada kolom yang sama di semua file — hasil Intersection kosong.');
  }

  // Nama keluaran: nama ternormalisasi bila normalisasi aktif;
  // selain itu nama asli dari file pertama yang memilikinya.
  const columns = outIds.map((id) => {
    if (norm.trim || norm.ignoreCase) return id;
    for (let fi = 0; fi < files.length; fi++) {
      const idx = perFile[fi].get(id);
      if (idx !== undefined) return files[fi].columns[idx];
    }
    return id;
  });

  const maps = perFile.map((m) => outIds.map((id) => (m.has(id) ? m.get(id)! : -1)));
  return { columns, maps, dropped, renames, notes };
}
