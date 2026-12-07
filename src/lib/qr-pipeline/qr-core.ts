// Inti encoder QR Kategori 6 (#96) — di atas qrcode-generator 2.0.4,
// pustaka yang sama dengan #68 (konsep §4.C: satu pustaka, pola render
// bersama; perilaku #68 tidak berubah karena modul ini hanya dipakai
// #96 — #68 mempertahankan jalurnya sendiri).
//
// Jebakan yang dijaga di sini:
// - Jebakan 14: kapasitas byte-mode versi 40 HANYA 2.953 byte pada
//   level L (M 2.331 / Q 1.663 / H 1.273) — terbukti empiris dengan
//   pustaka ini (konsep §6.A) dan dibuktikan ulang oleh
//   tests/qr-tools.test.mjs. Penghitung memakai BYTE UTF-8 aktual:
//   stringToBytes bawaan pustaka BUKAN UTF-8 (ia memetakan code unit),
//   jadi di sini stringToBytes diganti encoder UTF-8 (TextEncoder)
//   agar byte yang dihitung UI == byte yang masuk ke simbol.
import qrcode from 'qrcode-generator';

export type QrLevel = 'L' | 'M' | 'Q' | 'H';

/** Kapasitas byte-mode versi 40 per level (konsep §6.A, empiris). */
export const QR_CAPACITY_BYTES: Record<QrLevel, number> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
};

const utf8 = new TextEncoder();

export function utf8ByteLength(s: string): number {
  return utf8.encode(s).length;
}

// Pasang encoder UTF-8 pada pustaka (satu-satunya pemakai override ini
// di situs adalah modul ini; #68 mengimpor pustaka di halamannya
// sendiri dengan payload otpauth ASCII sehingga tidak terpengaruh).
qrcode.stringToBytes = (s: string) => [...utf8.encode(s)];

export class QrCapacityError extends Error {
  readonly bytes: number;
  readonly capacity: number;
  readonly level: QrLevel;
  constructor(bytes: number, capacity: number, level: QrLevel) {
    super(`Konten ${bytes} byte melampaui kapasitas QR versi 40 level ${level} (${capacity} byte).`);
    this.name = 'QrCapacityError';
    this.bytes = bytes;
    this.capacity = capacity;
    this.level = level;
  }
}

export interface QrMatrix {
  /** Jumlah modul per sisi (17 + 4 * version). */
  size: number;
  version: number;
  /** modules[row][col] — true = modul gelap. */
  modules: boolean[][];
}

/**
 * Encode teks menjadi matriks modul QR. Melempar QrCapacityError bila
 * byte UTF-8 melampaui kapasitas versi 40 pada level terpilih — tidak
 * pernah gagal diam-diam di dalam pustaka.
 */
export function encodeQrMatrix(text: string, level: QrLevel): QrMatrix {
  const bytes = utf8ByteLength(text);
  const capacity = QR_CAPACITY_BYTES[level];
  if (bytes > capacity) throw new QrCapacityError(bytes, capacity, level);
  const qr = qrcode(0, level);
  qr.addData(text, 'Byte');
  qr.make();
  const size = qr.getModuleCount();
  const modules: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) row.push(qr.isDark(r, c));
    modules.push(row);
  }
  return { size, version: (size - 17) / 4, modules };
}
