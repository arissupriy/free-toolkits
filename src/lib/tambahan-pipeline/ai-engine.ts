// Client engine AI bersama hapus-background +
// sensor-wajah (TAM-14): unduh aset ORT + model dari
// situs ini dengan progres jujur + batal (delta D-3),
// transfer ke ai-worker, inferensi di worker. Label
// ukuran dihitung dari manifest ai-gambar sebelum
// unduhan pertama; kunjungan berikutnya memakai cache
// HTTP (immutable) dan labelnya menyusut jujur lewat
// penanda localStorage (bukan janji: cache bisa
// dibersihkan browser, progres tetap ditampilkan).
import {
  MODEL, ORT, unduhanPertamaAi, type KunciModel,
  type KotakWajah,
} from './ai-gambar.ts';

const KUNCI_CACHE = 'free.ai-ort.v1';

export function ortSudahUnduh(): boolean {
  try { return localStorage.getItem(KUNCI_CACHE) === ORT.versi; }
  catch { return false; }
}
function tandaiOrt(): void {
  try { localStorage.setItem(KUNCI_CACHE, ORT.versi); }
  catch { /* penyimpanan ditolak: label tetap jujur */ }
}
export function labelUnduhan(model: KunciModel): number {
  return unduhanPertamaAi(model, ortSudahUnduh());
}

async function unduh(url: string, totalHarap: number,
  sinyal: AbortSignal,
  progres: (byteSelesai: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(url, { signal: sinyal });
  if (!res.ok || !res.body) {
    throw new Error(`Aset ${url} gagal dimuat (${res.status}).`);
  }
  const reader = res.body.getReader();
  const potongan: Uint8Array[] = [];
  let selesai = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    potongan.push(value);
    selesai += value.byteLength;
    progres(Math.min(selesai, totalHarap));
  }
  const gabung = new Uint8Array(selesai);
  let pos = 0;
  for (const p of potongan) { gabung.set(p, pos); pos += p.byteLength; }
  return gabung.buffer;
}

export interface MesinAi {
  matte(rgba320: Uint8ClampedArray): Promise<Float32Array>;
  wajah(rgba640: Uint8ClampedArray, skala: number,
    offsetX: number, offsetY: number): Promise<KotakWajah[]>;
  tutup(): void;
}

/**
 * Muat ORT + satu model dengan progres byte gabungan.
 * Batal lewat AbortSignal (unduhan) — inferensi yang
 * sedang jalan dibatalkan pemanggil dengan tutup().
 */
export async function muatMesinAi(model: KunciModel,
  sinyal: AbortSignal,
  progres: (selesai: number, total: number) => void):
  Promise<MesinAi> {
  const total = labelUnduhan(model);
  let dasar = 0;
  const laporkan = (n: number) => progres(dasar + n, total);
  let wasmBinary: ArrayBuffer | null = null;
  if (!ortSudahUnduh()) {
    wasmBinary = await unduh(`${ORT.basis}/${ORT.wasm.nama}`,
      ORT.wasm.bytes, sinyal, laporkan);
    dasar += ORT.wasm.bytes;
    // JS + glue kecil: diunduh worker saat impor; byte-nya
    // tetap dihitung di label, progres melompat jujur.
    dasar += ORT.js.bytes + ORT.glue.bytes;
    progres(dasar, total);
  } else {
    // Sudah di cache: tetap fetch agar worker menerima
    // binary-nya (dari cache HTTP, progres nyaris instan).
    wasmBinary = await unduh(`${ORT.basis}/${ORT.wasm.nama}`,
      ORT.wasm.bytes, sinyal, () => {});
  }
  const modelBuffer = await unduh(MODEL[model].berkas,
    MODEL[model].bytes, sinyal, laporkan);
  progres(total, total);
  tandaiOrt();

  const worker = new Worker(
    new URL('../../workers/ai-worker.ts', import.meta.url),
    { type: 'module' });
  const tunggu = new Map<string, {
    resolve: (v: any) => void; reject: (e: Error) => void;
  }>();
  worker.onmessage = (event: MessageEvent<any>) => {
    const p = event.data;
    const kunci = p.jenis === 'gagal' ? [...tunggu.keys()][0] : p.jenis;
    const t = kunci ? tunggu.get(kunci) : undefined;
    if (!t) return;
    tunggu.delete(kunci);
    if (p.jenis === 'gagal') t.reject(new Error(p.pesan));
    else t.resolve(p);
  };
  worker.onerror = (e) => {
    for (const t of tunggu.values()) {
      t.reject(new Error(e.message || 'Worker AI gagal.'));
    }
    tunggu.clear();
  };
  const kirim = (pesan: unknown, transfer: Transferable[]) =>
    new Promise<any>((resolve, reject) => {
      tunggu.set((pesan as any).jenis === 'muat'
        ? 'siap' : (pesan as any).jenis, { resolve, reject });
      worker.postMessage(pesan, transfer);
    });
  await kirim({
    jenis: 'muat', model,
    ortJs: `${ORT.basis}/${ORT.js.nama}`, ortBasis: ORT.basis,
    wasmBinary, modelBuffer,
  }, [wasmBinary, modelBuffer]);
  return {
    async matte(rgba320) {
      const salinan = new Uint8ClampedArray(rgba320);
      const p = await kirim(
        { jenis: 'matte', rgba: salinan.buffer }, [salinan.buffer]);
      return new Float32Array(p.matte);
    },
    async wajah(rgba640, skala, offsetX, offsetY) {
      const salinan = new Uint8ClampedArray(rgba640);
      const p = await kirim({
        jenis: 'wajah', rgba: salinan.buffer, skala, offsetX, offsetY,
      }, [salinan.buffer]);
      return p.kotak as KotakWajah[];
    },
    tutup() { worker.terminate(); },
  };
}
