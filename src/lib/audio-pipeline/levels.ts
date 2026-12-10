// levels.ts — analisis level murni dari channel data Float32Array:
// peak/RMS (aritmetika pasti) + LUFS terintegrasi BS.1770
// (K-weighting dua biquad + gating absolut −70 LUFS + gating relatif
// −10 LU). LUFS dikunci fixture delta 11-14 (empat jangkar di
// tests/audio-pipeline.test.mjs); koefisien K-weighting DITURUNKAN
// dari parameter desain terpublikasi (de Man / pyloudnorm) dan
// self-check tes membuktikan turunan pada 48 kHz cocok dengan
// konstanta BS.1770 terpublikasi.

export interface BiquadCoeffs {
  b: [number, number, number];
  a: [number, number, number]; // a[0] selalu 1
}

export interface KWeightingCoeffs {
  /** Stage 1: pre-filter high-shelf. */
  shelf: BiquadCoeffs;
  /** Stage 2: high-pass (RLB). */
  highPass: BiquadCoeffs;
}

/**
 * Turunan koefisien K-weighting BS.1770 dari parameter desain
 * terpublikasi (Earl G. Williams / de Man; dipakai pyloudnorm):
 * shelf f0=1681.974450955533, G=3.999843853973347, Q=0.7071752369554196;
 * high-pass f0=38.13547087602444, Q=0.5003270373238773 — dengan rumus
 * biquad bilinear standar. Pada 48 kHz hasilnya cocok dengan konstanta
 * BS.1770 terpublikasi (dibuktikan tes self-check).
 */
export function kWeightingCoeffs(sampleRate: number): KWeightingCoeffs {
  // Stage 1 — high shelf.
  const f0 = 1681.974450955533;
  const G = 3.999843853973347;
  const Q = 0.7071752369554196;
  const K = Math.tan((Math.PI * f0) / sampleRate);
  const Vh = Math.pow(10, G / 20);
  const Vb = Math.pow(Vh, 0.4996667741545416);
  const a0 = 1 + K / Q + K * K;
  const shelf: BiquadCoeffs = {
    b: [
      (Vh + (Vb * K) / Q + K * K) / a0,
      (2 * (K * K - Vh)) / a0,
      (Vh - (Vb * K) / Q + K * K) / a0,
    ],
    a: [1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0],
  };
  // Stage 2 — high-pass.
  const f1 = 38.13547087602444;
  const Q1 = 0.5003270373238773;
  const K1 = Math.tan((Math.PI * f1) / sampleRate);
  const den = 1 + K1 / Q1 + K1 * K1;
  const highPass: BiquadCoeffs = {
    b: [1, -2, 1],
    a: [1, (2 * (K1 * K1 - 1)) / den, (1 - K1 / Q1 + K1 * K1) / den],
  };
  return { shelf, highPass };
}

function applyBiquad(input: ArrayLike<number>, c: BiquadCoeffs): Float64Array {
  const out = new Float64Array(input.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < input.length; i++) {
    const x0 = input[i];
    const y0 = c.b[0] * x0 + c.b[1] * x1 + c.b[2] * x2 - c.a[1] * y1 - c.a[2] * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

/** Peak absolut dalam dBFS (sampel terbesar lintas channel). −Infinity untuk diam/kosong. */
export function peakDbfs(channels: Float32Array[]): number {
  let peak = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      const v = Math.abs(ch[i]);
      if (v > peak) peak = v;
    }
  }
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
}

/** RMS gabungan semua channel dalam dBFS. −Infinity untuk diam/kosong. */
export function rmsDbfs(channels: Float32Array[]): number {
  let sum = 0;
  let count = 0;
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) sum += ch[i] * ch[i];
    count += ch.length;
  }
  if (count === 0 || sum === 0) return -Infinity;
  return 10 * Math.log10(sum / count);
}

/** Bobot channel BS.1770: L/R/C = 1, Ls/Rs = 1,41. Mono & stereo memakai bobot 1. */
function channelWeight(index: number, total: number): number {
  if (total <= 2) return 1;
  return index < 3 ? 1 : 1.41;
}

/**
 * LUFS terintegrasi BS.1770: K-weighting per channel, blok 400 ms
 * dengan hop 100 ms, loudness blok = −0,691 + 10·log10(Σ bobot ×
 * mean-square), gating absolut −70 LUFS lalu gating relatif −10 LU
 * dari hasil tanpa gerbang relatif. Mengembalikan −Infinity bila
 * tidak ada blok yang lolos gerbang absolut (mis. diam digital).
 */
export function integratedLufs(channels: Float32Array[], sampleRate: number): number {
  if (channels.length === 0 || channels[0].length === 0) return -Infinity;
  const { shelf, highPass } = kWeightingCoeffs(sampleRate);
  const filtered = channels.map((ch) => applyBiquad(applyBiquad(ch, shelf), highPass));
  const blockLen = Math.round(0.4 * sampleRate);
  const hop = Math.round(0.1 * sampleRate);
  const n = filtered[0].length;
  if (n < blockLen) return -Infinity;

  // Prefix-sum energi per kanal: mean-square blok O(1) sesudah O(n)
  // persiapan — tanpa ini berkas 20 menit = ±460 juta operasi blok
  // tumpang-tindih yang memblokir UI. Matematika identik (fixture
  // delta 11-14 tetap mengunci hasilnya).
  const prefix = filtered.map((ch) => {
    const cum = new Float64Array(ch.length + 1);
    for (let i = 0; i < ch.length; i++) cum[i + 1] = cum[i] + ch[i] * ch[i];
    return cum;
  });
  const blockEnergies: number[] = [];
  const blockLoudness: number[] = [];
  for (let start = 0; start + blockLen <= n; start += hop) {
    let sum = 0;
    for (let c = 0; c < filtered.length; c++) {
      const ms = (prefix[c][start + blockLen] - prefix[c][start]) / blockLen;
      sum += channelWeight(c, filtered.length) * ms;
    }
    blockEnergies.push(sum);
    blockLoudness.push(-0.691 + 10 * Math.log10(sum));
  }

  const absIdx = blockEnergies.map((_, i) => i).filter((i) => blockLoudness[i] > -70);
  if (absIdx.length === 0) return -Infinity;
  const ungatedEnergy = absIdx.reduce((acc, i) => acc + blockEnergies[i], 0) / absIdx.length;
  const ungated = -0.691 + 10 * Math.log10(ungatedEnergy);
  const relThreshold = ungated - 10;
  const relIdx = absIdx.filter((i) => blockLoudness[i] > relThreshold);
  if (relIdx.length === 0) return -Infinity;
  const gatedEnergy = relIdx.reduce((acc, i) => acc + blockEnergies[i], 0) / relIdx.length;
  return -0.691 + 10 * Math.log10(gatedEnergy);
}

// ── MED-3 (#144): helper gain/normalize/klip murni ──────────────────
// Peak (dBFS) dan loudness (LUFS) adalah dua besaran berbeda dan
// helper-nya sengaja terpisah — tidak pernah dicampur menjadi satu
// angka "volume" (jebakan konsep §6 riset).

/** dB → faktor linear: 10^(dB/20). */
export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

/** Faktor linear → dB: 20·log10(g). Gain 0 → −Infinity. */
export function gainToDb(gain: number): number {
  return gain > 0 ? 20 * Math.log10(gain) : -Infinity;
}

/** Ruang di atas peak sebelum 0 dBFS: −peak. Peak −6 dBFS → headroom 6 dB. */
export function headroomDb(peakDbfsValue: number): number {
  return peakDbfsValue === 0 ? 0 : -peakDbfsValue;
}

/** Gain (dB) agar peak menjadi targetDbfs: target − peak. */
export function gainForPeakNormalize(peakDbfsValue: number, targetDbfs: number): number {
  return targetDbfs - peakDbfsValue;
}

/** Gain (dB) agar LUFS terintegrasi menjadi targetLufs: target − kini. */
export function gainForLoudnessNormalize(currentLufs: number, targetLufs: number): number {
  return targetLufs - currentLufs;
}

export interface ClipRange { startSec: number; endSec: number; }
export interface ClipReport { count: number; ranges: ClipRange[]; }

/**
 * Hitung frame jenuh (|sampel| ≥ threshold di kanal mana pun) dan
 * rentang waktunya yang tergabung (contiguous) untuk pita merah di
 * waveform. Ambang bawaan 1,0 = 0 dBFS. Untuk prediksi klip sesudah
 * gain tanpa menyalin buffer: threshold = 1/dbToGain(gainDb) pada
 * sinyal asli.
 */
export function countClippedSamples(
  channels: Float32Array[],
  sampleRate: number,
  threshold = 1.0,
): ClipReport {
  if (channels.length === 0 || channels[0].length === 0) return { count: 0, ranges: [] };
  const n = channels[0].length;
  let count = 0;
  const ranges: ClipRange[] = [];
  let runStart = -1;
  for (let i = 0; i < n; i++) {
    let clipped = false;
    for (let c = 0; c < channels.length; c++) {
      if (Math.abs(channels[c][i]) >= threshold) { clipped = true; break; }
    }
    if (clipped) {
      count++;
      if (runStart < 0) runStart = i;
    } else if (runStart >= 0) {
      ranges.push({ startSec: runStart / sampleRate, endSec: i / sampleRate });
      runStart = -1;
    }
  }
  if (runStart >= 0) ranges.push({ startSec: runStart / sampleRate, endSec: n / sampleRate });
  return { count, ranges };
}

/**
 * Kolom min/max per piksel untuk waveform statis (semua kanal).
 * Lebar dibatasi jumlah frame; kolom kosong = 0.
 */
export function computePeaks(
  channels: Float32Array[],
  width: number,
): { min: Float32Array; max: Float32Array } {
  const w = Math.max(1, Math.floor(width));
  const min = new Float32Array(w);
  const max = new Float32Array(w);
  if (channels.length === 0 || channels[0].length === 0) return { min, max };
  const n = channels[0].length;
  for (let x = 0; x < w; x++) {
    const start = Math.floor((x * n) / w);
    const end = Math.max(start + 1, Math.floor(((x + 1) * n) / w));
    let lo = Infinity;
    let hi = -Infinity;
    for (let c = 0; c < channels.length; c++) {
      const ch = channels[c];
      for (let i = start; i < end && i < n; i++) {
        const v = ch[i];
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
    min[x] = lo === Infinity ? 0 : lo;
    max[x] = hi === -Infinity ? 0 : hi;
  }
  return { min, max };
}
