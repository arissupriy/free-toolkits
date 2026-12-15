// hapus-background + sensor-wajah (TAM-14, spec
// §5.1.3/§5.1.4): logika murni bersama — manifest aset
// ORT/model berversi+hash (delta D-13), cap berlabel,
// label unduhan pertama (delta D-3), pra/pasca-proses
// matte u2netp, decode+NMS YuNet, dan pembakaran sensor
// (blur/pixelate) ke piksel keluaran. Engine ORT 1.31.1
// MIT self-host lazy di Web Worker hanya sesudah aksi
// eksplisit; foto pengguna tidak pernah keluar perangkat.
//
// Keputusan probe TAM-14 (delta sprint, dicatat di
// docs/plans/18): sensor-wajah memakai detektor YuNet
// 2023mar (232.589 B, BSD-3-Clause) di atas ORT yang
// sama dengan hapus-background, BUKAN MediaPipe
// tasks-vision 1.4.0 + BlazeFace. Angka probe headless
// tanpa COOP/COEP di bawah CSP situs: ORT+u2netp jalan
// single-thread (SAB tidak tersedia, inferensi 320²
// ±2,5-3,1 dtk), YuNet 57-221 ms, fixture kerumunan
// komposit 7/7 wajah skor 0,908-0,922, fixture produk
// 0 positif palsu; MediaPipe delegate CPU gagal
// ("activeTexture" — butuh konteks WebGL) dan menambah
// runtime kedua 14.754.812 B. Satu runtime = unduhan
// tool kedua nyaris gratis dari cache.

import { formatUkuran } from './heic-ocr.ts';
export { formatUkuran };

// ---- Cap berlabel (ditegakkan sebelum kerja mahal) ----
// Berkas ≤25 MB; sisi terpanjang diproses ≤4.000 px
// (diperkecil berlabel); mask koreksi ≤1.600 px sisi
// agar komposit/kuas tetap ringan di HP.
export const CAP_AI_BYTES = 25 * 1024 * 1024;
export const CAP_AI_SISI = 4000;
export const CAP_MASK_SISI = 1600;
/** Sisi masukan matte u2netp (model melihat 320²). */
export const SISI_MATTE = 320;
/** Sisi masukan YuNet 2023mar (tetap 640²). */
export const SISI_YUNET = 640;
/** Ambang skor YuNet; di bawah ini bukan wajah. */
export const AMBANG_YUNET = 0.6;

// ---- Manifest aset (delta D-12/D-13) ----
// Ukuran+hash terukur 2026-12-15 dari tarball npm /
// berkas vendoring; diasersi tes terhadap node_modules
// dan public/models (build tidak mengunduh apa pun).
export const ORT = {
  versi: '1.31.1', lisensi: 'MIT',
  basis: '/ort/1.31.1',
  js: { nama: 'ort.wasm.min.mjs', bytes: 53_725 },
  glue: { nama: 'ort-wasm-simd-threaded.mjs', bytes: 24_738 },
  wasm: { nama: 'ort-wasm-simd-threaded.wasm',
    bytes: 14_848_852, gzipBytes: 3_817_638 },
} as const;
export const MODEL = {
  u2netp: {
    berkas: '/models/u2netp-rembg-v0.0.0.onnx',
    bytes: 4_574_861, gzipBytes: 4_238_114,
    sha256: '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8',
    lisensi: 'Apache-2.0',
  },
  yunet: {
    berkas: '/models/yunet-2023mar.onnx',
    bytes: 232_589, gzipBytes: 202_368,
    sha256: '8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4',
    lisensi: 'BSD-3-Clause',
  },
} as const;
export type KunciModel = keyof typeof MODEL;

/** Byte unduhan pertama mentah (ORT bersama + model). */
export function unduhanPertamaAi(model: KunciModel,
  ortSudahAda = false): number {
  const ort = ortSudahAda ? 0
    : ORT.js.bytes + ORT.glue.bytes + ORT.wasm.bytes;
  return ort + MODEL[model].bytes;
}

// ---- Matte u2netp ----
// Pra-proses rembg: resize 320², normalisasi ImageNet.
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
export function tensorMatte(rgba: Uint8ClampedArray): Float32Array {
  const n = SISI_MATTE * SISI_MATTE;
  const data = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    for (let ch = 0; ch < 3; ch++) {
      data[ch * n + i] = (rgba[i * 4 + ch] / 255 - MEAN[ch]) / STD[ch];
    }
  }
  return data;
}

/** Normalisasi min-max keluaran matte (pola rembg). */
export function normalisasiMatte(m: Float32Array): Float32Array {
  let mn = Infinity; let mx = -Infinity;
  for (const v of m) { if (v < mn) mn = v; if (v > mx) mx = v; }
  const out = new Float32Array(m.length);
  const rentang = mx - mn;
  if (!(rentang > 0)) return out;
  for (let i = 0; i < m.length; i++) out[i] = (m[i] - mn) / rentang;
  return out;
}

/**
 * Alpha 0-255 dari matte ternormalisasi dengan
 * kelembutan tepi 0-100: 0 = ambang keras di 0,5,
 * 100 = gradasi penuh selebar pita 0,5 di sekitar 0,5.
 */
export function alphaDariMatte(m: Float32Array,
  lembut: number): Uint8ClampedArray {
  const lebar = 0.02 + (Math.max(0, Math.min(100, lembut)) / 100) * 0.48;
  const lo = 0.5 - lebar / 2; const hi = 0.5 + lebar / 2;
  const out = new Uint8ClampedArray(m.length);
  for (let i = 0; i < m.length; i++) {
    const t = Math.max(0, Math.min(1, (m[i] - lo) / (hi - lo)));
    out[i] = Math.round(t * t * (3 - 2 * t) * 255);
  }
  return out;
}

/**
 * Cap kuas koreksi pada mask alpha (tambah = subjek,
 * hapus = latar) dengan tepi lunak; mengubah di tempat.
 * Koordinat dalam piksel mask.
 */
export function capKuas(alpha: Uint8ClampedArray, lebarMask: number,
  tinggiMask: number, cx: number, cy: number, radius: number,
  tambah: boolean): void {
  const r = Math.max(1, radius);
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(lebarMask - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const y1 = Math.min(tinggiMask - 1, Math.ceil(cy + r));
  const target = tambah ? 255 : 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if (d >= 1) continue;
      const kuat = d < 0.7 ? 1 : 1 - (d - 0.7) / 0.3;
      const i = y * lebarMask + x;
      alpha[i] = Math.round(alpha[i] + (target - alpha[i]) * kuat);
    }
  }
}

// ---- YuNet: decode + NMS ----
export interface KotakWajah {
  x: number; y: number; w: number; h: number; skor: number;
}
/**
 * Decode keluaran YuNet 2023mar (cls/obj/bbox stride
 * 8/16/32 pada kanvas 640² letterbox) ke koordinat
 * gambar asli. skala/offset letterbox dari pemanggil.
 */
export function decodeYunet(
  out: Record<string, { data: Float32Array }>,
  skala: number, offsetX: number, offsetY: number,
  ambang = AMBANG_YUNET): KotakWajah[] {
  const cand: KotakWajah[] = [];
  for (const s of [8, 16, 32]) {
    const cols = SISI_YUNET / s; const rows = SISI_YUNET / s;
    const cls = out[`cls_${s}`].data;
    const obj = out[`obj_${s}`].data;
    const bb = out[`bbox_${s}`].data;
    for (let i = 0; i < cols * rows; i++) {
      const skor = Math.sqrt(Math.max(0, cls[i]) * Math.max(0, obj[i]));
      if (skor < ambang) continue;
      const col = i % cols; const row = Math.floor(i / cols);
      const cx = (col + bb[i * 4]) * s;
      const cy = (row + bb[i * 4 + 1]) * s;
      const w = Math.exp(bb[i * 4 + 2]) * s;
      const h = Math.exp(bb[i * 4 + 3]) * s;
      cand.push({
        x: (cx - w / 2 - offsetX) / skala,
        y: (cy - h / 2 - offsetY) / skala,
        w: w / skala, h: h / skala, skor,
      });
    }
  }
  cand.sort((a, b) => b.skor - a.skor);
  const keep: KotakWajah[] = [];
  for (const c of cand) {
    const tumpang = keep.some((k) => {
      const x1 = Math.max(c.x, k.x); const y1 = Math.max(c.y, k.y);
      const x2 = Math.min(c.x + c.w, k.x + k.w);
      const y2 = Math.min(c.y + c.h, k.y + k.h);
      const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
      return inter / (c.w * c.h + k.w * k.h - inter) > 0.3;
    });
    if (!tumpang) keep.push(c);
  }
  return keep;
}

/** Perluas kotak wajah 20% tiap sisi, jepit ke gambar. */
export function perluasKotak(k: KotakWajah, lebar: number,
  tinggi: number, persen = 0.2): KotakWajah {
  const dx = k.w * persen; const dy = k.h * persen;
  const x = Math.max(0, k.x - dx); const y = Math.max(0, k.y - dy);
  return {
    x, y, skor: k.skor,
    w: Math.min(lebar - x, k.w + dx * 2),
    h: Math.min(tinggi - y, k.h + dy * 2),
  };
}

// ---- Pembakaran sensor ke piksel keluaran ----
// Sensor BUKAN lapisan di atas foto: piksel wilayah
// wajah diganti hasil blur/pixelate di buffer keluaran
// itu sendiri, jadi piksel asli tidak ikut terkirim
// dan tidak dapat dipulihkan dari berkas hasil.
export interface OpsiSensor {
  mode: 'blur' | 'pixelate';
  /** Kekuatan 1-100: radius blur / ukuran blok piksel. */
  kuat: number;
  bentuk: 'kotak' | 'oval';
}

function jepitKotak(k: KotakWajah, lebar: number, tinggi: number) {
  const x0 = Math.max(0, Math.floor(k.x));
  const y0 = Math.max(0, Math.floor(k.y));
  const x1 = Math.min(lebar, Math.ceil(k.x + k.w));
  const y1 = Math.min(tinggi, Math.ceil(k.y + k.h));
  return { x0, y0, x1, y1 };
}

/**
 * Bakar sensor semua kotak aktif ke salinan RGBA dan
 * kembalikan salinannya (sumber tidak diubah).
 */
export function bakarSensor(sumber: Uint8ClampedArray, lebar: number,
  tinggi: number, kotak: KotakWajah[], opsi: OpsiSensor):
  Uint8ClampedArray {
  const out = new Uint8ClampedArray(sumber);
  for (const k of kotak) {
    const { x0, y0, x1, y1 } = jepitKotak(k, lebar, tinggi);
    const w = x1 - x0; const h = y1 - y0;
    if (w < 2 || h < 2) continue;
    // Wilayah sensor dihitung dari piksel SUMBER agar
    // kotak tumpang-tindih tidak saling mengotori.
    const wilayah = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      const asal = ((y0 + y) * lebar + x0) * 4;
      wilayah.set(sumber.subarray(asal, asal + w * 4), y * w * 4);
    }
    const hasil = opsi.mode === 'pixelate'
      ? pixelateWilayah(wilayah, w, h, opsi.kuat)
      : blurWilayah(wilayah, w, h, opsi.kuat);
    const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (opsi.bentuk === 'oval') {
          const dx = (x0 + x - cx) / (w / 2);
          const dy = (y0 + y - cy) / (h / 2);
          if (dx * dx + dy * dy > 1) continue;
        }
        const i = (y * w + x) * 4;
        const o = ((y0 + y) * lebar + x0 + x) * 4;
        out[o] = hasil[i]; out[o + 1] = hasil[i + 1];
        out[o + 2] = hasil[i + 2]; out[o + 3] = 255;
      }
    }
  }
  return out;
}

function pixelateWilayah(px: Uint8ClampedArray, w: number,
  h: number, kuat: number): Uint8ClampedArray {
  const blok = Math.max(4, Math.round(
    Math.min(w, h) * (0.04 + kuat / 100 * 0.21)));
  const out = new Uint8ClampedArray(px);
  for (let by = 0; by < h; by += blok) {
    for (let bx = 0; bx < w; bx += blok) {
      const bw = Math.min(blok, w - bx);
      const bh = Math.min(blok, h - by);
      let r = 0; let g = 0; let b = 0;
      for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
          const i = ((by + y) * w + bx + x) * 4;
          r += px[i]; g += px[i + 1]; b += px[i + 2];
        }
      }
      const n = bw * bh;
      r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
      for (let y = 0; y < bh; y++) {
        for (let x = 0; x < bw; x++) {
          const i = ((by + y) * w + bx + x) * 4;
          out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = 255;
        }
      }
    }
  }
  return out;
}

function blurWilayah(px: Uint8ClampedArray, w: number,
  h: number, kuat: number): Uint8ClampedArray {
  // Box blur jendela geser terpisah 2 lintasan, O(w*h)
  // berapa pun radiusnya; radius sebanding sisi
  // terkecil wilayah agar wajah kecil tetap hancur.
  const radius = Math.max(2, Math.round(
    Math.min(w, h) * (0.03 + kuat / 100 * 0.17)));
  let kini = new Float32Array(px);
  for (let lintasan = 0; lintasan < 2; lintasan++) {
    kini = geser(kini, w, h, radius, true);
    kini = geser(kini, w, h, radius, false);
  }
  const out = new Uint8ClampedArray(px.length);
  for (let i = 0; i < px.length; i++) out[i] = Math.round(kini[i]);
  for (let i = 3; i < px.length; i += 4) out[i] = 255;
  return out;
}

function geser(px: Float32Array, w: number, h: number,
  radius: number, horizontal: boolean): Float32Array {
  const out = new Float32Array(px.length);
  const luar = horizontal ? h : w;
  const dalam = horizontal ? w : h;
  const idx = (a: number, b: number) => horizontal
    ? (a * w + b) * 4 : (b * w + a) * 4;
  for (let a = 0; a < luar; a++) {
    let r = 0; let g = 0; let b = 0;
    for (let d = -radius; d <= radius; d++) {
      const i = idx(a, Math.max(0, Math.min(dalam - 1, d)));
      r += px[i]; g += px[i + 1]; b += px[i + 2];
    }
    const n = radius * 2 + 1;
    for (let bPos = 0; bPos < dalam; bPos++) {
      const o = idx(a, bPos);
      out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
      out[o + 3] = 255;
      const keluar = idx(a, Math.max(0, bPos - radius));
      const masuk = idx(a, Math.min(dalam - 1, bPos + radius + 1));
      r += px[masuk] - px[keluar];
      g += px[masuk + 1] - px[keluar + 1];
      b += px[masuk + 2] - px[keluar + 2];
    }
  }
  return out;
}
