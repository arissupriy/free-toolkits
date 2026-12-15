// Engine Excel lazy (TAM-5): read-excel-file 9.3.27 +
// write-excel-file 4.1.13 (MIT). Diimpor dinamis hanya dari
// halaman excel-ke-json; fondasi TAM-10/11 (pdf-ke-excel,
// word-ke-pdf). Entry /browser memakai Web Worker engine
// sendiri (worker-f, blob) — CSP worker-src 'self' blob:
// sudah mengizinkan, tidak dilonggarkan. Sel formula dibaca
// nilai tersimpan terakhir; engine tidak menghitung ulang.
import type { SelExcel, TabelBalik } from './excel.ts';

export interface SheetDibaca { sheet: string; data: SelExcel[][] }

/** Baca semua sheet XLSX dari File/Blob (lokal, di worker engine). */
export async function bacaXlsx(file: Blob): Promise<SheetDibaca[]> {
  const mod = await import('read-excel-file/browser');
  const sheets = await mod.default(file as File);
  return sheets.map((s) => ({
    sheet: s.sheet,
    data: s.data as SelExcel[][],
  }));
}

/**
 * Tulis banyak sheet (baris pertama = header tebal)
 * menjadi satu Blob XLSX — pdf-ke-excel (TAM-11), satu
 * sheet per tabel terpilih. Sel teks tetap tipe String
 * sehingga awalan =/+/-/@ tidak menjadi formula.
 */
export async function tulisXlsxSheets(
  sheets: Array<{ sheet: string; data: SelExcel[][] }>,
): Promise<Blob> {
  const mod = await import('write-excel-file/browser');
  const writeXlsxFile = mod.default;
  const hasil = writeXlsxFile(sheets.map((s) => ({
    sheet: s.sheet.slice(0, 31) || 'Data',
    data: s.data.map((baris, ri) => baris.map((sel) => {
      if (sel === null || sel === undefined) return null;
      if (sel instanceof Date) {
        return { value: sel, type: Date, format: 'dd/mm/yyyy' };
      }
      if (typeof sel === 'number') return { value: sel, type: Number };
      if (typeof sel === 'boolean') return { value: sel, type: Boolean };
      return {
        value: String(sel), type: String,
        ...(ri === 0 ? { fontWeight: 'bold' as const } : {}),
      };
    })) as never,
  })));
  return hasil.toBlob();
}

/** Tulis tabel (header + baris) menjadi Blob XLSX satu sheet. */
export async function tulisXlsx(
  tabel: TabelBalik, namaSheet = 'Data',
): Promise<Blob> {
  const mod = await import('write-excel-file/browser');
  const writeXlsxFile = mod.default;
  const barisHeader = tabel.header.map((h) => ({
    value: h, fontWeight: 'bold' as const,
  }));
  const data = [barisHeader, ...tabel.baris.map((r) => r.map((sel) => {
    if (sel === null || sel === undefined) return null;
    if (sel instanceof Date) {
      return { value: sel, type: Date, format: 'dd/mm/yyyy' };
    }
    if (typeof sel === 'number') return { value: sel, type: Number };
    if (typeof sel === 'boolean') return { value: sel, type: Boolean };
    // Teks yang diawali = tetap teks (bukan formula) di XLSX.
    return { value: String(sel), type: String };
  }))];
  const hasil = writeXlsxFile(
    [{ sheet: namaSheet.slice(0, 31) || 'Data', data: data as never }],
  );
  return hasil.toBlob();
}
