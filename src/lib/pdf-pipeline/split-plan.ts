// Rencana split murni (RETRO-3): konversi ketuk-untuk-memotong <-> bagian,
// validasi field rentang lanjutan. Cerminan semantik parseRanges di
// pdflib-engine (kontrak engine beku R-05) — validasi di sini hanya untuk
// umpan balik hidup di UI; engine tetap memvalidasi ulang saat Proses.

export type Span = [number, number];

/** Bagian dari daftar potongan: cut = nomor halaman sesudahnya dipotong. */
export function partsFromCuts(total: number, cuts: Iterable<number>): Span[] {
  if (total < 1) return [];
  const sorted = [...new Set(cuts)].filter((c) => c >= 1 && c < total).sort((a, b) => a - b);
  const parts: Span[] = [];
  let from = 1;
  for (const cut of sorted) {
    parts.push([from, cut]);
    from = cut + 1;
  }
  parts.push([from, total]);
  return parts;
}

/** Potongan dari daftar bagian berurutan yang menutupi 1..total. */
export function cutsFromParts(parts: Span[]): number[] {
  return parts.slice(0, -1).map(([, thru]) => thru);
}

/** Bagian mode span: per N halaman (cerminan splitPdf mode 'span'). */
export function partsFromSpan(total: number, span: number): Span[] {
  if (total < 1 || !Number.isInteger(span) || span < 1) return [];
  const parts: Span[] = [];
  for (let from = 1; from <= total; from += span) parts.push([from, Math.min(total, from + span - 1)]);
  return parts;
}

export interface RangesValidation {
  ok: boolean;
  parts: Span[];
  /** Pesan Bahasa Indonesia siap tampil; kosong bila ok. */
  message: string;
}

/** Validasi hidup field rentang "1-3,5,8" terhadap jumlah halaman. */
export function validateRanges(spec: string, total: number): RangesValidation {
  const fail = (message: string): RangesValidation => ({ ok: false, parts: [], message });
  if (!spec.trim()) return fail('Isi rentang halaman, contoh: 1-3,5,8.');
  const parts: Span[] = [];
  for (const raw of spec.split(',')) {
    const tok = raw.trim();
    if (!tok) return fail('Ada koma berlebih — pisahkan rentang dengan satu koma, contoh: 1-3,5,8.');
    if (tok.includes('-')) {
      const bits = tok.split('-');
      if (bits.length !== 2) return fail(`Rentang "${tok}" tidak valid — formatnya awal-akhir, contoh: 1-3.`);
      const a = Number(bits[0].trim());
      const b = Number(bits[1].trim());
      if (!Number.isInteger(a) || !Number.isInteger(b)) return fail(`Rentang "${tok}" harus berisi nomor halaman bulat.`);
      if (a < 1) return fail(`Halaman mulai dari 1 — "${tok}" tidak valid.`);
      if (b < a) return fail(`Rentang "${tok}" terbalik — halaman akhir harus ≥ halaman awal.`);
      if (total > 0 && b > total) return fail(`Dokumen hanya ${total} halaman — "${tok}" melewati halaman terakhir.`);
      parts.push([a, b]);
    } else {
      const n = Number(tok);
      if (!Number.isInteger(n)) return fail(`"${tok}" bukan nomor halaman yang valid.`);
      if (n < 1) return fail('Halaman mulai dari 1.');
      if (total > 0 && n > total) return fail(`Dokumen hanya ${total} halaman — halaman ${n} tidak ada.`);
      parts.push([n, n]);
    }
  }
  if (!parts.length) return fail('Isi rentang halaman, contoh: 1-3,5,8.');
  return { ok: true, parts, message: '' };
}

/** Rentang teks dari bagian (untuk meneruskan mode ketuk ke engine). */
export function rangesSpecFromParts(parts: Span[]): string {
  return parts.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(',');
}

/** Label bagian untuk daftar hidup: "Bagian 2 · hal. 3–5". */
export function partLabel(index: number, [from, thru]: Span): string {
  return from === thru ? `Bagian ${index + 1} · hal. ${from}` : `Bagian ${index + 1} · hal. ${from}–${thru}`;
}
