/// <reference lib="webworker" />
// ai-worker — inferensi ORT 1.31.1 MIT bersama
// hapus-background (u2netp 320²) + sensor-wajah
// (YuNet 640²), TAM-14. Aset wasm + model diunduh
// main thread dengan progres lalu ditransfer ke sini;
// worker mengimpor ort.wasm.min.mjs self-host dan
// menyuntikkan wasmBinary agar tidak ada unduhan
// diam-diam. Single-thread (numThreads=1): jalan
// tanpa COOP/COEP/SharedArrayBuffer, terbukti probe.
// Batal = terminate dari client. Foto tidak keluar
// perangkat: yang masuk hanya piksel tereduksi.
import {
  SISI_MATTE, SISI_YUNET, decodeYunet, normalisasiMatte,
  tensorMatte, type KotakWajah,
} from '../lib/tambahan-pipeline/ai-gambar.ts';

interface PesanMuat {
  jenis: 'muat';
  model: 'u2netp' | 'yunet';
  ortJs: string;
  ortBasis: string;
  wasmBinary: ArrayBuffer;
  modelBuffer: ArrayBuffer;
}
interface PesanMatte { jenis: 'matte'; rgba: ArrayBuffer }
interface PesanWajah {
  jenis: 'wajah'; rgba: ArrayBuffer;
  skala: number; offsetX: number; offsetY: number;
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<
    PesanMuat | PesanMatte | PesanWajah>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

let ort: any = null;
let sesi: any = null;
let modelAktif: string = '';

async function muat(p: PesanMuat): Promise<void> {
  if (!ort) {
    ort = await import(/* @vite-ignore */ p.ortJs);
    ort.env.wasm.wasmPaths = p.ortBasis + '/';
    ort.env.wasm.wasmBinary = p.wasmBinary;
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
  }
  if (sesi && modelAktif === p.model) return;
  if (sesi) { try { await sesi.release(); } catch { /* abaikan */ } }
  sesi = await ort.InferenceSession.create(p.modelBuffer,
    { executionProviders: ['wasm'] });
  modelAktif = p.model;
}

scope.onmessage = async (event) => {
  const p = event.data;
  try {
    if (p.jenis === 'muat') {
      await muat(p);
      scope.postMessage({ jenis: 'siap', model: p.model });
      return;
    }
    if (!sesi) throw new Error('Model belum dimuat.');
    if (p.jenis === 'matte') {
      const rgba = new Uint8ClampedArray(p.rgba);
      const tensor = new ort.Tensor('float32', tensorMatte(rgba),
        [1, 3, SISI_MATTE, SISI_MATTE]);
      const out = await sesi.run({ [sesi.inputNames[0]]: tensor });
      const matte = normalisasiMatte(
        out[sesi.outputNames[0]].data as Float32Array);
      scope.postMessage({ jenis: 'matte', matte: matte.buffer },
        [matte.buffer as ArrayBuffer]);
      return;
    }
    // wajah: RGBA letterbox 640² -> tensor BGR 0-255
    const rgba = new Uint8ClampedArray(p.rgba);
    const n = SISI_YUNET * SISI_YUNET;
    const data = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) {
      data[i] = rgba[i * 4 + 2];
      data[n + i] = rgba[i * 4 + 1];
      data[2 * n + i] = rgba[i * 4];
    }
    const tensor = new ort.Tensor('float32', data,
      [1, 3, SISI_YUNET, SISI_YUNET]);
    const out = await sesi.run({ [sesi.inputNames[0]]: tensor });
    const kotak: KotakWajah[] = decodeYunet(out,
      p.skala, p.offsetX, p.offsetY);
    scope.postMessage({ jenis: 'wajah', kotak });
  } catch (err) {
    scope.postMessage({
      jenis: 'gagal',
      pesan: err instanceof Error ? err.message : String(err),
    });
  }
};
